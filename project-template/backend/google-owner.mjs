import {createRemoteJWKSet,jwtVerify} from 'jose';
import {generateAuthenticationOptions,generateRegistrationOptions,
  verifyAuthenticationResponse,verifyRegistrationResponse} from '@simplewebauthn/server';
import {ownerEmail} from '../access-data.mjs';
import {one,audit} from './database.mjs';
import {signIn} from './auth.mjs';
import {now,token,hash,actor,forbidden,requireThat} from './rules.mjs';

const issuer='https://accounts.google.com';
const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const flowCookie='flow-owner';
const ownerFlow={next:'/admin',audience:'owner'};
const retry='Start again with your company Google account.';
const denied='Owner sign-in could not be verified. Start again.';
const pairFirst='Use the browser approved for first-time setup or request a new setup window.';
const guard=(valid,message=denied)=>requireThat(valid,403,message);

export function googleOwner(db,origin,env){
  const clientId=env.GOOGLE_OWNER_CLIENT_ID;
  const enrollment=env.OWNER_ENROLLMENT;
  if(!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)||
    (enrollment&&!/^[a-f0-9]{64}$/.test(enrollment)))throw Error('Invalid owner sign-in settings.');
  const rpID=new URL(origin).hostname;

  // A new HttpOnly cookie at each step binds the browser to one short-lived
  // server challenge. Consuming it commits even when a later check fails.
  async function save(name,flow,seconds,setCookie){
    const secret=token(),digest=hash(secret);
    await db.transaction(async tx=>{
      await tx.query('DELETE FROM logins WHERE expires<=$1',[now()]);
      await tx.query('INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)',
        [digest,JSON.stringify({...flow,clientId}),now()+seconds]);
    });
    setCookie(name,secret,seconds);
    return digest;
  }
  async function take(digest){
    const row=await db.transaction(tx=>one(tx,
      'DELETE FROM logins WHERE digest=$1 AND expires>$2 RETURNING flow',[digest(flowCookie),now()]));
    guard(row?.flow.clientId===clientId,retry);
    return row.flow;
  }
  // The public fingerprint is approved via Render. Possessing that fingerprint
  // cannot substitute for the corresponding browser cookie. No open signup.
  async function paired(tx,digest){
    guard(enrollment&&digest('enroll')===enrollment,pairFirst);
    const setup=await one(tx,'SELECT flow FROM logins WHERE digest=$1 AND expires>$2',[enrollment,now()]);
    guard(setup?.flow.step==='enroll'&&setup.flow.clientId===clientId,pairFirst);
  }
  async function googleIdentity(jwt,nonce){
    guard(typeof jwt==='string'&&jwt.length<12000);
    const {payload:c}=await jwtVerify(jwt,googleKeys,{
      algorithms:['RS256'],issuer:[issuer,'accounts.google.com'],audience:clientId,
      requiredClaims:['exp','iat','sub','nonce'],maxTokenAge:300,clockTolerance:10
    }).catch(()=>({}));
    guard(c&&c.nonce===nonce&&c.aud===clientId&&(c.azp===undefined||c.azp===clientId)&&
      c.email_verified===true&&c.hd==='terranode.ca'&&typeof c.email==='string'&&
      c.email.toLowerCase()===ownerEmail&&typeof c.sub==='string'&&c.sub.length>0&&c.sub.length<=255,forbidden);
    return c.sub;
  }
  async function options(subject,credential,expires,setCookie,candidate){
    const base={rpID,timeout:90000};
    const opts=credential?await generateAuthenticationOptions({...base,
      allowCredentials:[{id:credential.credential_id}],userVerification:'required'}):
      await generateRegistrationOptions({...base,rpName:'Terranode Admin Staging',
        userName:ownerEmail,userDisplayName:'Terranode owner',attestationType:'none',
        authenticatorSelection:{residentKey:'required',userVerification:'required'}});
    const step=credential?'verify':'register';
    const seconds=Math.min(120,expires-now());
    guard(seconds>0,retry);
    await save(flowCookie,{step,subject,challenge:opts.challenge,userHandle:opts.user?.id,
      keyId:credential?.credential_id,expires,candidate},seconds,setCookie);
    return {step,options:opts};
  }
  async function complete(flow,response,digest,setCookie){
    const {step,subject,challenge,expires,candidate}=flow;
    guard(['register','verify'].includes(step)&&expires>now()&&response?.type==='public-key');
    const check={response,expectedOrigin:origin,expectedRPID:rpID,
      expectedChallenge:challenge,requireUserVerification:true};
    if(step==='register'){
      await db.transaction(tx=>paired(tx,digest));
      const result=await verifyRegistrationResponse(check).catch(()=>null);
      guard(result?.verified&&result.registrationInfo.userVerified);
      const {id,publicKey,counter}=result.registrationInfo.credential;
      const pending={credential_id:id,public_key:Buffer.from(publicKey).toString('base64url'),
        counter,user_handle:flow.userHandle};
      // Registration alone grants no session. Require an assertion from the
      // new key before pinning the Google subject or opening the workspace.
      return options(subject,pending,expires,setCookie,pending);
    }
    const session=await db.transaction(async tx=>{
      const pinned=await one(tx,'SELECT * FROM owner_passkey WHERE id=1 FOR UPDATE');
      if(candidate){
        guard(!pinned);
        await paired(tx,digest);
      }else guard(pinned?.subject===subject);
      const key=candidate||pinned;
      guard(key.credential_id===flow.keyId&&response.id===key.credential_id&&
        (response.response?.userHandle==null||response.response.userHandle===key.user_handle));
      const result=await verifyAuthenticationResponse({...check,credential:{
        id:key.credential_id,publicKey:Buffer.from(key.public_key,'base64url'),counter:Number(key.counter)}
      }).catch(()=>null);
      guard(result?.verified&&result.authenticationInfo.userVerified&&expires>now());
      const counter=result.authenticationInfo.newCounter;
      const principal={email:ownerEmail,subject,issuer,audience:'owner',authTime:now(),
        googleClient:clientId,passkey:key.credential_id};
      if(candidate){
        await tx.query(`INSERT INTO owner_passkey(id,subject,credential_id,public_key,user_handle,counter)
          VALUES(1,$1,$2,$3,$4,$5)`,[subject,key.credential_id,key.public_key,key.user_handle,counter]);
        await tx.query('DELETE FROM logins WHERE digest=$1',[enrollment]);
        await audit(tx,actor(principal),'owner.enrolled','owner',0);
      }else await tx.query('UPDATE owner_passkey SET counter=$1 WHERE id=1',[counter]);
      return signIn(tx,principal,ownerFlow,digest('owner'));
    });
    setCookie(flowCookie,'',0);
    setCookie('enroll','',0);
    setCookie('owner',session.secret,session.age);
    return {url:session.path};
  }

  return {
    owner:{issuer},google:true,
    async accepts(tx,p){
      return p.googleClient===clientId&&p.issuer===issuer&&p.email===ownerEmail&&p.audience==='owner'&&
        !!await one(tx,'SELECT id FROM owner_passkey WHERE id=1 AND subject=$1 AND credential_id=$2',[p.subject,p.passkey]);
    },
    async step(path,body,digest,setCookie){
      if(path==='/auth/prepare'){
        guard(!await db.transaction(tx=>one(tx,'SELECT id FROM owner_passkey WHERE id=1')));
        const fingerprint=await save('enroll',{step:'enroll'},3600,setCookie);
        return {fingerprint};
      }
      if(path==='/auth/start'){
        guard(body.next==='/admin'&&!body.invite);
        const nonce=token();
        await save(flowCookie,{step:'google',nonce},300,setCookie);
        return {clientId,nonce};
      }
      const flow=await take(digest);
      if(path==='/auth/google'){
        guard(flow.step==='google');
        const subject=await googleIdentity(body.credential,flow.nonce);
        await save(flowCookie,{step:'options',subject,expires:now()+300},300,setCookie);
        return {url:'/login/passkey'};
      }
      if(path==='/auth/options'){
        guard(flow.step==='options');
        const key=await db.transaction(async tx=>{
          const row=await one(tx,'SELECT subject,credential_id FROM owner_passkey WHERE id=1');
          if(row)guard(row.subject===flow.subject);
          else await paired(tx,digest);
          return row;
        });
        return options(flow.subject,key,flow.expires,setCookie);
      }
      guard(path==='/auth/passkey');
      return complete(flow,body.response,digest,setCookie);
    }
  };
}
