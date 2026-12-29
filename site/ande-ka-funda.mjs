import {roomTrace} from './ande-drawings.mjs';

export const andeHeroSizes='max(100vw, 133svh)';
const survey='Site walk',wall='Booth wall',service='Counter & passage',front='Front tables';
// These views are in viewer order. The same records also supply the film
// stills and article links, so every caption refers to a real album photograph.
const views=[
  ['first-wall',survey,'The first visit','A line drawing of a herb on the old menu wall, above a long grey bench and loose chairs.'],
  ['vestibule',survey,'Through the glass doors','The glass entrance enclosure with its pale frosted panels and the tiled floor beyond.'],
  ['room-f95ddd6d8fef',survey,'The blue passage'],
  ['room-0a4bb1e4b6ca',survey,'A booth in the aisle'],
  ['rail',survey,'The number on the rail','The small number 3 on the grey rail above the window booths during the January site visit.'],
  ['old-aisle',survey,'Looking toward the windows','The long bench and loose chairs lead to a timber divider and a sunlit storefront.'],
  ['old-counter',survey,'Behind the counter','A pale worktop faces shelving and equipment behind the original counter.'],
  ['room-5dc0875ef11a',survey,'Inside the existing kitchen'],
  ['sign',front,'Above the entrance'],
  ['new-aisle',wall,'The aisle at dusk','Grey booths along a white wall face tables beneath brass lights. The front windows look out on blue evening light.'],
  ['booth-row',wall,'Table three','A white number card and a water jug stand on the table below the yellow Ande ka Funda letters.'],
  ['room',wall,'Under the brass lights','The finished Ande ka Funda dining room with a white mural wall, grey booths, brass lights and timber ceiling fins.'],
  ['fins',wall,'The timber divider','A vertical timber screen separates a small dining nook from the booth row.'],
  ['hall',service,'From the counter','Open shelves and a menu at the counter, looking toward a wood-clad wall and the yellow passage.'],
  ['return',service,'Looking back from the booths','The corner of the service area seen between a grey booth and the dining tables.'],
  ['yellow-corner',service,'The turn','A timber-clad wall turns a corner into a yellow passage lined with framed posters.'],
  ['screen',service,'Between the posters and the screen','The yellow poster wall and open timber divider frame a narrow tiled passage.'],
  ['glimpse',service,'From the dining nook','A menu on a dining table beside the timber screen, looking out to the yellow wall and counter.'],
  ['counter',service,'At the counter','Menu screens, open cubbies and a leafy plant behind the service counter.'],
  ['tables',front,'The tables by the door','The timber ceiling runs past the service counter and the set tables to the front doors.'],
  ['window',front,'The last table','The long table at the glass entrance with brass lights and the dark timber fins overhead.']
];
const sourceSizes={
  'first-wall':[4032,3024],vestibule:[3024,4032],rail:[4032,3024],'old-aisle':[4032,3024],'old-counter':[4032,3024],
  'return':[4800,3603],fins:[2701,4800],screen:[3600,4800],glimpse:[3600,4800],window:[3600,4800]
};
function albumPhoto(view,alt) {
  const [w,h]=sourceSizes[view]||[4800,3600];
  const id='akf-'+view;
  const widths=h>w?[192,420,720,1080,1440]:[192,480,800,1280,1920];
  return {id,alt,state:'cleared',originalWidth:w,originalHeight:h,desktop:[50,50],mobile:[50,50],
    variants:widths.map(width=>({file:`assets/stories/${id}-${width}.webp`,width,
      height:Math.round(width*h/w/2)*2}))};
}

export function andeEdition(project) {
  const originals=new Map(project.photos.map(p=>[p.id,p]));
  originals.set('sign',project.archivePhoto);
  const photos=views.map(([view,chapter,caption,alt])=>({
    ...(originals.get(view)||albumPhoto(view,alt)),view,chapter,caption
  }));
  return {...project,title:'Ande ka Funda',storyLayout:'ande',storyType:'Restaurant transformation',coverId:'akf-room',photos,
    scope:'Restaurant interior refit in an existing food-service unit in Mississauga, Ontario.',
    headline:'A new name',emphasis:'above the booths.',
    narrative:'The timber ceiling, brass lights and row of booths carry through from the first site visits. The refit brings the Ande ka Funda lettering into the dining room and wraps the passage beside the counter in yellow.',
    seo:{...project.seo,title:'Ande ka Funda | Mississauga restaurant construction | Terranode',description:'Follow table three through the transformation of a Mississauga restaurant, from the January site walk to Ande ka Funda’s finished dining room.',share:'akf-room'},
    serviceEntry:project};
}

const paths={
  back:'M21 12H3m8-8-8 8 8 8',next:'M3 12h18m-8-8 8 8-8 8',down:'M12 2v20m-8-8 8 8 8-8',
  play:'M7 4v16l13-8Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',replay:'M5 6V1M5 6h5 M5 6a9 9 0 1 1-2 10',
  photos:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  trace:'M2 19 12 3l10 16H2Z M7 19h10M9 15l3-5 3 5H9ZM3 8l5-4m8 0 5 4',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',close:'M5 5l14 14M5 19 19 5',
  drag:'M8 6 2 12l6 6m8-12 6 6-6 6M2 12h20',plus:'M2.5 12h19M12 2.5v19',minus:'M2.5 12h19',orbit:'M4 16c-5-5 3-9 9-9 11 0 13 10 0 10H8m4-4-4 4 4 4',
  light:'M8 16c0-3-3-3-3-8a7 7 0 0 1 14 0c0 5-3 5-3 8H8zM9 19h6m-5 3h4',
  stack:'M2 7 12 2l10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
  reset:'M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6',photo:'M3 5H21V19H3ZM3 16 8 11 13 15 16 12 21 16M16 8h.1'
};
const icon=key=>`<svg class="ak-icon" aria-hidden="true" viewBox="0 0 24 24" fill="${['play','pause'].includes(key)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const number=i=>String(i).padStart(2,'0');
const movie='assets/stories/akf-table-three.mp4';
const beats=[
  [0,'Site','January 2024 · Site film','A booth in <em>the aisle.</em>','Just inside the doors, a single grey booth sits with its back to a table. Turn toward the windows.'],
  [4.87,'Trace','Site film · Detail','There’s <em>the three.</em>','Look to the left. The number is almost lost in the grey strip below the menu. Follow that strip into the drawing.'],
  [10.48,'Section','3D study · From site photographs','Lift <em>the ceiling.</em>','With the timber fins lifted away, you can see the space between the booths and the long row of tables. That’s the path in from the street.'],
  [15.85,'Light','3D study · From site photographs','The lights <em>come on.</em>','The old menu gives way to a frying pan and yellow letters. Table three gets a place card of its own.'],
  [20.28,'Table 3','Finished photograph','Water <em>for the table.</em>','A jug of water, a row of glasses and a little white card. There’s our number, just below the yellow letters.'],
  [24.93,'Room','Finished photograph','Pull up <em>a chair.</em>','From across the aisle you can see the whole row, from the timber screen to the little fried egg above the last booth.']
];
const corners=[
  ['hall','At the counter','From the counter, the timber wall hides most of the passage. One bright stripe gives it away.'],
  ['return','Across the aisle','From a booth, the same corner opens up. You can see the line of framed prints between the counter and the timber screen.'],
  ['yellow-corner','Around the corner','Three pools of light pick out three posters. The yellow stops where the timber boards begin.'],
  ['glimpse','Through the screen','Take the small table behind the slats. The counter comes back into view, this time framed in timber.']
];

export function andeStory(project,photos,{image,escape}) {
  const d=Object.fromEntries(photos.map(p=>[p.view,p]));
  const full=key=>d[key].variants.at(-1).file;
  const img=(key,sizes='(max-width:760px) 94vw, 48vw',priority=false)=>
    image(d[key],{sizes,priority,draggable:false}).replace('data-shot=', 'data-scene=');
  const open=(key,content,cls='')=>`<a href="${full(key)}" data-open="${key}" class="ak-open ${cls}" aria-label="Enlarge photo. ${escape(d[key].caption)}">${content}<i>${icon('full')}</i></a>`;
  const filmLink=label=>`<a class="ak-show-film" href="${movie}" data-show-film><i>${icon('play')}</i><span>${label}</span><small>00:25</small></a>`;
  const strip=(key,label,side,size)=>`<figure class="ak-photo">${open(key,img(key,size))}<figcaption><span>${label}</span>${side?`<span>${side}</span>`:''}</figcaption></figure>`;
  const galleryGroups=[...new Set(photos.map(p=>p.chapter))];
  const chapterLinks=[['site-walk','Site walk'],['table-three','Transformation'],['booth-cutaway','3D study'],['finished-room','Inside'],['gallery','Gallery']];
  const playButton=`<button data-play aria-label="Play sequence">${icon('play')}<span>Play sequence</span></button>`;
  const smallButton=(name,label,attribute)=>`<button type="button" ${attribute} aria-label="${label}" title="${label}">${icon(name)}</button>`;

  return `<article class="ak-story" id="gallery-title" aria-labelledby="project-title">
  <header class="ak-hero" aria-label="The finished dining room">
    <div class="ak-view"><div class="ak-negative">${img('room',andeHeroSizes,true)}${roomTrace()}</div></div>
    <div class="ak-above">
      <a href="projects#work">${icon('back')} All projects</a>
      <a href="#gallery">${icon('photos')} ${photos.length} photographs</a>
    </div>
    <div class="ak-hero-bottom">
      <div class="ak-hero-title"><p class="ak-label">Mississauga, Ontario <i></i> Restaurant interiors</p>
      <h1 id="project-title">${escape(project.title)}</h1></div>
      <div class="ak-hero-actions">${filmLink('Play Table Three')}
        <a class="ak-journey" href="#site-walk">${icon('down')}<span>Step inside</span></a>
        <button class="ak-trace" data-trace aria-pressed="false" hidden>${icon('trace')}<span>Trace the room</span></button>
      </div>
    </div>
  </header>
  <dialog class="ak-theatre" aria-labelledby="ak-film-title">
    <div class="ak-theatre-top"><h2 id="ak-film-title">Table <em>Three</em></h2>
      <span>Ande ka Funda &nbsp; / &nbsp; Mississauga</span>
      ${smallButton('close','Close film','data-dismiss')}</div>
    <video controls muted playsinline preload="none" aria-label="Table Three, a silent film" aria-describedby="ak-synopsis" poster="assets/stories/akf-still-0.webp" src="${movie}">
      <track kind="captions" label="English" srclang="en" src="assets/stories/akf-table-three.vtt">
    </video>
    <p id="ak-synopsis">January site footage passes into a 3D study of the booth wall. The camera returns to table three in the finished restaurant.</p>
  </dialog>
  <nav class="ak-way" aria-label="Project chapters">
    <a class="ak-way-home" href="#gallery-title">Ande ka Funda</a>
    <div>${chapterLinks.map(([key,name],i)=>`<a href="#${key}"${i?'':' aria-current="location"'}>${name}</a>`).join('')}</div>
    <a class="ak-way-film" data-show-film href="${movie}">${icon('play')} Film</a>
    <i></i>
  </nav>

  <section class="ak-section ak-survey" id="site-walk" tabindex="-1" aria-labelledby="ak-found">
    <div class="ak-intro"><div><p class="ak-label">First visits &nbsp; / &nbsp; Mississauga</p><h2 id="ak-found">Before <em>the yellow.</em></h2></div>
      <p>Mango salad. Beef noodle soup. On our first visit, you could read the names of the dishes right off the wall. A sprig of coriander climbed out of the long grey bench.</p></div>
    <div class="ak-survey-plates">
      ${strip('first-wall','The previous tenant’s menu','July 2023','(max-width:760px) 90vw, 53vw')}
      <div>${strip('room-0a4bb1e4b6ca','Inside the entrance','January 2024','(max-width:760px) 82vw, 34vw')}
        <p>By January a booth stood loose in the aisle. Beyond it, on the strip of grey that ran along the wall, we found a way to tell this room’s story. A number small enough to cover with your thumb.</p>
        <a class="ak-link" href="#table-three">Find table three ${icon('down')}</a>
      </div>
    </div>
  </section>
  <section id="table-three" class="ak-sequence" aria-label="Table Three, a scroll-through film" tabindex="-1">
    <div class="ak-pin">
      <div class="ak-film-art">
        <div class="ak-screen">
          <img class="ak-poster" src="assets/stories/akf-still-0.webp" width="1080" height="706" loading="lazy" alt="A single booth stands in the middle of the original dining room.">
          <video tabindex="-1" aria-hidden="true" preload="none" muted playsinline disablepictureinpicture data-journey="${movie}"></video>
          <a data-show-film class="ak-wide" href="${movie}" aria-label="Open film player">${icon('full')}</a>
        </div>
        <div class="ak-transport" data-js>
          ${playButton}
          <input type="range" min="0" max="599" value="0" step="1" aria-label="Move through the film">
          <span class="ak-clock">00:00 / 00:25</span>
        </div>
      </div>
      <div class="ak-script">
        <p class="ak-label ak-film-name">Table Three <i></i> <span>Short film</span></p>
        <div class="ak-cues">${beats.map(([time,label,credit,title,text],i)=>`<div data-at="${time}"${i?' hidden':''}>
          <h2>${title}</h2><p>${text}</p><small>${credit}</small></div>`).join('')}</div>
        <div class="ak-control" data-js>
          <div class="ak-steps" role="group" aria-label="Scenes">${beats.map(([,label],i)=>`<button data-cue="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</div>
          <button class="ak-link" data-next><span>Scroll to follow</span>${icon('down')}</button>
        </div>
        <noscript>${filmLink('Watch the transformation')}</noscript>
      </div>
    </div>
  </section>

  <section class="ak-section ak-workshop" id="booth-cutaway" aria-labelledby="ak-build-title" tabindex="-1">
    <div class="ak-intro"><div><p class="ak-label">The booth wall &nbsp; / &nbsp; 3D study</p>
      <h2 id="ak-build-title">What hangs <em>above us.</em></h2></div>
      <p>Look up from table three. Two things were here long before the yellow arrived. The timber fins still run across the room, and the brass arms still reach out beneath them.</p>
    </div>
    <div class="ak-board">
      <div class="ak-model" data-view="room">
        <img class="ak-static" src="assets/stories/akf-booth-study.webp" loading="lazy" alt="Three tables along the illustrated booth wall beneath a lifted bank of ceiling fins." width="1400" height="980">
        <canvas hidden tabindex="0" aria-label="Three-dimensional study of the booth wall. Drag or use arrow keys to orbit. Use plus and minus to zoom."></canvas>
        <div class="ak-model-top">
          <div class="ak-switch" role="group" aria-label="Study angle" data-js>
            <button data-angle="room" aria-pressed="true">Room</button><button data-angle="front" aria-pressed="false">Elevation</button><button data-angle="plan" aria-pressed="false">Plan</button>
          </div>
          <div class="ak-tools" data-model-ui>
            ${smallButton('minus','Zoom out','data-tool="out"')}${smallButton('plus','Zoom in','data-tool="in"')}${smallButton('reset','Reset study','data-tool="reset"')}${smallButton('full','Expand study','data-tool="expand"')}
          </div>
        </div>
        <div class="ak-model-bottom" data-model-ui><span>${icon('orbit')} Drag to rotate</span>
          <button data-light aria-pressed="true">${icon('light')} Lights</button>
          <button data-lift aria-pressed="false">${icon('stack')} Lift ceiling</button>
        </div>
      </div>
      <div class="ak-board-foot"><span>Dining room section <i></i> Three tables</span><span>Illustrated from the site photographs. Proportions are approximate.</span></div>
    </div>
    <dialog class="ak-studio" aria-label="Expanded room study"></dialog>
  </section>

  <section id="finished-room" class="ak-rooms" aria-labelledby="ak-return-title" tabindex="-1">
    <div class="ak-pass">
      <div class="ak-pass-head"><p class="ak-label">The finished room</p><h2 id="ak-return-title">A flash <em>of yolk.</em></h2></div>
      <div class="ak-walk"><div class="ak-look" data-look>
        <div class="ak-turns">${corners.map(([key],i)=>open(key,img(key,'(max-width:760px) 100vw, 61vw'),i?'ak-turn':'ak-turn is-front')).join('')}</div>
        <div class="ak-turn-aside">
          <div class="ak-number"><span data-turn-number>01</span> / ${number(corners.length)}</div>
          <div class="ak-aspects" aria-live="polite">${corners.map(([,title,copy],i)=>`<div${i?' hidden':''}><h3>${title}</h3><p>${copy}</p></div>`).join('')}</div>
          <div class="ak-turn-controls" data-js>${smallButton('back','Previous view','data-delta="-1"')}${smallButton('next','Next view','data-delta="1"')}</div>
        </div>
        <div class="ak-strip" role="group" aria-label="Walk around the counter" data-js>
          ${corners.map(([key,title],i)=>`<button aria-label="${title}" aria-pressed="${!i}">${img(key,'100px')}</button>`).join('')}
        </div>
      </div></div>
    </div>
    <div class="ak-diptych">
      <div class="ak-diptych-text"><p class="ak-label">Back to the front</p>
        <h2>Blue hour <em>at the door.</em></h2>
        <p>Follow the timber screen back to the booths. At dusk, the last light outside turns the glass blue. Inside, the wall lights leave a warm pool above each table.</p>
      </div>
      ${strip('screen','Through the passage','','(max-width:760px) 48vw, 23vw')}
      ${strip('new-aisle','The view toward the door','','(max-width:760px) 92vw, 51vw')}
    </div>
  </section>

  <section class="ak-section ak-three" id="number-three" aria-labelledby="ak-three-title">
    <div class="ak-intro"><div><p class="ak-label">A detail &nbsp; / &nbsp; Before and after</p><h2 id="ak-three-title">There you <em>are.</em></h2></div>
      <p>In January, you had to look up from your plate to find the three. Now it’s down beside the water jug. A different name on the wall, the same place to sit.</p>
    </div>
    <div class="ak-evidence">
      ${[['rail','before','On the rail','January 2024'],['room','after','Beside the jug','Ande ka Funda']].map(([key,id,title,label])=>`<figure class="ak-inspect">
        <div class="ak-proof">${open(key,img(key))}<span class="ak-pip" aria-hidden="true"></span><span class="ak-rule" aria-hidden="true"></span>
          <button class="ak-lens" data-detail="${id}" aria-label="${title}. Toggle close-up" aria-pressed="true">
            <img src="assets/stories/akf-three-${id}.webp" width="${id==='before'?230:280}" height="${id==='before'?230:280}" alt="${id==='before'?'A small 3 on the rail.':'Table card 3 beside the water jug.'}" loading="lazy">
          </button></div><figcaption><span>${title}</span><span>${label}</span></figcaption>
        </figure>`).join('')}
    </div>
  </section>
  <section class="ak-section ak-archive" id="gallery" aria-labelledby="ak-album-heading" tabindex="-1">
    <div class="ak-shelf"><div><p class="ak-label">Project album</p><h2 id="ak-album-heading">The whole <em>walk.</em></h2></div>
      <div role="group" aria-label="Photograph selection" class="ak-filters" data-js>
        ${['Highlights','All',...galleryGroups].map((name,i)=>`<button data-select="${escape(name)}" aria-pressed="${!i}">${name} <sup>${i===0?8:i===1?photos.length:photos.filter(p=>p.chapter===name).length}</sup></button>`).join('')}
      </div>
    </div>
    <div class="ak-gallery">
      ${photos.map((p,i)=>`<figure id="photo-${p.id}" data-key="${p.view}" data-collection="${escape(p.chapter)}">
        <a data-large data-stage="${escape(p.chapter)}" href="${full(p.view)}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes:'(max-width:760px) 48vw, 24vw',draggable:false})}<i>${icon('full')}</i></a>
        <figcaption><span>${escape(p.caption)}</span><span class="sr" data-caption>${escape(project.location)}</span><span data-medium class="sr">${escape(p.caption)}</span></figcaption>
      </figure>`).join('')}
    </div>
    <div class="ak-more" data-js><span role="status" data-count></span><button class="ak-link" data-show-all>All ${photos.length} photographs ${icon('plus')}</button></div>
  </section>

  <div class="ak-final">
    ${open('window',img('window','(max-width:760px) 100vw, 47vw'))}
    <div><p class="ak-label">Ande ka Funda &nbsp; / &nbsp; Mississauga</p><h2>A table <em>for you.</em></h2>
      <p>The aisle is clear. The glasses are out. Coming in from the street, you can take a seat by the window or walk a little further, past table two. You know the way.</p>
      ${filmLink('Replay Table Three')}</div>
  </div>
  </article>`;
}
