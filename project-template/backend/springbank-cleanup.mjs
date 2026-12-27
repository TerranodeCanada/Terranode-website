// One authorised owner rehearsal. No account creation, permission overrides,
// general record selector or Drive deletion. Ordinary revocation must run first.
import {isDeepStrictEqual as same} from 'node:util';
import {ownerEmail} from '../access-data.mjs';
import {blankLine} from '../model.mjs';
import {one,rows,loadWorkspace,persist,audit} from './database.mjs';
import {actor,hash,ownerFresh,requireThat,stale} from './rules.mjs';
import {pilotMailbox} from './project-chat.mjs';
import {filingPlan} from './drive-plan.mjs';
import {liveWorkspacePlan} from './drive-workspace.mjs';

export const vendorId='0fa37b58-32c4-4d5d-adef-895dccd5b806';
export const marker='Springbank walkthrough 0fa37b58';
export const messages={
  visitor:'[Springbank demo 0fa37b58] Client test. Can you confirm the schedule?',
  owner:'[Springbank demo 0fa37b58] Team test. Schedule confirmed. No work or payment is due.'
};
export const sampleLines=()=>['9e79cc8b-a2d0-4033-a096-b2c5e061d7dc','cb0c4baa-618a-4356-bee0-bc88105e77a4']
  .map((id,i)=>({...blankLine(i),id,name:marker+' '+(i+1),quote:false}));
export const sampleVendor=email=>({id:vendorId,kind:'vendor',name:marker,email});
export const sampleWork=p=>({id:vendorId,name:marker,active:true,scope:'Demo only • two assigned tasks',
  notes:'No actual work or payment.',taskIds:p.tasks.slice(3,5).map(t=>t.id),invoices:[]});

const match=value=>requireThat(value,409,'Walkthrough changed. Check the demo before cleanup.');
function folderKeys(job,contacts){
  const plan=filingPlan({projects:[job],contacts,entries:[]},true);
  liveWorkspacePlan(plan,job);
  return plan;
}
export async function clearWalkthrough(tx,p,{project,revision,conversation},expectedMailbox=pilotMailbox){
  requireThat(p.audience==='owner'&&p.email===ownerEmail,403);
  ownerFresh(p);
  const before=await loadWorkspace(tx,true);
  requireThat(before.revision===revision,409,stale);
  const job=before.projects.find(j=>j.id===project);
  match(job?.code==='TN-DEMO-SPRINGBANK'&&job.name==='Springbank Node · Demo'&&!job.archivedOn);
  const buyer=before.contacts.find(c=>c.id===job.clientId);
  match(buyer?.kind==='client'&&buyer.name==='Club Nomad'&&hash(buyer.email)===expectedMailbox);
  const contact=before.contacts.find(c=>c.id===vendorId);
  match(contact&&same(job.vendors,[sampleWork(job)])&&!job.portalGrants?.length);
  const {accessHistory,portalAccount,...rest}=contact;
  match(same(rest,sampleVendor(buyer.email))&&(!portalAccount||portalAccount.state==='revoked'));
  match(!before.projects.some(j=>j.id!==project&&JSON.stringify(j).includes(vendorId))&&
    !before.entries.some(e=>JSON.stringify(e).includes(vendorId)));
  const expected=sampleLines();
  match(job.lines.length===2&&job.lines.every(({priceOrder,cat,...line})=>
    expected.some(s=>s.id===line.id&&same({...line,cat:s.cat},s))));
  match(!await one(tx,'SELECT 1 FROM grants WHERE project=$1',[project]));
  const accounts=await rows(tx,'SELECT id,kind,state,email FROM accounts WHERE profile=$1 FOR UPDATE',[vendorId]);
  match(accounts.length<=1&&accounts.every(a=>a.state==='revoked'&&a.kind==='vendor'&&a.email===buyer.email));
  const book=await one(tx,'SELECT pending,problem FROM drive_masters WHERE project=$1 FOR UPDATE',[project]);
  match(book&&!book.pending&&!book.problem);
  const thread=await one(tx,'SELECT id,thread,original,draft,busy FROM business_threads WHERE title=$1 FOR UPDATE',[marker]);
  if(thread){
    match(thread.thread===conversation&&!thread.original&&!thread.draft&&!thread.busy);
    await tx.query('DELETE FROM business_threads WHERE id=$1',[thread.id]);
  }
  let cleared=0;
  const requests=await rows(tx,`SELECT id FROM website_requests WHERE project=$1 AND profile=$2 AND email=$3
    AND account IS NOT NULL AND created_at >= '2026-12-27T10:27:00Z' FOR UPDATE`,[project,buyer.id,buyer.email]);
  match(requests.length<=1);
  for(const {id} of requests){
    const chat=await rows(tx,'SELECT id,author,body FROM website_messages WHERE request=$1 FOR UPDATE',[id]);
    match(chat.length<=2&&chat.every(m=>messages[m.author]===m.body));
    await tx.query('DELETE FROM website_messages WHERE request=$1 AND id=ANY($2::text[])',[id,chat.map(m=>m.id)]);
    await tx.query('DELETE FROM website_requests WHERE id=$1',[id]);
    cleared+=chat.length;
  }
  const next=structuredClone(before),clean=next.projects.find(j=>j.id===project);
  clean.lines=[];clean.vendors=[];
  next.contacts=next.contacts.filter(c=>c.id!==vendorId);
  const keep=folderKeys(clean,next.contacts);
  const keys=[...folderKeys(job,before.contacts).keys()].filter(k=>!keep.has(k));
  const files=await rows(tx,'DELETE FROM drive_items WHERE item_key=ANY($1::text[]) RETURNING file_id', [keys]);
  await persist(tx,before,next);
  await tx.query("DELETE FROM accounts WHERE profile=$1 AND state='revoked'",[vendorId]);
  await tx.query("DELETE FROM contacts WHERE id=$1 AND body->>'name'=$2",[vendorId,marker]);
  await audit(tx,actor(p),'demo.cleanup',project,next.revision);
  return {revision:next.revision,cleared,unlinked:!!thread,files:files.map(r=>r.file_id)};
}
