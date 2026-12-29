// The two directories share the same disclosure, keyboard and photo behaviour.
// Their original top-level links always open the full pages.
(() => {
  const compact = matchMedia('(max-width:940px)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
  const closeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5"/></svg>';
  const pad = n => String(n).padStart(2,'0');
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const symbols = {
    commercial:'M3 10v11h18V10M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0ZM8 21v-6h5v6',
    residential:'M2 11 12 2l10 9M5 9v12h14V9m-9 12v-7h4v7',
    services:'M2 21 21 2v19ZM11 17l6-6v6ZM4 4l3 3M3 8l1 1M8 3l1 1',
    'restaurant-construction':'M2 16h20M4 19h16M3.5 16a8.5 8.5 0 0 1 17 0M12 7.5V4M10.5 4h3',
    'commercial-interiors':'M3 21V7l12-4v18M15 9h6v12M1.5 21h21M7 10h1m3 0h.5M7 14h1m3 0h.5M7 21v-3h4v3M18 13h.5m-.5 4h.5',
    preconstruction:'M12 2v2M9.8 6.3a2.2 2.2 0 1 1 4.4 0 2.2 2.2 0 1 1-4.4 0Zm1 2.1L5 21m8.2-12.6L19 21M3 12q9 8 18 0',
    'project-management':'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18m-13 5 2.5 2.5L16 13',
    'residential-renovations':'M1 12 11 3l10 9M4 10v11h16V11M9 21v-7h5v7m2-14V4h3v6',
    'field-notes':'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15M5 9l4 1m6 0 4-1M5 13l4 1m6 0 4-1'
  };
  const icon = id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[id]+'"/></svg>';
  let closeActive;
  mount(document.querySelector('.project-nav'),false);
  mount(document.querySelector('.svc'),true);

  function mount(nav,services) {
    if (!nav) return;
    const mast = nav.closest('.mast');
    const trigger = nav.querySelector('button[aria-controls]');
    const panel = document.getElementById(trigger.getAttribute('aria-controls'));
    const home = nav.querySelector('a');
    const title = services?'services':'projects';
    const openLabel = trigger.getAttribute('aria-label');
    const placeholder = services?'Search by service or trade':'Search by project or city';
    const groups = services?['services']:['commercial','residential'];
    const serviceLinks = [...panel.querySelectorAll('.svc-map a')];
    const team = panel.querySelector('.svc-photo img')?.getAttribute('src');
    const intro = services && {entry:{name:'Our services',location:'Dipesh & Manjil, founders',path:'services.html',preview:team,point:'50% 15%'}};
    panel.classList.add('pm-panel');
    let rows, pending, openTimer, leaveTimer, previewTimer, selected, pinned = false, sector = 'all';
    panel.innerHTML = `
      <div class="pm-page">
        <div class="pm-head">
          <button type="button" class="pm-back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>Menu</button>
          <div class="pm-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>
            <input type="search" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off" spellcheck="false" enterkeyhint="go">
            <button type="button" class="pm-clear" aria-label="Clear search" hidden>${closeIcon}</button>
          </div>
          <a class="pm-all" href="${services?'services.html':'projects#work'}">View all ${title} ${arrow}</a>
          <button type="button" class="pm-close" aria-label="Close ${title} menu">${closeIcon}</button>
        </div>
        ${services?'':`<div class="pm-filters" role="group" aria-label="Project type">
          <button type="button" data-sector="all" aria-pressed="true">All <span></span></button>
          <button type="button" data-sector="commercial" aria-pressed="false">Commercial <span></span></button>
          <button type="button" data-sector="residential" aria-pressed="false">Residential <span></span></button>
        </div>`}
        <div class="pm-result" role="status"></div>
        <div class="pm-index" hidden>
          ${groups.map(group=>`<section aria-label="${group==='services'?'Services':group+' projects'}">
            <div class="pm-label">${icon(group)} ${group} <span></span></div>
            <div class="pm-list"></div>
          </section>`).join('')}
        </div>
      </div>
      <a class="pm-view" tabindex="-1" href="projects" hidden>
        <span class="pm-art"></span>
        <span class="pm-number"></span>
        <span class="pm-info"><span class="pm-name"></span><span class="pm-place"></span></span>
        <span class="pm-go">${arrow}</span>
      </a>`;
    const $ = s => panel.querySelector(s);
    const search = $('.pm-search input'), clear = $('.pm-clear');
    const results = $('.pm-result'), index = $('.pm-index');
    const view = $('.pm-view'), art = $('.pm-art');
    const sections = [...index.children];
    const filters = [...panel.querySelectorAll('[data-sector]')];
    const sectionsByGroup = new Map(groups.map((g,i)=>[g,sections[i]]));
    const project = document.body.dataset.page;

    function photo(entry,src,lazy=false) {
      const img = new Image();
      if (lazy) img.loading = 'lazy';
      img.alt = '';
      img.decoding = 'async';
      img.style.objectPosition = entry.point || 'center';
      if (src===entry.preview && entry.large && entry.large!==src) img.srcset=src+' 1x, '+entry.large+' 2x';
      img.src = src;
      return img;
    }

    // A small sample on the phone menu invites visitors into the photo index.
    function addSamples() {
      const samples = document.createElement('span');
      samples.className = 'pm-samples';
      const choices = services
        ? ['restaurant-construction','project-management','field-notes'].map(slug=>rows.find(r=>r.entry.slug===slug))
        : [...rows.filter(r=>r.group==='commercial').slice(0,2),rows.find(r=>r.group==='residential')];
      for (const row of choices) {
        if (row?.entry.thumb) samples.append(photo(row.entry,row.entry.thumb,true));
      }
      if (samples.childElementCount) (trigger.querySelector('tn-press') || trigger).prepend(samples);
    }

    function preview(row) {
      clearTimeout(previewTimer);
      if (compact.matches || row===selected) return;
      selected?.link?.classList.remove('pm-active');
      selected = row;
      view.hidden = !row;
      if (!row) return;
      const {entry,link,number} = row;
      link?.classList.add('pm-active');
      view.href = entry.path;
      const label = entry.heading || entry.name;
      const name = $('.pm-name'), split = label.lastIndexOf(' ');
      const em = document.createElement('em');
      em.textContent = label.slice(split+1);
      name.replaceChildren(label.slice(0,split+1),em);
      $('.pm-place').textContent = entry.location || entry.kind || '';
      $('.pm-number').textContent = number ? pad(number)+' / '+pad(services?serviceLinks.length-1:rows.length) : '';
      const src = entry.preview || entry.cover;
      if (!src) { art.replaceChildren(); return; }
      const next = photo(entry,src);
      next.decode().then(()=>{
        if (selected !== row) return;
        // Crossfade over the last finished shot, even when browsing quickly.
        while (art.childElementCount>1) art.firstElementChild.remove();
        art.append(next);
      }).catch(()=>{
        if (selected!==row) return;
        if (team && src!==team) art.replaceChildren(photo({},team));
        else art.replaceChildren();
      });
    }

    function makeRow(entry,i) {
      const group = services?'services':entry.category==='residential'?'residential':'commercial';
      const item = services ? serviceLinks[i].cloneNode(false) : document.createElement('a');
      item.classList.add('pm-item');
      item.href = entry.path;
      if (entry.slug===project) item.setAttribute('aria-current','page');
      item.innerHTML = '<span class="pm-thumb"></span><span class="pm-copy"><span class="pm-title"></span><span class="pm-city"></span></span>';
      item.querySelector('.pm-title').textContent = entry.name;
      item.querySelector('.pm-city').textContent = services ? entry.detail : entry.location?.split(',')[0] || entry.kind || '';
      if (services) {
        item.insertAdjacentHTML('afterbegin',icon(entry.slug in symbols ? entry.slug : 'services'));
        item.insertAdjacentHTML('beforeend',arrow);
      }
      const words = normalize([entry.name,entry.location,entry.kind,entry.reference,entry.terms,entry.detail,entry.slug,group].filter(Boolean).join(' '));
      const row = {entry,group,link:item,number:entry.slug==='field-notes'?null:i+1,words,joined:words.replaceAll(' ','')};
      item.addEventListener('pointerenter',event=>{
        if (event.pointerType!=='mouse' || compact.matches) return;
        clearTimeout(previewTimer);
        previewTimer = setTimeout(()=>preview(row),60);
      });
      item.addEventListener('focus',()=>preview(row));
      sectionsByGroup.get(group).querySelector('.pm-list').append(item);
      return row;
    }

    function filter() {
      clear.hidden = !search.value;
      if (!rows) return;
      const query = normalize(search.value);
      const parts = query.split(' ');
      const matches = rows.filter(row=>parts.every(word=>row.words.includes(word)||row.joined.includes(word)));
      const list = sector==='all'?matches:matches.filter(row=>row.group===sector);
      const visible = new Set(list);
      for (const row of rows) {
        row.link.hidden = !visible.has(row);
        if (!row.link.hidden && compact.matches && !row.link.querySelector('img')) {
          const src = row.entry.tile || row.entry.cover;
          if (src) {
            const img = photo(row.entry,src,true);
            img.onerror=()=>img.remove();
            row.link.querySelector('.pm-thumb').append(img);
          }
        }
      }
      const counts = groups.map(g=>matches.filter(row=>row.group===g).length);
      sections.forEach((section,i)=>{
        section.hidden = !counts[i] || (sector!=='all' && groups[i]!==sector);
        const count = services?list.filter(row=>row.number).length:counts[i];
        section.querySelector('.pm-label span').textContent = pad(count);
        section.querySelector('.pm-label').hidden = !count;
      });
      filters.forEach((button,i)=>{
        button.setAttribute('aria-pressed',String(button.dataset.sector===sector));
        button.querySelector('span').textContent = i?counts[i-1]:matches.length;
      });
      index.hidden = !list.length;
      index.classList.toggle('pm-single',list.length===1);
      index.scrollTop = 0;
      results.classList.toggle('sr',!!list.length);
      results.textContent = list.length ? list.length+' '+(services?'result':'project')+(list.length===1?'':'s') :
        services ? 'No matches. Try another service or trade.' :
        matches.length ? 'Select All to see matching projects.' :
        rows.length ? 'No matches. Try another name or city.' : 'No projects available.';
      preview((!query && (list.find(row=>row.entry.slug===project) || intro)) || list[0]);
    }

    function prepare() {
      if (pending) return;
      if (services) {
        // The original service links still work when the extra photo data is offline.
        pending = fetch('service-menu.json?v=2',{cache:'no-cache'})
          .then(response=>response.ok?response.json():[])
          .catch(()=>[])
          .then(data=>{
            const extras = new Map(Array.isArray(data)?data.filter(d=>d?.slug).map(d=>[d.slug,d]):[]);
            rows = serviceLinks.map((anchor,i)=>{
              const path = anchor.getAttribute('href'), slug = path.replace(/\.html$/,'');
              const note = slug==='field-notes';
              const details = extras.get(slug);
              const entry = {slug,path,name:anchor.textContent.trim(),
                preview:team,...(note && {tile:team,thumb:team,point:'50% 18%'}),
                detail:note?'Guides for planning your build':'',location:note?'From the Terranode team':'',
                ...details};
              return makeRow(entry,i);
            });
            addSamples();
            if (!panel.hidden) filter();
          });
        return;
      }
      pending = fetch('portfolio-index.json?v=5',{cache:'no-cache'})
        .then(response=>{
          if (!response.ok) throw Error('Project index unavailable');
          return response.json();
        }).then(data=>{
          if (!Array.isArray(data) || data.some(d=>!d.name || !/^[a-z0-9-]+$/.test(d.path))) throw Error('Invalid project index');
          rows = data.map(makeRow);
          addSamples();
          if (!panel.hidden) filter();
        }).catch(()=>{
          pending = null;
          results.textContent = 'Use “View all projects” to browse the collection.';
        });
    }

    function hide(focus=false) {
      clearTimeout(openTimer);
      clearTimeout(leaveTimer);
      clearTimeout(previewTimer);
      if (panel.hidden) return;
      panel.hidden = true;
      nav.classList.remove('pm-open');
      trigger.setAttribute('aria-expanded','false');
      trigger.setAttribute('aria-label',openLabel);
      if (closeActive===hide) closeActive=null;
      pinned = false;
      if (focus) trigger.focus({preventScroll:true});
    }
    function show(pin) {
      clearTimeout(openTimer);
      clearTimeout(leaveTimer);
      pinned = pin;
      if (panel.hidden) {
        closeActive?.();
        closeActive=hide;
        search.value = '';
        sector = 'all';
        panel.hidden = false;
        nav.classList.add('pm-open');
        trigger.setAttribute('aria-expanded','true');
        trigger.setAttribute('aria-label','Close '+title);
        if(!rows) results.textContent='Loading '+title+'…';
        prepare();
        filter();
      }
      if (compact.matches) {
        nav.parentElement.scrollTop = 0;
        $('.pm-back').focus({preventScroll:true});
      }
    }

    trigger.hidden = false;
    trigger.addEventListener('click',()=>panel.hidden ? show(true) : hide());
    $('.pm-back').onclick = $('.pm-close').onclick = ()=>hide(true);
    // Reuse the collection's in-page shortcut to clear any archive filters.
    if (!services) $('.pm-all').addEventListener('click',event=>{
      if (project!=='work' || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const browse=document.querySelector('.pf-browse');
      hide();
      if (browse) { event.preventDefault(); browse.click(); }
    });
    search.addEventListener('input',filter);
    clear.onclick = ()=>{search.value='';filter();search.focus()};
    for (const button of filters) button.addEventListener('click',()=>{sector=button.dataset.sector;filter()});
    mast.querySelector('.menu')?.addEventListener('click',()=>{
      if (compact.matches && mast.classList.contains('open')) prepare();
    });
    nav.addEventListener('pointerenter',event=>{
      clearTimeout(leaveTimer);
      if (compact.matches || !fine.matches || event.pointerType!=='mouse' || !panel.hidden) return;
      prepare();
      openTimer = setTimeout(()=>show(false),125);
    });
    nav.addEventListener('pointerleave',()=>{
      clearTimeout(openTimer);
      if (!pinned && !compact.matches) leaveTimer=setTimeout(()=>hide(),270);
    });
    panel.addEventListener('pointerdown',()=>{pinned=true});
    nav.addEventListener('focusin',event=>{
      if (!compact.matches) prepare();
      if (panel.contains(event.target)) pinned=true;
    });
    nav.addEventListener('keydown',event=>{
      if (event.key==='ArrowDown' && (event.target===home || event.target===trigger)) {
        event.preventDefault();show(true);
        if (!compact.matches) search.focus();
      }
      if (event.target===search && !event.isComposing) {
        const first=index.querySelector('.pm-item:not([hidden])');
        if (event.key==='ArrowDown' && first) {event.preventDefault();first.focus()}
        if (event.key==='Enter' && first) {event.preventDefault();first.click()}
      }
    });
    document.addEventListener('keydown',event=>{
      if (event.key!=='Escape'||panel.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      hide(true);
    },true);
    const outside = event=>{if (!nav.contains(event.target)) hide()};
    document.addEventListener('click',outside);
    document.addEventListener('focusin',outside);
    mast.addEventListener('navclose',()=>hide());
    compact.addEventListener('change',()=>hide());
    window.addEventListener('pageshow',()=>hide());
  }
})();
