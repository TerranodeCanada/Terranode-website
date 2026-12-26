import logo from '../dist/terranode-logo-horizontal.svg';
import {btn,date,e,icon,money} from './ui.mjs';
import {optionLabel,optionNumber,iso,shift} from './model.mjs';

const cash=n=>money(n,true);
const valid=q=>q.status==='Pending'&&(q.openForReview??(shift(q.date,q.validity)>=iso()));
const section=(title,amount)=>`<div><span>${title}</span><b>${cash(amount)}</b></div>`;

// Only issued, still-open alternatives. Pricing never comes from form fields.
export function reader(q,quotes,viewer=q.client){
  const open=valid(q);
  const options=open?quotes.filter(valid).sort((a,b)=>optionNumber(a.option)-optionNumber(b.option)):[];
  const expiry=date(shift(q.date,q.validity),true);
  const state=open?'Valid through '+expiry:q.status==='Pending'?'Expired '+expiry:e(q.status)+' · '+date(q.decided||q.date,true);
  const choices=options.length<2?'':`<div class="offer-intro"><b>Compare ${options.length} options</b><span>Select one to review its scope and payment schedule. Prices include HST.</span></div>
    <div class="offer-options" role="group" aria-label="Choose scope">
    ${options.map((item,i)=>{
      const difference=item.total-options[0].total;
      const note=i?(difference>0?'+':'')+cash(difference)+' vs option '+optionNumber(options[0].option):'Comparison price';
      return btn('chooseQuote',`<span><small>Option ${optionNumber(item.option)}</small>${item.ref===q.ref?icon('Check',16):''}</span><b>${e(optionLabel(item))}</b>
        <strong>${cash(item.total)}</strong>${note?`<small>${note}</small>`:''}`,'','',item.ref,`aria-pressed="${item.ref===q.ref}"`);
    }).join('')}</div>`;
  const scope=q.groups.map(group=>`<section>
    <h4>${e(group.name)}${q.summaryOnly?'':`<b>${cash(group.amount)}</b>`}</h4>
    ${group.items.map(item=>`<div class="offer-line"><span>${e(item.name)}${q.summaryOnly?'':`<small>${e(item.qty)} ${e(item.unit)}</small>`}</span>
      ${q.summaryOnly||item.amount==null?'':`<span>${cash(item.amount)}</span>`}</div>`).join('')}
    </section>`).join('');
  return `<article class="offer" aria-label="Construction proposal">
    <div class="offer-brand"><img src="${e(logo)}" alt="Terranode"><span>${state}</span></div>
    <div class="offer-heading">
      <small>Prepared for ${e(q.client)}</small>
      <h3>${e(q.name)}</h3><span>${e(q.site)}</span>
      <div class="offer-mark" aria-hidden="true">${e(viewer)}</div>
    </div>
    ${choices}
    <div class="offer-summary" aria-live="polite" aria-atomic="true">
      <div><small>Option ${optionNumber(q.option)} · ${e(optionLabel(q))} · Total including HST</small><strong>${cash(q.total)} <span>CAD</span></strong></div>
      <div>${section('Subtotal',q.sales)}${section('HST ('+e(q.taxRate)+'%)',q.tax)}</div>
    </div>
    ${q.terms?`<p class="offer-terms">${e(q.terms)}</p>`:''}
    <div class="offer-body"><section><h3>Scope of work</h3>${scope}</section>
    ${q.schedule?.length?`<section class="offer-plan"><h3>Payment schedule</h3><small>Before HST</small>
      ${q.schedule.map(r=>section(e(r.label)+' <small>'+r.share+'%</small>',r.amount)).join('')}</section>`:''}</div>
    <div class="offer-end"><span>${e(q.ref)} · ${date(q.date,true)}</span>
      <span>Private copy for ${e(viewer)}</span></div>
  </article>`;
}

export function readerBar(q,actions){
  return `<div class="offer-bar"><span>${e(q.option)} · CAD</span><b>${cash(q.total)}</b></div>${actions}`;
}
