// Additional source for the installed owner-only Workspace. Compiled by studio/build.mjs.
function studioOpen_(event) {
  checkWebUser_();
  const tool = String(event && event.parameter && event.parameter.tool || '');
  let result;
  if (['contacts','operations','media','expenses'].includes(tool)) {
    result = HtmlService.createTemplateFromFile('Index').evaluate();
    result.append('<a href="'+studioToolsUrl_()+'" target="_top" style="display:inline-block;padding:16px 24px;color:inherit">← Back to Workspace</a><script>window.addEventListener("load",function(){setPage('+JSON.stringify(tool)+')});</script>');
  } else {
    result = HtmlService.createHtmlOutput(studioPage_());
  }
  return result.addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover')
    .setTitle('Terranode Workspace');
}

// Script properties hold references only. Notes, versions and unpublished originals are private.
function studioPrivate_(item) {
  if (item.isTrashed() || item.getSharingAccess() !== DriveApp.Access.PRIVATE ||
      item.getEditors().length || item.getViewers().length ||
      item.getOwner().getEmail().toLowerCase() !== T.owner.toLowerCase()) {
    throw new Error('Website editing needs an owner-only Drive folder. Check sharing in Drive.');
  }
  return item;
}
function studioFolder_(create) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('TN_STUDIO_LIBRARY');
  if (id) return studioPrivate_(DriveApp.getFolderById(id));
  if (!create) return null;
  const folder = studioPrivate_(DriveApp.createFolder('Terranode Website • Private Studio'));
  props.setProperty('TN_STUDIO_LIBRARY',folder.getId());
  return folder;
}
function studioFile_(folder,id) {
  const file = DriveApp.getFileById(id);
  const parents = file.getParents();
  if (!parents.hasNext() || parents.next().getId() !== folder.getId()) throw Error('File is outside the private Studio.');
  return studioPrivate_(file);
}
function studioRead_(folder) {
  const pointer = PropertiesService.getScriptProperties().getProperty('TN_STUDIO_VERSION');
  if (!pointer) return studioLibrary_().seed();
  if (!folder) throw Error('Studio storage is unavailable. Changes have been paused.');
  const state=JSON.parse(studioFile_(folder,pointer).getBlob().getDataAsString());
  if (state.schema !== 1 || !state.releases.some(item=>item.id===state.currentRelease)) throw Error('Invalid website revision. Changes have been paused.');
  return state;
}
function studioWrite_(folder,state) {
  const payload=JSON.stringify(state);
  const next=folder.createFile('Revision '+Utilities.getUuid()+'.json',payload,MimeType.PLAIN_TEXT);
  if (next.getBlob().getDataAsString()!==payload) throw Error('Drive did not confirm the revision. Your previous version is unchanged.');
  PropertiesService.getScriptProperties().setProperty('TN_STUDIO_VERSION',next.getId());
  invalidateWorkspaceSnapshots_();
}
function studioRows_(book,name,columns) {
  const sheet=book.getSheetByName(name);
  if (!sheet) throw Error('Missing Hub tab '+name+'. Check the Operations Hub.');
  const values=sheet.getDataRange().getValues(),headers=values.shift();
  if(columns.some(h=>headers.indexOf(h)===-1))throw Error('Verify the column headings in '+name+'.');
  return values.map(row=>{
    const item={};columns.forEach(h=>item[h]=row[headers.indexOf(h)]);return item;
  });
}
function studioHub_(state) {
  const book=hub_();
  const reg=studioRows_(book,'Form Registry',['Key','Response sheet ID']);
  const response=book.getSheetByName(T.clientResponses);
  const source=reg.find(row=>row.Key==='enquiry');
  if (!response || !source || String(response.getSheetId())!==String(source['Response sheet ID'])) throw Error('Check the enquiry Form Registry mapping.');
  const sheetId=response.getSheetId(), contactKeys=new Map(), statusBySource=new Map();
  const contacts=studioRows_(book,T.contactSheet,['ID','Name','Email','Role']).filter(r=>r.ID)
    .map(r=>({id:String(r.ID),name:text_(r.Name),email:text_(r.Email),type:text_(r.Role)}));
  studioRows_(book,T.sourceSheet,['Source key','Contact ID']).forEach(r=>contactKeys.set(String(r['Source key']),String(r['Contact ID'])));
  const alerts=studioRows_(book,'Activity',['Source key','Received','Record ID','Notification']).filter(r=>/^\d+:\d+$/.test(r['Source key'])).map(r=>{
    statusBySource.set(String(r['Source key']),text_(r.Notification));
    return {recordId:text_(r['Record ID']),responseId:text_(r['Source key']),capturedAt:isoCrmDate_(r.Received),status:text_(r.Notification)};
  });
  const columns=['Record ID','Received','Name','Email','Phone','Project type','Location','Project idea','Budget','Timing','Planning stage','Owner','Status','Next step','Follow-up due','Source response'];
  const bySource=new Set();
  const records=studioRows_(book,'Enquiries',columns).filter(r=>r['Record ID']).map(r=>{
    const id=String(r['Record ID']);
    if(!/^ENQ-[0-9]+$/.test(id)) throw Error('Unexpected enquiry ID. Check the Enquiries register.');
    const ref=String(r['Source response']).match(/[#&]gid=(\d+)&range=A(\d+)/);
    const key=ref && +ref[1]===sheetId ? ref[1]+':'+ref[2] : '';
    if(key)bySource.add(key);
    const idea=text_(r['Project idea']);
    return {id:id,receivedAt:isoCrmDate_(r.Received),status:text_(r.Status)||'New',owner:text_(r.Owner),
      nextAction:text_(r['Next step']),due:deskDate_(r['Follow-up due']),notes:state.notes[id]||[],kind:'enquiry',
      channel:'Google Forms',responseId:key,contactId:contactKeys.get('google-form:'+key)||'',alertState:statusBySource.get(key)||'Waiting',
      input:{fullName:text_(r.Name),email:text_(r.Email),phone:text_(r.Phone),projectType:text_(r['Project type']),
        location:text_(r.Location),detail:idea,reference:(idea.match(/(?:^|\n)Project reference — ([^\n]+)/)||[])[1]||'',
        timing:text_(r.Timing),budget:text_(r.Budget),planning:text_(r['Planning stage'])}};
  }).sort((a,b)=>String(b.receivedAt).localeCompare(String(a.receivedAt)));
  const dates=response.getLastRow()<2?[]:response.getRange(2,1,response.getLastRow()-1,1).getValues();
  const responses=dates.map((date,i)=>{
    const key=sheetId+':'+(i+2), linked=contactKeys.has('google-form:'+key);
    return {id:key,kind:'enquiry',receivedAt:isoCrmDate_(date[0]),sync:bySource.has(key)&&linked?'Linked':'Needs recovery',
      registered:bySource.has(key),linked:linked,notify:statusBySource.get(key)||'Waiting'};
  }).filter(r=>r.receivedAt);
  return {contacts:contacts,records:records,responses:responses,alerts:alerts,routeCount:reg.length,
    hubUrl:book.getUrl(),options:{stages:Array.from(new Set(['New','In review','Follow-up scheduled','Closed'].concat(records.map(r=>r.status)))),
      userNames:Array.from(new Set(['Dipesh','Manjil'].concat(records.map(r=>r.owner).filter(Boolean))))}};
}
function studioCatalog_(state) {
  const catalog=state.releases.find(r=>r.id===state.currentRelease);
  return {liveProjects:catalog.projects,projects:state.projects.map(project=>{
    const copy=Object.assign({},project,{hasHistory:project.history.length>0});delete copy.history;return copy;
  }),releases:state.releases.map(r=>({id:r.id,title:r.title,at:r.at})),currentRelease:catalog.id};
}
function studioState_() {
  const folder=studioFolder_(false);
  const state=studioRead_(folder);
  const hub=studioHub_(state);
  let reports=null;
  try { reports=getDeskInsights(false); } catch(err) { /* Reporting never blocks operations. */ }
  return Object.assign(hub,studioCatalog_(state),{today:Utilities.formatDate(new Date(),'America/Toronto','yyyy-MM-dd'),
    toolsUrl:studioToolsUrl_(),reports:reports,failedUploads:[],testControls:false,googleQaImport:false});
}
function studioReconcile_(key) {
  const state=studioHub_({notes:{}});
  const row=state.responses.find(r=>r.id===key);
  if(!row || !row.registered)throw Error('The Intake register is still pending. Check hourly recovery in Operations.');
  if(!row.linked) {
    const lock=LockService.getScriptLock();lock.waitLock(30000);
    try {
      const sheet=hub_().getSheetByName(T.clientResponses);
      if(!syncResponse_(sheet,+key.split(':')[1],sheets_()) && !studioHub_({notes:{}}).responses.find(r=>r.id===key&&r.linked)) throw Error('Check the response contact details.');
      invalidateWorkspaceSnapshots_();
    }finally{lock.releaseLock();}
  }
  return {linked:true};
}
function studioRecord_(id,input) {
  if(!/^ENQ-\d+$/.test(id)||!/^[-\da-f]{36}$/i.test(input.requestId))throw Error('Choose an enquiry to update.');
  const row=studioHub_({notes:{}}).records.find(r=>r.id===id);
  if(!row)throw Error('Refresh the inbox before editing this record.');
  const original=[row.owner,row.status,row.nextAction,row.due];
  const note=String(input.note||'').trim().slice(0,650);
  const next=[input.owner,input.status,input.nextAction,input.due];
  const updates={};
  ['owner','status','nextStep','followUp'].forEach((field,i)=>{if(next[i]!==original[i]) updates[field]=next[i];});
  if (Object.keys(updates).length) {
    if (JSON.stringify(input.before)!==JSON.stringify(original))throw Error('An update arrived. Refresh the record before saving.');
    updateOperationsRecord({type:'Inquiry',id:id,requestId:input.requestId,updates:updates});
  }
  if(note) {
    const lock=LockService.getScriptLock();lock.waitLock(30000);
    try {
      const folder=studioFolder_(true),state=studioRead_(folder);
      const notes=state.notes[id]||(state.notes[id]=[]);
      if(!notes.some(n=>n.key===input.requestId)){
        notes.unshift({text:note,author:'Workspace owner',at:new Date().toISOString(),key:input.requestId});
        studioWrite_(folder,state);
      }
    }finally{lock.releaseLock();}
  }
  return {saved:true};
}
function studioUpload_(folder,state,project,input,model,now) {
  const mime=String(input.mime);
  if(!/^image\/(jpeg|png|webp|heic|heif|avif)$/.test(mime)||!input.source||input.source.length>27962028)throw Error('Upload a supported photograph under 20 MB.');
  const bytes=Utilities.base64Decode(input.source);
  if(!bytes.length||bytes.length>20971520)throw Error('Invalid photo size.');
  const digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
  const id='web-'+digest.slice(0,24), prior=project.photos.find(p=>p.id===id);
  if(prior)return {duplicate:true,photo:{id:id}};
  if(!Array.isArray(input.variants)||!input.variants.length||input.variants.length>4)throw Error('Prepare the website copies first.');
  const prefix=project.slug+'-'+id;
  const filename=String(input.name).replace(/[\\/\x00-\x1f]/g,'').slice(0,145);
  const save=(name,data,kind)=>{
    const found=folder.getFilesByName(name);
    const file=found.hasNext()?studioFile_(folder,found.next().getId()):folder.createFile(Utilities.newBlob(data,kind,name));
    if(file.getSize()!==data.length)throw Error('Drive did not confirm the complete file. Retry this photograph.');
    return file.getId();
  };
  const original=save(prefix+'-original.'+mime.split('/')[1],bytes,mime);
  const files={},variants=[];
  let last=0;
  for(const item of input.variants) {
    if(!Number.isInteger(item.width)||!Number.isInteger(item.height)||item.width<=last||item.width>2400||item.height<1||item.height>6400||item.data.length>12582912)throw Error('Check the dimensions of the website copy.');
    const data=Utilities.base64Decode(item.data);
    if((data[0]&255)!==255||(data[1]&255)!==216||data.length<32)throw Error('Expected a JPEG website copy.');
    last=item.width;
    const name=prefix+'-'+item.width+'.jpg', path='assets/published/'+name;
    files[path]=save(name,data,'image/jpeg');
    variants.push({file:path,width:item.width,height:item.height});
  }
  const photo={id:id,filename:filename,original:original,files:files,variants:variants,
    originalWidth:variants[variants.length-1].width,originalHeight:variants[variants.length-1].height,
    alt:'',caption:'',source:'',credit:'',state:'private',desktop:[50,50],mobile:[50,50]};
  model.saveUploadedPhoto(state,project,photo,now);
  return {duplicate:false,photo:{id:id}};
}
function studioAssets_(state) {
  const files={};
  state.projects.forEach(p=>p.photos.forEach(photo=>Object.assign(files,photo.files||{})));
  return files;
}
function studioThumb_(state,folder,path) {
  const id=studioAssets_(state)[path];
  if(!id||!/^assets\/published\/[a-z0-9-]+\.jpg$/.test(path))throw Error('This preview is unavailable.');
  const file=studioFile_(folder,id);
  if(file.getName()!==path.split('/').pop()||file.getMimeType()!=='image/jpeg')throw Error('Wrong website copy.');
  return Utilities.base64Encode(file.getBlob().getBytes());
}
function studioVersion_(folder,state,release) {
  const files=studioAssets_(state);
  const contents=[Utilities.newBlob(JSON.stringify(release.projects),'application/json','catalog.json')];
  const names=new Set();
  release.projects.forEach(p=>p.photos.forEach(photo=>photo.variants.forEach(item=>{
    if(!item.file.startsWith('assets/published/') || names.has(item.file))return;
    if(!files[item.file])throw Error('A website image is missing.');
    const f=studioFile_(folder,files[item.file]);
    if(f.getName()!==item.file.split('/').pop()||f.getMimeType()!=='image/jpeg')throw Error('Invalid website image.');
    if(contents.reduce((sum,b)=>sum+b.getBytes().length,0)+f.getSize()>44000000)throw Error('The edition exceeds 44 MB. Reduce the number or size of new photographs before staging.');
    contents.push(f.getBlob().setName(item.file));names.add(item.file);
  })));
  const archive=Utilities.zip(contents,'Website '+release.id+'.zip');
  if(!folder.getFilesByName(archive.getName()).hasNext())folder.createFile(archive);
}
function studioRpc(path,method,input) {
  checkWebUser_();
  path=String(path);input=input||{};
  if(path==='/api/workspace'&&method==='GET')return workspaceSnapshot_('studio-v2',studioState_,input.refresh===true);
  if(path==='/api/thumbnail'&&method==='POST'){
    const folder=studioFolder_(false);return studioThumb_(studioRead_(folder),folder,String(input.file));
  }
  const record=path.match(/^\/api\/records\/(ENQ-\d+)$/);
  if(record&&method==='PATCH')return studioRecord_(record[1],input);
  const response=path.match(/^\/api\/responses\/(\d+:\d+)\/route$/);
  if(response&&method==='POST')return studioReconcile_(response[1]);
  const m=path.match(/^\/api\/projects\/([a-z0-9-]+)(?:\/(photos|actions))?$/);
  if(!m&&path!=='/api/projects'&&path!=='/api/releases/restore')throw Error('Unknown Workspace action.');
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const folder=studioFolder_(true),model=studioLibrary_(),state=studioRead_(folder),now=new Date();
    const materialize=release=>studioVersion_(folder,state,release);
    let result;
    if(path==='/api/projects'&&method==='POST') {
      result={slug:model.createProject(state,input,now).slug};
    }else if(path==='/api/releases/restore'&&method==='POST'){
      model.restoreRelease(state,String(input.id),now,materialize);
      result={restored:true};
    }else if(m) {
      const project=model.projectFor(state,m[1]);
      if(!m[2]&&method==='PATCH'){
        model.saveProject(project,input,now);result={saved:true};
      }else if(m[2]==='photos'&&method==='POST'){
        result=studioUpload_(folder,state,project,input,model,now);
        if(result.duplicate)return Object.assign(result,{catalog:studioCatalog_(state)});
      }else if(m[2]==='actions'&&method==='POST'){
        const files=studioAssets_(state);
        const hasAsset=name=>name.startsWith('assets/rooms/')||Boolean(files[name]&&studioFile_(folder,files[name]).getSize());
        const saved=model.actionOnProject(state,project,input,now,{hasAsset:hasAsset,materialize:materialize});
        result={project:{stage:saved.project.stage},release:saved.release||''};
      }
    }
    if(!result)throw Error('Choose a valid editing action.');
    studioWrite_(folder,state);
    return Object.assign(result,{catalog:studioCatalog_(state)});
  }finally{lock.releaseLock();}
}

// Run only from the signed-in editor. Initializes an empty library once. No triggers or Hub writes.
function studioVerifyConnection() {
  checkWebUser_();
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const folder=studioFolder_(true);
    const state=studioRead_(folder);
    if(!PropertiesService.getScriptProperties().getProperty('TN_STUDIO_VERSION'))studioWrite_(folder,state);
    const readBack=studioRead_(folder);
    if(JSON.stringify(readBack)!==JSON.stringify(state))throw Error('Drive verification failed.');
    const info=studioState_();
    const links=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='handleTerranodeContactForm'&&t.getTriggerSourceId()===T.hub);
    console.log('Private library ready. Projects '+readBack.projects.length+'. Registered Forms '+info.routeCount+'. Contact handlers '+links.length+'. Hub insights '+!!info.reports+'.');
    if(links.length!==1||info.routeCount!==6)throw Error('Review Hub submission routing before release.');
  } finally {lock.releaseLock();}
}
