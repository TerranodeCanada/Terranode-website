const page=document.querySelector('.je');
if(page){
 const dialog=page.querySelector('.je-dialog'),open=page.querySelector('[data-je-open]'),close=page.querySelector('[data-je-close]');
 const canvas=dialog.querySelector('canvas'),poster=dialog.querySelector('.je-model-wrap img'),status=dialog.querySelector('.je-model-status');
 const tabs=[...dialog.querySelectorAll('[data-je-view]')],slider=dialog.querySelector('[data-je-lift]'),output=dialog.querySelector('output'),desc=dialog.querySelector('.je-model-description');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const presets={
  room:{angle:.62,tilt:.59,lift:.45,zoom:1,cx:0,cy:1.65,cz:0,span:5.2,text:'A cutaway of the dining room. Drag to rotate; use the views to move through the space.'},
  ceiling:{angle:.4,tilt:.98,lift:.85,zoom:1.1,cx:-.6,cy:3.7,cz:0,span:3.4,text:'The blue border frames the tiled ceiling above the dining tables.'},
  counter:{angle:.08,tilt:.34,lift:1,zoom:1.12,cx:1.55,cy:1.55,cz:-1.35,span:3.55,text:'Dark vertical ribs carry from the mural wall to the front of the counter.'}
 };
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 let model=null,state={...presets.room},frame=0,epoch=0,resize,drag=null,opener;
 function render(){model?.render(state)}
 function animate(next,ms=850){
   cancelAnimationFrame(frame);const from={...state},start=performance.now(),duration=reduced.matches?0:ms;
   function step(t){const p=duration?clamp((t-start)/duration,0,1):1,e=p*p*(3-2*p);for(const key of ['angle','tilt','lift','zoom','cx','cy','cz','span'])state[key]=from[key]+(next[key]-from[key])*e;slider.value=Math.round(state.lift*100);output.value=slider.value+'%';render();if(p<1)frame=requestAnimationFrame(step)}
   frame=requestAnimationFrame(step)
 }
 function view(name){const p=presets[name];tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.jeView===name)));desc.textContent=p.text;animate(p)}
 function failure(){status.textContent='The 3D room is unavailable on this device. Explore the photographs below.';canvas.hidden=true;poster.hidden=false;dialog.querySelector('.je-controls').hidden=true;dialog.querySelector('.je-view-tabs').hidden=true}
 if(dialog?.showModal){
  open.hidden=false;
  open.addEventListener('click',async()=>{
   opener=document.activeElement;const ticket=++epoch;state={...presets.room};dialog.showModal();close.focus();
   poster.hidden=false;canvas.hidden=true;status.textContent='Preparing the room…';dialog.querySelector('.je-controls').hidden=true;dialog.querySelector('.je-view-tabs').hidden=true;
   try{
    const [T,M]=await Promise.all([import('./assets/vendor/three-170.js'),import('./jay-etobicoke-model.js?v=1')]);
    if(ticket!==epoch||!dialog.open)return;
    const next=await M.makeRoom(T,canvas);
    if(ticket!==epoch||!dialog.open){next.dispose();return}
    model=next;canvas.hidden=false;poster.hidden=true;status.textContent='';dialog.querySelector('.je-controls').hidden=false;dialog.querySelector('.je-view-tabs').hidden=false;
    slider.value='45';output.value='45%';tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.jeView==='room')));desc.textContent=presets.room.text;
    resize=new ResizeObserver(render);resize.observe(canvas);state={...presets.ceiling};render();animate(presets.room,1400);
   }catch(error){console.warn('3D room unavailable',error);if(ticket===epoch&&dialog.open)failure()}
  });
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{epoch++;cancelAnimationFrame(frame);resize?.disconnect();resize=null;model?.dispose();model=null;opener?.focus({preventScroll:true})});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 }
 tabs.forEach(b=>b.addEventListener('click',()=>view(b.dataset.jeView)));
 slider.addEventListener('input',()=>{cancelAnimationFrame(frame);state.lift=Number(slider.value)/100;output.value=slider.value+'%';render()});
 dialog.querySelectorAll('[data-je-spin]').forEach(b=>b.addEventListener('click',()=>{cancelAnimationFrame(frame);state.angle+=Number(b.dataset.jeSpin)*.22;render()}));
 dialog.querySelectorAll('[data-je-zoom]').forEach(b=>b.addEventListener('click',()=>{cancelAnimationFrame(frame);state.zoom=clamp(state.zoom+Number(b.dataset.jeZoom)*.15,.7,1.8);render()}));
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failure()});
 canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;cancelAnimationFrame(frame);drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||!e.isPrimary)return;state.angle-=(e.clientX-drag.x)*3.2/canvas.clientWidth;state.tilt=clamp(state.tilt+(e.clientY-drag.y)*2/canvas.clientHeight,.15,1.42);drag={x:e.clientX,y:e.clientY};render()});
 canvas.addEventListener('pointercancel',()=>{drag=null});canvas.addEventListener('lostpointercapture',()=>{drag=null});
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')state.angle-=.2;else if(e.key==='ArrowRight')state.angle+=.2;else if(e.key==='ArrowUp')state.tilt=clamp(state.tilt+.12,.15,1.42);else if(e.key==='ArrowDown')state.tilt=clamp(state.tilt-.12,.15,1.42);else if(e.key==='Home'){view('room');e.preventDefault();return}else return;e.preventDefault();cancelAnimationFrame(frame);render()});
}
