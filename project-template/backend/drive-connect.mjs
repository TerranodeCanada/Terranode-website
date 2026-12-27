import {post} from './request.mjs';

const [connect,disconnect,sync,signin,status,detail]=['connect','disconnect','sync','signin','status','detail'].map(id=>document.getElementById(id));
const error=document.querySelector('[role=alert]');
const folders=document.querySelectorAll('#folders a');
const environment=document.body.hasAttribute('data-production')?'production':'staging';
const time=value=>new Date(value).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const failed=location.search==='?authorization=failed';
if(failed)history.replaceState(null,'',location.pathname);
// A project link may preselect an existing choice. Only a button press enrols it.
const requested=location.hash.startsWith('#setup-')?location.hash.slice(7):'';
let poll,waiting=false,version=0,selection=requested,confirming='',previous='';
const cad=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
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
    const panelKey=JSON.stringify([data.master,data.trial,connected,busy,pending,problem,data.fresh,confirmed]);
    if(panelKey!==previous){confirming='';renderTrial(data);previous=panelKey}
    if(!data.fresh&&data.master?.projects.some(j=>j.review))signin.hidden=false;
    if(data.master?.projects.some(p=>p.problem))status.textContent='Master Sheet needs review';
    poll=setTimeout(()=>refresh(),busy?1800:data.trial?.project||data.master?.projects.some(p=>p.edition!==null)?7500:move.length?8000:30000);
  }catch(err){
    if(current!==version)return;
    if(action==='rehearsal'||action==='master'){
      error.textContent=err.message;
      previous='';
      status.textContent='Review needed';
      if(err.status===428)signin.hidden=false;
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
function renderTrial({trial:t,master,connected,busy,pending,problem,roots,fresh}){
  const panel=document.querySelector('#pilot');
  if(!panel||!t&&!master)return;
  const live=environment==='production';
  t??={};
  panel.hidden=!connected;
  if(!connected)return;
  panel.replaceChildren();
  const add=(tag,text,parent=panel)=>{
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  };
  add('h2',live?'Project Master Sheets':'Project folders');
  const links=add('div','');
  function link(name,url,parent=links){
    const a=add('a',name+' ↗',parent);
    a.target='_blank';a.rel='noopener noreferrer';a.href=url;
  }
  links.className='directory';
  const driveFolder='https://drive.google.com/drive/folders/';
  for(const section of t.sections||[])if(section.folder)link(section.label,driveFolder+section.folder);
  if(links.childElementCount)add('p','Mark a project complete or archive it to move its folder to Completed Projects.');
  const actions=document.createElement('div');
  function send(input){
    if(waiting||busy)return;
    confirming=previous='';
    for(const b of panel.querySelectorAll('button'))b.disabled=true;
    refresh(live?'master':'rehearsal',input);
  }
  function button(name,action,secondary=false,extra={}){
    const b=add('button',name,actions);
    if(secondary)b.className='secondary';
    b.disabled=busy;
    b.onclick=()=>{
      if(action==='finish'&&confirming!==t.project){
        confirming=t.project;
        b.textContent='Confirm removal from Hub';
        add('small','Only the practice project and its fictional contacts will be removed. Review Drive files separately.',actions);
        return;
      }
      send({action,project:t.project,edition:t.edition,revision:t.revision,version:t.version,proposal:t.proposal,...extra});
    };
  }
  if(master){
    const done=j=>!!j.archived||j.phase==='Complete';
    const enabled=master.projects.filter(j=>j.edition!==null).sort((a,b)=>done(a)-done(b));
    const other=master.projects.filter(j=>j.edition===null&&j.id!==t.project);
    if(other.length&&roots.every(f=>f.state==='ready')){
      add('p','Connect an older project that doesn’t have a Master Sheet yet.');
      const picker=add('select','');
      picker.setAttribute('aria-label','Project to connect');
      add('option','Choose a project…',picker).value='';
      for(const j of other)add('option',j.name+' · '+j.code,picker).value=j.id;
      const enable=add('button','Connect Master Sheet');
      if(other.some(o=>o.id===selection))picker.value=selection;
      enable.disabled=busy||!picker.value;
      picker.onchange=()=>{selection=picker.value;enable.disabled=busy||!selection};
      enable.onclick=()=>send({action:'enroll',project:picker.value,revision:master.revision});
    }
    for(const job of enabled){
      const block=add('article','');
      add('b',job.name,block);
      add('small',(done(job)?'Completed':'Active')+' · '+job.code+(job.sheet?' · Master Sheet v'+job.edition:' · Preparing the Master Sheet…'),block);
      const row=add('div','',block);
      const id=encodeURIComponent(job.id);
      link('View project','/admin?open=project.'+id,row);
      link('Project files','/admin/drive/folder?project='+id,row);
      if(job.sheet)link('Master Sheet','https://docs.google.com/spreadsheets/d/'+job.sheet+'/edit',row);
      if(!live&&!t.project&&job.sheet&&!job.archived&&!job.problem&&!job.review&&!problem&&!pending){
        const copy=add('button','Create practice project for this client',block);
        copy.disabled=busy;
        copy.className='secondary';
        copy.onclick=()=>send({action:'startMaster',source:job.id,revision:master.revision});
      }
      if(job.problem)add('p',job.problem,block).className='warning';
      else if(job.review){
        add('h3','Review proposed changes',block);
        const changes=add('ul','',block);
        for(const text of job.summary)add('li',text,changes);
        const apply=add('button','Approve changes',block);
        apply.disabled=busy||pending||!!problem;
        apply.onclick=()=>send({action:'applyMaster',project:job.id,review:job.review,revision:master.revision});
        if(!fresh){signin.hidden=false;add('small','Confirm sign-in for billing and quote changes.',block)}
      }else if(job.sheet)add('p',job.syncMoves?
        'Move existing items in Takeoff or the Hub. The order and categories sync automatically. Use + for rates and measurements. Other Sheet edits still need review.':job.instantMoves?
        'In Takeoff, choose a category in Move to. The row moves in Sheets and resets to Use heading. Approve changes here only when you want to update the Hub.':
        'In Takeoff, drag a whole item row or choose a category in Move to. Review and approve changes here to update the Hub.',block);
    }
  }
  if(live)return;
  if(t.workspace)link('Administration',driveFolder+t.workspace,add('div',''));
  if(!t.project){
    add('small','Practice uses fictional records and sends no invitations.');
    if(!problem&&!pending&&roots.every(f=>f.state==='ready'))button('Start practice project','startMaster',true);
  }else if(t.master){
    add('small',t.code+' · Practice only');
    if(!t.walkthrough&&!pending&&!problem&&master?.projects.some(j=>j.id===t.project&&j.sheet&&!j.problem&&!j.review))
      button(t.complete?'Reopen practice project':'Mark practice complete',t.complete?'practiceReopen':'practiceComplete',true);
    if(t.choices?.length){
      add('p','Simulate the client’s choice for this fictional project.');
      for(const choice of t.choices)button(choice.option+' · '+cad(choice.total),'practiceChoice',true,choice);
    }
    button('Remove practice job from Hub','finish',true);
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

// Temporary authenticated operator controls for the single approved walkthrough.
// No actions on navigation. Use the ordinary access checks and current revision.
if(environment==='production'&&location.hash==='#springbank-check'){
  const panel=document.createElement('div');
  document.getElementById('summary').before(panel);
  const id='0fa37b58-32c4-4d5d-adef-895dccd5b806';
  const marker='Springbank walkthrough 0fa37b58';
  const show=(tag,text,parent=panel)=>{
    const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  };
  function control(name,run){
    const button=show('button',name);
    button.type='button';
    button.onclick=async()=>{
      for(const b of panel.querySelectorAll('button'))b.disabled=true;
      try{await run()}catch(err){show('p',err.message);document.title='Walkthrough · Check required'}
    };
  }
  async function inspect(){
    const [d,mail,drive]=await Promise.all([fetch('/draft').then(r=>r.json()),
      post('/admin/outreach',{action:'read',poll:true}),fetch('/admin/drive/status').then(r=>r.json())]);
    const job=d.projects.find(p=>p.code==='TN-DEMO-SPRINGBANK'&&p.name==='Springbank Node · Demo');
    const buyer=d.contacts.find(c=>c.id===job?.clientId&&c.name==='Club Nomad');
    const v=d.contacts.find(c=>c.id===id&&c.name===marker);
    if(!job||!buyer||!v||buyer.email!==v.email||job.vendors.length!==1||job.vendors[0].id!==id||
      job.lines.length!==2||!job.lines.every(l=>l.name.startsWith(marker+' ')))return;
    const project=job.id;
    const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),
      b=>b.toString(16).padStart(2,'0')).join('');
    if(await digest(project)!=='e5aec8b3e3744e04858e9f730fa54063b650966378221a81b51a3c7a8193dc47'||
       await digest(v.email)!=='77ecb508719fe22ec63e8e10ca9f2b74a9d69f78b08bb0b601130360cf305308')return;
    const client=job.portalGrants||[],vendor=v.portalAccount?.state;
    if(client.length>1||client.some(g=>g.person!==buyer.id)||!['active','pending','revoked'].includes(vendor))return;
    const tracking=mail.inbox.rows.find(x=>x.title===marker);
    const conversation=tracking?.link.split('/').at(-1)||'';
    panel.replaceChildren();
    const summary=[vendor,client.length?'shared':'removed',tracking?.last_event||'unlinked',drive.fresh?'confirmed':'confirm sign-in'];
    document.title='Walkthrough · '+summary.join(' · ');
    show('b','Springbank demo');
    show('p','Vendor '+summary[0]+' · Client '+summary[1]+' · '+summary[2]);
    if(tracking?.checked)show('small','Gmail last checked '+time(tracking.checked));
    if(!drive.fresh){
      const link=show('a','Confirm Team sign-in ↗');link.href=signin.href;link.target='_blank';link.rel='noopener';
    }else{
      const access=(person,action,options={})=>post('/admin/access',{id:person,action,revision:d.revision,values:{project},...options});
      if(vendor==='pending')control('Email new vendor invitation',async()=>{
        const r=await access(id,'resend',{delivery:'email',recipient:v.email});
        if(!r.setupCode||r.invite||r.delivery!=='sent')throw Error('Check invitation delivery before retrying.');
        panel.replaceChildren();
        show('b','Vendor invitation sent');
        show('p','Open the newest invitation in Club Nomad. Enter this one-time setup code on the invitation page.');
        show('output',r.setupCode);setTimeout(()=>panel.querySelector('output')?.remove(),300000);
        document.title='Walkthrough · Invitation sent';
        control('Refresh check',inspect);
      });
      if(vendor!=='revoked')control('Revoke test vendor',async()=>{await access(id,vendor==='active'?'revoke':'cancel');await inspect()});
      if(client.length)control('Remove test client access',async()=>{await access(buyer.id,'remove');await inspect()});
      if(vendor==='revoked'&&!client.length&&!drive.pending&&!drive.problem&&!tracking?.blocked){
        control('Remove walkthrough data',async()=>{
          panel.replaceChildren();
          show('p','Remove only the demo vendor, two test rows, two test messages and the Gmail tracking link. Keep Club Nomad, Springbank, the Master Sheet and security history.');
          control('Confirm cleanup',async()=>{
            const r=await post('/admin/access',{action:'clear-springbank-0fa37b58',project,revision:d.revision,conversation});
            panel.replaceChildren();
            document.title='Walkthrough · Cleaned · '+r.cleared+' messages · '+(r.unlinked?'unlinked':'no thread')+' · '+r.files.length+' files';
            show('b','Demo restored');show('p','Review the temporary Drive files before moving them to Trash.');
            for(const id of r.files){const link=show('a','Review file ↗');link.href='https://drive.google.com/open?id='+encodeURIComponent(id);link.target='_blank';link.rel='noopener'}
          });
          control('Cancel',inspect);
        });
      }
    }
    control('Refresh check',inspect);
  }
  inspect().catch(()=>{document.title='Walkthrough · Sign in again'});
}
