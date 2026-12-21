// Studio B Felt. Generate each sound locally on demand.
(() => {
  // Latch time in ms, body weight and texture seed. Keep the four strikes
  // close in weight so a run of presses has no sudden, bright outlier.
  const strokes=[[6.4,1.05,319], [5.8,1.04,930], [6.85,1.014,9365], [6.12,1.07,9111]];
  function switchBuffer(ctx, kind, variation) {
    const [pitch, level] = {wide:[.95,.68], normal:[.98,.62], light:[1.01,.55], hover:[.99,.092]}[kind];
    const rate=48000, ms=rate/1000;
    const buffer=ctx.createBuffer(1,ms*64,rate);
    const out=buffer.getChannelData(0);
    const [contact,wood,seed]=strokes[variation];
    // Temper the upper contact independently of the body on each strike.
    const felt=[0.975,0.962,0.819,1.011][variation];
    let state=seed;
    const noise=()=>((state=Math.imul(48271,state)>>>0)/2147483648-1);
    const envelope=(dt,attack,decay)=>Math.exp(dt<0?dt/attack:-dt/decay);
    // The stem brushes the housing just before the latch snaps into place.
    let prev=0,upper=0,smooth=0;
    for(let i=0;i<ms*22;i++){
      const t=i/ms, d=t-contact;
      const n=noise();
      const brush=.39*envelope(t-.82,.5,1.22)+.22*envelope(d+1,.76,1.52);
      const hit=envelope(d,.38,1.49)+.42*envelope(d-.48,.23,1.15);
      const air=.6*n+.4*prev;
      upper+=.42*(air-upper);
      smooth+=.71*((air-upper)-smooth);
      out[i]=.171*smooth*(brush+felt*hit);
      prev=n;
    }
    // A short pressure pulse and its recoil, centred on contact.
    const cusp=Math.round(ms*contact);
    for(let j=-4;j<=4;j++) {
      const t=(j-.32)/1.105;
      out[cusp+j]=out[cusp+j]*Math.min(1,t*t*.21)-felt*.221*t*Math.exp(-.5*t*t);
    }
    // Plate and shell modes [Hz, decay in ms, amplitude, delay in ms].
    const modes=[
      [2020,3.6,.018,0], [2290,3.1,.022,.14], [3240,2.2,.026,.31],
      [3890,2.7,.02,-.09],[5220,2.1,.032,.26],
      [114,13.9,.027,2.9], [172,12,.027,5.85], [220,12.8,.023,4.9],
      [386,12,.03,3.35], [718,8.6,.024,4.45], [1190,5.4,.015,2.35]
    ];
    for(const [hz,tau,gain,delay] of modes){
      // Mute the high plate resonances more than the wooden case.
      const weight=hz<1500?wood:felt*.59;
      const w=2*Math.PI*hz*pitch/rate;
      const decay=Math.exp(-1/(ms*tau));
      const k=2*decay*Math.cos(w);
      const start=Math.round((contact+delay+noise()*.26)*ms);
      let y1=weight*gain*Math.sin(w),y2=0;
      for(let i=start;i<out.length;i++) {
        out[i]+=y1;
        const next=k*y1-decay*decay*y2;
        y2=y1;y1=next;
      }
    }
    // Round the latch edge before caching the stroke. The constant 48 kHz
    // synthesis rate keeps the damping independent of the output device.
    let damped=0;
    for(let i=0;i<out.length;i++){
      damped+=0.342*(out[i]-damped);
      out[i]=damped*1.05*level*Math.min(1,i/5,(out.length-i)/(ms*6));
    }
    return buffer;
  }

  const switches=[...document.querySelectorAll('.sound-key')];
  const Audio=window.AudioContext || window.webkitAudioContext;
  const preference='terranode.sound';
  const cache=new Map();
  let on=false,context,voice,last=-Infinity,previous=-1;
  function reflect(enabled) {
    on=enabled;
    if(!on) voice?.stop();
    for(const key of switches){
      key.setAttribute('aria-pressed',String(on));
      key.title=on?'Turn sound off':'Turn sound on';
    }
  }
  function sync() {
    try { reflect(localStorage.getItem(preference)==='on'); } catch { /* Keep the tab preference. */ }
  }
  if (Audio && switches.length) {
    sync();
    for(const key of switches) key.hidden=false;
    addEventListener('pageshow',sync);
    addEventListener('storage',e=>{ if(e.key===preference || e.key===null) sync(); });
  }

  // Prime the output during the deliberate press on Sound. It stays silent
  // until activation. Never start an audio context on page load or hover.
  function prepare(kind, variation=0) {
    if (!context || context.state==='closed') {
      context=new Audio({latencyHint:'interactive'});
      cache.clear();
    }
    if (context.state!=='running') {
      const current=context;
      current.resume().catch(()=>{ if(context===current) reflect(false); });
    }
    const id=kind+variation;
    if (!cache.has(id)) cache.set(id,switchBuffer(context,kind,variation));
    return cache.get(id);
  }

  function play(kind, variation) {
    try {
      const buffer=prepare(kind,variation);
      voice?.stop();
      const note=context.createBufferSource();
      note.buffer=buffer;
      note.playbackRate.value=.986+Math.random()*.028;
      note.connect(context.destination);
      voice=note;
      // Queue on the input event itself, even as a cold device wakes up.
      // A blocked device must not replay a stale press on a future gesture.
      note.start();
      if(context.state!=='running')setTimeout(()=>{
        if(voice===note && context.state!=='running')note.stop();
      },250);
    } catch { reflect(false); }
  }

  function strike(hit) {
    const now=performance.now();
    // A new downstroke cuts off the preceding tail. Sliders need a longer
    // guard because a single drag can fire many changes.
    const separation=hit.matches('input[type=range]') ? 125 : 46;
    if(!on || now-last<separation || document.hidden)return;
    last=now;
    const kind=hit.matches('.solid,.contact-key,.action,.ask,.card a,.sound-key') ? 'wide'
      : hit.matches('[data-theme-set],[data-pair],[data-filter],[data-view],input,select') ? 'light' : 'normal';
    // Pick any stroke except the one we just heard. The first is primed.
    previous=previous<0 ? 0 : (previous+1+Math.floor(Math.random()*(strokes.length-1)))%strokes.length;
    play(kind,previous);
  }

  // Let the brass keys catch softly when a mouse settles on them. This
  // never wakes audio or consumes the downstroke guard. A quick pass,
  // immediate press, scroll or touch should not make an extra sound.
  let brushTimer, lastBrush=-Infinity;
  function brush() {
    const now=performance.now();
    if(!on || document.hidden || context?.state!=='running' ||
       now-last<160 || now-lastBrush<240)return;
    lastBrush=now;
    play('hover',2);
  }

  // The link and focus ring stay fixed. Only its cap moves, so a deep press
  // at the edge cannot move the link out from under the pointer.
  let held,started=0,sounded;
  const springs=new WeakMap();
  function release(immediate=false){
    const cap=held;
    if(!cap)return;
    held=null;
    const lift=()=>{cap.classList.remove('pressed');springs.delete(cap);};
    if(immediate)lift();
    else springs.set(cap,setTimeout(lift,Math.max(0,64-(performance.now()-started))));
  }
  const control=e=>{
    const node=e.target.closest?.('a[href],button,summary,input[type=checkbox]');
    if(e.isTrusted && node && !node.matches(':disabled,[aria-disabled=true]'))return node;
  };
  function press(e){
    clearTimeout(brushTimer);
    if(e.button>0 || e.isPrimary===false)return;
    if(e.repeat){
      if(e.key==='Enter') sounded=control(e);
      return;
    }
    const hit=control(e);
    if(e.type==='keydown' && !(e.key==='Enter' || (e.key===' ' && !hit?.matches('a'))))return;
    release(true);
    sounded=null;
    if(!hit)return;
    if(hit.matches('.contact-key,.rail-switch')){
      held=hit;
      clearTimeout(springs.get(hit));
      started=performance.now();
      hit.classList.add('pressed');
    }
    if(hit.matches('.sound-key')){
      if(!on && e.pointerType!=='touch'){
        try { prepare('wide'); } catch { /* Retry on activation. */ }
      }
      return;
    }
    // Mouse, pen and keyboard sound on the downstroke. A touchscreen
    // confirms the tap on click so scrolling over a key stays silent.
    if(on && e.pointerType!=='touch'){
      sounded=hit;
      strike(hit);
    }
  }
  document.addEventListener('pointerdown',press,{capture:true,passive:true});
  document.addEventListener('keydown',press,true);
  document.addEventListener('pointerup',()=>release(),true);
  document.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')release();},true);
  const cancel=()=>{release(true);sounded=null;};
  document.addEventListener('pointercancel',cancel,true);
  window.addEventListener('blur',cancel);
  window.addEventListener('pagehide',cancel);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) { cancel(); voice?.stop(); }
  });
  document.addEventListener('click',e=>{
    const hit=control(e);
    if(!hit)return;
    const played=hit===sounded;
    sounded=null;
    if(hit.matches('.sound-key')){
      reflect(!on);
      if(on)strike(hit);
      try { localStorage.setItem(preference,on?'on':'off'); } catch {}
    } else if(on && !played)strike(hit);
  },true);
  document.addEventListener('change',e=>{
    if(e.isTrusted && e.target.matches('input[type=range],select'))strike(e.target);
  });

  const stamp=document.querySelector('#begin .stamp');
  if (stamp) {
    const highlight=active=>{
      stamp.setAttribute('aria-pressed',String(active));
      stamp.title=active?'Restore the original colours':'Highlight Terranode in terracotta';
      stamp.parentElement.classList.toggle('highlighted',active);
    };
    stamp.hidden=false;
    stamp.addEventListener('click',()=>highlight(stamp.getAttribute('aria-pressed')!=='true'));
    stamp.addEventListener('keydown',event=>{ if(event.key==='Escape')highlight(false); });
  }

  // Keep the still engraving until the invitation approaches the viewport.
  const shore = document.querySelector('#begin .shoreline');
  if (shore && 'IntersectionObserver' in window && !navigator.connection?.saveData) {
    const still = matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active), print');
    const near = new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting || still.matches) return;
      near.disconnect();
      still.removeEventListener('change', observe);
      import('./shoreline.js?v=2').then(({mount})=>mount(shore, still))
        .catch(()=>{ /* A blocked module or image leaves the original print in place. */ });
    }, {rootMargin:'260px 0px'});
    function observe() {
      if (still.matches) near.disconnect();
      else near.observe(shore);
    }
    still.addEventListener('change', observe);
    observe();
  }

  const allow = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const targets = '.contact-key,.featured .card,.work-grid:not(.list) .card';
  let current, frame, x, y;
  function reset() {
    clearTimeout(brushTimer);
    cancelAnimationFrame(frame);
    frame = 0;
    if (!current) return;
    for (const prop of ['--rx','--ry','--shine']) current.style.removeProperty(prop);
    current = null;
  }
  function paint() {
    frame = 0;
    const rect = current.getBoundingClientRect();
    if (!rect.width || !rect.height) return reset();
    const horizontal = Math.max(0, Math.min(1,(x-rect.left)/rect.width));
    const vertical = Math.max(0, Math.min(1,(y-rect.top)/rect.height));
    current.style.setProperty('--rx', (0.5-vertical)*2.6+'deg');
    current.style.setProperty('--ry', (horizontal-0.5)*3.1+'deg');
    if (current.matches('.contact-key')) current.style.setProperty('--shine', (25+horizontal*52)+'%');
  }
  function move(event) {
    if (event.pointerType !== 'mouse') return;
    const surface = event.target.closest(targets);
    if (surface !== current) {
      reset();
      if(on && event.isTrusted && !event.buttons && surface?.matches('.contact-key')) {
        brushTimer=setTimeout(brush,48);
      }
    }
    if (!surface) return;
    current = surface;
    x = event.clientX; y = event.clientY;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function bind() {
    reset();
    document.removeEventListener('pointermove', move);
    if (allow.matches) document.addEventListener('pointermove', move, {passive:true});
  }
  bind();
  allow.addEventListener('change',bind);
  document.addEventListener('pointerleave', reset);
  addEventListener('blur', reset);
})();
