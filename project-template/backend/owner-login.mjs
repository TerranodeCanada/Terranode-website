import {startRegistration,startAuthentication} from '@simplewebauthn/browser';
import {post} from './request.mjs';

const step=document.body.dataset.step;
const button=document.querySelector('button');
const error=document.querySelector('[role=alert]');
const guide=document.querySelector('#guide');
const begin=()=>post('/auth/start',{next:'/admin'});

function failed(err){
  if(button)button.hidden=true;
  document.querySelector('#google')?.replaceChildren();
  if(guide)guide.hidden=true;
  error.textContent=err?.status===403?err.message:
    err?.name==='NotAllowedError'?'Passkey verification was cancelled or timed out.':
    'Sign-in could not finish. Please try again.';
  if(!document.querySelector('a')){
    const retry=document.createElement('a');
    retry.href='/login';
    retry.textContent='Try again';
    error.after(retry);
  }
}
async function googleSignIn(){
  const {clientId,nonce}=await begin();
  const container=document.querySelector('#google');
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  await new Promise((resolve,reject)=>{
    script.addEventListener('load',resolve);
    script.addEventListener('error',reject);
    document.head.append(script);
  });
  google.accounts.id.initialize({
    client_id:clientId,hd:'terranode.ca',nonce,auto_select:false,
    async callback({credential}){
      container.textContent='Verifying Google account…';
      try{
        const result=await post('/auth/google',{credential});
        location.replace(result.url);
      }catch(err){failed(err)}
    }
  });
  container.replaceChildren();
  google.accounts.id.renderButton(container,{type:'standard',size:'large',theme:'outline',
    text:'signin_with',shape:'pill',width:Math.min(360,container.clientWidth)});
}
async function prepare(){
  button.disabled=true;
  const {fingerprint}=await post('/auth/prepare',{});
  button.hidden=true;
  const output=document.querySelector('output');
  output.hidden=false;
  output.textContent=fingerprint;
  guide.textContent='Browser fingerprint for staging approval. Setup expires in one hour. Continue here after approval.';
}
function showKey({step,options}){
  const create=step==='register';
  guide.textContent=create?'Create a passkey for this staging site. Use your device screen lock or a security key.':
    'Use your passkey to verify your identity and open the Operating Hub.';
  button.textContent=create?'Create a passkey':'Verify and open';
  button.hidden=false;
  button.disabled=false;
  button.onclick=async()=>{
    button.disabled=true;
    try{
      const action=create?startRegistration:startAuthentication;
      const response=await action({optionsJSON:options});
      const result=await post('/auth/passkey',{response});
      if(result.url)location.replace(result.url);
      else showKey(result);
    }catch(err){failed(err)}
  };
}
if(step==='google')googleSignIn().catch(failed);
if(step==='passkey')post('/auth/options',{}).then(showKey).catch(failed);
if(step==='setup')button.onclick=()=>prepare().catch(failed);
if(step==='broker'){
  if(new URLSearchParams(location.search).has('failed'))error.textContent='Sign-in was unsuccessful. Try again.';
  button.onclick=()=>{
    button.disabled=true;
    begin().then(({url})=>location.replace(url)).catch(failed);
  };
}
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
