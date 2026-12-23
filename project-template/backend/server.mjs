import {postgres,migrate} from './database.mjs';
import {pages} from './pages.mjs';
import {service} from './http.mjs';
import {authentication} from './oidc.mjs';
import {hosting} from './hosting.mjs';

process.env.TZ='America/Toronto';
const {origin,database,adminOnly,setup}=hosting(process.env);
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
  const portals=adminOnly&&!!auth?.google&&(process.env.STAGING_PORTALS??'on')==='on';
  const server=service({origin,db,auth,adminOnly,portals,driveEnv:process.env,
    intake:portals?{}:null,
    pages:await pages(false,adminOnly,auth?.google,portals,setup?'Production setup':'Staging')});
  server.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>{
    console.log(auth?'Operations sign-in configured.':'Administration locked until owner sign-in is configured.');
  });
  process.once('SIGTERM',()=>server.close(()=>db.close()));
}
