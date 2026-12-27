import {paintThread} from './website-view.mjs';

export const thread='<div class="web-thread" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions"></div>'+
  '<small class="chat-live" role="status">Updates automatically</small>';

// One in-flight read per tab, only while viewing. An answer belonging to a
// previous selection can never repaint a newer conversation or a draft.
export function liveInbox({current,read,update,closed}){
  let timer,running=false,generation=0,delay=3000;
  const status=text=>{
    const el=document.querySelector('.chat-live');
    if(el&&el.textContent!==text)el.textContent=text;
  };
  async function tick(){
    clearTimeout(timer);
    const target=current(),version=generation;
    if(document.hidden||running)return;
    if(!target){timer=setTimeout(tick,3000);return}
    running=true;
    try{
      const data=await read(target);
      if(!document.hidden&&version===generation&&current()===target){
        update(data,target);
        status('Updates automatically');
        delay=3000;
      }
    }catch(err){
      if(version===generation&&current()===target){
        if([401,403,404].includes(err.status))closed(err);
        else{status('Reconnecting… Your draft is here.');delay=Math.min(30000,delay*2)}
      }
    }finally{
      running=false;
      if(!document.hidden)timer=setTimeout(tick,delay);
    }
  }
  function reset(){
    generation++;
    clearTimeout(timer);
    if(!document.hidden&&!running)timer=setTimeout(tick,0);
  }
  document.addEventListener('visibilitychange',reset);
  addEventListener('pagehide',()=>{generation++;clearTimeout(timer)});
  timer=setTimeout(tick,delay);
  return reset;
}
export function paint(messages,owner=false){
  const log=document.querySelector('.web-thread');
  if(log)paintThread(log,messages,owner);
}
