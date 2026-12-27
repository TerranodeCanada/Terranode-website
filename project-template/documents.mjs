import {home,memberNav} from './backend/site-nav.mjs';
import wordmark from '../dist/terranode-logo-horizontal.svg';
import {money,e,btn,icon,tag,date,covers} from './ui.mjs';
import {balance} from './billing.mjs';
import {optionLabel,optionNumber,iso,shift} from './model.mjs';
import {daysBetween,duration} from './calendar.mjs';
import {clientProgress} from './client-data.mjs';

export const range=(start,end,full=false)=>start===end?date(end,full):
  date(start,full&&start.slice(0,4)!==end.slice(0,4))+' – '+date(end,full);
const cash=value=>money(value,true);
export const none=message=>`<p class="portal-empty">${message}</p>`;
export const heading=(ico,label,action='')=>`<div class="portal-head"><h2>${icon(ico,19)}${label}</h2>${action}</div>`;

// The static walkthrough uses ordinary links so its documents open even without JavaScript.
export function control(sample,action,id,content,cls) {
  return sample?`<a class="${cls}" href="#${action}-${e(id)}">${content}</a>`:btn(action,content,'',cls,id);
}

function portalHeader(sample,portal) {
  return `<header class="portal-nav"><div>
    ${portal?home(e(wordmark))+memberNav(false):`<img src="${e(wordmark)}" alt="Terranode"><span>${sample||portal?'Client portal':'Client preview'}</span>`}
    ${portal?btn('signOut','Sign out','ArrowLeft','btn portal-exit'):sample?`<small>${icon('Eye',16)}Read-only sample</small>`:
      btn('saved','','','link','','id="saved"')+btn('client','Exit preview','ArrowLeft','btn portal-exit','','aria-label="Exit client view"')}
  </div></header>`;
}

function banner(p,plan,projectCount) {
  return `<section class="project-cover" aria-labelledby="project-title">
    <img src="${covers[p.cover]}" alt="">
    <div class="portal-title">
      <div class="eyebrow">${e(p.code)}<span class="phase"><i></i>${e(p.phase)}</span>
        ${projectCount>1?btn('clientProjects','My projects ('+projectCount+')'+icon('ChevronDown',16),'','client-picker'):''}</div>
      <h1 id="project-title" tabindex="-1">${e(p.name)}</h1>
      <div class="portal-meta"><span>${icon('MapPin',16)}${e(p.site)}</span>
        <span>${icon('UserRound',16)}${e(p.client)}</span></div>
    </div>
    <div class="portal-progress">
      <div><b>Task progress</b><strong>${plan.count?plan.percent+'%':'—'}</strong></div>
      <div class="portal-meter" aria-hidden="true"><i style="width:${plan.percent||0}%"></i></div>
      <span>${plan.count?`${plan.done} of ${plan.count} task${plan.count===1?'':'s'} complete`:'No tasks scheduled yet'}</span>
    </div>
  </section>`;
}

const taskState={'Complete':['done','CircleCheck'],'In progress':['active','CircleDot'],'Planned':['planned','Circle']};
function taskRow(task,chart) {
  const [tone,symbol]=taskState[task.status]||taskState.Planned;
  return `<li class="portal-task" data-state="${tone}" aria-label="${e(task.name)} · ${e(task.status)} · ${range(task.start,task.end,true)}">
    <span class="portal-task-info">${icon(symbol,18)}<span><b>${e(task.name)}</b>
    <small>${range(task.start,task.end,!chart)}</small></span></span>
    ${chart?chart(task):''}<span class="portal-task-state">${e(task.status)}</span>
  </li>`;
}

export function taskList(tasks) {
  return `<ol class="portal-list">${tasks.map(t=>taskRow(t)).join('')}</ol>`;
}

function taskChart(plan) {
  const {shown}=plan;
  const start=shown[0].start;
  const finish=shown.map(t=>t.end).sort().at(-1);
  const length=daysBetween(start,finish)+1;
  const ticks=Math.min(5,length);
  const today=daysBetween(start,iso());
  const left=d=>100*d/length;
  const mark=task=>`<span class="portal-rail" aria-hidden="true"><i style="left:${left(daysBetween(start,task.start))}%;width:${left(duration(task))}%"></i></span>`;
  return `<div class="portal-chart" style="--ticks:${ticks}">
    <div class="portal-scale" aria-hidden="true"><span>Task</span><div>${Array.from({length:ticks},(_,i)=>
      `<span>${date(shift(start,Math.floor((i+.5)*length/ticks)))}</span>`).join('')}</div></div>
    <div class="portal-tracks"><ol>${shown.map(t=>taskRow(t,mark)).join('')}</ol>
      ${today>=0&&today<length?`<div class="portal-now" aria-hidden="true"><span style="left:${left(today+.5)}%">Today</span></div>`:''}
    </div>
    <div class="portal-key">${Object.entries(taskState).map(([name,[tone]])=>`<span data-state="${tone}"><i></i>${name}</span>`).join('')}</div>
  </div>`;
}

export function scheduleList(p) {
  return `<div class="portal-schedule-list">${taskList(p.tasks)}</div>`;
}

function schedule(p,plan,sample) {
  const expand=plan.count?control(sample,'clientSchedule','all','Full schedule'+icon('ArrowUpRight',16),'link'):'';
  return `<section class="card portal-schedule">
    ${heading('CalendarDays','Schedule',expand)}
    ${plan.count?`<div class="portal-range">${icon('CalendarRange',17)}${range(plan.start,plan.finish,true)}
        ${plan.count>plan.shown.length?`<small>${plan.shown.length} of ${plan.count} tasks shown</small>`:''}</div>
      ${taskChart(plan)}${taskList(plan.focus)}`:
      none('Your schedule will appear here once tasks are planned.')}
  </section>`;
}

export function record(sample,action,id,title,detail,status,amount) {
  return control(sample,action,id,`<span class="portal-record-name"><b>${e(title)}</b><small>${e(detail)}</small></span>
    <span class="portal-amount">${['Overdue','Review quote','Part paid'].includes(status)?
      `<span class="tag clay">${status}</span>`:tag(status)}<b>${cash(amount)}</b></span>${icon('ChevronRight',17)}`,'portal-record');
}

function quoteRow(q,sample) {
  const pending=q.status==='Pending';
  const expired=pending&&!(q.openForReview??(shift(q.date,q.validity)>=iso()));
  const detail=pending?'Valid through '+date(shift(q.date,q.validity),true):q.ref;
  return record(sample,'revision',q.ref,'Option '+optionNumber(q.option)+' · '+optionLabel(q),detail,expired?'Expired':pending?'Review quote':q.status,q.total);
}

function billRow(i,sample) {
  const left=balance(i);
  const status=left&&i.due<iso()?'Overdue':i.status;
  const detail=left?'Due '+date(i.due,true):i.paid?'Paid '+date(i.paid,true):i.ref;
  return record(sample,'bill',i.ref,i.label,detail,status,left||i.total);
}

function more(records,count,label,row,sample) {
  const rest=records.slice(count);
  if(!rest.length)return '';
  return `<details class="portal-more"><summary>${icon('ChevronDown',16)}
    <span>Show ${rest.length} more ${label}${rest.length>1?'s':''}</span><span>Show fewer ${label}s</span>
    </summary>${rest.map(item=>row(item,sample)).join('')}</details>`;
}

function documents(p,plan,sample) {
  const {quotes=[],invoices=[]}=p;
  const count=quotes.filter(q=>q.status==='Pending').length||1;
  return `<div class="portal-documents">
    ${p.updates?.length?`<section class="card portal-updates">
      ${heading('CalendarDays','Site updates',`<small>${p.updates.length}</small>`)}
      ${p.updates.map((x,i)=>`<details ${i?'':'open'}><summary>${date(x.date,true)}</summary><p>${e(x.summary)}</p></details>`).join('')}
    </section>`:''}
    ${!invoices.length&&!quotes.length&&plan.focus.some(t=>t.status!=='Complete')?
      `<section class="card portal-focus">${heading('Clock3','Current &amp; upcoming')}${taskList(plan.focus)}</section>`:''}
    ${p.quotes?`<section class="card portal-quotes">
      ${heading('FileText','Quotes',quotes.length?`<small>${quotes.length}</small>`:'')}
      ${quotes.filter(q=>q.openForReview??(q.status==='Pending'&&shift(q.date,q.validity)>=iso())).length>1?'<p class="portal-options-note">Open any option to compare. Accepting one closes the others.</p>':''}
      ${quotes.length?quotes.slice(0,count).map(q=>quoteRow(q,sample)).join('')+more(quotes,count,'quote',quoteRow,sample):
        none('Quotes will appear here when Terranode shares them.')}
    </section>`:''}
    ${p.invoices?`<section class="card portal-invoices">
      ${heading('ReceiptText','Invoices',invoices.length?`<small>${invoices.length}</small>`:'')}
      ${invoices.length?`<div class="portal-balance">
        <div><span>Balance due</span><strong>${cash(p.due)}</strong></div>
        <div><span>Paid to date</span><strong>${cash(p.paid)}</strong></div>
      </div>
      ${invoices.slice(0,2).map(i=>billRow(i,sample)).join('')}
      ${more(invoices,2,'invoice',billRow,sample)}`:
        none('No invoices have been issued.')}
    </section>`:''}
  </div>`;
}

export function clientView(p,sample=false,projectCount=1,portal=false) {
  const plan=clientProgress(p.tasks);
  return `<div class="portal">${portalHeader(sample,portal)}
    <main>${banner(p,plan,projectCount)}
      <div class="portal-grid">${schedule(p,plan,sample)}${documents(p,plan,sample)}</div>
    </main></div>`;
}
