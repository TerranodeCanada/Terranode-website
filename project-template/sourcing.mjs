import {$,e,icon,btn,empty,options,orderStatuses,sortTasks,date,money,firstStep} from './ui.mjs';
import {planningScope} from './estimate.mjs';
import {iso} from './model.mjs';
import {materialOrder,materials} from './orders.mjs';

const filters=['All','Due now',...orderStatuses];
const matches=(l,f)=>f==='All'||(f==='Due now'?l.due:l.order===f);
const planned=l=>(l.packs==null?'':l.packs+(l.packs===1?' pack':' packs')+' · ')+(+l.planned.toFixed(8))+' '+e(l.unit);
const eta=l=>l.task?
  btn('scheduleTask',date(l.need)+icon('ArrowUpRight',14),'','linked-need',l.task.id,`title="Open ${e(l.task.name)} on the schedule"`):
  `<input type="date" aria-label="Needed by for ${e(l.name)}" data-order="need" value="${e(l.need)}">`;
function orderDate(l) {
  const warning=l.due?(l.order==='To order'&&l.orderBy?'Order':'Delivery')+(l.deadline===iso()?' today':' overdue'):'';
  return `<b>${l.orderBy?date(l.orderBy):'—'}</b>${warning?`<small>${warning}</small>`:''}`;
}
function orderRow(l,tasks) {
  const name=e(l.name);
  return `<div class="supply-row" data-material="${l.id}" data-status="${e(l.order)}" data-due="${l.due}">
    ${btn('order',`<span>${name}<small>${planned(l)} · ${l.supply==='Client'?'Client supply':e(l.trade||'Contractor')}${l.reference?' · '+e(l.reference):''}${l.requested?' · '+money(l.requested,true):''}</small></span>`,'','material-name',l.id,`title="Order details for ${name}"`)}
    <label class="supplier"><small>Supplier</small><input type="text" data-order="supplier" list="suppliers" maxlength="100" value="${e(l.supplier)}" placeholder="${l.supply==='Client'?'Client':'Add supplier'}" aria-label="Supplier for ${name}"></label>
    <label class="delivery-task"><small>Schedule task</small><select data-order="taskId" aria-label="Schedule task for ${name}">${options(tasks,l.taskId||'')}</select></label>
    <div class="need"><small>Needed by</small><div>${eta(l)}</div></div>
    <label class="lead"><small>Lead days</small><input type="number" inputmode="numeric" data-order="lead" min="0" max="3650" step="1" value="${e(l.lead)}" placeholder="—" aria-label="Lead time in days for ${name}"></label>
    <div class="order-by"><small>Order by</small><div>${orderDate(l)}</div></div>
    <label class="supply-status"><small>Status</small><select data-order="order" aria-label="Status for ${name}">${options(orderStatuses,l.order)}</select></label>
    ${btn('order',icon('ChevronRight',16),'','ib order-edit',l.id,`aria-label="Order details for ${name}" title="Order details"`)}
  </div>`;
}

export function sourcing(p,{plan},filter) {
  const list=materials(plan.lines,p.tasks);
  const tasks=[['','Manual date'],...sortTasks(p).map(t=>[t.id,t.name])];
  const suppliers=[...new Set(list.map(l=>l.supplier).filter(Boolean))];
  const header=`<div class="heading supply-heading"><h1 tabindex="-1">Sourcing</h1>${planningScope(p)}
    <div class="actions">${btn('undo','<span>Undo</span>','Undo2','undo delivery-undo','','disabled aria-label="Undo last sourcing edit"')}
    ${list.length?btn('go','<span>Estimate</span>','Calculator','btn','Estimate','aria-label="Open estimate" title="Open estimate"'):''}</div></div>`;
  if(!list.length)return header+`<section class="card">${firstStep('Package','Plan your material orders',
    'Add a material rate to an item in the '+plan.option+' estimate to see it here.',
    btn('go','Open estimate','Calculator','btn primary','Estimate'))}</section>`;
  // Keep the initial order steady while the user edits or changes filters.
  filter.materialIds??=list.slice().sort((a,b)=>Number(a.order==='Received')-Number(b.order==='Received')||
    (a.deadline||'9999').localeCompare(b.deadline||'9999')).map(l=>l.id);
  list.sort((a,b)=>filter.materialIds.indexOf(a.id)-filter.materialIds.indexOf(b.id));
  return header+`<section class="card supply-board" aria-label="Material orders">
    <div class="supply-tools">
      <label class="search">${icon('Search')}<input type="search" aria-label="Search materials or suppliers" value="${e(filter.search)}" placeholder="Find material or supplier"></label>
      <div class="order-filters">${filters.map(f=>btn('filterOrders',e(f)+' <b></b>','','order-filter',f)).join('')}</div>
    </div>
    <datalist id="suppliers">${suppliers.map(s=>`<option value="${e(s)}"></option>`).join('')}</datalist>
    <div class="supply-scroll">
      <div class="supply-row supply-labels" aria-hidden="true">
        <span>Material &amp; quantity</span><span>Supplier</span><span>Schedule task</span><span>Needed by</span><span>Lead days</span><span>Order by</span><span>Status</span>
      </div>
      ${list.map(l=>orderRow(l,tasks)).join('')}
      <div class="no-orders" hidden>${empty('No materials match.',btn('resetOrders','Clear filters'))}</div>
    </div>
    <div class="supply-foot"><span>${icon('PackageCheck',18)}<b></b></span>
      <span>Link a task to use its start date. Lead times use calendar days.</span>
      ${btn('go','Schedule','CalendarDays','link','Schedule')}
    </div>
  </section>`;
}

export function mountOrders(board,p,filter,commit) {
  const search=$('input[type=search]',board);
  const items=new Map(p.lines.map(l=>[l.id,l]));
  const rows=[...board.querySelectorAll('[data-material]')];
  const buttons=board.querySelectorAll('.order-filter');
  function refresh(){
    const query=filter.search.trim().toLowerCase();
    const active=filter.orders||'All';
    const results=[];
    const today=iso();
    for(const row of rows){
      const l=materialOrder(items.get(row.dataset.material),p.tasks,today);
      const match=[l.name,l.trade,l.supplier,l.task?.name,l.reference].join(' ').toLowerCase().includes(query);
      if(match)results.push(l);
      row.hidden=!match||!matches(l,active);
    }
    for(const b of buttons){
      b.setAttribute('aria-pressed',b.dataset.id===active);
      $('b',b).textContent=results.filter(l=>matches(l,b.dataset.id)).length;
    }
    $('.no-orders',board).hidden=rows.some(row=>!row.hidden);
    const received=rows.filter(row=>row.dataset.status==='Received').length;
    $('.supply-foot b',board).textContent=received+' of '+rows.length+' received';
  }
  refresh();
  search.addEventListener('input',()=>{filter.search=search.value;refresh()});
  board.addEventListener('click',event=>{
    const {action,id}=event.target.closest('button')?.dataset||{};
    if(action==='filterOrders')filter.orders=id;
    else if(action==='resetOrders'){filter.orders='All';filter.search=search.value=''}
    else return;
    refresh();
    $('.supply-scroll',board).scrollTop=0;
  });
  board.addEventListener('change',({target:el})=>{
    const key=el.dataset.order;
    if(!key)return;
    const row=el.closest('[data-material]');
    const item=items.get(row.dataset.material);
    if(!el.validity.valid){
      el.reportValidity();
      el.value=item[key]??'';
      return;
    }
    const patch={[key]:el.value.trim()};
    if(key==='taskId')patch.need=p.tasks.find(t=>t.id===el.value)?.start||materialOrder(item,p.tasks).need;
    commit(item,patch);
    const l=materialOrder(item,p.tasks);
    row.dataset.status=l.order;
    row.dataset.due=l.due;
    if(key==='taskId')$('.need div',row).innerHTML=eta(l);
    $('.order-by div',row).innerHTML=orderDate(l);
    refresh();
  });
}
