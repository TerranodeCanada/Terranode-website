const story=document.querySelector('.alai');
const el=(selector,root=story)=>root.querySelector(selector);
const all=(selector,root=story)=>Array.from(root.querySelectorAll(selector));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const fade=item=>{if(!reduced.matches)item?.animate?.([{opacity:.2},{opacity:1}],{duration:420,easing:'ease-out'})};
const press=(items,n)=>items.forEach((button,i)=>button.setAttribute('aria-pressed',i===n));
const solo=(items,n)=>items.forEach((panel,i)=>{panel.hidden=i!==n});
const renderChoice=(name,run)=>all('[data-'+name+']').forEach((button,i,items)=>{
 button.onclick=()=>{press(items,i);run(i)};
});
const trace=el('[data-trace]');
trace.onclick=()=>{
 const shown=el('.at-hero').classList.toggle('at-traced');
 trace.setAttribute('aria-pressed',shown);
 el('span',trace).textContent=shown?'Show photo':'Trace façade';
};
const nav=el('.at-nav'), links=all('a',nav), stops=links.map(a=>el(a.hash));
let queued=false;
function scroll(){
 queued=false;
 const top=nav.getBoundingClientRect().bottom;
 const s=stops.findLastIndex(x=>x.getBoundingClientRect().top<top+innerHeight*.25);
 links.forEach((l,i)=>i===Math.max(0,s)?l.setAttribute('aria-current','location'):l.removeAttribute('aria-current'));
 nav.style.setProperty('--ratio',clamp((scrollY-stops[0].offsetTop+top)/(story.offsetHeight-stops[0].offsetTop-innerHeight+top),0,1));
}
function queue(){if(!queued){requestAnimationFrame(scroll);queued=true}}
addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);
const revisions=all('[data-revision]');
function drawing(i){solo(revisions,i);press(all('[data-drawing]'),i);fade(revisions[i])}
renderChoice('drawing',drawing);
const compare=el('.at-match input');
compare.oninput=()=>{
 compare.parentNode.style.setProperty('--pos',compare.value+'%');
 compare.setAttribute('aria-valuetext',compare.value+'% April, '+(100-compare.value)+'% November');
};
compare.oninput();
renderChoice('moment',i=>{
 solo(all('[data-visit]'),i);solo(all('[data-stage-note]'),i);
 const slot=all('[data-visit]')[i];
 el('img',slot).loading='eager';fade(slot);
});
// Original silent footage. Load only the requested film and keep playback intentional.
const theatre=el('.at-theatre'),videos=all('video',theatre),playlist=all('[data-film]');
let opener;
function silence(){videos.forEach(v=>v.pause())}
function watch(key){
 silence();
 const i=videos.findIndex(v=>v.dataset.screen===key);
 const clip=videos[i];press(playlist,i);solo(videos,i);
 el('#at-synopsis').textContent=playlist[i].dataset.summary;
 el('h2',theatre).textContent=playlist[i].firstElementChild.textContent.trim();
 if(!theatre.open)theatre.showModal();
 theatre.scrollTop=0;
 clip.currentTime=0;clip.play().catch(()=>{clip.controls=true});
}
if(theatre.showModal){
 for(const a of all('[data-watch]'))a.onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
   e.preventDefault();opener=a;watch(a.dataset.watch);
 };
 playlist.forEach(b=>b.onclick=()=>watch(b.dataset.film));
 el('.at-close').onclick=()=>theatre.close();
 theatre.onclick=e=>{if(e.target===theatre)theatre.close()};
 theatre.onclose=()=>{silence();opener?.focus({preventScroll:true})};
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
// Keep the site viewer in one consistent order, including when a category is filtered.
const cards=all('.at-grid figure'),filters=all('[data-group]'),toggle=el('[data-all]');
const highlights=['front','atrium','under','canopy','walkout','covered','edge','complete'];
const large=k=>el('a',cards.find(card=>card.dataset.key===k));
function filter(group){
 press(filters,filters.findIndex(b=>b.dataset.group===group));
 cards.forEach(f=>f.hidden=group==='Highlights'?!highlights.includes(f.dataset.key):group!=='All'&&group!==f.dataset.shelf);
 el('[data-count]').textContent=cards.filter(f=>!f.hidden).length+' of '+cards.length+' images';
 toggle.textContent=group==='All'?'Show highlights':'All '+cards.length+' images';
 toggle.setAttribute('aria-expanded',group==='All');
 queue();
}
filters.forEach(b=>b.onclick=()=>filter(b.dataset.group));
toggle.onclick=()=>{
 const g=toggle.getAttribute('aria-expanded')==='true'?'Highlights':'All';
 filter(g);el('#gallery').scrollIntoView({behavior:'instant'});filters[Number(g==='All')].focus({preventScroll:true});
};
all('a[href="#gallery"]').forEach(a=>a.onclick=()=>filter('All'));
filter(location.hash==='#gallery'?'All':'Highlights');
function deepLink(){
 if(location.hash==='#gallery')filter('All');
 if(location.hash.startsWith('#photo-')){
   const c=cards.find(f=>f.id===location.hash.slice(1));
   if(c?.hidden){filter('All');c.scrollIntoView({block:'center',behavior:'instant'})}
 }
}
addEventListener('hashchange',deepLink);
const viewer=document.querySelector('.viewer');
if(viewer?.showModal){
 let returnTo;
 const strip=document.createElement('div');strip.className='at-strip';
 strip.setAttribute('role','group');strip.setAttribute('aria-label','Browse all images');
 viewer.append(strip);
 const bar=cards.map((card,i)=>{
   const a=el('a',card),src=el('img',a),b=document.createElement('button'),p=new Image();
   b.setAttribute('aria-label',a.getAttribute('aria-label'));b.tabIndex=-1;
   p.alt='';p.loading='lazy';p.src=src.srcset.split(',')[0].trim().split(' ')[0];b.append(p);strip.append(b);
   b.onclick=()=>a.click();
   a.addEventListener('click',()=>{if(!viewer.open&&!returnTo)returnTo=a},true);
   return b;
 });
 all('[data-open]').forEach(a=>a.onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
   e.preventDefault();returnTo=a;large(a.dataset.open).click();
 });
 const frame=el('.full-frame',viewer);
 new MutationObserver(()=>{
   const i=cards.findIndex(f=>el('a',f).href===frame.firstChild?.src);
   if(i<0)return;
   press(bar,i);bar.forEach((b,n)=>b.tabIndex=n===i?0:-1);
   strip.scrollLeft=bar[i].offsetLeft-(strip.clientWidth-bar[i].clientWidth)/2;
 }).observe(frame,{childList:true});
 viewer.addEventListener('close',()=>{returnTo?.focus({preventScroll:true});returnTo=null});
}
story.classList.add('at-ready');queue();deepLink();

function onApproach(section,run){
 if(!window.IntersectionObserver)return run();
 const observer=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){observer.disconnect();run()}
 },{rootMargin:'450px 0px'});
 observer.observe(section);
}
function drag(canvas,update,start=()=>{}){
 let pointer;
 canvas.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY];start();
 };
 canvas.onpointermove=e=>{
   if(!pointer||!e.isPrimary)return;
   update((e.clientX-pointer[0])/canvas.clientWidth*3.9,(e.clientY-pointer[1])/canvas.clientHeight*1.91);
   pointer=[e.clientX,e.clientY];
 };
 canvas.onlostpointercapture=canvas.onpointercancel=()=>pointer=null;
 canvas.onkeydown=e=>{
   const ds={ArrowRight:[.13,0],ArrowLeft:[-.13,0],ArrowUp:[0,.11],ArrowDown:[0,-.11]}[e.key];
   if(ds){e.preventDefault();start();update(...ds)}
 };
}
const lab=el('#lift'),board=el('.at-board'),canvas=el('canvas',lab),poster=el('.at-poster');
const cues=[0,.19,.56,.864,1],keys=['original','frame','flying','placed','clad'];
const steps=all('[data-step]'),shots=all('[data-evidence]'),angles=all('[data-angle]');
const scrub=el('.at-scrub input'),play=el('[data-run]'),expand=el('[data-command=full]');
const poses=[[.49,.29,1],[0,.04,1],[.335,-.19,1]];
let progress=.56,stage=2,angle=0,pose=poses[0].slice(),render,animation=0,playing=false,visible=true;
function paint(){
 if(!render)return;
 render(progress,...pose,angle===2);
}
function explain(n){
 stage=n;press(steps,n);solo(shots,n);fade(shots[n]);
 const name=steps[n].textContent;
 if(!render){
   poster.src='assets/stories/alai-model-'+keys[n]+'.webp';
   poster.alt='Three-dimensional garden elevation study. '+name+'.';
 }
}
function move(t){
 progress=clamp(t,0,1);scrub.value=Math.round(progress*1000);
 const n=progress<.10?0:progress<.29?1:progress<.81?2:progress<.931?3:4;
 if(n!==stage)explain(n);
 scrub.setAttribute('aria-valuetext',steps[n].textContent+', '+Math.round(progress*100)+'%');
 paint();
}
function state(isPlaying){
 playing=isPlaying;
 el('span',play).textContent=playing?'Pause':progress===1?'Replay lift':(progress===.56||progress===0)?'Play lift':'Resume';
 el('path',play).setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':'M7 4v16l13-8Z');
}
function stop(){cancelAnimationFrame(animation);state(false)}
function transition(span,update){
 stop();
 if(reduced.matches||!render){update(1);state(false);return}
 const start=performance.now();
 function tick(now){
   const t=clamp((now-start)/span,0,1);update(t*t*(3-2*t));
   if(t!==1)animation=requestAnimationFrame(tick);else state(false);
 }
 animation=requestAnimationFrame(tick);
}
renderChoice('step',n=>{
 const from=progress,to=cues[n];angle=0;press(angles,0);
 const a=pose.slice();
 transition(310+Math.abs(to-from)*1240,u=>{
   pose=a.map((q,i)=>q+(poses[0][i]-q)*u);move(u===1?to:from+(to-from)*u);
 });
});
renderChoice('angle',n=>{
 const a=pose.slice(),from=progress;angle=n;
 transition(720,u=>{
   pose=a.map((q,i)=>q+(poses[n][i]-q)*u);
   if(n===2&&from<.15)move(from+(.55-from)*u);else paint();
 });
});
scrub.oninput=()=>{stop();move(+scrub.value/1000);state(false)};
play.onclick=()=>{
 if(playing)return stop();
 stop();
 const from=progress>=.999||progress===.56?0:progress;
 const now=performance.now();pose=poses[0].slice();angle=0;press(angles,0);state(true);
 function tick(ts){
   if(!playing)return;
   if(document.hidden||!visible){stop();return}
   move(from+Math.max(0,ts-now)/12400);
   if(progress>=1)stop();else animation=requestAnimationFrame(tick);
 }
 animation=requestAnimationFrame(tick);
};
function zoom(mult){pose[2]=clamp(pose[2]*mult,.7,2.6);paint()}
function fullscreen(){
 const open=lab.classList.toggle('at-expanded');
 expand.setAttribute('aria-label',open?'Exit expanded view':'Expand model');
 el('path',expand).setAttribute('d',open?'M5 5l14 14M5 19 19 5':'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
 if(open){lab.setAttribute('role','dialog');lab.setAttribute('aria-modal','true');lab.setAttribute('aria-label','Garden gable study')}
 else{lab.removeAttribute('role');lab.removeAttribute('aria-modal');lab.removeAttribute('aria-label');lab.scrollIntoView({behavior:'instant'})}
 expand.focus({preventScroll:true});paint();
}
expand.onclick=fullscreen;
el('[data-command=reset]').onclick=()=>angles[0].click();
el('[data-command=plus]').onclick=()=>zoom(1.18);el('[data-command=minus]').onclick=()=>zoom(.847);
drag(canvas,(x,y)=>{pose[0]=clamp(pose[0]-x,-1.45,1.45);pose[1]=clamp(pose[1]+y,-.49,1.27);paint()},()=>{if(animation&&!playing)stop()});
canvas.addEventListener('keydown',e=>{
 if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.847:1.18)}
 if(e.key==='Home')angles[0].click();
});
lab.addEventListener('keydown',e=>{
 if(!lab.classList.contains('at-expanded'))return;
 if(e.key==='Escape')fullscreen();
 if(e.key==='Tab'){
   const list=all('canvas,button,input',lab).filter(b=>b.offsetWidth);
   if(e.shiftKey&&e.target===list[0]){e.preventDefault();list.at(-1).focus()}
   else if(!e.shiftKey&&e.target===list.at(-1)){e.preventDefault();list[0].focus()}
 }
});
addEventListener('hashchange',()=>{
 if(location.hash!=='#lift'&&lab.classList.contains('at-expanded'))fullscreen();
});
function still(){
 stop();render=undefined;
 if(lab.classList.contains('at-expanded'))fullscreen();
 lab.classList.remove('at-has-roof');
 poster.hidden=false;canvas.hidden=true;explain(stage);
}
if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting;if(!visible&&playing)stop();
}).observe(board);
onApproach(lab,async()=>{
 try{
  const {makeLift}=await import('./alai-lift.js?v=2');
  render=makeLift(canvas);canvas.hidden=false;paint();poster.hidden=true;
  lab.classList.add('at-has-roof');
  new ResizeObserver(paint).observe(canvas);
  canvas.addEventListener('webglcontextlost',still,{once:true});
 }catch{still()}
});
move(progress);
// A second model reuses Terranode’s stone sample and existing island geometry.
const island=el('.at-island'),ic=el('canvas',island),axo=el('.at-axo'),change=el('[data-axo].text-link');
const light=el('[data-glow]'),layers=el('[data-layers]');
onApproach(island,async()=>{
 function fallback(){
   island.classList.remove('at-has-island');ic.hidden=true;axo.hidden=false;change.hidden=true;
 }
 try{
  const source=new Image();source.src=large('edge').href;
  const [T,model]=await Promise.all([import('./assets/vendor/three-170.js'),import('./markham-island.js?v=1'),source.decode()]);
  const gl=ic.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl)return fallback();
  const draw=model.createIsland(T,ic,gl,source);
  let yaw=.63,pitch=.46,g=1,s=1,frame;
  const refresh=()=>{if(!ic.hidden)draw(yaw,pitch,s,g)};
  function update(){
    cancelAnimationFrame(frame);
    const toG=Number(light.getAttribute('aria-checked')==='true'),toS=Number(layers.getAttribute('aria-checked')==='true');
    const start=performance.now(),a=g,b=s;
    function tick(ts){
      const u=reduced.matches?1:clamp((ts-start)/670,0,1),t=u*u*(3-2*u);
      g=a+(toG-a)*t;s=b+(toS-b)*t;refresh();if(u<1)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  [light,layers].forEach(b=>b.onclick=()=>{b.setAttribute('aria-checked',b.getAttribute('aria-checked')!=='true');update()});
  el('[data-spin]').onclick=()=>{yaw=.63;pitch=.46;refresh()};
  change.onclick=()=>{
    const flat=island.classList.toggle('at-flat');ic.hidden=flat;axo.hidden=!flat;
    el('span',change).textContent=flat?'Back to the 3D island':'See the kitchen drawing';refresh();
  };
  drag(ic,(x,y)=>{yaw-=x;pitch=clamp(pitch+y,.12,1.19);refresh()});
  ic.hidden=false;axo.hidden=true;change.hidden=false;
  refresh();new ResizeObserver(refresh).observe(ic);
  island.classList.add('at-has-island');
  ic.addEventListener('webglcontextlost',fallback,{once:true});
 }catch{fallback()}
});

import {installFlight} from './alai-flight.js?v=2';
installFlight(el('#crane'),reduced);
