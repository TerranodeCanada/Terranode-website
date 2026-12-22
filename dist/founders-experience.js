(() => {
  const section = document.querySelector('.founders-experience');
  if (!section) return;
  const stage = section.querySelector('.founder-stage');
  const control = section.querySelector('.founder-motion');
  const label = control.querySelector('.motion-label');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 760px)');
  const clamp = value => Math.max(-1, Math.min(1, value));
  let enabled = true;
  let visible = false;
  let frame = 0, lastTime = 0;
  let x = 0, y = 0, scroll = 0;
  let targetX = 0, targetY = 0, targetScroll = 0;
  let measure = true;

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
    const ease = 1 - Math.exp(-Math.min(50, time - lastTime) / 105);
    lastTime = time;
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    scroll += (targetScroll - scroll) * ease;
    const phone = compact.matches;
    stage.style.setProperty('--depth-x', (-y * 1.5 + scroll * (phone ? 2.1 : .65)).toFixed(3) + 'deg');
    stage.style.setProperty('--depth-y', (x * (phone ? 3.8 : 1.8) - scroll * (phone ? 1.8 : 0)).toFixed(3) + 'deg');
    stage.style.setProperty('--light-shift', (x * 36 + scroll * 45).toFixed(2) + 'px');
    stage.style.setProperty('--parallax-x', (x * (phone ? 8 : 13)).toFixed(2) + 'px');
    stage.style.setProperty('--parallax-y', (y * (phone ? 5 : 8)).toFixed(2) + 'px');
    stage.style.setProperty('--scroll-depth', (-scroll * (phone ? 19 : 13)).toFixed(2) + 'px');
    if (Math.abs(targetX - x) + Math.abs(targetY - y) + Math.abs(targetScroll - scroll) > .002) schedule();
  }
  function centerPointer() {
    targetX = targetY = 0;
    schedule();
  }
  function track(event) {
    if (!allowed() || !event.isPrimary) return;
    const rect = section.getBoundingClientRect();
    targetX = clamp((event.clientX - rect.left) * 2 / rect.width - 1);
    targetY = clamp((event.clientY - rect.top) * 2 / stage.offsetHeight - 1);
    schedule();
  }
  function availability() {
    control.hidden = reduce.matches;
    control.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'Motion on' : 'Motion off';
    if (allowed()) {
      onScroll();
      return;
    }
    cancelAnimationFrame(frame);
    frame = lastTime = 0;
    targetX = targetY = targetScroll = x = y = scroll = 0;
    for (const key of ['--depth-x', '--depth-y', '--light-shift', '--parallax-x', '--parallax-y', '--scroll-depth']) stage.style.removeProperty(key);
  }

  // Touch, pen and mouse share the same scene. Keep page scrolling and zoom native.
  for (const type of ['pointerdown', 'pointermove']) stage.addEventListener(type, track, {passive: true});
  for (const type of ['pointercancel', 'pointerleave', 'pointerup']) stage.addEventListener(type, centerPointer);
  control.addEventListener('click', () => { enabled = !enabled; availability(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; availability(); }).observe(stage);
  addEventListener('scroll', onScroll, {passive: true});
  addEventListener('resize', onScroll, {passive: true});
  document.addEventListener('visibilitychange', availability);
  reduce.addEventListener('change', availability);
  availability();
})();
