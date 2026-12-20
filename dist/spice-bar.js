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
  choices(root,'wall','data-wall-frame');
  const stage=root.querySelector('.sb-model');
  const layer=stage.querySelector('[data-canvas]');
  const launch=stage.querySelector('[data-launch]');
  const orbitBar=stage.querySelector('.sb-orbit');
  const status=stage.querySelector('[role=status]');
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Interactive Spice Bar model. Drag horizontally or use the arrow keys to orbit. Use plus and minus to zoom. Home resets the view.');
  layer.append(canvas);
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
  function still(message='') {
    cancelDrag();
    layer.hidden=true;orbitBar.hidden=true;launch.hidden=false;launch.disabled=false;
    status.textContent=message;
  }
  function repaintMovement() {
    frame=0;
    if(dx || dy)model?.orbit(dx,dy);
    dx=dy=0;
  }
  const observer=new ResizeObserver(size);
  observer.observe(layer);
  choices(stage,'view','data-render',id=>{
    const compare=['bar','frame'].includes(view) && ['bar','frame'].includes(id);
    if(view===id)return;
    if(layer.hidden && !motion.matches) {
      const previous=stage.querySelector('[data-render="'+view+'"] > img');
      if(previous.complete && previous.naturalWidth) {
        const cover=previous.cloneNode();
        cover.alt='';cover.className='sb-receding';cover.setAttribute('aria-hidden','true');
        stage.querySelector('.sb-stage').append(cover);
        const fade=cover.animate([{opacity:1},{opacity:0}],{duration:250,easing:'ease-out'});
        fade.onfinish=()=>cover.remove();
      }
    }
    view=id;
    if(model && !layer.hidden) {
      cancelDrag();
      model.select(view,{keepPose:compare,ease:!motion.matches});
      if(!motion.matches)canvas.animate([{opacity:.2},{opacity:1}],{duration:230,easing:'ease-out'});
    }
  });
  for(const link of root.querySelectorAll('[data-study-link]')) {
    link.addEventListener('click',e=>{
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
      stage.querySelector('[data-view="'+link.dataset.studyLink+'"]').click();
      if(layer.hidden)launch.click();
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
  stage.querySelector('.sb-tools').hidden=false;
  launch.addEventListener('click',async()=>{
    if(loading)return;
    loading=true;launch.disabled=true;status.textContent='Loading the 3D model…';
    try {
      if(!model) {
        const {createSpiceModel}=await import('./spice-model.js');
        model=await createSpiceModel(canvas);
      }
      layer.hidden=false;size();model.select(view,{ease:!motion.matches});
      orbitBar.hidden=false;launch.hidden=true;
      status.textContent='Drag to turn, or use the arrow keys.';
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
  stage.querySelector('[data-reset]').addEventListener('click',()=>model?.select(view));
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
      case 'Home':model?.select(view);break;
      case 'Escape':still();launch.focus({preventScroll:true});break;
      default:return;
    }
    e.preventDefault();
  });
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    observer.disconnect();cancelDrag();model?.dispose();
  },{once:true});
}
