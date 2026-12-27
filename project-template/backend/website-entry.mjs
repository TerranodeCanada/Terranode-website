import {e} from '../escape.mjs';
import {post} from './request.mjs';
import {thread,paint,liveInbox} from './chat-view.mjs';
import {contactDefaults,titles,summary,list} from './website-view.mjs';
const area=document.querySelector('#website-content'),params=new URLSearchParams(location.search);
let data,selected,challenge,draft,id=crypto.randomUUID(),busy=false;
const api=body=>post('/api/enquiry',body);
const button=(text,type='submit')=>'<button class="btn primary" type="'+type+'">'+text+'</button>';
const field=(name,label,type='text',value='',required=false)=>`<label>${label}<input name="${name}" type="${type}" value="${e(value)}" maxlength="${name==='email'?160:name==='name'?70:100}" autocomplete="${({name:'name',email:'email',phone:'tel',company:'organization',location:'address-level2'})[name]||'off'}" ${required?'required':''}></label>`;
const select=(name,label,values,value)=>`<label>${label}<select name="${name}">${values.map(v=>'<option '+(v===value?'selected':'')+'>'+e(v)+'</option>').join('')}</select></label>`;
const textarea=(name,label,value='',required=true)=>`<label>${label}<textarea name="${name}" rows="3" maxlength="1500" ${required?'required':''}>${e(value)}</textarea></label>`;
function error(message){const el=document.querySelector('.web-error');if(el){el.textContent=message;el.focus()}}
function bind(form,run){
  form.onsubmit=async event=>{
    event.preventDefault();if(busy)return;
    busy=true;const b=form.querySelector('[type=submit]');b.disabled=true;
    try{await run(Object.fromEntries(new FormData(form)))}catch(err){error(err.message)}
    finally{busy=false;if(b.isConnected)b.disabled=false}
  };
}
async function workspaceLink(){
  const labels=new Map([['team','Operating Hub'],['client','My projects'],['vendor','My work']]);
  let label;
  try{
    const result=await fetch('/api/navigation',{cache:'no-store'});
    if(result.ok)label=labels.get((await result.json()).workspace);
  }catch{}
  for(const link of document.querySelectorAll('.tn-workspace'))link.textContent=label||'Node login';
}
addEventListener('pageshow',workspaceLink);
addEventListener('focus',workspaceLink);

function activeLink(name){
  for(const link of document.querySelectorAll('.web-top nav a')){
    if(link.id==='website-'+name)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
}
function requestForm(){
  activeLink('new');
  challenge=null;
  const kind=['vendor','change'].includes(params.get('type'))?params.get('type'):'enquiry';
  const marker='Rehearsal '+id;
  const f=draft?.kind===kind?draft.fields:document.body.hasAttribute('data-controlled')?
    {name:marker,email:'info@terranode.ca',...(kind==='vendor'?{company:marker}:{})}:
    contactDefaults(data,kind);
  const nameEmail='<div class="web-fields">'+field('name','Your name','text',f.name,true)+field(kind==='change'?'contact':'email','Email','email',f.email||f.contact,true)+'</div>';
  let fields=kind==='enquiry'?nameEmail+'<div class="web-fields">'+select('reply','Reply by',['Phone','Email'],f.reply)+field('phone','Phone number','tel',f.phone,true)+'</div>'+textarea('idea','What do you have in mind?',f.idea)+
    '<details><summary>More project details · Optional</summary><div class="web-fields">'+field('location','City or region','text',f.location)+field('callTime','Best time to call','text',f.callTime)+'</div>'+
    field('company','Company','text',f.company)+select('space','Type of space',['Other / not sure','Restaurant / hospitality buildout','Commercial / retail renovation','Commercial kitchen','Design + project coordination','Residential renovation or improvement'],f.space)+
    field('reference','A project that caught your eye','text',f.reference||params.get('project'))+'</details>':
    kind==='vendor'?field('company','Business name','text',f.company,true)+nameEmail+
    '<div class="web-fields">'+field('trade','Trade or service','text',f.trade,true)+field('region','Regions served','text',f.region)+'</div>'+field('phone','Phone number','tel',f.phone)+textarea('credentials','Licences and insurance · Optional',f.credentials,false):
    nameEmail+field('reference','Project reference or site address','text',f.reference,true)+textarea('detail','What would you like to change?',f.detail)+textarea('timing','Timing or budget · Optional',f.timing,false);
  area.innerHTML=`<div class="web-hero"><div><span class="web-kicker">${titles[kind]}</span><h1>${kind==='enquiry'?'Request a <em>call.</em>':kind==='vendor'?'Work with <em>us.</em>':'Request a <em>change.</em>'}</h1><p>${kind==='enquiry'?'A rough idea is enough. Tell us about your space and we’ll be in touch.':kind==='vendor'?'Introduce your work. We’ll follow up when a project fits.':'We’ll review the impact together before any work changes.'}</p><p>${data?.email?'You can follow the conversation in Inquiries.':'Verify your email once to follow the conversation in Inquiries.'}</p><a href="mailto:info@terranode.ca">Email Terranode</a></div>
    <form class="web-form">${fields}<label class="web-trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label><label class="web-check"><input type="checkbox" name="consent" required ${f.consent?'checked':''}>I agree that Terranode may contact me about this request.</label><p class="web-error" role="alert" tabindex="-1"></p>${button('Continue')}</form></div>`;
  const form=area.querySelector('form');
  const address=form.elements.email||form.elements.contact;
  const action=form.querySelector('[type=submit]');
  function updateLabel(){
    const verified=data?.email===address.value.trim().toLowerCase();
    action.textContent=verified?'Send request':'Continue';
  }
  address.oninput=updateLabel;
  updateLabel();
  const method=form.elements.reply,phone=form.elements.phone;
  if(method){const update=()=>{phone.required=method.value==='Phone';phone.closest('label').firstChild.textContent=phone.required?'Phone number':'Phone number · Optional'};method.onchange=update;update()}
  bind(form,async values=>{
    const website=values.website;delete values.website;
    draft={id,kind,fields:values};
    if(kind==='enquiry'&&params.get('service'))draft.fields.service=params.get('service').slice(0,100);
    if(data?.email===(values.email||values.contact)?.trim().toLowerCase()){
      data=await api({step:'submit',...draft,website});
      selected=id;draft=null;id=crypto.randomUUID();inbox();return;
    }
    const result=await api({step:'start',...draft,website});
    challenge=result.challenge;verify(result.delivery);
  });
}
function login(){
  activeLink('inbox');
  area.innerHTML='<section class="web-auth"><div class="web-card"><span class="web-kicker">Your private profile</span><h1>Inquiries</h1><p>We’ll email a code to open your inquiries.</p><form class="web-form">'+field('email','Email','email',data?.email||'',true)+'<p class="web-error" role="alert" tabindex="-1"></p>'+button('Email my code')+'</form></div></section>';
  bind(area.querySelector('form'),async values=>{const result=await api({step:'login',email:values.email});challenge=result.challenge;verify(result.delivery)});
}
function verify(delivery){
  area.innerHTML='<section class="web-auth"><div class="web-card"><span class="web-kicker">One quick check</span><h1>Check your email.</h1><p>Enter the six-digit code. It expires in 10 minutes.</p><form class="web-form"><label>Email code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><label class="web-check"><input name="remember" type="checkbox">Remember me for 7 days on this device</label><p class="web-error" role="alert" tabindex="-1"></p>'+button('Verify and continue')+'</form><button type="button" class="btn" id="another">Use another email or request a new code</button></div></section>';
  if(delivery!=='sent')error('We could not confirm email delivery. Wait a minute and check your inbox before requesting another code.');
  area.querySelector('input[name=code]').focus();
  document.querySelector('#another').onclick=()=>draft?requestForm():login();
  bind(area.querySelector('form'),async values=>{
    data=await api({step:'verify',challenge,code:values.code,remember:values.remember==='on'});
    selected=draft?.id;draft=null;id=crypto.randomUUID();inbox();
  });
}
function choose(){
  area.querySelectorAll('[data-request]').forEach(b=>b.onclick=()=>{
    if(busy)return;
    selected=b.dataset.request;inbox(true);
  });
}
function chooseAccount(){
  data=null;
  area.innerHTML='<section class="web-card"><h1>Inquiries</h1><p>Sign in with your invited client account to see this conversation.</p><a class="btn primary" href="/login?next=%2Fclient">Sign in as client</a></section>';
  area.querySelector('a').onclick=()=>{
    const id=params.get('request');
    if(/^[a-f0-9-]{36}$/.test(id))try{sessionStorage.setItem('tn-chat-request',id)}catch{}
  };
}
function inbox(navigate=false,collapsed=false){
  activeLink('inbox');
  const r=data.requests.find(row=>row.id===selected);
  const move=navigate&&(selected!==history.state?.selected||collapsed!==history.state?.collapsed);
  const href='/connect?inbox=1'+(r?.project?'&request='+encodeURIComponent(r.id):'');
  history[move?'pushState':'replaceState']({selected,collapsed},'',href);
  const heading=r?.project?'<span class="web-kicker">Project chat</span><h2>'+e(r.fields.company)+'</h2><a class="back-project" href="/client/'+encodeURIComponent(r.project)+'">← Back to project</a>':
    r?'<h2>'+e(titles[r.kind])+'</h2><p>'+e(r.status)+'</p><details><summary>Your submitted details</summary>'+summary(r)+'</details>':'';
  area.innerHTML='<div class="chat-heading"><h1>Inquiries</h1><div class="web-actions"><span>'+e(data.email)+'</span><button class="btn" id="leave">Sign out</button></div></div>'+
    '<div class="web-inbox" '+(r&&!collapsed?'data-open':'')+'><div class="web-list">'+list(data.requests,selected)+'</div><section class="web-card web-detail">'+(r?
    '<button class="btn web-back" id="back">All inquiries</button>'+heading+thread+
    '<form class="web-form chat-form">'+textarea('text','Message Terranode')+'<p class="web-error" role="alert" tabindex="-1"></p>'+button('Send message')+'</form>':
    '<p>'+(selected?'This conversation is unavailable. Select one of your inquiries.':'Start a request to see it here.')+'</p>')+'</section></div>';
  if(r)paint(r.messages);
  choose();
  document.querySelector('#back')?.addEventListener('click',()=>inbox(true,true));
  document.querySelector('#leave').onclick=async()=>{
    if(busy)return;
    await api({step:'leave'});
    data=selected=draft=challenge=null;
    id=crypto.randomUUID();
    history.replaceState(null,'','/connect?inbox=1');login();
  };
  if(r){
    const message=crypto.randomUUID();
    bind(area.querySelector('form'),async values=>{
      const next=await api({step:'reply',id:r.id,message,text:values.text});
      if(!data||selected!==r.id)return;
      data=next;
      const saved=data.requests.find(row=>row.id===selected)?.messages.find(m=>m.id===message);
      if(saved&&data.delivery)saved.delivery=data.delivery;
      inbox();
    });
  }
}

liveInbox({
  current:()=>!busy&&data&&area.querySelector('.web-inbox')&&selected,
  read:()=>api({step:'read',poll:true}),
  update:(next,id)=>{
    const r=next.requests.find(row=>row.id===id);
    if(next.email!==data.email||!r)return chooseAccount();
    data=next;
    const target=area.querySelector('.web-list'),html=list(data.requests,selected);
    if(target.innerHTML!==html){target.innerHTML=html;choose()}
    paint(r.messages);
  },
  closed:()=>chooseAccount()
});
async function start(){
  try{data=await api({step:'read'})}catch(err){
    if(params.has('request')||params.has('project'))return chooseAccount();
    // A restricted, signed-in account cannot unlock this inbox with another code.
    if(params.has('inbox')&&err.status===403){
      activeLink('inbox');
      area.innerHTML='<section class="web-auth"><div class="web-card"><h1>Inquiries</h1><p>'+e(err.message)+'</p><a class="btn primary tn-workspace" href="/login">Node login</a></div></section>';
      return workspaceLink();
    }
  }
  if(params.has('inbox')){
    selected=params.get('request')||history.state?.selected;
    if(!selected&&params.has('project'))selected=data?.requests.find(r=>r.project===params.get('project'))?.id||'unavailable';
    selected||=data?.requests[0]?.id;
    data?inbox(false,history.state?.collapsed):login();
  }else requestForm();
}
addEventListener('popstate',()=>location.reload());
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
start();
