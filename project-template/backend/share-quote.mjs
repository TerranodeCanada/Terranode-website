import {btn,e,options} from '../ui.mjs';
import {panel} from '../forms.mjs';
import {post} from './request.mjs';

export async function shareQuote(project,ref,dialog,show,onError){
  const request=(mode,extra={})=>post('/admin/quote-links',{project,ref,mode,...extra});
  const state=await request('status');
  const {people,connected,active,opens,repeats,latest}=state;
  const last=latest?new Date(latest).toLocaleString('en-CA',{dateStyle:'medium',timeStyle:'short'}):'';
  const stats=`<section class="share-stats"><b>${opens} ${opens===1?'open':'opens'} · ${repeats} repeat${repeats===1?'':'s'}</b>
    <small>${last?'Last opened '+e(last):'Counts verified views of this revision.'}</small></section>`;
  if(!people.length){
    show(panel('Quote activity',stats+`<p>${active?'Give a client quote access to this project. They can use a private link once they’ve set up a passkey.':'This quote is closed. It can no longer be shared.'}</p>`,
      active?btn('projectAccess','Manage client access','ShieldCheck','btn primary'):btn('close','Done')));
    return;
  }
  show(panel('Share private quote',`<div class="share-quote">${stats}
    <label>Client<select>${options(people.map(a=>[a.id,a.email]),people[0].id)}</select></label>
    <small id="link-rights"></small>
    <p>${connected?'Clients can use a passkey or request a viewing code while this Gmail session is connected.':'Clients can use their passkey. <a target="_blank" rel="noopener" href="/admin/mail">Connect Gmail</a> and reopen to enable email and viewing codes.'}</p>
    <small id="replace-note">Creating a new link replaces the current one for this client and revision.</small>
    </div>`,
    `<button type="button" class="link" data-mode="disable">Disable link</button>
      <button type="button" class="btn ${connected?'':'primary'}" data-mode="copy">Copy private link</button>
      ${connected?'<button type="button" class="btn primary" data-mode="email">Email link</button>':''}`));
  const select=dialog.querySelector('select');
  const person=()=>people.find(a=>a.id===select.value);
  select.onchange=()=>{
    dialog.querySelector('#link-rights').textContent=person().decide?'Can review and accept with a passkey':'View only';
    dialog.querySelector('#replace-note').hidden=dialog.querySelector('[data-mode=disable]').hidden=!person().linked;
  };
  select.onchange();
  for(const b of dialog.querySelectorAll('[data-mode]')){
    b.onclick=async()=>{
      const {id,email}=person();
      const mode=b.dataset.mode;
      select.disabled=true;
      for(const button of dialog.querySelectorAll('[data-mode]'))button.disabled=true;
      try{
        const result=await request(mode,{account:id,recipient:email});
        if(!dialog.open||!dialog.contains(b))return;
        const done=btn('close','Done','','btn primary');
        if(result.disabled)return show(panel('Link disabled','<p>The client’s regular portal permissions are unchanged.</p>',done));
        if(result.delivery==='sent')return show(panel('Quote link sent',`<p>Sent to ${e(email)}.</p>`,done));
        let copied=false;
        if(mode==='copy')try{await navigator.clipboard.writeText(result.link);copied=true}catch{}
        show(panel(copied?'Private link copied':mode==='email'?'Delivery unconfirmed':'Copy private link',
          `<p>${mode==='email'?'Check Sent in Gmail before sharing manually. ':''}Share only with ${e(email)}.</p>
            <input aria-label="Private link" value="${e(result.link)}" readonly style="width:100%">`,done));
        dialog.querySelector('input').select();
      }catch(err){onError(err)}
    };
  }
}
