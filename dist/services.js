// All navigation, project evidence and enquiry links work without JavaScript.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const items = (root, selector) => [...root.querySelectorAll(selector)];

  // Keep the last complete image on screen while the next one decodes.
  function display(frames, changed) {
    let active = frames.find(f => !f.hidden), wanted = active;
    return async frame => {
      if (!frame) return;
      wanted = frame;
      if (active === frame) return;
      const photo = frame.querySelector('img');
      photo.loading = 'eager';
      try { await photo.decode(); } catch { if (!photo.naturalWidth) return; }
      if (wanted !== frame || active === frame) return;
      const outgoing = active;
      active = frame;
      frame.hidden = false;
      frame.style.zIndex = '1';
      if (outgoing) {
        outgoing.style.zIndex = '0';
        outgoing.inert = true;
      }
      frame.inert = false;
      changed(frame);
      const hide = () => { if (outgoing && outgoing !== active) outgoing.hidden = true; };
      if (reduced.matches || !frame.animate || !outgoing) hide();
      else frame.animate([{opacity:0},{opacity:1}],{duration:310,easing:'ease-out'}).finished.then(hide,hide);
    };
  }

  const intro=document.querySelector('.sv-intro');
  const toggle=intro?.querySelector('.sv-draw');
  const searchRoot=document.querySelector('.sv-book');
  const lowData=!!navigator.connection?.saveData;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
  if(toggle){
    const drawing=intro.querySelector('.sv-lines');
    drawing.decode().then(()=>{toggle.hidden=false}).catch(()=>drawing.hidden=true);
    toggle.addEventListener('click',()=>{
      // Only deliberate button presses need a timed dissolve. Scroll ink
      // always follows the viewport directly, including on reverse.
      const opacity=getComputedStyle(drawing).opacity;
      const on=intro.classList.toggle('drawn');
      if(!reduced.matches)drawing.animate?.([{opacity},{}],{duration:320,easing:'ease-out'});
      toggle.setAttribute('aria-pressed',String(on));
      toggle.querySelector('span').textContent=on?'View photograph':'View drawing';
    });
  }
  // One renderer follows the current study. Only the two photographs are
  // essential. A slow connection or context loss leaves the sequence usable.
  let studio,loading,disabled=false,frame=0,playing;
  const rows=items(document,'.service-line[data-model]').filter(el=>el.querySelector('.sv-plate')).map(el=>{
    const q=s=>el.querySelector(s);
    return {el,media:q('.sv-media'),pair:q('.sv-pair'),model:q('.sv-model'),buttons:items(el,'[data-stage]'),
      play:q('.sv-run'),parts:items(el,'[data-part]'),site:q('.sv-site img'),end:q('.sv-done img'),
      steps:q('.sv-steps'),manual:null,last:-1,position:null,anim:null,active:-1};
  });
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  function fallback(){
    disabled=true;
    studio=null;
    for(const r of rows){ r.buttons[1].hidden=true;r.last=-1; }
    schedule();
  }
  const mast=document.querySelector('.mast');
  function prepare(row){
    if(disabled||loading||!rows.length)return;
    loading=import('./service-objects.js?v=2').then(module=>{
      studio=module.makeStudio(fallback,row.el.dataset.model);
      for(const r of rows)r.last=-1;
      schedule();
    }).catch(fallback);
  }
  function stop(){
    if(!playing)return;
    playing.play.classList.remove('playing');
    playing.play.setAttribute('aria-label','Play construction sequence');
    playing.anim=null;
    playing=null;
  }
  function move(r,to,run=false){
    stop();
    const from=run&&r.last>.96?0:Math.max(0,r.last);
    r.manual=to;
    r.position=scrollY;
    if(!reduced.matches){
      r.anim={from,to,start:performance.now(),duration:run?(to-from)*8800:Math.abs(to-from)*1250+350,run};
      if(run){
        playing=r;r.play.classList.add('playing');
        r.play.setAttribute('aria-label','Pause construction sequence');
      }
    }
    if(to===.5||(!lowData&&!reduced.matches))prepare(r);
    schedule();
  }
  function reset(){
    stop();
    const space=innerHeight-mast.offsetHeight+3;
    for(const r of rows){
      r.manual=null;r.last=-1;r.anim=null;
      // Never pin a composition that cannot fit on this screen.
      r.pinned=!reduced.matches && !lowData && !r.el.hidden && !r.el.closest('.filtered')
        && innerHeight>=580 && r.pair.offsetHeight<=space;
    }
    for(const r of rows)r.el.classList.toggle('sv-pinned',r.pinned);
    schedule();
  }
  for(const r of rows){
    r.el.classList.add('sv-live');
    r.steps.hidden=false;
    r.buttons.forEach((b,i)=>b.addEventListener('click',()=>move(r,[0,.5,1][i])));
    if(lowData)r.play.hidden=true;
    r.play.addEventListener('click',()=>{
      if(playing===r){r.manual=r.last;stop();schedule();return}
      move(r,1,true);
    });
  }
  function draw(r,x,w,h){
    if(r.last===x)return;
    r.last=x;
    const local=clamp((x-.19)/.62);
    const full=studio && !disabled;
    const start=1-(full?ease(.11,.28,x):ease(.34,.67,x));
    const end=full?ease(.71,.89,x):1;
    const model=full?Math.min(1-start,1-end):0;
    const set=(k,v)=>r.media.style.setProperty('--'+k,v.toFixed(4));
    set('site',full?start:1);
    set('done',full?end:1-start);set('model',model);
    set('push',reduced.matches?1:1+.058*(1-Math.abs(x*2-1)));
    if(model>0){
      studio.draw(r.model,r.el.dataset.model,local,w,h);
      r.parts.forEach((e,i)=>e.classList.toggle('active',i===Math.min(2,Math.floor(local*3))));
    }
    const index=model>.48?1:start>.5?0:2;
    if(index!==r.active){
      r.active=index;
      r.buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
    }
  }
  function paint(now){
    frame=0;
    // Capture the viewport and visible plates together before changing a
    // single transform, canvas size or caption. No interleaved layouts.
    const y=scrollY, viewport=innerHeight, head=mast.offsetHeight;
    const lead=intro?.getBoundingClientRect();
    const visible=[];
    for(const r of rows){
      if(r.el.hidden||r.el.closest('.filtered'))continue;
      const box=r.el.getBoundingClientRect();
      if(!loading&&!lowData&&!reduced.matches&&r.pinned&&box.bottom>0&&box.top<viewport*1.6)prepare(r);
      if(box.top>viewport+180||box.bottom<0)continue;
      const x=r.pinned?clamp((head-box.top)/Math.max(1,box.height-r.pair.offsetHeight)):1;
      visible.push({r,x,w:r.model.clientWidth,h:r.model.clientHeight});
    }
    if(lead?.bottom>0){
      const p=reduced.matches?0:clamp(y/lead.height);
      intro.style.setProperty('--sv-zoom',String(1+.055*p));
      intro.style.setProperty('--sv-ink',String(.85*ease(.06,.38,p)));
    }
    for(const r of rows){
      if(r.position!=null&&Math.abs(y-r.position)>36){
        if(playing===r)stop();
        r.manual=r.position=r.anim=null;
      }
    }
    for(const {r,x:progress,w,h} of visible){
      let x=r.manual ?? progress;
      if(r.anim){
        const {from,to,start,duration,run}=r.anim;
        const p=clamp((now-start)/duration);
        x=from+(to-from)*(run?p:ease(0,1,p));
        if(p===1){r.anim=null;if(playing===r)stop()}else schedule();
      }
      draw(r,x,w,h);
    }
  }
  addEventListener('scroll',schedule,{passive:true});
  let width=innerWidth;
  addEventListener('resize',()=>{
    // Collapsing browser chrome must not reset a visitor's selected stage.
    if(width!==innerWidth||!matchMedia('(pointer:coarse)').matches){width=innerWidth;reset()}
    else schedule();
  });
  reduced.addEventListener('change',reset);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&playing){playing.manual=playing.last;stop()}
  });
  reset();
  document.fonts.ready.then(reset);

  if(searchRoot){
    const finder = document.querySelector('.trade-finder');
    const field = finder.querySelector('input');
    const clear = finder.querySelector('button');
    const list = document.querySelector('#service-results');
    const status = document.querySelector('.matches');
    const empty = document.querySelector('.no-match');
    const simplify = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g,'')
      .replace(/[^a-z0-9]+/g,' ').trim();
    const aliases = new Map([
      ['electrician','electrical'], ['plumber','plumbing'], ['hvac','ventilation'],
      ['cabinetmaker','cabinet'], ['tiling','tile'], ['remodelling','renovation'],
      ['remodeling','renovation'], ['renovating','renovation'], ['fitout','fit out'],
      ['cost','estimate'],['reno','renovation'],['remodel','renovation'],['contracting','contractor'],['pricing','estimate'],['quoting','estimate'],['refit','renovation'],['quote','estimate'],
      ['buildout','build out'],['builder','construction'], ['renovator','renovation'], ['carpenter','carpentry']
    ]);
    const stem=t=>t.length>4?t.replace(/s$/,''):t;
    const tokenise=value=>simplify(value).split(' ').map(stem);
    const results = items(list,'.service-line').map(row=>{
      const projects=JSON.parse(row.dataset.nearby);
      const names=projects.map(([name,city])=>tokenise(name+' '+city));
      const words=tokenise(row.dataset.terms+' construction contractor Ontario GTA Greater Toronto Area');
      return {row,nearby:row.querySelector('.sv-nearby'),projects,names,words};
    });
    function search() {
      const query = simplify(field.value);
      const terms = tokenise(query).filter(t=>!['','in','for','the','near','me','and','a','an','on','of','my','to','company','best','custom','local','who','can','with','do','how','much','does','it'].includes(t))
        .flatMap(word=>(aliases.get(word)||word).split(' '));
      const home=terms.some(t=>['residential','home','house','basement'].includes(t));
      const business=terms.some(t=>['restaurant','commercial','franchise','retail','cafe'].includes(t));
      let count=0;
      for (const {row,words,projects,nearby,names} of results) {
        // Match whole place names once a trade is recognisable. "Kitchen"
        // should never restrict a search to projects in Kitchener.
        const keys = terms.filter(word=>!words.some(w=>w.startsWith(word)) ||
          (word.length>2 && names.some(name=>name.includes(word))));
        const matches = projects.filter(([,,,category],i)=>{
          if(!keys.length || (home&&category!=='residential') || (business&&category==='residential'))return false;
          return keys.every(word=>names[i].includes(word)||
            (!words.includes(word)&&names[i].some(n=>n.startsWith(word))));
        });
        row.hidden = !!keys.length && matches.length===0;
        nearby.hidden = matches.length===0;
        nearby.replaceChildren(...matches.map(([name,city,path])=>{
          const a=document.createElement('a');
          a.href=path;a.textContent=[name,city].filter(Boolean).join(' · ');
          return a;
        }));
        if (!row.hidden) count++;
      }
      list.classList.toggle('filtered',!!query);
      reset();
      clear.hidden = !field.value;
      empty.hidden = count!==0;
      status.textContent = query ? (count ? count+' matching service'+(count===1?'':'s') : 'No matching services.') : '';
    }
    field.addEventListener('input',search);
    clear.addEventListener('click',()=>{field.value='';search();field.focus()});
    for(const a of intro.querySelectorAll('.sv-toc a,.sv-lead a'))a.addEventListener('click',()=>{if(field.value){field.value='';search()}});
    finder.hidden = false;
    search();
  }

  const study = document.querySelector('.sequence-study');
  if (study) {
    const frames = items(study,'figure');
    const steps = items(study,'.build-steps > div');
    const buttons = steps.map((step,i)=>{
      const title = step.querySelector('h3');
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-controls',frames[i].id);
      button.append(...title.childNodes);
      title.replaceWith(button);
      return button;
    });
    const mark = frame => buttons.forEach((button,i)=>{
      const selected = frames[i] === frame;
      button.setAttribute('aria-pressed',String(selected));
      steps[i].querySelector('p').hidden = !selected;
    });
    const show = display(frames,mark);
    mark(frames.find(f=>!f.hidden));
    buttons.forEach((button,i)=>button.addEventListener('click',()=>show(frames[i])));
  }
})();
