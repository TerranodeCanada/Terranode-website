/* Google Photos Picker integration for the current owner-only deployment.
 * ScriptApp supplies the owner's token. Never expose it or base URLs to the client.
 */
function photosJson_(path,options) {
  return mediaResponseJson_(mediaFetch_('https://photospicker.googleapis.com/v1/'+path,options),'Google Photos');
}
function photosSession_(id) {
  const session = mediaJob_('photos_'+text_(id));
  if (!session || session.kind !== 'photos' || session.closed) throw new Error('This Google Photos selection expired or was cancelled. Choose from Google Photos again.');
  verifiedMediaBatch_(session.batchId);
  return session;
}
function startPhotosSelection(batchId) {
  checkWebUser_();
  verifiedMediaBatch_(batchId);
  const session = photosJson_('sessions',{method:'post',contentType:'application/json',payload:'{}'});
  if (!session.id || !/^https:\/\/photos\.google\.com\//.test(session.pickerUri)) throw new Error('Google Photos did not provide a valid selection link.');
  mediaLock_(() => saveMediaJob_({id:'photos_'+session.id,kind:'photos',batchId,sessionId:session.id,closed:false}));
  return {id:session.id,pickerUri:session.pickerUri,pollingConfig:session.pollingConfig||{},expireTime:session.expireTime||''};
}
function getPhotosSelection(sessionId,pageToken) {
  checkWebUser_();
  photosSession_(sessionId);
  const session = photosJson_('sessions/'+encodeURIComponent(sessionId));
  if (!session.mediaItemsSet) return {ready:false,pollingConfig:session.pollingConfig||{},expireTime:session.expireTime||''};
  const page = photosJson_('mediaItems?sessionId='+encodeURIComponent(sessionId)+'&pageSize=100'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
  return {ready:true,items:(page.mediaItems||[]).map(item=>({id:item.id,name:item.mediaFile?.filename||'Photo',type:item.type,mime:item.mediaFile?.mimeType||'',created:item.createTime||''})),nextPageToken:page.nextPageToken||''};
}
function closePhotosSelection(sessionId) {
  checkWebUser_();
  return mediaLock_(() => {
    const session = photosSession_(sessionId);
    session.closed = true;
    saveMediaJob_(session);
    const response = mediaFetch_('https://photospicker.googleapis.com/v1/sessions/'+encodeURIComponent(sessionId),{method:'delete'});
    if (![200,204,404,410].includes(response.getResponseCode())) mediaResponseJson_(response,'Google Photos');
    return {closed:true};
  });
}
function pickedPhoto_(sessionId,mediaId) {
  photosSession_(sessionId);
  let pageToken = '';
  do {
    const page = photosJson_('mediaItems?sessionId='+encodeURIComponent(sessionId)+'&pageSize=100'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
    const item = (page.mediaItems||[]).find(item=>item.id===mediaId);
    if (item) return item;
    pageToken = page.nextPageToken||'';
  } while(pageToken);
  throw new Error('This item is outside your Google Photos selection. Choose it again.');
}
function photoBytes_(item,offset) {
  const file = item.mediaFile||{}, video = item.type === 'VIDEO';
  const status = file.mediaFileMetadata?.videoMetadata?.processingStatus;
  if (video && status && status !== 'READY') throw new Error('Google Photos is still processing this video. Retry when it is ready.');
  // Accept only the authenticated Google media host returned by Picker.
  if (!/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(file.baseUrl||'')) throw new Error('Google Photos returned an unsupported media download address.');
  const url = file.baseUrl + (video?'=dv':'=d');
  const response = mediaFetch_(url,{headers:{Range:'bytes='+offset+'-'+(offset+MEDIA_CHUNK_BYTES_-1)}});
  const code = response.getResponseCode();
  if (![200,206].includes(code)) mediaResponseJson_(response,'Google Photos');
  const bytes = response.getBlob().getBytes();
  if (code === 200) {
    if (offset !== 0 || bytes.length > MEDIA_CHUNK_BYTES_) throw new Error('Google Photos cannot transfer this file in parts. Download it from Photos and use Upload from device.');
    return {bytes,size:bytes.length,mime:mediaHeader_(response,'Content-Type').split(';')[0]||file.mimeType};
  }
  const range = mediaHeader_(response,'Content-Range').match(/^bytes (\d+)-(\d+)\/(\d+)$/);
  if (!range || Number(range[1])!==offset || Number(range[2])-offset+1!==bytes.length || bytes.length>MEDIA_CHUNK_BYTES_) throw new Error('Google Photos returned an unexpected file part. Retry the selection.');
  return {bytes,size:Number(range[3]),mime:mediaHeader_(response,'Content-Type').split(';')[0]||file.mimeType};
}
function beginPhotoImport(sessionId,mediaId) {
  checkWebUser_();
  return mediaLock_(() => {
    const selection = photosSession_(sessionId);
    const item = pickedPhoto_(sessionId,mediaId);
    const requestId = mediaHash_(selection.batchId+'|google-photos|'+mediaId);
    const existing = mediaJob_(requestId);
    if (existing) {
      existing.source = {sessionId,mediaId}; existing.cancelled = false;
      saveMediaJob_(existing);
      mediaUploadOffset_(existing);
      return publicMediaJob_(existing);
    }
    const content = photoBytes_(item,0);
    let name = item.mediaFile.filename;
    // Google returns a transcoded video. Match the extension to the returned MIME type.
    if (item.type==='VIDEO' && content.mime==='video/mp4') name=name.replace(/\.[^.]+$/,'')+'.mp4';
    const job = mediaUploadJob_(selection.batchId,{requestId,name,mime:content.mime,size:content.size,source:{sessionId,mediaId}});
    return putMediaChunk_(job,0,content.bytes);
  });
}
function advancePhotoImport(requestId) {
  checkWebUser_();
  return mediaLock_(() => {
    const job = mediaJob_(mediaRequestId_(requestId));
    if (!job?.source || job.kind!=='file') throw new Error('Start a Google Photos import first.');
    if (job.cancelled) throw new Error('This transfer was cancelled. Select Retry to resume it.');
    verifiedMediaBatch_(job.batchId);
    mediaUploadOffset_(job);
    if (job.status==='complete') return publicMediaJob_(job);
    const selection = photosSession_(job.source.sessionId);
    if (selection.batchId !== job.batchId) throw new Error('This Photos selection belongs to a different upload folder.');
    const item = pickedPhoto_(job.source.sessionId,job.source.mediaId);
    const content = photoBytes_(item,job.offset);
    if (content.size !== job.size || content.mime !== job.mime) throw new Error('The Google Photos download changed. Start a new batch for this item.');
    return putMediaChunk_(job,job.offset,content.bytes);
  });
}
