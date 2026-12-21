import { icon } from './icons.js';
// Keep the static drawing and its full-size link available without WebGL.
(() => {
  const section=document.querySelector('.markham .study');
  if (!section) return;
  const get=sel=>section.querySelector(sel);
  const stage=get('.island-stage'), canvas=get('canvas'), drawing=get('.drawing-link');
  const controls=get('.study-controls'), mode=get('.model-trigger'), toggles=get('.switches');
  const light=get('[name=light]'), layers=get('[name=layers]');
  const note=get('.study-note'), original=note.textContent;
  const caption=get('.study-id');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let draw,frame,drag,backlight=1,split=1,angle=.63,tilt=.49,loading=false;
  const opener=mode.innerHTML;
  function paint(){ if(!stage.hidden && draw)draw(angle,tilt,split,backlight); }
  function change() {
    cancelAnimationFrame(frame);
    const start=performance.now(), s=split,l=backlight;
    const endS=Number(layers.checked), endL=Number(light.checked);
    function step(t) {
      const progress=reduce.matches?1:Math.min(1,(t-start)/540);
      const ease=progress*progress*(3-2*progress);
      split=s+ease*(endS-s);
      backlight=l+ease*(endL-l);
      paint();
      if(progress<1)frame=requestAnimationFrame(step);
    }
    step(start);
  }
  function show(active) {
    stage.hidden=toggles.hidden=!active; drawing.hidden=active;
    mode.innerHTML=active?`Back to the kitchen <span aria-hidden="true">${icon('return')}</span>`:opener;
    note.textContent=active?'A sheet of lights sits between the carved base and the stone. Turn the island to see how the light follows the curve.':original;
    caption.textContent=active?'Markham, Ontario':'Markham, Ontario';
    if(active) {
      paint();
      if (stage.getBoundingClientRect().top < document.querySelector('.chapters').getBoundingClientRect().bottom) {
        section.scrollIntoView({block:'start',behavior:'instant'});
      }
      canvas.focus({preventScroll:true});
    }
  }
  function fallback() {
    cancelAnimationFrame(frame);
    show(false);controls.hidden=true;
    caption.textContent='Interactive 3D is unavailable on this device.';
  }
  const full=get('.drawing-dialog');
  if (full.showModal) {
    drawing.setAttribute('aria-haspopup','dialog');
    drawing.addEventListener('click',e=>{
      if(e.metaKey || e.altKey || e.ctrlKey || e.shiftKey)return;
      e.preventDefault();
      if (!full.querySelector('img')) {
        const art=new Image();
        art.alt=drawing.querySelector('img').alt;
        art.src=drawing.href;
        full.append(art);
      }
      full.showModal();
    });
    full.addEventListener('click',()=>full.close());
    full.addEventListener('close',()=>drawing.focus({preventScroll:true}));
  }
  if(!window.WebGL2RenderingContext) return;
  controls.hidden=false;
  mode.addEventListener('click',async()=>{
    if(loading)return;
    if(draw) return show(stage.hidden);
    loading=true;mode.setAttribute('aria-busy','true');mode.textContent='Loading the island…';
    try {
      const image=new Image();
      image.src=document.querySelector('[data-view=edge] a').href;
      const [T,model]=await Promise.all([import('./assets/vendor/three-170.js'),import('./markham-island.js?v=1'),image.decode()]);
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
      if(!gl)throw Error('WebGL2 unavailable');
      draw=model.createIsland(T,canvas,gl,image);
      new ResizeObserver(paint).observe(stage);
      canvas.addEventListener('webglcontextlost',fallback);
      show(true);
    } catch {fallback()}
    finally{loading=false;mode.removeAttribute('aria-busy')}
  });
  toggles.addEventListener('change',change);
  const clamp=a=>Math.max(.19,Math.min(.81,a));
  function rotate(dir){angle+=dir*Math.PI/8;paint()}
  function reset(){
    angle=.63;tilt=.49;
    light.checked=layers.checked=true;change();
  }
  get('[data-reset]').addEventListener('click',reset);
  for(const button of stage.querySelectorAll('[data-turn]'))button.addEventListener('click',()=>rotate(Number(button.dataset.turn)));
  canvas.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft') rotate(-1);
    else if(e.key==='ArrowRight') rotate(1);
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){tilt=clamp(tilt+(e.key==='ArrowUp'?.08:-.08));paint()}
    else if(e.key==='Home')reset();
    else return;
    e.preventDefault();
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,angle,tilt};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    angle=drag.angle+(drag.x-e.clientX)*5.8/canvas.clientWidth;
    tilt=clamp(drag.tilt+(e.clientY-drag.y)*1.25/canvas.clientHeight);
    paint();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
})();
