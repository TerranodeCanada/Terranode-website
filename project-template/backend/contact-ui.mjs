import {e} from '../escape.mjs';
import {referralTotals} from './pipeline-model.mjs';
import {jump,link,stamp,fmt} from './outreach-elements.mjs';
import {contactBlocked,linkProblem,phoneOnly} from './outreach-model.mjs';
import {shortDate,taskNames} from './focus-ui.mjs';

const join=items=>items.filter(Boolean).join(' · ');
export const planLabel=(plan,date=plan.date)=>join([plan.title===plan.kind?'':plan.kind,plan.title,shortDate(date),plan.time&&plan.time+' ET']);
export const canPlan=(r,t)=>!contactBlocked(r)&&!linkProblem(r,t);
const point=(at,label,body='')=>({at,label,body});
function eventPoint(a,names,jobs){
  const d=a.details||{};
  const titles={plan:'Follow-up scheduled',clearPlan:'Reminder cancelled',profile:'Contact updated',new:'Contact added',associate:'Gmail linked',
    detach:'Gmail unlinked',inquiry:'Inquiry linked',partner:'Partnership established',referral:'Referral recorded',create:'Opportunity created'};
  const title=a.action==='focus'?join([({done:d.kind==='plan'?'Completed':'Reviewed',later:'Deferred',reopen:'Reopened'})[d.choice],taskNames[d.kind]]):
    d.activity||titles[a.action]||names[a.action]||a.action;
  const job=['create','referral'].includes(a.action)&&jobs.find(x=>x.id===a.resource);
  return point(a.recorded_at,title,join([job?.name,job?.buyer,d.stage,d.note,d.event,d.plan&&planLabel(d.plan)]));
}
export function historyRows(data,r,t,names,events,limit,sources=true){
  const q=data.inquiries.find(q=>q.id===r.inquiry);
  const points=(events||data.events.filter(a=>a.resource===r.id||a.details?.relationship===r.id)).map(a=>eventPoint(a,names,data.deals));
  if(sources){
    const subject=r.gmail?.subject||(t?.title!==r.name?t?.title:'');
    if(t?.reply_at)points.push(point(t.reply_at,'Email reply received',subject));
    if(t?.sent_at)points.push(point(t.sent_at,'Email sent',subject));
    if(q?.created_at)points.push(point(q.created_at,'Website inquiry',join([q.space,q.location])));
    if(q?.updated&&q.updated!==q.created_at&&q.author==='visitor')points.push(point(q.updated,'New inquiry message'));
    if(r.created_at&&!points.some(p=>p.label==='Contact added')&&(!events||events.length<40))points.push(point(r.created_at,'Contact added',r.origin));
    const logged=new Set((events||data.events).filter(a=>['referral','create'].includes(a.action)).map(a=>a.resource));
    for(const d of data.deals.filter(d=>d.relationship===r.id&&d.created_at&&!logged.has(d.id))){
      points.push(point(d.created_at,d.referral?'Referral':'Opportunity',join([d.name,d.buyer])));
    }
  }
  return '<ol class="contact-log">'+points.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).slice(0,limit).map(p=>`<li>
    <div><strong>${e(p.label)}</strong><small>${e(stamp(p.at))}</small></div>${p.body?'<p>'+e(p.body)+'</p>':''}</li>`).join('')+'</ol>';
}
export function contactCard(data,r,t,names,hasDraft,compose){
  const id=r.id,held=contactBlocked(r),broken=linkProblem(r,t),phone=phoneOnly(r);
  const jobs=data.deals.filter(d=>d.relationship===id);
  const referrals=referralTotals(jobs);
  const reply=t?.last_event==='Reply received';
  const draft=hasDraft&&!held&&!phone&&!broken&&r.stage==='Draft for review'&&(!r.gmail||t?.last_event==='Draft only');
  const call=r.phone&&!held&&r.preference!=='Email';
  const summary=join([r.person?.trim().toLowerCase()!==r.name.trim().toLowerCase()&&r.person,r.role,r.location]);
  const pref=phone?'Phone only':r.preference==='Email'?'Email only':'';
  const active=r.due&&!r.paused&&!held;
  const next=held?r.suppression||'On hold':broken?'Check Gmail link':r.paused?r.paused+' · Reminder paused':
    r.plan&&active?planLabel(r.plan,r.due):reply?'Review their reply':active?join([r.manualDue&&r.action||'Follow up',shortDate(r.due)]):
    r.completed?'Follow-up completed':r.meeting?'Meeting · '+shortDate(r.meeting):r.action||'Choose a next step';
  const primary=held?'':broken?(data.inbox?.connected&&r.email&&!phone&&!t?.held&&!t?.blocked&&!t?.copy?jump('Repair link','repair',id,'primary'):jump('Check Gmail','nav','Gmail')):
    reply?link('Read reply',t.link,true):draft?jump('Review draft','review',id,'primary'):
    compose&&!hasDraft&&r.email&&!phone?jump('Draft email','contactDraft',id):'';
  return `<div class="contact-card">
    <div class="between"><span class="tag">${e(join([r.status,r.priority==='High'&&'High priority',pref]))}</span>${jump('Edit contact','profile',id)}</div>
    <h2 class="hero">${e(r.name)}</h2>${summary?'<p>'+e(summary)+'</p>':''}
    <div class="contact-address">${call?link('Call '+r.phone,'tel:'+r.phone.replace(/[^\d+]/g,'')):e(r.phone||'')}${r.email?'<span>'+e(r.email)+'</span>':''}</div>
    <div class="next-step"><div><small>${e(join([held?'Contact paused':'Next step',r.owner]))}</small><strong>${e(next)}</strong>
    ${r.paused&&r.plan?'<small>'+e(planLabel(r.plan))+'</small>':''}</div>
    <div class="pills">${primary}${jump(held?'Add note':call||phone?'Log call':'Log activity','log',id,!primary?'primary':'')}
    ${canPlan(r,t)?jump(active?'Reschedule':'Plan follow-up','plan',id):''}
    ${active?jump('Complete','done',(r.plan?'plan:':'follow:')+id):''}</div></div>
    <div class="between contact-heading"><h3>History</h3>${jump('Full history','history',id)}</div>
    ${r.conversation?'<blockquote>'+e(r.conversation)+'</blockquote>':''}
    ${historyRows(data,r,t,names,undefined,4)}
    ${referrals.count?`<div class="referral-summary"><strong>${referrals.count} referred · ${referrals.won} awarded</strong>
      ${referrals.known?`<small>${fmt(referrals.total)} approved incl. HST · ${referrals.known} of ${referrals.won} awards priced</small>`:''}</div>`:''}
    <details><summary>Opportunities & referrals${jobs.length?' · '+jobs.length:''}</summary>
      ${jobs.map(d=>jump(join([d.name,d.referral&&'Referred',d.buyer,d.stage]),'opportunity',d.id,'plain-row')).join('')}
      <div class="pills">${jump('Create opportunity','create',id)+jump('Record referral','referral',id)}
      ${r.client?link('Client profile','/admin?open=client.'+r.client):jump('Convert to client','convert',id)}</div></details>
    <details><summary>Notes, links & preferences</summary>
      ${r.notes?'<p class="prose">'+e(r.notes)+'</p>':''}<p>${e(join([r.origin,r.sector,r.stage,r.basis||'Contact basis unverified']))}</p>
      ${(r.people||[]).map(p=>'<p>'+e(join([p.name,p.role,p.email]))+'</p>').join('')}
      <div class="pills">${r.inquiry?link('Original inquiry','/admin/enquiries?request='+r.inquiry):''}
      ${t?.link&&!broken?link('Gmail',t.link,true):''}${hasDraft&&!draft&&!broken?jump('Correspondence','review',id):''}
      ${r.conversationId?jump('Unlink conversation','detach',r.conversationId):''}
      ${jump('Add contact','person',id)}${r.status!=='Partner'?jump('Establish partnership','partner',id):''}
      ${r.plan&&!r.completed?jump('Cancel reminder','clearPlan',id):''}
      ${!r.suppression&&r.email?jump('Do not contact','suppress',id):''}</div></details></div>`;
}

export function savedViews(views,search,filter){
  const criteria=join([search,filter]);
  const existing=views.some(v=>v.filter===filter&&v.search===search.trim());
  return `${criteria?'<p>'+e(criteria)+'</p>'+(!existing?jump('Save this view','saveView','','primary'):'')+jump('Clear filters','useView'):'<p>Search or filter contacts, then save that list for the team.</p>'}
    ${views.map(v=>`<div class="view-item">${jump(v.name,'useView',v.id)}${jump('Remove','removeView',v.id)}</div>`).join('')}`;
}
