import {rows} from './database.mjs';
import {productionItemKey,itemKey} from './drive-plan.mjs';
import {jobId} from './pipeline-model.mjs';
import {shift} from '../model.mjs';

// Read only identifiers, issued amounts and decision dates from the immutable
// quote records. Internal line items and client correspondence stay separate.
export async function pipelineData(tx,projects,today,production,sheets){
  const deals=await rows(tx,`SELECT id,relationship,body,client,project,created_at
    FROM bd_opportunities ORDER BY created_at DESC,id`);
  const records=deals.map(({body,...row})=>({...body,...row}));
  const jobs=new Map(projects.map(j=>[j.id,j]));
  const since=shift(today,-13);
  const milestones=await rows(tx,`SELECT DISTINCT resource AS visit,
      to_char(recorded_at AT TIME ZONE 'America/Toronto','YYYY-MM-DD') AS date
    FROM bd_activity WHERE details->>'stage'='Site visit'
    AND recorded_at>=($1::date::timestamp AT TIME ZONE 'America/Toronto') ORDER BY date,visit`,[since]);
  const quotes=await rows(tx,`SELECT q.project,q.ref,q.status,q.decided_day AS decided,
    q.snapshot->>'option' AS option,q.snapshot->>'date' AS date,q.snapshot->'validity' AS validity,
    q.snapshot->'total' AS total,p.body->>'name' AS name,p.client_id AS client,
    to_char(q.issued_at AT TIME ZONE 'America/Toronto','YYYY-MM-DD') AS issued
    FROM quotes q JOIN projects p ON p.id=q.project
    WHERE q.status<>'Superseded' OR q.issued_at>=($1::date::timestamp AT TIME ZONE 'America/Toronto')
    ORDER BY q.issued_at DESC,q.project,q.ref`,[since]);
  const offers=new Map();
  const issued=new Set();
  for(const {project,name,client,validity,date,...q} of quotes){
    if(q.issued>=since&&!issued.has(project+':'+q.issued)){
      milestones.push({job:project,date:q.issued,name});issued.add(project+':'+q.issued);
    }
    if(q.status==='Superseded')continue;
    if(q.status==='Pending'&&date&&Number.isInteger(validity)){
      q.expires=shift(date,validity);
      if(q.expires<today)q.status='Expired';
    }
    if(!offers.has(project))offers.set(project,{client,items:[]});
    offers.get(project).items.push(q);
  }
  for(const p of projects){
    p.offers=offers.get(p.id)?.items||[];
    p.ops.pending=p.offers.some(q=>q.status==='Pending');
  }
  const ids=[...jobs.keys()];
  const keyFor=production?productionItemKey:itemKey;
  const files=await rows(tx,`SELECT item_key,file_id FROM drive_items
    WHERE fingerprint IS NOT NULL AND item_key=ANY($1::text[])`,[ids.map(id=>keyFor('project',id))]);
  const folders=new Map(files.map(f=>[f.item_key,f.file_id]));
  const masters=sheets?await rows(tx,'SELECT project,file_id,problem FROM drive_masters WHERE project=ANY($1::text[])',[ids]):[];
  const books=new Map(masters.map(m=>[m.project,m]));
  for(const job of projects){
    const book=books.get(job.id);
    job.folder=folders.get(keyFor('project',job.id))||job.folder;
    job.book=book?.file_id;
    job.enrolled=!!book;
    job.issue=book?.problem;
  }
  for(const d of records){
    const id=jobId(d);
    if(!id)continue;
    const job=jobs.get(id),quote=offers.get(id);
    if(quote?.client===d.client)d.offers=quote.items;
    if(!job||job.client!==d.client)continue;
    Object.assign(d,{folder:job.folder,enrolled:job.enrolled,book:job.book,issue:job.issue});
  }
  return {deals:records,milestones};
}
