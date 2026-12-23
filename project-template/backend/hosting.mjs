// Both migration and HTTP startup use the same explicit database boundary.
// Never infer a hostname from a request or accept a public database endpoint.
export function hosting(env){
  const {OPERATIONS_MODE:mode,APP_ORIGIN,DATABASE_URL}=env;
  if(!mode&&!env.RENDER){
    if(!APP_ORIGIN?.startsWith('https://')||new URL(APP_ORIGIN).origin!==APP_ORIGIN||!DATABASE_URL)
      throw Error('Set the canonical HTTPS APP_ORIGIN and DATABASE_URL for isolated staging.');
    return {origin:APP_ORIGIN,database:DATABASE_URL,adminOnly:false};
  }
  const renderOrigin=env.RENDER_EXTERNAL_URL;
  const setup=mode==='production-setup',production=mode==='admin-production';
  if(!['admin-staging','production-setup','admin-production'].includes(mode)||env.RENDER!=='true'||env.RENDER_SERVICE_TYPE!=='web'||
    !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(renderOrigin))
    throw Error('Expected a dedicated Render administration service.');
  // Passkeys, OAuth callbacks and mail links must use the same verified host.
  // The public marketing site remains on its existing service.
  if(production&&(renderOrigin!=='https://terranode-admin-production-vw6k.onrender.com'||
    APP_ORIGIN!=='https://portal.terranode.ca'||!['owner','open'].includes(env.PRODUCTION_INTAKE||'owner'))||
    !production&&APP_ORIGIN&&APP_ORIGIN!==renderOrigin)
    throw Error('Expected the configured administration origin.');
  const origin=production?APP_ORIGIN:renderOrigin;

  const db=URL.canParse(DATABASE_URL)?new URL(DATABASE_URL):null;
  if(!db||!['postgres:','postgresql:'].includes(db.protocol)||!/^dpg-[a-z0-9-]+$/.test(db.hostname)||
    !db.username||!db.password||db.pathname!==((setup||production)?'/terranode_ops_production':'/terranode_ops_staging')||db.search||db.hash)
    throw Error('Expected the private Render database for this environment.');
  // Render uses self-signed certificates internally. Require TLS without
  // changing certificate validation for OIDC, HTTPS or other databases.
  db.search='uselibpqcompat=true&sslmode=require';
  return {origin,database:db.href,adminOnly:true,...(setup?{setup:true}:{}),
    ...(setup||production?{healthHosts:[new URL(renderOrigin).host,'portal.terranode.ca']}:{}),
    ...(production?{production:true,controlled:(env.PRODUCTION_INTAKE||'owner')==='owner'}:{})};
}
