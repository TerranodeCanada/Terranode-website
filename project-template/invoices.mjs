import logo from '../dist/terranode-logo-horizontal.svg';
import {$,e,money,date,btn,icon,tag,empty,options,sortTasks,firstStep} from './ui.mjs';
import {iso,shift,percent} from './model.mjs';
import {billing,initialDraft,invoiceDraft,paidAmount,balance,readAmount} from './billing.mjs';
import {editor} from './forms.mjs';

const cash=n=>money(n,true);
const pair=(label,value)=>`<div><span>${label}</span><b>${cash(value)}</b></div>`;
const overdue=i=>balance(i)>0&&i.due<iso();
const state=i=>overdue(i)?'<span class="tag clay">Overdue</span>':tag(i.status);

// The same client document appears beside the editor, in the portal and on paper.
export function invoiceView(i,draft=false) {
  const paid=draft?0:paidAmount(i);
  const work=i.work?.filter(name=>name!==i.label);
  const issuer=i.issuer;
  return `<article class="proposal invoice-paper">
    <div class="proposal-brand"><img src="${e(logo)}" alt="Terranode">
      <div><b>Progress invoice</b><span>${e(i.ref)}</span></div></div>
    ${issuer?`<div class="invoice-issuer" aria-label="Invoice issuer">
      <span>Legal payee <strong>${e(issuer.name)}</strong></span>
      ${issuer.hst?`<span>GST/HST <strong>${e(issuer.hst)}</strong></span>`:''}
      ${issuer.address?`<span class="invoice-address">${e(issuer.address)}</span>`:''}
    </div>`:''}
    <div class="proposal-title"><h2>${e(i.name)}</h2>${draft?tag('Draft'):state(i)}</div>
    <div class="proposal-place">${icon('MapPin',15)}${e(i.site)}</div>
    <dl class="proposal-info">
      <div><dt>Bill to</dt><dd>${e(i.client)}</dd></div>
      <div><dt>Quote</dt><dd>${e(i.quote)}</dd></div>
      <div><dt>Invoice date</dt><dd>${date(i.date,true)}</dd></div>
      <div><dt>Due date</dt><dd>${date(i.due,true)}</dd></div>
    </dl>
    <div class="bill-work"><span>${e(i.label)||'Milestone'}</span><b>${cash(i.sales)}</b></div>
    ${work?.length?`<ul class="bill-work-list">${work.map(name=>`<li>${e(name)}</li>`).join('')}</ul>`:''}
    <div class="proposal-end">
      <div class="invoice-settlement${issuer?.instructions?' has-instructions':''}">
        ${issuer?.instructions?`<section class="invoice-payment" aria-label="Payment instructions">
          <h3>${paid&&!balance(i)?'Payment details':'How to pay'}</h3>
          <p>${e(issuer.instructions)}</p>
          <span>Payment reference</span><strong>${e(i.ref)}</strong>
        </section>`:''}
      <div class="proposal-sums">
        ${pair('Subtotal',i.sales)}
        ${pair('HST ('+e(i.taxRate)+'%)',i.tax)}
        ${paid?pair('Invoice total',i.total)+pair('Paid',-paid):''}
        ${pair(paid?'Balance due (CAD)':'Total (CAD)',draft?i.total:balance(i))}
      </div>
      </div>
      <small>Terranode · terranode.ca <span>${draft?'Draft for review only':'Issued invoice'}${i.paid?' · Paid '+date(i.paid,true):''}</span></small>
    </div>
  </article>`;
}

export function invoiceSettings(profile){
  const text=(key,label,max,rows)=>`<label class="full">${label}
    ${rows?`<textarea name="${key}" maxlength="${max}" rows="${rows}">${e(profile[key])}</textarea>`:
    `<input name="${key}" maxlength="${max}" value="${e(profile[key])}" ${key==='name'?'required':''}>`}
  </label>`;
  return editor('Billing details',
    '<p class="full hint">Shared across all projects. New invoices keep these details as issued. Existing invoices stay unchanged.</p>'+
    text('name','Legal payee',120)+text('hst','GST/HST number',24)+
    text('address','Billing address (optional)',300,2)+
    text('instructions','Verified payment instructions (optional)',1200,3)+
    '<p class="full hint">Enter only payment details you have checked. Leave blank until confirmed. Saving confirms these details for future invoices.</p>',
    'Save for future invoices').replace('<form>','<form data-invoice-profile>');
}

function summary({quote:q,left,paid,outstanding,contract,adjustment}) {
  const accepted=q.status==='Accepted',pending=q.status==='Pending';
  const metric=(label,amount,ico,tax='before HST')=>`<div><span>${icon(ico,16)}${label} <small>${tax}</small></span><strong>${cash(amount)}</strong></div>`;
  if(!accepted)return `<section class="card bill-source">
    ${metric(pending?'Pending quote':'Working quote',q.sales,'FileText')}
    <p><b>Private draft</b>${pending?'Review this quote in Client view. Approval unlocks invoicing.':'Save a quote and get client approval to start invoicing.'}</p>
    ${pending?btn('asClient','Review as client','Eye','btn',q.ref):btn('showVersion','Open quote'+icon('ArrowUpRight',15))}
  </section>`;
  return `<section class="card bill-source bill-stats" aria-label="Project billing">
    ${metric(adjustment?'Revised contract':'Contract',contract,'FileCheck2')+metric('Unbilled',left,'ReceiptText')}
    ${metric('Outstanding',outstanding,'Clock3','incl. HST')+metric('Paid',paid,'CircleCheck','incl. HST')}
  </section>`;
}

const amountText=n=>(n/100).toFixed(2);
const percentage=(amount,base)=>amount?String(+((100*amount)/base).toFixed(2)):'';
const terms=[0,7,14,28,30];
const dueOptions=()=>terms.map(n=>[shift(iso(),n),n?n+' days':'Today']).concat([['','Custom']]);
function draftTools(p,account,draft) {
  const {quote:q,left}=account;
  const quick=[10,20,25,50].map(n=>[percent(q.sales,n),n+'%']).concat([[left,'Remaining']]);
  const {items,openChanges,next,adjustment}=account;
  const basis=options([
    ...(next?[['plan',next.label+' · '+cash(next.due)]]:[]),
    ['manual','Custom amount'],['remaining','Final balance · '+cash(left)],
    ...(items.length?[['items','Select accepted items']]:[]),
    ...openChanges.map(c=>['change-'+c.id,'Change · '+c.label+' · '+cash(c.amount)])
  ],draft.itemIds?'items':draft.changeId?'change-'+draft.changeId:next&&draft.label===next.label&&readAmount(draft.amount)===next.due?'plan':'manual');
  const tasks=sortTasks(p);
  return `<form class="bill-form" novalidate aria-label="New invoice">
    <div class="card bill-fields">
      <div class="split"><h2>New invoice</h2>${btn('resetBill','Reset','RotateCcw','link')}</div>
      <label>Bill for<select name="basis">${basis}</select></label>
      ${adjustment?`<small class="bill-adjustment">Original ${cash(q.sales)} · Changes ${cash(adjustment)}</small>`:''}
      <div class="bill-items" hidden>${items.map(l=>`<label><input type="checkbox" name="work" value="${e(l.id)}" ${draft.itemIds?.includes(l.id)?'checked':''}><span>${e(l.name)}</span><b>${cash(l.amount)}</b></label>`).join('')}</div>
      <div class="bill-milestone"><div class="split"><label for="bill-label">Milestone</label>
        ${tasks.length?`<label class="from-plan">${icon('CalendarDays',15)}From schedule${icon('ChevronDown',14)}
          <select name="milestone" aria-label="Use a scheduled task as the milestone">${options([['','Choose task'],...tasks.map(t=>[t.id,t.name])],'')}</select></label>`:''}
      </div><input name="label" id="bill-label" value="${e(draft.label)}" maxlength="85" required placeholder="Describe the work"></div>
      <div class="bill-selection" hidden><span>Selected before HST</span><b></b></div>
      <div class="bill-pair bill-amount"><label>Amount before HST<span class="bill-currency"><input type="number" name="amount" inputmode="decimal" min="0.01" max="${amountText(left)}" step="0.01" value="${e(draft.amount)}" required></span></label>
        <label>% of quote<input type="number" name="share" inputmode="decimal" min="0.01" max="100" step="0.01" value="${percentage(readAmount(draft.amount),q.sales)}"></label>
      </div>
      <div class="bill-quick" role="group" aria-label="Quick amounts">
        ${quick.map(([amount,label])=>btn('setBill',label,'','',amount,amount<=0||amount>left?'disabled':'')).join('')}
      </div>
      <div class="bill-pair"><label>Due date<input name="due" type="date" required min="${iso()}" max="9999-12-31" value="${e(draft.due)}"></label>
        <label>Terms<select name="terms">${options(dueOptions(),draft.due)}</select></label></div>
      <div class="bill-after"><span>Left to invoice before HST</span><b></b></div>
      <p class="bill-error" id="bill-error" role="alert"></p>
    </div>
    <div class="quote-total bill-total">
      <div class="quote-figure"><span>Total incl. HST <span>CAD</span></span><strong aria-live="polite"></strong></div>
      <button type="submit" class="btn">${q.status==='Accepted'?'Review &amp; save':'Preview invoice'}${icon('ArrowRight',16)}</button>
    </div>
  </form>`;
}

function history(p,current) {
  const due=balance(current);
  return `<div class="bill-archive">
    <section class="card bill-list">
      <div class="split"><h2>Invoice history</h2><span>${p.invoices.length}</span></div>
      <div class="bill-records">${p.invoices.map(i=>btn('selectBill',`<span>${e(i.label)}
        <small>${e(i.ref)} · ${i.paid?'Paid '+date(i.paid):'Due '+date(i.due)}</small></span>
        <span>${cash(i.total)}${state(i)}</span>`,'','quote-version',i.ref,i===current?'aria-current="true"':'')).join('')}
      </div>
    </section>
    <div class="quote-total bill-total">
      <div class="quote-figure"><span>Balance due <span>CAD</span></span><strong>${cash(due)}</strong></div>
      ${due?btn('paid','Record payment','Banknote','btn',current.ref):`<span class="bill-paid">${icon('CircleCheck')} Paid in full</span>`}
      ${paidAmount(current)?btn('payments','Payment history'+icon('ChevronRight',14),'','link',current.ref):''}
    </div>
  </div>`;
}

export function invoices(p,t,filter) {
  const account=billing(p);
  const {quote:q,left}=account;
  const selected=p.invoices.find(i=>i.ref===filter.ref)||(!left&&p.invoices[0]);
  const draft=initialDraft(p,account);
  const back=selected&&left>0?btn('invoice','New invoice','Plus','btn primary'):'';
  const archive=!selected&&p.invoices.length?btn('selectBill','History ('+p.invoices.length+')','History','btn',p.invoices[0].ref):'';
  const source=q.status==='Accepted'?btn('showVersion','Accepted quote'+icon('ArrowUpRight',15),'','link',q.ref):'';
  const print=btn('print','<span>Print / PDF</span>','Printer','btn','','aria-label="Print or save as PDF" title="Print or save as PDF"');
  const header=`<div class="heading bill-heading"><h1 tabindex="-1">Invoices</h1>${source}
    <div class="actions">${btn('invoiceSettings','Billing details','Settings','btn')}${archive}${q.sales?print:''}${back}</div></div>`;
  if(!q.sales)return header+`<section class="card">${firstStep('ReceiptText','Prepare your first invoice',
    q.status==='Accepted'?'This contract has no billable amount.':t.pricingError||'Add priced work to your estimate. You can issue an invoice once the client approves the quote.',
    source||btn('editEstimate','Open estimate','Calculator','btn primary'))}</section>`;
  if(!left&&!selected)return header+summary(account)+`<div class="card">${empty('Approved credits cover the contract. There is no balance to invoice.',source)}</div>`;
  return header+summary(account)+`<div class="billing">
    <section class="card bill-preview" aria-label="Client invoice" tabindex="0">
      ${selected?invoiceView(selected):''}
    </section>
    ${selected?history(p,selected):draftTools(p,account,draft)}
  </div>`;
}

export function mountInvoice(form,p,remember,review) {
  const account=billing(p);
  const {quote,left}=account;
  const {amount,share,due,terms,label,milestone,basis}=form.elements;
  const checklist=$('.bill-items',form);
  const preview=$('.bill-preview');
  const warning=$('.bill-error',form);
  const picks=[...form.querySelectorAll('[data-action=setBill]')];
  let draft=initialDraft(p,account);

  function selectBasis(reset=true){
    const mode=basis.value;
    const selecting=mode==='items';
    checklist.hidden=!selecting;
    const change=account.openChanges.find(c=>'change-'+c.id===mode);
    const locked=selecting||!!change;
    amount.readOnly=share.readOnly=locked;
    $('.bill-quick',form).hidden=$('.bill-amount',form).hidden=$('.bill-milestone',form).hidden=locked;
    $('.bill-selection',form).hidden=!locked;
    if(mode==='manual'){
      if(reset)label.value='Progress payment';
      return;
    }
    if(selecting){
      const ids=new Set(new FormData(form).getAll('work'));
      const selected=account.items.filter(l=>ids.has(l.id));
      const sales=selected.reduce((n,l)=>n+l.amount,0);
      amount.value=sales?amountText(sales):'';
      if(reset)label.value='Selected work';
    }else{
      const row=mode==='plan'?account.next:change;
      if(reset)label.value=row?.label||'Final balance';
      amount.value=amountText(change?.amount??row?.due??left);
    }
    share.value=percentage(readAmount(amount.value),quote.sales);
  }

  function update() {
    draft={quote:quote.ref,label:label.value,amount:amount.value,due:due.value};
    if(basis.value==='items')draft.itemIds=new FormData(form).getAll('work');
    if(basis.value.startsWith('change-'))draft.changeId=basis.value.slice(7);
    const result=invoiceDraft(account,draft);
    const {bill}=result;
    const invalidShare=!amount.value&&!share.readOnly&&!share.validity.valid;
    const field=invalidShare?'share':result.field;
    const error=invalidShare?'Enter a percentage from 0.01 to 100.':result.error;
    preview.innerHTML=invoiceView(bill,true);
    $('.bill-selection b',form).textContent=cash(bill.sales);
    $('.bill-after b',form).textContent=cash(bill.total==null?null:left-bill.sales);
    $('.quote-figure strong',form).textContent=cash(bill.total);
    warning.textContent=error||'';
    for(const input of [label,amount,share,due,basis]){
      const invalid=input.name===field;
      input.setAttribute('aria-invalid',invalid);
      if(invalid)input.setAttribute('aria-describedby',warning.id);
      else input.removeAttribute('aria-describedby');
    }
    const active=picks.findLast(b=>!b.disabled&&bill.sales===+b.dataset.id);
    for(const b of picks)b.setAttribute('aria-pressed',b===active);
    terms.value=[...terms.options].some(o=>o.value===due.value)?due.value:'';
    $('[data-action=print]').disabled=!!error;
    return {bill,field};
  }
  function syncAmount(){
    share.value=percentage(readAmount(amount.value),quote.sales);
    update();
  }
  function save(){
    const previous=p.invoiceDrafts?.[quote.option];
    if(!previous||JSON.stringify(draft)!==JSON.stringify(previous))remember(quote.option,draft);
  }
  form.addEventListener('input',({target})=>{
    if(target===basis||target.name==='work')return;
    if(target===amount||target===share)basis.value='manual';
    if(target===share){
      const n=+share.value;
      amount.value=n>0&&n<=100&&share.validity.valid?amountText(percent(quote.sales,n)):'';
    }
    if(target===amount)return syncAmount();
    if(target!==milestone&&target!==terms)update();
  });
  form.addEventListener('change',({target})=>{
    if(target===basis||target.name==='work')selectBasis(target===basis);
    if(target===milestone){
      const task=p.tasks.find(t=>t.id===milestone.value);
      if(task)label.value=task.name;
      milestone.value='';
    }
    if(target===terms){
      if(terms.value)due.value=terms.value;
      else return due.focus();
    }
    update();
    save();
  });
  form.addEventListener('click',event=>{
    const {action,id}=event.target.closest('button')?.dataset||{};
    if(action==='setBill'){
      if(amount.readOnly)return;
      basis.value=id===String(left)?'remaining':'manual';
      if(basis.value==='manual'&&label.value==='Final balance')label.value='Progress payment';
      if(basis.value==='remaining')label.value='Final balance';
      amount.value=amountText(+id);
    }
    else if(action==='resetBill') {
      basis.value=account.next?'plan':'manual';
      for(const box of checklist.querySelectorAll('input'))box.checked=false;
      selectBasis();
      const defaults=initialDraft({},account);
      amount.value=defaults.amount;
      label.value=defaults.label;
      due.value=defaults.due;
    }else return;
    syncAmount();
    save();
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const {bill,field}=update();
    if(field){
      (amount.readOnly?basis:form.elements[field]).focus();
      return warning.scrollIntoView({block:'nearest'});
    }
    save();
    review(bill);
  });
  selectBasis(false);
  update();
}

export function paymentHistory(i) {
  const entries=i.payments?.length?i.payments:[{date:i.paid,amount:i.total}];
  return `<h3>${e(i.ref)}</h3><div class="review-facts">
    ${entries.map(r=>pair(date(r.date,true),r.amount)).join('')}
    ${pair('Balance due',balance(i))}
  </div>`;
}
