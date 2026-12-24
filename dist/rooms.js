/* Progressive enhancements for Terranode’s static pages. */
(() => {
  'use strict';
  const entries = {type:'entry.677959212', city:'entry.1343677549', idea:'entry.442279960', timing:'entry.1714427625'};
  const filterFor = (value,choices) => choices.includes(value) ? value : 'all';
  const pageFor = (id,choices) => choices.find(p=>p.dataset.id === (id==='oshawa-residence'?'oshawa-residential-study':id) || (id && p.dataset.path === id));
  const isValid = field => field.disabled || (field.validity.valid &&
    (!field.required || Boolean(field.value.trim())) &&
    (field.type!=='tel' || !field.value.trim() || field.value.replace(/\D/g,'').length >= 7));
  function prepare(data,ref='') {
    for(const [key,fallback] of [[entries.type,'Other / not sure'],[entries.city,'Not provided'],[entries.timing,'Flexible / not sure']]){
      if(!data.get(key)?.trim()) data.set(key,fallback);
    }
    if(ref.trim()) data.set(entries.idea, data.get(entries.idea).trim()+'\n\nProject reference — '+ref.trim());
    return data;
  }
  if(typeof module!=='undefined') module.exports={prepare,filterFor,pageFor,isValid};
  if(typeof document==='undefined') return;
  if(['https://terranode.ca','https://www.terranode.ca'].includes(location.origin))
    import('./node-navigation.js').catch(()=>{});
  const $ = s=>document.querySelector(s);
  const all = s=>Array.from(document.querySelectorAll(s));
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
  const themeKey='terranode.appearance';
  function savedTheme(fallback='system') {
    try {
      const saved=localStorage.getItem(themeKey)||localStorage.getItem('tn-theme');
      return saved==='light' || saved==='dark' ? saved : 'system';
    } catch { return fallback; }
  }
  const lightSwitches=all('.wall-switch,.node-switch,.stamp');
  let theme=savedTheme();
  function appearance(choice){
    if(choice){theme=choice;try{localStorage.setItem(themeKey,choice)}catch{}}
    let mode=theme==='system'?(prefers.matches?'dark':'light'):theme;
    root.dataset.theme=mode;
    lightSwitches.forEach(button=>{
      button.setAttribute('aria-checked',mode==='dark');
      button.title=mode==='dark'?'Switch to day':'Switch to night';
    });
    $('.system')?.setAttribute('aria-pressed',theme==='system');
    const tag=$('[name=theme-color]');if(tag)tag.content=mode==='dark'?'#26352f':'#d8c8b5';
  }
  // Reveal the new surface from the switch that was pressed. Never leave a
  // still image over the page when someone starts scrolling or taps again.
  let shift;
  function switchLight(event){
    const next=root.dataset.theme==='dark'?'light':'dark';
    if(!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches){
      appearance(next);
      return;
    }
    root.dataset.lightFrom=event.currentTarget.matches('.wall-switch')?'right':'left';
    const transition=shift=document.startViewTransition(()=>appearance(next));
    // Skipping before capture rejects ready, but still applies the choice.
    transition.ready.catch(()=>{});
    const stop=()=>transition.skipTransition();
    const events=['scroll','pointerdown','keydown','resize','pagehide'];
    events.forEach(type=>window.addEventListener(type,stop,{passive:true}));
    function cleanup(){
      events.forEach(type=>window.removeEventListener(type,stop));
      if(shift===transition){
        delete root.dataset.lightFrom;
        shift=null;
      }
    }
    transition.finished.then(cleanup,cleanup);
  }
  prefers.addEventListener?.('change',()=>appearance());
  window.addEventListener('storage', event=>{
    if(event.key===themeKey || event.key===null) {
      theme=savedTheme(theme);
      appearance();
    }
  });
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
  function loadPhoto(img) {
    if(!img?.dataset.waitSrc) return;
    img.loading='eager';
    img.srcset=img.dataset.waitSrcset;
    img.src=img.dataset.waitSrc;
    delete img.dataset.waitSrc;
    delete img.dataset.waitSrcset;
  }
  function home(params){
    if(!$('.hero'))return;
    const shots=all('.slide'),caps=all('.location a');
    if(!shots.length) return;
    // Wait for the light-panel module to insert its third, illustrated layer.
    function observePhotos(){
      const reveal=block=>block.querySelectorAll('img[data-deferred]').forEach(img=>{
        loadPhoto(img);
        img.hidden=false;
        delete img.dataset.deferred;
      });
      const blocks=all('#approach,#selected,#residential');
      if(!('IntersectionObserver' in window))return blocks.forEach(reveal);
      const observer=new IntersectionObserver(entries=>{
        for(const entry of entries)if(entry.isIntersecting){
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      },{rootMargin:'420px 0px'});
      blocks.forEach(block=>observer.observe(block));
      addEventListener('beforeprint',()=>blocks.forEach(reveal),{once:true});
    }
    if(document.readyState==='complete')observePhotos();
    else document.addEventListener('DOMContentLoaded',observePhotos,{once:true});
    const key=params.get('counter');
    let idx=Math.max(0,shots.findIndex(s=>s.dataset.counter===key));
    const advance=n=>{
      idx=(idx+n+shots.length)%shots.length;
      const img=shots[idx];
      loadPhoto(img);
      shots.forEach((s,i)=>{s.classList.toggle('active',i===idx);s.setAttribute('aria-hidden',i!==idx);caps[i].hidden=i!==idx});
      $('.counter span').textContent=String(idx+1).padStart(2,'0');
      $('.counter').style.setProperty('--share',(100/shots.length)+'%');
      $('.counter').style.setProperty('--progress',idx*100+'%');
      if(n) $('.hero').dispatchEvent(new CustomEvent('roomturn',{detail:{to:img,n}}));
    };
    advance(0);
    all('[data-slide]').forEach(b=>b.onclick=()=>advance(+b.dataset.slide));
    $('.slide-nav').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowLeft'?-1:1)}};
    swipe($('.hero'),advance);
    all('[data-slide]').forEach(b=>b.hidden=shots.length<2);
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
      const frame=$('.full-frame');
      photo.src=link.href;
      // Never blank a loaded frame while decoding the next image.
      const display=()=>{
        if(links[index]!==link)return;
        frame.replaceChildren(photo);
        const caption=link.closest('figure').querySelector('figcaption');
        const location = (caption?.querySelector('[data-caption]') || caption)?.textContent.trim();
        const medium = caption?.querySelector('[data-medium]')?.textContent;
        $('.viewer-base p').textContent = [(index+1)+' / '+links.length, location, medium].filter(Boolean).join(' · ');
        if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
          photo.animate?.([{opacity:.6},{opacity:1}],{duration:180});
      };
      if(frame.firstChild && photo.decode) photo.decode().then(display,display);
      else display();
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
    dialog.addEventListener('close',()=>{index=-1;opener?.focus({preventScroll:true});$('.full-frame').replaceChildren()});
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
    for(const b of dialog.querySelectorAll('[data-step]')){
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
      back.href=project.dataset.path || project.dataset.id;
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
    const method=$('#contact-method'), phone=$('#contact-phone'), time=$('#call-time');
    if(method&&phone){
      const requested=params.get('call')==='1';
      const title=$('#contact-title'), intro=$('.welcome-note');
      const heading=title.innerHTML, note=intro.textContent;
      if(requested){
        document.body.classList.add('callback');
        method.value='Phone';
        const message=$('#idea').closest('.field');
        message.before(method.closest('.field-row'),$('#call-window'));
        if(!ref.value)form.querySelector('summary').after($('#inspiration'));
        $('#idea').rows=2;
      }
      const update=()=>{
        const call=method.value==='Phone';
        phone.required=call;
        $('label[for=contact-phone] span').textContent=call?'Required':'Optional';
        $('#call-window').hidden=!call;
        if(!call)clear(phone);
        if(!requested)return;
        phone.disabled=!call;
        phone.closest('.field').hidden=!call;
        title.innerHTML=call?'Request <em>a call.</em>':heading;
        intro.textContent=call?'Tell us a little about your project. Dipesh or Manjil will confirm a time with you.':note;
        form.querySelector('.action').textContent=call?'Request a call':'Send enquiry';
      };
      method.addEventListener('change',update);
      update();
    }
    // The published change form has two combined answers. Keep its native
    // fallback and enhance only where the formdata event can join them.
    const reply=$('#change-contact'), alternative=$('#change-phone');
    const split=reply && 'FormDataEvent' in window;
    if(split){
      $('#change-company').closest('.field').hidden=false;
      alternative.closest('.field').hidden=$('#reply-help').hidden=false;
      reply.type='email';
      reply.required=false;
      reply.setAttribute('aria-describedby','reply-help');
      $('label[for=change-contact]').textContent='Email address';
    }
    const needsContact=()=>split && !reply.value.trim() && !alternative.value.trim();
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
        if(split && input===alternative && isValid(reply) && !needsContact())clear(reply);
      });
    });
    function clear(input){
      document.getElementById(input.id+'-error')?.remove();
      const others=(input.getAttribute('aria-describedby')||'').split(' ').filter(id=>id!==input.id+'-error').join(' ');
      if(others) input.setAttribute('aria-describedby',others);
      else input.removeAttribute('aria-describedby');
      input.removeAttribute('aria-invalid');
    }
    function error(input){
      clear(input);
      const msg=document.createElement('p');
      msg.id=input.id+'-error';
      msg.className='error';
      msg.textContent=input===reply && needsContact()?'Enter an email address or a phone number.':
        input.type==='tel'?'Enter a phone number with at least seven digits.':
        input.type==='checkbox'?'Please confirm your consent to continue.':
        input.type==='email'?'Enter a reply email such as name@example.com.':
        input.type==='url'?'Enter a full web address including https://.':
        input.tagName==='SELECT'?'Please select an option.':'Please complete this field.';
      (input.closest('label') || input).insertAdjacentElement('afterend',msg);
      input.setAttribute('aria-describedby',[input.getAttribute('aria-describedby'),msg.id].filter(Boolean).join(' '));
      input.setAttribute('aria-invalid','true');
      const details=input.closest('details');
      if(details)details.open=true;
    }
    form.addEventListener('formdata',e=>{
      if(split){
        const join=(a,b)=>[a.value.trim(), b.value.trim()].filter(Boolean).join(' / ');
        const name=$('#change-name');
        e.formData.set(name.name,join(name,$('#change-company')));
        e.formData.set(reply.name,join(reply,alternative));
      }
      if(ref)prepare(e.formData,ref.value);
      if(method?.value==='Phone'){
        const preference=time.value.trim();
        const line=preference?'Preferred call time — '+preference:'Call requested';
        e.formData.set(entries.idea,e.formData.get(entries.idea)+'\n\n'+line);
      }
      if(topic)e.formData.set(entries.idea,e.formData.get(entries.idea)+'\n\nService — '+topic);
    });
    form.addEventListener('submit',e=>{
      const bad=fields.filter(field=>!isValid(field));
      if(needsContact())bad.push(reply);
      if(bad.length){
        e.preventDefault();
        bad.forEach(error);
        receipt.textContent='Check the highlighted fields and try again.';
        receipt.setAttribute('data-error','');
        bad[0].focus();
        return;
      }
      if(!navigator.onLine){
        e.preventDefault();
        announce('You appear to be offline. Your details are still here. Reconnect and try again.',true);
        return;
      }
      announce('Check the Google Forms tab for confirmation. If it did not open, allow pop-ups and try again. Your details are still here.',false);
    });
    form.noValidate=true;
  }
  // A single-use handoff keeps the return position in this tab. Bookmarks,
  // copied links and new tabs always get an independent project address.
  const visitKey='terranode.projects.visit';
  function passVisit(event,visit){
    if(event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    const target=new URL(event.currentTarget.href);
    if(target.origin!==location.origin || !visit)return;
    try{
      sessionStorage.setItem(visitKey,JSON.stringify({to:target.pathname+target.search, time:Date.now(),visit}));
    }catch{}
  }
  function takeVisit(){
    try{
      const pending=JSON.parse(sessionStorage.getItem(visitKey));
      sessionStorage.removeItem(visitKey);
      if(pending?.to===location.pathname+location.search && Date.now()-pending.time<60000)return pending.visit;
    }catch{}
    return history.state?.visit;
  }
  function enhance(path){
    const {searchParams:params,hash}=new URL(path,'https://terranode.ca/');
    const button=$('.menu');
    button.onclick=()=>menu(button.getAttribute('aria-expanded')!=='true');
    lightSwitches.forEach(b=>{b.onclick=switchLight;b.hidden=false});
    $('.system').onclick=()=>appearance('system');
    appearance();setPosition();serviceMenu();home(params);viewer();enquiry(params);
    const id=document.body.dataset.page;
    const project=document.body.classList.contains('project');
    let visit=takeVisit();
    if((project || id==='start') && params.has('from')){
      visit={filter:params.get('from'),view:params.get('view'),slide:params.get('slide'),
        top:params.get('at'),location:params.get('location'),service:params.get('scopeFilter')};
      for(const key of ['from','view','slide','at','location','scopeFilter'])params.delete(key);
    }
    if(project || id==='work' || (id==='start' && visit)){
      const next=(project || id==='work') ? location.pathname.replace(/\.html$/,'') : location.pathname;
      remember({visit},next+(params.size?'?'+params:'')+hash);
    }
    if(visit && (project || id==='start')){
      for(const link of all('.further a,.return,.all-work,main a[href="projects#work"],.back-project,a[href^="start.html?project="]')){
        link.addEventListener('click',event=>passVisit(event,visit));
      }
    }
    if(id==='work' || (project && visit)){
      import('./portfolio.js?v=5').then(({portfolio})=>portfolio(params,{$,all,remember,loadPhoto,filterFor,visit,passVisit}))
        .catch(error=>{
          console.warn('Using the standard project gallery.',error);
          document.querySelector('.archive-controls')?.setAttribute('hidden','');
        });
    }
    if(id==='start'&&hash){
      const alias={'#project-type':'type','#project-location':'where','#project-idea':'idea','#contact-name':'name','#contact-email':'reply','#project-timing':'when'};
      const el=document.getElementById(alias[hash]||hash.slice(1));
      if(el){const d=el.closest('details');if(d)d.open=true;el.focus()}
    }
    if((id==='index'||id==='about')&&hash){
      let url;
      if(['#spaces','#spaces-title','#services','#film-title','#entrance-film'].includes(hash))url='services.html'+(hash==='#services'?'':hash);
      if(id==='index'){
        if(['#work','#work-title'].includes(hash))url='projects';
        if(['#about','#about-title','#dipesh-name','#manjil-name'].includes(hash))url='about.html'+(hash==='#about-title'?'':hash);
        if(hash==='#welcome-title')url='index.html#approach';
      }
      if(url)location.replace(url);
    }
  }
  // The project-to-project photo transition has no counterpart on Home.
  const story=$('style[data-jv-transition],style[data-node-transition]');
  if(story) $('.home-link').addEventListener('click',event=>{
    if(!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)
      story.media='not all';
  });
  enhance(location.href);
  window.addEventListener('pageshow',e=>{
    if(e.persisted){
      if(story)story.media='';
      theme=savedTheme(theme);
      appearance();
    }
    menu(false);setPosition();
  });
})();
