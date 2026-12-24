import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {routeLegacyFormTest} from './legacy-form-test-route.mjs';

const script=readFileSync(new URL('../dist/portal-redirect.js',import.meta.url),'utf8');
function redirect(pathname,search=''){
  let result;
  runInNewContext(script,{URL,URLSearchParams,location:{pathname,search,replace:value=>{result=value}}});
  return result&&new URL(result);
}
const start=redirect('/start.html','?project=atithi&service=preconstruction&call=1&email=private%40example.com');
assert.equal(start.origin,'https://portal.terranode.ca');
assert.equal(start.pathname,'/connect');
assert.equal(start.searchParams.get('project'),'atithi');
assert.equal(start.searchParams.get('service'),'preconstruction');
assert.equal(start.searchParams.get('call'),'1');
assert.equal(start.searchParams.has('email'),false);
assert.equal(redirect('/start.html','?project=https%3A%2F%2Fevil.example').searchParams.has('project'),false);
assert.equal(redirect('/trade-partner.html').searchParams.get('type'),'vendor');
assert.equal(redirect('/change-request.html').searchParams.get('type'),'change');
assert.equal(redirect('/team.html').pathname,'/login');
assert.equal(redirect('/projects'),undefined);
for(const file of readdirSync(new URL('../dist/',import.meta.url)).filter(name=>name.endsWith('.html'))){
  const html=readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
  if(!html.includes('<header class="mast">'))continue;
  assert.ok(html.includes('<a href="https://portal.terranode.ca/connect?inbox=1">My enquiries</a>'),`${file}: enquiry profile link`);
  assert.ok(html.includes('<a href="https://portal.terranode.ca/portal/login">Client &amp; vendor portal</a>'),`${file}: project portal link`);
  assert.ok(html.includes('>Node login</a>'),`${file}: Node login label`);
  assert.ok(!html.includes('>Team login</a>'),`${file}: retired team login label`);
}
let intercepted;
const local='http://127.0.0.1:4317/';
const route=(url,method='GET')=>({request:()=>({url:()=>url,method:()=>method}),fulfill:async response=>{intercepted=response}});
assert.equal(await routeLegacyFormTest(route('https://portal.terranode.ca/connect?call=1&project=atithi'),local),true);
assert.equal(intercepted.headers.location,local+'start.html?project=atithi&call=1');
assert.equal(await routeLegacyFormTest(route(local+'portal-redirect.js'),local),true);
assert.equal(intercepted.status,200);
assert.equal(await routeLegacyFormTest(route(local+'projects'),local),false);
await assert.rejects(()=>routeLegacyFormTest(route('https://portal.terranode.ca/connect','POST'),local));
console.log('PASS: legacy form addresses route to the matching private portal without forwarding personal query data.');

// Run the actual public enhancement with the smallest possible browser stub.
// Neither the labels nor the destination host can come from a server URL.
const navScript=readFileSync(new URL('../dist/node-navigation.js',import.meta.url),'utf8');
for(const [workspace,label,enquiry] of [
  ['team','Operating Hub','/admin/enquiries'],['client','My projects','/connect?inbox=1'],
  ['vendor','My work','/connect?inbox=1'],[null,'Node login'],['https://example.org','Node login']
]){
  const face={textContent:'Node login'},link={querySelector:()=>face,after:node=>{node.isConnected=true}};
  const extra={remove(){this.isConnected=false},querySelector:()=>null};
  const events={};
  const document={querySelectorAll:()=>[link],querySelector:()=>link,createElement:()=>extra,addEventListener(){}};
  const window={addEventListener:(type,fn)=>events[type]=fn};
  const fetch=async(url,options)=>{
    assert.equal(url,'https://portal.terranode.ca/api/navigation');
    assert.equal(options.credentials,'include');
    assert.equal(options.cache,'no-store');
    return {ok:true,json:async()=>({workspace})};
  };
  await runInNewContext(navScript,{window,document,fetch,AbortController,clearTimeout,setTimeout});
  assert.equal(face.textContent,label);
  assert.equal(extra.isConnected,!!enquiry);
  if(enquiry)assert.equal(extra.href,'https://portal.terranode.ca'+enquiry);
  events.pagehide();
  assert.equal(face.textContent,'Node login');
  assert.equal(extra.isConnected,false);
}
console.log('PASS: all workspace labels, safe fallback and page history cleanup.');
