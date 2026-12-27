import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {pages} from './pages.mjs';

test('Vendor can complete an invitation by email when Google is unavailable, including a typo and a retry',async()=>{
  const {scripts}=await pages(false,true,true,true);
  const attempts=[],opened=[];
  const retry={},resend={},button={},form={querySelector:()=>button,requestSubmit:()=>form.onsubmit({preventDefault(){}})};
  const code={focus(){},select(){}};
  const nodes={'#member-form':{reportValidity:()=>true,querySelector:key=>nodes[key]},'#portal-guide':{},'#member-google':{},'#verify-code':form,
    '#resend-code':resend,'[type=submit]':{focus(){}},'#remember':{},'[role=alert]':{},
    '#email-code':code,'#another-way':retry,strong:{}};
  const entry={querySelector:key=>nodes[key]};
  const document={body:{dataset:{step:'invite'}},querySelector:key=>key==='#entry'?entry:null};
  const location={hash:'#'+'b'.repeat(43),pathname:'/invite',search:'?role=vendor',replace:url=>opened.push(url)};
  const fetch=async(path,req)=>{
    if(path.endsWith('/config'))throw Error('Network unavailable');
    const body=JSON.parse(req.body);attempts.push(body);
    if(path.endsWith('/start'))return {ok:true,json:()=>({step:'code'})};
    if(body.code==='123456')return {ok:true,json:()=>({url:'/vendor'})};
    return {ok:false,status:403,json:()=>({error:'Check the code and try again.'})};
  };
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  runInNewContext(scripts.portalLogin,{location,history:{replaceState(){}},document,window:{},fetch,URLSearchParams});
  await tick();
  assert.match(entry.innerHTML,/Email me a 6-digit code/);
  assert.doesNotMatch(entry.innerHTML,/<details|setup.code|type="email"|Access for/i);
  assert.equal(attempts.length,0);
  nodes['#remember'].checked=true;
  await nodes['#member-form'].onsubmit({preventDefault(){}});
  assert.deepEqual(attempts[0],{kind:'vendor',next:'/vendor',remember:true,invite:location.hash.slice(1)});
  assert.equal(nodes.strong.textContent,'your inbox');
  nodes['#remember'].checked=false;
  retry.onclick();
  assert.equal(nodes['#remember'].checked,true);
  await nodes['#member-form'].onsubmit({preventDefault(){}});
  await resend.onclick();
  assert.deepEqual(attempts[2],attempts[0]);
  code.value='123';code.oninput();assert.equal(attempts.length,3);
  code.value='654321';code.oninput();code.oninput();await tick();
  assert.deepEqual(opened,[]);assert.equal(attempts.length,4);assert.equal(code.readOnly,false);
  code.onpaste({clipboardData:{getData:()=> '123 456'},preventDefault(){}});
  await tick();
  assert.deepEqual(opened,['/vendor']);assert.deepEqual(attempts.at(-1),{code:'123456'});
});
