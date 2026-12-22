import {buckets,categories,sum,units} from './model.mjs';
import {$,e,money,icon,btn,ib,empty,metric,title,options,tag,date,go} from './ui.mjs';

export function scope(p) {
  return `<label class="choice"><span class="sr">Quote scope</span><select id="scope">${options([['Base','Base scope'],['Extended','Extended scope']],p.option)}</select></label>`;
}

const display = [
  ['Show price','Item + price','Show item and price','Eye'],
  ['Hide price','Item only','Show item, include price in subtotal','FileText'],
  ['Hide line','Bundled','Show in category subtotal only','Layers3'],
  ['Exclude','Excluded','Remove amount and item from quote','Minus']
];

function quotePicker(l) {
  const mode=l.quote?l.detail:'Exclude';
  const [,label,hint,ico]=display.find(([key])=>key===mode);
  return `<label class="quote-picker" title="${hint}" data-mode="${mode}">
    ${icon(ico,14)}<b>${label}</b>${icon('ChevronDown',13)}
    <select data-line="${l.id}" data-field="display" aria-label="Client quote for ${e(l.name)}">
      ${options(display.map(([key,,text])=>[key,text]),mode)}
    </select>
  </label>`;
}

function numeric(l,key,label,value,attrs='') {
  return `<input type="number" inputmode="decimal" min="${key==='qty'?0.0001:0}" max="${key==='waste'?100:1000000}" step="${key==='fixed'?0.01:0.0001}"
    aria-label="${e(label+' for '+l.name)}" data-line="${l.id}" data-field="${key}" value="${e(value)}" ${attrs}>`;
}

function description(l,action) {
  const detail=[l.trade,l.scope==='Both'?'':l.scope,l.supply==='Client'?'Client supply':''].filter(Boolean).join(' · ');
  return btn(action,`<span>${e(l.name)}</span><small>${e(detail)}</small>`,'','description',l.id,
    `title="Edit ${e(l.name)}" aria-label="Edit ${e(l.name)}"`);
}

function estimateRow(l) {
  const cell=(label,content,cls='')=>`<label class="entry ${cls}"><small>${label}</small>${content}</label>`;
  return `<div class="work-row" data-item="${l.id}" data-cat="${l.cat}">
    <div class="line-lead">
      ${btn('move','','','grip',l.id,`aria-label="Move ${e(l.name)}" aria-haspopup="dialog" title="Drag to move, or click to choose a category and position"`)}
      ${description(l,'line')}
    </div>
    ${cell('Qty',numeric(l,'qty','Quantity',l.qty,'required'),'qty')}
    ${cell('Unit',`<select data-line="${l.id}" data-field="unit" aria-label="Unit for ${e(l.name)}">${options(units,l.unit)}</select>`,'unit')}
    ${cell('Waste %',numeric(l,'waste','Waste percentage',l.waste,'placeholder="0"'),'waste')}
    ${buckets.map((name,i)=>cell(name,!i&&l.supply==='Client'?'<span class="supplied">Client</span>':
      numeric(l,'rate'+i,name+' rate',l.rates[i],'placeholder="—"'),'rate')).join('')}
    <div class="item-cost"><small>Est. cost</small><span>${money(l.cost)}</span></div>
    ${cell('Sell price',numeric(l,'fixed','Sell price override',l.fixed,`placeholder="${money(l.sell)}" title="Enter a fixed line price. Clear to use markup."`),'selling')}
    <div class="visibility"><small>Client quote</small>${quotePicker(l)}</div>
  </div>`;
}

function actualRow(l) {
  return `<div class="grid-row">${description(l,'cost')}
    <span>${money(l.cost)}</span>${btn('cost',l.logged?money(l.actualCost):'Log cost','','link numeric',l.id)}
    <span class="${l.actualCost>l.cost?'accent':''}">${l.logged?money(l.actualCost-l.cost):'—'}</span>
    ${ib('cost','Record '+l.name,'Pencil',l.id)}</div>`;
}

const share = t=>t.sales?(100*t.profit/t.sales).toFixed(1)+'% margin':'—';
function summary(p,t) {
  return `<section class="estimate-summary card" aria-label="Estimate totals">
    <div><span>${icon('Calculator',16)}Estimated cost</span><strong data-sum="cost">${money(t.cost)}</strong></div>
    <label><span>${icon('Pencil',15)}Markup on cost</span>
      <span class="markup"><input id="markup" aria-label="Markup on cost (%)" value="${e(p.markup)}" type="number" required min="0" max="500" step="0.01" inputmode="decimal">%</span>
    </label>
    <div><span>${icon('TrendingUp',16)}Est. profit</span>
      <span class="profit"><strong data-sum="profit">${money(t.profit)}</strong><small data-sum="margin">${share(t)}</small></span></div>
    <div><span>${icon('FileText',16)}Quote before HST</span><strong data-sum="sales">${money(t.sales)}</strong></div>
  </section>`;
}

function bar(p,t) {
  return `<div class="totalbar quote-bar"><span class="included">${icon('CircleCheck')}<span data-sum="count">${t.quoted.length} of ${t.lines.length} included</span></span>
    <span class="tax">HST (${p.tax}%) <b data-sum="tax">${money(t.tax,true)}</b></span>
    <span class="grand-total">Quote incl. HST <b data-sum="total" aria-live="polite">${money(t.total,true)}</b></span>
    ${btn('quote','Preview quote','Eye','btn primary')}</div>`;
}

export function estimate(p,t,filter) {
  const actual=filter.actual;
  const header=actual?title('Actual costs','Cumulative costs by item · CAD before HST',scope(p)):
    `<div class="heading takeoff-heading"><h1 tabindex="-1">Estimate</h1>${scope(p)}
      <div class="actions">${btn('undo','<span>Undo</span>','Undo2','undo','','disabled title="Undo last estimate edit"')}
      ${btn('line','Add item','Plus','btn primary')}</div></div>`;
  const metrics=actual?'<div class="metrics">'+
    metric('Estimate',money(t.cost),t.lines.length+' items','Calculator','go','Estimate')+
    metric('Recorded',money(t.actual),t.recorded.length+' entries','Wallet','go','Actual costs')+
    metric('Matched estimate',money(t.actual-t.variance),'Logged lines only','CircleCheck','go','Actual costs')+
    metric('Variance',money(t.variance),t.variance>0?'Over estimate':t.variance===0?'No difference':'Under estimate','TrendingUp','go','Actual costs')+
    '</div>':summary(p,t);
  const choices = [['','All categories'],...categories.map((label,i)=>[i,label]).filter(([i])=>t.lines.some(l=>l.cat===i))];
  return header+metrics+`<section class="card estimate ${actual?'':'takeoff'}">
    <div class="toolbar"><label class="search">${icon('Search')}<input type="search" aria-label="Search items" placeholder="Search items or trades" value="${e(filter.search)}" id="search"></label>
    <select aria-label="Category" id="category">${options(choices,filter.cat)}</select>
    ${actual?'':`<select aria-label="Cost type" id="bucket">${options([['','All cost types'],...buckets.map((b,i)=>[i,b])],filter.bucket)}</select>
      <span class="move-hint">Drag items to move</span>`}
    ${btn('fold',filter.fold?'Expand all':'Collapse all',filter.fold?'Plus':'Minus','link')}</div>
    <div id="rows">${rows(t,filter)}</div></section>
    ${actual?`<div class="totalbar"><span>Logged cost <b>${money(t.actual,true)}</b></span>${go('Estimate','Estimate')}</div>`:bar(p,t)}`;
}

export function categoryHeader(i,t,filter) {
  const group=visibleLines(t,filter).filter(l=>l.cat===i);
  return group.length?groupHeader(categories[i],i,group,filter.actual,filter.closed.has(i)):'';
}
function groupHeader(label,i,group,actual,fold) {
  const cost=sum(group,l=>actual?l.actualCost||0:l.cost);
  const quote=sum(group,l=>l.quote?l.sell:0);
  return `<div class="group-row" data-category="${i}">${btn('toggle',`<span>${e(label)}</span><small>${group.length}</small>`,fold?'ChevronRight':'ChevronDown','group',i,`aria-expanded="${!fold}"`)}
    ${actual?`<b>${money(cost)}</b>`:`
      ${ib('line','Add to '+label,'Plus',i)}
      <span class="category-money">Cost <b>${money(cost)}</b></span>
      <span class="category-money">Quote <b>${money(quote)}</b></span>
      <label class="set-group" title="Apply one client quote setting to the items shown in this category">Set ${group.length} ${group.length===1?'item':'items'} ${icon('ChevronDown',13)}
        <select data-group="${i}" aria-label="Client quote for ${group.length} shown in ${e(label)}">
          <option value="" disabled selected>Apply to ${group.length} shown</option>
          ${options(display.map(([key,,text])=>[key,text]),'')}
        </select>
      </label>`}</div>`;
}

const headers=`<div class="work-row work-header" aria-hidden="true">
  <span class="rate-label">Unit rates · CAD</span>
  ${['Description','Qty','Unit','Waste %',...buckets,'Est. cost','Sell price','Client quote'].map(s=>`<span>${s}</span>`).join('')}
</div>`;

export function visibleLines(t,filter) {
  const {actual,search,cat,bucket}=filter;
  return t.lines.filter(l=>(cat===''||l.cat===+cat)&&(actual||bucket===''||l.costs[+bucket]>0)&&
    [l.name,l.trade,categories[l.cat]].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
}

export function rows(t,filter) {
  const {actual,closed}=filter;
  const shown=visibleLines(t,filter);
  if(!shown.length)return empty(t.lines.length?'No matching items':'No items in this scope',t.lines.length?btn('clear','Clear filters'):btn('line','Add item','Plus'));
  const head=actual?'<div class="grid-row colheads"><span>Item</span><span>Estimate</span><span>Logged cost</span><span>Variance</span><span></span></div>':headers;
  return `<div class="grid-scroll"><div class="sheet ${actual?'actual':'items'}">${head}`+
    categories.map((label,i)=>{
      const group=shown.filter(l=>l.cat===i);
      if(!group.length)return '';
      return groupHeader(label,i,group,actual,closed.has(i))+
        (closed.has(i)?'':group.map(actual?actualRow:estimateRow).join(''));
    }).join('')+'</div></div>';
}

// Reprice in place so typing and tabbing never replace a focused input.
export function updateAmounts(t,filter,modified) {
  const amounts={cost:money(t.cost),profit:money(t.profit),sales:money(t.sales),margin:share(t),
    tax:money(t.tax,true),total:money(t.total,true),count:`${t.quoted.length} of ${t.lines.length} included`};
  for(const el of document.querySelectorAll('[data-sum]')) {
    const value=amounts[el.dataset.sum];
    if(el.textContent!==value)el.textContent=value;
  }
  const byID=new Map(t.lines.map(l=>[l.id,l]));
  for(const row of document.querySelectorAll('[data-item]')){
    if(modified && row.dataset.item!==modified)continue;
    const item=byID.get(row.dataset.item);
    $('.item-cost span',row).textContent=money(item.cost);
    $('[data-field=fixed]',row).placeholder=money(item.sell);
  }
  const shown=visibleLines(t,filter);
  for(const el of document.querySelectorAll('[data-category]')){
    const group=shown.filter(l=>l.cat===+el.dataset.category);
    const [cost,quote]=el.querySelectorAll('.category-money b');
    cost.textContent=money(sum(group,l=>l.cost));
    quote.textContent=money(sum(group,l=>l.quote?l.sell:0));
  }
}

export function syncQuotePicker(el,l) {
  const picker=el.closest('.quote-picker');
  const [mode,label,hint,ico]=display.find(([key])=>key===(l.quote?l.detail:'Exclude'));
  picker.dataset.mode=mode;
  picker.title=hint;
  $('b',picker).textContent=label;
  $('use',picker).setAttribute('href','#i'+ico);
  el.value=mode;
}
export function sourcing(p,t) {
  const list=t.lines.filter(l=>+l.rates[0]||l.supplier||l.supply==='Client');
  return title('Sourcing','Planned quantities include waste and pack rounding.',scope(p)+go('Estimate','Estimate'))+
    `<section class="card">${list.map(l=>btn('order',`<span class="badge-icon">${icon('Package')}</span><span class="grow">${e(l.name)}<small>${e(l.supplier||'Choose supplier')} · ${l.supply==='Client'?'Client supply':e(l.reference||'Contractor')}</small></span><span>${+l.planned.toFixed(4)} ${e(l.unit)}<small>${l.need?'By '+date(l.need):'No due date'}</small></span>${tag(l.order)}${icon('ChevronRight')}`,'','listrow',l.id)).join('')||empty('Add a material rate in the estimate to start sourcing.')}</section>`;
}
