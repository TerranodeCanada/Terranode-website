import {home,siteNav,teamNav} from './site-nav.mjs';
import {hash} from './rules.mjs';
import {bundle,read} from '../bundle.mjs';
import {readFileSync} from 'node:fs';

// No admin or project code is sent to the sign-in page. Each script is served
// through its own audience check and never copied into the public site.
export async function pages(local,adminOnly=false,googleOwner=false,portals=false,phase='Staging',controlled=false){
  if(portals&&(local||!adminOnly||!googleOwner))throw Error('Invalid staging pages.');
  const production=phase==='Production',environment=production?'production':'staging';
  const files=['project.css',adminOnly?'backend/owner-login.mjs':'backend/login.mjs','app.mjs'];
  if(!adminOnly||portals)files.push('backend/portal.mjs');
  if(portals)files.push('backend/portal-login.mjs','backend/mail-connect.mjs','backend/drive-connect.mjs');
  const [style,login,admin,portal,portalLogin,mail,drive]=await Promise.all(files.map(file=>bundle(file,{minify:true})));
  const licenses=['lucide-LICENSE.txt','../dist/assets/type/dm-sans-license.txt','../dist/assets/type/cormorant-garamond-license.txt']
    .map(read).join('\n').replaceAll('--','- -');
  const [css,base]=await Promise.all(['brand.css','base.css'].map(file=>bundle(file,{minify:true})));
  const brand={css,path:'/assets/terranode-'+hash(css).slice(0,16)+'.css'};
  const icon=Buffer.from(read('../dist/terranode-symbol.svg')).toString('base64');
  const navStyle=read('backend/site-nav.css');
  const head=`<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><link rel="icon" href="data:image/svg+xml;base64,${icon}">
    <link rel="stylesheet" href="${brand.path}">`;
  function html(page){
    const security=googleOwner&&page==='admin'?read('backend/security.css'):'';
    return `${head}<title>Terranode · Project workspace</title><style>${style}${read('backend/staging.css')}${security}${navStyle}</style></head>
      <body data-backend data-start="operating-hub" ${production?'data-production':''} ${local?'data-local':''} ${adminOnly&&page==='admin'?(portals?'data-admin':'data-admin data-admin-only'):''} ${googleOwner&&page==='admin'?'data-google-owner':''} ${portals?'data-staging-portals':''} data-audience="${page}">
      <!-- ${licenses} -->${read('icons.svg')}
      <div id="app"></div><dialog aria-labelledby="dialog-title"></dialog>
      <div id="toast" role="status"></div><script src="/${page}.js"></script></body></html>`;
  }
  const proposal=local||portals?await bundle('backend/quote-reader.mjs',{minify:true}):null;
  const logo=Buffer.from(read('../dist/terranode-logo-horizontal.svg')).toString('base64');
  const [website,websiteAdmin]=await Promise.all(['website-entry','website-admin'].map(name=>bundle('backend/'+name+'.mjs',{minify:true})));
  const reverse=Buffer.from(read('../dist/terranode-logo-reverse.svg')).toString('base64');
  const bar=nav=>`<header class="tn-bar">${home('data:image/svg+xml;base64,'+reverse)}${nav}</header>`;
  function websitePage(owner=false){
    return `${head}<title>${owner?'Website inbox':'Your enquiry'} · Terranode</title><style>${base}${read('backend/website.css')}${navStyle}</style></head>
      <body ${production?'data-production':''} ${production&&controlled?'data-controlled':''} data-audience="${owner?'websiteAdmin':'website'}">
      ${bar(owner?teamNav(false,true):siteNav('<a class="tn-workspace" href="/login">Node login</a>'))}
      <main class="web-shell">${owner?'':'<header class="web-top"><nav aria-label="Enquiries"><a href="/connect" id="website-new">New enquiry</a><a href="/connect?inbox=1" id="website-inbox">My enquiries</a></nav></header>'}
      ${production&&!controlled?'':`<div class="web-stage">${local?'Local preview · Fictional enquiries only':production?'Private setup · Controlled enquiries for info@terranode.ca only':'Private staging · Controlled enquiries for info@terranode.ca only'}</div>`}
      <div id="website-content"><p role="status">Opening your workspace…</p></div></main><script src="${owner?'/admin/enquiries.js':'/connect.js'}"></script></body></html>`;
  }
  const websitePages={brand,website:websitePage(),websiteAdmin:websitePage(true)};
  if(!adminOnly)return {...websitePages,login:html('login'),admin:html('admin'),portal:html('portal'),proposal:html('proposal'),scripts:{login,admin,portal,proposal,website,websiteAdmin}};

  const nodeStyle=await bundle('backend/node-login.css',{minify:true});
  const welcome=readFileSync(new URL('./node-welcome.webp',import.meta.url)).toString('base64');
  const access=portals?`<fieldset class="node-roles" aria-label="Choose access">
    ${['Client','Vendor','Team'].map(label=>`<label><input type="radio" name="access" value="${label.toLowerCase()}"><span>${label}</span></label>`).join('')}
    </fieldset>`:'';
  const team=`<p>Open the Operating Hub with your company Google account.</p>
    <div id="google" role="group" aria-label="Sign in with Google">Loading Google sign-in…</div>
    <small>Stay signed in for up to 8 hours. After 30 minutes idle, sign in again.</small>`;
  function entry(step,content){
    const shared=portals&&step==='google';
    const member=shared||step==='invite';
    return `${head}<title>Node login · Terranode</title><style>${read('backend/owner-login.css')}${nodeStyle}${member?read('backend/portal-login.css'):''}${portals?navStyle:''}</style></head>
      <body class="node-login" data-theme="dark" ${production?'data-production':''} data-step="${step}">
      <header class="node-top">
        <a class="node-brand" href="https://terranode.ca/" aria-label="Terranode home" title="Back to Terranode.ca">
          <img class="day" src="data:image/svg+xml;base64,${logo}" alt="Terranode">
          <img class="night" src="data:image/svg+xml;base64,${reverse}" alt="Terranode">
        </a>
        ${portals?siteNav('<a href="/login" aria-current="page">Node login</a>','<a href="/connect?inbox=1">My enquiries</a>'):''}
        <button class="wall-switch" type="button" hidden role="switch" aria-checked="true" aria-label="Night mode"><span class="switch-dial" aria-hidden="true">
  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
  <span class="toggle-seat"><span class="lever"></span></span>
  <svg viewBox="0 0 24 24"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg>
</span></button>
        ${portals?'':'<a class="node-back" href="https://terranode.ca/">← Back to Terranode.ca</a>'}
      </header>
      <main class="node-layout">
        <div class="founder-stage" aria-hidden="true">
          <div class="founder-architecture"><div class="founder-light"></div><div class="founder-floor"></div></div>
          <div class="founder-portrait"><img src="data:image/webp;base64,${welcome}" alt=""></div>
          <div class="team-word">${step==='invite'?'project.':'team.'}</div>
        </div>
        <div class="node-title"><span>${production?'':phase+' · '}${step==='invite'?'By invitation':shared?'Private access':'Private team access'}</span><div aria-hidden="true">For the</div></div>
        <section class="node-content" aria-labelledby="node-heading">
          <h1 id="node-heading">${step==='invite'?'Your invitation.':'Node login.'}</h1>
          ${shared?access:''}
          ${content}${member?'':'<p role="alert"></p>'}
        ${step==='locked'?'':'<noscript>Enable JavaScript to sign in.</noscript>'}
        </section>
        <footer class="node-caption"><span>Dipesh Patel &amp; Manjil Sathavara</span> Founders, Terranode</footer>
      </main>${step==='locked'?'':member?'<script src="/portal-login.js"></script>':'<script src="/login.js"></script>'}</body></html>`;
  }
  const google={
    '/login':entry('google',portals?`<div class="node-panels">
      <div id="team-access" hidden>${team}<p role="alert"></p></div>
      <div id="entry" hidden></div></div>`:team),
    '/login/passkey':entry('passkey',`<p id="guide" role="status">Checking your sign-in…</p>
      <button hidden></button>
      <button id="current" class="secondary" hidden>Use my current passkey instead</button>
      <details id="recovery" hidden><summary>Lost your passkey?</summary>
        <p>First try a synced copy or another device. If you need a new passkey, request approval for this browser. You’ll need access to the ${environment} service in Render.</p>
        <button id="recover" class="secondary">Request recovery</button>
      </details>
      <div id="approval" hidden>
        <strong>Waiting for Render approval</strong>
        <p id="expiry"></p>
        <output hidden aria-label="Recovery request fingerprint"></output>
        <button id="copy" class="secondary">Copy fingerprint</button>
        <p>On the ${environment} web service in Render, set <code>OWNER_RECOVERY</code> to the fingerprint above and deploy. Only approve a request you made on this device.</p>
        <p>After deployment, sign in again here. Remove the setting after recovery.</p>
      </div>
      <a id="restart" href="/login">Start over</a>`),
    '/login/setup':entry('setup',`<p id="guide">Prepare this browser for first-time passkey setup. Approval by the ${environment} administrator is required.</p>
      <button>Prepare this browser</button><output hidden></output><a id="restart" href="/login">Continue to sign in</a>`)
  };
  const locked=entry('locked','<p>This workspace is locked. Owner sign-in is awaiting setup.</p>');
  const ownerLogin=entry('broker','<p>Use your company Google Workspace account to open the Operating Hub.</p><button>Sign in with Google Workspace</button>');
  if(portals)return {...websitePages,google,admin:html('admin'),portal:html('portal'),proposal:html('proposal'),scripts:{login,admin,portal,portalLogin,mail,drive,proposal,website,websiteAdmin},
    drive:`${head}<title>Google Drive · Operating Hub | Terranode</title><style>${read('backend/owner-login.css')}
      main{grid-template-columns:minmax(0,540px);gap:18px}section{max-width:none;padding:clamp(20px,5vw,32px)}
      h1{margin:8px 0 12px}p{font-size:15px}#summary{background:#eef2e9;border-radius:10px;padding:13px 16px;margin:18px 0 12px}
      #summary b{font-size:16px}#summary small{font-size:13px;margin-top:3px}
      #folders>div{display:flex;align-items:center;gap:12px;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e2e5dc}
      #folders b{display:block;font-size:15px}#folders a{margin:0;padding:8px 0;white-space:nowrap;font-weight:600}
      #folders a[hidden],a[hidden]{display:none}#actions{display:flex;gap:10px;align-items:baseline;margin:16px 0 10px}
      #actions>*{margin:0;text-align:center;line-height:1.3}#signin{width:100%;background:#26352f;color:white;padding:14px;border-radius:10px;text-decoration:none;font-weight:bold}
      #disconnect{width:auto;white-space:nowrap}#back{margin:12px auto 0;width:fit-content;font-weight:600}
      #actions{flex-wrap:wrap}#actions button{flex:1 1 auto;width:auto;min-height:46px}
      @media(max-width:400px){#actions{flex-direction:column}#actions>*{width:100%;box-sizing:border-box}}
    ${navStyle}</style></head><body ${production?'data-production':''}>${bar(teamNav())}<main>
      <section><span>Private administration · ${phase}</span><h1>Google Drive</h1>
      <p>Keep project files in <strong>02 — Projects</strong> and connect them to profiles in <strong>TN - PEOPLE</strong>.</p>
      <div id="summary" role="status"><b id="status">Checking Drive…</b><small id="detail"></small></div>
      <div id="folders">
        <div><div><b>TN - Clients</b><small>Shortcuts to each client’s project records</small></div><a hidden target="_blank" rel="noopener noreferrer" aria-label="Open ${environment} client folder">Open ↗</a></div>
        <div><div><b>TN - Vendors</b><small>Shortcuts to each vendor’s assigned work</small></div><a hidden target="_blank" rel="noopener noreferrer" aria-label="Open ${environment} vendor folder">Open ↗</a></div>
        <div><div><b>02 — Projects</b><small>Project files, schedules, quotes and billing</small></div><a hidden target="_blank" rel="noopener noreferrer" aria-label="Open ${environment} projects folder">Open ↗</a></div>
      </div>
      <p role="alert"></p>
      <div id="actions">
        <a id="signin" href="/login?next=%2Fadmin%2Fdrive" target="_blank" rel="noopener" hidden>Confirm sign-in ↗</a>
        <button id="connect" hidden>Enable automatic filing</button>
        <button id="sync" hidden>Sync now</button>
        <button id="disconnect" class="secondary" hidden>Disconnect</button>
      </div>
      <small>info@terranode.ca · Filing continues after sign-out. Disconnect to stop it. Existing files stay in Drive.</small>
      <details><summary>What gets saved?</summary><p>The Hub updates private text records and an index of linked files. Each profile’s 02 - Projects folder has shortcuts to its own records. Only the owner has Drive access. Link Google Photos separately from the project in the Hub.</p>
      <p>On first connection, move the new ${environment} folders from My Drive to the locations shown. Choose Check folders. The Hub verifies all three before filing project information.</p>
      <p>Google access is limited to files created by or opened with this app. The Hub encrypts the renewal credential and removes it when you disconnect. Google account permissions are managed separately.</p></details>
      <a id="back" href="/admin#operating-hub">Back to Operating Hub</a></section></main><script src="/admin/drive.js"></script></body></html>`,
    mail:`${head}<title>Project email · Terranode</title><style>${read('backend/owner-login.css')}
      main{gap:20px;grid-template-columns:minmax(0,500px)}section{max-width:none;padding:clamp(20px,5vw,32px)}
      #summary{margin:18px 0 12px;border-radius:12px;background:#f1f0e9;padding:15px 16px}
      #summary.ready{background:#e7efe4}
      #summary b{display:flex;align-items:center;gap:9px;font-size:15px}
      #summary b:before{content:'';width:9px;height:9px;background:#b06b40;border-radius:50%;flex:none}
      #summary.ready b:before{background:#477053}
      #sender{display:block;overflow-wrap:anywhere;margin:3px 0;font-weight:550}
      #detail{font-size:13px}p{font-size:15px}h1{margin:8px 0 12px}
      button{margin-top:14px}#disconnect{font-size:14px;padding:10px}
      #signin{font-weight:650}#back{margin:20px auto 0;width:fit-content;font-weight:600}
      #test{margin-top:10px}button+small{margin-top:8px}
      [hidden]{display:none}
    ${navStyle}</style></head><body>${bar(teamNav())}<main>
      <section><span>Private administration · ${phase}</span><h1>Project email</h1>
      <p>Send client and vendor invitations and let clients request a quote verification code, even when you’re signed out.</p>
      <div id="summary" role="status"><b id="status">Checking Gmail…</b>
        <strong id="sender">info@terranode.ca</strong><small id="detail"></small></div>
      <small>Send-only access. The Hub can’t read your inbox. The renewal credential is encrypted.</small>
      <button id="connect" hidden>Connect Gmail</button>
      <a id="signin" href="/login?next=%2Fadmin%2Fmail" hidden>Confirm sign-in</a>
      <button id="check" hidden>Check connection</button>
      <small id="check-note" hidden>Checks automatic renewal without sending an email.</small>
      <details id="manage" hidden><summary>Manage connection</summary>
        <button id="test" class="secondary">Send test to myself</button>
        <small>Only info@terranode.ca receives this test. It contains no invitation or project information.</small>
        <button id="disconnect" class="secondary">Disconnect Gmail</button>
        <small>Stops email codes and invitations in ${environment}. Existing project sessions remain active until they expire or are revoked.</small>
      </details>
      <p role="alert"></p><a id="back" href="/admin#private-administration">Back to portal access</a>
      </section></main><script src="/admin/mail.js"></script></body></html>`,
    portalLogin:google['/login'],invite:entry('invite','<div id="entry"></div>')};
  return {brand,login:ownerLogin,google,locked,admin:html('admin'),scripts:{login,admin}};
}
