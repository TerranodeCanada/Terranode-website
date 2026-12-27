import {iso,sum,uid} from './model.mjs';
import {balance,paidAmount,paymentError,readAmount,recordPayment} from './billing.mjs';
import {assignmentState,assignmentView,vendorInvoice} from './vendor-data.mjs';
import {clientProgress} from './client-data.mjs';
import {entryTitle,templates} from './intake-data.mjs';

const newest=(a,b)=>b.date.localeCompare(a.date);
const oldestDue=(a,b)=>a.record.due.localeCompare(b.record.due);
const assigned=(p,id)=>p.vendors?.find(v=>v.id===id);
export const vendorTotals=items=>({
  invoiced:sum(items,i=>i.record.total),paid:sum(items,i=>paidAmount(i.record)),due:sum(items,i=>i.due)
});

// This index is for administrators only. Historical assignments can appear here
// without being active in vendorProjects or granting any access to the portal.
export function vendorPortfolio(vendor,projects,entries,today=iso()) {
  const jobs=[],invoices=[],payments=[],history=[];
  const result={jobs,invoices,payments,history};
  if(!vendor?.id||vendor.kind!=='vendor')return result;
  const event=(p,date,type,title,detail='',source=null,amount)=>
    history.push({p,date:date||'',type,title,detail,source,amount});
  const byId=new Map();
  for(const project of projects){
    const v=assigned(project,vendor.id);
    if(!v)continue;
    const p={...assignmentView(project,v),id:project.id,archivedOn:project.archivedOn};
    byId.set(p.id,p);
    const {locked,status,type}=assignmentState(p,v);
    if(!v.active&&v.closedTasks)p.tasks=v.closedTasks;
    const job={p,status,type,locked,progress:clientProgress(p.tasks),due:p.due};
    jobs.push(job);
    for(const item of v.history||[])event(p,item.date,'Assignment',item.title,item.detail);
    if(p.archivedOn&&v.active&&!v.history?.some(h=>h.title==='Project archived'&&h.date===p.archivedOn))
      event(p,p.archivedOn,'Assignment','Project archived');
    for(const i of p.invoices){
      const due=balance(i);
      const overdue=!!due&&i.due<today;
      const invoice={p,record:i,date:i.date,type:i.status,status:overdue?'Overdue':i.status,title:i.label,due,overdue,locked};
      invoices.push(invoice);
      // Older paid records can carry a paid date without individual receipts.
      const receipts=i.payments.length?i.payments.slice().reverse():i.status==='Paid'?[{amount:i.total,date:i.paid||''}]:[];
      for(const receipt of receipts){
        const payment={p,date:receipt.date||'',type:'Payment',title:i.label,detail:i.ref,
          amount:receipt.amount,source:invoice};
        payments.push(payment);
        history.push({...payment,title:'Payment recorded'});
      }
      event(p,i.date,'Invoice','Invoice recorded',i.ref,invoice,i.total);
    }
  }
  for(const note of vendor.journal||[]){
    if(!note.projectId||byId.has(note.projectId))event(byId.get(note.projectId),note.date,'Note',note.text);
  }
  for(const r of entries){
    if(r.vendorId!==vendor.id||r.status==='Draft'||!['vendor','purchase'].includes(r.type))continue;
    const p=byId.get(r.projectId);
    const title=templates[r.type].title,detail=entryTitle(r);
    if(r.decision)event(p,r.decision.date,'Decision',title+' · '+r.status,detail,{form:r});
    event(p,r.submitted,'Form',title,detail,{form:r});
  }
  history.sort(newest);
  invoices.sort(newest);
  payments.sort(newest);
  const dates=new Map(jobs.map(({p})=>[p.id,p.tasks.flatMap(t=>[t.start,t.end])]));
  for(const h of history)if(h.p&&h.date)dates.get(h.p.id).push(h.date);
  for(const job of jobs){
    const stamps=dates.get(job.p.id).filter(Boolean).sort().reverse();
    job.years=[...new Set(stamps.map(s=>s.slice(0,4)))];
    job.date=stamps[0]||'';
  }
  jobs.sort((a,b)=>a.type===b.type?(a.type==='Past'?newest(a,b):b.due-a.due):a.type==='Current'?-1:1);
  return result;
}

export const openInvoices=invoices=>invoices.filter(i=>i.due).sort(oldestDue);

// Re-resolve both identities at save time. An invoice number is scoped to
// its assignment, and a reopened viewer cannot write through an old row.
export function recordVendorEntry(p,vendorId,fields,invoiceRef) {
  const v=p&&assigned(p,vendorId);
  if(!vendorId||!v||v.active!==true||p.archivedOn)
    return {error:'Choose an active assignment for this vendor.'};
  if(invoiceRef===undefined){
    const {bill,error}=vendorInvoice({invoices:v.invoices||[]},fields);
    if(error)return {error};
    (v.invoices??=[]).unshift(bill);
    return {p,label:'Recorded '+bill.ref+' from '+v.name};
  }
  const bill=v.invoices?.find(i=>i.ref===invoiceRef&&['Unpaid','Part paid'].includes(i.status));
  if(!bill)return {error:'This invoice is no longer open.'};
  const entry={id:uid(),date:fields.date,amount:readAmount(fields.amount)};
  const error=paymentError(bill,entry);
  if(error)return {error};
  if(!recordPayment(bill,entry))return {error:'Check the remaining balance and try again.'};
  return {p,label:'Recorded payment to '+v.name+' · '+bill.ref};
}
