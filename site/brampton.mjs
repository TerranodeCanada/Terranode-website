import { planting, strips, finCount, lengths } from '../dist/brampton-plan.js';

const marks={
  arrow:'M4 12h16m-7-7 7 7-7 7',down:'M12 3v18m-7-7 7 7 7-7',
  enlarge:'M6 18 18 6H6m12 0v12', full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  close:'M5 5l14 14M19 5 5 19',zoom:'M4 12h16M12 4v16',less:'M4 12h16',
  reset:'M3 4v6h6M3.5 10a8.6 8.6 0 1 1 1.2 7',play:'M6 3v18l14-9z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
  lamp:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  camera:'M3 5h18v14H3zM3 16l6-6 5 5 2-2 5 5M17 9a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  cube:'M12 2 2.8 7.1v10L12 22l9.2-4.9v-10L12 2ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  turn:'M3 12c0-7 19-7 19 0 0 3-4 5-10 5H5m4-4-4 4 4 4'
};
function icon(key){
  return `<svg aria-hidden="true" class="br-icon br-${key}" viewBox="0 0 24 24" fill="${['play','pause'].includes(key)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round"><path d="${marks[key]}"/></svg>`;
}
function stage(){
  const tools=[['lamp','Toggle lighting'],['less','Zoom out'],['zoom','Zoom in'],['reset','Reset view'],['full','Full screen']];
  return `<div class="br-model" role="group" aria-label="Explore the Brampton fit-out" data-view="room">
    <div class="br-views" role="group" aria-label="Model views">
      ${[['room','Room','aisle'],['counter','Counter','on'],['seat','Banquette','bench'],['layers','Layers','brace'],['grid','Look up','green']].map(([name,label,ref],i)=>`<button data-camera="${name}" data-ref="${ref}" aria-pressed="${!i}">${label}</button>`).join('')}
    </div>
    <div class="br-stage">
      <span class="br-register" aria-hidden="true"></span>
      <img class="br-poster" src="assets/stories/br-room.webp" width="1800" height="1350" fetchpriority="high" alt="Cutaway of the Brampton restaurant showing the blue counter on the left and the timber grid along the seating wall.">
      <canvas hidden aria-label="3D model of the Brampton restaurant. Drag or press the arrow keys to turn. Use plus and minus to zoom." tabindex="0"></canvas>
      <div class="br-lens" hidden></div>
      <button data-ink aria-pressed="false" aria-label="Show line drawing"><svg class="br-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path d="M2 8 12 3l10 5-10 5L2 8Zm0 4 10 5 10-5M2 16l10 5 10-5"/></svg><span>Drawing</span></button>
      <div class="br-notation" aria-hidden="true"><span></span><span data-drawing>01 &nbsp; / &nbsp; 3D cutaway</span></div>
    </div>
    <div class="br-instruments">
      <label class="br-ease" hidden>Joined<input type="range" min="0" max="100" value="100" aria-label="Separate the four layers">Apart</label>
      <span class="br-tip">${icon('turn')}<span>Drag to turn</span></span>
      <div class="br-tools">
        <button data-source aria-pressed="false">${icon('camera')}<span>Site photo</span></button>
        ${tools.map(([key,label])=>`<button data-tool="${key}" aria-label="${label}" title="${label}" ${key==='lamp'?'aria-pressed="true"':''}>${icon(key)}</button>`).join('')}
      </div>
    </div>
    <div class="br-track">
      <button class="br-run" data-run>${icon('play')} Play build</button>
      <div role="group" class="br-phases" aria-label="Construction sequence">
        ${['Shell','Timber','Lighting','Planting'].map((label,i)=>`<button data-phase="${i}" aria-pressed="${i===3}"><span>0${i+1}</span> ${label}</button>`).join('')}
      </div>
    </div>
    <span class="sr" data-status role="status"></span>
  </div>`;
}

function overhead(){
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  return `<div class="br-map" data-zone="0">
    <div class="br-planhead"><span>Reflected ceiling plan</span><span>Kitchen → Window</span></div>
    <svg viewBox="0 0 640 336" class="br-plan" role="img" aria-labelledby="br-overhead">
      <title id="br-overhead">Six lights between parallel fins above the counter. Two rows of eight bays with seven planted pockets follow the wall towards the front glass.</title>
      <defs>
        <clipPath id="br-extents"><rect x="-419" y="-259" width="577" height="293"/></clipPath>
        <pattern id="br-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="currentColor" opacity=".3"/></pattern>
        <pattern id="br-leaf" width="16" height="19" patternUnits="userSpaceOnUse"><rect width="16" height="19" fill="#465e39"/><path d="M8 20V1M8 13Q-2 11 2 4Q9 7 8 13M9 16Q8 8 15 8Q16 14 9 16" stroke="#b5cb81" stroke-width=".8"/></pattern>
      </defs>
      <rect x="0" y="0" width="640" height="336" fill="url(#br-dots)"/>
      <g stroke="currentColor" fill="none">
        <path d="M28 110V17H608V312H28V181" stroke-width="4"/><path d="M28 181H97A69 69 0 0 0 28 112M593 17V312m7 0V17M593 148h15m-15 22h15"/>
        <path d="M132 73h49v231h-49zM240 21h349v38H240zM139 80h35v180h-35z" stroke-dasharray="4 4" opacity=".5"/>
      </g>
      <g class="br-fins">
        <rect x="39" y="24" width="170" height="281" fill="#493725"/>
        ${repeat(finCount,i=>`<path d="M39 ${28.3+8.5*i}h170" stroke="#c89463" stroke-width="4"/>`)}
        ${strips.map((slot,i)=>`<path d="M39 ${24+slot*8.5}h${169*lengths[i]}" stroke="#ffedab" stroke-width="3"/>`).join('')}
      </g>
      <g class="br-bays">
        ${planting.map((row,j)=>row.map((v,i)=>`<rect x="${240+i*43.4}" y="${24+j*43.4}" width="43.5" height="43.5" fill="${v?'url(#br-leaf)':'none'}" stroke="#b27d4e" stroke-width="4"/>`).join('')).join('')}
      </g>
      <g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M127 202h140v49h32M438 83v84h27"/>
        <path d="M244 132h327m-327 9h327" stroke-dasharray="3 4" opacity=".48"/></g>
      ${[[127,202],[438,83]].map(([x,y],i)=>`<circle class="br-dot-${i}" cx="${x}" cy="${y}" r="7" stroke="currentColor"/>`).join('')}
      <g font-family="Text,Arial,sans-serif" font-size="22" fill="currentColor"><text x="310" y="258">01  Counter</text><text x="475" y="174">02  Grid</text></g>
      <g transform="translate(448 277)" class="br-bearing" clip-path="url(#br-extents)" opacity="0" aria-hidden="true">
        <g data-bearing><path d="M0 0L245 -55V55Z" fill="#eba837" opacity=".21"/><path d="M0 0h245" stroke="#c66a28" stroke-dasharray="4 4" stroke-width="2"/></g>
        <circle r="9" fill="#f7bc58" stroke="#14273c" stroke-width="3"/>
      </g>
    </svg>
    <div class="br-toggle" role="group" aria-label="Highlight an area of the ceiling"><button data-plan="0" aria-pressed="true">01 &nbsp; Counter</button><button data-plan="1" aria-pressed="false">02 &nbsp; Banquette</button></div>
    <p data-legend aria-live="polite">The timber fins point towards the kitchen. Six gaps carry light back to the tiled wall.</p>
  </div>`;
}

export function bramptonStory(project,photos,{image,escape,glyph}){
  const byID=new Map(photos.map(p=>[p.id.slice(3),p]));
  function shot(id,width=44){
    const p=byID.get(id),sizes=`(max-width:760px) 92vw, ${width}vw`;
    return `<figure id="photo-${p.id}" class="br-shot"><a data-large data-stage="${escape(p.chapter)}" href="${p.variants.at(-1).file}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes})}<span aria-hidden="true">${icon('enlarge')}</span></a><figcaption><b>${escape(p.date)}</b> <span>${escape(p.caption)}</span></figcaption></figure>`;
  }
  function heading(n,date,title,body){
    return `<div class="br-heading"><div><p class="br-kicker">0${n} &nbsp; / &nbsp; ${date}</p><h2 id="br-title-${n}">${title}</h2></div><p>${body}</p></div>`;
  }
  function jump(view,text){
    return `<button class="br-jump" data-jump="${view}">${icon('cube')} ${text} ${icon('enlarge')}</button>`;
  }
  return `<article class="br-story" id="gallery-title" aria-labelledby="project-title">
    <header class="br-hero br-dark" id="br-top">
      <div class="br-title">
        <a href="projects" class="return">${glyph(-1)} All projects</a>
        <div class="br-deck">
          <p class="br-kicker"><i aria-hidden="true"></i> Restaurant fit-out &nbsp; / &nbsp; 2025</p>
          <h1 id="project-title">${escape(project.title)}</h1>
          <p>Six lines of light lead to the kitchen. Turn towards the window and the timber overhead opens into a grid of greenery.</p>
        </div>
        <a class="br-follow" href="#chapter-1"><span>${icon('down')}</span> Follow the build</a>
      </div>
      <div class="br-dock">${stage()}</div>
      <dialog class="br-expanded br-dark" aria-label="Explore the full-size Brampton model"></dialog>
    </header>
    <nav class="chapters br-nav" aria-label="Project chapters">
      ${['Ceiling plan','Light test','Joinery','Planting'].map((t,i)=>`<a href="#chapter-${i+1}" ${i===0?'aria-current="location"':''}><span>0${i+1}</span> ${t}</a>`).join('')}
      <a href="#scope-title">Project scope ↓</a>
    </nav>

    <section class="chapter br-part" id="chapter-1" aria-labelledby="br-title-1">
      ${heading(1,'January 2025','Start with <em>the ceiling.</em>','In January, a black duct ran the length of a blank wall. Below it, Terranode fitted a canopy over the counter and a grid that stretches all the way to the front glass.')}
      <div class="br-shell">${shot('shell',55)}${shot('studs',31)}</div>
      <div class="br-film">
        <figure>
          <video controls playsinline muted preload="none" poster="assets/stories/br-film.webp" width="540" height="960" aria-label="Silent site walkthrough from the front window to the counter" aria-describedby="br-film-note" src="assets/stories/br-turn.mp4"></video>
          <figcaption id="br-film-note"><b>23 April &nbsp; / &nbsp; 11 sec</b> <span>The camera follows the empty grid from the front glass to the kitchen. Watch the sightline move on the plan.</span></figcaption>
        </figure>
        <div><p class="br-kicker">A walk through the site</p><h3>One turn, <em>two ceilings.</em></h3>
          ${overhead()}
        </div>
      </div>
    </section>

    <section class="chapter br-part br-dark" id="chapter-2" aria-labelledby="br-title-2">
      ${heading(2,'23 April 2025','The <em>night shift.</em>','At six, daylight still reached the counter. Five hours later, six lines of light picked out the blue and gold tile. In between, the crew tried a single strip on the floor.')}
      <div class="br-night" data-current="2">
        <div class="br-exposures">${shot('off',58)}${shot('strip',58)}${shot('on',58)}</div>
        <div class="br-clock">
          <p class="br-kicker">Light test &nbsp; / &nbsp; Select a time</p>
          ${[['6:20 pm','Fins in place'],['9:36 pm','One strip'],['11:07 pm','All six on']].map(([time,label],i)=>`<button data-time="${i}" aria-pressed="${i===2}"><span>${time}</span><strong>${label}</strong>${icon('arrow')}</button>`).join('')}
          ${jump('counter','Stand at the counter')}
        </div>
      </div>
    </section>

    <section class="chapter br-part" id="chapter-3" aria-labelledby="br-title-3">
      ${heading(3,'29 April – 23 May','Where the <em>corners meet.</em>','Along the seating wall, the timber changes direction. Each crossing brings four angled cuts together. Look through one opening and you see the steel deck. The next has a plywood back.')}
      <div class="br-joints">${shot('empty',42)}${shot('joint',29)}</div>
      <div class="br-detail">
        <div><p class="br-kicker">The window end &nbsp; / &nbsp; Detail 01</p><h3>Before the <em>leaves.</em></h3>
          <p>A thin line of light traces the timber frame. With the face still open, you can see the crosspiece and follow the power lead up between the slats.</p>
          ${jump('layers','Pull the frame apart in 3D')}
        </div>
        <div class="br-drawing">
          <img src="assets/stories/br-layers.webp" width="1800" height="1350" alt="Slatted backing, timber support, light strip and green panel pulled apart in sequence." loading="lazy">
          <ol><li>Slats</li><li>Frame</li><li>Light</li><li>Foliage</li></ol>
        </div>
      </div>
      <div class="br-two">${shot('lamp') }${shot('brace')}</div>
      <div class="br-wrap">${shot('blue',54)}
        <div><p class="br-kicker">The service end &nbsp; / &nbsp; Detail 02</p><h3>Light around <em>the corner.</em></h3><p>At the counter, the white top drops to the floor on the left. On the right, the blue panel turns with the edge. Light catches the grain across both faces.</p></div>
      </div>
    </section>

    <section class="chapter br-part br-dark" id="chapter-4" aria-labelledby="br-title-4">
      ${heading(4,'23 – 29 May','Seven pockets <em>of green.</em>','From the counter, look up towards the front window. Of the sixteen bays, seven carry foliage. Only once do two planted pockets sit side by side across the width.')}
      <div class="br-count">
        ${shot('bare',27)}${shot('green',27)}
        <div class="br-grid-detail">
          <p class="br-kicker">View towards the window</p>
          <h3>Follow <em>the grid.</em></h3>
          <div class="br-grid" aria-hidden="true">${Array.from({length:8},(_,i)=>planting.map(row=>`<i class="${row[i]?'br-leafy':''}" style="--n:${i}"></i>`).join('')).join('')}</div>
          <div class="br-toggle" role="group" aria-label="Ceiling grid installation"><button data-green="0" aria-pressed="false">23 May</button><button data-green="1" aria-pressed="true">29 May</button></div>
          <p class="br-result" aria-live="polite">7 of 16 bays planted</p>
          ${jump('grid','Look up in 3D')}
        </div>
      </div>
      <div class="br-finale">
        <div>${shot('edge',24)}${shot('cross',30)}</div>
        ${shot('aisle',47)}
      </div>
      <div class="br-ending"><div><p class="br-kicker">Brampton, Ontario &nbsp; / &nbsp; 29 May</p><h2>At the <em>window.</em></h2></div>
        <div><p>The timber comes down the wall in narrow ribs. From across the aisle, the two green frames line up above the ends of the bench.</p>${jump('seat','See the seating wall in 3D')}</div>
      </div>
      ${shot('bench',90)}
      ${shot('dining',90)}
    </section>
  </article>`;
}
