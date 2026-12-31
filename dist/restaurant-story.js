// One canvas serves the opening film and the working model. Playback and
// scroll positions share a deterministic clock for forward and reverse seeks.
const root=document.querySelector('#jv');
const $=(selector,el=root)=>el.querySelector(selector);
const all=(selector,el=root)=>[...el.querySelectorAll(selector)];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
const band=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
const show=(el,x)=>{el.style.opacity=x};
const number=n=>String(n).padStart(2,'0');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const id=root.dataset.city;
const cues=root.dataset.cues.split(',').map(Number);
const film=$('[data-film]'),hall=$('.jv-table .jv-sticky');
const first=$('.jv-entrance'),last=$('.jv-pass'),shade=$('.jv-wash'),traces=all('.jv-trace path');
const heading=$('.jv-head'),ending=$('.jv-ending'),beats=all('.jv-beat');
const play=$('[data-play]'),playLabel=$('span',play),next=$('[data-next]');
const timeline=$('.jv-timeline input'),clock=$('.jv-time');
const shots=all('.jv-filmframe'),after=$('.jv-after'),note=$('.jv-lastnote');
const pan=$('[data-pan]');
const angles=all('[data-view]'),compare=$('[data-compare]');
const study=$('[data-canvas=study]'),spread=$('.jv-explode input');
const label=$('.jv-label'),pins=all('.jv-pin');
const places=Object.fromEntries(all('[data-canvas]').map(el=>[el.dataset.canvas,el]));
const stops=[.248,.426,.589,.745,1];
const container=el=>el.closest('section');
let frame=0,was=0,playing=false,playAt=0,from=0,progress=0,tables=0;
let size={},ready=false,model=null,sequence,inspection,canvas,current='';
let ceiling,commissioned=false;
function londonDetail(u){
 if(id!=='mp'||reduced.matches||navigator.connection?.saveData){
   ceiling?.(0);return;
 }
 if(!commissioned&&u>.015&&u<.9){
   commissioned=true;
   import('./london-pendants.js?v=2').then(({london})=>{
     ceiling=london(film,beats[3]);request();
   }).catch(()=>{}); // The fourth room view remains intact without WebGL.
 }
 ceiling?.(u);
}
const duration=30000;
const request=()=>{if(!frame)frame=requestAnimationFrame(update)};
const scene=(key,state)=>{
 if(!model||!places[key].clientWidth)return;
 if(current!==key){
   current=key;
   places[key].append(canvas);
 }
 return model(state);
};
function useStills(){
 model=null;
 canvas?.remove();
 root.classList.add('low');
 study.removeAttribute('tabindex');
 study.setAttribute('aria-label','Room illustration');
 for(const p of pins)p.hidden=true;
}
async function load(){
 if(reduced.matches||navigator.connection?.saveData){useStills();return}
 try{
   canvas=document.createElement('canvas');
   canvas.setAttribute('aria-hidden','true');
   canvas.addEventListener('webglcontextlost',()=>{useStills();request()});
   const kit=await import('./restaurant-camera.js?v=1');
   sequence=t=>kit.follow(id,t);
   inspection=opt=>kit.inspection(id,opt);
   model=(await kit.openRoom(id,canvas)).draw;
   if(!current&&progress===0)scene("film",sequence(0));
   request();
 }catch(error){console.warn('Using illustrated room stills.',error.message);useStills();request()}
}
// A soft moving seam lets the surveyed edges meet without a double exposure.
function reveal(el,v){
 const x=mix(-10,110,v);
 el.style.maskImage=v<=0||v>=1?'none':'linear-gradient(97deg,#000 '+(x-9)+'%,transparent '+(x+9)+'%)';
 show(el,v<=0?0:1);
}
function pointAt(el,[x,y]){
 el.style.left=x+'px';el.style.top=y+'px';
}
function pose(t){
 if(!size.film)return;
 const u=reduced.matches?([0,.245,.409,.58,.74,1][[.145,.336,.511,.666,.896].filter(x=>x<=t).length]):t;
 const on=1-ease(.054,.129,u),out=ease(.92,.987,u),text=1-ease(.005,.075,u);
 show(heading,text);
 heading.style.translate='0 '+(1-text)*-24+'px';
 if(model){reveal(first,on);reveal(last,out)}
 else{show(first,on);show(last,out)}
 show(ending,ease(.939,.991,u));
 show(shade,Math.max(1-ease(.018,.137,u),ease(.899,.972,u)));
 film.classList.toggle('on-paper',u>=.119&&u<.934);
 for(const [i,path] of traces.entries()){
   path.style.strokeDashoffset=1-ease(.008+.007*i,.088+.006*i,u);
 }
 show($('.jv-trace'),band(.007,.045,.098,.148,u));
 const ranges=[[.181,.232,.298,.348],[.336,.38,.479,.524],[.512,.546,.634,.677],[.663,.705,.788,.834]];
 for(const [i,el] of beats.entries()){
   const [a,b,c,d]=ranges[i];
   const k=band(a,b,c,d,u);
   show(el,k);el.style.translate='0 '+((1-k)*(u<c?15:-15))+'px';
 }
 const onStage=inView(size.film);
 if(onStage&&u>.002&&u<1){
   if(!model){
     const cover=$('.jv-film .jv-still');
     const name=String(u<.338?0:u<.516?1:u<.662?2:3);
     if(cover.dataset.name!==name){
       cover.src='assets/stories/jv-'+id+'-scene-'+name+'.webp';
       cover.dataset.name=name;
     }
   }
   const info=model?scene('film',sequence(u)):null;
   const i=clamp([.34,.52,.67].filter(n=>u>=n).length,0,3);
   const [a,b,c,d]=ranges[i],pin=cues[i];
   show(label,info?band(a+.017,b+.02,c-.012,d-.015,u):0);
   if(info){
    const xy=info[pin];pointAt(label,xy);
    label.classList.toggle('reverse',xy[0]<film.clientWidth*.57);
    $('span',label).textContent=pins[pin].dataset.name;
   }
 }
 londonDetail(u);
 const value=Math.round(t*1000);
 film.style.setProperty('--p',value/10+'%');
 timeline.value=value;
 timeline.setAttribute('aria-valuetext',Math.round(t*30)+' of 30 seconds');
 playLabel.textContent=playing?'Pause':t>=.998?'Replay':'Play story';
 play.setAttribute('aria-label',playing?'Pause the story':t>=.998?'Replay the story':'Play the story');
 play.classList.toggle('playing',playing);
 clock.textContent='00:'+number(Math.ceil((1-t)*30));
 const buttonLabel=t<.01?'Scroll to explore':t>.963?'Read the story':'Next scene';
 $('span',next).textContent=buttonLabel;
 next.setAttribute('aria-label',t<.01?'Advance to the first scene':buttonLabel);
}

// The last movement is specific to each location. Windsor uses the original
// eight-second pan, driven by page position. Keep the native players intact.
let footage;
function syncPan(u){
 if(!pan||reduced.matches||navigator.connection?.saveData)return;
 if(!footage){
   const src=$('[data-key="17"] video');
   if(!src)return;
   footage=src.cloneNode(false);
   footage.muted=true;
   footage.controls=false;
   footage.hidden=false;
   footage.playsInline=true;
   footage.preload='auto';
   footage.addEventListener('loadeddata',request);
   footage.addEventListener('seeked',request);
   footage.addEventListener('error',()=>{pan.hidden=true});
   pan.append(footage);
 }
 const k=clamp((u-.322)/.455);
 if(footage.readyState>0&&!footage.seeking&&Number.isFinite(footage.duration)){
   const time=(footage.duration-.05)*k;
   if(Math.abs(time-footage.currentTime)>.038)footage.currentTime=time;
 }
}
function dining(t){
 const u=reduced.matches?clamp(Math.floor(t*4)/3):t;
 const windows=pan?[[.055,.19],[.212,.357],[.754,.866]]:[[.096,.278],[.333,.501],[.612,.818]];
 if(inView(size.hall))syncPan(u);
 for(const [i,photo] of shots.entries()){
   const start=i?ease(...windows[i-1],u):1;
   const stop=i<3?ease(...windows[i],u):0;
   if(i===3)reveal(photo,start);
   else show(photo,start);
   if(i<3&&stop>=1)show(photo,0);
   if(!reduced.matches)$('img',photo).style.transform='scale('+(i===3?mix(1.048,1,ease(.64,.982,u)):mix(1.01,1.076,ease(.24*i,.24*i+.48,u)))+')';
 }
 const f=ease(.759,.92,u);
 show(note,1-ease(.303,.496,u));show(after,f);
 after.inert=f<.4;
 $('.jv-progress').style.transform='scaleX('+t+')';
}
function pause(){
 if(!playing)return;
 playing=false;
 request();
}
function jump(t){
 scrollTo({top:size.film.start+t*size.film.span,behavior:'instant'});
 progress=t;request();
}
play.addEventListener('click',()=>{
 if(playing){pause();return}
 from=progress>=.998?0:progress;
 playAt=performance.now();playing=true;
 jump(from);
});
next.addEventListener('click',()=>{
 pause();
 if(progress>=.963){$('#counter').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});return}
 const t=stops.find(k=>k>progress+.018)??1;
 scrollTo({top:size.film.start+t*size.film.span,behavior:reduced.matches?'instant':'smooth'});
});
timeline.addEventListener('input',()=>{pause();jump(timeline.valueAsNumber/1000)});
for(const key of ['wheel','touchstart','pointerdown','keydown']){
 window.addEventListener(key,e=>{
   if(play.contains(e.target)&&key!=='wheel')return;
   if(key==='keydown'&&!['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ','Escape'].includes(e.key))return;
   pause();
 },{passive:true});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});

// Match each inspection angle to a site photograph.
const aim={view:0,turn:0,tilt:0,zoom:1,amount:.55},actual={...aim};
let grab=null,touched=false;
function manual(){touched=true;request()}
function setView(view){
 const btn=angles[view],ref=btn.dataset.site;
 compare.dataset.open=ref;
 compare.href=$('[data-key="'+ref+'"] a').href;
 for(const a of angles)a.setAttribute('aria-pressed',String(a===btn));
 aim.view=view;
 aim.zoom=1;aim.turn=aim.tilt=0;
 if(view>0)aim.amount=.82;
 study.animate?.([{opacity:.56},{opacity:1}],{duration:reduced.matches?0:380});
 manual();
}
angles.forEach((btn,i)=>btn.addEventListener('click',()=>setView(i)));
function changeZoom(by){aim.zoom=clamp(aim.zoom+by,.8,2.025);manual()}
$('[data-act=minus]').onclick=()=>changeZoom(-.2);
$('[data-act=plus]').onclick=()=>changeZoom(.2);
$('[data-act=reset]').onclick=()=>{
 aim.amount=.55;
 setView(0)
};
spread.addEventListener('input',()=>{aim.amount=spread.valueAsNumber/100;manual()});
study.addEventListener('pointerdown',e=>{
 if(!model||e.button!==0)return;
 grab={id:e.pointerId,x:e.clientX,y:e.clientY,a:actual.turn,t:actual.tilt};
 study.setPointerCapture(e.pointerId);
});
study.addEventListener('pointermove',e=>{
 if(!grab||grab.id!==e.pointerId)return;
 aim.turn=grab.a+(grab.x-e.clientX)*.009;
 aim.tilt=clamp(grab.t+(e.clientY-grab.y)*.006,-1.14,1.24);
 manual();
});
study.addEventListener('lostpointercapture',()=>{grab=null;request()});
study.addEventListener('keydown',e=>{
 const actions={ArrowLeft:()=>aim.turn-=.22,ArrowRight:()=>aim.turn+=.22,
  ArrowDown:()=>aim.tilt=clamp(aim.tilt-.16,-1.14,1.24),ArrowUp:()=>aim.tilt=clamp(aim.tilt+.16,-1.14,1.24),
  '+':()=>changeZoom(.18),'-':()=>changeZoom(-.18),Home:()=>setView(0)};
 if(actions[e.key]){e.preventDefault();actions[e.key]();manual()}
});
function detail(dt){
 const y=study.getBoundingClientRect();
 const k=ease(innerHeight*.92,innerHeight*.34,y.top);
 if(!touched)aim.amount=reduced.matches?.65:.82*k;
 let moving=false;
 for(const key in aim){
   const diff=aim[key]-actual[key];
   if(!reduced.matches&&key!=='view'&&Math.abs(diff)>.001){
     actual[key]+=diff*(1-Math.exp(-dt/(grab?42:119)));moving=true;
   }else actual[key]=aim[key];
 }
 const n=Math.round((touched?aim.amount:actual.amount)*100);
 spread.style.setProperty('--part',n+'%');
 spread.value=n;
 $('.jv-study').style.setProperty('--spread',n*.01);
 if(!model){
   const pic=$('.jv-object .jv-still'),key=aim.view+'-'+Number(n>47);
   if(pic.dataset.name!==key){pic.src='assets/stories/jv-'+id+'-view-'+key+'.webp';pic.dataset.name=key}
 }else{
   const result=scene('study',inspection(actual));
   const visible=[];
   pins.forEach((node,i)=>{
     const pt=result[i],[x,y]=pt;
     node.hidden=aim.view!==0||grab!=null||Math.abs(actual.turn)>.3||
        x<25||x>study.clientWidth-25||y<24||y>study.clientHeight-23||
        visible.some(([a,b])=>Math.hypot(a-x,b-y)<48);
     if(!node.hidden){pointAt(node,pt);visible.push(pt)}
   });
 }
 if(moving)request();
}

// Follow the drawing as each site photograph enters.
const buttons=all('[data-stop]'),photos=all('.jv-stop-photos .jv-open'),walk=$('[data-walk]');
const route=$('[data-path]'),waypoints=all('[data-waypoint]'),marker=$('[data-track]');
const len=route.getTotalLength();
const coords=waypoints.map(node=>node.getAttribute('transform').match(/[0-9]+/g).map(Number));
const distances=coords.map(([x,y])=>{
 let best=Infinity,value=0;
 for(let k=0;k<=180;k++){
  const p=route.getPointAtLength(len*k/180);
  const d=Math.hypot(p.x-x,p.y-y);
  if(d<best){best=d;value=k/180}
 }
 return value;
});
let index=0,position=0,timer=0,stroke=0;
function mark(p){
 position=p;
 const pt=route.getPointAtLength(len*p);
 marker.setAttribute('cx',pt.x);marker.setAttribute('cy',pt.y);
 route.style.strokeDashoffset=1-p;
}
function step(i){
 index=(i+buttons.length)%buttons.length;
 for(const [k,button] of buttons.entries()){
   button.setAttribute('aria-pressed',String(index===k));
   photos[k].classList.toggle('is-stop',index===k);
   photos[k].inert=index!==k;
 }
 const caption=$('.jv-note');
 $('span',caption).textContent=number(index+1);
 $('strong',caption).textContent=$('strong',photos[index]).textContent;
 $('p',caption).textContent=$('p',photos[index]).textContent;
 $('.jv-plan-wrap').dataset.active=index;
 const start=performance.now(),old=position;
 cancelAnimationFrame(stroke);
 function trace(now){
   const t=reduced.matches?1:ease(0,790,now-start);
   mark(mix(old,distances[index],t));
   if(t<1)stroke=requestAnimationFrame(trace);
 }
 trace(start);
}
function stopWalk(){
 clearTimeout(timer);timer=0;
 walk.firstChild.nodeValue='Play sequence ';
}
walk.onclick=()=>{
 if(timer){stopWalk();return}
 walk.firstChild.nodeValue='Pause sequence ';
 step(0);
 function advance(){
  step(index+1);
  if(index===buttons.length-1)stopWalk();else timer=setTimeout(advance,3200);
 }
 timer=setTimeout(advance,3200);
};
buttons.forEach((btn,i)=>btn.onclick=()=>{stopWalk();step(i)});
$('[data-act=next]').onclick=()=>{stopWalk();step(index+1)};
$('[data-act=prev]').onclick=()=>{stopWalk();step(index-1)};
step(0);
new IntersectionObserver(([item])=>{if(!item.isIntersecting)stopWalk()}).observe($('.jv-spread'));
const groups=all('[data-set]'),grid=all('.jv-grid figure'),allPhotos=$('[data-all]');
function filter(value){
 let n=0;
 for(const fig of grid){
   fig.hidden=!(value==='All'||value===fig.dataset.group||
     (value==='Highlights'&&fig.hasAttribute('data-feature')));
   n+=Number(!fig.hidden);
 }
 for(const btn of groups)btn.setAttribute('aria-pressed',String(value===btn.dataset.set));
 allPhotos.hidden=value==='All';
 $('.jv-bottom span').textContent=n+' of '+grid.length+' views';
 for(const v of all('.jv-grid video'))v.pause();
}
groups.forEach(btn=>btn.onclick=()=>filter(btn.dataset.set));
allPhotos.onclick=()=>{filter('All');$('#gallery').scrollIntoView()};
filter('Highlights');
const archive=document.querySelector('.r-record');
if(archive){
 const expand=()=>{
   const target=document.getElementById(location.hash.slice(1));
   if(!target||!archive.contains(target))return;
   archive.open=true;
   target.scrollIntoView({behavior:'instant'});
 };
 $('.r-more a').addEventListener('click',()=>{archive.open=true});
 archive.addEventListener('toggle',()=>{
   if(archive.open)window.dispatchEvent(new Event('resize'));
   else for(const clip of all('video',archive))clip.pause();
 });
 window.addEventListener('hashchange',expand);
 expand();
}
for(const btn of all('.r-clip')){
 const v=document.createElement('video');
 v.src=btn.dataset.filmSrc;
 v.preload='none';v.playsInline=true;v.controls=true;v.muted=true;v.hidden=true;
 v.setAttribute('aria-label',btn.getAttribute('aria-label'));
 btn.after(v);
 btn.onclick=()=>{v.hidden=false;btn.hidden=true;v.play().catch(()=>{})};
 v.onplay=()=>{for(const other of all('.jv-grid video'))if(other!==v)other.pause()};
 v.onended=()=>{v.hidden=true;btn.hidden=false};
}
const large=[...document.querySelectorAll('a[data-large]')];
for(const el of all('[data-open]')){
 el.addEventListener('click',e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const tile=$('[data-key="'+el.dataset.open+'"] a');
   const link=large.find(a=>a.href===tile?.href);
   const viewer=document.querySelector('dialog.viewer');
   if(!link||!viewer)return;
   e.preventDefault();
   stopWalk();pause();link.click();
   viewer.addEventListener('close',()=>el.focus({preventScroll:true}),{once:true});
 });
}
const inView=v=>scrollY>=v.top-innerHeight&&scrollY<v.end;
function measure(){
 const top=document.querySelector('.mast').getBoundingClientRect().height;
 function get(node){
   const box=container(node).getBoundingClientRect(),y=scrollY+box.top;
   return {top:y,start:y-top,end:y+box.height,span:Math.max(1,box.height-node.offsetHeight)};
 }
 size={film:get(film),hall:get(hall)};
 const a=film.clientWidth/film.clientHeight;
 film.classList.toggle('portrait',!((film.clientWidth>=820&&a>=1.25)||a>=1.63));
 ready=false;
 request();
}
function update(now){
 frame=0;
 const dt=clamp(now-was,8,75);
 was=now;
 if(playing){
   jump(clamp(from+(now-playAt)/duration));
   if(progress>=1)playing=false;
 }
 const track=box=>clamp((scrollY-box.start)/box.span);
 const smooth=(t,next)=>{
   if(!ready||reduced.matches||playing||Math.abs(t-next)>.5||Math.abs(t-next)<.00024)return next;
   request();return mix(t,next,1-Math.exp(-dt/73));
 };
 progress=smooth(progress,track(size.film));
 tables=smooth(tables,track(size.hall));
 if(!ready||inView(size.film))pose(progress);
 if(!ready||inView(size.hall))dining(tables);
 const bounds=study.getBoundingClientRect();
 if(bounds.top<innerHeight&&bounds.bottom>0)detail(dt);
 ready=true;
}
root.classList.add('is-live');
measure();
window.addEventListener('scroll',request,{passive:true});
window.addEventListener('resize',measure);
new ResizeObserver(measure).observe(root);
reduced.addEventListener('change',()=>{pause();measure()});
document.fonts.ready.then(measure);
load();
