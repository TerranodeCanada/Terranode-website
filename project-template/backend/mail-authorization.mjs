import {ownerEmail} from '../access-data.mjs';
import {offlineGrant,recordGrant} from './owner-grant.mjs';
import {one} from './database.mjs';
import {now,ownerFresh,requireThat} from './rules.mjs';

const issuer='https://accounts.google.com';


// The mailbox is a workspace integration. Only setup and owner actions use an
// owner session. Each delivery checks the live grant, even for a cached token.
export function mailAuthorization(db,auth,origin,env,service='gmail'){
  const grant=offlineGrant(db,auth,origin,env,service);
  const table=service==='business'?'business_grant':'gmail_grant';
  const fromOwner=' FROM '+table+' g JOIN owner_passkey o USING(id) WHERE g.id=1';
  const record=(tx,p,event)=>recordGrant(tx,p,service,service+'.'+event);
  const reconnect=service==='business'?'Connect Business Development as '+ownerEmail+'.':'Connect Gmail as '+ownerEmail+' or share the link manually.';
  let cached,pending,problem;
  const lookup=tx=>one(tx,'SELECT g.version,g.renewed_at,o.subject'+fromOwner);
  async function sender(tx){
    const row=grant&&await lookup(tx);
    if(row&&!(problem?.locked&&problem.version===row.version))
      return {issuer,subject:row.subject,version:row.version};
  }
  async function status(tx,p){
    const row=await lookup(tx);
    const issue=row&&problem?.version===row.version?problem:null;
    return {email:ownerEmail,configured:!!grant,connected:!!(row&&grant&&!issue?.locked),
      saved:!!row,renewed:row?.renewed_at||null,problem:issue?.message||'',fresh:p.authTime>=now()-600};
  }
  async function disconnect(tx,p){
    ownerFresh(p);
    await tx.query("DELETE FROM logins WHERE flow->>'step' IN ($1,$2)",[service,service+'-exchange']);
    if(await one(tx,'DELETE FROM '+table+' WHERE id=1 RETURNING id'))await record(tx,p,'disconnect');
    cached=problem=null;
  }
  async function renew(version){
    // Serialize grant rotation across overlapping Render instances. No
    // invitation, workspace or quote transaction waits on Google's network.
    const result=await db.transaction(async tx=>{
      const g=await one(tx,'SELECT g.version,g.sealed,o.subject,o.credential_id AS passkey'+fromOwner+' FOR UPDATE OF g');
      if(!g||g.version!==version)return null;
      try{return await grant.renew(g,tx)}
      catch(err){
        if(err.status!==401)throw err;
        await tx.query('DELETE FROM '+table+' WHERE version=$1',[version]);
        await record(tx,{issuer,subject:g.subject},'reauthorize');
        return null;
      }
    });
    requireThat(result,412,reconnect);
    problem=null;
    return result;
  }
  async function access(version,force=false){
    requireThat(grant&&version,412,reconnect);
    if(force||cached?.version!==version||cached.expires<=now()){
      if(pending?.version!==version){
        const renewal=renew(version);
        pending={version,renewal};
        const clear=()=>{if(pending?.renewal===renewal)pending=null};
        renewal.then(clear,clear);
      }
      try{cached=await pending.renewal}
      catch(err){
        const locked=err.status===412;
        problem={version,locked,message:locked?'Check the saved Gmail authorization or reconnect.':
          'Google could not verify the connection. Try checking again shortly.'};
        throw err;
      }
    }
    const entry=cached;
    const valid=await db.transaction(tx=>one(tx,'SELECT 1 FROM '+table+' WHERE version=$1',[version]));
    requireThat(valid&&entry.version===version,412,reconnect);
    return entry;
  }
  function rejected(entry){
    // Never replay a submitted message. Refresh before the next new send.
    if(cached===entry)cached=null;
  }
  async function start(){
    if(!grant)return;
    try{
      const current=await db.transaction(lookup);
      if(current)await access(current.version);
    }catch{/* Status reports the failure. A later request can retry renewal. */}
  }
  async function begin(id){
    requireThat(grant,503,'The Google client is unavailable.');
    return grant.start(id);
  }
  async function finish(id,url){
    requireThat(grant,503);
    const version=await grant.finish(id,url);
    try{await access(version,true)}catch{/* The next page shows the renewal result. */}
  }
  async function check(p){
    ownerFresh(p);
    const current=await db.transaction(lookup);
    requireThat(current&&current.subject===p.subject,412,reconnect);
    try{await access(current.version,true)}catch{/* Return the sanitized status. */}
    return db.transaction(tx=>status(tx,p));
  }
  return {start,begin,finish,check,sender,status,disconnect,access,rejected};
}
