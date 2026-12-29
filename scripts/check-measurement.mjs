import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source=readFileSync(new URL('../dist/measurement.js', import.meta.url),'utf8');
function visit(page='start',origin='https://terranode.ca',consent='',privacy=false) {
  const events={},scripts=[],nodes={};
  const node=()=>({append(){},before(){},setAttribute(){},focus(){},addEventListener(k,f){events[this.id+':'+k]=f;}});
  const window={addEventListener(){}};window.top=window;
  const context=vm.createContext({window,URL,location:{origin,search:'?email=private@example.test'},navigator:{globalPrivacyControl:privacy},
    localStorage:{getItem(){return consent;},setItem(k,v){consent=v;}},
    document:{title:'Terranode',addEventListener(k,f){events['document:'+k]=f;},body:{dataset:{page}},cookie:'',referrer:'https://example.org/private?email=private@example.test',
      getElementById(k){return nodes[k];},createElement:node,head:{append(script){scripts.push(script.src);}},
      querySelector(k){if(k==='.hero')return null;return nodes[k]||=Object.assign(node(),{id:k});}}});
  vm.runInContext(source,context);
  return {scripts,events,calls:()=>Array.from(window.dataLayer||[],a=>Array.from(a)),allow:()=>events['measurement-choice:click']({target:{value:'yes'}})};
}
for(const t of [visit('team',undefined,'yes'),visit('start','http://localhost:4326','yes'),visit('index',undefined,'yes',true),visit('index',undefined,'no')])assert.equal(t.scripts.length,0);
const test=visit();
assert.equal(test.scripts.length,0);
test.allow();test.allow();
assert.equal(test.scripts.length,1);
const input=test.events['form.enquiry:input'];
input({isTrusted:false});input({isTrusted:true});input({isTrusted:true});
const calls=test.calls(), config=calls.filter(c=>c[0]==='config');
assert.equal(config.length,1);
assert.equal(config[0][2].page_location,'https://terranode.ca/start.html');
assert.equal(config[0][2].page_referrer,'https://example.org/');
assert.deepEqual(calls.filter(c=>c[0]==='event').map(c=>c[1]),['enquiry_start']);
assert.ok(!JSON.stringify(calls).includes('private@example.test'));
const service=visit('restaurant-construction');
const call='https://portal.terranode.ca/connect?call=1&project=private-project&email=private@example.test';
const click=(href,overrides={})=>service.events['document:click']({isTrusted:true,target:{closest:()=>new URL(href)},...overrides});
click(call);
assert.equal(service.calls().length,0);
service.allow();
click(call,{isTrusted:false});
click(call,{defaultPrevented:true});
click(call.replace('call=1','inbox=1'));
click(call.replace('connect','login'));
click(call.replace('.ca/', '.ca.example.org/'));
assert.equal(service.calls().filter(c=>c[0]==='event').length,0);
click(call);click(call);
assert.deepEqual(service.calls().filter(c=>c[0]==='event').map(c=>c[1]),['request_call_click']);
assert.doesNotMatch(JSON.stringify(service.calls()),/private-project|private@example|portal\.terranode/);
console.log('PASS: optional analytics, private routes, redacted URLs, one enquiry start and one call click without an implied conversion.');
