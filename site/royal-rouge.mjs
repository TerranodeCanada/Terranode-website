// The photographs and two short silent inserts are also the film's source.
const scenes=[
  ['Royal Rouge','Through the kitchen door','arrival',5],
  ['The window wall','A place for four','windows seats',4],
  ['The island','A seam of light','vein',4],
  ['The far wall','Stone behind the hood','axis',3],
  ['Cooking','From the island to the sink','range',5],
  ['Cabinetry','Two doors below, three above','stone coffee',4],
  ['Morning','Coffee by the window','return',3],
  ['Royal Rouge','The kitchen from the breakfast side','island',4]
];
const duration=scenes.reduce((n,s)=>n+s[3],0);
const svg=(shape,size=22)=>`<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">${shape}</svg>`;
const play=svg('<path fill="currentColor" stroke="none" d="M6 3.5 21 12 6 20.5Z"/>');
const pause=svg('<path stroke-width="4" d="M8 5v14m8-14v14"/>');
const close=svg('<path d="M5 5 19 19M19 5 5 19"/>');
const video=(text='Watch the tour')=>`<button class="rr-watch" type="button" data-rr-watch hidden aria-haspopup="dialog">${play} ${text} <span>0:${duration}</span></button>`;
const spread=(when,title,desc)=>`<div class="rr-spread"><div><p class="rr-tag">${when}</p><h2>${title}</h2></div><p>${desc}</p></div>`;
// The cabinet fronts share the same pair of curves at different proportions.
function elevation(){
  const front=(x,y,w,h,handle)=>`<g transform="translate(${x} ${y})">
    <rect width="${w}" height="${h}"/>
    <rect x="6" y="6" width="${w-12}" height="${h-12}" stroke-width="1.35"/>
    <path class="rr-curve" pathLength="1" d="M6 6Q${1.33*w-10} ${h/2} 6 ${h-6}M${w-6} 6Q${10-.33*w} ${h/2} ${w-6} ${h-6}"/>
    <path d="M${handle?3:w-3} ${h*.28}v${h*.36}" stroke-width="1.85"/>
  </g>`;
  return `<div class="rr-plate">
    <p class="rr-tag">Cabinet elevations</p>
    <svg role="img" aria-label="The two tall glass doors of the island and the three shorter doors of the coffee cupboard, drawn in elevation" viewBox="0 0 370 149" stroke="currentColor" fill="none" stroke-width=".82">
      <path stroke-dasharray="3 4" opacity=".54" d="M0 18H361M0 126H359M17 6V145M136 6V145M180 6V145M346 6V145"/>
      <path d="M14 20h125v5H14zM17 25v95h119V25M15 120h123v5H15zM20 29h8v87h-8zM125 29h8v87h-8zM32 25v95m89 0V25"/>
      ${front(35,28,41,89,false)}${front(77,28,41,89,true)}
      <path d="M177 20h172v4H177zM180 25v99h166V25M180 98h166M184 121v-17h158v17zM178 124h170v2H178z"/>
      ${[0,1,2].map(i=>front(183+i*54,27,52,68,i===1)).join('')}
    </svg>
    <div><span>Island end</span><span>Coffee cupboard</span></div>
  </div>`
}
function study(glyph){
 const poses=[['room','Cutaway'],['plan','Plan'],['island','Island']];
 return `<section class="chapter rr-study" id="chapter-3" tabindex="-1" aria-label="3D study">
  <div class="rr-sheet">
    <div class="rr-preamble">
      <p class="rr-tag">03 &nbsp; / &nbsp; Architectural study</p>
      <h2>Light the <em>island.</em></h2>
      <p class="rr-readout" aria-live="polite">The window wall is cut away to show the seats. Turn the room to look down the working aisle, or dim the stone and the glass together.</p>
      <div class="rr-options" hidden role="group" aria-label="Choose a drawing">${poses.map(([id,label],i)=>`<button type="button" data-pose="${id}" aria-pressed="${!i}">${label}</button>`).join('')}</div>
      <div class="rr-light" hidden><label for="rr-brightness">Accent lighting <output for="rr-brightness">100%</output></label><input aria-label="Adjust the simulated stone and cabinet lighting" type="range" min="0" max="100" value="100" id="rr-brightness"></div>
      <p class="rr-credit">Study based on photographs. Dimensions, stone pattern and lighting are illustrative.</p>
    </div>
    <div class="rr-stage">
      <img src="assets/stories/rr-room.webp" width="2400" height="1660" alt="An angled cutaway shows the lit island and four stools, the range wall, sink, refrigerator and coffee cupboard." loading="lazy" decoding="async">
      <canvas hidden aria-label="3D model. Use the arrow keys to rotate or tilt, plus and minus to zoom, and Home to reset." tabindex="0"></canvas>
      <div class="rr-tools">
        <button class="rr-start" type="button" hidden>${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>')} Explore in 3D</button>
        <div class="rr-orbit" role="group" aria-label="Model controls" hidden>
          <button type="button" aria-label="Rotate left" data-spin="-1">${glyph(-1)}</button>
          <button type="button" aria-label="Rotate right" data-spin="1">${glyph(1)}</button>
          <button type="button" aria-label="Zoom out" data-zoom="-1">${svg('<path d="M5 12H19"/>')}</button>
          <button type="button" aria-label="Zoom in" data-zoom="1">${svg('<path d="M5 12H19M12 5v14"/>')}</button>
          <button type="button" data-home>Reset</button>
        </div>
        <span class="rr-hint" aria-live="polite"></span>
      </div>
    </div>
  </div>
 </section>`
}

function reel(glyph,escape){
 return `<dialog class="rr-reel" aria-label="Royal Rouge kitchen tour in eight scenes">
  <div class="rr-film">
    <div class="rr-strip"><strong>Royal Rouge <i>/</i> Kitchen</strong><span class="rr-time"></span><button type="button" class="rr-close" aria-label="Close film">${close}</button></div>
    <div class="rr-screen"></div>
    <div class="rr-transport">
      <div aria-live="polite" aria-atomic="true"><small></small><p></p></div>
      <div><button type="button" data-jump="-1" aria-label="Previous scene">${glyph(-1)}</button>
      <button type="button" class="rr-toggle" aria-label="Pause film">${pause}${play}</button>
      <button type="button" data-jump="1" aria-label="Next scene">${glyph(1)}</button></div>
    </div>
    <div class="rr-scrub" role="group" aria-label="Film scenes">${scenes.map(([when,title,keys,t],i)=>`<button type="button" data-clip="${keys}" data-time="${t}" data-when="${when}" data-title="${escape(title)}" aria-label="${i+1}. ${escape(title)}, ${when}"></button>`).join('')}</div>
  </div></dialog>`
}

export function royalStory(project,photos,{escape,image,glyph}) {
 const map=new Map(photos.map(p=>[p.view,p]));
 function view(id,caption,width,ratio='1',hero=false){
   const p=map.get(id),url=p.variants.at(-1).file,m=p.video;
   const sizes=hero||id==='vein'?'90vw':'(max-width:700px) 90vw, '+width+'vw';
   return `<figure id="photo-${p.id}" data-rr="${id}" class="rr-photo${m?' rr-clip':''}" style="--portion:${ratio}">
    <div class="rr-picture">
     <a class="frame" href="${url}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge ${m?'video still':'photograph'}. ${escape(p.alt)}">
      ${image(p,{sizes,priority:hero,draggable:false})}<span aria-hidden="true">↗</span>
     </a>
     ${m?`<video aria-label="${escape(p.alt)}" preload="none" controls playsinline muted src="${m.file}" poster="${url}" data-seconds="${m.seconds}"></video>
     <button type="button" class="rr-play" hidden aria-label="Play silent clip, ${m.seconds} seconds. ${escape(p.alt)}">${play}<time>0:0${m.seconds}</time></button>`:''}
    </div>
    <figcaption><span class="sr" data-caption>${escape(project.location)}</span>${caption}</figcaption>
   </figure>`
 }
 return `<article class="rr" id="gallery-title" aria-labelledby="project-title">
  <header class="story-head inset">
   <div class="story-top"><a href="work.html" class="return">${glyph(-1)} All projects</a><p>Kitchen renovation &nbsp; / &nbsp; Ontario</p></div>
   <div class="rr-title"><h1 id="project-title">${escape(project.title)}</h1>
    <div class="rr-opening"><p>Daylight falls across the island from two wide windows. A softer light comes through the stone itself.</p><div class="rr-actions">${video()}<a href="#chapter-3" class="rr-quick">${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>',19)} 3D cutaway</a></div></div>
   </div>
  </header>
  <div class="rr-cover inset">${view('island','Royal Rouge &nbsp; / &nbsp; The kitchen from the window side',90,1,true)}</div>
  <div class="rr-content inset">
   <nav class="chapters" aria-label="Project chapters">
    ${['Layout','Stone','3D study','Glass'].map((k,i)=>`<a href="#chapter-${i+1}"${i?'':' aria-current="location"'}><span>0${i+1}</span>${k}</a>`).join('')}
    <a href="#scope-title">Scope ↓</a>
   </nav>
   <section class="chapter" id="chapter-1" tabindex="-1" aria-label="Kitchen layout">
    <div class="rr-entrance">
     <div class="rr-lede">
      <p class="rr-tag">01 &nbsp; / &nbsp; The layout</p>
      <h2>Four seats by <em>the window.</em></h2>
      <p>The stools tuck under a long stone overhang. Across the island, the cook can move from the fridge to the sink and around the corner to the range without passing behind a single chair.</p>
     </div>
     ${view('arrival','From the living room to the island',54)}
    </div>
    <div class="rr-row rr-sides">${view('windows','Daylight along the window wall',47)}${view('seats','The overhang and the brass footrests',43)}</div>
   </section>
   <section class="chapter" id="chapter-2" tabindex="-1" aria-label="Stone and light">
    ${spread('02 &nbsp; / &nbsp; The stone','A seam of <em>light.</em>','A fine dark vein crosses the pale end of the island. Follow it towards the range and the stone begins to glow. Behind the hood, a second panel carries that light up the wall.')}
    <div class="rr-slab">
      ${view('vein','The island surface, looking towards the range',90)}
      <div class="rr-inspect" hidden role="group" aria-label="Look closer at the island surface">
       ${['Full view','Dark vein','Backlighting'].map((n,i)=>`<button type="button" aria-pressed="${!i}" data-detail="${i}">${n}</button>`).join('')}
      </div>
    </div>
    <div class="rr-row rr-cook">${view('axis','The flared hood and the stone behind it',36,.94)}${view('range','From the glass cooktop to the sink',54,1.54)}</div>
   </section>
   ${study(glyph)}
   <section class="chapter" id="chapter-4" tabindex="-1" aria-label="Glass and cabinetry">
    ${spread('04 &nbsp; / &nbsp; The glass','Two curves in <em>glass.</em>','At the end of the island, two dark curves meet near the top and bottom of each door. Look up at the coffee cupboard and the same curves spread apart to fit three wider panes.')}
    <div class="rr-row rr-doors">${view('stone','Two tall panes under the stone',39,.84)}${view('coffee','Three shorter panes above the coffee counter',51,1.16)}</div>
    <div class="rr-pair">${elevation()}${view('return','A last look back from the coffee counter',55)}</div>
   </section>
   <div class="rr-end">${video('Replay the tour')}<a href="#project-title">Back to top ↑</a></div>
  </div>
  ${reel(glyph,escape)}
 </article>`
}
