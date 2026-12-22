// Single ordered collection for the story, contact sheet and keyboard viewer.
// Archive and Home retain the two selections in the Terranode catalogue.
export const bostonHeroSizes = 'max(100vw, 116svh)';
const sizes = {
  wide:[360,720,1200,1680,2400], std:[360,720,1200,1920],
  old:[540,860,1280,1920], portrait:[390,750,1200,1500], art:[380,860,1280,1726]
};
const sections=['Dining room','Refit','Kitchen','Outside','Renderings'];
// Key, group, caption, date, accessible description, size set and focal points.
const book=[
 ['dining',0,'The dining room','18 Jun 2020','A line of rust and ochre booths under a red light strip, with a long timber table in the foreground.','wide',[57,37],[69,40]],
 ['crowd',0,'Game night','16 Apr 2019','A crowd gathers around tables under the basketball screens in the sports bar.','wide',[42,49],[37,50]],
 ['bar',0,'Across the bar','16 Apr 2019','Pendant lights and pennants hang over the tables, with the screens above the bar.','wide'],
 ['linked',0,'The long table','18 Jun 2020'],
 ['angle',0,'Along the wall','18 Jun 2020','A diagonal view along the timber partitions and three colours of upholstery.','wide'],
 ['window',0,'Window seats','18 Jun 2020','Tall tables by the windows look out towards the red umbrellas.','old'],
 ['tall',0,'The high tables','18 Jun 2020','Black foot rails and dark chairs at the window counter.'],
 ['isle',0,'On the way through','18 Jun 2020','Timber tables line the open part of the room near the windows.','portrait'],
 ['lift',1,'The corner seat','4 Nov 2019','Stacks of plates in front of three upturned booth cushions, including a curved corner.','wide'],
 ['apart',1,'Tables turned on edge','4 Nov 2019'],
 ['boothwork',1,'Pedestals exposed','4 Nov 2019','Pedestal tables turned on their sides beside the patterned banquette.'],
 ['centre',1,'Before midnight','21 Nov 2019','A square table between the two runs of booths with tabletops propped on edge in the background.','wide',[54,51],[65,44]],
 ['stack',1,'After midnight','22 Nov 2019','Boxes and pans fill a dining table between the two rows of booths.'],
 ['patch',1,'Wall preparation','5 Dec 2019','Pale repair patches above timber wainscoting beneath a screen.'],
 ['mask',1,'Masking the mirror','6 Dec 2019','Blue tape frames the washroom mirror above a vanity with paint cans.'],
 ['pedestal',1,'The underside of a table','6 Dec 2019','An inverted table reveals its central pedestal in front of rows of stacked chairs.','portrait'],
 ['raised',1,'The shared back','13 Dec 2019','Red and ochre backs meet at a dark seam while both grey seat cushions rest at an angle.'],
 ['partitions',1,'Washroom partitions','16 Dec 2019','Grey cubicle doors and panels with green tape at the fittings.','old'],
 ['floor',2,'Kitchen floor','21 Jun 2019','A strip of exposed floor and lifted red tiles along a kitchen aisle.','portrait'],
 ['line',2,'The kitchen line','1 Oct 2019','A view down the stainless preparation counter towards the cooking equipment.'],
 ['stainless',2,'Stainless steel','1 Oct 2019','The raised cover and rails above the stainless steel counter.'],
 ['pass',2,'At the pass','3 Dec 2019','A view over the wells, lids and drawers of a serving station.'],
 ['tile',2,'Along the tiled aisle','5 Dec 2019','Red floor tiles run between the two lines of kitchen equipment.','portrait'],
 ['night',3,'The sign at night','1 Oct 2019','The illuminated Boston Pizza lettering against the dark façade.','old',[50,42]],
 ['red',3,'In the shade','18 Jun 2020','Red parasols shade silver chairs behind the glass screen.','wide',[50,36],[59,30]],
 ['door',3,'Welcome back','19 Jun 2020'],
 ['above',3,'The open terrace','10 Jul 2020','Looking down past red umbrellas onto tables within a timber rail.'],
 ['rafter',3,'Overhead','22 Oct 2020','A line of small lamps suspended below the dark timber rafters.','portrait'],
 ['corner',3,'The glazed corner','27 Mar 2021','The return of the glass patio around the restaurant corner, seen from the street.'],
 ['pavement',3,'Window reflections','10 Jun 2021','Silver tables on a strip of green in the shadow of the building.'],
 ['tables',3,'Outdoor tables','10 Jun 2021','A walkway between the window seats and the freestanding umbrellas.','old'],
 ['sky',3,'Across the street','11 Jun 2021','Clouds above the entrance with outdoor dining on either side.','wide'],
 ['street',3,'The frontage','11 Jun 2021'],
 ['glass',3,'The gate','11 Jun 2021','An open glass gate between black metal posts on stone bases.','old'],
 ['empty',4,'Before service','Project rendering'],
 ['forecast',4,'The dinner rush','Project rendering','Project rendering. Guests dine at the booths under the strip of red light and the sports screens.','art',[50,44],[54,50]]
];
export function bostonEdition(project){
  const locations = {linked:'room-ac5fb1d278ab',apart:'room-4ccbf5bb92b7',raised:'web-bd9092e4046e1e1372952e19',street:'web-d877860036dea43ca91bfdd4',empty:'room-082f7b9126ab'};
  const photos=book.map(([key,group,chapter,date,alt,kind='std',desktop=[50,50],mobile=desktop])=>{
    const [w,h]=kind==='art'?[1726,911]:kind==='portrait'?[3024,4032]:[4032,3024];
    const original=key==='door'?project.archivePhoto:locations[key]?project.photos.find(p=>p.id===locations[key]):{
      id:'bp-'+key,originalWidth:w,originalHeight:h,state:'cleared',desktop,mobile,
      variants:sizes[kind].map(width=>({file:`assets/stories/bp-${key}-${width}.webp`,width,height:Math.round(h*width/w)}))
    };
    if(!original||original.state!=='cleared')return null;
    return {...original,key,group,chapter,date,alt:alt||original.alt};
  });
  if(photos.includes(null))return project;
  return {...project,photos,serviceEntry:project,storyLayout:'boston',storyType:'Restaurant refit',
    headline:'Boston Pizza',emphasis:'Markham.',
    narrative:'Terranode refitted the dining booths and washroom partitions at Boston Pizza in Markham. The photographs also take in the sports bar, kitchen and patios.'};
}

const paths={
  grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z", split:"M12 3v18M7 8l-4 4 4 4m10-8 4 4-4 4",
  next:'M3 12h18m-7-7 7 7-7 7', prev:'M21 12H3m7 7-7-7 7-7', down:'M12 3v18m7-7-7 7-7-7',
  expand:'M4 9V4h5M15 4h5v5m0 6v5h-5M9 20H4v-5',
  cube:'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9.1 5',
  play:'M6 4v16l13-8Z', reset:'M4 4v6h6M4.1 10a8.2 8.2 0 1 1 1.7 7.3',
  drag:'M8 6C2 7 1 10 2.5 13S12 18 19 15m-2.5-3 3.5 3-3 4M15 6c5 1 7 2.7 7 5M12 3v9',
  plus:'M5 12h14m-7-7v14',minus:'M5 12h14',close:'M5 5l14 14M19 5 5 19',
  eye:'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'
};
const ico=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;

function booth() {
  const modes=[['row','Dining row'],['lifted','Seats up'],['parts','Exploded'],['end','Side view']];
  const tools=[['minus','Zoom out'],['plus','Zoom in'],['reset','Reset view'],['expand','Full screen']];
  return `<section class="chapter bp-study" id="booth" tabindex="-1" aria-labelledby="bp-study-title">
    <div class="bp-model" data-mode="row">
      <div class="bp-model-top">
        <div><p class="bp-tag">02 &nbsp; / &nbsp; Assembly study</p><h2 id="bp-study-title">Inside <em>the booth.</em></h2></div>
        <div role="group" aria-label="Choose model view" class="bp-modes" data-interactive>
        ${modes.map(([id,title],i)=>`<button data-camera="${id}" aria-pressed="${i===0}">${title}</button>`).join('')}
        </div>
      </div>
      <div class="bp-scene">
        <img class="bp-poster" loading="lazy" src="assets/stories/bp-row.webp" width="1500" height="900" alt="Architectural cutaway of two tables flanking a double booth under two pendant lights.">
        <canvas hidden tabindex="0" aria-label="Three-dimensional booth study. Drag or use arrow keys to turn. Plus and minus zoom. Home resets the view."></canvas>
        <svg class="bp-leaders" aria-hidden="true">${'<g><path/><circle r="3.6"/><text/></g>'.repeat(4)}</svg>
        <div class="bp-tools" data-live-only>${tools.map(([id,label])=>`<button type="button" data-act="${id}" title="${label}" aria-label="${label}">${ico(id)}</button>`).join('')}</div>
        <span class="bp-rotate" data-live-only>${ico('drag')} Drag to rotate</span>
      </div>
      <div class="bp-panel">
        <div class="bp-detail" aria-live="polite"><b data-part>Dining row</b><p data-description>Two tables share a divider. The seat cushions lift independently on either side.</p></div>
        <div class="bp-fit" data-live-only>
          <button class="bp-play" data-play>${ico('play')}<span>Play refit</span></button>
          <label><input type="range" min="0" max="100" value="100" aria-label="Booth assembly" aria-valuetext="Fitted"><span>Apart</span><span>Fitted</span></label>
        </div>
        <button class="bp-source" data-source data-interactive>${ico('eye')} See site photo</button>
      </div>
    </div>
    <p class="bp-credit">Conceptual model based on site photographs. Proportions and assembly sequence are illustrative.</p>
  </section>`;
}


const pad=n=>String(n).padStart(2,'0');
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function cutaway(){
  return `<svg class="bp-section" viewBox="0 0 450 185" role="img" aria-label="Booth section. Two cushions tilt away from a fixed centre divider. The timber frame below has a narrower plinth.">
  <defs><pattern id="h-bp" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4 4 0" stroke="currentColor" stroke-width=".6"/></pattern></defs>
  <g fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round">
  <path d="M4 167h442M225 0v181" stroke-dasharray="5 4" opacity=".45"/>
  <path d="M220 16h10v150h-10z" fill="url(#h-bp)"/>
  ${[false,true].map(flip=>`<g transform="${flip?'translate(450 0) scale(-1 1)':''}">
  <g data-layer="0"><path d="M216 39l-9 63h-22q-4-1-3-7l10-58Z"/><path d="M195 37q-10-6-4-16t23-4q9 8 1 20Z"/></g>
  <g data-layer="1"><path d="M71 114q-4-4-1-10l80-50q7-4 11 3l6 11q2 4-3 8l-79 50q-6 4-10-3Z"/><path d="m74 119 92-57" stroke-dasharray="2 3"/></g>
  <g data-layer="2"><path d="M75 128h145v25H75zM91 153h129v13H91z"/><path fill="url(#h-bp)" d="M87 128h5v25h-5zm60 0h5v25h-5zm53 0h5v25h-5z"/></g>
  <path opacity=".6" stroke-dasharray="3 3" d="M84 103h98v24H84q-10-1-10-12t10-12Zm56-28q17 3 22 27m-5-5 5 5 3-7"/>
  </g>`).join('')}
  <g stroke-width="1"><path d="M205 26h-60l-16-12H40M342 93h58l16-15h21M326 141h80l12 12h19"/></g>
  </g><g fill="currentColor" font-family="Text,sans-serif" font-size="14" font-weight="700"><text x="14" y="19">01</text><text x="421" y="72">02</text><text x="421" y="147">03</text></g></svg>`;
}
function plan(){
  const place=(x,y)=>`<rect x="${x}" y="${y}" width="14" height="14" rx="2"/><path d="M${x-1} ${y+3}v8q8 5 16 0V3" opacity="0"/>`;
  return `<svg class="bp-plan" viewBox="0 0 520 272" role="img" aria-label="Seating plan. A row of wall booths runs parallel to a long grouping of tables. Window seating sits across the end of the room.">
   <defs><marker id="bp-tip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 8 4 0 8z" fill="currentColor"/></marker></defs>
   <g stroke="currentColor" stroke-width="1.25" fill="none">
    <path d="M17 254V18h485v7H25v229Z" fill="url(#h-bp)"/><path d="M495 18v236m6-236v236m-6-175h6m-6 61h6m-6 61h6M25 248h470"/>
    <g data-slice="1">${repeat(4,i=>`<g transform="translate(${29+95*i} 29)"><rect width="92" height="67"/><rect x="3" y="2" width="22" height="63" rx="2"/><rect x="67" y="2" width="22" height="63" rx="2"/><path d="M10 2v63M82 2v63"/><rect x="29" y="7" width="34" height="53" rx="1"/></g>`)}</g>
    <g data-slice="2">${repeat(4,i=>`<rect x="${67+i*75}" y="172" width="75" height="39"/>`)}${repeat(8,i=>place(79+37*i,154)+place(79+37*i,215))}</g>
    <g data-slice="3">${repeat(3,i=>`<g transform="translate(437 ${48+i*68})"><rect width="51" height="30"/>${place(6,-18)+place(31,-18)+place(6,34)+place(31,34)}</g>`)}</g>
    <path class="bp-route-line" d="M46 124H409V47" stroke-width="2.7" marker-end="url(#bp-tip)" stroke-dasharray="6 5"/>
    <circle cx="46" cy="124" r="4" fill="currentColor"/>
   </g>
  </svg>`;
}

export function bostonStory(project,photos,{image,escape}){
  const byKey=Object.fromEntries(photos.map(p=>[p.key,p]));
  const large=k=>byKey[k].variants.at(-1).file;
  const thumb=(k,w=360)=>byKey[k].variants.find(v=>v.width>=w).file;
  const img=(k,sizes='(max-width: 760px) 100vw, 48vw',priority=false)=>image(byKey[k],{sizes,priority,draggable:false}).replace('data-shot=','data-view-image=');
  const full=`<span class="bp-full">${ico('expand')}</span>`;
  const open=(k,label,body)=>`<a href="${large(k)}" data-open="${k}" aria-label="${escape(label)}">${body}</a>`;
  const photo=(k,sizes,title)=>`<figure class="bp-shot" data-plate="${k}">${open(k,'Enlarge '+byKey[k].chapter,img(k,sizes)+full)}<figcaption><span>${title||byKey[k].chapter}</span><span>${byKey[k].date}</span></figcaption></figure>`;
  const slides=['dining','crowd','centre','forecast','red','street'];
  const stages=[['refit','Night shift'],['booth','Booth'],['aisle','Room'],['patio','Patio'],['photographs','Gallery']];
  const seats=[
    ['Backs','One diner sees a red back and the next sees ochre. A single dark seam marks where the two backs meet.','50','32'],
    ['Seat','The cushion on the right tips up towards the backrest. Look under its front edge to see the short timber support.','63','45'],
    ['Base','The upholstered rail runs past the open seat. Inside it, timber crosspieces support the cushion.','38','59']
  ];
  const stations=[
    ['Overview','dining','The wall booths and the long table frame a clear path to the windows.'],
    ['Booths','angle','A timber cap runs along the dividers. Each opening faces the same service aisle.'],
    ['Long table','linked','Square tops meet end to end. The backs of the loose chairs form the second edge of the aisle.'],
    ['Window','window','Daylight reaches the high tables first. Beyond the glass, the red umbrellas mark the patio.']
  ];
  return `<article class="bp" id="gallery-title" aria-labelledby="project-title">
  <section class="bp-hero" aria-label="Project views" aria-roledescription="carousel">
    <div class="bp-slides">${slides.map((k,i)=>`<figure class="bp-slide" data-label="${byKey[k].chapter}${byKey[k].group===4?' · Rendering':''}" ${i?'hidden':''}>${open(k,'Enlarge '+byKey[k].chapter,img(k,bostonHeroSizes,!i))}</figure>`).join('')}</div>
    <div class="bp-topline"><a class="bp-return return" href="projects">${ico('prev')} All projects</a><a class="bp-collection" href="#photographs">${ico('grid')} View all ${photos.length} images</a></div>
    <div class="bp-cover">
      <div class="bp-heading"><p class="bp-tag"><i></i> ${escape(project.location)} <span></span> Restaurant refit</p>
      <h1 id="project-title">${escape(project.title)}</h1></div>
      <div class="bp-paging" data-interactive>
        <div class="bp-read"><b data-index>01</b><span class="bp-meter"></span>06</div><p class="bp-slate" aria-live="polite">The dining room</p>
      </div>
    </div>
    <div class="bp-foot">
      <div class="bp-actions">
        <a href="assets/stories/bp-shift.mp4" data-watch><span>${ico('play')}</span>Play film <small>00:26</small></a>
        <a href="#aisle"><span>${ico('cube')}</span>Explore in 3D</a>
        <a href="#refit"><span>${ico('down')}</span>The story</a>
      </div>
      <div class="bp-arrows" data-interactive>
       <button aria-label="Previous project view" data-change="-1">${ico('prev')}</button>
       <div class="bp-thumbs">${slides.map((k,i)=>`<button data-pick="${i}" aria-label="View ${byKey[k].chapter}${k==='forecast'?' rendering':''}" aria-pressed="${i===0}"><img width="95" height="65" src="${thumb(k,280)}" fetchpriority="low" alt=""></button>`).join('')}</div>
       <button aria-label="Next project view" data-change="1">${ico('next')}</button>
      </div>
    </div>
  </section>
  <dialog class="bp-movie" aria-label="The night shift. Project film"><div><header><span>Boston Pizza &nbsp; / &nbsp; The night shift</span><button aria-label="Close film">${ico('close')}</button></header>
   <video controls muted playsinline preload="none" poster="${thumb('night',1200)}" aria-label="Silent film of the booth refit and the restaurant" aria-describedby="bp-film-description" src="assets/stories/bp-shift.mp4"></video>
   <p id="bp-film-description">The night sign, the seats lifted from their frames, the dining room in daylight, rain on the patio and the screens above the bar.</p></div></dialog>
  <nav class="bp-index" aria-label="Story chapters">${stages.map(([id,name],i)=>`<a href="#${id}"><span>0${i+1}</span>${name}</a>`).join('')}<i></i></nav>
  <section id="refit" class="bp-space bp-refit" tabindex="-1" aria-labelledby="bp-start">
    <div class="bp-intro"><div><p class="bp-tag">01 &nbsp; / &nbsp; The night shift</p><h2 id="bp-start">After the <em>last table.</em></h2></div>
      <p>On an April night, the crowd at the bar watched basketball. In November, the same screens lit an empty dining room. We turned the tables on their sides to reach the booth seats and backs.</p></div>
    <div class="bp-clock">${[['crowd','9:19','pm','Game night'],['apart','3:06','am','Tables aside']].map(([k,time,ap,title])=>`<figure>${open(k,'Enlarge '+title,img(k)+full)}<figcaption><b>${time}<em>${ap}</em></b><span>${title}<small>${byKey[k].date}</small></span></figcaption></figure>`).join('')}</div>
    <div class="bp-turn">
     <div class="bp-left"><p class="bp-tag">Two views down the aisle</p><h3>The same aisle, <em>in daylight.</em></h3>
      <p>Find the four framed prints by the windows in both photographs. Slide across to see how the booths on the right line up with the tables down the centre.</p>
      <div data-interactive><button data-at="100">Overnight</button><button data-at="52">Compare</button><button data-at="0">Daylight</button></div>
      <p class="bp-credit">Photographs from two positions in the same aisle.</p>
     </div>
     <div><div class="bp-split" style="--cut:52%">
       ${img('dining','(max-width:760px) 100vw, 62vw')}<div>${img('centre','(max-width:760px) 100vw, 62vw')}</div>
       <span aria-hidden="true">${ico('split')}</span><input type="range" value="52" min="0" max="100" aria-label="Reveal more of the overnight photograph">
     </div><div class="bp-dates">${open('centre','Enlarge overnight view','21 Nov 2019 · 11:46 pm ↗')}${open('dining','Enlarge daytime view','18 Jun 2020 · 4:30 pm ↗')}</div></div>
    </div>
    <div class="bp-trio">${photo('lift',undefined,'The corner cushion') }${photo('pedestal') }${photo('boothwork')}</div>
  </section>
  <section class="bp-inside bp-space" id="detail" tabindex="-1" aria-labelledby="bp-inside-title">
   <div class="bp-annotated">${photo('raised','(max-width:760px) 100vw, 56vw')}
     <div class="bp-pins" data-interactive>${seats.map(([label,copy,x,y],i)=>`<button data-pin="${i}" data-copy="${copy}" aria-label="Inspect ${label.toLowerCase()}" style="left:${x}%;top:${y}%" aria-pressed="${i===0}">0${i+1}</button>`).join('')}</div>
   </div>
   <div class="bp-notes" data-selected="0"><p class="bp-tag">Section &nbsp; / &nbsp; 13 December 2019</p><h2 id="bp-inside-title">Back <em>to back.</em></h2>
     ${cutaway()}
     <div data-interactive role="group" aria-label="Inspect a booth component">${seats.map(([label],i)=>`<button data-pin="${i}" aria-pressed="${i===0}">0${i+1} ${label}</button>`).join('')}</div>
     <p aria-live="polite" data-note>${seats[0][1]}</p><a class="text-link" href="#booth">See the parts in 3D &nbsp; ↓</a>
   </div>
  </section>
  ${booth()}

  <section class="bp-space bp-room" id="aisle" tabindex="-1" data-station="0" aria-labelledby="bp-aisle-title">
    <div class="bp-room-title"><div><p class="bp-tag">03 &nbsp; / &nbsp; Spatial study</p><h2 id="bp-aisle-title">A walk <em>down the aisle.</em></h2></div>
     <div role="group" aria-label="Choose a viewpoint" data-interactive>${stations.map(([title],i)=>`<button data-station-id="${i}" aria-pressed="${i===0}">${title}</button>`).join('')}</div>
    </div>
    <div class="bp-architecture">
      <div class="bp-stage">
        <div class="bp-switch" data-interactive><button data-style="model" aria-pressed="true">${ico('cube')}3D room</button><button data-style="plan" aria-pressed="false">${ico('layers')}Plan</button></div>
        <button class="bp-lighting" data-light aria-pressed="false" aria-label="Evening light" hidden><svg aria-hidden="true" viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="1.6" fill="none" d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg><span>Evening</span></button>
        <div class="bp-room-view">
          <img class="bp-maquette" alt="Axonometric study of the restaurant with four booths, a central run of tables and windows on the left." width="1344" height="888" loading="lazy" src="assets/stories/bp-view-0.webp">
          <canvas hidden tabindex="0" aria-label="Dining room model. Drag to look around or use the arrow keys. Use plus and minus to zoom, Home to reset."></canvas>
        </div>
        <div class="bp-diagram">${plan()}<p>${ico('next')} Service aisle</p></div>
        <div class="bp-stage-keys" hidden><span>${ico('drag')} Drag to look around</span>${[['minus','Zoom out'],['plus','Zoom in'],['reset','Reset camera']].map(([id,label])=>`<button data-lens="${id}" aria-label="${label}" title="${label}">${ico(id)}</button>`).join('')}</div>
      </div>
      <div class="bp-reference">
        ${stations.map(([title,k,copy],i)=>`<div data-pair="${i}" ${i?'hidden':''}>${photo(k,'(max-width:760px) 100vw, 33vw',title+' · Site photo')}<p>${copy}</p></div>`).join('')}
      </div>
    </div>
    <p class="bp-credit">Room model and plan based on the photographs. Layout, lighting and proportions are illustrative.</p>
  </section>
  <section class="bp-vision" aria-labelledby="bp-vision-title" id="dinner" tabindex="-1">
   <div class="bp-vision-frame">${['forecast','empty'].map((k,i)=>`<div data-vision="${i}" ${i?'hidden':''}>${open(k,'Enlarge project rendering',img(k,'100vw')+full)}</div>`).join('')}</div>
   <div class="bp-vision-title"><p class="bp-tag">Project renderings</p><h2 id="bp-vision-title">The dinner <em>rush.</em></h2></div>
   <div class="bp-views" data-interactive><button data-rush="0" aria-pressed="true">Game night</button><button data-rush="1" aria-pressed="false">Before service</button></div>
  </section>
  <section class="bp-space bp-finishes" aria-labelledby="bp-finish-title">
   <div><p class="bp-tag">Detail &nbsp; / &nbsp; December 2019</p><h2 id="bp-finish-title">Behind <em>the finish.</em></h2></div>
   <p>Behind the tables, pale spots mark the repairs above the timber trim. In the washroom, blue tape follows the mirror frame. Ten days later, the photographs show green tape still on the partition fittings.</p>
   <div class="bp-trio">${photo('patch')}${photo('mask')}${photo('partitions')}</div>
  </section>
  <section class="bp-patio" id="patio" tabindex="-1" aria-labelledby="bp-patio-title">
   <div class="bp-intro"><div><p class="bp-tag">04 &nbsp; / &nbsp; Outside</p><h2 id="bp-patio-title">Under <em>the rafters.</em></h2></div>
    <p>From the street, a line of black posts traces the corner of the restaurant. From a table inside the glass, the timber overhead frames a very different view of the weather.</p></div>
   <div class="bp-outside">${photo('corner')}${photo('glass')}${photo('red')}</div>
   <div class="bp-rain">
    <div><div class="bp-cinema">
      <video class="bp-film" controls playsinline muted preload="none" width="1440" height="810" poster="assets/stories/bp-still.webp" aria-label="Silent film of the covered patio during a rain shower" aria-describedby="bp-transcript">
        <source src="assets/stories/bp-rain.mp4" type="video/mp4">
        <a href="assets/stories/bp-rain.mp4">Open the silent patio film</a>
      </video>
      <button class="bp-screen" aria-label="Play patio film" data-interactive>${ico('play')}</button>
    </div>
    <div class="bp-film-line"><span>7 September 2021</span><span>Silent film &nbsp; / &nbsp; 00:11</span></div></div>
    <div><p class="bp-tag">On location</p><h3>September <em>rain.</em></h3><p id="bp-transcript">Rain sweeps across the street. The camera follows the glass up to a string of bulbs, then turns back to the folded umbrellas.</p><a href="assets/stories/bp-shift.mp4" data-watch class="text-link">Play the project film &nbsp; ↗</a></div>
   </div>
  </section>
  <section class="bp-space bp-archive" id="photographs" tabindex="-1" aria-labelledby="bp-book-title">
    <p class="bp-tag">05 &nbsp; / &nbsp; Project archive</p><div class="bp-album-head"><h2 id="bp-book-title">Field <em>photographs.</em></h2>
      <span>${photos.filter(p=>p.group!==4).length} photographs &nbsp; / &nbsp; 2 renderings</span></div>
    <div class="bp-filters" data-interactive role="group" aria-label="Choose image group">
      ${['All',...sections].map((title,i)=>`<button aria-pressed="${!i}" data-filter-group="${i-1}">${title}<sup>${i?photos.filter(p=>p.group===i-1).length:photos.length}</sup></button>`).join('')}
    </div>
    <div class="bp-grid">${photos.map((p,i)=>`<figure id="photo-${p.id}" data-gallery-key="${p.key}" data-set="${p.group}">
      <a data-large data-stage="${escape(p.chapter)}" href="${large(p.key)}" aria-label="${escape('Enlarge '+p.chapter+' · '+p.date)}">
        ${image(p,{sizes:'(max-width: 700px) 46vw, (max-width: 1024px) 31vw, 23vw',draggable:false})}${full}</a>
      <figcaption><b>${pad(i+1)}</b><span data-caption class="bp-cap">${escape(p.chapter)}</span><span data-medium ${p.group===4?'':'class="sr"'}>${p.date}</span></figcaption>
    </figure>`).join('')}</div>
    <div class="bp-more" data-interactive><span aria-live="polite" data-shown></span><button class="text-link" data-all>View all ${photos.length} images &nbsp; +</button></div>
  </section>
  <section class="bp-space bp-end" id="scope-title" tabindex="-1" aria-labelledby="bp-outcome">
    <div><p class="label">Project scope</p><h2 id="bp-outcome">${escape(project.headline)}<br><em>${escape(project.emphasis)}</em></h2>
     <p>${escape(project.narrative)}</p>
     <dl><div><dt>Location</dt><dd>${escape(project.location)}</dd></div><div><dt>Construction</dt><dd>${escape(project.role.replace('Construction by ',''))}</dd></div><div><dt>Scope</dt><dd>Booth refit and washroom partitions</dd></div></dl>
     <nav class="project-services" aria-label="Related services"><a href="restaurant-construction.html">Restaurant construction</a><a href="commercial-interiors.html">Commercial interiors</a></nav></div>
    ${photo('night')}
  </section>
  </article>`;
}
