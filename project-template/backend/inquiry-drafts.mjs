import {one,audit} from './database.mjs';
import {actor,hash,requireThat} from './rules.mjs';
import {mailboxAddress,messageRef} from './draft-mime.mjs';
import {mailLink} from './outreach-model.mjs';

export const header=(m,key)=>m.payload?.headers?.find(h=>h.name.toLowerCase()===key)?.value||'';
export const address=value=>{
  const clean=value.trim();
  const email=clean.match(/^[^<>@]*<([^<>]+)>$/)?.[1]||clean;
  return mailboxAddress(email)?email:'';
};
const validId=id=>typeof id==='string'&&/^[a-f0-9]{12,32}$/.test(id);
const metadata='?format=metadata&metadataHeaders=From&metadataHeaders=Reply-To&metadataHeaders=Subject&metadataHeaders=Message-ID&metadataHeaders=References&fields=id,threadId,internalDate,labelIds,payload(headers)';

// Only a deliberate inbox search reads unlinked metadata. No bodies, background
// inbox scan, recipient lists or inferred new relationships.
export function inquiries(request){
  async function lookup(id){
    requireThat(validId(id),400);
    const m=await request('messages/'+id+metadata);
    const labels=m.labelIds||[];
    const sender=address(header(m,'from'));
    const to=address(header(m,'reply-to')||header(m,'from'));
    const subject=header(m,'subject').trim(),messageId=header(m,'message-id').trim();
    if(m.id!==id||!validId(m.threadId)||!labels.includes('INBOX')||
      ['DRAFT','SENT','SPAM','TRASH'].some(l=>labels.includes(l))||!to||!sender||
      !messageRef(messageId)||!subject||subject.length>235||/[\u0000-\u001f]/.test(subject))return null;
    return {id,sender,to,subject:/^re:/i.test(subject)?subject:'Re: '+subject,
      thread:m.threadId,messageId,refs:header(m,'references'),date:Number(m.internalDate)};
  }
  async function search(query){
    requireThat(typeof query==='string'&&query.length<=120,400);
    const q=query.trim().replace(/[^\p{L}\p{N}@_ .+-]/gu,' ').trim();
    requireThat(!query.trim()||q,400,'Search by name, email or subject.');
    const items=await request('messages?'+new URLSearchParams({labelIds:'INBOX',maxResults:'8',
      q:'-from:me '+q,fields:'messages(id)'}));
    const rows=[];
    for(const item of items.messages||[]){
      const r=await lookup(item.id);
      if(r)rows.push({id:r.id,to:r.to,sender:r.sender,subject:r.subject,date:r.date,link:mailLink(r.thread)});
    }
    return {rows};
  }
  async function reply(id){
    const r=await lookup(id);
    requireThat(r,409,'The original inquiry changed. Reopen it in Gmail.');
    return r;
  }
  return {search,reply};
}

const uuid=value=>typeof value==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
export async function checkContact(tx,recipient){
  const key=hash('outreach:'+recipient.toLowerCase());
  requireThat(!await one(tx,`SELECT 1 FROM bd_suppressions WHERE address_key=$1
    UNION ALL SELECT 1 FROM bd_relationships WHERE lower(body->>'email')=lower($2)
      AND (body->>'stage'='Hold' OR coalesce(body->>'suppression','')<>'' OR body->>'preference'='Phone')
    UNION ALL SELECT 1 FROM website_requests WHERE project IS NULL AND kind='enquiry'
      AND lower(email)=lower($2) AND fields->>'reply'='Phone'`,[key,recipient]),
    409,'Contact paused. Review the hold or phone preference before preparing a message.');
}
export async function compose(db,p,account,client,form){
  const id=form.request;
  requireThat(uuid(id)&&mailboxAddress(form.to)&&typeof form.subject==='string'&&form.confirm===true,
    400,'Review the recipient and subject.');
  const reply=form.reply?await client.reply(form.reply):null;
  // Reserve the request before Gmail is allowed to write. A lost response can
  // never cause an automatic retry or a second draft.
  const saved=await client.compose(form,reply,async()=>{
    await db.transaction(async tx=>{
      requireThat(await one(tx,'SELECT 1 FROM business_grant WHERE version=$1 FOR SHARE',[account.version]),409,'Check Gmail access.');
      await checkContact(tx,form.to);
      const reserved=await one(tx,'INSERT INTO bd_compositions(id) VALUES($1) ON CONFLICT DO NOTHING RETURNING id',[id]);
      requireThat(reserved,409,'This draft was already requested. Check Gmail before creating another.');
    });
  });
  await db.transaction(async tx=>{
    await tx.query('UPDATE bd_compositions SET draft=$2,thread=$3,version=$4,subject=$5,busy=false WHERE id=$1',
      [id,saved.draft,saved.thread,saved.version,form.subject]);
    await audit(tx,actor(p),'business.compose',id,0);
  });
  return {link:mailLink(saved.thread)};
}
