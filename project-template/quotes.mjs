import logo from '../dist/terranode-logo-horizontal.svg';
import {$,btn,icon,e,empty,money,date,tag,firstStep} from './ui.mjs';
import {editor} from './forms.mjs';
import {quoteOptions,optionLabel,optionNumber,proposal,shift,defaultPlan} from './model.mjs';
import {scope} from './estimate.mjs';
import {signed} from './billing.mjs';

const wide=globalThis.matchMedia?.('(min-width: 880px) and (min-height: 620px)');
wide?.addEventListener?.('change',()=>{
  for(const el of document.querySelectorAll('.quote-tools details'))el.open=wide.matches;
});

const version=q=>q.ref.split('-').at(-1);
const expiry=q=>date(shift(q.date,q.validity),true);
const amount=(label,value)=>`<div><span>${label}</span><b>${money(value,true)}</b></div>`;

// This same document is used on the worksheet, in the sample client view
// and for printing. It receives only the fields in the client proposal.
export function proposalView(q) {
  const group=g=>`<tbody>
    <tr class="proposal-group"><th scope="rowgroup" colspan="2">${e(g.name)}</th><td>${q.summaryOnly?'':money(g.amount,true)}</td></tr>
    ${g.items.map(l=>`<tr><th scope="row">${e(l.name)}</th><td>${q.summaryOnly?'':e(l.qty)+' '+e(l.unit)}</td>
      <td>${q.summaryOnly||l.amount===null?'':money(l.amount,true)}</td></tr>`).join('')}
  </tbody>`;
  return `<article class="proposal">
    <div class="proposal-brand"><img src="${e(logo)}" alt="Terranode">
      <div><b>Construction proposal</b><span>${e(q.ref)}</span></div></div>
    <div class="proposal-title"><h2>${e(q.name)}</h2>${tag(q.status||'Draft')}</div>
    <div class="proposal-place">${icon('MapPin',15)}${e(q.site)}</div>
    <dl class="proposal-info">
      <div><dt>Prepared for</dt><dd>${e(q.client)}</dd></div>
      <div><dt>Option ${optionNumber(q.option)}</dt><dd>${e(optionLabel(q))}</dd></div>
      <div><dt>Quote date</dt><dd>${date(q.date,true)}</dd></div>
      <div><dt>Valid through</dt><dd data-expiry>${expiry(q)}</dd></div>
    </dl>
    <p class="proposal-note">${e(q.terms)}</p>
    <table aria-label="Quoted work in Canadian dollars">
      <thead><tr><th scope="col">Scope of work</th><th scope="col">${q.summaryOnly?'':'Qty'}</th><th scope="col">${q.summaryOnly?'':'Amount (CAD)'}</th></tr></thead>
      ${q.groups.map(group).join('')}
    </table>
    <div class="proposal-end">
      <div class="proposal-sums">${amount('Subtotal',q.sales)}${amount('HST ('+q.taxRate+'%)',q.tax)}${amount('Total (CAD)',q.total)}</div>
      ${scheduleView(q)}
      <small>Terranode · terranode.ca <span>Prepared for ${e(q.client)}</span></small>
    </div>
  </article>`;
}

function scheduleView(q) {
  return q.schedule?.length?`<section class="payment-steps"><h3>Payment schedule <small>Before HST</small></h3>
    ${q.schedule.map(r=>`<div><span>${e(r.label)}</span><span>${r.share}%</span><b>${money(r.amount,true)}</b></div>`).join('')}</section>`:'';
}

function quoteTotal(q,accepted) {
  let action;
  if(q.status==='Accepted')action=btn('go','View invoices','ReceiptText','btn','Invoices');
  else if(q.status)action=btn('asClient','View as client','Eye','btn',q.ref);
  else if(accepted)action=btn('showVersion','View accepted quote','FileCheck2','btn',accepted.ref);
  else if(!q.groups.length)action=btn('editEstimate','Open estimate','Calculator','btn');
  else action=btn('reviewQuote','Review &amp; save'+icon('ArrowRight',16));
  const share=q.status&&document.body.hasAttribute('data-backend')&&!document.body.hasAttribute('data-admin-only');
  if(share){
    const main=btn('shareQuote',q.status==='Pending'?'Share &amp; activity':'Quote activity','ArrowUpRight','btn',q.ref);
    action=q.status==='Pending'?main+action:action+main;
  }
  return `<section class="quote-total" aria-label="Quote total">
    <div class="quote-figure"><span>Total incl. HST <span>CAD</span></span><strong>${money(q.total,true)}</strong></div>
    <div class="quote-breakdown">${amount('Subtotal',q.sales)}${amount('HST ('+q.taxRate+'%)',q.tax)}</div>
    ${action}
  </section>`;
}

export function planForm(p){
  const plan=p.paymentPlan||defaultPlan;
  return editor('Payment schedule',`
    <p class="full hint">Set the payments before HST. Use 0% to skip a row. Saved quotes keep their own schedule.</p>
    <div class="full plan-grid"><b>Milestone</b><b>Share %</b>
      ${defaultPlan.map((_,i)=>`<input name="milestone${i}" maxlength="85" aria-label="Milestone ${i+1}" value="${e(plan[i]?.label||'')}">
        <input type="number" name="share${i}" aria-label="Share ${i+1} in percent" min="0" max="100" step="0.01" inputmode="decimal" value="${plan[i]?.share||0}">`).join('')}
      <b>Total</b><output aria-live="polite">100%</output>
    </div>
    <p class="full hint">Option names appear on the client’s quote. Leave blank to use the default names.</p>
    ${quoteOptions.map((key,i)=>`<label>Option ${i+1} · ${key}<input name="title${i}" maxlength="48" placeholder="${key}" value="${e(p.optionTitles?.[key]||'')}"></label>`).join('')}
    <label class="full plan-detail"><input type="checkbox" name="summaryOnly" ${p.summaryOnly?'checked':''}>
      Show scope and totals only</label>
    <p class="full hint">Hide quantities, individual prices and category totals from the client.</p>`,'Save terms');
}

function quoteDetails(q,open) {
  return `<details class="card quote-details" ${open}>
    <summary>${icon(q.status?'FileCheck2':'SlidersHorizontal',17)}${q.status?'Revision details':'Quote details'}${icon('ChevronDown',16)}</summary>
    ${q.status?`<div class="saved-quote">
      <div>${e(version(q))} · ${e(q.option)} scope ${tag(q.status)}</div>
      ${q.revisionNote?`<p>Internal note · ${e(q.revisionNote)}</p>`:''}
      <p>Saved ${date(q.date,true)} for ${e(q.client)}.</p>
      <p>${q.decided?'Decision recorded '+date(q.decided,true):'Valid through '+expiry(q)}</p></div>`:
      `<div class="draft-details">
        <label class="valid-days">Valid for <input type="number" data-quote="validity" value="${e(q.validity)}"
          min="1" max="365" step="1" required inputmode="numeric" aria-label="Quote validity in days">days
          <span data-expiry>${expiry(q)}</span></label>
        <label>Client note<textarea data-quote="terms" rows="3" placeholder="Scope, allowances or exclusions">${e(q.terms)}</textarea></label>
        ${btn('planTerms','Payment schedule &amp; options','SlidersHorizontal','btn')}
        <small>Set a price or assign work to each option in Estimate. Choose which options to publish together.</small>
      </div>`}
  </details>`;
}

function history(p,current,open) {
  const list=p.quotes.map(q=>btn('showVersion',
    `<span>${e(version(q))} · ${e(q.option)}<small>${date(q.date,true)}</small></span>
    <span>${money(q.total,true)}${tag(q.status)}</span>`,'','quote-version',q.ref,
    `title="${e(q.ref)}" ${current===q?'aria-current="true"':''}`)).join('');
  return `<details class="card quote-history" ${open}>
    <summary>${icon('History',18)}Revision history <b>${p.quotes.length}</b>${icon('ChevronDown',16)}</summary>
    ${list||'<p>Saved quotes and client decisions will appear here.</p>'}
  </details>`;
}

export function quotes(p,t,filter) {
  const saved=p.quotes.find(q=>q.ref===filter.ref);
  const q=saved||proposal(p);
  const open=wide?.matches?'open':'';
  if(!q.groups.length&&!p.quotes.length){
    const note=t.pricingError||(t.lines.length?'Include at least one item in the client quote.':'Start with the work and pricing you want your client to see.');
    return `<div class="heading quote-heading"><h1 tabindex="-1">Quotes</h1>${scope(p)}</div>
      <section class="card">${firstStep('FileText','Build a quote from your estimate',note,
        btn('editEstimate','Open estimate','Calculator','btn primary'))}</section>`;
  }
  return `<div class="heading quote-heading">
    <h1 tabindex="-1">Quotes</h1>
    ${saved?btn('showVersion','Working draft','ArrowLeft','btn'):scope(p)}
    <div class="actions">
      ${btn('editEstimate','<span>Edit estimate</span>','Pencil','btn','','aria-label="Edit estimate" title="Edit estimate"')}
      ${q.groups.length?btn('print','<span>Print / PDF</span>','Printer','btn','','aria-label="Print or save as PDF" title="Print or save as PDF"'):''}
    </div></div>
    <div class="quote-work" data-date="${e(q.date)}">
      <section class="card quote-page" tabindex="0" aria-label="Client proposal">
        ${q.groups.length?proposalView(q):empty(t.pricingError||(t.lines.length?'All items are excluded from this quote.':'Add work to the estimate to build a quote.'),btn('editEstimate','Edit estimate','Calculator','btn primary'))}
      </section>
      <div class="quote-tools">
        ${quoteTotal(q,signed(p))}${quoteDetails(q,open)}${history(p,saved,open)}
      </div>
    </div>`;
}

export function previewField(el) {
  if(el.dataset.quote==='terms'){
    const note=$('.quote-page .proposal-note');
    if(note)note.textContent=el.value.trim();
  }else if(el.validity.valid){
    const day=date(shift($('.quote-work').dataset.date,+el.value),true);
    for(const node of document.querySelectorAll('.quote-work [data-expiry]'))node.textContent=day;
  }
}

export function reviewQuote(p,q,alternatives=[]) {
  const last=p.quotes.find(item=>item.option===q.option);
  const change=last?q.total-last.total:0;
  return `<div class="review-quote">
    <h3>${e(q.name)}</h3>
    <p>${e(q.ref)} · Option ${optionNumber(q.option)} · ${e(optionLabel(q))}</p>
    <div class="review-facts"><div>Prepared for<b>${e(q.client)}</b></div>
      <div>Valid through<b>${expiry(q)}</b></div>
      ${last?amount((change>0?'Increase from ':change<0?'Decrease from ':'Change from ')+e(version(last)),Math.abs(change)):''}
      ${amount('Total incl. HST (CAD)',q.total)}</div>
    ${last?.status==='Pending'?`<p>This replaces ${e(last.ref)} for review. The previous version stays in the history.</p>`:''}
    ${alternatives.length?`<fieldset class="offer-alternative"><legend>Also publish</legend>
      ${alternatives.map(item=>`<div><label><input type="checkbox" name="publishOption" value="${e(item.ref)}">
        <span>${optionNumber(item.option)} · ${e(optionLabel(item))}</span><b>${money(item.total,true)}</b></label>
        <details><summary>Preview ${e(item.ref)}</summary>${proposalView(item)}</details></div>`).join('')}
      <small>Each checked option replaces its previous open revision. Clients choose one option.</small></fieldset>`:''}
    <label class="revision-note">Revision note · Internal only<input name="revisionNote" maxlength="180" placeholder="What changed?"></label>
    <p>${document.body.hasAttribute('data-backend')?'Clients with quote access will see this revision'+(document.body.hasAttribute('data-production')?'.':' in staging.'):'This copy will appear in the sample client view.'} No email will be sent.</p>
  </div>`;
}
