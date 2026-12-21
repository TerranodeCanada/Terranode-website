// One short, original mechanical impulse. No samples, microphone or audio downloads.
(() => {
  function switchBuffer(ctx, kind) {
    const [pitch, weight, level] = {
      wide:[.94,1.125,.17], normal:[1,.96,.144], light:[1.075,.8,.118]
    }[kind];
    // A fixed sample clock keeps the hammer and its texture consistent
    // across outputs. Web Audio converts to the device's native rate.
    const rate=48000;
    const buffer=ctx.createBuffer(1,rate*.04,rate);
    const out=buffer.getChannelData(0);
    // A single impact. Each partial is [Hz, decay in ms, strength, start in ms].
    const modes=[
      [269,8.6,.20*weight,1.37], [395,7.2,.315*weight,.54],
      [619,5.8,.245*weight,.12], [862,4.9,.25*weight,1.22],
      [1052,4.1,.33,0], [1249,3.1,.405,.13], [1474,2.4,.31,.86],
      [1912,1.55,.25,.38], [2394,1.22,.17,.22], [3082,.8,.11,0], [3864,.66,.058,.3]
    ];
    for (const [hz,ms,amplitude,start] of modes) {
      const w=2*Math.PI*hz*pitch/rate;
      const r=Math.exp(-1000/(rate*ms));
      const k=2*r*Math.cos(w);
      let a=amplitude*Math.sin(w), b=0;
      for (let i=Math.round(start*rate/1000);i<out.length;i++) {
        out[i]+=a;
        const next=k*a-r*r*b;
        b=a; a=next;
      }
    }
    // Two faint early reflections inside the case, both within six milliseconds.
    for (let i=out.length-1;i>=162;i--) {
      out[i]+=(i>=245 ? .17*out[i-245] : 0)-.11*out[i-162];
    }
    // A soft granular catch at the very start of the stroke.
    let seed=16761, low=0, mid=0, peak=0;
    for(let i=0;i<out.length;i++){
      seed=Math.imul(48271,seed)>>>0;
      low+=.40*(seed/2147483648-1-low);
      mid+=.33*(low-mid);
      const t=i*1000/rate;
      const damp=Math.exp(-t/1.4)+1.06*Math.exp(-Math.abs(t-2.15)/.74)+.67*Math.exp(-Math.abs(t-5.4)/1.65);
      out[i]=Math.tanh(.94*(out[i]+1.34*mid*damp))*Math.min(1,t/.10,(40-t)/6);
      peak=Math.max(peak,Math.abs(out[i]));
    }
    for (let i=0;i<out.length;i++) out[i]*=level/peak;
    return buffer;
  }

  const switches=[...document.querySelectorAll('.sound-key')];
  const Audio=window.AudioContext || window.webkitAudioContext;
  const preference='terranode.sound';
  const cache=new Map();
  let on=false,context,voice,last=-Infinity;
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
  function prepare(kind) {
    if (!context || context.state==='closed') {
      context=new Audio({latencyHint:'interactive'});
      cache.clear();
    }
    if (context.state!=='running') {
      const current=context;
      current.resume().catch(()=>{ if(context===current) reflect(false); });
    }
    if (!cache.has(kind)) cache.set(kind,switchBuffer(context,kind));
    return cache.get(kind);
  }

  function strike(hit) {
    const now=performance.now();
    // Even the slowest variation lasts under 41 ms. Keep separate presses
    // audible while suppressing accidental doubles and noisy scrub events.
    const separation=hit.matches('input[type=range]') ? 125 : 46;
    if(!on || now-last<separation || document.hidden)return;
    last=now;
    const kind=hit.matches('.solid,.contact-key,.action,.ask,.card a,.sound-key') ? 'wide'
      : hit.matches('[data-theme-set],[data-pair],[data-filter],[data-view],input,select') ? 'light' : 'normal';
    try {
      const buffer=prepare(kind);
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
    const setBridge=visible=>{
      stamp.setAttribute('aria-pressed',String(visible));
      stamp.title=visible?'Hide the bridge':'Reveal the bridge';
      stamp.parentElement.classList.toggle('revealed',visible);
    };
    stamp.hidden=false;
    stamp.addEventListener('click',()=>setBridge(stamp.getAttribute('aria-pressed')!=='true'));
    stamp.addEventListener('keydown',event=>{ if(event.key==='Escape')setBridge(false); });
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
    if (surface !== current) reset();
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
