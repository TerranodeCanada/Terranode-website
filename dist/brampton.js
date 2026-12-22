// The camera bearing follows the actual pan from the window to the canopy.
const film=document.querySelector('.jv-walkout video');
const trigger=document.querySelector('[data-watch]');
const bearing=document.querySelector('[data-bearing]');
if(film&&trigger){
  const label=trigger.querySelector('span');
  trigger.onclick=()=>{
    if(film.paused)film.play().catch(()=>film.focus());
    else film.pause();
  };
  film.onplay=()=>{label.textContent='Pause film'};
  film.onpause=()=>{label.textContent=film.ended?'Replay film':'Play the site film'};
  if(bearing){
    const compass=bearing.closest('svg').cloneNode(true);
    for(const el of compass.querySelectorAll('[id]'))el.removeAttribute('id');
    compass.setAttribute('aria-hidden','true');
    compass.removeAttribute('aria-labelledby');
    const head=compass.querySelector('[data-bearing]');
    head.parentNode.setAttribute('opacity','1');
    trigger.after(compass);
    const update=()=>{
      const k=film.currentTime/(film.duration||11.14);
      head.setAttribute('transform','rotate('+(-53-k*101)+')');
    };
    film.addEventListener('timeupdate',update);
    update();
  }
  new IntersectionObserver(([r])=>{if(!r.isIntersecting)film.pause()}).observe(film);
}
