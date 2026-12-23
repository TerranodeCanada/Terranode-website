export async function post(path,data){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error||'Unable to save changes.'),{status:response.status});
  return result;
}
export async function signOut(audience){
  await post('/auth/logout',{audience});
  location.replace(audience==='portal'&&document.body.hasAttribute('data-staging-portals')?
    '/'+location.pathname.split('/')[1]:'/');
}
