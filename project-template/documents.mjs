import {money,e,btn,icon,card,tag,date,empty} from './ui.mjs';
import {balance} from './billing.mjs';
import {hero,timeline} from './overview.mjs';

function quoteList(p) {
  return p.quotes.map(q=>btn('revision',`<span class="badge-icon">${icon('FileText')}</span>
    <span class="grow">${e(q.ref)}<small>${e(q.option)} scope · ${date(q.date,true)}</small></span>${tag(q.status)}<b>${money(q.total)}</b>${icon('ChevronRight')}`,'','listrow',q.ref)).join('')||
    empty('No proposals shared.');
}

function invoiceList(p) {
  return p.invoices.map(i=>btn('bill',`<span class="badge-icon">${icon('ReceiptText')}</span>
    <span class="grow">${e(i.label)}<small>${e(i.ref)} · ${i.paid?'Paid '+date(i.paid,true):'Due '+date(i.due,true)}</small></span>
    ${tag(i.status)}<b>${i.status==='Part paid'?'<small>Balance due</small>':''}${money(i.status==='Paid'?i.total:balance(i),true)}</b>${icon('ChevronRight')}`,'','listrow',i.ref)).join('');
}
export function clientView(p) {
  const next=p.tasks.filter(t=>t.status!=='Complete').sort((a,b)=>a.end.localeCompare(b.end))[0];
  return hero(p,true)+`<div class="client-note">${icon('Eye')} <span>Client preview · Decisions here affect sample records only.</span>${btn('client','Exit preview','ArrowLeft','link')}</div>
    <div class="columns"><div>${card('Project progress',timeline(p,false,true))}
    ${card('Proposals',quoteList(p))}
    ${p.invoices.length?card('Invoices',invoiceList(p)):''}</div>
    <div>${card('Next milestone',next?`<div class="pad"><h3>${e(next.name)}</h3><p>${date(next.end,true)}</p></div>`:empty('No upcoming milestones.'))}
    ${p.quotes.some(q=>q.status==='Pending')?card('Your review',`<div class="pad">${btn('revision','Review proposal','FileCheck2','btn primary',p.quotes.find(q=>q.status==='Pending').ref)}</div>`):''}</div></div>`;
}
