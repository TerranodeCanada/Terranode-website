import {readFileSync} from 'node:fs';

const sizes=JSON.parse(readFileSync(new URL('./bluegrass-photos.json',import.meta.url),'utf8'));
export const bluegrassHeroSizes='max(100vw, 134svh)';
const url='assets/stories/bluegrass/';
const basement='Basement',entry='Walkout',room='Garden room',outside='Exterior';
const photos=[
  ['side',entry,'Before the stair','Grass, the condenser and two tall windows beside the brick side wall.'],
  ['strip',basement,'Taking down the old partitions','A ladder, pieces of wallboard, insulation and timber on the original tiled basement floor.'],
  ['rooms',basement,'The old partitions','An open doorway, a broom and old square tiles in the basement.'],
  ['studs',basement,'Down to the studs','An old door leans against a partition. The open wall exposes pipes beside the bathroom.'],
  ['patch',basement,'Closing the partition','The new drywall partition has its joints taped beside the old tiled floor.'],
  ['cut',entry,'Two cuts in the wall','An excavation at the side of the house exposes two rectangular cuts through the foundation.'],
  ['light',entry,'The first light','Rubble covers the tile. A new opening next to the window looks straight into the excavation.'],
  ['door',entry,'The glazed door','A white door with a grid of small panes looks out on the timber forms.'],
  ['landing',entry,'At the threshold','Steel bars cross the floor of the landing beyond the new door.'],
  ['rise',entry,'Looking up','A flight of timber riser boards seen from below against the sky.'],
  ['steel',entry,'Along the edge','Black reinforcement and white pipe beside the timber stair forms.'],
  ['forms',entry,'Looking down',1],
  ['island',basement,'The view back to the door','A white island sits between the kitchen and the glazed door, with tools still on the worktop.'],
  ['closet',basement,'Fitted to the slope','White cupboard doors and open shelves fit under a sloping ceiling above a wood-toned floor.'],
  ['shower',basement,'A rounded corner','A curved black-framed shower beside a timber vanity in the basement bathroom.'],
  ['floor',basement,'Under the window','A pale plank floor runs to the wall beneath a high basement window.'],
  ['old',outside,'The earlier roof',0],
  ['shell',room,'Inside the original room','The first room with its lining removed, exposing dark timber and insulation next to a window.'],
  ['yard',outside,'Down to the earth','The old room has been removed, leaving the brick, a boarded opening and a patch of bare ground.'],
  ['deck',room,'A new platform','Sheets of wood lay out the floor between the fence and the corner of the brick house.'],
  ['hammer',room,'At the sill','A red-handled hammer sits beside new studs and floor joists at the edge of the addition.'],
  ['rafters',room,'Where the sky will stay','Daylight comes through the first rafters over the new floor joists. A rectangular opening interrupts them.'],
  ['raising',outside,'The pitch takes shape','The new wall rises toward the brick gable beneath a cloudy sky.'],
  ['night',outside,'After dark','A work lamp catches the line of open rafters after dark.'],
  ['opening',room,'Where brick meets timber','The brick corner of the house is exposed inside the new timber frame.'],
  ['timber',room,'November 12',3],
  ['cover',outside,'Closing the wall',2],
  ['pink',room,'November 15',4],
  ['tape',room,'Red tape','Red tape traces the joints and the edges of the glazing over pink insulation.'],
  ['roof',room,'The skylight','Daylight through a rectangular skylight above the insulated room and exposed brick.'],
  ['skin',outside,'Charcoal cladding','Horizontal charcoal siding and white trim wrap the new addition.'],
  ['dusk',outside,'At dusk','Light spills onto the deck from the sliding door under the dark sloping roof.'],
  ['board',room,'Around the skylight',5],
  ['plaster',room,'Back to the opening','Pale joint compound traces the seams above the sliding door and window.'],
  ['render',outside,'The garden elevation',6],
  ['garden',outside,'The garden in May','Photograph of the completed sloping roof and charcoal extension beside the brick gable, with two chairs and a tree on the terrace.']
];
export function bluegrassEdition(project){
  const entries=photos.map(([key,chapter,caption,alt])=>{
    const name='bg-'+key;
    const meta=typeof alt==='number'?project.photos[alt]:(()=>{
      const [originalWidth,originalHeight,...versions]=sizes[key];
      return {id:name,alt,state:'cleared',originalWidth,originalHeight,desktop:[50,50],mobile:[47,50],
        variants:versions.map(([width,height])=>({file:url+key+'-'+width+'.webp',width,height}))};
    })();
    return {...meta,key,chapter,caption};
  });
  return {...project,storyLayout:'bluegrass',kind:'Extension and basement renovation',
    photos:entries,coverId:'bg-garden',archiveId:'bg-garden',serviceEntry:project,
    scope:'Rear extension, roof and wall framing, insulation, cladding, exterior stair formwork and basement renovation.',
    headline:'Two ways',emphasis:'into the house.',
    narrative:'At the side of the house, a flight of steps leads down to a glazed door. In the garden room, daylight reaches the old brick wall through a new skylight.',
    seo:{...project.seo,title:'Bluegrass Node | Mississauga home addition & basement | Terranode',share:'bg-garden',
      description:'Explore a garden room and basement renovation in Mississauga. Follow the sloping roof and the new basement walkout from construction photographs into a 3D cutaway.'}};
}

// Coordinates sampled from the two March 7 photographs. Both drawings
// count from the landing up, so the same board lights up in both views.
const sightlines={
  forms:{size:'0 0 668 890', lines:[
    [174,513,328,495],[177,529,345,506],[177,547,365,521],[178,571,389,541],
    [179,603,420,562],[185,640,460,594],[189,694,504,633],[193,760,552,681]
  ]},
  rise:{size:'0 0 645 860',lines:[
    [79,762,427,681],[84,605,400,575],[95,493,375,496],[102,408,355,428],
    [111,338,339,375],[120,285,325,329],[119,243,311,290],[125,210,306,256]
  ]}
};
function trace(key){
  const {size,lines}=sightlines[key];
  return `<svg class="bg-trace" viewBox="${size}" preserveAspectRatio="none" aria-hidden="true">
    ${lines.map(([x,y,u,v],i)=>`<g style="--i:${i}">
      <path d="M${x} ${y}L${u} ${v}" pathLength="1" />
      <circle cx="${x}" cy="${y}" r="4.7"/><circle cx="${u}" cy="${v}" r="4.7"/>
    </g>`).join('')}
  </svg>`;
}

const icons={
  back:'M21 12H3M11 4l-8 8 8 8',next:'M3 12h18m-8-8 8 8-8 8',down:'M12 2v20m-8-8 8 8 8-8',play:'M7 4v16l13-8Z',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M5 5l14 14M5 19 19 5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',reset:'M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6',
  orbit:'M4 16c-5-5 3-9 9-9 11 0 13 10 0 10H8m4-4-4 4 4 4',
  cube:'M2 7l10-5 10 5v10l-10 5-10-5Zm0 0 10 5 10-5M12 12v10'
};
const icon=i=>`<svg class="bg-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" fill="${i==='play'?'currentColor':'none'}"><path d="${icons[i]}"/></svg>`;
const button=(name,label,attrs)=>`<button type="button" title="${label}" aria-label="${label}" ${attrs}>${icon(name)}</button>`;
const n=i=>String(i).padStart(2,'0');
const beats=[
  [0,0,0,'Garden','Site photograph · May 2026','Two ways <em>in.</em>','You can see one entrance from the garden. To find the other, follow the brick wall around the corner.'],
  [84,136,1,'Elevation','3D study · Rear elevation','Two ways <em>in.</em>','One entrance faces the garden. To find the other, follow the brick wall around the corner.'],
  [151,222,2,'Roof','3D study · Extension','Under <em>the roof.</em>','Lift the charcoal skin. A rectangle interrupts the rhythm of the rafters. That gap becomes the skylight.'],
  [273,302,3,'Corner','3D study · Side wall','Around <em>the corner.</em>','The roof settles back onto the frame. Follow the paving to the side of the house, where the ground changes level.'],
  [339,388,4,'Basement','Illustrative section · Lower level','Below <em>the garden.</em>','The stair runs beside the foundation. At the bottom, a landing gives the door and the window beside it a view outside.'],
  [436,485,6,'Stair','3D study · Formwork','A flight <em>in timber.</em>','Each board marks the face of a step. Look down the flight and the drawing gives way to the timber on site.'],
  [524,556,7,'Landing','Site photographs · March 2024','At the <em>threshold.</em>','The boards are still in place. Through the small panes in the door you can see the same timber from the other side.'],
  [628,739,9,'Inside','Site photograph · October 2024','Look <em>back.</em>','Beyond the island you can still see the door, the window and a sliver of daylight. A drill is still on the counter.']
];
const chapters=[['basement','Basement'],['extension','Extension'],['study','3D study'],['album','Album']];
const rooms=[
  ['island','Look past the island.','Behind the drill on the worktop is the strip of daylight we saw from outside. The view is now from the other end of the room.'],
  ['closet','A sloping corner.','The cupboards finish with open shelves. On the right, the uppermost shelf follows the angle of the ceiling.'],
  ['shower','Room to turn.','A curved screen rounds off the shower at the entrance to the bathroom. Its black frame stands out against the pale walls.'],
  ['floor','At floor level.','The square tiles from the first visit have gone. Long, pale boards now run the length of the room beneath a high window.']
];
const angles=[['Garden','A sliding door beside a divided window.','garden',0],['Roof','The skylight opening between the rafters.','rafters',2],['Basement','The island, storage and passage to the door.','island',4],['Stair','A landing between the steps and the glass.','forms',6]];
const groups=['Highlights','All',basement,entry,room,outside];
const picks=['light','forms','island','closet','old','yard','rafters','timber','pink','board','dusk','garden'];
export function bluegrassStory(project,entries,{image,escape}){
  const d=Object.fromEntries(entries.map(p=>[p.key,p]));
  const img=(key,size='(max-width:760px) 92vw, 47vw',priority=false)=>image(d[key],{sizes:size,priority,draggable:false}).replace('data-shot=', 'data-plate=');
  const src=k=>d[k].variants.at(-1).file;
  const open=(key,sizes,classes='')=>`<a href="${src(key)}" class="bg-photo ${classes}" data-open="${key}" aria-label="Enlarge. ${escape(d[key].caption)}">${img(key,sizes)}${key in sightlines?trace(key):''}<i>${icon('expand')}</i></a>`;
  const plate=(key,title,side='',sizes)=>`<figure>${open(key,sizes)}<figcaption><span>${title}</span><span>${side}</span></figcaption></figure>`;
  const film=(id,label,classes='')=>`<a class="bg-play ${classes}" href="${url+id}.mp4" data-film="${id}"><i>${icon('play')}</i><span>${label}</span><small>00:${id==='two-doors'?'31':'08'}</small></a>`;
  const visit=`<a class="bg-begin" href="#elevation" data-begin>${icon('down')} <span>Scroll to open the house</span></a>`;
  const marker=(id,title)=>`<p class="bg-label"><b>${id}</b> ${title}</p>`;
  const thumb=(k,cls)=>`<img class="${cls}" loading="lazy" width="${d[k].originalWidth}" height="${d[k].originalHeight}" src="${d[k].variants[0].file}" alt="">`;
  const scrub=(total,title)=>`<div class="bg-rail">
        <input type="range" min="0" max="${total}" step="1" value="0" aria-label="Scrub ${title}"><output>00:00</output></div>`;

  return `<article id="gallery-title" class="bg" aria-labelledby="project-title">
    <header class="bg-take" id="two-ways" data-sequence="two-doors">
      <div class="bg-stage">
        <div class="bg-face">
          <div class="bg-media">${img('garden',bluegrassHeroSizes,true)}
            <img class="bg-poster" alt="" width="1080" height="810" hidden>
            <video muted playsinline preload="none" tabindex="-1" aria-hidden="true" disablepictureinpicture></video>
          </div>
        </div>
        <div class="bg-home">
          <div class="bg-marks"><a class="bg-return" href="projects#work">${icon('back')} All projects</a><a href="#album">${icon('grid')} Project album</a></div>
          <div class="bg-title"><p class="bg-label">Mississauga, Ontario <i></i> Extension &amp; basement</p>
            <h1 id="project-title">${escape(project.title)}</h1>
            <div class="bg-actions">${film('two-doors','Play Two ways in')}${visit}<a href="#study">${icon('cube')} <span>Explore in 3D</span></a></div>
          </div>
        </div>
        <div class="bg-film-copy" id="elevation">
          <div class="bg-head"><a href="#two-ways">Bluegrass <em>Node</em></a>
            <a class="bg-skip" href="#basement">Site story ${icon('down')}</a>
          </div>
          <div class="bg-notes">
            <div class="bg-cues">${beats.map(([at,seek,still,key,detail,heading,text],i)=>`<div data-start="${at}" data-go="${seek}" data-still="${still}"${i?' hidden':''}>
              ${marker(n(i+1),detail)}<h2>${heading}</h2><p>${text}</p></div>`).join('')}</div>
            <button type="button" class="bg-line" data-next><span>Next scene</span> ${icon('next')}</button>
          </div>
          <div class="bg-controls">
            <div class="bg-cuebar" role="group" aria-label="Two ways in scenes">${beats.map((b,i)=>`<button type="button" aria-pressed="${!i}" data-jump="${i}"><span>${n(i+1)}</span>${b[3]}</button>`).join('')}</div>
            <div class="bg-track">${film('two-doors','Play film')}${scrub(743,'Two ways in')}<span class="bg-end">/ 00:31</span></div>
          </div>
        </div>
      </div>
    </header>
    <nav class="bg-nav" aria-label="Bluegrass chapters"><a href="#two-ways">Bluegrass <em>Node</em></a>
      <div>${chapters.map(([id,label])=>`<a href="#${id}">${label}</a>`).join('')}</div>
      <a href="${url}two-doors.mp4" data-film="two-doors">${icon('play')} Film</a><i></i>
    </nav>

    <section id="basement" class="bg-section bg-under" aria-labelledby="bg-under-title">
      <div class="bg-intro">
        <div>${marker('I','The basement')}<h2 id="bg-under-title">Start with <em>the floor.</em></h2></div>
        <p>Follow the square tiles. In September, pieces of the old walls lie across them. In January, you can see through the studs. By February, only the doorway gives a glimpse of the next room.</p>
      </div>
      <div class="bg-steps bg-first">
        ${plate('strip','The strip-out','September 2023')}
        ${plate('studs','New openings','January 2024')}
        ${plate('patch','Closing the walls','February 2024')}
      </div>
      <div class="bg-intro bg-cut">
        <div>${marker('March 2024','The walkout')}<h2>Where the wall <em>opened.</em></h2></div>
        <p>Daylight fell across a pile of broken concrete on the basement floor. Just beyond the cut, the earth was still at eye level. There was a doorway, but no way up.</p>
      </div>
      <div class="bg-duo">
        ${plate('light','From the basement','March 4, 2024')}
        <div><p class="bg-label">The side of the house</p>
          <h3>On the other <em>side.</em></h3>
          <p>Beside the brick wall, two openings appeared in the foundation. The taller one came down to the floor. The smaller one stopped at the window sill.</p>
          ${plate('cut','The two openings','March 4')}
        </div>
      </div>
      <div class="bg-stairs">
        <div><h3>Three days <em>later.</em></h3><p>Eight boards mark the faces of the steps. Follow them down from the side yard, then look back up from the landing. The same boards frame a strip of sky.</p><div data-ui><button class="bg-line" data-trace aria-pressed="false"><span>Trace the eight boards</span> ${icon('plus')}</button></div></div>
        ${plate('forms','At the top','March 7') }
        ${plate('rise','At the bottom','March 7')}
      </div>
    </section>

    <section class="bg-dark bg-suite" aria-labelledby="bg-suite-title">
      ${marker('October 2024','Inside the basement')}
      <h2 id="bg-suite-title">Now turn <em>around.</em></h2>
      <div class="bg-carousel">
        <div class="bg-deck">${rooms.map(([key],i)=>open(key,'(max-width:800px) 96vw, 62vw',i?'':'is-current')).join('')}</div>
        <div class="bg-aside"><div class="bg-number"><b data-counter>01</b> / 04</div>
          <div class="bg-turns" aria-live="polite">${rooms.map(([,title,text],i)=>`<div${i?' hidden':''}><h3>${title}</h3><p>${text}</p></div>`).join('')}</div>
          <div class="bg-arrows" data-ui>${button('back','Previous room','data-turn="-1"')}${button('next','Next room','data-turn="1"')}</div>
        </div>
        <div class="bg-thumbs" role="group" aria-label="Basement views" data-ui>${rooms.map(([key],i)=>`<button aria-label="${d[key].caption}" aria-pressed="${i===0}">${thumb(key,'bg-mini')}</button>`).join('')}</div>
      </div>
    </section>

    <section id="extension" aria-labelledby="bg-add-title" class="bg-section bg-garden">
      <div class="bg-intro">
        <div>${marker('II','The rear extension')}<h2 id="bg-add-title">A room <em>open to the sky.</em></h2></div>
        <p>Out back, the old room already had a sliding door and a divided window. What changed was the volume above them. The low roof came off, and the brick wall stood in the open again.</p>
      </div>
      <div class="bg-steps">
        ${plate('old','The original garden room','June 2024')}
        ${plate('yard','Back to the brick','October 12')}
        ${plate('raising','The new roof line','October 31')}
      </div>
      <div class="bg-roof">
        ${plate('rafters','A frame within the frame','October 31','(max-width:760px) 92vw, 50vw')}
        <div><p class="bg-label">The roof opening</p><h3>Leave this <em>part out.</em></h3>
          <p>Most of the rafters run straight from one wall to the other. Halfway up, short crosspieces frame a patch of sky. The roof closes around that opening, leaving a skylight above the room.</p>
          ${plate('roof','The skylight after insulation','November 23','(max-width:760px) 72vw, 29vw')}
        </div>
      </div>
    </section>

    <section id="three-days" data-sequence="three-days" class="bg-dark bg-short" aria-labelledby="bg-short-title">
      <div class="bg-stage">
        <div class="bg-short-copy">${marker('November 2024','The garden wall')}<h2 id="bg-short-title">Three days <em>apart.</em></h2>
          <p>Watch the gap between the door and the window. A narrow strip of timber catches the morning light. Three days later, pink insulation fills the space around it.</p>
          <div class="bg-dates" data-ui><button data-jump="0" aria-pressed="true">Nov 12 <span>Framing</span></button><button data-jump="1" aria-pressed="false">Nov 15 <span>Insulation</span></button></div>
          ${film('three-days','Play site sequence')}
        </div>
        <div class="bg-screen"><div class="bg-media">${img('timber','(max-width:860px) 96vw, 60vw')}
          <img class="bg-poster" alt="" width="1080" height="810" hidden>
          <video muted playsinline preload="none" tabindex="-1" aria-hidden="true" disablepictureinpicture></video>
        </div><div class="bg-short-rail" data-ui>${scrub(191,'Three days apart')}</div></div>
      </div>
    </section>
    <section class="bg-section bg-finish" aria-labelledby="bg-close">
      <div class="bg-intro"><div>${marker('Late November','The enclosure')}<h2 id="bg-close">The roof <em>after dark.</em></h2></div>
      <p>At dusk, the light from the new room picks out the white edges of the sliding door. Inside, white seams follow the same slope across the new drywall.</p></div>
      <div class="bg-dusk">${plate('dusk','From the deck','November 22')}${plate('board','Inside the garden room','November 27')}</div>
    </section>

    <section class="bg-lab" id="study" aria-labelledby="bg-lab-title">
      <div class="bg-intro"><div>${marker('III','Interactive 3D study')}<h2 id="bg-lab-title">Open <em>the house.</em></h2></div>
        <p>Lift the roof, turn the corner or look beneath the floor. Each view pairs the model with a site photograph.</p>
      </div>
      <div class="bg-desk">
        <div class="bg-model">
          <div class="bg-window">
            <img src="${url}two-doors-2.webp" class="bg-static" width="1080" height="810" alt="An exploded illustration of the sloped roof, timber frame and garden door." loading="lazy">
            <canvas tabindex="0" hidden aria-label="Rotate Bluegrass Node with the arrow keys or drag. Plus and minus zoom. Home resets the view."></canvas>
            <div class="bg-model-top">
              <div class="bg-mode" role="group" aria-label="House view" data-ui>${angles.map(([name,,,still],i)=>`<button aria-pressed="${i===1}" data-angle="${i}" data-frame="${still}">${name}</button>`).join('')}</div>
              <div class="bg-tools" data-real>${button('minus','Zoom out','data-do="out"')}${button('plus','Zoom in','data-do="in"')}${button('reset','Reset camera','data-do="reset"')}${button('expand','Expand model','data-do="expand"')}</div>
            </div>
            <div class="bg-model-foot" data-real><span>${icon('orbit')} Drag to rotate</span><div>
              <label for="bg-slice">Lift roof</label><input id="bg-slice" type="range" min="0" max="100" value="100"></div>
            </div>
          </div>
          <div class="bg-pairs">
            ${angles.map(([,text,key],i)=>`<figure${i===1?'':' hidden'}>${open(key,'(max-width:760px) 30vw, 14vw')}<figcaption>${text}</figcaption></figure>`).join('')}
            <p>Illustrated from photographs. Room positions and proportions are approximate.</p>
          </div>
        </div>
      </div>
      <dialog class="bg-studio" aria-label="Full-screen house study"></dialog>
    </section>

    <section id="album" aria-labelledby="bg-album-title" class="bg-section bg-album">
      <div class="bg-shelf"><div>${marker('IV','Project album')}<h2 id="bg-album-title">The site <em>record.</em></h2></div>
        <div class="bg-filter" role="group" aria-label="Select views" data-ui>
          ${groups.map((name,i)=>`<button data-select="${name}" aria-pressed="${!i}">${name} <sup>${!i?picks.length:i===1?entries.length:entries.filter(p=>p.chapter===name).length}</sup></button>`).join('')}
        </div>
      </div>
      <div class="bg-grid">
        ${entries.map(p=>`<figure id="photo-${p.id}" data-key="${p.key}" data-group="${p.chapter}"${picks.includes(p.key)?' data-pick':''}>
          <a href="${src(p.key)}" data-large data-stage="${p.chapter}" aria-label="Enlarge. ${escape(p.alt)}">${image(p,{sizes:'(max-width:760px) 48vw, 24vw',draggable:false})}<i>${icon('expand')}</i></a>
          <figcaption><span>${escape(p.caption)}</span><span class="sr" data-caption>${escape(project.location)}</span><span data-medium class="sr">${escape(p.caption)}</span></figcaption>
        </figure>`).join('')}
      </div>
      <div class="bg-more" data-ui><span data-count role="status"></span><button class="bg-line" data-all>View all ${entries.length} images ${icon('plus')}</button></div>
    </section>
    <footer class="bg-last">
      ${open('garden','max(100vw, 100svh)')}
      <div>${marker('May 2026','Back in the garden')}<h2>The door <em>is open.</em></h2>
        <p>Two chairs sit against the brick. Someone is standing in the sliding doorway. From here, the staircase is out of sight again.</p>
        ${film('two-doors','Replay Two ways in')}
      </div>
    </footer>
    <dialog class="bg-theatre" aria-labelledby="bg-movie-name">
      <div><h2 id="bg-movie-name">Two ways in</h2><span>Bluegrass Node &nbsp; / &nbsp; Mississauga</span>${button('close','Close film','data-close')}</div>
      <video muted playsinline controls preload="none"><track kind="captions" srclang="en" label="English" src="${url}two-doors.vtt"></video>
      <p>Site photographs and an illustrative 3D reconstruction. Room positions and proportions are approximate.</p>
    </dialog>
  </article>`;
}
