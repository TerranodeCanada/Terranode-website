import {enquiryDestination} from './owner-return.mjs';
import {e} from '../escape.mjs';
import {post} from './request.mjs';
import {titles,summary,list,messageList} from './website-view.mjs';
const area=document.querySelector('#website-content');
const api=body=>post('/admin/enquiries',body);
let requests=[],selected=new URLSearchParams(location.search).get('request'),query='',busy=false;
async function show(id,navigate=false){
  selected=id;
  drawList();
  const detail=document.querySelector('.web-detail');
  detail.textContent='Opening enquiry…';
  let r;
  try{({request:r}=await api({step:'read',id}))}
  catch(err){if(selected===id&&detail.isConnected)throw err;return}
  // Ignore an older response if a second selection or refresh overtook it.
  if(selected!==id||!detail.isConnected)return;
  if(navigate&&location.pathname+location.search!==enquiryDestination(id))history.pushState(null,'',enquiryDestination(id));
  document.querySelector('.web-inbox').setAttribute('data-open','');
  const rehearsal=document.body.hasAttribute('data-controlled')&&r.email==='info@terranode.ca'&&r.fields.name==='Rehearsal '+r.id;
  detail.innerHTML='<button class="btn web-back" id="back">All enquiries</button><span class="web-kicker">'+e(titles[r.kind])+'</span><h2>'+e(r.fields.company||r.fields.name)+'</h2>'+
    '<div class="web-actions"><a class="btn" href="/admin?entry='+encodeURIComponent(r.entry)+'#forms">Review form & profile</a><a class="btn" href="mailto:'+encodeURIComponent(r.email)+'?subject='+encodeURIComponent('Terranode enquiry')+'">Reply by email</a>'+(rehearsal?'<button class="btn" id="remove-rehearsal">Remove rehearsal</button>':'')+'</div>'+summary(r)+
    '<div class="web-thread">'+messageList(r.messages).replaceAll('>You ·','>Visitor ·')+'</div><form class="web-form"><label>Reply in their profile<textarea name="text" maxlength="2000" required></textarea></label><label class="web-check"><input type="checkbox" name="email">Also email a notification</label><p class="web-error" role="alert" tabindex="-1"></p><button class="btn primary" type="submit">Send reply</button></form>';
  document.querySelector('#back').onclick=()=>{
    if(busy)return;
    selected=null;
    drawList();
    document.querySelector('.web-inbox').removeAttribute('data-open');
    detail.textContent='Select an enquiry to review or reply.';
    history.pushState(null,'',enquiryDestination());
  };
  document.querySelector('#remove-rehearsal')?.addEventListener('click',async()=>{
    if(busy||!confirm('Remove this controlled rehearsal and its test messages?'))return;
    try{await api({step:'remove-test',id});selected=null;history.replaceState(null,'',enquiryDestination());await load()}
    catch(err){area.querySelector('.web-error').textContent=err.message}
  });
  const form=area.querySelector('form'),message=crypto.randomUUID();
  form.onsubmit=async event=>{
    event.preventDefault();if(busy)return;busy=true;form.querySelector('button').disabled=true;
    try{
      const fields=Object.fromEntries(new FormData(form));
      const result=await api({step:'reply',id,message,text:fields.text,email:fields.email==='on'});
      if(selected!==id||!detail.isConnected)return;
      await show(id);
      if(selected!==id||!detail.isConnected)return;
      area.querySelector('.web-error').textContent=result.delivery&&result.delivery!=='sent'?'Reply saved in the profile. Email delivery was not confirmed.':'Reply saved in the profile.';
    }catch(err){
      const notice=detail.querySelector('.web-error');
      if(notice)notice.textContent=err.message;
      else detail.textContent=err.message;
    }
    finally{busy=false;if(form.isConnected)form.querySelector('button').disabled=false}
  };
}
function drawList(){
  const rows=requests.filter(r=>[r.email,r.fields.name,r.fields.company,r.fields.idea,r.fields.detail].join(' ').toLowerCase().includes(query));
  document.querySelector('.web-list').innerHTML=list(rows,selected,true);
  area.querySelectorAll('[data-request]').forEach(b=>b.onclick=()=>!busy&&show(b.dataset.request,true).catch(err=>{document.querySelector('.web-detail').textContent=err.message}));
}
async function load(){
  requests=(await api({step:'list'})).requests;
  area.innerHTML='<span class="web-kicker">Operating Hub</span><h1>Website inbox.</h1><p>Verified enquiries and introductions, linked to their profiles.</p><div class="web-actions"><input type="search" aria-label="Search enquiries" placeholder="Find a person or enquiry"><button class="btn" id="refresh">Refresh</button></div><div class="web-inbox"><div class="web-list"></div><section class="web-card web-detail"><p>Select an enquiry to review or reply.</p></section></div>';
  area.querySelector('input').value=query;
  area.querySelector('input').oninput=ev=>{query=ev.target.value.toLowerCase();drawList()};
  document.querySelector('#refresh').onclick=()=>!busy&&load().catch(fail);
  drawList();
  if(requests.some(r=>r.id===selected))await show(selected);
}
function fail(err){area.innerHTML='<h1>Website inbox</h1><p>'+e(err.message)+'</p><a href="/login?next='+encodeURIComponent(enquiryDestination(selected))+'">Sign in to administration</a>'}
load().catch(fail);

addEventListener('popstate',()=>{
  selected=new URLSearchParams(location.search).get('request');
  load().catch(fail);
});
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
