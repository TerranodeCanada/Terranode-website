
export const atithiHero = 'room-35a8ecb5097a';
export const atithiHeroSizes = '(max-width: 880px) 100vw, (max-width: 1120px) and (max-aspect-ratio: 1/1) 100vw, 60vw';

const build = [
  {
    id: 'at-found', photo: 'at-original-aisle', phase: 'Before', date: 'December 2023',
    title: 'The room we inherited.',
    copy: 'The original tables followed an ochre wall toward the glazed entrance. Pendant lights and a patchwork of ceiling tiles drew the eye up the length of the room.'
  },
  {
    id: 'at-frame', photo: 'at-counter-frame', phase: 'Framing', date: 'January 2024',
    title: 'Set out the counter.',
    copy: 'With the floor cleared and ceiling grid open, the timber frames show where the counter turns. The new service area begins to take shape across from the dining aisle.'
  },
  {
    id: 'at-install', photo: 'room-ff9dbbed6668', phase: 'Light test', date: 'March 2024',
    title: 'Switch on the wall.',
    copy: 'The window bench was still covered when the LED grid was tested. The lights would disappear behind one broad panel above the table.'
  },
  {
    id: 'at-ready', photo: 'at-service-aisle', phase: 'Finished room',
    title: 'From the door to the table.',
    copy: 'The finished counter and the high-backed booths sit on either side of the aisle. The green cart and lit sign mark the service end of the room.'
  }
];

const stops = [
  {
    name: 'Window table', photo: atithiHero,
    copy: 'A timber screen stands between the window table and the counter. The dancer panel lights the wall behind the black banquette.'
  },
  {
    name: 'Service cart', photo: 'tile',
    copy: 'A strip of light grazes the glazed green tiles. The wood wheel gives the serving station the profile of a cart.'
  },
  {
    name: 'Dining aisle', photo: 'door',
    copy: 'Timber runs along the wall behind the booths. From this side of the counter, the aisle leads straight back to the glass doors.'
  }
];

export function atithiStory(project, photos, { image, escape, glyph }) {
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  const get = id => {
    const photo = byId.get(id);
    if (!photo) throw new Error('The Atithi story is missing ' + id);
    return photo;
  };
  const lead = get(atithiHero);
  const before = get('room-ff9dbbed6668');
  const chapterLinks = [
    ['chapter-1','The build'], ['chapter-2','The lightbox'],
    ['chapter-3','The finished room'], ['gallery-title','Photographs']
  ];
  const lightSizes = '(max-width: 860px) 92vw, 55vw';
  const position = (photo, index) => `<figure class="at-room-view"${index === 0 ? ' data-active' : ''}>
    ${image(photo, {sizes: '(max-width: 860px) 92vw, 59vw',draggable:false})}
    <figcaption>${escape(stops[index].copy)}</figcaption>
  </figure>`;
  const step = ({id,photo,phase,date,title,copy}) => `<div class="at-beat" id="${id}" tabindex="-1">
    <div class="at-beat-copy">
      <p class="at-label">${escape(phase)}${date ? ' <span>' + escape(date) + '</span>' : ''}</p>
      <h3>${escape(title)}</h3>
      <p>${escape(copy)}</p>
    </div>
    <div class="at-beat-photo">
      ${image(get(photo), {sizes: '(max-width: 880px) 92vw, 60vw',draggable:false})}
    </div>
  </div>`;
  const photoFigure = photo => `<figure id="photo-${escape(photo.id)}">
    <a class="frame" href="${escape(photo.variants.at(-1).file)}" data-large data-stage="${escape(photo.chapter)}" aria-label="Enlarge photograph. ${escape(photo.alt)}">
      ${image(photo,{sizes:'(max-width: 540px) 45vw, (max-width: 860px) 30vw, 22vw'})}<span aria-hidden="true">↗</span>
    </a>
    <figcaption><span data-caption>${escape(project.location)}</span>${escape(photo.caption)}</figcaption>
  </figure>`;
  const cameraControls = stops.map(({name},index) => `<button type="button" data-room-view="${index}" aria-controls="at-room-views" aria-pressed="${index===0}">
      <span>${escape(name)}</span>${glyph()}
    </button>`).join('');
  return `<article class="at-story">
  <header class="at-hero">
    <div class="at-hero-top">
      <a class="return" href="work.html">${glyph(-1)} All projects</a>
      <p>Restaurant renovation</p>
    </div>
    <div class="at-hero-copy">
      <p class="at-label">Scarborough, Ontario</p>
      <h1 id="project-title">${escape(project.title)}</h1>
      <p>A table in <em>a new light.</em></p>
      <a class="at-hero-action" href="#chapter-1">Follow the build <span aria-hidden="true">↓</span></a>
    </div>
    <figure class="at-hero-image">
      ${image(lead,{priority:true,sizes:atithiHeroSizes,draggable:false})}
      <figcaption class="at-hero-caption">The window table, set for four</figcaption>
    </figure>
  </header>

  <nav class="at-nav chapters" aria-label="Atithi project chapters">
    ${chapterLinks.map(([id,label],i) => `<a href="#${id}"${i === 0 ? ' aria-current="location"' : ''}>${label}</a>`).join('')}
  </nav>

  <section class="at-build" aria-labelledby="at-build-title">
    <div id="chapter-1" class="chapter" tabindex="-1">
      <header class="at-spread">
        <h2 id="at-build-title">A room <em>takes shape.</em></h2>
        <p>Follow the same room through the rebuild, from the first site photographs to the finished restaurant.</p>
      </header>
      <div class="at-walk">
        <div class="at-walk-display" hidden>
          <div class="at-walk-stage" aria-hidden="true"></div>
          <nav class="at-walk-steps" aria-label="Jump to a stage of the renovation">
            ${build.map(({id,phase}) => `<a href="#${id}">${escape(phase)}</a>`).join('')}
          </nav>
        </div>
        <div class="at-beats">
          ${build.map(step).join('')}
        </div>
      </div>
    </div>
  </section>

  <section class="at-light" aria-labelledby="at-light-title">
    <div id="chapter-2" class="chapter at-light-grid" tabindex="-1">
      <div class="at-light-copy">
        <p class="at-label">At the window</p>
        <h2 id="at-light-title">Behind <em>the glow.</em></h2>
        <p>Above the window bench, the print turns a grid of points into one illuminated surface. Slide between the exposed lights, the layers and the finished photograph.</p>
        <div class="switch" role="group" aria-label="Compare the window lightbox">
          <button type="button" data-pair="0" aria-pressed="false" aria-controls="room-wide">Light test</button>
          <button type="button" data-pair="1" aria-pressed="true" aria-controls="room-detail">Finished</button>
        </div>
        <p class="at-study-credit">Site photographs with an illustrative 3D section.</p>
      </div>
      <div class="light-study">
        <div class="pair">
          <figure id="room-wide">${image(before,{sizes:lightSizes,draggable:false})}<figcaption>${escape(before.caption)}</figcaption></figure>
          <figure id="room-detail" class="chosen">${image(lead,{sizes:lightSizes,draggable:false})}<figcaption>${escape(lead.caption)}</figcaption></figure>
        </div>
      </div>
    </div>
  </section>

  <section class="at-room" aria-labelledby="at-room-title">
    <div id="chapter-3" class="chapter" tabindex="-1">
      <header class="at-spread">
        <h2 id="at-room-title">Take <em>a seat.</em></h2>
        <p>At one end, a table beside the glass. Across the aisle, green tile and a timber wheel. See the finished room from three positions.</p>
      </header>
      <div class="at-room-tour">
        <div class="at-room-views" id="at-room-views">
          ${stops.map(({photo},index) => position(get(photo),index)).join('')}
        </div>
        <div class="at-room-copy" hidden>
          <div class="at-room-buttons" role="group" aria-label="Finished room views">
            ${cameraControls}
          </div>
          <p class="at-room-note" aria-live="polite">${escape(stops[0].copy)}</p>
          <a class="at-room-photo text-link" href="#photo-${stops[0].photo}">Find this photo in the gallery <span aria-hidden="true">↓</span></a>
        </div>
      </div>
    </div>
  </section>

  <section class="at-photographs" aria-labelledby="at-gallery-title">
    <div id="gallery-title" class="chapter" tabindex="-1">
      <header class="at-spread">
        <h2 id="at-gallery-title">Site <em>photographs.</em></h2>
        <p>Open a photograph to look closer or step through the project in order.</p>
      </header>
      <div class="at-photo-grid">
        ${photos.map(photoFigure).join('')}
      </div>
    </div>
  </section>
</article>`;
}
