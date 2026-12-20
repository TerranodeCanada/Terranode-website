const story=document.querySelector('.sb-story');
if(story) boot(story);

function choices(root,attribute,panelAttribute,change) {
  const controls=root.querySelector('[data-'+attribute+'-controls]');
  const buttons=Array.from(controls.querySelectorAll('button'));
  const panels=Array.from(root.querySelectorAll('['+panelAttribute+']'));
  function select(id,notify) {
    for(const panel of panels) {
      const key=panel.getAttribute(panelAttribute);
      panel.id='sb-panel-'+key;
      panel.hidden=key!==id;
    }
    for(const button of buttons) {
      const key=button.getAttribute('data-'+attribute);
      button.setAttribute('aria-pressed',String(key===id));
      button.setAttribute('aria-controls','sb-panel-'+key);
    }
    if(notify)change?.(id);
  }
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>select(button.getAttribute('data-'+attribute),true));
    button.addEventListener('keydown',event=>{
      const step={ArrowRight:1,ArrowLeft:-1}[event.key];
      if(!step)return;
      event.preventDefault();
      const next=buttons[(i+step+buttons.length)%buttons.length];
      next.focus();next.click();
    });
  });
  select(buttons[0].getAttribute('data-'+attribute),false);
  controls.hidden=false;
}

function boot(root) {
  buildIndex(root);
  compareWall(root.querySelector('.sb-compare'));
  roomTour(root.querySelector('.sb-finish'));
  studio(root);
}

function buildIndex(root) {
  const steps=Array.from(root.querySelectorAll('.sb-step'));
  const links=Array.from(root.querySelectorAll('.sb-index a'));
  const nav=root.querySelector('.sb-nav');
  let active=0, scheduled=false;
  function highlight() {
    scheduled=false;
    const edge=nav.getBoundingClientRect().bottom+innerHeight*.22;
    const index=Math.max(0,steps.findLastIndex(el=>el.getBoundingClientRect().top<=edge));
    if(index===active)return;
    links[active].removeAttribute('aria-current');
    links[index].setAttribute('aria-current','step');
    active=index;
  }
  function queue() {
    if(!scheduled)requestAnimationFrame(highlight);
    scheduled=true;
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue);
  highlight();
}

function compareWall(compare) {
  const slider=compare.querySelector('input');
  function show() {
    const val=slider.valueAsNumber;
    compare.style.setProperty('--split',val+'%');
    slider.setAttribute('aria-valuetext',val+'% in progress, '+(100-val)+'% finished');
  }
  slider.addEventListener('input',show);
  for(const button of compare.querySelectorAll('[data-split]')) {
    button.addEventListener('click',()=>{
      slider.value=slider.value===button.dataset.split?'50':button.dataset.split;
      show();
    });
  }
  show();
  compare.hidden=false;
  // Fetch and decode both layers ahead of the comparison entering the viewport.
  const images=Array.from(compare.querySelectorAll("img"));
  const controls=Array.from(compare.querySelectorAll("button,input"));
  controls.forEach(el=>el.disabled=true);
  const ready=async()=>{
    images.forEach(img=>img.loading="eager");
    try {
      await Promise.all(images.map(img=>img.decode()));
      controls.forEach(el=>el.disabled=false);
    } catch {
      // The full photographs below remain available if a comparison image fails.
      compare.hidden=true;
    }
  };
  if("IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      observer.disconnect();
      ready();
    },{rootMargin:"900px"});
    observer.observe(compare);
  } else ready();
}

function roomTour(section) {
  const pins=Array.from(section.querySelectorAll('[data-look]'));
  const photos=section.querySelector('.sb-visit');
  let position=0, start;
  function show(id) {
    position=Number(id);
    const label=pins[position].getAttribute('aria-label').replace(/^\d+\. /,'');
    section.querySelector('[data-stop-name]').textContent=label;
    section.querySelector('[data-stop-number]').textContent='0'+(position+1)+' / 0'+pins.length;
  }
  function move(step) {
    pins[(position+step+pins.length)%pins.length].click();
  }
  choices(section,'look','data-look-frame',show);
  show('0');
  for(const button of section.querySelectorAll('[data-walk]')) {
    button.addEventListener('click',()=>move(Number(button.dataset.walk)));
  }
  photos.addEventListener('touchstart',e=>{
    start=e.touches.length===1 && e.target.closest('.sb-frame')?e.touches[0]:null;
  },{passive:true});
  photos.addEventListener('touchend',e=>{
    if(!start)return;
    const end=e.changedTouches[0], x=end.clientX-start.clientX, y=end.clientY-start.clientY;
    start=null;
    if(Math.abs(x)>50 && Math.abs(x)>Math.abs(y)*1.6)move(x>0?-1:1);
  },{passive:true});
  section.querySelector('.sb-plan-guide').hidden=false;
  section.querySelector('.sb-walk').hidden=false;
}

function studio(root) {
  const stage=root.querySelector('.sb-model');
  const layer=stage.querySelector('[data-canvas]');
  const launch=stage.querySelector('[data-launch]');
  const orbitBar=stage.querySelector('.sb-orbit');
  const status=stage.querySelector('[role=status]');
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Interactive Spice Bar model. Drag horizontally or use the arrow keys to orbit. Use plus and minus to zoom. Home resets the view.');
  layer.append(canvas);
  // The shortcuts follow the counters even when the visitor turns the room.
  function marker(id,label) {
    const button=document.createElement('button');
    button.type='button';
    button.className='sb-marker';
    button.setAttribute('aria-label',label);
    button.title=label;
    button.addEventListener('click',()=>inspect(id,false));
    layer.append(button);
    return button;
  }
  const cart=marker('cart','Inspect the cart'), bar=marker('bar','Inspect the bar');
  function place(pin,point,overlap) {
    pin.hidden=overlap || Math.abs(point.x)>.86 || Math.abs(point.y)>.81;
    if(!pin.hidden) {
      pin.style.left=(point.x+1)*50+'%';
      pin.style.top=(1-point.y)*50+'%';
    }
  }
  function locate(a,b) {
    const overlap=Math.hypot(a.x-b.x,a.y-b.y)<.33;
    place(cart,a,overlap && a.z>b.z);
    place(bar,b,overlap && a.z<=b.z);
  }
  let model=null, loading=false, view='room', frame=0, drag=null, dx=0,dy=0;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function size() {
    if(!model || layer.hidden)return;
    const rect=layer.getBoundingClientRect();
    if(rect.width && rect.height)model.resize(rect.width,rect.height);
  }
  function cancelDrag() {
    if(frame)cancelAnimationFrame(frame);
    frame=0;dx=dy=0;drag=null;
  }
  const controls=stage.querySelector('.sb-explorer');
  const slider=controls.querySelector('[data-layers]');
  const assemble=controls.querySelector('[data-assemble]');
  const shortcuts=stage.querySelectorAll('[data-inspect]');
  let animation=0, requested=false;
  function partsAvailable() {
    return view==='bar' || view==='cart';
  }
  function updateControls() {
    if(view!=='room')cart.hidden=bar.hidden=true;
    controls.hidden=layer.hidden || !partsAvailable();
    for(const shortcut of shortcuts)shortcut.hidden=!controls.hidden;
  }
  function setParts(value,repaint=true) {
    slider.value=value;
    slider.style.setProperty('--part',value+'%');
    slider.setAttribute('aria-valuetext',value+'% apart');
    assemble.textContent=value>0?'Put together':'Take apart';
    if(repaint)model?.separate(value/100);
  }
  function stopParts() {
    cancelAnimationFrame(animation);
    animation=0;
  }
  function animateParts(goal) {
    stopParts();
    const from=slider.valueAsNumber, start=performance.now();
    if(motion.matches || from===goal)return setParts(goal);
    const duration=Math.max(240,Math.abs(goal-from)*6.8);
    function step(now) {
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      setParts(Math.round(from+(goal-from)*t*t*(3-2*t)));
      animation=t<1?requestAnimationFrame(step):0;
    }
    animation=requestAnimationFrame(step);
  }
  slider.addEventListener('input',()=>{stopParts();setParts(slider.valueAsNumber);});
  assemble.addEventListener('click',()=>animateParts(slider.valueAsNumber>0?0:100));
  function reset() {
    cancelDrag();stopParts();setParts(0,false);
    model?.select(view);
  }
  function still(message='') {
    cancelDrag();stopParts();requested=false;setParts(0,false);
    layer.hidden=true;orbitBar.hidden=true;launch.hidden=false;launch.disabled=false;
    status.textContent=message;
    updateControls();
  }
  function repaintMovement() {
    frame=0;
    if(dx || dy)model?.orbit(dx,dy);
    dx=dy=0;
  }
  const observer=new ResizeObserver(size);
  observer.observe(layer);

  // Keep the last visible view over the model while its camera settles.
  function holdView() {
    if(motion.matches)return;
    const poster=stage.querySelector('[data-render="'+view+'"] > img');
    let cover;
    if(layer.hidden) {
      if(!poster.complete || !poster.naturalWidth)return;
      cover=poster.cloneNode();
      cover.alt='';
    } else {
      cover=document.createElement('canvas');
      cover.width=canvas.width;
      cover.height=canvas.height;
      const ctx=cover.getContext('2d');
      if(!ctx)return;
      model.draw();
      ctx.drawImage(canvas,0,0);
    }
    cover.className='sb-receding';
    cover.setAttribute('aria-hidden','true');
    stage.querySelector('.sb-stage').append(cover);
    const fade=cover.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-out'});
    fade.onfinish=()=>cover.remove();
  }
  choices(stage,'view','data-render',id=>{
    if(view===id)return;
    holdView();cancelDrag();stopParts();setParts(0,false);
    requested=false;
    view=id;
    if(model && !layer.hidden)model.select(view,{ease:!motion.matches});
    updateControls();
  });
  function inspect(id,apart) {
    stage.querySelector('[data-view="'+id+'"]').click();
    if(layer.hidden) {
      requested=apart;
      launch.click();
    } else {
      if(apart)animateParts(100);
      canvas.focus({preventScroll:true});
    }
  }
  for(const shortcut of shortcuts) {
    shortcut.addEventListener('click',()=>inspect(shortcut.dataset.inspect,true));
  }
  for(const link of root.querySelectorAll('[data-study-link]')) {
    link.addEventListener('click',e=>{
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
      inspect(link.dataset.studyLink,link.hasAttribute('data-open-layers'));
    });
  }
  const gallery=document.querySelector('dialog.viewer');
  for(const link of stage.querySelectorAll('[data-photo-reference]')) {
    link.addEventListener('click',e=>{
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !gallery?.showModal)return;
      const source=document.getElementById(link.dataset.photoReference)?.querySelector('a[data-large]');
      if(!source)return;
      e.preventDefault();source.click();
      if(gallery.open)gallery.addEventListener('close',()=>link.focus({preventScroll:true}),{once:true});
    });
  }
  updateControls();
  stage.querySelector('.sb-tools').hidden=false;
  launch.addEventListener('click',async()=>{
    if(loading)return;
    loading=true;launch.disabled=true;status.textContent='Loading the 3D model…';
    try {
      if(!model) {
        const {createSpiceModel}=await import('./spice-model.js?v=2');
        model=await createSpiceModel(canvas,{locate});
      }
      holdView();layer.hidden=false;size();model.select(view,{ease:!motion.matches});
      orbitBar.hidden=false;launch.hidden=true;
      updateControls();
      if(requested && partsAvailable())animateParts(100);
      requested=false;
      status.textContent='Drag to turn the model or use the arrow keys.';
      canvas.focus({preventScroll:true});
    } catch {
      still('Live 3D is unavailable on this device. Choose a view above to explore the room.');
    } finally { loading=false;launch.disabled=false; }
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();model?.dispose();model=null;
    still('The 3D view was interrupted. Choose Rotate in 3D to reopen it.');
  });
  stage.querySelector('[data-still]').addEventListener('click',()=>{still();launch.focus({preventScroll:true});});
  stage.querySelector('[data-reset]').addEventListener('click',reset);
  for(const b of orbitBar.querySelectorAll('[data-turn]'))b.addEventListener('click',()=>model?.orbit(Number(b.dataset.turn)*.22,0,!motion.matches));
  for(const b of orbitBar.querySelectorAll('[data-zoom]'))b.addEventListener('click',()=>model?.magnify(Number(b.dataset.zoom),!motion.matches));
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType!=='touch'};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id)return;
    const factor=5/Math.max(1,canvas.clientWidth);
    dx+=(drag.x-e.clientX)*factor;
    if(drag.mouse)dy+=(e.clientY-drag.y)*factor;
    drag.x=e.clientX;drag.y=e.clientY;
    if(!frame)frame=requestAnimationFrame(repaintMovement);
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.altKey || e.metaKey)return;
    switch(e.key) {
      case 'ArrowRight':model?.orbit(.15);break;
      case 'ArrowLeft':model?.orbit(-.15);break;
      case 'ArrowUp':model?.orbit(0,.095);break;
      case 'ArrowDown':model?.orbit(0,-.095);break;
      case '+':case '=':model?.magnify(1.12);break;
      case '-':model?.magnify(1/1.12);break;
      case 'Home':reset();break;
      case 'Escape':still();launch.focus({preventScroll:true});break;
      default:return;
    }
    e.preventDefault();
  });
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    observer.disconnect();cancelDrag();stopParts();model?.dispose();
  });
}
