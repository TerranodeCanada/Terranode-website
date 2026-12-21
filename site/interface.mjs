import { icon } from '../dist/icons.js';

// Normalize the shared interface at the boundary between the hand-authored
// pages and the catalog templates. Never substitute inside attributes or data.
const marks = {
  '↗':'out', '↙':'return', '↘':'enter', '↑':'up', '↓':'down', '←':'left', '→':'right',
  '↶':'turn', '↷':'redo', '×':'close', '−':'minus', '‹':'back', '›':'forward'
};
const sound = `<button type="button" class="sound-key" hidden aria-label="Interface sound" title="Turn sound on" aria-pressed="false">${icon('muted')}${icon('sound')}</button>`;
const versions = {
  'rooms.css':9, 'rooms.js':15, 'becoming.css':16, 'becoming.js':15,
  'light-panel.css':2, 'light-panel.js':3, 'services.css':4, 'jabbar.css':5,
  'windsor.css':3, 'markham.js':5, 'raju-omlet.js':5, 'uxbridge.js':6, 'jay-etobicoke.css':2, 'work.css':3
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

// The uncut print sits exactly behind the same print seen through the letters.
// Both references share the same source and responsive image request.
const bridge = `<img class="truss" loading="lazy" decoding="async" src="assets/field/truss.webp" srcset="assets/field/truss-small.webp 864w, assets/field/truss.webp 1920w" sizes="(max-width:760px) 86vw, 72vw" width="1920" height="640" alt="">`;
const signature = `<div class="maker">
    ${bridge}
    <div class="incision">${bridge}</div>
    <span class="wordmark">${[...'TERRANODE'].map((char,i)=>`<span style="--i:${i}">${char}</span>`).join('')}</span>
    <button hidden class="stamp" type="button" aria-pressed="false" aria-label="Reveal the timber bridge in the Terranode wordmark" title="Reveal the bridge"></button>
  </div>`;

function invitation(_, heading, href, firstLink) {
  // Keep the original service or project wording on repeated catalog builds.
  const title = firstLink.replace(/<[^>]*>/g,'').replace(/[↗→]/g,'').trim();
  const callback = href + (href.includes('?') ? '&amp;' : '?') + 'call=1';
  const key = (link, cut, label, attrs='') =>
    `<a class="contact-key" href="${link}"${attrs}><span class="keycap"><span class="key-face">` +
    `<img class="bezel" src="assets/field/brass.webp" width="368" height="368" alt="" loading="lazy">` +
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
  <div class="invitation-copy"><div class="label">Get in touch</div><h2 id="invitation-title">${heading}</h2></div>
  <nav class="contact-console" aria-label="Contact and projects">
    <div class="key-bed">
      ${key(href, 'drawing', title)}
      ${key(callback, 'bell', 'Request a call', ' title="Alexander Graham Bell’s box telephone"')}
      ${key('mailto:info@terranode.ca?subject=Terranode%20project%20enquiry', 'seal', 'Email Terranode')}
      ${key('https://www.instagram.com/terranodecanada/', 'camera', 'Instagram', ' target="_blank" rel="noopener noreferrer"')}
      ${key('projects', 'storefront', 'Explore projects')}
    </div>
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
</section>`;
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
  if (page.includes('data-page="index"')) {
    page=page.replace(/<section id="(?:approach|selected|residential)"[\s\S]*?<\/section>/g,deferPhotos);
  }
  return simplifyLinks(page
    .replaceAll('href="controls.svg#','href="controls.svg?v=2#')
    .replace(/(href|src)="([\w-]+\.(?:css|js))\?v=\d+"/g,
      (tag, attr, file) => versions[file] ? `${attr}="${file}?v=${versions[file]}"` : tag)
    .replace('href="assets/type/display.woff" as="font" type="font/woff"', 'href="assets/type/display.woff2" as="font" type="font/woff2"')
    .replace(/<link rel="stylesheet" href="precision\.css[^>]*>|<script defer src="precision\.js[^>]*><\/script>/g,'')
    .replace('</head>', '<link rel="stylesheet" href="precision.css?v=6"><script defer src="precision.js?v=6"></script></head>')
    .replace(/<button type="button" class="sound-key".*?<\/button>/g, '')
    .replace('<div class="utilities">', `<div class="utilities">${sound}`)
    .replace(/<section class="invite" id="begin"[^>]*>[\s\S]*?<h2 id="invitation-title">(.*?)<\/h2>[\s\S]*?<a class="(?:solid|contact-key)" href="([^"]+)">([\s\S]*?)<\/a>[\s\S]*?<\/section>/g, invitation)
    .replace(/(aria-label="Zoom in">)\+/g, (_, tag) => tag + icon('plus'))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<[^>]+>|[↗↙↘↑↓←→↶↷×−‹›]/g,
      token => marks[token] ? icon(marks[token]) : token));
}
