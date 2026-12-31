import {studies} from './counter-studies.js?v=5';

const $=(s,el=document)=>el.querySelector(s);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const stories=[...document.querySelectorAll('[data-home-story]')];
const clamp=t=>Math.min(1,Math.max(0,t));
const save=navigator.connection?.saveData;
function load(photo){
  if(photo.dataset.waitSrc){
    photo.loading='eager';
    const hd=photo.previousElementSibling;
    if(hd?.matches('source[data-hd]'))hd.srcset=hd.dataset.hd;
    photo.srcset=photo.dataset.waitSrcset;
    photo.src=photo.dataset.waitSrc;
    delete photo.dataset.waitSrc;
    delete photo.dataset.waitSrcset;
  }
  return photo.decode();
}

// Only the distance the frame actually sticks counts. Approaching the
// photograph from either direction always shows the complete starting view.
const active=new Set(), comparisons=new Map();
let frame=0;
function paint(){
  frame=0;
  const positions=Array.from(active,el=>{
    const item=comparisons.get(el);
    const track=el.getBoundingClientRect(),picture=item.frame.getBoundingClientRect();
    const distance=track.height-picture.height;
    const progress=distance>0?clamp((picture.top-track.top)/distance):1;
    return {el,item,picture,progress};
  });
  for(const {el,item,picture,progress} of positions){
    if(!el.classList.contains('tracked'))continue;
    if(el.dataset.phase && (picture.bottom<=0||picture.top>=innerHeight))delete el.dataset.phase;
    if(el.dataset.phase||!item.ready)continue;
    const t=clamp((progress-.055)/.85);
    item.show(t*t*(3-2*t));
  }
}
function queue(){if(active.size&&!frame)frame=requestAnimationFrame(paint)}
function compare(el){
  const control=$('.house-compare',el),before=$('.house-before',el);
  if(!before||!control)return;
  const range=$('input',control),[site,finished]=control.querySelectorAll('button');
  const after=$('.house-after',el);
  let loaded,previous,failed=false;
  function prepare(){
    if(loaded)return;
    loaded=true;
    // On a slow connection, hold the on-site view until the second photo
    // has decoded. A missing photo falls back to its surviving partner.
    const sitePhoto=load(before).then(()=>el.classList.add('has-build'));
    after.loading='eager';
    Promise.allSettled([sitePhoto,after.decode()]).then(([left,right])=>{
      if(left.status==='rejected'||right.status==='rejected'){
        failed=true;
        el.classList.remove('tracked');
        control.hidden=true;
        show(left.status==='rejected'?1:0);
        return;
      }
      item.ready=true;
      control.hidden=false;
      queue();
    });
  }
  function show(value){
    const position=Math.round(value*10000)/10000;
    if(previous===position)return;
    const percent=Math.round(position*100);
    el.style.setProperty('--reveal',position);
    const changed=Math.round(previous*100)!==percent;
    previous=position;
    if(!changed)return;
    range.value=percent;
    range.setAttribute('aria-valuetext',percent===0?'On site':percent===100?'Finished':percent+'% of the finished view');
    before.setAttribute('aria-hidden',String(percent===100));
    after.setAttribute('aria-hidden',String(percent===0));
  }
  function choose(value,phase){
    prepare();
    el.dataset.phase=phase;
    show(value);
  }
  function configure(){
    if(failed)return;
    const auto=!save&&!motion.matches&&CSS.supports('height:1svh');
    el.classList.toggle('tracked',auto);
    if(!el.dataset.phase)show(auto?0:1);
    if(auto&&active.has(el))prepare();
    if(!auto)control.hidden=false;
    queue();
  }
  const item={frame:$('.house-frame',el),show,prepare,configure,ready:false};
  comparisons.set(el,item);
  configure();
  site.onclick=()=>choose(0,'site');
  finished.onclick=()=>choose(1,'finish');
  range.oninput=()=>choose(range.valueAsNumber/100,'manual');
  range.onpointerdown=range.onkeydown=prepare;
}
stories.forEach(compare);
function approach(el){
  active.add(el);
  el.classList.add('in-range');
  if(el.classList.contains('tracked'))comparisons.get(el).prepare();
  queue();
}
if('IntersectionObserver' in window){
  const watch=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(isIntersecting)approach(target);
      else{
        active.delete(target);
        target.classList.remove('in-range');
        if(target.classList.contains('tracked'))delete target.dataset.phase;
      }
    }
  },{rootMargin:'1100px 0px'});
  for(const el of comparisons.keys())watch.observe(el);
}else for(const el of comparisons.keys())approach(el);
addEventListener('scroll',queue,{passive:true});
addEventListener('resize',queue);
motion.addEventListener('change',()=>comparisons.forEach(item=>item.configure()));

// A lower spread opens its own inspector in place. Keep the cover choice,
// orientation and scroll position intact when the visitor returns to the page.
async function inspect(el){
  const key=el.dataset.homeStory,info=studies[key];
  const dialog=document.createElement('dialog');
  dialog.className='room-inspector home-inspection';
  dialog.setAttribute('aria-label',info.name+' 3D model');
  dialog.innerHTML=`<div class="inspector-head">
    <p class="label">${info.name} <span>/</span> ${info.city}, ON</p>
    <button class="exit-room" type="button" aria-label="Close expanded view" autofocus>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
    <h2 class="room-title" aria-live="polite">${info.views[0]}</h2>
    <div class="maquette"><div class="model-view"><img class="model-still" alt="${info.alt}" src="${info.poster}"></div></div>
    <div data-model-lens hidden></div>`;
  const controls=$('.model-bar').cloneNode(true);
  controls.querySelectorAll('tn-press').forEach(node=>node.replaceWith(...node.childNodes));
  controls.hidden=true;
  $('.maquette',dialog).append(controls);
  const ctrl=new AbortController(),{signal}=ctrl;
  let model,screening,tick=0;
  const draw=time=>{
    tick=0;
    if(signal.aborted)return;
    const pose=screening?.draw(time);
    model?.setProgress(pose?.value??1,time,pose?.stage);
  };
  const request=()=>{if(!tick&&!signal.aborted)tick=requestAnimationFrame(draw)};
  const fallback=()=>{
    if(signal.aborted)return;
    $('.model-still',dialog).hidden=false;
    $('[data-model-lens]',dialog).hidden=true;
    $('.room-title',dialog).textContent=info.views[0];
    ctrl.abort();
  };
  dialog.addEventListener('close',()=>{
    ctrl.abort();cancelAnimationFrame(tick);dialog.remove();
  },{once:true});
  $('.exit-room',dialog).onclick=()=>dialog.close();
  document.body.append(dialog);
  dialog.showModal();
  const shot=$('.hero .slide[data-counter="'+key+'"]');
  try{
    const [{createCounter}]=await Promise.all([import('./counter-view.js?v=12'),load(shot)]);
    if(signal.aborted)return;
    const film=(info.house||info.film==='uxbridge')&&!motion.matches&&!save&&innerHeight>=510;
    model=await createCounter(dialog,()=>1,motion,fallback,shot,request,info,signal,film,
      points=>screening?.place(points));
    if(!model||signal.aborted)return;
    $('[data-model-lens]',dialog).hidden=false;
    request();
    if(film){
      // The lower project can replay the same film without resetting the
      // selected cover, the reading position, or the visitor's history.
      const [{screenTour}]=await Promise.all([import('./uxbridge-screen.js?v=3'),model.firstFrame]);
      if(!signal.aborted)screening=screenTour(dialog,shot,info,motion,request,signal);
    }
  }catch{fallback()}
}
for(const el of stories){
  $('.house-model',el).addEventListener('click',e=>{
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!window.HTMLDialogElement)return;
    e.preventDefault();
    inspect(el);
  });
}
