import {randomUUID} from 'node:crypto';
import {directory} from '../access-data.mjs';
import {one,rows,audit} from './database.mjs';
import {actor,hash,requireThat,today} from './rules.mjs';

// A rollout switch only. This is never proof of identity. The portal still
// has to prove a live membership, current profile link and project assignment.
export const pilotMailbox='77ecb508719fe22ec63e8e10ca9f2b74a9d69f78b08bb0b601130360cf305308';
export const inPilot=(ctx,email)=>!ctx.production&&ctx.pilot&&hash(email)===ctx.pilot;

// The project ID chooses the job, the profile and account choose the audience.
// Expired/replaced assignments leave their history with the team alone.
export async function activeThreads(tx,ctx,member){
  const live=ctx.production&&ctx.chatEnabled===true&&!ctx.controlled;
  const enabled=email=>live||inPilot(ctx,email);
  if(!live&&(ctx.production||!ctx.pilot))return [];
  if(member&&(!enabled(member.email)||member.kind!=='client'||!member.id))return [];
  const permitted=await rows(tx,`SELECT a.id AS account,a.profile,a.email,a.person,c.body AS contact,
      p.id AS project,p.body->>'name' AS title,p.body->>'code' AS code,r.id
    FROM accounts a JOIN grants g ON g.account=a.id
    JOIN projects p ON p.id=g.project AND p.client_id=a.profile
    JOIN contacts c ON c.id=a.profile
    LEFT JOIN website_requests r ON r.project=p.id AND r.profile=a.profile AND r.account=a.id AND r.email=a.email
    WHERE a.state='active' AND a.kind='client' AND ($1::text IS NULL OR a.id=$1)
      AND (a.until_day='' OR a.until_day>=$2) AND (g.last_day='' OR g.last_day>=$2)
      AND coalesce(p.body->>'archivedOn','')='' AND p.body->>'clientId'=a.profile
    ORDER BY p.position`,[member?.id||null,today()]);
  const active=[];
  for(const row of permitted){
    if(!enabled(row.email)||!directory([row.contact]).some(c=>c.kind==='client'&&c.id===row.person&&c.email===row.email))continue;
    const {project,profile,account,email,title,code}=row;
    if(!row.id){
      const fields={name:row.contact.name,company:title,reference:code};
      const created=await one(tx,`INSERT INTO website_requests(id,email,profile,project,account,kind,fields)
        VALUES($1,$2,$3,$4,$5,'enquiry',$6) ON CONFLICT(project,profile,account,email) DO NOTHING RETURNING id`,
        [randomUUID(),email,profile,project,account,JSON.stringify(fields)]);
      row.id=created?.id||(await one(tx,'SELECT id FROM website_requests WHERE project=$1 AND profile=$2 AND account=$3 AND email=$4',
        [project,profile,account,email])).id;
    }
    active.push(row.id);
  }
  return active;
}

// Explicit rehearsal messages only. Never remove real correspondence, even
// if someone has been using the same practice project in the meantime.
const checks={
  visitor:'Staging check · Club Nomad can open this project chat. Can you see this message?',
  owner:'Staging check · Received in the Operating Hub. This is the return message.'
};
export async function canClear(tx,ctx,r,messages){
  return !!(!ctx.production&&r.project&&inPilot(ctx,r.email)&&messages.some(m=>checks[m.author]===m.body)&&
    await one(tx,'SELECT 1 FROM drive_rehearsal WHERE project=$1',[r.project]));
}
export async function clearCheck(tx,p,ctx,r,ids){
  requireThat(Array.isArray(ids)&&ids.length>0&&ids.length<=2&&ids.every(id=>typeof id==='string'),400);
  const messages=await rows(tx,'SELECT id,author,body FROM website_messages WHERE request=$1 AND id=ANY($2::text[])',[r.id,ids]);
  requireThat(messages.length===ids.length&&messages.every(m=>checks[m.author]===m.body)&&await canClear(tx,ctx,r,messages),403);
  await tx.query('DELETE FROM website_messages WHERE request=$1 AND id=ANY($2::text[])',[r.id,ids]);
  await audit(tx,actor(p),'project.chat.check.cleared',r.id,0);
  return {removed:ids.length};
}
export const checkIds=messages=>messages.filter(m=>checks[m.author]===m.body).slice(-2).map(m=>m.id);
