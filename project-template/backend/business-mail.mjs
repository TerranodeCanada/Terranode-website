import {automaticMail} from './gmail-matches.mjs';
import {repairLink,matchRecipient} from './mail-contacts.mjs';
import {interactionReader,messagePage,systemMessage} from './interactions.mjs';
import {randomUUID} from 'node:crypto';
import {one,audit} from './database.mjs';
import {actor,ownerFresh,requireThat,Problem,hash} from './rules.mjs';
import {mailAuthorization} from './mail-authorization.mjs';
import {registerOutreachDraft} from './outreach.mjs';
import {mailLink} from './outreach-model.mjs';
import {messageId} from './mail-message.mjs';
import {header,address} from './mail-headers.mjs';
import {ownerEmail} from '../access-data.mjs';

export const validThread=id=>typeof id==='string'&&/^[a-f0-9]{12,32}$/.test(id);
export const validDraft=id=>typeof id==='string'&&/^(?:s:)?[\w-]{4,160}$/.test(id)&&id!=='send';
const root='https://gmail.googleapis.com/gmail/v1/users/me/';
const fields='?format=metadata&metadataHeaders=From&metadataHeaders=Message-ID&metadataHeaders=Auto-Submitted&metadataHeaders=Precedence&metadataHeaders=Subject&fields=id,messages(id,internalDate,labelIds,payload(headers))';
export function summarize(thread,expected=''){
  let sent=0,sends=0,reply=0,held='',latest='',draft='',readerId;
  const ordered=[...(thread.messages||[])].sort((a,b)=>Number(a.internalDate)-Number(b.internalDate));
  for(const m of ordered){
    const labels=m.labelIds||[],at=Number(m.internalDate);
    if(!Number.isSafeInteger(at)||at<=0||at>8640000000000000||labels.some(l=>['SPAM','TRASH'].includes(l)))continue;
    const identity=(m.id||'')+':'+at;
    if(labels.includes('DRAFT')){draft=identity;continue}
    const outbound=labels.includes('SENT');
    if(systemMessage(header(m,'subject').trim(),outbound))continue;
    if(outbound){sent=at;sends++;latest=identity;readerId=messageId(m);held='';continue}
    if((!sent&&!expected)||at<=sent)continue;
    const from=header(m,'from').toLowerCase();
    if(['info','dp','ms'].some(u=>address(from)===u+'@terranode.ca'))continue;
    latest=identity;readerId=messageId(m);
    if(!address(from)){held='Check sender';continue}
    if(/mailer-daemon|postmaster|no-?reply/.test(from)||/bulk|list|junk/i.test(header(m,'precedence'))||
      !/^(no)?$/i.test(header(m,'auto-submitted'))){held='Automated response';continue}
    if(expected&&address(from)!==expected.toLowerCase()){held='Check sender';continue}
    reply=at;held='';
  }
  if(!sent&&!draft&&!reply&&!held)held='Check conversation';
  return {reply:reply?new Date(reply):null,sent:sent?new Date(sent):null,held,
    readerId:held?undefined:readerId,remind:sends===1&&!reply&&!held,signal:hash(latest||draft),
    event:reply>sent?'Reply received':sent?'Awaiting reply':'Draft only'};
}

// The Business Development mailbox only reads metadata. Invitations and
// transactional notifications use their own grant and service.
function gmailReader(grant,version,fetcher=fetch){
  return async function request(path,force=false){
    const entry=await grant.access(version,force);
    const options={method:'GET',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{Authorization:'Bearer '+entry.token}};
    let r;
    try{r=await fetcher(root+path,options)}catch{throw new Problem(503,'Gmail is unavailable. Try again shortly.')}
    if(r.status===401){grant.rejected(entry);if(!force)return request(path,true)}
    if(!r.ok){
      const err=new Problem(502,r.status===404?'Link unavailable in Gmail.':'Gmail unavailable. Check the connection.');
      // Keep only the HTTP status for retry handling. Never log Gmail responses.
      err.gmailStatus=r.status;
      throw err;
    }
    if(path.startsWith('messages?')){
      // With a field mask a successful zero-match page can have no payload.
      // This applies only to searches, never to individual message reads.
      if(r.status===204)return {};
      const text=typeof r.text==='function'?await r.text():undefined;
      const page=text===undefined?await r.json():text.trim()?JSON.parse(text):null;
      if(page==null)return {};
      requireThat(typeof page==='object'&&!Array.isArray(page)&&
        (page.messages==null||Array.isArray(page.messages)),502);
      return page;
    }
    return r.json();
  }
}

export function mailbox(grant,version,fetcher=fetch){
  const request=gmailReader(grant,version,fetcher);
  async function inspect(row){
    requireThat(validThread(row.thread),400);
    const t=await request('threads/'+row.thread+fields);
    requireThat(t.id===row.thread,409);
    return summarize(t,row.expected||'');
  }
  async function replacement(thread,contact){
    const t=await request('threads/'+thread+fields+'&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Bcc');
    requireThat(t.id===thread,409);
    const subject=matchRecipient(t,contact.email),result=summarize(t,contact.email);
    requireThat(!result.held&&(!contact.subject||contact.subject===subject),409,'Check the original subject and conversation in Gmail.');
    if(result.event==='Draft only'&&(contact.original||contact.subject)){
      const drafts=t.messages.filter(m=>m.labelIds?.includes('DRAFT'));
      requireThat(drafts.length===1&&contact.original,409,'Check the original draft ID in the tracker.');
      await verifyOriginal(contact.original,thread,{message:drafts[0].id});
    }
    return {result,subject};
  }
  async function verifyOriginal(original,thread,expected){
    requireThat(validDraft(original),400,'Check the original draft ID.');
    const d=await request('drafts/'+encodeURIComponent(original)+'?format=metadata&fields=id,message(id,threadId,labelIds)');
    requireThat(d.id===original&&d.message?.threadId===thread&&d.message.labelIds?.includes('DRAFT')&&
      (!expected||d.message.id===expected.message&&typeof expected.message==='string'),
      409,'The draft does not belong to this conversation.');
  }
  return {inspect,replacement,verifyOriginal,page:(email,token)=>messagePage(request,email,token)};
}

export function businessMail(db,auth,origin,env,grant=mailAuthorization(db,auth,origin,env,'business'),fetcher){
  const production=env?.OPERATIONS_MODE==='admin-production';
  const matches=automaticMail(db,grant);
  const readInteractions=interactionReader(db,grant);
  let timer,working=false;
  const query=(...args)=>db.transaction(tx=>tx.query(...args));
  async function status(tx,p){
    const s=await grant.status(tx,p);
    const rows=(await tx.query('SELECT id,title,thread,checked,reply_at,sent_at,can_remind,signal,held,issue,last_event FROM business_threads ORDER BY reply_at DESC NULLS LAST,title')).rows;
    return {...s,replies:rows.filter(r=>!r.held&&!r.issue&&r.last_event==='Reply received').length,
      rows:rows.map(({thread,...r})=>({...r,link:mailLink(thread)}))};
  }
  async function check(row,client,version){
    const keys=[row.id,row.lease];
    try{
      const r=await client.inspect(row);
      await query("UPDATE business_threads SET checked=now(),issue=NULL,failures=0,lease=NULL,reply_at=COALESCE($3,reply_at),held=$4,last_event=$5,sent_at=$6,can_remind=$7,signal=$8,next_check=now()+CASE WHEN $5='Draft only' THEN interval '6 hours' ELSE interval '5 minutes' END WHERE id=$1 AND lease=$2",
        [...keys,r.reply,r.held,r.event,r.sent,r.remind,r.signal]);
      matches.remember(row.id,version,r);
    }catch{
      await query("UPDATE business_threads SET issue='Check Gmail link',lease=NULL,failures=LEAST(6,failures+1),next_check=now()+interval '2 minutes' * (1<<failures) WHERE id=$1 AND lease=$2",keys);
    }
  }
  async function tick(verifyAccess=false){
    if(working)return;
    working=true;
    try{
      const account=await db.transaction(grant.sender);
      if(!account)return matches.clear();
      // Verify a saved grant once after restart, even before the first
      // conversation is linked. This only renews and checks Google identity.
      if(verifyAccess){
        await grant.access(account.version);
        console.info('Business Gmail authorization verified.');
      }
      const rows=(await query(`WITH due AS (
          UPDATE business_threads SET lease=$1,next_check=now()+interval '3 minutes'
          WHERE id IN (SELECT id FROM business_threads WHERE next_check<=now()
            ORDER BY next_check,id LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING id,thread,lease
        ) SELECT due.*,(SELECT body->>'email' FROM bd_relationships
            WHERE coalesce(body->'gmail'->>'link',body->>'conversationId')=due.id LIMIT 1) AS expected
          FROM due`,[randomUUID()])).rows;
      const client=mailbox(grant,account.version,fetcher);
      for(let i=0;i<rows.length;i+=2)await Promise.all(rows.slice(i,i+2).map(r=>check(r,client,account.version)));
      await matches.scan(account,gmailReader(grant,account.version,fetcher));
    }finally{working=false}
  }
  const run=verify=>tick(verify).catch(()=>console.warn('Business Development sync deferred.'));
  async function handle(p,key,b){
    requireThat(p?.audience==='owner'&&p.email===ownerEmail,403);
    if(b.action==='mail.connect'){ownerFresh(p);return grant.begin(key)}
    if(b.action==='mail.disconnect'){await db.transaction(tx=>grant.disconnect(tx,p));matches.clear();return {}}
    if(b.action==='mail.check')return grant.check(p);
    const repairing=['mail.previewRepair','mail.repair'].includes(b.action);
    const link=b.action==='mail.link';
    const history=b.action==='mail.interactions';
    requireThat(repairing||link||history,400,'This workspace only reads Gmail.');
    const account=await db.transaction(grant.sender);
    requireThat(account&&account.subject===p.subject,412,'Connect Gmail first.');
    const client=mailbox(grant,account.version,fetcher);
    if(history)return readInteractions(p,account,client,b);
    if(repairing)return repairLink(db,p,b,async tx=>(await grant.sender(tx))?.version===account.version,client);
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
        matches.remember(id,account.version,result);
        return {id};
      });
    }
  }
  return {handle,status,tick,match:matches.apply,finish:async(...a)=>{await grant.finish(...a);run()},
    start(){run(true);timer=setInterval(run,25000);timer.unref()},close(){clearInterval(timer)}};
}
