import {home,teamNav} from './backend/site-nav.mjs';
import logo from '../dist/terranode-logo-reverse.svg';
import {$,btn,ib,e,icon,options,money,date,covers,sortTasks} from './ui.mjs';
import {invoiceView} from './invoices.mjs';
import {proposalView} from './quotes.mjs';
import {scheduleList} from './documents.mjs';
import {phases,iso,blankProject} from './model.mjs';
import {vendorPreview} from './vendor-admin.mjs';
import {intakeDesk} from './intake.mjs';
import {portfolioArchive} from './portfolio.mjs';
import {privateAdmin} from './access.mjs';
import {securityDesk} from './backend/activity.mjs';
import {driveControl,projectStorage,masterSheet,refreshDrive} from './backend/drive-controls.mjs';
import {photoAlbum,albumError} from './hub-data.mjs';
import {inScope,needsReview} from './intake-data.mjs';
import {editor,panel,newProjectForm,projectFields,profileForm,mountClientPicker} from './forms.mjs';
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
const phase=p=>p.archivedOn?marker('Completed','finished'):p.sourceQuote&&!p.quotes.length?marker('Prior quote','planning'):marker(p.phase,{'In progress':'running','Planning':'planning','On hold':'hold','Complete':'finished'}[p.phase]);
const projectImage=p=>document.body.hasAttribute('data-outreach')&&/^[a-z0-9-]+$/.test(p.portfolioPath||'')?
  "url('/admin/outreach/cover/"+p.portfolioPath+"')":'var(--hub-cover-'+Number(p.cover)+')';
const photo=p=>`<span class="hub-photo${p.portfolioPath?' story-cover':''}" style="background-image:${projectImage(p)}"></span>`;
const todayOrDate=day=>day===iso()?'Today':date(day);
const roleLabel=kind=>tabs[kind][0].slice(0,-1);
const shortSearch=matchMedia('(max-width:620px), (min-width:901px) and (max-width:1000px)');
function searchHint() {
  const search=$('#hub-search');
  if(search)search.placeholder=shortSearch.matches?search.getAttribute('aria-label'):search.title;
}
shortSearch.addEventListener('change',searchHint);

function shell(kind,projects,contacts,state,entries,review,security) {
  const first=kind==='project'&&!projects.length;
  const ownerAdmin=kind==='admin'&&document.body.hasAttribute('data-google-owner');
  const counts={project:projects.filter(p=>!p.archivedOn).length,client:clients(contacts).length,vendor:vendorContacts(contacts).length,form:entries.length};
  const title=tabs[kind]?.[0]||'Portal access';
  const filters=kind==='project'?phases:kind==='vendor'?[...new Set(vendorContacts(contacts).map(c=>c.trade).filter(Boolean))].sort():[];
  return `<div class="hub" style="${covers.map((url,i)=>`--hub-cover-${i}:url('${url}')`).join(';')}">
    <header class="hub-bar"><div>
      ${document.body.hasAttribute('data-backend')?home(e(logo))+teamNav(true):`<img src="${e(logo)}" alt="Terranode">`}<h1 tabindex="-1">Operating <em>Hub</em></h1>
      ${document.body.hasAttribute('data-backend')?(document.body.hasAttribute('data-production')?'':'<span class="hub-sample">Staging</span>'):document.body.dataset.start==='operating-hub'?'<span class="hub-sample">Sample data</span>':''}
      ${btn('saved','','','link','','id="saved"')}
      ${driveControl()}
      ${btn('about','TN','','hub-user','',document.body.hasAttribute('data-backend')?'aria-label="Account and sign out" title="Account and sign out"':'aria-label="About this preview" title="Administrator · Local preview"')}
    </div></header>
    <main class="${ownerAdmin?'admin-main':''}">
      <div class="hub-nav">
        <nav aria-label="Operating Hub">
          ${document.body.hasAttribute('data-outreach')?`<a class="hub-tab hub-business" href="/admin/outreach" title="Business Development and company dashboard">${icon('LayoutDashboard',18)}Dashboard</a>`:''}
          ${Object.entries(tabs).map(([key,[name,ico]])=>
          btn('hubTab',`${name}<span>${counts[key]}</span>`,ico,'hub-tab',key,`aria-pressed="${kind===key}"`)).join('')}
          ${btn('hubTab','<b>Private administration</b><b>Admin</b>','ShieldCheck','hub-tab hub-admin','admin',`aria-label="Private administration" aria-pressed="${kind==='admin'}"`)}</nav>
        ${ownerAdmin||first?'':kind==='admin'?primary('accessNew','Add contact'):kind==='form'?(review?btn('intakeReview',review+' to review','Clock3','btn intake-review'):''):primary('hubNew','New '+kind)}
      </div>
      ${ownerAdmin?`<div class="admin-tools">
        <div class="admin-switch" role="group" aria-label="Private administration sections">
          ${btn('adminSection','Portal access','UsersRound','','portal',`aria-pressed="${!security}"`)}
          ${btn('adminSection','Security &amp; activity','ShieldCheck','','security',`aria-pressed="${security}"`)}
        </div>
        ${security?`<div class="security-updated"><small></small>${btn('securityRefresh','<span>Refresh</span>','RotateCcw','btn','','aria-label="Refresh security and activity"')}</div>`:
          btn('accessNew','<span>Add contact</span>','Plus','btn primary','','aria-label="Add contact"')}
      </div>`:''}
      <div class="hub-grid${kind==='client'?' with-portfolio':kind==='vendor'?' with-portfolio with-vendor':''}">
        <section class="card hub-index" aria-label="${title}">
          <div class="hub-tools">
            <label>${icon('Search',19)}<input type="search" id="hub-search" value="${e(state.query)}"
              aria-label="Search ${title.toLowerCase()}" title="${kind==='project'?'Search projects, people or document numbers':kind==='vendor'?'Search vendors':'Search clients or projects'}"></label>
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

function firstProject(people) {
  const section=document.createElement('section');
  section.className='card first-project';
  section.innerHTML=`<div class="first-cover">
    <span class="eyebrow">Master Project Template</span>
    <h2>Start your first project</h2>
    <p>Build your estimate, plan the work and track payments in one place.</p>
  </div>
  <form aria-label="Create project">
    <h3>Project details</h3>
    ${document.body.hasAttribute('data-backend')&&!document.body.hasAttribute('data-production')?'<p class="first-note">Staging · Use fictional details for this project.</p>':''}
    <div class="fields">${projectFields({...blankProject(),code:nextCode([])},people)}</div>
    <p role="alert"></p>
    <button class="btn primary" type="submit">Create project${icon('ArrowRight')}</button>
    <p class="first-privacy">${icon('ShieldCheck',16)}Private until you grant access.</p>
  </form>`;
  return section;
}

function projectRow(row) {
  const {item:p,alerts,progress,next}=row;
  const alert=alerts[0];
  const hint=p.portfolioPath&&p.archivedOn?'':p.archivedOn?'Archived '+date(p.archivedOn,true):alert?alert.title:
    next?(next.status==='In progress'?'Task ends ':'Starts ')+todayOrDate(next.status==='In progress'?next.end:next.start):'';
  return photo(p)+`<span class="hub-label"><b>${e(p.name)}</b><small>${p.portfolioPath&&p.client.startsWith('Client to confirm · ')?e(p.site):e(p.client)+'<span> · '+e(p.site)+'</span>'}</small></span>`+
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
  const jobs=row.jobs.length;
  const status=alerts.length?marker('Follow up','hold'):jobs&&!live.length?marker('Past work'):!jobs?marker('Unassigned'):'';
  const hint=[c.trade||c.contact,jobs?jobs+' project'+(jobs===1?'':'s'):''].filter(Boolean).join(' · ');
  return avatar(c)+text(c.name,hint||c.email||'No contact details')+status;
}

function archiveRecords({item:p,done,due}) {
  const entry=(label,doc)=>rowLink('hub'+label,text(label+' · '+doc.ref,doc.status+' · '+money(doc.total,true)),doc.ref);
  return (p.tasks.length?rowLink('hubSchedule',text('Schedule',done+' of '+p.tasks.length+' tasks complete')):'')+
    p.quotes.map(q=>entry('Quote',q)).join('')+p.invoices.map(i=>entry('Invoice',i)).join('')+
    (due?`<p class="hub-muted">Client balance · ${money(due,true)}</p>`:'');
}

const formsLink=row=>link('hubForms','Forms'+(row.entries.length?' · '+row.entries.length:''),'','FileText');
function projectActions({item:p,alerts},last) {
  if(p.archivedOn)return '';
  const notices=alerts.length?`<div class="hub-alerts">${alerts.map((a,index)=>
    btn('hubAttention',`<span><b>${e(a.title)}</b>${a.detail?`<small>${e(a.detail)}</small>`:''}</span>${a.when?date(a.when,true):''}${arrow}`,
      'Clock3','hub-action',index)).join('')}</div>`:'';
  const next=last&&last!=='Overview'?[last,'Resume '+last.toLowerCase(),'History']:
    p.phase==='Complete'?null:!p.lines.length&&!p.quotes.length?['Estimate','Start estimate','Calculator']:
    !p.quotes.length?['Quotes','Review draft quote','FileText']:
    ['Estimate','Edit estimate','Calculator'];
  return notices+(next?btn('hubOpen',`<b>${next[1]}</b>${arrow}`,next[2],'hub-action hub-next',next[0]):'');
}

function projectDetail(row,contacts,last) {
  const {item:p,progress,done,quote,due,owing,vendors}=row;
  const client=contacts.find(c=>c.id===p.clientId);
  const notes=p.archivedOn?
    `<div class="hub-closed">${heading(p.portfolioPath?'Completed project':'Archived '+date(p.archivedOn,true),link('hubRestore','Reopen project','','RotateCcw'))}<p>${e(p.closeout||'Project archived.')}</p></div>`:'';
  const preview=(label,id='')=>ib('hubPortal',label,'Eye',id);
  const person=(c,label,control)=>`<div class="hub-person">
    ${btn('hubPerson',avatar(c)+text(c.name,label),'','hub-person-link',c.id)}${control}</div>`;
  const billing=(page,label,value)=>btn('hubOpen',`<span>${label}</span><b>${value}</b><span class="hub-edit-link">Open ${page.toLowerCase()}${icon('ArrowUpRight',14)}</span>`,'','hub-bill',page);
  const title=quote?quote.status==='Accepted'?'Accepted quote':quote.status+' quote':'Quotes';
  return `<div class="hub-hero" style="background-image:linear-gradient(95deg,#14271fee,#1c291c77),${projectImage(p)}">
      <div class="eyebrow">${e(p.code)}<span class="phase"><i></i>${e(p.archivedOn?'Completed':p.phase)}</span></div>
      <h2 tabindex="-1">${e(p.name)}</h2>
      <div>${icon('MapPin',15)}${e(p.site)}${p.lead?`<span>${icon('UserRound',15)}${e(p.lead)}</span>`:''}</div>
      ${p.archivedOn?'':btn('hubAccess','Access','ShieldCheck','glass hub-access',p.id,'aria-label="Manage access"')+ib('hubEdit','Edit project','Pencil','','ib glass')}
    </div>
    <div class="hub-inside">
      ${notes}
      ${p.sourceQuote?`<div class="hub-closed"><strong>${e(p.sourceQuote.scope)}</strong><p>Original proposal · ${e(p.sourceQuote.ref)}. Check the workbook before reissuing.</p></div>`:''}
      ${p.archivedOn?'':heading('Edit project',masterSheet(p))}
      ${projectActions(row,last)}
      ${!p.archivedOn?`<div class="hub-overview">
        ${btn('hubOpen',`<span>Edit schedule <small>${p.tasks.length?done+' of '+p.tasks.length+' tasks complete':'No tasks yet'}</small></span>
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
      ${projectStorage(p)}
      ${p.folder?`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/drive/folders/${encodeURIComponent(p.folder)}">${icon('FolderKanban',17)}Original files${icon('ArrowUpRight',14)}</a>`:''}
    </div>
    <div class="hub-bottom hub-record-actions">${formsLink(row)}
      ${!p.archivedOn?link('hubArchive','Archive','','History')+primary('hubOpen','Open project'+icon('ArrowUpRight',16),'','Overview'):''}</div>`;
}

// One controller survives trips into the template. Only the list and selection
// are replaced while typing, so the search box keeps its focus and caret.
export function operatingHub(projects,contacts,entries,{dialog,show,commit,autosave,open,preview,status,command,commandError,notify,startForms,startPortfolio,startAdmin,startSecurity,resume,navigate}) {
  const state={project:initial(),client:initial(),vendor:initial(),form:initial(),admin:initial()};
  const admin=privateAdmin(projects,contacts,{dialog,show,commit,avatar,photo,status,select,assign,command,commandError,refresh:render,create:c=>projectForm(null,c)});
  const security=document.body.hasAttribute('data-google-owner')?securityDesk({show,dialog,notify,commandError}):null;
  let showSecurity=!!(security&&startSecurity);
  const desk=intakeDesk(projects,contacts,entries,{dialog,show,commit,autosave,open,refresh:render,select,
    onView:(context,entry)=>navigate?.('#forms',{tab:'form',context,entry})});
  const portfolioTools={dialog,show,commit,open,refresh:render,avatar,formsLink,phase,photo};
  const portfolios={client:portfolioArchive(portfolioTools),vendor:portfolioArchive(portfolioTools,true)};
  let kind='project',current,rows,assignment,editing,mode,first;
  const session=location.protocol==='file:'?null:sessionStorage;
  const lastId=session?.getItem('tn-hub-selection');
  const last=[...projects,...contacts].find(item=>item.id===lastId);
  if(last&&(!last.kind||last.kind===startPortfolio)){
    kind=last.kind||'project';
    state[kind].id=last.id;
    if(last.archivedOn)state[kind].group='archive';
  }
  if(startForms)kind='form';
  const websiteEntry=new URLSearchParams(location.search).get('entry');
  const requestedEntry=entries.find(r=>r.id===websiteEntry);
  if(requestedEntry){kind='form';desk.start(null,requestedEntry)}
  if(startAdmin)kind='admin';
  if(startPortfolio){kind=startPortfolio;state[kind].expanded=true}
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
  function rememberSelection(passive=false){
    const {id,expanded,group}=selection();
    navigate?.(portfolios[kind]?'#'+kind+'-portfolio':'#operating-hub',{tab:kind,id,expanded,group},passive);
  }
  function restore(tab,saved){
    kind=tab==='security'?'admin':tab;
    showSecurity=!!security&&tab==='security';
    if(kind==='admin')admin.start('',projects.find(job=>job.id===saved?.context));
    else if(kind==='form')desk.start([...projects,...contacts].find(item=>item.id===saved?.context),
      entries.find(r=>r.id===(saved?.entry||new URLSearchParams(location.search).get('entry'))));
    else{
      const s=selection();
      if(saved){
        if(s.id!==saved.id)Object.assign(s,initial());
        Object.assign(s,{id:saved.id,expanded:saved.expanded,group:saved.group});
      }else s.expanded=!!portfolios[kind];
    }
  }
  function detail(focus=false) {
    const area=$('.hub-detail');
    const active=!!current;
    if(active)session?.setItem('tn-hub-selection',current.item.id);
    const name=tabs[kind][0];
    area.innerHTML=active?btn('hubBack',name,'ArrowLeft','link hub-back')+
      (kind==='project'?projectDetail(current,contacts,resume(current.item)):portfolios[kind].profile(current)):
      `<div class="empty">${icon(tabs[kind][1],32)}Select a ${kind} to see details.</div>`;
    if(active&&portfolios[kind])portfolios[kind].mount();
    area.scrollTop=0;
    $('.hub-grid').classList.toggle('show-detail',active&&selection().expanded);
    if(active&&focus&&narrow())$('h2',area).focus({preventScroll:true});
  }
  function display() {
    const s=selection();
    const groups=[['current',kind==='project'?'Current':'All'],['attention',kind==='project'?'Needs attention':'Follow up'],
      kind==='project'?['archive','Completed']:['free','Unassigned']];
    $('.hub-segments').innerHTML=groups.map(([key,label])=>btn('hubGroup',
      `${label}<span>${rows.filter(r=>filtered(r,key)).length}</span>`,'','hub-segment',key,`aria-pressed="${s.group===key}"`)).join('');
    const results=$('.hub-results');
    const shown=rows.filter(r=>filtered(r,s.group));
    current=shown.find(r=>r.item.id===s.id)||shown[0];
    s.id=current?.item.id||'';
    const total=shown.length;
    $('.hub-foot span').textContent=total+' '+(total===1?kind:tabs[kind][0].toLowerCase());
    $('.hub-foot button').hidden=!(s.query||s.filter||s.group!=='current');
    results.innerHTML=shown.map(row=>{
      const direct=kind==='project'&&!row.item.archivedOn;
      const select=btn('hubSelect',(kind==='project'?projectRow(row):personRow(row))+(direct?'':arrow),'','hub-row',
        row.item.id,`aria-current="${row===current}"`);
      if(!direct)return select;
      const launch=btn('hubLaunch','Open','ArrowUpRight','hub-launch',row.item.id,
        `aria-label="Open ${e(row.item.name)}"`);
      return `<div class="hub-project-row">${select}${launch}</div>`;
    }).join('')||
      `<div class="empty">${icon('Search',24)}${s.query||s.filter?'No matches found.':s.group==='attention'?'Nothing needs attention.':'No '+tabs[kind][0].toLowerCase()+' here yet.'}
        ${s.query||s.filter||s.group!=='current'?link('hubReset','Clear filters'):link('hubNew','New '+kind,'','Plus')}</div>`;
    results.scrollTop=s.top;
    results.onscroll=()=>s.top=results.scrollTop;
    detail();
    rememberSelection(true);
  }
  function render() {
    mode=assignment=null;
    document.body.classList.remove('client');
    const s=selection();
    $('#app').innerHTML=shell(kind,projects,contacts,s,entries,desk.reviewCount(),showSecurity);
    refreshDrive();
    const adminHash=showSecurity?'#security-activity':'#private-administration';
    if(kind==='admin')navigate?.(adminHash,{tab:showSecurity?'security':'admin',context:admin.context});
    if(kind==='admin'&&showSecurity){
      security.render();
      return status();
    }
    if(kind==='admin')return admin.render();
    if(kind==='form'){
      document.title='Forms · Operating Hub | Terranode';
      desk.render();
      return status();
    }
    document.title=(portfolios[kind]?roleLabel(kind)+' portfolio · ':'')+'Operating Hub | Terranode';
    if(kind==='project'&&!projects.length){
      const grid=$('.hub-grid');
      grid.classList.add('is-first');
      // Keep in-progress fields in this tab when visiting another Hub section.
      const people=clients(contacts);
      const key=JSON.stringify(people.map(c=>[c.id,c.name,c.contact]));
      if(first?.key!==key){
        const section=firstProject(people);
        const form=$('form',section);
        if(first){
          // A client can be added from another tab of the Hub mid-setup.
          for(const [name,value] of new FormData($('form',first.section))){
            const field=form.elements.namedItem(name);
            if(field&&(name!=='clientId'||people.some(c=>c.id===value)))field.value=value;
          }
        }
        mountClientPicker(section);
        form.onsubmit=event=>{
          event.preventDefault();
          const fields=Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,v.trim()]));
          const feedback=$('[role=alert]',form);
          saveJob(fields,null,message=>{feedback.textContent=message;feedback.scrollIntoView({block:'nearest'})});
        };
        first={key,section};
      }
      grid.replaceChildren(first.section);
      rememberSelection(true);
      return status();
    }
    if(projects.length)first=null;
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
    if(kind==='vendor'&&!s.id)s.id=rows.find(row=>row.jobs.length>1)?.item.id||rows.find(row=>row.jobs.length)?.item.id;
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
    rememberSelection();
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
      if(kind==='admin')return admin.assigned(label);
      finish(kind,kind==='vendor'?current.item:job,label);
    }},{id,lockVendor:kind==='admin'});
    assignment.perform(edit?'editVendor':'assignVendor',id);
  }
  function perform(action,id,linked=false) {
    if(assignment&&dialog.open)return assignment.perform(action,id);
    assignment=mode=null;
    const s=selection(),x=current?.item;
    const job=()=>projects.find(p=>p.id===id);
    if(kind==='admin'&&action==='adminSection'&&security){
      showSecurity=id==='security';
      render();
      return $('.admin-switch [aria-pressed=true]').focus({preventScroll:true});
    }
    if(kind==='admin'&&action!=='hubTab')return (showSecurity?security:admin).perform(action,id);
    if(portfolios[kind]&&action.startsWith('pf')){
      mode='portfolio';
      return portfolios[kind].perform(action,id);
    }
    switch(action){
      case 'hubAccess':
        dialog.close();
        showSecurity=false;
        kind='admin';
        admin.start(id,job());
        return render();
      case 'hubLaunch':{
        const row=kind==='project'&&rows.find(r=>r.item.id===id&&!r.item.archivedOn&&filtered(r,s.group));
        if(!row)return;
        s.id=id;
        s.expanded=false;
        rememberSelection(true);
        return open(row.item,'Overview');
      }
      case 'hubTab':
        // An explicit Projects click always brings back all current jobs.
        // History restoration goes through restore() and keeps the saved filter.
        if(id==='project'&&!linked)state.project={...initial(),id:state.project.id};
        if(id==='security'&&!security)return;
        if(id==='security'||id==='admin'){
          showSecurity=id==='security'||(!linked&&kind==='admin'&&showSecurity);
          id='admin';
        }
        if(id==='form')desk.start();
        if(id==='admin')admin.start();
        kind=id;selection().expanded=linked&&!!portfolios[id];return render();
      case 'hubForms':
        desk.start(x,entries.find(r=>r.id===id));
        kind='form';return render();
      case 'hubGroup':s.group=id;s.top=0;s.expanded=false;return display();
      case 'hubReset':state[kind]=initial();return render();
      case 'hubSelect':{
        current=rows.find(r=>r.item.id===id);
        s.id=id;s.expanded=true;rememberSelection();
        for(const el of document.querySelectorAll('.hub-row'))el.setAttribute('aria-current',el.dataset.id===id);
        return detail(true);
      }
      case 'hubBack':s.expanded=false;rememberSelection();detail();return $('.hub-row[aria-current=true]')?.focus({preventScroll:true});
      case 'hubJob':return select('project',job());
      case 'hubPerson':{
        const person=contacts.find(c=>c.id===id);
        return select(person.kind,person);
      }
      case 'hubAlbum':{
        if(kind!=='project'||!x||x.archivedOn||!document.body.hasAttribute('data-google-owner'))return;
        mode='album';
        return show(editor('Project photos',`<p class="full"><b>${e(x.code)} · ${e(x.name)}</b></p>
          <p class="full hint">Open or create this project’s album in the company account. Copy the album address from the browser. Keep sharing off.</p>
          <a class="full hub-folder" href="https://photos.google.com/albums" target="_blank" rel="noopener noreferrer">Open Google Photos ${icon('ArrowUpRight',14)}</a>
          <label class="full">Google Photos album<input type="url" name="album" value="${e(photoAlbum(x.photoAlbum))}" maxlength="260" placeholder="https://photos.google.com/album/…" ${x.photoAlbum?'':'required'}></label>
          <p class="full hint">Only the owner sees this link.${x.photoAlbum?' Clear the field and save to unlink the album. Photos stay in Google Photos.':''}</p>`,'Save album'));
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
        const {page,ref}=current.alerts[id];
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
          'This ends all portal access to this project. The archive keeps read-only records and balances. Reopening requires new grants.';
        const summary=archived?'':`<p class="full">${current.open.length} unfinished tasks · ${money(current.due,true)} due from client · ${money(current.owing,true)} owed to active vendors</p>
          <label class="full">Closeout summary (optional)<textarea name="summary" rows="3" maxlength="1200"></textarea></label>`;
        const title=archived?'Reopen project':'Archive project';
        return show(editor(title,`<strong class="full">${e(x.name)}</strong><p class="full hint">${notice}</p>${summary}`,title));
      }
      default:if(kind==='form')return desk.perform(action,id);
    }
  }
  function saveJob(fields,existing,warn) {
    const {item,error}=saveProject(projects,contacts,fields,existing);
    if(error)return warn(error);
    const label=existing?'Project updated':'Project created';
    item.activity.unshift({date:iso(),label});
    if(kind==='admin')return admin.assigned(label);
    return finish('project',item,label);
  }
  function submit(form,fields,warn) {
    if(mode==='album'){
      const p=current.item;
      const value=fields.album.trim();
      const error=albumError(projects,p,value);
      if(error)return warn(error);
      if(value)p.photoAlbum=photoAlbum(value);
      else delete p.photoAlbum;
      return finish('project',p,value?'Photo album linked':'Photo album unlinked');
    }
    if(mode==='portfolio')return portfolios[kind].submit(fields,warn);
    if(kind==='form')return desk.submit(fields,warn);
    if(assignment)return assignment.submit(form,fields,warn);
    if(kind==='admin'&&mode!=='project')return admin.submit(fields,warn);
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
    if(mode==='project')return saveJob(fields,editing,warn);
  }
  function remember(job){
    if(state.project.id!==job.id)state.project={...initial(),id:job.id};
    if(kind==='project')session?.setItem('tn-hub-selection',job.id);
  }
  return {render,perform,submit,remember,restore,projectForms(p){desk.start(p);kind='form'},projectAccess(p){showSecurity=false;admin.start(p.id,p);kind='admin'}};
}
