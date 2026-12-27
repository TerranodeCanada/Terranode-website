// Development only. Never use DATABASE_URL, a cloud listener, real identity
// providers or production imports from this entry point.
import {PGlite} from '@electric-sql/pglite';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {migrate} from './database.mjs';
import {pages} from './pages.mjs';
import {service} from './http.mjs';
import {localAuth,seed} from './test-data.mjs';

if(process.env.NODE_ENV==='production'||process.env.RENDER||process.env.DATABASE_URL)
  throw Error('Use the hosted entry point for configured environments.');
process.env.TZ='America/Toronto';
const origin='http://127.0.0.1:4475';
const dir=fileURLToPath(new URL('./.local/',import.meta.url));
await mkdir(dir,{recursive:true,mode:0o700});
const db=new PGlite(dir+'postgres');
await migrate(db);
await seed(db);
const server=service({origin,db,auth:localAuth,pages:await pages(true)});
server.listen(4475,'127.0.0.1',()=>console.log('Terranode local staging · fictional data only · '+origin));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>db.close()));
