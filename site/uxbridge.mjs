import {slabSection, wallSection} from './uxbridge-drawings.mjs';

const paths = {
  room:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  plan:'M3 3h18v18H3zM3 13h9V3m5 11h4m-9 4v3',
  layers:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5h5v-5',
  play:'M6 3v18l14-9z',stop:'M8 4v16M16 4v16',close:'M5 5l14 14M19 5 5 19',
  down:'M6 15l6 6 6-6m-6 6V3',diagonal:'M5 19 19 5M6 5h13v13',
  photo:'M3 5h18v14H3zM3 16l6-6 5 5 3-3 4 4M16 8a1.1 1.1 0 1 0 .1 0',
  turn:'M2 13c-2-7 21-7 20 0 0 2-3 4-7 4H6m3-3-3 3 3 3'
};
const icon=name=>`<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const steps=['Rough-in','Framing','Finishes','Seating'];

function studio(){
  return `<div class="ux-lab" id="ux-studio" role="region" aria-label="Interactive construction model">
    <div class="ux-rail" hidden>
      <div class="ux-views" role="group" aria-label="Model view">
        ${['Room','Plan','Layers'].map((str,i)=>`<button type="button" data-camera="${str.toLowerCase()}" aria-pressed="${!i}">${icon(str.toLowerCase())} ${str}</button>`).join('')}
      </div>
      <div class="ux-tools">
        ${[['minus','Zoom out'],['plus','Zoom in'],['reset','Reset view'],['expand','Expand model']].map(([key,label])=>`<button type="button" data-tool="${key}" aria-label="${label}" title="${label}">${icon(key)}${key==='expand'?icon('close'):''}</button>`).join('')}
      </div>
    </div>
    <div class="ux-stage">
      <img class="ux-poster" src="assets/stories/folio-pp-room.webp" width="1700" height="1266" alt="A cutaway of the Pita Pit dining room, looking across the tables towards the service line." fetchpriority="high">
      <canvas tabindex="0" hidden aria-label="3D room. Drag to orbit, use arrow keys to turn and tilt, plus or minus to zoom, and Home to reset."></canvas>
      <div class="ux-plan-notes" role="group" aria-label="View site photos by location" hidden></div>
    </div>
    <div class="ux-model-footer">
      <div class="ux-readout"><span>3D model &nbsp; / &nbsp; Schematic</span><button type="button" class="ux-source" data-source hidden>${icon('photo')} Site photo</button><span class="ux-direction" hidden>${icon('turn')} Drag to turn</span></div>
      <div class="ux-playback" hidden>
        <button class="ux-play" type="button" data-play>${icon('play')}${icon('stop')}<span>Play build</span></button>
        <div class="ux-track" role="group" aria-label="Construction stage">
          ${steps.map((s,i)=>`<button type="button" data-build="${i}" aria-pressed="${i===3}"><span>0${i+1}</span>${s}</button>`).join('')}
        </div>
      </div>
      <p class="ux-status" role="status"></p>
    </div>
  </div>`;
}

function detail(type,title,body,svg,states,active) {
  return `<div class="ux-study ux-${type}" data-detail="${active}">
    <div class="ux-sheet"><div class="ux-folio"><span>Detail &nbsp; ${type==='slab'?'01':'02'}</span><span>${type==='slab'?'Slab section':'Wall assembly'}</span></div>
      ${svg}
      <div class="ux-switch" role="group" aria-label="${title}" hidden>
      ${states.map(([text],i)=>`<button type="button" data-state="${i}" aria-pressed="${i===active}">${text}</button>`).join('')}</div>
    </div>
    <div class="ux-copy">
      <p class="ux-label">${type==='slab'?'17–24 August 2023':'August 2023 – April 2024'}</p>
      <h3>${body}</h3>
      <div aria-live="polite">${states.map(([,text],i)=>`<p ${i===active?'':'hidden'}>${text}</p>`).join('')}</div>
    </div>
  </div>`;
}

export function uxbridgeStory(project,photos,{image,escape,glyph}) {
  const byID=new Map(photos.map(p=>[p.id,p]));
  function photo(id,size=48) {
    const p=byID.get('ux-'+id);
    const sizes='(max-width:760px) 94vw, '+size+'vw';
    return `<figure id="photo-${p.id}" class="ux-shot"><a data-large data-stage="${escape(p.chapter)}" href="${p.variants.at(-1).file}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes})}<span aria-hidden="true">${icon('diagonal')}</span></a><figcaption><b>${escape(p.date)}</b> <span>${escape(p.caption)}</span></figcaption></figure>`;
  }
  function heading(n,date,title,body) {
    return `<div class="ux-heading"><div><p class="ux-label">0${n} &nbsp; / &nbsp; ${date}</p><h2 id="ux-heading-${n}">${title}</h2></div><p>${body}</p></div>`;
  }
  return `<article class="ux-story" id="gallery-title" aria-labelledby="project-title">
    <header class="ux-cover ux-night" id="ux-top">
      <div class="ux-intro">
        <a href="projects" class="return">${glyph(-1)} All projects</a>
        <div><p class="ux-label">Restaurant fit-out &nbsp; / &nbsp; Ontario</p>
          <h1 id="project-title">${escape(project.title)}</h1>
          <p class="ux-lede">At Pita Pit, one low wall gives the lunch crowd two paths. Turn left for a seat by the windows. Keep straight to order.</p>
        </div>
        <a href="#chapter-1" class="ux-textlink">Follow the build ${icon('down')}</a>
      </div>
      <div class="ux-bench" id="rough-in">${studio()}</div>
      <dialog class="ux-overlay ux-night" aria-label="Enlarged construction model"></dialog>
    </header>
    <nav class="chapters ux-nav" aria-label="Project chapters">
      ${['Layout','Slab','Walls','Counter','Dining'].map((name,i)=>`<a href="#chapter-${i+1}"${i===0?' aria-current="location"':''}><span>0${i+1}</span> ${name}</a>`).join('')}
      <a href="#scope-title">Project scope ↓</a>
    </nav>
    <section class="chapter ux-section ux-first" id="chapter-1" aria-labelledby="ux-heading-1">
      ${heading(1,'June – August 2023','The first <em>line.</em>','In June, paper covered the glass on two sides of an empty shop in Uxbridge. By August, Terranode had stripped the floor back to concrete. On the slab beside the plans, two red lines met at a right angle.')}
      <div class="ux-pair ux-intake">${photo('shell',55)}${photo('marking',32)}</div>
      <div class="ux-pair ux-strip">${photo('strip',40)}<div class="ux-copy"><p class="ux-label">The layout</p><h3>A plan you can <em>walk through.</em></h3><p>Before the saw comes out, the crew can walk the route from the front door to the counter. The marks on the concrete show how much space the queue will need beside the tables.</p></div></div>
    </section>
    <section class="chapter ux-section ux-night ux-below" id="chapter-2" aria-labelledby="ux-heading-2">
      ${heading(2,'August 2023','Below the <em>floor.</em>','The camera looks across the storefront towards the white exit door. Follow the trench beside the glass to the far side of the room. That’s where the tall service wall will stand.')}
      <div class="ux-trench">
        <div class="ux-trace">
          ${photo('cut',62)}
          <svg id="ux-pipe-line" viewBox="0 0 427 320" aria-hidden="true" class="ux-tracing">
            <path d="M318 288 305 261 304 196 331 148 339 132" stroke-linejoin="round"/>
            <path d="M304 196H207l-16-16H77M305 261H216M331 148H287l-26-26H156"/>
            <g><circle cx="304" cy="196" r="3"/><circle cx="305" cy="261" r="3"/><circle cx="331" cy="148" r="3"/></g>
            <text x="77" y="174">Offset</text><text x="216" y="255">Joint</text><text x="156" y="116">Branch</text>
          </svg>
        </div>
        <div class="ux-copy"><p class="ux-label">Site study &nbsp; / &nbsp; 17 August</p><h3>Read the <em>cut.</em></h3><p>Start at the black pipe in the foreground. Two joints change the direction of the run before it reaches a small branch further along the wall.</p>
          <button class="ux-outline" type="button" data-trace aria-pressed="false" aria-controls="ux-pipe-line" hidden>${icon('plan')} <span>Trace the pipe</span></button>
        </div>
      </div>
      ${detail('slab','Slab construction','What the patch <em>covers.</em>',slabSection(),[
        ['Cut','The two straight saw cuts define the strip of concrete to lift out. On either side, the existing slab stays in place.'],
        ['Pipe','The green line sits below the surface of the slab. In the wider cuts, short branches turn up through the floor.'],
        ['Patch','The crew filled the openings and restored the floor around the uprights. The pale strip in the next photograph follows the buried pipe.']
      ],1)}
      <div class="ux-pair ux-portraits">${photo('branches',37)}${photo('pour',37)}</div>
      <div class="ux-mini" id="block-wall">
        <div class="ux-copy"><p class="ux-label">Seven days apart &nbsp; / &nbsp; The block wall</p><h3>Follow the <em>turn.</em></h3><p>Start at the bend in the black pipe. A week later, fresh concrete traces that same bend. Follow the patch along the wall to find the orange cap.</p></div>
        ${photo('open',31)}${photo('bend',31)}${photo('closed',31)}
      </div>
    </section>
    <section class="chapter ux-section ux-walls" id="chapter-3" aria-labelledby="ux-heading-3">
      ${heading(3,'August 2023 – March 2024','A wall you can <em>see over.</em>','The tall steel frame marks the service side of the restaurant. The low wall makes a turn towards the glass, giving the dining area an entrance of its own.')}
      <div class="ux-pair ux-alignment">
        ${photo('alignment',56)}
        <div class="ux-copy"><p class="ux-label">27 August &nbsp; / &nbsp; Service wall</p><h3>Where the pipes <em>come up.</em></h3>
          <p>Find the white exit door again, just beyond the scaffold. The orange caps sit at the foot of the tall frame. The sink and worktop will run along this side of the room.</p>
          <a class="ux-textlink" href="#rough-in" data-rough-plan>${icon('plan')} See the rough-in in plan</a>
        </div>
      </div>
      <div class="ux-pair ux-framing">${photo('steel',33)}${photo('grid',54)}</div>
      <div class="ux-pair ux-backing">${photo('backing',29)}<div class="ux-copy"><p class="ux-label">December &nbsp; / &nbsp; Inside the walls</p><h3>Room for <em>fixings.</em></h3><p>Look through the framed doorway. Strips of plywood bridge the gaps between steel studs. Once the board covers the wall, those strips give the crew something solid to fasten into.</p></div></div>
      ${detail('wall','Divider assembly','From steel to a <em>place to lean.</em>',wallSection(),[
        ['Assembled','A slim timber cap covers both edges of the wall. From a seat at the tables, you can still see the menus across the aisle.'],
        ['Separate layers','The steel sets the height. A flat backing carries the staggered courses of black tile. The timber cap projects just past the face on either side.']
      ],1)}
      <div class="ux-pair ux-glaze">${photo('tile',37)}<div><div class="ux-copy"><p class="ux-label">March – April 2024</p><h3>Black at the tables. <em>White across the aisle.</em></h3><p>On the low wall, white spacers pick out every joint in the black tile. Behind the counter the colours reverse, with dark joints between white tiles all the way up to the ceiling grid.</p></div>${photo('soffit',38)}</div></div>
    </section>
    <section class="chapter ux-section ux-night ux-fit" id="chapter-4" aria-labelledby="ux-heading-4">
      ${heading(4,'April 2024','Behind the <em>counter.</em>','In early April the plans were still taped to the tile. The two runs of cabinets already defined a working aisle, with the grill at one end and the till at the other.')}
      <div class="ux-pair ux-counter">${photo('joinery',54)}${photo('cookline',35)}</div>
      <div class="ux-pair ux-mark">${photo('sign',32)}${photo('counter',54)}</div>
    </section>
    <section class="chapter ux-section ux-end" id="chapter-5" aria-labelledby="ux-heading-5">
      ${heading(5,'Furnishing study','A seat by the <em>window.</em>','With the temporary window coverings gone, daylight falls across the green booths and the row of tables. Beside them, the steel frame from August is now a finished ledge just wide enough to rest an elbow.')}
      <div class="ux-pair ux-seating">${photo('seats',54)}<div class="ux-copy"><p class="ux-label">From the dining room</p><h3>Look along <em>the edge.</em></h3><p>From the corner the timber runs along the top of the black tile. Follow it past the white tables to the red stools.</p>
        <a href="#ux-top" class="ux-textlink" data-plan>${icon('plan')} See both sides in plan</a>
      </div></div>
      <div class="ux-finale">${photo('aisle',80)}</div>
      ${byID.has('ux-galley')?`<div class="ux-pair ux-mark">${photo('galley',48)}${photo('checkout',48)}</div><div class="ux-finale">${photo('approach',80)}</div><div class="ux-pair ux-counter">${photo('communal',47)}${photo('tables',47)}</div>`:''}
    </section>
  </article>`;
}
