(() => {
  const section = document.querySelector('.founders-experience');
  if (!section) return;
  const stage = section.querySelector('.founder-stage');
  const photo = stage.querySelector('.founder-portrait img');
  const control = section.querySelector('.founder-motion');
  const label = control.querySelector('.motion-label');
  const reduce = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const compact = matchMedia('(max-width: 760px)');
  const clamp = value => Math.max(-1, Math.min(1, value));
  let enabled = true;
  let visible = false;
  let frame = 0, lastTime = 0;
  let x = 0, y = 0, scroll = 0;
  let targetX = 0, targetY = 0, targetScroll = 0;
  let measure = true, loading = false, renderer = null, pending = null;
  let seconds = 0, lastDraw = 0;

  // Leave the homepage's lazy photo and the accessible still in place. Only
  // load geometry once the portrait actually enters the viewport.
  function prepare() {
    if (loading) return;
    loading = true;
    import('./founders-portrait.js?v=4').then(m => m.createDuo(photo)).then(result => {
      renderer = result;
      if (pending && allowed()) renderer?.approach(pending.x, pending.y, seconds);
      pending = null;
      schedule();
    }).catch(() => {
      // With no hardware acceleration, the photo and its real shadows remain.
      renderer = null;
    });
  }
  function approach(value, target, ease) {
    return Math.abs(value-target)<.001 ? target : value+(target-value)*ease;
  }

  function allowed() { return enabled && !reduce.matches && visible && !document.hidden; }
  function schedule() {
    if (allowed() && !frame) frame = requestAnimationFrame(paint);
  }
  function onScroll() {
    measure = true;
    schedule();
  }
  function paint(time) {
    frame = 0;
    if (!allowed()) return;
    if (measure) {
      // Measure the untransformed section so tilting the stage can't feed back
      // into the scroll position. On phones the copy sits below the scene.
      const center = section.getBoundingClientRect().top + stage.offsetHeight / 2;
      targetScroll = clamp((innerHeight * .4 - center) / (innerHeight * .63));
      measure = false;
    }
    const elapsed = lastTime ? Math.min(64, time - lastTime) : 16;
    const ease = 1 - Math.exp(-elapsed / 105);
    lastTime = time;
    seconds += elapsed / 1000;
    const ambient = x !== targetX || y !== targetY || scroll !== targetScroll;
    x = approach(x, targetX, ease);
    y = approach(y, targetY, ease);
    scroll = approach(scroll, targetScroll, ease);
    if (ambient) lightScene();
    const live = renderer?.available;
    if (live && time - lastDraw >= 15) {
      renderer.draw(seconds);
      lastDraw = time;
    }
    if (ambient || live) schedule();
  }
  function lightScene() {
    const phone = compact.matches;
    stage.style.setProperty('--depth-x', (-y * 1.5 + scroll * (phone ? 2.1 : .65)).toFixed(3) + 'deg');
    stage.style.setProperty('--depth-y', (x * (phone ? 3.8 : 1.8) - scroll * (phone ? 1.8 : 0)).toFixed(3) + 'deg');
    stage.style.setProperty('--light-shift', (x * 36 + scroll * 45).toFixed(2) + 'px');
    stage.style.setProperty('--parallax-x', (x * (phone ? 8 : 13)).toFixed(2) + 'px');
    stage.style.setProperty('--parallax-y', (y * (phone ? 5 : 8)).toFixed(2) + 'px');
    stage.style.setProperty('--scroll-depth', (-scroll * (phone ? 19 : 13)).toFixed(2) + 'px');
  }
  function centerPointer(event) {
    if (event && !event.isPrimary) return;
    pending = null;
    renderer?.leave(event?.type === 'pointerup' && event.pointerType === 'touch');
    targetX = targetY = 0;
    schedule();
  }
  function track(event) {
    if (!allowed() || !event.isPrimary) return;
    const rect = photo.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    if (renderer) renderer.approach(px, py, seconds);
    else pending = {x:px, y:py};
    // Move the wall and lettering gently without shifting the portrait.
    targetX = .36 * clamp(px * 2 - 1);
    targetY = .36 * clamp(py * 2 - 1);
    schedule();
  }
  function availability() {
    control.hidden = reduce.matches;
    control.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'Motion on' : 'Motion off';
    if (allowed()) {
      prepare();
      onScroll();
      return;
    }
    cancelAnimationFrame(frame);
    renderer?.still();
    centerPointer();
    frame = lastTime = lastDraw = 0;
    targetScroll = x = y = scroll = 0;
    for (const key of ['--depth-x', '--depth-y', '--light-shift', '--parallax-x', '--parallax-y', '--scroll-depth']) stage.style.removeProperty(key);
  }

  // Touch, pen and mouse share the same scene. Keep page scrolling and zoom native.
  for (const type of ['pointerdown', 'pointermove']) stage.addEventListener(type, track, {passive: true});
  for (const type of ['pointercancel', 'pointerleave']) stage.addEventListener(type, centerPointer);
  stage.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch') centerPointer(event);
  });
  control.addEventListener('click', () => { enabled = !enabled; availability(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; availability(); }).observe(stage);
  addEventListener('scroll', onScroll, {passive: true});
  addEventListener('resize', () => {
    renderer?.resize();
    centerPointer();
    onScroll();
  }, {passive: true});
  document.addEventListener('visibilitychange', availability);
  reduce.addEventListener('change', availability);
  availability();
})();
