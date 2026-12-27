import {home,lightSwitch,siteNav,teamNav} from './site-nav.mjs';
import {read} from '../bundle.mjs';
import {browserAssets} from './assets.mjs';

// No admin or project code is sent to the sign-in page. Each script is served
// through its own audience check and never copied into the public site.
export async function pages(local,adminOnly=false,googleOwner=false,portals=false,phase='Staging',controlled=false,features={}){
  if(portals&&(local||!adminOnly||!googleOwner))throw Error('Invalid staging pages.');
  const production=phase==='Production',environment=production?'production':'staging';
  const {entries,assets,stylesheet,appearance,image}=await browserAssets({
    appearance:'backend/login-theme.mjs',style:'project.css',brand:'brand.css',base:'base.css',admin:'app.mjs',
    login:adminOnly?'backend/owner-login.mjs':'backend/login.mjs',
    ...((production?portals&&features.business:local||portals)?{outreach:'backend/outreach-ui.mjs'}:{}),
    website:'backend/website-entry.mjs',websiteAdmin:'backend/website-admin.mjs',
    ...(!adminOnly||portals?{portal:'backend/portal.mjs'}:{}),
    ...(local||portals?{proposal:'backend/quote-reader.mjs'}:{}),
    ...(adminOnly?{nodeStyle:'backend/node-login.css'}:{}),
    ...(portals?{portalLogin:'backend/portal-login.mjs',mail:'backend/mail-connect.mjs',drive:'backend/drive-connect.mjs'}:{})
  });
  const {style,login,admin,portal,portalLogin,mail,drive,base,proposal,website,websiteAdmin,nodeStyle}=entries;
  const licenses=['lucide-LICENSE.txt','../dist/assets/type/dm-sans-license.txt','../dist/assets/type/cormorant-garamond-license.txt']
    .map(read).join('\n').replaceAll('--','- -');
  const icon=image('../dist/terranode-symbol.svg');
  const dial=read('backend/dial.css');
  const marks=`:root{--day-mark:url("${image('../dist/terranode-logo-horizontal.svg')}");--night-mark:url("${image('../dist/terranode-logo-reverse.svg')}")}`;
  const navStyle=read('backend/site-nav.css')+dial+marks+read('backend/appearance.css');
  const continuity=read('backend/continuity.css');
  const plainHead=`<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><link rel="icon" href="${icon}">
    <link rel="stylesheet" href="${stylesheet}">`;
  const head=plainHead+`<script defer src="${appearance}"></script>`;
  function html(page){
    const security=googleOwner&&page==='admin'?read('backend/security.css'):'';
    return `${head}<title>Terranode · Project workspace</title><style>${style}${read('backend/staging.css')}${security}${navStyle}${continuity}</style></head>
      <body data-backend ${features.sheets?'data-masters':''} ${entries.outreach&&page==='admin'?'data-outreach':''} data-start="operating-hub" ${production?'data-production':''} ${local?'data-local':''} ${adminOnly&&page==='admin'?(portals?'data-admin':'data-admin data-admin-only'):''} ${googleOwner&&page==='admin'?'data-google-owner':''} ${portals?'data-staging-portals':''} data-audience="${page}">
      <!-- ${licenses} -->${read('icons.svg')}
      <div id="app"></div><dialog aria-labelledby="dialog-title"></dialog>
      <div id="toast" role="status"></div><script src="/${page}.js"></script></body></html>`;
  }
  const logo=image('../dist/terranode-logo-horizontal.svg');
  const reverse=image('../dist/terranode-logo-reverse.svg');
  const bar=nav=>`<header class="tn-bar">${home(reverse)}${nav}</header>`;
  function websitePage(owner=false){
    return `${head}<title>Inquiries · Terranode</title><style>${base}${read('backend/website.css')}${navStyle}</style></head>
      <body ${production?'data-production':''} ${production&&controlled?'data-controlled':''} ${entries.outreach&&owner?'data-outreach':''} data-audience="${owner?'websiteAdmin':'website'}">
      ${bar(owner?teamNav(false,true):siteNav('<a class="tn-workspace" href="/login">Node login</a>'))}
      <main class="web-shell">${owner?'':'<header class="web-top"><nav aria-label="Inquiries"><a href="/connect" id="website-new">New inquiry</a><a href="/connect?inbox=1" id="website-inbox">Inquiries</a></nav></header>'}
      ${production&&!controlled?'':`<div class="web-stage">${local?'Local preview · Fictional inquiries only':production?'Private setup · Controlled inquiries for info@terranode.ca only':'Private staging · Invitations and test inquiries only'}</div>`}
      <div id="website-content"><p role="status">Opening your workspace…</p></div></main><script src="${owner?'/admin/enquiries.js':'/connect.js'}"></script></body></html>`;
  }
  const outreach=entries.outreach&&`${head}<title>Business Development · Terranode</title><style>${base}${navStyle}${read('backend/outreach.css')}${continuity}</style></head>
    <body data-audience="outreach" ${production?'data-production':''}>${bar(teamNav())}
    <main id="bd"><p role="status">Opening Business Development…</p></main><dialog aria-labelledby="title"></dialog>
    <div id="feedback" role="status"></div><script src="/admin/outreach.js"></script></body></html>`;
  const websitePages={outreach,assets,website:websitePage(),websiteAdmin:websitePage(true)};
  if(!adminOnly)return {...websitePages,login:html('login'),admin:html('admin'),portal:html('portal'),proposal:html('proposal'),scripts:{login,admin,portal,proposal,website,websiteAdmin,outreach:entries.outreach}};

  const welcome=image('backend/node-welcome.webp');
  const access=portals?`<fieldset class="node-roles" aria-label="Choose access">
    ${['Client','Vendor','Team'].map(label=>`<label><input type="radio" name="access" value="${label.toLowerCase()}"><span>${label}</span></label>`).join('')}
    </fieldset>`:'';
  const team=`<p>Open the Operating Hub with your company Google account.</p>
    <div id="google" role="group" aria-label="Sign in with Google">Loading Google sign-in…</div>
    <small>Stay signed in for up to 8 hours. After 30 minutes idle, sign in again.</small>`;
  function entry(step,content){
    const shared=portals&&step==='google';
    const member=shared||step==='invite';
    return `${step==='locked'?plainHead:head}<title>Node login · Terranode</title><style>${read('backend/owner-login.css')}${nodeStyle}${member?read('backend/portal-login.css'):''}${portals?navStyle:dial}</style></head>
      <body class="node-login" data-theme="dark" ${production?'data-production':''} data-step="${step}">
      <header class="node-top">
        <a class="node-brand" href="https://terranode.ca/" aria-label="Terranode home" title="Back to Terranode.ca">
          <img class="day" src="${logo}" alt="Terranode">
          <img class="night" src="${reverse}" alt="Terranode">
        </a>
        ${portals?siteNav('<a href="/login" aria-current="page">Node login</a>','<a href="/connect?inbox=1">Inquiries</a>',false):''}
        ${step==='locked'?'':lightSwitch()}
        ${portals?'':'<a class="node-back" href="https://terranode.ca/">← Back to Terranode.ca</a>'}
      </header>
      <main class="node-layout">
        <div class="founder-stage" aria-hidden="true">
          <div class="founder-architecture"><div class="founder-light"></div><div class="founder-floor"></div></div>
          <div class="founder-portrait"><img src="${welcome}" alt="" fetchpriority="high"></div>
          <div class="team-word">${step==='invite'?'project.':'team.'}</div>
        </div>
        <div class="node-title"><span>${production?'':phase+' · '}${step==='invite'?'By invitation':shared?'Private access':'Private team access'}</span><div aria-hidden="true">For the</div></div>
        <section class="node-content" aria-labelledby="node-heading">
          <h1 id="node-heading">${step==='invite'?'Your invitation.':'Node login.'}</h1>
          ${shared?access:''}
          ${content}${member?'':'<p role="alert"></p>'}
        ${step==='locked'?'':'<noscript>Enable JavaScript to sign in.</noscript>'}
        </section>
        <footer class="node-caption"><span>Dipesh Patel &amp; Manjil Sathavara</span> Founders, Terranode
          ${portals?'<a class="node-privacy" href="/privacy">Privacy</a>':''}</footer>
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
  const privacy=`${head.replace('<meta name="robots" content="noindex,nofollow">','')}<title>Node Login privacy · Terranode</title><style>${base}${navStyle}${read('backend/privacy.css')}</style></head>
    <body class="privacy-page">${bar(siteNav('<a href="/login">Node login</a>','<a href="/connect?inbox=1">Inquiries</a>'))}
      <main class="privacy-shell">
        <header class="privacy-intro"><span>Terranode · Node Login</span><h1>Your project stays yours.</h1>
          <p>How we handle information in Node Login and the private project workspace.</p></header>
        <div class="privacy-grid"><aside><a href="/login">← Back to Node Login</a><small>Updated December 2026</small></aside>
          <div class="privacy-copy">
            <section><h2>What we use</h2><p>We keep your invited name and email, your Client or Vendor role, your project assignments, and the project information needed to work together, including schedules, scope, quotes, invoices and messages.</p>
              <p>If you choose Google sign-in, Google provides a verified email address and account identifier so we can match you to an existing invitation. Its sign-in response may also include basic profile details. We do not request access to a Client or Vendor’s Google Drive, Gmail or Photos through Node Login.</p>
              <p>If you choose an email code, we send a short-lived code to your invited address. We store a hash of the code, not the code itself. Secure cookies keep your signed-in session, and an activity record helps us protect access.</p></section>
            <section><h2>How we use it</h2><p>We verify your identity, show only the projects and documents assigned to you, deliver project communication, and record important access and project actions. A Google account by itself never creates access; Terranode must invite and assign you first.</p></section>
            <section><h2>Where it goes</h2><p>The workspace runs on Render with a private PostgreSQL database. Terranode uses Google Workspace to send email and file project records in its private Google Drive. Project photos may be linked from Google Photos by the Terranode team. Our team and the people assigned to a project can see the information their roles permit. We do not sell project or sign-in information or use it for advertising.</p></section>
            <section><h2>Your choices</h2><p>Email sign-in codes expire after 10 minutes. A regular Client or Vendor session lasts up to 12 hours; choosing “Remember this device” extends it up to 30 days, subject to a seven-day idle limit. Signing out or having access suspended or revoked ends that access. Project and billing records may remain for operational or legal purposes.</p>
              <p>To ask about your information, correct a detail, or request removal where possible, email <a href="mailto:info@terranode.ca">info@terranode.ca</a>. We will confirm your identity before changing project access.</p></section>
          </div></div>
        <footer class="privacy-end"><span>Terranode</span><a href="/login">Return to Node Login →</a></footer>
      </main></body></html>`;
  if(portals)return {...websitePages,google,admin:html('admin'),portal:html('portal'),proposal:html('proposal'),scripts:{login,admin,portal,portalLogin,mail,drive,proposal,website,websiteAdmin,outreach:entries.outreach},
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
      #pilot{margin:18px 0;padding:16px;border:1px solid #c8d1c4;border-radius:12px;background:#f4f6ee}
      #pilot h2{font:normal 29px/1.1 Desk,Georgia,serif;letter-spacing:-.035em;margin:0 0 8px}
      #pilot div{display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px}
      #pilot .directory{gap:6px;margin:12px 0}
      #pilot .directory a{flex:1 1 auto;justify-content:center;min-height:46px;padding:0 10px;margin:0;
        border-radius:8px;background:#24362f;color:#fffdf9;text-decoration:none;font-weight:600}
      #pilot .directory a:hover{background:#395447}
      @media(max-width:570px){#pilot .directory a{flex-basis:100%}}
      #pilot article a{margin:0;font-weight:600}#pilot article div{gap:0 15px}
      #pilot a,#pilot button{margin:8px 0 0;min-height:42px;display:inline-flex;align-items:center;font-size:14px}
      #pilot button{width:auto;padding:9px 14px;border-radius:8px}#pilot .secondary{color:#713d2b}
      #pilot article{padding-block:14px;border-block:1px solid #d6d9cd;overflow-wrap:anywhere;margin:8px 0}
      #pilot select{width:100%;min-width:0;max-width:100%;padding:12px 9px;border:1px solid #c4cabd;background:#fffdf9;font:inherit;color:inherit;border-radius:8px;margin-top:12px}
      #pilot article ul{padding-left:16px;font-size:14px;line-height:1.6}
      #pilot .warning{color:#873b19}#pilot h3{font-size:16px;margin-bottom:0}
      #pilot p{margin:6px 0;font-size:14px}#pilot b{font-size:14px}
      @media(max-width:400px){#actions{flex-direction:column}#actions>*{width:100%;box-sizing:border-box}}
    ${navStyle}</style></head><body ${production?'data-production':''}>${bar(teamNav())}<main>
      <section><span>Private administration · ${phase}</span><h1>Google Drive</h1>
      <p>${production?'Private project files are in <strong>02 — Projects</strong>. Client and vendor folders link to the same records.':'Create a project in the Operating Hub. Its private Master Sheet is created automatically and linked to the client and assigned vendor profiles. No template copy needed.'}</p>
      <div id="summary" role="status"><b id="status">Checking Drive…</b><small id="detail"></small></div>
      ${production&&!features.sheets?'':'<div id="pilot" hidden></div>'}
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
    portalLogin:google['/login'],invite:entry('invite','<div id="entry"></div>'),privacy};
  return {assets,login:ownerLogin,google,locked,admin:html('admin'),scripts:{login,admin}};
}
