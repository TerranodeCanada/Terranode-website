// Both migration and HTTP startup use the same explicit database boundary.
// Never infer a hostname from a request or accept a public database endpoint.
export function hosting(env){
  const {OPERATIONS_MODE:mode,APP_ORIGIN,DATABASE_URL}=env;
  if(!mode&&!env.RENDER){
    if(!APP_ORIGIN?.startsWith('https://')||new URL(APP_ORIGIN).origin!==APP_ORIGIN||!DATABASE_URL)
      throw Error('Set the canonical HTTPS APP_ORIGIN and DATABASE_URL for isolated staging.');
    return {origin:APP_ORIGIN,database:DATABASE_URL,adminOnly:false};
  }
  const origin=env.RENDER_EXTERNAL_URL;
  const setup=mode==='production-setup';
  if(!['admin-staging','production-setup'].includes(mode)||env.RENDER!=='true'||env.RENDER_SERVICE_TYPE!=='web'||
    !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin)||APP_ORIGIN&&APP_ORIGIN!==origin)
    throw Error('Expected a dedicated Render admin staging service.');

  const db=URL.canParse(DATABASE_URL)?new URL(DATABASE_URL):null;
  if(!db||!['postgres:','postgresql:'].includes(db.protocol)||!/^dpg-[a-z0-9-]+$/.test(db.hostname)||
    !db.username||!db.password||db.pathname!==(setup?'/terranode_ops_production':'/terranode_ops_staging')||db.search||db.hash)
    throw Error('Expected the private Render staging database.');
  // Render uses self-signed certificates internally. Require TLS without
  // changing certificate validation for OIDC, HTTPS or other databases.
  db.search='uselibpqcompat=true&sslmode=require';
  return {origin,database:db.href,adminOnly:true,...(setup?{setup:true}:{})};
}
