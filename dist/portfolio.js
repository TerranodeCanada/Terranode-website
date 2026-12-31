// Only the Projects page and visits from a filtered collection need the archive.
export function portfolio(params, { $, all, remember, loadPhoto, filterFor, visit, passVisit }) {
  function group(buttons,select) {
    buttons.forEach((el,i)=>{
      el.addEventListener('click',()=>select(el));
      el.addEventListener('keydown',event=>{
        const d={ArrowLeft:-1,ArrowRight:1}[event.key];
        if(!d || event.altKey || event.ctrlKey || event.metaKey)return;
        event.preventDefault();
        const next=buttons[(i+d+buttons.length)%buttons.length];
        next.focus();
        select(next);
      });
    });
  }
  const mode=value=>value==='index'||value==='list'?'list':value==='immersive'?'immersive':'gallery';
  const slug=value=>typeof value==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(value) ? value : '';
  const locationValue=value=>typeof value==='string' ? value.slice(0,150) : '';
  function archivePath({filter,view,location,service,slide}){
    const q=new URLSearchParams();
    if(filter!=='all')q.set('filter',filter);
    if(view!=='gallery' || filter!=='all')q.set('view',view);
    if(view==='immersive' && slug(slide))q.set('slide',slide);
    if(location)q.set('location',location);
    if(service)q.set('service',service);
    return 'projects'+(q.size?'?'+q:'');
  }
  const matches=(p,group,place,service)=>(group==='all' || p.category===group || group==='franchise'&&p.franchise)
    && (!place || p.location===place) && (!service || p.services.includes(service));
  const back=$('.return, main a[href="projects#work"]');
  if(back && visit){
    const from=slug(visit.filter)||'all', view=mode(visit.view);
    const place=locationValue(visit.location), service=slug(visit.service);
    const backPath=archivePath({filter:from,view,slide:visit.slide,location:place,service});
    for(const a of all('.return, .all-work, main a[href="projects#work"]'))a.href=backPath;
    if(from!=='all' || place || service){
      const previous=$('[data-project-direction=previous]'),next=$('[data-project-direction=next]');
      if(!previous || !next)return;
      // The cached index contains only the public project fields needed for navigation.
      fetch('portfolio-index.json?v=3').then(response=>response.ok?response.json():[]).then(rows=>{
        const filtered=rows.filter(p=>matches(p,from,place,service));
        const i=filtered.findIndex(p=>p.slug===document.body.dataset.page);
        if(i<0)return;
        previous.hidden=next.hidden=true;
        const update=(a,p)=>{
          a.href=p.path;a.querySelector('span').textContent=p.reference;
          const thumbnail=a.querySelector('img');
          thumbnail.hidden=!p.cover;
          if(p.cover)thumbnail.src=p.cover;
          else thumbnail.removeAttribute('src');
          a.hidden=false;
        };
        if(filtered.length>2)update(previous,filtered[(i-1+filtered.length)%filtered.length]);
        if(filtered.length>1)update(next,filtered[(i+1)%filtered.length]);
        const related=$('[data-project-direction=related]');
        if(related){
          const path=new URL(related.href).pathname.split('/').at(-1);
          if([previous,next].some(a=>!a.hidden && new URL(a.href).pathname.endsWith('/'+path)))related.hidden=true;
        }
      }).catch(()=>{});
    }
  }
  const grid=$('.work-grid');
  if(!grid || !document.body.matches('[data-page=work]'))return;
  const screen=$('.reel'), plates=all('.plate'), picks=all('[data-pick]'), cards=all('.work-grid .card');
  const filters=all('[data-filter]'), views=all('[data-view]'), pad=n=>String(n).padStart(2,'0');
  const placeField=$('#archive-location'), serviceField=$('#archive-service');
  // Keep live search local to this view. Only the existing public facets enter URLs.
  const search=$('#nd-query');
  const clean=value=>value.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const words=cards.map(c=>clean([c.dataset.key,c.dataset.location,c.dataset.group,
    c.querySelector('.card-line').textContent,c.querySelector('.card-note').textContent].join(' ')));
  if(search && typeof visit?.query==='string')search.value=visit.query.slice(0,72);
  const supported=(field,value)=>field && Array.from(field.options).some(o=>o.value===value) ? value : '';
  let filter=filterFor(visit?.filter ?? params.get('filter'),filters.map(b=>b.dataset.filter));
  let view=mode(visit?.view ?? params.get('view'));
  let place=supported(placeField,visit?.location ?? params.get('location')), service=supported(serviceField,visit?.service ?? params.get('service'));
  const requested=visit?.slide || params.get('slide');
  const initial=requested==='oshawa-residence'?'oshawa-residential-study':requested;
  let active=plates.findIndex(el=>el.dataset.key===initial || el.querySelector('a').getAttribute('href')===initial);
  let subset=[];
  if(params.has('slide') && !params.has('view') && !place && !service && filter==='all')view='immersive';
  const state=(top=0)=>({filter,view,query:search?.value || '',slide:plates[active]?.querySelector('a').getAttribute('href')||'',location:place,service,top});
  function save(top=0){
    const visit=state(top);
    remember({visit},archivePath(visit));
    return visit;
  }
  const empty=$('#archive-empty');
  if(!screen){
    empty.hidden=false;empty.querySelector('p').textContent='There are no published projects to browse.';
    $('.archive-controls').hidden=true;empty.querySelector('button').hidden=true;return;
  }
  const strip=$('.picks');
  const headings=all('.work-grid [data-sector]');
  let shown=0, selected=0;
  function displayPlate(index){
    const plate=plates[index], img=plate.querySelector('img');
    loadPhoto(img);
    // Keep the previous room visible until the selected photograph can paint.
    const reveal=()=>{
      if(index!==active || screen.hidden)return;
      if(shown!==index){
        plates[shown].classList.remove('current');
        plate.classList.add('current');
        shown=index;
      }
    };
    if(img && !img.complete && img.decode)img.decode().then(reveal,reveal);
    else reveal();
  }
  function select(idx,change=true){
    if(!subset.length)return;
    const last=selected;
    selected=active=subset.includes(idx)?idx:subset[0];
    const pos=subset.indexOf(active), pick=picks[active];
    if(last!==active){
      plates[last].inert=true;
      plates[last].setAttribute('aria-hidden','true');
      picks[last].setAttribute('aria-pressed','false');
    }
    plates[active].inert=false;
    plates[active].setAttribute('aria-hidden','false');
    pick.setAttribute('aria-pressed','true');
    if(view==='immersive'){
      displayPlate(active);
      if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft+=pick.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-pick.offsetWidth)/2;
      $('.readout').textContent=pad(pos+1)+' / '+pad(subset.length);
      $('.track').style.setProperty('--fraction',(pos+1)/subset.length);
      $('#reel-status').textContent=pick.getAttribute('aria-label')+', '+(pos+1)+' of '+subset.length;
    }
    if(change)save();
  }
  const advance=delta=>select(subset[(subset.indexOf(active)+delta+subset.length)%subset.length]);
  function render(change=false){
    if(placeField)placeField.value=place;
    if(serviceField)serviceField.value=service;
    filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
    views.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
    grid.classList.toggle('list',view==='list');
    subset=[];
    const query=clean(search?.value||'').split(' ').filter(Boolean);
    const totals={commercial:0,residential:0};
    cards.forEach((card,i)=>{
      const show=matches({category:card.dataset.group,franchise:card.hasAttribute('data-franchise'),
        location:card.dataset.location,services:(card.dataset.services||'').split(' ')},filter,place,service) && query.every(word=>words[i].includes(word));
      card.hidden=picks[i].hidden=!show;
      if(show){
        subset.push(i);
        totals[card.dataset.group==='residential'?'residential':'commercial']++;
      }
    });
    headings.forEach(heading=>{
      const count=totals[heading.dataset.sector];
      heading.hidden=!count;
      heading.querySelector('span').textContent=count+(count===1?' project':' projects');
    });
    empty.hidden=Boolean(subset.length);
    screen.hidden=!subset.length || view!=='immersive';
    grid.hidden=!screen.hidden;
    document.body.classList.toggle('overlay',!screen.hidden);
    $('#result-count').textContent=subset.length+' '+(subset.length===1?'project':'projects');
    $('.archive-fields [data-reset-filters]').hidden=filter==='all' && !place && !service && !query.length;
    $('.archive-toggle').textContent='Browse '+subset.length+' '+(subset.length===1?'project':'projects');
    all('[data-move]').forEach(button=>button.disabled=subset.length<2);
    if(subset.length)select(active,change);
    else if(change)save();
  }
  if(visit?.top && initial && view==='gallery')grid.dataset.resume=initial;
  grid.dataset.catalogReady='';
  render();
  const goSection=destination=>{
    destination.focus({preventScroll:true});
    destination.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  };
  function updateFilters(){
    const wasImmersive=!screen.hidden;
    if(view==='immersive')view='gallery';
    render(true);
    grid.classList.remove('refresh');
    requestAnimationFrame(()=>requestAnimationFrame(()=>grid.classList.add('refresh')));
    if(wasImmersive)window.scrollTo(0,0);
  }
  search?.addEventListener('input',()=>render(true));
  group(filters,b=>{filter=b.dataset.filter;updateFilters()});
  placeField?.addEventListener('change',()=>{place=placeField.value;updateFilters()});
  serviceField?.addEventListener('change',()=>{service=serviceField.value;updateFilters()});
  all('[data-reset-filters]').forEach(b=>b.onclick=()=>{
    filter='all';place='';service='';if(search)search.value='';updateFilters();filters[0].focus({preventScroll:true});
  });
  group(views,b=>{
    view=b.dataset.view;render(true);
    if(view==='immersive' && subset.length)goSection(screen);
  });
  $('.archive-toggle').onclick=e=>{
    e.preventDefault();if(view==='immersive')view='gallery';render(true);goSection($('#work'));
  };
  all('[data-move]').forEach(b=>b.onclick=()=>advance(+b.dataset.move));
  picks.forEach((b,i)=>b.onclick=()=>select(i));
  screen.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'||e.key==='End')select(e.key==='Home'?subset[0]:subset.at(-1));
    else advance(e.key==='ArrowLeft'?-1:1);
    if(e.target.matches('[data-pick]'))picks[active].focus({preventScroll:true});
    else if(e.target.closest('.plate'))plates[active].querySelector('a').focus({preventScroll:true});
  });
  let start=null;
  screen.addEventListener('pointerdown',e=>{
    if(e.target.closest('a,button')||e.button!==0||!e.isPrimary)return;
    start=[e.clientX,e.clientY,e.pointerId];if(e.isTrusted)screen.setPointerCapture(e.pointerId);
  });
  screen.addEventListener('pointermove',e=>{
    if(start && e.pointerId===start[2])screen.style.setProperty('--pull',Math.min(28,Math.max(-28,(e.clientX-start[0])*.12))+'px');
  });
  function release(){start=null;screen.style.removeProperty('--pull')}
  screen.addEventListener('pointercancel',release);
  screen.addEventListener('lostpointercapture',release);
  screen.addEventListener('pointerup',e=>{
    if(!start||e.pointerId!==start[2])return;
    const dx=e.clientX-start[0],dy=e.clientY-start[1];release();
    if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.2)advance(dx>0?-1:1);
  });
  for(const a of all('.plate a,.work-grid .card a:not(.study-link)'))a.addEventListener('click',event=>{
    const y=Math.round(scrollY);if(a.closest('.plate'))view='immersive';
    else if(view==='immersive')view='gallery';
    if(a.closest('.card'))active=cards.indexOf(a.closest('.card'));
    passVisit(event,save(y));
  });
  // On tall displays the residential comparisons can be more than 100,000
  // pixels down the page. Use the actual document limit after layout.
  const saved=Number(visit?.top ?? params.get('at'));
  const top=Number.isFinite(saved)?Math.max(0,Math.round(saved)):0;
  if(params.has('at') || params.has('slide'))save(top);
  if(top>0)requestAnimationFrame(()=>window.scrollTo({
    top:Math.min(top,document.documentElement.scrollHeight),left:0,behavior:'instant'
  }));

}
