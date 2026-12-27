import {quoteOptions,phases,projectEdits,totals,iso,shift} from './model.mjs';
import {normalize} from './hub-data.mjs';
import {$,btn,icon,covers,e,money,date} from './ui.mjs';

const coverNames=['Living room','Dining room','Restaurant booths'];

function field(p,key,label,max,unit='') {
  const attrs=unit?`type="number" inputmode="${unit==='%'?'decimal':'numeric'}" max="${max}"
    ${unit==='%'?'min="0" step="0.01"':'min="1" step="1"'}`:`maxlength="${max}"`;
  return `<label>${label}
    <span class="setting-input"><input name="${key}" ${attrs} required value="${e(p[key])}"
      aria-label="${label}${unit?' ('+unit+')':''}" aria-describedby="issue-${key}">
      ${unit?`<span aria-hidden="true">${unit}</span>`:''}</span>
    <small role="alert" id="issue-${key}"></small></label>`;
}

function choices(p,key,label,items) {
  return `<fieldset><legend>${label}</legend>
    <div class="setting-choices">${items.map(item=>`<label>
      <input type="radio" name="${key}" value="${item}" ${p[key]===item?'checked':''}>
      <span>${item}</span></label>`).join('')}</div></fieldset>`;
}

function projectDetails(p) {
  return `<section class="card settings-details" id="settings-details" aria-label="Project details">
    <h2>${icon('FolderKanban',20)}Project details</h2>
    <div class="setting-pair">${field(p,'name','Project name',70)}${field(p,'code','Project ID',26)}</div>
    <div class="setting-pair">${field(p,'client','Client',70)}${field(p,'site','Location',100)}</div>
    ${choices(p,'phase','Phase',phases)}
    <fieldset class="setting-cover">
      <legend class="sr">Project cover</legend>
      <div class="split"><h3>Project cover</h3><small>${icon('Eye',15)}Overview &amp; both portals</small></div>
      <div class="cover-preview" aria-hidden="true">
        <img src="${covers[p.cover]}" alt="">
        <div class="eyebrow"><span data-preview="code"></span><span class="phase"><i></i><span data-preview="phase"></span></span></div>
        <strong data-preview="name"></strong>
        <div>${icon('MapPin',15)}<span data-preview="site"></span>${icon('UserRound',15)}<span data-preview="client"></span></div>
      </div>
      <div class="setting-pictures">${covers.map((url,i)=>`<label>
        <input type="radio" name="cover" value="${i}" ${p.cover===i?'checked':''} aria-label="Cover ${i+1} · ${coverNames[i]}">
        <img src="${url}" alt=""><span>${icon('Check',15)}</span></label>`).join('')}</div>
    </fieldset>
  </section>`;
}

function quoteSettings(p) {
  return `<section class="card settings-quote" id="settings-quote" aria-label="Estimate and quote">
    <h2>${icon('Calculator',20)}Estimate &amp; quote</h2>
    ${choices(p,'option','Active scope',quoteOptions)}
    <div class="setting-numbers">
      ${field(p,'markup','Markup on cost',500,'%')}
      ${field(p,'tax','HST',100,'%')}
      ${field(p,'validity','Quote validity',365,'days')}
    </div>
    <label class="setting-terms"><span class="split">Client note<small>Shown on both quote drafts</small></span>
      <textarea name="terms" rows="3" aria-label="Client note" maxlength="2000"
        placeholder="Scope, allowances or exclusions">${e(p.terms)}</textarea></label>
    <div class="setting-totals">
      <div class="split"><h3>Draft quote</h3>${btn('previewSettings','Preview quote','Eye','link')}</div>
      <div class="setting-summary" aria-live="polite" aria-atomic="true"></div>
    </div>
    <small class="setting-hint">${icon('Info',15)}Saved quotes and invoices stay unchanged.</small>
  </section>`;
}

export function settingsPage(p) {
  return `<form class="settings-page" novalidate>
    <div class="settings-top">
      <div class="heading">
        <h1 tabindex="-1">Project settings</h1>
        <div class="actions">
          ${btn('undo','<span>Undo</span>','Undo2','undo settings-undo','','aria-label="Undo last settings change"')}
          <button type="button" class="discard-settings">Discard</button>
          <button type="submit" class="btn primary" disabled>${icon('Save')}<span>Save<span> changes</span></span></button>
        </div>
      </div>
      <div class="setting-tabs" role="group" aria-label="Settings section">
        <button type="button" aria-controls="settings-details">${icon('FolderKanban',16)}Project</button>
        <button type="button" aria-controls="settings-quote">${icon('Calculator',16)}Pricing &amp; quote</button>
      </div>
    </div>
    <div class="setting-sections">${projectDetails(p)}${quoteSettings(p)}</div>
  </form>`;
}

function breakdown(t,draft,previous) {
  if(!t)return '<p>Check the pricing fields to see the draft total.</p>';
  if(t.pricingError)return '<p>'+e(t.pricingError)+' Open Estimate to adjust the price.</p>';
  if(!t.quoted.length)return `<p>${t.lines.length?'No items included in this quote.':'Add items to the estimate to see a quote.'}</p>`;
  const diff=t.total-previous;
  const count=t.quoted.length;
  const expiry=date(shift(iso(),draft.validity),true);
  return `<small>${t.target===null?'':e(draft.option)+' fixed at '+money(t.target,true)+' · '}${count} quoted item${count===1?'':'s'} · Valid through ${expiry}</small>
    <div class="split">Subtotal<b>${money(t.sales,true)}</b></div>
    <div class="split">HST (${draft.tax}%)<b>${money(t.tax,true)}</b></div>
    <div class="split setting-total"><span>Total (CAD)${diff?`<small>${money(Math.abs(diff),true)} ${diff>0?'more':'less'} than before</small>`:''}</span>
      <strong>${money(t.total,true)}</strong></div>`;
}

export function mountSettings(form,p,projects,filter,{save,preview,status,canUndo,amounts,clients}) {
  const shared=projects.some(job=>job!==p&&!job.archivedOn&&job.clientId===p.clientId);
  const submit=$('[type=submit]',form);
  const discard=$('.discard-settings',form);
  const undo=$('.settings-undo',form);
  const previewButton=$('[data-action=previewSettings]',form);
  const summary=$('.setting-summary',form);
  const tabs=form.querySelectorAll('.setting-tabs button');
  function select(id) {
    form.dataset.section=filter.section=id;
    for(const tab of tabs)tab.setAttribute('aria-pressed',tab.getAttribute('aria-controls')===id);
  }
  for(const tab of tabs)tab.onclick=()=>{
    select(tab.getAttribute('aria-controls'));
    window.scrollTo(0,0);
  };
  select(filter.section||'settings-details');

  // Reprice only when the pricing fields change. A note or name edit should
  // leave even a large estimate alone.
  let last=p,priced=amounts,cover=p.cover;
  function refresh() {
    const {values,errors,changed}=projectEdits(Object.fromEntries(new FormData(form)),projects,p);
    if(changed.includes('client')&&values.client){
      if(shared)errors.client='This client has multiple projects. Rename in Operating Hub → Clients.';
      else if(clients.some(c=>c.id!==p.clientId&&normalize(c.name)===normalize(values.client)))
        errors.client='This client already exists. Assign them in the Operating Hub.';
    }
    const draft={...p,...values};
    let t;
    if(!errors.markup&&!errors.tax&&!errors.validity){
      try{
        if(draft.markup!==last.markup||draft.tax!==last.tax||draft.option!==last.option){
          priced=totals(draft);
          last=draft;
        }
        t=priced;
      }catch{errors.markup='Amount too large. Check the markup and estimate.'}
    }
    const pending=changed.length>0||Object.keys(errors).length>0;
    undo.hidden=pending||!canUndo;
    discard.hidden=!pending;
    const wasPending=!submit.disabled;
    submit.disabled=!pending;
    if(wasPending!==pending)status();
    for(const el of form.querySelectorAll('[aria-describedby]')){
      const issue=errors[el.name]||'';
      el.setAttribute('aria-invalid',!!issue);
      const hint=$('#issue-'+el.name,form);
      if(hint.textContent!==issue)hint.textContent=issue;
    }
    for(const el of form.querySelectorAll('[data-preview]')){
      el.textContent=values[el.dataset.preview]||'—';
    }
    if(cover!==values.cover){
      cover=values.cover;
      $('.cover-preview img',form).src=covers[cover];
    }
    const html=breakdown(t,draft,amounts.total);
    if(summary.innerHTML!==html)summary.innerHTML=html;
    previewButton.hidden=!t?.quoted.length||!!t.pricingError;
    return {draft,errors,values,changed};
  }
  function apply(openPreview=false) {
    const {draft,errors,values,changed}=refresh();
    const key=Object.keys(errors)[0];
    if(key){
      const field=$('[name="'+key+'"]',form);
      select(field.closest('section').id);
      field.focus();
      field.scrollIntoView({block:'center'});
      return false;
    }
    if(openPreview)preview(draft);
    else if(changed.length)save(values);
    return true;
  }
  form.oninput=refresh;
  form.onsubmit=event=>{event.preventDefault();apply()};
  form.onkeydown=event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
      event.preventDefault();
      apply();
    }
  };
  function reset(){form.reset();refresh();$('h1',form).focus({preventScroll:true})}
  discard.onclick=reset;
  previewButton.onclick=()=>apply(true);
  refresh();
  return {get pending(){return !submit.disabled},save:()=>apply(),reset};
}
