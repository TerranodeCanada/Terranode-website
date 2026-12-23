// Optional browser checks exercise the retained legacy form fallback locally.
// Intercept portal links rather than navigating to a real service or submitting
// test data. The actual cutover redirects are checked by check-portal-routes.
export async function routeLegacyFormTest(route, base) {
  const request=route.request();
  const url=new URL(request.url());
  const local=new URL(base);
  if(url.origin===local.origin && url.pathname.endsWith('/portal-redirect.js')) {
    await route.fulfill({status:200,contentType:'application/javascript',body:'/* Inspect legacy fallback. */'});
    return true;
  }
  if(url.origin!=='https://portal.terranode.ca')return false;
  if(request.method()!=='GET')throw new Error('Unexpected portal submission in a local browser check');
  let path;
  if(url.pathname==='/login')path='team.html';
  else if(url.pathname==='/connect') {
    path=({vendor:'trade-partner.html',change:'change-request.html'})[url.searchParams.get('type')] || 'start.html';
  } else throw new Error('Unexpected portal path in a local browser check');
  const destination=new URL(path,local);
  // Match the legacy URLs expected by the form regression checks.
  for(const key of ['project','service','call'])if(url.searchParams.has(key))destination.searchParams.set(key,url.searchParams.get(key));
  await route.fulfill({status:302,headers:{location:destination.href}});
  return true;
}
