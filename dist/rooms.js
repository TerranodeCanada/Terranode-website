/* Progressive enhancements for Terranode’s static pages. */
(() => {
  'use strict';
  const entries = {type:'entry.677959212', city:'entry.1343677549', idea:'entry.442279960', timing:'entry.1714427625'};
  const filterFor = (value,choices) => choices.includes(value) ? value : 'all';
  const pageFor = (id,choices) => choices.find(p=>p.dataset.id === id);
  const isValid = field => field.validity.valid && (!field.required || Boolean(field.value.trim()));
  function prepare(data,ref='') {
    for(const [key,fallback] of [[entries.type,'Other / not sure'],[entries.city,'Not provided'],[entries.timing,'Flexible / not sure']]){
      if(!data.get(key)?.trim()) data.set(key,fallback);
    }
    if(ref.trim()) data.set(entries.idea, data.get(entries.idea).trim()+'\n\nProject reference — '+ref.trim());
    return data;
  }
  if(typeof module!=='undefined') module.exports={prepare,filterFor,pageFor,isValid};
  if(typeof document==='undefined') return;
  const $ = s=>document.querySelector(s);
  const all = s=>Array.from(document.querySelectorAll(s));
  function group(buttons,select) {
    buttons.forEach((el,i)=>{
      el.addEventListener('click',()=>select(el));
      el.addEventListener('keydown',event=>{
        const d={ArrowLeft:-1,ArrowRight:1}[event.key];
        if(!d || event.altKey || event.ctrlKey || event.metaKey)return;
        event.preventDefault();
        const next=buttons[(i+d+buttons.length)%buttons.length];
        next.focus();
        select(next);
      });
    });
  }
  function remember(change,href) {
    const state={...history.state,...change};
    try{
      if(location.protocol==='file:' && href) history.replaceState(state,'');
      else history.replaceState(state,'',href||location.href);
    }
    catch{try{history.replaceState(state,'')}catch{}}
  }
  const root=document.documentElement;
  const prefers=matchMedia('(prefers-color-scheme:dark)');
  const mobile=matchMedia('(max-width:940px)');
  let theme='system';
  try{theme=localStorage.getItem('terranode.appearance')||localStorage.getItem('tn-theme')||'system'}catch{}
  function appearance(choice){
    if(choice){theme=choice;try{localStorage.setItem('terranode.appearance',choice)}catch{}}
    let mode=theme==='system'?(prefers.matches?'dark':'light'):theme;
    root.dataset.theme=mode;
    all('[data-theme-set]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.themeSet===mode));
    $('.system')?.setAttribute('aria-pressed',theme==='system');
    const tag=$('[name=theme-color]');if(tag)tag.content=mode==='dark'?'#15241e':'#f5f2e9';
  }
  prefers.addEventListener?.('change',()=>appearance());
  const setPosition=()=>$('.mast')?.classList.toggle('scrolled',scrollY>16);
  window.addEventListener('scroll',setPosition,{passive:true});
  function menu(open){
    $('.mast')?.classList.toggle('open',open);
    const btn=$('.menu');if(!btn)return;
    btn.setAttribute('aria-expanded',open);
    btn.setAttribute('aria-label',open?'Close menu':'Open menu');
    if(open)$('#main-nav a').focus();
  }
  document.addEventListener('keydown',e=>{
    if(!$('.mast.open'))return;
    if(e.key==='Escape'){menu(false);$('.menu').focus()}
    if(e.key==='Tab'){
      const nodes=all('.mast a,.mast button').filter(el=>el.getClientRects().length);
      if(e.shiftKey && document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus()}
      if(!e.shiftKey && document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus()}
    }
  });
  document.addEventListener('click',e=>{if($('.mast.open')&&e.target.closest('a'))menu(false)});
  mobile.addEventListener?.('change',()=>menu(false));
  function swipe(node,move){
    let x,y;
    node.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
    node.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.abs(dx)>60&&Math.abs(dy)<45)move(dx>0?-1:1)},{passive:true});
  }
  function home(){
    if(!$('.hero'))return;
    const shots=all('.slide'),caps=all('.location a');
    let idx=0;
    const advance=n=>{
      idx=(idx+n+shots.length)%shots.length;
      const img=shots[idx];
      if(img.dataset.waitSrc){
        img.loading='eager';img.srcset=img.dataset.waitSrcset;img.src=img.dataset.waitSrc;
        delete img.dataset.waitSrc;
      }
      shots.forEach((s,i)=>{s.classList.toggle('active',i===idx);s.setAttribute('aria-hidden',i!==idx);caps[i].hidden=i!==idx});
      $('.counter span').textContent='0'+(idx+1);
      $('.counter').style.setProperty('--progress',idx*100+'%');
    };
    advance(0);
    all('[data-slide]').forEach(b=>b.onclick=()=>advance(+b.dataset.slide));
    $('.slide-nav').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowLeft'?-1:1)}};
    swipe($('.hero'),advance);
    const toggles=all('[data-pair]');
    const pair=el=>{
      const index=+el.dataset.pair;
      toggles.forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
      all('.pair figure').forEach((s,i)=>{s.hidden=i!==index;s.classList.toggle('chosen',i===index)});
    };
    group(toggles,pair);pair(toggles[0]);
  }
  function portfolio(params){
    const safe=v=>filterFor(v,['all','residential','restaurants']);
    const mode=v=>v==='list'?'list':'gallery';
    const path=(filter,view,at)=>{
      const q=new URLSearchParams();
      if(filter!=='all')q.set('filter',filter);
      if(view==='list')q.set('view','list');
      if(at>0&&at<1e5)q.set('at',Math.round(at));
      return 'work.html'+(q.toString()?'?'+q:'');
    };
    const back=$('.return');
    if(back&&params.has('from'))back.href=path(safe(params.get('from')),mode(params.get('view')),+params.get('at'));
    const grid=$('.work-grid');
    if(!grid)return;
    let filter=safe(history.state?.filter||params.get('filter'));
    let view=mode(history.state?.view||params.get('view'));
    const filters=all('[data-filter]'),views=all('[data-view]'),cards=all('.card');
    function render(change=false){
      filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
      views.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
      grid.classList.toggle('list',view==='list');
      let count=0;
      for(const card of cards){
        card.hidden=filter!=='all'&&card.dataset.group!==filter;
        if(!card.hidden) count++;
        const a=card.querySelector('a');
        a.href=a.getAttribute('href').split('?')[0]+'?from='+filter+'&view='+view;
      }
      $('#result-count').textContent=count+' projects in '+view+' view';
      if(change){
        remember({filter,view,top:0},path(filter,view));
        grid.classList.remove('changing');void grid.offsetWidth;grid.classList.add('changing');
      }
    }
    render();
    group(filters,b=>{filter=b.dataset.filter;render(true)});
    group(views,b=>{view=b.dataset.view;render(true)});
    for(const card of cards)card.querySelector('a').onclick=e=>{
      const y=Math.round(scrollY);
      remember({filter,view,top:y});
      const a=e.currentTarget;
      a.href=a.getAttribute('href').split('&at=')[0]+'&at='+y;
    };
    const top=history.state?.top??Number(params.get('at'));
    if(top>0&&top<1e5)requestAnimationFrame(()=>window.scrollTo(0,top));
  }
  function viewer(){
    const dialog=$('dialog.viewer');
    if(!dialog || !dialog.showModal)return;
    const links=all('a[data-large]');
    let index,opener;
    function show(i){
      index=(i+links.length)%links.length;
      const link=links[index];
      const photo=new Image();
      photo.alt=link.querySelector('img').alt;
      photo.src=link.href;
      $('.full-frame').replaceChildren(photo);
      $('.viewer-base p').textContent=(index+1)+' / '+links.length+' · '+link.closest('figure').querySelector('figcaption').textContent;
    }
    swipe(dialog,n=>show(index+n));
    links.forEach((link,i)=>link.addEventListener('click',e=>{
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
      e.preventDefault();
      opener=link;
      show(i);
      dialog.showModal();
      $('.close-viewer').focus();
    }));
    $('.close-viewer').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{opener?.focus({preventScroll:true});$('.full-frame').replaceChildren()});
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
    for(const b of all('[data-step]')){
      b.hidden=links.length<2;
      b.addEventListener('click',()=>show(index+Number(b.dataset.step)));
    }
    dialog.addEventListener('keydown',e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();
        show(index+(e.key==='ArrowLeft'?-1:1));
      }
    });
  }
  function enquiry(params){
    const form=$('form.enquiry');
    if(!form)return;
    const ref=$('#reference');
    const project=pageFor(params.get('project'),all('#project-references option'));
    if(project && ref){
      if(!ref.value) ref.value=project.value;
      const back=$('.back-project');
      back.href=project.dataset.id+'.html';
      back.textContent='Back to '+project.value;
    }
    const method=$('#contact-method'), phone=$('#contact-phone');
    if(method&&phone){
      const update=()=>{phone.required=method.value==='Phone';$('label[for=contact-phone] span').textContent=phone.required?'Required':'Optional';if(!phone.required)clear(phone)};
      method.addEventListener('change',update);update();
    }
    const receipt=$('#form-status');
    const fields=all('form input:not([type=hidden]),form textarea,form select');
    const announce=(msg,error)=>{
      receipt.toggleAttribute('data-error',error);
      receipt.textContent=msg;
      receipt.focus();
    };
    fields.forEach((input,i)=>{
      input.id ||= 'field-'+i;
      input.addEventListener('input',()=>{
        receipt.textContent='';
        if(isValid(input))clear(input);
      });
    });
    function clear(input){
      document.getElementById(input.id+'-error')?.remove();
      if(input.getAttribute('aria-describedby')===input.id+'-error')input.removeAttribute('aria-describedby');
      input.removeAttribute('aria-invalid');
    }
    function error(input){
      clear(input);
      const msg=document.createElement('p');
      msg.id=input.id+'-error';
      msg.className='error';
      msg.textContent=input.type==='checkbox'?'Please confirm your consent to continue.':
        input.type==='email'?'Enter a reply email such as name@example.com.':
        input.type==='url'?'Enter a full web address including https://.':
        input.tagName==='SELECT'?'Please select an option.':'Please complete this field.';
      (input.closest('label') || input).insertAdjacentElement('afterend',msg);
      input.setAttribute('aria-describedby',msg.id);
      input.setAttribute('aria-invalid','true');
      const details=input.closest('details');
      if(details)details.open=true;
    }
    form.addEventListener('formdata',e=>{if(ref)prepare(e.formData,ref.value)});
    form.addEventListener('submit',e=>{
      const bad=fields.filter(field=>!isValid(field));
      if(bad.length){
        e.preventDefault();
        bad.forEach(error);
        receipt.textContent='Check the highlighted fields and try again.';
        receipt.setAttribute('data-error','');
        bad[0].focus();
        return;
      }
      announce('Look for the receipt in the Google Forms tab. If it does not appear, your details are still here.',false);
    });
    form.noValidate=true;
  }
  function enhance(path){
    const {searchParams:params,hash}=new URL(path,'https://terranode.ca/');
    const button=$('.menu');
    button.onclick=()=>menu(button.getAttribute('aria-expanded')!=='true');
    all('[data-theme-set]').forEach(b=>b.onclick=()=>appearance(b.dataset.themeSet));
    $('.system').onclick=()=>appearance('system');
    appearance();setPosition();home();portfolio(params);viewer();enquiry(params);
    const id=document.body.dataset.page;
    if(id==='start'&&hash){
      const alias={'#project-type':'type','#project-location':'where','#project-idea':'idea','#contact-name':'name','#contact-email':'reply','#project-timing':'when'};
      const el=document.getElementById(alias[hash]||hash.slice(1));
      if(el){const d=el.closest('details');if(d)d.open=true;el.focus()}
    }
    if((id==='index'||id==='about')&&hash){
      let url;
      if(['#spaces','#spaces-title','#services','#film-title','#entrance-film'].includes(hash))url='services.html'+(hash==='#services'?'':hash);
      if(id==='index'){
        if(['#work','#work-title'].includes(hash))url='work.html';
        if(['#about','#about-title','#dipesh-name','#manjil-name'].includes(hash))url='about.html'+(hash==='#about-title'?'':hash);
        if(['#room-detail','#room-wide'].includes(hash))all('[data-pair]')[hash==='#room-detail'?1:0]?.click();
        if(hash==='#welcome-title')url='index.html#approach';
      }
      if(url)location.replace(url);
    }
  }
  enhance(location.href);
  window.addEventListener('pageshow',e=>{
    if(e.persisted){
      try{theme=localStorage.getItem('terranode.appearance')||theme}catch{}
      appearance();
    }
    menu(false);setPosition();
  });
})();
