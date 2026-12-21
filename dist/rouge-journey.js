(()=>{
  'use strict';
  const root=document.querySelector('.rn-stair');
  if(!root)return;
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  // Browsers may fetch several screens of lazy media even on a slow link.
  // Upgrade each small proof before it reaches the viewport.
  const sources=[...document.querySelectorAll('[data-rr-preview]')];
  const upgrade=frame=>frame.querySelector('[data-rr-preview]')?.remove();
  if('IntersectionObserver' in window){
    const preload=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){upgrade(e.target);preload.unobserve(e.target)}
    },{rootMargin:'240px 0px'});
    for(const source of sources)preload.observe(source.closest('figure,.rn-stage'))
  }else sources.forEach(s=>s.remove());
  addEventListener('beforeprint',()=>sources.forEach(s=>s.remove()),{once:true});
  // These are discrete camera positions. Decode the next image before fading
  // the previous one to avoid a flash on slower connections or rapid taps.
  for(const set of document.querySelectorAll('.rn-series')){
    const steps=[...set.querySelectorAll('[data-rn-step]')],frames=[...set.querySelectorAll('figure')];
    const scenes=set.querySelector('.rn-scenes');
    set.classList.add('rn-ready');set.querySelector('.rn-strip').hidden=false;
    scenes.setAttribute('aria-live','polite');
    let token=0,active=0;
    const select=async(i,wait=true)=>{
      const serial=++token;active=i;
      steps.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
      const img=frames[i].querySelector('img');
      if(wait){
        scenes.setAttribute('aria-busy','true');
        upgrade(frames[i]);img.loading='eager';
        await new Promise(requestAnimationFrame);
        try{await img.decode()}catch{}
      }
      if(serial!==token)return;
      frames.forEach((el,j)=>{
        el.inert=j!==i;
        el.setAttribute('aria-hidden',String(j!==i));
        el.classList.toggle('rn-now',j===i)
      });
      scenes.removeAttribute('aria-busy');
    };
    const move=(delta,focus)=>{
      const i=(active+delta+steps.length)%steps.length;
      if(focus)steps[i].focus({preventScroll:true});
      select(i)
    };
    steps.forEach((b,i)=>{
      b.onclick=()=>select(i);
      b.onkeydown=e=>{
        const dir={ArrowLeft:-1,ArrowRight:1}[e.key];
        if(dir){e.preventDefault();move(dir,true)}
      }
    });
    let x,y;
    scenes.addEventListener('touchstart',e=>{
      x=e.touches[0].clientX;y=e.touches[0].clientY
    },{passive:true});
    scenes.addEventListener('touchend',e=>{
      if(e.touches.length)return;
      const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
      if(Math.abs(dx)>Math.max(48,Math.abs(dy)*1.5))move(dx<0?1:-1,false)
    },{passive:true});
    const linked=()=>frames.findIndex(f=>'#'+f.id===location.hash);
    addEventListener('hashchange',()=>{const i=linked();if(i>=0)select(i)});
    const first=steps.findIndex(b=>b.dataset.rnStep==='dusk');
    select(linked()>=0?linked():Math.max(first,0),false)
  }
  const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const canvas=$('canvas'),poster=$('.rn-stage img'),start=$('[data-stair-start]'),note=$('.rn-description'),status=$('.rn-status');
  const views=all('[data-stair-view]'),slider=$('#rn-split');
  const copy=[
    note.textContent,
    'From above, the narrow ends gather around the stairwell. The wider ends carry the same turn along the outside wall.',
    'The pale risers sit below the timber treads. Iron balusters rise from each board to meet the curved handrail.'
  ];
  const home={angle:-.55,tilt:.39,split:0,zoom:1};
  const poses=[home,{...home,angle:0,tilt:Math.PI/2-.0001},{...home,angle:-.72,tilt:.31,split:1}];
  let paint,frame=0,drag,mode=0,state={...home},ready=false;
  const draw=()=>{if(paint)paint(state)};
  // The linework lives in the same coordinate system as the foyer image.
  // Reuse both on the desk without adding a second lightbox entry.
  const match=$('.rn-match'),reference=document.createElement('div');
  reference.className='rn-reference';reference.inert=true;
  function compare(show){
    if(show&&!reference.isConnected){
      // The desk is wider than the phone hero. Match the full projection.
      const site=document.querySelector('.rn-hero picture, .rn-hero img').cloneNode(true);
      const photo=site.querySelector('img')||site;
      const tracing=document.querySelector('.rn-trace').cloneNode(true);
      photo.removeAttribute('data-shot');photo.className='rn-foyer';
      site.querySelector('source[media]')?.remove();
      reference.append(site,tracing);
      $('.rn-stage').append(reference);
      reference.getBoundingClientRect()
    }
    match.setAttribute('aria-pressed',String(show));
    match.textContent=show?(paint?'Back to 3D':'Back to study'):'Site photo';
    reference.classList.toggle('rn-shown',show);
    reference.inert=!show;canvas.inert=show;
    status.textContent=show?'Foyer':paint?'Drag to turn':'Static views'
  }
  match.onclick=()=>compare(reference.inert);
  function label(i){
    compare(false);
    mode=i;
    views.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    note.textContent=copy[i];

  }
  function readout(value){
    slider.value=Math.round(value*100);$('.rn-slider output').textContent=slider.value+'%';
  }
  function select(i,ms=640){
    cancelAnimationFrame(frame);label(i);
    const target=poses[i];
    if(!paint){
      upgrade($('.rn-stage'));
      poster.src='assets/stories/rr-'+['stair','stair-plan','stair-layers'][i]+'.webp';
      poster.alt=copy[i];return
    }
    const from={...state};
    const delta=Math.atan2(Math.sin(target.angle-from.angle),Math.cos(target.angle-from.angle));
    const startTime=performance.now();
    function step(t){
      const x=less.matches||!ms?1:clamp((t-startTime)/ms,0,1);
      const f=x*x*(3-2*x);
      for(const k of ['zoom','tilt','split'])state[k]=from[k]+(target[k]-from[k])*f;
      state.angle=from.angle+delta*f;
      readout(state.split);draw();
      if(x<1)frame=requestAnimationFrame(step)
    }
    step(startTime)
  }
  function still(){
    cancelAnimationFrame(frame);paint=null;
    canvas.hidden=true;poster.hidden=false;
    $('.rn-controls').hidden=$('.rn-slider').hidden=true;
    select(mode)
  }
  async function activate(){
    if(ready)return;
    ready=true;start.disabled=true;status.textContent='Preparing the stair…';
    try{
      const [T,M]=await Promise.all([import('./assets/vendor/three-170.js'),import('./rouge-stair.js')]);
      paint=M.staircase(T,canvas);
      canvas.hidden=false;poster.hidden=true;
      $('.rn-controls').hidden=$('.rn-slider').hidden=false;
      canvas.addEventListener('webglcontextlost',still,{once:true});
      new ResizeObserver(draw).observe(canvas);
      state={...home,split:.78,angle:-.88,zoom:.96};select(0,1050);
    }catch{still()}
    $('.rn-poses').hidden=match.hidden=false;
    if(document.activeElement===start)(paint?canvas:views[0]).focus({preventScroll:true});
    start.hidden=true
  }
  views.forEach((v,i)=>v.onclick=()=>select(i));
  slider.oninput=()=>{
    cancelAnimationFrame(frame);
    compare(false);
    if(mode===1){state.angle=home.angle;state.tilt=home.tilt}
    state.split=+slider.value/100;
    const next=state.split?2:0;
    if(mode!==next)label(next);
    readout(state.split);draw()
  };
  function turn(x,y=0){
    cancelAnimationFrame(frame);
    state.angle+=x;state.tilt=clamp(state.tilt+y,.035,Math.PI/2-.0001);
    draw()
  }
  function action(index){
    cancelAnimationFrame(frame);
    compare(false);
    if(index<2)turn(index===0?-.23:.23);
    else if(index===4)select(0);
    else{state.zoom=clamp(state.zoom+(index===2?-.13:.13),.7,1.85);draw()}
  }
  all('[data-stair-op]').forEach((btn,i)=>btn.onclick=()=>action(i));
  canvas.onkeydown=e=>{
    const k={ArrowLeft:0,ArrowRight:1,'-':2,'=':3,'+':3,Home:4}[e.key];
    if(Number.isInteger(k))action(k);
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')turn(0,e.key==='ArrowUp'?.13:-.13);
    else return;
    e.preventDefault()
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    cancelAnimationFrame(frame);
    drag=e;canvas.setPointerCapture(e.pointerId)
  };
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    turn((drag.clientX-e.clientX)*4/canvas.clientWidth,(e.clientY-drag.clientY)*2/canvas.clientHeight);drag=e
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null};
  start.hidden=false;start.onclick=activate;
  const link=document.querySelector('.rn-enter');
  link.addEventListener('click',activate);
  // Keep the active chapter visible in the narrow, horizontally scrolling index.
  const nav=document.querySelector('.rr .chapters');
  let lastLink;
  new MutationObserver(()=>{
    const current=nav.querySelector('[aria-current]');
    if(!current||current===lastLink||nav.scrollWidth<=nav.clientWidth)return;
    lastLink=current;
    const left=current.offsetLeft-(nav.clientWidth-current.offsetWidth)/2;
    if(Math.abs(nav.scrollLeft-left)>1)nav.scrollTo({left,behavior:'instant'})
  }).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
  // Defer WebGL on slow links and for readers who elect to avoid motion.
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        if(entry.target.matches('.rn-desk'))activate();
        else entry.target.classList.add('rn-seen');
        observer.unobserve(entry.target)
      }
    },{threshold:.22});
    if(!less.matches&&!navigator.connection?.saveData)observer.observe($('.rn-desk'));
    observer.observe($('.rn-plan'));
  }else $('.rn-plan').classList.add('rn-seen')
})();
