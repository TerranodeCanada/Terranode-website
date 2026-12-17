/* Coordinate the room, its detail, and the camera. Ordinary page scrolling
   and the HTML gallery work even when the 3D module is unavailable. */
(() => {
  const sequence = document.querySelector('.sequence');
  if (!sequence) return;
  const hero = sequence.querySelector('.hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let serial = 0;
  let turns = [];
  hero.addEventListener('roomturn', async ({detail:{from,to,n}}) => {
    const turn = ++serial;
    turns.forEach(a => a.cancel());
    hero.querySelectorAll('.slide').forEach(s => s.style.removeProperty('opacity'));
    sequence.classList.remove('changing');
    const cue=hero.querySelector('.model-link');
    if(cue && cue.lastChild.nodeValue!=='View detail') cue.lastChild.nodeValue = to.dataset.shot === 'room-bfa29d3328ab' ? 'Explore in 3D' : 'Counter in 3D';
    if (motion.matches || !to.animate) return;
    from.style.opacity = 1;
    to.style.opacity = 0;
    try { await to.decode(); } catch { /* preserve the native image fallback */ }
    if (turn !== serial) return;
    from.style.removeProperty('opacity');
    to.style.removeProperty('opacity');
    const flat = {transform:'translate3d(0,0,0) rotateY(0deg)', opacity:1};
    const edge = d => ({transform:'translate3d('+d*85+'vw,0,-20vw) rotateY('+(-d*58)+'deg)',opacity:0});
    const timing = {duration:850,easing:'cubic-bezier(.22,.72,.18,1)'};
    sequence.classList.add('changing');
    turns = [from.animate([flat,edge(-n)],timing), to.animate([edge(n),flat],timing)];
    turns[1].onfinish = () => {
      if(turn === serial) sequence.classList.remove('changing');
    };
  });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    for (const card of document.querySelectorAll('.featured .card a')) {
      card.addEventListener('pointermove', e => {
        if (motion.matches) return;
        const r = card.parentNode.getBoundingClientRect();
        card.style.setProperty('--rx', (0.5-(e.clientY-r.top)/r.height)*4+'deg');
        card.style.setProperty('--ry', ((e.clientX-r.left)/r.width-0.5)*5+'deg');
      });
    }
  }

  const study = sequence.querySelector('.study');
  if (!study) return;
  const link = hero.querySelector('.model-link');
  let model, queued = false, progress = 0, previous = -1, previousHeight, previousWidth;
  const clamp = n => Math.min(1, Math.max(0,n));
  function ease(a,b,t) {
    const u = clamp((t-a)/(b-a));
    return u*u*(3-2*u);
  }
  // The hexagonal pendant in the photograph becomes a passage into the model.
  // Project the two faces of the ring into viewport coordinates. This avoids a
  // giant textured surface on high-density phones and ultrawide displays.
  const windowView = study.querySelector('.model-view');
  const gate = document.createElement('div');
  gate.className = 'passage';
  gate.setAttribute('aria-hidden','true');
  const svgNS='http://www.w3.org/2000/svg';
  const rim=document.createElementNS(svgNS,'svg');
  // Each lit face runs between the same pair of corners on the two rims.
  // That keeps the bevel attached to the pendant through a tilted projection.
  const facets=['#bc7652','#db986b','#cf8a5e','#a3593d','#784532','#955339'].map(colour=>{
    const face=document.createElementNS(svgNS,'polygon');
    face.setAttribute('fill',colour);
    rim.append(face);
    return face;
  });
  gate.append(rim);
  hero.append(gate);
  const narrow = matchMedia('(max-aspect-ratio: 1/1), (max-width:760px) and (max-aspect-ratio:6/5)');
  function passage(p,width,height) {
    const t = ease(.08,.66,p);
    gate.hidden = p <= .08 || p >= .74;
    if (gate.hidden) { windowView.style.removeProperty('clip-path'); return; }
    const x = width*(narrow.matches ? .5 : .319);
    const y = height*(narrow.matches ? .325 : .514);
    const size = Math.max(width,height);
    const r = size*t*1.19;
    const tilt = .94*(1-t);
    const angle = -.39*(1-t);
    function project(scale, depth) {
      const points=[];
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3+angle;
        const u=Math.cos(a)*r*scale, v=Math.sin(a)*r*scale;
        const z=depth+u*Math.sin(tilt);
        const k=1/(1+z/(1.65*size));
        points.push([x+(u*Math.cos(tilt)+depth*Math.sin(tilt))*k, y+v*k]);
      }
      return points;
    }
    function polygon(points,dx=0,dy=0) {
      return 'polygon('+points.map(([u,v])=>(u-dx).toFixed(2)+'px '+(v-dy).toFixed(2)+'px').join(',')+')';
    }
    const lip=project(.965,.015*r), edge=project(.87,.069*r);
    const a=lip.map(([u,v])=>u.toFixed(2)+','+v.toFixed(2));
    const b=edge.map(([u,v])=>u.toFixed(2)+','+v.toFixed(2));
    facets.forEach((face,i)=>{
      const next=(i+1)%6;
      face.setAttribute('points',[a[i],a[next],b[next],b[i]].join(' '));
    });
    if (p < .58) {
      const view=windowView.getBoundingClientRect();
      const origin=hero.getBoundingClientRect();
      windowView.style.clipPath=polygon(edge,view.left-origin.left,view.top-origin.top);
    } else windowView.style.removeProperty('clip-path');
    gate.style.clipPath=polygon(project(1,0));
    gate.style.setProperty('--lip',polygon(lip));
    gate.style.setProperty('--edge',polygon(edge));
  }
  function paint() {
    queued = false;
    const moving = !motion.matches && innerHeight >= 510;
    const height = hero.offsetHeight, width = hero.offsetWidth;
    const p = moving ? clamp(1-study.getBoundingClientRect().top/height) : 1;
    if (p === previous && previousWidth === width && previousHeight === height && sequence.classList.contains('moving') === moving) return;
    previous = p;
    previousHeight = height;
    previousWidth = width;
    sequence.classList.toggle('moving',moving);
    const set = (key,value) => sequence.style.setProperty('--'+key,value);
    set('scene', 1-ease(.59,.73,p));
    set('hero-copy',1-ease(.1,.34,p));
    set('paper-in',ease(.52,.7,p));
    set('model-in',ease(.09,.185,p));
    set('copy-in',narrow.matches ? ease(.405,.65,p) : ease(.49,.77,p));
    set('bar-in',narrow.matches ? ease(.35,.58,p) : ease(.405,.67,p));
    set('copy-lift', -height*(1-p)*.74+'px');
    const align=narrow.matches ? .048*(1-ease(.235,.51,p)) : 0;
    set('lift',-height*((1-p)*(narrow.matches ? .866 : .94)+align)+'px');
    passage(p,width,height);
    // Recede into the dark wall behind the sign as the model comes forward.
    set('photo-light',1-.67*ease(.105,.268,p));
    set('dolly',1+ease(0,.66,p)*.33);
    hero.inert = moving && p > .32;
    study.style.pointerEvents = moving && p < .46 ? 'none' : '';
    progress = ease(.18,1,p);
    model?.setProgress(progress);
  }
  function requestPaint() {
    if (!queued) { queued = true; requestAnimationFrame(paint); }
  }
  const openDetail = () => {
    study.focus({preventScroll:true});
    study.scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});
  };
  link.addEventListener('click',event => {
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openDetail();
  });
  // A keyboard user can also tab directly into the model.
  study.addEventListener('focusin',e => {
    if(e.target !== study && study.getBoundingClientRect().top > innerHeight*.52) {
      study.scrollIntoView({block:'start',behavior:'instant'});
    }
  });
  addEventListener('scroll',requestPaint,{passive:true});
  addEventListener('resize',requestPaint);
  addEventListener('pageshow',requestPaint);
  motion.addEventListener('change',requestPaint);
  new ResizeObserver(requestPaint).observe(hero);
  paint();

  function showStill() {
    study.querySelector('.model-bar').hidden = true;
    study.querySelector('.model-still').hidden = false;
    study.querySelector('canvas')?.remove();
    link.lastChild.nodeValue = 'View detail';
    link.setAttribute('aria-label','View the Mr. Puffs counter detail');
  }
  async function prepareModel() {
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
      if (!context) return showStill();
      const photo=hero.querySelector('[data-shot="room-bfa29d3328ab"]');
      if (!photo?.naturalWidth) return showStill();
      const {createCounter} = await import('./counter.js?v=2');
      model = createCounter(study,context,progress,motion,showStill,photo);
    } catch (error) { console.warn('The 3D view is unavailable.',error); showStill(); }
  }
  // Prioritize the photograph over the optional renderer.
  const first = hero.querySelector('.slide');
  function start() {
    if (navigator.connection?.saveData) {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { observer.disconnect(); prepareModel(); }
      });
      observer.observe(study);
    } else if ('requestIdleCallback' in window) requestIdleCallback(prepareModel,{timeout:1100});
    else setTimeout(prepareModel,150);
  }
  if (first.complete) start();
  else { first.addEventListener('load',start,{once:true}); first.addEventListener('error',start,{once:true}); }
})();
