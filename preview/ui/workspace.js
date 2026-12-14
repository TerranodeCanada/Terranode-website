(() => {
  'use strict';
  /* STUDIO_ADAPTER */
  const studio=typeof createStudio==='function'?createStudio():null;
  const siteBase=studio?studio.site:'/';
  const app=document.getElementById('workspace');
  const dialog=document.getElementById('editor-dialog');
  const notices=document.getElementById('notices');
  const icons={
    today:'M3 11 12 3l9 8v9h-6v-6H9v6H3z', inbox:'M3 5h18v14H3z M3 12h5l2 3h4l2-3h5',
    projects:'M3 7h8l2 2h8v11H3z M3 7V4h7l2 3h8', insights:'M3 3v17h19 M7 16v-4 M12 16V8 M17 16V4',
    contacts:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M18 4a4 4 0 0 1 0 7 M21 21v-2a4 4 0 0 0-3-4',
    ops:'M7 3h10v3H7z M7 5H4v16h16V5h-3 M8 11h8 M8 16h8',
    receipts:'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2z M8 10h8 M8 14h6',
    plus:'M12 5v14 M5 12h14',photo:'M3 5h18v14H3z M3 16l6-5 4 4 3-2 5 4 M15 9h.01',
    arrow:'M5 12h14m-6-6 6 6-6 6', external:'M6 18 18 6 M8 6h10v10',
    sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon:'M20.5 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
    menu:'M4 6h16 M4 12h16 M4 18h16',close:'m6 6 12 12 M18 6 6 18',
    edit:'m4 20 5-1L20 8l-4-4L5 15z M14 6l4 4', clock:'M12 6v6l4 2 M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0z',
    upload:'M12 15V3 M7 8l5-5 5 5 M4 15v5h16v-5',up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',
    check:'m5 12 4 4 10-10',back:'M19 12H5m6-6-6 6 6 6',warning:'M12 3 2 21h20z M12 9v5m0 3h.01'
  };
  const labels={today:'Today',enquiries:'Enquiries',projects:'Projects',insights:'Marketing & Insights',
    contacts:'Contacts',operations:'Operations',receipts:'Receipts',project:'Projects',record:'Enquiries'};
  const kinds={enquiry:'Project enquiry',change:'Change request',trade:'Trade partner'};
  const placements={hero:'Homepage opening',selected:'Selected projects',residential:'Residential feature',archive:'Portfolio only'};
  const categories={restaurants:'Restaurant or commercial',residential:'Residential'};
  const states=['Draft','Ready for review','Approved','Published'];
  const svg=key=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
  const esc=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
  const terms=value=>String(value||'').toLowerCase();
  const matches=(haystack,query)=>terms(haystack).includes(terms(query).trim());
  const selector=key=>document.getElementById(key);
  const slugify=value=>value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);
  const short=value=>String(value||'').slice(0,100);
  const stamp=value=>value?new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Toronto'}).format(new Date(value)):'—';
  const dayStamp=value=>value?new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',timeZone:'America/Toronto'}).format(new Date(value)):'';
  const initials=name=>esc(String(name||'TN').split(/\s+/).map(x=>x.charAt(0)).slice(0,2).join('').toUpperCase());
  const link=(href,text,icon='arrow',style='')=>`<a class="button ${style}" href="${esc(href)}">${esc(text)}${icon?svg(icon):''}</a>`;
  const button=(text,action,icon='',style='',more='')=>`<button type="button" class="button ${style}" data-action="${action}" ${more}>${icon?svg(icon):''}${esc(text)}</button>`;
  const badge=(value,theme='')=>`<span class="badge ${theme}"><i class="dot" aria-hidden="true"></i>${esc(value)}</span>`;
  const projectBadge=s=>badge(s,s==='Published'?'ok':['Approved','Ready for review'].includes(s)?'warn':'');
  const input=(label,id,value,attrs='')=>`<label for="${id}">${label}<input id="${id}" name="${id}" value="${esc(value)}" ${attrs}></label>`;
  const text=(label,id,value,attrs='')=>`<label for="${id}" class="full">${label}<textarea id="${id}" name="${id}" ${attrs}>${esc(value)}</textarea></label>`;
  const select=(label,id,values,active)=>`<label for="${id}">${label}<select id="${id}" name="${id}">${Object.entries(values).map(([value,label])=>`<option value="${esc(value)}"${value===active?' selected':''}>${esc(label)}</option>`).join('')}</select></label>`;
  const empty=message=>`<p class="empty">${esc(message)}</p>`;
  const actionFooter=(status,submit)=>`<div class="form-footer"><p class="minor">${esc(status)}</p><button class="button primary">${esc(submit)}${svg('check')}</button></div>`;
  const head=(title,intro,actions='',extra='')=>`<header class="page-heading ${extra}"><div>${title}<p class="intro">${intro}</p></div>${actions?' <div class="head-actions flex">'+actions+'</div>':''}</header>`;
  const panel=(title,body,tail='',className='')=>`<section class="sheet ${className}"><header class="sheet-head"><h2>${title}</h2>${tail}</header>${body}</section>`;
  const forPage=()=>{const [page,key,tab]=location.hash.slice(1).split('?')[0].split('/');return {page:labels[page]?page:'today',key:key||'',tab:tab||'details'};};
  const active=()=>forPage().page;
  const table=(headers,rows)=>`<div class="table-wrap"><table><thead><tr>${headers.map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  let data,selectedPhoto={},reportDays=30,sidebar=false;
  const filters={enquiries:{q:'',status:'all',owner:'all'},projects:{q:'',status:'all'},contacts:{q:''}};
  let queues={},uploadBusy=false;
  let viewMode='light';
  let uploadTarget='';
  try{viewMode=localStorage.getItem('terranode.appearance')||'light';}catch{}
  function applyTheme(choice) {
    viewMode=choice;
    const dark=choice==='dark'||choice==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.mode=dark?'dark':'light';
  }
  applyTheme(viewMode);
  function photoURL(photo,max=860) {
    if(!photo)return '';
    const file=(photo.variants.find(item=>item.width>=max)||photo.variants.at(-1)).file;
    if(studio)return studio.image(file);
    return file.startsWith('assets/published/') ? '/api/media/thumbnail/'+file.split('/').at(-1):'/'+file;
  }
  function coverFor(project) {return project?.photos.find(photo=>photo.id===project.coverId)||project?.photos[0];}
  const photoImage=(photo,max=860,alt=photo?.alt??'')=>photo?`<img src="${photoURL(photo,max)}" alt="${esc(alt)}" width="${photo.originalWidth}" height="${photo.originalHeight}" loading="lazy" style="object-position:${photo.desktop[0]}% ${photo.desktop[1]}%">`:'';
  function rowLink(record) {
    return `<a class="row enquiry-row" href="#record/${record.id}"><span class="person" aria-hidden="true">${initials(record.input.fullName)}</span>
      <span class="row-text"><span class="row-title">${esc(record.input.fullName)}</span><span class="minor">${esc(record.input.reference||record.input.location||kinds[record.kind])}</span></span>
      <span class="row-meta">${badge(record.status,record.status==='New'?'new':'')}
      <time class="minor" datetime="${esc(record.receivedAt)}">${dayStamp(record.receivedAt)}</time></span>${svg('arrow')}</a>`;
  }
  function side(page) {
    const nav=(key,icon)=>`<a href="#${key}" ${key===page||key==='projects'&&page==='project'||key==='enquiries'&&page==='record'?'aria-current="page"':''}>
      ${svg(icon)}${labels[key]}${key==='enquiries'&&data.records.some(item=>item.status==='New')?`<span class="count">${data.records.filter(item=>item.status==='New').length}</span>`:''}</a>`;
    return `<aside class="sidebar" id="staff-navigation" ${sidebar?'data-open':''}>
      <a href="#today" class="brand" aria-label="Terranode Workspace home"><img class="mark" src="${siteBase}terranode-logo-reverse.svg" width="218" height="53" alt="Terranode"></a>
      <p class="side-label">Team Workspace</p><nav aria-label="Workspace navigation">
      ${nav('today','today')}${nav('enquiries','inbox')}${nav('projects','projects')}${nav('insights','insights')}
      <span class="nav-break">Operations</span>${nav('contacts','contacts')}${nav('operations','ops')}${nav('receipts','receipts')}</nav>
      ${studio?'<div class="sidebar-foot"><span class="sidebar-status"><i class="dot"></i> Google Workspace</span></div>':`<form class="sidebar-foot" action="/workspace/sign-out" method="post"><span class="sidebar-status"><i class="dot"></i> Owner review</span><button>Sign out</button></form>`}
    </aside>`;
  }
  function today() {
    const fresh=data.records.filter(record=>record.status==='New');
    const drafts=data.projects.filter(project=>project.stage!=='Published');
    const followups=data.records.filter(record=>record.status!=='Closed'&&record.due&&record.due<=data.today);
    const feature=data.liveProjects.filter(project=>project.placement==='hero').sort((a,b)=>a.rank-b.rank)[0]||data.liveProjects[0];
    const metrics=[
      ['New enquiries',fresh.length,'Waiting for a first review','#enquiries','inbox'],
      ['Follow-ups due',followups.length,'Due today or earlier','#enquiries?due','clock'],
      ['Project drafts',drafts.length,'Ready for your next edit','#projects','projects']
    ];
    const cards=metrics.map(([title,value,note,url,icon])=>`<a class="metric" href="${url}"><span class="metric-title">${title}</span>${svg(icon)}<strong class="number">${value}</strong><span class="minor">${note}</span></a>`).join('');
    const date=new Date(data.today+'T12:00:00');
    const todayLabel=new Intl.DateTimeFormat('en-CA',{weekday:'long',month:'long',day:'numeric'}).format(date);
    const recent=[...fresh,...data.records.filter(record=>record.status!=='New')].slice(0,4);
    const shortProjects=[...drafts,...data.projects.filter(p=>p.stage==='Published')].slice(0,3);
    return head(`<p class="eyebrow">${esc(todayLabel)}</p><h1>Today at <em>Terranode.</em></h1>`,
      'Review enquiries, finish project pages and see what needs your attention.',button('Add photos','add-photos','upload','primary')+button('New project','new-project','plus'), 'dashboard-heading')
      +`<section class="metrics" aria-label="Workspace summary">${cards}</section><div class="layout-split"><div>
      ${panel('Enquiry inbox',recent.length?recent.map(rowLink).join(''):empty('New enquiries will appear here.'),'<a class="quiet-link" href="#enquiries">All enquiries ↗</a>')}
      ${panel('Recent projects',shortProjects.map(project=>`<a class="row" href="#project/${project.slug}">${coverFor(project)?`<img class="project-thumb" src="${photoURL(coverFor(project),540)}" alt="" width="55" height="40">`:svg('projects')}
      <span class="row-text"><span class="row-title">${esc(project.title)}</span><span class="minor">${esc(project.location||'Draft project')}</span></span>${projectBadge(project.stage)}${svg('arrow')}</a>`).join(''),'<a class="quiet-link" href="#projects">Project library ↗</a>')}
      </div><div>
      <figure class="sheet featured-work"><a class="photo-area" href="${siteBase}${feature.slug}.html" target="_blank" rel="noopener">${photoImage(coverFor(feature),860)}</a><figcaption>
        <p class="eyebrow">Website opening</p><h3>${esc(feature.title)}</h3><div class="between"><span class="minor">${esc(feature.location)}</span><a class="quiet-link" href="#project/${feature.slug}/photos">Edit photographs ↗</a></div>
      </figcaption></figure>
      ${panel('Needs attention',`<div class="task-list">${data.failedUploads.length?`<a class="row" href="#project/${data.failedUploads[0].project}/photos">${svg('warning')}<span class="row-text">${data.failedUploads.length} upload${data.failedUploads.length===1?'':'s'} to retry</span>${svg('arrow')}</a>`:''}
        ${followups.length?`<a class="row" href="#record/${followups[0].id}">${svg('clock')}<span class="row-text">Follow up with ${esc(followups[0].input.fullName)}</span>${svg('arrow')}</a>`:''}
        ${drafts.length?`<a class="row" href="#project/${drafts[0].slug}/publishing">${svg('edit')}<span class="row-text">Review ${esc(drafts[0].title)}</span>${svg('arrow')}</a>`:''}
        <a class="row" href="#insights">${svg('insights')}<span class="row-text">Check reporting connections</span>${svg('arrow')}</a></div>`)}
      </div></div>`;
  }
  const search=scope=>`<label class="sr" for="search-${scope}">Search ${scope}</label><input type="search" id="search-${scope}" data-search="${scope}" value="${esc(filters[scope].q)}" placeholder="Search ${scope}…">`;
  const filter=(scope,key,title,values)=>`<label class="sr" for="filter-${key}">${title}</label><select id="filter-${key}" data-filter="${scope}" data-key="${key}">${Object.entries(values).map(([name,label])=>`<option value="${esc(name)}"${filters[scope][key]===name?' selected':''}>${esc(label)}</option>`).join('')}</select>`;
  function results(scope) {
    const selected=filters[scope];
    if(scope==='enquiries') {
      const pending=data.responses.filter(row=>row.sync==='Needs recovery');
      const rows=data.records.filter(record=>(selected.status==='all'||selected.status===record.status)&&
        (selected.owner==='all'||record.owner===selected.owner)&&(!location.hash.endsWith('?due')||record.status!=='Closed'&&record.due&&record.due<=data.today)&&
        matches(Object.values(record.input).join(' ')+' '+record.id,selected.q));
      return (pending.length?`<p class="warning">${pending.length} received response${pending.length===1?' needs':'s need'} recovery. <a href="#operations">Review responses</a></p>`:'')+
        panel('Received enquiries',rows.length?rows.map(rowLink).join(''):empty('No enquiries match those filters.'),`<span class="minor" role="status">${rows.length} record${rows.length===1?'':'s'}</span>`);
    }
    if(scope==='projects') {
      const rows=data.projects.filter(project=>(selected.status==='all'||selected.status===project.stage)&&matches(project.title+' '+project.location,selected.q));
      return rows.length?`<div class="project-grid">${rows.map(project=>`<a class="sheet project-tile" href="#project/${project.slug}"><span class="photo-area">${photoImage(coverFor(project),540,'')}</span><div class="tile-caption">
        <div class="between"><span class="minor">${esc(project.kind||'Project notes')}</span>${projectBadge(project.stage)}</div>
        <h2>${esc(project.title)}</h2><span class="minor">${esc(project.location||'Location to add')}</span></div></a>`).join('')}</div>`:empty('No projects match those filters.');
    }
    const rows=data.contacts.filter(contact=>matches(contact.name+' '+contact.email,selected.q));
    return panel('Contact directory',rows.length?table(['Name','Reply address','Relationship','Enquiries'],rows.map(contact=>{
      const list=data.records.filter(record=>record.contactId===contact.id);
      return [esc(contact.name),esc(contact.email),esc(contact.type),list.map(record=>`<a href="#record/${record.id}">${record.id}</a>`).join(', ')||'—'];
    })):empty('No contacts match your search.'));
  }
  function listing(page) {
    if(page==='enquiries'||page==='enquiries?due'){
      const due=location.hash.endsWith('?due');
      return head('<h1>Enquiries</h1>',due?'Open enquiries with follow-up due on or before today.':'Review new requests and assign the next step.',due?link('#enquiries','All enquiries'):'')
        +`<div class="toolbar">${search('enquiries')}${filter('enquiries','status','Filter by status',{all:'All statuses',...Object.fromEntries(data.options.stages.map(s=>[s,s]))})}
          ${filter('enquiries','owner','Filter by owner',{all:'All owners','':'Unassigned',...Object.fromEntries(data.options.userNames.map(s=>[s,s]))})}</div><div id="listing">${results('enquiries')}</div>`;
    }
    if(page==='contacts')return head('<h1>Contacts</h1>','Enquiries link to the same person when contact details match.',studio?studio.tool('contacts','Manage contacts'):'')+`<div class="toolbar">${search('contacts')}</div><div id="listing">${results(page)}</div>`;
    return head('<h1>Projects</h1>','Edit the project library, choose photographs and review what will appear on the website.',
      button('Add photos','add-photos','upload')+button('New project','new-project','plus','primary')+(studio?studio.tool('media','Project media'):''))
      +`<div class="toolbar">${search('projects')}${filter('projects','status','Filter by publishing status',{all:'All publishing states',...Object.fromEntries(states.map(s=>[s,s]))})}</div><div id="listing">${results(page)}</div>`;
  }
  function projectDetails(project) {
    return panel('Project information',`<form id="project-details" class="sheet-body">
      <div class="fields">
      ${input('Project name','title',project.title,'required maxlength="100"')}${input('Location','location',project.location,'required maxlength="150"')}
      ${select('Category','category',categories,project.category)}${input('Project type shown on site','kind',project.kind,'maxlength="150"')}
      ${input('Role shown on site','role',project.role,'maxlength="150"')}${input('Enquiry reference','reference',project.reference,'maxlength="150"')}
      ${text('Verified scope','scope',project.scope,'maxlength="650" rows="2"')}
      ${input('Story heading','headline',project.headline,'maxlength="150"')}${input('Emphasized ending','emphasis',project.emphasis,'maxlength="150"')}
      ${text('Project story','narrative',project.narrative,'maxlength="1400" rows="4"')}
      ${select('Homepage placement','placement',placements,project.placement)}${input('Order within placement','rank',project.rank,'type="number" min="1" max="99"')}
      <label class="field-check full"><input type="checkbox" name="franchise"${project.franchise?' checked':''}> Include in the Franchise filter</label>
      </div><details><summary>Search and share preview</summary><div class="fields">
      ${input('Search title','seoTitle',project.seo.title,'maxlength="90"')}${select('Share photograph','seoShare',{'':'Use the cover',...Object.fromEntries(project.photos.filter(photo=>photo.state==='cleared').map(photo=>[photo.id,photo.alt||photo.filename]))},project.seo.share)}
      ${text('Search description','seoDescription',project.seo.description,'maxlength="185" rows="2"')}
      </div></details><p id="editor-error" class="form-error" role="alert"></p>${actionFooter(project.savedAt?'Saved '+stamp(project.savedAt):'No changes saved yet','Save project')}
    </form>`);
  }
  function queueMarkup(slug) {
    const items=queues[slug]||[];
    return items.map(item=>`<li><div class="between"><span><strong>${esc(item.file.name)}</strong><br><span data-queue-status="${item.id}" class="minor">${esc(item.message)}</span></span>
      ${item.status==='failed'?button('Retry','retry-photo','','small',`data-item="${item.id}"`):''}</div>
      ${item.status==='uploading'?`<progress aria-label="Upload progress" id="progress-${item.id}" max="100" value="${item.progress}"></progress>`:''}</li>`).join('');
  }
  function crops(photo) {
    const url=photoURL(photo,860);
    const range=(axis,pair,index)=>`<label for="${axis}">${axis.endsWith('X')?'Left to right':'Top to bottom'}<input type="range" min="0" max="100" name="${axis}" id="${axis}" value="${photo[pair][index]}" data-crop="${pair}"></label>`;
    return `<div class="crop-previews">
      <figure><img id="crop-desktop" src="${url}" alt="Desktop crop preview" style="object-position:${photo.desktop[0]}% ${photo.desktop[1]}%"><figcaption>Desktop crop</figcaption></figure>
      <figure><img id="crop-mobile" src="${url}" alt="Phone crop preview" style="object-position:${photo.mobile[0]}% ${photo.mobile[1]}%"><figcaption>Phone crop</figcaption></figure>
      </div><details class="crops"><summary>Adjust focal point and crops</summary>
      <div class="fields"><div><p class="minor">Desktop</p>${range('desktopX','desktop',0)}${range('desktopY','desktop',1)}</div>
      <div><p class="minor">Phone</p>${range('mobileX','mobile',0)}${range('mobileY','mobile',1)}</div></div></details>`;
  }
  function projectPhotos(project) {
    const selected=project.photos.find(photo=>photo.id===selectedPhoto[project.slug])||coverFor(project);
    if(selected)selectedPhoto[project.slug]=selected.id;
    const pos=selected?project.photos.indexOf(selected):-1;
    const use=selected?data.projects.filter(p=>p.photos.some(photo=>photo.id===selected.id)).length:0;
    const upload=`<div class="sheet-body"><div id="drop-zone" class="upload-zone">${svg('upload')}<strong>Drop photos here</strong>
       <p class="minor">Use your camera roll or select several images. Up to 20 MB per photo.</p>
       <label class="button primary file-pick">Choose photos<input id="choose-photos" type="file" multiple accept="image/*,.heic,.heif" aria-label="Choose photos"></label>
      </div><ul class="queue" aria-live="polite">${queueMarkup(project.slug)}</ul>
      ${data.failedUploads.filter(item=>item.project===project.slug).map(item=>`<p class="minor">${esc(item.file)} · ${esc(item.message)}</p>`).slice(0,3).join('')}
      </div>`;
    const grid=project.photos.length?`<div class="sheet-body photos-grid">${project.photos.map(photo=>`<article class="photo-tile"><button class="photo-select" type="button" data-action="select-photo" data-photo="${photo.id}" aria-pressed="${selected?.id===photo.id}">${photoImage(photo,540,'')}<span>${esc(short(photo.alt||photo.filename))}</span>
       <span class="minor">${photo.id===project.coverId?'Cover · ':''}${photo.state==='cleared'?'Cleared for website':'Private'}</span></button></article>`).join('')}</div>`:empty('Add photographs to begin the project gallery.');
    const editor=selected?`<form id="photo-details" class="sheet-body stack">
       ${crops(selected)}
       <div class="between"><span class="minor">Photo ${pos+1} of ${project.photos.length}</span><div class="flex">
       ${button('Move earlier','move-photo','up','small','data-step="-1"'+(!pos?' disabled':''))}
       ${button('Move later','move-photo','down','small','data-step="1"'+(pos===project.photos.length-1?' disabled':''))}</div></div>
       <label class="field-check"><input name="cover" type="checkbox"${selected.id===project.coverId?' checked':''}> Use as project cover</label>
       ${selected.id===project.coverId?`<p class="minor">Used on the ${esc(placements[project.placement].toLowerCase())}, project page and portfolio. Changing the cover updates these placements when you publish.</p>`:''}
       ${use>1?`<p class="warning">This photograph appears on ${use} project records. Changes apply to this project’s placement.</p>`:''}
       <div class="fields photo-fields">
       ${input('Alt text','alt',selected.alt,'maxlength="240"')}
       ${input('Caption','caption',selected.caption,'maxlength="320"')}
       ${input('Source or permission note','source',selected.source,'maxlength="160"')}
       ${input('Credit','credit',selected.credit,'maxlength="160"')}
       </div>
       <label class="field-check"><input name="clearance" type="checkbox"${selected.state==='cleared'?' checked':''}> I’ve confirmed this photo may appear on the public website</label>
       ${selected.original?`<a class="quiet-link" href="${studio?'https://drive.google.com/open?id=':'/api/media/original/'}${selected.original}" target="_blank" rel="noopener">Download private original</a>`:''}
       <p id="editor-error" class="form-error" role="alert"></p>
       ${actionFooter('Public images use smaller copies. The original stays private.','Save photo details')}
      </form>`:empty('Choose a photograph to edit the crops, caption and permission.');
    return `<div class="layout-split"><div>${panel('Upload photos',upload)}${panel('Project photographs',grid,`<span class="minor">${project.photos.length} photos</span>`)}</div>
      <div>${panel('Photo details',editor)}</div></div>`;
  }
  function publishing(project) {
    const stage=states.indexOf(project.stage);
    const unlocked=project.photos.some(photo=>photo.id===project.coverId&&photo.state==='cleared');
    const stageSteps=`<ol class="stage-grid">${states.map((name,i)=>`<li ${i===stage?'aria-current="step"':i<stage?'data-done':''}>${name}</li>`).join('')}</ol>`;
    const commands={Draft:['review','Mark ready for review'], 'Ready for review':['approve','Approve for staging'],Approved:['publish','Publish to staging']};
    const action=commands[project.stage];
    const preview=unlocked?studio?button('Preview draft','studio-preview','external'):`<a class="button" href="/draft/${project.slug}/${project.slug}.html" target="_blank" rel="noopener">Preview draft ${svg('external')}</a>`:'<p class="warning">Choose a cover with confirmed public-use permission to review this page.</p>';
    const recent=data.releases.map(release=>[esc(release.title),stamp(release.at),release.id===data.currentRelease?badge('Current','ok'):
      button('Restore','restore-release','','small',`data-release="${release.id}"`)]);
    return `<div class="layout-split"><div>${panel('Publishing status',`<div class="sheet-body stack">${stageSteps}
      <p>${studio?'Staging saves a private edition in Drive. The public site changes only after a verified GitHub release.':'The draft uses the public website’s layout.'} The cover, title and project facts flow into the portfolio and the enquiry selector.</p>
      <dl class="detail-points"><div><dt>Placement</dt><dd>${esc(placements[project.placement])}</dd></div><div><dt>Cleared photographs</dt><dd>${project.photos.filter(photo=>photo.state==='cleared').length}</dd></div>
      <div><dt>Saved revision</dt><dd>${project.version}</dd></div><div><dt>Project type</dt><dd>${esc(project.kind||'Needs details')}</dd></div></dl>
      <div class="flex">${preview}${action?button(action[1],'project-'+action[0],'check','primary',unlocked?'':'disabled'):studio?button('View staged page','studio-preview','external','subtle','data-staged="yes"'):link('/'+project.slug+'.html','View staged page','external','subtle')}${project.hasHistory?button('Undo last edit','project-undo','back','subtle'):''}</div>
      <p id="editor-error" class="form-error" role="alert"></p></div>`)}</div>
      <div>${panel('Staging releases',table(['Release','Published (Toronto)',''],recent))}</div></div>`;
  }
  function projectPage(key,tab) {
    const project=data.projects.find(item=>item.slug===key);
    if(!project)return empty('This project isn’t available.');
    const tabs=Object.entries({details:'Details',photos:'Photos',publishing:'Publishing'}).map(([id,name])=>`<a href="#project/${key}/${id}" ${tab===id?'aria-current="page"':''}>${name}</a>`).join('');
    return `<a class="backlink" href="#projects">${svg('back')} Project library</a>`
      +head(`<h1>${esc(project.title)}</h1>`,esc([project.kind,project.location].filter(Boolean).join(' · ')||'New project draft'),projectBadge(project.stage))
      +`<nav class="tabs" aria-label="Project editing">${tabs}</nav>`+
      (tab==='photos'?projectPhotos(project):tab==='publishing'?publishing(project):projectDetails(project));
  }


  function recordPage(id) {
    const row=data.records.find(item=>item.id===id);
    if(!row)return empty('This enquiry isn’t available.');
    const {input:message}=row;
    const alerts=studio?esc(row.alertState):data.alerts.filter(alert=>alert.recordId===id).length;
    const notes=row.notes.map(note=>`<li><p>${esc(note.text)}</p><p class="minor">${esc(note.author)} · ${stamp(note.at)}</p></li>`).join('');
    const owners={'':'Unassigned',...Object.fromEntries(data.options.userNames.map(name=>[name,name]))};
    const contact=data.contacts.find(item=>item.id===row.contactId);
    const values=[['Reply address',message.email],['Phone',message.phone],['Project',message.project],['Project type',message.projectType],
      ['Reference project',message.reference],['Location',message.location],['Timing',message.timing],['Planning',message.planning],['Budget',message.budget],
      ['Business',message.organisation],['Services',message.service],['Region',message.region],['Availability',message.availability],
      ['Insurance',message.insurance],['Website',message.website],['Notes from form',message.notes]].filter(([,value])=>value);
    return `<a class="backlink" href="#enquiries">${svg('back')} Enquiry inbox</a>`+
      head(`<p class="eyebrow">${kinds[row.kind]} · ${row.id}</p><h1>${esc(message.fullName)}</h1>`,
        'Received '+stamp(row.receivedAt)+' · '+esc(row.channel)+' submission.',badge(row.status,row.status==='New'?'new':''))
      +`<div class="layout-split"><div>${panel('Original request',`<div class="sheet-body">
      <p class="request-copy">${esc(message.detail||message.service)}</p>
      <dl class="detail-points">${values.map(([name,value])=>`<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      <div class="trace"><div><strong>Received</strong>${row.responseId}</div><div><strong>Linked contact</strong>${contact?esc(studio?contact.name:contact.id):studio?'Waiting for link':'Not required'}</div>
        <div><strong>${studio?'Notification':'Captured alerts'}</strong>${alerts}</div></div>
      ${message.consent?'<p class="minor">Contact consent recorded for this enquiry.</p>':''}</div>`)}
      ${panel('Follow-up notes',notes?`<div class="sheet-body"><ul class="note-list">${notes}</ul></div>`:empty('Save a follow-up note to start the history.'))}
      </div><div>${panel('Next action',`<form id="record-form" class="sheet-body stack">
        ${select('Assigned to','owner',owners,row.owner)}
        ${select('Status','status',Object.fromEntries(data.options.stages.map(stage=>[stage,stage])),row.status)}
        ${input('Follow-up due','due',row.due,'type="date"')}
        ${text('Next step','nextAction',row.nextAction,'maxlength="380" rows="2"')}
        ${text('Add an internal note','note','','maxlength="650" rows="3"')}
        <p id="editor-error" class="form-error" role="alert"></p>${actionFooter(studio?'Updates the Hub and uses the existing team alert settings.':'Only the preview record is updated.','Save follow-up')}
      </form>`)}</div></div>`;
  }
  function operations() {
    if(studio)return studio.operations();
    const rows=data.responses.slice().reverse().map(response=>[esc(response.id),esc(response.source?.type||kinds[response.kind]),stamp(response.receivedAt),
      badge(response.sync,response.sync==='Linked'?'ok':'warn'),button(response.sync==='Linked'?'Replay': 'Recover','recover-response','','small',`data-response="${response.id}"`)]);
    const alerts=data.alerts.map(alert=>[esc(alert.recordId),esc(alert.responseId),esc(kinds[alert.kind]),stamp(alert.capturedAt)]);
    return head('<h1>Operations</h1>','Check each incoming form response, recover an incomplete sync and confirm that only one alert was captured.')
      +panel('Response activity',rows.length?table(['Response','Form','Received (Toronto)','Sync',''],rows):empty('The preview has no responses yet.'))
      +panel('Captured alerts',alerts.length?table(['Record','Source response','Type','Captured (Toronto)'],alerts):empty('The preview has no captured alerts.'))
      +(data.testControls?panel('Test a recovery',`<div class="sheet-body stack"><p>Arm one failure for the next action. Use sample information in the public preview.</p>
          <div class="flex">${button('Interrupt next upload','test-failure','upload','subtle','data-failure="photo"')}
          ${button('Lose next receipt acknowledgement','test-failure','clock','subtle','data-failure="timeout"')}
          ${button('Pause next response sync','test-failure','warning','subtle','data-failure="sync"')}
          ${data.googleQaImport?button('Import Google QA row','import-google','inbox','subtle'):''}</div></div>`):'');
  }
  function receipts() {
    if(studio)return studio.receipts();
    return head('<h1>Receipts</h1>','Try adding a sample receipt to the private review queue.')
      +panel('Receipts awaiting review',`<div class="sheet-body stack">
        <div class="flex"><label class="button primary file-pick">${svg('upload')} Add sample receipt<input id="receipt-file" type="file" accept=".pdf,image/*" aria-label="Add sample receipt"></label>
        <span class="minor">PDF or photo, up to 8 MB.</span></div></div>`+
        (data.receipts.length?table(['Receipt','Received (Toronto)','Status'],data.receipts.map(item=>[esc(item.name),stamp(item.at),badge(item.status)])):empty('No receipts in the review queue.')));
  }
  function insights() {
    if(studio)return studio.insights();
    const slice=data.reports.slices.find(item=>item.range===reportDays);
    const max=Math.max(1,...slice.trend.map(period=>period.count));
    const graphic=`<ol class="chart" aria-label="Confirmed enquiries by interval">${slice.trend.map((period,i)=>`<li>
        <div class="bar-slot"><span class="${period.count?'':'zero'}" style="--height:${Math.max(0,period.count/max*90)}%">${period.count}<span class="sr"> confirmed enquiries</span></span></div>
        <span>${dayStamp(period.date+'T16:00:00Z')}</span></li>`).join('')}</ol>`;
    const control=`<div class="seg flex" role="group" aria-label="Reporting period">${[7,30,90].map(range=>`<button data-action="report-range" data-range="${range}" aria-pressed="${reportDays===range}">${range} days</button>`).join('')}</div>`;
    const values=[['Form starts', slice.opened],['Confirmed enquiries',slice.confirmed],['Synced enquiries',slice.matched]];
    return head('<h1>Marketing <em>&amp; Insights</em></h1>','Review what the website is bringing in and see which reporting sources need a connection.',control)
      +`<div class="metrics">${values.map(([title,value])=>`<div class="metric"><span class="metric-title">${title}</span>${svg('insights')}<strong class="number">${value}</strong><span class="minor">Last ${reportDays} days · preview</span></div>`).join('')}</div>
      <div class="layout-split"><div>${panel('Enquiry activity',`<div class="sheet-body stack"><div class="between"><p class="minor">Confirmed receipts by interval</p>${badge('Preview data','ok')}</div>
        ${graphic}<p class="minor">${slice.confirmed} confirmed in this period. ${slice.previous} in the preceding ${reportDays} days. Refreshed ${stamp(data.reports.updatedAt)}.</p></div>`)}</div>
      <div>${panel('Reporting sources',data.reports.sourceStates.map(source=>`<div class="row"><div class="row-text"><strong>${esc(source.name)}</strong>
        <span class="minor">${esc(source.text)}</span></div>${badge(source.state,source.state==='Preview data'?'ok':'warn')}</div>`).join(''))}</div></div>`;
  }
  function render({focus=false,keepScroll=false}={}) {
    if(!data)return;
    const {page,key,tab}=forPage();
    const y=keepScroll?scrollY:0;
    const pages={today,projects:()=>listing('projects'),enquiries:()=>listing('enquiries'),contacts:()=>listing('contacts'),
      project:()=>projectPage(key,tab),record:()=>recordPage(key),operations,insights,receipts};
    const content=pages[page]();
    const icon=document.documentElement.dataset.mode==='dark'?'sun':'moon';
    app.innerHTML=side(page)+`<div class="frame-layout"><header class="topbar">
       <div class="crumbs"><button class="button icon-only menu-trigger" data-action="menu" type="button" aria-label="Open Workspace menu" aria-controls="staff-navigation" aria-expanded="${sidebar}">${svg('menu')}</button>
       <span class="crumb-home">Workspace</span><span class="crumb-home" aria-hidden="true">/</span><strong>${labels[page]}</strong></div>
       <div class="top-actions"><button class="button ghost icon-only" data-action="theme" type="button" aria-label="Change appearance">${svg(icon)}</button>
       <a href="${siteBase}" class="button subtle small" target="_blank" rel="noopener">View site ${svg('external')}</a><span class="avatar" role="img" aria-label="Workspace director">TN</span></div>
       </header><main id="workspace-content" class="content" tabindex="-1">${content}</main></div>`;
    if(focus)selector('workspace-content')?.focus({preventScroll:true});
    window.scrollTo(0,y);
  }
  function toast(message,error=false) {
    const block=document.createElement('div');
    block.className='toast'+(error?' error':'');
    block.textContent=message;
    notices.append(block);
    setTimeout(()=>block.remove(),4500);
  }
  function showError(error) {
    const form=selector('editor-error')||selector('dialog-error');
    if(form){form.textContent=error.message;form.setAttribute('tabindex','-1');form.focus();}
    else toast(error.message,true);
  }
  async function api(path,method='GET',payload) {
    if(studio)return studio.rpc(path,method,payload);
    const response=await fetch(path,{method,
      ...(payload===undefined?{}:{body:JSON.stringify(payload),headers:{'Content-Type':'application/json'}})});
    if(response.status===401){location.replace('/workspace');throw new Error('Sign in again to continue.');}
    const result=await response.json();
    if(!response.ok)throw new Error(result.message||'This change could not be saved.');
    return result;
  }
  async function refresh(options={keepScroll:true}) {
    data=await api('/api/workspace');
    render(options);
  }
  function currentProject() {
    return data.projects.find(project=>project.slug===forPage().key);
  }
  const currentPhoto=project=>project?.photos.find(photo=>photo.id===selectedPhoto[project.slug]);
  function modal(title,body) {
    dialog.innerHTML=`<div class="between"><h2 id="dialog-title">${title}</h2>${button('Close','close-dialog','close','ghost')}</div>${body}`;
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('input,select,button')?.focus();
  }
  function newProjectDialog() {
    modal('New project',`<form id="create-project" class="stack">
      ${input('Project name','new-title','','required maxlength="100" autocomplete="off"')}
      ${input('Project address','new-slug','','required pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*" maxlength="64" autocomplete="off"')}
      ${select('Category','new-category',categories,'restaurants')}
      <p class="minor">Use a stable address so links keep working after the project is published.</p>
      <p id="dialog-error" class="form-error" role="alert"></p><button class="button primary">Create draft ${svg('plus')}</button></form>`);
    selector('new-title').focus();
  }
  function photoDialog() {
    modal('Add photos',`<form id="choose-project" class="stack">
      ${select('Choose a project','photo-project',Object.fromEntries(data.projects.map(project=>[project.slug,project.reference||project.title])),currentProject()?.slug??data.projects[0].slug)}
      <button class="button primary">Open photo upload ${svg('arrow')}</button></form>`);
    selector('photo-project').focus();
  }
  async function uploadPhotos() {
    if(uploadBusy)return;
    uploadBusy=true;
    try{
      for(;;){
        const next=Object.entries(queues).flatMap(([slug,items])=>items.map(item=>[slug,item])).find(([,item])=>item.status==='queued');
        if(!next)break;
        const [slug,item]=next;
        item.status='uploading';item.progress=0;item.message='Uploading…';
        if(forPage().key===slug&&forPage().tab==='photos')render({keepScroll:true});
        try{
          const result=await xhr('/api/projects/'+slug+'/photos',item.file,progress=>{
            item.progress=progress;
            const meter=selector('progress-'+item.id);if(meter)meter.value=progress;
            const text=document.querySelector('[data-queue-status="'+item.id+'"]');
            if(text&&progress>=100)text.textContent='Preparing thumbnails…';
          });
          item.message=result.duplicate?'Already in this project':'Saved to this project';
          item.status='done';
          if(!selectedPhoto[slug]||studio)selectedPhoto[slug]=result.photo.id;
        }catch(error){item.message=error.message;item.status='failed';}
        // Refresh the server counts even if the operator switched projects mid-transfer.
        data=await api('/api/workspace');
        if(forPage().key===slug&&forPage().tab==='photos')render({keepScroll:true});
      }
    }finally{uploadBusy=false;}
  }
  function xhr(url,file,progress) {
    if(studio)return studio.upload(url,file,progress);
    return new Promise((resolve,reject)=>{
      const request=new XMLHttpRequest();
      request.open('POST',url);
      request.timeout=180000;
      request.setRequestHeader('X-Upload-Name',encodeURIComponent(file.name));
      if(progress) request.upload.onprogress=event=>{if(event.lengthComputable)progress(Math.round(event.loaded/event.total*100));};
      request.onerror=()=>reject(new Error('Upload interrupted. Retry when you’re connected.'));
      request.ontimeout=()=>reject(new Error('The upload took too long. Retry this file.'));
      request.onload=()=>{
        let data;try{data=JSON.parse(request.responseText);}catch{}
        if(request.status>=200&&request.status<300&&data)resolve(data);
        else reject(new Error(data?.message||'The upload could not be saved. Retry this file.'));
      };
      request.send(file);
    });
  }
  function addFiles(fileList) {
    const {key:slug}=forPage();
    const files=[...fileList];
    if(!files.length||!slug)return;
    queues[slug]||=[];
    for(const file of files)queues[slug].push({id:crypto.randomUUID(),file,status:'queued',message:'Waiting to upload',progress:0});
    render({keepScroll:true});
    uploadPhotos().catch(showError);
  }
  async function savePhoto(form,step=0) {
    const project=currentProject(),photo=currentPhoto(project);
    if(!project||!photo)return;
    const values=Object.fromEntries(new FormData(form));
    const photos=project.photos.map(item=>item.id!==photo.id?item:{...item,
      alt:values.alt,caption:values.caption,source:values.source,credit:values.credit,state:values.clearance?'cleared':'private',
      desktop:[+values.desktopX,+values.desktopY],mobile:[+values.mobileX,+values.mobileY]});
    if(step){
      const index=photos.findIndex(item=>item.id===photo.id);
      const target=index+step;
      if(target>=0&&target<photos.length)[photos[index],photos[target]]=[photos[target],photos[index]];
    }
    await api('/api/projects/'+project.slug,'PATCH',{version:project.version,photos,
      coverId:values.cover?photo.id:project.coverId===photo.id?'':project.coverId});
    await refresh();
    toast(step?'Photo order saved':'Photo details saved');
  }
  async function changeProject(action) {
    const project=currentProject();
    if(!project)return;
    const result=await api('/api/projects/'+project.slug+'/actions','POST',{version:project.version,action});
    await refresh();
    toast(result.release?'Published to the private site preview':action==='undo'?'Earlier edit restored':result.project.stage);
  }
  document.addEventListener('click',async event=>{
    if(event.target.closest('.skip')){event.preventDefault();selector('workspace-content')?.focus();return;}
    const trigger=event.target.closest('[data-action]');
    if(!trigger||trigger.disabled)return;
    const action=trigger.dataset.action;
    try{
      if(action==='studio-refresh'){data=await api('/api/workspace','GET',{refresh:true});render({keepScroll:true});return;}
      if(action==='studio-preview'&&studio)return await studio.preview(forPage().key,trigger.dataset.place,trigger.dataset.staged==='yes');
      if(action==='studio-width'){dialog.querySelector('iframe').classList.toggle('phone');return;}
      if(action==='new-project')return newProjectDialog();
      if(action==='add-photos')return photoDialog();
      if(action==='close-dialog')return dialog.close();
      if(action==='theme'){
        const theme=document.documentElement.dataset.mode==='dark'?'light':'dark';
        applyTheme(theme);try{localStorage.setItem('terranode.appearance',theme);}catch{}
        render({keepScroll:true});document.querySelector('[data-action="theme"]')?.focus();return;
      }
      if(action==='menu'){
        sidebar=!sidebar;render({keepScroll:true});
        (sidebar?document.querySelector('.sidebar nav a'):document.querySelector('.menu-trigger'))?.focus();
        return;
      }
      if(action==='select-photo'){selectedPhoto[forPage().key]=trigger.dataset.photo;render({keepScroll:true});document.querySelector('[data-photo="'+trigger.dataset.photo+'"]')?.focus();return;}
      if(action==='report-range'){reportDays=+trigger.dataset.range;render({keepScroll:true});document.querySelector('[data-range="'+reportDays+'"]')?.focus();return;}
      if(action==='move-photo')return await savePhoto(selector('photo-details'),Number(trigger.dataset.step));
      if(action==='retry-photo'){
        const item=queues[forPage().key]?.find(candidate=>candidate.id===trigger.dataset.item);
        if(item){item.status='queued';item.message='Waiting to upload';await uploadPhotos();}
        return;
      }
      if(action==='restore-release'){
        const id=trigger.dataset.release;
        modal('Restore this release?',`<form id="restore-form" class="stack" data-release="${id}"><p>The private site will return to this saved release. Project drafts stay in Workspace.</p>
          <p id="dialog-error" class="form-error" role="alert"></p><button class="button primary">Restore staging release</button></form>`);
        return;
      }
      if(action==='recover-response'){
        await api('/api/responses/'+trigger.dataset.response+'/route','POST',{});
        await refresh();return toast('Response reconciled. Existing contacts and alerts were kept.');
      }
      if(action==='import-google'){
        modal('Import Google QA row',`<form id="google-import" class="stack"><p>Paste one verified response from the configured private test sheet. Only sample addresses are accepted.</p>
          ${text('Response data','googleResponse','','rows="8" required')}
          <p id="dialog-error" class="form-error" role="alert"></p><button class="button primary">Import test response</button></form>`);
        return;
      }
      if(action==='test-failure'){
        await api('/api/test/next','POST',{failure:trigger.dataset.failure});
        return toast('The next matching action will test recovery.');
      }
      if(action.startsWith('project-')){
        trigger.disabled=true;
        try{await changeProject(action.slice(8));}finally{if(trigger.isConnected)trigger.disabled=false;}
      }
    }catch(error){showError(error);}
  });
  document.addEventListener('submit',async event=>{
    const form=event.target;
    if(!['create-project','choose-project','project-details','photo-details','record-form','restore-form','google-import'].includes(form.id))return;
    event.preventDefault();
    const values=Object.fromEntries(new FormData(form));
    const trigger=form.querySelector('button:not([type=button])');
    if(trigger?.disabled)return;
    if(trigger)trigger.disabled=true;
    if(studio&&trigger){trigger.dataset.label=trigger.textContent;trigger.textContent='Saving…';}
    try{
      if(form.id==='create-project'){
        const project=await api('/api/projects','POST',{title:values['new-title'],slug:values['new-slug'],category:values['new-category']});
        dialog.close();await refresh();location.hash='project/'+project.slug+'/details';toast('Project draft created');
      }
      if(form.id==='choose-project'){dialog.close();location.hash='project/'+values['photo-project']+'/photos';uploadTarget=values['photo-project'];}
      if(form.id==='google-import'){
        let payload;
        try{payload=JSON.parse(values.googleResponse);}catch{throw new Error('Paste a valid QA response.');}
        const record=await api('/api/test/google-response','POST',payload);
        dialog.close();await refresh();location.hash='record/'+record.id;toast('Google Forms test response imported');
      }
      if(form.id==='restore-form'){await api('/api/releases/restore','POST',{id:form.dataset.release});dialog.close();await refresh();toast('Staging release restored');}
      if(form.id==='project-details'){
        const {seoTitle,seoDescription,seoShare,...input}=values;
        const project=currentProject();
        await api('/api/projects/'+project.slug,'PATCH',{...input,rank:+input.rank,franchise:Boolean(input.franchise),
          seo:{title:seoTitle,description:seoDescription,share:seoShare},version:project.version});
        await refresh();toast('Project saved');
      }
      if(form.id==='photo-details')await savePhoto(form);
      if(form.id==='record-form'){
        if(studio){
          const row=data.records.find(x=>x.id===forPage().key);
          values.before=[row.owner,row.status,row.nextAction,row.due];
          values.requestId=form.dataset.requestId||=crypto.randomUUID();
        }
        await api('/api/records/'+forPage().key,'PATCH',values);await refresh();toast('Follow-up saved');
      }
    }catch(error){showError(error);}
    finally{if(trigger?.isConnected){trigger.disabled=false;if(trigger.dataset.label)trigger.textContent=trigger.dataset.label;}}
  });
  document.addEventListener('input',event=>{
    const input=event.target;
    if(input.dataset.search){filters[input.dataset.search].q=input.value;selector('listing').innerHTML=results(input.dataset.search);}
    if(input.id==='new-title' && !selector('new-slug').dataset.manual)selector('new-slug').value=slugify(input.value);
    if(input.id==='new-slug')input.dataset.manual='true';
    if(input.dataset.crop){
      const name=input.dataset.crop;
      selector('crop-'+name).style.objectPosition=selector(name+'X').value+'% '+selector(name+'Y').value+'%';
    }
  });
  document.addEventListener('change',async event=>{
    const field=event.target;
    if(field.dataset.filter){const scope=field.dataset.filter;filters[scope][field.dataset.key]=field.value;selector('listing').innerHTML=results(scope);}
    if(field.id==='choose-photos')addFiles(field.files);
    if(field.id==='receipt-file'&&field.files[0]){
      try{await xhr('/api/receipts',field.files[0]);await refresh();toast('Receipt added to the private queue');}
      catch(error){showError(error);}
    }
  });
  document.addEventListener('dragover',event=>{
    const region=event.target.closest('#drop-zone');
    if(region){event.preventDefault();region.classList.add('over');}
  });
  document.addEventListener('dragleave',event=>{
    const region=event.target.closest('#drop-zone');
    if(region&&!region.contains(event.relatedTarget))region.classList.remove('over');
  });
  document.addEventListener('drop',event=>{
    const region=event.target.closest('#drop-zone');
    if(region){event.preventDefault();region.classList.remove('over');addFiles(event.dataTransfer.files);}
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&sidebar){sidebar=false;render({keepScroll:true});document.querySelector('.menu-trigger')?.focus();}
  });
  window.addEventListener('offline',()=>toast('You’re offline. Unsaved form entries are still on this screen.',true));
  window.addEventListener('hashchange',()=>{
    sidebar=false;
    render({focus:true});
    const route=location.hash;
    if(['today','enquiries','contacts','operations','insights'].includes(active())) {
      api('/api/workspace').then(result=>{if(location.hash===route&&!dialog.open&&!document.activeElement?.matches('input,textarea,select')){data=result;render({keepScroll:true});}}).catch(()=>toast('Could not refresh. Showing your last saved view.',true));
    }
    if(uploadTarget===forPage().key&&forPage().tab==='photos'){selector('choose-photos')?.focus();uploadTarget='';}
  });
  refresh({keepScroll:false}).catch(error=>{app.innerHTML=`<main class="message-page"><h1>Terranode Workspace</h1><p role="alert">${esc(error.message)}</p><p><a href="#today" onclick="location.reload()">Retry Workspace</a></p></main>`;});
})();
