// Local transport for the lower project spreads. The existing inspector owns
// the renderer and the dialog. Scrolling this overlay cannot move the page.
import {createPlayer} from './counter-player.js?v=7';
import {ease} from './counter-camera.js';

export function screenTour(dialog,shot,info,motion,request,signal){
  const view=dialog.querySelector('.model-view');
  const screen=document.createElement('div');
  screen.className='moving ux-screen';
  screen.tabIndex=-1;
  screen.hidden=true;
  dialog.append(screen);
  const hidden=[...dialog.querySelectorAll('.inspector-head .label,.room-title,.model-bar,.model-view,[data-model-lens]')];
  let distance=0,value=0,play=null,last=0,seeked=false;
  const player=createPlayer(screen,shot,view,signal,info,{stop,run,seek,skip:finish,update:request,replayHost:dialog});
  const replay=player.replay;
  const eligible=()=>!motion.matches&&innerHeight>=510;
  const touch=matchMedia('(pointer:coarse)');
  let track;
  function measure(){
    replay.hidden=!eligible();
    if(screen.hidden)return;
    if(!eligible())return finish();
    const w=screen.clientWidth,h=screen.clientHeight;
    const toolbar=touch.matches&&track&&w===track.w&&h>w&&Math.abs(h-track.h)<=170;
    if(!toolbar){
      track={w,h};
      distance=Math.round(h*info.travel);
      screen.style.setProperty('--travel',distance+'px');
      screen.scrollTop=Math.round(value*distance);
    }
    player.size(w,h);
    request();
  }
  function stop(){play=null;player.setPlay(false)}
  function run(){
    if(screen.hidden)return;
    play={from:value,start:performance.now(),duration:Math.max(1,(1-value)*info.duration)};
    player.setPlay(true);
    request();
  }
  function seek(t){
    stop();
    value=t;
    if(screen.hidden){
      if(!eligible())return;
      screen.hidden=false;
      dialog.classList.add('watching');
      replay.inert=true;
      hidden.forEach(e=>e.inert=true);
      screen.focus({preventScroll:true});
      measure();
    }
    seeked=true;
    screen.scrollTop=Math.round(t*distance);
    request();
  }
  function finish(){
    stop();
    screen.hidden=true;
    track=null;
    dialog.classList.remove('watching');
    hidden.forEach(e=>e.inert=false);
    replay.inert=false;
    if(!signal.aborted){
      (replay.querySelector('tn-press')||replay).lastChild.nodeValue=' Replay in 3D';
      replay.focus({preventScroll:true});
      request();
    }
  }
  const onInput=e=>{
    if(screen.hidden||e.target.closest?.('.film-play'))return;
    stop();
    request();
  };
  screen.addEventListener('scroll',request,{passive:true});
  for(const type of ['wheel','pointerdown','touchstart'])screen.addEventListener(type,onInput,{passive:true});
  screen.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      if(!screen.querySelector('.examining,.on-site'))finish();
    }else if(!event.target.closest('button,input'))onInput(event);
  },{capture:true});
  document.addEventListener('visibilitychange',()=>{
    if(play&&document.hidden)stop();
  },{signal});
  addEventListener('resize',measure,{signal});
  motion.addEventListener('change',measure,{signal});
  signal.addEventListener('abort',()=>{finish();screen.remove()},{once:true});
  measure();
  return {
    place:player.place,
    draw(time){
      if(screen.hidden)return;
      const step=Math.min(60,Math.max(1,time-last));
      last=time;
      if(play){
        const t=Math.max(0,Math.min(1,(time-play.start)/play.duration));
        value=play.from+(1-play.from)*(t-Math.sin(2*Math.PI*t)*.072);
        screen.scrollTop=Math.round(value*distance);
        request();
      }else if(!seeked){
        const target=Math.max(0,Math.min(1,screen.scrollTop/distance));
        const delta=target-value;
        // Touch scrolling already includes momentum and can reverse mid-frame.
        if(touch.matches||Math.abs(delta*distance)<.24)value=target;
        else {value+=delta*(1-Math.exp(-step/56));request()}
      }
      seeked=false;
      if(value>=.9999){finish();return}
      const stage=player.draw(value,ease);
      return {value,stage};
    }
  };
}
