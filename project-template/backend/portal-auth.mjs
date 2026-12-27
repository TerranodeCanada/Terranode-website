import {generateAuthenticationOptions,generateRegistrationOptions,
  verifyAuthenticationResponse,verifyRegistrationResponse} from '@simplewebauthn/server';
import {one} from './database.mjs';
import {destination,signIn} from './auth.mjs';
import {now,token,hash,today,requireThat} from './rules.mjs';

const flowCookie='flow-portal';
const audience='portal';
const guard=value=>requireThat(value,403,'Check your invitation details or passkey and try again.');
const hasProject=`EXISTS (SELECT 1 FROM grants g WHERE g.account=a.id AND (g.last_day='' OR g.last_day>=$1))`;

// Only legacy two-part invitations can enter passkey enrollment. Never accept
// a new member link here, even if the caller supplies an arbitrary second value.
const legacyDigest=(link,code)=>hash('portal:'+link+':'+code.replace(/[\s-]/g,'').toUpperCase());
async function invited(tx,invite,email){
  const account=await one(tx,`SELECT a.id,a.kind,a.email FROM accounts a JOIN invitations i ON i.account=a.id
    WHERE i.digest=$2 AND a.email=$3 AND a.state='pending' AND a.until_day>=$1 AND ${hasProject}`,
    [today(),invite,email]);
  guard(account);
  return account;
}

export function portalPasskeys(db,origin,production=false){
  const issuer=origin+'/portal';
  const rpID=new URL(origin).hostname;
  const base={rpID,timeout:90000};

  async function challenge(flow,options,digest,setCookie){
    const secret=token();
    const pending={...flow,issuer,audience,challenge:options.challenge};
    await db.transaction(async tx=>{
      await tx.query(`DELETE FROM logins WHERE expires<=$1 OR (digest=$2 AND flow->>'issuer'=$3)`,
        [now(),digest(flowCookie),issuer]);
      await tx.query('INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)',
        [hash(secret),JSON.stringify(pending),now()+120]);
    });
    setCookie(flowCookie,secret,120);
    return {step:flow.step,options};
  }

  async function start(body,digest,setCookie){
    const remember=body.remember===true;
    if(body.invite!==undefined){
      const {invite,code,email}=body;
      guard(typeof invite==='string'&&/^[\w-]{43}$/.test(invite)&&typeof code==='string'&&
        /^[a-f0-9]{16}$/i.test(code.replace(/[\s-]/g,''))&&typeof email==='string'&&email.length<=160);
      const proof=legacyDigest(invite,code);
      const a=await db.transaction(tx=>invited(tx,proof,email.trim().toLowerCase()));
      const options=await generateRegistrationOptions({...base,rpName:production?'Terranode Portals':'Terranode Portals · Staging',
        userName:a.email+' · '+a.kind,userDisplayName:'Terranode '+a.kind,attestationType:'none',
        authenticatorSelection:{residentKey:'required',userVerification:'required'}});
      return challenge({step:'register',invite:proof,account:a.id,email:a.email,subject:options.user.id,remember},
        options,digest,setCookie);
    }
    guard(typeof body.next==='string'&&destination.test(body.next)&&body.next!=='/admin');
    return challenge({step:'verify',next:body.next,remember},
      await generateAuthenticationOptions({...base,userVerification:'required'}),digest,setCookie);
  }

  async function complete(response,digest,setCookie){
    // Consume before verification, even if verification fails. Owner flows
    // have separate cookies, challenges and a separate credential table.
    const pending=await db.transaction(tx=>one(tx,`DELETE FROM logins WHERE digest=$1 AND expires>$2
      AND flow->>'issuer'=$3 RETURNING flow,expires`,[digest(flowCookie),now(),issuer]));
    guard(pending&&response?.type==='public-key'&&typeof response.id==='string');
    const {flow}=pending;
    const check={response,expectedOrigin:origin,expectedRPID:rpID,
      expectedChallenge:flow.challenge,requireUserVerification:true};
    if(flow.step==='register'){
      const result=await verifyRegistrationResponse(check).catch(()=>null);
      guard(result?.verified&&result.registrationInfo.userVerified);
      const {id,publicKey,counter}=result.registrationInfo.credential;
      const candidate={credential_id:id,public_key:Buffer.from(publicKey).toString('base64url'),counter};
      const options=await generateAuthenticationOptions({...base,userVerification:'required',allowCredentials:[{id}]});
      return challenge({...flow,step:'verify',candidate},options,digest,setCookie);
    }
    guard(flow.step==='verify');
    const session=await db.transaction(async tx=>{
      // Serialize with project edits, cancellations, reissues and revocations.
      await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR UPDATE');
      const a=flow.invite?await invited(tx,flow.invite,flow.email):
        await one(tx,`SELECT a.id,a.email,a.subject,a.kind,k.credential_id,k.public_key,k.counter
          FROM portal_passkeys k JOIN accounts a ON a.id=k.account
          WHERE k.credential_id=$2 AND a.issuer=$3 AND a.state='active' AND ${hasProject} FOR UPDATE`,
          [today(),response.id,issuer]);
      guard(a&&(flow.invite?a.id===flow.account:a.kind===flow.next.split('/')[1]));
      const key=flow.candidate||a;
      const subject=flow.subject||a.subject;
      guard(key.credential_id===response.id&&(response.response?.userHandle===subject||
        flow.candidate&&response.response?.userHandle==null));
      const result=await verifyAuthenticationResponse({...check,credential:{id:key.credential_id,
        publicKey:Buffer.from(key.public_key,'base64url'),counter:Number(key.counter)}}).catch(()=>null);
      guard(result?.verified&&result.authenticationInfo.userVerified&&pending.expires>now());
      const counter=result.authenticationInfo.newCounter;
      const principal={issuer,subject,email:a.email,kind:a.kind,audience,authTime:now()};
      const s=await signIn(tx,principal,flow,digest(audience));
      if(flow.candidate){
        await tx.query(`INSERT INTO portal_passkeys(account,credential_id,public_key,counter)
          VALUES ($1,$2,$3,$4)`,[a.id,key.credential_id,key.public_key,counter]);
      }else await tx.query('UPDATE portal_passkeys SET counter=$2 WHERE account=$1',[a.id,counter]);
      return s;
    });
    setCookie(flowCookie,'',0);
    setCookie(audience,session.secret,session.age);
    return {url:session.path};
  }
  return {
    step(path,body,digest,setCookie){
      return path==='/auth/portal/options'?start(body,digest,setCookie):complete(body.response,digest,setCookie);
    },
    accepts:p=>p.audience===audience&&p.issuer===issuer&&['client','vendor'].includes(p.kind)
  };
}
