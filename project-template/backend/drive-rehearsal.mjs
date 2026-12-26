import {isDeepStrictEqual} from 'node:util';
import {blankProject,uid,shift} from '../model.mjs';
import {one,rows,loadWorkspace,persist,audit} from './database.mjs';
import {filingPlan,itemKey} from './drive-plan.mjs';
import {workspacePlan,bookKey,workspaceKey,stagingJob} from './drive-workspace.mjs';
import {requireThat,actor,today,stale} from './rules.mjs';

function example(){
  const contacts=['Maple Street Foods','Pine Millwork','Juniper Finishes'].map((name,i)=>({
    id:uid(),name:name+' · Practice',kind:i?'vendor':'client',contact:'Practice only',email:''
  }));
  const p=blankProject(),start=shift(today(),21);
  const jobs=['Site visit','Review millwork','Review finishes'];
  const tasks=jobs.map((name,i)=>({id:uid(),name,start:shift(start,7*i),end:shift(start,7*i),status:'Planned'}));
  const vendors=contacts.slice(1).map((v,i)=>({id:v.id,name:v.name,active:true,taskIds:[tasks[i+1].id],
    scope:tasks[i+1].name,notes:'',invoices:[]}));
  Object.assign(p,{code:'TN-PILOT-'+p.id.slice(0,8).toUpperCase(),name:'Maple Street Café · Practice',
    client:contacts[0].name,site:'Fictional site · Ontario',clientId:contacts[0].id,tasks,vendors});
  return {contacts,projects:[p],entries:[]};
}
const held='The practice records have changed. Review them before removing or updating this job.';
export function checkedProject(data,trial){
  const job=data.projects.find(p=>p.id===trial.project);
  requireThat(job,409,held);
  const {invoiceProfile,...stored}=job;
  requireThat(isDeepStrictEqual(stored,trial.sample.projects[0])&&trial.sample.contacts.every(c=>
    isDeepStrictEqual(data.contacts.find(item=>item.id===c.id),c)),409,held);
  return job;
}
export async function trialStatus(tx){
  const job=await stagingJob(tx);
  const registered=async key=>(await one(tx,'SELECT file_id FROM drive_items WHERE item_key=$1 AND fingerprint IS NOT NULL',[key]))?.file_id;
  const workspace=await registered(workspaceKey);
  if(!job)return {workspace};
  const {project,edition,proposal,file_version}=job;
  const p=job.sample.projects[0];
  const {revision}=await one(tx,'SELECT revision FROM workspace WHERE id=1');
  return {project,code:p.code,edition,proposal,version:file_version,workspace,revision,
    visit:p.tasks[0].start,sheet:await registered(bookKey(project,edition)),folder:await registered(itemKey('project',project))};
}

// A single demonstration, with no external recipients or portal grants.
// All IDs are minted on the server. Never use incoming IDs as a deletion list.
export async function changeTrial(tx,principal,input,worker=null){
  requireThat(principal.audience==='owner',403);
  const state=await one(tx,'SELECT worker FROM drive_sync WHERE id=1 FOR UPDATE');
  requireThat(state.worker===worker,409,'Filing is busy. Try again shortly.');
  const before=await loadWorkspace(tx,true);
  const trial=await stagingJob(tx);
  const action=input.action;
  requireThat(['start','apply','finish'].includes(action));
  if(action==='start'){
    requireThat(!trial&&await one(tx,'SELECT id FROM drive_grant WHERE id=1'),409,stale);
    const sample=example(),id=sample.projects[0].id;
    const data={...before,contacts:[...before.contacts,...sample.contacts],projects:[...before.projects,...sample.projects]};
    await persist(tx,before,data);
    await tx.query('INSERT INTO drive_rehearsal(id,project,sample) VALUES(1,$1,$2)',[id,JSON.stringify(sample)]);
    return audit(tx,actor(principal),'drive.rehearsal.start','staging',data.revision);
  }
  requireThat(trial&&input.project===trial.project&&trial.edition===input.edition&&before.revision===input.revision,409,stale);
  const p=checkedProject(before,trial);
  if(action==='apply'){
    requireThat(worker&&trial.proposal&&input.proposal===trial.proposal&&trial.file_version===input.version,409,stale);
    const data=structuredClone(before);
    const target=data.projects.find(j=>j.id===trial.project);
    const visit=target.tasks[0];
    visit.start=visit.end=trial.proposal;
    const snapshot=trial.sample.projects[0];
    snapshot.tasks[0]=structuredClone(visit);
    await persist(tx,before,data);
    await tx.query('UPDATE drive_rehearsal SET edition=edition+1,sample=$1,proposal=NULL,file_version=NULL WHERE id=1',[JSON.stringify(trial.sample)]);
    return audit(tx,actor(principal),'drive.rehearsal.approve','staging',data.revision);
  }
  const ids=trial.sample.contacts.map(c=>c.id);
  const unrelated=[...before.projects.filter(j=>j.id!==p.id),...before.entries,...before.contacts.filter(c=>!ids.includes(c.id))];
  const references=JSON.stringify(unrelated);
  requireThat(![...ids,p.id].some(id=>references.includes(id))&&
    !(await one(tx,'SELECT id FROM accounts WHERE profile=ANY($1::text[]) LIMIT 1',[ids])),409,held);
  const plan=filingPlan(trial.sample);
  // A previous release can finish its filing pass during a rolling deploy.
  // Include the sample's old summary keys as well as its new index entries.
  const original=[...plan.keys()];
  const keep=workspacePlan(plan,p);
  const keys=[...new Set([...original,...plan.keys()])].filter(k=>!keep.has(k));
  for(let n=1;n<=trial.edition;n++)keys.push(bookKey(p.id,n));
  await tx.query('DELETE FROM drive_items WHERE item_key=ANY($1::text[])',[keys]);
  await tx.query('DELETE FROM drive_rehearsal WHERE project=$1',[p.id]);
  await tx.query('DELETE FROM projects WHERE id=$1',[p.id]);
  await tx.query('DELETE FROM contacts WHERE id=ANY($1::text[])',[ids]);
  await tx.query('UPDATE workspace SET revision=revision+1 WHERE id=1');
  const left=await rows(tx,`SELECT id FROM projects WHERE id=$1 UNION ALL SELECT id FROM contacts WHERE id=ANY($2::text[])
    UNION ALL SELECT file_id FROM drive_items WHERE item_key=ANY($3::text[])`,[p.id,ids,keys]);
  requireThat(!left.length,409,held);
  await audit(tx,actor(principal),'drive.rehearsal.finish','staging',before.revision+1);
}
