import {randomUUID} from 'node:crypto';
import {ownerEmail} from '../access-data.mjs';
import {one,rows} from './database.mjs';
import {hash,requireThat} from './rules.mjs';
import {header,address,mailboxAddress} from './mail-headers.mjs';
import {messageId} from './mail-message.mjs';
import {mailLink} from './outreach-model.mjs';

const normalize=s=>String(s||'').trim().toLowerCase();
export const team=/^(info|dp|ms)@terranode\.ca$/;
export const idOK=id=>typeof id==='string'&&/^[a-f0-9]{12,32}$/.test(id);
const pageSize=12;

// Look up the saved primary address. No inbox search string, phone, name
// match, arbitrary recipient or Google page token comes from the browser.
async function identity(tx,p,{kind,id}){
  requireThat(p?.audience==='owner'&&p.email===ownerEmail,403);
  requireThat(['client','contact'].includes(kind)&&typeof id==='string'&&/^[\w-]{1,80}$/.test(id),400);
  const entry=await one(tx,kind==='client'?
    "SELECT body->>'email' AS email,id AS client FROM contacts WHERE id=$1 AND body->>'kind'='client'":
    "SELECT body->>'email' AS email,body->>'client' AS client,body->>'inquiry' AS inquiry FROM bd_relationships WHERE id=$1",[id]);
  requireThat(entry,404,'Profile unavailable.');
  return {...entry,email:normalize(entry.email)};
}

// Use explicit links for Hub activity. A shared mailbox is not a project assignment.
export async function profileEvents(tx,p,input){
  const {client,inquiry}=await identity(tx,p,input);
  const log=await rows(tx,`SELECT a.recorded_at AS at,a.action,a.details->>'activity' AS activity,
    a.details->>'note' AS note,a.details->'plan'->>'title' AS plan
    FROM bd_activity a JOIN bd_relationships r ON a.resource=r.id
    WHERE a.action IN ('log','plan','clearPlan') AND
      (${input.kind==='contact'?'r.id=$1':"r.body->>'client'=$1"})
    ORDER BY a.recorded_at DESC,a.revision DESC LIMIT 50`,[input.id]);
  const entries=log.map(r=>({at:r.at,source:'Team',title:r.activity||(r.action==='plan'?'Follow-up planned':'Reminder cancelled'),detail:r.note||r.plan||''}));
  if(client||inquiry){
    const requests=await rows(tx,`SELECT r.id,r.project,r.created_at AS at,r.kind,p.body->>'name' AS job,r.fields->>'space' AS space
      FROM website_requests r LEFT JOIN projects p ON p.id=r.project AND p.client_id=r.profile
      WHERE (r.profile=$1 OR (r.id=$2 AND r.project IS NULL AND ($1 IS NULL OR r.profile IS NULL))) AND r.kind<>'vendor'
      AND (r.project IS NULL OR p.id IS NOT NULL)
      ORDER BY r.created_at DESC LIMIT 60`,[client||null,inquiry||null]);
    const index=new Map(requests.map(r=>[r.id,r]));
    const href=r=>'/admin/enquiries?request='+encodeURIComponent(r.id);
    for(const r of requests)if(!r.project)entries.push({at:r.at,source:'Inquiry',title:r.kind==='change'?'Change request':'Website inquiry',detail:r.space,href:href(r)});
    if(requests.length){
      const chats=await rows(tx,`SELECT request,author,created_at AS at FROM website_messages
        WHERE request=ANY($1::text[]) ORDER BY created_at DESC,id DESC LIMIT 60`,[[...index.keys()]]);
      for(const m of chats){
        const r=index.get(m.request);
        entries.push({at:m.at,source:r.project?'Project chat':'Inquiry',direction:m.author==='owner'?'out':'in',
          title:r.job||r.space||'Website inquiry',href:href(r)});
      }
    }
  }
  return {entries};
}

// Ask for the count too so a zero-match page still has a scalar field.
export const searchFields='messages(id),nextPageToken,resultSizeEstimate';
export const metadata='?format=metadata&fields=id,threadId,internalDate,labelIds,payload(headers)'+
  ['From','To','Cc','Subject','Auto-Submitted','Precedence','List-Id','In-Reply-To','Message-ID'].map(name=>'&metadataHeaders='+name).join('');
const participants=value=>(value.match(/(?:"[^"]*"|[^",])+/g)||[]).map(part=>normalize(address(part))).filter(Boolean);
export const matchable=email=>mailboxAddress(email)&&/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(email)&&!email.endsWith('@terranode.ca');
// Ignore the Hub's own delivery notices. Keep actual replies on those
// threads, even when the client leaves the original subject unchanged.
const notice=/^Terranode \| (?:An update from Terranode|(?:Client|Vendor) portal invitation(?: - replacement)?|New (?:message on a )?website inquiry|Email test|Your private quote)(?: \(staging\))?$/i;
const privateCode=/\b(?:verification|sign[ -]in|one[ -]time|invitation|setup|login|viewing) code\b/i;
export const systemMessage=(subject,sent)=>privateCode.test(subject)||sent&&notice.test(subject);
export function classifyMail(m){
  const labels=m.labelIds||[],ts=Number(m.internalDate);
  if(!Number.isSafeInteger(ts)||ts<=0||ts>8640000000000000||!idOK(m.threadId)||
    labels.some(k=>['DRAFT','SPAM','TRASH'].includes(k)))return;
  const from=normalize(address(header(m,'from')));
  const sent=labels.includes('SENT');
  if(!from||team.test(from)!==sent||header(m,'list-id'))return;
  if(!/^(no)?$/i.test(header(m,'auto-submitted'))||/bulk|list|junk/i.test(header(m,'precedence'))||
     /^(?:mailer-daemon|postmaster|no-?reply)@/.test(from))return;
  const subject=header(m,'subject').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
  if(systemMessage(subject,sent))return;
  const to=participants(header(m,'to')),cc=participants(header(m,'cc'));
  return {sent,from,to,cc,ts,readerId:messageId(m),subject:subject.slice(0,160),
    response:!!header(m,'in-reply-to')||/^(re|aw|sv)\s*:/i.test(subject)};
}
function mailEvent(m,email){
  const row=classifyMail(m);
  if(!row||(row.sent?![...row.to,...row.cc].includes(email):row.from!==email))return;
  const {ts,subject,sent}=row;
  return {id:m.id,at:new Date(ts).toISOString(),source:'Gmail',direction:sent?'out':'in',
    title:subject.slice(0,220)||'No subject',href:mailLink(m.threadId),readerId:row.readerId};
}

export async function messagePage(request,email,token){
  requireThat(matchable(email),400);
  const q=`{from:"${email}" to:"${email}" cc:"${email}"} -in:drafts -in:spam -in:trash`+
    ' -subject:"Your Node login code" -subject:"Your verification code" -subject:"Your viewing code"';
  const params=new URLSearchParams({q,maxResults:String(pageSize),fields:searchFields});
  if(token)params.set('pageToken',token);
  const page=await request('messages?'+params);
  const ids=[...new Set((page.messages||[]).map(r=>r.id).filter(idOK))].slice(0,pageSize);
  const entries=[];
  for(let i=0;i<ids.length;i+=3){
    await Promise.all(ids.slice(i,i+3).map(async id=>{
      const m=await request('messages/'+id+metadata);
      requireThat(m.id===id,502);
      const event=mailEvent(m,email);
      if(event)entries.push(event);
    }));
  }
  return {entries:entries.sort((a,b)=>b.at.localeCompare(a.at)),next:page.nextPageToken};
}

// Small, in-memory cache. Cursor handles are valid only for the same account,
// record and current address. Coalesce double taps and discard failed reads.
export function interactionReader(db,grant){
  const pages=new Map(),cursors=new Map();
  function trim(map){
    for(const [key,row] of map)if(row.until<=Date.now())map.delete(key);
    while(map.size>=100)map.delete(map.keys().next().value);
  }
  return async(p,account,client,b)=>{
    const lookup=tx=>identity(tx,p,b);
    const {email}=await db.transaction(lookup);
    requireThat(!('email' in b||'query' in b||'pageToken' in b),400);
    if(!matchable(email))return {entries:[],unavailable:true};
    const scope=hash(JSON.stringify([account.version,p.subject,b.kind,b.id,email]));
    trim(pages);trim(cursors);
    const cursor=b.cursor&&cursors.get(b.cursor);
    requireThat(!b.cursor||cursor?.scope===scope,409,'History expired. Refresh to see the latest emails.');
    const key=scope+':'+(cursor?.token||'');
    if(b.refresh===true&&!cursor&&Date.now()-pages.get(key)?.at>=30000)pages.delete(key);
    if(!pages.has(key)){
      const at=Date.now(),until=at+300000;
      const pending=client.page(email,cursor?.token).then(({entries,next})=>{
        const more=next?randomUUID():'';
        if(more)cursors.set(more,{scope,token:next,until:until+600000});
        return {entries,more,checked:new Date(at).toISOString()};
      }).catch(err=>{pages.delete(key);throw err});
      pages.set(key,{pending,at,until});
    }
    const result=await pages.get(key).pending;
    await db.transaction(async tx=>{
      const current=await grant.sender(tx);
      requireThat(current?.version===account.version&&current.subject===p.subject&&(await lookup(tx)).email===email,
        409,'The profile or connection changed. Refresh to continue.');
    });
    return result;
  };
}
