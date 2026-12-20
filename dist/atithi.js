
const walk = document.querySelector('.at-walk');
const room = document.querySelector('.at-room-tour');

if (walk) setUpBuildSequence(walk);
if (room) setUpRoomViews(room);

function setUpBuildSequence(track) {
  const wideScreen = matchMedia('(min-width: 881px) and (min-height: 650px) and (prefers-reduced-motion: no-preference)');
  const display = track.querySelector('.at-walk-display');
  const stage = display.querySelector('.at-walk-stage');
  const jumps = [...display.querySelectorAll('a')];
  const beats = [...track.querySelectorAll('.at-beat')];
  const photographs = beats.map(beat => {
    const photo = beat.querySelector('img').cloneNode();
    photo.alt = '';
    photo.addEventListener('load', schedule);
    return photo;
  });
  let frame = 0;
  let nearby = false;
  let active = -1;
  let lastVisible = -1;

  const observer = new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    schedule();
  }, {rootMargin:'120px 0px'});
  observer.observe(track);

  function relayout() {
    const cinematic = wideScreen.matches;
    track.toggleAttribute('data-cinematic', cinematic);
    display.hidden = !cinematic;
    if (cinematic && !stage.firstElementChild) stage.append(...photographs);
    schedule();
  }

  function schedule() {
    if (wideScreen.matches && nearby && !frame) frame = requestAnimationFrame(draw);
  }

  function ready(index) {
    return index >= 0 && photographs[index].complete && photographs[index].naturalWidth > 0;
  }

  function draw() {
    frame = 0;
    if (!nearby || !wideScreen.matches) return;
    const bounds = stage.getBoundingClientRect();
    // Advance from the middle of the pinned image, where the adjacent copy is read.
    const edge = bounds.top + bounds.height * .61;
    const positions = beats.map(beat => beat.getBoundingClientRect());
    const index = Math.max(0, positions.findLastIndex(rect => rect.top <= edge));
    const within = Math.max(0, Math.min(1, (edge - positions[index].top) / positions[index].height));
    const dissolve = Math.min(1, within / .38);
    const alpha = dissolve * dissolve * (3 - 2 * dissolve);
    const current = ready(index) ? index : lastVisible;
    const previous = current === index && ready(index - 1) ? index - 1 : -1;
    for (const [i, photo] of photographs.entries()) {
      if (i === current) {
        photo.style.zIndex = '1';
        photo.style.opacity = previous < 0 ? '1' : String(alpha);
        photo.style.transform = `scale(${1.015 + within * .041})`;
      } else {
        photo.style.zIndex = '0';
        photo.style.opacity = i === previous ? '1' : '0';
        if (i === previous) photo.style.transform = 'scale(1.056)';
      }
    }
    if (current >= 0) lastVisible = current;
    if (index !== active) {
      active = index;
      jumps.forEach((jump, i) => {
        if (i === index) jump.setAttribute('aria-current', 'location');
        else jump.removeAttribute('aria-current');
      });
    }
  }

  wideScreen.addEventListener('change', relayout);
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  relayout();
}

function setUpRoomViews(tour) {
  const views = [...tour.querySelectorAll('.at-room-view')];
  const buttons = [...tour.querySelectorAll('[data-room-view]')];
  const copy = tour.querySelector('.at-room-copy');
  const note = copy.querySelector('.at-room-note');
  const link = copy.querySelector('.at-room-photo');
  let current = 0;
  let selection = 0;
  let outgoing;
  let clearOutgoing;

  views.forEach((view, index) => view.setAttribute('aria-hidden', String(index !== current)));
  tour.dataset.enhanced = '';
  copy.hidden = false;

  async function show(index) {
    const request = ++selection;
    if (index === current) {
      note.textContent = views[current].querySelector('figcaption').textContent;
      return;
    }
    const target = views[index];
    const picture = target.querySelector('img');
    picture.loading = 'eager';
    try {
      if (!picture.complete || !picture.naturalWidth) await picture.decode();
    } catch {
      if (request === selection) note.textContent = 'This view could not load. Choose it again or open the photographs below.';
      return;
    }
    if (request !== selection) return;

    // Let the previous frame fade underneath the new one, even on a quick second selection.
    window.clearTimeout(clearOutgoing);
    outgoing?.removeAttribute('data-outgoing');
    outgoing = views[current];
    outgoing.removeAttribute('data-active');
    outgoing.setAttribute('aria-hidden', 'true');
    outgoing.setAttribute('data-outgoing', '');
    buttons[current].setAttribute('aria-pressed', 'false');

    target.removeAttribute('data-outgoing');
    target.setAttribute('data-active', '');
    target.setAttribute('aria-hidden', 'false');
    buttons[index].setAttribute('aria-pressed', 'true');
    current = index;
    note.textContent = target.querySelector('figcaption').textContent;
    link.hash = 'photo-' + picture.dataset.shot;
    clearOutgoing = window.setTimeout(() => outgoing?.removeAttribute('data-outgoing'), 640);
  }

  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => show(index));
    button.addEventListener('keydown', event => {
      const keys = {
        ArrowLeft: (index - 1 + buttons.length) % buttons.length,
        ArrowRight: (index + 1) % buttons.length,
        Home: 0,
        End: buttons.length - 1
      };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const next = keys[event.key];
      buttons[next].focus();
      show(next);
    });
  }
}
