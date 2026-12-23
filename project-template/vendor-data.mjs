import {iso,sum} from './model.mjs';
import {balance,paidAmount,readAmount,validDate,issuedInvoices} from './billing.mjs';

export const vendorBillTo='Life Build Canada';

// Each project owns its assignments. IDs can be reused explicitly across jobs.
// A matching supplier, responsible party or company name never grants a job.
export const activeVendors=p=>(p.vendors||[]).filter(v=>v.active===true&&v.id);
export function assignmentState(p,v) {
  const removed=v.active!==true;
  const locked=removed||!!p.archivedOn;
  const status=removed?'Assignment ended':p.archivedOn?'Archived':p.phase;
  return {locked,status,type:locked||p.phase==='Complete'?'Past':'Current'};
}
export function vendorDirectory(projects,contacts=[]) {
  const vendors=new Map();
  for(const p of projects)for(const {id,name} of p.vendors||[])vendors.set(id,{id,name});
  for(const c of contacts)if(c.kind==='vendor')vendors.set(c.id,{id:c.id,name:c.name});
  return [...vendors.values()].sort((a,b)=>a.name.localeCompare(b.name));
}

export function assignedTasks(p,assignment) {
  const ids=new Set(assignment.taskIds);
  return p.tasks.filter(t=>ids.has(t.id)).map(({name,start,end,status})=>({name,start,end,status}))
    .sort((a,b)=>a.start.localeCompare(b.start));
}

// Both views use the same assigned tasks and issued vendor invoices. The
// caller selects the assignments, and the portal requires an active grant.
export function assignmentView(p,assignment) {
  const invoices=issuedInvoices(assignment.invoices||[],
    ({ref,label,total,date,due,status,paid,payments})=>({
      ref,label,total,date,due,status,paid,payments:(payments||[]).map(({date,amount})=>({date,amount}))
    }));
  return {
    code:p.code,name:p.name,site:p.site,cover:p.cover,phase:p.phase,
    vendor:assignment.name,scope:assignment.scope,notes:assignment.notes,tasks:assignedTasks(p,assignment),
    invoices,due:sum(invoices,balance),paid:sum(invoices,paidAmount)
  };
}

export function vendorProjects(projects,vendorId) {
  if(!vendorId)return [];
  const list=[];
  for(const p of projects) {
    if(p.archivedOn)continue;
    const assignment=activeVendors(p).find(v=>v.id===vendorId);
    if(assignment)list.push(assignmentView(p,assignment));
  }
  return list;
}

// Enter the vendor's submitted total as-is. No client tax rate or markup applies.
export function vendorInvoice(vendor,fields) {
  const ref=fields.ref.trim(),label=fields.label.trim(),total=readAmount(fields.amount);
  const {date,due}=fields;
  if(!ref||!label||ref.length>40||label.length>85)return {error:'Enter an invoice number and description.'};
  if(vendor.invoices.some(i=>i.ref.toLowerCase()===ref.toLowerCase()))return {error:'This invoice number is already recorded for this assignment.'};
  if(!total)return {error:'Enter a positive total with up to two decimal places.'};
  if(!validDate(date)||date>iso())return {error:'Enter an invoice date on or before today.'};
  if(!validDate(due)||due<date)return {error:'The due date must be on or after the invoice date.'};
  return {bill:{ref,label,total,date,due,payments:[],status:'Unpaid'}};
}
