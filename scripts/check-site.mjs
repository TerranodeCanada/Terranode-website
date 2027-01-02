import assert from 'node:assert/strict';
import { projectPath, projectFile, oldAddresses, nodeName, residentialIdentity } from '../site/project-paths.mjs';
import { publicEdition, listingCover, archiveCover, cover, homePhoto, photoList, escape } from '../site/render.mjs';
import { collectionOrder, storyPairs, tourName, menuPhoto as menuPortrait } from '../site/collection.mjs';
import { studies } from '../dist/counter-studies.js';
import { homeFeatures } from '../site/home.mjs';
import { planting, strips, finCount, lengths } from '../dist/brampton-plan.js';
import { spiceLayout } from '../dist/spice-views.js';
import { services as serviceList, overview } from '../site/services.mjs';
import { serviceShare } from '../site/service-pages.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const option = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name)+1] : undefined;
const dist = resolve(option('--dist') || resolve(root, 'dist'));
// Preserve the logo geometry. The inset square (shape-1) belongs to the button.
const letterPaths=asset=>readFileSync(resolve(dist,asset),'utf8').match(/<path id="shape-[02-9]"[^>]+\/>/g);
const signaturePaths=letterPaths('assets/terranode-die.svg');
assert.equal(signaturePaths?.length,9);
assert.deepEqual(signaturePaths,letterPaths('terranode-logo-horizontal.svg'),'wordmark outlines match the brand file');
assert.deepEqual(letterPaths('assets/terranode-incision.svg'),signaturePaths,'homepage carving follows the nine letter outlines');
const edition = option('--edition');
const catalogSeed = edition ? JSON.parse(readFileSync(edition,'utf8')).map(residentialIdentity) : publicEdition;
const isStudioEdition = Boolean(edition) || existsSync(resolve(root,'site/edition.json'));
// Some old bookmarks still reach a cached HTML file if a project simply disappears.
// Require the retired address to lead directly to the residential archive.
const retired = 'basement-construction-study.html';
const entryPages = readdirSync(dist).filter(f => f.endsWith('.html'));
if (!edition || entryPages.includes(retired)) {
  const redirect = readFileSync(resolve(dist,retired), 'utf8');
  assert.match(redirect, /<meta name="robots" content="noindex, follow">/);
  assert.match(redirect, /<meta http-equiv="refresh" content="0;url=projects\?filter=residential">/);
  assert.ok(redirect.includes('href="projects?filter=residential"'));
  assert.doesNotMatch(redirect, /<img|<script|<video|data-shot|catalog:project-gallery/i);
}
const aliases=oldAddresses(catalogSeed);
for (const [file,path] of aliases) {
  const old=readFileSync(resolve(dist,file),'utf8');
  assert.ok(old.includes('location.replace("'+path+'"+location.search+location.hash)'),file+' preserves bookmarks');
  assert.ok(old.includes('href="'+path+'"') && old.includes('content="0;url='+path+'"'),file+' no-script fallback');
  assert.ok(old.includes('content="noindex, follow"'));
  assert.ok(old.includes('<meta http-equiv="refresh" content="0;url='+path+'">') && !old.includes('<noscript>'),
    file+' immediate HTML redirect without rendering JavaScript');
  assert.ok(existsSync(resolve(dist,path+'.html')) && !aliases.has(path+'.html'),file+' direct destination');
}
const files = entryPages.filter(file=>file!==retired && !aliases.has(file));
const pages = Object.fromEntries(files.map(f => [f, readFileSync(resolve(dist, f), 'utf8')]));
for (const html of Object.values(pages)) assert.ok(!html.includes(retired),'No public links to the retired page');
const idsFor = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const manifestPath = resolve(root, '.openai/hosting.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const sources = JSON.parse(readFileSync(resolve(root, 'project-sources.json'), 'utf8'));
if (manifest) assert.equal(manifest.static.directory, 'dist');
const projectPages = catalogSeed.map(projectFile);
const prettyFiles=new Set(['projects.html',...projectPages]);
assert.equal(prettyFiles.size,1+catalogSeed.length,'Distinct project addresses');
// The About page opens each nested contact card at its extensionless address.
for (const name of ['team', 'dipesh', 'manjil']) prettyFiles.add('contacts/'+name+'.html');
const publicPath=file=>file==='index.html'?'':prettyFiles.has(file)?file.slice(0,-5):file;
assert.equal(files.length, 17+projectPages.length, 'Shared site pages and current construction projects');
for (const html of Object.values(pages)) assert.ok(!/chatgpt|openai|siwc/i.test(html), 'Pages have no ChatGPT runtime requirement');
const shareImage = 'terranode-a-square-of-sun-bb1f2f22.jpg';
const shareAlt = 'A stone entrance shaped like the Terranode T frames a terracotta square and sunlit sandstone stairs.';
assert.ok(createHash('sha256').update(readFileSync(resolve(dist, shareImage))).digest('hex').startsWith('bb1f2f2205144178'));
const portal='https://portal.terranode.ca';
const navOrder = ['index.html','projects','services.html','restaurant-construction.html','commercial-interiors.html','preconstruction.html','project-management.html','residential-renovations.html','field-notes.html','about.html',portal+'/login',portal+'/connect?call=1'];
const descriptions = new Set();
const titles = new Set();
const photos = new Set();
for (const [file, html] of Object.entries(pages)) {
  const optIn = '<style data-site-transition>';
  assert.equal(html.split(optIn).length,2,file+' has one page transition declaration');
  assert.ok(html.indexOf(optIn)<html.indexOf('<script'),file+' opts in before the first script');
  // Check captions, accessibility labels, and metadata independently of asset filenames.
  const copy=html.replace(/(?:https?:\/\/|assets\/)[^\s"'<)]+/g,'');
  assert.doesNotMatch(copy,/\b(?:renderings?|rendered|virtual staging|virtually staged|digitally (?:staged|altered|edited|enhanced)|retouched|photoshopped)\b/i,file+' describes the space in photo captions');
  const nav = html.match(/<nav id="main-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || '';
  assert.equal((nav.match(/class="project-nav"/g)||[]).length,1,file+' project navigation');
  assert.match(nav, /<a href="projects"[^>]*>Projects<\/a><button [^>]*aria-controls="project-menu"/,file+' direct link and disclosure');
  assert.match(nav, /id="project-menu" hidden/,file+' initially closed project menu');
  assert.match(html, /href="project-menu\.css\?v=\d+"/,file+' project menu stylesheet');
  assert.match(html, /<script defer src="project-menu\.js\?v=\d+"/,file+' project menu script');
  assert.match(nav, /class="svc-toggle"[^>]*aria-controls="svc-links"/,file+' service disclosure');
  assert.match(nav, /id="svc-links" hidden/,file+' initially closed services menu');
  const menuPhoto = nav.match(/<div class="svc-photo">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(menuPhoto, /src="assets\/people\/field-team-640\.webp"/, file+' Services team portrait');
  assert.doesNotMatch(menuPhoto, /Atithi|Scarborough|rooms\/tile-/, file+' no previous project caption in Services');
  assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),navOrder, file+' navigation');
  assert.ok(html.includes('data-mode="release"') && !/data-test|test-receipt|fail-test|method="dialog"|[?&]test=/i.test(html), file+' production only');
  const project = catalogSeed.find(item => projectFile(item) === file);
  const picture = project?.photos.find(item => item.state==='cleared' && item.id === project.seo.share)
    || project?.photos.find(item=>item.id===project.coverId);
  const service = [overview,...serviceList].find(entry=>file===entry.id+'.html');
  const card = service && serviceShare(service,catalogSeed);
  const share = card ? card.file : file === 'about.html' ? 'assets/rooms/founders-1280.webp'
    : picture ? (picture.variants.find(v => v.width >= 1280) ?? picture.variants.at(-1)).file : shareImage;
  assert.ok(existsSync(resolve(dist, share)), file + ' share image exists');
  assert.ok(html.includes('property="og:image" content="https://terranode.ca/'+share+'"'), file + ' Open Graph photograph');
  assert.ok(html.includes('name="twitter:image" content="https://terranode.ca/'+share+'"'), file + ' social card photograph');
  if (card) {
    for (const key of ['og:image:alt','twitter:image:alt']) assert.ok(html.includes(key+'" content="'+escape(card.alt)+'"'),file+' image description');
    assert.ok(html.includes('property="og:image:secure_url" content="https://terranode.ca/'+share+'"'));
    assert.ok(html.includes('property="og:image:width" content="'+card.width+'"') && html.includes('property="og:image:height" content="'+card.height+'"'));
  } else if (share === shareImage) {
    assert.ok(html.includes(`property="og:image:secure_url" content="https://terranode.ca/${share}"`), file + ' secure share image');
    assert.ok(html.includes(`property="og:image:alt" content="${shareAlt}"`), file + ' Open Graph image description');
    assert.ok(html.includes(`name="twitter:image:alt" content="${shareAlt}"`), file + ' social card image description');
  }
  const mast = html.match(/<header class="mast">[\s\S]*?<\/header>/)?.[0] || '';
  assert.match(mast, /<a class="home-link" href="index.html"[^>]*>.*?<\/a><button class="node-switch"/s, file+' independent home and theme targets');
  assert.equal((mast.match(/role="switch" aria-checked=/g)||[]).length,2,file+' both light switches');
  assert.ok(mast.includes('class="wall-switch"') && html.includes('class="system"'));
  assert.match(mast, /<svg class="tn-sign"[^>]+aria-hidden="true"/,file+' inline wordmark');
  const master=readFileSync(resolve(dist,'terranode-logo-horizontal.svg'),'utf8');
  const fixed=mast.match(/<g class="tn-initial"[^>]*>(.*?)<\/g>/)?.[1];
  assert.deepEqual([...fixed.matchAll(/ d="([^"]+)"/g)].map(m=>m[1]),
    [...master.matchAll(/id="shape-[01]"[^>]* d="([^"]+)"/g)].map(m=>m[1]),file+' T with its original inset');
  assert.match(fixed,/class="tn-inset" fill="#B66A4E"/);
  assert.equal((mast.match(/<clipPath id="tn-name">(.*?)<\/clipPath>/)?.[1].match(/<path /g)||[]).length,8,file+' only ERRANODE animates');
  assert.match(mast, /<span class="tn-line">Bespoke Construction<\/span>/,file+' live signature');
  assert.doesNotMatch(mast, /class="logo-(horizontal|reverse)"/);
  titles.add(html.match(/<title>([^<]+)<\/title>/)?.[1]);
  assert.equal((html.match(/src="measurement\.js/g)||[]).length,file==='team.html'?0:1);
  descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)?.[1]);
  for(const [,img] of html.matchAll(/data-shot="([\w-]+)"/g))photos.add(img);
  const canonical = `https://terranode.ca/${publicPath(file)}`;
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, `${file}: one canonical URL`);
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), `${file}: canonical URL`);
  assert.equal((html.match(/<meta name="description"/g) || []).length, 1, `${file}: one search description`);
  assert.equal((html.match(/<title>/g) || []).length, 1, `${file}: one page title`);
  if (file === 'change-request.html' || file === 'team.html') assert.ok(html.includes('<meta name="robots" content="noindex, follow">'), `${file}: private or client-only gateway excluded from search`);
  else assert.ok(!/<meta name="robots" content="[^"]*noindex/.test(html), `${file}: public page indexable`);
  if (file === 'index.html' || file === 'start.html' || projectPages.includes(file)) {
    assert.ok(html.includes('mailto:info@terranode.ca?subject=Terranode%20project%20enquiry'), `${file}: company email route`);
  }
  assert.ok(html.includes('href="contacts/team.vcf"') && html.includes('>Team Terranode</a>'), file + ': company card');
  assert.ok(html.includes('<a class="footer-phone" href="tel:+16478476633">647 847 6633(NODE)</a>'), `${file}: direct dial in footer`);
  if (html.includes('"email":"info@terranode.ca"')) assert.ok(html.includes('"telephone":"+16478476633"'), `${file}: organization phone`);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${file}: exactly one page heading`);
  assert.equal((html.match(/class="sound-key" hidden [^>]*aria-pressed="false"/g) || []).length, 1, `${file}: one opt-in sound key`);
  assert.doesNotMatch(html, /[↗↙↘↑↓←→↶↷‹›]/, `${file}: use the shared SVG controls`);
  if (!['about.html','start.html','team.html','trade-partner.html','change-request.html'].includes(file)) {
    const routes = Array.from(html.matchAll(/class="contact-key" href="([^"]+)"/g), m=>m[1]);
    assert.equal(routes.length, 3, `${file}: three contact choices`);
    const controls = [...html.matchAll(/<a class="contact-key" [^>]*>([\s\S]*?)<\/a>/g)].map(m=>m[1]);
    assert.deepEqual(controls.map(k=>/class="impression ([a-z]+)"/.exec(k)?.[1]),
      ['bell','seal','camera'], `${file}: contact artwork follows the three destinations`);
    for(const key of controls) {
      assert.match(key, /class="key-label">[^<]+<\/span>/, `${file}: text remains available without artwork`);
    }
    assert.match(html, /<div class="shoreline" aria-hidden="true">/, file+' decorative landscape');
    assert.match(html, /<img src="assets\/lake-sky\.svg" loading="lazy"[^>]*alt=""/, file+' defer day and night sky');
    assert.equal((html.match(/<button hidden [^>]*class="shore-switch rail-switch"[^>]*aria-pressed="true"/g) || []).length, 1, file+' one optional motion switch');
    const artwork=[...html.matchAll(/<img [^>]*src="assets\/field\/[^>]*>/g)];
    assert.equal(artwork.length,6,`${file}: three key faces, lake, beaver and banks`);
    assert.equal((html.match(/class="stamp" [^>]*role="switch" aria-checked="false" aria-label="Night mode"/g)||[]).length,1,`${file}: one terracotta switch per invitation`);
    assert.doesNotMatch(html, /assets\/field\/truss|class="incision"/, `${file}: solid wordmark`);
    assert.match(html, /class="beaver" /);
    for(const [tag] of artwork) assert(tag.includes('alt=""') && tag.includes('loading="lazy"'),`${file}: defer decorative artwork`);
    assert.equal((html.match(/<button hidden [^>]*class="sound-key rail-switch"[^>]*aria-pressed="false"/g) || []).length, 1, `${file}: opt-in sound on the console`);
    const [call,email,social] = routes;
    const destination=new URL(call.replaceAll('&amp;','&'),'https://terranode.ca/');
    assert.equal(destination.origin,portal);
    assert.equal(destination.pathname,'/connect');
    assert.deepEqual(destination.searchParams.getAll('call'),['1']);
    assert.match(email,/^mailto:info@terranode\.ca/);
    assert.equal(social,'https://www.instagram.com/terranodecanada/');
    assert.match(html, /<\/div>\s*<a class="contact-explore" href="projects">Explore projects<\/a>/);
  }
  assert.doesNotMatch(html, /tn-icon i-(?:out|enter|up|down|return)"/, `${file}: decorative arrows removed`);
  const ids = idsFor(html);
  assert.equal(ids.length, new Set(ids).size, `${file}: unique IDs`);
  for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (url === '#') continue;
    if (url.startsWith('tel:')) {
      assert.equal(url,'tel:+16478476633',`${file}: company phone`);
      continue;
    }
    if (url.startsWith('mailto:')) {
      if (file==='about.html' && ['mailto:dp@terranode.ca','mailto:ms@terranode.ca'].includes(url)) continue;
      assert.equal(url, 'mailto:info@terranode.ca?subject=Terranode%20project%20enquiry', `${file}: correct enquiry email`);
      continue;
    }
    if (url.startsWith('https://')) {
      if (url === canonical) continue;
      if (file === 'about.html' && url === 'https://wa.me/16478476633') continue;
      if (url.startsWith(portal+'/')) continue;
      if (file === 'team.html' && createHash('sha256').update(url).digest('hex') === '903cf9714cd73c8f256614af2bdb7f69edf4fa3702907295855be8aa9399e4cd') continue;
      if (url === 'https://www.instagram.com/terranodecanada/') continue;
      assert.ok(url.startsWith('https://docs.google.com/forms/d/e/'), `${file}: unexpected external URL ${url}`);
      continue;
    }
    const parsed = new URL(url, 'https://terranode.ca/' + file);
    const path = decodeURIComponent(parsed.pathname.slice(1));
    const asset = prettyFiles.has(path+'.html') ? path+'.html' : path;
    assert.ok(!aliases.has(asset),file+' linked to legacy route '+url);
    if(prettyFiles.has(asset) && !url.startsWith('#'))assert.equal(path,publicPath(asset),file+' links directly to '+asset);
    const fragment = parsed.hash.slice(1);
    if (asset) assert.ok(existsSync(resolve(dist, asset)), `${file}: missing asset ${url}`);
    if (fragment) assert.ok(idsFor(asset.endsWith('.svg') ? readFileSync(resolve(dist,asset),'utf8') : pages[asset || file]).includes(fragment), `${file}: missing anchor ${url}`);
  }
  for (const [, set] of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const variant of set.split(',')) assert.ok(existsSync(resolve(dist,variant.trim().split(' ')[0])), `Missing responsive image: ${variant}`);
  }
  for (const [, tag] of html.matchAll(/(<img\s[^>]+>)/g)) {
    assert.ok(/alt="[^"]*"/.test(tag), `${file}: image alt`);
    assert.ok(/width="\d+"/.test(tag) && /height="\d+"/.test(tag), `${file}: image dimensions`);
  }
  assert.ok(html.includes('href="favicon-inverse.svg?v=20261221-strata"'), `${file}: small-screen brand icon`);
  assert.ok(!html.includes('<iframe'), `${file}: no embedded form`);
  assert.ok(!html.includes('data-reveal'), `${file}: no scroll reveal`);
  assert.ok(!/spreadsheets\/d\/|drive\.google\.com|forms\/d\/(?!e\/)/.test(html), `${file}: no internal editor links`);
  assert.ok(!/Splice|Splyce|Nodera|Hypha|Neuron|Ontario-only|Ushaben|Amar Soni|Hans Sathavara|Sonia Soni|Minna Beliveau|Jack reacher|400\+|12\+/.test(html), `${file}: no obsolete or unverified claims`);
  assert.ok(!/life[\s-]*build/i.test(html), `${file}: public pages use Terranode branding only`);
}
for(const values of [titles,descriptions]){
  assert.equal(values.size,files.length);
  assert.ok(!values.has(undefined));
}
for(const project of catalogSeed) {
  for(const photo of project.photos.filter(p=>p.state==='cleared')) assert.ok(photos.has(photo.id),project.slug+' photograph '+photo.id);
}
const teamPhotos = {
  'about.html': ['dipesh','manjil','conversation'], 'index.html': ['together'],
  'services.html': [], 'preconstruction.html': ['level'],
  'change-request.html': ['two-helmets'], 'trade-partner.html': ['tools'],
  'team.html': ['welcome'], 'start.html': ['enquiry']
};
const gateway = pages['team.html'].match(/<main [^>]*>([\s\S]*?)<\/main>/)[1];
assert.equal((gateway.match(/href="https:\/\/script\.google\.com\//g) || []).length, 1, 'One workspace sign-in link');
const workspaceUrl = gateway.match(/href="(https:\/\/script\.google\.com\/a\/macros\/terranode\.ca\/s\/[\w-]+\/exec)"/)?.[1];
assert.ok(workspaceUrl, 'Team login uses the Terranode web app deployment');
const webClip = readFileSync(resolve(dist, 'terranode-workspace-lichen.mobileconfig'), 'utf8');
assert.equal(webClip.match(/<key>URL<\/key>\s*<string>([^<]+)<\/string>/)?.[1], workspaceUrl, 'iPhone shortcut and Team login use the same Workspace deployment');
assert.match(gateway, /<a class="solid" href="https:\/\/script\.google\.com\/[^"]+" target="_blank" rel="noopener noreferrer">Sign in with Terranode Google/, 'Google sign-in opens in a separate browser view');
assert.match(gateway, /Authorized accounts only/, 'Team access is clearly labeled');
assert.ok(gateway.includes('href="'+portal+'/connect?call=1">Request a call</a>'), 'Separate route for clients');
assert.doesNotMatch(gateway, /<form\b/, 'The team gateway never asks for credentials');
for (const [file, expected] of Object.entries(teamPhotos)) {
  const shots = [...pages[file].matchAll(/<img [^>]*data-shot="([\w-]+)"[^>]*src="assets\/(people|rooms)\/([\w-]+)-\d+\.webp"/g)];
  const team = shots.filter(m => m[2] === 'people' || m[3] === 'founders');
  assert.deepEqual(team.map(m => m[1]), expected, file + ' team placements');
  const assets = expected.map(name => ['conversation', 'enquiry'].includes(name) ? 'rooms/founders' : 'people/' + name);
  assert.deepEqual(team.map(m => m[2] + '/' + m[3]), assets, file + ' team assets');
}
for (const [file, html] of Object.entries(pages)) {
  assert.doesNotMatch(html, /assets\/rooms\/(talk|sticker|drawings)-|assets\/people\/(conversation|enquiry)-|photos\.google\.com/, 'No superseded team shots or private album links');
  if (file === 'about.html' || file === 'start.html') {
    for (const width of [540, 860, 1280, 1680, 1800]) {
      assert.ok(html.includes('assets/rooms/founders-' + width + '.webp ' + width + 'w'), file + ' uses the founders with the floor plan at ' + width);
    }
  } else assert.ok(!html.includes('assets/rooms/founders-'), file + ' unexpected portrait');
}
const sitemap = readFileSync(resolve(dist, 'sitemap.xml'), 'utf8');
const indexedPages = files.filter(file => !['change-request.html', 'team.html'].includes(file));
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.deepEqual(sitemapUrls.sort(), indexedPages.map(file => `https://terranode.ca/${publicPath(file)}`).sort(), 'Sitemap lists exactly the public indexable pages');
const robots = readFileSync(resolve(dist, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Sitemap: https://terranode.ca/sitemap.xml'), 'Robots file points to sitemap');
assert.ok(!robots.includes('Disallow: /team.html'), 'Crawler can read the team gateway noindex directive');
assert.ok(!robots.includes('Disallow: /change-request.html'));
const structuredData = JSON.parse(pages['index.html'].match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || 'null');
assert.ok(structuredData?.['@graph']?.some(item => item['@type'] === 'Organization' && item.name === 'Terranode Inc.'), 'Verified organization data');
const formTargets = {
  "start.html": {
    "action": "https://docs.google.com/forms/d/e/1FAIpQLSeyYeLKerKvjm5Hqb99-ON7xEn9RzwuIWFgeDnViCyDsyOydw/formResponse",
    "fields": [
      "entry.1142741303",
      "entry.1192965690",
      "entry.1278472679",
      "entry.1343677549",
      "entry.1404432297",
      "entry.1714427625",
      "entry.193027526",
      "entry.295311071",
      "entry.409306845",
      "entry.442279960",
      "entry.677959212",
      "entry.974166007"
    ]
  },
  "trade-partner.html": {
    "action": "https://docs.google.com/forms/d/e/1FAIpQLSe7SiCo9-uqHaij6G5Z-I-xRkAFua8lUJ-G97BXRBsMcP1Hlg/formResponse",
    "fields": [
      "entry.1078667874",
      "entry.1179619659",
      "entry.1570297288",
      "entry.1573465596",
      "entry.1606889889",
      "entry.1685253772",
      "entry.1850467636",
      "entry.1894043225",
      "entry.383010851",
      "entry.685585563",
      "entry.985885968"
    ]
  },
  "change-request.html": {
    "action": "https://docs.google.com/forms/d/e/1FAIpQLSd2RXvqyAq5FttSxMOD6pyG5i4v59_E7NBLIXTa0yBZfxvh9g/formResponse",
    "fields": [
      "entry.1644672299",
      "entry.1836085938",
      "entry.298979714",
      "entry.439245511",
      "entry.896002849"
    ]
  }
};
for (const [file, target] of Object.entries(formTargets)) {
  const html = pages[file];
  assert.equal(html.match(/<form[^>]*action="([^"]+)"/)?.[1], target.action, file+' Google Forms action');
  assert.ok(html.includes('href="'+target.action.replace('/formResponse','/viewform')+'"'),file+' Google Forms fallback');
  assert.deepEqual([...html.matchAll(/name="(entry\.\d+)"/g)].map(m=>m[1]).sort(),target.fields,file+' field IDs');
  assert.match(html, /<button class="action" type="submit">Send /);
  assert.ok(/<form[^>]+action="https:\/\/docs\.google\.com\/forms\/d\/e\/[^"]+\/formResponse"[^>]+method="post"/.test(html), `${file}: published form destination`);
  assert.ok(html.includes('target="_blank"') && html.includes('rel="noopener"'), `${file}: confirmation opens safely`);
  for (const key of ['name','email','tel','organization']) {
    assert.ok(html.includes(`autocomplete="${key}"`), `${file}: autocomplete ${key}`);
  }
  assert.ok(html.includes('type="submit"') && html.includes('required'), `${file}: usable form`);
}
for (const file of ['index.html', ...projectPages]) {
  for (const route of [portal+'/connect?call=1',portal+'/connect?type=change',portal+'/connect?type=vendor']) {
    assert.ok(pages[file].includes('href="'+route+'"'), `${file}: route to ${route}`);
  }
}
assert.ok(!pages['index.html'].includes('assets/welcome-'), 'Homepage uses real photography');
const homepage = pages['index.html'];
// A view switch may use the same cover in the hidden reel and the visible gallery.
// Alai has one record per viewer image and uses an art-directed portrait
// on narrow displays. Atithi keeps one entry per photograph and
// revisits selected images in the hero, construction sequence and room studies.
for (const [file,html] of Object.entries(pages)) {
  if (file==='projects.html') continue;
  const shots=Array.from(html.matchAll(/data-shot="([^"]+)"/g),m=>m[1]);
  if (file==='alai-node-i.html') {
    const project=catalogSeed.find(p=>p.slug==='markham-home-renovation');
    assert.deepEqual(shots,photoList(project).map(p=>p.id),'The gallery defines the Alai photo order');
    const previews=[...html.matchAll(/data-scene="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(previews[0],archiveCover(project).id);
    assert.ok(previews.every(id=>shots.includes(id)), 'Every Alai preview is available in the gallery');
    assert.ok(html.includes('media="(max-aspect-ratio: 4/5)" srcset="assets/stories/alai-approach-'));
    assert.equal((html.match(/imagesrcset=/g)||[]).length,2, 'Exactly two art-directed image preloads');
  }
  if (file === 'atithi.html' && html.includes('class="at-story"')) {
    const gallery = html.slice(html.indexOf('class="at-photo-grid"'), html.indexOf('<!-- /catalog:project-gallery -->'));
    const galleryShots = [...gallery.matchAll(/data-shot="([^"]+)"/g)].map(match => match[1]);
    assert.equal(galleryShots.length, new Set(galleryShots).size, 'Atithi gallery entries are unique');
    assert.deepEqual([...new Set(shots)].sort(), galleryShots.sort(), 'Atithi preview views come from the project gallery');
  } else assert.equal(shots.length,new Set(shots).size,file+' repeats a photograph');
}
const frontPage=homeFeatures(catalogSeed);
const spreadKeys=[...homepage.matchAll(/data-home-story="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(spreadKeys,frontPage.map(p=>p.slug),'Each opening has one corresponding story');
assert.equal(new Set(spreadKeys).size,spreadKeys.length);
if(!edition)assert.deepEqual(spreadKeys,['mr-puffs-london','jimmy-johns','pita-pit-uxbridge','royal-rouge','markham-home-renovation','residential-addition-and-basement']);
const services = pages['services.html'];
const about = pages['about.html'];
const work = pages['projects.html'];
const opening = homepage.match(/<section class="hero"[\s\S]*?<\/section>/)?.[0] || '';
const illustrated = catalogSeed.filter(cover);
if(illustrated.length) {
  assert.ok(homepage.includes('class="home overlay"') && opening.includes('id="hero-title"'));
  const features = frontPage.map(homePhoto);
  if(!features.length) features.push(cover(illustrated[0]));
  assert.deepEqual(Array.from(opening.matchAll(/data-shot="([^"]+)"/g),m=>m[1]), features.map(p=>p.id));
  for(const photo of features) for(const v of photo.variants) assert.ok(opening.includes(v.file+' '+v.width+'w'), 'Responsive hero asset');
  assert.equal((opening.match(/data-slide=/g)||[]).length,2);
  const firstSource = opening.match(/<source type="image\/avif" srcset="([^"]+)" sizes="([^"]+)"/);
  if (firstSource) {
    assert.ok(homepage.includes(`imagesrcset="${firstSource[1]}" imagesizes="${firstSource[2]}"`), 'Identical hero preload and picture candidates');
    for (const variant of firstSource[1].split(', ')) {
      const path = variant.split(' ')[0];
      assert.ok(existsSync(resolve(dist,path)), `Missing hero variant ${path}`);
    }
  }
  const models = Object.entries(studies);
  for (const [key,study] of models) {
    assert.ok(existsSync(resolve(dist,study.poster)),key+' model fallback');
    if (features.some(photo=>photo.id===study.shot)) {
      assert.ok(opening.includes('data-shot="'+study.shot+'" data-counter="'+key+'"'),key+' model and hero photo');
    }
  }
  if(frontPage.some(p=>p.category!=='residential'))assert.ok(homepage.includes('Commercial <em>projects.'));
  if(frontPage.some(p=>p.category==='residential'))assert.ok(homepage.includes('Residential <em>projects.'));
  assert.ok(homepage.includes('class="ask" href="'+portal+'/connect?call=1"')||homepage.includes('href="'+portal+'/connect?call=1" class="ask"'));
  assert.equal((opening.match(/data-home-step=/g)||[]).length,features.length);
  for(const p of frontPage)assert.ok(homepage.includes('href="index.html?counter='+p.slug+'#detail"'));
  assert.ok(pages['start.html'].includes('id="call-time"'));
} else {
  assert.ok(homepage.includes('Design and construction in Ontario'));
  assert.equal(opening,'');
}
assert.ok(homepage.includes('href="projects"'));
const filmTag = services.match(/<video\s[^>]+>/)?.[0] ?? '';
assert.ok(filmTag.includes('preload="none"') && filmTag.includes('controls') && filmTag.includes('playsinline'), 'Deliberate movie playback');
assert.ok(!filmTag.includes('autoplay'));
assert.ok(services.includes('stairs-in-the-making.vtt') && services.includes('Silent'));
if(homepage.includes('data-pair=')) {
  for(const [i,view] of ['room-wide','room-detail'].entries()) {
    assert.ok(homepage.includes('id="'+view+'"') && homepage.includes('data-pair="'+i+'"'));
  }
  assert.ok(homepage.includes('light-panel.js?') && homepage.includes('class="light-study"'));
  assert.ok(homepage.includes('aria-pressed="true"') && homepage.includes('aria-pressed="false"'));
}
const closing = homepage.slice(homepage.indexOf('id="begin"'));
assert.ok(closing.includes('href="'+portal+'/connect?call=1"') && closing.includes('mailto:info@terranode.ca?subject=Terranode%20project%20enquiry'));
assert.ok(about.includes('id="dipesh-name">Dipesh Patel</h3>') && about.includes('id="manjil-name">Manjil Sathavara</h3>'));
assert.ok(about.includes('Director of Operations and Project Coordination</p>'));
assert.ok(about.includes('Director of Business Development &amp; Strategy</p>'));
assert.equal((services.match(/class="service-line"/g)||[]).length,5);
assert.ok(about.includes('<em class="amp">&amp;</em>'), 'Signature ampersand');
assert.equal((about.match(/<details class="founder /g)||[]).length,2);
assert.equal((about.match(/<details name="kind"/g)||[]).length,3);
const menuServices = JSON.parse(readFileSync(resolve(dist,'service-menu.json'),'utf8'));
assert.deepEqual(menuServices.map(item=>item.slug),serviceList.map(item=>item.id));
for (const [i,service] of serviceList.entries()) {
  const entry=menuServices[i];
  const [slug,id]=service.menu?.photo || [service.hero];
  const owner=catalogSeed.find(project=>project.slug===slug);
  const photo=owner?.photos.find(p=>p.id===(id||owner.coverId) && p.state==='cleared' && p.variants?.length);
  assert.ok(entry.terms.includes(service.terms),service.id+' trade terms');
  assert.ok(entry.detail,service.id+' menu details');
  for(const variant of ['preview','large','tile','thumb']) {
    if(!photo) assert.equal(entry[variant],undefined,service.id+' unpublished photo');
    else {
      assert.ok(photo.variants.some(v=>v.file===entry[variant]),service.id+' approved menu photo');
      assert.ok(existsSync(resolve(dist,entry[variant])),service.id+' published '+variant);
    }
  }
}
const serviceIndex = JSON.parse(readFileSync(resolve(dist,'portfolio-index.json'),'utf8'));
// HTML, immersive controls, accessibility metadata and previous/next navigation
// all follow the same publisher-defined order within each sector.
const ranked=collectionOrder(catalogSeed);
const commercial = ranked.filter(p=>p.category!=='residential');
const homes = ranked.filter(p=>p.category==='residential');
assert.equal(nodeName('Alai',2),'Alai Node II');
assert.equal(nodeName('Alai',4),'Alai Node IV');
if(!edition)for(const p of homes){
  assert.match(p.title,/ Node( [IVX]+)?$/);
  assert.equal(p.title,p.reference);
  assert.equal(projectPath(p.slug),p.title.toLowerCase().replaceAll(' ','-'));
  assert.ok(p.seo.title.startsWith(p.title+' | '));
}
const order = commercial.concat(homes).map(p=>p.slug);
const keys = (html,pattern) => Array.from(html.matchAll(pattern),m=>m[1]);
const sequence=keys(work,/data-cover="([^"]+)"/g);
const tour=storyPairs(ranked);
assert.deepEqual(sequence,tour.map(({slug})=>slug));
// Each illustration needs a specific photograph, a tracing in its own image
// coordinates and a registered model. A cover may instead invite a trip inside.
const drawings=new Set(keys(readFileSync(resolve(dist,'node-sketch.js'),'utf8'),/\bcase\s*['"]([\w-]+)['"]\s*:/g));
const validPoint=p=>p.length===2 && p.every(n=>Number.isFinite(n) && n>=0 && n<=100);
for(const {slug,model,shots,image,site,detail,subject,pin,focus,aim,trace} of tour){
  assert.deepEqual([image.id,site.id,detail.id],shots,slug+' photo sequence');
  assert.equal(new Set(shots).size,3,slug+' distinct photographs');
  assert.ok(subject && drawings.has(model),slug+' drawing');
  assert.ok(validPoint(aim) && (pin===null || validPoint(pin)),slug+' illustration and cover anchors');
  assert.ok(validPoint(focus.slice(0,2)) && validPoint(focus.slice(2)),slug+' desktop and phone crops');
  assert.match(trace,/^M[\d .]+[A-Z]/,slug+' photo tracing');
}
if(!edition)assert.deepEqual(sequence,order);
assert.deepEqual(serviceIndex.map(p=>p.slug), order);
assert.deepEqual(serviceIndex.map(p=>p.path),order.map(projectPath));
// A published project describes the same public location and services as its archive record.
for (const {path,location,services} of serviceIndex) {
  const html=pages[path+'.html'];
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const page=graph.find(n=>n['@id']?.endsWith('#page'));
  if (location) assert.equal(page.spatialCoverage.name,location,path+' location');
  assert.deepEqual((page.about||[]).map(entry=>entry['@id']),
    services.map(id=>'https://terranode.ca/'+id+'.html#service'),path+' related services');
  if (!edition && ['honey-locust-node','turnstone-node'].includes(path))
    assert.ok(/Pickering/i.test(page.name) && /basement renovation/i.test(page.name),path+' descriptive title');
}
for(const project of catalogSeed) {
  const shot = listingCover(project);
  const entry = serviceIndex.find(item=>item.slug===project.slug);
  assert.equal(entry.name,tourName(project));
  assert.equal(entry.location,project.archiveLocation || project.location);
  const tourPhoto = tour.find(item=>item.slug===project.slug)?.image;
  const menuPhoto = menuPortrait(project) || tourPhoto || shot;
  if (!edition && tourPhoto) assert.notEqual(menuPhoto.id,tourPhoto.id,project.slug+' has an independent menu portrait');
  if (menuPhoto) for(const variant of ['preview','large','tile','thumb']) {
    assert.ok(menuPhoto.variants.some(v=>v.file===entry[variant]),project.slug+' menu '+variant);
    assert.ok(existsSync(resolve(dist,entry[variant])),project.slug+' published '+variant);
  }
  const pieces = work.split('data-key="'+project.slug+'"').slice(1).map(part=>part.split('</article>')[0]);
  assert.equal(pieces.length,2,project.slug+' plate and card');
  for(const item of pieces){
    assert.ok(item.includes('href="'+projectPath(project.slug)+'"'),project.slug+' shareable link');
    if (shot) assert.ok(item.includes('data-shot="'+shot.id+'"'),project.slug+' archive photo');
  }
  if (project.archiveTitle) {
    const title = escape(project.archiveTitle);
    assert.ok(pieces[0].includes('<h2>'+title+'</h2>'),project.slug+' immersive album title');
    assert.ok(pieces[1].includes('<h3>'+title+'</h3>'),project.slug+' gallery and index album title');
    assert.equal(entry.reference,project.archiveTitle);
  }
  if(shot)assert.ok(shot.variants.some(v=>v.file===entry.cover));
}
if (pages['boston-pizza.html']) {
  assert.match(pages['boston-pizza.html'],/<h1 id="project-title">Boston Pizza<\/h1>/);
  assert.doesNotMatch(work+pages['boston-pizza.html'],/Warden Avenue/);
}
assert.deepEqual(keys(work,/<article class="plate[^"]*" data-key="([^"]+)"/g), order);
assert.deepEqual(keys(work,/<article class="card" data-key="([^"]+)"/g), order);
assert.deepEqual(keys(pages['start.html'],/<option [^>]*data-id="([^"]+)"/g), order);
const workGraph=JSON.parse(work.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const list=workGraph['@graph'].find(n=>n.mainEntity?.['@type']==='ItemList')?.mainEntity;
assert.deepEqual(list.itemListElement.map(p=>p.url),order.map(key=>'https://terranode.ca/'+projectPath(key)));
const selectedKeys=spreadKeys;
assert.deepEqual(selectedKeys, selectedKeys.filter(key=>commercial.some(p=>p.slug===key)).concat(selectedKeys.filter(key=>homes.some(p=>p.slug===key))));
if(commercial.length&&homes.length){
  assert.ok(work.indexOf('data-sector="commercial"')<work.indexOf('data-sector="residential"'));
}
const serviceCards = new Set();
for (const service of [overview,...serviceList]) {
  const file = service.id+'.html';
  const page = pages[file];
  const data = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const node = data['@graph'].find(n=>n['@id']?.endsWith('#page'));
  const card = serviceShare(service,catalogSeed);
  assert.equal(node.name,service.title,file+' search title');
  assert.equal(node.description,service.description,file+' page summary');
  assert.ok(page.includes('property="og:title" content="'+escape(service.social)+'"'),file+' sharing headline');
  if (card.file.startsWith('assets/services/')) {
    assert.ok(!serviceCards.has(card.file),file+' distinct service photo');
    serviceCards.add(card.file);
    const hash = createHash('sha256').update(readFileSync(resolve(dist,card.file))).digest('hex').slice(0,8);
    assert.ok(card.file.endsWith('-'+hash+'.jpg'),file+' versioned share image');
  }
  if (service===overview) {
    assert.equal(node.mainEntity['@type'],'ItemList');
    assert.deepEqual(node.mainEntity.itemListElement.map(item=>item.url),serviceList.map(s=>'https://terranode.ca/'+s.id+'.html'));
    assert.ok(services.includes('class="sv-toc"'), 'Service index is present without JS');
    continue;
  }
  assert.ok(services.includes('data-preview="'+service.id+'" href="'+file+'"'),file+' directory link');
  assert.equal(node.mainEntity['@type'],'Service',file+' service schema');
  assert.equal(node.mainEntity['@id'],node.url+'#service',file+' permanent service reference');
  assert.equal(node.mainEntity.areaServed.name,'Ontario, Canada');
  assert.equal(node.mainEntity.image,node.primaryImageOfPage.contentUrl);
  const offers=node.mainEntity.hasOfferCatalog.itemListElement.map(o=>o.itemOffered);
  assert.deepEqual(offers.map(o=>o.name),service.scope.map(([name])=>name));
  for (const [i,topic] of service.topics.entries()) {
    assert.equal(offers[i].url,node.url+'#'+topic);
    assert.ok(page.includes('id="'+topic+'"') && services.includes('href="'+file+'#'+topic+'"'));
  }
  for(const ref of node.mentions||[]){
    const path = new URL(ref.url).pathname.slice(1);
    assert.ok(serviceIndex.some(entry=>entry.path===path && entry.services.includes(service.id)),file+' related project');
    assert.ok(page.includes('href="'+path+'"'));
  }
  assert.equal((page.match(/<details><summary>/g)||[]).length,service.questions.length,file+' planning questions');
  const count = serviceIndex.filter(item=>item.services.includes(service.id)).length;
  if (count) assert.ok(page.includes('service='+service.id+'#work">Browse '+count+' related'),file+' archive count');
}
const aboutServices = [...about.matchAll(/href="https:\/\/portal\.terranode\.ca\/connect\?call=1&amp;service=([a-z-]+)"/g)].map(m => m[1]);
assert.deepEqual(aboutServices.sort(), ['commercial-interiors','preconstruction','project-management','residential-renovations','restaurant-construction']);
for (const service of aboutServices) assert.ok(pages[service + '.html'].includes('service='+service));
for(const group of new Set(catalogSeed.map(p=>p.category))) {
  assert.equal((work.match(new RegExp('data-group="'+group+'"','g'))||[]).length,catalogSeed.filter(p=>p.category===group).length);
  assert.ok(work.includes('data-filter="'+group+'"'));
}
for (const v of ['list','gallery','immersive']) assert.ok(work.includes('data-view="'+v+'"'));
assert.ok(work.includes('data-filter="all"'));
for (const page of projectPages) {
  const site=pages[page];
  const record=catalogSeed.find(p=>projectFile(p)===page);
  assert.ok(work.includes('href="'+publicPath(page)+'"') && site.includes('<p class="label">Project scope</p>'));
  for (const [,text] of site.matchAll(/<span data-caption>(.*?)<\/span>/g)) {
    assert.equal(text, escape(record.location?.trim() || ''), page + ' location label');
  }
  assert.ok(site.includes('href="'+portal+'/connect?call=1&amp;project='+page.slice(0,-5)+'"'));
  assert.ok(site.includes('<dialog'));
  assert.equal((site.match(/ data-large /g)||[]).length,photoList(record).length);

  if (record.storyLayout === 'houseWalk') {
    const key=site.match(/<article class="nw" data-walk="([mt])"/)?.[1];
    assert.equal(key,record.slug==='oshawa-residential-study'?'m':'t');
    const walk=site.slice(site.indexOf('<article class="nw"'),site.indexOf('</article>',site.indexOf('<article class="nw"')));
    assert.deepEqual([...walk.matchAll(/data-shot="([^"]+)"/g)].map(m=>m[1]),photoList(record).map(p=>p.id));
    assert.equal((walk.match(/class="nw-phase"/g)||[]).length,4);
    assert.equal((walk.match(/data-layer="/g)||[]).length,3);
    for(const name of ['house-walk.js','node-study.js','house-walk.css'])assert.ok(existsSync(resolve(dist,name)));
    for(let i=0;i<=12;i++)assert.ok(existsSync(resolve(dist,'assets/stories/study-'+key+'-'+i+'.webp')),page+' backup frame '+i);
    if(key==='m')assert.ok(walk.includes('Furnishing study'));
    else assert.match(walk,/data-view="plaster"[\s\S]*?data-view="suite"/);
  }

  if (record.storyLayout === 'brampton') {
    assert.equal(record.slug,'jay-bhavani-brampton');
    assert.equal(cover(record).id,'br-dining');
    assert.equal(archiveCover(record).id,'br-dining');
    const shots = photoList(record).map(p=>p.id);
    assert.deepEqual([...site.matchAll(/<figure id="photo-([^"]+)"/g)].map(m=>m[1]), shots);
    const cameras = [...site.matchAll(/data-camera="([^"]+)" data-ref="([^"]+)"/g)];
    assert.deepEqual(cameras.map(m=>m[1]),['room','counter','seat','layers','grid']);
    for(const [,name,id] of cameras) {
      assert.ok(shots.includes('br-'+id), 'Brampton view has a site photo');
      assert.ok(existsSync(resolve(dist,'assets/stories/br-'+name+'.webp')), 'Brampton static view '+name);
    }
    assert.deepEqual(shots.slice(2,5), ['br-off','br-strip','br-on']);
    assert.equal(strips.length,6);
    assert.equal(lengths.length,strips.length);
    assert.ok(strips.every((value,i)=>value>0 && value<finCount && (!i||value>strips[i-1])));
    assert.deepEqual(planting.map(row=>row.length),[8,8]);
    assert.equal(planting.flat().filter(Boolean).length,7);
    assert.equal((site.match(/class="br-leafy"/g)||[]).length,7);
    assert.equal((site.match(/data-phase="/g)||[]).length,4);
    for (const file of ['br-turn.mp4','br-film.webp']) assert.ok(site.includes(file) && existsSync(resolve(dist,'assets/stories',file)));
    for (const file of ['brampton-model.js','brampton.js']) execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }

  if (record.storyLayout === 'jayHamilton') {
    assert.equal(record.slug,'jay-bhavani-hamilton');
    assert.equal(record.coverId,'jh-lit');
    const shots = new Set(photoList(record).map(p=>p.id));
    const cameras = [...site.matchAll(/data-scene="([^"]+)" data-ref="([^"]+)"/g)];
    assert.deepEqual(cameras.map(m=>m[1]),['room','pass','canopy','layers']);
    for(const [,name,id] of cameras) {
      assert.ok(shots.has('jh-'+id), 'Hamilton view has a matching site photograph');
      assert.ok(existsSync(resolve(dist,'assets/stories/jh-'+name+'.webp')), 'Hamilton static view '+name);
    }
    for(const id of ['led','graphic']) assert.ok(shots.has('jh-'+id));
    assert.equal((site.match(/class="jh-quarters"/g)||[]).length,1);
    assert.ok(site.includes('jh-entrance.mp4') && site.includes('data-plan="old"') && site.includes('data-plan="new"'));
    for (const file of ['jay-hamilton-model.js','jay-hamilton.js']) execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }

  if (record.storyLayout === 'uxbridge') {
    assert.equal(record.slug,'pita-pit-uxbridge');
    assert.deepEqual([...site.matchAll(/data-camera="([^"]+)"/g)].map(m=>m[1]),['room','plan','layers']);
    assert.deepEqual([...site.matchAll(/data-build="(\d)"/g)].map(m=>m[1]),['0','1','2','3']);
    assert.equal((site.match(/class="ux-detail"/g)||[]).length,2);
    for (const view of ['room','slab','frame','tilework','slab-plan','frame-plan','tilework-plan','plan','layers','mark','motto','menu','special']) {
      assert.ok(existsSync(resolve(dist,'assets/stories/ux-'+view+'.webp')),'Local Uxbridge texture or view for '+view);
    }
    const shots = new Set(photoList(record).map(p=>p.id));
    for (const id of ['cut','steel','alignment','tile','aisle','seats','counter','cookline','open','bend','closed']) {
      assert.ok(shots.has('ux-'+id),'Photo for the model and plan. '+id);
    }
    assert.ok(site.includes('data-rough-plan') && site.includes('id="photo-ux-alignment"'));
    assert.equal(cover(record).id,'ux-aisle');
    assert.doesNotMatch(site,/pita-pit-uxbridge-web-|pita-pit-dining-render-/);
    for (const file of ['uxbridge.js','uxbridge-model.js']) execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout === 'jayEtobicoke') {
    assert.equal(record.slug,'jay-etobicoke');
    for (const id of ['ceiling','jay-eto-room','jay-eto-wall','jay-eto-windows']) {
      const photo=record.photos.find(p=>p.id===id);
      assert.ok(photo.variants.every(v=>v.file.includes('-finished-')), 'Repaired ceiling in '+id);
    }
    assert.ok(site.includes('data-je-open') && site.includes('data-je-lift'), 'Etobicoke room study and ceiling control');
    assert.deepEqual([...site.matchAll(/data-je-view="([^"]+)"/g)].map(m=>m[1]),['room','ceiling','counter']);
    assert.ok(existsSync(resolve(dist,'assets/stories/jay-eto-mural-source.webp')), 'The room study uses the Etobicoke mural');
    for(const file of ['jay-etobicoke.js','jay-etobicoke-model.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout === 'rajuEtobicoke') {
    const study=studies['raju-omlet'];
    assert.equal(record.slug,'raju-omlet');
    assert.equal(archiveCover(record).id,'round');
    const chandelier=record.photos.find(p=>p.id==='raju-chandelier');
    assert.ok(chandelier.variants.every(v=>v.file.includes('chandelier-staged-')));
    for(const module of ['raju-omlet.js','chandelier-film.js']){
      assert.ok(readFileSync(resolve(dist,module),'utf8').includes(chandelier.variants.at(-1).file.split('/').at(-1)), 'Use the same staged room for the walkthrough');
    }
    assert.ok(site.includes('data-shot="'+study.shot+'" data-counter="raju-omlet"'), 'Use the calibrated Etobicoke photograph for the counter flight');
    assert.ok(site.includes('href="'+study.poster+'"'), 'Counter study is available without WebGL');
    assert.deepEqual([...site.matchAll(/data-step-frame="\d">\s*<figure id="photo-([^"]+)"/g)].map(m=>m[1]),
      ['room-44109bbd44dd','raju-channels','raju-first-light'], 'The three counter photographs progress from bare slats to light test');
    for(const file of ['raju-omlet.js','chandelier-film.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout === 'spiceBar') {
    const views = ['room','cart','bar','frame'];
    const {cart,bar,mural} = spiceLayout;
    assert.ok(cart.z < 0 && bar.z > mural.z+mural.width/2 && bar.x > 0,'Bar is on the end wall to the right of the mural');
    assert.ok(Math.cos(cart.yaw)>.99 && Math.cos(bar.yaw)<-.99,'Guests at the two counters face across the room');
    assert.doesNotMatch(site,/\b(?:retouched|rendered|rendering|interpretive|virtually staged)\b/i);
    assert.deepEqual([...site.matchAll(/data-render="([^"]+)"/g)].map(m=>m[1]),views);
    const sources = [...site.matchAll(/href="([^"]+)" data-photo-reference="photo-([^"]+)"/g)];
    assert.equal(sources.length,views.length);
    for (const [,file,id] of sources) {
      assert.equal(file,photoList(record).find(p=>p.id===id)?.variants.at(-1).file,'Model links to its source photograph');
    }
    for (const view of views) {
      const poster = 'assets/stories/spice-model-'+view+'.webp';
      assert.ok(site.includes('src="'+poster+'"') && existsSync(resolve(dist,poster)),'Static rendering for '+view);
    }
    for (const name of ['mural','sign','tile','floor','table','shelf']) {
      assert.ok(existsSync(resolve(dist,'assets/stories/spice-'+name+'-map.webp')),'Local photographic texture for '+name);
    }
    for(const file of ['spice-bar.js','spice-model.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }

  if (record.storyLayout === 'atithi') {
    const finished = photoList(record).filter(photo => photo.compare === 'after');
    assert.equal(finished.length, 1, 'One approved finished view of the window table');
    const shot = finished[0].id;
    for (const selector of [
      /<figure class="at-hero-image">\s*<img[^>]+data-shot="([^"]+)"/,
      /<figure id="room-detail"[^>]*>\s*<img[^>]+data-shot="([^"]+)"/,
      /<figure class="at-room-view" data-active>\s*<img[^>]+data-shot="([^"]+)"/
    ]) {
      assert.equal(site.match(selector)?.[1], shot, 'Atithi uses the same finished window table across its featured views');
    }
    assert.equal(record.seo.share, shot, 'Atithi social preview shows the approved window table');
    assert.doesNotMatch(site, /at-finished-room-\d+\.webp/, 'The older room angle is out of the story');
  }

  if (record.storyLayout==='jimmy') {
    const views=photoList(record), clips=views.filter(p=>p.video);
    assert.equal(page,'jimmy-johns.html');
    assert.equal(views.filter(p=>!p.video).length,21);
    assert.equal(new Set(views.map(p=>p.view)).size,25);
    assert.deepEqual(clips.map(p=>[p.view,p.video.seconds]),[['walk',6],['cashier',5],['prepclip',5],['guestclip',8]]);
    const players=[...site.matchAll(/<video ([^>]+)>/g)].map(m=>m[1]);
    assert.equal(players.length,4);
    clips.forEach((p,i)=>{
      assert.ok(existsSync(resolve(dist,p.video.file))&&players[i].includes(p.video.file));
      assert.ok(players[i].includes('controls playsinline muted')&&!players[i].includes('autoplay'));
    });
    const scenes=[...site.matchAll(/data-clip="([^"]+)" data-time="([0-9]+)"/g)];
    assert.deepEqual(scenes.flatMap(m=>m[1].split(' ')).sort(),views.map(p=>p.view).sort());
    assert.equal(scenes.reduce((sum,m)=>sum+Number(m[2]),0),66);
    assert.deepEqual(Array.from(site.matchAll(/data-pose="([^"]+)"/g),m=>m[1]),['order','prep','pickup']);
    for(const name of ['order','prep','pickup'])assert.ok(existsSync(resolve(dist,'assets/stories/jj-'+name+'.webp')));
    const card=work.split('<article class="card" data-key="jimmy-johns"')[1]?.split('</article>')[0];
    assert.ok(card?.includes('21 photos · 4 videos · 3D model'));
    assert.doesNotMatch(site,/photos\.google|drive\.google|googleusercontent|\/Users\/|IMG_\d+|_DSC\d+/i);
    for(const file of ['jimmy.js','jimmy-model.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout==='pickering') {
    assert.equal(page,'honey-locust-node.html');
    const views=photoList(record), clips=views.filter(p=>p.video);
    assert.equal(views.filter(p=>!p.video&&!p.staged).length,24);
    assert.deepEqual(views.filter(p=>p.staged).map(p=>p.view),['rest','linen','table']);
    assert.deepEqual(views.filter(p=>p.staged).map(p=>p.chapter),['Room details · Bedroom','Room details · Vanity','Room details · Kitchen']);
    assert.equal(new Set(views.map(p=>p.view)).size,30);
    assert.deepEqual(clips.map(p=>[p.view,p.video.seconds]),[['walk',6],['turn',7],['drain',8]]);
    const players=[...site.matchAll(/<video ([^>]+)>/g)].map(m=>m[1]);
    assert.equal(players.length,clips.length);
    clips.forEach((p,i)=>{
      assert.ok(existsSync(resolve(dist,p.video.file))&&players[i].includes(p.video.file));
      assert.ok(players[i].includes('controls playsinline muted')&&!players[i].includes('autoplay'));
    });
    const scenes=[...site.matchAll(/data-clip="([^"]+)" data-time="([0-9]+)"/g)];
    assert.deepEqual(scenes.flatMap(m=>m[1].split(' ')).sort(),views.map(p=>p.view).sort());
    assert.equal(scenes.reduce((sum,m)=>sum+Number(m[2]),0),70);
    const poses=Array.from(site.matchAll(/data-pose="([^"]+)"/g),m=>m[1]);
    assert.deepEqual(poses,['shell','frame','room']);
    for(const name of poses)assert.ok(existsSync(resolve(dist,'assets/stories/pk-'+name+'.webp')));
    const card=work.split('<article class="card" data-key="pickering-basement"')[1]?.split('</article>')[0];
    assert.ok(card?.includes('24 photos · 3 videos · 3D model'));
    assert.doesNotMatch(site,/photos\.google|drive\.google|googleusercontent|\/Users\/|IMG_\d+|_DSC\d+/i);
    for(const file of ['pickering.js','pickering-model.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout==='royalRouge') {
    assert.equal(page,'royal-rouge-node.html');
    const views=photoList(record), clips=views.filter(p=>p.video);
    assert.equal(views.length-clips.length,31);
    assert.equal(views[0].id, 'rr-foyer');
    assert.deepEqual([...site.matchAll(/data-rr="([^"]+)"/g)].map(m=>m[1]),views.map(p=>p.view));
    assert.deepEqual([...site.matchAll(/data-stair-view="(\d+)"/g)].map(m=>m[1]),['0','1','2']);
    for (const pose of ['stair','stair-plan','stair-layers']) assert.ok(existsSync(resolve(dist,'assets/stories/rr-'+pose+'.webp')));
    assert.deepEqual(clips.map(p=>[p.view,p.video.seconds]),[['arrival',5],['range',5]]);
    const players=[...site.matchAll(/<video ([^>]+)>/g)].map(m=>m[1]);
    assert.equal(players.length,clips.length);
    clips.forEach((p,i)=>{
      assert.ok(existsSync(resolve(dist,p.video.file))&&players[i].includes(p.video.file));
      assert.ok(players[i].includes('controls playsinline muted')&&!players[i].includes('autoplay'));
    });
    const scenes=[...site.matchAll(/data-clip="([^"]+)" data-time="([0-9]+)"/g)];
    assert.deepEqual(scenes.flatMap(m=>m[1].split(' ')).sort(),views.map(p=>p.view).sort());
    assert.equal(scenes.reduce((sum,m)=>sum+Number(m[2]),0),66);
    const poses=Array.from(site.matchAll(/data-pose="([^"]+)"/g),m=>m[1]);
    assert.deepEqual(poses,['room','plan','island']);
    for(const name of poses)assert.ok(existsSync(resolve(dist,'assets/stories/rr-'+name+'.webp')));
    const card=work.split('<article class="card" data-key="royal-rouge"')[1]?.split('</article>')[0];
    assert.ok(card?.includes('31 photos · 2 videos · 2 studies in 3D'));
    assert.doesNotMatch(site,/photos\.google|drive\.google|googleusercontent|\/Users\/|IMG_\d+|_DSC\d+/i);
    for(const file of ['royal-rouge.js','royal-rouge-model.js','rouge-journey.js','rouge-stair.js','rouge-geometry.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout==='jayWindsor') {
    assert.equal(page,'jay-bhavani-windsor.html');
    const shots=photoList(record), clips=shots.filter(p=>p.video);
    assert.equal(shots.length-clips.length,16);
    assert.deepEqual(clips.map(p=>[p.view,p.video.seconds]),[['hood',6],['floor',6],['pan',8],['walk',8]]);
    const players=[...site.matchAll(/<video ([^>]+)>/g)].map(m=>m[1]);
    assert.equal(players.length,clips.length);
    clips.forEach((p,i)=>{
      assert.ok(existsSync(resolve(dist,p.video.file))&&players[i].includes(p.video.file));
      assert.ok(players[i].includes('controls playsinline muted')&&!players[i].includes('autoplay'));
    });
    const scenes=Array.from(site.matchAll(/data-clip="([^"]+)" data-time="([0-9]+)"/g),m=>[m[1],Number(m[2])]);
    assert.equal(scenes.length,10);
    assert.equal(scenes.reduce((sum,row)=>sum+row[1],0),51);
    for(const [keys] of scenes)for(const key of keys.split(' '))assert.ok(shots.some(p=>p.view===key));
    assert.deepEqual(Array.from(site.matchAll(/data-pose="([^"]+)"/g),m=>m[1]),['room','plan','roof']);
    assert.deepEqual(Array.from(site.matchAll(/data-expand="([0-9])"/g),m=>m[1]),['0','1','2']);
    const card=work.split('<article class="card" data-key="jay-windsor"')[1]?.split('</article>')[0];
    assert.ok(card?.includes('16 photos · 4 videos · 3D model'));
    for(const name of ['cutaway','plan','baffles'])assert.ok(existsSync(resolve(dist,'assets/stories/jb-'+name+'.webp')));
    assert.doesNotMatch(site,/photos\.google|drive\.google|googleusercontent|\/Users\/|IMG_\d+|_Z7A\d+/i);
    for(const file of ['jay-windsor.js','jay-windsor-model.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout==='chicknville') {
    const views=photoList(record), keys=views.map(item=>item.view);
    assert.equal(page,'chicknville.html');
    const card=work.split('<article class="card" data-key="chicknville-windsor"')[1]?.split('</article>')[0];
    assert.ok(card?.includes('<h3>'+escape(record.archiveTitle || record.title)+'</h3>'));
    assert.ok(card.includes('href="chicknville"'));
    assert.ok(card.includes('class="view-link">15 photos · 3 videos · 3D model</span>'));
    assert.ok(site.includes('class="cv-trigger"'));
    assert.deepEqual(keys.slice(0,3),['empty','fitting','room']);
    assert.deepEqual(views.slice(0,3).map(v=>v.chapter.split(' · ')[0]),['Before','During','After']);
    assert.equal(record.seo.share,views[2].id);
    assert.equal(views.at(-1).view,'staged');
    assert.equal(views.at(-1).chapter,'Dining room');
    assert.equal(keys.length,19);
    const films=views.filter(p=>p.video);
    assert.deepEqual(films.map(p=>[p.view,p.video.seconds]),[['survey',7],['strip',5],['pass',7]]);
    const players=Array.from(site.matchAll(/<video ([^>]+)>/g),m=>m[1]);
    assert.equal(players.length,films.length);
    for(const [i,p] of films.entries()) {
      assert.ok(existsSync(resolve(dist,p.video.file)));
      assert.ok(players[i].includes(p.video.file)&&players[i].includes(p.variants.at(-1).file));
      assert.ok(players[i].includes('controls playsinline muted')&&!players[i].includes('autoplay'));
    }
    const scenes=Array.from(site.matchAll(/data-scenes="([^"]+)"/g),m=>m[1].split(' '));
    assert.equal(scenes.length,8);
    assert.deepEqual(scenes.flat().sort(),keys.slice(0,-1).sort());
    assert.deepEqual(Array.from(site.matchAll(/data-compare="([^"]+)"/g),m=>m[1]),['empty','layout','windows']);
    assert.equal((site.match(/data-layer=/g)||[]).length,3);
    assert.doesNotMatch(site,/photos\.google|drive\.google|googleusercontent|\/Users\/|IMG_\d+|_Z7A\d+/i);
    for(const file of ['chicknville.js','chicknville-model.js'])execFileSync(process.execPath,['--check',resolve(dist,file)]);
  }
  if (record.storyLayout==='london') {
    assert.equal(page, 'mr-puffs.html');
    const photos = photoList(record);
    const scenes = [...site.matchAll(/data-scenes="([^"]+)"/g)].map(m => m[1].split(' '));
    assert.equal(scenes.length, 7);
    assert.ok(scenes.every(scene => scene.length === 3));
    assert.deepEqual(scenes.flat().sort(), photos.map(p => p.view).sort(), 'Each London shot plays once');
    assert.deepEqual(photos.slice(0,3).map(p => p.view), ['empty','install','room']);
    assert.equal(cover(record).id, photos[2].id);
    assert.equal(record.seo.share, cover(record).id);
    assert.equal(scenes.at(-1)[0], cover(record).view);
    assert.ok(photos.slice(4).every((p,i) => p.date >= photos[i+3].date), 'London photo essay in date order');
    assert.doesNotMatch(site, /photos\.google\.com|googleusercontent\.com|\bIMG_\d{4}\b/i);
    execFileSync(process.execPath,['--check',resolve(dist,'london.js')]);
  }
  if (record.storyLayout==='markham') {
    assert.equal(page,'alai-node-i.html');
    const photos=photoList(record),byKey=new Map(photos.map(p=>[p.view,p]));
    assert.equal(photos.length,44);
    assert.equal(byKey.size,photos.length);
    assert.equal(cover(record).view,'room');
    assert.equal(archiveCover(record).view,'front');
    assert.equal(record.seo.share,archiveCover(record).id);
    assert.equal(homePhoto(record).view,'room');
    for (const [group,n] of Object.entries({Front:3,Garden:11,Lift:9,Walkout:4,Interiors:8,Kitchen:9})) {
      assert.equal(photos.filter(p=>p.group===group).length,n,group);
      assert.ok(site.includes('data-group="'+group+'"'));
    }
    for(const keys of [['atrium','deck','excavation','steel','wall','pour','platform','winter','canopy','landing'],
      ['framing','lift','junction','canopy'], ['earth','forms','stair','walkout'],
      ['kitchen','install','hood','grid','edge','test','room','complete']]){
      const dates=keys.map(k=>byKey.get(k).date);
      assert.deepEqual(dates,dates.slice().sort(),'Alai sequence '+keys.join(', '));
    }
    assert.deepEqual([...site.matchAll(/data-visit="\d+"[^>]*><a [^>]*data-open="([^"]+)"/g)].map(m=>m[1]),['kitchen','install','test','complete']);
    assert.equal((site.match(/data-evidence=/g)||[]).length,5);
    assert.equal((site.match(/data-revision=/g)||[]).length,2);
    assert.equal((site.match(/<canvas /g)||[]).length,3);
    assert.match(site,/<a href="#crane">.*Follow the lift<\/a>/);
    const flight=site.slice(site.indexOf('id="crane"'),site.indexOf('id="lift"'));
    assert.deepEqual([...flight.matchAll(/data-cue="\d+"[^>]*><i><\/i>([^<]+)/g)].map(m=>m[1]),['Crane','Trace','Set','Canopy']);
    assert.match(flight,/class="af-garden"/);
    assert.doesNotMatch(flight,/af-inside|kitchen|light through|room-a0fcf61481d6/i);
    assert.ok(site.indexOf('id="atrium"')<site.indexOf('id="inside"') && site.indexOf('id="inside"')<site.indexOf('id="kitchen"'));
    for(const shot of ['ridge','swing']) assert.ok(site.includes('assets/stories/alai-'+shot+'.webp'));
    assert.ok(site.includes('temporary supports') && site.includes('timber props'));
    assert.doesNotMatch(site,/finished garden steps|finished porch|finished canopy/i);
    const clips=[...site.matchAll(/<video\s([^>]+)>/g)];
    assert.equal(clips.length,6);
    const [,sequence]=clips.pop();
    assert.ok(sequence.includes('data-flight="assets/stories/alai-flight.mp4"'));
    assert.ok(sequence.includes('muted playsinline preload="none"')&&!sequence.includes('autoplay'));
    assert.ok(existsSync(resolve(dist,'assets/stories/alai-flight.mp4')));
    clips.forEach(([,attrs],i)=>{
      const key=['film','framing','lift','junction','protection'][i];
      assert.ok(attrs.includes('data-seconds="'+[32,6,6,6,9][i]+'"'));
      assert.ok(attrs.includes('preload="none"') && attrs.includes('controls muted playsinline') && !attrs.includes('autoplay'));
      const file='assets/stories/'+(i?'markham-'+key:'alai-lift')+'.mp4';
      assert.ok(attrs.includes('src="'+file+'"') && existsSync(resolve(dist,file)));
      assert.ok(attrs.includes('poster="'+byKey.get(i?key:'boom').variants.at(-1).file+'"'));
    });
    for (const view of ['original','frame','flying','placed','clad']) assert.ok(existsSync(resolve(dist,'assets/stories/alai-model-'+view+'.webp')));
    assert.ok(site.includes('<span class="sr" data-caption>Markham, Ontario</span>'));
    assert.doesNotMatch(site,/photos\.google\.com|googleusercontent\.com|photos\.app\.goo\.gl|\bIMG_\d+|\b\d+\s+Alai\s+(Circle|Cir)\b/i);
    for (const file of ['alai.js','alai-flight.js','alai-lift.js','markham-island.js']) execFileSync(process.execPath,['--check',resolve(dist,file)]);
    assert.ok(existsSync(resolve(dist,'assets/vendor/three-170.js')));
  }
  if (record.storyLayout==='windsor') {
    assert.equal(page, 'jimmy-johns.html');
    assert.deepEqual(photoList(record).map(p=>p.view),
      ['entrance','before','during','wide','front','pipes','framing','queue','storefront']);
    assert.deepEqual([...site.matchAll(/data-phase="(\w+)"/g)].map(m=>m[1]),['before','during','after']);
    assert.equal(cover(record).view,'storefront');
    assert.doesNotMatch(site, /photos\.google\.com|googleusercontent\.com|\bIMG_\d{4}\b/i);
    const films = [...site.matchAll(/<video\s([^>]+)>([\s\S]*?)<\/video>/g)];
    assert.equal(films.length,3);
    for (const [i,name] of ['entrance','workstation','cashier'].entries()) {
      const [,attrs,body] = films[i];
      const base = 'assets/stories/windsor-'+name;
      assert.ok(attrs.includes('preload="none"') && attrs.includes('controls') && attrs.includes('playsinline') && !attrs.includes('autoplay'));
      assert.ok(attrs.includes('poster="'+base+'.webp"') && existsSync(resolve(dist,base+'.webp')));
      assert.ok(body.includes(base+'.mp4') && body.includes(base+'.vtt'));
      assert.match(readFileSync(resolve(dist,base+'.vtt'),'utf8'),/^WEBVTT\s+00:00\.000 -->/);
    }
    execFileSync(process.execPath,['--check',resolve(dist,'windsor.js')]);
  }
  if (site.includes('class="project chronological"')) {
    const sequence=photoList(record);
    assert.deepEqual([...site.matchAll(/<figure id="photo-([^"]+)"/g)].map(m=>m[1]),sequence.map(p=>p.id),page+' walks in project order');
    assert.equal(new Set(sequence.map(p=>p.id)).size,sequence.length,page+' no repeated shots');
    assert.deepEqual([...site.matchAll(/data-stage="([^"]+)"/g)].map(m=>m[1]),sequence.map(p=>escape(p.chapter)),page+' viewer chapters');
  }
}
for (const p of catalogSeed) assert.ok(pages[projectFile(p)].includes('<h1 id="project-title">'+escape(p.title)+'</h1>'), `${p.slug}: named project page`);
for (const image of sources.images) {
  // The public Studio package retains only images selected by the approved edition or used
  // elsewhere on the current site. The original V4 checkout includes its historical variants.
  if(!isStudioEdition) assert.ok(existsSync(resolve(dist,image.file)), `Source-tracked image missing ${image.file}`);
  assert.ok(image.source_page.startsWith('https://lifebuildcanada.ca/'), 'Documented source page');
  assert.ok(image.source_image.startsWith('https://lifebuildcanada.ca/wp-content/uploads/') || /^https:\/\/drive\.google\.com\/file\/d\/[^/]+\/view$/.test(image.source_image), 'Original photograph source');
}
const css = readFileSync(resolve(dist,'rooms.css'),'utf8');
assert.ok(css.includes('prefers-reduced-motion') && css.includes(':focus-visible'), 'Motion and focus support');
for (const token of ['--chalk:#f5f2e9','--pine:#26352f','--sandstone:#d8c8b5','--lichen:#738273','--clay:var(--terracotta)','--terracotta:#b66a4e']) {
  assert.ok(css.includes(token), 'Terranode palette '+token);
}
assert.match(css,/:root\s*\{[^}]*--stone:var\(--sandstone-grain\)/,'The light finish uses the original sandstone');
assert.match(css,/:root\[data-theme=dark\]\s*\{[^}]*--stone:var\(--basalt-grain\)/,'The dark finish uses the original green stone');
assert.match(css,/--finish:var\(--bedding\)[^;{}]*var\(--stone\)/,'Keep the photograph visible below the sediment');
assert.doesNotMatch(css,/--clay:\s*#/,'Both themes use the same Terracotta');
for (const stone of ['sandstone','basalt']) {
  const asset = 'assets/limestone-'+stone+'.webp';
  assert.ok(css.includes(asset) && statSync(resolve(dist,asset)).size < 100000, 'Lightweight limestone surface '+stone);
}
assert.match(css, /body\{[^}]*background:var\(--finish\)/, 'Limestone page background');
for(const [,asset] of css.matchAll(/url\((assets\/[^)]+)\)/g)) assert.ok(existsSync(resolve(dist,asset)), asset);
const runtime = readFileSync(resolve(dist,'rooms.js'),'utf8');
assert.ok(!/testReceipt|data-test|terranodeReview|fail-test/.test(runtime));
// Minification may change quote style and the names of local bindings.
assert.match(runtime,/addEventListener\(['"]formdata['"]/,'Project reference goes into native Google form data');
assert.match(runtime,/const (\w+)=\w+\.value===['"]Phone['"];[\s]*\w+\.required=\1\b/,'Call preference enforces phone field');
function checkAssetBudget(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      checkAssetBudget(path);
    } else if (/\.(jpe?g|png|webp)$/i.test(entry.name)) {
      // The approved December photo edits include larger, high-resolution masters.
      const budget = /-edited-20261222-\d+\.jpg$/.test(entry.name) ? 2 * 1024 * 1024 : 400000;
      assert.ok(statSync(path).size < budget, `Image budget ${path}`);
    } else if (/\.mp4$/i.test(entry.name)) {
      assert.ok(statSync(path).size < 8 * 1024 * 1024, `Film budget ${path}`);
    }
  }
}
checkAssetBudget(resolve(dist, 'assets'));
for (const file of readdirSync(dist).filter(file => file.endsWith('.js'))) {
  execFileSync(process.execPath, ['--check', resolve(dist, file)]);
}
// Compare the bytes we actually ship, including the server-rendered six spreads.
// A source checkout uses the same minifier as the static build. Independently
// check all stylesheets and scripts declared in the homepage, including tours.
const core = new Set(['index.html', 'rooms.css', 'rooms.js', 'measurement.js']);
const filesOnHome = new Set([...core,...Array.from(homepage.matchAll(/(?:src|href)="([\w.-]+\.(?:css|js))(?:\?[^"]*)?"/g),m=>m[1])]);
const {gzipSync}=await import('node:zlib');
const minify = option('--dist') ? null : (await import('./minify.mjs')).minify;
let sourceBytes=0,transferBytes=0;
for(const file of filesOnHome){
  const input=readFileSync(resolve(dist,file),'utf8');
  const content=minify&&file!=='index.html'?await minify(file,input):input;
  if(core.has(file)) sourceBytes+=Buffer.byteLength(content);
  transferBytes+=gzipSync(content).length;
}
assert.ok(sourceBytes < 102400, 'Homepage HTML and shared production CSS and JS under 100 KiB');
assert.ok(transferBytes < 102400, 'Homepage HTML plus all linked CSS and JS under 100 KiB gzipped');
console.log('Homepage HTML and linked CSS/JS, gzip: '+transferBytes+' bytes.');
console.log(`PASS: ${files.length} pages, ${projectPages.length} project stories, ${photos.size} photographs, cross-page links, responsive assets, legacy form fallbacks, branding, video, room controls and source-tracked photographs. Homepage/shared core: ${sourceBytes} bytes.`);

assert.equal((work.match(/data-pick="/g)||[]).length, projectPages.length);
for (const page of indexedPages) {
 const data=JSON.parse(pages[page].match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 const node=data['@graph'].find(n=>n['@id']?.endsWith('#page'));
 assert.equal(node.url, 'https://terranode.ca/'+publicPath(page));
 if(node.mainEntity?.['@type']==='Service'){
   assert.ok(pages[page].includes('service='+page.slice(0,-5)));
   assert.ok(runtime.includes(page.slice(0,-5)));
 }
}
console.log(`PASS: ${indexedPages.length} canonical public page graphs, archive selectors and service routing.`);

const aboutContacts=readFileSync(resolve(dist,'about.html'),'utf8');
const strataLogo=readFileSync(resolve(dist,'favicon-192.png'));
const contactStyle=readFileSync(resolve(dist,'contacts/directors.css'),'utf8');
for (const asset of ['limestone-sandstone.webp','sediment.svg']) {
  assert.ok(contactStyle.includes('../assets/'+asset) && existsSync(resolve(dist,'assets',asset)));
}
// Identify each embedded portrait independently so swaps between directors fail the test.
const portraitHashes = {
  dipesh: '10c11b4e64a072cb5c758cacfcf2dfc934a671df93d71e15ff3d57bf49060eff',
  manjil: '6fc39f0dc64dd87a1788929cac67ce6c403fc95ad208e0a829db1b92d2aa1b99'
};
for (const [person, name, email] of [['dipesh','Dipesh Patel','dp'],['manjil','Manjil Sathavara','ms'],['team','Team Terranode','info']]) {
  const card = readFileSync(resolve(dist, 'contacts', person+'.vcf'), 'utf8').replace(/\r\n /g,'').split('\r\n');
  assert.ok(card.includes('FN:'+name) && card.includes('EMAIL;TYPE=INTERNET:'+email+'@terranode.ca'));
  assert.ok(card.includes('item1.URL:https://www.instagram.com/terranodecanada/') && card.includes('item1.X-ABLabel:Instagram'));
  assert.ok(card.includes('item2.URL:https://wa.me/16478476633') && card.includes('item2.X-ABLabel:WhatsApp'));
  assert.deepEqual(card.filter(line=>line.startsWith('TEL')), ['TEL;TYPE=WORK:+16478476633']);
  const fileBytes = (field,format) => {
    const prefix = field+';ENCODING=b;TYPE='+format+':';
    const entries = card.filter(line=>line.startsWith(prefix));
    assert.equal(entries.length,1,person+' '+field);
    return Buffer.from(entries[0].slice(prefix.length),'base64');
  };
  assert.deepEqual(fileBytes('LOGO','PNG'),strataLogo);
  assert.ok(aboutContacts.includes(`href="contacts/${person}"`));
  const page=readFileSync(resolve(dist,'contacts',person+'.html'),'utf8');
  assert.ok(page.includes('href="directors.css?v='), person+' contact card stylesheet');
  if (person === 'team') {
    assert.ok(aboutContacts.includes('href="contacts/team.vcf"'));
    assert.deepEqual(fileBytes('PHOTO','PNG'),strataLogo);
    for(const [director,code] of [['Dipesh Patel','dp'],['Manjil Sathavara','ms']]){
      assert.ok(card.some(line=>line.endsWith('X-ABRELATEDNAMES:'+director)));
      assert.ok(card.some(line=>line.endsWith('EMAIL;TYPE=INTERNET:'+code+'@terranode.ca')));
    }
  } else {
    // Check the scanned page as well as the contact saved by the phone.
    const otherDirector = person === 'dipesh' ? /manjil|sathavara|ms@terranode\.ca/i : /dipesh|patel|dp@terranode\.ca/i;
    assert.doesNotMatch(page, otherDirector, person+' card shows the other director');
    assert.ok(page.includes('href="team"'), person+' team contact link');
    // Apple Contacts displays these fields independently of FN and EMAIL.
    assert.deepEqual(card.filter(line=>line.includes('.X-ABRELATEDNAMES:')), ['item4.X-ABRELATEDNAMES:'+name]);
    assert.ok(card.includes('item4.X-ABLabel:Director'));
    assert.deepEqual(card.filter(line=>line.startsWith('NOTE:')), ['NOTE:'+email+'@terranode.ca']);
    assert.deepEqual(card.filter(line=>line.includes('EMAIL;')), ['EMAIL;TYPE=INTERNET:'+email+'@terranode.ca']);
    const portrait=`assets/people/${person}-1920.webp`;
    assert.ok(aboutContacts.includes(`src="${portrait}"`) && page.includes(`src="../${portrait}"`));
    assert.ok(page.includes(`href="mailto:${email}@terranode.ca"`));
    assert.ok(page.includes(`href="${person}.vcf?v=`));
    assert.ok(card.includes('item3.URL:https://terranode.ca/contacts/'+person));
    assert.equal(createHash('sha256').update(fileBytes('PHOTO','JPEG')).digest('hex'),portraitHashes[person]);
    assert.ok(existsSync(resolve(dist,'contacts',person+'.png')));
  }
}
for(const address of ['dp','ms']) assert.ok(aboutContacts.includes('mailto:'+address+'@terranode.ca'));
assert.ok(aboutContacts.includes('href="https://wa.me/16478476633"'));
