// Old public form addresses continue to work after the native portal cutover.
// Keep only the public project/service context; never forward arbitrary query data.
(() => {
  const path=location.pathname.split('/').pop();
  const routes={'start.html':'/connect','trade-partner.html':'/connect?type=vendor',
    'change-request.html':'/connect?type=change','team.html':'/login'};
  if(!routes[path])return;
  const destination=new URL(routes[path],'https://portal.terranode.ca');
  if(path==='start.html'){
    const source=new URLSearchParams(location.search);
    destination.searchParams.set('call','1');
    for(const key of ['project','service']){
      const value=source.get(key);
      if(value&&/^[a-z0-9._-]{1,100}$/i.test(value))destination.searchParams.set(key,value);
    }
  }
  location.replace(destination.href);
})();
