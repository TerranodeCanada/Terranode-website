import { spiceViews } from '../dist/spice-views.js';

export const spiceHeroSizes = '(max-width: 820px) 100vw, 65vw';

const lead = 'web-55504de576f6b5be0aeac0eb';
const firstFrame = 'web-85117d85a7cfadf724b5eaf8';
const returnFrame = 'web-b746dcd1865581877b37c6a0';
const painter = 'web-8d22df76928aa27e4fe27d23';
const mural = 'room-09454fe98612';
const shelves = 'web-d682cdcedc9da86613dd83bd';
const across = 'web-9257c054c266715c1d518abb';

// Spice Bar album sources in sequence: IMG_8392, IMG_8060, IMG_8618, IMG_8649,
// A7C05451 and A7C05429. A7C05447 supplies the rectified wall artwork.
const album = {
  street: [2200,1650,'A snow-lined storefront beneath the Spice Bar Indian Street Food & Bar sign.'],
  level: [1650,2200,'Two builders check the timber counter with a spirit level.'],
  facing: [1650,2200,'Black triangular tiles with brass-coloured accents wrap the angled bar below a dark stone top.'],
  painting: [2200,1650,'A muralist paints the landscape between two green fields while the winding road is still bare.'],
  cart: [6000,4000,'A green cart with timber wheels, stainless serving equipment and an illuminated Pani Puri Center sign.'],
  return: [6000,4000,'Black pedestal stools and a faceted bar counter in the foreground with the dining mural beyond.']
};

const sequence = [
  [lead,'The finished room','The painted landscape runs past the tables beside the pani puri cart.'],
  ['street','The build','Spice Bar’s street frontage, January 2023.'],
  [firstFrame,'The build','The first timber partitions trace the footprint of the counter.'],
  ['level','The build','A level spans the frame as the crew checks the top edge.'],
  [returnFrame,'The build','The timber returns around an opening for equipment.'],
  ['facing','The build','By March, the triangular facing follows the turn beneath the stone top.'],
  ['painting','The mural','March 7, 2023. The artist works into the trees beside an open stretch of road.'],
  [painter,'The mural','Later that evening, the ladders shift along the wall as the painted landscape fills in.'],
  [mural,'The mural','The road curves behind the tables, with the restaurant name picked out in pink.'],
  [across,'The finished room','From behind the pani puri cart, the tiled bar faces back across the room beside the glass entrance.'],
  ['cart','The finished room','The green pani puri cart, seen from the dining aisle.'],
  ['return','The finished room','From the stools, the line of the bar looks back toward the mural.'],
  [shelves,'The finished room','Light catches the bottles and steel behind the bar.']
];

export function spiceEdition(project) {
  const originals = new Map(project.photos.map(p => [p.id, p]));
  originals.set(across,{
    id:across,state:'cleared',alt:'View from behind the green cart toward the black-and-gold bar on the far wall, with the entrance to its right.',
    originalWidth:2400,originalHeight:1600,desktop:[50,50],mobile:[50,50],
    variants:[540,860,1280,1800].map(width=>({
      file:'assets/published/spice-bar-'+across+'-'+width+'.jpg',width,height:Math.round(width*2/3)
    }))
  });
  const photos = sequence.map(([key, chapter, caption]) => {
    let base = originals.get(key);
    if (!base) {
      if (!album[key]) throw new Error('Missing Spice Bar photograph ' + key);
      const [originalWidth,originalHeight,alt] = album[key];
      base = {
        id: 'spice-' + key, state: 'cleared', alt, originalWidth, originalHeight, desktop: [50,50], mobile: [50,50],
        variants: [480,860,1440].map(width => ({
          file: `assets/stories/spice-${key}-${width}.webp`, width, height: Math.round(width * originalHeight / originalWidth)
        }))
      };
    }
    return {...base, chapter, caption};
  });
  return {
    ...project, storyLayout: 'spiceBar', photos,
    headline: 'A street scene', emphasis: 'at the table.',
    narrative: 'A painted road runs along the dining wall, linking the pani puri cart at one end of the room to the black-and-gold bar at the other.',
    seo: {...project.seo, description: 'Explore Terranode’s Spice Bar fit-out through construction photographs, the hand-painted mural and an interactive 3D study of the dining room and its two counters.'}
  };
}

export function spiceStory(project, photos, {image, escape, glyph}) {
  const byId = new Map(photos.map(p => [p.id,p]));
  function photograph(key, sizes = '(max-width: 820px) 92vw, 43vw', priority = false) {
    const p = byId.get(key) || byId.get('spice-' + key);
    return `<figure id="photo-${p.id}" class="sb-photo">
      <a class="sb-frame" href="${escape(p.variants.at(-1).file)}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge photograph. ${escape(p.alt)}">
        ${image(p,{sizes,priority})}<span class="sb-expand" aria-hidden="true">↗</span>
      </a><figcaption${priority?' class="sr"':''}>${escape(p.caption)}</figcaption>
    </figure>`;
  }
  const tabs = (items, attr, label) => `<div class="sb-tabs" data-${attr}-controls role="group" aria-label="${label}" hidden>${items.map(([id,name],i)=>`<button type="button" data-${attr}="${id}" aria-pressed="${!i}">${name}</button>`).join('')}</div>`;
  const sourcePhotos = {room:across,cart:'spice-cart',bar:'spice-return',frame:returnFrame};
  const sceneCards = spiceViews.map(v=>{
    const source = byId.get(sourcePhotos[v.id]);
    return `<figure class="sb-render" data-render="${v.id}">
    <img src="assets/stories/spice-model-${v.id}.webp" width="1440" height="990" alt="${escape(v.alt)}" loading="lazy" decoding="async">
    <figcaption><h3>${v.title}</h3><p>${v.text}</p><a class="sb-link" href="${escape(source.variants.at(-1).file)}" data-photo-reference="photo-${source.id}">View the photograph ↗</a></figcaption></figure>`;
  }).join('');
  return `<article class="sb-story" aria-labelledby="project-title">
    <header class="sb-hero">
      <div class="sb-hero-copy"><a class="return" href="work.html">${glyph(-1)} All projects</a>
        <div><p class="sb-label">Restaurant fit-out</p><h1 id="project-title">${escape(project.title)}</h1>
        <p class="sb-intro">A pani puri cart at one end. A black-and-gold bar at the other. Between them, a painted road runs past the tables. Step inside with Terranode.</p>
        <div class="sb-actions"><a class="sb-fill" href="#spice-studio" data-study-link="room">Explore in 3D <span aria-hidden="true">↗</span></a><a class="sb-link" href="#chapter-1">Follow the build ↓</a></div></div>
        <p class="sb-credit">Construction by Terranode</p></div>
      ${photograph(lead,spiceHeroSizes,true)}
    </header>
    <nav class="chapters sb-nav" aria-label="Spice Bar story">
      <a href="#chapter-1" aria-current="location">The build</a><a href="#chapter-2">The mural</a><a href="#chapter-3">3D studio</a><a href="#chapter-4">Finished room</a>
    </nav>
    <div id="gallery-title">
      <section class="chapter sb-build" id="chapter-1" aria-labelledby="sb-build-title">
        <div class="sb-heading"><div><p class="sb-label">January — March 2023</p><h2 id="sb-build-title">Building the <em>bar.</em></h2></div>
          <p>Behind the storefront, the crew set out a timber counter around the existing equipment. Its angled return is easy to pick out in the bare frame and again under the finished stone.</p></div>
        <div class="sb-build-grid">${photograph('street')}${photograph(firstFrame)}${photograph('level')}${photograph(returnFrame)}${photograph('facing')}</div>
        <a class="sb-link sb-to-frame" href="#spice-studio" data-study-link="frame">Inspect the frame model ↗</a>
      </section>
      <section class="chapter sb-wall" id="chapter-2" aria-labelledby="sb-wall-title">
        <div class="sb-heading"><div><p class="sb-label">The dining wall</p><h2 id="sb-wall-title">Painting the <em>road.</em></h2></div>
          <p>The album catches the muralist twice on the same March evening. Follow the painted road from the ladders to the view from a finished table.</p></div>
        ${tabs([['painting','First pass'],['painter','Along the wall'],['mural','Lights on']],'wall','Mural photographs')}
        <div class="sb-wall-frames">${[ ['painting','painting'],['painter',painter],['mural',mural] ].map(([id,key])=>`<div data-wall-frame="${id}">${photograph(key,'(max-width: 820px) 94vw, 74vw')}</div>`).join('')}</div>
      </section>
      <section class="chapter sb-studio" id="chapter-3" aria-labelledby="sb-studio-title">
        <div class="sb-heading"><div><p class="sb-label">Explore in 3D</p><h2 id="sb-studio-title">Inside the <em>room.</em></h2></div>
          <p>Stand at the pani puri cart and look across the dining room. The tiled bar sits against the opposite wall, just to the right of the mural.</p></div>
        <div class="sb-model" id="spice-studio">
          <div class="sb-model-bar">${tabs(spiceViews.map(v=>[v.id,v.name]),'view','Model view')}
          <div class="sb-tools" hidden><button class="sb-launch" type="button" data-launch>Rotate in 3D <span aria-hidden="true">↗</span></button>
            <div class="sb-orbit" hidden><button type="button" data-turn="-1" aria-label="Rotate model left">←</button><button type="button" data-turn="1" aria-label="Rotate model right">→</button><button type="button" data-zoom="1.15" aria-label="Zoom in">+</button><button type="button" data-zoom="0.87" aria-label="Zoom out">−</button><button type="button" data-reset>Reset view</button><button type="button" data-still>Exit 3D</button></div>
          </div></div><span class="sb-help" role="status" aria-live="polite"></span>
          <div class="sb-stage">${sceneCards}<div class="sb-canvas" data-canvas hidden></div></div>
        </div>
      </section>
      <section class="chapter sb-finish" id="chapter-4" aria-labelledby="sb-finish-title">
        <div class="sb-heading"><div><p class="sb-label">February 2024</p><h2 id="sb-finish-title">Back at the <em>counter.</em></h2></div>
        <p>From the cart, the timber wheels frame a stainless serving station. From the other end, a stool at the black bar gives you a clear view back to the mural.</p></div>
        <div class="sb-finish-grid">${photograph(across,'(max-width: 820px) 94vw, 65vw')}<div>${photograph('cart')}${photograph('return')}${photograph(shelves)}</div></div>
      </section>
    </div>
  </article>`;
}
