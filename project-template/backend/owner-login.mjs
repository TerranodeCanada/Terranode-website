import {startRegistration,startAuthentication} from '@simplewebauthn/browser';
import {post} from './request.mjs';
import {ownerDestination,ownerForward} from './owner-return.mjs';

const step=document.body.dataset.step;
// Carry only an approved owner destination through both authentication steps.
const params=new URLSearchParams(location.search);
const destination=document.body.dataset.dashboard!==undefined&&!params.has('next')&&!params.has('security')?
  '/admin/outreach':ownerDestination(location.search);
const panel=document.querySelector('#team-access')||document.querySelector('.node-content');
const button=panel.querySelector(':scope > button');
const error=panel.querySelector('[role=alert]');
const guide=panel.querySelector('#guide');
const recovery=document.querySelector('#recovery');
const current=document.querySelector('#current');
const managePasskey=step==='passkey'||params.get('security')==='passkey';
const begin=()=>post('/auth/start',step==='google'?
  {next:'/admin',managePasskey,resume:!managePasskey&&!params.has('next')}:{next:'/admin'});
const loginAgain=()=>managePasskey?'/login?security=passkey':'/login?next='+encodeURIComponent(destination);
const restart=document.querySelector('#restart');
if(restart)restart.href=loginAgain();

function failed(err){
  const roles=document.querySelector('.node-roles');
  if(roles&&!panel.hidden)roles.disabled=false;
  if(button)button.hidden=true;
  document.querySelector('#google')?.replaceChildren();
  if(guide)guide.hidden=true;
  if(recovery&&err?.name!=='NotAllowedError')recovery.hidden=true;
  if(current&&err?.name!=='NotAllowedError')current.hidden=true;
  error.textContent=[403,429].includes(err?.status)?err.message:
    err?.name==='NotAllowedError'?'Passkey verification was cancelled or timed out.':
    'Sign-in could not finish. Please try again.';
  if(!document.querySelector('#restart')){
    const retry=document.createElement('a');
    retry.id='restart';
    retry.href=loginAgain();
    retry.textContent='Try again';
    error.after(retry);
  }
}
async function googleSignIn(){
  if(managePasskey){
    panel.querySelector('p').textContent='Confirm your Google account to manage your recovery passkey.';
    panel.querySelector('small').textContent='Regular Team sign-in only needs Google Workspace.';
  }
  const container=document.querySelector('#google');
  const {clientId,nonce,url}=await begin();
  if(url){
    const open=()=>location.replace(ownerForward(url,destination));
    if(!panel.hidden)return open();
    // The user changed roles while the request was in flight.
    const roles=document.querySelector('.node-roles');
    roles.addEventListener('change',()=>{if(!panel.hidden)open()});
    return;
  }
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  await new Promise((resolve,reject)=>{
    script.addEventListener('load',resolve);
    script.addEventListener('error',reject);
    document.head.append(script);
  });
  let observer,width;
  google.accounts.id.initialize({
    client_id:clientId,hd:'terranode.ca',nonce,auto_select:false,
    async callback({credential}){
      if(panel.hidden)return;
      const roles=document.querySelector('.node-roles');
      if(roles)roles.disabled=true;
      observer?.disconnect();
      container.textContent='Verifying Google account…';
      try{
        const result=await post('/auth/google',{credential});
        location.replace(ownerForward(result.url,destination));
      }catch(err){failed(err)}
    }
  });
  // Resizing must not begin a second Google authentication flow.
  function render(){
    const next=Math.min(360,container.clientWidth);
    if(!next||next===width)return;
    width=next;
    container.replaceChildren();
    google.accounts.id.renderButton(container,{type:'standard',size:'large',theme:'outline',
      text:'signin_with',shape:'rectangular',width});
  }
  render();
  if('ResizeObserver' in window){
    observer=new ResizeObserver(render);
    observer.observe(container);
  }
}
async function prepare(){
  button.disabled=true;
  const {fingerprint}=await post('/auth/prepare',{});
  button.hidden=true;
  const output=document.querySelector('output');
  output.hidden=false;
  output.textContent=fingerprint;
  guide.textContent='Browser fingerprint for '+(document.body.hasAttribute('data-production')?'production':'staging')+' approval. Setup expires in one hour. Continue here after approval.';
}
function showRequest({fingerprint,expires}){
  recovery.hidden=true;
  error.textContent='';
  const box=document.querySelector('#approval');
  const output=box.querySelector('output');
  box.hidden=output.hidden=false;
  output.textContent=fingerprint;
  const copy=box.querySelector('#copy');
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(fingerprint);
      copy.textContent='Fingerprint copied';
    }catch{copy.textContent='Select and copy the fingerprint above'}
  };
  const until=new Date(expires*1000).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  document.querySelector('#expiry').textContent=`This browser’s request expires at ${until} local time.`;
  document.querySelector('#restart').textContent='Continue with Google';
  guide.textContent=button.hidden?'Your current passkey stays active until you verify its replacement.':
    'Verifying your existing passkey cancels all pending recovery requests.';
  guide.hidden=false;
}
function showKey({step,options,canRecover,replacing,pending}){
  const create=step==='register';
  error.textContent='';
  guide.hidden=false;
  recovery.hidden=!canRecover;
  current.hidden=!replacing;
  current.disabled=false;
  current.onclick=async()=>{
    current.disabled=button.disabled=true;
    try{
      showKey(await post('/auth/options',{useCurrent:true}));
      guide.textContent='Verify your existing passkey to cancel recovery and open the Operating Hub.';
    }catch(err){failed(err)}
  };
  guide.textContent=create?'Create a passkey for this site. Use your device screen lock or a security key.':
    'Use your passkey to verify your identity and open the Operating Hub.';
  button.textContent=create?'Create a passkey':'Verify and open';
  if(replacing){
    guide.textContent=create?'Request approved. Create a new passkey on a trusted device.':
      'Verifying your new passkey will retire the old one and sign out your other sessions.';
    button.textContent=create?'Create replacement passkey':'Verify and replace passkey';
  }
  button.hidden=false;
  button.disabled=false;
  if(pending)showRequest(pending);
  const recover=document.querySelector('#recover');
  recover.disabled=false;
  recover.onclick=async()=>{
    button.hidden=true;
    recover.disabled=true;
    try{showRequest(await post('/auth/recover',{}))}
    catch(err){failed(err)}
  };
  button.onclick=async()=>{
    button.disabled=recover.disabled=current.disabled=true;
    try{
      const action=create?startRegistration:startAuthentication;
      const response=await action({optionsJSON:options});
      const result=await post('/auth/passkey',{response});
      if(result.url)location.replace(ownerForward(result.url,destination));
      else showKey(result);
    }catch(err){recover.disabled=current.disabled=false;failed(err)}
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
