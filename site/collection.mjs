// Editorial choices for the Projects collection. The album covers and ordering
// remain the owner's selections in the index, immersive viewer and catalog.
const galleryViews={
  'chicknville-windsor':'cv-windows','jay-windsor':'leaves','jimmy-johns':'room-155604e92bea',
  atithi:'booths','mr-puffs-london':'room-bfa29d3328ab','spice-bar':'web-55504de576f6b5be0aeac0eb',
  'raju-omlet':'raju-dining-wall','jay-etobicoke':'jay-eto-room',
  'pita-pit-uxbridge':'ux-aisle','jay-bhavani-brampton':'br-bench','boston-pizza-warden':'bp-dining',
  'raju-omlet-kitchener':'web-74ae9aff0378ae7d7e3b2021','jay-bhavani-hamilton':'jh-lit',
  subway:'web-62a473a22d315cbabb376749','ande-ka-funda-mississauga':'akf-room',
  'pickering-basement':'pk-long','royal-rouge':'rr-foyer','oshawa-residential-study':'room-185e266e36a8'
};
// Faces of the same room. First pair is the design rendering and actual site.
const stories=[
  ['jay-bhavani-brampton','br-dining','br-bench','Dining room','Wall detail',56,49],
  ['royal-rouge','rr-axis','rr-bases','Backlit stone','Cabinet installation',55,54],
  ['ande-ka-funda-mississauga','akf-room','akf-first-wall','The dining room','First visit',61,40],
  ['markham-home-renovation','room-ad796cc80864','room-7f894519a5d2','The island','Stone installation',55,48],
  ['boston-pizza-warden','bp-dining','bp-lift','The booth row','The refit',61,48]
];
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
export const folioSize='(max-width: 720px) max(96vw, 155svh), (max-width: 1100px) 125vw, 90vw';
const pad=n=>String(n).padStart(2,'0');
const find=(p,key)=>p.photos.find(v=>v.id===key&&v.state==='cleared'&&!v.video&&v.variants?.length);
export const galleryPhoto=p=>find(p,galleryViews[p.slug]);
export const displayTitle=p=>(p.collectionTitle||p.title).split(', ')[0];
export function storyPairs(projects){
  return stories.flatMap(([id,front,site,caption,note,x,y])=>{
    const project=projects.find(p=>p.slug===id);
    const image=project&&find(project,front),earlier=project&&find(project,site);
    return image&&earlier?[{project,image,earlier,caption,note,x,y}]:[];
  });
}
export function opening(pairs,count,{image,escape,projectUrl}){
  const title=`<div class="pf-title"><h1>Our <em>projects.</em></h1>
     <a class="pf-browse" href="#work"><span>View all ${count}${count===1?' project':''}</span>${folioIcon('down')}</a></div>`;
  if(!pairs.length)return `<header class="pf-opening pf-simple">${title}</header>`;
  const photograph=(v,first)=>image(v,{priority:first,wait:!first,draggable:false,sizes:first?folioSize:'(max-width: 720px) max(96vw, 92svh), 90vw'}).replace('data-shot=', 'data-feature-image=');
  return `<header class="pf-opening">
    ${title}
    <section class="pf-feature" aria-label="Selected project stories" aria-roledescription="carousel" data-face="front">
    ${pairs.map(({project:p,image:v,earlier,caption,note,x,y},i)=>{
       const name=escape(displayTitle(p)),city=escape(p.archiveLocation||p.location);
       return `<article class="pf-story${i?'':' is-current'}" aria-label="${i+1} of ${pairs.length}. ${name}, ${city}" data-cover="${p.slug}" style="--focal:${x}% ${y}%" ${i?'inert aria-hidden="true"':''}>
       <div class="pf-photos"><div class="pf-front">${photograph(v,i===0)}</div><div class="pf-site" aria-hidden="true">${photograph(earlier,false)}</div></div>
       <div class="pf-credit"><p>${city}<span class="pf-tick"></span><span class="pf-place">${escape(caption)}</span><span class="pf-note">${escape(note)}</span></p>
       <h2><a href="${projectUrl(p)}">${name}${folioIcon('open')}</a></h2></div>
     </article>`;
    }).join('\n')}
    <div class="pf-paging" hidden><span class="pf-count"><b>01</b><i></i>${pad(pairs.length)}</span>
      <button aria-label="Previous featured project" data-turn="-1">${folioIcon('back')}</button>
      <button aria-label="Next featured project" data-turn="1">${folioIcon('arrow')}</button>
    </div>
    <button class="pf-reveal" aria-label="Show ${escape(pairs[0].note)}" aria-pressed="false" hidden>${folioIcon('split')}<span>${escape(pairs[0].note)}</span></button>
    <span role="status" aria-live="polite" class="sr" id="pf-announcement"></span>
    </section>
  </header>`;
}

export function views(){
  return `<div class="pf-actions" data-label="All projects"><button type="button" data-refine aria-label="Filters" aria-expanded="false" aria-controls="pf-more">${folioIcon('filters')}<span>Filters</span><i hidden></i></button>
    <div class="view" role="group" aria-label="Display projects">${[['gallery','Gallery'],['list','Index'],['immersive','Immersive']].map(([id,label])=>`<button type="button" data-view="${id}" aria-label="${label}" title="${label}" aria-pressed="${id==='gallery'}">${folioIcon(id)}<span class="sr">${label}</span></button>`).join('')}</div></div>`;
}
