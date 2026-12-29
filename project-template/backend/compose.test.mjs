import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {businessMail,mailbox} from './business-mail.mjs';
import {migrate,one} from './database.mjs';
import {attachments,driveFiles,readDriveResponse,cacheDeck,deckIds} from './outreach-files.mjs';
import {driveId,maxBytes} from './attachment-rules.mjs';
import {localAuth} from './test-data.mjs';
import {draftMime} from './draft-mime.mjs';
const owner=localAuth.local({audience:'owner'},{});
const grant={sender:async()=>({subject:owner.subject,version:'v1'}),access:async()=>({token:'mock'})};
const pdf=Buffer.from('%PDF-1.7 demo bytes');
const upload={source:'device',name:'Café plan.pdf',data:pdf.toString('base64')};
const file={id:'abc12345DEFG',name:'Studio',version:'4',capabilities:{canDownload:true},mimeType:'application/vnd.google-apps.document'};
const response=data=>({ok:true,json:async()=>data});
const message='1234aabbccdd',thread='111123453333';

test('Drive uses only confirmed Google file IDs, checks download rights and rechecks the exact source version',async()=>{
  assert.equal(driveId('https://drive.google.com/file/d/'+file.id+'/view'),file.id);
  assert.equal(driveId('https://docs.google.com/document/d/'+file.id+'/edit'),file.id);
  assert.equal(driveId('https://drive.google.com.example.org/file/d/'+file.id+'/view'),undefined);
  assert.ok(deckIds(file.id).every(x=>!x));
  let downloads=0,version='4';
  const drive=driveFiles(async path=>{
    if(path.startsWith('files?'))return {files:[file,{...file,trashed:true},{...file,capabilities:{canDownload:false}}]};
    if(path==='files/'+file.id+'/export?mimeType=application%2Fpdf'){downloads++;return pdf}
    assert.ok(path.startsWith('files/'+file.id+'?fields='));
    return {...file,version};
  });
  const list=await drive.search({query:"O'Brien"});
  assert.deepEqual(list,[{source:'drive',id:file.id,name:'Studio.pdf',version:'4',size:null}]);
  const [item]=await attachments(list,{drive});
  assert.deepEqual(item.bytes,pdf);
  assert.equal(item.type,'application/pdf');
  version='5';
  await assert.rejects(attachments(list,{drive}),{status:409});
  assert.equal(downloads,1);
  await assert.rejects(drive.details('../files?fields=*'),{status:400});
  await assert.rejects(readDriveResponse(new Response(pdf),pdf.length-1),{status:413});
});
test('multipart drafts use the requested recipient and actual bytes, rejecting header injection and excess uploads',async()=>{
  const files=await attachments([upload]);
  const body={to:'studio@example.org',subject:'Café project',text:'Studio',files,marker:'X-Terranode-Draft',id:'test'};
  const raw=Buffer.from(draftMime(body),'base64url').toString();
  assert.match(raw,/^To: studio@example.org\r\n/);
  assert.match(raw,/multipart\/mixed/);
  assert.ok(raw.includes(pdf.toString('base64'))&&raw.includes('Caf%C3%A9%20plan.pdf'));
  for(const field of ['subject','to'])assert.throws(()=>draftMime({...body,[field]:'hi\r\nBcc: u@example.org'}));
  for(const name of ['x.exe','../x.txt','test.pdf\r\nCc: a.pdf','invoice.pdf\u202e.exe'])
    await assert.rejects(attachments([{...upload,name}]));
  await assert.rejects(attachments([upload,upload]));
  await assert.rejects(attachments(Array(11).fill(upload)));
  await assert.rejects(attachments([{...upload,data:Buffer.alloc(maxBytes+4).toString('base64')}]));
});
test('existing Gmail attachments reopen on a recipient-free copy and cannot silently vanish',async()=>{
  const row={id:'test',title:'Studio',original:'r-test',thread};
  const m={threadId:thread,id:message,labelIds:['DRAFT'],payload:{parts:[
    {mimeType:'text/plain',body:{data:Buffer.from('Hello').toString('base64url')}},
    {filename:'deck.pdf',body:{attachmentId:'file-abc',size:pdf.length}}]}};
  let writes=0;
  const client=mailbox(grant,'v1',async(url,opts)=>{
    if(url.endsWith('/messages/'+message+'/attachments/file-abc'))return response({data:pdf.toString('base64url')});
    if(opts.method==='GET')return response({id:row.original,message:m});
    assert.equal(opts.method,'POST');
    const raw=Buffer.from(JSON.parse(opts.body).message.raw,'base64url').toString();
    assert.doesNotMatch(raw,/^(to|bcc|cc):/mi);
    assert.ok(raw.includes(pdf.toString('base64')));
    writes++;
    return response({id:'r-newcopy',message:{id:'v2'}});
  },true);
  const form=await client.open(row);
  assert.equal(form.files.length,1);
  assert.equal(form.files[0].name,'deck.pdf');
  assert.ok(!JSON.stringify(form).includes('file-abc'));
  await assert.rejects(client.save(row,{...form,files:undefined},async()=>{}),{status:409});
  await client.save(row,form,async()=>{});
  assert.equal(writes,1);
});
test('owner-only attachment update retains the original MIME entity and blocks stale, swapped and multi-recipient drafts',async()=>{
  const row={id:'tracked',original:'r-original',thread};
  const payload='Content-Type: multipart/related; boundary="old"\r\n\r\n--old\r\nContent-Type: text/html\r\n\r\n<h2>Café</h2>\r\n--old--';
  const original=Buffer.from('To: studio@example.org\r\nSubject: Keep title\r\nMIME-Version: 1.0\r\n'+payload);
  const headers=[{name:'To',value:'Studio <studio@example.org>'},{name:'Subject',value:'Keep title'}];
  const draft={id:row.original,message:{threadId:thread,id:message,labelIds:['DRAFT'],payload:{headers,parts:[{filename:'Plans.pdf',body:{size:452}}]},raw:original.toString('base64url')}};
  let writes=0;
  const client=mailbox(grant,'v1',async(url,options)=>{
    if(options.method==='GET')return response(draft);
    assert.equal(options.method,'PUT');
    assert.equal(new URL(url).pathname,'/gmail/v1/users/me/drafts/r-original');
    const m=JSON.parse(options.body).message;
    assert.equal(m.threadId,thread);
    const bytes=Buffer.from(m.raw,'base64url');
    assert.ok(bytes.includes(Buffer.from(payload)));
    assert.ok(bytes.includes('To: studio@example.org\r\nSubject: Keep title\r\n'));
    assert.ok(bytes.includes(pdf.toString('base64')));
    writes++;
    return response({id:row.original,message:{id:'updated',threadId:thread}});
  },true);
  const current=await client.target(row);
  const form={to:current.to,confirm:true,files:[upload],version:current.version};
  const update=body=>client.attach(row,body,fn=>fn());
  await assert.rejects(update({...form,confirm:false}),{status:409});
  await assert.rejects(update({...form,to:'another@example.org'}),{status:409});
  await assert.rejects(update({...form,files:[{...upload,name:'Plans.pdf'}]}),{status:400});
  await assert.rejects(update({...form,version:'stale'}),{status:409});
  assert.equal(await update(form),'updated');
  headers[0].value='another@example.org, Studio <studio@example.org>';
  await assert.rejects(update(form),{status:409});
  headers[0].value='Studio <studio@example.org>';
  headers.push({name:'Cc',value:'elsewhere@example.org'});
  await assert.rejects(update(form),{status:409});
  assert.equal(writes,1);
});

test('owner can prepare one threaded Gmail reply, without sending, contacting holds or scanning bodies',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);
    await db.query("INSERT INTO owner_passkey VALUES (1,$1,'x','x','x',0,now())",[owner.subject]);
    await db.query("INSERT INTO business_grant(id,version,sealed) VALUES (1,'v1','test')");
    const to='studio@example.org',subject='Re: A new project';
    const headers=Object.entries({From:'Studio <'+to+'>',Subject:'A new project','Message-ID':'<hello@studio.test>'}).map(([name,value])=>({name,value}));
    let writes=0;
    const api=businessMail(db,null,null,{OPERATIONS_MODE:'admin-production'},grant,async(url,opts)=>{
      const path=new URL(url);
      if(opts.method==='GET'){
        if(path.pathname.endsWith('/messages')){
          assert.equal(path.searchParams.get('labelIds'),'INBOX');
          return response({messages:[{id:message}]});
        }
        assert.equal(path.searchParams.get('format'),'metadata');
        return response({id:message,threadId:thread,labelIds:['INBOX'],payload:{headers}});
      }
      assert.equal(opts.method,'POST');assert.ok(path.pathname.endsWith('/drafts'));
      const msg=JSON.parse(opts.body).message;
      assert.equal(msg.threadId,thread);
      const mime=Buffer.from(msg.raw,'base64url').toString();
      assert.match(mime,/In-Reply-To: <hello@studio.test>/);
      assert.match(mime,/References: <hello@studio.test>/);
      writes++;return response({id:'r-newreply',message:{threadId:thread,id:message}});
    });
    const action={action:'mail.inbox',query:'Studio'};
    for(const audience of ['client','vendor','portal'])await assert.rejects(api.handle({audience},'',action),{status:403});
    const {rows}=await api.handle(owner,'',action);
    assert.equal(rows[0].to,to);
    const draft={action:'mail.compose',request:crypto.randomUUID(),to,subject,text:'Here is our deck.',files:[upload],reply:message,confirm:true};
    await assert.rejects(api.handle(owner,'',{...draft,to:'someone@example.org'}),{status:409});
    await assert.rejects(api.handle(owner,'',{...draft,confirm:false}),{status:400});
    await assert.rejects(api.handle(owner,'',{action:'mail.send'}),{status:400});
    const result=await api.handle(owner,'',draft);
    assert.ok(result.link.endsWith(thread));
    await assert.rejects(api.handle(owner,'',draft),{status:409});
    await db.query("INSERT INTO bd_relationships VALUES ('r','hold',$1,now())",[JSON.stringify({stage:'Hold',email:to})]);
    await assert.rejects(api.handle(owner,'',{...draft,request:crypto.randomUUID()}),{status:409});
    assert.equal(writes,1);
    assert.equal((await one(db,'SELECT busy FROM bd_compositions')).busy,false);
    await assert.rejects(cacheDeck(db,owner,{key:'pdf1',data:upload.data}),{status:400});
  }finally{await db.close()}
});
