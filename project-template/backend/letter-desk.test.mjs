import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate} from './database.mjs';
import {localAuth,seed} from './test-data.mjs';
import {hash} from './rules.mjs';
import {businessMail} from './business-mail.mjs';
import {letterMime,identities} from './letter.mjs';

const local=localAuth.local({audience:'owner'},{});
const demo=()=>({id:randomUUID(),version:0,from:identities[0].email,signature:'info',to:'studio@example.com',
  subject:'Studio visit · tomorrow',text:'Hi Robin,\n\nDesign & <planning>',files:[]});
const env={DRIVE_ENCRYPTION_KEY:'local fixture only'.repeat(3),BUSINESS_DRAFT_DELIVERY:'enabled',OPERATIONS_MODE:'admin-staging'};
const prod={...env,OPERATIONS_MODE:'admin-production'};
const staging='https://terranode-admin-staging-rgsi.onrender.com';
const live='https://portal.terranode.ca';
const grant={access:async()=>({token:'fake'}),sender:async()=>({subject:local.subject,version:'fixture'})};
const pdf=Buffer.from('%PDF-1.7\nSample document');
const rawFile={source:'device',name:'Visit.pdf',data:pdf.toString('base64')};
const ok=data=>({ok:true,json:async()=>data});
const ref=d=>({id:d.id,version:d.version});
const unpack=encoded=>Buffer.from(encoded,'base64url').toString();

test('Signatures have embedded artwork and never interpret message text as HTML',()=>{
  assert.equal(identities.length,3);
  for(const i of identities){
    const message=unpack(letterMime({...demo(),signature:i.key,from:i.email},[]));
    assert.ok(message.startsWith('From: "'+i.name+'" <'+i.email+'>'));
    const encoded=message.split('Content-Type: text/html;')[1].split('\r\n\r\n')[1].split('\r\n--')[0];
    const html=unpack(encoded);
    const contacts=i.key==='info'?['team']:[i.key];
    assert.deepEqual([...html.matchAll(/href="tel:([^"]+)"/g)].map(m=>m[1]),contacts.map(()=>'+16478476633'));
    assert.deepEqual([...html.matchAll(/href="https:\/\/terranode\.ca\/contacts\/(\w+)\.vcf"[^>]*><img src="cid:(\w+)\./g)]
      .map(([,file,key])=>[file,key]),contacts.map(key=>[key==='dp'?'dipesh':key==='ms'?'manjil':'team',key]));
    assert.ok(html.includes('647 847 6633(NODE)') && html.includes('width="312"'));
    if(i.key==='info'){
      assert.ok(html.includes('Team <i>Terranode</i>') && html.includes('info@terranode.ca'));
      assert.ok(html.includes('Dipesh Patel') && html.includes('dp@terranode.ca'));
      assert.ok(html.includes('Manjil Sathavara') && html.includes('ms@terranode.ca'));
      assert.equal((html.match(/contacts\/team\.vcf/g)||[]).length,1);
    }
    assert.doesNotMatch(html,/\{\{/);
    assert.match(html,/Design &amp; &lt;planning&gt;/);
    assert.doesNotMatch(html,/\/admin\/outreach\/|<script/i);
    const ids=[...html.matchAll(/src="cid:([^"]+)"/g)];
    assert.ok(ids.length>=3);
    for(const [,id] of ids)assert.ok(message.includes('Content-ID: <'+id+'>'));
  }
  assert.doesNotMatch(unpack(letterMime({...demo(),signature:'none'},[])),/Content-ID|text\/html/);
});

test('Private draft workflows use isolated storage and a fake mailbox only',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await migrate(db);await seed(db);
  const api=(config,origin,fetcher)=>businessMail(db,null,origin,config,grant,fetcher);
  const invoke=mail=>(action,cmd={},p=local,resources)=>mail.handle(p,'',{...cmd,action:'mail.draft'+action},resources);
  let calls=0;
  const noNetwork=async()=>{calls++;throw new Error('Unexpected request')};
  const post=invoke(api(env,staging,noNetwork));
  const save=d=>post('Save',d);
  await t.test('Owner-only encrypted copies, attachment retention and optimistic concurrency',async()=>{
    const draft=demo();
    await assert.rejects(post('List',{},{...local,audience:'client'}),{status:403});
    await assert.rejects(post('Save',draft,{...local,email:'other@example.com'}),{status:403});
    for(const props of [{to:'a@example.com,b@example.com'},{subject:'Visit\r\nBcc: a@example.com'},
      {from:'other@example.com'},{signature:'external'},{files:[{...rawFile,name:'Visit.exe'}]}]){
      await assert.rejects(save({...draft,...props}),{status:400});
    }
    const d=await save({...draft,files:[rawFile]});
    assert.equal(d.files[0].size,pdf.length);
    const stored=(await db.query('SELECT envelope,contents FROM bd_letters WHERE id=$1',[d.id])).rows[0];
    assert.doesNotMatch(JSON.stringify(stored),/Studio visit|planning|Visit\.pdf|example\.com/);
    assert.equal((await post('List')).rows[0].count,1);
    assert.equal((await post('Open',ref(d))).text,draft.text);
    const before=await post('Review',ref(d));
    assert.equal(before.mode,'practice');
    const edited=await save({...d,from:identities[1].email,signature:identities[2].key,to:identities[2].email});
    assert.equal(edited.files[0].name,rawFile.name);
    await assert.rejects(save(d),{status:409});
    await assert.rejects(post('Remove',{...ref(d),confirm:true}),{status:409});
    await assert.rejects(post('Simulate',{...ref(d),...before,confirm:true}),{status:409});
    const review=await post('Review',ref(edited));
    const decision={...ref(edited),...review,confirm:true};
    await assert.rejects(post('Simulate',{...decision,expires:1}),{status:409});
    await assert.rejects(post('Simulate',{...decision,confirm:false}),{status:409});
    await assert.rejects(post('Deliver',decision),{status:403});
    await assert.rejects(invoke(api(prod,staging,noNetwork))('Deliver',decision),{status:403});
    assert.deepEqual(await post('Simulate',decision),{simulated:true});
    assert.equal((await post('List')).rows.length,1);
    await post('Remove',{...ref(edited),confirm:true});
    assert.equal((await post('List')).rows.length,0);
    assert.equal(calls,0);
  });
  await t.test('Paused contacts cannot be sent mail even when the hold follows review',async()=>{
    const d=await save({...demo(),to:'paused@example.com'});
    const decision={...ref(d),...await post('Review',ref(d)),confirm:true};
    await db.query("INSERT INTO bd_suppressions(address_key,reason) VALUES ($1,'Hold')",[hash('outreach:'+d.to)]);
    await assert.rejects(post('Review',ref(d)),{status:409});
    await assert.rejects(post('Simulate',decision),{status:409});
  });
  await t.test('Gmail draft browsing and copying are read only, preserve opt-out and PDFs, reject stale imports and extra recipients',async()=>{
    const m={id:'abcdef1234567890',threadId:'abcdef1234567891',labelIds:['DRAFT'],internalDate:String(Date.now()),
      payload:{mimeType:'multipart/mixed',headers:[{name:'To',value:'Studio <studio@example.com>'},
        {name:'Subject',value:'Design visit'},{name:'From',value:identities[0].email}],
        parts:[{mimeType:'text/plain',body:{data:Buffer.from(['A visit','','Team Terranode','Bespoke Construction',identities[0].email,...identities.slice(1).map(i=>i.name),'Sample address','To opt out reply STOP'].join('\n')).toString('base64url')}},
          {mimeType:'application/pdf',filename:'File.pdf',body:{size:pdf.length,data:pdf.toString('base64url')}}]}};
    const id='r-testonly',methods=[];
    const gmail=invoke(api(env,staging,async(url,opts)=>{
      methods.push(opts.method);
      if(url.includes('/drafts?'))return ok({drafts:[{id}],nextPageToken:'next'});
      assert.ok(url.includes('/drafts/'+id+'?'));
      return ok({id,message:m});
    }));
    const {rows:[source],cursor}=await gmail('Gmail',{query:'Design'});
    assert.equal(cursor,'next');
    const imported=await gmail('Import',{source});
    assert.equal(imported.text,'A visit');
    assert.equal(imported.signature,'info');
    assert.match(imported.footer,/To opt out/);
    const original={...demo(),...imported,footer:'tampered'};
    m.payload.headers.push({name:'Cc',value:'other@example.com'});
    await assert.rejects(gmail('Import',{source}),{status:409});
    m.payload.headers.pop();
    await assert.rejects(gmail('Save',{...original,source:{...source,version:'stale'}}),{status:409});
    const copy=await gmail('Save',original);
    assert.equal(copy.footer,imported.footer);
    assert.equal(copy.files[0].size,pdf.length);
    assert.equal((await gmail('Import',{source})).id,copy.id);
    await gmail('Remove',{...ref(copy),confirm:true});
    assert.deepEqual([...new Set(methods)],['GET']);
  });
  await t.test('Simulated transport verifies From, fresh owner, final confirmation and duplicate protection',async()=>{
    let accepted=false,uncertain=false;
    const sent=[];
    const mock=async(url,opts)=>{
      if(url.includes('/settings/sendAs?'))return ok({sendAs:accepted?[{sendAsEmail:identities[1].email,verificationStatus:'accepted'}]:[]});
      sent.push({url,method:opts.method,message:unpack(JSON.parse(opts.body).raw)});
      if(uncertain)throw new Error('test timeout');
      return ok({id:'abc',threadId:'abcdef0123456789'});
    };
    const send=invoke(api(prod,live,mock));
    const disabled=invoke(api({...prod,BUSINESS_DRAFT_DELIVERY:''},live,mock));
    const create=()=>send('Save',{...demo(),from:identities[1].email,files:[rawFile]});
    const d=await create();
    assert.equal((await disabled('Review',ref(d))).mode,'review');
    await assert.rejects(disabled('Deliver',ref(d)),{status:403});
    await assert.rejects(send('Review',ref(d)),{status:409});
    accepted=true;
    const decision={...ref(d),...await send('Review',ref(d)),confirm:true};
    await assert.rejects(send('Deliver',{...decision,proof:'wrong'}),{status:409});
    await assert.rejects(send('Deliver',decision,{...local,authTime:0}),{status:428});
    assert.equal(sent.length,0);
    assert.deepEqual(await send('Deliver',decision),{sent:true});
    await assert.rejects(send('Deliver',decision),{status:409});
    assert.equal(sent.length,1);
    assert.match(sent[0].url,/\/messages\/send$/);
    assert.equal(sent[0].method,'POST');
    assert.ok(sent[0].message.includes('<'+d.from+'>')&&sent[0].message.includes(pdf.toString('base64')));
    uncertain=true;
    const next=await create(),retry={...ref(next),...await send('Review',ref(next)),confirm:true};
    await assert.rejects(send('Deliver',retry),{status:502});
    await assert.rejects(send('Deliver',retry),{status:409});
    assert.equal(sent.length,2);
  });
});
