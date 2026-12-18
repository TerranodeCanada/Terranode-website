(()=>{
  'use strict';
  const page=document.querySelector('.pk'); if(!page)return;
  const $=(sel,el=page)=>el.querySelector(sel), all=(sel,el=page)=>[...el.querySelectorAll(sel)];
  const views=new Map(all('figure[data-pk]').map(n=>[n.dataset.pk,n]));
  const inline=all('.pk-clip video');
  const haltClips=except=>inline.filter(v=>v!==except).forEach(v=>v.pause());
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  for (const v of inline){
    const start=$('.pk-play',v.closest('figure'));
    const hide=()=>{v.hidden=true;start.hidden=false};
    hide();
    v.addEventListener('ended',hide);
    v.addEventListener('play',()=>haltClips(v));
    start.onclick=async()=>{
      haltClips(v);
      start.hidden=true;v.hidden=false;v.currentTime=0;
      try {await v.play();v.focus({preventScroll:true})}
      catch{hide();start.textContent='Retry video'}
    };
  }
  // Mirror earlier exposures without duplicating the shared gallery or file data.
  const front=views.get('room'),mirrors=$('.pk-mirrors'),legend=$('.pk-legend'),periods=all('[data-period]');
  const names=['June 2025 · Before drywall','September 2025 · Cabinet installation','The finished room'];
  legend.hidden=false;
  function enlarge(key){
    const launcher=document.activeElement;
    const dialog=document.querySelector('dialog.viewer');
    if(launcher instanceof HTMLElement)dialog?.addEventListener('close',()=>launcher.focus({preventScroll:true}),{once:true});
    $('[data-large]',views.get(key)).click()
  }
  periods.forEach((button,i)=>button.onclick=()=>{
    const finished=i===2;
    periods.forEach(n=>n.setAttribute('aria-pressed',String(n===button)));
    mirrors.replaceChildren();
    if(!finished)for(const key of button.dataset.period.split(' ')){
      const img=$('img',views.get(key)).cloneNode(false),more=document.createElement('button');
      img.removeAttribute('data-shot');img.loading='eager';img.sizes='45vw';
      more.type='button';more.setAttribute('aria-label','Enlarge photograph. '+img.alt);
      more.onclick=()=>enlarge(key);more.append(img);mirrors.append(more)
    }
    $('.pk-legend p').textContent=names[i];
    front.hidden=!finished;mirrors.hidden=finished;
  });
  for(const study of all('.pk-compare')){
    const input=$('input',study),update=()=>{
      study.style.setProperty('--split',input.value+'%');
      input.setAttribute('aria-valuetext',input.value+'% finished photograph, '+(100-input.value)+'% virtual staging')
    };
    input.oninput=update;update();study.classList.add('pk-ready');
    for(const n of all('input,.pk-divider,.pk-labels',study))n.hidden=false;
    for(const a of all('a',study)){a.tabIndex=-1;a.setAttribute('aria-hidden','true')}
    all('[data-enlarge]',study).forEach(b=>b.onclick=()=>enlarge(b.dataset.enlarge));
  }
  const original=$('[data-original]');
  original.hidden=false;original.onclick=()=>enlarge('room');
  const drawing=$('.pk-draw');
  if('IntersectionObserver' in window&&!less.matches){
    drawing.classList.add('pk-dormant');
    const ink=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){drawing.classList.remove('pk-dormant');ink.disconnect()}
    },{threshold:.15});
    ink.observe(drawing)
  }
  const viewer=document.querySelector('dialog.viewer');
  if(viewer){
    const label=document.createElement('div');
    label.className='pk-glass';label.hidden=true;viewer.append(label);
    const frames=new Map(all('[data-large]').map(el=>[el.href,el]));
    const slot=$('.full-frame',viewer);
    new MutationObserver(()=>{
      const link=frames.get($('img',slot)?.src);
      if(!link){label.hidden=true;return}
      haltClips();
      label.textContent=link.dataset.stage+(link.closest('.pk-clip')?' · Film still':'');
      label.hidden=false;
    }).observe(slot,{childList:true})
  }
  const film=$('.pk-reel'),board=$('.pk-screen'),controls=all('[data-clip]'),toggle=$('.pk-toggle');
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
    $('.pk-time').textContent=String(index+1).padStart(2,'0')+' / '+controls.length;
    $('.pk-transport small').textContent=b.dataset.when;
    $('.pk-transport p').textContent=b.dataset.title;
    board.setAttribute('aria-busy','true');
    const row=document.createElement('div');let total=0;
    row.className='pk-film-row '+['','solo','duo','trio'][keys.length];
    const decodes=[];
    for(const name of keys){
      const figure=views.get(name),source=$('video',figure),still=$('img',figure);
      const pane=document.createElement('div');pane.className='pk-film-slot';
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
          $('.pk-transport small').textContent=b.dataset.when+' · Film still'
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
    all('[data-pk-watch]').forEach(button=>{
      button.hidden=false;
      button.onclick=()=>{haltClips();film.showModal();$('.pk-close').focus();active=true;show(0)}
    });
    $('.pk-close').onclick=()=>film.close();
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
  // The offline copy also carries three renderings for non-WebGL devices.
  const stage=$('.pk-stage'),canvas=$('canvas',stage),poster=$('img',stage),note=$('.pk-readout'),hint=$('.pk-hint');
  const tab=all('[data-pose]'),hoist=$('#pk-hoist'),handle=$('.pk-start');
  const home={angle:-.52,tilt:.408,lift:.82,zoom:1};
  const presets={
    shell:{...home,tilt:.325,focus:'shell',text:'Three high windows bring light across the slab. The open ceiling shows the joists and the beam above the living area.'},
    frame:{...home,tilt:.325,focus:'frame',text:'The studs turn in at each window. Look below the first sill for the water lines and the drain that will sit inside the sink cabinet.'},
    room:{...home,focus:'room',text:note.textContent}
  };
  const alternatives={room:poster.alt,shell:'A bare slab and insulated walls under the joists, with two high windows along the back and a third at the end.',frame:'Timber framing outlines the windows. The supply pipes and the drain rise under the first window.'};
  let paint,state={...presets.room},fallback=true,drag;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function draw(){
    if(paint&&!fallback){
      paint(state);
      all('[data-zoom]').forEach(b=>b.disabled=Number(b.dataset.zoom)>0?state.zoom>=1.67:state.zoom<=.74)
    }
  }
  function select(id){
    state={...presets[id],lift:state.lift};
    tab.forEach(b=>b.setAttribute('aria-pressed',String(id===b.dataset.pose)));
    note.textContent=state.text;
    hoist.value=Math.round(state.lift*100);$('.pk-light output').textContent=hoist.value+'%';
    $('.pk-light').hidden=fallback||id==='room';
    if(fallback){
      poster.alt=alternatives[id];
      poster.src=poster.dataset[id]||'assets/stories/pk-'+state.focus+'.webp'
    }else{
      hint.textContent='Drag to rotate';draw()
    }
  }
  function stills(){
    fallback=true;canvas.hidden=true;poster.hidden=false;handle.hidden=true;$('.pk-orbit').hidden=true;$('.pk-options').hidden=false;
    hint.textContent='Static views · Interactive 3D unavailable on this device';
    select(state.focus)
  }
  tab.forEach(b=>b.onclick=()=>select(b.dataset.pose));
  $('.pk-options').hidden=false;
  handle.hidden=false;
  handle.onclick=async()=>{
    handle.disabled=true;hint.textContent='Preparing the cutaway…';
    try{
      const [T,M]=await Promise.all([import('./assets/vendor/three-170.js'),import('./pickering-model.js?v=1')]);
      paint=M.kitchen(T,canvas);fallback=false;
      canvas.hidden=false;poster.hidden=handle.hidden=true;
      $('.pk-options').hidden=$('.pk-orbit').hidden=false;
      select(state.focus);
      new ResizeObserver(draw).observe(canvas);
      canvas.addEventListener('webglcontextlost',stills);
      canvas.focus({preventScroll:true})
    }catch{stills()}
  };
  hoist.oninput=()=>{state.lift=Number(hoist.value)/100;$('.pk-light output').textContent=hoist.value+'%';draw()};
  const rotate=(n)=>{state.angle+=n*.226;draw()};
  const zoom=(n)=>{state.zoom=clamp(state.zoom+n*.15,.74,1.67);draw()};
  const tilt=(n)=>{state.tilt=clamp(state.tilt+n,.08,1.42)};
  all('[data-spin]').forEach(b=>b.onclick=()=>rotate(Number(b.dataset.spin)));
  all('[data-zoom]').forEach(b=>b.onclick=()=>zoom(Number(b.dataset.zoom)));
  const reset=()=>{state={...presets.room};select('room')};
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
