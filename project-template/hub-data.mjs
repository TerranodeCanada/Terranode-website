import {iso,uid,blankProject,projectEdits,sum} from './model.mjs';
import {balance} from './billing.mjs';
import {activeVendors,assignmentState} from './vendor-data.mjs';
import {changeAddress,directory,endGrants} from './access-data.mjs';

export const normalize=value=>String(value||'').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
export const clients=contacts=>contacts.filter(c=>c.kind==='client');
export const vendorContacts=contacts=>contacts.filter(c=>c.kind==='vendor');

// Keep only the private album path. Never retain account indexes, sharing
// keys, shortened URLs, searches or links to the owner's entire library.
export function photoAlbum(raw){
  if(typeof raw!=='string')return '';
  const match=/^https:\/\/photos\.google\.com\/(?:u\/\d+\/)?album\/([a-zA-Z0-9_-]{12,200})\/?$/.exec(raw.trim());
  return match?'https://photos.google.com/album/'+match[1]:'';
}
export function albumError(projects,project,value){
  if(!value)return '';
  const url=photoAlbum(value);
  if(!url)return 'Paste the address of an open album from photos.google.com. Shared links are not supported.';
  if(projects.some(p=>p.id!==project.id&&photoAlbum(p.photoAlbum)===url))return 'This album is already linked to another project.';
  return '';
}

// Legacy projects have a client label but no identity. Keep namesakes separate
// until an administrator explicitly chooses the same profile on both jobs.
export function reconcileContacts(projects,contacts) {
  const known=new Set(contacts.map(c=>c.id));
  const add=(id,kind,name)=>{
    if(!known.has(id)){
      known.add(id);
      contacts.push({id,kind,name});
    }
  };
  for(const p of projects){
    p.clientId||='client-'+p.id;
    add(p.clientId,'client',p.client);
    for(const v of p.vendors||[])add(v.id,'vendor',v.name);
  }
}

export function linkedJobs(projects,person) {
  return projects.filter(p=>person.kind==='client'?p.clientId===person.id:
    activeVendors(p).some(v=>v.id===person.id));
}

// Keep a stable profile ID when correcting a name. Only live display
// labels change. Saved quotes, invoices and closed jobs keep their copies.
export function renameProfile(projects,person,name) {
  person.name=name;
  for(const p of projects){
    if(p.archivedOn)continue;
    if(person.kind==='client'&&p.clientId===person.id)p.client=name;
    if(person.kind==='vendor')for(const v of p.vendors||[])if(v.id===person.id)v.name=name;
  }
}

export function saveContact(projects,contacts,kind,id,fields) {
  const existing=contacts.find(c=>c.id===id&&c.kind===kind);
  const values={};
  for(const key of ['name','contact','phone','email','notes','followUp','next',...(kind==='vendor'?['trade','region']:[])])
    values[key]=String(fields[key]??'').trim();
  if(!values.name||values.name.length>(kind==='vendor'?80:70))return {error:'Enter a valid name.'};
  if(values.followUp&&!values.next)return {error:'Describe the follow-up before setting a date.'};
  const duplicate=contacts.find(c=>c.kind===kind&&c!==existing&&(
    (values.email&&normalize(c.email)===normalize(values.email))||
    (normalize(c.name)===normalize(values.name)&&(!values.email||!c.email||kind==='vendor'))));
  if(duplicate&&(values.name!==existing?.name||values.email!==existing?.email))
    return {error:'A profile for '+duplicate.name+' already exists. Check its details first.'};
  const person=existing||{id:uid(),kind};
  changeAddress(person,values.email);
  Object.assign(person,values);
  if(!existing)contacts.push(person);
  renameProfile(projects,person,values.name);
  return {person};
}

export function nextCode(projects) {
  const number=projects.reduce((n,p)=>Math.max(n,Number(/^PRJ-(\d{1,9})$/i.exec(p.code)?.[1]||0)),0)+1;
  return 'PRJ-'+String(number).padStart(4,'0');
}

export function saveProject(projects,contacts,fields,current) {
  if(current?.archivedOn)return {error:'Reopen this project before editing it.'};
  const item=current||blankProject();
  const client=clients(contacts).find(c=>c.id===fields.clientId);
  if(fields.clientId&&!client)return {error:'Choose a client from the directory.'};
  const {values,errors}=projectEdits({...item,...fields,client:client?.name||fields.client},projects,current);
  if(Object.keys(errors).length)return {error:Object.values(errors)[0]};
  if(!client&&clients(contacts).some(c=>normalize(c.name)===normalize(values.client)))
    return {error:'Select this existing client from the list to reuse their profile.'};
  // Only a new profile can take an address here. Selecting an existing
  // profile never changes its email, invitations or access.
  const email=client?'':String(fields.clientEmail||'').trim().toLowerCase();
  if(email&&(email.length>160||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))
    return {error:'Enter a valid client email or leave it blank.'};
  if(email&&directory(clients(contacts)).some(u=>u.email===email))
    return {error:'This email is already on a client profile. Select that client or check the address.'};
  const owner=contacts.find(c=>c.id===current?.clientId);
  const hasRecords=[...(owner?.documents||[]),...(owner?.journal||[])].some(r=>r.projectId===item.id);
  if(current?.clientId!==client?.id&&current&&(item.quotes.length||item.invoices.length||hasRecords))
    return {error:'This project has saved client documents. Create a separate project for another client.'};
  const folder=String(fields.folder??item.folder??'').trim();
  const folderId=folder.match(/^(?:https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/)?([a-zA-Z0-9_-]{10,150})\/?(?:\?[^\s]*)?$/)?.[1];
  if(folder&&!folderId)return {error:'Use a Google Drive folder link or folder ID.'};
  if(current&&current.clientId!==client?.id)endGrants(item,contacts,'Client reassigned',item.name);
  Object.assign(item,values,{clientId:client?.id||uid(),lead:fields.lead??item.lead??'',folder:folderId||''});
  if(!current)projects.unshift(item);
  reconcileContacts([item],contacts);
  if(email)contacts.find(c=>c.id===item.clientId).email=email;
  return {item};
}

export function archiveProject(p,contacts,summary) {
  const day=iso();
  for(const v of activeVendors(p)){
    (v.history??=[]).unshift({date:day,title:p.archivedOn?'Project reopened':'Project archived'});
  }
  if(p.archivedOn){
    delete p.archivedOn;
    p.client=contacts.find(x=>x.id===p.clientId)?.name||p.client;
    for(const v of p.vendors||[])v.name=contacts.find(x=>x.id===v.id)?.name||v.name;
    p.activity.unshift({date:day,label:'Project reopened'});
  }else{
    for(const target of [p,...(p.vendors||[])])endGrants(target,contacts,'Access ended on archive',p.name);
    p.archivedOn=day;
    p.closeout=summary.trim();
    p.activity.unshift({date:day,label:'Project archived'+(p.closeout?' · '+p.closeout:'')});
  }
}

// Each row and its detail pane use the same next action and balances.
export function projectSummary(p,today=iso()) {
  const open=p.tasks.filter(t=>t.status!=='Complete').sort((a,b)=>a.end.localeCompare(b.end));
  const next=open[0];
  const paidOff=i=>!balance(i);
  const invoices=p.invoices.filter(i=>!paidOff(i)).sort((a,b)=>a.due.localeCompare(b.due));
  const vendors=activeVendors(p);
  const vendorBills=vendors.flatMap(v=>(v.invoices||[]).filter(i=>!paidOff(i)).map(i=>({bill:i,id:v.id})))
    .sort((a,b)=>a.bill.due.localeCompare(b.bill.due));
  const pending=p.quotes.find(q=>q.status==='Pending');
  const quote=pending||p.quotes.find(q=>q.status==='Accepted')||p.quotes[0];
  const due=sum(invoices,balance);
  const owing=sum(vendorBills,r=>balance(r.bill));
  const done=p.tasks.length-open.length;
  const progress=p.tasks.length?Math.min(open.length?99:100,Math.round(100*done/p.tasks.length)):null;
  const alerts=[];
  if(next&&next.end<today)alerts.push({title:'Task overdue',when:next.end,page:'Schedule',ref:next.id,detail:next.name});
  if(invoices[0]?.due<today)alerts.push({title:'Invoice overdue',when:invoices[0].due,page:'Invoices',ref:invoices[0].ref,detail:invoices[0].ref});
  if(vendorBills[0]?.bill.due<today)alerts.push({title:'Vendor payment due',when:vendorBills[0].bill.due,page:'Vendor',ref:vendorBills[0].id,detail:vendorBills[0].bill.ref});
  alerts.sort((a,b)=>a.when.localeCompare(b.when));
  if(p.phase==='On hold')alerts.push({title:'On hold',page:'Project settings'});
  if(pending)alerts.push({title:'Quote pending',page:'Quotes',ref:pending.ref});
  return {item:p,open,next,invoices,quote,due,owing,vendors,progress,done,alerts};
}

export function contactSummary(projects,person,today=iso()) {
  const linked=linkedJobs(projects,person);
  const jobs=person.kind==='vendor'?projects.filter(p=>p.vendors?.some(v=>v.id===person.id)):linked;
  const live=linked.filter(p=>!p.archivedOn);
  return {item:person,jobs,live,alerts:person.followUp&&person.followUp<=today?[{title:person.next,when:person.followUp}]:[]};
}

export function hubMatches(row,query) {
  if(!query?.trim())return true;
  const {item:x,jobs,vendors}=row;
  const words=normalize(query).split(/\s+/);
  const jobTerms=p=>{
    const base=[p.name,p.code,p.site,p.phase,p.archivedOn];
    if(x.kind==='vendor'){
      const v=p.vendors.find(v=>v.id===x.id);
      const {type,status}=assignmentState(p,v);
      return [...base,type,status,...(v.invoices||[]).flatMap(i=>[i.ref,i.label,i.date,i.paid,i.status])];
    }
    return [...base,p.archivedOn?'Archived':'Current',...p.tasks.flatMap(t=>[t.start,t.end]),
      ...p.activity.map(a=>a.date),...p.quotes.map(q=>q.ref),...p.invoices.map(i=>i.ref)];
  };
  const refs=x.kind?[]:[...x.quotes,...x.invoices].map(doc=>doc.ref);
  const text=normalize([x.name,x.site,x.code,x.lead,x.phase,x.client,x.contact,x.trade,x.region,x.email,x.phone,x.next,
    ...(x.people||[]).flatMap(c=>[c.name,c.role,c.email,c.phone]),
    ...refs,...(jobs||[]).flatMap(jobTerms),
    ...(vendors||[]).map(v=>v.name)].filter(Boolean).join(' '));
  return words.every(word=>text.includes(word));
}
