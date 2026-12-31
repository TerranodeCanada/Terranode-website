import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {directory} from '../access-data.mjs';
import {defaultInvoiceProfile} from '../invoice-profile.mjs';

export async function migrate(db) {
  const scripts=await Promise.all(['001.sql','002.sql','003.sql','004.sql','005.sql','006.sql','007.sql','008.sql','009.sql','010.sql','011.sql','012.sql','013.sql','014.sql','015.sql','016.sql','017.sql','018.sql','019.sql','020.sql'].map(file=>readFile(new URL(file,import.meta.url),'utf8')));
  await db.transaction(async tx=>{
    for(const sql of scripts)await tx.exec(sql);
    await tx.query('INSERT INTO invoice_settings(id,body) VALUES(1,$1) ON CONFLICT DO NOTHING',[JSON.stringify(defaultInvoiceProfile)]);
  });
}

export async function postgres(url) {
  const {Pool}=await import('pg');
  const pool=new Pool({connectionString:url,max:5,connectionTimeoutMillis:5000});
  pool.on('error',err=>console.error('Idle database connection lost',err.code||err.name));
  return {
    close:()=>pool.end(),
    async transaction(work) {
      const client=await pool.connect();
      try {
        await client.query('BEGIN');
        const result=await work({query:client.query.bind(client),exec:sql=>client.query(sql)});
        await client.query('COMMIT');
        return result;
      } catch(error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {client.release()}
    }
  };
}

export const rows=async(tx,sql,params=[])=>(await tx.query(sql,params)).rows;
export const one=async(...args)=>(await rows(...args))[0];
export const audit=(tx,actor,action,resource,revision)=>tx.query(
  'INSERT INTO audit(actor,action,resource,revision) VALUES ($1,$2,$3,$4)',[actor,action,resource,revision]);

// A decision changes only quote state and adds one activity row. Only send a
// patch when every intervening workspace revision is accounted for. An owner
// edit, a missing event or an older tab needs a fresh workspace instead.
export async function ownerRevision(tx,since){
  const {revision}=await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR SHARE');
  if(since===null||revision<=since||revision-since>32)return {revision};
  const decisions=await rows(tx,`SELECT a.revision, q.project, q.ref, q.status,
    q.decided_day AS decided, q.decided_at AS "decidedAt", q.decided_by AS "decidedBy"
    FROM audit a JOIN quotes q ON a.resource = q.project || '/' || q.ref
    WHERE a.revision > $1 AND a.revision <= $2 AND a.action IN ('quote.Accepted','quote.Declined')
    AND a.action = 'quote.' || q.status ORDER BY a.revision`,[since,revision]);
  if(decisions.length!==revision-since||decisions.some((d,i)=>d.revision!==since+i+1))return {revision};
  return {revision,decisions};
}

// Internal editor shapes are assembled from the authoritative tables. Only the
// owner can receive this object. External requests go through portalViews.
export async function loadWorkspace(tx,write,accountId) {
  const {revision}=await one(tx,'SELECT revision FROM workspace WHERE id=1 FOR '+(write?'UPDATE':'SHARE'));
  const data={revision};
  const args=accountId?[accountId]:[];
  if(accountId){
    data.contacts=(await rows(tx,`SELECT body FROM contacts WHERE id IN
      (SELECT profile FROM accounts WHERE id=$1 AND state='active')`,args)).map(r=>r.body);
    data.projects=(await rows(tx,`SELECT body FROM projects JOIN grants ON project=projects.id
      WHERE account=$1 ORDER BY position`,args)).map(r=>r.body);
  }else{
    for(const table of ['contacts','projects','entries']){
      data[table]=(await rows(tx,'SELECT body FROM '+table+' ORDER BY position')).map(r=>r.body);
    }
  }
  const projects=new Map(data.projects.map(p=>[p.id,p]));
  if(!accountId){
    data.invoiceProfile=(await one(tx,'SELECT body FROM invoice_settings WHERE id=1')).body;
    for(const p of data.projects)p.invoiceProfile=structuredClone(data.invoiceProfile);
  }
  const people=new Map(directory(data.contacts).map(u=>[u.id,u]));
  const accounts=await rows(tx,`SELECT id,person,profile,kind,email,state,until_day AS until,
    (SELECT delivery FROM invitations WHERE account=accounts.id) AS delivery FROM accounts
    ${accountId?'WHERE id=$1':''} ORDER BY (state='revoked') DESC,id`,args);
  for(const {person,...account} of accounts){
    const u=people.get(person);
    if(u&&u.email===account.email&&u.profile.id===account.profile)u.person.portalAccount=account;
  }
  for(const {project,profile,kind,...grant} of await rows(tx,`SELECT project,account,person,profile,kind,
    last_day AS end,quotes,invoices,decide FROM grants JOIN accounts ON account=accounts.id WHERE state<>'revoked'
    ${accountId?'AND account=$1':''}`,args)){
    const p=projects.get(project);
    const target=kind==='client'?(p.clientId===profile?p:null):p.vendors?.find(v=>v.id===profile&&v.active);
    if(target&&!p.archivedOn)(target.portalGrants??=[]).push(grant);
  }
  for(const p of data.projects)p.quotes=[];
  for(const q of await rows(tx,`SELECT project,snapshot,status,decided_at,decided_day,decided_by
    FROM quotes ${accountId?'WHERE project IN (SELECT project FROM grants WHERE account=$1 AND quotes)':''}
    ORDER BY issued_at DESC,ref DESC`,args)){
    const decision=q.decided_by?{decided:q.decided_day,decidedAt:new Date(q.decided_at).toISOString(),decidedBy:q.decided_by}:{};
    projects.get(q.project).quotes.push({...q.snapshot,status:q.status,...decision});
  }
  return data;
}

// Never store authorization or quote snapshots in editable JSON. Write only
// records touched by this transaction. Identifiers below are fixed table names.
function records(data) {
  const {contacts,projects,entries}=structuredClone(data);
  for(const u of directory(contacts))delete u.person.portalAccount;
  for(const p of projects){
    delete p.invoiceProfile;
    delete p.quotes;
    delete p.portalGrants;
    for(const v of p.vendors||[])delete v.portalGrants;
  }
  return {contacts,projects,entries};
}
export async function persist(tx,before,after,autoMasters=false) {
  const previous=records(before);
  const next=records(after);
  const existing=autoMasters?new Set(previous.projects.filter(p=>!p.portfolioPath||!p.archivedOn).map(p=>p.id)):null;
  const changed=new Set();
  for(const table of ['contacts','projects','entries']){
    const project=table==='projects';
    for(const [i,item] of next[table].entries()){
      if(isDeepStrictEqual(item,previous[table][i]))continue;
      changed.add(table==='contacts'?item.kind:table);
      const sql=project?
        `INSERT INTO projects(id,position,body,client_id) VALUES($1,$2,$3,$4)
        ON CONFLICT(id) DO UPDATE SET position=$2,body=$3,client_id=$4`:
        `INSERT INTO ${table}(id,position,body) VALUES($1,$2,$3)
        ON CONFLICT(id) DO UPDATE SET position=$2,body=$3`;
      await tx.query(sql,[item.id,i,JSON.stringify(item),...(project?[item.clientId]:[])]);
      // Queue a new staging project in the same commit as its client link.
      // The existing Drive worker picks it up even after a restart or reconnect.
      if(project&&existing&&!existing.has(item.id)&&!(item.archivedOn&&item.portfolioPath))
        await tx.query('INSERT INTO drive_masters(project) VALUES($1) ON CONFLICT DO NOTHING',[item.id]);
    }
  }
  const ids=new Set(next.entries.map(r=>r.id));
  for(const r of previous.entries)if(!ids.has(r.id)){
    changed.add('entries');
    await tx.query('DELETE FROM entries WHERE id=$1',[r.id]);
  }
  await tx.query('UPDATE workspace SET revision=revision+1');
  after.revision=before.revision+1;
  return [...changed];
}
