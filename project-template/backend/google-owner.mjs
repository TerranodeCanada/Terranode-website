import {createRemoteJWKSet,jwtVerify} from 'jose';
import {generateAuthenticationOptions,generateRegistrationOptions,
  verifyAuthenticationResponse,verifyRegistrationResponse} from '@simplewebauthn/server';
import {ownerEmail} from '../access-data.mjs';
import {one,audit} from './database.mjs';
import {signIn,ownerBinding} from './auth.mjs';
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
  const approval=env.OWNER_RECOVERY;
  if(!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)||
    [enrollment,approval].some(value=>value&&!/^[a-f0-9]{64}$/.test(value))||
    (approval&&approval===enrollment))throw Error('Invalid owner sign-in settings.');
  const rpID=new URL(origin).hostname;

  // A new HttpOnly cookie at each step binds the browser to one short-lived
  // server challenge. Consuming it commits even when a later check fails.
  async function save(name,flow,seconds,setCookie,beforeSave){
    const secret=token(),digest=hash(secret);
    const expires=now()+seconds;
    await db.transaction(async tx=>{
      if(beforeSave)await beforeSave(tx);
      await tx.query('DELETE FROM logins WHERE expires<=$1',[now()]);
      await tx.query('INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)',
        [digest,JSON.stringify({...flow,clientId}),expires]);
    });
    setCookie(name,secret,seconds);
    return {fingerprint:digest,expires};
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
  // A request is bound to the existing key, Google identity and requesting
  // browser. It can neither enroll the first owner nor open an admin session.
  async function requestRecovery(flow,digest,setCookie){
    const {step,subject,keyId,expires,candidate}=flow;
    guard(step==='verify'&&!candidate&&keyId&&expires>now(),retry);
    return save('recover',{step:'recover',subject,keyId},3600,setCookie,async tx=>{
      const key=await one(tx,'SELECT subject,credential_id FROM owner_passkey WHERE id=1 FOR UPDATE');
      guard(key?.subject===subject&&key.credential_id===keyId&&expires>now(),retry);
      const requester=actor({issuer,subject});
      const recent=await one(tx,`SELECT count(*) AS requests FROM audit
        WHERE actor=$1 AND action='owner.recovery.requested' AND at>now()-interval '1 hour'`,[requester]);
      requireThat(Number(recent.requests)<3,429,'Recovery request limit reached. Try again in one hour.');
      await tx.query("DELETE FROM logins WHERE digest=$1 AND flow->>'step'='recover'",[digest('recover')]);
      await audit(tx,requester,'owner.recovery.requested','owner',0);
    });
  }
  async function pendingRecovery(tx,digest,key){
    const fingerprint=digest('recover');
    const row=await one(tx,'SELECT flow,expires FROM logins WHERE digest=$1 AND expires>$2',[fingerprint,now()]);
    const f=row?.flow;
    if(f?.step==='recover'&&f.clientId===clientId&&f.subject===key.subject&&f.keyId===key.credential_id)
      return {fingerprint,expires:Number(row.expires)};
  }
  async function approved(tx,digest,flow,pinned){
    if(!flow.replacement){
      guard(!pinned);
      return paired(tx,digest);
    }
    const {fingerprint,keyId}=flow.replacement;
    guard(approval&&approval===fingerprint&&pinned?.subject===flow.subject&&pinned.credential_id===keyId);
    guard((await pendingRecovery(tx,digest,pinned))?.fingerprint===approval,retry);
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
  // Ordinary Team access uses Google's verified, already enrolled account.
  // Never bootstrap an owner from an email address or follow a reassigned one.
  async function workspaceSession(subject,browser,digest){
    return db.transaction(async tx=>{
      const owner=await one(tx,'SELECT subject,credential_id FROM owner_passkey WHERE id=1 FOR UPDATE');
      if(!owner){
        await paired(tx,digest);
        return null;
      }
      guard(owner.subject===subject,forbidden);
      const principal={email:ownerEmail,subject,issuer,audience:'owner',authTime:now(),
        googleClient:clientId,enrollmentId:owner.credential_id,browser};
      return signIn(tx,principal,ownerFlow,digest('owner'));
    });
  }
  function openWorkspace(session,setCookie){
    setCookie(flowCookie,'',0);
    setCookie('owner',session.secret,session.age);
    return {url:session.path};
  }
  async function options(subject,credential,expires,setCookie,{candidate,replacement,pending}={}){
    const base={rpID,timeout:90000};
    const opts=credential?await generateAuthenticationOptions({...base,
      allowCredentials:[{id:credential.credential_id}],userVerification:'required'}):
      await generateRegistrationOptions({...base,rpName:env.OPERATIONS_MODE==='admin-production'?'Terranode Admin':'Terranode Admin Staging',
        userName:ownerEmail,userDisplayName:'Terranode owner',attestationType:'none',
        excludeCredentials:replacement?[{id:replacement.keyId}]:[],
        authenticatorSelection:{residentKey:'required',userVerification:'required'}});
    const step=credential?'verify':'register';
    const seconds=Math.min(120,expires-now());
    guard(seconds>0,retry);
    await save(flowCookie,{step,subject,challenge:opts.challenge,userHandle:opts.user?.id,
      keyId:credential?.credential_id,expires,candidate,replacement},seconds,setCookie);
    return {step,options:opts,replacing:!!replacement,canRecover:!!credential&&!candidate,pending};
  }
  async function complete(flow,response,digest,setCookie,browser){
    const {step,subject,challenge,expires,candidate,replacement}=flow;
    guard(['register','verify'].includes(step)&&expires>now()&&response?.type==='public-key');
    const check={response,expectedOrigin:origin,expectedRPID:rpID,
      expectedChallenge:challenge,requireUserVerification:true};
    if(step==='register'){
      await db.transaction(async tx=>approved(tx,digest,flow,
        await one(tx,'SELECT subject,credential_id FROM owner_passkey WHERE id=1')));
      const result=await verifyRegistrationResponse(check).catch(()=>null);
      guard(result?.verified&&result.registrationInfo.userVerified);
      const {id,publicKey,counter}=result.registrationInfo.credential;
      guard(id!==replacement?.keyId);
      const pending={credential_id:id,public_key:Buffer.from(publicKey).toString('base64url'),
        counter,user_handle:flow.userHandle};
      // Registration alone grants no session. Require an assertion from the
      // new key before pinning the Google subject or opening the workspace.
      return options(subject,pending,expires,setCookie,{candidate:pending,replacement});
    }
    const session=await db.transaction(async tx=>{
      const pinned=await one(tx,'SELECT * FROM owner_passkey WHERE id=1 FOR UPDATE');
      if(candidate)await approved(tx,digest,flow,pinned);
      else guard(!replacement&&pinned?.subject===subject);
      const key=candidate||pinned;
      guard(key.credential_id===flow.keyId&&response.id===key.credential_id&&
        (response.response?.userHandle==null||response.response.userHandle===key.user_handle));
      const result=await verifyAuthenticationResponse({...check,credential:{
        id:key.credential_id,publicKey:Buffer.from(key.public_key,'base64url'),counter:Number(key.counter)}
      }).catch(()=>null);
      guard(result?.verified&&result.authenticationInfo.userVerified&&expires>now());
      const counter=result.authenticationInfo.newCounter;
      const principal={email:ownerEmail,subject,issuer,audience:'owner',authTime:now(),
        googleClient:clientId,passkey:key.credential_id,browser};
      if(replacement){
        // Commit the change and invalidate earlier credentials together. The
        // subject never changes, even if the same email is later reassigned.
        guard(key.credential_id!==pinned.credential_id&&key.public_key!==pinned.public_key);
        await tx.query(`UPDATE owner_passkey SET credential_id=$1,public_key=$2,user_handle=$3,
          counter=$4,enrolled_at=now() WHERE id=1`,[key.credential_id,key.public_key,key.user_handle,counter]);
        await tx.query("DELETE FROM sessions WHERE audience='owner'");
        if(await one(tx,'DELETE FROM drive_grant WHERE id=1 RETURNING id'))
          await audit(tx,actor(principal),'drive.reauthorize','drive',0);
        if(await one(tx,'DELETE FROM gmail_grant WHERE id=1 RETURNING id'))
          await audit(tx,actor(principal),'gmail.reauthorize','gmail',0);
        if(await one(tx,'DELETE FROM business_grant WHERE id=1 RETURNING id'))
          await audit(tx,actor(principal),'business.reauthorize','business',0);
        await tx.query("DELETE FROM logins WHERE flow->>'clientId'=$1",[clientId]);
        await audit(tx,actor(principal),'owner.recovered','owner',0);
      }else if(candidate){
        await tx.query(`INSERT INTO owner_passkey(id,subject,credential_id,public_key,user_handle,counter)
          VALUES(1,$1,$2,$3,$4,$5)`,[subject,key.credential_id,key.public_key,key.user_handle,counter]);
        await tx.query('DELETE FROM logins WHERE digest=$1',[enrollment]);
        await audit(tx,actor(principal),'owner.enrolled','owner',0);
      }else{
        await tx.query('UPDATE owner_passkey SET counter=$1 WHERE id=1',[counter]);
        const cancelled=await one(tx,`DELETE FROM logins WHERE flow->>'step'='recover'
          AND flow->>'clientId'=$1 AND flow->>'subject'=$2 RETURNING 1`,[clientId,subject]);
        if(cancelled)await audit(tx,actor(principal),'owner.recovery.cancelled','owner',0);
      }
      return signIn(tx,principal,ownerFlow,digest('owner'));
    });
    setCookie('enroll','',0);
    setCookie('recover','',0);
    return openWorkspace(session,setCookie);
  }

  return {
    owner:{issuer},google:true,
    async passkeyPending(digest){
      return !!await db.transaction(tx=>one(tx,`SELECT 1 FROM logins WHERE digest=$1 AND expires>$2
        AND flow->>'step'='options' AND flow->>'clientId'=$3 AND flow->>'purpose'='passkey'`,
        [digest(flowCookie),now(),clientId]));
    },
    async accepts(tx,p){
      return p.googleClient===clientId&&p.issuer===issuer&&p.email===ownerEmail&&p.audience==='owner'&&
        !!await one(tx,'SELECT id FROM owner_passkey WHERE id=1 AND subject=$1 AND credential_id=$2',[p.subject,ownerBinding(p)]);
    },
    async security(tx,p){
      return one(tx,`SELECT EXISTS(SELECT 1 FROM logins WHERE flow->>'step'='recover'
        AND flow->>'subject'=$1 AND flow->>'clientId'=$2 AND flow->>'keyId'=$3 AND expires>$4) AS pending,
        (SELECT max(at) FROM audit WHERE actor=$5 AND action='owner.recovered') AS replaced`,
        [p.subject,clientId,ownerBinding(p),now(),actor(p)]);
    },
    async step(path,body,digest,setCookie,browser){
      if(path==='/auth/prepare'){
        guard(!await db.transaction(tx=>one(tx,'SELECT id FROM owner_passkey WHERE id=1')));
        return save('enroll',{step:'enroll'},3600,setCookie);
      }
      if(path==='/auth/start'){
        guard(body.next==='/admin'&&!body.invite);
        const nonce=token();
        const purpose=body.managePasskey===true?'passkey':'workspace';
        await save(flowCookie,{step:'google',nonce,purpose},300,setCookie);
        return {clientId,nonce};
      }
      const flow=await take(digest);
      if(path==='/auth/recover')return requestRecovery(flow,digest,setCookie);
      if(path==='/auth/google'){
        guard(flow.step==='google');
        const subject=await googleIdentity(body.credential,flow.nonce);
        guard(flow.purpose==='workspace'||flow.purpose==='passkey',retry);
        if(flow.purpose==='workspace'){
          const session=await workspaceSession(subject,browser,digest);
          if(session)return openWorkspace(session,setCookie);
        }
        // Only approved first setup or explicit key management reaches WebAuthn.
        await save(flowCookie,{step:'options',purpose:'passkey',subject,expires:now()+300},300,setCookie);
        return {url:'/login/passkey'};
      }
      if(path==='/auth/options'){
        const useCurrent=flow.replacement&&body.useCurrent===true;
        guard(flow.step==='options'&&flow.purpose==='passkey'||useCurrent);
        const {key,pending}=await db.transaction(async tx=>{
          const row=await one(tx,'SELECT subject,credential_id FROM owner_passkey WHERE id=1');
          if(!row){
            await paired(tx,digest);
            return {};
          }
          guard(row.subject===flow.subject);
          return {key:row,pending:await pendingRecovery(tx,digest,row)};
        });
        if(!useCurrent&&pending&&pending.fingerprint===approval){
          const replacement={fingerprint:approval,keyId:key.credential_id};
          return options(flow.subject,null,Math.min(flow.expires,pending.expires),setCookie,{replacement});
        }
        return options(flow.subject,key,flow.expires,setCookie,{pending:useCurrent?undefined:pending});
      }
      guard(path==='/auth/passkey');
      try{return await complete(flow,body.response,digest,setCookie,browser)}
      catch(err){
        // Only an already verified Workspace identity can reach a passkey
        // challenge. Keep failures out of the transaction that rolled back.
        if(err.status===403&&(flow.replacement||flow.step==='verify'&&!flow.candidate)){
          const action=flow.replacement?'owner.recovery.denied':'owner.signin.denied';
          await db.transaction(tx=>audit(tx,actor({issuer,subject:flow.subject}),action,'owner',0));
        }
        throw err;
      }
    }
  };
}
