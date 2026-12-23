import {post} from './request.mjs';

const [connect,disconnect,sync,signin,status,detail]=['connect','disconnect','sync','signin','status','detail'].map(id=>document.getElementById(id));
const error=document.querySelector('[role=alert]');
const folders=document.querySelectorAll('#folders a');
const environment=document.body.hasAttribute('data-production')?'production':'staging';
const time=value=>new Date(value).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const failed=location.search==='?authorization=failed';
if(failed)history.replaceState(null,'',location.pathname);
let poll,waiting=false,version=0;
async function refresh(action='status'){
  clearTimeout(poll);
  const current=++version;
  waiting=action!=='status';
  if(waiting)sync.disabled=disconnect.disabled=connect.disabled=true;
  try{
    const url='/admin/drive/'+action;
    const data=waiting?await post(url,{}):await fetch(url).then(async r=>{
      if(!r.ok)throw Object.assign(Error('Sign in to check your Drive connection.'),{status:r.status});
      return r.json();
    });
    if(current!==version)return;
    if(action==='connect'){
      status.textContent='Continue with Google…';
      location.assign(data.url);
      return;
    }
    const {configured,connected,fresh,roots,busy,problem,synced,pending,documents,renewed}=data;
    const move=roots.filter(f=>f.state==='move');
    const confirmed=roots.every(f=>f.state==='ready');
    folders.forEach((a,i)=>{
      const f=roots[i];
      a.hidden=!f.id;
      if(f.id)a.href='https://drive.google.com/drive/folders/'+encodeURIComponent(f.id);
      a.textContent=f.state==='move'?'Locate ↗':'Open ↗';
    });
    error.textContent=failed?'Google approval was not completed. Try again with info@terranode.ca.':problem||'';
    const offer=configured&&(!connected||!!problem);
    connect.hidden=!offer||!fresh;
    connect.disabled=disconnect.disabled=false;
    connect.textContent=connected?'Reconnect':'Enable automatic filing';
    disconnect.hidden=sync.hidden=!connected;
    signin.hidden=!offer||fresh;
    sync.disabled=busy;
    sync.textContent=busy?'Checking…':move.length?'Check folders':problem?'Retry sync':'Sync now';
    status.textContent=!configured?'Setup required':!connected?'Automatic filing is off':problem?'Filing paused':
      busy?'Checking saved projects…':move.length?'Place the filing folders':
      pending||!confirmed||!renewed?'Changes pending':'Automatic filing is on';
    detail.textContent=!configured?'Your projects stay saved in the Hub.':!connected?
      (!fresh?'Confirm with Google and your passkey, then return to this tab.':
        'Approve Drive once to file saved projects, even after you sign out.'):
      problem?'Your Hub records are saved.':busy?'You can return to the Hub while filing continues.':move.length?
        move.map(f=>'Move “'+f.name+'” into “'+f.destination+'”.').join(' '):
        pending||!confirmed||!renewed?'Saved changes are waiting to be filed.':
        'Up to date · '+documents+(documents===1?' record':' records')+
        (synced?' · Last sync '+new Date(synced).toLocaleDateString()+' at '+time(synced):'');
    poll=setTimeout(()=>refresh(),busy?1300:move.length?8000:30000);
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
connect.onclick=()=>refresh('connect');
sync.onclick=()=>refresh('sync');
disconnect.onclick=()=>{
  if(confirm('Stop automatic filing and remove the saved Drive connection from '+environment+'? Your files will stay in Drive.'))
    refresh('disconnect');
};
addEventListener('focus',()=>{if(!waiting)refresh()});
addEventListener('pageshow',event=>{if(event.persisted)refresh()});
refresh();
