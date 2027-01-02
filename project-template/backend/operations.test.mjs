import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {once} from 'node:events';
import {runInNewContext} from 'node:vm';
import {generateKeyPairSync,sign,randomBytes,createHash} from 'node:crypto';
import {isoCBOR} from '@simplewebauthn/server/helpers';
import {SignJWT,createLocalJWKSet} from 'jose';
import {calculatePKCECodeChallenge} from 'openid-client';
import {PGlite} from '@electric-sql/pglite';
import {service} from './http.mjs';
import {ownerChange} from './operations.mjs';
import {memberSignIn} from './member-signin.mjs';
import {hosting} from './hosting.mjs';
import {authentication} from './oidc.mjs';
import {migrate,one,loadWorkspace} from './database.mjs';
import {localAuth,seed} from './test-data.mjs';
import {pages} from './pages.mjs';
import {verifiedPrincipal,cookie} from './auth.mjs';
import {now,hash,memberInviteDigest} from './rules.mjs';
import {proposal,shift,iso,totals,blankProject,blankLine,categories,quoteOptions} from '../model.mjs';
import {billing,initialDraft,invoiceDraft,saveInvoice,recordPayment} from '../billing.mjs';
import {saveProject,photoAlbum,albumError} from '../hub-data.mjs';
import {draftEntry,reviewEntry} from '../intake-data.mjs';
import {mergeDecisions} from './owner-updates.mjs';
import {recordVendorEntry,vendorPortfolio,vendorTotals} from '../vendor-portfolio-data.mjs';
import {itemKey,productionItemKey,filingPlan} from './drive-plan.mjs';
import {folderLink,syncFiles,roots,productionRoots,parents} from './drive-files.mjs';
import {defaultInvoiceProfile,invoiceProfile} from '../invoice-profile.mjs';
import {bundle} from '../bundle.mjs';
import {loginContext,memberDestination} from './login-context.mjs';
import {ownerDestination,ownerForward,teamDestination} from './owner-return.mjs';
import {opensDashboard} from './team-routes.mjs';
import {stageOrigin} from './drive-workspace.mjs';
import {masters,masterStatus,applyMaster,syncMaster} from './master-sync.mjs';
import {workbookTabs,masterData} from './master-workbook.mjs';
import {propose,readInputs} from './master-model.mjs';
import {changeTrial,trialStatus,rememberSample,checkedProject,capturePracticeBilling} from './drive-rehearsal.mjs';
import {stagingJob,returnPath} from './drive-workspace.mjs';

process.env.TZ='America/Toronto';
const db=new PGlite();
const origin='http://127.0.0.1:4475';
let server,owner,draft,p,client,vendor,other,localPages;
before(async()=>{
  await migrate(db);
  await migrate(db);
  localPages=await pages(true);
});
after(async()=>{
  server?.close();
  await db.close();
});
beforeEach(async()=>{
  if(server){
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
  // Each fixture gets its own request limits as well as isolated records.
  server=service({db,origin,auth:localAuth,pages:localPages});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  await db.query('UPDATE invoice_settings SET body=$1 WHERE id=1',[JSON.stringify(defaultInvoiceProfile)]);
  await db.exec('TRUNCATE drive_items,drive_grant,gmail_grant,website_challenges,website_sessions; UPDATE drive_sync SET revision=NULL,synced_at=NULL,worker=NULL,lease_until=NULL');
  await db.exec('TRUNCATE contacts,projects,entries,accounts,grants,invitations,quotes,audit,sessions,logins,owner_passkey CASCADE; UPDATE workspace SET revision=0');
  await seed(db);
  owner=(await call('/auth/start',{next:'/admin'},'')).cookie;
  await reload();
});

function http(path,body,cookie='',extra={},target=server){
  return new Promise((resolve,reject)=>{
    const headers={host:new URL(origin).host,origin,'content-type':'application/json',cookie,...extra};
    const req=request({hostname:'127.0.0.1',port:target.address().port,path,headers,
      method:body===undefined?'GET':path==='/draft'?'PUT':'POST'},res=>{
      let text='';
      res.setEncoding('utf8');
      res.on('data',chunk=>text+=chunk);
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,cookie:res.headers['set-cookie']?.[0].split(';')[0],
        body:text&&res.headers['content-type']?.includes('json')?JSON.parse(text):text}));
    });
    req.on('error',reject);
    req.end(JSON.stringify(body));
  });
}
async function call(path,body,cookie=owner,expected=200){
  const response=await http(path,body,cookie);
  assert.equal(response.status,expected,path+' '+JSON.stringify(response.body).slice(0,200));
  return response;
}
async function reload(){
  draft=(await call('/draft')).body;
  [p]=draft.projects;
  [client,,vendor,other]=draft.contacts;
}
async function access(who,action='grant',values={},status=200){
  const result=await call('/admin/access',{revision:draft.revision,id:who.id,action,values:{project:p.id,...values}},owner,status);
  await reload();
  return result.body.invite;
}
async function login(who,invite,status=200){
  return (await call('/auth/start',{next:'/'+who.kind,email:who.email,invite},'',status)).cookie;
}
async function enroll(who,values){
  const session=await login(who,await access(who,'grant',values));
  await reload();
  return session;
}
async function issue(){
  const reviewed=proposal(p);
  await call('/admin/quotes',{revision:draft.revision,project:p.id,reviewed});
  await reload();
  return {project:p.id,ref:reviewed.ref,total:reviewed.total,decision:'Accepted'};
}

test('signed items, credits and change orders reconcile to the revised contract',async()=>{
  const c=await enroll(client,{quotes:true,decide:true,invoices:true});
  p.lines[0].detail='Hide line';
  p.summaryOnly=true;
  await call('/draft',draft);
  await reload();
  const decision=await issue();
  await call('/api/decision',decision,c);
  await reload();
  const original=p.quotes[0].sales;
  assert.equal(billing(p).next.share,20);
  const item=billing(p).items.find(r=>r.id===p.lines[0].id);
  assert.ok(item&&item.caption!==item.name);
  p.lines[0].rates[0]=12000;
  p.paymentPlan=[{label:'Revised',share:100}];
  const change=(evidence,amount)=>{
    const form={...draftEntry('change',{detail:'Door'}),status:'Review',projectId:p.id,clientId:p.clientId};
    const result=reviewEntry(form,'approve',{quote:decision.ref,label:'Door',days:'0',amount,evidence},draft.projects,draft.contacts);
    if(!result.error)draft.entries.push(form);
    return result;
  };
  assert.ok(change('CO-01','115.25').project);
  assert.ok(change('co-01','115.25').error);
  assert.ok(change('CO-02','-10').project);
  await call('/draft',draft);
  await reload();
  assert.equal(billing(p).contract,original+10525);
  assert.equal(billing(p).next.share,20);
  const write=async fields=>{
    const a=billing(p),input={...initialDraft(p,a),...fields};
    p.invoiceDrafts={[a.quote.option]:input};
    assert.ok(saveInvoice(p,invoiceDraft(a,input).bill));
    await call('/draft',draft);
    await reload();
  };
  const changeId=p.changes[0].id;
  const order={label:'Door',amount:'115.25',changeId};
  await write(order);
  assert.equal(billing(p).next.due,p.quotes[0].schedule[0].amount);
  assert.ok(invoiceDraft(billing(p),order).error);
  const selected={label:'Installation',amount:(item.amount/100).toFixed(2),itemIds:[item.id]};
  assert.ok(invoiceDraft(billing(p),{...selected,amount:'1'}).error);
  await write(selected);
  assert.ok(invoiceDraft(billing(p),selected).error);
  const view=(await call('/api/client',undefined,c)).body.rows[0].view;
  assert.equal(view.quotes[0].groups[0].amount,null);
  assert.deepEqual(view.invoices[0].work,[item.caption]);
  assert.doesNotMatch(JSON.stringify(view),/claims|itemIds|changeId|CO-01|White oak cabinets|"qty"/);
  const records=[...filingPlan(draft).values()];
  const copy=records.find(f=>f.name===decision.ref+'.txt').content;
  assert.match(copy,/PAYMENT SCHEDULE BEFORE HST/);
  assert.doesNotMatch(copy,/White oak cabinets|undefined|claims|12000/);
  assert.match(records.find(f=>f.name==='Change - CO-01.txt').content,/CAD 115\.25/);
  const replay=structuredClone(p.invoices[0]);
  replay.ref=billing(p).ref;
  p.invoices.unshift(replay);
  await call('/draft',draft,owner,400);
  await reload();
  p.changes[0].amount++;
  await call('/draft',draft,owner,400);
  await reload();
  await write({label:'Balance',amount:(billing(p).left/100).toFixed(2)});
  assert.equal(billing(p).left,0);
  assert.ok(change('CO-03','-0.01').error);
  assert.equal(p.invoices.reduce((v,i)=>v+i.sales,0),original+10525);
});

test('shared invoice details require the owner, survive migration and freeze on each issued client invoice',async t=>{
  const {visit,signed,change,enter}=await passkeyFixture(t);
  const c=await enter(await change(client,'grant',{quotes:true,invoices:true,decide:true}));
  const v=await enter(await change(vendor,'grant',{invoices:true}));
  const read=async()=>{
    const state=(await signed('/draft')).body;
    assert.ok(state.invoiceProfile);
    return state;
  };
  const initial=await read();
  assert.deepEqual(initial.invoiceProfile,defaultInvoiceProfile);
  const profile={...defaultInvoiceProfile,instructions:'Fictional payment details. Use the invoice number as reference.',address:'Sample billing address'};
  const body={revision:initial.revision,profile};
  for(const session of ['',c.session,v.session])
    assert.equal((await visit('/admin/billing',body,session)).status,401);
  assert.equal((await signed('/admin/billing',{...body,profile:{...profile,hst:'invalid'}})).status,400);
  assert.equal((await signed('/admin/billing',body)).status,200);
  assert.equal((await signed('/admin/billing',body)).status,409);
  await migrate(db);
  assert.deepEqual((await read()).invoiceProfile,profile);
  assert.equal((await one(db,"SELECT count(*)::int n FROM audit WHERE action='billing.update'")).n,1);
  const state=await read(),job=state.projects[0],reviewed=proposal(job);
  assert.equal((await signed('/admin/quotes',{revision:state.revision,project:job.id,reviewed})).status,200);
  assert.equal((await visit('/api/decision',{project:job.id,ref:reviewed.ref,total:reviewed.total,decision:'Accepted'},c.session)).status,200);
  const issue=async()=>{
    const state=await read(),job=state.projects[0],account=billing(job);
    const {bill}=invoiceDraft(account,initialDraft(job,account));
    assert.ok(saveInvoice(job,bill));
    assert.equal((await signed('/draft',state)).status,200);
    return structuredClone(bill);
  };
  const first=await issue();
  assert.deepEqual(first.issuer,profile);
  let saved=await read();
  saved.invoiceProfile.instructions='Unconfirmed top-level change';
  saved.projects[0].invoiceProfile.instructions='Unconfirmed project change';
  assert.equal((await signed('/draft',saved)).status,200);
  assert.deepEqual((await read()).invoiceProfile,profile);
  const next={...profile,instructions:'Updated instructions for future invoices.'};
  assert.equal((await signed('/admin/billing',{revision:(await read()).revision,profile:next})).status,200);
  const second=await issue();
  assert.deepEqual(second.issuer,next);
  saved=await read();
  const original=saved.projects[0].invoices.find(i=>i.ref===first.ref);
  assert.deepEqual(original.issuer,first.issuer);
  const forged=structuredClone(saved);
  forged.projects[0].invoices.find(i=>i.ref===first.ref).issuer.instructions=next.instructions;
  assert.equal((await signed('/draft',forged)).status,400);
  assert.ok(recordPayment(original,{id:'billing-receipt',amount:1200,date:iso()}));
  assert.equal((await signed('/draft',saved)).status,200);
  const view=(await visit('/api/client',undefined,c.session)).body.rows[0].view;
  assert.equal(view.invoices.find(i=>i.ref===first.ref).status,'Part paid');
  assert.deepEqual(view.invoices.find(i=>i.ref===first.ref).issuer,first.issuer);
  assert.equal(view.invoices.find(i=>i.ref===first.ref).client,client.name);
  const vendorView=(await visit('/api/vendor',undefined,v.session)).body;
  assert.doesNotMatch(JSON.stringify(vendorView),/payment details|instructions for future|775748213/);
  const copies=[...filingPlan(await read()).values()];
  const copy=copies.find(f=>f.name===first.ref+'.txt').content;
  assert.match(copy,/Legal payee   Life Build Canada Inc\./);
  assert.match(copy,/GST\/HST number   775748213/);
  assert.match(copy,/Fictional payment details/);
  assert.doesNotMatch(copy,/Updated instructions/);
  const stale=await read();
  stale.projects[0].invoiceProfile=profile;
  const a=billing(stale.projects[0]);
  assert.ok(saveInvoice(stale.projects[0],invoiceDraft(a,initialDraft(stale.projects[0],a)).bill));
  assert.equal((await signed('/draft',stale)).status,400);
  const ownerSession=await one(db,"SELECT digest,principal FROM sessions WHERE audience='owner' AND principal ? 'googleClient'");
  await db.query('UPDATE sessions SET principal=$1 WHERE digest=$2',
    [JSON.stringify({...ownerSession.principal,authTime:now()-601}),ownerSession.digest]);
  assert.equal((await signed('/admin/billing',{revision:(await read()).revision,profile})).status,428);
});

test('earlier invoices retain their original record while new issuer details render safely with optional fields blank',async()=>{
  const c=await enroll(client,{quotes:true,decide:true,invoices:true});
  await call('/api/decision',await issue(),c);await reload();
  const account=billing(p),bill=invoiceDraft(account,initialDraft(p,account)).bill;
  assert.ok(saveInvoice(p,bill));await call('/draft',draft);await reload();
  // Represent an invoice stored by the preceding release.
  await db.query("UPDATE projects SET body=jsonb_set(body,'{invoices,0}',(body#>'{invoices,0}')-'issuer') WHERE id=$1",[p.id]);
  await reload();
  assert.equal(p.invoices[0].issuer,undefined);
  assert.ok(recordPayment(p.invoices[0],{id:'legacy-payment',amount:p.invoices[0].total,date:iso()}));
  await call('/draft',draft);
  const old=(await call('/api/client',undefined,c)).body.rows[0].view.invoices[0];
  assert.equal(old.issuer,undefined);assert.equal(old.status,'Paid');
  const code=await bundle('invoices.mjs',{platform:'node',format:'esm'});
  const {invoiceView}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const html=invoiceView(bill);
  assert.match(html,/Legal payee.*Life Build Canada Inc\./);
  assert.match(html,/GST\/HST.*775748213/);
  assert.match(html,new RegExp('<dt>Bill to</dt><dd>'+p.client+'</dd>'));
  assert.doesNotMatch(html,/How to pay|Payment reference|RT0001|undefined/);
  assert.doesNotMatch(invoiceView(old),/Legal payee|775748213/);
  const injected={...bill,issuer:{...bill.issuer,name:'<img src=x>',instructions:'<script>alert(1)</script>\nSecond line'}};
  const escaped=invoiceView(injected);
  assert.doesNotMatch(escaped,/<script>|<img src=x>/);
  assert.match(escaped,/&lt;script&gt;|&#60;script&#62;/);
  assert.match(escaped,/Payment reference/);
  assert.deepEqual(invoiceProfile({...defaultInvoiceProfile,hst:' 123456789 rt0002 '}),{...defaultInvoiceProfile,hst:'123456789RT0002'});
  for(const value of [{},null,{...defaultInvoiceProfile,instructions:'x'.repeat(1201)},{...defaultInvoiceProfile,hst:'123456789RT'}])
    assert.throws(()=>invoiceProfile(value));
});

test('private link authorizes only published options and a single-use viewing code never grants approval',async t=>{
  const {visit,signed,connect,invite,accepted}=await mailFixture(t);
  const {enter}=portalRecipient(visit);
  p.summaryOnly=true;
  p.lines[1].scope='Extended';
  p.option='Base';
  const base=proposal(p);
  const save=await signed('/draft',draft);
  const extended=proposal({...p,option:'Extended'});
  const pair={revision:save.body.revision,project:p.id,reviewed:base,alternative:extended};
  assert.equal((await signed('/admin/quotes',{...pair,reviewed:{...base,total:1}})).status,409);
  assert.equal((await signed('/draft')).body.projects[0].quotes.length,0);
  const issued=await signed('/admin/quotes',pair);
  assert.equal(issued.status,200);
  const [first,second]=issued.body.projects[0].quotes;
  assert.equal(first.claims.length,1);
  assert.equal(second.claims.length,2);
  assert.equal(issued.body.projects[0].option,'Base');
  await connect();
  const request=await invite(client,'grant',{delivery:'manual',values:{project:p.id,quotes:true,decide:true}});
  const c=await enter(await legacyInvitation(request.body,client.email));
  const manage=(mode,extra={})=>signed('/admin/quote-links',{mode,project:p.id,ref:base.ref,...extra});
  assert.equal((await visit('/admin/quote-links',{mode:'status'},c.session)).status,401);
  const status=(await manage('status')).body;
  assert.equal(status.people.length,1);
  const recipient={account:status.people[0].id,recipient:client.email};
  assert.equal((await manage('email',{...recipient,recipient:vendor.email})).status,403);
  assert.equal(accepted.length,0);
  const sent=await manage('email',recipient);
  assert.equal(sent.body.delivery,'sent');
  assert.match(accepted[0].plain,/\/proposal#/);
  assert.doesNotMatch(accepted[0].plain,/Cedar|oak|PRJ-|Toronto/);
  const landing=await visit('/proposal');
  assert.equal(landing.status,200);
  assert.match(landing.headers['cache-control'],/no-store/);
  assert.doesNotMatch(landing.body,/Cedar House|jamie@example|admin\.js/);
  const secret=new URL(sent.body.link).hash.slice(1);
  const open=(step,extra={},cookie)=>visit('/api/proposal',{step,secret,...extra},cookie);
  assert.deepEqual((await open('open')).body,{available:true});
  assert.equal((await open('open',{selected:extended.ref},c.session)).body.url,'/client/'+p.id+'#quote='+extended.ref);
  assert.equal((await open('read')).status,403);
  assert.equal((await open('send')).body.delivery,'sent');
  assert.equal((await open('send')).status,429);
  const code=accepted[1].plain.match(/code is (\d{6})/)[1];
  assert.doesNotMatch(accepted[1].plain,/\/proposal#|Cedar|PRJ-/);
  assert.ok(!JSON.stringify((await db.query('SELECT digest,proof FROM quote_links')).rows).includes(secret));
  const wrong=code==='000000'?'999999':'000000';
  for(let i=0;i<5;i++)assert.equal((await open('verify',{code:wrong})).status,403);
  assert.equal((await open('verify',{code})).status,403);
  await db.query('UPDATE quote_links SET sent=sent-70');
  await open('send');
  const current=accepted.at(-1).plain.match(/code is (\d{6})/)[1];
  const preview=await open('verify',{code:current});
  assert.equal(preview.status,200);
  assert.equal(preview.body.quotes.length,2);
  assert.ok(preview.body.quotes.every(q=>q.viewer===client.email&&q.groups.every(g=>g.amount===null)));
  assert.doesNotMatch(JSON.stringify(preview.body),/markup|rates|qty|claims|tasks|invoices|actual|vendor|account/);
  assert.match(preview.headers['set-cookie'][0],/HttpOnly; SameSite=Lax; Secure; Max-Age=900/);
  assert.equal((await open('verify',{code:current})).status,403);
  assert.equal((await open('read',{},preview.cookie)).status,200);
  assert.equal((await open('choose',{selected:extended.ref},preview.cookie)).status,200);
  assert.equal((await open('choose',{selected:'unissued'},preview.cookie)).status,403);
  assert.equal((await visit('/api/client',undefined,preview.cookie)).status,401);
  const body={ref:extended.ref,project:p.id,total:extended.total,decision:'Accepted'};
  assert.equal((await visit('/api/decision',body,preview.cookie)).status,401);
  assert.equal((await visit('/api/quote-view',{project:p.id,ref:base.ref},c.session)).status,200);
  const stats=(await manage('status')).body;
  assert.equal(stats.opens,2);
  assert.equal(stats.repeats,1);
  await signed('/admin/mail/disconnect',{});
  assert.deepEqual((await open('open')).body,{available:false});
  assert.equal((await open('send')).status,412);
  assert.equal((await visit('/api/decision',body,c.session)).status,200);
  assert.equal((await open('read',{},preview.cookie)).status,403);
  assert.equal((await manage('copy',recipient)).status,403);
  assert.equal((await signed('/draft')).body.projects[0].quotes.find(q=>q.status==='Accepted').ref,extended.ref);
});

test('link rotation, access suspension and disabling immediately end private quote links',async()=>{
  await enroll(client,{quotes:true});
  const {project,ref}=await issue();
  const info=await call('/admin/quote-links',{mode:'status',project,ref});
  const manage=async mode=>(await call('/admin/quote-links',{mode,project,ref,account:info.body.people[0].id,recipient:client.email})).body;
  const link=async()=>new URL((await manage('copy')).link).hash.slice(1);
  const first=await link(),second=await link();
  const check=(secret,status)=>call('/api/proposal',{step:'open',secret},'',status);
  await check(first,403);
  assert.deepEqual((await check(second,200)).body,{available:false});
  await db.query('UPDATE quote_links SET last_day=$1',[shift(iso(),-1)]);
  await check(second,403);
  await manage('disable');
  await check(second,403);
  const third=await link();
  await access(client,'suspend');
  await check(third,403);
  await access(client,'resume');
  await check(third,403);
  const last=await link();
  await access(client,'remove');
  await check(last,403);
});

test('routes require the right audience, same-origin JSON writes and a live session',async()=>{
  const res=await call('/admin',undefined,'',303);
  assert.match(res.headers.location,/login/);
  assert.match(res.headers['cache-control'],/no-store/);
  await call('/admin.js',undefined,'',401);
  await call('/draft',undefined,'',401);
  await call('/api/client',undefined,owner,401);
  assert.equal((await http('/draft',draft,owner,{origin:'https://wrong.example'})).status,403);
  assert.equal((await http('/draft',draft,owner,{'content-type':'text/plain'})).status,403);
  assert.equal((await http('/draft',undefined,owner,{host:'wrong.example'})).status,403);
  await call('/auth/start',{next:'//host',email:client.email},'',400);
  await call('/auth/start',{next:'/client',email:'info@terranode.ca'},'',400);
  await call('/auth/logout',{audience:'owner'});
  await call('/draft',undefined,owner,401);
});

test('invites are private, single-use, bound to a verified contact, and replaceable',async()=>{
  const first=await access(client),second=await access(client,'resend');
  assert.notEqual(first,second);
  assert.equal((await one(db,'SELECT digest FROM invitations')).digest,hash(second));
  assert.ok(!JSON.stringify(draft).includes(second));
  await login(client,first,403);
  await login(draft.contacts[1],second,403);
  await login(client,second);
  await login(client,second,403);
  await login(client);
  assert.equal(draft.revision+1,(await call('/draft')).body.revision);
  await reload();
  await access(client,'accept',{},400);
  await access(client,'revoke');
  await login(client,null,403);
  const third=await access(client);
  await access(client,'cancel');
  await login(client,third,403);
});

test('one client and two vendors receive different projections and cannot open another project',async()=>{
  p.folder='private-drive-id';
  p.photoAlbum='https://photos.google.com/album/private-album-0123456789';
  p.internal='secret-internal';
  p.lines[0].actual[0]='922';
  p.tasks[0].owner='staff-only';
  p.vendors[1].notes='other-vendor-notes';
  await call('/draft',draft);
  await reload();
  const c=await enroll(client),v=await enroll(vendor),v2=await enroll(other);
  const clientData=(await call('/api/client/'+p.id,undefined,c)).body;
  assert.equal(clientData.rows.length,1);
  assert.equal(clientData.rows[0].view.tasks.length,2);
  assert.equal(clientData.rows[0].view.quotes,undefined);
  const vData=(await call('/api/vendor',undefined,v)).body;
  assert.deepEqual(vData.rows[0].view.tasks.map(t=>t.name),[p.tasks[0].name]);
  for(const body of [clientData,vData])assert.doesNotMatch(JSON.stringify(body),
    /private-drive|secret-internal|actual|rates|markup|other-vendor|staff-only|invoices|@example|portalGrants|photos\.google/);
  await call('/draft',undefined,v,401);
  await call('/admin.js',undefined,c,401);
  await call('/api/vendor',undefined,c,403);
  await call('/api/client',undefined,v,403);
  await call('/api/vendor/'+draft.projects[1].id,undefined,v,403);
  await call('/api/client/'+draft.projects[1].id,undefined,c,403);
  await access(vendor,'remove');
  await call('/api/vendor',undefined,v,403);
  await call('/api/vendor',undefined,v2);
  await call('/api/client',undefined,c);
  await access(other,'suspend');
  await call('/api/vendor',undefined,v2,401);
  await access(other,'resume');
  await call('/api/vendor',undefined,v2,401);
  await login(other);
});

test('edits preserve grants, bind email changes, and never restore permissions on reopening',async()=>{
  const c=await enroll(client);
  await reload();
  p.portalGrants[0].quotes=true;
  p.portalGrants[0].decide=true;
  client.portalAccount.email='fake@example.com';
  p.name='Edited project';
  await call('/draft',draft);
  await reload();
  assert.equal(p.name,'Edited project');
  assert.equal(p.portalGrants[0].quotes,false);
  assert.equal(client.portalAccount.email,client.email);
  p.archivedOn=iso();
  await call('/draft',draft);
  await call('/api/client',undefined,c,403);
  await reload();
  delete p.archivedOn;
  await call('/draft',draft);
  await call('/api/client',undefined,c,403);
  await reload();
  await access(client);
  await call('/api/client',undefined,c);
  client.email='different@example.com';
  await call('/draft',draft);
  await call('/api/client',undefined,c,401);
  await reload();
  assert.equal(client.portalAccount,undefined);
  await login(client,null,403);
});

test('a first project and a repeat job reopen with one private client and no delivery or access',async()=>{
  // Start with the same empty business tables as a new installation.
  await db.exec('TRUNCATE projects,contacts,entries CASCADE');
  await reload();
  const create=(fields,code)=>saveProject(draft.projects,draft.contacts,{...fields,site:'Toronto',code});
  const {item}=create({name:'Crescent House',client:'Taylor & Reed',clientEmail:' Taylor@example.com '},'PRJ-0001');
  assert.ok(item);
  await call('/draft',draft);
  await reload();
  assert.equal(p.clientId,client.id);
  assert.equal(client.email,'taylor@example.com');
  assert.deepEqual([p.phase,p.option,p.lines.length],['Planning','Base',0]);
  const repeat=create({name:'Garden Room',clientId:client.id,clientEmail:'ignored@example.com'},'PRJ-0002');
  assert.ok(repeat.item);
  await call('/draft',draft);
  await reload();
  assert.equal(draft.contacts.length,1);
  assert.equal(client.email,'taylor@example.com');
  assert.deepEqual(draft.projects.map(job=>job.clientId),[client.id,client.id]);
  assert.equal(client.portalAccount,undefined);
  const counts=await one(db,`SELECT (SELECT count(*)::int FROM invitations) invitations,
    (SELECT count(*)::int FROM grants) grants,(SELECT count(*)::int FROM audit WHERE action LIKE 'mail.%') mail`);
  assert.deepEqual(counts,{invitations:0,grants:0,mail:0});
});

test('owner project creation, form drafts, duplicate IDs and conflicting saves',async()=>{
  const {item}=saveProject(draft.projects,draft.contacts,
    {name:'Garden Suite',code:'PRJ-0253',site:'Toronto',client:'Taylor Family'});
  assert.ok(item);
  draft.entries.push(draftEntry('site',{projectId:item.id,work:'Layout'}));
  await call('/draft',draft);
  await call('/draft',draft,owner,409);
  await reload();
  assert.equal(p.name,'Garden Suite');
  assert.equal(draft.entries[0].fields.work,'Layout');
  draft.projects.find(job=>job.lines.length).lines[0].rates[0]=-10;
  await call('/draft',draft,owner,400);
  await reload();
  draft.contacts.push(client);
  await call('/draft',draft,owner,400);
  await reload();
  assert.equal(draft.projects.length,3);
});

test('owner saves measured work and both prices, while the client sees only the issued option',async()=>{
  const c=await enroll(client,{quotes:true,decide:true,invoices:true});
  await reload();
  Object.assign(p.lines[0],{qty:10,dimensions:['1.78','5.618'],pack:10,rates:[10,0,0,0,0]});
  p.lines[1].fixed=100;
  p.optionPrices={Base:1000.01,Extended:1450.02};
  await call('/draft',draft);
  await reload();
  assert.equal(p.lines[0].qty,10.00004);
  assert.equal(proposal({...p,option:'Extended'}).sales,145002);
  const q=proposal(p);
  assert.equal(q.sales,100001);
  const altered=structuredClone(q);
  altered.groups[0].amount++;
  await call('/admin/quotes',{revision:draft.revision,project:p.id,reviewed:altered},owner,409);
  const decision=await issue();
  const view=(await call('/api/client',undefined,c)).body.rows[0].view;
  assert.equal(view.quotes[0].total,113001);
  assert.doesNotMatch(JSON.stringify(view),/optionPrices|priceOrder|dimensions|1450\.02/);
  await call('/api/decision',decision,c);
  await reload();
  p.optionPrices.Base=500;
  await call('/draft',draft);
  await reload();
  assert.equal(billing(p).left,100001);
  assert.equal(proposal(p).sales,50000);
});

test('a live acceptance switches the cost plan and preserves four-place costs across saves',async()=>{
  const c=await enroll(client,{quotes:true,decide:true});
  p.lines[0].scope='Base';
  p.lines[1].scope='Extended';
  p.lines[1].actual=['3.0001','5.0049','','',''];
  await call('/draft',draft);
  await reload();
  const decision=await issue();
  p.option='Extended';
  await call('/draft',draft);
  await reload();
  assert.equal(totals(p).actual,801);
  await call('/api/decision',decision,c);
  const update=(await call('/admin/revision?since='+draft.revision)).body;
  assert.ok(mergeDecisions(draft.projects,draft.revision,update));
  const {plan}=totals(p);
  assert.equal(plan.option,'Base');
  assert.deepEqual(plan.lines.map(l=>l.id),[p.lines[0].id]);
  p.lines[0].actual=['0.005','0.005','','',''];
  p.lines[0].supplier='Test supplier';
  await call('/draft',{...draft,revision:update.revision});
  await reload();
  const t=totals(p);
  assert.deepEqual([p.option,t.plan.option,t.actual,t.matched,t.variance],['Extended','Base',1,580000,-579999]);
  assert.equal(t.plan.lines[0].supplier,'Test supplier');
  assert.equal(t.plan.unmatched[0].actualCost,801);
  assert.equal(billing(p).quote.total,decision.total);
  assert.doesNotMatch(JSON.stringify((await call('/api/client',undefined,c)).body),/Test supplier|actualCost|0\.005|5\.0049/);
});

test('invalid option amounts and measurements fail validation, incomplete allocations block issue',async()=>{
  for(const optionPrices of [{Extended:-1},{Base:'0.001'},{Base:true},{other:19},[]]){
    p.optionPrices=optionPrices;
    await call('/draft',draft,owner,400);
  }
  p.optionPrices={Base:20};
  for(const dims of [[1,2,3,4,5],[1,-2],[0],['0.00001'],[10000,2000],'12']){
    p.lines[0].dimensions=dims;
    await call('/draft',draft,owner,400);
  }
  p.lines[0].dimensions=[];
  p.lines[1].fixed=50;
  await call('/draft',draft);
  await reload();
  await call('/admin/quotes',{revision:draft.revision,project:p.id,reviewed:proposal(p)},owner,400);
  await reload();
  assert.equal(p.quotes.length,0);
});

test('reviewed quote, scoped decision, replay protection and accepted invoice stay consistent',async()=>{
  const c=await enroll(client,{quotes:true,invoices:true});
  await reload();
  const reviewed=proposal(p);
  assert.equal(reviewed.sales,858000);
  assert.equal(reviewed.tax,111540);
  assert.equal(reviewed.total,969540);
  await call('/admin/quotes',{revision:draft.revision,project:p.id,reviewed:{...reviewed,total:1}},owner,409);
  const old=await issue();
  await call('/api/decision',old,c,403);
  await access(client,'grant',{quotes:true,decide:true,invoices:true});
  const current=await issue();
  await call('/api/decision',old,c,409);
  await call('/api/decision',{...current,total:1},c,409);
  const view=(await call('/api/client',undefined,c)).body.rows[0].view;
  assert.equal(view.quotes[0].canDecide,true);
  const results=await Promise.all(['Accepted','Declined'].map(decision=>http('/api/decision',{...current,decision},c)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  await reload();
  const winner=p.quotes[0].status;
  await call('/api/decision',{...current,decision:winner},c);
  assert.equal((await one(db,`SELECT count(*)::int AS n FROM audit WHERE action LIKE 'quote.%'`)).n,1);
  if(winner==='Declined'){
    const next=await issue();
    await call('/api/decision',next,c);
    await reload();
  }
  p.quotes[0].total=2;
  await call('/draft',draft,owner,409);
  await reload();
  const account=billing(p),invoice=invoiceDraft(account,initialDraft(p,account)).bill;
  assert.ok(saveInvoice(p,invoice));
  assert.ok(recordPayment(p.invoices[0],{id:'pay-1',amount:1200,date:iso()}));
  await call('/draft',draft);
  assert.equal((await call('/api/client',undefined,c)).body.rows[0].view.due,invoice.total-1200);
  await reload();
  p.invoices[0].status='Paid';
  await call('/draft',draft,owner,400);
  await reload();
  p.invoices[0].payments[0].amount=10000;
  await call('/draft',draft,owner,400);
});

test('expired invitations, project rights and decisions are rejected at the server',async()=>{
  const invite=await access(client);
  await db.query('UPDATE accounts SET until_day=$1',[shift(iso(),-1)]);
  await login(client,invite,403);
  await reload();
  const c=await login(client,await access(client,'resend'));
  await reload();
  await access(client,'grant',{quotes:true,decide:true});
  const body=await issue();
  await db.query(`UPDATE quotes SET snapshot=jsonb_set(snapshot,'{date}','"2001-01-01"')`);
  await call('/api/decision',body,c,409);
  await db.query("UPDATE grants SET last_day='2001-01-01'");
  await call('/api/client',undefined,c,403);
  await call('/api/decision',body,c,403);
});

test('owner identity needs pinned Workspace identity, MFA and recent authentication',async()=>{
  const claims={iss:'https://broker.example',sub:'owner-sub',hd:'terranode.ca',idp:'https://accounts.google.com',
    amr:['mfa'],email:'info@terranode.ca',email_verified:true,auth_time:now()};
  const config={issuer:claims.iss,ownerSubject:claims.sub};
  assert.equal(verifiedPrincipal(claims,'owner',config).audience,'owner');
  for(const change of [{email:'dp@terranode.ca'},{email:'ms@terranode.ca'},{sub:'another'},
    {hd:'other'},{idp:'other'},{amr:[]},{email_verified:false},{auth_time:now()-360}])
    assert.throws(()=>verifiedPrincipal({...claims,...change},'owner',config));
  assert.throws(()=>verifiedPrincipal(claims,'portal',config));
  assert.match(cookie(true,'owner','secret'),/^__Host-tn-owner=secret; Path=\/; HttpOnly; SameSite=Lax; Secure$/);
  assert.throws(()=>service({db,origin:'https://staging.example',auth:localAuth}));
  await db.query(`UPDATE sessions SET principal=jsonb_set(principal,'{authTime}','0')`);
  await access(client,'grant',{},428);
  await db.query('UPDATE sessions SET expires=0');
  await call('/draft',undefined,owner,401);
});

test('a verified email cannot substitute for the bound issuer and subject',async()=>{
  const c=await enroll(client);
  const cookieDigest=hash(c.split('=')[1]);
  await db.query(`UPDATE sessions SET principal=jsonb_set(principal,'{subject}','"different"') WHERE digest=$1`,[cookieDigest]);
  await call('/api/client',undefined,c,403);
  const v=await enroll(vendor);
  await db.query(`UPDATE sessions SET principal=jsonb_set(principal,'{issuer}','"different"') WHERE digest=$1`,[hash(v.split('=')[1])]);
  await call('/api/vendor',undefined,v,403);
});

test('one person can hold two distinct memberships and a second approved project',async()=>{
  vendor.email=client.email;
  const {item}=saveProject(draft.projects,draft.contacts,
    {name:'Deck',code:'PRJ-0254',site:'Toronto',clientId:client.id});
  assert.ok(item);
  await call('/draft',draft);
  await reload();
  p=draft.projects.find(job=>job.name==='Cedar House');
  const session=await enroll(client);
  await call('/api/vendor',undefined,session,403);
  await access(client,'grant',{project:item.id});
  assert.equal((await call('/api/client',undefined,session)).body.rows.length,2);
  p=draft.projects.find(job=>job.name==='Cedar House');
  await enroll(vendor);
  assert.equal((await call('/api/vendor',undefined,session)).body.rows.length,1);
  await access(client,'remove',{project:item.id});
  await call('/api/client/'+item.id,undefined,session,403);
  assert.equal((await call('/api/client',undefined,session)).body.rows.length,1);
});

test('restore the staging database with decisions and audit records, clearing prior sessions',async()=>{
  const c=await enroll(client,{quotes:true,decide:true});
  const issued=await issue();
  await call('/api/decision',issued,c);
  await reload();
  const backup=await db.dumpDataDir('gzip');
  const copy=new PGlite({loadDataDir:backup});
  try{
    await migrate(copy);
    await copy.exec('TRUNCATE sessions,logins,invitations');
    const restored=await copy.transaction(tx=>loadWorkspace(tx,false));
    assert.equal(restored.revision,draft.revision);
    assert.equal(restored.projects[0].quotes[0].status,'Accepted');
    assert.equal(restored.projects[0].quotes[0].total,issued.total);
    assert.equal(restored.projects[0].portalGrants[0].account,client.portalAccount.id);
    assert.ok(await one(copy,"SELECT id FROM audit WHERE action='quote.Accepted'"));
    assert.equal(await one(copy,'SELECT digest FROM sessions'),undefined);
  }finally{await copy.close()}
});

const hostedOrigin='https://tn-example.onrender.com';
const renderEnv={RENDER:'true',RENDER_SERVICE_TYPE:'web',OPERATIONS_MODE:'admin-staging',
  RENDER_EXTERNAL_URL:hostedOrigin,DATABASE_URL:'postgresql://example:fake@dpg-example-a:5432/terranode_ops_staging'};

test('migration and startup reject unrelated databases, insecure endpoints and ambiguous modes',async()=>{
  const config=hosting(renderEnv);
  assert.equal(config.adminOnly,true);
  assert.equal(config.origin,hostedOrigin);
  assert.equal(new URL(config.database).searchParams.get('sslmode'),'require');
  for(const change of [
    {OPERATIONS_MODE:''},{OPERATIONS_MODE:'typo'},{RENDER_SERVICE_TYPE:'static'},
    {RENDER_EXTERNAL_URL:'https://terranode.ca'},{APP_ORIGIN:'https://terranode.ca'},
    {RENDER_EXTERNAL_URL:'http://tn-example.onrender.com'},{DATABASE_URL:'invalid'},
    {DATABASE_URL:renderEnv.DATABASE_URL.replace('dpg-example-a','dpg-example-a.ohio-postgres.render.com')},
    {DATABASE_URL:renderEnv.DATABASE_URL.replace('staging','production')},
    {DATABASE_URL:renderEnv.DATABASE_URL+'?sslmode=disable'}
  ])assert.throws(()=>hosting({...renderEnv,...change}),/Expected/);
  assert.equal(await authentication(db,hostedOrigin,renderEnv,true),null);
  await assert.rejects(authentication(db,hostedOrigin,{...renderEnv,OWNER_OIDC_ID:'incomplete'},true),/Missing/);
  await assert.rejects(authentication(db,hostedOrigin,renderEnv),/Missing/);
  assert.throws(()=>service({origin:hostedOrigin,db,auth:localAuth,adminOnly:true}));
  assert.throws(()=>service({origin,db,auth:localAuth,adminOnly:true}));
});

async function hosted(t,auth,portals=false,driveEnv={},origin=hostedOrigin){
  const content=await pages(false,true,auth?.google,portals);
  assert.equal(!!content.scripts.portal,portals);
  const target=service({db,origin,auth,pages:content,adminOnly:true,portals,driveEnv,intake:portals?{}:null});
  target.listen(0,'127.0.0.1');
  await once(target,'listening');
  t.after(()=>target.close());
  const visit=(path,body,cookie,headers={})=>http(path,body,cookie,
    {origin,host:new URL(origin).host,...headers},target);
  visit.close=()=>new Promise(resolve=>target.close(resolve));
  return visit;
}

test('unconfigured hosting exposes only database readiness and a locked entry page',async t=>{
  const visit=await hosted(t,null);
  assert.deepEqual((await visit('/health')).body,{ready:true});
  assert.equal((await visit('/health',undefined,'',{host:'terranode.ca'})).status,403);
  for(const path of ['/','/admin','/login']){
    const res=await visit(path);
    assert.equal(res.status,403);
    assert.match(res.body,/workspace is locked/);
    assert.doesNotMatch(res.body,/<script|@terranode\.ca|Cedar House|<form/);
    assert.match(res.headers['cache-control'],/no-store/);
    assert.match(res.headers['strict-transport-security'],/max-age/);
  }
  for(const path of ['/draft','/admin.js','/admin/revision','/login.js','/auth/callback/owner'])
    assert.equal((await visit(path,undefined,'__Host-'+owner)).status,403);
  assert.equal((await visit('/auth/start',{next:'/admin'})).status,403);
  assert.equal((await visit('/draft',draft,'__Host-'+owner)).status,403);
  assert.equal((await visit('/api/vendor')).status,404);
});

// Exercise discovery, PKCE, signed ID tokens and the real callback without
// contacting a live provider or using a real secret. Keys live for one test.
test('owner-only hosting keeps portals, invitations and grants closed even for a signed-in owner',async t=>{
  const issuer='https://issuer.example',sub='workspace-owner',aud='staging-test';
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  let request,keysRequested=false;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url===issuer+'/.well-known/openid-configuration')return Response.json({issuer,
      authorization_endpoint:issuer+'/login',token_endpoint:issuer+'/token',jwks_uri:issuer+'/keys'});
    if(url===issuer+'/keys'){
      keysRequested=true;
      return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test'}]});
    }
    assert.equal(url,issuer+'/token');
    const form=new URLSearchParams(options.body);
    assert.equal(form.get('redirect_uri'),hostedOrigin+'/auth/callback/owner');
    assert.equal(await calculatePKCECodeChallenge(form.get('code_verifier')),request.get('code_challenge'));
    const claims={iss:issuer,sub,aud,iat:now(),exp:now()+60,auth_time:now(),nonce:request.get('nonce'),
      email:'info@terranode.ca',email_verified:true,hd:'terranode.ca',idp:'https://accounts.google.com',amr:['mfa']};
    const content=encode({alg:'RS256',kid:'test'})+'.'+encode(claims);
    const signature=sign('sha256',Buffer.from(content),privateKey).toString('base64url');
    return Response.json({access_token:'fictional',token_type:'Bearer',id_token:content+'.'+signature});
  });
  const auth=await authentication(db,hostedOrigin,{OWNER_OIDC_ISSUER:issuer,OWNER_OIDC_ID:aud,
    OWNER_OIDC_SECRET:'fictional',OWNER_SUBJECT:sub},true);
  const visit=await hosted(t,auth);
  assert.equal((await visit('/')).headers.location,'/admin');
  assert.equal((await visit('/admin')).status,303);
  const login=await visit('/login?next=/client');
  assert.match(login.body,/Sign in with Google Workspace/);
  assert.doesNotMatch(login.body,/test workspace|portal|Cedar House|@terranode\.ca/i);
  assert.equal((await visit('/draft')).status,401);
  assert.equal((await visit('/admin.js')).status,401);
  assert.equal((await visit('/auth/start',{next:'/client'})).status,403);
  assert.equal((await visit('/auth/start',{next:'/vendor'})).status,403);
  const begin=await visit('/auth/start',{next:'/admin'});
  request=new URL(begin.body.url).searchParams;
  assert.equal(request.get('max_age'),'300');
  assert.equal(request.get('code_challenge_method'),'S256');
  const path='/auth/callback/owner?code=fictional&state='+encodeURIComponent(request.get('state'));
  const callback=await visit(path,undefined,begin.cookie);
  assert.equal(callback.headers.location,'/admin');
  assert.ok(keysRequested);
  assert.match((await visit(path,undefined,begin.cookie)).headers.location,/failed=1/);
  const [expired,session]=callback.headers['set-cookie'];
  assert.match(expired,/^__Host-tn-flow-owner=;.*Max-Age=0/);
  assert.match(session,/^__Host-tn-owner=.+; Path=\/; HttpOnly; SameSite=Lax; Secure$/);
  const signed=(path,body)=>visit(path,body,session.split(';')[0]);
  assert.match((await signed('/admin')).body,/data-admin-only/);
  assert.equal((await signed('/admin.js')).status,200);
  assert.deepEqual((await signed('/draft')).body,draft);
  for(const path of ['/invite','/client','/vendor','/portal.js','/auth/callback/portal','/api/client','/api/vendor'])
    assert.equal((await signed(path)).status,404);
  assert.equal((await signed('/admin/access',{action:'grant'})).status,404);
  assert.equal((await signed('/api/decision',{})).status,404);
  const saved=await signed('/draft',draft);
  assert.equal(saved.status,200);
  assert.equal(saved.body.revision,draft.revision+1);
  auth.owner.subject='different-owner';
  assert.equal((await signed('/draft')).status,401);
  assert.equal((await signed('/auth/logout',{audience:'owner'})).status,200);
  assert.equal((await signed('/admin')).status,303);
});

// Local, disposable WebAuthn fixture. Test actual parsing, origin, flags,
// signature, challenge consumption and counter updates with no browser keys.
function fixturePasskey(){
  const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const {x,y}=publicKey.export({format:'jwk'});
  const key=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(x,'base64url')],[-3,Buffer.from(y,'base64url')]]));
  const sha=data=>createHash('sha256').update(data).digest();
  const raw=randomBytes(32),id=raw.toString('base64url');
  let count=0,userHandle;
  return (options,{origin=hostedOrigin,verified=true}={})=>{
    const register=!!options.user;
    const client=Buffer.from(JSON.stringify({type:register?'webauthn.create':'webauthn.get',origin,challenge:options.challenge}));
    const response={clientDataJSON:client.toString('base64url')};
    const flags=(register?64:0)|1|(verified?4:0);
    const data=Buffer.concat([sha(new URL(hostedOrigin).hostname),Buffer.from([flags,0,0,0,count++])]);
    if(register){
      userHandle=options.user.id;
      const authData=Buffer.concat([data,Buffer.alloc(16),Buffer.from([0,raw.length]),raw,key]);
      const obj=isoCBOR.encode(new Map([['fmt','none'],['attStmt',new Map()],['authData',authData]]));
      response.attestationObject=Buffer.from(obj).toString('base64url');
    }else{
      response.authenticatorData=data.toString('base64url');
      response.signature=sign('sha256',Buffer.concat([data,sha(client)]),privateKey).toString('base64url');
      response.userHandle=userHandle;
    }
    return {id,rawId:id,type:'public-key',response,clientExtensionResults:{}};
  };
}

// The Google key set is cached across sign-ins. Use one test issuer and a
// separate owner credential and database state for every recovery scenario.
const testIssuer=generateKeyPairSync('rsa',{modulusLength:2048});
const getOwner=res=>res.headers['set-cookie'].find(c=>c.startsWith('__Host-tn-owner=')).split(';')[0];

async function googleFixture(t,portals=false,mail){
  const env={GOOGLE_OWNER_CLIENT_ID:'123-example.apps.googleusercontent.com'};
  const {publicKey,privateKey}=testIssuer;
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if(mail&&url!=='https://www.googleapis.com/oauth2/v3/certs')return mail(url,init);
    assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');
    return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256'}]});
  });
  let target;
  const visit=(...args)=>target(...args);
  const configure=async settings=>{
    Object.assign(env,settings);
    await target?.close();
    target=await hosted(t,await authentication(db,hostedOrigin,env,true),portals,env);
  };
  await configure({});
  const signedGoogle=async(change={},{managePasskey=false,cookie='',replay=false}={})=>{
    const start=await visit('/auth/start',{next:'/admin',managePasskey},cookie);
    const claims={iss:'https://accounts.google.com',aud:env.GOOGLE_OWNER_CLIENT_ID,sub:'owner-001',
      email:'info@terranode.ca',email_verified:true,hd:'terranode.ca',nonce:start.body.nonce,
      iat:now(),exp:now()+300,...change};
    const credential=await new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'test'}).sign(privateKey);
    const confirm=()=>visit('/auth/google',{credential},[start.cookie,cookie].filter(Boolean).join('; '));
    const result=await confirm();
    if(replay)assert.equal((await confirm()).status,403);
    return result;
  };
  const options=async(pairing='',change={})=>{
    const result=await signedGoogle(change,{managePasskey:true});
    assert.equal(result.status,200);
    assert.equal((await visit('/draft',undefined,result.cookie)).status,401);
    return visit('/auth/options',{},[result.cookie,pairing].filter(Boolean).join('; '));
  };
  const key=fixturePasskey();
  const prepare=await visit('/auth/prepare',{});
  const respond=(r,cookie,device,changes={})=>visit('/auth/passkey',
    {response:device(r.body.options,changes)},[r.cookie,cookie].filter(Boolean).join('; '));
  const answer=(r,changes={},cookie=prepare.cookie)=>respond(r,cookie,key,changes);
  const enroll=()=>configure({OWNER_ENROLLMENT:prepare.body.fingerprint});
  return {env,visit,configure,signedGoogle,options,key,prepare,respond,answer,enroll};
}

test('owner enrollment and explicit key management require Workspace, approval and a verified passkey',async t=>{
  const {env,visit,signedGoogle,options,prepare,answer,enroll:approveSetup}=await googleFixture(t);
  await assert.rejects(authentication(db,hostedOrigin,{...env,OWNER_SUBJECT:'conflict'},true));
  await assert.rejects(authentication(db,hostedOrigin,{...env,OWNER_ENROLLMENT:'bad'},true));
  await assert.rejects(authentication(db,hostedOrigin,{...env,OWNER_RECOVERY:'bad'},true));
  await assert.rejects(authentication(db,hostedOrigin,{OWNER_RECOVERY:'f'.repeat(64)},true));
  await assert.rejects(authentication(db,hostedOrigin,env,false));
  const login=await visit('/login');
  assert.match(login.body,/data-step="google"/);
  assert.ok(login.body.includes('Node login.'));
  assert.ok(login.body.includes('role="switch"'));
  const sheet=login.body.match(/href="(\/assets\/terranode-[a-f0-9]{16}\.css)"/)[1];
  const brand=await visit(sheet);
  assert.equal(brand.status,200);
  assert.match(brand.headers['content-type'],/text\/css/);
  assert.match(brand.headers['cache-control'],/immutable/);
  assert.match(brand.body,/\/assets\/brand\/limestone-basalt-[\w-]+\.webp/);
  assert.match(brand.body,/\/assets\/brand\/display-[\w-]+\.woff2/);
  assert.doesNotMatch(brand.body,/admin\.js|@terranode\.ca/);
  assert.equal((await visit(sheet+'-unknown')).status,404);
  assert.equal(login.headers['cache-control'],'private, no-store');
  assert.ok(login.body.includes('Back to Terranode.ca'));
  assert.match(login.body,/src="\/assets\/brand\/node-welcome-[\w-]+\.webp"/);
  assert.match(login.headers['content-security-policy'],/accounts\.google\.com/);
  assert.match(login.headers['content-security-policy'],/img-src 'self'; font-src 'self';/);
  assert.doesNotMatch((await visit('/login/passkey')).headers['content-security-policy'],/accounts\.google\.com/);
  assert.equal((await visit('/auth/callback/owner')).status,404);
  assert.equal((await visit('/admin/security')).status,401);
  assert.equal((await visit('/auth/recover',{})).status,403);
  assert.equal((await visit('/auth/start',{next:'/vendor'})).status,403);
  assert.equal((await visit('/auth/prepare',{},'',{origin:'https://unrelated.example'})).status,403);
  assert.match(prepare.body.fingerprint,/^[a-f0-9]{64}$/);
  for(const change of [{email:'dp@terranode.ca'},{email:'ms@terranode.ca'},{hd:'elsewhere.ca'},
    {email_verified:false},{sub:''},{aud:'different-client'},{azp:'different-client'},
    {nonce:'stale'},{iat:now()-600},{exp:now()-100},{iss:'https://example.org'}])
    assert.equal((await signedGoogle(change)).status,403);
  assert.equal((await options(prepare.cookie)).status,403);
  await approveSetup();
  assert.equal((await options()).status,403);
  assert.equal((await options('__Host-tn-enroll='+env.OWNER_ENROLLMENT)).status,403);
  const enroll=await options(prepare.cookie);
  assert.equal(enroll.body.step,'register');
  assert.equal(enroll.body.canRecover,false);
  assert.equal((await visit('/auth/recover',{},(await options(prepare.cookie)).cookie)).status,403);
  assert.equal(enroll.body.options.authenticatorSelection.userVerification,'required');
  assert.equal((await answer(enroll,{verified:false})).status,403);
  const verify=await answer(await options(prepare.cookie));
  assert.equal(verify.body.step,'verify');
  assert.equal(await one(db,'SELECT id FROM owner_passkey'),undefined);
  assert.equal((await visit('/admin',undefined,verify.cookie)).status,303);
  const success=await answer(verify);
  assert.equal(success.body.url,'/admin');
  const session=getOwner(success);
  assert.equal((await visit('/admin',undefined,session)).status,200);
  assert.equal((await visit('/draft',undefined,session)).status,200);
  assert.equal((await answer(verify)).status,403);
  assert.equal((await visit('/auth/prepare',{})).status,403);
  assert.equal((await options('',{sub:'different-account'})).status,403);
  const next=await options();
  assert.equal(next.body.options.userVerification,'required');
  assert.equal((await answer(next,{origin:'https://unrelated.example'},'')).status,403);
  assert.equal((await answer(await options(),{verified:false},'')).status,403);
  const expired=await options();
  await db.query('UPDATE logins SET expires=0');
  assert.equal((await answer(expired,{},'')).status,403);
  const second=await answer(await options(),{},'');
  assert.equal(second.body.url,'/admin');
  assert.equal((await visit('/login',undefined,getOwner(second))).headers.location,'/admin');
  assert.equal((await visit('/login?next=/admin',undefined,getOwner(second))).status,200);
  assert.equal((await visit('/vendor',undefined,getOwner(second))).status,404);
  await visit('/auth/logout',{audience:'owner'},getOwner(second));
  assert.equal((await visit('/draft',undefined,getOwner(second))).status,401);
  assert.equal((await visit('/login',undefined,getOwner(second))).status,200);
  const security=async cookie=>(await visit('/admin/security',undefined,cookie)).body;
  assert.deepEqual(await security(session),{pending:false,replaced:null});
  assert.match((await visit('/admin',undefined,session)).body,/data-google-owner/);
  assert.equal((await visit('/auth/recover',{},session)).status,403);

  await db.query('DELETE FROM owner_passkey');
  assert.equal((await visit('/draft',undefined,session)).status,401);
  assert.equal((await options(prepare.cookie)).status,403);
});

test('Node login preselects each role and keeps project links within their own portal',()=>{
  assert.equal(loginContext('/login','').role,'team');
  assert.equal(loginContext('/portal/login','').role,'client');
  for(const role of ['client','vendor','team']){
    assert.equal(loginContext('/login','?role='+role).role,role);
  }
  for(const role of ['client','vendor']){
    const other=role==='client'?'vendor':'client';
    const next='/'+role+'/p_42-3';
    const query='?role='+other+'&next='+encodeURIComponent(next);
    const context=loginContext('/portal/login',query);
    assert.deepEqual(context,{role,next});
    assert.equal(memberDestination(context,role),next);
    assert.equal(memberDestination(context,other),'/'+other);
    assert.throws(()=>memberDestination(context,'team'));
    assert.equal(ownerDestination(query),'/admin');
  }
  for(const next of ['/admin/mail','/client/../admin','/vendor/a/b','//host.example','/client/'+'a'.repeat(101)]){
    const context=loginContext('/login','?role=vendor&next='+encodeURIComponent(next));
    assert.deepEqual(context,{role:'team'});
    assert.equal(memberDestination(context,'vendor'),'/vendor');
  }
});

test('owner sign-in can return only to approved screens and validated enquiry links',()=>{
  for(const path of ['/admin/drive','/admin/mail','/admin/enquiries','/admin/enquiries?request=00000000-aaaa-abcd-5555-000000000000',
    '/admin/enquiries?project=00000000-aaaa-abcd-5555-000000000000']){
    const next=ownerDestination('?next='+encodeURIComponent(path));
    assert.equal(next,path);
    assert.equal(ownerForward('/login/passkey',next),'/login/passkey?next='+encodeURIComponent(path));
    assert.equal(ownerForward('/admin',next),path);
  }
  for(const query of ['','?next=https%3A%2F%2Fevil.example','?next=%2F%2Fevil.example','?next=%2Fadmin%2Fdrive%2Fcallback','?next=/admin/enquiries?request=evil','?next=/admin/enquiries?request=00000000-aaaa-abcd-5555-000000000000%26to=other'])
    assert.equal(ownerDestination(query),'/admin');
  assert.equal(ownerForward('/admin','/admin'),'/admin');
});

async function recoveryFixture(t,portals=false,mail){
  const {visit,configure,options,key,prepare,respond,answer,enroll,signedGoogle}=await googleFixture(t,portals,mail);
  await enroll();
  const verify=await answer(await options(prepare.cookie));
  const enrolled=getOwner(await answer(verify));
  // Exercise portal management and the encrypted Drive and Gmail grants as
  // a returning owner. Recovery fixtures also cover the original session.
  const session=portals?getOwner(await signedGoogle({},{cookie:enrolled})):enrolled;
  const security=async cookie=>(await visit('/admin/security',undefined,cookie)).body;
  const requestRecovery=async()=>{
    const ready=await options();
    assert.equal(ready.body.canRecover,true);
    const result=await visit('/auth/recover',{},ready.cookie);
    assert.equal((await visit('/auth/recover',{},ready.cookie)).status,403);
    return result;
  };
  const approve=request=>configure({OWNER_RECOVERY:request.body.fingerprint});
  const replace=(r,request,device,changes)=>respond(r,request.cookie,device,changes);
  return {visit,session,options,key,answer,requestRecovery,approve,replace,security,configure,signedGoogle};
}

test('Team goes directly from Google to the enrolled Hub, with separate passkey management',async t=>{
  const {visit,signedGoogle,prepare,enroll,answer}=await googleFixture(t,true);
  assert.equal((await signedGoogle()).status,403);
  assert.equal((await visit('/login/passkey')).headers.location,'/login?role=team');
  await enroll();
  assert.equal((await signedGoogle()).status,403);
  const setup=await signedGoogle({},{cookie:prepare.cookie});
  assert.equal(setup.body.url,'/login/passkey');
  assert.equal((await visit('/login/passkey',undefined,setup.cookie)).status,200);
  const registration=await visit('/auth/options',{},setup.cookie+'; '+prepare.cookie);
  const enrolled=getOwner(await answer(await answer(registration)));
  for(const change of [{sub:'different-account'},{email:'ms@terranode.ca'},{hd:'other.example'},
    {email_verified:false},{nonce:'wrong'},{aud:'other'},{iat:now()-600}]){
    assert.equal((await signedGoogle(change)).status,403);
  }
  const direct=await signedGoogle({},{cookie:enrolled,replay:true});
  assert.deepEqual(direct.body,{url:'/admin'});
  assert.match(direct.headers['set-cookie'].find(c=>c.startsWith('__Host-tn-owner=')),
    /Path=\/; HttpOnly; SameSite=Lax; Secure; Max-Age=28800/);
  const session=getOwner(direct);
  assert.notEqual(session,enrolled);
  assert.equal((await visit('/admin/security',undefined,enrolled)).status,401);
  assert.equal((await visit('/admin',undefined,session)).status,200);
  assert.equal((await visit('/api/client',undefined,session)).status,401);
  assert.equal((await visit('/auth/options',{},session)).status,403);
  const events=(await visit('/admin/security/activity',undefined,session)).body;
  assert.equal(events.items[0].detail,'Google Workspace verified');
  assert.equal(events.sessions.length,1);
  assert.ok(events.sessions[0].current);
  const manage=await signedGoogle({},{managePasskey:true,cookie:session});
  assert.equal(manage.body.url,'/login/passkey');
  assert.equal((await visit('/login/passkey',undefined,manage.cookie)).status,200);
  assert.equal((await visit('/auth/options',{},manage.cookie)).body.step,'verify');
  assert.equal((await visit('/login/passkey',undefined,manage.cookie)).headers.location,'/login?role=team');
  await db.query("UPDATE owner_passkey SET credential_id='new-binding'");
  assert.equal((await visit('/admin/security',undefined,session)).status,401);
  assert.equal((await visit('/login',undefined,session)).status,200);
});

test('returning Team browsers resume without resetting idle, absolute, or sensitive-action limits',async t=>{
  const {visit,session,configure,signedGoogle}=await recoveryFixture(t,true);
  const digest=hash(session.split('=')[1]);
  const read=()=>one(db,'SELECT principal,expires,last_seen FROM sessions WHERE digest=$1',[digest]);
  const resume=()=>visit('/auth/start',{next:'/admin',resume:true},session);
  await configure({});
  await db.query("UPDATE sessions SET last_seen=$1,principal=jsonb_set(principal,'{authTime}',to_jsonb($2::int)) WHERE digest=$3",
    [now()-300,now()-601,digest]);
  const initial=await read();
  assert.ok(initial.principal.enrollmentId&&!initial.principal.passkey);
  assert.ok(+initial.expires<=now()+8*3600);
  for(const path of ['/login','/login?role=team']){
    assert.equal((await visit(path,undefined,session)).headers.location,'/admin');
  }
  assert.equal((await visit('/login?role=client',undefined,session)).status,200);
  assert.equal((await visit('/login?security=passkey',undefined,session)).status,200);
  assert.deepEqual((await resume()).body,{url:'/admin'});
  assert.deepEqual(await read(),initial);
  assert.equal((await visit('/admin/security/end-others',{},session)).status,428);
  assert.ok((await visit('/auth/start',{next:'/admin',resume:false},session)).body.nonce);
  await db.query('UPDATE sessions SET last_seen=$1 WHERE digest=$2',[now()-1800,digest]);
  assert.ok((await resume()).body.nonce);
  assert.equal((await visit('/login',undefined,session)).status,200);
  await db.query('UPDATE sessions SET last_seen=$1,expires=$1 WHERE digest=$2',[now(),digest]);
  assert.ok((await resume()).body.nonce);
  assert.equal((await visit('/admin/security',undefined,session)).status,401);
  const current=getOwner(await signedGoogle({},{cookie:session}));
  assert.equal((await visit('/auth/logout',{audience:'owner'},current)).status,200);
  assert.equal((await visit('/login',undefined,current)).status,200);
  assert.ok((await visit('/auth/start',{next:'/admin',resume:true},current)).body.nonce);
});

test('staging resumes owners directly at Dashboard without changing portal or sensitive-action routes',async t=>{
  const {session}=await recoveryFixture(t,true);
  const env={GOOGLE_OWNER_CLIENT_ID:'123-example.apps.googleusercontent.com',OPERATIONS_MODE:'admin-staging'};
  const visit=await hosted(t,await authentication(db,stageOrigin,env,true),true,env,stageOrigin);
  for(const entry of ['/login','/login?role=team','/portal/login?role=team']){
    const result=await visit(entry,undefined,session);
    assert.equal(result.headers.location,'/admin/outreach');
  }
  for(const entry of ['/login?role=client','/portal/login?role=vendor','/login?security=passkey','/login?next=/admin/drive'])
    assert.equal((await visit(entry,undefined,session)).status,200);
  assert.equal((await visit('/admin/outreach.js')).status,401);
});

test('ordinary entry opens Dashboard while explicit bookmarks and Back keep the correct screen',()=>{
  const admin='?next=%2Fadmin';
  assert.ok(opensDashboard({hash:'',search:''}));
  assert.ok(opensDashboard({hash:'#operating-hub',search:''}));
  assert.equal(opensDashboard({hash:'#operating-hub',search:''},{hub:{tab:'project'}}),false);
  assert.equal(opensDashboard({hash:'',search:'?open=project.id'}),false);
  for(const hash of ['#projects','#client-portfolio','#vendor-portfolio','#forms','#security-activity','#schedule']){
    assert.equal(opensDashboard({hash,search:''}),false);
    const next=teamDestination({search:admin,hash},true);
    assert.equal(next,'/admin'+hash);
    assert.equal(ownerForward('/login/passkey',next),'/login/passkey'+admin+hash);
  }
  assert.equal(teamDestination({search:admin,hash:'#not-a-section'},true),'/admin/outreach');
  assert.equal(teamDestination({search:'?security=passkey',hash:'#projects'},true),'/admin');
  assert.equal(teamDestination({search:'?next=/admin/outreach',hash:'#proposal=secret'},true),'/admin/outreach');
});

test('Team login script resumes a valid browser or completes Google without prompting for WebAuthn',async()=>{
  const {scripts}=await pages(false,true,true,true);
  async function run(search,signedIn,dashboard=false,hash=''){
    const requests=[],opened=[],scriptsLoaded=[];
    let googleCallback;
    const google={accounts:{id:{
      initialize:({callback})=>{googleCallback=callback},
      renderButton(){}
    }}};
    const container={clientWidth:320,replaceChildren(){}};
    const panel={hidden:false,querySelector:()=>null};
    const document={body:{dataset:{step:'google',...(dashboard?{dashboard:''}:{})}},
      querySelector:key=>({'#team-access':panel,'#google':container})[key],
      createElement:()=>({addEventListener(type,cb){this[type]=cb}}),
      head:{append(script){scriptsLoaded.push(script.src);script.load()}}
    };
    const fetch=async(path,request)=>{
      requests.push([path,JSON.parse(request.body)]);
      const start=path==='/auth/start'&&!signedIn;
      return {ok:true,json:()=>start?{clientId:'example',nonce:'one-use'}:{url:'/admin'}};
    };
    runInNewContext(scripts.login,{google,document,location:{search,hash,replace:url=>opened.push(url)},
      window:{},fetch,URLSearchParams});
    await new Promise(resolve=>setImmediate(resolve));
    if(googleCallback)await googleCallback({credential:'synthetic'});
    return {requests,opened,scriptsLoaded};
  }
  const active=await run('?role=team',true);
  assert.deepEqual(active.scriptsLoaded,[]);
  assert.deepEqual(active.opened,['/admin']);
  assert.deepEqual(active.requests,[['/auth/start',{next:'/admin',managePasskey:false,resume:true}]]);
  for(const signedIn of [true,false]){
    assert.deepEqual((await run('?role=team',signedIn,true)).opened,['/admin/outreach']);
    assert.deepEqual((await run('?next=%2Fadmin',signedIn,true)).opened,['/admin/outreach']);
    assert.deepEqual((await run('?next=%2Fadmin',signedIn,true,'#projects')).opened,['/admin#projects']);
    assert.deepEqual((await run('?next=%2Fadmin%2Foutreach',signedIn,true,'#Drafts')).opened,['/admin/outreach#Interactions']);
    assert.deepEqual((await run('?next=%2Fadmin%2Fenquiries',signedIn,true)).opened,['/admin/enquiries']);
  }
  const confirm=await run('?next=%2Fadmin%2Fdrive',false,true);
  assert.deepEqual(confirm.opened,['/admin/drive']);
  assert.deepEqual(confirm.requests,[['/auth/start',{next:'/admin',managePasskey:false,resume:false}],
    ['/auth/google',{credential:'synthetic'}]]);
});

test('requests expire, require separate approval and cannot authenticate on their own',async t=>{
  const {visit,session,options,requestRecovery,approve,replace,security}=await recoveryFixture(t);
  const request=await requestRecovery();
  assert.match(request.cookie,/^__Host-tn-recover=/);
  assert.match(request.headers['set-cookie'][0],/HttpOnly; SameSite=Lax; Secure; Max-Age=3600/);
  assert.match(request.body.fingerprint,/^[a-f0-9]{64}$/);
  assert.ok(request.body.expires>now()+3500);
  assert.equal((await visit('/draft',undefined,request.cookie)).status,401);
  assert.equal((await options(request.cookie)).body.step,'verify');
  assert.deepEqual((await options(request.cookie)).body.pending,request.body);
  assert.deepEqual(await security(session),{pending:true,replaced:null});
  await approve(request);
  assert.equal((await options('',{sub:'unrelated'})).status,403);
  assert.equal((await options()).body.step,'verify');
  assert.equal((await options('__Host-tn-recover='+request.body.fingerprint)).body.step,'verify');
  const approved=await options(request.cookie);
  assert.equal(approved.body.replacing,true);
  await db.query('UPDATE logins SET expires=0 WHERE digest=$1',[request.body.fingerprint]);
  assert.equal((await replace(approved,request,fixturePasskey())).status,403);
  assert.equal((await options(request.cookie)).body.step,'verify');
  assert.deepEqual(await security(session),{pending:false,replaced:null});
});

test('signing in with the current passkey cancels pending replacements',async t=>{
  const {visit,session,options,answer,requestRecovery,approve,replace,security}=await recoveryFixture(t);
  const request=await requestRecovery();
  await approve(request);
  const proposed=fixturePasskey();
  const challenge=await replace(await options(request.cookie),request,proposed);
  assert.equal(challenge.body.step,'verify');
  const registration=await options(request.cookie);
  const current=await visit('/auth/options',{useCurrent:true},registration.cookie+'; '+request.cookie);
  assert.equal(current.body.step,'verify');
  assert.equal(current.body.replacing,false);
  const oldKeyLogin=await answer(current,{},request.cookie);
  assert.equal(oldKeyLogin.body.url,'/admin');
  assert.equal((await replace(challenge,request,proposed)).status,403);
  assert.equal((await options(request.cookie)).body.step,'verify');
  assert.deepEqual(await security(session),{pending:false,replaced:null});
  assert.ok(await one(db,"SELECT id FROM audit WHERE action='owner.recovery.cancelled'"));
});

test('only verified replacements rotate the key and revoke all previous owner sessions',async t=>{
  const {visit,session,options,key,answer,requestRecovery,approve,replace,security}=await recoveryFixture(t);
  await db.query("INSERT INTO drive_grant(id,version,sealed) VALUES(1,'fixture','opaque-fixture')");
  await db.query("INSERT INTO gmail_grant(id,version,sealed) VALUES(1,'mail','opaque-test-credential')");
  const otherSession=getOwner(await answer(await options(),{},''));
  const request=await requestRecovery();
  await approve(request);
  const start=()=>options(request.cookie);
  const approved=await start();
  assert.equal(approved.body.step,'register');
  assert.equal(approved.body.canRecover,false);
  assert.equal(approved.body.options.excludeCredentials[0].id,(await options()).body.options.allowCredentials[0].id);
  assert.equal((await replace(approved,request,key)).status,403);
  const newKey=fixturePasskey();
  const candidate=async()=>replace(await start(),request,newKey);
  const invalid=await candidate();
  assert.equal((await replace(invalid,request,newKey,{verified:false})).status,403);
  assert.equal((await visit('/auth/recover',{},(await candidate()).cookie)).status,403);
  const lostApproval=await candidate();
  assert.equal((await replace(lostApproval,{cookie:''},newKey)).status,403);
  const verified=await candidate();
  const otherKey=fixturePasskey();
  const stale=await replace(await start(),request,otherKey);
  assert.equal(stale.body.step,'verify');
  assert.equal((await visit('/draft',undefined,session)).status,200);
  assert.equal((await visit('/draft',undefined,verified.cookie)).status,401);
  assert.ok(await one(db,'SELECT id FROM drive_grant'));
  assert.ok(await one(db,'SELECT id FROM gmail_grant'));
  const recovered=await replace(verified,request,newKey);
  assert.equal(await one(db,'SELECT id FROM drive_grant'),undefined);
  assert.equal(await one(db,'SELECT id FROM gmail_grant'),undefined);
  assert.ok(await one(db,"SELECT id FROM audit WHERE action='gmail.reauthorize'"));
  assert.ok(await one(db,"SELECT id FROM audit WHERE action='drive.reauthorize'"));
  assert.equal(recovered.body.url,'/admin');
  assert.equal((await visit('/draft',undefined,session)).status,401);
  assert.equal((await visit('/draft',undefined,otherSession)).status,401);
  assert.equal((await one(db,"SELECT count(*)::int AS n FROM sessions WHERE audience='owner'")).n,1);
  assert.equal((await visit('/draft',undefined,getOwner(recovered))).status,200);
  assert.equal((await replace(stale,request,otherKey)).status,403);
  assert.equal((await start()).body.step,'verify');
  assert.equal((await answer(await options(),{},'')).status,403);
  assert.equal((await replace(await options(),{cookie:''},newKey)).body.url,'/admin');
  assert.equal((await one(db,'SELECT subject FROM owner_passkey')).subject,'owner-001');
  const status=await security(getOwner(recovered));
  assert.equal(status.pending,false);
  assert.ok(status.replaced);
  assert.ok(await one(db,"SELECT id FROM audit WHERE action='owner.recovered'"));
  assert.equal((await visit('/auth/prepare',{})).status,403);
});

test('recovery limits requests without locking out the original passkey',async t=>{
  const {requestRecovery,answer,options}=await recoveryFixture(t);
  for(let i=0;i<3;i++)assert.equal((await requestRecovery()).status,200);
  assert.equal((await requestRecovery()).status,429);
  assert.equal((await answer(await options(),{},'')).body.url,'/admin');
});

const feed='/admin/security/activity';
const endOthers='/admin/security/end-others';

test('security activity is restricted to an enrolled staging owner and omits private identifiers',async t=>{
  const {visit,session,requestRecovery}=await recoveryFixture(t);
  for(const [path,data] of [[feed,undefined],[endOthers,{}]]){
    assert.equal((await http(path,data,owner)).status,404);
    assert.equal((await visit(path,data)).status,401);
  }
  assert.equal((await visit(feed,{},session)).status,404);
  assert.equal((await visit(endOthers,undefined,session)).status,404);
  assert.equal((await visit(endOthers,{},session,{origin:'https://example.com'})).status,403);
  const request=await requestRecovery();
  assert.equal((await visit(feed,undefined,request.cookie)).status,401);
  const result=await visit(feed,undefined,session);
  assert.equal(result.status,200);
  assert.match(result.headers['cache-control'],/no-store/);
  assert.deepEqual(result.body.items.map(x=>x.title),['Recovery requested','Signed in','Passkey registered']);
  assert.equal(result.body.pending,1);
  assert.equal(result.body.until,request.body.expires);
  assert.ok(result.body.enrolled);
  const [mine]=result.body.sessions;
  assert.equal(result.body.sessions.length,1);
  assert.ok(mine.current&&mine.seen>=mine.started);
  const json=JSON.stringify(result.body);
  const stored=await one(db,'SELECT * FROM owner_passkey');
  for(const value of [stored.subject,stored.public_key,stored.credential_id,stored.user_handle,
    session.split('=')[1],hash(session.split('=')[1]),request.body.fingerprint,'googleusercontent.com'])
    assert.ok(!json.includes(value));
  await db.query('DELETE FROM owner_passkey');
  assert.equal((await visit(feed,undefined,session)).status,401);
  assert.equal((await visit(endOthers,{},session)).status,401);
});

test('activity pages respect owner, time, filter and stable cursor boundaries without forwarding resource text',async t=>{
  const {visit,session,answer,options}=await recoveryFixture(t);
  const read=async query=>visit(feed+'?'+query,undefined,session);
  const who='https://accounts.google.com#owner-001';
  await db.query(`INSERT INTO audit(actor,action,resource,revision)
    SELECT $1,'draft','private data',i FROM generate_series(1,30) i`,[who]);
  await db.query(`INSERT INTO audit(actor,action,resource,revision,at) VALUES
    ($1,'invoice.create','private data',0,now()-interval '8 days'),
    ('unrelated','project.archive','private data',0,now()),($1,'not-for-display','private data',0,now())`,[who]);
  const first=(await read('filter=changes&days=7')).body;
  assert.equal(first.items.length,24);
  assert.ok(first.next);
  assert.ok(!JSON.stringify(first).includes('private data'));
  await db.query("INSERT INTO audit(actor,action,resource,revision) VALUES($1,'draft','workspace',31)",[who]);
  const more=(await read('filter=changes&days=7&before='+first.next)).body;
  assert.equal(more.next,null);
  assert.deepEqual([...first.items,...more.items].map(i=>i.detail),
    Array.from({length:30},(_,i)=>'Workspace revision '+(30-i)));
  assert.equal((await read('filter=changes&days=30')).body.items[1].title,'Invoice created');
  assert.equal((await read('filter=recovery')).body.items.length,1);
  const challenge=await options();
  assert.equal((await answer(challenge,{verified:false},'')).status,403);
  const signins=(await read('filter=signin')).body.items;
  assert.deepEqual(signins.map(x=>x.failed),[true,false]);
  for(const query of ['days=-1','filter=other','before=abc','before=0','before=9999999999999999999'])
    assert.equal((await read(query)).status,400);
});

test('workspace saves identify affected areas without disclosing private project and contact details',async t=>{
  const {visit,session}=await recoveryFixture(t);
  const change=(await visit('/draft',undefined,session)).body;
  change.contacts.find(c=>c.kind==='client').name='Private client name';
  change.projects[0].name='Private project name';
  const saved=await visit('/draft',change,session);
  assert.equal(saved.status,200);
  const result=await visit(feed+'?filter=changes',undefined,session);
  assert.match(result.body.items[0].detail,/Clients, Projects · Revision/);
  assert.doesNotMatch(JSON.stringify(result.body),/Private (project|client) name/);
});

test('end other sessions requires fresh authentication and protects this browser and unrelated accounts',async t=>{
  const {visit,session,options,key}=await recoveryFixture(t);
  const read=async()=>(await visit(feed,undefined,session)).body;
  const challenge=await options();
  const signed=await visit('/auth/passkey',{response:key(challenge.body.options)},challenge.cookie,
    {'user-agent':'Private Info Firefox/123.0'});
  const other=getOwner(signed);
  const digest=hash(session.split('=')[1]);
  const {principal}=await one(db,'SELECT principal FROM sessions WHERE digest=$1',[digest]);
  for(const [name,audience,profile,expires,seen] of [
    ['portal','portal',principal,now()+1000,now()],
    ['expired','owner',principal,now()-1,now()],
    ['idle','owner',principal,now()+1000,now()-1801],
    ['wrong-owner','owner',{...principal,subject:'unrelated'},now()+1000,now()],
    ['retired','owner',{...principal,passkey:'old-key'},now()+1000,now()]
  ])await db.query('INSERT INTO sessions VALUES ($1,$2,$3,$4,$5)',[name,audience,JSON.stringify(profile),expires,seen]);
  const data=await read();
  assert.equal(data.sessions.length,2);
  assert.ok(data.sessions[0].current);
  assert.equal(data.sessions[1].browser,'Firefox');
  assert.ok(!JSON.stringify(data).includes('Private Info'));
  const setTime=time=>db.query("UPDATE sessions SET principal=$1 WHERE digest=$2",[JSON.stringify({...principal,authTime:time}),digest]);
  await setTime(now()-610);
  assert.equal((await visit(endOthers,{},session)).status,428);
  assert.equal((await visit(feed,undefined,other)).status,200);
  await setTime(now());
  assert.deepEqual((await visit(endOthers,{},session)).body,{ended:1});
  assert.equal((await visit('/draft',undefined,other)).status,401);
  assert.equal((await visit('/draft',undefined,session)).status,200);
  assert.equal((await read()).sessions.length,1);
  assert.equal((await read()).items[0].title,'Other sessions signed out');
  assert.deepEqual((await visit(endOthers,{},session)).body,{ended:0});
  assert.equal((await one(db,"SELECT count(*)::int AS n FROM sessions WHERE digest IN ('portal','idle','expired','wrong-owner','retired')")).n,5);
  assert.equal((await one(db,"SELECT count(*)::int AS n FROM audit WHERE action='owner.sessions.ended'")).n,1);
});

async function portalFixture(t){
  const {visit,session,key:ownerKey}=await recoveryFixture(t,true);
  const signed=(path,body)=>visit(path,body,session);
  const change=async(user,action='grant',values={},expected=200)=>{
    const {revision}=(await signed('/draft')).body;
    const r=await signed('/admin/access',{id:user.id,action,values:{project:p.id,...values},revision});
    assert.equal(r.status,expected);
    assert.equal(r.body.setupCode,undefined);
    return {invite:r.body.invite};
  };
  return {visit,session,ownerKey,signed,change};
}

// Reproduce the old database format only in tests for existing passkeys.
// New links must never grant passkey enrollment on their own.
async function legacyInvitation({invite},email){
  if(!invite)return {};
  const code=randomBytes(8).toString('hex').toUpperCase();
  const legacy=hash('portal:'+invite+':'+code);
  const row=await one(db,'UPDATE invitations SET digest=$1 WHERE digest=$2 RETURNING account',
    [legacy,memberInviteDigest(invite)]);
  assert.ok(row);
  return {email,invite,code:code.match(/.{4}/g).join('-')};
}

async function passkeyFixture(t){
  const fixture=await portalFixture(t);
  return {...fixture,...portalRecipient(fixture.visit),
    change:async(user,...args)=>legacyInvitation(await fixture.change(user,...args),user.email)};
}

function portalRecipient(visit){
  const start=body=>visit('/auth/portal/options',body);
  const answer=(r,key,options)=>visit('/auth/portal/passkey',{response:key(r.body.options,options)},r.cookie);
  const enroll=async(invitation,key=fixturePasskey())=>{
    const r=await start(invitation);
    assert.equal(r.body.step,'register');
    assert.equal(r.body.options.authenticatorSelection.residentKey,'required');
    const check=await answer(r,key);
    assert.equal(check.body.step,'verify');
    assert.equal((await visit('/api/client',undefined,check.cookie)).status,401);
    return {check,key};
  };
  const enter=async invitation=>{
    const {check,key}=await enroll(invitation);
    const result=await answer(check,key);
    assert.equal(result.status,200);
    const cookie=result.headers['set-cookie'].find(c=>c.startsWith('__Host-tn-portal='));
    return {key,result,cookie,session:cookie.split(';')[0]};
  };
  return {start,answer,enroll,enter};
}

test('a replacement invitation rejects the old link, then accepts a fresh Google attempt with the new link alone',async t=>{
  const {change}=await portalFixture(t);
  const original=await change(client);
  const replacement=await change(client,'resend');
  const keys=createLocalJWKSet({keys:[{...testIssuer.publicKey.export({format:'jwk'}),kid:'test',alg:'RS256'}]});
  const member=memberSignIn(db,hostedOrigin,{},'123-portal.apps.googleusercontent.com',keys);
  const cookies={};
  const step=(path,body)=>member.step('/auth/portal/'+path,body,name=>hash(cookies[name]||''),
    (name,value)=>{cookies[name]=value});
  const login=async(details,email=client.email)=>{
    const start=await step('google/start',{kind:'client',next:'/client',remember:false});
    const credential=await new SignJWT({iss:'https://accounts.google.com',aud:start.clientId,
      sub:'replacement-client',email,hd:email.split('@')[1],email_verified:true,
      nonce:start.nonce,iat:now(),exp:now()+300})
      .setProtectedHeader({alg:'RS256',kid:'test'}).sign(testIssuer.privateKey);
    return step('google',{...details,remember:true,credential});
  };
  await assert.rejects(login(replacement,vendor.email),{status:403});
  await assert.rejects(login(original),{status:403});
  assert.equal(cookies.portal,undefined);
  assert.equal((await one(db,'SELECT state FROM accounts WHERE email=$1',[client.email])).state,'pending');
  assert.equal((await login(replacement)).url,'/client');
  assert.ok(cookies.portal);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM invitations')).n,0);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM portal_google')).n,1);
});

test('email setup rejects replaced invitations before showing a code screen and protects ordinary email privacy',async t=>{
  const {change}=await portalFixture(t);
  const original=await change(client);
  await change(client,'resend');
  const member=memberSignIn(db,hostedOrigin,{sender:async()=>({version:1}),
    portalCode:()=>assert.fail('No email should be sent')});
  const start=body=>member.step('/auth/portal/email/start',{kind:'client',next:'/client',remember:false,...body},
    ()=>hash(''),()=>assert.fail('No session should be created'));
  await assert.rejects(start(original),{status:403,message:/newest invitation/});
  assert.equal((await start({email:'unknown@example.invalid'})).step,'code');
  assert.equal((await one(db,'SELECT state FROM accounts WHERE email=$1',[client.email])).state,'pending');
});

test('signup codes are browser-bound, rate limited, single use and checked against current access',async t=>{
  const {change}=await portalFixture(t);
  const invitation=await change(vendor);
  const sent=[];
  const member=memberSignIn(db,hostedOrigin,{sender:async()=>({version:1}),
    portalCode:(_,to,code)=>async()=>{sent.push({to,code});return 'sent'}});
  const begin=async details=>{
    let cookie;
    const response=await member.step('/auth/portal/email/start',
      {kind:'vendor',next:'/vendor',remember:false,...details},()=>hash(''),(_,value)=>{cookie=value});
    assert.deepEqual(response,{step:'code'});
    assert.equal(sent.at(-1).to,vendor.email);
    assert.match(sent.at(-1).code,/^\d{6}$/);
    return {code:sent.at(-1).code,cookie};
  };
  const reject=({code,cookie})=>assert.rejects(member.step('/auth/portal/email/verify',
    {code},()=>hash(cookie),()=>assert.fail('No session expected')),{status:403});
  const waitMinute=()=>db.query("UPDATE audit SET at=at-interval '61 seconds' WHERE action='mail.portal.request'");
  const first=await begin(invitation);
  await assert.rejects(begin(invitation),{status:429});
  await reject({...first,cookie:'different-browser'});
  await waitMinute();
  const second=await begin(invitation);
  await reject(first);
  const wrong=second.code==='123456'?'654321':'123456';
  for(let i=0;i<5;i++)await reject({...second,code:wrong});
  await reject(second);
  await waitMinute();
  const expired=await begin(invitation);
  await db.query('UPDATE logins SET expires=$1 WHERE digest=$2',[now()-1,hash(expired.cookie)]);
  await reject(expired);
  await waitMinute();
  const replaced=await begin(invitation);
  const fresh=await change(vendor,'resend');
  await reject(replaced);
  await waitMinute();
  const cancelled=await begin(fresh);
  await change(vendor,'cancel');
  await reject(cancelled);
  assert.equal(sent.length,5);
  assert.equal((await one(db,"SELECT count(*)::int AS n FROM sessions WHERE audience='portal'")).n,0);
});

test('invited client uses an email code, then a pinned Google identity without a passkey',async t=>{
  const {change}=await portalFixture(t);
  const invitation=await change(client);
  const delivered=[];
  const mail={sender:async()=>({version:1}),portalCode:(_sender,to,code)=>async()=>{
    delivered.push({to,code});return 'sent';
  }};
  const publicKey=testIssuer.publicKey.export({format:'jwk'});
  const member=memberSignIn(db,hostedOrigin,mail,'123-portal.apps.googleusercontent.com',
    createLocalJWKSet({keys:[{...publicKey,kid:'test',alg:'RS256'}]}));
  const cookies={};
  const digest=name=>hash(cookies[name]||'');
  const setCookie=(name,value)=>{cookies[name]=value};
  const step=(path,body)=>member.step(path,body,digest,setCookie);
  const first=await step('/auth/portal/email/start',{
    kind:'client',next:'/client',remember:true,...invitation});
  assert.equal(first.step,'code');
  assert.deepEqual(delivered.map(x=>x.to),[client.email]);
  // Rendering the Google button in another tab must leave the emailed code usable.
  await step('/auth/portal/google/start',{kind:'client',next:'/client',remember:false});
  const wrong=delivered[0].code==='000000'?'000001':'000000';
  await assert.rejects(step('/auth/portal/email/verify',{code:wrong}),{status:403});
  const entered=await step('/auth/portal/email/verify',{code:delivered[0].code});
  assert.equal(entered.url,'/client');
  assert.ok(cookies.portal);
  assert.equal((await one(db,'SELECT state FROM accounts WHERE email=$1',[client.email])).state,'active');
  const google=async claims=>{
    const start=await step('/auth/portal/google/start',{kind:'client',next:'/client',remember:true});
    const credential=await new SignJWT({iss:'https://accounts.google.com',
      aud:start.clientId,sub:'client-google-001',email:client.email,email_verified:true,
      nonce:start.nonce,iat:now(),exp:now()+300,...claims})
      .setProtectedHeader({alg:'RS256',kid:'test'}).sign(testIssuer.privateKey);
    return step('/auth/portal/google',{credential,remember:true});
  };
  assert.equal((await google({hd:client.email.split('@')[1]})).url,'/client');
  assert.equal((await one(db,'SELECT subject FROM portal_google WHERE kind=$1',['client'])).subject,
    'client-google-001');
  assert.equal((await google({})).url,'/client');
  await change(client,'suspend');
  await assert.rejects(google({}),{status:403});
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM sessions WHERE audience=$1',['portal'])).n,0);
});

test('vendor Google sign-in checks the assigned role and verifies an external email before binding',async t=>{
  const {change}=await portalFixture(t);
  const invitation=await change(vendor);
  const sent=[];
  const mail={sender:async()=>({version:1}),portalCode:(_sender,to,code)=>async()=>{
    sent.push({to,code});return 'sent';
  }};
  const publicKey=testIssuer.publicKey.export({format:'jwk'});
  const member=memberSignIn(db,hostedOrigin,mail,'123-portal.apps.googleusercontent.com',
    createLocalJWKSet({keys:[{...publicKey,kid:'test',alg:'RS256'}]}));
  const cookies={};
  const digest=name=>hash(cookies[name]||'');
  const setCookie=(name,value)=>{cookies[name]=value};
  const step=(path,body)=>member.step(path,body,digest,setCookie);
  await step('/auth/portal/email/start',{kind:'vendor',next:'/vendor',remember:false,...invitation});
  assert.equal((await step('/auth/portal/email/verify',{code:sent.at(-1).code})).url,'/vendor');
  const start=await step('/auth/portal/google/start',{kind:'vendor',next:'/vendor',remember:false});
  const credential=await new SignJWT({iss:'https://accounts.google.com',aud:start.clientId,
    sub:'vendor-google-001',email:vendor.email,email_verified:true,nonce:start.nonce,
    iat:now(),exp:now()+300}).setProtectedHeader({alg:'RS256',kid:'test'})
    .sign(testIssuer.privateKey);
  const first=await step('/auth/portal/google',{credential,remember:false});
  assert.equal(first.step,'code');
  assert.equal(sent.at(-1).to,vendor.email);
  assert.equal((await one(db,'SELECT subject FROM portal_google WHERE kind=$1',['vendor'])),undefined);
  assert.equal((await step('/auth/portal/email/verify',{code:sent.at(-1).code})).url,'/vendor');
  assert.equal((await one(db,'SELECT subject FROM portal_google WHERE kind=$1',['vendor'])).subject,
    'vendor-google-001');
  await change(vendor,'revoke');
  assert.equal(await one(db,'SELECT subject FROM portal_google WHERE kind=$1',['vendor']),undefined);
});

test('legacy staging passkey enrollment requires both secrets, the right address and a verified passkey',async t=>{
  const {visit,signed,change,start,answer,enroll,enter}=await passkeyFixture(t);
  assert.match((await signed('/admin')).body,/data-staging-portals/);
  assert.equal((await visit('/admin/access',{action:'grant'})).status,401);
  assert.equal((await visit('/auth/start',{next:'/client',email:client.email})).status,403);
  assert.equal((await visit('/auth/callback/portal')).status,404);
  assert.equal((await visit('/auth/portal/options',{next:'/client'},'',{origin:'https://elsewhere.example'})).status,403);
  assert.equal((await start({next:'/admin'})).status,403);
  for(const path of ['/client','/vendor','/client/'+p.id]){
    assert.equal((await visit(path)).headers.location,'/portal/login?next='+encodeURIComponent(path));
  }
  for(const path of ['/invite','/portal/login','/portal-login.js']){
    const page=await visit(path);
    assert.equal(page.status,200);
    assert.doesNotMatch(page.body,/data-google-owner|admin\.js|@example\.com/);
    assert.equal(page.headers['cache-control'],'private, no-store');
  }
  const shared=await visit('/login');
  assert.ok(shared.body===(await visit('/portal/login?next=/vendor')).body);
  for(const path of ['/invite','/portal/login?next=/client&quote=1']){
    const page=await visit(path);
    assert.equal(page.status,200);
    assert.match(page.headers['content-security-policy'],/accounts\.google\.com/);
  }
  const first=await change(client);
  assert.match(first.code,/^([A-F0-9]{4}-){3}[A-F0-9]{4}$/);
  for(const bad of [{code:''},{code:'0000-0000-0000-0000'},{email:vendor.email},{invite:'broken'}]){
    assert.equal((await start({...first,...bad})).status,403);
  }
  const begin=await start(first);
  const key=fixturePasskey();
  assert.equal((await answer(begin,key,{verified:false})).status,403);
  assert.equal((await answer(begin,key)).status,403);
  const old=await enroll(first);
  const replacement=await change(client,'resend');
  assert.equal((await start(first)).status,403);
  assert.equal((await answer(old.check,old.key)).status,403);
  assert.equal((await start({...replacement,code:first.code})).status,403);
  const invalid=await enroll(replacement);
  assert.equal((await answer(invalid.check,invalid.key,{origin:'https://wrong.example'})).status,403);
  const stored=JSON.stringify([(await signed('/draft')).body,...(await db.query('SELECT * FROM invitations')).rows,
    ...(await db.query('SELECT * FROM logins')).rows,...(await db.query('SELECT * FROM audit')).rows]);
  assert.ok(!stored.includes(replacement.invite)&&!stored.includes(replacement.code));
  const member=await enter({...replacement,code:replacement.code.toLowerCase().replaceAll('-',''),remember:true});
  assert.equal(member.result.body.url,'/client');
  assert.equal((await visit('/portal/login',undefined,member.session)).headers.location,'/client');
  assert.equal((await visit('/portal/login?next=/vendor',undefined,member.session)).status,200);
  for(const path of ['/login','/login?role=client']){
    assert.equal((await visit(path,undefined,member.session)).headers.location,'/client');
  }
  for(const path of ['/login?role=vendor','/login?role=team','/login?next=/admin']){
    assert.equal((await visit(path,undefined,member.session)).status,200);
  }
  assert.match(member.cookie,/HttpOnly; SameSite=Lax; Secure; Max-Age=2592000/);
  assert.equal((await start(replacement)).status,403);
  assert.equal((await visit('/api/client',undefined,member.session)).status,200);
  const history=(await signed('/admin/security/activity')).body.items;
  assert.ok(history.some(x=>x.title==='Invitation renewed'));
  assert.ok(history.some(x=>x.title==='Portal invitation created'));
});

test('the invitation page can retry Google without a reload or retaining the secret in the URL',async()=>{
  const {scripts}=await pages(false,true,true,true);
  const attempts=[],opened=[],historyEntries=[],nonces=[];
  const nodes={'#member-form':{reportValidity:()=>true},'#member-google':{clientWidth:320},
    '#remember':{},'[role=alert]':{}};
  const entry={querySelector:key=>nodes[key]};
  const document={body:{dataset:{step:'invite'}},querySelector:key=>key==='#entry'?entry:null};
  const location={hash:'#'+'a'.repeat(43),pathname:'/invite',search:'?role=client',replace:url=>opened.push(url)};
  const history={replaceState:(_,__,url)=>historyEntries.push(url)};
  let complete;
  const google={accounts:{id:{initialize({callback,nonce}){complete=callback;nonces.push(nonce)},renderButton(){}}}};
  const fetch=async(path,req)=>{
    if(path.endsWith('/config'))return {json:()=>({google:true})};
    if(path.endsWith('/start'))return {ok:true,json:()=>({clientId:'test',nonce:'flow-'+nonces.length})};
    attempts.push(JSON.parse(req.body));
    return attempts.length===1?{ok:false,status:403,json:()=>({error:'Check your details'})}:
      {ok:true,json:()=>({url:'/client'})};
  };
  runInNewContext(scripts.portalLogin,{location,history,document,window:{google},fetch,URLSearchParams});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(historyEntries,['/invite?role=client']);
  assert.doesNotMatch(entry.innerHTML,/Access for/);
  assert.doesNotMatch(entry.innerHTML,/setup-code|type="email"/);
  nodes['#remember'].checked=true;
  await complete({credential:'first'});
  assert.deepEqual(opened,[]);
  assert.match(nodes['[role=alert]'].textContent,/newest invitation/);
  assert.deepEqual(nonces,['flow-0','flow-1']);
  await complete({credential:'second'});
  assert.deepEqual(opened,['/client']);
  assert.deepEqual(attempts[1],{...attempts[0],credential:'second'});
  assert.equal(attempts[1].invite,location.hash.slice(1));
  assert.equal(attempts[1].remember,true);
});

test('the shared login keeps all three roles and offers Google with email fallback',async()=>{
  const page=await pages(false,true,true,true);
  assert.match(page.google['/login'],/value="client"/);
  assert.match(page.google['/login'],/value="vendor"/);
  assert.match(page.google['/login'],/value="team"/);
  assert.match(page.scripts.portalLogin,/auth\/portal\/google\/start/);
  assert.match(page.scripts.portalLogin,/auth\/portal\/email\/start/);
  assert.doesNotMatch(page.scripts.portalLogin,/startAuthentication|startRegistration|Sign in with passkey/);
  assert.deepEqual(memberDestination(loginContext('/portal/login','?next=%2Fvendor%2Fjob-12'),'vendor'),
    '/vendor/job-12');
});

test('a portal session change clears a second window, including open documents and late responses',{timeout:10000},async t=>{
  const {scripts}=await pages(false,true,true,true);
  const {portalChanged,portalEvents}=await import('./request.mjs');
  t.after(()=>portalEvents()?.close());
  for(const kind of ['client','vendor']){
    // Only the bundled portal script runs here. Hold the project response until after sign-out.
    const app={innerHTML:'Project',replaceChildren(){this.innerHTML=''}};
    const dialog={...app,innerHTML:'Private document',open:true,close(){this.open=false}};
    const document={title:'Private project',body:{hasAttribute:key=>key==='data-staging-portals'},
      querySelector:selector=>selector==='#app'?app:dialog,addEventListener(){}};
    let replace,finish;
    const redirected=new Promise(resolve=>{replace=resolve});
    const loading=new Promise(resolve=>{finish=resolve});
    let otherTab;
    runInNewContext(scripts.portal,{
      document,location:{pathname:'/'+kind,replace},addEventListener(){},fetch:()=>loading,
      AbortController,setTimeout,clearTimeout,
      BroadcastChannel:class extends BroadcastChannel{constructor(name){super(name);otherTab=this}}
    });
    assert.ok(otherTab);
    t.after(()=>otherTab.close());
    portalChanged();
    assert.equal(await redirected,'/portal/login?next='+encodeURIComponent('/'+kind));
    assert.equal(dialog.open,false);
    assert.equal(dialog.innerHTML,'');
    assert.equal(app.innerHTML,'');
    assert.doesNotMatch(document.title,/Private project/);
    let read=false;
    finish({status:200,ok:true,json(){read=true;return {rows:[]}}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(read,false);
    assert.equal(app.innerHTML,'');
  }
});

// Drive the actual portal bundle and HTTP service without sharing the owner's
// browser or relying on BroadcastChannel. Advance only the page's timers.
async function visiblePortal(visit,member,kind){
  const {scripts}=await pages(false,true,true,true);
  const app={replaceChildren(){this.innerHTML=''}};
  const dialog={...app,close(){this.open=false},showModal(){this.open=true},
    querySelector(){return {focus(){},setAttribute(){}}}};
  const events={},path='/'+kind+'/'+p.id;
  const location={pathname:path,replace(url){this.redirect=url}};
  const document={body:{hasAttribute:()=>true,classList:{add(){}}},
    querySelector:s=>s==='#app'?app:s==='dialog'?dialog:null,
    addEventListener:(type,fn)=>events[type]=fn};
  let timer,deadline,ready;
  const loaded=new Promise(resolve=>ready=resolve);
  const fetch=async(url,{headers})=>{
    const res=await visit(url,undefined,member.session,headers);
    return {ok:res.status===200,status:res.status,json:()=>res.body};
  };
  const history={state:null,replaceState(state){this.state=state},pushState(state){this.state=state}};
  runInNewContext(scripts.portal,{document,location,fetch,AbortController,
    history,window:{scrollTo(){}},addEventListener:(type,fn)=>events[type]=fn,
    setTimeout(fn,delay){
      if(delay)deadline=fn;
      else{timer=fn;ready()}
      return fn;
    },
    clearTimeout(fn){if(fn===timer)timer=null;if(fn===deadline)deadline=null}
  });
  await loaded;
  return {app,dialog,location,document,events,history,watch:()=>timer(),expire:()=>deadline(),
    click:(action,id)=>events.click({target:{closest:()=>({dataset:{action,id}})}})};
}

test('a client decision wakes open owner screens and merges without erasing edits',{timeout:7000},async t=>{
  const {visit,signed,change,enter,session}=await passkeyFixture(t);
  const c=await enter(await change(client,'grant',{quotes:true,decide:true}));
  const state=(await signed('/draft')).body;
  const job=state.projects[0],reviewed=proposal(job);
  const pending=(await signed('/admin/quotes',{revision:state.revision,project:job.id,reviewed})).body;
  const since='/admin/revision?since='+pending.revision;
  const watch=since+'&watch';
  assert.equal((await visit(watch,undefined,c.session)).status,401);
  assert.equal((await visit(watch)).status,401);
  assert.equal((await signed('/admin/revision?since=bad')).status,400);
  const digest=hash(session.split('=')[1]);
  const seen=now()-900;
  await db.query('UPDATE sessions SET last_seen=$1 WHERE digest=$2',[seen,digest]);
  const waiting=[signed(watch),signed(watch)];
  const body={project:job.id,ref:reviewed.ref,total:reviewed.total,decision:'Accepted'};
  assert.equal((await visit('/api/decision',body,c.session)).status,200);
  for(const response of await Promise.all(waiting)){
    // A racing request can already contain the decision. Waiting ones are woken without data.
    assert.ok(response.status===204||response.body.decisions?.[0].status==='Accepted');
  }
  const update=(await signed(watch)).body;
  assert.equal(update.revision,pending.revision+1);
  assert.equal(update.decisions.length,1);
  assert.equal(update.projects,undefined);
  const edited=pending.projects[0];
  edited.lines[0].qty=9;
  assert.equal(mergeDecisions(pending.projects,pending.revision,update),true);
  assert.equal(billing(edited).quote.status,'Accepted');
  assert.equal(edited.lines[0].qty,9);
  assert.ok(!mergeDecisions(pending.projects,update.revision,update));
  const fresh=(await signed('/draft?watch')).body;
  assert.deepEqual(edited.quotes,fresh.projects[0].quotes);
  assert.deepEqual(edited.activity,fresh.projects[0].activity);
  assert.equal(Number((await one(db,'SELECT last_seen FROM sessions WHERE digest=$1',[digest])).last_seen),seen);
  assert.equal((await signed('/draft',{...pending,revision:update.revision})).status,200);
  assert.equal((await signed(since)).body.decisions,undefined);
  assert.equal((await signed('/draft',pending)).status,409);
  await db.query('UPDATE sessions SET last_seen=$1 WHERE digest=$2',[now()-1801,digest]);
  assert.equal((await signed(watch)).status,401);
});

test('catch-up applies declined and accepted options atomically, including superseded quotes',async()=>{
  const c=await enroll(client,{quotes:true,decide:true});
  const base=await issue();
  p.option='Extended';
  await call('/draft',draft);
  await reload();
  const extended=await issue();
  const pending=structuredClone(draft);
  await call('/api/decision',{...base,decision:'Declined'},c);
  await call('/api/decision',extended,c);
  const update=(await call('/admin/revision?since='+pending.revision)).body;
  assert.deepEqual(update.decisions.map(d=>d.status),['Declined','Accepted']);
  const broken=structuredClone(update);
  broken.decisions[1].ref='missing';
  assert.equal(mergeDecisions(pending.projects,pending.revision,broken),false);
  assert.deepEqual(pending,draft);
  assert.equal(mergeDecisions(pending.projects,pending.revision,update),true);
  await reload();
  assert.deepEqual(pending.projects,draft.projects);
  const first=structuredClone(update.decisions[0]);
  first.status='Accepted';
  const copy=structuredClone(p);
  for(const q of copy.quotes)q.status='Pending';
  assert.ok(mergeDecisions([copy],first.revision-1,{decisions:[first],revision:first.revision}));
  assert.deepEqual(copy.quotes.map(q=>q.status),['Superseded','Accepted']);
});

test('vendor invoice and two payments reconcile in the portfolio and assigned staging portal',async t=>{
  const {visit,signed,enter,change}=await passkeyFixture(t);
  const recipient=await enter(await change(vendor,'grant',{invoices:true}));
  const second=await enter(await change(other,'grant',{invoices:true}));
  const customer=await enter(await change(client,'grant',{invoices:true}));
  const path='/api/vendor/'+p.id;
  const page=await visiblePortal(visit,recipient,'vendor');
  assert.match(page.app.innerHTML,/No invoices yet/);
  assert.match(page.app.innerHTML,/Address invoices to Life Build Canada/);
  const fields={ref:'TRADE-42',label:'Cabinet installation',amount:'1234.56',date:iso(),due:shift(iso(),14)};
  const read=async()=>(await signed('/draft')).body;
  const save=async entry=>{
    const state=await read();
    const job=state.projects[0];
    const result=recordVendorEntry(job,vendor.id,entry||fields,entry?fields.ref:undefined);
    assert.equal(result.error,undefined);
    assert.equal((await signed('/draft',state)).status,200);
    assert.equal((await signed('/draft',state)).status,409);
  };
  const verify=async(status,paid,amounts)=>{
    const state=await read();
    const portfolio=vendorPortfolio(vendor,state.projects,state.entries);
    const due=123456-paid;
    assert.deepEqual(vendorTotals(portfolio.invoices),{invoiced:123456,paid,due});
    assert.equal(portfolio.payments.length,amounts.length);
    const view=(await visit(path,undefined,recipient.session)).body.rows[0].view;
    assert.equal(view.invoices.length,1);
    assert.equal(view.invoices[0].status,status);
    assert.equal(view.paid,paid);
    assert.equal(view.due,due);
    assert.deepEqual(view.invoices[0].payments,amounts.map(amount=>({amount,date:iso()})));
    await page.watch();
    assert.match(page.app.innerHTML,/TRADE-42/);
    assert.ok(page.app.innerHTML.includes(status));
    for(const [role,person] of [['vendor',second],['client',customer]]){
      const otherView=(await visit('/api/'+role+'/'+p.id,undefined,person.session)).body.rows[0].view;
      assert.deepEqual(otherView.invoices,[]);
      assert.equal(otherView.due,0);
      assert.doesNotMatch(JSON.stringify(otherView),/TRADE-42|123456/);
    }
    assert.equal((await visit('/draft',state,recipient.session)).status,401);
    return state;
  };
  await save();
  const open=await verify('Unpaid',0,[]);
  const job=open.projects[0];
  assert.match(recordVendorEntry(job,vendor.id,{...fields,ref:'trade-42'}).error,/already recorded/);
  assert.match(recordVendorEntry(job,vendor.id,{amount:'1234.57',date:iso()},fields.ref).error,/exceeds/);
  const bill=job.vendors[0].invoices[0];
  bill.total++;
  assert.equal((await signed('/draft',open)).status,400);
  await save({amount:'500.00',date:iso()});
  const partial=await verify('Part paid',50000,[50000]);
  partial.projects[0].vendors[0].invoices[0].payments[0].amount++;
  assert.equal((await signed('/draft',partial)).status,400);
  await save({amount:'734.56',date:iso()});
  const paid=await verify('Paid',123456,[50000,73456]);
  assert.match(recordVendorEntry(paid.projects[0],vendor.id,{amount:'0.01',date:iso()},fields.ref).error,/no longer open/);
  await page.click('vendorBill','0-0');
  assert.match(page.dialog.innerHTML,/<dt>Bill to<\/dt><dd>Life Build Canada<\/dd>/);
  assert.match(page.dialog.innerHTML,/alt="Terranode"/);
  assert.match(page.dialog.innerHTML,/734\.56/);
  assert.match(page.dialog.innerHTML,/500\.00/);
  assert.deepEqual((await db.query("SELECT action FROM audit WHERE resource='TRADE-42' ORDER BY id")).rows
    .map(r=>r.action),['invoice.create','payment.record','payment.record']);
});

test('open documents disappear on suspension without a refresh or a shared browser',{timeout:12000},async t=>{
  const {visit,signed,change,enter}=await passkeyFixture(t);
  p.vendors[0].invoices.push({ref:'QA-V-001',label:'Test invoice',total:1234,date:iso(),
    due:shift(iso(),30),payments:[],status:'Unpaid'});
  const {revision}=(await signed('/draft',draft)).body;
  const reviewed=proposal(p);
  assert.equal((await signed('/admin/quotes',{revision,project:p.id,reviewed})).status,200);
  for(const [user,rights,action,id,content] of [
    [client,{quotes:true},'revision',reviewed.ref,'Construction proposal'],
    [vendor,{invoices:true},'vendorBill','0-0','QA-V-001']
  ]){
    const member=await enter(await change(user,'grant',rights));
    const page=await visiblePortal(visit,member,user.kind);
    await page.click(action,id);
    assert.ok(page.dialog.open&&page.dialog.innerHTML.includes(content));
    const ref=page.history.state;
    assert.deepEqual(Object.keys(ref).sort(),['ref','sheet']);
    page.history.state=null;
    await page.events.popstate();
    assert.equal(page.dialog.open,false);
    page.history.state=ref;
    await page.events.popstate();
    assert.ok(page.dialog.open&&page.dialog.innerHTML.includes(content));
    const watch=page.watch();
    await change(user,'suspend');
    await watch;
    if(!page.location.redirect)await page.watch();
    assert.equal(page.location.redirect,'/portal/login?next='+encodeURIComponent(page.location.pathname));
    assert.equal(page.app.innerHTML,'');
    assert.equal(page.dialog.open,false);
    assert.equal(page.dialog.innerHTML,'');
    assert.ok(!page.document.title.includes(p.name));
    await page.click(action,id);
    assert.equal(page.dialog.open,false);
  }
});

test('passive checks respect idle expiry and a click cannot reopen stale details',{timeout:10000},async t=>{
  const {visit,change,enter}=await passkeyFixture(t);
  const member=await enter(await change(client,'grant',{quotes:true}));
  const page=await visiblePortal(visit,member,'client');
  await page.click('clientSchedule');
  assert.equal(page.dialog.open,true);
  const digest=hash(member.session.split('=')[1]);
  const seen=now()-600;
  await db.query('UPDATE sessions SET last_seen=$1 WHERE digest=$2',[seen,digest]);
  await change(client,'grant',{quotes:false});
  await page.watch();
  assert.equal(page.dialog.open,false);
  assert.ok(page.app.innerHTML.includes(p.name));
  assert.equal(Number((await one(db,'SELECT last_seen FROM sessions WHERE digest=$1',[digest])).last_seen),seen);
  await change(client,'remove');
  await page.click('clientSchedule');
  assert.equal(page.dialog.open,false);
  assert.ok(!page.app.innerHTML.includes(p.name));
  assert.match(page.app.innerHTML,/Project access/);
  await db.query('UPDATE sessions SET last_seen=0 WHERE digest=$1',[digest]);
  assert.equal((await visit('/api/client?watch',undefined,member.session)).status,401);
});

test('unrelated access changes preserve a document, but an unverified view clears even on a late response',{timeout:10000},async t=>{
  const {visit,change,enter}=await passkeyFixture(t);
  const member=await enter(await change(client));
  await enter(await change(vendor));
  let finish;
  const page=await visiblePortal((url,...args)=>url.endsWith('?watch')?
    new Promise(resolve=>finish=resolve):visit(url,...args),member,'client');
  await page.click('clientSchedule');
  const schedule=page.dialog.innerHTML;
  assert.ok(page.dialog.open&&schedule.includes(p.tasks[0].name));
  await change(vendor,'suspend');
  await page.events.focus();
  assert.equal(page.dialog.innerHTML,schedule);
  assert.equal(page.dialog.open,true);
  const previous=await visit('/api/client',undefined,member.session);
  const stalled=page.watch();
  page.expire();
  assert.equal(page.dialog.innerHTML,'');
  assert.equal(page.dialog.open,false);
  assert.match(page.app.innerHTML,/Could not verify access/);
  finish(previous);
  await stalled;
  assert.ok(!page.app.innerHTML.includes(p.name));
  assert.ok(!page.document.title.includes(p.name));
});

test('staging portals isolate assignments, admin routes, role sign-ins and remembered sessions',async t=>{
  const {visit,session,signed,change,start,answer,enter,ownerKey}=await passkeyFixture(t);
  const another=draft.projects[1].id;
  await change(client,'grant',{project:another},400);
  await change(vendor,'grant',{project:another},400);
  await change(vendor,'grant',{quotes:true,decide:true},400);
  const c=await enter(await change(client));
  const v=await enter(await change(vendor,'grant',{invoices:true}));
  assert.equal(v.result.body.url,'/vendor');
  assert.doesNotMatch(v.cookie,/Max-Age/);
  const see=(member,path)=>visit(path,undefined,member.session);
  for(const [person,role,otherRole] of [[c,'client','vendor'],[v,'vendor','client']]){
    assert.deepEqual((await see(person,'/api/navigation')).body,{workspace:role});
    assert.equal((await see(person,'/login')).headers.location,'/'+role);
    const page=await see(person,'/'+role);
    assert.equal(page.status,200);
    assert.doesNotMatch(page.body,/<body[^>]*(?:data-admin|data-google-owner)|admin\.js/);
    assert.equal((await see(person,'/portal.js')).status,200);
    assert.equal((await see(person,'/'+otherRole)).status,303);
    assert.equal((await see(person,'/api/'+role+'/'+another)).status,403);
    assert.equal((await see(person,'/api/'+otherRole)).status,403);
    assert.equal((await visit('/admin/access',{},person.session)).status,401);
    for(const path of ['/admin.js','/draft','/admin/security/activity'])assert.equal((await see(person,path)).status,401);
    assert.equal((await signed('/api/'+role)).status,401);
    assert.equal((await answer(await start({next:'/'+otherRole}),person.key)).status,403);
  }
  assert.deepEqual((await visit('/api/navigation',undefined,c.session+'; '+session)).body,{workspace:'team'});
  assert.equal((await visit('/api/navigation',undefined,session,{origin:'https://terranode.ca'})).status,403);
  const cv=(await see(c,'/api/client')).body.rows[0].view;
  const vv=(await see(v,'/api/vendor')).body.rows[0].view;
  assert.equal(cv.tasks.length,2);
  assert.equal(cv.invoices,undefined);
  assert.equal(cv.quotes,undefined);
  assert.deepEqual(vv.tasks.map(t=>t.name),[p.tasks[0].name]);
  assert.ok(Array.isArray(vv.invoices));
  assert.equal((await visit('/api/decision',{},v.session)).status,403);
  const next='/client/'+p.id;
  assert.equal((await answer(await start({next}),ownerKey)).status,403);
  assert.equal((await visit('/auth/logout',{audience:'portal'},c.session+'; '+session)).status,200);
  assert.deepEqual((await see(c,'/api/navigation')).body,{workspace:null});
  assert.equal((await see(c,'/api/client')).status,401);
  assert.equal((await signed('/draft')).status,200);
  const challenge=await start({next});
  assert.equal((await answer(challenge,c.key)).body.url,next);
  assert.equal((await answer(challenge,c.key)).status,403);
  await change(vendor,'suspend');
  assert.equal((await see(v,'/api/vendor')).status,401);
  assert.equal((await answer(await start({next:'/vendor'}),v.key)).status,403);
  await change(vendor,'resume');
  assert.equal((await answer(await start({next:'/vendor'}),v.key)).status,200);
  await change(vendor,'revoke');
  assert.equal((await answer(await start({next:'/vendor'}),v.key)).status,403);
  assert.equal((await one(db,'SELECT count(*)::int AS n FROM portal_passkeys')).n,1);
});

for(const kind of ['client','vendor']){
  test('staging '+kind+' access lifecycle pauses all sessions and replaces a lost passkey without restoring old grants',async t=>{
    const {visit,signed,change,start,answer,enter,enroll}=await passkeyFixture(t);
    const [user,peer]=kind==='client'?[client,vendor]:[vendor,client];
    const {item}=saveProject(draft.projects,draft.contacts,
      {name:'Second job',code:'PRJ-0202',site:'Toronto',clientId:client.id});
    item.tasks=structuredClone(p.tasks);
    item.vendors=structuredClone(p.vendors);
    assert.equal((await signed('/draft',draft)).status,200);

    const next='/'+kind+'/'+p.id;
    const login=async key=>answer(await start({next}),key);
    const read=(session,path=next)=>visit('/api'+path,undefined,session);
    const sessionOf=result=>result.headers['set-cookie'].find(s=>s.startsWith('__Host-tn-portal=')).split(';')[0];
    const neighbor=await enter(await change(peer));
    const checkPeer=async()=>assert.equal((await read(neighbor.session,'/'+peer.kind+'/'+p.id)).status,200);
    const rights=kind==='client'?{quotes:true,decide:true}:{invoices:true};
    const original=await change(user,'grant',{...rights,end:iso()});
    const member=await enter({...original,remember:true});
    const secondSession=sessionOf(await login(member.key));
    await change(user,'grant',{project:item.id});
    assert.equal((await read(secondSession)).body.rows.length,2);
    await change(user,'remove',{project:item.id});
    assert.equal((await read(member.session,'/'+kind+'/'+item.id)).status,403);
    const before=(await read(member.session)).body.rows;
    assert.deepEqual(before.map(r=>r.id),[p.id]);
    assert.ok(Array.isArray(before[0].view[kind==='client'?'quotes':'invoices']));
    // Removing the last project blocks entry but keeps the enrolled passkey.
    await change(user,'remove');
    assert.equal((await read(member.session)).status,403);
    assert.equal((await login(member.key)).status,403);
    assert.equal((await change(user,'grant',{...rights,end:iso()})).invite,undefined);
    assert.equal((await login(member.key)).status,200);
    await change(user,'grant',{project:item.id});

    const inProgress=await start({next});
    await change(user,'suspend');
    for(const session of [member.session,secondSession])assert.equal((await read(session)).status,401);
    assert.equal((await answer(inProgress,member.key)).status,403);
    assert.equal((await login(member.key)).status,403);
    await checkPeer();
    // The second grant lapses while the account is paused.
    await db.query("UPDATE grants SET last_day='2001-01-01' WHERE project=$1",[item.id]);
    await change(user,'resume');
    for(const session of [member.session,secondSession])assert.equal((await read(session)).status,401);
    const resumed=await login(member.key);
    assert.equal(resumed.body.url,next);
    const active=sessionOf(resumed);
    assert.deepEqual((await read(active)).body.rows,before);
    await change(user,'grant',{project:item.id});
    assert.equal((await read(active)).body.rows.length,2);

    const waiting=await start({next});
    await change(user,'revoke');
    assert.equal((await read(active)).status,401);
    assert.equal((await answer(waiting,member.key)).status,403);
    assert.equal((await login(member.key)).status,403);
    await change(user,'resume',{},400);
    await checkPeer();
    const retired=await one(db,"SELECT id FROM accounts WHERE person=$1 AND state='revoked'",[user.id]);
    for(const table of ['portal_passkeys','invitations','grants']){
      assert.equal(await one(db,'SELECT 1 FROM '+table+' WHERE account=$1',[retired.id]),undefined);
    }

    const cancelled=await change(user,'grant',{end:iso()});
    await change(user,'cancel');
    assert.equal((await start(cancelled)).status,403);
    const first=await change(user,'grant',{end:iso()});
    const partial=await enroll(first);
    const fresh=await change(user,'resend');
    assert.equal((await answer(partial.check,partial.key)).status,403);
    for(const link of [original,first,{...fresh,code:first.code}])assert.equal((await start(link)).status,403);
    const recovered=await enter(fresh);
    assert.equal((await start(fresh)).status,403);
    assert.equal((await login(member.key)).status,403);
    assert.equal((await read(active)).status,401);
    const again=await login(recovered.key);
    assert.equal(again.body.url,next);
    const {rows}=(await read(sessionOf(again))).body;
    assert.deepEqual(rows.map(r=>r.id),[p.id]);
    assert.equal(rows[0].view.quotes,undefined);
    assert.equal(rows[0].view.invoices,undefined);
    assert.equal((await read(recovered.session,'/'+kind+'/'+item.id)).status,403);
    assert.equal((await read(recovered.session,'/'+peer.kind)).status,403);
    await checkPeer();
    const history=(await signed('/admin/security/activity?filter=changes')).body.items.map(x=>x.title);
    for(const label of ['Project access removed','Portal access suspended','Portal access resumed',
      'Portal access revoked','Invitation cancelled','Portal invitation created','Invitation renewed']){
      assert.ok(history.includes(label),label);
    }
  });
}

test('staging changes project access independently and expires invitations during enrollment',async t=>{
  const {visit,signed,change,start,answer,enroll,enter}=await passkeyFixture(t);
  const pending=await change(vendor);
  const v=await enroll(pending);
  await change(vendor,'cancel');
  assert.equal((await answer(v.check,v.key)).status,403);
  const {item}=saveProject(draft.projects,draft.contacts,
    {name:'Guest suite',code:'PRJ-0999',site:'Toronto',clientId:client.id});
  assert.equal((await signed('/draft',{...draft,revision:(await signed('/draft')).body.revision})).status,200);
  const original=await change(client);
  const setup=await enroll(original);
  await db.query("UPDATE accounts SET until_day='2001-01-01' WHERE state='pending'");
  assert.equal((await answer(setup.check,setup.key)).status,403);
  assert.equal((await start(original)).status,403);
  const c=await enter(await change(client,'resend'));
  const see=()=>visit('/api/client',undefined,c.session);
  assert.deepEqual((await see()).body.rows.map(r=>r.id),[p.id]);
  assert.equal((await change(client,'grant',{project:item.id})).invite,undefined);
  assert.equal((await see()).body.rows.length,2);
  await change(client,'remove');
  assert.deepEqual((await see()).body.rows.map(r=>r.id),[item.id]);
  assert.equal((await visit('/api/client/'+p.id,undefined,c.session)).status,403);
  await db.query("UPDATE grants SET last_day='2001-01-01'");
  assert.equal((await see()).status,403);
  assert.equal((await answer(await start({next:'/client'}),c.key)).status,403);
  const saved=(await signed('/draft')).body;
  saved.contacts.find(person=>person.id===client.id).email='changed@example.com';
  assert.equal((await signed('/draft',saved)).status,200);
  assert.equal((await see()).status,401);
  assert.equal(await one(db,'SELECT account FROM portal_passkeys'),undefined);
});

test('staging requires a fresh owner session and rechecks access before finishing a portal sign-in',async t=>{
  const {visit,session,signed,change,start,answer,enter}=await passkeyFixture(t);
  const {revision}=(await signed('/draft')).body;
  const grant={id:client.id,revision,action:'grant',values:{project:p.id}};
  const fresh=seconds=>db.query(`UPDATE sessions SET principal=jsonb_set(principal,'{authTime}',to_jsonb($1::int))
    WHERE digest=$2`,[now()-seconds,hash(session.split('=')[1])]);
  await fresh(601);
  assert.equal((await signed('/admin/access',grant)).status,428);
  assert.equal(await one(db,'SELECT account FROM invitations'),undefined);
  await fresh(0);
  const member=await enter(await change(client));
  assert.equal((await visit('/admin/access',grant,member.session.replace('-portal=','-owner='))).status,401);
  const challenge=await start({next:'/client'});
  await change(client,'revoke');
  assert.equal((await answer(challenge,member.key)).status,403);
  assert.equal((await visit('/api/client',undefined,member.session)).status,401);
  const replacement=await enter(await change(client));
  assert.equal((await answer(await start({next:'/client'}),member.key)).status,403);
  assert.equal((await visit('/api/client',undefined,replacement.session)).status,200);
  const waiting=await start({next:'/client'});
  await db.query("UPDATE logins SET expires=0 WHERE flow->>'audience'='portal'");
  assert.equal((await answer(waiting,replacement.key)).status,403);
});

function mockDrive(){
  const files=new Map(),writes=[];
  let serial=0;
  const provider={files,writes,async request(path,init={},upload=false){
    const url=new URL(path,'https://example.com/');
    if(url.pathname==='/files/generateIds')return {ids:Array.from({length:+url.searchParams.get('count')},()=> 'synthetic-id-'+ ++serial)};
    const id=url.pathname.split('/')[2];
    if(!init.method&&url.searchParams.has('q')){
      const key=/value='([a-f0-9]{64})'/.exec(url.searchParams.get('q'))[1];
      return {files:[...files.values()].filter(f=>f.appProperties.tn===key)};
    }
    if(url.pathname.endsWith('/export')){
      const file=files.get(id);
      if(provider.editDuringExport)files.set(id,{...file,version:String(Number(file.version)+1)});
      return file.content;
    }
    if(!init.method)return files.get(id);
    let info,content;
    if(upload){
      assert.equal(url.searchParams.get('uploadType'),'multipart');
      const boundary=init.headers['Content-Type'].split('boundary=')[1];
      const parts=init.body.toString('latin1').split('--'+boundary);
      info=JSON.parse(parts[1].split('\r\n\r\n')[1]);
      content=parts[2].slice(parts[2].indexOf('\r\n\r\n')+4,-2);
    }else info=JSON.parse(init.body);
    if(Buffer.isBuffer(init.body)){
      assert.ok(content.startsWith('PK'));
      content='';
    }
    if(info.mimeType==='application/vnd.google-apps.spreadsheet'){

      info.id='synthetic-sheet-'+ ++serial;
      info.version='1';
    }
    if(url.searchParams.has('addParents'))info.parents=[url.searchParams.get('addParents')];
    if(info.shortcutDetails){
      assert.equal(info.id,undefined);
      info.id='synthetic-shortcut-'+ ++serial;
      info.shortcutDetails.targetMimeType=files.get(info.shortcutDetails.targetId).mimeType;
    }
    if(init.method==='POST'&&files.has(info.id))throw Object.assign(Error('Already created'),{status:409});
    const file={shared:false,trashed:false,ownedByMe:true,parents:['MyDrive'],capabilities:{canAddChildren:true},
      ...files.get(id),...info,...(content?{content,sha256Checksum:hash(content)}:{})};
    writes.push(file.name);
    files.set(file.id,file);
    if(provider.converting&&info.version==='1')return {...file,version:'0'};
    if(provider.dropShortcut&&file.shortcutDetails){provider.dropShortcut=false;throw Error('Dropped shortcut response')}
    if(provider.drop&&content){provider.drop=false;throw Error('Dropped upload response')}
    return file;
  }};
  return provider;
}

test('four revisions publish atomically and only the chosen snapshot can be invoiced',async()=>{
  const c=await enroll(client,{quotes:true,decide:true,invoices:true});
  const keys=['Base','Extended','Premium','Signature'];
  p.option='Base';
  p.summaryOnly=true;
  p.optionTitles={Premium:'Quarter-sawn oak'};
  p.lines=keys.map((scope,i)=>({...p.lines[0],id:'item-'+i,scope,qty:1,dimensions:[],fixed:String(500+i*75),quote:true}));
  await call('/draft',draft);
  await reload();
  const publish=()=>{
    const [reviewed,...alternatives]=keys.map(option=>proposal({...p,option}));
    return {revision:draft.revision,project:p.id,reviewed,alternatives,revisionNote:'Internal margin review'};
  };
  const bad=publish();
  bad.alternatives[0].total+=1;
  await call('/admin/quotes',bad,owner,409);
  await reload();
  assert.equal(p.quotes.length,0);
  await call('/admin/quotes',publish());
  await reload();
  const original=p.quotes.find(q=>q.option==='Premium');
  assert.equal(original.ref.endsWith('Q3-R01'),true);
  p.lines[2].fixed='777.77';
  await call('/draft',draft);
  await reload();
  await call('/admin/quotes',publish());
  await reload();
  assert.equal(p.quotes.filter(q=>q.status==='Pending').length,4);
  assert.equal(p.quotes.filter(q=>q.status==='Superseded').length,4);
  const view=(await call('/api/client/'+p.id,undefined,c)).body;
  const json=JSON.stringify(view);
  assert.doesNotMatch(json,/Internal margin|claims|rates|markup|revisionNote/);
  assert.match(json,/Quarter-sawn oak/);
  const accept=q=>({project:p.id,ref:q.ref,total:q.total,decision:'Accepted'});
  await call('/api/decision',accept(original),c,409);
  const chosen=p.quotes.find(q=>q.ref.endsWith('Q3-R02'));
  await call('/api/decision',accept(chosen),c);
  await call('/api/decision',accept(p.quotes.find(q=>q.ref.endsWith('Q4-R02'))),c,409);
  await reload();
  const b=billing(p);
  assert.equal(b.quote.ref,chosen.ref);
  assert.equal(b.contract,77777);
  assert.equal(b.items[0].id,'item-2');
  assert.equal(b.quote.tax,10111);
  assert.equal(p.quotes.filter(q=>q.status==='Pending').length,0);
});

test('practice filing recognizes saved Hub moves before verifying the cleanup snapshot and rejects changed costs',async()=>{
  const {captureRowMove}=await import('./drive-rehearsal.mjs');
  const {moveLine,keepPriceOrder}=await import('../model.mjs');
  const principal={audience:'owner',issuer:'local',subject:'test',authTime:now()};
  const state=()=>db.transaction(tx=>loadWorkspace(tx,false));
  const before=await state();
  await db.exec("INSERT INTO owner_passkey(id,subject,credential_id,public_key,user_handle,counter) VALUES(1,'test','id','key','handle',0); INSERT INTO drive_grant(id,version,sealed) VALUES(1,'test','test')");
  await db.transaction(async tx=>changeTrial(tx,principal,{...await trialStatus(tx),source:p.id,revision:before.revision,action:'startMaster'}));
  const id=(await stagingJob(db)).project,workspace=await state();
  const demo=workspace.projects.find(j=>j.id===id),line=demo.lines[1],cat=(line.cat+2)%categories.length;
  demo.lines=keepPriceOrder(demo.lines,moveLine(demo.lines,line.id,{cat}));
  demo.activity.unshift({label:'Moved '+line.name+' to '+categories[cat],date:iso()});
  await db.transaction(tx=>ownerChange(tx,principal,'draft',workspace,true));
  await db.transaction(async tx=>{
    const data=await loadWorkspace(tx,false),trial=await stagingJob(tx);
    assert.throws(()=>checkedProject(data,trial),{status:409});
    await captureRowMove(tx,data,id,trial);
    assert.equal(checkedProject(data,trial).lines.find(l=>l.id===line.id).cat,cat);
    const saved=await stagingJob(tx);
    checkedProject(data,saved).lines[0].rates[0]=123456;
    await captureRowMove(tx,data,id,saved);
    assert.throws(()=>checkedProject(data,saved),{status:409});
  });
});

test('attached practice walkthrough preserves the client and original job, separates approval, billing and access',async()=>{
  const principal={audience:'owner',issuer:'local',subject:'test',authTime:now()};
  const state=()=>db.transaction(tx=>loadWorkspace(tx,false));
  const before=await state();
  await db.exec("INSERT INTO owner_passkey(id,subject,credential_id,public_key,user_handle,counter) VALUES(1,'test','id','key','handle',0); INSERT INTO drive_grant(id,version,sealed) VALUES(1,'test','test')");
  const command=(action,args={})=>db.transaction(async tx=>changeTrial(tx,principal,{...await trialStatus(tx),...args,action}));
  await command('startMaster',{source:p.id,revision:before.revision});
  const trial=await stagingJob(db);
  const get=async()=>checkedProject(await state(),await stagingJob(db));
  const demo=await get();
  assert.equal(demo.clientId,client.id);
  assert.equal(demo.quotes.length,4);
  assert.equal(demo.lines.length,13);
  assert.equal(demo.tasks.length,8);
  assert.equal(demo.vendors.length,2);
  const selected=demo.quotes.find(q=>q.option==='Premium');
  await command('practiceChoice',{ref:selected.ref,total:selected.total});
  const workspace=await state();
  const current=workspace.projects.find(j=>j.id===trial.project);
  assert.deepEqual(workspace.contacts[0],before.contacts[0]);
  assert.equal(current.quotes.find(q=>q.ref===selected.ref).status,'Accepted');
  const filed=filingPlan(workspace).get(itemKey('client',client.id,demo.id,'quote',selected.ref));
  assert.match(filed.content,/3 · Oak & quartz  ·  Accepted/);
  assert.doesNotMatch(filed.content,/Premium|markup|estimated profit/i);
  const liveFormat=filingPlan(workspace,true).get(productionItemKey('client',client.id,demo.id,'quote',selected.ref));
  assert.match(liveFormat.content,/Premium  ·  Accepted/);
  assert.equal((await one(db,"SELECT count(*)::int n FROM accounts WHERE state<>'revoked'")).n,0);
  const account=billing(current);
  const fields={...initialDraft(current,account),label:'Practice · Site prep'};
  current.invoiceDrafts={[account.quote.option]:fields};
  assert.ok(saveInvoice(current,invoiceDraft(account,fields).bill));
  assert.ok(recordPayment(current.invoices[0],{id:'testpay',amount:1300,date:iso()}));
  await db.transaction(async tx=>{
    await ownerChange(tx,principal,'draft',workspace,true);
    await capturePracticeBilling(tx);
  });
  assert.equal((await get()).invoices[0].status,'Part paid');
  const other=(await state()).projects.find(j=>j.id===p.id);
  assert.deepEqual(other,before.projects.find(j=>j.id===p.id));
  const grant=async(action,values={})=>db.transaction(async tx=>ownerChange(tx,principal,'access',
    {id:client.id,action,values:{project:demo.id,...values},revision:(await loadWorkspace(tx,true)).revision}));
  const invite=await grant('grant',{quotes:true,invoices:true});
  assert.ok(invite.invite);
  await get();
  await assert.rejects(command('finish'),{status:409});
  await grant('cancel');
  for(const key of [itemKey('client',client.id),itemKey('project-list','client',client.id)])
    await db.query('INSERT INTO drive_items(item_key,file_id,fingerprint) VALUES($1,$2,$3)',[key,'sample-'+key,'prior']);
  await command('finish');
  assert.equal((await db.query('SELECT * FROM drive_items')).rows.length,2);
  assert.deepEqual((await state()).projects,before.projects);
  assert.equal((await state()).contacts.length,before.contacts.length);
  assert.equal((await db.query('SELECT * FROM quotes')).rows.length,0);
  assert.equal((await db.query('SELECT * FROM drive_masters')).rows.length,0);
});

test('automatic staging Masters enroll only newly saved Hub projects, once, without granting access',async()=>{
  const principal={audience:'owner',issuer:'local',subject:'test'};
  const save=()=>db.transaction(tx=>ownerChange(tx,principal,'draft',draft,true));
  const make=code=>saveProject(draft.projects,draft.contacts,{name:'Garden '+code,site:'Toronto',clientId:client.id,code}).item;
  assert.ok(make('PRJ-0981'));
  await call('/draft',draft);
  await reload();
  assert.deepEqual(await masters(db),[]);
  const first=make('PRJ-0982'),second=make('PRJ-0983');
  await save();
  await assert.rejects(save(),{status:409});
  await reload();
  draft.projects.find(j=>j.id===first.id).site='New address';
  await save();
  const enrolled=await masters(db);
  assert.deepEqual(enrolled.map(j=>j.project).sort(),[first.id,second.id].sort());
  assert.ok(enrolled.every(j=>j.edition===0&&!j.file_id));
  const remote=mockDrive();
  const targets=Object.fromEntries(roots.map(({role})=>[role,hash(role+'-parent')]));
  const sync=async()=>syncFiles(db,{...await loadWorkspace(db,false),masters:await masters(db)},remote.request,false,targets);
  await sync();
  for(const root of roots)[...remote.files.values()].find(f=>f.appProperties.tn===root.key).parents=[root.role+'-parent'];
  await sync();
  const jobs=await masters(db);
  assert.ok(jobs.every(j=>j.edition===1&&j.file_id&&!j.problem));
  assert.notEqual(jobs[0].file_id,jobs[1].file_id);
  for(const j of jobs){
    const file=remote.files.get(j.file_id);
    const shortcut=[...remote.files.values()].find(f=>f.appProperties.tn===itemKey('job',j.project,'sheet-'+client.id));
    assert.equal(shortcut.shortcutDetails.targetId,file.parents[0]);
  }
  for(const table of ['grants','accounts','invitations'])assert.equal((await db.query('SELECT * FROM '+table)).rows.length,0);
});

function reviewExport(layout,values={}){
  return layout.rows.map((r,i)=>r.map((c,j)=>values[layout.keys[i+':'+j]]??c).join('\t')).join('\n');
}

test('template inputs are addressed by the saved edition, including measured lines, costs, sourcing and dates',()=>{
  const p={...blankProject(),name:'Review',clientId:'sample',client:'Practice',code:'TEST',
    tasks:[{id:'first',name:'Prepare wall',status:'Planned',start:'2027-01-01',end:'2027-01-02'}],
    lines:[{...blankLine(0),name:'Paint',scope:'Both',rates:[1.95,2,0,0,0],dimensions:[10,2],pack:12,taskId:'first'}]};
  const data={projects:[p],contacts:[],entries:[]};
  const {tabs,schema}=workbookTabs({p,entries:[]},2,{get:()=>({file_id:'local-example'})});
  const inputs=tabs.flatMap(t=>t.data.flat()).filter(c=>c?.key);
  assert.deepEqual(inputs.map(c=>c.key).sort(),Object.keys(schema.locations).sort());
  const preview=structuredClone(schema.rows);
  preview[schema.preview[0]][7]='$42.23';
  assert.deepEqual(readInputs(preview.map(r=>r.join('\t')).join('\n'),schema),{});
  assert.ok(!schema.locations['line.0.0']);
  assert.equal(schema.locations['dim.0.0'],'Takeoff, Rates & Costing!R6');
  assert.equal(schema.locations['actual.0.0'],'Actual Costs!C4');
  assert.equal(schema.locations['task.0.start'],'Project Schedule!B4');
  assert.deepEqual(readInputs(reviewExport(schema),schema),{});
  const run=values=>propose(data,p.id,readInputs(reviewExport(schema,values),schema)).p;
  const changed=run({'dim.0.1':'2.55','actual.0.0':'125.12','order.0.order':'Ordered','order.0.lead':'2',
    'task.0.start':'2027-02-01','task.0.end':'2027-02-03','task.0.status':'In progress','receipt.0':'EXAMPLE'});
  assert.equal(changed.lines[0].qty,25.5);
  assert.equal(changed.lines[0].order,'Ordered');
  assert.equal(changed.lines[0].lead,2);
  assert.equal(changed.lines[0].receipt,'EXAMPLE');
  assert.equal(totals(changed).actual,12512);
  assert.equal(changed.tasks[0].status,'In progress');
  assert.equal(run({'display.0':'Item only'}).lines[0].detail,'Hide price');
  assert.equal(run({'display.0':'Excluded'}).lines[0].quote,false);
  assert.equal(p.tasks[0].status,'Planned');
  assert.equal(p.lines[0].actual[0],'');
  for(const bad of [{'task.0.end':'2026-03-01'},{'order.0.order':'Paid'},{'line.0.4':'=2*3'},
    {'activity.0.name':'Missing start'},{'item.0.0':'1'},{'item.0.name':'Missing rate','item.0.0':'2'},
    {'display.0':'invalid'},{'item.0.name':'Unknown','item.0.0':'1','item.0.3':'10','item.0.category':'Invalid'},
    {'line.0.4':''},{'dim.0.0':'Clear','dim.0.1':'Clear'},{'line.0.4':'#REF!'}])
    assert.throws(()=>run(bad),{status:412});
  assert.throws(()=>readInputs(reviewExport(schema).replace('01  ·  Paint','Changed'),schema),{status:412});
  const old={rows:[['Estimate','Markup','','Before tax']],keys:{0:'markup'}};
  assert.deepEqual(readInputs('Estimate\tMarkup\t18\tBefore tax',old),{markup:'18'});
});

test('Takeoff follows native row drops, category choices, edited rates and client visibility by identity',()=>{
  const line=(cat,scope='Both')=>({...blankLine(cat),name:'Same label',scope,rates:[10,0,0,0,0]});
  const p={...blankProject(),clientId:'c',name:'Practice',client:'Test',code:'ST',
    lines:[line(0),line(0),line(2),line(2,'Premium')],optionPrices:{Base:100}};
  const data={projects:[p],entries:[]},book=()=>workbookTabs({p,entries:[]},1,{get:()=>({file_id:'example'})});
  const {tabs,schema}=book(),take=tabs[2],pos=schema.movement.positions;
  const run=changes=>propose(data,p.id,readInputs(reviewExport(schema,changes),schema));
  const [a,b,c,d]=p.lines;
  const row=take.data[pos['row.0']-1];
  assert.ok(row[1].choiceRange);
  assert.deepEqual(row[2].choices,['Show item and price','Show item only','Show category only','Exclude item']);
  assert.deepEqual(take.data[pos['slot.0']-1][2].choices,row[2].choices);
  assert.equal(schema.movement.headings.length,categories.length);
  assert.equal(run({'category.0':categories[2]}).p.lines.at(-1).id,a.id);
  const drag={'row.0':'9','row.1':'6','row.2':'8','category.0':categories[2]};
  const moved=run(drag).p;
  assert.deepEqual(moved.lines.map(l=>l.id),[b,c,a,d].map(l=>l.id));
  const prices=job=>quoteOptions.map(option=>totals({...job,option}).lines.map(l=>[l.id,l.sell]).sort());
  assert.deepEqual(prices(moved),prices(p));
  const edited=run({...drag,'line.0.4':'22.3333','actual.0.1':'17.3','display.0':'Exclude item',
    'order.0.supplier':'My supplier','display.2':'Show category only'}).p;
  const changed=edited.lines.find(l=>l.id===a.id);
  assert.deepEqual([changed.cat,changed.rates[0],changed.actual[1],changed.supplier,changed.quote],[2,22.3333,17.3,'My supplier',false]);
  assert.equal(edited.lines[1].detail,'Hide line');
  assert.equal(p.lines[0].rates[0],10);
  const reordered=run({'row.0':'7','row.1':'6'});
  assert.deepEqual(reordered.p.lines.map(l=>l.id),[b,a,c,d].map(l=>l.id));
  assert.match(reordered.summary.join(' '),/Reorder/);
  const add=run({'item.0.name':'Wall','item.0.category':categories[13],'item.0.display':'Show item only',
    'item.0.0':'2','item.0.4':'12'}).p.lines.at(-1);
  assert.deepEqual([add.cat,add.detail,add.quote],[13,'Hide price',true]);
  for(const bad of [{'row.0':'7'},{'row.1':'6.5'},{'row.0':'3'},{'slot.2':'901'},{'category.0':'Missing'}])
    assert.throws(()=>run(bad),{status:412});
  assert.deepEqual(readInputs(reviewExport(schema,{'slot.0':String(pos['slot.1']),'slot.1':String(pos['slot.0'])}),schema),{});
  p.summaryOnly=true;
  assert.ok(!book().tabs[2].data[pos['row.0']-1][2].choices.includes('Show item and price'));
  assert.throws(()=>run({'display.0':'Show item and price'}),{status:412});
});

test('a blank project accepts items and tasks in the template before the first Hub estimate',()=>{
  const p={...blankProject(),name:'New project',code:'TEST',clientId:'sample',client:'Example'};
  const {schema}=workbookTabs({p,entries:[]},1,{get:()=>({file_id:'folder'})});
  const edits=readInputs(reviewExport(schema,{
    'item.0.name':'Wall','item.0.0':'2','item.0.4':'125','item.0.scope':'2','item.0.category':'Framing',
    'item.3.name':'Access','item.3.0':'1','item.3.3':'275.50',
    'activity.2.name':'Measure','activity.2.start':'2027-01-20'
  }),schema);
  const run=()=>propose({projects:[p]},p.id,edits);
  const {p:changed,summary}=run();
  assert.deepEqual(summary,run().summary);
  assert.equal(changed.lines.length,2);
  const [line,access]=changed.lines;
  assert.deepEqual([line.qty,line.rates[0],line.scope,line.cat],[2,125,'Extended',2]);
  assert.deepEqual([access.scope,access.fixed,access.unit],['Both',275.50,'LS']);
  assert.equal(changed.tasks[0].status,'Planned');
  assert.equal(changed.tasks[0].end,'2027-01-20');
  assert.equal(p.lines.length,0);
});

for(const production of [false,true])test((production?'production ':'staging ')+'live row sync keeps one file, applies only verified moves and refuses conflicts',async()=>{
  const {linkRows,acceptPositions}=await import('./takeoff-sync.mjs');
  const {persist}=await import('./database.mjs');
  const key=production?productionItemKey:itemKey;
  const remote=mockDrive(),saved={get:k=>({file_id:k})};
  const state=()=>db.transaction(tx=>loadWorkspace(tx,false));
  const master=()=>db.transaction(masters).then(a=>a[0]);
  const first=await state(),job=first.projects[0],id=job.id;
  const [a,b]=job.lines;
  assert.deepEqual([a.cat,b.cat],[16,12]);
  const source=masterData(first,id);
  const {schema,tabs}=workbookTabs(source,1,saved,{production,projectChat:production});
  if(production){
    assert.match(JSON.stringify(tabs),/https:\/\/portal\.terranode\.ca/);
    assert.doesNotMatch(JSON.stringify(tabs),/onrender\.com|STAGING/);
  }
  schema.instantMoves=!production;
  schema.sync=linkRows(source,31);
  schema.sync.nativeMoves=production;
  remote.request.production=production;
  const file={id:'synthetic-sheet-01',mimeType:'application/vnd.google-apps.spreadsheet',version:'2',
    shared:false,ownedByMe:true,trashed:false,parents:[key('job',id,'master')],
    appProperties:{tn:key('master-workbook',id,1,source.sourceHash)}};
  remote.files.set(file.id,file);
  await db.query('INSERT INTO drive_masters(project,edition,file_id,source_hash,layout) VALUES($1,1,$2,$3,$4)',
    [id,file.id,source.sourceHash,JSON.stringify(schema)]);
  await db.exec("UPDATE drive_sync SET worker='sync',lease_until=now()+interval '10 minutes'");
  const {first:start,last}=schema.movement;
  const tab=tabs[2],grid=tab.data.slice(start-1,last).map((r,i)=>({n:i+start,label:r[0].value,choice:r[1].value}));
  const writes=[];
  let price='';
  const freeze=()=>{
    const delta={};
    let cat;
    for(const [i,row] of grid.entries()){
      const heading=schema.movement.headings.find(h=>h.row===row.n);
      if(heading){cat=heading.cat;continue}
      const key=Object.keys(schema.movement.positions).find(k=>schema.movement.positions[k]===row.n);
      if(i+start!==row.n)delta[key]=String(i+start);
      if(key.startsWith('row.')&&job.lines[+key.slice(4)].cat!==cat)delta['category.'+key.slice(4)]=categories[cat];
      if(production&&key.startsWith('row.')&&row.choice&&row.choice!=='Use heading')delta['category.'+key.slice(4)]=row.choice;
    }
    if(price)delta['line.0.4']=price;
    file.content=reviewExport(schema,delta);
    file.version=String(+file.version+1);
  };
  remote.request.worker='sync';
  remote.request.sheets=async (book,suffix,requests)=>{
    assert.equal(book,file.id);
    if(!requests)return {sheets:[{properties:{title:tab.sheet,sheetId:31},
      data:[{rowData:grid.map(row=>({values:[{formattedValue:row.label},{formattedValue:row.choice}]}))}]}]};
    assert.equal(suffix,':batchUpdate');
    for(const {moveDimension,findReplace} of requests){
      if(findReplace){
        const {range,find,replacement,matchCase,matchEntireCell}=findReplace;
        assert.ok(production&&matchCase&&matchEntireCell);
        assert.deepEqual(range,{sheetId:31,startRowIndex:7,endRowIndex:8,startColumnIndex:1,endColumnIndex:2});
        const row=grid[range.startRowIndex-start+1];
        assert.equal(row.choice,find);
        assert.equal(replacement,'Use heading');
        row.choice=replacement;
        continue;
      }
      const {source,destinationIndex}=moveDimension;
      assert.equal(source.dimension,'ROWS');
      assert.equal(source.endIndex,source.startIndex+1);
      const [row]=grid.splice(source.startIndex-start+1,1);
      assert.match(row.label,/^[0-9]{2}  ·/);
      grid.splice(destinationIndex-start+1-(source.startIndex<destinationIndex?1:0),0,row);
    }
    writes.push(requests);
    freeze();
  };
  const run=async()=>syncMaster(db,remote.request,saved,await state(),await master(),production?false:{id:'template'});
  const reorder=async visible=>db.transaction(async tx=>{
    const prev=await loadWorkspace(tx,true),next=structuredClone(prev);
    next.projects[0]=acceptPositions(prev.projects[0],visible);
    await persist(tx,prev,next);
  });
  // Original is heading 12, b, heading 16, a. Move a under 12 after b.
  if(production)grid[3].choice=categories[12];
  else grid.splice(2,0,...grid.splice(3,1));
  price='777';
  freeze();
  remote.request.worker='wrong';
  await assert.rejects(run,{status:409});
  assert.equal((await state()).revision,first.revision);
  remote.request.worker='sync';
  await run();
  const moved=await state();
  assert.deepEqual(moved.projects[0].lines.map(l=>[l.id,l.cat]),[[b.id,12],[a.id,12]]);
  assert.equal(moved.projects[0].lines[1].rates[0],a.rates[0]);
  assert.equal(moved.revision,first.revision+1);
  await run();
  assert.deepEqual((await master()).pending.edits,{'line.1.4':price});
  price='';
  freeze();
  await run();
  assert.equal((await master()).pending,null);
  assert.equal((await state()).revision,moved.revision);
  // Reorder the matching category in the Hub. Re-running cannot loop.
  await reorder([[a.id,12],[b.id,12]]);
  await run();
  assert.deepEqual(grid.slice(1,3).map(r=>r.n),[8,6]);
  await run();
  assert.equal(writes.length,production?2:1);
  assert.equal((await master()).file_id,file.id);
  assert.equal((await master()).pending,null);
  grid.splice(1,0,...grid.splice(2,1));
  freeze();
  await reorder([[b.id,12],[a.id,16]]);
  await assert.rejects(run,{status:412});
  assert.equal(writes.length,production?2:1);
  assert.equal((await master()).edition,1);
  file.shared=true;
  await assert.rejects(run,{status:412});
});

test('a pending legacy edit or failed conversion keeps the existing Master Sheet in place',async()=>{
  const p={...blankProject(),code:'TEST',client:'Sample',name:'Example',clientId:'sample'};
  const data={projects:[p],entries:[]},saved={get:k=>({file_id:k})},remote=mockDrive();
  const source=masterData(data,p.id);
  const parent=itemKey('job',p.id,'master'),history=itemKey('job',p.id,'editions');
  const old={id:'original-file-id',mimeType:'application/vnd.google-apps.spreadsheet',version:'4',
    shared:false,ownedByMe:true,trashed:false,parents:[parent],content:'Estimate\tMarkup\t17\tPercent',
    appProperties:{tn:itemKey('master-workbook',p.id,8,source.sourceHash)}};
  remote.files.set(old.id,old);
  const legacy={file_id:old.id,project:p.id,source_hash:source.sourceHash,edition:8,
    layout:{rows:[['Estimate','Markup','','Percent']],keys:{0:'markup'}}};
  const writes=[],db={transaction:fn=>fn({query:async(sql,args)=>{writes.push(args);return {rows:[{}]}}})};
  const sync=()=>syncMaster(db,remote.request,saved,data,legacy);
  await sync();
  assert.equal(JSON.parse(writes[0][0]).edits.markup,'17');
  assert.equal(remote.files.size,1);
  old.content='Estimate\tMarkup\t\tPercent';
  const request=remote.request;
  remote.request=async(...args)=>{
    const r=await request(...args);
    if(args[1]?.method==='POST')r.content='Invalid sheet';
    return r;
  };
  await assert.rejects(sync(),{status:412});
  assert.equal(remote.files.get(old.id).parents[0],parent);
  const fresh=[...remote.files.values()].find(f=>f.id!==old.id);
  fresh.content=reviewExport(workbookTabs(source,9,saved).schema);
  await sync();
  assert.equal(remote.files.get(old.id).parents[0],history);
  assert.equal(remote.files.size,2);
  assert.equal(writes.at(-1)[2],fresh.id);
  assert.equal(writes.at(-1)[0],9);
});

test('master Sheet reviews recheck the current edition, register the selected quote, invoice, receipts and intake, then clean up',async()=>{
  const remote=mockDrive(),principal={audience:'owner',issuer:'local',subject:'test',authTime:now()};
  const targets={client:hash('client-parent'),vendor:hash('vendor-parent'),project:hash('project-parent')};
  const state=()=>db.transaction(async tx=>({...await loadWorkspace(tx,false),trial:await stagingJob(tx),masters:await masters(tx)}));
  const sync=async()=>{
    const data=await state(),[m]=data.masters;
    if(m.file_id)remote.files.get(m.file_id).content??=m.layout.rows.map(row=>row.join('\t')).join('\n');
    return syncFiles(db,data,remote.request,false,targets);
  };
  const command=(action,input={})=>db.transaction(tx=>changeTrial(tx,principal,{...input,action}));
  const status=()=>db.transaction(trialStatus);
  const baseline=await state();
  await db.exec("INSERT INTO owner_passkey(id,subject,credential_id,public_key,user_handle,counter) VALUES(1,'test','id','key','handle',0); INSERT INTO drive_grant(id,version,sealed) VALUES(1,'test','test')");
  await command('startMaster');
  await sync();
  for(const root of roots)get(root.key).parents=[root.role+'-parent'];
  function get(key){return [...remote.files.values()].find(f=>f.appProperties.tn===key)}
  await sync();
  const id=(await status()).project;
  const layout=key=>get(itemKey('layout',key));
  const project=()=>get(itemKey('project',id));
  const job=key=>get(itemKey('job',id,key));
  const root=get(itemKey('project')).id,original=project().id,book=job('master').id;
  const {sections}=await status();
  assert.deepEqual(sections.map(s=>s.label),['Active Projects','Completed Projects','Templates']);
  for(const s of sections)assert.deepEqual(remote.files.get(s.folder).parents,[root]);
  assert.deepEqual(project().parents,[layout('active').id]);
  assert.deepEqual(job('master').parents,[original]);
  const {contacts:people,projects:[sample]}=(await state()).trial.sample;
  const literal='=HYPERLINK("https://example.invalid/","Untrusted name")';
  const {tabs}=workbookTabs({p:{...sample,name:literal},entries:[]},1,
    {get:key=>get(key)&&{file_id:get(key).id}});
  const cells=Object.fromEntries(tabs.find(t=>t.sheet==='Project Settings').data.map(([k,v])=>[k.value,v]));
  assert.equal(cells.Project.value,literal);
  assert.equal(cells.Project.formula,undefined);
  assert.ok(cells['Open in Operating Hub'].formula.includes('/admin?open=project.'+id+'"'));
  assert.ok(cells['Project files'].formula.includes('/drive/folders/'+original+'"'));
  for(const person of people){
    const client=person.kind==='client';
    assert.ok(cells[client?'Client profile':person.name].formula.includes('?open='+person.kind+'.'+person.id+'"'));
    const folder=get(itemKey(person.kind,person.id)).id;
    assert.ok(cells[client?'Client files':person.name+' · files'].formula.includes('/drive/folders/'+folder+'"'));
  }
  assert.equal(tabs[0].sheet,'Overview');
  assert.equal(tabs.flatMap(t=>t.data.flat()).filter(c=>c?.formula?.startsWith('HYPERLINK(')).length,21);
  assert.ok(tabs[0].data.flat().some(c=>c?.formula?.includes('/admin/enquiries?project='+id+'"')));
  assert.ok(tabs.every(t=>t.showGridLines===false&&t.stickyRowsCount>=2));
  function checkLinks(){
    assert.equal(job('master').id,book);
    for(const person of people){
      const link=job('sheet-'+person.id);
      assert.deepEqual(link.parents,[get(itemKey('project-list',person.kind,person.id)).id]);
      assert.equal(link.shortcutDetails.targetId,book);
      assert.equal(job('profile-'+person.id).shortcutDetails.targetId,get(itemKey(person.kind,person.id)).id);
    }
  }
  checkLinks();
  // Migrate in place from the previous nested layout, preserving folder IDs.
  for(const [f,parent] of [[layout('archive'),layout('work').id],[layout('active'),layout('work').id],
    [layout('templates'),layout('brand').id],[project(),root],[job('index'),layout('active').id]]){
    f.parents=[parent];
    await db.query('UPDATE drive_items SET fingerprint=$1 WHERE item_key=$2',[hash('legacy'),f.appProperties.tn]);
  }
  await sync();
  for(const s of sections)assert.deepEqual(remote.files.get(s.folder).parents,[root]);
  assert.equal(project().id,original);
  assert.deepEqual(project().parents,[layout('active').id]);
  assert.deepEqual(job('index').parents,[layout('work').id]);
  const writeCount=remote.writes.length;
  await sync();
  assert.equal(remote.writes.length,writeCount);
  project().parents=[root];
  await assert.rejects(sync(),{status:412});
  project().parents=[layout('active').id];
  await command('practiceComplete',await status());
  project().shared=true;
  await assert.rejects(sync(),{status:412});
  project().shared=false;
  const countSheets=()=>[...remote.files.values()].filter(f=>f.mimeType.endsWith('.spreadsheet')).length;
  const originalRequest=remote.request;
  const duringUpload=async edit=>{
    const [m]=(await state()).masters;
    const previous=remote.files.get(m.file_id);
    remote.request=async(...args)=>{
      const result=await originalRequest(...args);
      if(args[1]?.method==='POST'&&result.mimeType?.endsWith('.spreadsheet')){
        previous.version=String(1+Number(previous.version));
        if(edit)previous.content=reviewExport(m.layout,{markup:'14'});
      }
      return result;
    };
    try{await sync()}finally{remote.request=originalRequest}
    return previous;
  };
  await duringUpload(false);
  assert.equal((await state()).masters[0].edition,2);
  assert.equal(countSheets(),2);
  assert.equal(project().id,original);
  assert.deepEqual(project().parents,[layout('archive').id]);
  checkLinks();
  await command('practiceReopen',await status());
  const edited=await duringUpload(true);
  const held=(await state()).masters[0];
  assert.match(held.problem,/Sheet had edits/);
  assert.equal(held.edition,2);
  assert.deepEqual(edited.parents,[book]);
  assert.equal(countSheets(),3);
  edited.content=held.layout.rows.map(row=>row.join('\t')).join('\n');
  edited.version=String(1+Number(edited.version));
  await sync();
  assert.equal((await state()).masters[0].edition,3);
  assert.equal(countSheets(),3);
  assert.equal(project().id,original);
  assert.deepEqual(project().parents,[layout('active').id]);
  checkLinks();
  const edit=async values=>{
    const {masters:[m]}=await state();
    const file=remote.files.get(m.file_id);
    file.version=String(1+Number(file.version));
    const keys=Object.values(m.layout.keys);
    for(const key in values)assert.ok(keys.includes(key),key);
    file.content=reviewExport(m.layout,values);
    await sync();
    const {projects,revision}=await db.transaction(masterStatus);
    const job=projects.find(p=>p.id===id);
    return {...job,revision,project:id};
  };
  const apply=async input=>db.transaction(async tx=>{
    await tx.query("UPDATE drive_sync SET worker='master'");
    const trial=await stagingJob(tx);
    await applyMaster(tx,principal,input,'master');
    await rememberSample(tx,trial);
    await tx.query("UPDATE drive_sync SET worker=NULL");
  });
  const roundtrip=async changes=>{
    const input=await edit(changes);
    assert.equal(input.problem,null);
    assert.ok(input.review);
    await apply(input);
    await assert.rejects(apply(input),{status:409});
    await sync();
    const data=await state();
    assert.equal(data.masters[0].edition,input.edition+1);
    return data.projects.find(j=>j.id===id);
  };
  const costed=await roundtrip({'price.2':'2100.25','line.0.4':'120.5125','line.0.1':'5','line.0.2':'2'});
  assert.equal(costed.lines[0].rates[0],120.5125);
  assert.equal(costed.lines[0].pack,2);
  assert.equal(costed.lines[0].waste,5);
  assert.equal(proposal({...costed,option:'Premium'}).sales,210025);
  assert.equal(costed.quotes.length,4);
  await roundtrip({'price.2':'AUTO','line.0.4':'100','line.0.1':'0','line.0.2':'1'});
  const past=await edit({markup:'20'});
  const stale=await edit({markup:'12'});
  assert.notEqual(past.review,stale.review);
  await assert.rejects(apply(past),{status:409});
  const first=await roundtrip({markup:'12','line.0.0':'3',publish:'ALL',note:'Internal only',form:'site',author:'Pilot',message:'Access checked'});
  assert.equal(first.quotes.length,8);
  assert.equal(first.markup,12);
  assert.equal(first.lines[0].qty,3);
  assert.ok((await state()).entries.some(r=>r.projectId===id&&r.status==='Logged'));
  const report=p=>{
    const {tabs}=workbookTabs({p,entries:[]},1,{get:()=>({file_id:'mock-folder'})});
    return title=>tabs.find(tab=>tab.sheet===title).data.map(row=>row.map(c=>c?.value??''));
  };
  const options=report(first)('Client Quote').filter(row=>row[0].endsWith('R02')).map(row=>row[1]);
  assert.deepEqual(options,['1 · Laminate','2 · Oak','3 · Quartz','4 · Stone & brass']);
  assert.deepEqual((await status()).choices.map(q=>q.option),options);
  const selected=first.quotes.find(q=>q.ref.endsWith('Q3-R02'));
  await command('practiceChoice',{...await status(),ref:selected.ref,total:selected.total});
  await sync();
  assert.equal(selected.total,259448);
  const invoice=await roundtrip({bill:'100.05',label:'First milestone',tax:'5'});
  const sheet=report({...invoice,terms:'Later draft',optionTitles:{...invoice.optionTitles,Premium:'Renamed'}});
  const settings=Object.fromEntries(sheet('Project Settings'));
  assert.equal(settings['Accepted option'],'3 · Quartz');
  assert.equal(settings['Working estimate'],'1 · Laminate');
  assert.equal(settings['HST rate'],'13%');
  assert.equal(settings.Terms,selected.terms);
  assert.equal(sheet('Quote Register').filter(r=>/-Q\d-R\d+$/.test(r[0])).length,8);
  assert.deepEqual(sheet('Client Quote').map(r=>r[0]).filter(v=>/-Q\d-R\d+$/.test(v)),[selected.ref]);
  assert.equal(invoice.invoices[0].quote,selected.ref);
  assert.equal(invoice.invoices[0].total,11306);
  const key='pay.'+invoice.invoices[0].ref;
  assert.match((await edit({[key]:'114'})).problem,/payment/);
  const partial=await roundtrip({[key]:'50'});
  assert.equal(billing(partial).outstanding,6306);
  const paid=await roundtrip({[key]:'63.06'});
  assert.equal(paid.invoices[0].status,'Paid');
  assert.equal(billing(paid).outstanding,0);
  const updated=await roundtrip({'item.0.name':'Extra','item.0.0':'2','item.0.4':'100','display.0':'Category only',
    'activity.0.name':'Final check','activity.0.start':'2027-01-20'});
  assert.equal(updated.lines.at(-1).name,'Extra');
  assert.equal(updated.lines[0].detail,'Hide line');
  assert.equal(updated.tasks.at(-1).name,'Final check');
  assert.deepEqual(updated.quotes,paid.quotes);
  assert.deepEqual(updated.invoices,paid.invoices);
  const extra=updated.lines.length-1;
  const regroup=await roundtrip({['category.'+extra]:categories[2],['display.'+extra]:'Show item only'});
  const moved=regroup.lines.find(l=>l.id===updated.lines[extra].id);
  assert.deepEqual([moved.cat,moved.detail,moved.qty],[2,'Hide price',2]);
  assert.deepEqual(regroup.quotes,paid.quotes);
  assert.deepEqual(regroup.invoices,paid.invoices);
  const contact='practice@example.invalid';
  for(const [form,status,values] of [
    ['contact','Logged',{}],['change','Review',{contact}],
    ['purchase','Review',{amount:'35.62',needed:shift(iso(),3).replaceAll('-',''),reason:'Access',company:'Test supplier'}],
    ['enquiry','Draft',{contact}],['vendor','Draft',{contact,trade:'Millwork',company:'Test vendor'}]
  ]){
    await roundtrip({form,author:'Practice',message:'Practice request',...values});
    const entry=(await state()).entries.find(r=>r.projectId===id&&r.type===form);
    assert.equal(entry?.status,status,form);
    assert.ok(!entry.fields.consent);
  }
  await command('finish',await status());
  const result=await state();
  for(const key of ['projects','entries','contacts','masters'])assert.deepEqual(result[key],baseline[key]);
  assert.ok(!result.trial);
  for(const table of ['accounts','grants','quotes'])assert.equal((await db.query('SELECT * FROM '+table)).rows.length,0);
});

test('Drive rehearsal checks proposals, preserves history and removes only its own job and three profiles',async()=>{
  const remote=mockDrive();
  remote.converting=true;
  const asOwner={issuer:'test',subject:'owner',audience:'owner'};
  const targets={client:hash('client-parent'),vendor:hash('vendor-parent'),project:hash('project-parent')};
  const state=()=>db.transaction(async tx=>({...await loadWorkspace(tx,false),trial:await stagingJob(tx)}));
  const get=(...args)=>[...remote.files.values()].find(f=>f.appProperties.tn===itemKey(...args));
  const sync=async()=>syncFiles(db,await state(),remote.request,false,targets);
  const command=(action,input={},worker)=>db.transaction(tx=>changeTrial(tx,asOwner,{...input,action},worker));
  const baseline=await state();
  await db.exec("INSERT INTO owner_passkey(id,subject,credential_id,public_key,user_handle,counter) VALUES(1,'test','id','key','handle',0); INSERT INTO drive_grant(id,version,sealed) VALUES(1,'test','test')");
  await assert.rejects(db.transaction(tx=>changeTrial(tx,{audience:'portal'},{action:'start'})),{status:403});
  await command('start');
  await assert.rejects(command('start'),{status:409});
  await sync();
  for(const key of Object.keys(targets))get(key).parents=[key+'-parent'];
  await sync();
  const job=(await state()).trial.project;
  const book=get('schedule',job,1);
  assert.match(book.content,/Proposed,\d{8}/);
  assert.equal((await db.transaction(trialStatus)).version,'1');
  const {trial,...workspace}=await state();
  const summaries=[...filingPlan(trial.sample).values()].filter(f=>f.content);
  assert.equal(summaries.length,3);
  const filed=summary=>[...remote.files.values()].some(f=>f.appProperties.tn===summary.key);
  assert.ok(!summaries.some(filed));
  // Simulate a retiring version of the worker finishing one last pass.
  await syncFiles(db,workspace,remote.request,false,targets);
  assert.ok(summaries.every(filed));
  const path=returnPath('project',job);
  assert.equal(ownerDestination('?next='+encodeURIComponent(path)),path);
  assert.equal(ownerDestination('?next='+encodeURIComponent(path+'#bad')),'/admin');
  const saved=book.content;
  book.content=saved.replace(/Proposed,\d+/, 'Proposed,20270230');
  await assert.rejects(sync(),{status:412});
  book.content=saved.replace(/Proposed,\d+/, 'Proposed,20280219');
  book.version='2';
  book.shared=true;
  await assert.rejects(sync(),{status:412});
  book.shared=false;
  remote.editDuringExport=true;
  await assert.rejects(sync(),{status:409});
  assert.equal((await db.transaction(trialStatus)).proposal,null);
  remote.editDuringExport=false;
  await sync();
  const pending=await db.transaction(trialStatus);
  assert.equal(pending.proposal,'2028-02-19');
  assert.notEqual(pending.visit,pending.proposal);
  await assert.rejects(command('finish',{...pending,project:p.id}),{status:409});
  await db.exec("UPDATE drive_sync SET worker='lease'");
  await assert.rejects(command('apply',{...pending,version:'1'},'lease'),{status:409});
  await command('apply',pending,'lease');
  await assert.rejects(command('apply',pending,'lease'),{status:409});
  await db.exec('UPDATE drive_sync SET worker=NULL');
  await sync();
  const done=await db.transaction(trialStatus);
  assert.equal(done.visit,'2028-02-19');
  assert.equal(done.proposal,null);
  assert.equal(done.edition,2);
  assert.match(get('schedule',job,2).content,/Site visit,20280219/);
  assert.equal(get('schedule',job,1).parents[0],get('job',job,'history').id);
  const count=remote.files.size;
  await sync();
  assert.equal(remote.files.size,count);
  await command('finish',done);
  const after=await state();
  assert.equal(after.trial,undefined);
  const leftovers=await db.transaction(tx=>one(tx,'SELECT file_id FROM drive_items WHERE item_key=ANY($1::text[])',[summaries.map(s=>s.key)]));
  assert.equal(leftovers,undefined);
  assert.deepEqual(after.projects,baseline.projects);
  assert.deepEqual(after.contacts,baseline.contacts);
  assert.ok((await db.transaction(trialStatus)).workspace);
  assert.ok(await db.transaction(tx=>folderLink(tx,p.id,null)));
  assert.equal(await db.transaction(tx=>folderLink(tx,job,null)),undefined);
});

test('Drive plan separates clients, trades and issued records and omits drafts, private notes and arbitrary links',()=>{
  const q={...proposal(p),status:'Accepted'};
  p.quotes=[q];
  p.invoiceDrafts={Base:{label:'draft-only'}};
  p.folder='untrusted-folder';
  client.journal=[{text:'office-only'}];
  client.documents=[{projectId:p.id,url:'https://drive.google.com/file/d/valid-id-of-document/view?access=discard',title:'Permit'},
    {projectId:p.id,url:'https://example.org/untrusted',title:'Ignore'}];
  draft.entries.push({type:'site',clientId:client.id,projectId:p.id,status:'Logged',fields:{author:'private-author'}});
  const v=p.vendors[0];
  v.invoices.push({ref:'AB-10',label:'Cabinet installation',date:iso(),total:10000,status:'Part paid',payments:[{date:iso(),amount:1234}]});
  const plan=filingPlan(draft);
  const all=JSON.stringify([...plan.values()]);
  assert.doesNotMatch(all,/untrusted|discard|private-author|draft-only|office-only|example.com|Check in with/);
  const records=(kind,who)=>[...plan.values()].filter(f=>plan.get(f.parent)?.parent===itemKey(kind,who.id,p.id))
    .map(f=>f.content).join('\n');
  const c=records('client',client),a=records('vendor',vendor),b=records('vendor',other);
  assert.match(c,/Accepted/);
  assert.match(c,/valid-id-of-document/);
  assert.match(c,/Site log/);
  assert.doesNotMatch(c,/AB-10|Life Build Canada/);
  assert.match(a,/Life Build Canada/);
  assert.match(a,/CAD 12.34/);
  assert.match(a,/CAD 87.66/);
  assert.doesNotMatch(a,/Finish interior walls|Accepted|Parker|Site log|valid-id-of-document/);
  assert.doesNotMatch(b,/AB-10|cabinetry|Accepted|valid-id-of-document/);
});

test('Owner photo links are project-specific, canonical, separate from Drive and excluded from portal records',async()=>{
  const url='https://photos.google.com/album/project-photos-012345';
  assert.equal(photoAlbum(url.replace('/album/','/u/0/album/')),url);
  for(const invalid of [url+'?key=shared',url.replace('album','share'),url.replace('.com/','.com.invalid/'),
    'https://photos.app.goo.gl/12345','https://photos.google.com/albums','javascript:alert(1)']){
    assert.ok(albumError(draft.projects,p,invalid));
    p.photoAlbum=invalid;
    await call('/draft',draft,owner,400);
  }
  p.photoAlbum=url;
  await call('/draft',draft);
  await reload();
  assert.equal(p.photoAlbum,url);
  assert.doesNotMatch(JSON.stringify([...filingPlan(draft).values()]),/photos.google|project-photos-012345/);
  assert.ok(albumError(draft.projects,draft.projects[1],url));
  draft.projects[1].photoAlbum=url;
  await call('/draft',draft,owner,400);
  delete draft.projects[1].photoAlbum;
  delete p.photoAlbum;
  await call('/draft',draft);
  await reload();
  assert.equal(p.photoAlbum,undefined);
});

test('Drive verifies three destinations, resumes lost responses, reuses IDs and protects edits and shared paths',async()=>{
  const remote=mockDrive();
  const targets={client:hash('client-parent'),vendor:hash('vendor-parent'),project:hash('project-parent')};
  const sync=(full=true)=>syncFiles(db,draft,remote.request,full,targets);
  const get=(...args)=>[...remote.files.values()].find(f=>f.appProperties.tn===itemKey(...args));
  assert.equal(await sync(),false);
  assert.equal(remote.files.size,3);
  get('client').parents=['client-parent'];
  assert.equal(await sync(),false);
  get('vendor').parents=['vendor-parent'];
  assert.equal(await sync(),false);
  assert.equal(remote.files.size,3);
  get('project').parents=['project-parent'];
  remote.drop=true;
  await assert.rejects(sync(),/Dropped upload/);
  remote.dropShortcut=true;
  await assert.rejects(sync(),/Dropped shortcut/);
  assert.equal(await sync(),true);
  const size=remote.files.size;
  assert.equal(size,filingPlan(draft).size+3);
  const master=get('project',p.id);
  assert.equal(master.parents[0],get('project').id);
  assert.equal(await db.transaction(tx=>folderLink(tx,p.id,null)),'https://drive.google.com/drive/folders/'+master.id);
  for(const person of [client,vendor,other]){
    const role=person.kind,pack=get(role,person.id,p.id);
    const shortcut=get(role,person.id,p.id,'shortcut');
    const list=get('project-list',role,person.id);
    assert.equal(list.name,'02 - Projects');
    assert.equal(list.parents[0],get(role,person.id).id);
    assert.equal(shortcut.parents[0],list.id);
    assert.equal(shortcut.shortcutDetails.targetId,pack.id);
    assert.equal(pack.parents[0],person===client?master.id:get('project',p.id,'vendors').id);
    assert.equal(get(role,person.id,p.id,'work').parents[0],pack.id);
  }
  const wrong=get('vendor',vendor.id,p.id,'shortcut');
  const original=wrong.shortcutDetails.targetId;
  wrong.shortcutDetails.targetId=get('client',client.id,p.id).id;
  await assert.rejects(sync(),{status:412});
  wrong.shortcutDetails.targetId=original;
  remote.writes.length=0;
  await sync();
  assert.equal(remote.writes.length,0);
  const route=()=>db.transaction(tx=>folderLink(tx,p.id,client.id));
  const link=await route();
  assert.equal(link,'https://drive.google.com/drive/folders/'+get('client',client.id,p.id).id);
  assert.equal(await db.transaction(tx=>folderLink(tx,p.id,draft.contacts[1].id)),undefined);
  p.name='Revised name';
  p.archivedOn=iso();
  const profile=get('client',client.id);
  profile.shared=true;
  await assert.rejects(sync(false),{status:412});
  profile.shared=false;
  const ancestors=profile.parents;
  profile.parents=get('vendor').parents;
  await assert.rejects(sync(false),{status:412});
  profile.parents=ancestors;
  await sync(false);
  assert.equal(await route(),link);
  assert.equal(remote.files.size,size);
  assert.match(get('project',p.id).name,/Revised name \(archived\)/);
  assert.match(get('client',client.id,p.id,'shortcut').name,/Revised name \(archived\)/);
  get('client',client.id,p.id,'summary','').sha256Checksum=hash('outside edit');
  p.phase='Complete';
  await assert.rejects(sync(),{status:412});
});

test('Production filing keeps its roots, records and links separate from staging',async()=>{
  const remote=mockDrive();
  const targets={client:hash('client-parent'),vendor:hash('vendor-parent'),project:hash('project-parent')};
  const run=production=>syncFiles(db,draft,remote.request,true,targets,production);
  const get=(key,...parts)=>[...remote.files.values()].find(f=>f.appProperties.tn===key(...parts));
  assert.equal(await run(false),false);
  for(const root of roots)get(itemKey,root.role).parents=[root.role+'-parent'];
  assert.equal(await run(false),true);
  const oldIds=new Set(remote.files.keys());
  assert.equal(await run(true),false);
  for(const root of productionRoots){
    const folder=get(productionItemKey,root.role);
    assert.equal(folder.name,root.name);
    assert.equal(oldIds.has(folder.id),false);
    folder.parents=[root.role+'-parent'];
  }
  assert.equal(await run(true),true);
  for(const id of oldIds)assert.ok(remote.files.has(id));
  assert.notEqual(get(itemKey,'project',p.id).id,get(productionItemKey,'project',p.id).id);
  assert.equal(get(productionItemKey,'project',p.id).parents[0],get(productionItemKey,'project').id);
  assert.match(JSON.stringify([...filingPlan(draft,true).values()]),/TERRANODE  \/  OPERATIONS/);
  assert.doesNotMatch(JSON.stringify([...filingPlan(draft,true).values()]),/TERRANODE  \/  STAGING/);
  const stage=await db.transaction(tx=>folderLink(tx,p.id,client.id));
  const live=await db.transaction(tx=>folderLink(tx,p.id,client.id,true));
  assert.equal(stage,'https://drive.google.com/drive/folders/'+get(itemKey,'client',client.id,p.id).id);
  assert.equal(live,'https://drive.google.com/drive/folders/'+get(productionItemKey,'client',client.id,p.id).id);
  assert.notEqual(stage,live);
});

test('production enrolment keeps the existing folders and archives only after reviewing the next edition',async()=>{
  const remote=mockDrive(),key=productionItemKey;
  const targets={client:hash('client-parent'),vendor:hash('vendor-parent'),project:hash('project-parent')};
  const get=(...parts)=>[...remote.files.values()].find(f=>f.appProperties.tn===key(...parts));
  const state=()=>db.transaction(tx=>loadWorkspace(tx,false));
  const master=()=>db.transaction(masters).then(rows=>rows[0]);
  const run=async()=>syncFiles(db,{...await state(),masters:await db.transaction(masters)},remote.request,true,targets,true);
  remote.request.production=true;
  remote.request.worker='production-sync';
  assert.equal(await run(),false);
  for(const root of productionRoots)get(root.role).parents=[root.role+'-parent'];
  assert.equal(await run(),true);
  const id=p.id,folder=get('project',id).id;
  assert.equal(await master(),undefined);
  await db.query('INSERT INTO drive_masters(project) VALUES($1)',[id]);
  await db.exec("UPDATE drive_sync SET worker='production-sync',lease_until=now()+interval '10 minutes'");
  remote.request.sheets=async(file,path,requests)=>{
    const metadata=remote.files.get(file);
    assert.ok(metadata.description==='https://portal.terranode.ca/admin?open=project.'+id);
    const source=masterData(await state(),id);
    const {schema}=workbookTabs(source,(await master()).edition+1,{get:k=>({file_id:k})},{production:true});
    metadata.content=reviewExport(schema);
    if(requests){
      assert.equal(path,':batchUpdate');
      assert.ok(requests.some(r=>r.addDimensionGroup));
      return {};
    }
    return {sheets:[{properties:{sheetId:77,title:'Takeoff, Rates & Costing'}}]};
  };
  await run();
  const m=await master();
  assert.equal(m.problem,null);
  assert.equal(m.edition,1);
  assert.ok(m.layout.sync.nativeMoves);
  assert.equal(get('job',id,'master').parents[0],folder);
  const file=remote.files.get(m.file_id);
  file.content=reviewExport(m.layout,{markup:'17'});
  file.version='2';
  await run();
  const current=await state(),review=(await master()).pending.review;
  const input={project:id,review,revision:current.revision};
  const owner={audience:'owner',issuer:'local',subject:'test',authTime:now()};
  const apply=change=>db.transaction(tx=>applyMaster(tx,owner,change,'production-sync'));
  await assert.rejects(apply({...input,review:'stale'}),{status:409});
  assert.equal((await state()).revision,current.revision);
  await apply(input);
  await run();
  assert.equal((await master()).problem,null);
  assert.equal((await master()).edition,2);
  assert.equal(remote.files.get(m.file_id).parents[0],get('job',id,'editions').id);
  assert.equal(get('project',id).id,folder);
  assert.equal(get('job',id,'sheet-'+client.id).shortcutDetails.targetId,get('job',id,'master').id);
  await run();
  assert.equal((await master()).edition,2);
});

async function driveFixture(t){
  const remote=mockDrive();
  const original={...parents};
  t.after(()=>Object.assign(parents,original));
  const env={GOOGLE_DRIVE_CLIENT_ID:'123-files.apps.googleusercontent.com',
    GOOGLE_DRIVE_CLIENT_SECRET:randomBytes(32).toString('hex'),DRIVE_ENCRYPTION_KEY:randomBytes(32).toString('hex')};
  const fake={subject:'owner-001',scope:'openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/drive.file',
    refresh:'synthetic-refresh-'+randomBytes(20).toString('hex'),exchanges:0,renewals:0,requests:0};
  let params;
  const {visit,session,configure,options,answer}=await recoveryFixture(t,true,async(url,init)=>{
    if(url==='https://oauth2.googleapis.com/token'){
      const form=new URLSearchParams(init.body);
      assert.equal(form.get('client_id'),env.GOOGLE_DRIVE_CLIENT_ID);
      assert.equal(form.get('client_secret'),env.GOOGLE_DRIVE_CLIENT_SECRET);
      const tokens={access_token:'synthetic-access-token-'+fake.renewals,scope:fake.scope,token_type:'Bearer',expires_in:3600};
      if(form.get('grant_type')==='authorization_code'){
        fake.exchanges++;
        assert.equal(form.get('redirect_uri'),hostedOrigin+'/admin/drive/callback');
        assert.equal(await calculatePKCECodeChallenge(form.get('code_verifier')),params.get('code_challenge'));
        if(!fake.missing)tokens.refresh_token=fake.refresh;
        const claims={sub:fake.subject,email:'info@terranode.ca',email_verified:true,hd:'terranode.ca',
          iss:'https://accounts.google.com',aud:env.GOOGLE_DRIVE_CLIENT_ID,iat:now(),exp:now()+300,nonce:params.get('nonce')};
        tokens.id_token=await new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'test'}).sign(testIssuer.privateKey);
      }else{
        assert.equal(form.get('grant_type'),'refresh_token');
        assert.equal(form.get('refresh_token'),fake.refresh);
        fake.renewals++;
        if(fake.invalid)return Response.json({error:'invalid_grant',error_description:fake.refresh},{status:400});
        if(fake.outage){fake.outage=false;return new Response('',{status:503})}
        if(fake.rotate){tokens.refresh_token=fake.refresh='rotated-'+randomBytes(24).toString('hex');fake.rotate=false}
      }
      return Response.json(tokens);
    }
    if(url==='https://openidconnect.googleapis.com/v1/userinfo')
      return Response.json({sub:fake.subject,email:'info@terranode.ca',hd:'terranode.ca',email_verified:true});
    assert.equal(init.redirect,'error');
    assert.match(init.headers.Authorization,/^Bearer synthetic-access-token-/);
    assert.match(url,/^https:\/\/www\.googleapis\.com\/(upload\/)?drive\/v3\/files/);
    fake.requests++;
    if(fake.expire){fake.expire=false;return new Response('',{status:401})}
    return Response.json(await remote.request(url.split('/v3/')[1],init,url.includes('/upload/')));
  });
  const signed=(path,body)=>visit(path,body,session);
  const begin=async()=>{
    const start=await signed('/admin/drive/connect',{});
    assert.equal(start.status,200);
    const url=new URL(start.body.url);
    assert.equal(url.origin,'https://accounts.google.com');
    params=url.searchParams;
    for(const [key,value] of Object.entries({access_type:'offline',include_granted_scopes:'false',prompt:'consent',
      login_hint:'info@terranode.ca',scope:'openid email https://www.googleapis.com/auth/drive.file',
      code_challenge_method:'S256',client_id:env.GOOGLE_DRIVE_CLIENT_ID}))
      assert.equal(params.get(key),value);
    return '/admin/drive/callback?code=synthetic-code&state='+params.get('state');
  };
  const settle=async()=>{
    for(let i=0;i<240;i++){
      const result=await signed('/admin/drive/status');
      assert.equal(result.status,200);
      if(!result.body.busy)return result.body;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    assert.fail('Filing did not finish');
  };
  const connect=async()=>{
    assert.equal((await signed(await begin())).headers.location,'/admin/drive');
    const state=await settle();
    assert.equal(state.problem,'');
    assert.ok(state.renewed);
    return state;
  };
  const ready=async()=>{
    const state=await connect();
    for(const [i,f] of state.roots.entries()){
      const parent='synthetic-parent-'+i;
      parents[roots[i].role]=hash(parent);
      remote.files.get(f.id).parents=[parent];
    }
    await signed('/admin/drive/sync',{});
    assert.equal((await settle()).pending,false);
    remote.writes.length=0;
  };
  await configure(env);
  return {remote,visit,signed,session,begin,connect,settle,ready,fake,env,configure,options,answer};
}

test('Drive uses a single-use owner code with PKCE, narrow offline consent and no browser tokens',async t=>{
  const {visit,signed,session,begin,fake,remote,connect,env}=await driveFixture(t);
  for(const suffix of ['/status','.js','/connect','/sync','/disconnect','/folder']){
    assert.equal((await visit('/admin/drive'+suffix,/connect|sync/.test(suffix)?{}:undefined)).status,suffix==='/folder'?303:401);
  }
  assert.equal((await visit('/admin/drive/connect',{},session,{origin:'https://other.example'})).status,403);
  assert.equal((await signed('/admin/drive/connect',{accessToken:'synthetic-owner-drive-token'})).status,400);
  assert.doesNotMatch((await signed('/admin/drive')).headers['content-security-policy'],/accounts\.google\.com/);
  const js=(await signed('/admin/drive.js')).body;
  assert.doesNotMatch(js,/initTokenClient|access_token|refresh_token|localStorage|sessionStorage|gmail\.send|drive\.readonly/);
  assert.equal((await signed('/admin/drive/sync',{})).status,412);
  const callback=await begin();
  const failed='/admin/drive?authorization=failed';
  assert.equal((await visit(callback)).headers.location,failed);
  assert.equal((await signed(callback+'X')).headers.location,failed);
  assert.equal(fake.exchanges,0);
  fake.subject='someone-else';
  assert.equal((await signed(callback)).headers.location,failed);
  fake.subject='owner-001';
  assert.equal((await signed(callback)).headers.location,failed);
  assert.equal(fake.exchanges,1);
  fake.scope+=' https://www.googleapis.com/auth/gmail.send';
  assert.equal((await signed(await begin())).headers.location,failed);
  fake.scope=fake.scope.split(' ').slice(0,-1).join(' ');
  fake.missing=true;
  assert.equal((await signed(await begin())).headers.location,failed);
  fake.missing=false;
  assert.equal((await signed('/admin/drive/status')).body.connected,false);
  const state=await connect();
  assert.deepEqual(state.roots.map(f=>f.state),['move','move','move']);
  assert.deepEqual(remote.writes,roots.map(r=>r.name));
  const row=await one(db,'SELECT * FROM drive_grant');
  assert.equal(row.sealed.split('.').length,5);
  for(const secret of [env.DRIVE_ENCRYPTION_KEY,env.GOOGLE_DRIVE_CLIENT_SECRET,fake.refresh,'synthetic-access-token-']){
    const data=JSON.stringify([state,row,js,(await signed('/draft')).body,(await db.query('SELECT * FROM audit')).rows]);
    assert.equal(data.includes(secret),false);
  }
  assert.equal(fake.renewals,1);
  await db.query('UPDATE sessions SET principal=jsonb_set(principal,\'{authTime}\',to_jsonb($1::int))',[now()-601]);
  assert.equal((await signed('/admin/drive/connect',{})).status,428);
  assert.equal((await signed('/admin/drive/disconnect',{})).body.connected,false);
  assert.equal((await signed('/admin/drive/sync',{})).status,412);
  assert.equal(await one(db,'SELECT id FROM drive_grant'),undefined);
});

test('Drive resumes saved edits after logout and restart with no remaining owner sessions',{timeout:16000},async t=>{
  // beforeEach also starts the separate loopback owner's session.
  await call('/auth/logout',{audience:'owner'},owner);
  const {signed,ready,fake,remote,env,settle,configure}=await driveFixture(t);
  await ready();
  const link=await signed('/admin/drive/folder?project='+p.id+'&person='+vendor.id);
  assert.match(link.headers.location,/^https:\/\/drive\.google\.com\/drive\/folders\/synthetic-id-/);
  const before=await signed('/draft');
  before.body.projects[0].tasks[0].name='Revised oak cabinetry';
  assert.equal((await signed('/draft',before.body)).status,200);
  assert.equal((await settle()).pending,false);
  assert.deepEqual(remote.writes,['Project overview.txt','Scope and schedule.txt']);
  remote.writes.length=0;
  const next=(await signed('/draft')).body;
  next.projects[0].vendors[0].scope='New assigned work';
  assert.equal((await signed('/draft',next)).status,200);
  await signed('/auth/logout',{audience:'owner'});
  assert.equal((await signed('/admin/drive/status')).status,401);
  assert.ok(await one(db,'SELECT id FROM drive_grant'));
  await configure(env);
  for(let i=0;i<120;i++){
    if(await one(db,'SELECT 1 FROM drive_sync s JOIN workspace w USING(id) WHERE s.revision=w.revision AND s.worker IS NULL')&&fake.renewals>=2)break;
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  assert.ok(fake.renewals>=2);
  assert.deepEqual(remote.writes,['Scope and schedule.txt']);
  assert.equal(await one(db,'SELECT 1 FROM sessions WHERE audience=\'owner\''),undefined);
});

test('Drive rotates renewal credentials, retries a transient error and fails closed on revocation',{timeout:15000},async t=>{
  const {signed,ready,fake,remote,env,settle,configure}=await driveFixture(t);
  await ready();
  const old=(await one(db,'SELECT sealed FROM drive_grant')).sealed;
  fake.expire=fake.rotate=fake.outage=true;
  await signed('/admin/drive/sync',{});
  const state=await settle();
  assert.equal(state.problem,'');
  assert.ok(fake.renewals>=3);
  assert.notEqual((await one(db,'SELECT sealed FROM drive_grant')).sealed,old);
  assert.deepEqual(remote.writes,[]);
  fake.invalid=true;
  await configure(env);
  const revoked=await settle();
  assert.equal(revoked.connected,false);
  assert.doesNotMatch(JSON.stringify(revoked),/rotated-|synthetic-refresh-/);
  assert.equal(await one(db,'SELECT id FROM drive_grant'),undefined);
  assert.ok(await one(db,"SELECT id FROM audit WHERE action='drive.reauthorize'"));
});

test('Drive stops when disconnected, rejects old consent and cannot use a different encryption key',async t=>{
  const {signed,ready,begin,settle,configure,fake,env,remote}=await driveFixture(t);
  await ready();
  const n=fake.renewals;
  await configure({DRIVE_ENCRYPTION_KEY:randomBytes(32).toString('hex')});
  const state=await settle();
  assert.match(state.problem,/locked/);
  assert.equal(fake.renewals,n);
  assert.deepEqual(remote.writes,[]);
  await configure(env);
  await settle();
  const callback=await begin();
  await signed('/admin/drive/disconnect',{});
  assert.equal((await signed(callback)).headers.location,'/admin/drive?authorization=failed');
  const next=(await signed('/draft')).body;
  next.projects[0].vendors[0].scope='Should stay in Hub';
  assert.equal((await signed('/draft',next)).status,200);
  assert.equal((await settle()).pending,true);
  assert.deepEqual(remote.writes,[]);
  assert.equal((await signed('/admin/drive/status')).body.connected,false);
});

async function mailFixture(t){
  const sender='info@terranode.ca';
  const connection={accessToken:'synthetic-access-token-for-unit-tests',expiresIn:3600};
  const env={GOOGLE_DRIVE_CLIENT_ID:'123-offline.apps.googleusercontent.com',
    GOOGLE_DRIVE_CLIENT_SECRET:randomBytes(32).toString('hex'),DRIVE_ENCRYPTION_KEY:randomBytes(32).toString('hex')};
  const accepted=[],calls=[];
  const scope='openid email https://www.googleapis.com/auth/gmail.send';
  const settings={identity:{email:sender,sub:'owner-001',email_verified:true,hd:'terranode.ca'},outcome:200,
    scope,refresh:'synthetic-refresh-'+randomBytes(20).toString('hex'),renewals:0,exchanges:0};
  let params;
  const mock=async(url,init)=>{
    if(url==='https://oauth2.googleapis.com/token'){
      const form=new URLSearchParams(init.body);
      assert.equal(form.get('client_id'),env.GOOGLE_DRIVE_CLIENT_ID);
      assert.equal(form.get('client_secret'),env.GOOGLE_DRIVE_CLIENT_SECRET);
      const tokens={access_token:connection.accessToken,expires_in:3600,scope:settings.scope,token_type:'Bearer'};
      if(form.get('grant_type')==='authorization_code'){
        settings.exchanges++;
        assert.equal(form.get('redirect_uri'),hostedOrigin+'/admin/drive/callback');
        assert.equal(await calculatePKCECodeChallenge(form.get('code_verifier')),params.get('code_challenge'));
        if(!settings.missing)tokens.refresh_token=settings.refresh;
        const claims={...settings.identity,iss:'https://accounts.google.com',aud:env.GOOGLE_DRIVE_CLIENT_ID,
          nonce:params.get('nonce'),iat:now(),exp:now()+300};
        tokens.id_token=await new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'test'}).sign(testIssuer.privateKey);
      }else{
        assert.equal(form.get('grant_type'),'refresh_token');
        assert.equal(form.get('refresh_token'),settings.refresh);
        settings.renewals++;
        if(settings.invalid)return Response.json({error:'invalid_grant',error_description:settings.refresh},{status:400});
        if(settings.outage)return new Response('',{status:503});
        if(settings.rotate){
          tokens.refresh_token=settings.refresh='rotated-'+randomBytes(24).toString('hex');
          settings.rotate=false;
        }
      }
      return Response.json(tokens);
    }
    calls.push({url,auth:new Headers(init.headers).get('authorization'),redirect:init.redirect});
    if(url==='https://openidconnect.googleapis.com/v1/userinfo')return Response.json(settings.userinfo||settings.identity);
    if(url!=='https://gmail.googleapis.com/gmail/v1/users/me/messages/send')throw Error('Unexpected request');
    const raw=Buffer.from(JSON.parse(init.body).raw,'base64url').toString();
    const [plain,html]=[...raw.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([a-zA-Z0-9+/=\r\n]+)/g)]
      .map(m=>Buffer.from(m[1],'base64').toString());
    accepted.push({raw,plain,html,method:init.method});
    if(settings.outcome==='timeout')throw Error(connection.accessToken);
    return Response.json(settings.outcome===200?{id:'mock-gmail-id'}:{error:connection.accessToken},{status:settings.outcome});
  };
  const fixture=await recoveryFixture(t,true,mock);
  const {visit,session,configure}=fixture;
  await configure(env);
  const signed=(path,body)=>visit(path,body,session);
  const begin=async()=>{
    const start=await signed('/admin/mail/connect',{});
    assert.equal(start.status,200);
    const url=new URL(start.body.url);
    assert.equal(url.origin,'https://accounts.google.com');
    params=url.searchParams;
    for(const [key,value] of Object.entries({access_type:'offline',include_granted_scopes:'false',prompt:'consent',
      login_hint:sender,scope,code_challenge_method:'S256',client_id:env.GOOGLE_DRIVE_CLIENT_ID}))
      assert.equal(params.get(key),value);
    assert.match(params.get('state'),/^gmail\./);
    return '/admin/drive/callback?code=synthetic-code&state='+params.get('state');
  };
  const connect=async()=>{
    const result=await signed(await begin());
    assert.equal(result.headers.location,'/admin/mail');
    return signed('/admin/mail/status');
  };
  const invite=async(user,action='grant',extra={})=>{
    const {revision}=(await signed('/draft')).body;
    return signed('/admin/access',{id:user.id,action,values:{project:p.id},revision,delivery:'email',recipient:user.email,...extra});
  };
  return {...fixture,signed,sender,settings,accepted,calls,connection,connect,invite,begin,env};
}

test('Gmail setup needs the verified owner, send-only offline consent and a single-use challenge',async t=>{
  const {visit,signed,sender,session,settings,accepted,calls,connection,connect,options,answer,begin,env}=await mailFixture(t);
  for(const path of ['/admin/mail/status','/admin/mail.js','/admin/mail/connect','/admin/mail/disconnect','/admin/mail/check','/admin/mail/test']){
    const body=/connect|check|test/.test(path)?{}:undefined;
    assert.equal((await visit(path,body)).status,401);
  }
  const login=await visit('/admin/mail');
  assert.equal(login.status,303);
  assert.equal(login.headers.location,'/login?next=%2Fadmin%2Fmail');
  assert.doesNotMatch((await signed('/admin/mail')).headers['content-security-policy'],/accounts\.google\.com/);
  assert.doesNotMatch((await signed('/admin')).headers['content-security-policy'],/accounts\.google\.com/);
  const clientScript=(await signed('/admin/mail.js')).body;
  assert.doesNotMatch(clientScript,/initTokenClient|access_token|refresh_token|client_secret|accounts\.google\.com/);
  assert.doesNotMatch(clientScript,/gmail\.read|gmail\.modify|localStorage|sessionStorage|gmail\.compose/);
  assert.equal((await signed('/admin/mail/status')).body.connected,false);
  assert.equal((await signed('/admin/mail/test',{})).status,412);
  assert.equal((await visit('/admin/mail/connect',connection,session,{origin:'https://other.example'})).status,403);
  assert.equal((await signed('/admin/mail/connect',connection)).status,400);
  const failed='/admin/mail?authorization=failed';
  const callback=await begin();
  assert.equal((await visit(callback)).headers.location,failed);
  assert.equal((await signed(callback+'X')).headers.location,failed);
  assert.equal(settings.exchanges,0);
  settings.missing=true;
  assert.equal((await signed(callback)).headers.location,failed);
  assert.equal((await signed(callback)).headers.location,failed);
  assert.equal(settings.exchanges,1);
  settings.missing=false;
  const scope=settings.scope;
  settings.scope+=' https://www.googleapis.com/auth/drive.file';
  assert.equal((await signed(await begin())).headers.location,failed);
  settings.scope=scope;
  const ownerIdentity=settings.identity;
  for(const change of [{sub:'other'},{email:'dp@terranode.ca'},{hd:'other.example'},{email_verified:false}]){
    settings.identity={...ownerIdentity,...change};
    assert.equal((await signed(await begin())).headers.location,failed);
  }
  settings.identity=ownerIdentity;
  const active=await connect();
  assert.equal(active.body.connected,true);
  assert.ok(active.body.renewed);
  const row=await one(db,'SELECT * FROM gmail_grant');
  assert.equal(row.sealed.split('.').length,5);
  const visible=JSON.stringify([row,active,(await signed('/draft')).body,(await db.query('SELECT * FROM audit')).rows]);
  for(const secret of [env.GOOGLE_DRIVE_CLIENT_SECRET,env.DRIVE_ENCRYPTION_KEY,settings.refresh,connection.accessToken])
    assert.ok(!visible.includes(secret));
  assert.equal(await one(db,'SELECT id FROM drive_grant'),undefined);
  const second=getOwner(await answer(await options()));
  assert.equal((await visit('/admin/mail/status',undefined,second)).body.connected,true);
  assert.equal((await signed('/admin/mail/check',{})).body.connected,true);
  assert.equal(accepted.length,0);
  const sent=await signed('/admin/mail/test',{recipient:'other@example.com',body:'attacker text'});
  assert.equal(sent.body.delivery,'sent');
  assert.equal(accepted.length,1);
  assert.match(accepted[0].raw,/To: info@terranode\.ca\r\n/);
  assert.equal(accepted[0].method,'POST');
  assert.doesNotMatch(JSON.stringify(accepted),/attacker text|other@example.com|invite#|staging-rgsi|private-administration/);
  assert.ok(accepted[0].plain.includes(sender)&&accepted[0].html.includes(sender));
  for(const c of calls){
    assert.equal(c.auth,'Bearer '+connection.accessToken);
    assert.equal(c.redirect,c.url.includes('userinfo')?'manual':'error');
    assert.ok(!c.url.includes(connection.accessToken));
  }
  const pending=await begin();
  await signed('/admin/mail/disconnect',{});
  assert.equal((await signed(pending)).headers.location,failed);
  assert.equal((await visit('/admin/mail/status',undefined,second)).body.connected,false);
  assert.equal(await one(db,'SELECT id FROM gmail_grant'),undefined);
  assert.equal((await signed('/admin/mail/test',{})).status,412);
  assert.equal(accepted.length,1);
});

test('Gmail serves old quote links without owner sessions and sends invitations after restart',async t=>{
  await call('/auth/logout',{audience:'owner'},owner);
  const {visit,signed,invite,accepted,configure,env,connect,settings,options,answer}=await mailFixture(t);
  const approved=await connect();
  assert.ok(approved.body.renewed);
  const reviewed=proposal(p);
  assert.equal((await signed('/admin/quotes',{revision:draft.revision,project:p.id,reviewed})).status,200);
  const invitation=await invite(client,'grant',{delivery:'manual',values:{project:p.id,quotes:true}});
  await portalRecipient(visit).enter(await legacyInvitation(invitation.body,client.email));
  const info={project:p.id,ref:reviewed.ref};
  const clientAccount=(await signed('/admin/quote-links',{...info,mode:'status'})).body.people[0];
  const link=await signed('/admin/quote-links',{...info,mode:'email',account:clientAccount.id,recipient:client.email});
  assert.equal(link.body.delivery,'sent');
  const secret=new URL(link.body.link).hash.slice(1);
  // Simulate a link issued by the session-only version and migrate it in place.
  await db.query("UPDATE quote_links SET sender='previous-session-digest'");
  await migrate(db);
  assert.equal((await one(db,'SELECT sender FROM quote_links')).sender,'gmail');
  await signed('/auth/logout',{audience:'owner'});
  assert.equal((await signed('/admin/mail/status')).status,401);
  const before=await one(db,'SELECT sealed FROM gmail_grant');
  const renewals=settings.renewals;
  settings.rotate=true;
  await configure(env);
  const proposalStep=(step,extra={})=>visit('/api/proposal',{step,secret,...extra});
  assert.deepEqual((await proposalStep('open')).body,{available:true});
  const codeSend=await proposalStep('send');
  assert.equal(codeSend.body.delivery,'sent');
  assert.equal(settings.renewals,renewals+1);
  assert.notEqual((await one(db,'SELECT sealed FROM gmail_grant')).sealed,before.sealed);
  assert.equal(await one(db,"SELECT 1 FROM sessions WHERE audience='owner'"),undefined);
  assert.equal(accepted.length,2);
  assert.match(accepted[1].raw,/To: jamie@example\.com\r\n/);
  const code=accepted[1].plain.match(/code is (\d{6})/)[1];
  assert.equal((await proposalStep('verify',{code})).body.quotes[0].ref,reviewed.ref);
  assert.equal((await proposalStep('verify',{code})).status,403);
  const fresh=getOwner(await answer(await options()));
  const ownerCall=(path,body)=>visit(path,body,fresh);
  assert.equal((await ownerCall('/admin/mail/status')).body.connected,true);
  const current=(await ownerCall('/draft')).body;
  const sent=await ownerCall('/admin/access',{id:vendor.id,action:'grant',values:{project:p.id},
    revision:current.revision,delivery:'email',recipient:vendor.email});
  assert.equal(sent.body.delivery,'sent');
  assert.match(accepted[2].raw,/To: sam@example\.com\r\n/);
  assert.equal(settings.exchanges,1);
  await ownerCall('/admin/mail/disconnect',{});
  assert.deepEqual((await proposalStep('open')).body,{available:false});
  assert.equal((await proposalStep('send')).status,412);
});

test('Gmail renewal survives temporary failures and refuses the wrong key, identity or scope',async t=>{
  const {signed,env,configure,connect,settings,accepted,invite}=await mailFixture(t);
  await connect();
  const n=settings.renewals;
  await configure({DRIVE_ENCRYPTION_KEY:randomBytes(32).toString('hex')});
  const locked=await signed('/admin/mail/check',{});
  assert.equal(locked.body.connected,false);
  assert.ok(locked.body.problem);
  assert.equal(settings.renewals,n);
  assert.equal((await invite(client)).status,412);
  settings.outage=true;
  await configure(env);
  const paused=await signed('/admin/mail/check',{});
  assert.ok(paused.body.problem&&paused.body.saved);
  settings.outage=false;
  assert.ok(!(await signed('/admin/mail/check',{})).body.problem);
  settings.userinfo={...settings.identity,email:'other@example.com'};
  assert.equal((await signed('/admin/mail/check',{})).body.connected,false);
  assert.equal(await one(db,'SELECT id FROM gmail_grant'),undefined);
  delete settings.userinfo;
  await connect();
  settings.scope+=' https://www.googleapis.com/auth/gmail.readonly';
  assert.equal((await signed('/admin/mail/check',{})).body.connected,false);
  assert.equal(accepted.length,0);
});

test('an owner can email and replace client and vendor invitations without handling a code',async t=>{
  const {signed,connect,invite,accepted,connection}=await mailFixture(t);
  await connect();
  for(const user of [client,vendor]){
    const sent=await invite(user);
    assert.equal(sent.status,200);
    assert.equal(sent.body.delivery,'sent');
    assert.equal(sent.body.invite,undefined);
    const part=accepted.at(-1);
    assert.ok(part.raw.includes('From: Terranode <info@terranode.ca>\r\nTo: '+user.email+'\r\n'));
    const link=part.plain.match(/https:\/\/[^ ]+?\/invite\?role=(?:client|vendor)#[\w-]{43}/)?.[0];
    assert.ok(link?.startsWith(hostedOrigin+'/invite?role='+user.kind+'#'));
    assert.ok(part.html.includes('href="'+link+'"'));
    assert.match(part.raw,/Content-Disposition: inline; filename="terranode.gif"/);
    assert.ok(part.html.includes('cid:'+part.raw.match(/Content-ID: <([^>]+)>/)[1]));
    assert.doesNotMatch(part.html,/src="(?:data:|https?:)/);
    assert.ok(part.plain.includes(user.kind+' portal'));
    assert.equal(sent.body.setupCode,undefined);
    assert.match(part.plain,/six-digit code/);
    assert.doesNotMatch(part.plain+part.html,/setup code|separately/i);
    assert.doesNotMatch(JSON.stringify(part),/Cedar House|PRJ-000|Parker Family|Toronto, ON|cabinetry|site lead|Northline/i);
    const token=link.split('#')[1],body={email:user.email,invite:token,code:'1234-1234-1234-1234'};
    assert.equal((await signed('/auth/portal/options',body)).status,403);
    const saved=(await signed('/draft')).body;
    assert.equal(saved.contacts.find(c=>c.id===user.id).portalAccount.delivery,'sent');
    const audit=JSON.stringify((await db.query('SELECT * FROM audit')).rows);
    for(const secret of [connection.accessToken,token]){
      assert.ok(!audit.includes(secret)&&!JSON.stringify(saved).includes(secret));
    }
    const count=accepted.length;
    assert.equal((await invite(user,'grant',{delivery:'manual'})).status,200);
    assert.equal(accepted.length,count);
    const renewed=await invite(user,'resend');
    assert.equal(renewed.body.delivery,'sent');
    assert.equal(accepted.length,count+1);
    assert.match(accepted.at(-1).raw,/invitation - replacement \(staging\)/);
    assert.match(accepted.at(-1).plain,/replaces your previous link/);
    assert.equal(renewed.body.setupCode,undefined);
    assert.equal((await signed('/auth/portal/options',body)).status,403);
    const manual=await invite(user,'resend',{delivery:'manual'});
    assert.ok(manual.body.invite&&!('setupCode' in manual.body));
    assert.equal(accepted.length,count+1);
  }
  const history=(await signed('/admin/security/activity')).body.items;
  assert.ok(history.some(x=>x.title==='Invitation email sent'));
});

test('both emailed invitations open only their assigned views, support return visits and revoke independently',async t=>{
  const {visit,signed,connect,invite,accepted}=await mailFixture(t);
  const start=({kind,invite,email,next='/'+kind},extra={})=>visit('/auth/portal/email/start',
    {kind,next,remember:false,invite,email,...extra});
  const verify=(request,code)=>visit('/auth/portal/email/verify',{code},request.cookie);
  const enter=async details=>{
    const count=accepted.length;
    const request=await start(details);
    assert.equal(request.status,200);
    assert.deepEqual(request.body,details.invite?{step:'code'}:{step:'code',email:details.email});
    assert.equal(accepted.length,count+1);
    const message=accepted.at(-1);
    const user=details.kind==='client'?client:vendor;
    assert.ok(message.raw.includes('To: '+user.email+'\r\n'));
    const code=message.plain.match(/Your code is (\d{6})\./)?.[1];
    assert.ok(code);
    assert.equal((await visit('/api/'+user.kind,undefined,request.cookie)).status,401);
    const result=await verify(request,code);
    assert.equal(result.status,200);
    assert.equal((await verify(request,code)).status,403);
    const session=result.headers['set-cookie'].find(c=>c.startsWith('__Host-tn-portal=')).split(';')[0];
    return {result,session};
  };
  const bill={ref:'QA-V-001',label:'Sample work',total:1234,date:iso(),due:shift(iso(),30),payments:[],status:'Unpaid'};
  p.vendors[0].invoices.push(bill);
  const save=await signed('/draft',draft);
  assert.equal(save.status,200);
  const reviewed=proposal(p);
  assert.equal((await signed('/admin/quotes',{revision:save.body.revision,project:p.id,reviewed})).status,200);
  assert.equal((await connect()).status,200);
  const send=async(user,rights)=>{
    const r=await invite(user,'grant',{values:{project:p.id,end:iso(),...rights}});
    assert.equal(r.body.delivery,'sent');
    const link=accepted.at(-1).html.match(/href="([^"]+)"/)[1];
    assert.ok(link.startsWith(hostedOrigin+'/invite?role='+user.kind+'#'));
    return {kind:user.kind,invite:new URL(link).hash.slice(1)};
  };
  const first=await send(client,{quotes:true});
  const second=await send(vendor,{invoices:true});
  assert.equal((await start({...first,kind:'vendor'})).status,403);
  assert.equal((await start({...second,email:client.email})).status,403);
  assert.equal((await start(first,{next:'/admin'})).status,403);
  assert.equal(accepted.length,2);
  const c=await enter(first),v=await enter(second);
  const see=(person,kind)=>visit('/api/'+kind+'/'+p.id,undefined,person.session);
  for(const [person,link,kind,otherKind] of [[c,first,'client','vendor'],[v,second,'vendor','client']]){
    assert.equal(person.result.body.url,'/'+kind);
    assert.equal((await start(link)).status,403);
    assert.equal((await see(person,otherKind)).status,403);
    assert.equal((await visit('/draft',undefined,person.session)).status,401);
    const next='/'+kind+'/'+p.id;
    // Returning visitors can go straight to their project with their invited email.
    await db.query("UPDATE audit SET at=at-interval '61 seconds' WHERE action='mail.portal.request'");
    const returning=await enter({kind,email:kind==='client'?client.email:vendor.email,next});
    assert.equal(returning.result.body.url,next);
  }
  const clientView=(await see(c,'client')).body.rows[0].view;
  assert.equal(clientView.tasks.length,2);
  assert.equal(clientView.quotes[0].total,reviewed.total);
  assert.equal(clientView.quotes[0].canDecide,false);
  assert.equal(clientView.invoices,undefined);
  assert.doesNotMatch(JSON.stringify(clientView),/QA-V-001|site lead|markup|rates/);
  const vendorView=(await see(v,'vendor')).body.rows[0].view;
  assert.deepEqual(vendorView.tasks.map(task=>task.name),[p.tasks[0].name]);
  assert.equal(vendorView.notes,p.vendors[0].notes);
  assert.equal(vendorView.scope,p.vendors[0].scope);
  assert.equal(vendorView.invoices[0].ref,bill.ref);
  assert.equal(vendorView.due,bill.total);
  assert.equal(vendorView.quotes,undefined);
  await db.query("UPDATE audit SET at=at-interval '61 seconds' WHERE action='mail.portal.request'");
  for(const [user,person] of [[client,c],[vendor,v]]){
    assert.equal((await invite(user,'revoke',{delivery:'manual'})).status,200);
    assert.equal((await see(person,user.kind)).status,401);
    const count=accepted.length;
    assert.equal((await start(user)).status,200);
    assert.equal(accepted.length,count);
    if(user===client)assert.equal((await see(v,'vendor')).status,200);
  }
  assert.equal(accepted.length,6);
  assert.equal((await one(db,"SELECT count(*)::int AS n FROM sessions WHERE audience='portal'")).n,0);
  assert.equal((await one(db,"SELECT count(*)::int AS n FROM audit WHERE action='invitation.accept'")).n,2);
});

test('email shows the last usable project day, capped at the seven-day link deadline',async t=>{
  const {connect,invite,accepted,signed}=await mailFixture(t);
  await connect();
  const expectDay=day=>{
    const display=new Date(day+'T12:00Z').toLocaleDateString('en-CA',{dateStyle:'long',timeZone:'America/Toronto'});
    for(const part of ['plain','html'])assert.ok(accepted.at(-1)[part].includes(display+' (Toronto time)'),part+' deadline');
  };
  const grant=(project,end)=>({values:{project,end}});
  const {item}=saveProject(draft.projects,draft.contacts,{name:'Other job',code:'QA-02',site:'Toronto',clientId:client.id});
  assert.equal((await signed('/draft',draft)).status,200);
  await invite(client,'grant',grant(p.id,iso()));
  expectDay(iso());
  await invite(client,'grant',{...grant(item.id,shift(iso(),2)),delivery:'manual'});
  await invite(client,'resend');
  expectDay(shift(iso(),2));
  await invite(client,'grant',{...grant(item.id,shift(iso(),15)),delivery:'manual'});
  await invite(client,'resend');
  expectDay(shift(iso(),6));
  await invite(client,'grant',{...grant(item.id,''),delivery:'manual'});
  await invite(client,'resend');
  expectDay(shift(iso(),6));
  assert.equal(accepted.length,4);
});

test('mail guardrails prevent mismatched recipients, duplicates and sending without a new invitation',async t=>{
  const {signed,connect,invite,accepted,session,visit}=await mailFixture(t);
  const before=(await signed('/draft')).body;
  assert.equal((await invite(client)).status,412);
  await connect();
  assert.equal((await invite(client,'grant',{recipient:vendor.email})).status,400);
  assert.equal((await invite(client,'grant',{recipient:client.email+'\r\nBcc: anyone@example.com'})).status,400);
  assert.equal((await signed('/draft')).body.revision,before.revision);
  assert.equal(accepted.length,0);
  const attempts=await Promise.all([invite(client,'grant',{revision:before.revision}),invite(client,'grant',{revision:before.revision})]);
  assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
  assert.equal((await invite(client)).status,400);
  assert.equal((await invite(client,'remove')).status,400);
  assert.equal((await invite(vendor,'grant',{values:{project:draft.projects[1].id}})).status,400);
  assert.equal(accepted.length,1);
  await db.query("UPDATE sessions SET principal=jsonb_set(principal,'{authTime}','0') WHERE digest=$1",[hash(session.split('=')[1])]);
  assert.equal((await invite(vendor)).status,428);
  assert.equal((await signed('/admin/mail/test',{})).status,428);
  assert.equal((await signed('/admin/mail/disconnect',{})).status,428);
  assert.equal((await signed('/admin/mail/connect',{})).status,428);
  assert.equal((await signed('/admin/mail/check',{})).status,428);
  assert.equal((await visit('/auth/logout',{audience:'owner'},session)).status,200);
  assert.equal((await signed('/admin/mail/status')).status,401);
  assert.equal(accepted.length,1);
});

test('Gmail failures retain the manual option, preserve committed links and never trigger automatic retries',async t=>{
  const {signed,connect,invite,accepted,settings,connection}=await mailFixture(t);
  await connect();
  for(const [error,expected] of [['timeout','unknown'],[503,'unknown'],[400,'failed'],[401,'failed']]){
    settings.outcome=error;
    const count=accepted.length;
    const result=await invite(client,count?'resend':'grant');
    assert.equal(result.status,200);
    assert.equal(result.body.delivery,expected);
    assert.ok(result.body.invite&&!('setupCode' in result.body));
    assert.ok(!JSON.stringify(result).includes(connection.accessToken));
    const stored=(await signed('/draft')).body.contacts.find(c=>c.id===client.id);
    assert.equal(stored.portalAccount.delivery,expected);
    assert.equal(accepted.length,count+1);
  }
  assert.equal((await signed('/admin/mail/status')).body.connected,true);
  settings.invalid=true;
  assert.equal((await signed('/admin/mail/check',{})).body.connected,false);
  assert.equal((await invite(client,'resend')).status,412);
  assert.equal(accepted.length,4);
});

test('staging email limits leave manual sharing available and external sessions cannot manage Gmail',async t=>{
  const {visit,signed,connect,invite,accepted}=await mailFixture(t);
  await connect();
  const external=await enroll(vendor);
  const stranger=external.replace('tn-portal=','__Host-tn-portal=');
  for(const path of ['/admin/mail.js','/admin/mail/status','/admin/mail/test','/admin/mail/disconnect']){
    assert.equal((await visit(path,/status|js/.test(path)?undefined:{},stranger)).status,401);
  }
  await db.query(`INSERT INTO audit(actor,action,resource,revision)
    SELECT 'owner','mail.test.request','owner',0 FROM generate_series(1,30)`);
  assert.equal((await signed('/admin/mail/test',{})).status,429);
  assert.equal((await invite(client)).status,429);
  const manual=await invite(client,'grant',{delivery:'manual'});
  assert.equal(manual.status,200);
  assert.ok(manual.body.invite&&!('setupCode' in manual.body));
  assert.equal(accepted.length,0);
});

test('native enquiries use the saved Gmail sender for codes, owner receipts and profile notifications',async t=>{
  const {visit,signed,connect,accepted}=await mailFixture(t);
  await connect();
  const id='12345678-1234-1234-1234-123456789012';
  const input={step:'start',kind:'enquiry',id,fields:{name:'Fictional website contact',email:'info@terranode.ca',
    idea:'A disposable enquiry with a private detail',consent:'on',reply:'Email'}};
  const start=await visit('/api/enquiry',input);
  assert.equal(start.status,200);
  assert.equal(start.body.delivery,'sent');
  assert.equal(accepted.length,1);
  const code=/Your code is (\d{6})/.exec(accepted[0].plain)?.[1];
  assert.ok(code);
  assert.match(accepted[0].raw,/To: info@terranode.ca\r\n/);
  assert.doesNotMatch(accepted[0].plain,/private detail/);
  assert.equal((await db.query('SELECT id FROM website_requests WHERE id=$1',[id])).rows.length,0);
  const received=await visit('/api/enquiry',{step:'verify',challenge:start.body.challenge,code});
  assert.equal(received.status,200);
  assert.equal(received.body.requests.length,1);
  assert.equal(accepted.length,2);
  assert.match(accepted[1].plain,/verified website request/);
  assert.ok(accepted[1].plain.includes('/admin/enquiries?request='+id));
  assert.doesNotMatch(accepted[1].plain,/private detail|Your code is/);
  assert.match(received.headers['set-cookie'].join(';'),/__Host-tn-website=.*HttpOnly.*Secure/);
  const visitor=received.headers['set-cookie'].find(c=>c.startsWith('__Host-tn-website=')).split(';')[0];
  const followup={step:'reply',id,message:'12345678-1234-1234-1234-123456789014',text:'A private follow-up'};
  const noted=await visit('/api/enquiry',followup,visitor);
  assert.equal(noted.status,200);assert.equal(noted.body.delivery,'sent');
  assert.equal(accepted.length,3);
  assert.match(accepted[2].raw,/New message on a website inquiry/);
  assert.ok(accepted[2].plain.includes('/admin/enquiries?request='+id));
  assert.doesNotMatch(accepted[2].plain,/private follow-up|private detail/);
  assert.equal((await visit('/api/enquiry',followup,visitor)).status,200);
  assert.equal(accepted.length,3);
  await db.exec("UPDATE audit SET at=now()-interval '2 minutes'");
  const response=await signed('/admin/enquiries',{step:'reply',id,message:'12345678-1234-1234-1234-123456789013',
    text:'A private published reply',email:true});
  assert.equal(response.status,200);assert.equal(response.body.delivery,'sent');
  assert.equal(accepted.length,4);
  assert.ok(accepted[3].plain.includes('/connect?inbox=1'));
  assert.doesNotMatch(accepted[3].plain,/private published reply|private detail/);
});

test('Business Development is owner only and shares neither records nor scripts with a portal',async()=>{
  const signed=await enroll(client,{quotes:true});
  const trade=await enroll(vendor,{});
  for(const cookie of ['',signed,trade]){
    const page=await http('/admin/outreach',undefined,cookie);
    assert.ok([302,303,401].includes(page.status));
    assert.equal((await http('/admin/outreach.js',undefined,cookie)).status,401);
    assert.equal((await http('/admin/outreach/dp.png',undefined,cookie)).status,401);
    assert.equal((await http('/admin/outreach',{action:'read'},cookie)).status,401);
  }
  for(const cookie of ['',signed,trade])for(const action of ['interactions','mail.interactions'])
    assert.equal((await http('/admin/outreach',{action,kind:'client',id:client.id},cookie)).status,401);
  const result=await call('/admin/outreach',{action:'read'});
  const poll=await call('/admin/outreach',{action:'read',poll:true,known:result.body.revisionTag});
  assert.deepEqual(poll.body,{unchanged:true});
  for(const action of ['mail.compose','mail.draftSave','mail.open','mail.send','mail.draftDeliver','edit'])
    assert.ok([400,403].includes((await http('/admin/outreach',{action},owner)).status));
  assert.equal(result.body.leads.length,0);
  for(const key of ['dp','ms','team']){
    const png=await call('/admin/outreach/'+key+'.png');
    assert.equal(png.headers['content-type'],'image/png');
    assert.match(png.headers['cache-control'],/no-store/);
    assert.ok(png.body.length>2000 && png.body.slice(1,4).toString()==='PNG');
  }
  const code=await call('/admin/outreach.js');
  assert.ok(code.body.length>1000);
  assert.doesNotMatch(String(code.body),/mail\.draftSave|mail\.draftDeliver|mail\.compose|Edit in Drafts|Prepare reply/);
  assert.ok(!localPages.scripts.portal.includes('bd_relationships'));
  assert.equal((await http('/admin/outreach',{action:'read'},owner,{origin:'https://example.com'})).status,403);
});

test('the same referral resumes provisioning after a lost project folder response',async()=>{
  const remote=mockDrive(),targets={client:hash('client-parent'),vendor:hash('vendor-parent'),project:hash('project-parent')};
  const get=k=>[...remote.files.values()].find(f=>f.appProperties.tn===k);
  const path='/admin/outreach';
  const change=async(action,id,fields={})=>{
    const {revision}= (await call(path,{action:'read'})).body;
    return (await call(path,{action,id,request:crypto.randomUUID(),revision,confirm:true,...fields})).body;
  };
  const partner=(await change('new','',{name:'Toronto demo',role:'Designer'})).id;
  const {id}=await change('referral',partner,{name:'Demo reno',role:'Designer',buyer:'Private example',email:'new@example.com',
    stage:'Discovery',owner:'Team',address:'1 Example St'});
  await change('client',id);await change('award',id);
  const {project}=await change('project',id);
  const target=itemKey('project',project);
  await reload();
  let lost=false;
  const sync=()=>syncFiles(db,draft,async(...args)=>{
    const f=await remote.request(...args);
    if(f?.appProperties?.tn===target&&!lost&&args[1]?.method==='POST'){lost=true;throw Error('Simulated timeout')}
    return f;
  },true,targets);
  assert.equal(await sync(),false);
  for(const k of Object.keys(targets))get(itemKey(k)).parents=[k+'-parent'];
  await assert.rejects(sync(),/Simulated timeout/);
  const folder=get(target).id;
  assert.equal((await change('project',id)).project,project);
  await reload();
  assert.equal(await sync(),true);
  assert.equal(get(target).id,folder);
  assert.equal([...remote.files.values()].filter(f=>f.appProperties.tn===target).length,1);
});
