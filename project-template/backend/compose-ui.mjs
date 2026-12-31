import {letterFields,reviewLetter,previewCard,bindRecipient} from './drafts-ui.mjs';
import {e} from '../escape.mjs';
import {maxBytes,maxFiles,fileType,fileTypes,driveId} from './attachment-rules.mjs';

const size=n=>n===null?'PDF export':n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
const picker=Object.keys(fileTypes).map(s=>'.'+s).join(',');
const button=(cmd,text,i='',css='')=>`<button type="button" class="${css}" data-cmd="${cmd}" data-index="${i}">${e(text)}</button>`;
const gmail=(link,title)=>`<a href="${e(link)}" target="_blank" rel="noopener noreferrer">${e(title)} ↗</a>`;
const deck=m=>({source:'library',key:m.key,id:m.file,name:m.name,size:m.size});
const read=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.onerror=()=>reject(Error('Could not read this file. Choose it again.'));
  reader.readAsDataURL(file);
});
async function request(fields){
  const upload=fields.data||fields.files?.some(f=>f.source==='device');
  const r=await fetch('/admin/outreach',{method:'POST',headers:{'Content-Type':'application/json',...(upload?{'X-TN-Files':'1'}:{})},body:JSON.stringify(fields)});
  if(r.status===401)throw Error('Sign in again in another tab, then retry.');
  const result=await r.json();
  if(!r.ok)throw Error(result.error||'Check the connection and try again.');
  return result;
}

// The selection stays in this dialog. Only Save reads local attachments
// or asks the server to download Drive and Gmail parts.
export function composer(dialog,getData,refresh,updateDesk){
  const el=selector=>dialog.querySelector(selector);
  let pending=false,dirty=false,files=[],options,inbox=[],remote=[],generation=0;
  function open(title,body){
    generation++;
    dialog.dataset.composer='';
    dialog.innerHTML=`<form class="draft"><div class="draft-head"><div><small>${options?.letter?document.body.hasAttribute('data-production')?'PRIVATE · DRAFTS':'STAGING · PRACTICE ONLY':'GMAIL · '+e(getData().inbox.email)}</small>
      <h2 id="title">${e(title)}</h2></div>${button('close','Close')}</div>${body}<p role="alert"></p></form>`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  let lease;
  function release(){
    clearInterval(lease);
    const editor=options?.copy?.editor||options?.target?.editor;
    if(editor)request({action:'mail.release',editor}).catch(()=>{ /* expires automatically */ });
  }
  window.addEventListener('pagehide',release);
  function reset(){
    if(!dialog.hasAttribute('data-composer'))return;
    release();generation++;delete dialog.dataset.composer;delete dialog.dataset.letter;
    files=[];remote=[];inbox=[];options=null;dirty=pending=false;
    dialog.replaceChildren();
  }
  dialog.addEventListener('close',()=>{if(!dialog.open)reset()});
  const canLeave=()=>!pending&&(!dirty||confirm('Discard your unsaved draft changes?'));
  dialog.addEventListener('cancel',ev=>{if(dialog.hasAttribute('data-composer')&&!canLeave())ev.preventDefault()});
  window.addEventListener('beforeunload',ev=>{if(dirty||pending){ev.preventDefault();ev.returnValue=''}});
  const warn=message=>{const alert=el('[role=alert]');if(alert)alert.textContent=message};
  async function run(fn){
    if(pending)return;
    const current=generation;
    pending=true;warn('');
    const controls=[...dialog.querySelectorAll('input,textarea,button,select')].filter(x=>!x.disabled);
    controls.forEach(c=>c.disabled=true);
    try{await fn()}catch(err){if(generation===current)warn(err.message)}
    finally{pending=false;controls.forEach(c=>c.disabled=false);if(options?.target&&el('.draft-files'))drawFiles()}
  }
  function drawFiles(){
    const bytes=[...(options.target?.files||[]),...files].reduce((s,f)=>s+(f.size||0),0);
    el('.draft-files').innerHTML=files.map((f,i)=>`<div><span>${e(f.name)} <small>${size(f.size)}</small></span>
      <button type="button" data-cmd="remove" data-index="${i}" aria-label="Remove ${e(f.name)}">Remove</button></div>`).join('');
    if(options.target)el('[type=submit]').disabled=!files.length;
    el('.draft-size').textContent=(files.length?size(bytes)+' selected · ':'')+'10 MB total';
  }
  function add(batch){
    const list=[...files],original=options.target?.files||[];
    for(const item of batch){
      if(!fileType(item.name))return warn('Choose a PDF, image, text file or Office document.');
      if(item.size===0)return warn('Choose a non-empty file.');
      if([...original,...list].some(f=>f.name.toLowerCase()===item.name.toLowerCase()))return warn('That filename is already attached.');
      list.push(item);
    }
    if(original.length+list.length>maxFiles||[...original,...list].reduce((s,f)=>s+(f.size||0),0)>maxBytes)return warn('Choose up to 10 files totalling 10 MB.');
    files=list;dirty=true;warn('');drawFiles();
  }
  function device(items){
    add([...items].map(file=>({source:'device',file,name:file.name,size:file.size})));
  }
  function start({copy,reply,to,subject,material,target,text='',letter}={}){
    options={copy,reply,target,letter,request:crypto.randomUUID()};dirty=false;
    dialog.toggleAttribute('data-letter',!!letter);
    const editor=copy?.editor||target?.editor;
    if(editor)lease=setInterval(async()=>{
      if(document.hidden||pending)return;
      try{await request({action:'mail.renew',editor,poll:true})}
      catch(err){
        if(editor!==(options?.copy?.editor||options?.target?.editor))return;
        warn(err.message||'Check your connection before saving.');
      }
    },60000);
    files=letter?.files?[...letter.files]:copy?[...copy.files]:material?[deck(material)]:[];
    const locked=reply?'readonly':'';
    const fields=letter?letterFields(letter,getData()):target?`<div><strong>${e(target.subject)}</strong><p>To ${e(target.to)}</p>
      ${target.files.length?`<p>Already attached · ${e(target.files.map(f=>f.name).join(', '))}</p>`:''}
      <small>New files will be added to the original draft. Finish any edits in Gmail first.</small></div>`:copy?`<p>${e(copy.title)} · A private plain-text copy with no recipients. The original stays in Gmail.</p>`:
      `<label>To<input type="email" required name="to" maxlength="254" placeholder="name@company.ca" value="${e(reply?.to||to)}" ${locked}></label>
       ${reply&&reply.sender!==reply.to?`<p>Reply address differs from sender ${e(reply.sender)}.</p>`:''}
       <label>Subject<input name="subject" required maxlength="240" value="${e(reply?.subject||subject)}" ${locked}></label>`;
    open(letter?(letter.version?'Edit draft':letter.source?'Gmail copy':'New draft'):target?'Add files to draft':copy?'Private draft':reply?'Reply to inquiry':'New draft',`${fields}
      ${target||letter?'':`<label>Message<textarea required name="text" rows="5" maxlength="60000" placeholder="Write a message…">${e(copy?.text??text)}</textarea></label>`}
      <div class="draft-drop"><div class="draft-head"><strong>Attachments</strong><small class="draft-size"></small></div>
        <div class="draft-files" aria-live="polite"></div>
        <div class="pills">${button('library','Library')+button('drive','Google Drive')+button('device','Choose files')}</div>
        <input type="file" multiple hidden accept="${picker}"><small class="drop-hint">Drop files or a Drive link here</small>
        <div class="draft-picker" hidden></div>
      </div>
      ${letter?`<footer>${letter.version?button('removeLetter','Discard'):''}<button type="submit">Save draft</button>${button('inspect','Review','','primary')}</footer>`:
        `<footer><small>Review and send in Gmail</small><button type="submit" class="primary">${target?'Add to Gmail draft':copy?'Save private copy':'Save Gmail draft'}</button></footer>`}`);
    drawFiles();
    if(letter){
      bindRecipient(dialog);
      el('[data-cmd=signature]').disabled=letter.signature==='none';
      el('[data-cmd=close]').focus({preventScroll:true});return
    }
    el(target?'[data-cmd=library]':copy||reply||text?'textarea':to?'input[name=subject]':'input[name=to]').focus();
  }
  function showPicker(source){
    const panel=el('.draft-picker');
    if(!panel.hidden&&panel.dataset.source===source){panel.hidden=true;return}
    panel.hidden=false;panel.dataset.source=source;
    const library=source==='library';
    panel.innerHTML=`<div class="tools"><input type="search" aria-label="Find attachment" placeholder="${library?'Search capabilities…':'File name or Drive link'}">
      ${library?'':button('search','Find')}</div>
      ${library?'':'<small>Files connected to the Hub. Google documents attach as PDFs. For other files, use Drive for desktop.</small>'}
      <div class="draft-list"></div>`;
    if(library)showDecks('');
    panel.querySelector('input').focus();
    if(!library)run(()=>findFiles(''));
  }
  function showDecks(term){
    el('.draft-list').innerHTML=getData().library.map((m,i)=>
      [m.audience,m.name,m.kind].join(' ').toLowerCase().includes(term.toLowerCase())?
        `<button draggable="true" type="button" data-cmd="deck" data-index="${i}">${e(m.audience)} · ${e(m.kind)} <small>${size(m.size)}</small></button>`:'').join('')||'<small>No matching decks.</small>';
  }
  async function findFiles(query,drop=false){
    const id=driveId(query);
    if(drop&&!id||!id&&/^https?:/i.test(query))throw Error('Drop a file or a Google Drive file link.');
    const state=generation;
    const {files:found}=await request({action:'mail.files',query,id});
    if(state!==generation)return;
    remote=found;
    if(drop)return add(found);
    el('.draft-list').innerHTML=remote.map((f,i)=>`<button type="button" data-cmd="remote" data-index="${i}">${e(f.name)} <small>${size(f.size)}</small></button>`).join('')||
      '<small>No matching files. Drop one from Drive for desktop.</small>';
  }
  function chooseInquiry(){
    dirty=false;
    open('Find an inquiry',`<div class="tools"><input type="search" aria-label="Search inbox" maxlength="120" placeholder="Name, email or subject">
      ${button('inbox','Search inbox','','primary')}</div>
      <p>Search your inbox to choose a message. Only sender, subject and date are shown.</p><div class="draft-inbox"></div>`);
    el('input').focus();
  }
  async function searchInbox(){
    const state=generation;
    const result=await request({action:'mail.inbox',query:el('input').value});
    if(state!==generation)return;
    inbox=result.rows;
    el('.draft-inbox').innerHTML=inbox.map((r,i)=>`<div><span>${gmail(r.link,r.subject)}
      <small>${e(r.sender)} · ${new Date(r.date).toLocaleDateString('en-CA')}</small></span>${button('reply','Reply',i)}</div>`).join('')||
      '<p>No matching inquiries. Try another search.</p>';
  }
  async function saveLetter(values,review){
    const d=options.letter;
    if(!d.version||dirty){
      const parts=[];
      for(const {file,...item} of files)parts.push(file?{...item,data:await read(file)}:item);
      const saved=await request({action:'mail.draftSave',id:d.id,version:d.version,source:d.source,
        from:values.from,to:values.to.trim(),subject:values.subject.trim(),text:values.text,signature:values.signature,files:parts});
      options.letter=saved;dirty=false;files=saved.files;
      drawFiles();
      await updateDesk(review?'':'Draft saved in the Hub');
    }
    const {id,version}=options.letter;
    if(!review){
      dialog.close();
      return;
    }
    const result=await request({action:'mail.draftReview',id,version});
    options.check=result;
    open('Review email',reviewLetter(result));
    previewCard(el('.letter-card'),result.letter.signature);
    el('[data-cmd=revise]').focus({preventScroll:true});
  }
  async function confirmLetter(){
    const {mode,expires,proof,letter:{id,version}}=options.check;
    const result=await request({action:mode==='practice'?'mail.draftSimulate':'mail.draftDeliver',confirm:true,id,version,expires,proof});
    open(result.simulated?'Practice complete':'Sent',result.simulated?
      '<p>Nothing was sent. Your draft is saved in the Hub.</p>'+button('revise','Back to edit'):
      '<p>Gmail accepted your email. Open Sent in Gmail to see the message.</p>');
    if(!result.simulated)await updateDesk();
  }
  async function save(values){
    const {copy,reply,target,request:id}=options;
    const state=generation;
    const payload=target?{action:'mail.attach',id:target.id,recent:target.recent,version:target.version,to:target.to,confirm:true}:copy?{action:'mail.save',id:copy.id,version:copy.version}:
      {action:'mail.compose',request:id,reply:reply?.id,confirm:true,to:values.to.trim(),subject:values.subject.trim()};
    const parts=[];
    for(const {file,...item} of files)parts.push(file?{...item,data:await read(file)}:item);
    if(generation!==state)return;
    const result=await request({...payload,editor:copy?.editor||target?.editor,text:values.text,files:parts});
    if(generation!==state)return;
    release();dirty=false;files=[];options=null;
    open('Saved in Gmail',`<p>${copy?'Your private copy has no recipients. The original is unchanged.':target?'Your files were added to the original draft.':'Your draft is ready for review.'} Nothing was sent.</p>
      <div class="pills">${gmail(result.link||'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(getData().inbox.email)+'#drafts','Open in Gmail')}</div>`);
    await refresh();
  }
  dialog.addEventListener('submit',event=>{
    if(!dialog.hasAttribute('data-composer'))return;
    event.preventDefault();
    if(el('.draft-inbox'))return run(searchInbox);
    if(!options)return;
    const values=Object.fromEntries(new FormData(event.target));
    if(options.letter){
      if(!options.check)run(()=>saveLetter(values,false));
      return;
    }
    run(()=>save(values));
  });
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.target.type!=='search'||!dialog.hasAttribute('data-composer'))return;
    event.preventDefault();
    if(el('.draft-inbox'))return run(searchInbox);
    if(el('.draft-picker')?.dataset.source==='drive')run(()=>findFiles(event.target.value));
  });
  dialog.addEventListener('input',({target})=>{
    if(!dialog.hasAttribute('data-composer'))return;
    if(target.type==='search'){
      if(el('.draft-picker')?.dataset.source==='library')showDecks(target.value);
    }else if(target.name)dirty=true;
  });
  dialog.addEventListener('change',({target})=>{
    if(options?.letter&&target.name==='from'){
      const sender=[...document.querySelectorAll('template[data-signature]')].find(t=>t.dataset.email===target.value);
      el('[name=signature]').value=sender.dataset.signature;
    }
    if(options?.letter&&['signature','from'].includes(target.name)){
      dirty=true;
      const key=el('[name=signature]').value;
      el('[data-cmd=signature]').disabled=key==='none';
      if(!el('.letter-card').hidden)previewCard(el('.letter-card'),key);
    }
    if(target.type==='file'&&dialog.hasAttribute('data-composer')){device(target.files);target.value=''}
  });
  dialog.addEventListener('click',event=>{
    const b=event.target.closest('[data-cmd]');
    if(!b||pending)return;
    const {cmd,index}=b.dataset;
    if(cmd==='close'){if(canLeave())dialog.close();return}
    if(cmd==='signature'){
      const box=el('.letter-card');
      if(box.hidden){previewCard(box,el('[name=signature]').value);box.scrollIntoView({block:'nearest'})}
      else box.hidden=true;
    }
    if(cmd==='inspect'){
      const form=el('form');
      for(const field of [form.elements.to,form.elements.subject,form.elements.text]){
        field.setCustomValidity(field.value.trim()?'':'Fill this in to review your email.');
        const valid=field.reportValidity();
        field.setCustomValidity('');
        if(!valid)return;
      }
      const values=Object.fromEntries(new FormData(form));
      return run(()=>saveLetter(values,true));
    }
    if(cmd==='revise')return start({letter:options.letter});
    if(cmd==='deliver')return run(confirmLetter);
    if(cmd==='removeLetter'&&confirm('Discard only this Hub copy? The original in Gmail stays unchanged.')){
      return run(async()=>{
        const {id,version}=options.letter;
        await request({action:'mail.draftRemove',id,version,confirm:true});
        dirty=false;dialog.close();await updateDesk('Hub draft discarded');
      });
    }
    if(cmd==='device')el('[type=file]').click();
    if(cmd==='library'||cmd==='drive')showPicker(cmd);
    if(cmd==='inbox')run(searchInbox);
    if(cmd==='reply')start({reply:inbox[index]});
    if(cmd==='search')run(()=>findFiles(el('[type=search]').value));
    if(cmd==='deck'||cmd==='remote')add([cmd==='deck'?deck(getData().library[index]):remote[index]]);
    if(cmd==='remove'){files.splice(Number(index),1);dirty=true;warn('');drawFiles()}
  });
  dialog.addEventListener('dragstart',ev=>{
    const b=ev.target.closest('[data-cmd=deck]');
    if(b)ev.dataTransfer.setData('application/x-tn-deck',b.dataset.index);
  });
  for(const type of ['dragover','drop','dragleave'])dialog.addEventListener(type,ev=>{
    const zone=el('.draft-drop');
    if(!zone)return;
    ev.preventDefault();zone.classList.toggle('over',type==='dragover');
    if(pending||type!=='drop')return;
    const transfer=ev.dataTransfer,key=transfer.getData('application/x-tn-deck');
    if(transfer.files.length)return device(transfer.files);
    if(/^\d+$/.test(key)&&getData().library[key])return add([deck(getData().library[key])]);
    const url=transfer.getData('text/uri-list').split(/\r?\n/).find(s=>s&&!s.startsWith('#'))||transfer.getData('text/plain');
    run(()=>findFiles(url,true));
  });
  return {start,chooseInquiry};
}

export async function syncLibrary(input,library,onDone){
  const selection=[...input.files];
  const status=document.querySelector('#deck-status');
  input.disabled=true;
  let saved=0;
  try{
    for(const file of selection){
      const m=library.find(x=>x.name===file.name&&x.size===file.size);
      if(!m||m.cached)continue;
      status.textContent='Verifying '+m.audience+'…';
      await request({action:'mail.cache',key:m.key,data:await read(file)});
      saved++;
    }
    status.textContent=saved?'Verified '+saved+' approved PDFs.':'Choose the original approved PDFs from Drive.';
    if(saved)await onDone();
  }catch(err){status.textContent=err.message}
  finally{input.value='';input.disabled=false}
}
