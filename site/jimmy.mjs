const scenes=[
  [
    "Before · July 2025",
    "The room we walked into",
    "entrance empty",
    4
  ],
  [
    "Demolition · August",
    "Back to the shell",
    "demolition",
    3
  ],
  [
    "Plumbing · September",
    "First, below the floor",
    "before pipes floor",
    4
  ],
  [
    "Steel framing · September",
    "The shape of the new room",
    "framing framework",
    3
  ],
  [
    "Site film · September",
    "Walk through the framework",
    "walk",
    6
  ],
  [
    "Finishes · November",
    "The red line takes shape",
    "during red",
    4
  ],
  [
    "Ordering · December",
    "Start at the register",
    "front",
    3
  ],
  [
    "Site film · Finished counter",
    "The ordering end",
    "cashier",
    5
  ],
  [
    "Preparation · December",
    "Step behind the glass",
    "prep",
    3
  ],
  [
    "Site film · Finished counter",
    "Along the sandwich line",
    "prepclip",
    5
  ],
  [
    "Pickup · December",
    "The turn towards pickup",
    "pickup light",
    4
  ],
  [
    "Site film · Finished counter",
    "A guest’s first view",
    "guestclip",
    8
  ],
  [
    "Back of house · November–December",
    "The spaces that support service",
    "equipment store",
    3
  ],
  [
    "Finishes · December",
    "One material, room to room",
    "hall wash",
    3
  ],
  [
    "Opening · 12 December 2025",
    "The first customers",
    "queue storefront",
    4
  ],
  [
    "Finished · Windsor",
    "One counter, two sides",
    "wide",
    4
  ]
];
const duration=scenes.reduce((n,s)=>n+s[3],0);
const svg=(shape,size=22)=>`<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">${shape}</svg>`;
const play=svg('<path fill="currentColor" stroke="none" d="M6 3.5 21 12 6 20.5Z"/>');
const pause=svg('<path stroke-width="4" d="M8 5v14m8-14v14"/>');
const close=svg('<path d="M5 5 19 19M19 5 5 19"/>');
const video=(text='Watch the story')=>`<button class="jj-watch" type="button" data-jj-watch hidden aria-haspopup="dialog">${play} ${text} <span>${Math.floor(duration/60)}:${String(duration%60).padStart(2,'0')}</span></button>`;
const spread=(when,title,desc)=>`<div class="jj-spread"><div><p class="jj-tag">${when}</p><h2>${title}</h2></div><p>${desc}</p></div>`;


function study(glyph){
 const poses=[['order','01 Order'],['prep','02 Prepare'],['pickup','03 Pickup']];
 return `<section class="chapter jj-study" id="chapter-3" tabindex="-1" aria-label="Interactive counter study">
  <div class="jj-sheet"><div class="jj-preamble">
    <p class="jj-tag">03 &nbsp; / &nbsp; Explore the counter</p>
    <h2>One order.<br><em>Three positions.</em></h2>
    <p class="jj-readout" aria-live="polite">Begin at the register. Drinks and snacks sit below the menu boards, on the short face of the counter. The red bulkhead marks the turn towards the sandwich line.</p>
    <div class="jj-options" hidden role="group" aria-label="Choose a position along the counter">${poses.map(([id,label],i)=>`<button type="button" data-pose="${id}" aria-pressed="${i===0}">${label}</button>`).join('')}</div>
    <div class="jj-light" hidden><label for="jj-hoist">Lift the red cladding <output for="jj-hoist">0%</output></label><input aria-label="Lift the red cladding to reveal the steel framing" type="range" min="0" max="100" value="0" id="jj-hoist"></div>
    <p class="jj-credit">Based on drawings A101, A102 and A530 and the Windsor site films. Concealed details are illustrative. The bulkhead lifts away in the preparation view.</p>
   </div><div class="jj-stage">
    <img src="assets/stories/folio-jj-order.webp" width="2400" height="1660" alt="An architectural model of the L-shaped Jimmy John’s counter, with a drinks cooler, chip displays, menu boards and a red bulkhead." loading="lazy" decoding="async">
    <canvas hidden aria-label="Interactive counter. Arrow keys rotate and tilt, plus and minus zoom, Home resets." tabindex="0"></canvas>
    <div class="jj-tools"><button class="jj-start" type="button" hidden>${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>')} Explore in 3D</button>
    <div class="jj-orbit" role="group" aria-label="Model controls" hidden>
     <button type="button" aria-label="Rotate left" data-spin="-1">${glyph(-1)}</button><button type="button" aria-label="Rotate right" data-spin="1">${glyph(1)}</button>
     <button type="button" aria-label="Zoom out" data-zoom="-1">${svg('<path d="M5 12H19"/>')}</button><button type="button" aria-label="Zoom in" data-zoom="1">${svg('<path d="M5 12H19M12 5v14"/>')}</button><button type="button" data-home>Reset</button>
    </div><span class="jj-hint" aria-live="polite"></span></div>
   </div>
  </div>
 </section>`
}
function reel(glyph,escape){
 return `<dialog class="jj-reel" aria-label="Jimmy John’s Windsor from shell to service">
  <div class="jj-film">
    <div class="jj-strip"><strong>Jimmy John’s <i>/</i> Windsor</strong><span class="jj-time"></span><button type="button" class="jj-close" aria-label="Close film">${close}</button></div>
    <div class="jj-screen"></div>
    <div class="jj-transport">
      <div aria-live="polite" aria-atomic="true"><small></small><p></p></div>
      <div><button type="button" data-jump="-1" aria-label="Previous scene">${glyph(-1)}</button>
      <button type="button" class="jj-toggle" aria-label="Pause film">${pause}${play}</button>
      <button type="button" data-jump="1" aria-label="Next scene">${glyph(1)}</button></div>
    </div>
    <div class="jj-scrub" role="group" aria-label="Film scenes">${scenes.map(([when,title,keys,t],i)=>`<button type="button" data-clip="${keys}" data-time="${t}" data-when="${when}" data-title="${escape(title)}" aria-label="${i+1}. ${escape(title)}, ${when}"></button>`).join('')}</div>
  </div></dialog>`
}


export function jimmyStory(project,photos,{escape,image,glyph}){
 const map=new Map(photos.map(p=>[p.view,p]));
 function view(id,caption,width,ratio='1',hero=false){
   const p=map.get(id),url=p.variants.at(-1).file,m=p.video;
   const sizes=hero?'90vw':'(max-width:700px) 90vw, '+width+'vw';
   return `<figure id="photo-${p.id}" data-jj="${id}" class="jj-photo${m?' jj-clip':''}" style="--portion:${ratio}">
    <div class="jj-picture">
     <a class="frame" href="${url}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge ${m?'video still':p.staged?'image':'photograph'}. ${escape(p.alt)}">
      ${image(p,{sizes,priority:hero,draggable:false})}<span aria-hidden="true">↗</span>
     </a>
     ${m?`<video aria-label="${escape(p.alt)}" preload="none" controls playsinline muted src="${m.file}" poster="${url}" data-seconds="${m.seconds}"></video>
     <button type="button" class="jj-play" hidden aria-label="Play silent clip, ${m.seconds} seconds. ${escape(p.alt)}">${play}<time>0:0${m.seconds}</time></button>`:''}
    </div>
    <figcaption><span class="sr" data-caption>${escape(project.location)}</span>${caption}</figcaption>
   </figure>`
 }

 return `<article class="jj" id="gallery-title" aria-labelledby="project-title">
 <header class="story-head inset">
  <div class="story-top"><a href="projects" class="return">${glyph(-1)} All projects</a><p>Restaurants &nbsp; / &nbsp; Windsor, ON</p></div>
  <div class="jj-title"><h1 id="project-title">Jimmy John’s</h1><div class="jj-opening"><p>Follow the red line.<br>From a stripped interior to the first order.</p><div class="jj-actions">${video()}<a class="jj-quick" href="#chapter-3">${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>',19)} Explore in 3D</a></div></div></div>
 </header>
 <div class="jj-cover inset">${view('wide','After &nbsp; / &nbsp; One counter, two sides',90,1,true)}
  <div class="jj-summary"><span>July — December 2025</span><span>From shell to service</span><span>Windsor, Ontario</span></div>
 </div>
 <div class="jj-content inset">
  <nav class="chapters" aria-label="Project chapters">${['The shell','The build','3D study','In service','Opening'].map((label,i)=>`<a href="#chapter-${i+1}"${i?'':' aria-current="location"'}><span>0${i+1}</span>${label}</a>`).join('')}<a href="#scope-title">Scope ↓</a></nav>
  <section class="chapter" id="chapter-1" tabindex="-1" aria-label="Before renovation">
   ${spread('01 &nbsp; / &nbsp; July — August 2025','A room before<br><em>its next chapter.</em>','The front windows and high roof were already here. Inside, the previous fit-out left striped walls, old counters and services overhead. Clearing the floor made room for a different way of ordering, preparing and collecting food.')}
   <div class="jj-row jj-three">${view('entrance','July &nbsp; / &nbsp; The first site visit',23,.75)}${view('empty','Before &nbsp; / &nbsp; The former interior',23,.75)}${view('demolition','August &nbsp; / &nbsp; The stripped shell',44,1.333)}</div>
  </section>
  <section class="chapter" id="chapter-2" tabindex="-1" aria-label="During construction">
   ${spread('02 &nbsp; / &nbsp; August — September 2025','Start below<br><em>the surface.</em>','Before a counter could stand here, the slab was opened for the new plumbing. The sequence moves from exposed pipework to fresh concrete around the connections that would serve the new layout.')}
   <div class="jj-row jj-three">${view('before','During &nbsp; / &nbsp; New runs through the slab',35,1.33)}${view('pipes','During &nbsp; / &nbsp; The open trench',20,.75)}${view('floor','September &nbsp; / &nbsp; Closing the floor',35,1.33)}</div>
   ${spread('September 2025 &nbsp; / &nbsp; Steel framing','The outline<br><em>comes into view.</em>','Metal studs divide the deep room into smaller working spaces. Overhead, channels and framing begin to describe the new ceiling and bulkhead. Walk through this stage while the connections are still visible.')}
   <div class="jj-row jj-tall">${view('framing','During &nbsp; / &nbsp; Studs across the open floor',32,.75)}${view('framework','During &nbsp; / &nbsp; Looking up through the framework',32,.75)}${view('walk','Site film &nbsp; / &nbsp; The steel framing',26,.56)}</div>
   ${spread('November 2025 &nbsp; / &nbsp; Finishes','A line of <em>red.</em>','The new bulkhead turns the corner above the counter. Black tile brings the working wall into focus; red cladding gives the ordering and preparation areas one continuous outline. Protective coverings stay in place while the finishes come together.')}
   <div class="jj-row jj-build">${view('during','During &nbsp; / &nbsp; Menu boards above the protected counter',62,1.33)}${view('red','During &nbsp; / &nbsp; Cladding the return',28,.75)}</div>
  </section>
  ${study(glyph)}
  <section class="chapter" id="chapter-4" tabindex="-1" aria-label="The completed counter">
   ${spread('04 &nbsp; / &nbsp; In service &nbsp; · &nbsp; December 2025','First, <em>the order.</em>','From the front door, the menu boards sit above the short face of the counter. A drinks cooler occupies the centre, with snacks on either side and the register above. This is the first stop.')}
   <div class="jj-route" aria-label="The customer and preparation sequence"><span class="active"><b>01</b> Order</span><i></i><span><b>02</b> Prepare</span><i></i><span><b>03</b> Pickup</span></div>
   <div class="jj-row jj-register">${view('front','After &nbsp; / &nbsp; Menus, register and cooler',51,.73)}${view('cashier','Site film &nbsp; / &nbsp; The view from the register',38,.56)}</div>
   ${spread('02 &nbsp; / &nbsp; Preparation','The other side<br><em>of the glass.</em>','Move behind the counter and the same space reads differently. Ingredient pans, stainless worktops and undercounter storage run along the inside of the glass. The guest sees a clear screen; the team has a continuous preparation line.')}
   <div class="jj-row jj-preparation">${view('prep','After &nbsp; / &nbsp; From the working side',64,1.77)}${view('prepclip','Site film &nbsp; / &nbsp; Along the preparation line',26,.56)}</div>
   ${spread('03 &nbsp; / &nbsp; Pickup','Around <em>the corner.</em>','The long face of the counter carries the line towards pickup. Dark panels sit beneath the glass; red returns at the end. Above, parallel strips of light make the stainless steel and transparent screen easy to read.')}
   <div class="jj-row jj-pickup">${view('pickup','After &nbsp; / &nbsp; The long face of the counter',55,1.77)}${view('guestclip','Site film &nbsp; / &nbsp; Approaching from the guest side',35,1.77)}</div>
   <div class="jj-detail"><div><p class="jj-tag">A closer look</p><h3>Light under<br><em>the red line.</em></h3><p>The bulkhead holds the menu boards on one face and lighting beneath the other. Its change of direction ties the two sides of service together.</p><a href="#chapter-3">Lift the cladding in 3D ↑</a></div>${view('light','After &nbsp; / &nbsp; Reflections along the glass',58)}</div>
   ${spread('Back of house &nbsp; / &nbsp; November — December','Beyond <em>the counter.</em>','The work continues past the public-facing line. Stainless equipment arrives against the tiled wall, and white panels line the back corridor. In the finished hall and washroom, black tile meets the patterned wallcovering.')}
   <div class="jj-row jj-support">${view('equipment','During &nbsp; / &nbsp; Equipment installation',30,1.33)}${view('store','During &nbsp; / &nbsp; Back corridor fit-out',20,.75)}${view('hall','After &nbsp; / &nbsp; The finished hall',20,.75)}${view('wash','After &nbsp; / &nbsp; Washroom details',20,.75)}</div>
  </section>
  <section class="chapter" id="chapter-5" tabindex="-1" aria-label="Opening day">
   ${spread('05 &nbsp; / &nbsp; 12 December 2025','Then, <em>the first customers.</em>','The construction sequence ends with people at the counter and lights in the front windows. The menu, glass and red bulkhead now belong to a working restaurant. Outside, the Windsor storefront marks its opening.')}
   <div class="jj-row jj-finale">${view('queue','Opening day &nbsp; / &nbsp; The first orders',27,.75)}${view('storefront','Opening evening &nbsp; / &nbsp; Jimmy John’s, Windsor',63,1.33)}</div>
  </section>
  <div class="jj-end">${video('Replay the story')}<a href="#project-title">Back to top ↑</a></div>
 </div>${reel(glyph,escape)}
 </article>`
}
