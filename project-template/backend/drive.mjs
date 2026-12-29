import {driveFiles,readDriveResponse} from './outreach-files.mjs';
import {syncPractice} from './outreach-sheet.mjs';
import {categories} from '../model.mjs';
import {randomUUID} from 'node:crypto';
import {ownerEmail} from '../access-data.mjs';
import {driveGrant,recordDrive} from './drive-grant.mjs';
import {now,Problem,requireThat} from './rules.mjs';
import {loadWorkspace,one,rows} from './database.mjs';
import {roots,productionRoots,parents,syncFiles} from './drive-files.mjs';
import {stageOrigin,stagingJob} from './drive-workspace.mjs';
import {masters,masterStatus,enroll,applyMaster} from './master-sync.mjs';
import {changeTrial,trialStatus,rememberSample,checkedProject,capturePracticeBilling,captureRowMove} from './drive-rehearsal.mjs';

const retry='Drive did not confirm the update. Your Hub records are saved. Filing will retry automatically.';
const again='Reconnect Google Drive to resume filing.';
const grantSQL=`SELECT g.version,g.sealed,o.subject,o.credential_id AS passkey
  FROM drive_grant g JOIN owner_passkey o USING(id) WHERE g.id=1`;

function resetMove(cmd){
  const range=cmd?.range;
  return range&&Number.isInteger(range.sheetId)&&Number.isInteger(range.startRowIndex)&&range.startRowIndex>=0&&
    range.endRowIndex===range.startRowIndex+1&&range.startColumnIndex===1&&range.endColumnIndex===2&&
    cmd.matchCase&&cmd.matchEntireCell&&!cmd.searchByRegex&&!cmd.allSheets&&categories.includes(cmd.find)&&cmd.replacement==='Use heading';
}

// The revision gap is the durable queue. A periodic check also picks up a
// commit missed during a restart. Never depend on a live owner session.
export function driveFiling(db,auth,origin,env,production=false,enableMasters=false){
  const grant=driveGrant(db,auth,origin,env);
  const activeRoots=production?productionRoots:roots;
  const environment=production?'production':'staging';
  const rehearsal=!production&&origin===stageOrigin&&env.OPERATIONS_MODE==='admin-staging';
  const sheets=rehearsal||production&&enableMasters;
  let access,active,poll,wake,queued=false,full=false,closed=false,attempt=0,problem='';
  async function status(p){
    return db.transaction(async tx=>{
      const state=await one(tx,`SELECT w.revision AS current,s.revision,s.synced_at,
        g.version,g.renewed_at,(s.lease_until>now()) AS working,
        (SELECT count(*)::int FROM drive_items WHERE content_hash IS NOT NULL) AS documents
        FROM workspace w JOIN drive_sync s USING(id) LEFT JOIN drive_grant g USING(id) WHERE w.id=1`);
      const items=await rows(tx,'SELECT * FROM drive_items WHERE item_key=ANY($1::text[])',[activeRoots.map(r=>r.key)]);
      return {master:sheets?await masterStatus(tx):undefined,trial:rehearsal?await trialStatus(tx):undefined,email:ownerEmail,configured:!!grant,connected:!!grant&&!!state.version,renewed:state.renewed_at,
        fresh:p.authTime>=now()-600,pending:state.current!==state.revision,documents:state.documents,
        synced:state.synced_at,busy:!!(active||wake||state.working),problem:grant?problem:'Drive needs '+environment+' configuration.',
        roots:activeRoots.map(({name,key,destination})=>{
          const row=items.find(r=>r.item_key===key);
          return {name,destination,id:row?.fingerprint?row.file_id:null,state:row?.fingerprint};
        })};
    });
  }
  const current=g=>access?.version===g.version&&access.expires>now();
  // Share the filing grant, never its token or a caller-supplied URL.
  function attachments(p){
    return driveFiles(async(path,limit)=>{
      requireThat(grant&&p?.audience==='owner'&&p.email===ownerEmail,403);
      const g=await db.transaction(tx=>one(tx,grantSQL));
      requireThat(g&&g.subject===p.subject,412,'Connect Drive in the Operating Hub first.');
      if(!current(g))access=await grant.renew(g);
      const result=await fetch('https://www.googleapis.com/drive/v3/'+path,{
        headers:{Authorization:'Bearer '+access.token},redirect:'error',signal:AbortSignal.timeout(20000)});
      if(result.status===401)access=null;
      return readDriveResponse(result,limit);
    });
  }
  async function reconcile(signal,check,decision){
    const worker=randomUUID();
    const snapshot=await db.transaction(async tx=>{
      const g=await one(tx,grantSQL);
      if(!g){access=null;return null}
      const lease=await one(tx,`UPDATE drive_sync SET worker=$1,lease_until=now()+interval '1 minute'
        WHERE id=1 AND (worker IS NULL OR lease_until<now()) RETURNING id`,[worker]);
      if(lease){
        const data=await loadWorkspace(tx,false);
        if(sheets){
          if(rehearsal)data.trial=await stagingJob(tx);
          data.masters=await masters(tx);
          data.instantMoves=rehearsal;
          // Reconcile a saved Hub move before the practice cleanup guard
          // compares this snapshot. Covers restarts between save and filing.
          if(data.trial&&data.masters.some(m=>m.project===data.trial.project&&m.layout?.sync))
            await captureRowMove(tx,data,data.trial.project,data.trial);
        }
        return {g,data};
      }
    });
    if(snapshot===null)return 'off';
    if(!snapshot)return 'busy';
    const {g,data}=snapshot;
    // The lease and grant version protect overlapping deploys. A disconnect
    // or changed enrollment invalidates this run before its next Drive call.
    async function guard(){
      signal.throwIfAborted();
      const valid=await db.transaction(tx=>one(tx,`UPDATE drive_sync SET lease_until=now()+interval '1 minute'
        WHERE worker=$1 AND EXISTS(SELECT 1 FROM drive_grant g JOIN owner_passkey o USING(id)
          WHERE g.version=$2 AND o.subject=$3 AND o.credential_id=$4) RETURNING worker`,
        [worker,g.version,g.subject,g.passkey]));
      requireThat(valid,409,'Drive connection changed. Check again.');
    }
    const renew=async()=>{
      await guard();
      const next=await grant.renew(g);
      signal.throwIfAborted();
      access=next;
    };
    const authorized=async(url,init,csv=false)=>{
      for(let i=0;i<2;i++){
        if(!current(g))await renew();
        await guard();
        const r=await fetch(url,{...init,headers:{...init.headers,Authorization:'Bearer '+access.token},
          redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
        if(r.ok){
          if(!csv)return r.json();
          const value=await r.text();
          requireThat(value.length<=(csv==='inputs'?1_500_000:8192),412,'The project Sheet is larger than expected.');
          return value;
        }
        if(r.status===401){access=null;continue}
        throw new Problem(r.status,r.status===404?'A managed folder or file is missing. Restore it from Drive trash and check again.':
          r.status===403?'Drive declined access. Check the '+environment+' app permission and the private folders.':retry);
      }
      throw new Problem(401,again);
    };
    const request=(path,init={},upload=false,csv=false)=>
      authorized('https://www.googleapis.com/'+(upload?'upload/':'')+'drive/v3/'+path,init,csv);
    if(sheets){
      // The same limited drive.file grant, restricted to private files
      // already verified by this environment’s filing worker. No browser-supplied paths.
      request.worker=worker;
      request.production=production;
      request.projectChat=production&&env.PRODUCTION_PROJECT_CHAT==='on';
      request.sheets=(id,suffix,requests)=>{
        requireThat(/^[a-zA-Z0-9_-]{10,150}$/.test(id)&&
          (requests?suffix===':batchUpdate'&&requests.every(r=>r.moveDimension||production&&resetMove(r.findReplace)||r.addDimensionGroup||r.updateDimensionGroup||
            r.updateSheetProperties?.fields==='gridProperties.columnGroupControlAfter'):
            suffix.startsWith('?fields=')||suffix.startsWith('?ranges=')),412,'Check the project Sheet.');
        return authorized('https://sheets.googleapis.com/v4/spreadsheets/'+id+suffix,requests?{method:'POST',
          headers:{'Content-Type':'application/json'},body:JSON.stringify({requests})}:{});
      };
    }
    let done=false;
    try{
      if(!current(g))await renew();
      done=await syncFiles(db,data,request,check,parents,production);
      if(done&&rehearsal&&!decision)await syncPractice(db,request,authorized);
      if(decision){
        const master=decision.input.action==='applyMaster';
        requireThat(done&&(master||data.trial),409,'Check Drive before applying a change.');
        await guard();
        await db.transaction(async tx=>{
          if(!master)return changeTrial(tx,decision.principal,decision.input,worker);
          const sample=data.trial?.project===decision.input.project;
          if(sample)checkedProject(data,data.trial);
          await applyMaster(tx,decision.principal,decision.input,worker);
          if(sample)await rememberSample(tx,data.trial);
        });
      }
      return done?'ready':'move';
    }catch(err){
      if(err.status===401){
        access=null;
        await db.transaction(async tx=>{
          if(await one(tx,'DELETE FROM drive_grant WHERE version=$1 RETURNING id',[g.version]))
            await recordDrive(tx,{issuer:'https://accounts.google.com',subject:g.subject},'drive.reauthorize');
        });
      }
      throw err;
    }finally{
      await db.transaction(tx=>tx.query(`UPDATE drive_sync SET worker=NULL,lease_until=NULL,
        revision=CASE WHEN $2 THEN $3 ELSE revision END,synced_at=CASE WHEN $2 THEN now() ELSE synced_at END
        WHERE worker=$1`,[worker,done,data.revision]));
    }
  }
  // A fixed status at startup and on change lets operators verify renewal
  // after a deploy without logging any Google response or workspace data.
  let lastState;
  function report(state){
    if(production&&state!==lastState)console.info('Drive filing: '+state);
    lastState=state;
  }
  function schedule(check=false,delay=450){
    if(!grant||closed)return;
    full||=check;
    queued=true;
    if(active||wake)return;
    wake=setTimeout(async()=>{
      wake=null;
      active=new AbortController();
      queued=false;
      const requested=full;
      full=false;
      problem='';
      try{
        const result=await reconcile(active.signal,requested);
        attempt=0;
        if(result==='busy'){queued=true;full||=requested;delay=3000}
        else report(result);
      }catch(err){
        if(active.signal.aborted)return;
        report('paused');
        problem=err instanceof Problem?err.message:retry;
        if(!err.status||err.status===429||err.status>=500){
          delay=Math.min(300000,3000*2**Math.min(7,attempt++));
          queued=true;
          full||=requested;
        }
      }finally{
        active=null;
        if(queued)schedule(full,delay);
      }
    },delay);
    wake.unref();
  }
  function reset(){
    clearTimeout(wake);
    access=wake=null;
    full=queued=false;
    attempt=0;
    problem='';
    active?.abort();
  }
  function start(){
    if(!grant||closed||poll)return;
    schedule(false,0);
    poll=setInterval(async()=>{
      if(active||wake||closed)return;
      try{
        const g=await db.transaction(tx=>one(tx,`SELECT g.version,w.revision IS DISTINCT FROM s.revision AS pending
          FROM drive_grant g JOIN workspace w USING(id) JOIN drive_sync s USING(id) WHERE g.id=1`));
        if(!g){access=null;return}
        if(g.pending||!current(g)||sheets&&await db.transaction(async tx=>rehearsal&&await stagingJob(tx)||await one(tx,'SELECT 1 FROM drive_masters LIMIT 1')))schedule(false,0);
      }catch{schedule(false,3000)}
    },sheets?20000:60000);
    poll.unref();
  }
  async function handle(path,id,p,url,input){
    if(path==='/admin/drive/status')return status(p);
    if(path==='/admin/drive/rehearsal'||path==='/admin/drive/master'){
      const master=path==='/admin/drive/master';
      requireThat((master?production&&sheets:rehearsal)&&p.audience==='owner'&&grant,404);
      if(master)requireThat(['enroll','applyMaster'].includes(input?.action),400);
      if(input.action==='enroll')await db.transaction(tx=>enroll(tx,p,input));
      else if(input.action==='apply'||input.action==='applyMaster'){
        requireThat(!active&&!wake,409,'Filing is busy. Try again shortly.');
        active=new AbortController();
        try{
          const result=await reconcile(active.signal,false,{principal:p,input});
          requireThat(result==='ready',409,'Refresh the Sheet before applying the change.');
        }finally{
          active=null;
          if(queued)schedule(full);
        }
      }else await db.transaction(tx=>changeTrial(tx,p,input));
      schedule(false,0);
      return status(p);
    }
    if(path==='/admin/drive/disconnect'){
      // Google's revocation endpoint removes every grant in the same Cloud
      // project, including Gmail. Forget only this integration's credential.
      await db.transaction(async tx=>{
        await tx.query("DELETE FROM logins WHERE flow->>'step' IN ('drive','drive-exchange')");
        if(await one(tx,'DELETE FROM drive_grant WHERE id=1 RETURNING id'))await recordDrive(tx,p,'drive.disconnect');
      });
      reset();
      return status(p);
    }
    requireThat(grant,503,'Automatic filing needs '+environment+' configuration.');
    if(path==='/admin/drive/connect')return grant.start(id);
    if(path==='/admin/drive/callback'){
      await grant.finish(id,url);
      reset();
      schedule(true,0);
      return;
    }
    if(path==='/admin/drive/sync'){
      requireThat(await db.transaction(tx=>one(tx,'SELECT id FROM drive_grant WHERE id=1')),412,again);
      clearTimeout(wake);
      wake=null;
      schedule(true,0);
    }
    return status(p);
  }
  return {handle,start,schedule,attachments,autoMasters:sheets,capturePracticeBilling:rehearsal?capturePracticeBilling:null,close(){closed=true;clearInterval(poll);reset()}};
}
