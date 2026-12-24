import './login-theme.mjs';
import {post,portalChanged} from './request.mjs';
import {loginContext,memberDestination} from './login-context.mjs';

const setup=document.body.dataset.step==='invite';
const context=loginContext(location.pathname,location.search);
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
  entry.innerHTML=`<p id="portal-guide">Enter the six-digit code sent to <strong></strong>.</p>
    <form id="verify-code"><label>Sign-in code<input id="email-code" type="text" inputmode="numeric"
      autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
      <button type="submit">Open my workspace</button></form>
    <button id="another-way" class="secondary" type="button">Start again</button><p role="alert"></p>`;
  entry.querySelector('strong').textContent=email;
  entry.querySelector('#another-way').onclick=()=>memberForm(role);
  entry.querySelector('#email-code').focus();
  const form=entry.querySelector('#verify-code'),error=entry.querySelector('[role=alert]');
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button');
    button.disabled=true;error.textContent='';
    try{open((await post('/auth/portal/email/verify',{code:entry.querySelector('#email-code').value})).url)}
    catch(err){errorText(err,error)}finally{button.disabled=false}
  };
}

async function memberGoogle(role){
  const area=entry.querySelector('#member-google'),error=entry.querySelector('[role=alert]');
  try{
    googleConfig??=await fetch('/auth/portal/config').then(r=>r.json());
    if(!googleConfig.google){
      area.hidden=true;
      const fallback=entry.querySelector('details');
      fallback.querySelector('summary').textContent='Sign in with an email code';
      fallback.open=true;
      return;
    }
    await googleScript();
    if(entry.querySelector('#member-google')!==area||entry.hidden)return;
    const started=await post('/auth/portal/google/start',{
      kind:role,next:destination(role),remember:false});
    window.google.accounts.id.initialize({client_id:started.clientId,nonce:started.nonce,
      callback:async response=>{
        const form=entry.querySelector('#member-form');
        if(!form||entry.hidden||entry.querySelector('#member-google')!==area||
          setup&&!form.reportValidity())return;
        error.textContent='';
        try{
          const result=await post('/auth/portal/google',{
            credential:response.credential,remember:remember(),...invitation()});
          if(result.url)open(result.url);
          else if(result.step==='code')codeView(role,result.email);
        }catch(err){errorText(err,error)}
      }});
    area.textContent='';
    window.google.accounts.id.renderButton(area,{theme:'outline',size:'large',shape:'rectangular',
      text:'continue_with',width:Math.min(360,area.clientWidth||360)});
  }catch(err){
    area.hidden=true;error.textContent=err.message;
    const fallback=entry.querySelector('details');
    fallback.querySelector('summary').textContent='Sign in with an email code';
    fallback.open=true;
  }
}

function memberForm(role){
  const kind=role==='vendor'?'vendor':'client';
  const previous=setup?{email:entry.querySelector('#email')?.value||'',
    code:entry.querySelector('#setup-code')?.value||'',remember:remember()}:null;
  entry.innerHTML=`<p id="portal-guide">${setup?'Open the invitation sent to your email.':descriptions[kind]}</p>
    <form id="member-form">
      ${setup?`<fieldset class="invite-fields">
        <label>Access for<select id="kind"><option value="client">Client</option><option value="vendor">Vendor</option></select></label>
        <label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>
        <label>Setup code<input id="setup-code" autocomplete="one-time-code" autocapitalize="characters"
          spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" required></label>
      </fieldset>`:''}
      <div id="member-google" role="group" aria-label="Sign in with Google">Loading Google sign-in…</div>
      <details class="email-access"><summary>Use an email code instead</summary>
        ${setup?'':`<label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>`}
        <button type="submit">Send me a code</button>
        <p class="hint">We’ll send a six-digit code to the email on your project invitation.</p>
      </details>
      <label class="remember"><input type="checkbox" id="remember">Remember this device</label>
    </form><p role="alert"></p>`;
  if(setup){
    entry.querySelector('#kind').value=kind;
    entry.querySelector('#email').value=previous.email;
    entry.querySelector('#setup-code').value=previous.code;
    entry.querySelector('#remember').checked=previous.remember;
    entry.querySelector('#kind').onchange=event=>memberForm(event.target.value);
  }
  const error=entry.querySelector('[role=alert]'),form=entry.querySelector('#member-form');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const button=form.querySelector('button');
    button.disabled=true;error.textContent='';
    try{
      const result=await post('/auth/portal/email/start',{
        kind,next:destination(kind),remember:remember(),...invitation(),
        email:entry.querySelector('#email').value});
      codeView(kind,result.email);
    }catch(err){errorText(err,error)}finally{button.disabled=false}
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
else entry.innerHTML='<p>Open the full invitation link from Terranode to sign in.</p><a href="/login?role=client">Already have access? Sign in</a>';
