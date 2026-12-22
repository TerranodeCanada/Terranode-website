// Two residential photo walks. Each original has one position in the shared
// Terranode viewer, including the pairs that overlap on the scrolling page.
const maine={
  key:'m', chapters:['At the roof','Roof in 3D','Foyer','Ironwork','To the deck'],
  cover:'door', lead:'crew', pair:['empty','dressed'], close:'deck',
  intro:'Start above the trees. Follow the lines of the house down to the garden.',
  first:['Above the','front door.','Look past the iron stair to the white panels above the door. There’s another pattern just overhead. Up on the roof, the crew is working in long, thin rows, with the white chimney always in view.'],
  elevation:'Roof study', stages:[
    ['wrap','Underlay','A dark field','to start.','The bundles are still wrapped. Between them, the lines on the underlay run from one side of the roof to the other.'],
    ['field','Courses','Row by','row.','Grey shingles climb from the eaves. Each row covers the top of the one below, leaving a narrow band of colour exposed.'],
    ['stack','Chimney','Around the','chimney.','The rows break around the white brick. Lower on the slope, small black vents stand just proud of the shingles.'],
    ['ridge','Ridge','Where the','slopes meet.','The last pieces fold over the joint between the slopes. Follow that seam towards the trees, then step inside.']
  ],
  compare:['Two storeys,','one room.','White mouldings carry the eye up to the gallery. The furnishing study brings it back to the floor with a long bench and a rug that almost fills the hall.','Empty foyer','Furnishing study'],
  detail:['One curve,','repeated.','Follow a single iron baluster from the first tread up to the gallery. The same shape climbs the stair, then runs level across the opening.'],
  keys:[
    ['Treads','The dark edge of each timber tread marks the next step against the white risers.'],
    ['Balusters','The iron curls back on itself, leaving a small opening at the centre of each repeat.'],
    ['Handrail','A straight rail gathers all those curves into one rising line.']
  ],
  details:['stair'],walk:['hearth','threshold','island'],
  inside:['Past the','hearth.','The black fireplace sits at the far end of a long run of white panels. From here the windows face the trees. In the next room the timber floor stops at the kitchen tile.'],
  stops:['Hearth','Floor line','Island'],
  annotations:['The thin black line above the fireplace picks up the dark trim of the stair.','A single line across the width of the room marks the change from timber to tile.','The island faces the glass doors. From the end of the counter, you can see straight out to the deck.'],
  ending:['One more','frame.','The kitchen doors open onto a timber deck. From the lawn you can see the white chimney again, to the left of the deck.'],
  other:'Turnstone Node',link:'turnstone-node'
};

const turnstone={
  key:'t',chapters:['The gym','Room in 3D','Window seat','Daylight','Walkout'],
  cover:'entry',lead:'gym',pair:['plaster','suite'],close:'horizon',
  intro:'Beneath the deck, a home gym becomes a room with a door to the garden.',
  first:['Under','the joists.','Beneath the deck, the door opens onto a concrete floor. The weight bench sits in the open, right beside the furnace.'],
  elevation:'Garden level', stages:[
    ['slab','Open floor','A beam','overhead.','With the weights moved aside, you can see the steel beam crossing the room and the timber joists resting above it.'],
    ['frame','Framing','Keep the','window.','The lumber stacked on the slab starts to stand upright. Look for the two panes beside the door. They’ll stay in view as the room fills in.'],
    ['chase','Services','Behind','the walls.','The framing makes space for the services. A dropped strip of ceiling will tuck the ducts out of sight along the garden wall.'],
    ['joinery','Cabinets','Room for','a kitchen.','Cabinets take the right side of the room. On the left, a low bench fits under the window, with drawers where there used to be bare concrete.']
  ],
  compare:['A seat by','the garden.','Find the window beside the door. Between the two visits the tools disappear, the floor goes in and the deep recess becomes a place to sit.','Drywall','Finished room'],
  detail:['Light','below grade.','The walkout door opens straight onto the lawn. Along another wall, the ground sits higher. A window well holds the soil back so daylight can reach the glass.'],
  keys:[
    ['Ground','The surface outside sits above the bottom of the window. Follow the line across to see the change in level.'],
    ['Well','The metal surround leaves an open pocket in front of the window.'],
    ['Light','From inside, the deep white sides of the opening catch light coming down from above.']
  ],
  details:['well','sill'],walk:['bath','wash','porch'],
  inside:['Behind','the door.','In the bathroom, a glass screen leaves the full length of the shower in view. A turn to the side reveals the washer and dryer, stacked in a recess just wide enough for them.'],
  stops:['Shower','Laundry','Under the deck'],
  annotations:['The dark fittings and grey shower floor stand out against the pale wall tiles.','The two machines share one footprint, leaving a clear path between the doors.','Look up. The joists overhead belong to the deck we saw from the lawn.'],
  ending:['Out at','eye level.','Step through the garden door and past the deck posts. Beyond the fence, the path follows the water.'],
  other:'Maine Node',link:'maine-node'
};

function drawing(path,view='0 0 320 150',extra=''){
  return `<svg viewBox="${view}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${path}</svg>`;
}
const arrow=d=>drawing(`<path d="M3 12H21M14 5l7 7-7 7" transform="rotate(${d} 12 12)"/>`,'0 0 24 24');
const run=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function sketch(m) {
  return drawing(m?`<path d="M8 110h302M31 110V57h254v53M19 57L85 17h128l84 40ZM85 17l52 40m76-40-42 40M51 38V14h15v14M48 14v-4h21v4Z"/><path d="M44 85V68h36v17ZM62 68v17m159 0V68h47v17ZM245 68v17M113 110V73h42v37m-21-37v37" />
   <g class="nw-mark"><path d="M90 110V63h105v47M83 63h120v5H83zM86 109h113v-6H86Z"/>${run(10,i=>`<path d="M${90+i*11} 61v9"/>`)}</g>`:
   `<path d="M13 130h294M53 130V28l9-12h121l9 11h68v103M50 28H196M58 70h202M177 28v102M53 96h207M186 32h77M76 63V36h76v27zm26-27v27m25-27v27M79 95V74h17v21m9 0V74h46v21m-23-21v21m77-36V39h35v20zm17-20v20m-17 32V75h35v16zm17-16v16M62 93h108v5H62ZM68 98v32m94-32v32M65 81h103"/>${run(17,i=>`<path d="M${66+i*6.2} 81v12"/>`)}
   <g class="nw-mark"><path d="M80 130v-26h15v26M107 118v-14h39v14Zm19-14v14M63 134h109"/></g>`,'0 0 320 145');
}
function study(m) {
  const paths=m?[
    `<path d="M39 225H98V201h46v-24h46v-24h46v-24h46v-24h46V81h55v7h-48v24h-46v24h-46v24h-46v24h-46v24h-46v24H39Z" fill="currentColor" fill-opacity=".11"/>`,
    run(6,i=>`<g transform="translate(${72+i*46} ${225-i*24})"><path d="M0 0v-10c-32-21 17-30-1-11M0-10c32-21-17-30 1-11M0-29v-16c-28-22 13-33 0-15m0 15c28-22-13-33 0-15M0-63v-23"/><path d="M-6-37l6-8 6 8-6 8Z"/></g>`),
    `<path d="M39 153L332 0h51v6h-49L39 160zM51 155v70h-6v-67m290-72V6h7v80" fill="currentColor" fill-opacity=".17"/>`
  ]:[
    `<path d="M18 85h90v129h73v15H18m-2-140h90m76 4v127m1-36h46v49H86" fill="currentColor" fill-opacity=".1"/>${run(9,i=>`<path d="M${22+10*i} 95l-8 9"/>`)}`,
    `<path d="M99 76h13v134h73m-83-126v126l9 11h69M185 21v63h43V21m-43 152v36m0-36h43v36m-33-125v89m9-89v89m-19-89h43v5h-43zm0 84h43v5h-43zM228 209h172m0 6H228M185 70h43m-43-15h43m-43-15h43"/>${run(9,i=>`<path d="M103 ${94+i*13}h9"/>`)}`,
    `<path d="M118 22l177 186h84L155 22Z" fill="currentColor" fill-opacity=".16" stroke="none"/><path d="M134 23l193 173m-4-15 4 15-16-2M128 24l-15-6m28-9 1-8m11 22 11-8"/>`
  ];
  return drawing(`<path d="M12 234H408M24 8v232M396 8v232" opacity=".38" stroke-dasharray="2 4"/>${paths.map((p,i)=>`<g data-layer="${i}">${p}</g>`).join('')}`,'0 0 420 252');
}
function itinerary(m){
  return drawing(m?`<path d="M26 31H393V139H26ZM206 31v41m0 21v46M30 62h25v47H30zm23-39h64m-22 116h79m100 0h80M221 38h157v24H221ZM267 83h61v26h-61ZM335 139h41"/><path d="M92 84H246l41 37H392" stroke-dasharray="3 6"/>`:
  `<path d="M28 30h362v112H28zM47 30v114M330 30v112M47 41h59v90H47Zm9 12 40 68m0-68-40 68m60 9V78h48v52zM117 78l34 52m-34 0 34-52M191 30v43m0 39v30m134-54h-43v46h43m5-95h56m-26 0v99M333 73l33 33"/><path d="M77 88h278" stroke-dasharray="3 6"/>`,'0 0 420 172');
}

export function houseWalk(project,photos,{image,escape}) {
  const m=project.slug==='oshawa-residential-study',s=m?maine:turnstone;
  const photo=(key,sizes='(max-width:760px) 100vw, 52vw')=>{
    const p=photos.find(p=>p.view===key);
    return `<figure id="photo-${p.id}" data-view="${p.view}"><a class="frame" data-stage="${escape(p.chapter)}" data-large href="${p.variants.at(-1).file}" aria-label="Enlarge • ${escape(p.alt)}">${image(p,{sizes,priority:key===s.cover,decoding:key===s.cover?'sync':'async',draggable:false})}<i class="nw-big">${arrow(-45)}</i></a><figcaption><span data-caption>${escape(project.location)}</span><span data-medium>${escape(p.chapter)}</span></figcaption></figure>`;
  };
  const title=([first,second,copy])=>`<h2>${first} <em>${second}</em></h2><p>${copy}</p>`;
  const note=(i,text)=>`<div class="nw-note">0${i} <i></i> ${text}</div>`;
  const stop=(label,i)=>`<button type="button" aria-pressed="${i===0}">${label}</button>`;
  const jump=(i,label)=>`<a class="nw-jump" href="#walk-${i}">${label} ${arrow(90)}</a>`;
  return `<article class="nw" data-walk="${s.key}" aria-labelledby="project-title">
  <header class="nw-cover" id="walk-top">
    ${photo(s.cover,'max(100vw,140svh)')}
    <a class="return nw-back" href="projects?filter=residential">${arrow(180)} Projects</a>
    <div class="nw-front">
      <div class="nw-note">${escape(project.location)} <i></i> ${m?'Home renovation':'Walkout basement'}</div>
      <h1 id="project-title">${escape(project.title)}</h1><p>${s.intro}</p>
    </div>
    <div class="nw-foot">${jump(1,'Scroll to explore')}<a class="nw-drawing" href="#walk-2" aria-label="Explore the ${m?'roof':'garden level'} in 3D">${sketch(m)}<div class="nw-note">${m?'The garden elevation':'The lower entrance'}</div></a></div>
  </header>
  <nav class="nw-rail" aria-label="Story chapters">
    <a href="#walk-top" class="nw-home" aria-label="Back to the project title">${escape(project.title)} ${arrow(-90)}</a>
    ${s.chapters.map((name,i)=>`<a href="#walk-${i+1}"><b>0${i+1}</b><span>${name}</span></a>`).join('')}
    <a class="nw-album" href="#photo-${photos[0].id}">${drawing('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>','0 0 24 24')}<span>Album</span> ${photos.length}</a>
  </nav>
  <section id="walk-1" class="nw-open nw-in">
    <div class="nw-copy">${note(1,m?'Oshawa · July 2023':'Pickering · Before the renovation')}${title(s.first)}${jump(2,m?'Build the roof in 3D':'Build the room in 3D')}</div>
    <div class="nw-start">${photo(s.lead)}</div>
  </section>
  <section id="walk-2" class="nw-build" aria-label="Interactive architectural model">
    <div class="nw-pin">
      <div class="nw-cap">${note(2,s.elevation+' · 3D')}<span>Illustration from photographs</span><a href="#walk-3">Skip to ${m?'foyer':'window seat'} ${arrow(90)}</a></div>
      <div class="nw-model">
        <div class="nw-space" role="img" aria-label="${m?'A hipped roof takes shape from underlay to the ridge caps above a covered deck.':'A basement cutaway fills with framing, finished walls, kitchen, sofa and window seat.'}">
          <img class="nw-still" src="assets/stories/study-${s.key}-0.webp" width="1152" height="920" loading="lazy" alt="">
          <canvas aria-hidden="true"></canvas>
        </div>
        <button type="button" class="nw-spot" hidden><i aria-hidden="true"></i><span>On site ${arrow(-45)}</span></button>
        <div class="nw-turn" hidden><button type="button" aria-label="Rotate left">${arrow(180)}</button><button type="button" aria-label="Reset the view">Drag to turn</button><button type="button" aria-label="Rotate right">${arrow(0)}</button></div>
      </div>
      <div class="nw-stages">
        ${s.stages.map(([id,label,a,b,copy],i)=>`<div class="nw-phase">
          ${photo(id,'(max-width:760px) 24vw, 19vw')}
          <div><div class="nw-note">0${i+1} / 04 <i></i> ${label}</div>${title([a,b,copy])}</div>
        </div>`).join('')}
      </div>
      <div class="nw-control">
        <button type="button" class="nw-play" aria-label="Play the build"><i></i><span>Play build</span></button>
        <div class="nw-steps" aria-label="Construction phases" role="group">${s.stages.map((a,i)=>stop(a[1],i)).join('')}</div>
        <input type="range" min="0" max="1000" value="0" aria-label="Construction progress">
      </div>
    </div>
  </section>
  <section id="walk-3" class="nw-in nw-pair">
    <div class="nw-side"><div>${note(3,m?'Foyer · Two views':'The garden wall · Two visits')}<h2>${s.compare[0]} <em>${s.compare[1]}</em></h2></div><p>${s.compare[2]}</p></div>
    <div class="nw-scrub">
      <div class="nw-compare">
        <div class="nw-clip">
          ${s.pair.map(key=>photo(key,'max(90vw,105svh)')).join('')}
          <i class="nw-handle">${arrow(180)}${arrow(0)}</i>
          <input type="range" min="0" max="100" value="50" dir="rtl" aria-label="Reveal ${s.compare[4].toLowerCase()}">
        </div>
        <div class="nw-legend"><button type="button" data-switch="0">${s.compare[3]}</button><span>Scroll or drag to compare</span><button type="button" data-switch="1">${s.compare[4]}</button><button type="button" class="nw-expand" aria-label="View both images in the album">Full views ${arrow(-45)}</button></div>
      </div>
    </div>
  </section>
  <section id="walk-4" class="nw-detail nw-in">
    <div class="nw-copy">${note(4,m?'Stair · Detail study':'Window well · Section')}${title(s.detail)}
      <div class="nw-plate">
        ${study(m)}
        <div class="nw-picks" role="group" aria-label="Explore the drawing">${s.keys.map(([label],i)=>stop(label,i)).join('')}</div>
        ${s.keys.map(([label,t])=>`<p>${t}</p>`).join('')}
      </div>
    </div>
    <div class="nw-detail-photo">${s.details.map(id=>photo(id)).join('')}</div>
  </section>
  <section id="walk-5" class="nw-walk nw-in">
    <div class="nw-mobile-head">${note(5,m?'Kitchen · Garden':'Bath · Laundry · Garden')}${title(s.inside)}</div>
    <div class="nw-route"><div class="nw-roomset">
      <div class="nw-room-pics">${s.walk.map(id=>photo(id,'(max-width:760px) 100vw, 60vw')).join('')}</div>
      <div class="nw-map">
        <div class="nw-note">${m?'Through the kitchen':'Back to the garden'} <i></i> Route study</div>
        <div class="nw-diagram">${itinerary(m)}<i></i></div>
        <div class="nw-picks" role="group" aria-label="Choose a view">${s.stops.map(stop).join('')}</div>
        ${s.annotations.map(line=>`<p>${line}</p>`).join('')}
      </div>
    </div></div>
  </section>
  <section class="nw-end">
    ${photo(s.close,'max(100vw,140svh)')}
    <div>${title(s.ending)}<a class="nw-jump" href="${s.link}">Explore ${s.other} ${arrow(0)}</a></div>
  </section>
</article>`;
}
