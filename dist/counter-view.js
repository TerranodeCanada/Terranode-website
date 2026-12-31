import { icon } from './icons.js';
/* Controls and layout stay on the page. Model construction, shader setup
   and drawing use a worker where transferable WebGL is available. */
const source=new URL('./counter.js?v=14',import.meta.url);
async function connect(image,onLoss,key,signal,cinematic){
  const canvas=document.createElement('canvas');
  if(canvas.transferControlToOffscreen && window.Worker && window.createImageBitmap){
    let worker;
    try{
      worker=new Worker(source,{type:'module'});
      const ready=await new Promise((resolve,reject)=>{
        signal.addEventListener('abort',()=>{worker.terminate();resolve(false);},{once:true});
        worker.onerror=e=>{e.preventDefault();reject(e);};
        worker.onmessage=({data})=>resolve(data.ready);
        createImageBitmap(image).then(bitmap=>{
          if(signal.aborted){bitmap.close();return;}
          const surface=canvas.transferControlToOffscreen();
          worker.postMessage({canvas:surface,image:bitmap,key,cinematic},[surface,bitmap]);
        }).catch(reject);
      });
      if(ready){
        worker.onerror=onLoss;
        return {canvas,draw(state,done){
          worker.onmessage=({data})=>data.lost?onLoss():done(data);
          worker.postMessage(state);
        },dispose:()=>worker.terminate()};
      }
    }catch{ /* A blocked module worker or unsupported canvas can still use local WebGL. */ }
    worker?.terminate();
  }
  if(signal.aborted)return null;
  // A transferred canvas cannot be reclaimed by the page.
  const local=document.createElement('canvas');
  const {createRenderer}=await import(source.href);
  if(signal.aborted)return null;
  // Responsive img.width is a CSS size. Allocate the opening texture
  // from the decoded resource, just like the worker's ImageBitmap.
  let sourceImage=image;
  if(cinematic){
    sourceImage=new Image();
    sourceImage.src=image.currentSrc||image.src;
    await sourceImage.decode();
    if(signal.aborted)return null;
  }
  const render=await createRenderer(local,sourceImage,onLoss,key,cinematic);
  if(!render)return null;
  return {canvas:local,draw:(state,done)=>done(render(state)),dispose:render.dispose};
}

export async function createCounter(study,getProgress,motion,onLoss,image,requestPaint,info,signal,cinematic,reportAnchors){
  const output=await connect(image,retire,image.dataset.counter,signal,cinematic);
  if(signal.aborted){output?.dispose();return;}
  if(!output){onLoss();return;}
  const {canvas}=output;
  const pi=Math.PI;
  const view=study.querySelector('.model-view');
  const controls=study.querySelector('.model-bar');
  const lensHost=study.querySelector('[data-model-lens]');
  const unpack=controls.querySelector('.unpack');
  const kitchenButton=controls.querySelector('.kitchen');
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',info.name+' '+info.city+'. '+info.alt+' Drag or use arrow keys to rotate. Home resets the view.');
  const initial=info.angle;
  let angle=initial,target=initial,layers=0,open=0,cut=0,overhead=0;
  let progress=getProgress(),width,height,ratio,stage;
  let drag=null,retired=false,last=0,dirty=false;
  let zoom=1,panX=0,panY=0;
  let busy=false,pending=false,visible=false;
  let painted;
  const firstFrame=new Promise(resolve=>{painted=resolve});
  const adaptive=info.house||info.film==='uxbridge';
  let budget=1900000,slowFrames=0,landed=false;
  const touch=matchMedia('(pointer:coarse)');
  let portrait;

  function reveal(){
    visible=true;
    view.append(canvas);
    painted();
    controls.hidden=false;
    expand.hidden=!!lensHost;
    const still=study.querySelector('.model-still');
    if(motion.matches || lensHost || (stage&&progress<.08) || !canvas.animate){still.hidden=true;return;}
    canvas.animate({opacity:[0,1]},140);
    still.animate({opacity:[1,0]},140).onfinish=()=>{if(!retired)still.hidden=true;};
  }

  // At most one frame is being drawn and one can be waiting. Slow devices
  // jump to the latest pose instead of replaying an old scroll or gesture.
  function render(){
    if(busy){pending=true;return;}
    busy=true;
    const started=performance.now(),film=stage;
    output.draw({width,height,ratio,progress,expanded:screen.open,angle,layers,cut,zoom,panX,panY,stage},result=>{
      busy=false;
      if(retired || !result)return;
      if(film&&stage)reportAnchors?.(result.anchors,result.progress);
      // A very slow first draw needs a smaller buffer before the first
      // scrub. On other devices react only to sustained missed frames.
      const ms=performance.now()-started;
      if(adaptive&&film&&stage&&!landed&&!visible&&ms>1200&&!document.hidden){
        budget=300000;
        size();
      }else if(adaptive&&film&&stage&&!landed&&visible&&pending&&budget>300000){
        slowFrames=ms>38?slowFrames+(ms>125?2:1):Math.max(0,slowFrames-1);
        if(slowFrames>=3){
          budget=ms>96||budget<800000?300000:760000;
          slowFrames=0;
          size();
        }
      }
      if(!pending&&!dirty){
        panX=result.panX;
        panY=result.panY;
      }
      // A slow renderer may have a newer pose waiting on every reply.
      // Start the crossfade on its first frame so it cannot stay hidden.
      if(!visible)reveal();
      if(pending){
        pending=false;
        render();
      }
    });
  }
  function size(){
    const {clientWidth,clientHeight}=view;
    if(!clientWidth||!clientHeight||retired)return;
    const w=stage?.width??clientWidth,h=stage?.height??clientHeight;
    const aspect=clientWidth/clientHeight;
    // Bound fill cost on Retina displays without reallocating buffers as
    // scrolling starts and stops. Keep the larger budget for inspection.
    const pixels=screen.open ? 3500000 : stage&&!landed?budget:1900000;
    const density=Math.min(2.5,Math.max(1.25,devicePixelRatio),2000/w,1750/h,Math.sqrt(pixels/(w*h)));
    let x=Math.round(w*density),y=Math.round(h*density);
    // The camera projects against the live CSS frame, independently of
    // the backing pixels. Reserve the toolbar's height once within the
    // existing GPU budget, avoiding a blank resize on each scroll event.
    if(stage&&touch.matches&&h>w){
      if(!portrait||portrait.w!==w||portrait.pixels!==pixels||
          portrait.dpr!==devicePixelRatio||Math.abs(portrait.h-h)>170){
        const densityLimit=Math.min(2.5,Math.max(1.25,devicePixelRatio));
        y=Math.max(y,Math.min(1750,Math.round((h+170)*densityLimit),Math.floor(pixels/x)));
        x=Math.max(x,Math.min(Math.round(w*densityLimit),Math.floor(pixels/y)));
        portrait={w,h,pixels,dpr:devicePixelRatio,x,y};
      }
      x=portrait.x;y=portrait.y;
    }else portrait=null;
    if(width===x&&height===y&&ratio===aspect)return;
    width=x;height=y;ratio=aspect;
    request();
  }
  function request(){
    if(!dirty&&!retired){
      dirty=true;
      last=performance.now();
      requestPaint();
    }
  }
  function setProgress(next,time,frame){
    if(retired)return;
    const film=screen.open ? null : frame;
    // Let the final model resolve at full quality even on a slow renderer.
    // Hysteresis avoids resizing repeatedly at the end of a scroll.
    const docked=!!film&&next>=(landed ? .954 : .999);
    if(adaptive&&landed!==docked){
      landed=docked;
      if(budget<1900000)size();
    }
    if(film!==stage){
      const resized=film?.width!==stage?.width || film?.height!==stage?.height;
      stage=film;
      if(resized)size();
      dirty=true;
    }
    if(!screen.open && next!==progress){
      if((next===0 || (stage && next<.89))&&(!motion.matches||lensHost)&&(target!==initial||angle!==initial||open||overhead||layers||cut||zoom!==1)){
        angle=target=initial;
        layers=cut=0;
        mode(0,0,false);
      }
      progress=next;
    }else if(!dirty)return;
    dirty=false;
    const elapsed=Math.max(0,time-last);
    const speed=motion.matches?1:1-Math.exp(-elapsed/137);
    last=time;
    const tween=(from,to)=>Math.abs(from-to)<.001?to:from+(to-from)*speed;
    angle=drag?.rotating?target:tween(angle,target);
    layers=tween(layers,open);
    cut=tween(cut,overhead);
    if(width&&height)render();
    if(layers!==open||angle!==target||cut!==overhead){
      dirty=true;
      requestPaint();
    }
  }
  const observer=new ResizeObserver(size);
  signal.addEventListener('abort', dispose, {once:true});
  function retire(){
    dispose();
    if(!signal.aborted)onLoss();
  }
  function dispose(){
    if(retired)return;
    retired=true;
    painted();
    observer.disconnect();
    output.dispose?.();
    if(screen.open){screen.close();restore();}
    if(lensHost)lens.remove();
    expand.remove();screen.remove();canvas.remove();
    controls.hidden=true;
  }
  function rotate(dir){target+=dir*pi/4;request();}
  for(const button of controls.querySelectorAll('[data-turn]')){
    button.addEventListener('click',()=>rotate(Number(button.dataset.turn)),{signal});
  }
  function mode(split,inside,reset){
    open=split;overhead=inside;
    if(zoom!==1)magnify(1);
    if(reset){
      const view=inside?info.kitchen:initial;
      target=view+2*pi*Math.round((angle-view)/(2*pi));
    }
    unpack.setAttribute('aria-pressed',String(!!open));
    unpack.textContent=open?(info.controls?'Reassemble':'Bring together'):(info.controls?.[1]||'Separate layers');
    kitchenButton.setAttribute('aria-pressed',String(!!overhead));
    kitchenButton.textContent=overhead?(info.controls?'Full view':'Front view'):(info.controls?.[0]||'Kitchen view');
    caption.textContent=info.views[overhead?1:open?2:0];
    request();
  }
  unpack.addEventListener('click',()=>mode(1-open,0,!!overhead),{signal});
  kitchenButton.addEventListener('click',()=>mode(0,1-overhead,true),{signal});
  canvas.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Home')mode(0,0,true);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotate(e.key==='ArrowLeft'?-1:1);
    else return;
    e.preventDefault();
  });
  // Reuse the live model (including its orientation) in the enlarged view.
  // Zoom the projection itself so lettering and edges stay sharp.
  const panel=view.parentElement;
  const expand=document.createElement('button');
  expand.hidden=true;
  expand.type='button';
  expand.className='expand-room';
  expand.setAttribute('aria-label','Expand 3D view');
  expand.setAttribute('aria-haspopup','dialog');
  expand.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6"/></svg>';
  if(!lensHost)panel.append(expand);
  const screen=document.createElement('dialog');
  screen.className='room-inspector';
  screen.setAttribute('aria-label',info.name+' '+info.city+', 3D walkthrough');
  screen.innerHTML=`<div class="inspector-head">
    <p class="label">${info.name} <span>/</span> ${info.city}, ON</p>
    <button class="exit-room" type="button" aria-label="Close expanded view" autofocus>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
    <h2 class="room-title" aria-live="polite">${info.views[0]}</h2>
    <div class="lens" role="group" aria-label="Magnification">
      <button type="button" data-zoom="-1" aria-label="Zoom out">${icon('minus')}</button>
      <button type="button" data-zoom="0" aria-label="Fit entire model">100%</button>
      <button type="button" data-zoom="1" aria-label="Zoom in">${icon('plus')}</button>
    </div>`;
  const caption=study.querySelector('.room-title')||screen.querySelector('.room-title');
  const anchor=document.createElement('div');
  anchor.setAttribute('aria-hidden','true');
  const lens=screen.querySelector('.lens');
  // A project walkthrough already occupies its own dialog. Let it use the
  // same camera magnification and two-finger pan without opening a second one.
  if(lensHost)lensHost.append(lens);
  const canZoom=()=>screen.open || (!!lensHost && !stage && progress>=1);
  const zoomReadout=lens.querySelector('[data-zoom="0"]');
  const hint=controls.querySelector('span');
  if(!lensHost)document.body.append(screen);
  const touches=new Map();
  let pinch;
  function clampPan(){
    const limit=zoom-1;
    panX=Math.min(limit,Math.max(-limit,panX));
    panY=Math.min(limit,Math.max(-limit,panY));
  }
  function magnify(level,fx=0,fy=0){
    const next=Math.max(1,Math.min(3,level));
    panX=fx+(panX-fx)*next/zoom;
    panY=fy+(panY-fy)*next/zoom;
    zoom=next;
    clampPan();
    zoomReadout.textContent=Math.round(100*zoom)+'%';
    lens.querySelector('[data-zoom="-1"]').disabled=zoom<=1;
    lens.querySelector('[data-zoom="1"]').disabled=zoom>=3;
    hint.textContent=zoom>1?'Drag to pan':'Drag to rotate';
    canvas.style.cursor=zoom>1?'move':'';
    request();
  }
  function restore(){
    if(!anchor.isConnected)return;
    drag=pinch=null;
    touches.clear();
    anchor.replaceWith(panel);
    magnify(1);
    if(!retired){
      expand.focus({preventScroll:true});
      size();
    }
  }
  expand.addEventListener('click',()=>{
    if(screen.open)return;
    anchor.style.height=panel.offsetHeight+'px';
    panel.before(anchor);
    screen.insertBefore(panel,lens);
    screen.showModal();
    magnify(1);
    size();
  });
  screen.querySelector('.exit-room').addEventListener('click',()=>screen.close());
  screen.addEventListener('close',restore);
  function step(dir){
    const fine=dir>0 ? zoom<1.5 : zoom<=1.5;
    magnify(dir ? zoom+dir*(fine ? .25 : .5) : 1);
  }
  lens.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>step(+b.dataset.zoom)));
  (lensHost?study:screen).addEventListener('keydown',e=>{
    if(!canZoom()||e.altKey||e.ctrlKey||e.metaKey)return;
    if(['=','+','-','0'].includes(e.key)){
      e.preventDefault();
      step(e.key==='0'?0:e.key==='-'?-1:1);
    }
  });
  function distance(){
    const [a,b]=touches.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 || (!canZoom()&&!e.isPrimary))return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(canZoom() && touches.size===2){
      const [a,b]=touches.values(),r=canvas.getBoundingClientRect();
      pinch={d:distance(),z:zoom,x:(a.x+b.x-2*r.left)/r.width-1,y:(a.y+b.y-2*r.top)/r.height-1};
      drag=null;
    } else if(touches.size===1){
      drag={x:e.clientX,y:e.clientY,px:panX,py:panY,yaw:angle,id:e.pointerId};
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch && touches.size===2){
      magnify(pinch.z*distance()/pinch.d,pinch.x,pinch.y);
    }else if(drag?.id===e.pointerId){
      // Let the browser take a vertical swipe without nudging the camera
      // during the touch events that precede pointercancel.
      if(!canZoom() && e.pointerType==='touch' && !drag.rotating){
        const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
        if(Math.max(dx,dy)<6)return;
        if(dy>=dx){drag=null;return;}
      }
      if(zoom>1){
        panX=drag.px+(e.clientX-drag.x)*2/view.clientWidth;
        panY=drag.py+(e.clientY-drag.y)*2/view.clientHeight;
        clampPan();
      }else{
        drag.rotating=true;
        target=drag.yaw-(e.clientX-drag.x)/view.clientWidth*5.2;
      }
      request();
    }
  });
  function release(e){
    touches.delete(e.pointerId);
    if(touches.size<2)pinch=null;
    if(drag?.id===e.pointerId)drag=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  mode(0,0,false);
  if(lensHost)magnify(1);
  hint.textContent='Drag to rotate';
  size();
  observer.observe(view);
  return {setProgress,firstFrame,get visible(){return visible}};
}
