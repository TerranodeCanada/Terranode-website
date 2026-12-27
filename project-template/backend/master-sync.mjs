import {randomUUID} from 'node:crypto';
import {one,rows,loadWorkspace,persist,audit} from './database.mjs';
import {actor,hash,ownerFresh,today,editorChanges,requireThat,stale,Problem} from './rules.mjs';
import {issue} from './operations.mjs';
import {liveOrigin} from './release.mjs';
import {itemKey,productionItemKey} from './drive-plan.mjs';
import {stageOrigin,returnPath,checkSheet,sheetFields as fields} from './drive-workspace.mjs';
import {propose,readInputs} from './master-model.mjs';
import {choice,heading,row,group,link,templateVersion} from './master-layout.mjs';
import {masterData,workbookTabs,xlsx} from './master-workbook.mjs';

import {acceptPositions,checkGrid,direction,linkRows,otherEdits,prepareTakeoff,readMovement,rowRequests} from './takeoff-sync.mjs';
import {captureRowMove} from './drive-rehearsal.mjs';

export const masters=tx=>rows(tx,'SELECT * FROM drive_masters ORDER BY project');
const getMaster=(tx,id)=>one(tx,'SELECT * FROM drive_masters WHERE project=$1',[id]);
const mime='application/vnd.google-apps.spreadsheet';
const keyFor=request=>request.production?productionItemKey:itemKey;
const fileKey=(request,id,n,source)=>keyFor(request)('master-workbook',id,n,source);
const getPath=id=>'files/'+id+'?fields='+fields;
const conflict='The Hub changed while this Sheet had edits. Save your proposals, then undo those edits to refresh.';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export async function masterStatus(tx){
  const list=await rows(tx,`SELECT p.id,p.body->>'name' AS name,p.body->>'code' AS code,
    m.edition,m.file_id AS sheet,m.layout->'instantMoves' AS "instantMoves",m.layout->'sync' IS NOT NULL AS "syncMoves",m.problem,m.pending->'summary' AS summary,m.pending->>'review' AS review,
    p.body->>'phase' AS phase,p.body->>'archivedOn' AS archived FROM projects p LEFT JOIN drive_masters m ON m.project=p.id
    WHERE m.project IS NOT NULL OR NOT (p.body ? 'archivedOn') ORDER BY p.position`);
  return {projects:list,revision:(await one(tx,'SELECT revision FROM workspace WHERE id=1')).revision};
}
export async function enroll(tx,principal,input){
  requireThat(principal.audience==='owner',403);
  const before=await loadWorkspace(tx,true);
  const project=before.projects.find(p=>p.id===input.project&&!p.archivedOn);
  requireThat(project&&input.revision===before.revision&&await one(tx,'SELECT id FROM drive_grant WHERE id=1'),409,stale);
  requireThat(!await one(tx,'SELECT id FROM drive_rehearsal WHERE project=$1',[project.id]),409,stale);
  requireThat(await one(tx,'INSERT INTO drive_masters(project) VALUES($1) ON CONFLICT DO NOTHING RETURNING project',[project.id]),409,stale);
  await audit(tx,actor(principal),'drive.master.enable',project.id,before.revision);
}

class SheetVersionChanged extends Problem {}
function checkVersion(before,after){
  if(before.version!==after.version)throw new SheetVersionChanged(409,stale);
}

async function readCurrent(request,m,parent,history){
  const key=fileKey(request,m.project,m.edition,m.layout.sync?.fileHash??m.source_hash);
  const file=await request(getPath(m.file_id));
  const archived=file.parents?.[0]===history;
  checkSheet(file,key,archived?history:parent,m.file_id);
  const tsv=await request('files/'+file.id+'/export?mimeType=text%2Ftab-separated-values',{},false,'inputs');
  const after=await request(getPath(file.id));
  checkSheet(after,key,archived?history:parent,file.id);
  checkVersion(file,after);
  const observed={};
  return {version:file.version,edits:readInputs(tsv,m.layout,observed),observed,archived};
}

// Only the private staging service provisions this script container. It
// contains setup instructions, never project data, grants or credentials.
const engineKey=itemKey('takeoff-moves',1);
const engineName='TN - Master Sheet automation';
async function lookup(request,key){
  const q="trashed=false and appProperties has { key='tn' and value='"+key+"' }";
  const found=await request('files?spaces=drive&pageSize=2&q='+encodeURIComponent(q)+'&fields=nextPageToken,incompleteSearch,files('+fields+')');
  requireThat(!found.incompleteSearch&&!found.nextPageToken&&found.files?.length<=1,412,'Review duplicate project Sheets.');
  return found.files[0];
}
async function upload(request,meta,tabs,id){
  const b=randomUUID();
  const body=Buffer.concat([Buffer.from('--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+
    '\r\n--'+b+'\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n'),
    await xlsx(tabs),Buffer.from('\r\n--'+b+'--\r\n')]);
  return request('files'+(id?'/'+id:'')+'?uploadType=multipart&fields='+fields,
    {method:id?'PATCH':'POST',body,headers:{'Content-Type':'multipart/related; boundary='+b}},true);
}

// A single native reference page in each imported folder. No shadow
// accounting ledger. No script or mailbox permissions on the file.
export function projectLinks(p){
  const t={sheet:'Project links',columns:[{width:29},{width:53}],showGridLines:false,data:[]};
  const item=(title,url,caption)=>row(t,[link(new URL(url),title),caption],40);
  const quote=p.sourceQuote;
  row(t,heading(['   TERRANODE','   PRIVATE   /   '+p.code]),34);
  row(t,group('  '+p.name,2,{fontFamily:'Georgia',fontSize:18,textColor:'#253830',backgroundColor:'#F6F0E5'}),46);
  row(t,group('   '+p.site,2,{fontWeight:'bold',textColor:'#864B35',backgroundColor:'#F6F0E5'}),27);
  row(t,group(quote?.scope||p.closeout,2),53);
  row(t,heading(['   OPEN','   WHAT YOU WILL FIND']),26);
  item('Operating Hub',stageOrigin+returnPath('project',p.id),'Open this project and its client record in staging.');
  const album=p.photoAlbum||p.originalAlbum;
  if(/^https:\/\/photos\.google\.com\/(album|share)\/[A-Za-z0-9_-]{12,200}$/.test(album))
    item('Google Photos',album,'Open the album with your Terranode account.');
  if(quote&&/^[\w-]{10,180}$/.test(quote.sheet))
    item('Original quote','https://docs.google.com/spreadsheets/d/'+quote.sheet+'/edit',quote.ref+' · Check the original terms before reissuing.');
  if(/^[\w-]{10,180}$/.test(p.folder))
    item('Original files','https://drive.google.com/drive/folders/'+p.folder,quote?'Photos and plans. Ignore examples marked TEST ONLY.':'Original project documents in Drive.');
  if(/^[a-z0-9-]+$/.test(p.portfolioPath||''))
    item('View project story','https://terranode.ca/'+p.portfolioPath,'Open the published project on Terranode.ca.');
  row(t,group('  Private reference only. Make project changes in the Operating Hub.',2,{backgroundColor:'#F6F0E5',textColor:'#53655B'}),31);
  return t;
}

export async function ensureProjectLinks(db,request,saved,p,parent,full=false){
  const key=itemKey('project-links',p.id);
  const stored=saved.get(key);
  if(stored&&!full)return;
  // Reconcile an interrupted create by the app's own key. An existing
  // workbook is never overwritten, recreated in place or moved.
  let file=stored?await request(getPath(stored.file_id)):await lookup(request,key);
  if(!file&&!stored){
    const meta={name:'TN - '+p.code+' - Project links',mimeType:mime,parents:[parent],appProperties:{tn:key},
      description:stageOrigin+returnPath('project',p.id)};
    file=await upload(request,meta,[projectLinks(p)]);
  }
  checkSheet(file,key,parent,stored?.file_id);
  if(!stored)await db.transaction(tx=>tx.query("INSERT INTO drive_items(item_key,file_id,fingerprint) VALUES($1,$2,'reference') ON CONFLICT(item_key) DO NOTHING",[key,file.id]));
}

export async function moveTemplate(request,parent){
  const file=await lookup(request,engineKey);
  if(!file){
    const tab={sheet:'Setup',showGridLines:false,columns:[{width:35},{width:78}],data:[]};
    row(tab,heading(['  TERRANODE    /    STAGING','  Master Sheet automation']));
    row(tab,['Purpose','Move a Takeoff row when you select a main category in column B.']);
    row(tab,['Owner setup','Install takeoff-move.gs under Extensions → Apps Script. Choose Enable below.'],42);
    row(tab,['Automatic moves',choice(null,'Off',['Off','Enable','Ready'])]);
    row(tab,['Project files','Open your own Master Sheet from the Operating Hub. Keep this private copy here.'],42);
    const created=await upload(request,{name:engineName,mimeType:mime,parents:[parent],appProperties:{tn:engineKey}},[tab]);
    checkSheet(created,engineKey,parent);
    return null;
  }
  checkSheet(file,engineKey,parent);
  const setup=await request('files/'+file.id+'/export?mimeType=text%2Ftab-separated-values',{},false,'inputs');
  return setup.split(/\r?\n/)[3]==='Automatic moves\tReady'?file:null;
}

async function makeBook(request,data,n,saved,parent,engine){
  const {p,sourceHash}=data,key=fileKey(request,p.id,n,sourceHash);
  const {tabs,schema}=workbookTabs(data,n,saved,request);
  let file=await lookup(request,key);
  if(!file){
    const name='TN - '+p.name.replace(/[\x00-\x1f/\\]/g,' ').trim()+' - Master Sheet - v'+n;
    const meta={name,mimeType:mime,description:(request.production?liveOrigin:stageOrigin)+returnPath('project',p.id),appProperties:{tn:key}};
    if(!engine)file=await upload(request,{...meta,parents:[parent]},tabs);
    else{
      // Drive copies the bound onEdit. Import the edition into this new,
      // private copy only. Never PATCH the template or an existing edition.
      const temp=itemKey('prepare',key);
      requireThat(!await lookup(request,temp),412,'Check the unfinished Master Sheet in this project before retrying.');
      const copied=await request('files/'+engine.id+'/copy?fields='+fields,{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Preparing '+name,parents:[parent],appProperties:{tn:temp}})});
      checkSheet(copied,temp,parent);
      requireThat(copied.id!==engine.id,412,'Check the new Sheet copy.');
      const current=await request(getPath(copied.id));
      checkSheet(current,temp,parent,copied.id);
      checkVersion(copied,current);
      file=await upload(request,meta,tabs,copied.id);
      checkSheet(file,key,parent,copied.id);
    }
  }
  checkSheet(file,key,parent);
  if(engine)schema.instantMoves=true;
  if((engine||request.production)&&request.sheets){
    schema.sync=linkRows(data,await prepareTakeoff(request.sheets,file.id));
    if(request.production)schema.sync.nativeMoves=true;
  }
  return {schema,file};
}

// Never replace a workbook. Store the exact reviewed version and move a
// previous edition only after its replacement has been created successfully.
export async function syncMaster(db,request,saved,data,m,engine){
  // Drive may advance the Sheet version as its enclosing folder moves.
  // Re-export once under the same lease. Real edits still stop the move,
  // and makeBook finds the reserved revision instead of creating a second one.
  try{return await syncEdition(db,request,saved,data,m,engine)}
  catch(err){if(!(err instanceof SheetVersionChanged))throw err}
  return syncEdition(db,request,saved,data,m,engine);
}
// Hold no database lock over a Google request. Recheck the worker and
// project snapshot both before a row write and before recording its result.
async function lockedProject(tx,request,m,sourceHash){
  const lease=await one(tx,'SELECT worker FROM drive_sync WHERE id=1 AND lease_until>now() FOR UPDATE');
  requireThat(request.worker&&lease?.worker===request.worker,409,stale);
  const current=await loadWorkspace(tx,true),master=await getMaster(tx,m.project);
  requireThat(master&&master.file_id===m.file_id&&master.edition===m.edition&&!master.consumed&&
    master.source_hash===m.source_hash&&masterData(current,m.project).sourceHash===sourceHash,409,stale);
  return current;
}

async function syncPositions(db,request,m,project,previous,parent,history){
  const {p,entries,sourceHash}=project,{sync}=m.layout;
  const snapshot=readMovement(m.layout,previous.observed,previous.edits);
  const action=direction(sync,snapshot,p,entries);
  if(action==='replace'){
    // Already synced row markers are not unsaved Sheet edits.
    previous.edits={};
    return false;
  }
  if(!snapshot.moves.size&&action==='unchanged'&&sourceHash===m.source_hash){
    previous.edits=otherEdits(p,sync,snapshot);
    return false;
  }
  const id=m.file_id;
  requireThat(request.sheets&&!previous.archived,412,'Check the current Master Sheet.');
  const reset=await checkGrid(request.sheets,id,m.layout,snapshot.tokens,p,snapshot.moves);
  if(action==='to-sheet'||reset.length)await db.transaction(tx=>lockedProject(tx,request,m,sourceHash));
  const file=await request(getPath(id));
  checkSheet(file,fileKey(request,p.id,m.edition,sync.fileHash),parent,id);
  checkVersion(previous,file);
  let final=previous,confirmed=snapshot;
  if(action==='to-sheet'||reset.length){
    const target=action==='to-sheet'?p:acceptPositions(p,snapshot.visible);
    const steps=[...reset,...rowRequests(m.layout,snapshot.tokens,target)];
    requireThat(steps.length,412,'Check the Takeoff row order.');
    await request.sheets(id,':batchUpdate',steps);
    final=await readCurrent(request,m,parent,history);
    confirmed=readMovement(m.layout,final.observed,final.edits);
    requireThat(!final.archived&&!confirmed.moves.size&&
      same(confirmed.visible,action==='to-sheet'?p.lines.map(l=>[l.id,l.cat]).sort((a,b)=>a[1]-b[1]):snapshot.visible)&&
      same(confirmed.pending,snapshot.pending),409,stale);
    await checkGrid(request.sheets,id,m.layout,confirmed.tokens,p);
  }
  await db.transaction(async tx=>{
    const before=await lockedProject(tx,request,m,sourceHash);
    let current=before;
    if(action==='from-sheet'){
      const next=structuredClone(before);
      const i=next.projects.findIndex(job=>job.id===p.id);
      next.projects[i]=acceptPositions(before.projects[i],confirmed.visible);
      await persist(tx,before,next);
      current=await loadWorkspace(tx,true);
    }
    const {sourceHash:latest}=masterData(current,p.id);
    if(!request.production)await captureRowMove(tx,current,p.id);
    await audit(tx,request.production?'production:drive':'staging:drive','drive.master.move.'+action,p.id,current.revision);
    const layout={...m.layout,sync:{...sync,last:confirmed.visible}};
    await tx.query(`UPDATE drive_masters SET source_hash=$1,layout=$2,file_version=$3,
      pending=NULL,problem=NULL WHERE project=$4 AND edition=$5`,
      [latest,JSON.stringify(layout),final.version,p.id,m.edition]);
  });
  // A following pass re-evaluates independent proposals against fresh IDs.
  return true;
}

async function syncEdition(db,request,saved,data,m,engine){
  const id=m.project;
  const {p,entries,sourceHash}=masterData(data,id);
  const parent=saved.get(keyFor(request)('job',id,'master')).file_id;
  const history=saved.get(keyFor(request)('job',id,'editions')).file_id;
  const previous=m.file_id&&await readCurrent(request,m,parent,history);
  if(previous&&m.layout.sync&&!previous.archived&&!m.consumed&&
    await syncPositions(db,request,m,{p,entries,sourceHash},previous,parent,history))return;
  // A layout upgrade never consumes outstanding proposals or changes the
  // project. Preserve the old edition until the new review sheet reads back.
  const upgrade=previous&&((m.layout.version??1)<templateVersion||engine&&!m.layout.instantMoves)&&!m.consumed&&!p.archivedOn&&
    !Object.keys(previous.edits).length&&sourceHash===m.source_hash;
  if(previous){
    const {version,edits,archived}=previous;
    const changed=sourceHash!==m.source_hash||!!m.consumed;
    const input=Object.keys(edits).length;
    if(input&&changed)requireThat(m.consumed===version,412,conflict);
    if(!changed&&!upgrade){
      requireThat(!archived,412,'Return the current Sheet to the TN - 00 - Master Sheet folder.');
      let pending=null;
      if(input){
        const {summary}=propose(data,id,edits);
        const review=hash(JSON.stringify([id,m.edition,sourceHash,version,edits,summary,today()]));
        pending={edits,review,summary,day:today()};
      }
      await db.transaction(tx=>tx.query(`UPDATE drive_masters SET pending=$1,file_version=$2,problem=NULL
        WHERE project=$3 AND edition=$4`,[pending&&JSON.stringify(pending),version,id,m.edition]));
      return;
    }
  }
  const edition=m.edition+1;
  requireThat(!m.layout?.instantMoves||engine,412,'Check the Master Sheet automation in Operations System.');
  const {schema,file}=await makeBook(request,{p,entries,sourceHash},edition,saved,parent,engine);
  if(upgrade||engine||request.production){
    const next={project:id,edition,file_id:file.id,source_hash:sourceHash,layout:schema};
    const converted=await readCurrent(request,next,parent,history);
    requireThat(!converted.archived&&!Object.keys(converted.edits).length,412,'Review the new workbook before switching editions.');
  }
  if(previous&&!previous.archived){
    const old=await request(getPath(m.file_id));
    const key=fileKey(request,id,m.edition,m.layout.sync?.fileHash??m.source_hash);
    checkSheet(old,key,parent,m.file_id);
    checkVersion(previous,old);
    const moved=await request('files/'+old.id+'?addParents='+history+'&removeParents='+parent+'&fields='+fields,
      {method:'PATCH',body:'{}',headers:{'Content-Type':'application/json'}});
    checkSheet(moved,key,history,old.id);
  }
  await db.transaction(async tx=>{
    requireThat(await one(tx,`UPDATE drive_masters SET edition=$1,source_hash=$2,file_id=$3,layout=$4,
      file_version=NULL,pending=NULL,consumed=NULL,problem=NULL WHERE project=$5 AND edition=$6 RETURNING project`,
      [edition,sourceHash,file.id,JSON.stringify(schema),id,m.edition]),409,stale);
  });
}
export async function checkMasters(db,request,saved,data){
  const engine=!request.production&&data.instantMoves&&await moveTemplate(request,saved.get(itemKey('layout','operations')).file_id);
  for(const m of data.masters){
    try{await syncMaster(db,request,saved,data,m,engine)}
    catch(err){
      if(!(err instanceof Problem)||![400,409,412].includes(err.status))throw err;
      await db.transaction(tx=>tx.query('UPDATE drive_masters SET problem=$1,pending=NULL WHERE project=$2',[err.message,m.project]));
    }
  }
}

// Called under the same Drive lease directly after re-reading the Sheet.
// The browser sends a review ID, never replacement amounts or a signed flag.
export async function applyMaster(tx,owner,input,worker){
  requireThat(owner.audience==='owner'&&worker,403);
  const lease=await one(tx,'SELECT worker FROM drive_sync WHERE id=1 FOR UPDATE');
  requireThat(lease.worker===worker,409,stale);
  const data=await loadWorkspace(tx,true);
  const m=await getMaster(tx,input.project);
  requireThat(m?.pending&&m.pending.review===input.review&&m.pending.day===today()&&!m.consumed&&
    input.revision===data.revision&&m.source_hash===masterData(data,m.project).sourceHash,409,stale);
  const {next,summary,publishing}=propose(data,m.project,m.pending.edits);
  requireThat(same(summary,m.pending.summary),409,stale);
  const checked=editorChanges(data,next);
  const p=checked.data.projects.find(j=>j.id===m.project);
  if(publishing.length||checked.events.length)ownerFresh(owner);
  if(publishing.length){
    const [reviewed,...alternatives]=publishing;
    const original=p.option;
    p.option=reviewed.option;
    await issue(tx,checked.data,{project:p.id,reviewed,alternatives,revisionNote:m.pending.edits.note},owner);
    p.option=original;
  }
  requireThat(!checked.ended.length&&!checked.revoked.length,409,stale);
  await persist(tx,data,checked.data);
  for(const [action,ref] of checked.events)await audit(tx,actor(owner),action,ref,checked.data.revision);
  await audit(tx,actor(owner),'drive.master.apply',p.id,checked.data.revision);
  await tx.query('UPDATE drive_masters SET consumed=file_version,pending=NULL WHERE project=$1',[m.project]);
}
