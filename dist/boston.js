const article=document.querySelector('.bp');
const one=selector=>article.querySelector(selector);
const all=selector=>[...article.querySelectorAll(selector)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const setPressed=(items,selected)=>items.forEach(el=>el.setAttribute('aria-pressed',selected(el)));
const fade=el=>{if(!reduced.matches) el.animate?.([{opacity:.25},{opacity:1}],{duration:360})};
const model=one('.bp-model');
const slides=all('.bp-slide');
const hero=one('.bp-hero');
let active=0, turn=0, start;
async function go(step) {
  const id=++turn;
  active=(active+step+slides.length)%slides.length;
  const target=slides[active], img=target.querySelector('img');
  img.loading='eager';
  try{await img.decode()}catch{}
  if(id!==turn)return;
  slides.forEach(el=>{
    el.getAnimations().forEach(a=>a.cancel());
    el.hidden=el!==target;
  });
  if(!reduced.matches)target.animate([{opacity:.48,transform:'scale(1.018)'},{opacity:1,transform:'scale(1)'}],{duration:670,easing:'ease-out'});
  one('[data-index]').textContent=String(active+1).padStart(2,'0');
  one('.bp-meter').style.setProperty('--meter',((active+1)/slides.length*100)+'%');
  one('.bp-slate').textContent=target.dataset.label;
  setPressed(all("[data-pick]"),b=>+b.dataset.pick===active);
}
all('[data-change]').forEach(button=>button.onclick=()=>go(+button.dataset.change));
hero.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    if(e.target.closest('.bp-slide'))one('[data-change="1"]').focus({preventScroll:true});
    go(e.key==='ArrowRight'?1:-1);
  }
});
hero.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
hero.addEventListener('touchend',e=>{
  if(!start)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.7)go(dx<0?1:-1);
  start=null;
},{passive:true});

const links=all('.bp-index a');
const stops=links.map(link=>one(link.hash));
let queued=false;
function observeScroll(){
  queued=false;
  const top=one('.bp-index').getBoundingClientRect().bottom;
  one(".bp-index").style.setProperty("--read",Math.min(1,Math.max(0,(scrollY-hero.offsetHeight)/(article.offsetHeight-hero.offsetHeight-innerHeight+top))));
  const current=Math.max(0,stops.findLastIndex(s=>s.getBoundingClientRect().top<top+innerHeight*.24));
  links.forEach((a,i)=>i===current?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
  if(!reduced.matches&&scrollY<hero.offsetHeight*1.1)hero.style.setProperty('--bp-scale',1+.064*Math.max(0,scrollY/hero.offsetHeight));
}
const queue=()=>{ if(!queued){queued=true;requestAnimationFrame(observeScroll)} };
addEventListener('scroll',queue,{passive:true});
addEventListener('resize',queue);
observeScroll();

const pins=all('[data-pin]');
pins.forEach(pin=>pin.onclick=()=>{
  const same=b=>b.dataset.pin===pin.dataset.pin;
  setPressed(pins,same);
  one(".bp-notes").dataset.selected=pin.dataset.pin;
  one('[data-note]').textContent=pins.find(b=>same(b)&&b.dataset.copy).dataset.copy;
  fade(one('[data-note]'));
});
const film=one('.bp-film');
const reveal=()=>{one('.bp-cinema').dataset.seen='';film.controls=true};
one('.bp-screen').onclick=()=>{
  reveal();film.focus({preventScroll:true});
  film.play().catch(()=>{film.controls=true});
};
film.addEventListener('play',reveal);
film.controls=false;
article.classList.add('bp-ready');

// Still models preserve the four views on devices without WebGL.
const notes={
  lifted:["Seats up","The cushions tip away from the frame. This position follows the December photograph."],
  row:['Dining row','Two tables meet at a shared back. The open ends face the aisle.'],
  parts:['Exploded view','The seat cushions lift away from the base. The padded backs sit on opposite sides of a central panel.'],
  end:['Side view','Seen from the aisle, the two colours meet at the top of the divider. The seat bases sit below the cushions.']
};
const descriptions={
  lifted:"Two grey cushions tilted up beside the red and ochre backs, with timber visible below.",
  row:'Cutaway of a repeated pair of booths beside two pedestal tables.',
  parts:'Separated cushions, paired upholstered backs and exposed bases of a double booth.',
  end:'Side elevation of the two seats arranged back to back.'
};
let controller, loadTask, openSource=false;
const canvas=one('.bp-model canvas'), poster=one('.bp-poster'), slider=one('.bp-fit input');
const cameras=all('[data-camera]');
function showMode(mode,reset=true){
  model.dataset.mode=mode;
  setPressed(cameras,b=>b.dataset.camera===mode);
  one('[data-part]').textContent=notes[mode][0];
  one('[data-description]').textContent=notes[mode][1];
  if(!controller){
    poster.src='assets/stories/bp-'+mode+'.webp';poster.alt=descriptions[mode];
  } else if(reset)controller.select(mode);
}
cameras.forEach(b=>b.onclick=()=>showMode(b.dataset.camera));
function fallback(){
  controller?.dispose();
  controller=null;
  model.classList.remove('bp-live');
  canvas.hidden=true;poster.hidden=false;showMode(model.dataset.mode);
}
const update=(value,playing)=>{
  const n=Math.round(value*100);
  slider.value=n;
  slider.setAttribute('aria-valuetext',n===100?'Fitted':n===0?'Apart':n+'% fitted');
  one('[data-play] span').textContent=playing?'Pause':n===100?'Play refit':'Fit booth';
  one('[data-play] svg path').setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':'M6 4v16l13-8Z');
};
function startModel(){
  if(loadTask)return;
  loadTask=import('./boston-model.js?v=2').then(({makeStudy})=>{
    canvas.hidden=false;
    controller=makeStudy(canvas,update,reduced,mode=>showMode(mode,false));
    controller.select(model.dataset.mode,true);
    canvas.addEventListener('webglcontextlost',fallback,{once:true});
    poster.hidden=true;
    model.classList.add('bp-live');
  }).catch(fallback);
}
if('IntersectionObserver' in window){
  const watcher=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){watcher.disconnect();startModel()}
  },{rootMargin:'300px'});
  watcher.observe(model);
} else startModel();

const full=one('[data-act=expand]');
function resizeButton(){
  const active=!!document.fullscreenElement||model.classList.contains('bp-zoom');
  full.title=active?'Exit full screen':'Full screen';
  full.setAttribute('aria-label',full.title);
  full.querySelector('path').setAttribute('d',active?'M5 5l14 14M19 5 5 19':'M4 9V4h5M15 4h5v5m0 6v5h-5M9 20H4v-5');
}
document.addEventListener('fullscreenchange',resizeButton);
function popout(){
  model.classList.toggle('bp-zoom');
  resizeButton();
  if(!model.classList.contains('bp-zoom'))full.focus({preventScroll:true});
}
async function expand(){
  if(document.fullscreenElement)return document.exitFullscreen();
  if(model.requestFullscreen&&!model.classList.contains('bp-zoom')){
    try{await model.requestFullscreen();return}catch{}
  }
  popout();
}
model.addEventListener('keydown',e=>{
  if(!model.classList.contains('bp-zoom'))return;
  if(e.key==='Escape'){e.preventDefault();popout()}
  if(e.key==='Tab'){
    const controls=all('.bp-model :is(button,input,canvas)').filter(b=>b.offsetWidth);
    const last=controls.at(-1);
    if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();last.focus()}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();controls[0].focus()}
  }
});

all('[data-act]').forEach(b=>b.onclick=()=>{
  const tool=b.dataset.act;
  if(tool==='expand')expand();
  else if(tool==='reset')controller?.select(model.dataset.mode);
  else controller?.zoom(tool==='plus'?1.13:1/1.13);
});
slider.addEventListener('input',()=>controller?.scrub(+slider.value/100));
one('[data-play]').onclick=()=>controller?.play();
const viewer=document.querySelector('dialog.viewer');
one('[data-source]').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();
  if(model.classList.contains('bp-zoom'))popout();
  const ref=model.dataset.mode==='row'?slides[0].querySelector('a'):one('.bp-annotated a');
  openSource=true;
  ref.click();
};
viewer?.addEventListener('close',()=>{
  if(openSource){one('[data-source]').focus({preventScroll:true})}
});

// Compare the same line of booths at different times. Each image keeps
// its native perspective. The frame simply reveals more of one or the other.
const boundary=one('.bp-split input');
const at=all('[data-at]');
function compare(value){
  boundary.value=value;
  boundary.parentNode.style.setProperty('--cut',value+'%');
  boundary.setAttribute('aria-valuetext',value+'% overnight, '+(100-value)+'% daylight');
  setPressed(at,b=>+b.dataset.at===value);
}
boundary.oninput=()=>compare(+boundary.value);
at.forEach(b=>b.onclick=()=>compare(+b.dataset.at));
compare(+boundary.value);
all('[data-pick]').forEach(button=>button.onclick=()=>go(+button.dataset.pick-active));

const visions=all('[data-vision]'), rush=all('[data-rush]');
rush.forEach((button,i)=>button.onclick=()=>{
  visions.forEach((el,j)=>el.hidden=i!==j);
  one('.bp-vision h2').innerHTML=i?'Before <em>service.</em>':'The dinner <em>rush.</em>';
  setPressed(rush,b=>b===button);
  fade(visions[i]);
});

const movie=one('.bp-movie'), clip=movie.querySelector('video');
all('[data-watch]').forEach(trigger=>trigger.onclick=e=>{
  if(!movie.showModal||e.metaKey||e.ctrlKey)return;
  e.preventDefault();
  movie.showModal();
  film.pause();
  clip.currentTime=0;
  clip.play().catch(()=>{clip.controls=true});
});
movie.querySelector('button').onclick=()=>movie.close();
movie.addEventListener('close',()=>clip.pause());
movie.addEventListener('click',e=>{if(e.target===movie) movie.close()});
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting&&!film.paused)film.pause();
}).observe(film);

const frames=all('[data-gallery-key]'), selectors=all('[data-filter-group]');
const showAll=one('[data-all]');
const picks=new Set(['dining','bar','lift','centre','mask','line','red','sky']);
let expanded=false;
function filter(group,expand=false){
  expanded=expand;
  const allGroups=group===-1;
  setPressed(selectors,b=>expand&&+b.dataset.filterGroup===group);
  frames.forEach(f=>f.hidden=allGroups?!expand&&!picks.has(f.dataset.galleryKey):+f.dataset.set!==group);
  const count=frames.filter(f=>!f.hidden).length;
  one('[data-shown]').textContent=count+' of '+frames.length+' images';
  showAll.hidden=!allGroups;
  showAll.textContent=expand?'Show highlights  −':'View all '+frames.length+' images  +';
  showAll.setAttribute('aria-expanded',String(expand));
  queue();
}
selectors.forEach(b=>b.onclick=()=>filter(+b.dataset.filterGroup,true));
showAll.onclick=()=>{
  filter(-1,!expanded);
  if(expanded)frames[2].querySelector('a').focus({preventScroll:true});
  one('#photographs').scrollIntoView({behavior:'instant'});
};
all('.bp-collection,.bp-index [href="#photographs"]').forEach(a=>a.onclick=()=>filter(-1,true));
filter(-1,location.hash==='#photographs');

// All references open the same numbered sequence as the contact sheet.
if(viewer?.showModal){
  let sourceLink;
  const thumbRail=document.createElement('div');
  thumbRail.className='bp-light-strip';
  thumbRail.setAttribute('role','group');
  thumbRail.setAttribute('aria-label','All project images');
  viewer.append(thumbRail);
  const thumbnails=frames.map(frame=>{
    const a=frame.querySelector('a'), thumbnail=document.createElement('button');
    const copy=new Image();
    copy.loading='lazy';copy.alt='';
    copy.src=a.querySelector('img').srcset.split(',').map(v=>v.trim().split(' ')).find(([,width])=>parseFloat(width)>=260)[0];
    thumbnail.append(copy);
    thumbnail.setAttribute('aria-label',a.getAttribute('aria-label'));
    thumbnail.onclick=()=>a.click();
    thumbRail.append(thumbnail);
    return thumbnail;
  });
  all('[data-open]').forEach(a=>a.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    const master=frames.find(f=>f.dataset.galleryKey===a.dataset.open);
    if(!master)return;
    e.preventDefault();
    sourceLink=a;
    master.querySelector('a').click();
  });
  const frame=viewer.querySelector('.full-frame');
  new MutationObserver(()=>{
    if(!frame.firstChild)return;
    const i=frames.findIndex(f=>f.querySelector('a').href===frame.firstChild.src);
    if(i<0)return;
    thumbnails.forEach((b,j)=>{
      b.tabIndex=i===j?0:-1;
      b.setAttribute('aria-pressed',String(i===j));
    });
    const b=thumbnails[i];
    thumbRail.scrollLeft=b.offsetLeft-(thumbRail.clientWidth-b.clientWidth)/2;
  }).observe(frame,{childList:true});
  viewer.addEventListener('close',()=>{
    if(!openSource && sourceLink?.getClientRects().length)sourceLink.focus({preventScroll:true});
    openSource=false;sourceLink=null;
  });
}

// Room, plan and site photograph always describe the same selected position.
const studio=one('.bp-room'), scene=one('.bp-room-view canvas');
const maquette=one('.bp-maquette'), light=one('[data-light]'), lens=one('.bp-stage-keys');
const boxes=all('[data-station-id]'), styles=all('[data-style]'), pairs=all('[data-pair]');
let room,night=false;
function station(index,animate=true){
  studio.dataset.station=index;
  setPressed(boxes,b=>+b.dataset.stationId===index);
  pairs.forEach((p,i)=>p.hidden=i!==index);
  if(animate)fade(pairs[index]);
  if(room)room.fly(index,!animate);
  else{
    maquette.src='assets/stories/bp-view-'+index+'.webp';
    maquette.alt='Illustrative 3D study of the dining room. '+boxes[index].textContent+'.';
  }
}
boxes.forEach(b=>b.onclick=()=>station(+b.dataset.stationId));
function showStyle(name){
  studio.dataset.style=name;
  setPressed(styles,b=>b.dataset.style===name);
  const asPlan=name==='plan';
  light.hidden=lens.hidden=asPlan||!room;
  if(!asPlan)room?.resize();
}
styles.forEach(b=>b.onclick=()=>showStyle(b.dataset.style));
showStyle('model');
light.onclick=()=>{
  night=!night;
  light.querySelector('span').textContent=night?'Daylight':'Evening';
  light.setAttribute('aria-label',night?'Daylight':'Evening light');
  light.setAttribute('aria-pressed',String(night));
  room?.light(night);
};
all('[data-lens]').forEach(b=>b.onclick=()=>{
  const action=b.dataset.lens;
  if(action==='reset')room?.fly(+studio.dataset.station);
  else room?.zoom(action==='plus'?1.17:1/1.17);
});
function stillRoom(){
  room?.destroy();
  room=null;
  maquette.hidden=false;scene.hidden=true;light.hidden=lens.hidden=true;
  station(+studio.dataset.station,false);
}
async function startRoom(){
  try{
    const {roomStudy}=await import('./boston-room.js?v=2');
    scene.hidden=false;
    room=roomStudy(scene,reduced);
    scene.addEventListener('webglcontextlost',stillRoom,{once:true});
    station(+studio.dataset.station,false);
    maquette.hidden=true;
    showStyle(studio.dataset.style);
  }catch{stillRoom()}
}
if('IntersectionObserver' in window){
  const monitor=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){monitor.disconnect();startRoom()}
  },{rootMargin:'230px'});
  monitor.observe(studio);
}else startRoom();
