import {randomUUID} from 'node:crypto';
import {hash,requireThat} from './rules.mjs';
import {one,rows} from './database.mjs';
import {filingPlan,itemKey,productionItemKey} from './drive-plan.mjs';
import {stagingLayout,liveWorkspacePlan,workspacePlan,syncWorkbook} from './drive-workspace.mjs';
import {checkMasters,ensureProjectLinks} from './master-sync.mjs';
import {checkedProject} from './drive-rehearsal.mjs';

const folder='application/vnd.google-apps.folder';
const shortcut='application/vnd.google-apps.shortcut';
const fields='id,name,mimeType,parents,ownedByMe,shared,trashed,appProperties,sha256Checksum,capabilities(canAddChildren)';
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{10,180}$/.test(id);
const blocked='A managed item was moved, shared or changed outside the Hub. Restore the original private item and check again.';

// Pin the existing TN - PEOPLE and 02 — Projects destinations without publishing Drive IDs.
// The initial empty folders can be moved into place by the owner with drive.file.
export const parents={
  client:'ec6143a94f3ea41bfa94f806499473aba4de10e4f4dccc9c8821363af8249c82',
  vendor:'555148321fbffe8ba017d297b32614b9b2e4c2391904bc560326f11e70873ecb',
  project:'1eebc7fc82aa007c7f98ae83ae2a32edc569babcecafb1f26640650040e17141'
};
export const roots=[
  ['client','TN - Staging Clients','TN - PEOPLE → TN - Clients'],
  ['vendor','TN - Staging Vendors','TN - PEOPLE → TN - Vendors'],
  ['project','TN - Staging Projects','02 — Projects']
].map(([role,name,destination])=>({role,key:itemKey(role),name,destination}));
export const productionRoots=[
  ['client','TN - Hub Clients','TN - PEOPLE → TN - Clients'],
  ['vendor','TN - Hub Vendors','TN - PEOPLE → TN - Vendors'],
  ['project','TN - Hub Projects','02 — Projects']
].map(([role,name,destination])=>({role,key:productionItemKey(role),name,destination}));

function upload(meta,content){
  if(content===undefined)return {body:JSON.stringify(meta),type:'application/json'};
  const boundary=randomUUID();
  return {type:'multipart/related; boundary='+boundary,body:[
    '--'+boundary,'Content-Type: application/json; charset=UTF-8','',JSON.stringify(meta),
    '--'+boundary,'Content-Type: text/plain; charset=UTF-8','',content,'--'+boundary+'--',''
  ].join('\r\n')};
}

export async function syncFiles(db,workspace,request,full,targets=parents,production=false){
  const plan=filingPlan(workspace,production);
  const trial=!production&&workspace.trial;
  const job=trial&&checkedProject(workspace,trial);
  const masters=workspace.masters||[];
  if(!production&&Array.isArray(workspace.masters))stagingLayout(plan);
  if(job&&!trial.sample.master)workspacePlan(plan,job);
  for(const row of masters){
    const p=workspace.projects.find(p=>p.id===row.project);
    requireThat(p,409,blocked);
    if(production)liveWorkspacePlan(plan,p);
    else workspacePlan(plan,p,true);
  }
  const activeRoots=production?productionRoots:roots;
  const saved=new Map((await db.transaction(tx=>rows(tx,'SELECT * FROM drive_items'))).map(r=>[r.item_key,r]));
  const pending=[...activeRoots,...plan.values()].filter(f=>!f.target&&!saved.has(f.key));
  // IDs outlive the network request, so a lost response is safe to replay.
  while(pending.length){
    const batch=pending.splice(0,100);
    const {ids}=await request('files/generateIds?space=drive&count='+batch.length);
    requireThat(ids?.length===batch.length&&ids.every(validId),502,'Drive could not reserve file IDs.');
    await db.transaction(async tx=>{
      for(const [i,f] of batch.entries()){
        const row=await one(tx,`INSERT INTO drive_items(item_key,file_id) VALUES($1,$2)
          ON CONFLICT(item_key) DO UPDATE SET item_key=excluded.item_key RETURNING *`,[f.key,ids[i]]);
        saved.set(f.key,row);
      }
    });
  }

  async function moveIfPlanned(f,file,parent,path,check){
    const old=file?.parents?.[0];
    if(!parent||old===parent)return file;
    const row=saved.get(f.key);
    // Never repair an arbitrary move. Verify both branches, ownership and
    // identity before a one-time layout transition or a project phase change.
    requireThat(!production&&row?.fingerprint&&row.fingerprint!==f.fingerprint&&
      validId(old)&&f.from?.some(key=>saved.get(key)?.file_id===old),412,blocked);
    check(old);
    return request(path+'&addParents='+parent+'&removeParents='+old,{method:'PATCH',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.name})});
  }

  async function ensureShortcut(f){
    // Drive cannot reserve IDs for native shortcuts. Look up the opaque
    // app key first so a lost creation response can be reconciled.
    const parent=saved.get(f.parent).file_id,targetId=saved.get(f.target).file_id;
    const row=saved.get(f.key);
    const select=fields+',shortcutDetails(targetId,targetMimeType)';
    let file;
    if(row)file=await request('files/'+row.file_id+'?fields='+select);
    else{
      const query="appProperties has { key='tn' and value='"+f.key+"' }";
      const result=await request('files?spaces=drive&pageSize=2&q='+encodeURIComponent(query)+
        '&fields=nextPageToken,incompleteSearch,files('+select+')');
      requireThat(!result.incompleteSearch&&!result.nextPageToken&&result.files?.length<=1,412,blocked);
      file=result.files[0]||await request('files?fields='+select,{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.name,mimeType:shortcut,
          parents:[parent],appProperties:{tn:f.key},shortcutDetails:{targetId}})});
    }
    const check=(expected=parent)=>requireThat(validId(file?.id)&&(!row||row.file_id===file.id)&&file.mimeType===shortcut&&
      file.ownedByMe===true&&file.shared===false&&file.trashed===false&&file.appProperties?.tn===f.key&&
      file.parents?.length===1&&file.parents[0]===expected&&file.shortcutDetails?.targetId===targetId&&
      file.shortcutDetails?.targetMimeType===folder,412,blocked);
    file=await moveIfPlanned(f,file,parent,'files/'+file.id+'?fields='+select,check);
    check();
    if(file.name!==f.name){
      file=await request('files/'+file.id+'?fields='+select,{method:'PATCH',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({name:f.name})});
      check();
      requireThat(file.name===f.name,412,blocked);
    }
    if(!row||row.fingerprint!==f.fingerprint)await db.transaction(tx=>tx.query(
      `INSERT INTO drive_items(item_key,file_id,fingerprint) VALUES($1,$2,$3)
      ON CONFLICT(item_key) DO UPDATE SET fingerprint=$3 WHERE drive_items.file_id=$2`,[f.key,file.id,f.fingerprint]));
  }
  async function ensure(f){
    const row=saved.get(f.key);
    const id=row.file_id,dir=f.content===undefined;
    const parent=f.parent&&saved.get(f.parent).file_id;
    const mimeType=dir?folder:'text/plain';
    const path='files/'+id+'?fields='+fields;
    const write=(create)=>{
      const meta=create?{id,name:f.name,mimeType,...(f.description?{description:f.description}:{}),appProperties:{tn:f.key},...(parent?{parents:[parent]}:{})}:{name:f.name};
      const {type,body}=upload(meta,f.content);
      return request((create?'files?fields='+fields:path)+(dir?'':'&uploadType=multipart'),
        {method:create?'POST':'PATCH',body,headers:{'Content-Type':type}},!dir);
    };
    let file;
    if(!row.fingerprint){
      try{file=await write(true)}
      catch(err){if(err.status!==409)throw err}
    }
    file??=await request(path);
    const check=(expected=parent)=>requireThat(file.id===id&&file.mimeType===mimeType&&file.ownedByMe===true&&
      file.shared===false&&file.trashed===false&&file.appProperties?.tn===f.key&&
      (!dir||file.capabilities?.canAddChildren===true)&&
      (!expected||file.parents?.length===1&&file.parents[0]===expected),412,blocked);
    file=await moveIfPlanned(f,file,parent,path,check);
    check();
    if(f.role){
      const ready=file.parents?.length===1&&hash(file.parents[0])===targets[f.role];
      requireThat(file.name===f.name,412,blocked);
      const state=ready?'ready':'move';
      if(row.fingerprint!==state)await db.transaction(tx=>tx.query(
        'UPDATE drive_items SET fingerprint=$1 WHERE item_key=$2',[state,f.key]));
      return ready;
    }
    // Do not replace a manually edited document. After an interrupted update,
    // either the old or the intended new checksum is safe to accept.
    if(!dir)requireThat(file.sha256Checksum===f.checksum||row.content_hash&&file.sha256Checksum===row.content_hash,412,blocked);
    if(file.name!==f.name||!dir&&file.sha256Checksum!==f.checksum){
      file=await write(false);
      check();
      requireThat(file.name===f.name&&(dir||file.sha256Checksum===f.checksum),412,blocked);
    }
    if(f.fingerprint!==row.fingerprint)await db.transaction(tx=>tx.query(
      'UPDATE drive_items SET fingerprint=$1,content_hash=$2 WHERE item_key=$3',[f.fingerprint,f.checksum,f.key]));
  }

  let ready=true;
  for(const root of activeRoots)if(!await ensure(root))ready=false;
  if(!ready)return false;
  // A routine save only checks affected branches. Always verify every
  // ancestor of a write. The manual check verifies every managed item.
  const dirty=new Set();
  const cards=!production&&Array.isArray(workspace.masters)?workspace.projects.filter(p=>
    plan.get(itemKey('project',p.id))?.description&&(full||!saved.has(itemKey('project-links',p.id)))):[];
  function include(file){
    if(!file||dirty.has(file.key))return;
    include(plan.get(file.parent));
    if(file.target)include(plan.get(file.target));
    const prior=saved.get(file.key)?.fingerprint;
    if(prior&&prior!==file.fingerprint)for(const key of file.from||[])include(plan.get(key));
    dirty.add(file.key);
  }
  for(const f of plan.values())if(full||saved.get(f.key)?.fingerprint!==f.fingerprint)include(f);
  if(job){
    include(plan.get(itemKey('project',job.id)));
    include(plan.get(itemKey('job',job.id,'history')));
  }
  if(!production&&masters.length&&workspace.instantMoves)include(plan.get(itemKey('layout','operations')));
  for(const row of masters){
    const key=production?productionItemKey:itemKey;
    for(const name of ['master','editions'])include(plan.get(key('job',row.project,name)));
  }
  for(const p of cards)include(plan.get(itemKey('project',p.id)));
  const ordered=[...dirty].map(key=>plan.get(key));
  for(const f of ordered)if(!f.target)await ensure(f);
  for(const f of ordered)if(f.target)await ensureShortcut(f);
  if(job&&!trial.sample.master)await syncWorkbook(db,request,saved,job,trial);
  if(masters.length)await checkMasters(db,request,saved,workspace);
  for(const p of cards)await ensureProjectLinks(db,request,saved,p,saved.get(itemKey('project',p.id)).file_id,full);
  return true;
}

export async function folderLink(tx,project,person,production=false){
  const {body:p}=await one(tx,'SELECT body FROM projects WHERE id=$1',[project])||{};
  const role=p&&person===null?'project':p&&p.clientId===person?'client':p?.vendors?.some(v=>v.id===person)?'vendor':null;
  if(!role)return;
  const keyFor=production?productionItemKey:itemKey;
  const single=!production&&(p.portfolioPath||p.sourceQuote)&&role==='client'&&
    !await one(tx,'SELECT 1 FROM drive_masters WHERE project=$1',[project]);
  const row=await one(tx,`SELECT file_id FROM drive_items WHERE item_key=$1 AND fingerprint IS NOT NULL
    AND EXISTS (SELECT 1 FROM drive_items WHERE item_key=$2 AND fingerprint='ready')`,
    [role==='project'||single?keyFor('project',project):keyFor(role,person,project),keyFor('project')]);
  if(validId(row?.file_id))return 'https://drive.google.com/drive/folders/'+row.file_id;
}
