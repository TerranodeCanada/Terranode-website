const $=(s,p=document)=>p.querySelector(s);
const all=(s,p=document)=>Array.from(p.querySelectorAll(s));
const story=$('.br-story'), studio=$('.br-model'), deck=$('.br-stage');
const canvas=$('canvas',deck),poster=$('.br-poster'),lens=$('.br-lens');
const dock=$('.br-dock'), wide=$('.br-expanded'), slider=$('.br-ease input');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,lo=0,hi=1)=>Math.max(lo, Math.min(hi,v));
const pressed=(buttons,active)=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===active));
const listen=(q,action)=>all(q).forEach((b,i)=>b.addEventListener('click',()=>action(i,b)));
const run=$('[data-run]'),source=$('[data-source]'),status=$('[data-status]');
const phases=all('[data-phase]'), shots=all('[data-camera]');
const names=['3D cutaway','Service counter','Wall elevation','Panel assembly','Ceiling grid'];
const notes=['Open unit and overhead duct','Fins and timber grid','Linear lights and slatted walls','Planted panels and upholstered seating'];
const button=(tool)=>$('[data-tool="'+tool+'"]');
const htmlIcon=(name)=>`<svg class="br-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${name}"/></svg>`;
const oldPlay=run.innerHTML, oldSource=source.innerHTML, oldFull=button('full').innerHTML;
let model, cameras, view=0, current, target, tween=0, frame=0;
let playing=false, timer, intent=0, dragging, reducedTimer, photo=false;
let lineMode=false, resumeAt=0, resumeWait=0, advanceAt=0;
function drafting(on){
  lineMode=on;
  $('[data-ink]').setAttribute('aria-pressed',on);
  $('[data-ink] span').textContent=on?'Materials':'Drawing';
  button('lamp').disabled=on;
}
const initial={aspect:2.7,zoom:1,phase:3,lit:1,spread:1,ink:0,detail:false};
const announce=text=>{status.textContent=text};
const fromShot=id=>$('#photo-br-'+id+' a');
// A turn beneath the grid crosses almost half a revolution. Interpolate
// the eye and the target separately to keep the camera above the slab.
function flight(a,b,t,v){
  const q=t*a.range/((1-t)*b.range+t*a.range);
  const direction=k=>[
    k.range*Math.sin(k.yaw)*Math.cos(k.pitch),
    k.range*Math.sin(k.pitch),
    k.range*Math.cos(k.yaw)*Math.cos(k.pitch)
  ];
  const to=direction(b);
  const [dx,dy,dz]=direction(a).map((n,i)=>n+(to[i]-n)*q);
  v.range=Math.hypot(dx,dy,dz);
  v.yaw=Math.atan2(dx,dz);
  v.pitch=Math.atan2(dy,Math.hypot(dx,dz));
  for(const key of ['x','y','z','height','span'])v[key]=a[key]+(b[key]-a[key])*q;
}
const animateTo=(patch,duration=630)=>{
  if(!model)return;
  cancelAnimationFrame(tween);
  const start={...current};
  if(start.aspect>deck.clientWidth/deck.clientHeight)start.aspect=deck.clientWidth/deck.clientHeight;
  target={...target,...patch};
  const dest=target;
  if(start.detail!==dest.detail){
    duration=0;
    if(!motion.matches)canvas.animate([{opacity:0,transform:'scale(.976)'},{opacity:1,transform:'none'}],{duration:370,easing:'ease-out'});
  }
  const begin=performance.now();
  function tick(now){
    const u=!duration||motion.matches?1:clamp((now-begin)/duration);
    const t=u*u*(3-2*u);
    current={...dest};
    if(u<1) for(const key in dest)if(typeof dest[key]==='number')current[key]=start[key]+(dest[key]-start[key])*t;
    if(u<1&&(start.yaw<-2.4||dest.yaw<-2.4))flight(start,dest,t,current);
    render(u<1);
    if(u<1)tween=requestAnimationFrame(tick);
  }
  tween=requestAnimationFrame(tick);
};
function render(moving=false){
  if(!model||!current)return;
  const scale=Math.min(devicePixelRatio||1,moving?1.18:2);
  model.draw(current,scale);
}
function quick(patch){
  cancelAnimationFrame(tween);cancelAnimationFrame(frame);
  target=current={...current,...patch};
  frame=requestAnimationFrame(()=>render(true));
  clearTimeout(reducedTimer);
  reducedTimer=setTimeout(()=>render(),125);
}
function stop(){
  clearTimeout(timer);playing=false;run.innerHTML=oldPlay;run.removeAttribute('aria-pressed');
  resumeAt=resumeWait=0;
}
function clearPhoto(){
  intent++;photo=false;
  studio.classList.remove('br-photo');
  source.innerHTML=oldSource;
  source.setAttribute('aria-pressed','false');
  canvas.tabIndex=0;
  $('.br-ease').hidden=view!==3||!model;
  for(const b of all('[data-tool]:not([data-tool="full"])'))b.disabled=false;
  lens.setAttribute('aria-hidden','true');
  if(!motion.matches) setTimeout(()=>{if(!photo)lens.hidden=true},425);
  else lens.hidden=true;
}
function setLighting(lit){
  button('lamp').setAttribute('aria-pressed',!!lit);
  button('lamp').title=lit?'Switch lights off':'Switch lights on';
}
function select(i,duration=795){
  clearPhoto();
  view=i;
  drafting(false);
  const name=shots[i].dataset.camera;
  pressed(shots,i);
  studio.dataset.view=name;
  $('.br-ease').hidden=i!==3||!model;
  $('.br-tip span').textContent=model?'Drag to turn':'Static view';
  $('[data-drawing]').textContent='0'+(i+1)+'  /  '+names[i];
  poster.alt=['Cutaway looking towards the counter and banquette','Light between six sets of timber fins above the counter','Two green panels above a long bench','Exploded frame, light channel and planted insert','Suspended timber grid from below looking towards the window'][i];
  if(!model)poster.src='assets/stories/br-'+name+'.webp';
  slider.value=100;
  pressed(phases,i===0?3:-1);
  setLighting(1);
  if(model)animateTo({...initial,...cameras[name],detail:i===3},duration);
  announce(names[i]);
}
function stageAt(i,duration=660){
  select(0,duration);
  const lit=i>1?1:0;
  pressed(phases,i);setLighting(lit);
  announce(notes[i]);
  animateTo({phase:i,lit},duration);
}
async function showPhoto(i,delay=0,ref=shots[i].dataset.ref){
  const id=++intent;
  const im=new Image();
  im.alt=$('img',fromShot(ref)).alt;
  im.src=fromShot(ref).href;
  try{
    await Promise.all([im.decode(), new Promise(r=>setTimeout(r,motion.matches?0:delay))]);
  }catch{
    if(id===intent)announce('The site photograph could not be loaded.');
    return;
  }
  if(id!==intent)return;
  lens.replaceChildren(im);
  photo=true;lens.hidden=false;lens.removeAttribute('aria-hidden');canvas.tabIndex=-1;
  $('.br-ease').hidden=true;
  for(const b of all('[data-tool]:not([data-tool="full"])'))b.disabled=true;
  source.innerHTML=htmlIcon('M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5m-9 5v10')+'<span>'+(model?'Back to 3D':'Back to view')+'</span>';
  source.setAttribute('aria-pressed','true');
  requestAnimationFrame(()=>{if(photo)studio.classList.add('br-photo')});
  announce(im.alt);
}
function play(){
  if(playing){
    clearTimeout(timer);playing=false;
    resumeWait=Math.max(100,advanceAt-performance.now());
    run.innerHTML=oldPlay.replace('Play build','Resume');
    run.setAttribute('aria-pressed','false');return;
  }
  if(!model)return;
  playing=true;
  run.innerHTML=htmlIcon('M8 5v14M16 5v14')+' Pause';
  run.setAttribute('aria-pressed','true');
  // Start with the full drawing. Reveal the shell, structure, lighting and planting,
  // then bring the eye down to the same elevation as the final photograph.
  const beats=[
    [()=>{select(0,0);animateTo({ink:1,phase:0,yaw:-1.05,pitch:.4},0);pressed(phases,-1);announce('Room drawing')},580],
    [()=>stageAt(0,440),1150],
    [()=>stageAt(1),1290],
    [()=>stageAt(2),1320],
    [()=>stageAt(3),1360],
    [()=>select(2,970),1300],
    [()=>{showPhoto(2);stop()},0]
  ];
  function advance(i){
    if(!playing)return;
    const [fn,dwell]=beats[i];
    fn();
    if(playing){
      resumeAt=i+1;
      advanceAt=performance.now()+dwell;
      timer=setTimeout(()=>advance(i+1),dwell);
    }
  }
  if(resumeAt){
    advanceAt=performance.now()+resumeWait;
    timer=setTimeout(()=>advance(resumeAt),resumeWait);
  }else advance(0);
}
function resize(){
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>render());
}
function expand(){
  if(wide.open){wide.close();return}
  wide.append(studio);wide.showModal();
  const b=button('full');
  b.innerHTML=htmlIcon('M5 5l14 14M19 5 5 19');
  b.setAttribute('aria-label','Close full screen');b.title='Close full screen';
  b.focus({preventScroll:true});resize();
}
let origin;
wide.addEventListener('close',()=>{
  stop();dock.append(studio);
  const b=button('full');b.innerHTML=oldFull;
  b.setAttribute('aria-label','Full screen');b.title='Full screen';
  (origin||b).focus({preventScroll:true});origin=null;resize();
});
listen('[data-jump]',(_,b)=>{
  stop();origin=b;
  select(shots.findIndex(s=>s.dataset.camera===b.dataset.jump),0);
  if(model&&view===1&&$('.br-night').dataset.current==='0'){
    animateTo({lit:0},0);setLighting(0);
  }
  if(model&&view===4&&$('.br-count').classList.contains('br-before'))animateTo({phase:1},0);
  expand();
});
listen('[data-camera]',i=>{stop();select(i)});
listen('[data-phase]',i=>{stop();stageAt(i)});
$('[data-ink]').addEventListener('click',()=>{
  stop();intent++;
  drafting(!lineMode);
  animateTo({ink:lineMode?1:0},motion.matches?0:560);
});
run.addEventListener('click',play);
source.addEventListener('click',()=>{
  stop();
  if(photo){clearPhoto();announce(names[view]);return}
  if(view===0&&model){
    const step=Math.round(target.phase);
    if(!step){drafting(false);animateTo({ink:0},225);showPhoto(0,230,'shell');return}
    const i=[0,4,1,2][step];
    select(i,780);
    if(step===1)animateTo({phase:1},780);
    showPhoto(i,843,step===1?'bare':shots[i].dataset.ref);
  }else{
    const i=view;
    const early=i===4&&model&&target.phase<2;
    const unlit=i===1&&model&&target.lit===0;
    select(i,350);
    if(early)animateTo({phase:1},350);
    if(unlit){animateTo({lit:0},350);setLighting(0)}
    showPhoto(i,model?351:0,early?'bare':unlit?'off':shots[i].dataset.ref);
  }
});
slider.addEventListener('input',()=>{stop();quick({spread:Number(slider.value)/100})});
function zoom(amount){
  stop();intent++;
  animateTo({zoom:clamp(target.zoom+amount,.68,2.15)},230);
}
listen('[data-tool]',(_,b)=>{
  const k=b.dataset.tool;
  if(k==='full'){expand();return}
  if(!model)return;
  stop();intent++;
  if(k==='lamp'){
    const lit=target.lit?0:1;
    animateTo({lit,phase:Math.max(2,target.phase)},360);
    if(view===0)pressed(phases,Math.max(2,target.phase));
    setLighting(lit);
  }else if(k==='reset')select(view,440);
  else zoom(k==='zoom'?.18:-.18);
});
function orbit(x,y){
  stop();intent++;
  const yaw=view===4?[-3.72,-2.5]:view===0?[-2.38,.98]:view===1?[-.6,.56]:view===2?[-2.22,-.85]:[-1.72,.64];
  quick({yaw:clamp(current.yaw+x,...yaw),pitch:clamp(current.pitch+y,view===4?-1.45:view===0?.045:-.55,view===4?-.32:view===0?1.42:.88),ink:lineMode?1:0});
}
canvas.addEventListener('pointerdown',e=>{
  if(photo||!model||!e.isPrimary||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  dragging=[e.clientX,e.clientY,e.pointerId];canvas.classList.add('br-drag');
});
canvas.addEventListener('pointermove',e=>{
  if(!dragging||e.pointerId!==dragging[2])return;
  const [x,y]=dragging;dragging=[e.clientX,e.clientY,e.pointerId];
  orbit((x-e.clientX)*.006,(e.clientY-y)*.005);
});
canvas.addEventListener('lostpointercapture',()=>{dragging=null;canvas.classList.remove('br-drag')});
canvas.addEventListener('keydown',e=>{
  if(photo||e.metaKey||e.ctrlKey||e.altKey)return;
  const diffs={ArrowLeft:[.11,0],ArrowRight:[-.11,0],ArrowUp:[0,.09],ArrowDown:[0,-.09]};
  if(diffs[e.key])orbit(...diffs[e.key]);
  else if(e.key==='Home'){stop();select(view)}
  else if(['-','+','='].includes(e.key))zoom(e.key==='-'?-.17:.17);
  else return;
  e.preventDefault();
});
new ResizeObserver(resize).observe(deck);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
new IntersectionObserver(entries=>{
  if(!entries[0].isIntersecting&&!wide.open)stop();
}).observe(dock);
function staticView(){
  stop();model=null;
  poster.hidden=false;canvas.hidden=true;studio.classList.remove('br-live');
  select(view);
  announce('Static model views and site photographs are available.');
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();staticView()});
async function start(){
  if(!window.WebGL2RenderingContext || navigator.connection?.saveData){staticView();return}
  try{
    const geo=await import('./brampton-model.js');
    const room=await geo.makeRoom(canvas);
    cameras=geo.cameras;
    const pendingPhoto=photo;
    const c=cameras[shots[view].dataset.camera];
    const intro=!pendingPhoto&&!view&&!motion.matches&&window.scrollY<window.innerHeight/2;
    target=current={...initial,...c,detail:view===3,ink:0};
    model=room;canvas.hidden=false;
    render();
    poster.hidden=true;studio.classList.add('br-live');$('.br-tip span').textContent='Drag to turn';
    $('.br-ease').hidden=view!==3||pendingPhoto;
    if(intro){
      // Let the poster stay still while the canvas takes over.
      canvas.animate([{opacity:0},{opacity:1}],{duration:290,easing:'ease-out'});
      poster.hidden=false;
      setTimeout(()=>{if(model)poster.hidden=true},300);
    }
  }catch(err){
    staticView();
    if(canvas.getContext('webgl2'))console.warn('Brampton model unavailable',err);
  }
}
story.classList.add('br-ready');
start();

const captions=[
  'The timber fins point towards the kitchen. Six gaps carry light back to the tiled wall.',
  'Two rows run towards the window. The seven green pockets alternate between the wall and the aisle, with one pair together.'
];
function highlightPlan(i){
  if(Number($('.br-map').dataset.zone)===i)return;
  $('.br-map').dataset.zone=i;pressed(all('[data-plan]'),i);
  $('[data-legend]').textContent=captions[i];
}
listen('[data-plan]',i=>{
  if(film.readyState>=1){
    film.pause();film.currentTime=i?2.2:10.35;
  }
  highlightPlan(i);
});
function clock(i){
  $('.br-night').dataset.current=i;
  pressed(all('[data-time]'),i);
  all('.br-exposures figure').forEach((f,n)=>{
    f.inert=n!==i;f.setAttribute('aria-hidden',n!==i);
    $('img',f).fetchPriority=n===i?'auto':'low';
  });
}
clock(2);
$('.br-exposures').setAttribute('aria-live','polite');
listen('[data-time]',i=>clock(i));
listen('[data-green]',i=>{
  pressed(all('[data-green]'),i);$('.br-count').classList.toggle('br-before',!i);
  $('.br-result').textContent=i?'7 of 16 bays planted':'16 bays before planting';
});
const film=$('.br-film video');
// The turn is visible by second 7. The counter fills the view by second 10.
function sightline(){
  const seconds=film.currentTime;
  const angle=seconds<6?-35-10*seconds:-95-12*clamp(seconds-6,0,4.6);
  $('.br-bearing').setAttribute('opacity','1');
  $('[data-bearing]').setAttribute('transform','rotate('+angle+')');
  highlightPlan(seconds>=7.6?0:1);
}
for(const event of ['play','seeked','timeupdate'])film.addEventListener(event,sightline);
new IntersectionObserver(([entry])=>{if(!entry.isIntersecting&&!film.paused)film.pause()}).observe(film);
