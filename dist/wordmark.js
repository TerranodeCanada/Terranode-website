// A single pass of light across the cut letters. Move the light, not the link
// or its hit targets. While idle the sign has no timer or animation loop.
(() => {
  const sign=document.querySelector('.mast .logo');
  const light=sign?.querySelector('#tn-light');
  if (!light) return;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const caps=sign.querySelector('.tn-sign');
  const width=caps.viewBox.baseVal.width;
  const start=-width*.2, end=width*1.2;
  let frame=0, pos=start, target=start, previous=0, sweep=0;
  function paint(){
    light.setAttribute('gradientTransform','translate('+pos.toFixed(1)+' 0)');
  }
  function stop(){
    if (frame) cancelAnimationFrame(frame);
    previous=frame=sweep=0;
    sign.classList.remove('is-lit');
    pos=target=start;
    paint();
  }
  function tick(now){
    frame=0;
    if(reduced.matches||document.hidden){stop();return}
    if(sweep){
      // The first visible frame owns the clock, even on a heavy project page.
      if(sweep<0)sweep=now;
      const t=Math.min(1,Math.max(0,(now-sweep)/1100));
      pos=start+(end-start)*(t*t*(3-2*t));
      if(t===1){stop();return}
    } else {
      const elapsed=previous?Math.min(48,now-previous):16;
      pos+=(target-pos)*(1-Math.exp(-elapsed/82));
      if(Math.abs(pos-target)<.45)pos=target;
    }
    previous=now;
    paint();
    if(!sweep && pos===target){
      if(target===end)stop();
      else previous=0;
      return;
    }
    frame=requestAnimationFrame(tick);
  }
  function run(){
    sign.classList.add('is-lit');
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function pass(){
    if(reduced.matches||document.hidden)return;
    sweep=-1;
    run();
  }
  function aim(event){
    if(reduced.matches || event.pointerType==='touch')return;
    const rect=caps.getBoundingClientRect();
    if(!rect.width)return;
    sweep=0;
    target=Math.min(width,Math.max(0,(event.clientX-rect.left)*width/rect.width));
    run();
  }
  function leave(){
    if(sweep||reduced.matches||!sign.classList.contains('is-lit'))return;
    target=end;
    run();
  }
  sign.addEventListener('pointerenter',aim);
  sign.addEventListener('pointermove',aim,{passive:true});
  sign.addEventListener('pointerleave',leave);
  sign.addEventListener('pointercancel',leave);
  sign.addEventListener('focusin',event=>{if(event.target.matches(':focus-visible')) pass()});
  sign.querySelector('.node-switch')?.addEventListener('click',pass);
  reduced.addEventListener('change',stop);
  // One welcome on each page entry. Let the outgoing page clear before the
  // glint begins. A background tab waits for its first visible frame.
  let pending=true;
  function arrive(){
    if(!pending || document.hidden)return;
    pending=false;
    if(!sign.classList.contains('is-lit'))pass();
  }
  function welcome(){
    const transition=document.activeViewTransition;
    if(transition)transition.finished.then(arrive,arrive);
    else arrive();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?stop():welcome());
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',event=>{
    if(event.persisted){pending=true;welcome()}
  });
  requestAnimationFrame(welcome);
})();
