import {fixedContent} from './takeoff-sync.mjs';
import {walkthrough} from './drive-walkthrough.mjs';
import {isDeepStrictEqual} from 'node:util';
import {blankProject,blankLine,uid,shift,quoteOptions,optionLabel,optionNumber,proposal} from '../model.mjs';
import {one,rows,loadWorkspace,persist,audit} from './database.mjs';
import {filingPlan,itemKey} from './drive-plan.mjs';
import {workspacePlan,bookKey,workspaceKey,stagingJob,projectSections} from './drive-workspace.mjs';
import {issue,decision,portal} from './operations.mjs';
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
// All sample IDs are generated in staging. Nothing is sent to this address.
const testEmail=id=>'practice-'+id+'@example.invalid';
function priceSample(sample){
  sample.master=true;
  const p=sample.projects[0];
  sample.contacts[0].email=testEmail(p.id);
  const line=(name,scope,qty,rates)=>({...blankLine(16),name,scope,qty,rates,unit:'ea'});
  p.lines=[line('Counter preparation','Both',2,[100,150,0,0,0]),
    ...quoteOptions.map((key,i)=>line(['Laminate top','Oak top','Quartz top','Stone top with brass trim'][i],key,1,[500+i*250,200+i*50,0,0,0]))];
  p.optionTitles={Base:'Laminate',Extended:'Oak',Premium:'Quartz',Signature:'Stone & brass'};
  p.terms='Practice scope only. Includes fabrication and installation.';
}
export async function rememberSample(tx,trial){
  const data=await loadWorkspace(tx,true);
  const {invoiceProfile,...p}=data.projects.find(j=>j.id===trial.project);
  const sample=trial.sample;
  if(sample.anchor)delete p.portalGrants;
  sample.projects=[p];
  sample.contacts=sample.contacts.map(c=>data.contacts.find(row=>row.id===c.id));
  sample.entries=data.entries.filter(r=>r.projectId===p.id);
  await tx.query('UPDATE drive_rehearsal SET sample=$1 WHERE project=$2',[JSON.stringify(sample),p.id]);
}
const held='The practice records have changed. Review them before removing or updating this job.';
// The portal editor adds blank optional fields and an audit trail. These
// alone must not stop filing when a fictional vendor's access has ended.
// The destructive cleanup path always requires the original exact match.
function restoredVendor(actual,expected){
  if(!actual||actual.portalAccount||expected.kind!=='vendor'||
      expected.email!=='sample-'+expected.id+'@example.invalid')return false;
  const copy={...actual};
  for(const key of ['phone','notes','next','followUp'])
    if(!(key in expected)&&copy[key]==='')delete copy[key];
  if(!('accessHistory' in expected)&&Array.isArray(copy.accessHistory))delete copy.accessHistory;
  return isDeepStrictEqual(copy,expected);
}
export function checkedProject(data,trial,strict=false){
  const job=data.projects.find(p=>p.id===trial.project);
  requireThat(job,409,held);
  const {invoiceProfile,...stored}=job;
  if(trial.sample.anchor)delete stored.portalGrants;
  requireThat(isDeepStrictEqual(stored,trial.sample.projects[0])&&trial.sample.contacts.every(c=>{
    const current=data.contacts.find(item=>item.id===c.id);
    return isDeepStrictEqual(current,c)||(!strict&&trial.sample.anchor&&restoredVendor(current,c));
  }),409,held);
  if(trial.sample.master)requireThat(isDeepStrictEqual(data.entries.filter(r=>r.projectId===job.id),trial.sample.entries),409,held);
  return job;
}
// Advance only the movement portion of the practice cleanup guard. Never
// adopt financial, scope, profile or other changes into the test fixture.
export async function captureRowMove(tx,data,id,snapshot){
  const trial=snapshot||await stagingJob(tx);
  if(!trial?.sample.master||trial.project!==id)return;
  const p=data.projects.find(j=>j.id===id),saved=trial.sample.projects[0];
  if(!p?.code.startsWith('TN-PILOT-')||isDeepStrictEqual(p.lines,saved.lines)&&isDeepStrictEqual(p.activity,saved.activity))return;
  if(fixedContent({lines:p.lines},[])!==fixedContent({lines:saved.lines},[]))return;
  const candidate=structuredClone(trial),next=candidate.sample.projects[0];
  next.lines=p.lines;
  // Undo can also remove a movement entry. Only the matching prefix may differ.
  const [long,short]=p.activity.length>=saved.activity.length?[p.activity,saved.activity]:[saved.activity,p.activity];
  const count=long.length-short.length;
  if(isDeepStrictEqual(short,long.slice(count))&&long.slice(0,count).every(a=>
    /^(Moved |Reordered )/.test(a.label)&&Object.keys(a).every(k=>k==='label'||k==='date')))next.activity=p.activity;
  checkedProject(data,candidate);
  await tx.query('UPDATE drive_rehearsal SET sample=$1 WHERE project=$2',[JSON.stringify(candidate.sample),id]);
  trial.sample=candidate.sample;
}

// Permit the regular Hub invoice editor on an attached practice job only.
// Keep the deletion guard intact for scope, profile and unrelated edits.
export async function capturePracticeBilling(tx){
  const trial=await stagingJob(tx);
  if(!trial?.sample.anchor)return;
  const data=await loadWorkspace(tx,true);
  const current=data.projects.find(j=>j.id===trial.project);
  const stored=trial.sample.projects[0];
  if(!current||isDeepStrictEqual(current.invoices,stored.invoices)&&
    isDeepStrictEqual(current.invoiceDrafts,stored.invoiceDrafts))return;
  requireThat(current.invoices.every(i=>i.ref.startsWith('INV-'+stored.code+'-')&&/practice|test/i.test(i.label)),
    409,'Include “Practice” in each fictional invoice label.');
  const updated=structuredClone(stored);
  for(const field of ['activity','invoices','invoiceDrafts']){
    if(current[field]===undefined)delete updated[field];
    else updated[field]=current[field];
  }
  trial.sample.projects=[updated];
  checkedProject(data,trial);
  await rememberSample(tx,trial);
}

export async function trialStatus(tx){
  const job=await stagingJob(tx);
  const registered=async key=>(await one(tx,'SELECT file_id FROM drive_items WHERE item_key=$1 AND fingerprint IS NOT NULL',[key]))?.file_id;
  const workspace=await registered(workspaceKey);
  const sections=await Promise.all(projectSections.map(async ([key,label])=>({
    label,folder:await registered(itemKey('layout',key))
  })));
  if(!job)return {workspace,sections};
  const {project,edition,proposal,file_version}=job;
  const p=job.sample.projects[0];
  const {revision}=await one(tx,'SELECT revision FROM workspace WHERE id=1');
  const choices=job.sample.master?p.quotes.filter(q=>q.status==='Pending')
    .sort((a,b)=>optionNumber(a.option)-optionNumber(b.option))
    .map(q=>({ref:q.ref,option:optionNumber(q.option)+' · '+optionLabel(q),total:q.total})):undefined;
  return {project,sections,walkthrough:!!job.sample.anchor,complete:p.phase==='Complete',master:!!job.sample.master,choices,code:p.code,edition,proposal,version:file_version,workspace,revision,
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
  requireThat(['start','startMaster','apply','practiceChoice','practiceComplete','practiceReopen','finish'].includes(action));
  if(action==='start'||action==='startMaster'){
    requireThat(!trial&&await one(tx,'SELECT id FROM drive_grant WHERE id=1'),409,stale);
    const sample=example(),id=sample.projects[0].id;
    if(action==='startMaster'){
      priceSample(sample);
      if(input.source){
        const source=before.projects.find(j=>j.id===input.source);
        requireThat(source&&input.revision===before.revision&&
          !await one(tx,"SELECT id FROM accounts WHERE profile=$1 AND state<>'revoked'",[source.clientId]),409,stale);
        walkthrough(sample,source,before.contacts.find(c=>c.id===source.clientId));
      }
    }
    const data={...before,contacts:[...before.contacts,...sample.contacts],projects:[...before.projects,...sample.projects]};
    await persist(tx,before,data,!!sample.master);
    await tx.query('INSERT INTO drive_rehearsal(id,project,sample) VALUES(1,$1,$2)',[id,JSON.stringify(sample)]);
    if(sample.master){
      const project=sample.projects[0];
      const [reviewed,...alternatives]=quoteOptions.map(option=>proposal({...project,option}));
      await issue(tx,data,{project:id,reviewed,alternatives},principal);
      await rememberSample(tx,{project:id,sample});
    }
    return audit(tx,actor(principal),'drive.rehearsal.start','staging',data.revision);
  }
  requireThat(trial&&input.project===trial.project&&trial.edition===input.edition&&before.revision===input.revision,409,stale);
  const p=checkedProject(before,trial,action==='finish');
  if(action==='practiceComplete'||action==='practiceReopen'){
    const close=action==='practiceComplete';
    requireThat(trial.sample.master&&p.code.startsWith('TN-PILOT-')&&!p.archivedOn&&
      p.phase===(close?'Planning':'Complete'),409,held);
    const data=structuredClone(before);
    data.projects.find(j=>j.id===p.id).phase=close?'Complete':'Planning';
    await persist(tx,before,data);
    await rememberSample(tx,trial);
    return audit(tx,actor(principal),'drive.rehearsal.phase','staging',data.revision);
  }
  if(action==='practiceChoice'){
    // Only a mark on the server-created sample permits this simulation.
    // The temporary membership and its grant never exist outside this transaction.
    const anchor=trial.sample.anchor;
    const person=anchor?trial.sample.viewer:trial.sample.contacts[0];
    const quote=p.quotes.find(q=>q.ref===input.ref&&q.status==='Pending');
    requireThat(trial.sample.master&&(anchor?anchor.client===p.clientId:person.id===p.clientId)&&person.email===testEmail(p.id)&&
      !person.portalAccount&&quote&&quote.total===input.total&&p.code.startsWith('TN-PILOT-')&&
      !await one(tx,"SELECT id FROM accounts WHERE profile=$1 AND state<>'revoked'",[p.clientId]),409,held);
    // The practice buyer is a distinct fictional person. Only this locked
    // transaction sees it, and the original profile is restored before commit.
    let original;
    if(anchor){
      original=(await one(tx,'SELECT body FROM contacts WHERE id=$1 FOR UPDATE',[p.clientId])).body;
      requireThat(original.kind==='client'&&original.id===anchor.client&&person.id!==original.id,409,held);
      await tx.query('UPDATE contacts SET body=$1 WHERE id=$2',
        [JSON.stringify({...original,people:[...(original.people||[]),person]}),p.clientId]);
    }
    const id=uid(),client={audience:'portal',issuer:'staging-practice',subject:id,email:person.email};
    await tx.query(`INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject)
      VALUES($1,$2,$5,'client',$3,'active',$4,'staging-practice',$1)`,[id,person.id,person.email,today(),p.clientId]);
    await tx.query('INSERT INTO grants(project,account,last_day,quotes,invoices,decide) VALUES($1,$2,$3,true,true,true)',[p.id,id,today()]);
    const {rows}=await portal(tx,client,'client',p.id);
    requireThat(rows.length===1&&rows[0].view.quotes.some(q=>q.ref===input.ref&&q.canDecide),409,held);
    await decision(tx,client,{project:p.id,ref:quote.ref,total:quote.total,decision:'Accepted'});
    await tx.query('DELETE FROM grants WHERE account=$1',[id]);
    await tx.query("UPDATE accounts SET state='revoked' WHERE id=$1",[id]);
    if(anchor)await tx.query('UPDATE contacts SET body=$1 WHERE id=$2',[JSON.stringify(original),p.clientId]);
    trial.sample.account=id;
    await rememberSample(tx,trial);
    return audit(tx,actor(principal),'drive.rehearsal.choice','staging',before.revision+1);
  }
  if(action==='apply'){
    requireThat(!trial.sample.master,409,held);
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
  requireThat(!await one(tx,'SELECT account FROM grants WHERE project=$1 LIMIT 1',[p.id]),409,
    'Remove portal access for the practice project before cleanup.');
  const ids=trial.sample.contacts.map(c=>c.id);
  const practiceEntries=trial.sample.entries.map(r=>r.id);
  const unrelated=[...before.projects.filter(j=>j.id!==p.id),...before.entries.filter(r=>!practiceEntries.includes(r.id)),...before.contacts.filter(c=>!ids.includes(c.id))];
  const references=JSON.stringify(unrelated);
  if(trial.sample.master){
    await tx.query('DELETE FROM drive_masters WHERE project=$1',[p.id]);
    await tx.query('DELETE FROM quotes WHERE project=$1',[p.id]);
    if(trial.sample.account)await tx.query("DELETE FROM accounts WHERE id=$1 AND profile=$2 AND issuer='staging-practice' AND state='revoked'",[trial.sample.account,p.clientId]);
    await tx.query('DELETE FROM entries WHERE id=ANY($1::text[])',[practiceEntries]);
  }
  requireThat(![...ids,p.id,...practiceEntries].some(id=>references.includes(id))&&
    !(await one(tx,'SELECT id FROM accounts WHERE profile=ANY($1::text[]) LIMIT 1',[ids])),409,held);
  const anchor=trial.sample.anchor;
  const buyer=anchor&&before.contacts.find(c=>c.id===anchor.client);
  if(anchor)requireThat(buyer?.id===p.clientId&&before.projects.some(j=>j.id===anchor.source&&j.clientId===buyer.id),409,held);
  const plan=filingPlan(buyer?{...trial.sample,contacts:[...trial.sample.contacts,buyer]}:trial.sample);
  // A previous release can finish its filing pass during a rolling deploy.
  // Include the sample's old summary keys as well as its new index entries.
  const original=[...plan.keys()];
  const keep=workspacePlan(plan,p,trial.sample.master);
  if(anchor){
    // Reuse the client's existing Drive profile and 02 - Projects folder.
    // Remove only keys owned by this job, never another assignment.
    const other=filingPlan({...before,projects:before.projects.filter(j=>j.id!==p.id)});
    for(const k of other.keys())keep.add(k);
  }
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
