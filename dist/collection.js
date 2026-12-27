// Projects page enhancements. The archive owns filtering, view and return state.
const $ = (selector,root=document) => root.querySelector(selector);
const all = (selector,root=document) => Array.from(root.querySelectorAll(selector));
const motion = matchMedia('(prefers-reduced-motion:no-preference)');
const phone = matchMedia('(max-width:720px)');
const bare = e=>!(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button);
const here = new URLSearchParams(location.search);
const jump = (el,animate=true)=>el.scrollIntoView({behavior:animate && motion.matches?'smooth':'instant',block:'start'});

// Keep the room on screen until the selected photograph can paint.
async function prepare(img){
  img.loading='eager';
  if(img.dataset.waitSrc){
    if(img.dataset.waitSrcset) img.srcset=img.dataset.waitSrcset;
    img.src=img.dataset.waitSrc;
    delete img.dataset.waitSrc;
    delete img.dataset.waitSrcset;
  }
  try{await img.decode()}catch{}
  return img.naturalWidth>0;
}

// One native scroll track. A position of 8.4 is 40% through the ninth room.
// Weights give the pendant assembly and the crane a little more travel.
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=(a,b,v)=>{const x=clamp((v-a)/(b-a));return x*x*(3-2*x)};
const write=(el,k,v)=>el.style.setProperty('--'+k,Number(v.toFixed(4)));
function feature(stage){
  const root=stage.closest('#nodes'), slides=all('.pf-story',stage), N=slides.length;
  const tiles=all('.nd-track .nd-item',root), sectors=all('.nd-sectors button',root);
  const atlas=$('.nd-atlas',root), launch=$('.nd-map',root), panel=$('.nd-tiles',atlas);
  const live=$('#pf-announcement',stage), label=$('.nd-count span',root);
  const play=$('.nd-play',stage), open=$('.nd-open',stage), sketch=$('.nd-sketch',stage);
  const steps=all('[data-beat]',stage), splice=$('.nd-splice',stage);
  const next=$('[data-turn="1"]',stage), coming=$('.nd-coming strong',next);
  const frames=slides.map(el=>all('.nd-pictures>div',el));
  const pics=frames.map(row=>row.map(f=>$('img',f)));
  const panes=slides.map(s=>$('.nd-pictures',s));
  const sheets=slides.map(s=>$('.nd-registered',s));
  const weight=slides.map(s=>({hex:3.65,gable:3.2,return:2.82}[s.dataset.model]||2.48));
  const marks=[0];
  for(const w of weight)marks.push(marks.at(-1)+w);
  root.dataset.track=JSON.stringify(marks);
  const finish=N-.19;
  const stops=[0,.427,.69];
  const projected=i=>marks[Math.floor(i)]+weight[Math.floor(i)]*(i%1);
  const at=distance=>{
    const i=Math.min(N-1,marks.findLastIndex(v=>v<=Math.max(0,distance)));
    return Math.min(finish,i+clamp((distance-marks[i])/weight[i]));
  };
  let index=0, beat=-1, visible=[], position=0, target=0, manual=0, travel=0, height=0;
  let frame, last=0, playing=false, started, override, previousMove=0;
  let study=-1,engine,fixture,fixtureLoading=false,roll,opening=false,forced,still=false;
  const small=matchMedia('(max-width:800px),(max-aspect-ratio:4/5)');
  const sparse=navigator.connection?.saveData;
  const prepared=new WeakSet(), pending=new WeakSet(), fit=new WeakSet();
  const wrap=i=>(i%N+N)%N;
  const path=i=>$('h2 a',slides[i]).getAttribute('href');
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
  function load(i,k,urgent=false){
    const pic=pics[i]?.[k];
    if(!pic||prepared.has(pic))return;
    if(urgent)pic.fetchPriority='high';
    if(pending.has(pic))return;
    pending.add(pic);
    if(!urgent)pic.fetchPriority='low';
    prepare(pic).then(ok=>{
      if(ok)prepared.add(pic);
      else if(urgent)live.textContent='Photograph unavailable. The project is still available below.';
      schedule();
    });
  }
  function register(i){
    // Scale one shared image plane. The SVG cannot move relative to its photo.
    const sheet=sheets[i], box=sheet.parentElement;
    if(fit.has(sheet))return;
    const [fx,fy]=sheet.dataset.aim.split(' ').map(x=>+x/100);
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h)return;
    const img=pics[i][1], r=+img.getAttribute('width')/+img.getAttribute('height');
    const W=Math.max(w,h*r), H=Math.max(h,w/r);
    const x=Math.max(w-W,Math.min(0,w*(small.matches?.41:.51)-W*fx));
    const y=Math.max(h-H,Math.min(0,h*(small.matches?.55:.39)-H*fy));
    Object.assign(sheet.style,{width:W+'px',height:H+'px',left:x+'px',top:y+'px'});
    sheet.style.setProperty('--subject',fx*100+'% '+fy*100+'%');
    fit.add(sheet);
  }
  function activate(i,k){
    if(i===index&&k===beat)return;
    const old=slides[index], current=slides[i],focus=document.activeElement;
    if(i!==index||beat<0){
      if(old&&old!==current){old.inert=true;old.setAttribute('aria-hidden','true');old.classList.remove('is-current')}
      current.inert=false;current.removeAttribute('aria-hidden');current.classList.add('is-current');
      index=i;
      label.textContent=String(i+1).padStart(2,'0');
      for(const group of [tiles,cells])group.forEach((el,j)=>{
        el.setAttribute('aria-pressed',String(i===j));
        el.classList.toggle('nd-read',j<i);
      });
      const sector=sectors.findLast(b=>i>=+b.dataset.start);
      sectors.forEach(b=>b.setAttribute('aria-pressed',String(b===sector)));
      const n=slides[i+1];
      coming.textContent=n?.dataset.name||'All projects';
      $('.nd-coming small',next).textContent=n?'Next':'Explore';
      next.setAttribute('aria-label',n?'Next project, '+n.dataset.name:'Browse all projects');
      open.setAttribute('href',path(i));
      open.setAttribute('aria-label','View project · '+current.dataset.name);
      steps.forEach((btn,j)=>$('span',btn).textContent=frames[i][j].dataset.label);
      if(old?.contains(focus))$('h2 a',current).focus({preventScroll:true});
    }
    beat=k;
    stage.dataset.face=['front','site','detail'][k];
    const notes=all('.nd-caption p',current);
    frames[i].forEach((f,j)=>{
      f.classList.toggle('nd-show',j===k);
      f.setAttribute('aria-hidden',String(j!==k));
      notes[j].setAttribute('aria-hidden',String(j!==k));
      steps[j].setAttribute('aria-pressed',String(j===k));
    });
    if(!playing)live.textContent=current.getAttribute('aria-label')+'. '+frames[i][k].dataset.note;
  }
  function labelSketch(){
    const verb=opening?'Assemble':'Separate',subject=slides[study].dataset.subject;
    $('b',sketch).textContent=subject+' · '+verb;
    sketch.setAttribute('aria-label',verb+' the layers of the '+subject.toLowerCase());
  }
  function prepareLondon(){
    if(fixtureLoading||sparse||!motion.matches||!slides.some(el=>el.dataset.model==='hex'))return;
    fixtureLoading=true;
    import('./london-pendants.js?v=1').then(({pendants})=>{
      fixture=pendants(sketch);schedule();
    }).catch(()=>{}); // The projected, interactive assembly is also the non-WebGL version.
  }
  function studyAt(i,t,alpha){
    if(!alpha){
      if(study!==-1){
        if(sketch.contains(document.activeElement))steps[1].focus({preventScroll:true});
        sketch.hidden=true;study=-1;forced=null;roll=null;
      }
      return;
    }
    const model=slides[i].dataset.model;
    if(i!==study){
      study=i;forced=null;roll=null;opening=false;labelSketch();
      sketch.hidden=false;
      sketch.dataset.model=model;
    }
    sketch.inert=alpha<.3;
    write(sketch,'model',alpha);
    const phase=clamp((t-.166)/.425);
    const lift=still?0:model==='gable'?1-ease(.1,.79,phase):ease(.01,.32,phase)*(1-ease(.435,.86,phase));
    if(roll){
      const u=motion.matches?ease(0,920,performance.now()-roll.begin):1;
      forced=roll.from+(roll.to-roll.from)*u;
      if(u<1)schedule();else roll=null;
    }
    const amount=forced??lift;
    if(!roll&&(amount>.8)!==opening){opening=amount>.8;labelSketch()}
    const lit=model==='hex'&&motion.matches&&fixture?.draw(phase,amount);
    sketch.classList.toggle('nd-lit',!!lit);
    if(!lit)engine?.pose(model,phase,amount);
    sketch._amount=amount;
  }
  sketch.onclick=()=>{
    pause();
    opening=!opening;labelSketch();
    roll={from:sketch._amount||0,to:Number(opening),begin:performance.now()};
    schedule();
  };
  // Share the homepage's HD source, registered end outlines and seek queue.
  // This stays dormant until the visitor reaches Alai, including from the map.
  let lift, film, liftRequested=false;
  const rig=new AbortController();
  function syncLift(i,t){
    if(still||sparse||slides[i].dataset.model!=='gable'){
      if(film)film.hidden=true;
      return;
    }
    if(!liftRequested&&prepared.has(pics[i][1])){
      liftRequested=true;
      import('./home-chapters.js?v=2').then(({crane})=>{
        film=document.createElement('div');film.className='nd-lift';
        frames[i][1].append(film);
        lift=crane(film,rig.signal,pics[i][1]);schedule();
      }).catch(()=>{});
    }
    if(!lift)return;
    film.hidden=false;
    const v=clamp((t-.165)/.34);
    const time=t<.165?.014+.088*t/.165:.102+v*.19;
    lift(time,{width:film.clientWidth,height:film.clientHeight,anchorX:.5,anchorY:.34},ease);
    write(film,'flight',ease(.148,.22,t));
  }
  addEventListener('pagehide',e=>{if(!e.persisted)rig.abort()});
  const bridge=$('.nd-bridge',stage), pair=all('small',bridge);
  let pairing;
  function join(i,edge){
    if(edge&&pairing!==i){
      pairing=i;
      const {name,join,end}=slides[i].dataset;
      pair[0].textContent=name;pair[1].textContent=slides[i+1].dataset.name;
      const sector=slides[i].dataset.model==='return'&&join;
      if(sector){pair[0].textContent='Commercial';pair[1].textContent='Residential'}
      $('p span',bridge).textContent=join||'';
      $('p em',bridge).textContent=end||'';
    }
    const fade=ease(.06,.31,edge)*(1-ease(.69,.94,edge));
    write(stage,'join',fade);
    write(bridge,'across',edge);
    splice.style.opacity=String(Math.sin(edge*Math.PI)*.79);
    splice.style.transform='translateX('+(1-edge)*100+'vw)';
  }
  function dissolve(panel,k,forward){
    if(k<=0||k>=1){panel.style.maskImage='none';return}
    const x=-18+k*136;
    panel.style.maskImage=`linear-gradient(${forward?92:268}deg,#000 ${x-16}%,transparent ${x+16}%)`;
  }
  function compose(i,t,entry,exit){
    const slide=slides[i], pic=pics[i];
    const start=ease(.085,.23,t), close=ease(.50,.645,t);
    const construction=prepared.has(pic[1])?start:0;
    const detail=prepared.has(pic[2])?close:0;
    const light=construction*(1-detail);
    if(t>.04&&t<.64)register(i);
    const first=1-ease(.092,.165,t), third=ease(.571,.64,t);
    write(slide,'first',first);
    write(slide,'second',ease(.155,.224,t)*(1-ease(.51,.58,t)));
    write(slide,'third',third);
    write(slide,'room',ease(-.08,.29,t));
    write(slide,'build',construction?1:0);
    dissolve(frames[i][1],construction,false);
    write(slide,'part',detail?1:0);
    dissolve(frames[i][2],detail,true);
    write(slide,'light',light);
    write(slide,'back',ease(.5,.87,t));
    write(slide,'trace',ease(.16,.34,t));
    write(slide,'edge',1-entry+exit);
    write(slide,'drift',(1-entry)*2.8-exit*2.75);
    write(slide,'in',ease(.84,1,entry)*(1-ease(0,.16,exit)));
    write(slide,'shade',entry*(1-exit));
    // Move the edge of the next photograph across the last detail. Both
    // images remain full-size, even when the visitor reverses mid-transition.
    const cut=(1-entry)*110-5;
    panes[i].style.maskImage=entry>=1?'none':`linear-gradient(90deg,transparent ${cut-4}%,black ${cut+4}%)`;
  }
  function paint(p){
    const base=Math.floor(p), t=p-base, end=base+1<N;
    const u=clamp((t-.748)/.252);
    const trail=end?.32*ease(0,.42,u)+.36*ease(.18,.82,u)+.32*ease(.58,1,u):0, upcoming=base+1;
    load(base,0,true);
    if(t>.028||!sparse)load(base,1,t>.09);
    if(t>.28||(!sparse&&t>.05))load(base,2,t>.49);
    if(end&&(t>.56||!sparse))load(upcoming,0,t>.67);
    if(base>0&&t<.16&&!sparse)load(base-1,2);
    const edge=trail&&prepared.has(pics[upcoming][0])?trail:0;
    if(base!==0&&!prepared.has(pics[base][0])&&visible.length)return;
    const shown=edge?[base,upcoming]:[base];
    const i=edge>=.5?upcoming:base;
    const phase=i===base?t:0;
    const k=phase<.16?0:phase<.57?1:2;
    for(const n of visible)if(!shown.includes(n)){
      slides[n].classList.remove('nd-mix');panes[n].style.maskImage='none';
    }
    visible=shown;
    activate(i,k);
    for(const n of shown)slides[n].classList.toggle('nd-mix',n!==i);
    compose(base,t,1,edge);
    syncLift(base,t);
    if(edge)compose(upcoming,0,edge,0);
    join(base,edge);
    write(stage,'clock',i===base?Math.min(1,t/.89):0);
    if(slides[i].dataset.model==='hex'&&phase>.01)prepareLondon();
    studyAt(i,phase,ease(.156,.26,phase)*(1-ease(.478,.59,phase)));
  }
  const elapsedAt=p=>projected(p)*5100;
  function pause(){
    if(playing){
      playing=false;play.setAttribute('aria-pressed','false');
      $('span',play).textContent=motion.matches?'Play tour':'Next scene';
    }
    override=null;
  }
  const yAt=p=>Math.round(projected(p)*height);
  function move(p){
    if(!still)window.scrollTo({top:yAt(p),behavior:'instant'});
    target=p;manual=p;
  }
  function seek(i,k=0,initial=false){
    pause();forced=null;roll=null;
    const to=wrap(i)+stops[k], distance=Math.abs(to-position);
    if(initial||still||distance>1.05||distance<.008){
      const old=index;
      move(to);position=to;previousMove=to;paint(to);
      if(!initial&&!still&&old!==i&&distance>1.05){
        stage.animate([{opacity:.58},{opacity:1}],{duration:410,easing:'ease-out'});
      }
      schedule();
    }else{
      override={a:position,b:to,start:performance.now(),duration:Math.min(1260,560+distance*690)};
      schedule();
    }
  }
  function advance(delta){
    if(delta===1&&index===N-1){$('.pf-browse',stage).click();return}
    seek(index+delta);
  }
  function measure(){
    if(document.body.classList.contains('overlay'))return;
    const before=height, prior=travel, offset=scrollY-prior;
    height=stage.offsetHeight;
    still=!motion.matches;
    travel=still?0:yAt(finish);
    root.style.height=(height+travel)+'px';
    for(const sheet of sheets)fit.delete(sheet);
    if(before&&prior!==travel){
      if(offset>5)window.scrollTo({top:travel+offset,behavior:'instant'});
      else move(position);
    }
    schedule();
  }
  function update(now){
    frame=0;
    if(!height||document.body.classList.contains('overlay'))return;
    const dt=Math.min(80,now-last||16);last=now;
    if(playing){
      const p=at((now-started)/5100);
      if(p>=finish){move(finish);pause()}
      else{move(p);schedule()}
    }else if(override){
      const u=ease(0,override.duration,now-override.start);
      move(override.a+u*(override.b-override.a));
      if(u>=1)override=null;else schedule();
    }else target=still?manual:at(scrollY/height);
    if(Math.abs(target-previousMove)>.003){forced=null;roll=null;previousMove=target}
    const dx=target-position;
    // The native scrollbar is authoritative. Ease short trackpad steps only,
    // and honour jumps to a distant project without flashing intermediate rooms.
    if(still||playing||override||Math.abs(dx)>.59||Math.abs(dx)<.0003)position=target;
    else{position+=dx*(1-Math.exp(-dt/68));schedule()}
    root.classList.toggle('nd-past',scrollY>travel+height*.12);
    if(scrollY>travel+height*1.2&&beat!==-1)return;
    paint(position);
  }
  const cells=tiles.map(tile=>tile.cloneNode(true));panel.replaceChildren(...cells);
  tiles.forEach((tile,i)=>{
    for(const el of [tile,cells[i]])el.onclick=()=>{
      if(atlas.open)atlas.close();
      seek(i);
    };
  });
  launch.onclick=()=>{
    pause();
    for(const img of all('img[data-thumb]',panel))if(!img.hasAttribute('src'))img.src=img.dataset.thumb;
    atlas.showModal();cells[index].scrollIntoView({block:'nearest',behavior:'instant'});
  };
  $('[data-dismiss]',atlas).onclick=()=>atlas.close();
  atlas.addEventListener('click',e=>{if(e.target===atlas)atlas.close()});
  for(const btn of sectors)btn.onclick=()=>seek(+btn.dataset.start);
  for(const btn of steps)btn.onclick=()=>seek(index,+btn.dataset.beat);
  for(const btn of all('[data-turn]',stage))btn.onclick=()=>advance(+btn.dataset.turn);
  function step(){if(beat<2)seek(index,beat+1);else advance(1)}
  $('.nd-scroll',stage).onclick=step;
  function labelPlay(){pause();$('span',play).textContent=motion.matches?'Play tour':'Next scene'}
  labelPlay();
  play.onclick=()=>{
    if(still)return step();
    if(playing)return pause();
    override=null;playing=true;
    started=performance.now()-elapsedAt(position>=finish-.002?0:position);
    play.setAttribute('aria-pressed','true');$('span',play).textContent='Pause tour';schedule();
  };
  let finger;
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('a,button'))return;
    pause();finger=[e.clientX,e.clientY,e.pointerId];
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('lostpointercapture',()=>{finger=null});
  stage.addEventListener('pointerup',e=>{
    if(!finger||finger[2]!==e.pointerId)return;
    const dx=e.clientX-finger[0],dy=e.clientY-finger[1];finger=null;
    if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.5)advance(dx<0?1:-1);
  });
  root.addEventListener('keydown',e=>{
    if(!bare(e)||atlas.open)return;
    if(e.key==='Escape'){pause();if(beat)seek(index);return}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const i=wrap(({ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:N-1})[e.key]);
    seek(i);
    if(tiles.includes(e.target))tiles[i].focus({preventScroll:true});
  });
  for(const type of ['wheel','touchstart'])addEventListener(type,pause,{passive:true});
  addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','End','Home',' '].includes(e.key))pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  addEventListener('pagehide',pause);
  stage.addEventListener('click',e=>{
    const link=e.target.closest('a');if(!link||!bare(e))return;
    pause();
    if(link.matches('.pf-browse,.nd-bypass'))return;
    const node=slides[index].dataset.cover;
    if(motion.matches)root.classList.add('nd-connecting');
    try{
      history.replaceState({...history.state,node,beat,tour:position},'');
      sessionStorage.setItem('tn.node-return',JSON.stringify({slug:node,path:new URL(open.href).pathname}));
    }catch{}
  });
  let returning;
  try{
    const back=JSON.parse(sessionStorage.getItem('tn.node-return'));
    if(back&&document.referrer&&new URL(document.referrer).pathname===back.path&&!location.search&&!location.hash)returning=back.slug;
    sessionStorage.removeItem('tn.node-return');
  }catch{}
  const requested=here.get('node'), state=history.state;
  const first=requested&&!state?.node?slides.findIndex((s,i)=>path(i)===requested||s.dataset.cover===requested):
    slides.findIndex(s=>s.dataset.cover===(state?.node||returning));
  const album=location.hash==='#work'||state?.visit?.top>0||['filter','location','service','at','view','slide'].some(k=>here.has(k));
  root.classList.add('nd-ready');
  measure();
  if(first>=0&&!album){
    const t=Number.isFinite(state?.tour)?state.tour:first+(here.get('study')==='1'?stops[1]:0);
    target=position=manual=Math.max(0,Math.min(finish,t));move(position);
  }
  paint(position);
  if(motion.matches&&!album&&position<1)prepareLondon();
  import('./node-sketch.js?v=4').then(({drawing})=>{engine=drawing($('.nd-drawing',stage));schedule()}).catch(()=>{});
  new ResizeObserver(measure).observe(stage);
  motion.addEventListener('change',()=>{labelPlay();measure()});
  addEventListener('scroll',schedule,{passive:true});
  root.addEventListener('focusin',()=>{if(!still&&position<1)prepareLondon()});
  stage.addEventListener('pointerenter',()=>{if(!still&&position<1)prepareLondon()});
  // Keep the in-page study shortcut on this scroll track. The plain URL
  // still opens the right project if it is copied or opened in another tab.
  for(const link of all('.study-link[href^="projects?node="]')){
    link.addEventListener('click',event=>{
      if(!bare(event))return;
      const id=new URL(link.href).searchParams.get('node');
      const i=slides.findIndex((s,n)=>path(n)===id);
      if(i<0)return;
      event.preventDefault();
      seek(i,1,true);
      steps[1].focus({preventScroll:true});
    });
  }
  const shared=$('style[data-node-transition]');
  const rooms=new Set(slides.map(s=>$('h2 a',s).href));
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(!shared||!link||!bare(event)||event.defaultPrevented||link.target==='_blank')return;
    const url=new URL(link.href);
    if(url.origin!==location.origin||url.pathname===location.pathname)return;
    shared.media=rooms.has(url.href)?'all':'not all';
  });
  addEventListener('pageshow',()=>{
    root.classList.remove('nd-connecting');
    if(shared)shared.media='all';
    schedule();
  });
}
function collection(work){
  const grid=$('.work-grid',work), cards=all('.card',grid);
  const proof=$('.pf-proof'), photo=$('.pf-proof-photo'), caption=$('.pf-proof-label'), link=$('a',proof);
  const fields=$('#pf-more'), filters=$('[data-refine]'), bar=$('.archive-controls');
  const count=$('#result-count'), reel=$('.reel');
  let selected, pending;
  const indexActive=()=>grid.classList.contains('list') && !grid.hidden && !phone.matches;
  async function preview(card){
    if(!card || !indexActive() || pending===card)return;
    pending=card;
    const source=$('.pf-album',card)||$('.frame img',card);
    const next=source?.cloneNode();
    if(next){
      next.className='photo';
      next.sizes='max(44vw,80svh)';
      next.removeAttribute('data-shot');
      if(!await prepare(next) || card!==pending)return;
    }
    if(card!==pending || !indexActive())return;
    selected?.classList.remove('pf-active');
    selected=card;
    card.classList.add('pf-active');
    link.href=$('a',card).href;
    link.setAttribute('aria-label','View '+$('h3',card).textContent);
    const name=document.createElement('span'),medium=document.createElement('span');
    name.textContent=$('h3',card).textContent;
    medium.textContent=$('.card-note',card)?.firstChild.textContent||'';
    caption.replaceChildren(name,medium);
    if(next){
      photo.append(next);
      while(photo.childElementCount>2)photo.firstElementChild.remove();
    }else photo.replaceChildren();
  }
  cards.forEach(card=>{
    card.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')preview(card)});
    card.addEventListener('focusin',()=>preview(card));
  });
  link.addEventListener('click',e=>{
    if(selected && bare(e)){e.preventDefault();$('a',selected).click()}
  });

  function tools(){
    const which=$('[data-filter][aria-pressed=true]',work);
    const extra=all('select',fields).some(field=>field.value!=='');
    const restricted=extra || which.dataset.filter!=='all' || !!search.value;
    $('i',filters).hidden=!extra && !(phone.matches && restricted);
    $('.pf-actions').dataset.label=count.textContent;
    work.style.setProperty('--filter-height',fields.offsetHeight+'px');
    $('.pf-browse').setAttribute('aria-label','View all '+cards.length+' projects');
  }
  function expand(open){
    filters.setAttribute('aria-expanded',String(open));
    fields.hidden=!open;
    tools();
  }
  filters.addEventListener('click',()=>{
    const opening=fields.hidden;
    expand(opening);
    if(opening && bar.getBoundingClientRect().bottom>innerHeight*.82)jump(work);
  });
  bar.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !fields.hidden){expand(false);filters.focus({preventScroll:true})}
  });
  reel?.addEventListener('keydown',e=>{if(e.key==='Escape')$('.archive-toggle',reel).click()});
  const search=$('#nd-query');
  // Build each spread in reading order. Re-pair the remaining cards when results
  // change, never placing a home alongside the last commercial project.
  function arrange(visible){
    let flip=false;
    for(let i=0;i<visible.length;i++){
      const item=visible[i], next=visible[i+1];
      if(item.hasAttribute('data-feature'))continue;
      if(!next || next.hasAttribute('data-feature') || item.dataset.group!==next.dataset.group){
        item.dataset.side='solo';
      }else{
        item.dataset.side=flip?'inset-left':'left';
        next.dataset.side=flip?'right':'inset-right';
        i++;
        flip=!flip;
      }
    }
  }
  // Load the earlier photograph just before a scene arrives. The finished view
  // is always available on its own, including in print and reduced motion.
  if(!navigator.connection?.saveData && CSS.supports('animation-timeline: view()')){
    const preload=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting || !motion.matches)continue;
        const img=entry.target;
        preload.unobserve(img);
        prepare(img).then(ok=>{if(ok)img.classList.add('pf-ready')});
      }
    },{rootMargin:'85% 0px'});
    all('.pf-build',grid).forEach(img=>preload.observe(img));
  }
  function refresh(){
    const visible=cards.filter(card=>!card.hidden);
    const list=grid.classList.contains('list');
    if(!list)arrange(visible);
    for(const card of visible){
      const img=$('.frame img.photo:not(.pf-album)',card);
      const large=card.hasAttribute('data-feature') || card.dataset.side==='solo';
      const sizes=list?'100px':large?'(max-width: 720px) max(90vw, 100svh), 90vw':'(max-width:720px) 125vw, 57vw';
      if(img && img.sizes!==sizes)img.sizes=sizes;
    }
    if(!indexActive() || !visible.length){
      pending=null;proof.hidden=true;
      selected?.classList.remove('pf-active');
      selected=null;
    }else{
      proof.hidden=false;
      const first=visible.find(c=>c.contains(document.activeElement))||visible.find(c=>c.matches(':hover'))||
        visible.find(c=>c.getBoundingClientRect().bottom>bar.getBoundingClientRect().bottom)||visible[0];
      preview(first);
    }
    tools();
  }

  let initial=true;
  function sync(){
    refresh();
    const addressed=['filter','location','service','view','at','slide'].some(k=>here.has(k));
    if(initial && addressed && !history.state?.visit?.top && !grid.hidden && !location.hash){
      requestAnimationFrame(()=>jump(work,false));
    }
    initial=false;
  }
  let lastWidth=grid.clientWidth;
  new ResizeObserver(()=>{
    if(grid.clientWidth===lastWidth)return;
    lastWidth=grid.clientWidth;refresh();
  }).observe(grid);
  new ResizeObserver(tools).observe(fields);
  // portfolio.js refreshes the live result count after each change, including
  // restoring a filtered return visit. Keep that path as the only filter logic.
  new MutationObserver(sync).observe(count,{childList:true});
  if(grid.hasAttribute('data-catalog-ready'))sync();
  else refresh();

  function reposition(event){
    if(!event.target.closest('[data-filter],[data-view],[data-reset-filters],select'))return;
    if(event.type==='keydown' && !['ArrowLeft','ArrowRight'].includes(event.key))return;
    if(event.type==='click' && event.target.closest('select'))return;
    if(event.type==='keydown' && event.target.closest('select'))return;
    if(event.target.closest('[data-view],[data-reset-filters]') || (phone.matches && event.type==='click' && event.target.closest('[data-filter]'))){
      if(!fields.hidden)expand(false);
    }
    queueMicrotask(()=>{
      if(grid.hidden){
        if(!reel.hidden)window.scrollTo({left:0,top:0,behavior:'instant'});
        return;
      }
      jump(work,false);
      if(indexActive())preview(cards.find(c=>!c.hidden));
    });
  }
  for(const type of ['click','change','keydown'])work.addEventListener(type,reposition);
  for(const anchor of all('.pf-browse,.nd-bypass,.pf-end a'))anchor.addEventListener('click',e=>{
    if(!bare(e))return;
    e.preventDefault();
    if(!reel?.hidden && grid.hidden){$('.archive-toggle').click();return}
    if(anchor.classList.contains('pf-browse') && (search.value || cards.some(c=>c.hidden))){
      $('.archive-fields [data-reset-filters]').click();
    }
    expand(false);
    const target=anchor.hash==='#nodes'?$('#nodes'):work;
    (target||work).focus({preventScroll:true});jump(target||work,false);
  });
}
const stage=$('.pf-feature');
if(stage)feature(stage);
const work=$('#work');
if(work && $('.work-grid',work) && $('#result-count'))collection(work);
