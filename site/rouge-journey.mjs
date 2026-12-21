// Photographs remain in document order for the shared gallery and for print.
// The film reuses those sources at the screen's actual pixel density.
export const scenes = [
  ['Royal Rouge Node','One turn at the front door','foyer',3],
  ['May to July 2019','From bare treads to a continuous rail','fan rail',4],
  ['April to May 2019','The last days of the peninsula','before studs',4],
  ['June to July 2019','An island finds its place','services bases fit',4],
  ['July 2019','First light behind the hood','test axis',4],
  ['The threshold','Into the kitchen','arrival',5],
  ['The window wall','Four seats in daylight','windows seats',3],
  ['The island','Light held in stone','vein',3],
  ['Cooking','From the cooktop to the sink','range',5],
  ['Cabinetry','One curve in two proportions','stone coffee',3],
  ['The breakfast table','Looking back at the island','return island',3],
  ['The family room','From the new openings to the hearth','recess hearth',4],
  ['The main floor','Between the kitchen and the sofa','complete across',3],
  ['May to June 2023','A doorway takes shape downstairs','partition board trim',4],
  ['The lower level','Warm timber and a quiet seat','sauna lounge',3],
  ['Back upstairs','The last step to the garden','threshold garden',3],
  ['The rear elevation','From the open deck to the sunroom','deck day',4],
  ['Royal Rouge Node','The house at dusk','dusk',4]
];

const plate=(paths,title)=>`<svg role="img" aria-label="${title}" viewBox="0 0 320 226" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">${paths}</svg>`;
const square=`<span class="rn-square" aria-hidden="true"></span>`;

export function entry(name,view,video,glyph) {
  return `<header class="rn-hero">
    ${view('foyer','The mirrored entrance and the curved stair',100,1,true)}
    <div class="rn-heading">
      <a href="projects" class="return">${glyph(-1)} All projects</a>
      <div class="rn-name"><p>${square} Residential &nbsp; / &nbsp; Toronto, ON</p>
        <h1 id="project-title">${name}</h1>
        <div class="rr-actions">${video('Play film')}<a href="#stair" class="rn-enter">Explore the stair in 3D</a></div>
      </div>
    </div>
    <div class="rn-trace" aria-hidden="true"><svg viewBox="0 0 850 478" preserveAspectRatio="xMidYMid slice">
      <g stroke="#ffd49c" stroke-width="1.6" fill="none" stroke-linecap="round">
        <path pathLength="1" d="M343 352 L454 410 Q485 416 494 401 Q497 391 481 384 M469 401 L469 241 Q488 215 495 196"/>
        <path pathLength="1" d="M358 352 L358 247 L370 247 C407 191 397 149 364 115"/>
        <path pathLength="1" d="M366 352 L463 390 M370 326 L466 348 M375 305 L476 318 M379 285 L484 289 M386 266 L466 266 M388 249 L456 249 M390 233 L452 233 M389 221 L437 221 M387 210 L417 210"/>
      </g>
    </svg></div>
  </header>`
}

export function contents(){
  const stops=[['stair','Stair'],['chapter-1','Kitchen'],['chapter-2','Stone'],['chapter-3','Cutaway'],['chapter-4','Glass'],['rooms','Living'],['garden','Garden']];
  return `<nav class="chapters" aria-label="Project chapters">${stops.map(([id,label],i)=>`<a href="#${id}"${!i?' aria-current="location"':''}><span>0${i+1}</span>${label}</a>`).join('')}<a href="#scope-title">Scope</a></nav>`
}

// One fan, seen from above. The radii are relative, not site dimensions.
function fan(){
  const arc=(r,a)=>[158+Math.cos(a)*r,166+Math.sin(a)*r].map(v=>v.toFixed(1)).join(' ');
  const count=13,turn=Math.PI/count;
  const ticks=Array.from({length:count+1},(_,i)=>`<path d="M${arc(47,-i*turn)} L${arc(131,-i*turn)}"/>`).join('');
  const dots=Array.from({length:count*2},(_,i)=>`<circle cx="0" cy="0" r="1.65" transform="translate(${arc(54,-(i+.5)*turn/2)})" fill="currentColor"/>`).join('');
  return plate(`<g opacity=".52" stroke-dasharray="4 4" stroke-width=".85"><path d="M5 166H315M158 10V190M22 190V151M294 151V190"/></g>
    <g class="rn-pen">${ticks}<path d="M27 166a131 131 0 0 1 262 0h-84a47 47 0 0 0-94 0H27Z"/></g>
    ${dots}<g class="rn-brass" stroke-width="2"><path pathLength="1" d="M98 166a60 60 0 0 1 120 0"/><path d="M208 166h82a10 10 0 1 1 0 20h-82a10 10 0 1 1 0-20Z"/></g>
    <path d="M158 170v-8m-4 4h8M203 198l5 5m82-5 5 5m-92-2h92" stroke-width=".8"/>
    <g fill="currentColor" stroke="none" font-family="inherit" font-size="10" letter-spacing="1"><text x="25" y="185">UP</text><text x="210" y="217">FIRST STEP</text></g>`,'Plan study of the stair. Each tread widens towards the outside of the turn. Paired dots mark balusters along the inside edge.')
}

export function staircase(view,spread,glyph){
  return `<section class="chapter rn-stair" id="stair" tabindex="-1" aria-label="Staircase">
    ${spread('01 &nbsp; / &nbsp; The entrance','Follow the <em>curve.</em>','From the front door, the stair looks like a single sweep of dark wood. Look down from the landing and you can see how the turn is made, one wedge at a time.')}
    <div class="rn-desk">
     <div class="rn-notes">
      <p class="rn-legend">${square} Stair assembly &nbsp; / &nbsp; 3D</p>
      <h3>Inside the turn</h3>
      <p class="rn-description" aria-live="polite">The rounded first step reaches past the posts. Above it, the treads taper towards the centre of the stair.</p>
      <div class="rn-poses" role="group" aria-label="Stair views" hidden>
       ${['Assembled','Plan','Layers'].map((text,i)=>`<button type="button" data-stair-view="${i}" aria-pressed="${!i}">${text}</button>`).join('')}
      </div>
      <div class="rn-slider" hidden><label for="rn-split">Separate layers <output for="rn-split">0%</output></label><input type="range" id="rn-split" min="0" max="100" value="0"></div>
      <p class="rn-fine">A study from site photographs. Proportions are approximate.</p>
     </div>
     <div class="rn-orbit">
      <div class="rn-stage">
        <picture><source data-rr-preview media="(scripting: enabled)" srcset="assets/stories/rr-stair-180.webp"><img alt="The curved staircase with dark timber treads, pale risers and fine iron balusters." width="1440" height="1120" loading="lazy" decoding="async" src="assets/stories/rr-stair.webp"></picture>
        <canvas hidden tabindex="0" aria-label="Staircase in 3D. Arrow keys turn and tilt, plus and minus zoom, Home resets."></canvas>
      </div>
      <button class="rn-match" type="button" aria-pressed="false" hidden>Site photo</button>
      <div class="rn-dock">
        <button type="button" hidden data-stair-start>Explore in 3D</button>
        <span class="rn-status" role="status"></span>
        <div class="rn-controls" role="group" aria-label="Rotate and zoom staircase" hidden>
          ${['Turn left','Turn right','Zoom out','Zoom in','Reset'].map((text,i)=>`<button type="button" aria-label="${text}" data-stair-op="${i}">${i<2?glyph(i?1:-1):i===4?'Reset':`<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 12H20${i===3?'M12 4V20':''}"/></svg>`}</button>`).join('')}
        </div>
      </div>
     </div>
    </div>
    <div class="rn-set">
      ${view('fan','May 2019 &nbsp; / &nbsp; Looking down from the landing',30)}
      <div class="rn-plan"><p class="rr-tag">Plan detail</p>${fan()}<p>Each pair of holes marks where the ironwork will meet the tread. Along the inside edge, those pairs draw a tighter arc.</p></div>
      ${view('rail','July 2019 &nbsp; / &nbsp; Fitting the handrail',30)}
    </div>
   </section>`
}

// The cameras move between site visits. Use a dissolve with dated stops so
// the architectural details stay credible even without matching viewpoints.
function sequence(view,label,items,wide=false){
  return `<div class="rn-series${wide?' rn-wide':''}" role="group" aria-label="${label}">
    <div class="rn-scenes">${items.map(([key,,caption])=>view(key,caption,wide?90:59)).join('')}</div>
    <div class="rn-strip" hidden>${items.map(([key,title],i)=>`<button type="button" data-rn-step="${key}" aria-pressed="${!i}" aria-controls="photo-rr-${key}"><span>0${i+1}</span> ${title}</button>`).join('')}</div>
  </div>`
}

export function kitchenBuild(view){
  return `<div class="rr-entrance rn-history">
    <div class="rr-lede">
     <p class="rr-tag">02 &nbsp; / &nbsp; The kitchen</p><h2>Making room <em>to gather.</em></h2>
     <p>The old peninsula closed off one end of the kitchen. Follow the window on the left as the cabinets go in. Where the floor opens for a pipe in June, four people can now pull up a seat.</p>
    </div>
    ${sequence(view,'Kitchen construction sequence',[
     ['before','Before','April 2019 &nbsp; / &nbsp; The original peninsula, with a single way in.'],
     ['studs','Open wall','May 2019 &nbsp; / &nbsp; The wall beside the breakfast room, stripped back to its studs.'],
     ['services','Rough-in','June 2019 &nbsp; / &nbsp; Services emerge from the floor in front of the windows.'],
     ['bases','Cabinets','4 July 2019 &nbsp; / &nbsp; The island base stands free of the perimeter cabinets.'],
     ['fit','Fitting','10 July 2019 &nbsp; / &nbsp; Glass doors in place, with the island top still open.'],
     ['complete','Finished','The finished room &nbsp; / &nbsp; A clear route around both ends of the island.']
    ])}
  </div>`
}

export function rooms(view,spread){
  return `<section class="chapter" id="rooms" tabindex="-1" aria-label="Living spaces">
   ${spread('06 &nbsp; / &nbsp; The family room','A quieter <em>wall.</em>','Before the last tile clips came out, the wall already held two empty rectangles. The upper one now frames the screen. The long, low opening carries a line of fire.')}
   ${sequence(view,'The family room',[
    ['recess','Openings','June 2019 &nbsp; / &nbsp; Two recesses face the newly tiled floor.'],
    ['hearth','Fireplace','The screen and fireplace sit flush with the finished wall.'],
    ['across','Reverse view','From the sofa, the kitchen and the garden come into view together.']
   ],true)}
   <div class="rr-entrance rn-down">
     <div class="rr-lede"><p class="rr-tag">Lower level &nbsp; / &nbsp; 2023–25</p><h2>Another <em>doorway.</em></h2><p>Downstairs, a row of studs became a partition. Watch the edges of the opening as the board goes up and the white casing closes the gap. Later photographs take us into the lounge and the timber-lined sauna.</p></div>
     ${sequence(view,'Lower level photographs',[
     ['partition','Studs','30 May 2023 &nbsp; / &nbsp; Framing beside the high window.'],
     ['board','Board','30 May 2023 &nbsp; / &nbsp; Joints filled around the new opening.'],
     ['trim','Trim','3 June 2023 &nbsp; / &nbsp; Casing and baseboards trace the finished wall.'],
     ['sauna','Sauna','March 2025 &nbsp; / &nbsp; Timber wraps from the benches to the ceiling.'],
     ['lounge','Lounge','March 2025 &nbsp; / &nbsp; Two rows of seats face inwards.']
     ])}
   </div>
  </section>
  <section class="chapter" id="garden" tabindex="-1" aria-label="From the breakfast table to the garden">
   ${spread('07 &nbsp; / &nbsp; The garden','The last of <em>the light.</em>','Back at the breakfast table, the ceiling gives way to glass. In daylight, the roof casts stripes across the floor. After sunset, the pool catches the light from the house.')}
   <div class="rr-row rn-glazed">${view('threshold','From the breakfast table',45)}${view('garden','Under the glass roof',45)}</div>
   ${sequence(view,'The house from the garden',[
    ['deck','On site','July 2019 &nbsp; / &nbsp; Looking up at the open edge of the deck.'],
    ['day','Daylight','In daylight, glass panels follow the edge of the raised terrace.'],
    ['dusk','Dusk','The house from across the pool at dusk.']
   ],true)}
  </section>`
}
