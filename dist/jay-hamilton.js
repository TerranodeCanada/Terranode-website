const root=document.querySelector('.jh-story');
const $=(q,node=root)=>node.querySelector(q);
const all=(q,node=root)=>[...node.querySelectorAll(q)];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

for(const button of all('[data-plan]')){
  button.addEventListener('click',()=>{
    const original=button.dataset.plan==='old';
    $('.jh-plan').classList.toggle('is-old',original);
    for(const other of all('[data-plan]'))other.setAttribute('aria-pressed',other===button);
    $('[data-plan-label]').textContent=original?'Stepped counter':'Long counter';
    $('[data-bay-label]').textContent=original?'Seating':'Short counter';
    $('[data-plan-note]').textContent=original?'April · Low seating fills the raised bay.':'June · The two counter fronts sit at right angles.';
  });
}

const split=$('.jh-range input');
function splitTiles(){
  $('.jh-quarters').style.setProperty('--split',split.value*.17+'%');
  split.setAttribute('aria-valuetext',split.value+'% apart');
}
split.addEventListener('input',splitTiles);
splitTiles();

// Start the tile detail with a single measured movement. Any input takes
// priority and the rest of the essay always follows native document scroll.
if(!motion.matches){
  let touched=false;
  const stop=()=>{touched=true};
  split.addEventListener('pointerdown',stop,{once:true});
  split.addEventListener('keydown',stop,{once:true});
  const reveal=new IntersectionObserver(entries=>{
    if(entries[0].intersectionRatio<.48)return;
    reveal.disconnect();
    const start=performance.now();
    function join(now){
      if(touched||motion.matches)return;
      const t=clamp((now-start)/1400,0,1);
      split.value=Math.round(45*(1+Math.sin(Math.PI*1.5*t)));
      splitTiles();
      if(t<1)requestAnimationFrame(join);
    }
    requestAnimationFrame(join);
  },{threshold:.48});
  reveal.observe($('.jh-grid'));
}

const wipe=$('.jh-wipe'),compare=$('input',wipe);
function slide(){
  wipe.style.setProperty('--edge',compare.value+'%');
  compare.setAttribute('aria-valuetext',compare.value+'% exposed lights, '+(100-compare.value)+'% graphic');
}
compare.addEventListener('input',slide);
slide();
// Register the four corners of the black frame on IMG_5917 to those of the
// finished panel. The two original views stay uncropped in the photo viewer.
const before=$('.jh-before'),after=$('.jh-after');
const panelObserver=new IntersectionObserver(entries=>{
  if(!entries[0].isIntersecting)return;
  panelObserver.disconnect();
  const source=id=>$('#photo-jh-'+id+' a').href;
  before.style.backgroundImage='url("'+source('led')+'")';
  after.style.backgroundImage='url("'+source('graphic')+'")';
  new ResizeObserver(()=>{
    const k=after.getBoundingClientRect().width/1000;
    if(!k)return;
    const [a,b,c,d,e,f,p,q]=[1.037090926,0.054165442,-186.132101412,-0.178651096,1.266604827,-6.543014952,-0.000438178,0.000285562];
    before.style.transform='matrix3d('+[a,d,0,p/k,b,e,0,q/k,0,0,1,0,c*k,f*k,0,1].join(',')+')';
  }).observe(after);
},{rootMargin:'850px'});
panelObserver.observe(wipe);

const model=$('.jh-model'),stage=$('.jh-stage'),canvas=$('canvas',stage),poster=$('.jh-print');
const dialog=$('.jh-wide'),dock=$('.jh-dock');
const tool=key=>$('[data-tool="'+key+'"]');
let room,scenes,state,scene='room',light=true,frame,animation,lastPointer;
const viewButtons=all('[data-scene]');
const sourceButton=$('.jh-see');
const screenReader=$('.jh-sr');
const originalOpen=tool('open').innerHTML;
const viewer=document.querySelector('dialog.viewer');
const parts=$('.jh-parts input'), pins=all('.jh-pins span');
let returnTo;
function drawModel(){
  room.draw({...state,light,isolated:scene==='layers'});
  const showPins=scene==='layers'&&state.spread>.69&&!animation&&state.zoom<=1.08&&
    Math.abs(Math.sin((state.az-scenes.layers.az)/2))<.065&&Math.abs(state.el-scenes.layers.el)<.15;
  if(showPins)room.projectMarks().forEach(([x,y],i)=>{
    pins[i].style.left=x+'%';pins[i].style.top=y+'%';
  });
  model.classList.toggle('has-pins',showPins);
}
parts.addEventListener('input',()=>{
  if(!room)return;
  animation=null;
  state.spread=Number(parts.value)/100;
  parts.setAttribute('aria-valuetext',parts.value+'% separated');
  requestDraw();
});
function showPhoto(){
  const link=$('#photo-jh-'+sourceButton.dataset.source+' a');
  link.click();
  if(viewer?.open)viewer.addEventListener('close',()=>sourceButton.focus({preventScroll:true}),{once:true});
}
sourceButton.addEventListener('click',showPhoto);
function toggleExpanded(event){
  if(dialog.open){dialog.close();return}
  returnTo=event.currentTarget;
  dock.style.minHeight=dock.offsetHeight+'px';
  dialog.append(model);dialog.showModal();
  tool('open').setAttribute('aria-label','Close enlarged model');
  tool('open').title='Close enlarged model';
  tool('open').innerHTML='<svg class="jh-icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 5 19 19M5 19 19 5"/></svg>';
  tool('open').focus({preventScroll:true});
  requestDraw();
}
tool('open').addEventListener('click',toggleExpanded);
dialog.addEventListener('close',()=>{
  dock.append(model);
  dock.style.removeProperty('min-height');
  tool('open').setAttribute('aria-label','Expand model');
  tool('open').title='Expand model';
  tool('open').innerHTML=originalOpen;
  returnTo?.focus({preventScroll:true});
  requestDraw();
});
function draw(now){
  frame=null;
  if(!room)return;
  if(animation){
    const {start,to,from,duration}=animation;
    const t=clamp((now-start)/duration,0,1);
    const u=t*t*(3-2*t);
    for(const k of Object.keys(to))state[k]=from[k]+(to[k]-from[k])*u;
    if(t<1)requestDraw();else animation=null;
  }
  drawModel();
}
function requestDraw(){
  if(!frame&&room)frame=requestAnimationFrame(draw);
}
function move(to,duration=630){
  if(motion.matches){
    animation=null;
    state={...to};
  }else{
    animation={from:{...state},to,start:performance.now(),duration};
  }
  requestDraw();
}
function selectView(name){
  const previous=scene;
  if(room&&!motion.matches&&(name==='layers')!==(previous==='layers'))drawModel();
  scene=name;
  if(name==='layers'){parts.value='100';parts.setAttribute('aria-valuetext','100% separated')}
  const active=$('[data-scene="'+scene+'"]');
  for(const b of viewButtons)b.setAttribute('aria-pressed',b===active);
  sourceButton.dataset.source=active.dataset.ref;
  screenReader.textContent=poster.alt=active.dataset.alt;
  model.dataset.view=name;
  if(!room){poster.src='assets/stories/jh-'+name+'.webp';return}
  const pose={...scenes[name],zoom:1};
  if(name==='layers'&&previous===name)pose.az+=Math.round((state.az-pose.az)/(Math.PI*2))*Math.PI*2;
  if(!motion.matches&&(name==='layers')!==(previous==='layers')){
    // Hold the outgoing view over the first frames of the new one.
    const outgoing=document.createElement('canvas');
    outgoing.width=canvas.width;outgoing.height=canvas.height;
    outgoing.getContext('2d').drawImage(canvas,0,0);
    outgoing.className='jh-outgoing';stage.append(outgoing);
    outgoing.animate([{opacity:1},{opacity:0}],{duration:390,easing:'ease-out'}).finished.then(()=>outgoing.remove());
    if(name!=='layers')state={...pose,zoom:.94};
    else state={...scenes.layers,spread:0,zoom:.95,az:pose.az-.2};
  }
  move(pose);
}
for(const button of viewButtons)button.addEventListener('click',()=>selectView(button.dataset.scene));
for(const jump of all('[data-jump]')){
  jump.addEventListener('click',e=>{
    toggleExpanded(e);
    selectView(jump.dataset.jump);
  });
}
tool('light').addEventListener('click',()=>{
  light=!light;
  tool('light').setAttribute('aria-pressed',light);
  requestDraw();
});
tool('home').addEventListener('click',()=>selectView(scene));
function zoom(factor){
  if(!room)return;
  const target=animation?.to||state;
  move({...target,zoom:clamp(target.zoom*factor,.7,2.2)},260);
}
tool('less').addEventListener('click',()=>zoom(1/1.19));
tool('more').addEventListener('click',()=>zoom(1.19));
// Stay on the open side of the cutaway. Its isolated assembly can turn a full revolution.
function turn(angle){
  return scene==='layers'?angle:clamp(angle,-.12,1.88);
}
canvas.addEventListener('keydown',event=>{
  if(!room)return;
  const key=event.key;
  if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','+','=','-','Home'].includes(key))return;
  event.preventDefault();
  if(key==='Home')return selectView(scene);
  if(key.length===1)return zoom(key==='-'?1/1.19:1.19);
  const t=animation?.to||state;
  const horizontal=key==='ArrowLeft'?1:key==='ArrowRight'?-1:0;
  const vertical=key==='ArrowUp'?1:key==='ArrowDown'?-1:0;
  move({...t,az:turn(t.az+horizontal*.18),el:clamp(t.el+vertical*.095,.065,1.38)},170);
});
canvas.addEventListener('pointerdown',e=>{
  if(!room||e.button!==0||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);
  lastPointer=e;canvas.classList.add('is-turning');
});
canvas.addEventListener('pointermove',e=>{
  if(!lastPointer||e.pointerId!==lastPointer.pointerId)return;
  if(animation){
    if(scene==='layers')parts.value=Math.round(state.spread*100);
    animation=null;
  }
  state.az=turn(state.az-(e.clientX-lastPointer.clientX)*3.1/canvas.clientWidth);
  state.el=clamp(state.el+(e.clientY-lastPointer.clientY)*2.1/canvas.clientHeight,.065,1.38);
  lastPointer=e;requestDraw();
});
canvas.addEventListener('lostpointercapture',()=>{
  lastPointer=null;canvas.classList.remove('is-turning');
});
function staticView(){
  room=null;
  model.classList.remove('is-live');
  poster.src='assets/stories/jh-'+scene+'.webp';
}
async function start(){
  if(!window.WebGL2RenderingContext)return;
  try{
    if(!canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'}))return;
    const module=await import('./jay-hamilton-model.js?v=1');
    scenes=module.scenes;
    const serviceArea=await module.createServiceArea(canvas);
    state={...scenes[scene],zoom:1};
    room=serviceArea;
    draw(performance.now());
    model.classList.add('is-live');
  }catch{staticView()}
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();staticView()});
canvas.addEventListener('webglcontextrestored',start);
new ResizeObserver(requestDraw).observe(stage);
start();
