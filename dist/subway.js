// Subway / Scarborough. A single WebGL context travels between three stages.
// Scroll drives the film directly. Play moves the document along the same path.
const root=document.querySelector('#sq');
const $=(selector,el=root)=>el.querySelector(selector);
const all=(selector,el=root)=>[...el.querySelectorAll(selector)];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
const band=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
const show=(el,x)=>{el.style.opacity=x};
const number=n=>String(n).padStart(2,'0');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const film=$('[data-film]'),hall=$('.sq-table .sq-sticky');
const first=$('.sq-entrance'),last=$('.sq-pass'),shade=$('.sq-wash'),traces=all('.sq-trace path');
const heading=$('.sq-head'),ending=$('.sq-ending'),beats=all('.sq-beat'),routes=$('.sq-routes');
const play=$('[data-play]'),playLabel=$('span',play),next=$('[data-next]');
const timeline=$('.sq-timeline input'),clock=$('.sq-time');
const dineTitle=$('.sq-dine-head'),dineNote=$('.sq-dine-text'),seats=$('.sq-tables'),after=$('.sq-after');
const study=$('[data-canvas=study]'),spread=$('.sq-explode input');
const cut=$('.sq-sight'),poses=all('[data-pose]');
const label=$('.sq-label'),pins=all('.sq-pin');
const places=Object.fromEntries(all('[data-canvas]').map(el=>[el.dataset.canvas,el]));
const stops=[.248,.426,.589,.745,1];
const container=el=>el.closest('section');
let frame=0,was=0,playing=false,playAt=0,from=0,progress=0,tables=0;
let size={},ready=false,model=null,sequence,canvas,current='';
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
 study.setAttribute('aria-label','Counter illustration');
 $('.sq-angles button:last-child').hidden=true;
}
async function load(){
 if(reduced.matches||navigator.connection?.saveData){useStills();return}
 try{
   canvas=document.createElement('canvas');
   canvas.setAttribute('aria-hidden','true');
   canvas.addEventListener('webglcontextlost',()=>{useStills();request()});
   const kit=await import('./subway-model.js');
   sequence=kit.sequence;
   model=await kit.makeSubway(canvas);
   if(!current&&progress===0)scene("film",sequence(0));
   request();
 }catch(error){console.warn('Using illustrated Subway stills.',error.message);useStills();request()}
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
 const on=1-ease(.056,.131,u),out=ease(.92,.987,u),text=1-ease(.005,.075,u);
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
 show($('.sq-trace'),band(.007,.045,.098,.148,u));
 const ranges=[[.181,.232,.298,.348],[.336,.38,.479,.524],[.512,.546,.634,.677],[.663,.705,.788,.834]];
 for(const [i,el] of beats.entries()){
   const [a,b,c,d]=ranges[i];
   const k=band(a,b,c,d,u);
   show(el,k);el.style.translate='0 '+((1-k)*(u<c?15:-15))+'px';
 }
 const onStage=inView(size.film);
 if(onStage&&u>.002&&u<1){
   if(!model){
     const cover=$('.sq-film .sq-still');
     const name=u<.338?'arrival':u<.516?'shop':u<.662?'working':'paths';
     if(cover.dataset.name!==name){
       cover.src='assets/stories/sq-cut-'+name+'.webp';
       cover.dataset.name=name;
     }
   }
   const info=model?scene('film',sequence(u)):null;
   const [pin,name,gain,reverse]=u<.325?[0,'Green trim',band(.236,.259,.303,.325,u),false]:
    u<.51?[1,'Curved glass',band(.348,.395,.473,.51,u),false]:
    [5,'Oven wall',band(.536,.563,.594,.632,u),true];
   show(label,info?gain:0);
   if(info&&gain>0){
     pointAt(label,info.pins[pin]);
     label.classList.toggle('reverse',reverse);
     $('span',label).textContent=name;
     if(reverse&&info.pins[pin][0]>film.clientWidth*.807)label.classList.remove('reverse');
   }
   const amount=band(.65,.689,.8,.837,u);
   show(routes,info?amount:0);
   if(info&&amount>0)for(const [i,g] of all('g',routes).entries()){
     const points=info.routes[i];
     const path=$('path',g),dot=$('circle',g);
     path.setAttribute('d','M'+points[0]+' Q'+points[1]+' '+points[1]+' L'+points[2]+' Q'+points[3]+' '+points[3]);
     const dist=ease(.662,.796,u);
     path.style.strokeDashoffset=1-dist;
     const pos=path.getPointAtLength(path.getTotalLength()*dist);
     dot.setAttribute('cx',pos.x);dot.setAttribute('cy',pos.y);
   }
 }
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
function dining(t){
 const u=reduced.matches?(t<.6?.23:1):t;
 show(dineTitle,1-ease(.22,.453,u));
 show(dineNote,1-ease(.184,.428,u));
 if(model)reveal(seats,ease(.839,.975,u));else show(seats,ease(.76,.958,u));
 const shown=ease(.91,.994,u);
 show(after,shown);after.inert=shown<.4;
 if(inView(size.hall)&&u<.992)scene('dining',{seating:u});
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

// One exploded detail, always a function of the same five rigid assemblies.
const aim={angle:.41,tilt:.32,zoom:1,peel:1},actual={...aim};
let touched=false,grab=null;
function manual(){
 touched=true;
 request();
}
function setView(i){
 const [angle,tilt]=[[.41,.32],[Math.PI-.366,.402],[0,1.453]][i];
 aim.angle=actual.angle+Math.atan2(Math.sin(angle-actual.angle),Math.cos(angle-actual.angle));
 aim.tilt=tilt;
 aim.zoom=1;
 for(const [k,btn] of poses.entries())btn.setAttribute('aria-pressed',String(k===i));
 manual();
}
poses.forEach((btn,i)=>btn.addEventListener('click',()=>setView(i)));
function changeZoom(by){aim.zoom=clamp(aim.zoom+by,.78,1.86);manual()}
$('[data-act=minus]').onclick=()=>changeZoom(-.18);
$('[data-act=plus]').onclick=()=>changeZoom(.18);
$('[data-act=reset]').onclick=()=>{aim.peel=1;setView(0)};
spread.addEventListener('input',()=>{aim.peel=spread.valueAsNumber/100;manual()});
study.addEventListener('pointerdown',e=>{
 if(!model||e.button!==0)return;
 grab={id:e.pointerId,x:e.clientX,y:e.clientY,a:actual.angle,t:actual.tilt};
 study.setPointerCapture(e.pointerId);
});
study.addEventListener('pointermove',e=>{
 if(!grab||grab.id!==e.pointerId)return;
 aim.angle=grab.a+(grab.x-e.clientX)*.011;
 aim.tilt=clamp(grab.t+(e.clientY-grab.y)*.007,.028,1.531);
 for(const b of poses)b.setAttribute('aria-pressed','false');
 manual();
});
study.addEventListener('lostpointercapture',()=>{grab=null;request()});
study.addEventListener('keydown',e=>{
 const actions={ArrowLeft:()=>aim.angle-=.22,ArrowRight:()=>aim.angle+=.22,
  ArrowDown:()=>aim.tilt=clamp(aim.tilt-.16,.028,1.53),ArrowUp:()=>aim.tilt=clamp(aim.tilt+.16,.028,1.53),
  '+':()=>changeZoom(.18),'-':()=>changeZoom(-.18),Home:()=>setView(0)};
 if(actions[e.key]){e.preventDefault();actions[e.key]();manual()}
});
function detail(delta){
 const y=study.getBoundingClientRect();
 const k=ease(innerHeight*.99,innerHeight*.44,y.top);

 if(!touched&&!reduced.matches)aim.peel=k;
 if(reduced.matches)aim.peel=touched?aim.peel:1;
 cut.style.strokeDashoffset=reduced.matches?0:1-k;
 let moving=false;
 for(const key in aim){
   const diff=aim[key]-actual[key];
   if(!reduced.matches&&Math.abs(diff)>.0008){
     actual[key]+=diff*(1-Math.exp(-delta/(grab?49:121)));moving=true;
   }else actual[key]=aim[key];
 }
 const {angle,tilt,zoom,peel}=actual;
 const n=Math.round((touched?aim.peel:peel)*100);
 spread.style.setProperty('--part',n+'%');
 spread.value=n;
 if(!model){
   const pic=$('.sq-object .sq-still'),key=Math.cos(angle)<0?'back':peel>.45?'front':'base';
   if(pic.dataset.name!==key){pic.src='assets/stories/sq-cut-'+key+'.webp';pic.dataset.name=key}
 }else{
   const result=scene('study',{study:true,angle,tilt,radius:8.68/zoom,height:.798+.552*peel,z:-.296,fov:33,peel});
   const visible=[];
   for(const [i,node] of pins.entries()){
     const pt=result.pins[[0,1,3,4][i]], [x,y]=pt;
     const behind=(i===0&&(Math.cos(angle)<.22||tilt>1.21))||(i===3&&Math.cos(angle)>.2&&tilt<1);
     node.hidden=behind||grab!=null||x<18||x>study.clientWidth-18||y<18||y>study.clientHeight-19||
       visible.some(([a,b])=>Math.hypot(a-x,b-y)<42);
     if(!node.hidden){pointAt(node,pt);visible.push(pt)}
   }
 }
 if(moving)request();
}

// The same selected stop updates both the plan and its photograph.
const buttons=all('[data-stop]'),photos=all('.sq-stop-photos .sq-open'),walk=$('[data-walk]');
const paths=['guest','staff'].map(name=>{
 const path=$('#sq-'+name);
 return {path,dot:$('[data-dot='+name+']'),length:path.getTotalLength()};
});
const distances=[[.217,.015],[.358,.45],[.543,1],[.61,1],[1,1]];
let index=2,position=distances[2],timer=0,stroke=0;
function mark(points){
 position=points;
 paths.forEach(({dot,path,length},i)=>{
   const point=path.getPointAtLength(length*points[i]);
   dot.setAttribute('cx',point.x);dot.setAttribute('cy',point.y);
   path.style.strokeDashoffset=1-points[i];
 });
}
function step(i){
 index=(i+buttons.length)%buttons.length;
 for(const [k,button] of buttons.entries()){
   button.setAttribute('aria-pressed',String(index===k));
   photos[k].classList.toggle('is-stop',index===k);
   photos[k].inert=index!==k;
 }
 $('.sq-note span').textContent=number(index+1);
 $('.sq-note p').textContent=$('span',photos[index]).textContent;
 const start=performance.now(),old=position;
 cancelAnimationFrame(stroke);
 function trace(now){
   const t=reduced.matches?1:ease(0,850,now-start);
   mark(distances[index].map((v,k)=>mix(old[k],v,t)));
   if(t<1)stroke=requestAnimationFrame(trace);
 }
 trace(start);
}
function stopWalk(){
 clearTimeout(timer);timer=0;
 walk.firstChild.nodeValue='Follow the route ';
}
walk.onclick=()=>{
 if(timer){stopWalk();return}
 walk.firstChild.nodeValue='Pause route ';
 step(0);
 function advance(){
  step(index+1);
  if(index===4)stopWalk();else timer=setTimeout(advance,3200);
 }
 timer=setTimeout(advance,3200);
};
buttons.forEach((btn,i)=>btn.onclick=()=>{stopWalk();step(i)});
$('[data-act=next]').onclick=()=>{stopWalk();step(index+1)};
$('[data-act=prev]').onclick=()=>{stopWalk();step(index-1)};
mark(position);
new IntersectionObserver(([item])=>{if(!item.isIntersecting)stopWalk()}).observe($('.sq-spread'));

const groups=all('[data-set]'),grid=all('.sq-grid figure'),allPhotos=$('[data-all]');
const highlights=['sign','hero','end','staff','turn','light'];
function filter(value){
 let n=0;
 for(const fig of grid){
   fig.hidden=!(value==='All'||value===fig.dataset.group||
     (value==='Highlights'&&highlights.includes(fig.dataset.key)));
   n+=Number(!fig.hidden);
 }
 for(const btn of groups)btn.setAttribute('aria-pressed',String(value===btn.dataset.set));
 allPhotos.hidden=value==='All';
 $('.sq-bottom span').textContent=n+' of '+grid.length+' photographs';
}
groups.forEach(btn=>btn.onclick=()=>filter(btn.dataset.set));
allPhotos.onclick=()=>{filter('All');$('#gallery').scrollIntoView()};
filter('Highlights');
for(const el of all('[data-open]')){
 el.addEventListener('click',e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const link=$('[data-key="'+el.dataset.open+'"] [data-large]');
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
 film.classList.toggle('portrait',!((film.clientWidth>=820&&a>=1.19)||a>=1.58));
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
