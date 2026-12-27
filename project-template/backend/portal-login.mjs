import {post,portalChanged} from './request.mjs';
import {loginContext,memberDestination} from './login-context.mjs';

const setup=document.body.dataset.step==='invite';
const context=loginContext(location.pathname,location.search);
const namedInvite=setup&&['client','vendor'].includes(new URLSearchParams(location.search).get('role'));
const invite=setup?location.hash.slice(1):'';
const quotePage=new URLSearchParams(location.search).has('quote');
const proposal=!setup&&context.role==='client'&&/^#proposal=[\w-]{43}(?:&pick=[\w%-]+)?$/.test(location.hash)
  ?location.hash.slice(10):'';
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const original=location.pathname+location.search;
const entry=document.querySelector('#entry');
const team=document.querySelector('#team-access');
const roles=document.querySelector('.node-roles');
const descriptions={
  client:'Your projects, schedule, quotes and invoices in one place.',
  vendor:'Your assigned work, schedule and invoices in one place.'
};
let teamStarted=false,googleReady,googleConfig;
const destination=role=>setup?'/'+role:memberDestination(context,role);
const invitation=()=>setup?{invite,email:entry.querySelector('#email').value,
  code:entry.querySelector('#setup-code').value}:{};
const remember=()=>entry.querySelector('#remember')?.checked===true;
const open=url=>{
  portalChanged();
  location.replace(proposal&&url.startsWith('/client')?'/proposal#'+proposal:url);
};
const errorText=(err,area)=>{
  if(setup&&err.status===403&&entry.querySelector('#member-form')){
    area.textContent='Check your invited email and Google account. Open the newest invitation and use its matching setup code. Earlier links stop working when replaced.';
    return;
  }
  area.textContent=[403,412,429,503].includes(err.status)?err.message:'Sign-in could not finish. Please try again.';
};

function googleScript(){
  return googleReady??=new Promise((resolve,reject)=>{
    if(window.google?.accounts?.id)return resolve(window.google);
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';
    script.async=true;
    script.onload=()=>resolve(window.google);
    script.onerror=()=>reject(Error('Google sign-in could not load. Use an email code.'));
    document.head.append(script);
  });
}

function codeView(role,email){
  // Keep first-use details only in this page while the member corrects a typo.
  const previous={email,code:setup?entry.querySelector('#setup-code').value:'',remember:remember()};
  entry.innerHTML=`<p id="portal-guide">Check <strong></strong> for a six-digit code. It expires in 10 minutes.</p>
    <form id="verify-code"><label>Sign-in code<input id="email-code" type="text" inputmode="numeric"
      autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
      <button type="submit">Open my workspace</button></form>
    <p role="alert"></p>
    <button id="another-way" class="secondary" type="button">Change email or request a new code</button>`;
  entry.querySelector('strong').textContent=email;
  const retry=entry.querySelector('#another-way'),code=entry.querySelector('#email-code');
  retry.onclick=()=>{memberForm(role,previous);entry.querySelector('#email').focus()};
  const form=entry.querySelector('#verify-code'),error=entry.querySelector('[role=alert]');
  const button=form.querySelector('button');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    button.disabled=retry.disabled=code.readOnly=true;
    error.textContent='';
    try{
      const result=await post('/auth/portal/email/verify',{code:code.value});
      if(form===entry.querySelector('#verify-code')&&!entry.hidden)open(result.url);
    }catch(err){
      errorText(err,error);
      button.disabled=retry.disabled=code.readOnly=false;
      code.select();
    }
  };
  code.oninput=()=>{if(/^[0-9]{6}$/.test(code.value))form.requestSubmit()};
  code.onpaste=event=>{
    const digits=event.clipboardData?.getData('text').replace(/[\s-]/g,'');
    if(!/^[0-9]{6}$/.test(digits))return;
    event.preventDefault();code.value=digits;form.requestSubmit();
  };
  code.focus();
}

async function memberGoogle(role){
  const area=entry.querySelector('#member-google'),error=entry.querySelector('[role=alert]');
  const current=()=>!entry.hidden&&entry.querySelector('#member-google')===area;
  try{
    googleConfig??=await fetch('/auth/portal/config').then(r=>r.json());
    if(!current())return;
    if(!googleConfig.google){area.hidden=true;return}
    await googleScript();
    if(!current())return;
    const started=await post('/auth/portal/google/start',{
      kind:role,next:destination(role),remember:false});
    if(!current())return;
    window.google.accounts.id.initialize({client_id:started.clientId,nonce:started.nonce,
      callback:async response=>{
        const form=entry.querySelector('#member-form');
        if(!form||form.inert||!current()||setup&&!form.reportValidity())return;
        form.inert=true;
        error.textContent='';
        try{
          const result=await post('/auth/portal/google',{
            credential:response.credential,remember:remember(),...invitation()});
          if(!current())return;
          if(result.url)open(result.url);
          else if(result.step==='code')codeView(role,result.email);
        }catch(err){
          if(!current())return;
          // Every callback consumes its challenge, including a rejected login.
          // Replace only the Google button so the invitation stays in memory.
          errorText(err,error);
          area.textContent='Preparing Google sign-in…';
          await memberGoogle(role);
        }finally{form.inert=false}
      }});
    area.textContent='';
    window.google.accounts.id.renderButton(area,{theme:'outline',size:'large',shape:'rectangular',
      text:'continue_with',width:Math.min(360,area.clientWidth||360)});
  }catch(err){
    if(!current())return;
    googleReady=undefined;area.hidden=true;
    if(!error.textContent)error.textContent='Google sign-in is unavailable. You can still use email.';
  }
}

function memberForm(role,previous){
  const kind=role==='vendor'?'vendor':'client';
  previous??=setup?{email:entry.querySelector('#email')?.value||'',
    code:entry.querySelector('#setup-code')?.value||'',remember:remember()}:null;
  const guide=setup?(namedInvite?(kind==='client'?'Client access. ':'Vendor access. '):'')+
    'Enter your email and the setup code Terranode shared separately.':descriptions[kind];
  entry.innerHTML=`<p id="portal-guide">${guide}</p>
    <form id="member-form">
      ${setup?`<fieldset class="invite-fields">
        ${namedInvite?'':'<label>Access for<select id="kind"><option value="client">Client</option><option value="vendor">Vendor</option></select></label>'}
        <label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>
        <label>Setup code<input id="setup-code" autocomplete="off" autocapitalize="characters"
          spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" required></label>
      </fieldset>`:''}
      <div id="member-google" role="group" aria-label="Sign in with Google">Loading Google sign-in…</div>
      <div class="email-access">
        <span class="alternative">or</span>
        ${setup?'':`<label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>`}
        <button type="submit">Email me a sign-in code</button>
      </div>
      <label class="remember"><input type="checkbox" id="remember">Remember me for up to 30 days</label>
    </form><p role="alert"></p>`;
  if(setup){
    const picker=entry.querySelector('#kind'),code=entry.querySelector('#setup-code');
    if(picker){
      picker.value=kind;
      picker.onchange=event=>memberForm(event.target.value);
    }
    code.value=previous.code;
    code.oninput=()=>code.setCustomValidity(!code.value||/^[a-f0-9]{16}$/i.test(code.value.replace(/[\s-]/g,''))?
      '':'Use the 16-character setup code Terranode shared separately.');
    code.oninput();
  }
  if(previous){
    entry.querySelector('#email').value=previous.email;
    entry.querySelector('#remember').checked=previous.remember;
  }
  const error=entry.querySelector('[role=alert]'),form=entry.querySelector('#member-form');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(form.inert||!form.reportValidity())return;
    form.inert=true;error.textContent='';
    try{
      const result=await post('/auth/portal/email/start',{
        kind,next:destination(kind),remember:remember(),...invitation(),
        email:entry.querySelector('#email').value});
      if(form===entry.querySelector('#member-form')&&!entry.hidden)codeView(kind,result.email);
    }catch(err){errorText(err,error)}finally{form.inert=false}
  };
  memberGoogle(kind);
}

function choose(role){
  const owner=role==='team';
  if(owner&&(proposal||quotePage)){location.replace('/login?role=team');return}
  document.body.dataset.access=role;
  document.querySelector('.team-word').textContent=role+'.';
  for(const option of roles.querySelectorAll('input'))option.checked=option.value===role;
  team.hidden=!owner;entry.hidden=owner;
  document.title=(owner?'Team':role==='client'?'Client':'Vendor')+' access · Node login | Terranode';
  const url=role===context.role?original:'/login?role='+role;
  if(location.pathname+location.search!==url)history.replaceState(null,'',url);
  if(!owner){memberForm(role);return}
  if(teamStarted)return;
  teamStarted=true;
  const script=document.createElement('script');
  script.src='/login.js';
  script.onerror=()=>{document.querySelector('#google').textContent='Team sign-in could not load.'};
  document.head.append(script);
}

if(!setup){roles.onchange=event=>choose(event.target.value);choose(context.role)}
else if(/^[\w-]{43}$/.test(invite))memberForm(context.role==='vendor'?'vendor':'client');
else entry.innerHTML='<p>Reopen the newest invitation in your email. Reloading this page clears the private link.</p><a href="/login?role='+
  (context.role==='vendor'?'vendor':'client')+'">Already have access? Sign in</a>';
