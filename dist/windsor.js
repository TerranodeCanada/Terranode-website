/* Keep the photos, captions and native film controls usable without this script. */
(() => {
  const story = document.querySelector('.windsor');
  if (!story) return;

  const videos = [...story.querySelectorAll('video')];
  function stopFilms(except) {
    for (const video of videos) if (video !== except && !video.paused) video.pause();
  }
  for (const video of videos) {
    const button = video.parentElement.querySelector('.start-film');
    if (!video.canPlayType('video/mp4')) continue;
    function showPoster() {
      video.controls = false;
      button.hidden = false;
      delete video.closest('figure').dataset.started;
    }
    showPoster();
    button.addEventListener('click', async () => {
      stopFilms(video);
      video.closest('figure').dataset.started = '';
      button.hidden = true;
      video.controls = true;
      video.focus({preventScroll:true});
      try { await video.play(); } catch { /* Keep the native retry controls. */ }
    });
    video.addEventListener('play', () => stopFilms(video));
    video.addEventListener('ended', () => {
      if (document.fullscreenElement) return;
      const focused = document.activeElement === video;
      video.load();
      showPoster();
      if (focused) button.focus({preventScroll:true});
    });
    video.addEventListener('error', () => {
      button.hidden = true;
      video.controls = true;
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (!entry.isIntersecting && entry.target !== document.pictureInPictureElement) entry.target.pause();
    });
    videos.forEach(video => observer.observe(video));
  }
  story.addEventListener('click', event => {
    if (event.target.closest('[data-large],.chapters a')) stopFilms();
  }, true);

  const build = story.querySelector('.build');
  const controls = build.querySelector('.phase-switch');
  const buttons = [...controls.querySelectorAll('button')];
  const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const small = matchMedia('(max-width:700px)');
  const wide = build.querySelector('[data-viewpoint="wide"]');
  const front = build.querySelector('[data-viewpoint="front"]');
  const angle = build.querySelector('.angle');
  let selected = small.matches ? 0 : 1;
  let frontView = false;

  function render() {
    build.dataset.progress = buttons[selected].dataset.phase;
    buttons.forEach((button, i) => {
      const current = selected === i;
      const panel = panels[i];
      button.setAttribute('aria-pressed', current);
      panel.classList.toggle('condensed', !current);
      panel.querySelectorAll('[data-large]').forEach(link => {
        if (!link.dataset.enlarge) link.dataset.enlarge = link.getAttribute('aria-label');
        link.setAttribute('aria-label', current ? link.dataset.enlarge : 'Expand ' + button.firstChild.textContent + ' view');
      });
    });
    const after = panels[selected].id === 'phase-after';
    build.dataset.angle = after && frontView ? 'front' : 'wide';
    wide.hidden = !after || frontView;
    front.hidden = !wide.hidden;
    angle.hidden = !after;
    angle.textContent = frontView ? 'Wide view' : 'Front view';
  }
  function select(index, focus = false) {
    selected = index;
    render();
    if (focus) buttons[selected].focus({preventScroll:true});
  }
  buttons.forEach((button,i) => {
    button.addEventListener('click', () => select(i));
    panels[i].addEventListener('click', event => {
      if (i === selected || !event.target.closest('[data-large]') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();
      select(i, event.detail === 0);
    }, true);
  });
  controls.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = buttons.indexOf(event.target);
    const next = {ArrowRight:(index+1)%3, ArrowLeft:(index+2)%3, Home:0, End:2}[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    select(next, true);
  });
  angle.addEventListener('click', () => {frontView = !frontView; render();});

  let start;
  build.addEventListener('touchstart', e => {
    start = small.matches && e.touches.length === 1 && !e.target.closest('button') ? e.touches[0] : null;
  }, {passive:true});
  build.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy)*1.7)) select(Math.max(0, Math.min(2, selected - Math.sign(dx))));
  }, {passive:true});
  build.addEventListener('touchcancel', () => {start = null;}, {passive:true});
  controls.hidden = false;
  render();
})();
