/* Project Media. Every RPC authorizes the caller before reading configuration or Drive.
 * The Project Register remains the source of project identity and folder mappings.
 * Upload session URLs and Google tokens stay on the server.
 */
const MEDIA_CHUNK_BYTES_ = 4 * 1024 * 1024;
const MEDIA_TRANSFER_HEADERS_ = ['Request ID', 'Private transfer state'];
const MEDIA_BATCH_PREFIX_ = 'Terranode media batch v2\n';

function mediaLock_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return work(); } finally { lock.releaseLock(); }
}
function mediaRequestId_(value) {
  const id = text_(value);
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(id)) throw new Error('Start this upload again to obtain a valid request ID.');
  return id;
}
function mediaRegister_() {
  const sheet = hub_().getSheetByName('Project Register');
  if (!sheet) throw new Error('The Project Register is missing. Ask the owner to restore the project mappings.');
  const values = sheet.getDataRange().getValues();
  const headers = values.shift().map(text_);
  const columns = ['Project ID', 'Project Name', 'Drive Folder ID'].map(name => headers.indexOf(name));
  if (columns.includes(-1)) throw new Error('The Project Register needs Project ID, Project Name and Drive Folder ID columns.');
  const records = values.filter(row => row.some(value => value !== '')).map(row => ({
    projectKey: text_(row[columns[0]]).trim(), name: text_(row[columns[1]]).trim(), id: text_(row[columns[2]]).trim()
  }));
  for (const record of records) {
    if (!record.projectKey || !record.id || !record.name) record.error = 'Complete this project record before uploading.';
    if (records.filter(other => other.projectKey === record.projectKey || other.id === record.id).length > 1) {
      record.error = 'Duplicate project or folder mapping. The owner must resolve it before uploading.';
    }
  }
  return records;
}
function folderParentIds_(folder) {
  const ids = [], parents = folder.getParents();
  while (parents.hasNext()) ids.push(parents.next().getId());
  return ids;
}
function verifiedProject_(record) {
  if (record.error) throw new Error(record.error);
  const folder = DriveApp.getFolderById(record.id);
  if (folder.isTrashed()) throw new Error('This project folder is in Trash.');
  const parents = folderParentIds_(folder);
  if (parents.length !== 1) throw new Error('This project folder has an ambiguous parent.');
  let group = 'Projects';
  if (parents[0] !== T.projects) {
    const category = DriveApp.getFolderById(parents[0]);
    group = category.getName().trim();
    if (!['Residential', 'Commercial'].includes(group) || !folderParentIds_(category).includes(T.projects) || categoryFolder_(group).getId() !== parents[0]) {
      throw new Error('The project folder is outside its approved Projects hierarchy.');
    }
  }
  return Object.assign({}, record, {group, folderName:folder.getName(), url:folder.getUrl(), parentId:parents[0]});
}
function mediaDestination_(id, writable) {
  let destination;
  if (id === T.intake) {
    const folder = DriveApp.getFolderById(id);
    if (folder.isTrashed() || !folderParentIds_(folder).includes(T.projects)) throw new Error('The general intake folder needs a valid Projects parent.');
    destination = {id, projectKey:'', name:'General upload intake', url:folder.getUrl(), group:'Intake'};
  } else {
    const record = mediaRegister_().find(row => row.id === id || row.projectKey === id);
    if (!record) throw new Error('This project has no verified folder mapping. Choose a registered project or ask the owner to confirm its mapping.');
    destination = verifiedProject_(record);
  }
  if (writable) {
    const metadata = mediaDriveJson_('files/' + encodeURIComponent(destination.id) + '?fields=id,trashed,capabilities(canAddChildren)&supportsAllDrives=true');
    if (metadata.trashed || !metadata.capabilities || !metadata.capabilities.canAddChildren) throw new Error('You do not have permission to upload to this project folder.');
  }
  return destination;
}
function getProjectMediaDirectory() {
  checkWebUser_();
  const projects = mediaRegister_().map(record => {
    try { return verifiedProject_(record); }
    catch (error) { return Object.assign({}, record, {error:'Folder mapping unavailable. ' + error.message}); }
  });
  const known = new Set(projects.map(project => project.id));
  const candidates = projects_().filter(project => !known.has(project.id)).map(project => ({id:project.id,name:project.name,group:project.group,url:project.url}));
  return {projects, candidates, intakeId:T.intake, intakeUrl:'https://drive.google.com/drive/folders/' + T.intake};
}
function mediaFetch_(url, options) {
  const settings = Object.assign({method:'get',muteHttpExceptions:true,followRedirects:false}, options || {});
  settings.headers = Object.assign({}, settings.headers, {Authorization:'Bearer ' + ScriptApp.getOAuthToken()});
  try { return UrlFetchApp.fetch(url, settings); }
  catch (_) { throw new Error('Google could not complete this transfer. Retry to resume from the last confirmed part.'); }
}
function mediaResponseJson_(response, service) {
  const status = response.getResponseCode();
  if (status === 401) throw new Error('Google access has expired. Reopen the app and authorize access, then retry.');
  if (status === 403) throw new Error(service + ' access is unavailable. Check the account permissions, API activation and authorization.');
  if (status === 404 || status === 410) throw new Error(service + ' item or session is no longer available. Refresh or start a new selection.');
  if (status < 200 || status >= 300) throw new Error(service + ' returned ' + status + '. Retry shortly.');
  const body = response.getContentText();
  return body ? JSON.parse(body) : {};
}
function mediaDriveJson_(path, options) {
  return mediaResponseJson_(mediaFetch_('https://www.googleapis.com/drive/v3/' + path, options), 'Google Drive');
}
function mediaHeader_(response, name) {
  const headers = response.getAllHeaders();
  const key = Object.keys(headers).find(key => key.toLowerCase() === name.toLowerCase());
  return key ? String(headers[key]) : '';
}
function mediaLedger_() { return tab_(hub_(), 'Media Transfers', MEDIA_TRANSFER_HEADERS_); }
function mediaJob_(id) {
  const sheet = mediaLedger_();
  if (sheet.getLastRow() < 2) return null;
  const cell = sheet.getRange(2,1,sheet.getLastRow()-1,1).createTextFinder(id).matchEntireCell(true).findNext();
  if (!cell) return null;
  const job = JSON.parse(sheet.getRange(cell.getRow(),2).getValue());
  const uploadUrl = PropertiesService.getScriptProperties().getProperty('mediaUpload:'+id);
  if (uploadUrl) job.uploadUrl = uploadUrl;
  return job;
}
function saveMediaJob_(job) {
  const sheet = mediaLedger_(), last = sheet.getLastRow();
  const cell = last > 1 ? sheet.getRange(2,1,last-1,1).createTextFinder(job.id).matchEntireCell(true).findNext() : null;
  job.updatedAt = now_();
  const props = PropertiesService.getScriptProperties(), key = 'mediaUpload:'+job.id;
  if (job.uploadUrl) props.setProperty(key,job.uploadUrl);
  else props.deleteProperty(key);
  const record = Object.assign({},job);
  delete record.uploadUrl;
  if (cell) sheet.getRange(cell.getRow(),2).setValue(JSON.stringify(record));
  else sheet.appendRow([job.id, JSON.stringify(record)]);
  SpreadsheetApp.flush();
}
function createVerifiedMediaBatch_(destinationId, note, requestId) {
  const id = mediaRequestId_(requestId || Utilities.getUuid());
  return mediaLock_(() => {
    const destination = mediaDestination_(text_(destinationId), true);
    let job = mediaJob_(id);
    if (job && (job.kind !== 'batch' || job.destinationId !== destination.id)) throw new Error('This upload request belongs to a different project.');
    if (!job) {
      const context = text_(note).trim().replace(/[\/\\\x00-\x1f]/g,' ').replace(/\s+/g,' ').slice(0,60);
      const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmmss');
      const fileId = mediaDriveJson_('files/generateIds?count=1').ids[0];
      job = {id,kind:'batch',destinationId:destination.id,fileId,name:stamp+' — '+(context||'Upload')+' — '+id.slice(0,6),note:context};
      saveMediaJob_(job);
    }
    let response = mediaFetch_('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(job.fileId)+'?fields=id,parents,name,webViewLink,trashed');
    if (response.getResponseCode() === 404) {
      const metadata = {id:job.fileId,name:job.name,mimeType:'application/vnd.google-apps.folder',parents:[destination.id],description:MEDIA_BATCH_PREFIX_+JSON.stringify({destinationId:destination.id,requestId:id,note:job.note})};
      mediaDriveJson_('files?fields=id&supportsAllDrives=true', {method:'post',contentType:'application/json',payload:JSON.stringify(metadata)});
      response = mediaFetch_('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(job.fileId)+'?fields=id,parents,name,webViewLink,trashed');
    }
    const saved = mediaResponseJson_(response,'Google Drive');
    if (saved.trashed || saved.parents.length !== 1 || saved.parents[0] !== destination.id) throw new Error('The upload folder moved. Refresh its project before continuing.');
    invalidateWorkspaceSnapshots_();
    return {id:saved.id,name:saved.name,url:saved.webViewLink||'https://drive.google.com/drive/folders/'+saved.id,destination:destination.name,destinationId:destination.id,projectUrl:destination.url};
  });
}
function verifiedMediaBatch_(batchId) {
  const folder = DriveApp.getFolderById(text_(batchId));
  if (folder.isTrashed()) throw new Error('This upload folder is in Trash.');
  const parents = folderParentIds_(folder);
  if (parents.length !== 1) throw new Error('The upload folder has an ambiguous destination.');
  const destination = mediaDestination_(parents[0],true);
  const description = text_(folder.getDescription());
  if (description.startsWith(MEDIA_BATCH_PREFIX_)) {
    const metadata = JSON.parse(description.slice(MEDIA_BATCH_PREFIX_.length));
    if (metadata.destinationId !== destination.id) throw new Error('This upload folder moved after creation. Start a new batch in the confirmed project.');
  } else if (!/^\d{4}-\d{2}-\d{2} \d{6} — .+ — [a-f0-9]{6}$/i.test(folder.getName())) {
    throw new Error('Choose an upload batch created by Project Media.');
  }
  return {folder,destination};
}
function verifiedMediaLocation_(destination, folderId) {
  const location = DriveApp.getFolderById(folderId || destination.id);
  let current = location;
  const seen = new Set();
  while (current.getId() !== destination.id) {
    if (seen.has(current.getId()) || current.isTrashed()) throw new Error('The media folder path is unavailable.');
    seen.add(current.getId());
    const parents = folderParentIds_(current);
    if (parents.length !== 1) throw new Error('The media folder is outside this project.');
    current = DriveApp.getFolderById(parents[0]);
  }
  return location;
}
function getProjectMedia(destinationId, folderId, pageToken) {
  checkWebUser_();
  const destination = mediaDestination_(text_(destinationId),false);
  const folder = verifiedMediaLocation_(destination,folderId);
  const query = "'"+folder.getId().replace(/'/g,"\\'")+"' in parents and trashed = false";
  const page = mediaDriveJson_('files?q='+encodeURIComponent(query)+'&pageSize=100&orderBy=folder,name&fields=nextPageToken,files(id,name,mimeType,size,webViewLink,parents)&supportsAllDrives=true&includeItemsFromAllDrives=true'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
  return {destination,folder:{id:folder.getId(),name:folder.getName(),parentId:folder.getId()===destination.id?'':folderParentIds_(folder)[0]},items:page.files||[],nextPageToken:page.nextPageToken||''};
}
function mediaFileInput_(input) {
  const name = text_(input.name).trim();
  const mime = text_(input.mime).toLowerCase();
  const size = Number(input.size);
  if (!name || name.length > 250 || /[\x00-\x1f]/.test(name)) throw new Error('Choose a file with a valid filename.');
  if (!Number.isSafeInteger(size) || size <= 0) throw new Error('This file is empty or its size is unavailable.');
  if (!/^(image|video)\//.test(mime) && !/\.(jpe?g|png|heic|heif|tiff?|webp|avif|gif|bmp|dng|arw|cr[23]|nef|raf|orf|rw2|mp4|mov|m4v|3gp|avi|webm|mts|m2ts)$/i.test(name)) throw new Error('Choose a photo or video.');
  return {name,mime:mime||'application/octet-stream',size};
}
function mediaUploadJob_(batchId,input) {
  const id = mediaRequestId_(input.requestId), file = mediaFileInput_(input);
  const batch = verifiedMediaBatch_(batchId);
  let job = mediaJob_(id);
  if (job) {
    if (job.kind !== 'file' || job.batchId !== batchId || job.name !== file.name || job.size !== file.size || job.mime !== file.mime || Boolean(job.source) !== Boolean(input.source)) throw new Error('This transfer belongs to a different file or project.');
    job.cancelled = false;
  } else {
    const fileId = mediaDriveJson_('files/generateIds?count=1').ids[0];
    job = Object.assign({id,kind:'file',batchId,destinationId:batch.destination.id,fileId,offset:0,status:'pending',source:input.source||null},file);
  }
  saveMediaJob_(job);
  return job;
}
function beginMediaUpload(batchId,input) {
  checkWebUser_();
  const file = Object.assign({},input||{}, {source:null});
  return mediaLock_(() => publicMediaJob_(mediaUploadJob_(text_(batchId),file)));
}
function publicMediaJob_(job) {
  return {id:job.id,name:job.name,size:job.size,offset:job.offset,status:job.status,fileId:job.status==='complete'?job.fileId:'',url:job.status==='complete'?'https://drive.google.com/file/d/'+job.fileId+'/view':'',destinationId:job.destinationId,batchId:job.batchId};
}
function confirmMediaFile_(job) {
  const response = mediaFetch_('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(job.fileId)+'?fields=id,name,size,parents,trashed,appProperties&supportsAllDrives=true');
  if (response.getResponseCode() === 404) return false;
  const file = mediaResponseJson_(response,'Google Drive');
  if (file.trashed || !file.parents || file.parents.length !== 1 || file.parents[0] !== job.batchId || Number(file.size) !== job.size || file.appProperties?.terranodeTransfer !== job.id) {
    throw new Error('The saved file does not match its intended folder or size. Ask the owner to review this transfer.');
  }
  const batch = verifiedMediaBatch_(job.batchId);
  if (batch.destination.id !== job.destinationId) throw new Error('The project destination changed during upload.');
  job.status = 'complete'; job.offset = job.size; delete job.uploadUrl;
  saveMediaJob_(job); invalidateWorkspaceSnapshots_();
  return true;
}
function mediaUploadOffset_(job) {
  if (confirmMediaFile_(job)) return;
  if (job.uploadUrl) {
    const response = mediaFetch_(job.uploadUrl,{method:'put',headers:{'Content-Range':'bytes */'+job.size},payload:''});
    const status = response.getResponseCode();
    if (status === 200 || status === 201) {
      if (!confirmMediaFile_(job)) throw new Error('Drive is finalizing this file. Retry to verify it.');
      return;
    }
    if (status === 308) {
      const match = mediaHeader_(response,'Range').match(/^bytes=0-(\d+)$/);
      job.offset = match ? Number(match[1])+1 : 0;
      saveMediaJob_(job); return;
    }
    if (![404,410].includes(status)) mediaResponseJson_(response,'Google Drive');
  }
  const metadata = {id:job.fileId,name:job.name,parents:[job.batchId],appProperties:{terranodeTransfer:job.id,terranodeProject:job.destinationId}};
  const response = mediaFetch_('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true',{
    method:'post',contentType:'application/json',headers:{'X-Upload-Content-Type':job.mime,'X-Upload-Content-Length':String(job.size)},payload:JSON.stringify(metadata)
  });
  if (response.getResponseCode() === 409 && confirmMediaFile_(job)) return;
  mediaResponseJson_(response,'Google Drive');
  const url = mediaHeader_(response,'Location');
  if (!/^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?/.test(url)) throw new Error('Drive did not provide a valid upload session.');
  job.uploadUrl = url; job.offset = 0; job.status = 'uploading'; saveMediaJob_(job);
}
function putMediaChunk_(job,offset,bytes) {
  if (job.cancelled) throw new Error('This transfer was cancelled. Select Retry to resume it.');
  const batch = verifiedMediaBatch_(job.batchId);
  if (batch.destination.id !== job.destinationId) throw new Error('This upload folder moved to another project.');
  mediaUploadOffset_(job);
  if (job.status === 'complete' || job.offset !== offset) return publicMediaJob_(job);
  if (!bytes.length || bytes.length > MEDIA_CHUNK_BYTES_ || offset+bytes.length>job.size || (offset+bytes.length<job.size && bytes.length%262144!==0)) throw new Error('The file part has an invalid size. Retry this file.');
  const response = mediaFetch_(job.uploadUrl,{method:'put',contentType:job.mime,headers:{'Content-Range':'bytes '+offset+'-'+(offset+bytes.length-1)+'/'+job.size},payload:bytes});
  const status = response.getResponseCode();
  if (status === 308) {
    const match = mediaHeader_(response,'Range').match(/^bytes=0-(\d+)$/);
    job.offset = match ? Number(match[1])+1 : 0; saveMediaJob_(job);
  } else {
    mediaResponseJson_(response,'Google Drive');
    if (!confirmMediaFile_(job)) throw new Error('Drive is finalizing this file. Retry to verify it.');
  }
  return publicMediaJob_(job);
}
function uploadMediaChunk(requestId,offset,base64) {
  checkWebUser_();
  if (typeof base64 !== 'string' || base64.length > Math.ceil(MEDIA_CHUNK_BYTES_/3)*4) throw new Error('Choose a smaller transfer part.');
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('Invalid upload position.');
  return mediaLock_(() => {
    const job = mediaJob_(mediaRequestId_(requestId));
    if (!job || job.kind !== 'file' || job.source) throw new Error('Start a device upload before sending file data.');
    return putMediaChunk_(job,offset,Utilities.base64Decode(base64));
  });
}
function cancelMediaTransfer(requestId) {
  checkWebUser_();
  return mediaLock_(() => {
    const job = mediaJob_(mediaRequestId_(requestId));
    if (!job || job.kind !== 'file') throw new Error('Transfer unavailable.');
    verifiedMediaBatch_(job.batchId);
    if (job.status !== 'complete') {job.cancelled=true;saveMediaJob_(job);}
    return publicMediaJob_(job);
  });
}
// Old tabs still call this entry point. Hash actual bytes and use the same durable upload ledger.
function uploadLegacyMediaFile_(form) {
  if (!form?.mediaFile || typeof form.mediaFile.getBytes !== 'function') throw new Error('Choose a photo or video.');
  const bytes = form.mediaFile.getBytes();
  if (!bytes.length || bytes.length > MAX_DIRECT_MEDIA_BYTES) throw new Error('Reopen Project Media to upload this file in resumable parts.');
  const hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
  if (hash !== text_(form.sha256).toLowerCase()) throw new Error('The uploaded file did not match its checksum. Retry it.');
  return mediaLock_(() => {
    const batch = verifiedMediaBatch_(form.batchId), files = batch.folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (text_(file.getDescription()).split('\n').includes('Terranode upload SHA-256: '+hash) && file.getSize() === bytes.length) return {duplicate:true,id:file.getId(),name:file.getName(),url:file.getUrl(),size:file.getSize(),destination:batch.destination.name};
    }
    const requestId = mediaHash_(form.batchId+'|'+hash);
    const job = mediaUploadJob_(form.batchId,{requestId,name:form.originalName||form.mediaFile.getName(),mime:form.mediaType||form.mediaFile.getContentType(),size:bytes.length});
    const duplicate = job.status === 'complete';
    while(job.offset < job.size) {
      const offset = job.offset;
      putMediaChunk_(job,offset,bytes.slice(offset,offset+MEDIA_CHUNK_BYTES_));
      if (job.offset <= offset) throw new Error('Drive has not confirmed the next part. Retry to resume this file.');
    }
    if (!confirmMediaFile_(job)) throw new Error('Retry to verify the uploaded file.');
    return {duplicate,id:job.fileId,name:job.name,url:'https://drive.google.com/file/d/'+job.fileId+'/view',size:job.size,destination:batch.destination.name};
  });
}
function mediaHash_(value) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join(''); }

function registerNewMediaProject_(folder, name) {
  const sheet = hub_().getSheetByName('Project Register');
  if (!sheet) throw new Error('Create the Project Register before creating projects.');
  const records = mediaRegister_();
  const existing = records.find(record=>record.id===folder.getId());
  if (existing) return existing;
  const max = records.reduce((value,record)=>Math.max(value,Number(record.projectKey.replace(/^PRJ-/,''))||0),0);
  const projectKey = 'PRJ-'+String(max+1).padStart(6,'0');
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(text_);
  const values = {'Project ID':projectKey,'Project Name':safeCell_(name),'Status':'Active','Drive Folder ID':folder.getId(),'Open Drive Folder':folder.getUrl()};
  sheet.appendRow(headers.map(header=>values[header]||''));
  SpreadsheetApp.flush();
  return {projectKey,id:folder.getId(),name};
}
function assertBatchCanMove_(batchId) {
  const sheet = mediaLedger_();
  if (sheet.getLastRow()<2)return;
  const jobs = sheet.getRange(2,2,sheet.getLastRow()-1,1).getValues().map(row=>JSON.parse(row[0]));
  if(jobs.some(job=>job.kind==='file'&&job.batchId===batchId&&job.status!=='complete'&&!job.cancelled))throw new Error('Finish or cancel this batch’s transfers before moving it.');
}
