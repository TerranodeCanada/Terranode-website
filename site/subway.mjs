// Subway, Scarborough. All photographs show the completed restaurant.
export const subwayHeroSizes='max(100vw, 142svh)';
const views=[
  ["plaza","Arrival","The corner of the plaza","An elevated view over the storefront and the row of shops."],
  ["sign","Arrival","The front window","The Subway sign above the glass entrance and the tables along the window."],
  ["store","Arrival","From the pavement","The full shopfront seen from the sidewalk."],
  ["door","Arrival","Just inside the door","The order sign and a row of tables facing the glazed front door."],
  ["order","Order","Order here","The order sign at the end of the counter, between the menu and the illuminated arrows."],
  ["hero","Order","Both sides of the glass","The Subway sandwich line, pale wood counter and green trim below the white worktop."],
  ["window","Order","A table at the window","A pair of tables beside the lit arrows, with the order sign over the counter."],
  ["diagonal","Order","Under the light","An illuminated strip over the glass and the bank of menu screens."],
  ["straight","Order","Across the counter","A straight-on view through the curved glass to the ingredient pans and ovens."],
  ["rails","Order","A line of green","A fine green reveal runs below the metal edge of the sandwich counter."],
  ["glass","Order","The bend in the glass","The curved glass guard stops at a flat return, beside the green wall."],
  ["pickup","Order","Express pick-up","The register, card reader and open counter beside the display at the pickup end."],
  ["end","Prep","On the centre line","End view along the counter, with the customer aisle on one side and the preparation equipment on the other."],
  ["pass","Prep","Behind the glass","Stainless ingredient wells, an open preparation ledge and the register at the far end."],
  ["pans","Prep","Along the cutting board","A row of lidded and open ingredient pans just beyond the white work surface."],
  ["steel","Prep","Below the worktop","Storage shelves under the preparation board, with a view over the counter to the drinks station."],
  ["staff","Prep","Facing the street","The back of the service counter, with storage below and the front windows beyond."],
  ["till","Prep","At the register","The till at the end of the preparation line, facing the beverage coolers."],
  ["crew","Prep","The working aisle","Two parallel work surfaces with a clear tiled passage between them."],
  ["turn","Dining","Past the drinks station","A direct view between the sandwich counter and the drinks station into the dining aisle."],
  ["drinks","Dining","A stop for drinks","A fountain dispenser and drinks cooler stand beside the first tables."],
  ["wall","Dining","The other wall","The drinks counter stands against a patterned wall with two coloured prints."],
  ["seats","Dining","The long room","A line of compact tables, silver chairs and bright prints along the side wall."],
  ["tiles","Dining","Along the wall","Wall lettering and the edge of the tables lead to a green opening at the back."],
  ["depth","Dining","A clear way through","A long view down the tiled aisle beside the two-seat tables."],
  ["reverse","Dining","Back to daylight","Looking back along the tables toward the front window."],
  ["light","Dining","The last seat","The white chairs and green doorway seen from the end of the dining room."]
];
const original={"hero":1,"sign":0,"pass":2,"crew":3,"drinks":4,"seats":5};
const sources={
  plaza:[4032,2268,234,540,920,1440,1920],
  store:[5912,3941,234,540,920,1440,1920],
  door:[6000,4000,234,540,920,1440,1920],
  order:[6000,4000,234,540,920,1440,1920],
  window:[6000,4000,234,540,920,1440,1920],
  diagonal:[6000,4000,234,540,920,1440,1920],
  straight:[6000,4000,234,540,920,1440,2160],
  rails:[6000,4000,234,540,920,1440,1920],
  glass:[6000,4000,234,540,920,1440,1920],
  pickup:[6000,4000,234,540,920,1440,1920],
  end:[5790,3860,234,540,920,1440,1920],
  pans:[3744,2496,234,540,920,1440,1920],
  steel:[6000,4000,234,540,920,1440,1920],
  staff:[5976,3984,234,540,920,1440,1920],
  till:[6000,4000,234,540,920,1440,2160],
  turn:[6000,4000,234,540,920,1440,1920],
  wall:[6000,4000,234,540,920,1440,1920],
  tiles:[6000,4000,234,540,920,1440,1920],
  depth:[5870,3913,234,540,920,1440,2160],
  reverse:[6000,4000,234,540,920,1440,1920],
  light:[6000,4000,234,540,920,1440,1920]
};
function albumPhoto(key){
  const [w,h,...widths]=sources[key];
  const id='sq-'+key;
  return {id,state:'cleared',originalWidth:w,originalHeight:h,desktop:[50,50],mobile:[50,50],
    variants:widths.map(width=>({file:`assets/stories/${id}-${width}.webp`,width,height:Math.round(width*h/w/2)*2}))};
}
export function subwayEdition(project){
  const photos=views.map(([key,chapter,caption,alt])=>({
    ...(project.photos[original[key]]||albumPhoto(key)),key,chapter,caption,alt
  }));
  return {...project,photos,storyLayout:'subway',storyType:'Restaurant fit-out',serviceEntry:project,
    seo:{...project.seo,title:'Subway Scarborough | Both sides of the glass | Terranode',
      description:'Follow the sandwich line through Terranode’s Subway fit-out in Scarborough, from the curved glass counter to the last table. Photographs, diagrams and a 3D cutaway.'}};
}
const paths={
  play:'M8 5 19 12 8 19Z',pause:'M7 5H10V19H7Z M14 5H17V19H14Z',
  back:'M21 12H3M10 5 3 12 10 19',next:'M3 12H21M14 5 21 12 14 19',
  down:'M12 3V21M5 14 12 21 19 14',
  open:'M4 10V4H10M20 14V20H14M5 5 10 10M19 19 14 14',
  grid:'M3 4H10V11H3ZM14 4H21V11H14ZM3 15H10V21H3ZM14 15H21V21H14Z',
  spin:'M3 12a9 9 0 1 0 2-5.7L3 8.2M3 3V8.3H8.3',
  plus:'M4 12H20M12 4V20',minus:'M4 12H20',
  orbit:'M2 12Q2 8 12 8T22 12T12 16T2 12 M12 3V6M12 18V21M6 12 2 13 2 9'
};
const glyph=name=>`<svg class="sq-i" width="24" height="24" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" aria-hidden="true"><path d="${paths[name]}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.5"/></svg>`;
const steps=[
  ['Order','Follow the <em>green.</em>','The sign hangs above the first tray. Beneath it, a stripe of green runs along the timber all the way to the till.'],
  ['Assembly','Lift the <em>glass.</em>','Three curved panels lift clear. The ingredient pans rise from the worktop and the timber front slides away to expose the storage below.'],
  ['Prep','Within <em>reach.</em>','A cutting board runs the length of the pans. Behind the maker, the ovens are one turn away.'],
  ['Plan','In <em>parallel.</em>','Follow a guest and a sandwich maker. They move alongside each other until the glass runs out.']
];
const stops=[
  ['door','Order','At the door, the first thing you see is the green sign suspended over the near end of the glass.'],
  ['end','Choose','You point to the next ingredient. Across the glass, the sandwich moves with you.'],
  ['pickup','Pick up','The glass stops short of the register. Here the two sides of the counter finally meet.'],
  ['drinks','Pour','Turn away from the till and the drinks station is on the opposite wall, clear of the order line.'],
  ['seats','Sit','Past the cooler, the room narrows. Tables hug one wall and leave the other side open.']
];
const count=i=>String(i).padStart(2,'0');
const cue=(number,word)=>`<span class="sq-cut">${number}</span><span>${word}</span>`;
function sectionDetail(){
  // Counter section viewed from the window end. Guest at left, board at right.
  return `<svg class="sq-section" viewBox="0 0 480 289" role="img" aria-label="Cross-section of the counter. The curved screen leaves a clear sightline from the guest to the pans. The cutting board sits on the staff side.">
   <defs>
    <pattern id="sq-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M1 0V6" stroke="currentColor" opacity=".43"/></pattern>
    <linearGradient id="sq-blue" x2="1" y2="1"><stop stop-color="#52b399" stop-opacity=".24"/><stop offset="1" stop-color="#52b399" stop-opacity="0"/></linearGradient>
   </defs>
   <g fill="none" stroke="currentColor" stroke-width="1.2">
    <path d="M10 254H470M169 40V266M308 41V266" stroke-dasharray="2 5" opacity=".48"/>
    <path d="M166 251V147H312V157H174V251ZM175 201H300V205H175Z" fill="url(#sq-hatch)"/>
    <path d="M164 157H176V236H164ZM174 236H193V254H176M289 205V254H301V205M174 250H292"/>
    <path d="M162 139H317V147H162ZM269 139V132H316V139"/>
    ${[183,213,243].map(x=>`<path d="M${x} 136h28l-3 32h-22Z"/>`).join('')}
    <path d="M171 139Q164 84 226 51H247V59H227Q179 87 178 139Z" fill="url(#sq-blue)"/>
    <path d="M180 137 214 72M180 137 207 80M208 67H241M180 134H198V139"/>
    <path d="M16 53H93L183 98M466 50H377L251 146M466 104H381L293 134M18 202H91L169 181" stroke-width=".9"/>
    <path d="M164 181H174" stroke="var(--sq-accent)" stroke-width="4"/>
    <g fill="currentColor">${[[183,98],[251,146],[293,134],[169,181]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.1"/>`).join('')}</g>
    <path class="sq-sight" pathLength="1" d="M37 80 230 135 428 68" stroke="var(--sq-accent)" stroke-width="1.85" stroke-dasharray="1"/>
   </g>
   <g fill="currentColor">
     <text x="16" y="44">Curved glass</text><text x="16" y="193">Green trim</text>
     <text text-anchor="end" x="465" y="41">Ingredient pans</text><text text-anchor="end" x="465" y="95">Cutting board</text>
     <text x="16" y="278">Guest</text><text text-anchor="end" x="465" y="278">Staff</text>
   </g>
  </svg>`;
}
function floorPlan(){
  return `<svg viewBox="0 0 680 318" class="sq-plan" role="img" aria-label="Diagram of the customer route from the entrance to the register, across to drinks and along the tables. Staff follow a parallel route behind the glass.">
   <g stroke="currentColor" stroke-width="1.5" fill="none">
    <path stroke-width="4" d="M40 90V34H636V148H365V281H40V153"/>
    <path d="M40 91H98A58 58 0 0 1 40 149" stroke-dasharray="3 4"/>
    <path fill="#97a385" fill-opacity=".19" d="M146 159H345V197H146ZM146 244H345V278H146ZM246 36H358V69H246Z"/>
    <path d="M146 168H301M146 188H301M300 159V197M182 244V277M211 244V277M252 244V277M292 244V277M293 35V69M94 281V152"/>
    ${Array.from({length:11},(_,i)=>`<rect x="${152+i*13}" y="173" width="10" height="11" rx="1"/>`).join('')}
    <path d="M148 162H298" stroke="var(--sq-accent)" stroke-width="3"/>
    ${[391,433,475,517,559,601].map(x=>`<g transform="translate(${x} 59)"><rect x="-10" y="-19" width="20" height="32"/><path d="M-18 9V-6H-12V9ZM18 9V-6H12V9Z"/></g>`).join('')}
    ${[195,248].map(y=>`<g transform="translate(65 ${y})"><rect x="-19" y="-10" width="34" height="20"/><path d="M-10 18H8V12H-10ZM-10-18H8V-12H-10Z"/></g>`).join('')}
    <path opacity=".3" d="M34 117H90Q116 117 144 118H302Q335 118 335 98H544"/>
    <path id="sq-staff" stroke="var(--sq-gold)" stroke-width="3" d="M158 229Q165 211 182 214H299Q321 215 323 203" pathLength="1" stroke-dasharray="1"/>
    <path id="sq-guest" stroke="var(--sq-accent)" stroke-width="3" d="M34 117H90Q116 117 144 118H302Q335 118 335 98H544" pathLength="1" stroke-dasharray="1"/>
    <circle r="6" fill="var(--sq-gold)" stroke="none" cx="323" cy="203" data-dot="staff"/>
    <circle r="7" fill="var(--sq-accent)" stroke="none" cx="544" cy="98" data-dot="guest"/>
   </g>
   <g fill="currentColor" text-anchor="middle">
    <text x="104" y="89">Entry</text><text x="195" y="55">Drinks</text>
    <text x="213" y="150">Order</text><text x="324" y="150">Till</text>
    <text x="486" y="136">Tables</text><text x="245" y="237">Prep</text>
   </g>
  </svg>`;
}

export function subwayStory(project,photos,{image,escape}){
 const d=Object.fromEntries(photos.map(p=>[p.key,p]));
 const full=k=>d[k].variants.at(-1).file;
 const img=(k,sizes='(max-width:760px) 94vw, 48vw',priority=false)=>
  image(d[k],{sizes,priority,draggable:false}).replace('data-shot=', 'data-scene=');
 const open=(k,cls='',sizes,caption='')=>`<a href="${full(k)}" data-open="${k}" class="sq-open ${cls}" aria-label="Enlarge photograph. ${escape(d[k].caption)}">${img(k,sizes)}${caption}<i>${glyph('open')}</i></a>`;
 const photo=(k,caption)=>`<figure>${open(k)}<figcaption><span>${caption}</span><span>${count(photos.indexOf(d[k])+1)} / ${photos.length}</span></figcaption></figure>`;
 const mini=(name,label,act)=>`<button type="button" data-act="${act}" aria-label="${label}" title="${label}">${glyph(name)}</button>`;
 const fallback=(key,alt)=>`<img class="sq-still" src="assets/stories/sq-cut-${key}.webp" alt="${alt}" width="1464" height="884" loading="lazy">`;
 const filters=['Highlights','All',...new Set(photos.map(p=>p.chapter))];
 return `<article id="sq" aria-labelledby="project-title">
  <section class="sq-film" aria-label="Both sides of the glass" id="subway-film">
   <div class="sq-sticky" data-film>
    <div class="sq-desk sq-full">
     ${fallback('shop','A 3D cutaway separating the menu boards, curved glass, pans and front panels.')}
     <div class="sq-full" data-canvas="film"></div>
     <div class="sq-label" aria-hidden="true"><span></span></div>
     <svg class="sq-routes sq-full" aria-hidden="true">${[0,1].map(i=>`<g><path fill="none" stroke="${i?'#ae5a25':'#006444'}" pathLength="1" stroke-dasharray="1" stroke-linecap="round"/><circle r="6" fill="${i?'#ae5a25':'#006444'}" stroke="white" stroke-width="2"/></g>`).join('')}</svg>
    </div>
    <div class="sq-entrance sq-full" style="view-transition-name:jv-subway">${img('hero',subwayHeroSizes,true)}
      <svg class="sq-full sq-trace" viewBox="0 0 900 600" preserveAspectRatio="xMidYMid slice" fill="none" stroke="white" stroke-width="1.55" aria-hidden="true">
        ${['M51 345 497 399 602 364 602 467 496 601 51 411Z','M113 351 Q118 307 152 291L510 283Q481 311 477 394 M213 364 Q223 312 265 288 M373 382 Q381 315 428 285','M220 205 536 141 541 222 231 251Z M284 193 296 245 M355 178 363 238 M437 161 442 231','M403 91 479 67 477 131 401 148Z M112 207 542 91 603 170','M52 366 474 464'].map((path,i)=>`<path pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="${path}" ${i===4?'stroke="#e7ed93" stroke-width="4"':''}/>`).join('')}
      </svg>
    </div>
    <div class="sq-pass sq-full">${img('pass',subwayHeroSizes)}</div>
    <div class="sq-wash sq-full"></div>
    <div class="sq-top">
      <a class="return" href="projects">${glyph('back')}<span>Projects</span></a>
      <a href="#gallery">${glyph('grid')}<span>${photos.length} photographs</span></a>
    </div>
    <header class="sq-head">
     <div class="sq-tag"><span>Scarborough, Ontario</span><b></b><span>Restaurant fit-out</span></div>
     <h1 id="project-title">Subway</h1>
     <p>Both sides of the glass.</p>
    </header>
    <div class="sq-beats">${steps.map(([name,title,copy],i)=>`<div class="sq-beat"><div class="sq-tag">${cue(count(i+1),name)}</div><h2>${title}</h2><p>${copy}</p>${i===3?'<div class="sq-key"><span>Guest</span><span>Staff</span></div>':''}</div>`).join('')}</div>
    <div class="sq-ending"><div class="sq-tag">${cue('05','Behind the glass')}</div><h2>The same counter.<br><em>The other side.</em></h2></div>
    <div class="sq-transport" data-js>
     <button type="button" data-play aria-label="Play the story"><i>${glyph('play')}${glyph('pause')}</i><span>Play story</span></button>
     <div class="sq-timeline"><input type="range" min="0" max="1000" value="0" step="1" aria-label="Move through the Subway story">
      <div><i></i>${[.169,.341,.515,.676,.918].map(k=>`<b style="left:${100*k}%"></b>`).join('')}</div>
     </div>
     <span class="sq-time">00:30</span>
     <button type="button" data-next><span>Scroll to explore</span>${glyph('down')}</button>
    </div>
   </div>
  </section>
  <nav class="sq-index" aria-label="Subway chapters">
   <a href="#subway-film">Subway</a>
   <div>${[['counter','Counter'],['assembly','3D study'],['handoff','Handoff'],['dining','Dining room'],['gallery','Photographs']].map(([id,word])=>`<a href="#${id}">${word}</a>`).join('')}</div>
  </nav>
  <section class="sq-page sq-counter" id="counter">
    <div class="sq-word">
      <div class="sq-tag">${cue('I','The counter')}</div>
      <h2>First, you <em>choose.</em></h2>
      <p>“A little more onion.” Before you finish the sentence, the person across the counter has reached for the right pan. You can both see the sandwich taking shape.</p>
      <p>At this Subway in Scarborough, Terranode built the service counter and finished the dining area. The challenge runs the length of the shop. How do you keep a narrow room moving when everyone stops to choose?</p>
    </div>
    <div class="sq-pair">
     ${photo('glass','The curve at the order end')}
     ${photo('pans','A view from the board')}
    </div>
  </section>
  <section class="sq-study" id="assembly" aria-label="Counter construction study">
   <div class="sq-tools">
     <div class="sq-tag">${cue('II','Construction study')}</div>
     <h2>Under the <em>curve.</em></h2>
     <p>Pull the glass away from the counter. The pans face the guest, the board faces the maker, and the two share a single worktop.</p>
     <figure class="sq-drawing">${sectionDetail()}<figcaption>Fig. 01 &nbsp; / &nbsp; Counter section <span>Illustrative</span></figcaption></figure>
   </div>
   <div class="sq-workbench">
     <div class="sq-angles" data-js>${['Guest','Staff','Overhead'].map((k,i)=>`<button type="button" data-pose="${i}" aria-pressed="${!i}">${k}</button>`).join('')}</div>
     <div class="sq-object">
        ${fallback('front','The glass, metal pans, worktop, open shelving and timber panels separated into their own layers.')}
        <div class="sq-full" data-canvas="study" role="img" aria-label="3D counter. Drag to turn or use the arrow keys." tabindex="0"></div>
        ${[['rails','Green trim'],['glass','Curved glass'],['pans','Ingredient pans'],['steel','Work surface']].map(([k,name])=>`<a data-open="${k}" class="sq-pin" aria-label="View photograph of ${name.toLowerCase()}" href="${full(k)}" hidden><span>${name} ${glyph('open')}</span></a>`).join('')}
     </div>
     <div class="sq-orbit" data-js>
       <span>${glyph('orbit')}Drag to rotate <span> · Select a point for a photograph</span></span>
       <div>${mini('minus','Zoom out','minus')}${mini('plus','Zoom in','plus')}${mini('spin','Reset model','reset')}</div>
     </div>
     <div class="sq-explode" data-js><span>Assembled</span><input aria-label="Separate counter layers" type="range" min="0" max="100" value="100"><span>Exploded</span></div>
   </div>
   <div class="sq-credit">3D illustration based on the finished restaurant photographs. Proportions are approximate.</div>
  </section>
  <section class="sq-page sq-route" id="handoff">
   <div class="sq-route-title">
    <div class="sq-tag">${cue('III','The handoff')}</div>
    <h2>Where the glass <em>ends.</em></h2>
   </div>
   <div class="sq-spread">
    <div class="sq-plan-wrap">
     <div class="sq-key"><span>Guest</span><span>Staff</span></div>
     <figure>${floorPlan()}<figcaption>Fig. 02 &nbsp; / &nbsp; Circulation <span>Diagrammatic</span></figcaption></figure>
     <div class="sq-stops" data-js>${stops.map(([,name],i)=>`<button type="button" aria-pressed="${i===2}" data-stop="${i}">${name}</button>`).join('')}</div>
     <div class="sq-note" aria-live="polite"><span>03</span><p>${stops[2][2]}</p></div>
     <div class="sq-forward" data-js><button type="button" data-walk>Follow the route ${glyph('next')}</button><div>${mini('back','Previous stop','prev')}${mini('next','Next stop','next')}</div></div>
    </div>
    <div class="sq-stop-photos">${stops.map(([key,name,copy],i)=>open(key,i===2?'is-stop':'',undefined,`<span class="sr">${copy}</span>`)).join('')}</div>
   </div>
  </section>
  <section class="sq-table" id="dining" aria-label="The long dining room">
   <div class="sq-sticky sq-desk">
     ${fallback('aisle','A cutaway of the dining room with paired chairs along the left wall.')}
     <div class="sq-full" data-canvas="dining"></div>
     <div class="sq-dine-head"><div class="sq-tag">${cue('IV','The dining room')}</div><h2>A table <em>for two.</em></h2></div>
     <p class="sq-dine-text">Past the drinks station, pairs of chairs settle along one wall. The other wall stays bare. That strip of open floor is the way to every table.</p>
     <div class="sq-tables sq-full">${img('seats',subwayHeroSizes)}</div>
     <div class="sq-after"><div class="sq-tag">${cue('IV','The finished room')}</div><h2>A seat along <em>the wall.</em></h2><a href="${full('seats')}" data-open="seats">View photograph ${glyph('open')}</a></div>
   </div>
  </section>
  <section class="sq-return sq-page">
   ${open('reverse')}
   <div><div class="sq-tag"><span>Looking back</span></div><h2>Now turn <em>around.</em></h2>
    <p>From the last table you can see all the way back to daylight. The prints, the tables and the edge of the aisle lead your eye back to where you placed your order.</p>
    <a href="#subway-film">Back to the counter ${glyph('spin')}</a>
   </div>
  </section>
  <section class="sq-gallery sq-page" id="gallery" aria-labelledby="gallery-title">
   <div class="sq-tag"><span>Subway</span><b></b><span>Scarborough, Ontario</span></div>
   <div class="sq-gt"><h2 id="gallery-title">The <em>photographs.</em></h2>
     <div class="sq-filters" data-js>${filters.map((name,i)=>`<button type="button" data-set="${name}" aria-pressed="${i===0}">${name}</button>`).join('')}</div>
   </div>
   <div class="sq-grid">${photos.map((p,i)=>`<figure id="photo-${p.id}" data-key="${p.key}" data-group="${p.chapter}">
   <a data-large data-stage="${p.chapter}" href="${full(p.key)}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes:'(max-width:760px) 47vw, 30vw',draggable:false})}<i>${glyph('open')}</i></a>
   <figcaption><span>${count(i+1)} &nbsp; ${escape(p.caption)}</span><span class="sr" data-caption>Scarborough, Ontario</span><span data-medium class="sr">${escape(p.caption)}</span></figcaption></figure>`).join('')}
   </div>
   <div class="sq-bottom" data-js><span role="status"></span><button type="button" data-all>All ${photos.length} photographs ${glyph('plus')}</button></div>
  </section>
 </article>`;
}
