/* Coordinate the room, its detail, and the camera. Ordinary page scrolling
   and the HTML gallery work even when the 3D module is unavailable. */
import { studies } from './counter-studies.js?v=6';
(() => {
  const sequence = document.querySelector('.sequence');
  if (!sequence) return;
  const hero = sequence.querySelector('.hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let displayed = hero.querySelector('.slide.active');
  const opener = hero.querySelector('.opener');
  const left = img=>['raju-omlet','pita-pit-uxbridge','royal-rouge'].includes(img.dataset.counter);
  function present(img) {
    displayed = img;
    hero.dataset.project=img.dataset.counter||"";
    hero.classList.toggle('copy-left',left(img));
  }
  present(displayed);
  let turns = [], serial = 0;
  function settleTurn() {
    ++serial;
    turns.forEach(a=>a.cancel());
    turns = [];
    for (const image of hero.querySelectorAll('.slide')) image.style.removeProperty('opacity');
  }
  hero.addEventListener('roomturn', async ({detail:{to,n}}) => {
    settleTurn();
    const turn = serial, from = displayed;
    if (study) { select(to); warm(); }
    if (from===to || motion.matches || !to.animate) return present(to);
    // Several taps can arrive before a network image decodes. Hold the last
    // painted photograph until the final destination is ready.
    from.style.opacity = 1;
    to.style.opacity = 0;
    try { await to.decode?.(); } catch { /* leave the browser's fallback available */ }
    if (turn !== serial) return;
    const swap = left(from)!==left(to) && innerWidth>Math.max(760,innerHeight);
    const fade = swap && opener.animate([{opacity:1},{opacity:0}],{duration:125,fill:'forwards'});
    if (fade) {
      turns.push(fade);
      try { await fade.finished; } catch { return; }
      if (turn !== serial) return;
      fade.cancel();
    }
    from.style.removeProperty('opacity');
    to.style.removeProperty('opacity');
    present(to);
    if (hero.inert || (study && play) || motion.matches) return;
    // Hold the outgoing plate under the incoming one to avoid a flash of
    // the empty stage. Pan only inside the existing photographic bleed.
    const timing = {duration:570,easing:'cubic-bezier(.22,.61,.26,1)'};
    turns = [
      from.animate([{opacity:1},{opacity:1,offset:.35},{opacity:0}], timing),
      to.animate([{opacity:0,transform:`scale(1.024) translateX(${n*.8}%)`},{opacity:1,transform:'none'}], timing)
    ];
    if (swap) turns.push(opener.animate([{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'none'}],timing));
  });

  const study = sequence.querySelector('.study');
  if (!study) return;
  const link = hero.querySelector('.model-link');
  let shot, info, session, ready;
  const still = study.querySelector('.model-still');
  const copy = study.querySelector('.study-copy');
  const mast = document.querySelector('.mast');
  const view = study.querySelector('.model-view');
  const stage = document.createElement('div');
  const canvas = document.createElement('canvas');
  stage.className = 'walk-stage';
  canvas.className = 'entrance';
  canvas.setAttribute('aria-hidden','true');
  sequence.prepend(stage);
  const door=document.createElement('button');
  door.hidden=true;
  door.type='button';
  door.className='door-target';
  door.setAttribute('aria-label','Open the Terranode door and continue to the Mr. Puffs model');
  door.addEventListener('click',()=>{
    if (!moving || player || !eligible()) return;
    if (door.hidden) return;
    run();
  });
  stage.append(hero,canvas,door,study);

  const guidedDuration = 8000, filmDuration = 12000; // visible playback in ms
  let counter, entrance, entryTask, play, pendingTour;
  let player, filmFrame;
  let frame = 0, value = 0, progress = 1;
  let width, height, origin, distance, dx, dy, trackHeight;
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
  // Each tour reserves its own wheel travel before the renderer loads.
  const travel=()=>Math.round(hero.offsetHeight*(info?.travel||2.42));
  // When the first swipe beats WebGL, let the photograph and lettering
  // respond immediately. Keep the photo and projected room registered
  // through the blend, then give control entirely to the touch position.
  let opening=null, entryFailed=false;
  function movePlate(amount){
    const transform=amount?'translate3d('+(-2.6*amount)+'%,0,0) scale('+(1+.062*amount)+')':'';
    opening.image.style.transform=transform;
    // The films already render at the size of the photograph. Keep both
    // planes aligned while the first full-resolution frame takes over.
    const surface=info.film==='alai'?stage.querySelector('.crane-opening'):
      info.film?view.querySelector('canvas'):canvas;
    if(surface)surface.style.transform=transform;
  }
  function waitingPhoto(){
    const {top,span}=opening;
    const y=Math.max(0,scrollY-top);
    const amount=opening.amount=y/(y+.28*span);
    movePlate(amount);
    mast.classList.remove('scrolled');
    mast.style.setProperty('--nav-in',1-amount);
    hero.style.setProperty('--hero-copy',1-amount);
  }
  function releasePhoto(){
    if(!opening)return;
    movePlate(0);
    opening=null;
    previous=-1;
    if(!moving){
      mast.classList.remove('touring');
      mast.classList.toggle('scrolled',scrollY>16);
      mast.style.removeProperty('--nav-in');
      hero.style.removeProperty('--hero-copy');
    }
  }
  function startPhoto(top){
    player?.warm?.();
    opening={image:shot,span:hero.offsetHeight,width:hero.offsetWidth,top,amount:0};
    mast.classList.add('touring');
    waitingPhoto();
  }
  function prime() {
    if (moving || entrance || !info || session.signal.aborted || entryFailed || !eligible() || sequence.classList.contains('primed')) return;
    const top = scrollY + sequence.getBoundingClientRect().top;
    if (scrollY > top + innerHeight*.2) return;
    // Reserve the sticky scroll distance before the asynchronous WebGL entry
    // is ready. The first wheel or touch gesture must not land below it.
    sequence.style.setProperty('--travel',travel()+'px');
    sequence.classList.add('primed');
    if(direct.matches)startPhoto(top);
  }
  function unprime() {
    if(!moving)releasePhoto();
    sequence.classList.remove('primed');
  }
  function stop() {
    if(pendingTour)link.removeAttribute('aria-busy');
    pendingTour = null;
    if (!play) return;
    play = null;
    previous = -1;
    player?.setPlay(false);
    resetFollow(value);
    requestPaint();
  }
  function run() {
    releasePhoto();
    resetFollow(value);
    const duration=info.duration||(player?filmDuration:guidedDuration);
    play = {from:value,start:performance.now(),duration:duration*(1-value)};
    player?.setPlay(true);
    requestPaint();
  }
  function seek(t){
    stop();
    releasePhoto();
    scrollTo({top:origin+Math.round(t*distance),behavior:'instant'});
    resetFollow(t);
    requestPaint();
  }
  function setMoving(active) {
    if (active === moving) return;
    if (!active) {
      releasePhoto();
      door.hidden=true;
      resetFollow(value);
    }
    const below = !active && scrollY>origin+distance;
    const next = below && sequence.nextElementSibling;
    const anchor = next && next.getBoundingClientRect().top;
    moving = active;
    if (active) unprime();
    sequence.classList.toggle('moving',active);
    mast.classList.toggle('touring',active);
    if (!active) {
      stop();
      mast.classList.toggle('scrolled',scrollY > 16);
      mast.inert = hero.inert = false;
      mast.style.removeProperty('--nav-in');
      hero.style.removeProperty('--hero-copy');
      progress = 1;
      filmFrame = null;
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
    const wasPrimed = sequence.classList.contains('primed');
    const nearTop = scrollY <= origin + innerHeight*.2;
    setMoving(!!entrance && eligible() && (moving || nearTop || wasPrimed));
    if (!eligible()) unprime();
    if (!moving) return;
    const priorWidth=wasMoving?width:opening?.width;
    height = hero.offsetHeight;
    width = hero.offsetWidth;
    // A retracting toolbar must not pull the camera backwards underneath a
    // forward swipe. Reframe the viewport but keep this walk's original span.
    const span=wasMoving?trackHeight:opening?.span;
    const toolbar=direct.matches&&width===priorWidth&&height>width&&Math.abs(span-height)<=170;
    trackHeight=toolbar?span:height;
    distance=Math.round(trackHeight*(info.travel||2.42));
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
      // Catch up through the opening frames when the visitor scrolled while
      // the entrance was loading, instead of appearing halfway through it.
      resetFollow(wasPrimed ? 0 : clamp((scrollY-origin)/distance));
      if(player)return;
      // During an early scroll the photograph and WebGL plate crossfade
      // while the opening zoom is still running. Share its original clock.
      const zoom = shot.closest('.slides').getAnimations?.().find(a => a.animationName==='intro-space');
      if (zoom?.startTime != null) {
        canvas.animate(zoom.effect.getKeyframes(),zoom.effect.getTiming()).startTime = zoom.startTime;
      }
    }
  }
  function scene() {
    previous = value;
    const {t,p} = player ? {t:value,p:value} : entrance.timing(value);
    const title = (1-ease(.001,.083,t))*(1-(opening?.amount||0));
    const finish = ease(.914,.995,p);
    const dock = 1-ease(player ? .852 : .773,.974,p);
    const copy = ease(.912,.998,p);
    const scale = 1 + (width>height ? .38 : .087)*dock
        - (width>height ? .64 : .47)*(1-ease(.607,.806,p));
    const opacity = Math.max(title,finish);

    mast.classList.toggle('scrolled',p>.5);
    const hideMast = t>.072 && p<.934;
    if (mast.inert!==hideMast) mast.inert=hideMast;
    mast.style.setProperty('--nav-in',opacity);
    if (hero.inert!==(t>=.104)) hero.inert=t>=.104;
    hero.style.setProperty('--photo',1-ease(.001,.041,t));
    hero.style.setProperty('--shade',1-ease(.011,player ? .096 : .127,t));
    hero.style.setProperty('--hero-copy',title);
    stage.classList.toggle('inside',t>=(player ? .1 : .19));
    // Clip the full film canvas to the drag area only after the plinth
    // fits inside it. The last few centimetres of the dolly need the margin.
    stage.classList.toggle('arrived',p>=(player ? .971 : .925));
    study.style.setProperty('--pose','translate3d('+dx*dock+'px,'+dy*dock+'px,0) scale('+(player?1:scale)+')');
    study.style.setProperty('--copy-in',copy);
    study.style.setProperty('--bar-in',finish);
    if(player){
      study.style.setProperty('--wash-in',0);
      filmFrame=player.draw(t,ease);
      progress=t;
      return;
    }
    study.style.setProperty('--wash-in',.26*ease(.518,.645,p)*(1-ease(.645,.795,p)));
    progress = ease(.52,.997,p);
    canvas.hidden = t>=.9;
    if (!canvas.hidden) entrance.draw(t,p);
    door.hidden=!!play || t<.248 || t>.572;
    if (!door.hidden) entrance.placeTarget(door);
  }
  // Blend actual page displacements, so wheel units, OS settings and touch
  // all use the browser's scroll distance. Each step finishes on its own
  // clock, even if a second notch arrives before the first has settled.
  const direct = matchMedia('(pointer:coarse)');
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
      releasePhoto();
      resetFollow(1);
      return;
    }
    const next = y/distance;
    // Never fade a touch visitor into a worker that has only signalled
    // geometry readiness. Wait for its first rendered frame behind the photo.
    if(player&&counter&&!counter.visible&&direct.matches&&next>0&&next<1){
      if(!opening)startPhoto(origin);
      else waitingPhoto();
      value=0;
      return;
    }
    if(opening){
      if(opening.start==null){
        opening.start=time;
        opening.duration=100+480*clamp(next);
        opening.from=opening.amount;
      }
      // Bound this one startup blend. Never replay a queue of missed
      // swipe events or continue a forward move through a reversal.
      const mix=ease(0,opening.duration,time-opening.start);
      if(mix<1&&next>0&&next<1){
        if(next<target&&position>0)opening.from*=next/target;
        const fraction=next<target?Math.min(mix,position/next):mix;
        opening.amount=opening.from*(1-mix);
        movePlate(opening.amount);
        target=next;
        value=position=next*fraction;
        requestPaint();
        return;
      }
      releasePhoto();
    }
    // Touch has native momentum. Keep the camera under the finger and
    // cancel any unfinished wheel steps immediately on a direction change.
    if (direct.matches || (next-target)*(target-position)<0) {
      resetFollow(clamp(next));
      return;
    }
    if (next !== target) {
      const delta = next-target;
      const pixels = Math.abs(delta)*distance;
      // Isolated wheel notches still need a short ramp across the sticky
      // boundary. Tighten it within a few frames of continuous scrolling.
      const interval = time-lastInput;
      continuous = clamp(continuous + (interval < 38 ? interval : -interval)/74);
      const coast=(info?.house||info?.film==='uxbridge') && next<.9?22*ease(19,99,pixels):0;
      const extra = 48*ease(3,54,pixels) + 16*ease(120,300,pixels)+coast;
      const duration = 34 + (48 + extra)*(1-continuous);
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
    if (!moving&&opening)waitingPhoto();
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
    counter?.setProgress(progress,time,filmFrame);
  }
  function jumpToDetail() {
    stop();
    releasePhoto();
    if (moving) {
      scrollTo({top:origin+distance,behavior:'instant'});
      resetFollow(1);
      requestPaint();
    } else {
      scrollTo({top:scrollY+study.getBoundingClientRect().top,behavior:'instant'});
    }
    study.focus({preventScroll:true});
  }
  link.addEventListener('click',async event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // A click can follow a swipe before the new photograph has decoded.
    // Keep the guide attached to that selection, unless the visitor moves on.
    warm();
    const guided=!!info?.film;
    if (event.detail && !session.signal.aborted && eligible() && (!entrance || (guided&&!counter?.visible))) {
      const intent = pendingTour = {};
      const signal=session.signal;
      const prepared=guided?ready?.then(()=>counter?.firstFrame):ready;
      if(guided)link.setAttribute('aria-busy','true');
      let timer;
      await Promise.race([prepared,new Promise(resolve=>{timer=setTimeout(resolve,guided?11000:1150)})]);
      clearTimeout(timer);
      if(signal!==session.signal||pendingTour!==intent)return;
      pendingTour = null;
      link.removeAttribute('aria-busy');
    }
    settleTurn();
    present(shot);
    if (measure) layout();
    if (!moving || motion.matches || event.detail===0 || value===1) return jumpToDetail();
    run();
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
  // A chapter tap can beat the WebGL imports on a cold phone. Reserve
  // the walk before the browser measures its native anchor destination.
  for (const sector of hero.querySelectorAll('.home-sector[href^="#"]')) {
    sector.addEventListener('click',event=>{
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (measure && entrance) layout();
      prime();
      warm();
    });
  }
  addEventListener('hashchange',()=>{ if (location.hash==='#detail') jumpToDetail(); });
  for (const event of ['wheel','pointerdown','touchstart','keydown']) {
    addEventListener(event,e=>{
      if (event==='wheel' && e.deltaY>0) prime();
      if (event==='keydown' && ['ArrowDown','PageDown',' ','Spacebar'].includes(e.key) &&
          !e.altKey && !e.ctrlKey && !e.metaKey &&
          !e.target.closest?.('input,textarea,select,[contenteditable]')) prime();
      if(event!=='wheel' && e.target.closest?.('.film-play') &&
         (event!=='keydown'||e.key===' '||e.key==='Enter'))return;
      stop();
    },{passive:true});
  }
  let touchY;
  addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY;},{passive:true});
  addEventListener('touchmove',e=>{if (touchY-e.touches[0]?.clientY>8) prime();},{passive:true});
  addEventListener('scroll',()=>{if(pendingTour)stop();requestPaint();},{passive:true});
  addEventListener('resize',()=>{ remeasure(); prepareEntrance(); });
  addEventListener('pageshow',remeasure);
  const observer = new ResizeObserver(remeasure);
  for (const node of [hero,study,view]) observer.observe(node);

  function showStill() {
    if (!info) return;
    session.abort();
    if(player){player=null;retireEntrance();}
    else if (sequence.classList.contains('primed')) retireEntrance();
    counter = null;
    still.hidden = false;
    link.removeAttribute('aria-busy');
    link.querySelector('span').textContent = 'View detail';
    link.setAttribute('aria-label','View the '+info.name+(info.controls?' model':' counter detail'));
  }
  function retireEntrance() {
    entryFailed=true;
    const wasInside = moving && value>.1 && scrollY<=origin+distance;
    const wasPrimed = sequence.classList.contains('primed');
    entryTask = entrance = null;
    unprime();
    setMoving(false);
    if (wasInside || (wasPrimed && scrollY>origin+innerHeight*.2)) jumpToDetail();
    remeasure();
  }
  // Only the landing photograph uses this entrance. Start its renderer
  // after the hero is painted on touch screens. The counter worker and
  // interactive controls still wait for intent.
  function londonEntry(image){
    if(entryTask)return entryTask;
    const lost=()=>{
      if(task!==entryTask)return;
      entryTask=null;
      if(!info?.film&&ready)retireEntrance();
    };
    const task=(async()=>{
      // Use the decoded resource, not the CSS width of the responsive image.
      const source=new Image();
      source.src=image.currentSrc||image.src;
      const [mod]=await Promise.all([
        import('./walkthrough.js?v=6'),source.decode(),
        import('./assets/vendor/three-170.js')
      ]);
      const scene=await mod.buildEntry(canvas,lost);
      if(!scene||task!==entryTask)return null;
      scene.setRoom(image,source);
      await scene.prepare();
      if(task!==entryTask)return null;
      // Upload the full-size first frame while the photograph still covers it.
      if(image===shot&&eligible()){
        scene.size(hero.offsetWidth,hero.offsetHeight);
        scene.draw(0,.15);
      }
      return scene;
    })();
    entryTask=task;
    return task;
  }
  // Changing the root material invalidates styles across the whole page.
  // Keep that work out of the first touch handler and its geometry reads.
  let finishPending=false;
  function prepareFinish(){
    const root=document.documentElement;
    if(finishPending||root.classList.contains('finish-ready'))return;
    finishPending=true;
    requestAnimationFrame(()=>setTimeout(()=>root.classList.add('finish-ready'),0));
  }
  function anticipate(image,signal){
    if(!direct.matches||info.film||!eligible()||document.hidden||entryTask)return;
    const begin=()=>{
      if(signal.aborted||!image.naturalWidth||!eligible()||document.hidden||scrollY>innerHeight*.2)return;
      // prepareEntrance handles the accessible fallback if this fails.
      londonEntry(image).then(()=>{if(!signal.aborted)prepareFinish();},()=>{});
    };
    const painted=()=>requestAnimationFrame(()=>requestAnimationFrame(begin));
    if(image.complete)painted();
    else image.addEventListener('load',painted,{once:true,signal});
  }
  async function prepareEntrance(preloaded) {
    if (!ready || !info || session.signal.aborted || entryFailed || !shot?.naturalWidth || !eligible() || entrance) return;
    const current = shot;
    if (info.film) {
      if(!counter&&(!preloaded||info.film!=='alai'))return;
      const {signal}=session;
      const {createPlayer}=preloaded||await import('./counter-player.js?v=7');
      if(signal.aborted || !eligible() || entrance)return;
      player??=createPlayer(stage,shot,view,signal,info,{
        stop,run,seek,skip:jumpToDetail,update(){previous=-1;requestPaint();}
      });
      if(opening)player.warm?.();
      if(!counter)return;
      entrance=player;
      player.setPlay(false);
      remeasure();
      return;
    }
    try {
      const {signal}=session;
      const scene=await londonEntry(current);
      if(signal.aborted||current!==shot||entrance||!eligible())return;
      if(!scene){retireEntrance();return;}
      canvas.hidden=false;
      scene.size(hero.offsetWidth,hero.offsetHeight);
      scene.draw(0,.15);
      entrance = scene;
      remeasure();
    } catch (error) {
      if (current!==shot) return;
      console.warn('Using the standard project view.',error);
      retireEntrance();
    }
  }
  motion.addEventListener('change',()=>{ remeasure(); prepareEntrance(); });
  async function prepareCounter(signal) {
    try {
      // Have the player ready before the renderer's first frame. An initial
      // inspection pose would waste a full-size draw before the photograph.
      const [{createCounter},preloaded] = await Promise.all([import('./counter-view.js?v=14'),
        info.film&&eligible()?import('./counter-player.js?v=7'):null]);
      if (signal.aborted) return;
      const film=info.film;
      // On an early swipe, let the crane seek while the separate model
      // assembles. Loading the cover alone still downloads no video.
      if(film==='alai'&&preloaded&&direct.matches)await prepareEntrance(preloaded);
      if(signal.aborted)return;
      const model = await createCounter(study,()=>progress,motion,showStill,shot,requestPaint,info,signal,
        film && !navigator.connection?.saveData,anchors=>player?.place(anchors));
      if (signal.aborted) return;
      counter = model;
      requestPaint();
      if(film){
        model.firstFrame.then(()=>{if(!signal.aborted)requestPaint()});
        await prepareEntrance(preloaded);
      }
    } catch (error) {
      if (!signal.aborted) {console.warn('The 3D view is unavailable.',error);showStill();}
    }
  }
  function select(image) {
    stop();
    unprime();
    session?.abort();
    session = new AbortController();
    entryFailed=false;
    const {signal} = session;
    counter = entrance = player = filmFrame = null;
    setMoving(false);
    shot = image;
    info = studies[shot.dataset.counter];
    canvas.hidden=!!(info?.film);
    study.hidden = link.hidden = !info;
    remeasure();
    if (!info) return;
    const url = new URL(location.href);
    url.searchParams.set('counter',shot.dataset.counter);
    url.hash = 'detail';
    link.href = url.href;
    link.querySelector('span').textContent = 'Explore in 3D';
    link.setAttribute('aria-label',info.controls?'Explore '+info.name+' in 3D':'Explore the '+info.name+' counter and kitchen in 3D');
    copy.querySelector('.label').textContent = info.name+' \u00a0 / \u00a0 '+info.city+', ON';
    const title = copy.querySelector('h2');
    title.firstChild.nodeValue = info.title[0];
    title.querySelector('em').textContent = info.title[1];
    copy.querySelector('h2 + p').textContent = info.copy;
    const path = document.querySelector('.location a:not([hidden])').getAttribute('href');
    copy.querySelector('.project-story').href = path;
    copy.querySelector('.project-call').href = 'https://portal.terranode.ca/connect?call=1&project='+encodeURIComponent(path);
    still.getAnimations?.().forEach(animation=>animation.cancel());
    still.alt = info.name+' '+info.city+' in 3D. '+info.alt;
    still.hidden = true;
    still.dataset.poster = info.poster;
    ready = null;
    if (location.hash === '#detail' || scrollY || image !== hero.querySelector('.slide')) warm();
    else {
      anticipate(image,signal);
      // Give the hero the connection first. Any sign of intent takes priority
      // over visibility-based loading, including keyboard and touch navigation.
      for (const type of ['pointerenter','focus','pointerdown']) link.addEventListener(type,warm,{once:true,signal});
      for (const type of ['wheel','touchstart','scroll']) addEventListener(type,warm,{once:true,passive:true,signal});
      if ('IntersectionObserver' in window) {
        const visible = new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting) { visible.disconnect(); warm(); }
        });
        visible.observe(view);
        signal.addEventListener('abort',()=>visible.disconnect(),{once:true});
      }
    }
  }
  function warm() {
    // Capture this selection before yielding. A later turn owns a different
    // session, even when several keypresses land within the same frame.
    const {signal} = session;
    if (!info || signal.aborted || ready) return;
    if(direct.matches&&eligible())prepareFinish();
    else document.documentElement.classList.add('finish-ready');
    still.src = still.dataset.poster;
    still.hidden = false;
    ready = Promise.resolve().then(() => start(signal));
  }
  async function start(signal) {
    if (signal.aborted) return;
    // Begin fetching controls alongside the selected photograph. The
    // renderer itself still needs a decoded photograph and user intent.
    if(info.film&&eligible()){
      import('./counter-view.js?v=14').catch(()=>{});
      import('./counter-player.js?v=7').catch(()=>{});
    }
    if (!shot.complete) {
      await new Promise(resolve=>{
        for (const type of ['load','error']) shot.addEventListener(type,resolve,{once:true,signal});
        signal.addEventListener('abort',resolve,{once:true});
      });
    }
    if (signal.aborted) return;
    if (!shot.naturalWidth) return showStill();
    const model = prepareCounter(signal);
    if (info.film) return model;
    return prepareEntrance();
  }
  select(hero.querySelector('.slide.active'));
  if (location.hash==='#detail') jumpToDetail();
  requestPaint();
})();
