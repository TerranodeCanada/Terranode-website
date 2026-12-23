import {$,icon} from '../ui.mjs';
import {ownerEmail} from '../access-data.mjs';

let connected=false,request=0;
export const mailLink=()=>`<a class="mail-link" href="/admin/mail" target="_blank" rel="noopener">
  <span>${connected?'Gmail connected':'Connect Gmail'}</span>${icon('ArrowUpRight',15)}</a>`;

export function deliveryOptions(replace=false){
  return `<div class="full mail-choice" data-replace="${replace}">
    <div><label class="check"><input type="checkbox" name="sendEmail" disabled>Email invitation</label>${mailLink()}</div>
    <small>From ${ownerEmail} · The link lasts up to 7 days while project access is open. Share the setup code separately.</small>
  </div>`;
}

function updateChoice(form){
  const send=$('[name=sendEmail]',form);
  const submit=$('[type=submit]',form);
  if(!send||!submit||submit.disabled)return;
  const replace=$('.mail-choice',form).dataset.replace==='true';
  send.disabled=!connected;
  send.checked=connected&&send.dataset.manual!=='yes';
  submit.textContent=send.checked?(replace?'Replace & send':'Send invitation'):(replace?'Replace link only':'Create link only');
  send.onchange=()=>{
    send.dataset.manual=send.checked?'no':'yes';
    updateChoice(form);
  };
}

export async function refreshMail(){
  if(!document.querySelector('.mail-link'))return;
  const button=$('dialog[open] form:has(.mail-choice) [type=submit]');
  if(button?.closest('form').getAttribute('aria-busy')==='true')return;
  if(button)button.disabled=true;
  const seq=++request;
  let data;
  try{
    const r=await fetch('/admin/mail/status',{signal:AbortSignal.timeout(4500)});
    if(r.ok)data=await r.json();
  }catch{/* The manual option stays available. */}
  if(request!==seq)return;
  connected=data?.connected===true;
  for(const a of document.querySelectorAll('.mail-link')){
    $('span',a).textContent=connected?'Gmail connected':'Connect Gmail';
    a.classList.toggle('ready',connected);
    a.title=connected?'Manage project email or check automatic renewal':'Connect '+ownerEmail+' to email invitations';
  }
  if(button?.isConnected){
    button.disabled=false;
    updateChoice(button.form);
  }
}

if(typeof document!=='undefined'&&document.body.hasAttribute('data-staging-portals'))
  window.addEventListener('focus',refreshMail);

export const deliveryNotes={
  manual:'Link created for manual sharing.',
  sent:'Gmail accepted the invitation email.',
  failed:'Email failed. Share the link manually or create a new one.',
  requested:'Email status unconfirmed. Check Sent in Gmail.',
  unknown:'Email status unconfirmed. Check Sent in Gmail before sending again.'
};
