import {randomUUID} from 'node:crypto';
import {ownerEmail} from '../access-data.mjs';
import {photoAlbum,saveProject} from '../hub-data.mjs';
import {one,rows,loadWorkspace,persist,audit} from './database.mjs';
import {hash,requireThat,actor,today} from './rules.mjs';
import {logEvent} from './outreach.mjs';
import {validDraft,validThread} from './business-mail.mjs';
import {portfolio} from './portfolio-catalog.mjs';

// Pin the reviewed private file. No mailbox IDs, personal details or Drive IDs in source.
const pin='4bcc221148aaf8626f57166d7c94baf091bdc8372d6aa50135fcb3bee7258dea';
const practiceProject='53a9a1b6-5dca-4154-b715-e25681e333b3';
const practiceClient='7b99c678-669c-41c1-a94a-37429c3f3c75';
const check=(ok,m)=>requireThat(ok,409,m);

async function reviewedPractice(tx,before){
  const practice=before.projects.find(p=>p.id===practiceProject);
  const c=before.contacts.find(c=>c.id===practiceClient);
  check(practice?.code==='BD-532F4F23'&&practice.clientId===c?.id&&c?.name==='Maya Brooks'&&
    !practice.quotes.length&&!practice.invoices.length&&!practice.vendors?.length&&
    !before.entries.some(e=>e.projectId===practice.id||e.clientId===c.id),'Review the rehearsal project first.');
  check(before.projects.filter(p=>p.id!==practice.id).length===2&&
    before.projects.filter(p=>p.id!==practice.id).every(p=>['PRJ-0001','TN-PILOT-D198C072'].includes(p.code)&&
    before.contacts.some(c=>c.id===p.clientId&&c.name==='Club Nomad')),'Project list changed. Review before importing.');
  const used=await one(tx,`SELECT 1 FROM grants WHERE project=$1 UNION SELECT 1 FROM accounts WHERE profile=$2
    UNION SELECT 1 FROM website_requests WHERE project=$1 OR profile=$2 UNION SELECT 1 FROM drive_rehearsal WHERE project=$1
    UNION SELECT 1 FROM drive_masters WHERE project=$1 AND pending IS NOT NULL`,[practice.id,c.id]);
  check(!used,'The rehearsal has access, inquiries or outstanding edits. Review before removing.');
  const sources=await rows(tx,'SELECT id,source_key FROM bd_relationships');
  check(sources.length===5&&sources.every(s=>/^practice:[0-4]$/.test(s.source_key)),'Business Development changed. Review before importing.');
  check(!(await one(tx,'SELECT 1 FROM bd_opportunities WHERE (project IS NOT NULL AND project<>$1) OR (client IS NOT NULL AND client<>$2)',[practice.id,c.id])),
    'The rehearsal has other client links.');
  return {practice,c};
}

export async function importPreview(tx){
  const before=await loadWorkspace(tx,false);
  const list=before.projects.map(p=>p.code+' · '+p.name);
  try{
    const {practice}=await reviewedPractice(tx,before);
    return {keep:list.filter(x=>!x.startsWith(practice.code)),remove:practice.name};
  }catch(err){
    if(err.status!==409)throw err;
    return {keep:list,blocked:err.message};
  }
}

async function removeRehearsal(tx,before){
  const {practice,c}=await reviewedPractice(tx,before);
  const backup={};
  for(const t of ['bd_activity','bd_relationships','bd_opportunities','bd_state'])backup[t]=await rows(tx,'SELECT * FROM '+t);
  for(const [t,col,id] of [['projects','id',practice.id],['contacts','id',c.id],['drive_masters','project',practice.id]])
    backup[t]=await rows(tx,'SELECT * FROM '+t+' WHERE '+col+'=$1',[id]);
  await tx.query("DELETE FROM bd_opportunities WHERE relationship IN (SELECT id FROM bd_relationships WHERE source_key LIKE 'practice:%')");
  await tx.query("DELETE FROM bd_relationships WHERE source_key LIKE 'practice:%'");
  // Retain the original audit trail. The private staging snapshot is recoverable.
  await tx.query('DELETE FROM drive_masters WHERE project=$1',[practice.id]);
  await tx.query('DELETE FROM projects WHERE id=$1',[practice.id]);
  await tx.query('DELETE FROM contacts WHERE id=$1',[c.id]);
  await tx.query("UPDATE bd_state SET sheet=NULL,problem=NULL,last_sync=NULL,sync=sync-'base'-'retryAt'-'failures' WHERE id=1");
  return backup;
}
export function importedProjects(input,albums,before){
  const after=structuredClone(before);
  after.projects=after.projects.filter(p=>p.id!==practiceProject);
  after.contacts=after.contacts.filter(c=>c.id!==practiceClient);
  const directory={},seen=new Set();
  for(const x of [...portfolio,{...input.pending,path:'garthdale'}].reverse()){
    const historical=x.path!=='garthdale';
    const album=albums?.[x.path];
    const shared=['alai-node-i','bluegrass-node'].includes(x.path)&&/^https:\/\/photos\.google\.com\/share\/[A-Za-z0-9_-]{70}$/.test(album);
    check((shared||album&&photoAlbum(album)===album)&&!seen.has(album),'Check Photos link for '+x.name);
    seen.add(album);
    const client=historical?'Client to confirm · '+x.name:x.client;
    const result=saveProject(after.projects,after.contacts,{name:x.name,code:x.code,site:x.site,client,
      clientEmail:x.clientEmail,folder:x.folder||input.folders[x.path],phase:historical?'Complete':'Planning'});
    check(!result.error,result.error);
    const p=result.item;
    p.id=input.jobs[x.path];
    directory[x.path]=p.id;
    if(shared)p.originalAlbum=album;
    else p.photoAlbum=album;
    if(historical){
      p.portfolioPath=x.path;p.archivedOn=today();p.closeout=x.scope;
      p.activity=[{date:today(),label:'Imported from Terranode.ca · completion date unconfirmed'}];
    }else{
      p.sourceQuote={sheet:x.sheet,ref:x.ref,scope:x.scope};
      p.activity=[{date:today(),label:'Prior proposal · '+x.ref+' · awaiting reply per owner'}];
    }
  }
  return {after,directory};
}
export async function prepare(tx,p,b){
  requireThat(p?.audience==='owner'&&p.email===ownerEmail&&b.confirm===true,403);
  const state=await one(tx,'SELECT revision FROM bd_state WHERE id=1 FOR UPDATE');
  if(await one(tx,'SELECT 1 FROM staging_handover WHERE id=1'))return {replay:true};
  check(state.revision===b.revision&&typeof b.raw==='string'&&hash(b.raw)===pin,'Reopen the approved import and check its version.');
  const input=JSON.parse(b.raw),g=input.pending;
  const before=await loadWorkspace(tx,true);
  const {after,directory}=importedProjects(input,b.albums,before);
  const backup=await removeRehearsal(tx,before);
  await tx.query('INSERT INTO staging_handover(id,before_state,directory) VALUES (1,$1,$2)',[JSON.stringify(backup),JSON.stringify(directory)]);
  await persist(tx,before,after);
  const job=after.projects.find(x=>x.id===directory.garthdale);
  const lead=randomUUID(),notes='Owner reported quote sent · awaiting reply. Original reference '+g.ref+'. Verify scope and expiry before reissuing.';
  await tx.query("INSERT INTO bd_relationships(id,source_key,body) VALUES ($1,'import:proposal',$2)",[lead,JSON.stringify({
    organization:randomUUID(),contact:randomUUID(),name:g.client,person:g.client,email:g.clientEmail,role:'Owner',stage:'Researched',
    status:'Relationship established',origin:'Project workbook',priority:'Normal',people:[],location:'Pickering',sector:'Residential',
    owner:'Team Terranode',action:'Awaiting reply',due:'',notes})]);
  await tx.query('INSERT INTO bd_opportunities(id,relationship,client,body) VALUES ($1,$2,$3,$4)',[randomUUID(),lead,job.clientId,JSON.stringify({
    name:g.name,stage:'Proposal',proposalJob:job.id,role:'Owner',address:g.site,unit:'',buyer:g.client,email:g.clientEmail,scope:g.scope,owner:'Team Terranode',
    next:'Awaiting reply',cents:null,timeline:'',discovery:'',notes})]);
  for(const r of input.threads){
    check(validDraft(r.original)&&validThread(r.thread)&&!!r.title,'Check the reviewed conversation list.');
    await tx.query("INSERT INTO business_threads(id,title,thread,original,subject) VALUES ($1,$2,$3,$4,'')",[randomUUID(),r.title,r.thread,r.original]);
  }
  await logEvent(tx,actor(p),'import',job.id,{completed:portfolio.length,linked:input.threads.length});
  await audit(tx,actor(p),'staging.prepare','portfolio',after.revision);
  return {hub:true};
}
