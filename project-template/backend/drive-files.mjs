import {randomUUID} from 'node:crypto';
import {hash,requireThat} from './rules.mjs';
import {one,rows} from './database.mjs';
import {filingPlan,itemKey} from './drive-plan.mjs';

const folder='application/vnd.google-apps.folder';
const fields='id,name,mimeType,parents,ownedByMe,shared,trashed,appProperties,sha256Checksum,capabilities(canAddChildren)';
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{10,180}$/.test(id);
const blocked='A managed item was moved, shared or changed outside the Hub. Restore the original private item and check again.';

// Pin the two existing TN - PEOPLE destinations without publishing Drive IDs.
// The initial empty folders can be moved into place by the owner with drive.file.
export const parents={
  client:'ec6143a94f3ea41bfa94f806499473aba4de10e4f4dccc9c8821363af8249c82',
  vendor:'555148321fbffe8ba017d297b32614b9b2e4c2391904bc560326f11e70873ecb'
};
export const roots=['client','vendor'].map(role=>({
  role,key:itemKey(role),name:role==='client'?'TN - Staging Clients':'TN - Staging Vendors'
}));

function upload(meta,content){
  if(content===undefined)return {body:JSON.stringify(meta),type:'application/json'};
  const boundary=randomUUID();
  return {type:'multipart/related; boundary='+boundary,body:[
    '--'+boundary,'Content-Type: application/json; charset=UTF-8','',JSON.stringify(meta),
    '--'+boundary,'Content-Type: text/plain; charset=UTF-8','',content,'--'+boundary+'--',''
  ].join('\r\n')};
}

export async function syncFiles(db,workspace,request,full,targets=parents){
  const plan=filingPlan(workspace);
  const saved=new Map((await db.transaction(tx=>rows(tx,'SELECT * FROM drive_items'))).map(r=>[r.item_key,r]));
  const pending=[...roots,...plan.values()].filter(f=>!saved.has(f.key));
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

  async function ensure(f){
    const row=saved.get(f.key);
    const id=row.file_id,dir=f.content===undefined;
    const parent=f.parent&&saved.get(f.parent).file_id;
    const mimeType=dir?folder:'text/plain';
    const path='files/'+id+'?fields='+fields;
    const write=(create)=>{
      const meta=create?{id,name:f.name,mimeType,appProperties:{tn:f.key},...(parent?{parents:[parent]}:{})}:{name:f.name};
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
    const check=()=>requireThat(file.id===id&&file.mimeType===mimeType&&file.ownedByMe===true&&
      file.shared===false&&file.trashed===false&&file.appProperties?.tn===f.key&&
      (!dir||file.capabilities?.canAddChildren===true)&&
      (!parent||file.parents?.length===1&&file.parents[0]===parent),412,blocked);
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
  for(const root of roots)if(!await ensure(root))ready=false;
  if(!ready)return false;
  // A routine save only checks affected branches. Always verify every
  // ancestor of a write. The manual check verifies every managed item.
  const dirty=new Set();
  for(const f of plan.values())if(full||saved.get(f.key).fingerprint!==f.fingerprint){
    for(let file=f;file&&!dirty.has(file.key);file=plan.get(file.parent))dirty.add(file.key);
  }
  for(const f of plan.values())if(dirty.has(f.key))await ensure(f);
  return true;
}

export async function folderLink(tx,project,person){
  const {body:p}=await one(tx,'SELECT body FROM projects WHERE id=$1',[project])||{};
  const role=p&&p.clientId===person?'client':p?.vendors?.some(v=>v.id===person)?'vendor':null;
  if(!role)return;
  const row=await one(tx,`SELECT file_id FROM drive_items WHERE item_key=$1 AND fingerprint IS NOT NULL
    AND EXISTS (SELECT 1 FROM drive_items WHERE item_key=$2 AND fingerprint='ready')`,
    [itemKey(role,person,project),itemKey(role)]);
  if(validId(row?.file_id))return 'https://drive.google.com/drive/folders/'+row.file_id;
}
