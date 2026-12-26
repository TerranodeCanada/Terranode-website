import logo from '../../dist/terranode-logo-horizontal.svg';
import {$,btn,e} from '../ui.mjs';
import {reader,readerBar} from '../proposal-reader.mjs';
import {post,portalEvents} from './request.mjs';

const app=$('#app');
const [secret,pick]=location.hash.slice(1).split('&pick=');
history.replaceState(null,'','/proposal');
document.title='Private proposal · Terranode';
let selected=pick&&/^[\w-]+$/.test(pick)?pick:'',quotes=[],timer,generation=0,closed=false;
const opened=new Set();
const send=(step,code)=>post('/api/proposal',{step,secret,selected,code});
const passkey=()=>btn('passkey','Sign in to my project','','btn primary');
const landing=(title,text,actions='')=>{
  app.innerHTML=`<main class="entry"><img src="${e(logo)}" alt="Terranode">
    <section class="card"><span class="role-label">Private proposal${document.body.hasAttribute('data-production')?'':' · Staging'}</span>
      <h1>${e(title)}</h1><p>${e(text)}</p>${actions}<small role="alert"></small></section></main>`;
};
function clear(){
  generation++;
  clearTimeout(timer);
  quotes=[];
  app.replaceChildren();
}
function display(){
  const q=quotes.find(item=>item.ref===selected);
  if(!q)return finish();
  const action=q.canDecide?btn('passkey','Sign in to accept','','btn primary'):'';
  app.innerHTML=`<main class="private-offer">${reader(q,quotes,q.viewer)}
    <footer>${readerBar(q,btn('leave','Close','','btn')+action)}</footer></main>`;
}
function finish(){
  clear();
  closed=true;
  landing('Quote closed','Open your invitation again or sign in to your project.','<a href="/client" class="btn primary">Client portal</a>');
}
async function request(step,code){
  clearTimeout(timer);
  const version=++generation;
  const old=step==='read'?null:$('button:focus');
  if(old)old.disabled=true;
  const timeout=setTimeout(()=>{if(version===generation)finish()},14000);
  try{
    const data=await send(step,code);
    if(version!==generation||closed)return;
    if(data.url)return location.replace(data.url);
    if(data.quotes){
      if(document.hidden){selected=data.ref;clear();return}
      const changed=quotes.length!==data.quotes.length;
      quotes=data.quotes;
      if(step!=='read'){
        selected=data.ref;
        opened.add(selected);
        display();
      }else if(!quotes.some(q=>q.ref===selected))return finish();
      else if(changed)display();
      timer=setTimeout(()=>request('read'),5000);
      return;
    }
    if(step==='open'){
      landing('Your quote is ready',data.available?'Sign in to your project or get a one-time viewing code by email.':'Sign in to your project to view your quote.',
        passkey()+(data.available?btn('send','Email me a code','','btn'):''));
    }else if(data.delivery==='sent'){
      landing('Check your email','Enter the six-digit code within 10 minutes. You can view your quote for 15 minutes.',`
        <form><label>Viewing code<input name="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}" maxlength="6"></label>
        <button type="submit" class="btn primary">View quote</button></form>${btn('send','Send another code')}${btn('passkey','Sign in to my project')}`);
      $('input').focus();
    }else landing('Email unavailable','You can still review your quote by signing in to your project.',passkey());
  }catch(err){
    if(version!==generation)return;
    if(step==='verify'||step==='send'){
      $('[role=alert]').textContent=err.message;
      $('input')?.select();
    }else finish();
  }finally{
    clearTimeout(timeout);
    if(old)old.disabled=false;
  }
}
app.addEventListener('submit',event=>{
  event.preventDefault();
  request('verify',event.target.elements.code.value);
});
app.addEventListener('click',event=>{
  const {action,id}=event.target.closest('[data-action]')?.dataset||{};
  if(action==='chooseQuote'){
    selected=id;
    if(!opened.has(id)){
      opened.add(id);
      send('choose').catch(finish);
    }
    display();
    $('.offer-options [aria-pressed=true]')?.focus({preventScroll:true});
  }
  if(action==='send')request('send');
  if(action==='leave'){finish();send('leave').catch(()=>{})}
  if(action==='passkey'){
    closed=true;
    const login=document.body.hasAttribute('data-local')?'/login?next=/client':'/portal/login?next=/client&quote=1';
    clear();
    location.replace(login+'#proposal='+secret+(selected?'&pick='+encodeURIComponent(selected):''));
  }
});
const events=portalEvents();
if(events)events.onmessage=()=>{if(quotes.length)finish()};
addEventListener('pagehide',clear);
addEventListener('offline',finish);
addEventListener('pageshow',event=>{if(event.persisted)finish()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&quotes.length)clear();
  else if(!document.hidden&&!closed&&!app.firstChild)request('read');
});
landing('Opening your quote','Checking your private link…');
request('open');
