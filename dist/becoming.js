/* Coordinate the room, its detail, and the camera. Ordinary page scrolling
   and the HTML gallery work even when the 3D module is unavailable. */
(() => {
  const sequence = document.querySelector('.sequence');
  if (!sequence) return;
  const hero = sequence.querySelector('.hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let serial = 0;
  let turns = [];
  hero.addEventListener('roomturn', async ({detail:{from,to,n}}) => {
    const turn = ++serial;
    turns.forEach(a => a.cancel());
    hero.querySelectorAll('.slide').forEach(s => s.style.removeProperty('opacity'));
    sequence.classList.remove('changing');
    const cue=hero.querySelector('.model-link');
    if(cue && cue.lastChild.nodeValue!=='View detail') cue.lastChild.nodeValue = to.dataset.shot === 'room-bfa29d3328ab' ? 'Explore in 3D' : 'Counter in 3D';
    if (motion.matches || !to.animate) return;
    from.style.opacity = 1;
    to.style.opacity = 0;
    try { await to.decode(); } catch { /* preserve the native image fallback */ }
    if (turn !== serial) return;
    from.style.removeProperty('opacity');
    to.style.removeProperty('opacity');
    const flat = {transform:'translate3d(0,0,0) rotateY(0deg)', opacity:1};
    const edge = d => ({transform:'translate3d('+d*85+'vw,0,-20vw) rotateY('+(-d*58)+'deg)',opacity:0});
    const timing = {duration:850,easing:'cubic-bezier(.22,.72,.18,1)'};
    sequence.classList.add('changing');
    turns = [from.animate([flat,edge(-n)],timing), to.animate([edge(n),flat],timing)];
    turns[1].onfinish = () => {
      if(turn === serial) sequence.classList.remove('changing');
    };
  });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    for (const card of document.querySelectorAll('.featured .card a')) {
      card.addEventListener('pointermove', e => {
        if (motion.matches) return;
        const r = card.parentNode.getBoundingClientRect();
        card.style.setProperty('--rx', (0.5-(e.clientY-r.top)/r.height)*4+'deg');
        card.style.setProperty('--ry', ((e.clientX-r.left)/r.width-0.5)*5+'deg');
      });
    }
  }

  const study = sequence.querySelector('.study');
  if (!study) return;
  const link = hero.querySelector('.model-link');
  const shot = hero.querySelector('[data-shot="room-bfa29d3328ab"]');
  const mast = document.querySelector('.mast');
  const view = study.querySelector('.model-view');
  const stage = document.createElement('div');
  const canvas = document.createElement('canvas');
  stage.className = 'walk-stage';
  canvas.className = 'entrance';
  canvas.setAttribute('aria-hidden','true');
  sequence.prepend(stage);
  stage.append(hero,canvas,study);

  const guidedDuration = 8000; // milliseconds of visible playback
  let counter, entrance, loading, play;
  let frame = 0, value = 0, progress = 1;
  let width, height, origin, distance, dx, dy;
  let measure = true, moving = false, previous = -1;
  const clamp = n => Math.max(0, Math.min(1,n));
  function ease(a,b,n) {
    const u = clamp((n-a)/(b-a));
    return u*u*(3-2*u);
  }
  function eligible() {
    return !motion.matches && innerHeight >= 510 && !navigator.connection?.saveData;
  }
  function requestPaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function remeasure() {
    measure = true;
    requestPaint();
  }
  function stop() {
    if (!play) return;
    play = null;
    resetFollow(value);
  }
  function setMoving(active) {
    if (active === moving) return;
    if (!active) resetFollow(value);
    const below = !active && scrollY>origin+distance;
    const next = below && sequence.nextElementSibling;
    const anchor = next && next.getBoundingClientRect().top;
    moving = active;
    sequence.classList.toggle('moving',active);
    mast.classList.toggle('touring',active);
    if (!active) {
      stop();
      mast.classList.toggle('scrolled',scrollY > 16);
      mast.inert = hero.inert = false;
      progress = 1;
      if (next) scrollBy({top:next.getBoundingClientRect().top-anchor,behavior:'instant'});
    }
  }
  function layout() {
    measure = false;
    previous = -1;
    origin = scrollY + sequence.getBoundingClientRect().top;
    // A slow connection or a restored page must never push content away
    // from somebody already reading the lower half of the site.
    const wasMoving = moving;
    const nearTop = scrollY <= origin + innerHeight*.2;
    setMoving(!!entrance && eligible() && (moving || nearTop));
    if (!moving) return;
    height = hero.offsetHeight;
    width = hero.offsetWidth;
    distance = Math.round(height * 2.42);
    sequence.style.setProperty('--travel',distance+'px');
    // offset measurements ignore the current transform. A dialog moves
    // the model out of the stage and restores it on close.
    if (study.contains(view)) {
      const panel = view.parentElement;
      dx = (width-view.offsetWidth)/2-panel.offsetLeft-view.offsetLeft;
      dy = (height-view.offsetHeight)/2-panel.offsetTop-view.offsetTop;
    }
    entrance.size(width,height);
    // Browser chrome and a newly mounted counter can trigger layout mid-swipe.
    // Re-measuring must not skip the remaining movement of the camera.
    if (!wasMoving) {
      resetFollow(clamp((scrollY-origin)/distance));
      // During an early scroll the photograph and WebGL plate crossfade
      // while the opening zoom is still running. Share its original clock.
      const zoom = shot.parentElement.getAnimations?.().find(a => a.animationName==='intro-space');
      if (zoom?.startTime != null) {
        canvas.animate(zoom.effect.getKeyframes(),zoom.effect.getTiming()).startTime = zoom.startTime;
      }
    }
  }
  function scene() {
    previous = value;
    const {t,p} = entrance.timing(value);
    const title = 1-ease(.001,.083,t);
    const finish = ease(.914,.995,p);
    const dock = 1-ease(.773,.974,p);
    const copy = ease(.912,.998,p);
    const scale = 1 + (width>height ? .38 : .087)*dock
        - (width>height ? .64 : .47)*(1-ease(.607,.806,p));
    const opacity = Math.max(title,finish);

    mast.classList.toggle('scrolled',p>.5);
    mast.inert = t>.072 && p<.934;
    mast.style.setProperty('--nav-in',opacity);
    hero.inert = t>=.104;
    hero.style.setProperty('--photo',1-ease(.001,.041,t));
    hero.style.setProperty('--shade',1-ease(.011,.127,t));
    hero.style.setProperty('--hero-copy',title);
    stage.classList.toggle('inside',t>=.19);
    stage.classList.toggle('arrived',p>=.925);
    study.style.setProperty('--pose','translate3d('+dx*dock+'px,'+dy*dock+'px,0) scale('+scale+')');
    study.style.setProperty('--copy-in',copy);
    study.style.setProperty('--bar-in',finish);
    study.style.setProperty('--wash-in',.42*ease(.595,.717,p)*(1-ease(.717,.856,p)));
    progress = ease(.642,.997,p);
    canvas.hidden = t>=.9;
    if (!canvas.hidden) entrance.draw(t,p);
  }
  // Blend actual page displacements, so wheel units, OS settings and touch
  // all use the browser's scroll distance. Each step finishes on its own
  // clock, even if a second notch arrives before the first has settled.
  const steps = [];
  const following = sequence.nextElementSibling;
  let target = 0, position = 0, offset = 0;
  let lastInput = -Infinity, lastFrame = -Infinity, continuous = 0;
  function align(shift) {
    if (offset === shift) return;
    offset = shift;
    // A notch can straddle the sticky boundary. Keep the detail and the
    // following section together until the rest of that notch is visible.
    const translate = shift ? '0 '+shift+'px' : '';
    stage.style.translate = translate;
    if (following) following.style.translate = translate;
  }
  function resetFollow(to) {
    steps.length = 0;
    lastInput = lastFrame = -Infinity;
    continuous = 0;
    position = target = to;
    value = clamp(to);
    align(0);
  }
  function follow(time) {
    const y = Math.max(0,scrollY-origin);
    if (y >= distance+height || (y >= distance && target >= 1 && !steps.length)) {
      resetFollow(1);
      return;
    }
    const next = y/distance;
    if (next !== target) {
      // On reversal discard outstanding travel and start at the visible pose.
      if ((next-target)*(target-position) < 0) {
        steps.length = 0;
        target = position;
      }
      const delta = next-target;
      const pixels = Math.abs(delta)*distance;
      // A 144 ms step with 31% ramps blends notches about 100 ms apart.
      // For continuous input, taper down to a short, consistent window.
      const interval = time-lastInput;
      continuous = clamp(continuous + (interval < 30 ? interval : -interval)/240);
      const extra = 48*ease(3,54,pixels) + 16*ease(120,300,pixels);
      const duration = 96 + extra*(1-continuous);
      const start = time-Math.min(1000/60,time-lastFrame);
      steps.push({delta, start, duration});
      lastInput = time;
      target = next;
    }
    lastFrame = time;
    let remaining = 0;
    for (let i=steps.length-1; i>=0; i--) {
      const {delta,start,duration} = steps[i];
      const age = (time-start)/duration;
      if (age >= 1) steps.splice(i,1);
      else remaining += delta*(1-travelProgress(age,.31));
    }
    if (Math.abs(remaining)*distance < .1) {
      resetFollow(target);
      return;
    }
    position = target-remaining;
    value = clamp(position);
    align((Math.max(0,target-1)-Math.max(0,position-1))*distance);
    requestPaint();
  }
  // Integrate an eased velocity ramp at each end of a constant-speed move.
  function travelProgress(r, ramp = .1) {
    const edge = Math.min(r,1-r);
    const u = edge/ramp;
    const travel = edge<ramp ? ramp*u*u*u*(1-u/2) : edge-ramp/2;
    const fraction = travel/(1-ramp);
    return r<.5 ? fraction : 1-fraction;
  }
  function paint(time) {
    frame = 0;
    if (measure || (!moving && entrance && eligible() && scrollY<=origin)) layout();
    if (moving) {
      if (play) {
        // Frame drops should not extend the tour. Only pause in a hidden tab.
        if (play.pausedAt != null) return;
        const r = clamp((time-play.start)/play.duration);
        value = play.from+(1-play.from)*travelProgress(r);
        scrollTo({top:origin+Math.round(value*distance),behavior:'instant'});
        if (r===1) {
          stop();
          study.focus({preventScroll:true});
        } else requestPaint();
      } else follow(time);
      if (value!==previous) scene();
    }
    counter?.setProgress(progress,time);
  }
  function jumpToDetail() {
    stop();
    if (moving) {
      scrollTo({top:origin+distance,behavior:'instant'});
      resetFollow(1);
      requestPaint();
    } else {
      scrollTo({top:scrollY+study.getBoundingClientRect().top,behavior:'instant'});
    }
    study.focus({preventScroll:true});
  }
  link.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (measure) layout();
    if (!moving || motion.matches || event.detail===0 || value===1) return jumpToDetail();
    resetFollow(value);
    play = {from:value,start:performance.now(),duration:guidedDuration*(1-value)};
    requestPaint();
  });
  document.addEventListener('visibilitychange',()=>{
    if (!play) return;
    if (document.hidden) play.pausedAt = performance.now();
    else if (play.pausedAt != null) {
      play.start += performance.now()-play.pausedAt;
      play.pausedAt = null;
      requestPaint();
    }
  });
  study.addEventListener('focusin',event => {
    if (moving && event.target!==study && value<.99) jumpToDetail();
  });
  addEventListener('hashchange',()=>{ if (location.hash==='#detail') jumpToDetail(); });
  for (const event of ['wheel','pointerdown','touchstart','keydown']) {
    addEventListener(event,stop,{passive:true});
  }
  addEventListener('scroll',requestPaint,{passive:true});
  addEventListener('resize',()=>{ remeasure(); prepareEntrance(); });
  addEventListener('pageshow',remeasure);
  const observer = new ResizeObserver(remeasure);
  for (const node of [hero,study,view]) observer.observe(node);

  function showStill() {
    study.querySelector('.model-bar').hidden = true;
    study.querySelector('.model-still').hidden = false;
    study.querySelector('canvas')?.remove();
    link.lastChild.nodeValue = 'View detail';
    link.setAttribute('aria-label','View the Mr. Puffs counter detail');
  }
  function retireEntrance() {
    const wasInside = moving && value>.1 && scrollY<=origin+distance;
    entrance = null;
    setMoving(false);
    if (wasInside) jumpToDetail();
    remeasure();
  }
  async function prepareEntrance() {
    if (!shot?.naturalWidth || !eligible() || loading) return;
    loading = true;
    try {
      const {buildEntry} = await import('./walkthrough.js?v=2');
      const scene = await buildEntry(canvas,shot,retireEntrance);
      if (!scene) return;
      // Compile the materials while the photo still covers the stage.
      scene.size(hero.offsetWidth,hero.offsetHeight);
      scene.draw(0,.15);
      entrance = scene;
      remeasure();
    } catch (error) {
      console.warn('Using the standard project view.',error);
      retireEntrance();
    }
  }
  motion.addEventListener('change',()=>{ remeasure(); prepareEntrance(); });
  async function prepareCounter() {
    try {
      if (!shot?.naturalWidth) return showStill();
      const {createCounter} = await import('./counter-view.js?v=2');
      counter = await createCounter(study,()=>progress,motion,showStill,shot,requestPaint);
      requestPaint();
    } catch (error) { console.warn('The 3D view is unavailable.',error); showStill(); }
  }
  // The opening photograph stays the priority on first load. No extra
  // scene downloads for reduced motion, Save-Data or short viewports.
  function start() {
    prepareEntrance();
    if (navigator.connection?.saveData && !scrollY) {
      addEventListener('scroll',prepareCounter,{once:true,passive:true});
    } else prepareCounter();
  }
  if (!shot || shot.complete) start();
  else {
    shot.addEventListener('load',start,{once:true});
    shot.addEventListener('error',showStill,{once:true});
  }
  if (location.hash==='#detail') jumpToDetail();
  requestPaint();
})();
