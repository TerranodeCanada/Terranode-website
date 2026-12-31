import {randomUUID} from 'node:crypto';
import {actor,hash,requireThat,ownerFresh} from './rules.mjs';
import {one,audit} from './database.mjs';
import {address,header,checkContact} from './inquiry-drafts.mjs';
import {threadKey,contactBlocked} from './outreach-model.mjs';
import {logEvent} from './outreach.mjs';

export async function checkLinkedContact(tx,id){
  const contact=await one(tx,`SELECT body FROM bd_relationships
    WHERE body->'gmail'->>'link'=$1 OR body->>'conversationId'=$1`,[id]);
  if(!contact)return;
  requireThat(!contactBlocked(contact.body)&&contact.body.preference!=='Phone',409,'Contact paused. Review communication preferences.');
  if(contact.body.email)await checkContact(tx,contact.body.email);
}

// A Hub window owns one short reservation. No draft content is stored.
// Saving still checks the Gmail message version immediately before the write.
export async function reserveEditor(db,row,form){
  const editor=randomUUID();
  const lock=await db.transaction(tx=>one(tx,`INSERT INTO bd_editors(thread,token,expires_at)
    VALUES($1,$2,now()+interval '3 minutes') ON CONFLICT(thread) DO UPDATE
    SET token=excluded.token,expires_at=excluded.expires_at WHERE bd_editors.expires_at<=now() RETURNING thread`,[row.thread,hash(editor)]));
  requireThat(lock,409,'Another Hub window is editing this draft. Close it or try again in three minutes.');
  return {...form,editor};
}
export async function editorSession(tx,action,editor,thread=null){
  requireThat(typeof editor==='string'&&editor.length===36,409,'Reopen the draft before saving.');
  if(action==='mail.release'){
    await tx.query('DELETE FROM bd_editors WHERE token=$1',[hash(editor)]);
  }else{
    const lock=await one(tx,`UPDATE bd_editors SET expires_at=now()+interval '3 minutes'
      WHERE token=$1 AND expires_at>now() AND ($2::text IS NULL OR thread=$2) RETURNING thread`,[hash(editor),thread]);
    requireThat(lock,409,'This editing session expired. Copy your changes and reopen the draft.');
  }
  return {};
}

// Only the owner can deliberately check one replacement. Check the same
// recipient on every message. Do not fetch bodies or enumerate the mailbox.
export function matchRecipient(thread,recipient){
  const messages=thread.messages||[];
  const outbound=messages.filter(m=>m.labelIds?.some(l=>l==='SENT'||l==='DRAFT'));
  const valid=outbound.length&&messages.every(m=>{
    const key=m.labelIds?.some(l=>l==='SENT'||l==='DRAFT')?'to':'from';
    const headers=m.payload?.headers||[];
    return !m.labelIds?.some(l=>l==='TRASH'||l==='SPAM')&&
      headers.filter(h=>h.name.toLowerCase()===key).length===1&&
      !headers.some(h=>/^(cc|bcc|resent-)/i.test(h.name)&&h.value?.trim())&&
      address(header(m,key)).toLowerCase()===recipient.toLowerCase();
  });
  requireThat(valid,409,'Choose a direct conversation with this contact only.');
  return header(outbound[0],'subject').trim();
}
export async function repairLink(db,p,b,authorize,client){
  ownerFresh(p);
  requireThat(typeof b.id==='string'&&b.id.length<=80&&typeof b.thread==='string'&&b.thread.length<=512,400);
  const ref=b.thread.trim();
  const thread=/^(?:https:\/\/mail\.google\.com\/mail\/(?:u\/\d*\/)?(?:\?[^#]*)?#(?:all|inbox|sent|drafts)\/)?([a-f0-9]{12,32})$/.exec(ref)?.[1];
  requireThat(thread,400,'Paste the conversation link from the tracker or its Gmail thread ID.');
  const lookup=async(tx,lock=false)=>{
    const clause=lock?' FOR UPDATE':'';
    const state=await one(tx,'SELECT revision FROM bd_state WHERE id=1'+clause);
    requireThat(state.revision===b.revision,409,'Refresh the contact and check the link again.');
    const r=(await one(tx,'SELECT body FROM bd_relationships WHERE id=$1'+clause,[b.id]))?.body;
    requireThat(r?.email&&threadKey(r)&&!contactBlocked(r),409,'Check the contact and existing Gmail link.');
    await checkContact(tx,r.email);
    const id=threadKey(r);
    const old=await one(tx,'SELECT * FROM business_threads WHERE id=$1'+clause,[id]);
    requireThat(!old||((old.issue||!old.last_event)&&!old.busy&&!old.held&&!old.draft),409,'Review the existing conversation or private copy in Gmail first.');
    const original=(typeof b.original==='string'&&b.original.trim())||old?.original||null;
    requireThat(!await one(tx,`SELECT 1 FROM business_threads WHERE id<>$1 AND
      (thread=$2 OR original=$3 OR draft=$3) UNION ALL SELECT 1 FROM bd_editors
      WHERE thread IN ($2,$4) AND expires_at>now()`,[id,thread,original,old?.thread||'']),409,'This draft is open or already linked.');
    return {id,old:old?.thread,original,email:r.email,title:r.name,subject:r.gmail?.subject||''};
  };
  const contact=await db.transaction(tx=>lookup(tx));
  const {result,subject}=await client.replacement(thread,contact);
  const proof=hash(JSON.stringify([b.id,b.revision,thread,contact,subject,result]));
  if(b.action==='mail.previewRepair')return {proof,subject,event:result.event};
  requireThat(b.confirm===true&&proof===b.proof,409,'The conversation changed. Check the link again.');
  return db.transaction(async tx=>{
    const current=await lookup(tx,true);
    requireThat(await authorize(tx)&&JSON.stringify(current)===JSON.stringify(contact),409,'Check the current Gmail connection and link.');
    const {id,title,original}=contact;
    await tx.query(`INSERT INTO business_threads (id,title,thread,original,subject,checked,reply_at,held,last_event,sent_at,can_remind,signal)
      VALUES ($1,$2,$3,$4,$5,now(),$6,'',$7,$8,false,$9) ON CONFLICT(id) DO UPDATE SET
      thread=excluded.thread,original=excluded.original,checked=now(),reply_at=excluded.reply_at,held='',issue=NULL,
      failures=0,lease=NULL,last_event=excluded.last_event,sent_at=excluded.sent_at,can_remind=false,
      signal=excluded.signal,next_check=now()+interval '5 minutes'`,
      [id,title,thread,result.event==='Draft only'?original:null,subject,result.reply,result.event,result.sent,result.signal]);
    const revision=await logEvent(tx,actor(p),'repairLink',b.id,{event:result.event});
    await audit(tx,actor(p),'business.repair',b.id,revision);
    return {id:b.id};
  });
}
