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
})();
