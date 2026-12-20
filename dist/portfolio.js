// Only the Projects page and visits from a filtered collection need the archive.
export function portfolio(params, { $, all, remember, loadPhoto, filterFor }) {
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
  const offset=value=>Number.isFinite(Number(value)) ? Math.max(0,Math.min(Math.round(Number(value)),99999)) : 0;
  function archivePath(group,view,slide,top,place,service){
    const q=new URLSearchParams();
    if(group!=='all')q.set('filter',group);
    q.set('view',view);
    if(slug(slide))q.set('slide',slide);
    if(place)q.set('location',place);
    if(service)q.set('service',service);
    if(offset(top))q.set('at',offset(top));
    return 'work.html'+(q.size?'?'+q:'');
  }
  const matches=(p,group,place,service)=>(group==='all' || p.category===group || group==='franchise'&&p.franchise)
    && (!place || p.location===place) && (!service || p.services.includes(service));
  const back=$('.return');
  if(back && params.has('from')){
    const from=slug(params.get('from'))||'all', view=mode(params.get('view'));
    const place=locationValue(params.get('location')), service=slug(params.get('scopeFilter'));
    const slide=slug(params.get('slide')), top=offset(params.get('at'));
    const q=new URLSearchParams({from,view});
    if(slide)q.set('slide',slide);
    if(top)q.set('at',top);
    if(place)q.set('location',place);
    if(service)q.set('scopeFilter',service);
    const backPath=archivePath(from,view,slide,top,place,service);
    for(const a of [back,$('.all-work')].filter(Boolean))a.href=backPath;
    function carry(a){
      const url=new URL(a.href);
      for(const [key,value] of q)url.searchParams.set(key,value);
      a.href=url.pathname+url.search+url.hash;
    }
    all('.further a[href], a[href^="start.html?project="]').forEach(carry);
    if(from!=='all' || place || service){
      const previous=$('[data-project-direction=previous]'),next=$('[data-project-direction=next]');
      previous.hidden=next.hidden=true;
      // The cached index contains only the public project fields needed for navigation.
      fetch('portfolio-index.json').then(response=>response.ok?response.json():[]).then(rows=>{
        const filtered=rows.filter(p=>matches(p,from,place,service));
        const i=filtered.findIndex(p=>p.slug===document.body.dataset.page);
        if(i<0)return;
        const update=(a,p)=>{
          a.href=p.slug+'.html';carry(a);a.querySelector('span').textContent=p.reference;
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
          else if(!filtered.some(p=>p.slug+'.html'===path))related.href=path;
        }
      }).catch(()=>{});
    }
  }
  const grid=$('.work-grid');
  if(!grid || !document.body.matches('[data-page=work]'))return;
  const screen=$('.reel'), plates=all('.plate'), picks=all('[data-pick]'), cards=all('.work-grid .card');
  const filters=all('[data-filter]'), views=all('[data-view]'), pad=n=>String(n).padStart(2,'0');
  const placeField=$('#archive-location'), serviceField=$('#archive-service');
  const supported=(field,value)=>field && Array.from(field.options).some(o=>o.value===value) ? value : '';
  let filter=filterFor(params.get('filter'),filters.map(b=>b.dataset.filter));
  let view=mode(params.get('view'));
  let place=supported(placeField,params.get('location')), service=supported(serviceField,params.get('service'));
  let active=plates.findIndex(el=>el.dataset.key===params.get('slide'));
  let subset=[];
  if(params.has('slide') && !params.has('view') && !place && !service && filter==='all')view='immersive';
  const key=()=>plates[active]?.dataset.key||'';
  const state=()=>({filter,view,slide:key(),location:place,service});
  const makeLink=(el,top=0)=>{
    const base=el.getAttribute('href').split('?')[0];
    const q=new URLSearchParams({from:filter,view,slide:base.replace('.html',''),at:offset(top)});
    if(place)q.set('location',place);
    if(service)q.set('scopeFilter',service);
    el.href=base+'?'+q;
  };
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
      makeLink(plates[active].querySelector('a'));
      if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft+=pick.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-pick.offsetWidth)/2;
      $('.readout').textContent=pad(pos+1)+' / '+pad(subset.length);
      $('.track').style.setProperty('--fraction',(pos+1)/subset.length);
      $('#reel-status').textContent=pick.getAttribute('aria-label')+', '+(pos+1)+' of '+subset.length;
    }
    if(change)remember({...state(),top:0},archivePath(filter,view,key(),0,place,service));
  }
  const advance=delta=>select(subset[(subset.indexOf(active)+delta+subset.length)%subset.length]);
  function render(change=false){
    if(placeField)placeField.value=place;
    if(serviceField)serviceField.value=service;
    filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
    views.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
    grid.classList.toggle('list',view==='list');
    subset=[];
    const totals={commercial:0,residential:0};
    cards.forEach((card,i)=>{
      const show=matches({category:card.dataset.group,franchise:card.hasAttribute('data-franchise'),
        location:card.dataset.location,services:(card.dataset.services||'').split(' ')},filter,place,service);
      card.hidden=picks[i].hidden=!show;
      if(show){
        subset.push(i);
        totals[card.dataset.group==='residential'?'residential':'commercial']++;
        makeLink(card.querySelector('a'));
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
    $('.archive-fields [data-reset-filters]').hidden=filter==='all' && !place && !service;
    $('.archive-toggle').textContent='Browse '+subset.length+' '+(subset.length===1?'project':'projects');
    all('[data-move]').forEach(button=>button.disabled=subset.length<2);
    if(subset.length)select(active,change);
    else if(change)remember({...state(),top:0},archivePath(filter,view,'',0,place,service));
  }
  render();
  const goSection=destination=>{
    destination.focus({preventScroll:true});
    destination.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  };
  function updateFilters(){
    const wasImmersive=!screen.hidden;
    if(view==='immersive')view='gallery';
    render(true);
    if(wasImmersive)window.scrollTo(0,0);
  }
  group(filters,b=>{filter=b.dataset.filter;updateFilters()});
  placeField?.addEventListener('change',()=>{place=placeField.value;updateFilters()});
  serviceField?.addEventListener('change',()=>{service=serviceField.value;updateFilters()});
  all('[data-reset-filters]').forEach(b=>b.onclick=()=>{
    filter='all';place='';service='';updateFilters();filters[0].focus({preventScroll:true});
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
  for(const a of all('.plate a,.work-grid .card a:not(.study-link)'))a.addEventListener('click',()=>{
    const y=Math.round(scrollY);if(a.closest('.plate'))view='immersive';
    else if(view==='immersive')view='gallery';
    if(a.closest('.card'))active=cards.indexOf(a.closest('.card'));
    makeLink(a,y);remember({...state(),top:y},archivePath(filter,view,key(),y,place,service));
  });
  const top=offset(params.get('at'));
  if(top>0&&top<1e5)requestAnimationFrame(()=>window.scrollTo(0,top));

}
