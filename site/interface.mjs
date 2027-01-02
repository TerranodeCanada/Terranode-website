import { signature as headerMark } from './wordmark.mjs';
import { icon } from '../dist/icons.js';

// Normalize the shared interface at the boundary between the hand-authored
// pages and the catalog templates. Never substitute inside attributes or data.
const marks = {
  '↗':'out', '↙':'return', '↘':'enter', '↑':'up', '↓':'down', '←':'left', '→':'right',
  '↶':'turn', '↷':'redo', '×':'close', '−':'minus', '‹':'back', '›':'forward'
};
const sound = `<button type="button" class="sound-key" hidden aria-label="Interface sound" title="Turn sound on" aria-pressed="false">${icon('muted')}${icon('sound')}</button>`;
// A real link and a separate switch keep navigation and the inset independent.
const toggle = 'type="button" role="switch" aria-checked="false" aria-label="Night mode"';
const logo = `<span class="logo"><a class="home-link" href="index.html" aria-label="Terranode home">${headerMark}</a>` +
  `<button class="node-switch" ${toggle}></button></span>`;
const wallSwitch = `<button class="wall-switch" ${toggle}><span class="switch-dial" aria-hidden="true">
  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
  <span class="toggle-seat"><span class="lever"></span></span>
  <svg viewBox="0 0 24 24"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg>
</span></button>`;
// Keep the normal Projects destination, even without scripting or a catalog.
const projectMenu = `<div class="project-nav">$1<button type="button" class="pm-toggle" hidden aria-expanded="false" aria-controls="project-menu" aria-label="Browse projects"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5 8 10.5 13 5.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button><div id="project-menu" hidden></div></div>`;
const versions = {
  'rooms.css':18, 'rooms.js':28, 'becoming.css':23, 'becoming.js':17,
  'light-panel.css':2, 'light-panel.js':3, 'services.css':8, 'services.js':3, 'measurement.js':3, 'jabbar.css':5,
  'windsor.css':3, 'markham.js':5, 'raju-omlet.js':6, 'uxbridge.js':6, 'jay-etobicoke.css':2, 'work.css':14,
  'boston.css':3, 'alai.css':4, 'founders-experience.css':8, 'about.css':10
};

// Words carry the link. Use the lens only for the photographs that open
// at full size. Keep genuine previous/next and turn controls directional.
function simplifyLinks(html) {
  const mark=/<svg class="tn-icon i-(?:out|enter|up|down|return)"[^>]*><use [^>]+\/><\/svg>/g;
  return html.replace(/<(a|button)\b([^>]*)>[\s\S]*?<\/\1>/g, (link,tag,attrs)=>{
    if (!link.includes('tn-icon')) return link;
    const photo=tag==='a' && (/\bdata-large\b/.test(attrs) || /class="(?:frame|ro-frame|sb-frame|drawing-link)"/.test(attrs));
    return link.replace(mark, photo ? icon('enlarge') : '')
      .replace(/ *(?:<(span|b|i)(?: class="service-arrow")? aria-hidden="true"><\/\1>)/g,'')
      .replace(/ +(<\/(?:a|button|span)>)/g,'$1');
  });
}

const signature = `<div class="maker">
    <span class="wordmark">${[...'TERRANODE'].map(char=>`<span>${char}</span>`).join('')}</span>
    <button hidden class="stamp" ${toggle}></button>
  </div>`;

const phone = '647 847 6633(NODE)';
const international = '+16478476633';
const phoneLink = style => `<a class="${style}" href="tel:${international}">${phone}</a>`;

function callLink(href) {
  const source=new URL(href.replaceAll('&amp;','&'),'https://terranode.ca/');
  const url=new URL('https://portal.terranode.ca/connect');
  url.searchParams.set('call','1');
  for(const key of ['project','service'])if(source.searchParams.has(key))url.searchParams.set(key,source.searchParams.get(key));
  return url.href.replaceAll('&','&amp;');
}
function invitation(_, heading, href) {
  const callback = callLink(href);
  const key = (link, cut, label, attrs='') =>
    `<a class="contact-key" href="${link}"${attrs}><span class="keycap"><span class="key-face">` +
    `<span class="impression ${cut}"><img src="assets/field/${cut==='bell' ? 'bell' : 'impressions'}.webp" width="${cut==='bell' ? 336 : 840}" height="${cut==='bell' ? 336 : 560}" alt="" loading="lazy"></span>` +
    `</span></span><span class="key-label">${label}</span></a>`;
  return `<section class="invite" id="begin" aria-labelledby="invitation-title">
  <div class="shoreline" aria-hidden="true">
    <div class="sky"><img src="assets/lake-sky.svg" loading="lazy" width="2060" height="1526" alt=""></div>
    <div class="etching"><img loading="lazy" decoding="async" src="assets/field/shore.webp" srcset="assets/field/shore-small.webp 1040w, assets/field/shore.webp 2060w" sizes="(max-width: 760px) 100vw, 108vw" width="2060" height="763" alt="">
      <img class="beaver" loading="lazy" decoding="async" src="assets/field/beaver.webp" width="720" height="240" alt="">
    </div>
  </div>
  <img class="riverbank" loading="lazy" decoding="async" src="assets/field/bank.webp" srcset="assets/field/bank-small.webp 810w, assets/field/bank.webp 1700w" sizes="100vw" width="1700" height="567" alt="">
  <div class="invitation-copy"><div class="label">Get in touch</div><h2 id="invitation-title">${heading}</h2>${phoneLink('text-link direct-phone')}</div>
  <nav class="contact-console" aria-label="Contact and projects">
    <div class="key-bed">
      ${key(callback, 'bell', 'Request a call', ' title="Alexander Graham Bell’s box telephone"')}
      ${key('mailto:info@terranode.ca?subject=Terranode%20project%20enquiry', 'seal', 'Email Terranode')}
      ${key('https://www.instagram.com/terranodecanada/', 'camera', 'Instagram', ' target="_blank" rel="noopener noreferrer"')}
    </div>
    <a class="contact-explore" href="projects">Explore projects</a>
    <div class="console-rail">
      <button hidden type="button" class="sound-key rail-switch" aria-label="Interface sound" aria-pressed="false">
        <span class="switch-track"><span><img src="terranode-symbol.svg" loading="lazy" alt="" width="20" height="20"></span></span>
        <span>Sound</span>
      </button>
      <button hidden type="button" class="shore-switch rail-switch" aria-label="Shoreline motion" aria-pressed="true">
        <span class="switch-track"><span><svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><path d="M1 7q2-3 4 0t4 0t4 0t4 0M1 11q2-3 4 0t4 0t4 0t4 0" stroke="#26352f" stroke-width="1.9" fill="none"/></svg></span></span>
        <span>Motion</span>
      </button>
    </div>
  </nav>
  ${signature}
</section>`.replace(/>\s*\n\s*</g, '><');
}

// Native lazy loading can fetch several screens on a fast network. Leave
// contact sheets outside the first connection burst and retain a no-JS copy.
function deferPhotos(block) {
  if (block.includes('data-deferred')) return block;
  return block.replace(/<img class="photo" [^>]*loading="lazy"[^>]*>/g, tag => {
    const pending=tag.replace(/ (src|srcset)=/g,' data-wait-$1=').replace('<img ', '<img data-deferred hidden ');
    const fallback=tag.replace(/ (?:data-shot|srcset|sizes)="[^"]+"/g,'');
    return pending + '<noscript>' + fallback + '</noscript>';
  });
}

export function applyInterface(page) {
  if (!page.includes('<header class="mast">')) return page;
  // Drop indentation before tags to keep the home page inside the core size budget.
  if (page.includes('data-page="index"')) page=page.replace(/^ +(?=<)/gm,'');
  const portal='https://portal.terranode.ca';
  // Keep the immediate dial action separate from a scheduled callback.
  page = page
    .replace(/("email":"info@terranode\.ca")(?:,"telephone":"[^"]*")?/g, `$1,"telephone":"${international}"`)
    .replace(/<a class="team-save"[^>]*>Team Terranode<\/a>/g, '')
    .replace(/<div>(?:<a class="footer-phone"[^>]*>[^<]*<\/a>)?(?=<a href="mailto:info@terranode\.ca)/,
      () => '<div><a class="team-save" href="contacts/team.vcf" title="Save contact" download>Team Terranode</a>' + phoneLink('footer-phone'));
  if (page.includes('<div class="contacts">')) page = page.replace(/(?:<a class="text-link direct-phone"[^>]*>[^<]*<\/a>\s*)?(?=<a class="text-link" href="mailto:info@terranode\.ca)/,
      () => phoneLink('text-link direct-phone') + '\n      ');
  const destinations=`<a href="${portal}/connect?inbox=1">My enquiries</a><a href="${portal}/portal/login">Client &amp; vendor portal</a>`;
  page=page.replace(`<a href="${portal}/connect?inbox=1">Client &amp; vendor portal</a>`,destinations);
  if(!page.includes('href="'+portal+'/connect?inbox=1"'))
    page=page.replace('<a href="team.html">Team login</a>',destinations+'<a href="team.html">Team login</a>');
  if(/<body data-page="(?:start|trade-partner|change-request|team)"/.test(page)&&!page.includes('src="portal-redirect.js"'))
    page=page.replace('</head>','<script src="portal-redirect.js"></script></head>');
  if (page.includes('data-page="index"')) {
    page=page.replace(/<section id="(?:approach|selected|residential)"[\s\S]*?<\/section>/g,deferPhotos);
  }
  const assets = page.includes('data-page="index"') ? {...versions,'becoming.css':28,'becoming.js':24,'home.js':9,'home.css':10} : page.includes('data-page="work"') ? {...versions, 'portfolio.js':6, 'collection.js':11, 'work.css':15} : versions;
  // Opt in before any blocking script or stylesheet. A named project photo
  // can still carry across the navigation using its existing transition.
  const transition='<style data-site-transition>@media(prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>';
  return simplifyLinks(page
    .replace(/<style data-(?:site|jv|node)-transition>[\s\S]*?<\/style>/g,'')
    .replace(/<meta charset="utf-8">/i,tag=>tag+transition)
    .replaceAll('href="controls.svg#','href="controls.svg?v=2#')
    .replace(/(href|src)="([\w-]+\.(?:css|js))\?v=\d+"/g,
      (tag, attr, file) => assets[file] ? `${attr}="${file}?v=${assets[file]}"` : tag)
    .replace('href="assets/type/display.woff" as="font" type="font/woff"', 'href="assets/type/display.woff2" as="font" type="font/woff2"')
    .replace(/(<a href="projects"[^>]*>Projects<\/a>)(?=<div class="svc">)/,projectMenu)
    .replace('class="svc-toggle" aria-label=', 'class="svc-toggle" hidden aria-label=')
    .replace(/(class="svc-toggle"[^>]*><svg[^>]*><path d=")[^"]+"/, '$1M3 5.5 8 10.5 13 5.5"')
    .replace(/<link rel="stylesheet" href="composition\.css[^>]*>|<script defer src="wordmark\.js[^>]*><\/script>/g,'')
    .replace(/<link rel="stylesheet" href="project-menu\.css[^>]*>|<script defer src="project-menu\.js[^>]*><\/script>/g,'')
    .replace(/<link rel="stylesheet" href="precision\.css[^>]*>|<script defer src="precision\.js[^>]*><\/script>/g,'')
    .replace('</head>', '<link rel="stylesheet" href="precision.css?v=21"><script defer src="precision.js?v=24"></script><link rel="stylesheet" href="project-menu.css?v=4"><script defer src="project-menu.js?v=3"></script><link rel="stylesheet" href="composition.css?v=6"><script defer src="wordmark.js?v=3"></script></head>')
    .replace(/<button type="button" class="sound-key".*?<\/button>/g, '')
    .replace(/(<header class="mast"><div class="bar">).*?(?=<nav )/s, '$1' + logo + '\n')
    .replace(/<div class="themes"[^>]*>.*?<\/div>|<button class="wall-switch".*?<\/button>/s, wallSwitch)
    .replace('<div class="utilities">', `<div class="utilities">${sound}`)
    .replace(/<section class="invite" id="begin"[^>]*>[\s\S]*?<h2 id="invitation-title">(.*?)<\/h2>[\s\S]*?<a class="(?:solid|contact-key)" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/section>/g, invitation)
    .replace(/<a\b([^>]*href=")(start\.html(?:\?[^"]*)?)("[^>]*>)([\s\S]*?)<\/a>/g,
      (_,before,href,after,content)=>'<a'+before+callLink(href)+after+
        ((before+after).includes('contact-key')||content.replace(/<[^>]*>/g,'').trim()==='Request a call'?content:'Request a call')+'</a>')
    .replace(/href="team\.html"/g,`href="${portal}/login"`)
    .replace(/>Team login<\/a>/g,'>Node login</a>')
    .replace(/href="trade-partner\.html"/g,`href="${portal}/connect?type=vendor"`)
    .replace(/href="change-request\.html"/g,`href="${portal}/connect?type=change"`)
    .replace(/(aria-label="Zoom in">)\+/g, (_, tag) => tag + icon('plus'))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<[^>]+>|[↗↙↘↑↓←→↶↷×−‹›]/g,
      token => marks[token] ? icon(marks[token]) : token));
}
