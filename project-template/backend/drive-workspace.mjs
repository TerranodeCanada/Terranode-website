import {randomUUID} from 'node:crypto';
import {itemKey,productionItemKey} from './drive-plan.mjs';
import {hash,requireThat,stale} from './rules.mjs';
import {one} from './database.mjs';

export const stageOrigin='https://terranode-admin-staging-rgsi.onrender.com';
export const bookKey=(id,n)=>itemKey('schedule',id,n);
export const workspaceKey=itemKey('layout','workspace');
export const stagingJob=(tx)=>one(tx,'SELECT * FROM drive_rehearsal WHERE id=1');
export const returnPath=(type,id)=>'/admin?open='+type+'.'+id;

export const projectSections=[
  ['active','Active Projects'],['archive','Completed Projects'],['templates','Templates']
];
export const completed=p=>!!p.archivedOn||p.phase==='Complete';
const layoutKey=slug=>itemKey('layout',slug);
const add=(plan,parent,key,name,target)=>{
  plan.set(key,{key,parent,name,target,fingerprint:hash(JSON.stringify([name,null,target]))});
  return key;
};

// Allow only the explicit previous destinations of these app-owned items.
// Include the intended parent in the fingerprint so a change of phase alone
// moves the same folder, including after an interrupted response.
function relocate(plan,key,parent,...from){
  const f=plan.get(key);
  f.parent=parent;
  f.from=from;
  f.fingerprint=hash(JSON.stringify([f.fingerprint,parent]));
}

export function stagingLayout(plan){
  const permanent=new Set();
  const layout=(parent,slug,name,target)=>{
    const key=layoutKey(slug);
    permanent.add(key);
    return add(plan,parent,key,'TN - '+name,target);
  };
  const projects=itemKey('project');
  const admin=layout(projects,'workspace','99 - Administration');
  const brand=layout(admin,'brand','01 - Brand & Design');
  layout(brand,'kit','Brand kit & design system');
  const index=layout(admin,'work','02 - Project index');
  for(const [i,[slug,label]] of projectSections.entries()){
    const key=layout(projects,slug,'0'+(i+1)+' - '+label);
    relocate(plan,key,projects,slug==='templates'?brand:index);
  }
  const money=layout(admin,'finance','03 - Finance, Accounting & Legal');
  const accounts=layout(money,'accounts','Accounting');
  layout(money,'legal','Legal');
  ['Quotes & changes','Receivables','Payables','HST','Costing & expenses','Reconciliation']
    .forEach((name,i)=>layout(accounts,'account-'+i,'0'+(i+1)+' - '+name));
  const system=layout(admin,'system','04 - Systems & People');
  const people=layout(system,'people','PEOPLE');
  layout(people,'clients','Clients',itemKey('client'));
  layout(people,'vendors','Vendors',itemKey('vendor'));
  const ops=layout(system,'operations','Operations System');
  layout(ops,'intake','Intake & registers');
  layout(ops,'backup','Backups');
  layout(ops,'review','99 - Review & Archive');
  return permanent;
}

// Live project folders and every issued record keep their existing ID and parent.
// Only the current Sheet, its history and private profile shortcuts are added.
export function liveWorkspacePlan(plan,p){
  const key=productionItemKey;
  const master=key('project',p.id);
  const book=add(plan,master,key('job',p.id,'master'),'TN - 00 - Master Sheet');
  add(plan,master,key('job',p.id,'editions'),'TN - Master history');
  for(const [role,id] of [['client',p.clientId],...(p.vendors||[]).map(v=>['vendor',v.id])]){
    if(!plan.has(key(role,id,p.id)))continue;
    add(plan,key('project-list',role,id),key('job',p.id,'sheet-'+id),p.code+' - Master Sheet',book);
  }
}

export function workspacePlan(plan,project,withMaster=false){
  const permanent=stagingLayout(plan);
  const id=project.id,master=itemKey('project',id);
  const job=(parent,slug,name,target)=>add(plan,parent,itemKey('job',id,slug),name.startsWith('TN-')?name:'TN - '+name,target);
  const [quotes,ar,ap]=[0,1,2].map(i=>layoutKey('account-'+i));
  const team=job(master,'team','03 - Team working files');
  job(team,'history','Schedule history');
  job(team,'logs','Site logs');
  job(team,'orders','Procurement');
  job(master,'close','04 - Closeout & warranty');
  const active=layoutKey('active'),archive=layoutKey('archive');
  const destination=completed(project)?archive:active;
  const label=project.code+' - '+project.name;
  if(!withMaster)job(destination,'index',label,master);
  else{
    relocate(plan,master,destination,itemKey('project'),destination===active?archive:active);
    const index=job(layoutKey('work'),'index',label,master);
    relocate(plan,index,layoutKey('work'),active,archive);
    const book=job(master,'master','00 - Master Sheet');
    job(team,'editions','Master history');
    job(itemKey('layout','account-3'),'hst',project.code+' - HST',book);
    job(itemKey('layout','account-4'),'costing',project.code+' - Costing',book);
    job(itemKey('layout','intake'),'forms',project.code+' - Intake',book);
  }
  const buyer=['client',project.clientId,id];
  job(quotes,'quotes',project.code,itemKey(...buyer,'quotes'));
  job(ar,'receivable',project.code,itemKey(...buyer,'invoices'));
  job(ar,'payments',project.code+' - Receipts',itemKey(...buyer,'payments'));
  for(const v of project.vendors||[]){
    if(!plan.has(itemKey('vendor',v.id,id,'invoices')))continue;
    job(ap,'vendor-'+v.id,project.code+' - '+v.name,itemKey('vendor',v.id,id,'invoices'));
  }
  // The native job workbook is the schedule and profile index for this job.
  // Keep the existing plain-text writer intact for every non-enrolled job.
  for(const [role,contact] of [['client',project.clientId],...(project.vendors||[]).map(v=>['vendor',v.id])]){
    if(!plan.has(itemKey(role,contact,id)))continue;
    plan.delete(itemKey(role,contact,id,'summary',''));
    // The private profile points to the stable, single-current-edition folder.
    // This never grants Drive access or puts an internal link in a portal.
    if(withMaster)job(itemKey('project-list',role,contact),'sheet-'+contact,
      project.code+' - Master Sheet',itemKey('job',id,'master'));
    const parent=role==='client'?master:itemKey('project',id,'vendors');
    job(parent,'profile-'+contact,(role==='client'?'Client':'Vendor')+' profile - '+(role==='client'?project.client:project.vendors.find(v=>v.id===contact).name),itemKey(role,contact));
  }
  return permanent;
}

const mime='application/vnd.google-apps.spreadsheet';
export const sheetFields='id,name,mimeType,appProperties,version,parents,ownedByMe,shared,trashed';
const fields=sheetFields;
const mismatch='Check the job Sheet, its location and sharing before syncing.';
const validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{10,180}$/.test(s);
const format=day=>day.replaceAll('-','');
const dayString=digits=>digits.slice(0,4)+'-'+digits.slice(4,6)+'-'+digits.slice(6);
export function checkSheet(file,key,folder,id){
  requireThat(validId(file?.id)&&(!id||file.id===id)&&file.mimeType===mime&&file.ownedByMe===true&&
    file.shared===false&&file.trashed===false&&file.appProperties?.tn===key&&
    file.parents?.length===1&&file.parents[0]===folder&&file.version,412,mismatch);
}
// Only unambiguous, server-generated values enter the CSV. No free-text
// names, formulas, email addresses, billing fields or credentials.
export function scheduleRows(p,edition,folder){
  const link=(kind,id)=>stageOrigin+returnPath(kind,id);
  requireThat(/^[A-Z0-9_-]{1,26}$/.test(p.code)&&validId(folder)&&
    [p.id,p.clientId,...p.vendors.map(v=>v.id)].every(validId)&&/^\d{4}-\d\d-\d\d$/.test(p.tasks[0].start),412,mismatch);
  return [
    ['TN Staging',p.code],
    ['Project',link('project',p.id)],
    ['Project files','https://drive.google.com/drive/folders/'+folder],
    ['Revision',String(edition)],
    ['Site visit',format(p.tasks[0].start)],
    ['Proposed',format(p.tasks[0].start)],
    ['Review in Hub',stageOrigin+'/admin/drive'],
    ['Client',link('client',p.clientId)],
    ...p.vendors.map((v,i)=>['Vendor '+(i+1),link('vendor',v.id)]),
    ['Edit B6 only','Use YYYYMMDD. The owner reviews the proposed date in the Hub.']
  ];
}
export function readProposal(text,expected){
  // These two columns never contain quotes, commas or line breaks. Reject
  // additional data instead of trying to interpret a user-modified schema.
  const cells=text.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/).map(row=>row.split(','));
  // Read the original layout until the next approved revision. Never
  // rewrite a working Sheet just to shorten the first column.
  if(cells[0][0]==='TERRANODE STAGING'){
    expected=structuredClone(expected);
    expected[0][0]='TERRANODE STAGING';
    expected[3][0]='Schedule revision';
    expected[4][0]='Site visit YYYYMMDD';
    expected[5][0]='Proposed YYYYMMDD';
    expected.at(-1)[1]='The owner reviews each proposed date in the Hub.';
  }
  requireThat(cells.length===expected.length&&cells.every((row,i)=>row.length===2&&
    row[0]===expected[i][0]&&(i===5||row[1]===expected[i][1])),412,'The Sheet layout changed. Restore the exported cells and edit B6 only.');
  const value=cells[5][1],date=dayString(value);
  requireThat(/^20\d{6}$/.test(value)&&Number.isFinite(Date.parse(date))&&
    new Date(date).toISOString().slice(0,10)===date,412,'Enter a valid visit date in B6 as YYYYMMDD.');
  return value===expected[4][1]?null:date;
}

const check=checkSheet;
export async function syncWorkbook(db,request,saved,p,trial){
  const key=bookKey(p.id,trial.edition);
  const parent=saved.get(itemKey('project',p.id)).file_id;
  const expected=scheduleRows(p,trial.edition,parent);
  const current=saved.get(key);
  const get=id=>request('files/'+id+'?fields='+fields);
  let file,created=false;
  if(current)file=await get(current.file_id);
  else{
    const q="trashed=false and appProperties has { key='tn' and value='"+key+"' }";
    const list=await request('files?spaces=drive&pageSize=2&q='+encodeURIComponent(q)+'&fields=nextPageToken,incompleteSearch,files('+fields+')');
    requireThat(!list.incompleteSearch&&!list.nextPageToken&&list.files?.length<=1,412,mismatch);
    file=list.files[0];
    if(!file){
      const meta={name:'TN - 00 - Open project - '+p.code+' - v'+trial.edition,mimeType:mime,
        description:expected[1][1],parents:[parent],appProperties:{tn:key}};
      const b=randomUUID();
      const body=['--'+b,'Content-Type: application/json; charset=UTF-8','',JSON.stringify(meta),
        '--'+b,'Content-Type: text/csv; charset=UTF-8','',expected.map(r=>r.join(',')).join('\r\n'),'--'+b+'--',''].join('\r\n');
      file=await request('files?uploadType=multipart&fields='+fields,{method:'POST',body,headers:{'Content-Type':'multipart/related; boundary='+b}},true);
      created=true;
    }
  }
  check(file,key,parent,current?.file_id);
  // Native conversion can advance the version after a successful create.
  // Retry one read of that same new ID. Existing edits must still fail
  // closed if the version changes during a read or approval.
  let csv;
  for(let attempt=0;attempt<2;attempt++){
    csv=await request('files/'+file.id+'/export?mimeType=text%2Fcsv',{},false,true);
    const after=await get(file.id);
    check(after,key,parent,file.id);
    if(after.version===file.version)break;
    requireThat(created&&attempt===0,409,stale);
    file=after;
  }
  const proposal=readProposal(csv,expected);
  // Move the previous revision to history only after its successor is
  // confirmed. Never upload over a Sheet that a person might be editing.
  if(trial.edition>1&&!current){
    const oldKey=bookKey(p.id,trial.edition-1);
    const old=saved.get(oldKey)?.file_id;
    const history=saved.get(itemKey('job',p.id,'history')).file_id;
    requireThat(validId(old),412,mismatch);
    let prior=await get(old);
    if(prior.parents?.[0]!==history){
      check(prior,oldKey,parent,old);
      prior=await request('files/'+old+'?addParents='+history+'&removeParents='+parent+'&fields='+fields,
        {method:'PATCH',body:'{}',headers:{'Content-Type':'application/json'}});
    }
    check(prior,oldKey,history,old);
  }
  await db.transaction(async tx=>{
    const row=await one(tx,`INSERT INTO drive_items(item_key,file_id,fingerprint) VALUES($1,$2,$3)
      ON CONFLICT(item_key) DO UPDATE SET fingerprint=$3 WHERE drive_items.file_id=$2 RETURNING item_key`,
      [key,file.id,hash(csv)]);
    requireThat(row,412,mismatch);
    requireThat(await one(tx,`UPDATE drive_rehearsal SET proposal=$1,file_version=$2
      WHERE project=$3 AND edition=$4 RETURNING id`,[proposal,file.version,p.id,trial.edition]),409,stale);
  });
  return {proposal,version:file.version};
}
