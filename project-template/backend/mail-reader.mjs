import {e} from '../escape.mjs';
import {icon} from '../ui.mjs';
import {appleMessage} from './mail-message.mjs';

const key='tn-mail-reader';
const apps={'':'Ask each time',gmail:'Gmail',apple:'Apple Mail'};
const external='target="_blank" rel="noopener noreferrer"';
const preferred=()=>{
  try{const value=localStorage.getItem(key);if(value==='gmail'||value==='apple')return value}catch{}
  return '';
};
let choice=preferred();

export function mailSetting(){
  const options=Object.entries(apps).map(([id,label])=>`<option value="${id}" ${choice===id?'selected':''}>${label}</option>`);
  return `<label class="reader-setting">Open email links in <select data-reader-setting>${options.join('')}</select></label>`;
}

// Keep the original Gmail link available even when the local mailbox is offline.
function destination(readerId){
  const apple=choice==='apple'&&appleMessage(readerId);
  const ask=!choice||choice==='apple'&&!apple;
  return {apple,ask,title:ask?'Choose an email app':'Open in '+apps[choice]};
}
export function mailAttrs({link,readerId,topic}){
  if(!link?.startsWith('https://mail.google.com/mail/'))return 'aria-disabled="true"';
  const {apple,ask,title}=destination(readerId);
  return `href="${e(apple||link)}" data-web="${e(link)}" data-reader="${e(readerId)}" data-topic="${e(topic)}"
    ${apple?'':external} ${ask?'aria-haspopup="dialog"':''} title="${title}"`;
}
export const mailIcon=(t,size=14)=>icon(destination(t.readerId).ask?'ChevronDown':'ArrowUpRight',size);
export const mailLink=(label,t)=>`<a ${mailAttrs(t)}>${e(label)} ${mailIcon(t)}</a>`;

export function installReader(){
  const dialog=document.createElement('dialog');
  dialog.className='reader-dialog';
  dialog.setAttribute('aria-labelledby','mail-reader-title');
  let fallback,timer;
  function dismiss(){
    clearTimeout(timer);
    fallback?.remove();
    fallback=null;
  }
  function save(value){
    try{if(value)localStorage.setItem(key,value);else localStorage.removeItem(key)}catch{}
    apply(value);
  }
  function apply(value){
    choice=value;
    for(const s of document.querySelectorAll('[data-reader-setting]'))s.value=choice;
    for(const a of document.querySelectorAll('a[data-web]')){
      const {apple,ask,title}=destination(a.dataset.reader);
      a.href=apple||a.dataset.web;
      if(apple)a.removeAttribute('target');else a.target='_blank';
      if(ask)a.setAttribute('aria-haspopup','dialog');else a.removeAttribute('aria-haspopup');
      a.title=title;
      a.querySelector(':scope > svg:last-child use')?.setAttribute('href',ask?'#iChevronDown':'#iArrowUpRight');
    }
  }
  function alternative(data){
    dismiss();
    fallback=document.createElement('aside');
    fallback.className='reader-fallback';
    fallback.innerHTML=`<a href="${e(data.web)}" ${external}>Open in Gmail ${icon('ArrowUpRight',14)}</a>
      <button type="button">Change app</button><button type="button" aria-label="Dismiss">${icon('X',16)}</button>`;
    fallback.querySelector('button').onclick=()=>choose(data,true);
    fallback.lastElementChild.onclick=dismiss;
    fallback.querySelector('a').onclick=()=>setTimeout(dismiss,0);
    document.querySelector('#bd').append(fallback);
    timer=setTimeout(dismiss,15000);
  }
  function choose(data,change=false){
    dismiss();
    const {web,reader,topic}=data;
    const apple=appleMessage(reader);
    dialog.innerHTML=`<div class="reader-top"><h2 id="mail-reader-title">Open email</h2>
      <button type="button" aria-label="Close" data-close>${icon('X')}</button></div>
      ${topic?`<div class="reader-subject"><span>${e(topic)}</span><button type="button" data-copy aria-label="Copy subject" title="Copy subject">${icon('Copy',16)}</button></div>`:''}
      <a data-app="gmail" href="${e(web)}" ${external}>
        <span class="reader-symbol">${icon('PanelsTopLeft',21)}</span>
        <span><strong>Gmail</strong><small>Full thread in your browser</small></span>${icon('ArrowUpRight')}</a>
      ${apple?`<a data-app="apple" href="${apple}">
        <span class="reader-symbol"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 8 6a2 2 0 0 0 2 0l8-6"/></svg></span>
        <span><strong>Apple Mail</strong><small>Synced message on this device</small></span>${icon('ArrowUpRight')}</a>`:
        `<p>No Apple Mail link for this message. ${topic?'Copy the subject to find it in your mail app.':'Open the conversation in Gmail.'}</p>`}
      <label><input type="checkbox"> Remember in this browser</label>
      <small role="status">${topic&&apple?'Using another app? Copy the subject to search there.':'Change your preference in the Gmail tab.'}</small>`;
    const remember=dialog.querySelector('input');
    remember.checked=change;
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    const copy=dialog.querySelector('[data-copy]');
    if(copy)copy.onclick=async()=>{
      const status=dialog.querySelector('[role=status]');
      try{
        await navigator.clipboard.writeText(topic);
        status.textContent='Subject copied. Paste it into your mail app’s search.';
      }catch{
        getSelection()?.selectAllChildren(copy.previousElementSibling);
        status.textContent='Copy the selected subject and search your mail app.';
      }
    };
    for(const a of dialog.querySelectorAll('a'))a.onclick=()=>{
      if(remember.checked||change)save(remember.checked?a.dataset.app:'');
      if(a.dataset.app==='apple')alternative(data);
      dialog.close();
    };
    document.body.append(dialog);
    dialog.showModal();
  }
  dialog.onclose=()=>{if(!dialog.open){dialog.replaceChildren();dialog.remove()}};
  dialog.onclick=event=>{
    if(event.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();
  };
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[data-web]');
    if(!a||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    dismiss();
    if(a.hasAttribute('aria-haspopup')){
      event.preventDefault();
      choose(a.dataset);
    }else if(a.protocol==='message:')alternative(a.dataset);
  });
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-reader-setting]'))save(event.target.value);
  });
  addEventListener('storage',event=>{if(event.key===key||!event.key)apply(preferred())});
  for(const name of ['pagehide','popstate'])addEventListener(name,()=>{
    dismiss();dialog.close();dialog.replaceChildren();dialog.remove();
  });
  return dialog;
}
