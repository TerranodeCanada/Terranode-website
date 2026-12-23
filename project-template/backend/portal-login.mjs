import {startRegistration,startAuthentication} from '@simplewebauthn/browser';
import {post,portalChanged} from './request.mjs';

const setup=location.pathname==='/invite';
const invite=setup?location.hash.slice(1):'';
if(setup)history.replaceState(null,'','/invite');
const target=new URLSearchParams(location.search).get('next');
const next=/^\/(client|vendor)(\/[\w-]{1,100})?$/.test(target)?target:'/client';
const vendor=next.startsWith('/vendor');
const title=setup?'Your invitation':vendor?'Vendor portal':'Client portal';
document.title=title+' · Terranode';
const entry=document.querySelector('#entry');
const error=document.querySelector('[role=alert]');
const switcher=setup?'<nav><a href="/client">Client sign-in</a><a href="/vendor">Vendor sign-in</a></nav>':
  vendor?'<a href="/client">Go to client portal</a>':'<a href="/vendor">Go to vendor portal</a>';
const description=setup?'Use the email from your invitation and the setup code your project team shared separately.':
  vendor?'Open your assigned work, schedule and shared invoices.':'Follow your project, check dates and review shared documents.';
if(setup&&!/^[\w-]{43}$/.test(invite)){
  entry.innerHTML=`<h1>Open your invite link</h1><p>Use the full link from Terranode. Already have a passkey?</p>${switcher}`;
}else{
  entry.innerHTML=`<h1>${title}</h1><p id="guide" role="status">${description}</p>
    <form method="post">
      <fieldset>${setup?`<label>Invited email<input id="email" type="email" autocomplete="email" maxlength="160" required></label>
        <label>Setup code<input id="code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false"
          placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" required></label>`:''}
        <label class="remember"><input type="checkbox" id="remember">Remember me on this device</label>
        <small>Up to 30 days. Use only on a private device.</small>
      </fieldset>
      <button type="submit">${setup?'Create passkey':'Sign in with passkey'}</button>
    </form>
    <details><summary>${setup?'What is a passkey?':'Need help signing in?'}</summary>
      <p>${setup?'Use your device’s face, fingerprint or PIN to sign in. You’ll confirm the new passkey before opening your projects.':
        'First visit? Open the invitation link from your project team. Choose the passkey for this portal if your device lists several.'}</p>
      <p>If you lose access, ask Terranode for a new invitation.</p>
    </details>${switcher}`;
  const form=entry.querySelector('form');
  const guide=entry.querySelector('#guide');
  const button=entry.querySelector('button');
  const fields=entry.querySelector('fieldset');
  const label=button.textContent;
  let verify;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    button.disabled=true;
    error.textContent='';
    try{
      const initial=setup?{invite,email:form.querySelector('#email').value,code:form.querySelector('#code').value}:{next};
      const flow=verify||await post('/auth/portal/options',{...initial,remember:form.querySelector('#remember').checked});
      const action=flow.step==='register'?startRegistration:startAuthentication;
      const response=await action({optionsJSON:flow.options});
      const result=await post('/auth/portal/passkey',{response});
      if(result.url){
        portalChanged();
        const proposal=result.url.startsWith('/client')&&/^#proposal=[\w-]{43}(?:&pick=[\w%-]+)?$/.test(location.hash);
        return location.replace(proposal?'/proposal#'+location.hash.slice(10):result.url);
      }
      // A new gesture also works on mobile browsers that require it for WebAuthn.
      verify=result;
      fields.hidden=fields.disabled=true;
      guide.textContent='Passkey created. Confirm it now to finish setup and open your projects.';
      button.textContent='Confirm and open portal';
    }catch(err){
      if(err.name!=='NotAllowedError'){
        verify=null;
        fields.hidden=fields.disabled=false;
        button.textContent=label;
        guide.textContent=description;
      }
      error.textContent=[403,429].includes(err.status)?err.message:err.name==='NotAllowedError'?
        'Passkey prompt cancelled or timed out. Try again.':'Couldn’t finish sign-in. Use a browser with passkey support and try again.';
    }finally{button.disabled=false}
  };
}
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
