// JBV Etobicoke album originals: _Z7A8707, 8718, 8701, 8716 and 8778.
// The existing approved gallery angles remain the source of the project cover.
const album = {
  room:[5989,3993,'Blue banquettes and white tables line the mural wall, looking towards the front windows.'],
  wall:[3737,2491,'Blue banquettes sit beneath the long food mural and dark vertical ribs.'],
  counter:[6000,4000,'A white counter with a dark ribbed front sits beneath the menu screens.'],
  windows:[3674,2449,'Blue booths and white tables sit along the front windows.'],
  cookline:[5715,3810,'The commercial kitchen has a stainless cooking line under an extraction hood.']
};
const sequence=[
 ['blue','The room','A blue ceiling detail, a planted wall and a room full of light.'],
 ['room-976c1f3323a3','Arrival','The glazed storefront wraps the corner in Etobicoke.'],
 ['windows','Arrival','Window-side booths look out to the street.'],
 ['ceiling','The ceiling','A faceted blue border frames the ceiling over the tables.'],
 ['room','The dining room','The mural, banquettes and storefront define the edges of the room.'],
 ['wall','The dining room','Blue seating continues beneath the food mural.'],
 ['room-adcf155d8ad9','The service counter','The ribbed counter stands beside the dining area.'],
 ['counter','The service counter','A white top turns down over the dark, vertically ribbed counter face.'],
 ['cookline','Behind the counter','The cooking line runs beneath the stainless extraction hood.'],
 ['kitchen','Behind the counter','Stainless work surfaces and the extraction hood in the kitchen.']
];
export function jayEtobicokeEdition(project){
 const existing=new Map(project.photos.map(p=>[p.id,p]));
 const photos=sequence.map(([key,chapter,caption])=>{
   let p=existing.get(key);
   if(!p && album[key]){
     const [originalWidth,originalHeight,alt]=album[key];
     const id='jay-eto-'+key;
     const asset=['room','wall','windows'].includes(key) ? id+'-finished' : id;
     const variants=[480,860,1440].map(width=>({
       file:`assets/stories/${asset}-${width}.webp`,width,height:Math.round(width*originalHeight/originalWidth)
     }));
     p={id,state:'cleared',originalWidth,originalHeight,alt,desktop:[50,50],mobile:[50,50],variants};
   }
   if(!p||p.state!=='cleared'||!p.variants?.length)return null;
   return {...p,chapter,caption,...(key==='blue'?{alt:'Blue and white chairs face the planted crest wall and windows beneath a faceted ceiling.'}:{})};
 });
 if(photos.some(p=>!p))return project;
 return {...project,storyLayout:'jayEtobicoke',photos:[...photos,...project.photos.filter(p=>p.homeOnly&&!photos.some(q=>q.id===p.id))],serviceEntry:project,headline:'A room within',emphasis:'the room.',narrative:'A faceted ceiling gathers the tables below. Blue seating, a planted crest wall and a long service counter give the dining room its own rhythm.',seo:{...project.seo,description:'Explore the Jay Bhavani Etobicoke restaurant fit-out, from its faceted ceiling and blue seating to the service counter and commercial kitchen.'}};
}
export const jayEtobicokeHeroSizes='(max-width: 760px) 100vw, 72vw';
export function jayEtobicokeStory(project,photos,{image,escape,glyph}){
 const byId=new Map(photos.map(p=>[p.id,p]));
 const photo=(id,sizes='(max-width: 760px) 100vw, 50vw',hero=false)=>{
  const p=byId.get(id)||byId.get('jay-eto-'+id);
  return `<figure id="photo-${escape(p.id)}" class="je-figure"><a href="${escape(p.variants.at(-1).file)}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge photograph. ${escape(p.alt)}">${image(p,{sizes,priority:hero,decoding:hero?'sync':'async'})}<span aria-hidden="true">↗</span></a><figcaption>${escape(p.caption)}</figcaption></figure>`;
 };
 return `<article class="je" aria-labelledby="project-title">
 <header class="je-hero"><div class="je-hero-image">${photo('blue',jayEtobicokeHeroSizes,true)}</div><div class="je-hero-copy"><a class="je-back" href="projects">${glyph(-1)} All projects</a><div><p class="je-eyebrow">Restaurant fit-out <span> / </span> Etobicoke, Ontario</p><h1 id="project-title">${escape(project.title)}</h1><p class="je-lede">An open room. A ceiling that gives it a centre. A place to gather in blue.</p><div class="je-hero-links"><a class="je-link" href="#chapter-1">Enter the story <span aria-hidden="true">↓</span></a><a class="je-link" href="#chapter-3">Explore in 3D <span aria-hidden="true">↗</span></a></div></div><p class="je-signature">Built by Terranode <span> / </span> 01—04</p></div><div class="je-outline" aria-hidden="true"><svg viewBox="0 0 260 150"><path d="M50 5H210L255 75 210 145H50L5 75Z"/><path d="M67 25H193L225 75 193 125H67L35 75Z"/></svg></div></header>
 <nav class="chapters je-nav" aria-label="Jay Bhavani story"><a href="#chapter-1" aria-current="location">01 <span>Arrival</span></a><a href="#chapter-2">02 <span>The ceiling</span></a><a href="#chapter-3">03 <span>Explore in 3D</span></a><a href="#chapter-4">04 <span>Dining &amp; service</span></a></nav>
 <div id="gallery-title">
 <section class="chapter je-section je-arrive" id="chapter-1" aria-labelledby="je-arrive-title"><div class="je-intro"><p class="je-eyebrow">01 / Arrival</p><h2 id="je-arrive-title">Come in.<br><em>Look up.</em></h2><p>The glass turns the corner, bringing daylight deep into the dining room. Follow it past the blue booths: the ceiling gathers the tables into a room of their own.</p></div><div class="je-arrive-grid">${photo('room-976c1f3323a3')}${photo('windows')}</div></section>
 <section class="chapter je-section je-ceiling" id="chapter-2" aria-labelledby="je-ceiling-title"><div class="je-heading"><div><p class="je-eyebrow">02 / The ceiling</p><h2 id="je-ceiling-title">A shape that<br><em>holds the room.</em></h2></div><p>The blue border folds around the tiled ceiling, drawing the eye above the tables. Its geometry gives an open dining room an intimate centre.</p></div><div class="je-ceiling-grid">${photo('ceiling','(max-width: 760px) 100vw, 64vw')}<div class="je-diagram"><p class="je-eyebrow">A closer look / 01</p><svg viewBox="0 0 460 360" role="img" aria-label="An illustration of the faceted ceiling border above a table"><defs><linearGradient id="je-blue" x2="1" y2="1"><stop stop-color="#a9c7dc"/><stop offset="1" stop-color="#385b75"/></linearGradient></defs><path d="M55 88 148 37h170l87 51-87 49H148Z" fill="#e7e6dc" stroke="#8a9fa7"/><path d="M87 88 163 48h140l70 40-70 40H163Z" fill="url(#je-blue)"/><path d="M110 88 171 56h123l56 32-56 33H171Z" fill="#f2f2e9"/><path d="M110 88 171 56h123l56 32-56 33H171Z" fill="none" stroke="#8298a3" stroke-width="2"/><path d="M230 141v95m-83 1h166m-132 0-19 49m120-49 18 49" fill="none" stroke="#576c72" stroke-width="2"/><path d="M330 62h76v-22" fill="none" stroke="#9b813d"/><circle cx="330" cy="62" r="3" fill="#d9ae54"/><text x="405" y="31" text-anchor="end">THE BLUE BORDER</text><text x="229" y="320" text-anchor="middle">TABLES BENEATH</text></svg><p>Geometry above. Gathering below.</p></div></div></section>
 <section class="chapter je-section je-study" id="chapter-3" aria-labelledby="je-study-title"><div class="je-study-copy"><p class="je-eyebrow">03 / An interactive study</p><h2 id="je-study-title">See the room<br><em>in another dimension.</em></h2><p>Lift the ceiling, turn the room and follow the line from the planted wall to the counter. Explore how the parts come together.</p><button class="je-primary" type="button" data-je-open hidden>Explore the room in 3D <span aria-hidden="true">↗</span></button><p class="je-note">Drag to rotate · Choose a view · Lift the ceiling</p></div><div class="je-study-art" aria-hidden="true"><svg viewBox="0 0 560 480"><g fill="none" stroke="currentColor"><path d="M80 166 234 80l245 116-155 87Z"/><path d="M80 188v122l244 126V283m155-87v120l-155 120"/><path d="M112 152 234 85l199 94-123 68Z" stroke-dasharray="5 7"/><path d="M138 84 235 31l167 78-98 54Z" stroke-width="7"/><path d="M152 85 235 40l150 70-83 45Z" stroke="#e9bd6a" stroke-width="2"/><path d="M235 31v49M402 109v67M138 84v68" stroke-dasharray="3 7"/><path d="M110 260l67-37 60 28-67 38zm91 42 67-37 60 28-67 38zm94 42 67-37 60 28-67 38z"/><circle cx="117" cy="276" r="7"/><circle cx="185" cy="311" r="7"/><circle cx="300" cy="363" r="7"/></g></svg><span>CEILING / DINING / COUNTER</span></div></section>
 <section class="chapter je-section je-dining" id="chapter-4" aria-labelledby="je-dining-title"><div class="je-heading"><div><p class="je-eyebrow">04 / Dining &amp; service</p><h2 id="je-dining-title">A little rhythm<br><em>in the details.</em></h2></div><p>Blue banquettes repeat beneath the mural; dark vertical ribs carry the eye around to the counter. From there, the working kitchen sits just beyond.</p></div><div class="je-wide">${photo('room','100vw')}</div><div class="je-pair">${photo('wall')}${photo('room-adcf155d8ad9')}</div><div class="je-end-heading"><p class="je-eyebrow">From table to kitchen</p><h3>Made to <em>bring people together.</em></h3></div><div class="je-triple">${photo('counter')}${photo('cookline')}${photo('kitchen')}</div></section>
 </div>
 <dialog class="je-dialog" aria-labelledby="je-dialog-title"><div class="je-dialog-head"><div><p class="je-eyebrow">Jay Bhavani / Etobicoke</p><h2 id="je-dialog-title">Explore the room.</h2></div><button type="button" data-je-close aria-label="Close 3D room">Close <span aria-hidden="true">×</span></button></div><div class="je-model-wrap"><img width="1280" height="960" src="assets/stories/jay-bhavani-seating-render-v2-1280.webp" alt="The dining room with blue chairs and the faceted ceiling."><canvas tabindex="0" aria-label="Interactive 3D room. Drag or use arrow keys to rotate." hidden></canvas><p class="je-model-status" role="status">Preparing the room…</p></div><div class="je-dialog-foot"><div class="je-view-tabs" role="group" aria-label="Choose a 3D view"><button type="button" data-je-view="room" aria-pressed="true">The room</button><button type="button" data-je-view="ceiling" aria-pressed="false">The ceiling</button><button type="button" data-je-view="counter" aria-pressed="false">The counter</button></div><div class="je-controls"><label>Lift ceiling <input type="range" min="0" max="100" value="45" data-je-lift><output>45%</output></label><div class="je-buttons"><button type="button" data-je-spin="-1" aria-label="Rotate left">←</button><button type="button" data-je-spin="1" aria-label="Rotate right">→</button><button type="button" data-je-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-je-zoom="1" aria-label="Zoom in">+</button></div></div><p class="je-model-description">A cutaway of the dining room. Drag to rotate; use the views to move through the space.</p></div></dialog>
 </article>`;
}
