import { icon } from './icons.js';
/* Controls sit outside WebGL so that keyboard, touch and screen reader
   users can seek or bypass the same reversible camera movement. */
export function createPlayer(stage,shot,view,signal,info,transport){
  const lightShow=info.film==='etobicoke';
  const chapters=lightShow
    ? [['Etobicoke, Ontario','Follow the','light'],['Built by Terranode','Slat by','slat'],['Raju Omlet','Lights','up']]
    : [['Windsor, Ontario','The','counter'],['Built by Terranode','The','framework'],['Jimmy John’s','The','finish']];
  const panel=document.createElement('div');
  panel.className='entrance project-film '+info.film+'-film';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label',info.name+' '+info.city+', built by Terranode');
  panel.innerHTML=`
    <div class="film-orbit" aria-hidden="true"></div>
    <div class="film-pins"></div>
    <div class="film-top">
      <div class="film-credit"><strong>TERRANODE</strong><span>${icon('close')}</span><b>${info.name}</b></div>
      <button type="button" class="film-skip">Skip to model <span aria-hidden="true">${icon('enter')}</span></button>
    </div>
    <div class="film-bottom">
      <div class="film-titles" aria-hidden="true">
        ${chapters.map(([label,title,end],i)=>`<div><small>0${i+1} &nbsp; / &nbsp; ${label}</small>${title} <em>${end}.</em></div>`).join('')}
      </div>
      <div class="film-note" aria-live="polite" aria-hidden="true">
        <small>Built by Terranode</small><strong>Red <em>panels.</em></strong><p></p>
      </div>
      <div class="film-controls">
        <button type="button" class="film-play" aria-label="Play construction sequence">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.5v15L17 10Z"/><path d="M4 3h4v14H4zm8 0h4v14h-4z"/></svg>
        </button>
        <div class="film-track">
          <input type="range" min="0" max="1000" step="1" value="0" aria-label="Construction sequence">
        </div>
        <span class="film-hint"><svg viewBox="0 0 28 16" aria-hidden="true"><path d="M1 8h26M7 2 1 8l6 6m14-12 6 6-6 6"/></svg><span>Drag to orbit</span></span>
      </div>
    </div>`;
  const replay=document.createElement('button');
  replay.className='film-replay';
  replay.type='button';
  replay.innerHTML=`<span aria-hidden="true">${icon('turn')}</span> Replay in 3D`;
  const copy=stage.querySelector('.study-copy');
  copy.append(replay);
  stage.insertBefore(panel,stage.querySelector('.study'));
  stage.classList.add('cinema',info.film);
  const range=panel.querySelector('input');
  const toggle=panel.querySelector('.film-play');
  const orbit=panel.querySelector('.film-orbit');
  const titles=[...panel.querySelectorAll('.film-titles > div')];
  let format,delta=0,drag=null,playing;
  const pins=panel.querySelector('.film-pins');
  pins.hidden=true;
  const note=panel.querySelector('.film-note');
  const hint=panel.querySelector('.film-hint span');
  const details=lightShow?[
    ['Track','lights','Small adjustable lights hang from the black rail. They aim down past the menu boards to the stone ledge.'],
    ['Stone','counter','A pale stone top turns down at both ends, framing the wood and the lights in one continuous edge.'],
    ['Recessed','lights','A strip of light sits in every fifth gap. The channels repeat in long, medium and short lengths across the wood face.']
  ]:[
    ['Red','panels','Four menu screens face the register. Around the corner, the red panels run the full length of the sandwich line.'],
    ['Steel','frame','The steel tracks turn above the register. Studs connect the upper and lower tracks behind the red panels.'],
    ['Glass','screen','Slim posts carry the glass along a raised ledge. The counter steps down again at pickup.']
  ];
  const markers=details.map(([name,part,body],i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label','Inspect '+name.toLowerCase()+' '+part);
    button.setAttribute('aria-pressed','false');
    button.dataset.caption=name+' '+part;
    button.innerHTML='<span aria-hidden="true"></span>';
    button.addEventListener('click',()=>{
      transport.stop();
      if(examining){releaseDetail();return;}
      inspect=i;
      examining=true;
      inspectedAt=position;
      note.querySelector('strong').firstChild.nodeValue=name+' ';
      note.querySelector('em').textContent=part+'.';
      note.querySelector('p').textContent=body;
      note.removeAttribute('aria-hidden');
      button.setAttribute('aria-pressed','true');
      button.setAttribute('aria-label','Return to assembly');
      markers.forEach((marker,j)=>{marker.inert=i!==j;});
      panel.classList.add('examining');
      transport.update();
    });
    pins.append(button);
    return button;
  });
  let strength=0,position=0,inspectedAt=0,inspect=0,examining=false,last=0;
  function releaseDetail(){
    examining=false;
    note.setAttribute('aria-hidden','true');
    panel.classList.remove('examining');
    markers.forEach(marker=>{
      marker.inert=false;
      marker.setAttribute('aria-pressed','false');
      marker.setAttribute('aria-label','Inspect '+marker.dataset.caption.toLowerCase());
    });
    transport.update();
  }
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape' && examining)releaseDetail();
  });
  const setPlay=on=>{
    if(on && examining)releaseDetail();
    if(playing===on)return;
    playing=on;
    toggle.setAttribute('aria-label',(on?'Pause':'Play')+' construction sequence');
    toggle.classList.toggle('playing',on);
  };
  toggle.addEventListener('click',()=>playing?transport.stop():transport.run());
  replay.addEventListener('click',()=>{
    delta=0;
    transport.seek(0);
    transport.run();
  });
  panel.querySelector('.film-skip').addEventListener('click',transport.skip);
  range.addEventListener('input',()=>{
    transport.seek(.11+.684*range.valueAsNumber/1000);
  });
  let beam=-1,ripple=-1,lastTouch=-Infinity;
  function touchLight(e){
    if(!lightShow || position<.095 || position>.43)return;
    beam=Math.max(0,Math.min(1,e.clientX/format.width));
    const now=performance.now();
    if(e.type==='pointerdown'||now-lastTouch>380){
      ripple=beam;
      lastTouch=now;
    }
    transport.update();
  }
  orbit.addEventListener('pointerdown',e=>{
    if(e.button || !e.isPrimary)return;
    if(lightShow && position<.43)touchLight(e);
    else drag={x:e.clientX,start:delta};
    orbit.setPointerCapture(e.pointerId);
  });
  orbit.addEventListener('pointermove',e=>{
    if(!drag||!orbit.hasPointerCapture(e.pointerId))return touchLight(e);
    delta=drag.start+(drag.x-e.clientX)*5.6/format.width;
    transport.update();
  });
  orbit.addEventListener('lostpointercapture',()=>{drag=null;});
  orbit.addEventListener('pointerleave',()=>{
    if(beam>=0){beam=-1;transport.update();}
  });
  signal.addEventListener('abort',()=>{
    panel.remove();
    replay.remove();
    stage.classList.remove('cinema',info.film);
  },{once:true});

  return {
    setPlay,
    place(anchors){
      pins.hidden=!anchors;
      if(!anchors)return;
      anchors.forEach(([x,y],i)=>{
        markers[i].style.left=100*x+'%';
        markers[i].style.top=100*y+'%';
      });
    },
    size(width,height){
      if(!stage.contains(view))return;
      const style=getComputedStyle(shot);
      const [anchorX,anchorY]=style.objectPosition.split(' ').map(n=>parseFloat(n)/100);
      format={width,height,viewWidth:view.clientWidth,viewHeight:view.clientHeight,
        photoHeight:shot.offsetHeight/height,anchorX,anchorY};
      stage.style.setProperty('--film-w',width+'px');
      stage.style.setProperty('--film-h',height+'px');
    },
    draw(t,ease){
      position=t;
      if(t<=.08||t>=.834)delta=0;
      if(examining && Math.abs(t-inspectedAt)>.002)releaseDetail();
      const now=performance.now();
      const step=Math.min(.08,Math.max(0,(now-last)/490));
      last=now;
      strength=examining?Math.min(1,strength+step):Math.max(0,strength-step);
      if(t<.412||t>.702)strength=0;
      if(strength!==Number(examining))transport.update();
      const focus=ease(0,1,strength);
      panel.style.setProperty('--focus',focus);
      const visible=lightShow?ease(.466,.498,t)*(1-ease(.614,.65,t)):ease(.424,.467,t)*(1-ease(.592,.628,t));
      pins.inert=visible<.3;
      pins.style.opacity=visible;
      const fade=ease(.066,.108,t)*(1-ease(.794,.852,t));
      panel.inert=t<.076||t>.83;
      panel.style.opacity=fade;
      panel.classList.toggle('can-orbit',t>(lightShow ? .43 : .36)&&t<.71);
      let pulse=1;
      if(lightShow){
        const interactive=t>.095&&t<.43;
        panel.classList.toggle('can-light',interactive);
        const action=interactive?'Sweep the lights':'Drag to orbit';
        if(hint.textContent!==action)hint.textContent=action;
        if(!interactive){
          beam=ripple=-1;
          lastTouch=-Infinity;
        }
        // A tap sends a travelling glint through the other drops, even
        // with the camera paused. Stop drawing once the glint has passed.
        pulse=Math.min(1,(now-lastTouch)/890);
        if(pulse<1)transport.update();
      }
      const clocks=[[.122,.325],[.325,.623],[.623,.8]];
      titles.forEach((title,i)=>{
        const [start,end]=clocks[i];
        const intro=ease(start,start+.048,t);
        const out=ease(end-.043,end,t);
        title.style.opacity=(intro-out)*(1-focus);
        title.style.transform='translateY('+(1-intro-out)*15+'px)';
      });
      const pct=Math.min(1,Math.max(0,(t-.11)/.684));
      range.value=Math.round(pct*1000);
      range.style.setProperty('--at',pct*100+'%');
      const caption=chapters[t<.325?0:t<.623?1:2].slice(1).join(' ');
      range.setAttribute('aria-valuetext',caption+', '+Math.round(pct*100)+'%');
      return {...format,orbit:delta,strength:focus,inspect,beam,pulse,ripple};
    }
  };
}
