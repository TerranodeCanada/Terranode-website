import {test} from 'node:test';
import assert from 'node:assert/strict';
import {productionFeatures,liveOrigin} from './release.mjs';
import {pages} from './pages.mjs';
import {productionItemKey as key} from './drive-plan.mjs';
import {liveWorkspacePlan} from './drive-workspace.mjs';

const approved={OPERATIONS_MODE:'admin-production',PRODUCTION_INTAKE:'open',
  PRODUCTION_SHEETS:'on',PRODUCTION_PROJECT_CHAT:'on',PRODUCTION_BUSINESS:'on',PRODUCTION_BUSINESS_GMAIL:'on'};
const locked={sheets:false,chat:false,business:false,mail:false};
test('a closed portal, staging origin or controlled rehearsal cannot enable live services',()=>{
  for(const args of [[liveOrigin,{},true,true],[liveOrigin,approved,true,false],
    [liveOrigin,approved,false,true],[liveOrigin,approved,true,true,true],
    ['https://terranode.ca',approved,true,true],[liveOrigin,{...approved,PRODUCTION_INTAKE:'closed'},true,true]])
    assert.deepEqual(productionFeatures(...args),locked);
  const limited=productionFeatures(liveOrigin,{...approved,PRODUCTION_BUSINESS:'off'},true,true);
  assert.deepEqual(limited,{...locked,sheets:true,chat:true});
});
test('production page controls reflect only server-selected capabilities',async()=>{
  const enabled=productionFeatures(liveOrigin,approved,true,true);
  assert.deepEqual(enabled,{sheets:true,chat:true,business:true,mail:true});
  const render=features=>pages(false,true,true,true,'Production',false,features);
  const off=await render(locked),on=await render(enabled);
  assert.ok(!off.outreach&&!off.scripts.outreach);
  assert.match(on.outreach,/<body data-audience="outreach" data-production/);
  assert.match(on.admin,/<body [^>]*data-masters[^>]*data-outreach/);
  assert.doesNotMatch(on.portal,/<body [^>]*data-outreach/);
  assert.doesNotMatch(on.drive,/>[^<]*(?:Start practice|Staging workspace|Rehearsal)/i);
  assert.match(on.admin,/<body [^>]*data-dashboard/);
  assert.doesNotMatch(off.admin,/data-dashboard/);
  assert.doesNotMatch(on.portal+on.invite+on.website,/data-dashboard/);
  assert.match(on.google['/login'],/<body [^>]*data-dashboard/);
  assert.doesNotMatch(off.google['/login'],/data-dashboard/);
  // Only the Team navigation marker differs. No owner data, scripts or links
  // to the private workspace are added to a visitor's sign-in page.
  const sharedLogin=on.google['/login'].replace('data-dashboard','');
  assert.deepEqual(off.google,{...on.google,'/login':sharedLogin});
});
test('one live workbook destination and only the currently linked profile shortcuts',()=>{
  const p={id:'job',code:'TN',clientId:'client',vendors:[{id:'vendor'},{id:'missing'}]};
  const plan=new Map([[key('project',p.id),{}],[key('client','client',p.id),{}],[key('vendor','vendor',p.id),{}]]);
  liveWorkspacePlan(plan,p);
  liveWorkspacePlan(plan,p);
  assert.equal(plan.size,7);
  const folder=key('job',p.id,'master');
  assert.equal(plan.get(folder).parent,key('project',p.id));
  for(const role of ['client','vendor']){
    const link=plan.get(key('job',p.id,'sheet-'+role));
    assert.equal(link.parent,key('project-list',role,role));
    assert.equal(link.target,folder);
  }
});

test('ending a practice login keeps audit history without allowing edited jobs to be cleared',async()=>{
  const {checkedProject}=await import('./drive-rehearsal.mjs');
  const contact={id:'a',kind:'vendor',email:'sample-a@example.invalid'};
  const projects=[{id:'p'}],trial={project:'p',sample:{anchor:{},projects,contacts:[contact]}};
  const restored={...contact,phone:'',next:'',followUp:'',notes:'',accessHistory:[{label:'All access revoked'}]};
  const data={projects,contacts:[restored]};
  assert.equal(checkedProject(data,trial).id,'p');
  assert.throws(()=>checkedProject(data,trial,true),{status:409});
  for(const change of [{portalAccount:{id:'v'}},{email:'a@demo.test'},{notes:'keep this'}])
    assert.throws(()=>checkedProject({...data,contacts:[{...restored,...change}]},trial),{status:409});
});
