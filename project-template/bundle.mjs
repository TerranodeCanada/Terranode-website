import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=fileURLToPath(new URL('.',import.meta.url));
export const read=path=>readFileSync(join(here,path),'utf8');
const inline=['.webp','.jpg','.svg','.woff2'];
export async function bundle(entry,options={}) {
  const result=await build({entryPoints:[join(here,entry)],bundle:true,write:false,...options,
    loader:Object.fromEntries(inline.map(ext=>[ext,'dataurl']))});
  return result.outputFiles[0].text;
}
