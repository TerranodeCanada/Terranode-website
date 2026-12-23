import {post} from './request.mjs';

const byId=id=>document.getElementById(id);
const [connect,test,disconnect,note,status,back]=['connect','test','disconnect','test-note','status','back'].map(byId);
const error=document.querySelector('[role=alert]');
const scope='https://www.googleapis.com/auth/gmail.send';
const ready=enabled=>{for(const button of [connect,test,disconnect])button.disabled=!enabled};
function failure(err){
  ready(true);
  status.textContent='';
  if([401,428].includes(err.status)){
    ready(false);
    back.href='/login?next=/admin';
    back.textContent='Sign in again';
  }
  error.textContent=err.status?err.message:'Unable to connect. Check your connection and try again.';
}
function display({connected,expires}){
  error.textContent='';
  connect.hidden=connected;
  test.hidden=note.hidden=disconnect.hidden=!connected;
  ready(true);
  status.textContent=connected?'Connected until '+new Date(expires*1000).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'.':'Gmail is disconnected.';
}
async function start(){
  const r=await fetch('/admin/mail/status');
  if(!r.ok)throw Object.assign(Error('Sign in to manage invitation email.'),{status:r.status});
  const data=await r.json();
  display(data);
  if(data.connected)return;
  ready(false);
  await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.onload=resolve;
    script.onerror=reject;
    script.src='https://accounts.google.com/gsi/client';
    document.head.append(script);
  });
  const oauth=google.accounts.oauth2;
  const cancelled=()=>{
    ready(true);
    status.textContent='Gmail is disconnected.';
    error.textContent='Allow the Google pop-up and approve Send email to connect. You can also share links manually.';
  };
  const client=oauth.initTokenClient({
    client_id:data.clientId,scope:'openid email '+scope,login_hint:data.email,hd:'terranode.ca',
    include_granted_scopes:false,prompt:'',error_callback:cancelled,
    async callback(result){
      if(result.error||!result.access_token||!oauth.hasGrantedAllScopes(result,scope))return cancelled();
      try{
        display(await post('/admin/mail/connect',{accessToken:result.access_token,expiresIn:result.expires_in}));
      }catch(err){failure(err)}
    }
  });
  connect.onclick=()=>{
    ready(false);
    error.textContent='';
    status.textContent='Waiting for Google…';
    try{client.requestAccessToken()}catch{cancelled()}
  };
  ready(true);
}
test.onclick=async()=>{
  ready(false);
  error.textContent='';
  status.textContent='Sending a test to your mailbox…';
  try{
    const r=await post('/admin/mail/test',{});
    if(r.delivery==='sent')status.textContent='Gmail accepted the test. Check your inbox or Sent folder.';
    else{
      error.textContent=r.delivery==='failed'?'Gmail declined the test. Reconnect or check Workspace permissions.':
        'Delivery unconfirmed. Check Sent in Gmail before trying again.';
      status.textContent='';
    }
    ready(true);
    if(r.delivery==='failed'){
      back.href='/admin/mail';
      back.textContent='Refresh Gmail connection';
    }
  }catch(err){failure(err)}
};
disconnect.onclick=async()=>{
  ready(false);
  try{await post('/admin/mail/disconnect',{});location.reload()}catch(err){failure(err)}
};
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
start().catch(failure);
