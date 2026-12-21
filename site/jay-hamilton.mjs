// Hamilton • the service corner, from the first survey to the light test.
const strokes = {
  zoom:'M6 18 18 6M6 6h12v12',
  open:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  close:'m5 5 14 14M19 5 5 19',
  down:'M12 3v18m-7-7 7 7 7-7',
  home:'M4 4v6h6M5 10a8 8 0 1 1 0 5',
  rotate:'M5 16C-2 13 1 7 12 7s14 9 0 10m3-3-3 3 3 3',
  photo:'M3 4.5h18v15H3z M4 17l6-6 5 5 3-3 3 3M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  compare:'m8 7-5 5 5 5m8-10 5 5-5 5',
  lamp:'M8 16c0-4-3-3-3-8a7 7 0 0 1 14 0c0 5-3 4-3 8Zm1 3h6m-5 3h4',
  more:'M4 12h16M12 4v16',less:'M4 12h16',
  stack:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  cube:'m2.8 7 9.2-5 9.2 5v10L12 22l-9.2-5ZM3 7l9 5 9-5m-9 5v10M8 4.5l9 5',
};
const icon = key => `<svg class="jh-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${strokes[key]}"/></svg>`;

function studio(){
  const views = [
    ['room','Overview','pair','Two tiled counters flank the aisle, with the second up two steps under timber.'],
    ['pass','Kitchen pass','lit','A white counter with seven circles, two tills and a display case in front of the pass.'],
    ['canopy','Canopy','crew','The shorter counter stands under four lights in the timber frame.'],
    ['layers','Assembly','wrap','The white top, end returns, light strip and tile face separate above the recessed base.']
  ];
  const button=(key,label,svg=key)=>`<button type="button" data-tool="${key}" aria-label="${label}" title="${label}">${icon(svg)}</button>`;
  return `<div class="jh-model" data-view="room" role="group" aria-label="Interactive model of the service area">
    <div class="jh-topline">
      <span class="jh-index">${icon('cube')} Service area &nbsp; / &nbsp; 3D study</span>
      <div class="jh-tools">
        <button type="button" data-tool="light" aria-label="Counter and canopy lights" aria-pressed="true" title="Switch lighting">${icon('lamp')}</button>
        ${button('home','Reset view')}
        ${button('open','Expand model')}
      </div>
    </div>
    <div class="jh-stage">
      <img width="1800" height="1260" class="jh-print" src="assets/stories/jh-room.webp" alt="${views[0][3]}" fetchpriority="high">
      <canvas tabindex="0" aria-label="Rotate with arrow keys. Zoom with plus and minus. Press Home to reset." role="group"></canvas>
      <div class="jh-pins" aria-hidden="true"><span>Top</span><span>Light strip</span><span>Tile face</span></div>
    </div>
    <div class="jh-baseline">
      <span class="jh-hint">${icon('rotate')} Drag to turn</span>
      <span class="jh-fallback">Model views</span>
      <label class="jh-parts"><span>Join</span><input type="range" min="0" max="100" value="100" aria-label="Separate the counter components"><span>Separate</span></label>
      <div class="jh-scale">${button('less','Zoom out')}${button('more','Zoom in')}</div>
      <button type="button" class="jh-see" data-source="pair">${icon('photo')} Site photo</button>
    </div>
    <div class="jh-cameras" role="group" aria-label="Choose a 3D view">${views.map(([id,txt,photo,alt],i)=>`<button type="button" data-scene="${id}" data-ref="${photo}" data-alt="${alt}" aria-pressed="${!i}">${i===3?icon('stack'):''}${txt}</button>`).join('')}</div>
    <span class="jh-sr" aria-live="polite">${views[0][3]}</span>
  </div>`;
}

// Both states use the same projection, including the step and the existing posts.
function plan(){
  return `<div class="jh-plan">
    <svg role="img" aria-label="Service area plan. Kitchen on the left and a raised timber bay at the top. Switch between April seating and June counters." viewBox="0 0 480 385">
      <defs>
        <pattern id="jh-hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7 7 0" stroke="currentColor" opacity=".26" fill="none"/></pattern>
      </defs>
      <g fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M66 355V130H137V40H402V186" stroke-width="6"/>
        <path d="M140 43H399V150H140Z" fill="url(#jh-hatch)" stroke="none"/>
        <path d="M139 150H400M139 160H400M139 170H400"/>
        <path d="M64 220v40" stroke="var(--paper)" stroke-width="9"/>
        <path d="M228 322V197M221 205l7-8 7 8" stroke-dasharray="5 4" opacity=".6"/>
        <g fill="currentColor"><rect x="144" y="48" width="10" height="10"/><rect x="367" y="48" width="10" height="10"/><rect x="144" y="122" width="10" height="10"/><rect x="381" y="122" width="10" height="10"/></g>
        <path d="M46 241H92M265 46V21H345M160 275H313M374 160v46h52" stroke-width="1"/>
      </g>
      <g class="jh-plan-old">
        <path d="M163 133V62H360V86H190V133ZM143 172H181V340H143Z"/>
        <path d="M263 96h100v32H263zm-56 0h37v31h-37Z"/>
      </g>
      <g class="jh-plan-new">
        <path d="M143 172H181V340H143Z M225 97H397V133H225Z"/>
        <path d="M78 196H100V288H78Z"/>
        <path d="M181 172V340M225 133H397" fill="none" stroke-width="4"/>
      </g>
      <g fill="currentColor" font-family="Text, sans-serif" font-size="17">
        <text x="352" y="26">Timber</text><text x="315" y="227">Two steps</text>
        <text x="36" y="241" text-anchor="middle" transform="rotate(-90 36 241)">Kitchen pass</text>
        <text x="188" y="354">Aisle</text>
        <text x="273" y="262" data-plan-label>Long counter</text>
        <text x="262" y="83" data-bay-label>Short counter</text>
      </g>
    </svg>
    <div class="jh-pills" role="group" aria-label="Compare the floor layouts"><button type="button" data-plan="old" aria-pressed="false">April</button><button type="button" data-plan="new" aria-pressed="true">June</button></div>
  </div>`;
}
function repeat(){
  return `<div class="jh-drawing">
    <div class="jh-grid" role="img" aria-label="Four square tiles with quarter circles that meet at the centre of a black eight-petal flower.">
      <svg viewBox="0 0 480 410" aria-hidden="true">
        <g stroke="currentColor" stroke-width="1" fill="none"><path d="M240 12V399M35 205H445" stroke-dasharray="8 4 1 4"/><circle cx="240" cy="205" r="176" stroke-dasharray="2 5"/>
          <path d="M95 28H385M95 21V45M385 21V45M90 33l10-10m280 10 10-10M95 382H385M95 365v24m290-24v24M90 387l10-10m280 10 10-10"/>
        </g>
        <g fill="currentColor" font-family="Text, sans-serif" font-size="14" text-anchor="middle"><text x="62" y="33">01</text><text x="418" y="33">02</text><text x="62" y="387">03</text><text x="418" y="387">04</text></g>
      </svg>
      <div class="jh-quarters" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    </div>
    <label class="jh-range"><span>Joined</span><input type="range" min="0" max="100" value="45" aria-label="Separate the quarters of the pattern"><span>Apart</span></label>
  </div>`;
}
export function hamiltonStory(project,photos,{image,escape,glyph}){
  const byID=new Map(photos.map(p=>[p.id,p]));
  function photo(id,size=44,style=''){
    const p=byID.get('jh-'+id);
    const sizes='(max-width:760px) 92vw, '+size+'vw';
    return `<figure id="photo-${p.id}" class="jh-shot ${style}"><a data-large data-stage="${escape(p.chapter)}" href="${p.variants.at(-1).file}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes})}<span aria-hidden="true">${icon('zoom')}</span></a><figcaption><b>${escape(p.date)}</b> <span>${escape(p.caption)}</span></figcaption></figure>`;
  }
  function heading(n,date,title,body){
    return `<div class="jh-heading"><div><p class="jh-index">0${n} &nbsp; / &nbsp; ${date}</p><h2 id="jh-title-${n}">${title}</h2></div><p>${body}</p></div>`;
  }
  return `<article class="jh-story" id="gallery-title" aria-labelledby="project-title">
    <header class="jh-hero jh-night" id="jh-top">
      <div class="jh-intro">
        <a href="work.html" class="return">${glyph(-1)} All projects</a>
        <div class="jh-title">
          <p class="jh-index"><i aria-hidden="true"></i> Restaurant fit-out &nbsp; / &nbsp; Ontario</p>
          <h1 id="project-title">${escape(project.title)}</h1>
          <p>Seven circles at the kitchen pass. Five beneath the timber canopy. One tile pattern connects the two counters.</p>
        </div>
        <a class="jh-follow" href="#chapter-1"><span>${icon('down')}</span> Follow the build</a>
      </div>
      <div class="jh-dock">${studio()}</div>
      <dialog class="jh-wide jh-night" aria-label="Enlarged service area"></dialog>
    </header>
    <nav class="chapters jh-nav" aria-label="Project chapters">
      ${['Layout','Tilework','Lightbox','Finishes'].map((label,i)=>`<a href="#chapter-${i+1}"${i===0?' aria-current="location"':''}><span>0${i+1}</span> ${label}</a>`).join('')}
      <a href="#scope-title">Project scope ↓</a>
    </nav>
    <section class="chapter jh-part" id="chapter-1" aria-labelledby="jh-title-1">
      ${heading(1,'April – June 2024','Two steps <em>up.</em>','The old restaurant had a high wooden counter in front of the kitchen. Two steps up, guests sat on red cushions under a timber canopy. Terranode kept the steps and beams and fitted a second counter where the seating had been.')}
      <div class="jh-twins">${photo('original')}${photo('nook')}</div>
      <div class="jh-shift">
        ${photo('door',23)}
        <div class="jh-reading"><p class="jh-index">Schematic plan</p><h3>The turn at the <em>end of the aisle.</em></h3><p>Terranode set the long counter parallel to the kitchen wall. The shorter one faces down the aisle, leaving the two steps clear in front.</p><p class="jh-note" aria-live="polite" data-plan-note>June · The two counter fronts sit at right angles.</p></div>
        ${plan()}
      </div>
    </section>
    <section class="chapter jh-part jh-night" id="chapter-2" aria-labelledby="jh-title-2">
      ${heading(2,'26 June 2024','Making the <em>turn.</em>','On the shorter counter, the tile joints cross at the centre of each flower. A shift in one tile would break the outline of a petal and throw off the dotted border of the next circle.')}
      <div class="jh-process">${photo('crew',59)}${photo('hatch',27)}</div>
      <div class="jh-pattern">
        ${repeat()}
        <div class="jh-reading"><p class="jh-index">Detail &nbsp; / &nbsp; Counter face</p><h3>Four quarters.<br><em>One flower.</em></h3><p>Pull the pattern apart to see where the corners meet. The pale grey flowers in the gaps link each black circle to the next.</p>
          <button type="button" class="jh-text" data-jump="layers">${icon('stack')} Open the counter in 3D</button>
        </div>
      </div>
      <div class="jh-twins jh-pair">${photo('wrap')}${photo('pair')}</div>
    </section>
    <section class="chapter jh-part" id="chapter-3" aria-labelledby="jh-title-3">
      ${heading(3,'26 June 2024','79 minutes <em>apart.</em>','At 5:56 pm, an installer was on the ladder beside four rows of lights. By 7:15, a single blue panel filled the frame. Slide across the sign to see what sits behind the food photography.')}
      <div class="jh-compare">
        <div class="jh-wipe" role="group" aria-label="Compare the lightbox installation and finished Jay Bhavani sign">
          <div class="jh-after"></div>
          <div class="jh-clip"><div class="jh-before"></div></div>
          <div class="jh-seam" aria-hidden="true"><span>${icon('compare')}</span></div>
          <input type="range" value="37" min="0" max="100" aria-label="Reveal more of the exposed lightbox">
        </div>
        <div class="jh-compare-foot"><span>5:56 pm &nbsp; / &nbsp; LEDs</span><span>Drag to compare</span><span>7:15 pm &nbsp; / &nbsp; Graphic</span></div>
      </div>
      <div class="jh-triptych">${photo('dining',28)}${photo('led',28)}${photo('graphic',28)}</div>
    </section>
    <section class="chapter jh-part jh-night" id="chapter-4" aria-labelledby="jh-title-4">
      ${heading(4,'24 August 2024','A line of <em>gold.</em>','The brightest line at the entrance moves as you walk. Each rib of the metal wall catches the light at a slightly different angle. The crew filmed a few seconds up close.')}
      <div class="jh-film">
        ${photo('flute',40)}
        <figure><video muted playsinline controls preload="none" aria-label="A hand runs across the ribbed entrance wall, showing the moving reflections. Silent video." poster="assets/stories/jh-film.webp" width="720" height="1280" src="assets/stories/jh-entrance.mp4"></video><figcaption><b>00:06</b> <span>At the entrance, on site.</span></figcaption></figure>
      </div>
      <div class="jh-end"><p class="jh-index">The kitchen pass &nbsp; / &nbsp; Hamilton</p><h3>Seven circles <em>in full.</em></h3><p>Back at the counter, a strip of light under the white edge picks out the top of each circle. The dark recess at floor level puts the last row in shadow.</p></div>
      ${photo('lit',90,'jh-last')}
      <div class="jh-revisit"><button class="jh-text" type="button" data-jump="pass">${icon('cube')} Revisit the kitchen pass in 3D</button></div>
    </section>
  </article>`;
}
