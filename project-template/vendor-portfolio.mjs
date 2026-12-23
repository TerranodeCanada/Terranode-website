import {e,btn,ib,date} from './ui.mjs';
import {arrow,cash,join,label,circle,link,address,day} from './portfolio-parts.mjs';

export function vendorMetrics(totals) {
  const metric=(action,name,value,id='')=>btn(action,`<small>${name}</small><b>${cash(value)}</b>`,'','pf-balance',id);
  return metric('pfTab','Invoiced',totals.invoiced,'invoices')+metric('pfTab','Paid',totals.paid,'payments')+
    metric('pfDue','Outstanding',totals.due);
}

export function vendorCard({p,locked,status,type,progress}) {
  const past=type==='Past';
  const caption=p.archivedOn?'Archived · '+p.archivedOn.slice(0,4):join(status,!past&&progress.done?progress.percent+'%':'');
  const cover=`style="background-image:linear-gradient(0deg,#101f19f7,#14251dbb 40%,#10251e27),var(--hub-cover-${Number(p.cover)})"`;
  return `<div class="vp-card">
    ${btn('pfProject',`<span class="pf-state ${past?'past':''}">${e(caption)}</span>
      ${label(p.name,address(p))}`,'','pf-cover',p.id,cover)}
    ${locked?'':`<div class="vp-controls">${ib('hubManage','Edit assignment on '+p.name,'Pencil',p.id)}
      ${ib('hubPersonPreview','Preview '+p.name,'Eye',p.id)}</div>`}
    ${ib('hubJob','Open '+p.name+' in Projects','ArrowUpRight',p.id,'ib vp-jump')}
  </div>`;
}

export function vendorJob(job,photo,folder='') {
  const {p,status,progress,locked}=job;
  const closed=p.archivedOn?'Archived '+date(p.archivedOn,true):status;
  return `<div class="pf-job">
    <div class="hub-sub">${link('pfClear','All projects','ArrowLeft')}<span class="hub-badge">${e(closed)}</span></div>
    <div class="pf-job-name">${photo(p)}${label(p.name,address(p))}${btn('hubJob','Project details','ArrowUpRight','btn',p.id)}</div>
    <div class="pf-tools">
      ${link('pfScope','Scope of work','FileText')}
      ${progress.count?link('pfSchedule',`Schedule · ${progress.done}/${progress.count} complete`,'CalendarDays'):''}
      ${locked?'':link('hubManage','Edit assignment','Pencil',p.id)+link('hubPersonPreview','Vendor view','Eye',p.id)}
      ${folder}
    </div></div>`;
}

export function invoiceRow(entry,compact) {
  const {p,record:i,due,status,overdue}=entry;
  const hint=join(i.ref,compact?p.name:day(i.date));
  const timing=due?(overdue?'Overdue · ':'Due ')+date(i.due,!compact):'Paid';
  const paid=due&&i.status==='Part paid'?'Part paid · ':'';
  return btn('pfBill',circle('ReceiptText',due?'sand':'')+label(i.label,hint)+
    (compact?'':`<span class="pf-location">${e(p.name)}<small>${cash(i.total)} invoiced</small></span>`)+
    `<span class="pf-end ${due?'due':''}"><b>${cash(due||i.total)}</b><small>${compact?timing:paid+timing}</small></span>`+
    (compact?'':arrow),'','pf-row vp-invoice',entry.index,`title="${e(join(p.name,i.ref,status))}"`);
}

export function paymentRow(item,compact) {
  const hint=compact?join(item.detail,item.p.name):join(item.detail,item.source.status);
  return btn('pfReceipt',circle('Banknote')+label(item.title,hint)+
    (compact?'':`<span class="pf-location">${e(item.p.name)}</span>`)+
    `<span class="pf-end"><b>${cash(item.amount)}</b><small>${day(item.date)}</small></span>`+
    (compact?'':arrow),'','pf-row vp-receipt',item.index);
}

export function vendorReceipt(payment) {
  return `<div class="vp-received">${circle('Banknote')}${label('Payment recorded',day(payment.date))}
    <strong>${cash(payment.amount)}</strong></div>`;
}
