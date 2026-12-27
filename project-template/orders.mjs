import {filled,iso,shift} from './model.mjs';

export function materialOrder(item,tasks,today=iso()) {
  const task=tasks.find(t=>t.id===item.taskId);
  const need=task?.start||item.need;
  const orderBy=need&&filled(item.lead)?shift(need,-Number(item.lead)):'';
  const deadline=item.order==='To order'&&orderBy?orderBy:need;
  const due=item.order!=='Received'&&!!deadline&&deadline<=today;
  return {...item,task,need,orderBy,deadline,due};
}

export function materials(lines,tasks) {
  const today=iso();
  return lines.filter(l=>+l.rates[0]||l.supplier||l.supply==='Client'||l.taskId||l.need||l.reference)
    .map(l=>materialOrder(l,tasks,today));
}

// A removed task leaves the last planned delivery date in place.
export function removeTask(p,id) {
  const task=p.tasks.find(t=>t.id===id);
  if(!task)return;
  for(const item of p.lines){
    if(item.taskId===id)Object.assign(item,{taskId:'',need:task.start});
  }
  for(const v of p.vendors||[])v.taskIds=v.taskIds.filter(key=>key!==id);
  p.tasks=p.tasks.filter(t=>t!==task);
}
