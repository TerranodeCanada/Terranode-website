import {bundle,read} from '../bundle.mjs';

// No admin or project code is sent to the sign-in page. Each script is served
// through its own audience check and never copied into the public site.
export async function pages(local){
  const [style,login,admin,portal]=await Promise.all(['project.css','backend/login.mjs','app.mjs','backend/portal.mjs']
    .map(file=>bundle(file,{minify:true})));
  const licenses=['lucide-LICENSE.txt','../dist/assets/type/dm-sans-license.txt','../dist/assets/type/cormorant-garamond-license.txt']
    .map(read).join('\n').replaceAll('--','- -');
  function html(page){
    return `<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <meta name="robots" content="noindex,nofollow"><link rel="icon" href="data:,">
      <title>Terranode · Project workspace</title><style>${style}${read('backend/staging.css')}</style></head>
      <body data-backend data-start="operating-hub" ${local?'data-local':''} data-audience="${page}">
      <!-- ${licenses} -->${read('icons.svg')}
      <div id="app"></div><dialog aria-labelledby="dialog-title"></dialog>
      <div id="toast" role="status"></div><script src="/${page}.js"></script></body></html>`;
  }
  return {login:html('login'),admin:html('admin'),portal:html('portal'),scripts:{login,admin,portal}};
}
