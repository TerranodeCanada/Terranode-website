// Shared vocabulary. Delivery, relationship and opportunity are independent.
export const stages=['Prospect','Researched','Draft for review','Approved by user','Hold','Sent by user'];
export const relationships=['New','Introduction scheduled','Relationship established','Partner','Future opportunity','No current requirement','Unresponsive'];
export const pipeline=['Project discussion','Discovery','Site visit','Drawings or scope','Preconstruction','Estimating','Proposal','Negotiation','Awarded','Lost','Paused'];
export const roles=['Architect','Designer','Agent','Owner','Operator','Investor','Other'];
export const contactFilters=['Follow-ups','Replies','Call first','Check links','Holds','Partners','Prospects','Unverified','Overdue','Approved','Sent','Introductions'];
export const contactMethods=['No preference','Phone','Email'];
export const contactDownloads=Object.freeze({
  team:'https://terranode.ca/contacts/team.vcf',
  dp:'https://terranode.ca/contacts/dipesh.vcf',
  ms:'https://terranode.ca/contacts/manjil.vcf'
});
export const nextSteps=['Call','Email','Meeting','Task'];
export const contactBlocked=r=>!!r.suppression||r.stage==='Hold';
export const linkProblem=(r,t)=>!!threadKey(r)&&(!t||!!(t.issue||t.held||t.blocked)||!t.last_event);
export const phoneOnly=r=>r.preference==='Phone';
export function allowedSteps(r){
  return nextSteps.filter(k=>k==='Task'||k==='Meeting'||(k==='Call'?r.preference!=='Email':!phoneOnly(r)&&r.email));
}
export function inquiryMatches(r,q){
  return !r.inquiry&&(!r.client||r.client===q.profile)&&
    (r.email&&q.email?r.email.trim().toLowerCase()===q.email.trim().toLowerCase():!!r.client&&r.client===q.profile);
}
export const headers=['Client ↗ Gmail','Stage','PDF','Subject ↗ Gmail','Email opening  /  Next step','Contact','Address or channel','Primary deck','Sector','Priority','Review notes','Location','Construction detail','What caught our eye','Contact source','Project source','Original list','Our work','Researched','Before sending','Last contact','Follow-up due','Relationship notes','First sent','First reply','Intro booked','Project discussed','Conversation'];
export const torontoDate=value=>new Date(value).toLocaleDateString('sv-SE',{timeZone:'America/Toronto'});
export const day=()=>torontoDate(Date.now());
export const threadKey=r=>r.gmail?.link||r.conversationId;
export const openDeal=d=>!['Awarded','Lost','Paused'].includes(d.stage);
export const needsDeck=r=>r.gmail?['Architect','Designer'].includes(r.role)&&['pdf5','pdf6','pdf7'].includes(r.gmail.pdf):
  !!r.draft&&r.recommended!==r.draft.pdf&&!r.override&&!r.sent;
export function missingDetails(job){
  return [!job.scope?.trim()&&'scope',!job.address?.trim()&&'site address',!job.timeline?.trim()&&'timing',job.cents==null&&'budget'].filter(Boolean);
}
export function reminder(start,n=7){
  const d=new Date(start+'T12:00:00Z');
  while(n>0){
    d.setUTCDate(d.getUTCDate()+1);
    if(d.getUTCDay()%6!==0)n--;
  }
  return d.toISOString().slice(0,10);
}
export const mailLink=id=>'https://mail.google.com/mail/u/?authuser=info%40terranode.ca#all/'+id;
export function blocked(r){
  if(r.suppression)return r.suppression;
  if(r.stage==='Hold')return 'On hold';
  if(!r.draft)return 'No draft';
  if(r.sent)return 'Already sent';
  if(!r.verified||!r.basis)return 'Verify contact and basis';
  if(r.recommended!==r.draft.pdf&&!r.override)return 'Check PDF audience';
  return '';
}
export function totals(deals){
  return {value:deals.reduce((a,j)=>a+(j.cents??0),0),unknown:deals.filter(j=>j.cents==null).length};
}
export function matchClients(clients,name,email){
  const norm=s=>String(s||'').trim().toLowerCase();
  return clients.filter(c=>norm(name)&&norm(c.name)===norm(name)||norm(email)&&norm(c.email)===norm(email));
}
export function trackEvent(r,kind,dayOf,days){
  if(kind==='Opt-out'||kind==='Bounce'){
    r.suppression=kind;r.stage='Hold';r.due='';r.approval=null;
  }else if(kind==='Reply'){
    r.reply??=dayOf;r.due='';r.action='Review reply';
  }else if(kind==='Sent'){
    if(!r.sent&&!r.suppression&&!r.reply&&r.stage!=='Hold')r.due=reminder(dayOf,days);
    r.sent??=dayOf;
    if(!r.suppression&&r.stage!=='Hold')r.stage='Sent by user';
  }else if(kind==='Auto-reply'||kind==='Unclear'){r.due='';r.action='Review '+kind.toLowerCase()}
  else throw Error('Unsupported mail event');
  r.last=dayOf;
}
export function inspectTracker(rows,drafts,existing=[]){
  // Read-only adapter for Sheets CellData and independently retrieved Gmail metadata.
  const value=c=>String(c?.formattedValue||'').trim();
  const key=s=>s.trim().toLowerCase();
  const columns=headers.map(h=>rows[4]?.findIndex(c=>value(c)===h));
  if(columns.some(i=>!(i>=0))||new Set(columns).size!==headers.length||headers.some(h=>rows[4].filter(c=>value(c)===h).length!==1))
    throw Error('Review the outreach headers in row 5.');
  const results=[],seen=new Set();
  for(const row of rows.slice(5)){
    const cells=columns.map(i=>row[i]),fields=cells.map(value);
    if(!fields[0])continue;
    const link=c=>c?.hyperlink||c?.textFormatRuns?.find(x=>x.format?.link)?.format.link?.uri||'';
    const thread=link(cells[0]).split('#all/')[1];
    const person=cells[5]?.chipRuns?.find(x=>x.chip?.personProperties)?.chip.personProperties.email;
    const found=thread?drafts.filter(x=>x.thread_id===thread):[];
    const issues=[];
    if(!stages.includes(fields[1]))issues.push('Unknown stage');
    if(person&&key(person)!==key(fields[6]))issues.push('Contact chip differs');
    if(thread){
      if(!/^[a-f0-9]{12,30}$/.test(thread)||link(cells[0])!==mailLink(thread)||link(cells[3])!==mailLink(thread)||seen.has(thread))issues.push('Check conversation');
      seen.add(thread);
      if(found.length!==1||found[0]?.subject!==fields[3]||!found[0]?.to.some(m=>key(m)===key(fields[6])))issues.push('Check draft');
    }else if(!['Prospect','Researched'].includes(fields[1]))issues.push('Missing thread');
    if(['Approved by user','Sent by user'].includes(fields[1]))issues.push('Confirm in Gmail');
    results.push({fields,thread,person,draft:found.length===1?found[0].draft_id:null,pdf:link(cells[2]),
      proposed:matchClients(existing,fields[0],fields[6]).map(c=>c.id),issues,held:fields[1]==='Hold'});
  }
  return results;
}
