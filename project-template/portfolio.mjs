import {$,btn,e,ib,icon,date,money,options,sortTasks} from './ui.mjs';
import {iso,uid} from './model.mjs';
import {paidAmount} from './billing.mjs';
import {editor,panel} from './forms.mjs';
import {proposalView} from './quotes.mjs';
import {invoiceView,paymentHistory} from './invoices.mjs';
import {scheduleList} from './documents.mjs';
import {responseDetail} from './intake-review.mjs';
import {templates} from './intake-data.mjs';
import {portfolioData,matchesRecord,addRecord,linkTypes} from './portfolio-data.mjs';

const tabs={overview:'Overview',jobs:'Projects',documents:'Documents',history:'History'};
const initial=()=>({tab:'overview',query:'',type:'',year:'',project:''});
const link=(action,label,ico='',id='')=>btn(action,label,ico,'link',id);
const arrow=icon('ChevronRight',16);
const done=btn('close','Done');
const cash=n=>money(n,true);
const join=(...parts)=>parts.filter(Boolean).join(' · ');
const day=value=>value===iso()?'Today':date(value,true);
const label=(title,hint)=>`<span class="hub-label"><b>${e(title)}</b><small>${e(hint)}</small></span>`;
const circle=(ico,tone='')=>`<span class="pf-icon ${tone}">${icon(ico,17)}</span>`;
const address=p=>join(p.code,p.site);
const external=(url,title)=>`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="${e(url)}">${icon('FolderKanban',16)}${e(title)}${icon('ArrowUpRight',14)}</a>`;
const noRows=message=>`<p class="pf-empty">${e(message)}</p>`;
const heading=(title,action='')=>`<div class="hub-sub"><h3>${e(title)}</h3>${action}</div>`;
const more=tab=>btn('pfTab','View all'+arrow,'','link',tab,`aria-label="View all ${tabs[tab].toLowerCase()}"`);

function projectCard({p,progress}) {
  const state=p.archivedOn?'Archived · '+p.archivedOn.slice(0,4):join(p.phase,progress.count?progress.percent+'%':'');
  const cover=`style="background-image:linear-gradient(0deg,#101f19f7 0%,#14251dc2 34%,#162c2214 98%),var(--hub-cover-${Number(p.cover)})"`;
  return btn('pfProject',`<span class="pf-state ${p.archivedOn?'past':''}">${e(state)}</span>
    <span class="pf-go">${arrow}</span>${label(p.name,address(p))}`,'','pf-cover',p.id,cover);
}

const names={Invoice:'ReceiptText',Quote:'FileCheck2',Payment:'Banknote',Decision:'CircleCheck',Note:'Pencil',
  'Site log':'CalendarDays','Client contact log':'UsersRound',Project:'FolderKanban',Change:'Layers3',Closeout:'FileCheck2'};
function documentRow(doc,compact) {
  const {p,record,type,title,status,due}=doc;
  const ico=circle(names[type]||'FileText',type==='Invoice'?'sand':'');
  const amount=record.total==null?'':cash(due||record.total);
  const tag=due?'Due':status||type;
  const info=compact?join(type,day(doc.date)):join(record.ref,day(doc.date));
  return btn('pfDoc',ico+label(title,info)+
    (compact?'':`<span class="pf-location">${e(p?.name||'Client file')}</span>`)+
    `<span class="pf-end ${due?'due':''}">${amount?`<b>${amount}</b>`:''}<small>${e(tag)}</small></span>`+
    (compact?'':arrow),'','pf-row',doc.index);
}

function historyRow(item,compact) {
  const {p,type,title,detail,amount}=item;
  const hint=compact?type:join(type,p?.name||'Client file',detail);
  const when=compact&&item.date.startsWith(iso().slice(0,4))?date(item.date):day(item.date);
  return btn('pfEvent',circle(names[type]||'History','pf-time')+label(title,hint)+
    `<span class="pf-end">${amount?`<b>${cash(amount)}</b>`:''}<small>${when}</small></span>`+
    (compact?'':arrow),'','pf-row pf-event',item.index);
}

function recordFields(client,jobs,state,kind) {
  const note=kind==='note';
  const scope=[['','Client only'],...jobs.filter(({p})=>!p.archivedOn).map(({p})=>[p.id,p.name+' · '+p.code])];
  const body=note?`<label class="full">Internal note<textarea name="text" maxlength="2000" rows="5" required></textarea></label>`:
    `<label class="full">Document name<input name="title" maxlength="120" required></label>
      <label class="full">Google Drive file link<input name="url" type="url" maxlength="1500" placeholder="https://drive.google.com/file/d/…" required></label>
      <label class="full">Document type<select name="type">${options(linkTypes)}</select></label>`;
  const title=note?'Add note':'Link document';
  return editor(title,`<strong class="full">${e(client.name)}</strong>${body}
    <label>File under<select name="projectId">${options(scope,state.project)}</select></label>
    <label>Date<input type="date" name="date" value="${iso()}" max="${iso()}" required></label>
    <p class="full hint">Only visible in the Operating Hub.${note?'':' Drive sharing settings stay the same.'}</p>`,title);
}

function contactsPanel(c) {
  const card=({name,email,role,phone,id})=>`<div class="pf-contact"><div><b>${e(name)}</b><small>${e(role)}</small>
      ${email?`<a href="mailto:${e(email)}">${e(email)}</a>`:''}
      ${phone?`<a href="tel:${e(phone.replace(/[^+0-9]/g,''))}">${e(phone)}</a>`:''}</div>
    ${ib(id?'pfPerson':'hubEdit','Edit '+name,'Pencil',id)}</div>`;
  return panel('Client contacts',card({name:c.contact||c.name,email:c.email,phone:c.phone,role:'Primary contact'})+
    (c.people||[]).map(card).join(''),link('pfPerson','Add contact','Plus')+done);
}

function contactFields(person={}) {
  const field=(label,key,attrs='')=>`<label>${label}<input name="${key}" value="${e(person[key])}" ${attrs}></label>`;
  return editor(person.id?'Edit contact':'Add contact',field('Name','name','maxlength="80" required')+
    field('Role','role','maxlength="80"')+field('Email','email','type="email" maxlength="160"')+
    field('Phone','phone','type="tel" maxlength="35"')+
    '<p class="full hint">Saving a contact does not grant portal access.</p>','Save contact');
}

export function clientArchive({dialog,show,commit,open,refresh,avatar,formsLink,phase,photo}) {
  let client,row,data,state,editing;
  const scoped=()=>data.jobs.find(({p})=>p.id===state.project);
  const records=tab=>data[tab].filter(entry=>!state.project||entry.p?.id===state.project);
  function profile(selected) {
    row=selected;
    if(row.item.id!==client?.id)state=initial();
    client=row.item;
    data=portfolioData(client,row.jobs,row.entries);
    for(const list of [data.documents,data.history])list.forEach((entry,index)=>entry.index=index);
    if(state.project&&!scoped())state=initial();
    const contacts=(client.contact||client.email||'Contacts')+(client.people?.length?' +'+client.people.length:'');
    return `<div class="hub-profile pf-name">${avatar(client)}
        <div><small class="pf-kicker">Client portfolio</small><h2 tabindex="-1">${e(client.name)}</h2>
        ${link('pfContacts',`<span>${e(contacts)}</span>${icon('ChevronDown',14)}`,'UsersRound')}</div>
        ${btn('pfDue','','','pf-balance')}
        ${ib('hubEdit','Edit client','Pencil')}
      </div>
      <nav class="pf-tabs" aria-label="Client portfolio"></nav>
      <div class="hub-inside pf-body"></div>
      <div class="hub-bottom pf-foot">${formsLink(row)}${link('pfNote','Add note','Pencil')}
        ${btn('hubCreateFor','New project','Plus','btn primary')}</div>`;
  }

  function byProject(job) {
    const {p,progress}=job;
    const folder=/^[\w-]{10,150}$/.test(p.folder)?external('https://drive.google.com/drive/folders/'+p.folder,'Drive folder'):'';
    return `<div class="pf-job">
      <div class="hub-sub">${link('pfClear','All projects','ArrowLeft')}${phase(p)}</div>
      <div class="pf-job-name">${photo(p)}${label(p.name,address(p))}
        ${p.archivedOn?btn('hubJob','View archive','ArrowUpRight','btn',p.id):btn('pfOpen','Open project','ArrowUpRight')}</div>
      ${p.archivedOn?`<p>${e(join('Archived '+date(p.archivedOn,true),p.closeout))}</p>`:''}
      <div class="pf-tools">
        ${progress.count?link('pfSchedule',`Schedule · ${progress.done}/${progress.count} complete`,'CalendarDays'):''}
        ${p.archivedOn?'':link('hubJob','Project details','FolderKanban',p.id)+link('hubPersonPreview','Client view','Eye',p.id)}${folder}
      </div></div>`;
  }

  function overview() {
    const job=scoped();
    const jobs=data.jobs,active=jobs.filter(j=>!j.p.archivedOn),past=jobs.filter(j=>j.p.archivedOn);
    const cards=active.length&&past.length?[active[0],past[0]]:jobs.slice(0,2);
    const section=(title,tab,render,none)=>{
      const items=records(tab);
      return `<section>${heading(title,items.length?more(tab):'')}
        ${items.slice(0,3).map(item=>render(item,true)).join('')||noRows(none)}</section>`;
    };
    const next=(title,when,action,id)=>btn(action,label(title,when?'Follow up '+date(when,true):'Next action')+arrow,'Clock3','pf-next',id);
    return (job?byProject(job):jobs.length?
      `<div class="pf-cards">${cards.map(projectCard).join('')}</div>${jobs.length>cards.length?heading(join(active.length+' current',past.length+' archived'),more('jobs')):''}`:
      `<div class="pf-first">${icon('FolderPlus',24)}<h3>No projects yet</h3><p>Start a new project or record a conversation in Forms.</p></div>`)+
      `<div class="pf-brief">${section('Latest documents','documents',documentRow,'No issued or linked documents yet.')}
        ${section('Recent history','history',historyRow,'No activity recorded yet.')}</div>
      <div class="pf-actions">
        ${!job&&client.next?next(client.next,client.followUp,'hubEdit'):''}
        ${!job&&client.notes?btn('hubEdit',label('Internal notes',client.notes)+arrow,'FileText','pf-notes'):''}
        ${row.followUps.filter(r=>!job||job.p.id===r.projectId).map(r=>next(r.fields.next,r.fields.due,'hubForms',r.id)).join('')}
      </div>`;
  }

  function projectRow({p,progress,due}) {
    const summary=join(p.archivedOn?date(p.archivedOn,true):progress.count?progress.percent+'% complete':'',due?cash(due)+' due':'');
    return btn('pfProject',photo(p)+label(p.name,address(p))+`<span class="pf-end">${phase(p)}<small>${e(summary)}</small></span>`+arrow,'','pf-row',p.id);
  }

  function toolbar() {
    const jobs=state.tab==='jobs',docs=state.tab==='documents';
    const all=data[state.tab];
    const unique=items=>[...new Set(items.filter(Boolean))].sort();
    const years=unique(all.flatMap(r=>r.years||[r.date.slice(0,4)])).reverse();
    const types=jobs?['Current','Archived']:unique(all.map(d=>d.type));
    if(docs&&data.due)types.unshift('Outstanding');
    const select=(key,label,list)=>`<select data-filter="${key}" aria-label="${label}">${options([['',label],...list],state[key])}</select>`;
    const search=jobs?'Search projects or addresses':docs?'Search documents':'Search history';
    return `<div class="pf-filter">
      <label>${icon('Search',17)}<input type="search" id="pf-search" value="${e(state.query)}" placeholder="${search}" aria-label="${search}"></label>
      ${jobs?'':select('project','All projects',data.jobs.map(({p})=>[p.id,p.name+' · '+p.code]))}
      ${select('type',jobs?'All projects':'All types',types)}
      ${select('year','All years',years)}</div><div class="pf-list"></div>`;
  }

  function list() {
    const {tab,type,query,project,year}=state;
    const shown=data[tab].filter(r=>matchesRecord(r,state));
    const filtered=type||query||project||year;
    const count=shown.length+' '+({jobs:'project',documents:'document',history:'event'})[tab]+(shown.length===1?'':'s');
    let content='';
    if(tab==='jobs'){
      for(const name of ['Current','Archived']){
        const group=shown.filter(job=>job.type===name);
        if(group.length)content+=heading(name+' · '+group.length)+group.map(projectRow).join('');
      }
    }else{
      let month='';
      for(const item of shown){
        if(tab==='history'&&item.date.slice(0,7)!==month){
          month=item.date.slice(0,7);
          content+=heading(new Date(item.date+'T12:00').toLocaleDateString('en-CA',{month:'long',year:'numeric'}));
        }
        content+=tab==='documents'?documentRow(item,false):historyRow(item,false);
      }
    }
    const folders=tab==='documents'?records('jobs').filter(({p})=>/^[\w-]{10,150}$/.test(p.folder)):[];
    const actions=tab==='documents'&&!scoped()?.p.archivedOn?link('pfLink','Link document','Plus'):'';
    $('.pf-list').innerHTML=`<div class="pf-tools"><small role="status">${count}</small>
      ${filtered?link('pfClear','Clear filters'):''}${actions}</div>`+
      (content||noRows(filtered?'No matches. Try a different filter.':tab==='documents'?'No documents on file yet.':tab==='jobs'?'No projects yet.':'No history yet.'))+
      (folders.length?heading('Project folders')+folders.map(({p})=>external('https://drive.google.com/drive/folders/'+p.folder,p.name)).join(''):'');
  }

  function updateScope() {
    const job=scoped(),due=job?.due??data.due;
    const amount=$('.pf-balance');
    amount.title=due?'View outstanding invoices':'View invoices';
    amount.innerHTML=`<small>${job?'Project balance':'Outstanding'}</small><b>${cash(due)}</b>`;
    $('.pf-tab[data-id=documents] span').textContent=records('documents').length;
    $('.pf-foot [data-action=pfNote]').hidden=!!job?.p.archivedOn;
  }

  function mount() {
    $('.pf-tabs').innerHTML=Object.entries(tabs).map(([key,title])=>{
      const count=key==='jobs'?data.jobs.length:key==='documents'?records(key).length:null;
      return btn('pfTab',title+(count!=null?`<span>${count}</span>`:''),'','pf-tab',key,`aria-pressed="${key===state.tab}"`);
    }).join('');
    const body=$('.pf-body');
    updateScope();
    body.scrollTop=0;
    $('.hub-detail').scrollTop=0;
    if(state.tab==='overview'){body.innerHTML=overview();return}
    body.innerHTML=toolbar();
    $('#pf-search').oninput=event=>{state.query=event.target.value;list()};
    for(const el of body.querySelectorAll('[data-filter]'))el.onchange=()=>{
      state[el.dataset.filter]=el.value;
      updateScope();
      list();
    };
    list();
  }

  function openRecord(entry) {
    if(!entry)return;
    const {p,type,title,date:when,detail,source,record}=entry;
    const context=`<div class="pf-context">${e(join(p?.name||client.name,p?.code,date(when,true)))}</div>`;
    const form=source?.form||record?.form;
    if(form)return show(panel(e(templates[form.type].title),context+responseDetail(form,p,client,true),done));
    if(source)return openRecord(source);
    if(record?.url)return show(panel(e(type),context+`<h3>${e(title)}</h3>`+external(record.url,'Open in Google Drive'),done));
    if(record&&(type==='Invoice'||type==='Quote')){
      const invoice=type==='Invoice';
      const payments=invoice&&paidAmount(record)?`<div class="pf-payments">${paymentHistory(record)}</div>`:'';
      const body=invoice?invoiceView(record):proposalView(record);
      return show(panel(type,body+payments,ib('pfPrint','Print or save as PDF','Printer')+done,true));
    }
    const note=record?.summary||join(title,detail);
    show(panel(e(type),context+`<p class="hub-notes">${e(note)}</p>`,done));
  }

  function perform(action,id) {
    editing=null;
    switch(action){
      case 'pfTab':
        state={...initial(),tab:id,project:id==='jobs'?'':state.project};
        break;
      case 'pfProject':
        state={...initial(),project:id};
        break;
      case 'pfDue':{
        const type=(scoped()?.due??data.due)?'Outstanding':data.documents.some(d=>d.type==='Invoice')?'Invoice':'';
        state={...initial(),project:state.project,tab:'documents',type};
        break;
      }
      case 'pfClear':state={...initial(),tab:state.tab};break;
      case 'pfDoc':return openRecord(data.documents[id]);
      case 'pfEvent':return openRecord(data.history[id]);
      case 'pfPrint':return window.print();
      case 'pfOpen':{
        const p=scoped()?.p;
        if(p&&!p.archivedOn)return open(p,'Overview');
        return;
      }
      case 'pfSchedule':return show(panel('Schedule',scheduleList({tasks:sortTasks(scoped().p)}),done,true));
      case 'pfContacts':return show(contactsPanel(client));
      case 'pfPerson':
        editing={kind:'person',person:client.people?.find(p=>p.id===id)};
        return show(contactFields(editing.person));
      case 'pfLink':case 'pfNote':
        editing={kind:action==='pfNote'?'note':'link'};
        return show(recordFields(client,data.jobs,state,editing.kind));
      default:return;
    }
    mount();
    $('.pf-tab[aria-pressed=true]').focus({preventScroll:true});
  }

  function submit(fields,warn) {
    if(!editing)return;
    const {kind,person}=editing;
    if(kind==='person'){
      const {name,role,email,phone}=fields;
      if(!email&&!phone)return warn('Add an email or phone number for this contact.');
      const values={name,role,email,phone};
      if(person)Object.assign(person,values);
      else (client.people??=[]).push({id:uid(),...values});
    }else{
      const {error}=addRecord(client,row.jobs,kind,fields);
      if(error)return warn(error);
      state={...initial(),tab:kind==='note'?'history':'documents',project:fields.projectId};
    }
    editing=null;
    dialog.close();
    refresh();
    commit(kind==='person'?'Contact saved':kind==='note'?'Note added':'Document linked');
  }
  return {profile,mount,perform,submit};
}
