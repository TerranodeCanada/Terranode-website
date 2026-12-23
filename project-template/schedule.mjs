import {iso,shift} from './model.mjs';
import {$,btn,ib,icon,e,date,options,firstStep,sortTasks,statuses} from './ui.mjs';
import {adjustTask,daysBetween,duration,projectRange,centerRange,rangeFor} from './calendar.mjs';

const span=t=>t.start===t.end?date(t.start):date(t.start)+' – '+date(t.end);
const length=t=>duration(t)+' '+(duration(t)===1?'day':'days');
const period=r=>date(r.start,r.start.slice(0,4)!==shift(r.start,r.days-1).slice(0,4))+' – '+date(shift(r.start,r.days-1),true);
const stateIcon=s=>icon(['Circle','CircleDot','CircleCheck'][statuses.indexOf(s)],17);
const grip='<i></i>';
const tickSize=days=>days<=14?1:7*Math.ceil(days/70);

function axis(range) {
  const {start,days}=range;
  const step=tickSize(days);
  const cells=[];
  for(let i=0;i<days;i+=step){
    const day=shift(start,i);
    const label=step===1?`<small>${new Date(day+'T12:00').toLocaleDateString('en-CA',{weekday:'short'})}</small>${+day.slice(-2)}`:date(day);
    cells.push(`<span class="tick" style="left:${100*i/days}%" title="${date(day,true)}">${label}</span>`);
  }
  return cells.join('');
}

function planRow(task) {
  const name=e(task.name),state=statuses.indexOf(task.status);
  const edit=btn('task',`<span><b>${name}</b><small>${e(task.owner)||'Unassigned'}</small></span>
    <span class="task-dates"><b>${span(task)}</b><small>${length(task)}</small></span>`,
    '','task-label',task.id,`title="Edit ${name} · ${e(task.owner)}" aria-label="Edit ${name}, ${span(task)}"`);
  const part=(key,label,inner)=>btn('task',inner,'','timing '+key,task.id,
    `data-drag="${key}" aria-label="${label} ${name}" aria-describedby="plan-help" title="${label} ${name} · Drag or use arrow keys"`);
  return `<div class="plan-row" data-task="${task.id}" data-state="${state}" data-start="${task.start}" data-end="${task.end}">
    <div class="task-meta"><label title="${task.status} · Change status">${stateIcon(task.status)}
      <select aria-label="Status for ${name}" data-task-status="${task.id}">${options(statuses,task.status)}</select></label>${edit}</div>
    <div class="lane"><div class="task-span">
      ${part('start','Resize start of',grip)}${part('move','Move',`<span>${duration(task)}d</span>`)}${part('end','Resize finish of',grip)}
    </div>
    ${btn('locate',icon('ChevronLeft',15)+'Show task'+icon('ChevronRight',15),'','locate',task.id,`aria-label="Show ${name} on the timeline"`)}
    </div>
  </div>`;
}

export function schedule(p,t,filter) {
  const tasks=sortTasks(p);
  const complete=tasks.filter(t=>t.status==='Complete').length;
  const heading=`<div class="heading plan-heading">
    <h1 tabindex="-1">Schedule</h1>
    ${tasks.length?`<div class="plan-progress"><progress max="${tasks.length}" value="${complete}" aria-label="Completed tasks"></progress>${complete} of ${tasks.length} complete</div>`:''}
    <div class="actions">${btn('undo','<span>Undo</span>','Undo2','undo delivery-undo','','disabled aria-label="Undo last schedule edit"')}
    ${tasks.length?btn('task','New task','Plus','btn primary'):''}</div></div>`;
  if(!tasks.length)return heading+`<section class="card">${firstStep('CalendarDays','Plan your timeline',
    'Add a task with start and finish dates. Drag it on the timeline to adjust the schedule.',
    btn('task','Add first task','Plus','btn primary'))}</section>`;
  return heading+`<section class="card planner" aria-label="Project timeline">
    <div class="plan-tools">
      <div class="period">${ib('window','Earlier dates','ChevronLeft','prev')}<b></b>${ib('window','Later dates','ChevronRight','next')}</div>
      ${btn('window','Today','','btn','today')}
      <div class="zoom">${ib('window','Zoom out','Minus','out')}${btn('window','Fit project','Maximize2','fit','fit','title="Show every task"')}${ib('window','Zoom in','Plus','in')}</div>
    </div>
    <div class="plan-scroll">
      <div class="plan-axis"><div class="axis-label"><span>Task &amp; trade</span><span>Dates</span></div>
        <div class="scale-days"><div class="ticks"></div><b>Today</b></div></div>
      ${tasks.map(planRow).join('')}
    </div>
    <div class="plan-base">
      <div class="plan-key">${[...statuses].reverse().map(s=>`<span data-state="${statuses.indexOf(s)}">${stateIcon(s)}${s}</span>`).join('')}</div>
      <span id="plan-help">Drag a bar to move it. Drag either end to resize.<span class="sr"> Use left or right arrows for a day, Shift for a week. Enter edits the task.</span></span>
    </div>
  </section>`;
}

function place(row,range,task=row.dataset) {
  const start=daysBetween(range.start,task.start),end=start+duration(task);
  const lane=$('.lane',row);
  const side=end<=0?'left':start>=range.days?'right':'';
  lane.dataset.side=side;
  if(side)return;
  const bar=$('.task-span',row);
  bar.style.left=100*Math.max(0,start)/range.days+'%';
  bar.style.width=100*(Math.min(range.days,end)-Math.max(0,start))/range.days+'%';
  bar.classList.toggle('cut-left',start<0);
  bar.classList.toggle('cut-right',end>range.days);
}

function paint(board,range) {
  const {start,days}=range;
  const today=daysBetween(start,iso());
  const saturday=(6-new Date(start).getUTCDay()+7)%7;
  const step=tickSize(days);
  board.style.setProperty('--today',100*(today+.5)/days+'%');
  board.style.setProperty('--day',100/days+'%');
  board.style.setProperty('--tick',100*step/days+'%');
  board.style.setProperty('--sat',saturday);
  board.classList.toggle('has-today',today>=0&&today<days);
  board.classList.toggle('daily',step===1);
  board.classList.toggle('dense',days/step>7);
  board.classList.toggle('long',days>98);
  $('.period b',board).textContent=period(range);
  $('.ticks',board).innerHTML=axis(range);
  $('.zoom [data-id=in]',board).disabled=days<=7;
  $('.zoom [data-id=out]',board).disabled=days>=Math.max(728,board.dataset.projectDays*2);
  for(const row of board.querySelectorAll('.plan-row'))place(row,range);
}

function reveal(range,dates,part) {
  if(part==='move'&&duration(dates)>range.days)return range;
  const end=shift(range.start,range.days-1);
  if(part!=='end'&&dates.start<range.start)return {...range,start:dates.start};
  if(part!=='start'&&dates.end>end)return {...range,start:shift(dates.end,1-range.days)};
  return range;
}

// Touch browsers may send a click to the newly rendered row after a drop.
let moved=false;
export function mountPlan(board,p,filter,commit) {
  const fit=projectRange(p.tasks);
  board.dataset.projectDays=fit.days;
  filter.range??=fit;
  paint(board,filter.range);
  const taskById=id=>p.tasks.find(t=>t.id===id);
  board.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {action,id}=button.dataset;
    if(moved&&event.detail){event.stopPropagation();return}
    if(action==='window'){
      filter.range=id==='fit'?fit:rangeFor(filter.range,id);
    }else if(action==='locate'){
      const t=taskById(id);
      filter.range=centerRange(shift(t.start,Math.floor(duration(t)/2)),Math.max(filter.range.days,7*Math.ceil((duration(t)+2)/7)));
    }else return;
    paint(board,filter.range);
    if(action==='locate')$('.move',button.parentElement).focus({preventScroll:true});
  });
  board.addEventListener('change',({target})=>{
    if(target.dataset.taskStatus)commit(target.dataset.taskStatus,{status:target.value},'status',filter.range);
  });
  board.addEventListener('keydown',event=>{
    const {drag,id}=event.target.dataset;
    if(!drag||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const task=taskById(id);
    const delta=(event.key==='ArrowLeft'?-1:1)*(event.shiftKey?7:1);
    const dates=adjustTask(task,drag,delta);
    commit(id,dates,drag,reveal(filter.range,dates,drag));
  });
  board.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0)return;
    moved=false;
    const handle=ev.target.closest('[data-drag]');
    if(!handle)return;
    const task=taskById(handle.dataset.id);
    const part=handle.dataset.drag;
    const linked=p.lines.filter(l=>l.taskId===task.id).length;
    const row=handle.closest('.plan-row');
    const lane=$('.lane',row).getBoundingClientRect();
    const start=filter.range;
    const dayWidth=lane.width/start.days;
    const events=new AbortController();
    const {signal}=events;
    let dates=task,range=start,offset=0,tip,x=ev.clientX,timer,direction=0;

    function preview() {
      if(!row.isConnected)return finish();
      const delta=Math.round((x-ev.clientX)/dayWidth)+offset;
      dates=adjustTask(task,part,delta);
      const next=reveal({...start,start:shift(start.start,offset)},dates,part);
      if(next.start!==range.start)paint(board,next);
      range=next;
      place(row,range,dates);
      $('.task-dates b',row).textContent=span(dates);
      $('.task-dates small',row).textContent=length(dates);
      $('.move span',row).textContent=duration(dates)+'d';
      tip.textContent=span(dates)+' · '+length(dates);
      if(linked&&dates.start!==task.start){
        const info=document.createElement('small');
        info.textContent=linked+(linked===1?' linked delivery':' linked deliveries')+' will move';
        tip.append(info);
      }
      tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,x-tip.offsetWidth/2))+'px';
      tip.style.top=Math.max(4,lane.top-tip.offsetHeight-7)+'px';
    }
    function pan(){
      offset+=direction;
      preview();
      if(!signal.aborted)timer=setTimeout(pan,140);
    }
    function finish(up) {
      if(up&&up.pointerId!==ev.pointerId)return;
      events.abort();
      clearTimeout(timer);
      if(!moved)return;
      tip.remove();
      row.classList.remove('rescheduling');
      if(up&&(dates.start!==task.start||dates.end!==task.end))return commit(task.id,dates,part,range);
      paint(board,start);
      $('.task-dates b',row).textContent=span(task);
      $('.task-dates small',row).textContent=length(task);
      $('.move span',row).textContent=duration(task)+'d';
    }
    handle.setPointerCapture(ev.pointerId);
    handle.addEventListener('pointermove',event=>{
      if(event.pointerId!==ev.pointerId)return;
      x=event.clientX;
      if(!moved){
        if(Math.abs(x-ev.clientX)<Math.min(3,dayWidth*.8))return;
        moved=true;
        tip=document.createElement('div');
        tip.className='plan-tip';
        document.body.append(tip);
        row.classList.add('rescheduling');
      }
      preview();
      const edge=x<lane.left+6?-1:x>lane.right-6?1:0;
      if(direction!==edge){
        clearTimeout(timer);
        direction=edge;
        if(edge)timer=setTimeout(pan,460);
      }
    },{signal});
    handle.addEventListener('pointerup',finish,{signal});
    handle.addEventListener('pointercancel',()=>finish(),{signal});
    handle.addEventListener('lostpointercapture',()=>finish(),{signal});
    window.addEventListener('blur',()=>finish(),{signal});
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape')finish();
    },{signal});
  });
}
