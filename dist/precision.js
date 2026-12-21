// One short, original mechanical impulse. No samples, microphone or audio downloads.
(() => {
  // A padded bottom-out excites the case, plate and cap. The return stop is
  // quieter. Different cap sizes share the material but have different pitch.
  function switchBuffer(ctx, kind) {
    const [pitch, gain] = {wide:[.91,.135], normal:[1,.122], light:[1.105,.099]}[kind];
    // Keep the excitation identical on 44.1 and 48 kHz output devices.
    const rate=48000;
    const buffer=ctx.createBuffer(1,Math.ceil(rate*.112),rate);
    const out=buffer.getChannelData(0);
    let state=35431;
    const noise=()=>((state=Math.imul(48271,state)>>>0)/2147483648-1);
    // Frequency, damping time in seconds and relative energy. Damped modes
    // keep the woody low midrange without a sustained electronic note.
    const modes=[[143,.019,.37],[206,.015,.43],[304,.011,.44],[484,.012,.27],
      [681,.007,.26],[863,.009,.135],[1370,.004,.175],[2010,.003,.06],[3140,.0015,.045]];
    // Contact packets are short and aperiodic. All modes share the
    // same excitation rather than allocating oscillators on every press.
    const drive=new Float32Array(out.length);
    for(const [start,life,level] of [[0,.73,.29],[3.15,1.6,1],[5.1,.64,.4],[9,1.3,.23],[55,1.28,.245],[56.7,1.18,.155]]){
      const begin=Math.floor(rate*start/1000);
      const samples=rate*life/1000;
      for(let j=0;j<samples*8;j++)drive[begin+j]+=noise()*level*Math.exp(-j/samples);
    }
    for (const [hz, decay, strength] of modes) {
      const delay=Math.floor(rate*noise()*.00065+rate*.00069);
      const r=Math.exp(-1/(rate*decay));
      const w=2*Math.PI*hz*pitch/rate;
      const a=2*r*Math.cos(w), b=r*r;
      let y1=0, y2=0;
      for(let i=0;i<out.length;i++){
        const y=a*y1-b*y2+(i>=delay ? drive[i-delay] : 0);
        out[i]+=strength*(y-y1);
        y2=y1; y1=y;
      }
    }
    let peak=0,low=0,stem=0;
    const cut=1-Math.exp(-2*Math.PI*3400/rate);
    for(let i=0;i<out.length;i++){
      stem+=.45*(drive[i]-stem);
      low+=cut*(out[i]+1.72*stem-low);
      out[i]=Math.tanh(low*.43)*Math.min(1,i/(rate*.00055),(out.length-i)/(rate*.011));
      peak=Math.max(peak,Math.abs(out[i]));
    }
    // Add only a low-passed copy of the original stroke. The direct path
    // preserves the contact timing, plate detail and quieter return stop.
    const bassCut=1-Math.exp(-2*Math.PI*186/rate);
    let bass=0;
    for(let i=0;i<out.length;i++){
      bass+=bassCut*(out[i]-bass);
      out[i]=(out[i]+.39*bass)*gain/peak;
    }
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
    // A new downstroke cuts off the preceding tail. Sliders need a longer
    // guard because a single drag can fire many changes.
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
