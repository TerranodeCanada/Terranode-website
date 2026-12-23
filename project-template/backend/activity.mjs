import {$,btn,e,icon,options} from '../ui.mjs';
import {panel} from '../forms.mjs';
import {ownerEmail} from '../access-data.mjs';
import {post} from './request.mjs';

const groups=[['all','All'],['signin','Sign-ins'],['recovery','Recovery'],['changes','Changes']];
const periods=[['0','All time'],['1','Last 24 hours'],['7','Last 7 days'],['30','Last 30 days']];
const groupsIcon={signin:'UserRound',recovery:'ShieldCheck',changes:'Pencil'};
const stamp=seconds=>new Date(seconds*1000);
const clock=date=>date.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const day=date=>date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const sameDay=(left,right)=>left.toDateString()===right.toDateString();
const when=(date,now)=>sameDay(date,now)?clock(date):day(date)+' · '+clock(date);
const glyph=(name,style='')=>`<span class="security-glyph ${style}">${icon(name,19)}</span>`;

function toggle(id,name,title,sub,expanded){
  return btn('securityToggle',glyph(name,id==='owner'?'primary':'current')+
    `<span><b>${title}</b><small>${e(sub)}</small></span>${icon('ChevronDown',17)}`,
    '','security-toggle',id,`aria-controls="security-${id}" aria-expanded="${expanded}"`);
}
function ownerSummary(data,expanded){
  const pending=data.pending;
  const note=pending?`${pending} pending · expires by ${when(stamp(data.until),stamp(data.asOf))}`:'No pending requests';
  return `${toggle('owner','ShieldCheck','Owner security',pending?note:'Google and passkey verified',expanded)}
  <div id="security-owner">
  <div class="security-id">
    ${glyph('ShieldCheck','primary')}<div><h2>Owner security</h2><small>${e(ownerEmail)}</small></div>
  </div>
  <div class="security-check"><div><b>Google Workspace</b><small>Company account</small></div><span>${icon('Check',15)} Verified</span></div>
  <div class="security-check"><div><b>Passkey</b><small>Added ${day(new Date(data.enrolled))}</small></div><span>${icon('Check',15)} Active</span></div>
  <div class="security-check ${pending?'pending':''}">
    <div><b>Account recovery</b><small>${note}</small></div>${btn('recoveryHelp','Guide'+icon('ChevronRight',15),'','link','','aria-label="Open account recovery guide"')}
  </div>
  </div>
  ${pending?`<p role="alert">Unexpected recovery request? <a target="_blank" rel="noopener" href="/login?next=/admin">Verify your current passkey</a> to cancel all requests.</p>`:''}`;
}

function sessionList({sessions,asOf},expanded){
  const now=stamp(asOf);
  const other=sessions.length-1;
  const sub=other?`This browser and ${other} other${other===1?'':'s'}`:'Only this browser';
  return `${toggle('sessions','PanelsTopLeft','Active sessions · '+sessions.length,sub,expanded)}
  <div id="security-sessions">
  <div class="session-heading"><h2>Active sessions <span>${sessions.length}</span></h2>
    ${other?btn('securityEnd','Sign out others','','link','','aria-label="Sign out other sessions"'):''}
  </div>
  <div class="security-sessions">
    ${sessions.map(s=>`<div class="session-row">
      ${glyph('PanelsTopLeft',s.current?'current':'')}
      <div><b>${s.current?'This browser':e(s.browser||'Other browser')}${s.current&&s.browser?' · '+e(s.browser):''}</b>
      <small>Signed in ${when(stamp(s.started),now)}</small>
      ${s.current?'':`<small>Last active ${when(stamp(s.seen),now)}</small>`}</div>
      ${s.current?'<span class="session-now">Current</span>':''}
    </div>`).join('')}
  </div>
  ${other?'':'<small class="session-note">No other active sessions</small>'}</div>`;
}

function timeline(items,asOf){
  const now=stamp(asOf);
  const yesterday=new Date(now);
  yesterday.setDate(now.getDate()-1);
  let previous;
  return items.map(item=>{
    const date=new Date(item.at);
    const label=sameDay(date,now)?'Today':sameDay(date,yesterday)?'Yesterday':day(date);
    const heading=previous===label?'':`<h3>${label}</h3>`;
    previous=label;
    return `${heading}<div class="security-event">
      ${glyph(item.failed?'Info':groupsIcon[item.group],item.failed?'warning':item.group)}
      <div><b>${e(item.title)}</b><small>${e(item.detail)}</small></div>
      <time datetime="${date.toISOString()}" title="${e(date.toLocaleString())}">${clock(date)}</time>
    </div>`;
  }).join('');
}

export function securityDesk({show,dialog,notify,commandError}){
  let root,controller,data,filter='all',days='0';
  const expanded={owner:false,sessions:false};
  function render(){
    document.title='Security & activity · Private administration | Terranode';
    root=$('.hub-grid');
    root.className='security-grid';
    root.innerHTML=`<div class="security-side">
      <section class="card security-account" aria-label="Owner security"><p>Checking account…</p></section>
      <section class="card security-devices" aria-label="Active sessions"><p>Checking sessions…</p></section>
    </div>
    <section class="card security-log" aria-label="Recent activity">
      <div class="security-heading"><h2>Recent activity</h2>
        <select aria-label="Activity period">${options(periods,days)}</select>
      </div>
      <div class="security-filters" role="group" aria-label="Activity type">
        ${groups.map(([id,label])=>btn('securityFilter',label,'','',id,`aria-pressed="${id===filter}"`)).join('')}
      </div>
      <div class="security-feed" tabindex="0" role="region" aria-label="Owner activity history"></div>
      <div class="security-foot"><small role="status"></small><div></div></div>
    </section>`;
    $('select',root).onchange=ev=>{days=ev.target.value;load()};
    data=null;
    load();
  }
  function display(previousCount){
    const feed=$('.security-feed',root);
    const filtered=filter!=='all'||days!=='0';
    const n=data.items.length;
    if(!previousCount){
      $('.security-account',root).innerHTML=ownerSummary(data,expanded.owner);
      $('.security-devices',root).innerHTML=sessionList(data,expanded.sessions);
    }
    $('.security-updated small').textContent='Updated '+clock(stamp(data.asOf));
    feed.innerHTML=n?timeline(data.items,data.asOf):
      `<div class="security-empty">${glyph('History')}<b>${filtered?'No matching activity':'No activity yet'}</b>
      ${filtered?btn('securityReset','Show all activity','','link'):''}</div>`;
    feed.scrollTop=0;
    $('.security-foot small',root).textContent=`${n} event${n===1?'':'s'} · Local time`;
    $('.security-foot div',root).innerHTML=data.next?btn('securityMore','Show older','ArrowDown','link'):'';
    if(previousCount){
      feed.focus({preventScroll:true});
      feed.querySelectorAll('.security-event')[previousCount]?.scrollIntoView({block:'start'});
    }
  }
  async function load(append=false){
    controller?.abort();
    controller=new AbortController();
    const {signal}=controller;
    const params=new URLSearchParams({filter,days});
    if(append)params.set('before',data.next);
    const feed=$('.security-feed',root);
    const message=$('.security-foot small',root);
    message.textContent='Checking activity…';
    $('.security-foot div',root).replaceChildren();
    feed.setAttribute('aria-busy','true');
    if(!append)feed.replaceChildren();
    try{
      const response=await fetch('/admin/security/activity?'+params,{signal});
      if(!response.ok)throw Object.assign(new Error(),{status:response.status});
      const result=await response.json();
      if(signal.aborted||!root.isConnected)return;
      const previousCount=append?data.items.length:0;
      data=append?{...data,items:data.items.concat(result.items),next:result.next}:result;
      display(previousCount);
    }catch(error){
      if(signal.aborted||!root.isConnected)return;
      if(!append||error.status===401){
        data=null;
        $('.security-updated small').textContent='';
        $('.security-account',root).innerHTML='<p>Account status unavailable</p>';
        $('.security-devices',root).innerHTML='<p>Session details unavailable</p>';
        feed.replaceChildren();
      }
      message.textContent='Could not update activity.';
      $('.security-foot div',root).innerHTML=btn(append&&data?'securityMore':'securityRefresh','Retry','RotateCcw','link');
      if(error.status===401)commandError(error);
    }finally{if(!signal.aborted)feed.removeAttribute('aria-busy')}
  }
  async function perform(action,id){
    if(action==='securityToggle'){
      expanded[id]=!expanded[id];
      $('button[aria-controls="security-'+id+'"]',root).setAttribute('aria-expanded',expanded[id]);
      return;
    }
    if(action==='securityRefresh')return load();
    if(action==='securityMore'&&data?.next)return load(true);
    if(action==='securityFilter'||action==='securityReset'){
      filter=action==='securityFilter'?id:'all';
      if(action==='securityReset')$('select',root).value=days='0';
      for(const button of root.querySelectorAll('.security-filters button'))
        button.setAttribute('aria-pressed',button.dataset.id===filter);
      return load();
    }
    if(action==='securityEnd'&&data?.sessions.length>1){
      return show(panel('Sign out other sessions?',
        '<p>This browser will stay signed in. Other active sessions for this staging owner will need Google and the passkey to return. Unsaved changes in those sessions may be lost.</p>',
        btn('close','Cancel')+btn('securityConfirm','Sign out others','','btn primary')));
    }
    if(action==='securityConfirm'&&dialog.open){
      const confirm=$('[data-action="securityConfirm"]',dialog);
      if(!confirm||confirm.disabled)return;
      confirm.disabled=true;
      try{
        const {ended}=await post('/admin/security/end-others',{});
        if(confirm.isConnected)dialog.close();
        if(!root.isConnected)return;
        notify(ended?`Signed out ${ended} other session${ended===1?'':'s'}.`:'No other sessions were active.');
        await load();
      }catch(error){
        if(!root.isConnected)return;
        if(error.status===401)load();
        else commandError(error);
      }
    }
  }
  return {render,perform};
}
