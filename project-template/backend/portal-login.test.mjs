import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {pages} from './pages.mjs';

test('Vendor can complete an invitation by email when Google is unavailable, including a typo and a retry',async()=>{
  const {scripts}=await pages(false,true,true,true);
  const attempts=[],opened=[];
  const retry={},button={},form={querySelector:()=>button,requestSubmit:()=>form.onsubmit({preventDefault(){}})};
  const code={focus(){},select(){}};
  const nodes={'#member-form':{reportValidity:()=>true},'#member-google':{},'#verify-code':form,
    '#setup-code':{setCustomValidity(){}},'#email':{focus(){}},'#remember':{},'[role=alert]':{},
    '#email-code':code,'#another-way':retry,strong:{}};
  const entry={querySelector:key=>nodes[key]};
  const document={body:{dataset:{step:'invite'}},querySelector:key=>key==='#entry'?entry:null};
  const location={hash:'#'+'b'.repeat(43),pathname:'/invite',search:'?role=vendor',replace:url=>opened.push(url)};
  const fetch=async(path,req)=>{
    if(path.endsWith('/config'))throw Error('Network unavailable');
    const body=JSON.parse(req.body);attempts.push(body);
    if(path.endsWith('/start'))return {ok:true,json:()=>({email:body.email})};
    if(body.code==='123456')return {ok:true,json:()=>({url:'/vendor'})};
    return {ok:false,status:403,json:()=>({error:'Check the code and try again.'})};
  };
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  runInNewContext(scripts.portalLogin,{location,history:{replaceState(){}},document,window:{},fetch,URLSearchParams});
  await tick();
  assert.match(entry.innerHTML,/Email me a sign-in code/);
  assert.doesNotMatch(entry.innerHTML,/<details/);
  const email='vendor@example.invalid';
  nodes['#email'].value=email;nodes['#setup-code'].value='1234-5678-90AB-CDEF';nodes['#remember'].checked=true;
  await nodes['#member-form'].onsubmit({preventDefault(){}});
  assert.equal(attempts[0].kind,'vendor');
  assert.equal(attempts[0].next,'/vendor');
  assert.ok(!entry.innerHTML.includes(email));
  nodes['#email'].value=nodes['#setup-code'].value='';nodes['#remember'].checked=false;
  retry.onclick();
  assert.equal(nodes['#email'].value,email);assert.equal(nodes['#setup-code'].value,attempts[0].code);
  assert.equal(nodes['#remember'].checked,true);
  await nodes['#member-form'].onsubmit({preventDefault(){}});
  code.value='123';code.oninput();assert.equal(attempts.length,2);
  code.value='654321';code.oninput();code.oninput();await tick();
  assert.deepEqual(opened,[]);assert.equal(attempts.length,3);assert.equal(code.readOnly,false);
  code.onpaste({clipboardData:{getData:()=> '123 456'},preventDefault(){}});
  await tick();
  assert.deepEqual(opened,['/vendor']);assert.deepEqual(attempts.at(-1),{code:'123456'});
});
