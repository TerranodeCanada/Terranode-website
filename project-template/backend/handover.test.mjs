import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate,loadWorkspace,persist} from './database.mjs';
import {portfolio} from './portfolio-catalog.mjs';
import {importedProjects,prepare} from './handover.mjs';
import {editorChanges} from './rules.mjs';
import {filingPlan,itemKey} from './drive-plan.mjs';
import {stagingLayout,workspacePlan} from './drive-workspace.mjs';

test('private handover creates only one folder per historical job, preserves owner-only metadata and reopens into a normal working folder',async()=>{
  const db=new PGlite();
  try{
    await migrate(db);
    const input={jobs:{},folders:{},pending:{name:'Pending',code:'PR-001',client:'Example',clientEmail:'test@example.org',site:'Example street',scope:'Renovation',ref:'EST-1',sheet:'example12345'}};
    const albums={};
    for(const path of [...portfolio.map(p=>p.path),'garthdale']){
      input.jobs[path]=randomUUID();albums[path]='https://photos.google.com/album/'+randomUUID();
    }
    const before=await db.transaction(tx=>loadWorkspace(tx,true));
    const {after}=importedProjects(input,albums,before);
    await db.transaction(tx=>persist(tx,before,after));
    const w=await db.transaction(tx=>loadWorkspace(tx,true));
    assert.equal(w.projects.length,25);assert.equal(w.contacts.length,25);
    assert.equal(w.projects.filter(p=>p.archivedOn).length,24);
    assert.equal(w.projects.filter(p=>p.quotes.length||p.invoices.length).length,0);
    editorChanges(w,structuredClone(w));
    const plan=filingPlan({...w,masters:[]});
    assert.equal(plan.size,25);
    const job=w.projects.find(p=>p.archivedOn);
    const key=itemKey('project',job.id);
    assert.equal(plan.get(key).parent,itemKey('layout','archive'));
    assert.ok(plan.get(key).description.includes(job.photoAlbum));
    const reopen=structuredClone(w);
    const active=reopen.projects.find(p=>p.id===job.id);
    delete active.archivedOn;active.phase='Planning';
    await db.transaction(tx=>persist(tx,w,reopen,true));
    const masters=(await db.query('SELECT project FROM drive_masters')).rows;
    assert.deepEqual(masters,[{project:job.id}]);
    const next=filingPlan({...reopen,masters});stagingLayout(next);workspacePlan(next,active,true);
    assert.equal(next.get(key).parent,itemKey('layout','active'));
    assert.throws(()=>importedProjects(input,{...albums,garthdale:'https://example.org'},before));
    await assert.rejects(prepare(db,{audience:'portal'},{confirm:true}),{status:403});
  }finally{await db.close()}
});
