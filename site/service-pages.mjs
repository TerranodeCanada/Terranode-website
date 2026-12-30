import { projectPath } from './project-paths.mjs';
import { opening, studies } from './service-studies.mjs';
import { services, overview } from './services.mjs';
import shares from './service-shares.json' with { type: 'json' };

const root = 'https://terranode.ca/';
const number = i => String(i+1).padStart(2, '0');
const arrow = '<span class="service-arrow" aria-hidden="true">↗</span>';
const down = '<span aria-hidden="true">↓</span>';
const lookup = (projects, slug, id) => {
  const project = projects.find(p=>p.slug === slug);
  const photo = project?.photos.find(p=>p.state==='cleared' && p.variants?.length && p.id===(id||project.coverId));
  if (!photo) return null;
  return { project, photo, place: (project.archiveLocation||project.location)?.trim() || '' };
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
  const shot = (lookup(projects,service.hero,service.heroShot)||lookup(projects,service.hero))?.photo;
  const card = shares[service.id];
  // A new cover in the portfolio must never be paired with an old share crop.
  if (shot && card?.source===shot.variants.at(-1).file) {
    return {file:card.file,alt:shot.alt,width:1200,height:630};
  }
  if (shot) return { ...(shot.variants.find(v=>v.width>=1200)||shot.variants.at(-1)), alt:shot.alt };
  return {file:'terranode-a-square-of-sun-bb1f2f22.jpg',alt:'Sunlight on the stairs through a T-shaped stone entrance.',width:1200,height:630};
}

function metadata(html, service, projects, main, esc, edition) {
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
    Object.assign(node.mainEntity,{'@id':url+'#service',name:serviceType,serviceType,description,areaServed:{'@type':'AdministrativeArea',name:'Ontario, Canada'},image:node.primaryImageOfPage.contentUrl});
    node.breadcrumb.itemListElement.at(-1).name = service.name;
  }
  // Tie visible project evidence to the same stable IDs used by the
  // portfolio. Project locations describe examples, not branch offices.
  const refs = service===overview ? services : [service];
  const mentions = refs.flatMap(s=>{
    const work=studies[s.id];
    const frames=service===overview?work.spread:work.detail;
    if(!frames.every(shot=>lookup(edition,work.project,shot)))return [];
    const href=root+projectPath(work.project);
    return [{'@type':'WebPage','@id':href+'#page',name:work.name,url:href}];
  });
  if(mentions.length)node.mentions=mentions;else delete node.mentions;
  if(service!==overview){
    node.mainEntity.hasOfferCatalog={'@type':'OfferCatalog',name:service.name,
      itemListElement:service.scope.map(([name,description],i)=>({
        '@type':'Offer',itemOffered:{'@type':'Service',name,description,url:url+'#'+service.topics[i],
          provider:{'@id':root+'#organization'}
        }
      }))};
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
const openingSizes = 'max(100vw, 134svh)';
const entrySizes = '(max-width: 800px) 100vw, (max-aspect-ratio: 3/2) 90vw, 81vw';
const coverSizes = '(max-width: 800px) max(100vw, 42rem), (max-aspect-ratio: 7/5) 130vw, 100vw';
const wideSizes = '(max-width: 800px) 100vw, 46vw';

export function renderServicePages(projects, assignments, {read, image, preload, escape:esc}, edition=projects) {
  const files = new Map();
  const find = (slug,id)=>lookup(projects,slug,id);
  function credit(entry){
    const {project,place}=entry;
    return `<a class="place-link" href="${projectPath(project.slug)}"><span>${esc([project.title.split(',')[0],place.split(',')[0]].filter(Boolean).join(' · ') || 'View project')}</span>${arrow}</a>`;
  }
  function cta(s) {
    const route = s===overview?'start.html':'start.html?service='+s.id;
    return `<section class="invite" id="begin"><div><div class="label">Get in touch</div><h2 id="invitation-title">What are you <em>planning?</em></h2></div><a class="solid" href="${route}">${s.cta||'Discuss your space'} ${arrow}</a></section>`;
  }
  const active = (slug,id) => lookup(edition,slug,id);
  function chapter(s,i,inside=false){
    const t = studies[s.id];
    const project = edition.find(p=>p.slug===t.project);
    const shots = (inside ? t.detail : t.spread).map(id=>active(t.project,id));
    const usable = shots.every(Boolean);
    const heading = inside?t.lesson:t.headline;
    const places = edition.filter(p=>assignments.get(p.slug)?.some(a=>a.id===s.id));
    const terms = [s.name,s.terms,s.description,s.intro,...s.scope.map(r=>r[0])];
    const connections=places.map(p=>[
      p.slug===t.project?t.name:p.title.split(',')[0],
      (p.archiveLocation||p.location||'').split(',')[0],projectPath(p.slug),p.category
    ]);
    const tag = inside?'h2':'h3';
    const route = projectPath(t.project);
    const loc = project && (project.archiveLocation||project.location)?.split(',')[0];
    const label = inside ? 'Inside the build' : s.name;
    const steps = ['On site','In 3D',t.model==='gable'?'In place':'Finished'];
    const link = inside ? (usable?route:'#scope') : s.id+'.html';
    const sizes='(max-width:800px) 95vw, 54vw';
    // A removed photograph invalidates its story. Keep the service link and
    // usable scope text in the edition even if a complete pair is unavailable.
    return `<section class="service-line" id="${inside?'case-study':s.anchor}" data-model="${t.model}" data-terms="${esc(terms.join(' '))}"${inside?'':` data-nearby="${esc(JSON.stringify(connections))}"`} aria-labelledby="case-${s.id}">
      <div class="sv-pair${usable?'':' sv-plain'}">
        <div class="sv-story">
          <p class="sv-kicker"><span aria-hidden="true">${number(i)}</span>${esc(label)}</p>
          <${tag} id="case-${s.id}">${usable?`<span class="sr">${esc(inside?t.name:s.name)}. </span>`+split(heading):esc(s.name)}</${tag}>
          <p class="sv-caption">${esc(usable?(inside?t.note:t.copy):s.context)}</p>
          ${inside?'':`<div class="sv-nearby" hidden></div><ul class="sv-topics">${s.scope.map(([topic],n)=>`<li><a href="${s.id}.html#${s.topics[n]}">${esc(topic)} ${arrow}</a></li>`).join('')}</ul>`}
          <a class="sv-action" ${inside?'':`data-preview="${s.id}" `}href="${link}">${inside?(usable?'View '+esc(t.name):'Scope of work'):esc(t.route)} ${arrow}</a>
        </div>
        ${usable?`<figure class="sv-plate">
          <div class="sv-media">
            <div class="sv-photo sv-site">${image(shots[0].photo,{sizes,framed:true})}</div>
            <div class="sv-photo sv-done">${image(shots[1].photo,{sizes,framed:true})}</div>
            <div class="sv-model" aria-hidden="true">
              <span class="sv-object">${esc(t.subject)}</span>
              <span class="sv-part">${t.parts.map((n,k)=>`<span data-part="${k}">${esc(n)}</span>`).join('')}</span>
            </div>
          </div>
          <figcaption>
            <a href="${route}" class="sv-credit">${esc(t.name)}<span>${esc(loc)}</span>${arrow}</a>
            <div class="sv-steps" role="group" aria-label="${esc(t.name)} construction stages" hidden>
              ${steps.map((name,k)=>`<button data-stage="${k}" aria-pressed="false" type="button">${name}</button>`).join('')}
              <button class="sv-run" aria-label="Play construction sequence" type="button"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4.8 19 12 7 19.2Z"/><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg></button>
            </div>
          </figcaption>
        </figure>`:''}
      </div></section>`;
  }

  function index(page,main) {
    const movie = page.match(/<section class="movie"[\s\S]*?<\/section>/)?.[0] || '';
    const links = services.map((s,i)=>`<a href="#${s.anchor}"><span>${number(i)}</span>${esc(studies[s.id].short)}</a>`).join('');
    const mapped=main?.photo.id===opening[1] && main.project.slug===opening[0];
    return `<section class="sv-intro" id="spaces" aria-labelledby="spaces-title">
      ${main?`<div class="sv-hero" aria-hidden="true">${image(main.photo,{sizes:openingSizes,priority:true,framed:true})}
        ${mapped?'<img class="sv-lines" width="1000" height="750" alt="" src="assets/services/ande-drawing.svg?v=1">':''}
      </div>`:''}
      <div class="sv-lead">
        <h1 id="spaces-title"><span class="sv-kicker">Construction services in Ontario</span> From plan <em>to place.</em></h1>
        <p>${esc(overview.intro)}</p>
        <a class="sv-action" href="#services">Explore our services ${down}</a>
      </div>
      <div class="sv-byline">
        ${mapped?`<button type="button" class="sv-draw" hidden aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M2 7h15v15H2zM7 2h15v15H7zM2 7l5-5M17 7l5-5M17 22l5-5M2 22l5-5"/></svg><span>View drawing</span></button>`:''}
        ${main?`<a class="sv-credit" href="${projectPath(main.project.slug)}">${esc(main.project.title)} <span>${esc(main.place.split(',')[0])}</span>${arrow}</a>`:''}
      </div>
      <nav class="sv-toc" aria-label="Jump to a service">${links}</nav>
    </section>
    <div class="sv-book inset" id="services">
      <div class="sv-find">
        <h2>Five <em>services.</em></h2>
        <div class="trade-finder" role="search" hidden>
          <label for="trade" class="sr">Find a service, project, trade or city</label>
          <div><svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input type="search" id="trade" autocomplete="off" placeholder="Service, project, trade or city" aria-controls="service-results">
            <button type="button" hidden>Clear</button></div>
        </div>
      </div>
      <p class="matches" role="status"></p>
      <div class="sv-studies" id="service-results">${services.map((s,i)=>chapter(s,i)).join('\n')}</div>
      <p class="no-match" hidden>Have something else in mind? <a href="start.html">Tell us about your project ${arrow}</a></p>
    </div>
    ${movie}
    <aside class="library inset"><a href="field-notes.html">Read our Field Notes ${arrow}</a><a href="projects">View all projects ${arrow}</a></aside>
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
      <a class="text-link" href="${projectPath('mr-puffs-london')}">Follow the full build ${arrow}</a></div>
      <div class="build-photos">${shots.map((shot,i)=>`<figure class="frame" id="step-photo-${i}"${i!==2?' hidden':''}>${image(shot.photo,{sizes:entrySizes})}</figure>`).join('\n')}</div>
    </section>`;
  }
  function cities(service){
    const towns=new Map();
    for(const p of edition){
      if(!assignments.get(p.slug)?.some(a=>a.id===service.id))continue;
      const location=(p.archiveLocation||p.location||'').split(',')[0].trim();
      if(!location||location==='Ontario')continue;
      const name=p.title.split(',')[0];
      const town=towns.get(location)||[];
      town.push(`<a href="${projectPath(p.slug)}">${esc(name)}${arrow}</a>`);
      towns.set(location,town);
    }
    if(!towns.size)return '';
    return `<details class="sv-places"><summary>Projects by location <span>Ontario</span></summary>
      <dl>${[...towns].sort(([a],[b])=>a.localeCompare(b,'en-CA')).map(([city,links])=>
        `<div><dt>${esc(city)}</dt><dd>${links.join('')}</dd></div>`).join('\n')}</dl>
    </details>`;
  }
  function detail(page, s, i, hero) {
    const examples = s.examples.map(([slug,shot,headline,copy])=>{
      const entry=find(slug,shot);
      if(!entry) return '';
      return `<article class="evidence">
        <a href="${projectPath(slug)}"><figure class="frame">${image(entry.photo,{sizes:wideSizes})}</figure>
        <small>${esc(entry.project.title.split(',')[0]+(entry.place?' · '+entry.place:''))}</small>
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
      <div>${s.scope.map(([what,why],k)=>`<section class="trade" id="${s.topics[k]}"><span class="ordinal" aria-hidden="true">${number(k)}</span><div><h3>${what}</h3><p>${why}</p></div></section>`).join('\n')}</div>
    </section>
    <div class="sv-single inset">${chapter(s,i,true)}</div>
    ${s.id==='project-management' ? schedule() : ''}
    ${examples?`<section class="service-examples inset"><h2>Selected <em>projects.</em></h2>
      <div class="work-pair">${examples}</div>${cities(s)}</section>`:''}
    <section class="faq inset"><div><p class="label mineral">Planning your project</p><h2>Before we <em>start.</em></h2></div><div>
      ${s.questions.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
    </div></section>
    <aside class="library inset">${readMore}${count ? `<a href="projects?view=gallery&amp;service=${s.id}#work">Browse ${count} related ${count===1?'project':'projects'} ${arrow}</a>`:''}</aside>
    <nav class="sv-sibling inset" aria-label="More services"><a href="services.html#${s.anchor}">All services</a><a href="${services[(i+1)%services.length].id}.html">${esc(services[(i+1)%services.length].name)} ${arrow}</a></nav>
    ${cta(s)}`;
  }
  for (const [i,s] of [overview,...services].entries()){
    const file=s.id+'.html';
    const original=read(file);
    const plate=s===overview?opening:{
      'restaurant-construction':['raju-omlet','raju-chandelier'],
      'commercial-interiors':['pita-pit-uxbridge','ux-counter'],
      preconstruction:['mr-puffs-london','room-9fbd3072b820'],
      'project-management':['markham-home-renovation','room-ad796cc80864'],
      'residential-renovations':['royal-rouge','rr-dusk']
    }[s.id];
    const main=active(...plate)||find(s.hero,s.heroShot)||find(s.hero);
    const content = s===overview ? index(original,main) : detail(original,s,i-1,main);
    let html=original.replace(/<main id="main" tabindex="-1">[\s\S]*?<\/main>/,()=>`<main id="main" tabindex="-1">\n${content}\n</main>`)
      .replace(/<body data-page="([a-z-]+)" class="[^"]+"/,`<body data-page="$1" class="${s===overview?'services overlay':'service-detail overlay'}"`)
      .replace(/<link rel="stylesheet" href="services\.css[^"]*">|<script defer src="services\.js[^"]*"><\/script>/g,'')
      .replace(/<link rel="stylesheet" href="rooms\.css[^"]*">/, '$&<link rel="stylesheet" href="services.css?v=1">')
      .replace(/<script defer src="rooms\.js[^"]*"><\/script>/,'$&<script defer src="services.js?v=1"></script>');
    html=metadata(html,s,projects,main,esc,edition);
    html=main ? preload(html,main.photo,s===overview ? openingSizes : coverSizes) : html.replace(/<link rel="preload" as="image"[^>]+>/g,'');
    files.set(file,html);
  }
  return files;
}
