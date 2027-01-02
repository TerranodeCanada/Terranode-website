import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,one} from './database.mjs';
import {seed,localAuth} from './test-data.mjs';
import {changeCRM,readCRM} from './outreach.mjs';
import {itemKey} from './drive-plan.mjs';
import {mergePractice,layout,publishRows,additions,syncPractice} from './outreach-sheet.mjs';
import {day,headers,inspectTracker,mailLink,reminder,totals} from './outreach-model.mjs';
import {ownerDestination} from './owner-return.mjs';

const db=new PGlite(),owner=localAuth.local({audience:'owner'},{});
const state=()=>db.transaction(tx=>readCRM(tx,owner));
const commit=b=>db.transaction(tx=>changeCRM(tx,owner,b));
const command=async(action,id,extra={})=>({revision:(await state()).revision,request:uuid(),action,id,confirm:true,...extra});
const save=async(...args)=>commit(await command(...args));
const referral={buyer:'Practice homeowner',email:'practice@example.com',owner:'Team',role:'Architect',
  name:'Toronto studio referral',address:'Example street',scope:'private scope',notes:'do not publish',amount:'175000.05',stage:'Discovery',discovery:day()};
let studio;
before(async()=>{
  await migrate(db);await migrate(db);await seed(db);
  studio=(await save('practice')).id;
});
after(()=>db.close());

test('only the existing owner can read, edit or start a rehearsal, including direct record links',async()=>{
  for(const p of [{...owner,email:'other@example.com'},{...owner,audience:'portal'},null]){
    await assert.rejects(db.transaction(tx=>readCRM(tx,p)),{status:403});
    await assert.rejects(db.transaction(tx=>changeCRM(tx,p,{})),{status:403});
  }
  assert.deepEqual((await state()).hubCounts,{project:2,client:2,vendor:2,form:0});
  const path='/admin/outreach?lead='+studio;
  assert.equal(ownerDestination('?next='+encodeURIComponent(path)),path);
  const review='/admin/outreach?review='+studio;
  assert.equal(ownerDestination('?next='+encodeURIComponent(review)),review);
  for(const unsafe of ['https://example.com/',path+'&url=bad','//example.com/',path+'#bad'])
    assert.equal(ownerDestination('?next='+encodeURIComponent(unsafe)),'/admin');
  assert.equal((await state()).leads.length,5);
  assert.equal((await save('practice')).id,studio);
});
test('a referral survives concurrent confirmation and lost responses, with no invitation or private notes in project data',async()=>{
  const create=await command('referral',studio,referral);
  await assert.rejects(commit({...create,confirm:false}),{status:400});
  const [a,b]=await Promise.all([commit(create),commit(create)]);
  assert.equal(a.id,b.id);
  await assert.rejects(save('project',a.id),{status:400});
  const {client}=await save('client',a.id);
  await save('award',a.id);
  const q=await command('project',a.id);
  const first=await commit(q),again=await commit({...q,request:uuid()});
  assert.equal(again.project,first.project);
  const data=await state();
  const d=data.deals.find(r=>r.id===a.id);
  assert.equal(d.cents,17500005);assert.equal(d.relationship,studio);assert.equal(d.client,client);
  assert.equal(data.leads.find(l=>l.id===studio).client,undefined);
  const project=(await one(db,'SELECT body FROM projects WHERE id=$1',[first.project])).body;
  assert.equal(project.clientId,client);
  assert.doesNotMatch(JSON.stringify(project),/private scope|publish|Alex Chen|Cedar Line/);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM drive_masters')).n,1);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM invitations')).n,0);
  const second=await save('referral',studio,{...referral,name:'Second job',amount:''});
  assert.notEqual(second.id,d.id);
  await assert.rejects(save('client',second.id),{status:400});
  await save('linkClient',second.id,{client});
  const w=await state();assert.deepEqual(totals(w.deals),{value:17500005,unknown:1});
});
test('scope-first review, version checks and address suppression cannot be bypassed',async()=>{
  const r=(await state()).leads.find(r=>r.person==='Avery Park');
  const version=r.version;
  await assert.rejects(save('approve',r.id,{version}),{status:400});
  await save('verify',r.id,{version,reason:'Synthetic permission'});
  await save('approve',r.id,{version});
  const after=async()=> (await state()).leads.find(l=>l.id===r.id);
  assert.equal((await after()).approval.version,version);
  await save('edit',r.id,{version,subject:'Revision',body:'<img src="https://example.com/track">',pdf:r.draft.pdf});
  const changed=await after();
  assert.equal(changed.approval,null);
  assert.equal(changed.draft.draftId,r.draft.draftId);
  assert.notEqual(changed.draft.messageId,r.draft.messageId);
  assert.equal(changed.draft.signature,r.draft.signature);
  assert.equal(changed.history[0].draft.body,r.draft.body);
  await assert.rejects(save('approve',r.id,{version}),{status:409});
  const latest={version:changed.version};
  await save('approve',r.id,latest);
  await save('simulate',r.id,{...latest,event:'Sent'});
  assert.equal((await after()).due,reminder(day()));
  await save('simulate',r.id,{...latest,event:'Auto-reply'});
  assert.ok(!(await after()).reply);
  await save('simulate',r.id,{...latest,event:'Reply'});assert.equal((await after()).due,'');
  await save('simulate',r.id,{...latest,event:'Opt-out'});
  await assert.rejects(save('verify',r.id,{...latest,reason:'Allowed'}),{status:400});
  await assert.rejects(save('new','',{name:'Namesake',email:r.email.toUpperCase(),role:'Designer'}),{status:400});
  const held=(await state()).leads.find(l=>l.stage==='Hold'&&l.person==='Taylor Kim');
  await save('simulate',held.id,{version:held.version,event:'Bounce'});
  assert.equal((await state()).leads.find(l=>l.id===held.id).suppression,'Bounce');
  assert.equal(reminder('2026-12-18',7),'2026-12-29');
});
test('inquiries keep the existing profile and inbound identity, without creating a second directory',async()=>{
  const w=await state(),profile=w.clients[0].id,q=uuid();
  await db.query("INSERT INTO website_requests(id,email,profile,entry,kind,fields) VALUES ($1,'fixture@example.com',$2,'sample','enquiry',$3)",[q,profile,JSON.stringify({name:'Sample owner',idea:'Renovate'})]);
  const first=await save('inquiry',q);
  assert.equal((await save('inquiry',q)).id,first.id);
  assert.equal((await state()).leads.find(l=>l.inquiry===q).client,profile);
  assert.equal((await state()).clients.length,w.clients.length);
});
test('sorted tracker follows stable links, changes notes only and blocks conflicting edits or false approvals',async()=>{
  const records=(await state()).leads.filter(r=>r.draft).map(r=>({id:r.id,body:{...r},deals:[null]}));
  const commands=layout(0,records,'abc');
  const table=commands.find(r=>r.updateCells?.start.sheetId===0).updateCells.rows;
  for(const {values} of table)for(const c of values){
    c.formattedValue=c.userEnteredValue.stringValue;c.hyperlink=c.userEnteredFormat.textFormat.link?.uri;
  }
  const baseline=mergePractice(records,table);
  const sorted=[...table.slice(0,5),...table.slice(5).reverse()];
  const edit=(i,val)=>sorted[5].values[i]={userEnteredValue:{stringValue:val},formattedValue:val};
  edit(22,'Private practice note');
  const target=records.at(-1);
  assert.deepEqual(mergePractice(records,sorted,baseline.base).edits,[target.id]);
  assert.equal(target.body.notes,'Private practice note');
  edit(1,'Approved by user');assert.throws(()=>mergePractice(records,sorted),{status:412});
  edit(1,'Hold');edit(22,'Concurrent change');assert.throws(()=>mergePractice(records,sorted,baseline.base),{status:412});
  assert.throws(()=>mergePractice(records,sorted.slice(0,-1)),{status:412});
});
test('dry run validates headers, includes filtered rows and ignores unrelated drafts',()=>{
  const tid='1a00000000444444',row=headers.map(()=>({formattedValue:''}));
  row[0]={formattedValue:'Example design',hyperlink:mailLink(tid)};row[1].formattedValue='Draft for review';
  row[3]={formattedValue:'Hello',hyperlink:mailLink(tid)};row[6].formattedValue='studio@example.com';
  const input=[[],[],[],[],headers.map(formattedValue=>({formattedValue})),row,[]];
  const results=inspectTracker(input,[{thread_id:tid,draft_id:'d1',subject:'Hello',to:['studio@example.com']},{thread_id:'unrelated'}]);
  assert.equal(results.length,1);assert.equal(results[0].draft,'d1');assert.deepEqual(results[0].issues,[]);
  assert.throws(()=>inspectTracker(input.slice(1)));
});

test('a tracker opt-in is explicit, fictional only and replay-safe even after a missed receipt',async()=>{
  const input={role:'Designer',name:'New practice designer',email:'sample.designer@example.com',tracker:'yes'};
  await assert.rejects(save('new','',input),{status:400});
  await db.query("UPDATE bd_state SET sheet='practice-example' WHERE id=1");
  await assert.rejects(save('new','',{...input,email:'real@terranode.ca'}),{status:400});
  const {id}=await save('new','',input);
  const r=(await state()).leads.find(row=>row.id===id);
  const records=[{id,body:r,enrol:true,deals:[null]}];
  const blank=[{},{},{},{},{}];
  assert.deepEqual(additions(records,blank),records);
  assert.deepEqual(additions(records,blank,{[id]:{}}),[]);
  const saved=Array(29);saved[28]={formattedValue:id};
  assert.deepEqual(additions(records,[...blank,{values:saved}]),[]);
  const hubOnly=await save('new','',{name:'Private sample',role:'Owner'});
  assert.match((await one(db,'SELECT source_key FROM bd_relationships WHERE id=$1',[hubOnly.id])).source_key,/^manual:/);
  assert.match((await one(db,'SELECT source_key FROM bd_relationships WHERE id=$1',[id])).source_key,/^practice:custom:/);
});
test('current project links are above retained history and message links open the matching review',async()=>{
  const r=(await state()).leads.find(v=>v.id===studio);
  const records=[{id:studio,body:r,deals:[{name:'Practice',id:uuid(),stage:'Awarded'}]}];
  const setup=layout(0,records,'key');
  const t=setup.find(v=>v.updateCells?.start.sheetId===0).updateCells.rows;
  assert.equal(t[4].values[0].userEnteredValue.stringValue,'Relationship ↗ Hub');
  assert.ok(t[5].values[3].userEnteredValue.formulaValue.startsWith('=HYPERLINK("https://terranode-admin-staging-rgsi.onrender.com/admin/outreach?review='+studio+'",XLOOKUP('));
  const prospect=layout(0,[{id:studio,body:{name:'Practice'},deals:[null]}],'key');
  const rowData=prospect.find(v=>v.updateCells?.start.sheetId===0).updateCells.rows;
  assert.ok(rowData[5].values[3].userEnteredValue.formulaValue.includes('?lead='+studio+'",XLOOKUP('));
  assert.throws(()=>layout(0,[{id:'forged"',body:r,deals:[null]}],'key'),{status:412});
  assert.match(t[5].values[3].userEnteredValue.formulaValue,/INDEX\(\$AC:\$AC,ROW\(\)\)/);
  const changes=publishRows(records,'key',31,11);
  assert.equal(changes[0].appendDimension.length,3);
  const row=changes.find(v=>v.appendCells).appendCells.rows[0];
  assert.equal(row.values[12].userEnteredValue.stringValue,r.draft.subject);
  const hide=changes.find(v=>v.updateDimensionProperties?.range.dimension==='ROWS').updateDimensionProperties;
  assert.deepEqual(hide.range,{sheetId:5102,dimension:'ROWS',startIndex:1,endIndex:31});
  assert.equal(hide.properties.hiddenByUser,true);
  assert.ok(!publishRows(records,'key',32,14).some(v=>v.appendDimension));
});

test('an expired connection backs off, disabled sharing is required and retries keep the original tracker',async()=>{
  const parent='operations-folder-practice';
  const file={id:'practice-example',parents:[parent],version:'1',shared:false,trashed:false,ownedByMe:true,
    mimeType:'application/vnd.google-apps.spreadsheet',appProperties:{tn:itemKey('outreach','practice',1)}};
  await db.query('INSERT INTO drive_items(item_key,file_id,fingerprint) VALUES($1,$2,$3) ON CONFLICT(item_key) DO UPDATE SET file_id=$2,fingerprint=$3',
    [itemKey('layout','operations'),parent,'ready']);
  let calls=0;
  const expired=async()=>{calls++;throw Object.assign(new Error('secret-provider-detail'),{status:401})};
  await syncPractice(db,expired,expired);
  const fault=await one(db,'SELECT sheet,sync,problem FROM bd_state WHERE id=1');
  assert.equal(fault.sheet,file.id);assert.equal(fault.sync.failures,1);
  assert.doesNotMatch(fault.problem,/secret-provider/);
  await syncPractice(db,expired,expired);assert.equal(calls,1);
  const retry=()=>db.query("UPDATE bd_state SET sync=sync-'retryAt' WHERE id=1");
  await retry();
  await syncPractice(db,async()=>({...file,shared:true}),expired);
  assert.equal(calls,1);
  assert.match((await state()).problem,/sharing/);
  await retry();
  const records=(await db.query("SELECT id,body FROM bd_relationships WHERE source_key LIKE 'practice:%' ORDER BY source_key")).rows.map(r=>({...r,deals:[null]}));
  const op=layout(0,records,'previous');
  const table=op.find(v=>v.updateCells?.start.sheetId===0).updateCells.rows;
  for(const {values} of table)for(const c of values){
    c.formattedValue=c.userEnteredValue.stringValue;c.hyperlink=c.userEnteredFormat.textFormat.link?.uri;
  }
  const note={formattedValue:'Practice note',userEnteredValue:{stringValue:'Practice note'}};
  table[5].values[22]=note;
  const sheet=(title,sheetId,rowData)=>({properties:{title,sheetId,gridProperties:{columnCount:14}},data:[{rowData}]});
  const feed=[{values:[{},{formattedValue:'Snapshot'}]}];
  const book={sheets:[sheet('Outreach practice',0,table),sheet('Hub updates',5102,feed),sheet('Resources',5103,[])]};
  const request=async path=>{assert.ok(path.startsWith('files/'+file.id+'?'));return file};
  let writes=0;
  const worker=async(url,opts)=>{
    if(!opts.method)return book;
    const commands=JSON.parse(opts.body).requests;
    const rows=commands.find(v=>v.appendCells).appendCells.rows;
    for(const r of rows)feed.push({values:[{},{formattedValue:r.values[10].userEnteredValue.stringValue}]});
    writes++;throw new Error('Response lost after Sheets applied the change');
  };
  await syncPractice(db,request,worker);
  assert.ok((await state()).problem);
  await retry();await syncPractice(db,request,worker);
  const result=await state();
  assert.equal(result.problem,null);assert.equal(result.sheet,file.id);
  assert.equal(result.leads.find(r=>r.id===studio).notes,'Practice note');
  assert.equal(result.events.filter(e=>e.action==='sheet').length,1);
  assert.equal(writes,1);
});

test('production accepts business records and blocks simulation, practice writes and draft approval',async()=>{
  const live=b=>db.transaction(tx=>changeCRM(tx,owner,b,{production:true,autoMasters:false}));
  for(const action of ['practice','simulate','approve','edit','verify','hold','revise']){
    await assert.rejects(live(await command(action)),{status:403});
  }
  const profile={name:'Test architect',email:'studio@atelier.test',role:'Architect'};
  await assert.rejects(live(await command('new','',{...profile,tracker:'yes'})),{status:403});
  await assert.rejects(live(await command('new','',{...profile,email:'x@example.com'})),{status:400});
  const {id}=await live(await command('new','',profile));
  const data=await db.transaction(tx=>readCRM(tx,owner,true));
  assert.equal(data.prepared,true);
  assert.equal(data.sheet,null);
  assert.equal(data.leads.find(l=>l.id===id).origin,'Manual');
});

test('outreach cards keep distinct identities and one company line',async()=>{
  const {identities}=await import('./letter.mjs');
  const {contactCards}=await import('./outreach-cards.mjs');
  const [company,dipesh,manjil]=identities;
  for(const [person,key,name] of [[dipesh,'dp','Dipesh Patel'],[manjil,'ms','Manjil Sathavara']]){
    assert.equal(person.name,name);
    assert.equal(person.email,key+'@terranode.ca');
    assert.equal(person.phone,'647 847 6633(NODE)');
    assert.ok(person.html.includes('href="tel:+16478476633"'));
    assert.ok(person.html.includes('/admin/outreach/'+key+'.png'));
    assert.ok(company.html.includes(person.email));
  }
  assert.equal(company.html.split('href="tel:+16478476633"').length,2);
  assert.ok(company.html.includes('/admin/outreach/team.png'));
  assert.notDeepEqual(contactCards.get('team'),contactCards.get('dp'));
  assert.notDeepEqual(contactCards.get('dp'),contactCards.get('ms'));
});
