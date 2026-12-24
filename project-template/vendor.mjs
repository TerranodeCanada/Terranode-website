import {home,memberNav} from './backend/site-nav.mjs';
import wordmark from '../dist/terranode-logo-horizontal.svg';
import {e,icon,btn,money,date,covers,tag} from './ui.mjs';
import {iso} from './model.mjs';
import {balance,paidAmount} from './billing.mjs';
import {clientProgress} from './client-data.mjs';
import {heading,control,record,none,range,taskList} from './documents.mjs';

import {vendorBillTo} from './vendor-data.mjs';
export {vendorBillTo};
const cash=n=>money(n,true);
const picture=p=>Number.isInteger(p.cover)?'var(--site-'+p.cover+')':'none';
const link=(sample,action,index,label,arrow='ArrowUpRight')=>
  control(sample,action,index,label+icon(arrow,16),'link');
const directions=p=>p.notes||'No site instructions yet.';
const invoiceStatus=i=>balance(i)&&i.due<iso()?'Overdue':i.status;

// Multiple project thumbnails and covers can share a single copy of each image.
export function vendorPhotos(list) {
  const images=new Set(list.map(p=>p.cover));
  return `<style>:root{${[...images].filter(n=>Number.isInteger(n)&&covers[n]).map(n=>
    `--site-${n}:url("${covers[n]}");`).join('')}}</style>`;
}

function header(name,mode) {
  const sample=mode==='sample',portal=mode==='portal';
  const company=`<div class="vendor-company">${icon('Building2',18)}<div><b>${e(name)}</b>
    ${!portal&&mode!=='preview'?'<small>Read-only sample</small>':''}</div></div>`;
  return `<header class="portal-nav"><div>
    ${portal?home(e(wordmark))+memberNav(true):`<img src="${e(wordmark)}" alt="Terranode"><span>Vendor ${portal||sample?'portal':'preview'}</span>`}
    ${name?company:''}
    ${portal?btn('signOut','Sign out','ArrowLeft','btn portal-exit'):sample?'':btn('saved','','','link','','id="saved"')+
      (mode==='preview'&&name?btn('manageVendors','<span>Manage</span>','UsersRound','btn vendor-manage','','aria-label="Manage vendors" title="Manage vendors"'):'')+
      btn('vendor','<span>Exit preview</span>','ArrowLeft','btn portal-exit','','aria-label="Exit vendor view" title="Exit vendor view"')}
  </div></header>`;
}

export function noVendors(p) {
  return `<div class="portal vendor">${header('','preview')}
    <main><section class="project-cover">
      <img src="${covers[p.cover]}" alt=""><div class="portal-title"><div class="eyebrow">${e(p.code)}</div>
      <h1 tabindex="-1">${e(p.name)}</h1><div class="portal-meta">${icon('MapPin',16)}${e(p.site)}</div></div></section>
      <section class="card empty vendor-empty">${icon('UsersRound',32)}<h2>No vendors assigned yet</h2>
      <p>Choose a vendor, describe the work and select the schedule tasks they should see.</p>
      ${btn('assignVendor','Assign vendor','Plus','btn primary')}
      ${btn('vendorExample','Explore a sample with three projects'+icon('ArrowUpRight',15),'','link')}</section></main></div>`;
}

export function projectList(list,index,sample) {
  return `<div class="vendor vendor-projects">${list.map((p,i)=>{
    const content=`<span class="vendor-thumb" style="background-image:${picture(p)}"></span>
      <span><b>${e(p.name)}</b><small>${e(p.site)}</small><span class="job-phase">${tag(p.phase)}</span></span>
      ${icon(i===index?'Check':'ChevronRight',17)}`;
    if(i===index)return `<div class="vendor-job" aria-current="true">${content}</div>`;
    return control(sample,'vendorProject',i,content,'vendor-job');
  }).join('')}</div>`;
}

function banner(p,index,count,plan,sample) {
  return `<section class="project-cover" style="background-image:${picture(p)}" aria-label="Selected project">
    <div class="portal-title">
      <div class="eyebrow">${e(p.code)}<span class="phase"><i></i>${e(p.phase)}</span>
        ${count>1?control(sample,'vendorProjects',index,`My projects (${count})${icon('ChevronDown',16)}`,'vendor-picker'):''}</div>
      <h1 tabindex="-1">${e(p.name)}</h1>
      <div class="portal-meta"><span>${icon('MapPin',16)}${e(p.site)}</span>
        ${plan.count?`<span class="work-dates">${icon('CalendarRange',16)}${range(plan.start,plan.finish,true)}</span>`:''}
        ${p.notes?control(sample,'vendorScope',index,'Site instructions'+icon('ChevronRight',14),'vendor-note-link'):''}</div>
    </div>
    ${p.notes?control(sample,'vendorScope',index,`<b>${icon('Truck',18)}Site instructions${icon('ArrowUpRight',16)}</b>
      <span>${e(p.notes)}</span>`,'site-note'):''}
  </section>`;
}

function scopeLines(p,all=false) {
  const items=p.scope.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  return `<ul class="vendor-lines">${items.slice(0,all?items.length:3).map(s=>`<li>${e(s)}</li>`).join('')}</ul>`;
}

export function scopeDetail(p) {
  return `<article class="vendor-detail"><small>${e(p.code)} · ${e(p.site)}</small><h2>${e(p.name)}</h2>
    <h3>Scope of work</h3>${scopeLines(p,true)}
    <h3>Site instructions</h3><p>${e(directions(p))}</p></article>`;
}

function work(p,index,sample,plan) {
  const first=Math.max(0,Math.min(plan.count-5,p.tasks.indexOf(plan.focus[0])-1));
  return `<div class="vendor-work">
    <section class="card vendor-scope">
      ${heading('FileText','Scope of work',link(sample,'vendorScope',index,'Full scope'))}
      ${scopeLines(p)}
    </section>
    <section class="card vendor-schedule">
      ${heading('CalendarDays','Schedule',plan.count?link(sample,'vendorSchedule',index,'Full schedule'):'')}
      ${plan.count?taskList(p.tasks.slice(first,first+5))+taskList(plan.focus):
        none('Dates will appear when work is scheduled.')}
    </section>
  </div>`;
}

function invoices(p,index,sample) {
  const bills=p.invoices.map((bill,j)=>{
    const left=balance(bill);
    const detail=left?'Due '+date(bill.due,true):bill.paid?'Paid '+date(bill.paid,true):'Issued '+date(bill.date,true);
    return record(sample,'vendorBill',index+'-'+j,bill.label,bill.ref+' · '+detail,invoiceStatus(bill),left||bill.total);
  });
  return `<section class="card vendor-invoices">
    ${heading('ReceiptText','Invoices',bills.length?`<small>${bills.length}</small>`:'')}
    ${bills.length?`<div class="portal-balance">
      <div><span>Owed to you</span><strong>${cash(p.due)}</strong></div>
      <div><span>Received</span><strong>${cash(p.paid)}</strong></div></div>
      ${bills.slice(0,2).join('')}
      ${bills.length===3?`<div class="vendor-third">${bills[2]}</div>`:''}
      ${bills.length>2?`<details class="portal-more"><summary>${icon('ChevronDown',16)}<span>Show ${bills.length-2} more</span><span>Show fewer</span></summary>${bills.slice(2).join('')}</details>`:''}
      <div class="vendor-total"><span>Total invoiced · CAD</span><b>${cash(p.paid+p.due)}</b></div>`:
      `<div class="vendor-none">${icon('ReceiptText',30)}<b>No invoices yet</b><p>Address invoices to ${e(vendorBillTo)}.</p></div>`}
  </section>`;
}

export function vendorBill(p,i,admin=false) {
  const pair=(title,value)=>`<div><span>${title}</span><b>${cash(value)}</b></div>`;
  return `<article class="proposal invoice-paper">
    <div class="proposal-brand"><img src="${e(wordmark)}" alt="Terranode">
      <div><b>Vendor invoice</b><span>${e(i.ref)}</span></div></div>
    <div class="proposal-title"><h2>${e(p.name)}</h2>${tag(invoiceStatus(i))}</div>
    <div class="proposal-place">${e(p.code)} · ${e(p.site)}</div>
    <dl class="proposal-info"><div><dt>From</dt><dd>${e(p.vendor)}</dd></div>
      <div><dt>Bill to</dt><dd>${e(vendorBillTo)}</dd></div>
      <div><dt>Invoice date</dt><dd>${date(i.date,true)}</dd></div>
      <div><dt>Due date</dt><dd>${date(i.due,true)}</dd></div></dl>
    <div class="bill-work"><span>${e(i.label)}</span><b>${cash(i.total)}</b></div>
    <div class="proposal-end"><div class="proposal-sums">
      ${pair('Invoice total',i.total)}
      ${i.payments.map(r=>pair((admin?'Paid ':'Received ')+date(r.date,true),-r.amount)).join('')||
        (paidAmount(i)?pair(admin?'Paid':'Received',-paidAmount(i)):'')}
      ${pair(admin?'Balance due (CAD)':'Owed to you (CAD)',balance(i))}</div>
      <small>${e(p.vendor)}<span>Invoice summary · Sample</span></small></div>
  </article>`;
}

export function vendorView(list,index,mode) {
  const p=list[index],sample=mode==='sample';
  const plan=clientProgress(p.tasks);
  return `<div class="portal vendor vendor-dashboard" id="vendorProject-${index}" tabindex="-1">
    ${header(p.vendor,mode)}
    <main>${banner(p,index,list.length,plan,sample)}
      <div class="vendor-grid">
        <section class="card vendor-jobs">
          ${heading('FolderKanban','My projects',`<small>${list.length}</small>`)}
          ${projectList(list,index,sample)}
        </section>
        ${work(p,index,sample,plan)}${p.invoices?invoices(p,index,sample):''}
      </div>
    </main></div>`;
}
