(()=>{
  'use strict';
  const page=document.querySelector('.rr'); if(!page)return;
  const $=(sel,el=page)=>el.querySelector(sel), all=(sel,el=page)=>[...el.querySelectorAll(sel)];
  const views=new Map(all('figure[data-rr]').map(n=>[n.dataset.rr,n]));
  const inline=all('.rr-clip video');
  const haltClips=except=>inline.filter(v=>v!==except).forEach(v=>v.pause());
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  for (const v of inline){
    const start=$('.rr-play',v.closest('figure'));
    const hide=()=>{v.hidden=true;start.hidden=false};
    hide();
    v.addEventListener('ended',hide);
    v.addEventListener('play',()=>haltClips(v));
    start.onclick=async()=>{
      haltClips(v);
      v.poster=$('img',v.closest('figure')).currentSrc;
      start.hidden=true;v.hidden=false;v.currentTime=0;
      try {await v.play();v.focus({preventScroll:true})}
      catch{hide();start.textContent='Retry video'}
    };
  }
  // Show two details of the original slab in place. The large viewer keeps
  // the uncropped photograph, even when a detail is selected.
  const detail=$('.rr-slab'),links=all('[data-detail]'),caption=$('figcaption',detail);
  const words=[caption.lastChild.textContent,'A dark vein branches across the opaque end of the island.','The stone glows just below the black glass cooktop.'];
  $('.rr-inspect').hidden=false;caption.setAttribute('aria-live','polite');
  links.forEach((button,index)=>{
    button.onclick=()=>{
      detail.dataset.selected=String(index);
      caption.lastChild.textContent=words[index];
      links.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      if(index>0){
        const img=$('img',detail);
        // A closer crop needs more pixels than the CSS width suggests.
        if(img.srcset)img.sizes='2350px'
      }
    }
  });
  const drawing=$('.rr-plate');
  if('IntersectionObserver' in window&&!less.matches){
    drawing.classList.add('rr-dormant');
    const ink=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){drawing.classList.remove('rr-dormant');ink.disconnect()}
    },{threshold:.18});
    ink.observe(drawing)
  }
  const viewer=document.querySelector('dialog.viewer');
  if(viewer){
    const label=document.createElement('div');
    label.className='rr-glass';label.hidden=true;viewer.append(label);
    const frames=new Map(all('[data-large]').map(el=>[el.href,el]));
    const slot=$('.full-frame',viewer);
    new MutationObserver(()=>{
      const link=frames.get($('img',slot)?.src);
      if(!link){label.hidden=true;return}
      haltClips();
      label.textContent=link.dataset.stage+(link.closest('.rr-clip')?' · Film still':'');
      label.hidden=false;
    }).observe(slot,{childList:true})
  }
  const film=$('.rr-reel'),board=$('.rr-screen'),controls=all('[data-clip]'),toggle=$('.rr-toggle');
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
    $('.rr-time').textContent=String(index+1).padStart(2,'0')+' / '+controls.length;
    $('.rr-transport small').textContent=b.dataset.when;
    $('.rr-transport p').textContent=b.dataset.title;
    board.setAttribute('aria-busy','true');
    const row=document.createElement('div');let total=0;
    row.className='rr-film-row '+['','solo','duo','trio'][keys.length];
    const decodes=[];
    for(const name of keys){
      const figure=views.get(name),source=$('video',figure),still=$('img',figure);
      const pane=document.createElement('div');pane.className='rr-film-slot';
      const ratio=Number(still.getAttribute('width'))/Number(still.getAttribute('height'));total+=ratio;
      pane.style.setProperty('--ratio',ratio);
      const photo=new Image();photo.alt=still.alt;photo.sizes=keys.length===1?'95vw':'55vw';
      if(still.srcset)photo.srcset=still.srcset;photo.src=still.src;
      pane.append(photo);
      if(source){
        const clip=source.cloneNode(false);video=clip;clip.removeAttribute('poster');clip.hidden=false;clip.controls=false;clip.preload='auto';clip.muted=true;
        clip.addEventListener('error',()=>{
          if(pass!==token)return;
          clip.remove();video=null;lastTime=0;
          $('.rr-transport small').textContent=b.dataset.when+' · Film still'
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
    all('[data-rr-watch]').forEach(button=>{
      button.hidden=false;
      button.onclick=()=>{haltClips();film.showModal();$('.rr-close').focus();active=true;show(0)}
    });
    $('.rr-close').onclick=()=>film.close();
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
  // The offline copy also carries plan and island renderings for non-WebGL devices.
  const stage=$('.rr-stage'),canvas=$('canvas',stage),poster=$('img',stage),note=$('.rr-readout'),hint=$('.rr-hint');
  const tab=all('[data-pose]'),light=$('#rr-brightness'),handle=$('.rr-start');
  const presets={
    room:{angle:-.805,tilt:.536,light:1,zoom:1,focus:'room',text:note.textContent},
    plan:{angle:Math.PI/2,tilt:Math.PI/2-.0001,light:1,zoom:1,focus:'plan',text:'The plan cuts just above the taps. Four seats occupy the window side. The sink and refrigerator sit opposite the island, with the range to the right.'},
    island:{angle:-1.05,tilt:.55,light:1,zoom:1,focus:'island',text:'The overhang gives the stools room to tuck in. Turn the island around to see the drawers and appliance on the other face.'}
  };
  const alternatives={room:poster.alt,plan:'A horizontal cut through the kitchen showing the two sides of the island, sink and range.',island:'Four brass-legged stools below a veined island with lit end doors.'};
  let paint,state={...presets.room},fallback=false,drag;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function draw(){
    if(paint&&!fallback){
      paint(state);
      all('[data-zoom]').forEach(b=>b.disabled=Number(b.dataset.zoom)>0?state.zoom>=1.67:state.zoom<=.74)
    }
  }
  function select(id){
    state={...presets[id],light:fallback?1:state.light};
    tab.forEach(b=>b.setAttribute('aria-pressed',String(id===b.dataset.pose)));
    note.textContent=state.text;
    light.value=Math.round(state.light*100);$('.rr-light output').textContent=light.value+'%';
    $('.rr-light').hidden=fallback;
    if(fallback){
      poster.alt=alternatives[id];
      poster.src=poster.dataset[id]||'assets/stories/rr-'+state.focus+'.webp'
    }else{
      hint.textContent=id==='plan'?'Drag to turn the plan':'Drag to rotate';draw()
    }
  }
  function stills(){
    fallback=true;canvas.hidden=true;poster.hidden=false;handle.hidden=true;$('.rr-orbit').hidden=true;$('.rr-options').hidden=false;
    hint.textContent='Static views · Interactive 3D unavailable on this device';
    select('room')
  }
  tab.forEach(b=>b.onclick=()=>select(b.dataset.pose));
  handle.hidden=false;
  handle.onclick=async()=>{
    handle.disabled=true;hint.textContent='Preparing the cutaway…';
    try{
      const [T,M]=await Promise.all([import('./assets/vendor/three-170.js'),import('./royal-rouge-model.js?v=2')]);
      paint=M.kitchen(T,canvas);
      canvas.hidden=false;poster.hidden=handle.hidden=true;
      $('.rr-options').hidden=$('.rr-orbit').hidden=false;
      select('room');
      new ResizeObserver(draw).observe(canvas);
      canvas.addEventListener('webglcontextlost',stills);
      canvas.focus({preventScroll:true})
    }catch{stills()}
  };
  light.oninput=()=>{state.light=Number(light.value)/100;$('.rr-light output').textContent=light.value+'%';draw()};
  const rotate=(n)=>{state.angle+=n*.226;draw()};
  const zoom=(n)=>{state.zoom=clamp(state.zoom+n*.15,.74,1.67);draw()};
  const tilt=(n)=>{if(state.focus!=='plan')state.tilt=clamp(state.tilt+n,.08,1.42)};
  all('[data-spin]').forEach(b=>b.onclick=()=>rotate(Number(b.dataset.spin)));
  all('[data-zoom]').forEach(b=>b.onclick=()=>zoom(Number(b.dataset.zoom)));
  const reset=()=>{state.light=1;select('room')};
  $('[data-home]').onclick=reset;
  canvas.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight')rotate(1);else if(e.key==='ArrowLeft')rotate(-1);
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){tilt(e.key==='ArrowUp'?.1:-.1);draw()}
    else if(e.key==='Home')reset();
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
