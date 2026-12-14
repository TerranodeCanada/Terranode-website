import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const siteRoot = fileURLToPath(new URL('../dist/', import.meta.url));
export const catalogSeed = JSON.parse(readFileSync(new URL('catalog.json', import.meta.url), 'utf8'));
export const validSlug = value => typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) && value.length <= 64;
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const canonical = 'https://terranode.ca/';
const baselineNames = new Set(catalogSeed.map(project => project.slug));
const projectUrl = project => project.slug + '.html';
const src = (photo, width) => photo.variants.find(variant => variant.width >= width) ?? photo.variants.at(-1);
export const cover = project => project.photos.find(photo => photo.id === project.coverId && photo.state === 'cleared');
const isPublishedPhoto = photo => photo.state === 'cleared' && photo.variants?.length > 0;
const photoList = project => project.photos.filter(isPublishedPhoto);
const number = value => Math.min(100, Math.max(0, Number(value) || 0));
const point = pair => pair.map(value => number(value) + '%').join(' ');
const responsiveSizes = '(max-width: 720px) 100vw, (max-width: 1100px) 67vw, 62vw';
const openingSizes = '(max-width: 700px) max(100vw, 75svh), 100vw';
const projectSizes = '(max-width: 700px) 100vw, 85vw';
const glyph = (direction = 1) => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="${direction === -1 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}"/></svg>`;
const arrows = (attribute, label) => [-1, 1].map(direction =>
  `<button type="button" aria-label="${direction === -1 ? 'Previous' : 'Next'} ${label}" ${attribute}="${direction}">${glyph(direction)}</button>`).join('');

function preload(html, photo, sizes) {
  const srcset = photo.variants.map(item => item.file + ' ' + item.width + 'w').join(', ');
  const tag = '<link rel="preload" as="image" imagesrcset="' + escape(srcset) + '" imagesizes="' + sizes + '">';
  if (/<link rel="preload" as="image"[^>]+>/.test(html)) {
    return html.replace(/<link rel="preload" as="image"[^>]+>/, () => tag);
  }
  return html.replace('</head>', () => tag + '</head>');
}

function image(photo, options = {}) {
  const {sizes = responsiveSizes, priority = false, wait = false, classes = 'photo', draggable = true} = options;
  const file = src(photo, 860).file;
  const srcset = photo.variants.map(variant => `${variant.file} ${variant.width}w`).join(', ');
  const attribute = wait ? 'data-wait-' : '';
  return `<img class="${classes}" data-shot="${escape(photo.id)}" ${attribute}src="${escape(file)}" ${attribute}srcset="${escape(srcset)}" sizes="${sizes}" width="${photo.originalWidth}" height="${photo.originalHeight}" alt="${escape(photo.alt)}" style="--point:${point(photo.desktop)};--portrait:${point(photo.mobile)}" ${priority ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${draggable ? '' : ' draggable="false"'}>`;
}

function section(html, name, content) {
  const start = `<!-- catalog:${name} -->`;
  const end = `<!-- /catalog:${name} -->`;
  const first = html.indexOf(start);
  const last = html.indexOf(end, first);
  if (first < 0 || last < 0) throw new Error(`Missing template section ${name}`);
  return html.slice(0, first + start.length) + '\n' + content + '\n' + html.slice(last);
}

function homeOpener(projects) {
  const shots = projects.map((project, index) => image(cover(project), {
    sizes: openingSizes, classes: 'photo slide' + (index === 0 ? ' active' : ''), priority: index === 0, wait: index !== 0
  })).join('');
  const captions = projects.map((project, index) =>
    `<a href="${projectUrl(project)}"${index ? ' hidden' : ''}>${escape(project.title)}<span></span>${escape(project.location.replace(/, Ontario$/, ', ON'))}</a>`).join('');
  return `<section class="hero" aria-label="Featured restaurants">
  <div class="slides">${shots}</div>
  <div class="opener"><p class="label">Restaurant &amp; commercial construction</p>
    <h1 id="hero-title">You already know<br><em>where you’d sit.</em></h1>
    <a class="solid" href="work.html">Explore projects</a>
  </div>
  <div class="hero-base"><div class="location" aria-live="polite">${captions}</div>
    <div class="slide-nav"><div class="counter" aria-hidden="true"><span>01</span><i></i>${String(projects.length).padStart(2,'0')}</div>${arrows('data-slide','restaurant')}</div>
  </div>
</section>`;
}

function projectCard(project, artworkSizes) {
  const img = image(cover(project), {sizes: artworkSizes});
  return `<article class="card" data-group="${project.category}"${project.franchise ? ' data-franchise' : ''}>
  <a href="${projectUrl(project)}">
    <div class="frame">${img}</div>
    <div class="card-line"><h3>${escape(project.title)}</h3><span>${escape(project.location)}</span></div>
    <div class="card-note">${escape(project.kind)}<span class="view-link">View project <span aria-hidden="true">↗</span></span></div>
  </a>
</article>`;
}

function selection(projects) {
  return `<section class="inset selection" aria-labelledby="selection-title">
    <div class="split-title"><h2 id="selection-title">Selected <em>projects.</em></h2><a class="text-link" href="work.html">View all projects</a></div>
    <div class="featured">${projects.map((project,index) => projectCard(project, '(max-width: 700px) 100vw, ' + (index ? '34vw' : '58vw'))).join('\n')}</div>
  </section>`;
}

function residential(project) {
  if (!project) return '';
  return `<section class="home-residence inset" aria-labelledby="residence-title">
  <div class="home-residence-copy"><p class="label">Residential renovations</p>
    <h2 id="residence-title">${escape(project.title)}<em>.</em></h2>
    <p>${escape(project.narrative)}</p>
    <a class="text-link" href="${projectUrl(project)}">See the ${project.slug === 'royal-rouge' ? 'kitchen' : 'project'} <span aria-hidden="true">↗</span></a>
  </div>
  <a class="frame" href="${projectUrl(project)}" aria-label="View ${escape(project.title)}">${image(cover(project))}</a>
</section>`;
}

function workReel(projects) {
  return `<section class="reel" tabindex="0" aria-label="Project photographs" aria-roledescription="carousel"><h1 class="sr">Projects</h1>
  ${projects.map((project,index) => `<article class="plate${index ? '' : ' current'}" data-key="${project.slug}"${index ? ' inert aria-hidden="true"' : ''}>
    <div class="panorama">${image(cover(project),{sizes:'100vw',wait:index > 0,priority:index === 0,draggable:false})}</div>
    <div class="caption"><p class="kicker">${escape(project.kind)} &nbsp; / &nbsp; ${escape(project.location)}</p>
      <h2>${escape(project.title)}</h2><a class="text-link" href="${projectUrl(project)}">View project <span aria-hidden="true">↗</span></a>
    </div></article>`).join('\n')}
  <div class="deck"><a class="archive-toggle" href="#work">Project archive</a>
    <div class="picks" role="group" aria-label="Choose a project">${projects.map((project,index) =>
      `<button data-pick="${index}" aria-label="${escape(project.reference)}" title="${escape(project.reference)}" aria-pressed="${index===0}"><img src="${src(cover(project),540).file}" width="108" height="74" alt="" draggable="false" loading="lazy" fetchpriority="low"></button>`).join('')}</div>
    <div class="slide-nav"><span class="readout">01 / ${String(projects.length).padStart(2,'0')}</span>${arrows('data-move','project')}</div><div class="track"></div>
  </div><span class="sr" id="reel-status" role="status" aria-atomic="true"></span>
</section>`;
}

function gallery(project) {
  const currentCover = cover(project);
  const photos = photoList(project).filter(photo => photo !== currentCover);
  const figure = (photo, priority = false) => `<figure><a class="frame" href="${escape(photo.variants.at(-1).file)}" data-large aria-label="Enlarge photograph. ${escape(photo.alt)}">${image(photo,{priority,sizes:priority?projectSizes:responsiveSizes})}<span aria-hidden="true">Enlarge ↗</span></a>
    <figcaption>${escape(photo.caption || photo.alt)}</figcaption></figure>`;
  return `<section class="project-hero"><div class="project-head"><a href="work.html" class="return text-link">All projects</a><h1 id="project-title">${escape(project.title)}</h1>
    <p>${escape(project.kind)} &nbsp; / &nbsp; ${escape(project.location)}</p></div>${figure(currentCover,true)}</section>
  <section id="scope-title" class="inset narrative"><div><p class="label">${escape(project.role)}</p><p>${escape(project.scope)}</p><a class="text-link" href="start.html?project=${project.slug}">Discuss a similar space</a></div>
  <div><h2>${escape(project.headline)}${project.emphasis ? ' <em>'+escape(project.emphasis)+'</em>' : ''}</h2><p>${escape(project.narrative)}</p></div></section>
  <div id="gallery-title" class="inset photo-essay photos-${photos.length}">${photos.map(photo => figure(photo)).join('\n')}</div>`;
}

function related(project, projects) {
  let index = projects.indexOf(project);
  const previous = projects.at(index - 1);
  const next = projects[(index + 1) % projects.length];
  const same = projects.find(candidate => candidate !== project && candidate !== next && candidate !== previous && candidate.category === project.category)
    ?? projects.find(candidate => candidate !== project && candidate.category === project.category) ?? next;
  const links = [[previous, 'Previous project'], [same, 'Related project'], [next, 'Next project']];
  return `<div class="inset further">${links.map(([item,label]) =>
    `<a href="${projectUrl(item)}"><small>${label}</small>${escape(item.reference)}</a>`).join('')}</div>`;
}

function setMeta(html, kind, key, value) {
  return html.replace(
    `<meta ${kind}="${key}" content="${html.match(new RegExp(`<meta ${kind}="${key}" content="([^"]*)"`))?.[1]}">`,
    () => `<meta ${kind}="${key}" content="${escape(value)}">`);
}

function projectMetadata(html, project, templateSlug) {
  const url = canonical + projectUrl(project);
  const title = project.seo.title || project.title + ' | Terranode';
  const desc = project.seo.description || project.narrative;
  const photo = photoList(project).find(item => item.id === project.seo.share) || cover(project);
  const share = src(photo, 1280);
  const width = share.width;
  const height = share.height || Math.round(width * photo.originalHeight / photo.originalWidth);
  const alt = photo.alt;
  html = preload(html,cover(project),projectSizes);
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
    .replace(`data-page="${templateSlug}"`, `data-page="${project.slug}"`)
    .replaceAll(`start.html?project=${templateSlug}`, `start.html?project=${project.slug}`);
  for (const [key,value] of Object.entries({title, description:desc, url, image:canonical+share.file,
    'image:secure_url':canonical+share.file, 'image:type': share.file.endsWith('.jpg') ? 'image/jpeg' : 'image/webp',
    'image:alt':alt, 'image:width':width, 'image:height':height})) html = setMeta(html,'property','og:'+key,value);
  for (const [key,value] of Object.entries({description:desc,'twitter:title':title,'twitter:description':desc,
    'twitter:image':canonical+share.file,'twitter:image:alt':alt})) html = setMeta(html,'name',key,value);
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, before, json, after) => {
    const doc = JSON.parse(json);
    const page = doc['@graph'].find(item => item['@id']?.endsWith('#page'));
    if (page) {
      Object.assign(page, {'@id':url+'#page',url,name:title,description:desc,
        primaryImageOfPage:{'@type':'ImageObject',contentUrl:canonical+share.file,description:alt}});
    }
    return before + JSON.stringify(doc).replace(/</g,'\\u003c') + after;
  });
  return html;
}

export function renderCatalog(projects, dir = siteRoot) {
  if (!projects.length) throw new Error('A portfolio needs at least one project.');
  const files = new Map();
  const read = file => readFileSync(join(dir,file),'utf8');
  const byPlacement = name => projects.filter(project => project.placement === name).sort((a,b) => a.rank-b.rank);
  let home = read('index.html');
  const opening = byPlacement('hero');
  // Atithi has a second editorial placement. Its archive cover remains independent.
  const atithi = projects.find(p => p.slug === 'atithi' && p.placement === 'selected');
  const entry = atithi && photoList(atithi).find(p => p.id === 'door');
  if (entry && opening.length) opening.splice(1, 0, {...atithi, coverId: entry.id});
  const select = byPlacement('selected');
  home = preload(home,cover(opening[0] || projects[0]),openingSizes);
  home = home.replace(/("primaryImageOfPage":\{"@type":"ImageObject","contentUrl":")[^"]+(","description":")[^"]*"/,
    (_, before, divider) => {
      const art = cover(opening[0] || projects[0]);
      return before + canonical + art.variants.at(-1).file + divider + JSON.stringify(art.alt).slice(1,-1).replace(/</g,'\\u003c') + '"';
    });
  home = section(home,'home-opening',homeOpener(opening.length ? opening : projects.slice(0,1)));
  home = section(home,'home-selection',selection(select.length ? select : projects.filter(p => p.placement !== 'hero').slice(0,3)));
  files.set('index.html',section(home,'home-residential',residential(byPlacement('residential')[0])));
  let work = section(read('work.html'),'work-reel',workReel(projects));
  work = section(work,'work-grid',projects.map(project => projectCard(project,'(max-width: 700px) 100vw, 48vw')).join('\n'));
  files.set('work.html',work.replace(/(<div id="result-count" class="tally" role="status">)\d+ projects/, (_, start) => start + projects.length + ' projects'));
  files.set('start.html',section(read('start.html'),'references',projects.map(project =>
    `<option value="${escape(project.reference)}" data-id="${project.slug}"></option>`).join('\n')));
  for (const project of projects) {
    const own = projectUrl(project);
    const templateSlug = baselineNames.has(project.slug) ? project.slug : 'atithi';
    const template = read(templateSlug + '.html');
    const page = section(section(template,'project-gallery',gallery(project)),'related-projects',related(project,projects));
    files.set(own,projectMetadata(page,project,templateSlug));
  }
  const sitemap = read('sitemap.xml').replace(/<\/urlset>/, projects
    .filter(p => !baselineNames.has(p.slug))
    .map(project => `  <url><loc>${canonical}${projectUrl(project)}</loc></url>\n`).join('') + '</urlset>');
  files.set('sitemap.xml',sitemap);
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [file, html] of renderCatalog(catalogSeed)) {
    const target = join(siteRoot, file);
    if (!process.argv.includes('--check')) writeFileSync(target, html);
    else if (!existsSync(target) || readFileSync(target,'utf8') !== html)
      throw new Error('Regenerate ' + file + ' with node site/render.mjs');
  }
}
