// Studio B Felt. The link has the same damped shell, with an earlier latch.
(() => {
  // Latch time in ms, body weight and texture seed. Keep the four strikes
  // close in weight so a run of presses has no sudden, bright outlier.
  const strokes=[[6.4,1.05,319], [5.8,1.04,930], [6.85,1.014,9365], [6.12,1.07,9111]];
  function switchBuffer(ctx, kind, variation) {
    const [pitch, level] = {wide:[.95,.68], link:[1.02,.60], normal:[.98,.62], light:[1.01,.55], hover:[.99,.092]}[kind];
    const rate=48000, ms=rate/1000;
    const buffer=ctx.createBuffer(1,ms*64,rate);
    const out=buffer.getChannelData(0);
    const [latch,wood,seed]=strokes[variation];
    const contact=kind==='link' ? latch*.49 : latch;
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
  let linkNote, pendingNavigation;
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

  function sample(kind,variation) {
    const id=kind+variation;
    if (!cache.has(id)) cache.set(id,switchBuffer(context,kind,variation));
    return cache.get(id);
  }
  // Fill the remaining contact and link variations off the input path.
  function warmSamples() {
    if(!on || !context || document.hidden)return;
    for(let i=0;i<strokes.length;i++) {
      sample('link',i);
      sample('wide',i);
    }
  }
  // Only open the device on a user gesture. A saved preference alone
  // must never cause playback on load, on hover or on history traversal.
  function prepare() {
    if (!context || context.state==='closed') {
      try { context=new Audio({latencyHint:.003}); }
      catch { context=new Audio({latencyHint:'interactive'}); }
      cache.clear();
    }
    if (context.state!=='running') {
      const current=context;
      current.resume().catch(()=>{ if(context===current) reflect(false); });
    }
  }

  function play(kind, variation) {
    try {
      prepare();
      const first=!cache.size;
      const buffer=sample(kind,variation);
      voice?.stop();
      const note=context.createBufferSource();
      note.buffer=buffer;
      note.playbackRate.value=.986+Math.random()*.028;
      note.connect(context.destination);
      voice=note;
      // Queue on the input event itself, even as a cold device wakes up.
      // A blocked device must not replay a stale press on a future gesture.
      note.start();
      if(first) {
        if(window.requestIdleCallback) requestIdleCallback(warmSamples,{timeout:600});
        else setTimeout(warmSamples,100);
      }
      if(context.state!=='running')setTimeout(()=>{
        if(voice===note && context.state!=='running')note.stop();
      },250);
      return note;
    } catch { reflect(false); }
  }

  function strike(hit) {
    const now=performance.now();
    // A new downstroke cuts off the preceding tail. Sliders need a longer
    // guard because a single drag can fire many changes.
    const separation=hit.matches('input[type=range]') ? 125 : 46;
    if(!on || now-last<separation || document.hidden)return;
    last=now;
    const kind=hit.matches('.contact-key,.sound-key') ? 'wide'
      : hit.matches('a[href]') ? 'link'
      : hit.matches('.solid,.action,.ask') ? 'wide'
      : hit.matches('[data-theme-set],[data-pair],[data-filter],[data-view],input,select') ? 'light' : 'normal';
    // Pick any stroke except the one we just heard.
    previous=previous<0 ? 0 : (previous+1+Math.floor(Math.random()*(strokes.length-1)))%strokes.length;
    const note=play(kind,previous);
    if(note && hit.matches('a[href]'))linkNote={hit,note,start:context.currentTime};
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
  let held,started=0,sounded,touch,lastTap;
  const springs=new WeakMap();
  function release(immediate=false){
    const cap=held;
    if(!cap)return;
    held=null;
    const lift=()=>{cap.classList.remove('pressed');springs.delete(cap);};
    if(immediate)lift();
    else springs.set(cap,setTimeout(lift,Math.max(0,48-(performance.now()-started))));
  }
  const control=e=>{
    const node=e.target.closest?.('a[href],button,summary,input[type=checkbox]');
    if(e.isTrusted && node && !node.matches(':disabled,[aria-disabled=true]'))return node;
  };
  function press(e){
    clearTimeout(brushTimer);
    if(!e.isTrusted || e.button>0 || e.isPrimary===false)return;
    if(e.repeat){
      if(e.key==='Enter') sounded=control(e);
      return;
    }
    const hit=control(e);
    if(e.type==='keydown' && !(e.key==='Enter' || (e.key===' ' && !hit?.matches('a'))))return;
    release(true);
    touch=lastTap=sounded=linkNote=null;
    // Wake the device when a finger lands. Confirm the tap on pointerup
    // so a scroll through the console never makes a sound.
    if(e.pointerType==='touch' && hit) {
      touch={hit,id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp};
    }
    if(hit?.matches('.contact-key,.rail-switch')){
      held=hit;
      clearTimeout(springs.get(hit));
      started=performance.now();
      hit.classList.add('pressed');
    }
    const toggle=hit?.matches('.sound-key');
    if((toggle && !on) || (on && context?.state!=='running' && (!hit || touch))) {
      try { prepare(); } catch { /* Retry on activation. */ }
    }
    if(on && hit && !toggle && !touch){
      sounded=hit;
      strike(hit);
    }
  }
  document.addEventListener('pointerdown',press,{capture:true,passive:true});
  document.addEventListener('keydown',press,true);
  document.addEventListener('pointerup',e=>{
    if(!e.isTrusted || !e.isPrimary)return;
    release();
    if(!touch || touch.id!==e.pointerId)return;
    const {hit,x,y,time}=touch;
    touch=null;
    if(control(e)!==hit || e.timeStamp-time>=600 || Math.hypot(e.clientX-x,e.clientY-y)>=12)return;
    lastTap=hit;
    if(on && !hit.matches('.sound-key')) {
      sounded=hit;
      strike(hit);
    }
  },{capture:true,passive:true});
  document.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')release();},true);
  const cancel=()=>{release(true);touch=lastTap=sounded=linkNote=null;};
  document.addEventListener('pointercancel',cancel,true);
  window.addEventListener('blur',cancel);
  window.addEventListener('pagehide',cancel);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {
      cancel();
      // A new tab can take focus before the 64 ms stroke has finished.
      if(context?.state!=='running')voice?.stop();
    }
  });
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  document.addEventListener('click',e=>{
    const hit=control(e);
    if(!hit)return;
    // WebKit forwards a second click from the cap's label to its switch.
    if(hit.matches('.contact-key') && e.composedPath()[0] instanceof HTMLInputElement)return;
    // Only a real touch activation of a contact link gets a single pulse.
    // It is independent of audio and can be declined by the phone.
    // Some engines report a compatibility mouse click after a touch.
    const tapped=e.pointerType==='touch' || (e.detail && hit===lastTap);
    lastTap=null;
    if(tapped && hit.matches('.contact-key') && !reduced.matches) {
      try { navigator.vibrate?.(9); } catch { /* Visual feedback still works. */ }
    }
    const played=hit===sounded;
    sounded=null;
    if(hit.matches('.sound-key')){
      reflect(!on);
      if(on)strike(hit);
      try { localStorage.setItem(preference,on?'on':'off'); } catch {}
    } else if(on && !played)strike(hit);
  },true);
  // Some browsers only unlock Web Audio at the end of a touch gesture.
  document.addEventListener('touchend',e=>{
    if(e.isTrusted && on && context && context.state!=='running') {
      try { prepare(); } catch { /* A silent tap still follows the link. */ }
    }
  },{capture:true,passive:true});

  // A fast local navigation can destroy the audio graph before its first
  // output block. Only protect the attack if the device still needs time.
  // Run after the gallery, project history and other document listeners.
  function cancelNavigation() { clearTimeout(pendingNavigation); }
  window.addEventListener('pagehide',cancelNavigation);
  window.addEventListener('popstate',cancelNavigation);
  function deferLink(link,activate) {
    const stroke=linkNote;
    linkNote=null;
    cancelNavigation();
    if(!on || !stroke || stroke.hit!==link || stroke.note!==voice ||
       link.matches('[download],[ping],[referrerpolicy],[rel~=noreferrer]') ||
       (link.target && link.target!=='_self') || !(link instanceof HTMLAnchorElement))return;
    const {href,protocol,origin,pathname,search}=link;
    if(!/^https?:$/.test(protocol) || origin!==location.origin ||
       (pathname===location.pathname && search===location.search))return;
    const audio=stroke.note.context;
    // The strike carries most of its energy in the first 24 ms. Never
    // hold the link indefinitely if output is suspended or slow to wake.
    const remaining=()=>24-1000*(audio.currentTime-stroke.start);
    if(remaining()<=0 || audio.state==='closed')return;
    const deadline=performance.now()+84;
    function follow() {
      const wait=remaining(),budget=deadline-performance.now();
      if(wait>0 && budget>0 && on && voice===stroke.note) {
        pendingNavigation=setTimeout(follow,Math.min(budget,Math.max(4,wait)));
      } else if(activate) activate();
      else location.assign(href);
    }
    follow();
    return true;
  }
  window.addEventListener('click',e=>{
    const link=control(e);
    if(!link?.matches('a[href]') || e.defaultPrevented || !e.cancelable ||
       e.button || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey)return;
    if(deferLink(link))e.preventDefault();
  });

  // Keep the anchor, caption and keyboard behaviour intact. On iPhone the
  // brass face itself labels a native switch. WebKit supplies one haptic
  // on a real tap. A scripted switch click would not produce feedback.
  if(/iPhone/.test(navigator.userAgent) && !navigator.vibrate &&
     'switch' in HTMLInputElement.prototype && Element.prototype.attachShadow) {
    const enabled=matchMedia('(pointer:coarse) and (prefers-reduced-motion:no-preference)');
    for(const cap of document.querySelectorAll('#begin .contact-key .keycap')) {
      const link=cap.closest('a');
      const face=document.createElement('label');
      const contact=document.createElement('input');
      contact.type='checkbox';
      contact.switch=true;
      contact.hidden=true;
      face.style.cssText='display:block;height:100%;touch-action:manipulation';
      face.append(document.createElement('slot'),contact);
      // Keep the two internal clicks local. Only the original link action
      // should bubble to the rest of the page, including for mail and new tabs.
      face.addEventListener('click',e=>{
        e.stopPropagation();
        if(!e.isTrusted)e.preventDefault();
      });
      const activate=()=>link.click();
      contact.addEventListener('change',e=>{
        if(e.isTrusted && !deferLink(link,activate))activate();
      });
      function syncContact() {
        face.style.pointerEvents=enabled.matches?'auto':'none';
        contact.disabled=!enabled.matches;
      }
      syncContact();
      enabled.addEventListener('change',syncContact);
      cap.attachShadow({mode:'open'}).append(face);
    }
  }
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
