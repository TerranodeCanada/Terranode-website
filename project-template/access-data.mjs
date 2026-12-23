import {iso,shift,uid} from './model.mjs';
import {validDate} from './billing.mjs';
import {clientProject} from './client-data.mjs';
import {activeVendors,assignmentView} from './vendor-data.mjs';

export const ownerEmail='info@terranode.ca';
const staff=new Set([ownerEmail,'dp@terranode.ca','ms@terranode.ca']);
const address=value=>String(value||'').trim().toLowerCase();
export const portalName=kind=>kind==='vendor'?'Vendor portal':'Client portal';

// A portfolio may have several people. An invitation belongs to one person,
// never the whole company, and cannot follow a change of email or portal.
export function directory(contacts) {
  return contacts.flatMap(profile=>[profile,...(profile.people||[])].map(person=>({
    profile,person,id:person.id,kind:profile.kind,email:address(person.email),
    name:person===profile?profile.contact||profile.name:person.name
  })));
}
function accountFor({person,profile,id,email,kind}) {
  const a=person.portalAccount;
  if(a?.id&&id&&person.id===id&&a.profile===profile.id&&a.kind===kind&&kind===profile.kind&&
     a.email===email&&email===address(person.email)&&email&&!staff.has(email))return a;
}
function record(person,label,detail,day,actor=ownerEmail) {
  (person.accessHistory??=[]).unshift({label,detail,day,actor});
}
export function changeAddress(person,email) {
  const account=person.portalAccount;
  if(!account||account.email===address(email))return;
  if(account.state!=='revoked')record(person,'Access revoked','Email changed from '+account.email,iso());
  delete person.portalAccount;
}

// A client grant lives on the client project. A vendor grant lives on the
// work assignment, so the visible task list always follows the assigned work.
export function endGrants(target,contacts,reason,project) {
  if(!target.portalGrants?.length)return;
  for(const {person} of directory(contacts)){
    if(target.portalGrants.some(g=>g.account===person.portalAccount?.id&&g.person===person.id))
      record(person,reason,project,iso());
  }
  delete target.portalGrants;
}
function assignment(p,user) {
  if(p.archivedOn)return;
  if(user.kind==='client'&&p.clientId===user.profile.id)return p;
  if(user.kind==='vendor')return activeVendors(p).find(v=>v.id===user.profile.id);
}
const current=(grant,day)=>!!grant&&(!grant.end||(validDate(grant.end)&&grant.end>=day));
export function accessRecord(projects,user,day=iso()) {
  const account=accountFor(user);
  const jobs=[];
  for(const p of projects){
    const target=assignment(p,user);
    if(!target)continue;
    const grant=account&&account.state!=='revoked'?target.portalGrants?.find(g=>
      g.person===user.id&&g.account===account.id):undefined;
    jobs.push({p,target,grant,expired:!!grant&&!current(grant,day)});
  }
  const shared=jobs.filter(j=>j.grant&&!j.expired);
  const pending=account?.state==='pending';
  const stale=pending&&(!validDate(account.until)||account.until<day||!shared.length);
  const state=stale?'expired':account?.state||'none';
  // A pending link works only while at least one shared project is available.
  // Keep the original seven-day limit independent of changes to project grants.
  const lastProject=state==='pending'?shared.map(j=>j.grant.end||account.until).sort().at(-1):'';
  const inviteUntil=lastProject&&lastProject>account.until?account.until:lastProject;
  const allowed=state==='active'?shared:[];
  // An accepted account can have zero visible projects. The directory
  // reports actual access, even when the sign-in identity is still valid.
  const status=state==='active'&&!allowed.length?(jobs.some(j=>j.expired)?'expired':'none'):state;
  return {user,account,jobs,shared,allowed,state,status,inviteUntil};
}

export function permissions(kind,g) {
  return [kind==='client'?'Progress & schedule':'Scope & assigned tasks',
    kind==='client'&&g.quotes?(g.decide?'Quote decisions':'Quotes'):'',g.invoices?'Invoices & payments':''].filter(Boolean).join(' · ');
}

// Use the same field selection for admin previews and authorized server reads.
export function portalViews(projects,user,day=iso()) {
  return accessRecord(projects,user,day).allowed.map(({p,target,grant})=>{
    const view=user.kind==='client'?clientProject(p):assignmentView(p,target);
    if(user.kind==='client'&&grant.quotes!==true)delete view.quotes;
    if(grant.invoices!==true){
      delete view.invoices;
      delete view.paid;
      delete view.due;
    }
    return {id:p.id,view};
  });
}

export function updateAccess(projects,contacts,id,action,values={},day=iso()) {
  const people=directory(contacts);
  const user=people.find(u=>u.id===id);
  const invalid={error:'This access has changed. Reopen the contact and try again.'};
  if(!user)return invalid;
  const {person,email,kind}=user;
  const {account,state,jobs,shared}=accessRecord(projects,user,day);
  const job=jobs.find(j=>j.p.id===values.project);
  const done=(label,detail=email,actor)=>{
    record(person,label,detail,day,actor);
    return {message:label};
  };
  const pending=state==='pending'||state==='expired';
  const newAccount=state==='none'||state==='revoked';
  if(['grant','resend','accept','resume'].includes(action)){
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return {error:'Add a valid email to this contact first.'};
    if(staff.has(email))return {error:'Use a client or vendor email. The owner mailbox and its aliases are reserved.'};
    if(people.some(u=>u.id!==id&&u.email===email&&u.kind===kind&&['active','pending','suspended'].includes(accountFor(u)?.state)))
      return {error:'Another contact already uses this email in this portal. Review that contact first.'};
  }
  if(action==='grant'){
    if(!job||(!newAccount&&!pending&&state!=='active'))return invalid;
    const end=values.end||'';
    if(end&&(!validDate(end)||end<day))return {error:'Choose today or a later date.'};
    if(newAccount)person.portalAccount={id:uid(),kind,profile:user.profile.id,email,state:'pending',until:shift(day,6)};
    const grant={account:person.portalAccount.id,person:id,end,quotes:kind==='client'&&values.quotes===true,invoices:values.invoices===true};
    if(grant.quotes&&values.decide===true)grant.decide=true;
    const {target,p}=job;
    target.portalGrants=[...(target.portalGrants||[]).filter(g=>g.person!==id),grant];
    const detail=[p.name,permissions(kind,grant),end?'Through '+end:'No expiry'].join(' · ');
    if(state==='expired')account.until=shift(day,6);
    return done(newAccount?'Invitation created':state==='expired'?'Invitation renewed':job.grant?'Project access updated':'Project access added',detail);
  }
  if(!account||newAccount)return invalid;
  if(action==='remove'&&job?.grant){
    job.target.portalGrants=job.target.portalGrants.filter(g=>g.person!==id);
    if(pending&&!shared.some(j=>j!==job)){
      account.state='revoked';
      return done('Invitation cancelled',job.p.name+' · Last project removed');
    }
    return done('Project access removed',job.p.name);
  }
  if(action==='resend'&&pending&&shared.length){
    account.until=shift(day,6);
    return done('Invitation reissued');
  }
  if(action==='accept'&&state==='pending'&&shared.length){
    account.state='active';
    return done('Invitation accepted',portalName(kind)+(values.verified?'':' · Simulation'),email);
  }
  if(action==='suspend'&&state==='active'){
    account.state='suspended';
    return done('Access suspended');
  }
  if(action==='resume'&&state==='suspended'){
    account.state='active';
    return done('Access restored');
  }
  if((action==='revoke'&&['active','suspended'].includes(state))||(action==='cancel'&&pending)){
    account.state='revoked';
    for(const {target,grant} of jobs)if(grant)target.portalGrants=target.portalGrants.filter(g=>g.person!==id);
    return done(pending?'Invitation cancelled':'All access revoked');
  }
  return invalid;
}
