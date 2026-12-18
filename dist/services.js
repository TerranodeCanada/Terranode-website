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

  const directory = document.querySelector('.directory');
  if (directory) {
    const views = items(directory,'.directory-view');
    const links = items(directory,'[data-preview]');
    const controls = directory.querySelector('.entry-controls');
    const announcement = directory.querySelector('[role=status]');
    const highlight = frame => {
      for (const link of links) {
        const selected = link.dataset.preview === frame.dataset.view;
        link.classList.toggle('selected', selected);
        if (selected && controls.contains(document.activeElement)) {
          announcement.textContent = link.dataset.preview.replaceAll('-', ' ') + ', ' + frame.querySelector('img').alt;
        }
      }
    };
    const show = display(views,highlight);
    let at = 0;
    let timer;
    function choose(index) {
      clearTimeout(timer);
      if (!views.length || index < 0) return;
      at = index % views.length;
      show(views[at]);
    }
    if (views.length) {
      views[0].hidden = false;
      highlight(views[0]);
    }
    controls.hidden = views.length < 2;
    for (const link of links) {
      const select = () => choose(views.findIndex(v=>v.dataset.view===link.dataset.preview));
      link.addEventListener('focus',select);
      link.addEventListener('pointerenter',event=>{
        if (event.pointerType !== 'touch') timer = setTimeout(select,65);
      });
      link.addEventListener('pointerleave',()=>clearTimeout(timer));
    }
    items(controls,'button').forEach(button => button.addEventListener('click',()=>{
      choose(at+views.length+Number(button.dataset.step));
    }));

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
      ['builder','construction'], ['renovator','renovation'], ['carpenter','carpentry']
    ]);
    const results = items(list,'.service-line').map(row=>({
      row, words:simplify(row.textContent+' '+row.dataset.terms+' Ontario GTA Greater Toronto Area')
    }));
    function search() {
      const query = simplify(field.value);
      const terms = query.split(' ').map(w=>w.length>4?w.replace(/s$/,''):w)
        .map(word=>aliases.get(word)||word);
      let count=0;
      for (const {row,words} of results) {
        row.hidden = !terms.every(word=>words.includes(word));
        if (!row.hidden) count++;
      }
      list.classList.toggle('filtered',!!query);
      clear.hidden = !field.value;
      empty.hidden = count!==0;
      status.textContent = query ? (count ? count+' matching service'+(count===1?'':'s') : 'No matching services.') : '';
    }
    field.addEventListener('input',search);
    clear.addEventListener('click',()=>{field.value='';search();field.focus()});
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
