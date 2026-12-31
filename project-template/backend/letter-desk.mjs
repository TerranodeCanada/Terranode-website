import {hkdfSync,createHmac} from 'node:crypto';
import {CompactEncrypt,compactDecrypt} from 'jose';
import {one,rows,audit} from './database.mjs';
import {requireThat,ownerFresh,actor,hash,Problem} from './rules.mjs';
import {mailboxAddress} from './draft-mime.mjs';
import {identities,letterMime,ready} from './letter.mjs';
import {checkContact} from './inquiry-drafts.mjs';
import {checkLinkedContact} from './mail-contacts.mjs';
import {attachments} from './outreach-files.mjs';
import {deliverLetter} from './gmail-drafts.mjs';

const conflict='This draft changed in another window. Your edits are still here. Reopen the latest version before saving.';
const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);
const fileList=files=>files.map(({name,bytes},index)=>({name,index,size:bytes.length,source:'stored'}));
const decode=files=>files.map(f=>({...f,bytes:Buffer.from(f.bytes,'base64')}));
const encode=files=>files.map(f=>({...f,bytes:f.bytes.toString('base64')}));
const identity=email=>identities.find(x=>x.email===email);
const auditEvent=(tx,p,event,id)=>audit(tx,actor(p),'business.letter.'+event,id,0);

// Seal the small list projection separately so opening Drafts never loads
// every attachment. Keys are bound to this environment, record and version.
function vault(key,origin){
  requireThat(typeof key==='string'&&key.length>=32,412,'Set up the private workspace storage key before saving drafts.');
  const derive=(id,version,part)=>Buffer.from(hkdfSync('sha256',key,id,JSON.stringify(['letter-v1',origin,version,part]),32));
  const seal=(id,version,part,value)=>new CompactEncrypt(Buffer.from(JSON.stringify(value)))
    .setProtectedHeader({alg:'dir',enc:'A256GCM'}).encrypt(derive(id,version,part));
  async function unseal(row,part){
    try{
      const {plaintext}=await compactDecrypt(row[part],derive(row.id,row.version,part),
        {keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM']});
      return JSON.parse(Buffer.from(plaintext).toString('utf8'));
    }catch{throw new Problem(409,'This draft cannot be opened with the current storage key.')}
  }
  const receipt=(row,subject,mode,expires)=>createHmac('sha256',derive(row.id,row.version,'review'))
    .update(JSON.stringify([subject,mode,expires,hash(row.contents)])).digest('hex');
  return {seal,unseal,receipt};
}
function clean(input){
  const {from,to='',subject='',text='',signature}=input;
  requireThat(identity(from)&&(['none',...identities.map(s=>s.key)].includes(signature)),400,'Choose a Terranode sender and signature.');
  requireThat(typeof to==='string'&&(!to||mailboxAddress(to)),400,'Check the recipient address.');
  requireThat(typeof subject==='string'&&subject.length<=240&&!/[\x00-\x1f\x7f]/.test(subject),400,'Check the subject.');
  requireThat(typeof text==='string'&&Buffer.byteLength(text)<=60000&&!text.includes('\0'),400,'Use a message up to 60 KB.');
  return {from,to,subject:subject.trim(),text,signature};
}
export const deliveryEnabled=(env,origin)=>origin==='https://portal.terranode.ca'&&
  env?.OPERATIONS_MODE==='admin-production'&&env.BUSINESS_DRAFT_DELIVERY==='enabled';

export async function letterDesk({db,env,origin,grant,remote,fetcher=fetch,resources},p,b){
  requireThat(p.audience==='owner'&&p.email===identities[0].email,403);
  const production=env?.OPERATIONS_MODE==='admin-production';
  const mode=!production?'practice':deliveryEnabled(env,origin)?'deliver':'review';
  if(b.action==='mail.draftGmail')return (await remote()).api.list(b);
  const {seal,unseal,receipt}=vault(env?.DRIVE_ENCRYPTION_KEY,origin);
  const get=async id=>{
    requireThat(uuid(id),400);
    const row=await db.transaction(tx=>one(tx,'SELECT * FROM bd_letters WHERE id=$1',[id]));
    requireThat(row,404,'This draft is no longer available.');
    requireThat(row.status==='draft',409,'Check Gmail Sent. This message has already been submitted.');
    return row;
  };
  const unpack=async row=>{
    const {files,...letter}=await unseal(row,'contents');
    const decoded=decode(files);
    return {letter:{...letter,id:row.id,version:row.version,files:fileList(decoded)},files:decoded};
  };
  if(b.action==='mail.draftList'){
    const list=await db.transaction(tx=>rows(tx,`SELECT id,version,updated_at,envelope,status FROM bd_letters
      WHERE status<>'sent' ORDER BY updated_at DESC`));
    return {mode,rows:await Promise.all(list.map(async row=>({id:row.id,version:row.version,updated:row.updated_at,
      status:row.status,...await unseal(row,'envelope')})))};
  }
  if(b.action==='mail.draftOpen')return (await unpack(await get(b.id))).letter;
  if(b.action==='mail.draftImport'){
    let ref=b.source;
    if(b.link){
      requireThat(typeof b.link==='string'&&b.link.length<=80,400);
      const t=await db.transaction(tx=>one(tx,'SELECT original,thread,last_event,held,issue,busy FROM business_threads WHERE id=$1',[b.link]));
      requireThat(t?.original&&!t.issue&&!t.held&&!t.busy&&t.last_event==='Draft only',409,'Check the linked conversation in Gmail.');
      ref=await (await remote()).api.find(t.original);
      requireThat(ref.thread===t.thread,409,'The draft moved. Check the link in Gmail.');
    }
    const prior=await db.transaction(tx=>one(tx,'SELECT id FROM bd_letters WHERE source_key=$1',[hash(String(ref?.id))]));
    if(prior)return (await unpack(await get(prior.id))).letter;
    return (await (await remote()).api.source(ref,true)).letter;
  }
  const {id,version}=b;
  requireThat(uuid(id)&&Number.isSafeInteger(version)&&version>=0,400);
  if(b.action==='mail.draftRemove'){
    requireThat(b.confirm===true&&version,400);
    await db.transaction(async tx=>{
      requireThat(await one(tx,"DELETE FROM bd_letters WHERE id=$1 AND version=$2 AND status='draft' RETURNING id",[id,version]),409,conflict);
      await auditEvent(tx,p,'discard',id);
    });
    return {};
  }
  if(b.action==='mail.draftSave'){
    const letter=clean(b);
    let existing;
    if(version){
      const row=await get(id);
      requireThat(row.version===version,409,conflict);
      const previous=await unpack(row);
      letter.source=previous.letter.source;
      letter.footer=previous.letter.footer;
      existing=async item=>{
        const f=previous.files[item.index];
        requireThat(Number.isInteger(item.index)&&f&&item.name===f.name,409,'Reopen your attachments.');
        return f;
      };
    }else if(b.source){
      const original=await (await remote()).api.source(b.source,true);
      letter.source=original.letter.source;
      letter.footer=original.letter.footer;
      existing=original.existing;
    }
    const files=await attachments(b.files,{...resources,existing});
    requireThat(letter.subject||letter.text.trim()||letter.to||files.length,400,'Enter a subject, message or recipient.');
    const linked=letter.source&&await db.transaction(tx=>one(tx,'SELECT id FROM business_threads WHERE thread=$1',[letter.source.thread]));
    const envelope=await seal(id,version+1,'envelope',{link:linked?.id,subject:letter.subject,to:letter.to,from:letter.from,count:files.length,imported:!!letter.source});
    const contents=await seal(id,version+1,'contents',{...letter,files:encode(files)});
    await db.transaction(async tx=>{
      const result=version?await one(tx,`UPDATE bd_letters SET envelope=$2,contents=$3,version=version+1,updated_at=now()
        WHERE id=$1 AND version=$4 AND status='draft' RETURNING id`,[id,envelope,contents,version]):
        await one(tx,`INSERT INTO bd_letters (id,envelope,contents,version,source_key)
          VALUES($1,$2,$3,1,$4) ON CONFLICT DO NOTHING RETURNING id`,[id,envelope,contents,letter.source?hash(letter.source.id):null]);
      requireThat(result,409,conflict);
      await auditEvent(tx,p,'save',id);
    });
    return {...letter,id,version:version+1,files:fileList(files)};
  }
  const review=b.action==='mail.draftReview',simulate=b.action==='mail.draftSimulate';
  requireThat(review||simulate&&mode==='practice'||b.action==='mail.draftDeliver'&&mode==='deliver',403,'Live delivery is disabled.');
  const row=await get(id);
  requireThat(row.version===version,409,conflict);
  const {letter,files}=await unpack(row);
  ready(letter);
  const eligible=async tx=>{
    await checkContact(tx,letter.to);
    if(letter.source?.thread){
      const t=await one(tx,'SELECT id,held,issue,busy,last_event FROM business_threads WHERE thread=$1',[letter.source.thread]);
      requireThat(!t||(!t.held&&!t.issue&&!t.busy&&t.last_event==='Draft only'),409,'Check the linked Gmail conversation before sending.');
      if(t)await checkLinkedContact(tx,t.id);
    }
  };
  await db.transaction(eligible);
  let account;
  if(mode==='deliver'){
    const gmail=await remote();
    account=gmail.account;
    requireThat((await gmail.api.senders()).includes(letter.from),409,'Confirm this From address in Gmail settings.');
    if(letter.source)await gmail.api.source(letter.source);
  }
  const token=time=>receipt(row,[p.subject,account?.version],mode,time);
  if(review){
    const expires=Date.now()+5*60000;
    return {mode,expires,proof:token(expires),letter};
  }
  requireThat(b.confirm===true&&Number.isSafeInteger(b.expires)&&b.expires>Date.now()&&b.proof===token(b.expires),
    409,'Review the current draft before confirming.');
  const raw=letterMime(letter,files);
  if(simulate)return {simulated:true};
  ownerFresh(p);
  // Reserve this exact revision before contacting Gmail. A failure or timeout
  // remains locked for reconciliation, never automatically re-sent.
  await db.transaction(async tx=>{
    await eligible(tx);
    requireThat((await grant.sender(tx))?.version===account.version,409,'Reconnect Gmail.');
    requireThat(await one(tx,"UPDATE bd_letters SET status='sending' WHERE id=$1 AND version=$2 AND status='draft' RETURNING id",[id,version]),409,conflict);
    await auditEvent(tx,p,'submit',id);
  });
  const sent=await deliverLetter(grant,account,fetcher,raw);
  await db.transaction(async tx=>{
    await tx.query("UPDATE bd_letters SET status='sent',contents='',envelope='',updated_at=now() WHERE id=$1",[id]);
    await tx.query(`INSERT INTO business_threads (id,title,thread,subject,sent_at,last_event)
      VALUES($1,$2,$3,$4,now(),'Awaiting reply') ON CONFLICT(thread) DO NOTHING`,[id,letter.to,sent.threadId,letter.subject]);
    await auditEvent(tx,p,'sent',id);
  });
  return {sent:true};
}
