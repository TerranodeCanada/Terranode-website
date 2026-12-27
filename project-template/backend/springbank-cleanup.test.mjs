import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {migrate,loadWorkspace,one} from './database.mjs';
import {seed,localAuth} from './test-data.mjs';
import {hash} from './rules.mjs';
import {ownerChange} from './operations.mjs';
import {clearWalkthrough,marker,sampleLines,sampleVendor,sampleWork,vendorId,messages} from './springbank-cleanup.mjs';

test('Springbank cleanup preserves membership and real data, rejects changed work and removes only the rehearsal',async()=>{
  const db=new PGlite(),owner={...localAuth.local({audience:'owner'},{}),audience:'owner'};
  try{
    await migrate(db);await seed(db);
    const state=()=>db.transaction(tx=>loadWorkspace(tx,false));
    const initial=await state(),buyer=initial.contacts[0],project=initial.projects[0].id;
    const email='demo@example.invalid';
    await db.query("UPDATE contacts SET body=$2 WHERE id=$1",[buyer.id,JSON.stringify({...buyer,name:'Club Nomad',email})]);
    const p={...initial.projects[0],client:'Club Nomad',name:'Springbank Node · Demo',code:'TN-DEMO-SPRINGBANK',vendors:[],lines:[]};
    p.tasks.push(...p.tasks.map(t=>({...t,id:crypto.randomUUID()})),{...p.tasks[0],id:crypto.randomUUID()});
    delete p.quotes;delete p.invoiceProfile;
    await db.query('UPDATE projects SET body=$2 WHERE id=$1',[project,JSON.stringify(p)]);
    await db.query("INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject) VALUES ('original',$1,$1,'client',$2,'active','','fixture','buyer')",[buyer.id,email]);
    await db.query('INSERT INTO drive_masters(project,edition) VALUES($1,1)',[project]);
    const draft=await state(),j=draft.projects[0];
    draft.contacts.push(sampleVendor(email));
    j.lines=sampleLines();j.vendors=[sampleWork(j)];
    const change=(op,body)=>db.transaction(tx=>ownerChange(tx,owner,op,body,true));
    await change('draft',draft);
    const access=async (id,action)=>change('access',{id,revision:(await state()).revision,action,values:{project,end:'2030-12-30'}});
    await access(buyer.id,'grant');await access(vendorId,'grant');
    const clean=async (who=owner,revision,conversation='1234567890abcdef')=>{
      const input={project,revision:revision??(await state()).revision,conversation};
      return db.transaction(tx=>clearWalkthrough(tx,who,input,hash(email)));
    };
    await assert.rejects(clean(),{status:409});
    await access(vendorId,'cancel');await access(buyer.id,'remove');
    await db.query("INSERT INTO business_threads(id,thread,title,subject) VALUES('trial','1234567890abcdef',$1,''),('keep','1234567890abcdee','Keep','')",[marker]);
    await db.query("INSERT INTO website_requests(id,email,profile,kind,fields,account,project,created_at) VALUES('trial-chat',$1,$2,'enquiry','{}','original',$3,'2026-12-27T12:00:00Z')",[email,buyer.id,project]);
    await db.query("INSERT INTO website_messages(id,request,author,body) VALUES('one','trial-chat','owner',$1),('two','trial-chat','visitor','Real note')",[messages.owner]);
    await assert.rejects(clean({...owner,audience:'portal'}),{status:403});
    await assert.rejects(clean({...owner,authTime:0}),{status:428});
    await assert.rejects(clean(owner,0),{status:409});
    await assert.rejects(clean(),{status:409});
    assert.ok(await one(db,"SELECT id FROM business_threads WHERE id='trial'"));
    await db.query("UPDATE website_messages SET body=$1 WHERE id='two'",[messages.visitor]);
    await assert.rejects(clean(owner,undefined,'another-thread'),{status:409});
    const done=await clean();assert.equal(done.cleared,2);assert.equal(done.unlinked,true);
    const after=await state();
    assert.equal(after.contacts.length,initial.contacts.length);
    assert.equal(after.contacts[0].portalAccount.state,'active');
    assert.deepEqual(after.projects[1],initial.projects[1]);
    assert.equal(after.projects[0].tasks.length,5);assert.deepEqual(after.projects[0].lines,[]);
    assert.deepEqual(after.projects[0].vendors,[]);
    assert.ok(await one(db,"SELECT id FROM business_threads WHERE id='keep'"));
    assert.equal(await one(db,'SELECT id FROM website_messages'),undefined);
    assert.ok(await one(db,"SELECT id FROM audit WHERE action='demo.cleanup'"));
    await assert.rejects(clean(),{status:409});
  }finally{await db.close()}
});
