import {openDeal,torontoDate} from './outreach-model.mjs';
import {shift} from '../model.mjs';

const elapsed=(today,start)=>Math.max(0,Math.round((Date.parse(today)-Date.parse(start))/86400000));
export const jobId=d=>d.project||d.proposalJob;
export const nextDay=d=>d.nextDate||(d.stage==='Discovery'&&d.discovery)||'';
export const approved=d=>d.offers?.find(q=>q.status==='Accepted');
export const waiting=d=>!!d.offers?.some(q=>q.status==='Pending');
export const stageAge=(d,today)=>d.stageSince?elapsed(today,d.stageSince):null;
export const dueNow=(d,today)=>openDeal(d)&&!!nextDay(d)&&nextDay(d)<=today;
export const needsReview=(d,today)=>d.stage==='Awarded'&&!d.project||openDeal(d)&&(
  dueNow(d,today)||!!approved(d)||!waiting(d)&&d.offers?.some(q=>q.status==='Expired')||
  !nextDay(d)&&stageAge(d,today)>=14);
export function matchesForJob(data,d){
  if(!d.client)return [];
  const used=new Set(data.deals.filter(other=>other.id!==d.id).map(jobId));
  return data.projects.filter(job=>job.client===d.client&&!used.has(job.id)&&(!jobId(d)||job.id===jobId(d)));
}

// Count real events in Toronto weeks. A revised quote or a group of options
// is one proposal per job per week. Referrals keep their original partner.
export function weekSummary(data,today,offset=0){
  const monday=shift(today,-((new Date(today+'T12:00Z').getUTCDay()+6)%7)+offset*7);
  const end=shift(monday,6);
  const inWeek=date=>date>=monday&&date<=end&&date<=today;
  const contacts=new Map(data.leads.map(r=>[r.id,r]));
  const deals=new Map(data.deals.map(d=>[d.id,d]));
  const linked=new Map(data.deals.filter(jobId).map(d=>[jobId(d),d]));
  const sources=new Map();
  function add(source,kind,row){
    if(!sources.has(source))sources.set(source,{source,inquiries:[],visits:[],proposals:[],awards:[]});
    const list=sources.get(source)[kind];
    if(!list.some(r=>r.id===row.id))list.push(row);
  }
  function source(d){
    if(!d)return 'Project only';
    if(d.referral)return 'Referral';
    const r=contacts.get(d.relationship);
    return d.source||(r?.inquiry?'Website':r?.origin||'Direct');
  }
  for(const q of data.inquiries)if(q.created_at&&inWeek(torontoDate(q.created_at)))
    add('Website','inquiries',{id:q.id,name:q.name||'Website inquiry',inquiry:true});
  for(const d of data.deals){
    if(d.created_at&&inWeek(torontoDate(d.created_at))&&source(d)!=='Website')add(source(d),'inquiries',d);
    if(d.awarded&&d.stage==='Awarded'&&inWeek(d.awarded))add(source(d),'awards',d);
  }
  for(const event of data.milestones||[]){
    if(!inWeek(event.date))continue;
    if(event.visit){
      const d=deals.get(event.visit);
      if(d)add(source(d),'visits',d);
    }else{
      const d=linked.get(event.job);
      add(source(d),'proposals',d||{id:event.job,name:event.name,projectOnly:true});
    }
  }
  return {monday,end,rows:[...sources.values()].sort((a,b)=>a.source.localeCompare(b.source))};
}

export function referralTotals(jobs){
  const referrals=jobs.filter(d=>d.referral);
  const awards=referrals.filter(d=>d.stage==='Awarded');
  const signed=awards.map(approved).filter(q=>Number.isSafeInteger(q?.total));
  return {count:referrals.length,won:awards.length,known:signed.length,total:signed.reduce((n,q)=>n+q.total,0)};
}
