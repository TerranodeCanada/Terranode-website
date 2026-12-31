import { counterEdition, journey, portraitSource } from './counter-journeys.mjs';
import { bluegrassEdition, bluegrassHeroSizes, bluegrassStory } from './bluegrass.mjs';
import { continuation, collectionOrder, projectCover, companion, galleryFeature, galleryPhoto, menuPhoto, displayTitle, tourName, folioIcon, storyPairs, opening as projectOpening, views as viewChoices, folioSize, catalogTools } from './collection.mjs';
import { andeEdition, andeHeroSizes, andeStory } from './ande-ka-funda.mjs';
import { applyInterface } from './interface.mjs';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectPath, projectFile, oldAddresses, redirectPage, residentialIdentity } from './project-paths.mjs';
import { studies } from '../dist/counter-studies.js';
import { homeFeatures, chapterLinks, homeChapter, cubeIcon, arrows as homeArrow } from './home.mjs';
import { windsorStory } from './windsor.mjs';
import { services as serviceList } from './services.mjs';
import { serviceAssignments, renderServicePages } from './service-pages.mjs';
import { markhamStory } from './markham.mjs';
import { jimmyStory } from './jimmy.mjs';
import { houseWalk } from './house-walk.mjs';
import { pickeringStory } from './pickering.mjs';
import { royalStory, royalHeroSizes } from './royal-rouge.mjs';
import { forPhotos } from './restaurant-stories.mjs';
import { restaurantExperience, restaurantHeroSizes } from './restaurant-experience.mjs';
import { jayExperience } from './jay-bhavani.mjs';
import { cityFor, jvHeroSizes, stories as jayRooms } from './jv-stories.mjs';
import { subwayEdition, subwayHeroSizes, subwayStory } from './subway.mjs';
import { chicknvilleStory } from './chicknville.mjs';
import { londonStory } from './london.mjs';
import { atithiHero, atithiHeroSizes, atithiStory } from './atithi.mjs';
import { spiceEdition, spiceHeroSizes, spiceStory } from './spice-bar.mjs';
import { rajuEdition, rajuHeroSizes, rajuStory } from './raju-omlet.mjs';
import { jayEtobicokeEdition } from './jay-etobicoke.mjs';
import { bostonEdition, bostonStory, bostonHeroSizes } from './boston.mjs';
import { hamiltonStory } from './jay-hamilton.mjs';
import { uxbridgeStory } from './uxbridge.mjs';
import { jabbarEdition, jabbarHeroSizes, jabbarStory } from './jabbar.mjs';

export const siteRoot = fileURLToPath(new URL('../dist/', import.meta.url));
export const catalogSeed = JSON.parse(readFileSync(new URL('catalog.json', import.meta.url), 'utf8')).map(residentialIdentity);
// The private editor's initial project records also contain internal provenance. A reviewed
// Drive release stores only its approved public image and project fields in this optional file.
const editionFile = new URL('edition.json', import.meta.url);
// Keep individual stories separate from the shared Studio export. The export
// still controls project placement and the homepage cover. A later Studio
// edition with its own story layout takes precedence over this feature.
function readPublicEdition() {
  if (!existsSync(editionFile)) return catalogSeed;
  const additional = JSON.parse(readFileSync(new URL('restaurant-photos.json',import.meta.url),'utf8'));
  const projects = JSON.parse(readFileSync(editionFile, 'utf8'));
  const stories = ['markham', 'chicknville', 'jay-windsor', 'royal-rouge', 'pickering', 'jimmy', 'atithi', 'jay-hamilton', 'brampton', 'maine', 'turnstone'].map(name =>
    JSON.parse(readFileSync(new URL(name + '.json', import.meta.url), 'utf8')));
  // Turnstone has no Studio record yet. Let Studio take over placement when it does.
  if (!projects.some(p => p.slug === 'turnstone-node')) projects.push(stories.find(p => p.slug === 'turnstone-node'));
  return projects.map(project => {
    if (project.slug === 'residential-addition-and-basement' && !project.storyLayout) return bluegrassEdition(project);
    if (project.slug === 'subway' && !project.storyLayout) return subwayEdition(project);
    if (project.slug === 'ande-ka-funda-mississauga' && !project.storyLayout) return andeEdition(project);
    if (project.slug === 'boston-pizza-warden' && !project.storyLayout) return bostonEdition(project);
    if (project.slug === 'jabbarbhai-biriyani' && !project.storyLayout) return jabbarEdition(project);
    if (project.slug === 'jay-etobicoke' && !project.storyLayout) return jayEtobicokeEdition(project);
    if (project.slug === 'raju-omlet' && !project.storyLayout) return rajuEdition(project);
    if (project.slug === 'spice-bar' && !project.storyLayout) return spiceEdition(project);
    const added = {'karnavati': additional.ka, 'raju-omlet-kitchener': additional.rk}[project.slug];
    if (added && !project.storyLayout) {
      const known = new Set(project.photos.map(p=>p.id));
      return {...project,photos:[...project.photos,...added.filter(p=>!known.has(p.id))]};
    }
    const story = stories.find(record => record.slug === project.slug);
    if (!story || (project.storyLayout && !(project.slug === 'jimmy-johns' && project.storyLayout === 'windsor'))) return project;
    const page = { ...project, ...story };
    // Keep the original Studio search terms on the Services page.
    if (story.storyLayout === 'chicknville') page.serviceEntry = project;
    return page;
  });
}
export const publicEdition = readPublicEdition().map(residentialIdentity).map(counterEdition);
export const validSlug = value => typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) && value.length <= 64;
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const canonical = 'https://terranode.ca/';
const projectUrl = project => projectPath(project.slug);
const src = (photo, width) => photo.variants.find(variant => variant.width >= width) ?? photo.variants.at(-1);
export const cover = project => project?.photos.find(photo => photo.id === project.coverId && photo.state === 'cleared');
const isPublishedPhoto = photo => photo.state === 'cleared' && photo.variants?.length > 0;
export const homePhoto = project => project?.photos.find(p => p.id===project.homeId && isPublishedPhoto(p)) || cover(project);
export const photoList = project => project.photos.filter(p => isPublishedPhoto(p) && (!p.homeOnly || p.id===project.coverId));
const categoryLabel = key => ({
  restaurants:'Restaurants', franchise:'Franchise', residential:'Residential', commercial:'Commercial',
  hospitality:'Hospitality', retail:'Retail', institutional:'Institutional', other:'Other'
})[key] || key.replace(/-/g,' ').replace(/^./, letter=>letter.toUpperCase());
// Keep editorial order within each collection, including future Studio releases.
const sector = p => p.category === 'residential' ? 'residential' : 'commercial';
const commercialFirst = (a,b) => Number(sector(a)==='residential') - Number(sector(b)==='residential');
// Keep the archive's composition independent of the home carousel and the
// opening frame of a build sequence. A replacement must belong to this story.
export function archiveCover(project) {
  const { archiveId, archivePhoto } = project;
  const photos = archivePhoto ? [archivePhoto, ...photoList(project)] : photoList(project);
  return (archiveId && photos.find(p => p.id === archiveId && isPublishedPhoto(p) && !p.video)) || cover(project);
}
export const listingCover=project=>projectCover(project) || archiveCover(project);
const thumbnail = project => {
  const image = listingCover(project);
  return image ? src(image,160).file : '';
};
const projectName = project => {
  const city = project.location?.split(',')[0];
  return city && project.title.endsWith(', '+city) ? project.title.slice(0,-city.length-2) : project.title;
};
const projectType = project => [project.kind, project.location].filter(Boolean).map(escape).join(' &nbsp; / &nbsp; ');
// The menu and the filtered gallery share the same public, ordered catalog.
// The menu portrait has its own crop. When the tour is the fallback,
// carry across its portrait focus as well.
function menuImages(shot,focus) {
  if (!shot) return {};
  return {
    preview:src(shot,1280).file, large:src(shot,1720).file,
    tile:src(shot,540).file, thumb:src(shot,160).file,
    point:point(focus || shot.mobile || shot.desktop || [50,50])
  };
}
// Service links stay in the HTML. Only attach photographs and trade keywords
// from the published edition, so a retired image also leaves the menu.
function serviceMenu(projects) {
  return serviceList.map(service=>{
    const [slug,id]=service.menu?.photo || [service.hero];
    const project=projects.find(p=>p.slug===slug);
    const shot=project?.photos.find(p=>p.id===(id || project.coverId) && isPublishedPhoto(p));
    return {
      slug:service.id, detail:service.menu?.detail || '', heading:service.menu?.heading,
      terms:[service.terms,...service.scope.map(([title])=>title)].join(' '),
      ...(shot && {location:[tourName(project),project.location?.split(',')[0]].filter(Boolean).join(', '),...menuImages(shot,service.menu?.focus)})
    };
  });
}
function projectFacet(project, services=[], frame) {
  const shot = menuPhoto(project) || frame?.image || listingCover(project);
  return {
    slug:project.slug, path:projectUrl(project), reference:project.reference, category:project.category, franchise:project.franchise,
    location:project.location, services:services.map(s=>s.id), cover:thumbnail(project),
    name:tourName(project), kind:project.kind,
    ...menuImages(shot,frame && shot===frame.image ? frame.focus.slice(2) : undefined)
  };
}
// Only a verified location belongs on a project photo. Never substitute alt text.
const locationLabel = project => escape(project.location?.trim() || '');
const number = value => Math.min(100, Math.max(0, Number(value) || 0));
const point = pair => pair.map(value => number(value) + '%').join(' ');
const responsiveSizes = '(max-width: 720px) 100vw, (max-width: 1100px) 67vw, 62vw';
const openingSizes = '(max-width: 540px) max(100vw, min(68svh, 580px)), (max-aspect-ratio: 1/1) max(100vw, 92svh), 100vw';
// Keep a photographic fallback for other catalog shots and older browsers.
function heroSource(photo, sizes) {
  if (photo.id === 'rr-foyer' && sizes === royalHeroSizes) {
    return [960,1440,1920,2400].map(w => `assets/stories/rr-entrance-${w}.avif ${w}w`).join(', ');
  }
  return sizes === openingSizes && photo.id === 'room-bfa29d3328ab'
    ? [540,860,1280,1600,2000].map(w => `assets/stories/${photo.id}-${w}.avif ${w}w`).join(', ') : '';
}
const projectSizes = '(max-width: 700px) 100vw, 85vw';
const glyph = (direction = 1) => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="${direction === -1 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}"/></svg>`;
const arrows = (attribute, label) => [-1, 1].map(direction =>
  `<button type="button" aria-label="${direction === -1 ? 'Previous' : 'Next'} ${label}" ${attribute}="${direction}">${glyph(direction)}</button>`).join('');

const phoneEntrance='assets/stories/rr-entrance-portrait.avif';
function preload(html, photo, sizes) {
  const srcset = photo.variants.map(item => item.file + ' ' + item.width + 'w').join(', ');
  const avif = heroSource(photo,sizes);
  const phone=avif && sizes===royalHeroSizes;
  const prefix=phone ? `<link rel="preload" as="image" fetchpriority="high" type="image/avif" media="(max-width:480px)" href="${phoneEntrance}">` : '';
  const tag = prefix+'<link rel="preload" as="image" fetchpriority="high" '+(phone?'media="(min-width:480.01px)" ':'')+(avif ? 'type="image/avif" ' : '')+'imagesrcset="' + escape(avif || srcset) + '" imagesizes="' + sizes + '">';
  return html.replace(/<link rel="preload" as="image"[^>]+>/g,'')
    .replace(/<meta name="viewport"[^>]+>/, viewport => viewport + tag);
}

function image(photo, options = {}) {
  const {sizes = responsiveSizes, priority = false, wait = false, classes = 'photo', draggable = true, decoding = 'async'} = options;
  const file = src(photo, 860).file;
  // Full-width homepage spreads set their own focal points. Skip tiny thumbnails.
  const candidates = options.framed ? photo.variants.filter(v=>v.width>=320) : photo.variants;
  const srcset = candidates.map(variant => `${variant.file} ${variant.width}w`).join(', ');
  const attribute = wait ? 'data-wait-' : '';
  const tag = `<img class="${classes}" data-shot="${escape(photo.id)}"${options.counter ? ` data-counter="${escape(options.counter)}"` : ''} ${attribute}src="${escape(file)}" ${attribute}srcset="${escape(srcset)}" sizes="${sizes}" width="${photo.originalWidth}" height="${photo.originalHeight}" alt="${escape(photo.alt)}" ${options.framed?'':`style="--point:${point(photo.desktop)};--portrait:${point(photo.mobile)}" `}${priority ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="${escape(decoding)}"${draggable ? '' : ' draggable="false"'}>`;
  // The crane photo expands to full width as the home tour opens. Load its
  // large source on selection only, from either homepage entry point.
  if (wait && options.counter === 'markham-home-renovation' && photo.id === 'alai-boom') {
    return `<picture><source type="image/avif" media="(min-width: 1060px), (min-width: 650px) and (min-resolution: 1.5dppx), (min-resolution: 2.5dppx)" data-hd="assets/stories/alai-boom-2016.avif">${tag}</picture>`;
  }
  const avif = priority && heroSource(photo,sizes);
  const portrait = avif && sizes===royalHeroSizes ? `<source type="image/avif" media="(max-width:480px)" srcset="${phoneEntrance}">` : '';
  return avif ? `<picture>${portrait}<source type="image/avif" srcset="${avif}" sizes="${sizes}">${tag}</picture>` : tag;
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
  const keys = projects.map(p => studies[p.slug]?.shot === homePhoto(p)?.id ? p.slug : '');
  const first = keys.find(Boolean);
  const entry = studies[first];
  const shots = projects.map((project, index) => image(homePhoto(project), {
    counter: keys[index], sizes: openingSizes, classes: 'photo slide' + (index === 0 ? ' active' : ''), priority: index === 0, wait: index !== 0
  })).join('');
  const captions = projects.map((p,index) => {
    const info=studies[keys[index]];
    return `<a href="${projectUrl(p)}"${index?' hidden':''} aria-label="View ${escape(info?.name||p.title)} project in ${escape(info?.city||p.location)}"><strong>${escape(info?.name||p.title)}</strong>${homeArrow}</a>`;
  }).join('');
  const modelLink = entry ? `<a class="model-link" href="#detail"${keys[0]?'':' hidden'} aria-label="Explore ${escape(entry.name)} in 3D">${cubeIcon}<span>Explore in 3D</span></a>` : '';
  return `<div class="sequence">
<section class="hero" aria-label="Featured projects" aria-roledescription="carousel">
  <div class="slides">${shots}</div>
  <div class="opener">
    <p class="label">Design &amp; construction <span>/</span> Ontario</p>
    <h1 id="hero-title">Keep <em>becoming.</em></h1>
    <p class="purpose">We build restaurants, retail spaces and homes across Ontario.</p>
    <div class="hero-links">${modelLink}<div class="location" aria-live="polite" aria-atomic="true">${captions}</div></div>
  </div>
  <div class="hero-base">
    ${chapterLinks(projects,escape)}
    <div class="slide-nav">
      <div class="counter" aria-hidden="true"><span>01</span><i></i>${String(projects.length).padStart(2,'0')}</div>
      ${arrows('data-slide','project')}
    </div>
  </div>
</section>
${entry ? counterStudy(first, !keys[0]) : ''}
</div>`;
}

function counterStudy(key, hidden) {
  const info = studies[key];
  return `<section class="study"${hidden ? ' hidden' : ''} id="detail" aria-labelledby="detail-title" tabindex="-1">
  <div class="maquette">
    <div class="model-view">
      <img class="model-still" hidden data-poster="${info.poster}" width="1440" height="1100" loading="lazy" alt="${escape(info.name)} ${escape(info.city)} in 3D. ${escape(info.alt)}">
      <noscript><img class="counter-poster" src="${info.poster}" width="1440" height="1100" loading="lazy" alt="${escape(info.name)} ${escape(info.city)} in 3D. ${escape(info.alt)}"></noscript>
    </div>
    <div class="model-bar" hidden>
      <button type="button" data-turn="-1" aria-label="Rotate model left">${glyph(-1)}</button>
      <span>Drag to rotate</span><button type="button" data-turn="1" aria-label="Rotate model right">${glyph(1)}</button>
      <button type="button" class="kitchen" aria-pressed="false">Kitchen view</button>
      <button type="button" class="unpack" aria-pressed="false">Separate layers</button>
    </div>
  </div>
  <div class="study-copy">
    <p class="label">${escape(info.name)} &nbsp; / &nbsp; ${escape(info.city)}, ON</p>
    <h2 id="detail-title">${escape(info.title[0])}<br><em>${escape(info.title[1])}</em></h2>
    <p>${escape(info.copy)}</p>
    <a class="text-link project-story" href="${projectPath(key)}">Follow the build ↗</a>
    <a class="text-link project-call" href="start.html?call=1&amp;project=${projectPath(key)}">Request a call</a>
  </div>
</section>`;
}


function featureMedia(views, modelLabel = '3D model') {
  // The lightbox includes the video posters and any virtual staging.
  const photos = views.filter(p => !p.video && !p.staged && p.view !== 'staged').length;
  const videos = views.filter(p => p.video).length;
  return photos + (photos === 1 ? ' photo' : ' photos') + ' · ' +
    videos + (videos === 1 ? ' video' : ' videos') + ' · ' + modelLabel;
}

function projectCard(project, artworkSizes, services = [], { onHome = false, feature, number, priority = false } = {}) {
  const picture = onHome ? homePhoto(project) : listingCover(project);
  const print = onHome ? null : galleryPhoto(project);
  const alternate = print && picture && print.id !== picture.id;
  const plate = alternate ? image(print, {sizes:artworkSizes,priority,classes:'photo pf-print'}) : '';
  const art = picture ? image(picture, {sizes:artworkSizes, priority, wait:alternate,classes:alternate?'photo pf-album':'photo'}) : `<p class="card-summary">${escape(project.narrative)}</p>`;
  const views = photoList(project);
  const count = views.length;
  const media = project.storyLayout==='dining' ? views.some(v=>v.video)?featureMedia(views):count+' images · 3D model' :
    project.storyLayout === 'houseWalk' ? count + ' views · 3D build' :
    project.storyLayout === 'windsor' ? count + ' photos · 3 films' :
    project.storyLayout === 'royalRouge' ? featureMedia(views,'2 studies in 3D') :
    ['chicknville','jayWindsor','pickering','jimmy'].includes(project.storyLayout) ? featureMedia(views) :
    project.storyLayout === 'markham' ? count + ' views · Film · 2 studies in 3D' :
    project.storyLayout === 'subway' ? count + ' photos · Scroll film · 3D studies' :
    project.storyLayout === 'atithi' ? count + ' photos · Lightbox study' :
    project.storyLayout === 'bluegrass' ? count + ' views · 2 films · 3D study' :
    project.storyLayout === 'ande' ? count + ' photos · Film · 3D study' :
    project.storyLayout === 'spiceBar' ? count + ' photos · 3D studio' :
    project.storyLayout === 'rajuEtobicoke' ? count + ' photos · 3D walkthrough' :
    project.storyLayout === 'jayEtobicoke' ? count + ' photos · 3D room' :
    project.storyLayout === 'brampton' ? count + ' photos · Film · 3D build' :
    project.storyLayout === 'boston' ? count + ' images · Film · 2 studies in 3D' :
    project.storyLayout === 'jayHamilton' ? count + ' photos · Film · 3D counters' :
    project.storyLayout === 'uxbridge' ? count + ' photos · 3D build' :
    project.storyLayout === 'jabbar' ? count + ' photos · 3D assembly' :
    count ? count + (count === 1 ? ' photograph' : ' photographs') : 'Project overview';
  const city = project.location.split(',')[0];
  const title = projectName(project);
  if (onHome) {
    const names = {'chicknville-windsor':'Chick’n Ville'};
    const detail = {'jimmy-johns':'Opening night', 'boston-pizza-warden':'Dining room refit', 'chicknville-windsor':'Kitchen & dining room', 'jabbarbhai-biriyani':'Storefront & interior', 'subway':'Franchise fit-out', 'markham-home-renovation':'Backlit stone'};
    return `<article class="card" data-key="${project.slug}"><a href="${projectUrl(project)}"><div class="frame">${art}</div><div class="card-line"><h3>${escape(names[project.slug] || title)}</h3><b aria-hidden="true">↗</b></div><div class="card-note">${escape([detail[project.slug] || project.kind,city && !title.startsWith(city)?city:''].filter(Boolean).join(' · '))}</div></a></article>`;
  }
  const build = feature ? image({...feature.build,alt:''},{sizes:artworkSizes,wait:true,classes:'pf-build'})
    .replace('data-shot=','aria-hidden="true" data-construction=') : '';
  const finished = art + plate + companion(project,image);
  const scene = build ? `<div class="pf-leaf pf-final"><div class="pf-shot">${finished}</div></div>
      <div class="pf-leaf pf-sitework" aria-hidden="true"><div class="pf-shot">${build}</div></div>
      <span class="pf-legend pf-early" aria-hidden="true">On site</span><span class="pf-legend pf-late" aria-hidden="true">Finished</span>
      <span class="pf-meter" aria-hidden="true"></span>` : finished;
  const short = displayTitle(project);
  const galleryLabel = short === title ? `<h3>${escape(title)}</h3>` :
    `<div class="pf-album-label"><h3>${escape(title)}</h3></div><span class="pf-short" aria-hidden="true">${escape(short)}</span>`;
  return `<article class="card" data-key="${project.slug}"${feature?' data-feature':''} data-group="${escape(project.category)}" data-location="${escape(project.location)}" data-services="${escape(services.map(s=>s.id).join(' '))}"${project.franchise ? ' data-franchise' : ''}>
  <a href="${projectUrl(project)}">
    <div class="frame${picture ? '' : ' summary-frame'}">${scene}</div>
    <div class="card-line">${galleryLabel}
      <span class="pf-city"><span class="pf-number" aria-hidden="true">${String(number).padStart(2,'0')}</span>${escape(city)}${project.kind==='Basement renovation'?' <span class="pf-kind">· Basement</span>':''}</span>${folioIcon('open')}
      ${feature?`<span class="pf-thread">${escape(feature.caption)}</span>`:''}</div>
    <div class="card-note">${escape(project.storyType || project.kind)}<span class="view-link">${media} <span aria-hidden="true">↗</span></span></div>
  </a>
  ${studyLink(project)}
</article>`;
}

function studyLink(project) {
  const key = project.slug;
  const counter = project.placement==='hero' && studies[key] && studies[key].shot===homePhoto(project)?.id;
  const light = key==='atithi' && project.placement==='archive' && photoList(project).some(p=>p.compare==='after') && photoList(project).some(p=>p.compare==='before');
  if (!counter && !light) return '';
  const london=key==='mr-puffs-london'&&storyPairs([project]).length;
  const target = london ? 'projects?node=mr-puffs&amp;study=1' : light ? 'index.html#approach' : key==='raju-omlet' ? 'raju-omlet-etobicoke#light-studio' : 'index.html?counter='+key+'#detail';
  const text = london ? '3D pendants' : counter ? '3D counter' : 'Light study';
  return `<a class="study-link" href="${target}" aria-label="${text} for ${escape(project.reference)}">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7zm0 20V12M3 7l9 5 9-5"/></svg>${text}</a>`;
}

function workGrid(projects, services) {
  return ['commercial','residential'].map(key => {
    const group = projects.filter(p => sector(p) === key);
    if (!group.length) return '';
    const cards = group.map(p => {
      const feature=galleryFeature(p);
      const sizes = feature?'(max-width: 720px) max(90vw, 100svh), 90vw':'(max-width:720px) 125vw, 57vw';
      return projectCard(p, sizes, services.get(p.slug), {feature,number:projects.indexOf(p)+1});
    });
    return `<h2 class="sector" data-sector="${key}">${categoryLabel(key)} <span>${group.length} ${group.length===1?'project':'projects'}</span></h2>\n${cards.join('\n')}`;
  }).join('\n');
}

function workReel(projects) {
  return `<section class="reel" tabindex="0" aria-label="Project photographs" aria-roledescription="carousel">
  ${projects.map((project,index) => {
    const shot=listingCover(project);
    const name=escape(projectName(project)),short=escape(displayTitle(project));
    const heading=short===name?`<h2>${name}</h2>`:`<div class="pf-album-label"><h2>${name}</h2></div><span class="pf-short" aria-hidden="true">${short}</span>`;
    return `<article class="plate${index ? '' : ' current'}" data-key="${project.slug}"${index ? ' inert aria-hidden="true"' : ''}>
    <div class="panorama${shot ? '' : ' text-panorama'}">${shot ? image(shot,{sizes:'max(100vw, '+Math.round(100*shot.originalWidth/shot.originalHeight)+'svh)',wait:true,draggable:false})+companion(project,image) : ''}</div>
    <div class="caption"><p class="kicker">${locationLabel(project)}</p>
      ${heading}${shot ? '' : '<p class="reel-summary">'+escape(project.narrative)+'</p>'}<a class="text-link" href="${projectUrl(project)}">View project <span aria-hidden="true">↗</span></a>
    </div></article>`;
  }).join('\n')}
  <div class="deck"><a class="archive-toggle" href="#work">Browse ${projects.length} ${projects.length===1?'project':'projects'}</a>
    <div class="picks" role="group" aria-label="Choose a project">${projects.map((project,index) =>
      `<button data-pick="${index}" aria-label="${escape(project.reference)}" title="${escape(project.reference)}" aria-pressed="${index===0}">${thumbnail(project) ? `<img src="${thumbnail(project)}" width="108" height="74" alt="" draggable="false" loading="lazy" fetchpriority="low">` : `<span class="pick-title" aria-hidden="true">${escape(projectName(project))}</span>`}</button>`).join('')}</div>
    <div class="slide-nav"><span class="readout">01 / ${String(projects.length).padStart(2,'0')}</span>${arrows('data-move','project')}</div><div class="track"></div>
  </div><span class="sr" id="reel-status" role="status" aria-atomic="true"></span>
</section>`;
}

// Archive covers stay on the cards. The order of the photographs drives both
// the printed page and the keyboard / swipe sequence in the full-screen viewer.
function chapterGallery(project, services, projects) {
  const photos = photoList(project);
  if (project.storyLayout === 'boston') return bostonStory(project, photos, { image, escape });
  const scope = projectScope(project, services);
  if (project.storyLayout === 'houseWalk') return houseWalk(project, photos, {image, escape}) + scope;
  if (project.storyLayout === 'bluegrass') return bluegrassStory(project, photos, { image, escape }) + scope;
  if (project.storyLayout === 'ande') return andeStory(project, photos, { image, escape }) + scope;
  if (project.storyLayout === 'subway') return subwayStory(project, photos, { image, escape }) + scope;
  if (cityFor[project.storyLayout]) {
    const rooms = Object.fromEntries(projects.filter(p=>cityFor[p.previousLayout||p.storyLayout]).map(p=>{
      const id = cityFor[p.previousLayout||p.storyLayout];
      return [id, { href: projectUrl(p), opening: p.folio?cover(p):photoList(p)[jayRooms[id].start] }];
    }));
    return jayExperience(project, photos, { image, escape, glyph, scope, rooms });
  }
  if (project.storyLayout === 'jayHamilton') return hamiltonStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'uxbridge') return uxbridgeStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'jabbar') return jabbarStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'rajuEtobicoke') return rajuStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'spiceBar') return spiceStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'atithi') return atithiStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'jimmy') return jimmyStory(project, photos, { image, escape, glyph }) + scope;
  if (project.storyLayout === 'pickering') {
    return pickeringStory(project, photos, { image, escape, glyph }) + scope;
  }
  if (project.storyLayout === 'royalRouge') {
    return royalStory(project, photos, { image, escape, glyph }) + scope;
  }
  if (project.storyLayout === 'chicknville') {
    return chicknvilleStory(project, photos, { image, escape, glyph }) + scope;
  }
  if (project.storyLayout === 'windsor' && typeof windsorStory === 'function') {
    return windsorStory(project, photos, { image, escape, glyph }) + scope;
  }
  if (project.storyLayout === 'markham' && typeof markhamStory === 'function') {
    return markhamStory(project, photos, { image, escape, glyph }) + scope;
  }
  if (project.storyLayout === 'london' && typeof londonStory === 'function') {
    return londonStory(project, photos, { image, escape, glyph }) + scope;
  }
  const groups = [];
  for (const photo of photos) {
    if (groups.at(-1)?.title !== photo.chapter) groups.push({title:photo.chapter, images:[]});
    groups.at(-1).images.push(photo);
  }
  const numberFor = index => String(index+1).padStart(2,'0');
  const links = groups.map(({title},i) =>
    `<a href="#chapter-${i+1}"${i ? '' : ' aria-current="location"'}><span>${numberFor(i)}</span> ${escape(title)}</a>`).join('');
  const figure = (photo, wide) => {
    const ratio = (photo.originalWidth / photo.originalHeight).toFixed(4);
    const sizes = wide ? '(max-width:700px) 100vw, 76vw' : '(max-width:700px) 100vw, 52vw';
    return `<figure id="photo-${escape(photo.id)}" style="--ratio:${ratio}"${wide?' class="solo"':''}>
    <a class="frame" href="${escape(photo.variants.at(-1).file)}" data-large data-stage="${escape(photo.chapter)}" aria-label="Enlarge ${photo.rendering?'image':'photograph'}. ${escape(photo.alt)}">${image(photo,{sizes,priority:photo===photos[0]})}<span aria-hidden="true">↗</span></a>
    <figcaption><span data-caption>${locationLabel(project)}</span></figcaption></figure>`;
  };
  const sections = groups.map(({title, images},i) => {
    const rows = [];
    for (let j=0;j<images.length;j+=2) {
      const pair=images.slice(j,j+2);
      rows.push(`<div class="story-row">${pair.map(p=>figure(p,pair.length===1)).join('')}</div>`);
    }
    return `<section id="chapter-${i+1}" class="chapter" tabindex="-1" aria-label="${escape(title)}">${rows.join('\n')}</section>`;
  });
  return `<header class="story-head inset">
    <div class="story-top"><a href="projects" class="return">${glyph(-1)} All projects</a><p>${projectType(project)}</p></div>
    <h1 id="project-title">${escape(project.title)}</h1>
  </header>
  <div class="inset story" id="gallery-title">
    <nav class="chapters" aria-label="Photograph chapters">${links}<a href="#scope-title">Scope ↓</a></nav>
    ${sections.join('\n')}
  </div>
  ${scope}`;
}

function projectScope(project, services) {
  const relatedServices = services.map(s=>`<a href="${escape(s.href)}">${escape(s.name)}</a>`).join('');
  return `<section id="scope-title" class="inset narrative"><div><p class="label">Project scope</p><p>${escape(project.scope)}</p><a class="text-link" href="start.html?project=${project.slug}">Discuss a similar space</a></div>
  <div><h2>${escape(project.headline)}${project.emphasis?' <em>'+escape(project.emphasis)+'</em>':''}</h2><p>${escape(project.narrative)}</p>
  ${relatedServices?'<nav class="project-services" aria-label="Related services">'+relatedServices+'</nav>':''}</div></section>`;
}

function comparison(project) {
  if (!project) return '';
  const pair = ['before','after'].map(stage=>photoList(project).find(photo=>photo.compare===stage));
  if (!pair.every(Boolean)) return '';
  const views = pair.map((photo,i)=>`<figure id="${i ? 'room-detail':'room-wide'}"${i?' class="chosen"':''}>${image(photo, {sizes:'(max-width:700px) 100vw, 57vw'})}<figcaption>${locationLabel(project)}</figcaption></figure>`);
  return `<section class="inset closer" aria-labelledby="room-title"><div><p class="label">${escape(project.title)} &nbsp; / &nbsp; ${escape(project.location.split(',')[0])}</p>
  <h2 id="room-title">Behind <em>the glow.</em></h2><p>The light panel sits squarely above the bench. The electrician needed its centreline before the millworker fitted the first slat.</p>
  <div class="switch" role="group" aria-label="Compare the wall installation"><button data-pair="0" aria-controls="room-wide" aria-pressed="false">Before</button><button data-pair="1" aria-controls="room-detail" aria-pressed="true">After</button></div>
  <a class="text-link" href="${projectUrl(project)}">Explore ${escape(project.title)} ↗</a></div>
  <div class="light-study"><div class="pair">${views.join('')}</div></div></section>`;
}

function gallery(project, services = [], projects = []) {
  const ordered = photoList(project);
  if (ordered.length && ordered.every(p=>p.chapter)) return chapterGallery(project, services, projects);
  const currentCover = cover(project);
  const photos = photoList(project).filter(photo => photo !== currentCover);
  const figure = (photo, priority = false) => {
    return `<figure id="photo-${escape(photo.id)}"><a class="frame" href="${escape(photo.variants.at(-1).file)}" data-large aria-label="Enlarge photograph. ${escape(photo.alt)}">${image(photo,{priority,sizes:priority?projectSizes:responsiveSizes})}<span aria-hidden="true">Enlarge ↗</span></a>
    <figcaption><span data-caption>${locationLabel(project)}</span></figcaption></figure>`;
  };
  const count = photoList(project).length;
  const pictureLink = currentCover ? `<a href="#${photos.length ? 'gallery-title' : 'photo-'+escape(currentCover.id)}">${count} ${count === 1 ? 'photograph' : 'photographs'}</a>` : '';
  const serviceLinks = services.map(service=>`<a href="${escape(service.href)}">${escape(service.name)}</a>`).join('');
  return `<section class="project-hero"><div class="project-head"><a href="projects" class="return text-link">All projects</a><h1 id="project-title">${escape(project.title)}</h1>
    <p>${projectType(project)}</p></div>${currentCover ? figure(currentCover,true) : ''}</section>
  <nav class="inset project-contents" aria-label="On this project"><a href="#scope-title">Scope</a>${pictureLink}<a href="#more-projects">More projects</a></nav>
  <section id="scope-title" class="inset narrative"><div><p class="label">Project scope</p><p>${escape(project.scope)}</p><a class="text-link" href="start.html?project=${project.slug}">Discuss a similar space</a></div>
  <div><h2>${escape(project.headline)}${project.emphasis ? ' <em>'+escape(project.emphasis)+'</em>' : ''}</h2><p>${escape(project.narrative)}</p>
  ${serviceLinks ? '<p class="label service-heading">Related services</p><nav class="project-services" aria-label="Related services">'+serviceLinks+'</nav>' : ''}</div></section>
  ${photos.length ? '<div id="gallery-title" class="inset photo-essay photos-'+photos.length+'">'+photos.map(photo => figure(photo)).join('\n')+'</div>' : ''}`;
}

function related(project, projects, services = new Map()) {
  const index = projects.findIndex(candidate => candidate.slug === project.slug);
  const siblings = projects.slice(index+1).concat(projects.slice(0,index));
  const ids = new Set((services.get(project.slug)||[]).map(s=>s.id));
  const score = candidate => (services.get(candidate.slug)||[]).filter(s=>ids.has(s.id)).length * 4
    + (candidate.category === project.category ? 3 : 0) + (candidate.kind === project.kind ? 2 : 0)
    + (candidate.location === project.location ? 1 : 0);
  const relatedProject = siblings.slice(1,-1).filter(candidate=>score(candidate)>0).sort((a,b)=>score(b)-score(a))[0];
  const lead=continuation(siblings[0],(index+1)%projects.length+1,projects.length,{image,escape});
  const jump = (item,label,cell) => `<a data-project-direction="${cell}"${item ? ' href="'+projectUrl(item)+'"' : ' hidden'}><small>${label}</small><span>${item ? escape(item.archiveTitle || item.reference) : ''}</span><img loading="lazy" decoding="async" width="108" height="74" alt=""${item && thumbnail(item) ? ' src="'+escape(thumbnail(item))+'"' : ' hidden'}>${cell==='next'?lead:''}</a>`;
  return `<section class="inset case-navigation" id="more-projects" aria-label="More projects"><div class="case-nav-head"><h2>Explore more projects</h2>${lead?`<a class="case-tour" href="projects?node=${projectUrl(siblings[0])}">Continue the tour ${folioIcon('arrow')}</a>`:''}<a class="text-link all-work" href="projects#work">All projects</a></div><nav class="further" aria-label="Project navigation">
  ${jump(siblings.length>1 ? siblings.at(-1) : null,'Previous project','previous')}
  ${relatedProject ? jump(relatedProject,'Related project','related') : ''}
  ${jump(siblings[0],'Next project','next')}</nav></section>`;
}

function setMeta(html, kind, key, value) {
  return html.replace(
    `<meta ${kind}="${key}" content="${html.match(new RegExp(`<meta ${kind}="${key}" content="([^"]*)"`))?.[1]}">`,
    () => `<meta ${kind}="${key}" content="${escape(value)}">`);
}

function projectMetadata(html, project, templateSlug, services) {
  const url = canonical + projectUrl(project);
  const title = project.seo.title || project.title + ' | Terranode';
  const desc = project.seo.description || project.narrative;
  const photo = photoList(project).find(item => item.id === project.seo.share) || cover(project);
  const share = photo ? src(photo,1280) : {file:'terranode-a-square-of-sun-bb1f2f22.jpg',width:1200,height:630};
  const width = share.width;
  const height = share.height || Math.round(width * photo.originalHeight / photo.originalWidth);
  const alt = photo?.alt || 'A stone entrance shaped like the Terranode T frames a terracotta square and sunlit sandstone stairs.';
  if (photo) {
    const ordered = photoList(project);
    const story = ordered.length && ordered.every(p=>p.chapter);
    const sizes = project.storyLayout === 'windsor' ? '(max-width:700px) 100vw, 28vw'
      : ordered[1]?.chapter === ordered[0]?.chapter ? '(max-width:700px) 100vw, 52vw' : '(max-width:700px) 100vw, 76vw';
    const poster = { uxbridge: 'ux-room', jayHamilton: 'jh-room' }[project.storyLayout];
    const restaurant = forPhotos(project, ordered);
    if (project.folio) {
      html = preload(html,ordered.find(p=>p.view==='wide'||p.id==='ux-seats'),restaurantHeroSizes);
      if (project.folio==='jj') html=html.replace('<link rel="preload" as="image" ',()=>portraitSource(ordered,true)+'<link rel="preload" as="image" media="(orientation:landscape)" ');
    }
    else if (restaurant) html = preload(html,ordered[restaurant.start],restaurantHeroSizes);
    else if (poster) {
      html = html.replace(/<link rel="preload" as="image"[^>]+>/g,'')
        .replace(/<meta name="viewport"[^>]+>/, tag => tag + '<link rel="preload" as="image" href="assets/stories/' + poster + '.webp" fetchpriority="high">');
    } else if (project.storyLayout === 'bluegrass') html = preload(html,cover(project),bluegrassHeroSizes);
    else if (project.storyLayout === 'ande') html = preload(html,cover(project),andeHeroSizes);
    else if (project.storyLayout === 'jabbar') html = preload(html, ordered[0], jabbarHeroSizes);
    else if (cityFor[project.storyLayout]) html = preload(html, ordered[jayRooms[cityFor[project.storyLayout]].start], jvHeroSizes);
    else if (project.storyLayout === 'subway') html = preload(html,cover(project),subwayHeroSizes);
    else if (project.storyLayout === 'atithi') html = preload(html, ordered.find(item => item.id === atithiHero), atithiHeroSizes);
    else if (project.storyLayout === 'boston') html = preload(html, ordered[0], bostonHeroSizes);
    else if (project.storyLayout === 'spiceBar') html = preload(html, ordered[0], spiceHeroSizes);
    else if (project.storyLayout === 'rajuEtobicoke') html = preload(html, ordered[0], rajuHeroSizes);
    else if (project.storyLayout === 'houseWalk') html = preload(html,ordered[0],'max(100vw,140svh)');
    else if (project.storyLayout === 'royalRouge') html = preload(html,ordered[0],royalHeroSizes);
    else if (['pickering','jimmy'].includes(project.storyLayout)) html = preload(html,ordered[0],'90vw');
    else if (project.storyLayout === 'chicknville') html = preload(html,ordered[2],'(max-width:700px) 100vw, 60vw');
    else if (project.storyLayout === 'markham') {
      html = preload(html,ordered[0],'max(100vw,134svh)');
      const portrait=ordered.find(p=>p.view==='approach').variants.map(v=>v.file+' '+v.width+'w').join(', ');
      html=html.replace('<link rel="preload" as="image" fetchpriority="high" ', '<link rel="preload" as="image" fetchpriority="high" media="(max-aspect-ratio:4/5)" imagesrcset="'+escape(portrait)+'" imagesizes="max(100vw,75svh)"><link rel="preload" as="image" fetchpriority="high" media="not all and (max-aspect-ratio:4/5)" ');
    }
    else if (project.storyLayout === 'london') html = preload(html,cover(project),'(max-width:700px) 100vw, 60vw');
    else html = preload(html,story ? ordered[0] : cover(project),story ? sizes : projectSizes);
    if(story) html=html.replace(/class="project (?:text-story|overlay|aside)"/,'class="project chronological"');
    else html=html.replace(/class="project (?:text-story|chronological)"/,'class="project overlay"');
  } else {
    html = html.replace(/<link rel="preload" as="image"[^>]*>/g,'').replace(/class="project (?:overlay|aside|chronological)"/,'class="project text-story"');
  }
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
    .replace(`data-page="${templateSlug}"`, `data-page="${project.slug}"`)
    .replace(/href="start\.html\?project=[\w-]+"/g, `href="start.html?project=${projectUrl(project)}"`);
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
      // Describe the public project location, never a client's address or a branch office.
      const location = project.archiveLocation || project.location;
      if (location) page.spatialCoverage = {'@type':'Place', name:location};
      if (services.length) page.about = services.map(s=>({'@id':canonical+s.href+'#service', name:s.name}));
      if(page.breadcrumb?.itemListElement?.length) Object.assign(page.breadcrumb.itemListElement.at(-1),{name:project.reference,item:url});
      if (!photo) delete page.primaryImageOfPage;
      page.image=photoList(project).map(item=>({'@type':'ImageObject',contentUrl:canonical+item.variants.at(-1).file,
        description:item.alt}));
    }
    return before + JSON.stringify(doc).replace(/</g,'\\u003c') + after;
  });
  return html;
}

// One cacheable stylesheet serves the archive and the project navigation.
const withStyles = html => html.replace(/<link rel="stylesheet" href="portfolio\.css\?v=\d+">|<style id="portfolio-style">[\s\S]*?<\/style>/g,'')
  .replace('</head>','<link rel="stylesheet" href="portfolio.css?v=3"></head>');
const htmlJson = value => JSON.stringify(value).replace(/</g,'\\u003c');
const schema = (html, update) => html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, before, json, after)=>{
  const graph = JSON.parse(json);
  const page = graph['@graph'].find(item=>item['@id']?.endsWith('#page'));
  if (page) update(page,graph['@graph']);
  return before + htmlJson(graph) + after;
});
function verifyCatalog(projects) {
  const slugs = new Set(['work','projects']);
  for(const project of projects) {
    const overviewOnly = project.publicationMode === 'text-only';
    const validMedia = overviewOnly
      ? project.placement === 'archive' && project.photos.length === 0 && project.coverId === '' && project.narrative?.trim()
      : cover(project)?.variants?.length;
    const listingPhoto = archiveCover(project);
    if ((project.archiveId && listingPhoto?.id !== project.archiveId) ||
        (project.archivePhoto && (overviewOnly || listingPhoto !== project.archivePhoto))) {
      throw new Error('Check the archive photograph for '+project.slug);
    }
    if(!validSlug(project.slug) || slugs.has(project.slug) || slugs.has(projectUrl(project)) || !validMedia) {
      throw new Error('Check unique project addresses and cleared cover photographs.');
    }
    slugs.add(project.slug);
    slugs.add(projectUrl(project));
    for(const photo of photoList(project).concat(project.archivePhoto || [])) {
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(photo.id) || !photo.alt?.trim() ||
        !photo.variants.every(variant=>/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(webp|avif|jpe?g|png)$/i.test(variant.file) && Number.isInteger(variant.width) && variant.width>0)) {
        throw new Error('Check public image details in '+project.slug+'.');
      }
    }
  }
}

export function portfolioServices(_dir = siteRoot, projects = []) {
  return serviceAssignments(projects);
}

function workControls(projects, services) {
  const categories = new Set(projects.map(project=>project.category));
  const filters = [...categories].sort().map(value=>[value,
    value==='restaurants' && [...categories].every(key=>key==='restaurants'||key==='residential') ? 'Commercial' : categoryLabel(value)]);
  if(!categories.has('franchise') && projects.some(p=>p.franchise)) filters.push(['franchise','Franchise']);
  filters.sort(([a],[b])=>Number(a==='residential')-Number(b==='residential'));
  const categoryButtons = [['all','All projects'], ...filters].map(([id,label])=>
    `<button data-filter="${escape(id)}" aria-pressed="${id==='all'}">${escape(label)}</button>`).join('');
  const select = (id,name,options) => `<label for="archive-${id}"><span class="sr">${name}</span><select id="archive-${id}"><option value="">All ${name.toLowerCase()}s</option>${options.map(([value,label])=>`<option value="${escape(value)}">${escape(label)}</option>`).join('')}</select></label>`;
  const locations = [...new Set(projects.map(p=>p.location).filter(Boolean))].sort();
  const scopes = new Map(projects.flatMap(p=>(services.get(p.slug)||[]).map(s=>[s.id,s.name])));
  return `${catalogTools(projects.length)}<div class="archive-controls"><div class="tools"><div class="filters" role="group" aria-label="Filter projects">${categoryButtons}</div>
    ${viewChoices()}</div>
    <div class="archive-fields" id="pf-more" hidden>${locations.length>1 ? select('location','Location',locations.map(name=>[name,name])) : ''}${scopes.size>1 ? select('service','Service',[...scopes].sort((a,b)=>a[1].localeCompare(b[1]))) : ''}<button type="button" data-reset-filters hidden>Clear filters</button></div></div>
    <div id="result-count" class="tally sr" role="status">${projects.length} ${projects.length===1?'project':'projects'}</div><div id="archive-empty" hidden><p>No projects match this selection.</p><button type="button" class="text-link" data-reset-filters>Show all projects</button></div>`;
}

export function retiredCatalogFiles(previous,current) {
  const pages = rows => new Set([...rows.map(projectFile), ...oldAddresses(rows).keys()]);
  const active = pages(current);
  return [...pages(previous)].filter(file=>!active.has(file));
}

export function renderCatalog(projects, dir = siteRoot) {
  projects = projects.map(residentialIdentity);
  verifyCatalog(projects);
  // A new export from the studio may still carry historic project notes.
  projects = projects.map(project => ({
    ...project, scope: project.scope?.replace(/ A photographic study from the team’s earlier work\./g, '')
  }));
  const files = new Map();
  const read = file => readFileSync(join(dir,file),'utf8');
  const serviceListings = projects.map(project => project.serviceEntry ?? project);
  const services = portfolioServices(dir,projects);
  for (const [key,body] of renderServicePages(serviceListings,services,{read,image,preload,escape},projects)) files.set(key,body);
  projects.sort(commercialFirst);
  let home = read('index.html');
  const opening = homeFeatures(projects);
  // The archived Atithi light study remains accessible via its original deep link.
  home = section(home,'home-comparison',comparison(projects.find(p=>p.slug==='atithi' && p.placement==='archive')));
  const illustrated = projects.filter(cover);
  const leadProject = opening[0] || illustrated[0];
  const art = leadProject && homePhoto(leadProject);
  home = art ? preload(home,art,openingSizes) : home.replace(/<link rel="preload" as="image"[^>]+>/g,'');
  home = home.replace(/class="home(?: overlay)?"/, art ? 'class="home overlay"' : 'class="home"');
  home = schema(home,(page,nodes)=>{
    const company=nodes.find(node=>node['@id']===canonical+'#organization');
    if (company) {
      company.areaServed={'@type':'AdministrativeArea',name:'Ontario, Canada'};
      company.location={'@type':'City',name:'Toronto, Ontario, Canada'};
      company.description=page.description;
    }
    if (art) page.primaryImageOfPage={'@type':'ImageObject',contentUrl:canonical+art.variants.at(-1).file,description:art.alt};
    else delete page.primaryImageOfPage;
  });
  home = section(home,'home-opening',illustrated.length ? homeOpener(opening.length ? opening : illustrated.slice(0,1)) :
    '<section class="inset archive-intro"><h1>Design and construction in Ontario</h1><a class="text-link" href="services.html">Explore our services</a></section>');
  home = section(home,'home-selection',homeChapter(opening.filter(p=>sector(p)==='commercial'),false,image,escape,opening[0]?.slug));
  home = section(home,'home-residential',homeChapter(opening.filter(p=>sector(p)==='residential'),true,image,escape,opening[0]?.slug));
  files.set('index.html',home);
  // This sequence also drives next/previous links, structured data and filtered returns.
  projects=collectionOrder(projects);
  const listings = projects.map(p => ({
    ...p, collectionTitle: p.title, title: p.archiveTitle || p.title, reference: p.archiveTitle || p.reference,
    location: p.archiveLocation || p.location
  }));
  const pairs=storyPairs(listings).map(frame=>{
    const p=frame.project;
    return {...frame,match:p.folio || forPhotos(p,photoList(p))?.id || cityFor[p.storyLayout] || (p.storyLayout==='subway'?'subway':p.slug)};
  });
  const entry=projectOpening(pairs,listings.length,{image,escape,projectUrl});
  let work = withStyles(section(read('projects.html'),'work-reel',entry + (listings.length ? workReel(listings) : '')));
  work = work.replace(/<!-- portfolio-controls -->[\s\S]*?<!-- \/portfolio-controls -->/,()=> '<!-- portfolio-controls -->\n'+workControls(listings,services)+'\n<!-- /portfolio-controls -->');
  work = section(work,'work-grid',workGrid(listings,services));
  work=work.replace('class="portfolio overlay"','class="portfolio"').replace(/<link rel="preload" as="image"[^>]+>/g,'');
  work=work.replace(/(<div class="pf-end"><a href=")[^"]+">[^<]+/,(_,start)=>start+(pairs.length?'#nodes">Back to project tour ':'#work">Back to collection '));
  if(pairs.length)work=preload(work,pairs[0].image,folioSize);
  work=schema(work,page=>{
    page.mainEntity={'@type':'ItemList',itemListElement:listings.map((p,i)=>({'@type':'ListItem',position:i+1,name:p.reference,url:canonical+projectUrl(p)}))};
    if(illustrated.length) {
      const first=pairs[0]?.image || archiveCover(illustrated[0]);
      page.primaryImageOfPage={'@type':'ImageObject',contentUrl:canonical+first.variants.at(-1).file,description:first.alt};
    } else delete page.primaryImageOfPage;
  });
  files.set('projects.html',work);
  const start=section(read('start.html'),'references',projects.map(project =>
    `<option value="${escape(project.reference)}" data-path="${projectUrl(project)}" data-id="${project.slug}"></option>`).join('\n'));
  files.set('start.html',start);
  for (const project of projects) {
    const own = projectFile(project);
    const exists = existsSync(join(dir,own));
    const template = exists ? read(own) : readFileSync(new URL('project-template.html',import.meta.url),'utf8');
    if(!template.includes('<!-- catalog:project-gallery -->')) throw new Error('Project address is used by a site page: '+project.slug);
    const templateSlug = template.match(/<body data-page="([^"]+)"/)[1];
    const ordered = photoList(project);
    const feature = forPhotos(project,ordered);
    const work = services.get(project.slug) || [];
    const dining=project.storyLayout==='dining';
    let body = dining?journey(project,ordered,{projects,image,escape,scope:projectScope(project,work),photoList}):gallery(project,work,projects);
    if (!dining && feature) {
      const rooms = {};
      for (const p of projects) {
        const list=photoList(p),item=forPhotos(p,list);
        if(p.storyLayout==='dining') rooms[p.folio]={href:projectUrl(p),opening:cover(p)};
        else if(item) rooms[item.id]={href:projectUrl(p),opening:list[item.start]};
      }
      const scope = projectScope(project,work);
      // Leave original deep studies, site films and links intact in the archive.
      // The first gallery opens the same full-resolution viewer as the archive.
      const archive = feature.archiveTitle ? body.replace(scope,'')
        .replace(/<h1 id="project-title">([^<]*)<\/h1>/, '<h2 id="archive-title">$1</h2>')
        .replaceAll('id="scope-title"','id="archive-scope"').replaceAll('project-title','archive-title').replaceAll('gallery-title','archive-gallery-title')
        .replaceAll('fetchpriority="high"','loading="lazy"') : '';
      body = project.folio ? journey(project,ordered,{projects,image,escape,scope,archive,photoList}) :
        restaurantExperience(project,ordered,{image,escape,scope,rooms,story:feature,archive});
    }
    const page = section(section(template,'project-gallery',body),'related-projects',related(project,projects,services));
    let html = withStyles(projectMetadata(page,project,templateSlug,work))
      .replace(/<!-- bluegrass-assets -->[\s\S]*?<!-- \/bluegrass-assets -->/g, '')
      .replace(/<!-- ande-assets -->[\s\S]*?<!-- \/ande-assets -->/g, '')
      .replace(/<!-- windsor-assets -->[\s\S]*?<!-- \/windsor-assets -->/g, '')
      .replace(/<!-- jimmy-assets -->[\s\S]*?<!-- \/jimmy-assets -->/g, '')
      .replace(/<!-- subway-assets -->[\s\S]*?<!-- \/subway-assets -->/g, '')
      .replace(/<!-- walk-assets -->[\s\S]*?<!-- \/walk-assets -->/g, '')
      .replace(/<!-- pickering-assets -->[\s\S]*?<!-- \/pickering-assets -->/g, '')
      .replace(/<!-- royal-assets -->[\s\S]*?<!-- \/royal-assets -->/g, '')
      .replace(/<!-- jay-assets -->[\s\S]*?<!-- \/jay-assets -->/g, '')
      .replace(/<!-- chicknville-assets -->[\s\S]*?<!-- \/chicknville-assets -->/g, '')
      .replace(/<!-- markham-assets -->[\s\S]*?<!-- \/markham-assets -->/g, '')
      .replace(/<!-- london-assets -->[\s\S]*?<!-- \/london-assets -->/g, '')
      .replace(/<!-- atithi-assets -->[\s\S]*?<!-- \/atithi-assets -->/g, '')
      .replace(/<!-- spice-assets -->[\s\S]*?<!-- \/spice-assets -->/g, '')
      .replace(/<!-- jay-eto-assets -->[\s\S]*?<!-- \/jay-eto-assets -->/g, '')
      .replace(/<style data-jv-transition>[\s\S]*?<\/style>/g, '')
      .replace(/<!-- jv-assets -->[\s\S]*?<!-- \/jv-assets -->/g, '')
      .replace(/<!-- brampton-assets -->[\s\S]*?<!-- \/brampton-assets -->/g, '')
      .replace(/<!-- boston-assets -->[\s\S]*?<!-- \/boston-assets -->/g, '')
      .replace(/<!-- hamilton-assets -->[\s\S]*?<!-- \/hamilton-assets -->/g, '')
      .replace(/<!-- uxbridge-assets -->[\s\S]*?<!-- \/uxbridge-assets -->/g, '')
      .replace(/<!-- jabbar-assets -->[\s\S]*?<!-- \/jabbar-assets -->/g, '')
      .replace(/<!-- raju-assets -->[\s\S]*?<!-- \/raju-assets -->/g, '');
    if (project.storyLayout === 'bluegrass') {
      html = html.replace('</head>', '<!-- bluegrass-assets --><link rel="stylesheet" href="bluegrass.css?v=1"><script type="module" src="bluegrass.js?v=1"></script><!-- /bluegrass-assets --></head>');
    }
    if (project.storyLayout === 'ande') {
      html = html.replace('</head>', '<!-- ande-assets --><link rel="stylesheet" href="ande.css?v=2"><script type="module" src="ande.js?v=2"></script><!-- /ande-assets --></head>');
    }
    if (project.storyLayout === 'boston') {
      html = html.replace('</head>', '<!-- boston-assets --><link rel="stylesheet" href="boston.css?v=2"><script type="module" src="boston.js?v=2"></script><!-- /boston-assets --></head>');
    }
    if (project.folio || feature || cityFor[project.storyLayout]) {
      const entry = project.folio ? 'counter-journey' : feature ? 'restaurant-story' : 'jv';
      html = html.replace('</head>', `<!-- jv-assets --><link rel="stylesheet" href="${entry}.css?v=${project.folio?3:1}"><script type="module" src="${entry}.js?v=${project.folio?3:project.storyLayout==='london'?3:1}"></script><!-- /jv-assets --></head>`);
    }
    if (project.storyLayout === 'brampton') {
      html = html.replace('</head>', '<!-- brampton-assets --><link rel="stylesheet" href="brampton.css?v=5"><script type="module" src="brampton.js?v=5"></script><!-- /brampton-assets --></head>');
    }
    if (project.storyLayout === 'jayHamilton') {
      html = html.replace('</head>', '<!-- hamilton-assets --><link rel="stylesheet" href="jay-hamilton.css?v=1"><script type="module" src="jay-hamilton.js?v=1"></script><!-- /hamilton-assets --></head>');
    }
    if (project.storyLayout === 'uxbridge') {
      html = html.replace('</head>', '<!-- uxbridge-assets --><link rel="stylesheet" href="uxbridge.css?v=2"><script type="module" src="uxbridge.js?v=3"></script><!-- /uxbridge-assets --></head>');
    }
    if (project.storyLayout === 'jabbar') {
      html = html.replace('</head>', '<!-- jabbar-assets --><link rel="stylesheet" href="jabbar.css?v=1"><script type="module" src="jabbar.js?v=2"></script><!-- /jabbar-assets --></head>');
    }
    if (project.storyLayout === 'jayEtobicoke') {
      html = html.replace('</head>', '<!-- jay-eto-assets --><link rel="stylesheet" href="jay-etobicoke.css?v=5"><script type="module" src="jay-etobicoke.js?v=5"></script><!-- /jay-eto-assets --></head>');
    }
    if (project.storyLayout === 'rajuEtobicoke') {
      html = html.replace('</head>', '<!-- raju-assets --><link rel="stylesheet" href="raju-omlet.css?v=3"><script type="module" src="raju-omlet.js?v=6"></script><!-- /raju-assets --></head>');
    }
    if (project.storyLayout === 'spiceBar') {
      html = html.replace('</head>', '<!-- spice-assets --><link rel="stylesheet" href="spice-bar.css?v=2"><script type="module" src="spice-bar.js?v=3"></script><!-- /spice-assets --></head>');
    }
    if (project.storyLayout === 'atithi') {
      if (project.slug !== 'atithi') throw new Error('The window lightbox study belongs to Atithi.');
      const assets = '<!-- atithi-assets --><link rel="stylesheet" href="light-panel.css?v=1"><link rel="stylesheet" href="atithi.css?v=2"><script type="module" src="light-panel.js?v=2"></script><script type="module" src="atithi.js?v=1"></script><!-- /atithi-assets -->';
      html = html.replace('</head>', assets + '</head>');
    }
    if (project.storyLayout === 'jimmy') html = html.replace('</head>', '<!-- jimmy-assets --><link rel="stylesheet" href="jimmy.css?v=1"><script defer src="jimmy.js?v=2"></script><!-- /jimmy-assets --></head>');
    if (project.storyLayout === 'subway') {
      html = html.replace('</head>', '<!-- subway-assets --><link rel="stylesheet" href="subway.css?v=1"><script type="module" src="subway.js?v=1"></script><!-- /subway-assets --></head>');
    }
    if (project.storyLayout === 'houseWalk') {
      html = html.replace('</head>', '<!-- walk-assets --><link rel="stylesheet" href="house-walk.css?v=1"><script type="module" src="house-walk.js?v=1"></script><!-- /walk-assets --></head>');
    }
    if (project.storyLayout === 'pickering') {
      if (project.slug !== 'pickering-basement') throw new Error('The basement study belongs to Pickering.');
      html = html.replace('</head>', '<!-- pickering-assets --><link rel="stylesheet" href="pickering.css?v=1"><script defer src="pickering.js?v=2"></script><!-- /pickering-assets --></head>');
    }
    if (project.storyLayout === 'royalRouge') {
      if (project.slug !== 'royal-rouge') throw new Error('The kitchen study belongs to Royal Rouge.');
      html = html.replace('</head>', '<!-- royal-assets --><link rel="stylesheet" href="royal-rouge.css?v=2"><script defer src="royal-rouge.js?v=2"></script><script defer src="rouge-journey.js?v=1"></script><!-- /royal-assets --></head>');
    }
    if (project.storyLayout === 'jayWindsor') {
      if (project.slug !== 'jay-windsor') throw new Error('The ceiling study belongs to Jay Bhavani Windsor.');
      html = html.replace('</head>', '<!-- jay-assets --><link rel="stylesheet" href="jay-windsor.css?v=5"><script defer src="jay-windsor.js?v=5"></script><!-- /jay-assets --></head>');
    }
    if (project.storyLayout === 'chicknville') {
      if (project.slug !== 'chicknville-windsor') throw new Error('Check the restaurant address');
      html = html.replace('</head>', '<!-- chicknville-assets --><link rel="stylesheet" href="london.css?v=1"><link rel="stylesheet" href="chicknville.css?v=1"><script defer src="chicknville.js?v=2"></script><!-- /chicknville-assets --></head>');
    }
    if (project.storyLayout === 'markham') {
      if (project.slug !== 'markham-home-renovation') throw new Error('The Markham layout belongs to the home renovation only.');
      html = html.replace('</head>', '<!-- markham-assets --><link rel="stylesheet" href="alai.css?v=3"><script type="module" src="alai.js?v=3"></script><!-- /markham-assets --></head>');
    }
    if (project.storyLayout === 'london') {
      if (project.slug !== 'mr-puffs-london') throw new Error('The London feature belongs to Mr. Puffs only.');
      html = html.replace('</head>', '<!-- london-assets --><link rel="stylesheet" href="london.css?v=2"><script defer src="london.js?v=1"></script><!-- /london-assets --></head>');
    }
    if (project.storyLayout === 'windsor') {
      if (project.slug !== 'jimmy-johns') throw new Error('The Windsor feature belongs to Jimmy John’s only.');
      html = html.replace('</head>', '<!-- windsor-assets --><link rel="stylesheet" href="windsor.css?v=1"><script defer src="windsor.js?v=1"></script><!-- /windsor-assets --></head>');
    }
    files.set(own,html);
  }
  files.set('service-menu.json',JSON.stringify(serviceMenu(listings)));
  const frames = new Map(pairs.map(frame=>[frame.slug,frame]));
  files.set('portfolio-index.json',JSON.stringify(listings.map(p=>projectFacet(p,services.get(p.slug),frames.get(p.slug)))));

  const knownHtml=readdirSync(dir).filter(file=>file.endsWith('.html'));
  const currentProjects = new Set(projects.map(projectFile));
  for (const [name,path] of oldAddresses(projects)) files.set(name, redirectPage(path));
  const retired = new Set(knownHtml.filter(file=>read(file).includes('<!-- catalog:project-gallery -->') && !currentProjects.has(file) && !files.has(file)));
  const activeImages = new Set(projects.flatMap(p=>p.photos.filter(isPublishedPhoto).flatMap(photo=>photo.variants.map(v=>v.file))));
  const removedImages = new Set(catalogSeed.flatMap(p=>p.photos.flatMap(photo=>photo.variants.map(v=>v.file))).filter(file=>!activeImages.has(file)));
  const includesRemovedImage = markup => [...markup.matchAll(/(?:src|data-wait-src)="([^"]+)"/g)].some(match=>removedImages.has(match[1]));
  const indexable=[];
  for(const file of new Set([...knownHtml,...[...files.keys()].filter(name=>name.endsWith('.html'))])) {
    if(retired.has(file)) continue;
    const original=files.get(file) || read(file);
    let page=original;
    if (retired.size || removedImages.size) {
      // The original public service and editorial pages contain hand-selected examples.
      page=page.replace(/<a\b[^>]*href="([^"?#]+)(?:[?#][^"]*)?"[^>]*>[\s\S]*?<\/a>/g,(link,href)=>retired.has(href) || retired.has(href+'.html') ? '' : link);
      page=page.replace(/<section [^>]*class="[^"]*\bcloser\b[^"]*"[^>]*>[\s\S]*?<\/section>/g,block=>includesRemovedImage(block)?'':block);
      page=page.replace(/<div class="svc-photo">[\s\S]*?<\/div>|<figure\b[^>]*>[\s\S]*?<\/figure>/g,block=>includesRemovedImage(block)?'':block);
      page=page.replace(/<img\b[^>]+>/g,tag=>includesRemovedImage(tag)?'':tag);
      page=page.replace(/<link rel="preload" as="image"[^>]+>/g,tag=>[...removedImages].some(f=>tag.includes(f))?'':tag);
      page=schema(page,node=>{if(removedImages.has(node.primaryImageOfPage?.contentUrl?.replace(canonical,''))) delete node.primaryImageOfPage;});
    }
    page=applyInterface(page);
    if(page!==original) files.set(file,page);
    if(!/<meta name="robots" content="[^"]*noindex/.test(page)) indexable.push(file);
  }
  const byUrl = new Map(projects.map(p=>[projectFile(p),photoList(p)]));
  const sitemap=indexable.sort().map(file=>{
    const pictures = [...new Set((byUrl.get(file)||[]).map(photo=>photo.variants.at(-1).file))];
    return '<url><loc>'+canonical+(file==='index.html'?'':file==='projects.html'||byUrl.has(file)?file.slice(0,-5):file)+'</loc>'+pictures.map(path=>'<image:image><image:loc>'+canonical+escape(path)+'</image:loc></image:image>').join('')+'</url>';
  });
  files.set('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+sitemap.join('\n')+'\n</urlset>\n');
  for(const [file,body] of files) if(file.endsWith('.html')) files.set(file,body.replace(/[ \t]+$/gm,''));
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [file, html] of renderCatalog(publicEdition)) {
    const target = join(siteRoot, file);
    if (!process.argv.includes('--check')) writeFileSync(target, html);
    else if (!existsSync(target) || readFileSync(target,'utf8') !== html)
      throw new Error('Regenerate ' + file + ' with node site/render.mjs');
  }
}
