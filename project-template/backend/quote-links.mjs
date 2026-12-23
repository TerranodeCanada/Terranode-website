import {randomInt,timingSafeEqual} from 'node:crypto';
import {shift} from '../model.mjs';
import {audit,one,rows} from './database.mjs';
import {session} from './auth.mjs';
import {actor,hash,now,ownerFresh,requireThat,today,token} from './rules.mjs';
import {portal} from './operations.mjs';

const unavailable='This private link is no longer available. Ask Terranode for a new link.';
const check=ok=>requireThat(ok,403,unavailable);
const proof=(secret,code)=>hash('proposal:'+secret+':'+code);
const key=(project,ref)=>project+'/'+ref;
const identity=async(tx,account)=>one(tx,`SELECT issuer,subject,email,'portal' AS audience FROM accounts
  WHERE id=$1 AND state='active' AND kind='client'`,[account]);

// Reuse the portal's live membership, project, expiry and field filters.
// Never send the entire portal in response to a viewing code.
async function permitted(tx,principal,project){
  const result=await portal(tx,principal,'client',project);
  const view=result.rows.find(row=>row.id===project)?.view;
  check(view?.quotes);
  return view.quotes;
}
async function record(tx,p,project,ref){
  await audit(tx,actor(p),'proposal.view',key(project,ref),0);
}
export async function viewed(tx,p,{project,ref}){
  const quotes=await permitted(tx,p,project);
  check(quotes.some(q=>q.ref===ref));
  await record(tx,p,project,ref);
  return {ok:true};
}
async function reserve(tx,p,project,ref){
  const {n}=await one(tx,`SELECT count(*)::int AS n FROM audit WHERE action IN
    ('mail.test.request','mail.invite.request','mail.proposal.request') AND at>now()-interval '1 hour'`);
  requireThat(n<30,429,'Email limit reached. Use a passkey or try later.');
  await audit(tx,actor(p),'mail.proposal.request',key(project,ref),0);
}

export async function manageQuote(tx,p,{project,ref,account,recipient,mode},ctx){
  const {mail,origin,sender}=ctx;
  await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
  const current=await one(tx,'SELECT status,snapshot FROM quotes WHERE project=$1 AND ref=$2',[project,ref]);
  check(current);
  const end=shift(current.snapshot.date,current.snapshot.validity);
  const active=current.status==='Pending'&&end>=today();
  const people=active?await rows(tx,`SELECT a.id,a.email,g.decide,(l.digest IS NOT NULL) AS linked
    FROM accounts a JOIN grants g ON g.account=a.id JOIN projects j ON j.id=g.project AND j.client_id=a.profile
    LEFT JOIN quote_links l ON l.project=j.id AND l.account=a.id AND l.ref=$2
    WHERE g.project=$1 AND g.quotes AND a.state='active' AND a.kind='client'
      AND (g.last_day='' OR g.last_day>=$3) ORDER BY a.email`,[project,ref,today()]):[];
  if(mode==='status'){
    const stats=await one(tx,`SELECT count(*)::int AS opens, (count(*)-count(DISTINCT actor))::int AS repeats,
      max(at) AS latest FROM audit WHERE action='proposal.view' AND resource=$1`,[key(project,ref)]);
    return {...stats,people,active,connected:!!mail?.status(sender,p).connected};
  }
  ownerFresh(p);
  const person=people.find(row=>row.id===account&&row.email===recipient);
  check(person&&['copy','email','disable'].includes(mode));
  await tx.query('DELETE FROM quote_links WHERE (project=$1 AND ref=$2 AND account=$3) OR last_day<$4',
    [project,ref,account,today()]);
  await audit(tx,actor(p),'proposal.'+mode,key(project,ref),0);
  if(mode==='disable')return {disabled:true};
  const principal=await identity(tx,account);
  const allowed=(await permitted(tx,principal,project)).filter(q=>q.openForReview);
  check(allowed.some(q=>q.ref===ref));
  const secret=token();
  const link=origin+'/proposal#'+secret;
  await tx.query(`INSERT INTO quote_links(digest,project,ref,account,sender,choices,last_day)
    VALUES ($1,$2,$3,$4,$5,$6,$7)`,[hash(secret),project,ref,account,sender,JSON.stringify(allowed.map(q=>q.ref)),end]);
  if(mode==='email'){
    requireThat(mail,412,'Connect Gmail first.');
    await reserve(tx,p,project,ref);
    ctx.deliver=mail.proposal(sender,p,person.email,{link});
  }
  return {link};
}

async function activeSession(tx,id,audience){
  try{return await session(tx,id,audience,false)}
  catch(err){if(err.status!==401)throw err}
}

export async function openQuote(tx,{secret,step,code,selected},ctx){
  const {mail,digest,setCookie,portalAuth}=ctx;
  check(typeof secret==='string'&&/^[\w-]{43}$/.test(secret));
  const id=hash(secret);
  // Use the same lock order as grant replacement and quote acceptance.
  await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR SHARE');
  const link=await one(tx,'SELECT * FROM quote_links WHERE digest=$1 AND last_day>=$2 FOR UPDATE',[id,today()]);
  check(link);
  const {project,ref,account,sender}=link;
  const p=await identity(tx,account);
  check(p);
  const quotes=(await permitted(tx,p,project)).filter(q=>q.openForReview&&link.choices.includes(q.ref));
  check(quotes.some(q=>q.ref===ref));
  const target=quotes.find(q=>q.ref===selected)?.ref||ref;
  const data={quotes,ref:target};
  const time=now();
  if(step==='leave'){
    await tx.query('UPDATE quote_links SET reader=NULL, expires=NULL WHERE digest=$1 AND reader=$2',[id,digest('proposal')]);
    setCookie('proposal','',0);
    return {closed:true};
  }
  if(step==='open'){
    const user=await activeSession(tx,digest('portal'),'portal');
    if(user&&(!portalAuth||portalAuth.accepts(user)&&user.kind==='client')&&user.email===p.email&&
       user.subject===p.subject&&user.issuer===p.issuer)
      return {url:'/client/'+project+'#quote='+encodeURIComponent(target)};
  }
  const authorized=link.reader===digest('proposal')&&+link.expires>time;
  if(step==='read'||step==='choose'||step==='open'&&authorized){
    check(authorized);
    if(step==='choose'){
      check(target===selected);
      await record(tx,p,project,target);
      return {ok:true};
    }
    if(step==='open')await record(tx,p,project,target);
    return data;
  }
  if(step==='open'||step==='send'){
    const owner=mail&&await activeSession(tx,sender,'owner');
    const available=!!(owner&&mail.status(sender,owner).connected);
    if(step==='open')return {available};
    requireThat(available,412,'Email is unavailable. Use your client passkey.');
    requireThat(!link.sent||+link.sent<=time-60,429,'Check your email or wait a minute for a new code.');
    const recent=await one(tx,`SELECT count(*)::int AS n FROM audit WHERE actor=$1 AND action='proposal.code'
      AND at>now()-interval '1 hour'`,[actor(p)]);
    requireThat(recent.n<5,429,'Code limit reached. Use your passkey or try later.');
    const value=String(randomInt(1000000)).padStart(6,'0');
    await tx.query('UPDATE quote_links SET proof=$1,sent=$2,failures=0 WHERE digest=$3',[proof(secret,value),time,id]);
    await reserve(tx,owner,project,ref);
    await audit(tx,actor(p),'proposal.code',key(project,ref),0);
    ctx.deliver=mail.proposal(sender,owner,p.email,{code:value});
    return {};
  }
  check(step==='verify'&&typeof code==='string'&&/^\d{6}$/.test(code));
  requireThat(link.proof&&+link.sent>time-600&&link.failures<5,403,'Request a new viewing code or use your passkey.');
  if(!timingSafeEqual(Buffer.from(link.proof),Buffer.from(proof(secret,code)))){
    // Return a failure value so the attempt counter commits.
    await tx.query('UPDATE quote_links SET failures=failures+1 WHERE digest=$1',[id]);
    return {invalid:true};
  }
  const ticket=token();
  await tx.query('UPDATE quote_links SET reader=$1,expires=$2,proof=NULL WHERE digest=$3',[hash(ticket),time+900,id]);
  setCookie('proposal',ticket,900);
  await record(tx,p,project,target);
  return data;
}
