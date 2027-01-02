import {e} from '../escape.mjs';
import {icon} from '../ui.mjs';
import {jump,link,stamp} from './outreach-elements.mjs';
import {threadKey,torontoDate} from './outreach-model.mjs';

const join=items=>items.filter(Boolean).join(' · ');
const initials=name=>name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase();
const date=(t,options)=>new Date(t).toLocaleString('en-CA',{timeZone:'America/Toronto',...options});
const short=t=>date(t,{month:'short',day:'numeric',year:torontoDate(t).slice(0,4)===torontoDate(new Date()).slice(0,4)?undefined:'2-digit'});
const keyOf=r=>r.kind+':'+r.id;
const recent=(a,b)=>Date.parse(b.at)-Date.parse(a.at);

function directory(data){
  const threads=new Map(data.inbox?.rows.map(r=>[r.id,r]));
  const people=new Map();
  function add(kind,r){
    const client=kind==='client'?r.id:r.client;
    const projects=(data.projects||[]).filter(p=>p.client===client&&client);
    const item={kind,id:r.id,name:r.name,email:r.email||'',person:r.person,projects,role:r.role,
      status:r.suppression||r.stage==='Hold'&&'On hold',client};
    people.set(keyOf(item),item);
    return item;
  }
  for(const c of (data.clients||[]))add('client',c);
  for(const r of data.leads){
    const c=people.get('client:'+r.client);
    const item=c&&r.email&&r.email.toLowerCase()===c.email.toLowerCase()&&!c.contact?c:add('contact',r);
    item.contact=r.id;
    item.status||=r.suppression||r.stage==='Hold'&&'On hold';
    item.person||=r.person;
    const t=threads.get(threadKey(r));
    if(t&&!t.issue&&!t.held&&t.sent_at){
      const inbound=t.last_event==='Reply received';
      item.latest={at:inbound?t.reply_at:t.sent_at,title:inbound?'Email received':'Email sent'};
    }
    if(r.plan&&!r.completed&&!r.paused)item.plan=r.plan;
  }
  for(const q of data.inquiries){
    const item=people.get('client:'+q.profile);
    const at=q.updated||q.created_at;
    if(item&&at&&(!item.latest||Date.parse(at)>Date.parse(item.latest.at)))item.latest={at,title:'Inquiry'};
  }
  for(const a of data.events||[]){
    if(a.action!=='log')continue;
    const item=[...people.values()].find(p=>p.contact===a.resource);
    if(item&&(!item.latest||Date.parse(a.recorded_at)>Date.parse(item.latest.at)))
      item.latest={at:a.recorded_at,title:a.details?.activity||'Team note'};
  }
  return [...people.values()].sort((a,b)=>Number(!!b.latest)-Number(!!a.latest)||
    (a.latest&&b.latest?recent(a.latest,b.latest):0)||Number(b.kind==='client')-Number(a.kind==='client')||a.name.localeCompare(b.name));
}

function person(r,selected,compact=false){
  const sub=compact?join([r.latest.title,short(r.latest.at)]):r.email||r.projects[0]?.name||r.person||'No email on file';
  return `<button data-do="interact" data-id="${e(keyOf(r))}" aria-current="${r===selected}">
    <span class="monogram" aria-hidden="true">${e(initials(r.name))}</span>
    <span><strong>${e(r.name)}</strong><small>${e(sub)}</small></span>
    ${r.latest&&!compact?`<small>${e(short(r.latest.at))}</small>`:icon('ChevronRight',16)}</button>`;
}
function directoryRows(items,selected,term){
  const words=term.toLowerCase().trim().split(/\s+/);
  const found=items.filter(r=>{
    const text=[r.name,r.person,r.email,r.role,...r.projects.flatMap(p=>[p.name,p.code])].join(' ').toLowerCase();
    return words.every(w=>text.includes(w));
  });
  return ['client','contact'].map(k=>{
    const list=found.filter(p=>p.kind===k);
    return list.length?`<h3>${k==='client'?'Clients':'Contacts'} <span>${list.length}</span></h3>${list.map(r=>person(r,selected)).join('')}`:'';
  }).join('')||'<p class="feed-empty">No matches. Try a name or email.</p>';
}
function intro(items){
  const activity=items.filter(r=>r.latest).slice(0,5);
  return `<div class="feed-intro"><small>Team only</small>
    <h2 class="hero">Recent interactions</h2>
    <p>Choose a client or contact to see their Gmail and Hub history together.</p>
    ${activity.length?`<div class="feed-recent"><h3>Latest in the Hub</h3>${activity.map(r=>person(r,null,true)).join('')}</div>`:
      '<p>Emails load only when you open a profile.</p>'}</div>`;
}
function profileTop(r){
  return `<header class="feed-head">
    <div class="feed-path">${jump('← People','people')}<small>${r.kind==='client'?'Client':'Contact'}${r.status?' · '+e(r.status):''}</small>
      ${r.kind==='client'?link('Client profile','/admin?open=client.'+encodeURIComponent(r.id)):jump('Contact profile','open',r.id)}</div>
    <div class="feed-person"><div><h2 class="hero" tabindex="-1">${e(r.name)}</h2>
    <p>${e(join([r.person&&r.person!==r.name?r.person:'',r.email]))}</p></div><div id="feed-summary"></div></div>
    ${r.projects.length?`<div class="feed-projects">${r.projects.map(p=>link(p.name,'/admin?open=project.'+encodeURIComponent(p.id))).join('')}</div>`:''}
    ${r.plan?`<p>Next · ${e(r.plan.title)} · ${short(r.plan.date+'T12:00Z')}</p>`:''}</header>`;
}
function eventRow(row){
  const incoming=row.direction==='in',gmail=row.source==='Gmail';
  const direction=row.direction?(incoming?'Received':'Sent'):'';
  const glyph=row.direction?(incoming?'ArrowDownRight':'ArrowUpRight'):row.source==='Team'?'Pencil':'FileText';
  const line=`<span class="feed-arrow ${incoming?'received':''}">${icon(glyph,17)}</span>
    <span><small>${e(join([row.source,direction]))}</small><strong>${e(row.title)}</strong>${row.detail?`<span class="feed-detail">${e(row.detail)}</span>`:''}</span>
    <time datetime="${e(row.at)}">${e(date(row.at,{timeStyle:'short'}))}</time>${row.href?icon(gmail?'ArrowUpRight':'ChevronRight',15):'<span></span>'}`;
  return row.href?`<a class="feed-line" href="${e(row.href)}" ${gmail?'target="_blank" rel="noopener noreferrer" title="Open conversation in Gmail"':''}>${line}</a>`:
    `<div class="feed-line">${line}</div>`;
}
function summary(mail){
  if(!mail.length)return '';
  const count=direction=>mail.filter(row=>row.direction===direction).length;
  return `<div class="feed-stats"><div><small>Last email</small><strong>${short(mail[0].at)}</strong></div>
    <div><small>Received</small><strong>${count('in')}</strong></div><div><small>Sent</small><strong>${count('out')}</strong></div></div>`;
}
function feed(state){
  const {mail,hub,channel,pending,error,more,checked,notice,hubError}=state;
  const all=[...hub,...mail].sort(recent);
  const filtered=all.filter(r=>channel==='All'||(channel==='Gmail')===(r.source==='Gmail'));
  let day='';
  const list=filtered.map(row=>{
    const next=torontoDate(row.at),changed=day!==next;
    day=next;
    return (changed?`<h3>${e(date(row.at,{weekday:'short',month:'short',day:'numeric',year:'numeric'}))}</h3>`:'')+eventRow(row);
  }).join('');
  return `<div class="feed-filter">
    <div role="group" aria-label="Interaction source">${['All','Gmail','Hub'].map(k=>`<button data-do="feedFilter" data-id="${k}" aria-pressed="${channel===k}">${k}</button>`).join('')}</div>
    <button data-do="feedRefresh" aria-label="Refresh history" title="Refresh history" ${pending?'disabled':''}>${icon('RotateCcw',16)}</button>
    </div>
    <div class="feed-info" role="status">${pending?'Checking history…':error||notice||
      (checked?`${more?'Counts for loaded emails · ':''}Updated ${e(stamp(checked))} ET`:'Toronto time')}${hubError?' · Hub activity unavailable.':''}</div>
    ${list||(!pending&&!error&&!hubError?`<p class="feed-empty">${more&&channel!=='Hub'?'No personal emails in this batch.':channel==='Gmail'?'No matching email exchanges.':channel==='Hub'?'No recent calls, notes or messages.':'No recent exchanges to show.'}</p>`:'')}
    ${more&&channel!=='Hub'&&!pending?jump('Load older emails','feedMore','','feed-more'):''}`;
}
export function interactionWorkspace(root,post){
  let items=[],selected,state;
  const find=s=>root.querySelector(s);
  function render(data,key,term){
    items=directory(data);
    selected=items.find(p=>keyOf(p)===key||p.contact&&'contact:'+p.contact===key);
    return `<section class="feed-shell ${key?'with-person':''}">
      <aside><label>${icon('Search',17)}<input type="search" id="person-search" aria-label="Find a person or project" placeholder="Name, email or project" value="${e(term)}" maxlength="120"></label>
        <div class="feed-people queue">${directoryRows(items,selected,term)}</div></aside>
      <article>${selected?profileTop(selected)+'<div id="feed-list"></div>':key?'<p>Profile unavailable.</p>'+jump('Back to people','people'):intro(items)}</article>
    </section>`;
  }
  function paint(s){
    const list=find('#feed-list');
    if(state!==s||!list)return;
    find('#feed-summary').innerHTML=summary(s.mail);
    list.innerHTML=feed(s);
  }
  function load(connected,refresh=false){
    const {kind,id,email}=selected;
    const s=state={kind,id,email,connected,channel:refresh?state?.channel||'All':'All',hub:[],mail:[],pending:true};
    paint(s);
    const task=post({action:'interactions',kind,id}).then(r=>{s.hub=r.entries;paint(s)}).catch(()=>s.hubError=true);
    if(!email||email.endsWith('@terranode.ca'))s.notice='Add an external email to the profile to see Gmail history.';
    else if(!connected)s.notice='Gmail is disconnected. '+jump('Gmail settings','nav','Gmail');
    Promise.all([task,s.notice?null:readMail(s,refresh)]).finally(()=>{s.pending=false;paint(s)});
  }
  async function readMail(s,refresh){
    s.error='';
    try{
      const page=await post({action:'mail.interactions',kind:s.kind,id:s.id,cursor:s.more||'',refresh});
      if(page.unavailable)s.notice='Check the email on this profile.';
      const unique=new Map([...s.mail,...page.entries].map(r=>[r.id,r]));
      s.mail=[...unique.values()].sort(recent);
      s.more=page.more;s.checked=page.checked;
    }catch(err){
      s.error=err.status===409?'History changed. Refresh to continue.':'Email history unavailable. '+jump('Gmail settings','nav','Gmail');
      s.more='';
    }
  }
  return {render,
    filter(term){find('.feed-people').innerHTML=directoryRows(items,selected,term)},
    clear(){state=selected=null;items=[]},
    mount(data){
      if(!selected){state=null;return}
      const connected=!!data.inbox?.connected;
      if(state&&keyOf(state)===keyOf(selected)&&state.email===selected.email&&state.connected===connected)paint(state);
      else load(connected);
    },
    async action(name,id){
      if(!state)return;
      const s=state;
      if(name==='feedFilter'){s.channel=id;paint(s);find('[data-do=feedFilter][aria-pressed=true]')?.focus({preventScroll:true})}
      if(s.pending)return;
      if(name==='feedRefresh')load(s.connected,true);
      if(name==='feedMore'&&s.more){s.pending=true;paint(s);await readMail(s,false);s.pending=false;paint(s)}
    }};
}
