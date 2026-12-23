import wordmark from '../../dist/terranode-logo-horizontal.svg';
import {e} from '../ui.mjs';
import {post,portalChanged} from './request.mjs';

const local=document.body.hasAttribute('data-local');
const params=new URLSearchParams(location.search);
const next=params.get('next');
const invite=location.pathname==='/invite'?location.hash.slice(1):'';
if(invite)history.replaceState(null,'','/invite');
const owner=next==='/admin';
const vendor=next?.startsWith('/vendor');
const portal=!!invite||next&&!owner;
const app=document.querySelector('#app');

app.innerHTML=`<main class="entry">
  <img src="${e(wordmark)}" alt="Terranode">
  <section class="card">
    <span class="role-label">${local?'Local staging':'Staging'} · Fictional records only</span>
    <h1>${invite?'Your invitation':owner?'Administration':portal?(vendor?'Vendor portal':'Client portal'):'Project workspace'}</h1>
    ${portal||owner?`<form>
      <p>${invite?'Sign in with the address on your invitation to open your project.':owner?'Manage projects, people and permissions.':'Open your assigned work and shared documents.'}</p>
      ${local&&portal?`<label>Test email<input type="email" name="email" autocomplete="email" placeholder="jamie@example.com" required></label>`:''}
      ${portal?'<label class="check"><input type="checkbox" name="remember"> Remember me on this device</label>':''}
      <button type="submit" class="btn primary">${local?(owner?'Open test workspace':invite?'Accept test invitation':'Continue'):(owner?'Sign in with Workspace':'Sign in')}</button>
      <a href="/">Switch portal</a></form>`:`
      <p>Choose your workspace to continue.</p>
      <a href="/admin" class="btn primary">Operating Hub</a>
      <div><a href="/client" class="btn">Client portal</a><a href="/vendor" class="btn">Vendor portal</a></div>`}
    <p role="alert"></p>
  </section>
  <small>${local?'Test identities only. Use @example.com for clients and vendors. Anyone on this computer can open the test workspace.':'Private test environment. Invitations come from the project team.'}</small>
</main>`;
const error=app.querySelector('[role=alert]');
if(params.has('failed'))error.textContent='Sign-in was unsuccessful. Check the account and reopen your invitation if needed.';
if(location.pathname==='/invite'&&!invite)error.textContent='Reopen the full invitation link to continue.';
app.querySelector('form')?.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  form.querySelector('button').disabled=true;
  try{
    const result=await post('/auth/start',{next:invite?'/client':next,invite,
      remember:form.elements.remember?.checked,email:form.elements.email?.value.trim()});
    if(local&&portal)portalChanged();
    const proposal=result.url.startsWith('/client')&&/^#proposal=[\w-]{43}(?:&pick=[\w%-]+)?$/.test(location.hash);
    location.replace(proposal?'/proposal#'+location.hash.slice(10):result.url);
  }catch(err){
    error.textContent=err.message;
    form.querySelector('button').disabled=false;
  }
});
