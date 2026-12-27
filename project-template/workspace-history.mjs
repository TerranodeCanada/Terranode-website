// Bookmarks identify a section. History also remembers which record was
// open, without copying the record or an editable draft into the browser.
export function workspaceHistory({history,location}){
  let current=history.state,restoring=true,returning=null;
  function visit(hash,details,passive=false){
    const route={hash,...details};
    const {step=0,...previous}=current||{};
    const same=JSON.stringify(route)===JSON.stringify(previous);
    const replace=restoring||same||(passive&&current?.hash===hash);
    const entry=hash==='#forms'&&details.hub?.entry;
    const query=entry?'?entry='+encodeURIComponent(entry):'';
    current={...route,step:replace?step:step+1};
    history[replace?'replaceState':'pushState'](current,'',location.pathname+query+hash);
  }
  function restore(open){
    current=history.state;
    restoring=true;
    try{open(current)}finally{restoring=false}
  }
  function traverse(open,guard){
    if(returning){
      const proceed=returning;
      returning=null;
      return proceed();
    }
    const delta=history.state?.step-current?.step;
    if(guard&&Number.isInteger(delta)&&delta){
      // Put the pending editor back at its original history position while
      // the user chooses Save, Discard or Keep editing. Preserve Forward.
      returning=()=>guard(()=>history.go(delta));
      return history.go(-delta);
    }
    if(guard){
      // A manually entered hash has no state yet.
      const hash=location.hash;
      history.replaceState(current,'',current.hash);
      return guard(()=>{location.hash=hash});
    }
    restore(open);
  }
  return {visit,restore,traverse};
}
