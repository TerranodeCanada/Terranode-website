import {quoteOptions,buckets,categories,sum,units,signed} from './model.mjs';
import {$,e,money,icon,btn,ib,empty,options,firstStep} from './ui.mjs';

export function scope(p) {
  return `<label class="choice"><small>Scope</small>
    <select id="scope" aria-label="Quote scope">${options(quoteOptions,p.option)}</select>${icon('ChevronDown',15)}</label>`;
}

export function planningScope(p) {
  const quote=signed(p);
  if(!quote)return scope(p);
  const label=e('View accepted '+quote.option+' quote '+quote.ref);
  return btn('revision','<span><small>Accepted</small>'+e(quote.option)+'</span>','CircleCheck','plan-quote',quote.ref,
    `aria-label="${label}" title="${label}"`);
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
  const measured=key==='qty'&&l.dimensions?.some(Boolean);
  return `<input type="number" inputmode="decimal" min="${key==='qty'&&!measured?0.0001:0}" max="${key==='waste'?100:1000000}" step="${measured?'any':key==='fixed'?0.01:0.0001}"
    ${measured?'title="Measured quantity '+e(l.qty)+'. Typing a quantity replaces the measurements."':''}
    aria-label="${e(label+' for '+l.name)}" data-line="${l.id}" data-field="${key}" value="${e(value)}" ${attrs}>`;
}

function description(l,action) {
  const detail=[l.trade,l.scope==='Both'?'':l.scope,l.supply==='Client'?'Client supply':''].filter(Boolean).join(' · ');
  return btn(action,`<span>${e(l.name)}</span><small>${e(detail)}</small>`,'','description',l.id,
    `title="Edit ${e(l.name)}" aria-label="Edit ${e(l.name)}"`);
}

function estimateRow(l) {
  const cell=(label,content,cls='')=>`<label class="estimate-field ${cls}"><small>${label}</small>${content}</label>`;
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
    ${cell('Sell price',numeric(l,'fixed','Sell price override',l.fixed,`placeholder="${money(l.sell)}" title="Set a fixed line price. Clear to calculate automatically."`),'selling')}
    <div class="visibility"><small>Client quote</small>${quotePicker(l)}</div>
  </div>`;
}

const share = t=>t.estimateSales?(100*t.profit/t.estimateSales).toFixed(1)+'% margin':'—';
function priceNote(t){
  if(t.pricingError)return t.pricingError;
  const notes=[];
  if(t.target!==null)notes.push('Fixed lines keep their price. Other lines split the balance by cost.');
  if(t.sales!==t.estimateSales)notes.push('Full estimate '+money(t.estimateSales,true)+' · Excluded '+money(t.estimateSales-t.sales,true)+' · Profit on quote '+money(t.quoteProfit,true));
  return notes.join(' ');
}
function summary(p,t) {
  return `<section class="estimate-summary estimate-pricing card" aria-label="Estimate totals">
    <div><span>${icon('Calculator',16)}Est. cost</span><strong data-sum="cost">${money(t.cost)}</strong></div>
    <label><span>${icon('Pencil',15)}Markup on cost</span>
      <span class="markup"><input id="markup" aria-label="Markup on cost (%)" value="${e(p.markup)}" type="number" required min="0" max="500" step="0.01" inputmode="decimal" ${t.target===null?'':'disabled'}>%</span>
    </label>
    <div class="option-field">
      <label for="option-price">Fixed price <small>excl. HST</small></label>
      <span><input id="option-price" type="number" min="0" max="999999999.99" step="0.01" inputmode="decimal"
        value="${e(p.optionPrices?.[p.option])}" placeholder="Use markup" aria-label="${e(p.option)} fixed price before HST (CAD)"
        aria-describedby="price-note" aria-invalid="${!!t.pricingError}" title="Set the full scope price in CAD. Leave blank for markup.">
        <button type="button" id="clear-price" aria-label="Clear fixed price and use markup" title="Clear and use markup" ${t.target===null?'hidden':''}>${icon('X',15)}</button>
      </span>
    </div>
    <div><span>${icon('TrendingUp',16)}Est. profit</span>
      <span class="profit"><strong data-sum="profit">${money(t.profit)}</strong><small data-sum="margin">${share(t)}</small></span></div>
    <div><span>${icon('FileText',16)}Pre-tax quote</span><strong data-sum="sales">${money(t.sales)}</strong></div>
    <p id="price-note" data-error="${!!t.pricingError}" role="status">${e(priceNote(t))}</p>
  </section>`;
}

function bar(p,t) {
  return `<div class="totalbar quote-bar"><span class="included">${icon('CircleCheck')}<span data-sum="count">${t.quoted.length} of ${t.lines.length} included</span></span>
    <span class="tax">HST (${p.tax}%) <b data-sum="tax">${money(t.tax,true)}</b></span>
    <span class="grand-total">Quote incl. HST <b data-sum="total" aria-live="polite">${money(t.total,true)}</b></span>
    ${btn('quote','Preview quote','Eye','btn primary','',t.pricingError||!t.quoted.length?'disabled':'')}</div>`;
}

export function estimate(p,t,filter) {
  const header=`<div class="heading takeoff-heading"><h1 tabindex="-1">Estimate</h1>${scope(p)}
      <div class="actions">${btn('undo','<span>Undo</span>','Undo2','undo','','disabled title="Undo last estimate edit" aria-label="Undo last estimate edit"')}
      ${t.lines.length?btn('line','<span>Add item</span>','Plus','btn primary','','aria-label="Add item"'):''}</div></div>`;
  if(!t.lines.length){
    const detail=p.lines.length?'This scope is empty. Choose the other scope above or add work here.':
      'Set quantities and rates here. You choose which details appear on the client quote.';
    return header+summary(p,t)+`<section class="card estimate takeoff">
      <div id="rows" class="estimate-start">${firstStep('Calculator',p.option+' estimate',detail,
        btn('line','Add first item','Plus','btn primary'))}</div></section>`+bar(p,t);
  }
  const choices = [['','All categories'],...categories.map((label,i)=>[i,label]).filter(([i])=>t.lines.some(l=>l.cat===i))];
  return header+summary(p,t)+`<section class="card estimate takeoff">
    <div class="toolbar"><label class="search">${icon('Search')}<input type="search" aria-label="Search items" placeholder="Search items or trades" value="${e(filter.search)}" id="search"></label>
    <select aria-label="Category" id="category">${options(choices,filter.cat)}</select>
    <select aria-label="Cost type" id="bucket">${options([['','All cost types'],...buckets.map((b,i)=>[i,b])],filter.bucket)}</select>
    <span class="move-hint">Drag items to move</span>
    ${btn('fold',filter.fold?'Expand all':'Collapse all',filter.fold?'Plus':'Minus','link')}</div>
    <div id="rows">${rows(t,filter)}</div></section>
    ${bar(p,t)}`;
}

export function categoryHeader(i,t,filter) {
  const group=visibleLines(t,filter).filter(l=>l.cat===i);
  return group.length?groupHeader(categories[i],i,group,filter.closed.has(i)):'';
}
function groupHeader(label,i,group,fold) {
  const cost=sum(group,l=>l.cost);
  const quote=group[0].sell===null?null:sum(group,l=>l.quote?l.sell:0);
  return `<div class="group-row" data-category="${i}">${btn('toggle',`<span>${e(label)}</span><small>${group.length}</small>`,fold?'ChevronRight':'ChevronDown','group',i,`aria-expanded="${!fold}"`)}
      ${ib('line','Add to '+label,'Plus',i)}
      <span class="category-money">Cost <b>${money(cost)}</b></span>
      <span class="category-money">Quote <b>${money(quote)}</b></span>
      <label class="set-group" title="Apply one client quote setting to the items shown in this category">Set ${group.length} ${group.length===1?'item':'items'} ${icon('ChevronDown',13)}
        <select data-group="${i}" aria-label="Client quote for ${group.length} shown in ${e(label)}">
          <option value="" disabled selected>Apply to ${group.length} shown</option>
          ${options(display.map(([key,,text])=>[key,text]),'')}
        </select>
      </label></div>`;
}

const headers=`<div class="work-row work-header" aria-hidden="true">
  <span class="rate-label">Unit rates · CAD</span>
  ${['Description','Qty','Unit','Waste %',...buckets,'Est. cost','Sell price','Client quote'].map(s=>`<span>${s}</span>`).join('')}
</div>`;

export function visibleLines(t,filter) {
  const {search,cat,bucket}=filter;
  return t.lines.filter(l=>(cat===''||l.cat===+cat)&&(bucket===''||l.costs[+bucket]>0)&&
    [l.name,l.trade,categories[l.cat]].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
}

export function rows(t,filter) {
  const {closed}=filter;
  const shown=visibleLines(t,filter);
  if(!shown.length)return empty(t.lines.length?'No matching items':'No items in this scope',t.lines.length?btn('clear','Clear filters'):btn('line','Add item','Plus'));
  return `<div class="grid-scroll"><div class="sheet items">${headers}`+
    categories.map((label,i)=>{
      const group=shown.filter(l=>l.cat===i);
      if(!group.length)return '';
      return groupHeader(label,i,group,closed.has(i))+
        (closed.has(i)?'':group.map(estimateRow).join(''));
    }).join('')+'</div></div>';
}

// Reprice in place so typing and tabbing never replace a focused input.
export function updateAmounts(t,filter,modified) {
  $('#markup').disabled=t.target!==null;
  $('#clear-price').hidden=t.target===null;
  $('#price-note').textContent=priceNote(t);
  $('#price-note').dataset.error=!!t.pricingError;
  $('#option-price').setAttribute('aria-invalid',!!t.pricingError);
  $('.quote-bar [data-action=quote]').disabled=!!t.pricingError||!t.quoted.length;
  const amounts={cost:money(t.cost),profit:money(t.profit),sales:money(t.sales),margin:share(t),
    tax:money(t.tax,true),total:money(t.total,true),count:`${t.quoted.length} of ${t.lines.length} included`};
  for(const el of document.querySelectorAll('[data-sum]')) {
    const value=amounts[el.dataset.sum];
    if(el.textContent!==value)el.textContent=value;
  }
  const byID=new Map(t.lines.map(l=>[l.id,l]));
  for(const row of document.querySelectorAll('[data-item]')){
    if(modified && t.target===null && row.dataset.item!==modified)continue;
    const item=byID.get(row.dataset.item);
    $('.item-cost span',row).textContent=money(item.cost);
    $('[data-field=fixed]',row).placeholder=money(item.sell);
  }
  const shown=visibleLines(t,filter);
  for(const el of document.querySelectorAll('[data-category]')){
    const group=shown.filter(l=>l.cat===+el.dataset.category);
    const [cost,quote]=el.querySelectorAll('.category-money b');
    cost.textContent=money(sum(group,l=>l.cost));
    quote.textContent=money(t.pricingError?null:sum(group,l=>l.quote?l.sell:0));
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
