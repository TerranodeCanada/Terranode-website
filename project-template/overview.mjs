import {materials} from './orders.mjs';
import {buckets,iso,shift} from './model.mjs';
import {covers,e,money,date,icon,btn,ib,empty,card,metric,sortTasks,progress,go,dueLabel} from './ui.mjs';

export function hero(p,client=false) {
  const tasks = sortTasks(p);
  const finish = tasks.map(t=>t.end).sort().at(-1);
  return `<section class="hero" style="background-image:linear-gradient(90deg,rgba(19,31,25,.82),rgba(25,33,24,.56) 44%,transparent 76%),url('${covers[p.cover]}')">
    <div class="hero-main"><div class="eyebrow">${e(p.code)} <span class="phase"><i></i>${e(p.phase)}</span></div>
    <h1 tabindex="-1">${e(p.name)}</h1>
    <div class="details"><span>${icon('MapPin',16)}${e(p.site)}</span><span>${icon('UserRound',16)}${e(p.client)}</span>
    ${tasks.length?`<span>${icon('CalendarDays',16)}${date(tasks[0].start,tasks[0].start.slice(0,4)!==finish.slice(0,4))} – ${date(finish,true)}</span>`:''}</div></div>
    ${client?'':ib('go','Edit project','Pencil','Project settings','ib glass')}
  </section>`;
}

export function timeline(p,compact=false,client=false) {
  const tasks = sortTasks(p);
  if(!tasks.length) return empty('No scheduled work yet.',client?'':btn('task','Add first task','Plus'));
  const today=iso();
  const start=shift(tasks[0].start,-1);
  const last=tasks.map(t=>t.end).sort().at(-1);
  const days = d=> (Date.parse(d)-Date.parse(start))/86400000;
  const step = Math.ceil((days(last)+2)/7);
  const span=step*7;
  const pos=day=>100*days(day)/span;
  const now=pos(today);
  const monthLabels=Array.from({length:7},(_,i)=>`<span>${date(shift(start,i*step))}</span>`).join('');
  const shown=compact?tasks.slice(0,6):tasks;
  return `<div class="timeline">
    <div class="scale"><span>Activity</span><div>${monthLabels}</div></div>
    <div class="tracks">
      ${shown.map(t=>{
        const state=['Complete','In progress','Planned'].indexOf(t.status);
        const content=`<span class="task-name">${icon(['CircleCheck','CircleDot','Circle'][state],16)}<span>${e(t.name)}</span></span>
          <span class="track"><i style="left:${pos(t.start)}%;width:${(days(t.end)-days(t.start)+1)/span*100}%"></i></span>
          <span class="task-date">${date(t.start)} – ${date(t.end)}</span>`;
        const hint=e(`${t.name} · ${date(t.start)} – ${date(t.end)} · ${t.status}`);
        return client?`<div class="track-row state${state}" title="${hint}">${content}</div>`:
          btn('task',content,'','track-row state'+state,t.id,`title="${hint}" aria-label="${hint}"`);
      }).join('')}
      ${now>=0&&now<=100?`<div class="now"><i style="left:${now}%"><b>Today</b></i></div>`:''}
    </div></div>`;
}

function ring(t) {
  if(!t.cost) return empty('Add a cost to see the breakdown.',go('Open estimate','Estimate'));
  let position = 0;
  const arcs=t.breakdown.map((v,i)=>{
    const len=100*v/t.cost;
    const arc=`<circle class="tone${i}" cx="58" cy="58" r="50" pathLength="100" stroke-dasharray="${Math.max(0,len-.52)} 100" stroke-dashoffset="${-position}"/>`;
    position+=len;
    return arc;
  }).join('');
  return `<div class="cost-body">
    <div class="donut"><svg viewBox="0 0 116 116" role="img" aria-label="Estimated cost by type">${arcs}</svg>
      <span><b>${t.lines.length}</b>line items</span></div>
    <div class="legend">${buckets.map((label,i)=>btn('bucket',`<span><i class="tone${i}"></i>${label}</span><b>${money(t.breakdown[i])}</b>`,'','legend-line',i)).join('')}</div></div>`;
}

export function overview(p,t) {
  const done=p.tasks.filter(x=>x.status==='Complete').length;
  const tasks=sortTasks(p).filter(x=>x.status!=='Complete').map(x=>({id:x.id,label:x.name,when:x.end,what:'task',who:x.owner}));
  const orders=materials(t.lines,p.tasks).filter(l=>l.order!=='Received'&&l.deadline).map(l=>({id:l.id,label:(l.order==='Ordered'?'Receive ':'Order ')+l.name,when:l.deadline,what:'order',who:l.supplier||'Choose supplier'}));
  const next=[...tasks,...orders].sort((a,b)=>a.when.localeCompare(b.when)).slice(0,4);
  return hero(p)+`<div class="metrics">
    ${metric('Estimated cost',money(t.cost),t.lines.length+' line items','Calculator','go','Estimate')}
    ${metric('Quote value',money(t.sales),p.option+' scope · Excl. HST','FileText','go','Quotes')}
    ${metric('Est. profit',money(t.profit),t.sales?(100*t.profit/t.sales).toFixed(1)+'% margin':'No quote yet','TrendingUp','go','Estimate')}
    ${metric('Actual costs',money(t.actual),t.recorded.length+' of '+t.lines.length+' items logged','Wallet','go','Actual costs')}
    </div><div class="dashboard">
    ${card('Project schedule',timeline(p,true)+ (p.tasks.length?`<div class="progress"><div><i style="width:${progress(p)}%"></i></div><span>${done} of ${p.tasks.length} complete</span></div>`:''),go('View schedule','Schedule'),'schedule')}
    ${card('Cost breakdown',ring(t)+`<div class="break-total">Estimated total <b>${money(t.cost)}</b></div>`,go('Estimate','Estimate'),'breakdown')}
    ${card('Up next',next.map(n=>btn(n.what,`<span class="badge-icon">${icon(n.what==='task'?'CalendarDays':'Package')}</span><span class="grow">${e(n.label)}<small>${e(n.who)}</small></span><span class="${n.when<=iso()?'accent':'muted'}">${dueLabel(n.when)}</span>${icon('ChevronRight',15)}`,'','listrow',n.id)).join('')||empty('All caught up.'),btn('task','Add task','Plus','link'))}
    ${card('Recent activity',p.activity.slice(0,4).map(a=>`<div class="event"><i></i><span>${e(a.label)}</span><small>${dueLabel(a.date)}</small></div>`).join('')||empty('Project created'),ib('activity','Activity log','History'))}
    </div>`;
}
