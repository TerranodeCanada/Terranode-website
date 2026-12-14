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
    document:{title:'Terranode',body:{dataset:{page}},cookie:'',referrer:'https://example.org/private?email=private@example.test',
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
console.log('PASS: analytics consent, private routes, redacted URLs, one configuration, one enquiry start and no implied conversion.');
