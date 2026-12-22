// Uxbridge — controls enhance a complete photo essay. No continuous render loop.
const root = document.querySelector('.ux-story');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector, parent=root) => parent.querySelector(selector);
const $$ = (selector, parent=root) => [...parent.querySelectorAll(selector)];
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));

for(const sheet of $$('.ux-study')) {
  const controls=$('.ux-switch',sheet);
  controls.hidden=false;
  controls.addEventListener('click',e=>{
    const btn=e.target.closest('[data-state]');
    if(!btn)return;
    sheet.dataset.detail=btn.dataset.state;
    for(const item of $$('[data-state]',controls))item.setAttribute('aria-pressed',item===btn);
    $$('.ux-copy>div>p',sheet).forEach((p,i)=>p.hidden=i!==Number(btn.dataset.state));
  });
}
const trace=$('[data-trace]');
trace.hidden=false;
trace.addEventListener('click',()=>{
  const visible=$('.ux-trench').classList.toggle('is-traced');
  trace.setAttribute('aria-pressed',visible);
  $('span',trace).textContent=visible?'Hide trace':'Trace the pipe';
});

const lab=$('.ux-lab'),bench=$('.ux-bench'),overlay=$('.ux-overlay');
const canvas=$('canvas',lab),poster=$('.ux-poster'),notes=$('.ux-plan-notes');
const play=$('[data-play]'),expand=$('[data-tool="expand"]');
const sources=['cut','alignment','tile','aisle'];
const states=['slab','frame','tilework','room'];
const plans=['slab-plan','frame-plan','tilework-plan','plan'];
const builds=$$('[data-build]'),cameras=$$('[data-camera]');
const presets=[
  {angle:-2.16,tilt:.9},{angle:-2.32,tilt:.83},{angle:-2.43,tilt:.82},{angle:-2.56,tilt:.84}
];
const planTilt=Math.PI/2-.00001;
const modelState=(step,mode)=>({
  ...presets[step],stage:step,spread:0,zoom:1,
  ...(mode==='plan'?{angle:0,tilt:planTilt}:mode==='layers'?{angle:-2.55,tilt:.64,spread:1}:{})
});
let stage=3,mode='room',pose=modelState(3,'room'),room=null;
let animation=0,redraw=0,timer=0,playing=false,attempt=null;
const planStops=[[19,7,'Seating','seats'],[17.5,20,'Counter','counter'],
  [5,12,'Entrance','aisle'],[31.9,26,'Grill','cookline']];
const siteStops=[[20,7,'Dining','seats'],[24,19,'Counter','counter'],
  [7,22,'Trench','cut'],[27,34,'Wall','alignment']];
const makePins=stops=>stops.map(([, ,name,id])=>{
  const button=document.createElement('button');
  button.type='button';
  button.dataset.source=id;
  button.setAttribute('aria-label','Open site photo. '+name);
  button.textContent=name;
  return button;
});
const planButtons=makePins(planStops),siteButtons=makePins(siteStops);
siteButtons[3].setAttribute('aria-label','Open site photo. Service wall and capped pipes');
notes.append(...planButtons,...siteButtons);
const route=document.createElementNS('http://www.w3.org/2000/svg','svg');
route.setAttribute('preserveAspectRatio','none');
route.setAttribute('viewBox','0 0 100 100');
route.setAttribute('aria-hidden','true');
const lane=document.createElementNS(route.namespaceURI,'path');
route.append(lane);
const leaders=[[8.9,24.9],[15.2,28.87]].map(([x,z])=>{
  const line=document.createElementNS(route.namespaceURI,'line');
  const ring=document.createElementNS(route.namespaceURI,'circle');
  ring.setAttribute('r','5');
  route.append(line,ring);
  return {line,ring,x,z};
});
notes.prepend(route);
function render() {
  if(!room)return;
  room.draw(pose);
  notes.hidden=mode!=='plan'||Math.abs(pose.tilt-planTilt)>.002||Math.abs(pose.stage-stage)>.01;
  if(!notes.hidden){
    const early=stage<2;
    lane.style.display=early?'none':'';
    const {clientWidth:w,clientHeight:h}=canvas;
    route.setAttribute('viewBox',early?'0 0 '+w+' '+h:'0 0 100 100');
    leaders.forEach(({line,ring,x,z},i)=>{
      line.style.display=ring.style.display=early?'':'none';
      if(!early)return;
      const [left,top]=room.project(siteStops[i+2][0],0,siteStops[i+2][1]);
      const [tipX,tipY]=room.project(x,0,z);
      line.setAttribute('x1',left*w/100);
      line.setAttribute('y1',top*h/100);
      line.setAttribute('x2',tipX*w/100);
      line.setAttribute('y2',tipY*h/100);
      ring.setAttribute('cx',tipX*w/100);
      ring.setAttribute('cy',tipY*h/100);
    });
    const stops=early?siteStops:planStops;
    stops.forEach(([x,z],i)=>{
      const [left,top]=room.project(x,0,z);
      const button=early?siteButtons[i]:planButtons[i];
      (early?planButtons[i]:siteButtons[i]).hidden=true;
      button.hidden=false;
      button.style.left=left+'%';
      button.style.top=top+'%';
    });
    if(early)return;
    const at=(x,z)=>room.project(x,0,z).join(' ');
    lane.setAttribute('d','M'+at(4.5,5)+'L'+at(7,16.52)+' '+at(30.2,16.52)+
      ' M'+at(28.8,15.8)+'L'+at(30.2,16.52)+' '+at(28.8,17.25)+' M'+at(5,6)+'L'+at(19,6));
  }
}
function resize() {
  if(!room||!canvas.clientWidth||!canvas.clientHeight)return;
  room.resize();
  render();
}
new ResizeObserver(resize).observe($('.ux-stage'));
function requestDraw(){
  if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;render()});
}

function stop() {
  playing=false;
  clearTimeout(timer);
  play.removeAttribute('data-playing');
  $('span',play).textContent='Play build';
}
function halt() {
  stop();
  cancelAnimationFrame(animation);
  animation=0;
}
function reflect(){
  for(const btn of cameras)btn.setAttribute('aria-pressed',btn.dataset.camera===mode);
  for(const btn of builds)btn.setAttribute('aria-pressed',Number(btn.dataset.build)===stage);
  const text=builds[stage].lastChild.textContent;
  $('.ux-readout>span').textContent=stage<2?'Future layout · Schematic':'3D model · Schematic';
  $('.ux-status').textContent=text+' · '+(mode==='plan'?'Floor plan':mode==='layers'?'Exploded view':'Room');
  for(const btn of $$('[data-tool=minus],[data-tool=plus]'))btn.hidden=!room;
  $('.ux-direction').hidden=!room||mode==='plan';
}
// Route either a stage or a plan hotspot through the site's single photo viewer.
function sitePhoto(button){
  if(playing){halt();show(stage,mode,0)}
  const link=$('#photo-ux-'+(button.dataset.source||sources[stage])+' a');
  const viewer=document.querySelector('dialog.viewer');
  link.click();
  if(viewer?.open)viewer.addEventListener('close',()=>button.focus({preventScroll:true}),{once:true});
}
function fallback(){
  poster.src='assets/stories/folio-pp-'+(mode==='layers'?'split':'ux-'+(mode==='plan'?plans[stage]:states[stage]))+'.webp';
  poster.alt=$('.ux-status').textContent+' at Pita Pit Uxbridge.';
  canvas.hidden=true;
  lab.classList.remove('is-live');
  notes.hidden=true;
}
function move(target,duration=610) {
  cancelAnimationFrame(animation);
  if(!room||reduced.matches||!duration){
    pose=target;
    if(room)render();else fallback();
    return;
  }
  const start={...pose},delta=target.angle-start.angle;
  start.angle=target.angle-Math.atan2(Math.sin(delta),Math.cos(delta));
  const at=performance.now();
  function animate(now) {
    const t=clamp((now-at)/duration,0,1);
    const s=t*t*(3-2*t);
    for(const key of Object.keys(target))pose[key]=start[key]+(target[key]-start[key])*s;
    render();
    animation=t<1?requestAnimationFrame(animate):0;
  }
  animation=requestAnimationFrame(animate);
}
function show(step,view,duration){
  const next=modelState(step,view);
  if(mode==='plan'&&view==='plan')next.zoom=pose.zoom;
  stage=step;mode=view;
  reflect();
  move(next,duration);
}
function change(step,view) {
  halt();
  show(step,view);
}
function playBuild() {
  if(playing){halt();show(stage,mode,220);return}
  halt();
  playing=true;
  play.setAttribute('data-playing','');
  $('span',play).textContent='Stop build';
  function step(i){
    if(!playing)return;
    if(i>3){stop();return}
    show(i,'room',i===0?490:700);
    timer=setTimeout(()=>step(i+1),reduced.matches?1350:1120);
  }
  step(0);
}
function setExpandedLabel(enlarged) {
  const label=enlarged?'Close model':'Expand model';
  expand.setAttribute('aria-label',label);
  expand.title=label;
}
function expandModel(){
  if(overlay.open){overlay.close();return}
  bench.style.height=bench.offsetHeight+'px';
  overlay.append(lab);
  overlay.showModal();
  setExpandedLabel(true);
  expand.focus({preventScroll:true});
  resize();
}
overlay.addEventListener('close',()=>{
  bench.append(lab);
  bench.style.height='';
  setExpandedLabel(false);
  resize();
  expand.focus({preventScroll:true});
});
function adjust(angle,tilt,zoom) {
  halt();
  const turning=angle||tilt;
  if(turning&&mode==='plan')mode='room';
  reflect();
  move({...pose,stage,angle:pose.angle+angle,tilt:turning?clamp(pose.tilt+tilt,.15,1.31):pose.tilt,
    zoom:clamp(pose.zoom*zoom,.72,1.83)},240);
}
lab.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  const {camera,build,tool}=btn.dataset;
  if(btn.hasAttribute('data-source'))sitePhoto(btn);
  else if(btn===play)playBuild();
  else if(camera)change(camera==='layers'?3:stage,camera);
  else if(build!==undefined)change(Number(build),mode==='plan'?'plan':'room');
  else if(tool==='expand')expandModel();
  else if(tool==='reset')change(3,'room');
  else if(tool==='minus'||tool==='plus')adjust(0,0,tool==='plus'?1.19:1/1.19);
});
$('[data-plan]').addEventListener('click',()=>change(3,'plan'));
$('[data-rough-plan]').addEventListener('click',()=>change(0,'plan'));
if(location.hash==='#rough-in')show(0,'plan',0);
canvas.addEventListener('keydown',e=>{
  const commands={ArrowLeft:[-.32,0,1],ArrowRight:[.32,0,1],ArrowUp:[0,.18,1],ArrowDown:[0,-.18,1],
    '+':[0,0,1.19],'=':[0,0,1.19],'-':[0,0,1/1.19]};
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Home'){e.preventDefault();change(3,'room')}
  else if(Object.hasOwn(commands,e.key)){e.preventDefault();adjust(...commands[e.key])}
});
let drag=null;
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,pose:{...pose}};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.began) {
    if(Math.hypot(dx,dy)<4)return;
    if(e.pointerType==='touch'&&!overlay.open&&Math.abs(dy)>Math.abs(dx))return;
    halt();
    drag.began=true;
    if(mode==='plan')mode='room';
    reflect();
  }
  pose.angle=drag.pose.angle-dx*4.1/canvas.clientWidth;
  pose.tilt=clamp(drag.pose.tilt+dy*2.1/canvas.clientHeight,.13,1.4);
  pose.stage=stage;
  requestDraw();
});
canvas.addEventListener('lostpointercapture',()=>{drag=null});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&playing){halt();show(stage,mode,0)}
});
new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting&&playing&&!overlay.open){halt();show(stage,mode,0)}
}).observe(bench);
function unavailable(){
  halt();
  room=null;
  reflect();
  fallback();
}
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();unavailable()});
canvas.addEventListener('webglcontextrestored',()=>{attempt=null;start()});
async function init() {
  try{
    const {build,shot}=await import('./fitout-view.js');
    canvas.hidden=false;
    const model=await build(canvas,'pp');
    room={draw:s=>model.draw({...shot('pp',s.tilt>1.565?'plan':'room'),...s}),project:model.project,resize(){}};
    pose=modelState(stage,mode);
    resize();
    reflect();
    lab.classList.add('is-live');
  }catch{unavailable()}
}
function start(){attempt??=init()}
$('.ux-source').hidden=$('.ux-rail').hidden=$('.ux-playback').hidden=false;
reflect();
// One short assembly on first encounter. Never override a manual choice or trap scrolling.
if(!reduced.matches&&'IntersectionObserver' in window){
  const onView=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.classList.remove('ux-wait');
      onView.unobserve(entry.target);
    }
  },{threshold:.22});
  for(const study of $$('.ux-study')){
    study.classList.add('ux-wait');
    onView.observe(study);
    study.addEventListener('pointerdown',()=>study.classList.remove('ux-wait'),{once:true});
    study.addEventListener('focusin',()=>study.classList.remove('ux-wait'),{once:true});
  }
}
if(navigator.connection?.saveData){
  lab.addEventListener('pointerdown',start,{once:true});
  lab.addEventListener('keydown',start,{once:true});
}else{
  const file=lab.closest('details');
  if(!file||file.open)start();
  else file.addEventListener('toggle',()=>{if(file.open)start()});
}
