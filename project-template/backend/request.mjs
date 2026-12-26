export async function post(path,data){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error||'Unable to save changes.'),{status:response.status});
  return result;
}

// Client and vendor pages share one portal cookie. Signal a change without
// passing credentials, account details or project data to another tab.
let events;
export function portalEvents(){
  try{return events??=new BroadcastChannel('terranode-portal')}
  catch{return null}
}
export function portalChanged(){
  portalEvents()?.postMessage('changed');
}

export async function signOut(audience){
  await post('/auth/logout',{audience});
  if(audience==='portal')portalChanged();
  location.replace(audience==='portal'&&document.body.hasAttribute('data-staging-portals')?
    '/'+location.pathname.split('/')[1]:'/');
}
