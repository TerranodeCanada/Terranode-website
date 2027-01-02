import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,one} from './database.mjs';
import {seed,localAuth} from './test-data.mjs';
import {businessMail} from './business-mail.mjs';
import {changeCRM,readCRM,contactHistory} from './outreach.mjs';
import {checkContact} from './mail-headers.mjs';
import {day} from './outreach-model.mjs';

async function fixture(run){
  const db=new PGlite();
  try{
    await migrate(db);await seed(db);
    const owner=localAuth.local({audience:'owner'},{});
    const gmail={status:async()=>({connected:true,renewed:'2026-12-01T12:00:00Z'}),sender:async()=>({subject:owner.subject,version:'mock'}),access:async()=>({token:'fixture'})};
    const inbox=businessMail(db,null,null,null,gmail);
    const read=()=>db.transaction(tx=>readCRM(tx,owner,false,false,[],inbox));
    const save=async(action,id,extra={})=>{
      const cmd={action,id,revision:(await read()).revision,request:randomUUID(),confirm:true,...extra};
      return db.transaction(tx=>changeCRM(tx,owner,cmd,{inbox}));
    };
    const lead=async id=>(await read()).leads.find(r=>r.id===id);
    await run({db,owner,gmail,read,save,lead});
  }finally{await db.close()}
}
const contact={role:'Designer',email:'test@example.com',name:'Test studio',location:'Toronto'};
test('team views, a matched phone inquiry, one-step call log, completion, hold and owner history',()=>fixture(async({db,owner,read,save,lead})=>{
  const {id}=await save('new','',contact);
  const profile=(await read()).clients[0].id;
  await db.query("INSERT INTO website_requests(id,email,profile,entry,kind,fields) VALUES('q',$1,$2,'entry','enquiry',$3)",
    [contact.email,profile,JSON.stringify({name:'Test contact',phone:'416-555-0101',reply:'Phone'})]);
  await assert.rejects(save('inquiry','q'),{status:400});
  assert.equal((await save('inquiry','q',{relationship:id})).id,id);
  const r=await lead(id);
  assert.equal(r.preference,'Phone');
  assert.equal(r.phone,'416-555-0101');
  await assert.rejects(db.transaction(tx=>checkContact(tx,contact.email)),{status:409});
  const v={name:'Designers',search:'Toronto designer',filter:'Call first'};
  const view=await save('saveView','',v);
  assert.deepEqual((await read()).views,[{id:view.id,...v}]);
  await assert.rejects(save('saveView','',v),{status:400});
  await save('removeView',view.id);
  assert.deepEqual((await read()).views,[]);
  const call={activity:'Call',note:'Confirmed scope',kind:'Call',date:day(),time:'14:30',title:'Confirm access',pulse:r.pulse};
  await assert.rejects(save('log',id,{...call,kind:'Email'}),{status:400});
  await assert.rejects(save('log',id,{...call,time:'25:00'}),{status:400});
  await save('log',id,call);
  const plan=(await read()).focus.items.find(t=>t.kind==='plan'&&t.lead===id);
  assert.equal(plan.time,call.time);
  assert.equal(plan.bucket,'Today');
  const history=p=>db.transaction(tx=>contactHistory(tx,p,id));
  await assert.rejects(history({audience:'portal'}),{status:403});
  assert.equal((await history(owner))[0].details.note,call.note);
  await save('focus',plan.id,{choice:'done',version:plan.version});
  assert.equal((await lead(id)).completed,true);
  await save('plan',id,{...call,time:'16:00'});
  await assert.rejects(save('focus',plan.id,{choice:'done',version:plan.version}),{status:409});
  await save('suppress',id);
  assert.equal((await lead(id)).due,'');
  await assert.rejects(save('log',id,call),{status:400});
  await save('log',id,{activity:'Note',note:'Keep hold'});
  assert.equal((await lead(id)).paused,'Contact on hold');
}));
test('a reply cancels the reminder, including a reply during scheduling, and a later explicit callback survives polling',()=>fixture(async({db,save,lead,read})=>{
  const {id}=await save('new','',contact);
  await db.query(`INSERT INTO business_threads(id,title,thread,subject,last_event,sent_at,signal)
    VALUES('thread','Studio','123456789abc','','Awaiting reply',now(),'v1')`);
  await save('associate','thread',{relationship:id});
  const next={kind:'Call',date:day(),pulse:(await lead(id)).pulse};
  await save('plan',id,next);
  assert.equal((await lead(id)).due,day());
  await db.query("UPDATE business_threads SET reply_at=now(),last_event='Reply received',signal='v2'");
  assert.equal((await lead(id)).paused,'New reply');
  assert.ok(!(await read()).focus.items.some(t=>t.kind==='plan'));
  await assert.rejects(save('plan',id,next),{status:409});
  await save('plan',id,{...next,pulse:(await lead(id)).pulse});
  await db.query("UPDATE business_threads SET checked=now()");
  assert.equal((await lead(id)).due,day());
  await save('clearPlan',id);
  assert.equal((await lead(id)).due,'');
}));
test('repair checks the same recipient twice, refuses stale confirmations, never writes Gmail or drops the old link on failure',()=>fixture(async({db,owner,gmail,read,save})=>{
  const {id}=await save('new','',contact);
  const old='123456789abc',thread='123456789aaa';
  await db.query("INSERT INTO business_threads(id,title,thread,subject,last_event,issue) VALUES('key','Studio',$1,'','Awaiting reply','Check Gmail link')",[old]);
  await save('associate','key',{relationship:id});
  let to='other@example.com',stamp=500;
  const api=businessMail(db,null,null,null,gmail,async(url,init)=>{
    assert.equal(init.method,'GET');
    assert.ok(url.includes('/threads/'+thread+'?format=metadata'));
    return {ok:true,json:async()=>({id:thread,messages:[{id:'draft',internalDate:String(stamp),labelIds:['DRAFT'],
      payload:{headers:[{name:'To',value:to},{name:'Subject',value:'Intro'}]}}]})};
  });
  const args={id,thread:'https://mail.google.com/mail/u/0/#all/'+thread,revision:(await read()).revision};
  const verify=(proof,p=owner)=>api.handle(p,'',{...args,action:proof?'mail.repair':'mail.previewRepair',proof,confirm:!!proof});
  const linked=async()=>(await db.transaction(tx=>one(tx,"SELECT thread FROM business_threads WHERE id='key'"))).thread;
  await assert.rejects(verify(),{status:409});
  await assert.rejects(verify('',{...owner,authTime:0}),{status:428});
  await assert.rejects(verify('',{audience:'portal'}),{status:403});
  to=contact.email;
  const preview=await verify();
  assert.equal(preview.subject,'Intro');
  stamp++;
  await assert.rejects(verify(preview.proof),{status:409});
  assert.equal(await linked(),old);
  await verify((await verify()).proof);
  assert.equal(await linked(),thread);
  assert.equal((await read()).events[0].action,'repairLink');
}));
test('an owner response cannot restart a paused phone reminder after a visitor writes',()=>fixture(async({db,read,save,lead})=>{
  const profile=(await read()).clients[0].id;
  await db.query("INSERT INTO website_requests(id,email,profile,entry,kind,fields) VALUES('q',$1,$2,'entry','enquiry',$3)",
    [contact.email,profile,JSON.stringify({name:'New inquiry',phone:'416-555-0102',reply:'Phone'})]);
  const {id}=await save('inquiry','q');
  await save('plan',id,{kind:'Call',date:day(),pulse:(await lead(id)).pulse});
  await db.query("INSERT INTO website_messages(id,request,author,body) VALUES('m1','q','visitor','Please call later')");
  assert.equal((await lead(id)).paused,'New reply');
  await db.query("INSERT INTO website_messages(id,request,author,body) VALUES('m2','q','owner','Sure')");
  assert.equal((await lead(id)).paused,'New reply');
  await save('plan',id,{kind:'Call',date:day(),pulse:(await lead(id)).pulse});
  assert.equal((await lead(id)).due,day());
}));

test('log and complete is atomic, rejects stale decisions, and leaves the exchange date alone on a note',()=>fixture(async({save,read,lead})=>{
  const {id}=await save('new','',contact);
  const {pulse}=await lead(id);
  await save('plan',id,{kind:'Meeting',date:day(),pulse});
  const item=(await read()).focus.items.find(a=>a.id==='plan:'+id);
  const body={activity:'Meeting',note:'Met today',pulse,finish:'on',finishTask:{id:item.id,version:item.version}};
  await assert.rejects(save('log',id,{...body,finishTask:{...body.finishTask,version:'stale'}}),{status:409});
  assert.ok(!(await read()).focus.recent.some(x=>x.lead===id));
  await save('log',id,body);
  const {focus}=await read();
  const entry=focus.recent.find(x=>x.lead===id);
  assert.equal(entry.channel,'Meeting');
  assert.equal(focus.items.find(a=>a.id===item.id).bucket,'Done');
  await save('log',id,{activity:'Note',note:'Internal',pulse});
  assert.deepEqual((await read()).focus.recent.find(x=>x.lead===id),entry);
  await save('focus',item.id,{choice:'reopen',version:item.version});
  assert.equal((await read()).focus.items.find(a=>a.id===item.id).lane,'follow');
}));
