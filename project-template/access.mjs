import {$,btn,e,ib,icon,options,date,empty} from './ui.mjs';
import {editor,panel} from './forms.mjs';
import {iso,uid} from './model.mjs';
import {normalize,saveContact} from './hub-data.mjs';
import {directory,accessRecord,updateAccess,permissions,ownerEmail,portalName,changeAddress} from './access-data.mjs';
import {previewAccess} from './access-preview.mjs';
import {deliveryOptions,deliveryNotes,mailLink,refreshMail} from './backend/mail-controls.mjs';

const states={active:'Active',pending:'Invited',suspended:'Suspended',expired:'Expired',revoked:'Revoked',none:'No access'};
const kindName=kind=>kind==='vendor'?'Vendor':'Client';
const link=(key,label,ico='',id='')=>btn(key,label,ico,'link',id);
const primary=(key,label,ico='',id='')=>btn(key,label,ico,'btn primary',id);
const badge=state=>`<span class="hub-badge ${{active:'running',pending:'planning',suspended:'hold',expired:'hold'}[state]||''}">${states[state]}</span>`;
const backend=typeof document!=='undefined'&&document.body.hasAttribute('data-backend');
const production=backend&&document.body.hasAttribute('data-production');
const adminOnly=backend&&document.body.hasAttribute('data-admin-only');
const passkeys=backend&&document.body.hasAttribute('data-staging-portals');
const accessDay=()=>passkeys?new Date().toLocaleDateString('sv-SE',{timeZone:'America/Toronto'}):iso();
const disclaimer=adminOnly?'Owner-only staging. Client and vendor sign-in and invitations are disabled.':
  passkeys?(production?'This change updates access. No email will be sent.':'This change applies in staging only. No email will be sent.'):
  backend?'Staging only. Share the link manually. No email is sent.':'Local preview only. No emails are sent or live accounts changed.';
const fresh=()=>({query:'',kind:'',state:'',project:null,id:'',expanded:false,top:0});
const narrow=()=>matchMedia('(max-width:900px)').matches;
const historyLine=({day,label,detail,actor},full=false)=>`<div class="access-event">
    ${icon(label.includes('accepted')?'CircleCheck':label.includes('suspended')||label.includes('revoked')?'Pause':'ShieldCheck',17)}
    <div><b>${e(label)}${!full&&label.startsWith('Project access')?`<span> · ${e(detail.split(' · ')[0])}</span>`:''}</b>${full?`<small>${e(detail)}</small><small>${e(actor)}</small>`:''}</div>
    <small>${day===iso()?'Today':date(day,true)}</small></div>`;

function actionBar({state,shared}) {
  if(adminOnly)return '';
  const action=(key,label,ico,cls='btn')=>btn('accessAction',label,ico,cls,key);
  if(state==='active'||state==='suspended')return action('revoke','Revoke all','','link danger')+
    (state==='suspended'?action('resume','Restore access','RotateCcw','btn primary'):action('suspend','Suspend','Pause'));
  if(state==='pending'||state==='expired')return action('cancel','Cancel invite','','link danger')+
    (shared.length?action('resend',backend?'New link':'Resend','RotateCcw',state==='expired'?'btn primary':'btn'):'');
  return '';
}

function notice({state,account,user,shared,jobs,inviteUntil}) {
  if(adminOnly)return `<div class="access-note">${disclaimer}</div>`;
  if(!user.email)return `<div class="access-note">Add an email to invite this contact.${link('accessContact','Add email','Plus')}</div>`;
  const description={
    suspended:'All projects are blocked. Restore access to reopen unexpired projects.',
    pending:(passkeys&&deliveryNotes[account?.delivery]?deliveryNotes[account.delivery]+' ':'')+'Waiting for acceptance. Valid through '+date(inviteUntil,true)+(passkeys?' (Toronto time).':'.'),
    expired:shared.length?'The invitation expired. Create a new link to renew it.':'Choose a current project to renew the invitation.',
    revoked:'All access was revoked. A new invitation is required.',
    active:shared.length?'':'This contact has accepted their invitation. Choose a project to restore access.',
    none:'Choose a project to invite this contact.'
  }[state];
  if(!description||(!jobs.length&&!['suspended','expired'].includes(state)))return '';
  return `<div class="access-note">${description}${!backend&&state==='pending'?link('accessAction','Simulate acceptance','Check','accept'):''}</div>`;
}

function grantForm(row,{p,target,grant,expired}) {
  const {user,state}=row;
  const vendor=user.kind==='vendor';
  const invite=['none','revoked','expired'].includes(state);
  const check=(name,title,checked)=>`<label class="check"><input type="checkbox" name="${name}" ${checked?'checked':''}>${title}</label>`;
  const context=vendor?`<details class="access-scope full"><summary>Scope &amp; assigned tasks · ${p.tasks.filter(t=>target.taskIds.includes(t.id)).length}</summary>
    <p>${e(target.scope)}</p>${target.notes?`<p>${e(target.notes)}</p>`:''}
    ${p.tasks.filter(t=>target.taskIds.includes(t.id)).map(t=>`<p>• ${e(t.name)}</p>`).join('')}</details>`:'';
  const save=invite?(passkeys?'Create link only':'Create invitation'):grant?'Save changes':state==='pending'?'Add to invite':'Grant access';
  return editor(invite?'Invite to '+portalName(user.kind).toLowerCase():grant?'Edit project access':'Grant project access',
    `<div class="access-to full"><small>${portalName(user.kind)} · ${e(user.profile.name)}</small>
      <b>${e(user.name)}</b><span>${e(user.email)}</span></div>
    <div class="full access-job-name"><b>${e(p.name)}</b><small>${e(p.code)} · ${e(p.site)}</small></div>
    ${context}
    <fieldset class="full access-rights"><legend>What they can ${backend?'access':'view'}</legend>
      <div>${icon('Check',18)}${vendor?'Scope, site instructions & assigned tasks':'Progress, schedule & shared updates'}</div>
      ${vendor?'':check('quotes','Issued quotes',grant?.quotes)}
      ${backend&&!vendor?check('decide','Allow accepting and declining quotes',grant?.decide):''}
      ${check('invoices',vendor?'Their invoices & payments':'Issued invoices & payments',grant?.invoices)}
    </fieldset>
    <label class="full">Last day of access (optional)<input name="end" type="date" min="${accessDay()}" value="${expired?'':e(grant?.end)}"></label>
    ${passkeys&&invite?deliveryOptions():`<p class="hint full">${invite?'Invitations last up to 7 days. ':state==='active'?'Changes apply immediately. ':''}${passkeys?'Only selected projects are shared.':disclaimer}</p>`}
    ${grant?link('accessAction','Remove project access','X','remove'):''}`,save);
}

function confirmation(row,action,job) {
  const {user,shared}=row;
  const count=shared.length+' project'+(shared.length===1?'':'s');
  const name=e(user.name);
  const [title,body,save]={
    suspend:['Suspend access?',`${name} will lose access to all projects until you restore this account. Assignments and records stay intact.`,'Suspend access'],
    resume:['Restore access?',`${name} will regain access to ${count}. Expired grants stay closed.`,'Restore access'],
    revoke:['Revoke all access?',`Remove all ${portalName(user.kind).toLowerCase()} permissions for ${name}. A new invitation will be required. Other contacts keep their access.`,'Revoke all'],
    resend:backend?['Replace invitation link?',`Create a fresh link${passkeys?' and code':''} for ${e(user.email)} covering ${count}. The previous link will stop working immediately.`,'Create new link']:['Resend invitation?',`Renew the invitation for ${e(user.email)} for seven days. It covers ${count}.`,'Resend invitation'],
    accept:['Simulate acceptance?',`Preview what happens when ${name} accepts the invitation to ${count}.`,'Simulate acceptance'],
    cancel:['Cancel invitation?',`Cancel the invitation to ${e(user.email)} and clear all pending projects for this contact.`,'Cancel invitation'],
    remove:['Remove project access?',`Remove ${e(job?.p.name)} from ${name}’s portal. Other projects and the underlying assignment stay unchanged.`,'Remove access']
  }[action];
  if(passkeys&&action==='resend')return editor(title,`<p class="full">${body}</p>${deliveryOptions(true)}`,'Replace link only');
  return editor(title,`<p class="full">${body}</p><p class="hint full">${disclaimer}</p>`,save);
}

export function privateAdmin(projects,contacts,{dialog,show,commit,avatar,photo,status,select,assign,create,refresh,command,commandError}) {
  let filter=fresh(),records,current,edit,preview;
  const activeRow=()=>$('.access-list [aria-current=true]');
  const projectJobs=row=>row.jobs.filter(j=>!filter.project||j.p===filter.project);
  const start=(id='',project=null)=>{
    filter={...fresh(),project,id:project?'':id,expanded:!!id&&!project};
  };

  function projectRow(row,j) {
    const {p,grant,expired}=j;
    const {state,user}=row;
    const open=row.allowed.includes(j);
    const invite=['none','revoked','expired'].includes(state);
    const action=expired?'Renew':grant?'Edit':invite?'Invite':state==='pending'?'Add to invite':'Grant access';
    const end=grant?.end?(expired?'Expired ':'Through ')+date(grant.end,true):'';
    const hint=grant?permissions(user.kind,grant):'Not shared';
    return `<div class="access-job">
      ${photo(p)}
      <div class="access-job-name"><b>${e(p.name)}</b>
        <small>${e(hint)}${end?` <span class="${expired?'ended':''}">${end}</span>`:''}</small>
      </div>
      <div class="access-job-controls">
        ${open?btn('accessPreview','<span>Preview</span>','Eye','btn',p.id,`aria-label="Preview ${e(p.name)} as ${e(user.name)}"`):''}
        ${adminOnly?'':state==='suspended'?(grant?btn('accessRemove','Remove','','btn',p.id):''):btn('accessGrant',action,grant?'Pencil':'Plus',!grant||expired?'btn primary':'btn',p.id,
          `aria-label="${action} · ${e(p.name)}"`)}
      </div>
    </div>`;
  }

  function details(row) {
    const {user,state}=row;
    const {profile,person,kind,name,email}=user;
    const history=person.accessHistory||[];
    const jobs=projectJobs(row);
    const vendor=kind==='vendor';
    const scope=filter.project;
    const assignBtn=vendor?link('accessAssign','Assign project','Plus'):link('accessCreate','New project','Plus');
    const action=actionBar(row);
    return btn('accessBack','Portal access','ArrowLeft','link hub-back')+
      `<div class="hub-profile access-profile">${avatar({name})}
        <div><div class="access-kicker">${portalName(kind)} ${badge(row.status)}</div>
          <h2 tabindex="-1">${e(name)}</h2>
          <div class="access-identity">${link('accessProfile',e(profile.name)+icon('ArrowUpRight',14))}${email?`<span>${e(email)}</span>`:''}</div>
        </div>${ib('accessContact','Edit contact','Pencil')}</div>
      <div class="hub-inside">
        ${notice(row)}
        <div class="hub-sub"><h3>Project access ${jobs.length?`<small>${jobs.filter(j=>row.shared.includes(j)).length} of ${jobs.length} ${state==='active'?'shared':'selected'}</small>`:''}</h3>
          ${scope?link('accessClear','All projects','X'):jobs.length?assignBtn:''}</div>
        <div class="access-jobs">${jobs.map(j=>projectRow(row,j)).join('')||empty(vendor?'Assign this vendor to a project to get started.':
          passkeys&&projects.length?'No current projects for this client. Create one here or check the client under Projects → Edit project.':'Create a project for this client to get started.',assignBtn)}</div>
        <div class="hub-sub"><h3>Access history</h3>${history.length?link('accessHistory','View all','History'):''}</div>
        ${history.slice(0,3).map(event=>historyLine(event)).join('')||'<p class="hub-muted">No invitations or access changes yet.</p>'}
      </div>
      <div class="hub-bottom access-foot">${btn(passkeys?'accessHelp':'accessInfo',backend?'<span>Access help</span>':'<span>Preview only</span>','Info','link','',backend?'aria-label="Access help"':'aria-label="About preview access"')}${action}</div>`;
  }

  function welcome(){
    return `<section class="card portal-start" aria-label="Portal access">
      <div><span>${icon('ShieldCheck',20)} Portal access</span><h2 tabindex="-1">Share a project</h2>
      <p>Give each person a private view of their work.</p>
      <div>${primary('accessNew','Add client','Plus','client')}${btn('accessNew','Add vendor','Plus','btn','vendor')}</div>
      ${production?'':'<small>Staging only · Use fictional project details.</small>'}</div>
      <ol><li><b>Choose a contact</b>Add a client or vendor and their email address.</li>
      <li><b>Select a project</b>Choose a client’s project or assign a vendor’s scope and tasks.</li>
      <li><b>Send an invitation</b>Choose permissions, email a one-time link and share the setup code separately.${mailLink()}</li></ol></section>`;
  }
  function detail(focus=false) {
    const area=$('.access-detail');
    area.innerHTML=current?details(current):empty(adminOnly?disclaimer:'Select a contact to manage portal access.');
    area.scrollTop=0;
    $('.access-grid').classList.toggle('show-detail',!!current&&filter.expanded);
    if(focus&&narrow())$('h2',area)?.focus({preventScroll:true});
  }

  function display() {
    const {query,state,kind,project}=filter;
    const terms=normalize(query).split(/\s+/);
    const matches=records.filter(row=>{
      const {user,jobs}=row;
      if(state&&row.status!==state||project&&!jobs.some(j=>j.p===project))return false;
      const field=normalize([user.name,user.email,user.profile.name,user.profile.trade,
        ...jobs.flatMap(({p})=>[p.name,p.code,p.site])].join(' '));
      return terms.every(word=>field.includes(word));
    });
    const listBy=key=>matches.filter(row=>!key||row.user.kind===key);
    $('.access-grid .hub-segments').innerHTML=[['','All'],['client','Clients'],['vendor','Vendors']].map(([key,name])=>
      btn('accessKind',`${name}<span>${listBy(key).length}</span>`,'','hub-segment',key,`aria-pressed="${key===kind}"`)).join('');
    const list=listBy(kind);
    current=list.find(r=>r.user.id===filter.id)||list[0];
    filter.id=current?.user.id||'';
    const results=$('.access-list');
    const clear=link('accessReset','Clear filters');
    results.innerHTML=list.map(row=>{
      const {user,status}=row;
      const sub=[kindName(user.kind),user.profile.name===user.name?user.email:user.profile.name].filter(Boolean).join(' · ');
      return btn('accessSelect',avatar(user)+`<span class="hub-label"><b>${e(user.name)}</b><small>${e(sub)}</small></span>`+
        badge(status)+icon('ChevronRight',16),'','hub-row',user.id,`aria-current="${current===row}"`);
    }).join('')||(adminOnly&&!records.length?empty('No contacts yet. Use fictional records for staging.',link('accessNew','Add contact','Plus')):empty('No matching contacts.',clear));
    results.scrollTop=filter.top;
    results.onscroll=()=>filter.top=results.scrollTop;
    $('.access-grid .hub-foot').innerHTML=`<span role="status">${list.length} contact${list.length===1?'':'s'}</span>${kind||state||query||project?clear:''}`;
    detail();
  }

  function render() {
    edit=preview=null;
    document.title='Private administration · Operating Hub | Terranode';
    document.body.classList.remove('client');
    const order=Object.keys(states);
    const day=accessDay();
    records=directory(contacts).map(u=>accessRecord(projects,u,day))
      .sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status)||b.allowed.length-a.allowed.length||a.user.name.localeCompare(b.user.name));
    const grid=$('.hub-grid');
    if(passkeys&&!records.length){
      current=null;
      grid.className='hub-grid portal-empty';
      grid.innerHTML=welcome();
      refreshMail();
      return status();
    }
    grid.className='hub-grid access-grid';
    grid.innerHTML=`<section class="card hub-index" aria-label="Portal access">
      <div class="access-heading"><div><h2>Portal access</h2>${passkeys?mailLink():link('accessInfo','Owner · '+ownerEmail,'ShieldCheck')}</div>
        <select aria-label="Filter by access status" id="access-status">${options([['','All statuses'],...Object.entries(states)],filter.state)}</select>
      </div>
      ${filter.project?btn('accessReset','<span>'+e(filter.project.name)+'</span>'+icon('X',16),'FolderKanban','access-filter'):''}
      <div class="hub-tools"><label>${icon('Search',19)}<input type="search" id="access-search" value="${e(filter.query)}"
        aria-label="Search portal contacts" placeholder="Search people or projects"></label></div>
      <div class="hub-segments"></div>
      <div class="hub-results access-list"></div>
      <div class="hub-foot"></div>
    </section>
    <section class="card hub-detail access-detail" aria-label="Selected contact"></section>`;
    const update=(key,value)=>{
      filter[key]=value;
      filter.expanded=false;
      filter.top=0;
      display();
    };
    $('#access-search').oninput=ev=>update('query',ev.target.value);
    $('#access-status').onchange=ev=>update('state',ev.target.value);
    if(passkeys)refreshMail();
    display();
    activeRow()?.scrollIntoView({block:'nearest'});
    status();
  }
  function finish(message,id=filter.id) {
    dialog.close();
    filter={...filter,id,expanded:true};
    refresh();
    if(current?.user.id!==id){
      start(id);
      render();
    }
    commit(message);
  }

  function contactForm(user,selected) {
    edit={action:user?'contact':'new'};
    const kind=user?.kind||selected||filter.kind||'client';
    const person=user?.person;
    const account=user&&current.account;
    show(editor(user?'Edit portal contact':'Add portal contact',
      (user?`<b class="full">${portalName(kind)} · ${e(user.profile.name)}</b>`:
        `<label>Portal<select name="kind">${options([['client','Client'],['vendor','Vendor']],kind)}</select></label>
        <label>Profile<select name="profile"></select></label>
        <label class="full">New profile name<input name="company" maxlength="70" placeholder="Family or company name"></label>
        ${passkeys?'<p class="hint full">For an existing project, choose the client or vendor profile already linked to it.</p>':''}`)+
      `<label class="full">Contact name<input name="contact" value="${e(user?.name)}" required maxlength="80"></label>
       <label class="full">Email<input type="email" name="email" required value="${e(person?.email)}" maxlength="160"></label>
       <p class="hint full">${adminOnly?disclaimer:account&&account.state!=='revoked'?'Changing the email revokes all access for this person. Invite the new address separately.':
         'Saving a contact does not grant access. Choose which projects to share next.'}</p>`,user?'Save contact':'Add contact'));
    if(user)return;
    const role=$('[name=kind]',dialog),profiles=$('[name=profile]',dialog),company=$('[name=company]',dialog);
    const setProfile=()=>{
      company.closest('label').hidden=company.disabled=!!profiles.value;
      company.required=!profiles.value;
    };
    function list(preselect){
      const items=contacts.filter(c=>c.kind===role.value).sort((a,b)=>a.name.localeCompare(b.name));
      profiles.innerHTML=options([...items.map(c=>[c.id,c.name]),['','New profile…']],preselect||'');
      setProfile();
    }
    profiles.onchange=setProfile;
    role.onchange=()=>list();
    list(filter.project&&kind==='client'?filter.project.clientId:'');
    role.focus();
  }
  function savePerson(values,warn) {
    const {email,contact,kind,profile,company}=values;
    const changing=edit.action==='contact';
    const user=changing?current.user:null;
    const type=user?.kind||kind;
    const group=user?.profile||contacts.find(c=>c.id===profile&&c.kind===type);
    if(!['vendor','client'].includes(type)||(!group&&!company))return warn('Choose an existing profile or create one.');
    if(!contact||!email)return warn('Enter a name and email.');
    if(directory(contacts).some(u=>u.id!==user?.id&&u.kind===type&&u.email===email.toLowerCase()))
      return warn('This email is already listed in this portal. Search for the existing contact.');
    if(!group||group===user?.person){
      const result=saveContact(projects,contacts,type,group?.id,{...group,name:group?.name||company,contact,email});
      if(result.error)return warn(result.error);
      return finish(group?'Contact updated':'Profile added',result.person.id);
    }
    const person=user?.person||{id:uid()};
    changeAddress(person,email);
    Object.assign(person,{name:contact,email});
    if(!changing)(group.people??=[]).push(person);
    return finish(changing?'Contact updated':'Contact added',person.id);
  }
  function perform(action,id) {
    if(preview)return preview(action,id);
    if(action==='copyInvite'){
      const code=id==='code';
      const input=$(code?'.invitation-code':'.invitation-link',dialog);
      input.focus();
      input.select();
      const note=$('[role=status]',dialog);
      note.textContent='Copy the selected '+(code?'code.':'link.');
      navigator.clipboard?.writeText(input.value).then(()=>{note.textContent=code?'Code copied. Use a separate channel.':'Link copied.'}).catch(()=>{});
      return;
    }
    if(action==='accessNew')return contactForm(null,id);
    if(action==='accessHelp')return show(panel('Portal access',
      `<div class="access-info"><p><b>Invite once per person.</b> Select Invite beside a project and choose what to share. Additional projects can use the same sign-in.</p>
      <p>Connect Gmail to send from ${ownerEmail}. Select <b>Send invitation</b> to email the link or clear <b>Email invitation</b> to share it manually. Verify the recipient before giving them the code separately.</p>
      <p><b>New link</b> replaces both invitation details. <b>Suspend</b> blocks every project until you restore access. If someone loses access to their invited email or Google account, verify them independently before changing their profile or invitation.</p>
      <p>${production?'An invitation is emailed when you select Send invitation or Replace &amp; send.':'Use fictional project details. Staging sends real email when you select Send invitation or Replace &amp; send.'}</p>${mailLink()}</div>`,btn('close','Done')));
    if(action==='accessInfo')return show(panel('Private administration',
      `<div class="access-info"><b>${ownerEmail} · Company owner</b>
        <p>dp@terranode.ca and ms@terranode.ca forward to the owner mailbox. They do not have separate administrator accounts or individual activity records.</p>
        ${adminOnly?'':'<p>Invite each person to a specific project. Suspend blocks every project temporarily. Revoke all clears this person’s grants.</p>'}
        <p>${disclaimer}${production?'':' Use fictional data only.'}</p></div>`,btn('close','Done')));
    if(action==='accessKind'){
      filter.kind=id;filter.top=0;filter.expanded=false;
      return display();
    }
    if(action==='accessReset'){start();return render()}
    if(action==='accessSelect'){
      filter.id=id;filter.expanded=true;
      current=records.find(row=>row.user.id===id);
      for(const el of document.querySelectorAll('.access-list .hub-row'))el.setAttribute('aria-current',el.dataset.id===id);
      return detail(true);
    }
    if(!current)return;
    const {user,jobs}=current;
    const job=jobs.find(j=>j.p.id===id);
    switch(action){
      case 'accessBack':
        filter.expanded=false;
        detail();
        activeRow()?.scrollIntoView({block:'nearest'});
        return activeRow()?.focus({preventScroll:true});
      case 'accessClear':start(user.id);return render();
      case 'accessProfile':return select(user.kind,user.profile);
      case 'accessContact':return contactForm(user);
      case 'accessCreate':return create(user.profile);
      case 'accessAssign':{
        const choices=projects.filter(p=>!p.archivedOn&&!jobs.some(j=>j.p===p));
        return show(panel('Assign project',`<h3>${e(user.profile.name)}</h3><div class="hub-pick">${choices.map(p=>
          btn('accessPickJob',`<span class="hub-label"><b>${e(p.name)}</b><small>${e(p.site)}</small></span>${icon('ChevronRight')}`,'','hub-jump',p.id)).join('')||'<p>No other current projects are available.</p>'}</div>`,btn('close','Cancel')));
      }
      case 'accessPickJob':return assign(projects.find(p=>p.id===id),user.profile.id);
      case 'accessGrant':
        if(!user.email)return contactForm(user);
        if(!job)return;
        edit={action:'grant',job};
        show(grantForm(current,job));
        if(passkeys)refreshMail();
        if(backend&&user.kind==='client'){
          const quotes=$('[name=quotes]',dialog),decide=$('[name=decide]',dialog);
          quotes.onchange=()=>{if(!quotes.checked)decide.checked=false};
          decide.onchange=()=>{if(decide.checked)quotes.checked=true};
        }
        return;
      case 'accessRemove':
        edit={action:'remove',job};
        return show(confirmation(current,'remove',job));
      case 'accessAction':
        edit={action:id,job:id==='remove'?edit.job:null};
        show(confirmation(current,id,edit.job));
        if(passkeys&&id==='resend')refreshMail();
        return;
      case 'accessHistory':
        return show(panel('Access history',`<p class="access-history-title">${e(user.name)} · ${portalName(user.kind)}</p>`+
          user.person.accessHistory.map(event=>historyLine(event,true)).join(''),btn('close','Done')));
      case 'accessPreview':
        if(job&&current.allowed.includes(job))
          preview=previewAccess(projects,user,id,{dialog,show,status,exit:refresh});
    }
  }
  async function submit(values,warn) {
    if(!edit)return;
    if(['new','contact'].includes(edit.action))return savePerson(values,warn);
    const fields={project:edit.job?.p.id,quotes:values.quotes==='on',invoices:values.invoices==='on',end:values.end};
    if(command){
      const submit=$('button[type=submit]',dialog);
      if(submit.disabled)return;
      submit.disabled=true;
      const id=current.user.id,action=edit.action,email=current.user.email;
      const sending=passkeys&&values.sendEmail==='on';
      const original=submit.textContent;
      const form=submit.form;
      const block=event=>event.preventDefault();
      if(sending){
        submit.textContent='Sending…';
        form.setAttribute('aria-busy','true');
        form.inert=true;
        dialog.addEventListener('cancel',block);
      }
      try{
        const result=await command('access',{id,action,values:{...fields,decide:values.decide==='on'},
          ...sending?{delivery:'email',recipient:email}:{}});
        dialog.close();
        filter={...filter,id,expanded:true,project:projects.find(p=>p.id===filter.project?.id)||null};
        refresh();
        if(current?.user.id!==id){start(id);render()}
        if(result.invite||result.setupCode){
          const link=result.invite?location.origin+'/invite?role='+current.user.kind+'#'+result.invite:'';
          if(result.setupCode){
            const copy=(name,label,value)=>`<div class="invite-copy"><label>${label}<input aria-label="${label}" class="invitation-${name}" readonly value="${e(value)}"></label>
              ${btn('copyInvite','Copy '+name,'','btn',name)}</div>`;
            const state=result.delivery||'manual';
            const title={sent:'Invitation sent',manual:'Invitation ready',unknown:'Check your Sent folder',failed:'Email not sent'}[state];
            show(panel(title,
              `<div class="invite-share"><p>For <b>${e(email)}</b> · ${portalName(current.user.kind)}<br>Valid through ${date(current.inviteUntil,true)} (Toronto time) · Shown once</p>
              <div class="mail-outcome ${state}">${deliveryNotes[state]}</div>
              ${link?copy('link','Invitation link for manual sharing',link):''}
              ${copy('code','Give this code separately by phone or text',result.setupCode)}
              <small>Verify the recipient first. This code works only with the latest invitation. A new link replaces both the link and the code.</small>
              <p role="status"></p></div>`,btn('close','Done','','btn primary')));
            const details=$('.invite-share',dialog);
            function clear(){
              if(dialog.open&&details.isConnected)return;
              details.remove();
              dialog.removeEventListener('close',clear);
            }
            dialog.addEventListener('close',clear);
            return;
          }
          show(panel('Your invitation is ready',
            `<p>For <b>${e(email)}</b> only. Open this link to test the invitation with that address.</p>
             <input class="invitation-link" aria-label="Invitation link" readonly value="${e(link)}">
             <p role="status">Copy it now. Creating another link will invalidate this one.</p>`,
            btn('close','Done')+btn('copyInvite','Copy link','','btn primary')));
          const field=$('.invitation-link',dialog);
          field.select();
          function clearLink(){
            if(dialog.open&&field.isConnected)return;
            field.remove();
            dialog.removeEventListener('close',clearLink);
          }
          dialog.addEventListener('close',clearLink);
        }
      }catch(error){
        if([400,412,429].includes(error.status)&&$('#message',dialog)){
          warn(error.message);
          if(error.status===412)queueMicrotask(refreshMail);
        }
        else commandError(error);
      }finally{
        dialog.removeEventListener('cancel',block);
        form.inert=false;
        form.removeAttribute('aria-busy');
        submit.disabled=false;
        submit.textContent=original;
      }
      return;
    }
    const result=updateAccess(projects,contacts,current.user.id,edit.action,fields);
    if(result.error)return warn(result.error);
    finish(result.message);
  }
  return {render,start,perform,submit,get context(){return filter.project?.id},assigned:label=>finish(label)};
}
