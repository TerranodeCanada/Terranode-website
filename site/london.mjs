// The first three photographs tell the story at a glance. Each appears only
// once in the page. The player reuses these same photographs in time order.
const scenes = [
  ['Before', 'May – Jul 2023', 'The empty shop', ['empty', 'column', 'lift']],
  ['During', 'Aug – Sep 2023', 'Below the floor', ['slab', 'drains', 'walls']],
  ['During', 'Sep – Oct 2023', 'Forming the curve', ['curve', 'steel', 'paint']],
  ['During', 'Oct 2023', 'Fitting the counter', ['install', 'shelves', 'glass']],
  ['Opening', 'Nov 2023', 'Opening the doors', ['front', 'lights', 'ledge']],
  ['After', 'Mar 2025', 'Behind the glass', ['line', 'service', 'till']],
  ['After', 'Mar 2025', 'The finished room', ['room', 'bar', 'seating']]
];

const icon = path => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="${path}"/></svg>`;
const play = icon('M6 3.8v16.4L20 12Z');
const pause = icon('M5 4h5v16H5zm9 0h5v16h-5z');
const startButton = (label, scene = 0) =>
  `<button type="button" class="replay-build" data-start="${scene}" aria-haspopup="dialog" hidden>${play}${label}</button>`;

export function londonStory(project, photos, {image, escape, glyph}) {
  const views = new Map(photos.map(p => [p.view, p]));
  const ordered = [];
  const photo = (view, wide, narrow, label = '') => {
    const p = views.get(view);
    if (!p) throw new Error('Missing London photograph for ' + view);
    ordered.push(p.id);
    const sizes = `(max-width:700px) ${narrow}vw, ${wide}vw`;
    const date = p.chapter.split(' · ')[1];
    const text = escape(p.caption) + (p.displayCredit ? ' · ' + escape(p.displayCredit) : '');
    return `<figure id="photo-${escape(p.id)}" data-view="${view}">
      <a class="frame" href="${escape(p.variants.at(-1).file)}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge photograph. ${escape(p.chapter)}. ${escape(p.alt)}">
        ${image(p, {sizes, priority:Boolean(label), draggable:false})}
        ${label ? `<b aria-hidden="true"><em>${label}</em><time datetime="${p.date}">${date}</time></b>` : ''}
        <span aria-hidden="true">↗</span>
      </a>
      <figcaption class="sr"><span data-caption>${text}</span></figcaption>
    </figure>`;
  };
  const title = (date, heading, copy) => `<div class="spread-title">
    <div><p class="spread-date">${date}</p><h2>${heading}</h2></div>
    <p>${copy}</p>
  </div>`;
  const labels = ['The shop', 'Drainage', 'Bulkhead', 'Counter', 'Opening', 'Service line', 'Interior'];
  const controls = scenes.map(([phase, date, name, shots], i) =>
    `<button type="button" data-scenes="${shots.join(' ')}" data-period="${date}" data-phase="${phase}" data-title="${name}" aria-label="${i+1}. ${labels[i]}, ${date}"><span>${labels[i]}</span></button>`);
  const content = `<header class="london-head inset">
    <div class="london-name"><h1 id="project-title">${escape(project.title)}</h1><em>${escape(project.location)}</em></div>
    <a class="return" href="work.html">${glyph(-1)} All projects</a>
    ${startButton('Play the build')}
  </header>
  <div class="inset story london" id="gallery-title">
    <div class="london-cover" aria-label="Before, during and after" role="group">
      ${photo('empty',30,50,'Before')}
      ${photo('install',30,50,'During')}
      ${photo('room',60,100,'After')}
    </div>
    <nav class="chapters" aria-label="Build timeline">
      <a href="#chapter-1" aria-current="location"><span>01</span> Before</a>
      <a href="#chapter-2"><span>02</span> During</a>
      <a href="#chapter-3"><span>03</span> After</a>
      <a href="#scope-title">Scope ↓</a>
    </nav>
    <section class="chapter" id="chapter-1" tabindex="-1" aria-label="Before">
      ${title('May – July 2023', 'The empty <em>shop.</em>', 'Two rows of track lights ran from the storefront to the back wall. In July, we brought in a lift to start work overhead.')}
      <div class="spread original">
        ${photo('column',35,43)}
        ${photo('lift',55,57)}
      </div>
    </section>
    <section class="chapter" id="chapter-2" tabindex="-1" aria-label="During construction">
      ${title('August – September 2023', 'Beneath the <em>floor.</em>', 'We opened the slab to run the new drains. With the trenches closed, steel studs marked out the rooms behind the kitchen.')}
      <div class="spread services-run">
        ${photo('slab',38,100)}
        ${photo('drains',18,37)}
        ${photo('walls',34,63)}
      </div>
      ${title('September – October 2023', 'Turning the <em>corner.</em>', 'Above the service line, the steel frame gave the bulkhead its shape. Drywall followed the bend around the end of the bar.')}
      <div class="spread radius">
        ${photo('steel',30,100)}
        ${photo('curve',60,50)}
        ${photo('paint',30,50)}
      </div>
      <div class="spread fit-out">
        ${photo('shelves',19,41)}
        ${photo('glass',24,59)}
        ${photo('lights',47,100)}
      </div>
      <p class="spread-note"><time datetime="2023-11-04">4 November 2023</time> The menu boards light up while the glass is still under wraps.</p>
    </section>
    <section class="chapter" id="chapter-3" tabindex="-1" aria-label="After">
      ${title('November 2023', 'Open for <em>business.</em>', 'From outside, the coffee bar glows through the front window. Up close, a strip of light picks out each tile below the ledge.')}
      <div class="spread opening">
        ${photo('ledge',38,100)}
        ${photo('front',52,100)}
      </div>
      <div id="interior" tabindex="-1">
        ${title('Return visit &nbsp; / &nbsp; 21 March 2025', 'Inside <em>Mr. Puffs.</em>', 'From the tables by the mirrors, you can see how the wood shelves curve around the end of the coffee bar and meet the glass display.')}
        <div class="spread finished">
          ${photo('bar',44,100)}
          ${photo('seating',46,100)}
          ${photo('line',60,100)}
          ${photo('service',30,50)}
          ${photo('till',30,50)}
        </div>
        <div class="finish-foot"><p>From the dining room to the staff side of the counter.</p>${startButton('Play the finished interior',5)}</div>
      </div>
    </section>
  </div>
  <dialog class="build-player" id="build-player" aria-label="Mr. Puffs construction timeline">
    <div class="film-wrap">
      <div class="film-heading">
        <div><b>Mr. Puffs</b><span>London, Ontario</span></div>
        <button type="button" class="end-build" aria-label="Close timeline"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="26" height="26" stroke="currentColor" stroke-width="1.5"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      </div>
      <div class="film-board"></div>
      <div class="film-base">
        <div class="now-playing" aria-live="polite" aria-atomic="true"><small></small><p></p></div>
        <div class="film-actions">
          <button type="button" class="prev-scene" aria-label="Previous scene">${glyph(-1)}</button>
          <button type="button" class="play-scene" aria-label="Pause timeline">${pause}${play}</button>
          <button type="button" class="next-scene" aria-label="Next scene">${glyph()}</button>
        </div>
        <div class="film-count" aria-hidden="true"></div>
      </div>
      <div role="group" class="film-strip" aria-label="Choose a moment">${controls.join('')}</div>
    </div>
  </dialog>`;
  if (ordered.join() !== photos.map(p => p.id).join()) throw new Error('Check London gallery order');
  const sequence = scenes.flatMap(([, , , shots]) => shots);
  if (new Set(sequence).size !== sequence.length || sequence.length !== views.size ||
      !sequence.every(view => views.has(view)) || views.get(scenes.at(-1)[3][0]).id !== project.coverId) {
    throw new Error('Check London playback sequence and final cover');
  }
  return content;
}
