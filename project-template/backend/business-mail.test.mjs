import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {migrate,one} from './database.mjs';
import {appleMessage,messageId} from './mail-message.mjs';
import {businessMail,mailbox,summarize,validDraft} from './business-mail.mjs';
import {localAuth} from './test-data.mjs';

const row={id:'test-1',title:'Example',thread:'12345678abcdef',original:'r-123456'};
const msg=(n,label,from)=>({internalDate:String(n),labelIds:[label],payload:{headers:[{name:'From',value:from},{name:'Message-Id',value:'<m'+n+'@mx.test>'}]}});
const contact={id:row.thread,messages:[msg(5000,'INBOX','user@example.org'),msg(1999,'SENT'),msg(6999,'DRAFT')]};
const grant={access:async()=>({token:'mock'}),sender:async()=>({version:'test'})};
const response=v=>({ok:true,json:()=>v});
test('Business Gmail verifies a saved grant at startup without opening a thread or sending mail',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);
    const calls=[],owner=localAuth.local({audience:'owner'},{});let linked=false;
    const saved={sender:async()=>linked?{version:'v1'}:null,
      access:async version=>calls.push(version),
      check:async()=>({connected:true,renewed:'2026-12-27T10:00:00Z',problem:''})};
    const api=businessMail(db,null,null,null,saved,async()=>calls.push('unexpected Gmail request'));
    await api.tick(true);
    assert.deepEqual(calls,[]);
    linked=true;
    await api.tick(true);
    await api.tick();
    assert.deepEqual(calls,['v1']);
    const input={action:'mail.check'};
    await assert.rejects(api.handle({audience:'portal'},'',input),{status:403});
    assert.deepEqual(await api.handle(owner,'',input),await saved.check());
    assert.deepEqual(calls,['v1']);
  }finally{await db.close()}
});
test('Mail links accept a single safe RFC ID and never treat arbitrary headers as URLs',()=>{
  const id='<M+65.x=1@mail.test>';
  assert.equal(appleMessage(id),'message://%3CM%2B65.x%3D1%40mail.test%3E');
  for(const value of [null,1,'','not-a-header','mailto:s@example.org',id+'\r\nX: 1',
    '<//user@example.org>','<x%2f@example.org>','<x@domain.test?bcc=x>','<a"@mx.test>','<'+('x'.repeat(512))+'@mx.test>']){
    assert.equal(appleMessage(value),'');
  }
  const m=msg(1,'SENT');
  assert.equal(messageId(m),'<m1@mx.test>');
  m.payload.headers.push({name:'MESSAGE-ID',value:id});
  assert.equal(messageId(m),undefined);
  assert.equal(summarize(contact).readerId,'<m5000@mx.test>');
  assert.equal(summarize({messages:[msg(100,'DRAFT')]}).readerId,undefined);
});
test('reply tracking excludes drafts, self, automated and unrelated incoming messages',()=>{
  assert.equal(summarize(contact).reply.getTime(),5000);
  const t={messages:[msg(100,'INBOX','early@example.org'),msg(200,'SENT'),msg(300,'INBOX','dp@terranode.ca'),
    msg(400,'INBOX','MAILER-DAEMON@example.org'),msg(500,'TRASH','person@example.org')]};
  assert.equal(summarize(t).reply,null);
  assert.equal(summarize(t).held,'Automated response');
  assert.equal(summarize(t).readerId,undefined);
});
test('only linked thread metadata is polled, with no redirects or list calls',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);await migrate(db);
    await db.query("INSERT INTO business_threads(id,title,thread,subject) VALUES('a','Example',$1,'')",[row.thread]);
    let n=0;
    const api=businessMail(db,null,null,null,grant,async(url,opts)=>{
      n++;assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');
      assert.equal(new URL(url).pathname,'/gmail/v1/users/me/threads/'+row.thread);
      assert.ok(new URL(url).searchParams.getAll('metadataHeaders').includes('Message-ID'));
      assert.equal(new URL(url).searchParams.get('format'),'metadata');return response(contact);
    });
    await api.tick();await api.tick();
    assert.equal(n,1);
    const record=await one(db,'SELECT * FROM business_threads');
    assert.equal(record.last_event,'Reply received');assert.equal(record.reply_at.getTime(),5000);
    const tracked={...record},snapshot={clients:[],leads:[],inbox:{connected:true,renewed:true,rows:[tracked]}};
    await api.match(db,{},snapshot);
    assert.equal(tracked.readerId,'<m5000@mx.test>');
    assert.doesNotMatch(JSON.stringify(record),/@mx.test/);
    snapshot.inbox.rows=[{...record,signal:'changed'}];
    await api.match(db,{},snapshot);
    assert.equal(snapshot.inbox.rows[0].readerId,undefined);
    await assert.rejects(api.handle({audience:'portal'},'',{action:'mail.open'}),{status:403});
    await assert.rejects(api.handle(localAuth.local({audience:'owner'},{}),'',{action:'mail.send'}),{status:400});
  }finally{await db.close()}
});
test('even the owner cannot compose, upload, save, send, import or delete mail in the Hub',async()=>{
  const owner=localAuth.local({audience:'owner'},{});
  for(const mode of ['admin-staging','admin-production']){
    const api=businessMail(null,null,null,{OPERATIONS_MODE:mode,BUSINESS_DRAFT_DELIVERY:'enabled'},grant,()=>assert.fail('Unexpected request'));
    const reads=mailbox(grant,'v');
    assert.deepEqual(Object.keys(reads).sort(),['inspect','page','replacement','verifyOriginal']);
    assert.equal(validDraft('send'),false);
    for(const action of ['send','compose','inbox','open','save','files','cache','attach','target','renew','release',
      'draftGmail','draftList','draftOpen','draftImport','draftRemove','draftSave','draftReview','draftSimulate','draftDeliver']){
      await assert.rejects(api.handle(owner,'',{action:'mail.'+action,id:'x',confirm:true}),{status:400});
    }
  }
});
test('tracker links keep original drafts intact, preserve holds and roll back collisions',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);
    const owner=localAuth.local({audience:'owner'},{});
    const account={...grant,sender:async()=>({subject:owner.subject,version:'test'})};
    const threads=[row.thread,'fedcba9876543210'];
    const api=businessMail(db,null,null,{OPERATIONS_MODE:'admin-production'},account,async(url,opts)=>{
      const path=new URL(url);
      assert.equal(opts.method,'GET');
      assert.equal(path.searchParams.get('format'),'metadata');
      const id=path.pathname.split('/').pop();
      if(url.includes('/threads/'))return response({id,messages:[msg(6999,'DRAFT')]});
      return response({id,message:{threadId:threads[id===row.original?0:1],labelIds:['DRAFT'],id:'version1'}});
    });
    const outreach={row:12,sheet:'example_sheet_identifier_1',subject:'Restaurant details',message:'version1',
      email:'design@studio.test',role:'Designer',pdf:'Terranode-Design-Partners-One-Page.pdf',priority:'High',stage:'Hold'};
    const input={action:'mail.link',confirm:true,title:row.title,original:row.original,thread:row.thread,outreach};
    const link=body=>api.handle(owner,'',body);
    await assert.rejects(api.handle({audience:'portal'},'',input),{status:403});
    await assert.rejects(link({...input,outreach:{...outreach,message:'changed'}}),{status:409});
    await assert.rejects(link({...input,outreach:{...outreach,stage:'Sent by user'}}),{status:400});
    const {id}=await link(input);
    const {body}=await one(db,'SELECT body FROM bd_relationships');
    assert.equal(body.stage,'Hold');
    assert.equal(body.gmail.link,id);
    assert.equal(body.gmail.pdf,'pdf2');
    assert.equal(body.draft,undefined);
    assert.equal(body.sent,undefined);
    await assert.rejects(link(input),{status:409});
    const duplicate={...input,thread:threads[1],original:'r-222222'};
    await assert.rejects(link(duplicate),{status:409});
    assert.equal((await one(db,'SELECT count(*)::int AS n FROM business_threads')).n,1);
    await link({...duplicate,outreach:{...outreach,row:14,email:'another@studio.test',stage:'Draft for review'}});
    assert.equal((await one(db,'SELECT count(*)::int AS n FROM bd_relationships')).n,2);
  }finally{await db.close()}
});

test('only the fresh owner can link an explicit conversation, with no unlinked draft access',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);
    const owner=localAuth.local({audience:'owner'},{});
    const account={...grant,sender:async()=>({subject:owner.subject,version:'test'})};
    const calls=[];
    const api=businessMail(db,null,null,{OPERATIONS_MODE:'admin-production'},account,async(url,opts)=>{
      calls.push(opts.method);
      assert.equal(new URL(url).searchParams.get('format'),'metadata');
      return response(url.includes('/threads/')?contact:{id:row.original,message:{threadId:'wrong',labelIds:['DRAFT']}});
    });
    const input={action:'mail.link',thread:row.thread,title:row.title,confirm:true};
    await assert.rejects(api.handle({...owner,authTime:0},'',input),{status:428});
    await assert.rejects(api.handle(owner,'',{...input,thread:'../bad'}),{status:400});
    assert.equal(calls.length,0);
    await assert.rejects(api.handle(owner,'',{...input,original:row.original}),{status:409});
    const {id}=await api.handle(owner,'',input);
    await assert.rejects(api.handle(owner,'',input),{status:409});
    assert.equal((await one(db,'SELECT last_event FROM business_threads WHERE id=$1',[id])).last_event,'Reply received');
    assert.deepEqual(calls,['GET','GET','GET','GET']);
  }finally{await db.close()}
});
