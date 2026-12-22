// Projects page enhancements. The archive owns filtering, view and return state.
const $ = (selector,root=document) => root.querySelector(selector);
const all = (selector,root=document) => Array.from(root.querySelectorAll(selector));
const motion = matchMedia('(prefers-reduced-motion:no-preference)');
const phone = matchMedia('(max-width:720px)');
const bare = e=>!(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button);
const here = new URLSearchParams(location.search);
const jump = (el,animate=true)=>el.scrollIntoView({behavior:animate && motion.matches?'smooth':'instant',block:'start'});

// Keep the room on screen until the selected photograph can paint.
async function prepare(img){
  img.loading='eager';
  if(img.dataset.waitSrc){
    if(img.dataset.waitSrcset) img.srcset=img.dataset.waitSrcset;
    img.src=img.dataset.waitSrc;
    delete img.dataset.waitSrc;
    delete img.dataset.waitSrcset;
  }
  try{await img.decode()}catch{}
  return img.naturalWidth>0;
}

// The three frames of a Node can be followed manually or as one continuous film.
// All motion is local to this section. A vertical gesture always belongs to the page.
function feature(stage){
  const root=stage.closest('#nodes'), slides=all('.pf-story',stage);
  const dock=$('.nd-track',root), tiles=all('.nd-item',dock);
  const atlas=$('.nd-atlas',root), launch=$('.nd-map',root);
  const live=$('#pf-announcement',stage), label=$('.nd-count span',root);
  const play=$('.nd-play',stage), open=$('.nd-open',stage), sketch=$('.nd-sketch',stage);
  const chapters=$('.nd-chapters',stage), steps=all('[data-beat]',chapters);
  const frames=slides.map(slide=>all('.nd-pictures>div',slide));
  const wrap=i=>(i+slides.length)%slides.length;
  const photo=(idx,k)=>$('img',frames[idx][k]);
  let index=0,wanted=0,beat=0,study=false,token=0,playing=false,clock=0,startTime=0;
  let viewer,wiring,opened=true,elapsed=0;
  const panel=$('.nd-tiles',atlas), reveal=$('.pf-reveal',stage);
  panel.replaceChildren(...tiles.map(el=>el.cloneNode(true)));
  const cells=all('.nd-item',panel);
  root.classList.add('nd-ready');
  function remember(){
    try{history.replaceState({...history.state,node:slides[index].dataset.cover,beat,study},'')}catch{}
  }
  function slideTo(pos,instant=false){
    const tile=tiles[pos];
    const left=tile.offsetLeft-(dock.clientWidth-tile.offsetWidth)/2;
    dock.scrollTo({left,behavior:!instant&&motion.matches?'smooth':'instant'});
  }
  function warm(){
    if(navigator.connection?.saveData || document.hidden || document.body.classList.contains('overlay'))return;
    for(const img of [photo(index,(beat+1)%3),photo(wrap(index+1),playing?1:0)]){
      if(img.dataset.waitSrc){img.fetchPriority='low';prepare(img)}
    }
  }
  function setPlay(on,resume=false){
    playing=on;
    play.setAttribute('aria-pressed',on);
    $('span',play).textContent=on?'Pause tour':motion.matches?'Play tour':'Next frame';
    cancelAnimationFrame(clock);
    if(!resume){elapsed=0;play.style.setProperty('--clock','0')}
  }
  const duration=[4600,4000,4000];
  function tick(now){
    if(!playing)return;
    const f=(now-startTime)/duration[beat];
    if(!motion.matches)return setPlay(false);
    play.style.setProperty('--clock',Math.min(1,f));
    if(f<1)clock=requestAnimationFrame(tick);
    else if(!beat && index===slides.length-1){setPlay(false);change(index,0)}
    else change(beat?index:index+1,beat===1?2:beat===2?0:1,{film:true,study:true});
  }
  function mountSketch(show){
    sketch.hidden=!show;
    if(!show){viewer?.stop();return}
    const model=slides[index].dataset.model;
    opened=true;
    $('b',sketch).textContent=slides[index].dataset.subject+' · Assemble';
    if(!viewer){
      wiring??=import('./node-sketch.js?v=1').then(({drawing})=>drawing($('canvas',sketch),motion));
      wiring.then(engine=>{
        viewer=engine;
        if(!sketch.hidden)viewer.show(slides[index].dataset.model,opened);
      }).catch(()=>{sketch.hidden=true});
    }else viewer.show(model,opened);
  }
  function syncFrame(){
    const slide=slides[index],parts=frames[index],current=parts[beat];
    parts.forEach((el,k)=>{
      el.classList.toggle('nd-show',k===beat);
      el.setAttribute('aria-hidden',String(k!==beat));
    });
    const note=$('.nd-copy p',slide);
    if(note.textContent!==current.dataset.note){
      note.textContent=current.dataset.note;
      if(motion.matches)note.animate([{opacity:.1,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:560,easing:'ease-out'});
    }
    stage.dataset.face=['front','site','detail'][beat];
    stage.classList.toggle('nd-study',study);
    chapters.hidden=!study;
    steps.forEach(btn=>{
      const k=Number(btn.dataset.beat);
      btn.setAttribute('aria-pressed',String(k===beat));
      $('span',btn).textContent=parts[k].dataset.label;
    });
    mountSketch(beat===1);
    if(reveal.parentElement!==slide)slide.append(reveal);
    $('span',reveal).firstChild.textContent=slide.dataset.subject;
    reveal.setAttribute('aria-label','Explore '+slide.dataset.subject.toLowerCase()+' study');
    const a=$('h2 a',slide);
    open.setAttribute('href',a.getAttribute('href'));
    open.setAttribute('aria-label','View project · '+slide.getAttribute('aria-label').split('. ').slice(1).join('. '));
    for(const set of [tiles,cells])set.forEach((tile,i)=>tile.setAttribute('aria-pressed',String(i===index)));
    label.textContent=String(index+1).padStart(2,'0');
    if(!playing)live.textContent=slide.getAttribute('aria-label')+'. '+current.dataset.note;
  }
  async function change(i,k=0,options={}){
    if(!options.film)setPlay(false);
    wanted=wrap(i);
    const request=++token,target=wanted,before=slides[index],next=slides[target];
    const old=beat;
    stage.setAttribute('aria-busy','true');
    const ok=await prepare(photo(target,k));
    if(request!==token)return;
    stage.removeAttribute('aria-busy');
    if(!ok){
      wanted=index;setPlay(false);
      live.textContent='Photograph unavailable. Open the project for the full story.';
      return;
    }
    beat=k;study=!!options.study;
    const focus=document.activeElement;
    if(index!==target){
      stage.classList.toggle('nd-back',!!options.back);
      stage.classList.toggle('nd-forward',!options.back);
      before.classList.remove('is-current');
      before.inert=true;before.setAttribute('aria-hidden','true');
      index=target;
      next.inert=false;next.removeAttribute('aria-hidden');next.classList.add('is-current');
      slideTo(index,options.instant);
    }
    syncFrame();
    if(focus?.closest('.pf-reveal') && study)steps[0].focus({preventScroll:true});
    else if((chapters.contains(focus)||sketch.contains(focus)) && !study)$('.pf-reveal',next).focus({preventScroll:true});
    else if(before!==next && before.contains(focus))$('h2 a',next).focus({preventScroll:true});
    if(playing){startTime=performance.now();clock=requestAnimationFrame(tick)}
    if(!options.initial)remember();
    if(old!==beat||next!==before)warm();
  }
  function pause(){
    if(!playing)return;
    elapsed=study?Math.max(1,Math.min(performance.now()-startTime,duration[beat])):0;
    wanted=index;token++;
    stage.removeAttribute('aria-busy');
    setPlay(false,true);
  }
  function advance(delta){change(wanted+delta,0,{back:delta<0})}
  function closeStudy(){change(index)}
  // Align a selection to the mast only if the visitor has already scrolled into the index.
  function revealStage(){
    if(stage.getBoundingClientRect().top < 0)window.scrollTo({top:0,behavior:motion.matches?'smooth':'instant'});
  }
  for(const button of all('[data-turn]',root))button.onclick=()=>{revealStage();advance(Number(button.dataset.turn))};
  reveal.onclick=()=>change(index,1,{study:true});
  $('[data-exit]',stage).onclick=closeStudy;
  steps.forEach(btn=>btn.onclick=()=>change(index,Number(btn.dataset.beat),{study:true}));
  sketch.onclick=()=>{
    pause();opened=!opened;viewer?.set(opened);
    $('b',sketch).textContent=slides[index].dataset.subject+' · '+(opened?'Assemble':'Separate');
  };
  play.onclick=()=>{
    if(playing)return pause();
    if(!motion.matches){
      if(!study)change(index,1,{study:true});
      else change(beat?index:index+1,beat===1?2:beat===2?0:1,{study:true});
      return;
    }
    if(study&&elapsed){
      setPlay(true,true);startTime=performance.now()-elapsed;
      clock=requestAnimationFrame(tick);return;
    }
    setPlay(true);
    change(index,study&&beat?beat:1,{film:true,study:true});
  };
  function playbackLabel(){
    pause();
    $('span',play).textContent=motion.matches?'Play tour':'Next frame';
    if(!motion.matches)elapsed=0;
  }
  playbackLabel();
  motion.addEventListener('change',playbackLabel);
  launch.onclick=()=>{pause();atlas.showModal()};
  $('[data-dismiss]',atlas).onclick=()=>atlas.close();
  atlas.addEventListener('click',e=>{if(e.target===atlas)atlas.close()});
  for(const [i,cell] of cells.entries())cell.onclick=()=>{
    atlas.close();revealStage();change(i,0,{back:i<index});
  };
  tiles.forEach((tile,i)=>tile.onclick=()=>{revealStage();change(i,0,{back:i<index})});
  root.addEventListener('keydown',e=>{
    if(!bare(e)||atlas.open)return;
    if(e.key==='Escape'&&study){e.preventDefault();return closeStudy()}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const i=wrap(({ArrowLeft:wanted-1,ArrowRight:wanted+1,Home:0,End:slides.length-1})[e.key]);
    change(i,0,{back:e.key==='ArrowLeft'||e.key==='Home'});
    if(e.target.closest('.nd-item'))tiles[i].focus({preventScroll:true});
  });
  let down=null,ignore=false;
  stage.addEventListener('pointerdown',e=>{
    ignore=false;
    if(!bare(e)||!e.isPrimary||e.target.closest('button,.nd-actions,.nd-head'))return;
    down={x:e.clientX,y:e.clientY,id:e.pointerId};
    if(e.isTrusted&&!e.target.closest('a'))stage.setPointerCapture(e.pointerId);
  });
  function release(){
    down=null;stage.style.removeProperty('--pull');
  }
  stage.addEventListener('pointermove',e=>{
    if(down?.id!==e.pointerId)return;
    const dx=e.clientX-down.x;
    if(Math.abs(dx)>5 && motion.matches)stage.style.setProperty('--pull',Math.min(16,Math.max(-16,dx*.1))+'px');
  });
  stage.addEventListener('pointerup',e=>{
    if(down?.id!==e.pointerId)return;
    const dx=e.clientX-down.x,dy=e.clientY-down.y;
    release();ignore=Math.hypot(dx,dy)>8;
    if(Math.abs(dx)>34&&Math.abs(dx)>Math.abs(dy)*1.15)advance(dx<0?1:-1);
  });
  stage.addEventListener('dragstart',e=>{if(e.target.closest('.nd-copy'))e.preventDefault()});
  stage.addEventListener('pointercancel',release);
  stage.addEventListener('lostpointercapture',release);
  stage.addEventListener('click',e=>{
    if(!bare(e))return;
    if(ignore&&e.detail&&e.target.closest('.nd-copy a')){e.preventDefault();return}
    if(e.target.closest('.nd-open,.nd-copy a')){
      pause();remember();
      if(motion.matches)root.classList.add('nd-connecting');
      try{sessionStorage.setItem('tn.node-return',JSON.stringify({slug:slides[index].dataset.cover,path:new URL(open.href).pathname}))}catch{}
    }
    if(e.target.closest('.pf-browse'))pause();
    if(!ignore&&playing&&!e.target.closest('button,a'))pause();
  });
  let returning;
  try{
    const saved=JSON.parse(sessionStorage.getItem('tn.node-return'));
    if(saved && document.referrer && new URL(document.referrer).pathname===saved.path && !location.search && !location.hash)returning=saved.slug;
    sessionStorage.removeItem('tn.node-return');
  }catch{}
  const saved=history.state,previous=slides.findIndex(s=>s.dataset.cover===(saved?.node||returning));
  if(previous>=0)change(previous,[0,1,2].includes(saved?.beat)?saved.beat:0,{study:saved?.study,initial:true,instant:true});
  else syncFrame();
  if(document.readyState==='complete')warm();else addEventListener('load',warm,{once:true});
  let frame=0;
  function draw(){
    frame=0;
    const box=stage.getBoundingClientRect();
    if(box.bottom<box.height*.57)pause();
    stage.style.setProperty('--breath',motion.matches?1+Math.min(1,Math.max(0,-box.top/box.height))*.064:1);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
  const eye=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){schedule();addEventListener('scroll',schedule,{passive:true})}
    else{removeEventListener('scroll',schedule);pause()}
  });
  eye.observe(stage);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  addEventListener('pagehide',pause);
  // Only the participating restaurants have a matching entrance in the next document.
  const shared=$('style[data-node-transition]');
  const rooms=new Set(slides.map(s=>$('h2 a',s).href));
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(!shared||!link||!bare(event)||event.defaultPrevented||link.target==='_blank')return;
    const url=new URL(link.href);
    if(url.origin!==location.origin||url.pathname===location.pathname)return;
    shared.media=rooms.has(url.href)?'all':'not all';
  });
  addEventListener('pageshow',()=>{
    root.classList.remove('nd-connecting');
    if(shared)shared.media='all';
  });
  addEventListener('resize',()=>slideTo(index,true));
}
function collection(work){
  const grid=$('.work-grid',work), cards=all('.card',grid);
  const proof=$('.pf-proof'), photo=$('.pf-proof-photo'), caption=$('.pf-proof-label'), link=$('a',proof);
  const fields=$('#pf-more'), filters=$('[data-refine]'), bar=$('.archive-controls');
  const count=$('#result-count'), reel=$('.reel');
  let selected, pending;
  const indexActive=()=>grid.classList.contains('list') && !grid.hidden && !phone.matches;
  async function preview(card){
    if(!card || !indexActive() || pending===card)return;
    pending=card;
    const source=$('.pf-album',card)||$('.frame img',card);
    const next=source?.cloneNode();
    if(next){
      next.className='photo';
      next.sizes='44vw';
      next.removeAttribute('data-shot');
      if(!await prepare(next) || card!==pending)return;
    }
    if(card!==pending || !indexActive())return;
    selected?.classList.remove('pf-active');
    selected=card;
    card.classList.add('pf-active');
    link.href=$('a',card).href;
    link.setAttribute('aria-label','View '+$('h3',card).textContent);
    const name=document.createElement('span'),medium=document.createElement('span');
    name.textContent=$('h3',card).textContent;
    medium.textContent=$('.card-note',card)?.firstChild.textContent||'';
    caption.replaceChildren(name,medium);
    if(next){
      photo.append(next);
      while(photo.childElementCount>2)photo.firstElementChild.remove();
    }else photo.replaceChildren();
  }
  cards.forEach(card=>{
    card.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')preview(card)});
    card.addEventListener('focusin',()=>preview(card));
  });
  link.addEventListener('click',e=>{
    if(selected && bare(e)){e.preventDefault();$('a',selected).click()}
  });

  function tools(){
    const which=$('[data-filter][aria-pressed=true]',work);
    const extra=all('select',fields).some(field=>field.value!=='');
    const restricted=extra || which.dataset.filter!=='all' || !!search.value;
    $('i',filters).hidden=!extra && !(phone.matches && restricted);
    $('.pf-actions').dataset.label=count.textContent;
    work.style.setProperty('--filter-height',fields.offsetHeight+'px');
    $('.pf-browse').setAttribute('aria-label','View all '+cards.length+' projects');
  }
  function expand(open){
    filters.setAttribute('aria-expanded',String(open));
    fields.hidden=!open;
    tools();
  }
  filters.addEventListener('click',()=>{
    const opening=fields.hidden;
    expand(opening);
    if(opening && bar.getBoundingClientRect().bottom>innerHeight*.82)jump(work);
  });
  bar.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !fields.hidden){expand(false);filters.focus({preventScroll:true})}
  });
  reel?.addEventListener('keydown',e=>{if(e.key==='Escape')$('.archive-toggle',reel).click()});
  // The DOM and tab order stay in catalogue order. Each snap point starts a
  // two-row spread. Numbered buttons make the same pages reachable without a gesture.
  const search=$('#nd-query'), pagination=document.createElement('nav');
  pagination.className='nd-pager';pagination.setAttribute('aria-label','Project pages');
  grid.parentElement.after(pagination);
  const wide=matchMedia('(min-width:1051px)');
  let pages=0,current=0,spread=[],width=0;
  const columns=()=>phone.matches?2:wide.matches?4:3;
  const amount=()=>columns()*2;
  function fraction(){
    return width?Math.max(0,Math.min(pages-1,Math.round(grid.scrollLeft/width))):0;
  }
  function mark(){
    current=fraction();
    for(const b of pagination.children){
      if(b.dataset.jump===String(current))b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
    if(pages){
      pagination.firstElementChild.disabled=current===0;
      pagination.lastElementChild.disabled=current===pages-1;
    }
  }
  function go(n,instant=false){
    grid.scrollTo({left:n*width,behavior:instant||!motion.matches?'instant':'smooth'});
    if(instant)mark();
  }
  grid.addEventListener('scroll',mark,{passive:true});
  const drawPager=length=>{
    if(pages!==length){
      pages=length;
      pagination.replaceChildren();
      const button=(type,n)=>{
        const btn=document.createElement('button');
        btn.type='button';btn.dataset.jump=type;
        if(type==='next'||type==='previous'){
          btn.setAttribute('aria-label',type==='previous'?'Previous page':'Next page');
          const direction=type==='previous'?-1:1;
          const icon=$('[data-turn="'+direction+'"] svg');
          if(icon)btn.append(icon.cloneNode(true));else btn.textContent=direction===1?'›':'‹';
        }else{
          btn.textContent=n+1;btn.setAttribute('aria-label','Project page '+(n+1)+' of '+length);
        }
        btn.onclick=()=>{
          const target=type==='next'?current+1:type==='previous'?current-1:n;
          go(target);
          if(grid.getBoundingClientRect().top<$('.mast').offsetHeight-8)jump(work);
        };
        pagination.append(btn);
      };
      if(length>0){
        button('previous');
        for(let i=0;i<length;i++)button(i,i);
        button('next');
      }
    }
    pagination.hidden=pages<=1;
    mark();
  };
  function layout(visible,reset=false){
    const paged=!grid.hidden&&!grid.classList.contains('list')&&visible.length;
    grid.classList.toggle('nd-pages',Boolean(paged));
    if(!paged){drawPager(0);spread=[];return}
    const cols=columns(), per=amount();
    const restore=grid.dataset.resume;
    const keep=restore?visible.findIndex(c=>$('a',c).getAttribute('href')===restore):-1;
    let first=reset?0:Math.max(visible.indexOf(spread[current*Number(grid.dataset.per)]),0);
    if(keep>=0){first=keep;delete grid.dataset.resume}
    spread=visible;
    const total=Math.ceil(visible.length/per);
    grid.dataset.per=per;
    grid.style.setProperty('--cols',cols);
    grid.style.setProperty('--last',cols*total);
    for(const [i,card] of visible.entries()){
      card.style.setProperty('--col',1+Math.floor(i/per)*cols+i%cols);
      card.style.setProperty('--row',1+Math.floor(i%per/cols));
      card.toggleAttribute('data-page-start',i%per===0);
    }
    width=grid.clientWidth+parseFloat(getComputedStyle(grid).columnGap);
    drawPager(total);
    go(Math.floor(first/per),true);
  }
  function refresh(reset=false){
    const visible=cards.filter(card=>!card.hidden);
    const list=grid.classList.contains('list');
    for(const card of visible){
      const img=$('.frame img:not(.pf-album)',card);
      if(img)img.sizes=list?'100px':'(max-width:720px) 44vw, (max-width:1050px) 30vw, 22vw';
    }
    layout(visible,reset);
    if(!indexActive() || !visible.length){
      pending=null;proof.hidden=true;
      selected?.classList.remove('pf-active');
      selected=null;
    }else{
      proof.hidden=false;
      const first=visible.find(c=>c.contains(document.activeElement))||visible.find(c=>c.matches(':hover'))||
        visible.find(c=>c.getBoundingClientRect().bottom>bar.getBoundingClientRect().bottom)||visible[0];
      preview(first);
    }
    tools();
  }

  let initial=true;
  function sync(){
    refresh(true);
    const addressed=['filter','location','service','view','at','slide'].some(k=>here.has(k));
    if(initial && addressed && !history.state?.visit?.top && !grid.hidden && !location.hash){
      requestAnimationFrame(()=>jump(work,false));
    }
    initial=false;
  }
  let lastWidth=grid.clientWidth;
  new ResizeObserver(()=>{
    if(grid.clientWidth===lastWidth)return;
    lastWidth=grid.clientWidth;refresh();
  }).observe(grid);
  new ResizeObserver(tools).observe(fields);
  // portfolio.js refreshes the live result count after each change, including
  // restoring a filtered return visit. Keep that path as the only filter logic.
  new MutationObserver(sync).observe(count,{childList:true});
  if(grid.hasAttribute('data-catalog-ready'))sync();
  else refresh();

  function reposition(event){
    if(!event.target.closest('[data-filter],[data-view],[data-reset-filters],select'))return;
    if(event.type==='keydown' && !['ArrowLeft','ArrowRight'].includes(event.key))return;
    if(event.type==='click' && event.target.closest('select'))return;
    if(event.type==='keydown' && event.target.closest('select'))return;
    if(event.target.closest('[data-view],[data-reset-filters]') || (phone.matches && event.type==='click' && event.target.closest('[data-filter]'))){
      if(!fields.hidden)expand(false);
    }
    queueMicrotask(()=>{
      if(grid.hidden){
        if(!reel.hidden)window.scrollTo({left:0,top:0,behavior:'instant'});
        return;
      }
      jump(work,false);
      if(indexActive())preview(cards.find(c=>!c.hidden));
    });
  }
  for(const type of ['click','change','keydown'])work.addEventListener(type,reposition);
  for(const anchor of all('.pf-browse,.pf-end a'))anchor.addEventListener('click',e=>{
    if(!bare(e))return;
    e.preventDefault();
    if(!reel?.hidden && grid.hidden){$('.archive-toggle').click();return}
    if(anchor.classList.contains('pf-browse') && (search.value || cards.some(c=>c.hidden))){
      $('.archive-fields [data-reset-filters]').click();
    }
    expand(false);
    const target=anchor.hash==='#nodes'?$('#nodes'):work;
    (target||work).focus({preventScroll:true});jump(target||work);
  });
}
const stage=$('.pf-feature');
if(stage)feature(stage);
const work=$('#work');
if(work && $('.work-grid',work) && $('#result-count'))collection(work);
