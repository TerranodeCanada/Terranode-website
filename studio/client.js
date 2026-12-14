/* Inserted inside the shared Workspace app. The public site never loads this client. */
function createStudio() {
  const site='https://terranode.ca/';
  const objectURLs=new Map(), pending=new Map();
  let savedCatalog=null;
  function rpc(path,method='GET',body={}) {
    // The write response holds the newly verified Drive revision. Avoid a second Hub scan after each edit.
    if(path==='/api/workspace' && data && savedCatalog && !body.refresh){
      const result={...data,...savedCatalog};savedCatalog=null;
      return Promise.resolve(result);
    }
    return new Promise((resolve,reject)=>{
      google.script.run.withSuccessHandler(result=>{
        if(result?.catalog)savedCatalog=result.catalog;
        resolve(result);
      }).withFailureHandler(error=>{
        reject(new Error((error.message||'Try again when connected.').replace(/^Exception: /,'')));
      }).studioRpc(path,method,body);
    });
  }
  const bytes=blob=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('Could not read this photo.'));
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  });
  async function upload(path,file,progress) {
    if(file.size>20971520)throw Error('Choose a photo smaller than 20 MB.');
    let bitmap;
    try { bitmap=await createImageBitmap(file,{imageOrientation:'from-image'}); }
    catch {throw Error('This browser cannot decode that photograph. Export it as JPEG or choose a compatible device.');}
    const variants=[];
    try {
      const widths=[...new Set([540,860,1280,2400].map(w=>Math.min(w,bitmap.width)))];
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      for (const width of widths) {
        canvas.width=width;canvas.height=Math.max(1,Math.round(bitmap.height*width/bitmap.width));
        ctx.fillStyle='#fff';ctx.fillRect(0,0,width,canvas.height);
        ctx.drawImage(bitmap,0,0,width,canvas.height);
        const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
        if(!jpeg)throw Error('Try a smaller image.');
        variants.push({width,height:canvas.height,data:await bytes(jpeg)});
        progress(Math.round(65*variants.length/widths.length));
      }
    } finally { bitmap.close(); }
    const source=await bytes(file);progress(75);
    const result=await rpc(path,'POST',{source,mime:file.type||'image/heic',name:file.name,variants});
    progress(100);
    return result;
  }
  async function load(path) {
    if (!path.startsWith('assets/published/'))return site+path;
    if(objectURLs.has(path))return objectURLs.get(path);
    if(!pending.has(path))pending.set(path,rpc('/api/thumbnail','POST',{file:path}).then(encoded=>{
      const raw=atob(encoded), bytes=Uint8Array.from(raw,x=>x.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
      objectURLs.set(path,url);return url;
    }).finally(()=>pending.delete(path)));
    return pending.get(path);
  }
  function image(path) {
    if(!path.startsWith('assets/published/'))return site+path;
    if(objectURLs.has(path))return objectURLs.get(path);
    const marker='about:blank#'+path;
    load(path).then(url=>{
      document.querySelectorAll('img').forEach(el=>{if(el.getAttribute('src')===marker)el.src=url;});
    }).catch(()=>toast('Could not load a private image. Refresh the project to retry.',true));
    return marker;
  }
  const external=(url,name)=>'<a target="_blank" rel="noopener noreferrer" class="button" href="'+esc(url)+'">'+esc(name)+' ↗</a>';
  const tool=(key,title)=>external(data.toolsUrl+'?tool='+key,title);
  function operations() {
    const rows=[...data.responses].reverse().map(r=>[esc(r.id),stamp(r.receivedAt),esc(r.registered?'Recorded':'Awaiting Intake'),esc(r.notify),
      r.linked?badge('Linked','ok'):r.registered?button('Link contact','recover-response','','small','data-response="'+esc(r.id)+'"'):badge('Waiting','warn')]);
    return head('<h1>Operations</h1>','Google Forms sends each response to the Hub. Intake checks for missed records hourly.',button('Refresh','studio-refresh','clock')+tool('operations','All operations'))
      +panel('Project enquiries',rows.length?table(['Response','Received','Register','Notification','Contact'],rows):empty('No project enquiries have arrived yet.'))
      +panel('Team tools','<div class="sheet-body flex">'+tool('media','Project media')+tool('contacts','Manage contacts')+tool('expenses','Receipt filing')+external(data.hubUrl,'Operations Hub')+'</div>');
  }
  function receipts(){
    return head('<h1>Receipts</h1>','File a receipt, review expenses or open your existing import queue in the secure expense tool.',tool('expenses','Open receipt filing'));
  }
  function insights() {
    const report=data.reports;
    const controls='<div class="seg flex" role="group" aria-label="Reporting period">'+[7,30,90].map(n=>'<button data-action="report-range" data-range="'+n+'" aria-pressed="'+(reportDays===n)+'">'+n+' days</button>').join('')+'</div>';
    const cards=report?report.metrics.map(metric=>{
      const item=metric.periods.find(p=>p.days===reportDays);
      return '<div class="metric"><span class="metric-title">'+esc(metric.label)+'</span><strong class="number">'+(item.current??'—')+'</strong><span class="minor">'+
        (item.current==null?'Awaiting a report':(item.previous===null?'Previous period unavailable':'Previous period '+item.previous)+' · through '+esc(item.through))+'</span></div>';
    }).join(''):'';
    const sources=report?report.sources.map(source=>'<div class="row"><div class="row-text"><strong>'+esc(source.name)+'</strong><span class="minor">'+esc(source.through?'Through '+source.through:'No successful import yet')+'</span></div>'+badge(source.state||'Unavailable')+'</div>').join(''):empty('The Hub report is unavailable. The Google dashboards are available below.');
    return head('<h1>Marketing <em>&amp; Insights</em></h1>','Compare completed enquiries and imported traffic. A dash means the Hub has no reading for this period.',controls)
      +'<div class="metrics">'+cards+'</div>'+panel('Operations Hub feeds',sources)
      +panel('Google dashboards','<div class="sheet-body stack"><p>Open the verified domain and web stream for the latest Google activity. The Hub’s import status appears separately above.</p><div class="flex">'+
        external('https://search.google.com/search-console?resource_id=sc-domain%3Aterranode.ca','Search Console')+
        external('__ANALYTICS_REPORT__','GA4 Realtime')+
        (report?.dashboardUrl?external(report.dashboardUrl,'Marketing & Insights'):'')+(report?.evidenceUrl?external(report.evidenceUrl,'AI checks'):'')+'</div></div>');
  }
  async function preview(slug,place='project',staged=false) {
    const selected=(staged?data.liveProjects:data.projects).find(p=>p.slug===slug);
    if(!selected)throw Error('Project is missing.');
    const project={...selected,photos:selected.photos.filter(p=>p.state==='cleared')};
    if(!project.photos.some(p=>p.id===project.coverId))throw Error('Clear the cover image before opening a preview.');
    modal(staged?'Private staging':'Draft preview','<div class="flex">'+['project','home','portfolio'].map(k=>button(({project:'Project',home:'Homepage',portfolio:'Portfolio'})[k],'studio-preview','','small','data-place="'+k+'" data-staged="'+(staged?'yes':'no')+'"')).join('')+button('Phone / desktop','studio-width','','small')+'</div><p class="minor">Private layout review. Links and forms are disabled.</p><iframe title="Website layout preview" sandbox="" referrerpolicy="no-referrer"></iframe>');
    const frame=dialog.querySelector('iframe');
    const catalog=data.liveProjects.map(p=>p.slug===slug?project:p);
    if(!catalog.includes(project))catalog.push(project);
    let markup=studioPreviewMarkup(project,catalog,place);
    const tree=new DOMParser().parseFromString(markup,'text/html');
    for (const img of tree.querySelectorAll('img')) {
      img.removeAttribute('srcset');img.removeAttribute('data-wait-srcset');img.removeAttribute('data-wait-src');
      let file=img.getAttribute('src');
      if(!file){img.remove();continue;}
      img.removeAttribute('loading');
      img.src=await load(file);
    }
    tree.querySelectorAll('a').forEach(el=>el.removeAttribute('href'));
    tree.querySelectorAll('button').forEach(el=>el.disabled=true);
    frame.srcdoc='\x3c!doctype html>\x3chtml class="js">\x3chead>\x3cmeta name="viewport" content="width=device-width">\x3cbase href="'+site+'">\x3cstyle>'+studioPreviewStyle+'\x3c/style>\x3c/head>\x3cbody class="'+(place==='home'?'home overlay':'')+'">\x3cmain>'+tree.body.innerHTML+'\x3c/main>\x3c/body>\x3c/html>';
  }
  return {rpc,image,upload,operations,receipts,insights,preview,tool,site};
}
