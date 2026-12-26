import {cents,iso,paymentSchedule,percent,proposal,shift,signed,sum} from './model.mjs';
import {defaultInvoiceProfile,invoiceProfile} from './invoice-profile.mjs';

export {signed};
export const paidAmount = bill=>bill.status==='Paid'?bill.total:sum(bill.payments||[],entry=>entry.amount);
export const balance = bill=>bill.total-paidAmount(bill);

// Both portals put outstanding bills in due-date order, then paid bills most recent first.
export function issuedInvoices(records,copy) {
  return records.filter(i=>['Unpaid','Part paid','Paid'].includes(i.status)).map(copy).sort((a,b)=>{
    if(!balance(a)&&!balance(b))return b.date.localeCompare(a.date);
    if(!balance(a)||!balance(b))return balance(a)?-1:1;
    return a.due.localeCompare(b.due);
  });
}

// Older quotes have no takeoff keys. Only offer intact, priced groups
// from the issued document. Never guess from a later working estimate.
function acceptedItems(quote) {
  if(quote.status!=='Accepted')return [];
  return quote.claims??quote.groups.map((g,i)=>({id:'group-'+i,name:g.name,caption:g.name,amount:g.amount})).filter(g=>g.amount>0);
}

export function approvedChange(p,r,d) {
  const q=signed(p);
  const ref=d.evidence?.trim(),label=d.label?.trim();
  const negative=String(d.amount).startsWith('-');
  const amount=readAmount(negative?String(d.amount).slice(1):d.amount);
  if(!q||!ref||ref.length>200||!label||label.length>85||amount==null||amount>100000000)
    throw Error('Check the approval reference, description and change amount.');
  if((p.changes||[]).some(c=>c.quote===q.ref&&c.ref.toLowerCase()===ref.toLowerCase()))
    throw Error('This approval reference has already been applied.');
  const value=negative?-amount:amount;
  const {left,contract}=billing(p);
  if(value+left<0||!Number.isSafeInteger(value+contract))
    throw Error('A revised contract must cover all issued invoices.');
  return {id:r.id,quote:q.ref,label,ref,amount:value};
}

export function billing(p) {
  const quote=signed(p)||p.quotes.find(q=>q.status==='Pending'&&q.option===p.option)||proposal(p);
  const changes=quote.status==='Accepted'?(p.changes||[]).filter(c=>c.quote===quote.ref):[];
  const adjustment=sum(changes,c=>c.amount);
  const contract=quote.sales+adjustment;
  const billed=sum(p.invoices,i=>i.sales);
  const left=contract-billed;
  const claimed=new Set(p.invoices.flatMap(i=>i.itemIds||[]));
  const items=acceptedItems(quote).filter(i=>!claimed.has(i.id));
  const openChanges=changes.filter(c=>c.amount>0&&!p.invoices.some(i=>i.changeId===c.id));
  // Manual and item invoices consume the original milestones in order.
  // Separately invoiced changes leave the base milestones untouched.
  let applied=sum(p.invoices,i=>i.changeId?0:i.sales);
  const plan=quote.schedule??paymentSchedule(quote.sales||0);
  let available=left;
  const milestones=plan.map(row=>{
    const due=Math.min(available,Math.max(0,row.amount-applied));
    available-=due;
    applied=Math.max(0,applied-row.amount);
    return {...row,due};
  });
  const next=milestones.find(row=>row.due>0);
  const paid=sum(p.invoices,paidAmount);
  const outstanding=sum(p.invoices,balance);
  const number=String(p.invoices.length+1).padStart(3,'0');
  return {quote,contract,adjustment,changes,openChanges,items,milestones,next,left,paid,outstanding,number,ref:'INV-'+p.code+'-'+number,
    issuer:invoiceProfile(p.invoiceProfile??defaultInvoiceProfile)};
}

export function initialDraft(p,account) {
  const {quote,left}=account;
  const last=p.invoiceDrafts?.[quote.option];
  if(last?.quote===quote.ref)return last;
  const amount=account.next?.due??left;
  return {quote:quote.ref,label:account.next?.label||'Remaining balance',amount:(amount/100).toFixed(2),due:shift(iso(),28)};
}

export const validDate = s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(new Date(s+'T12:00'))===s;
export function readAmount(input) {
  if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input))return null;
  try{return cents(input)}catch{return null}
}

// Only the accepted snapshot may be invoiced. A working quote can still
// supply a private preview while the client is deciding.
export function invoiceDraft({quote:q,left,ref,items,openChanges,issuer},fields) {
  const label=fields.label.trim();
  const sales=readAmount(fields.amount);
  const due=fields.due;
  const today=iso();
  const tax=sales&&sales<=left?percent(sales,q.taxRate):null;
  const bill={kind:'invoice',ref,quote:q.ref,name:q.name,site:q.site,client:q.client,date:today,
    due,label,sales,tax,taxRate:q.taxRate,total:tax==null?null:sales+tax,status:'Unpaid',
    issuer:structuredClone(issuer??defaultInvoiceProfile)};
  const invalid=error=>({bill,error,field:'basis'});
  if(fields.itemIds!==undefined){
    const ids=fields.itemIds;
    if(!Array.isArray(ids)||!ids.length||fields.changeId!==undefined)return invalid('Select work to invoice.');
    const chosen=new Set(ids);
    const rows=items.filter(r=>chosen.has(r.id));
    if(rows.length!==ids.length||sum(rows,l=>l.amount)!==sales)
      return invalid('Check the selection. Only unbilled work at its accepted price can be invoiced.');
    bill.itemIds=rows.map(l=>l.id);
    bill.work=[...new Set(rows.map(l=>l.caption))];
  }else if(fields.changeId!==undefined){
    const change=openChanges.find(c=>c.id===fields.changeId);
    if(!change||sales!==change.amount)return invalid('Choose an unbilled approved change.');
    bill.changeId=change.id;
    bill.work=[change.label];
  }
  if(!label||label.length>85)return {bill,error:'Enter a milestone.',field:'label'};
  if(!sales||sales<1)return {bill,error:'Enter an amount above zero with up to two decimal places.',field:'amount'};
  if(sales>left)return {bill,error:'Amount exceeds the unbilled balance.',field:'amount'};
  if(!validDate(due)||due<today)return {bill,error:'Choose today or a later date.',field:'due'};
  return {bill};
}

export function saveInvoice(p,reviewed) {
  const q=signed(p);
  if(!q||reviewed?.quote!==q.ref||p.invoices.some(i=>i.ref===reviewed.ref))return false;
  const account=billing(p);
  const {bill,error}=invoiceDraft(account,initialDraft(p,account));
  if(error||Object.keys(bill).some(key=>JSON.stringify(bill[key])!==JSON.stringify(reviewed[key])))return false;
  p.invoices.unshift({...bill,savedAt:new Date().toISOString(),savedBy:'Terranode',payments:[]});
  if(p.invoiceDrafts)delete p.invoiceDrafts[q.option];
  return true;
}

export function paymentError(bill,{amount,date}) {
  if(!Number.isSafeInteger(amount)||amount<1)return 'Enter a payment above zero with up to two decimal places.';
  if(amount>balance(bill))return 'Payment exceeds the outstanding balance.';
  if(!validDate(date)||date<bill.date||date>iso())return 'Choose a date between the invoice date and today.';
}

// A repeated confirmation cannot apply twice, even for a partial payment.
export function recordPayment(bill,entry) {
  if(!entry.id||bill.payments?.some(r=>r.id===entry.id)||paymentError(bill,entry))return false;
  (bill.payments??=[]).push({...entry,recordedAt:new Date().toISOString(),recordedBy:'Terranode'});
  bill.status=balance(bill)?'Part paid':'Paid';
  if(bill.status==='Paid')bill.paid=bill.payments.map(r=>r.date).sort().at(-1);
  return true;
}
