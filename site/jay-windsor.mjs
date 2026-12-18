// The film uses the same ordered assets as the page. Dates are site visits,
// not a claim about the opening date of the restaurant.
const scenes=[
  ['Oct – Dec 2023','The first cuts in the slab','cut pipes studs',4],
  ['4 March 2024','Under the hood','hood duct',6],
  ['4 March 2024','Turning the corner','floor pattern',6],
  ['March 2024','The counter takes shape','joinery',3],
  ['April – May 2024','Hanging the first wave','first rig crew',4],
  ['6 May 2024','Two directions overhead','pan',8],
  ['6 May 2024','A walk through the room','walk',8],
  ['16 November 2024','Both sides of service','line counter',4],
  ['16 November 2024','A table by the window','window tables',4],
  ['16 November 2024','Jay Bhavani, Windsor','room',4]
];
const duration=scenes.reduce((n,s)=>n+s[3],0);
const svg=(shape,size=22)=>`<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">${shape}</svg>`;
const play=svg('<path fill="currentColor" stroke="none" d="M6 3.5 21 12 6 20.5Z"/>');
const pause=svg('<path stroke-width="4" d="M8 5v14m8-14v14"/>');
const close=svg('<path d="M5 5 19 19M19 5 5 19"/>');
const video=(text='Watch the build')=>`<button class="jb-watch" type="button" data-jb-watch hidden aria-haspopup="dialog">${play} ${text} <span>0:${duration}</span></button>`;
const spread=(when,title,desc)=>`<div class="jb-spread"><div><p class="jb-tag">${when}</p><h2>${title}</h2></div><p>${desc}</p></div>`;
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');

function detail(){
 return `<div class="jb-detail">
   <div class="jb-drawing">
     <p class="jb-tag">Suspended ceiling</p>
     <svg viewBox="0 0 520 300" role="img" aria-label="Illustrative elevation of a single curved baffle, suspended at two points below the deck. Separate spotlights sit beside the panel.">
       <g stroke="currentColor" fill="none" stroke-linecap="round">
        <path d="M15 46H505M15 62H505M32 35v245M488 35v245" opacity=".48" stroke-dasharray="3 6"/>
        <path d="M21 60H499M21 64H499M20 52${repeat(23,()=> 'h4l2 -6h9l2 6h4')}" stroke-width="1.6"/>
        <path d="M115 64v101M406 64v142M112 64v8h6v-8m285 0v8h6v-8" stroke-width="1.5"/>
        <path d="M61 64v47h-6v13h12v-13H57m1 13-37 103m43-103 36 103m355-163v47h-6v13h12v-13h-8m-1 13-35 103m41-103 35 103" opacity=".7"/>
        <path d="M41 194C133 194 143 151 237 170S372 219 479 177V211C372 253 332 223 237 204S133 228 41 228Z" fill="var(--clay)" fill-opacity=".21" stroke="var(--clay)" stroke-width="2.2"/>
        ${repeat(12,i=>`<path d="M41 ${194+2.8*i}C133 ${194+2.8*i} 143 ${151+2.8*i} 237 ${170+2.8*i}S372 ${219+2.8*i} 479 ${177+2.8*i}" stroke="var(--clay)" opacity=".45" stroke-width=".65"/>`)}
        <path d="M115 166v17m291 10v15M112 175h6v4h-6zm291 19h6v4h-6zM32 258H488m-451-6-10 12m456 0 10-12"/>
        <path d="M119 103l39-18h51m25 102 18-54h47" opacity=".85"/>
       </g>
       <g fill="currentColor" font-family="Text, sans-serif" font-size="16"><text x="21" y="26">Roof deck</text><text x="164" y="105">Hanger</text><text x="254" y="126">Curved baffle</text><text x="30" y="289" font-size="13" letter-spacing="2">ELEVATION  /  DIAGRAMMATIC</text></g>
     </svg>
   </div>
 </div>`
}
function study(glyph){
 const poses=[['room','Cutaway'],['plan','Plan'],['roof','Ceiling']];
 return `<section class="chapter jb-study" id="chapter-4" tabindex="-1" aria-label="3D study">
  <div class="jb-sheet">
    <div class="jb-preamble">
      <p class="jb-tag">04 &nbsp; / &nbsp; Architectural study</p>
      <h2>Lift the <em>ceiling.</em></h2>
      <p class="jb-readout" aria-live="polite">The baffles by the windows run along the planted wall. Across the aisle, the second set turns to span the tables opposite the counter.</p>
      <div class="jb-options" hidden role="group" aria-label="Choose a drawing">${poses.map(([id,label],i)=>`<button type="button" data-pose="${id}" aria-pressed="${!i}">${label}</button>`).join('')}</div>
      <div class="jb-lift" hidden><label for="lift-baffles">Ceiling lift <output for="lift-baffles">60%</output></label><input aria-label="Separate the ceiling from the room" type="range" min="0" max="100" value="60" id="lift-baffles"></div>
      <p class="jb-credit">Illustrative model based on site photography. Dimensions are approximate.</p>
    </div>
    <div class="jb-stage">
      <img src="assets/stories/jb-cutaway.webp" width="2400" height="1660" alt="An axonometric cutaway shows the herringbone floor, blue chairs, counter and two suspended ceiling arrays." loading="lazy" decoding="async">
      <canvas hidden aria-label="3D model. Use the arrow keys to rotate or tilt, plus and minus to zoom, and Home to reset." tabindex="0"></canvas>
      <div class="jb-tools">
        <button class="jb-start" type="button" hidden>${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>')} Explore in 3D</button>
        <div class="jb-orbit" role="group" aria-label="Model controls" hidden>
          <button type="button" aria-label="Rotate left" data-spin="-1">${glyph(-1)}</button>
          <button type="button" aria-label="Rotate right" data-spin="1">${glyph(1)}</button>
          <button type="button" aria-label="Zoom out" data-zoom="-1">${svg('<path d="M5 12H19"/>')}</button>
          <button type="button" aria-label="Zoom in" data-zoom="1">${svg('<path d="M5 12H19M12 5v14"/>')}</button>
          <button type="button" data-home>Reset</button>
        </div>
        <span class="jb-hint" aria-live="polite"></span>
      </div>
    </div>
  </div>
 </section>`
}

function reel(glyph,escape){
 return `<dialog class="jb-reel" aria-label="The Windsor build in ten scenes">
  <div class="jb-film">
    <div class="jb-strip"><strong>Jay Bhavani <i>/</i> Windsor</strong><span class="jb-time"></span><button type="button" class="jb-close" aria-label="Close film">${close}</button></div>
    <div class="jb-screen"></div>
    <div class="jb-transport">
      <div aria-live="polite" aria-atomic="true"><small></small><p></p></div>
      <div><button type="button" data-jump="-1" aria-label="Previous scene">${glyph(-1)}</button>
      <button type="button" class="jb-toggle" aria-label="Pause film">${pause}${play}</button>
      <button type="button" data-jump="1" aria-label="Next scene">${glyph(1)}</button></div>
    </div>
    <div class="jb-scrub" role="group" aria-label="Film scenes">${scenes.map(([when,title,keys,t],i)=>`<button type="button" data-clip="${keys}" data-time="${t}" data-when="${when}" data-title="${escape(title)}" aria-label="${i+1}. ${escape(title)}, ${when}"></button>`).join('')}</div>
  </div></dialog>`
}

export function jayStory(project,photos,{escape,image,glyph}) {
 const map=new Map(photos.map(p=>[p.view,p]));
 function view(id,caption,width,ratio='1',hero=false){
   const p=map.get(id),url=p.variants.at(-1).file,m=p.video;
   const sizes=hero?'90vw':'(max-width:700px) 90vw, '+width+'vw';
   return `<figure id="photo-${p.id}" data-jb="${id}" class="jb-photo${m?' jb-clip':''}" style="--portion:${ratio}">
    <div class="jb-picture">
     <a class="frame" href="${url}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge ${m?'video still':'photograph'}. ${escape(p.alt)}">
      ${image(p,{sizes,priority:hero,draggable:false})}<span aria-hidden="true">↗</span>
     </a>
     ${m?`<video aria-label="${escape(p.alt)}" preload="none" controls playsinline muted src="${m.file}" poster="${url}" data-seconds="${m.seconds}"></video>
     <button type="button" class="jb-play" hidden aria-label="Play silent clip, ${m.seconds} seconds. ${escape(p.alt)}">${play}<time>0:0${m.seconds}</time></button>`:''}
    </div>
    <figcaption><span class="sr" data-caption>${escape(project.location)}</span>${caption}</figcaption>
   </figure>`
 }
 return `<article class="jb" id="gallery-title" aria-labelledby="project-title">
  <header class="story-head inset">
   <div class="story-top"><a href="work.html" class="return">${glyph(-1)} All projects</a><p>Restaurant fit-out &nbsp; / &nbsp; Windsor, Ontario</p></div>
   <div class="jb-title"><h1 id="project-title">${escape(project.title)}</h1>
    <div class="jb-opening"><p>Two waves of blue and yellow hang above the tables. The work began underfoot.</p><div class="jb-actions">${video()}<a href="#chapter-4" class="jb-quick">${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>',19)} 3D cutaway</a></div></div>
   </div>
  </header>
  <div class="jb-cover inset">${view('room','From the entrance &nbsp; / &nbsp; Windsor, November 2024',90,1,true)}</div>
  <div class="jb-content inset">
   <nav class="chapters" aria-label="Project chapters">
     ${['Slab','Kitchen','Ceiling','3D study','Dining'].map((k,i)=>`<a href="#chapter-${i+1}"${i?'':' aria-current="location"'}><span>0${i+1}</span>${k}</a>`).join('')}
     <a href="#scope-title">Scope ↓</a>
   </nav>
   <section class="chapter" id="chapter-1" aria-label="The slab and the framing" tabindex="-1">
     ${spread('Autumn 2023','Below the <em>floor.</em>','A narrow trench ran the length of the unit. By October, capped pipes marked the service points. In December, steel studs traced the rooms around them.')}
     <div class="jb-row jb-ground">${view('cut','Opening the slab',23,.75)}${view('pipes','Pipework &nbsp; / &nbsp; 26 October',23,.75)}${view('studs','Steel framing &nbsp; / &nbsp; 11 December',44,1.35)}</div>
   </section>
   <section class="chapter" id="chapter-2" aria-label="Kitchen and counter" tabindex="-1">
     ${spread('Back of house','Under the <em>hood.</em>','A rectangular duct crossed the partition before the walls closed. In March, cartons stood beneath the new hood. By November, griddles and burners filled the run.')}
     <div class="jb-row jb-line">${view('duct','Ductwork above the partition',24,.75)}${view('hood','On site &nbsp; / &nbsp; 4 March 2024',18,.5625)}${view('line','The cooking line &nbsp; / &nbsp; November 2024',48,1.5)}</div>
     ${spread('Front of house','A line of <em>light.</em>','The herringbone pattern turns into the passage beside the counter. Follow it back to the front, where light under the black worktop picks out the texture of the white panels.')}
     <div class="jb-row jb-counter">${view('floor','Floor detail &nbsp; / &nbsp; 4 March',17,.56)}${view('joinery','Counter installation &nbsp; / &nbsp; 27 March',33,1.15)}${view('counter','Menus and counter lighting &nbsp; / &nbsp; November',40,1.48)}</div>
   </section>
   <section class="chapter" id="chapter-3" aria-label="Ceiling installation" tabindex="-1">
    ${spread('April – May 2024','One <em>wave</em> at a time.','On 1 April, a single yellow panel hung below the exposed deck. Five weeks later the crew worked across the room, hanging curved baffles one by one between the lighting tracks.')}
    <div class="jb-row jb-roof">${view('first','A single baffle &nbsp; / &nbsp; 1 April',42,1.29)}${view('rig','Above the back tables &nbsp; / &nbsp; 6 May',24,.75)}${view('crew','Working towards the windows &nbsp; / &nbsp; 6 May',24,.75)}</div>
    <div class="jb-pair">${detail()}${view('pan','Looking up from the planted wall &nbsp; / &nbsp; 6 May',56)}</div>
   </section>
   ${study(glyph)}
   <section class="chapter" id="chapter-5" aria-label="Finished dining room" tabindex="-1">
    ${spread('May – November 2024','A seat by <em>the window.</em>','On the May walk-through, a single table stands against the greenery. In November, blue banquettes fill the same stretch of wall. Across the aisle, a darker herringbone pattern climbs the wall behind the chairs.')}
    <div class="jb-row jb-tables">${view('walk','Site walk &nbsp; / &nbsp; 6 May',16,.57)}${view('window','Window seats &nbsp; / &nbsp; 16 November',38,1.4)}${view('tables','Opposite the booths &nbsp; / &nbsp; 16 November',36,1.27)}</div>
    ${spread('Before, during and after','Back to <em>the windows.</em>','Look towards the glass from the back of the unit. The windows stay in view as the slab disappears beneath the floor and the long black counter takes its place.')}
    <div class="jb-compare">
     <div class="jb-choice" role="group" aria-label="Expand a stage of the view towards the street" hidden>${['Before','During','After'].map((s,i)=>`<button type="button" data-expand="${i}" aria-pressed="${i===2}">${s}</button>`).join('')}</div>
     <div class="jb-row jb-last">${view('shell','Before &nbsp; / &nbsp; The shell',35,.75)}${view('pattern','During &nbsp; / &nbsp; 8 March',35,.75)}${view('street','After &nbsp; / &nbsp; 16 November',55,1.5)}</div>
    </div>
   </section>
   <div class="jb-end">${video('Replay the build')}<a href="#project-title">Back to top ↑</a></div>
  </div>
  ${reel(glyph,escape)}
 </article>`
}
