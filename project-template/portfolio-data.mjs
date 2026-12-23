import {iso,uid,sum} from './model.mjs';
import {balance,validDate} from './billing.mjs';
import {normalize,linkedJobs} from './hub-data.mjs';
import {clientProject,clientProgress} from './client-data.mjs';
import {templates,entryTitle,allFields} from './intake-data.mjs';

export const linkTypes=['Agreement','Drawing','Permit','Warranty','Handover','Other'];

// Store a file link, never an embed, arbitrary redirect or access token.
export function driveFile(value) {
  const file=/^https:\/\/(drive\.google\.com\/file|docs\.google\.com\/(?:document|spreadsheets|presentation|drawings))\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{10,180})(?:\/(?:view|edit|preview|copy)?)?(?:[?#][^\s]*)?$/.exec(value);
  if(!file)return '';
  return 'https://'+file[1]+'/d/'+file[2]+(file[1]==='drive.google.com/file'?'/view':'/edit');
}

export function addRecord(client,projects,kind,fields) {
  const vendor=client?.kind==='vendor'&&kind==='note';
  if(!client?.id||(!vendor&&client.kind!=='client'))return {error:'Select a profile.'};
  const {projectId='',date}=fields;
  if(projectId&&!projects.some(p=>p.id===projectId&&!p.archivedOn&&
    (vendor?p.vendors?.some(v=>v.id===client.id&&v.active===true):p.clientId===client.id)))
    return {error:'Choose a current project for this profile.'};
  if(!validDate(date)||date>iso())return {error:'Choose today or an earlier date.'};
  const item={id:uid(),projectId,date};
  if(kind==='note'){
    const text=fields.text?.trim();
    if(!text||text.length>2000)return {error:'Enter a note of up to 2,000 characters.'};
    (client.journal??=[]).unshift({...item,text});
  }else if(kind==='link'){
    const url=driveFile(fields.url),title=fields.title?.trim(),type=fields.type;
    if(!url)return {error:'Paste a Google Drive file, Doc, Sheet, Slide or Drawing link.'};
    if(!title||title.length>120||!linkTypes.includes(type))return {error:'Enter a title and choose a document type.'};
    if(client.documents?.some(d=>d.url===url&&d.projectId===projectId))return {error:'This file is already linked here.'};
    (client.documents??=[]).unshift({...item,type,title,url});
  }else return {error:'Choose a note or document.'};
  return {id:item.id};
}

const newest=(a,b)=>b.date.localeCompare(a.date);
const yearOf=day=>day?.slice(0,4);

// Rebuild this private index from the selected identity each time its profile
// opens. A document reference is unique only within its own project.
export function portfolioData(client,projects,entries) {
  const jobs=[],documents=[],history=[];
  if(!client?.id||client.kind!=='client')return {jobs,documents,history,due:0};
  const byId=new Map(linkedJobs(projects,client).map(p=>[p.id,p]));
  const belongs=item=>!item.projectId||byId.has(item.projectId);
  const event=(p,date,type,title,detail='',source=null,amount)=>history.push({p,date:date||'',type,title,detail,source,amount});
  const logs=new Map([...byId.keys()].map(id=>[id,new Set()]));
  function file(p,date,type,title,record,status='',due=0) {
    const doc={p,date,type,title,record,status,due};
    documents.push(doc);
    return doc;
  }

  for(const note of client.journal||[]){
    if(belongs(note))event(byId.get(note.projectId),note.date,'Note',note.text);
  }
  for(const d of client.documents||[]){
    const url=driveFile(d.url);
    if(!belongs(d)||!url)continue;
    const p=byId.get(d.projectId);
    const doc=file(p,d.date,d.type,d.title,{url});
    event(p,d.date,'Document',d.title,d.type,doc);
  }
  for(const r of entries){
    if(r.clientId!==client.id||!belongs(r)||r.status==='Draft'||!templates[r.type]||r.type==='vendor')continue;
    const p=byId.get(r.projectId),type=templates[r.type].title,title=entryTitle(r);
    const form={form:r};
    // A saved form also leaves a short activity label. Show its full record once.
    const log=logs.get(p?.id);
    log?.add(r.submitted+' '+type+(templates[r.type].log?' saved':' submitted'));
    if(r.completed)event(p,r.completed,'Follow-up','Follow-up completed',r.fields.next,form);
    if(r.decision){
      if(r.status==='Declined')log?.add(r.decision.date+' '+type+' declined');
      if(r.status==='Approved')log?.add(r.decision.date+' '+type+' approved · '+(r.decision.label||r.fields.item?.split('\n')[0].slice(0,100)));
      const source=r.type==='change'&&r.status==='Approved'?file(p,r.decision.date,'Change',title,form,r.status):form;
      event(p,r.decision.date,'Decision',type+' · '+r.status,title,source);
    }
    event(p,r.fields.date||r.submitted,type,title,r.fields.method||r.fields.author,form);
  }

  for(const p of byId.values()){
    const view=clientProject(p);
    const progress=clientProgress(view.tasks);
    const represented=new Set();
    for(const i of view.invoices){
      const due=balance(i);
      const doc=file(p,i.date,'Invoice',i.label||i.ref,i,i.status,due);
      const payments=i.payments.length?i.payments:i.paid?[{date:i.paid,amount:i.total}]:[];
      for(const receipt of payments){
        event(p,receipt.date,'Payment','Payment received',i.ref,doc,receipt.amount);
      }
      event(p,i.date,'Invoice','Invoice issued',i.ref,doc);
      represented.add('Saved '+i.ref);
    }
    for(const q of view.quotes){
      const doc=file(p,q.date,'Quote',q.option+' quote',q,q.status);
      if(q.decided){
        event(p,q.decided,'Decision','Quote '+q.status.toLowerCase(),q.ref,doc);
        represented.add('Quote '+q.status.toLowerCase()+' · '+q.ref);
      }
      event(p,q.date,'Quote','Quote issued',q.ref,doc);
      represented.add('Saved '+q.ref);
    }
    if(p.archivedOn){
      const summary=p.closeout||'No closeout notes recorded.';
      const doc=file(p,p.archivedOn,'Closeout','Closeout summary',{summary});
      event(p,p.archivedOn,'Project','Project archived',summary,doc);
    }
    for(const a of p.activity){
      if(represented.has(a.label)||logs.get(p.id).has(a.date+' '+a.label))continue;
      if(p.archivedOn===a.date&&a.label==='Project archived'+(p.closeout?' · '+p.closeout:''))continue;
      if(a.label.startsWith('Payment recorded · ')&&view.invoices.some(i=>i.payments.length&&a.label.endsWith(' · '+i.ref)))continue;
      event(p,a.date,'Project',a.label);
    }
    jobs.push({p,progress,due:view.due,type:p.archivedOn?'Archived':'Current',status:p.phase});
  }
  history.sort(newest);
  documents.sort(newest);
  const years=new Map(jobs.map(({p})=>[p.id,new Set(p.tasks.flatMap(t=>[yearOf(t.start),yearOf(t.end)]))]));
  for(const h of history)if(h.p&&h.date)years.get(h.p.id).add(yearOf(h.date));
  for(const job of jobs)job.years=[...years.get(job.p.id)].filter(Boolean);
  jobs.sort((a,b)=>Number(!!a.p.archivedOn)-Number(!!b.p.archivedOn)||(b.p.archivedOn||'').localeCompare(a.p.archivedOn||''));
  return {jobs,documents,history,due:sum(jobs,job=>job.due)};
}

export function matchesRecord(item,{project,query,type,year}) {
  const {p,record}=item;
  if(project&&p?.id!==project)return false;
  if(year&&!(item.years||[yearOf(item.date)]).includes(year))return false;
  if(type&&(type==='Outstanding'?!item.due:type==='Overdue'?!item.overdue:item.type!==type))return false;
  if(!query)return true;
  const form=item.source?.form||item.source?.record?.form||record?.form;
  const answers=form?allFields(form.type).filter(f=>f.type!=='project').map(f=>form.fields[f.key]):[];
  const text=normalize([p?.name,p?.site,p?.code,p?.phase,p?.archivedOn?'Archived':'',item.type,item.title,item.detail,
    item.status,item.date,...(item.years||[]),record?.ref,record?.site,record?.client,record?.summary,item.source?.title,
    item.source?.record?.ref,item.years&&p?.scope,
    ...answers,form?.decision?.evidence,form?.decision?.reason].filter(Boolean).join(' '));
  return normalize(query).split(/\s+/).every(word=>text.includes(word));
}
