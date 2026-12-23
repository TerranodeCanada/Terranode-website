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
let generation=0,ended=false,tag='',pending,watchTimer;
function stopCheck(){
  generation++;
  clearTimeout(watchTimer);
  pending?.abort();
  pending=null;
}
function clearProject(){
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
      cache:'no-store',signal:controller.signal,headers:mode==='load'?{}:{'X-Portal-View':tag}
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
    displayProject(path,result.rows);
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
function displayProject(path,projects){
  rows=projects;
  const id=path.split('/')[2];
  index=id?rows.findIndex(row=>row.id===id):0;
  const current=rows[index];
  if(!current)return unavailable('Your project is unavailable.');
  const list=rows.map(row=>row.view);
  const requested=location.hash?.startsWith('#quote=')?location.hash.slice(7):'';
  history.replaceState(null,'','/'+kind+'/'+current.id);
  document.body.classList.add('client');
  document.title=current.view.name+' · '+(vendor?'Vendor':'Client')+' portal | Terranode';
  dialog.close();
  dialog.replaceChildren();
  app.innerHTML=vendor?vendorPhotos(list)+vendorView(list,index,'portal'):clientView(current.view,false,list.length,true);
  if(document.body.hasAttribute('data-staging-portals'))
    $('.portal-exit')?.insertAdjacentHTML('beforebegin','<a class="btn" href="/connect?inbox=1">My enquiries</a>');
  $('main h1')?.focus({preventScroll:true});
  window.scrollTo(0,0);
  const q=!vendor&&requested&&current.view.quotes?.find(item=>encodeURIComponent(item.ref)===requested);
  if(q)readQuote(current,q,true);
}
const opened=new Set();
function readQuote(current,q,record){
  if(record)opened.clear();
  const actions=q.canDecide?btn('decline','Decline','','btn',q.ref)+btn('accept','Accept quote','','btn primary',q.ref):ib('printQuote','Print or save as PDF','Printer')+done;
  show(q.canDecide?'Review quote':'Quote · Read only',reader(q,current.view.quotes,q.viewer),readerBar(q,actions),true);
  if(!opened.has(q.ref)){
    opened.add(q.ref);
    post('/api/quote-view',{project:current.id,ref:q.ref}).catch(()=>{});
  }
}
async function perform({action,id}){
  if(action==='signOut'){
    clearProject();
    return signOut('portal');
  }
  if(action==='close')return dialog.close();
  if(action==='refresh')return openProject();
  // Switching a published option is local. Submitting still needs a fresh grant.
  if(action==='chooseQuote'&&dialog.open&&!vendor){
    const current=rows[index],q=current?.view.quotes?.find(item=>item.ref===id&&item.openForReview);
    if(q){
      readQuote(current,q,false);
      $('.offer-options [aria-pressed=true]',dialog)?.focus({preventScroll:true});
    }
    return;
  }
  if(!rows.length||!(await openProject(location.pathname,'check')))return;
  const current=rows[index];
  if(!current)return;
  const view=current.view;
  if(action==='printQuote'&&!vendor&&dialog.open&&$('.offer',dialog))return window.print();
  const read=(title,content)=>show(title,content,done,true);
  if(action==='clientSchedule'||action==='vendorSchedule')return read('Full schedule',scheduleList(view));
  if(action==='vendorProjects'||action==='clientProjects'){
    const list=vendor?projectList(rows.map(r=>r.view),index,false):
      rows.map(r=>btn('clientProject',`<span class="hub-label"><b>${e(r.view.name)}</b><small>${e(r.view.site)}</small></span>${icon(r===current?'Check':'ChevronRight')}`,'','hub-jump',r.id)).join('');
    return show('My projects',list);
  }
  if(action==='vendorProject'||action==='clientProject'){
    const project=vendor?rows[+id]?.id:id;
    if(project)return openProject('/'+kind+'/'+project);
  }
  if(vendor){
    if(action==='vendorScope')return read('Assignment details',scopeDetail(view));
    const bill=view.invoices?.[+id.split('-')[1]];
    if(action==='vendorBill'&&bill)return read('Invoice',vendorBill(view,bill));
    return;
  }
  const invoice=view.invoices?.find(i=>i.ref===id);
  if(invoice&&action==='bill')return read('Invoice',invoiceView(invoice));
  const q=view.quotes?.find(item=>item.ref===id);
  if(!q)return;
  const button=(key,label,style='btn')=>btn(key,label,'',style,q.ref);
  if(action==='revision'||action==='returnQuote')return readQuote(current,q,action==='revision');
  if(!q.canDecide)return;
  if(action==='accept'||action==='decline'){
    const accept=action==='accept';
    return show(accept?'Accept this quote?':'Decline this quote?',
      `<p>${e(q.ref)} · ${e(q.option)} scope</p><h3>${money(q.total,true)} CAD including HST</h3>
      <p>${accept?'This closes other open options for this project.':'This closes this revision only.'} Your decision will be recorded.${document.body.hasAttribute('data-production')?'':' This is a staging test.'}</p>`,
      button('returnQuote','Back to quote')+button(accept?'Accepted':'Declined','Confirm '+(accept?'acceptance':'decline'),'btn primary'));
  }
  if(['Accepted','Declined'].includes(action)){
    const result=await post('/api/decision',{project:current.id,ref:q.ref,total:q.total,decision:action});
    await openProject();
    if(rows.length)show(result.message,`<p>${e(q.ref)} · ${action}</p>`);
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
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
openProject();
