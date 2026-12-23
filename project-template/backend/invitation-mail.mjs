import {randomUUID} from 'node:crypto';
import {accessRecord,directory,ownerEmail,portalName} from '../access-data.mjs';
import {one,audit} from './database.mjs';
import {actor,invitationDigest,now,ownerFresh,requireThat,today} from './rules.mjs';
import {verifyGrant} from './owner-grant.mjs';

const sendURL='https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const reconnect='Connect Gmail as '+ownerEmail+' and try again, or create a link only.';
const mailbox=/^[a-z0-9_+%-]+(?:[.'][a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/;
const headers=token=>({Authorization:'Bearer '+token});
const encode=text=>Buffer.from(text).toString('base64').match(/.{1,76}/g).join('\r\n');

// No free-form headers, message text, project data or setup code enter the MIME template.
function message({to,kind,link,until,proposal,code}){
  const role=proposal?'Private quote':kind?portalName(kind):'';
  const subject=code?'Your viewing code (staging)':proposal?'Your private quote (staging)':kind?role+' invitation (staging)':'Staging email test';
  const title=code?'Your viewing code is '+code:proposal?'Your proposal is ready':kind?'Your '+role.toLowerCase()+' is ready':'Invitation email test';
  const intro=code?'Use this code once within 10 minutes to view your quote. Never share it.':
    proposal?'Review your options, project scope and payment schedule. Use your client passkey to approve a quote.':kind?'Terranode has invited you to a private project workspace. Use this email address and the setup code we share separately, then create a passkey.':
    'This test confirms that Terranode staging can send invitation emails through '+ownerEmail+'. No invitation or project access was created.';
  const expiry=kind?'This one-time link is valid through '+new Date(until+'T12:00Z').toLocaleDateString('en-CA',
    {year:'numeric',month:'long',day:'numeric',timeZone:'America/Toronto'})+' (Toronto time).':'';
  const help=proposal?'Keep this email private. If you did not expect it, ignore it or contact Terranode.':kind?'Keep this link private. If you weren’t expecting this invitation, ignore it or contact Terranode directly.':'No action is required.';
  const plain=['TERRANODE  /  STAGING',title,intro,link,expiry,help].filter(Boolean).join('\r\n\r\n');
  const html=`<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#f5f2e9;font:16px/1.55 Arial,sans-serif;color:#26352f">
    <div style="max-width:504px;margin:auto;background:#fffefa;border-radius:14px;padding:28px">
    <div style="font-weight:bold;letter-spacing:2px">TERRANODE <span style="color:#914727;font-size:11px"> / STAGING</span></div>
    <h1 style="font:normal 32px/1.15 Georgia,serif">${title}</h1><p>${intro}</p>
    ${link?`<p style="margin:26px 0"><a style="background:#263f32;color:white;text-decoration:none;padding:15px 22px;border-radius:9px;display:inline-block" href="${link}">Open ${role.toLowerCase()}</a></p>
    <p>${expiry}</p>`:''}
    <p style="border-top:1px solid #dde2da;padding-top:18px;color:#53655a;font-size:14px">${help}</p></div></body></html>`;
  const boundary='tn-'+randomUUID();
  const part=(type,body)=>['--'+boundary,'Content-Type: text/'+type+'; charset=UTF-8','Content-Transfer-Encoding: base64','',encode(body)];
  return Buffer.from(['From: Terranode <'+ownerEmail+'>','To: '+to,'Subject: Terranode | '+subject,
    'MIME-Version: 1.0','Content-Type: multipart/alternative; boundary="'+boundary+'"','',
    ...part('plain',plain),...part('html',html),'--'+boundary+'--',''].join('\r\n')).toString('base64url');
}

export function invitationMail(db,origin){
  // Short-lived Google permission belongs to this signed-in browser only.
  // No refresh token, mailbox password or client secret is needed.
  const connections=new Map();
  function disconnect(id){
    clearTimeout(connections.get(id)?.timer);
    connections.delete(id);
  }
  function status(id,p){
    const entry=connections.get(id);
    const connected=entry?.subject===p.subject&&entry?.expires>now();
    return {email:ownerEmail,clientId:p.googleClient,connected,expires:connected?entry.expires:null};
  }
  async function connect(id,p,{accessToken,expiresIn}){
    const ttl=await verifyGrant(p,accessToken,expiresIn);
    disconnect(id);
    const timer=setTimeout(()=>disconnect(id),ttl*1000);
    timer.unref();
    connections.set(id,{subject:p.subject,token:accessToken,expires:now()+ttl,timer});
    return status(id,p);
  }

  async function send(id,entry,details){
    try{
      const r=await fetch(sendURL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{...headers(entry.token),'Content-Type':'application/json'},body:JSON.stringify({raw:message(details)})});
      if(r.ok)return (await r.json()).id?'sent':'unknown';
      if([401,403].includes(r.status)&&connections.get(id)===entry)disconnect(id);
      return r.status>=500||r.status===408?'unknown':'failed';
    }catch{return 'unknown'}
  }

  // Reserve exactly one attempt inside the same transaction as the grant.
  // Return a callback so no live link leaves the app until the commit succeeds.
  async function prepare(tx,id,p,result,request){
    ownerFresh(p);
    const entry=connections.get(id);
    requireThat(status(id,p).connected,412,reconnect);
    const test=!result;
    const action=test?'mail.test':'mail.invite';
    const details={to:ownerEmail};
    let account,proof;
    if(!test){
      const person=directory(result.contacts).find(u=>u.id===request.id);
      const access=person&&accessRecord(result.projects,person,today());
      account=access?.account;
      requireThat(result.invite&&result.setupCode&&access?.state==='pending'&&
        request.recipient===account.email&&mailbox.test(account.email)&&account.email.length<=160,400,
        'Check the invited email or choose Create link only.');
      proof=invitationDigest(result.invite,result.setupCode);
      const row=await one(tx,`UPDATE invitations SET delivery='requested'
        WHERE account=$1 AND digest=$2 AND delivery='manual' RETURNING account`,[account.id,proof]);
      requireThat(row,409,'Reopen this contact to review the current invitation.');
      Object.assign(details,{to:account.email,kind:account.kind,link:origin+'/invite#'+result.invite,until:access.inviteUntil});
    }
    const ref=account?.id||'owner';
    const who=actor(p),revision=result?.revision||0;
    const limit=await one(tx,`SELECT count(*)::int AS n FROM audit WHERE action IN ('mail.test.request','mail.invite.request','mail.proposal.request')
      AND at>now()-interval '1 hour'`);
    requireThat(limit.n<30,429,'Staging allows 30 email attempts per hour. Create a link only or try again later.');
    await audit(tx,who,action+'.request',ref,revision);
    return async()=>{
      const delivery=await send(id,entry,details);
      if(account){
        account.delivery=delivery;
        if(delivery==='sent')delete result.invite;
      }
      try{
        await db.transaction(async log=>{
          if(account)await log.query('UPDATE invitations SET delivery=$3 WHERE account=$1 AND digest=$2',
            [account.id,proof,delivery]);
          await audit(log,who,action+'.'+delivery,ref,revision);
        });
      }catch{console.error('Staging mail status unavailable')}
      return delivery;
    };
  }
  function proposal(id,p,to,{link,code}){
    requireThat(status(id,p).connected,412,'Email is unavailable. Use a client passkey or reconnect Gmail.');
    requireThat(mailbox.test(to)&&to.length<=160);
    const entry=connections.get(id);
    return ()=>send(id,entry,{to,proposal:true,link,code});
  }
  return {status,disconnect,connect,prepare,proposal};
}
