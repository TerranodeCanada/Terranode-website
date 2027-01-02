import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,one} from './database.mjs';
import {seed,localAuth} from './test-data.mjs';
import {businessMail} from './business-mail.mjs';
import {automaticMail,mailDirectory} from './gmail-matches.mjs';
import {changeCRM,readCRM} from './outreach.mjs';
import {prepareFocus} from './outreach-focus.mjs';

const owner=localAuth.local({audience:'owner'},{});
const now=Date.now(),day=86400000,ago=now-12*day;
const uid=i=>String(i).padStart(16,'0');
const account={version:'v1',subject:owner.subject};
const box=()=>({connected:true,renewed:new Date(now).toISOString(),rows:[]});
const gmail={access:async()=>({token:'fake'}),sender:async()=>account,status:async()=>box()};
const team='Terranode <ms@terranode.ca>',client='jamie@example.com';
const msg=(i,thread,from,to,at=ago+i,more={},label=from===team?'SENT':'INBOX')=>({
  id:uid(i),threadId:uid(thread),internalDate:String(at),labelIds:[label],snippet:'PRIVATE CONTENT',
  payload:{body:'PRIVATE CONTENT',headers:Object.entries({From:from,To:to,Subject:'Site meeting',...more}).map(([name,value])=>({name,value}))}
});
const withDB=async run=>{
  const db=new PGlite();
  try{await migrate(db);await seed(db);await run(db)}finally{await db.close()}
};
const focusRows=d=>d.focus.items.filter(a=>a.thread);

test('only a unique primary address or a joined client/contact is eligible',()=>{
  const profiles=[{id:'c',email:' Jamie@EXAMPLE.COM '}];
  const {directory,ambiguous}=mailDirectory(profiles,[{id:'r',email:client,client:'c'},{id:'admin',email:'dp@terranode.ca'},
    {id:'p',email:'a+b@example.test'},{id:'unsafe',email:'a" OR *'},{id:'q',email:'a@example.test'}]);
  assert.equal(ambiguous.size,0);
  assert.equal(directory.size,3);
  assert.equal(directory.get(client).lead,'r');
  assert.equal(directory.get(client).client,'c');
  const conflict=mailDirectory([...profiles,{id:'c2',email:client}],[{id:'r',email:client,client:'c'}]);
  assert.equal(conflict.directory.size,0);
  assert.equal(conflict.ambiguous.size,1);
  assert.equal(mailDirectory(profiles,[{id:'r',email:client}]).directory.size,0);
});

test('owner Dashboard automatically joins both directions, no edits, no paid or mailbox-wide service',()=>withDB(async db=>{
  const messages=[
    msg(1,1,client,team),msg(2,2,team,'Morgan Lee <morgan@example.com>'),
    msg(3,3,'another@example.com',team),msg(4,4,client,team,ago,{},'DRAFT'),
    msg(5,5,team,client,ago,{Subject:'Terranode | An update from Terranode'}),
    msg(6,6,client,team,ago,{'Auto-Submitted':'auto-replied'}),msg(7,7,client,team,ago,{'List-Id':'News'}),
    msg(8,8,client,team,ago,{},'TRASH'),msg(9,9,client,team,ago,{},'SPAM'),
    msg(10,10,team,client,ago,{Subject:'Your verification code'}),
    msg(11,11,team,'elsewhere@example.com',ago,{Cc:client}),msg(12,12,client,team,now-31*day)
  ];
  const calls=[];
  const inbox=businessMail(db,null,null,null,gmail,async(url,options)=>{
    assert.equal(options.method,'GET');
    assert.equal(options.redirect,'error');
    const u=new URL(url),params=u.searchParams;
    assert.ok(u.pathname.startsWith('/gmail/v1/users/me/messages'));
    assert.doesNotMatch(params.get('fields'),/snippet|body|parts/);
    calls.push(u.pathname);
    if(u.pathname.endsWith('/messages')){
      const q=params.get('q');
      assert.ok(q.includes('to:"'+client+'"')&&q.includes('from:"'+client+'"'));
      assert.ok(q.includes('-in:drafts')&&q.includes('after:'));
      assert.ok(!q.includes('sam@example.com'));
      const second=params.get('pageToken');
      return {ok:true,json:async()=>({messages:second?messages.slice(2):messages.slice(0,3),nextPageToken:second?null:'more'})};
    }
    assert.equal(params.get('format'),'metadata');
    return {ok:true,json:async()=>messages.find(m=>u.pathname.endsWith(m.id))};
  });
  const read=()=>db.transaction(tx=>readCRM(tx,owner,true,false,[],inbox));
  await inbox.tick();await inbox.tick();
  assert.equal(calls.length,messages.length+2);
  const data=await read(),tasks=focusRows(data);
  assert.equal(data.inbox.matching.state,'ready');
  assert.equal(data.inbox.matching.profiles,2);
  assert.deepEqual(tasks.map(a=>a.lane),['reply','follow']);
  assert.equal(tasks[0].client,data.clients.find(c=>c.email===client).id);
  assert.equal(data.focus.recent.length,2);
  assert.equal(data.inbox.rows.length,3);
  assert.doesNotMatch(JSON.stringify(data.inbox),/PRIVATE CONTENT|verification code|another@/);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM business_threads')).n,0);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM bd_activity')).n,0);
  const resolve=()=>db.transaction(tx=>changeCRM(tx,owner,{action:'focus',id:tasks[0].id,
    request:randomUUID(),confirm:true,choice:'done',version:tasks[0].version,revision:data.revision},{production:true,inbox}));
  await resolve();
  assert.equal(focusRows(await read()).find(a=>a.id===tasks[0].id).bucket,'Done');
  await db.query("UPDATE contacts SET body=body || $1::jsonb WHERE id=$2",[JSON.stringify({email:'replacement@example.test'}),tasks[0].client]);
  assert.equal(focusRows(await read()).length,1);
  await assert.rejects(db.transaction(tx=>readCRM(tx,{audience:'portal'},true,false,[],inbox)),{status:403});
}));

test('multiple threads stay independent, manual links win, and deleted mail or revoked access disappears',()=>withDB(async db=>{
  const studio='studio@example.test';
  const lead={id:'a',email:studio,name:'Studio',role:'Designer',gmail:{link:'manual'}};
  await db.query("INSERT INTO bd_relationships(id,source_key,body) VALUES('a','test',$1)",[JSON.stringify(lead)]);
  const messages=[msg(1,10,studio,team),msg(2,20,studio,team),msg(3,30,team,studio)];
  let fetched=0;
  const scan=automaticMail(db,gmail);
  const read=async(path)=>{
    if(path.startsWith('messages?'))return {messages};
    fetched++;
    return messages.find(m=>path.startsWith('messages/'+m.id+'?'));
  };
  const data=async(extra={})=>{
    const inbox=box();
    inbox.rows=[{id:'manual',title:'Studio',link:'https://mail.google.com/mail/u/?authuser=info%40terranode.ca#all/'+uid(30),last_event:'Draft only'}];
    const d={inbox,leads:[{...lead,...extra}],clients:[],inquiries:[],deals:[],days:7};
    await db.transaction(tx=>scan.apply(tx,owner,d));
    return prepareFocus(d);
  };
  await scan.scan(account,read,now);
  assert.equal((await data()).inbox.rows.length,3);
  assert.deepEqual(focusRows(await data()).map(t=>t.lane),['reply','reply']);
  assert.equal(focusRows(await data({stage:'Hold'})).length,0);
  messages.push(msg(4,10,team,studio));
  await scan.scan(account,read,now+200000);
  assert.equal(fetched,4);
  assert.deepEqual(focusRows(await data()).map(t=>t.lane),['reply']);
  messages.push(msg(5,10,studio,team));
  await scan.scan(account,read,now+400000);
  assert.equal(focusRows(await data()).length,2);
  messages.splice(0);
  await scan.scan(account,read,now+600000);
  assert.equal(focusRows(await data()).length,0);
  scan.clear();
  assert.equal((await data()).inbox.matching.state,'checking');
}));

test('copies and bulk sends stay informational, incomplete scans pause and old grants disappear',()=>withDB(async db=>{
  const messages=[
    msg(1,1,client,'info@terranode.ca',now-day,{'Message-ID':'<question@mx.test>'}),
    msg(2,1,team,'other@example.net',now-700,{Cc:client,'Message-ID':'<cc@mx.test>',Subject:'Copy'}),
    msg(3,2,client,'other@example.net',now-500,{Cc:'dp@terranode.ca'}),
    msg(4,3,team,client+', another@example.org',now-300)
  ];
  let saved=account,reads=0;
  const sync=automaticMail(db,{sender:async()=>saved});
  const get=async path=>{
    if(path.startsWith('messages?'))return {messages};
    reads++;
    return messages.find(m=>path.startsWith('messages/'+m.id+'?'));
  };
  const data=async()=>{
    const clients=(await db.query("SELECT id,body->>'email' AS email FROM contacts WHERE body->>'kind'='client'")).rows;
    const d={inbox:box(),clients,leads:[],inquiries:[],deals:[],days:7};
    await db.transaction(tx=>sync.apply(tx,owner,d));
    return prepareFocus(d);
  };
  await sync.scan(account,get,now);
  const first=await data();
  assert.equal(first.inbox.rows.filter(t=>t.last_event==='For information').length,2);
  assert.deepEqual(focusRows(first).map(t=>t.lane),['reply']);
  const reply=first.inbox.rows.find(t=>t.last_event==='Reply received');
  assert.equal(reply.readerId,'<question@mx.test>');
  const events=Object.values(first.inbox.matching.days).flatMap(d=>d.latest).filter(e=>e.thread===reply.id);
  assert.deepEqual(events.map(e=>[e.readerId,e.subject]),[['<question@mx.test>','Site meeting'],['<cc@mx.test>','Copy']]);
  assert.equal(Object.values(first.inbox.matching.days).reduce((n,d)=>n+d.in+d.out,0),4);
  await sync.scan(account,async()=>{throw Error('temporary')},now+200000);
  const paused=await data();
  assert.equal(paused.inbox.matching.state,'paused');
  assert.equal(focusRows(paused).length,0);
  await sync.scan(account,get,now+250000);
  assert.equal(reads,4);
  assert.equal(focusRows(await data()).length,1);
  saved={...account,version:'next'};
  assert.equal((await data()).inbox.rows.length,0);
  saved={...account,subject:'other'};
  assert.equal((await data()).inbox.matching,undefined);
}));

test('large address lists split into bounded searches and a disappearing email cannot block the others',()=>withDB(async db=>{
  const clients=Array.from({length:145},(_,i)=>({id:'client-'+i,email:'office-'+i+'@building.example'}));
  for(const c of clients)await db.query("INSERT INTO bd_relationships(id,source_key,body) VALUES($1,$1,$2)",[c.id,JSON.stringify(c)]);
  const seen=new Set();
  let splits=0,reads=0;
  const ok=json=>({ok:true,json:async()=>json});
  const mail=businessMail(db,null,null,null,gmail,async(url,options)=>{
    assert.equal(options.method,'GET');
    const u=new URL(url);
    if(!u.pathname.endsWith('/messages')){
      reads++;
      return url.includes(uid(47))?{ok:false,status:404}:ok(msg(46,46,client,team));
    }
    const q=u.searchParams.get('q');
    const found=[...q.matchAll(/from:"([^"]+)"/g)].map(m=>m[1]);
    assert.ok(found.length>0&&found.length<=5&&q.length<800);
    if(found.length>3){splits++;return {ok:false,status:400}}
    for(const email of found)seen.add(email);
    return ok({messages:[{id:uid(46)},{id:uid(47)}]});
  });
  await mail.tick();
  const data=await db.transaction(tx=>readCRM(tx,owner,true,false,[],mail));
  assert.equal(data.inbox.matching.state,'ready');
  assert.ok(splits>=25);
  assert.ok(clients.every(c=>seen.has(c.email)));
  assert.equal(reads,2);
  assert.deepEqual(focusRows(data).map(a=>a.lane),['reply']);
}));

test('a successful empty search page cannot hide other clients and broken JSON never publishes a partial result',()=>withDB(async db=>{
  for(let i=0;i<26;i++){
    const id='zero-'+i;
    await db.query("INSERT INTO bd_relationships(id,source_key,body) VALUES($1,$1,$2)",[id,JSON.stringify({id,email:id+'@empty.test'})]);
  }
  const simulate=async(bad)=>{
    const pages=[new Response(null,{status:204}),new Response(''),new Response('null'),
      new Response('{}'),new Response(bad?'{broken':'{"resultSizeEstimate":0}')];
    const mail=businessMail(db,null,null,null,gmail,async(url,options)=>{
      assert.equal(options.method,'GET');
      const u=new URL(url);
      if(u.pathname.endsWith('/messages')){
        assert.match(u.searchParams.get('fields'),/resultSizeEstimate/);
        return pages.shift()||Response.json({messages:[{id:uid(9)}]});
      }
      return Response.json(msg(9,9,client,team));
    });
    await mail.tick();
    return db.transaction(tx=>readCRM(tx,owner,true,false,[],mail));
  };
  const data=await simulate(false);
  assert.equal(data.inbox.matching.state,'ready');
  assert.deepEqual(focusRows(data).map(a=>a.lane),['reply']);
  const broken=await simulate(true);
  assert.equal(broken.inbox.matching.state,'paused');
  assert.equal(focusRows(broken).length,0);
}));
