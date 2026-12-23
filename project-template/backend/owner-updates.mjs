import {decideRevision} from '../model.mjs';

// Preflight the entire sequence before changing the editor. Never advance
// its revision past an unrelated edit or an unrecognized quote.
export function mergeDecisions(projects,revision,update){
  const {decisions}=update;
  if(!decisions?.length||revision+decisions.length!==update.revision)return false;
  const changed=new Map();
  for(const [i,d] of decisions.entries()){
    const job=projects.find(p=>p.id===d.project);
    if(!job||d.revision!==revision+i+1)return false;
    if(!changed.has(job))changed.set(job,{quotes:structuredClone(job.quotes),activity:[]});
    const patch=changed.get(job);
    if(!decideRevision(patch,d.ref,d.status))return false;
    const {decided,decidedAt,decidedBy}=d;
    Object.assign(patch.quotes.find(q=>q.ref===d.ref),{decided,decidedAt,decidedBy});
    patch.activity.unshift({date:decided,label:d.ref+' · '+d.status});
  }
  for(const [job,patch] of changed){
    job.quotes=patch.quotes;
    job.activity.unshift(...patch.activity);
  }
  return true;
}

export async function changesSince(revision,signal,watch=false){
  const response=await fetch('/admin/revision?since='+revision+(watch?'&watch':''),{signal});
  if(response.status===204)return null;
  if(!response.ok)throw Object.assign(Error('Workspace check failed'),{status:response.status});
  return response.json();
}

// One outstanding request per visible tab. A notification never carries
// authorization forward. The next request checks the owner session again.
export function watchWorkspace(current,apply,expired){
  let pending,timer,retry=1000;
  function stop(){
    clearTimeout(timer);
    pending?.abort();
    pending=null;
  }
  async function check(){
    if(document.hidden||pending)return;
    const controller=pending=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),14000);
    const since=current();
    let delay=0;
    try{
      const update=await changesSince(since,controller.signal,true);
      if(update&&since===current()&&!controller.signal.aborted){
        if(update.revision<=since||!await apply(update,controller.signal))delay=1200;
      }
      retry=1000;
    }catch(err){
      if(pending!==controller)return;
      if(err.status===401){expired();delay=null}
      else{delay=retry;retry=Math.min(30000,retry*2)}
    }finally{
      clearTimeout(timeout);
      if(pending===controller){
        pending=null;
        if(delay!==null)timer=setTimeout(check,delay);
      }
    }
  }
  function resume(){stop();check()}
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('focus',resume);
  window.addEventListener('online',resume);
  window.addEventListener('pagehide',stop);
  check();
}
