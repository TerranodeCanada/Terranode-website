import {readFileSync} from 'node:fs';
import {diningEdition,diningFilms} from './dining-journeys.mjs';
import {projectPath} from './project-paths.mjs';
const brock=JSON.parse(readFileSync(new URL('brock-photos.json',import.meta.url)));
const supplies=new Map(brock.map(p=>[p.id,p]));
export function counterEdition(p){
 if(p.slug==='jimmy-johns' && p.storyLayout==='jimmy')return {...p,folio:'jj',seo:{...p.seo,description:'Follow the first order through Jimmy John’s Windsor. See the site films, open the 3D floor plan and follow the red bulkhead from the tills to pickup.'}};
 if(p.slug!=='pita-pit-uxbridge'||p.storyLayout!=='uxbridge')return diningEdition(p);
 const photos=p.photos.map(v=>supplies.get(v.id)??v);
 photos.push(...brock.filter(f=>!photos.some(v=>f.id===v.id)));
 return {...p,photos,folio:'pp',archiveId:'ux-seats',archivePhoto:undefined,seo:{...p.seo,share:'ux-seats',description:'Step inside Pita Pit Uxbridge. Follow the corner windows, the new kitchen and a maple ledge from the first cut in the floor to the furnished dining room in 3D.'}};
}
// Photo keys are stable across Studio exports. Model chapters share the same
// coordinate system as their interactive counterparts in fitout-view.js.
const film={
 ...diningFilms,
 jj:{
  name:'Jimmy John’s',city:'Windsor',location:'650 Division Road',next:'pp',
  groups:['First visit','The plan','Service','Opening'],
  frames:[
   ['wide','Windsor, Ontario','Jimmy <em>John’s</em>','One sandwich. A right turn. A room built around both.',0],
   ['empty','July 2025 · The first visit','Start at <em>the door.</em>','A post stands in the middle of the old dining room. From the front door, you can see straight through to the back wall.',0,'entrance'],
   ['floor','September · Below the floor','A line <em>in the slab.</em>','The crew cut into the slab for plumbing. By opening day, there’ll be quarry tile under their feet and polished concrete under yours.',0,'pipes'],
   ['walk','September · Site film','A room <em>within a room.</em>','Walk between the studs. Soon the crew will be working on one side of this wall and taking orders on the other.',0],
   ['@plan','A101 + A102 · Floor plan','Read it <em>from above.</em>','Come in from Division Road. Order at the short end of the counter. Round the corner and the sandwich line comes into view.',1],
   ['@room','A102 · Equipment plan','Behind <em>the order.</em>','Two cold rooms sit just behind the production wall. On the other side, the oven and prep tables face the glass.',1,'build'],
   ['during','November · Installation','The red <em>goes up.</em>','The counters are still wrapped. Above the ladders, the bend in the red bulkhead already tells you where to turn.',1,'red'],
   ['@order','A530 · Counter elevation','Two tills. <em>One bay.</em>','A pair of glass doors fits under the registers. Three rows of chips flank the cooler on each side of the 11′ 6″ counter.',2],
   ['@line','A104 · Overhead','Lift the <em>red corner.</em>','The menu faces the door. Around the bend, narrow strips of light run above the ingredient wells. Lift the red panels to see the frame.',2,'lift'],
   ['@prep','A102 · Production','The other <em>side of the glass.</em>','Bread comes out of the oven behind the crew. A half turn brings it to the row of pans in front of them.',2],
   ['prepclip','December · Site film','A half turn <em>to the line.</em>','Look along the worktop from the crew’s side. Now the oven is at your back and the customers are within arm’s reach.',2],
   ['pickup','December · Handoff','Follow the <em>last light.</em>','On the guest side, the quartz counter runs all the way to a small red panel. That’s the end of the line.',2],
   ['queue','Opening · Windsor','The first <em>queue.</em>','You can barely see the till now. Look over the first customers’ heads and the red corner is still there.',3],
   ['@front','A200 + A220 · Street elevation','The next <em>red line.</em>','Step back through the doors. The red you followed around the counter now runs the full width of the glass, folded into the awning.',3],
   ['storefront','Division Road · After dark','From across <em>the street.</em>','The lights are on. Beneath the awning, a red and black arch frames the door where tomorrow’s queue will start.',3]
  ],
  views:[
   ['room','Cutaway','A101 · A102','The whole restaurant','wide'],
   ['plan','Plan','A101 · A102','Entry, order and pickup','entrance'],
   ['order','Order','A530','11′ 6″ order counter','front'],
   ['line','Fascia','A104 · A300','The red return','light'],
   ['prep','Prep','A102','Ovens and make line','prep'],
   ['pickup','Pickup','A300','The pickup shelves','pickup'],
   ['dining','Seating','A102','Dining at the glass','queue'],
   ['kitchen','Back rooms','A101 · A102','Cold storage and wash-up','store'],
   ['front','Entry','A200 · A220','Division Road','storefront']
  ],
  notes:'The order counter follows A530. The layout and finishes follow A101–A104. A200, A220, A300 and the site films inform the elevations. Cut heights, fittings and concealed work are illustrative.',
  picks:['wide','empty','walk','during','light','prepclip','queue','storefront']
 },
 pp:{
  name:'Pita Pit',city:'Uxbridge',location:'2 Brock Street West',next:'jj',
  groups:['The corner','The build','Kitchen','Tables'],
  frames:[
   ['seats','Uxbridge, Ontario','Pita <em>Pit</em>','Two ways through a corner shop. One for lunch to go, one for a seat in the sun.',0],
   ['shell','Brock Street West · Before','The windows <em>came first.</em>','Paper covers the glass on both sides of the corner. Stand just inside the door and picture a row of tables along that light.',0],
   ['marking','August 2023 · Layout','One red <em>turn.</em>','The drawings are on a folding table. Beside it, a line of paint turns across the floor.',0,'cut'],
   ['branches','August · Rough-in','Follow <em>the green.</em>','Look down the open trench. A short branch turns up through the slab. Once the crew fills the trench, only the stub and a patch of fresh concrete will give it away.',0,'pour'],
   ['@plan','A101a + A103 · Plan','One door. <em>Two paths.</em>','Head straight to the register or stay close to the windows. A 21′ 11″ divider keeps the queue clear of the chairs.',1],
   ['@room','A103 · Equipment','Bring the <em>corner to life.</em>','The washrooms tuck behind the bend. Prep and storage fill the back, leaving both window walls for guests.',1,'build'],
   ['grid','August · Framing','Stop <em>halfway up.</em>','The studs at the back go up to the ceiling. The ones in front stop low, right where an elbow will rest.',1,'tile'],
   ['@ledge','A101a · Divider','A line <em>of maple.</em>','Lift the cap. A steel frame carries the black tile. Once the cap settles, its pale edge leads you along the aisle.',1,'lift'],
   ['joinery','April 2024 · Fit-out','Plans <em>on the wall.</em>','The drawings are still taped above the new cabinets. The white counter steps down at the register and rises again at the glass.',2],
   ['@order','A103 + A200 · Service','Look <em>past the till.</em>','The menus hang over a second aisle. On that side of the counter, the crew can move from the grill to the chilled wells.',2],
   ['@prep','A200 · Cookline','Under <em>the hood.</em>','Follow the worktop to the far corner. The steel hood drops over the griddle, with just enough counter beside it for the cooker.',2],
   ['cookline','Kitchen · Grill','Turn <em>toward the heat.</em>','The stainless panels fold around the grill. Across the aisle, the glass guard ends at the wrapping station.',2],
   ['galley','Kitchen · Prep','Ready <em>for lunch.</em>','The plans have come down. The new green lettering runs straight across the joints in the white tile.',2,'counter'],
   ['approach','At the entrance','Back <em>at the fork.</em>','Turn away from the till. Across the aisle, the same maple edge takes you to the seats.',3],
   ['@dining','A103 · Furniture','Pick <em>a seat.</em>','Green booths hug the windows. Three pairs of chairs fill the middle. Six red stools gather around a single table at the far end.',3,'furnish'],
   ['communal','Dining · The far end','Room for <em>one more.</em>','Red stools pull up on both sides. Look beyond the tabletop and you can see back along the counter to the front door.',3,'tables'],
   ['aisle','Brock Street West · The finished room','A place <em>in the light.</em>','The paper is off the glass. Light from the corner falls across three white tables, all the way to the maple ledge.',3]
  ],
  views:[
   ['room','Cutaway','A101a · A103','The whole restaurant','approach'],
   ['plan','Plan','A101a · A103','Two paths from the door','seats'],
   ['ledge','Divider','A101a','21′ 11″ tile and maple return','tile'],
   ['order','Counter','A103 · A200','From checkout to wrap','counter'],
   ['prep','Grill','A103 · A200','Cookline and hood','cookline'],
   ['dining','Tables','A103','Three tables and three booths','tables'],
   ['kitchen','Back rooms','A103','Prep, cold rooms and wash-up','joinery'],
   ['slab','Rough-in','Site study','Under the slab','branches']
  ],
  notes:'The layout follows A101a and A103. The millwork follows A200. Furniture colours and finishes draw on the Uxbridge images. The below-floor route, cut heights and concealed details are illustrative.',
  picks:['seats','communal','aisle','tables','galley','cookline','counter','checkout']
 }
};
const icons={
 cube:'m12 2 9 5v10l-9 5-9-5V7Zm0 10v10M3 7l9 5 9-5M7.5 4.5l9 5',
 play:'M7 4l12 8-12 8Z',pause:'M8 4v16m8-16v16',prev:'M20 12H4m7-7-7 7 7 7',next:'M4 12h16m-7-7 7 7-7 7',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 down:'M12 3v18m-6-6 6 6 6-6',open:'M5 19 19 5M5 5h14v14',close:'M5 5l14 14M5 19 19 5',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',undo:'M3 4v6h6M3.4 10a9 9 0 1 1 .9 6',
 camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 orbit:'M4 9c-4 2-3 8 8 8s12-6 8-8M12 5v7m4 3-4 2 4 3'
};
const icon=name=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55" fill="${name==='play'?'currentColor':'none'}"><path d="${icons[name]}"/></svg>`;
const num=n=>String(n).padStart(2,'0');
const clean=t=>t.replace(/<\/?em>/g,'');
const ui=(name,label,attr='')=>`<button type="button" ${attr} aria-label="${label}" title="${label}">${icon(name)}</button>`;
const heroSizes='max(100vw, 143svh)';
export function portraitSource(photos,preload=false){
 const photo=photos.find(p=>p.view==='front');
 const sources=photo.variants.map(v=>v.file+' '+v.width+'w').join(', ');
 const media='media="(orientation:portrait)"';
 const sizes='max(100vw, 56.25svh)';
 return preload?'<link rel="preload" as="image" fetchpriority="high" '+media+' imagesrcset="'+sources+'" imagesizes="'+sizes+'">':
   '<source '+media+' srcset="'+sources+'" sizes="'+sizes+'">';
}
export function journey(project,photos,{projects,image,escape,archive,scope,photoList}){
 const id=project.folio, j=id==='jj',s=film[id],other=film[s.next];
 const dining=!!diningFilms[id];
 const byKey=new Map(photos.map(p=>[p.view||p.id.slice(3),p]));
 const still=(p,first=false,sizes=heroSizes)=>image(p,{priority:first,sizes,classes:'fj-still',wait:!first,draggable:false}).replace('data-shot=','data-frame=');
 const entrance=(p,i)=>{
  const imageTag=still(p,!i);
  if(i||!j)return imageTag;
  const hero=imageTag.replace(/alt="[^"]*"/,'alt="Jimmy John’s black tile and order counter under the red menu bulkhead."');
  return '<picture data-portrait="'+byKey.get('front').id+'">'+portraitSource(photos)+hero+'</picture>'
 };
 const scene=(frame,i)=>{
   const [key,label,title,caption,group,extra]=frame,model=key[0]==='@'?key.slice(1):'',p=byKey.get(key),detail=byKey.get(extra);
   const inside=model==='walk',side=byKey.get(s.doubles?.[key]);
   const levels=extra==='ignite'?['lit']:extra==='expose'?['led','print']:[];
   const layers=levels.map((view,i)=>'<div class="fj-exposure" data-step-image="'+i+'">'+still(byKey.get(view))+'</div>').join('');
   const landscape=(id==='brampton'||id==='atithi')&&p?.originalWidth>p?.originalHeight;
   const closeUp=id==='atithi'&&(key==='wheels'||key==='wells');
   const secondary=side?'<div class="fj-reverse" aria-hidden="true">'+still(side,false,'(max-width:800px) 1px, 52vw')+'</div>':'';
   const badge=inside?'':model?'Plan study · 3D':dining?'':p?.medium;
   const Tag=i?'h2':'div';
   return `<section class="fj-cut${!i?' fj-hero':''}${detail?' fj-pair':''}${inside?' fj-inside':model?' fj-plate':side?' fj-two':''}${landscape?' fj-landscape':''}${closeUp?' fj-closeup':''}" data-group="${group}" data-lens="${model}" data-act="${detail?'':extra||''}" data-index="${i}" data-label="${escape(clean(title))}" id="${['opening','counter','assembly','handoff','dining'][!i?0:i===1?1:key==='@plan'?2:key==='@order'?3:group===3&&s.frames[i-1][4]!==3?4:5]||'frame-'+i}"${p?' data-snap="'+p.id+'"':''}${p?.video?' data-film="'+p.video.file+'"':''}>
    ${model?`<img class="fj-fallback" width="1540" height="1190" loading="lazy" src="assets/stories/folio-${id}-${model}.webp" alt="${inside?'A walk through':'Architectural cutaway of'} ${s.name}, ${s.views.find(v=>v[0]===model)[3]}.">`:
      `<div class="fj-img"${!i?' style="--match:jv-'+id+'"':''}>${entrance(p,i)}${secondary}${layers}</div>`}
    ${detail?`<figure class="fj-detail">${still(detail,false,'(max-width:700px) 33vw, 29vw')}<figcaption>${escape(detail.medium||detail.chapter||'Site detail')}</figcaption></figure>`:''}
    <div class="fj-words">
     <div class="fj-label">${!i?'Restaurant Node <i></i> ':''}${label}</div>
     <${Tag}${i?'':' class="fj-name" aria-hidden="true"'}>${title}</${Tag}>
     <p>${caption}</p>
     ${badge?`<small>${badge}</small>`:''}
    </div>
   </section>`
 };
 const archiveTile=p=>`<a href="${p.variants.at(-1).file}" data-enlarge="${p.id}" aria-label="Enlarge. ${escape(p.alt)}">${image(p,{sizes:'(max-width:700px) 47vw, 24vw',draggable:false}).replace('data-shot=','data-album=')}<span>${p.video?'Site film':escape(p.medium||p.chapter)}${icon(p.video?'play':'open')}</span></a>`;
 const photoTile=p=>{
  if(!dining)return archiveTile(p);
  const stage=escape(p.chapter),link=archiveTile(p).replace('data-album=','data-shot=').replace(' data-enlarge=', ' data-large data-stage="'+stage+'" data-enlarge=');
  const clip=p.video?'<video hidden preload="none" controls playsinline muted src="'+p.video.file+'" aria-label="'+escape(p.alt)+'"></video>':'';
  return '<figure id="photo-'+p.id+'">'+link+clip+'<figcaption hidden><span data-caption>'+escape(project.location)+'</span><span data-medium>'+stage+'</span></figcaption></figure>'
 };
 const related=projects.find(p=>p.folio===s.next);
 const door=related&&photoList(related).find(p=>p.view==='wide'||p.id==='ux-seats');
 return `<article class="fj" data-folio="${id}" aria-labelledby="project-title">
   <div class="sr"><h1 id="project-title">${escape(project.title)}</h1></div>
   <div class="fj-track"><div class="fj-screen">
     <div class="fj-grid" aria-hidden="true"></div>
     <div class="fj-frames">${s.frames.map(scene).join('')}</div>
     <div class="fj-engine" aria-hidden="true"></div>
     <header class="fj-bar">
      <a href="projects">${icon('prev')}<span>Projects</span></a>
      <nav aria-label="Jump to a chapter">${s.groups.map((label,i)=>`<button data-jump="${s.frames.findIndex(f=>f[4]===i)}">${label}</button>`).join('')}</nav>
      <div><a class="fj-library" aria-label="View project gallery" href="#gallery">${icon('grid')}</a>
       <button class="fj-view" data-launch>${icon('cube')}<span>Explore 3D</span></button></div>
     </header>
     <div class="fj-base">
      <div class="fj-row"><button class="fj-go" aria-label="Play story" aria-pressed="false">${icon('play')}${icon('pause')}</button>
       <div class="fj-progress">${s.frames.map(([key,label,title],i)=>`<button data-jump="${i}" aria-label="${num(i+1)}. ${escape(clean(title))}"><i></i></button>`).join('')}</div>
       <span class="fj-count"><b>01</b> / ${num(s.frames.length)}</span>
       <div class="fj-steps">${ui('prev','Previous scene','data-step="-1"')}${ui('next','Next scene','data-step="1"')}</div>
      </div>
      <div class="fj-index"><button data-direct>${icon('down')}<span>Scroll to begin</span></button><button data-focus><span>View image</span>${icon('open')}</button></div>
     </div>
    </div></div>
  <dialog class="fj-explorer" aria-label="${s.city} interactive architectural study">
   <header><span>${icon('cube')} ${s.name} <i></i> ${s.city}</span>${ui('close','Close 3D viewer','data-dismiss')}</header>
   <div class="fj-tabs" role="group" aria-label="Model views">${s.views.map(([key,label,sheet,desc,p])=>`<button type="button" data-lens="${key}" data-sheet="${sheet}" data-text="${desc}" data-photo="${byKey.get(p).id}">${label}</button>`).join('')}</div>
   <div class="fj-board"><div class="fj-mount" tabindex="0" role="group" aria-label="Drag to rotate the model or use the arrow keys. Plus and minus zoom. Home resets the view."></div><img class="fj-reference" width="1200" height="900" alt="" hidden>
    <div class="fj-buttons">${ui('minus','Zoom out','data-zoom="-1"')}${ui('plus','Zoom in','data-zoom="1"')}${ui('undo','Reset view','data-reset')}</div>
   </div>
   <div class="fj-legend"><div><span class="fj-label"></span><h2></h2></div>
    <button class="fj-ref" aria-pressed="false">${icon('camera')}<span>Site view</span></button></div>
   <div class="fj-controls"><span>${icon('orbit')}Drag to rotate</span><label>Assembled <input type="range" min="0" max="100" value="0" aria-label="Separate model layers"> Layers</label></div>
   <p class="fj-credit">${s.notes}</p>
  </dialog>
  <section id="gallery" class="fj-gallery">
   <p class="fj-label">${s.location} <i></i> ${s.city}</p>
   <div class="fj-titles"><h2>${s.gallery||(j?'Opening <em>night.</em>':'A seat <em>by the window.</em>')}</h2><button class="fj-view" data-launch>${icon('cube')} Explore 3D</button></div>
   <div class="fj-tiles">${s.picks.map(key=>photoTile(byKey.get(key))).join('')}</div>
   <button data-more aria-expanded="false">View all ${photos.length} ${photos.some(p=>p.video)?'photos and films':'images'} ${icon('plus')}</button>
   <div class="fj-tiles" hidden>${[...byKey].filter(([key])=>!s.picks.includes(key)).map(([,p])=>photoTile(p)).join('')}</div>
  </section>
  ${dining?'':`<details class="fj-record" id="construction-file"><summary>${j?'Construction archive and four site films':'Construction archive and section drawings'} ${icon('plus')}</summary>${archive}</details>`}
  ${door?`<a href="${projectPath(related.slug)}" class="fj-next" style="--match:jv-${s.next}">${image(door,{sizes:'100vw',draggable:false}).replace('data-shot=','data-door=')}<span class="fj-label">Next restaurant <i></i> ${other.city}</span><strong>${other.name} ${icon('next')}</strong></a>`:''}
 </article>${scope}`
}
