import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,loadWorkspace,one} from './database.mjs';
import {websiteAction,ownerWebsite,websiteSubmission} from './website-intake.mjs';
import {hash,now} from './rules.mjs';
import {reviewEntry} from '../intake-data.mjs';
import {service} from './http.mjs';
import {pages} from './pages.mjs';
import {contactDefaults} from './website-view.mjs';
import {memberNav,teamNav} from './site-nav.mjs';
import {localAuth} from './test-data.mjs';
import {request} from 'node:http';
import {once} from 'node:events';
import {hosting} from './hosting.mjs';
import {mailMessage} from './invitation-mail.mjs';

const db=new PGlite(),sent=[],owner={issuer:'test',subject:'owner',email:'info@terranode.ca',authTime:now()};
const origin='http://127.0.0.1:4475';
let rendered;
before(async()=>{await migrate(db);await migrate(db);rendered=await pages(true)});
after(()=>db.close());
beforeEach(async()=>{
  sent.length=0;
  await db.exec('TRUNCATE website_challenges,website_sessions,website_messages,website_requests,contacts,projects,entries,accounts,grants,invitations,quotes,audit,sessions,logins CASCADE; UPDATE workspace SET revision=0');
});
const mail={sender:async()=>({version:'fixture'}),website:(_sender,to,details)=>async()=>{sent.push({to,...details});return 'sent'}};
function context(extra={}){
  const cookies=new Map();
  return {mail,origin,db,digest:key=>hash(cookies.get(key)||''),setCookie:(key,value)=>cookies.set(key,value),...extra};
}
const draft=(email='client@example.invalid',fields={},kind='enquiry')=>({step:'start',id:randomUUID(),kind,fields:{
  name:'Fictional client',email,idea:'A fictional space',phone:'416 555 0100',reply:'Phone',consent:'on',...fields}});
async function action(input,ctx){
  delete ctx.deliver;delete ctx.changed;
  const result=await db.transaction(tx=>websiteAction(tx,input,ctx));
  if(ctx.deliver)result.delivery=await ctx.deliver();
  return result;
}
async function verify(input,ctx=context()){
  const challenge=await action(input,ctx),code=sent.at(-1).code;
  const result=await action({step:'verify',challenge:challenge.challenge,code},ctx);
  return {result,ctx,code,challenge:challenge.challenge};
}
const workspace=()=>db.transaction(tx=>loadWorkspace(tx,false));
test('verification creates one profile and review entry; it grants no project access',async()=>{
  const input=draft(),ctx=context();
  const pending=await action(input,ctx);
  assert.equal((await workspace()).contacts.length,0);
  const result=await action({step:'verify',challenge:pending.challenge,code:sent[0].code},ctx);
  assert.equal(result.requests.length,1);
  const w=await workspace();
  assert.equal(w.contacts.length,1);assert.equal(w.entries[0].status,'Review');
  assert.equal(w.entries[0].clientId,w.contacts[0].id);
  assert.equal(w.entries[0].websiteId,input.id);
  assert.equal((await db.query('SELECT * FROM accounts')).rows.length,0);
  assert.equal(w.projects.length,0);
  assert.equal((await action({step:'read'},ctx)).email,input.fields.email);
  await assert.rejects(()=>action({step:'verify',challenge:pending.challenge,code:sent[0].code},ctx),{status:403});
  const converted=reviewEntry(w.entries[0],'approve',{person:w.contacts[0].id,name:'Fictional project',lead:'Test'},w.projects,w.contacts);
  assert.ok(converted.project);assert.equal(w.contacts.length,1);
});
test('email verification retries cannot duplicate a submission or overwrite an existing profile',async()=>{
  const input=draft(),first=await verify(input);
  await db.exec("UPDATE audit SET at=now()-interval '2 minutes'");
  const second=await verify(input,context());
  assert.equal(second.result.requests.length,1);
  assert.equal((await workspace()).entries.length,1);
  const next=draft(input.fields.email,{name:'Another submitted name'});
  await db.exec("UPDATE audit SET at=now()-interval '2 minutes'");
  await verify(next);
  const w=await workspace();
  assert.equal(w.contacts.length,1);assert.equal(w.entries.length,2);
  assert.equal(w.contacts[0].name,'Fictional client');
  assert.equal(w.entries[0].clientId,w.entries[1].clientId);
});
test('email attempts commit, expire and stop after five wrong codes',async()=>{
  const ctx=context(),start=await action(draft(),ctx);
  const good=sent[0].code,bad=good==='000000'?'111111':'000000';
  for(let i=0;i<5;i++)assert.equal((await action({step:'verify',challenge:start.challenge,code:bad},ctx)).invalid,true);
  await assert.rejects(()=>action({step:'verify',challenge:start.challenge,code:good},ctx),{status:403});
  assert.equal((await workspace()).contacts.length,0);
  await db.exec("UPDATE audit SET at=now()-interval '2 minutes'");
  const another=await action(draft(),ctx);
  await db.query('UPDATE website_challenges SET expires=$1',[now()-1]);
  await assert.rejects(()=>action({step:'verify',challenge:another.challenge,code:sent.at(-1).code},ctx),{status:403});
});
test('email throttling is persistent and a mail outage never reports a received enquiry',async()=>{
  const ctx=context();await action(draft(),ctx);
  await assert.rejects(()=>action(draft(),ctx),{status:429});
  assert.equal(sent.length,1);assert.equal((await workspace()).entries.length,0);
  await assert.rejects(()=>action(draft('other@example.invalid'),context({mail:{sender:async()=>null}})),{status:412});
  assert.equal((await workspace()).entries.length,0);
});
test('staging accepts only the controlled owner mailbox',async()=>{
  await assert.rejects(()=>action(draft(),context({staging:true})),{status:403});
  await verify(draft('info@terranode.ca'),context({staging:true}));
  assert.equal(sent[0].to,'info@terranode.ca');
});
test('returning visitor sessions cannot bypass a controlled intake pause',async()=>{
  const {ctx}=await verify(draft());
  ctx.staging=true;
  await assert.rejects(()=>action({step:'read'},ctx),{status:403});
  await assert.rejects(()=>action({...draft(),step:'submit'},ctx),{status:403});
});
test('private inbox isolates submitters and excludes Hub profile fields',async()=>{
  const a=await verify(draft()),b=await verify(draft('second@example.invalid'));
  const w=await workspace();w.contacts[0].notes='Private internal note';
  await db.query('UPDATE contacts SET body=$1 WHERE id=$2',[JSON.stringify(w.contacts[0]),w.contacts[0].id]);
  const view=await action({step:'read'},a.ctx);
  assert.equal(view.requests.length,1);
  assert.ok(!JSON.stringify(view).includes('Private internal note'));
  assert.ok(!JSON.stringify(view).includes('profile'));
  await assert.rejects(()=>action({step:'reply',id:b.result.requests[0].id,message:randomUUID(),text:'Wrong recipient'},a.ctx),{status:404});
});
test('visitor messages and owner replies appear in the same enquiry; email notification is optional',async()=>{
  const {result,ctx}=await verify(draft());
  const id=result.requests[0].id,message=randomUUID();
  await action({step:'reply',id,message,text:'Is next month possible?'},ctx);
  assert.equal(sent.length,3);
  assert.equal(sent.at(-1).to,'info@terranode.ca');
  assert.equal(sent.at(-1).followup,true);
  assert.ok(sent.at(-1).received.endsWith('/admin/enquiries?request='+id));
  await action({step:'reply',id,message,text:'Is next month possible?'},ctx);
  assert.equal(sent.length,3,'retrying a message must not send a second email');
  assert.equal((await action({step:'read'},ctx)).requests[0].messages.length,1);
  const ownerCtx=context(),reply={step:'reply',id,message:randomUUID(),text:'We can discuss the programme.'};
  await db.transaction(tx=>ownerWebsite(tx,owner,reply,ownerCtx));
  assert.equal(sent.length,3);
  assert.equal((await action({step:'read'},ctx)).requests[0].messages.at(-1).author,'owner');
  await db.exec("UPDATE audit SET at=now()-interval '2 minutes'");
  const notify={...reply,message:randomUUID(),text:'An update',email:true};
  await db.transaction(tx=>ownerWebsite(tx,owner,notify,ownerCtx));
  assert.equal(sent.length,3);
  await ownerCtx.deliver();
  assert.equal(sent.at(-1).link,origin+'/connect?inbox=1');
  const again=await db.transaction(tx=>ownerWebsite(tx,owner,notify,context()));
  assert.equal(again.delivery,'sent');
});
test('vendor introductions are linked to vendor profiles and stay under review',async()=>{
  const input=draft('vendor@example.invalid',{company:'Fictional trade',trade:'Millwork',credentials:'Review required'},'vendor');
  delete input.fields.idea;delete input.fields.reply;
  await verify(input);
  const w=await workspace();
  assert.equal(w.contacts[0].kind,'vendor');assert.equal(w.entries[0].vendorId,w.contacts[0].id);
  assert.equal(w.entries[0].status,'Review');
});
test('a public change reference never grants access or attaches to an arbitrary project',async()=>{
  const input={step:'start',id:randomUUID(),kind:'change',fields:{name:'Fictional client',contact:'client@example.invalid',reference:'Unverified address',detail:'Adjust a door',consent:'on'}};
  assert.throws(()=>websiteSubmission({...input,fields:{...input.fields,consent:''}}),{status:400});
  await verify(input);
  const w=await workspace();
  assert.equal(w.entries[0].status,'Draft');assert.equal(w.entries[0].projectId,undefined);
  assert.match(w.entries[0].fields.detail,/Unverified address/);
  assert.throws(()=>websiteSubmission({...input,fields:{...input.fields,projectId:'private-project'}}),{status:400});
});
test('validation preserves schema and rejects oversized, unknown and invalid fields',()=>{
  for(const fields of [{email:'bad address'},{phone:'bad',reply:'Phone'},{space:'Invented'},{consent:''},{name:'x'.repeat(71)},{idea:'x'.repeat(2001)},{privateRates:'99'}])
    assert.throws(()=>websiteSubmission(draft(undefined,fields)),{status:400});
  assert.equal(websiteSubmission(draft()).fields.location,'To discuss');
});
test('logout and suspended access close enquiry sessions',async()=>{
  const {result,ctx}=await verify(draft());
  const w=await workspace(),c=w.contacts[0];
  await db.query("INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject) VALUES($1,$1,$1,'client',$2,'suspended','','test','client')",[c.id,c.email]);
  await assert.rejects(()=>action({step:'read'},ctx),{status:403});
  await db.query("UPDATE accounts SET state='active'");
  assert.equal((await action({step:'read'},ctx)).requests.length,1);
  await action({step:'leave'},ctx);
  await assert.rejects(()=>action({step:'read'},ctx),{status:401});
});
test('HTTP endpoints preserve owner authentication, same-origin writes and a valid workspace save',async()=>{
  const server=service({origin,db,auth:localAuth,pages:rendered,intake:{mail}});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const call=(path,body,cookie='',extra={})=>new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port:server.address().port,path,method:body===undefined?'GET':path==='/draft'?'PUT':'POST',
      headers:{host:new URL(origin).host,origin,'content-type':'application/json',cookie,...extra}},res=>{
      let raw='';res.on('data',c=>raw+=c);res.on('end',()=>resolve({status:res.statusCode,cookie:res.headers['set-cookie']?.[0].split(';')[0],data:res.headers['content-type']?.includes('json')?JSON.parse(raw):raw}));
    });req.on('error',reject);req.end(body===undefined?undefined:JSON.stringify(body));
  });
  try{
    assert.equal((await call('/connect')).status,200);
    assert.equal((await call('/admin/enquiries')).status,303);
    assert.equal((await call('/admin/enquiries.js')).status,401);
    assert.equal((await call('/admin/enquiries',{step:'list'})).status,401);
    assert.equal((await call('/api/enquiry',draft(),'',{origin:'https://example.invalid'})).status,403);
    const ownerCookie=(await call('/auth/start',{next:'/admin'})).cookie;
    await verify(draft());
    const w=(await call('/draft',undefined,ownerCookie)).data;
    assert.equal((await call('/draft',w,ownerCookie)).status,200);
    assert.equal((await call('/admin/enquiries',{step:'list'},ownerCookie)).data.requests.length,1);
    assert.equal((await call('/admin/enquiries.js',undefined,ownerCookie)).status,200);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
});

test('returning visitors can reuse contact details without copying project notes or consent',()=>{
  const fields={name:'Jo',company:'New Build',reply:'Email',phone:'555',idea:'Private note',consent:'on'};
  const profile={email:'jo@example.com',requests:[{kind:'enquiry',fields}]};
  assert.deepEqual(contactDefaults(profile,'enquiry'),{email:profile.email,name:'Jo',company:'New Build',reply:'Email',phone:'555'});
  assert.deepEqual(contactDefaults(profile,'vendor'),{email:profile.email,name:'Jo'});
  assert.deepEqual(contactDefaults(null,'enquiry'),{email:'',name:''});
});

test('a remembered verified visitor can send another enquiry without another code',async()=>{
  const {ctx}=await verify(draft());
  const next=draft();
  const result=await action({...next,step:'submit'},ctx);
  assert.equal(result.requests.length,2);
  assert.equal(sent.filter(m=>m.code).length,1);
  assert.equal(sent.filter(m=>m.received).length,2);
  assert.equal((await workspace()).contacts.length,1);
  await action({...next,step:'submit'},ctx);
  assert.equal((await workspace()).entries.length,2);
  await assert.rejects(()=>action({...next,step:'submit',fields:{...next.fields,idea:'A different request'}},ctx),{status:409});
  await assert.rejects(()=>action({...draft('another@example.invalid'),step:'submit'},ctx),{status:403});
});
test('production provisioning is explicit and cannot open the staging database',()=>{
  const env={RENDER:'true',RENDER_SERVICE_TYPE:'web',RENDER_EXTERNAL_URL:'https://example.onrender.com',
    OPERATIONS_MODE:'production-setup',DATABASE_URL:'postgresql://fixture:fake@dpg-fixture-a/terranode_ops_production'};
  assert.equal(hosting(env).setup,true);
  assert.throws(()=>hosting({...env,DATABASE_URL:env.DATABASE_URL.replace('production','staging')}));
  assert.throws(()=>hosting({...env,OPERATIONS_MODE:'admin-staging'}));
  assert.throws(()=>hosting({...env,OPERATIONS_MODE:'admin-production'}));
});
test('production activation pins its host and database and starts in controlled mode',()=>{
  const env={RENDER:'true',RENDER_SERVICE_TYPE:'web',OPERATIONS_MODE:'admin-production',
    RENDER_EXTERNAL_URL:'https://terranode-admin-production-vw6k.onrender.com',APP_ORIGIN:'https://portal.terranode.ca',
    DATABASE_URL:'postgresql://fixture:fake@dpg-fixture-a/terranode_ops_production'};
  const active=hosting(env);
  assert.equal(active.origin,'https://portal.terranode.ca');
  assert.equal(active.production,true);assert.equal(active.controlled,true);
  assert.equal(hosting({...env,PRODUCTION_INTAKE:'open'}).controlled,false);
  for(const change of [{APP_ORIGIN:'https://terranode.ca'},{APP_ORIGIN:'https://other.example'},
    {RENDER_EXTERNAL_URL:'https://staging.onrender.com'},{PRODUCTION_INTAKE:'typo'},
    {DATABASE_URL:env.DATABASE_URL.replace('production','staging')}])
    assert.throws(()=>hosting({...env,...change}));
});
test('production health probes accept only the designated hosts and expose no other routes',async()=>{
  const prod='https://portal.terranode.ca',alias='terranode-admin-production-vw6k.onrender.com';
  const content=await pages(false,true,false,false,'Production');
  const target=service({origin:prod,db,auth:null,pages:content,adminOnly:true,production:true,healthHosts:[alias]});
  target.listen(0,'127.0.0.1');await once(target,'listening');
  const visit=(path,host)=>new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port:target.address().port,path,headers:{host}},res=>{
      res.resume();res.on('end',()=>resolve(res.statusCode));
    });req.on('error',reject);req.end();
  });
  try{
    assert.equal(await visit('/health','portal.terranode.ca'),200);
    assert.equal(await visit('/health',alias),200);
    assert.equal(await visit('/health','unrelated.example'),403);
    assert.equal(await visit('/admin',alias),403);
    assert.equal(await visit('/admin','portal.terranode.ca'),403);
    assert.equal(await visit('/connect','portal.terranode.ca'),404);
  }finally{await new Promise(resolve=>target.close(resolve))}
});
test('Inquiries has one label across desktop and mobile, preserving bookmarks and request types',()=>{
  for(const html of [memberNav(false),memberNav(true),teamNav(),rendered.website,rendered.websiteAdmin]){
    assert.match(html,/>Inquiries<\/a>/);
    assert.doesNotMatch(html,/>My (?:i|e)nquiries<|>Enquiries</i);
  }
  assert.match(memberNav(false),/href="\/connect\?inbox=1">Inquiries/);
  assert.match(teamNav(),/href="\/admin\/enquiries">Inquiries/);
  assert.match(rendered.website,/>New inquiry<\/a>/);
  assert.equal(websiteSubmission(draft()).kind,'enquiry');
});

test('production enquiry pages distinguish controlled setup from the client-facing release',async()=>{
  const controlled=await pages(false,true,true,true,'Production',true);
  const open=await pages(false,true,true,true,'Production',false);
  assert.match(controlled.website,/Controlled inquiries/);
  assert.doesNotMatch(open.website,/Private staging|Controlled inquiries/);
  assert.match(open.admin,/data-production/);
  assert.ok(open.portalLogin===open.google['/login']);
  assert.ok(open.portalLogin.includes('aria-label="Choose access"'));
  for(const role of ['client','vendor','team']){
    assert.ok(open.portalLogin.includes('type="radio" name="access" value="'+role+'"'));
  }
  assert.ok(open.portalLogin.includes('src="/portal-login.js"'));
  assert.ok(!open.portalLogin.includes('src="/login.js"'));
  assert.ok(open.invite.includes('By invitation'));
  assert.ok(!open.invite.includes('name="access"'));
});
async function privateService(controlled){
  const prod='https://portal.terranode.ca',host=new URL(prod).host;
  const driveEnv={OPERATIONS_MODE:'admin-production',PRODUCTION_INTAKE:controlled?'owner':'open',
    PRODUCTION_SHEETS:'on',PRODUCTION_PROJECT_CHAT:'on',PRODUCTION_BUSINESS:'on',PRODUCTION_BUSINESS_GMAIL:'on'};
  const {productionFeatures}=await import('./release.mjs');
  const flags=productionFeatures(prod,driveEnv,true,true,controlled);
  const content=await pages(false,true,true,true,'Production',controlled,flags);
  const auth={google:true,owner:{},accepts:async()=>true};
  const target=service({origin:prod,db,auth,pages:content,adminOnly:true,portals:true,production:true,controlled,driveEnv,intake:{mail}});
  const cookie='__Host-tn-owner=fictional-owner';
  await db.query('INSERT INTO sessions(digest,audience,principal,expires,last_seen) VALUES($1,$2,$3,$4,$5)',
    [hash('fictional-owner'),'owner',JSON.stringify({...owner,audience:'owner'}),now()+3600,now()]);
  target.listen(0,'127.0.0.1');await once(target,'listening');
  const visit=(path,body,session='',site=prod)=>new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port:target.address().port,path,method:body?'POST':'GET',
      headers:{host,origin:site,cookie:session,'content-type':'application/json'}},res=>{
      let text='';
      res.on('data',part=>text+=part);
      res.on('end',()=>resolve({status:res.statusCode,location:res.headers.location,headers:res.headers,text}));
    });req.on('error',reject);req.end(body?JSON.stringify(body):undefined);
  });
  return {target,visit,cookie};
}
test('production release isolates new services from signed-out visitors and ordinary portal sessions',async()=>{
  const {target,visit,cookie}=await privateService(false);
  try{
    const path='/admin/outreach',read={action:'read'};
    for(const entry of ['/login','/login?role=team','/portal/login?role=team'])
      assert.equal((await visit(entry,undefined,cookie)).location,path);
    for(const entry of ['/login?role=client','/portal/login?role=vendor','/login?next=/admin/drive','/login?security=passkey'])
      assert.equal((await visit(entry,undefined,cookie)).status,200);
    assert.equal((await visit(path)).location,'/login?role=team&next=%2Fadmin%2Foutreach');
    assert.equal((await visit(path,read)).status,401);
    assert.equal((await visit(path,read,cookie,'https://terranode.ca')).status,403);
    assert.equal((await visit(path,read,'__Host-tn-portal=fictional-owner')).status,401);
    const page=await visit(path,undefined,cookie);
    assert.equal(page.status,200);
    assert.ok(page.headers['cache-control'].includes('no-store'));
    assert.equal((await visit(path+'.js',undefined,cookie)).status,200);
    const data=JSON.parse((await visit(path,read,cookie)).text);
    assert.ok(data.prepared&&data.sheets);
    assert.equal(data.inbox.configured,false);
    assert.equal((await visit(path,{action:'practice'},cookie)).status,403);
    assert.equal((await visit(path,{action:'mail.send',id:'unavailable'},cookie)).status,400);
    assert.equal((await visit('/admin/drive/master',{action:'enroll'})).status,401);
    assert.equal((await visit('/admin/drive/rehearsal',{action:'start'},cookie)).status,404);
    const status=JSON.parse((await visit('/admin/drive/status',undefined,cookie)).text);
    assert.ok(status.master&&!status.trial);
    assert.equal(sent.length,0);
  }finally{await new Promise(resolve=>target.close(resolve))}
});
test('controlled production blocks outside enquiries and keeps Drive owner-only',async()=>{
  const {target,visit,cookie}=await privateService(true);
  try{
    assert.equal((await visit('/login?role=team',undefined,cookie)).location,'/admin');
    assert.equal((await visit('/admin/outreach',{action:'read'},cookie)).status,404);
    const before=(await one(db,"SELECT last_seen FROM sessions WHERE digest=$1",[hash('fictional-owner')])).last_seen;
    for(const site of ['https://terranode.ca','https://www.terranode.ca']){
      const res=await visit('/api/navigation',undefined,cookie,site);
      assert.equal(res.headers['access-control-allow-origin'],site);
      assert.equal(res.headers['access-control-allow-credentials'],'true');
      assert.equal(res.headers['cache-control'],'private, no-store');
      assert.equal(res.headers.vary,'Origin');
      assert.equal(res.headers['set-cookie'],undefined);
      assert.deepEqual(JSON.parse(res.text),{workspace:'team'});
      assert.deepEqual(JSON.parse((await visit('/api/navigation',undefined,'',site)).text),{workspace:null});
      assert.equal((await visit('/draft',undefined,'',site)).headers['access-control-allow-origin'],undefined);
    }
    for(const origin of ['https://else.terranode.ca','https://terranode.ca.example.com','http://terranode.ca','null']){
      const res=await visit('/api/navigation',undefined,cookie,origin);
      assert.equal(res.status,403);
      assert.equal(res.headers['access-control-allow-origin'],undefined);
    }
    assert.equal((await one(db,"SELECT last_seen FROM sessions WHERE digest=$1",[hash('fictional-owner')])).last_seen,before);
    assert.equal((await visit('/admin/drive',undefined,cookie)).status,200);
    const thread='/admin/enquiries?request='+randomUUID();
    assert.equal((await visit(thread)).location,'/login?next='+encodeURIComponent(thread));
    assert.equal((await visit('/admin/enquiries?request=bad')).location,'/login?next=%2Fadmin%2Fenquiries');
    assert.equal((await visit('/admin/drive')).location,'/login?next=%2Fadmin%2Fdrive');
    assert.equal((await visit('/admin/drive/status')).status,401);
    assert.equal((await visit('/admin/mail/status',undefined,cookie)).status,200);
    assert.equal((await visit('/admin/drive/callback?state=gmail.fixture',undefined,cookie)).location,'/admin/mail?authorization=failed');
    assert.equal((await visit('/api/enquiry',draft())).status,403);
    assert.equal((await visit('/api/enquiry',draft('info@terranode.ca'))).status,200);
  }finally{await new Promise(resolve=>target.close(resolve))}
});
test('only controlled production can remove a marked rehearsal and its disposable profile',async()=>{
  const input=draft('info@terranode.ca');input.fields.name='Rehearsal '+input.id;
  const {ctx}=await verify(input);
  await action({step:'reply',id:input.id,message:randomUUID(),text:'Disposable message'},ctx);
  const remove={step:'remove-test',id:input.id};
  for(const settings of [{},{production:true},{controlled:true},{production:true,controlled:false}])
    await assert.rejects(()=>db.transaction(tx=>ownerWebsite(tx,owner,remove,context(settings))),{status:403});
  const result=await db.transaction(tx=>ownerWebsite(tx,owner,remove,context({production:true,controlled:true})));
  assert.equal(result.removed,true);
  const w=await workspace();assert.equal(w.contacts.length,0);assert.equal(w.entries.length,0);
  assert.equal((await db.query('SELECT * FROM website_requests')).rows.length,0);
  assert.equal((await db.query('SELECT * FROM website_messages')).rows.length,0);
});
for(const kind of ['vendor','change'])test('controlled '+kind+' rehearsals remove their isolated form, messages and profile',async()=>{
  const id=randomUUID(),marker='Rehearsal '+id;
  const fields=kind==='vendor'?
    {name:marker,email:'info@terranode.ca',company:marker,trade:'Fictional trade',consent:'on'}:
    {name:marker,contact:'info@terranode.ca',reference:'Fictional site',detail:'Fictional change',consent:'on'};
  const {ctx}=await verify({step:'start',id,kind,fields},context({staging:true}));
  await action({step:'reply',id,message:randomUUID(),text:'Disposable message'},ctx);
  const before=await workspace();
  assert.equal(before.entries[0].status,kind==='change'?'Draft':'Review');
  assert.equal(before.contacts[0].kind,kind==='vendor'?'vendor':'client');
  await db.transaction(tx=>ownerWebsite(tx,owner,{step:'remove-test',id},context({production:true,controlled:true})));
  const after=await workspace();
  assert.equal(after.contacts.length,0);assert.equal(after.entries.length,0);
  assert.equal((await db.query('SELECT * FROM website_requests')).rows.length,0);
  assert.equal((await db.query('SELECT * FROM website_messages')).rows.length,0);
  assert.equal((await db.query("SELECT * FROM audit WHERE action='website.rehearsal.removed'")).rows.length,1);
});
test('cleanup refuses unmarked or linked website requests',async()=>{
  const input=draft('info@terranode.ca');
  await verify(input);
  const remove={step:'remove-test',id:input.id},controlled=context({production:true,controlled:true});
  await assert.rejects(()=>db.transaction(tx=>ownerWebsite(tx,owner,remove,controlled)),{status:403});
  const request=(await db.query('SELECT * FROM website_requests WHERE id=$1',[input.id])).rows[0];
  request.fields.name='Rehearsal '+input.id;
  await db.query('UPDATE website_requests SET fields=$1 WHERE id=$2',[JSON.stringify(request.fields),input.id]);
  const entry=(await workspace()).entries[0];entry.projectId=randomUUID();
  await db.query('UPDATE entries SET body=$1 WHERE id=$2',[JSON.stringify(entry),entry.id]);
  await assert.rejects(()=>db.transaction(tx=>ownerWebsite(tx,owner,remove,controlled)),{status:409});
  assert.equal((await db.query('SELECT * FROM website_requests')).rows.length,1);
  assert.equal((await workspace()).contacts.length,1);
});
test('removing a rehearsal preserves an existing company profile and its earlier enquiry',async()=>{
  const original=draft('info@terranode.ca',{name:'Existing company contact'});
  const {ctx}=await verify(original);
  const input=draft('info@terranode.ca');input.fields.name='Rehearsal '+input.id;
  await action({...input,step:'submit'},ctx);
  await db.transaction(tx=>ownerWebsite(tx,owner,{step:'remove-test',id:input.id},context({production:true,controlled:true})));
  const w=await workspace();
  assert.equal(w.contacts.length,1);assert.equal(w.contacts[0].name,'Existing company contact');
  assert.equal(w.entries.length,1);assert.equal(w.entries[0].id,original.id);
});
test('production enquiry notices use production branding without exposing private message text',()=>{
  const received='https://portal.terranode.ca/admin/enquiries?request=12345678-1234-1234-1234-123456789012';
  const raw=Buffer.from(mailMessage({to:'info@terranode.ca',website:true,received,followup:true,production:true}),'base64url').toString();
  const [plain,html,image]=[...raw.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([a-zA-Z0-9+/=\r\n]+)/g)].map(m=>Buffer.from(m[1],'base64'));
  const body=plain.toString();
  assert.match(raw,/multipart\/related/);
  assert.equal(image.subarray(0,3).toString(),'GIF');
  assert.ok(html.toString().includes('src="cid:'+raw.match(/Content-ID: <([^>]+)>/)[1]+'"'));
  assert.doesNotMatch(html.toString(),/src="(?:https?:|data:)/);
  assert.match(raw,/Subject: Terranode \| New message on a website inquiry/);
  assert.doesNotMatch(raw,/staging/i);assert.doesNotMatch(body,/staging/i);
  assert.ok(body.includes(received));
  assert.doesNotMatch(body,/client name|project detail/i);
  const staged=Buffer.from(mailMessage({to:'info@terranode.ca',website:true,code:'123456'}),'base64url').toString();
  assert.match(staged,/staging/i);
});
test('an existing additional contact reuses the company profile without receiving another person’s enquiries',async()=>{
  await verify(draft());
  const w=await workspace(),profile=w.contacts[0];
  profile.people=[{id:randomUUID(),name:'Second contact',email:'additional@example.invalid'}];
  await db.query('UPDATE contacts SET body=$1 WHERE id=$2',[JSON.stringify(profile),profile.id]);
  const additional=await verify(draft('additional@example.invalid',{name:'Second contact'}));
  const next=await workspace();
  assert.equal(next.contacts.length,1);
  assert.ok(next.entries.every(r=>r.clientId===profile.id));
  assert.equal(additional.result.requests.length,1);
});
test('active project members can open their enquiries without another email code',async()=>{
  await verify(draft());
  const w=await workspace(),profile=w.contacts[0],principal={issuer:'test',subject:'existing-member',email:profile.email,audience:'portal',kind:'client',authTime:now()};
  await db.query("INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject) VALUES($1,$1,$1,'client',$2,'active','','test','existing-member')",[profile.id,profile.email]);
  const ctx=context({portalAuth:{accepts:()=>true}});
  ctx.setCookie('portal','fixture-session',3600);
  await db.query("INSERT INTO sessions(digest,audience,principal,expires,last_seen) VALUES($1,'portal',$2,$3,$4)",[hash('fixture-session'),JSON.stringify(principal),now()+3600,now()]);
  assert.equal((await action({step:'read'},ctx)).requests.length,1);
  await assert.rejects(()=>action({step:'read'},{...ctx,staging:true}),{status:403});
  assert.equal(sent.filter(m=>m.code).length,1);
  await action({step:'leave'},ctx);
  await assert.rejects(()=>action({step:'read'},ctx),{status:401});
});

async function clientChat(){
  const email='practice@example.invalid',pilot=hash(email),profile=randomUUID(),project=randomUUID(),account=randomUUID();
  const p={id:project,clientId:profile,name:'Test fit-out',code:'TN-SAMPLE',notes:'Private costing'};
  await db.query('INSERT INTO contacts VALUES($1,1,$2)',[profile,JSON.stringify({id:profile,kind:'client',name:'Test client',email})]);
  await db.query('INSERT INTO projects VALUES($1,1,$2,$3)',[project,JSON.stringify(p),profile]);
  await db.query("INSERT INTO accounts VALUES($1,$2,$2,'client',$3,'active','2099-01-01','test','client')",[account,profile,email]);
  await db.query("INSERT INTO grants VALUES($1,$2,'',false,false,false)",[project,account]);
  const principal={issuer:'test',subject:'client',email,audience:'portal',kind:'client',authTime:now()};
  const ctx=context({portalAuth:{accepts:()=>true},staging:true,pilot});
  ctx.setCookie('portal','client-test');
  await db.query("INSERT INTO sessions(digest,audience,principal,expires,last_seen) VALUES($1,'portal',$2,$3,$4)",[hash('client-test'),JSON.stringify(principal),now()+3600,now()]);
  const member=input=>action(input,ctx);
  const team=async(input,extras={})=>{
    const env=context({pilot,...extras});
    const result=await db.transaction(tx=>ownerWebsite(tx,owner,input,env));
    if(env.deliver)result.delivery=await env.deliver();
    return result;
  };
  const {requests:[thread]}=await member({step:'read'});
  return {ctx,member,team,thread,p,account,profile};
}
test('staging chat requires the exact invited member and separates jobs, notifications and history',async()=>{
  const {ctx,member,team,thread,p,account,profile}=await clientChat();
  const id=thread.id;
  assert.equal(thread.project,p.id);
  assert.doesNotMatch(JSON.stringify(thread),/Private costing|profile|account/);
  await assert.rejects(()=>member({step:'login',email:'practice@example.invalid'}),{status:403});
  await assert.rejects(()=>action({step:'read'},{...ctx,production:true}),{status:403});
  const second={...p,id:randomUUID(),name:'Other job'};
  await db.query('INSERT INTO projects VALUES($1,2,$2,$3)',[second.id,JSON.stringify(second),profile]);
  assert.equal((await team({step:'list'})).requests.length,1);
  await db.query("INSERT INTO grants VALUES($1,$2,'',false,false,false)",[second.id,account]);
  const same=await member({step:'read'});
  assert.equal(same.requests.length,2);
  const reply={step:'reply',id,message:randomUUID(),text:'Private message from client'};
  assert.equal((await member(reply)).delivery,'sent');
  assert.equal((await member(reply)).delivery,'sent');
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,'info@terranode.ca');
  assert.ok(sent[0].received.endsWith('?request='+id));
  const {request:r}=await team({step:'read',id});
  assert.equal(r.messages[0].body,reply.text);
  assert.ok(+new Date(r.messages[0].created)>0);
  assert.equal(r.readOnly,false);
  const answer={step:'reply',id,message:randomUUID(),text:'Private answer from team'};
  assert.equal((await team(answer)).delivery,'sent');
  assert.equal(sent[1].to,'practice@example.invalid');
  assert.ok(sent[1].link.endsWith('?inbox=1&request='+id));
  assert.doesNotMatch(JSON.stringify(sent),/Private/);
  const later=await member({step:'read'});
  assert.equal(later.requests.find(q=>q.id===id).messages.at(-1).body,answer.text);
  assert.deepEqual(later.requests.find(q=>q.id!==id).messages,[]);
  await db.query("UPDATE grants SET last_day='2000-01-01' WHERE project=$1",[p.id]);
  assert.equal((await member({step:'read'})).requests.length,1);
  await assert.rejects(()=>member(reply),{status:404});
  assert.ok((await team({step:'read',id})).request.readOnly);
  await assert.rejects(()=>team(answer),{status:403});
  await db.query("UPDATE accounts SET state='suspended'");
  await assert.rejects(()=>member({step:'read'}),{status:401});
  await db.query("UPDATE accounts SET state='active'");
  await db.query("UPDATE projects SET body=body||'{\"archivedOn\":\"2026-01-01\"}'::jsonb");
  await assert.rejects(()=>member({step:'read'}),{status:403});
});
test('a mail outage still saves chat, and cleanup matches only staged checks on the practice job',async()=>{
  const {ctx,team,member,thread,p}=await clientChat();
  const id=thread.id;
  ctx.mail={sender:async()=>null};
  const message=randomUUID();
  const output=await member({step:'reply',id,message,text:'Staging check · Club Nomad can open this project chat. Can you see this message?'});
  assert.equal(output.delivery,'disconnected');
  assert.equal((await team({step:'read',id})).request.messages.length,1);
  const clean={step:'clear-chat-check',id,ids:[message]};
  await assert.rejects(()=>team(clean),{status:403});
  await db.query("INSERT INTO drive_rehearsal(id,project,sample) VALUES(1,$1,'{}')",[p.id]);
  const saved=randomUUID();
  assert.equal((await team({step:'reply',id,message:saved,text:'Please keep this'},{mail:{sender:async()=>({}),website:()=>async()=>{throw Error()}}})).delivery,'failed');
  await assert.rejects(()=>team({...clean,ids:[saved]}),{status:403});
  assert.deepEqual((await team({step:'read',id})).request.checks,[message]);
  assert.equal((await team(clean)).removed,1);
  assert.equal((await member({step:'read'})).requests[0].messages[0].body,'Please keep this');
});

test('live project chat works without a pilot only while both sides are linked',async()=>{
  const {ctx,team,thread:{id},account}=await clientChat();
  const flags={production:true,staging:false,chatEnabled:true,pilot:null,controlled:false};
  const live=input=>action(input,{...ctx,...flags});
  assert.deepEqual((await live({step:'read'})).requests.map(r=>r.id),[id]);
  const reply={id,step:'reply',message:randomUUID(),text:'Mock question'};
  await live(reply);
  assert.equal((await team({step:'read',id},flags)).request.messages[0].body,reply.text);
  await team({...reply,message:randomUUID(),text:'Mock answer'},flags);
  assert.equal((await live({step:'read'})).requests[0].messages.at(-1).body,'Mock answer');
  await db.query('DELETE FROM grants WHERE account=$1',[account]);
  assert.deepEqual((await live({step:'read'})).requests,[]);
  await assert.rejects(()=>live({...reply,message:randomUUID()}),{status:404});
  assert.equal((await team({step:'read',id},flags)).request.readOnly,true);
  assert.equal(sent.length,2);
});
