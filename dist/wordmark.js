// A single pass of light across the cut letters. Move the light, not the link
// or its hit targets. While idle the sign has no timer or animation loop.
(() => {
  const sign=document.querySelector('.mast .logo');
  const light=sign?.querySelector('#tn-light');
  if (!light) return;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const caps=sign.querySelector('.tn-sign');
  const width=caps.viewBox.baseVal.width;
  const letters=[...sign.querySelectorAll('#tn-name path')].map(path=>{
    const {x,width}=path.getBBox();
    const origin=path.transform.baseVal.getItem(0).matrix.e;
    return {path,origin,mid:origin+x+width/2};
  });
  const start=-200, end=width+200;
  let frame=0, pos=start, target=start, previous=0, sweep=0;
  function paint(){
    light.setAttribute('gradientTransform','translate('+pos.toFixed(1)+' 0)');
    letters.forEach(({path,origin,mid})=>{
      const distance=Math.min(1,Math.abs(pos-mid)/175);
      const rise=3.2*(Math.cos(Math.PI*distance)+1);
      path.setAttribute('transform','translate('+origin+' '+(-rise).toFixed(2)+')');
    });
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
    sweep=performance.now();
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
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  if (document.body.classList.contains('home')) pass();
})();
