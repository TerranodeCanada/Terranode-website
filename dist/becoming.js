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

  let counter, entrance, loading, play;
  let frame = 0, last = 0, speed = 0, value = 0, progress = 1;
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
  function stop() { play = null; }
  function setMoving(active) {
    if (active === moving) return;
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
      speed = 0;
      if (next) scrollBy({top:next.getBoundingClientRect().top-anchor,behavior:'instant'});
    }
  }
  function layout() {
    measure = false;
    previous = -1;
    origin = scrollY + sequence.getBoundingClientRect().top;
    // A slow connection or a restored page must never push content away
    // from somebody already reading the lower half of the site.
    const nearTop = scrollY <= origin + innerHeight*.2;
    setMoving(!!entrance && eligible() && (moving || nearTop));
    if (!moving) return;
    height = hero.offsetHeight;
    width = hero.offsetWidth;
    distance = Math.round(height * 3.85);
    sequence.style.setProperty('--travel',distance+'px');
    // offset measurements ignore the current transform. A dialog moves
    // the model out of the stage and restores it on close.
    if (study.contains(view)) {
      const panel = view.parentElement;
      dx = (width-view.offsetWidth)/2-panel.offsetLeft-view.offsetLeft;
      dy = (height-view.offsetHeight)/2-panel.offsetTop-view.offsetTop;
    }
    entrance.size(width,height);
    value = clamp((scrollY-origin)/distance);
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
    if (value>0) stage.classList.add('started');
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
  // Real scroll owns the destination. Smooth individual wheel notches and
  // clear velocity on reversal. Do not queue old poses or delay scrolling
  // into the next section when someone flings past the walkthrough.
  function follow(time) {
    const target = clamp((scrollY-origin)/distance);
    const gap = target-value;
    const dt = !last || time-last>85 ? 16.67 : Math.min(36,time-last);
    last = time;
    if (Math.abs(gap)<.000055 || scrollY>origin+distance+height*.08) {
      value = target;
      speed = 0;
      return;
    }
    const dir = Math.sign(gap);
    if (speed*dir<0) speed = 0;
    const limit = 1.03-.25*ease(.40,.57,value)*(1-ease(.81,.90,value));
    speed = dir*Math.min(limit, Math.abs(speed)+dt*.017);
    const delta = Math.min(Math.abs(gap)*(1-Math.exp(-dt/47)),Math.abs(speed)*dt*.001);
    value += dir*Math.max(delta,Math.max(0,Math.abs(gap)-.09));
    requestPaint();
  }
  function paint(time) {
    frame = 0;
    if (measure || (!moving && entrance && eligible() && scrollY<=origin)) layout();
    if (moving) {
      if (play) {
        const r = clamp((time-play.start)/play.duration);
        const u = r<.14 ? r*r/.28 : r>.86 ? .86-(1-r)*(1-r)/.28 : r-.07;
        value = play.from+(1-play.from)*u/.86;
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
      value = 1;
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
    if (!moving || motion.matches || event.detail===0) return jumpToDetail();
    play = {from:value,start:performance.now(),duration:13600*(1-value)};
    requestPaint();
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
      const {buildEntry} = await import('./walkthrough.js?v=1');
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
