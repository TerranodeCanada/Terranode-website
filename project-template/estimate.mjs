import {buckets,categories,sum,units} from './model.mjs';
import {e,money,icon,btn,ib,empty,metric,title,options,tag,date,go} from './ui.mjs';

export function scope(p) {
  return `<label class="choice"><span class="sr">Quote scope</span><select id="scope">${options([['Base','Base scope'],['Extended','Extended scope']],p.option)}</select></label>`;
}
function field(l,name,label,value) {
  const attr = `aria-label="${e(label+' for '+l.name)}" data-line="${l.id}" data-field="${name}"`;
  if (name==='quote') return `<input type="checkbox" ${attr} ${value?'checked':''}>`;
  if (name==='unit') return `<select ${attr}>${options(units,value)}</select>`;
  return `<input type="number" inputmode="decimal" min="${name==='qty'?0.0001:0}" max="${name==='waste'?100:1000000}" step="0.0001" placeholder="—" value="${e(value)}" ${attr} ${name==='qty'?'required':''}>`;
}
export function estimate(p,t,filter) {
  const actual=filter.actual;
  const lines=actual?t.lines:p.lines;
  const header=actual?title('Actual costs','Cumulative costs by item · CAD before HST',scope(p)):
    title('Estimate','Takeoff, rates & costing · CAD before HST',scope(p)+btn('quote','Preview quote','Eye')+btn('line','Add item','Plus','btn primary'));
  const summary=actual?
    metric('Estimate',money(t.cost),t.lines.length+' items','Calculator','go','Estimate')+
    metric('Recorded',money(t.actual),t.recorded.length+' entries','Wallet','go','Actual costs')+
    metric('Matched estimate',money(t.actual-t.variance),'Logged lines only','CircleCheck','go','Actual costs')+
    metric('Variance',money(t.variance),t.variance>0?'Over estimate':t.variance===0?'No difference':'Under estimate','TrendingUp','go','Actual costs'):
    metric('Estimated cost',money(t.cost),t.lines.length+' active items','Calculator','go','Estimate')+
    metric('Markup',p.markup+'%','Edit project rates','Pencil','settings')+
    metric('Quote value',money(t.sales),t.quoted.length+' included','FileText','quote')+
    metric('Est. profit',money(t.profit),t.sales?(100*t.profit/t.sales).toFixed(1)+'% margin':'—','TrendingUp','go','Estimate');
  const choices = [['','All categories'],...categories.map((label,i)=>[i,label]).filter(([i])=>lines.some(l=>l.cat===i))];
  return header+`<div class="metrics">${summary}</div><section class="card estimate">
    <div class="toolbar">${actual?'':`<div class="segment">${['Summary','Unit rates'].map((label,i)=>btn('rates',label,'','',i,`aria-pressed="${!!i===filter.rates}"`)).join('')}</div>`}<label class="search">${icon('Search')}<input type="search" aria-label="Search items" placeholder="Search items or trades" value="${e(filter.search)}" id="search"></label>
    <select aria-label="Category" id="category">${options(choices,filter.cat)}</select>
    ${actual||filter.rates?'':`<select aria-label="Cost type" id="bucket">${options([['','All cost types'],...buckets.map((b,i)=>[i,b])],filter.bucket)}</select>`}
    ${btn('fold',filter.fold?'Expand all':'Collapse all',filter.fold?'Plus':'Minus','link')}</div>
    <div id="rows">${rows(t,filter)}</div></section>
    <div class="totalbar"><span>${actual?'Logged cost':'Quote incl. '+p.tax+'% HST'} <b>${money(actual?t.actual:t.total,true)}</b></span>
    ${actual?go('Estimate','Estimate'):btn('quote','Review quote'+icon('ArrowRight'),'','btn primary')}</div>`;
}
export function rows(t,filter) {
  const {actual,search,cat,bucket,closed,rates}=filter;
  const shown=t.lines.filter(l=>(cat===''||l.cat===+cat)&&(actual||bucket===''||l.costs[+bucket]>0)&&
    [l.name,l.trade,categories[l.cat]].join(' ').toLowerCase().includes(search.toLowerCase()));
  if(!shown.length) return empty(t.lines.length?'No matching items':'No items in this scope',t.lines.length?btn('clear','Clear filters'):btn('line','Add item','Plus'));
  return `<div class="grid-scroll"><div class="sheet ${actual?'actual':rates?'rates':''}">
    <div class="grid-row colheads">${(actual?['Item','Estimate','Logged cost','Variance','']:rates?['Item','Qty','Waste %',...buckets,'Est. cost','']:['Description','Qty','Unit','Unit cost','Est. cost','Sell price','Quote','']).map(x=>`<span>${x}</span>`).join('')}</div>`+
    categories.map((label,i)=>{
      const group=shown.filter(l=>l.cat===i);
      if(!group.length)return '';
      const fold=closed.has(i);
      return `<div class="group-row">${btn('toggle',`<span>${e(label)}</span><small>${group.length}</small>`,fold?'ChevronRight':'ChevronDown','group',i,`aria-expanded="${!fold}"`)}
        <b>${money(sum(group,l=>actual?l.actualCost||0:l.cost))}</b>${actual?'':ib('line','Add to '+label,'Plus',i)}</div>`+
        (fold?'':group.map(l=>{
          const action=actual?'cost':'line';
          return `<div class="grid-row">
            ${btn(action,`<span>${e(l.name)}</span><small>${e(l.trade)}${rates?' · '+e(l.unit):''}${l.scope!=='Both'?' · '+l.scope:''}${l.supply==='Client'?' · Client supply':''}</small>`,'','description',l.id)}
            ${actual?`<span>${money(l.cost)}</span>${btn('cost',l.logged?money(l.actualCost):'Log cost','','link numeric',l.id)}
            <span class="${l.actualCost>l.cost?'accent':''}">${l.logged?money(l.actualCost-l.cost):'—'}</span>`:
            `<label class="cell"><small>Qty</small>${field(l,'qty','Quantity',l.qty)}</label>
            ${rates?`<label class="cell"><small>Waste %</small>${field(l,'waste','Waste',l.waste)}</label>
              ${buckets.map((b,j)=>`<label class="cell"><small>${b}</small>${!j&&l.supply==='Client'?'Client':field(l,'rate'+j,b,l.rates[j])}</label>`).join('')}<span>${money(l.cost)}</span>`:
            `<label class="cell"><small>Unit</small>${field(l,'unit','Unit',l.unit)}</label>
            ${btn('line',money(Math.round(l.cost/l.qty),true),'','link numeric',l.id)}
            <span>${money(l.cost)}</span><b>${money(l.sell)}</b><label class="mark">${field(l,'quote','Include in quote',l.quote)}<small>Quote</small></label>`}`}
            ${ib(action,'Edit '+l.name,'Pencil',l.id)}</div>`;
        }).join(''));
    }).join('')+'</div></div>';
}
export function sourcing(p,t) {
  const list=t.lines.filter(l=>+l.rates[0]||l.supplier||l.supply==='Client');
  return title('Sourcing','Planned quantities include waste and pack rounding.',scope(p)+go('Estimate','Estimate'))+
    `<section class="card">${list.map(l=>btn('order',`<span class="badge-icon">${icon('Package')}</span><span class="grow">${e(l.name)}<small>${e(l.supplier||'Choose supplier')} · ${l.supply==='Client'?'Client supply':e(l.reference||'Contractor')}</small></span><span>${+l.planned.toFixed(4)} ${e(l.unit)}<small>${l.need?'By '+date(l.need):'No due date'}</small></span>${tag(l.order)}${icon('ChevronRight')}`,'','listrow',l.id)).join('')||empty('Add a material rate in the estimate to start sourcing.')}</section>`;
}
