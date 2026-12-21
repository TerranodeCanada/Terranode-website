// Every photograph appears once. Virtual staging is identified in its own scenes.
const scenes=[
  ['Before drywall · 16 June 2025','The first walk downstairs','walk shell',6],
  ['Window well · 18 June','From outside and in','well reveal',3],
  ['Framing · June','Daylight between the studs','studs opening',3],
  ['Framing · June','Along the beam','turn beam',7],
  ['Plumbing · June','Inside the laundry wall','supply',3],
  ['Plumbing · June','A drain below the slab','drain trench',8],
  ['Bathroom · August','Before the glass','tile return',3],
  ['Kitchen · September','A window over the sink','tap casework',3],
  ['After · Kitchen','The range in place','range',3],
  ['After · Living space','Looking in both directions','long back',4],
  ['After · Bathroom','Glass around the shower','glass',3],
  ['After · Laundry','Laundry across from the vanity','laundry bath',4],
  ['Bedroom · During and after','The two sliding panes','rough alcove',3],
  ['After · Bedrooms','The high windows continue','closet bedroom',3],
  ['After · Bathroom','The view into the mirror','basin',3],
  ['Virtual staging · Bedroom and bath','Olive, linen and warm light','rest linen',4],
  ['Virtual staging · Kitchen','A table for two','table',3],
  ['Pickering · Finished photograph','Back at the window','room',4]
];
const duration=scenes.reduce((n,s)=>n+s[3],0);
const svg=(shape,size=22)=>`<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">${shape}</svg>`;
const play=svg('<path fill="currentColor" stroke="none" d="M6 3.5 21 12 6 20.5Z"/>');
const pause=svg('<path stroke-width="4" d="M8 5v14m8-14v14"/>');
const close=svg('<path d="M5 5 19 19M19 5 5 19"/>');
const video=(text='Watch the build')=>`<button class="pk-watch" type="button" data-pk-watch hidden aria-haspopup="dialog">${play} ${text} <span>${Math.floor(duration/60)}:${String(duration%60).padStart(2,'0')}</span></button>`;
const spread=(when,title,desc)=>`<div class="pk-spread"><div><p class="pk-tag">${when}</p><h2>${title}</h2></div><p>${desc}</p></div>`;

// Two photo-based elevations register the sill to the tap in the same drawing coordinates.
function elevation(){
 const window=(x,y,w,h)=>`<g fill="none" transform="translate(${x} ${y})">
  <rect width="${w}" height="${h}" stroke-width="2"/><rect x="4" y="4" width="${w-8}" height="${h-8}"/>
  <path d="M${w/2-2} 4v${h-8}m4 0V4M11 17l7-7m-7 14L25 10m32 7 7-7m-7 14 14-14"/></g>`;
 const cabinet=(x,y,w,h,reverse=false)=>`<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}"/><rect x="4" y="4" width="${w-8}" height="${h-8}" stroke-width=".74"/><path d="M${reverse?6:w-6} ${y>100?8:h-18}v10" stroke-width="2.3"/></g>`;
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
 const plate=finished=>`<div><svg viewBox="0 0 522 220" fill="none" stroke="currentColor" stroke-width="1.14" aria-hidden="true">
 <path d="M12 198h498M26 198V23h470v175M20 20h482" stroke-width="1.7"/>
 <g opacity=".33"><path d="M14 15v189m494-189v189M6 67h510" stroke-dasharray="2 4"/><path d="m10 201 8-8m486 8 8-8M10 71l8-8m486 8 8-8"/></g>
 ${finished?`<path d="M26 190H496M26 188H496M26 25H342v4H26M26 127H246v4H26M306 127h36v4h-36M26 193h220m60 0h36M26 132h220v59H26m279 0h37v-59h-37"/>
 <path d="M26 132h219v58H26m280-58h35v58h-35" fill="currentColor" fill-opacity=".14"/>
 ${repeat(2,i=>cabinet(26+i*39,30,39,66,i)+cabinet(192+i*27,30,27,66,i)+cabinet(246+i*30,30,30,47,i))}
 ${cabinet(306,30,36,66,true)+cabinet(26,132,41,58)+cabinet(67,132,30,58,true)+cabinet(97,132,51,58)+cabinet(148,132,51,58,true)+cabinet(306,132,36,58,true)}
 ${repeat(3,i=>`<rect x="199" y="${132+i*19.35}" width="46" height="19.35"/><path d="M214 ${141+i*19.35}h16" stroke-width="2"/>`)}
 <path d="M246 77h60v7h-60zM246 125h60v70h-60zM246 137h60m-60 45h60m-49-38h38v29h-38zM251 140h50" stroke-width="1.75"/>
 ${repeat(4,i=>`<circle cx="${252+i*16}" cy="131" r="2"/>`)}
 <path d="M112 126h72m-36-1v-18c0-14 13-14 13-2" stroke-width="2.5"/>
 <g opacity=".5"><path d="M115 132q0 10 7 10h50q7 0 7-10M148 142v24m0 0q7 12 12 0" stroke-dasharray="2 3"/></g>`
 :`<path d="M26 27h470M26 194h470M26 31h470M26 191h470"/>
 ${repeat(17,i=>{const x=31+i*28,short=(x>99&&x<190)||(x>379&&x<471);return `<path d="M${x} 31v${short?1:160}m4 0V31${short?'M'+x+' 71v120h4V71':''}"/>`})}
 ${[104,384].map(x=>`<path d="M${x} 31v160m88 0V31m-84 0v160m80 0V31m-80 40h80m-80-4h80" stroke-width="1.8"/>`).join('')}`}
 ${window(108,31,80,36)}${window(388,31,80,36)}
 <path d="M148 3V211m280-208v208" stroke="var(--clay)" stroke-dasharray="9 3 1 3"/>
 <g fill="var(--clay)" stroke="none"><path d="m144 8h8l-4 8zm280 0h8l-4 8z"/></g>
 </svg><p>${finished?'B &nbsp; / &nbsp; The tap on the window centreline':'A &nbsp; / &nbsp; The two openings in the frame'}</p></div>`;
 return `<aside class="pk-draw" aria-label="Kitchen wall elevations from photographs">
 <div><p class="pk-tag">Kitchen elevation</p><h3>One <em>centreline.</em></h3><p>Follow the dashed line down from the first window. It runs through the tap and the joint between the two doors below.</p><small>Drawn from photographs · Illustrative</small></div>
 ${plate(false)}${plate(true)}</aside>`
}
function study(glyph){
 const poses=[['shell','Shell'],['frame','Framing'],['room','Finished']];
 return `<section class="chapter pk-study" id="chapter-3" tabindex="-1" aria-label="3D study">
  <div class="pk-sheet">
    <div class="pk-preamble">
      <p class="pk-tag">03 &nbsp; / &nbsp; 3D study</p>
      <h2>One room, <em>three stages.</em></h2>
      <p class="pk-readout" aria-live="polite">The sink sits below the first window. Switch between the shell, framing and finished kitchen to see what the cabinets conceal.</p>
      <div class="pk-options" hidden role="group" aria-label="Choose a construction stage">${poses.map(([id,label],i)=>`<button type="button" data-pose="${id}" aria-pressed="${i===2}">${label}</button>`).join('')}</div>
      <div class="pk-light" hidden><label for="pk-hoist">Raise the joists <output for="pk-hoist">82%</output></label><input aria-label="Raise the joists above the walls" type="range" min="0" max="100" value="82" id="pk-hoist"></div>
      <p class="pk-credit">Reconstructed from site photographs. Dimensions and concealed details are illustrative.</p>
    </div>
    <div class="pk-stage">
      <img src="assets/stories/pk-room.webp" width="2400" height="1660" alt="A cutaway of the kitchen with two windows above the counter wall, one on the end wall, the dark base cabinets, sink and range." loading="lazy" decoding="async">
      <canvas hidden aria-label="3D model. Use the arrow keys to rotate or tilt, plus and minus to zoom, and Home to reset." tabindex="0"></canvas>
      <div class="pk-tools">
        <button class="pk-start" type="button" hidden>${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>')} Explore in 3D</button>
        <div class="pk-orbit" role="group" aria-label="Model controls" hidden>
          <button type="button" aria-label="Rotate left" data-spin="-1">${glyph(-1)}</button>
          <button type="button" aria-label="Rotate right" data-spin="1">${glyph(1)}</button>
          <button type="button" aria-label="Zoom out" data-zoom="-1">${svg('<path d="M5 12H19"/>')}</button>
          <button type="button" aria-label="Zoom in" data-zoom="1">${svg('<path d="M5 12H19M12 5v14"/>')}</button>
          <button type="button" data-home>Reset</button>
        </div>
        <span class="pk-hint" aria-live="polite"></span>
      </div>
    </div>
  </div>
 </section>`
}


function reel(glyph,escape){
 return `<dialog class="pk-reel" aria-label="Honey Locust Node in eighteen scenes">
  <div class="pk-film">
    <div class="pk-strip"><strong>Honey Locust Node <i>/</i> Basement</strong><span class="pk-time"></span><button type="button" class="pk-close" aria-label="Close film">${close}</button></div>
    <div class="pk-screen"></div>
    <div class="pk-transport">
      <div aria-live="polite" aria-atomic="true"><small></small><p></p></div>
      <div><button type="button" data-jump="-1" aria-label="Previous scene">${glyph(-1)}</button>
      <button type="button" class="pk-toggle" aria-label="Pause film">${pause}${play}</button>
      <button type="button" data-jump="1" aria-label="Next scene">${glyph(1)}</button></div>
    </div>
    <div class="pk-scrub" role="group" aria-label="Film scenes">${scenes.map(([when,title,keys,t],i)=>`<button type="button" data-clip="${keys}" data-time="${t}" data-when="${when}" data-title="${escape(title)}" aria-label="${i+1}. ${escape(title)}, ${when}"></button>`).join('')}</div>
  </div></dialog>`
}

export function pickeringStory(project,photos,{escape,image,glyph}) {
 const map=new Map(photos.map(p=>[p.view,p]));
 function view(id,caption,width,ratio='1',hero=false){
   const p=map.get(id),url=p.variants.at(-1).file,m=p.video;
   const sizes=hero?'90vw':'(max-width:700px) 90vw, '+width+'vw';
   return `<figure id="photo-${p.id}" data-pk="${id}" class="pk-photo${m?' pk-clip':''}" style="--portion:${ratio}">
    <div class="pk-picture">
     <a class="frame" href="${url}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge ${m?'video still':p.staged?'virtual staging':'photograph'}. ${escape(p.alt)}">
      ${image(p,{sizes,priority:hero,draggable:false})}<span aria-hidden="true">↗</span>
     </a>
     ${m?`<video aria-label="${escape(p.alt)}" preload="none" controls playsinline muted src="${m.file}" poster="${url}" data-seconds="${m.seconds}"></video>
     <button type="button" class="pk-play" hidden aria-label="Play silent clip, ${m.seconds} seconds. ${escape(p.alt)}">${play}<time>0:0${m.seconds}</time></button>`:''}
    </div>
    <figcaption><span class="sr" data-caption>${escape(project.location)}</span>${caption}</figcaption>
   </figure>`
 }

 function comparison(room,photo,art,note){
  return `<section class="pk-compare" aria-label="${room} staging">
    <h3>${room}</h3>
    <div class="pk-split">
      ${view(photo,'Finished photograph &nbsp; / &nbsp; '+room,45)}
      ${view(art,'Virtual staging &nbsp; / &nbsp; '+note,45)}
      <div class="pk-divider" hidden aria-hidden="true">‹ &nbsp; ›</div>
      <input type="range" min="0" max="100" value="44" aria-label="${room}. Slide to reveal the finished photograph" hidden>
    </div>
    <div class="pk-labels" hidden><button type="button" data-enlarge="${photo}">Finished photograph ↗</button><button type="button" data-enlarge="${art}">Virtual staging ↗</button></div>
  </section>`
 }
 return `<article class="pk" id="gallery-title" aria-labelledby="project-title">
  <header class="story-head inset">
   <div class="story-top"><a href="projects" class="return">${glyph(-1)} All projects</a><p>Residential &nbsp; / &nbsp; Pickering, ON</p></div>
   <div class="pk-title"><h1 id="project-title">${escape(project.title)}</h1>
    <div class="pk-opening"><p>Follow the high windows from the first timber partitions to the kitchen sink.</p><div class="pk-actions">${video()}<a href="#chapter-3" class="pk-quick">${svg('<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m9-5-9 5-9-5"/>',19)} 3D cutaway</a></div></div>
   </div>
  </header>
  <div class="pk-cover inset">
   <div class="pk-front">${view('room','After &nbsp; / &nbsp; Looking towards the two corner windows',90,1,true)}
    <div class="pk-mirrors" hidden></div></div>
   <div class="pk-legend" hidden>
    <div role="group" aria-label="Choose a stage of the main room" class="pk-switch">
     <button type="button" data-period="shell beam" aria-pressed="false">Before</button>
     <button type="button" data-period="tap casework" aria-pressed="false">During</button>
     <button type="button" data-period="room" aria-pressed="true">After</button>
    </div>
    <p aria-live="polite">The finished room</p>
   </div>
  </div>
  <div class="pk-content inset">
   <nav class="chapters" aria-label="Project chapters">
    ${['Before','During','3D study','After','Staging'].map((k,i)=>`<a href="#chapter-${i+1}"${i?'':' aria-current="location"'}><span>0${i+1}</span>${k}</a>`).join('')}
    <a href="#scope-title">Scope ↓</a>
   </nav>
   <section class="chapter" id="chapter-1" tabindex="-1" aria-label="Before drywall">
    ${spread('01 &nbsp; / &nbsp; Before &nbsp; · &nbsp; June 2025','Before the <em>drywall.</em>','On 16 June, the first partitions were already up. You could still see through the walls, from the stacks of lumber on the concrete floor to the narrow windows just below the joists.')}
    <div class="pk-row pk-three">${view('walk','16 June &nbsp; / &nbsp; The first walk downstairs',25,.56)}${view('shell','Lumber stacked across the living space',32,.75)}${view('studs','Light through the first doorways',32,.75)}</div>
    <div class="pk-well">
     <div>
      <p class="pk-tag">18 June &nbsp; / &nbsp; Window well</p>
      <h2>Below <em>grade.</em></h2>
      <p>From the garden, you look down into a corrugated steel well. From the room, you look up through the same opening, past the rim of the steel to the sky.</p>
      <svg viewBox="0 0 380 210" fill="none" stroke="currentColor" stroke-width="1.1" role="img" aria-label="Illustrative wall section showing daylight passing over the lip of the window well into the basement">
       <defs>
        <pattern id="pk-section" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1 1-1M0 7 7 0M6 8 8 6" opacity=".55"/></pattern>
        <pattern id="pk-soil" width="28" height="22" patternUnits="userSpaceOnUse"><path d="m3 6 2-1m4 8 3 3m12 2 2-2M17 4l2 1m0 7 2-2M2 20h2" opacity=".54"/></pattern>
       </defs>
       <path d="M9 94H98v63h64v33H9z" stroke="none" fill="url(#pk-soil)"/>
       <path d="M114 22 360 177H211L102 67Z" fill="var(--clay)" fill-opacity=".12" stroke="none"/>
       <path d="M48 18 291 182M97 11 355 179" stroke="var(--clay)" stroke-dasharray="7 4"/>
       <path d="M9 94H98m5-15v75h60M9 97h86M99 80v78h64M95 78h11M104 151l59-4M162 6v55h29V6m-30 132h30v53h-30zM195 6v38h174m-167-38v32h167M196 143v41h173m-178 7h178" stroke-width="1.6"/>
       <path d="M162 6v55h29V6M161 138h30v53h-30zM196 183h173v8H196z" fill="url(#pk-section)" stroke="none"/>
       <path d="M147 7h11v52h-11zM147 16h11m-11 11h11m-11 11h11m-11 11h11M162 62h34v6h-34zm-1 69h38v7h-38zM169 68v63m-3-63v63m5-63v63m20 7v45M222 11h26v22h-26zm52 0h26v22h-26zm52 0h26v22h-26z"/>
       <path d="M30 90v8m11-8v8m11-8v8M104 81H91m13 4h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7m7 5h-7" opacity=".68"/>
      </svg>
      <small>Window section · Illustrative</small>
     </div>
     ${view('well','Outside &nbsp; / &nbsp; The well beside the house',27)}
     ${view('reveal','Inside &nbsp; / &nbsp; A deep timber reveal',27)}
    </div>
   </section>
   <section class="chapter" id="chapter-2" tabindex="-1" aria-label="During construction">
    ${spread('02 &nbsp; / &nbsp; During &nbsp; · &nbsp; June 2025','Framing the <em>light.</em>','Up close, the window sits deep in a wall of timber and insulation. Step back and a different line comes into view. A beam runs the length of the open room, with the new partitions just beneath it.')}
    <div class="pk-row pk-three">${view('opening','The depth of the window return',32,.75)}${view('beam','The beam above the new partitions',32,.75)}${view('turn','22 June &nbsp; / &nbsp; A turn across the room',25,.56)}</div>
    ${spread('June &nbsp; / &nbsp; Plumbing','Under the <em>floor.</em>','Two supply lines turn up to meet the washer connections. Below them, the black drain bends down into the slab. The open trench reveals where the pipe branches near the doorway.')}
    <div class="pk-row pk-services">${view('supply','The washer connections between the studs',43,1.32)}${view('drain','22 June &nbsp; / &nbsp; Into the trench',20,.565)}${view('trench','The branch at the doorway',25,.75)}</div>
    ${spread('August &nbsp; / &nbsp; Bathroom','The edge of the <em>glass.</em>','In August, pale tile already lined the shower walls. A low curb marked the edge of the unfinished base. In the finished bathroom, a thin line of glass follows that curb and leaves the full depth of the shower in view.')}
    <div class="pk-row pk-progress">${view('tile','26 August &nbsp; / &nbsp; Tiled walls and open base',22,.75)}${view('return','The curb seen from the other side',22,.75)}${view('glass','After &nbsp; / &nbsp; Glass, a dark threshold and the shower column',48,1.67)}</div>
    ${spread('September &nbsp; / &nbsp; Kitchen','Below the <em>window.</em>','By September the sink and tap were in, with a space still open for the range. The white cupboards stop on either side of the window. Below it, a continuous dark line turns the corner with the counter.')}
    <div class="pk-row pk-progress">${view('tap','14 September &nbsp; / &nbsp; Fitting the sink wall',24,.81)}${view('casework','The opening for the range',24,.81)}${view('range','After &nbsp; / &nbsp; The range beneath the hood',44,1.36)}</div>
    ${elevation()}
   </section>
   ${study(glyph)}
   <section class="chapter" id="chapter-4" tabindex="-1" aria-label="After construction">
    ${spread('04 &nbsp; / &nbsp; After &nbsp; · &nbsp; Living space','The view <em>back.</em>','Stand at the stove and the floor runs uninterrupted to the far window. Turn around and the short return of the kitchen comes into view, opposite the doors to the quieter rooms.')}
    <div class="pk-row pk-wide">${view('long','From the kitchen towards the far window',45)}${view('back','Looking back towards the hall',45)}</div>
    <div class="pk-utility">
     <div><p class="pk-tag">After &nbsp; / &nbsp; Bathroom</p><h2>Laundry <em>tucked away.</em></h2>
     <p>Those two connections between the studs now sit behind the washer. The dryer fits above it, leaving a clear path from the vanity to the shower.</p></div>
     ${view('laundry','The laundry alcove',19)}${view('bath','From the shower towards the washer and dryer',45)}
    </div>
    ${spread('Bedroom windows &nbsp; / &nbsp; During and after','Two shapes of <em>daylight.</em>','One bedroom has a sliding window beside the closet. The other has the taller, single pane we saw from the garden. Look closely and you can still see the ribs of the metal well through the glass.')}
    <div class="pk-row pk-details">${view('rough','18 June &nbsp; / &nbsp; Two panes between the studs',17,.75)}${view('alcove','After &nbsp; / &nbsp; The window beside the closet',34,1.55)}${view('closet','After &nbsp; / &nbsp; A single pane above the well',37,1.65)}</div>
   </section>
   <section class="chapter" id="chapter-5" tabindex="-1" aria-label="Finished photographs and virtual staging">
    ${spread('05 &nbsp; / &nbsp; Virtual staging','Room for <em>life.</em>','A lamp beside the bed, a towel on the rail. These studies imagine how the finished rooms might feel in use. Compare each furnished view with the original photograph.')}
    <div class="pk-studies">
     ${comparison('Bedroom','bedroom','rest','A bedside lamp and an olive throw')}
     ${comparison('Vanity','basin','linen','Warm linen against the pale stone')}
    </div>
    <div class="pk-finale"><div><p class="pk-tag">Kitchen &nbsp; / &nbsp; Virtual staging</p><h2>A table <em>for two.</em></h2><p>Back at the kitchen window, the last study puts a small round table just beyond the counter, in the daylight at the end of the room.</p>
    <button type="button" data-original hidden>See the finished photograph ↗</button></div>
    ${view('table','Virtual staging &nbsp; / &nbsp; A breakfast spot beside the kitchen',51)}</div>
   </section>
   <div class="pk-end">${video('Replay the film')}<a href="#project-title">Back to top ↑</a></div>
  </div>
  ${reel(glyph,escape)}
 </article>`
}
