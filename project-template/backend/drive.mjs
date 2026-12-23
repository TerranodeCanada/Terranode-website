import {randomUUID} from 'node:crypto';
import {ownerEmail} from '../access-data.mjs';
import {verifyGrant} from './owner-grant.mjs';
import {session} from './auth.mjs';
import {actor,now,Problem,requireThat} from './rules.mjs';
import {audit,loadWorkspace,one,rows} from './database.mjs';
import {roots,syncFiles} from './drive-files.mjs';

const again='Drive is paused. Connect again to file saved changes.';
const retry='Drive did not confirm the update. Your Hub records are saved. Check again to retry.';
const record=async(tx,p,action)=>audit(tx,actor(p),action,'drive',(await one(tx,'SELECT revision FROM workspace WHERE id=1')).revision);

// One owner, one active session grant. The durable work queue is the gap
// between the workspace revision and the last fully reconciled revision.
export function stagingDrive(db,auth){
  let connection;
  function disconnect(id){
    if(!connection||connection.id!==id)return;
    clearTimeout(connection.timer);
    clearTimeout(connection.wake);
    connection.abort.abort();
    connection=null;
  }
  async function verify(tx,id){
    const p=await session(tx,id,'owner',false);
    requireThat(await auth.accepts(tx,p),401,again);
    return p;
  }
  async function status(id,p){
    const c=connection?.id===id?connection:null;
    return db.transaction(async tx=>{
      const state=await one(tx,`SELECT w.revision AS current,s.revision,s.synced_at,
        (SELECT count(*)::int FROM drive_items WHERE content_hash IS NOT NULL) AS documents
        FROM workspace w JOIN drive_sync s USING(id) WHERE w.id=1`);
      const items=await rows(tx,'SELECT * FROM drive_items WHERE item_key=ANY($1::text[])',[roots.map(r=>r.key)]);
      return {email:ownerEmail,clientId:p.googleClient,connected:!!c,expires:c?.expires,
        fresh:p.authTime>=now()-600,pending:state.current!==state.revision,documents:state.documents,
        synced:state.synced_at,busy:!!(c?.running||c?.wake),problem:c?.problem,
        roots:roots.map(({name,key,destination})=>{
          const row=items.find(r=>r.item_key===key);
          return {name,destination,id:row?.fingerprint?row.file_id:null,state:row?.fingerprint};
        })};
    });
  }
  async function reconcile(c,full){
    const worker=randomUUID();
    // The short lease also protects writes while a Render deploy overlaps.
    const snapshot=await db.transaction(async tx=>{
      await verify(tx,c.id);
      const lease=await one(tx,`UPDATE drive_sync SET worker=$1,lease_until=now()+interval '1 minute'
        WHERE id=1 AND (worker IS NULL OR lease_until<now()) RETURNING id`,[worker]);
      if(lease)return loadWorkspace(tx,false);
    });
    if(!snapshot)return 'busy';
    const request=async(path,init={},upload=false)=>{
      requireThat(c===connection&&c.expires>now(),401,again);
      await db.transaction(async tx=>{
        await verify(tx,c.id);
        requireThat(await one(tx,`UPDATE drive_sync SET lease_until=now()+interval '1 minute'
          WHERE worker=$1 RETURNING id`,[worker]),409,retry);
      });
      const url='https://www.googleapis.com/'+(upload?'upload/':'')+'drive/v3/'+path;
      const r=await fetch(url,{...init,headers:{...init.headers,Authorization:'Bearer '+c.token},
        redirect:'error',signal:AbortSignal.any([c.abort.signal,AbortSignal.timeout(12000)])});
      if(!r.ok)throw new Problem(r.status,r.status===404?'A managed folder or file is missing. Restore it from Drive trash and check again.':
        r.status===403?'Drive declined access. Check the staging app permission and the private folders.':retry);
      return r.json();
    };
    let done=false;
    try{
      done=await syncFiles(db,snapshot,request,full);
      if(!done)return 'move';
    }finally{
      await db.transaction(tx=>tx.query(`UPDATE drive_sync SET worker=NULL,lease_until=NULL,
        revision=CASE WHEN $2 THEN $3 ELSE revision END,synced_at=CASE WHEN $2 THEN now() ELSE synced_at END
        WHERE worker=$1`,[worker,done,snapshot.revision]));
    }
  }
  function schedule(full=false,delay=450){
    const c=connection;
    if(!c)return;
    c.full||=full;
    c.queued=true;
    if(c.running||c.wake)return;
    c.wake=setTimeout(async()=>{
      c.wake=null;
      c.running=true;
      c.queued=false;
      const check=c.full;
      c.full=false;
      c.problem='';
      try{
        const result=await reconcile(c,check);
        c.attempt=0;
        if(result==='busy'){c.queued=true;c.full=check;delay=3000}
      }catch(err){
        if(c!==connection)return;
        if(err.status===401)return disconnect(c.id);
        c.problem=err instanceof Problem?err.message:retry;
        if((!err.status||err.status===429||err.status>=500)&&c.attempt<3){
          delay=3000*2**c.attempt++;
          c.queued=true;
          c.full=check;
        }
      }finally{
        c.running=false;
        if(c===connection&&c.queued)schedule(c.full,delay);
      }
    },delay);
    c.wake.unref();
  }
  async function handle(path,id,p,body){
    if(path==='/admin/drive/connect'){
      const ttl=await verifyGrant(p,body.accessToken,body.expiresIn);
      await db.transaction(async tx=>record(tx,await verify(tx,id),'drive.connect'));
      if(connection)disconnect(connection.id);
      const timer=setTimeout(()=>disconnect(id),ttl*1000);
      timer.unref();
      connection={id,token:body.accessToken,expires:now()+ttl,timer,abort:new AbortController(),attempt:0};
      schedule(true,0);
    }
    if(path==='/admin/drive/disconnect'&&connection?.id===id){
      disconnect(id);
      await db.transaction(tx=>record(tx,p,'drive.disconnect'));
    }
    if(path==='/admin/drive/sync'){
      requireThat(connection?.id===id,412,again);
      schedule(true,0);
    }
    return status(id,p);
  }
  return {handle,disconnect,schedule};
}
