import {$,btn,ib,icon,e,options,date,empty} from './ui.mjs';
import {iso} from './model.mjs';
import {linkedJobs,normalize} from './hub-data.mjs';
import {templates,prefill,draftEntry,linkDraft,entryTitle,inScope,needsReview,submitEntry,reviewEntry,recordExpense,setSiteSummary} from './intake-data.mjs';
import {decisionForm,responseDetail,stateBadge} from './intake-review.mjs';
import {panel} from './forms.mjs';

const glyph=type=>`<span class="intake-icon ${type}">${icon(templates[type].icon,21)}</span>`;
const back=(action,label)=>btn(action,label,'ArrowLeft','link');
const chevron=icon('ChevronRight',16);
const states={all:'All',review:'To review',draft:'Drafts',done:'Done'};
const group=r=>needsReview(r)?'review':r.status==='Draft'?'draft':'done';
const allowed={project:['contact','site','purchase','change'],client:['enquiry','contact','site','purchase','change'],vendor:['vendor','purchase']};
const optional='<small>Optional</small>';
function control({key,label,required,type,max,choices,wide,past},f,jobs){
  const value=f[key]||'';
  const attrs=`name="${key}" ${required?'required':''} aria-label="${e(label)}"`;
  if(type==='checkbox')return `<label class="full check"><input type="checkbox" ${attrs} ${value?'checked':''}>${e(label)}</label>`;
  const place=type==='project'?`<small class="intake-place">${e(jobs.find(p=>p.id===value)?.site)}</small>`:'';
  const title=`<span>${e(label)}${required?'<i class="intake-required" aria-hidden="true">*</i>':optional}${place}</span>`;
  let field;
  if(type==='project'||choices){
    const items=choices||jobs.map(p=>[p.id,p.name+' · '+p.code]);
    const placeholder=choices?'Choose…':jobs.length?'Choose a project…':'No current projects';
    field=`<select ${attrs}>${options([['',placeholder],...items],value)}</select>`;
  }else if(type==='area'){
    field=`<textarea ${attrs} rows="2" maxlength="2000">${e(value)}</textarea>`;
  }else{
    const attr=type==='money'?'type="number" min="0.01" max="1000000" step="0.01" inputmode="decimal" placeholder="0.00"':
      type==='supplier'?'type="text" list="intake-suppliers"':`type="${type}"`;
    field=`<input ${attrs} ${attr} value="${e(value)}" maxlength="${max||160}" ${past?'max="'+iso()+'"':''}>`;
  }
  return `<label class="${wide?'full':''}">${title}${field}</label>`;
}

function entryEditor(r,jobs,contacts) {
  const t=templates[r.type],f=r.fields;
  const render=field=>control(field,f,jobs);
  const details=t.extras?`<details class="measure full" ${t.extras.some(x=>f[x.key])?'open':''}>
    <summary>${t.more}</summary><div class="fields">${t.extras.map(render).join('')}</div></details>`:'';
  const consent=t.fields.find(x=>x.type==='checkbox');
  const suppliers=r.type==='purchase'?`<datalist id="intake-suppliers">${options(contacts.filter(c=>c.kind==='vendor').map(c=>c.name))}</datalist>`:'';
  const noProjects=!t.person&&!jobs.length;
  return `<form class="intake-editor" novalidate>
    <div class="intake-scroll">
      <div class="fields">${t.fields.filter(x=>x!==consent).map(render).join('')}${details}${consent?render(consent):''}</div>${suppliers}
      <p class="intake-caption">${noProjects?'Create or reopen a project in the Hub first.':t.log?'Private to Terranode. Nothing is shared automatically.':'Internal preview. No email or invitation will be sent.'}</p>
      <p id="intake-error" role="alert" class="intake-error"></p>
    </div>
    <div class="intake-footer">${ib('intakeDecide','Discard draft','Trash2','discard')}
      ${btn('intakeSave','Save draft','','btn')}
      <button class="btn primary" type="submit" ${noProjects?'disabled':''}>${t.action}${icon(t.log?'Check':'ArrowRight',16)}</button>
    </div>
  </form>`;
}

export function intakeDesk(projects,contacts,entries,{commit,autosave,dialog,show,refresh,select,open,onView}) {
  let context,active,decision,query='',filter='all',typeFilter='',scroll=0,activity=false;
  const job=id=>projects.find(p=>p.id===id);
  const profile=id=>contacts.find(c=>c.id===id);
  const owner=r=>profile(r.type==='vendor'?r.vendorId:r.clientId);
  const scoped=()=>entries.filter(r=>inScope(r,context));
  const kind=()=>context?.kind||'project';
  const available=()=>{
    const jobs=!context?projects:context.kind?linkedJobs(projects,context):[context];
    return jobs.filter(p=>!p.archivedOn);
  };
  const activeProject=()=>job(active?.projectId);
  const focus=()=>$('.intake-desk h2')?.focus({preventScroll:true});
  function reset(){
    query=typeFilter='';filter='all';scroll=0;
  }
  function start(item,r) {
    reset();context=item;active=r;activity=!!r||!!item?.archivedOn;
  }
  function add(type) {
    const list=available();
    const p=context&&list.length===1?list[0]:null;
    const person=templates[type].person?context:profile(p?.clientId);
    const f=prefill(type,p,person);
    if(type==='purchase'&&context?.kind==='vendor')f.supplier=context.name;
    active=draftEntry(type,f);
    linkDraft(active,projects,contacts,person?.id);
    activity=true;
    render();
    focus();
  }
  function track(){
    const index=entries.indexOf(active);
    if(index>=0)entries.splice(index,1);
    active.updated=iso();
    entries.unshift(active);
    $('.hub-tab[data-id=form] span').textContent=entries.length;
    $('.intake-mobile').innerHTML='Activity · '+scoped().length+chevron;
  }
  function chooseProfile() {
    const kind=templates[active.type].person;
    const profiles=contacts.filter(c=>c.kind===kind);
    show(panel('Autofill from '+kind,`<p>Choose a profile to replace the contact details on this draft. Contact permission will need to be confirmed again.</p>
      <input type="search" class="intake-find" placeholder="Search by name or email" aria-label="Search profiles">
      <div class="hub-pick"></div>`,btn('close','Cancel')));
    const input=$('.intake-find',dialog);
    input.oninput=()=>{
      const matches=profiles.filter(c=>normalize([c.name,c.contact,c.email].join(' ')).includes(normalize(input.value)));
      $('.hub-pick',dialog).innerHTML=matches.map(c=>btn('intakeFill',`<span class="hub-label"><b>${e(c.name)}</b>
        <small>${e(c.email||c.contact)}</small></span>${chevron}`,'','hub-jump',c.id)).join('')||'<p>No matching profile.</p>';
    };
    input.oninput();
  }
  function bindDraft() {
    const form=$('.intake-editor');
    const fields=()=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
    const record=()=>{
      active.fields=fields();
      linkDraft(active,projects,contacts,active.clientId||active.vendorId);
      track();
    };
    form.oninput=event=>{
      const el=event.target;
      if(el.name==='projectId'){
        const prev=activeProject(),next=job(el.value);
        $('.intake-place',form).textContent=next?.site||'';
        const before=prefill(active.type,prev,profile(prev?.clientId));
        const after=prefill(active.type,next,profile(next?.clientId));
        for(const key of ['name','author','contact']){
          const input=form.elements.namedItem(key);
          if(input&&(!input.value||input.value===before[key]))input.value=after[key]||'';
        }
      }
      const invalid=$('[aria-invalid=true]',form);
      if(invalid){
        invalid.removeAttribute('aria-invalid');
        invalid.removeAttribute('aria-describedby');
      }
      $('.intake-error').textContent='';
      record();
      autosave();
    };
    form.onsubmit=event=>{
      event.preventDefault();
      record();
      const {error,key}=submitEntry(active,projects,contacts);
      if(error){
        autosave();
        const input=form.elements.namedItem(key||'projectId');
        const message=$('.intake-error');
        message.textContent=error;
        if(input){
          if(input.closest('details'))input.closest('details').open=true;
          input.closest('label').append(message);
          input.setAttribute('aria-describedby','intake-error');
          input.setAttribute('aria-invalid','true');input.focus({preventScroll:true});
          input.closest('label').scrollIntoView({block:'nearest'});
        }
        return;
      }
      reset();
      commit(templates[active.type].log?'Log saved':'Ready for review');
      refresh();
      focus();
    };
  }

  function choices() {
    const types=context?allowed[kind()].filter(k=>templates[k].person||available().length):Object.keys(templates);
    const links=types.map(type=>{
      const t=templates[type];
      return btn('intakeNew',glyph(type)+`<span><b>${t.title}</b><small>${t.hint}</small></span>`+chevron,
        '','intake-option'+(active?.type===type?' selected':''),type);
    }).join('');
    return `<section class="card intake-library">
      <div class="intake-head"><h2>${context?.archivedOn?'Archive':'Start a form'}</h2>
      ${btn('intakeActivity','Activity · '+scoped().length+chevron,'','link intake-mobile')}</div>
      ${context?`<div class="intake-context">${back('intakeReturn',e(context.name))}${ib('intakeAll','Clear record filter','X')}</div>`:''}
      <div class="intake-options">${context?.archivedOn?empty('Reopen this project to add entries.'):links}</div>
      ${document.body.hasAttribute('data-staging-portals')?'<div class="intake-footer"><a class="btn" href="/admin/enquiries">Website inbox</a><a class="link" href="/connect" target="_blank" rel="noopener">Preview enquiry form</a></div>':''}
    </section>`;
  }
  function inbox() {
    return `<div class="intake-head"><h2 tabindex="-1">Form activity</h2>${back('intakeLibrary','New form')}</div>
      <div class="hub-tools"><label>${icon('Search',18)}<input type="search" aria-label="Search entries" placeholder="Search entries" value="${e(query)}"></label>
      <select aria-label="Filter by form">${options([['','All forms'],...Object.entries(templates).map(([key,t])=>[key,t.title])],typeFilter)}</select></div>
      <div class="hub-segments"></div><div class="hub-results"></div>`;
  }
  function list() {
    const q=normalize(query).split(/\s+/);
    const records=scoped().filter(r=>{
      if(typeFilter&&typeFilter!==r.type)return false;
      const text=normalize([templates[r.type].title,r.code,r.projectName,job(r.projectId)?.name,owner(r)?.name,...Object.values(r.fields)].join(' '));
      return q.every(word=>text.includes(word));
    });
    const matches=key=>records.filter(r=>key==='all'||group(r)===key);
    $('.hub-segments').innerHTML=Object.entries(states).map(([key,label])=>btn('intakeFilter',
      label+'<span>'+matches(key).length+'</span>','','hub-segment',key,`aria-pressed="${key===filter}"`)).join('');
    const results=$('.hub-results');
    results.innerHTML=matches(filter).map(r=>{
      const f=r.fields;
      const subtitle=job(r.projectId)?.name||f.trade||f.location;
      const hint=[templates[r.type].title,subtitle].filter(Boolean).join(' · ');
      return btn('intakeRead',glyph(r.type)+`<span class="hub-label"><b>${e(entryTitle(r))}</b><small>${e(hint)}</small></span>
        <span class="intake-state">${stateBadge(r)}<small>${r.updated===iso()?'Today':date(r.updated)}</small></span>`+chevron,'','intake-row',r.id);
    }).join('')||empty(query||typeFilter?'No matches.':filter==='all'?'Start a form to see it here.':filter==='review'?'You’re all caught up.':'No entries in this list.',
      filter!=='all'||query||typeFilter?btn('intakeReset','Clear filters','','link'):'');
    results.scrollTop=scroll;
    results.onscroll=()=>scroll=results.scrollTop;
  }
  function render() {
    onView?.(context?.id,active?.id);
    const grid=$('.hub-grid');
    const draft=active?.status==='Draft',p=activeProject();
    grid.className='hub-grid intake'+(activity?' showing':'');
    const autofill=draft&&templates[active.type].person&&!context&&contacts.some(c=>c.kind===templates[active.type].person);
    const body=active?`<div class="intake-head">${glyph(active.type)}<h2 tabindex="-1">${templates[active.type].title}</h2>
      ${autofill?btn('intakeChoose','Autofill','UsersRound','link intake-autofill'):''}
      ${ib('intakeActivity','Back to activity','X')}</div>`+(draft?entryEditor(active,available(),contacts):responseDetail(active,p,owner(active))):inbox();
    grid.innerHTML=choices()+`<section class="card intake-desk" aria-label="Form activity">${body}</section>`;
    if(active?.websiteId&&document.body.hasAttribute('data-staging-portals'))
      $('.intake-head h2',grid.querySelector('.intake-desk')).insertAdjacentHTML('afterend','<a class="link" href="/admin/enquiries?request='+encodeURIComponent(active.websiteId)+'">Conversation</a>');
    if(draft)bindDraft();
    if(!active){
      $('.hub-tools input').oninput=ev=>{query=ev.target.value;scroll=0;list()};
      $('.hub-tools select').onchange=ev=>{typeFilter=ev.target.value;scroll=0;list()};
      list();
    }
  }

  function perform(action,id) {
    switch(action){
      case 'intakeNew':return add(id);
      case 'intakeChoose':return chooseProfile();
      case 'intakeFill':{
        const person=profile(id);
        Object.assign(active.fields,prefill(active.type,null,person),{consent:''});
        linkDraft(active,projects,contacts,id);
        track();autosave();dialog.close();
        return render();
      }
      case 'intakeReturn':return select(kind(),context);
      case 'intakeAll':start();return refresh();
      case 'intakeLibrary':activity=false;active=null;return render();
      case 'intakeActivity':active=null;activity=true;render();return focus();
      case 'intakeRead':active=entries.find(r=>r.id===id);activity=true;render();return focus();
      case 'intakeReset':reset();return render();
      case 'intakeFilter':filter=id;scroll=0;list();return $('.hub-segment[aria-pressed=true]')?.focus({preventScroll:true});
      case 'intakeReview':active=null;activity=true;reset();filter='review';return render();
      case 'intakeSave':track();active=null;activity=true;reset();filter='draft';refresh();return commit('Draft saved');
      case 'intakeDecide':decision=id;return show(decisionForm(active,id,activeProject(),contacts));
      case 'intakeJump':
        if(id==='person')return select(owner(active).kind,owner(active));
        if(id==='project')return select('project',activeProject());
        return open(activeProject(),id,id==='Schedule'?active.decision?.task:active.lineId);
    }
  }
  function submit(fields,warn) {
    const p=activeProject();
    let result;
    switch(decision){
      case 'discard':{
        if(active.status!=='Draft')return;
        const idx=entries.indexOf(active);
        if(idx>=0)entries.splice(idx,1);
        active=null;activity=false;reset();break;
      }
      case 'complete':active.completed=iso();break;
      case 'summary':case 'withdraw':result=setSiteSummary(active,p,fields.summary||'');break;
      case 'expense':result=recordExpense(active,p,fields);break;
      default:result=reviewEntry(active,decision,fields,projects,contacts);
    }
    if(result?.error)return warn(result.error);
    if(active)track();
    dialog.close();
    commit(({discard:'Draft discarded',decline:'Request declined',summary:'Added to client preview',withdraw:'Summary removed',
      complete:'Follow-up completed',expense:'Actual cost recorded'})[decision]||({enquiry:'Project created',vendor:'Vendor linked',purchase:'Added to sourcing',change:'Change applied'})[active.type]);
    refresh();
    if(result?.project&&active.type==='enquiry')return select('project',result.project);
    if(result?.person&&active.type==='vendor')return select('vendor',result.person);
    focus();
  }
  return {start,render,perform,submit,reviewCount:()=>scoped().filter(needsReview).length};
}
