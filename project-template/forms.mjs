import {categories,buckets,units,price,iso,shift} from './model.mjs';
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

export function settings(p,fresh) {
  return editor(fresh?'Create project':'Project settings',
    hint('Template preview · Use sample details only.')+
    field('Project name','name',p.name,'required maxlength="70"','full')+
    field('Project ID','code',p.code,'required maxlength="26" pattern="[A-Za-z0-9_\\-]+" title="Use letters, numbers, underscores or dashes"')+
    select('Phase','phase',p.phase,['Planning','In progress','On hold','Complete'])+
    field('Client','client',p.client,'required maxlength="70"')+field('Location','site',p.site,'required maxlength="100"')+
    `<fieldset class="full"><legend>Project cover</legend><div class="covers">${covers.map((url,i)=>`<label><input type="radio" name="cover" value="${i}" ${p.cover===i?'checked':''} aria-label="Cover ${i+1}"><img src="${url}" alt=""></label>`).join('')}</div></fieldset>`+
    field('Markup on cost (%)','markup',p.markup,'type="number" min="0" max="500" step="0.01" required')+
    field('HST (%)','tax',p.tax,'type="number" min="0" max="100" step="0.01" required')+
    field('Quote validity (days)','validity',p.validity,'type="number" min="1" max="365" required')+
    select('Active scope','option',p.option,['Base','Extended'])+
    area('Client-facing quote notes','terms',p.terms), fresh?'Create project':'Save changes');
}

export function lineForm(l,fresh,markup) {
  return editor(fresh?'New estimate item':'Edit estimate item',
    field('Description','name',l.name,'required maxlength="110"','full')+
    select('Category','cat',l.cat,categories.map((c,i)=>[i,c]),'full')+
    field('Trade','trade',l.trade)+select('Supplied by','supply',l.supply,['Contractor','Client'])+
    field('Quantity','qty',l.qty,number.replace('min="0"','min="0.0001"')+' required')+
    select('Unit','unit',l.unit,units)+
    `<details class="full measure" ${l.dimensions?.some(Boolean)?'open':''}><summary>Calculate quantity from measurements</summary>
      <div class="fields">${['Repeats','Length','Width','Height'].map((label,i)=>field(label,'dim'+i,l.dimensions?.[i],number.replace('min="0"','min="0.0001"'))).join('')}
      ${hint('Multiply the filled dimensions in the selected unit. Enter a quantity directly to clear measurements.')}</div>
    </details>`+
    field('Material waste (%)','waste',l.waste,number.replace('1000000','100'))+
    field('Pack size','pack',l.pack,number.replace('min="0"','min="0.0001"')+' placeholder="Optional"')+
    `<h3 class="full">Unit rates · CAD</h3>${rates(l.rates)}`+
    field('Fixed sell price','fixed',l.fixed,number.replace('0.0001','0.01')+' placeholder="Auto"')+
    `<output class="full" id="calc">${lineCalc(l,markup)}</output>`+
    select('Scope','scope',l.scope,['Both','Base','Extended'])+
    select('Client display','detail',l.detail,['Show price','Hide price','Hide line'])+
    `<label class="check full"><input name="quote" type="checkbox" ${l.quote?'checked':''}>Include in quote</label>`+
    hint('Hiding a line or price keeps its value in the category total. Uncheck to exclude it entirely.'),fresh?'Add item':'Save item',!fresh);
}
export function lineCalc(l,markup) {
  const r=price(l,markup);
  return `<span>Planned <b>${+r.planned.toFixed(4)} ${e(l.unit)}</b></span><span>Cost <b>${money(r.cost,true)}</b></span><span>Sell <b>${money(r.sell,true)}</b></span>`;
}
export function getRates(f) {
  return buckets.map((_,i)=>f['rate'+i]);
}
export function getLine(f) {
  return {dimensions:[f.dim0,f.dim1,f.dim2,f.dim3],...Object.fromEntries(['name','trade','supply','qty','unit','fixed','waste','pack','scope','detail'].map(k=>[k,f[k]])),
    cat:+f.cat,quote:f.quote==='on',rates:getRates(f)};
}
export function costForm(l) {
  return editor('Record actual cost',`<h3 class="full">${e(l.name)}</h3>`+
    hint('Enter cumulative costs before HST. Leave every field blank to mark unreported. Zero is a recorded cost.')+
    rates(l.actual)+area('Receipt or notes','receipt',l.receipt),'Save costs');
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
export function paymentForm(bill) {
  const left=balance(bill);
  return editor('Record payment',hint(bill.ref+' · '+money(left,true)+' outstanding')+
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
