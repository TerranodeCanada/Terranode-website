import {nextDay,approved,needsReview} from './pipeline-model.mjs';
import {lastContacts} from './last-contact.mjs';
import {hash} from './rules.mjs';
import {day,reminder,torontoDate,missingDetails,openDeal,threadKey,contactBlocked,linkProblem,phoneOnly,allowedSteps} from './outreach-model.mjs';

// Build the owner's working list from one CRM read. Only the review decisions
// are stored. Nothing here writes a profile, changes a stage or contacts Gmail.
export function prepareFocus(data,history=[],today=day(),chats=[],logs=[]){
  const recent=lastContacts(data,chats,logs);
  const {leads,inquiries,deals,inbox}=data;
  const threads=new Map(inbox?.rows.map(t=>[t.id,t]));
  const linked=new Map(leads.filter(threadKey).map(r=>[threadKey(r),r]));
  const sources=new Map(leads.filter(r=>r.inquiry).map(r=>[r.inquiry,r]));
  const briefs=new Map(inquiries.map(q=>[q.id,q]));
  const withJobs=new Set(deals.map(d=>d.relationship));
  const decisions=new Map(history.map(a=>[a.resource,a.details]));
  const items=[];
  const next=reminder(today,1);
  function add(id,kind,rank,refs,facts,due='',review=false){
    // Ignore polling times. A different reply or changed project
    // needs a fresh review even when its label and date have not changed.
    const version=hash(JSON.stringify([kind,refs,facts,due]));
    const saved=decisions.get(id);
    const decision=saved?.version===version?saved:null;
    const until=decision?.until||'';
    const bucket=decision?.choice==='done'?'Done':until>today||due>today?'Later':
      review&&!until?'Review':'Today';
    const item={id,kind,rank,version,bucket,until,due,...refs};
    items.push(item);
    return item;
  }

  for(const q of inquiries){
    if(q.status==='Declined'||q.author==='owner'||q.status==='Converted'&&!q.latest)continue;
    const lead=sources.get(q.id);
    if(lead&&!q.latest&&withJobs.has(lead.id))continue;
    const restricted=q.restricted||lead&&contactBlocked(lead);
    const task=add('inquiry:'+q.id,q.latest?'message':lead?'linked':'inquiry',restricted?4:0,
      {inquiry:q.id,lead:lead?.id},[q.latest,q.status]);
    task.updated=q.updated||q.created_at;
    if(restricted)task.restricted=true;
  }

  const current=new Set(data.projects?.map(p=>p.id));
  for(const c of chats){
    if(c.author==='visitor'&&current.has(c.project))add('chat:'+c.id,'chat',0,{project:c.project,chat:c.id,updated:c.updated},[c.latest]);
  }
  // Project alerts clear at source. A review decision must never hide a
  // missed payment or an unfinished task, or write back to the job.
  for(const p of data.projects||[]){
    const o=p.ops;
    if(!o)continue;
    for(const [kind,due] of [['schedule',o.task?.end],['invoice',o.invoiceDay],['vendor',o.vendorDay]]){
      if(due&&due<=today)items.push({id:kind+':'+p.id,kind,project:p.id,due,rank:due<today?1:2,bucket:'Today'});
    }
  }

  const connected=inbox?.connected&&inbox.renewed&&!inbox.problem;
  const waitingClients=new Set(items.filter(a=>a.kind==='chat'&&a.bucket!=='Done')
    .map(a=>data.projects.find(p=>p.id===a.project)?.client).filter(Boolean));
  // A message in one conversation never resolves another from the same person.
  const byLead=new Map(leads.map(r=>[r.id,r]));
  const replies=new Set(),latest=new Map(),received=new Map();
  for(const t of threads.values()){
    if(!t.auto||t.paused||t.restricted||!t.direct)continue;
    const r=byLead.get(t.lead),person=t.lead||t.client;
    if(!person||r&&contactBlocked(r))continue;
    if(!latest.has(person)||t.at>latest.get(person).at)latest.set(person,t);
    if(t.reply_at&&(!received.has(person)||t.reply_at>received.get(person)))received.set(person,t.reply_at);
    if(t.last_event!=='Reply received')continue;
    const task=add('thread:'+t.id,'reply',0,{thread:t.id,lead:t.lead,client:t.client},[t.signal,t.reply_at]);
    if(task.bucket!=='Done')replies.add(person);
    if(r&&(!r.replyState||task.bucket==='Today'))r.replyState=task.bucket;
  }
  for(const [id,t] of latest){
    if(t.lead||replies.has(id)||!t.can_remind||t.phone||waitingClients.has(id))continue;
    if(items.some(a=>a.inquiry&&a.bucket!=='Done'&&briefs.get(a.inquiry)?.profile===id))continue;
    add('follow:'+t.id,'follow',3,{client:id,thread:t.id},[t.signal,t.sent_at],reminder(torontoDate(t.sent_at),data.days));
  }
  for(const r of leads){
    const t=threads.get(threadKey(r));
    const auto=latest.get(r.id);
    const newer=auto&&Date.parse(auto.at)>Math.max(Date.parse(t?.reply_at)||0,Date.parse(t?.sent_at)||0);
    if(newer)r.autoThread=auto.id;
    const ref={lead:r.id,thread:t?.id};
    const held=contactBlocked(r);
    const q=briefs.get(r.inquiry);
    if(q?.preference==='Phone')r.preference='Phone';
    if(q?.phone&&!r.phone)r.phone=q.phone;
    const broken=linkProblem(r,t);
    // An explicit callback set after a reply is new work. A later inbound
    // message pauses it. Poll timestamps never invalidate a commitment.
    r.pulse=hash(JSON.stringify([r.reply||'',t?.reply_at||'',t?.last_event==='Reply received'?t.signal:'',
      q?.inbound||(q?.author==='visitor'?q.latest:'')]));
    r.basePulse=r.pulse;
    if(received.has(r.id))r.pulse=hash(r.pulse+received.get(r.id));
    // These are display projections only. Never persist dates from a previous
    // Gmail event as manually scheduled tasks.
    if(t?.sent_at)r.sent=torontoDate(t.sent_at);
    if(t?.reply_at)r.reply=torontoDate(t.reply_at);
    r.manualDue=r.due||'';
    r.due='';
    if(r.plan){
      const plan=r.plan;
      // An older message leaving the rolling window is not a new reply.
      const changed=plan.basePulse?plan.basePulse!==r.basePulse||Date.parse(received.get(r.id))>plan.plannedAt:plan.pulse!==r.pulse;
      const pause=held?'Contact on hold':broken?'Check Gmail link':changed?'New reply':
        !allowedSteps(r).includes(plan.kind)?'Contact preference changed':t&&!connected?'Check Gmail access':'';
      if(pause)r.paused=pause;
      else{
        const task=add('plan:'+r.id,'plan',2,ref,[plan.id,plan.kind,plan.time,plan.title],plan.date);
        task.time=plan.time;
        if(task.bucket!=='Done')r.due=task.until>today?task.until:plan.date;
        else r.completed=true;
      }
    }
    if(held)continue;
    if(r.meeting)add('meeting:'+r.id,'meeting',2,ref,[r.owner,r.action],r.meeting);
    if(broken){
      add('mail:'+r.id,'check',4,ref,[t?.signal,t?.issue,t?.held,t?.blocked]);
      continue;
    }
    if(t?.last_event==='Reply received'||!t&&r.reply){
      const request=add('reply:'+r.id,'reply',0,ref,[t?.signal,t?.reply_at,r.reply]);
      if(r.replyState!=='Today')r.replyState=t&&!connected?'Offline':request.bucket;
      if(!newer||request.bucket!=='Done')continue;
    }
    if(newer&&auto.sent_at)r.sent=torontoDate(auto.sent_at);
    if(r.plan&&!r.completed||r.meeting||phoneOnly(r)||q?.author==='visitor'||waitingClients.has(r.client)||replies.has(r.id))continue;
    if(newer&&!r.manualDue){
      if(!r.plan&&auto.can_remind&&connected){
        const task=add('follow:'+r.id,'follow',3,{lead:r.id,thread:auto.id},[auto.signal,auto.sent_at],reminder(r.sent,data.days));
        if(task.bucket!=='Done')r.due=task.until>today?task.until:task.due;
      }
      continue;
    }
    // An offline mailbox is not evidence that nobody has replied.
    const waiting=t?.last_event==='Awaiting reply'&&t.can_remind&&r.sent;
    const date=!r.plan&&!r.reply&&(!t||connected&&(!r.sent||waiting))&&
      (r.manualDue||(waiting?reminder(r.sent,data.days):''));
    if(date){
      const task=add('follow:'+r.id,'follow',3,ref,[r.action,t?.signal,r.sent],date);
      if(task.bucket!=='Done')r.due=task.until>today?task.until:date;
      continue;
    }
    if(!t&&!r.sent&&!r.meeting&&!r.inquiry&&!withJobs.has(r.id)&&['Prospect','Researched'].includes(r.stage)&&r.status==='New'){
      add('research:'+r.id,'research',9,ref,[r.action,r.notes,r.role],'',true);
    }
  }

  // Conversations linked independently are not attributed by name or domain.
  for(const t of threads.values()){
    if(t.auto||linked.has(t.id))continue;
    const check=t.held||t.issue;
    if(check||t.last_event==='Reply received')
      add('thread:'+t.id,check?'check':'reply',check?4:0,{thread:t.id},[t.signal,t.reply_at,t.issue,t.held]);
  }
  for(const d of deals){
    const refs={lead:d.relationship,deal:d.id};
    const facts=[d.stage,d.client,d.buyer,d.scope,d.address,d.timeline,d.cents,d.next,d.discovery,d.owner,d.nextDate,d.stageSince,d.proposalJob,d.offers];
    if(d.stage==='Awarded'&&!d.project)add('deal:'+d.id,'handoff',2,refs,facts);
    if(!openDeal(d))continue;
    if(approved(d)){
      add('deal:'+d.id,'decision',2,refs,facts);
      continue;
    }
    if(d.nextDate||needsReview(d,today)&&!nextDay(d)){
      add('deal:'+d.id,'commitment',3,refs,facts,nextDay(d));
      continue;
    }
    const missing=missingDetails(d);
    const pricing=['Estimating','Proposal','Negotiation'].includes(d.stage);
    const kind=d.discovery&&d.stage==='Discovery'?'discovery':missing.length?'qualify':'opportunity';
    add('deal:'+d.id,kind,kind==='discovery'?2:5,refs,facts,
      kind==='discovery'?d.discovery:'',kind!=='discovery'&&!(pricing&&missing.length));
  }
  const lastByLead=new Map(recent.filter(x=>x.lead).map(x=>[x.lead,x]));
  const followUp=a=>['plan','follow','meeting','discovery','commitment'].includes(a.kind);
  const onHold=new Set(leads.filter(contactBlocked).map(r=>r.id));
  const actionable=a=>!a.restricted&&!a.offline&&!onHold.has(a.lead);
  for(const a of items){
    const t=threads.get(a.thread);
    if(a.kind==='reply'){
      a.updated=t?.reply_at||lastByLead.get(a.lead)?.at;
      if(t&&!connected)a.offline=true;
    }
    if(a.bucket!=='Today'||!actionable(a))continue;
    if(['reply','message','inquiry','linked','chat'].includes(a.kind))a.lane='reply';
    else if(followUp(a))a.lane='follow';
  }
  const priority=a=>a.lane==='reply'?-2:a.lane==='follow'?-1:a.rank;
  const due=a=>a.until>today?a.until:a.due;
  items.sort((a,b)=>a.bucket.localeCompare(b.bucket)||(a.bucket==='Later'?
    due(a).localeCompare(due(b)):priority(a)-priority(b)||
    (a.lane==='reply'&&b.lane==='reply'?Date.parse(a.updated)-Date.parse(b.updated):0)||
    (a.due||'9999').localeCompare(b.due||'9999'))||
    (a.time||'24:00').localeCompare(b.time||'24:00')||a.id.localeCompare(b.id));
  // A future contact can be previewed without counting it as due.
  const nextFollow=items.find(a=>a.bucket==='Later'&&followUp(a)&&actionable(a))?.id;
  data.focus={today,next,items,recent,nextFollow};
  return data;
}
