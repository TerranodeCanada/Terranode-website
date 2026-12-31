import {e} from '../escape.mjs';
import {icon} from '../ui.mjs';
import {jump,stamp} from './outreach-elements.mjs';

const templates=()=>[...document.querySelectorAll('template[data-signature]')];
const choice=(value,label,selected)=>`<option value="${e(value)}" ${value===selected?'selected':''}>${e(label)}</option>`;
export function letterFields(d,data){
  const people=templates().map(t=>t.dataset);
  const others=[...data.leads.filter(r=>!r.suppression&&r.stage!=='Hold'&&r.preference!=='Phone'),
    ...data.inquiries.filter(q=>!q.restricted&&q.preference!=='Phone')];
  const recipients=new Map([...people,...others].filter(r=>r.email).map(r=>[r.email,r.name]));
  return `<div class="letter-address">
    <label>From<select name="from">${people.map(p=>choice(p.email,p.email,d.from)).join('')}</select></label>
    <div class="letter-recipient"><label for="letter-to">To</label><div class="letter-choose">
      <input type="email" id="letter-to" autocapitalize="off" spellcheck="false" name="to" maxlength="254" autocomplete="off" placeholder="Name or email" value="${e(d.to)}"
        role="combobox" aria-haspopup="listbox" aria-autocomplete="list" aria-controls="letter-people" aria-expanded="false">
      <button type="button" aria-label="Choose recipient" aria-controls="letter-people" aria-expanded="false">${icon('ChevronDown',17)}</button>
      <div id="letter-people" role="listbox" aria-label="Recipient suggestions" hidden>
        ${[...recipients].map(([email,name],i)=>`<div id="recipient-${i}" role="option" data-email="${e(email)}"><strong>${e(name||email)}</strong> <span>${e(email)}</span></div>`).join('')}
      </div></div></div></div>
    <label>Subject<input name="subject" maxlength="240" value="${e(d.subject)}" placeholder="Subject"></label>
    <label>Message<textarea name="text" maxlength="60000" placeholder="Write your message…" rows="6">${e(d.text)}</textarea></label>
    <div class="letter-line"><label>Signature<select name="signature">${people.map(p=>choice(p.signature,p.signature==='info'?'Terranode Company':p.name,d.signature)).join('')}${choice('none','None',d.signature)}</select></label>
    <button type="button" data-cmd="signature">Preview</button></div>
    <div class="letter-card" hidden></div>
    ${d.footer?`<details><summary>Original mailing address & opt-out</summary><small class="prose">${e(d.footer)}</small></details>`:''}`;
}
// Offer team addresses first, then available contacts. A typed address is
// never replaced until a suggestion is explicitly chosen.
export function bindRecipient(dialog){
  const root=dialog.querySelector('.letter-choose');
  const input=root.querySelector('input'),toggle=root.querySelector('button'),list=root.querySelector('[role=listbox]');
  let visible=[],index=-1;
  function setActive(i){
    index=i;
    for(const row of visible)row.setAttribute('aria-selected',String(row===visible[i]));
    if(i===-1)return input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-activedescendant',visible[i].id);
    visible[i].scrollIntoView({block:'nearest'});
  }
  function expand(open){
    input.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-expanded',String(open));
    list.hidden=!open;
    setActive(-1);
  }
  function show(term=''){
    const q=term.trim().toLowerCase();
    visible=[...list.children].filter(row=>{
      row.hidden=!row.textContent.toLowerCase().includes(q);
      return !row.hidden;
    });
    expand(visible.length>0);
    list.scrollTop=0;
  }
  function choose(row){
    input.value=row.dataset.email;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    expand(false);
    dialog.querySelector('[name=subject]').focus({preventScroll:true});
  }
  input.addEventListener('input',()=>show(input.value));
  input.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&!list.hidden){ev.preventDefault();ev.stopPropagation();return expand(false)}
    if(ev.key==='Enter'&&!list.hidden&&index!==-1){ev.preventDefault();return choose(visible[index])}
    if(!['ArrowDown','ArrowUp'].includes(ev.key))return;
    ev.preventDefault();
    if(list.hidden)show();
    const n=visible.length;
    if(n)setActive(ev.key==='ArrowDown'?(index+1)%n:index<=0?n-1:index-1);
  });
  toggle.addEventListener('click',()=>{
    if(!list.hidden)return expand(false);
    input.focus({preventScroll:true});show();
  });
  list.addEventListener('pointerdown',ev=>ev.preventDefault());
  list.addEventListener('click',ev=>{
    const option=ev.target.closest('[role=option]');
    if(option&&!input.disabled)choose(option);
  });
  root.addEventListener('focusout',ev=>{if(!root.contains(ev.relatedTarget))expand(false)});
}
export function previewCard(box,key){
  const src=templates().find(t=>t.dataset.signature===key);
  box.hidden=!src;
  if(!src)return;
  box.replaceChildren(src.content.cloneNode(true));
  box.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'});
  const zoom=Math.min(1,(box.clientWidth-24)/460);
  box.querySelectorAll('table').forEach(table=>table.style.zoom=zoom);
}
export function reviewLetter({mode,letter:d}){
  const preview=mode==='practice',live=mode==='deliver';
  return `<div class="letter-meta"><div><small>From</small> ${e(d.from)}</div><div><small>To</small> ${e(d.to)}</div></div>
    <div class="letter-proof"><strong>${e(d.subject)}</strong><p class="prose">${e(d.text)}</p>
    <div class="letter-card" hidden></div>${d.footer?'<p class="prose">'+e(d.footer)+'</p>':''}</div>
    ${d.files.length?`<div class="letter-parts">${d.files.map(f=>'<span>'+icon('FileText',16)+e(f.name)+'</span>').join('')}</div>`:''}
    <small>${preview?'Practice only. Nothing will be sent.':live?'One email to '+e(d.to)+'.'+(d.source?' The original stays in Gmail.':''):'Live delivery is turned off.'}</small>
    <footer><button type="button" data-cmd="revise">Back to edit</button>
      ${mode==='review'?'':`<button type="button" data-cmd="deliver" class="primary">${preview?'Simulate send':'Send email'}</button>`}</footer>`;
}

export function draftWorkspace({root,post,compose,flash,live,read}){
  let hub=null,gmail=[],cursor='',query='',remote=false,pending=false,error='',revision=0;
  const current=()=>root.querySelector('.letter-desk');
  const empty=(title,body,action)=>`<div class="letter-empty">${icon('FilePlus2',30)}
    <h2>${title}</h2><p>${body}</p><div class="pills">${action}</div></div>`;
  const connected=()=>read().inbox?.connected;
  const linked=()=>read().leads.filter(r=>r.gmail).flatMap(r=>{
    const t=read().inbox?.rows.find(t=>t.id===r.gmail.link);
    if(!t?.editable||t.last_event!=='Draft only'||t.issue||t.held||t.blocked)return [];
    return [{to:r.email,subject:r.gmail.subject,id:r.gmail.link,linked:true,held:r.suppression||r.stage==='Hold'||r.preference==='Phone'}];
  });
  function rows(){
    if(error)return empty('Check drafts',e(error),jump('Try again','letterReload')+jump('Gmail settings','nav','Gmail'));
    if(pending)return '<p role="status" class="empty-state">Opening drafts…</p>';
    if(remote&&!connected())return empty('Connect Gmail','Link the company inbox to open an existing draft.',jump('Gmail settings','nav','Gmail'));
    const all=remote?gmail:[...(hub||[]),...linked().filter(x=>!hub?.some(h=>h.link===x.id))];
    const found=remote?all:all.filter(d=>[d.to,d.subject,d.from].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
    if(!found.length){
      if(query)return empty('No matching drafts','Try a different name or subject.',jump('Clear search','letterClear'));
      if(remote)return empty('No Gmail drafts found','Create a draft in the Hub.',jump('New draft','letterNew'));
      return empty('Your drafts, in one place','Open an email from Gmail or start a new draft. Your changes stay private in the Hub.',
        jump('Browse Gmail drafts','letterGmail','','primary')+(live?'':jump('Try a sample','letterSample')));
    }
    return found.map(d=>{
      const locked=d.held||d.status==='sending';
      const status=locked?(d.held?'On hold':'Check Sent'):d.linked||remote?'Gmail':d.imported?'Hub copy':'Draft';
      return `<button type="button" class="letter-row" data-do="${d.linked?'letterLinked':remote?'letterImport':'letterOpen'}" data-id="${e(d.id)}" ${locked?'disabled':''}>
        <span class="letter-glyph">${icon(locked?'Info':'Pencil',17)}</span><span class="letter-text"><strong>${e(d.subject||'No subject')}</strong>
        <small>${e(d.to||'No recipient yet')}${d.count?' · '+d.count+(d.count===1?' file':' files'):''}</small></span>
        <span class="letter-tag">${status}${d.updated?'<small>'+e(stamp(d.updated))+'</small>':''}</span>${icon('ChevronRight',16)}</button>`;
    }).join('')+(remote&&cursor?jump('Load more','letterMore'):'');
  }
  function render(){
    return `<div class="letter-workspace"><section class="paper letter-desk"><div class="letter-tools">
      <div role="group" aria-label="Draft source"><button type="button" data-do="letterHub" aria-pressed="${!remote}">Workspace</button><button type="button" data-do="letterGmail" aria-pressed="${remote}">Gmail drafts</button></div>
      <div class="letter-search"><input type="search" id="letter-search" aria-label="Search drafts" maxlength="120" placeholder="${remote?'Search Gmail drafts':'Find a recipient or subject'}" value="${e(query)}">
      ${remote?jump('Search','letterSearch'):''}<button type="button" aria-label="Refresh drafts" data-do="letterReload">${icon('RotateCcw',16)}</button></div></div>
      <div id="letter-list">${rows()}</div></section>
      <p class="letter-note">${live?'':'Staging · Practice only. '}${remote?'Open a private copy. The original stays in Gmail.':'Only the Terranode team can see your drafts.'}</p></div>`;
  }
  function update(){
    const list=root.querySelector('#letter-list');
    if(list)list.innerHTML=rows();
  }
  async function load(more=false){
    const token=++revision;
    pending=true;error='';update();
    try{
      if(remote&&!connected())return;
      const result=await post(remote?{action:'mail.draftGmail',query,cursor:more?cursor:''}:{action:'mail.draftList'});
      if(token!==revision)return;
      if(remote){gmail=more?[...gmail,...result.rows]:result.rows;cursor=result.cursor}
      else hub=result.rows;
    }catch(err){if(token===revision)error=err.message}
    finally{if(token===revision){pending=false;update()}}
  }
  function mount(){
    if(current()&&!hub&&!pending&&!error&&!remote)load();
  }
  const start=(letter={},material)=>compose.start({letter:{id:crypto.randomUUID(),version:0,from:templates()[0].dataset.email,signature:'info',...letter},material});
  async function action(name,id){
    if(name==='letterNew')return start();
    if(name==='letterSample'&&!live)return start({to:'designer@example.com',subject:'Site visit · King Street studio',
      text:'Hi Robin,\n\nWould Tuesday morning work for a walk-through? We can review the drawings together and confirm the next steps.\n\nThanks,'});
    if(['letterHub','letterGmail','letterClear'].includes(name)){
      if(name!=='letterClear')remote=name==='letterGmail';
      query='';cursor='';gmail=[];
      if(current())current().parentElement.outerHTML=render();
      return load();
    }
    if(['letterSearch','letterReload','letterMore'].includes(name))return load(name==='letterMore');
    if(pending)return;
    const token=++revision;
    const item=gmail.find(d=>d.id===id);
    const cmd=name==='letterImport'?{action:'mail.draftImport',source:{id,version:item.version,thread:item.thread}}:
      name==='letterLinked'?{action:'mail.draftImport',link:id}:{action:'mail.draftOpen',id};
    pending=true;update();
    try{
      const d=await post(cmd);
      if(token===revision&&!document.querySelector('dialog').open)start(d);
    }catch(err){flash(err.message)}
    finally{if(token===revision){pending=false;update()}}
  }
  root.addEventListener('input',({target})=>{
    if(target.id==='letter-search'){query=target.value;if(!remote)update()}
  });
  root.addEventListener('keydown',ev=>{
    if(ev.target.id==='letter-search'&&ev.key==='Enter'){ev.preventDefault();load()}
  });
  async function changed(){
    hub=null;error='';remote=false;query='';gmail=[];cursor='';
    if(current()){current().parentElement.outerHTML=render();await load()}
  }
  return {mount,action,render,start,changed};
}
