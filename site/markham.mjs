// Each view has one gallery position. The cover also previews the finished
// stone, which belongs after the first lighting test in the gallery.
const moments = [
  ['Site care', '8 – 9 Aug 2026', 'Protecting the home', 'Site care', 'protection covered'],
  ['During', 'Jun – Aug 2026', 'An entrance to the basement suite', 'Basement', 'forms stair suite'],
  ['During', '12 – 13 Jul 2026', 'Behind the stone', 'Lighting', 'install hood grid'],
  ['Kitchen', 'Jul – Dec 2026', 'From first light to finished stone', 'Stone', 'edge test room'],
  ['Work in progress', 'Jun – Nov 2026', 'The main house porch', 'Porch', 'excavation formwork landing'],
  ['Work in progress', '2 Oct 2026', 'Framing the canopy', 'Framing', 'framing'],
  ['Work in progress', '2 Oct 2026', 'Lifting the timber roof', 'Lift-off', 'lift'],
  ['Work in progress', '18 Oct 2026', 'Where the two gables meet', 'Gables', 'junction'],
  ['Markham, Ontario', 'Apr – Dec 2026', 'The kitchen, before and after', 'Kitchen', 'kitchen complete']
];
const icon = path => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="${path}"/></svg>`;
const play = icon('M6 3.8v16.4L20 12Z');
const start = (label, i=0) => `<button class="replay-build" type="button" data-start="${i}" aria-haspopup="dialog" hidden>${play}${label}</button>`;

function timeline(glyph) {
  const steps = moments.map(([phase, date, title, label, views], i) =>
    `<button type="button" data-scenes="${views}" data-period="${date}" data-phase="${phase}" data-title="${title}" aria-label="${i+1}. ${label}, ${phase}, ${date}"><span>${label}</span></button>`);
  return `<dialog class="build-player markham-film" id="build-player" aria-label="Alai Node I renovation timeline">
    <div class="film-wrap">
      <div class="film-heading">
        <div><b>Alai Node I</b><span>Markham, Ontario</span></div>
        <button type="button" class="end-build" aria-label="Close timeline"><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      </div>
      <div class="film-board"></div>
      <div class="film-base">
        <div class="now-playing" aria-live="polite" aria-atomic="true"><small></small><p></p></div>
        <div class="film-actions">
          <button type="button" class="prev-scene" aria-label="Previous scene">${glyph(-1)}</button>
          <button type="button" class="play-scene" aria-label="Pause timeline">${icon('M5 4h5v16H5zm9 0h5v16h-5z')}${play}</button>
          <button type="button" class="next-scene" aria-label="Next scene">${glyph()}</button>
        </div>
        <div class="film-count" aria-hidden="true"></div>
      </div>
      <div role="group" class="film-strip" aria-label="Choose a moment">${steps.join('')}</div>
    </div>
  </dialog>`;
}

// Matching diagrammatic elevations of the atrium bay, traced from the garden
// views. The flanking walls break off at the same point in both studies.
function elevations() {
  function pane(x,y,w,h,door=false) {
    return `<g transform="translate(${x},${y})" class="${door?'entry-glass':'window-glass'}">
      <rect width="${w}" height="${h}" fill="currentColor" fill-opacity="${door?'.19':'.045'}" stroke-width="1.65"/>
      <rect x="3" y="3" width="${w-6}" height="${h-6}"/>
      <path d="M5 18l9-9m-7 13L18 11" opacity=".5"/>
      ${door?`<path d="M6 6h${w-12}v${h-15}H6z"/><circle cx="${w-4.5}" cy="${h*.56}" r="1.5" fill="currentColor"/>`:`<path d="M-2 ${h+2}h${w+4}"/>`}
    </g>`;
  }
  function bay(after) {
    const name=after?'Entrance in progress':'Original openings';
    const upper=[[62,31],[105,46],[163,31]].map(([x,w])=>
      `${pane(x,60,w,59)}${pane(x,121,w,59)}`).join('');
    const side=after?58:83;
    return `<div>
      <svg role="img" aria-label="${after?'Central door and sidelight below the new gable, with a window on either side.':'Two side doors flank a shorter centre window beneath three tall panes.'}" viewBox="0 0 256 312" fill="none" stroke="currentColor" stroke-width="1">
        <path opacity=".4" d="M6 48H250M6 53H250M13 55V284M243 55V284M13 182H243M13 275H243M13 285H243M30 41V292M226 41V292" stroke-dasharray="2 4"/>
        <path d="M10 48H53V275H203V48H246M11 52H53M203 52H245M6 276H250" stroke-width="1.35"/>
        <path d="M53 48L128 16L203 48H53ZM78 37V48M102 27V48M128 16V48M154 27V48M178 37V48"/>
        ${upper}
        ${pane(62,191,31,side,!after)}${pane(163,191,31,side,!after)}
        ${after ? pane(105,191,12,83)+pane(118,191,33,83,true) : pane(105,191,46,58)}
        ${after?`<g stroke-width="1.6"><path d="M26 42L128 3L230 42V50H26ZM29 42H227M40 42L128 9L216 42" fill="var(--paper)"/>
          <path d="M34 50v224h6V50M216 50v224h6V50M25 278h206v6H25zM28 284v14h200v-14"/>
          <path stroke-width=".8" d="M99 21h58M86 26h84M73 31h110M60 36h136" opacity=".55"/></g>`:
          `<path d="M33 276v5h190v-5M38 281v17M218 281v17M86 281v17M170 281v17"/>`}
        <path d="M18 298H238M8 301H248" opacity=".65"/>
      </svg>
      <p>${name}</p>
    </div>`;
  }
  return `<aside class="elevations" aria-label="Garden elevation studies">
    <div class="elevation-legend">
      <p class="spread-date">Garden elevation</p>
      <p>The new central door sits beneath the three tall windows. Work continues on the steps and the canopy above.</p>
      <small>Opening study · Not to scale</small>
    </div>
    ${bay(false)}${bay(true)}
  </aside>`;
}

function study() {
  return `<section class="chapter study" id="chapter-4" tabindex="-1" aria-labelledby="study-title">
    <div class="drawing">
      <a href="assets/atelier/markham-kitchen-1536.webp" aria-label="Open the kitchen image" class="drawing-link">
        <img loading="lazy" decoding="async" alt="View looking down on the L-shaped kitchen, with the glowing island parallel to the short return."
          src="assets/atelier/markham-kitchen-860.webp" srcset="assets/atelier/markham-kitchen-540.webp 540w, assets/atelier/markham-kitchen-860.webp 860w, assets/atelier/markham-kitchen-1536.webp 1536w" sizes="(max-width:880px) 100vw, 57vw" width="1536" height="1024">
        <span aria-hidden="true">↗</span>
      </a>
      <dialog class="drawing-dialog" aria-label="Markham, Ontario"><button type="button" aria-label="Close image">×</button></dialog>
      <div class="island-stage" hidden>
        <canvas aria-label="Interactive 3D study of the curved stone, lighting panel and wood base. Drag or press the arrow keys to turn the island." tabindex="0"></canvas>
        <div class="turn" role="group" aria-label="Rotate model">
          <button type="button" data-turn="-1" aria-label="Rotate left">←</button>
          <button type="button" data-reset aria-label="Reset model view">Reset</button>
          <button type="button" data-turn="1" aria-label="Rotate right">→</button>
        </div>
      </div>
    </div>
    <div class="study-text">
      <p class="spread-date">Architectural study</p>
      <h2 id="study-title">Inside the <em>island.</em></h2>
      <p class="study-note">The island runs parallel to the shorter wall of the kitchen. From above, you can see how its curved edge reaches past the dark wood base.</p>
      <div class="study-controls" hidden>
        <div class="switches" hidden>
          <label>Backlight<input type="checkbox" role="switch" checked name="light"></label>
          <label>Separate layers<input type="checkbox" role="switch" checked name="layers"></label>
        </div>
        <button class="model-trigger" type="button">Explore the island in 3D <span aria-hidden="true">↗</span></button>
      </div>
      <p class="study-id" aria-live="polite">Markham, Ontario</p>
    </div>
  </section>`;
}

export function markhamStory(project, photos, {image, escape, glyph}) {
  const byView = new Map(photos.map(p => [p.view,p]));
  const sequence = moments.flatMap(m => m[4].split(' '));
  if (byView.size !== photos.length || new Set(sequence).size !== photos.length ||
    sequence.length !== photos.length || !sequence.every(v=>byView.has(v)) ||
    byView.get('room').id !== project.coverId) throw Error('Check Markham timeline and cover.');
  const order = [];
  const stages = {
    excavation:['01','Excavation'], formwork:['02','Formwork'], landing:['03','Partially finished'],
    framing:['01','Roof framing'], lift:['02','Lift-off'], junction:['03','Gable junction']
  };
  const coverPhoto=byView.get('room');
  const frame = (view, wide, narrow, label='') => {
    const p = byView.get(view);
    order.push(p.id);
    const sizes = `(max-width:700px) ${narrow}vw, ${wide}vw`;
    const text = escape(project.location || '');
    const [number,short] = stages[view] || [];
    const care = view==='protection';
    const seconds = care ? 9 : ['framing','lift','junction'].includes(view) ? 6 : 0;
    const videoName = care ? 'Site protection walkthrough' : short;
    const media = !seconds ? '' : `
      <video controls muted playsinline preload="none" width="${p.originalWidth}" height="${p.originalHeight}" data-seconds="${seconds}"
        src="assets/stories/markham-${view}.mp4" poster="${escape(p.variants.at(-1).file)}"
        aria-label="${videoName}. ${care?'':'Work in progress. '}${escape(p.alt)}"></video>
      <button type="button" class="play-clip" aria-label="Play ${videoName.toLowerCase()}, ${seconds} seconds" hidden>
        <span>${play}</span><time datetime="PT${seconds}S">0:0${seconds}</time>
      </button>`;
    return `<figure id="photo-${escape(p.id)}" data-view="${view}">
      <a class="frame" href="${escape(p.variants.at(-1).file)}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge image. ${escape(p.chapter)}. ${escape(p.alt)}">
        ${image(p,{sizes, priority:!!label, draggable:false})}
        <span aria-hidden="true">↗</span>
      </a>${media}
      ${short ? `<div class="site-label"><span>${number}</span> ${short}</div>` : ''}
      <figcaption class="sr"><span data-caption>${text}</span></figcaption>
    </figure>`;
  };
  const title = (date, heading, description, active=false) => `<div class="spread-title">
      <div><div class="dateline"><p class="spread-date">${date}</p>${active?'<span class="work-status">Work in progress</span>':''}</div><h2>${heading}</h2></div>
      <p>${description}</p>
    </div>`;
  const page = `<header class="london-head markham-head inset">
    <div class="london-name"><h1 id="project-title">${escape(project.title)}</h1><em>Markham, Ontario</em></div>
    <a class="return" href="projects">${glyph(-1)} All projects</a>
    ${start('Play the build')}
  </header>
  <div class="inset story london markham" id="gallery-title">
    <div class="london-cover" aria-label="Before, during and after" role="group">
      ${frame('kitchen',30,50,'Before')}
      ${frame('install',30,50,'During')}
      <a class="frame" data-view="room" data-cover-preview href="${escape(coverPhoto.variants.at(-1).file)}" aria-label="Enlarge the finished kitchen. ${escape(coverPhoto.alt)}">
        ${image(coverPhoto,{sizes:'(max-width:700px) 100vw, 60vw',priority:true,draggable:false})}
        <span aria-hidden="true">↗</span>
      </a>
    </div>
    <nav class="chapters" aria-label="Renovation timeline">
      <a href="#chapter-1" aria-current="location"><span>01</span> Site care</a>
      <a href="#chapter-2"><span>02</span> During</a>
      <a href="#chapter-3"><span>03</span> After</a>
      <a href="#chapter-4"><span>04</span> In 3D</a>
      <a href="#scope-title">Scope ↓</a>
    </nav>
    <section class="chapter care" id="chapter-1" tabindex="-1" aria-label="Site care">
      ${title('8 – 9 August 2026','Protecting <em>the home.</em>', 'The rooms we pass through deserve the same care as the rooms we renovate. We covered the floors and stairs with drop cloths and wrapped the railings and built-ins to protect them from dust and scuffs.')}
      <div class="spread safeguarding">${frame('protection',28,100)}${frame('covered',36,100)}</div>
    </section>
    <section class="chapter" id="chapter-2" tabindex="-1" aria-label="During construction">
      ${title('June – August 2026','A stair <em>below grade.</em>', 'Beside the house, we cast a concrete stair down to the basement suite. A speckled grey finish wraps over the top step and down the walls to the landing.')}
      <div class="spread access">${frame('forms',25,40)}${frame('stair',42,60)}${frame('suite',25,100)}</div>
      ${title('July – December 2026','Behind the <em>stone.</em>', 'We fitted light panels around the range hood and along the curve of the island. In the finished kitchen, the backlight brings out the amber veins all the way to the edge of the stone.')}
      <div class="spread illumination">
        ${frame('hood',22,50)}${frame('grid',22,50)}${frame('edge',22,50)}${frame('test',22,50)}
        ${frame('room',49,100)}
      </div>
      <div class="stone-key"><p><time datetime="2026-07-15">July</time> Installation and first light</p><p><time datetime="2026-12-16">December</time> The finished island</p></div>
      ${title('June – November 2026','The main <em>porch.</em>', 'We excavated below the atrium windows and braced the timber forms for the porch walls. The stone treads are in place, and work continues on the garden steps and landing.',true)}
      <div class="spread porch">${frame('excavation',43,100)}${frame('formwork',28,50)}${frame('landing',23,50)}</div>
      ${title('October 2026','The canopy <em>lift.</em>', 'We framed the timber roof on the ground. A crane lifted it above the atrium, where the new gable meets the existing glass roof. Temporary posts still support the canopy.',true)}
      <div class="spread canopy-lift">${frame('framing',31,100)}${frame('lift',31,100)}${frame('junction',31,100)}</div>
      <div class="canopy-foot"><p>2 &amp; 18 October 2026 <span>·</span> Site footage</p>${start('Play all three clips · 18 s',5)}</div>
      ${elevations()}
    </section>
    <section class="chapter" id="chapter-3" tabindex="-1" aria-label="After">
      ${title('Markham, Ontario','A room in <em>amber.</em>', 'Follow the light from the small window, past the range and around the corner to the sink. At the centre of the room, the same stone catches the reflections of three glass pendants.')}
      <div class="spread completion">${frame('complete',89,100)}</div>
      <div class="finish-foot"><p>The finished kitchen in Markham, Ontario.</p>${start('Play from the lighting test',3)}</div>
    </section>
    ${study()}
  </div>
  ${timeline(glyph)}`;
  if (order.join() !== photos.map(p=>p.id).join()) throw Error('Check Markham gallery order.');
  return page;
}
