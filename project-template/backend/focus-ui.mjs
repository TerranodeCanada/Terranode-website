import {mailAttrs,mailIcon} from './mail-reader.mjs';
import {mailPanel} from './mail-panel.mjs';
import {e} from '../escape.mjs';
import {hubPath} from './team-routes.mjs';
import {icon} from '../ui.mjs';
import {jump,link,fmt,stamp} from './outreach-elements.mjs';
import {missingDetails,torontoDate,contactBlocked,linkProblem} from './outreach-model.mjs';
import {approved} from './pipeline-model.mjs';

export const taskNames={reply:'New reply',message:'Inquiry reply',inquiry:'Website inquiry',linked:'Project inquiry',
  schedule:'Scheduled work',invoice:'Client invoice',vendor:'Vendor payment',chat:'Project message',
  decision:'Quote accepted',commitment:'Opportunity review',handoff:'Awarded',discovery:'Discovery',meeting:'Meeting',plan:'Follow-up',follow:'Follow-up',check:'Check conversation',
  qualify:'Project details',opportunity:'Next step',deck:'Check PDF',draft:'Draft review',research:'Research'};
const labels={Today:'Due now',Reply:'Needs reply',Follow:'Follow up',Recent:'Recent',Later:'Later',Review:'Review',Done:'Done'};
const groups=Object.keys(labels);
function tasks({items,recent=[]},group){
  if(group==='Recent')return recent;
  if(group==='Reply'||group==='Follow')return items.filter(a=>a.lane===group.toLowerCase());
  return items.filter(a=>a.bucket===group);
}
const join=parts=>parts.filter(Boolean).join(' · ');
export const shortDate=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'America/Toronto',month:'short',day:'numeric'});
const readable=items=>new Intl.ListFormat('en-CA').format(items);

function dateLabel(at,today,dayOnly=false){
  if(!at||!Number.isFinite(Date.parse(at)))return '';
  const day=torontoDate(at);
  if(day===today)return dayOnly?'Today':new Date(at).toLocaleTimeString('en-CA',{hour:'numeric',minute:'2-digit',timeZone:'America/Toronto'});
  if(Date.parse(today)-Date.parse(day)===86400000)return 'Yesterday';
  return shortDate(day)+(today.slice(0,4)!==day.slice(0,4)?' ’'+day.slice(2,4):'');
}
function context(data,group){
  const byId=(rows=[])=>new Map(rows.map(r=>[r.id,r]));
  const leads=byId(data.leads),jobs=byId(data.deals),sources=byId(data.inquiries),mail=byId(data.inbox?.rows);
  const projects=byId(data.projects),clients=byId(data.clients);
  const recent=data.focus.recent||[];
  const lastFor=field=>new Map(recent.filter(x=>x[field]).map(x=>[x[field],x]));
  const byLead=lastFor('lead'),byClient=lastFor('client');
  return tasks(data.focus,group).map(task=>{
    const p=projects.get(task.project),r=leads.get(task.lead),d=jobs.get(task.deal),q=sources.get(task.inquiry),t=mail.get(task.thread);
    const c=clients.get(task.client||q?.profile||p?.client||d?.client||r?.client);
    const operation=p&&!task.chat;
    const title=operation?p.name:d?.name||r?.name||q?.name||c?.name||p?.name||t?.title||'Conversation';
    const accepted=d&&approved(d);
    const value=accepted?.total!=null?fmt(accepted.total)+' approved incl. HST':d?.cents!=null?fmt(d.cents)+' budget':'';
    const who=p?join([task.chat&&p.name!==title&&p.name,p.code,p.phase]):d?join([d.buyer,d.stage,value]):
      join([r?.person||q?.person,r?.role,r?.location||q?.location].filter(v=>v&&v.toLowerCase()!==title.toLowerCase()));
    const held=!!(task.restricted||t?.restricted||q?.restricted||r&&contactBlocked(r));
    const profile=r?'contact:'+r.id:c?'client:'+c.id:'';
    // A referrer's activity belongs to that relationship, never to the paying customer.
    const last=operation?null:task.kind==='recent'?task:d?.referral?byClient.get(d.client):
      byLead.get(r?.id)||byClient.get(c?.id);
    const source=task.chat||task.inquiry;
    const url=source?'/admin/enquiries?request='+encodeURIComponent(source):t?.link;
    const channel=task.chat?'Chat':task.inquiry?'Inquiry':t?'Gmail':'';
    const terms=[title,who,t?.topic,taskNames[task.kind],last?.channel,r?.plan?.title,r?.phone,r?.email,r?.name,q?.email,q?.space,
      c?.name,c?.email,p?.name,p?.ops?.task?.name,d?.address,r?.sector,r?.owner,d?.owner,d?.next,accepted?.ref,
      ...(r?.people||[]).map(p=>p.name)].join(' ').toLowerCase();
    return {task,r,d,q,t,p,c,title,who,terms,last,profile,held,url,channel};
  });
}
const primary=(text,doWhat,id)=>jump(text,doWhat,id,'primary');
const visit=(title,url,mail)=>`<a class="primary" ${mail?mailAttrs(mail):`href="${e(url)}"`}>${e(title)} ${mail?mailIcon(mail,16):icon('ArrowRight',16)}</a>`;

function callLink(phone){
  const number=(phone||'').replace(/[\s().-]/g,'');
  return /^\+?\d{7,15}$/.test(number)?link('Call '+phone,'tel:'+number):'';
}

function guidance(data,{task,r,q,t,d,p,held,profile,url,channel}){
  const history=profile?jump('Interactions','interact',profile):'';
  const source=url?visit(channel==='Gmail'?'Open email':channel==='Chat'?'Open chat':'Open inquiry',url,channel==='Gmail'&&t):'';
  if(task.kind==='recent'){
    const actions=r&&!held?jump('Log activity','log',r.id)+(!linkProblem(r,t)?jump(r.due?'Reschedule':'Plan follow-up','plan',r.id):''):'';
    return [held?'Contact on hold':task.channel,task.dayOnly?shortDate(torontoDate(task.at)):stamp(task.at)+' ET',source+history+actions];
  }
  if(held&&!d&&!p)return ['Contact on hold','Check the contact preference before taking action.',history||source];
  if(task.offline)return ['Check Gmail first','This is the last saved status. Check for a newer reply.',jump('Gmail settings','nav','Gmail','primary')+history];
  if(task.bucket==='Done'&&!d)return [task.kind==='plan'||task.kind==='follow'?'Follow-up completed':'Handled in the Hub',
    'Reopen to put this item back on your list.',source+history];
  if(p){
    const href='/admin?open=project.'+encodeURIComponent(p.id);
    const when=task.due<data.focus.today?'overdue':'due today';
    if(task.kind==='chat')return ['Reply to the client','The latest message in this project is from the client.',source+history];
    if(task.kind==='schedule')return ['Work '+when,p.ops.task.name,visit('Open schedule',href+'#schedule')];
    if(task.kind==='invoice')return ['Client invoice '+when,fmt(p.ops.due)+' outstanding across all invoices for this project.',visit('Open invoices',href+'#invoices')];
    return ['Vendor payment '+when,'Check the vendor bill and its payment history.',visit('Open project',href)];
  }
  const inquiry=q&&'/admin/enquiries?request='+encodeURIComponent(q.id);
  const openMail=source||history;
  const lead=r&&primary('Open relationship','open',r.id);
  const job=d&&primary('Open opportunity','opportunity',d.id);
  const edit=d&&jump('Edit details','editDeal',d.id);
  const missing=d&&readable(missingDetails(d));
  switch(task.kind){
    case 'reply':return ['Review their reply',r?.preference==='Phone'||t?.phone?'Phone only. Review the message before calling.':t?'They wrote last in this thread. Review the message or mark it handled here.':'Confirm the next step with this contact.',(openMail||lead)+(source?history:'')];
    case 'message':return ['Review their message','Open the original thread to see the latest question and reply in context.',visit('Open inquiry',inquiry)+history];
    case 'inquiry':case 'linked':{
      const phone=q.preference==='Phone';
      const call=phone&&callLink(q.phone);
      const reason=phone?join(['They requested a phone call.',!call&&q.phone]):
        join([q.space,q.timing,q.budget])||'Read the brief and agree on a next step.';
      const main=phone?(call||'')+visit('Open inquiry',inquiry)+
        (r?jump('Log call','log',r.id):jump('Link inquiry','fromInquiry',q.id)):
        r?primary('Create opportunity','create',r.id):primary('Link inquiry','fromInquiry',q.id);
      return [phone?'Call back':r?'Review the project brief':'Review the inquiry',reason,main+
        (q.profile?jump('Interactions','interact','client:'+q.profile):'')];
    }
    case 'plan':{
      const call=r.plan.kind==='Call'&&r.preference!=='Email'&&callLink(r.phone);
      return [r.plan.title,join([r.plan.kind,r.plan.time&&r.plan.time+' ET',!call&&r.preference!=='Email'&&r.phone]),
        (call||'')+primary('Log activity','log',r.id)+jump('Reschedule','plan',r.id)+jump('Contact','open',r.id)];
    }
    case 'follow':{
      const later=task.bucket==='Later',date=task.until>data.focus.today?task.until:task.due;
      const reason=r?.manualDue?r.action||'Review the scheduled next step.':
        later?'Check back on '+shortDate(date)+' if they haven’t replied.':'No reply recorded. Check the thread before following up.';
      return [later?'Upcoming follow-up':'Check in once',reason,(openMail||lead)+(r?jump('Log activity','log',r.id)+jump('Reschedule','plan',r.id):history)];
    }
    case 'check':return ['Check Gmail first',t?.issue||t?.held||(t?.blocked?'Check the connection.':'Confirm the linked conversation before proceeding.'),lead||openMail];
    case 'research':return ['Check the fit',r.action||'Record a relevant project and an appropriate way to reach this contact.',lead+jump('Add notes','profile',r.id)];
    case 'meeting':return ['Prepare for the meeting',r.action||'Confirm the agenda and next step.',lead+jump('Log activity','log',r.id)+jump('Edit meeting','profile',r.id)];
    case 'decision':return ['Review the accepted quote','The client has approved an option. Check the amount and confirm the award.',job];
    case 'commitment':return [d.next||'Review the next decision',join([d.stage,d.owner,d.nextDate?shortDate(d.nextDate):'Next date needed']),job];
    case 'handoff':return ['Set up the project',d.client?'Check the awarded work and link the correct project.':'Confirm the paying client before creating a project.',job];
    case 'opportunity':return [d.next||'Plan the next step','Scope, site, timeline and budget are recorded.',job+edit];
    default:return [task.kind==='discovery'?'Prepare for discovery':'Before pricing',
      missing?'Confirm '+missing+'.':d.next||'Review the scope with the client.',job+edit];
  }
}

function brief(data,row){
  const {task:a,r,d,q,t,title,who,last,held,profile}=row;
  const [heading,reason,controls]=guidance(data,row);
  const date=a.until>data.focus.today?a.until:a.due;
  const when=date?shortDate(date):a.updated?stamp(a.updated):q?stamp(q.updated||q.created_at):t?.reply_at?stamp(t.reply_at):'';
  const note=t?.topic||d?.scope||q?.idea||r?.conversation||r?.notes;
  const related=[];
  if(t&&!r&&!t.auto&&a.kind!=='recent')related.push(jump('Link relationship','associate',t.id));
  if(r){
    if((d||q||t)&&a.kind!=='plan'&&a.kind!=='check')related.push(jump(d?(d.referral?'Referred by ':'Source · ')+r.name:'Relationship','open',r.id));
    if(!held&&!a.offline&&!d&&a.lane==='reply'&&(a.kind!=='linked'||q?.preference!=='Phone'))related.push(jump('Log activity','log',r.id),jump('Plan follow-up','plan',r.id));
    if(r.client&&!d)related.push(link('Client profile','/admin?open=client.'+encodeURIComponent(r.client)));
    if(!d)for(const x of data.deals.filter(x=>x.relationship===r.id))related.push(jump(x.name+' · '+x.stage,'opportunity',x.id));
    if(!d&&profile&&!['recent','reply','chat','linked','inquiry','message'].includes(a.kind)&&!held)related.push(jump('Interactions','interact',profile));
  }
  if(q&&!held&&q.preference!=='Phone'&&!['message','recent'].includes(a.kind))related.push(link('Original inquiry','/admin/enquiries?request='+encodeURIComponent(q.id)));
  if(d?.proposalJob)related.push(link('Proposal project','/admin?open=project.'+encodeURIComponent(d.proposalJob)));
  if(d?.client)related.push(link('Paying client','/admin?open=client.'+encodeURIComponent(d.client)));
  return `<article class="brief" tabindex="-1" aria-label="Next action">
    <div class="between brief-meta">${jump('← List','focusBack','','return')}${data.inbox?.matching?jump('← Today','group','Today','desk-today'):''}<span>${e(join([taskNames[a.kind]||(a.kind==='recent'?'Recent contact':''),a.kind!=='recent'&&when,a.time&&a.time+' ET']))}</span>
      <button data-do="skip" data-id="${e(a.id)}">Next ${icon('ArrowRight',15)}</button></div>
    <h2 class="hero">${e(title)}</h2>${who?'<p>'+e(who)+'</p>':''}
    ${a.kind!=='recent'&&last&&(!a.updated||Date.parse(a.updated)!==Date.parse(last.at))?
      '<p class="last-exchange">'+e(join(['Last contact',last.channel,last.dayOnly?shortDate(torontoDate(last.at)):stamp(last.at)+' ET']))+'</p>':''}
    <div class="brief-step"><h3>${e(heading)}</h3><p>${e(reason)}</p><div class="pills">${controls}</div></div>
    <div class="evidence">
      ${note?'<p>'+e(note.length>220?note.slice(0,217)+'…':note)+'</p>':''}
      ${related.length?'<div class="related">'+related.join('')+'</div>':''}
    </div>
    ${a.kind==='recent'?'':a.version?reviewControls(data.focus,a,d?.owner||r?.owner):'<div class="brief-foot"><small>Updates with the project</small></div>'}</article>`;
}

export function reviewControls(focus,a,owner){
  const done=a.bucket==='Done',later=a.until>focus.today;
  return `<div class="brief-foot" data-version="${e(a.version)}">
      <small>${e(done?'Reviewed in the Hub':later?'Returns '+shortDate(a.until):owner||'Team Terranode')}</small>
      ${done||later?jump(done?'Reopen':'Bring back','reopen',a.id):''}
      ${a.bucket!=='Later'&&!done?`<button data-do="later" data-id="${e(a.id)}">${icon('Clock3',16)} Snooze to ${shortDate(focus.next)}</button>`:''}
      ${done?'':`<button data-do="done" data-id="${e(a.id)}">${icon('Check',17)} ${['plan','follow'].includes(a.kind)?'Complete':a.lane==='reply'?'Mark handled':'Mark reviewed'}</button>`}
    </div>`;
}

function actionRow(row,current,today){
  const {task:a,title,last,held,url,channel,r}=row;
  const date=a.until>today?a.until:a.due;
  const due=date&&date<today&&a.bucket==='Today'?Math.round((Date.parse(today)-Date.parse(date))/86400000)+'d overdue':
    date===today?'Today':date?shortDate(date):'';
  const recent=a.kind==='recent',reply=a.lane==='reply',follow=a.lane==='follow';
  const at=reply?a.updated:last?.at;
  const time=dateLabel(at,today,!reply&&last?.dayOnly);
  const iconName=reply?'ArrowDownRight':follow?'Clock3':recent?'History':
    ({schedule:'CalendarDays',invoice:'ReceiptText',vendor:'Truck',reply:'ArrowDownRight',inquiry:'UserRound',
      message:'ArrowDownRight',chat:'ArrowDownRight',linked:'UserRound',plan:'Clock3',follow:'Clock3',check:'Info',
      meeting:'CalendarDays',discovery:'CalendarDays',research:'Search'})[a.kind]||'FolderKanban';
  const status=held?'Contact on hold':a.offline?'Check Gmail':recent?a.channel:reply?
    (row.q?.preference==='Phone'||row.t?.phone||r?.preference==='Phone'?'Call requested':channel?'Needs reply':'Review reply'):
    a.kind==='plan'?r.plan.title:taskNames[a.kind];
  const person=a.chat?row.p?.name:row.d?.buyer||r?.person||row.q?.person;
  const detail=(reply||follow||recent)&&person&&person.trim().toLowerCase()!==title.trim().toLowerCase()?person:'';
  const lastLabel=at?(reply||recent?time:'Last '+time):follow?'No contact logged':'';
  const right=reply?'':due;
  const quick=url&&(reply||recent||a.kind==='follow')&&!held?
    `<a class="quick-source" ${channel==='Gmail'?mailAttrs(row.t):`href="${e(url)}"`} aria-label="Open ${channel==='Gmail'?'email':channel} for ${e(title)}">${channel==='Gmail'?'Email':channel}${channel==='Gmail'?mailIcon(row.t):icon('ArrowRight',14)}</a>`:'';
  return `<div class="action-row ${a.lane||''}">
    <button data-do="pick" data-id="${e(a.id)}" aria-current="${a===current.task}">
      <span class="glyph">${icon(iconName,18)}</span>
      <span><strong>${e(title)}${detail?'<span class="row-person"> · '+e(detail)+'</span>':''}</strong><small>${e(join([status,a.time&&a.time+' ET',lastLabel]))}</small>${row.t?.topic&&(reply||follow)?'<span class="mail-topic">'+e(row.t.topic)+'</span>':''}</span>
      ${right?' <span class="due-label">'+e(right)+'</span>':!quick?icon('ChevronRight',14):''}
    </button>${quick}</div>`;
}

function upcomingContact(data,state){
  const {nextFollow,today,items}=data.focus;
  if(!nextFollow||state.term||!['Today','Follow'].includes(state.group)||
    items.some(a=>a.lane==='follow'||state.group==='Today'&&a.lane==='reply'))return '';
  const row=context(data,'Later').find(v=>v.task.id===nextFollow);
  if(!row)return '';
  const {task,title,last}=row;
  const when=shortDate(task.until>today?task.until:task.due);
  const prior=last?'Last contact '+dateLabel(last.at,today,last.dayOnly):'';
  return `<button class="next-contact" data-do="upcoming" data-id="${e(task.id)}">
    ${icon('CalendarDays',18)}<span><strong>${e(title)}</strong>
    <small>${e(join(['Next follow-up',prior]))}</small></span>
    <span>${e(when)} ${icon('ArrowRight',14)}</span></button>`;
}

export function workList(data,state){
  const words=state.term.toLowerCase().trim().split(/\s+/);
  const rows=context(data,state.group).filter(v=>words.every(term=>v.terms.includes(term)));
  const preview=upcomingContact(data,state);
  const selected=rows.find(v=>v.task.id===state.id);
  if(state.detail&&!selected)state.detail=false;
  const panel=data.inbox?.matching&&state.group==='Today'&&!state.detail&&!state.term?mailPanel(data,state.mailDay):'';
  if(!rows.length){
    const empty=state.term?'No matches in this list.':({Today:'You’re caught up for today.',Reply:'No replies waiting.',Follow:'No follow-ups due.',Recent:'No contact recorded yet.',Review:'Nothing waiting for review.',Later:'No upcoming reminders.',Done:'Reviewed items will appear here.'})[state.group];
    const other=groups.find(g=>g!==state.group&&tasks(data.focus,g).length);
    const next=state.group==='Today'&&!state.term?(data.projects||[]).filter(p=>p.ops?.task?.end>data.focus.today)
      .sort((a,b)=>a.ops.task.end.localeCompare(b.ops.task.end)).slice(0,3):[];
    const upcoming=next.map(p=>`<a href="/admin?open=project.${encodeURIComponent(p.id)}#schedule">
        <span><strong>${e(p.name)}</strong><small>${e(p.ops.task.name)}</small></span>
        <time>${shortDate(p.ops.task.end)}</time></a>`).join('');
    const emptyList=`<div class="focus-empty"><h2>${e(empty)}</h2>${preview}
      ${upcoming?'<div class="coming-up"><strong>Next deadlines</strong>'+upcoming+'</div>':''}
      ${state.term?jump('Clear search','group',state.group):other?jump(other==='Today'?'Due now':'Open '+labels[other].toLowerCase(),'group',other):
        link('Open projects',hubPath('project'))}</div>`;
    return panel?`<div class="focus-grid">${emptyList}${panel}</div>`:emptyList;
  }
  const current=selected||rows[0];
  const list=rows.map(row=>actionRow(row,panel?{}:current,data.focus.today)).join('');
  return `<div class="focus-grid ${state.detail?'show-brief':''}"><div class="work-list" aria-label="Work list">${preview}${list}</div>${panel||brief(data,current)}</div>`;
}
export function workbench(data,state){
  if(!data.focus)return '';
  const count=g=>tasks(data.focus,g).length;
  if(!Object.hasOwn(labels,state.group))state.group=data.inbox?.matching||count('Today')||data.focus.nextFollow?'Today':count('Recent')?'Recent':count('Review')?'Review':'Today';
  const tab=g=>`<button data-do="group" data-id="${g}" aria-pressed="${state.group===g}">${labels[g]}${g==='Recent'?'':'<span>'+count(g)+'</span>'}</button>`;
  return `<section class="workbench" aria-label="Work priorities">
    <div class="work-tools">
      <div role="group" aria-label="Today's priorities">${groups.slice(0,3).map(tab).join('')}</div>
      <div role="group" aria-label="History and planning">${groups.slice(3).map(tab).join('')}</div>
      <label>${icon('Search',16)}<input type="search" id="task-search" aria-label="Search this list" placeholder="Filter list" maxlength="120" value="${e(state.term)}"></label>
    </div>
    <div id="work-list">${workList(data,state)}</div></section>`;
}
