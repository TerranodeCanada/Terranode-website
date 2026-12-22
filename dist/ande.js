// Table Three • Ande ka Funda, Mississauga
const story=document.querySelector('.ak-story');
const $=s=>story.querySelector(s);
const all=s=>[...story.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
const pad=n=>String(n).padStart(2,'0');
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
const modified=e=>e.shiftKey||e.metaKey||e.ctrlKey||e.altKey;
const chapterTop=()=>document.querySelector('.mast').offsetHeight+$('.ak-way').offsetHeight;

function near(node,margin,start) {
  if(!('IntersectionObserver' in window)){start();return}
  const io=new IntersectionObserver(items=>{
    if(items.some(item=>item.isIntersecting)){io.disconnect();start()}
  },{rootMargin:margin+'px 0px'});
  io.observe(node);
}
function frameOnce(draw) {
  let frame;
  return ()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})};
}

function opening(){
  const trace=$('[data-trace]'),hero=$('.ak-hero'),title=$('#project-title');
  const end=document.createElement('em');
  end.textContent='Funda';
  title.replaceChildren('Ande ka ',end);
  trace.hidden=false;
  if(!reduced.matches){
    hero.classList.add('is-entering');
    $('.ak-negative img').addEventListener('animationend',()=>hero.classList.remove('is-entering'),{once:true});
  }
  trace.addEventListener('click',()=>{
    hero.classList.remove('is-entering');
    const on=hero.classList.toggle('ak-tracing');
    pressed(trace,on);
    trace.querySelector('span').textContent=on?'See photograph':'Trace the room';
  });
}

// 24 fps. Chapter buttons land on the clearest view inside each shot.
// The edit points come earlier, when the new subject first enters the frame.
function installFilm(){
  const track=$('.ak-sequence'),pin=$('.ak-pin'),screen=$('[data-journey]'),poster=$('.ak-poster');
  const beats=all('[data-at]'),buttons=all('[data-cue]'),next=$('[data-next]'),play=$('[data-play]');
  const range=$('.ak-transport input'),clock=$('.ak-clock'),player=$('.ak-theatre'),movie=player.querySelector('video');
  const fps=24,last=+range.max,cuts=[0,2.69,6.55,13.48,18.85,21.92];
  const playIcon=play.querySelector('svg'),playPath=play.querySelector('path').getAttribute('d');
  const copy=[
    'A single booth stands in the middle of the original dining room.',
    'The tiny number on the grey rail, picked out in gold.',
    'In the illustrated section, the ceiling rises above three tables.',
    'The mural and the three illuminated pendants in the model.',
    'A photograph of the white number three beside the water jug.',
    'The whole booth wall in the finished dining room.'
  ];
  let current=0,goal=0,scene=-1,pinned=false,loaded=false,failed=false,playing=false;
  let preparePromise,progressLoop=0,scrollLoop=0,top=0,travel=0,assigned=-1;

  function seek(){
    // Coalesce requests. There is never a queue of old frames to display.
    if(playing||failed||!loaded||screen.seeking||assigned===current)return;
    assigned=current;
    screen.currentTime=(current+.12)/fps;
  }
  function decoded(){
    if(screen.readyState<2)return;
    loaded=true;
    screen.classList.add('ak-loaded');
    seek();
  }
  screen.addEventListener('loadeddata',decoded);
  screen.addEventListener('seeked',decoded);
  screen.addEventListener('error',()=>{
    failed=true;loaded=false;stop();
    screen.classList.remove('ak-loaded');
    poster.src=`assets/stories/akf-still-${Math.max(scene,0)}.webp`;
    play.hidden=true;
  });
  async function prepare(){
    if(preparePromise)return preparePromise;
    const source=screen.dataset.journey;
    // Load once into a local object URL, so a reverse scroll needs no network
    // round trip. The full-screen player can reuse the same media.
    preparePromise=(async()=>{
      let src=source;
      try{
        const response=await fetch(source);
        if(!response.ok)throw Error('Film unavailable');
        const blob=await response.blob();
        src=URL.createObjectURL(blob);
        addEventListener('pagehide',e=>{if(!e.persisted)URL.revokeObjectURL(src)});
      }catch{/* The native player can also read the file by range. */}
      screen.preload='auto';screen.muted=true;screen.src=src;screen.load();
    })();
    return preparePromise;
  }
  near(track,900,()=>{if(!reduced.matches&&!navigator.connection?.saveData)prepare()});
  function status(){
    const label=playing?'Pause':current===last?'Replay':'Play sequence';
    play.setAttribute('aria-label',label);
    play.querySelector('span').textContent=label;
    playIcon.firstElementChild.setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':playPath);
  }
  function captions(){
    next.querySelector('span').textContent=scene===beats.length-1?'Explore the 3D study':
      scene===0&&pinned?'Scroll to follow':'Next scene';
  }
  function display(frame,force=false){
    const f=clamp(Math.round(frame),0,last);
    if(!force&&f===current&&scene>=0)return;
    const endChanged=(f===last)!==(current===last);
    current=f;
    const seconds=f===last?25:Math.floor(f/fps);
    let index=0;
    while(index+1<cuts.length&&cuts[index+1]<=f/fps)index++;
    if(scene!==index||force){
      scene=index;
      beats.forEach((b,i)=>{b.hidden=i!==index;pressed(buttons[i],i===index)});
      poster.alt=copy[index];
      if(!loaded)poster.src=`assets/stories/akf-still-${index}.webp`;
      captions();
    }
    range.value=String(f);
    range.style.setProperty('--elapsed',(100*f/last)+'%');
    range.setAttribute('aria-valuetext',`${buttons[index].textContent}, ${seconds} of 25 seconds`);
    clock.textContent=`00:${pad(seconds)} / 00:25`;
    if(endChanged||force)status();
    seek();
  }
  function position(){
    if(!pinned)return;
    scrollTo({top:top+current/last*travel,behavior:'instant'});
  }
  function measure(){
    // Test actual type and viewport sizes. On short windows, zoomed text
    // or reduced motion, leave the chapter controls in normal page flow.
    const allowed=!reduced.matches&&innerHeight>565;
    track.classList.toggle('ak-pinned',allowed);
    pinned=allowed&&pin.scrollHeight<=pin.clientHeight+2&&
      $('.ak-script').offsetHeight<=pin.clientHeight-20&&$('.ak-screen').clientWidth>240;
    track.classList.toggle('ak-pinned',pinned);
    if(pinned){
      travel=track.offsetHeight-pin.offsetHeight;
      top=track.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(pin).top);
    }
    captions();
  }
  function follow(){
    scrollLoop=0;
    if(!pinned||playing)return;
    const delta=goal-current;
    // Catch up to small wheel steps without changing native scroll physics.
    display(Math.abs(delta)>100||Math.abs(delta)<3?goal:current+delta*.38);
    if(current!==goal)scrollLoop=requestAnimationFrame(follow);
  }
  function onScroll(){
    if(!pinned||playing)return;
    goal=Math.round(clamp((scrollY-top)/travel)*last);
    if(current!==goal&&!scrollLoop)scrollLoop=requestAnimationFrame(follow);
  }
  function stop(){
    if(!playing)return;
    playing=false;
    screen.pause();
    assigned=-1;
    cancelAnimationFrame(progressLoop);
    status();
  }
  function jump(frame){
    stop();
    if(!reduced.matches&&!failed)prepare();
    goal=clamp(Math.round(frame),0,last);
    display(goal);
    position();
  }
  function progress(){
    if(!playing)return;
    display(screen.currentTime*fps);
    position();
    progressLoop=requestAnimationFrame(progress);
  }
  async function playSequence(){
    if(playing){stop();return}
    if(current===last)jump(0);
    playing=true;status();
    position();
    try{
      await prepare();
      if(!playing)return;
      screen.currentTime=current/fps;
      await screen.play();
      if(playing)progress();
    }catch{stop()}
  }
  screen.addEventListener('ended',()=>{stop();jump(last)});
  play.addEventListener('click',playSequence);
  range.addEventListener('input',()=>jump(+range.value));
  buttons.forEach((button,i)=>button.addEventListener('click',()=>jump(i===buttons.length-1?last:beats[i].dataset.at*fps)));
  next.addEventListener('click',()=>{
    if(scene<buttons.length-1)buttons[scene+1].click();
    else{
      stop();
      const model=$('#booth-cutaway');
      model.focus({preventScroll:true});
      model.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
    }
  });
  function interrupt(e){
    if(!playing)return;
    const playToggle=play.contains(e.target)&&(e.type==='pointerdown'||e.type==='touchstart'||
      (e.type==='keydown'&&(e.key===' '||e.key==='Enter')));
    if(!playToggle)stop();
  }
  for(const type of ['wheel','touchstart','touchmove','pointerdown','keydown'])addEventListener(type,interrupt,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  if(player.showModal){
    all('[data-show-film]').forEach(a=>a.addEventListener('click',event=>{
      if(modified(event))return;
      event.preventDefault();stop();
      const start=a.classList.contains('ak-wide')&&current<last?current/fps:0;
      if(loaded&&screen.src!==movie.src)movie.src=screen.src;
      player.showModal();
      if(movie.readyState>=1)movie.currentTime=start;
      else movie.addEventListener('loadedmetadata',()=>{movie.currentTime=start},{once:true});
      movie.play().catch(()=>{ /* Native controls remain available. */ });
    }));
    $('[data-dismiss]').addEventListener('click',()=>player.close());
    player.addEventListener('close',()=>movie.pause());
  }
  display(0,true);
  const resize=frameOnce(()=>{measure();onScroll()});
  measure();onScroll();
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',resize);
  addEventListener('pageshow',resize);
  document.fonts?.ready.then(resize);
  reduced.addEventListener('change',()=>{stop();resize()});
  if('ResizeObserver' in window)new ResizeObserver(resize).observe($('.ak-survey'));
}

// The modelling study uses the same scene as the middle of the film.
// Render on demand and stop as soon as the camera and fixtures settle.
function installStudy(){
  const box=$('.ak-model'),canvas=box.querySelector('canvas'),poster=$('.ak-static'),dialog=$('.ak-studio');
  const views=all('[data-angle]'),expand=$('[data-tool=expand]'),lift=$('[data-lift]'),light=$('[data-light]');
  const tools=all('[data-tool]'),plus=$('[data-tool=in]'),minus=$('[data-tool=out]');
  const home={angle:.43,tilt:.39,lift:0,section:0,scale:1,light:1};
  const angles={room:{angle:.43,tilt:.39,section:0},front:{angle:0,tilt:.042,section:1},plan:{angle:0,tilt:1.556,section:1}};
  const state={...home},target={...home};
  let draw,animation=0,origin,drag,slot,prevTime=0,suspended=false;
  // Turn toward the visitor as the model comes into view. The first
  // interaction transfers the camera to them for the rest of the visit.
  const enter=frameOnce(()=>{
    if(!draw||interacted||dialog.open)return;
    const rect=box.getBoundingClientRect();
    const amount=reduced.matches?1:clamp((innerHeight-rect.top)/(rect.height*.86));
    const u=amount*amount*(3-2*amount);
    const next=home.angle-.68*(1-u);
    if(Math.abs(target.angle-next)<.001)return;
    target.angle=next;target.tilt=home.tilt+.17*(1-u);
    requestDraw();
  });
  let interacted=false;
  function takeCamera(){
    interacted=true;
    removeEventListener('scroll',enter);
    reduced.removeEventListener('change',enter);
  }
  for(const type of ['keydown','pointerdown','click'])box.addEventListener(type,takeCamera,{capture:true,once:true});
  const icon=expand.querySelector('path'),expandPath=icon.getAttribute('d');
  const staticImage=poster.getAttribute('src'),staticText=poster.alt;
  function changeView(view){
    box.dataset.view=view;
    views.forEach(b=>pressed(b,b.dataset.angle===view));
    if(!draw){
      const plan=view==='plan';
      poster.src=plan?'assets/stories/akf-plan.webp':staticImage;
      poster.alt=plan?'The booth wall and three tables in plan.':staticText;
    }
  }
  function annotate(){
    pressed(lift,target.lift===1);pressed(light,target.light===1);
    lift.lastChild.textContent=target.lift?' Lower ceiling':' Lift ceiling';
    lift.disabled=!!target.section;
    plus.disabled=target.scale>=1.65;minus.disabled=target.scale<=.75;
  }
  function render(time){
    animation=0;
    if(!draw||suspended)return;
    const progress=reduced.matches?1:1-Math.exp(-clamp(time-prevTime,12,64)/(drag?40:115));
    prevTime=time;
    let moving=false;
    for(const name in state){
      const delta=target[name]-state[name];
      if(Math.abs(delta)<.001||progress===1)state[name]=target[name];
      else{state[name]+=delta*progress;moving=true}
    }
    draw(state);
    if(moving)requestDraw();
  }
  function requestDraw(){
    if(draw&&!animation&&!suspended)animation=requestAnimationFrame(render);
  }
  function adjust(changes){
    Object.assign(target,changes);
    target.scale=clamp(target.scale,.75,1.65);
    annotate();requestDraw();
  }
  function select(view){
    changeView(view);
    adjust({...angles[view],scale:1,lift:0});
  }
  function rotate(angle,tilt){
    changeView('room');
    adjust({angle:clamp(angle,-1.39,1.39),tilt:clamp(tilt,.05,1.43),section:0});
  }
  views.forEach(b=>b.addEventListener('click',()=>select(b.dataset.angle)));
  light.addEventListener('click',()=>adjust({light:1-target.light}));
  lift.addEventListener('click',()=>adjust({lift:1-target.lift}));
  function toggleStudio(){
    if(dialog.open){dialog.close();return}
    slot=document.createElement('div');
    slot.style.height=box.offsetHeight+'px';
    box.before(slot);dialog.append(box);
    icon.setAttribute('d','M5 5l14 14M5 19 19 5');
    expand.title='Close study';
    expand.setAttribute('aria-label',expand.title);
    dialog.showModal();
    expand.focus({preventScroll:true});
    requestDraw();
  }
  dialog.addEventListener('close',()=>{
    slot.replaceWith(box);
    icon.setAttribute('d',expandPath);
    expand.title='Expand study';
    expand.setAttribute('aria-label',expand.title);
    expand.focus({preventScroll:true});
    requestDraw();
  });
  for(const button of tools)button.addEventListener('click',()=>{
    switch(button.dataset.tool){
      case 'in':adjust({scale:target.scale+.15});break;
      case 'out':adjust({scale:target.scale-.15});break;
      case 'reset':changeView('room');adjust(home);break;
      case 'expand':toggleStudio();break;
    }
  });
  canvas.addEventListener('pointerdown',e=>{
    if(drag!=null||e.button!==0||!e.isPrimary)return;
    origin={x:e.clientX,y:e.clientY,angle:target.angle,tilt:target.tilt};
    drag=e.pointerId;
    canvas.setPointerCapture(drag);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag!==e.pointerId)return;
    rotate(origin.angle-(e.clientX-origin.x)*3/canvas.clientWidth,origin.tilt+(e.clientY-origin.y)*2.3/canvas.clientHeight);
  });
  for(const type of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(type,e=>{
    if(drag===e.pointerId)drag=null;
  });
  canvas.addEventListener('keydown',e=>{
    if(modified(e))return;
    switch(e.key){
      case 'ArrowRight':rotate(target.angle+.14,target.tilt);break;
      case 'ArrowLeft':rotate(target.angle-.14,target.tilt);break;
      case 'ArrowUp':rotate(target.angle,target.tilt+.12);break;
      case 'ArrowDown':rotate(target.angle,target.tilt-.12);break;
      case '=':case '+':plus.click();break;
      case '-':minus.click();break;
      case 'Home':$('[data-tool=reset]').click();break;
      default:return;
    }
    e.preventDefault();
  });
  views[1].hidden=true;
  expand.hidden=!dialog.showModal;
  function still(){
    takeCamera();suspended=true;canvas.hidden=true;box.classList.remove('is-live');
    if(dialog.open)dialog.close();
    draw=null;views[1].hidden=true;
    select(box.dataset.view==='plan'?'plan':'room');
  }
  near(box,540,async()=>{
    try{
      if(!window.WebGL2RenderingContext){still();return}
      const {createBooth}=await import('./ande-wall.js?v=2');
      draw=await createBooth(canvas);
      canvas.hidden=false;
      draw(Object.assign(state,target));
      views[1].hidden=false;box.classList.add('is-live');
      canvas.addEventListener('webglcontextlost',still,{once:true});
      annotate();
      if(!interacted){
        addEventListener('scroll',enter,{passive:true});
        reduced.addEventListener('change',enter);
        enter();
      }
      if('ResizeObserver' in window)new ResizeObserver(requestDraw).observe(canvas);
      else addEventListener('resize',requestDraw);
    }catch{still()}
  });
}

function installViews(){
  const area=$('.ak-look'),rail=$('.ak-walk'),stage=$('.ak-turns'),links=all('.ak-turn');
  const text=all('.ak-aspects>div'),options=all('.ak-strip button'),last=links.length-1;
  let i=-1,down,rest=0,distance=0;
  function show(next){
    const index=(next+links.length)%links.length;
    if(index===i)return;
    i=index;
    links.forEach((a,j)=>{
      a.classList.toggle('is-front',j===i);
      a.inert=i!==j;
      text[j].hidden=i!==j;
      pressed(options[j],i===j);
    });
    $('[data-turn-number]').textContent=pad(i+1);
  }
  function project(at){
    // Keep a solid photograph behind each dissolve. A slight move forward
    // follows the camera from the counter into the yellow passage.
    const index=Math.round(at);
    show(index);
    const across=at-index;
    const under=index+Math.sign(across);
    const k=clamp((Math.abs(across)-.22)/.28);
    const faded=k*k*(3-2*k)*.5;
    links.forEach((a,j)=>{
      a.style.opacity=j===index?String(1-faded):j===under?'1':'0';
      if(Math.abs(at-j)<1.1)a.style.setProperty('--dolly',1+.046*clamp(at-j+.5));
    });
  }
  function follow(){
    if(!distance)return;
    const delta=rest-rail.getBoundingClientRect().top;
    if(delta< -innerHeight||delta>distance+innerHeight){
      if(i!==(delta<0?0:last))project(delta<0?0:last);
      return;
    }
    project(clamp(delta/distance)*last);
  }
  function measure(){
    const top=chapterTop(),space=innerHeight-top-area.offsetHeight;
    const pinned=!reduced.matches&&space>=14&&innerHeight>=640;
    rail.classList.toggle('follows',pinned);
    if(!pinned){
      distance=0;
      links.forEach(a=>{a.style.removeProperty('opacity');a.style.removeProperty('--dolly')});
      return;
    }
    rest=top+Math.round(space/2);
    rail.style.setProperty('--rest',rest+'px');
    distance=rail.offsetHeight-area.offsetHeight;
    follow();
  }
  function choose(n){
    const index=(n+links.length)%links.length;
    if(distance){
      const start=rail.getBoundingClientRect().top+scrollY-rest;
      scrollTo({top:start+distance*index/last,behavior:'instant'});
      project(index);
    }else show(index);
  }
  show(0);measure();
  const resize=frameOnce(measure);
  addEventListener('scroll',frameOnce(follow),{passive:true});
  addEventListener('resize',resize);
  reduced.addEventListener('change',resize);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(area);
  all('[data-delta]').forEach(b=>b.addEventListener('click',()=>choose(i+Number(b.dataset.delta))));
  options.forEach((b,j)=>b.addEventListener('click',()=>choose(j)));
  area.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    choose(i+(e.key==='ArrowLeft'?-1:1));
    if(e.target.closest('.ak-strip'))options[i].focus({preventScroll:true});
    if(e.target.closest('.ak-turns'))links[i].focus({preventScroll:true});
  });
  stage.addEventListener('touchstart',e=>{down=e.touches.length===1?e.touches[0]:null},{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!down)return;
    const dx=e.changedTouches[0].clientX-down.clientX,dy=e.changedTouches[0].clientY-down.clientY;
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.45){
      if(e.cancelable)e.preventDefault();
      choose(i-Math.sign(dx));
    }
    down=null;
  },{passive:false});
  all('[data-detail]').forEach(b=>b.addEventListener('click',()=>pressed(b,b.getAttribute('aria-pressed')!=='true')));
}

function installAlbum(){
  const filters=all('[data-select]'),figures=all('.ak-gallery figure'),more=$('[data-show-all]');
  const picks=new Set(['first-wall','room-0a4bb1e4b6ca','rail','new-aisle','booth-row','room','yellow-corner','tables']);
  const viewer=document.querySelector('dialog.viewer');
  const keyMap=new Map(figures.map(figure=>[figure.dataset.key,figure]));
  function select(filter){
    filters.forEach(b=>pressed(b,b.dataset.select===filter));
    let visible=0;
    for(const f of figures){
      f.hidden=filter==='Highlights'?!picks.has(f.dataset.key):filter!=='All'&&filter!==f.dataset.collection;
      if(!f.hidden)visible++;
    }
    $('[data-count]').textContent=`${visible} of ${figures.length} photographs`;
    more.hidden=visible===figures.length;
  }
  filters.forEach(b=>b.addEventListener('click',()=>select(b.dataset.select)));
  more.addEventListener('click',()=>{
    select('All');
    filters[1].focus({preventScroll:true});
    $('#gallery').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  });
  const readHash=()=>{
    if(location.hash.startsWith('#photo-')&&figures.some(f=>'#'+f.id===location.hash))select('All');
  };
  select('Highlights');readHash();
  addEventListener('hashchange',readHash);
  if(viewer?.showModal)all('[data-open]').forEach(link=>link.addEventListener('click',e=>{
    if(modified(e))return;
    const full=keyMap.get(link.dataset.open)?.querySelector('a[data-large]');
    if(!full)return;
    e.preventDefault();
    viewer.addEventListener('close',()=>link.focus({preventScroll:true}),{once:true});
    full.click();
  }));
}

function progress(){
  const nav=$('.ak-way'),links=all('.ak-way>div a'),sections=links.map(a=>$(a.hash)),hero=$('.ak-hero');
  const photos=all('.ak-survey-plates .ak-open,.ak-diptych .ak-open,.ak-final .ak-open');
  photos.forEach(a=>a.classList.add('ak-pan'));
  let active;
  const update=frameOnce(()=>{
    const limit=innerHeight,margin=chapterTop(),positions=sections.map(s=>s.getBoundingClientRect().top);
    const here=positions.reduce((i,y,j)=>y<=margin+limit*.24?j:i,0);
    const travel=Math.max(1,story.getBoundingClientRect().bottom-positions[0]-limit+margin);
    const first=hero.getBoundingClientRect();
    const boxes=photos.map(a=>a.getBoundingClientRect());
    if(here!==active){
      links.forEach((a,i)=>i===here?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
      active=here;
    }
    nav.style.setProperty('--progress',clamp((margin-positions[0])/travel));
    if(reduced.matches){
      hero.style.removeProperty('--ak-zoom');
      return;
    }
    if(first.bottom>0)hero.style.setProperty('--ak-zoom',1+.055*clamp(-first.top/first.height));
    boxes.forEach((b,j)=>{
      if(b.top>=limit||b.bottom<=0)return;
      photos[j].style.setProperty('--pan',((limit-b.top)/(limit+b.height)-.5)*4.7+'%');
    });
  });
  update();
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',update);
  reduced.addEventListener('change',update);
}
if(story){
  story.classList.add('ak-active');
  opening();
  installFilm();
  installStudy();
  installViews();
  installAlbum();
  progress();
}
