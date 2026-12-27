import {randomInt,timingSafeEqual} from 'node:crypto';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {one,audit} from './database.mjs';
import {signIn,destination} from './auth.mjs';
import {now,token,hash,today,memberInviteDigest,requireThat} from './rules.mjs';

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const googleIssuer='https://accounts.google.com';
// Loading the Google button in another tab must not replace a pending email challenge.
const codeCookie='flow-member',googleCookie='flow-member-google';
const portal='portal';
const denied='Check your sign-in details and try again.';
const guard=(valid,message=denied)=>requireThat(valid,403,message);
const memberEmail=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const access=`EXISTS(SELECT 1 FROM grants g WHERE g.account=a.id AND
  (g.last_day='' OR g.last_day>=$1))`;
const codeDigest=(secret,code)=>hash('member:'+secret+':'+code);

function input(body){
  const {kind,next,remember,invite}=body;
  guard(['client','vendor'].includes(kind)&&typeof next==='string'&&destination.test(next)&&
    next.split('/')[1]===kind&&typeof remember==='boolean');
  let proof=null;
  if(invite!==undefined){
    guard(typeof invite==='string'&&/^[\w-]{43}$/.test(invite)&&body.code===undefined);
    proof=memberInviteDigest(invite);
  }
  return {kind,next,remember,invite:proof,audience:portal};
}

function emailOf(value){
  const email=typeof value==='string'?value.trim().toLowerCase():'';
  guard(email.length<=160&&memberEmail.test(email));
  return email;
}

// The invitation and project assignment remain the authority. Google never
// creates a portal account, even when its email address matches a contact.
async function accountFor(tx,flow,email,issuer){
  if(flow.invite)return one(tx,`SELECT a.id,a.email,a.kind,a.subject,a.issuer,a.state FROM accounts a
    JOIN invitations i ON i.account=a.id WHERE i.digest=$2 AND ($3::text IS NULL OR a.email=$3) AND
    a.kind=$4 AND a.state='pending' AND a.until_day>=$1 AND ${access} FOR UPDATE OF a`,
    [today(),flow.invite,email??null,flow.kind]);
  return one(tx,`SELECT a.id,a.email,a.kind,a.subject,a.issuer,a.state FROM accounts a
    WHERE a.email=$2 AND a.kind=$3 AND a.issuer=$4 AND a.state='active' AND
    a.until_day>=$1 AND ${access} FOR UPDATE`,[today(),email,flow.kind,issuer]);
}

function principalFor(account,issuer){
  return {audience:portal,issuer,subject:account.subject||account.id,
    email:account.email,kind:account.kind,authTime:now()};
}

// Gmail and Workspace email ownership is authoritative only when Google
// asserts the matching hosted domain. Other Google identities get a code.
export function authoritativeGoogleEmail(claims,email){
  const domain=email.split('@')[1];
  return domain==='gmail.com'||claims.hd===domain&&typeof claims.hd==='string';
}

export function memberSignIn(db,origin,mail,clientId,googleKeys=keys){
  if(clientId&&!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId))
    throw Error('Invalid portal Google client ID.');
  const issuer=origin+'/portal';

  async function save(flow,seconds,setCookie,secret=token()){
    await db.transaction(async tx=>{
      await tx.query('DELETE FROM logins WHERE expires<=$1',[now()]);
      await tx.query('INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)',
        [hash(secret),JSON.stringify(flow),now()+seconds]);
    });
    setCookie(googleCookie,secret,seconds);
    return secret;
  }
  async function take(digest){
    const row=await db.transaction(tx=>one(tx,'DELETE FROM logins WHERE digest=$1 AND expires>$2 RETURNING flow',
      [digest(googleCookie),now()]));
    guard(row?.flow?.member===true);
    return row.flow;
  }
  async function rate(tx,email,verifiedGoogle=false){
    const actor='portal#'+hash(email);
    const recent=await one(tx,`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE actor=$1)::int AS own,
      count(*) FILTER (WHERE actor=$1 AND at>now()-interval '60 seconds')::int AS minute
      FROM audit WHERE action='mail.portal.request' AND at>now()-interval '1 hour'`,[actor]);
    requireThat(recent.total<60&&recent.own<5&&(verifiedGoogle||!recent.minute),429,
      'Please wait before requesting another code. Check your inbox first.');
    await audit(tx,actor,'mail.portal.request','login',0);
  }
  async function beginCode(flow,email,setCookie){
    const secret=token(),code=String(randomInt(0,1_000_000)).padStart(6,'0');
    const prepared=await db.transaction(async tx=>{
      // Match the lock order used by verification and by the owner replacing a link.
      if(flow.invite)await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
      const account=await accountFor(tx,flow,email,issuer);
      guard(account||!flow.invite,'Open your newest invitation or ask Terranode for a new link.');
      // An invitation never accepts a substitute delivery address from the browser.
      const recipient=account?.email??email;
      await rate(tx,recipient,!!flow.googleSubject);
      const sender=await mail.sender(tx);
      requireThat(sender,412,'Email sign-in is temporarily unavailable. Contact Terranode.');
      if(!account)return null;
      const deliver=mail.portalCode(sender,recipient,code);
      await tx.query(`DELETE FROM logins WHERE expires<=$1 OR
        (flow->>'invite'=$2 AND flow->>'step'='code' AND flow->>'memberAccount'=$3)`,
        [now(),flow.invite,account.id]);
      await tx.query('INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)',
        [hash(secret),JSON.stringify({...flow,member:true,step:'code',email:recipient,
          memberAccount:account.id,codeHash:codeDigest(hash(secret),code),failures:0}),now()+600]);
      return deliver;
    });
    if(prepared){
      setCookie(codeCookie,secret,600);
      const delivery=await prepared();
      requireThat(delivery==='sent',503,'The code could not be delivered. Try again shortly.');
    }
    // A forwarded link must not reveal the invited address.
    return flow.invite?{step:'code'}:{step:'code',email};
  }
  async function googleIdentity(credential,nonce){
    guard(typeof credential==='string'&&credential.length<12000);
    const {payload:c}=await jwtVerify(credential,googleKeys,{algorithms:['RS256'],
      issuer:[googleIssuer,'accounts.google.com'],audience:clientId,
      requiredClaims:['exp','iat','sub','nonce'],maxTokenAge:300,clockTolerance:10}).catch(()=>({}));
    guard(c?.nonce===nonce&&c.aud===clientId&&(c.azp===undefined||c.azp===clientId)&&
      c.email_verified===true&&typeof c.sub==='string'&&c.sub.length>0&&c.sub.length<=255);
    return {subject:c.sub,email:emailOf(c.email),claims:c};
  }
  async function enter(tx,flow,account,digest){
    guard(account);
    const session=await signIn(tx,principalFor(account,issuer),flow,digest(portal));
    return session;
  }
  function opened(session,setCookie){
    setCookie(googleCookie,'',0);
    setCookie(codeCookie,'',0);
    setCookie(portal,session.secret,session.age);
    return {url:session.path};
  }

  return {
    configured:!!clientId,
    async step(path,body,digest,setCookie){
      if(path==='/auth/portal/google/start'){
        requireThat(clientId,503,'Google sign-in is being prepared. Use an email code for now.');
        const flow=input(body);
        if(flow.invite&&body.email!==undefined)flow.email=emailOf(body.email);
        const nonce=token();
        await save({...flow,member:true,step:'google',nonce},300,setCookie);
        return {clientId,nonce};
      }
      if(path==='/auth/portal/google'){
        const flow=await take(digest);
        guard(flow.step==='google'&&clientId);
        guard(typeof body.remember==='boolean');
        flow.remember=body.remember;
        if(body.invite!==undefined){
          const details=input({kind:flow.kind,next:flow.next,remember:flow.remember,
            invite:body.invite,code:body.code});
          guard(!flow.invite||flow.invite===details.invite);
          flow.invite=details.invite;
          if(body.email!==undefined)flow.email=emailOf(body.email);
        }
        const identity=await googleIdentity(body.credential,flow.nonce);
        guard(!flow.email||flow.email===identity.email);
        const result=await db.transaction(async tx=>{
          await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
          const mapped=await one(tx,`SELECT a.id,a.email,a.kind,a.subject,a.issuer,a.state FROM portal_google g
            JOIN accounts a ON a.id=g.account WHERE g.subject=$2 AND g.kind=$3 AND a.email=$4
            AND a.issuer=$5 AND a.state='active' AND a.until_day>=$1 AND ${access} FOR UPDATE OF a`,
            [today(),identity.subject,flow.kind,identity.email,issuer]);
          if(mapped&&flow.invite)guard(false);
          if(mapped)return enter(tx,flow,mapped,digest);
          const account=await accountFor(tx,flow,identity.email,issuer);
          guard(account);
          if(!authoritativeGoogleEmail(identity.claims,identity.email))return null;
          const bound=await one(tx,`SELECT account FROM portal_google
            WHERE account=$1 OR (subject=$2 AND kind=$3)`,
            [account.id,identity.subject,flow.kind]);
          guard(!bound);
          const session=await enter(tx,flow,account,digest);
          await tx.query('INSERT INTO portal_google(account,subject,kind) VALUES($1,$2,$3)',
            [account.id,identity.subject,flow.kind]);
          return session;
        });
        if(result)return opened(result,setCookie);
        return beginCode({...flow,googleSubject:identity.subject},identity.email,setCookie);
      }
      if(path==='/auth/portal/email/start'){
        const flow=input(body),email=flow.invite&&body.email===undefined?null:emailOf(body.email);
        return beginCode(flow,email,setCookie);
      }
      guard(path==='/auth/portal/email/verify');
      const code=body.code;
      guard(typeof code==='string'&&/^\d{6}$/.test(code));
      const secretHash=digest(codeCookie);
      const result=await db.transaction(async tx=>{
        await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
        const row=await one(tx,'SELECT flow FROM logins WHERE digest=$1 AND expires>$2 FOR UPDATE',
          [secretHash,now()]);
        const flow=row?.flow;
        if(flow?.member!==true||flow.step!=='code')return {invalid:true};
        guard(typeof flow.codeHash==='string'&&/^[a-f0-9]{64}$/.test(flow.codeHash));
        const expected=Buffer.from(flow.codeHash,'hex');
        if(!timingSafeEqual(expected,Buffer.from(codeDigest(secretHash,code),'hex'))){
          const attempts=Number(flow.failures||0)+1;
          if(attempts>=5)await tx.query('DELETE FROM logins WHERE digest=$1',[secretHash]);
          else await tx.query(`UPDATE logins SET flow=jsonb_set(flow,'{failures}',$2::jsonb)
            WHERE digest=$1`,[secretHash,JSON.stringify(attempts)]);
          return {invalid:true};
        }
        const account=await accountFor(tx,flow,flow.email,issuer);
        guard(account?.id===flow.memberAccount);
        if(flow.googleSubject){
          const bound=await one(tx,`SELECT account FROM portal_google
            WHERE account=$1 OR (subject=$2 AND kind=$3)`,
            [account.id,flow.googleSubject,flow.kind]);
          guard(!bound);
        }
        const session=await enter(tx,flow,account,digest);
        if(flow.googleSubject)await tx.query('INSERT INTO portal_google(account,subject,kind) VALUES($1,$2,$3)',
          [account.id,flow.googleSubject,flow.kind]);
        await tx.query('DELETE FROM logins WHERE digest=$1',[secretHash]);
        return session;
      });
      guard(!result.invalid,'Check the code and try again.');
      return opened(result,setCookie);
    }
  };
}
