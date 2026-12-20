import { fairground, plan } from './spice-illustrations.mjs';
import { spiceViews } from '../dist/spice-views.js';

export const spiceHeroSizes = '(max-width: 880px) 100vw, (max-width: 1200px) and (max-aspect-ratio: 11/10) 100vw, 64vw';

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
  facing: [1086,1448,'Black triangular tiles with brass-coloured accents wrap the angled bar below a dark stone top.'],
  painting: [1448,1086,'A muralist paints the landscape between two green fields while the winding road is still bare.'],
  cart: [1536,1024,'A green cart with timber wheels, stainless serving equipment and an illuminated Pani Puri Center sign.'],
  return: [1536,1024,'Black pedestal stools and a faceted bar counter in the foreground with the dining mural beyond.']
};

const sequence = [
  [lead,'The finished room','The painted landscape runs past the tables beside the pani puri cart.'],
  ['street','The build','Spice Bar’s street frontage, January 2023.'],
  [firstFrame,'The build','The first section of the frame goes in.'],
  ['level','The build','The crew checks the top edge of the frame.'],
  [returnFrame,'The build','The timber returns around an opening for equipment.'],
  ['facing','The build','By March, the triangular facing follows the turn beneath the stone top.'],
  ['painting','The mural','March 7, 2023. The artist works into the trees beside an open stretch of road.'],
  [painter,'The mural','The artist works on the figures at the second stall.'],
  [mural,'The mural','With the lights on, the road winds under the pink Spice Bar sign.'],
  [across,'The finished room','From behind the pani puri cart, the tiled bar faces back across the room beside the glass entrance.'],
  ['cart','The finished room','Timber spokes stand out against the green front of the pani puri cart.'],
  ['return','The finished room','The angled stone top turns past the stools, just to the right of the mural.'],
  [shelves,'The finished room','Light catches the bottles and steel behind the bar.']
];

export function spiceEdition(project) {
  const originals = new Map(project.photos.map(p => [p.id, p]));
  originals.set(across,{
    id:across,state:'cleared',alt:'View from behind the green cart toward the black-and-gold bar on the far wall, with the entrance to its right.',
    originalWidth:1536,originalHeight:1024,desktop:[50,50],mobile:[50,50],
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
        variants: (key === 'facing' ? [480,860,1086] : [480,860,1440]).map(width => ({
          file: `assets/stories/spice-${key === "facing" ? "facing-clean" : key}-${width}.webp`, width, height: Math.round(width * originalHeight / originalWidth)
        }))
      };
    }
    const dimensions = key === painter ? [1448,1086] : [lead,mural].includes(key) ? [1536,1024] : null;
    if (dimensions) base = {...base, originalWidth:dimensions[0], originalHeight:dimensions[1]};
    return {...base, chapter, caption};
  });
  return {
    ...project, storyLayout: 'spiceBar', photos,
    headline: 'A fairground', emphasis: 'at the table.',
    narrative: 'The spokes of the cart wheels echo the Ferris wheel on the wall. Across the room, gold triangles catch the light below the stone counter.',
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
    <figcaption><p class="sb-label">Study 0${spiceViews.indexOf(v)+1} / 04</p><h3>${v.title}</h3><p>${v.text}</p>
      <button type="button" class="sb-next" data-inspect="${v.id==='cart'?'cart':'bar'}" hidden>Take the ${v.id==='cart'?'cart':'bar'} apart ↗</button><a class="sb-link" href="${escape(source.variants.at(-1).file)}" data-photo-reference="photo-${source.id}">View the photograph ↗</a></figcaption></figure>`;
  }).join('');
  const lookouts = [
    [across, 'Across the room', 11, 48],
    ['cart', 'The cart', 31, 65],
    ['return', 'At the bar', 68, 60],
    [shelves, 'Behind the bar', 87, 26]
  ];
  const stages = [
    ['Setting out', 'Inside the storefront, the first timber partitions mark out the bar. Even at this stage, you can see where the counter will turn.', 'street', firstFrame],
    ['Turning the corner', 'The rails turn back along the wall, leaving room for equipment behind the bar. A long level bridges the uprights as the crew aligns the two sides.', 'level', returnFrame],
    ['Fitting the stone', 'The crew carries the triangular pattern around the corner. A slim overhang of dark stone casts a shadow along the top row of tile.', 'facing']
  ];
  const modelIcon = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7zm0 20V12m9-5-9 5-9-5m4.5-2.5 9 5"/></svg>`;
  return `<article class="sb-story" aria-labelledby="project-title">
    <header class="sb-hero">
      <div class="sb-hero-copy">
        <a class="return" href="work.html">${glyph(-1)} All projects</a>
        <div class="sb-title">
          <p class="sb-label">Restaurant fit-out</p>
          <h1 id="project-title">${escape(project.title)}</h1>
          <p class="sb-intro">A pani puri cart faces a black-and-gold bar. Between them, a painted road winds past the tables.</p>
          <div class="sb-actions"><a class="sb-fill" href="#spice-studio" data-study-link="room">${modelIcon} Explore in 3D</a>
          <a class="sb-link" href="#chapter-1">The build <span aria-hidden="true">↓</span></a></div>
        </div>
        ${fairground()}
      </div>
      <div class="sb-window">
        ${photograph(lead,spiceHeroSizes,true)}
        <a class="sb-hot sb-to-cart" href="#spice-studio" data-study-link="cart" aria-label="Explore the pani puri cart in 3D"><i aria-hidden="true"></i><span>Cart in 3D</span></a>
        <a class="sb-hot sb-to-wall" href="#chapter-2" aria-label="See the mural take shape"><i aria-hidden="true"></i><span>See the mural</span></a>
      </div>
    </header>
    <nav class="chapters sb-nav" aria-label="Spice Bar story">
      <a href="#chapter-1" aria-current="location"><span>01</span> The build</a>
      <a href="#chapter-2"><span>02</span> The mural</a>
      <a href="#chapter-3"><span>03</span> 3D studio</a>
      <a href="#chapter-4"><span>04</span> Room tour</a>
    </nav>
    <div id="gallery-title">
      <section class="chapter sb-build" id="chapter-1" aria-labelledby="sb-build-title">
        <div class="sb-journal">
          <p class="sb-label">Terranode &nbsp; / &nbsp; January – March 2023</p>
          <h2 id="sb-build-title">Building the <em>bar.</em></h2>
          <div class="sb-index" aria-label="Build stages" role="group">
            ${stages.map(([title,text],i)=>`<a href="#sb-step-${i}" ${i?'':'aria-current="step"'}><span>0${i+1}</span>${title}<span aria-hidden="true">↘</span></a>`).join('')}
          </div>
          <a class="sb-link" href="#spice-studio" data-study-link="frame">${modelIcon} Inspect the timber frame</a>
        </div>
        <div class="sb-log">
          ${stages.map(([title,text,one,two],i)=>`<section id="sb-step-${i}" class="sb-step">
            <div class="sb-pair">${photograph(one,'(max-width: 880px) 44vw, 26vw')}
            ${two?photograph(two,'(max-width: 880px) 53vw, 32vw'):`<a class="sb-detail" href="#spice-studio" data-study-link="bar" data-open-layers><img src="assets/stories/spice-model-bar.webp" alt="Black and gold tiled return with pedestal stools" width="1440" height="990" loading="lazy"><span>${modelIcon} Take the bar apart ↗</span></a>`}</div>
            <h3>${title}</h3><p>${text}</p>
          </section>`).join('')}
        </div>
      </section>
      <section class="chapter sb-wall" id="chapter-2" aria-labelledby="sb-wall-title">
        <div class="sb-heading">
          <div><p class="sb-label">The dining wall &nbsp; / &nbsp; March 2023</p>
            <h2 id="sb-wall-title">Painting the <em>road.</em></h2></div>
          <p>The first coat leaves a strip of bare wall between two street stalls. In the finished mural, that strip becomes a road winding towards the pink glow of the Spice Bar sign.</p>
        </div>
        <div class="sb-compare" hidden>
          <div class="sb-reveal">
            <img src="assets/stories/spice-mural-display-2400.webp" srcset="assets/stories/spice-mural-display-1280.webp 1280w, assets/stories/spice-mural-display-2400.webp 2400w, assets/stories/spice-mural-display-3200.webp 3200w" sizes="(max-width: 600px) 100vw, 94vw" width="3200" height="1250" loading="lazy" decoding="async" draggable="false" alt="The finished dining wall with the illuminated Spice Bar sign">
            <div class="sb-before"><img src="${byId.get(painter).variants.at(-1).file}" width="1448" height="1086" loading="lazy" decoding="async" draggable="false" alt="The artist at the wall before the landscape was filled in"></div>
            <div class="sb-split" aria-hidden="true"><span>${glyph(-1)}${glyph()}</span></div>
            <input id="sb-split" type="range" min="0" max="100" value="38" aria-label="Compare the mural in progress with the finished mural" aria-describedby="sb-drag">
          </div>
          <div class="sb-compare-foot"><button data-split="100" type="button">In progress</button><span id="sb-drag">Drag to compare</span><button data-split="0" type="button">Lights on</button></div>
        </div>
        <div class="sb-wall-frames">
          ${['painting',painter,mural].map(key=>photograph(key,'(max-width: 600px) 55vw, 29vw')).join('')}
        </div>
      </section>
      <section class="chapter sb-studio" id="chapter-3" aria-labelledby="sb-studio-title">
        <div class="sb-heading">
          <div><p class="sb-label">Interactive 3D studio</p><h2 id="sb-studio-title">Inside the <em>room.</em></h2></div>
          <p>Stand at the cart and look past the last table. The bar sits across the room, just to the right of the mural. Explore the timber, steel and stone that give the two counters such different profiles.</p>
        </div>
        <div class="sb-model" id="spice-studio" tabindex="-1">
          <div class="sb-model-bar">
            ${tabs(spiceViews.map(v=>[v.id,v.name]),'view','Model view')}
            <div class="sb-tools" hidden>
              <button class="sb-launch" type="button" data-launch>${modelIcon} Rotate in 3D</button>
              <div class="sb-orbit" hidden>
                <button type="button" data-turn="-1" aria-label="Rotate model left">←</button>
                <button type="button" data-turn="1" aria-label="Rotate model right">→</button>
                <button type="button" data-zoom="0.87" aria-label="Zoom out">−</button>
                <button type="button" data-zoom="1.15" aria-label="Zoom in">+</button>
                <button type="button" data-reset>Reset view</button>
                <button type="button" data-still>Exit 3D</button>
              </div>
            </div>
          </div>
          <div class="sb-stage">
            ${sceneCards}
            <div class="sb-canvas" data-canvas hidden></div>
          </div>
          <div class="sb-explorer" hidden>
            <div class="sb-axis">
              <span>Together</span>
              <input type="range" data-layers step="1" aria-label="Separate the parts of the counter" value="0" min="0" max="100">
              <span>Apart</span>
            </div>
            <button class="sb-fill" type="button" data-assemble>Take apart</button>
          </div>
          <span class="sb-help" role="status" aria-live="polite"></span>
        </div>
      </section>
      <section class="chapter sb-finish" id="chapter-4" aria-labelledby="sb-finish-title">
        <div class="sb-atlas">
          <div>
            <p class="sb-label">Room tour &nbsp; / &nbsp; February 2024</p>
            <h2 id="sb-finish-title">Pull up <em>a seat.</em></h2>
            <p class="sb-plan-guide" hidden>Choose a number to see the room from four different positions.</p>
          </div>
          <div class="sb-map" data-look-controls role="group" aria-label="Select a position in the dining room" hidden>
            ${plan()}
            ${lookouts.map(([,title,x,y],i)=>`<button type="button" data-look="${i}" style="--x:${x}%;--y:${y}%" aria-label="${i+1}. ${title}" aria-pressed="${!i}">${i+1}</button>`).join('')}
          </div>
        </div>
        <div class="sb-visit">
          ${lookouts.map(([key,title],i)=>`<div data-look-frame="${i}">${photograph(key,'(max-width: 880px) 94vw, 59vw')}</div>`).join('')}
          <div class="sb-walk" hidden>
            <div aria-live="polite" aria-atomic="true"><span data-stop-number></span><h3 data-stop-name></h3></div>
            <button type="button" aria-label="Previous position" data-walk="-1">${glyph(-1)}</button>
            <button type="button" aria-label="Next position" data-walk="1">${glyph()}</button>
          </div>
        </div>
      </section>
    </div>
  </article>`;
}
