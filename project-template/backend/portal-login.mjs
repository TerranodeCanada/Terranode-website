import {post,portalChanged} from './request.mjs';
import {loginContext,memberDestination} from './login-context.mjs';

const setup=document.body.dataset.step==='invite';
const context=loginContext(location.pathname,location.search);
const namedInvite=setup&&['client','vendor'].includes(new URLSearchParams(location.search).get('role'));
const invite=setup?location.hash.slice(1):'';
const quotePage=new URLSearchParams(location.search).has('quote');
const proposal=!setup&&context.role==='client'&&/^#proposal=[\w-]{43}(?:&pick=[\w%-]+)?$/.test(location.hash)
  ?location.hash.slice(10):'';
const teamSection=!setup&&context.role==='team'&&/^#[a-z-]{1,32}$/i.test(location.hash);
if(location.hash&&!teamSection)history.replaceState(null,'',location.pathname+location.search);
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
const invitation=()=>setup?{invite}:{};
const remember=()=>entry.querySelector('#remember')?.checked===true;
const open=url=>{
  portalChanged();
  location.replace(proposal&&url.startsWith('/client')?'/proposal#'+proposal:url);
};
const errorText=(err,area)=>{
  if(setup&&err.status===403&&entry.querySelector('#member-form')){
    area.textContent='Use the Google account we invited, or open the newest invitation. Ask Terranode for a new link if needed.';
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

function emailStart(kind,remember,email){
  return post('/auth/portal/email/start',{kind,next:destination(kind),remember,...(setup?{invite}:{email})});
}

function codeView(role,email){
  const saved=remember();
  entry.innerHTML=`<p id="portal-guide" role="status">Check <strong></strong>. Your code expires in 10 minutes.</p>
    <form id="verify-code"><label>6-digit code<input id="email-code" type="text" inputmode="numeric"
      autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
      <button type="submit">Open my workspace</button></form>
    <p role="alert"></p>
    <div class="code-actions">
      ${setup?'<button id="resend-code" type="button">Send a new code</button>':''}
      <button id="another-way" type="button">${setup?'Back':'Change email or request a new code'}</button>
    </div>`;
  entry.querySelector('strong').textContent=setup?'your inbox':email;
  const retry=entry.querySelector('#another-way'),code=entry.querySelector('#email-code');
  retry.onclick=()=>{
    memberForm(role,{email,remember:saved});
    entry.querySelector(setup?'[type=submit]':'#email').focus();
  };
  const form=entry.querySelector('#verify-code'),error=entry.querySelector('[role=alert]');
  const button=form.querySelector('button'),resend=entry.querySelector('#resend-code');
  function busy(value){
    button.disabled=retry.disabled=code.readOnly=value;
    if(resend)resend.disabled=value;
    error.textContent='';
  }
  if(resend)resend.onclick=async()=>{
    if(resend.disabled)return;
    busy(true);
    resend.textContent='Sending…';
    try{
      await emailStart(role,saved);
      busy(false);
      code.value='';
      resend.textContent='Send a new code';
      entry.querySelector('#portal-guide').textContent='New code sent. Use it within 10 minutes.';
      code.focus();
    }catch(err){
      busy(false);
      errorText(err,error);
      resend.textContent='Send a new code';
    }
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    busy(true);
    button.textContent='Opening…';
    try{
      const result=await post('/auth/portal/email/verify',{code:code.value});
      if(form===entry.querySelector('#verify-code')&&!entry.hidden)open(result.url);
    }catch(err){
      busy(false);
      button.textContent='Open my workspace';
      errorText(err,error);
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
  const guide=setup?'Use the account we invited.':descriptions[kind];
  entry.innerHTML=`<p id="portal-guide">${guide}</p>
    <form id="member-form">
      ${setup&&!namedInvite?`<label>Access for<select id="kind"><option value="client">Client</option><option value="vendor">Vendor</option></select></label>`:''}
      <div id="member-google" role="group" aria-label="Sign in with Google">Loading Google sign-in…</div>
      <div class="email-access">
        <span class="alternative">or</span>
        ${setup?'':`<label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>`}
        <button type="submit">${setup?'Email me a 6-digit code':'Email me a sign-in code'}</button>
      </div>
      <label class="remember"><input type="checkbox" id="remember">Remember me for up to 30 days</label>
    </form><p role="alert"></p>`;
  const picker=entry.querySelector('#kind');
  if(picker){
    picker.value=kind;
    picker.onchange=event=>memberForm(event.target.value,{remember:remember()});
  }
  if(previous){
    if(!setup)entry.querySelector('#email').value=previous.email;
    entry.querySelector('#remember').checked=previous.remember;
  }
  const error=entry.querySelector('[role=alert]'),form=entry.querySelector('#member-form');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(form.inert||!form.reportValidity())return;
    form.inert=true;error.textContent='';
    const send=form.querySelector('[type=submit]'),label=send.textContent;
    send.textContent='Sending…';
    try{
      const result=await emailStart(kind,remember(),entry.querySelector('#email')?.value);
      if(form===entry.querySelector('#member-form')&&!entry.hidden)codeView(kind,result.email);
    }catch(err){errorText(err,error)}finally{form.inert=false;send.textContent=label}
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
else if(/^[\w-]{43}$/.test(invite)){
  const heading=document.querySelector('#node-heading');
  if(namedInvite&&heading)heading.textContent=context.role==='vendor'?'Vendor access.':'Client access.';
  memberForm(context.role==='vendor'?'vendor':'client');
}
else entry.innerHTML='<p>Reopen the newest invitation in your email. Reloading this page clears the private link.</p><a href="/login?role='+
  (context.role==='vendor'?'vendor':'client')+'">Already have access? Sign in</a>';
