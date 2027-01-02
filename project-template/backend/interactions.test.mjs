import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {one,migrate,rows} from './database.mjs';
import {localAuth,seed} from './test-data.mjs';
import {businessMail} from './business-mail.mjs';
import {messagePage,profileEvents} from './interactions.mjs';
import {deckIds} from './outreach-files.mjs';

const owner=localAuth.local({audience:'owner'},{});
const id=n=>String(n).padStart(16,'0');
const recipient='client+project@example.com';
const team='Terranode <dp@terranode.ca>';
const msg=(n,label='INBOX',headers={})=>({id:id(n),threadId:id(99),internalDate:String(1700000000000+n),
  labelIds:[label],snippet:'private snippet',payload:{body:{data:'private content'},headers:Object.entries({
    From:label==='SENT'?team:recipient,To:label==='SENT'?recipient:team,Subject:'Site visit',...headers
  }).map(([name,value])=>({name,value}))}});
async function withDb(run){
  const db=new PGlite();
  try{await migrate(db);await seed(db);await run(db)}finally{await db.close()}
}
test('profile history requests only headers and omits drafts, unrelated senders and robots',async()=>{
  const values=[msg(1,'INBOX',{'Message-ID':'<one@mx.test>'}),msg(2,'SENT',{To:'"Chen, Alex" <'+recipient+'>'}),msg(3,'DRAFT'),msg(4,'SPAM'),msg(5,'TRASH'),
    msg(6,'SENT',{To:'x'+recipient}),msg(7,'INBOX',{From:team}),msg(8,'INBOX',{'Auto-Submitted':'auto-replied'}),
    msg(9,'INBOX',{From:'elsewhere@example.org'}),msg(10,'SENT',{To:'z@example.com',Cc:recipient}),
    msg(11,'INBOX',{Subject:'Your verification code'}),msg(12,'INBOX',{Precedence:'bulk'})];
  let calls=0;
  const got=await messagePage(async path=>{
    calls++;
    const url=new URL('https://fixture.test/'+path);
    if(url.pathname==='/messages'){
      const q=url.searchParams.get('q');
      for(const tag of ['from','to','cc'])assert.ok(q.includes(tag+':"'+recipient+'"'));
      assert.equal(url.searchParams.get('fields'),'messages(id),nextPageToken,resultSizeEstimate');
      assert.ok(q.includes('-in:drafts'));
      return {messages:values,nextPageToken:'abc'};
    }
    assert.equal(url.searchParams.get('format'),'metadata');
    assert.doesNotMatch(url.searchParams.get('fields'),/body|snippet|parts/);
    return values.find(m=>m.id===path.split('?')[0].split('/').pop());
  },recipient);
  assert.equal(calls,13);
  assert.deepEqual(got.entries.map(m=>m.readerId),[undefined,undefined,'<one@mx.test>']);
  assert.deepEqual(got.entries.map(m=>m.direction),['out','out','in']);
  assert.doesNotMatch(JSON.stringify(got),/private|@example|@terranode|verification code/);
  assert.equal(got.next,'abc');
  assert.ok(deckIds('arbitrary_file_id').every(v=>!v));
});

test('portal notices do not count as client exchanges, but a personal reply still counts',async()=>{
  const notices=['An update from Terranode','An update from Terranode (staging)','Client portal invitation',
    'Vendor portal invitation - replacement (staging)','Your private quote','Your Node login code (staging)',
    'Your viewing code','Your verification code','Email test','New message on a website inquiry'];
  const all=notices.map((s,n)=>msg(n,'SENT',{Subject:'Terranode | '+s}));
  all.push(msg(10,'INBOX',{Subject:'Re: Terranode | An update from Terranode'}));
  all.push(msg(11,'SENT',{Subject:'Re: Terranode | An update from Terranode'}));
  const {entries}=await messagePage(async path=>{
    if(path.startsWith('messages?')){
      assert.match(new URLSearchParams(path.split('?')[1]).get('q'),/-subject:"Your Node login code"/);
      return {messages:all};
    }
    return all.find(m=>path.startsWith('messages/'+m.id+'?'));
  },recipient);
  assert.deepEqual(entries.map(r=>r.id),[id(11),id(10)]);
});

test('only the owner can read a saved address. Cache, cursor and grant are bound to that profile',()=>withDb(async db=>{
  await db.query(`INSERT INTO bd_relationships(id,source_key,body) VALUES('r','ref',$1),('s','other',$2)`,
    [JSON.stringify({email:recipient}),JSON.stringify({email:'second@example.com'})]);
  let version='v1',calls=0;
  const grant={sender:async()=>({version,subject:owner.subject}),access:async()=>({token:'test'})};
  const api=businessMail(db,null,null,null,grant,async(url,options)=>{
    assert.equal(options.method,'GET');
    assert.equal(options.body,undefined);
    calls++;
    const u=new URL(url);
    const data=u.pathname.endsWith('/messages')?(u.searchParams.get('pageToken')?{}:{messages:[msg(1)],nextPageToken:'secret-provider-token'}):msg(1);
    return {ok:true,json:async()=>data};
  });
  const read=(extra={},p=owner)=>api.handle(p,'',{action:'mail.interactions',kind:'contact',id:'r',...extra});
  for(const audience of ['vendor','client','portal'])await assert.rejects(read({},{...owner,audience}),{status:403});
  await assert.rejects(read({},{...owner,subject:'different'}),{status:412});
  await assert.rejects(read({id:'unknown'}),{status:404});
  await assert.rejects(read({query:'is:unread'}),{status:400});
  await assert.rejects(read({email:'x@example.com'}),{status:400});
  await assert.rejects(read({kind:'vendor'}),{status:400});
  assert.equal(calls,0);
  const [a,b]=await Promise.all([read(),read()]);
  assert.deepEqual(a,b);assert.equal(calls,2);
  assert.ok(a.more);assert.doesNotMatch(JSON.stringify(a),/secret-provider/);
  assert.deepEqual(await read({refresh:true}),a);
  await assert.rejects(read({id:'s',cursor:a.more}),{status:409});
  assert.equal((await read({cursor:a.more})).entries.length,0);
  version='v2';
  await assert.rejects(read({cursor:a.more}),{status:409});
  await read();assert.equal(calls,5);
  await db.query("UPDATE bd_relationships SET body=$1 WHERE id='r'",[JSON.stringify({email:'info@terranode.ca'})]);
  assert.ok((await read()).unavailable);
  assert.equal(calls,5);
}));

test('profile log includes explicitly linked notes, calls, inquiries and chat without copying message text',()=>withDb(async db=>{
  const [first,second]=await rows(db,"SELECT id FROM contacts WHERE body->>'kind'='client' ORDER BY position");
  const {id:project}=await one(db,'SELECT id FROM projects WHERE client_id=$1',[first.id]);
  await db.query("INSERT INTO bd_relationships(id,source_key,body) VALUES('r','ref',$1)",[JSON.stringify({client:first.id})]);
  await db.query(`INSERT INTO bd_activity(request_key,request_hash,actor,action,resource,revision,details)
    VALUES('test','h','test','log','r',1,'{"activity":"Call","note":"Oak stair"}')`);
  await db.query(`INSERT INTO website_requests(id,profile,kind,email,entry,fields)
    VALUES('q',$1,'enquiry','same@example.com','entry','{}'),('other',$2,'enquiry','same@example.com','other','{}')`,[first.id,second.id]);
  await db.query(`INSERT INTO website_messages(id,request,author,body)
    VALUES('m','q','visitor','private note'),('different','other','owner','unrelated')`);
  await db.query(`INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject)
    VALUES('acct','p',$1,'client','same@example.com','active','','fixture','client')`,[first.id]);
  await db.query(`INSERT INTO website_requests(id,profile,kind,email,account,project,fields)
    VALUES('chat',$1,'enquiry','same@example.com','acct',$2,'{}')`,[first.id,project]);
  await db.query(`INSERT INTO website_messages(id,request,author,body) VALUES('project-message','chat','owner','private note')`);
  const b={kind:'client',id:first.id};
  const read=(input=b,p=owner)=>db.transaction(tx=>profileEvents(tx,p,input));
  await assert.rejects(read(b,{...owner,audience:'client'}),{status:403});
  const result=await read();
  assert.equal(result.entries.length,4);
  assert.ok(result.entries.some(x=>x.source==='Project chat'&&x.direction==='out'));
  assert.ok(result.entries.some(x=>x.detail==='Oak stair'));
  assert.ok(result.entries.some(x=>x.direction==='in'));
  assert.doesNotMatch(JSON.stringify(result),/private note|unrelated|other/);
  assert.deepEqual(await read({kind:'contact',id:'r'}),result);
  assert.ok(project);
}));
