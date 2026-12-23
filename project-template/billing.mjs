import {cents,iso,percent,proposal,shift,sum} from './model.mjs';

export const signed = p=>p.quotes.find(q=>q.status==='Accepted');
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

export function billing(p) {
  const quote=signed(p)||p.quotes.find(q=>q.status==='Pending'&&q.option===p.option)||proposal(p);
  const left=quote.sales-sum(p.invoices,i=>i.sales);
  const paid=sum(p.invoices,paidAmount);
  const outstanding=sum(p.invoices,balance);
  const number=String(p.invoices.length+1).padStart(3,'0');
  return {quote,left,paid,outstanding,number,ref:'INV-'+p.code+'-'+number};
}

export function initialDraft(p,account) {
  const {quote,left,number}=account;
  const last=p.invoiceDrafts?.[quote.option];
  if(last?.quote===quote.ref)return last;
  const amount=quote.sales==null?0:Math.min(left,Math.max(1,percent(quote.sales,20)));
  return {quote:quote.ref,label:'Progress payment '+Number(number),amount:(amount/100).toFixed(2),due:shift(iso(),28)};
}

export const validDate = s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(new Date(s+'T12:00'))===s;
export function readAmount(input) {
  if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input))return null;
  try{return cents(input)}catch{return null}
}

// Only the accepted snapshot may be invoiced. A working quote can still
// supply a private preview while the client is deciding.
export function invoiceDraft({quote:q,left,ref},fields) {
  const label=fields.label.trim();
  const sales=readAmount(fields.amount);
  const due=fields.due;
  const today=iso();
  const tax=sales&&sales<=left?percent(sales,q.taxRate):null;
  const bill={kind:'invoice',ref,quote:q.ref,name:q.name,site:q.site,client:q.client,date:today,
    due,label,sales,tax,taxRate:q.taxRate,total:tax==null?null:sales+tax,status:'Unpaid'};
  if(!label||label.length>85)return {bill,error:'Enter a milestone.',field:'label'};
  if(!sales)return {bill,error:'Enter an amount above zero with up to two decimal places.',field:'amount'};
  if(sales>left)return {bill,error:'Amount exceeds the unbilled balance.',field:'amount'};
  if(!validDate(due)||due<today)return {bill,error:'Choose today or a later date.',field:'due'};
  return {bill};
}

export function saveInvoice(p,reviewed) {
  const q=signed(p);
  if(!q||reviewed?.quote!==q.ref||p.invoices.some(i=>i.ref===reviewed.ref))return false;
  const account=billing(p);
  const {bill,error}=invoiceDraft(account,initialDraft(p,account));
  if(error||Object.keys(bill).some(key=>bill[key]!==reviewed[key]))return false;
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
