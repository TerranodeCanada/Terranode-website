// The cover is an overview. The player goes back to the first site visit
// and uses the same photographs in construction order, without the rendering.
const scenes = [
  ['Before', '17 Mar 2024', 'The former shop', 'First walk', 'survey facade empty'],
  ['During', 'Spring 2024', 'Stripping the floor', 'Strip-out', 'strip deck layout'],
  ['During', 'August 2024', 'Through the kitchen opening', 'Pass', 'pass joinery'],
  ['During', '27 Aug 2024', 'Lighting the counter', 'Fit-out', 'lit fitting'],
  ['After', '16 Nov 2024', 'Both sides of the pass', 'Kitchen', 'line order'],
  ['After', 'Dining room', 'A seat along the mural', 'Tables', 'windows mural wall'],
  ['Storefront', 'Installation to completion', 'The new sign goes up', 'Sign', 'sign street'],
  ['After', '16 Nov 2024', 'Inside Chick’n Ville', 'Interior', 'room']
];
const icon = path => `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;
const play = icon('M6 3.8v16.4L20 12Z');
const start = (caption,n=0)=>`<button hidden class="replay-build" type="button" aria-haspopup="dialog" data-start="${n}">${play}${caption}</button>`;
const title = (date,heading,copy)=>`<div class="spread-title">
  <div><p class="spread-date">${date}</p><h2>${heading}</h2></div><p>${copy}</p>
</div>`;

function timeline(glyph) {
  const steps=scenes.map(([phase,date,caption,name,keys],i)=>
    `<button type="button" data-scenes="${keys}" data-period="${date}" data-title="${caption}" data-phase="${phase}" aria-label="${i+1}. ${caption}, ${date}"><span>${name}</span></button>`);
  return `<dialog class="build-player cv-film" id="build-player" aria-label="Chick’n Ville construction timeline">
    <div class="film-wrap">
      <div class="film-heading"><div><b>Chick’n Ville</b><span>Windsor, Ontario</span></div>
        <button class="end-build" type="button" aria-label="Close timeline">${icon('M5 4l7 7 7-7 1 1-7 7 7 7-1 1-7-7-7 7-1-1 7-7-7-7z')}</button></div>
      <div class="film-board"></div>
      <div class="film-base"><div class="now-playing" aria-live="polite" aria-atomic="true"><small></small><p></p></div>
        <div class="film-actions">
          <button type="button" class="prev-scene" aria-label="Previous scene">${glyph(-1)}</button>
          <button type="button" class="play-scene" aria-label="Pause timeline">${icon('M5 4h5v16H5zm9 0h5v16h-5z')}${play}</button>
          <button type="button" class="next-scene" aria-label="Next scene">${glyph()}</button>
        </div><div class="film-count" aria-hidden="true"></div>
      </div>
      <div class="film-strip" role="group" aria-label="Select a scene">${steps.join('')}</div>
    </div>
  </dialog>`;
}
function drawing(){
  // A section through the cooking line, the pass and the customer counter.
  const run=(count,item)=>Array.from({length:count},(_,i)=>item(i)).join('');
  return `<div class="cv-draft">
    <div class="cv-draft-head"><p class="spread-date">Section A — A</p><span>Service counter &nbsp; / &nbsp; Illustrative</span></div>
    <svg viewBox="0 0 1100 350" role="img" aria-label="Conceptual section. From left to right, the cooking equipment beneath its hood, the pass in the partition, the orange ordering counter, and a dining table.">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0v6" stroke="currentColor" opacity=".45" stroke-width="1.1"/></pattern>
        <g id="cv-chair"><path d="M0 0h37l-3 5H3ZM4 5l-5 39h4l6-35h18l7 35h4L32 5M2 0l-4-31q0-4 4-4h2L8 0M5 23h26M9 10l20 12m-2-12L7 22"/></g>
        <g id="cv-light"><path d="M0 0v12m-5 0H5v13H-5z"/><path d="M-4 27l-22 56m30-56 22 56" opacity=".5" stroke-dasharray="2 4"/></g>
      </defs>
      <g stroke="currentColor" stroke-width="1.3" fill="none" stroke-linejoin="round">
        <g opacity=".48" stroke-width=".8" stroke-dasharray="7 4">
          <path d="M26 82H1075M26 289H1075M63 50v266m374-266v266M650 50v266m383-266v266"/>
        </g>
        <path d="M43 290H1053v11H43zM58 83h10v207H58zM431 83h12v98h-12zM431 212h12v78h-12z" fill="url(#hatch)" stroke-width="1.9"/>
        <path d="M53 82h990v-7H53zM68 115H430m-362 4H430M143 83v32m65-32v32m73-32v32m72-32v32"/>
        ${run(18,i=>`<path d="M${446+32*i} 75v-5h9v5"/>`)}
        <path d="M79 119h101v34H79zM79 145h101m-98 8v68m24-68v68m-24-43h24M78 153l28-27h13l-28 27M72 221h96v7H72zM77 228v52h86v-52M81 280v10m76-10v10M77 241h86m-43 0v39m-8-20v9m14-9v9"/>
        ${run(6,i=>`<circle cx="${86+13*i}" cy="234" r="2"/>`)}
        <path d="M87 221v-11h68v11m-47-11v-6h16v6m-40 12v-20h-6v20M301 209h160v5H301zM308 214v76h6v-76m94 0v76h6v-76m-94 9h80v46h-80zM320 245h80m-56-22v46m-36 7h106M328 199h42l-6 9h-31zM434 181h9M435 214v76"/>
        <path d="M461 185h74l-5 4h-65zm5-2v-11h64v11m-9 0v-11m-35-57v55m17-55v55m26 0v-7m-64 0v7"/>
        <g stroke-width="2"><path d="M555 208h106v6H555zm6 6v69h88v-69m-78 69v7m70-7v7M610 208v-13l-21-10 1-5 31 13-2 5-9-3m-10 12h20M580 214v69m-19-33h19"/><path d="M651 216v63m3-63v63" stroke="var(--clay)" stroke-width="3.5"/></g>
        <path d="M537 91h404m-345-8v8m280-8v8"/>
        ${[565,705,846,920].map(x=>`<use href="#cv-light" x="${x}" y="91"/>`).join('')}
        <g stroke="var(--clay)" stroke-width="1.5"><circle cx="757" cy="114" r="22"/><circle cx="757" cy="114" r="19" stroke-width=".6"/><path d="M739 114h36M757 95v38" opacity=".4" stroke-dasharray="4 4"/></g>
        <path d="M837 220h108v5H837zm50 5h8v61h-8zM866 286h50v4h-50zM849 218h17l-2-21h-13zm1-22h16m-8 0v-9l7-4"/>
        <use href="#cv-chair" x="802" y="245"/><use href="#cv-chair" transform="translate(980 245) scale(-1 1)"/>
        <g stroke="var(--clay)" stroke-width="1.1"><path d="M123 131L190 42h54M399 206l-35-164H303M654 227l39-184h-75M894 222l41-179h60"/>
        ${[[123,131],[399,206],[654,227],[894,222]].map(([x,y])=>`<circle fill="var(--clay)" cx="${x}" cy="${y}" r="3"/>`).join('')}</g>
      </g>
      <g font-family="Text, sans-serif" font-size="16" fill="currentColor"><text x="114" y="30">Cooking line</text><text x="299" y="30">Kitchen pass</text><text x="579" y="30">Lit counter</text><text x="891" y="30">Dining room</text></g>
      <g stroke="currentColor" fill="none" opacity=".6"><path d="M62 320h970M58 324l9-9m366 9 9-9m204 9 9-9m375 9 9-9"/></g>
    </svg>
  </div>`;
}
function model(plate) {
  return `<section class="chapter cv-study" id="chapter-4" tabindex="-1" aria-label="Room in 3D">
    <div class="cv-art">
      ${plate}
      <div class="cv-stage" hidden>
        <canvas aria-label="Illustrative 3D model of the restaurant. Drag or use the arrow keys to rotate. Home restores the original view." tabindex="0"></canvas>
        <div class="cv-turn"><button type="button" data-turn="-1" aria-label="Turn left">↶</button><button type="button" data-reset>Reset</button><button type="button" data-turn="1" aria-label="Turn right">↷</button></div>
      </div>
    </div>
    <div class="cv-study-copy">
      <p class="spread-date">Interior study</p>
      <h2>The room<br> <em>in layers.</em></h2>
      <p class="cv-study-note" aria-live="polite">At the centre, a tall table puts diners at eye level with the counter. Lower tables line the walls, leaving a path from the glass door to the till.</p>
      <div class="cv-switches" hidden role="group" aria-label="Construction stages">
        <button type="button" data-layer="0" aria-pressed="false">Shell</button>
        <button type="button" data-layer="1" aria-pressed="false">Fit-out</button>
        <button type="button" data-layer="2" aria-pressed="true">Furnished</button>
      </div>
      <button type="button" hidden class="cv-trigger">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="m12 1 10 5.5v11L12 23 2 17.5v-11ZM2 6.5 12 12l10-5.5M12 12v11"/></svg>
        <span>Explore in 3D</span>
      </button>
      <p class="cv-medium">Staged rendering</p>
    </div>
  </section>`;
}
export function chicknvilleStory(project,photos,{image,escape,glyph}) {
  const order=[];
  function view(key,wide,narrow=100,stamp=''){
    const p=photos.find(item=>item.view===key);
    if(!p) throw Error('Missing Windsor view '+key);
    order.push(key);
    const sizes=`(max-width:700px) ${narrow}vw, ${wide}vw`;
    const src=p.variants.at(-1).file;
    const clip=p.video;
    const date=p.chapter.split(' · ')[1];
    const badge=stamp?`<b aria-hidden="true"><em>${stamp}</em><time>${date}</time></b>`:'';
    return `<figure id="photo-${p.id}" data-view="${key}"${clip?' class="cv-clip"':''}>
      <a class="frame" href="${src}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge view. ${escape(p.chapter)}. ${escape(p.alt)}">
        ${image(p,{sizes,priority:Boolean(stamp),draggable:false})}${badge}<span aria-hidden="true">↗</span>
      </a>
      ${clip?`<video aria-label="${escape(p.alt)}" src="${clip.file}" poster="${src}" preload="none" data-seconds="${clip.seconds}" controls playsinline muted></video>
      <button type="button" class="cv-start" aria-label="Play site film, ${clip.seconds} seconds. ${escape(p.alt)}" hidden>${play}<time>0:0${clip.seconds}</time></button>`:''}
      <figcaption class="sr"><span data-caption>${escape(project.location)}</span></figcaption>
    </figure>`;
  }
  const html=`<header class="london-head cv-head inset">
    <div class="london-name"><h1 id="project-title">${escape(project.title)}</h1><em>${escape(project.location)}</em></div>
    <a class="return" href="work.html">${glyph(-1)} All projects</a>
    ${start('Play the build')}
  </header>
  <div class="inset story london cv" id="gallery-title">
    <div class="london-cover" role="group" aria-label="The Windsor restaurant before, during and after construction">
      ${view('empty',30,50,'Before')}${view('fitting',30,50,'During')}${view('room',60,100,'After')}
    </div>
    <nav class="chapters" aria-label="Project chapters">
      <a href="#chapter-1" aria-current="location"><span>01</span> Before</a>
      <a href="#chapter-2"><span>02</span> During</a>
      <a href="#chapter-3"><span>03</span> After</a>
      <a href="#chapter-4"><span>04</span> In 3D</a>
      <a href="#scope-title">Scope ↓</a>
    </nav>
    <section class="chapter cv-first" id="chapter-1" aria-label="Before construction" tabindex="-1">
      ${title('17 March 2024','Through the <em>shop.</em>','A narrow doorway separated the back rooms of the former boutique from the shop floor. On our first walk through, the room opened up to a full wall of windows.')}
      <div class="spread cv-old">${view('facade',42)}${view('survey',20)}</div>
    </section>
    <section class="chapter" id="chapter-2" aria-label="During construction" tabindex="-1">
      ${title('Spring 2024','Back to the <em>slab.</em>','We lifted the flooring and took down the ceiling tiles. With the slab exposed, the crew could mark out the new layout against the existing storefront.')}
      <div class="spread cv-base">${view('strip',18,43)}${view('deck',24,57)}${view('layout',48)}</div>
      ${title('August 2024','A window into <em>the kitchen.</em>','The kitchen pass frames a view of the front windows. On the dining side, a strip of light runs beneath the white counter edge and turns down each end of the orange face.')}
      <div class="spread cv-build">${view('pass',19,43)}${view('joinery',25,57)}${view('lit',46)}</div>
    </section>
    <section class="chapter" id="chapter-3" aria-label="The finished restaurant" tabindex="-1">
      ${title('16 November 2024','Across the <em>pass.</em>','A stainless hood runs the length of the cooking line. Look back from the dining room and you can see the same hood through the opening beneath the menus.')}
      <div class="spread cv-service">${view('line',42)}${view('order',48)}</div>
      ${drawing()}
      ${title('The dining room','Nashville in <em>Windsor.</em>','The mural brings a whole street of neon signs to one side of the room. Opposite, the same red chairs sit against pale wood. Overhead, the red duct draws the eye back to the windows.')}
      <div class="spread cv-tables">${view('mural',45)}${view('wall',45)}${view('windows',90)}</div>
      <div class="cv-compare" hidden>
        <p class="spread-date">Looking towards the windows</p>
        <div role="group" aria-label="Compare the view towards the storefront">
          <button type="button" aria-pressed="false" data-compare="empty">Before</button>
          <button type="button" aria-pressed="false" data-compare="layout">Layout</button>
          <button type="button" aria-pressed="true" data-compare="windows">After</button>
        </div>
        <span aria-live="polite" class="sr"></span>
      </div>
      ${title('The storefront','Back on <em>the street.</em>','The two glass bays still flank the entrance. Above them, the red sign stretches across the width of the restaurant.')}
      <div class="spread cv-front">${view('sign',39)}${view('street',51)}</div>
      <div class="finish-foot"><p>Sign installation and the finished storefront in Windsor.</p>${start('Replay the finished interior',4)}</div>
    </section>
    ${model(view('staged',58))}
  </div>
  ${timeline(glyph)}`;
  const played=scenes.flatMap(s=>s[4].split(' '));
  if (order.join()!==photos.map(p=>p.view).join() || order.slice(0,-1).sort().join()!==played.sort().join()) throw Error('Check the Chick’n Ville gallery and timeline');
  return html;
}
