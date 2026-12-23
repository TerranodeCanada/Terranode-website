import {postgres,migrate} from './database.mjs';
import {pages} from './pages.mjs';
import {service} from './http.mjs';
import {authentication} from './oidc.mjs';

process.env.TZ='America/Toronto';
const {APP_ORIGIN:origin,DATABASE_URL,PORT}=process.env;
if(!origin?.startsWith('https://')||new URL(origin).origin!==origin||!DATABASE_URL)
  throw Error('Set the canonical HTTPS APP_ORIGIN and DATABASE_URL for isolated staging.');
const db=await postgres(DATABASE_URL);
if(process.argv.includes('--migrate')){
  await migrate(db);
  await db.close();
}else{
  const auth=await authentication(db,origin,process.env);
  await db.transaction(tx=>tx.query('SELECT revision FROM workspace'));
  const server=service({origin,db,auth,pages:await pages(false)});
  server.listen(Number(PORT||10000),'0.0.0.0');
  process.once('SIGTERM',()=>server.close(()=>db.close()));
}
