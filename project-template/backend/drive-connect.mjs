import {post} from './request.mjs';

const [connect,disconnect,sync,signin,status,detail]=['connect','disconnect','sync','signin','status','detail'].map(id=>document.getElementById(id));
const error=document.querySelector('[role=alert]');
const folders=document.querySelectorAll('#folders a');
const scope='https://www.googleapis.com/auth/drive.file';
const time=value=>new Date(value).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
let googleReady,poll,waiting=false,version=0;
function setup(data){
  googleReady??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
  });
  return googleReady.then(()=>{
    const oauth=google.accounts.oauth2;
    const cancel=()=>{
      waiting=connect.disabled=false;
      status.textContent='Drive is disconnected';
      error.textContent='Allow the Google pop-up and approve file access to connect.';
    };
    const client=oauth.initTokenClient({
      client_id:data.clientId,scope:'openid email '+scope,login_hint:data.email,hd:'terranode.ca',
      include_granted_scopes:false,prompt:'',error_callback:cancel,
      callback(result){
        if(result.error||!result.access_token||!oauth.hasGrantedAllScopes(result,scope))return cancel();
        refresh('connect',{accessToken:result.access_token,expiresIn:result.expires_in});
      }
    });
    connect.onclick=()=>{
      waiting=connect.disabled=true;
      error.textContent='';
      status.textContent='Waiting for Google…';
      try{client.requestAccessToken()}catch{cancel()}
    };
  });
}
async function refresh(action='status',body={}){
  clearTimeout(poll);
  const current=++version;
  sync.disabled=disconnect.disabled=connect.disabled=true;
  waiting=action!=='status';
  try{
    const url='/admin/drive/'+action;
    const data=action!=='status'?await post(url,body):await fetch(url).then(async r=>{
      if(!r.ok)throw Object.assign(Error('Sign in to check your Drive connection.'),{status:r.status});
      return r.json();
    });
    if(current!==version)return;
    const {connected,fresh,roots,busy,problem,synced,pending,documents,expires}=data;
    const move=roots.filter(f=>f.state==='move');
    const confirmed=roots.every(f=>f.state==='ready');
    const missing=location.search==='?pending'&&!busy;
    folders.forEach((a,i)=>{
      const f=roots[i];
      a.hidden=!f.id;
      if(f.id)a.href='https://drive.google.com/drive/folders/'+encodeURIComponent(f.id);
      a.textContent=f.state==='move'?'Locate ↗':'Open ↗';
    });
    error.textContent=problem||'';
    connect.hidden=connected||!fresh;
    disconnect.hidden=sync.hidden=!connected;
    signin.hidden=connected||fresh;
    sync.disabled=busy;
    disconnect.disabled=false;
    sync.textContent=busy?'Checking…':move.length?'Check folders':problem?'Retry sync':'Sync now';
    status.textContent=!connected?'Drive is disconnected':busy?'Checking saved projects…':problem?'Filing paused':
      move.length?'Place the staging folders':pending||!confirmed?'Changes pending':'Up to date';
    detail.textContent=!connected?(!fresh?'Confirm with Google and your passkey, then return to this tab.':
      'Connect to create private staging folders and file saved changes.'):
      busy?'You can return to the Hub while filing continues.':move.length?
        move.map(f=>'Move “'+f.name+'” into “'+f.name.replace('Staging ','')+'” under TN - PEOPLE.').join(' '):
        missing&&pending?'This project is waiting to be filed.':
        (synced?'Last sync '+new Date(synced).toLocaleDateString()+' at '+time(synced)+' · '+documents+' records. ':'')+
        'Connected until '+time(expires*1000)+'.';
    if(connected)poll=setTimeout(()=>refresh(),busy?1200:move.length?8000:30000);
    else if(fresh){
      await setup(data);
      connect.disabled=false;
    }
  }catch(err){
    if(current!==version)return;
    const auth=[401,428].includes(err.status);
    status.textContent=auth?'Confirm your sign-in':'Connection unavailable';
    detail.textContent=auth?'Return here after signing in.':'Reload this page to check Drive again.';
    error.textContent=err.status?err.message:'Check your connection and try again.';
    signin.hidden=!auth;
    if(auth)sync.hidden=connect.hidden=disconnect.hidden=true;
    else sync.disabled=connect.disabled=disconnect.disabled=false;
  }finally{if(current===version)waiting=false}
}
sync.onclick=()=>refresh('sync');
disconnect.onclick=()=>refresh('disconnect');
addEventListener('focus',()=>{if(!waiting)refresh()});
addEventListener('pageshow',event=>{if(event.persisted)refresh()});
refresh();
