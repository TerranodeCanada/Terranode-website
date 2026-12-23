import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.',import.meta.url));
const read = path => readFileSync(join(here,path),'utf8');
const inline = ['.jpg','.svg','.woff2'];
async function bundle(entry,options={}) {
  const result = await build({entryPoints:[join(here,entry)],bundle:true,write:false,...options,
    loader:Object.fromEntries(inline.map(ext=>[ext,'dataurl']))});
  return result.outputFiles[0].text;
}
async function example() {
  // Run the local sample renderer here so a reader never receives the project
  // generator, editable data or admin bundle. Only build from this fixed entry.
  const code=await bundle(vendorOnly?'vendor-sample.mjs':'client-sample.mjs',{platform:'node',format:'esm'});
  const renderer=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  return vendorOnly?renderer.vendorWalkthrough():renderer.clientSample();
}
const vendorOnly=process.argv.includes('--vendor-view');
const forms=process.argv.includes('--forms');
const portfolio=process.argv.includes('--vendor-portfolio')?'vendor':process.argv.includes('--client-portfolio')?'client':'';
const admin=process.argv.includes('--private-administration');
const hub=portfolio||forms||admin||process.argv.includes('--operating-hub');
const readOnly=vendorOnly||process.argv.includes('--client-view');
async function page() {
  const [css,content] = await Promise.all([bundle('project.css'),readOnly?example():bundle('app.mjs')]);
  const start=hub?'operating-hub':['estimate','quotes','schedule','sourcing','invoices','actual-costs','project-settings'].find(key=>process.argv.includes('--'+key))||'overview';
  return `<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="icon" href="data:,"><title>Terranode · ${vendorOnly?'Vendor portal sample':readOnly?'Client portal sample':'Master Project Template'}</title>
    <style>${css}</style></head>
    <body data-start="${start}"${admin?' data-admin':forms?' data-forms':portfolio?' data-portfolio="'+portfolio+'"':''}><!-- ${['lucide-LICENSE.txt','../dist/assets/type/dm-sans-license.txt','../dist/assets/type/cormorant-garamond-license.txt'].map(read).join('\n').replaceAll('--','- -')} -->${read('icons.svg')}
    ${readOnly?content:`<div id="app"></div><dialog aria-labelledby="dialog-title"></dialog>
    <div id="toast" role="status"></div>
    <script>${content.replaceAll('</script','<\\/script')}</script>`}</body></html>`;
}

// This review server is intentionally isolated from production and Drive.
if (process.argv[2]==='--export') {
  writeFileSync(process.argv[3],await page());
} else if(readOnly){
  const port=Number(process.env.PORT||(vendorOnly?4473:4472));
  const html=await page();
  createServer((req,res)=>{
    if(req.method!=='GET'||req.url!=='/')return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(html);
  }).listen(port,'127.0.0.1',()=>console.log('Terranode portal sample at http://127.0.0.1:'+port));
} else {
  const port = Number(process.env.PORT || (hub?4474:4471));
  const host = '127.0.0.1:'+port;
  const dir = join(tmpdir(),'terranode-template-review-'+port);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const state = join(dir,'demo.json');
  const load = () => existsSync(state) ? JSON.parse(readFileSync(state,'utf8')) : {revision:0};
  createServer(async (req,res)=>{
    function reply(status,body={},type='application/json') {
      res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
      res.end(typeof body==='string'?body:JSON.stringify(body));
    }
    try {
      if (req.headers.host!==host) return reply(403);
      if (req.url==='/draft' && ![undefined,'same-origin','none'].includes(req.headers['sec-fetch-site'])) return reply(403);
      if (req.method==='GET' && req.url==='/') return reply(200,await page(),'text/html');
      if (req.url!=='/draft') return reply(404);
      if (req.method==='GET') return reply(200,load());
      if (req.method!=='PUT' || req.headers.origin!=='http://'+host || req.headers['content-type']!=='application/json') return reply(403);
      let raw='';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw+=chunk;
        if(raw.length>2000000) return reply(413);
      }
      const saved=load();
      const {revision,projects,contacts=saved.contacts||[],entries=saved.entries||[]} = JSON.parse(raw);
      if (!Array.isArray(projects) || !projects.length || !Array.isArray(contacts)||!Array.isArray(entries)) return reply(400);
      if (revision!==saved.revision) return reply(409);
      writeFileSync(state+'.tmp',JSON.stringify({revision:revision+1,projects,contacts,entries}),{mode:0o600});
      renameSync(state+'.tmp',state);
      return reply(200,{revision:revision+1});
    } catch(err) {
      console.error(err.message);
      return reply(500);
    }
  }).listen(port,'127.0.0.1',()=>console.log('Terranode project review at http://'+host));
}
