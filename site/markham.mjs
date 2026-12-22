import {frontTrace,bayStudy} from './alai-drawings.mjs';

const glyphs={
  back:'M21 12H3m8-8-8 8 8 8',arrow:'M3 12h18m-8-8 8 8-8 8',down:'M12 2v20m-8-8 8 8 8-8',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  cube:'M2.7 6.7 12 1.5l9.3 5.2v10.6L12 22.5l-9.3-5.2zM3 7l9 5 9-5m-9 5v10M7.6 4.35l9.2 5.12v4.6',
  reel:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',x:'M5 5l14 14M5 19 19 5',
  trace:'M1 20h22M2 9l10-6 10 6H2Zm2 2h16M5 12v6m4-6v6m6-6v6m4-6v6',
  drag:'M8 5 2 11l6 6m8-12 6 6-6 6', plus:'M5 12h14M12 5v14',minus:'M5 12h14',reset:'M3 5v6h6M4 10a8.5 8.5 0 1 1 2 8',
  play:'M7 4v16l13-8Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',orbit:'M5 16c-6-2-5-8 7-8s16 7 1 8m2-3-3 3 3 3M10 4h4'
};
const ico=name=>`<svg class="at-icon" aria-hidden="true" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round"><path d="${glyphs[name]}"/></svg>`;
const num=i=>String(i).padStart(2,'0');
const chapters=[['house','House'],['crane','Lift'],['atrium','Atrium'],['inside','Inside'],['gallery','Gallery']];
const library=[
 ['film','The gable lift',32,'alai-lift','boom','A timber roof rises off the ground, swings across the garden and comes to rest above the glass. The final view looks up from the atrium.'],
 ['framing','Within the frame',6,'markham-framing','framing','Looking up through the rafters before the crane takes the weight.'],
 ['lift','Above the glass',6,'markham-lift','lift','The crane holds the roof clear of the triangular glass at the top of the windows.'],
 ['junction','The junction',6,'markham-junction','junction','The camera looks along the meeting point of the timber canopy and glass roof.'],
 ['protection','The stair hall',9,'markham-protection','protection','A path through the hall and up the stair, with the treads and curved railing wrapped for the work.']
];
const stages=[
 ['original','Original','excavation','A narrow glass gable caps three tall windows. Two doors open to the garden, one on each side.'],
 ['frame','Frame','hook','The crew built the canopy on the ground. The ridge, rafters and wide lower edge travelled together.'],
 ['flying','Lift','under','The crane carried the whole frame above the windows. Choose Rafters to look through the underside.'],
 ['placed','Set','junction','The new timber triangle projects beyond the smaller glass one. Look along the ridge to see where they meet.'],
 ['clad','November','canopy','Dark trim follows the new roof. The door has moved to the centre and temporary supports still stand on the landing.']
];
export function markhamStory(project,photos,{image,escape}){
 const d=Object.fromEntries(photos.map(p=>[p.view,p]));
 const full=k=>d[k].variants.at(-1).file;
 const img=(k,sizes='(max-width:720px) 100vw, 47vw',priority=false)=>image(d[k],{sizes,priority,draggable:false}).replace('data-shot=','data-scene=');
 const link=(k,body,title=d[k].title,cls='')=>`<a class="at-open ${cls}" data-open="${k}" href="${full(k)}" aria-label="Enlarge ${escape(title)}">${body}</a>`;
 const photo=(k,label=d[k].title,side=d[k].chapter.split(' · ')[1],size)=>`<figure class="at-print" data-art="${k}">${link(k,img(k,size)+`<span>${ico('full')}</span>`)}<figcaption><b>${escape(label)}</b><span>${escape(side)}</span></figcaption></figure>`;
 const filmLink=(text='Play film',key='film')=>`<a class="at-film-link" data-watch="${key}" href="assets/stories/${library.find(f=>f[0]===key)[3]}.mp4"><i>${ico('play')}</i>${text}</a>`;
 const mode=(name,values,active=0,cls='')=>`<div class="at-choices ${cls}" data-ui role="group" aria-label="${name[1]}">${values.map((k,i)=>`<button data-${name[0]}="${i}" aria-pressed="${i===active}">${k}</button>`).join('')}</div>`;
 const lead=(label,h,p)=>`<div class="at-lead"><div><p class="at-meta">${label}</p><h2>${h}</h2></div><p>${p}</p></div>`;
 const split=(key,a,b,pct,l,r)=>`<div class="at-compare" data-comparison="${key}">
    <div class="at-match" style="--pos:${pct}%">${img(b)}<div class="at-first">${img(a)}</div><i>${ico('drag')}</i>
    <input type="range" min="0" max="100" value="${pct}" aria-label="Reveal more of the ${l} view"></div>
    <div class="at-dates">${link(a,l+' '+ico('full'))}${link(b,r+' '+ico('full'))}</div>
   </div>`;
 const heroSource=d.approach.variants.map(v=>v.file+' '+v.width+'w').join(', ');
 const groups=[...new Set(photos.map(p=>p.group))];
 return `<article class="alai" id="gallery-title" aria-labelledby="project-title">
 <section class="at-hero" aria-label="Alai Node I from the street">
  <div class="at-cover">
    <div class="at-original"><picture><source media="(max-aspect-ratio: 4/5)" srcset="${heroSource}" sizes="max(100vw,75svh)">${img('front','max(100vw,134svh)',true)}</picture>
    ${frontTrace()}${frontTrace(true)}</div>
  </div>
  <div class="at-top"><a class="return" href="projects">${ico('back')} All projects</a><a class="at-index" href="#gallery">${ico('reel')} ${photos.length} images</a></div>
  <div class="at-banner"><p class="at-meta">Markham, Ontario <span></span> Residential</p><h1 id="project-title">${escape(project.title)}</h1></div>
  <div class="at-keys">
   ${filmLink('Play film <small>00:32</small>')}
   <a href="#crane"><i>${ico('cube')}</i>Follow the lift</a>
   <a href="#house"><i>${ico('down')}</i>The story</a>
   <button data-ui data-trace aria-pressed="false">${ico('trace')}<span>Trace façade</span></button>
  </div>
 </section>
 <dialog class="at-theatre" aria-label="Alai Node I films">
   <button class="at-close" aria-label="Close film">${ico('x')}</button>
   <div class="at-player">${library.map(([key,title,duration,file,k])=>`<video ${key==='film'?'':'hidden '}controls muted playsinline preload="none" data-screen="${key}" aria-label="${title}" aria-describedby="at-synopsis" data-seconds="${duration}" poster="${full(k)}" src="assets/stories/${file}.mp4"></video>`).join('')}</div>
   <div class="at-programme"><p class="at-meta">Alai Node I &nbsp; / &nbsp; On site</p><h2>The gable <em>lift.</em></h2>
    <p id="at-synopsis">${library[0][5]}</p>
    <div class="at-playlist">${library.map(([key,title,length,,,desc],i)=>`<button data-film="${key}" aria-pressed="${!i}" data-summary="${desc}"><span>${ico('play')}${title}</span> <span>00:${num(length)}</span></button>`).join('')}</div>
    <p class="at-note">Silent site films · The main film condenses the lift and later visits.</p>
   </div>
 </dialog>
 <nav class="at-nav" aria-label="Story chapters">${chapters.map(([id,title],i)=>`<a href="#${id}"><span>${num(i+1)}</span>${title}</a>`).join('')}<i></i></nav>
 <section class="at-section at-home" id="house" tabindex="-1">
  ${lead('01 &nbsp; / &nbsp; The house','Two sides of <em>one house.</em>','Four columns frame the front doors beneath a triangular pediment. Walk around to the garden and the triangle appears again, this time in glass. Below it, two narrow doors opened onto the garden.')}
  <div class="at-sides">${photo('columns','The front portico','Street side','(max-width:760px) 92vw, 55vw')}${photo('atrium','Under the glass','Garden side')}</div>
   <div class="at-steps"><div><p class="at-meta">Lower entrance</p><h3>A separate <em>way in.</em></h3>
   <p>Two entrances took shape at different levels. At the side of the house we cast a stair between the brick wall and a new retaining wall. It leads down to the lower floor.</p></div>
    ${['forms','stair','walkout'].map((k,i)=>photo(k,['Formwork','Concrete','Finished walkout'][i])).join('')}</div>
  <div class="at-origins">
   <div><p class="at-meta">June to September &nbsp; / &nbsp; 2026</p><h3>Before the roof, <em>the landing.</em></h3>
    <p>Back at the atrium, the old steps ran sideways along the garden wall. We opened the ground below the windows, braced the forms and cast a wider porch. That gave the new entrance room for a flight of steps facing the lawn.</p>
    <a class="text-link" href="#crane">Follow the gable into place ${ico('down')}</a></div>
   <div>${photo('excavation','The original openings','28 Jun 2026','(max-width:760px) 95vw, 52vw')}</div>
  </div>
  <div class="at-trio">${['steel','formwork','wall'].map(k=>photo(k)).join('')}</div>
 </section>
 <section class="at-dark at-flight" id="crane" tabindex="-1" aria-label="The gable lift">
  <div class="af-pin">
   <div class="af-art" aria-hidden="true">
    <div class="af-grid"></div>
    <div class="af-plate">
     <img width="864" height="1536" src="assets/stories/alai-swing.webp" loading="lazy" alt="">
     <video muted playsinline preload="none" disablepictureinpicture data-flight="assets/stories/alai-flight.mp4" tabindex="-1"></video>
     <img width="864" height="1536" class="af-lock" src="assets/stories/alai-ridge.webp" loading="lazy" alt="">
    </div>
    <div class="af-print"><img width="1240" height="980" loading="lazy" alt="" src="assets/stories/alai-model-flying.webp"></div>
    <canvas class="af-gl"></canvas>
    <svg class="af-lines" viewBox="0 0 540 960" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
     <g stroke-width=".55" opacity=".7">
      <path pathLength="1" d="M101 300 384 246 M240 185 253 316 M224 344 279 312 335 345"/>
      <path pathLength="1" d="M163 287 252 194 327 254 M252 194 252 161"/>
     </g>
     <g stroke-width="1.2">
      <path pathLength="1" d="M159 289 241 224 332 255 346 300 199 323 159 289 332 255"/>
      <path pathLength="1" d="M160 292 332 260 M170 301 334 269 M184 311 340 284 M194 319 345 296"/>
     </g>
    </svg>
    <div class="af-garden">${img('canopy','(max-width:740px) 100vw, 58vw')}</div>
    <div class="af-credit"><i></i><span>Site footage · 2 Oct 2026</span></div>
   </div>
   <div class="af-notes">
    <div class="af-head"><span class="at-meta">02 &nbsp; / &nbsp; The lift</span>
     <a href="#lift">Explore the model ${ico('down')}</a></div>
    <div class="af-titles">
     <div><h2>The day the roof <em>left the ground.</em></h2><p>We built the timber gable on the ground. The crane carried it over the fence in one piece.</p></div>
     <div><h2>Between <em>two ridges.</em></h2><p>Look for the sliver of sky between the timber and the glass. The new roof has to clear the old one.</p></div>
     <div><h2>Down over <em>the glass.</em></h2><p>As the crane lowers the frame, the eaves reach past the windows to shelter the landing.</p></div>
     <div><h2>Under <em>the new eaves.</em></h2><p>The new canopy shelters the landing and leaves the glass ridge above the atrium open to daylight. Two timber props were still in place in November.</p></div>
    </div>
    <div class="af-footer">
     <div class="af-steps" role="group" aria-label="Go to a moment in the lift">
      ${['Crane','Trace','Set','Canopy'].map((s,i)=>`<button data-cue="${i}" aria-pressed="${!i}"><i></i>${s}</button>`).join('')}
     </div>
     <div class="af-actions">
      <button data-fly><i>${ico('play')}</i><span>Play sequence</span></button>
      <a class="af-direct" data-watch="film" href="assets/stories/alai-lift.mp4">Site film <span>00:32</span></a>
      <button data-forward>${ico('down')}<span>Scroll to lift</span></button>
     </div>
    </div>
    <p class="sr">Scroll or select a stage to follow the crane footage into a 3D reconstruction and see the garden canopy in November. The lift path and dimensions are approximate.</p>
   </div>
  </div>
 </section>
 <section id="lift" class="at-section at-lab" tabindex="-1">
   <div class="at-lab-heading"><div><p class="at-meta">Assembly &nbsp; / &nbsp; 3D study</p><h2>Timber <em>over glass.</em></h2></div>
    ${mode(['step','Construction sequence'],stages.map(s=>s[1]),2)}</div>
   <div class="at-scene">
    <div class="at-board">
     <div class="at-render"><img class="at-poster" width="1240" height="980" loading="lazy" alt="Timber canopy suspended over the garden windows." src="assets/stories/alai-model-flying.webp"><canvas hidden aria-label="Rotate the gable with the arrow keys. Press plus or minus to zoom." tabindex="0"></canvas></div>
     <div class="at-camera" data-live>${mode(['angle','View the roof'],['Orbit','Front','Rafters'])}</div>
     <div data-live class="at-tools">${[['minus','Zoom out'],['plus','Zoom in'],['reset','Reset angle'],['full','Expand model']].map(([k,t])=>`<button aria-label="${t}" data-command="${k}">${ico(k)}</button>`).join('')}</div>
     <span class="at-hint" data-live>${ico('orbit')} Drag to rotate</span>
    </div>
    <aside class="at-observe">
      ${stages.map(([,title,k,note],i)=>`<div data-evidence="${i}" ${i===2?'':'hidden'}>${photo(k,title+' · Site view',d[k].chapter.split(' · ')[1],'(max-width:740px) 50vw, 29vw')}<p>${note}</p></div>`).join('')}
      <p class="at-note">Illustrative reconstruction from site photographs. The crane path and proportions are approximate.</p>
    </aside>
    <div class="at-scrub" data-live><button data-run>${ico('play')}<span>Play lift</span></button><label><input type="range" min="0" max="1000" value="560" aria-label="Construction sequence">
     <span><b>Existing</b><b>On the ground</b><b>In flight</b><b>In place</b></span></label></div>
   </div>
 </section>
  <div class="at-stills at-dark">${[['hook','Rigged on the ground'],['under','Clear of the windows'],['lift','Over the glass'],['junction','At the junction']].map(([k,t],i)=>photo(k,t,num(i+1),'(max-width:760px) 46vw, 25vw')).join('')}</div>
 <section id="atrium" tabindex="-1" class="at-section at-bays">
   ${lead('03 &nbsp; / &nbsp; The garden entrance','From the steps <em>to the atrium.</em>','The new stone steps lead straight to the centre of the glass wall. Where there was a window, a door now opens into the atrium. Windows take the place of the two old doors.')}
   <div class="at-elevations">
    ${photo('landing','The stone steps','24 Nov 2026','(max-width:760px) 96vw, 30vw')}
    <div class="at-elevation">
     <div class="at-diagram">${[false,true].map((after,i)=>`<div data-revision="${i}" ${after?'':'hidden'}>${bayStudy(after)}<span>${after?'Central door with sidelight':'Two flanking doors'}</span></div>`).join('')}</div>
     ${mode(['drawing','Garden elevation'],['Original','Revised'],1)}
     <p class="at-note">Garden elevation · Diagrammatic, not to scale</p>
    </div>
    <div class="at-study">${split('inside','atrium','winter',48,'April','November')}<p class="at-note">Drag to compare the April photograph with a frame from the November walkthrough.</p></div>
   </div>
 </section>` + inside();

 function inside(){
 const visits=[['kitchen','April','The dark island is already in the room. Open cabinet boxes fill the foreground.'],['install','Panels','A white grid fills the spaces around the hood and runs behind the sink. The island still has a plywood top.'],['test','First light','By July, light reaches the curved edge of the island. Tools and packing material are still on the floor.'],['complete','December','Three glass pendants pick up the amber glow. The veins in the stone continue around the corner to the sink.']];
 return `<section class="at-dark at-interior" id="inside" tabindex="-1">
   <div class="at-section">
    ${lead('04 &nbsp; / &nbsp; Inside','Past <em>the stairs.</em>','From the stair hall you can see all the way back to the garden. We wrapped the rail and covered the floors along the route through the dining room. In the kitchen, the first lighting panels were going in.')}
    <div class="at-interior-views">${photo('hall','The view to the garden')}${photo('align','Across the opening')}${photo('covered','The dining room')}</div>
    ${filmLink('Walk through the hall <small>00:09</small>','protection')}
   </div>
   <div class="at-stone" id="kitchen" tabindex="-1">
    <div class="at-kitchen-photo">${visits.map(([k],i)=>`<div data-visit="${i}" ${i===3?'':'hidden'}>${link(k,img(k,'(max-width:760px) 100vw, 56vw')+`<span>${ico('full')}</span>`)}</div>`).join('')}</div>
    <div class="at-kitchen-copy"><p class="at-meta">Kitchen &nbsp; / &nbsp; April to December</p><h2>Light through <em>stone.</em></h2>
     <p>Daylight fills the atrium from above. In the kitchen, light comes through the stone itself. We carried the backlight along two walls and out to the curved edge of the island.</p>
     ${mode(['moment','Kitchen transformation'],visits.map(v=>v[1]),3)}
     <div aria-live="polite">${visits.map(([k,,copy],i)=>`<p data-stage-note="${i}" ${i===3?'':'hidden'}><b>${d[k].chapter.split(' · ')[1]}</b>${copy}</p>`).join('')}</div>
    </div>
   </div>
 </section>
 <section id="island" class="at-section at-island" tabindex="-1">
  <div class="at-desk">
   <div class="at-object"><canvas hidden tabindex="0" aria-label="Interactive model of the illuminated island. Drag or press arrow keys to rotate."></canvas>
    <a href="assets/atelier/markham-kitchen-1536.webp" class="at-axo" aria-label="Open the kitchen study"><img loading="lazy" src="assets/atelier/markham-kitchen-860.webp" srcset="assets/atelier/markham-kitchen-540.webp 540w, assets/atelier/markham-kitchen-860.webp 860w, assets/atelier/markham-kitchen-1536.webp 1536w" sizes="(max-width:760px) 100vw, 54vw" width="1536" height="1024" alt="Axonometric kitchen study showing the curved island parallel to the shorter return."></a>
    <button data-spin data-island-ui aria-label="Reset island">${ico('reset')}</button>
    <span data-island-ui class="at-hint">${ico('orbit')} Drag to rotate</span>
   </div>
   <div><p class="at-meta">Detail &nbsp; / &nbsp; 3D study</p><h2>Inside <em>the island.</em></h2><p>A thin lighting panel sits between the dark wood and the stone. Lift the top and switch off the light to see what sits below the surface.</p>
    <div class="at-switches" data-island-controls>
     <button role="switch" data-glow aria-checked="true">Backlight<i></i></button><button role="switch" data-layers aria-checked="true">Separate layers<i></i></button>
    </div>
    <button data-axo class="text-link" hidden>${ico('trace')} <span>See the kitchen drawing</span></button>
    <p class="at-note">A study of the assembly, based on site photographs.</p></div>
  </div>
  <div class="at-trio">${photo('grid','The lighting panel')}${photo('edge','The stone edge')}${photo('room','The finished island')}</div>
 </section>
 <section class="at-section at-book" id="gallery" tabindex="-1">
   <p class="at-meta">05 &nbsp; / &nbsp; Project archive</p>
   <div class="at-shelf"><h2>The house <em>in detail.</em></h2><span>${photos.length} images &nbsp; / &nbsp; April to December 2026</span></div>
   <div class="at-filters" role="group" aria-label="Browse the project images" data-ui>
   ${['Highlights','All',...groups].map((label,i)=>`<button data-group="${label}" aria-pressed="${!i}">${label}<sup>${i===0?8:i===1?photos.length:photos.filter(p=>p.group===label).length}</sup></button>`).join('')}
   </div>
   <div class="at-grid">
    ${photos.map(({view:k,id,title,chapter,group},i)=>`<figure id="photo-${id}" data-key="${k}" data-shelf="${group}">
     <a data-large data-stage="${escape(chapter)}" href="${full(k)}" aria-label="Enlarge ${escape(chapter)}">${image(d[k],{sizes:'(max-width: 720px) 65vw, (max-width: 1050px) 31vw, 23vw',draggable:false})}<span>${ico('full')}</span></a>
     <figcaption><b>${num(i+1)}</b><span data-name>${escape(title)}</span><span class="sr" data-medium>${escape(chapter)}</span><span class="sr" data-caption>Markham, Ontario</span></figcaption></figure>`).join('')}
   </div>
   <div class="at-count" data-ui><span data-count aria-live="polite"></span><button data-all class="text-link">All ${photos.length} images</button></div>
 </section>
 <div class="at-finale">${link('approach',img('approach','(max-aspect-ratio:4/5) 100vw, 55vw')+`<span>${ico('full')}</span>`)}<div><p class="at-meta">From the front steps</p><h2>A line to <em>the garden.</em></h2><p>Start at the double doors. Follow the hall past the stair to the tall glass at the back. What used to be a window at the end of that view is now the way out.</p>
 <p class="at-sign">${escape(project.role)}<br>Markham, Ontario</p><a href="#gallery-title" class="text-link">Back to the front ${ico('arrow')}</a></div></div>
 </article>`;
 }
}
