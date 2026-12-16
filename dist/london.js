// A user-started, silent sequence of dated spreads. The document itself remains
// a complete gallery when motion, dialogs or scripting are unavailable.
(() => {
  const dialog = document.querySelector('#build-player');
  if (!dialog?.showModal) return;
  const find = selector => dialog.querySelector(selector);
  const board = find('.film-board');
  const play = find('.play-scene');
  const controls = [...dialog.querySelectorAll('[data-scenes]')];
  const photos = new Map([...document.querySelectorAll('.london figure')].map(figure =>
    [figure.dataset.view, figure.querySelector('img')]));
  const duration = 3750;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let scene = 0, elapsed = 0, previous = 0, animation, generation = 0;
  let playing = false, ready = false, opener, nextPanel;

  function progress() {
    controls[scene].style.setProperty('--played', elapsed / duration);
  }
  function step(time) {
    if (!playing || !ready || !dialog.open) return;
    if (previous) elapsed += time - previous;
    previous = time;
    if (elapsed >= duration) {
      elapsed = duration;
      progress();
      if (scene < controls.length - 1) show(scene + 1);
      else run(false);
      return;
    }
    if (!reduce.matches) progress();
    animation = requestAnimationFrame(step);
  }
  function run(active) {
    playing = active;
    cancelAnimationFrame(animation);
    previous = 0;
    play.toggleAttribute('data-paused', !active);
    play.setAttribute('aria-label', active ? 'Pause timeline' : elapsed >= duration ? 'Replay timeline' : 'Play timeline');
    if (active && ready) animation = requestAnimationFrame(step);
  }

  function panelFor(button) {
    const panel = document.createElement('div');
    panel.className = 'film-panel';
    const views = button.dataset.scenes.split(' ');
    if (views[0] === 'install') panel.dataset.shape = 'portrait';
    if (views[0] === 'room') panel.dataset.shape = 'opening';
    for (const [i, key] of views.entries()) {
      const source = photos.get(key);
      const shot = new Image();
      shot.alt = source.alt;
      shot.draggable = false;
      shot.decoding = 'async';
      shot.style.objectPosition = source.style.getPropertyValue('--point');
      shot.sizes = i ? '(max-aspect-ratio:1/1) 48vw, 32vw' : '(max-aspect-ratio:1/1) 95vw, 65vw';
      shot.srcset = source.srcset;
      shot.src = source.src;
      panel.append(shot);
    }
    return panel;
  }

  async function show(index) {
    const token = ++generation;
    ready = false;
    cancelAnimationFrame(animation);
    elapsed = 0;
    scene = (index + controls.length) % controls.length;
    const button = controls[scene];
    controls.forEach((b, i) => {
      if (i === scene) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
      b.style.setProperty('--played', i < scene ? 1 : 0);
    });
    find('.now-playing small').textContent = button.dataset.phase + '  /  ' + button.dataset.period;
    find('.now-playing p').textContent = button.dataset.title;
    find('.film-count').textContent = [scene + 1, controls.length].map(n => String(n).padStart(2,'0')).join(' / ');
    const panel = nextPanel?.index === scene ? nextPanel.panel : panelFor(button);
    nextPanel = null;
    board.setAttribute('aria-busy', 'true');
    await Promise.allSettled([...panel.children].map(image => image.decode()));
    if (generation !== token || !dialog.open) return;
    const old = board.lastElementChild;
    if (old && !reduce.matches && playing) {
      old.setAttribute('aria-hidden','true');
      panel.classList.add('incoming');
      panel.lastElementChild.addEventListener('animationend', () => old.remove(), {once:true});
      board.replaceChildren(old, panel);
    } else board.replaceChildren(panel);
    board.removeAttribute('aria-busy');
    ready = true;
    run(playing);
    // Prepare only the next three frames, at their actual display sizes.
    if (playing && controls[scene + 1]) nextPanel = {index:scene + 1, panel:panelFor(controls[scene + 1])};
  }

  function seek(index) {
    run(false);
    show(index);
  }
  function toggle() {
    if (!playing && elapsed >= duration) show(0);
    run(!playing);
  }
  for (const button of document.querySelectorAll('[data-start]')) {
    button.hidden = false;
    button.addEventListener('click', () => {
      opener = button;
      dialog.showModal();
      show(Number(button.dataset.start));
      run(true);
      play.focus({preventScroll:true});
    });
  }
  controls.forEach((button, i) => button.addEventListener('click', () => seek(i)));
  find('.end-build').addEventListener('click', () => dialog.close());
  find('.prev-scene').addEventListener('click', () => seek(scene - 1));
  find('.next-scene').addEventListener('click', () => seek(scene + 1));
  play.addEventListener('click', toggle);
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    switch (event.key) {
      case 'ArrowLeft': seek(scene - 1); break;
      case 'ArrowRight': seek(scene + 1); break;
      case 'Home': seek(0); break;
      case 'End': seek(controls.length - 1); break;
      case ' ': toggle(); break;
      default: return;
    }
    event.preventDefault();
  });
  let pointer;
  board.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    pointer = event;
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer?.pointerId) return;
    const dx = event.clientX - pointer.clientX, dy = event.clientY - pointer.clientY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.4 * Math.abs(dy)) seek(scene - Math.sign(dx));
    pointer = null;
  });
  board.addEventListener('pointercancel', () => { pointer = null; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) run(false);
  });
  dialog.addEventListener('close', () => {
    ++generation;
    run(false);
    nextPanel = null;
    board.replaceChildren();
    opener?.focus({preventScroll:true});
  });
})();
