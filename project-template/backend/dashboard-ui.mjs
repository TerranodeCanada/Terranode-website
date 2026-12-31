import {e} from '../escape.mjs';
import {approved} from './pipeline-model.mjs';
import {hubPath} from './team-routes.mjs';
import {icon} from '../ui.mjs';
import {jump,link,openDoc,openSheet,fmt} from './outreach-elements.mjs';
import {openDeal,totals} from './outreach-model.mjs';

const hubs={Overview:'Today',Relationships:'Contacts',Drafts:'Drafts',Opportunities:'Pipeline',Library:'Library'};
const join=parts=>parts.filter(Boolean).join(' · ');
const count=(n,label)=>n+' '+label+(n===1?'':'s');
const projectLink=(id,section='')=>'/admin?open=project.'+encodeURIComponent(id)+(section?'#'+section:'');
const projectsPath=hubPath('project');

export function dashboardHeader(data,view,live,sync){
  const date=new Date((data.focus?.today||new Date().toISOString().slice(0,10))+'T12:00Z')
    .toLocaleDateString('en-CA',{weekday:'long',month:'long',day:'numeric',timeZone:'America/Toronto'});
  const heading=view==='Overview'?'Terranode <em>today</em>':hubs[view]||view;
  const more=!hubs[view];
  const add=view==='Drafts'?'letterNew':view==='Opportunities'?'choose':'addMenu';
  return `<header class="dash-head">
    <div><small>${live?'':'Staging · '}${view==='Overview'?e(date):'Business Development'}</small>
      <h1>${heading}</h1></div>
    <div class="dash-actions">
      <button data-do="universal" aria-label="Search workspace" aria-keyshortcuts="Meta+k Control+k">${icon('Search',18)}<span>Search workspace</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd></button>
      <button data-do="${add}" class="primary">${icon('Plus',17)} ${view==='Drafts'?'New draft':'New'}</button>
    </div></header>
    <nav aria-label="Business Development">${Object.entries(hubs).map(([key,label])=>
      `<button data-do="nav" data-id="${key}" aria-pressed="${key===view}">${label}</button>`).join('')}
      <button data-do="more" aria-pressed="${more}" aria-haspopup="dialog">More ${icon('ChevronDown',15)}</button>
      <div class="dash-status"><span>${data.inbox?.delivery?'Send after review':'Sending disabled'}</span><span id="sync">${e(sync)}</span></div>
    </nav>`;
}

export function overviewCards(data){
  const jobs=data.projects||[],active=data.deals.filter(openDeal),pipeline=totals(active);
  const total=key=>jobs.reduce((n,p)=>n+(p.ops?.[key]||0),0);
  const quotes=jobs.filter(p=>p.ops?.pending).length,late=total('late'),overdue=total('overdue');
  const card=(key,glyph,title,figure,caption,flag=false)=>`<button data-do="metric" data-id="${key}">
    <span>${icon(glyph,17)}${title}${icon('ArrowUpRight',15)}</span>
    <strong>${e(figure)}</strong><small${flag?' class="attention"':''}>${e(caption)}</small></button>`;
  return `<section class="dash-figures" aria-label="Company overview">
    ${card('projects','FolderKanban','Current projects',jobs.length,late?count(late,'task')+' overdue':jobs.filter(p=>p.phase==='In progress').length+' in progress',late)}
    ${card('quotes','FileCheck2','Quote decisions',quotes,quotes===1?'Project pending':'Projects pending')}
    ${card('invoices','ReceiptText','Client balances',fmt(total('due')),overdue?count(overdue,'invoice')+' overdue':count(total('bills'),'open invoice'),overdue)}
    ${card('pipeline','TrendingUp','Open pipeline',active.length,!active.length?'No open deals':pipeline.unknown===active.length?
      'Value to confirm':join([fmt(pipeline.value)+' estimated',pipeline.unknown&&pipeline.unknown+' unpriced']))}
  </section>`;
}

const row=(title,detail,href,action,id)=> {
  const inner=`<span>${e(title)}<small>${e(detail)}</small></span>${icon('ChevronRight',16)}`;
  return href?`<a href="${e(href)}">${inner}</a>`:`<button data-do="${action}" data-id="${e(id)}">${inner}</button>`;
};
export function projectList(projects,key){
  const invoices=key==='invoices',quotes=key==='quotes';
  const rows=projects.filter(p=>invoices?p.ops.due>0:quotes?p.ops.pending:true).sort((a,b)=>
    invoices?a.ops.invoiceDay.localeCompare(b.ops.invoiceDay):b.ops.late-a.ops.late);
  return [invoices?'Client balances':quotes?'Pending quotes':'Current projects',
    `<p>${invoices?'Unpaid client invoices on current jobs, after recorded payments. Amounts in CAD.':
      quotes?'Each project is counted once, even with multiple options. Check validity in Quotes.':'Open a project to see its team, files and schedule.'}</p>`+
    (rows.map(({id,code,name,phase,ops:o})=>row(name,join([code,invoices?fmt(o.due)+' · '+count(o.bills,'invoice'):phase,
      invoices?o.overdue&&o.overdue+' overdue':o.progress!=null&&o.progress+'% complete',
      !invoices&&o.late&&count(o.late,'task')+' overdue']),
      projectLink(id,invoices?'invoices':quotes?'quotes':''))).join('')||
      '<p>'+ (invoices?'No open balances.':quotes?'No pending quotes.':'No current projects.')+'</p>')+
    link('All projects ↗',projectsPath)];
}

export function menu(data,add,outreach,contact){
  if(add&&contact)return ['Create',row('Opportunity',contact.name,'','create',contact.id)+
    row('Referral',contact.name,'','referral',contact.id)+row('Contact','Add someone new','','new','')+
    row('Project','Open the new project form','/admin#new-project')];
  if(add)return ['Create',row('Draft','Write an email','','letterNew','')+row('Contact','Add an outreach relationship','','new','')+
    row('Opportunity','Start a conversation about a job','','choose','')+
    row('Project','Open the new project form','/admin#new-project')];
  return ['Workspace',`<div class="dash-menu">
    ${link('Inquiries','/admin/enquiries')}
    ${outreach?jump('Outreach','nav','Outreach'):''}${jump('Follow-ups','nav','Follow-ups')}
    ${['Gmail','Reports','Activity'].map(n=>jump(n,'nav',n)).join('')}
    ${data.sheet?link('Open tracker',openSheet(data.sheet),true):''}
    ${jump('Refresh','refresh')}${jump('Sign out','logout')}
  </div>`];
}

// All results come from the authorized read already on screen. Never query
// Gmail, index message bodies or persist search terms on the server.
const norm=s=>s.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function results(data,term){
  const words=norm(term).split(/\s+/);
  if(!words[0])return row('Projects','Current and completed work',projectsPath)+row('Inquiries','Website and project conversations','/admin/enquiries')+
    row('Gmail','Linked conversations','','nav','Gmail')+row('Follow-ups','Upcoming reminders','','nav','Follow-ups');
  const found=[];
  const match=(title,detail,terms,href='',action='',id='')=>{
    const text=norm([title,detail,...terms].join(' '));
    if(words.every(w=>text.includes(w)))found.push({title,detail,href,action,id});
  };
  const names=new Map(data.clients?.map(c=>[c.id,c.name]));
  for(const p of data.projects||[])match(p.name,join(['Project',p.code,p.phase]),[names.get(p.client)],projectLink(p.id));
  for(const q of data.inquiries||[])match(q.name||q.person,join(['Inquiry',q.space,q.location]),[q.email,q.person],'/admin/enquiries?request='+encodeURIComponent(q.id));
  for(const r of data.leads){
    const terms=[r.email,r.person,r.location,r.sector,...(r.people||[]).flatMap(p=>[p.name,p.email])];
    match(r.name,join(['Contact',r.role,r.location]),terms,'','open',r.id);
    const draft=r.gmail||(!data.prepared&&r.draft);
    if(draft)match(r.name,join(['Correspondence',draft.subject]),terms,'','review',r.id);
  }
  for(const d of data.deals)match(d.name,join(['Pipeline',d.buyer,d.stage,approved(d)&&'Quote accepted']),[d.address,d.owner,d.next,...(d.offers||[]).map(q=>q.ref)],'','opportunity',d.id);
  for(const c of data.clients||[])match(c.name,'Client profile',[c.email],'/admin?open=client.'+encodeURIComponent(c.id));
  for(const m of data.library)match(m.audience+' · '+m.kind,join(['Library',m.name]),[m.key],m.file?openDoc(m.file):'','nav','Library');
  return found.map(v=>row(v.title,v.detail,v.href,v.action,v.id)).join('')||'<p>No matches. Try a name, project code or email.</p>';
}
export function showPanel(dialog,title,content){
  dialog.innerHTML=`<section class="dash-panel"><header><h2 id="title">${e(title)}</h2>${jump('Close','cancel')}</header>${content}</section>`;
  dialog.showModal();
  dialog.scrollTop=0;
}
export function showSearch(dialog,data){
  showPanel(dialog,'Search workspace',`<input type="search" id="universal" autofocus aria-label="Search workspace" placeholder="Name, project, email or deck…">
    <div id="matches">${results(data,'')}</div>`);
  const input=dialog.querySelector('input'),list=dialog.querySelector('#matches');
  input.oninput=()=>list.innerHTML=results(data,input.value);
  input.onkeydown=ev=>{
    if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();dialog.close();return}
    const first=list.querySelector('button,a');
    if(ev.key==='ArrowDown'){ev.preventDefault();first?.focus()}
    if(ev.key==='Enter'){ev.preventDefault();first?.click()}
  };
  input.focus();
}
