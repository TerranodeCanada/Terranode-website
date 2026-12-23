// Native scrolling and playback use the same clock. Only one WebGL canvas is
// active in the film and its dialog. Keep hi-res posters until the first draw.
import {rooms} from './dining-views.js';
const root=document.querySelector('.fj');
const $=(q,node=root)=>node.querySelector(q), all=(q,node=root)=>Array.from(node.querySelectorAll(q));
const id=root.dataset.folio,jj=id==='jj',track=$('.fj-track'),screen=$('.fj-screen'),studio=$('.fj-engine'),dialog=$('.fj-explorer');
const grid=$('.fj-grid'),go=$('.fj-go'),counter=$('.fj-count b'),direct=$('[data-direct]'),focus=$('[data-focus]');
const frames=all('.fj-cut').map(el=>({el,...el.dataset,words:$('.fj-words',el),levels:all('.fj-exposure',el),pic:$('.fj-img',el),inset:$('.fj-detail',el)}));
const tabs=all('.fj-bar nav button'),segments=all('.fj-progress button'),N=frames.length;
const last=N-1,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let index=-1,progress=0,unit=0,edge=0,raf=0,running=false,clock=0,time=0,engine,lib,preparing,invalid=false;
const mount=$('.fj-mount'),reference=$('.fj-reference'),ref=$('.fj-ref'),views=all('.fj-tabs button'),range=$('.fj-controls input');
const canvas=document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
svg.classList.add('fj-vector');
svg.innerHTML='<path class="fj-halo" pathLength="1"/><path pathLength="1"/><circle r="4"/><circle r="4"/>';
const draft=document.createElementNS(svg.namespaceURI,'svg');
draft.classList.add('fj-draft');
draft.innerHTML='<g></g>';
const sheet=draft.firstElementChild;
const branch=document.createElementNS(svg.namespaceURI,'path');
branch.setAttribute('class','fj-branch');branch.setAttribute('pathLength','1');
svg.prepend(branch);
const markers=document.createElement('div');markers.className='fj-marker';
markers.innerHTML='<span></span><span></span><span></span>';
const tags=[...markers.children],paths=all('path:not(.fj-branch)',svg),dots=all('circle',svg);
// Route overlays and measured segments use world positions, so they stay
// aligned while the camera orbits or the user changes the viewport.
const study=rooms[id];
const marks=study?{...study.marks,plan:[study.route,...study.marks.plan.slice(1)]}:jj?{
 plan:[[[62.4,.3,23.8],[53,.3,23.8],[45.7,.3,17.6],[45.7,.3,6.85],[20,.3,6.85]],['Entry',55,24],['Order',45.7,15],['Pickup',20,6.8]],
 room:[null,['Dining',51.7,29,2.8,'loose'],['Cold rooms',34.5,25.6,6.3,'cold'],['Prep',29,13.5,6.8,'pass']],
 order:[[[41.52,2.94,9.72],[41.52,2.94,21.22]],['11′ 6″',41.58,15.45,3]],
 line:[[[20.83,7.43,9.62],[41.17,7.43,9.62],[41.17,7.43,21.22]],['20′ 4″',30.1,9.6,7.5]],
 prep:[[[21,3.12,9.45],[37+8/12,3.12,9.45]],['16′ 8″',29.17,9.45,3.12]],
 kitchen:[null,['Wash-up',14.1,28,3.55],['Cooler',31.65,25,3.4],['Freezer',38,25,3.6]],
 pickup:[null,['Pickup',16.41,2.76,5.4,'signs']],front:[[[63.4,23.16,4.94],[63.4,23.16,29.06]],['24′ 1½″',63.4,17,23.16]],dining:[null]
}:{
 plan:[[[2,0,4.9],[6,0,8],[6,0,16.53],[29.63,0,16.53]],['Window seats',21,2.4],['Order',14,16.5],['Prep',25,33.6]],
 room:[null,['Dining',19,7,3.33,'loose'],['Kitchen',27,24,6,'mill'],['Prep',19,33,5,'cold']],
 ledge:[[[9+8/12,3,14.54],[31+7/12,3,14.54]],['21′ 11″',20.63,14.54,3]],
 order:[[[9.5,3.5,18.75],[35.99,3.5,18.75]],['26′ 6½″',22.7,18.75,3.51]],
 prep:[null,['Griddle',33.61,27.03,3.22,'mill'],['Hood',33.6,27.21,7.65,'mill']],
 dining:[null,['Window booths',21,2.3,3.1,'booths'],['Shared table',28.6,11.1,3.56,'stools']],
 kitchen:[null,['Prep',22,33,3],['Wash-up',26,45,3]],slab:[null]
};
function blueprint(holder,pose){
 const w=holder.clientWidth,h=holder.clientHeight;
 const amount=pose.key==='plan'&&pose.tilt>1.566?1-(pose.reveal??1):0;
 if(amount<.002){
   draft.style.display='none';
   canvas.style.clipPath='';
   return
 }
 if(!sheet.firstElementChild)sheet.innerHTML=engine.drawing;
 const [x,z]=engine.project(0,0,0),[u,v]=engine.project(1,0,0),[a,b]=engine.project(0,0,1);
 sheet.setAttribute('transform','matrix('+[(u-x)*w,(v-z)*h,(a-x)*w,(b-z)*h,x*w,z*h].map(n=>n/100).join(' ')+')');
 draft.style.display='block';
 draft.style.clipPath='inset(0 '+(100-amount*100)+'% 0 0)';
 canvas.style.clipPath='inset(0 0 0 '+amount*100+'%)';
}
function ink(holder,pose,t=1){
 const [path,...labels]=marks[pose.key]||[null],plan=pose.key==='plan';
 const layer=({ceiling:'band',line:id==='atithi'?'pass':'band',ledge:'cap',order:'mill',prep:'pass',front:'canopy'})[pose.key];
 const show=!!path&&t>.04,dy=path?engine.offset(layer):0;
 svg.style.display=show?'block':'none';markers.style.opacity=clamp((t-.19)*2.9);
 const w=holder.clientWidth,h=holder.clientHeight;
 const project=(x,y,z)=>engine.project(x,y+dy,z).map((v,i)=>v*(i?h:w)/100);
 if(show){
  branch.style.display=plan&&id==='pp'?'':'none';
  if(plan&&id==='pp'){
   branch.setAttribute('d','M'+[[6,0,8],[9,0,5.79],[28.1,0,5.79]].map(q=>project(...q).join(' ')).join('L'));
   branch.setAttribute('stroke-dasharray','1');branch.setAttribute('stroke-dashoffset',1-t)
  }
  const points=path.map(q=>project(...q));
  const d=points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
  paths.forEach(p=>{p.setAttribute('d',d);p.setAttribute('stroke-dasharray','1');p.setAttribute('stroke-dashoffset',1-t)});
  dots.forEach((p,i)=>{
    const [x,y]=i?points.at(-1):points[0];p.setAttribute('cx',x);p.setAttribute('cy',y);p.style.opacity=i&&t<.95?0:1
  })
 }
 const placed=[];
 tags.forEach((tag,i)=>{
   const item=labels[i];
   tag.hidden=!item;if(!item)return;
   const [title,x,z,y=.32,group]=item,[left,top]=project(x,y+(group?engine.offset(group):0),z);
   if(tag.textContent!==title)tag.textContent=title;
   const tw=tag.offsetWidth/2+3,th=tag.offsetHeight/2+3;
   const l=clamp(left,tw,w-tw),v=clamp(top-(path&&!plan?19:0),th,h-th);
   tag.hidden=left<0||left>w||top<0||top>h||placed.some(([a,b,c])=>Math.abs(a-l)<c+tw&&Math.abs(b-v)<th*2);
   if(!tag.hidden){placed.push([l,v,tw]);tag.style.left=l+'px';tag.style.top=v+'px'}
 });
}
function paint(holder,pose,t=1){
 if(!engine||!holder.clientWidth)return;
 if(canvas.parentNode!==holder)holder.append(canvas,draft,svg,markers);
 engine.draw(pose);blueprint(holder,pose);ink(holder,pose,t);
 root.classList.add('fj-webgl');
}
function unavailable(){
 invalid=true;engine=null;canvas.remove();draft.remove();svg.remove();markers.remove();
 root.classList.remove('fj-webgl');dialog.classList.add('fj-flat');
 load(frames[index]);load(frames[index+1]);
 if(dialog.open)poster()
}
canvas.addEventListener('webglcontextlost',unavailable);
async function prepare(manual=false){
 if(engine||invalid||preparing||(!manual&&(reduced.matches||navigator.connection?.saveData)))return;
 preparing=true;
 try{
  lib=await import('./fitout-view.js');
  engine=await lib.build(canvas,id);
  if(dialog.open)select(selected,true);
  else request()
 }catch(e){console.warn('3D study unavailable',e);unavailable()}
}
const above=()=>track.getBoundingClientRect().top+scrollY-edge;
function measure(){
 const prior=unit;
 edge=parseFloat(getComputedStyle(screen).top)||0;
 unit=clamp(screen.clientHeight*.8,360,850);
 track.style.setProperty('--travel',Math.round(unit*(last+.55))+'px');
 // Retain the current shot on rotation or when resizing a preview.
 if(prior&&unit!==prior&&progress>0&&progress<last+.55)
  scrollTo({top:above()+unit*progress,behavior:'instant'});
 if(index>=0){load(frames[index]);load(frames[index+1])}
 for(const f of frames)if(f.lens){
  const gap=f.words.offsetTop-screen.clientHeight*.11-17;
  f.board=gap>80?gap+'px':'37%';
  $('.fj-fallback',f.el).style.setProperty('--board',f.board);
 }
 request()
}
function load(f){
 if(!f)return;
 for(const img of all('img',f.el)){
   if(f.lens&&engine)continue;
   if(img.closest('.fj-reverse')&&!matchMedia('(min-width:801px) and (orientation:landscape)').matches)continue;
   img.loading='eager';
   if(img.dataset.waitSrc&&!img.hasAttribute('srcset')){img.srcset=img.dataset.waitSrcset;img.src=img.dataset.waitSrc}
 }
}
function clip(f,t){
 if(!f.film||reduced.matches||navigator.connection?.saveData)return;
 if(!f.video){
  const v=document.createElement('video');f.video=v;v.muted=true;v.playsInline=true;v.preload='auto';
  v.style.opacity=0;v.src=f.film;
  v.addEventListener('loadeddata',()=>{v.style.opacity=1;request()});
  v.addEventListener('seeked',()=>{if(v.dataset.aim)seek(v,Number(v.dataset.aim))});
  f.pic.append(v)
 }
 if(f.video.readyState>=1)seek(f.video,clamp(t+.1)*Math.max(.01,f.video.duration-.06))
}
function seek(v,value){
 v.dataset.aim=value;
 if(!v.seeking&&Math.abs(v.currentTime-value)>.055)v.currentTime=value
}
function activate(i){
 index=i;
 const f=frames[i];load(f);load(frames[i+1]);load(frames[i-1]);
 if(i>=1)prepare();
 root.classList.toggle('fj-paper',!!f.lens&&f.lens!=='walk');
 counter.textContent=String(i+1).padStart(2,'0');
 for(const [n,node] of tabs.entries())n===Number(f.group)?node.setAttribute('aria-current','step'):node.removeAttribute('aria-current');
 for(const [n,node] of segments.entries())n===i?node.setAttribute('aria-current','step'):node.removeAttribute('aria-current');
 $('[data-step="-1"]').disabled=i===0;
 $('span',direct).textContent=i===0?'Scroll to begin':i===last?'View gallery':f.label;
 $('span',focus).textContent=f.lens?'Inspect model':f.film?'Watch clip':'View image';
}
const moving=f=>f?.lens;
function poseAt(f,t){
 const a=lib.shot(id,f.lens,clamp(t));
 if(f.lens==='walk')a.walk=reduced.matches?.5:ease((t+.06)/.81);
 if(!reduced.matches&&f.act==='lightup'){
   a.detail=ease((t+.05)/.64);
   a.angle=-.175+.33*a.detail;a.tilt=-.32+.158*a.detail
 }
 if(!reduced.matches&&f.act==='turn')a.spread=.34*(1-ease((t+.02)/.52));
 if(!reduced.matches&&f.act==='lift'&&id==='brampton')a.detail=ease((t+.07)/.67);
 if(f.lens==='plan')a.reveal=reduced.matches?.5:ease((t-.04)/.56);
 if(!reduced.matches&&f.act==='build')a.spread=study ? .64*Math.sin(Math.PI*ease((t+.04)/.69)):.74*(1-ease((t-.065)/.5));
 if(!reduced.matches&&f.lens==='light'){
   a.detail=ease((t+.08)/.65);
   if(id==='atithi')a.angle=.79+.74*a.detail
 }
 if(!reduced.matches&&f.act==='furnish')a.furnished=clamp((t+.05)/.62);
 if(!reduced.matches&&f.act==='lift'&&id!=='brampton')a.spread=(study ? .57:.82)*Math.sin(Math.PI*ease((t+.04)/.75));
 return a
}
function draw(p){
 progress=p;
 const base=Math.min(last,Math.floor(p)),blend=base===last?0:reduced.matches?+(p-base>.84):ease((p-base-.64)/.36);
 const i=blend<.5?base:base+1,next=frames[base+1],first=frames[base];
 if(index!==i)activate(i);
 const match=moving(first)&&moving(next);
 const a=first.lens?1-blend:0,b=next?.lens?blend:0;
 const light=a+b;
 const inside=first.lens==='walk'||next?.lens==='walk';
 studio.classList.toggle('is-walk',inside);
 grid.style.opacity=inside?0:light;studio.style.opacity=engine?light:0;
 for(const [n,item] of frames.entries()){
   const visible=n===base&&blend<1||n===base+1&&blend>0;
   if(visible!==item.live){
     item.el.classList.toggle('fj-active',visible);item.live=visible;
   }
   if(!visible)continue;
   const x=p-n;
   const opacity=n===base?1-blend:blend;
   item.el.style.opacity=!item.lens&&n===base&&!light?1:opacity;
   item.words.style.opacity=clamp((opacity-.41)*1.9);
   if(!reduced.matches){
     item.words.style.translate='0 '+(n===base?-23*blend:25*(1-blend))+'px';
     if(item.pic)item.pic.style.transform='scale('+(1.013+clamp(x+.29)*.057)+')';
     if(item.inset)item.inset.style.translate='0 '+((.36-x)*21)+'px'
   }
   item.current=item.snap;
   for(const [j,layer] of item.levels.entries()){
     const exposure=reduced.matches?1:item.act==='ignite'?ease((x-.25)/.145):ease((x-.085-j*.3)/.226);
     layer.style.opacity=exposure;
     if(exposure>.5)item.current=$('img',layer).dataset.frame
   }
   if(item.film)clip(item,clamp((x+.1)/.89));
 }
 if(light){
   const cur=first.lens&&(!next?.lens||blend<.5)?first:next;
   studio.style.setProperty('--board',cur.board);
   if(engine&&!dialog.open){
     const t=reduced.matches?.5:p-Number(cur.index);
     let pose=poseAt(cur,t);
     if(match&&blend>0&&blend<1)pose=lib.tween(poseAt(first,p-base),poseAt(next,p-base-1),blend);
     paint(studio,pose,reduced.matches?1:ease((t+.05)/.37)*(1-ease((t-.64)/.22)));
   }
 }
 segments.forEach((el,n)=>el.style.setProperty('--p',clamp((p-n+.07)/(n===last?.52:1))));
}
function tick(now){
 raf=0;if(dialog.open)return;
 if(running){
  time+=Math.max(0,Math.min(110,now-clock))/5550;
  clock=now;window.scrollTo({top:above()+Math.min(last+.5,time)*unit,behavior:'instant'});
  if(time>=last+.5)play(false)
 }
 draw(clamp((scrollY-above())/unit,0,last+.55));
 if(running)request();
}
function request(){if(!raf)raf=requestAnimationFrame(tick)}
function play(yes){
 if(yes===running)return;
 running=yes;go.setAttribute('aria-pressed',String(yes));go.setAttribute('aria-label',yes?'Pause story':'Play story');
 if(yes){time=Math.max(0,(scrollY-above())/unit);if(time>last+.25)time=0;clock=performance.now();request()}
}
function jump(i){
 play(false);
 if(i>last){$('#gallery').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});return}
 i=clamp(i,0,last);load(frames[i]);
 if(i>1)prepare();
 const near=Math.abs(index-i)<=1;
 const top=above()+unit*(i===0?0:i+.29);
 scrollTo({top,behavior:near&&!reduced.matches?'smooth':'instant'});
 request();
}
go.onclick=()=>play(!running);
direct.onclick=()=>jump(index+1);
for(const el of all('[data-jump]'))el.onclick=()=>jump(+el.dataset.jump);
for(const el of all('[data-step]'))el.onclick=()=>jump(index+Number(el.dataset.step));
for(const event of ['wheel','touchstart','keydown'])window.addEventListener(event,e=>{if(event==='wheel'||!e.target.closest?.('.fj-go'))play(false)},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)});
$('.fj-library').onclick=()=>play(false);
function enlarge(key){
 play(false);
 const fig=document.getElementById('photo-'+key),opener=document.activeElement;
 if(!fig)return;
 const film=$('video',fig);
 if(film){
  const movie=document.createElement('dialog');
  movie.className='fj-video';movie.setAttribute('aria-label',id==='brampton'?'Brampton site film':'Windsor site film');
  const close=$('[data-dismiss]').cloneNode(true);
  close.setAttribute('aria-label','Close film');close.title='Close film';close.onclick=()=>movie.close();
  const media=film.cloneNode(false);media.hidden=false;media.controls=true;media.muted=true;media.playsInline=true;
  movie.append(media,close);document.body.append(movie);
  movie.onclose=()=>{media.pause();movie.remove()};movie.showModal();media.play().catch(()=>{});return;
 }
 $('a[data-large]',fig)?.click();
 const viewer=document.querySelector('dialog.viewer[open]');
 viewer?.addEventListener('close',()=>opener?.focus({preventScroll:true}),{once:true});
}
for(const link of all('[data-enlarge]'))link.addEventListener('click',e=>{
 if(link.hasAttribute('data-large')&&!link.parentNode.querySelector('video'))return;
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();e.stopImmediatePropagation();enlarge(link.dataset.enlarge)
},true);
$('[data-more]').onclick=e=>{
 const el=e.currentTarget;el.setAttribute('aria-expanded','true');el.nextElementSibling.hidden=false;
 $('a',el.nextElementSibling).focus({preventScroll:true})
};

// Inspection stays local to this page. Reparent the canvas, never the scroll track.
let selected=views[0],pose,rotate=0,priorOpener;
const still=document.createElement('img');
mount.append(still);
function poster(){
 const key=selected.dataset.lens;
 still.alt=selected.dataset.text;
 still.src='assets/stories/folio-'+id+'-'+key+'.webp';
 still.hidden=false
}
function source(on){
 dialog.classList.toggle('fj-source',on);mount.hidden=on;reference.hidden=!on;
 ref.setAttribute('aria-pressed',String(on));$('span',ref).textContent=on?'3D view':id==='brampton'&&selected?.dataset.lens==='kitchen'?'Kitchen view':'Site view';
 if(!on)return;
 const figure=document.getElementById('photo-'+selected.dataset.photo);
 reference.src=$('a[data-large]',figure).href;reference.alt=$('img',figure).alt;
 const medium=$('.fj-tiles [data-enlarge="'+selected.dataset.photo+'"] span')?.textContent;
 $('.fj-legend .fj-label').textContent=medium||'Site record';
 $('.fj-legend h2').textContent=reference.alt
}
function chooseLabel(){
 $('.fj-legend .fj-label').textContent=selected.dataset.sheet;
 $('.fj-legend h2').textContent=selected.dataset.text
}
function renderInspect(){
 if(engine&&dialog.open&&!mount.hidden&&pose){paint(mount,pose);still.hidden=true}
}
function easeTo(dest,instant){
 cancelAnimationFrame(rotate);
 if(instant||!pose||reduced.matches||dest.key==='walk'||pose.key==='walk'){pose=dest;renderInspect();return}
 const prev=pose,start=performance.now();
 function frame(now){
   const p=clamp((now-start)/610);
   pose=p===1?dest:lib.tween(prev,dest,ease(p));
   renderInspect();if(p<1)rotate=requestAnimationFrame(frame)
 }
 rotate=requestAnimationFrame(frame)
}
function select(button,fast=false){
 selected=button;source(false);chooseLabel();
 views.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
 const key=button.dataset.lens;
 const plan=key==='plan',walk=key==='walk',label=range.closest('label');
 label.firstChild.textContent=walk?'Start ':plan?'Drawing ':'Assembled ';
 label.lastChild.textContent=walk?' Aisle':plan?' Model':' Layers';
 range.setAttribute('aria-label',walk?'Move along the aisle':plan?'Reveal model over drawing':'Separate model layers');
 range.value=(walk||plan)?50:0;
 range.disabled=key==='slab';
 range.closest('label').style.visibility=range.disabled?'hidden':'';
 if(!engine){dialog.classList.add('fj-flat');poster();return}
 dialog.classList.remove('fj-flat');
 const dest=lib.shot(id,key);
 if(key==='slab')dest.stage=0;
 if(plan)dest.reveal=.5;
 easeTo(dest,fast);
}
function inspect(lens,opener){
 play(false);priorOpener=opener;
 dialog.showModal();select(views.find(b=>b.dataset.lens===lens)||views[0],true);
 prepare(true);
}
focus.onclick=()=>{
 const f=frames[index];
 if(f.lens)return inspect(f.lens,focus);
 const portrait=matchMedia('(orientation:portrait)').matches&&$('picture[data-portrait]',f.el);
 enlarge(portrait?portrait.dataset.portrait:f.current||f.snap)
};
all('[data-launch]').forEach(button=>button.onclick=()=>inspect(button.closest('.fj-track')?frames[index].lens:'room',button));
views.forEach(button=>button.onclick=()=>select(button));
$('[data-dismiss]').onclick=()=>dialog.close();
dialog.onclose=()=>{
 cancelAnimationFrame(rotate);pose=null;source(false);
 if(engine)studio.append(canvas,draft,svg,markers);
 priorOpener?.focus({preventScroll:true});request()
};
ref.onclick=()=>{
 const on=reference.hidden;source(on);
 if(!on){chooseLabel();renderInspect()}
};
range.oninput=()=>{
 if(!pose)return;
 cancelAnimationFrame(rotate);
 if(pose.key==='plan'){
   pose.reveal=Number(range.value)/100;
   pose.tilt=Math.PI/2
 }else if(pose.key==='walk')pose.walk=Number(range.value)/100;
 else {
   pose.spread=Number(range.value)/100;
   if(id==='atithi'&&pose.key==='light')pose.angle=1.34-.58*pose.spread
 }
 renderInspect()
};
$('[data-reset]').onclick=()=>select(selected);
function change(angle=0,tilt=0,zoom=1){
 if(!pose)return;
 cancelAnimationFrame(rotate);
 pose.angle+=angle;
 pose.tilt=pose.key==='walk'?clamp(pose.tilt+tilt,-.72,.72):pose.key==='plan'&&pose.reveal<1?Math.PI/2:clamp(pose.tilt+tilt,id==='brampton'&&pose.key==='order'?-.44:.12,Math.PI/2);
 pose.zoom=clamp(pose.zoom*zoom,.58,3.35);renderInspect()
}
for(const el of all('.fj-buttons [data-zoom]'))el.onclick=()=>change(0,0,Number(el.dataset.zoom)===1?1.18:1/1.18);
const touches=new Map();
mount.onpointerdown=e=>{
 if(!pose)return;
 mount.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)
};
mount.onpointermove=e=>{
 const prev=touches.get(e.pointerId);if(!prev||!pose)return;
 touches.set(e.pointerId,e);
 if(touches.size>1){
   const other=[...touches.values()].find(v=>v!==e);
   const distance=p=>Math.max(2,Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY));
   change(0,0,distance(e)/distance(prev));return;
 }
 change((prev.clientX-e.clientX)*4.9/mount.clientWidth,(e.clientY-prev.clientY)*2.3/mount.clientHeight)
};
mount.onlostpointercapture=mount.onpointercancel=mount.onpointerup=e=>touches.delete(e.pointerId);
mount.onkeydown=e=>{
 const binds={ArrowLeft:[-.16],ArrowRight:[.16],ArrowUp:[0,.12],ArrowDown:[0,-.12],'+':[0,0,1.12],'=':[0,0,1.12],'-':[0,0,1/1.12]};
 if(e.key==='Home'){e.preventDefault();select(selected)}
 else if(binds[e.key]){e.preventDefault();change(...binds[e.key])}
};
screen.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();jump(index+(e.key==='ArrowRight'?1:-1))
};
const file=$('.fj-record');
function hash(){
 const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));
 if(!el)return;
 if(el.matches('.fj-cut'))jump(+el.dataset.index);
 if(file&&(el===file||file.contains(el))){file.open=true;el.scrollIntoView()}
 if(study&&el.matches('.fj-tiles figure')){
   if(el.parentNode.hidden)$('[data-more]').click();
   el.scrollIntoView({block:'center'})
 }
}
addEventListener('hashchange',hash);
addEventListener('resize',()=>{measure();renderInspect()});
addEventListener('scroll',request,{passive:true});
addEventListener('pageshow',measure);
reduced.addEventListener('change',()=>{play(false);request()});
root.classList.add('fj-live');
measure();draw(clamp((scrollY-above())/unit,0,last+.55));
document.fonts.ready.then(()=>{measure();hash()});
new ResizeObserver(()=>{measure();renderInspect()}).observe(screen);
if('requestIdleCallback' in window)requestIdleCallback(()=>prepare(),{timeout:2000});
else setTimeout(()=>prepare(),1100);
