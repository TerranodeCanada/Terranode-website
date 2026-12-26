import {displayChoices,displaySetting,quoteDisplay} from './quote-display.mjs';
import {editItem,quoteOptions,categories,buckets,units,price,iso,shift,phases,totals,quantityFromDimensions,filled} from './model.mjs';
import {statuses,orderStatuses,covers,options,e,money,btn,ib} from './ui.mjs';
import {materialOrder} from './orders.mjs';
import {balance} from './billing.mjs';

export function panel(label,body,footer='',wide=false) {
  return `<div class="modal ${wide?'wide':''}"><header><h2 id="dialog-title">${label}</h2>${ib('close','Close','X')}</header>
    <div class="scroll">${body}</div>${footer?`<footer>${footer}</footer>`:''}</div>`;
}
const number = 'type="number" min="0" max="1000000" step="0.0001" inputmode="decimal"';
const field=(label,key,v,attrs='required',cls='')=>`<label class="${cls}">${label}<input name="${key}" value="${e(v)}" ${attrs}></label>`;
const select=(label,key,v,arr,cls='')=>`<label class="${cls}">${label}<select name="${key}">${options(arr,v)}</select></label>`;
const area=(label,key,v)=>`<label class="full">${label}<textarea name="${key}" rows="3" maxlength="2000">${e(v)}</textarea></label>`;
const rates=(values)=>buckets.map((name,i)=>field(name,'rate'+i,values[i],number)).join('');
const hint=txt=>`<p class="full hint">${e(txt)}</p>`;

export function editor(label,content,save,removable=false) {
  const footer=(removable?ib('delete','Delete','Trash2','','ib danger'):'')+
    btn('close','Cancel')+`<button type="submit" class="btn primary">${save}</button>`;
  return `<form>${panel(label,`<div class="fields">${content}</div><p id="message" role="alert"></p>`,footer)}</form>`;
}

// The first project and the New project dialog use the same defaults and fields.
export function projectFields(p,clients=[],editing=false) {
  const choices=clients.map(c=>[c.id,c.name+(c.contact?' · '+c.contact:'')]);
  const locked=editing&&(p.quotes.length||p.invoices.length);
  const person=locked?`<input type="hidden" name="clientId" value="${e(p.clientId)}"><p class="full hint">Client · ${e(p.client)} · Saved documents on file</p>`:
    (clients.length?select('Client','clientId',p.clientId||'',[['','New client…'],...choices],'full'):'')+
    field('Client name','client','','required maxlength="70" placeholder="Name or company"','full hub-client-name')+
    field('Client email','clientEmail','','type="email" autocomplete="off" maxlength="160" placeholder="Optional"','full hub-client-name');
  const settings=
    field('Project ID','code',p.code,'required maxlength="26" pattern="[A-Za-z0-9_\\-]+" title="Use letters, numbers, underscores or dashes"')+
    select('Phase','phase',p.phase,phases)+
    field('Project lead','lead',p.lead,'maxlength="70" placeholder="Optional"')+
    `<fieldset class="full"><legend>Project cover</legend><div class="covers">${covers.map((url,i)=>`<label><input type="radio" name="cover" value="${i}" ${p.cover===i?'checked':''} aria-label="Cover ${i+1}"><img src="${url}" alt=""></label>`).join('')}</div></fieldset>`+
    field('Additional Drive folder (optional, admin only)','folder',p.folder,'maxlength="500" placeholder="Paste folder link or ID"','full')+
    field('Markup on cost (%)','markup',p.markup,'type="number" min="0" max="500" step="0.01" required')+
    field('HST (%)','tax',p.tax,'type="number" min="0" max="100" step="0.01" required')+
    field('Quote validity (days)','validity',p.validity,'type="number" min="1" max="365" required')+
    select('Active scope','option',p.option,quoteOptions)+
    area('Client-facing quote notes','terms',p.terms);
  return field('Project name','name',p.name,'required maxlength="70" placeholder="e.g. Lakeview Kitchen"','full')+
    field('Location','site',p.site,'required maxlength="100" placeholder="Address or city"','full')+person+
    `<details class="full measure job-defaults" ${editing?'open':''}>
      <summary>Project settings <small></small></summary><div class="fields">${settings}</div></details>`;
}

export function newProjectForm(p,clients=[],editing=false) {
  return editor(editing?'Edit project':'Create project',projectFields(p,clients,editing),editing?'Save changes':'Create project');
}

export function mountClientPicker(root) {
  const select=root.querySelector('select[name=clientId]');
  if(select){
    select.onchange=()=>{
      for(const field of root.querySelectorAll('.hub-client-name')){
        field.hidden=field.querySelector('input').disabled=!!select.value;
      }
    };
    select.onchange();
  }
  const settings=root.querySelector('.job-defaults');
  const summary=settings.querySelector('summary small');
  settings.oninput=()=>summary.textContent=[...settings.querySelectorAll('[name=code],[name=phase]')].map(el=>el.value).join(' · ');
  settings.oninput();
}

export function profileForm(kind,person={}) {
  const vendor=kind==='vendor',label=vendor?'vendor':'client';
  return editor((person.id?'Edit ':'New ')+label,
    field(vendor?'Company name':'Client or company','name',person.name,'required maxlength="'+(vendor?80:70)+'"')+
    field('Primary contact','contact',person.contact,'maxlength="80"')+
    field('Email','email',person.email,'type="email" maxlength="160"')+
    field('Phone','phone',person.phone,'type="tel" maxlength="35"')+
    (person.portalAccount&&person.portalAccount.state!=='revoked'?hint('Changing the email revokes all portal access for this contact.'):'')+
    (vendor?field('Trade or service','trade',person.trade,'maxlength="80"')+
      field('Regions served','region',person.region,'maxlength="100"'):'')+
    field('Next action','next',person.next,'maxlength="120"')+
    field('Follow-up date','followUp',person.followUp,'type="date"')+
    area('Internal notes','notes',person.notes),person.id?'Save changes':'Add '+label);
}

export function lineForm(l,fresh,p) {
  const measured=quantityFromDimensions(l.dimensions);
  const quantity=filled(measured)?number.replace('step="0.0001"','step="any"'):number.replace('min="0"','min="0.0001"');
  const calc=lineCalc(l,p);
  return editor(fresh?'New estimate item':'Edit estimate item',
    field('Description','name',l.name,'required maxlength="110"','full')+
    select('Category','cat',l.cat,categories.map((c,i)=>[i,c]),'full')+
    field('Trade','trade',l.trade,'placeholder="Optional"')+select('Supplied by','supply',l.supply,['Contractor','Client'])+
    field('Quantity','qty',filled(measured)?measured:l.qty,quantity+' required')+
    select('Unit','unit',l.unit,units)+
    `<details class="full measure" ${l.dimensions?.some(Boolean)?'open':''}><summary>Calculate quantity from measurements</summary>
      <div class="fields">${['Repeats','Length','Width','Height'].map((label,i)=>field(label,'dim'+i,l.dimensions?.[i],number.replace('min="0"','min="0.0001"'))).join('')}
      ${hint('Multiply the filled dimensions in the selected unit. Enter a quantity directly to clear measurements.')}</div>
    </details>`+
    field('Material waste (%)','waste',l.waste,number.replace('1000000','100'))+
    field('Pack size','pack',l.pack,number.replace('min="0"','min="0.0001"')+' placeholder="Optional"')+
    `<h3 class="full">Unit rates · CAD</h3>${rates(l.rates)}`+
    field('Fixed sell price','fixed',l.fixed,number.replace('0.0001','0.01')+' placeholder="Auto"')+
    `<output class="full" id="calc">${calc.html}</output>`+
    select('Scope','scope',l.scope,[['Both','All options'],...quoteOptions])+
    select('Client quote','display',quoteDisplay(l,p.summaryOnly).visible,calc.choices,'display-choice')+
    hint(p.summaryOnly?'Totals only is on. Item prices stay hidden.':'Only Exclude removes the price from the quote.'),fresh?'Add item':'Save item',!fresh);
}
export function lineCalc(l,p) {
  const option=l.scope==='Both'?p.option:l.scope;
  const fixed=filled(p.optionPrices?.[option]);
  let r;
  if(fixed){
    const lines=p.lines.some(x=>x.id===l.id)?p.lines.map(x=>x.id===l.id?l:x):[...p.lines,l];
    r=totals({...p,option,lines}).lines.find(x=>x.id===l.id);
  }else r=price(l,p.markup);
  const packs=r.packs==null?'':` · ${r.packs} pack${r.packs===1?'':'s'}`;
  const choices=displayChoices(p.summaryOnly,r.sell==null?'':money(r.sell,true));
  const html=`<span>Planned${packs} <b>${+r.planned.toFixed(8)} ${e(l.unit)}</b></span><span>Cost <b>${money(r.cost,true)}</b></span><span>Price <b>${r.sell===null?'Check fixed price':money(r.sell,true)}</b></span><span>In quote before HST <b>${money(l.quote?r.sell:0,true)}</b></span>`;
  return {html,choices};
}
function getRates(f) {
  return buckets.map((_,i)=>f['rate'+i]);
}
export function getLine(f,original,summaryOnly) {
  const {quote,detail}=editItem(original,'display',displaySetting(f.display,original,summaryOnly));
  return {dimensions:[f.dim0,f.dim1,f.dim2,f.dim3],...Object.fromEntries(['name','trade','supply','qty','unit','fixed','waste','pack','scope'].map(k=>[k,f[k]])),
    cat:+f.cat,quote,detail,rates:getRates(f)};
}
export function orderForm(item,tasks) {
  const l=materialOrder(item,tasks);
  return editor('Material order',`<h3 class="full">${e(l.name)}</h3>`+
    field('Supplier','supplier',l.supplier,'maxlength="100"')+select('Status','order',l.order,orderStatuses)+
    select('Schedule task','taskId',l.taskId,[['','Manual date'],...tasks.map(t=>[t.id,t.name])],'full')+
    field('Needed by','need',l.need,'type="date"'+(l.task?' readonly':''))+
    field('Lead time (days)','lead',l.lead,'type="number" min="0" max="3650" step="1" inputmode="numeric"')+
    field('Reference','reference',l.reference,'maxlength="80"','full')+
    hint('A linked delivery follows the task start. Select Manual date to set it independently.'),'Save order');
}
export function taskForm(t) {
  return editor(t?'Edit task':'New task',
    field('Activity','name',t?.name,'required maxlength="75"','full')+
    field('Responsible party','owner',t?.owner,'maxlength="80"')+select('Status','status',t?.status,statuses)+
    field('Start','start',t?.start||iso(),'type="date" required')+field('Finish','end',t?.end||shift(iso(),5),'type="date" required'),t?'Save task':'Add task',!!t);
}
export function paymentForm(bill,context='') {
  const left=balance(bill);
  return editor('Record payment',context+hint(bill.ref+' · '+money(left,true)+' outstanding')+
    field('Amount (CAD)','amount',(left/100).toFixed(2),
      `type="number" inputmode="decimal" min="0.01" max="${left/100}" step="0.01" required`)+
    field('Payment date','date',iso(),`type="date" min="${bill.date}" max="${iso()}" required`)+
    hint('Enter the full amount or a partial payment. This updates the sample only. No funds will move.'),'Record payment');
}

export function movePositions(lines,item,cat) {
  const group=lines.filter(l=>l.cat===cat);
  const peers=group.filter(l=>l.id!==item.id);
  const next=cat===item.cat?group[group.findIndex(l=>l.id===item.id)+1]:null;
  return options([...peers.map(l=>[l.id,'Before '+l.name]),['',peers.length?'End of category':'Only item']],next?.id||'');
}

export function moveForm(item,lines) {
  return editor('Move item',`<strong class="full">${e(item.name)}</strong>
    ${select('Category','moveCat',item.cat,categories.map((name,i)=>[i,name]),'full')}
    <label class="full">Position<select name="before">${movePositions(lines,item,item.cat)}</select></label>
    ${hint('You can also drag the dots beside an item onto a category or between rows.')}`,'Move item');
}
