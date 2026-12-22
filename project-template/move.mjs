import {categories} from './model.mjs';
import {$,e} from './ui.mjs';

// Empty categories and categories outside the filters are available at the
// bottom during a drag. Keep the visible rows still as the gesture starts.
function otherCategories(sheet) {
  const shown=new Set([...sheet.querySelectorAll('[data-category]')].map(el=>+el.dataset.category));
  const other=document.createElement('div');
  other.className='other-categories';
  other.innerHTML=categories.map((name,i)=>shown.has(i)?'':`<div data-cat="${i}">${e(name)}</div>`).join('');
  if(other.childElementCount){
    other.insertAdjacentHTML('afterbegin','<strong>Other categories</strong>');
    sheet.append(other);
  }
  return other;
}

function destination(x,y,row) {
  const el=document.elementFromPoint(x,y)?.closest('[data-cat],[data-category]');
  if(!el||el===row)return;
  const cat=Number(el.dataset.cat??el.dataset.category);
  const anchor=el.dataset.item;
  if(!anchor)return {el,cat,edge:'group',label:'End of '+categories[cat]};
  const rect=el.getBoundingClientRect();
  const after=y>=rect.top+rect.height/2;
  return {el,cat,anchor,after,edge:after?'after':'before',
    label:(after?'After ':'Before ')+$('.description span',el).textContent};
}

function edgeSpeed(grid,x,y) {
  const rect=grid.getBoundingClientRect();
  if(x<rect.left||x>rect.right)return 0;
  const top=Math.max($('#top').getBoundingClientRect().bottom,rect.top+$('.work-header',grid).offsetHeight);
  const bottom=Math.min(innerHeight,rect.bottom,$('.quote-bar').getBoundingClientRect().top);
  // On phones the fixed header and quote bar are themselves scroll zones.
  const edge=Math.min(grid.scrollHeight>grid.clientHeight?24:5,(bottom-top)/4);
  const delta=y<top+edge?y-top-edge:y>bottom-edge?y-bottom+edge:0;
  return Math.sign(delta)*Math.min(14,Math.ceil(Math.abs(delta)/2));
}

// Use pointer capture so inputs remain editable and touch scrolling works
// everywhere except on the grip. A click without dragging still opens a form.
export function enableLineDrag(move) {
  let dragging=false;
  document.addEventListener('click',ev=>{
    if(dragging&&ev.detail){ev.preventDefault();ev.stopPropagation()}
  },true);
  document.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0)return;
    dragging=false;
    const row=ev.target.closest('.work-row[data-item]');
    if(!row||ev.target.closest('input,select,label')||
       (ev.pointerType!=='mouse'&&!ev.target.closest('.grip')))return;
    const grid=row.closest('.grid-scroll');
    const source=ev.target.closest('button')||row;
    const events=new AbortController();
    const {signal}=events;
    const {pointerId,clientX:startX,clientY:startY}=ev;
    let x=startX,y=startY,ghost,other,target,frame,scrollSince=0;

    function start() {
      dragging=true;
      document.body.classList.add('moving');
      row.classList.add('moving-from');
      other=otherCategories(row.parentElement);
      ghost=document.createElement('div');
      ghost.className='move-preview';
      ghost.setAttribute('aria-hidden','true');
      ghost.innerHTML=`<b>${e($('.description span',row).textContent)}</b><span></span>`;
      document.body.append(ghost);
      tick(performance.now());
    }
    function tick(now) {
      if(!row.isConnected)return finish();
      // Give the user a moment to drop near an edge before scrolling starts.
      const speed=edgeSpeed(grid,x,y);
      if(!speed)scrollSince=0;
      else if(!scrollSince)scrollSince=now;
      else if(now-scrollSince>220){
        const pane=grid.scrollHeight>grid.clientHeight?grid:window;
        pane.scrollBy(0,speed);
      }
      const next=destination(x,y,row);
      if(next?.el!==target?.el||next?.edge!==target?.edge){
        if(target)delete target.el.dataset.drop;
        if(next)next.el.dataset.drop=next.edge;
        target=next;
      }
      const hint=target?.label||'Drop on a category or between items';
      if(ghost.lastChild.textContent!==hint)ghost.lastChild.textContent=hint;
      const left=Math.max(8,Math.min(x+18,innerWidth-ghost.offsetWidth-8));
      const top=y>ghost.offsetHeight+22?y-ghost.offsetHeight-16:y+16;
      ghost.style.transform=`translate(${left}px,${top}px)`;
      frame=requestAnimationFrame(tick);
    }
    function finish(up) {
      if(up&&up.pointerId!==pointerId)return;
      const drop=up&&ghost&&row.isConnected&&destination(up.clientX,up.clientY,row);
      events.abort();
      cancelAnimationFrame(frame);
      if(target)delete target.el.dataset.drop;
      other?.remove();
      ghost?.remove();
      document.body.classList.remove('moving');
      row.classList.remove('moving-from');
      if(drop)move(row.dataset.item,drop);
    }

    source.setPointerCapture(pointerId);
    source.addEventListener('pointermove',event=>{
      if(event.pointerId!==pointerId)return;
      x=event.clientX;
      y=event.clientY;
      if(!ghost&&Math.hypot(x-startX,y-startY)>5)start();
    },{signal});
    source.addEventListener('pointerup',finish,{signal});
    source.addEventListener('pointercancel',()=>finish(),{signal});
    source.addEventListener('lostpointercapture',()=>finish(),{signal});
    window.addEventListener('blur',()=>finish(),{signal});
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape')finish();
    },{signal});
  });
}
