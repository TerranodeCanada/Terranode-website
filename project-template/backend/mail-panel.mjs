import {e} from '../escape.mjs';
import {icon} from '../ui.mjs';
import {mailAttrs,mailIcon} from './mail-reader.mjs';
import {threadKey} from './outreach-model.mjs';

const clock=value=>new Date(value).toLocaleTimeString('en-CA',{timeZone:'America/Toronto',hour:'numeric',minute:'2-digit'});
const label=date=>new Date(date+'T12:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',timeZone:'America/Toronto'});

// Every control uses the same owner snapshot as the queue. Exploring a day
// never makes another Gmail request or exposes a message to a portal user.
export function mailPanel(data,selected){
  const {days={},checked,state}=data.inbox.matching;
  const today=data.focus.today;
  const week=Array.from({length:7},(_,i)=>{
    const dt=new Date(Date.parse(today)-(6-i)*86400000);
    const date=dt.toISOString().slice(0,10);
    const counts=days[date]||{in:0,out:0};
    return {...counts,date,day:dt.toLocaleDateString('en-CA',{timeZone:'UTC',weekday:'short'})};
  });
  const chosen=week.find(d=>d.date===selected&&d.latest?.length);
  const sum=key=>week.reduce((n,d)=>n+d[key],0);
  const peak=Math.max(1,...week.map(d=>d.in+d.out));
  const bars=week.map(d=>{
    const count=d.in+d.out;
    const text=label(d.date)+' · '+d.in+' received · '+d.out+' sent';
    return `<button data-do="mailDay" data-id="${d.date}" aria-pressed="${d===chosen}" title="${e(text)}" aria-label="${e(text)}" ${count?'':'disabled'}>
      <span>${count||''}</span>
      <span class="mail-bars"><i style="height:${d.in*100/peak}%"></i><i style="height:${d.out*100/peak}%"></i></span>
      <span>${d.date===today?'Today':d.day}</span></button>`;
  }).join('');
  const linked=new Map(data.leads.filter(threadKey).map(r=>[threadKey(r),r.id]));
  const rows=new Map(data.inbox.rows.map(t=>[t.id,t]));
  const hits=chosen?chosen.latest:week.flatMap(d=>d.latest||[]).sort((a,b)=>b.at-a.at).slice(0,3);
  const shortList=hits.map(({thread,sent,at,readerId,subject})=>{
    const t=rows.get(thread);
    if(!t)return '';
    const lead=t.lead||linked.get(thread),key=t.client?'client:'+t.client:lead?'contact:'+lead:'';
    const day=new Date(at).toLocaleDateString('sv-SE',{timeZone:'America/Toronto'});
    return `<div class="exchange">
      <button data-do="interact" data-id="${e(key)}" aria-label="Interactions with ${e(t.title)}">
        ${icon(sent?'ArrowUpRight':'ArrowDownRight',17)}<strong>${e(t.title)}</strong>
        <small>${sent?'Sent':'Received'} · ${chosen||day===today?clock(at):label(day)}</small></button>
      <a ${mailAttrs({link:t.link,readerId,topic:subject})} aria-label="Open email for ${e(t.title)}">Email ${mailIcon({readerId})}</a>
    </div>`;
  }).join('');
  const freshness=state==='ready'?'Checked '+clock(checked)+' ET':state==='paused'?'Sync delayed':'Checking Gmail…';
  return `<section class="mail-panel" aria-label="Matched Gmail activity">
    <div class="week-chart">
      <div class="week-title"><h2>Client email</h2><button data-do="nav" data-id="Gmail">${freshness} ${icon('ChevronRight',14)}</button></div>
      <div class="week-key"><b>Last 7 days</b><span>${sum('in')} received</span><span>${sum('out')} sent</span></div>
      <div class="mail-days" role="group" aria-label="Filter messages by day">${bars}</div>
    </div>
    <div class="latest-mail">
      <div class="between"><h3>${chosen?label(chosen.date):'Latest exchanges'}</h3>
        ${chosen?'<button data-do="mailDay">Clear day</button>':'<button data-do="nav" data-id="Interactions">All interactions →</button>'}
      </div>
      ${shortList||'<p>'+e(state==='ready'?'No matched email this week. Older conversations are in Interactions.':'Waiting for the next Gmail check.')+'</p>'}
    </div>
  </section>`;
}
