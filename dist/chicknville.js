// Chick’n Ville’s gallery combines dated photographs and silent site footage.
// The video clock drives its own scene, including buffering and pauses.
(() => {
  const clips = new Map();
  const posters = new Map();
  const inline = [];
  function pauseOthers(except) {
    for (const video of inline) if (video !== except) video.pause();
  }
  for (const figure of document.querySelectorAll('.cv figure')) {
    const view = figure.dataset.view;
    posters.set(view,figure.querySelector('img'));
    const video = figure.querySelector('video');
    if (!video) continue;
    const start = figure.querySelector('.cv-start');
    const link = figure.querySelector('.frame');
    clips.set(view,video);
    inline.push(video);
    function reset() {
      video.hidden = true;
      start.hidden = false;
      link.removeAttribute('inert');
      if (document.activeElement === video) start.focus({preventScroll:true});
    }
    reset();
    start.addEventListener('click',async () => {
      pauseOthers(video);
      video.hidden = false;
      link.setAttribute('inert','');
      start.hidden = true;
      video.currentTime = 0;
      video.focus({preventScroll:true});
      try { await video.play(); } catch { /* Native controls stay available. */ }
    });
    video.addEventListener('play',()=>pauseOthers(video));
    video.addEventListener('ended',reset);
  }
  const viewer=document.querySelector('dialog.viewer');
  if (viewer) {
    const label=document.createElement('span');
    label.className='cv-stage-label';
    label.hidden=true;
    viewer.append(label);
    const stageBySource=new Map([...document.querySelectorAll('.cv [data-stage]')].map(link=>[link.href,link.dataset.stage]));
    new MutationObserver(()=>{
      const url=viewer.querySelector('.full-frame img')?.src;
      if(url) pauseOthers();
      label.textContent=stageBySource.get(url)||'';
      label.hidden=!label.textContent;
    }).observe(viewer.querySelector('.full-frame'),{childList:true});
  }
  const dialog = document.querySelector('.cv-film');
  if (!dialog?.showModal) return;
  const find = s=>dialog.querySelector(s);
  const board=find('.film-board'), play=find('.play-scene');
  const controls=[...dialog.querySelectorAll('[data-scenes]')];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let scene=0, elapsed=0, previous=0, generation=0;
  let opener, animation, media, playing=false, ready=false;
  const endIndex=()=>controls.length-1;
  const duration=()=>media?Number(media.dataset.seconds)*1000:3750;

  function progress() {
    controls[scene].style.setProperty('--played',Math.min(1,elapsed/duration()));
  }
  function step(time) {
    if (!playing || !ready || !dialog.open) return;
    if (media) elapsed=media.currentTime*1000;
    else if (previous) elapsed+=time-previous;
    previous=time;
    if (media?media.ended:elapsed>=duration()) {
      elapsed=duration();
      progress();
      if (scene<endIndex()) show(scene+1);
      else run(false);
      return;
    }
    if (!reduce.matches) progress();
    animation=requestAnimationFrame(step);
  }
  function run(active) {
    playing=active;
    cancelAnimationFrame(animation);
    previous=0;
    play.toggleAttribute('data-paused',!active);
    play.setAttribute('aria-label', active?'Pause timeline':elapsed>=duration()?'Replay timeline':'Play timeline');
    if (!active) media?.pause();
    if (ready && active) {
      const current=media;
      if (current) current.play().catch(error=>{
        if (current===media && error.name!=='AbortError') run(false);
      });
      animation=requestAnimationFrame(step);
    }
  }
  function picture(key,i) {
    const source=posters.get(key);
    const shot=new Image();
    shot.alt=source.alt;
    shot.draggable=false;
    shot.decoding='async';
    shot.style.objectPosition=source.style.getPropertyValue('--point');
    shot.sizes=i?'(max-aspect-ratio:1/1) 48vw, 32vw':'(max-aspect-ratio:1/1) 95vw, 65vw';
    if(source.srcset)shot.srcset=source.srcset;
    shot.src=source.src;
    return shot;
  }
  async function show(index) {
    const token=++generation;
    ready=false;
    cancelAnimationFrame(animation);
    media?.pause();
    media=null;
    elapsed=0;
    scene=(index+controls.length)%controls.length;
    const button=controls[scene];
    controls.forEach((b,i)=>{
      if (i===scene) b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
      b.style.setProperty('--played',i<scene?1:0);
    });
    find('.now-playing small').textContent=button.dataset.phase+'  /  '+button.dataset.period;
    find('.now-playing p').textContent=button.dataset.title;
    find('.film-count').textContent=[scene+1,controls.length].map(n=>String(n).padStart(2,'0')).join(' / ');
    const panel=document.createElement('div');
    panel.className='film-panel';
    const views=button.dataset.scenes.split(' ');
    const key=views[0];
    board.setAttribute('aria-busy','true');
    if (clips.has(key)) {
      panel.dataset.shape=key==='survey'?'walk':key;
      media=clips.get(key).cloneNode(false);
      media.controls=false;
      media.muted=true;
      media.preload='auto';
      media.hidden=false;
      media.addEventListener('error',()=>{if(token===generation) run(false);},{once:true});
      for(const name of views) panel.append(name===key?media:picture(name,1));
    } else {
      if (views.length<3) panel.dataset.shape=views.length===1?'wide':'pair';
      panel.append(...views.map(picture));
      await Promise.allSettled([...panel.children].map(image=>image.decode()));
      if (token!==generation || !dialog.open) return;
      if (playing && !reduce.matches && board.childElementCount) panel.classList.add('incoming');
    }
    board.replaceChildren(panel);
    board.removeAttribute('aria-busy');
    ready=true;
    run(playing);
  }
  function seek(index) {
    run(false);
    show(index);
  }
  function toggle() {
    if (!playing && elapsed>=duration()) show(0);
    run(!playing);
  }
  for (const button of document.querySelectorAll('[data-start]')) {
    button.hidden=false;
    button.addEventListener('click',()=>{
      pauseOthers();
      opener=button;
      dialog.showModal();
      show(Number(button.dataset.start));
      run(true);
      play.focus({preventScroll:true});
    });
  }
  controls.forEach((button,i)=>button.addEventListener('click',()=>seek(i)));
  find('.end-build').addEventListener('click',()=>dialog.close());
  find('.prev-scene').addEventListener('click',()=>seek(scene-1));
  find('.next-scene').addEventListener('click',()=>seek(scene+1));
  play.addEventListener('click',toggle);
  dialog.addEventListener('keydown',event=>{
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    switch(event.key) {
      case 'ArrowLeft': seek(scene-1); break;
      case 'ArrowRight': seek(scene+1); break;
      case 'Home': seek(0); break;
      case 'End': seek(controls.length-1); break;
      case ' ': if(event.target.closest('button') && event.target!==play)return; toggle(); break;
      default:return;
    }
    event.preventDefault();
  });
  let pointer;
  board.addEventListener('pointerdown',event=>{
    if (!event.isPrimary) return;
    pointer=event;
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup',event=>{
    if (event.pointerId!==pointer?.pointerId) return;
    const dx=event.clientX-pointer.clientX,dy=event.clientY-pointer.clientY;
    if (Math.abs(dx)>40 && Math.abs(dx)>1.4*Math.abs(dy)) seek(scene+(dx<0?1:-1));
    pointer=null;
  });
  board.addEventListener('pointercancel',()=>{pointer=null});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {pauseOthers();if (playing) run(false);}
  });
  dialog.addEventListener('close',()=>{
    ++generation;
    run(false);
    media=null;
    board.replaceChildren();
    opener?.focus({preventScroll:true});
  });
})();

(() => {
  const area=document.querySelector('.cv-study');
  if(!area) return;
  const $=key=>area.querySelector(key);
  const toggle=$('.cv-trigger'),controls=$('.cv-switches'),plate=$('[data-view=staged]');
  const stage=$('.cv-stage'),canvas=$('canvas'),note=$('.cv-study-note'),label=$('.cv-medium');
  const original=note.textContent;
  const layers=[...controls.querySelectorAll('[data-layer]')];
  const tips=[
    'The doorway in the back partition led from the rear rooms towards the front windows. The cutaway leaves the glazing and ceiling out of view.',
    'The counter sits just outside the kitchen opening. The white rim catches the light, and the red duct follows the length of the room.',
    'The high table stands between two rows of low tables. Turn the model to follow the path from the storefront to the counter.'
  ];
  let draw,drag,busy=false,angle=.51,tilt=.54,step=2;
  function paint(){if(draw&&!stage.hidden)draw(angle,tilt,step)}
  function setLayer(n){
    step=n;
    for(const b of layers)b.setAttribute('aria-pressed',String(Number(b.dataset.layer)===step));
    note.textContent=tips[step];paint();
  }
  function show(active){
    plate.hidden=active;
    stage.hidden=controls.hidden=!active;
    toggle.querySelector('span').textContent=active?'Back to rendering':'Explore in 3D';
    toggle.setAttribute('aria-expanded',String(active));
    label.textContent=active?'Illustrative model · Drag to rotate':'Staged rendering';
    if(active) setLayer(step);else note.textContent=original;
    if (active && stage.getBoundingClientRect().top<innerHeight*.16) {
      const chapterBar=document.querySelector('.cv .chapters');
      const top=stage.getBoundingClientRect().top+scrollY-chapterBar.getBoundingClientRect().bottom-12;
      window.scrollTo({top,behavior:'instant'});
    }
  }
  function fallback(){
    show(false);toggle.hidden=true;
    label.textContent='Staged rendering · 3D is unavailable on this device.';
  }
  if(!window.WebGL2RenderingContext) return;
  toggle.hidden=false;
  toggle.setAttribute('aria-expanded','false');
  toggle.addEventListener('click',async()=>{
    if(draw)return show(stage.hidden);
    if(busy)return;
    busy=true;toggle.setAttribute('aria-busy','true');toggle.querySelector('span').textContent='Loading model…';
    try{
      const photo=new Image();photo.src=document.querySelector('.cv [data-view=mural] .frame').href;
      const [T,model]=await Promise.all([import('./assets/vendor/three-170.js'),import('./chicknville-model.js?v=1'),photo.decode()]);
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
      if(!gl)throw Error('WebGL unavailable');
      draw=model.roomModel(T,canvas,gl,photo);
      new ResizeObserver(paint).observe(stage);
      canvas.addEventListener('webglcontextlost',fallback);
      show(true);
    }catch(error){ console.warn('Model unavailable',error.message);fallback() }
    finally{busy=false;toggle.removeAttribute('aria-busy')}
  });
  layers.forEach(b=>b.addEventListener('click',()=>setLayer(Number(b.dataset.layer))));
  // Bound the orbit to the two open sides of the cutaway.
  function move(a,t){
    angle=Math.max(-.28,Math.min(1.76,a));
    tilt=Math.max(.22,Math.min(1.37,t));
    $('[data-turn="-1"]').disabled=angle<=-.28;
    $('[data-turn="1"]').disabled=angle>=1.76;
    paint();
  }
  function reset(){move(.51,.54)}
  $('[data-reset]').addEventListener('click',reset);
  for(const b of stage.querySelectorAll('[data-turn]'))b.addEventListener('click',()=>move(angle+Number(b.dataset.turn)*Math.PI/10,tilt));
  canvas.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const d={ArrowRight:[.16,0],ArrowLeft:[-.16,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]}[e.key];
    if(e.key==='Home')reset();else if(d)move(angle+d[0],tilt+d[1]);else return;
    e.preventDefault();
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:angle,t:tilt};
    canvas.setPointerCapture(drag.id);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    move(drag.a+(drag.x-e.clientX)*3/canvas.clientWidth,drag.t+(e.clientY-drag.y)*1.6/canvas.clientHeight);
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
})();

// Revisit the fixed window bays in three different photographs. Each still
// keeps its original gallery position and descriptive text.
(() => {
  const dock=document.querySelector('.cv-compare');
  const target=document.querySelector('.cv [data-view=windows] .frame');
  if(!dock||!target)return;
  const buttons=[...dock.querySelectorAll('button')];
  const label=target.getAttribute('aria-label');
  const mask=new Image();
  mask.className='cv-swap';
  mask.hidden=true;
  mask.alt='';

  let link=target;
  dock.hidden=false;
  for (const button of buttons)button.addEventListener('click',()=>{
    link=document.querySelector('.cv [data-view="'+button.dataset.compare+'"] .frame');
    const img=link.querySelector('img');
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
    mask.hidden=link===target;
    if(!mask.hidden){
      if(!mask.isConnected)target.querySelector('span').before(mask);
      mask.src=link.href;
      mask.style.objectPosition=img.style.getPropertyValue('--point');
    }
    target.setAttribute('aria-label',link===target?label:link.getAttribute('aria-label'));
    dock.querySelector('.sr').textContent=img.alt;
  });
  target.addEventListener('click',event=>{
    if(link===target||event.metaKey||event.altKey||event.ctrlKey||event.shiftKey)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    link.click();
    document.querySelector('.viewer').addEventListener('close',()=>target.focus({preventScroll:true}),{once:true});
  },true);
})();
