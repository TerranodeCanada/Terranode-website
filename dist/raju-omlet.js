import { icon } from './icons.js';
import { studies } from './counter-studies.js';

const info = studies['raju-omlet'];
const cover = document.querySelector('.ro-cover');
const coverImage = cover.querySelector('img');
const lamp = cover.querySelector('.ro-lamp-target');
const counterImage = document.querySelector('.ro-studio img[data-counter]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const lampX = .535, lampY = .276;
const duration = 8000;
const clamp = value => Math.min(1,Math.max(0,value));
const mix = (a,b,t) => a+(b-a)*t;
function ease(from,to,position) {
  const t=clamp((position-from)/(to-from));
  return t*t*(3-2*t);
}

// Work in photograph coordinates so the entrance stays attached to the glass
// on both a tall phone crop and a wide desktop crop.
function coverFit(width,height) {
  const scale=Math.max(width/3,height/2);
  return {width:3*scale,height:2*scale,x:(width-3*scale)/2,y:(height-2*scale)/2};
}
function locateLamp() {
  const fit=coverFit(cover.clientWidth,cover.clientHeight);
  lamp.style.setProperty('--lamp-x',(fit.x+fit.width*lampX)+'px');
  lamp.style.setProperty('--lamp-y',(fit.y+fit.height*lampY)+'px');
}
new ResizeObserver(locateLamp).observe(cover);
locateLamp();

const choices=document.querySelector('.ro-choices');
const steps=[...choices.querySelectorAll('button')];
const frames=[...document.querySelectorAll('[data-step-frame]')];
function choose(index) {
  steps.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  frames.forEach((frame,i)=>{frame.hidden=i!==index;});
}
steps.forEach((button,i)=>button.addEventListener('click',()=>choose(i)));
choose(0);
choices.hidden=false;

function createWalk() {
  const dialog=document.createElement('dialog');
  dialog.className='ro-walk';
  dialog.setAttribute('aria-label','Raju Omlet, Etobicoke. Chandelier to counter walkthrough');
  dialog.innerHTML=`<header class="ro-walk-head"><p><strong>Raju Omlet</strong> Etobicoke · Terranode</p>
    <button type="button" class="ro-close" autofocus>Close <span aria-hidden="true">${icon('close')}</span></button></header>
    <div class="ro-model-panel"><div class="model-view"><img class="model-still" src="${info.poster}" alt="${info.alt}">
      <div class="ro-plate" aria-hidden="true"><img alt=""></div></div>
      <div class="ro-lens" data-model-lens></div><span class="ro-loading" role="status">Preparing the counter…</span></div>
    <footer class="ro-walk-foot"><p class="ro-state" role="status">The chandelier</p>
      <div class="ro-walk-actions"><div class="model-bar" role="group" aria-label="Inspect the counter" hidden>
        <span>Drag to rotate</span><button type="button" data-turn="-1" aria-label="Rotate counter left">${icon('left')}</button>
        <button type="button" data-turn="1" aria-label="Rotate counter right">${icon('right')}</button>
        <button type="button" class="unpack" aria-pressed="false">Separate layers</button>
        <button type="button" class="kitchen" aria-pressed="false">Kitchen view</button></div>
      <div class="ro-transport"><button type="button" data-film-toggle>Pause</button>
        <input type="range" min="0" max="1000" step="1" value="0" aria-label="Walkthrough position">
        <button type="button" data-film-skip>Skip to model</button></div></div></footer>`;
  return dialog;
}
let session;
function openWalk(event) {
  if (event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!window.HTMLDialogElement?.prototype.showModal) return;
  event.preventDefault();
  if(session) return;
  const opener=event.currentTarget;
  const walk=createWalk();
  document.body.append(walk);
  const life=new AbortController();
  const graphics=new AbortController();
  life.signal.addEventListener('abort',()=>graphics.abort(),{once:true});
  session=life;
  const {signal}=life;
  const on=(element,name,callback)=>element.addEventListener(name,callback,{signal});
  const find=selector=>walk.querySelector(selector);
  const view=find('.model-view'), plate=find('.ro-plate'), glass=plate.querySelector('img');
  const still=find('.model-still'), loading=find('.ro-loading'), label=find('.ro-state');
  const toggle=find('[data-film-toggle]'), slider=find('input'), skip=find('[data-film-skip]');
  let model,ready=false,failed=false,playing=!reducedMotion.matches,frameId=0,last=0;
  let position=reducedMotion.matches?1:0,lastTime=0,delivered=position,skipping;
  let width=0,height=0,rect,beam=-1,ripple=-1,touchAt=-Infinity;
  let modelFrame=null,modelFrameWidth=0,modelFrameHeight=0;
  still.hidden=false; plate.hidden=false; loading.hidden=false;
  loading.textContent='Preparing the counter…';
  glass.src='assets/stories/raju-chandelier-staged-1536.webp';
  walk.dataset.mode='loading';
  document.documentElement.classList.add('ro-walking');
  walk.showModal();

  function schedule() {
    if(!frameId && !signal.aborted) frameId=requestAnimationFrame(paint);
  }
  function size() {
    rect=view.getBoundingClientRect();
    width=view.clientWidth;height=view.clientHeight;
    schedule();
  }
  const resize=new ResizeObserver(size);
  resize.observe(view);size();
  function phaseTitle() {
    if(failed)return 'Counter study';
    if(position<.32)return 'The chandelier';
    if(position<.5)return 'Follow the hanging lights';
    if(position<.73)return 'Into the counter';
    if(position<1)return 'The counter comes together';
    if(find('.kitchen').getAttribute('aria-pressed')==='true')return info.views[1];
    if(find('.unpack').getAttribute('aria-pressed')==='true')return info.views[2];
    return info.views[0];
  }
  function updateControls() {
    const mode=failed?'still':!ready?'loading':position>=1?'inspect':'flight';
    walk.dataset.mode=mode;
    const title=phaseTitle();
    if(label.textContent!==title) label.textContent=title;
    const action=failed?'Try 3D again':position>=1?'Replay':playing?'Pause':'Play';
    if(toggle.textContent!==action) toggle.textContent=action;
    toggle.disabled=!ready&&!failed;
    skip.disabled=!ready;
    slider.disabled=!ready||failed;
    slider.value=String(Math.round(position*1000));
    slider.setAttribute('aria-valuetext',title+', '+Math.round(position*100)+' percent');
    skip.hidden=failed||position>=1;
  }
  function paint(now) {
    frameId=0;
    if(signal.aborted||!walk.open) return;
    if(skipping) {
      const elapsed=ease(0,1100,now-skipping.start);
      position=mix(skipping.from,1,elapsed);
      if(elapsed===1)skipping=null;
    } else if(ready&&playing&&!document.hidden) {
      // Limit both elapsed time and the lead over the last delivered frame.
      // Returning to a busy or backgrounded tab cannot jump the camera.
      const delta=lastTime?Math.min(40,now-lastTime):0;
      position=Math.max(position,Math.min(1,delivered+.024,position+delta/duration));
      if(position===1) playing=false;
    }
    lastTime=now;
    updateControls();
    if(model) {
      // The photographic entrance and its spatial continuation use one clock
      // and one render surface. The final pose is also the inspection camera.
      const pulse=clamp((now-touchAt)/890);
      if(position<1) {
        if(!modelFrame||modelFrameWidth!==width||modelFrameHeight!==height||playing||position!==last||pulse<1||modelFrame.beam!==beam||modelFrame.pulse!==pulse) {
          modelFrame={width,height,viewWidth:width,viewHeight:height,photoHeight:1,anchorX:.5,anchorY:.5,orbit:0,inspect:0,strength:0,beam,ripple,pulse};
          modelFrameWidth=width;modelFrameHeight=height;
        }
      } else modelFrame=null;
      model.setProgress(position,now,modelFrame);
      last=position;
      if(pulse<1 && !document.hidden) schedule();
    }
    if(ready&&(playing||skipping)&&!document.hidden) schedule();
  }
  function seek(to,play=false) {
    position=clamp(to);delivered=position;playing=play&&position<1;lastTime=0;skipping=null;
    schedule();
  }
  function fallback() {
    if(signal.aborted||failed) return;
    failed=true;ready=false;playing=false;model=null;
    graphics.abort();
    still.hidden=false;plate.hidden=true;
    loading.textContent='Showing the still counter study';
    updateControls();
  }
  function light(event) {
    if(!ready||position<.25||position>.58) return;
    const at=clamp((event.clientX-rect.left)/width),now=performance.now();
    beam=at;
    if(event.type==='pointerdown'||now-touchAt>380) {ripple=at;touchAt=now;}
    schedule();
  }
  on(view,'pointerdown',light);on(view,'pointermove',light);
  on(view,'pointerleave',()=>{if(beam!==-1){beam=-1;schedule();}});
  on(toggle,'click',()=>{
    if(failed) {
      const source=opener;
      walk.addEventListener('close',()=>source.click(),{once:true});
      walk.close();return;
    }
    if(position===1) seek(0,true);
    else {skipping=null;playing=!playing;lastTime=0;schedule();}
  });
  on(skip,'click',()=>{
    playing=false;
    if(reducedMotion.matches)seek(1);
    else {skipping={from:position,start:performance.now()};schedule();}
    view.querySelector('canvas')?.focus({preventScroll:true});
  });
  on(slider,'input',()=>seek(slider.valueAsNumber/1000));
  on(document,'visibilitychange',()=>{
    lastTime=0;
    if(skipping)skipping={from:position,start:performance.now()};
    if(!document.hidden)schedule();
  });
  on(reducedMotion,'change',()=>{if(reducedMotion.matches)seek(1);});
  on(find('.ro-close'),'click',()=>walk.close());
  on(walk,'close',()=>{
    if(frameId)cancelAnimationFrame(frameId);
    clearTimeout(timeout);
    resize.disconnect();observer.disconnect();life.abort();
    session=null;walk.remove();glass.removeAttribute('src');
    document.documentElement.classList.remove('ro-walking');
    opener.focus({preventScroll:true});
  });
  // Start the flight on the first delivered WebGL frame. Compiling the model
  // must never use up the visitor's time in the opening photograph.
  const observer=new MutationObserver(()=>{
    if(ready||failed||!view.querySelector('canvas'))return;
    observer.disconnect();clearTimeout(timeout);
    ready=true;plate.hidden=true;loading.hidden=true;lastTime=0;schedule();
  });
  observer.observe(view,{childList:true});
  const timeout=setTimeout(()=>{
    if(!ready)fallback();
  },30000);
  async function prepare() {
    try {
      const photograph=new Image();
      photograph.dataset.counter='raju-omlet';
      photograph.sizes='100vw';
      photograph.srcset=counterImage.srcset;
      photograph.src=counterImage.currentSrc||counterImage.src;
      const [module]=await Promise.all([import('./counter-view.js?v=9'),photograph.decode(),glass.decode().catch(()=>{})]);
      if(signal.aborted||failed)return;
      const instance=await module.createCounter(walk,()=>position,reducedMotion,fallback,photograph,schedule,info,graphics.signal,'chandelier',(_anchors,progress)=>{delivered=progress;});
      if(signal.aborted||failed)return;
      model=instance;
      schedule();
    } catch {fallback();}
  }
  updateControls();
  prepare();
}
for(const opener of document.querySelectorAll('[data-enter-light]')) opener.addEventListener('click',openWalk);
