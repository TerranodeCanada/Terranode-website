(() => {
  const section = document.querySelector('.about .introductions');
  if (!section) return;
  const studio = section.querySelector('.studio');
  const lights = section.querySelector('.studio-light');
  const control = section.querySelector('.motion');
  const reduce = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), (prefers-contrast: more), print');
  const portraits = [...section.querySelectorAll('.founder img')].map(photo => ({
    photo, frame: photo.parentElement, summary: photo.closest('summary'),
    light: '--'+photo.dataset.shot+'-light', delay: photo.dataset.shot==='dipesh' ? 55 : 70,
    velocityX: 0, velocityY: 0,
    x: 0, y: 0, targetX: 0, targetY: 0, renderer: null, pending: null
  }));
  let enabled = true, visible = false, loading = false;
  let frame = 0, previous = 0, time = 0, lastDraw = 0;
  let measure = true, depth = 0, targetDepth = 0;
  let press = null, dragged = false;

  function prepare() {
    if (loading) return;
    loading = true;
    // Each still remains usable while its own renderer is loading or when
    // hardware acceleration is unavailable.
    for (const item of portraits) {
      import('./about-portrait.js?v=5').then(module => module.createPortrait(item.photo))
        .then(renderer => {
          if (renderer) item.renderer = renderer;
          else item.frame.classList.add('still-depth');
          if (item.pending && canMove()) renderer?.approach(item.pending.x, item.pending.y, time);
          item.pending = null;
          schedule();
        }).catch(() => item.frame.classList.add('still-depth'));
    }
  }

  function canMove() {
    return enabled && !reduce.matches && visible && !document.hidden;
  }
  function schedule() {
    if (canMove() && !frame) frame = requestAnimationFrame(paint);
  }
  function scrolled() {
    measure = true;
    schedule();
  }
  function approach(current, target, elapsed, delay) {
    if (Math.abs(target-current)<.001) return target;
    return current + (target-current) * (1-Math.exp(-elapsed/delay));
  }
  // A damped response carries velocity through a change in direction.
  // Use elapsed time so touch, trackpad and mouse follow the same curve.
  function follow(item, axis, velocity, target, elapsed) {
    const rate = 1 / item.delay;
    const decay = Math.exp(-elapsed * rate);
    const offset = item[axis] - target;
    const step = (item[velocity] + rate * offset) * elapsed;
    item[axis] = target + (offset + step) * decay;
    item[velocity] = (item[velocity] - rate * step) * decay;
    if (Math.abs(item[axis] - target) < .0005 && Math.abs(item[velocity]) < .00001) {
      item[axis] = target;
      item[velocity] = 0;
    }
  }
  function paint(now) {
    frame = 0;
    if (!canMove()) return;
    if (measure) {
      const rect = studio.getBoundingClientRect();
      targetDepth = Math.min(1, Math.max(0, (section.offsetTop-rect.top) / rect.height));
      measure = false;
    }
    const elapsed = previous ? Math.min(64,now-previous) : 16;
    previous = now;
    time += elapsed / 1000;
    const scrolling = depth !== targetDepth;
    depth = approach(depth,targetDepth,elapsed,115);
    let moving = scrolling;
    for (const item of portraits) {
      const active = item.targetX !== item.x || item.targetY !== item.y || item.velocityX || item.velocityY;
      if (!active && !scrolling) continue;
      if (active) {
        follow(item, 'x', 'velocityX', item.targetX, elapsed);
        follow(item, 'y', 'velocityY', item.targetY, elapsed);
        item.frame.style.setProperty('--pan',(item.x*10).toFixed(2)+'px');
        item.frame.style.setProperty('--rise',(item.y*6).toFixed(2)+'px');
        moving = true;
      }
      // Scroll changes only the light on the stone. It never moves a head
      // or advances both subjects toward the camera together.
      const fall = item.photo.dataset.shot==='dipesh' ? Math.min(1,depth*1.6) : Math.max(0,depth-.23)*1.3;
      const dx = (item.x*21).toFixed(2), dy = (item.y*12+fall*24).toFixed(2);
      lights.style.setProperty(item.light,dx+'px, '+dy+'px');
    }
    const running = portraits.some(item => item.renderer?.available);
    if (running && (moving || now - lastDraw >= 15)) {
      for (const item of portraits) item.renderer?.draw(time);
      lastDraw = now;
    }
    if (moving || running) schedule();
  }

  function sync() {
    control.hidden = reduce.matches;
    control.setAttribute('aria-pressed', String(enabled));
    control.querySelector('.motion-label').textContent = enabled ? 'Motion on' : 'Motion off';
    if (canMove()) {
      prepare();
      scrolled();
      return;
    }
    cancelAnimationFrame(frame);
    for (const item of portraits) {
      item.renderer?.still();
      item.pending = null;
      item.x = item.y = item.targetX = item.targetY = 0;
      item.velocityX = item.velocityY = 0;
      item.frame.style.removeProperty('--pan');
      item.frame.style.removeProperty('--rise');
      lights.style.removeProperty(item.light);
    }
    lastDraw = previous = frame = targetDepth = depth = 0;
    press = null;
  }

  // Keep a drag with its initial portrait, even if it crosses the gap.
  function track(item, event) {
    if (!event.isPrimary || !canMove()) return;
    if (press && press.item !== item) return;
    if (press && Math.abs(event.clientX - press.start) > 9) dragged = true;
    // Hit-test against the uncropped source. The frame itself includes
    // empty space where only the spotlight responds to the pointer.
    const image = item.photo.getBoundingClientRect();
    const x = (event.clientX - image.left) / image.width;
    const y = (event.clientY - image.top) / image.height;
    if (item.renderer) item.renderer.approach(x, y, time);
    else item.pending = {x, y};
    const rect = item.frame.getBoundingClientRect();
    const clamp = value => Math.max(-1, Math.min(1, value));
    item.targetX = clamp((event.clientX-rect.left)*2/rect.width-1);
    item.targetY = clamp((event.clientY-rect.top)*2/rect.height-1);
    schedule();
  }
  for (const item of portraits) {
    const summary = item.summary;
    summary.addEventListener('pointerdown', event => {
      if (!event.isPrimary) return;
      dragged = false;
      press = {item,start:event.clientX};
      summary.setPointerCapture(event.pointerId);
      track(item,event);
    }, {passive:true});
    summary.addEventListener('pointermove', event => track(item,event), {passive:true});
    for (const type of ['pointercancel','pointerleave','pointerup']) {
      summary.addEventListener(type, event => {
        if (!event.isPrimary) return;
        if (press?.item === item) press = null;
        if (type === 'pointerup' && event.pointerType !== 'touch') return;
        item.pending = null;
        item.renderer?.leave(type === 'pointerup');
        item.targetX = item.targetY = 0;
        schedule();
      });
    }
  }
  control.addEventListener('click', () => { enabled = !enabled; sync(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(studio);
  addEventListener('scroll', scrolled, {passive: true});
  addEventListener('resize', () => {
    for (const item of portraits) item.renderer?.resize();
    scrolled();
  });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  sync();

  // Let a swipe explore the light without opening a bio. Keep native summary
  // clicks and keyboard activation, bringing just the new answer into view.
  for (const summary of document.querySelectorAll('.about main summary')) {
    summary.addEventListener('click', event => {
      if (dragged && event.detail && section.contains(summary)) {
        event.preventDefault();
        return;
      }
      const panel = summary.closest('details');
      if (panel.open) return;
      panel.addEventListener('toggle', () => {
        if (!panel.open) return;
        const answer = panel.querySelector('.biography') || panel;
        answer.scrollIntoView({block: 'nearest', behavior: reduce.matches || !enabled ? 'instant' : 'smooth'});
      }, {once: true});
    });
  }
})();
