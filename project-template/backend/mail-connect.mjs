import {post} from './request.mjs';

const byId=id=>document.getElementById(id);
const [connect,check,test,disconnect,manage,status,detail,signin]=
  ['connect','check','test','disconnect','manage','status','detail','signin'].map(byId);
const error=document.querySelector('[role=alert]');
let busy=false,failed=location.search==='?authorization=failed';
if(failed)history.replaceState(null,'',location.pathname);

function display(data){
  const {configured,connected,fresh,saved,renewed,problem}=data;
  const ready=connected&&renewed&&!problem;
  byId('summary').classList.toggle('ready',!!ready);
  status.textContent=!configured?'Setup required':problem?'Gmail needs attention':ready?'Gmail connected':
    saved?'Checking authorization':'Gmail disconnected';
  detail.textContent=!configured?'Check the staging Google client settings.':problem||
    (ready?'Automatic renewal verified · '+new Date(renewed).toLocaleString('en-CA',{dateStyle:'medium',timeStyle:'short'}):
      !fresh?'Confirm your sign-in to manage Gmail.':saved?'Check the saved connection.':'Approve Gmail once to enable automatic sending.');
  connect.hidden=!configured||!!ready||!fresh||saved&&connected;
  connect.textContent=saved?'Reconnect Gmail':'Connect Gmail';
  signin.hidden=fresh||!configured;
  check.hidden=byId('check-note').hidden=!configured||!saved||!fresh;
  manage.hidden=!saved||!fresh;
  test.disabled=!connected;
  if(failed)error.textContent='Google approval was not completed. Use info@terranode.ca and allow sending email.';
}
async function run(action='status'){
  if(busy)return;
  busy=true;
  error.textContent='';
  if(action!=='status'){
    failed=false;
    status.textContent=({connect:'Opening Google…',check:'Verifying renewal…',test:'Sending test…',disconnect:'Disconnecting…'})[action];
  }
  const buttons=[connect,disconnect,test,check];
  for(const button of buttons)button.disabled=true;
  try{
    const path='/admin/mail/'+action;
    const data=action==='status'?await fetch(path,{cache:'no-store'}).then(async r=>{
      if(!r.ok)throw Object.assign(Error('Sign in to manage Gmail.'),{status:r.status});
      return r.json();
    }):await post(path,{});
    if(action==='connect')return location.assign(data.url);
    display(data);
    if(action==='disconnect')manage.open=false;
    if(action==='test'){
      if(data.delivery==='sent')detail.textContent='Gmail accepted your test email.';
      else error.textContent=data.delivery==='failed'?'Email failed. Check your connection and Workspace permissions.':
        'Delivery unconfirmed. Check Sent in Gmail before trying again.';
    }
  }catch(err){
    const auth=err.status===401||err.status===428;
    status.textContent=auth?'Confirm sign-in':'Connection unavailable';
    detail.textContent=auth?'Sign in to continue managing Gmail.':'Check your connection and try again.';
    error.textContent=err.status?err.message:'Unable to reach staging.';
    if(auth){
      connect.hidden=manage.hidden=check.hidden=byId('check-note').hidden=true;
      signin.hidden=false;
    }
  }finally{
    for(const button of buttons)if(button!==test)button.disabled=false;
    busy=false;
  }
}
for(const button of [connect,check,test,disconnect])button.onclick=()=>run(button.id);
addEventListener('focus',()=>{if(!signin.hidden)run()});
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
run();
