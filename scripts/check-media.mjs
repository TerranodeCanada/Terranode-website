import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import vm from 'node:vm';
const source = name => readFileSync(new URL('../workspace-app/'+name,import.meta.url),'utf8');
const config={owner:'owner@example.test',hub:'hub',projects:'root',intake:'intake',sourceParent:'sources',contactSheet:'Contacts',sourceSheet:'Sources',companySheet:'Companies',clientResponses:'Clients',vendorResponses:'Vendors',clientForm:'https://example.test/client',vendorForm:'https://example.test/vendor'};
let visitor=config.owner;
const folders=new Map();
const iterator=items=>{let position=0;return {hasNext:()=>position<items.length,next:()=>items[position++]};};
function folder(id,name,parent,description='') {
 const value={id,name,parent,description,trashed:false,getId(){return this.id;},getName(){return this.name;},getUrl(){return 'https://drive.google.com/drive/folders/'+this.id;},isTrashed(){return this.trashed;},getDescription(){return this.description;},setDescription(text){this.description=text;},getParents(){return iterator(this.parent?[folders.get(this.parent)]:[]);},getFolders(){return iterator([...folders.values()].filter(f=>f.parent===this.id));},getFoldersByName(name){return iterator([...folders.values()].filter(f=>f.parent===this.id&&f.name===name));},getFiles(){return iterator([]);}};
 folders.set(id,value);return value;
}
folder('root','Projects');folder('residential','Residential','root');folder('commercial','Commercial','root');
folder('project-a','Test project A','residential');folder('project-b','Test project B','commercial');folder('intake','General intake','root');folder('archive','98 — Archive','root');
folder('batch-a','2026-12-03 120000 — Upload — abcdef','project-a','Terranode media batch v2\n'+JSON.stringify({destinationId:'project-a'}));
folder('batch-b','2026-12-03 120000 — Upload — abcdef','project-b','Terranode media batch v2\n'+JSON.stringify({destinationId:'project-b'}));
let rows=[['Project ID','Project Name','Drive Folder ID'],['PRJ-A','Test project A','project-a'],['PRJ-B','Test project B','project-b']];
const jobs=new Map(),files=new Map(),sessions=new Map();
let serial=0,failAfterSave=false,denyPermission=false,forceWrongParent=false,pickerExpired=false;
const calls=[];
function response(status,body={},headers={},bytes=[]) {return {getResponseCode:()=>status,getContentText:()=>typeof body==='string'?body:JSON.stringify(body),getAllHeaders:()=>headers,getBlob:()=>({getBytes:()=>bytes})};}
const server=vm.createContext({
 PropertiesService:{getScriptProperties:()=>({getProperty:key=>key==='TERRANODE_CONFIG'?JSON.stringify(config):'0',setProperty(){}})},
 Session:{getEffectiveUser:()=>({getEmail:()=>config.owner}),getActiveUser:()=>({getEmail:()=>visitor}),getScriptTimeZone:()=> 'America/Toronto'},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 DriveApp:{getFolderById:id=>{if(!folders.has(id))throw new Error('Folder not found');return folders.get(id);}},
 ScriptApp:{getOAuthToken:()=> 'server-only-token'},
 Utilities:{getUuid:randomUUID,formatDate:()=> '2026-12-03 120000',base64Decode:value=>Array.from(Buffer.from(value,'base64')),DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,value)=>Array.from(createHash('sha256').update(typeof value==='string'?value:Buffer.from(value)).digest())},
 SpreadsheetApp:{flush(){}},
 UrlFetchApp:{fetch(url,options){
  calls.push({url,options});
  assert.equal(options.headers.Authorization,'Bearer server-only-token');
  if(url.includes('files/generateIds'))return response(200,{ids:['file-'+(++serial)]});
  if(url.includes('photospicker.googleapis.com')){
   if(pickerExpired)return response(401);
   if(url.endsWith('/sessions')&&options.method==='post')return response(200,{id:'picker-1',pickerUri:'https://photos.google.com/picker/test',pollingConfig:{pollInterval:'2s',timeoutIn:'30s'}});
   if(url.includes('/sessions/'))return response(200,{mediaItemsSet:true});
   const page2=url.includes('pageToken=page2');
   return response(200,{mediaItems:[{id:page2?'photo-b':'photo-a',type:'PHOTO',mediaFile:{filename:page2?'unique-photo-b.jpg':'unique-photo-a.jpg',mimeType:'image/jpeg',baseUrl:'https://lh3.googleusercontent.com/p/'+(page2?'b':'a')}}],...(!page2?{nextPageToken:'page2'}:{})});
  }
  if(url.includes('googleusercontent.com'))return response(206,{}, {'Content-Range':'bytes 0-2/3','Content-Type':'image/jpeg'},[7,8,9]);
  if(url.includes('/upload/drive/')&&options.method==='post'){
   const metadata=JSON.parse(options.payload);const uploadUrl='https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id='+metadata.id;
   if(files.has(metadata.id))return response(409);
   sessions.set(uploadUrl,{metadata,size:Number(options.headers['X-Upload-Content-Length']),bytes:[]});
   return response(200,'',{Location:uploadUrl});
  }
  if(sessions.has(url)){
   const session=sessions.get(url),range=options.headers['Content-Range'];
   if(range.startsWith('bytes */'))return response(308,{},session.bytes.length?{Range:'bytes=0-'+(session.bytes.length-1)}:{});
   const match=range.match(/^bytes (\d+)-(\d+)\/(\d+)$/);assert.equal(Number(match[1]),session.bytes.length);
   session.bytes.push(...options.payload);
   if(session.bytes.length===session.size){
    files.set(session.metadata.id,{...session.metadata,size:String(session.size),parents:forceWrongParent?['batch-b']:session.metadata.parents,bytes:session.bytes});
    if(failAfterSave){failAfterSave=false;throw new Error('Simulated lost final response');}
    return response(200,{id:session.metadata.id});
   }
   return response(308,{}, {Range:'bytes=0-'+(session.bytes.length-1)});
  }
  if(url.includes('/drive/v3/files/')){
   const id=decodeURIComponent(url.split('/files/')[1].split('?')[0]);
   if(folders.has(id))return response(200,{id,parents:[folders.get(id).parent],capabilities:{canAddChildren:!denyPermission},trashed:false});
   return files.has(id)?response(200,files.get(id)):response(404);
  }
  if(url.includes('/drive/v3/files?q=')){
   const q=new URL(url).searchParams.get('q'),parent=q.match(/^'([^']+)'/)[1];
   return response(200,{files:[...files.values()].filter(file=>file.parents.includes(parent)).map(file=>({id:file.id,name:file.name,size:file.size,mimeType:'image/jpeg',parents:file.parents}))});
  }
  throw new Error('Unexpected HTTP request');
 }}
});
for(const name of ['Code.gs','Media.gs','Photos.gs','Expenses.gs'])new vm.Script(source(name),{filename:name}).runInContext(server);
server.hub_=()=>({getSheetByName:()=>({getDataRange:()=>({getValues:()=>rows.map(row=>row.slice())})})});
server.mediaJob_=id=>jobs.has(id)?JSON.parse(JSON.stringify(jobs.get(id))):null;
server.saveMediaJob_=job=>jobs.set(job.id,JSON.parse(JSON.stringify(job)));
const run=code=>vm.runInContext(code,server);
assert.equal(run('getProjectMediaDirectory().projects.length'),2);
assert.ok(run('getProjectMediaDirectory().candidates.some(project=>project.id==="archive")'));
assert.throws(()=>run('mediaDestination_("archive",true)'),/no verified folder mapping/);
assert.throws(()=>run('mediaDestination_("",true)'),/no verified folder mapping/);
rows.push(['PRJ-A','Duplicate','project-b']);assert.throws(()=>run('mediaDestination_("project-a",true)'),/Duplicate/);rows.pop();
folder('duplicate-category','Residential','root');assert.throws(()=>run('mediaDestination_("project-a",true)'),/unique Drive folder/);folders.delete('duplicate-category');
folders.get('project-a').parent='archive';assert.throws(()=>run('mediaDestination_("project-a",true)'),/outside/);folders.get('project-a').parent='residential';
denyPermission=true;assert.throws(()=>run('beginMediaUpload("batch-a",{requestId:"device-request-000001",name:"a.jpg",mime:"image/jpeg",size:3})'),/permission/);denyPermission=false;
const upload=run('beginMediaUpload("batch-a",{requestId:"device-request-000001",name:"unique-device-a.jpg",mime:"image/jpeg",size:3})');
failAfterSave=true;
assert.throws(()=>run('uploadMediaChunk("device-request-000001",0,"AQID")'),/Retry/);
assert.equal(files.size,1);
const retried=run('uploadMediaChunk("device-request-000001",0,"AQID")');
assert.equal(retried.status,'complete');assert.equal(files.size,1);assert.deepEqual(files.get(retried.fileId).parents,['batch-a']);
assert.deepEqual(files.get(retried.fileId).bytes,[1,2,3]);
assert.equal(run('getProjectMedia("project-a","batch-a","").items.length'),1);
assert.equal(run('getProjectMedia("project-b","batch-b","").items.length'),0);
assert.throws(()=>run('getProjectMedia("project-b","batch-a","")'),/outside/);
assert.throws(()=>run('beginMediaUpload("batch-b",{requestId:"device-request-000001",name:"unique-device-a.jpg",mime:"image/jpeg",size:3})'),/different file or project/);
folders.get('batch-a').parent='project-b';assert.throws(()=>run('uploadMediaChunk("device-request-000001",0,"AQID")'),/moved/);folders.get('batch-a').parent='project-a';
run('beginMediaUpload("batch-a",{requestId:"device-request-000002",name:"partial.jpg",mime:"image/jpeg",size:3})');run('cancelMediaTransfer("device-request-000002")');
assert.throws(()=>run('uploadMediaChunk("device-request-000002",0,"AQID")'),/cancelled/);
run('beginMediaUpload("batch-a",{requestId:"device-request-000002",name:"partial.jpg",mime:"image/jpeg",size:3})');assert.equal(run('uploadMediaChunk("device-request-000002",0,"AQID").status'),'complete');
forceWrongParent=true;
run('beginMediaUpload("batch-a",{requestId:"device-request-000003",name:"wrong-parent.jpg",mime:"image/jpeg",size:3})');
assert.throws(()=>run('uploadMediaChunk("device-request-000003",0,"AQID")'),/does not match/);forceWrongParent=false;
run('startPhotosSelection("batch-b")');
assert.equal(run('getPhotosSelection("picker-1","").nextPageToken'),'page2');
const imported=run('beginPhotoImport("picker-1","photo-b")');
assert.equal(imported.status,'complete');assert.deepEqual(files.get(imported.fileId).parents,['batch-b']);
assert.deepEqual(files.get(imported.fileId).bytes,[7,8,9]);
assert.equal(run('beginPhotoImport("picker-1","photo-b").fileId'),imported.fileId);
assert.throws(()=>run('beginPhotoImport("picker-1","foreign-item")'),/outside your/);
pickerExpired=true;assert.throws(()=>run('getPhotosSelection("picker-1","")'),/expired/);pickerExpired=false;
run('closePhotosSelection("picker-1")');assert.throws(()=>run('getPhotosSelection("picker-1","")'),/cancelled/);
assert.ok(!JSON.stringify(upload).includes('token'));assert.ok(!JSON.stringify(imported).includes('uploadUrl'));
// A video larger than the old 45 MB limit enters the resumable path without reading it into memory.
assert.equal(run('beginMediaUpload("batch-a",{requestId:"large-request-000001",name:"large.mov",mime:"video/quicktime",size:500000000}).size'),500000000);
for(const account of ['','dp@terranode.ca','outsider@example.test']){
 visitor=account;
 for(const rpc of ['getProjectMediaDirectory()','getProjectMedia("project-a")','beginMediaUpload()','uploadMediaChunk()','cancelMediaTransfer()','startPhotosSelection()','getPhotosSelection()','beginPhotoImport()','advancePhotoImport()','closePhotosSelection()'])assert.throws(()=>run(rpc),/limited to info/);
}
visitor=config.owner;
// Non-media destinations must stay inside the configured workspace, including in previews.
assert.throws(()=>run('expenseFinanceFolder_("Company Expenses")'),/not configured/);
folder('company','QA Company');folders.get('root').parent='company';
folder('finance','Money & Legal','company');folder('expenses','Company Expenses','finance');
run('TN_CONFIG_CACHE_.financeParent="finance";TN_CONFIG_CACHE_.companyExpenses="expenses"');
assert.equal(run('expenseFinanceFolder_("Company Expenses").getId()'),'expenses');
folder('other-company','Other company');folders.get('finance').parent='other-company';
assert.throws(()=>run('expenseFinanceFolder_("Company Expenses")'),/hierarchy/);
folders.get('finance').parent='company';folders.get('expenses').parent='company';
assert.throws(()=>run('expenseFinanceFolder_("Company Expenses")'),/hierarchy/);
folders.get('expenses').parent='finance';
assert.equal(run('expenseProjects_().length'),2);
folder('duplicate-project','Test project A','residential');
assert.throws(()=>run('createProjectFolder("Residential","Test project A")'),/Multiple folders/);
folders.delete('duplicate-project');
assert.equal(run('createProjectFolder("Residential","Test project A").id'),'project-a');
folder('unregistered','Unregistered','residential');
assert.throws(()=>run('createProjectFolder("Residential","Unregistered")'),/no verified folder mapping/);
folder('sources','Operations','company');folder('source-1','Terranode Contact Originals','sources');
assert.equal(run('sourceFolder_().getId()'),'source-1');
folder('source-2','Terranode Contact Originals','sources');
assert.throws(()=>run('sourceFolder_()'),/Multiple Contact Originals/);
// Exercise the real client queue. Changing the selected project during begin-upload must not rebind it.
const requests=[],elements=new Map();
const element=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',classList:{toggle(){}},setAttribute(){},value:''});return elements.get(id);};
const client=vm.createContext({console,crypto:{randomUUID},setTimeout,clearTimeout,window:{addEventListener(){}},document:{getElementById:element},FileReader:class{readAsDataURL(){this.result='data:image/jpeg;base64,AQID';this.onload();}}});
new vm.Script(source('WorkspaceClient1.html').replace(/<\/?script>/g,'')).runInContext(client);
new vm.Script(source('WorkspaceClient2.html').replace(/<\/?script>/g,'')).runInContext(client);
const ui=code=>vm.runInContext(code,client);
ui('mediaRender=()=>{};loadProjectMedia=async()=>{}');
client.capture=(name,args)=>{requests.push({name,args});if(name==='beginMediaUpload'){ui('mediaDestination="project-b";lastBatch={id:"batch-b"}');return Promise.resolve({id:'job-a',size:3,offset:0,status:'pending'});}return Promise.resolve({id:'job-a',size:3,offset:3,status:'complete',url:'https://example.test/saved'});};
client.google={script:{get run(){let success,failure;return new Proxy({withSuccessHandler(fn){success=fn;return this;},withFailureHandler(fn){failure=fn;return this;}},{get(target,key){return key in target?target[key]:(...args)=>client.capture(key,args).then(success,failure);}});}}};
ui('mediaQueue=[{requestId:"client-request-000001",name:"a.jpg",batchId:"batch-a",destinationId:"project-a",destination:"Test project A",file:{name:"a.jpg",size:3,type:"image/jpeg",slice(){return {}}},status:"queued"}]');
await ui('processMediaQueue()');
assert.equal(requests[0].args[0],'batch-a');assert.equal(requests[1].args[0],'job-a');assert.equal(ui('mediaQueue[0].destinationId'),'project-a');assert.equal(ui('mediaQueue[0].status'),'complete');
console.log('PASS: registry and ancestry, ambiguous mappings, owner-only access, durable retries, saved-parent verification, project isolation, cancellation, Photos pagination/membership/expiry, large-file initiation and project switching. Google APIs were simulated.');
