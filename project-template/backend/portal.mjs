import {optionNumber,optionLabel} from '../model.mjs';
import {$,e,btn,ib,money,icon} from '../ui.mjs';
import {panel} from '../forms.mjs';
import {clientView,scheduleList} from '../documents.mjs';
import {vendorView,vendorPhotos,projectList,scopeDetail,vendorBill} from '../vendor.mjs';
import {reader,readerBar} from '../proposal-reader.mjs';
import {invoiceView} from '../invoices.mjs';
import {post,signOut,portalEvents} from './request.mjs';

const app=$('#app'),dialog=$('dialog');
const vendor=location.pathname.startsWith('/vendor');
const kind=vendor?'vendor':'client';
const done=btn('close','Done');
let rows=[],index=-1,busy=false;
// A refresh supersedes one read. Leaving the page also cancels pending confirmations.
let visit=0,generation=0,ended=false,tag='',pending,watchTimer;
function stopCheck(){
  generation++;
  clearTimeout(watchTimer);
  pending?.abort();
  pending=null;
}
function clearProject(){
  visit++;
  stopCheck();
  tag='';
  rows=[];
  index=-1;
  dialog.close();
  dialog.replaceChildren();
  app.replaceChildren();
  document.title='Project portal · Terranode';
}
function requireLogin(path){
  if(ended)return;
  ended=true;
  clearProject();
  const entry=document.body.hasAttribute('data-staging-portals')?'/portal/login':'/login';
  location.replace(entry+'?next='+encodeURIComponent(path));
}
function show(title,html,actions=done,wide=false){
  if(ended||document.hidden)return;
  dialog.innerHTML=panel(title,html,actions,wide);
  if(!dialog.open)dialog.showModal();
  $('.scroll',dialog).scrollTop=0;
  $('h2',dialog).setAttribute('tabindex','-1');
  $('h2',dialog).focus({preventScroll:true});
}
function unavailable(message){
  clearProject();
  app.innerHTML=`<main class="entry"><section class="card"><h1>Project access</h1>
    <p>${e(message)}</p><a href="/${kind}" class="btn">My projects</a>
    ${btn('signOut','Switch account','','btn primary')}</section></main>`;
}
const offline='Could not verify access. Check your connection and try again.';
// One request per visible tab. A watch wakes on a permission change or
// timeout. Actions interrupt it for an immediate, independent access check.
async function openProject(path=location.pathname,mode='load'){
  if(ended||document.hidden)return false;
  stopCheck();
  const request=generation;
  const watch=mode==='watch';
  const controller=pending=new AbortController();
  const timeout=setTimeout(()=>{
    if(request===generation)unavailable(offline);
  },watch?13000:6000);
  try{
    const response=await fetch('/api'+path+(watch?'?watch':''),{
      cache:'no-store',signal:controller.signal,headers:watch||mode==='check'?{'X-Portal-View':tag}:{}
    });
    if(request!==generation)return;
    if(response.status===401)return requireLogin(path);
    if(response.status===204)return mode==='check';
    const result=await response.json();
    if(request!==generation)return;
    if(!response.ok)return unavailable(result.error||offline);
    if(!result.tag||!Array.isArray(result.rows))return unavailable(offline);
    // The permitted view changed. Never replay a click from the previous one.
    tag=result.tag;
    displayProject(path,result.rows,mode);
  }catch{
    if(request===generation)unavailable(offline);
  }finally{
    clearTimeout(timeout);
    if(request===generation&&rows.length&&!ended&&!document.hidden){
      pending=null;
      watchTimer=setTimeout(()=>openProject(location.pathname,'watch'),0);
    }
  }
}
function displayProject(path,projects,mode){
  rows=projects;
  const id=path.split('/')[2];
  let last;
  try{last=sessionStorage.getItem('tn-'+kind+'-project')}catch{}
  index=id?rows.findIndex(row=>row.id===id):Math.max(0,rows.findIndex(row=>row.id===last));
  const current=rows[index];
  if(!current)return unavailable('Your project is unavailable.');
  try{sessionStorage.setItem('tn-'+kind+'-project',current.id)}catch{}
  const list=rows.map(row=>row.view);
  const requested=location.hash?.startsWith('#quote=')?location.hash.slice(7):'';
  const target='/'+kind+'/'+current.id;
  const previous=mode==='load'&&target===location.pathname?history.state:null;
  if(mode==='navigate'&&target!==location.pathname)history.pushState(null,'',target);
  else history.replaceState(previous,'',target);
  document.body.classList.add('client');
  document.title=current.view.name+' · '+(vendor?'Vendor':'Client')+' portal | Terranode';
  dialog.close();
  dialog.replaceChildren();
  app.innerHTML=vendor?vendorPhotos(list)+vendorView(list,index,'portal'):clientView(current.view,false,list.length,true);
  if(!vendor&&current.chat){
    const chat=document.createElement('a');
    chat.className='project-chat-link';
    chat.textContent='Message Terranode';
    chat.href='/connect?inbox=1&project='+encodeURIComponent(current.id);
    $('.portal-meta')?.append(chat);
    for(const link of document.querySelectorAll('a[href^="/connect?inbox=1"]'))link.href=chat.href;
    if(mode==='load'){
      let resume;
      try{resume=sessionStorage.getItem('tn-chat-request');sessionStorage.removeItem('tn-chat-request')}catch{}
      if(/^[a-f0-9-]{36}$/.test(resume))return location.replace('/connect?inbox=1&request='+resume);
    }
  }
  $('main h1')?.focus({preventScroll:true});
  window.scrollTo(0,0);
  const q=!vendor&&requested&&current.view.quotes?.find(item=>encodeURIComponent(item.ref)===requested);
  if(q)openDocument(current,'quote',q.ref);
  else if(previous?.sheet&&!openDocument(current,previous.sheet,previous.ref,true))history.replaceState(null,'',target);
}

// Restore only a read view from the current grant. The history entry holds
// a document reference, never its content or a pending approval action.
function openDocument(current,sheet,ref,restore=false){
  const view=current.view;
  if(sheet==='schedule')show('Full schedule',scheduleList(view),done,true);
  else if(vendor&&sheet==='scope')show('Assignment details',scopeDetail(view),done,true);
  else if(sheet==='invoice'){
    const bill=view.invoices?.find(item=>item.ref===ref);
    if(!bill)return false;
    show('Invoice',vendor?vendorBill(view,bill):invoiceView(bill),done,true);
  }else if(!vendor&&sheet==='quote'){
    const q=view.quotes?.find(item=>item.ref===ref);
    if(!q)return false;
    readQuote(current,q,!restore,restore);
  }else return false;
  if(!restore)history.pushState({sheet,ref},'',location.pathname);
  return true;
}
function closeDocument(){
  dialog.close();
  if(history.state?.sheet)history.back();
}
dialog.oncancel=event=>{event.preventDefault();closeDocument()};
const opened=new Set();
function readQuote(current,q,record,restore=false){
  if(record)opened.clear();
  const actions=q.canDecide?btn('decline','Decline','','btn',q.ref)+btn('accept','Accept option '+optionNumber(q.option),'','btn primary',q.ref):ib('printQuote','Print or save as PDF','Printer')+done;
  show(q.canDecide?'Review quote':'Quote · Read only',reader(q,current.view.quotes,q.viewer),readerBar(q,actions),true);
  if(!restore&&!opened.has(q.ref)){
    opened.add(q.ref);
    post('/api/quote-view',{project:current.id,ref:q.ref}).catch(()=>{});
  }
}
async function perform({action,id}){
  if(action==='signOut'){
    clearProject();
    return signOut('portal');
  }
  if(action==='close')return closeDocument();
  if(action==='refresh')return openProject();
  // Switching a published option is local. Submitting still needs a fresh grant.
  if(action==='chooseQuote'&&dialog.open&&!vendor){
    const current=rows[index],q=current?.view.quotes?.find(item=>item.ref===id&&item.openForReview);
    if(q){
      readQuote(current,q,false);
      history.replaceState({sheet:'quote',ref:q.ref},'',location.pathname);
      $('.offer-options [aria-pressed=true]',dialog)?.focus({preventScroll:true});
    }
    return;
  }
  if(!rows.length||!(await openProject(location.pathname,'check')))return;
  const current=rows[index];
  if(!current)return;
  const view=current.view;
  if(action==='printQuote'&&!vendor&&dialog.open&&$('.offer',dialog))return window.print();
  if(action==='clientSchedule'||action==='vendorSchedule')return openDocument(current,'schedule');
  if(action==='vendorProjects'||action==='clientProjects'){
    const list=vendor?projectList(rows.map(r=>r.view),index,false):
      rows.map(r=>btn('clientProject',`<span class="hub-label"><b>${e(r.view.name)}</b><small>${e(r.view.site)}</small></span>${icon(r===current?'Check':'ChevronRight')}`,'','hub-jump',r.id)).join('');
    return show('My projects',list);
  }
  if(action==='vendorProject'||action==='clientProject'){
    const project=vendor?rows[+id]?.id:id;
    if(project)return openProject('/'+kind+'/'+project,'navigate');
  }
  if(vendor){
    if(action==='vendorScope')return openDocument(current,'scope');
    const bill=view.invoices?.[+id.split('-')[1]];
    if(action==='vendorBill'&&bill)return openDocument(current,'invoice',bill.ref);
    return;
  }
  if(action==='bill')return openDocument(current,'invoice',id);
  if(action==='revision')return openDocument(current,'quote',id);
  const q=view.quotes?.find(item=>item.ref===id);
  if(!q)return;
  const button=(key,label,style='btn')=>btn(key,label,'',style,q.ref);
  if(action==='returnQuote')return readQuote(current,q,false);
  if(!q.canDecide)return;
  if(action==='accept'||action==='decline'){
    const accept=action==='accept';
    return show(accept?'Accept this quote?':'Decline this quote?',
      `<p>${e(q.ref)} · Option ${optionNumber(q.option)} · ${e(optionLabel(q))}</p><h3>${money(q.total,true)} CAD including HST</h3>
      <p>${accept?'This closes other open options for this project.':'This closes this revision only.'} Your decision will be recorded.${document.body.hasAttribute('data-production')?'':' This is a staging test.'}</p>`,
      button('returnQuote','Back to quote')+button(accept?'Accepted':'Declined','Confirm '+(accept?'acceptance':'decline'),'btn primary'));
  }
  if(['Accepted','Declined'].includes(action)){
    const started=visit;
    const result=await post('/api/decision',{project:current.id,ref:q.ref,total:q.total,decision:action});
    // A watch may have refreshed the quote while the decision was in flight.
    // Only show confirmation for a decision visible in the current grant.
    const confirmed=()=>started===visit&&rows[index]?.id===current.id&&
      rows[index].view.quotes?.some(item=>item.ref===q.ref&&item.status===action);
    if(started===visit&&!confirmed())await openProject();
    if(confirmed())show(result.message,`<p>${e(q.ref)} · ${action}</p>`);
  }
}

document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action]');
  if(!button||busy||ended)return;
  busy=true;
  try{await perform(button.dataset)}
  catch(error){
    if(error.status===401)return requireLogin(location.pathname);
    if(error.status===403)return unavailable(error.message);
    show('Unable to continue',`<p>${e(error.message)}</p>`,btn('refresh','Refresh project','RotateCcw','btn primary'));
  }
  finally{busy=false}
});
// Other windows can stay visible while a different tab signs out or switches accounts.
const events=portalEvents();
if(events)events.onmessage=({data})=>{if(data==='changed')requireLogin('/'+kind)};
addEventListener('focus',()=>{if(!busy&&rows.length)return openProject(location.pathname,'check')});
addEventListener('offline',()=>{if(!ended)unavailable(offline)});
// Clear documents before a page is parked and ignore late responses on return.
document.addEventListener('visibilitychange',()=>document.hidden?clearProject():openProject());
addEventListener('pagehide',clearProject);
// Never restore project DOM or replay a decision from a history entry.
addEventListener('popstate',()=>{clearProject();return openProject()});
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
openProject();
