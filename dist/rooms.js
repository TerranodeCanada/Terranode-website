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
    const tag=$('[name=theme-color]');if(tag)tag.content=mode==='dark'?'#26352f':'#d8c8b5';
  }
  prefers.addEventListener?.('change',()=>appearance());
  const setPosition=()=>{
    const header=$('.mast');
    if(header && !header.classList.contains('touring'))header.classList.toggle('scrolled',scrollY>16);
  };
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
  function home(params){
    if(!$('.hero'))return;
    const shots=all('.slide'),caps=all('.location a');
    if(!shots.length) return;
    const key=params.get('counter');
    let idx=Math.max(0,shots.findIndex(s=>s.dataset.counter===key));
    const advance=n=>{
      const from=shots[idx];
      idx=(idx+n+shots.length)%shots.length;
      const img=shots[idx];
      if(img.dataset.waitSrc){
        img.loading='eager';img.srcset=img.dataset.waitSrcset;img.src=img.dataset.waitSrc;
        delete img.dataset.waitSrc;
      }
      shots.forEach((s,i)=>{s.classList.toggle('active',i===idx);s.setAttribute('aria-hidden',i!==idx);caps[i].hidden=i!==idx});
      $('.counter span').textContent=String(idx+1).padStart(2,'0');
      $('.counter').style.setProperty('--share',(100/shots.length)+'%');
      $('.counter').style.setProperty('--progress',idx*100+'%');
      if(n) $('.hero').dispatchEvent(new CustomEvent('roomturn',{detail:{from,to:img,n}}));
    };
    advance(0);
    all('[data-slide]').forEach(b=>b.onclick=()=>advance(+b.dataset.slide));
    $('.slide-nav').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowLeft'?-1:1)}};
    swipe($('.hero'),advance);
    all('[data-slide]').forEach(b=>b.hidden=shots.length<2);
    const toggles=all('[data-pair]');
    if(!toggles.length) return;
    const pair=el=>{
      const index=+el.dataset.pair;
      toggles.forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
      all('.pair figure').forEach((s,i)=>{s.hidden=i!==index;s.classList.toggle('chosen',i===index)});
    };
    group(toggles,pair);
    pair(toggles.find(b=>b.getAttribute('aria-pressed')==='true')||toggles[0]);
  }
  function portfolio(params){
    const mode=value=>value==='index'||value==='list'?'list':value==='immersive'?'immersive':'gallery';
    const slug=value=>typeof value==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(value) ? value : '';
    const locationValue=value=>typeof value==='string' ? value.slice(0,150) : '';
    const offset=value=>Number.isFinite(Number(value)) ? Math.max(0,Math.min(Math.round(Number(value)),99999)) : 0;
    function archivePath(group,view,slide,top,place,service){
      const q=new URLSearchParams();
      if(group!=='all')q.set('filter',group);
      q.set('view',view);
      if(slug(slide))q.set('slide',slide);
      if(place)q.set('location',place);
      if(service)q.set('service',service);
      if(offset(top))q.set('at',offset(top));
      return 'work.html'+(q.size?'?'+q:'');
    }
    const matches=(p,group,place,service)=>(group==='all' || p.category===group || group==='franchise'&&p.franchise)
      && (!place || p.location===place) && (!service || p.services.includes(service));
    const back=$('.return');
    if(back && params.has('from')){
      const from=slug(params.get('from'))||'all', view=mode(params.get('view'));
      const place=locationValue(params.get('location')), service=slug(params.get('scopeFilter'));
      const slide=slug(params.get('slide')), top=offset(params.get('at'));
      const q=new URLSearchParams({from,view});
      if(slide)q.set('slide',slide);
      if(top)q.set('at',top);
      if(place)q.set('location',place);
      if(service)q.set('scopeFilter',service);
      const backPath=archivePath(from,view,slide,top,place,service);
      for(const a of [back,$('.all-work')].filter(Boolean))a.href=backPath;
      function carry(a){
        const url=new URL(a.href);
        for(const [key,value] of q)url.searchParams.set(key,value);
        a.href=url.pathname+url.search+url.hash;
      }
      all('.further a[href], a[href^="start.html?project="]').forEach(carry);
      if(from!=='all' || place || service){
        const previous=$('[data-project-direction=previous]'),next=$('[data-project-direction=next]');
        previous.hidden=next.hidden=true;
        // The cached index contains only the public project fields needed for navigation.
        fetch('portfolio-index.json').then(response=>response.ok?response.json():[]).then(rows=>{
          const filtered=rows.filter(p=>matches(p,from,place,service));
          const i=filtered.findIndex(p=>p.slug===document.body.dataset.page);
          if(i<0)return;
          const update=(a,p)=>{
            a.href=p.slug+'.html';carry(a);a.querySelector('span').textContent=p.reference;
            const thumbnail=a.querySelector('img');
            thumbnail.hidden=!p.cover;
            if(p.cover)thumbnail.src=p.cover;
            else thumbnail.removeAttribute('src');
            a.hidden=false;
          };
          if(filtered.length>2)update(previous,filtered[(i-1+filtered.length)%filtered.length]);
          if(filtered.length>1)update(next,filtered[(i+1)%filtered.length]);
          const related=$('[data-project-direction=related]');
          if(related){
            const path=new URL(related.href).pathname.split('/').at(-1);
            if([previous,next].some(a=>!a.hidden && new URL(a.href).pathname.endsWith('/'+path)))related.hidden=true;
            else if(!filtered.some(p=>p.slug+'.html'===path))related.href=path;
          }
        }).catch(()=>{});
      }
    }
    const grid=$('.work-grid');
    if(!grid || !document.body.matches('[data-page=work]'))return;
    const screen=$('.reel'), plates=all('.plate'), picks=all('[data-pick]'), cards=all('.work-grid .card');
    const filters=all('[data-filter]'), views=all('[data-view]'), pad=n=>String(n).padStart(2,'0');
    const placeField=$('#archive-location'), serviceField=$('#archive-service');
    const supported=(field,value)=>field && Array.from(field.options).some(o=>o.value===value) ? value : '';
    let filter=filterFor(params.get('filter'),filters.map(b=>b.dataset.filter));
    let view=mode(params.get('view'));
    let place=supported(placeField,params.get('location')), service=supported(serviceField,params.get('service'));
    let active=plates.findIndex(el=>el.dataset.key===params.get('slide'));
    let subset=[];
    if(params.has('slide') && !params.has('view') && !place && !service && filter==='all')view='immersive';
    const key=()=>plates[active]?.dataset.key||'';
    const state=()=>({filter,view,slide:key(),location:place,service});
    const makeLink=(el,top=0)=>{
      const base=el.getAttribute('href').split('?')[0];
      const q=new URLSearchParams({from:filter,view,slide:base.replace('.html',''),at:offset(top)});
      if(place)q.set('location',place);
      if(service)q.set('scopeFilter',service);
      el.href=base+'?'+q;
    };
    const empty=$('#archive-empty');
    if(!screen){
      empty.hidden=false;empty.querySelector('p').textContent='There are no published projects to browse.';
      $('.archive-controls').hidden=true;empty.querySelector('button').hidden=true;return;
    }
    function select(idx,change=true){
      if(!subset.length)return;
      active=subset.includes(idx)?idx:subset[0];
      const pos=subset.indexOf(active);
      plates.forEach((plate,i)=>{
        const live=i===active;
        plate.classList.toggle('current',live);
        plate.inert=!live;plate.setAttribute('aria-hidden',String(!live));
        picks[i].setAttribute('aria-pressed',String(live));
        if(live && view==='immersive'){
          for(const img of plate.querySelectorAll('[data-wait-src]')){
            img.loading='eager';img.srcset=img.dataset.waitSrcset;img.src=img.dataset.waitSrc;delete img.dataset.waitSrc;
          }
          makeLink(plate.querySelector('a'));
        }
      });
      const strip=$('.picks'), pick=picks[active];
      if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft+=pick.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-pick.offsetWidth)/2;
      $('.readout').textContent=pad(pos+1)+' / '+pad(subset.length);
      $('.track').style.setProperty('--fraction',((pos+1)/subset.length*100)+'%');
      $('#reel-status').textContent=pick.getAttribute('aria-label')+', '+(pos+1)+' of '+subset.length;
      cards.forEach(el=>makeLink(el.querySelector('a')));
      if(change)remember({...state(),top:0},archivePath(filter,view,key(),0,place,service));
    }
    const advance=delta=>select(subset[(subset.indexOf(active)+delta+subset.length)%subset.length]);
    function render(change=false){
      if(placeField)placeField.value=place;
      if(serviceField)serviceField.value=service;
      filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
      views.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
      grid.classList.toggle('list',view==='list');
      subset=[];
      cards.forEach((card,i)=>{
        const show=matches({category:card.dataset.group,franchise:card.hasAttribute('data-franchise'),
          location:card.dataset.location,services:(card.dataset.services||'').split(' ')},filter,place,service);
        card.hidden=picks[i].hidden=!show;
        if(show)subset.push(i);
      });
      empty.hidden=Boolean(subset.length);
      screen.hidden=!subset.length || view!=='immersive';
      grid.hidden=!screen.hidden;
      document.body.classList.toggle('overlay',!screen.hidden);
      $('#result-count').textContent=subset.length+' '+(subset.length===1?'project':'projects');
      $('.archive-fields [data-reset-filters]').hidden=filter==='all' && !place && !service;
      $('.archive-toggle').textContent='Browse '+subset.length+' '+(subset.length===1?'project':'projects');
      all('[data-move]').forEach(button=>button.disabled=subset.length<2);
      if(subset.length)select(active,change);
      else if(change)remember({...state(),top:0},archivePath(filter,view,'',0,place,service));
    }
    render();
    const goSection=destination=>{
      destination.focus({preventScroll:true});
      destination.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    };
    function updateFilters(){
      const wasImmersive=!screen.hidden;
      if(view==='immersive')view='gallery';
      render(true);
      if(wasImmersive)window.scrollTo(0,0);
    }
    group(filters,b=>{filter=b.dataset.filter;updateFilters()});
    placeField?.addEventListener('change',()=>{place=placeField.value;updateFilters()});
    serviceField?.addEventListener('change',()=>{service=serviceField.value;updateFilters()});
    all('[data-reset-filters]').forEach(b=>b.onclick=()=>{
      filter='all';place='';service='';updateFilters();filters[0].focus({preventScroll:true});
    });
    group(views,b=>{
      view=b.dataset.view;render(true);
      if(view==='immersive' && subset.length)goSection(screen);
    });
    $('.archive-toggle').onclick=e=>{
      e.preventDefault();if(view==='immersive')view='gallery';render(true);goSection($('#work'));
    };
    all('[data-move]').forEach(b=>b.onclick=()=>advance(+b.dataset.move));
    picks.forEach((b,i)=>b.onclick=()=>select(i));
    screen.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home'||e.key==='End')select(e.key==='Home'?subset[0]:subset.at(-1));
      else advance(e.key==='ArrowLeft'?-1:1);
      if(e.target.matches('[data-pick]'))picks[active].focus({preventScroll:true});
      else if(e.target.closest('.plate'))plates[active].querySelector('a').focus({preventScroll:true});
    });
    let start=null;
    screen.addEventListener('pointerdown',e=>{
      if(e.target.closest('a,button')||e.button!==0||!e.isPrimary)return;
      start=[e.clientX,e.clientY,e.pointerId];if(e.isTrusted)screen.setPointerCapture(e.pointerId);
    });
    screen.addEventListener('pointermove',e=>{
      if(start && e.pointerId===start[2])screen.style.setProperty('--pull',Math.min(28,Math.max(-28,(e.clientX-start[0])*.12))+'px');
    });
    function release(){start=null;screen.style.removeProperty('--pull')}
    screen.addEventListener('pointercancel',release);
    screen.addEventListener('lostpointercapture',release);
    screen.addEventListener('pointerup',e=>{
      if(!start||e.pointerId!==start[2])return;
      const dx=e.clientX-start[0],dy=e.clientY-start[1];release();
      if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.2)advance(dx>0?-1:1);
    });
    for(const a of all('.plate a,.work-grid .card a'))a.addEventListener('click',()=>{
      const y=Math.round(scrollY);if(a.closest('.plate'))view='immersive';
      else if(view==='immersive')view='gallery';
      if(a.closest('.card'))active=cards.indexOf(a.closest('.card'));
      render();makeLink(a,y);remember({...state(),top:y},archivePath(filter,view,key(),y,place,service));
    });
    const top=offset(params.get('at'));
    if(top>0&&top<1e5)requestAnimationFrame(()=>window.scrollTo(0,top));

  }
  function serviceMenu(){
    const wrap=$('.svc'),btn=$('.svc-toggle'),panel=$('#svc-links');
    if(!wrap)return;
    function toggle(open){
      panel.hidden=!open;
      btn.setAttribute('aria-expanded',String(open));
      btn.setAttribute('aria-label',open?'Hide services':'Show services');
    }
    btn.onclick=()=>toggle(panel.hidden);
    document.addEventListener('click',e=>{if(!wrap.contains(e.target))toggle(false)});
    wrap.addEventListener('focusout',e=>{if(!wrap.contains(e.relatedTarget))toggle(false)});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!panel.hidden){e.stopImmediatePropagation();toggle(false);btn.focus()}
    },true);
    mobile.addEventListener?.('change',()=>toggle(false));
    window.addEventListener('pageshow',()=>toggle(false));
  }
  function viewer(){
    const navigation=$('.chapters');
    if(navigation) {
      const chapters=all('.chapter');
      const anchors=all('.chapters a');
      const mark=()=>{
        const edge=navigation.getBoundingClientRect().bottom+window.innerHeight*.18;
        const current=chapters.findLastIndex(el=>el.getBoundingClientRect().top<=edge);
        anchors.forEach((a,i)=>{
          if(i===Math.max(0,current))a.setAttribute('aria-current','location');
          else a.removeAttribute('aria-current');
        });
      };
      mark();addEventListener('scroll',mark,{passive:true});addEventListener('resize',mark);
    }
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
      const caption=link.closest('figure').querySelector('figcaption');
      const location = (caption?.querySelector('[data-caption]') || caption)?.textContent.trim();
      const medium = caption?.querySelector('[data-medium]')?.textContent;
      $('.viewer-base p').textContent = [(index+1)+' / '+links.length, location, medium].filter(Boolean).join(' · ');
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
      const q=new URLSearchParams();
      for(const key of ['from','view','slide','at','location','scopeFilter']) if(params.has(key)) q.set(key,params.get(key));
      back.href=project.dataset.id+'.html'+(q.size?'?'+q:'');
      back.textContent='Back to '+project.value;
    }
    const context=$('.service-context');
    const categories={"restaurant-construction": "Restaurant construction", "commercial-interiors": "Commercial & franchise interiors", "preconstruction": "Design & preconstruction", "project-management": "Project management", "residential-renovations": "Residential renovations"};
    const choice=params.get('service');
    let topic=context && Object.hasOwn(categories,choice)?categories[choice]:'';
    if(topic){
      context.hidden=false;
      context.querySelector('strong').textContent=topic;
      context.querySelector('button').onclick=()=>{
        context.hidden=true;topic='';
        const url=new URL(location.href);url.searchParams.delete('service');
        remember({},url.href);$('#name').focus();
      };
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
    form.addEventListener('formdata',e=>{
      if(ref)prepare(e.formData,ref.value);
      if(topic)e.formData.set(entries.idea,e.formData.get(entries.idea)+'\n\nService — '+topic);
    });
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
    appearance();setPosition();serviceMenu();home(params);portfolio(params);viewer();enquiry(params);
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
