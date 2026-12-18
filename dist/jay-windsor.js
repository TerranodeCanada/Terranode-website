(()=>{
  'use strict';
  const page=document.querySelector('.jb'); if(!page)return;
  const $=(sel,el=page)=>el.querySelector(sel), all=(sel,el=page)=>[...el.querySelectorAll(sel)];
  const views=new Map(all('figure[data-jb]').map(n=>[n.dataset.jb,n]));
  const inline=all('.jb-clip video');
  const haltClips=except=>inline.filter(v=>v!==except).forEach(v=>v.pause());
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  for (const v of inline){
    const start=$('.jb-play',v.closest('figure'));
    const hide=()=>{v.hidden=true;start.hidden=false};
    hide();
    v.addEventListener('ended',hide);
    v.addEventListener('play',()=>haltClips(v));
    start.onclick=async()=>{
      haltClips(v);
      start.hidden=true;v.hidden=false;v.currentTime=0;
      try {await v.play();v.focus({preventScroll:true})}
      catch{if(!v.error)return;hide();start.textContent='Retry video'}
    };
  }
  const last=$('.jb-last'),choices=all('[data-expand]');
  function expand(i){
    choices.forEach((button,k)=>{
      button.setAttribute('aria-pressed',String(i===k));
      last.children[k].classList.toggle('jb-current',i===k);
    });
    last.dataset.selected=String(i)
  }
  expand(2);$('.jb-choice').hidden=false;
  choices.forEach((b,i)=>{b.onclick=()=>expand(i)});
  const viewer=document.querySelector('dialog.viewer');
  if(viewer){
    const label=document.createElement('div');
    label.className='jb-glass';label.hidden=true;viewer.append(label);
    const frames=new Map(all('[data-large]').map(el=>[el.href,el]));
    const slot=$('.full-frame',viewer);
    new MutationObserver(()=>{
      const link=frames.get($('img',slot)?.src);
      if(!link){label.hidden=true;return}
      haltClips();
      label.textContent=link.dataset.stage+(link.closest('.jb-clip')?' · Film still':'');
      label.hidden=false;
      const j=[...last.children].indexOf(link.closest('figure'));
      if(j>=0&&matchMedia('(max-width:700px)').matches)expand(j)
    }).observe(slot,{childList:true})
  }
  const film=$('.jb-reel'),board=$('.jb-screen'),controls=all('[data-clip]'),toggle=$('.jb-toggle');
  let index=0,clock=0,active=false,handled=false,video=null,lastTime=0,frame=0,token=0;
  const limit=()=>Number(controls[index].dataset.time);
  const end=()=>index===controls.length-1&&clock>=limit();
  const progress=()=>controls[index].style.setProperty('--pct',Math.min(1,clock/limit()));
  function tick(t){
    if(!active||!handled||!film.open)return;
    if(video)clock=video.currentTime;
    else if(lastTime)clock+=(t-lastTime)/1000;
    lastTime=t;
    if(!less.matches)progress();
    if(video?video.ended:clock>=limit()){
      clock=limit();progress();
      if(end())run(false);else show(index+1);
      return
    }
    frame=requestAnimationFrame(tick)
  }
  function run(go){
    active=go;cancelAnimationFrame(frame);lastTime=0;
    toggle.toggleAttribute('data-paused',!go);
    toggle.setAttribute('aria-label',go?'Pause film':end()?'Replay film':'Play film');
    if(!go)video?.pause();
    if(!go||!handled)return;
    if(video){
      const current=video;
      current.play().catch(error=>{
        if(current===video&&error.name!=='AbortError')run(false)
      })
    }
    frame=requestAnimationFrame(tick)
  }
  async function show(i){
    const pass=++token;
    cancelAnimationFrame(frame);
    handled=false;video?.pause();video=null;clock=lastTime=0;
    index=(i+controls.length)%controls.length;
    controls.forEach((b,k)=>{
      if(k===index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
      b.style.setProperty('--pct',k<index?1:0)
    });
    const b=controls[index],keys=b.dataset.clip.split(' ');
    $('.jb-time').textContent=String(index+1).padStart(2,'0')+' / '+controls.length;
    $('.jb-transport small').textContent=b.dataset.when;
    $('.jb-transport p').textContent=b.dataset.title;
    board.setAttribute('aria-busy','true');
    const row=document.createElement('div');let total=0;
    row.className='jb-film-row '+['','solo','duo','trio'][keys.length];
    const decodes=[];
    for(const name of keys){
      const figure=views.get(name),source=$('video',figure),still=$('img',figure);
      const pane=document.createElement('div');pane.className='jb-film-slot';
      const ratio=Number(still.getAttribute('width'))/Number(still.getAttribute('height'));total+=ratio;
      pane.style.setProperty('--ratio',ratio);
      const photo=new Image();photo.alt=still.alt;photo.sizes=keys.length===1?'95vw':'55vw';
      if(still.srcset)photo.srcset=still.srcset;photo.src=still.src;
      pane.append(photo);
      if(source){
        const clip=source.cloneNode(false);video=clip;clip.hidden=false;clip.controls=false;clip.preload='auto';clip.muted=true;
        clip.addEventListener('error',()=>{
          if(pass!==token)return;
          clip.remove();video=null;lastTime=0;
          $('.jb-transport small').textContent=b.dataset.when+' · Film still'
        },{once:true});
        pane.append(clip)
      }else decodes.push(photo.decode());
      row.append(pane)
    }
    row.style.setProperty('--array',total);row.style.setProperty('--height','100%');
    if(!video)await Promise.allSettled(decodes);
    if(token!==pass||!film.open)return;
    board.replaceChildren(row);board.removeAttribute('aria-busy');handled=true;run(active)
  }
  function changePlay(){
    if(end()){active=true;show(0)}else run(!active)
  }
  if(film.showModal){
    all('[data-jb-watch]').forEach(button=>{
      button.hidden=false;
      button.onclick=()=>{haltClips();film.showModal();$('.jb-close').focus();active=true;show(0)}
    });
    $('.jb-close').onclick=()=>film.close();
    film.addEventListener('close',()=>{token++;run(false);video=null;handled=false;board.replaceChildren()});
    toggle.onclick=changePlay;
    all('[data-jump]').forEach(b=>b.onclick=()=>show(index+Number(b.dataset.jump)));
    controls.forEach((b,i)=>b.onclick=()=>show(i));
    film.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1))}
      else if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();changePlay()}
    });
    let start;
    board.addEventListener('touchstart',e=>{start=e.touches[0].clientX},{passive:true});
    board.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>65)show(index+(dx<0?1:-1))},{passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){haltClips();if(film.open)run(false)}})
  }
  // The offline copy also carries plan and ceiling renderings for non-WebGL devices.
  const stage=$('.jb-stage'),canvas=$('canvas',stage),poster=$('img',stage),note=$('.jb-readout'),hint=$('.jb-hint');
  const tab=all('[data-pose]'),lift=$('#lift-baffles'),handle=$('.jb-start');
  const presets={
    room:{angle:.87,tilt:.54,lift:.6,zoom:1,focus:'room',name:'cutaway',text:note.textContent},
    plan:{angle:Math.PI/2,tilt:Math.PI/2-.0002,lift:0,zoom:1,focus:'plan',name:'plan',text:'The entrance is on the left. Window seats give way to booths, then the counter. The clear aisle runs between the counter and the row of tables.'},
    roof:{angle:.46,tilt:-.5,lift:0,zoom:1,focus:'roof',name:'baffles',text:'Look up from below. Track lights run beside each set of panels. Thin hangers hold the curved profiles clear of the lights.'}
  };
  const alternatives={room:poster.alt,plan:'Plan with the storefront, counter, central aisle and tables.',roof:'Two banks of suspended blue and yellow panels at right angles.'};
  let paint,state={...presets.room},fallback=false,drag;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function draw(){
    if(paint&&!fallback){
      paint(state);
      all('[data-zoom]').forEach(b=>b.disabled=Number(b.dataset.zoom)>0?state.zoom>=1.67:state.zoom<=.74)
    }
  }
  function select(id){
    state={...presets[id]};
    tab.forEach(b=>b.setAttribute('aria-pressed',String(id===b.dataset.pose)));
    note.textContent=state.text;
    lift.value=state.lift*100;$('.jb-lift output').textContent=lift.value+'%';
    $('.jb-lift').hidden=fallback||id!=='room';
    if(fallback){
      poster.alt=alternatives[id];
      poster.src=poster.dataset[id]||'assets/stories/jb-'+state.name+'.webp'
    }else{
      hint.textContent=id==='plan'?'Drag to turn the plan':'Drag to rotate';draw()
    }
  }
  function stills(){
    fallback=true;canvas.hidden=true;poster.hidden=false;handle.hidden=true;$('.jb-orbit').hidden=true;$('.jb-options').hidden=false;
    hint.textContent='Static views · Interactive 3D unavailable on this device';
    select('room')
  }
  tab.forEach(b=>b.onclick=()=>select(b.dataset.pose));
  handle.hidden=false;
  handle.onclick=async()=>{
    handle.disabled=true;hint.textContent='Preparing the cutaway…';
    try{
      const [T,M]=await Promise.all([import('./assets/vendor/three-170.js'),import('./jay-windsor-model.js?v=1')]);
      paint=M.windsorRoom(T,canvas);
      canvas.hidden=false;poster.hidden=handle.hidden=true;
      $('.jb-options').hidden=$('.jb-orbit').hidden=false;
      select('room');
      new ResizeObserver(draw).observe(canvas);
      canvas.addEventListener('webglcontextlost',stills);
      canvas.focus({preventScroll:true})
    }catch{stills()}
  };
  lift.oninput=()=>{state.lift=Number(lift.value)/100;$('.jb-lift output').textContent=lift.value+'%';draw()};
  const rotate=(n)=>{state.angle+=n*.226;draw()};
  const zoom=(n)=>{state.zoom=clamp(state.zoom+n*.15,.74,1.67);draw()};
  const tilt=(n)=>{if(state.focus!=='plan')state.tilt=clamp(state.tilt+n,state.focus==='roof'?-1.35:.08,1.42)};
  all('[data-spin]').forEach(b=>b.onclick=()=>rotate(Number(b.dataset.spin)));
  all('[data-zoom]').forEach(b=>b.onclick=()=>zoom(Number(b.dataset.zoom)));
  $('[data-home]').onclick=()=>select('room');
  canvas.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight')rotate(1);else if(e.key==='ArrowLeft')rotate(-1);
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){tilt(e.key==='ArrowUp'?.1:-.1);draw()}
    else if(e.key==='Home')select('room');
    else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?-1:1);
    else return;
    e.preventDefault()
  });
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
  };
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    state.angle-=(e.clientX-drag.x)*4.4/canvas.clientWidth;
    tilt((e.clientY-drag.y)*2.4/canvas.clientHeight);
    drag={x:e.clientX,y:e.clientY};draw()
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null};
})();
