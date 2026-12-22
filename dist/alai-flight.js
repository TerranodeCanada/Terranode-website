// Crane chapter. The page supplies the clock. Never capture wheel or touch input.
const unit=n=>Math.max(0,Math.min(1,n));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=n=>(n=unit(n),n*n*(3-2*n));
const ramp=(t,a,b)=>ease((t-a)/(b-a));
const fade=(node,k)=>{node.style.opacity=unit(k)};
const start=[0,.265,.46,.676],marks=[0,.333,.607,1];
const last=marks.length-1;

export function installFlight(root,reduced){
  const get=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
  const pin=get('.af-pin'),art=get('.af-art'),plate=get('.af-plate'),video=get('[data-flight]'),
    lock=get('.af-lock'),sky=get('.af-lines'),canvas=get('.af-gl'),print=get('.af-print'),still=get('.af-print img'),
    garden=get('.af-garden'),gardenPhoto=get('.af-garden img'),note=get('.af-credit span'),
    titles=all('.af-titles>div'),cues=all('[data-cue]'),bars=all('[data-cue] i'),
    play=get('[data-fly]'),next=get('[data-forward]'),playLabel=get('[data-fly] span'),
    playIcon=get('[data-fly] path'),nextLabel=get('[data-forward] span');
  const compact=matchMedia('(max-height:545px), (max-width:365px) and (max-height:600px)');
  let scrollMode=false,travel=0,top=0,w=0,h=0,ready=false,draw,active=-1,
      t=0,goal=0,loop=0,then=0,playing=false,action,loading=false,inView=false;
  // The first 108 frames look up from the lawn. The final 48 are from across the street.
  // Seeking only the newest target keeps reverse scrubbing responsive on phones.
  let wanted=0,frameReady=false,lastTime=-1,failed=false;
  function seek(){
    if(failed||!ready||!video.readyState||video.seeking||wanted===lastTime)return;
    lastTime=wanted;
    video.currentTime=wanted/24;
  }
  function updateFrame(){
    if(video.readyState<2)return;
    frameReady=true;fade(video,1);seek();
  }
  video.addEventListener('loadeddata',updateFrame);
  video.addEventListener('seeked',updateFrame);
  video.addEventListener('error',()=>{failed=true;fade(video,0);frameReady=false;render()});
  function fallback(){
    draw=undefined;
    render();
  }
  async function prepare(){
    if(loading)return;
    loading=true;
    const photos=all('.af-art img');
    for(const img of photos)img.loading='eager';
    // These short closed GOPs are served in a local blob so seeks don't issue
    // a succession of range requests as the reader moves in both directions.
    const src=video.dataset.flight;
    fetch(src).then(response=>{
      if(!response.ok)throw new Error('Video unavailable');
      return response.blob();
    }).then(blob=>{
      const url=URL.createObjectURL(blob);
      video.src=url;video.load();
      addEventListener('pagehide',e=>{if(!e.persisted) URL.revokeObjectURL(url)},{once:true});
    }).catch(()=>{video.src=src;video.load()});
    ready=true;
    try{
      const {makeLift}=await import('./alai-lift.js?v=2');
      draw=makeLift(canvas,true);
      canvas.addEventListener('webglcontextlost',fallback,{once:true});
      // Warm the materials while the on-site shot still covers the canvas.
      draw(.701,w,h,1,w/2,h*.45);
      render();
    }catch{fallback()}
  }
  const atDoor=()=>active===last&&t>=.85;
  let doorVisible=false,atEnd=false;
  function setControls(){
    doorVisible=atDoor();atEnd=t>=.998;
    playLabel.textContent=playing?'Pause':atEnd?'Replay':'Play sequence';
    playIcon.setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':'M7 4v16l13-8Z');
    nextLabel.textContent=doorVisible?'Atrium':!scrollMode?'Next view':active===0?'Scroll to lift':'Continue';
  }
  function chapter(){
    const n=start.findLastIndex(v=>t>=v);
    if(n!==active){
      active=n;
      cues.forEach((b,i)=>{
        b.setAttribute('aria-pressed',i===n);
        titles[i].setAttribute('aria-hidden',i!==n);
      });
      setControls();
    }

    bars.forEach((bar,i)=>bar.style.setProperty('--fill',unit((t-start[i])/((start[i+1]??1)-start[i]))));
    if(doorVisible!==atDoor()||atEnd!==(t>=.998))setControls();
    const label=t<.302?(failed?'On site':'Site footage')+' · 2 Oct 2026':
      t<.354?'Gable outline':t<.805?'3D reconstruction':'Garden · Nov 2026';
    if(note.textContent!==label)note.textContent=label;
  }
  function render(){
    if(!w||!h)return;
    chapter();
    wanted=Math.round(155*unit(t/.29));seek();
    const u=wanted/155,second=wanted>=108;
    const zoom=ramp(t,.205,.314),base=Math.max(w/540,h/960);
    const size=mix(base,Math.max(base,Math.min(w/306,h/237)),zoom);
    // Work in the 540 x 960 camera frame. The middle of the front timber
    // is at (246,272). Use the same fit for film, tracing and orthographic lens.
    const centre=second?282:mix(372,283,ramp(u,.042,.687));
    const x=Math.min(0,Math.max(w-size*540,w*.50-size*mix(270,254,zoom)));
    const y=Math.min(0,Math.max(h-size*960,h*mix(.45,.434,zoom)-size*centre));
    const pose='translate3d('+x+'px,'+y+'px,0) scale('+size+')';
    for(const layer of [plate,sky])layer.style.transform=pose;
    fade(lock,(!frameReady||failed)?ramp(t,.17,.207):ramp(t,.277,.29));
    const wood=ramp(t,.309,.365),remove=ramp(t,.325,.392);
    fade(plate,1-remove);
    plate.style.filter='brightness('+(1-.46*ramp(t,.26,.336))+')';
    fade(sky,ramp(t,.268,.307)*(1-ramp(t,.345,.396)));
    sky.style.strokeDasharray='1';sky.style.strokeDashoffset=1-ramp(t,.268,.328);
    const photo=ramp(t,.775,.838);
    const show=photo<1?wood:0;
    fade(canvas,draw?show:0);
    if(draw&&t>=.307&&t<.838){
      draw(t,w,h,size,x+246*size,y+272*size);
    }
    if(!draw&&show){
      const shot=t<.614?'flying':t<.702?'placed':'clad';
      const url='assets/stories/alai-model-'+shot+'.webp';
      if(still.getAttribute('src')!==url)still.src=url;
    }
    fade(print,draw?0:show);
    fade(garden,photo);
    // Keep the garden photograph registered to the lens through the dissolve.
    // Settle from the roofline toward the door, then let the page carry on.
    const settle=ramp(t,.834,.979);
    garden.style.transform='scale('+(1+.13*(1-ramp(t,.76,.892)))+')';
    gardenPhoto.style.objectPosition='50% '+(14+10*settle)+'%';
  }
  function cancel(){
    if(!action)return;
    playing=false;action=null;setControls();
  }
  function frame(now){
    loop=0;
    const elapsed=Math.min(70,now-(then||now-17));then=now;
    if(action){
      const f=unit((now-action.now)/action.ms);
      t=goal=mix(action.from,action.to,playing?f:ease(f));
      if(scrollMode)window.scrollTo({top:action.origin+travel*t,behavior:'instant'});
      if(f>=1)cancel();
    }else if(scrollMode){
      goal=unit((top-root.getBoundingClientRect().top)/travel);
      t+= (goal-t)*(1-Math.exp(-elapsed/65));
      if(Math.abs(t-goal)<.00028||Math.abs(t-goal)>.42)t=goal;
    }
    render();
    if(action||t!==goal)schedule();
    else then=0;
  }
  function schedule(){if(!loop)loop=requestAnimationFrame(frame)}
  function measure(){
    cancel();
    scrollMode=!reduced.matches&&!compact.matches;
    root.classList.toggle('af-in-scroll',scrollMode);
    top=parseFloat(getComputedStyle(pin).top)||0;
    travel=Math.max(1,root.offsetHeight-pin.offsetHeight);
    w=art.clientWidth;h=art.clientHeight;
    if(scrollMode)t=goal=unit((top-root.getBoundingClientRect().top)/travel);
    else goal=t;
    setControls();render();
  }
  function run(to,auto=false){
    prepare();cancel();
    const origin=scrollY+root.getBoundingClientRect().top-top;
    if(auto&&t>=.998)t=goal=0;
    if(reduced.matches&&!auto){t=goal=to;render();return}
    playing=auto;
    const ms=auto?Math.max(850,(to-t)*21900):Math.min(1350,460+1520*Math.abs(to-t));
    action={from:t,to,now:performance.now(),ms,origin};
    setControls();schedule();
  }
  cues.forEach((b,i)=>b.onclick=()=>run(marks[i]));
  next.onclick=()=>{
    if(active<last)run(marks[active+1]);
    else if(!atDoor())run(1);
    else{
      cancel();
      const target=document.getElementById('atrium');
      target.focus({preventScroll:true});
      target.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
    }
  };
  play.onclick=()=>playing?cancel():run(1,true);
  // Stop guided playback on any user input. Native page scroll always wins.
  for(const event of ['wheel','touchstart','pointerdown','keydown']){
    addEventListener(event,e=>{
      if(!action||e.target.closest?.('[data-fly]')&&event!=='wheel'&&
        (event!=='keydown'||['Enter',' '].includes(e.key)))return;
      cancel();
    },{passive:true,capture:true});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
  for(const layer of [plate,sky]){
    layer.style.width='540px';layer.style.height='960px';
  }
  root.classList.add('af-active');
  measure();
  reduced.addEventListener('change',measure);compact.addEventListener('change',measure);
  // ResizeObserver also covers changes to the phone browser chrome and web fonts.
  const observer=new ResizeObserver(measure);observer.observe(art);observer.observe(pin);
  addEventListener('pageshow',measure);
  addEventListener('scroll',()=>{if(inView&&scrollMode&&!action)schedule()},{passive:true});
  if(window.IntersectionObserver){
    new IntersectionObserver(([e],io)=>{
      if(e.isIntersecting){io.disconnect();prepare()}
    },{rootMargin:'880px 0px'}).observe(root);
    new IntersectionObserver(([e])=>{
      inView=e.isIntersecting;
      if(inView&&scrollMode)schedule();
      if(!inView)cancel();
    },{rootMargin:'130px 0px'}).observe(root);
  }else{inView=true;prepare()}
}
