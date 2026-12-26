import {isDeepStrictEqual} from 'node:util';
import {directory,updateAccess,accessRecord,portalViews} from '../access-data.mjs';
import {quoteOptions,proposal,saveRevision,decideRevision,shift} from '../model.mjs';
import {invoiceProfile} from '../invoice-profile.mjs';
import {loadWorkspace,persist,one,audit} from './database.mjs';
import {editorChanges,ownerFresh,token,hash,today,actor,requireThat,forbidden,invalidInvite,stale,
  setupCode,invitationDigest} from './rules.mjs';

const byPerson=(data,id)=>directory(data.contacts).find(u=>u.id===id);
const byAccount=(data,id)=>directory(data.contacts).find(u=>u.person.portalAccount?.id===id);

async function invalidate(tx,id,state='revoked'){
  await tx.query('DELETE FROM logins WHERE flow->>\'memberAccount\'=$1',[id]);
  await tx.query(`DELETE FROM sessions USING accounts a WHERE a.id=$1 AND audience='portal'
    AND principal->>'issuer'=a.issuer AND principal->>'subject'=a.subject`,[id]);
  if(state==='revoked'){
    await tx.query('DELETE FROM portal_google WHERE account=$1',[id]);
    await tx.query('DELETE FROM invitations WHERE account=$1',[id]);
    await tx.query('DELETE FROM portal_passkeys WHERE account=$1',[id]);
    await tx.query('DELETE FROM grants WHERE account=$1',[id]);
  }
  await tx.query('DELETE FROM quote_links WHERE account=$1',[id]);
  await tx.query('UPDATE accounts SET state=$2 WHERE id=$1',[id,state]);
}

async function access(tx,data,{id,action,values={}},passkeys){
  requireThat(['grant','resend','remove','suspend','resume','cancel','revoke'].includes(action));
  requireThat(values&&(!values.end||typeof values.end==='string'));
  const user=byPerson(data,id);
  requireThat(user);
  const old=user.person.portalAccount;
  const renew=accessRecord(data.projects,user,today()).state==='expired';
  if(values.decide)requireThat(user.kind==='client'&&values.quotes===true,400,'Allow issued quotes before enabling decisions.');
  const result=updateAccess(data.projects,data.contacts,id,action,values,today());
  requireThat(!result.error,400,result.error);
  const a=user.person.portalAccount;
  if(old!==a){
    await tx.query(`INSERT INTO accounts(id,person,profile,kind,email,state,until_day)
      VALUES($1,$2,$3,$4,$5,$6,$7)`,[a.id,id,a.profile,a.kind,a.email,a.state,a.until]);
  }else if(['suspended','revoked'].includes(a.state)){
    await invalidate(tx,a.id,a.state);
  }else{
    await tx.query('UPDATE accounts SET state=$2,until_day=$3 WHERE id=$1',[a.id,a.state,a.until]);
  }
  if(action==='grant'||action==='remove'){
    await tx.query('DELETE FROM grants WHERE project=$1 AND account=$2',[values.project,a.id]);
    if(action==='grant'){
      const job=accessRecord(data.projects,user,today()).jobs.find(j=>j.p.id===values.project);
      const g=job.grant;
      await tx.query(`INSERT INTO grants(project,account,last_day,quotes,invoices,decide)
        VALUES($1,$2,$3,$4,$5,$6)`,[values.project,a.id,g.end,g.quotes,g.invoices,!!g.decide]);
    }
  }
  if(a.state==='pending'&&(old!==a||action==='resend'||renew&&action==='grant')){
    const invite=token(),code=passkeys?setupCode():undefined;
    await tx.query(`INSERT INTO invitations(account,digest) VALUES($1,$2)
      ON CONFLICT(account) DO UPDATE SET digest=$2,created_at=now(),delivery='manual'`,[a.id,code?invitationDigest(invite,code):hash(invite)]);
    a.delivery='manual';
    return {...result,invite,setupCode:code};
  }
  return result;
}

export async function redeem(tx,principal,digest){
  const before=await loadWorkspace(tx,true);
  const data=structuredClone(before);
  const invitation=await one(tx,'DELETE FROM invitations WHERE digest=$1 RETURNING account',[digest]);
  const u=invitation&&byAccount(data,invitation.account);
  requireThat(u&&u.email===principal.email&&principal.audience==='portal',403,invalidInvite);
  const check=await one(tx,`SELECT id FROM accounts WHERE issuer=$1 AND subject=$2
    AND kind=$3 AND state<>'revoked'`,[principal.issuer,principal.subject,u.kind]);
  requireThat(!check,403,invalidInvite);
  const result=updateAccess(data.projects,data.contacts,u.id,'accept',{verified:true},today());
  requireThat(!result.error,403,invalidInvite);
  await tx.query(`UPDATE accounts SET state='active',issuer=$2,subject=$3 WHERE id=$1`,
    [invitation.account,principal.issuer,principal.subject]);
  await persist(tx,before,data);
  await audit(tx,actor(principal),'invitation.accept',invitation.account,data.revision);
  return '/'+u.kind;
}

export async function issue(tx,data,{project,reviewed,alternative,alternatives,revisionNote=''},principal){
  const p=data.projects.find(p=>p.id===project&&!p.archivedOn);
  requireThat(p,404);
  requireThat(!alternative||alternatives===undefined);
  const others=alternatives??(alternative?[alternative]:[]);
  requireThat(Array.isArray(others)&&others.length<=3&&reviewed?.option===p.option,409,stale);
  const batch=[reviewed,...others];
  requireThat(batch.every(q=>quoteOptions.includes(q?.option))&&new Set(batch.map(q=>q.option)).size===batch.length,
    400,'Choose each option only once.');
  requireThat(typeof revisionNote==='string'&&revisionNote.length<=180);
  for(const q of batch.toReversed())await publish({...p,option:q.option},q);
  return {message:others.length?batch.length+' options saved for client review.':'Quote saved for authorized clients.'};

  async function publish(source,document){
    const draft=proposal(source);
    requireThat(draft.total!==null,400,'Resolve the fixed option price in Estimate before issuing this quote.');
    requireThat(isDeepStrictEqual(draft,document)&&draft.date===today(),409,'Estimate or date changed. Review the quote again.');
    requireThat(draft.total>0&&Number.isSafeInteger(draft.total)&&saveRevision(source,draft),400,'Check the amount and current quote status.');
    if(revisionNote.trim())p.quotes[0].revisionNote=revisionNote.trim();
    await tx.query(`UPDATE quotes SET status='Superseded' WHERE project=$1 AND status='Pending'
      AND snapshot->>'option'=$2`,[project,draft.option]);
    await tx.query(`INSERT INTO quotes(project,ref,snapshot,issued_by,status)
      VALUES ($1,$2,$3,$4,'Pending')`,[project,draft.ref,JSON.stringify(p.quotes[0]),actor(principal)]);
    p.activity.unshift({label:'Saved '+draft.ref,date:today()});
  }
}

export async function ownerChange(tx,principal,op,body,autoMasters=false){
  requireThat(principal.audience==='owner',403,forbidden);
  if(op!=='draft')ownerFresh(principal);
  const before=await loadWorkspace(tx,true);
  requireThat(body.revision===before.revision,409,stale);
  let data=structuredClone(before),result;
  if(op==='draft'){
    const edits=editorChanges(before,body);
    data=edits.data;
    if(edits.ended.length||edits.revoked.length||edits.events.length)ownerFresh(principal);
    for(const [action,ref] of edits.events)await audit(tx,actor(principal),action,ref,before.revision+1);
    for(const id of edits.revoked){
      await invalidate(tx,id);
      await audit(tx,actor(principal),'access.address-changed',id,before.revision+1);
    }
    for(const {account,project} of edits.ended){
      await tx.query('DELETE FROM grants WHERE account=$1 AND project=$2',[account,project]);
      await audit(tx,actor(principal),'grant.end',account+'/'+project,before.revision+1);
    }
  }else if(op==='access')result=await access(tx,data,body,!!principal.googleClient);
  else if(op==='quotes')result=await issue(tx,data,body,principal);
  else if(op==='billing'){
    let profile;
    try{profile=invoiceProfile(body.profile)}catch(err){requireThat(false,400,err.message)}
    await tx.query('UPDATE invoice_settings SET body=$1 WHERE id=1',[JSON.stringify(profile)]);
    data.invoiceProfile=profile;
    for(const p of data.projects)p.invoiceProfile=structuredClone(profile);
  }
  else requireThat(false,404);
  const changed=await persist(tx,before,data,autoMasters&&op==='draft');
  const scope=principal.googleClient&&changed.length?changed.join(','):'workspace';
  const resource=op==='access'?body.id+'/'+(body.values?.project||''):op==='quotes'?body.project+'/'+body.reviewed.ref:scope;
  const event=op==='access'?'access.'+(body.action==='grant'&&result.invite?'invite':body.action):op==='billing'?'billing.update':op;
  await audit(tx,actor(principal),event,resource,data.revision);
  return op==='draft'?{revision:data.revision}:{...data,...result};
}

async function membership(tx,principal,kind){
  requireThat(principal.audience==='portal'&&['client','vendor'].includes(kind),403,forbidden);
  const account=await one(tx,`SELECT id FROM accounts WHERE issuer=$1 AND subject=$2
    AND kind=$3 AND email=$4 AND state='active'`,[principal.issuer,principal.subject,kind,principal.email]);
  requireThat(account,403,forbidden);
  return account.id;
}
function allowedJobs(data,id,kind){
  const user=byAccount(data,id);
  requireThat(user&&user.kind===kind,403,forbidden);
  return {user,allowed:accessRecord(data.projects,user,today()).allowed};
}

export async function portal(tx,principal,kind,id){
  const account=await membership(tx,principal,kind);
  const data=await loadWorkspace(tx,false,account);
  const {user,allowed}=allowedJobs(data,account,kind);
  const rows=portalViews(data.projects,user,today());
  requireThat(rows.length&&(!id||rows.some(r=>r.id===id)),403,forbidden);
  for(const row of rows){
    const job=allowed.find(j=>j.p.id===row.id);
    if(row.view.quotes)for(const quote of row.view.quotes){
      quote.openForReview=quote.status==='Pending'&&shift(quote.date,quote.validity)>=today();
      quote.canDecide=job.grant.decide===true&&quote.openForReview;
      quote.viewer=user.email;
    }
  }
  // Used by the server to wake only this contact's open portal requests.
  return {rows,person:user.id};
}

export async function decision(tx,principal,{project,ref,decision,total}){
  const before=await loadWorkspace(tx,true);
  const data=structuredClone(before);
  const {user,allowed}=allowedJobs(data,await membership(tx,principal,'client'),'client');
  const job=allowed.find(j=>j.p.id===project);
  requireThat(job?.grant.quotes&&job.grant.decide,403,forbidden);
  const q=job.p.quotes.find(q=>q.ref===ref);
  requireThat(q&&q.total===total&&['Accepted','Declined'].includes(decision),409,stale);
  const account=user.person.portalAccount.id;
  if(q.decidedBy===account&&q.status===decision)return {message:'Decision already recorded.'};
  requireThat(shift(q.date,q.validity)>=today()&&decideRevision(job.p,ref,decision),409,
    'This revision is closed or expired. Refresh to see the current quote.');
  const updated=await one(tx,`UPDATE quotes SET status=$3,decided_by=$4,decided_at=now(),decided_day=$5
    WHERE project=$1 AND ref=$2 AND status='Pending' RETURNING ref`,[project,ref,decision,account,today()]);
  requireThat(updated,409,stale);
  if(decision==='Accepted')await tx.query(`UPDATE quotes SET status='Superseded'
    WHERE project=$1 AND status='Pending'`,[project]);
  job.p.activity.unshift({date:today(),label:ref+' · '+decision});
  await persist(tx,before,data);
  await audit(tx,actor(principal),'quote.'+decision,project+'/'+ref,data.revision);
  return {message:'Decision recorded.'};
}
