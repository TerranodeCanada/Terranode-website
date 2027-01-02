import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,one} from './database.mjs';
import {seed,localAuth} from './test-data.mjs';
import {businessMail,summarize} from './business-mail.mjs';
import {changeCRM,readCRM} from './outreach.mjs';
import {prepareFocus} from './outreach-focus.mjs';
import {missingDetails,reminder,trackEvent} from './outreach-model.mjs';

const lead={id:'r',name:'Studio',stage:'Draft for review',role:'Designer',gmail:{link:'t',pdf:'pdf6'}};
const checked={id:'t',title:'Studio',checked:'2026-12-11T12:30:00Z',last_event:'Awaiting reply',
  sent_at:'2026-12-04T04:12:00Z',can_remind:true,signal:'first'};
const build=(thread,person=lead,other={},today='2026-12-11',history=[])=>prepareFocus({
  days:7,leads:[{...person}],inquiries:[],deals:[],inbox:{connected:true,renewed:checked.checked,rows:[thread]},...other
},history,today);

test('a single Gmail reminder uses Toronto dates, weekends and the owner’s chosen delay',()=>{
  const data=build(checked);
  assert.equal(data.leads[0].sent,'2026-12-03');
  assert.equal(data.focus.next,'2026-12-14');
  const item=data.focus.items[0];
  assert.equal(item.kind,'follow');
  assert.equal(item.due,'2026-12-14');
  assert.equal(data.focus.nextFollow,item.id);
  assert.ok(!item.lane);
  assert.equal(item.bucket,'Later');
  const due=build(checked,lead,{days:6}).focus.items[0];
  assert.equal(due.bucket,'Today');
  const history=[{resource:due.id,details:{version:due.version,choice:'done'}}];
  const again=build({...checked,checked:'2026-12-16'},lead,{days:6},'2026-12-16',history);
  assert.equal(again.focus.items[0].bucket,'Done');
  assert.equal(again.leads[0].due,'');
  const revised=build({...checked,signal:'new'},lead,{days:6},'2026-12-16',history);
  assert.equal(revised.focus.items[0].bucket,'Today');
  assert.equal(build({...checked,can_remind:false}).focus.items.length,0);
  const offline=build(checked,lead,{inbox:{connected:false,rows:[checked]}});
  assert.equal(offline.focus.items.length,0);
});

test('holds, automatic responses, unresolved links and replies override even a manual due date',()=>{
  const r={...lead,due:'2026-12-07'};
  for(const change of [{issue:'Check Gmail link'},{blocked:true},{held:'Automated response'}]){
    const data=build({...checked,...change},r);
    assert.equal(data.leads[0].due,'');
    assert.deepEqual(data.focus.items.map(x=>x.kind),['check']);
  }
  for(const change of [{stage:'Hold'},{suppression:'Do not contact'}])
    assert.equal(build(checked,{...r,...change}).focus.items.length,0);
  const reply={...checked,last_event:'Reply received',reply_at:'2026-12-10T14:15:00Z'};
  const data=build(reply,r);
  assert.equal(data.leads[0].due,'');
  assert.equal(data.focus.items[0].kind,'reply');
  const manual={...r,stage:'Hold'};
  trackEvent(manual,'Auto-reply','2026-12-11',7);
  trackEvent(manual,'Sent','2026-12-11',7);
  assert.equal(manual.due,'');
});

test('mail only counts explicit sends and differentiates newer replies without tracking opens',()=>{
  const msg=(internalDate,label,from)=>({id:'event'+internalDate,internalDate,labelIds:[label],payload:{headers:[{name:'From',value:from}]}});
  const sent=msg(500,'SENT'),client=msg(600,'INBOX','owner@example.com');
  const check=(...messages)=>summarize({messages:[sent,...messages]});
  assert.equal(check().remind,true);
  assert.equal(check(msg(700,'SENT')).remind,false);
  assert.equal(check(msg(700,'INBOX','postmaster@example.com')).remind,false);
  assert.equal(check(msg(700,'INBOX','')).remind,false);
  assert.equal(check(client,msg(700,'SENT')).remind,false);
  assert.notEqual(check(client).signal,check(client,msg(800,'INBOX','owner@example.com')).signal);
  assert.equal(check(client).signal,check(client,msg(800,'DRAFT')).signal);
  assert.equal(check(client).signal,check(client,msg(800,'INBOX','DP <dp@terranode.ca>')).signal);
  assert.equal(summarize({messages:[]}).held,'Check conversation');
});

test('the referring firm never becomes the buyer, closed work stays quiet and zero is a known budget',()=>{
  const d={relationship:lead.id,stage:'Estimating',buyer:'Separate client',referral:true,scope:'Fit out',cents:0};
  assert.deepEqual(missingDetails(d),['site address','timing']);
  const deals=['Lost','Paused','Awarded','Estimating'].map((stage,i)=>({...d,stage,id:'d'+i}));
  deals.push({...d,id:'converted',stage:'Awarded',project:'job'});
  const list=build({id:'t',last_event:'Draft only'},lead,{deals}).focus.items;
  assert.deepEqual(list.map(a=>a.kind).sort(),['handoff','qualify']);
  assert.equal(list.find(a=>a.kind==='qualify').lead,lead.id);
  assert.equal(list.find(a=>a.kind==='handoff').deal,'d2');
  assert.ok(!JSON.stringify(list).includes('Separate client'));
});

test('private review decisions survive reload, are reversible, and never swallow new Gmail or inquiry activity',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);await migrate(db);await seed(db);
    const owner=localAuth.local({audience:'owner'},{});
    const inbox=businessMail(db,null,null,null,{status:async()=>({connected:true,renewed:checked.checked})});
    const read=()=>db.transaction(tx=>readCRM(tx,owner,true,false,[],inbox));
    const save=(data,p=owner)=>db.transaction(tx=>changeCRM(tx,p,data,{production:true,inbox}));
    const command=async(action,id,fields={})=>({action,id,...fields,request:randomUUID(),confirm:true,revision:(await read()).revision});
    const add=async name=>(await save(await command('new','',{name,role:'Architect'}))).id;
    const id=await add('Studio'),other=await add('Another');
    const profile=(await read()).clients[0].id;
    await db.query("INSERT INTO website_requests(id,email,profile,entry,kind,fields) VALUES('q','sample@example.com',$1,'entry','enquiry',$2)",
      [profile,JSON.stringify({name:'Sample',idea:'New café',reply:'Phone'})]);
    await db.query(`INSERT INTO business_threads(id,title,thread,subject,last_event,reply_at,signal)
      VALUES('thread','Studio','123456789abc','','Reply received',now(),'version-1')`);
    const task=async key=>(await read()).focus.items.find(t=>t.id===key);
    assert.equal((await task('thread:thread')).lead,undefined);
    const associate=await command('associate','thread',{relationship:id});
    await assert.rejects(save({...associate,confirm:false}),{status:400});
    await assert.rejects(save(associate,{...owner,audience:'portal'}),{status:403});
    await save(associate);
    await assert.rejects(save(await command('associate','thread',{relationship:other})),{status:409});
    const reply='reply:'+id;
    const decide=async (key,choice)=>command('focus',key,{version:(await task(key)).version,choice});
    const later=await decide(reply,'later');
    await assert.rejects(save(later,{...owner,audience:'client'}),{status:403});
    const [first,retry]=await Promise.all([save(later),save(later)]);
    assert.equal(first.until,reminder((await read()).focus.today,1));
    assert.ok(retry.replay);
    assert.equal((await task(reply)).bucket,'Later');
    await save(await decide(reply,'reopen'));
    assert.equal((await task(reply)).bucket,'Today');
    const done=await decide(reply,'done');
    await save(done);
    assert.equal((await task(reply)).bucket,'Done');
    const old=await decide(reply,'reopen');
    await db.query("UPDATE business_threads SET signal='version-2' WHERE id='thread'");
    await assert.rejects(save(old),{status:409});
    assert.equal((await task(reply)).bucket,'Today');
    const web='inquiry:q';
    assert.equal((await read()).inquiries[0].preference,'Phone');
    await save(await decide(web,'done'));
    await db.query("INSERT INTO website_messages(id,request,author,body) VALUES ('m','q','visitor','private inquiry')");
    assert.equal((await task(web)).kind,'message');
    assert.equal((await task(web)).bucket,'Today');
    assert.ok(!JSON.stringify(await read()).includes('private inquiry'));
    await db.query("UPDATE website_messages SET author='owner'");
    assert.equal(await task(web),undefined);
    await save(await command('detach','thread',{relationship:id}));
    assert.equal((await task('thread:thread')).lead,undefined);
    assert.equal((await one(db,'SELECT count(*)::int AS n FROM business_threads')).n,1);
    assert.equal((await one(db,"SELECT count(*)::int AS n FROM bd_activity WHERE action='focus'")).n,4);
    assert.equal((await one(db,'SELECT count(*)::int AS n FROM bd_compositions')).n,0);
  }finally{await db.close()}
});

test('Team dashboard follows invoice payments, current projects and new chat without copying private content',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);await seed(db);
    const owner=localAuth.local({audience:'owner'},{});
    const read=()=>db.transaction(tx=>readCRM(tx,owner));
    const {projects:[job,past]}=await read();
    const bill={due:'2020-01-01',ref:'unpublished-id',total:123456,status:'Part paid',payments:[{amount:10001,note:'payment note'}]};
    const body={invoices:[bill,{...bill,status:'Paid'}],tasks:[
      {name:'Completed task',status:'Complete',end:'2019-01-01'},
      {name:'Cabinetry',status:'Planned',end:'2020-01-12'}],
      vendors:[{id:'v',active:true,invoices:[bill],notes:'vendor note'}]};
    await db.query('UPDATE projects SET body=body||$1::jsonb WHERE id=$2',[JSON.stringify(body),job.id]);
    await db.query('UPDATE projects SET body=body||$1::jsonb WHERE id=$2',[JSON.stringify({...body,archivedOn:'2020-01-01'}),past.id]);
    for(const ref of ['base','option'])await db.query(
      "INSERT INTO quotes(project,ref,snapshot,issued_by,status) VALUES ($1,$2,$3,'owner','Pending')",
      [job.id,ref,JSON.stringify({ref,notes:'quote note'})]);
    const first=await read();
    assert.equal(first.projects.length,1);
    const o=first.projects[0].ops;
    assert.deepEqual([o.pending,o.bills,o.overdue,o.due,o.late,o.progress],[true,1,1,113455,1,50]);
    assert.deepEqual(first.focus.items.filter(t=>t.project).map(t=>t.kind).sort(),['invoice','schedule','vendor']);
    assert.doesNotMatch(JSON.stringify(first),/unpublished-id|payment note|vendor note|quote note|Completed task/);
    await assert.rejects(db.transaction(tx=>changeCRM(tx,owner,{action:'focus',choice:'done',id:'invoice:'+job.id,
      request:randomUUID(),revision:first.revision})),{status:409});
    await db.query("UPDATE quotes SET status='Superseded'");
    await db.query("UPDATE projects SET body=body||$1::jsonb WHERE id=$2",[JSON.stringify({invoices:[{...bill,status:'Paid'}]}),job.id]);
    await db.query(`INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject)
      VALUES('client','p',$1,'client','demo@example.com','active','','fixture','client')`,[job.client]);
    await db.query(`INSERT INTO website_requests(id,email,profile,project,account,kind,fields)
      VALUES('chat','demo@example.com',$1,$2,'client','enquiry','{}')`,[job.client,job.id]);
    await db.query("INSERT INTO website_messages(id,request,author,body) VALUES('m','chat','visitor','message stays in thread')");
    const next=await read(),chat=next.focus.items[0];
    assert.deepEqual([next.projects[0].ops.due,next.projects[0].ops.pending,chat.kind,chat.project],[0,false,'chat',job.id]);
    assert.doesNotMatch(JSON.stringify(next),/message stays in thread/);
    assert.equal(next.revision,first.revision);
    await db.query("UPDATE website_messages SET author='owner'");
    assert.ok(!(await read()).focus.items.some(t=>['invoice','chat'].includes(t.kind)));
  }finally{await db.close()}
});

test('Today separates inbound conversations from due commitments and keeps the latest real contact',()=>{
  const email='one@example.test';
  const source=()=>({
    clients:[{id:'c',name:'Studio',email}],
    projects:[{id:'p',client:'c',name:'Project'}],
    leads:[{...lead,email,client:'c'},{id:'other',name:'Studio',due:'2026-12-09'},{id:'stop',stage:'Hold',due:'2026-12-08'}],
    inquiries:[{id:'q',status:'Converted',author:'visitor',latest:'m',updated:'2026-12-07T15:00:00Z'}],
    inbox:{connected:true,renewed:checked.checked,rows:[{...checked,last_event:'Reply received',reply_at:'2026-12-10T14:00:00Z'}]},
    deals:[]
  });
  const chat={id:'x',project:'p',latest:'last',updated:'2026-12-08T15:00:00Z',author:'visitor'};
  const logs=[{resource:'other',channel:'Call',at:'2026-12-02T15:00:00Z'},{resource:'other',channel:'Note',at:'2026-12-11T14:00:00Z'}];
  const {focus}=prepareFocus(source(),[],'2026-12-11',[chat],logs);
  assert.deepEqual(focus.items.map(a=>[a.id,a.lane]),[['inquiry:q','reply'],['chat:x','reply'],['reply:r','reply'],['follow:other','follow']]);
  assert.deepEqual(focus.recent.map(a=>[a.id,a.channel]),[['recent:client:c','Email received'],['recent:inquiry:q','Inquiry message'],['recent:contact:other','Call']]);
  const changed=source();
  changed.inbox.connected=false;
  const {focus:after}=prepareFocus(changed,[],'2026-12-11',[{...chat,author:'owner',updated:'2026-12-11T13:00:00Z'}],logs);
  assert.deepEqual(after.items.filter(a=>a.lane==='reply').map(a=>a.id),['inquiry:q']);
  assert.equal(after.recent[0].channel,'Chat sent');
});

test('tracked conversations count the linked person, never a third party, draft or access notice',()=>{
  const email='one@example.test';
  const message=(from,at,subject='Project',labelIds=[])=>({id:String(at),internalDate:at,labelIds,payload:{headers:[{name:'From',value:from},{name:'Subject',value:subject}]}});
  const notice=message('info@terranode.ca',1,'Terranode | An update from Terranode',['SENT']);
  const draft=message('info@terranode.ca',8,'Project',['DRAFT']);
  const reply=message(email,3);
  assert.equal(summarize({messages:[notice,draft]},email).sent,null);
  assert.equal(summarize({messages:[notice,message('cc@example.test',2)]},email).held,'Check sender');
  assert.equal(summarize({messages:[notice,reply,draft]},email).event,'Reply received');
  assert.equal(summarize({messages:[reply,message('dp@terranode.ca',4,'Re: Project',['SENT'])]},email).event,'Awaiting reply');
  assert.equal(summarize({messages:[message(email,3,'Sign-in code')]},email).reply,null);
});
