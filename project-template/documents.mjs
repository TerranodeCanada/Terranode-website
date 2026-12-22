import logo from '../dist/terranode-logo-horizontal.svg';
import {money,e,btn,icon,card,tag,title,date,empty,go} from './ui.mjs';
import {proposal,sum,shift} from './model.mjs';
import {scope} from './estimate.mjs';
import {hero,timeline} from './overview.mjs';

export function quoteList(p,client=false) {
  return p.quotes.map(q=>btn('revision',`<span class="badge-icon">${icon('FileText')}</span>
    <span class="grow">${e(q.ref)}<small>${e(q.option)} scope · ${date(q.date,true)}</small></span>${tag(q.status)}<b>${money(q.total)}</b>${icon('ChevronRight')}`,'','listrow',q.ref)).join('')||
    empty(client?'No proposals shared.':'Save a revision to try it in Client view.');
}

export function quotes(p) {
  return title('Quotes','Save a snapshot for review. Revisions stay separate from your working estimate.',scope(p)+go('Edit estimate','Estimate'))+
    `<div class="columns"><div class="card">${documentView(proposal(p),true)}</div>
    ${card('Quote register',quoteList(p)+`<div class="pad">${btn('quote','Review draft','Eye','btn primary')}</div>`)}</div>`;
}

export function documentView(q,draft=false) {
  const invoice=q.kind==='invoice';
  const line=(a,b,cls='')=>`<div class="doc-line ${cls}"><span>${e(a)}</span><span>${b}</span></div>`;
  return `<article class="paper">
    <div class="split"><img src="${e(logo)}" width="162" alt="Terranode">${tag(draft?'Draft':q.status)}</div>
    <h2>${invoice?'Progress invoice':'Construction proposal'}</h2>
    ${line(q.ref,date(q.date,true),'bold')}
    <div class="doc-info"><span>${e(q.name)}<small>${e(q.site)}</small></span><span>${e(q.client)}<small>${invoice?e(q.quote):e(q.option)+' scope'}</small></span></div>
    ${invoice?line(q.label,money(q.sales,true),'group-sum'):
      q.groups.map(g=>line(g.name,money(g.amount,true),'group-sum')+g.items.map(l=>line(`${l.name} · ${l.qty} ${l.unit}`,l.amount===null?'':money(l.amount,true))).join('')).join('')}
    <div class="doc-sum">${line('Subtotal (CAD)',money(q.sales,true))}
    ${line('HST ('+q.taxRate+'%)',money(q.tax,true))}
    ${line('Total (CAD)',money(q.total,true),'grand')}</div>
    <p>${invoice?'Due '+date(q.due,true):'Valid through '+date(shift(q.date,q.validity),true)}</p>
    <p>${e(q.terms)}</p>
    <small>Terranode · terranode.ca · Sample document for design review only</small></article>`;
}

export const signed = p=>p.quotes.find(q=>q.status==='Accepted');
export const remaining = p=>(signed(p)?.sales||0)-sum(p.invoices,i=>i.sales);
function invoiceList(p) {
  return p.invoices.map(i=>btn('bill',`<span class="badge-icon">${icon('ReceiptText')}</span>
    <span class="grow">${e(i.label)}<small>${e(i.ref)} · Due ${date(i.due,true)}</small></span>${tag(i.status)}<b>${money(i.total)}</b>${icon('ChevronRight')}`,'','listrow',i.ref)).join('');
}
export function invoices(p) {
  const q=signed(p);
  return title('Invoices',q?'Accepted quote · '+q.ref:'Billing starts with an accepted quote.',remaining(p)>0?btn('invoice','New invoice','Plus','btn primary'):'')+
    (q?`<div class="metrics">${[['Contract excl. HST',q.sales],['Unbilled excl. HST',remaining(p)],['Invoiced incl. HST',sum(p.invoices,i=>i.total)],['Paid incl. HST',sum(p.invoices,i=>i.status==='Paid'?i.total:0)]].map(([label,n])=>`<div class="metric"><span>${label}</span><strong>${money(n)}</strong></div>`).join('')}</div>`:'')+
    card('Invoice archive',invoiceList(p)||empty(q?'No invoices recorded.':'Review a saved quote in Client view to try billing.',q?'':btn('client','Client view','Eye')));
}
export function clientView(p) {
  const next=p.tasks.filter(t=>t.status!=='Complete').sort((a,b)=>a.end.localeCompare(b.end))[0];
  return hero(p,true)+`<div class="client-note">${icon('Eye')} <span>Client preview · Decisions here affect sample records only.</span>${btn('client','Exit preview','ArrowLeft','link')}</div>
    <div class="columns"><div>${card('Project progress',timeline(p,false,true))}
    ${card('Proposals',quoteList(p,true))}
    ${p.invoices.length?card('Invoices',invoiceList(p)):''}</div>
    <div>${card('Next milestone',next?`<div class="pad"><h3>${e(next.name)}</h3><p>${date(next.end,true)}</p></div>`:empty('No upcoming milestones.'))}
    ${p.quotes.some(q=>q.status==='Pending')?card('Your review',`<div class="pad">${btn('revision','Review proposal','FileCheck2','btn primary',p.quotes.find(q=>q.status==='Pending').ref)}</div>`):''}</div></div>`;
}
