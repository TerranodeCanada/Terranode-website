// Field definitions follow the six Operations System response tabs. Record
// links use Hub identities, never a free-text match on a name or address.
import {blankLine,iso,uid,shift,totals,editActual,buckets,planningOption} from './model.mjs';
import {validDate,readAmount,signed,approvedChange,billing} from './billing.mjs';
import {normalize,nextCode,saveProject,saveContact} from './hub-data.mjs';

const field=(key,label,type='text',extra={})=>({key,label,type,required:true,...extra});
const optional=(key,label,type,extra)=>field(key,label,type,{...extra,required:false});
const paragraph=(key,label,required=true)=>field(key,label,'area',{wide:true,required});
const date=(key,label)=>field(key,label,'date',{past:true});
const project=field('projectId','Project','project',{wide:true});
const author=label=>field('author',label);
const consent=label=>field('consent',label,'checkbox',{wide:true});
const pick=(key,label,choices,required=false)=>field(key,label,'select',{choices,required});

export const templates={
  enquiry:{title:'Project enquiry',icon:'FolderPlus',hint:'Meet a new client or start another project',action:'Send to review',person:'client',
    fields:[
      field('name','Contact name','text',{max:70}),field('email','Email address','email'),
      optional('phone','Phone number','tel'),optional('company','Company or organization','text',{max:70}),
      pick('space','Type of space',['Residential renovation or improvement','Restaurant / hospitality buildout','Commercial / retail renovation','Commercial kitchen','Design + project coordination','Other / not sure'],true),
      field('location','Project location','text',{max:100}),
      paragraph('idea','What would you like to create or improve?'),
      consent('The client has given Terranode permission to contact them about this enquiry.')
    ],more:'Planning, budget & reply preferences',extras:[
      pick('stage','Planning stage',['Other / not sure','Early planning','Site secured','Design underway','Permits / landlord review','Ready to build','Existing space in operation']),
      pick('budget','Budget range',['Not sure','Under CAD 50,000','CAD 50,000–150,000','CAD 150,000–500,000','CAD 500,000+','Prefer to discuss']),
      pick('timing','Expected start',['Flexible / not sure','0–3 months','3–6 months','6–12 months']),
      pick('reply','Preferred reply',['Email','Phone'])
    ]},
  vendor:{title:'Vendor registration',icon:'Building2',hint:'Review a trade partner’s qualifications',action:'Send to review',person:'vendor',
    fields:[
      field('company','Company name','text',{max:80}),field('trade','Trade or service','text',{max:80}),
      field('name','Contact name','text',{max:80}),field('email','Work email','email'),
      optional('phone','Business phone','tel'),optional('region','Regions served','text',{max:100}),
      paragraph('credentials','Licences, insurance & workers’ compensation',false),
      consent('The vendor has given Terranode permission to contact them about trade opportunities.')
    ],more:'Office, portfolio & availability',extras:[
      optional('office','Head office'),optional('website','Website or portfolio','url',{max:500}),
      optional('availability','Typical project size and availability','text',{wide:true})
    ]},
  contact:{title:'Client contact log',icon:'UsersRound',hint:'Record a conversation and set a follow-up',action:'Save contact log',log:true,
    fields:[project,author('Logged by'),date('date','Contact date'),field('name','Client contact'),
      pick('method','Contact method',['Email','Phone','Meeting','Site visit','Other'],true),
      paragraph('summary','Conversation summary'),optional('next','Next action','area'),optional('due','Follow-up due','date')]},
  site:{title:'Site log',icon:'CalendarDays',hint:'Log progress, issues and next steps',action:'Save site log',log:true,
    fields:[project,author('Reported by'),date('date','Visit date'),paragraph('work','Work completed'),
      paragraph('issues','Observations and issues',false),paragraph('next','Next actions',false)]},
  purchase:{title:'Purchase request',icon:'Package',hint:'Request materials or a service',action:'Send to review',
    fields:[project,author('Requested by'),optional('supplier','Suggested supplier','supplier',{max:100}),
      paragraph('item','Item or service'),field('amount','Estimated amount (CAD)','money'),field('needed','Needed by','date'),
      paragraph('reason','Reason for request')]},
  change:{title:'Project change request',icon:'Layers3',hint:'Review changes to scope, cost and timing',action:'Send to review',
    fields:[project,field('name','Name and organization'),field('contact','Follow-up email or phone'),
      paragraph('detail','What would you like to change, and why?'),paragraph('timing','Timing or budget considerations',false)]}
};
export const allFields=type=>[...templates[type].fields,...(templates[type].extras||[])];
export const needsReview=r=>r.status==='Review';
export const inScope=(r,item)=>!item||(item.kind==='vendor'?r.vendorId:item.kind==='client'?r.clientId:r.projectId)===item.id;
export const entryTitle=r=>{
  const f=r.fields;
  return ({enquiry:f.company||f.name,vendor:f.company,site:f.work,purchase:f.item,contact:f.summary,change:f.detail})[r.type]||templates[r.type].title;
};

export function prefill(type,job,person){
  const who=person?.contact||person?.name||'';
  if(templates[type].person){
    if(!person)return {};
    const {email,phone,trade,region}=person;
    return {company:person.name===who&&type==='enquiry'?'':person.name,name:who,email,phone,trade,region};
  }
  const fields={projectId:job?.id||'',author:job?.lead||''};
  if(templates[type].log)fields.date=iso();
  if(type==='contact')fields.name=who;
  if(type==='change')Object.assign(fields,{name:who,contact:person?.email||person?.phone||''});
  return fields;
}

export function draftEntry(type,fields={}) {
  return {id:uid(),type,fields:{...fields},status:'Draft',created:iso(),updated:iso()};
}
export function linkDraft(r,projects,contacts,personId) {
  const p=projects.find(x=>x.id===r.fields.projectId);
  const person=contacts.find(x=>x.id===personId&&x.kind===templates[r.type].person);
  r.projectId=p?.id;
  r.clientId=p?.clientId||(person?.kind==='client'?person.id:undefined);
  r.vendorId=person?.kind==='vendor'?person.id:undefined;
  if(r.type==='purchase')r.vendorId=contacts.find(c=>c.kind==='vendor'&&c.name===r.fields.supplier)?.id;
}

const email=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const phone=value=>/^[+\d\s().-]+$/.test(value)&&value.replace(/\D/g,'').length>=7;
export function validateEntry(r,projects) {
  const f=r.fields;
  for(const {key,label,type,required,past,max,choices} of allFields(r.type)){
    const value=String(f[key]||'').trim();
    if(type==='checkbox'&&value!=='on')return {key,error:'Confirm permission to contact before continuing.'};
    if(!value&&required)return {key,error:'Complete the required field.'};
    if(!value)continue;
    if(type==='project'&&!projects.some(p=>p.id===value&&!p.archivedOn))return {key,error:'Select a current project.'};
    if(type==='date'&&(!validDate(value)||(past&&value>iso())))return {key,error:'Choose a valid date'+(past?' on or before today.':'.')};
    if(type==='money'&&(!readAmount(value)||Number(value)>1000000))return {key,error:'Enter a positive CAD amount up to $1,000,000 with up to two decimal places.'};
    if(type==='email'&&!email(value))return {key,error:'Enter a complete email address.'};
    if(type==='tel'&&!phone(value))return {key,error:'Enter a phone number including the area code.'};
    if(type==='url'&&!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(value))return {key,error:'Enter a complete website address starting with https:// or http://.'};
    if(choices&&!choices.includes(value))return {key,error:'Choose an option from the list.'};
    if(value.length>(max||(type==='area'?2000:160)))return {key,error:label+' is too long.'};
  }
  if(f.contact&&!email(f.contact)&&!phone(f.contact))return {key:'contact',error:'Enter an email address or a phone number.'};
  if(f.reply==='Phone'&&!f.phone)return {key:'phone',error:'Add a phone number for the requested reply.'};
  if(r.type==='contact'&&f.due){
    if(!f.next)return {key:'next',error:'Describe the follow-up first.'};
    if(f.due<f.date)return {key:'due',error:'Choose the contact date or later.'};
  }
}

function log(p,label) {
  if(p)p.activity.unshift({date:iso(),label});
}
export function submitEntry(r,projects,contacts) {
  if(r.status!=='Draft')return {error:'This form has already been submitted.'};
  const issue=validateEntry(r,projects);
  if(issue)return issue;
  const p=projects.find(x=>x.id===r.projectId);
  if(!templates[r.type].person&&(!p||p.archivedOn||p.id!==r.fields.projectId||p.clientId!==r.clientId))
    return {error:'Check the linked project and client before submitting.'};
  const status=templates[r.type].log?'Logged':'Review';
  Object.assign(r,{status,submitted:iso(),updated:iso(),projectName:p?.name,code:p?.code});
  log(p,templates[r.type].title+(status==='Review'?' submitted':' saved'));
  return {entry:r};
}

export function possibleMatches(r,contacts){
  const f=r.fields;
  return contacts.filter(c=>c.kind===templates[r.type].person&&(
    c.id===r.clientId||c.id===r.vendorId||normalize(c.name)===normalize(f.company||f.name)||
    (f.email&&normalize(c.email)===normalize(f.email))||
    (f.phone&&c.phone?.replace(/\D/g,'')===f.phone.replace(/\D/g,''))));
}

function convert(r,decision,projects,contacts){
  const f=r.fields,kind=templates[r.type].person;
  if(kind==='vendor'&&!decision.reviewed)return {error:'Review the registration and qualifications first.'};
  const existing=contacts.find(c=>c.kind===kind&&c.id===decision.person);
  if(!existing&&decision.person!=='new')return {error:'Choose an existing profile or create a new one.'};
  // Prepare the two records before adding either to the shared lists.
  const profile=existing?{person:existing}:saveContact([],contacts.slice(),kind,null,{
    name:f.company||f.name,contact:f.name,email:f.email,phone:f.phone,trade:f.trade,region:f.region});
  if(profile.error)return profile;
  const person=profile.person;
  let project;
  if(kind==='client'){
    const result=saveProject(projects,[...contacts,person],{clientId:person.id,name:decision.name,site:f.location,code:nextCode(projects),lead:decision.lead});
    if(result.error)return result;
    project=result.item;
    r.projectId=project.id;
    r.projectName=project.name;
    r.code=project.code;
    log(project,'Created from project enquiry');
  }
  if(!existing)contacts.push(person);
  r[kind+'Id']=person.id;
  return {project,person};
}

// Approvals add one explicitly identified row. Keep purchased amounts apart
// from the quoted price and do not treat a request as evidence of spending.
function approve(r,d,p) {
  if(!d.evidence?.trim())return {error:'Add the approval reference.'};
  const f=r.fields;
  const line=blankLine(20);
  line.scope=planningOption(p);
  line.entryId=r.id;
  if(r.type==='purchase'){
    Object.assign(line,{name:f.item.split('\n')[0].slice(0,100),supplier:f.supplier||'',need:f.needed,
      reference:'Approved request',requested:readAmount(f.amount),quote:false});
    line.rates[0]=0;
  }else{
    let order;
    if(signed(p)){
      if(d.quote!==signed(p).ref)return {error:'The accepted quote changed. Reopen this review.'};
      try{order=approvedChange(p,r,d)}catch(err){return {error:err.message}}
    }else if(d.quote||readAmount(d.amount)==null||readAmount(d.amount)>100000000)
      return {error:'Enter a price from $0 to $1,000,000.'};
    if(d.cost){
      if(!buckets.includes(d.bucket)||readAmount(d.cost)==null||Number(d.cost)>1000000)
        return {error:'Choose a cost type and enter a cost up to $1,000,000.'};
      line.rates[buckets.indexOf(d.bucket)]=d.cost;
    }
    const days=Number(d.days);
    if(!Number.isInteger(days)||Math.abs(days)>365)return {error:'Enter up to 365 calendar days in either direction.'};
    if(!d.label?.trim())return {error:'Add a short description for the estimate.'};
    const task=p.tasks.find(t=>t.id===d.task&&t.status!=='Complete');
    if(days&&!task)return {error:'Choose an unfinished task for the schedule adjustment.'};
    if(days&&shift(task.end,days)<task.start)return {error:'The new finish would be before the task starts.'};
    const before=totals(p);
    r.baseline={scope:line.scope,sales:order?billing(p).contract:before.sales,cost:before.plan.cost,finish:days?task.end:null,task:days?task.name:null};
    if(days)task.end=shift(task.end,days);
    // Track cost on the plan. The signed contract adjustment is counted
    // only in billing, outside the original fixed-price allocation.
    if(order)(p.changes??=[]).push(order);
    Object.assign(line,{name:d.label,fixed:order?'0':d.amount,quote:!order});
    if(days)r.finish=task.end;
  }
  p.lines.push(line);
  r.lineId=line.id;
  log(p,templates[r.type].title+' approved · '+line.name);
  return {project:p};
}

export function reviewEntry(r,action,decision,projects,contacts) {
  if(!needsReview(r))return {error:'This entry has already been reviewed.'};
  const p=projects.find(x=>x.id===r.projectId);
  if(r.projectId&&(!p||p.archivedOn))return {error:'Reopen this project before reviewing.'};
  const kind=templates[r.type].person;
  if(!kind&&(!p||r.clientId!==p.clientId))return {error:'The project or its client has changed. Check the original request.'};
  let result={};
  if(action==='decline'){
    if(!decision.reason?.trim())return {error:'Record a reason for closing this request.'};
    log(p,templates[r.type].title+' declined');
  }else if(action==='approve'){
    result=kind?convert(r,decision,projects,contacts):approve(r,decision,p);
    if(result.error)return result;
  }else return {error:'Choose a review action.'};
  r.status=action==='decline'?'Declined':kind==='client'?'Converted':kind==='vendor'?'Reviewed':'Approved';
  r.decision={...decision,date:iso()};
  r.updated=iso();
  return result;
}

export function recordExpense(r,p,{amount,receipt,bucket='Material'}) {
  const line=p?.lines.find(x=>x.id===r.lineId&&x.entryId===r.id);
  if(r.type!=='purchase'||r.status!=='Approved'||p?.id!==r.projectId||p.archivedOn||!line||r.expense)
    return {error:'Check this approved purchase and its linked sourcing item.'};
  if(!receipt?.trim()||!readAmount(amount)||Number(amount)>1000000||!buckets.includes(bucket))
    return {error:'Enter the actual cost and a receipt or invoice reference.'};
  if(line.receipt||line.actual.some(x=>x!==''&&x!=null))return {error:'Costs or evidence already exist. Review them in Actual costs.'};
  if(p.lines.some(x=>x.receipt&&normalize(x.receipt)===normalize(receipt)))return {error:'This receipt is already on file. Check Actual costs.'};
  line.actual=editActual(line,buckets.indexOf(bucket),amount).actual;
  line.receipt=receipt.trim();
  r.expense={amount,bucket,receipt:line.receipt,date:iso()};
  r.updated=iso();
  log(p,'Purchase recorded in Actual costs · '+line.name);
  return {};
}

export function setSiteSummary(r,p,text) {
  if(r.type!=='site'||r.status!=='Logged'||!p||p.id!==r.projectId||p.archivedOn||p.clientId!==r.clientId)
    return {error:'Check the project and client before sharing a summary.'};
  const updates=(p.updates||[]).filter(x=>x.id!==r.id);
  const summary=text.trim();
  if(summary)updates.unshift({id:r.id,clientId:r.clientId,date:r.fields.date,summary});
  p.updates=updates;
  r.shared=summary;
  r.updated=iso();
  log(p,summary?'Site summary added to client preview':'Site summary removed from client preview');
  return {};
}
