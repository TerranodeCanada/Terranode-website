import assert from 'node:assert/strict';
import test from 'node:test';
import {workspaceHistory} from '../workspace-history.mjs';
import {memberNav,teamNav} from './site-nav.mjs';

function browser(){
  let index=0;
  const stack=[null],location={pathname:'/admin'};
  const history={
    get state(){return stack[index]},
    replaceState(state,_,url){stack[index]=state;location.url=url},
    pushState(state,_,url){stack.splice(++index,Infinity,state);location.url=url},
    go(delta){index+=delta}
  };
  const routes=workspaceHistory({history,location});
  function render(saved){
    const {step,hash,...details}=saved;
    routes.visit(hash,details);
  }
  return {routes,stack,history,location,back(delta,guard){
    history.go(delta);
    routes.traverse(render,guard);
  }};
}

test('Back, Forward and reload restore the same project, tab and section without duplicate visits',()=>{
  const {routes,stack,back,location,history}=browser();
  routes.restore(()=>routes.visit('#operating-hub',{hub:{tab:'project'}}));
  routes.visit('#client-portfolio',{hub:{tab:'client',id:'p1'}},true);
  routes.visit('#client-portfolio',{hub:{tab:'client',id:'p2'}});
  routes.visit('#estimate',{project:'job-1'});
  routes.visit('#estimate',{project:'job-1'});
  routes.visit('#estimate',{project:'job-2'});
  routes.visit('#schedule',{project:'job-2'});
  back(-1);
  assert.equal(location.url,'/admin#estimate');
  assert.equal(history.state.project,'job-2');
  back(-1);
  assert.equal(history.state.project,'job-1');
  back(-1);
  assert.equal(history.state.hub.id,'p2');
  back(-1);
  assert.equal(history.state.hub.id,'p1');
  back(1);
  assert.equal(history.state.hub.id,'p2');
  assert.equal(stack.length,6);
  routes.visit('#forms',{hub:{tab:'form',entry:'e1'}});
  assert.equal(location.url,'/admin?entry=e1#forms');
  routes.visit('#security-activity',{hub:{tab:'security'}});
  assert.equal(location.url,'/admin#security-activity');
  assert.equal(stack.length,5);
});

test('Back from unsaved settings supports Keep editing and leaving without losing Forward',()=>{
  const {routes,back,history,stack}=browser();
  routes.restore(()=>routes.visit('#estimate',{project:'p'}));
  routes.visit('#project-settings',{project:'p'});
  for(const leave of [false,true]){
    back(-1,next=>{if(leave)next()});
    assert.equal(history.state.hash,'#project-settings');
    back(0);
    if(leave)back(0);
    assert.equal(history.state.hash,leave?'#estimate':'#project-settings');
  }
  back(1);
  assert.equal(history.state.hash,'#project-settings');
  assert.equal(stack.length,2);
});

test('the same site links accompany only the appropriate workspace',()=>{
  for(const nav of [teamNav(),memberNav(true),memberNav(false)]){
    for(const path of ['','projects','services.html','about.html'])assert.ok(nav.includes('https://terranode.ca/'+path+'"'));
    assert.ok(nav.includes('Request a call')&&nav.includes('popover="auto"'));
  }
  for(const vendor of [true,false]){
    assert.doesNotMatch(memberNav(vendor),/admin|Operating Hub/);
    assert.match(memberNav(vendor),vendor?/My work/:/My projects/);
  }
});
