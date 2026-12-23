import {bundle,read} from '../bundle.mjs';

// No admin or project code is sent to the sign-in page. Each script is served
// through its own audience check and never copied into the public site.
export async function pages(local,adminOnly=false){
  const files=['project.css',adminOnly?'backend/owner-login.mjs':'backend/login.mjs','app.mjs'];
  if(!adminOnly)files.push('backend/portal.mjs');
  const [style,login,admin,portal]=await Promise.all(files.map(file=>bundle(file,{minify:true})));
  const licenses=['lucide-LICENSE.txt','../dist/assets/type/dm-sans-license.txt','../dist/assets/type/cormorant-garamond-license.txt']
    .map(read).join('\n').replaceAll('--','- -');
  const head=`<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><link rel="icon" href="data:,">`;
  function html(page){
    return `${head}<title>Terranode · Project workspace</title><style>${style}${read('backend/staging.css')}</style></head>
      <body data-backend data-start="operating-hub" ${local?'data-local':''} ${adminOnly?'data-admin data-admin-only':''} data-audience="${page}">
      <!-- ${licenses} -->${read('icons.svg')}
      <div id="app"></div><dialog aria-labelledby="dialog-title"></dialog>
      <div id="toast" role="status"></div><script src="/${page}.js"></script></body></html>`;
  }
  if(!adminOnly)return {login:html('login'),admin:html('admin'),portal:html('portal'),scripts:{login,admin,portal}};

  const logo=Buffer.from(read('../dist/terranode-logo-horizontal.svg')).toString('base64');
  function entry(locked){
    return `${head}<title>Private administration · Terranode</title><style>${read('backend/owner-login.css')}</style></head>
      <body><main><img src="data:image/svg+xml;base64,${logo}" alt="Terranode">
        <section><span>Staging · Owner only</span><h1>Private administration</h1>
        ${locked?'<p>This workspace is locked. Owner sign-in is awaiting setup.</p>':
          '<p>Use your company Google Workspace account to open the Operating Hub.</p><button>Sign in with Google Workspace</button><p role="alert"></p>'}
        </section></main>${locked?'':'<script src="/login.js"></script>'}</body></html>`;
  }
  return {login:entry(false),locked:entry(true),admin:html('admin'),scripts:{login,admin}};
}
