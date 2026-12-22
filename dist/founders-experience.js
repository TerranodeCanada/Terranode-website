(() => {
  const section = document.querySelector('.founders-experience');
  if (!section) return;
  const control = section.querySelector('.founder-motion');
  const label = control.querySelector('.motion-label');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 761px)');
  let enabled = true;
  let visible = false;
  let frame = 0;
  let x = 0, y = 0, scroll = 0;
  let targetX = 0, targetY = 0, targetScroll = 0;
  const allowed = () => enabled && !reduce.matches && fine.matches && visible && !document.hidden;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function paint() {
    frame = 0;
    if (!allowed()) return;
    x += (targetX - x) * .09;
    y += (targetY - y) * .09;
    scroll += (targetScroll - scroll) * .09;
    section.style.setProperty('--depth-x', (-y * 1.25).toFixed(3) + 'deg');
    section.style.setProperty('--depth-y', (x * 1.8).toFixed(3) + 'deg');
    section.style.setProperty('--light-x', (68 + x * 12).toFixed(2) + '%');
    section.style.setProperty('--light-y', (34 + y * 12).toFixed(2) + '%');
    section.style.setProperty('--scroll-depth', scroll.toFixed(3) + 'px');
    if (Math.abs(targetX - x) + Math.abs(targetY - y) + Math.abs(targetScroll - scroll) > .02) frame = requestAnimationFrame(paint);
  }
  function schedule() { if (allowed() && !frame) frame = requestAnimationFrame(paint); }
  function reset() {
    cancelAnimationFrame(frame); frame = 0;
    targetX = targetY = targetScroll = x = y = scroll = 0;
    for (const name of ['--depth-x', '--depth-y', '--light-x', '--light-y', '--scroll-depth']) section.style.removeProperty(name);
  }
  function onScroll() {
    if (!allowed()) return;
    const rect = section.getBoundingClientRect();
    targetScroll = clamp((innerHeight / 2 - rect.top - rect.height / 2) / innerHeight, -.6, .6) * 18;
    schedule();
  }
  function availability() {
    control.hidden = reduce.matches || !fine.matches;
    control.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'Motion on' : 'Motion off';
    if (!allowed()) reset(); else onScroll();
  }
  section.addEventListener('pointermove', event => {
    if (!allowed() || event.pointerType !== 'mouse') return;
    if (event.target.closest('.founder-note, button')) { targetX = x; targetY = y; return; }
    const rect = section.getBoundingClientRect();
    targetX = clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
    targetY = clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
    schedule();
  });
  section.addEventListener('pointerleave', () => { targetX = targetY = 0; schedule(); });
  control.addEventListener('click', () => { enabled = !enabled; availability(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; availability(); }).observe(section);
  addEventListener('scroll', onScroll, {passive: true});
  addEventListener('resize', availability, {passive: true});
  document.addEventListener('visibilitychange', availability);
  reduce.addEventListener('change', availability);
  fine.addEventListener('change', availability);
  availability();
})();
