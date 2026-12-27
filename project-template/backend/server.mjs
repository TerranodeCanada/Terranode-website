import {postgres,migrate} from './database.mjs';
import {pages} from './pages.mjs';
import {service} from './http.mjs';
import {authentication} from './oidc.mjs';
import {productionFeatures} from './release.mjs';
import {hosting} from './hosting.mjs';

process.env.TZ='America/Toronto';
const {origin,database,adminOnly,setup,production,controlled,healthHosts}=hosting(process.env);
const db=await postgres(database);
if(process.argv.includes('--migrate')){
  try{
    await migrate(db);
    console.log('Operations schema ready.');
  }finally{await db.close()}
}else{
  // Provisioning cannot reuse staging credentials or open the live workspace.
  const auth=setup?null:await authentication(db,origin,process.env,adminOnly);
  await db.transaction(tx=>tx.query('SELECT revision FROM workspace'));
  const portalSetting=production?process.env.PRODUCTION_PORTALS:process.env.STAGING_PORTALS;
  if(portalSetting&&!['on','off'].includes(portalSetting))throw Error('Invalid portal setting.');
  const portals=adminOnly&&!!auth?.google&&(portalSetting??'on')==='on';
  const features=productionFeatures(origin,process.env,production,portals,controlled);
  const server=service({origin,db,auth,adminOnly,portals,driveEnv:process.env,
    intake:portals?{}:null,
    production,controlled,healthHosts,
    pages:await pages(false,adminOnly,auth?.google,portals,setup?'Production setup':production?'Production':'Staging',controlled,features)});
  server.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>{
    console.log(auth?'Operations sign-in configured.':'Administration locked until owner sign-in is configured.');
  });
  process.once('SIGTERM',()=>server.close(()=>db.close()));
}
