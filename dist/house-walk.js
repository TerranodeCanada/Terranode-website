// Let the document drive the timeline. The stop buttons, slider and play
// control all seek the same scroll position. Touch scrolling stays native.
const walk=document.querySelector('.nw');
if(walk) start(walk);

function start(root) {
  const q=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
  const m=root.dataset.walk==='m',rail=q('.nw-rail'),hero=q('.nw-cover'),ending=q('.nw-end');
  const chapters=all('[id^="walk-"]:not(#walk-top)'),links=all('.nw-rail a:not(.nw-home,.nw-album)');
  const build=q('.nw-build'),pin=q('.nw-pin'),space=q('.nw-space'),canvas=q('canvas'),still=q('.nw-still');
  const control=q('.nw-control'),phases=all('.nw-phase'),buttons=all('.nw-steps button');
  const slider=q('.nw-control input'),play=q('.nw-play'),turn=q('.nw-turn');
  const scrub=q('.nw-scrub'),pair=q('.nw-compare'),divider=q('.nw-clip input');
  const mobile=matchMedia('(max-width:760px)'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=x=>Math.max(0,Math.min(x,1)), lerp=(x,a,b)=>clamp((x-a)/(b-a));
  const title=q('h1'),node=document.createElement('em');
  node.textContent='Node';
  title.replaceChildren(title.textContent.slice(0,-4),node);
  function activate(list,i) {
    list.forEach((el,n)=>{if(el.ariaPressed!==String(n===i))el.setAttribute('aria-pressed',String(n===i))});
  }
  function switchTo(items,i) {
    items.forEach((item,n)=>{item.hidden=n!==i});
  }
  const spot=q('.nw-spot');
  spot.onclick=()=>{
    stop();
    document.querySelector('.viewer').addEventListener('close',()=>spot.focus({preventScroll:true}),{once:true});
    phases[phase].querySelector('a').click();
  };
  let progress=0,orbit=0,phase=-1,playing=0,previousTime=0,raf=0;
  let draw,attempted=false,dirty=true,rendered=-1,requested=-1,active=-1;
  let sticky=false,hold=false,manualSplit=false;
  const frames=new Map();
  function frame(i) {
    if(!frames.has(i)){
      const img=new Image();
      img.src=`assets/stories/study-${root.dataset.walk}-${i}.webp`;
      frames.set(i,img);
    }
    return frames.get(i);
  }
  // Do not hide a decoded view until the new one has painted. In particular,
  // a lost context or a disabled GPU must never leave an empty green stage.
  function baked() {
    const i=Math.round(progress*12);
    if(requested===i)return;
    requested=i;
    const image=frame(i);
    const apply=()=>{if(requested===i && !draw)still.src=image.src};
    if(image.complete && image.naturalWidth)apply();
    else image.addEventListener('load',apply,{once:true});
    if(i<12)frame(i+1);
    if(i>0)frame(i-1);
  }
  function fallback() {
    draw=null;requested=-1;baked();
    space.classList.remove('live');turn.hidden=true;spot.hidden=true;
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
  async function loadModel(){
    if(attempted)return;
    attempted=true;
    try {
      const {studio}=await import('./node-study.js?v=1');
      if(!canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'}))return;
      draw=studio(canvas,m);
      dirty=true;schedule();
    }catch {fallback()}
  }
  function paint(){
    if(!draw){baked();return}
    if(!dirty && rendered===progress)return;
    try {
      const [x,y]=draw(progress,orbit);
      spot.hidden=false;
      spot.style.left=x*100+'%';
      spot.style.top=(space.offsetTop+y*space.clientHeight)+'px';
      spot.classList.toggle('nw-left',x>.6);
      rendered=progress;dirty=false;
      space.classList.add('live');turn.hidden=false;
    }catch {fallback()}
  }
  function pose(a){
    orbit=Math.max(-1.32,Math.min(1.32,a));
    turn.children[1].textContent=orbit?'Reset view':'Drag to turn';
    dirty=true;schedule();
  }
  turn.children[0].onclick=()=>pose(orbit-.23);
  turn.children[1].onclick=()=>pose(0);
  turn.children[2].onclick=()=>pose(orbit+.23);
  let down;
  space.addEventListener('pointerdown',e=>{
    if(!draw||e.button!==0)return;
    stop();space.setPointerCapture(e.pointerId);down={x:e.clientX,a:orbit};
  });
  space.addEventListener('pointermove',e=>{
    if(down&&space.hasPointerCapture(e.pointerId))pose(down.a+(down.x-e.clientX)*3/space.clientWidth);
  });
  space.addEventListener('lostpointercapture',()=>{down=null});

  function updateStage(x){
    progress=clamp(x);
    const index=Math.round(progress*3);
    if(phase!==index) {
      phase=index;
      spot.setAttribute('aria-label','View site photograph · '+buttons[phase].textContent);
      switchTo(phases,phase);activate(buttons,phase);
    }
    control.style.setProperty('--at',progress);
    slider.value=Math.round(progress*1000);
    slider.setAttribute('aria-valuetext',buttons[index].textContent+' · '+Math.round(progress*100)+'%');
  }
  function stop(){
    if(!playing)return;
    cancelAnimationFrame(playing);
    playing=0;
    play.setAttribute('aria-pressed','false');
    play.setAttribute('aria-label','Play the build');
    play.lastElementChild.textContent='Play build';
  }
  const scrollRun=()=>build.offsetHeight-pin.offsetHeight;
  const pinStart=()=>scrollY+build.getBoundingClientRect().top-rail.getBoundingClientRect().bottom;
  const target=x=>pinStart()+(.055+.89*clamp(x))*scrollRun();
  function seek(x,smooth=false){
    if(sticky)scrollTo({top:target(x),behavior:smooth?'smooth':'instant'});
    if(!smooth||!sticky){updateStage(x);schedule()}
  }
  buttons.forEach((b,i)=>b.onclick=()=>{stop();seek(i/3,!reduce.matches)});
  slider.addEventListener('input',()=>{stop();seek(slider.value/1000)});
  function advance(t){
    const x=progress+Math.min(100,t-previousTime)/18000;
    previousTime=t;
    seek(x);
    if(x>=1)stop();
    else playing=requestAnimationFrame(advance);
  }
  play.onclick=()=>{
    if(playing){stop();return}
    if(progress>.996)seek(0);
    play.setAttribute('aria-pressed','true');
    play.setAttribute('aria-label','Pause the build');
    play.lastElementChild.textContent='Pause';
    previousTime=performance.now();
    playing=requestAnimationFrame(advance);
  };
  for(const event of ['wheel','touchstart','keydown','pointerdown'])window.addEventListener(event,e=>{
    if(!play.contains(e.target))stop();
  },{passive:true});
  document.addEventListener('visibilitychange',stop);
  const album=q('.nw-album');
  album.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();stop();
    const dialog=document.querySelector('.viewer');
    dialog.addEventListener('close',()=>album.focus({preventScroll:true}),{once:true});
    q('[data-large]').click();
  });

  // A photographic wipe, with an independent native range control for close
  // inspection. Give control back to scrolling after leaving the comparison.
  function compare(x,close=1){
    const split=Math.round(clamp(x)*100);
    pair.style.setProperty('--split',split+'%');
    pair.style.setProperty('--close',close);
    divider.value=100-split;
    divider.setAttribute('aria-valuetext',(100-split)+'% '+q('.nw-legend button:last-child').textContent);
  }
  const pairLinks=all('.nw-clip a');
  pairLinks.forEach(a=>a.tabIndex=-1);
  q('.nw-expand').onclick=()=>{
    document.querySelector('.viewer').addEventListener('close',()=>q('.nw-expand').focus({preventScroll:true}),{once:true});
    pairLinks[divider.value>=50?1:0].click();
  };
  divider.addEventListener('input',()=>{manualSplit=true;compare(1-divider.value/100)});
  all('[data-switch]').forEach((btn,i)=>btn.onclick=()=>{
    manualSplit=true;
    compare(1-i,1-i);
  });

  const layers=all('.nw-plate [data-layer]'),tips=all('.nw-plate p');
  const map=q('.nw-diagram'),rooms=all('.nw-room-pics figure');
  const points=m?[[22,49],[58,49],[71,56]]:[[18,49],[34,61],[87,50]];
  function sequence(section,list,paint){
    let chosen=-1,locked=false;
    const select=i=>{if(i===chosen)return;chosen=i;activate(list,i);paint(i)};
    list.forEach((b,i)=>b.onclick=()=>{locked=true;select(i)});
    select(0);
    return ()=>{
      const r=section.getBoundingClientRect();
      if(r.bottom<0||r.top>innerHeight){locked=false;return}
      if(!locked && !reduce.matches){
        const p=lerp(r.top,innerHeight*.79,innerHeight*.34-r.height*.46);
        select(Math.min(2,Math.floor(p*3)));
      }
    };
  }
  const detail=sequence(q('.nw-plate'),all('.nw-plate button'),i=>{
    layers.forEach((a,n)=>a.classList.toggle('on',i===n));
    switchTo(tips,i);
  });
  const route=q('.nw-route'),roomSet=q('.nw-roomset'),picks=all('.nw-map button'),notes=all('.nw-map p');
  let room=-1;
  function enterRoom(i) {
    if(room===i)return;
    room=i;
    map.style.setProperty('--x',points[i][0]+'%');
    map.style.setProperty('--y',points[i][1]+'%');
    activate(picks,i);switchTo(rooms,i);switchTo(notes,i);
  }
  enterRoom(0);
  picks.forEach((button,i)=>button.onclick=()=>{
    if(sticky){
      const travel=route.offsetHeight-roomSet.offsetHeight;
      const y=scrollY+route.getBoundingClientRect().top-rail.getBoundingClientRect().bottom;
      scrollTo({top:y+travel*(.06+.44*i),behavior:'instant'});
    }
    enterRoom(i);
  });
  function walkThrough(){
    if(!sticky)return;
    const rect=route.getBoundingClientRect();
    const t=clamp((rail.getBoundingClientRect().bottom-rect.top)/(rect.height-roomSet.offsetHeight));
    enterRoom(t<.26?0:t<.73?1:2);
  }
  function sync(){
    raf=0;
    const h=innerHeight,top=rail.getBoundingClientRect().bottom;
    const r=build.getBoundingClientRect();
    if(r.top<h*1.9 && r.bottom>0) {
      loadModel();
      if(sticky)updateStage(lerp((top-r.top)/scrollRun(),.055,.945));
      paint();
    }
    if(sticky&&r.bottom<top && progress!==1)updateStage(1);
    if(sticky&&r.top>h && progress!==0)updateStage(0);
    const a=root.getBoundingClientRect();
    rail.style.setProperty('--pct',clamp(-a.top/(a.height-h)));
    const n=Math.max(0,chapters.filter(el=>el.getBoundingClientRect().top<top+(h-top)*.32).length-1);
    if(n!==active){
      links.forEach((link,i)=>i===n?link.setAttribute('aria-current','step'):link.removeAttribute('aria-current'));
      active=n;
    }
    const c=scrub.getBoundingClientRect();
    if(c.top>h||c.bottom<0)manualSplit=false;
    if(hold && !manualSplit && c.top<h && c.bottom>0){
      const t=(top-c.top)/(c.height-pair.offsetHeight);
      const widen=lerp(t,.65,.96);
      compare(1-lerp(t,-.08,m?.94:.64),1-widen*widen*(3-2*widen));
    }
    if(!reduce.matches){
      const f=hero.getBoundingClientRect(),g=ending.getBoundingClientRect();
      if(f.bottom>0)hero.style.setProperty('--scale',1+.112*clamp(-f.top/f.height));
      if(g.top<h)ending.style.setProperty('--scale',1+.094*clamp(g.top/h));
    }
    detail();walkThrough();
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(sync)}
  function layout(){
    const available=innerHeight-rail.offsetHeight-document.querySelector('.mast').offsetHeight;
    sticky=!reduce.matches && available>=(mobile.matches?485:435);
    hold=!reduce.matches && available>380 && (!mobile.matches||available<innerWidth*2.05);
    build.classList.toggle('is-sticky',sticky);
    route.classList.toggle('nw-hold',sticky);
    scrub.classList.toggle('hold',hold);
    if(!hold&&!manualSplit)compare(.5);
    q('.nw-legend span').textContent=hold?'Scroll or drag to compare':'Drag to compare';
    dirty=true;schedule();
  }
  // Warm each set just before its first frame, including its hidden views.
  const warm=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.querySelectorAll('img[loading=lazy]').forEach(img=>img.loading='eager');
      warm.unobserve(entry.target);
    }
  },{rootMargin:'80% 0px'});
  for(const set of [build,scrub,q('.nw-roomset')])warm.observe(set);
  root.classList.add('nw-ready');
  updateStage(0);compare(.5);
  layout();
  new ResizeObserver(()=>{dirty=true;schedule()}).observe(space);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',layout);
  addEventListener('pageshow',layout);
  reduce.addEventListener('change',layout);
}
