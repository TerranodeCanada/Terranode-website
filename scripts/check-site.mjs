import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const files = readdirSync(dist).filter(f => f.endsWith('.html'));
const pages = Object.fromEntries(files.map(f => [f, readFileSync(resolve(dist, f), 'utf8')]));
const idsFor = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const manifestPath = resolve(root, '.openai/hosting.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const projects = JSON.parse(readFileSync(resolve(root, 'projects.json'), 'utf8'));
const sources = JSON.parse(readFileSync(resolve(root, 'project-sources.json'), 'utf8'));
if (manifest) assert.equal(manifest.static.directory, 'dist');
assert.equal(files.length, 11, 'Homepage, six projects, three contact pages and team gateway');
const projectPages = [...projects.map(project => project.key + '.html'), 'royal-rouge.html', 'pickering-basement.html'];
for (const html of Object.values(pages)) assert.ok(!/chatgpt|openai|siwc/i.test(html), 'Pages have no ChatGPT runtime requirement');
for (const [file, html] of Object.entries(pages)) {
  const canonical = `https://terranode.ca/${file === 'index.html' ? '' : file}`;
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, `${file}: one canonical URL`);
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), `${file}: canonical URL`);
  assert.equal((html.match(/<meta name="description"/g) || []).length, 1, `${file}: one search description`);
  assert.equal((html.match(/<title>/g) || []).length, 1, `${file}: one page title`);
  if (file === 'change-request.html' || file === 'team.html') assert.ok(html.includes('<meta name="robots" content="noindex, follow">'), `${file}: private or client-only gateway excluded from search`);
  else assert.ok(!/<meta name="robots" content="[^"]*noindex/.test(html), `${file}: public page indexable`);
  if (file === 'index.html' || file === 'start.html' || projectPages.includes(file)) {
    assert.ok(html.includes('mailto:info@terranode.ca?subject=Terranode%20project%20enquiry'), `${file}: company email route`);
  }
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${file}: exactly one page heading`);
  const ids = idsFor(html);
  assert.equal(ids.length, new Set(ids).size, `${file}: unique IDs`);
  for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (url === '#') continue;
    if (url.startsWith('mailto:')) {
      assert.equal(url, 'mailto:info@terranode.ca?subject=Terranode%20project%20enquiry', `${file}: correct enquiry email`);
      continue;
    }
    if (url.startsWith('https://')) {
      if (url === canonical) continue;
      if (file === 'team.html' && createHash('sha256').update(url).digest('hex') === '0a2f4cdbd260936e48ba6b3d596bb5e51e1227cdd57c8b39db286cb5049d36ef') continue;
      if (url === 'https://www.instagram.com/terranodecanada/') continue;
      assert.ok(url.startsWith('https://docs.google.com/forms/d/e/'), `${file}: unexpected external URL ${url}`);
      continue;
    }
    const parsed = new URL(url, 'https://terranode.ca/' + file);
    const asset = decodeURIComponent(parsed.pathname.slice(1));
    const fragment = parsed.hash.slice(1);
    if (asset) assert.ok(existsSync(resolve(dist, asset)), `${file}: missing asset ${url}`);
    if (fragment) assert.ok(idsFor(pages[asset || file]).includes(fragment), `${file}: missing anchor ${url}`);
  }
  for (const [, set] of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const variant of set.split(',')) assert.ok(existsSync(resolve(dist,variant.trim().split(' ')[0])), `Missing responsive image: ${variant}`);
  }
  for (const [, tag] of html.matchAll(/(<img\s[^>]+>)/g)) {
    assert.ok(/alt="[^"]*"/.test(tag), `${file}: image alt`);
    assert.ok(/width="\d+"/.test(tag) && /height="\d+"/.test(tag), `${file}: image dimensions`);
  }
  assert.ok(html.includes('href="favicon-inverse.svg?v=20261203"'), `${file}: small-screen brand icon`);
  assert.ok(!html.includes('<iframe'), `${file}: no embedded form`);
  assert.ok(!html.includes('data-reveal'), `${file}: no scroll reveal`);
  assert.ok(!/spreadsheets\/d\/|drive\.google\.com|forms\/d\/(?!e\/)/.test(html), `${file}: no internal editor links`);
  assert.ok(!/Splice|Splyce|Nodera|Hypha|Neuron|Ontario-only|Ushaben|Amar Soni|Hans Sathavara|Sonia Soni|Minna Beliveau|Jack reacher|400\+|12\+/.test(html), `${file}: no obsolete or unverified claims`);
  if (file === 'index.html' || projectPages.includes(file)) {
    assert.ok(html.includes('Completed under LifeBuild Canada.'), `${file}: historical attribution`);
  }
}
const sitemap = readFileSync(resolve(dist, 'sitemap.xml'), 'utf8');
const indexedPages = files.filter(file => !['change-request.html', 'team.html'].includes(file));
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.deepEqual(sitemapUrls.sort(), indexedPages.map(file => `https://terranode.ca/${file === 'index.html' ? '' : file}`).sort(), 'Sitemap lists exactly the public indexable pages');
const robots = readFileSync(resolve(dist, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Sitemap: https://terranode.ca/sitemap.xml'), 'Robots file points to sitemap');
assert.ok(!robots.includes('Disallow: /team.html'), 'Crawler can read the team gateway noindex directive');
const structuredData = JSON.parse(pages['index.html'].match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || 'null');
assert.ok(structuredData?.['@graph']?.some(item => item['@type'] === 'Organization' && item.name === 'Terranode Inc.'), 'Verified organization data');
for (const file of ['start.html', 'change-request.html', 'trade-partner.html']) {
  const html = pages[file];
  assert.ok(/<form[^>]+action="https:\/\/docs\.google\.com\/forms\/d\/e\/[^"]+\/formResponse"[^>]+method="post"/.test(html), `${file}: published form destination`);
  assert.ok(html.includes('target="_blank"') && html.includes('rel="noopener"'), `${file}: confirmation opens safely`);
  assert.ok(html.includes('type="submit"') && html.includes('required'), `${file}: usable form`);
}
for (const file of ['index.html', ...projectPages]) {
  for (const route of ['start.html','change-request.html','trade-partner.html']) {
    assert.ok(pages[file].includes('href="'+route+'"'), `${file}: route to ${route}`);
  }
}
assert.ok(!pages['index.html'].includes('assets/welcome-'), 'Homepage uses real photography');
const homepage = pages['index.html'];
assert.ok(homepage.includes('assets/editorial/kitchenHero-2000.jpg'), 'Completed residential-work hero');
assert.ok(homepage.includes('Terranode designs, plans and builds.'), 'Immediate design, planning and construction positioning');
assert.ok(homepage.includes('Selected completed work') && homepage.includes('Shown here as prior project experience'), 'Portfolio presented as prior completed work');
assert.ok(homepage.includes('assets/editorial/kitchenHero-800.jpg 800w') && homepage.includes('assets/editorial/kitchenHero-2000.jpg 2000w'), 'Responsive residential hero');
const filmTag = homepage.match(/<video\s[^>]+>/)?.[0] ?? '';
assert.ok(filmTag.includes('preload="none"') && filmTag.includes('controls') && filmTag.includes('playsinline'), 'Film loads deliberately and exposes native playback controls');
assert.ok(!filmTag.includes('autoplay'), 'Film starts only on visitor intent');
assert.ok(homepage.includes('stairs-in-the-making.vtt') && homepage.includes('Silent'), 'Silent film has descriptive text track and clear labelling');
for (const view of ['room-wide', 'room-detail']) {
  assert.ok(homepage.includes('id="' + view + '"') && homepage.includes('data-room-view="' + view + '"'), 'Both room views and controls are available');
}
assert.ok(homepage.includes('aria-pressed="true"') && homepage.includes('aria-pressed="false"'), 'Room controls expose their selected state');
const closingInvitation = homepage.match(/<section class="closing[^"]*"[\s\S]*?<\/section>/)?.[0] ?? '';
assert.ok(closingInvitation.includes('href="start.html"') && closingInvitation.includes('mailto:info@terranode.ca?subject=Terranode%20project%20enquiry'), 'Closing invitation offers enquiry form and direct email');
for (const p of projects) assert.ok(pages[p.key+'.html'].includes('Shown here as prior project experience'), `${p.key}: clear historical attribution`);
assert.ok(pages['index.html'].includes('id="dipesh-name">Dipesh</h3>') && pages['index.html'].includes('id="manjil-name">Manjil</h3>'), 'Both current people introduced');
assert.ok(pages['index.html'].includes('<p class="person-role">Director of Operations and Project Coordination</p>'), 'Manjil title matches official business card');
assert.ok(pages['index.html'].includes('<p class="person-role">Director of Business Development &amp; Strategy</p>'), 'Dipesh title matches official business card');
for (const p of projects) assert.ok(pages[p.key+'.html'].includes(p.name), `${p.key}: named project page`);
for (const image of sources.images) {
  assert.ok(existsSync(resolve(dist,image.file)), `Source-tracked image missing ${image.file}`);
  assert.ok(image.source_page.startsWith('https://lifebuildcanada.ca/'), 'Documented source page');
  assert.ok(image.source_image.startsWith('https://lifebuildcanada.ca/wp-content/uploads/') || /^https:\/\/drive\.google\.com\/file\/d\/[^/]+\/view$/.test(image.source_image), 'Original photograph source');
}
const css = readFileSync(resolve(dist,'styles.css'),'utf8');
assert.ok(css.includes('prefers-reduced-motion') && css.includes(':focus-visible'), 'Motion and focus support');
assert.ok(css.includes('--clay:#b66a4e') && css.includes('background:var(--clay-action)'), 'Rustic orange in the design system');
function checkAssetBudget(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      checkAssetBudget(path);
    } else if (/\.(jpe?g|png|webp)$/i.test(entry.name)) {
      assert.ok(statSync(path).size < 400000, `Image budget ${path}`);
    } else if (/\.mp4$/i.test(entry.name)) {
      assert.ok(statSync(path).size < 8 * 1024 * 1024, `Film budget ${path}`);
    }
  }
}
checkAssetBudget(resolve(dist, 'assets'));
for (const file of ['script.js', 'form-accessibility.js', 'appearance.js', 'editorial.js']) {
  execFileSync(process.execPath, ['--check', resolve(dist, file)]);
}
const sourceBytes = ['index.html', 'styles.css', 'script.js', 'appearance.js', 'editorial.css', 'editorial.js'].reduce((bytes, file) => bytes + statSync(resolve(dist, file)).size, 0);
assert.ok(sourceBytes < 102400, 'Homepage HTML, shared and editorial CSS and JS under 100 KiB');
console.log(`PASS: eleven pages, cross-page links, responsive assets, three native form routes, historical attribution, deliberate video, room controls, source-tracked photographs, brand and JS syntax. Homepage/shared core: ${sourceBytes} bytes.`);
