import {randomUUID as uuid} from 'node:crypto';
import {contactCards} from './outreach-cards.mjs';
import {prepareFocus} from './outreach-focus.mjs';
import {one,rows,loadWorkspace,audit} from './database.mjs';
import {actor,requireThat,hash,forbidden,stale} from './rules.mjs';
import {roles,pipeline,relationships,day,blocked,trackEvent,matchClients,threadKey,
  contactFilters,contactMethods,contactBlocked,linkProblem,allowedSteps,inquiryMatches} from './outreach-model.mjs';
import {materials,bindings} from './outreach-catalog.mjs';
import {ownerChange} from './operations.mjs';
import {pipelineData} from './pipeline-data.mjs';
import {projectSummary,saveProject} from '../hub-data.mjs';
import {ownerEmail} from '../access-data.mjs';

const check=(ok,message='Check the highlighted details.')=>requireThat(ok,400,message);
const text=(value,max=160,required=false)=>{
  const s=value??'';
  check(typeof s==='string'&&s.length<=max&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(s)&&(!required||s.trim()),'Check the length and format of your entries.');
  return s.trim();
};
const choice=(value,list)=>{check(list.includes(value));return value};
const email=(value,production,required=false)=>{
  const s=text(value,160,required).toLowerCase();
  if(production){
    check(!s||/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(s)&&!/@(?:example\.(com|net|org)|[^@]+\.invalid)$/.test(s),'Enter the contact’s email or leave it blank.');
    return s;
  }
  check(!s||/^[a-z0-9._+-]+@example\.com$/.test(s),'Use a fictional @example.com address for practice.');
  return s;
};
const date=value=>{
  const d=text(value,10);
  check(!d||/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,'Choose a valid date.');
  return d;
};
function contactFields(input,record={}){
  const phone=text(input.phone??record.phone,38);
  const preference=choice(input.preference||record.preference||'No preference',contactMethods);
  check(!phone||/^\+?[\d\s().-]+$/.test(phone)&&phone.replace(/\D/g,'').length>=7,'Check the phone number.');
  return {phone,preference};
}
const key=value=>hash('outreach:'+value.toLowerCase().trim());
const signature='Team Terranode\ninfo@terranode.ca\n647 847 6633(NODE)\nhttps://terranode.ca/\nhttps://www.instagram.com/terranodecanada/\nDipesh Patel  dp@terranode.ca\nManjil Sathavara  ms@terranode.ca\nhttps://wa.me/16478476633\n606-205 Sherway Gardens Rd, Etobicoke, ON M9C 0A5\n\nTo opt out, reply “unsubscribe.”';
const selectedPDF=id=>materials.find(m=>m.key===id);
const cardsDigest=hash(Buffer.concat([...contactCards.values()]));
export function fingerprint(d){
  return hash(JSON.stringify([d.from,d.to,d.cc,d.bcc,d.replyTo,d.subject,d.body,d.signature,d.pdf,d.digest,d.messageId,cardsDigest]));
}
const draft=(to,subject,body,pdf)=>({
  draftId:uuid(),messageId:uuid(),threadId:uuid(),from:ownerEmail,replyTo:ownerEmail,to:[to],cc:[],bcc:[],
  subject,body,signature,pdf,digest:selectedPDF(pdf).digest,practice:true
});
const initial=()=>({organization:uuid(),contact:uuid(),stage:'Prospect',role:'Architect',priority:'Normal',location:'Toronto',
  sector:'Residential',owner:'Team Terranode',status:'New',people:[],action:'Review introduction',due:'',notes:'',recommended:'pdf1',origin:'Practice'});
export function studio(){
  const address='alex.chen@example.com';
  return {...initial(),name:'Cedar Line Studio',person:'Alex Chen',email:address,priority:'High',status:'Partner',stage:'Sent by user',
    basis:'Fictional referral in a practice conversation',verified:true,action:'Record the homeowner referral',location:'Toronto',
    notes:'Alex introduced Maya Brooks for a Toronto renovation. Keep the studio as referring architect.',
    draft:draft(address,'A Toronto renovation','Hi Alex,\n\nHappy to look at the walnut stair detail together. Can we walk the site this week?','pdf1'),
    conversation:'Maya Brooks would like to open up the ground floor and retain the original oak stair. Please arrange a discovery call.',
    sent:day(),reply:day(),last:day()};
}
function samples(){
  const line=(name,person,address,role,subject,body,pdf,rec,hold=false)=>({
    ...initial(),name,person,email:address,role,sector:role==='Agent'?'Real estate':'Hospitality',stage:hold?'Hold':'Draft for review',
    recommended:rec,action:hold?'Verify the address':'Review the introduction',priority:hold?'High':'Normal',
    notes:hold?'The contact address needs a second check.':'',evidence:'Fictional sample · '+name,
    observation:role==='Agent'?'Millwork and access for the next tenant':'Oak screen and the curved service counter',
    draft:draft(address,subject,body,pdf)});
  return [studio(),
    line('Stillwater Design','Avery Park','avery@example.com','Designer','Oak screen at the café',
      'Hi Avery,\n\nWe liked how the oak screen still lets light through to the counter. On a similar build in the GTA, we set the spacing with the millworker before rough-in so the outlets stayed out of sight.\n\nWould you be up for a coffee next week?','pdf1','pdf1'),
    line('Willow Street Realty','Sam Lee','sam.lee@example.com','Agent','Preparing a unit for handover',
      'Hi Sam,\n\nThe curved service counter looks worth keeping. We could walk the unit together to see what the next tenant can reuse.\n\nWould Thursday suit you?','pdf3','pdf6'),
    line('Park Lane Studio','Taylor Kim','taylor@example.com','Designer','A quick site visit',
      'Hi Taylor,\n\nCould we meet to review the site access before the millwork arrives?','pdf2','pdf2',true),
    {...initial(),name:'East Arch Works',person:'Jo Reed',email:'jo@example.com',action:'Research project fit'}];
}
const staleMessage='Another edit was saved. Reload to compare it with your version.';
export async function writeRecord(tx,id,body){
  await tx.query('UPDATE bd_relationships SET body=$1 WHERE id=$2',[JSON.stringify(body),id]);
}
export async function logEvent(tx,who,action,resource,details={},request=uuid(),digest=''){
  const {revision}=await one(tx,'UPDATE bd_state SET revision=revision+1 WHERE id=1 RETURNING revision');
  await tx.query('INSERT INTO bd_activity(request_key,request_hash,actor,action,resource,revision,details) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [request,digest,who,action,resource,revision,JSON.stringify(details)]);
  return revision;
}
const inquiries=tx=>rows(tx,`SELECT r.id,r.profile,r.email,r.fields,r.created_at,e.body->>'status' AS status,
  m.author,m.id AS latest,m.created_at AS updated,
  (SELECT id FROM website_messages WHERE request=r.id AND author='visitor' ORDER BY created_at DESC,id DESC LIMIT 1) AS inbound
  FROM website_requests r LEFT JOIN entries e ON e.id=r.entry
  LEFT JOIN LATERAL (SELECT id,author,created_at FROM website_messages WHERE request=r.id ORDER BY created_at DESC,id DESC LIMIT 1) m ON true
  WHERE r.project IS NULL AND r.kind='enquiry' ORDER BY coalesce(m.created_at,r.created_at) DESC,r.id`);
const profiles=tx=>rows(tx,`SELECT id,body->>'name' AS name,body->>'email' AS email FROM contacts
  WHERE body->>'kind'='client' ORDER BY position`);
const requireOwner=p=>requireThat(p?.audience==='owner'&&p.email===ownerEmail,403,forbidden);
const suppressed=async(tx,email)=>!!email&&(await one(tx,'SELECT reason FROM bd_suppressions WHERE address_key=$1',[key(email)]))?.reason;
export async function contactHistory(tx,p,id,before){
  requireOwner(p);
  check(typeof id==='string'&&id.length<=80&&(!before||Number.isSafeInteger(before)));
  requireThat(await one(tx,'SELECT 1 FROM bd_relationships WHERE id=$1',[id]),404);
  return rows(tx,`SELECT action,resource,revision,details,recorded_at FROM bd_activity
    WHERE (resource=$1 OR details->>'relationship'=$1) AND revision<$2
    ORDER BY revision DESC LIMIT 40`,[id,before||2147483647]);
}
// Derive the same open-project figures as the Operating Hub. Keep invoice
// snapshots, cost lines, payment details and vendor profiles out of the CRM.
export function dashboardProject({tasks,invoices,vendors,pending,...project},today){
  const info=projectSummary({tasks:tasks||[],invoices:invoices||[],vendors,quotes:[]},today);
  const overdue=info.invoices.filter(i=>i.due<today);
  const late=info.open.filter(t=>t.end<today);
  const vendor=info.alerts.find(a=>a.page==='Vendor');
  return {...project,ops:{
    pending,progress:info.progress,due:info.due,bills:info.invoices.length,overdue:overdue.length,
    invoiceDay:info.invoices[0]?.due,vendorDay:vendor?.when,late:late.length,
    task:info.next&&{name:info.next.name,end:info.next.end}
  }};
}
export async function readCRM(tx,p,production=false,sheets=!production,deckFiles=[],inbox){
  requireOwner(p);
  const state=await one(tx,`SELECT *,
    (SELECT count(*)::int FROM contacts WHERE body->>'kind'='vendor') AS vendor_count,
    (SELECT count(*)::int FROM entries) AS form_count
    FROM bd_state WHERE id=1 FOR SHARE`);
  const prepared=production||!!await one(tx,'SELECT 1 FROM staging_handover WHERE id=1');
  const leads=await rows(tx,'SELECT id,body,created_at FROM bd_relationships ORDER BY created_at,source_key');
  const stops=new Map((await rows(tx,'SELECT * FROM bd_suppressions')).map(s=>[s.address_key,s.reason]));
  const directory=await profiles(tx);
  const today=day();
  const projects=(await rows(tx,`SELECT id,client_id AS client,body->>'name' AS name,body->>'code' AS code,
    body->>'phase' AS phase,body->'tasks' AS tasks,body->'invoices' AS invoices,body->'vendors' AS vendors,
    body->>'site' AS site,body->>'folder' AS folder,
    body->'sourceQuote'->>'ref' AS prior,body->'sourceQuote'->>'sheet' AS workbook
    FROM projects p WHERE coalesce(body->>'archivedOn','')='' ORDER BY position`)).map(p=>dashboardProject(p,today));
  // Use existing threads only. Listing priorities must not create a chat,
  // mark a conversation read, or copy its message text into a CRM record.
  const chats=await rows(tx,`SELECT r.project,r.id,m.id AS latest,m.created_at AS updated,m.author
    FROM website_requests r JOIN projects p ON p.id=r.project AND p.client_id=r.profile
    JOIN LATERAL (SELECT id,author,created_at FROM website_messages WHERE request=r.id
      ORDER BY created_at DESC,id DESC LIMIT 1) m ON true
    WHERE coalesce(p.body->>'archivedOn','')=''
    ORDER BY m.created_at DESC,r.id`);
  // The timeline is paged. The dashboard needs the latest real touch per
  // relationship even after hundreds of unrelated events or internal notes.
  const conversations=await rows(tx,`SELECT DISTINCT ON(resource) resource,recorded_at AS at,
      details->>'activity' AS channel FROM bd_activity
    WHERE action='log' AND details->>'activity' IN ('Call','Meeting','Email')
    ORDER BY resource,recorded_at DESC,revision DESC`);
  const {deals,milestones}=await pipelineData(tx,projects,today,production,sheets);
  const resources=state.sync?.resources||[];
  const resource=i=>typeof resources[i]==='string'&&hash(resources[i])===bindings[i]?resources[i]:'';
  const requests=await inquiries(tx);
  const phoneOnly=new Set([...requests.filter(q=>q.fields.reply==='Phone').map(q=>q.email),
    ...leads.filter(r=>r.body.preference==='Phone').map(r=>r.body.email)].filter(Boolean).map(key));
  const preference=(email,method)=>email&&phoneOnly.has(key(email))?'Phone':method;
  const held=new Set(leads.filter(r=>r.body.email&&contactBlocked(r.body)).map(r=>key(r.body.email)));
  const restriction=email=>stops.get(key(email||''))||(email&&held.has(key(email))?'On hold':'');
  const history=await rows(tx,`SELECT DISTINCT ON(resource) resource,details FROM bd_activity WHERE action='focus' ORDER BY resource,revision DESC`);
  const data={prepared,sheets,revision:state.revision,views:state.saved_views,days:state.reminder_days,inbox:await inbox?.status(tx,p),
    leads:leads.map(({id,body,created_at})=>({...body,id,created_at,preference:preference(body.email,body.preference),
      suppression:stops.get(key(body.email||''))||body.suppression||(body.stage!=='Hold'&&restriction(body.email)||undefined),version:body.draft&&fingerprint(body.draft)})),
    inquiries:requests.map(({fields,...r})=>({...r,name:fields.company||fields.name,person:fields.name,
      location:fields.location,space:fields.space,timing:fields.timing,idea:fields.idea,phone:fields.phone,preference:preference(r.email,fields.reply),budget:fields.budget,restricted:restriction(r.email)})),
    hubCounts:{project:projects.length,client:directory.length,vendor:state.vendor_count,form:state.form_count},
    deals,milestones,projects,clients:directory,events:await rows(tx,"SELECT action,resource,revision,details,recorded_at FROM bd_activity WHERE revision>=COALESCE((SELECT min(revision) FROM bd_activity WHERE action='import'),0) ORDER BY revision DESC LIMIT 300"),
    sheet:production?null:state.sheet,sync:state.last_sync,retryAt:state.sync?.retryAt,pending:(state.sync?.published??0)<state.revision,problem:state.problem,
    tracker:resource(materials.length),
    library:materials.map((m,i)=>({...m,file:deckFiles[i]||resource(i),revision:state.sync?.versions?.[i]}))};
  await inbox?.match?.(tx,p,data);
  const addresses=new Map(directory.map(c=>[c.id,c.email]));
  for(const t of data.inbox?.rows||[]){
    if(!t.auto)continue;
    const email=addresses.get(t.client);
    if(email){
      t.restricted=!!restriction(email);
      t.phone=preference(email)==='Phone';
    }
  }
  return prepareFocus(data,history,today,chats,conversations);
}
const storeLead=async(tx,r,source='manual:'+uuid())=>{
  const id=uuid();
  await tx.query('INSERT INTO bd_relationships(id,source_key,body) VALUES($1,$2,$3)',[id,source,JSON.stringify(r)]);
  return id;
};
const addClient=(w,name,address)=>{
  check(!matchClients(w.contacts.filter(c=>c.kind==='client'),name,address).length,'Possible match. Select the existing client or verify a distinct identity.');
  const id=uuid();
  w.contacts.push({id,kind:'client',name,email:address});
  return id;
};
const cleanDeal=(input,production)=>{
  const amount=text(input.amount,13);
  check(!amount||/^\d{1,9}(\.\d{1,2})?$/.test(amount),'Enter a positive CAD budget or leave it blank.');
  return {name:text(input.name,120,true),buyer:text(input.buyer,120,true),email:email(input.email,production),address:text(input.address,160),
    unit:text(input.unit,24),scope:text(input.scope,1200),owner:text(input.owner,100,true),notes:text(input.notes,1200),
    timeline:text(input.timeline),next:text(input.next),nextDate:date(input.nextDate),discovery:date(input.discovery),role:choice(input.role,roles),
    cents:amount?Math.round(Number(amount)*100):null,stage:choice(input.stage,pipeline)};
};
const decisions=['trackQuote','detachQuote','moveStage','approve','convert','client','project','link','linkClient','award','partner','suppress','referral','create','inquiry','practice','associate','detach','removeView','clearPlan'];
// A live draft stays in Gmail. Store only the tracker details and a link to the
// verified conversation. Both inserts share one transaction and roll back together.
export async function registerOutreachDraft(tx,p,link,name,input){
  requireOwner(p);
  const address=email(input.email,true,true);
  const pdf=materials.find(m=>m.name===input.pdf);
  check(pdf&&Number.isSafeInteger(input.row)&&input.row>=2&&input.row<=100000);
  check(typeof input.sheet==='string'&&/^[\w-]{20,100}$/.test(input.sheet));
  const stage=choice(input.stage,['Draft for review','Hold']);
  const record={...initial(),name,email:address,origin:'Outreach tracker',stage,
    person:text(input.person),role:choice(input.role,roles),priority:choice(input.priority,['High','Normal']),
    location:text(input.location),sector:text(input.sector),notes:text(input.notes,1200),
    action:stage==='Hold'?'Review hold before contact':'Review relationship',recommended:pdf.key,
    gmail:{link,sheet:input.sheet,row:input.row,pdf:pdf.key,subject:text(input.subject,250,true)}};
  await one(tx,'SELECT revision FROM bd_state WHERE id=1 FOR UPDATE');
  check(!await suppressed(tx,address),'This address is restricted.');
  const existing=await one(tx,"SELECT id FROM bd_relationships WHERE lower(body->>'email')=$1 OR source_key=$2",
    [address,'gmail:'+link]);
  requireThat(!existing,409,'A relationship already exists. Review the existing record first.');
  const id=await storeLead(tx,record,'gmail:'+link);
  await logEvent(tx,actor(p),'Linked Gmail draft',id);
}

export async function changeCRM(tx,p,input,{production=false,autoMasters=true,inbox}={}){
  requireOwner(p);
  const {action,request,id}=input;
  if(production)requireThat(input.tracker!=='yes'&&
    !['practice','simulate','approve','edit','verify','hold','revise'].includes(action),403,forbidden);
  check(typeof request==='string'&&/^[0-9a-f-]{36}$/.test(request));
  const state=await one(tx,'SELECT * FROM bd_state WHERE id=1 FOR UPDATE');
  const previous=await one(tx,'SELECT * FROM bd_activity WHERE request_key=$1',[request]);
  const digest=hash(JSON.stringify(input)),who=actor(p);
  if(previous){
    requireThat(previous.actor===who&&previous.request_hash===digest,409,staleMessage);
    return {id:previous.resource,replay:true};
  }
  if(decisions.includes(action))check(input.confirm===true,'Confirm this decision.');
  const dealAction=['editDeal','moveStage','trackQuote','detachQuote','award','client','linkClient','project','link'].includes(action);
  const deal=dealAction&&await one(tx,'SELECT * FROM bd_opportunities WHERE id=$1',[id]);
  if(dealAction)requireThat(deal,404);
  // Either entry point sees a completed conversion, even after an interrupted response.
  if(deal?.project&&['link','project'].includes(action)){
    requireThat(action==='project'||input.project===deal.project,409,staleMessage);
    return {id,project:deal.project,replay:true};
  }
  if(deal?.client&&['client','linkClient'].includes(action)){
    requireThat(action==='client'||input.client===deal.client,409,staleMessage);
    return {id,client:deal.client,replay:true};
  }
  requireThat(input.revision===state.revision,409,staleMessage);
  let resource=id,details={},hub=false;
  if(action==='saveView'||action==='removeView'){
    const views=state.saved_views;
    if(action==='saveView'){
      const name=text(input.name,45,true),search=text(input.search,120),filter=choice(input.filter||'',['',...contactFilters]);
      check(search||filter,'Choose a filter or search first.');
      check(views.length<16&&!views.some(v=>v.name.toLowerCase()===name.toLowerCase()||v.filter===filter&&v.search===search),
        'Choose a different name or remove an existing saved view.');
      resource=uuid();
      views.push({id:resource,name,search,filter});
    }else{
      const index=views.findIndex(v=>v.id===id);
      requireThat(index>=0,404);
      views.splice(index,1);
    }
    await tx.query('UPDATE bd_state SET saved_views=$1 WHERE id=1',[JSON.stringify(views)]);
  }else if(action==='focus'){
    const {focus}=await readCRM(tx,p,production,autoMasters,[],inbox);
    const task=focus.items.find(t=>t.id===id);
    requireThat(task?.version&&task.version===input.version,409,'This item has changed. Refresh to review it again.');
    const choiceMade=choice(input.choice,['done','later','reopen']);
    check(choiceMade==='reopen'?task.bucket==='Done'||task.until>focus.today:
      task.bucket!=='Done'&&(choiceMade!=='later'||task.bucket!=='Later'));
    details={choice:choiceMade,version:task.version,kind:task.kind,relationship:task.lead,deal:task.deal,
      until:choiceMade==='later'?focus.next:''};
  }else if(action==='associate'||action==='detach'){
    // A manual link only joins two already-private records. Never replace a
    // verified tracker link, infer a match or grant any new mailbox access.
    const person=text(input.relationship,64,true);
    const row=await one(tx,'SELECT body FROM bd_relationships WHERE id=$1',[person]);
    const thread=await one(tx,'SELECT id FROM business_threads WHERE id=$1',[text(id,64,true)]);
    requireThat(row&&thread&&thread.id===id,404);
    const r=row.body;
    if(action==='associate'){
      check(!threadKey(r)&&!r.draft&&!r.suppression&&r.stage!=='Hold'&&!await suppressed(tx,r.email),'Choose an available relationship.');
      const used=await one(tx,`SELECT 1 FROM bd_relationships WHERE body->'gmail'->>'link'=$1 OR body->>'conversationId'=$1`,[id]);
      requireThat(!used,409,'Already linked. Refresh the list.');
      r.conversationId=id;
    }else{
      check(!r.gmail&&r.conversationId===id,'Only a manual connection can be removed.');
      delete r.conversationId;
    }
    await writeRecord(tx,person,r);
    resource=person;details.thread=id;
  }else if(action==='practice'){
    check(!await one(tx,'SELECT 1 FROM staging_handover WHERE id=1'),'Rehearsal has been closed.');
    const old=await one(tx,"SELECT id FROM bd_relationships WHERE source_key='practice:0'");
    if(old)return {id:old.id,replay:true};
    for(const [i,record] of samples().entries()){
      const uid=await storeLead(tx,record,'practice:'+i);
      if(!i)resource=uid;
    }
  }else if(action==='days'){
    check(Number.isInteger(input.days)&&input.days>=1&&input.days<=30);
    await tx.query('UPDATE bd_state SET reminder_days=$1 WHERE id=1',[input.days]);resource='settings';
  }else if(action==='new'){
    const r={...initial(),...contactFields(input),origin:production?'Manual':'Practice',name:text(input.name,120,true),person:text(input.person),role:choice(input.role,roles),
      email:email(input.email,production),sector:text(input.sector),location:text(input.location),notes:text(input.notes,1200)};
    if(r.email)check(!await suppressed(tx,r.email),'This address is restricted.');
    check(!(await one(tx,"SELECT id FROM bd_relationships WHERE lower(body->>'name')=lower($1) AND lower(body->>'email')=$2",[r.name,r.email])),'This relationship has a possible match. Search before creating another.');
    if(input.tracker==='yes'){
      check(state.sheet&&r.email&&!state.problem,'Use a practice email and check the tracker connection.');
      const {count}=await one(tx,"SELECT count(*)::int AS count FROM bd_relationships WHERE source_key LIKE 'practice:%'");
      check(count<55,'The practice tracker is full.');
      resource=await storeLead(tx,r,'practice:custom:'+uuid());
    }else resource=await storeLead(tx,r);
  }else if(action==='inquiry'){
    const source='inquiry:'+id;
    const old=await one(tx,'SELECT id FROM bd_relationships WHERE source_key=$1',[source]);
    if(old)return {id:old.id,replay:true};
    const q=(await inquiries(tx)).find(a=>a.id===id);
    requireThat(q,404);
    const f=q.fields;
    const known=await one(tx,"SELECT id FROM bd_relationships WHERE body->>'inquiry'=$1",[q.id]);
    if(known)return {id:known.id,replay:true};
    const choices=(await rows(tx,'SELECT id,body FROM bd_relationships')).filter(r=>inquiryMatches(r.body,q));
    if(input.relationship){
      const match=choices.find(r=>r.id===input.relationship);
      requireThat(match,409,'Select a matching contact again.');
      const r=match.body;
      r.inquiry=q.id;r.client=q.profile;
      r.phone||=f.phone||'';
      if(f.reply==='Phone'||!r.preference||r.preference==='No preference')r.preference=f.reply||'No preference';
      resource=match.id;await writeRecord(tx,resource,r);
    }else{
      check(!choices.length||input.separate==='yes','Choose the matching contact or confirm a separate record.');
      resource=await storeLead(tx,{...initial(),origin:'Website inquiry',inquiry:q.id,name:f.company||f.name,person:f.name,
        email:q.email,client:q.profile,phone:f.phone||'',preference:f.reply||'No preference',role:'Owner',location:f.location||'',sector:f.space||'',notes:f.idea||'',
        timeline:f.timing||'',action:'Review the inquiry',status:'New'},source);
    }
    details.inquiry=q.id;
  }else if(dealAction){
    const d=deal.body;
    const prior=d.stage;
    if(action==='trackQuote'||action==='link'){
      check(deal.client&&!deal.project&&(!d.proposalJob||d.proposalJob===input.project),'Review the paying client and project link.');
      const used=await one(tx,`SELECT 1 FROM bd_opportunities WHERE id<>$1 AND
        (project=$2 OR body->>'proposalJob'=$2)`,[id,input.project]);
      check(!used,'Another opportunity is already linked to this project.');
    }
    if(action==='trackQuote'){
      check(!['Lost','Awarded'].includes(prior)&&!d.proposalJob,'Check this opportunity’s stage and quote link.');
      check(await one(tx,`SELECT 1 FROM projects WHERE id=$1 AND client_id=$2
        AND coalesce(body->>'archivedOn','')='' FOR SHARE`,[input.project,deal.client]),'Choose a current project for the paying client.');
      details.proposalJob=d.proposalJob=input.project;
    }else if(action==='detachQuote'){
      check(d.proposalJob&&!deal.project,'This project is already linked or unavailable.');
      details.proposalJob=d.proposalJob;
      delete d.proposalJob;
    }else if(action==='moveStage'){
      check(!deal.project&&prior!=='Awarded','This job is already awarded.');
      d.stage=choice(input.stage,pipeline.filter(s=>s!=='Awarded'));
      d.next=text(input.next);d.nextDate=date(input.nextDate);
    }else if(action==='editDeal'){
      const next=cleanDeal(deal.client?{...input,email:''}:input,production);
      check((next.stage==='Awarded')===(prior==='Awarded'),'Confirm the award separately.');
      check(!deal.project||next.stage==='Awarded','This opportunity already has a project.');
      if(deal.client){next.buyer=d.buyer;next.email=d.email}
      Object.assign(d,next);
    }else if(action==='award'){
      check(!deal.project&&!['Lost','Awarded'].includes(prior),'Check the stage before confirming an award.');
      if(d.proposalJob){
        const current=await one(tx,`SELECT p.id,q.ref FROM projects p
          LEFT JOIN quotes q ON q.project=p.id AND q.status='Accepted'
          WHERE p.id=$1 AND p.client_id=$2 AND coalesce(p.body->>'archivedOn','')='' FOR SHARE OF p`,[d.proposalJob,deal.client]);
        requireThat(current&&(current.ref||'')===(input.acceptedRef||''),409,staleMessage);
        if(current.ref)details.quote=current.ref;
      }
      d.stage='Awarded';d.awarded=day();
    }else{
      const w=await loadWorkspace(tx,true);
      if(action==='client'||action==='linkClient'){
        if(action==='linkClient'){
          const c=w.contacts.find(c=>c.kind==='client'&&c.id===input.client);
          check(c,'Choose an existing client.');deal.client=c.id;d.buyer=c.name;d.email=c.email||'';
        }else{deal.client=addClient(w,d.buyer,d.email);hub=true}
        details.client=deal.client;
      }else{
        check(deal.client&&d.stage==='Awarded','Confirm the client and award first.');
        if(action==='link'){
          const job=w.projects.find(j=>j.id===input.project&&j.clientId===deal.client&&!j.archivedOn);
          check(job,'Choose an active project belonging to this client.');deal.project=job.id;
          // The working book starts at the confirmed handoff. Keep an existing
          // workbook and its edits intact, including on retries.
          if(autoMasters)await tx.query(`INSERT INTO drive_masters(project) SELECT $1::text
            WHERE NOT EXISTS (SELECT 1 FROM drive_rehearsal WHERE project=$1)
            ON CONFLICT DO NOTHING`,[job.id]);
          delete d.proposalJob;
        }else{
          check(!d.proposalJob,'Use the project that holds this quote.');
          check(d.address,'Enter a project address before creating the project.');
          check(!w.projects.some(j=>j.clientId===deal.client&&!j.archivedOn&&
            j.name.trim().toLowerCase()===d.name.toLowerCase()&&j.site.trim().toLowerCase()===[d.address,d.unit].filter(Boolean).join(' · ').toLowerCase()),
            'This client already has that project. Review the existing project first.');
          const code='BD-'+id.substring(0,8).toUpperCase();
          const saved=saveProject(w.projects,w.contacts,{clientId:deal.client,name:d.name,code,site:[d.address,d.unit].filter(Boolean).join(' · ')});
          check(!saved.error,saved.error);deal.project=saved.item.id;hub=true;
        }
        details.project=deal.project;
      }
      if(hub)await ownerChange(tx,p,'draft',w,autoMasters);
    }
    if(d.stage!==prior){
      d.stageSince=day();
      details.previous=prior;details.stage=d.stage;
    }
    await tx.query('UPDATE bd_opportunities SET body=$1,client=$2,project=$3 WHERE id=$4',[JSON.stringify(d),deal.client,deal.project,id]);
    details.relationship=deal.relationship;
  }else{
    const row=await one(tx,'SELECT body FROM bd_relationships WHERE id=$1',[id]);
    requireThat(row,404);
    const r=row.body;
    const stop=await suppressed(tx,r.email);
    if(stop)r.suppression=stop;
    check(['referral','create','convert','partner','person','profile','suppress','clear','verify','approve','hold','revise','simulate','log','plan','clearPlan'].includes(action));
    if(action==='log'||action==='plan'){
      const current=await readCRM(tx,p,production,autoMasters,[],inbox);
      const contact=current.leads.find(l=>l.id===id);
      const t=current.inbox?.rows.find(t=>t.id===threadKey(contact));
      if(action==='log'){
        const activity=choice(input.activity,['Note','Call','Meeting','Email']);
        check(activity==='Note'||!contactBlocked(contact)&&allowedSteps(contact).includes(activity),'Review the contact preference or hold first.');
        details={activity,note:text(input.note,1200,true)};
        if(input.finish==='on'){
          // Save both or neither. A stale form must not dismiss a newer reply.
          const task=current.focus.items.find(a=>a.id===input.finishTask?.id);
          requireThat(task?.lane&&task.lead===id&&task.version&&task.version===input.finishTask.version&&
            !contactBlocked(contact)&&contact.pulse===input.pulse,409,staleMessage);
          await logEvent(tx,who,'focus',task.id,{choice:'done',version:task.version,kind:task.kind,relationship:id,until:''});
        }
      }
      if(action==='plan'||input.date||input.time||input.title){
        check(!contactBlocked(contact)&&!linkProblem(contact,t),'Resolve the hold or broken link before scheduling.');
        requireThat(contact.pulse===input.pulse,409,'A new response arrived. Review the contact first.');
        const kind=choice(input.kind,allowedSteps(contact)),due=date(input.date),time=text(input.time,5);
        check(due&&due>=day()&&(!time||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)),'Choose today or later and a valid Toronto time.');
        const plan={kind,date:due,time,title:text(input.title,160)||kind};
        r.plan={...plan,id:request,pulse:contact.pulse,basePulse:contact.basePulse,plannedAt:Date.now()};r.due='';
        details.plan=plan;
      }
    }else if(action==='clearPlan'){
      check(!!r.plan);
      delete r.plan;
    }else if(['referral','create'].includes(action)){
      const d=cleanDeal(input,production);
      check(!['Awarded','Lost'].includes(d.stage),'Start with an active opportunity.');
      d.referral=action==='referral';
      d.stageSince=day();details.stage=d.stage;
      d.source=d.referral?'Referral':r.inquiry?'Website':r.origin||'Direct';
      d.thread=r.draft?.threadId||null;
      if(d.referral)check(!r.email||d.email!==r.email.toLowerCase(),'Enter the referred client separately from the partner.');
      const client=d.referral?null:r.client||null;
      if(client){
        const payer=await one(tx,"SELECT body FROM contacts WHERE id=$1 AND body->>'kind'='client' FOR SHARE",[client]);
        requireThat(payer,409,staleMessage);
        d.buyer=payer.body.name;d.email=payer.body.email||'';
      }
      resource=uuid();
      await tx.query('INSERT INTO bd_opportunities(id,relationship,body,client) VALUES($1,$2,$3,$4)',
        [resource,id,JSON.stringify(d),client]);
      details.relationship=id;
      r.action=d.next||'Review opportunity';
    }else if(action==='convert'){
      if(r.client)return {id,client:r.client,replay:true};
      const w=await loadWorkspace(tx,true);
      if(input.client){
        check(w.contacts.some(c=>c.id===input.client&&c.kind==='client'));r.client=input.client;
      }else{r.client=addClient(w,r.name,r.email||'');await ownerChange(tx,p,'draft',w,autoMasters);hub=true}
      details.client=r.client;
    }else if(action==='partner')r.status='Partner';
    else if(action==='person'){
      const address=email(input.email,production,true);
      check(address!==r.email&&!r.people.some(a=>a.email===address)&&!await suppressed(tx,address),'Check the contact and restrictions.');
      r.people.push({id:uuid(),name:text(input.person,100,true),role:choice(input.role,roles),email:address});
    }else if(action==='profile'){
      Object.assign(r,contactFields(input,r));
      if(r.inquiry){
        const q=(await inquiries(tx)).find(q=>q.id===r.inquiry);
        check(q?.fields.reply!=='Phone'||r.preference==='Phone','This inquiry requests phone contact.');
      }
      const status=choice(input.status,relationships);
      check(status!=='Partner'||r.status==='Partner','Use Establish partnership to confirm.');
      r.status=status;r.owner=text(input.owner,100,true);r.priority=choice(input.priority,['Normal','High']);
      r.notes=text(input.notes,1500);r.action=text(input.next);
      if(input.due!==undefined){
        r.due=date(input.due);
        check(!r.due||!r.suppression&&!r.reply&&r.stage!=='Hold'&&!r.plan&&r.preference!=='Phone','This contact cannot receive a follow-up.');
      }
      r.meeting=date(input.meeting);
    }else if(action==='suppress'){
      check(r.email);
      await tx.query('INSERT INTO bd_suppressions(address_key,reason) VALUES($1,$2) ON CONFLICT DO NOTHING',[key(r.email),'Do not contact']);
      r.suppression='Do not contact';r.due='';r.stage='Hold';r.approval=null;
    }else if(action==='clear')r.due='';
    else{
      const d=r.draft;
      check(d?.practice&&!r.suppression,'Draft unavailable or address restricted.');
      requireThat(input.version===fingerprint(d),409,'The draft changed. Reopen it before reviewing.');
      if(action==='verify'){
        check(!r.sent);r.basis=text(input.reason,300,true);r.verified=day();
        if(r.stage==='Hold')r.stage='Draft for review';
      }else if(action==='approve'){
        check(!blocked(r)&&r.stage==='Draft for review'&&d.digest===selectedPDF(d.pdf)?.digest,'Review the recipient, restrictions and attachment first.');
        r.stage='Approved by user';r.approval={version:fingerprint(d),at:new Date().toISOString(),reviewer:ownerEmail};
        details.version=r.approval.version;
      }else if(action==='hold'||action==='revise'){
        check(!r.sent);r.comment=text(input.reason,500,true);r.approval=null;
        if(action==='hold'){r.stage='Hold';r.due='';r.verified=false}
        else{r.action='Revise draft';if(r.stage!=='Hold')r.stage='Draft for review'}
      }else if(action==='simulate'){
        const event=choice(input.event,['Sent','Reply','Bounce','Auto-reply','Opt-out','Unclear']);
        check(event!=='Sent'||r.approval?.version===fingerprint(d)&&!blocked(r),'Approve this practice version first.');
        trackEvent(r,event,day(),state.reminder_days);details.event=event;
        if(r.suppression)await tx.query('INSERT INTO bd_suppressions(address_key,reason) VALUES($1,$2) ON CONFLICT DO NOTHING',[key(r.email),r.suppression]);
      }else check(false);
      details.version=fingerprint(d);
    }
    await writeRecord(tx,id,r);
  }
  const revision=await logEvent(tx,who,action,resource,details,request,digest);
  await audit(tx,who,'outreach.'+action,resource,(await one(tx,'SELECT revision FROM workspace WHERE id=1')).revision);
  return {id:resource,revision,hub,...details};
}

export {signature as outreachSignature};
