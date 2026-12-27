import {randomUUID} from 'node:crypto';
import {accessRecord,directory,ownerEmail,portalName} from '../access-data.mjs';
import {one,audit} from './database.mjs';
import {actor,invitationDigest,ownerFresh,requireThat,today} from './rules.mjs';
import {mailAuthorization} from './mail-authorization.mjs';

const sendURL='https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const reconnect='Connect Gmail as '+ownerEmail+' and try again, or create a link only.';
const mailbox=/^[a-z0-9_+%-]+(?:[.'][a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/;
const headers=token=>({Authorization:'Bearer '+token});
const encode=text=>Buffer.from(text).toString('base64').match(/.{1,76}/g).join('\r\n');

// No free-form headers, message text, project data or setup code enter the MIME template.
export function mailMessage({to,kind,link,until,proposal,code,website,portalCode,received,followup,replacement=false,production=false}){
  if(portalCode)return websiteMessage(to,{code,portalCode:true,production});
  if(website)return websiteMessage(to,{link,code,received,followup,production});
  const role=proposal?'Private quote':kind?portalName(kind):'';
  const suffix=production?'':' (staging)';
  const subject=(code?'Your viewing code':proposal?'Your private quote':kind?role+' invitation'+(replacement?' - replacement':''):'Email test')+suffix;
  const title=code?'Your viewing code is '+code:proposal?'Your proposal is ready':kind?'Your '+role.toLowerCase()+' is ready':'Invitation email test';
  const intro=code?'Use this code once within 10 minutes to view your quote. Never share it.':
    proposal?'Review your options, project scope and payment schedule. Sign in to approve your quote.':kind?
    (replacement?'This invitation replaces the earlier link and setup code. ':'Terranode has invited you to a private project workspace. ')+
      'Use the newest email and the matching setup code from Terranode. Sign in with this Google account or request a six-digit code by email.':
    'This test confirms that Terranode can send invitation emails through '+ownerEmail+'. No invitation or project access was created.';
  const expiry=kind?'This one-time link is valid through '+new Date(until+'T12:00Z').toLocaleDateString('en-CA',
    {year:'numeric',month:'long',day:'numeric',timeZone:'America/Toronto'})+' (Toronto time).':'';
  const help=proposal?'Keep this email private. If you did not expect it, ignore it or contact Terranode.':kind?'Keep this link private. If you weren’t expecting this invitation, ignore it or contact Terranode directly.':'No action is required.';
  const plain=[production?'TERRANODE':'TERRANODE  /  STAGING',title,intro,link,expiry,help].filter(Boolean).join('\r\n\r\n');
  const html=`<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#f5f2e9;font:16px/1.55 Arial,sans-serif;color:#26352f">
    <div style="max-width:504px;margin:auto;background:#fffefa;border-radius:14px;padding:28px">
    <div style="font-weight:bold;letter-spacing:2px">TERRANODE ${production?'':'<span style="color:#914727;font-size:11px"> / STAGING</span>'}</div>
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

function websiteMessage(to,{link,code,portalCode,received,followup,production}){
  const subject=(portalCode?'Your Node login code':code?'Your verification code':received?(followup?'New message on a website enquiry':'New website enquiry'):'An update from Terranode')+(production?'':' (staging)');
  const body=code?'Your code is '+code+'. It expires in 10 minutes. Use it only on the Terranode page where you requested it.':
    received?(followup?'A client or vendor replied in the Operating Hub: ':'A verified website request is ready in the Operating Hub: ')+received:
    'You have a reply from Terranode. View it in your private enquiry profile: '+link;
  return Buffer.from(['From: Terranode <'+ownerEmail+'>','To: '+to,'Reply-To: '+ownerEmail,
    'Subject: Terranode | '+subject,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64','',encode((production?'TERRANODE':'TERRANODE / STAGING')+'\r\n\r\n'+body+
      '\r\n\r\nIf you did not request this email, you can ignore it. Contact info@terranode.ca for help.')].join('\r\n')).toString('base64url');
}

export function invitationMail(db,auth,origin,env,production=false){
  const authorization=mailAuthorization(db,auth,origin,env);
  async function send(version,details){
    let entry;
    try{entry=await authorization.access(version)}
    catch{return 'failed'}
    try{
      const r=await fetch(sendURL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{...headers(entry.token),'Content-Type':'application/json'},body:JSON.stringify({raw:mailMessage({...details,production})})});
      if(r.ok)return (await r.json()).id?'sent':'unknown';
      if([401,403].includes(r.status))authorization.rejected(entry);
      return r.status>=500||r.status===408?'unknown':'failed';
    }catch{return 'unknown'}
  }

  // Reserve exactly one attempt inside the same transaction as the grant.
  // Return a callback so no live link leaves the app until the commit succeeds.
  async function prepare(tx,p,result,request){
    ownerFresh(p);
    const sender=await authorization.sender(tx);
    requireThat(sender&&sender.subject===p.subject,412,reconnect);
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
      Object.assign(details,{to:account.email,kind:account.kind,replacement:request.action==='resend',
        link:origin+'/invite?role='+account.kind+'#'+result.invite,until:access.inviteUntil});
    }
    const ref=account?.id||'owner';
    const who=actor(p),revision=result?.revision||0;
    const limit=await one(tx,`SELECT count(*)::int AS n FROM audit WHERE action LIKE 'mail.%.request'
      AND at>now()-interval '1 hour'`);
    requireThat(limit.n<30,429,'The email limit is 30 attempts per hour. Create a link only or try again later.');
    await audit(tx,who,action+'.request',ref,revision);
    return async()=>{
      const delivery=await send(sender.version,details);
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
      }catch{console.error('Mail status unavailable')}
      return delivery;
    };
  }
  function proposal(sender,to,{link,code}){
    requireThat(sender?.version,412,reconnect);
    requireThat(mailbox.test(to)&&to.length<=160);
    return ()=>send(sender.version,{to,proposal:true,link,code});
  }
  function website(sender,to,{link,code,received,followup=false}){
    requireThat(sender?.version,412,reconnect);
    requireThat(mailbox.test(to)&&to.length<=160);
    requireThat(typeof followup==='boolean'&&(!followup||!!received)&&
      (code?typeof code==='string'&&/^\d{6}$/.test(code):received?
      to===ownerEmail&&received.startsWith(origin+'/admin/enquiries?request=')&&/^[a-f0-9-]{36}$/.test(received.split('=').at(-1)):link===origin+'/connect?inbox=1'));
    return ()=>send(sender.version,{to,website:true,link,code,received,followup});
  }
  function portalCode(sender,to,code){
    requireThat(sender?.version,412,reconnect);
    requireThat(mailbox.test(to)&&to.length<=160&&/^\d{6}$/.test(code));
    return ()=>send(sender.version,{to,portalCode:true,code});
  }
  const {start,begin,finish,check,sender,status,disconnect}=authorization;
  return {start,begin,finish,check,sender,status,disconnect,prepare,proposal,website,portalCode};
}
