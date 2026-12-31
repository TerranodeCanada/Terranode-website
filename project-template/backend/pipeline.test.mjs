import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,one} from './database.mjs';
import {seed,localAuth} from './test-data.mjs';
import {changeCRM,readCRM} from './outreach.mjs';
import {day,matchClients} from './outreach-model.mjs';
import {shift} from '../model.mjs';
import {itemKey} from './drive-plan.mjs';
import {approved,waiting,referralTotals,matchesForJob,weekSummary,stageAge,needsReview} from './pipeline-model.mjs';

test('Toronto weeks credit the original source once per job and keep unknown values blank',()=>{
  const today='2027-01-04'; // Monday
  const cafe={id:'cafe',stage:'Awarded',relationship:'r',project:'job',referral:true,created_at:'2027-01-04T04:59Z',awarded:today};
  const direct={id:'direct',relationship:'web',created_at:'2027-01-04T05:00Z'};
  const data={leads:[{id:'web',inquiry:'i'}],inquiries:[{id:'i',created_at:direct.created_at}],
    deals:[cafe,direct],milestones:[{job:'job',date:today},{job:'job',date:today},{job:'other',date:'2027-01-05'},
      {visit:'cafe',date:today},{visit:'cafe',date:today},{job:'job',date:'2027-01-02'}]};
  const {monday,end,rows}=weekSummary(data,today);
  assert.deepEqual([monday,end],[today,'2027-01-10']);
  assert.deepEqual(rows.map(r=>[r.source,r.inquiries.length,r.visits.length,r.proposals.length,r.awards.length]),
    [['Referral',0,1,1,1],['Website',1,0,0,0]]);
  const prior=weekSummary(data,today,-1);
  assert.equal(prior.monday,'2026-12-28');
  assert.deepEqual(prior.rows[0].inquiries,[cafe]);
  assert.deepEqual(prior.rows[0].proposals,[cafe]);
  assert.deepEqual(referralTotals(data.deals),{count:1,won:1,known:0,total:0});
  assert.equal(stageAge(direct,today),null);
  assert.ok(!needsReview(direct,today));
  assert.ok(needsReview({...direct,stageSince:'2026-12-21'},today));
  assert.equal(matchClients([{name:'Oak'},{name:'Oak'}],'Oak','').length,2);
});

test('a studio referral tracks only the payer’s project and reuses it after award',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await migrate(db);await seed(db);
  const owner=localAuth.local({audience:'owner'},{});
  const read=()=>db.transaction(tx=>readCRM(tx,owner));
  const change=body=>db.transaction(tx=>changeCRM(tx,owner,body));
  const save=async(action,id,extra={})=>change({action,id,request:uuid(),confirm:true,revision:(await read()).revision,...extra});
  const studio=(await save('practice')).id;
  const original=await read(),[project,other]=original.projects;
  const date=day();
  const fields={name:'Café fit-out',owner:'Team',role:'Designer',stage:'Discovery',buyer:'Café',address:'Practice Street',
    next:'Call operator',nextDate:shift(date,3),scope:'Private review',amount:'21500.05'};
  const {id}=await save('referral',studio,fields);
  const get=async()=> (await read()).deals.find(d=>d.id===id);
  const step=async()=> (await read()).focus.items.find(a=>a.deal===id);
  assert.equal((await step()).bucket,'Later');
  await assert.rejects(save('moveStage',id,{stage:'Awarded'}),{status:400});
  await assert.rejects(save('moveStage',id,{stage:'Site visit',nextDate:'2027-02-29'}),{status:400});
  await assert.rejects(save('moveStage',id,{stage:'Site visit',confirm:false}),{status:400});
  await save('moveStage',id,{stage:'Site visit',nextDate:date,next:'Site walk'});
  assert.equal((await step()).bucket,'Today');
  assert.equal((await step()).kind,'commitment');
  assert.equal((await get()).stageSince,date);
  assert.equal((await read()).milestones.filter(m=>m.visit===id).length,1);
  await save('moveStage',id,{stage:'Proposal',nextDate:date,next:'Check decision'});
  await save('linkClient',id,{client:project.client});
  assert.equal((await get()).relationship,studio);
  assert.equal((await get()).buyer,original.clients.find(c=>c.id===project.client).name);
  assert.ok(!(await read()).leads.find(c=>c.id===studio).client);
  await assert.rejects(save('trackQuote',id,{project:other.id}),{status:400});
  await save('trackQuote',id,{project:project.id});
  await save('detachQuote',id);
  assert.ok(!(await get()).proposalJob);
  await save('trackQuote',id,{project:project.id});
  for(const [ref,issued,kind] of [['v1',date,'Superseded'],['v2',shift(date,-8),'Pending'],['v3',date,'Pending']]){
    const snapshot={ref,option:'Base',date:issued,total:2511111,validity:7,notes:'private quote detail',rates:'private rates'};
    await db.query("INSERT INTO quotes(project,ref,snapshot,issued_by,status) VALUES($1,$2,$3,'owner',$4)",
      [project.id,ref,JSON.stringify(snapshot),kind]);
  }
  const current=await get();
  assert.ok(waiting(current));
  assert.equal(current.offers.length,2);
  assert.equal(current.offers.find(q=>q.ref==='v2').status,'Expired');
  assert.doesNotMatch(JSON.stringify(await read()),/private quote detail|private rates/);
  assert.equal(current.stage,'Proposal');
  await db.query(`INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject)
    VALUES('client','p',$1,'client','demo@example.com','active','','fixture','client')`,[project.client]);
  await db.query("UPDATE quotes SET status='Accepted',decided_by='client',decided_day=$1,decided_at=now() WHERE ref='v3'",[date]);
  assert.equal((await step()).kind,'decision');
  assert.equal((await get()).project,null);
  await assert.rejects(save('award',id,{acceptedRef:'v1'}),{status:409});
  await save('award',id,{acceptedRef:'v3'});
  assert.equal((await step()).kind,'handoff');
  await assert.rejects(save('project',id),{status:400});
  await assert.rejects(save('link',id,{project:other.id}),{status:400});
  const confirm={action:'link',id,project:project.id,request:uuid(),revision:(await read()).revision,confirm:true};
  await change(confirm);
  assert.ok((await change(confirm)).replay);
  assert.equal((await save('linkClient',id,{client:project.client})).client,project.client);
  assert.equal((await save('link',id,{project:project.id})).project,project.id);
  await assert.rejects(save('detachQuote',id),{status:400});
  const second=(await save('referral',studio,fields)).id;
  await save('linkClient',second,{client:project.client});
  await assert.rejects(save('trackQuote',second,{project:project.id}),{status:400});
  await db.query('INSERT INTO drive_items(item_key,file_id,fingerprint) VALUES($1,$2,$3)',[itemKey('project',project.id),'folder-example','ready']);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM drive_masters WHERE project=$1',[project.id])).n,1);
  await db.query('UPDATE drive_masters SET file_id=$2 WHERE project=$1',[project.id,'book-example']);
  const result=await read(),d=await get();
  assert.ok(!matchesForJob(result,result.deals.find(r=>r.id===second)).some(p=>p.id===project.id));
  assert.equal(result.clients.length,original.clients.length);
  assert.deepEqual(result.hubCounts,original.hubCounts);
  assert.deepEqual([d.folder,d.book,d.project,d.client,d.relationship],['folder-example','book-example',project.id,project.client,studio]);
  assert.deepEqual([d.cents,approved(d).total],[2150005,2511111]);
  assert.deepEqual(referralTotals(result.deals),{count:2,won:1,known:1,total:2511111});
  const [{proposals,awards}]=weekSummary(result,date).rows.filter(r=>r.source==='Referral');
  assert.deepEqual(proposals,[d]);assert.deepEqual(awards,[d]);
  assert.equal(await step(),undefined);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM accounts')).n,1);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM website_messages')).n,0);
});
