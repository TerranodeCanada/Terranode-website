import {e} from '../escape.mjs';
import {hubPath} from './team-routes.mjs';
import {icon} from '../ui.mjs';
import {jump,link,fmt,stamp} from './outreach-elements.mjs';
import {missingDetails} from './outreach-model.mjs';
import {approved} from './pipeline-model.mjs';

export const taskNames={reply:'New reply',message:'Inquiry reply',inquiry:'Website inquiry',linked:'Project inquiry',
  schedule:'Scheduled work',invoice:'Client invoice',vendor:'Vendor payment',chat:'Project message',
  decision:'Quote accepted',commitment:'Opportunity review',handoff:'Awarded',discovery:'Discovery',meeting:'Meeting',plan:'Follow-up',follow:'Follow-up',check:'Check conversation',
  qualify:'Project details',opportunity:'Next step',deck:'Check PDF',draft:'Draft review',research:'Research'};
const groups=['Today','Review','Later','Done'];
const join=parts=>parts.filter(Boolean).join(' · ');
export const shortDate=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-CA',{timeZone:'America/Toronto',month:'short',day:'numeric'});
const readable=items=>new Intl.ListFormat('en-CA').format(items);

function context(data){
  const byId=rows=>new Map(rows.map(r=>[r.id,r]));
  const leads=byId(data.leads),jobs=byId(data.deals),sources=byId(data.inquiries),mail=byId(data.inbox?.rows||[]);
  const projects=byId(data.projects||[]);
  return data.focus.items.map(task=>{
    if(task.project){
      const p=projects.get(task.project);
      return {task,p,title:p.name,who:join([p.code,p.phase]),terms:join([p.name,p.code,taskNames[task.kind],p.ops.task?.name]).toLowerCase()};
    }
    const r=leads.get(task.lead),d=jobs.get(task.deal),q=sources.get(task.inquiry),t=mail.get(task.thread);
    const title=d?.name||r?.name||q?.name||t?.title||'Conversation';
    const accepted=d&&approved(d);
    const value=accepted?.total!=null?fmt(accepted.total)+' approved incl. HST':d?.cents!=null?fmt(d.cents)+' budget':'';
    const who=d?join([d.buyer,d.stage,value]):join([r?.person||q?.person,r?.role,r?.location||q?.location].filter(v=>v!==title));
    const terms=[title,who,taskNames[task.kind],r?.plan?.title,r?.phone,r?.email,r?.name,q?.email,q?.space,d?.address,r?.sector,r?.owner,
      d?.owner,d?.next,accepted?.ref,...(r?.people||[]).map(p=>p.name)].join(' ').toLowerCase();
    return {task,r,d,q,t,title,who,terms};
  });
}
const primary=(text,doWhat,id)=>jump(text,doWhat,id,'primary');
const visit=(title,url,away=false)=>`<a class="primary" href="${e(url)}"${away?' target="_blank" rel="noopener noreferrer"':''}>${e(title)} ${icon(away?'ArrowUpRight':'ArrowRight',16)}</a>`;

function guidance(data,{task,r,q,t,d,p}){
  if(p){
    const href='/admin?open=project.'+encodeURIComponent(p.id);
    const when=task.due<data.focus.today?'overdue':'due today';
    if(task.kind==='chat')return ['Check the conversation','The client wrote last. Review their message in the project thread.',
      visit('Open chat','/admin/enquiries?request='+encodeURIComponent(task.chat))];
    if(task.kind==='schedule')return ['Work '+when,p.ops.task.name,visit('Open schedule',href+'#schedule')];
    if(task.kind==='invoice')return ['Client invoice '+when,fmt(p.ops.due)+' outstanding across all invoices for this project.',visit('Open invoices',href+'#invoices')];
    return ['Vendor payment overdue','Check the vendor bill and its payment history.',visit('Open project',href)];
  }
  const inquiry=q&&'/admin/enquiries?request='+encodeURIComponent(q.id);
  const openMail=r?primary('Interactions','interact','contact:'+r.id):t&&visit('Open in Gmail',t.link,true);
  const lead=r&&primary('Open relationship','open',r.id);
  const job=d&&primary('Open opportunity','opportunity',d.id);
  const edit=d&&jump('Edit details','editDeal',d.id);
  const missing=d&&readable(missingDetails(d));
  switch(task.kind){
    case 'reply':return ['Read the reply',t?'Gmail recorded a response. The outreach reminder has stopped.':'Review the response before planning the next step.',openMail||lead];
    case 'message':return ['Review their message','Open the original thread to see the latest question and reply in context.',visit('Open inquiry',inquiry)];
    case 'inquiry':case 'linked':{
      const phone=q.preference==='Phone';
      const reason=q.restricted?'Contact is on hold. Check the original inquiry before taking any action.':
        phone?join(['They requested a phone call.',q.phone]):
        join([q.space,q.timing,q.budget])||'Read the brief and agree on a next step.';
      const main=q.restricted?visit('Open inquiry',inquiry):phone?visit('Open inquiry',inquiry)+
        (r?jump('Log call','log',r.id):jump('Link inquiry','fromInquiry',q.id)):
        r?primary('Create opportunity','create',r.id):primary('Link inquiry','fromInquiry',q.id);
      return [phone?'Plan the call':r?'Review the project brief':'Review the inquiry',reason,main+
        (q.profile?jump('Interactions','interact','client:'+q.profile):'')];
    }
    case 'plan':return [r.plan.title,join([r.plan.kind,r.plan.time&&r.plan.time+' ET',r.preference!=='Email'&&r.phone]),lead+jump('Log activity','log',r.id)+jump('Reschedule','plan',r.id)];
    case 'follow':return ['Check in once',r.manualDue?r.action||'Review the scheduled next step.':
      'No reply recorded after '+data.days+' business days. Check the thread before following up.',(openMail||lead)+jump('Reschedule','plan',r.id)];
    case 'check':return ['Check Gmail first',t?.issue||t?.held||(t?.blocked?'Check the connection.':'Confirm the linked conversation before proceeding.'),lead||openMail];
    case 'research':return ['Check the fit',r.action||'Record a relevant project and an appropriate way to reach this contact.',lead+jump('Add notes','profile',r.id)];
    case 'meeting':return ['Prepare for the meeting',r.action||'Confirm the agenda and next step.',lead+jump('Edit meeting','profile',r.id)];
    case 'decision':return ['Review the accepted quote','The client has approved an option. Check the amount and confirm the award.',job];
    case 'commitment':return [d.next||'Review the next decision',join([d.stage,d.owner,d.nextDate?shortDate(d.nextDate):'Next date needed']),job];
    case 'handoff':return ['Set up the project',d.client?'Check the awarded work and link the correct project.':'Confirm the paying client before creating a project.',job];
    case 'opportunity':return [d.next||'Plan the next step','Scope, site, timeline and budget are recorded.',job+edit];
    default:return [task.kind==='discovery'?'Prepare for discovery':'Before pricing',
      missing?'Confirm '+missing+'.':d.next||'Review the scope with the client.',job+edit];
  }
}

function brief(data,row){
  const {task:a,r,d,q,t,title,who}=row;
  const [heading,reason,controls]=guidance(data,row);
  const date=a.until||a.due;
  const when=date?shortDate(date):a.updated?stamp(a.updated):q?stamp(q.updated||q.created_at):t?.reply_at?stamp(t.reply_at):'';
  const note=d?.scope||q?.idea||r?.conversation||r?.notes;
  const related=[];
  if(t&&!r)related.push(jump('Link relationship','associate',t.id));
  if(r){
    if(d||q||t)related.push(jump(d?(d.referral?'Referred by ':'Source · ')+r.name:'Relationship','open',r.id));
    if(!d&&!q&&a.kind==='reply')related.push(jump('Plan follow-up','plan',r.id),jump('Record referral','referral',r.id),jump('Create opportunity','create',r.id));
    if(r.client&&!d)related.push(link('Client profile','/admin?open=client.'+encodeURIComponent(r.client)));
    if(!d)for(const x of data.deals.filter(x=>x.relationship===r.id))related.push(jump(x.name+' · '+x.stage,'opportunity',x.id));
    if(!d&&!q&&a.kind!=='reply')related.push(jump('Interactions','interact','contact:'+r.id));
  }
  if(q&&!q.restricted&&q.preference!=='Phone'&&a.kind!=='message')related.push(link('Original inquiry','/admin/enquiries?request='+encodeURIComponent(q.id)));
  if(d?.proposalJob)related.push(link('Proposal project','/admin?open=project.'+encodeURIComponent(d.proposalJob)));
  if(d?.client)related.push(link('Paying client','/admin?open=client.'+encodeURIComponent(d.client)));
  return `<article class="brief" tabindex="-1" aria-label="Next action">
    <div class="between brief-meta">${jump('← List','focusBack','','return')}<span>${e(join([taskNames[a.kind],when,a.time&&a.time+' ET']))}</span>
      <button data-do="skip" data-id="${e(a.id)}">Next ${icon('ArrowRight',15)}</button></div>
    <h2 class="hero">${e(title)}</h2>${who?'<p>'+e(who)+'</p>':''}
    <div class="brief-step"><h3>${e(heading)}</h3><p>${e(reason)}</p><div class="pills">${controls}</div></div>
    <div class="evidence">
      ${note?'<p>'+e(note.length>220?note.slice(0,217)+'…':note)+'</p>':''}
      ${related.length?'<div class="related">'+related.join('')+'</div>':''}
    </div>
    ${a.version?reviewControls(data.focus,a,d?.owner||r?.owner):'<div class="brief-foot"><small>Updates with the project</small></div>'}</article>`;
}

export function reviewControls(focus,a,owner){
  const done=a.bucket==='Done',later=a.until>focus.today;
  return `<div class="brief-foot" data-version="${e(a.version)}">
      <small>${e(done?'Reviewed in the Hub':later?'Returns '+shortDate(a.until):owner||'Team Terranode')}</small>
      ${done||later?jump(done?'Reopen':'Bring back','reopen',a.id):''}
      ${a.bucket!=='Later'&&!done?`<button data-do="later" data-id="${e(a.id)}">${icon('Clock3',16)} Snooze to ${shortDate(focus.next)}</button>`:''}
      ${done?'':`<button data-do="done" data-id="${e(a.id)}">${icon('Check',17)} ${a.kind==='plan'?'Complete':'Mark reviewed'}</button>`}
    </div>`;
}

export function workList(data,state){
  const rows=context(data).filter(v=>v.task.bucket===state.group&&v.terms.includes(state.term.trim().toLowerCase()));
  if(!rows.length){
    const empty=state.term?'No matches in this list.':({Today:'You’re caught up for today.',Review:'Nothing waiting for review.',Later:'No upcoming reminders.',Done:'Reviewed items will appear here.'})[state.group];
    const other=groups.find(g=>g!==state.group&&data.focus.items.some(a=>a.bucket===g));
    const next=state.group==='Today'&&!state.term?(data.projects||[]).filter(p=>p.ops?.task?.end>data.focus.today)
      .sort((a,b)=>a.ops.task.end.localeCompare(b.ops.task.end)).slice(0,3):[];
    const upcoming=next.map(p=>`<a href="/admin?open=project.${encodeURIComponent(p.id)}#schedule">
        <span><strong>${e(p.name)}</strong><small>${e(p.ops.task.name)}</small></span>
        <time>${shortDate(p.ops.task.end)}</time></a>`).join('');
    return `<div class="focus-empty"><h2>${e(empty)}</h2>
      ${upcoming?'<div class="coming-up"><strong>Next deadlines</strong>'+upcoming+'</div>':''}
      ${state.term?jump('Clear search','group',state.group):other?jump(other==='Today'?'Due now':'Open '+other.toLowerCase(),'group',other):
        link('Open projects',hubPath('project'))}</div>`;
  }
  const current=rows.find(v=>v.task.id===state.id)||rows[0];
  const list=rows.map(({title,task:a})=>{
    const date=a.until||a.due;
    const due=date&&date<data.focus.today&&a.bucket==='Today'?'Overdue':date?shortDate(date):'';
    const glyph=({schedule:'CalendarDays',invoice:'ReceiptText',vendor:'Truck',reply:'ArrowDownRight',inquiry:'UserRound',message:'ArrowDownRight',linked:'UserRound',plan:'Clock3',follow:'Clock3',draft:'FileText',deck:'FileCheck2',check:'Info',meeting:'CalendarDays',discovery:'CalendarDays',research:'Search'})[a.kind]||'FolderKanban';
    return `<button data-do="pick" data-id="${e(a.id)}" aria-current="${a===current.task}">
      <span class="glyph">${icon(glyph,19)}</span><span><strong>${e(title)}</strong><small>${e(join([taskNames[a.kind],due,a.time&&a.time+' ET']))}</small></span>${icon('ChevronRight',15)}</button>`;
  }).join('');
  return `<div class="focus-grid ${state.detail?'show-brief':''}"><div class="work-list" aria-label="Work list">${list}</div>${brief(data,current)}</div>`;
}
export function workbench(data,state){
  if(!data.focus)return '';
  const count=g=>data.focus.items.filter(a=>a.bucket===g).length;
  if(!state.group)state.group=count('Today')||!count('Review')?'Today':'Review';
  return `<section class="workbench" aria-label="Work priorities">
    <div class="work-tools"><div role="group" aria-label="Review status">${groups.map(g=>`<button data-do="group" data-id="${g}" aria-pressed="${state.group===g}">${g==='Today'?'Due now':g}<span>${count(g)}</span></button>`).join('')}</div>
       <label>${icon('Search',16)}<input type="search" id="task-search" aria-label="Search this list" placeholder="Filter list" value="${e(state.term)}"></label>
    </div>
    <div id="work-list">${workList(data,state)}</div></section>`;
}
