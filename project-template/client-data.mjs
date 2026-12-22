import {balance,paidAmount} from './billing.mjs';
import {sum} from './model.mjs';

// Keep a positive list at each level, including line items inside a saved quote.
// Never build a client document from a live estimate or an invoice draft.
const pick=(source,keys)=>Object.fromEntries(keys.split(' ').map(key=>[key,source[key]]));
const documentFields='ref name site client date status sales taxRate tax total';
function quoteCopy(q) {
  return {
    ...pick(q,documentFields+' option validity terms decided'),
    groups:q.groups.map(g=>({
      name:g.name,amount:g.amount,
      items:g.items.map(i=>pick(i,'name qty unit amount'))
    }))
  };
}
function invoiceCopy(i) {
  return {...pick(i,documentFields+' label quote due paid'),
    payments:(i.payments||[]).map(r=>pick(r,'date amount'))};
}

export function clientProject(p) {
  const quotes=p.quotes.filter(q=>['Pending','Accepted','Declined','Superseded'].includes(q.status))
    .map(quoteCopy).sort((a,b)=>priority(a)-priority(b));
  const invoices=p.invoices.filter(i=>['Unpaid','Part paid','Paid'].includes(i.status))
    .map(invoiceCopy).sort((a,b)=>{
      if(!balance(a)&&!balance(b))return b.date.localeCompare(a.date);
      if(!balance(a)||!balance(b))return balance(a)?-1:1;
      return a.due.localeCompare(b.due);
    });
  return {
    ...pick(p,'name code client site phase cover'),
    tasks:p.tasks.map(task=>pick(task,'name start end status')).sort((a,b)=>a.start.localeCompare(b.start)),
    quotes,invoices,paid:sum(invoices,paidAmount),due:sum(invoices,balance)
  };
}

const priority=q=>q.status==='Pending'?0:q.status==='Accepted'?1:2;

export function clientProgress(tasks) {
  const count=tasks.length;
  const done=tasks.filter(t=>t.status==='Complete').length;
  const percent=count?Math.min(done===count?100:99,Math.round(100*done/count)):null;
  const active=tasks.filter(t=>t.status==='In progress');
  const upcoming=tasks.filter(t=>t.status==='Planned');
  // Show work in progress first. Keep the next start in view when work overlaps.
  const focus=[active[0],upcoming[0],active[1],upcoming[1]].filter(Boolean).slice(0,2);
  if(!focus.length)focus.push(...tasks.slice(-2));
  const first=tasks.indexOf(focus[0]);
  const start=Math.max(0,Math.min(first-2,count-6));
  const shown=tasks.slice(start,start+6);
  return {count,done,percent,focus,shown,start:tasks[0]?.start,finish:tasks.map(t=>t.end).sort().at(-1)};
}
