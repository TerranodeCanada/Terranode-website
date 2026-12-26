import {ownerEmail} from '../access-data.mjs';
import {requireThat,forbidden,hash,token,now,actor} from './rules.mjs';
import {one,audit} from './database.mjs';
import {redeem} from './operations.mjs';

const staff=[ownerEmail,'dp@terranode.ca','ms@terranode.ca'];
export const destination=/^\/(?:admin|(?:client|vendor)(?:\/[a-zA-Z0-9_-]{1,100})?)$/;
export const cookieName=(secure,key)=>(secure?'__Host-':'')+'tn-'+key;
export function cookie(secure,key,value,age){
  return cookieName(secure,key)+'='+value+'; Path=/; HttpOnly; SameSite=Lax'+(secure?'; Secure':'')+
    (age==null?'':'; Max-Age='+age);
}

export function verifiedPrincipal(claims,audience,config) {
  const email=typeof claims?.email==='string'?claims.email.toLowerCase().trim():'';
  requireThat(claims?.iss&&claims.iss===config.issuer&&typeof claims.sub==='string'&&claims.sub.length&&
    claims.email_verified===true&&/^[^@\s]+@[^@\s]+$/.test(email),403,forbidden);
  const principal={email,issuer:claims.iss,subject:claims.sub,audience,authTime:now()};
  if(audience==='owner'){
    // Require explicit, signed upstream Workspace and MFA evidence from the
    // owner broker. A Google email or hosted-domain hint alone is insufficient.
    requireThat(email===ownerEmail&&claims.sub===config.ownerSubject&&claims.hd==='terranode.ca'&&
      claims.idp==='https://accounts.google.com'&&Array.isArray(claims.amr)&&claims.amr.includes('mfa')&&
      Number.isSafeInteger(claims.auth_time)&&claims.auth_time<=now()+30&&claims.auth_time>=now()-300,403,forbidden);
    principal.authTime=claims.auth_time;
  }else requireThat(!staff.includes(email)&&audience==='portal',403,forbidden);
  return principal;
}

// The enrollment ID binds a Google session to the owner's saved account.
// Only a session with an actual WebAuthn assertion carries a passkey field.
export const ownerBinding=p=>p.enrollmentId??p.passkey;
export const ownerIdle=1800;
export async function session(tx,digest,audience,touch=true){
  const idle=audience==='owner'?ownerIdle:7*86400;
  const active='WHERE digest=$1 AND audience=$2 AND expires>$3 AND last_seen>$4';
  const sql=touch?'UPDATE sessions SET last_seen=$3 '+active+' RETURNING principal':
    'SELECT principal FROM sessions '+active;
  const time=now();
  const row=await one(tx,sql,[digest,audience,time,time-idle]);
  requireThat(row,401,'Please sign in again.');
  return row.principal;
}

export async function logout(tx,digest,audience){
  const row=await one(tx,'DELETE FROM sessions WHERE digest=$1 AND audience=$2 RETURNING principal',[digest,audience]);
  if(row)await audit(tx,actor(row.principal),'logout',row.principal.audience,0);
}

export async function signIn(tx,principal,flow,prior){
  const {audience}=principal;
  requireThat(audience===flow.audience,403,forbidden);
  const path=flow.invite?await redeem(tx,principal,flow.invite):flow.next;
  if(audience==='portal'){
    const membership=await one(tx,`SELECT id FROM accounts WHERE issuer=$1 AND subject=$2 AND email=$3
      AND state='active' AND kind=$4`,[principal.issuer,principal.subject,principal.email,path.split('/')[1]]);
    requireThat(membership,403,forbidden);
  }
  const remember=audience==='portal'&&flow.remember;
  const ttl=audience==='owner'?8*3600:remember?30*86400:12*3600;
  const secret=token();
  await tx.query('DELETE FROM sessions WHERE (digest=$1 AND audience=$3) OR expires<=$2',[prior,now(),audience]);
  await tx.query(`INSERT INTO sessions(digest,audience,principal,expires,last_seen) VALUES($1,$2,$3,$4,$5)`,
    [hash(secret),audience,JSON.stringify(principal),now()+ttl,now()]);
  const googleOwner=audience==='owner'&&!!principal.googleClient;
  await audit(tx,actor(principal),googleOwner&&principal.enrollmentId?'owner.google.signin':'login',audience,0);
  // Returning to this browser can resume only the original server-side window.
  return {path,secret,age:remember||googleOwner?ttl:null};
}

export function flowFor({next,invite,remember}){
  requireThat(typeof next==='string'&&destination.test(next));
  const audience=next==='/admin'?'owner':'portal';
  requireThat(!invite||audience==='portal'&&typeof invite==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(invite));
  return {next,audience,invite:invite?hash(invite):null,remember:remember===true};
}
