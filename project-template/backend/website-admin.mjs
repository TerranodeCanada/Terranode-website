import {enquiryDestination} from './owner-return.mjs';
import {e} from '../escape.mjs';
import {post} from './request.mjs';
import {thread,paint,liveInbox} from './chat-view.mjs';
import {titles,summary,list} from './website-view.mjs';
const area=document.querySelector('#website-content');
const api=body=>post('/admin/enquiries',body);
let project=new URLSearchParams(location.search).get('project');
let opened,requests=[],selected=new URLSearchParams(location.search).get('request'),query='',busy=false;
async function show(id,navigate=false){
  opened=null;
  selected=id;
  drawList();
  const detail=document.querySelector('.web-detail');
  detail.textContent='Opening inquiry…';
  let r;
  try{({request:r}=await api({step:'read',id}))}
  catch(err){if(selected===id&&detail.isConnected)throw err;return}
  // Ignore an older response if a second selection or refresh overtook it.
  if(selected!==id||!detail.isConnected)return;
  if(navigate&&location.pathname+location.search!==enquiryDestination(id))history.pushState(null,'',enquiryDestination(id));
  document.querySelector('.web-inbox').setAttribute('data-open','');
  const rehearsal=document.body.hasAttribute('data-controlled')&&r.email==='info@terranode.ca'&&r.fields.name==='Rehearsal '+r.id;
  const actions=r.project?
    '<a class="btn" href="/admin?open=project.'+encodeURIComponent(r.project)+'">Open project</a>'+
    (!r.readOnly?'<a class="btn" href="/admin/drive/folder?project='+encodeURIComponent(r.project)+'&amp;person='+encodeURIComponent(r.profile)+'&amp;fallback=project">Client files ↗</a>':''):
    '<a class="btn" href="/admin?entry='+encodeURIComponent(r.entry)+'#forms">Review form & profile</a><a class="btn" href="mailto:'+encodeURIComponent(r.email)+'?subject='+encodeURIComponent('Terranode inquiry')+'">Reply by email</a>';
  detail.innerHTML='<button class="btn web-back" id="back">All inquiries</button><span class="web-kicker">'+e(r.project?'Project chat · '+r.fields.name:titles[r.kind])+'</span><h2>'+e(r.fields.company||r.fields.name)+'</h2>'+
    '<div class="web-actions">'+actions+(document.body.hasAttribute('data-outreach')&&!r.project&&r.kind==='enquiry'?'<a class="btn" href="/admin/outreach?inquiry='+encodeURIComponent(r.id)+'">Business Development</a>':'')+(rehearsal?'<button class="btn" id="remove-rehearsal">Remove rehearsal</button>':'')+'</div>'+
    (r.project?'':'<details><summary>Submitted details</summary>'+summary(r)+'</details>')+thread+
    (r.readOnly?'<p>This assignment has ended. Conversation history is read only.</p>':
      '<form class="web-form chat-form"><label>Reply to '+e(r.fields.name)+'<textarea name="text" rows="3" maxlength="2000" required></textarea></label><label class="web-check"><input type="checkbox" name="email" checked>Notify by email</label><p class="web-error" role="alert" tabindex="-1"></p><button class="btn primary" type="submit">Send reply</button></form>')+
    '<button class="btn" id="clean-check" hidden>Clear staging check messages</button>';
  opened=r;
  paint(r.messages,true);
  const clean=document.querySelector('#clean-check');
  clean.hidden=!r.checks?.length;
  clean.onclick=async()=>{
    if(busy||!opened?.checks.length)return;
    busy=true;
    try{await api({step:'clear-chat-check',id,ids:opened.checks});await load()}
    catch(err){clean.textContent=err.message}
    finally{busy=false}
  };
  document.querySelector('#back').onclick=()=>{
    if(busy)return;
    opened=selected=null;
    drawList();
    document.querySelector('.web-inbox').removeAttribute('data-open');
    detail.textContent='Select an inquiry to review or reply.';
    history.pushState(null,'',enquiryDestination());
  };
  document.querySelector('#remove-rehearsal')?.addEventListener('click',async()=>{
    if(busy||!confirm('Remove this controlled rehearsal and its test messages?'))return;
    try{await api({step:'remove-test',id});selected=null;history.replaceState(null,'',enquiryDestination());await load()}
    catch(err){area.querySelector('.web-error').textContent=err.message}
  });
  if(r.readOnly)return;
  const form=area.querySelector('form'),message=crypto.randomUUID();
  form.onsubmit=async event=>{
    event.preventDefault();if(busy)return;busy=true;form.querySelector('button').disabled=true;
    try{
      const fields=Object.fromEntries(new FormData(form));
      const result=await api({step:'reply',id,message,text:fields.text,email:fields.email==='on'});
      if(selected!==id||!detail.isConnected)return;
      await show(id);
      if(selected!==id||!detail.isConnected)return;
      if(result.delivery==='disconnected')area.querySelector('.web-error').innerHTML='Saved in chat. <a href="/admin/mail">Reconnect Gmail</a> for notifications.';
    }catch(err){
      const notice=detail.querySelector('.web-error');
      if(notice)notice.textContent=err.message;
      else detail.textContent=err.message;
    }
    finally{busy=false;if(form.isConnected)form.querySelector('button').disabled=false}
  };
}
function drawList(){
  const rows=requests.filter(r=>[r.email,r.fields.reference,r.fields.name,r.fields.company,r.fields.idea,r.fields.detail].join(' ').toLowerCase().includes(query));
  document.querySelector('.web-list').innerHTML=list(rows,selected,true);
  area.querySelectorAll('[data-request]').forEach(b=>b.onclick=()=>!busy&&show(b.dataset.request,true).catch(err=>{document.querySelector('.web-detail').textContent=err.message}));
}
async function load(){
  opened=null;
  requests=(await api({step:'list'})).requests;
  let noChat=false;
  if(project){
    const matched=requests.filter(row=>row.project===project&&row.status==='Project chat');
    selected=matched.length===1?matched[0].id:null;
    noChat=!matched.length;
    if(matched.length>1)query=matched[0].fields.reference.toLowerCase();
    project=null;
  }
  area.innerHTML='<span class="web-kicker">Operating Hub</span><h1>Inquiries</h1><p>Project chats and website requests. New messages appear automatically.</p><div class="web-actions"><input type="search" aria-label="Search inquiries" placeholder="Find a person or inquiry"><button class="btn" id="refresh">Refresh</button></div><div class="web-inbox"><div class="web-list"></div><section class="web-card web-detail"><p>Select an inquiry to review or reply.</p></section></div>';
  if(noChat)area.querySelector('.web-detail p').textContent='No client chat is active for this project. Check the client assignment in the Hub.';
  area.querySelector('input').value=query;
  area.querySelector('input').oninput=ev=>{query=ev.target.value.toLowerCase();drawList()};
  document.querySelector('#refresh').onclick=()=>!busy&&load().catch(fail);
  drawList();
  if(requests.some(r=>r.id===selected))await show(selected);
}
function fail(err){opened=null;area.innerHTML='<h1>Inquiries</h1><p>'+e(err.message)+'</p><a href="/login?next='+encodeURIComponent(enquiryDestination(selected))+'">Sign in to administration</a>'}
liveInbox({
  current:()=>!busy&&area.querySelector('.web-inbox')&&(opened?.id||!selected&&'list'),
  read:async id=>{
    const index=await api({step:'list',poll:true});
    if(id!=='list')index.detail=(await api({step:'read',id,poll:true})).request;
    return index;
  },
  update:({requests:next,detail})=>{
    if(JSON.stringify(next)!==JSON.stringify(requests)){requests=next;drawList()}
    if(!detail)return;
    if(detail.readOnly!==opened.readOnly){show(detail.id).catch(fail);return}
    opened=detail;
    paint(detail.messages,true);
    document.querySelector('#clean-check').hidden=!detail.checks?.length;
  },
  closed:fail
});
load().catch(fail);

addEventListener('popstate',()=>{
  project=new URLSearchParams(location.search).get('project');
  selected=new URLSearchParams(location.search).get('request');
  load().catch(fail);
});
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
