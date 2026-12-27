import {randomUUID,randomInt,timingSafeEqual} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {one,rows,audit,loadWorkspace,persist} from './database.mjs';
import {actor,hash,now,token,requireThat} from './rules.mjs';
import {templates,allFields,draftEntry,submitEntry} from '../intake-data.mjs';
import {ownerEmail,directory} from '../access-data.mjs';
import {activeThreads,canClear,checkIds,clearCheck} from './project-chat.mjs';
import {session,logout} from './auth.mjs';

const mailbox=/^[a-z0-9_+%-]+(?:[.'][a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const digestCode=(secret,code)=>hash('website:'+secret+':'+code);
const text=(v,max=160)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const denied='Please verify your email again.';

export function websiteSubmission(body) {
  const {kind,id,fields}=body;
  requireThat(['enquiry','vendor','change'].includes(kind)&&uuid.test(id)&&fields&&typeof fields==='object'&&!Array.isArray(fields));
  const allowed=new Set([...allFields(kind).map(f=>f.key),'reference','callTime','service','consent']);
  // A website visitor cannot select an internal project or an author.
  allowed.delete('projectId');
  const result={};
  for(const [key,value] of Object.entries(fields)){
    requireThat(allowed.has(key)&&text(value,2000));
    result[key]=value.trim();
  }
  const email=(kind==='change'?result.contact:result.email)?.toLowerCase();
  requireThat(text(email)&&mailbox.test(email),400,'Enter a complete email address.');
  requireThat(result.name&&result.name.length<=70,400,'Enter your name, up to 70 characters.');
  if(kind==='change'){
    requireThat(result.reference&&result.reference.length<=160&&result.detail,400,'Add the project reference and describe the change.');
    requireThat(result.consent==='on',400,'Confirm permission to contact before continuing.');
    result.contact=email;
  }else{
    result.email=email;
    if(kind==='enquiry'){
      result.space||='Other / not sure';
      result.location||='To discuss';
      requireThat(!result.reference||result.reference.length<=150);
      requireThat(!result.callTime||result.callTime.length<=100);
      requireThat(!result.service||result.service.length<=100);
      requireThat([result.idea,result.reference&&'Reference — '+result.reference,result.service&&'Service — '+result.service,
        result.callTime&&'Preferred call time — '+result.callTime].filter(Boolean).join('\n\n').length<=2000,400,'Keep the inquiry and reference details under 2,000 characters.');
    }
    const entry=draftEntry(kind,result);
    const issue=submitEntry(entry,[],[]);
    requireThat(!issue.error,400,issue.error);
  }
  return {kind,id,fields:result,email};
}

async function emailLimit(tx,email) {
  const recent=await one(tx,`SELECT count(*)::int AS total,
    count(*) FILTER (WHERE actor=$1)::int AS own,
    count(*) FILTER (WHERE actor=$1 AND at>now()-interval '60 seconds')::int AS minute
    FROM audit WHERE action LIKE 'mail.%.request' AND at>now()-interval '1 hour'`,['website#'+hash(email)]);
  requireThat(recent.total<30&&recent.own<5&&!recent.minute,429,'Please wait before requesting another email. Check your inbox first.');
  await audit(tx,'website#'+hash(email),'mail.website.request','verification',0);
}

async function publicProfile(tx,draft) {
  const before=await loadWorkspace(tx,true);
  const after=structuredClone(before),kind=draft.kind==='vendor'?'vendor':'client';
  // Match only the verified address, never a public name or project reference.
  const matches=[...new Set(directory(after.contacts).filter(c=>c.kind===kind&&c.email===draft.email).map(c=>c.profile))];
  requireThat(matches.length<=1,409,'Terranode needs to check your profile. Please email info@terranode.ca.');
  let profile=matches[0];
  if(!profile){
    const f=draft.fields;
    profile={id:randomUUID(),kind,name:f.company||f.name,contact:f.name,email:draft.email,
      phone:f.phone||'',notes:'',followUp:'',next:'',...(kind==='vendor'?{trade:f.trade,region:f.region||''}:{})};
    after.contacts.push(profile);
  }
  const fields={...draft.fields};
  const details=[fields.idea,fields.reference&&'Reference — '+fields.reference,fields.service&&'Service — '+fields.service,
    fields.callTime&&'Preferred call time — '+fields.callTime].filter(Boolean).join('\n\n');
  if(draft.kind==='enquiry')fields.idea=details;
  if(draft.kind==='change'){
    fields.detail='Project reference — '+fields.reference+'\n\n'+fields.detail;
    // Consent stays on the verified website request; internal change forms
    // have their own schema and are not treated as a project assignment.
    delete fields.consent;
  }
  for(const key of ['reference','service','callTime'])delete fields[key];
  const entry=draftEntry(draft.kind,fields);
  entry.id=draft.id;
  entry.websiteId=draft.id;
  entry[kind==='vendor'?'vendorId':'clientId']=profile.id;
  if(draft.kind!=='change'){
    const issue=submitEntry(entry,after.projects,after.contacts);
    requireThat(!issue.error,400,issue.error);
  }
  // An unverified project reference remains a draft for the owner to link.
  after.entries.unshift(entry);
  await persist(tx,before,after);
  await tx.query('INSERT INTO website_requests(id,email,profile,entry,kind,fields) VALUES($1,$2,$3,$4,$5,$6)',
    [draft.id,draft.email,profile.id,entry.id,draft.kind,JSON.stringify(draft.fields)]);
  await audit(tx,'website#'+hash(draft.email),'website.received',draft.id,after.revision);
  return draft.id;
}

async function receive(tx,draft,ctx){
  const previous=await one(tx,'SELECT email,kind,fields FROM website_requests WHERE id=$1',[draft.id]);
  if(previous){
    requireThat(previous.email===draft.email&&previous.kind===draft.kind&&isDeepStrictEqual(previous.fields,draft.fields),
      409,'This request was already sent. Start a new inquiry for different details.');
    return;
  }
  const count=await one(tx,"SELECT count(*)::int AS n FROM website_requests WHERE email=$1 AND created_at>now()-interval '1 day'",[draft.email]);
  requireThat(count.n<10,429,'You have several requests with us. Add a message to an existing inquiry or email Terranode.');
  await publicProfile(tx,draft);
  ctx.changed=true;
  const sender=await ctx.mail?.sender(tx);
  const budget=await one(tx,"SELECT count(*)::int AS n FROM audit WHERE action LIKE 'mail.%.request' AND at>now()-interval '1 hour'");
  if(sender&&budget.n<30){
    await audit(tx,'website#'+hash(draft.email),'mail.receipt.request',draft.id,0);
    await tx.query("UPDATE website_requests SET notice='requested' WHERE id=$1",[draft.id]);
    const deliver=ctx.mail.website(sender,ownerEmail,{received:ctx.origin+'/admin/enquiries?request='+draft.id});
    ctx.deliver=async()=>{
      const delivery=await deliver();
      try{await ctx.db.transaction(log=>log.query('UPDATE website_requests SET notice=$2 WHERE id=$1',[draft.id,delivery]))}
      catch{console.error('Website receipt status unavailable')}
      return delivery;
    };
  }
}

async function reader(tx,ctx) {
  let s;
  // Prefer the verified member when a remembered visitor session also exists.
  if(ctx.portalAuth||ctx.local){
    try{
      const p=await session(tx,ctx.digest('portal'),'portal',false);
      if(ctx.local||ctx.portalAuth.accepts(p))s=await one(tx,`SELECT id,email,kind FROM accounts
        WHERE issuer=$1 AND subject=$2 AND email=$3 AND kind=$4 AND state='active'`,
        [p.issuer,p.subject,p.email,p.kind]);
    }catch(err){if(err.status!==401)throw err}
  }
  s||=await one(tx,'SELECT email FROM website_sessions WHERE digest=$1 AND expires>$2',[ctx.digest('website'),now()]);
  requireThat(s,401,denied);
  const allowed=s.id?await activeThreads(tx,ctx,s):[];
  // A public email challenge never proves membership of a project.
  requireThat(!ctx.staging||s.email===ownerEmail||allowed.length,403,'Open Inquiries from your assigned staging project.');
  const states=await rows(tx,'SELECT state FROM accounts WHERE email=$1',[s.email]);
  requireThat(!states.length||states.some(r=>['active','pending'].includes(r.state)),403,'This profile is unavailable. Please contact Terranode.');
  return {email:s.email,allowed};
}

async function visible(tx,email,allowed=[]) {
  const requests=await rows(tx,`SELECT r.id,r.kind,r.fields,r.project,r.created_at AS created,
    CASE WHEN r.project IS NOT NULL THEN 'Project chat'
      WHEN e.body->>'status'='Converted' THEN 'In progress' WHEN e.body->>'status'='Declined' THEN 'Closed'
      ELSE 'With Terranode' END AS status
    FROM website_requests r LEFT JOIN entries e ON e.id=r.entry
    WHERE r.email=$1 AND (r.project IS NULL OR r.id=ANY($2::text[]))
    ORDER BY (r.project IS NOT NULL) DESC,r.created_at DESC LIMIT 100`,[email,allowed]);
  // Fetch each thread in one round trip, limited to the requests above.
  const threads=new Map(requests.map(r=>[r.id,r]));
  for(const r of requests)r.messages=[];
  if(threads.size){
    const messages=await rows(tx,`SELECT request,id,author,body,delivery,created_at AS created FROM (
      SELECT *,row_number() OVER(PARTITION BY request ORDER BY created_at,id) AS seq
      FROM website_messages WHERE request=ANY($1::text[])
    ) m WHERE seq<=200 ORDER BY request,seq`,[[...threads.keys()]]);
    for(const {request,...message} of messages)threads.get(request).messages.push(message);
  }
  return {email,requests};
}

// Save first. A missing grant or mail limit cannot swallow a reply. The row
// lock and message ID make retries safe, including after a lost HTTP response.
async function saveMessage(tx,ctx,r,body,author,notify){
  requireThat(uuid.test(body.message)&&text(body.text,2000)&&body.text.trim(),400,'Write a message, up to 2,000 characters.');
  const id=body.message,content=body.text.trim(),owner=author==='owner';
  const previous=await one(tx,'SELECT request,author,body,delivery FROM website_messages WHERE id=$1',[id]);
  if(previous){
    requireThat(previous.request===r.id&&previous.author===author&&previous.body===content,409,'Start a new message for different details.');
    return previous.delivery;
  }
  const count=await one(tx,'SELECT count(*)::int AS n FROM website_messages WHERE request=$1',[r.id]);
  requireThat(count.n<200,429,'Please email Terranode to continue this conversation.');
  let delivery='portal',sender;
  if(notify){
    sender=await ctx.mail?.sender(tx);
    const budget=await one(tx,`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE resource=$1 AND action=$2 AND at>now()-interval '1 minute')::int AS recent
      FROM audit WHERE action LIKE 'mail.%.request' AND at>now()-interval '1 hour'`,
      [r.id,owner?'mail.chat-reply.request':'mail.website-message.request']);
    delivery=!sender?'disconnected':budget.total>=30||budget.recent>=3?'limited':'requested';
  }
  await tx.query('INSERT INTO website_messages(id,request,author,body,delivery) VALUES($1,$2,$3,$4,$5)',
    [id,r.id,author,content,delivery]);
  const who='website#'+hash(r.email);
  await audit(tx,owner?actor(ctx.principal):who,owner?'website.reply':'website.message',r.id,0);
  if(delivery!=='requested')return delivery;
  const action=owner?'mail.chat-reply':'mail.website-message';
  await audit(tx,who,action+'.request',r.id,0);
  const details=owner?{link:ctx.origin+'/connect?inbox=1'+(r.project?'&request='+r.id:'')}:
    {received:ctx.origin+'/admin/enquiries?request='+r.id,followup:true};
  ctx.deliver=async()=>{
    let outcome='failed';
    try{outcome=await ctx.mail.website(sender,owner?r.email:ownerEmail,details)()}
    catch{/* Keep the message available even when the mail service fails. */}
    try{
      await ctx.db.transaction(async log=>{
        await log.query("UPDATE website_messages SET delivery=$2 WHERE id=$1 AND delivery='requested'",[id,outcome]);
        await audit(log,who,action+'.'+outcome,r.id,0);
      });
    }catch{console.error('Chat notification status unavailable')}
    return outcome;
  };
  return delivery;
}

export async function websiteAction(tx,body,ctx) {
  const {step}=body,time=now();
  if(step==='submit'){
    requireThat(!body.website);
    await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
    const draft=websiteSubmission(body),{email,allowed}=await reader(tx,ctx);
    requireThat(email===draft.email,403,'Verify the new email address before sending.');
    await receive(tx,draft,ctx);
    return visible(tx,email,allowed);
  }
  if(step==='start'||step==='login'){
    requireThat(!body.website,400,'Please try again.');
    const draft=step==='start'?websiteSubmission(body):null;
    const email=draft?.email||(typeof body.email==='string'?body.email.trim().toLowerCase():'');
    requireThat(text(email)&&mailbox.test(email),400,'Enter a complete email address.');
    // Hosted staging is deliberately limited to the owner mailbox.
    requireThat(!ctx.staging||email===ownerEmail,403,'Controlled inquiries are available for info@terranode.ca only.');
    await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
    await emailLimit(tx,email);
    const sender=await ctx.mail?.sender(tx);
    requireThat(sender,412,'Email verification is unavailable. Please email info@terranode.ca.');
    await tx.query('DELETE FROM website_challenges WHERE expires<=$1',[time]);
    await tx.query('DELETE FROM website_sessions WHERE expires<=$1',[time]);
    const secret=token(),code=String(randomInt(1000000)).padStart(6,'0');
    await tx.query('INSERT INTO website_challenges(digest,email,proof,payload,expires) VALUES($1,$2,$3,$4,$5)',
      [hash(secret),email,digestCode(secret,code),draft?JSON.stringify(draft):null,time+600]);
    ctx.deliver=ctx.mail.website(sender,email,{code});
    return {challenge:secret};
  }
  if(step==='verify'){
    requireThat(typeof body.challenge==='string'&&/^[\w-]{43}$/.test(body.challenge)&&typeof body.code==='string'&&/^\d{6}$/.test(body.code),403,denied);
    await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
    const c=await one(tx,'SELECT * FROM website_challenges WHERE digest=$1 AND expires>$2 FOR UPDATE',[hash(body.challenge),time]);
    requireThat(c&&c.failures<5,403,'Request a new code.');
    if(!timingSafeEqual(Buffer.from(c.proof),Buffer.from(digestCode(body.challenge,body.code)))){
      await tx.query('UPDATE website_challenges SET failures=failures+1 WHERE digest=$1',[hash(body.challenge)]);
      return {invalid:true};
    }
    requireThat(!ctx.staging||c.email===ownerEmail,403,denied);
    if(c.payload)await receive(tx,c.payload,ctx);
    await tx.query('DELETE FROM website_challenges WHERE digest=$1',[hash(body.challenge)]);
    await tx.query('DELETE FROM website_sessions WHERE digest=$1',[ctx.digest('website')]);
    const ticket=token(),age=body.remember===true?7*86400:86400;
    await tx.query('INSERT INTO website_sessions(digest,email,expires) VALUES($1,$2,$3)',[hash(ticket),c.email,time+age]);
    ctx.setCookie('website',ticket,age);
    return visible(tx,c.email);
  }
  if(step==='leave'){
    await tx.query('DELETE FROM website_sessions WHERE digest=$1',[ctx.digest('website')]);
    ctx.setCookie('website','',0);
    await logout(tx,ctx.digest('portal'),'portal');
    ctx.setCookie('portal','',0);
    return {ok:true};
  }
  if(step==='reply')await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
  const {email,allowed}=await reader(tx,ctx);
  if(step==='read')return visible(tx,email,allowed);
  requireThat(step==='reply'&&uuid.test(body.id));
  const r=await one(tx,`SELECT id,email,project FROM website_requests
    WHERE id=$1 AND email=$2 AND (project IS NULL OR id=ANY($3::text[])) FOR UPDATE`,[body.id,email,allowed]);
  requireThat(r,404,'Inquiry unavailable.');
  const delivery=await saveMessage(tx,ctx,r,body,'visitor',true);
  return {...await visible(tx,email,allowed),delivery};
}

export async function ownerWebsite(tx,p,body,ctx) {
  const {step}=body;
  if(['reply','remove-test','clear-chat-check'].includes(step))await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
  const allowed=await activeThreads(tx,ctx);
  if(step==='list')return {requests:await rows(tx,`SELECT r.id,r.kind,r.fields,r.email,r.profile,r.entry,r.project,r.created_at AS created,
    CASE WHEN r.project IS NULL THEN coalesce(e.body->>'status','Filed')
      WHEN r.id=ANY($1::text[]) THEN 'Project chat' ELSE 'Read only' END AS status,r.notice,
    m.author AS latest,m.created_at AS updated
    FROM website_requests r LEFT JOIN entries e ON e.id=r.entry
    LEFT JOIN LATERAL (SELECT author,created_at FROM website_messages WHERE request=r.id ORDER BY created_at DESC,id DESC LIMIT 1) m ON true
    ORDER BY coalesce(m.created_at,r.created_at) DESC,r.id LIMIT 200`,[allowed])};
  requireThat(uuid.test(body.id));
  const r=await one(tx,'SELECT * FROM website_requests WHERE id=$1'+(step==='read'?'':' FOR UPDATE'),[body.id]);
  requireThat(r,404,'Inquiry unavailable.');
  if(step==='read'){
    const messages=await rows(tx,`SELECT id,author,body,delivery,created_at AS created
      FROM website_messages WHERE request=$1 ORDER BY created_at,id LIMIT 200`,[r.id]);
    const checks=await canClear(tx,ctx,r,messages)?checkIds(messages):[];
    return {request:{...r,messages,checks,readOnly:!!r.project&&!allowed.includes(r.id)}};
  }
  if(step==='clear-chat-check')return clearCheck(tx,p,ctx,r,body.ids);
  if(step==='remove-test'){
    // Only the owner can remove a specifically marked rehearsal while the
    // production intake is still restricted to the company mailbox.
    const marker='Rehearsal '+r.id;
    requireThat(ctx.production&&ctx.controlled&&['enquiry','vendor','change'].includes(r.kind)&&
      r.email===ownerEmail&&r.fields.name===marker,403);
    const before=await loadWorkspace(tx,true),form=before.entries.find(e=>e.id===r.entry),
      profile=before.contacts.find(c=>c.id===r.profile);
    const person=r.kind==='vendor'?'vendorId':'clientId',status=r.kind==='change'?'Draft':'Review';
    requireThat(form&&form.type===r.kind&&form.websiteId===r.id&&form.status===status&&!form.projectId&&form[person]===r.profile,409,
      'This rehearsal is linked to other work and needs manual review.');
    const after=structuredClone(before);
    after.entries=after.entries.filter(e=>e.id!==form.id);
    const other=await one(tx,`SELECT EXISTS(SELECT 1 FROM website_requests WHERE profile=$1 AND id<>$2)
      OR EXISTS(SELECT 1 FROM accounts WHERE profile=$1) AS used`,[r.profile,r.id]);
    const referenced=after.entries.some(e=>e.clientId===r.profile||e.vendorId===r.profile)||
      after.projects.some(job=>job.clientId===r.profile||job.vendors?.some(v=>v.id===r.profile));
    const removeProfile=profile?.name===marker&&profile.contact===marker&&profile.email===ownerEmail&&!other.used&&!referenced;
    if(removeProfile)after.contacts=after.contacts.filter(c=>c.id!==r.profile);
    await tx.query('DELETE FROM website_requests WHERE id=$1',[r.id]);
    await persist(tx,before,after);
    if(removeProfile)await tx.query('DELETE FROM contacts WHERE id=$1',[r.profile]);
    await audit(tx,actor(p),'website.rehearsal.removed',r.id,after.revision);
    ctx.changed=true;
    return {removed:true};
  }
  requireThat(step==='reply');
  requireThat(!r.project||allowed.includes(r.id),403,'This project conversation is read only.');
  ctx.principal=p;
  const delivery=await saveMessage(tx,ctx,r,body,'owner',body.email===true||!!r.project&&body.email!==false);
  return {saved:true,delivery};
}
