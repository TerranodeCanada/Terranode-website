// Markham's gallery combines dated photographs and silent site footage.
// The video clock drives its own scene, including buffering and pauses.
(() => {
  const clips = new Map();
  const canopy = [...document.querySelectorAll('.canopy-lift figure')].map(f=>f.dataset.view);
  const posters = new Map();
  const inline = [];
  function pauseOthers(except) {
    for (const video of inline) if (video !== except) video.pause();
  }
  for (const figure of document.querySelectorAll('.markham figure')) {
    const view = figure.dataset.view;
    posters.set(view,figure.querySelector('img'));
    const video = figure.querySelector('video');
    if (!video) continue;
    const start = figure.querySelector('.play-clip');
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
  // The cover and the stone spread share a single gallery stop.
  const cover = document.querySelector('[data-cover-preview]');
  const original = document.querySelector('.illumination [data-view=room] a[data-large]');
  const viewer = document.querySelector('dialog.viewer');
  if (cover && original && viewer?.showModal) {
    cover.addEventListener('click',event=>{
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      original.click();
      viewer.addEventListener('close',()=>cover.focus({preventScroll:true}),{once:true});
    });
  }
  // Keep the shared location caption intact, including after arrow-key navigation.
  const frame = document.querySelector('.viewer .full-frame');
  if (frame) {
    const inProgress = new Set(Array.from(document.querySelectorAll('.markham [data-stage^="Work in progress"]'),a=>a.href));
    const status = document.createElement('span');
    status.className='work-status';
    status.setAttribute('role','status');
    status.textContent='Work in progress';
    status.hidden=true;
    frame.after(status);
    new MutationObserver(()=>{
      status.hidden=!inProgress.has(frame.querySelector('img')?.src);
      if (frame.childElementCount) pauseOthers();
    }).observe(frame,{childList:true});
  }
  const dialog = document.querySelector('.markham-film');
  if (!dialog?.showModal) return;
  const find = s=>dialog.querySelector(s);
  const board=find('.film-board'), play=find('.play-scene');
  const controls=[...dialog.querySelectorAll('[data-scenes]')];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clipStart=controls.findIndex(b=>b.dataset.scenes===canopy[0]);
  const clipEnd=clipStart+canopy.length-1;
  let scene=0, elapsed=0, previous=0, generation=0;
  let opener, animation, media, playing=false, ready=false, clipsOnly=false;
  const endIndex=()=>clipsOnly?clipEnd:controls.length-1;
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
    shot.srcset=source.srcset;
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
      const group=canopy.includes(key);
      panel.dataset.shape=group?'canopy':'care';
      media=clips.get(key).cloneNode(false);
      media.controls=false;
      media.muted=true;
      media.preload='auto';
      media.hidden=false;
      for(const name of group?canopy:views) panel.append(name===key?media:picture(name,1));
    } else {
      if (views[0]==='install') panel.dataset.shape='portrait';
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
    if (index<clipStart || index>clipEnd) clipsOnly=false;
    show(index);
  }
  function toggle() {
    if (!playing && elapsed>=duration()) show(clipsOnly?clipStart:0);
    run(!playing);
  }
  for (const button of document.querySelectorAll('[data-start]')) {
    button.hidden=false;
    button.addEventListener('click',()=>{
      pauseOthers();
      opener=button;
      clipsOnly=!!button.closest('.canopy-foot');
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
      case ' ': toggle(); break;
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
