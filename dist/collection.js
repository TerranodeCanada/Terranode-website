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

function feature(stage){
  const slides=all('.pf-story',stage);
  const reveal=$('.pf-reveal',stage), paging=$('.pf-paging',stage), live=$('#pf-announcement');
  const line=$('.pf-count',stage);
  const front=i=>$('.pf-front img',slides[i]);
  const site=i=>$('.pf-site img',slides[i]);
  const wrap=n=>(n+slides.length)%slides.length;
  const onSite=()=>stage.dataset.face==='site';
  let index=0, wanted=0, request=0;
  function remember(){
    try{history.replaceState({...history.state,cover:slides[index].dataset.cover,site:onSite()},'')}catch{}
  }
  function face(show,announce=true){
    const slide=slides[index];
    const label=$(show?'.pf-place':'.pf-note',slide).textContent;
    stage.dataset.face=show?'site':'front';
    reveal.setAttribute('aria-pressed',String(show));
    reveal.setAttribute('aria-label','Show '+label.toLowerCase());
    $('span',reveal).textContent=label;
    $('.pf-front',slide).setAttribute('aria-hidden',String(show));
    $('.pf-site',slide).setAttribute('aria-hidden',String(!show));
    if(announce)live.textContent=slide.getAttribute('aria-label')+'. '+$(show?'.pf-note':'.pf-place',slide).textContent;
  }
  function warm(){
    if(navigator.connection?.saveData || document.hidden || document.body.classList.contains('overlay'))return;
    const next=wrap(index+1);
    for(const image of [site(index),front(next)]){
      if(image.dataset.waitSrc){image.fetchPriority='low';prepare(image)}
    }
  }
  async function change(next,show=false){
    wanted=wrap(next);
    const task=++request, target=wanted;
    reveal.setAttribute('aria-busy','true');
    const ok=await prepare(show?site(target):front(target));
    if(task!==request)return;
    reveal.removeAttribute('aria-busy');
    if(!ok){
      wanted=index;
      live.textContent='Image unavailable. Open the project for the full story.';
      return;
    }
    if(index!==target){
      stage.classList.add('has-turned');
      const before=slides[index],current=slides[target];
      const hadFocus=before.contains(document.activeElement);
      before.classList.remove('is-current');
      before.inert=true;
      before.setAttribute('aria-hidden','true');
      index=target;
      current.inert=false;
      current.removeAttribute('aria-hidden');
      current.classList.add('is-current');
      if(hadFocus)$('a',current).focus({preventScroll:true});
      $('b',line).textContent=String(index+1).padStart(2,'0');
      line.style.setProperty('--part',(index+1)/slides.length);
    }
    face(show);remember();
    warm();
  }
  if(slides.length>1)paging.hidden=false;
  reveal.hidden=false;
  line.style.setProperty('--part',1/slides.length);
  reveal.addEventListener('click',()=>change(index,!onSite()));
  all('[data-turn]',stage).forEach(button=>button.addEventListener('click',()=>change(wanted+Number(button.dataset.turn))));
  stage.addEventListener('keydown',e=>{
    if(!bare(e))return;
    if(e.key==='Escape' && onSite())return change(index);
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    change(({ArrowLeft:wanted-1,ArrowRight:wanted+1,Home:0,End:slides.length-1})[e.key]);
  });
  let down=null, moved=false;
  stage.addEventListener('pointerdown',e=>{
    moved=false;
    if(!bare(e) || !e.isPrimary || e.target.closest('a,button')) return;
    down={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(e.isTrusted)stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointerup',e=>{
    if(down?.id!==e.pointerId)return;
    const dx=e.clientX-down.x,dy=e.clientY-down.y;
    down=null;
    moved=Math.hypot(dx,dy)>9;
    if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.3)change(wanted+(dx<0?1:-1));
  });
  stage.addEventListener('pointercancel',()=>{down=null;moved=true});
  stage.addEventListener('click',e=>{
    if(bare(e)&&!moved&&!e.target.closest('button,a')&&!getSelection()?.toString())$('h2 a',slides[index]).click();
  });
  const previous=slides.findIndex(slide=>slide.dataset.cover===history.state?.cover);
  if(previous>=0)prepare(front(previous)).then(()=>change(previous,history.state?.site));
  else face(false,false);
  if(document.readyState==='complete')warm();
  else addEventListener('load',warm,{once:true});
  // A slight push into the room as it leaves the viewport.
  let frame=0;
  function draw(){
    frame=0;
    if(!motion.matches)return stage.style.removeProperty('--breath');
    const box=stage.getBoundingClientRect();
    if(box.bottom>0 && box.top<innerHeight)stage.style.setProperty('--breath',1+Math.min(1,scrollY/box.height)*.034);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
  const visibility=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){schedule();addEventListener('scroll',schedule,{passive:true})}
    else removeEventListener('scroll',schedule);
  });
  visibility.observe(stage);
  motion.addEventListener('change',schedule);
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
    const restricted=extra || which.dataset.filter!=='all';
    $('i',filters).hidden=!extra && !(phone.matches && restricted);
    $('.pf-actions').dataset.label=restricted?count.textContent:'All projects';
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
  const rhythm=['wide','small','narrow','broad','left','right'];
  function refresh(){
    const visible=cards.filter(card=>!card.hidden);
    for(const residential of [false,true]){
      const group=visible.filter(card=>(card.dataset.group==='residential')===residential);
      group.forEach((card,i)=>{
        const firstWide=residential && group.length%2===1;
        const full=group.length%2===1 && (firstWide?i===0:i===group.length-1);
        const layout=full?'full':rhythm[(i-Number(firstWide))%rhythm.length];
        card.dataset.layout=layout;
        const img=$('.frame img:not(.pf-album)',card);
        if(img)img.sizes=grid.classList.contains('list')?'100px':
          '(max-width:720px) 90vw, '+({full:90,wide:50,narrow:36,small:38,broad:53,left:44,right:44})[layout]+'vw';
      });
    }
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
    refresh();
    const addressed=['filter','location','service','view','at','slide'].some(k=>here.has(k));
    if(initial && addressed && !history.state?.visit?.top && !grid.hidden && !location.hash){
      requestAnimationFrame(()=>jump(work,false));
    }
    initial=false;
  }
  refresh();
  phone.addEventListener('change',refresh);
  new ResizeObserver(tools).observe(fields);
  // portfolio.js refreshes the live result count after each change, including
  // restoring a filtered return visit. Keep that path as the only filter logic.
  new MutationObserver(sync).observe(count,{childList:true});
  if((grid.classList.contains('list') || grid.hidden || $('.card[hidden]',grid)))sync();

  function reposition(event){
    if(!event.target.closest('[data-filter],[data-view],[data-reset-filters],select'))return;
    if(event.type==='keydown' && !['ArrowLeft','ArrowRight'].includes(event.key))return;
    if(event.type==='click' && event.target.closest('select'))return;
    if(event.type==='keydown' && event.target.closest('select'))return;
    if(event.target.closest('[data-view],[data-reset-filters]') || (phone.matches && event.type==='click' && event.target.closest('[data-filter]'))){
      if(!fields.hidden)expand(false);
    }
    requestAnimationFrame(()=>{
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
    if(anchor.classList.contains('pf-browse') && cards.some(c=>c.hidden)){
      $('.archive-fields [data-reset-filters]').click();
    }
    expand(false);
    work.focus({preventScroll:true});jump(work);
  });
}
const stage=$('.pf-feature');
if(stage)feature(stage);
const work=$('#work');
if(work && $('.work-grid',work) && $('#result-count'))collection(work);
