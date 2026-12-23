import './login-theme.mjs';
import {startRegistration,startAuthentication} from '@simplewebauthn/browser';
import {post,portalChanged} from './request.mjs';
import {loginContext,memberDestination} from './login-context.mjs';

const setup=document.body.dataset.step==='invite';
const context=loginContext(location.pathname,location.search);
const invite=setup?location.hash.slice(1):'';
const quotePage=new URLSearchParams(location.search).has('quote');
const proposal=!setup&&context.role==='client'&&/^#proposal=[\w-]{43}(?:&pick=[\w%-]+)?$/.test(location.hash)
  ?location.hash.slice(10):'';
// Do not leave invitation or quote fragments in history or pass them to Google.
if(setup)history.replaceState(null,'','/invite');
else if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const original=location.pathname+location.search;
const entry=document.querySelector('#entry');
const team=document.querySelector('#team-access');
const roles=document.querySelector('.node-roles');
const descriptions={
  client:'Check your project’s progress, schedule, quotes and invoices.',
  vendor:'Review your scope of work, schedule and invoices for each project.',
  invite:'Enter the email on your invitation and the setup code shared by your project team.'
};
let teamStarted=false;

function choose(role){
  const owner=role==='team';
  if(owner&&(proposal||quotePage)){
    // A quote handoff stays in a first-party document for its entire lifetime.
    location.replace('/login?role=team');
    return;
  }
  document.body.dataset.access=role;
  document.querySelector('.team-word').textContent=role+'.';
  for(const option of roles.querySelectorAll('input'))option.checked=option.value===role;
  team.hidden=!owner;
  entry.hidden=owner;
  document.title=(owner?'Team':role==='client'?'Client':'Vendor')+' access · Node login | Terranode';
  // Preserve a deep link for its own role only. Back still leaves sign-in
  // in one step, and a refresh keeps the current selection.
  const url=role===context.role?original:'/login?role='+role;
  if(location.pathname+location.search!==url)history.replaceState(null,'',url);
  if(!owner){
    memberForm(role);
    return;
  }
  if(teamStarted)return;
  teamStarted=true;
  const script=document.createElement('script');
  script.src='/login.js';
  script.onerror=()=>{
    document.querySelector('#google').textContent='Team sign-in could not load.';
    const retry=document.createElement('a');
    retry.href='/login?role=team';
    retry.textContent='Try again';
    team.append(retry);
  };
  document.head.append(script);
}

function memberForm(role){
  const description=descriptions[role];
  entry.innerHTML=`<p id="portal-guide" role="status">${description}</p>
    <form method="post">
      ${setup?`<fieldset>
        <label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>
        <label>Setup code<input id="code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false"
          placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" required></label>
      </fieldset>`:''}
      <button type="submit">${setup?'Create passkey':'Sign in with passkey'}</button>
      <div class="portal-tools">
        <label class="remember"><input type="checkbox" id="remember">Remember this device</label>
        <details><summary>${setup?'Passkey help':'Need help?'}</summary>
          <p>${setup?'Use your device’s face, fingerprint or PIN to sign in. Confirm your new passkey to open your projects.':
            'First visit? Open the invitation link from your project team. If your device lists several passkeys, choose the one for this portal.'}</p>
          <p>On a private device, stay signed in for up to 30 days. After 7 days of inactivity, sign in again. If you lose access, ask Terranode for a new invitation.</p>
        </details>
      </div>
    </form>
    <p role="alert"></p>`;
  const error=entry.querySelector('[role=alert]');
  const form=entry.querySelector('form');
  const guide=entry.querySelector('#portal-guide');
  const button=entry.querySelector('button');
  const fields=entry.querySelector('fieldset');
  const controls=entry.querySelector('.portal-tools');
  const label=button.textContent;
  let verify;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled||entry.hidden)return;
    button.disabled=true;
    if(roles)roles.disabled=true;
    error.textContent='';
    try{
      const initial=setup?{invite,email:form.querySelector('#email').value,code:form.querySelector('#code').value}:
        {next:memberDestination(context,role)};
      const flow=verify||await post('/auth/portal/options',{...initial,remember:form.querySelector('#remember').checked});
      const action=flow.step==='register'?startRegistration:startAuthentication;
      const response=await action({optionsJSON:flow.options});
      const result=await post('/auth/portal/passkey',{response});
      if(result.url){
        portalChanged();
        return location.replace(proposal&&result.url.startsWith('/client')?'/proposal#'+proposal:result.url);
      }
      // Confirmation needs a new gesture on mobile browsers.
      verify=result;
      fields.hidden=fields.disabled=true;
      guide.textContent='Passkey created. Confirm it now to finish setup and open your projects.';
      controls.hidden=true;
      button.textContent='Confirm and open portal';
    }catch(err){
      if(err.name!=='NotAllowedError'){
        verify=null;
        if(fields)fields.hidden=fields.disabled=false;
        controls.hidden=false;
        button.textContent=label;
        guide.textContent=description;
      }
      error.textContent=[403,429].includes(err.status)?err.message:err.name==='NotAllowedError'?
        'Passkey prompt cancelled or timed out. Try again.':'Couldn’t finish sign-in. Use a browser with passkey support and try again.';
    }finally{
      button.disabled=false;
      if(verify)button.focus();
      if(roles)roles.disabled=false;
    }
  };
}

if(!setup){
  roles.onchange=event=>choose(event.target.value);
  choose(context.role);
}else if(/^[\w-]{43}$/.test(invite))memberForm('invite');
else entry.innerHTML='<p>Open the full invitation link from Terranode to set up access.</p><a href="/login?role=client">Already have a passkey? Sign in</a>';
