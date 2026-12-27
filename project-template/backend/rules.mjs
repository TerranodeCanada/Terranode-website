import {createHash,randomBytes} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {quoteOptions,projectEdits,categories,filled,quantityFromDimensions,paymentSchedule,totals} from '../model.mjs';
import {templates} from '../intake-data.mjs';
import {approvedChange,billing,invoiceDraft,recordPayment,signed} from '../billing.mjs';
import {vendorInvoice} from '../vendor-data.mjs';
import {directory,changeAddress} from '../access-data.mjs';
import {photoAlbum} from '../hub-data.mjs';

export class Problem extends Error {
  constructor(status,message){super(message);this.status=status}
}
export function requireThat(valid,status=400,message='Check the submitted information.') {
  if(!valid)throw new Problem(status,message);
}
export const token=()=>randomBytes(32).toString('base64url');
export const hash=value=>createHash('sha256').update(value).digest('hex');
export const setupCode=()=>randomBytes(8).toString('hex').toUpperCase().match(/.{4}/g).join('-');
export const invitationDigest=(link,code)=>hash('portal:'+link+':'+code.replace(/[\s-]/g,'').toUpperCase());
export const now=()=>Math.floor(Date.now()/1000);
export const ownerFresh=p=>requireThat(p.authTime>=now()-600,428,'Sign in again to confirm this change.');
export const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Toronto'});
export const actor=u=>u.issuer+'#'+u.subject;
export const forbidden='This account does not have access.';
export const stale='This record changed. Reload the saved copy before continuing.';
export const invalidInvite='This invitation is unavailable for this sign-in. Check the account or request a new link.';

export function checkEstimate(p){
  try{paymentSchedule(0,p.paymentPlan)}catch{throw new Problem(400,'Check the payment milestones and shares.')}
  requireThat(p.summaryOnly===undefined||typeof p.summaryOnly==='boolean');
  const prices=p.optionPrices??{};
  requireThat(typeof prices==='object'&&!Array.isArray(prices)&&Object.keys(prices).every(k=>quoteOptions.includes(k)),
    400,'Check the four option prices.');
  const names=p.optionTitles??{};
  requireThat(typeof names==='object'&&!Array.isArray(names)&&Object.entries(names).every(([k,v])=>
    quoteOptions.includes(k)&&typeof v==='string'&&v.length<=48),400,'Check option names.');
  const number=(value,max=1_000_000,places=4)=>!filled(value)||
    (['number','string'].includes(typeof value)&&String(value).trim()!==''&&Number.isFinite(+value)&&+value>=0&&+value<=max&&+value===Number((+value).toFixed(places)));
  const order=new Set();
  for(const l of p.lines){
    if(l.priceOrder!==undefined){
      requireThat(Number.isSafeInteger(l.priceOrder)&&l.priceOrder>=0&&!order.has(l.priceOrder),400,'Check the estimate order.');
      order.add(l.priceOrder);
    }
    const dims=l.dimensions??[];
    requireThat(Array.isArray(dims)&&dims.length<=4&&dims.every(v=>!filled(v)||number(v)&&+v>0),400,'Check the measurements.');
    const measured=quantityFromDimensions(dims);
    // The field on an older measured line may contain a four-place preview.
    // Canonicalize from the source dimensions instead of trusting that value.
    if(filled(measured))l.qty=measured;
    requireThat(Array.isArray(l.rates)&&l.rates.length===5&&Array.isArray(l.actual)&&l.actual.length===5&&
      typeof l.name==='string'&&typeof l.unit==='string'&&Number.isInteger(l.cat)&&categories[l.cat]&&
      ['Both',...quoteOptions].includes(l.scope)&&typeof l.quote==='boolean'&&
      (filled(measured)||number(l.qty))&&+l.qty>0&&+l.qty<=1_000_000&&number(l.waste,100)&&number(l.pack)&&number(l.fixed,1_000_000,2)&&
      [...l.rates,...l.actual].every(value=>number(value)),400,'Check item quantities, rates and amounts.');
  }
  try{
    // Validate the inactive option too. Incomplete allocations can be saved
    // as work in progress, but can never become an issued quote.
    for(const option of quoteOptions)totals({...p,option});
  }catch{throw new Problem(400,'Check the option prices, measurements and estimate totals.')}
}

function index(items) {
  requireThat(Array.isArray(items));
  const result=new Map();
  for(const item of items){
    requireThat(typeof item?.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(item.id)&&!result.has(item.id));
    result.set(item.id,item);
  }
  return result;
}

// Reproduce each new invoice and append-only payment using the same domain
// functions as the UI. Never trust a new paid flag, tax amount or quote link.
function checkInvoices(saved,next,project,events){
  const immutable=({status,paid,payments,savedAt,savedBy,...fields})=>fields;
  const pending=new Map(saved.map(bill=>[bill.ref,bill]));
  const ordered=[...saved];
  const money=cents=>Number.isSafeInteger(cents)?(cents/100).toFixed(2):'';
  const check=valid=>requireThat(valid,400,'Check the issued invoice, totals and payment history.');
  check(Array.isArray(next)&&new Set(next.map(i=>i.ref)).size===next.length);
  for(const bill of [...next].reverse()){
    let previous=pending.get(bill.ref);
    pending.delete(bill.ref);
    if(!previous){
      if(project){
        check(signed(project));
        const draft=invoiceDraft(billing({...project,invoices:ordered}),{...bill,amount:money(bill.sales)});
        check(!draft.error);
        previous={...draft.bill,payments:[]};
      }else{
        const draft=vendorInvoice({invoices:ordered},{...bill,amount:money(bill.total)});
        check(!draft.error);
        previous=draft.bill;
      }
      ordered.unshift(previous);
      events.push(['invoice.create',bill.ref]);
    }
    check(isDeepStrictEqual(immutable(previous),immutable(bill)));
    const replay=structuredClone(previous);
    const payments=bill.payments||[];
    check(Array.isArray(payments)&&replay.payments.every((entry,i)=>isDeepStrictEqual(entry,payments[i])));
    for(const payment of payments.slice(replay.payments.length)){
      check(recordPayment(replay,payment));
      events.push(['payment.record',bill.ref]);
    }
    check(replay.status===bill.status&&replay.paid===bill.paid);
  }
  check(!pending.size);
}

// The editor may change work and assignments, never identities, access or
// signed documents. Rebuild those fields from the locked database snapshot.
export function editorChanges(before,{contacts,projects,entries}) {
  const events=[];
  const profiles=index(contacts),jobs=index(projects),forms=index(entries);
  const oldJobs=index(before.projects),oldForms=index(before.entries);
  for(const p of before.projects)requireThat(jobs.has(p.id),400,'Archive a project to keep its history.');
  for(const c of before.contacts)requireThat(profiles.get(c.id)?.kind===c.kind);
  for(const r of before.entries)requireThat(r.status==='Draft'||forms.has(r.id));
  for(const r of entries)requireThat(Object.hasOwn(templates,r.type)&&r.fields&&typeof r.fields==='object');
  for(const c of contacts)requireThat(['client','vendor'].includes(c.kind)&&typeof c.name==='string'&&
    c.name.trim()&&Array.isArray(c.people||[]));
  const people=index(directory(contacts));
  const old=index(directory(before.contacts));
  for(const u of old.values())requireThat(people.get(u.id)?.profile.id===u.profile.id);
  for(const {id,email,person} of people.values()){
    const prior=old.get(id)?.person;
    delete person.portalAccount;
    delete person.accessHistory;
    if(prior?.portalAccount)person.portalAccount=structuredClone(prior.portalAccount);
    if(prior?.accessHistory)person.accessHistory=structuredClone(prior.accessHistory);
    changeAddress(person,email);
  }
  const albums=new Set();
  for(const p of projects){
    // Only the separately confirmed owner action can change shared billing.
    p.invoiceProfile=structuredClone(before.invoiceProfile);
    if(p.photoAlbum!==undefined){
      requireThat(p.photoAlbum&&p.photoAlbum===photoAlbum(p.photoAlbum)&&!albums.has(p.photoAlbum),
        400,'Check the project album address. Each project needs its own Google Photos album.');
      albums.add(p.photoAlbum);
    }
    const prev=oldJobs.get(p.id);
    for(const field of ['originalAlbum','portfolioPath','sourceQuote'])
      requireThat(isDeepStrictEqual(prev?.[field],p[field]),400,'Review the original project reference.');
    requireThat(profiles.get(p.clientId)?.kind==='client'&&Array.isArray(p.lines)&&
      Array.isArray(p.activity)&&Array.isArray(p.invoices)&&Array.isArray(p.tasks));
    const {errors}=projectEdits(p,projects,p);
    requireThat(!Object.keys(errors).length,400,Object.values(errors)[0]);
    requireThat(isDeepStrictEqual(p.quotes,prev?.quotes||[]),409,'Saved quotes can only change through a quote action.');
    requireThat(!prev||prev.clientId===p.clientId||!(prev.quotes.length||prev.invoices.length),409,
      'Start a separate project for another client.');
    const approved=prev?.changes||[];
    const changes=p.changes??[];
    requireThat(Array.isArray(changes)&&isDeepStrictEqual(approved,changes.slice(0,approved.length)),400,'Approved changes are permanent.');
    for(const [i,c] of changes.entries()){
      const form=forms.get(c?.id);
      requireThat(form?.type==='change'&&form.status==='Approved'&&form.projectId===p.id&&
        form.clientId===p.clientId&&form.decision?.quote===signed(p)?.ref&&signed(p));
      if(i<approved.length){
        requireThat(isDeepStrictEqual(form,oldForms.get(c.id)));
        continue;
      }
      requireThat(!p.archivedOn&&!['Approved','Declined'].includes(oldForms.get(c.id)?.status));
      const current={...p,changes:changes.slice(0,i),invoices:prev.invoices};
      let expected;
      try{expected=approvedChange(current,form,form.decision)}catch{throw new Problem(400,'Check the change approval, reference and balance.')}
      requireThat(isDeepStrictEqual(c,expected)&&p.lines.some(l=>l.id===form.lineId&&l.entryId===c.id&&l.scope===signed(p).option));
      events.push(['change.approve',p.id+'/'+c.id]);
    }
    checkInvoices(prev?.invoices||[],p.invoices,p,events);
    const vendors=index(p.vendors||[]);
    for(const v of prev?.vendors||[])requireThat(vendors.has(v.id));
    const tasks=index(p.tasks);
    index(p.lines);
    for(const t of tasks.values())requireThat(typeof t.name==='string'&&typeof t.start==='string'&&typeof t.end==='string');
    checkEstimate(p);
    if(!!p.archivedOn!==!!prev?.archivedOn)events.push([p.archivedOn?'project.archive':'project.reopen',p.id]);
    for(const v of vendors.values()){
      requireThat(profiles.get(v.id)?.kind==='vendor'&&Array.isArray(v.taskIds)&&v.taskIds.every(id=>tasks.has(id)));
      const previous=prev?.vendors?.find(x=>x.id===v.id);
      if(previous?.portalGrants?.length&&!isDeepStrictEqual(previous.taskIds,v.taskIds))
        events.push(['assignment.change',p.id+'/'+v.id]);
      checkInvoices(previous?.invoices||[],v.invoices||[],null,events);
      delete v.portalGrants;
    }
    delete p.portalGrants;
  }
  const ended=[];
  for(const p of before.projects){
    const next=jobs.get(p.id);
    for(const target of [p,...(p.vendors||[])]){
      const dest=target===p?(next.clientId===p.clientId?next:null):next.vendors?.find(v=>v.id===target.id&&v.active===true);
      for(const g of target.portalGrants||[]){
        const u=people.get(g.person);
        if(!next.archivedOn&&dest&&u?.person.portalAccount?.id===g.account){
          (dest.portalGrants??=[]).push(g);
        }else{
          ended.push({account:g.account,project:p.id});
          if(u?.person.portalAccount)(u.person.accessHistory??=[]).unshift({
            label:'Project access ended',detail:p.name,day:today(),actor:'Terranode'});
        }
      }
    }
  }
  const revoked=[...old.values()].filter(u=>u.person.portalAccount&&!people.get(u.id).person.portalAccount)
    .map(u=>u.person.portalAccount.id);
  return {data:{contacts,projects,entries},ended,revoked,events};
}
