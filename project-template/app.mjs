import {workspaceHistory} from './workspace-history.mjs';
import {home,teamNav} from './backend/site-nav.mjs';
import logo from '../dist/terranode-logo-reverse.svg';
import symbol from '../dist/terranode-symbol.svg';
import { $, e, btn, icon, ib, date, money, empty } from './ui.mjs';
import { sample,invoiceSample } from './sample.mjs';
import { quoteOptions, quantityFromDimensions, iso, uid, blankProject, blankLine, totals, planningOption, paymentSchedule, proposal, filled, editItem, categories, moveLine, keepPriceOrder, saveRevision, decideRevision } from './model.mjs';
import { overview } from './overview.mjs';
import { schedule, mountPlan } from './schedule.mjs';
import { sourcing, mountOrders } from './sourcing.mjs';
import { removeTask } from './orders.mjs';
import {displaySetting} from './quote-display.mjs';
import { estimate, rows, updateAmounts, visibleLines, syncChoices, categoryHeader } from './estimate.mjs';
import { actualCosts, mountCosts } from './actual.mjs';
import { clientProject } from './client-data.mjs';
import { clientView, scheduleList } from './documents.mjs';
import { vendorPreview } from './vendor-admin.mjs';
import { operatingHub } from './hub.mjs';
import { clients,nextCode,reconcileContacts,renameProfile,saveProject } from './hub-data.mjs';
import { hubSample,sampleEntries,portfolioExample,accessExample } from './hub-sample.mjs';
import { signed, saveInvoice, balance, recordPayment, readAmount, paymentError } from './billing.mjs';
import { invoices, invoiceView, invoiceSettings, mountInvoice, paymentHistory } from './invoices.mjs';
import {defaultInvoiceProfile,invoiceProfile as readInvoiceProfile} from './invoice-profile.mjs';
import {reader} from './proposal-reader.mjs';
import { quotes, proposalView, planForm, reviewQuote, previewField } from './quotes.mjs';
import { enableLineDrag } from './move.mjs';
import { settingsPage, mountSettings } from './settings.mjs';
import { panel, moveForm, movePositions, lineForm, getLine, lineCalc, taskForm, newProjectForm, mountClientPicker, orderForm, paymentForm } from './forms.mjs';

import {shareQuote} from './backend/share-quote.mjs';
import {post,signOut} from './backend/request.mjs';
import {refreshDrive} from './backend/drive-controls.mjs';
import {changesSince,mergeDecisions,watchWorkspace} from './backend/owner-updates.mjs';
import {ownerEmail} from './access-data.mjs';

const backend=document.body.hasAttribute('data-backend');
if(document.body.hasAttribute('data-google-owner'))addEventListener('focus',refreshDrive);
const sections = [
  ['Overview','LayoutDashboard'],['Estimate','Calculator'],['Quotes','FileText'],
  ['Schedule','CalendarDays'],['Sourcing','Package'],['Invoices','ReceiptText'],['Actual costs','Wallet'],['Project settings','Settings']
];
const hubName='Operating Hub';
const dialog=$('dialog');
const offline=location.protocol==='file:';
const routes=offline?null:workspaceHistory({history,location});
let projects, contacts, entries, hub, p, revision=0, view='Overview', client=false, clientData, vendor, filter, undo, timer, draftTimer;
let saving=false, dirty=false, conflict=false, error=false, pendingNotice='';
let commanding=false,redrawTimer;
let edit=null, draftInvoice, reviewedQuote, estimatePosition, settingsEditor;
let invoiceProfile=structuredClone(defaultInvoiceProfile);
const resetFilter=()=>{filter={cat:'',bucket:'',search:'',closed:new Set(),fold:false}};
const saveStatus=()=>conflict?'Reload changes':error?'Retry save':settingsEditor?.pending?'Unsaved changes':offline?'Session preview':dirty||saving?'Saving…':backend?'Saved':'Saved locally';
function status() {
  const el=$('#saved');
  if (!el) return;
  el.innerHTML=icon(error||conflict?'Info':settingsEditor?.pending?'Pencil':offline?'Eye':'CloudCheck')+`<span>${saveStatus()}</span>`;
  el.classList.toggle('accent',error||conflict);
  el.title=saveStatus();
  el.setAttribute('aria-label',el.title);
}
let writing;
function save(){
  if(!writing)writing=writeDraft().finally(()=>{writing=null});
  return writing;
}
async function writeDraft() {
  if(offline||conflict)return;
  saving=true;
  error=false;
  status();
  try {
    let retried=false;
    while(dirty) {
      dirty=false;
      const r=await fetch('/draft',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,projects,contacts,entries})});
      if(!r.ok){
        // A decision may win the lock just before an autosave. Retry once
        // only if the entire gap is covered by server-owned quote decisions.
        if(backend&&r.status===409&&!retried){
          retried=true;
          const update=await changesSince(revision,AbortSignal.timeout(6000)).catch(()=>null);
          if(update&&applyDecisions(update)){dirty=true;continue}
        }
        conflict=r.status===409;
        if(backend)throw Object.assign(new Error((await r.json()).error),{status:r.status});
        throw Error();
      }
      revision=(await r.json()).revision;
      refreshDrive();
    }
    if(pendingNotice&&view===hubName&&!client&&!vendor)notify(pendingNotice);
    pendingNotice='';
  } catch (err) {
    dirty=true;
    error=true;
    if(backend&&[401,428].includes(err.status))return reauthenticate();
    if(backend&&err.status)return notify(err.message);
    notify(conflict?'Another tab has saved changes. Reload to review.':'Save failed. Choose Retry save to try again.');
  } finally {saving=false;status()}
}
function reauthenticate(){
  show(panel('Confirm your sign-in',
    '<p>Sign in again in another tab. Return here to retry the change without losing your work.</p>',
    btn('close','Back')+'<a class="btn primary" href="/login?next=/admin" target="_blank" rel="noopener">Sign in</a>'));
}
async function accountPanel(recoveryHelp=false){
  const google=document.body.hasAttribute('data-google-owner');
  const production=document.body.hasAttribute('data-production');
  const security=google?`<section class="owner-security">
    <strong>Google Workspace</strong>
    <p>This browser stays signed in for up to 8 hours. Sign in again after 30 minutes idle. Sensitive changes require a Google sign-in within the past 10 minutes.</p>
    <p role="status">Checking recovery status…</p>
    <details ${recoveryHelp?'open':''}><summary>Manage the recovery passkey</summary>
      <p>Regular sign-in only needs Google. To check or replace your recovery passkey, open <a href="/login?security=passkey" target="_blank" rel="noopener">passkey settings</a>.</p>
      <ol><li>To replace a lost key, sign in with the same Google account. Choose <b>Lost your passkey?</b> and request recovery.</li>
      <li>Approve this browser in Render within one hour. Only approve a fingerprint you see on your own device.</li>
      <li>Return to passkey settings in that browser. Replacing the key signs out other sessions and requires reconnecting Drive and Gmail.</li></ol>
    </details>${$('.security-grid')?'':btn('openSecurity','Security & activity','ShieldCheck','link')}</section>`:'';
  const owner=google?`<p><b>${e(ownerEmail)}</b> · ${production?'Owner':'Staging owner'}</p>${security}
    <p>The dp and ms aliases forward to the owner mailbox. They have no separate sign-in. ${document.body.hasAttribute('data-staging-portals')?'Clients and vendors use separate, invitation-only portals.':'Client and vendor access is disabled.'}</p>`:
    '<p>Owner workspace · Staging</p>';
  show(panel('Terranode · Administration',owner+
    `<p>${production?'Changes are stored in your private workspace.':'Use fictional project details. Changes are stored in staging.'} ${document.body.hasAttribute('data-staging-portals')?'Invitations, quote links, viewing codes and self-tests send real mail. <a href="/admin/mail" target="_blank" rel="noopener">Manage project email</a> · <a href="/admin/drive" target="_blank" rel="noopener">Manage Google Drive</a>':'No emails are sent.'}</p>`,
    btn('close','Back')+btn('signOut','Sign out','ArrowLeft','btn primary')));
  if(!google)return;
  const status=dialog.querySelector('.owner-security [role=status]');
  try{
    const response=await fetch('/admin/security');
    if(!response.ok)throw Error();
    const {pending,replaced}=await response.json();
    status.textContent=pending?'Recovery requested. Verify the current key in passkey settings to cancel pending requests.':
      'No pending recovery requests.';
    if(replaced)status.textContent+=' Passkey replaced on '+new Date(replaced).toLocaleString()+'.';
  }catch{status.textContent='Unable to check recovery status. Reopen your account to retry.'}
}
async function command(path,body){
  clearTimeout(draftTimer);
  await save();
  if(dirty||conflict||error)throw Error('Resolve unsaved changes before continuing.');
  commanding=true;
  try{
    const result=await post('/admin/'+path,{revision,...body});
    replaceWorkspace(result);
    return result;
  }finally{commanding=false}
}
function replaceWorkspace(result){
  revision=result.revision;
  invoiceProfile=result.invoiceProfile??invoiceProfile;
  undo=null;
  const projectId=p.id;
  projects.splice(0,projects.length,...result.projects);
  contacts.splice(0,contacts.length,...result.contacts);
  entries.splice(0,entries.length,...result.entries);
  p=projects.find(job=>job.id===projectId)||projects[0]||blankProject();
  status();
}
function commandError(err){
  if(err.status===409){conflict=true;status()}
  if([401,428].includes(err.status))return reauthenticate();
  show(panel('Change not saved','<p>'+e(err.message)+'</p>',btn('close','Back')+
    (conflict?btn('reload','Reload saved copy','RotateCcw','btn primary'):'')));
}
function change(label,fn,full=true) {
  undo={project:structuredClone(p),view:client?null:view};
  fn();
  p.activity.unshift({label,date:iso()});
  dirty=true;
  save();
  if(full) render();
}
function notify(message,canUndo=false) {
  const toast=$('#toast');
  clearTimeout(timer);
  toast.innerHTML=e(message)+(canUndo?btn('undo','Undo','Undo2','link'):'');
  toast.classList.add('show');
  timer=setTimeout(()=>toast.classList.remove('show'),4500);
}
function selectProject(id,initialView='Overview',ref,saved) {
  const job=projects.find(x=>x.id===id&&!x.archivedOn);
  if(saved?.project&&!job){initialView=hubName;saved=null}
  p=job||projects.find(x=>!x.archivedOn)||projects[0]||blankProject();
  p.invoiceProfile=structuredClone(invoiceProfile);
  if(!projects.length)initialView=hubName;
  if(!offline)sessionStorage.setItem('tn-project',p.id);
  undo=null;
  estimatePosition=null;
  $('#toast').classList.remove('show');
  client=!!saved&&location.hash==='#client-view';
  vendor=saved&&location.hash==='#vendor-view'?previewVendor(saved?.project===p.id?saved.vendor:undefined):null;
  if((client||vendor)&&(saved?.returnTo===hubName||sections.some(([page])=>page===saved?.returnTo)))initialView=saved.returnTo;
  go(initialView,ref??(saved?.project===p.id?saved.ref:''));
  if(ref&&initialView==='Schedule')focusTask(ref,'move');
  if(ref&&['Estimate','Sourcing','Actual costs'].includes(initialView)){
    const line=p.lines.find(l=>l.id===ref);
    const option=initialView==='Estimate'?p.option:planningOption(p);
    if(line&&line.scope!=='Both'&&line.scope!==option){
      if(initialView!=='Estimate'&&signed(p)){
        const review=$('.cost-review');
        if(review&&line.actual.some(filled))review.open=true;
        return notify('This item is outside the accepted '+option+' scope.');
      }
      return notify('Switch to '+line.scope+' scope to view this item.');
    }
    if(initialView==='Estimate')return revealItem(ref);
    const id=CSS.escape(ref);
    const row=$(`[data-material="${id}"],[data-cost-id="${id}"]`);
    row?.scrollIntoView({block:'center'});
    row?.querySelector('button')?.focus({preventScroll:true});
  }
}
function autosave() {
  dirty=true;
  status();
  clearTimeout(draftTimer);
  draftTimer=setTimeout(save,300);
}
function hubCommit(label) {
  undo=null;
  reconcileContacts(projects,contacts);
  dirty=true;
  if(offline)return notify(label);
  pendingNotice=label;
  clearTimeout(draftTimer);
  save();
}
function hubPreview(job,id) {
  if(job.archivedOn)return;
  p=job;
  undo=null;
  if(!offline)sessionStorage.setItem('tn-project',p.id);
  if(id)vendor=previewVendor({id,job:p.id});
  else client=true;
  go(hubName);
}
function previewVendor(saved) {
  const refresh=()=>go(view,filter.ref);
  return vendorPreview(projects,p,{dialog,show,refresh,contacts,commit(job,label){
    dialog.close();
    undo=null;
    job.activity.unshift({label,date:iso()});
    reconcileContacts(projects,contacts);
    dirty=true;
    save();
    refresh();
    notify(label);
  }},saved);
}
function go(name,ref='') {
  if(p.archivedOn||!projects.length){name=hubName;client=false;vendor=null}
  $('#toast').classList.remove('show');
  if(view==='Estimate'&&name==='Quotes'&&$('.takeoff')){
    estimatePosition={filter,option:p.option,scroll:$('.grid-scroll')?.scrollTop||0,y:window.scrollY};
  }
  const restore=name==='Estimate'&&view==='Quotes'&&estimatePosition?.option===p.option?estimatePosition:null;
  view=name;
  resetFilter();
  if(restore)filter=restore.filter;
  if(name==='Quotes'||name==='Invoices')filter.ref=ref;
  if(name!=='Quotes')estimatePosition=null;
  if(!offline&&name!==hubName&&!client&&!vendor){
    sessionStorage.setItem('tn-section-'+p.id,name);
    hub.remember(p);
  }
  if(vendor||client||name!==hubName)routes?.visit(vendor?'#vendor-view':client?'#client-view':'#'+pageKey(name),
    {project:p.id,ref,returnTo:name,vendor:vendor?.state});
  render();
  if(restore)$('.grid-scroll')?.scrollTo(0,restore.scroll);
  window.scrollTo(0,restore?.y||0);
  $('#app h1')?.focus({preventScroll:true});
}
function sectionLink([name,ico],compact=false) {
  const label=compact&&name==='Project settings'?'Settings':name;
  return btn('go',`<span>${label}</span>`,compact?'':ico,compact?'section-link':'nav-item',name,
    `aria-label="${name}" title="${name}" ${view===name?'aria-current="page"':''}`);
}

function nav() {
  const group=(label,items)=>`<div class="section-title">${label}</div>${items.map(item=>sectionLink(item)).join('')}`;
  const mark=`<img src="${e(logo)}" alt="Terranode"><img src="${e(symbol)}" alt="Terranode">`;
  return `<div class="shade" data-action="hide"></div><aside id="sidebar">
    <div class="brand">${backend?`<a href="https://terranode.ca/" aria-label="Terranode home">${mark}</a>`:mark}${ib('hide','Close navigation','X','','ib mobile')}</div>
    <nav aria-label="Project">
      ${btn('go','<span>Operating Hub</span>','PanelsTopLeft','nav-item hub-home',hubName,'aria-label="Operating Hub" title="Operating Hub"')}
      ${group('Edit project',sections.slice(0,5))}
      ${group('Financials',sections.slice(5,7))}
      <div class="rule"></div>
      ${sectionLink(sections[7])}
    </nav>
    <div class="spacer"></div>
    <div class="side-bottom">
      ${btn('about',backend?'<span>Account & sign out</span>':'<span>Template preview</span>','Info','nav-item','',backend?'title="Account & sign out"':'title="Template preview"')}
      <div class="user"><span class="avatar">TN</span><span>Terranode<small>Administrator</small></span>
        ${ib('collapse','Collapse sidebar','PanelLeftClose','','ib desktop')}</div>
    </div>
    </aside>`;
}

function header() {
  const tabs=items=>`<div class="section-set">${items.map(item=>sectionLink(item,true)).join('')}</div>`;
  const preview=(action,label,ico)=>btn(action,`<span>${label}<span> view</span></span>`,ico,'client-button','',
    `aria-label="${label} view" title="Preview ${label.toLowerCase()} view"`);
  return `<header id="top">
    ${btn('nav','',backend?'PanelsTopLeft':'Menu','ib mobile','','aria-label="Open project navigation" title="Project navigation" aria-controls="sidebar" aria-expanded="false"')+ib('collapse','Expand sidebar','PanelLeftOpen','','ib expand')}
    <div class="crumb"><div class="anchored">${btn('projects',`<span>${e(p.name)}</span>`+icon('ChevronDown',15),'FolderKanban','switch','',
      `aria-expanded="false" title="${e(p.name)} · Switch project"`)}</div></div>
    ${btn('saved','','','link','','id="saved"')}
    <div class="preview-switch" role="group" aria-label="Portal previews">
      ${preview('client','Client','Eye')}${preview('vendor','Vendor','Building2')}
    </div>
    <div class="anchored">${btn('quick',`<span>Quick add</span>`+icon('ChevronDown',14),'Plus','btn quick','','aria-label="Quick add" title="Quick add" aria-expanded="false"')}</div>
  </header>
  <nav class="project-strip" aria-label="Project sections">
    ${ib('scrollSections','Previous sections','ChevronLeft','-1','section-arrow')}
    <div class="project-tabs">${tabs(sections.slice(0,4))}${tabs(sections.slice(4))}</div>
    ${ib('scrollSections','More sections','ChevronRight','1','section-arrow')}
  </nav>`;
}

function toggleNavigation(open) {
  const trigger=$('#top [data-action="nav"]');
  if(!trigger)return;
  document.body.classList.toggle('nav-open',open);
  trigger.setAttribute('aria-expanded',String(open));
  $('#work').inert=open;
  (open?$('#sidebar [data-action="hide"]'):trigger).focus({preventScroll:true});
}

function sectionArrows(tabs){
  tabs.previousElementSibling.hidden=tabs.scrollLeft<2;
  tabs.nextElementSibling.hidden=tabs.scrollWidth-tabs.clientWidth-tabs.scrollLeft<2;
}
function positionTabs(){
  const tabs=$('.project-tabs');
  if(!tabs)return;
  if(!tabs.clientWidth){
    if(document.body.classList.contains('nav-open'))toggleNavigation(false);
    return;
  }
  const active=$('[aria-current]',tabs);
  // Phones paginate in two groups. On tablets the same links form one row.
  tabs.scrollLeft=active.parentElement.offsetWidth?active.parentElement.offsetLeft:
    active.offsetLeft-(tabs.clientWidth-active.offsetWidth)/2;
  sectionArrows(tabs);
}
// Mobile browser controls and keyboards change the viewport height mid-task.
// Let scroll snapping keep the chosen group until the layout changes.
for(const breakpoint of ['(max-width:760px)','(max-width:1239px)']){
  matchMedia(breakpoint).addEventListener('change',positionTabs);
}
addEventListener('resize',()=>{
  const tabs=$('.project-tabs');
  if(tabs?.clientWidth)sectionArrows(tabs);
});

function focusTask(id,part) {
  const row=$(`[data-task="${CSS.escape(id)}"]`);
  if(!row)return;
  row.scrollIntoView({block:'nearest'});
  $(part==='status'?'select':`[data-drag="${part}"]`,row)?.focus({preventScroll:true});
}

function editTask(id,patch,part,range) {
  const task=p.tasks.find(t=>t.id===id);
  if(!task||Object.keys(patch).every(k=>patch[k]===task[k]))return;
  const label=part==='status'?task.name+' · '+patch.status:task.name+' · '+date(patch.start)+' – '+date(patch.end);
  const previous=filter.range;
  const top=$('.plan-scroll').scrollTop;
  change(label,()=>{
    Object.assign(task,patch);
    filter.range=range;
  });
  undo.task={id,part,previous};
  $('.plan-scroll').scrollTop=top;
  focusTask(id,part);
  notify(label,true);
}

function render() {
  clearTimeout(redrawTimer);
  settingsEditor=null;
  document.body.classList.toggle('client',!!(client||vendor));
  document.body.classList.remove('nav-open');
  const pages={'Overview':overview,'Estimate':estimate,'Quotes':quotes,'Schedule':schedule,
    'Sourcing':sourcing,'Invoices':invoices,'Actual costs':actualCosts,'Project settings':settingsPage};
  document.title=`${client?'Client preview':view} · ${p.name} | Terranode`;
  if(client||vendor){
    dialog.replaceChildren();
    $('#toast').replaceChildren();
    clientData=client?clientProject(p):null;
    $('#app').innerHTML=vendor?vendor.render():clientView(clientData);
    if(vendor)document.title='Vendor preview · '+$('main h1').textContent+' | Terranode';
    return status();
  }
  clientData=null;
  if(view===hubName){
    document.title='Operating Hub | Terranode';
    return hub.render();
  }
  const amounts=totals(p);
  $('#app').innerHTML=nav()+`<div id="work">${backend?`<header class="tn-bar">${home(e(logo))}${teamNav()}</header>`:''}${header()}<main>${pages[view](p,amounts,filter)}</main></div>`;
  if(view==='Overview'&&$('[data-job-sheet]'))refreshDrive();
  $('.project-tabs').addEventListener('scroll',ev=>sectionArrows(ev.currentTarget));
  positionTabs();
  if($('.settings-page')){
    settingsEditor=mountSettings($('.settings-page'),p,projects,filter,{
      status,amounts,canUndo:undo?.settings,clients:clients(contacts),
      preview:draft=>show(panel('Draft quote',proposalView(proposal(draft)),btn('close','Back to settings'),true)),
      save:values=>{
        change('Updated project settings',()=>{
          if(values.client!==p.client)renameProfile(projects,contacts.find(c=>c.id===p.clientId),values.client);
          Object.assign(p,values);
        },false);
        undo.settings=true;
        render();
        $('main h1').focus({preventScroll:true});
        notify(offline?'Settings updated for this session':'Project settings updated');
      }
    });
  }
  if($('.cost-board')){
    $('.cost-undo').disabled=undo?.view!==view;
    mountCosts($('main'),amounts.plan,filter,(line,patch,field)=>{
      const l=p.lines.find(item=>item.id===line.id);
      const label=field==='receipt'?'Updated notes for ':line.logged?'Recorded costs for ':'Cleared costs for ';
      change(label+l.name,()=>Object.assign(l,patch),false);
      undo.cost={id:l.id,field};
      $('.cost-undo').disabled=false;
    },notify);
  }
  if($('.supply-board'))mountOrders($('.supply-board'),p,filter,(item,patch)=>{
    change('Updated order for '+item.name,()=>Object.assign(item,patch),false);
    $('.delivery-undo').disabled=false;
  });
  if($('.planner'))mountPlan($('.planner'),p,filter,editTask);
  if($('.bill-form'))mountInvoice($('.bill-form'),p,rememberInvoice,reviewInvoice);
  const activeBill=$('.bill-records [aria-current]');
  if(activeBill){
    const list=activeBill.parentElement;
    list.scrollTop=Math.max(0,activeBill.getBoundingClientRect().bottom-list.getBoundingClientRect().bottom);
  }
  if($('.delivery-undo'))$('.delivery-undo').disabled=undo?.view!==view;
  status();
}

function rememberInvoice(scope,draft) {
  (p.invoiceDrafts??={})[scope]=draft;
  undo=null;
  dirty=true;
  save();
}
function reviewInvoice(bill) {
  draftInvoice=bill;
  const ready=signed(p);
  const footer=ib('print','Print or save as PDF','Printer')+btn('close','Back to edit')+
    (ready?btn('saveBill',backend?'Save invoice':'Save sample invoice','Save','btn primary',bill.ref):'');
  const note=ready?'<p class="invoice-note">Saving adds this invoice to the client view for anyone with invoice access. No email will be sent.</p>':'';
  show(panel(ready?'Review invoice':'Preview invoice',invoiceView(bill,true)+note,footer,true));
}

function popup(b,items) {
  if(b.getAttribute('aria-expanded')==='true'){hidePop();return}
  hidePop();
  b.setAttribute('aria-expanded','true');
  b.insertAdjacentHTML('afterend',`<div class="popover">${items}</div>`);
  $('.popover button').focus();
}
function hidePop() {
  const pop=$('.popover');
  if(!pop) return;
  pop.previousElementSibling.setAttribute('aria-expanded','false');
  pop.remove();
}
function show(html) {
  dialog.innerHTML=html;
  if(!dialog.open) dialog.showModal();
  dialog.querySelector('.scroll').scrollTop=0;
  dialog.querySelector('input:not([type=radio])')?.focus({preventScroll:true});
}
function confirmAction(label,detail,action,id,ok) {
  show(panel(label,`<p>${e(detail)}</p>`,btn('close','Cancel')+btn(action,ok,'','btn primary',id)));
}

// Keep the draft on screen until the user chooses how to leave it.
function leaveSettings(next) {
  if(!settingsEditor?.pending)return next();
  if(document.body.classList.contains('nav-open'))toggleNavigation(false);
  show(panel('Save changes before leaving?','<p>Your project settings have unsaved changes.</p>',
    btn('close','Keep editing')+btn('leave','Discard')+btn('apply','Save changes','Save','btn primary')));
  $('[data-action=leave]',dialog).onclick=()=>{dialog.close();settingsEditor.reset();next()};
  $('[data-action=apply]',dialog).onclick=()=>{dialog.close();if(settingsEditor.save())next()};
}
function openForm(action,id) {
  const l=p.lines.find(x=>x.id===id);
  const t=p.tasks.find(x=>x.id===id);
  edit={action,id};
  switch(action){
    case 'new':
      show(newProjectForm({...blankProject(),code:nextCode(projects)},clients(contacts)));
      return mountClientPicker(dialog);
    case 'planTerms':{
      show(planForm(p));
      const form=$('form',dialog);
      form.oninput=()=>{
        const total=Array.from(form.querySelectorAll('[name^=share]')).reduce((v,input)=>v+Math.round(+input.value*100),0)/100;
        const output=$('output',form);
        output.value=total+'%';
        output.classList.toggle('unbalanced',total!==100);
      };
      return;
    }
    case 'move':
      show(moveForm(l,totals(p).lines));
      return $('[name=moveCat]',dialog).focus();
    case 'line':
      edit.line=l||blankLine(+(id||filter.cat||0));
      return show(lineForm(edit.line,!l,p));
    case 'order':return show(orderForm(l,p.tasks));
    case 'task':return show(taskForm(t));
    case 'paid':{
      const bill=p.invoices.find(i=>i.ref===id);
      if(client||!bill||!balance(bill))return;
      edit.paymentId=uid();
      return show(paymentForm(bill));
    }
  }
}

function updated(label,fn,canUndo=false,confirmation=label) {
  const top=$('.grid-scroll,.supply-scroll')?.scrollTop||0;
  const left=$('.grid-scroll,.supply-scroll')?.scrollLeft||0;
  dialog.close();
  change(label,fn);
  $('.grid-scroll,.supply-scroll')?.scrollTo(left,top);
  notify(confirmation,canUndo);
}

function revealItem(id) {
  const row=$(`[data-item="${CSS.escape(id)}"]`);
  if(!row)return;
  row.scrollIntoView({block:'nearest'});
  $('.grip',row).focus({preventScroll:true});
}

function moveItem(id,drop) {
  const lines=moveLine(p.lines,id,drop);
  if(lines===p.lines)return dialog.close();
  const item=p.lines.find(l=>l.id===id);
  const label=item.cat===drop.cat?'Reordered '+item.name:'Moved '+item.name+' to '+categories[drop.cat];
  const previous=structuredClone(filter);
  updated(label,()=>{
    p.lines=keepPriceOrder(p.lines,lines);
    if(filter.cat!=='')filter.cat=String(drop.cat);
    if(filter.search&&!visibleLines(totals(p),filter).some(l=>l.id===id))filter.search='';
    filter.closed.delete(drop.cat);
  },true,item.cat===drop.cat?'Item reordered':'Moved to '+categories[drop.cat]);
  undo.move={id,previous};
  $('.undo').disabled=false;
  revealItem(id);
}
enableLineDrag(moveItem);

dialog.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  const f=Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,v.trim()]));
  const warn=message=>{$('#message').textContent=message;$('#message').scrollIntoView({block:'nearest'})};
  if([...form.querySelectorAll('[required]:enabled')].some(el=>!el.value.trim()))return warn('Please fill in the required fields.');
  if(form.hasAttribute('data-invoice-profile')){
    const button=form.querySelector('[type=submit]');
    if(button.disabled)return;
    let profile;
    try{profile=readInvoiceProfile(f)}catch(err){return warn(err.message)}
    button.disabled=true;
    try{
      if(backend)await command('billing',{profile});
      else{
        invoiceProfile=profile;
        for(const job of projects)job.invoiceProfile=structuredClone(profile);
        dirty=true;await save();
        if(error||conflict)throw Error('Resolve the workspace save before continuing.');
      }
      draftInvoice=null;
      dialog.close();render();notify('Billing details saved for future invoices.');
    }catch(err){if([401,409,428].includes(err.status))commandError(err);else warn(err.message)}
    finally{button.disabled=false}
    return;
  }
  if(vendor)return vendor.submit(form,f,warn);
  if(view===hubName&&!client)return hub.submit(form,f,warn);
  const {action,id}=edit;
  const l=p.lines.find(x=>x.id===id);
  switch(action){
    case 'new': {
      const {item,error}=saveProject(projects,contacts,f);
      if(error)return warn(error);
      dialog.close();
      dirty=true;save();
      selectProject(item.id);
      notify('Project created');
      break;
    }
    case 'planTerms':{
      const paymentPlan=Array.from({length:5},(_,i)=>({label:f['milestone'+i],share:+f['share'+i]})).filter(row=>row.share);
      try{paymentSchedule(0,paymentPlan)}catch(error){return warn(error.message)}
      const optionTitles=Object.fromEntries(quoteOptions.map((k,i)=>[k,(f['title'+i]||'').trim()]).filter(([,v])=>v));
      return updated('Updated quote terms',()=>Object.assign(p,{paymentPlan,optionTitles,summaryOnly:!!f.summaryOnly}));
    }
    case 'move':return moveItem(id,{cat:+f.moveCat,anchor:f.before});
    case 'line':{
      const next=getLine(f,edit.line,p.summaryOnly);
      if(!next.rates.some(filled)&&!filled(next.fixed))return warn('Enter a rate or a fixed sell price.');
      const item={...edit.line,...next};
      const lines=l?p.lines.map(x=>x===l?item:x):[...p.lines,item];
      try {
        for(const option of quoteOptions)totals({...p,option,lines});
      } catch {return warn('Amount too large. Check rates and quantity.')}
      if(!l)resetFilter();
      updated((l?'Edited ':'Added ')+item.name,()=>{
        if(l)Object.assign(l,item);else p.lines.push(item);
        if(item.scope!=='Both')p.option=item.scope;
      },true);
      if(!l&&view==='Estimate'){
        const field=$(`[data-item="${item.id}"] [data-field=qty]`);
        field?.scrollIntoView({block:'nearest'});
        field?.focus({preventScroll:true});
      }
      break;
    }
    case 'task':{
      if(f.end<f.start)return warn('Finish must be on or after the start date.');
      const t=p.tasks.find(x=>x.id===id);
      const task=t||{id:uid()};
      filter.range=null;
      updated((t?'Updated ':'Added ')+f.name,()=>{
        Object.assign(task,f);
        if(!t)p.tasks.push(task);
      },true);
      if(view==='Schedule')focusTask(task.id,'move');
      break;
    }
    case 'order':updated('Updated order for '+l.name,()=>Object.assign(l,f),true);break;
    case 'paid':{
      const bill=p.invoices.find(i=>i.ref===id);
      if(client||!bill||!dialog.open)return;
      const entry={id:edit.paymentId,amount:readAmount(f.amount),date:f.date};
      const error=paymentError(bill,entry);
      if(error)return warn(error);
      updated('Payment recorded · '+money(entry.amount,true)+' · '+id,()=>recordPayment(bill,entry),false,'Payment recorded · '+money(entry.amount,true));
      break;
    }
  }
});
dialog.addEventListener('input',({target})=>{
  const calc=$('#calc');
  if(calc){
    const form=$('form',dialog);
    if(target.name==='qty')for(const field of form.querySelectorAll('[name^=dim]'))field.value='';
    const item={...edit.line,...getLine(Object.fromEntries(new FormData(form)),edit.line,p.summaryOnly)};
    try{
      if(target.name.startsWith('dim')||target.name==='qty'){
        const qty=form.elements.qty;
        const measured=quantityFromDimensions(item.dimensions);
        qty.step=filled(measured)?'any':'0.0001';
        qty.min=filled(measured)?'0':'0.0001';
        if(target.name!=='qty')qty.value=item.qty=measured;
      }
      const result=lineCalc(item,p);
      calc.innerHTML=result.html;
      syncChoices(form.elements.display,result.choices);
    }catch{calc.textContent='Check rates and quantities.'}
  }
});

function refreshRows() {
  const pane=$('.grid-scroll');
  const left=pane?.scrollLeft||0,top=pane?.scrollTop||0;
  $('#rows').innerHTML=rows(totals(p),filter,p.summaryOnly);
  const grid=$('.grid-scroll');
  if(grid)grid.scrollTo(left,top);
}
function editEstimate(el,commit) {
  const key=el.dataset.field;
  const markup=el.id==='markup';
  const fixed=el.id==='option-price';
  const line=markup||fixed?null:p.lines.find(l=>l.id===el.dataset.line);
  const value=el.value;
  let next,t;
  try {
    if(!el.validity.valid)throw Error(el.validationMessage);
    if(fixed){
      next={...p.optionPrices};
      if(value==='')delete next[p.option];
      else next[p.option]=el.valueAsNumber;
      t=totals({...p,optionPrices:next});
    }else if(markup) t=totals({...p,markup:+value});
    else {
      next=editItem(line,key,key==='display'?displaySetting(value,line,p.summaryOnly):value);
      const lines=p.lines.map(l=>l===line?next:l);
      t=totals({...p,lines});
      if(commit&&line.scope==='Both')for(const option of quoteOptions)totals({...p,lines,option});
    }
  } catch(err) {
    updateAmounts(totals(p),filter,line?.id,p.summaryOnly);
    if(commit){
      el.value=fixed?p.optionPrices?.[p.option]??'':markup?p.markup:key.startsWith('rate')?line.rates[+key.slice(-1)]:line[key];
      notify(err.message);
    }
    return;
  }
  if(commit){
    if(fixed){
      if(next[p.option]!==p.optionPrices?.[p.option])
        change((value?'Set ':'Cleared ')+p.option+' fixed price',()=>p.optionPrices=next,false);
    }else if(markup)change('Updated estimate markup',()=>p.markup=+value,false);
    else {
      change('Updated '+line.name,()=>Object.assign(line,next),false);
      if(key==='qty'){el.step='0.0001';el.min='0.0001';el.removeAttribute('title')}
      if(key.startsWith('rate')||key==='waste')el.defaultValue=value;
      // Remove a non-matching row after the edit, without rebuilding the other inputs.
      if(filter.bucket!==''&&!t.lines.find(l=>l.id===line.id).costs[filter.bucket]){
        const row=el.closest('[data-item]');
        const group=el.closest('.sheet').querySelector('[data-category="'+line.cat+'"]');
        const count=visibleLines(t,filter).filter(l=>l.cat===line.cat).length;
        row.remove();
        if(!count)group.remove();
        else group.outerHTML=categoryHeader(line.cat,t,filter,p.summaryOnly);
        if(!$('[data-item]')&&!$('[data-category]'))refreshRows();
      }
    }
    $('.undo').disabled=false;
  }
  updateAmounts(t,filter,line?.id,p.summaryOnly);
}

function groupDisplay(el) {
  const ids=new Set(visibleLines(totals(p),filter).filter(l=>l.cat===+el.dataset.group).map(l=>l.id));
  change('Updated client display for '+ids.size+' items',()=>{
    for(const line of p.lines){
      if(!ids.has(line.id))continue;
      Object.assign(line,editItem(line,'display',displaySetting(el.value,line,p.summaryOnly)));
    }
  },false);
  el.value='';
  $('.undo').disabled=false;
  updateAmounts(totals(p),filter,null,p.summaryOnly);
}

const estimateField=el=>el.dataset.line||el.id==='markup'||el.id==='option-price';
document.addEventListener('click',({target})=>{
  if(!target.closest('#clear-price'))return;
  const input=$('#option-price');
  input.value='';
  editEstimate(input,true);
  input.focus();
});
document.addEventListener('change',({target:el})=>{
  if(el.dataset.quote){
    const key=el.dataset.quote;
    if(!el.validity.valid){
      el.value=p[key];
      previewField(el);
      return notify('Quote validity must be between 1 and 365 days.');
    }
    const value=key==='validity'?+el.value:el.value.trim();
    el.value=value;
    if(value!==p[key])change(key==='validity'?'Updated quote validity':'Updated client note',()=>p[key]=value,false);
    return;
  }
  if(el.name==='taskId'){
    const task=p.tasks.find(t=>t.id===el.value);
    const need=$('[name=need]',dialog);
    need.readOnly=!!task;
    if(task)need.value=task.start;
    return;
  }
  if(el.name==='moveCat'){
    const item=p.lines.find(l=>l.id===edit.id);
    $('[name=before]',dialog).innerHTML=movePositions(totals(p).lines,item,+el.value);
    return;
  }
  if(estimateField(el))return editEstimate(el,true);
  if(el.dataset.group!=null)return groupDisplay(el);
  if(el.id==='scope'){
    resetFilter();
    change('Switched to '+el.value+' scope',()=>p.option=el.value);
  }
  if(el.id==='category'||el.id==='bucket') {
    filter[el.id==='category'?'cat':'bucket']=el.value;
    refreshRows();
  }
});
document.addEventListener('input',({target:el})=>{
  if(el.dataset.quote)return previewField(el);
  if(el.id==='search'){filter.search=el.value;refreshRows()}
  if(el.type==='number'&&estimateField(el))editEstimate(el,false);
});
document.addEventListener('focusin',({target})=>{
  if(target.matches('.work-row input[type=number], #markup, #option-price, .bill-form input[type=number], input[name=amount]'))target.select();
});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'){
    $('.popover')?.previousElementSibling.focus();
    hidePop();
    if(document.body.classList.contains('nav-open'))toggleNavigation(false);
  }
  if(ev.key==='Enter'&&ev.target.matches('#markup,#option-price')){ev.preventDefault();ev.target.blur()}
  if(ev.key==='Enter'&&ev.target.matches('input[type=number][data-field]')){
    ev.preventDefault();
    const inputs=[...document.querySelectorAll('[data-field="'+ev.target.dataset.field+'"]')];
    const next=inputs[inputs.indexOf(ev.target)+(ev.shiftKey?-1:1)];
    if(next){next.focus();next.select()}else ev.target.blur();
  }
});


function openRevision(q) {
  const buttons=!backend&&client&&q.status==='Pending'?btn('decline','Decline','','btn',q.ref)+btn('accept','Accept quote','Check','btn primary',q.ref):btn('close','Close');
  const total=`<div class="decision-total">${ib('print','Print or save as PDF','Printer')}
    <span>Total incl. HST</span><b>${money(q.total,true)}</b></div>`;
  show(panel('Quote revision',reader(q,clientData?.quotes||[q]),total+buttons,true));
}

document.addEventListener('click',ev=>{
  const button=ev.target.closest('[data-action]');
  if(settingsEditor?.pending&&!dialog.open&&['go','client','vendor','selectProject','new','line','task','projectForms','projectAccess'].includes(button?.dataset.action)){
    if(button.dataset.action==='go'&&button.dataset.id===view){
      if(document.body.classList.contains('nav-open'))toggleNavigation(false);
      return;
    }
    return leaveSettings(()=>perform(button));
  }
  perform(button);
});

async function perform(b) {
  const {action,id}=b?.dataset||{};
  if(!['projects','quick'].includes(action))hidePop();
  if(!b)return;
  if(action==='openSecurity'&&document.body.hasAttribute('data-google-owner')){
    dialog.close();
    return leaveSettings(()=>{
      hub.restore('security');
      client=false;vendor=null;go(hubName);
    });
  }
  if(action==='recoveryHelp'&&document.body.hasAttribute('data-google-owner'))return accountPanel(true);
  if(action==='accessInfo'&&document.body.hasAttribute('data-google-owner'))return accountPanel();
  if(backend&&action==='signOut'){
    await save();
    if(dirty||error||settingsEditor?.pending)return notify('Save your changes before signing out.');
    try{await signOut('owner')}catch(err){commandError(err)}
    return;
  }
  if(backend&&['accept','decline','accepted','declined'].includes(action))return;
  if(vendor&&!['close','print','vendor','saved','reload'].includes(action))return vendor.perform(action,id);
  if(view===hubName&&!client&&!vendor&&!['close','saved','reload','about'].includes(action))return hub.perform(action,id);
  const source=clientData||p;
  const q=source?.quotes.find(x=>x.ref===id);
  const bill=source?.invoices.find(x=>x.ref===id);
  const print=ib('print','Print or save as PDF','Printer');
  switch(action) {
    case 'close':return dialog.close();
    case 'nav':return toggleNavigation(true);
    case 'hide':return toggleNavigation(false);
    case 'scrollSections':{
      const tabs=$('.project-tabs');
      const group=id==='1'?tabs.lastElementChild:tabs.firstElementChild;
      return tabs.scrollTo({left:group.offsetWidth?group.offsetLeft:tabs.scrollLeft+Number(id)*tabs.clientWidth});
    }
    case 'collapse':return document.body.classList.toggle('collapsed');
    case 'go':return go(id);
    case 'editPricing':{
      go('Estimate');
      const price=$('#markup:enabled')||$('#option-price');
      price?.focus();
      return;
    }
    case 'client':client=!client;return go(view,filter.ref);
    case 'vendor':vendor=vendor?null:previewVendor();return go(view,filter.ref);
    case 'projects':return popup(b,btn('go',hubName,'PanelsTopLeft','menu-item',hubName)+projects.filter(x=>!x.archivedOn).map(x=>btn('selectProject',e(x.name),x===p?'Check':'FolderKanban','menu-item',x.id)).join('')+btn('new','New project','FolderPlus','menu-item'));
    case 'selectProject':return selectProject(id);
    case 'quick':return popup(b,btn('line','Estimate item','Calculator','menu-item')+btn('task','Schedule task','CalendarDays','menu-item')+
      btn('projectForms','Project forms','FileText','menu-item')+btn('projectAccess','Manage access','ShieldCheck','menu-item')+btn('new','New project','FolderPlus','menu-item'));
    case 'projectAccess':dialog.close();hub.projectAccess(p);return go(hubName);
    case 'projectForms':hub.projectForms(p);return go(hubName);
    case 'scheduleTask':go('Schedule');return focusTask(id,'move');
    case 'toggle':filter.closed.has(+id)?filter.closed.delete(+id):filter.closed.add(+id);refreshRows();return $('.group[data-id="'+id+'"]')?.focus();
    case 'clear':resetFilter();return render();
    case 'fold':
      filter.fold=!filter.fold;
      filter.closed=new Set(filter.fold?p.lines.map(l=>l.cat):[]);
      b.innerHTML=icon(filter.fold?'Plus':'Minus')+(filter.fold?'Expand all':'Collapse all');
      return refreshRows();
    case 'bucket':go('Estimate');filter.bucket=id;return render();
    case 'planTerms':case 'move':case 'line':case 'task':case 'order':case 'new':case 'paid':return openForm(action,id);
    case 'undo':
      if(undo){
        const top=$('.grid-scroll,.plan-scroll,.supply-scroll')?.scrollTop||0;
        const cost=view==='Actual costs'&&!client&&undo.cost;
        if(cost)filter.restoreCost=cost.id;
        const task=view==='Schedule'&&!client&&undo.task;
        if(task)filter.range=task.previous;
        const move=view==='Estimate'&&!client&&undo.move;
        if(move)filter=move.previous;
        if(undo.settings&&p.client!==undo.project.client)
          renameProfile(projects,contacts.find(c=>c.id===p.clientId),undo.project.client);
        Object.assign(p,undo.project);undo=null;dirty=true;save();render();
        $('.grid-scroll,.plan-scroll,.supply-scroll')?.scrollTo(0,top);
        if(cost){
          const row=$(`[data-cost-id="${CSS.escape(cost.id)}"]`);
          if(row?.offsetHeight){
            row.scrollIntoView({block:'nearest'});
            if(cost.field==='receipt')$('.cost-note',row).click();
            else $(`[data-actual="${cost.field}"]`,row).focus({preventScroll:true});
          }
        }
        if(task)focusTask(task.id,task.part);
        if(move)revealItem(move.id);
        notify('Undone');
      }
      return;
    case 'delete':return confirmAction('Remove '+(edit.action==='task'?'task':'item')+'?',edit.action==='task'?'Linked materials will keep their current delivery dates.':'Linked cost and sourcing entries will also be removed. Saved documents stay unchanged.','remove',edit.id,'Remove');
    case 'remove':{
      const key=edit.action==='task'?'tasks':'lines';
      updated('Removed '+p[key].find(x=>x.id===id).name,()=>{
        if(key==='tasks')removeTask(p,id);
        else p.lines=p.lines.filter(x=>x.id!==id);
      },true);
      return;
    }
    case 'quote':{
      const draft=proposal(p);
      if(!draft.groups.length)return show(panel('Quote preview',empty('Include at least one estimate item first.'),btn('editEstimate','Open estimate','Calculator','btn primary')));
      const footer=signed(p)?'Contract already accepted':btn('reviewQuote','Review &amp; save','Save','btn primary');
      return show(panel('Quote preview',proposalView(draft),print+btn('editEstimate','Edit estimate')+btn('showVersion','Quote details')+footer,true));
    }
    case 'editEstimate':dialog.close();if(view!=='Estimate')go('Estimate');return;
    case 'shareQuote':
      if(!backend||client||!q)return;
      try{await shareQuote(p.id,q.ref,dialog,show,commandError)}catch(err){commandError(err)}
      return;
    case 'showVersion':dialog.close();return go('Quotes',id);
    case 'reviewQuote':{
      const draft=proposal(p);
      const alternatives=quoteOptions.filter(option=>option!==p.option).map(option=>proposal({...p,option}))
        .filter(q=>q.total>0&&q.groups.length&&(q.scopeTitle||p.lines.some(l=>l.scope===q.option)||p.optionPrices?.[q.option]!=null||q.option==='Base'));
      reviewedQuote={draft,alternatives};
      return show(panel('Publish for client review?',reviewQuote(p,draft,alternatives),
        btn('close','Cancel')+btn('saveQuote','Save &amp; publish','Save','btn primary',draft.ref)));
    }
    case 'saveQuote':{
      const draft=reviewedQuote?.draft;
      if(!draft||draft.ref!==id||signed(p)||q)return;
      const alternatives=reviewedQuote.alternatives.filter(item=>Array.from(dialog.querySelectorAll('[name=publishOption]:checked')).some(el=>el.value===item.ref));
      const revisionNote=$('[name=revisionNote]',dialog)?.value.trim()||'';
      if(backend){
        b.disabled=true;
        try{
          const result=await command('quotes',{project:p.id,reviewed:draft,alternatives,revisionNote});
          reviewedQuote=null;
          dialog.close();
          go('Quotes',id);
          notify(result.message);
        }catch(err){commandError(err)}
        finally{b.disabled=false}
        return;
      }
      reviewedQuote=null;
      dialog.close();
      change('Saved '+id,()=>{
        for(const item of [draft,...alternatives].reverse())if(saveRevision(p,item)&&revisionNote)p.quotes[0].revisionNote=revisionNote;
      },false);
      go('Quotes',id);
      return notify('Revision saved to sample client view');
    }
    case 'clientSchedule':return show(panel('Full schedule',scheduleList(clientData),btn('close','Done'),true));
    case 'asClient':{
      client=true;go(view,id);
      const copy=clientData.quotes.find(item=>item.ref===id);
      if(copy)openRevision(copy);
      return;
    }
    case 'chooseQuote':case 'revision':if(q&&client)openRevision(q);return;
    case 'accept':case 'decline':return confirmAction(action==='accept'?'Accept quote?':'Decline quote?',id+' · '+money(q.total,true)+' including HST. This records a sample decision only.',action==='accept'?'accepted':'declined',id,'Confirm');
    case 'accepted':case 'declined':
      if(!client||q?.status!=='Pending')return;
      return updated('Quote '+action+' · '+id,()=>decideRevision(p,id,action==='accepted'?'Accepted':'Declined'));
    case 'invoiceSettings':
      if(client||vendor)return;
      edit=null;
      return show(invoiceSettings(invoiceProfile));
    case 'saveBill':
      if(client||!dialog.open||draftInvoice?.ref!==id)return;
      dialog.close();
      if(!saveInvoice(p,draftInvoice))return notify('The draft changed. Review it again.');
      draftInvoice=null;
      undo=null;
      p.activity.unshift({label:'Saved '+id,date:iso()});
      dirty=true;
      save();
      go('Invoices',id);
      return notify(backend?(document.body.hasAttribute('data-production')?'Invoice added to the workspace.':'Invoice added to the staging workspace.'):'Invoice saved to sample client view');
    case 'invoice':return go('Invoices');
    case 'selectBill':{
      const list=b.closest('.bill-records');
      const top=list?.scrollTop;
      go('Invoices',id);
      if(list){
        $('.bill-records').scrollTop=top;
        $('.bill-records [aria-current]').focus({preventScroll:true});
      }
      return;
    }
    case 'payments':return show(panel('Payment history',paymentHistory(bill),btn('close','Done')));
    case 'bill':return show(panel('Invoice',invoiceView(bill),print+btn('close','Close'),true));
    case 'print':return window.print();
    case 'activity':return show(panel('Project activity',p.activity.map(a=>`<div class="event"><i></i><span>${e(a.label)}</span><small>${date(a.date,true)}</small></div>`).join('')||empty('No activity yet.')));
    case 'saved':
      if(conflict)return confirmAction('Reload saved copy?','Changes in this tab that could not be saved will be lost.','reload','','Reload');
      if(error)return save();
      if(settingsEditor?.pending)return settingsEditor.save();
      // The saved indicator also explains the scope of this preview.
    case 'about':
      if(backend)return accountPanel();
      return show(panel(view===hubName?hubName:'Master Project Template',`<p>This is an internal preview. Use sample records only. No invitations are sent and Drive folders are links only.</p><p>${offline?'Changes last until this file is reloaded.':'Edits are saved on this Mac in temporary review storage.'}</p><p>${view===hubName?'Select a project to see its team and schedule. Use Clients and Vendors to see all the work linked to each profile.':'Choose New project to start with an empty template, or open Estimate to try a takeoff and preview a quote.'}</p>`,btn('close','Done')));
    case 'reload':dirty=false;settingsEditor=null;return location.reload();
  }
}

const pageKey=name=>name.toLowerCase().replace(' ','-');
const portfolioKind=()=>location.hash==='#vendor-portfolio'?'vendor':location.hash==='#client-portfolio'?'client':!location.hash?document.body.dataset.portfolio:'';
const securityPage=()=>location.hash==='#security-activity'&&document.body.hasAttribute('data-google-owner');
// The hosted owner starts with projects. Keep explicit admin links and the
// standalone administration walkthrough on their own screens.
const adminPage=()=>securityPage()||location.hash==='#private-administration'||
  (!backend&&!location.hash&&document.body.hasAttribute('data-admin'));
const linkedPage=()=>location.hash==='#forms'||portfolioKind()||adminPage()?hubName:[[hubName],...sections].find(([name])=>pageKey(name)===(location.hash.slice(1)||document.body.dataset.start))?.[0];
function restoreRoute(saved){
  const preview=['#client-view','#vendor-view'].includes(location.hash);
  const target=linkedPage()||(preview?view:hubName);
  if(dialog.open)dialog.close();
  if(target===hubName&&!preview){
    const tab=securityPage()?'security':adminPage()?'admin':location.hash==='#forms'?'form':portfolioKind()||'project';
    hub.restore(tab,saved?.hub);
  }
  selectProject(saved?.project||p.id,target,undefined,saved||{});
}
window.addEventListener('popstate',()=>{
  if(!p||!routes)return;
  routes.traverse(restoreRoute,settingsEditor?.pending?leaveSettings:null);
});
async function start(){
  // Fragments are only visible here. Explicit Hub, project and security
  // bookmarks must survive even when a bare Team visit opens the dashboard.
  if(document.body.hasAttribute('data-dashboard')&&!location.hash&&!location.search)
    return location.replace('/admin/outreach');
  try{
    const response=offline?null:await fetch('/draft');
    if(backend&&response.status===401)return location.replace('/login?next=/admin');
    if(response&&!response.ok)throw Error('Workspace unavailable.');
    const data=offline?{}:await response.json();
    if(backend&&![data.projects,data.contacts,data.entries].every(Array.isArray))throw Error('Incomplete workspace.');
    revision=data.revision||0;
    invoiceProfile=data.invoiceProfile??data.projects?.find(job=>job.invoiceProfile)?.invoiceProfile??structuredClone(defaultInvoiceProfile);
    const seed=!data.projects&&document.body.dataset.start==='operating-hub'?hubSample():data;
    projects=seed.projects||[offline&&document.body.dataset.start==='invoices'?invoiceSample():sample()];
    contacts=seed.contacts||[];
    reconcileContacts(projects,contacts);
    if(!backend&&document.body.dataset.start==='operating-hub'&&revision<=1){
      portfolioExample(projects,contacts);
      accessExample(projects,contacts);
    }
    entries=seed.entries||(document.body.dataset.start==='operating-hub'&&revision<=1?sampleEntries(projects,contacts):[]);
    hub=operatingHub(projects,contacts,entries,{dialog,show,status,commit:hubCommit,autosave,
      navigate:(hash,hub,passive)=>routes?.visit(hash,{hub},passive),
      command:backend?command:null,commandError,notify,startSecurity:securityPage(),
      startForms:location.hash==='#forms'||(!location.hash&&document.body.hasAttribute('data-forms')),
      startPortfolio:portfolioKind(),startAdmin:adminPage(),
      resume:job=>{
        const last=!offline&&sessionStorage.getItem('tn-section-'+job.id);
        return sections.some(([page])=>page===last)?last:null;
      },
      open:(job,page,ref)=>selectProject(job.id,page,ref||''),preview:hubPreview});
    if(offline)selectProject(null,linkedPage()||'Overview');
    else routes.restore(saved=>{
      if(backend&&location.hash==='#new-project'){
        hub.restore('project');
        selectProject(null,hubName);
        return hub.perform('hubNew');
      }
      const record=backend&&new URLSearchParams(location.search).get('open');
      if(record){
        const [kind,id]=record.split('.');
        const item=kind==='project'?projects.find(j=>j.id===id):contacts.find(c=>c.kind===kind&&c.id===id);
        if(!item){
          selectProject(null,hubName);
          return notify('This record is unavailable.');
        }
        const section=linkedPage();
        if(kind==='project'&&!item.archivedOn&&['Overview','Schedule','Invoices','Quotes'].includes(section))
          return selectProject(id,section);
        hub.restore(kind,{id,expanded:true,group:item.archivedOn?'archive':'current'});
        return selectProject(kind==='project'?id:null,hubName);
      }
      if(saved?.hub&&saved.hash===location.hash)hub.restore(saved.hub.tab,saved.hub);
      selectProject(saved?.project||sessionStorage.getItem('tn-project'),linkedPage()||'Overview',undefined,saved||{});
    });
    if(backend)watchWorkspace(()=>revision,syncWorkspace,()=>{
      if(editing())notify('Sign in again to resume live updates.');
      else reauthenticate();
    });
    if(!offline&&!data.projects){dirty=true;save()}
  }catch(error){
    console.error(error);
    $('#app').innerHTML=empty(backend?'Could not load the workspace.':'Could not load the preview.',btn('reload','Try again'));
  }
}
window.addEventListener('beforeunload',ev=>{if(settingsEditor?.pending||!offline&&(dirty||saving)){ev.preventDefault();ev.returnValue=true}});
if(backend)addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
function editing(){
  return dirty||saving||commanding||error||conflict||dialog.open||settingsEditor?.pending||
    $('.popover,.intake-desk form,.first-project form:focus-within,body.moving,.rescheduling,#app :active')||
    document.activeElement?.matches('input,textarea,select,[contenteditable=true]');
}
function applyDecisions(update){
  const previousOption=planningOption(p);
  if(!mergeDecisions(projects,revision,update))return false;
  revision=update.revision;
  refreshDrive();
  // Older undo copies must never resurrect a pending quote.
  if(undo&&update.decisions.some(d=>d.project===undo.project.id))undo=null;
  const relevant=update.decisions.filter(d=>d.project===p.id);
  const hubSummary=view===hubName&&!['#forms','#private-administration','#security-activity','#vendor-portfolio'].includes(location.hash);
  const planning=['Sourcing','Actual costs'].includes(view)&&relevant.some(d=>d.status==='Accepted');
  if(!vendor&&(hubSummary||planning||relevant.length&&(client||['Overview','Quotes','Invoices'].includes(view)))){
    clearTimeout(redrawTimer);
    const previousFilter=filter;
    function redraw(){
      if(document.hidden)document.addEventListener('visibilitychange',redraw,{once:true});
      else if(editing())redrawTimer=setTimeout(redraw,400);
      else{
        if(planning&&filter===previousFilter&&previousOption!==planningOption(p))resetFilter();
        render();
      }
    }
    redraw();
  }
  const d=relevant.at(-1)||update.decisions.at(-1);
  if(!vendor&&!client)notify(update.decisions.length===1?'Quote '+d.status.toLowerCase()+' · '+d.ref:'Client quote decisions updated');
  return true;
}
async function syncWorkspace(update,signal){
  if(saving||commanding||conflict)return false;
  if(applyDecisions(update))return true;
  if(editing())return false;
  const since=revision;
  const response=await fetch('/draft?watch',{signal});
  if(!response.ok)throw Object.assign(Error('Workspace unavailable'),{status:response.status});
  const fresh=await response.json();
  if(signal.aborted||since!==revision||editing()||fresh.revision<update.revision)return false;
  replaceWorkspace(fresh);
  if(vendor)vendor=previewVendor(vendor.state);
  if(p.archivedOn||!projects.length){client=false;vendor=null;go(hubName)}
  else render();
  return true;
}
start();
