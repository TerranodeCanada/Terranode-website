import {pipelineArea,pipelineTools,weeklyView,quoteDesk,payerFields,projectFields,selectionPreview} from './pipeline-ui.mjs';
import {needsReview,waiting,referralTotals,approved,nextDay} from './pipeline-model.mjs';
import {hubTabs} from './hub-tabs.mjs';
import {dashboardPath as path,dashboardViews as nav,hubPath} from './team-routes.mjs';
import {contactCard,historyRows,planLabel,savedViews,canPlan} from './contact-ui.mjs';
import {e} from '../escape.mjs';
import {draftWorkspace} from './drafts-ui.mjs';
import {composer,syncLibrary} from './compose-ui.mjs';
import {post,signOut} from './request.mjs';
import {dashboardHeader,overviewCards,menu as workspaceMenu,projectList,showPanel,showSearch} from './dashboard-ui.mjs';
import {jump,link,openDoc,openSheet,fmt,stamp} from './outreach-elements.mjs';
import {workbench,workList,firstReply,taskNames,shortDate,reviewControls,draftBatch,draftCheck} from './focus-ui.mjs';
import {pipeline,relationships,roles,day,blocked,totals,matchClients,needsDeck,openDeal,threadKey,
  contactFilters,contactMethods,contactDownloads,contactBlocked,phoneOnly,linkProblem,allowedSteps,inquiryMatches} from './outreach-model.mjs';

const $=s=>document.querySelector(s),root=$('#bd'),modal=$('dialog'),team=$('#team-nav');
const live=document.body.hasAttribute('data-production');
const distinct=(name,value)=>value&&value.trim().toLowerCase()!==name.trim().toLowerCase()?value:'';
const quantity=(n,label)=>n+' '+(n===1?label:label.endsWith('y')?label.slice(0,-1)+'ies':label+'s');
const badge=(s,flag=false)=>`<span class="tag${flag?' alert':''}">${e(s)}</span>`;
const blank=message=>`<p class="empty-state">${e(message)}</p>`;
const group=(heading,content)=>`<section class="paper"><h2>${e(heading)}</h2>${content}</section>`;
const query=new URLSearchParams(location.search);
const freshDesk=()=>({group:'',term:'',id:'',detail:false});
let desk=freshDesk(),undo;
let data,view='Overview',filter='',search='',lead='',deal='',busy=false,mode='List',recent=false,feedbackTimer;
const write=composer(modal,()=>data,async()=>{data=await post(path,{action:'read'});draw()},async message=>{
  await drafts.changed();if(message)flash(message);
});
const drafts=draftWorkspace({root,post:body=>post(path,body),compose:write,flash,live,read:()=>data});
const letterEnabled=()=>!!data.inbox?.letters;
const canCompose=()=>live&&data.inbox?.connected;
const find=id=>data.leads.find(r=>r.id===id);
const dealById=id=>data.deals.find(d=>d.id===id);
const material=id=>data.library.find(m=>m.key===id);
const leadName=id=>find(id)?.name||dealById(id)?.name||'Workspace';
const recordURL=(k,id)=>path+'?'+k+'='+encodeURIComponent(id);
const pending=r=>!!r.due&&!contactBlocked(r)&&!r.paused&&(!r.reply||!!r.plan);
const overdue=r=>pending(r)&&r.due<day();
const hasDraft=r=>r?.gmail||(!data.prepared&&r?.draft);
const gmailRow=r=>threadKey(r)&&data.inbox?.rows.find(t=>t.id===threadKey(r));
const reviewStage=r=>{
  if(r.suppression||r.stage==='Hold')return r.suppression||r.stage;
  if(r.stage==='Draft for review'){
    const task=data.focus?.items.find(a=>a.id==='draft:'+r.id);
    if(task?.bucket==='Done')return 'Reviewed';
    if(task?.bucket==='Later')return 'Snoozed';
  }
  if(!threadKey(r))return r.stage;
  const thread=gmailRow(r);
  if(!thread)return 'Check Gmail link';
  return thread.issue||thread.held||(thread.last_event==='Draft only'?r.stage:thread.last_event);
};
const showOutreach=()=>!data.prepared||data.leads.some(r=>r.gmail);
const needsCheck=r=>['Draft for review','Reviewed','Snoozed'].includes(reviewStage(r))&&needsDeck(r);
const segments={
  'Awaiting review':r=>reviewStage(r)==='Draft for review','Reviewed':r=>reviewStage(r)==='Reviewed','Check PDF':needsCheck,'Holds':r=>r.stage==='Hold'||r.suppression,
  'Unverified':r=>!r.verified,'Replies':r=>r.reply||gmailRow(r)?.last_event==='Reply received','Overdue':overdue,'Partners':r=>r.status==='Partner',
  'Introductions':r=>r.meeting||r.status==='Introduction scheduled','Prospects':r=>r.stage==='Prospect',
  'Approved':r=>r.stage==='Approved by user','Sent':r=>r.sent,'Follow-ups':pending,
  'Call first':phoneOnly,'Check links':r=>linkProblem(r,gmailRow(r)),
  'Active':openDeal,'Awarded':r=>r.stage==='Awarded','Estimating':r=>r.stage==='Estimating',
  'Needs review':d=>needsReview(d,data.focus?.today||day()),'Referrals':d=>d.referral,'Awaiting decision':waiting,
  'Paused':d=>d.stage==='Paused','Lost':d=>d.stage==='Lost',
  'Ready':r=>r.stage==='Awarded'&&!r.project,'Converted':r=>!!r.project
};
function matches(r){
  if(filter&&segments[filter]&&!segments[filter](r))return false;
  const terms=[r.name,r.person,r.email,r.phone,r.role,r.location,r.buyer,r.address,r.sector,
    r.owner,r.next,r.stage,r.relationship&&find(r.relationship)?.name,...(r.offers||[]).map(q=>q.ref),r.draft?.subject,r.gmail?.subject,r.gmail?.opening,...(r.people||[]).flatMap(p=>[p.name,p.email])].join(' ').toLowerCase();
  return search.trim().toLowerCase().split(/\s+/).every(word=>terms.includes(word));
}
function list(){
  const items=(view==='Opportunities'?data.deals:data.leads).filter(r=>(view!=='Outreach'||hasDraft(r))&&matches(r)&&
    (!recent||Date.now()-Date.parse(r.created_at)<=30*864e5));
  if(view==='Opportunities')items.sort((a,b)=>Number(!!needsReview(b,data.focus?.today||day()))-Number(!!needsReview(a,data.focus?.today||day()))||
    (nextDay(a)||'9999').localeCompare(nextDay(b)||'9999'));
  if(view==='Outreach')items.sort((a,b)=>Number(segments['Awaiting review'](b))-Number(segments['Awaiting review'](a))||
    (a.gmail?.row||0)-(b.gmail?.row||0));
  return items;
}
function flash(value,revert){
  clearTimeout(feedbackTimer);$('#feedback').textContent=value;
  undo=revert;
  if(undo)$('#feedback').insertAdjacentHTML('beforeend',jump('Undo','undo',undo.id));
  feedbackTimer=setTimeout(()=>{$('#feedback').textContent='';undo=null},undo?9000:3900);
}
function rememberPosition(){
  const position={list:$('.queue')?.scrollTop||0,detail:$('.desk article')?.scrollTop||0,top:window.scrollY};
  history.replaceState({...history.state,view,search,filter,mode,recent,position},'',location.href);
}
function go(next,params={}){
  const fromDesk=view==='Overview'&&next!=='Overview'&&!!data.focus;
  if(fromDesk)saveDesk();
  if(view==='Opportunities')rememberPosition();
  view=next;search=params.search??'';filter=params.filter??'';lead=params.lead||'';deal=params.deal||'';
  const url=lead?recordURL(next==='Outreach'?'review':'lead',lead):deal?recordURL('deal',deal):path+'#'+encodeURIComponent(next);
  const state={view,search,filter,lead,deal,recent,mode,fromDesk,fromList:params.fromList===true};
  const same=!Object.keys(params).length&&(url===location.pathname+location.search+location.hash||
    next==='Overview'&&!location.search&&!location.hash);
  history[same?'replaceState':'pushState'](state,'',url);draw();
  window.scrollTo(0,0);
}
function restore(){
  const saved=history.state;
  desk=saved?.desk||freshDesk();
  const p=new URLSearchParams(location.search);
  const reviewing=p.get('review');
  lead=reviewing||p.get('lead')||'';deal=p.get('deal')||'';
  const target=nav.find(n=>'#'+encodeURIComponent(n)===location.hash);
  view=reviewing&&hasDraft(find(lead))?'Outreach':nav.includes(saved?.view)?saved.view:lead?'Relationships':deal?'Opportunities':target||'Overview';
  if(view==='Outreach'&&(!showOutreach()||lead&&!hasDraft(find(lead))))view='Relationships';
  recent=!!saved?.recent;mode=saved?.mode==='Pipeline'?'Pipeline':'List';
  search=saved?.search||'';filter=saved?.filter||'';
  if(lead&&!find(lead)||deal&&!dealById(deal)){lead=deal='';view='Overview';flash('Record unavailable.')}
  draw();
  if(saved?.position){
    if($('.queue'))$('.queue').scrollTop=saved.position.list;
    if($('.desk article'))$('.desk article').scrollTop=saved.position.detail||0;
    window.scrollTo(0,saved.position.top);
  }
}
function tile(title,number,target,sub='',value=''){
  return `<button class="tile" data-do="tile" data-id="${e(target+'|'+title)}"><small>${e(title)} ↗</small><strong>${e(value||number)}</strong><small>${e(sub)}</small></button>`;
}
function overview(){
  const mail=data.inbox;
  const problem=mail?.configured&&(!mail.connected||mail.problem||!mail.renewed);
  return overviewCards(data)+
    (problem?'<div class="between notice"><span>Gmail reminders paused</span>'+jump('Check Gmail','nav','Gmail')+'</div>':'')+
    workbench(data,desk,canCompose())+
    '<div class="dash-foot">'+link('Inquiries','/admin/enquiries')+jump('Follow-ups','nav','Follow-ups')+
    (showOutreach()?jump('All drafts','nav','Outreach'):'')+jump('Gmail','nav','Gmail')+jump('Reports','nav','Reports')+'</div>';
}
function reports(){
  const within=r=>!recent||Date.now()-Date.parse(r.created_at)<=30*864e5;
  const leads=data.leads.filter(within),deals=data.deals.filter(within);
  const count=k=>leads.filter(segments[k]).length;
  const active=deals.filter(openDeal),awards=deals.filter(segments.Awarded);
  const value=(items,name)=>{
    const t=totals(name==='Awarded'?items.map(d=>({cents:approved(d)?.total})):items);
    return tile(name,items.length,'Opportunities',items.length+(items.length===1?' opportunity':' opportunities')+(name==='Awarded'?' · approved incl. HST':' · budget')+(t.unknown?' · '+t.unknown+' unknown':''),t.unknown===items.length&&items.length?'Unknown':fmt(t.value));
  };
  const groups=new Map();
  for(const r of leads){
    const key=(r.sector||'Other')+' · '+(r.location||'Unspecified');
    const entries=groups.get(key)||[];entries.push(r);groups.set(key,entries);
  }
  const hasPractice=data.leads.some(r=>r.origin==='Practice'&&r.conversation);

  const partners=leads.map(r=>({r,jobs:deals.filter(d=>d.relationship===r.id&&d.referral)}))
    .filter(p=>p.jobs.length).sort((a,b)=>b.jobs.length-a.jobs.length);
  const mail=data.inbox;
  const disconnected=mail?.configured&&(!mail.connected||mail.problem||!mail.renewed);
  return `${disconnected?'<div class="between notice"><span>Gmail needs a check. Automatic reminders are paused.</span>'+jump('Check Gmail','nav','Gmail')+'</div>':''}
    ${!hasPractice&&!data.prepared?`<div class="intro"><div><small>PRIVATE STAGING</small><h2>From first hello to a project.</h2>
    <p>Use a practice tracker to test referrals. Nothing is sent.</p></div>
    ${jump('Start practice','practice','','primary')}</div>`:''}
    <div class="between report-title"><h2>Pipeline at a glance</h2>${jump('Weekly by source','week','0')}${jump(recent?'Created in last 30 days ▾':'All time ▾','period')}</div>
    <div class="tiles insights">${tile('Sent',count('Sent'),'Relationships','Contacts reached')+tile('Replies',count('Replies'),'Relationships','Relationships')+
      value(active,'Active')+value(awards,'Awarded')}</div>
    <div class="columns"><div>${group('Opportunities · CAD',
      [['Estimating','Estimates needed'],['Ready','Ready to create a project'],['Converted','Projects linked']].map(([f,t])=>jump(t+'   ·   '+deals.filter(segments[f]).length+'   ↗','tile','Opportunities|'+f,'plain-row')).join('')+
      (partners.length?'<h3>Referrals</h3>'+partners.map(({r,jobs})=>{
        const {count,won,known,total}=referralTotals(jobs);
        return jump(r.name+' · '+quantity(count,'opportunity')+' · '+won+' awarded'+(known?' · '+fmt(total)+' approved incl. HST':''),'open',r.id,'plain-row');
      }).join(''):''))}
      ${group('Website inquiries',data.inquiries.map(r=>`<div class="between inquiry-row">${jump(r.name||'View inquiry','fromInquiry',r.id)}
      ${(canCompose()||letterEnabled())&&r.email&&!r.restricted&&r.preference!=='Phone'?jump('Draft email','websiteDraft',r.id):''}</div>`).join('')||blank('New inquiries will appear here.'))}</div>
      <div>${group('Relationships · '+leads.length,`<div class="pills">${['Prospects','Introductions','Partners','Unverified','Holds'].map(k=>jump(k+' · '+count(k),'tile','Relationships|'+k)).join('')}
      ${showOutreach()?['Awaiting review','Check PDF'].map(k=>jump(k+' · '+count(k),'tile','Outreach|'+k)).join(''):''}</div>
      <details><summary>By sector & location</summary>${[...groups].map(([k,v])=>`<div class="between rule"><span>${e(k)}</span><b>${v.length}</b></div>`).join('')}</details>`)}
      ${group('Connections',connections())}</div></div>`;
}
function sourceReport(){
  if(!data.tracker||data.prepared)return '';
  const source=openSheet(data.tracker)+'#gid=200614060';
  const checks=[['122 awaiting review','2052658314'],['3 address holds','1343437125'],['3 PDF checks','157353973'],['7 prospects','146530817']];
  return `<details><summary>Source review · 26 Dec 2026</summary>
    <p>Read-only check of 132 contacts against 125 Gmail drafts. These figures are separate from practice.</p>
    <div class="pills">${checks.map(([title,id])=>link(title,source+'&fvid='+id,true)).join('')}</div>
    <p>All draft links matched. The three PDF checks are part of the review queue. No recorded approvals or sends.</p>
    <p>70 full decks · 55 one-page PDFs · 45 contact chips. No contacts imported.</p></details>`;
}
function gmailLabel(box){
  if(box?.problem)return 'Check Gmail connection';
  if(!box?.connected)return 'Gmail disconnected';
  if(!box.renewed)return 'Verification pending';
  return box.rows.length?'Reply sync on':'Gmail connected';
}
function syncLabel(){
  if(live&&!data.inbox?.configured)return 'Private workspace';
  if(data.prepared)return gmailLabel(data.inbox);
  if(data.problem)return data.problem+(data.retryAt?' Next check after '+stamp(data.retryAt)+'.':'');
  if(!data.sheet)return 'Waiting for a private practice tracker';
  return data.pending?'Saving to tracker…':'Tracker checked '+stamp(data.sync);
}
function connections(){
  return `<p id="connection-sync">${e(syncLabel())}</p>
    <div class="pills">${jump('Gmail','nav','Gmail')}${data.sheet?link('Practice tracker',openSheet(data.sheet),true):''}${data.tracker?link('Source tracker',openSheet(data.tracker)+'#gid=200614060',true):''}${link('Drive settings','/admin/drive')}</div>
    ${sourceReport()}
    ${data.references?.length?`<details><summary>Original drafts · view in Gmail</summary><div class="pills">${data.references.map((url,i)=>link(['Erin Interiors','Odami','Sansa Interiors','StudioAC','COMN Architects'][i]||'Open thread',url,true)).join('')}</div></details>`:''}`;
}
const listName=()=>view==='Relationships'?'contacts':view==='Outreach'?'drafts':'opportunities';
function toolbar(){
  if(view==='Opportunities')return pipelineTools(data,search,filter,mode,options);
  const types=view==='Outreach'?['Awaiting review','Reviewed','Check PDF','Holds',...(data.prepared?[]:['Approved','Sent'])]:contactFilters;
  return `<div class="tools"><input type="search" maxlength="120" placeholder="Search ${listName()}…" aria-label="Search ${listName()}" value="${e(search)}">
    <select aria-label="Filter" id="filter"><option value="">All ${listName()}</option>${options(types,filter)}</select>
    ${view==='Relationships'?jump('Saved views','views'):''}</div>`;
}
function recordRow(r,index=0){
  const sub=distinct(r.name,r.person);
  const tag=r.suppression||(view==='Relationships'&&r.status!=='New'?r.status:reviewStage(r));
  const end=view==='Relationships'&&pending(r)?shortDate(r.due):needsCheck(r)?'Check PDF':view==='Outreach'?material((r.gmail||r.draft)?.pdf)?.kind:r.location;
  return `<button class="record" aria-current="${lead?lead===r.id:!index}" data-do="lead" data-id="${r.id}">
    <strong>${e(r.name)}</strong>${sub?'<small>'+e(sub)+'</small>':''}
    <span class="meta">${badge(tag,tag==='Hold'||!!r.suppression)}${end?'<small>'+e(end)+'</small>':''}</span></button>`;
}
function recordArea(){
  const items=list();
  if(view==='Opportunities')return pipelineArea(data,items,dealById(deal),mode,{timeline,hasDraft,fromDesk:history.state?.fromDesk});
  const selected=find(lead),current=selected||items[0];
  return `<div class="desk ${selected?'detail':''}"><div class="queue"><small>${quantity(items.length,view==='Outreach'?'draft':'contact')}</small>${items.map(recordRow).join('')||blank('No matches. Try another filter.')}</div>
    <article>${selected?(history.state?.fromDesk?jump('← Today','back','','desk-link'):jump('← Back to '+listName(),'back','','return')):''}
      ${current?(view==='Outreach'?review(current):relationship(current)):blank('Select a record to get started.')}</article></div>`;
}
function relationship(r){
  return contactCard(data,r,gmailRow(r),names,!!hasDraft(r),canCompose()||letterEnabled());
}
async function historyPanel(id,before){
  const r=find(id);
  busy=true;
  try{
    const rows=await post(path,{action:'history',id,before});
    showPanel(modal,r.name,`<p>Activity · Toronto time</p>${historyRows(data,r,gmailRow(r),names,rows,undefined,!before)}
      ${rows.length===40?jump('Older activity','older',id+'|'+rows.at(-1).revision):blank('Beginning of contact history.') }`);
  }catch(err){flash(err.message)}finally{busy=false}
}
function fileCard(m){
  if(!m)return '';
  return `<div class="file"><b>PDF</b><span><strong>${e(m.audience)} · ${e(m.kind)}</strong><small>${(m.size/1e6).toFixed(2)} MB · ${e(m.name)}</small></span>
    ${m.file?link('Open in Drive',openDoc(m.file),true):''}</div>`;
}
function teamSignature(d){
  const lines=d.signature.split('\n');
  const footer=lines.slice(lines.findIndex(l=>l.startsWith('606-205'))).join('\n');
  return `<details class="sig"><summary>Team signature</summary>
    <label><input type="checkbox"> Text only</label>
    <div class="cards team-contact"><div><strong>Team Terranode</strong>
      <a href="mailto:info@terranode.ca">info@terranode.ca</a>
      <a href="tel:+16478476633">647 847 6633(NODE)</a>
      <a href="mailto:dp@terranode.ca">Dipesh Patel · dp@terranode.ca</a>
      <a href="mailto:ms@terranode.ca">Manjil Sathavara · ms@terranode.ca</a>
      <span><a href="https://wa.me/16478476633">WhatsApp</a> · <a href="https://terranode.ca/">Website</a> · <a href="https://www.instagram.com/terranodecanada/">Instagram</a></span></div>
      <a href="${contactDownloads.team}"><img width="96" height="96" loading="lazy" src="/admin/outreach/team.png" alt="Save Team Terranode contact"></a>
    </div><p class="prose">${e(footer)}</p></details>`;
}
function gmailReview(r){
  const d=r.gmail,m=material(d.pdf),thread=gmailRow(r);
  const action=data.focus?.items.find(a=>a.thread===d.link&&['reply','deck','draft','follow'].includes(a.kind));
  const hold=r.suppression||r.stage==='Hold'&&'On hold'||phoneOnly(r)&&'Phone only';
  const status=hold||reviewStage(r);
  const source=openSheet(d.sheet)+'#gid=200614060&range=A'+d.row+':T'+d.row;
  return `<div class="between"><strong>${e(r.name)}</strong>${badge(status,!!hold||!!thread?.issue)}
      ${jump('Next →','next',r.id)}</div>
    <h2 class="subject">${e(d.subject)}</h2><p>To ${e(r.email)}</p>
    ${hold?'<p>Contact paused. Review the tracker notes first.</p>':''}
    ${d.opening?'<blockquote>'+e(d.opening)+'</blockquote>':''}
    <div class="pills">${thread?link('Open in Gmail',thread.link,true):''}${canCompose()&&!hold&&!linkProblem(r,thread)&&thread?.editable&&thread.last_event==='Draft only'?jump('Add files','mail.target',thread.id):''}
      ${letterEnabled()&&!hold&&!linkProblem(r,thread)&&thread?.editable&&thread.last_event==='Draft only'?jump('Edit in Drafts','letterLinked',d.link,'primary'):''}
      ${link('Tracker row '+d.row,source,true)}${jump('Relationship','open',r.id)}</div>
    <h3>Attachment at import</h3>${needsCheck(r)?badge('Check PDF audience',true)+draftCheck(data,r):fileCard(m)}
    <small>Open Gmail for the current message and attachment.</small>
    ${action?reviewControls(data.focus,action,r.owner):''}
    ${r.notes?'<p class="prose">'+e(r.notes)+'</p>':''}`;
}
function review(r){
  if(r.gmail)return gmailReview(r);
  const d=r.draft,reason=blocked(r),m=material(d.pdf),canEdit=!r.sent&&!r.suppression;
  return `<div class="between"><strong>${e(r.name)}</strong>${badge(r.suppression||r.stage,!!reason)}
    ${jump('Next →','next',r.id)}</div><h2 class="subject">${e(d.subject)}</h2>
    <p>To ${e(d.to.join(', '))} · From ${e(d.from)}</p>${fileCard(m)}
    <p>Recommended · ${e(material(r.recommended)?.audience)} · ${e(material(r.recommended)?.kind)} ${r.override?' / '+e(r.override):''}</p>
    <section class="email"><p class="prose">${e(d.body)}</p>${teamSignature(d)}</section>
    <div class="pills">${canEdit?jump('Edit draft','edit',r.id)+jump('Verify contact','verify',r.id)+jump('Request revisions','revise',r.id)+jump('Hold','hold',r.id):''}
    ${!reason&&!r.approval?jump('Approve version','approve',r.id,'primary'):''}${jump('Relationship','open',r.id)}</div>
    ${reason||r.approval?`<p class="notice">${e(reason||'Approved for practice · '+stamp(r.approval.at))}</p>`:''}

    ${r.conversation?`<blockquote>${e(r.conversation)}</blockquote>`:''}
    <details><summary>Research, comments & version</summary><p>${e(r.observation)} · ${e(r.evidence)}</p>
    <p>${e(r.comment||r.notes)}</p><p>${e(r.basis||'Contact basis unverified')} · Version ${e(r.version.slice(0,12))}</p>
    ${(r.history||[]).map(h=>`<details><summary>${e(h.draft.subject)} · ${stamp(h.at)}</summary><p class="prose">${e(h.draft.body)}</p></details>`).join('')}</details>
    <div class="pills">${(canPlan(r,gmailRow(r))?jump('Plan follow-up','plan',r.id):jump('Open contact','open',r.id))}${!r.suppression?jump('Simulate mail event','simulate',r.id):''}</div>`;
}
const names={choose:'Start an opportunity',log:'Log activity',plan:'Plan follow-up',clearPlan:'Cancel reminder',saveView:'Save view',removeView:'Remove saved view',repair:'Repair Gmail link',repairLink:'Gmail link repaired','mail.link':'Link conversation',associate:'Link relationship',detach:'Unlink conversation',practice:'Start practice',new:'New contact',profile:'Edit contact',person:'Add contact',create:'Create opportunity',
  moveStage:'Stage & next step',trackQuote:'Track project quote',detachQuote:'Unlink quote',payer:'Confirm paying client',handoff:'Review handoff',
  editDeal:'Edit opportunity',referral:'Record referral',partner:'Establish partnership',suppress:'Do not contact',
  review:'Review',verify:'Verify contact',hold:'Hold',edit:'Edit draft',revise:'Request revisions',approve:'Approve version',
  project:'Create project',award:'Confirm award',link:'Link existing project',client:'Convert to client',linkClient:'Link existing client',
  convert:'Convert to client',simulate:'Simulate mail event',clear:'Complete follow-up',days:'Reminder timing',inquiry:'Link website inquiry',sheet:'Updated from Sheets'};
function timeline(id){
  const events=data.events.filter(a=>!id||a.resource===id||a.details.relationship===id||a.details.deal===id);
  return `<details ${id?'':'open'}><summary>Activity · Toronto time</summary>${events.map(a=>{
    const detail=a.details;
    const title=a.action==='focus'?({done:'Reviewed',later:'Deferred',reopen:'Reopened'})[detail.choice]+' · '+taskNames[detail.kind]:names[a.action]||a.action;
    return `<div class="between rule"><span>${e(title)} · ${e(leadName(detail.deal||detail.relationship||a.resource))} ${e(detail.stage||detail.event||'')}</span><small>${stamp(a.recorded_at)} · ${a.action==='sheet'?'Sheets':'Team'}</small></div>`;
  }).join('')||blank('No activity yet.')}</details>`;
}
function tasks(){
  const due=data.leads.filter(pending).sort((a,b)=>a.due.localeCompare(b.due));
  return group('Follow-ups',`<div class="between"><p>One reminder after ${data.days} business days, excluding weekends. No automatic email.</p>${jump('Change timing','days')}</div>
    ${due.map(r=>`<div class="between rule"><div>${badge(r.due,overdue(r))} <strong>${e(r.name)}</strong><p>${e(r.plan?planLabel(r.plan,r.due):r.manualDue?r.action:'Check the linked Gmail thread')} · ${e(r.owner)}</p></div><div class="pills">${jump('Open','open',r.id)+jump('Reschedule','plan',r.id)+jump('Complete','done',(r.plan?'plan:':'follow:')+r.id)}</div></div>`).join('')||blank('No pending reminders.')}
    <h3>Opportunities & meetings</h3>${data.deals.filter(d=>openDeal(d)&&nextDay(d)).sort((a,b)=>nextDay(a).localeCompare(nextDay(b)))
      .map(d=>jump([nextDay(d),d.name,d.next,d.owner].filter(Boolean).join(' · '),'opportunity',d.id,'plain-row')).join('')}
    ${data.leads.filter(r=>r.meeting).map(r=>jump(r.meeting+' · '+r.name,'open',r.id,'plain-row')).join('')}`);
}
function library(){
  const count=data.library.filter(m=>m.cached).length;
  return `<div class="between"><p>Capabilities · ${data.library.length} approved PDFs</p>
    ${(live||letterEnabled())&&count<data.library.length?`<details class="library-sync"><summary>Prepare attachments · ${count}/${data.library.length}</summary>
    <p>Select approved PDFs from Drive for desktop once to keep a verified copy in the Hub. Other files are skipped.</p>
    <label>Select approved PDFs<input id="library-files" type="file" accept=".pdf" multiple></label><p id="deck-status" role="status"></p></details>`:''}</div>
    <div class="columns deck-grid">${data.library.map(m=>`<section class="paper">${fileCard(m)}
    ${canCompose()||letterEnabled()?jump('Use in draft','useDeck',m.key):''}
    <details><summary>Version & related drafts</summary><small>SHA-256 · ${e(m.digest)}</small>
    ${m.revision?`<small>Drive revision · ${e(m.revision)}</small>`:''}
    ${data.leads.filter(r=>(r.gmail||!data.prepared&&r.draft)?.pdf===m.key).map(r=>jump(r.name,'review',r.id,'plain-row')).join('')||blank('No linked drafts.')}</details></section>`).join('')}</div>`;
}
function gmail(){
  const box=data.inbox;
  if(!box?.configured)return blank('Gmail reply tracking requires a separate owner connection.');
  const verified=box.connected&&box.renewed&&!box.problem;
  const detail=box.problem||(verified?'Last verified '+new Date(box.renewed).toLocaleString('en-CA',
    {timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'medium'})+' ET':
    box.connected?'Check the connection to verify Gmail access.':query.get('authorization')?'Google did not confirm access. Try connecting again.':'');
  const count=box.rows.filter(r=>r.checked).length;
  const replies=data.focus?.items.filter(a=>a.kind==='reply'&&a.thread&&a.bucket==='Today').length??box.replies;
  const controls=!box.fresh?link('Confirm sign-in','/login?role=team&next=%2Fadmin%2Foutreach',true):
    (live&&verified?jump('Link conversation','mail.link'):'')+
    (box.connected?jump('Check connection','mail.check'):jump('Connect Gmail','mail.connect','','primary'))+
    (box.saved?jump('Disconnect','mail.disconnect'):'');
  const tools=letterEnabled()?`<div class="pills">${jump('Open Drafts','nav','Drafts','primary')+jump('New draft','letterNew')+(canCompose()?jump('Reply to inquiry','findInbox'):'')}</div>`:canCompose()?`<div class="pills">${jump('New draft','compose','','primary')+jump('Reply to inquiry','findInbox')}</div>`:'';
  const recent=box.recent?.length?`<details><summary>Recently prepared in Gmail</summary>${box.recent.map(m=>`<p>${link(m.subject,m.link,true)} · ${stamp(m.at)} ${jump('Add files','mail.recent',m.id)}</p>`).join('')}</details>`:'';
  return tools+group(box.saved?box.email:'Connect your mailbox',
    '<p id="gmail-check" role="status">'+e(detail)+'</p>'+
    '<p>'+(box.delivery?'Review and send from Drafts.':letterEnabled()&&!live?'Staging saves Hub copies only.':'Sending stays in Gmail.')+' Only linked conversations update automatically.</p>'+recent+
    '<div class="pills">'+controls+'</div>')+
    group('Conversations · '+box.rows.length,'<p>'+count+' checked · '+quantity(replies,'reply')+' to review</p>'+
      '<div class="tools"><input type="search" aria-label="Find conversation" placeholder="Find a studio or contact" value="'+e(search)+'"></div><div id="results">'+mailRows()+'</div>');
}
function mailRows(){
  const contacts=new Map(data.leads.filter(threadKey).map(r=>[threadKey(r),r]));
  const editable=t=>{
    const r=contacts.get(t.id);
    return !t.held&&!t.issue&&!t.blocked&&(!r||!contactBlocked(r)&&!phoneOnly(r));
  };
  return data.inbox.rows.filter(r=>r.title.toLowerCase().includes(search.toLowerCase())).map(r=>
    '<div class="between mail-row"><div><strong>'+link(r.title,r.link,true)+'</strong><small>'+e(r.reply_at?'Reply · '+stamp(r.reply_at):r.checked?'Checked · '+stamp(r.checked):'Pending first check')+'</small></div><div class="pills">'+
    badge(r.issue||r.held||r.last_event||'Linked',!!(r.issue||r.held))+
    (contacts.has(r.id)?jump('Relationship','open',contacts.get(r.id).id):jump('Link relationship','associate',r.id))+
    (editable(r)&&r.editable&&r.last_event==='Draft only'?
      letterEnabled()?jump('Edit in Drafts','letterLinked',r.id):canCompose()?jump('Add files','mail.target',r.id):'':'')+
    (r.blocked?badge('Save on hold',true):live&&data.inbox.connected&&editable(r)&&(r.copy||r.editable)?jump(r.copy?'Edit copy':'Private copy','mail.open',r.id):'')+'</div></div>'
  ).join('')||blank('No linked conversations found.');
}
async function mailAction(action,id){
  if(action==='mail.disconnect'&&!confirm('Disconnect Business Development? This stops reply checks. Your invitation connection stays active.'))return;
  if(action==='mail.check')return checkGmail();
  busy=true;
  try{
    if(action==='mail.target'||action==='mail.recent'){
      const recent=action==='mail.recent';
      const target=await post(path,{action:'mail.target',id,recent});
      return write.start({target:{...target,id,recent}});
    }
    const r=await post(path,{action,id});
    if(action==='mail.connect'){location.assign(r.url);return}
    if(action==='mail.open'){
      return write.start({copy:{...r,id,title:data.inbox.rows.find(x=>x.id===id)?.title}});
    }
    data=await post(path,{action:'read'});draw();
  }catch(err){flash(err.message)}finally{busy=false}
}
async function checkGmail(){
  busy=true;
  ++fetching; // An older poll must not replace this result.
  const button=$('[data-do="mail.check"]');
  button.disabled=true;
  button.textContent='Checking…';
  $('#gmail-check').textContent='Verifying Gmail access…';
  try{
    const result=await post(path,{action:'mail.check'});
    if(!data)return;
    Object.assign(data.inbox,result);
    draw();
    flash(result.problem||(!result.connected?'Reconnect Gmail to resume reply checks.':
      result.renewed?'Gmail connection verified.':'Gmail verification is still pending.'));
  }catch(err){
    if(!data)return;
    if(err.status===428||err.status===401)data.inbox.fresh=false;
    if(err.status===412)Object.assign(data.inbox,{saved:false,connected:false,renewed:null});
    draw();
    const message=err.status?'Gmail check incomplete. '+err.message:'Could not reach the Hub. Check your connection and try again.';
    if($('#gmail-check'))$('#gmail-check').textContent=message;
    flash(message);
  }finally{
    busy=false;
    if(view==='Gmail')$('[data-do="mail.check"]')?.focus({preventScroll:true});
  }
}
function draw(){
  const counts=JSON.stringify(data.hubCounts||{});
  if(!team.firstChild||team.dataset.counts!==counts){
    team.innerHTML=hubTabs('dashboard',data.hubCounts||{});
    team.dataset.counts=counts;
  }
  const other={Overview:overview,Drafts:drafts.render,Reports:reports,Gmail:gmail,'Follow-ups':tasks,Activity:()=>group('Activity',connections()+timeline()),Library:library};
  root.innerHTML=dashboardHeader(data,view,live,syncLabel())+
    (other[view]?other[view]():toolbar()+'<div id="results">'+recordArea()+'</div>');
  if(view==='Drafts')drafts.mount();
  // An automatic reply check must not pull the reader back to the header.
  const selectedTab=root.querySelector('nav [aria-pressed=true]');
  if(selectedTab){
    const nav=selectedTab.parentElement;
    if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=Math.max(0,selectedTab.offsetLeft-nav.offsetLeft-12);
  }
  const active=root.querySelector('.queue [aria-current=true]')||root.querySelector('.queue .record');
  if(active){active.parentElement.scrollTop=Math.max(0,active.offsetTop-active.parentElement.offsetTop-85)}
  alignList();
  document.title=view==='Overview'?'Terranode today · Team dashboard':(view==='Relationships'?'Contacts':view)+' · Business Development | Terranode';
}
function options(choices,value){
  return choices.map(item=>{
    const [k,v]=Array.isArray(item)?item:[item,item];
    return `<option value="${e(k)}" ${k===value?'selected':''}>${e(v)}</option>`;
  }).join('');
}
const input=(name,title,value='',type='text',required=false)=>`<label>${e(title)}<input name="${name}" type="${type}" value="${e(value)}" ${required?'required':''} maxlength="160"></label>`;
const menu=(name,title,items,value)=>`<label>${e(title)}<select name="${name}" ${name==='client'?'':'required'}>${options(items,value)}</select></label>`;
const memo=(name,title,value='',required=false)=>`<label class="wide">${e(title)}<textarea name="${name}" rows="${name==='body'?9:3}" maxlength="${name==='body'?8000:1200}" ${required?'required':''}>${e(value)}</textarea></label>`;
const stageField=d=>menu('stage','Stage',d?.stage==='Awarded'?['Awarded']:pipeline.filter(s=>s!=='Awarded'&&(d||s!=='Lost')),d?.stage||'Discovery');
const stepFields=d=>input('next','Next step',d?.next??'Book discovery')+input('nextDate','Next date',d?.nextDate,'date');
function dealFields(r,d,referral){
  const sample=!live&&referral&&r.origin==='Practice'&&r.conversation&&!data.deals.some(j=>j.relationship===r.id);
  const linked=data.clients.find(c=>c.id===(d?d.client:!referral&&r.client));
  const buyer=linked?.name??d?.buyer??(sample?'Maya Brooks':referral?'':r.name);
  const email=d?.email??(sample?'maya.brooks@example.com':!referral&&(live||r.origin==='Practice')?r.email:'');
  const location=!d&&r.inquiry&&!referral&&r.location;
  const scope=d?.scope??(sample?'Renovate the ground floor and preserve the original oak stair.':r.inquiry&&!referral?r.notes:'');
  const extra=(title,fields)=>`<details class="wide deal-extra"><summary>${e(title)}</summary><div class="fields">${fields}</div></details>`;
  return input('name','Opportunity name',d?.name??(sample?'Practice · Oak stair renovation':''),'text',true)+
    (linked?`<div>Paying client<strong class="linked-buyer">${e(buyer)}</strong><input name="buyer" type="hidden" value="${e(buyer)}"></div>`:
      input('buyer','Paying client',buyer,'text',true))+
    stageField(d)+input('owner','Assigned to',d?.owner||r.owner,'text',true)+stepFields(d)+
    extra('Site, scope & budget',
      input('address',location?'Site address · '+location:'Site address',d?.address??(sample?'100 Practice Lane, Toronto':''))+
      input('unit','Unit',d?.unit)+input('amount','Budget · CAD',d?.cents!=null?String(d.cents/100):'')+
      input('timeline','Timeline',d?.timeline??(referral?'':r.timeline))+memo('scope','Scope',scope))+
    extra('Contact, discovery & notes',
      (linked?'':input('email',live?'Client email':'Practice email',email,'email'))+
      menu('role',referral?'Referrer role':'Project role',roles,d?.role||r.role)+
      input('discovery','Discovery date',d?.discovery,'date')+memo('notes','Internal notes',d?.notes));
}
const contactDetails=r=>input('phone','Phone',r.phone,'tel')+menu('preference','Contact preference',contactMethods,r.preference);
function followFields(r,optional=false){
  const plan=optional?{}:r.plan||{};
  const kinds=allowedSteps(r);
  return '<div class="wide fields plan-fields">'+menu('kind','Next step',kinds,plan.kind||(!r.phone&&!phoneOnly(r)&&r.email?'Email':kinds[0]))+
    input('title','What needs to happen?',plan.title===plan.kind?'':plan.title)+
    input('date','Date',optional?'':r.due>=day()?r.due:day(),'date',!optional)+input('time','Time (ET, optional)',plan.time,'time')+'</div>';
}
function form(action,id){
  const deal=dealById(id),r=find(id)||find(deal?.relationship)||{},d=r.draft;
  const buyers=data.clients.map(c=>[c.id,c.name+' · '+(c.email||c.id.slice(0,8))]);
  const match=matchClients(data.clients,deal?.buyer||r.name,deal?.email||r.email);
  const existing=match.length?`<p class="notice wide">Possible existing client · ${e(match.map(c=>c.name).join(', '))}. Confirm the correct profile.</p>`:'';
  const intro=message=>`<p class="wide">${e(message)}</p>`;
  switch(action){
    case 'log':{
      const held=contactBlocked(r);
      const kinds=held?['Note']:['Note',...allowedSteps(r).filter(a=>a!=='Task')];
      return intro([r.name,!held&&r.phone,r.preference==='Phone'&&'Phone only'].filter(Boolean).join(' · '))+
        menu('activity','Activity',kinds,r.phone||phoneOnly(r)?'Call':'Note')+memo('note','What happened?','',true)+
        (canPlan(r,gmailRow(r))?`<details class="wide"><summary>${r.due?'Reschedule follow-up':'Add a follow-up'}</summary>${followFields(r,true)}</details>`:'');
    }
    case 'plan':return intro(r.name+' · Private reminder only. Nothing will be sent.')+followFields(r);
    case 'clearPlan':return intro('Cancel the reminder for '+r.name+'? Your history will be kept.');
    case 'saveView':return intro([search,filter].filter(Boolean).join(' · '))+input('name','Team view name','','text',true);
    case 'removeView':return intro('Remove “'+data.views.find(v=>v.id===id).name+'” for the team? Contacts stay unchanged.');
    case 'repair':return intro('Check a replacement for '+r.name+' using the same recipient. The current link stays in place until you confirm.')+
      input('thread','Gmail conversation link or thread ID','','text',true)+(r.gmail?input('original','Replacement draft ID (if changed)'):'');
    case 'associate':{
      const t=data.inbox.rows.find(x=>x.id===id);
      const available=data.leads.filter(x=>!threadKey(x)&&!x.draft&&!x.suppression&&x.stage!=='Hold');
      return intro('Match “'+t.title+'” to one existing relationship. Verify the original conversation first. Only unlinked contacts are listed.')+
        menu('relationship','Relationship',[['','Choose a relationship'],...available.map(x=>[x.id,x.name+' · '+(x.email||x.person||x.id.slice(0,8))])])+
        link('Check in Gmail',t.link,true);
    }
    case 'detach':{
      const record=data.leads.find(x=>x.conversationId===id);
      return intro('Remove the link to '+record.name+'? The conversation will remain in the Gmail tab.')+`<input type="hidden" name="relationship" value="${e(record.id)}">`;
    }
    case 'mail.link':return input('title','Studio or contact','','text',true)+
      input('thread','Tracker link or thread ID','','text',true)+
      intro('Only this conversation will be checked for replies.')+
      '<details class="wide"><summary>Save a private copy of an existing draft</summary>'+input('original','Original draft ID')+'</details>';
    case 'choose':return (data.leads.length>8?'<label class="wide">Find a contact<input id="find-contact" type="search" placeholder="Name, company or email" autocomplete="off"></label>':'')+
      menu('record','Contact',[['','Choose a contact'],['new','+ New contact'],...data.leads.slice().sort((a,b)=>a.name.localeCompare(b.name))
        .map(x=>[x.id,[x.name,x.person!==x.name&&x.person,x.email||x.location||x.id.slice(0,8)].filter(Boolean).join(' · ')])],data.leads.length?'':'new')+
      menu('kind','Opportunity type',[['create','Direct opportunity'],['referral','Referral from this contact']]);
    case 'practice':return intro('Add five fictional relationships and a private practice tracker. Your source tracker and Gmail stay unchanged.');
    case 'days':return input('days','Business days (1–30)',data.days,'number',true);
    case 'person':return input('person','Name','','text',true)+menu('role','Role',roles)+input('email',live?'Email':'Practice email','','email',true);
    case 'new':return input('name','Organization or individual','','text',true)+input('person','Contact name')+menu('role','Role',roles)+input('email',live?'Email':'Practice email','','email')+contactDetails({})+input('location','Location',live?'':'Toronto')+input('sector','Sector')+memo('notes','Research notes')+
      (data.sheet?menu('tracker','Save to',[['no','Hub only'],['yes','Hub and private practice tracker']])+intro('Use fictional details and an @example.com address for the practice tracker. Nothing is sent.'):'');
    case 'profile':return contactDetails(r)+menu('status','Relationship',relationships.filter(v=>v!=='Partner'||r.status===v),r.status)+menu('priority','Priority',['Normal','High'],r.priority)+input('owner','Assigned to',r.owner,'text',true)+input('next','Next action',r.action)+input('meeting','Meeting date',r.meeting,'date')+
      memo('notes','Relationship notes',r.notes);
    case 'suppress':return intro('Stop contact and reminders for this address across matching records. This restriction survives future edits.');
    case 'partner':return intro('Record '+r.name+' as a partner. Their referrals will have separate paying clients.');
    case 'clear':return intro('Complete the reminder for '+r.name+'.');
    case 'verify':return intro('Record how the contact route and outreach basis were checked. This clears a practice address hold.')+memo('reason','Evidence and permission basis','',true);
    case 'approve':return intro('Approve this exact practice version for '+r.name+' with '+material(d.pdf).name+'? This records your decision only. No email will be sent.');
    case 'hold':case 'revise':return memo('reason','Internal reason','',true);
    case 'edit':return input('subject','Subject',d.subject,'text',true)+menu('pdf','PDF',data.library.map(m=>[m.key,m.audience+' · '+m.kind]),d.pdf)+memo('body','Message',d.body,true)+input('reason','Audience override reason',r.override)+intro('The team signature stays intact. Saving creates a new practice version and clears prior approval.');
    case 'simulate':return intro('Test the workflow locally in this record. No Gmail action will occur.')+menu('event','Practice event',['Reply','Bounce','Auto-reply','Unclear','Opt-out','Sent']);
    case 'inquiry':{
      const q=data.inquiries.find(q=>q.id===id),matches=data.leads.filter(x=>inquiryMatches(x,q));
      return intro(q.name+' · '+(q.email||q.phone||'Website inquiry'))+(matches.length?
        menu('relationship','Matching contacts',[['','Choose a contact'],...matches.map(x=>[x.id,x.name+' · '+(x.email||x.person)]),['separate','Create a separate contact']]):
        intro('Add a contact linked to the original inquiry and client profile.'));
    }
    case 'referral':case 'create':case 'editDeal':{
      const referral=action==='referral'||deal?.referral;
      return intro((referral?'Referred by ':'Contact · ')+r.name)+dealFields(r,deal,referral);
    }
    case 'moveStage':return stageField(deal)+stepFields(deal)+intro('Due steps appear in Today. No email is sent.');
    case 'convert':return existing+menu('client','Client',[['','Create new profile for '+r.name],...buyers]);
    case 'payer':return payerFields(data,deal,menu);
    case 'handoff':case 'trackQuote':return projectFields(data,deal,menu,action==='trackQuote');
    case 'detachQuote':return intro('Stop tracking this project on '+deal.name+'? Its quotes, files and access stay the same.');
    case 'award':{
      const signed=approved(deal);
      return intro(deal.name+' · '+deal.buyer)+intro(signed?'Accepted · '+signed.ref+' · '+fmt(signed.total)+' incl. HST':
        'No accepted quote is linked. Confirm only if the client has awarded you the work.')+
        intro('Project handoff is a separate step. No invoice or invitation will be sent.');
    }
  }
}
let command;
const opportunityActions=new Set(['create','referral','editDeal','moveStage','trackQuote','detachQuote','award','payer','handoff']);
const saveLabels={repair:'Check link',log:'Save activity',plan:'Save follow-up',saveView:'Save view',choose:'Continue',edit:'Save practice draft',
  profile:'Save changes',editDeal:'Save changes',days:'Save changes',new:'Save changes',person:'Save changes',moveStage:'Save step',
  trackQuote:'Track quotes',detachQuote:'Unlink quote',award:'Confirm award',payer:'Confirm client',handoff:'Confirm handoff',
  referral:'Save referral',create:'Save opportunity'};
let afterContact;
function ask(action,id,continuation){
  afterContact=continuation;
  command={action,id,revision:data.revision,request:crypto.randomUUID(),confirm:true,version:find(id)?.version};
  if(action==='saveView')Object.assign(command,{search,filter});
  if(action==='award')command.acceptedRef=approved(dealById(id))?.ref||'';
  const contact=['plan','log'].includes(action);
  if(contact)command.pulse=find(id).pulse;
  modal.innerHTML=`<form class="${contact||opportunityActions.has(action)||action==='choose'?'contact-form':''}"><small>${live?'BUSINESS DEVELOPMENT':'STAGING'} · PRIVATE</small><h2 id="title">${e(names[action]||'Choose a relationship')}</h2>
    <div class="fields">${form(action,id)}</div><p role="alert"></p>
    <footer>${jump('Cancel','cancel')}<button type="submit" class="primary">${saveLabels[action]||'Confirm'}</button></footer></form>`;
  modal.showModal();
  if(action==='editDeal'&&dealById(id).stage==='Awarded'&&!dealById(id).address){
    const site=modal.querySelector('[name=address]');
    site.closest('details').open=true;
    site.focus();
  }
  const query=modal.querySelector('#find-contact');
  if(query){
    const list=modal.querySelector('[name=record]');
    const contacts=Array.from(list.options).slice(2);
    query.addEventListener('input',()=>{
      const term=query.value.trim().toLowerCase();
      const matches=contacts.filter(o=>o.textContent.toLowerCase().includes(term));
      list.replaceChildren(list.options[0],list.options[1],...matches);
      list.value=matches.length===1?matches[0].value:'';
      list.options[0].textContent=matches.length?'Choose a contact':'No matches';
    });
  }
  const picker=modal.querySelector('[name=target],[name=payer]');
  if(picker){
    const update=()=>{
      modal.querySelector('.selected-record').innerHTML=selectionPreview(data,picker.name,picker.value);
      modal.querySelector('[type=submit]').disabled=!picker.value;
    };
    picker.addEventListener('change',update);
    update();
  }
}
function filtered(){
  if(view==='Gmail'){$('#results').innerHTML=mailRows();return}
  lead=deal='';
  history.replaceState({view,search,filter,recent,mode},'',path+'#'+encodeURIComponent(view));
  $('#results').innerHTML=recordArea();
}
function nextRecord(id){
  const matches=list();
  if(matches.length){
    const i=matches.findIndex(r=>r.id===id);
    go(view,{lead:matches[(i+1)%matches.length].id,filter,search});
  }
}
function saveDesk(){
  history.replaceState({view,desk,recent},'',location.href);
}
function alignList(){
  const active=$('.work-list [aria-current=true]');
  if(!active)return;
  const box=active.parentElement;
  const top=active.offsetTop;
  if(top<box.scrollTop||top+active.offsetHeight>box.scrollTop+box.clientHeight)
    box.scrollTop=Math.max(0,top-60);
}
function refreshList(focus=false){
  const list=$('#work-list');
  if(!list)return;
  const pos=$('.work-list')?.scrollTop||0;
  list.innerHTML=workList(data,desk,canCompose());
  const rows=$('.work-list');
  if(rows)rows.scrollTop=pos;
  alignList();
  if(focus){
    const target=desk.detail?$('.brief'):$('.work-list [aria-current=true]');
    target?.focus({preventScroll:true});
    if(target&&matchMedia('(max-width:760px)').matches)list.scrollIntoView({block:'nearest'});
  }
  saveDesk();
}
async function decide(button,choice,id,revert=false){
  const task=data.focus?.items.find(t=>t.id===id);
  if(revert&&(!undo||undo.id!==id||undo.version!==task?.version||undo.revision!==data.revision))
    return flash('The queue changed. Refresh before reopening.');
  if(!task?.version)return refresh(false);
  const next=button.closest('.brief')&&$('.work-list [aria-current=true]')?.nextElementSibling?.dataset.id;
  const context=desk;
  const version=button.closest('[data-version]')?.dataset.version||task.version;
  busy=true;button.disabled=true;++fetching;
  try{
    const saved=await post(path,{action:'focus',choice,id,version,revision:data.revision,request:crypto.randomUUID()});
    const current=await post(path,{action:'read'});
    if(!data)return;
    data=current;
    if(view==='Overview'&&desk===context){
      desk.id=revert?id:next||'';
      if(!next&&!desk.batch&&!revert)desk.detail=false;
      saveDesk();
    }
    draw();
    const canUndo=choice!=='reopen'&&['Today','Review'].includes(task.bucket)&&current.revision===saved.revision;
    flash(choice==='done'?(task.kind==='plan'?'Follow-up completed':'Marked reviewed'):choice==='later'?'Back on '+shortDate(saved.until||current.focus.next):'Back in your queue',
      canUndo?{id,version,revision:current.revision}:null);
  }catch(err){
    button.disabled=false;
    flash(err.status===409?'This item changed. Refresh to see the latest update.':err.message||'Check your connection and refresh.');
  }finally{busy=false}
}
function actionClick(button){
  const {do:action,id}=button.dataset;
  if(button.closest?.('.dash-panel'))modal.close();
  if(!modal.open)$('#feedback').textContent='';
  if(action.startsWith('letter'))return drafts.action(action,id);
  if(action==='history')return historyPanel(id);
  if(action==='older'){
    const [key,cursor]=id.split('|');
    return historyPanel(key,Number(cursor));
  }
  if(action==='views')return showPanel(modal,'Saved views',savedViews(data.views||[],search,filter));
  if(action==='useView'){
    recent=false;
    return go('Relationships',data.views?.find(v=>v.id===id));
  }
  if(action==='undo')return decide(button,'reopen',id,true);
  if(action==='universal')return showSearch(modal,data);
  if(action==='more'||action==='addMenu'){
    if(action==='addMenu'&&view==='Relationships'&&!lead)return ask('new','');
    const contact=view==='Relationships'&&find(lead);
    return showPanel(modal,...workspaceMenu(data,action==='addMenu',showOutreach(),contact));
  }
  if(action==='logout')return signOut('owner').catch(()=>flash('Sign-out failed. Please try again.'));
  if(action==='metric'){
    if(id==='pipeline'){recent=false;return go('Opportunities',{filter:'Active'})}
    const [title,body]=projectList(data.projects,id);
    return showPanel(modal,title,body+(id==='quotes'?jump('Review all project quotes','quoteDesk'):''));
  }
  if(action==='batch'){
    saveDesk();
    history.pushState({},'',path+'#Overview');
    desk={...freshDesk(),group:'Review',detail:true,batch:draftBatch(data.focus)};
    draw();saveDesk();
    $('.brief')?.focus({preventScroll:true});
    return;
  }
  if(action==='skip'&&desk.batch){
    const current=desk.batch.find(x=>x.id===id);
    if(current)current.skipped=true;
    desk.id='';
    draw();saveDesk();
    return;
  }
  if(action==='prepare'&&!canCompose()){
    const q=data.inquiries.find(x=>x.id===id);
    if(!q||q.restricted||q.preference==='Phone')return;
    modal.innerHTML=`<section class="paper"><h2 id="title">Reply preview</h2>
      <p>${live?'Gmail is disconnected':'Private staging'} · Nothing will be saved or sent.</p>
      <p class="prose">${e(firstReply(q))}</p><footer>${jump('Close','cancel')}${letterEnabled()?jump('Open in Drafts','prepareDraft',q.id,'primary'):''}</footer></section>`;
    return modal.showModal();
  }
  if(['done','later','reopen'].includes(action))return decide(button,action,id);
  if(action==='group'){
    desk={...freshDesk(),group:id};draw();saveDesk();
    $('#bd [data-do="group"][aria-pressed=true]')?.focus({preventScroll:true});return;
  }
  if(action==='pick'||action==='skip'){
    if(action==='pick'&&!desk.detail&&matchMedia('(max-width:760px)').matches){
      saveDesk();history.pushState({},'',path+'#Overview');
    }
    desk.id=action==='pick'?id:($('.work-list [aria-current=true]')?.nextElementSibling||$('.work-list button')).dataset.id;
    desk.detail=true;return refreshList(true);
  }
  if(action==='focusBack'){desk.detail=false;return refreshList(true)}
  if(letterEnabled()){
    if(action==='compose')return drafts.start();
    if(action==='useDeck')return drafts.start({},material(id));
    if(action==='contactDraft')return drafts.start({to:find(id)?.email});
    if(action==='websiteDraft'||action==='prepareDraft'||live&&action==='prepare'){
      if(action==='prepareDraft')modal.close();
      const q=data.inquiries.find(i=>i.id===id);
      if(q?.email&&!q.restricted&&q.preference!=='Phone')
        return drafts.start({to:q.email,subject:'Your Terranode inquiry',text:action==='websiteDraft'?'':firstReply(q)});
      return flash('Check the preferred way to reply.');
    }
  }
  if(canCompose()){
    if(action==='compose')return write.start();
    if(action==='findInbox')return write.chooseInquiry();
    if(action==='useDeck')return write.start({material:material(id)});
    if(action==='websiteDraft'||action==='prepare'){
      const q=data.inquiries.find(x=>x.id===id);
      if(q?.email&&!q.restricted&&q.preference!=='Phone')
        return write.start({to:q.email,subject:'Your Terranode inquiry',text:action==='prepare'?firstReply(q):''});
      return flash('Open the inquiry to check the preferred way to reply.');
    }
    if(action==='contactDraft')return write.start({to:find(id)?.email});
  }
  if(action.startsWith('mail.')&&action!=='mail.link')return mailAction(action,id);
  if(action==='cancel')return modal.close();
  if(action==='refresh')return refresh(false);
  if(action==='dashboard'||action==='nav'){
    const next=action==='dashboard'?'Overview':id;
    recent=false;
    if(next==='Overview')desk=freshDesk();
    return go(next);
  }
  if(action==='period'){recent=!recent;return draw()}
  if(action==='tile'){
    const [n,f]=id.split('|');return go(n,{filter:f});
  }
  if(action==='fromInquiry'){
    const known=data.leads.find(r=>r.inquiry===id);
    return known?go('Relationships',{lead:known.id}):ask('inquiry',id);
  }
  if(action==='quoteDesk')return showPanel(modal,'Project quotes',quoteDesk(data));
  if(action==='week')return showPanel(modal,'Weekly by source',weeklyView(data,id==='-1'?-1:0));
  if(action==='mode'){
    mode=id;deal='';
    history.replaceState({view,search,filter,mode,recent},'',path+'#Opportunities');
    return draw();
  }
  if(action==='next')return nextRecord(id);
  if(action==='lead'||action==='deal'){
    const fromList=!lead&&!deal&&(action==='deal'&&mode==='Pipeline'||matchMedia('(max-width:890px)').matches);
    if(fromList&&action==='lead')history.replaceState({view,search,filter,recent,mode,position:{list:$('.queue')?.scrollTop,top:window.scrollY}},'',path+'#'+encodeURIComponent(view));
    return go(view,{[action]:id,filter,search,fromList});
  }
  if(action==='back')return history.state?.fromList||history.state?.fromDesk?history.back():go(view,{search,filter});
  if(action==='opportunity')return go('Opportunities',{deal:id});
  if(action==='open')return go('Relationships',{lead:id});
  if(action==='review')return go(hasDraft(find(id))?'Outreach':'Relationships',{lead:id});
  ask(action,id);
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button[data-do]');
  if(b&&!busy)actionClick(b);
});
root.addEventListener('change',async({target})=>{
  if(target.id!=='library-files'||busy)return;
  busy=true;
  try{await syncLibrary(target,data.library,async()=>{
    data=await post(path,{action:'read'});draw();flash('Library attachments updated');
  })}finally{busy=false}
});
modal.addEventListener('submit',async ev=>{
  if(modal.hasAttribute('data-composer'))return;
  ev.preventDefault();if(busy)return;
  const values=Object.fromEntries(new FormData(ev.target)),{action,id}=command;
  if(action==='choose'){
    modal.close();
    const kind=values.kind==='referral'?'referral':'create';
    return values.record==='new'?ask('new','',kind):ask(kind,values.record);
  }
  if(action==='log'&&ev.target.querySelector('details:not([open])')){
    for(const key of ['date','kind','title','time'])delete values[key];
  }
  if(action==='inquiry'&&values.relationship==='separate'){values.separate='yes';delete values.relationship}
  if(action==='days')values.days=Number(values.days);
  if(action==='convert'&&!values.client)values.client='';
  const save=modal.querySelector('[type=submit]');save.disabled=true;busy=true;
  const alert=modal.querySelector('[role=alert]');alert.textContent='Saving…';
  try{
    if(action==='repair'){
      alert.textContent='Checking Gmail…';
      const preview=await post(path,{...command,...values,action:'mail.previewRepair',confirm:false});
      command={...command,...values,action:'mail.repair',proof:preview.proof};
      modal.querySelector('.fields').innerHTML=`<p class="wide">${e(find(id).email)} · ${e(preview.event)}</p><strong class="wide">${e(preview.subject||'No subject')}</strong><p class="wide">Only the Hub link will change. Gmail stays untouched.</p>`;
      save.textContent='Confirm replacement';
      alert.textContent='';
      return;
    }
    const change={...command,...values};
    if(action==='payer'){
      change.action=values.payer==='new'?'client':'linkClient';
      if(values.payer!=='new')change.client=values.payer;
      delete change.payer;
    }
    if(action==='handoff'||action==='trackQuote'){
      change.action=action==='trackQuote'?action:values.target==='new'?'project':'link';
      if(values.target!=='new')change.project=values.target;
      delete change.target;
    }
    const result=await post(path,change);
    const next=await post(path,{action:'read'});data=next;
    modal.close();
    if(action==='new'&&afterContact)return ask(afterContact,result.id);
    if(opportunityActions.has(action)){
      if(view==='Opportunities'&&deal===result.id)draw();
      else if(view==='Opportunities'&&action!=='create'&&action!=='referral')go('Opportunities',{deal:result.id,filter,search});
      else go('Opportunities',{deal:result.id});
    }
    else if(['new','inquiry','practice','partner','convert','person','associate'].includes(action))go('Relationships',{lead:result.id});
    else{if(action==='mail.link')search='';draw()}
    flash(result.replay?'Already saved · opened existing record':live?'Saved':'Saved · staging only');
  }catch(err){
    alert.textContent=action.startsWith('mail.')?err.message:err.status===409?'Another version is saved. Your entries are still here. Close and refresh before retrying.':err.status===401?'Session ended. Sign in again.':err.message||'Offline. Retry when connected.';
  }finally{busy=false;save.disabled=false}
});
root.addEventListener('input',ev=>{
  if(ev.target.id==='letter-search')return;
  if(ev.target.id==='task-search'){desk.term=ev.target.value;desk.id='';desk.detail=false;return refreshList()}
  if(ev.target.type==='search'){search=ev.target.value;filtered()}
  if(ev.target.id==='filter'){filter=ev.target.value;filtered()}
});
document.addEventListener('keydown',ev=>{
  if(data&&!modal.open&&!busy&&ev.key.toLowerCase()==='k'&&(ev.metaKey||ev.ctrlKey)){
    ev.preventDefault();return showSearch(modal,data);
  }
  if(view==='Overview'&&!modal.open&&ev.key==='Escape'&&desk.detail){desk.detail=false;return refreshList(true)}
  if(view!=='Outreach'||modal.open||ev.target.closest('input,select,textarea')||ev.metaKey||ev.ctrlKey||ev.altKey)return;
  const a=list();if(!a.length||!['j','k'].includes(ev.key))return;
  const i=Math.max(0,a.findIndex(r=>r.id===lead));
  go(view,{lead:a[(i+(ev.key==='j'?1:-1)+a.length)%a.length].id,filter,search});
});
let fetching=0;
async function refresh(poll){
  if(busy||modal.open||document.hidden&&poll)return;
  const seq=++fetching;
  try{
    const result=await post(path,{action:'read',poll});
    if(busy||modal.open||seq!==fetching)return;
    const mailChanged=view==='Gmail'?JSON.stringify(result.inbox)!==JSON.stringify(data?.inbox):
      result.inbox?.rows?.some((r,i)=>r.last_event!==data?.inbox?.rows[i]?.last_event||r.issue!==data?.inbox?.rows[i]?.issue);
    const changed=!data||data.prepared!==result.prepared||result.inbox?.replies!==data.inbox?.replies||mailChanged||
      result.inbox?.connected!==data.inbox?.connected||result.inbox?.problem!==data.inbox?.problem||
      JSON.stringify(result.hubCounts)!==JSON.stringify(data.hubCounts)||JSON.stringify(result.deals)!==JSON.stringify(data.deals)||
      JSON.stringify(result.focus)!==JSON.stringify(data.focus)||JSON.stringify(result.projects)!==JSON.stringify(data.projects)||
      data.revision!==result.revision||data.sheet!==result.sheet||data.problem!==result.problem||data.retryAt!==result.retryAt||
      data.pending!==result.pending||data.tracker!==result.tracker;
    if(poll&&changed&&data&&document.activeElement.matches('input,select,textarea')){
      $('#sync').textContent='Updated data · refresh when ready';return;
    }
    const first=!data;data=result;
    if(first){
      restore();
      const request=query.get('inquiry');
      if(request&&data.inquiries.some(i=>i.id===request))actionClick({dataset:{do:'fromInquiry',id:request}});
    }else if(!poll||changed){
      const position={page:scrollY,queue:$('.queue')?.scrollTop,detail:$('.desk article')?.scrollTop};
      draw();
      if(view==='Relationships'||view==='Opportunities'){
        if($('.queue'))$('.queue').scrollTop=position.queue||0;
        if($('.desk article'))$('.desk article').scrollTop=position.detail||0;
        window.scrollTo(0,position.page);
      }
    }else if(data.sync&&!data.pending&&!data.problem){
      for(const s of root.querySelectorAll('#sync,#connection-sync'))s.textContent=syncLabel();
    }
  }catch(err){
    if(err.status===401){
      data=null;team.replaceChildren();
      const section=nav.includes(view)?'#'+view:'';
      root.innerHTML=blank('Session ended.')+link('Sign in','/login?role=team&next='+encodeURIComponent(location.pathname+location.search)+section);
      return;
    }
    if(!data)root.innerHTML=blank('Could not load the dashboard.')+jump('Retry','refresh')+' '+link('Open projects',hubPath('project'));
    else $('#sync').textContent='Offline · showing last saved version';
  }
}
addEventListener('focus',()=>{if(view==='Gmail')refresh(true)});
addEventListener('popstate',()=>{if(modal.open)modal.close();if(data)restore()});
addEventListener('online',()=>refresh(true));
addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true)});
addEventListener('pagehide',()=>{team.replaceChildren();root.replaceChildren();modal.close();modal.replaceChildren();$('#feedback').textContent='';undo=null;data=null});
addEventListener('pageshow',event=>{if(event.persisted)refresh(false)});
refresh(false);setInterval(()=>refresh(true),12000);
