// Bluegrass Node • native, reversible scroll over two short edits.
const article=document.querySelector('.bg');
const $=(s,root=article)=>root.querySelector(s);
const all=(s,root=article)=>[...root.querySelectorAll(s)];
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
const ease=(v,a,b)=>{const p=clamp((v-a)/(b-a));return p*p*(3-2*p)};
const mix=(a,b,t)=>a+(b-a)*t;
const pad=n=>String(n).padStart(2,'0');
const quiet=matchMedia('(prefers-reduced-motion: reduce)');
const compact=matchMedia('(max-width:860px)');
const press=(b,y)=>b.setAttribute('aria-pressed',String(y));
const special=e=>e.metaKey||e.ctrlKey||e.shiftKey||e.altKey;
const path='assets/stories/bluegrass/';
function oncePerFrame(render){
  let raf=0;
  return ()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})};
}
function whenNear(node,margin,callback){
  if(!('IntersectionObserver' in window)){callback();return}
  const observer=new IntersectionObserver(list=>{
    if(list.some(entry=>entry.isIntersecting)){observer.disconnect();callback()}
  },{rootMargin:margin+'px 0px'});
  observer.observe(node);
}

const filmSources=new Map();
function loadOnce(id){
  if(!filmSources.has(id)){
    const file=path+id+'.mp4';
    const task=fetch(file).then(response=>{
      if(!response.ok)throw new Error('Use direct playback');
      return response.blob();
    }).then(blob=>{
      const src=URL.createObjectURL(blob);
      addEventListener('pagehide',e=>{if(!e.persisted)URL.revokeObjectURL(src)});
      return src;
    }).catch(()=>file);
    filmSources.set(id,task);
  }
  return filmSources.get(id);
}
function theatre(){
  const dialog=$('.bg-theatre'),video=$('video',dialog),caption=$('track',video);
  if(!dialog.showModal)return;
  all('[data-film]').forEach(link=>link.addEventListener('click',async event=>{
    if(special(event))return;
    event.preventDefault();
    const id=link.dataset.film,first=id==='two-doors';
    $('#bg-movie-name').textContent=first?'Two ways in':'Three days apart';
    $('p',dialog).textContent=first?'Site photographs and an illustrative 3D reconstruction. Room positions and proportions are approximate.':'November 12 and 15, 2024. Original site footage and a photograph of the same wall.';
    dialog.showModal();
    video.poster=path+id+'-0.webp';
    caption.src=path+id+'.vtt';
    const src=filmSources.has(id)?await filmSources.get(id):link.href;
    if(!dialog.open||video.poster.indexOf(id+'-0.webp')===-1)return;
    if(video.src!==src)video.src=src;
    video.currentTime=0;
    video.play().catch(()=>{ /* Native controls stay available. */ });
  }));
  $('[data-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{video.pause();video.removeAttribute('src');video.load()});
}

function sequence(wrap){
  const grab=s=>$(s,wrap);
  const id=wrap.dataset.sequence,first=id==='two-doors',stage=grab('.bg-stage');
  const screen=grab('video'),media=grab('.bg-media'),poster=grab('.bg-poster');
  const home=grab('.bg-home'),copy=grab('.bg-film-copy'),next=grab('[data-next]'),notes=grab('.bg-notes');
  const cueButtons=all('[data-jump]',wrap),notesList=all('[data-start]',wrap);
  const range=grab('.bg-rail input'),label=grab('output'),last=Number(range.max);
  const chapters=first?notesList.map(b=>({start:+b.dataset.start,go:+b.dataset.go,still:+b.dataset.still})):
    [{start:0,go:0,still:0},{start:86,go:last,still:4}];
  let loaded=false,ready=false,failed=false,requested=-1,displayed=-1,selected=-1,rough=-1;
  let pinned=false,travel=0,start=0,target=0,frame=0,loop=0,metrics,inside;
  function seek(){
    // Only seek to the most recent requested frame. A long queue of old
    // frames would make the stair continue moving after a scroll reversal.
    if(failed||!ready||screen.seeking||displayed===requested)return;
    displayed=requested;
    screen.currentTime=(requested+.12)/24;
  }
  function onFrame(){
    if(screen.readyState<2)return;
    ready=true;
    if(Math.abs(requested-screen.currentTime*24)<3||displayed>=0)screen.classList.add('ready');
    seek();
  }
  function prepare(){
    if(loaded||quiet.matches||navigator.connection?.saveData)return;
    loaded=true;
    loadOnce(id).then(source=>{
      screen.preload='auto';screen.muted=true;screen.src=source;screen.load();
    });
  }
  screen.addEventListener('loadeddata',onFrame);
  screen.addEventListener('seeked',onFrame);
  screen.addEventListener('error',()=>{
    failed=true;screen.classList.remove('ready');show(frame,true);
  });
  function dock(value){
    if(!first)return;
    const {from,to,dx,dy}=metrics;
    const arrival=ease(value,66,135);
    const scale=mix(1,to/from,arrival);
    media.style.transform=`translate3d(calc(-50% + ${dx*arrival}px),calc(-50% + ${dy*arrival}px),0) scale(${scale})`;
    const k=ease(value,0,47);
    media.classList.toggle('bg-hold',value<.4);
    home.style.opacity=1-k;
    copy.style.opacity=ease(value,74,128);
    if(inside!==(value>=74)){
      inside=value>=74;
      wrap.classList.toggle('bg-inside',inside);
      home.inert=inside;
      home.setAttribute('aria-hidden',String(inside));
      copy.inert=!inside;
      copy.setAttribute('aria-hidden',String(!inside));
    }
  }
  function show(raw,force=false){
    frame=clamp(raw,0,last);
    const f=Math.round(frame);
    if(f===requested&&!force)return;
    requested=f;
    const index=chapters.reduce((s,c,j)=>f>=c.start?j:s,0);
    if(index!==selected||force){
      selected=index;
      cueButtons.forEach((b,i)=>press(b,i===selected));
      notesList.forEach((el,i)=>{el.hidden=i!==selected});
      if(next)$('span',next).textContent=selected===chapters.length-1?'See the site story':'Next scene';
    }
    if(!ready||failed){
      const still=first?(f<50?0:f<151?1:chapters[index].still):f<63?0:f<110?2:4;
      if(still!==rough){
        rough=still;
        if(still!==0)poster.src=path+id+'-'+still+'.webp';
        poster.hidden=still===0;
      }
    }
    const sec=f===last?Math.round((last+1)/24):Math.floor(f/24);
    label.textContent='00:'+pad(sec);
    range.value=f;
    range.setAttribute('aria-valuetext',cueButtons[index].textContent+', '+sec+' seconds');
    range.style.setProperty('--progress',100*f/last+'%');
    dock(frame);seek();
  }
  function approach(){
    loop=0;
    if(!pinned)return;
    const delta=target-frame;
    if(Math.abs(delta)<.53||Math.abs(delta)>118){show(target);return}
    show(frame+delta*.31);
    loop=requestAnimationFrame(approach);
  }
  function sync(){
    if(!pinned)return;
    target=clamp((scrollY-start)/travel)*last;
    if(Math.abs(target-frame)>.01&&!loop)loop=requestAnimationFrame(approach);
  }
  function measure(){
    pinned=!quiet.matches&&innerHeight>=(first?(compact.matches?580:531):645);
    wrap.classList.toggle('bg-pin',pinned);
    if(!first&&pinned&&(
      stage.scrollHeight>stage.clientHeight+2||
      grab('.bg-screen').clientWidth<246||
      grab('.bg-short-copy').offsetHeight+26>stage.clientHeight)){
      pinned=false;wrap.classList.remove('bg-pin');
    }
    if(first){
      const w=stage.clientWidth,h=stage.clientHeight;
      const from=Math.max(w,h*4/3);
      let to=Math.min(w*.562,h*.912),dx=-.175*w,dy=-.039*h;
      if(compact.matches){
        const above=grab('.bg-head').offsetTop+grab('.bg-head').offsetHeight+8;
        const bottom=grab('.bg-controls').offsetTop;
        const max=Math.max(132,bottom-above-notes.offsetHeight-32);
        to=Math.min(w*.9,h*.765,max*4/3);
        dx=0;
        const gap=Math.max(4,(bottom-above-notes.offsetHeight-to*.75)/3);
        dy=above+gap+.375*to-.5*h;
        stage.style.setProperty('--note-y',(above+gap*2+to*.75)+'px');
      }
      metrics={from,to,dx,dy};
      media.style.width=from+'px';
    }
    if(pinned){
      travel=wrap.offsetHeight-stage.offsetHeight;
      start=wrap.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(stage).top);
      frame=target=clamp((scrollY-start)/travel)*last;
    }
    show(frame,true);
  }
  function go(f){
    target=clamp(f,0,last);show(target);
    if(pinned)scrollTo({top:start+target/last*travel,behavior:'instant'});
  }
  cueButtons.forEach((b,i)=>b.addEventListener('click',()=>go(chapters[i].go)));
  range.addEventListener('input',()=>go(Number(range.value)));
  if(first){
    grab('[data-begin]').addEventListener('click',e=>{
      if(special(e))return;
      e.preventDefault();
      if(!pinned){
        go(137);measure();
        if(scrollY>0)scrollTo({top:0,behavior:'instant'});
      }else scrollTo({top:start+137/last*travel,behavior:'smooth'});
    });
    next.addEventListener('click',()=>{
      if(selected===chapters.length-1)$('#basement').scrollIntoView({behavior:quiet.matches?'instant':'smooth'});
      else go(chapters[selected+1].go);
    });
    grab('.bg-head a').addEventListener('click',e=>{
      if(special(e))return;
      e.preventDefault();go(0);measure();
      scrollTo({top:0,behavior:'instant'});
    });
    // Keyboard readers can bypass the full scroll travel using the chapter strip.
    cueButtons.forEach((b,i)=>b.setAttribute('aria-label','Scene '+(i+1)+', '+b.textContent.slice(2)));
  }
  if(first)prepare();else whenNear(wrap,820,prepare);
  const refresh=oncePerFrame(measure);
  measure();
  window.addEventListener('scroll',sync,{passive:true});
  window.addEventListener('resize',refresh);
  window.addEventListener('pageshow',refresh);
  quiet.addEventListener('change',()=>{if(!quiet.matches)prepare();refresh()});
  document.fonts?.ready.then(refresh);
  if('ResizeObserver' in window){
    const ro=new ResizeObserver(refresh);
    for(const n of [$('.bg-under'),$('.bg-garden'),$('.bg-suite')])ro.observe(n);
  }
}

function study(){
  const box=$('.bg-model'),canvas=$('canvas',box),still=$('.bg-static'),dialog=$('.bg-studio');
  const angles=all('[data-angle]'),pairs=all('.bg-pairs figure'),expand=$('[data-do=expand]');
  const expandPath=$('path',expand).getAttribute('d');
  const slice=$('#bg-slice'),caption=$('label',box);
  const states=[
    {angle:.14,tilt:.25,open:0,section:0,timber:0,uncover:0,door:0,zoom:.96},
    {angle:-.58,tilt:.45,open:1,section:0,timber:0,uncover:0,door:0,zoom:.98},
    {angle:.57,tilt:.69,open:0,section:1,timber:0,uncover:1,door:.93,zoom:.93},
    {angle:2.91,tilt:1.078,open:0,section:1,timber:1,uncover:1,door:.02,zoom:1.28}
  ];
  let view=1,draw,slot,drag=null,raf=0,previous=0;
  const live={...states[1]},target={...live};
  function request(){if(draw&&!raf)raf=requestAnimationFrame(update)}
  function update(now){
    raf=0;
    if(!draw)return;
    const a=quiet.matches?1:1-Math.exp(-clamp(now-previous,12,70)/(drag?45:115));
    previous=now;
    let moving=false;
    for(const name in target){
      const d=target[name]-live[name];
      if(Math.abs(d)<.001||a===1)live[name]=target[name];
      else{live[name]+=d*a;moving=true}
    }
    draw(live);
    if(moving)request();
  }
  function change(next){
    Object.assign(target,next);
    target.zoom=clamp(target.zoom,.62,1.79);
    target.tilt=clamp(target.tilt,.09,1.53);
    $('[data-do=in]').disabled=target.zoom>=1.79;
    $('[data-do=out]').disabled=target.zoom<=.62;
    request();
  }
  function choose(i){
    view=i;
    angles.forEach((b,n)=>{press(b,i===n);pairs[n].hidden=i!==n});
    if(!draw){
      still.src=path+'two-doors-'+angles[i].dataset.frame+'.webp';
      still.alt=$('figcaption',pairs[i]).textContent;
    }
    caption.textContent=i<2?'Lift roof':'Show formwork';
    slice.value=i%2?100:0;
    slice.style.setProperty('--progress',slice.value+'%');
    const next={...states[i]};
    // Take the short way around, even after an extended drag.
    next.angle+=Math.round((target.angle-next.angle)/(Math.PI*2))*Math.PI*2;
    change(next);
  }
  function resize(){
    if(!dialog.open){
      slot=document.createElement('div');
      slot.style.height=box.offsetHeight+'px';box.before(slot);
      dialog.append(box);
      $('path',expand).setAttribute('d','M5 5l14 14M5 19 19 5');
      expand.title='Close model';expand.setAttribute('aria-label',expand.title);
      dialog.showModal();expand.focus({preventScroll:true});request();
    }else dialog.close();
  }
  dialog.addEventListener('close',()=>{
    slot.replaceWith(box);
    $('path',expand).setAttribute('d',expandPath);
    expand.title='Expand model';expand.setAttribute('aria-label',expand.title);
    expand.focus({preventScroll:true});request();
  });
  angles.forEach((button,i)=>button.addEventListener('click',()=>choose(i)));
  all('[data-do]').forEach(button=>button.addEventListener('click',()=>{
    switch(button.dataset.do){
      case 'reset':choose(view);break;
      case 'expand':resize();break;
      default:change({zoom:target.zoom+(button.dataset.do==='in'?.18:-.18)});
    }
  }));
  slice.addEventListener('input',()=>{
    slice.style.setProperty('--progress',slice.value+'%');
    change({[view<2?'open':'timber']:Number(slice.value)/100});
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:target.angle,b:target.tilt};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    change({angle:drag.a+(drag.x-e.clientX)*4.5/canvas.clientWidth,tilt:drag.b+(e.clientY-drag.y)*2.2/canvas.clientHeight});
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null});
  canvas.addEventListener('keydown',e=>{
    if(special(e))return;
    switch(e.key){
      case 'ArrowLeft':change({angle:target.angle-.15});break;
      case 'ArrowRight':change({angle:target.angle+.15});break;
      case 'ArrowDown':change({tilt:target.tilt-.11});break;
      case 'ArrowUp':change({tilt:target.tilt+.11});break;
      case 'Home':choose(view);break;
      case '+':case '=':change({zoom:target.zoom+.18});break;
      case '-':change({zoom:target.zoom-.18});break;
      default:return;
    }
    e.preventDefault();
  });
  function fallback(){
    if(dialog.open)dialog.close();
    draw=null;box.classList.remove('is-live');canvas.hidden=true;
    choose(view);
  }
  expand.hidden=!dialog.showModal;
  choose(view);
  whenNear(box,580,async()=>{
    try{
      if(!window.WebGL2RenderingContext)return;
      const {createHouse}=await import('./bluegrass-house.js?v=1');
      draw=createHouse(canvas);
      canvas.hidden=false;draw(Object.assign(live,target));
      box.classList.add('is-live');
      canvas.addEventListener('webglcontextlost',fallback,{once:true});
      if('ResizeObserver' in window)new ResizeObserver(request).observe(canvas);
      else addEventListener('resize',request);
    }catch{fallback()}
  });
}

function basement(){
  const box=$('.bg-carousel'),deck=$('.bg-deck'),tabs=all('.bg-thumbs button'),slides=all('.bg-deck a'),notes=all('.bg-turns>div');
  let index=0,start;
  function show(i){
    index=(i+slides.length)%slides.length;
    slides.forEach((slide,n)=>{
      slide.inert=index!==n;
      slide.classList.toggle('is-current',index===n);
      press(tabs[n],index===n);
      notes[n].hidden=index!==n;
    });
    $('[data-counter]').textContent=pad(index+1);
  }
  all('[data-turn]').forEach(b=>b.addEventListener('click',()=>show(index+Number(b.dataset.turn))));
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>show(i)));
  box.addEventListener('keydown',e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));
    if(e.target.closest('.bg-thumbs'))tabs[index].focus({preventScroll:true});
    if(e.target.closest('.bg-deck'))slides[index].focus({preventScroll:true});
  });
  deck.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  deck.addEventListener('touchend',e=>{
    if(!start)return;
    const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(x)>Math.max(45,Math.abs(y)*1.5)){if(e.cancelable)e.preventDefault();show(index-Math.sign(x))}
    start=null;
  },{passive:false});
  show(0);
}
function album(){
  const buttons=all('[data-select]'),entries=all('figure[data-key]'),more=$('[data-all]');
  const viewer=document.querySelector('dialog.viewer');
  function choose(value){
    buttons.forEach(b=>press(b,b.dataset.select===value));
    let count=0;
    for(const el of entries){
      el.hidden=value==='Highlights'?!el.hasAttribute('data-pick'):value!=='All'&&value!==el.dataset.group;
      if(!el.hidden)count++;
    }
    $('[data-count]').textContent=count+' of '+entries.length+' images';
    more.hidden=count===entries.length;
  }
  buttons.forEach(b=>b.addEventListener('click',()=>choose(b.dataset.select)));
  more.addEventListener('click',()=>{
    choose('All');buttons[1].focus({preventScroll:true});$('#album').scrollIntoView({behavior:quiet.matches?'instant':'smooth'});
  });
  choose('Highlights');
  function hash(){if(entries.some(e=>'#'+e.id===location.hash))choose('All')}
  hash();addEventListener('hashchange',hash);
  if(viewer?.showModal)all('[data-open]').forEach(a=>a.addEventListener('click',e=>{
    if(special(e))return;
    const target=entries.find(el=>el.dataset.key===a.dataset.open);
    if(!target)return;
    e.preventDefault();
    viewer.addEventListener('close',()=>a.focus({preventScroll:true}),{once:true});
    $('a[data-large]',target).click();
  }));
}
function navigation(){
  const nav=$('.bg-nav'),links=all('.bg-nav>div a'),sections=links.map(link=>$(link.hash));
  const photos=all('.bg-duo .bg-photo,.bg-steps .bg-photo,.bg-roof .bg-photo,.bg-dusk .bg-photo,.bg-last .bg-photo');
  photos.forEach(a=>a.classList.add('bg-slow'));
  let active=-1;
  const update=oncePerFrame(()=>{
    const y=document.querySelector('.mast').offsetHeight+nav.offsetHeight,h=innerHeight;
    const at=sections.map(el=>el.getBoundingClientRect().top);
    const distance=article.getBoundingClientRect().bottom-at[0]-h+y;
    const i=at.reduce((here,top,j)=>top<y+h*.24?j:here,0);
    const rects=quiet.matches?[]:photos.map(a=>a.getBoundingClientRect());
    if(active!==i){
      active=i;links.forEach((a,j)=>i===j?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
    }
    nav.style.setProperty('--read',clamp((y-at[0])/Math.max(distance,1)));
    rects.forEach((box,j)=>{
      if(box.bottom<=0||box.top>h)return;
      photos[j].style.setProperty('--drift',((h-box.top)/(h+box.height)-.5)*4.65+'%');
    });
  });
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',update);
  update();
}
if(article){
  const h1=$('#project-title'),end=document.createElement('em');
  end.textContent='Node';h1.replaceChildren('Bluegrass ',end);
  article.classList.add('bg-ready');
  const trace=$('[data-trace]');
  trace.addEventListener('click',()=>{
    const on=$('.bg-stairs').classList.toggle('draw');
    press(trace,on);
    $('span',trace).textContent=on?'Show photographs':'Trace the eight boards';
  });
  theatre();basement();album();navigation();
  all('[data-sequence]').forEach(sequence);
  study();
}
