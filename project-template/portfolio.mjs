import {$,btn,e,ib,icon,date,options,sortTasks} from './ui.mjs';
import {iso,uid} from './model.mjs';
import {changeAddress} from './access-data.mjs';
import {paidAmount} from './billing.mjs';
import {editor,panel,paymentForm} from './forms.mjs';
import {proposalView} from './quotes.mjs';
import {invoiceView,paymentHistory} from './invoices.mjs';
import {scheduleList} from './documents.mjs';
import {responseDetail} from './intake-review.mjs';
import {templates} from './intake-data.mjs';
import {portfolioData,matchesRecord,addRecord,linkTypes} from './portfolio-data.mjs';

import {vendorPortfolio,vendorTotals,openInvoices,recordVendorEntry} from './vendor-portfolio-data.mjs';
import {vendorBill,scopeDetail} from './vendor.mjs';
import {invoiceForm} from './vendor-admin.mjs';
import {arrow,cash,day,join,label,circle,link,address,heading,noRows} from './portfolio-parts.mjs';
import {vendorCard,vendorJob,invoiceRow,paymentRow,vendorMetrics,vendorReceipt} from './vendor-portfolio.mjs';
import {projectFolder} from './backend/drive-controls.mjs';

const clientTabs={overview:'Overview',jobs:'Projects',documents:'Documents',history:'History'};
const initial=()=>({tab:'overview',query:'',type:'',year:'',project:''});
const done=btn('close','Done');
const external=(url,title)=>`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="${e(url)}">${icon('FolderKanban',16)}${e(title)}${icon('ArrowUpRight',14)}</a>`;
function projectCard({p,progress}) {
  const state=p.archivedOn?'Archived · '+p.archivedOn.slice(0,4):join(p.phase,progress.count?progress.percent+'%':'');
  const cover=`style="background-image:linear-gradient(0deg,#101f19f7 0%,#14251dc2 34%,#162c2214 98%),var(--hub-cover-${Number(p.cover)})"`;
  return btn('pfProject',`<span class="pf-state ${p.archivedOn?'past':''}">${e(state)}</span>
    <span class="pf-go">${arrow}</span>${label(p.name,address(p))}`,'','pf-cover',p.id,cover);
}

const names={Invoice:'ReceiptText',Quote:'FileCheck2',Payment:'Banknote',Decision:'CircleCheck',Note:'Pencil',Assignment:'FolderKanban',Form:'FileText',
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
  const hint=compact?type:join(type,p?.name,detail);
  const when=compact&&item.date.startsWith(iso().slice(0,4))?date(item.date):day(item.date);
  return btn('pfEvent',circle(names[type]||'History','pf-time')+label(title,hint)+
    `<span class="pf-end">${amount?`<b>${cash(amount)}</b>`:''}<small>${when}</small></span>`+
    (compact?'':arrow),'','pf-row pf-event',item.index);
}

function recordFields(owner,jobs,state,kind) {
  const note=kind==='note';
  const scope=[['',owner.kind==='vendor'?'Vendor only':'Client only'],...jobs.filter(({p,locked})=>!p.archivedOn&&!locked).map(({p})=>[p.id,p.name+' · '+p.code])];
  const body=note?`<label class="full">Internal note<textarea name="text" maxlength="2000" rows="5" required></textarea></label>`:
    `<label class="full">Document name<input name="title" maxlength="120" required></label>
      <label class="full">Google Drive file link<input name="url" type="url" maxlength="1500" placeholder="https://drive.google.com/file/d/…" required></label>
      <label class="full">Document type<select name="type">${options(linkTypes)}</select></label>`;
  const title=note?'Add note':'Link document';
  return editor(title,`<strong class="full">${e(owner.name)}</strong>${body}
    <label>File under<select name="projectId">${options(scope,state.project)}</select></label>
    <label>Date<input type="date" name="date" value="${iso()}" max="${iso()}" required></label>
    <p class="full hint">Only visible in the Operating Hub.${note?'':' Drive sharing settings stay the same.'}</p>`,title);
}

function contactsPanel(c) {
  const card=({name,email,role,phone,id})=>`<div class="pf-contact"><div><b>${e(name)}</b><small>${e(role)}</small>
      ${email?`<a href="mailto:${e(email)}">${e(email)}</a>`:''}
      ${phone?`<a href="tel:${e(phone.replace(/[^+0-9]/g,''))}">${e(phone)}</a>`:''}</div>
    ${ib('hubAccess','Manage access for '+name,'ShieldCheck',id||c.id)}
    ${ib(id?'pfPerson':'hubEdit','Edit '+name,'Pencil',id)}</div>`;
  return panel(c.kind==='vendor'?'Vendor contacts':'Client contacts',(c.region?`<p class="pf-context">${e(join(c.trade,c.region))}</p>`:'')+card({name:c.contact||c.name,email:c.email,phone:c.phone,role:'Primary contact'})+
    (c.people||[]).map(card).join(''),link('pfPerson','Add contact','Plus')+done);
}

function contactFields(person={}) {
  const field=(label,key,attrs='')=>`<label>${label}<input name="${key}" value="${e(person[key])}" ${attrs}></label>`;
  return editor(person.id?'Edit contact':'Add contact',field('Name','name','maxlength="80" required')+
    field('Role','role','maxlength="80"')+field('Email','email','type="email" maxlength="160"')+
    field('Phone','phone','type="tel" maxlength="35"')+
    (person.portalAccount&&person.portalAccount.state!=='revoked'?
      '<p class="full hint">Changing the email revokes all portal access for this contact.</p>':
      '<p class="full hint">Saving a contact does not grant portal access.</p>'),'Save contact');
}

export function portfolioArchive({dialog,show,commit,open,refresh,avatar,formsLink,phase,photo},vendor=false) {
  const tabs=vendor?{overview:'Overview',jobs:'Projects',invoices:'Invoices',payments:'Payments',history:'History'}:clientTabs;
  const title=vendor?'Vendor':'Client';
  const more=tab=>btn('pfTab',(tab==='jobs'?'View all projects':'View all')+arrow,'','link',tab,`aria-label="View all ${tabs[tab].toLowerCase()}"`);
  let owner,row,data,state,editing;
  const scoped=()=>data.jobs.find(({p})=>p.id===state.project);
  const records=tab=>data[tab].filter(entry=>!state.project||entry.p?.id===state.project);
  const writable=()=>data.jobs.filter(j=>!j.locked&&(!state.project||j.p.id===state.project));
  function profile(selected) {
    row=selected;
    if(row.item.id!==owner?.id)state=initial();
    owner=row.item;
    data=(vendor?vendorPortfolio:portfolioData)(owner,row.jobs,row.entries);
    for(const list of Object.values(data))if(Array.isArray(list))list.forEach((entry,index)=>entry.index=index);
    if(state.project&&!scoped())state=initial();
    const contacts=(owner.contact||owner.email||'Contacts')+(owner.people?.length?' +'+owner.people.length:'');
    const addBill=btn('pfInvoice','<span>Record invoice</span><span>+ Invoice</span>','FilePlus2','link','','aria-label="Record invoice"');
    const footer=vendor?addBill+btn('hubChooseJob','Assign project','Plus','btn primary'):
      btn('hubCreateFor','New project','Plus','btn primary');
    return `<div class="hub-profile pf-name">${avatar(owner)}
        <div><small class="pf-kicker">${title} portfolio${vendor&&owner.trade?`<span> · ${e(owner.trade)}</span>`:''}</small><h2 tabindex="-1" title="${e(owner.name)}">${e(owner.name)}</h2>
        ${!vendor&&document.body.hasAttribute('data-outreach')?`<a class="link pf-interactions" href="/admin/outreach?client=${encodeURIComponent(owner.id)}">${icon('History',15)} Interactions</a>`:''}
        ${link('pfContacts',`<span>${e(contacts)}</span>${icon('ChevronDown',14)}`,'UsersRound')}</div>
        ${vendor?'<section class="vp-totals" aria-label="Vendor billing"></section>':btn('pfDue','','','pf-balance')}
        <section class="pf-controls">${ib('hubAccess','Manage access','ShieldCheck',owner.id)}${ib('hubEdit','Edit '+owner.kind,'Pencil')}</section>
      </div>
      <nav class="pf-tabs" aria-label="${title} portfolio"></nav>
      <div class="hub-inside pf-body"></div>
      <div class="hub-bottom pf-foot">${formsLink(row)}${link('pfNote','Add note','Pencil')}${footer}</div>`;
  }

  function byProject(job) {
    const {p,progress}=job;
    const folder=projectFolder(p.id,owner.id)+(/^[\w-]{10,150}$/.test(p.folder)?external('https://drive.google.com/drive/folders/'+p.folder,'Linked folder'):'');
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
    const next=(title,when,action,id)=>btn(action,label(title,when?'Follow up '+date(when,true):'Next action')+arrow,'Clock3','pf-next',id);
    const jobs=data.jobs,active=jobs.filter(j=>j.type==='Current'),past=jobs.filter(j=>j.type!=='Current');
    const cards=active.length&&past.length?[active[0],past[0]]:jobs.slice(0,2);
    const section=(title,tab,render,none,items=records(tab))=>
      `<section>${heading(title,records(tab).length?more(tab):'')}
        ${items.slice(0,3).map(item=>render(item,true)).join('')||noRows(none)}</section>`;
    const outstanding=vendor?openInvoices(records('invoices')):[];
    const overviewRows=vendor?
      section(outstanding.length?'Outstanding invoices':'Latest invoices','invoices',invoiceRow,'No invoices recorded.',
        outstanding.length?outstanding:records('invoices'))+
      section('Recent payments','payments',paymentRow,'No payments recorded.'):
      section('Latest documents','documents',documentRow,'No issued or linked documents yet.')+
      section('Recent history','history',historyRow,'No activity recorded yet.');
    const summary=vendor?(active.length?active.length+' current':'No current projects')+(past.length?' · '+past.length+' past':''):'';
    const grid=`<div class="pf-cards">${cards.map(vendor?vendorCard:projectCard).join('')}</div>`;
    const projects=vendor?heading(summary,more('jobs'))+grid:grid+(jobs.length>cards.length?heading(join(active.length+' current',past.length+' archived'),more('jobs')):'');
    const message=vendor?'Assign a project to set the scope and start recording invoices.':'Start a new project or record a conversation in Forms.';
    const activity=vendor?records('history').filter(item=>!['Payment','Invoice'].includes(item.type)).slice(0,3):[];
    const lead=job?(vendor?vendorJob(job,photo,projectFolder(job.p.id,owner.id)):byProject(job)):jobs.length?projects:
      `<div class="pf-first">${icon('FolderPlus',24)}<h3>${vendor?'No current projects':'No projects yet'}</h3><p>${message}</p></div>`;
    return lead+`<div class="pf-brief">${overviewRows}</div>
      <div class="pf-actions">
        ${!job&&owner.next?next(owner.next,owner.followUp,'hubEdit'):''}
        ${!job&&owner.notes?btn('hubEdit',label('Internal notes',owner.notes)+arrow,'FileText','pf-notes'):''}
        ${row.followUps.filter(r=>!job||job.p.id===r.projectId).map(r=>next(r.fields.next,r.fields.due,'hubForms',r.id)).join('')}
      </div>${activity.length?`<section class="vp-activity">${heading('Recent activity',link('pfTab','View history'+arrow,'','history'))}
        ${activity.map(item=>historyRow(item,false)).join('')}</section>`:''}`;
  }

  function projectRow({p,progress,due,status,type}) {
    const progressLabel=vendor?progress.done+'/'+progress.count+' tasks complete':progress.percent+'% complete';
    const summary=join(p.archivedOn?date(p.archivedOn,true):progress.count?progressLabel:'',due?cash(due)+' due':'');
    const badge=vendor?`<span class="hub-badge ${type==='Past'?'':'running'}">${e(status)}</span>`:phase(p);
    return btn('pfProject',photo(p)+label(p.name,address(p))+`<span class="pf-end">${badge}<small>${e(summary)}</small></span>`+arrow,'','pf-row',p.id);
  }

  function toolbar() {
    const jobs=state.tab==='jobs',docs=state.tab==='documents';
    const all=data[state.tab];
    const unique=items=>[...new Set(items.filter(Boolean))].sort();
    const years=unique(all.flatMap(r=>r.years||[r.date.slice(0,4)])).reverse();
    const types=jobs?['Current',vendor?'Past':'Archived']:unique(all.map(d=>d.type));
    if(state.tab==='invoices')types.unshift('Outstanding','Overdue');
    if(docs&&data.due)types.unshift('Outstanding');
    const select=(key,label,list)=>`<select data-filter="${key}" aria-label="${label}">${options([['',label],...list],state[key])}</select>`;
    const search=jobs?'Search projects or addresses':'Search '+tabs[state.tab].toLowerCase();
    return `<div class="pf-filter">
      <label>${icon('Search',17)}<input type="search" id="pf-search" value="${e(state.query)}" placeholder="${search}" aria-label="${search}"></label>
      ${jobs?'':select('project','All projects',data.jobs.map(({p})=>[p.id,p.name+' · '+p.code]))}
      ${state.tab==='payments'?'':select('type',jobs?'All projects':state.tab==='invoices'?'All statuses':'All types',types)}
      ${select('year','All years',years)}</div><div class="pf-list"></div>`;
  }

  function list() {
    const {tab,type,query,project,year}=state;
    const shown=data[tab].filter(r=>matchesRecord(r,state));
    const filtered=type||query||project||year;
    const count=shown.length+' '+({jobs:'project',documents:'document',history:'event',invoices:'invoice',payments:'payment'})[tab]+(shown.length===1?'':'s');
    let content='';
    if(tab==='jobs'){
      for(const name of ['Current',vendor?'Past':'Archived']){
        const group=shown.filter(job=>job.type===name);
        if(group.length)content+=heading(name+' · '+group.length)+group.map(projectRow).join('');
      }
    }else{
      let month=null;
      for(const item of shown){
        if((tab==='history'||tab==='payments')&&item.date.slice(0,7)!==month){
          month=item.date.slice(0,7);
          content+=heading(month?new Date(item.date+'T12:00').toLocaleDateString('en-CA',{month:'long',year:'numeric'}):'Date unavailable');
        }
        content+=({documents:documentRow,invoices:invoiceRow,payments:paymentRow,history:historyRow})[tab](item,false);
      }
    }
    const folders=tab==='documents'?records('jobs').filter(({p})=>/^[\w-]{10,150}$/.test(p.folder)):[];
    const actions=tab==='documents'&&!scoped()?.p.archivedOn?link('pfLink','Link document','Plus'):'';
    const total=tab==='payments'?cash(shown.reduce((s,i)=>s+i.amount,0))+' paid':
      tab==='invoices'?cash(vendorTotals(shown).due)+' outstanding':'';
    const empty=tab==='history'?'No history yet.':'No '+tabs[tab].toLowerCase()+' on file yet.';
    $('.pf-list').innerHTML=`<div class="pf-tools"><small role="status">${e(join(count,total))}</small>
      ${filtered?link('pfClear','Clear filters'):''}${actions}</div>`+
      (content||noRows(filtered?'No matches. Try a different filter.':empty))+
      (folders.length?heading('Project folders')+folders.map(({p})=>external('https://drive.google.com/drive/folders/'+p.folder,p.name)).join(''):'');
  }

  function updateScope() {
    const job=scoped(),due=job?.due??data.due;
    if(vendor){
      const totals=vendorTotals(records('invoices'));
      const summary=$('.vp-totals');
      summary.innerHTML=vendorMetrics(totals);
      summary.classList.toggle('vp-large',cash(totals.invoiced).length>12);
      $('.pf-foot [data-action=pfInvoice]').hidden=!writable().length;
      $('.pf-foot [data-action=pfNote]').hidden=!!job?.locked;
      for(const key of ['invoices','payments'])$('.pf-tab[data-id='+key+'] span').textContent=records(key).length;
      return;
    }
    const amount=$('.pf-balance');
    amount.title=due?'View outstanding invoices':'View invoices';
    amount.innerHTML=`<small>${job?'Project balance':'Outstanding'}</small><b>${cash(due)}</b>`;
    $('.pf-tab[data-id=documents] span').textContent=records('documents').length;
    $('.pf-foot [data-action=pfNote]').hidden=!!job?.p.archivedOn;
  }

  function mount() {
    $('.pf-tabs').innerHTML=Object.entries(tabs).map(([key,title])=>{
      const count=key==='jobs'?data.jobs.length:['invoices','payments','documents'].includes(key)?records(key).length:null;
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
    const context=`<div class="pf-context">${e(join(p?.name||owner.name,p?.code,date(when,true)))}</div>`;
    const form=source?.form||record?.form;
    if(form){
      const job=row.jobs.find(job=>job.id===form.projectId);
      return show(panel(e(templates[form.type].title),context+responseDetail(form,job,owner,true),done));
    }
    if(vendor&&entry.type==='Payment'&&source?.record)return openBill(source,entry);
    if(vendor&&record)return openBill(entry);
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

  function openBill(entry,receipt) {
    const pay=entry.due&&!entry.locked?btn('pfPay','Record payment','Banknote','btn primary',entry.index):'';
    const print=ib('pfPrint','Print or save as PDF','Printer');
    const body=(receipt?vendorReceipt(receipt):'')+vendorBill(entry.p,entry.record,true);
    show(panel(receipt?'Payment details':'Vendor invoice',body,print+done+pay,true));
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
        if(vendor){
          state={...initial(),project:state.project,tab:'invoices',type:records('invoices').some(i=>i.due)?'Outstanding':''};
          break;
        }
        const type=(scoped()?.due??data.due)?'Outstanding':data.documents.some(d=>d.type==='Invoice')?'Invoice':'';
        state={...initial(),project:state.project,tab:'documents',type};
        break;
      }
      case 'pfClear':state={...initial(),tab:state.tab};break;
      case 'pfDoc':return openRecord(data.documents[id]);
      case 'pfEvent':return openRecord(data.history[id]);
      case 'pfBill':return openBill(data.invoices[id]);
      case 'pfReceipt':return openBill(data.payments[id].source,data.payments[id]);
      case 'pfScope':return show(panel('Assignment details',scopeDetail(scoped().p),done,true));
      case 'pfInvoice':{
        const jobs=writable();
        if(!jobs.length)return;
        const choices=jobs.map(({p})=>[p.id,join(p.name,p.code)]);
        if(jobs.length>1)choices.unshift(['','Choose a project…']);
        editing={kind:'invoice'};
        return show(invoiceForm(jobs.length===1?jobs[0].p:null,owner,choices));
      }
      case 'pfPay':{
        const invoice=data.invoices[id];
        if(!invoice?.due||invoice.locked)return;
        editing={kind:'payment',invoice};
        return show(paymentForm(invoice.record,`<b class="full">${e(join(owner.name,invoice.p.name,invoice.p.code))}</b>`));
      }
      case 'pfPrint':return window.print();
      case 'pfOpen':{
        const p=scoped()?.p;
        if(p&&!p.archivedOn)return open(p,'Overview');
        return;
      }
      case 'pfSchedule':return show(panel('Schedule',scheduleList({tasks:sortTasks(scoped().p)}),done,true));
      case 'pfContacts':return show(contactsPanel(owner));
      case 'pfPerson':
        editing={kind:'person',person:owner.people?.find(p=>p.id===id)};
        return show(contactFields(editing.person));
      case 'pfLink':case 'pfNote':
        editing={kind:action==='pfNote'?'note':'link'};
        return show(recordFields(owner,data.jobs,state,editing.kind));
      default:return;
    }
    mount();
    $('.pf-tab[aria-pressed=true]').focus({preventScroll:true});
  }

  function submit(fields,warn) {
    if(!editing)return;
    const {kind,person,invoice}=editing;
    if(kind==='invoice'||kind==='payment'){
      const projectId=invoice?.p.id||fields.projectId;
      const p=row.jobs.find(j=>j.id===projectId);
      const {label,error}=recordVendorEntry(p,owner.id,fields,invoice?.record.ref);
      if(error)return warn(error);
      p.activity.unshift({date:iso(),label});
      state={...initial(),tab:kind==='payment'?'payments':'invoices',project:state.project};
      editing=null;
      dialog.close();
      refresh();
      return commit(label);
    }
    if(kind==='person'){
      const {name,role,email,phone}=fields;
      if(!email&&!phone)return warn('Add an email or phone number for this contact.');
      const values={name,role,email,phone};
      if(person){changeAddress(person,email);Object.assign(person,values)}
      else (owner.people??=[]).push({id:uid(),...values});
    }else{
      const {error}=addRecord(owner,row.jobs,kind,fields);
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
