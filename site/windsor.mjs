/* Windsor pairs two different camera formats at the entrance, then follows
   the service line from the slab to the finished counter. All photos keep
   the standard project viewer, chronological order and public catalogue IDs. */
const films = {
  entrance: {
    title: 'From the entrance', length: '0:26', width: 1280, height: 720,
    caption: 'From the register to the pickup counter.',
    description: 'The camera pans from the tiled wall across the register, then follows the kitchen toward pickup under the red bulkhead.'
  },
  cashier: {
    title: 'At the register', length: '0:05', width: 720, height: 1280,
    caption: 'The cashier’s view back to the doors.',
    description: 'From the sink and tiled wall, the view turns past the register to the glass doors and window seating.'
  },
  workstation: {
    title: 'Along the prep line', length: '0:05', width: 720, height: 1280,
    caption: 'The stainless prep stations behind the glass.',
    description: 'The camera follows the stainless work surface beneath the glass, past the pickup sign and along the prep line.'
  }
};

const chapters = ['Entrance', 'Kitchen', 'Details', 'Doors open'];
const phases = [
  ['before', 'Before', '8 Sep', '2025-09-08'],
  ['during', 'In progress', '22 Nov', '2025-11-22'],
  ['after', 'After', '5 Dec', '2025-12-05']
];

export function windsorStory(project, photos, {image, escape, glyph}) {
  const byView = new Map(photos.map(p => [p.view, p]));
  const photo = (view, width, label = '') => {
    const p = byView.get(view);
    if (!p) throw new Error('Missing Windsor photograph for ' + view);
    const sizes = `(max-width:700px) 100vw, ${width}vw`;
    return `<figure id="photo-${escape(p.id)}" data-viewpoint="${view}">
      <a class="frame" href="${escape(p.variants.at(-1).file)}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge photograph. ${escape(p.alt)}">
        ${image(p, {sizes, priority:view==='entrance', draggable:false})}
        ${label}<span aria-hidden="true">↗</span>
      </a>
      <figcaption><span data-caption>${escape(p.caption)}</span>${p.displayCredit ? ' · '+escape(p.displayCredit) : ''}</figcaption>
    </figure>`;
  };
  const film = (name, label = '') => {
    const f = films[name];
    const path = 'assets/stories/windsor-' + name;
    return `<figure class="site-film">
      <div class="film-screen">
        <video id="film-${name}" width="${f.width}" height="${f.height}" controls playsinline muted preload="none"
          poster="${path}.webp" aria-label="${f.title} · silent film" aria-describedby="description-${name}">
          <source src="${path}.mp4" type="video/mp4">
          <track kind="captions" src="${path}.vtt" srclang="en" label="English">
          <a href="${path}.mp4">Watch ${f.title}</a>
        </video>
        ${label}
        <button hidden type="button" class="start-film" aria-controls="film-${name}" aria-label="Play ${f.title} · ${f.length} · silent">
          <i aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M7 4 20 12 7 20Z"/></svg></i>
          <b>${name==='entrance'?'Play walkthrough':'Play'} <time>${f.length}</time></b>
        </button>
      </div>
      <figcaption>${f.caption}<span class="sr" id="description-${name}"> ${f.description}</span></figcaption>
    </figure>`;
  };
  const stamp = (label, date) => `<div class="comparison-label">${label}<small>${date}</small></div>`;
  const nav = chapters.map((name,i) => `<a href="#chapter-${i+1}"${i===0?' aria-current="location"':''}><span>0${i+1}</span> ${name}</a>`);
  const phaseButtons = phases.map(([id, name, date, iso]) =>
    `<button type="button" aria-controls="phase-${id}" data-phase="${id}">${name}<time datetime="${iso}">${date}</time></button>`);
  return `<header class="inset windsor-head">
    <div class="story-top"><a href="work.html" class="return">${glyph(-1)} All projects</a><p>${escape(project.kind)} &nbsp; / &nbsp; <span class="season">Aug – Dec </span>2025</p></div>
    <div class="windsor-title"><h1 id="project-title">${escape(project.title)}</h1><p><em>${escape(project.location)}</em></p></div>
  </header>
  <div class="inset story windsor" id="gallery-title">
    <nav class="chapters" aria-label="Project chapters">${nav.join('')}<a href="#scope-title">Scope ↓</a></nav>
    <section id="chapter-1" class="chapter" tabindex="-1" aria-label="From the entrance">
      <div class="entrance-pair">
        ${photo('entrance',28,stamp('Before','24 Aug 2025'))}
        ${film('entrance',stamp('After','11 Dec 2025'))}
      </div>
    </section>
    <section id="chapter-2" class="chapter" tabindex="-1" aria-label="The kitchen">
      <div class="chapter-intro">
        <h2>From slab to <em>service.</em></h2>
        <p>In September, a row of pipes rose through the concrete. Three months later, the prep line ran behind glass under a red bulkhead.</p>
      </div>
      <div class="build">
        <div class="phase-switch" role="group" aria-label="Compare the kitchen stages" hidden>${phaseButtons.join('')}</div>
        <div class="phases">
          <div id="phase-before"><h3>Before · 8 September</h3>${photo('before',51)}</div>
          <div id="phase-during"><h3>In progress · 22 November</h3>${photo('during',51)}</div>
          <div id="phase-after"><h3>After · 5 December</h3>
            ${photo('wide',51)}
            ${photo('front',25)}
            <button class="angle" type="button" hidden>Change angle</button>
          </div>
        </div>
      </div>
    </section>
    <section id="chapter-3" class="chapter" tabindex="-1" aria-label="Construction details">
      <div class="chapter-intro">
        <h2>Behind the <em>counter.</em></h2>
        <p>The crew rerouted the plumbing before the kitchen walls went up. See the work below the floor, then step behind the glass.</p>
      </div>
      <div class="details-strip">
        ${photo('pipes',26)}
        ${photo('framing',26)}
        ${film('workstation')}
        ${film('cashier')}
      </div>
    </section>
    <section id="chapter-4" class="chapter" tabindex="-1" aria-label="Doors open">
      <div class="chapter-intro">
        <h2>Doors <em>open.</em></h2>
        <p><time datetime="2025-12-12">12 December 2025</time> &nbsp; / &nbsp; Windsor, Ontario</p>
      </div>
      <div class="opening-pair">${photo('queue',32)}${photo('storefront',58)}</div>
    </section>
  </div>`;
}
