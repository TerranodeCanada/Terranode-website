// Editorial choices for the Projects collection. The album covers and ordering
// remain the owner's selections in the index, immersive viewer and catalog.
const galleryViews={
  'chicknville-windsor':'cv-windows','jay-windsor':'leaves','jimmy-johns':'room-155604e92bea',
  atithi:'booths','mr-puffs-london':'room-bfa29d3328ab','spice-bar':'web-55504de576f6b5be0aeac0eb',
  'raju-omlet':'raju-dining-wall','jay-etobicoke':'jay-eto-room',
  'pita-pit-uxbridge':'ux-seats','jay-bhavani-brampton':'br-bench','boston-pizza-warden':'bp-dining',
  'raju-omlet-kitchener':'web-74ae9aff0378ae7d7e3b2021','jay-bhavani-hamilton':'jh-lit',
  subway:'web-62a473a22d315cbabb376749','ande-ka-funda-mississauga':'akf-room',
  'pickering-basement':'pk-long','royal-rouge':'rr-foyer','oshawa-residential-study':'room-185e266e36a8'
};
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

// object-fit:cover can take more source pixels than the viewport is wide.
// Match the stage height limits. The preload and the visible image share this.
export function folioSize(photo){
  const ratio=photo.originalWidth/photo.originalHeight;
  if(!(ratio>1))return '(max-width: 720px) max(100vw, 105svh), 100vw';
  const height=vw=>'max(100vw, min('+Math.ceil(vw*ratio)+'vw, '+Math.ceil(100*ratio)+'svh))';
  return '(max-width: 720px) '+height(160)+', (max-width: 1020px) '+height(90)+', '+height(62);
}
const pad=n=>String(n).padStart(2,'0');
const find=(p,key)=>p.photos.find(v=>v.id===key&&v.state==='cleared'&&!v.video&&v.variants?.length);
export const galleryPhoto=p=>find(p,galleryViews[p.slug]);
export const displayTitle=p=>(p.collectionTitle||p.title).split(', ')[0];
// Each shot belongs to its Node. The tour order follows related materials and cities.
// Use published photo IDs so edits in Studio never shift another image into a caption.
// Frame order: room, site / working side, detail. Focus is desktop x, phone x, pointer x and y.
const chapters=[
  {slug:'jay-bhavani-brampton', model:'plant', subject:'Planted wall', focus:[60,77,82,33],
   shots:["br-dining","br-lamp","br-bench"],
   notes:["Glass pendants hang between pockets of green.","A strip of light traces the inside of a timber frame.","The garden continues down the dining wall."], titles:["Dining room","Installation","Site detail"]},
  {slug:'atithi', model:'light', subject:'Lightbox', focus:[56,46,70,38],
   shots:["room-35a8ecb5097a","room-ff9dbbed6668","at-printed-panel"],
   notes:["A dancer lights up the last booth by the window.","Two ladders, two covered seats and a wall of tiny lights.","Behind the dancer, a grid of LEDs lights the whole print."], titles:["Room","Installation","Light study"]},
  {slug:'boston-pizza-warden', model:'booth', subject:'Booth joinery', focus:[54,52,71,49],
   shots:["room-082f7b9126ab","room-4ccbf5bb92b7","web-bd9092e4046e1e1372952e19"],
   notes:["A row of booths gives every table a view of the game.","Timber panels and loose seats fill the aisle during the refit.","Red and ochre meet at a single seam behind the cushions."], titles:["Room","Refit","Upholstery"]},
  {slug:'raju-omlet', model:'circle', subject:'Round seat', focus:[54,50,59,53],
   shots:["raju-chandelier","round","window"],
   notes:["A circle of yellow seats catches the afternoon sun.","Three tables turn a planted centrepiece into a place to sit.","At the windows, brass table bases catch the same light."], titles:["Room","Seating","Windows"]},
  {slug:'raju-omlet-kitchener', model:'bench', subject:'Banquette', focus:[55,42,62,49],
   shots:["web-bf73525cf2280e135fb0a418","rt-rk-15","rt-rk-12"],
   notes:["A long red bench draws the eye to the light at the door.","Pairs of tables sit against the timber wall.","An illuminated panel runs almost the full length of the bench."], titles:["Room","Tables","Seating"]},
  {slug:'mr-puffs-london', model:'hex', subject:'Honeycomb', focus:[50,54,66,32],
   shots:["room-c32ad8ea04c5","room-e73d73ec098a","room-ef93ab8e99bf"],
   notes:["A honeycomb of light runs from the menus to the stools.","Two tracks of light mark the length of an empty shop.","The hexagons glow while the glass is still wrapped."], titles:["Room","First visit","Lighting"]},
  {slug:'jay-windsor', model:'wave', subject:'Ceiling baffles', focus:[52,56,70,22],
   shots:["jb-room","jb-rig","jb-crew"],
   notes:["Blue and yellow curves lead diners in from the street.","The first band of colour hangs above a yellow scaffold.","A second wave takes shape by the front windows."], titles:["Room","Installation","Overhead"]},
  {slug:'chicknville-windsor', model:'wall', subject:'Street mural', focus:[58,31,58,41],
   shots:["cv-room","room-ba6cd71599ea","cv-mural"],
   notes:["A Nashville street runs the length of a Windsor dining room.","Ceiling tiles and a bare floor fill the original shop.","Spotlights bring a red wash of city lights down to the tables."], titles:["Room","First visit","Wall detail"]},
  {slug:'jimmy-johns', model:'header', subject:'Bulkhead', focus:[50,52,67,29],
   shots:["room-5b20d6ec0045","jj-demolition","jj-light"],
   notes:["One red line connects the order counter to pickup.","The stripped shop opens up around its steel columns.","Parallel strips throw light onto the glass and stainless steel."], titles:["Room","Strip-out","Lighting"]},
  {slug:'subway', model:'glass', subject:'Glass return', focus:[55,55,65,53],
   shots:["web-06489ea3c3f308c61fc90408","web-62a473a22d315cbabb376749","sq-glass"],
   notes:["One counter tells two stories, one on each side of the glass.","From the prep side, a row of steel wells leads to the till.","At the bend in the counter, curved glass meets a flat return."], titles:["Room","Prep side","Glass detail"]},
  {slug:'spice-bar', model:'paint', subject:'Painted wall', focus:[62,79,78,37],
   shots:["web-55504de576f6b5be0aeac0eb","web-85117d85a7cfadf724b5eaf8","web-8d22df76928aa27e4fe27d23"],
   notes:["A painted street scene faces a cart built into the bar.","A timber frame grows around the old cabinet.","The last brushstrokes go in between the ladders."], titles:["Room","Joinery","Mural"]},
  {slug:'karnavati', model:'wheel', subject:'Cart wheels', focus:[52,73,71,62],
   shots:["rt-ka-2","web-c2cbf50f6d091ffcc5615187","rt-ka-7"],
   notes:["Two wooden wheels turn a tiled counter into a street cart.","The plywood edge shows how the counter projects over its base.","Spokes and red tiles sit just below the glass."], titles:["Room","Assembly","Wheel detail"]},
  {slug:'jabbarbhai-biriyani', model:'facade', subject:'Shopfront', focus:[56,53,72,36],
   shots:["jabbar-9136","jabbar-3824","jabbar-8952"],
   notes:["The new shopfront glows through the snow on opening night.","A low, dark fascia spans the old storefront.","Inside, timber strips turn the corner of the service counter."], titles:["Room","First visit","Joinery"]},
  {slug:'pita-pit-uxbridge', model:'partition', subject:'Divider', focus:[50,41,52,59],
   shots:["ux-seats","ux-shell","ux-grid"],
   notes:["A low tiled wall guides the way from the door to the counter.","Paper covers the windows of the empty corner unit.","Two heights of steel mark the line between service and seating."], titles:["Furnishing study","First visit","Framing"]},
  {slug:'jay-etobicoke', model:'facet', subject:'Ceiling frame', focus:[54,54,66,24],
   shots:["jay-eto-room","ceiling","jay-eto-windows"],
   notes:["A blue ceiling folds around a room open to daylight.","Eight turns of the ceiling frame draw a room around the tables.","At the windows, blue booths pick up the colour overhead."], titles:["Room","Ceiling","Windows"]},
];

export function storyPairs(projects){
  return chapters.flatMap(chapter=>{
    const project=projects.find(p=>p.slug===chapter.slug);
    if(!project)return [];
    const [image,site,detail]=chapter.shots.map(key=>find(project,key));
    if(!image || !site || !detail)return [];
    const cover=project.collectionCover;
    if(cover?.id===image.id && cover.state==='cleared'){
      return [{...chapter,project,image:cover,site,detail,
        titles:['Dining concept',...chapter.titles.slice(1)],
        notes:['Three tables set for two beneath the planted wall.',...chapter.notes.slice(1)]}];
    }
    return [{...chapter,project,image,site,detail}];
  });
}
const connected=`<svg class="nd-symbol" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M7 18 18 7l15 12M8 20h23"/><circle cx="5" cy="20" r="3.4"/><circle cx="20" cy="6" r="4"/><circle cx="35" cy="20" r="3.4"/></svg>`;
const pin=`<svg viewBox="0 0 18 21" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path d="M9 19C7 16.8 2.4 12 2.4 8a6.6 6.6 0 1 1 13.2 0c0 4-4.6 8.8-6.6 11Z"/><circle cx="9" cy="8" r="2.35"/></svg>`;
const place=p=>p.location?.split(',')[0]||'';
const markedName=(p,escape)=>{
  const name=displayTitle(p), i=name.lastIndexOf(' ');
  return i>0?escape(name.slice(0,i))+' <em>'+escape(name.slice(i+1))+'</em>':escape(name);
};
export function opening(pairs,count,{image,escape,projectUrl}){
  if(!pairs.length)return `<header class="pf-opening pf-simple"><h1>Our <em>projects.</em></h1><a class="pf-browse" href="#work">All projects ${folioIcon('down')}</a></header>`;
  const first=pairs[0], total=pairs.length;
  const shot=(v,priority=false)=>image(v,{priority,wait:!priority,draggable:false,sizes:folioSize(v)}).replace('data-shot=', 'data-feature-image=');
  const tile=({project:p,image:v},i)=>{
    const src=v.variants.find(s=>s.width>=230)||v.variants.at(-1);
    return `<button type="button" class="nd-item" data-journey="${i}" aria-pressed="${i===0}" aria-label="Node ${i+1}, ${escape(displayTitle(p))}, ${escape(place(p))}">
       <span class="nd-thumb"><img loading="lazy" fetchpriority="low" src="${escape(src.file)}" width="${v.originalWidth}" height="${v.originalHeight}" draggable="false" alt=""><b>${pad(i+1)}</b></span>
       <span class="nd-tile-name">${escape(displayTitle(p))}</span><span class="nd-tile-city">${escape(place(p))}</span></button>`;
  };
  return `<section id="nodes" tabindex="-1" class="pf-opening nd" aria-label="Restaurant Nodes" aria-roledescription="carousel">
   <div class="pf-feature" data-face="front">
    <div class="nd-head">
      <h1>${connected} Restaurant Nodes</h1>
      <a href="#work" class="pf-browse">All projects <span>${count}</span>${folioIcon('down')}</a>
    </div>
    <div class="nd-chapters" hidden>
      <div role="group" aria-label="Story frames">
        ${[1,2,0].map(k=>`<button type="button" data-beat="${k}" aria-pressed="${!k}"><i></i><span>${escape(first.titles[k])}</span></button>`).join('')}
      </div>
      <button type="button" data-exit aria-label="Close study">${folioIcon('close')}</button>
    </div>
    ${pairs.map(({project:p,match,model,subject,image:front,site,detail,notes,titles,focus:[x,m,u,v]},i)=>{
      const name=escape(displayTitle(p)),city=escape(place(p));
      return `<article class="pf-story${i?'':' is-current'}" data-cover="${p.slug}" data-model="${model}" data-subject="${escape(subject)}" aria-label="${i+1} of ${total}. ${name}, ${city}" style="--match:jv-${match};--x:${x}%;--m:${m}%;--u:${u}%;--v:${v}%" ${i?'inert aria-hidden="true"':''}>
       <div class="nd-pictures">${[front,site,detail].map((f,j)=>`<div class="pf-${['front','site','detail'][j]}${j?'':' nd-show'}" data-label="${escape(titles[j])}" data-note="${escape(notes[j])}" aria-hidden="${!!j}">${shot(f,!i&&!j)}</div>`).join('')}</div>
       <div class="nd-copy">
         <div class="nd-meta">${pin}${city}${city?', ':''}Ontario${titles[0]!=='Room'?`<span class="nd-medium">${escape(titles[0])}</span>`:''}</div>
         <h2${name.length>15?' class="nd-long"':''}><a href="${projectUrl(p)}">${markedName(p,escape)}</a></h2>
         <p>${escape(notes[0])}</p>
       </div>
       ${i?'':`<button type="button" class="pf-reveal" aria-label="Explore ${escape(subject.toLowerCase())} study">
       <i></i><svg viewBox="0 0 67 30" aria-hidden="true"><path d="M0 29.5H36L66 .5"/></svg><span>${escape(subject)}<b></b></span>
       </button>`}
      </article>`;
    }).join('\n')}
    <button type="button" class="nd-sketch" aria-label="Assemble or separate the illustrated layers" hidden>
      <canvas width="560" height="380" aria-hidden="true"></canvas>
      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg><b></b></span>
    </button>
    <div class="nd-actions">
      <a class="nd-open" href="${projectUrl(first.project)}">View project ${folioIcon('open')}</a>
      <button type="button" class="nd-play" aria-pressed="false"><svg viewBox="0 0 44 44" fill="none" aria-hidden="true"><circle cx="22" cy="22" r="20" stroke="currentColor" stroke-opacity=".64"/><circle class="nd-ring" cx="22" cy="22" r="20" pathLength="1" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M18 15.5 29 22l-11 6.5Z"/><path stroke="currentColor" stroke-width="3" d="M18.5 16v12m7-12v12"/></svg><span>Play tour</span></button>
    </div>
    <span role="status" class="sr" id="pf-announcement"></span>
   </div>
   <div class="nd-dock">
     <div class="nd-nav">
       <div class="nd-count"><span>01</span><i></i>${pad(total)}</div>
       <div class="nd-arrow"><button type="button" data-turn="-1" aria-label="Previous Node">${folioIcon('back')}</button><button type="button" data-turn="1" aria-label="Next Node">${folioIcon('arrow')}</button></div>
       <button type="button" class="nd-map" aria-haspopup="dialog">${folioIcon('gallery')}<span>All Nodes</span></button>
     </div>
     <div class="nd-track" role="group" aria-label="Choose a restaurant Node">${pairs.map(tile).join('\n')}</div>
   </div>
   <dialog class="nd-atlas" aria-labelledby="nd-atlas-title">
    <div class="nd-atlas-inner"><div class="nd-atlas-top">
     <h2 id="nd-atlas-title">Restaurant <em>Nodes</em></h2>
     <button type="button" aria-label="Close all Nodes" data-dismiss>${folioIcon('close')}</button></div>
     <div class="nd-tiles"></div></div>
   </dialog>
  </section>`;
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
