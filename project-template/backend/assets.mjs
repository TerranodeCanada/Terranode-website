import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {basename,extname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hash} from './rules.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
// Public design assets only. An import of a new image must never silently
// publish a project photo, a document, or any other private build output.
const approved=new Set([
  '../dist/terranode-symbol.svg','../dist/terranode-logo-horizontal.svg','../dist/terranode-logo-reverse.svg',
  '../dist/assets/welcome-1600.jpg','../dist/assets/raju-albion-daylight-1600.jpg','../dist/assets/atithi-1-1600.jpg',
  '../dist/assets/type/display.woff2','../dist/assets/type/italic.woff2',
  '../dist/assets/type/sans.woff2','../dist/assets/type/bold.woff2',
  '../dist/assets/limestone-sandstone.webp','../dist/assets/limestone-basalt.webp',
  '../dist/assets/people/welcome-ground.webp','../dist/assets/people/welcome-detail.webp',
  'backend/welcome-contact.svg','backend/welcome-boots.svg','backend/node-welcome.webp'
]);

// One compilation, independent entry points. Only reviewed file-loader
// outputs and the brand stylesheet go into the public, exact-URL map.
export async function browserAssets(entryPoints){
  const outdir=join(root,'build');
  const result=await build({
    absWorkingDir:root,entryPoints,bundle:true,minify:true,write:false,metafile:true,
    outdir,publicPath:'/',assetNames:'assets/brand/[name]-[hash]',
    loader:Object.fromEntries(Object.keys(types).map(ext=>[ext,'file']))
  });
  const assets=new Map(),urls=new Map(),entries={};
  function publish(source,path,bytes){
    const type=types[extname(source)];
    if(!type||!approved.has(source)||!path.startsWith('/assets/brand/'))
      throw Error('Unexpected public asset: '+source);
    assets.set(path,{type,bytes});
    urls.set(source,path);
    return path;
  }
  for(const file of result.outputFiles){
    const output=result.metafile.outputs[relative(root,file.path)];
    if(output.entryPoint){
      const key=basename(file.path,extname(file.path));
      if(entryPoints[key]!==output.entryPoint)throw Error('Unexpected browser entry: '+key);
      entries[key]=file.text;
    }else{
      const inputs=Object.keys(output.inputs);
      if(inputs.length!==1)throw Error('Unexpected shared browser output.');
      publish(inputs[0],'/'+relative(outdir,file.path),file.contents);
    }
  }
  // Server-rendered markup reuses any URL already emitted by JS or CSS.
  function image(source){
    if(urls.has(source))return urls.get(source);
    if(!approved.has(source))throw Error('Unknown brand image.');
    const bytes=readFileSync(join(root,source)),ext=extname(source);
    return publish(source,'/assets/brand/'+basename(source,ext)+'-'+hash(bytes).slice(0,16)+ext,bytes);
  }
  const stylesheet='/assets/terranode-'+hash(entries.brand).slice(0,16)+'.css';
  assets.set(stylesheet,{type:'text/css; charset=utf-8',bytes:Buffer.from(entries.brand)});
  // A single, immutable preference script. Never publish a private entry point.
  if(entryPoints.appearance!=='backend/login-theme.mjs')throw Error('Unexpected appearance entry');
  const appearance='/assets/brand/appearance-'+hash(entries.appearance).slice(0,16)+'.js';
  assets.set(appearance,{type:'text/javascript',bytes:Buffer.from(entries.appearance)});
  return {entries,assets,stylesheet,appearance,image};
}
