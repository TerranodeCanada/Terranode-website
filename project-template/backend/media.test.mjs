import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {request} from 'node:http';
import {pages} from './pages.mjs';
import {service} from './http.mjs';

test('hosted pages reuse original brand files without exposing the filesystem or workspace',async t=>{
  const content=await pages(false,true,true,true);
  const login=content.google['/login'];
  const {admin,portal}=content.scripts;
  // Keep the private editor out of client and vendor page payloads.
  const inlineStyle=page=>page.match(/<style>([^]*?)<\/style>/)[1];
  const team=inlineStyle(content.admin),member=inlineStyle(content.portal),quote=inlineStyle(content.proposal);
  for(const rule of ['.estimate-pricing','.vendor-grid','.invoice-paper','.offer-summary'])assert(team.includes(rule),rule);
  for(const rule of ['.vendor-grid','.invoice-paper','.offer-summary'])assert(member.includes(rule),rule);
  assert(quote.includes('.offer-summary'));
  assert(!member.includes('.estimate-pricing')&&!member.includes('.access-rights'));
  assert(!quote.includes('.vendor-grid')&&!quote.includes('.estimate-pricing'));
  assert(member.length<team.length/2&&quote.length<team.length/4);
  const references=[login,admin,portal,content.website,content.privacy,content.proposal,...Object.values(content.scripts)];
  for(const body of references)assert.doesNotMatch(body,/data:(?:image|font)\//);
  const origin='https://staging.example';
  // No login provider or database is available. Only the public design files can succeed.
  const server=service({origin,adminOnly:true,auth:null,pages:content});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  function visit(path,method='GET'){
    return new Promise((resolve,reject)=>{
      const req=request({hostname:'127.0.0.1',port:server.address().port,headers:{host:'staging.example'},path,method},res=>{
        const chunks=[];
        res.on('data',chunk=>chunks.push(chunk));
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
      });
      req.on('error',reject);
      req.end();
    });
  }
  const sheet=login.match(/rel="stylesheet" href="([^"]+)"/)[1];
  const css=await visit(sheet);
  assert.equal(css.status,200);
  assert.doesNotMatch(css.body.toString(),/data:/);
  references.push(css.body.toString());
  const paths=new Set(references.flatMap(body=>body.match(/\/assets\/brand\/[\w.-]+/g)||[]));
  assert.deepEqual(new Set([...paths,sheet]),new Set(content.assets.keys()));
  const mime={js:'text/javascript',jpg:'image/jpeg',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2'};
  for(const path of paths){
    const {status,headers,body}=await visit(path);
    assert.equal(status,200,path);
    assert.equal(headers['content-type'],mime[path.split('.').at(-1)]);
    assert.equal(headers['content-length'],String(body.length));
    assert.equal(headers['cache-control'],'public, max-age=31536000, immutable');
    assert.equal(headers['set-cookie'],undefined);
    assert.equal(headers['cross-origin-resource-policy'],'same-origin');
    assert.deepEqual(body,Buffer.from(content.assets.get(path).bytes));
  }
  for(const cover of ['welcome-1600','atithi-1-1600','raju-albion-daylight-1600']){
    const path=[...paths].find(p=>p.includes('/'+cover+'-'));
    assert.ok(path&&admin.includes(path)&&portal.includes(path));
    const original=await readFile(new URL('../../dist/assets/'+cover+'.jpg',import.meta.url));
    assert.deepEqual((await visit(path)).body,original);
    const head=await visit(path,'HEAD');
    assert.equal(head.status,200);
    assert.equal(head.body.length,0);
    assert.equal(head.headers['content-length'],String(original.length));
  }
  for(const path of ['/assets/brand/admin.js','/assets/welcome-1600.jpg','/assets/brand/unknown.woff2',
    '/assets/brand/node-welcome.webp','/admin.js','/portal.js','/draft']){
    const denied=await visit(path);
    assert.ok([403,404].includes(denied.status),path);
    assert.equal(denied.headers['cache-control'],'private, no-store');
  }
});
