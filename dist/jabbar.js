const story=document.querySelector('.j-story');
const lab=story.querySelector('.j-lab');
const canvas=lab.querySelector('canvas');
const drawing=story.querySelector('.j-elevation');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const press=(selector,key,value,root=lab)=>root.querySelectorAll(selector).forEach(button=>
  button.setAttribute('aria-pressed',String(button.dataset[key]===String(value))));
function setFront(view){
  drawing.dataset.front=view;
  drawing.querySelector('a').inert=view==='drawing';
  drawing.querySelector('svg.j-blueprint').setAttribute('aria-hidden',String(view==='photo'));
  press('.j-switch button','front',view,story);
}
setFront('photo');
story.querySelector('.j-switch').hidden=false;
story.querySelectorAll('.j-switch button').forEach(button=>button.addEventListener('click',()=>setFront(button.dataset.front)));

const stages=[
  'The column splits the left seating bay. The open passage leads to the washrooms. The black door behind the counter leads to the kitchen.',
  'The slats line the rear wall around the washroom passage and kitchen door. A white edge frames the timber counter.',
  'The banquettes run along the glass. Freestanding tables fit around the column and leave a path to the counter.',
  'Track lights follow the tables. Above the aisle, the chandelier sits just in front of the counter.'
];
const views={
  room:{angle:-.31,tilt:.54,zoom:1,detail:0,plan:0},
  plan:{angle:0,tilt:Math.PI/2-.0001,zoom:1,detail:0,plan:1},
  detail:{angle:-.69,tilt:.46,zoom:1,detail:1,plan:0}
};
const state={...views.room,stage:3,spread:0};
const target={...state};
const slider=lab.querySelector('input');
const explode=lab.querySelector('[data-explode]');
const detail=lab.querySelector('.j-detail');
const expand=lab.querySelector('[data-action=expand]');
const play=lab.querySelector('[data-play]');
const compare=lab.querySelector('[data-compare]');
const sitePhoto=lab.querySelector('.j-site-photo');
const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
overlay.setAttribute('class','j-annotations');
overlay.setAttribute('aria-hidden','true');
canvas.after(overlay);
let model,loading,frame,failed=false;
// Use the same cleared images and captions as the gallery. Keep the camera in place.
function showPhoto(show){
  sitePhoto.hidden=!show;
  lab.classList.toggle('j-comparing',show);
  compare.setAttribute('aria-pressed',String(show));
  compare.lastChild.nodeValue=show?' Back to 3D':' Site photo';
  if(!show)sitePhoto.replaceChildren();
}
function syncPhoto(){
  const number=target.detail ? (target.spread ? 8952 : 9045) : [6304,8952,9131,9131][target.stage];
  const figure=story.querySelector('#photo-jabbar-'+number);
  if(!sitePhoto.firstChild||sitePhoto.firstChild.dataset.shot!=='jabbar-'+number){
    const photo=figure.querySelector('img').cloneNode();
    photo.sizes='(max-width:900px) 100vw, 64vw';
    photo.loading='eager';
    sitePhoto.replaceChildren(photo);
  }
  return figure.querySelector('figcaption').textContent;
}
function updatePanel(){
  const isDetail=lab.dataset.view==='detail';
  press('[data-viewpoint]','viewpoint',lab.dataset.view);
  press('[data-build]','build',target.stage);
  lab.querySelector('.j-separate').hidden=!isDetail;
  slider.value=target.spread*100;
  explode.lastChild.nodeValue=target.spread ? ' Reassemble the counter' : ' Take the counter apart';
  const copy=!sitePhoto.hidden ? syncPhoto() : isDetail ? 'The white top lifts clear of the backing. Draw the timber slats forward to see the shorter pale strips between them.'
    : lab.dataset.view==='plan' && target.stage>0
      ? 'Guests turn left for the washrooms or right to order. Staff reach the kitchen through the black door behind the counter.'
      : stages[target.stage];
  if(detail.textContent!==copy)detail.textContent=copy;
}
lab.dataset.view='room';
updatePanel();
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function paint(){
  if(!model||failed)return;
  model.draw(state);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const fixed=state.zoom===1;
  const detailView=fixed && state.detail>.99 && state.spread>.62 && Math.abs(Math.sin((state.angle-views.detail.angle)/2))<.045 && Math.abs(state.tilt-views.detail.tilt)<.07;
  const overhead=fixed && state.plan>.99;
  if(!detailView&&!overhead){if(overlay.firstChild)overlay.replaceChildren();return}
  const font=clamp(w/48,11,15);
  const tag=(label,x,y,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${font}">${label}</text>`;
  if(overhead){
    overlay.style.opacity=1;
    const p=(x,z)=>model.project(x,0,z);
    const [tx,ty]=p(1.44,-.55),[wx,wy]=p(-.72,-2.24),[kx,ky]=p(.59,-3.17);
    const toCounter=state.stage>.94;
    overlay.innerHTML=`<g class="j-path" fill="none">
      <path d="M${p(0,2.83)} L${p(0,.4)} L${p(-.72,-.38)} V${wy}"/>
      ${toCounter?`<path d="M${p(0,.4)} L${tx},${ty}"/>`:''}
      </g><path d="M${p(.34,-1.03)} L${p(.34,-2.56)} L${kx},${ky}" stroke="#93551d" stroke-width="2" stroke-dasharray="3 4" fill="none"/>
      <path d="M${kx},${ky-3}l-5 9h10z" fill="#93551d"/>
      <g class="j-pointer"><path d="M${wx},${wy-3}l-5 9h10z"/>
      ${toCounter?`<path d="M${tx+4},${ty-2}l-11 1 5 8z"/>`:''}</g>
      ${tag('Washrooms',...p(-.52,-2.8),'end')}
      ${tag('Kitchen',...p(.25,-3.5),'start')}
      ${tag('Entrance',...p(0,3.23))}
      ${toCounter?tag('Counter',...p(2.7,-.99)):''}`;
    return;
  }
  const labels=[['White top',1,.26],['Backing',0,.37],['End panel',0,.69],['Timber slats',1,.77],['Pale strips',1,.55]];
  overlay.innerHTML=model.counterPoints().map(([x,y],i)=>{
    const [text,right,ratio]=labels[i],tx=right?w*.968:w*.032,ty=h*ratio;
    const bend=tx+(right?-1:1)*Math.min(w*.18,110);
    return `<path d="M${tx} ${ty}H${bend}L${x} ${y}" stroke="#1b5351" fill="none" stroke-width="1.25"/>
      <circle cx="${x}" cy="${y}" r="3" fill="#0c4546" stroke="white"/>
      ${tag(text,tx,ty-5,right?'end':'start')}`;
  }).join('');
  overlay.style.opacity=clamp((state.spread-.62)/.27,0,1);
}
function animate(values,duration=510){
  cancelAnimationFrame(frame);
  Object.assign(target,values);
  const start={...state}, then=performance.now();
  const tick=now=>{
    const t=!duration||reduced.matches?1:clamp((now-then)/duration,0,1);
    const ease=t*t*(3-2*t);
    for(const key in state)state[key]=start[key]+(target[key]-start[key])*ease;
    paint();
    if(t<1)frame=requestAnimationFrame(tick);
  };
  tick(then);
}
function view(name,spread=0,stage=target.stage) {
  stopBuild();
  showPhoto(false);
  lab.dataset.view=name;
  const preset=views[name];
  const angle=preset.angle+2*Math.PI*Math.round((state.angle-preset.angle)/(2*Math.PI));
  animate({...preset,angle,stage,spread},name==='detail'||state.detail?680:540);
  updatePanel();
}
function toggleCounter() {
  showPhoto(false);
  if(lab.dataset.view!=='detail')view('detail',1);
  else {
    animate({spread:target.spread?0:1});
    updatePanel();
  }
}
function orbit(dx,dy=0,immediate=false){
  const free=lab.dataset.view==='plan';
  if(free){lab.dataset.view='room';updatePanel()}
  animate({angle:target.angle+dx,tilt:clamp(target.tilt+dy,.09,1.499),plan:0},immediate?0:280);
}
function zoom(factor){animate({zoom:clamp(target.zoom*factor,.7,2.7)},220)}
function reset(){view(lab.dataset.view,0)}
let timer;
function stopBuild(){
  clearTimeout(timer);
  timer=null;
  play.lastChild.nodeValue='Play build';
  play.querySelector('path').setAttribute('d','M4 1 15 8 4 15Z');
}
function playBuild(){
  if(timer){stopBuild();return}
  view('room',0,0);
  play.lastChild.nodeValue='Stop build';
  play.querySelector('path').setAttribute('d','M2 2H14V14H2Z');
  const advance=()=>{
    animate({stage:target.stage+1},720);
    updatePanel();
    if(target.stage===3)stopBuild();
    else timer=setTimeout(advance,3000);
  };
  timer=setTimeout(advance,3000);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopBuild()});
// A native modal keeps keyboard focus with the controls, including on phones.
const modal=document.createElement('dialog');
modal.className='j-enlarged';
modal.setAttribute('aria-label','Jabbar Bhai Biriyani model');
const home=lab.parentElement;
home.append(modal);
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting&&!modal.open)stopBuild();
}).observe(home);
function toggleExpand(){
  if(modal.open){modal.close();return}
  modal.append(lab);
  expand.title='Close expanded view';
  expand.setAttribute('aria-label',expand.title);
  modal.showModal();expand.focus({preventScroll:true});
}
modal.addEventListener('close',()=>{
  home.insertBefore(lab,home.querySelector('.j-foot'));
  expand.title='Expand 3D view';
  expand.setAttribute('aria-label',expand.title);
  expand.focus({preventScroll:true});
});
const actions={left:()=>orbit(-.36),right:()=>orbit(.36),minus:()=>zoom(.8),plus:()=>zoom(1.25),reset,expand:toggleExpand};
const keys={ArrowLeft:actions.left,ArrowRight:actions.right,ArrowUp:()=>orbit(0,.17),ArrowDown:()=>orbit(0,-.17),
  '+':actions.plus,'=':actions.plus,'-':actions.minus,Home:reset};
canvas.addEventListener('keydown',event=>{
  if(!Object.hasOwn(keys,event.key))return;
  event.preventDefault();
  stopBuild();
  keys[event.key]();
});
lab.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button===play){playBuild();return}
  const {viewpoint,build,action}=button.dataset;
  if(action!=='expand')stopBuild();
  if(button===compare){
    showPhoto(sitePhoto.hidden);
    updatePanel();
    return;
  }
  if(viewpoint)view(viewpoint);
  else if(build!==undefined){animate({stage:Number(build)},430);updatePanel()}
  else if(action)actions[action]();
  else if(button===explode)toggleCounter();
});
slider.addEventListener('input',()=>{
  animate({spread:Number(slider.value)/100},0);
  updatePanel();
});
let drag=null;
canvas.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  stopBuild();
  canvas.setPointerCapture(event.pointerId);
  drag={x:event.clientX,y:event.clientY};
});
canvas.addEventListener('pointermove',event=>{
  if(!event.isPrimary||!drag||!canvas.hasPointerCapture(event.pointerId))return;
  orbit((drag.x-event.clientX)*.007,(event.clientY-drag.y)*.005,true);
  drag.x=event.clientX;drag.y=event.clientY;
});
canvas.addEventListener('lostpointercapture',()=>{drag=null});
function showPlan(){
  failed=true;
  showPhoto(false);
  stopBuild();
  overlay.replaceChildren();
  cancelAnimationFrame(frame);
  if(modal.open)modal.close();
  canvas.hidden=lab.querySelector('.j-tools').hidden=lab.querySelector('.j-steps').hidden=true;
  lab.querySelector('.j-fallback').hidden=false;
  story.querySelector('.j-links .j-open').lastChild.nodeValue=' See floor plan';
  story.querySelector('[data-jump-detail]').firstChild.nodeValue='Locate the counter ';
  story.querySelector('.j-nav a[href="#chapter-3"]').lastChild.nodeValue=' Plan';
}
canvas.addEventListener('webglcontextlost',showPlan);
function loadRoom(){
  if(loading)return loading;
  loading=Promise.all([import('./assets/vendor/three-170.js'),import('./jabbar-model.js?v=2')])
    .then(([T,{createStudy}])=>{
      model=createStudy(T,canvas);
      canvas.hidden=lab.querySelector('.j-tools').hidden=lab.querySelector('.j-steps').hidden=false;
      lab.querySelector('.j-fallback').hidden=true;
      const refresh=()=>{if(!failed){model.resize();paint()}};
      refresh();
      new ResizeObserver(refresh).observe(canvas);
    }).catch(error=>{
      console.warn('Using the Jabbar Bhai floor plan.',error);
      showPlan();
    });
  return loading;
}
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    observer.disconnect();
    loadRoom();
  },{rootMargin:'650px'});
  observer.observe(lab);
}else loadRoom();
story.querySelectorAll('a[href="#chapter-3"]').forEach(link=>{
  link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(location.hash!=='#chapter-3')history.pushState(null,'','#chapter-3');
    const jump=link.hasAttribute('data-jump-detail');
    if(!link.closest('.j-nav'))view(jump?'detail':'room',jump?1:0,3);
    lab.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
    loadRoom().then(()=>{if(!failed&&document.activeElement===link)canvas.focus({preventScroll:true})});
  });
});
