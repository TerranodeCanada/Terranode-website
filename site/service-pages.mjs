import { labels, services, overview, renderings } from './services.mjs';
import shares from './service-shares.json' with { type: 'json' };

const root = 'https://terranode.ca/';
const number = i => String(i+1).padStart(2, '0');
const arrow = '<span class="service-arrow" aria-hidden="true">↗</span>';
const down = '<span aria-hidden="true">↓</span>';
const lookup = (projects, slug, id) => {
  const project = projects.find(p=>p.slug === slug);
  const photo = project?.photos.find(p=>p.state==='cleared' && p.variants?.length && p.id===(id||project.coverId));
  if (!photo) return null;
  const prior = project.role?.startsWith('Prior');
  const credit = [prior && 'Prior team experience',renderings.has(photo.id) && 'Rendering'].filter(Boolean).join(' · ');
  const city = project.location?.split(',')[0];
  const name = labels[slug] || project.title;
  const place = city && !name.startsWith(city) ? name+' · '+city : name;
  const alt = renderings.has(photo.id) ? 'Rendering. '+photo.alt : photo.alt;
  return { project, photo:{...photo,alt}, credit, place };
};

// Use the same relationships for portfolio filters, case-study links and
// gallery counts. Changing a heading or translating a link cannot lose a tag.
export function serviceAssignments(projects) {
  const result = new Map();
  for (const service of services) {
    const {id,name,hero,preview,card,examples,related=[]} = service;
    const selected = new Set([hero,preview,card[0],...examples.map(([slug])=>slug),...related]);
    for (const p of projects) {
      const category = id==='restaurant-construction' && p.category==='restaurants'
        || id==='residential-renovations' && p.category==='residential'
        || id==='commercial-interiors' && (p.category==='commercial' || p.franchise);
      if (!category && !selected.has(p.slug)) continue;
      if (!result.has(p.slug)) result.set(p.slug,[]);
      result.get(p.slug).push({id,name,href:id+'.html'});
    }
  }
  return result;
}

export function serviceShare(service, projects) {
  const shot = lookup(projects,service.hero)?.photo;
  const card = shares[service.id];
  // A new cover in the portfolio must never be paired with an old share crop.
  if (shot && card?.source===shot.variants.at(-1).file) {
    return {file:card.file,alt:shot.alt,width:1200,height:630};
  }
  if (shot) return { ...(shot.variants.find(v=>v.width>=1200)||shot.variants.at(-1)), alt:shot.alt };
  return {file:'terranode-a-square-of-sun-bb1f2f22.jpg',alt:'Sunlight on the stairs through a T-shaped stone entrance.',width:1200,height:630};
}

function metadata(html, service, projects, main, esc) {
  const {id,title,description,social} = service;
  const url = root+id+'.html';
  const page = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const node = page['@graph'].find(item=>item['@id']===url+'#page');
  const share = serviceShare(service,projects);
  const jpeg = root+share.file;
  const mime = share.file.split('.').pop().replace(/^jpg$/,'jpeg');
  const img = main?.photo.variants.at(-1);
  Object.assign(node,{name:title,description,primaryImageOfPage:{
    '@type':'ImageObject',contentUrl:img ? root+img.file : jpeg,
    description:main?.photo.alt || share.alt,width:img?.width||share.width,height:img?.height||share.height
  }});
  if(service===overview){
    node.mainEntity={'@type':'ItemList',numberOfItems:services.length,itemListElement:services.map((s,i)=>({
      '@type':'ListItem',position:i+1,name:s.name,url:root+s.id+'.html'
    }))};
  }else{
    const serviceType = id==='project-management' ? 'Construction project management' : service.name;
    Object.assign(node.mainEntity,{name:serviceType,serviceType,description,areaServed:{'@type':'AdministrativeArea',name:'Ontario, Canada'},image:node.primaryImageOfPage.contentUrl});
    node.breadcrumb.itemListElement.at(-1).name = service.name;
  }
  const values = {
    description,'og:title':social,'og:description':description,'og:image':jpeg,'og:image:secure_url':jpeg,
    'og:image:width':share.width,'og:image:height':share.height,'og:image:alt':share.alt,'og:image:type':'image/'+mime,
    'twitter:title':social,'twitter:description':description,'twitter:image':jpeg,'twitter:image:alt':share.alt
  };
  return html.replace(/<title>[^<]*<\/title>/,()=>`<title>${esc(title)}</title>`)
    .replace(/<meta (name|property)="([^"]+)" content="[^"]*">/g,(tag,attr,key)=>Object.hasOwn(values,key)
      ? `<meta ${attr}="${key}" content="${esc(values[key])}">` : tag)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,()=>`<script type="application/ld+json">${JSON.stringify(page).replaceAll('<','\\u003c')}</script>`);
}

const split = ([plain,italic])=>`${plain} <em>${italic}</em>`;
const entrySizes = '(max-width: 800px) 100vw, (max-aspect-ratio: 3/2) 90vw, 81vw';
const coverSizes = '(max-width: 800px) max(100vw, 42rem), (max-aspect-ratio: 7/5) 130vw, 100vw';
const wideSizes = '(max-width: 800px) 100vw, 46vw';

export function renderServicePages(projects, assignments, {read, image, preload, escape:esc}) {
  const files = new Map();
  const find = (slug,id)=>lookup(projects,slug,id);
  function credit(entry){
    const {project,place,credit:badge}=entry;
    return `<a class="place-link" href="${project.slug}.html"><span>${esc(place)}${badge ? `<small>${badge}</small>` : ''}</span>${arrow}</a>`;
  }
  function cta(s) {
    const route = s===overview?'start.html':'start.html?service='+s.id;
    return `<section class="invite" id="begin"><div><div class="label">Get in touch</div><h2 id="invitation-title">What are you <em>planning?</em></h2></div><a class="solid" href="${route}">${s.cta||'Discuss your space'} ${arrow}</a></section>`;
  }
  function index(page) {
    const movie = page.match(/<section class="movie"[\s\S]*?<\/section>/)?.[0] || '';
    const previews = services.map(s=>[s,find(s.preview||s.hero,s.previewShot)]).filter(([,entry])=>entry);
    const plates = previews.map(([s,entry],i)=>{
      return `<figure class="directory-view" data-view="${s.id}"${i ? ' hidden' : ''}>
        ${image(entry.photo,{sizes:entrySizes,priority:!i})}<figcaption>${credit(entry)}</figcaption>
      </figure>`;
    }).join('\n');
    const links = services.map((s,i)=>`<a data-preview="${s.id}" href="${s.id}.html"><span aria-hidden="true" class="ordinal">${number(i)}</span>${esc(s.name)}${arrow}</a>`).join('\n');
    const lines = services.map((s,i)=>{
      const shot = find(...s.card);
      const label = esc(s.name);
      const names = [...new Set([s.hero,s.preview,s.card[0],...s.examples.map(r=>r[0])])].map(slug=>slug&&find(slug)?.place).filter(Boolean);
      const terms = esc([s.terms,...names,...s.scope.map(r=>r[0])].join(' '));
      return `<section class="service-line" id="${s.anchor}" data-terms="${terms}">
        ${shot ? `<figure><a class="frame" href="${shot.project.slug}.html">${image(shot.photo,{sizes:i===2?'(max-width:800px) 100vw, 54vw':wideSizes})}</a><figcaption>${credit(shot)}</figcaption></figure>` : ''}
        <div class="line-body"><p class="label">${number(i)} &nbsp; / &nbsp; ${label}</p>
          <h3>${shot ? split(s.cardTitle) : label}</h3>
          <p>${shot ? s.cardText : s.intro}</p>
          <p class="scope-preview">${s.scope.map(([topic])=>`<span>${esc(topic)}</span>`).join('')}</p>
          <a class="text-link" href="${s.id}.html">Explore ${label.toLowerCase()} ${arrow}</a>
        </div></section>`;
    }).join('\n');
    return `<section class="directory" id="spaces" aria-labelledby="spaces-title">
      <div class="directory-copy"><p class="label mineral">Design &amp; construction &nbsp; / &nbsp; Ontario</p>
        <h1 id="spaces-title">Our <em>services.</em></h1>
        <p>${overview.intro}</p>
      </div>
      <nav class="directory-links" aria-label="Service index">${links}</nav>
      <div class="directory-photos" role="group" aria-label="Featured projects by service"${previews.length ? '' : ' hidden'}>${plates}
        <span class="sr" role="status"></span>
        <div class="entry-controls" hidden><button type="button" data-step="-1" aria-label="Previous service image">←</button><button type="button" data-step="1" aria-label="Next service image">→</button></div>
      </div>
    </section>
    <div class="casebook inset" id="services"><div class="casebook-head">
      <h2>The work <em>in detail.</em></h2>
      <div class="trade-finder" role="search" hidden><label for="trade">Find a service or trade</label>
      <div><input type="search" id="trade" autocomplete="off" placeholder="Try millwork or flooring" aria-controls="service-results"><button type="button" hidden>Clear</button></div></div>
    </div>
    <p class="matches" role="status"></p>
    <div class="service-stories" id="service-results">${lines}</div>
    <p class="no-match" hidden>Have something else in mind? <a href="start.html">Tell us about your project ${arrow}</a></p></div>
    ${movie}
    <aside class="library inset"><a href="field-notes.html">Read our Field Notes ${arrow}</a><a href="work.html">View all projects ${arrow}</a></aside>
    ${cta(overview)}`;
  }

  function schedule() {
    const steps = [
      ['room-ff28be90d985','Steel framing','First, the steel framer sets the radius above the counter. The shape needs to match the shelf drawings below.'],
      ['room-ff3c4c5c49ee','Curved drywall','The drywall crew wraps the steel. The finished edge gives the millworker a reference for the corner.'],
      ['room-c32ad8ea04c5','Timber shelves','Three tiers of shelving turn beneath the finished curve. The end of the counter leaves room for two stools.']
    ];
    const shots = steps.map(([id])=>find('mr-puffs-london',id));
    if(shots.some(s=>!s)) return '';
    return `<section class="sequence-study" aria-labelledby="sequence-title">
      <div class="study-copy"><p class="label mineral">Mr. Puffs &nbsp; / &nbsp; London, ON</p>
      <h2 id="sequence-title">One curve, <em>three trades.</em></h2>
      <div class="build-steps">${steps.map(([,name,description],i)=>`<div>
        <h3><span class="ordinal">${number(i)}</span> ${name}</h3><p>${description}</p>
      </div>`).join('\n')}</div>
      <a class="text-link" href="mr-puffs-london.html">Follow the full build ${arrow}</a></div>
      <div class="build-photos">${shots.map((shot,i)=>`<figure class="frame" id="step-photo-${i}"${i!==2?' hidden':''}>${image(shot.photo,{sizes:entrySizes})}</figure>`).join('\n')}</div>
    </section>`;
  }
  function detail(page, s, i, hero) {
    const examples = s.examples.map(([slug,shot,headline,copy])=>{
      const entry=find(slug,shot);
      if(!entry) return '';
      return `<article class="evidence">
        <a href="${slug}.html"><figure class="frame">${image(entry.photo,{sizes:wideSizes})}</figure>
        <small>${esc(entry.place)}${entry.credit?' · '+entry.credit:''}</small>
        <h3>${headline} ${arrow}</h3></a><p>${copy}</p></article>`;
    }).join('\n');
    const count=projects.filter(p=>assignments.get(p.slug)?.some(a=>a.id===s.id)).length;
    const readMore=`<a href="${s.reading[0]}.html">${s.reading[1]} ${arrow}</a>`;
    const level = s.id==='preconstruction' ? page.match(/<img [^>]*data-shot="level"[^>]*>/)?.[0]
      ?.replace(/sizes="[^"]*"/,'sizes="(max-width: 800px) 88vw, 31vw"')
      .replace('loading="eager" fetchpriority="high"','loading="lazy"') : '';
    return `<section class="service-cover" aria-labelledby="service-name">
      ${hero?`<figure class="cover-picture">${image(hero.photo,{sizes:coverSizes,priority:true})}</figure>`:''}
      <div class="cover-copy">
        <nav class="mineral" aria-label="Breadcrumb"><a href="services.html">All services</a> &nbsp; / &nbsp; ${number(i)} &nbsp; / &nbsp; Ontario</nav>
        <h1 id="service-name">${split(s.heading)}</h1><p>${s.intro}</p>
        <div class="service-actions"><a class="solid" href="start.html?service=${s.id}">${s.cta} ${arrow}</a><a href="#scope">Scope of work ${down}</a></div>
      </div>
      <div class="cover-base">${hero?credit(hero):''}</div>
    </section>
    <section class="scope inset" id="scope">
      <div><p class="label mineral">${esc(s.name)}</p>
        <h2>${split(s.lead)}</h2><p>${s.context}</p>${level?`<figure class="plan-visit frame">${level}</figure>`:''}
      </div>
      <div>${s.scope.map(([what,why],k)=>`<section class="trade"><span class="ordinal" aria-hidden="true">${number(k)}</span><div><h3>${what}</h3><p>${why}</p></div></section>`).join('\n')}</div>
    </section>
    ${s.id==='project-management' ? schedule() : ''}
    ${examples?`<section class="service-examples inset"><h2>Selected <em>projects.</em></h2>
      <div class="work-pair">${examples}</div></section>`:''}
    <section class="faq inset"><div><p class="label mineral">Planning your project</p><h2>Before we <em>start.</em></h2></div><div>
      ${s.questions.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
    </div></section>
    <aside class="library inset">${readMore}${count ? `<a href="work.html?view=gallery&amp;service=${s.id}#work">Browse ${count} related ${count===1?'project':'projects'} ${arrow}</a>`:''}</aside>
    ${cta(s)}`;
  }
  for (const [i,s] of [overview,...services].entries()){
    const file=s.id+'.html';
    const original=read(file);
    const main=find(s.hero);
    const content = s===overview ? index(original) : detail(original,s,i-1,main);
    let html=original.replace(/<main id="main" tabindex="-1">[\s\S]*?<\/main>/,()=>`<main id="main" tabindex="-1">\n${content}\n</main>`)
      .replace(/<body data-page="([a-z-]+)" class="[^"]+"/,`<body data-page="$1" class="${s===overview?'services':'service-detail overlay'}"`)
      .replace(/<link rel="stylesheet" href="services\.css[^"]*">|<script defer src="services\.js[^"]*"><\/script>/g,'')
      .replace(/<link rel="stylesheet" href="rooms\.css[^"]*">/, '$&<link rel="stylesheet" href="services.css?v=1">')
      .replace(/<script defer src="rooms\.js[^"]*"><\/script>/,'$&<script defer src="services.js?v=1"></script>');
    html=metadata(html,s,projects,main,esc);
    html=main ? preload(html,main.photo,s===overview ? entrySizes : coverSizes) : html.replace(/<link rel="preload" as="image"[^>]+>/g,'');
    files.set(file,html);
  }
  return files;
}
