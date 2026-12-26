import {post} from './request.mjs';

const [connect,disconnect,sync,signin,status,detail]=['connect','disconnect','sync','signin','status','detail'].map(id=>document.getElementById(id));
const error=document.querySelector('[role=alert]');
const folders=document.querySelectorAll('#folders a');
const environment=document.body.hasAttribute('data-production')?'production':'staging';
const time=value=>new Date(value).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const failed=location.search==='?authorization=failed';
if(failed)history.replaceState(null,'',location.pathname);
let poll,waiting=false,version=0;
async function refresh(action='status',input={}){
  clearTimeout(poll);
  const current=++version;
  waiting=action!=='status';
  if(waiting)sync.disabled=disconnect.disabled=connect.disabled=true;
  try{
    const url='/admin/drive/'+action;
    const data=waiting?await post(url,input):await fetch(url).then(async r=>{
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
      (!fresh?'Confirm with Google, then return to this tab.':
        'Approve Drive once to file saved projects, even after you sign out.'):
      problem?'Your Hub records are saved.':busy?'You can return to the Hub while filing continues.':move.length?
        move.map(f=>'Move “'+f.name+'” into “'+f.destination+'”.').join(' '):
        pending||!confirmed||!renewed?'Saved changes are waiting to be filed.':
        'Up to date · '+documents+(documents===1?' record':' records')+
        (synced?' · Last sync '+new Date(synced).toLocaleDateString()+' at '+time(synced):'');
    renderTrial(data);
    poll=setTimeout(()=>refresh(),busy?1800:data.trial?.project?7500:move.length?8000:30000);
  }catch(err){
    if(current!==version)return;
    if(action==='rehearsal'){
      error.textContent=err.message;
      status.textContent='Review needed';
      detail.textContent='Refresh the saved project and Sheet before continuing.';
      sync.disabled=false;
      return;
    }
    const auth=[401,428].includes(err.status);
    status.textContent=auth?'Confirm your sign-in':'Connection unavailable';
    detail.textContent=auth?'Return here after signing in.':'Reload this page to check Drive again.';
    error.textContent=err.status?err.message:'Check your connection and try again.';
    signin.hidden=!auth;
    if(auth)sync.hidden=connect.hidden=disconnect.hidden=true;
    else sync.disabled=connect.disabled=disconnect.disabled=false;
  }finally{if(current===version)waiting=false}
}
function renderTrial({trial:t,connected,busy,pending,problem,roots}){
  const panel=document.querySelector('#pilot');
  if(!panel||!t)return;
  panel.hidden=!connected;
  if(!connected)return;
  panel.replaceChildren();
  const add=(tag,text,parent=panel)=>{
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  };
  add('h2','Staging workspace');
  const links=add('div','');
  function link(name,url){
    const a=add('a',name+' ↗',links);
    a.target='_blank';a.rel='noopener noreferrer';a.href=url;
  }
  if(t.workspace)link('Drive map','https://drive.google.com/drive/folders/'+t.workspace);
  const actions=document.createElement('div');
  function button(name,action,secondary=false){
    const b=add('button',name,actions);
    if(secondary)b.className='secondary';
    b.disabled=busy;
    b.onclick=()=>{
      if(action==='finish'&&!confirm('Remove this fictional project and its three practice profiles from the Hub? Its Drive files will remain for separate review.'))return;
      if(waiting)return;
      for(const el of actions.children)el.disabled=true;
      refresh('rehearsal',{action,project:t.project,edition:t.edition,revision:t.revision,version:t.version,proposal:t.proposal});
    };
  }
  if(!t.project){
    add('p','Try one fictional job with a client and two vendors. No invitations or emails are sent.');
    if(!problem&&!pending&&roots.every(f=>f.state==='ready'))button('Start practice project','start');
  }else{
    link('Open project','/admin?open=project.'+t.project);
    if(t.folder)link('Project files','https://drive.google.com/drive/folders/'+t.folder);
    if(t.sheet)link('Open Sheet','https://docs.google.com/spreadsheets/d/'+t.sheet+'/edit');
    add('b',t.code+' · Visit '+t.visit+' · v'+t.edition);
    if(t.proposal&&!problem&&!pending){
      add('p','Sheet proposes '+t.proposal+'. Confirm this date to update the site visit and save a new revision.');
      button('Apply '+t.proposal,'apply');
    }else add('p',t.sheet?'Edit B6 as YYYYMMDD. Changes appear here for approval within about a minute. Choose Sync now to check sooner.':'Preparing the job files and schedule…');
    button('Remove practice job from Hub','finish',true);
  }
  panel.append(actions);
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
