// Owner-only, derived Gmail index. No mailbox-wide search, message bodies,
// attachments, draft mutations, client writes or Gmail data in the activity log.
import {rows} from './database.mjs';
import {hash,requireThat} from './rules.mjs';
import {mailLink,threadKey,torontoDate} from './outreach-model.mjs';
import {classifyMail,idOK,matchable,metadata,searchFields,team} from './interactions.mjs';

const windowMs=30*86400000,interval=180000,limit=5000;
const clean=value=>String(value||'').trim().toLowerCase();
const key=(target,email)=>hash([target.client,target.lead,email].join('|'));

// An explicit relationship and its client can represent one person. Two
// unrelated profiles sharing an address must never merge by name or domain.
export function mailDirectory(clients,leads){
  const directory=new Map(),ambiguous=new Set();
  const add=(email,target)=>{
    email=clean(email);
    if(!matchable(email)||ambiguous.has(email))return;
    const existing=directory.get(email);
    if(existing){
      if(!existing.lead&&target.lead&&existing.client===target.client)target={...target,client:existing.client};
      else{directory.delete(email);ambiguous.add(email);return}
    }
    directory.set(email,{...target,key:key(target,email)});
  };
  for(const c of clients)add(c.email,{client:c.id});
  for(const r of leads){
    const same=directory.get(clean(r.email));
    add(r.email,{lead:r.id,client:r.client&&same?.client===r.client?r.client:undefined});
  }
  return {directory,ambiguous};
}

async function savedDirectory(tx){
  const clients=await rows(tx,"SELECT id,body->>'email' AS email FROM contacts WHERE body->>'kind'='client'");
  const contacts=await rows(tx,"SELECT id,body->>'email' AS email,body->>'client' AS client FROM bd_relationships");
  return mailDirectory(clients,contacts).directory;
}

// Bound both the number of search operators and the encoded query length.
// A small directory in staging can fit one query, a large contact list cannot.
function filters(directory){
  const batches=[];
  let batch=[];
  for(const email of [...directory.keys()].sort()){
    const filter=`from:"${email}" to:"${email}" cc:"${email}"`;
    if(batch.length&&(batch.length>=5||encodeURIComponent([...batch,filter].join(' ')).length>720)){
      batches.push(batch);
      batch=[];
    }
    batch.push(filter);
  }
  if(batch.length)batches.push(batch);
  return batches;
}

// Reconcile cheap ID-only pages. An invalid or oversized multi-address
// search can be split safely. Never widen it to a mailbox-wide query.
async function matchingIds(get,directory,since){
  const ids=new Set();
  const batches=filters(directory);
  while(batches.length){
    const batch=batches.pop();
    const q='after:'+Math.floor(since/1000)+' -in:drafts -in:spam -in:trash {'+batch.join(' ')+'}';
    const params=new URLSearchParams({q,maxResults:'500',fields:searchFields});
    const seen=new Set();
    for(;;){
      let page;
      try{page=await get('messages?'+params)}
      catch(error){
        if(batch.length<2||![400,414].includes(error.gmailStatus))throw error;
        const pivot=Math.ceil(batch.length/2);
        batches.push(batch.slice(0,pivot),batch.slice(pivot));
        break;
      }
      for(const m of page.messages||[])if(idOK(m.id))ids.add(m.id);
      requireThat(ids.size<=limit,503);
      if(!page.nextPageToken)break;
      requireThat(!seen.has(page.nextPageToken)&&seen.size<20,503);
      seen.add(page.nextPageToken);
      params.set('pageToken',page.nextPageToken);
    }
  }
  return ids;
}

function matchMessage(m,directory){
  const row=classifyMail(m);
  if(!row)return [];
  const {sent,from,to,cc,ts,subject,response}=row;
  const direct=sent?to.filter(s=>!team.test(s)):to.filter(s=>team.test(s));
  const targets=sent?[...new Set([...to,...cc])]:[from];
  const events=[];
  for(const email of targets){
    const target=directory.get(email);
    if(!target)continue;
    // A copied recipient belongs in history, but a CC is not a request
    // to respond. A group send must not produce individual sales nudges.
    const actionable=sent?direct.length===1&&direct[0]===email:direct.length>0;
    events.push({key:target.key,thread:m.threadId,id:m.id,readerId:row.readerId,sent,ts,subject,response,actionable});
  }
  return events;
}

function summarizeEvents(events){
  const threads=new Map();
  const sorted=events.sort((a,b)=>a.ts-b.ts||a.id.localeCompare(b.id));
  for(const e of sorted){
    const id=e.threadKey='auto-'+hash(e.key+':'+e.thread).slice(0,32);
    e.day=torontoDate(e.ts);
    const t=threads.get(id)||{id,key:e.key,link:mailLink(e.thread),sends:0};
    const date=new Date(e.ts).toISOString();
    // A copy belongs on the timeline but cannot settle a direct question.
    if(!e.actionable&&t.direct){t.can_remind=false;continue}
    t.topic=e.subject;t.at=date;t.readerId=e.readerId;
    if(e.sent){t.sent_at=date;t.sends++}
    else t.reply_at=date;
    t.last_event=!e.actionable?'For information':e.sent?'Awaiting reply':'Reply received';
    t.direct=e.actionable;
    t.can_remind=e.sent&&e.actionable&&!e.response&&t.sends===1&&!t.reply_at;
    t.signal=hash(e.id+':'+e.ts);
    threads.set(id,t);
  }
  return [...threads.values()].sort((a,b)=>b.at.localeCompare(a.at));
}

export function automaticMail(db,grant){
  let version='',scope='',cache=new Map(),snapshot,attempt=0,failures=0;
  // Manually tracked threads can predate the 30-day index. Reuse their
  // existing metadata check, scoped to the grant and exact message signal.
  const tracked=new Map();
  function remember(id,version,{signal,readerId}){
    if(readerId)tracked.set(id,{version,signal,readerId});
    else tracked.delete(id);
  }
  function clear(next=''){
    version=next;cache=new Map();snapshot=undefined;attempt=failures=0;
    for(const [id,ref] of tracked)if(!next||ref.version!==next)tracked.delete(id);
  }
  async function scan(account,get,now=Date.now()){
    if(account.version!==version)clear(account.version);
    if(now<attempt)return;
    attempt=now+interval;
    let phase='directory';
    try{
      const directory=await db.transaction(savedDirectory);
      const nextScope=hash([...directory.values()].map(r=>r.key).sort().join(','));
      if(scope!==nextScope){cache.clear();scope=nextScope}
      phase='search';
      const ids=await matchingIds(get,directory,now-windowMs);
      for(const id of cache.keys())if(!ids.has(id))cache.delete(id);
      const pending=[...ids].filter(id=>!cache.has(id));
      // Yield to manual thread checks during a large initial import. Never
      // publish a partial mailbox as a completed scan.
      phase='headers';
      const batch=Math.min(90,pending.length);
      for(let i=0;i<batch;i+=3){
        if(version!==account.version)return;
        await Promise.all(pending.slice(i,i+3).map(async id=>{
          let m;
          try{m=await get('messages/'+id+metadata)}
          catch(error){
            // A message can disappear between the search and the header read.
            if(error.gmailStatus===404)return;
            throw error;
          }
          requireThat(m.id===id,502);
          if(account.version===version)cache.set(id,matchMessage(m,directory));
        }));
      }
      if(pending.length>batch){attempt=now+20000;return}
      phase='publish';
      const current=await db.transaction(grant.sender);
      if(version!==account.version||current?.version!==version||current.subject!==account.subject)return;
      const events=[...cache.values()].flat().filter(e=>e.ts>=now-windowMs&&e.ts<=now+60000);
      const threads=summarizeEvents(events);
      snapshot={events:events.filter(e=>e.ts>=now-7*86400000),threads,checked:now};
      failures=0;
    }catch(error){
      if(version!==account.version)return;
      failures=Math.min(failures+1,5);
      attempt=now+Math.min(900000,30000*2**(failures-1));
      const status=Number.isInteger(error.gmailStatus)?'Gmail '+error.gmailStatus:
        Number.isInteger(error.status)?'Hub '+error.status:'internal';
      // Keep diagnostics independent of the search terms and response content.
      const frame=error.stack?.match(/(?:gmail-matches|business-mail|mail-authorization)\.mjs:\d+:\d+/)?.[0]||'';
      const type=error instanceof SyntaxError?'JSON':error instanceof TypeError?'type':'';
      console.warn('Automatic Gmail matching deferred.',phase,status,type,frame);
    }
  }
  async function apply(tx,p,data){
    const box=data.inbox;
    if(!box?.connected||!box.renewed||box.problem||!grant.sender)return;
    const account=await grant.sender(tx);
    if(account?.subject!==p.subject||!account)return;
    for(const row of box.rows){
      const ref=tracked.get(row.id);
      if(ref&&ref.version===account.version&&ref.signal===row.signal&&!row.issue&&!row.held)row.readerId=ref.readerId;
    }
    if(account.version!==version||!snapshot){
      box.matching={state:failures?'paused':'checking'};
      return;
    }
    const {directory,ambiguous}=mailDirectory(data.clients,data.leads);
    const targets=new Map([...directory.values()].map(t=>[t.key,t]));
    const people=new Map([...data.clients,...data.leads].map(r=>[r.id,r]));
    const explicit=new Map(data.leads.filter(threadKey).map(r=>[threadKey(r),r]));
    const existing=new Map(box.rows.map(r=>[r.link,r]));
    const unassigned=new Map();
    for(const {key,link} of snapshot.threads){
      if(existing.has(link)&&targets.has(key))unassigned.set(link,(unassigned.get(link)||0)+1);
    }
    const paused=!!failures||Date.now()-snapshot.checked>10*60000;
    const matched=new Set(),added=[],visible=new Map();
    for(const {key,sends,...item} of snapshot.threads){
      const target=targets.get(key);
      if(!target)continue;
      const manual=existing.get(item.link);
      const assigned=manual&&explicit.get(manual.id);
      if(assigned?assigned.id!==target.lead:unassigned.get(item.link)>1)continue;
      if(manual&&(manual.held||manual.issue))continue;
      matched.add(key);
      visible.set(item.id,manual?.id||item.id);
      if(assigned){
        // Preserve the original task ID and decisions on manually tracked mail.
        // A sent draft can be discovered before its six-hour legacy check.
        if(!paused&&item.direct&&Date.parse(item.at)>Math.max(Date.parse(manual.sent_at)||0,Date.parse(manual.reply_at)||0)){
          const {id,link,...update}=item;
          Object.assign(manual,update);
        }
        if(item.signal===manual.signal)manual.readerId=item.readerId;
        manual.topic=item.topic;
        continue;
      }
      const title=people.get(target.lead||target.client)?.name||'Client';
      const update={...item,auto:true,lead:target.lead,client:target.client,title,paused};
      if(manual)Object.assign(manual,update,{id:manual.id});
      else added.push(update);
    }
    box.rows.push(...added);
    const days={},seen=new Set();
    for(const event of snapshot.events){
      if(!targets.has(event.key)||seen.has(event.id))continue;
      const thread=visible.get(event.threadKey);
      if(!thread)continue;
      seen.add(event.id);
      const counts=days[event.day]??={in:0,out:0,latest:[]};
      counts.latest.unshift({thread,at:event.ts,sent:event.sent,readerId:event.readerId,subject:event.subject});
      counts.latest.length=Math.min(counts.latest.length,3);
      counts[event.sent?'out':'in']++;
    }
    box.matching={state:paused?'paused':'ready',checked:new Date(snapshot.checked).toISOString(),
      profiles:matched.size,shared:ambiguous.size,days};
  }
  return {apply,scan,clear,remember};
}
