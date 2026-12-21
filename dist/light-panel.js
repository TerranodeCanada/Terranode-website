// The two views are real site photographs. The middle is an illustrative
// section through the light box, using the photographed artwork as its face.
const section = document.querySelector('.light-study');
if (section) {
  const pair = section.querySelector('.pair');
  const [before, after] = pair.querySelectorAll('figure');
  const controls = section.closest('section').querySelector('.switch');
  const picture = after.querySelector('img');
  const calibrated = before.querySelector('[data-shot="room-ff9dbbed6668"]') &&
    picture.dataset.shot === 'room-35a8ecb5097a' && CSS.supports('width','1cqw');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const view = calibrated ? createPanel() : null;
  const buttons = [...controls.querySelectorAll('button')];
  let progress = 0, frame = 0, active, drag;

  function createPanel() {
    pair.classList.add('light-stage');
    after.classList.remove('chosen');
    pair.insertAdjacentHTML('beforeend', `
      <div class="light-model" id="light-section" role="img" aria-label="Illustration of the LED grid, light diffusion and printed artwork separated in space.">
        <div class="light-case"><div class="light-leds"></div></div>
        <div class="light-glass"></div>
        <div class="light-print"><div></div></div>
      </div>
      <div class="light-notes" aria-hidden="true">
        <span>LED grid</span><span>Diffusion</span><span>Artwork</span>
      </div>`);
    const model = pair.querySelector('.light-model');
    const [leds,glass,art] = model.children;
    const print = picture.cloneNode();
    print.removeAttribute('data-shot');
    print.alt = '';
    art.firstElementChild.append(print);
    controls.lastElementChild.insertAdjacentHTML('beforebegin',
      '<button data-pair="0.5" aria-controls="light-section" aria-pressed="false">Layers</button>');
    section.insertAdjacentHTML('beforeend', `
      <label class="light-scrub">
        <span>Drag to explore</span>
        <input type="range" min="0" max="100" value="50" aria-label="Atithi light panel, from installation through layers to finished room">
      </label>`);
    return {model, leds, glass, art, notes:pair.querySelector('.light-notes'),
      slider:section.querySelector('input')};
  }

  function ease(a,b,x) {
    const t = Math.min(1,Math.max(0,(x-a)/(b-a)));
    return t*t*(3-2*t);
  }
  function pose(t) {
    progress = t;
    const nearest = view ? Math.round(2*t)/2 : Math.round(t);
    if (nearest !== active) {
      active = nearest;
      for (const button of buttons) {
        button.setAttribute('aria-pressed',String(+button.dataset.pair === nearest));
      }
      before.setAttribute('aria-hidden',String(nearest !== 0));
      after.setAttribute('aria-hidden',String(nearest !== 1));
      view?.model.setAttribute('aria-hidden',String(nearest !== .5));
    }
    if (!view) { before.hidden = t > 0; after.hidden = !t; return; }
    const {model,leds,glass,art,notes,slider} = view;
    slider.value = Math.round(t*100);
    slider.style.setProperty('--revealed', slider.value+'%');
    slider.setAttribute('aria-valuetext', t===0 ? 'Before installation' : t===1 ? 'Finished room' :
      t===.5 ? 'Separated layers' : slider.value+'% through the lighting study');
    // The projective centre moves from the exposed grid to the mounted print.
    // Units are relative to the width of the 4:3 site photograph.
    // Fit the final pose before the photo fades in, so the print never doubles.
    const open = ease(.12,.50,t)*(1-ease(.50,.89,t));
    const room = ease(.17,.83,t);
    const yaw = 48*open, pitch = -17*open;
    const split = 31*open*open;
    const x = (-2.4 + 3.8*room)*(1-open) - 2.4*open;
    const y = (-10.1 - 4.4*room)*(1-open);
    const scale = 1 + .08*(1-room)*(1-open) - .035*open;
    before.style.opacity = 1-ease(.01,.195,t);
    after.style.opacity = ease(.84,.989,t);
    model.style.transform = `translate(${x}cqw,${y}cqw) rotateX(${pitch}deg) rotateY(${yaw}deg) scale(${scale})`;
    leds.style.transform = `translateZ(${-split}cqw)`;
    leds.style.opacity = ease(.005,.115,t)*(1-ease(.74,.97,t));
    glass.style.opacity = ease(.11,.32,t)*(1-ease(.74,.9,t));
    art.style.transform = `translateZ(${split}cqw)`;
    art.style.opacity = ease(.24,.435,t)*(1-ease(.91,.995,t));
    notes.style.opacity = ease(.35,.48,t)*(1-ease(.52,.65,t));
  }
  function seek(t) {
    cancelAnimationFrame(frame);
    if (!view || reduced.matches || t === progress) return pose(t);
    const from = progress, start = performance.now();
    const length = 230 + Math.abs(from-t)*460;
    function move(now) {
      const f = ease(0,length,now-start);
      pose(from+(t-from)*f);
      if (f < 1) frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  }
  buttons.forEach((button,index)=>{
    button.onclick = ()=>seek(+button.dataset.pair);
    button.onkeydown = e=>{
      const step = {ArrowLeft:-1,ArrowRight:1}[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[(index+step+buttons.length)%buttons.length];
      next.focus();
      next.click();
    };
  });
  if (view) {
    view.slider.oninput = ()=>{ cancelAnimationFrame(frame); pose(view.slider.valueAsNumber/100); };
    pair.onpointerdown = e=>{
      if (!e.isPrimary || e.button) return;
      cancelAnimationFrame(frame);
      drag = {x:e.clientX, start:progress, width:pair.clientWidth};
      pair.setPointerCapture(e.pointerId);
    };
    pair.onpointermove = e=>{
      if (!drag || !pair.hasPointerCapture(e.pointerId)) return;
      const t = drag.start+(e.clientX-drag.x)/(.88*drag.width);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(()=>pose(Math.min(1,Math.max(0,t))));
    };
    pair.onlostpointercapture = ()=>{drag=null;};
    reduced.addEventListener('change', () => { if (reduced.matches) seek(active); });
  }
  const initial = () => {
    cancelAnimationFrame(frame);
    pose(location.hash==='#room-wide' ? 0 : location.hash==='#room-detail' || !view ? 1 : .5);
  };
  initial();
  addEventListener('hashchange',()=>{if(/^#room-(wide|detail)$/.test(location.hash))initial()});
}
