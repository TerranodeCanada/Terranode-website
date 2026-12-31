import {gmailDrafts} from './gmail-drafts.mjs';
import {letterDesk,deliveryEnabled} from './letter-desk.mjs';
import {reserveEditor,editorSession,repairLink,matchRecipient,checkLinkedContact} from './mail-contacts.mjs';
import {randomUUID} from 'node:crypto';
import {one,audit} from './database.mjs';
import {actor,ownerFresh,requireThat,Problem,hash} from './rules.mjs';
import {mailAuthorization} from './mail-authorization.mjs';
import {registerOutreachDraft} from './outreach.mjs';
import {mailLink} from './outreach-model.mjs';
import {header,inquiries,compose,address,checkContact} from './inquiry-drafts.mjs';
import {draftMime,appendFiles} from './draft-mime.mjs';
import {attachments} from './outreach-files.mjs';
import {maxBytes,maxFiles} from './attachment-rules.mjs';
import {ownerEmail} from '../access-data.mjs';

export const validThread=id=>typeof id==='string'&&/^[a-f0-9]{12,32}$/.test(id);
export const validDraft=id=>typeof id==='string'&&/^(?:s:)?[\w-]{4,160}$/.test(id)&&id!=='send';
const root='https://gmail.googleapis.com/gmail/v1/users/me/';
const fields='?format=metadata&metadataHeaders=From&metadataHeaders=Auto-Submitted&metadataHeaders=Precedence&fields=id,messages(id,internalDate,labelIds,payload(headers))';
const bodyPart=p=>p?.filename?'':p?.mimeType==='text/plain'?p.body?.data:
  p?.parts?.map(bodyPart).find(Boolean);
function fileParts(payload){
  if(!payload)return [];
  if(payload.filename)return [payload];
  return (payload.parts||[]).flatMap(fileParts);
}

export function summarize(thread){
  let sent=0,sends=0,reply=0,held='',latest='',draft='';
  const ordered=[...(thread.messages||[])].sort((a,b)=>Number(a.internalDate)-Number(b.internalDate));
  for(const m of ordered){
    const labels=m.labelIds||[],at=Number(m.internalDate);
    if(!Number.isSafeInteger(at)||at<=0||at>8640000000000000||labels.some(l=>['SPAM','TRASH'].includes(l)))continue;
    const identity=(m.id||'')+':'+at;
    if(labels.includes('DRAFT')){draft=identity;continue}
    if(labels.includes('SENT')){sent=at;sends++;latest=identity;continue}
    if(!sent||at<=sent)continue;
    const from=header(m,'from').toLowerCase();
    if(['info','dp','ms'].some(u=>address(from)===u+'@terranode.ca'))continue;
    latest=identity;
    if(!address(from)){held='Check sender';continue}
    if(/mailer-daemon|postmaster|no-?reply/.test(from)||/bulk|list|junk/i.test(header(m,'precedence'))||
      !/^(no)?$/i.test(header(m,'auto-submitted'))){held='Automated response';continue}
    reply=at;held='';
  }
  if(!sent&&!draft)held='Check conversation';
  return {reply:reply?new Date(reply):null,sent:sent?new Date(sent):null,held,
    remind:sends===1&&!reply&&!held,signal:hash(latest||draft),
    event:reply>sent?'Reply received':sent?'Awaiting reply':'Draft only'};
}

// This draft adapter never delivers or deletes. Private text edits stay separate
// from explicit attachment-only changes to an existing, version-checked draft.
export function mailbox(grant,version,fetcher=fetch,production=false,resources={}){
  const marker=production?'X-Terranode-Copy':'X-Terranode-Practice';
  async function request(path,raw,force=false){
    const entry=await grant.access(version,force);
    const options={method:raw?(path==='drafts'?'POST':'PUT'):'GET',redirect:'error',signal:AbortSignal.timeout(raw?30000:15000),
      headers:{Authorization:'Bearer '+entry.token}};
    if(raw){
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify({message:raw});
    }
    let r;
    try{r=await fetcher(root+path,options)}catch{throw new Problem(503,'Gmail did not confirm this operation. Check Gmail before retrying.')}
    if(r.status===401){grant.rejected(entry);if(!raw&&!force)return request(path,null,true)}
    requireThat(r.ok,502,r.status===404?'Link unavailable in Gmail.':'Gmail unavailable. Check the connection.');
    return r.json();
  }
  async function inspect(row){
    requireThat(validThread(row.thread),400);
    const t=await request('threads/'+row.thread+fields);
    requireThat(t.id===row.thread,409);
    return summarize(t);
  }
  async function replacement(thread,contact){
    const t=await request('threads/'+thread+fields+'&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Bcc&metadataHeaders=Subject');
    requireThat(t.id===thread,409);
    const subject=matchRecipient(t,contact.email),result=summarize(t);
    requireThat(!result.held&&(!contact.subject||contact.subject===subject),409,'Check the original subject and conversation in Gmail.');
    if(result.event==='Draft only'&&(contact.original||contact.subject)){
      const drafts=t.messages.filter(m=>m.labelIds?.includes('DRAFT'));
      requireThat(drafts.length===1&&contact.original,409,'Check the original draft ID in the tracker.');
      await verifyOriginal(contact.original,thread,{message:drafts[0].id});
    }
    return {result,subject};
  }
  async function read(row,provided){
    const id=row.draft||row.original;
    requireThat(validDraft(id)&&!row.busy,409,'Copy on hold. Check Gmail first.');
    const response=provided||await request('drafts/'+encodeURIComponent(id)+'?format=full');
    const m=response.message;
    requireThat(response.id===id&&m?.id&&m.labelIds?.includes('DRAFT'),409,'Draft changed or unavailable.');
    if(row.draft){
      requireThat(id!==row.original&&m.id===row.version&&header(m,marker.toLowerCase())===row.id&&
        !m.payload.headers.some(h=>/^(to|cc|bcc|resent-to|reply-to)$/i.test(h.name)&&h.value?.trim()),
      409,'Copy changed in Gmail. No changes saved.');
    }else requireThat(m.threadId===row.thread,409,'The original thread changed. Review it in Gmail.');
    const text=bodyPart(m.payload);
    requireThat(text&&text.length<=120000,422,'Open this draft in Gmail. Only short plain text can be copied.');
    const parts=fileParts(m.payload);
    const files=parts.map((part,index)=>({source:'gmail',index,name:part.filename,size:part.body?.size||0}));
    const existing=async(item,remaining)=>{
      const part=Number.isInteger(item.index)&&parts[item.index];
      requireThat(part&&part.filename===item.name&&part.body?.size<=remaining,409,'Check the original attachment and the 10 MB limit.');
      let data=part.body.data;
      if(part.body.attachmentId){
        requireThat(validThread(m.id)&&/^[\w-]{1,1024}$/.test(part.body.attachmentId),409);
        data=(await request('messages/'+m.id+'/attachments/'+part.body.attachmentId)).data;
      }
      requireThat(typeof data==='string',409,'Attachment unavailable.');
      const bytes=Buffer.from(data,'base64url');
      requireThat(bytes.length===part.body.size,409,'Gmail returned an incomplete attachment.');
      return {name:item.name,bytes};
    };
    return {existing,form:{version:m.id,text:Buffer.from(text,'base64url').toString(),copy:!!row.draft,files}};
  }
  async function open(row){return (await read(row)).form}
  async function save(row,form,reserve){
    const {form:current,existing}=await read(row);
    requireThat(current.version===form.version,409,'Draft changed. Reopen before saving.');
    requireThat(!current.files.length||Array.isArray(form.files),409,'Refresh the editor to review attachments.');
    const files=await attachments(form.files??[],{...resources,existing});
    const subject=(production?'[TN COPY] ':'[TN STAGING] ')+row.title.slice(0,30);
    const raw=draftMime({subject,text:form.text,files,marker,id:row.id});
    requireThat((await open(row)).version===form.version,409,'Draft changed. Reopen before saving.');
    // Hold after ambiguous writes. Never retry a create or replace automatically.
    await reserve();
    const result=await request(row.draft?'drafts/'+encodeURIComponent(row.draft):'drafts',{raw});
    requireThat(validDraft(result.id)&&result.id!==row.original&&(!row.draft||result.id===row.draft)&&result.message?.id,502);
    return {draft:result.id,version:result.message.id};
  }
  async function create(form,reply,reserve){
    const files=await attachments(form.files??[],resources);
    const raw=draftMime({to:form.to,subject:form.subject,text:form.text,files,reply,marker:'X-Terranode-Draft',id:form.request});
    await reserve();
    const result=await request('drafts',{raw,...(reply?{threadId:reply.thread}:{})});
    const thread=result.message?.threadId;
    requireThat(validDraft(result.id)&&result.message?.id&&validThread(thread)&&(!reply||reply.thread===thread),
      502,'Check Gmail before creating another draft.');
    return {draft:result.id,thread,version:result.message.id};
  }
  async function verifyOriginal(original,thread,expected){
    requireThat(validDraft(original),400,'Check the original draft ID.');
    const d=await request('drafts/'+encodeURIComponent(original)+'?format=metadata&fields=id,message(id,threadId,labelIds)');
    requireThat(d.id===original&&d.message?.threadId===thread&&d.message.labelIds?.includes('DRAFT')&&
      (!expected||d.message.id===expected.message&&typeof expected.message==='string'),
      409,'The draft does not belong to this conversation.');
  }
  async function target(row){
    requireThat(production&&validDraft(row.original)&&!row.busy&&validThread(row.thread),409,'Check this draft in Gmail.');
    const draft=await request('drafts/'+encodeURIComponent(row.original)+'?format=full');
    const m=draft.message,headers=m?.payload?.headers||[];
    const to=address(header(m,'to'));
    requireThat(draft.id===row.original&&m?.threadId===row.thread&&m.id&&m.labelIds?.includes('DRAFT')&&
      to&&headers.filter(h=>h.name.toLowerCase()==='to').length===1&&!headers.some(h=>/^(cc|bcc|resent-)/i.test(h.name)&&h.value?.trim()),
      409,'Open Gmail to check this draft and its recipients.');
    const files=fileParts(m.payload).map(({filename,body})=>({name:filename,size:body.size}));
    return {to,subject:header(m,'subject'),version:m.id,files};
  }
  async function attach(row,form,update){
    const current=await target(row);
    requireThat(form.confirm===true&&form.version===current.version&&form.to===current.to,409,'The draft changed. Reopen it before attaching files.');
    const files=await attachments(form.files,resources);
    const all=[...current.files,...files.map(f=>({name:f.name,size:f.bytes.length}))];
    requireThat(files.length&&all.length<=maxFiles&&all.reduce((n,f)=>n+f.size,0)<=maxBytes&&
      new Set(all.map(f=>f.name.toLowerCase())).size===all.length,400,'Remove duplicate filenames or reduce the total to 10 MB and 10 files.');
    const path='drafts/'+encodeURIComponent(row.original);
    const {message}=await request(path+'?format=raw');
    requireThat(message?.id===current.version&&message.threadId===row.thread&&message.labelIds?.includes('DRAFT'),409,'Reopen this draft.');
    const raw=appendFiles(message.raw,files);
    return update(async()=>{
      await verifyOriginal(row.original,row.thread,{message:current.version});
      const result=await request(path,{raw,threadId:row.thread});
      requireThat(result.id===row.original&&result.message?.id&&result.message.threadId===row.thread,502,'Check the updated draft in Gmail.');
      return result.message.id;
    });
  }
  return {drafts:gmailDrafts(request,read),inspect,replacement,open,save,verifyOriginal,compose:create,target,attach,...inquiries(request)};
}

export function businessMail(db,auth,origin,env,grant=mailAuthorization(db,auth,origin,env,'business'),fetcher){
  const production=env?.OPERATIONS_MODE==='admin-production';
  let timer,working=false;
  const query=(...args)=>db.transaction(tx=>tx.query(...args));
  async function status(tx,p){
    const s=await grant.status(tx,p);
    const rows=(await tx.query('SELECT id,title,thread,checked,reply_at,sent_at,can_remind,signal,held,issue,last_event,original IS NOT NULL AS editable,draft IS NOT NULL AS copy,busy IS NOT NULL AS blocked FROM business_threads ORDER BY reply_at DESC NULLS LAST,title')).rows;
    const recent=production?(await tx.query('SELECT id,thread,subject,created_at FROM bd_compositions WHERE NOT busy ORDER BY created_at DESC LIMIT 8')).rows:[];
    return {...s,letters:!!env?.DRIVE_ENCRYPTION_KEY,delivery:deliveryEnabled(env,origin),recent:recent.map(r=>({id:r.id,subject:r.subject,link:mailLink(r.thread),at:r.created_at})),replies:rows.filter(r=>r.last_event==='Reply received').length,rows:rows.map(({thread,...r})=>({...r,link:'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(s.email)+'#all/'+thread}))};
  }
  async function check(row,client){
    const keys=[row.id,row.lease];
    try{
      const r=await client.inspect(row);
      await query("UPDATE business_threads SET checked=now(),issue=NULL,failures=0,lease=NULL,reply_at=COALESCE($3,reply_at),held=$4,last_event=$5,sent_at=$6,can_remind=$7,signal=$8,next_check=now()+interval '5 minutes' WHERE id=$1 AND lease=$2",
        [...keys,r.reply,r.held,r.event,r.sent,r.remind,r.signal]);
    }catch{
      await query("UPDATE business_threads SET issue='Check Gmail link',lease=NULL,failures=LEAST(6,failures+1),next_check=now()+interval '2 minutes' * (1<<failures) WHERE id=$1 AND lease=$2",keys);
    }
  }
  async function tick(verifyAccess=false){
    if(working)return;
    working=true;
    try{
      const account=await db.transaction(grant.sender);
      if(!account)return;
      // Verify a saved grant once after restart, even before the first
      // conversation is linked. This only renews and checks Google identity.
      if(verifyAccess){
        await grant.access(account.version);
        console.info('Business Gmail authorization verified.');
      }
      const rows=(await query("UPDATE business_threads SET lease=$1,next_check=now()+interval '3 minutes' WHERE id IN (SELECT id FROM business_threads WHERE next_check<=now() ORDER BY next_check,id LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING id,thread,lease",[randomUUID()])).rows;
      const client=mailbox(grant,account.version,fetcher,production);
      for(let i=0;i<rows.length;i+=2)await Promise.all(rows.slice(i,i+2).map(r=>check(r,client)));
    }finally{working=false}
  }
  const run=verify=>tick(verify).catch(()=>console.warn('Business Development sync deferred.'));
  async function handle(p,key,b,files={}){
    requireThat(p?.audience==='owner'&&p.email===ownerEmail,403);
    if(b.action?.startsWith('mail.draft')){
      const remote=async()=>{
        const account=await db.transaction(grant.sender);
        requireThat(account&&account.subject===p.subject,412,'Connect Gmail in the Gmail tab first.');
        return {account,api:mailbox(grant,account.version,fetcher,production).drafts};
      };
      return letterDesk({db,env,origin,grant,remote,fetcher,resources:{...files,db}},p,b);
    }
    if(b.action==='mail.connect'){ownerFresh(p);return grant.begin(key)}
    if(b.action==='mail.disconnect'){await db.transaction(tx=>grant.disconnect(tx,p));return {}}
    if(b.action==='mail.check')return grant.check(p);
    if(['mail.release','mail.renew'].includes(b.action))return db.transaction(tx=>editorSession(tx,b.action,b.editor));
    const repairing=['mail.previewRepair','mail.repair'].includes(b.action);
    const link=b.action==='mail.link';
    if(b.action==='mail.files'){
      requireThat(files.drive,412,'Connect Google Drive in the Operating Hub first.');
      return {files:await files.drive.search(b)};
    }
    const adding=production&&['mail.target','mail.attach'].includes(b.action);
    const composing=production&&['mail.inbox','mail.compose'].includes(b.action);
    requireThat(repairing||adding||composing||link||(['mail.open','mail.save'].includes(b.action)&&typeof b.id==='string'),400);
    const account=await db.transaction(grant.sender);
    requireThat(account&&account.subject===p.subject,412,'Connect Gmail first.');
    const client=mailbox(grant,account.version,fetcher,production,{...files,db});
    if(repairing)return repairLink(db,p,b,async tx=>(await grant.sender(tx))?.version===account.version,client);
    if(adding){
      requireThat(typeof b.id==='string'&&b.id.length<=64,400);
      const recent=b.recent===true;
      const source=recent?'SELECT draft AS original,thread,busy FROM bd_compositions WHERE id::text=$1':
        'SELECT original,thread,busy FROM business_threads WHERE id=$1';
      const row=await db.transaction(tx=>one(tx,source,[b.id]));
      requireThat(row,404);
      if(b.action==='mail.target'){
        const form=await client.target(row);
        await db.transaction(async tx=>{
          if(!recent)await checkLinkedContact(tx,b.id);
          await checkContact(tx,form.to);
        });
        return reserveEditor(db,row,form);
      }
      return client.attach(row,b,update=>db.transaction(async tx=>{
        const locked=await one(tx,source+' FOR UPDATE',[b.id]);
        requireThat(locked&&!locked.busy&&locked.original===row.original&&locked.thread===row.thread&&
          await one(tx,'SELECT 1 FROM business_grant WHERE version=$1',[account.version]),409,'Check the current Gmail link.');
        await editorSession(tx,b.action,b.editor,row.thread);
        if(!recent)await checkLinkedContact(tx,b.id);
        await checkContact(tx,b.to);
        const version=await update();
        if(recent)await tx.query('UPDATE bd_compositions SET version=$2 WHERE id::text=$1',[b.id,version]);
        await audit(tx,actor(p),'business.attach',b.id,0);
        return {link:mailLink(row.thread)};
      }));
    }
    if(b.action==='mail.inbox')return client.search(b.query);
    if(b.action==='mail.compose')return compose(db,p,account,client,b);
    if(link){
      ownerFresh(p);
      requireThat(production&&b.confirm===true,403);
      const asText=x=>typeof x==='string'?x.trim():'';
      const title=asText(b.title),ref=asText(b.thread),original=asText(b.original)||null;
      const thread=ref.startsWith(mailLink(''))?ref.slice(mailLink('').length):ref;
      requireThat(validThread(thread)&&title&&title.length<=120&&!/[\u0000-\u001f]/.test(title),400,
        'Enter a name and a valid thread ID or conversation link from the tracker.');
      const result=await client.inspect({thread});
      if(b.outreach)requireThat(original&&result.event==='Draft only'&&!result.held,409,'Check the current Gmail draft first.');
      if(original)await client.verifyOriginal(original,thread,b.outreach);
      return db.transaction(async tx=>{
        requireThat((await grant.sender(tx))?.version===account.version,409,'Gmail connection changed. Try again.');
        const id=randomUUID();
        const saved=await one(tx,"INSERT INTO business_threads(id,title,thread,original,subject,checked,reply_at,held,last_event,sent_at,can_remind,signal,next_check) VALUES($1,$2,$3,$4,'',now(),$5,$6,$7,$8,$9,$10,now()+interval '5 minutes') ON CONFLICT DO NOTHING RETURNING id",
          [id,title,thread,original,result.reply,result.held,result.event,result.sent,result.remind,result.signal]);
        requireThat(saved,409,'This conversation or draft is already linked.');
        if(b.outreach)await registerOutreachDraft(tx,p,id,title,b.outreach);
        await audit(tx,actor(p),'business.link',id,0);
        return {id};
      });
    }
    const row=await db.transaction(tx=>one(tx,'SELECT * FROM business_threads WHERE id=$1',[b.id]));
    requireThat(row,404);
    await db.transaction(async tx=>{
      await checkLinkedContact(tx,b.id);
      if(b.action==='mail.save')await editorSession(tx,b.action,b.editor,row.thread);
    });
    if(b.action==='mail.open')return reserveEditor(db,row,await client.open(row));
    const lock=randomUUID();
    const saved=await client.save(row,b,()=>db.transaction(async tx=>{
      await editorSession(tx,b.action,b.editor,row.thread);
      await checkLinkedContact(tx,b.id);
      const claim=await tx.query('UPDATE business_threads SET busy=$2 WHERE id=$1 AND busy IS NULL AND version IS NOT DISTINCT FROM $3 AND thread=$5 AND EXISTS(SELECT 1 FROM business_grant WHERE version=$4) RETURNING id',[row.id,lock,row.version,account.version,row.thread]);
      requireThat(claim.rows.length===1,409,'A newer save is in progress.');
    }));
    await query('UPDATE business_threads SET draft=$2,version=$3,busy=NULL WHERE id=$1 AND busy=$4',[row.id,saved.draft,saved.version,lock]);
    return {ok:true};
  }
  return {handle,status,tick,finish:async(...a)=>{await grant.finish(...a);run()},
    start(){run(true);timer=setInterval(run,25000);timer.unref()},close(){clearInterval(timer)}};
}
