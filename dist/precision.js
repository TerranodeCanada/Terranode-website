// Local, opt-in switch sounds. No microphone, audio files or remote requests.
(() => {
  const key = document.querySelector('.sound-key');
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (key && Audio) {
    const preference = 'terranode.sound';
    let on = false, context, last = -Infinity, voice;
    const cache = new Map();
    function reflect(enabled) {
      on = enabled;
      if (!on) voice?.stop();
      key.setAttribute('aria-pressed', String(on));
      key.title = on ? 'Turn sound off' : 'Turn sound on';
    }
    function sync() {
      try { reflect(localStorage.getItem(preference) === 'on'); } catch { /* Private browsing */ }
    }
    sync();
    key.hidden = false;
    addEventListener('pageshow', sync);
    addEventListener('storage', e => { if (e.key === preference || e.key === null) sync(); });

    // A short stem impact and two damped plate resonances. The three voices
    // differ in body pitch, decay and the brightness of the initial contact.
    function sample(kind) {
      if (cache.has(kind)) return cache.get(kind);
      const [base, decay, click] = { key:[242,63,.36], thock:[152,84,.2], tick:[460,34,.45] }[kind];
      const rate = context.sampleRate;
      const buffer = context.createBuffer(1, Math.ceil(rate * decay / 1000), rate);
      const channel = buffer.getChannelData(0);
      let low = 0;
      for (let i = 0; i < channel.length; i++) {
        const t = i / rate;
        const phase = 2 * Math.PI * base * t;
        low = low * .62 + (Math.random() - .5) * .76;
        const stem = low * click * Math.exp(-480*t);
        const plate = (.44 * Math.sin(phase) + .17 * Math.sin(2.69*phase)) * Math.exp(-6*i/channel.length);
        channel[i] = (stem + plate) * Math.min(1, t*3500) * .077;
      }
      cache.set(kind, buffer);
      return buffer;
    }
    async function strike(kind) {
      const now = performance.now();
      if (!on || now-last < 125 || document.hidden) return;
      last = now;
      try {
        context ??= new Audio();
        if (context.state !== 'running') await context.resume();
        if (!on || now !== last || document.hidden || performance.now()-now > 300) return;
        voice?.stop();
        voice = context.createBufferSource();
        voice.buffer = sample(kind);
        voice.connect(context.destination);
        voice.start();
      } catch { reflect(false); }
    }
    document.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const hit = event.target.closest('button,a[href],summary,input[type=checkbox]');
      if (!hit || hit.matches(':disabled,[aria-disabled=true]')) return;
      if (hit === key) {
        reflect(!on);
        try { localStorage.setItem(preference, on ? 'on' : 'off'); } catch {}
      }
      if (on) strike(hit.matches('.solid,.contact-key,.action,.ask,.card a') ? 'thock'
        : hit.matches('[data-theme-set],[data-pair],[data-filter],[data-view],input') ? 'tick' : 'key');
    }, true);
    // Change commits once on release. No sound for every pixel or hover.
    document.addEventListener('change', event => {
      if (event.isTrusted && event.target.matches('input[type=range],select')) strike('tick');
    });
  }

  const allow = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const targets = '.contact-console,.featured .card,.work-grid:not(.list) .card';
  let current, frame, x, y;
  function reset() {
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
    if (current.matches('.contact-console')) current.style.setProperty('--shine', (25+horizontal*52)+'%');
  }
  function move(event) {
    if (event.pointerType !== 'mouse') return;
    const surface = event.target.closest(targets);
    if (surface !== current) reset();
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
