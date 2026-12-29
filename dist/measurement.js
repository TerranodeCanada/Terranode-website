/* Optional analytics for public pages. No tag before the visitor opts in. */
(() => {
  'use strict';
  const origins = ['https://terranode.ca', 'https://www.terranode.ca'];
  const id = 'G-RRY74NCLXF';
  const page = document.body.dataset.page;
  if (!origins.includes(location.origin) || !/^[a-z0-9-]+$/.test(page) || page === 'team' ||
      window.top !== window || document.getElementById('measurement-choice')) return;
  const foot = document.querySelector('.footline');
  if (!foot || navigator.globalPrivacyControl === true) return;
  const storageKey = 'terranode.analytics.v1';
  let consent = '', loaded = false, started = false;
  try { consent = localStorage.getItem(storageKey) || ''; } catch {}
  const choice = document.createElement('aside');
  choice.id = 'measurement-choice';
  choice.setAttribute('aria-label','Optional analytics');
  choice.innerHTML = '<p>May we use Google Analytics cookies to measure visits and enquiry starts? Form answers stay out of Analytics.</p><div><button type="button" value="no">No thanks</button><button type="button" value="yes">Allow analytics</button></div>';
  const settings = document.createElement('button');
  settings.type='button';
  settings.textContent='Cookie choices';
  settings.setAttribute('aria-controls',choice.id);
  foot.append(settings);
  foot.before(choice);
  function show(open) {
    choice.hidden=!open;
    settings.setAttribute('aria-expanded', String(open));
  }
  function tag() { window.dataLayer.push(arguments); }
  function enable() {
    if (loaded) return;
    loaded=true;
    window.dataLayer=window.dataLayer||[];
    window['ga-disable-'+id]=false;
    const canonical=document.querySelector('link[rel=canonical]')?.href;
    const path=canonical ? new URL(canonical).pathname : page==='index'?'/':'/'+page+'.html';
    let referrer='';
    try { const u=new URL(document.referrer); if(/^https?:$/.test(u.protocol)) referrer=u.origin+'/'; } catch {}
    tag('consent','default',{ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied', analytics_storage:'granted'});
    tag('js',new Date());
    tag('config',id,{allow_google_signals:false,allow_ad_personalization_signals:false,
      page_location:location.origin+path,page_title:document.title,page_referrer:referrer,cookie_expires:15552000});
    const script=document.createElement('script');
    script.async=true;
    script.referrerPolicy='no-referrer';
    script.src='https://www.googletagmanager.com/gtag/js?id='+id;
    document.head.append(script);
  }
  function disable() {
    window['ga-disable-'+id]=true;
    for (const cookie of document.cookie.split(';')) {
      const name=cookie.split('=')[0].trim();
      if (/^_ga(?:_[A-Z0-9]+)?$/.test(name)) {
        for (const domain of ['', '; Domain=terranode.ca']) document.cookie=name+'=; Max-Age=0; Path=/'+domain;
      }
    }
    if(loaded) location.reload();
  }
  settings.addEventListener('click',()=>{
    show(true);
    choice.querySelector('button').focus();
    choice.scrollIntoView({block:'nearest'});
  });
  choice.addEventListener('click',event=>{
    if(!['yes','no'].includes(event.target.value)) return;
    consent=event.target.value;
    try {localStorage.setItem(storageKey,consent);} catch {}
    show(false);
    if (consent==='yes') enable();
    else disable();
    settings.focus({preventScroll:true});
  });
  window.addEventListener('storage',event=>{
    if(event.key!==storageKey) return;
    consent=event.newValue||'';
    show(!consent);
    if(consent==='yes') enable(); else disable();
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted)try{if(localStorage.getItem(storageKey)!==consent)location.reload();}catch{}
  });
  // The form lives on the portal. Count intent once per page, never a completed lead.
  // Only the event name is sent. The destination, project and query stay out of the event.
  let clicked=false;
  document.addEventListener('click',event=>{
    if(consent!=='yes'||clicked||!event.isTrusted||event.defaultPrevented) return;
    const link=event.target.closest?.('a[href]');
    if(!link || link.origin!=='https://portal.terranode.ca' || link.pathname!=='/connect')return;
    if(new URL(link.href).searchParams.get('call')!=='1')return;
    clicked=true;
    tag('event','request_call_click',{send_to:id});
  });
  if(page==='start')document.querySelector('form.enquiry')?.addEventListener('input',event=>{
    if(consent!=='yes'||started||!event.isTrusted) return;
    started=true;
    tag('event','enquiry_start',{send_to:id});
  });
  // Keep the opening photograph unobstructed and the preference available in the footer.
  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window && !consent) {
    show(false);
    const observer=new IntersectionObserver(([entry])=>{
      if (!consent) show(!entry.isIntersecting);
      else observer.disconnect();
    });
    observer.observe(hero);
  } else show(!consent);
  if(consent==='yes')enable();
})();
