// Projects has its own art direction. Leave the Studio originals and the
// individual case studies intact when choosing covers for the collection.
const galleryViews={
  'chicknville-windsor':'cv-windows','jimmy-johns':'room-155604e92bea',
  atithi:'booths','mr-puffs-london':'room-c32ad8ea04c5',
  'raju-omlet':'raju-dining-wall','jay-etobicoke':'dining-e-wall',
  'pita-pit-uxbridge':'ux-checkout','boston-pizza-warden':'room-ac5fb1d278ab',
  'jay-windsor':'stripes','jay-bhavani-brampton':'dining-b-window','jay-bhavani-hamilton':'jh-lit',
  karnavati:'dining-k-final','spice-bar':'room-09454fe98612',
  'markham-home-renovation':'alai-atrium','residential-addition-and-basement':'bg-skin',
  'raju-omlet-kitchener':'web-74ae9aff0378ae7d7e3b2021',
  subway:'web-62a473a22d315cbabb376749','ande-ka-funda-mississauga':'akf-new-aisle',
  'pickering-basement':'pk-long','jabbarbhai-biriyani':'jabbar-9136','royal-rouge':'rr-seats','oshawa-residential-study':'mn-stair'
};
// Each wide photograph opens with an earlier view of the same project.
const features={
  'mr-puffs-london':['room-e73d73ec098a','An empty shop in London becomes a neighbourhood dessert stop.'],
  'jay-windsor':['jb-crew','The ceiling takes shape, one curved baffle at a time.'],
  'jay-bhavani-brampton':['br-shell','A bare shell becomes a dining room under a timber canopy.'],
  'jabbarbhai-biriyani':['jabbar-3824','By night, a once-blank storefront glows through the snow.'],
  'royal-rouge':['rr-bases','Backlit stone wraps the island’s bare cabinet boxes.'],
  'turnstone-node':['ts-frame','Where the framing once stood open, a window seat catches the light.']
};
export function galleryFeature(project){
  const pair=features[project.slug];
  if(!pair)return;
  const build=find(project,pair[0]);
  if(build)return {build,caption:pair[1]};
}

const icons={
  down:'M12 2v20m-8-8 8 8 8-8',up:'M12 22V2m-8 8 8-8 8 8',
  arrow:'M3 12h18m-8-8 8 8-8 8',back:'M21 12H3m8-8-8 8 8 8',
  open:'M4 20 20 4M5 4h15v15',split:'M3 4h18v16H3zM12 2v20M6.5 9 4 12l2.5 3m11-6 2.5 3-2.5 3',
  gallery:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  list:'M3 5h18M3 12h18M3 19h18',immersive:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  filters:'M2 7h4m5 0h11M2 17h11m5 0h4M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  close:'M4 4l16 16M4 20 20 4'
};
export const folioIcon=k=>`<svg aria-hidden="true" class="pf-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;

export const folioSize='(max-width: 720px) max(100vw, 105svh), 100vw';
const pad=n=>String(n).padStart(2,'0');
const find=(p,key)=>{
  if(!key)return;
  const shot=p.archivePhoto?.id===key ? p.archivePhoto : p.photos.find(v=>v.id===key);
  return shot?.state==='cleared' && !shot.video && shot.variants?.length ? shot : undefined;
};
export const galleryPhoto=p=>find(p,galleryViews[p.slug]);
// A third angle for the navigation panel. Keep the tour camera registered
// to its 3D model, and let new or retired images fall back to the tour.
const menuViews={
  'mr-puffs-london':'room-60e5ca72f693',
  'jimmy-johns':'room-5e93bb521603',
  'pita-pit-uxbridge':'ux-counter',
  'raju-omlet':'room-79d829498223',
  'boston-pizza-warden':'bp-forecast',
  'jay-windsor':'leaves',
  'subway':'web-794b1d6793d9c2a70d4581a0',
  'chicknville-windsor':'cv-street',
  'jay-bhavani-brampton':'dining-b-crest',
  'raju-omlet-kitchener':'web-bf542a8c2506000c5b17f6ef',
  'atithi':'dining-a-oak',
  'jay-bhavani-hamilton':'jh-dining',
  'ande-ka-funda-mississauga':'akf-booth-row',
  'jabbarbhai-biriyani':'jabbar-9131',
  'jay-etobicoke':'dining-e-table',
  'jay-bhavani-kitchener':'web-cc54bff460dea11633faa38e',
  'karnavati':'rt-ka-5',
  'spice-bar':'web-d682cdcedc9da86613dd83bd',
  'royal-rouge':'rr-dusk',
  'markham-home-renovation':'alai-approach',
  'residential-addition-and-basement':'bg-opening',
  'oshawa-residential-study':'mn-empty',
  'pickering-basement':'pk-rest',
  'turnstone-node':'ts-gym'
};
export const menuPhoto=p=>find(p,menuViews[p.slug]);
export const displayTitle=p=>(p.collectionTitle||p.title).split(', ')[0];
// The chapter sequence sets the public Projects order within each sector.
// Use published photo IDs so edits in Studio never shift another image into a caption.
// Front, illustrated photograph, detail. Focus gives the desktop and mobile
// crops (x,y). The pin is a point in the uncropped cover, or null for a trip
// inside or around the building. Aim and trace refer only to the second photo.
// The tracing is in 1000 × 1000 photo coordinates, independent of screen size.
const chapters=[
  {slug:'mr-puffs-london', model:'hex', subject:'Pendant lights',
   shots:['room-5b265af4a1d7','room-477ae4cdea54','room-bfa29d3328ab'],focus:[42,32,39,28],pin:null,aim:[37,14],
   trace:'M0 85L55 144L128 114L177 171L105 231L50 209L0 136 M116 0L151 120L245 164L328 98L298 0 M344 0L379 49L436 93L472 74L484 0 M252 419L269 367L291 370L303 418L290 452L264 443Z M295 431L309 390L325 388L340 427L325 467L308 472Z',
   notes:['After dark, the glow of the coffee bar reaches all the way to the street.','A band of red slips inside each white pendant. The last piece is a ring of light.','The hexagons turn the corner and run the length of the menu.'], titles:['Shopfront','Pendants','Opening']},
  {slug:'jimmy-johns', model:'header', subject:'Bulkhead',
   shots:["room-5b20d6ec0045","room-093f33dd9d56","room-155604e92bea"], focus:[50,33,55,41], pin:[55,31], aim:[54,35],
   trace:'M136 295L704 246L915 374V445L704 392L136 418Z M704 246V392 M161 289L621 246L630 393L179 411Z M261 280L277 406 M369 270L384 401 M487 259L501 398',
   notes:["A red bulkhead follows the counter from order to pickup.","The menu boards sit flush with the red face above the till.","Outside, a red awning stretches across the storefront."], titles:["Room","Menu","Storefront"]},
  {slug:'pita-pit-uxbridge', model:'service', subject:'Order counter',
   shots:["ux-approach","ux-checkout","ux-galley"], focus:[50,41,84,44], pin:[68,61], aim:[54,53],
   trace:'M219 349V538L402 606V374H342V349Z M403 605L931 873V423L501 379V233L402 221Z M496 393L924 437 M498 456L924 523 M498 525L924 611',
   notes:["A green Pita Pit sign marks the head of the order line.","The white worktop steps down from the glass guard to the till.","Black slats carry the eye along the counter to the kitchen."], titles:["Room","Counter","Service"]},
  {slug:'raju-omlet', model:'circle', subject:'Round seat',
   shots:["raju-chandelier","round","window"], focus:[50,52,54,50], pin:[55,67], aim:[40,66],
   trace:'M343 650L344 542Q411 527 454 547V664 M344 645C272 661 340 712 409 707C520 702 481 652 455 644 M344 675V739Q402 777 478 734V678',
   notes:["A circle of yellow seats catches the afternoon sun.","Three tables turn a planted centrepiece into a place to sit.","At the windows, brass table bases catch the same light."], titles:["Room","Seating","Windows"]},
  {slug:'boston-pizza-warden', model:'booth', subject:'Booths inside',
   shots:["web-d877860036dea43ca91bfdd4","room-082f7b9126ab","web-bd9092e4046e1e1372952e19"], focus:[4,26,6,50], pin:null, aim:[54,60],
   trace:'M280 445V751L316 933L331 918V573L306 444Z M441 471Q503 469 554 487L563 793L445 871L439 772L535 737 M652 422L772 416L780 667L670 751 M276 719L399 668L501 689L368 747Z',
   notes:["Behind the red sign in Markham, the dining booths get a refit.","Upholstered backs divide the tables into pairs.","Two colours meet along the back of a seat during the refit."], titles:["Entrance","Booths","Refit"]},
  {slug:'jay-windsor', model:'wave', subject:'Ceiling baffles',
   shots:["jb-counter","jb-crew","jb-first"], focus:[50,5,45,20], pin:[42,25], aim:[48,38],
   trace:'M134 269L897 283L957 337L151 319Z M124 329C352 328 640 344 930 335 M102 367C320 414 699 365 898 399 M112 430C359 485 605 427 835 456 M170 504L708 514',
   notes:["Blue and yellow curves follow the tables to the window.","The crew suspends each wave above the scaffold.","The first yellow baffle sets the line for the rest."], titles:["Room","Installation","First curve"]},
  {slug:'subway', model:'glass', subject:'Curved glass',
   shots:["sq-glass","sq-straight","web-62a473a22d315cbabb376749"], focus:[50,52,64,50], pin:[55,49], aim:[61,56],
   trace:'M6 658L942 679Q934 557 888 470H83Q39 487 6 658Z M371 472L353 666 M735 471L780 674 M25 620H931',
   notes:["Curved glass turns the corner at the end of the line.","The guard follows the steel wells from one end to the other.","On the other side, each well sits within reach of the prep station."], titles:["Room","Glass","Prep side"]},
  {slug:'chicknville-windsor', model:'orange', subject:'Lit counter',
   shots:["cv-room","cv-lit","web-b10eef28e2b56ac12e7bf674"], focus:[50,45,76,50], pin:[64,60], aim:[51,59],
   trace:'M55 744L48 550L900 524L891 721 M53 748L893 721 M58 568L897 537',
   notes:["An orange counter picks up the glow of the Nashville mural.","A fine line of light runs across the front and down both ends.","The kitchen pass opens just behind the counter."], titles:["Room","Lighting","Pass"]},
  {slug:'jay-bhavani-brampton', model:'plant', subject:'Planted wall',
   shots:["br-dining","br-lamp","br-bench"], focus:[50,61,73,79], pin:[83,49], aim:[40,47],
   trace:'M234 308H545V638H235Z M251 323H524V612H251Z M100 145H640V786H99',
   notes:["Glass pendants hang between pockets of green.","A light strip outlines the recess for a planted panel.","The planted panels sit flush with the timber slats."], titles:["Dining room","Frame","Planting"]},
  {slug:'raju-omlet-kitchener', model:'bench', subject:'Banquette',
   shots:["web-bf73525cf2280e135fb0a418","rt-rk-11","rt-rk-12"], focus:[50,50,30,50], pin:[43,55], aim:[46,77],
   trace:'M44 820L320 747L1000 779 M43 863L314 802L999 845 M315 750V812 M620 761V844 M872 775V854',
   notes:["A red bench draws the eye to the door.","A continuous seat runs along the brick wall below the lit panel.","The long panel follows the line of the banquette."], titles:["Room","Seating","Lighting"]},
  {slug:'atithi', model:'light', subject:'Lightbox',
   shots:["room-35a8ecb5097a","room-ff9dbbed6668","at-printed-panel"], focus:[50,22,56,50], pin:[62,31], aim:[47,45],
   trace:'M188 192L763 175L771 568L187 570Z M224 225L725 207V518H223Z',
   notes:["A dancer lights up the last booth by the window.","Two ladders, two covered seats and a wall of tiny lights.","Behind the dancer, a grid of LEDs lights the whole print."], titles:["Room","Installation","Light study"]},
  {slug:'jay-bhavani-hamilton', model:'ribbon', subject:'Lightbox',
   shots:["jh-graphic","jh-led","jh-lit"], focus:[50,41,49,50], pin:[65,44], aim:[51,39],
   trace:'M210 265L803 320L827 485L198 493Z M217 399L827 414',
   notes:["A band of colour stretches across the dining wall.","The crew fits the long lightbox above the timber panelling.","Across the room, seven circles run along the order counter."], titles:["Room","Installation","Counter"]},
  {slug:'ande-ka-funda-mississauga', model:'pendant', subject:'Brass pendant',
   shots:["akf-room","akf-tables","akf-counter"], focus:[50,8,57,33], pin:[53,24], aim:[46,21],
   trace:'M350 84L541 275 M500 84L365 304 M360 223L531 172 M409 303L495 124 M447 200V2',
   notes:["A star of brass and glass hangs above the booths.","Slender arms spread the bulbs between the timber fins.","Smaller pendants light the service counter."], titles:["Room","Pendant","Counter"]},
  {slug:'jabbarbhai-biriyani', model:'facade', subject:'Shopfront',
   shots:["jabbar-9136","jabbar-3824","jabbar-9131"], focus:[50,35,49,50], pin:[55,41], aim:[45,47],
   trace:'M64 493L160 279L686 411L802 563L143 517Z M150 521L161 900L801 790V566 M357 536V860 M555 547V819',
   notes:["The new shopfront glows through the snow on opening night.","A dark fascia spans the original glass storefront.","Warm light continues around the service counter."], titles:["Opening night","First visit","Inside"]},
  {slug:'jay-etobicoke', model:'facet', subject:'Ceiling frame',
   shots:["jay-eto-counter","ceiling","dining-e-wall"], focus:[50,0,40,40], pin:[47,25], aim:[33,21],
   trace:'M87 197L308 110L511 151L618 188L571 273L349 304L133 274Z M156 211L321 157L526 195L491 245L340 261L164 238Z',
   notes:["A blue ceiling frame gathers the tables into one room.","Eight sides form a stepped border around the lights.","The blue seats below echo the colour overhead."], titles:["Room","Ceiling","Seating"]},
  {slug:'jay-bhavani-kitchener', model:'panels', subject:'Wall panels',
   shots:["album-jay-bhavani-kitchener","web-cc54bff460dea11633faa38e","room-44733e8af8b4"], focus:[50,35,79,50], pin:[82,30], aim:[42,57],
   trace:'M99 508L698 405L818 987L33 841Z M213 487L159 879 M337 461L322 904 M449 444L472 926 M571 427L634 965',
   notes:["Pale blue panels line the long row of tables.","Spotlights reveal the spacing of the unfinished panels.","Vertical ribs divide the wall into narrow bays."], titles:["Room","Panels","Framing"]},
  {slug:'karnavati', model:'tile', subject:'Red tilework',
   shots:["rt-ka-3","rt-ka-7","room-1e0a92d4d8da"], focus:[35,47,63,50], pin:[70,56], aim:[49,60],
   trace:'M5 505L852 514L824 758L6 914 M195 598L839 561 M156 755C156 584 478 552 488 705C496 868 156 946 156 755Z M565 698C585 559 819 551 798 669C782 797 556 837 565 698Z',
   notes:["A red sari in the mural picks up the colour of the tiled counter.","Offset rows of red tile run behind the wooden wheels.","The tiles meet a pale ledge at the top of the counter."], titles:["Room","Tilework","Installation"]},
  {slug:'spice-bar', model:'return', subject:'Bar corner',
   shots:["spice-return","spice-facing","spice-painting"], focus:[50,61,50,50], pin:[55,71], aim:[45,65],
   trace:'M0 566H396L689 494L672 433H354L491 257 M281 257L0 448 M0 591H399L687 517 M110 592V965L506 963L670 883L688 494 M502 965V544 M187 625L207 606L226 625Z M281 606H318L300 624Z M347 660L362 640L380 660Z M219 674H254L236 693Z',
   notes:["A blue line of light follows the turn of the bar.","Brass triangles wrap the corner beneath the dark stone top.","Across the room, an artist fills in the trees of the dining room mural."], titles:["Bar","Tilework","Mural"]},
  {slug:'royal-rouge', model:'island', subject:'Stone island',
   shots:["rr-axis","island","rr-vein"], focus:[50,53,59,50], pin:[66,54], aim:[49,59],
   trace:'M278 534L427 521L715 643L451 706Z M450 706V986 M693 652V955 M524 578L583 607L523 615L469 587Z',
   notes:["Daylight fades at the edge of the island. The stone keeps glowing.","The stone projects beyond the cabinets to make room for the stools.","Light passes through the stone and stops at the darkest veins."], titles:["Room","Island","Stone"]},
  {slug:'markham-home-renovation', model:'gable', subject:'Rear gable',
   shots:["alai-front","alai-boom","alai-face"], focus:[50,30,50,50], pin:null, aim:[52,32],
   trace:'M383 392L528 330L662 387L640 405L413 409Z M416 407V657 M636 406V667 M525 308L540 251',
   notes:["At the front door, four white columns carry the eye up to the roof.","On the garden side, a crane brings the gable into place.","The new roof projects over a wall of glass."], titles:["Arrival","Crane lift","Gable"]},
  {slug:'residential-addition-and-basement', model:'addition', subject:'Roof framing',
   shots:["bg-garden","bg-raising","bg-rafters"], focus:[50,39,42,50], pin:[41,35], aim:[48,42],
   trace:'M290 423L708 290L707 315L293 463Z M299 462V668 M680 324V676 M345 427L667 524 M430 398L744 458',
   notes:["A low roof reaches from the brick house into the garden.","The first rafters trace the slope of the new room.","From inside, the old brick wall marks where the house once ended."], titles:["Garden","Framing","Rafters"]},
  {slug:'oshawa-residential-study', model:'stair', subject:'Iron balusters',
   shots:["room-c69a48b200aa","mn-stair","room-185e266e36a8"], focus:[50,49,81,50], pin:[84,43], aim:[43,30],
   trace:'M313 246L536 20 M321 743L309 213 M335 455L534 222 M319 493H390V442H419V394H455V350H488V306H513V267H538 M391 182L417 202C408 231 383 265 407 289C384 305 406 347 419 339 M413 164L394 216C398 227 434 290 408 289C432 284 419 329 396 389',
   notes:["Black ironwork rises beside the front door.","Scrolls of iron repeat between the treads and the sloping handrail.","The same ironwork continues along the upper landing."], titles:["Entrance","Stair","Landing"]},
  {slug:'pickering-basement', model:'kitchen', subject:'Cabinetry',
   shots:["pk-room","pk-tap","pk-long"], focus:[50,52,26,50], pin:[36,36], aim:[34,47],
   trace:'M3 610L306 456L507 437 M6 654L307 484L510 462V560L15 756 M273 467Q199 349 249 426L262 443',
   notes:["A single wall holds the kitchen, leaving the floor open to the window.","Dark base cabinets sit beneath a pale worktop.","The long counter leaves a clear path across the room."], titles:["Basement","Cabinetry","Room"]},
  {slug:'turnstone-node', model:'window', subject:'Window reveal',
   shots:["ts-suite","ts-sill","ts-frame"], focus:[50,44,38,50], pin:[36,36], aim:[48,54],
   trace:'M200 392L757 361L790 661L187 700Z M267 439L729 412L756 630L247 653Z M490 430L495 639 M248 657L185 698 M761 629L792 667',
   notes:["Daylight reaches past the sofa and into the kitchen.","A deep white sill carries light in from the brick well.","The window sits between bare studs during the build."], titles:["Basement","Window","Framing"]},
];

// Unranked Studio additions follow the selected work in their own sector.
const priorities=new Map(chapters.map(({slug},i)=>[slug,i]));
export function collectionOrder(projects){
  const priority=p=>priorities.get(p.slug)??chapters.length;
  return [...projects].sort((a,b)=>
    Number(a.category==='residential')-Number(b.category==='residential') || priority(a)-priority(b));
}

const selected=new Set([
  'pita-pit-uxbridge','boston-pizza-warden','jay-windsor','jay-bhavani-brampton',
  'jay-bhavani-hamilton','jay-etobicoke','jay-bhavani-kitchener','karnavati','spice-bar','oshawa-residential-study'
]);
export function projectCover(p){
  if(!selected.has(p.slug))return;
  const chapter=chapters[priorities.get(p.slug)];
  const photo=find(p,chapter.shots[0]);
  if(photo)return {...photo,desktop:chapter.focus.slice(0,2),mobile:chapter.focus.slice(2)};
}
// Two portrait views, each using its own pixels on wide screens.
export function companion(p,image){
  const crest=p.slug==='jay-bhavani-brampton' && find(p,'br-dining') && find(p,'dining-b-crest');
  if(!crest)return '';
  return image({...crest,alt:''},{sizes:'(max-width:720px) 1px, 39vw',classes:'nd-companion',draggable:false})
    .replace('data-shot=', 'aria-hidden="true" data-companion=');
}

export function storyPairs(projects){
  return chapters.flatMap(chapter=>{
    const project=projects.find(p=>p.slug===chapter.slug);
    if(!project)return [];
    const [image,site,detail]=chapter.shots.map(key=>find(project,key));
    return image && site && detail ? [{...chapter,project,image,site,detail}] : [];
  });
}
const connected=`<svg class="nd-symbol" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M7 18 18 7l15 12M8 20h23"/><circle cx="5" cy="20" r="3.4"/><circle cx="20" cy="6" r="4"/><circle cx="35" cy="20" r="3.4"/></svg>`;
const place=p=>p.location?.split(',')[0]||'';
export const tourName=p=>({'markham-home-renovation':'Alai Circle','royal-rouge':'Royal Rouge','residential-addition-and-basement':'Bluegrass','oshawa-residential-study':'Maine','pickering-basement':'Honey Locust','turnstone-node':'Turnstone'}[p.slug]||displayTitle(p));
const markedName=(p,escape)=>{
  const name=tourName(p), i=name.lastIndexOf(' ');
  return i>0?escape(name.slice(0,i))+' <em>'+escape(name.slice(i+1))+'</em>':escape(name);
};
// Each cut joins two particular photographs. If a project is retired or
// moved, don't describe a juxtaposition that no longer exists.
const links=[
  ['hex','header','A thread of','red.'],
  ['header','service','Along the','order line.'],
  ['service','circle','A place to','pause.'],
  ['circle','booth','A table by','the window.'],
  ['booth','wave','Colour rises','overhead.'],
  ['wave','glass','A curve,','this time in glass.'],
  ['glass','orange','Across the','counter.'],
  ['orange','plant','From the pass','to the table.'],
  ['plant','bench','A seat along','the wall.'],
  ['bench','light','A wall that','glows.'],
  ['light','ribbon','Light behind','the artwork.'],
  ['ribbon','pendant','From circles','to a star.'],
  ['pendant','facade','A glow in','the window.'],
  ['facade','facet','Look','up.'],
  ['facet','panels','A line of','blue.'],
  ['panels','tile','The rhythm of','a wall.'],
  ['tile','return','Tile turns','a corner.'],
  ['return','island','Coming','home.'],
  ['island','gable','Stone gives way','to sky.'],
  ['gable','addition','Under a','new roof.'],
  ['addition','stair','From timber','to iron.'],
  ['stair','kitchen','One floor','down.'],
  ['kitchen','window','Room for','daylight.']
];
function bridge(slide,next){
  const join=links.find(([a,b])=>slide?.model===a&&next?.model===b);
  return join?` data-join="${join[2]}" data-end="${join[3]}"`:'';
}
export function opening(pairs,count,{image,escape,projectUrl}){
  if(!pairs.length)return `<header class="pf-opening pf-simple"><h1>Our <em>projects.</em></h1><a class="pf-browse" href="#work">All projects ${folioIcon('down')}</a></header>`;
  const first=pairs[0], total=pairs.length;
  const shot=(v,priority=false)=>{
    const sizes=priority?folioSize:`max(100vw, ${Math.ceil(90*v.originalWidth/v.originalHeight)}svh)`;
    return image(v,{priority,wait:!priority,draggable:false,sizes}).replace('data-shot=', 'data-feature-image=');
  };
  const tile=({project:p,image:v,focus:[x,y]},i)=>{
    const src=v.variants.find(s=>s.width>=230)||v.variants.at(-1);
    return `<button type="button" class="nd-item" data-journey="${i}" aria-pressed="${i===0}" aria-label="Project ${i+1}, ${escape(tourName(p))}, ${escape(place(p))}">
       <span class="nd-thumb"><img style="object-position:${x}% ${y}%" loading="lazy" fetchpriority="low" data-thumb="${escape(src.file)}" width="${v.originalWidth}" height="${v.originalHeight}" draggable="false" alt=""><b>${pad(i+1)}</b></span>
       <span class="nd-tile-name">${escape(tourName(p))}</span><span class="nd-tile-city">${escape(place(p))}</span></button>`;
  };
  return `<section id="nodes" tabindex="-1" class="pf-opening nd" aria-label="Project tour" aria-roledescription="project tour">
   <div class="pf-feature" data-face="front">
    <a class="sr nd-bypass" href="#work">Skip to the project gallery</a>
    <div class="nd-head">
      <h1>${connected}<span class="sr">Projects</span></h1>
      <div class="nd-sectors" role="group" aria-label="Jump to the first project in a collection">
        ${['commercial','residential'].map((key,i)=>{
          const start=pairs.findIndex(({project})=>(project.category==='residential')===!!i);
          return start<0?'':`<button type="button" data-start="${start}" aria-pressed="${start===0}">${i?'Residential':'Commercial'}</button>`;
        }).join('')}
      </div>
      <a href="#work" class="pf-browse">All projects <span>${count}</span>${folioIcon('down')}</a>
    </div>
    ${pairs.map(({project:p,match,model,subject,image:front,site,detail,notes,titles,focus:[x,y,m,n],pin,aim,trace},i)=>{
      const name=escape(tourName(p)),city=escape(place(p));
      return `<article class="pf-story${i?'':' is-current'}" data-cover="${p.slug}" data-name="${name}"${bridge(pairs[i],pairs[i+1])} data-model="${model}" data-subject="${escape(subject)}" aria-label="${i+1} of ${total}. ${name}, ${city}" data-pin="${pin?.join(' ')||''}" style="--match:jv-${match};--cover:${x}% ${y}%;--mobile:${m}% ${n}%" ${i?'inert aria-hidden="true"':''}>
       <div class="nd-pictures">${[front,site,detail].map((f,j)=>`<div class="pf-${['front','site','detail'][j]}${j?'':' nd-show'}" data-label="${escape(titles[j])}" data-note="${escape(notes[j])}" aria-hidden="${!!j}">${j===1?
          `<div class="nd-sheet"><div class="nd-registered" data-aim="${aim.join(' ')}">${shot(f)}<svg class="nd-trace" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none"><path pathLength="1" vector-effect="non-scaling-stroke" d="${trace}"/></svg></div></div>`:
          shot(f,!i&&!j)+(j===0?companion(p,image):'')}</div>`).join('')}</div>
       <div class="nd-copy">
         <div class="nd-meta"><i></i>${city}${city?', ':''}Ontario</div>
         <h2${name.length>15?' class="nd-long"':''}><a href="${projectUrl(p)}">${markedName(p,escape)}</a></h2>
         <div class="nd-caption">${notes.map((note,j)=>`<p${j?' aria-hidden="true"':''}>${escape(note)}</p>`).join('')}</div>
       </div>
      </article>`;
    }).join('\n')}
    <div class="nd-bridge" aria-hidden="true"><div><small></small><span>${folioIcon('arrow')}</span><small></small></div><p><span></span> <em></em></p></div>
    <button type="button" class="nd-sketch" aria-label="Assemble or separate the illustrated layers" hidden>
      <canvas class="nd-drawing" width="560" height="380" aria-hidden="true"></canvas>
      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg><b></b></span>
    </button>
    <div class="nd-chapters" role="group" aria-label="Scenes in this project">
     ${[0,1,2].map(k=>`<button type="button" data-beat="${k}"${k===1?' class="pf-reveal"':!k?' data-exit':''} aria-pressed="${!k}"><i></i><span>${escape(first.titles[k])}</span></button>`).join('')}
    </div>
    <div class="nd-actions">
      <a class="nd-open" href="${projectUrl(first.project)}">View project ${folioIcon('open')}</a>
      <button type="button" class="nd-play" aria-pressed="false"><svg viewBox="0 0 44 44" fill="none" aria-hidden="true"><circle cx="22" cy="22" r="20" stroke="currentColor" stroke-opacity=".64"/><circle class="nd-ring" cx="22" cy="22" r="20" pathLength="1" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M18 15.5 29 22l-11 6.5Z"/><path stroke="currentColor" stroke-width="3" d="M18.5 16v12m7-12v12"/></svg><span>Play tour</span></button>
    </div>
    <span role="status" class="sr" id="pf-announcement"></span>
    <div class="nd-dock">
     <div class="nd-nav">
      <button type="button" class="nd-map" aria-label="Choose a project" aria-haspopup="dialog">${folioIcon('gallery')}<span class="nd-count"><span>01</span><i>/</i>${pad(total)}</span></button>
      <div class="nd-track" role="group" aria-label="Jump to a project">${pairs.map(tile).join('\n')}</div>
     </div>
     <button class="nd-scroll" type="button">${folioIcon('down')}<span>Scroll to explore</span></button>
     <div class="nd-arrow">
      <button type="button" data-turn="-1" aria-label="Previous project">${folioIcon('back')}</button>
      <button type="button" data-turn="1" aria-label="Next project"><span class="nd-coming"><small>Next</small><strong></strong></span>${folioIcon('arrow')}</button>
     </div>
    </div>
   </div>
   <dialog class="nd-atlas" aria-labelledby="nd-atlas-title">
    <div class="nd-atlas-inner"><div class="nd-atlas-top">
     <h2 id="nd-atlas-title">All <em>projects.</em></h2>
     <button type="button" aria-label="Close project list" data-dismiss>${folioIcon('close')}</button></div>
     <div class="nd-tiles"></div></div>
   </dialog>
  </section>`;
}

// Preserve the native next link for filtered visits and give a full
// collection visit the same destination and composition as the tour.
export function continuation(next,number,count,{image,escape}){
  const frame=chapters[priorities.get(next?.slug)];
  const shot=frame&&find(next,frame.shots[0]);
  if(!shot)return '';
  const [x,y,m,n]=frame.focus;
  const media=image({...shot,alt:''},{sizes:'(max-width:720px) 116vw, 100vw',draggable:false})
    .replace('data-shot=', 'data-forward=');
  const label=number===1?'Back to the first project':'Next project';
  return `<div class="case-handoff" style="--wall:${x}% ${y}%;--pocket:${m}% ${n}%">
    ${media}
    <div class="case-letter"><div>${label} <i></i> ${pad(number)} / ${pad(count)}</div>
    <strong>${markedName(next,escape)}</strong>
    <div>${escape(place(next)||'Ontario')} ${folioIcon('arrow')}</div></div>
  </div>`;
}

export function catalogTools(count){
 return `<div class="nd-index">
    <h2>All <em>projects.</em><sup>${count}</sup></h2>
    <label class="nd-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7.1"/><path d="m15 15 6.25 6.25"/></svg><input type="search" id="nd-query" maxlength="72" placeholder="Search by project or city" aria-label="Search by project or city" autocomplete="off"></label>
 </div>`;
}
export function views(){
  return `<div class="pf-actions" data-label="All projects"><button type="button" data-refine aria-label="Filters" aria-expanded="false" aria-controls="pf-more">${folioIcon('filters')}<span>Filters</span><i hidden></i></button>
    <div class="view" role="group" aria-label="Display projects">${[['gallery','Gallery'],['list','Index'],['immersive','Immersive']].map(([id,label])=>`<button type="button" data-view="${id}" aria-label="${label}" title="${label}" aria-pressed="${id==='gallery'}">${folioIcon(id)}<span class="sr">${label}</span></button>`).join('')}</div></div>`;
}
