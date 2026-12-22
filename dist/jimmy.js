(()=>{
  'use strict';
  const page=document.querySelector('.jj'); if(!page)return;
  const $=(sel,el=page)=>el.querySelector(sel), all=(sel,el=page)=>[...el.querySelectorAll(sel)];
  const views=new Map(all('figure[data-jj]').map(n=>[n.dataset.jj,n]));
  const inline=all('.jj-clip video');
  const haltClips=except=>inline.filter(v=>v!==except).forEach(v=>v.pause());
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  for (const v of inline){
    const start=$('.jj-play',v.closest('figure'));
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
  const viewer=document.querySelector('dialog.viewer');
  if(viewer){
    const label=document.createElement('div');
    label.className='jj-glass';label.hidden=true;viewer.append(label);
    const frames=new Map(all('[data-large]').map(el=>[el.href,el]));
    const slot=$('.full-frame',viewer);
    new MutationObserver(()=>{
      const link=frames.get($('img',slot)?.src);
      if(!link){label.hidden=true;return}
      haltClips();
      label.textContent=link.dataset.stage+(link.closest('.jj-clip')?' · Film still':'');
      label.hidden=false;
    }).observe(slot,{childList:true})
  }
  const film=$('.jj-reel'),board=$('.jj-screen'),controls=all('[data-clip]'),toggle=$('.jj-toggle');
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
    $('.jj-time').textContent=String(index+1).padStart(2,'0')+' / '+controls.length;
    $('.jj-transport small').textContent=b.dataset.when;
    $('.jj-transport p').textContent=b.dataset.title;
    board.setAttribute('aria-busy','true');
    const row=document.createElement('div');let total=0;
    row.className='jj-film-row '+['','solo','duo','trio'][keys.length];
    const decodes=[];
    for(const name of keys){
      const figure=views.get(name),source=$('video',figure),still=$('img',figure);
      const pane=document.createElement('div');pane.className='jj-film-slot';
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
          $('.jj-transport small').textContent=b.dataset.when+' · Film still'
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
    all('[data-jj-watch]').forEach(button=>{
      button.hidden=false;
      button.onclick=()=>{haltClips();film.showModal();$('.jj-close').focus();active=true;show(0)}
    });
    $('.jj-close').onclick=()=>film.close();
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
  const stage=$('.jj-stage'),canvas=$('canvas',stage),poster=$('img',stage),note=$('.jj-readout'),hint=$('.jj-hint');
  const tab=all('[data-pose]'),hoist=$('#jj-hoist'),handle=$('.jj-start');
  const home={angle:-.78,tilt:.34,lift:0,zoom:1};
  const presets={
    order:{...home,focus:'order',text:note.textContent},
    prep:{...home,angle:-2.5,tilt:.69,focus:'prep',text:'Step behind the glass. Ingredient pans and a stainless ledge run along the work side of the counter, with the oven and rack behind. The back wall and overhead bulkhead open for this view.'},
    pickup:{...home,angle:.69,tilt:.32,focus:'pickup',text:'Look back from the pickup end. The glass screen follows the long counter to the red end panel. Lift the cladding to reveal the steel framework behind its clean outer face.'}
  };
  const alternatives={order:poster.alt,prep:'An open model of the preparation line, with ingredient pans, worktops, storage, the oven and tray rack.',pickup:'The counter seen from the pickup end, with the long glass screen and red return.'};
  let paint,state={...presets.order},fallback=true,drag;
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
    hoist.value=Math.round(state.lift*100);$('.jj-light output').textContent=hoist.value+'%';
    $('.jj-light').hidden=fallback||id==='prep';
    if(fallback){
      poster.alt=alternatives[id];
      poster.src='assets/stories/folio-jj-'+state.focus+'.webp'
    }else{
      hint.textContent='Drag to rotate';draw()
    }
  }
  function stills(){
    fallback=true;canvas.hidden=true;poster.hidden=false;handle.hidden=true;$('.jj-orbit').hidden=true;$('.jj-options').hidden=false;
    hint.textContent='Static views · Interactive 3D unavailable on this device';
    select(state.focus)
  }
  tab.forEach(b=>b.onclick=()=>select(b.dataset.pose));
  $('.jj-options').hidden=false;
  handle.hidden=false;
  handle.onclick=async()=>{
    handle.disabled=true;hint.textContent='Preparing the counter…';
    try{
      const {build,shot}=await import('./fitout-view.js');
      const model=await build(canvas,'jj');
      paint=state=>{
        const p=shot('jj',state.focus),start=presets[state.focus];
        model.draw({...p,angle:p.angle+state.angle-start.angle,
          tilt:clamp(p.tilt+state.tilt-start.tilt,.12,1.56),
          zoom:state.zoom,part:'band',spread:state.focus==='prep'?0:state.lift});
      };
      fallback=false;
      canvas.hidden=false;poster.hidden=handle.hidden=true;
      $('.jj-options').hidden=$('.jj-orbit').hidden=false;
      select(state.focus);
      new ResizeObserver(draw).observe(canvas);
      canvas.addEventListener('webglcontextlost',stills);
      canvas.focus({preventScroll:true})
    }catch{stills()}
  };
  hoist.oninput=()=>{state.lift=Number(hoist.value)/100;$('.jj-light output').textContent=hoist.value+'%';draw()};
  const rotate=(n)=>{state.angle+=n*.226;draw()};
  const zoom=(n)=>{state.zoom=clamp(state.zoom+n*.15,.74,1.67);draw()};
  const tilt=(n)=>{state.tilt=clamp(state.tilt+n,.08,1.42)};
  all('[data-spin]').forEach(b=>b.onclick=()=>rotate(Number(b.dataset.spin)));
  all('[data-zoom]').forEach(b=>b.onclick=()=>zoom(Number(b.dataset.zoom)));
  const reset=()=>{state={...presets.order};select('order')};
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
