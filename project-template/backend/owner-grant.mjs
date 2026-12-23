import {ownerEmail} from '../access-data.mjs';
import {ownerFresh,requireThat} from './rules.mjs';

const userInfo='https://openidconnect.googleapis.com/v1/userinfo';

// Each feature asks for its own grant. A token cannot establish a session.
export async function verifyGrant(p,accessToken,expiresIn){
  ownerFresh(p);
  const ttl=Math.min(Number(expiresIn),3600)-60;
  requireThat(typeof accessToken==='string'&&/^[\x21-\x7e]{20,8192}$/.test(accessToken)&&Number.isInteger(ttl)&&ttl>0);
  let identity;
  try{
    const r=await fetch(userInfo,{headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(6500),redirect:'error'});
    if(r.ok)identity=await r.json();
  }catch{/* Never relay provider errors or tokens to a browser or log. */}
  requireThat(identity?.sub===p.subject&&identity.email_verified===true&&identity.email===ownerEmail&&
    (!identity.hd||identity.hd==='terranode.ca'),403,'Google could not verify the staging owner. Connect '+ownerEmail+' again.');
  return ttl;
}
