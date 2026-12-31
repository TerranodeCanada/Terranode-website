// Readable chapter captions and physical inspection targets. Order matches
// the three anchors returned by each of the residential scenes.
export const homes={
  royal:{
    photos:[
      ['stories/rr-axis-1880','Light behind the range hood'],
      ['stories/rr-vein-2350','The mineral vein across the island'],
      ['stories/rr-seats-1880','Light through the projecting stone edge'],
      ['rooms/rr-complete-2600','The completed island and coffee station']
    ],
    chapters:[['Scarborough, Ontario','An evening','glow'],['Inside the island','Light through','stone'],['Royal Rouge','Four seats at','dusk']],
    details:[
      ['Range','wall','A second piece of stone rises behind the range. Its backlight picks up the warm glow of the glass doors on either side.'],
      ['Stone','slab','Four stools share the long edge. On the other side, the cooktop sits flush with the stone, facing the windows.'],
      ['Light','layer','Light spreads beneath the stone. It passes through the pale areas while the dense mineral veins stay dark.']
    ]
  },
  alai:{
    photos:[
      ['stories/room-8ac29e748767-864','The new ridge above the glass atrium'],
      ['stories/alai-under-1320','The rafters in flight'],
      ['stories/room-dd49534710fb-864','The frame resting on its supports'],
      ['stories/alai-canopy-1320','The finished gable above the garden entrance']
    ],
    chapters:[['Markham, Ontario','Above the','garden'],['Over the atrium','A roof takes','flight'],['Alai Circle','Under one','gable']],
    details:[
      ['Roof','ridge','The two slopes meet at the ridge. The crew built the timber roof on the ground so the crane could lift it as one piece.'],
      ['Timber','frame','Look under the projecting edge. The repeated rafters give the new roof its pitch and frame the open space below.'],
      ['Porch','posts','From the landing, two dark posts and two temporary timber supports meet the new roof. The tall windows remain open to daylight.']
    ]
  },
  bluegrass:{
    photos:[
      ['stories/bluegrass/rise-1440','Timber riser forms viewed from the landing'],
      ['stories/bluegrass/cut-1440','Two openings through the foundation'],
      ['stories/bluegrass/door-1440','The new door looking out to the stair'],
      ['stories/bluegrass/garden-1920','The addition from across the garden']
    ],
    chapters:[['Mississauga, Ontario','A ribbon of','sky'],['Below the garden','Down to','daylight'],['Bluegrass','Two ways','outside']],
    details:[
      ['Concrete','steps','The stair follows the brick side wall. Eight timber riser forms shaped the exposed run down to the landing.'],
      ['Side','window','The crew cut a high opening beside the door. The stairwell brings daylight through it below garden level.'],
      ['Glazed','door','The glass carries daylight past the bottom step. Through this door the lower floor has a separate way outside.']
    ]
  }
};

// The photo and crane stay at source resolution, independently of the
// renderer's moving frame budget. Keep the 540 × 960 survey coordinates
// for the drawing, and composite all three media layers at full HD.
export function crane(panel,signal,shot){
  const opening=document.createElement('div');
  opening.className='crane-opening';
  opening.setAttribute('aria-hidden','true');
  const still=new Image();
  still.alt='';
  const refresh=()=>{still.src=shot.currentSrc||shot.src};
  refresh();
  shot.addEventListener('load',refresh,{signal});
  opening.append(still);
  const box=document.createElement('div');
  box.className='home-crane';
  box.hidden=true;
  box.setAttribute('aria-hidden','true');
  box.innerHTML=`<div>
    <img alt="" width="1080" height="1920">
    <video muted playsinline disablepictureinpicture tabindex="-1" preload="none"></video>
    <img alt="" width="1080" height="1920">
    <svg viewBox="0 0 540 960" fill="none" stroke="currentColor" stroke-width=".78" stroke-linecap="round" stroke-linejoin="round">
      <path pathLength="1" d="M162 288 252 194 331 254 M252 194 252 167 M140 294 353 251"/>
      <path pathLength="1" d="M159 290 242 224 332 255 346 300 201 325 159 290 332 255"/>
      <path pathLength="1" d="M162 294 333 260 M172 302 337 270 M185 312 341 284 M197 321 345 296"/>
    </svg></div>`;
  panel.prepend(opening,box);
  const [first,video,last,lines]=box.firstChild.children;
  video.muted=true;
  let loaded=false,ready=false,failed=false,wanted=0,asked=-1;
  // Both cuts run 6.5 seconds. The wider source has the same cut at 4.5 s
  // and a keyframe there, so forward and reverse scrubbing use one clock.
  let fps=/^(slow-2g|2g|3g)$/.test(navigator.connection?.effectiveType)?24:30;
  function seek(){
    if(failed||video.readyState<1||video.seeking||wanted===asked)return;
    asked=wanted;
    video.currentTime=(asked+.1)/fps;
  }
  function sync(){
    if(signal.aborted||video.readyState<2)return;
    ready=true;
    video.style.opacity=1;
    seek();
  }
  function start(){
    // Fast-start MP4 plays from the first byte range while the rest arrives.
    video.preload='auto';
    video.src='assets/stories/'+(fps===30?'alai-flight-hd':'alai-flight')+'.mp4';
  }
  video.addEventListener('loadeddata',sync,{signal});
  video.addEventListener('seeked',sync,{signal});
  video.addEventListener('error',()=>{
    ready=false;
    video.style.opacity=0;
    if(fps===24){failed=true;return}
    wanted=Math.round(wanted*155/194);
    asked=-1;fps=24;
    start();
  },{signal});
  signal.addEventListener('abort',()=>{
    if(video.hasAttribute('src')){video.removeAttribute('src');video.load()}
  },{once:true});
  function warm(){
    if(loaded||signal.aborted)return;
    loaded=true;
    first.src='assets/stories/alai-depart.webp';
    last.src='assets/stories/alai-arrive.webp';
    start();
  }
  function draw(t,format,ease){
    if(t>.002&&t<.353)warm();
    opening.hidden=t>.12;
    box.hidden=t<.078||t>.36;
    if(t>.44)return;
    const {width:w,height:h}=format;
    if(!opening.hidden){
      // Match the responsive cover without resampling through the 3D
      // canvas. Keep the edge feathered until it fills the viewport.
      const move=ease(.031,.095,t);
      const pw=1-(1-(format.photoWidth||1))*(1-move);
      const ph=1-(1-(format.photoHeight||1))*(1-move);
      const tw=Math.max(pw*w,ph*h*.75)*(1+.027*move);
      const x=(pw*w-tw)*format.anchorX,y=(ph*h-tw/.75)*format.anchorY;
      const plane=Math.max(w,h*.75);
      still.style.width=plane+'px';
      still.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+tw/plane+')';
      const stop=Math.min(pw,ph)*100;
      opening.style.maskImage=stop>=99.99?'none':
        'linear-gradient(to '+(pw<ph?'right':'bottom')+',black '+(stop*.65)+'%,rgba(0,0,0,'+ease(.976,1,move)+') '+stop+'%)';
    }
    // Limit desktop magnification before the handoff. Pass the lens of
    // the held frame to the renderer, including after a jump past the film.
    const base=Math.max(w/540,h/960);
    const limit=base*(1.66-.57*ease(690,1410,w));
    const end=Math.max(base,Math.min(w/315,h/255,limit));
    const left=Math.min(0,Math.max(w-end*540,w*.5-end*254));
    const top=Math.min(0,Math.max(h-end*960,h*.434-end*282));
    format.gable=[end/h,(left+246*end)/w,(top+272*end)/h];
    if(box.hidden)return;
    const u=Math.max(0,Math.min(1,(t-.068)/.208));
    wanted=Math.round((6.5*fps-1)*u);
    seek();
    const zoom=ease(.202,.281,t),size=base+(end-base)*zoom;
    const cy=wanted>=4.5*fps?282:376-133*ease(.235,.47,u)+32*ease(.535,.69,u);
    const x=Math.min(0,Math.max(w-size*540,w*.5-size*(270-16*zoom)));
    const y=Math.min(0,Math.max(h-size*960,h*(.45-.016*zoom)-size*cy));
    box.firstChild.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+size/2+')';
    box.style.opacity=ease(.078,.108,t)*(1-ease(.284,.35,t));
    // readyState drops on every seek. Never flash the street view into
    // the garden while a previously decoded frame is still on screen.
    last.style.opacity=ready?ease(.263,.276,t):ease(.178,.226,t);
    lines.style.strokeDashoffset=1-ease(.233,.292,t);
    lines.style.opacity=ease(.216,.246,t)*(1-ease(.296,.356,t));
  }
  draw.warm=warm;
  return draw;
}

// Each pause has one matching photograph, fetched on request. Keep the
// viewing angle, focus target and playhead intact while looking at it.
export function photographs(panel,home,transport,signal){
  const still=document.createElement('figure');
  still.className='home-plate';
  still.hidden=true;
  still.innerHTML=`<button type="button" class="plate-back"><span aria-hidden="true">←</span> Back to 3D</button>
    <img alt=""><figcaption></figcaption>`;
  const note=panel.querySelector('.film-note');
  const hint=panel.querySelector('.film-hint');
  const parts=[...panel.children];
  panel.append(still);
  const photo=still.querySelector('img'),caption=still.querySelector('figcaption');
  const back=still.querySelector('button');
  let active=null,remember=0,previous=[];
  function close(restore){
    if(!active)return;
    panel.classList.remove('on-site');
    still.hidden=true;
    parts.forEach((p,i)=>{p.inert=previous[i]});
    if(restore)active.focus({preventScroll:true});
    active=null;
  }
  function show(index,button,t){
    transport.stop();
    remember=t;
    const [file,text]=home.photos[index];
    active=button;
    caption.textContent=photo.alt=text;
    photo.src='assets/'+file+'.webp';
    panel.classList.add('on-site');
    still.hidden=false;
    previous=parts.map(p=>p.inert);
    parts.forEach(p=>{p.inert=true});
    back.focus({preventScroll:true});
  }
  function action(label,parent){
    const el=document.createElement('button');
    el.type='button';el.hidden=true;
    el.className='plate-action';
    el.innerHTML=label+' <span aria-hidden="true">↗</span>';
    parent.append(el);
    return el;
  }
  const detail=action('View site photo',note);
  const finished=action('See the result',hint.parentElement);
  let at=0,item=0;
  detail.onclick=()=>show(item,detail,at);
  finished.onclick=()=>show(3,finished,at);
  back.onclick=()=>close(true);
  photo.onerror=()=>close(true);
  panel.addEventListener('keydown',e=>{
    if(active&&e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      close(true);
    }
  },{capture:true,signal});
  return (t,inspected,examining)=>{
    at=t;item=inspected;
    if(active&&Math.abs(t-remember)>.001)close(false);
    detail.hidden=!examining;
    finished.hidden=examining||t<.66||t>.821;
    hint.hidden=!finished.hidden;
    return !!active;
  };
}
