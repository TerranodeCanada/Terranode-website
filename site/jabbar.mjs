import { elevation, counterSection, plan } from './jabbar-drawings.mjs';

// Keep each photograph in the shared viewer once, in reading order.
const sequence = [
  [9136, 'Storefront', 'Opening night on a snowy Toronto street.'],
  [3824, 'Before', 'The deep black fascia and wraparound glazing before the fit-out.'],
  [6304, 'Before', 'The original service counter faced the dining room.'],
  [6319, 'Back of house', 'The existing cookline and extraction hood.'],
  [6313, 'Back of house', 'Exposed framing in the storage area.'],
  [7999, 'Back of house', 'Wall panels fitted around the kitchen doorway.'],
  [8952, 'Millwork', 'The slatted face in place beneath a temporary plywood top.'],
  [9045, 'Millwork', 'A white edge frames the completed counter.'],
  [9044, 'Dining room', 'Daylight across the floor before the tables came in.'],
  [9131, 'Opening', 'The centre aisle leads from the front door to the timber counter.']
];

export function jabbarEdition(project) {
  const source = new Map(project.photos.map(photo => [photo.id, photo]));
  const photos = sequence.map(([key, chapter, caption]) => {
    const photo = source.get('jabbar-' + key);
    return photo?.state === 'cleared' && photo.variants.length ? {...photo, chapter, caption} : null;
  });
  if (photos.some(p => !p) || source.size !== photos.length) return project;
  return {
    ...project, photos, storyLayout:'jabbar', title:'Jabbar Bhai Biriyani',
    reference:'Jabbar Bhai Biriyani', location:'Toronto, Ontario',
    headline:'One detail,', emphasis:'two scales.',
    narrative:'At the counter, the timber strips are close enough to touch. From the front window, the same vertical lines stretch across the rear wall around the washroom passage and kitchen door.',
    seo:{...project.seo, title:'Jabbar Bhai Biriyani | Toronto restaurant fit-out | Terranode',
      description:'Step inside Jabbar Bhai Biriyani in Toronto. Follow Terranode’s restaurant fit-out from the existing kitchen to the timber counter and explore the dining room in 3D.'}
  };
}

export const jabbarHeroSizes = '(max-width: 800px) 100vw, 58vw';
const cube = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path d="m12 1.8 9 5.1v10.2l-9 5.1-9-5.1V6.9zM3 6.9l9 5.2 9-5.2M12 12v10"/><path d="m7.5 4.4 9 5.1"/></svg>';
const paths = {
  photo:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8a1.3 1.3 0 1 0 .1 0',
  line:'M3 20h18L3 2zM7 12v4h4zM9 20v-2m5 2v-2M15 4l5 5',
  minus:'M5 12h14', plus:'M5 12h14M12 5v14',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  left:'M9 6 3 12l6 6m-6-6h18',right:'M15 6l6 6-6 6m6-6H3',
  down:'M6 15l6 6 6-6m-6 6V3'
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

function studio() {
  const actions = [['left','Turn left'],['right','Turn right'],['minus','Zoom out'],['plus','Zoom in'],['reset','Reset view'],['expand','Expand 3D view']];
  return `<section id="chapter-3" class="chapter j-studio" aria-labelledby="j-model-heading">
    <div class="j-heading"><div><p class="j-kicker">03 &nbsp; / &nbsp; Interactive study</p>
      <h2 id="j-model-heading">Inside the <em>build.</em></h2></div>
      <p>The counter sits on the right, with the kitchen door behind it. The clear aisle runs between the tables to the washroom passage on the left.</p></div>
    <div class="j-lab">
      <div class="j-canvas">
        <div class="j-fallback">${plan()}</div>
        <canvas tabindex="0" aria-label="Restaurant model. Drag to orbit. Use the arrow keys to turn and tilt, plus and minus to zoom, or Home to reset." hidden></canvas>
        <div class="j-site-photo" hidden></div>
        <div class="j-tools" hidden>
          <button class="j-compare" type="button" data-compare aria-pressed="false">${icon('photo')} Site photo</button>
          <div class="j-presets" role="group" aria-label="Model view">${[['room','Room'],['plan','Plan'],['detail','Counter']].map(([id,name])=>`<button type="button" data-viewpoint="${id}" aria-pressed="${id==='room'}">${name}</button>`).join('')}</div>
          <div class="j-actions">${actions.map(([key,name])=>`<button type="button" title="${name}" aria-label="${name}" data-action="${key}">${icon(key)}</button>`).join('')}</div>
          <span class="j-hint">Drag to turn</span>
        </div>
      </div>
      <div class="j-steps" hidden>
        <div class="j-sequence"><p class="j-tag">Build sequence</p>
          <button type="button" data-play><svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 1 15 8 4 15Z"/></svg>Play build</button></div>
        <div class="j-stages" role="group" aria-label="Construction stage">${['Shell','Millwork','Seating','Lighting'].map((name,i)=>`<button type="button" data-build="${i}" aria-pressed="${i===3}"><span>0${i+1}</span>${name}</button>`).join('')}</div>
        <p class="j-detail" aria-live="polite"></p>
        <button class="j-open" type="button" data-explode>${cube} Take the counter apart</button>
        <label class="j-separate" hidden>Separate the layers <input type="range" min="0" max="100" value="0" aria-label="Separate the counter layers"></label>
      </div>
    </div>
    <div class="j-foot"><span>Dining room &nbsp; / &nbsp; Schematic study</span><a class="j-source" href="#photo-jabbar-9131">See the finished room ${icon('down')}</a></div>
  </section>`;
}

export function jabbarStory(project, photos, {image, escape, glyph}) {
  const photo = (key, sizes='(max-width: 800px) 100vw, 46vw') => {
    const p = photos.find(p => p.id === 'jabbar-'+key);
    return `<figure id="photo-${p.id}" class="j-shot"><a data-large data-stage="${escape(p.chapter)}" href="${p.variants.at(-1).file}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes,priority:key===9136})}<span aria-hidden="true">↗</span></a><figcaption>${escape(p.caption)}</figcaption></figure>`;
  };
  return `<article class="j-story" id="gallery-title" aria-labelledby="project-title">
    <header class="j-cover">
      <div class="j-intro">
        <a href="work.html" class="return">${glyph(-1)} All projects</a>
        <div>
          <p class="j-kicker">Restaurant fit-out &nbsp; / &nbsp; Toronto, ON</p>
          <h1 id="project-title">${escape(project.title)}</h1>
          <p class="j-lede">Through the snow, a room lined in warm timber. Follow Terranode’s work from the old counter to opening night.</p>
        </div>
        <div class="j-links"><a class="j-open" href="#chapter-3">${cube} Explore in 3D</a><a class="j-read" href="#chapter-1">Follow the build ${icon('down')}</a></div>
      </div>
      <div class="j-plate">
        <div class="j-elevation">${photo(9136,jabbarHeroSizes)}${elevation()}</div>
        <div class="j-foot"><span>Fig. 01 &nbsp; / &nbsp; Street elevation</span>
          <div class="j-switch" role="group" aria-label="Storefront view" hidden><button type="button" aria-pressed="true" data-front="photo">${icon('photo')} Photo</button><button type="button" aria-pressed="false" data-front="drawing">${icon('line')} Drawing</button></div>
        </div>
      </div>
    </header>
    <nav class="chapters j-nav" aria-label="Project chapters">
      <a href="#chapter-1" aria-current="location"><span>01</span> Before</a>
      <a href="#chapter-2"><span>02</span> Construction</a>
      <a href="#chapter-3"><span>03</span> 3D study</a>
      <a href="#chapter-4"><span>04</span> Opening</a>
      <a href="#scope-title">Project scope ↓</a>
    </nav>
    <section class="chapter j-before" id="chapter-1" aria-labelledby="j-before-heading">
      <div class="j-heading"><div><p class="j-kicker">01 &nbsp; / &nbsp; Existing conditions</p><h2 id="j-before-heading">A corner of <em>glass.</em></h2></div>
        <p>Windows turn the corner of the building. In the old dining room, a green counter stood beside the glass, with planting suspended above it. The new work would be visible from the street.</p></div>
      <div class="j-pair">${photo(3824)}${photo(6304)}</div>
    </section>
    <section class="chapter j-build" id="chapter-2" aria-labelledby="j-build-heading">
      <div class="j-heading"><div><p class="j-kicker">02 &nbsp; / &nbsp; Construction</p><h2 id="j-build-heading">Behind the <em>kitchen door.</em></h2></div>
        <p>The kitchen already had a stainless hood and cookline. Along the service wall, new panels had to fit around the door frame, electrical boxes and fire protection equipment.</p></div>
      <div class="j-trio">${photo(6319,'(max-width:800px) 100vw, 34vw')}${photo(6313,'(max-width:800px) 60vw, 20vw')}${photo(7999,'(max-width:800px) 100vw, 34vw')}</div>
      <div class="j-joinery">
        <div class="j-join-copy"><p class="j-kicker">Millwork &nbsp; / &nbsp; Detail 01</p>
          <h2>The first <em>slat.</em></h2>
          <p>Look along the face of the counter. Narrow strips of timber stand proud of a darker backing. Each gap casts a shadow that deepens as you move to one side.</p>
          <div class="j-sample">${counterSection()}</div>
          <a class="j-read" href="#chapter-3" data-jump-detail>Explore the layers ${icon('down')}</a>
        </div>
        ${photo(8952,'(max-width: 800px) 100vw, 54vw')}
      </div>
      <div class="j-finish">${photo(9045,'(max-width:800px) 100vw, 56vw')}<div><p class="j-kicker">Millwork &nbsp; / &nbsp; Detail 02</p>
        <h2>A white <em>return.</em></h2><p>With the temporary plywood gone, the white top turns down at the end of the counter. Shorter pale strips pick up that edge and carry it across the face, each one stopping at a different height.</p></div></div>
    </section>
    ${studio()}
    <section class="chapter j-opening" id="chapter-4" aria-labelledby="j-opening-heading">
      <div class="j-heading"><div><p class="j-kicker">04 &nbsp; / &nbsp; Opening</p><h2 id="j-opening-heading">From daylight <em>to dinner.</em></h2></div>
        <p>Before the furniture arrived, sunlight reached right across the tiles. Now the banquettes follow the windows, black tables flank the aisle and the track lights pick out the timber.</p></div>
      <div class="j-last">${photo(9044,'(max-width:800px) 100vw, 32vw')}${photo(9131,'(max-width:800px) 100vw, 60vw')}</div>
    </section>
  </article>`;
}
