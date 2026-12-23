import logo from '../dist/terranode-logo-reverse.svg';
import {$,btn,ib,e,icon,options,money,date,covers,sortTasks} from './ui.mjs';
import {invoiceView} from './invoices.mjs';
import {proposalView} from './quotes.mjs';
import {scheduleList} from './documents.mjs';
import {phases,iso,blankProject} from './model.mjs';
import {vendorPreview} from './vendor-admin.mjs';
import {intakeDesk} from './intake.mjs';
import {clientArchive} from './portfolio.mjs';
import {inScope,needsReview} from './intake-data.mjs';
import {editor,panel,newProjectForm,profileForm,mountClientPicker} from './forms.mjs';
import {clients,vendorContacts,nextCode,saveContact,saveProject,projectSummary,contactSummary,archiveProject,hubMatches,reconcileContacts} from './hub-data.mjs';

const tabs={project:['Projects','FolderKanban'],client:['Clients','UsersRound'],vendor:['Vendors','Building2'],form:['Forms','FileText']};
const initial=()=>({query:'',group:'current',filter:'',id:'',top:0,expanded:false});
const avatar=c=>`<span class="hub-avatar">${e(c.name.split(/\s+/).filter(x=>x!=='&').slice(0,2).map(x=>x[0]).join('').toUpperCase())}</span>`;
const text=(title,hint)=>`<span class="hub-label"><b>${e(title)}</b>${hint?`<small>${e(hint)}</small>`:''}</span>`;
const arrow=icon('ChevronRight',16);
const link=(action,label,id='',ico='')=>btn(action,label,ico,'link',id);
const primary=(action,label,ico='Plus',id='')=>btn(action,label,ico,'btn primary',id);
const rowLink=(action,body,id='',attr='')=>btn(action,body+arrow,'','hub-jump',id,attr);
const heading=(label,action='')=>`<div class="hub-sub"><h3>${e(label)}</h3>${action}</div>`;
const marker=(label,cls='')=>`<span class="hub-badge ${cls}">${e(label)}</span>`;
const phase=p=>p.archivedOn?marker('Archived'):marker(p.phase,{'In progress':'running','Planning':'planning','On hold':'hold','Complete':'finished'}[p.phase]);
const photo=p=>`<span class="hub-photo" style="background-image:var(--hub-cover-${Number(p.cover)})"></span>`;
const todayOrDate=day=>day===iso()?'Today':date(day);
const roleLabel=kind=>tabs[kind][0].slice(0,-1);
const shortSearch=matchMedia('(max-width:620px), (min-width:901px) and (max-width:1000px)');
function searchHint() {
  const search=$('#hub-search');
  if(search)search.placeholder=shortSearch.matches?search.getAttribute('aria-label'):search.title;
}
shortSearch.addEventListener('change',searchHint);

function shell(kind,projects,contacts,state,entries,review) {
  const counts={project:projects.filter(p=>!p.archivedOn).length,client:clients(contacts).length,vendor:vendorContacts(contacts).length,form:entries.length};
  const title=tabs[kind][0];
  const filters=kind==='project'?phases:kind==='vendor'?[...new Set(vendorContacts(contacts).map(c=>c.trade).filter(Boolean))].sort():[];
  return `<div class="hub" style="${covers.map((url,i)=>`--hub-cover-${i}:url('${url}')`).join(';')}">
    <header class="hub-bar"><div>
      <img src="${e(logo)}" alt="Terranode"><h1 tabindex="-1">Operating Hub</h1>
      ${document.body.dataset.start==='operating-hub'?'<span class="hub-sample">Sample data</span>':''}
      ${btn('saved','','','link','','id="saved"')}
      ${btn('about','TN','','hub-user','','aria-label="About this preview" title="Administrator · Local preview"')}
    </div></header>
    <main>
      <div class="hub-nav">
        <nav aria-label="Operating Hub">${Object.entries(tabs).map(([key,[name,ico]])=>
          btn('hubTab',`${name}<span>${counts[key]}</span>`,ico,'hub-tab',key,`aria-pressed="${kind===key}"`)).join('')}</nav>
        ${kind==='form'?(review?btn('intakeReview',review+' to review','Clock3','btn intake-review'):''):primary('hubNew','New '+kind)}
      </div>
      <div class="hub-grid${kind==='client'?' with-portfolio':''}">
        <section class="card hub-index" aria-label="${title}">
          <div class="hub-tools">
            <label>${icon('Search',19)}<input type="search" id="hub-search" value="${e(state.query)}"
              aria-label="Search ${title.toLowerCase()}" title="${kind==='project'?'Search projects, clients or vendors':kind==='vendor'?'Search vendors, trades or projects':'Search clients or projects'}"></label>
            ${filters.length?`<select id="hub-filter" aria-label="${kind==='project'?'Filter by phase':'Filter by trade'}">
              ${options([['',kind==='project'?'All phases':'All trades'],...filters],state.filter)}</select>`:''}
          </div>
          <div class="hub-segments"></div>
          <div class="hub-results"></div>
          <div class="hub-foot"><span role="status"></span>${link('hubReset','Clear filters')}</div>
        </section>
        <section class="card hub-detail" aria-label="Selected ${kind}"></section>
      </div>
    </main>
  </div>`;
}

function projectRow(row) {
  const {item:p,alerts,progress,next}=row;
  const alert=alerts[0];
  const hint=p.archivedOn?'Archived '+date(p.archivedOn,true):alert?alert.title:
    next?(next.status==='In progress'?'Task ends ':'Starts ')+todayOrDate(next.status==='In progress'?next.end:next.start):'';
  return photo(p)+`<span class="hub-label"><b>${e(p.name)}</b><small>${e(p.client)}<span> · ${e(p.site)}</span></small></span>`+
    `<span class="hub-phase">${phase(p)}${hint?`<small class="${alert&&!p.archivedOn?'hub-alert':''}">${e(hint)}</small>`:''}</span>
      <span class="hub-progress">${progress==null?'—':progress+'%'}${progress!=null?`<i><i style="width:${progress}%"></i></i>`:''}</span>`;
}

function personRow(row) {
  const {item:c,alerts,live}=row;
  if(c.kind==='client'){
    const past=row.jobs.length-live.length;
    const summary=[live.length?live.length+' current':'',past?past+' archived':''].filter(Boolean).join(' · ');
    return avatar(c)+text(c.name,summary||c.contact||c.email||'No projects')+
      (alerts.length?marker('Follow up','hold'):'');
  }
  const status=alerts.length?marker('Follow up','hold'):live.length?marker(live.length+' project'+(live.length===1?'':'s'),'running'):marker('Unassigned');
  return avatar(c)+text(c.name,c.trade||c.contact||c.email||'No contact details')+
    `<span class="hub-phase">${status}${c.followUp?`<small>${todayOrDate(c.followUp)}</small>`:''}</span>`;
}

function archiveRecords({item:p,done,due}) {
  const entry=(label,doc)=>rowLink('hub'+label,text(label+' · '+doc.ref,doc.status+' · '+money(doc.total,true)),doc.ref);
  return (p.tasks.length?rowLink('hubSchedule',text('Schedule',done+' of '+p.tasks.length+' tasks complete')):'')+
    p.quotes.map(q=>entry('Quote',q)).join('')+p.invoices.map(i=>entry('Invoice',i)).join('')+
    (due?`<p class="hub-muted">Client balance · ${money(due,true)}</p>`:'');
}

const formsLink=row=>link('hubForms','Forms'+(row.entries.length?' · '+row.entries.length:''),'','FileText');
function projectDetail(row,contacts) {
  const {item:p,progress,done,quote,due,owing,vendors,alerts}=row;
  const client=contacts.find(c=>c.id===p.clientId);
  const attention=alerts[0];
  const notes=p.archivedOn?
    `<div class="hub-closed">${heading('Archived '+date(p.archivedOn,true),link('hubRestore','Reopen project','','RotateCcw'))}<p>${e(p.closeout||'Project archived.')}</p></div>`:'';
  const preview=(label,id='')=>ib('hubPortal',label,'Eye',id);
  const person=(c,label,control)=>`<div class="hub-person">
    ${btn('hubPerson',avatar(c)+text(c.name,label),'','hub-person-link',c.id)}${control}</div>`;
  const billing=(page,label,value)=>btn('hubOpen',`<span>${label}${icon('ArrowUpRight',14)}</span><b>${value}</b>`,'','hub-bill',page);
  const title=quote?quote.status==='Accepted'?'Accepted quote':quote.status+' quote':'Quotes';
  return `<div class="hub-hero" style="background-image:linear-gradient(95deg,#14271fee,#1c291c77),var(--hub-cover-${Number(p.cover)})">
      <div class="eyebrow">${e(p.code)}<span class="phase"><i></i>${e(p.archivedOn?'Archived':p.phase)}</span></div>
      <h2 tabindex="-1">${e(p.name)}</h2>
      <div>${icon('MapPin',15)}${e(p.site)}${p.lead?`<span>${icon('UserRound',15)}${e(p.lead)}</span>`:''}</div>
      ${p.archivedOn?'':ib('hubEdit','Edit project','Pencil','','ib glass')}
    </div>
    <div class="hub-inside">
      ${notes}
      ${!p.archivedOn&&attention?btn('hubAttention',`<b>${e(attention.title)}</b>${attention.when?date(attention.when,true):''}${arrow}`,'Clock3','hub-action'):''}
      ${!p.archivedOn?`<div class="hub-overview">
        ${btn('hubOpen',`<span>Schedule <small>${p.tasks.length?done+' of '+p.tasks.length+' tasks complete':'No tasks yet'}</small></span>
         ${progress!=null?`<b>${progress}%</b>`:''}${arrow}`,'CalendarDays','hub-schedule','Schedule')}
        ${progress!=null?`<div class="hub-meter"><i style="width:${progress}%"></i></div>`:''}
        <div class="hub-billing">${billing('Quotes',title,quote?money(quote.total,true):'No quotes')+billing('Invoices','Client balance',money(due,true))}</div>
      </div>`:archiveRecords(row)}
      ${heading('Client',!p.archivedOn?link('hubPortal','Client view'+icon('ArrowUpRight',15)):'')}
      ${person(client,client.contact||client.email||'Client profile',ib('hubPerson','Open client profile','ChevronRight',client.id))}
      ${heading('Vendors · '+vendors.length,!p.archivedOn?link('hubAssign','Assign vendor','','Plus'):'')}
      ${vendors.map(v=>{
        const c=contacts.find(x=>x.id===v.id);
        return person(c,c.trade||v.scope.split('\n')[0],p.archivedOn?'':ib('hubAssignment','Edit assignment for '+c.name,'Pencil',v.id)+preview('Preview '+c.name,v.id));
      }).join('')||'<p class="hub-muted">No vendors assigned.</p>'}
      ${owing?`<p class="hub-muted">Owed to vendors · ${money(owing,true)}</p>`:''}
      ${p.folder?`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/drive/folders/${encodeURIComponent(p.folder)}">${icon('FolderKanban',17)}Drive folder${icon('ArrowUpRight',14)}</a>`:''}
    </div>
    <div class="hub-bottom hub-record-actions">${formsLink(row)}
      ${!p.archivedOn?link('hubArchive','Archive','','History')+primary('hubOpen','Open project'+icon('ArrowUpRight',16),'','Overview'):''}</div>`;
}

function vendorDetail(row) {
  const {item:c,jobs,live}=row;
  const item=p=>`<div class="hub-person">
    ${btn('hubJob',photo(p)+text(p.name,p.site)+phase(p),'','hub-person-link',p.id)}
    ${p.archivedOn?'':ib('hubManage','Edit assignment on '+p.name,'Pencil',p.id)+
      ib('hubPersonPreview','Preview '+p.name,'Eye',p.id)}</div>`;
  const past=jobs.filter(p=>p.archivedOn);
  return `<div class="hub-profile">${avatar(c)}
      <div><small>${e(c.trade||roleLabel(c.kind))}</small><h2 tabindex="-1">${e(c.name)}</h2>
        ${c.contact?`<span>${e(c.contact)}</span>`:''}</div>${ib('hubEdit','Edit '+c.kind,'Pencil')}</div>
    <div class="hub-inside">
      <div class="hub-contact">
        ${c.email?`<div><small>Email</small><a href="mailto:${e(c.email)}">${e(c.email)}</a></div>`:''}
        ${c.phone?`<div><small>Phone</small><a href="tel:${e(c.phone.replace(/[^+0-9]/g,''))}">${e(c.phone)}</a></div>`:''}
        ${!c.phone&&!c.email?link('hubEdit','Add contact details','','Plus'):''}
      </div>
      ${c.region?`<p class="hub-muted">${e(c.region)}</p>`:''}
      ${c.next?btn('hubEdit',text(c.next,c.followUp?'Follow up '+date(c.followUp,true):'Next action')+arrow,'Clock3','hub-action'):''}
      ${row.followUps.map(r=>btn('hubForms',text(r.fields.next,r.fields.due?'Follow up '+date(r.fields.due,true):'Contact log')+arrow,'Clock3','hub-action',r.id)).join('')}
      ${heading('Projects · '+live.length)}
      ${live.map(item).join('')||'<p class="hub-muted">No current projects.</p>'}
      ${past.length?heading('Archive · '+past.length)+past.map(item).join(''):''}
      ${c.notes?heading('Internal notes')+`<p class="hub-notes">${e(c.notes)}</p>`:''}
    </div><div class="hub-bottom">${formsLink(row)}
      ${primary('hubChooseJob','Assign project')}</div>`;
}


// One controller survives trips into the template. Only the list and selection
// are replaced while typing, so the search box keeps its focus and caret.
export function operatingHub(projects,contacts,entries,{dialog,show,commit,autosave,open,preview,status,startForms,startPortfolio}) {
  const state={project:initial(),client:initial(),vendor:initial(),form:initial()};
  const desk=intakeDesk(projects,contacts,entries,{dialog,show,commit,autosave,open,refresh:render,select});
  const archive=clientArchive({dialog,show,commit,open,refresh:render,avatar,formsLink,phase,photo});
  let kind='project',current,rows,assignment,editing,mode;
  const session=location.protocol==='file:'?null:sessionStorage;
  const lastId=session?.getItem('tn-hub-selection');
  const last=[...projects,...contacts].find(item=>item.id===lastId);
  if(last){
    kind=last.kind||'project';
    state[kind].id=last.id;
    if(last.archivedOn)state[kind].group='archive';
  }
  if(startForms)kind='form';
  if(startPortfolio){kind='client';state.client.expanded=true}
  const narrow=()=>matchMedia('(max-width:900px)').matches;
  const selection=()=>state[kind];
  const filtered=(row,group)=>{
    const {item:x}=row;
    if(kind==='project'&&!!x.archivedOn!==(group==='archive'))return false;
    if(group==='attention'&&!row.alerts.length)return false;
    if(group==='free'&&row.live.length)return false;
    const {query,filter}=selection();
    return (!filter||(kind==='project'?x.phase:x.trade)===filter)&&hubMatches(row,query);
  };
  function detail(focus=false) {
    const area=$('.hub-detail');
    const active=!!current;
    if(active)session?.setItem('tn-hub-selection',current.item.id);
    const name=tabs[kind][0];
    area.innerHTML=active?btn('hubBack',name,'ArrowLeft','link hub-back')+
      (kind==='project'?projectDetail(current,contacts):kind==='client'?archive.profile(current):vendorDetail(current)):
      `<div class="empty">${icon(tabs[kind][1],32)}Select a ${kind} to see details.</div>`;
    if(active&&kind==='client')archive.mount();
    area.scrollTop=0;
    $('.hub-grid').classList.toggle('show-detail',active&&selection().expanded);
    if(active&&focus&&narrow())$('h2',area).focus({preventScroll:true});
  }
  function display() {
    const s=selection();
    const groups=[['current',kind==='project'?'Current':'All'],['attention',kind==='project'?'Needs attention':'Follow up'],
      kind==='project'?['archive','Archive']:['free','Unassigned']];
    $('.hub-segments').innerHTML=groups.map(([key,label])=>btn('hubGroup',
      `${label}<span>${rows.filter(r=>filtered(r,key)).length}</span>`,'','hub-segment',key,`aria-pressed="${s.group===key}"`)).join('');
    const results=$('.hub-results');
    const shown=rows.filter(r=>filtered(r,s.group));
    current=shown.find(r=>r.item.id===s.id)||shown[0];
    s.id=current?.item.id||'';
    const total=shown.length;
    $('.hub-foot span').textContent=total+' '+(total===1?kind:tabs[kind][0].toLowerCase());
    $('.hub-foot button').hidden=!(s.query||s.filter||s.group!=='current');
    results.innerHTML=shown.map(row=>btn('hubSelect',
      (kind==='project'?projectRow(row):personRow(row))+arrow,'','hub-row',row.item.id,
      `aria-current="${row===current}"`)).join('')||
      `<div class="empty">${icon('Search',24)}${s.query||s.filter?'No matches found.':s.group==='attention'?'Nothing needs attention.':'No '+tabs[kind][0].toLowerCase()+' here yet.'}
        ${s.query||s.filter||s.group!=='current'?link('hubReset','Clear filters'):link('hubNew','New '+kind,'','Plus')}</div>`;
    results.scrollTop=s.top;
    results.onscroll=()=>s.top=results.scrollTop;
    detail();
  }
  function render() {
    mode=assignment=null;
    const s=selection();
    $('#app').innerHTML=shell(kind,projects,contacts,s,entries,desk.reviewCount());
    if(session)history.replaceState(history.state,'',kind==='form'?'#forms':kind==='client'?'#client-portfolio':'#operating-hub');
    if(kind==='form'){
      document.title='Forms · Operating Hub | Terranode';
      desk.render();
      return status();
    }
    document.title=(kind==='client'?'Client portfolio · ':'')+'Operating Hub | Terranode';
    const list=kind==='project'?projects:kind==='client'?clients(contacts):vendorContacts(contacts);
    if(kind!=='project')list.sort((a,b)=>a.name.localeCompare(b.name));
    rows=list.map(item=>{
      const row=kind==='project'?projectSummary(item):contactSummary(projects,item);
      row.entries=entries.filter(r=>inScope(r,item));
      row.followUps=row.entries.filter(r=>r.type==='contact'&&r.status==='Logged'&&r.fields.next&&!r.completed);
      if(kind==='project'){
        const request=row.entries.find(needsReview);
        if(request)row.alerts.push({title:'Review form',page:'Forms',ref:request.id});
      }else if(row.followUps.some(r=>r.fields.due&&r.fields.due<=iso()))row.alerts.push({title:'Follow up'});
      return row;
    });
    if(kind==='client'&&!s.id)s.id=rows.find(row=>row.live.length&&row.live.length<row.jobs.length)?.item.id||rows.find(row=>row.jobs.length)?.item.id;
    searchHint();
    const search=$('#hub-search'),filter=$('#hub-filter');
    s.filter=filter?.value||'';
    search.oninput=()=>{s.query=search.value;s.expanded=false;s.top=0;display()};
    if(filter)filter.onchange=()=>{s.filter=filter.value;s.expanded=false;s.top=0;display()};
    display();
    status();
  }
  function select(tab,item) {
    kind=tab;
    state[tab]={...initial(),group:item.archivedOn?'archive':'current',id:item.id,expanded:true};
    render();
    $('.hub-row[aria-current=true]')?.scrollIntoView({block:'nearest'});
    if(narrow())$('.hub-detail h2')?.focus({preventScroll:true});
  }
  function finish(tab,item,message) {
    dialog.close();
    select(tab,item);
    commit(message);
  }
  function projectForm(p,person) {
    mode='project';
    editing=p;
    show(newProjectForm(p||{...blankProject(),code:nextCode(projects),clientId:person?.id},clients(contacts),!!p));
    mountClientPicker(dialog);
  }
  function assign(p,id,edit=false) {
    if(!p||p.archivedOn)return;
    assignment=vendorPreview(projects,p,{dialog,show,contacts,commit(job,label){
      job.activity.unshift({date:iso(),label});
      reconcileContacts([job],contacts);
      finish(kind,kind==='vendor'?current.item:job,label);
    }},{id});
    assignment.perform(edit?'editVendor':'assignVendor',id);
  }
  function perform(action,id,linked=false) {
    if(assignment&&dialog.open)return assignment.perform(action,id);
    assignment=mode=null;
    const s=selection(),x=current?.item;
    const job=()=>projects.find(p=>p.id===id);
    if(kind==='client'&&action.startsWith('pf')){
      mode='portfolio';
      return archive.perform(action,id);
    }
    switch(action){
      case 'hubTab':
        if(id==='form')desk.start();
        kind=id;selection().expanded=linked&&id==='client';return render();
      case 'hubForms':
        desk.start(x,entries.find(r=>r.id===id));
        kind='form';return render();
      case 'hubGroup':s.group=id;s.top=0;s.expanded=false;return display();
      case 'hubReset':state[kind]=initial();return render();
      case 'hubSelect':{
        current=rows.find(r=>r.item.id===id);
        s.id=id;s.expanded=true;
        for(const el of document.querySelectorAll('.hub-row'))el.setAttribute('aria-current',el.dataset.id===id);
        return detail(true);
      }
      case 'hubBack':s.expanded=false;detail();return $('.hub-row[aria-current=true]')?.focus({preventScroll:true});
      case 'hubJob':return select('project',job());
      case 'hubPerson':{
        const person=contacts.find(c=>c.id===id);
        return select(person.kind,person);
      }
      case 'hubEdit':case 'hubNew':
        editing=action==='hubEdit'?x:null;
        if(kind==='project')return projectForm(editing);
        mode='contact';
        return show(profileForm(kind,editing||{}));
      case 'hubCreateFor':return projectForm(null,x);
      case 'hubOpen':return open(x,id,id==='Quotes'?current.quote?.ref:id==='Invoices'?current.invoices[0]?.ref:'');
      case 'hubSchedule':case 'hubQuote':case 'hubInvoice':{
        if(!x.archivedOn)return;
        const body=action==='hubSchedule'?scheduleList({tasks:sortTasks(x)}):
          action==='hubQuote'?proposalView(x.quotes.find(q=>q.ref===id)):invoiceView(x.invoices.find(i=>i.ref===id));
        return show(panel(action.slice(3)+' · Archive',body,btn('close','Done'),true));
      }
      case 'hubPortal':return preview(x,id);
      case 'hubPersonPreview':return preview(job(),kind==='vendor'?x.id:'');
      case 'hubAttention':{
        const {page,ref}=current.alerts[0];
        if(page==='Forms')return perform('hubForms',ref);
        return page==='Vendor'?preview(x,ref):open(x,page,ref);
      }
      case 'hubAssign':return assign(x);
      case 'hubAssignment':return assign(x,id,true);
      case 'hubManage':return assign(job(),x.id,true);
      case 'hubChooseJob':{
        const available=projects.filter(p=>!p.archivedOn&&!current.live.includes(p));
        const items=available.map(p=>rowLink('hubAssignJob',text(p.name,p.site),p.id)).join('');
        return show(panel('Assign project',`<h3>${e(x.name)}</h3><div class="hub-pick">${items||'<p>No other current projects are available.</p>'}</div>`,btn('close','Cancel')));
      }
      case 'hubAssignJob':return assign(job(),x.id);
      case 'hubArchive':case 'hubRestore':{
        const archived=!!x.archivedOn;
        mode='archive';
        const notice=archived?'Reopening returns the project and its vendor assignments to the current lists.':
          'The project will be read-only in the archive and hidden from active vendor previews. Balances stay on file.';
        const summary=archived?'':`<p class="full">${current.open.length} unfinished tasks · ${money(current.due,true)} due from client · ${money(current.owing,true)} owed to active vendors</p>
          <label class="full">Closeout summary (optional)<textarea name="summary" rows="3" maxlength="1200"></textarea></label>`;
        const title=archived?'Reopen project':'Archive project';
        return show(editor(title,`<strong class="full">${e(x.name)}</strong><p class="full hint">${notice}</p>${summary}`,title));
      }
      default:if(kind==='form')return desk.perform(action,id);
    }
  }
  function submit(form,fields,warn) {
    if(mode==='portfolio')return archive.submit(fields,warn);
    if(kind==='form')return desk.submit(fields,warn);
    if(assignment)return assignment.submit(form,fields,warn);
    if(mode==='archive'){
      const p=current.item;
      archiveProject(p,contacts,fields.summary||'');
      return finish('project',p,p.archivedOn?'Project archived':'Project reopened');
    }
    if(mode==='contact'){
      const {person,error}=saveContact(projects,contacts,kind,editing?.id,fields);
      if(error)return warn(error);
      return finish(kind,person,roleLabel(kind)+(editing?' updated':' added'));
    }
    if(mode==='project'){
      const {item,error}=saveProject(projects,contacts,fields,editing);
      if(error)return warn(error);
      const label=editing?'Project updated':'Project created';
      item.activity.unshift({date:iso(),label});
      return finish('project',item,label);
    }
  }
  return {render,perform,submit,projectForms(p){desk.start(p);kind='form'}};
}
