import {randomUUID} from 'node:crypto';
import {one,audit} from './database.mjs';
import {actor,ownerFresh,requireThat,Problem} from './rules.mjs';
import {mailAuthorization} from './mail-authorization.mjs';
import {registerOutreachDraft} from './outreach.mjs';
import {mailLink} from './outreach-model.mjs';
import {ownerEmail} from '../access-data.mjs';

const header=(m,key)=>m.payload?.headers?.find(h=>h.name.toLowerCase()===key)?.value||'';
export const validThread=id=>typeof id==='string'&&/^[a-f0-9]{12,32}$/.test(id);
export const validDraft=id=>typeof id==='string'&&/^(?:s:)?[\w-]{4,160}$/.test(id)&&id!=='send';
const root='https://gmail.googleapis.com/gmail/v1/users/me/';
const fields='?format=metadata&metadataHeaders=From&metadataHeaders=Auto-Submitted&metadataHeaders=Precedence&fields=id,messages(id,internalDate,labelIds,payload(headers))';
const bodyPart=p=>p?.filename?'':p?.mimeType==='text/plain'?p.body?.data:
  p?.parts?.map(bodyPart).find(Boolean);
const hasAttachment=p=>!!(p?.filename||p?.body?.attachmentId||p?.parts?.some(hasAttachment));

export function summarize(thread){
  let sent=0,reply=0,held='';
  const ordered=[...(thread.messages||[])].sort((a,b)=>Number(a.internalDate)-Number(b.internalDate));
  for(const m of ordered){
    const labels=m.labelIds||[],at=Number(m.internalDate);
    if(!Number.isSafeInteger(at)||!at||labels.some(l=>['DRAFT','SPAM','TRASH'].includes(l)))continue;
    if(labels.includes('SENT')){sent=at;continue}
    if(!sent||at<=sent)continue;
    const from=header(m,'from').toLowerCase();
    if(!from||['info','dp','ms'].some(u=>from.includes(u+'@terranode.ca')))continue;
    if(/mailer-daemon|postmaster|no-?reply/.test(from)||/bulk|list|junk/i.test(header(m,'precedence'))||
      !/^(no)?$/i.test(header(m,'auto-submitted'))){held='Automated response';continue}
    reply=at;
  }
  return {reply:reply?new Date(reply):null,held:reply>sent?'':held,event:reply>sent?'Reply received':sent?'Awaiting reply':'Draft only'};
}

// The transport exposes no message delivery, mailbox search or deletion operation.
// Only a confirmed thread, its matched draft or a private copy can be accessed.
export function mailbox(grant,version,fetcher=fetch,production=false){
  const marker=production?'X-Terranode-Copy':'X-Terranode-Practice';
  async function request(path,raw,force=false){
    const entry=await grant.access(version,force);
    const options={method:raw?(path==='drafts'?'POST':'PUT'):'GET',redirect:'error',signal:AbortSignal.timeout(9000),
      headers:{Authorization:'Bearer '+entry.token}};
    if(raw){
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify({message:{raw}});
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
  async function open(row){
    const id=row.draft||row.original;
    requireThat(validDraft(id)&&!row.busy,409,'Copy on hold. Check Gmail first.');
    const response=await request('drafts/'+encodeURIComponent(id)+'?format=full');
    const m=response.message;
    requireThat(response.id===id&&m?.id&&m.labelIds?.includes('DRAFT'),409,'Draft changed or unavailable.');
    if(row.draft){
      requireThat(id!==row.original&&m.id===row.version&&header(m,marker.toLowerCase())===row.id&&
        !hasAttachment(m.payload)&&!m.payload.headers.some(h=>/^(to|cc|bcc|resent-to|reply-to)$/i.test(h.name)&&h.value?.trim()),
      409,'Copy changed in Gmail. No changes saved.');
    }else requireThat(m.threadId===row.thread,409,'The original thread changed. Review it in Gmail.');
    const text=bodyPart(m.payload);
    requireThat(text&&text.length<=120000,422,'Open this draft in Gmail. Only short plain text can be copied.');
    return {version:m.id,text:Buffer.from(text,'base64url').toString(),copy:!!row.draft};
  }
  async function save(row,form,reserve){
    requireThat(typeof form.text==='string'&&form.text.trim()&&Buffer.byteLength(form.text)<=60000,400,'Enter a message up to 60 KB.');
    const current=await open(row);
    requireThat(current.version===form.version&&/^[a-zA-Z0-9-]{1,64}$/.test(row.id),409,'Draft changed. Reopen before saving.');
    const subject=Buffer.from((production?'[TN COPY] ':'[TN STAGING] ')+row.title.slice(0,30)).toString('base64');
    const body=Buffer.from(form.text).toString('base64').match(/.{1,76}/g).join('\r\n');
    const raw=Buffer.from(['Subject: =?UTF-8?B?'+subject+'?=',marker+': '+row.id,
      'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',body].join('\r\n')).toString('base64url');
    // Hold after ambiguous writes. Never retry a create or replace automatically.
    await reserve();
    const result=await request(row.draft?'drafts/'+encodeURIComponent(row.draft):'drafts',raw);
    requireThat(validDraft(result.id)&&result.id!==row.original&&(!row.draft||result.id===row.draft)&&result.message?.id,502);
    return {draft:result.id,version:result.message.id};
  }
  async function verifyOriginal(original,thread,expected){
    requireThat(validDraft(original),400,'Check the original draft ID.');
    const d=await request('drafts/'+encodeURIComponent(original)+'?format=metadata&fields=id,message(id,threadId,labelIds)');
    requireThat(d.id===original&&d.message?.threadId===thread&&d.message.labelIds?.includes('DRAFT')&&
      (!expected||d.message.id===expected.message&&typeof expected.message==='string'),
      409,'The draft does not belong to this conversation.');
  }
  return {inspect,open,save,verifyOriginal};
}

export function businessMail(db,auth,origin,env,grant=mailAuthorization(db,auth,origin,env,'business'),fetcher){
  const production=env?.OPERATIONS_MODE==='admin-production';
  let timer,working=false;
  const query=(...args)=>db.transaction(tx=>tx.query(...args));
  async function status(tx,p){
    const s=await grant.status(tx,p);
    const rows=(await tx.query('SELECT id,title,thread,checked,reply_at,held,issue,last_event,original IS NOT NULL AS editable,draft IS NOT NULL AS copy,busy IS NOT NULL AS blocked FROM business_threads ORDER BY reply_at DESC NULLS LAST,title')).rows;
    return {...s,replies:rows.filter(r=>r.last_event==='Reply received').length,rows:rows.map(({thread,...r})=>({...r,link:'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(s.email)+'#all/'+thread}))};
  }
  async function check(row,client){
    const keys=[row.id,row.lease];
    try{
      const r=await client.inspect(row);
      await query("UPDATE business_threads SET checked=now(),issue=NULL,failures=0,lease=NULL,reply_at=COALESCE($3,reply_at),held=$4,last_event=$5,next_check=now()+interval '5 minutes' WHERE id=$1 AND lease=$2",
        [...keys,r.reply,r.held,r.event]);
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
  async function handle(p,key,b){
    requireThat(p?.audience==='owner'&&p.email===ownerEmail,403);
    if(b.action==='mail.connect'){ownerFresh(p);return grant.begin(key)}
    if(b.action==='mail.disconnect'){await db.transaction(tx=>grant.disconnect(tx,p));return {}}
    if(b.action==='mail.check')return grant.check(p);
    const link=b.action==='mail.link';
    requireThat(link||(['mail.open','mail.save'].includes(b.action)&&typeof b.id==='string'),400);
    const account=await db.transaction(grant.sender);
    requireThat(account&&account.subject===p.subject,412,'Connect Gmail first.');
    const client=mailbox(grant,account.version,fetcher,production);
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
        const saved=await one(tx,"INSERT INTO business_threads(id,title,thread,original,subject,checked,reply_at,held,last_event,next_check) VALUES($1,$2,$3,$4,'',now(),$5,$6,$7,now()+interval '5 minutes') ON CONFLICT DO NOTHING RETURNING id",
          [id,title,thread,original,result.reply,result.held,result.event]);
        requireThat(saved,409,'This conversation or draft is already linked.');
        if(b.outreach)await registerOutreachDraft(tx,p,id,title,b.outreach);
        await audit(tx,actor(p),'business.link',id,0);
        return {id};
      });
    }
    const row=await db.transaction(tx=>one(tx,'SELECT * FROM business_threads WHERE id=$1',[b.id]));
    requireThat(row,404);
    if(b.action==='mail.open')return client.open(row);
    const lock=randomUUID();
    const saved=await client.save(row,b,async()=>{
      const claim=await query('UPDATE business_threads SET busy=$2 WHERE id=$1 AND busy IS NULL AND version IS NOT DISTINCT FROM $3 AND EXISTS(SELECT 1 FROM business_grant WHERE version=$4) RETURNING id',[row.id,lock,row.version,account.version]);
      requireThat(claim.rows.length===1,409,'A newer save is in progress.');
    });
    await query('UPDATE business_threads SET draft=$2,version=$3,busy=NULL WHERE id=$1 AND busy=$4',[row.id,saved.draft,saved.version,lock]);
    return {ok:true};
  }
  return {handle,status,tick,finish:async(...a)=>{await grant.finish(...a);run()},
    start(){run(true);timer=setInterval(run,25000);timer.unref()},close(){clearInterval(timer)}};
}
