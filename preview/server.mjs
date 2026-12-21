// Loopback review service. The Render deployment still serves the generated static files.
import http from 'node:http';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { cpSync, createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { basename, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectFile } from '../site/project-paths.mjs';
import { renderCatalog, siteRoot, escape, validSlug } from '../site/render.mjs';
import { PhotoError, processPhoto, uploadLimit } from './media.mjs';
import { actionOnProject, clean, createProject, currentRelease, day, draftCatalog, normaliseSubmission, openStore, projectFor,
  recordResponse, restoreRelease, routeResponse, saveProject, saveUploadedPhoto, stages, types, updateRecord, userNames, UserError } from './store.mjs';

const previewRoot=fileURLToPath(new URL('./',import.meta.url));
const uiRoot=join(previewRoot,'ui');
const typesByExtension={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png',
  '.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2',
  '.vtt':'text/vtt; charset=utf-8','.mp4':'video/mp4','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const formPages={'start.html':'enquiry','change-request.html':'change','trade-partner.html':'trade'};
const fieldIds={
  enquiry:{fullName:'295311071',email:'1142741303',detail:'442279960', projectType:'677959212',location:'1343677549',timing:'1714427625',
    planning:'193027526',budget:'1278472679',method:'1404432297',phone:'409306845',organisation:'974166007',consent:'1192965690'},
  change:{project:'1644672299',detail:'896002849',timing:'1836085938',fullName:'298979714',contact:'439245511'},
  trade:{organisation:'1179619659',service:'685585563',fullName:'1685253772',email:'985885968',phone:'1078667874',location:'1850467636',
    region:'1573465596',availability:'1570297288',website:'1606889889',insurance:'383010851',notes:'1894043225'}
};
const assetName= /^photo-[a-f0-9]{24}-\d{1,4}\.jpg$/;
const payloadLimit=1024*1024;
const hours=60*60*1000;
const dateRange=[7,30,90];
const formTitle={enquiry:'project enquiry',change:'change request',trade:'trade introduction'};
const isId=value=>typeof value==='string'&&/^[A-Za-z0-9-]{12,80}$/.test(value);

function send(res,status,content,contentType='text/html; charset=utf-8') {
  res.writeHead(status,{'Content-Type':contentType});res.end(content);
}
const json=(res,status,data)=>send(res,status,JSON.stringify(data),'application/json; charset=utf-8');
const redirect=(res,path)=>{res.writeHead(303,{Location:path});res.end();};
function file(res,req,root,name,opts={}) {
  const path=resolve(root,name);
  if(!path.startsWith(resolve(root)+sep)||!existsSync(path)||!statSync(path).isFile()) throw new UserError('This file is unavailable.',404);
  const contentType=opts.attachment?'application/octet-stream':typesByExtension[extname(name)]||'application/octet-stream';
  const size=statSync(path).size;
  const head={'Content-Type':contentType,'Content-Length':size};
  if (opts.attachment) head['Content-Disposition']='attachment; filename="private-original.'+extname(name).slice(1)+'"';
  // Video playback in Safari can request a byte range for the existing service film.
  const range=extname(name)==='.mp4' && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  if(range) {
    const start=+range[1], end=Math.min(range[2]?+range[2]:size-1,size-1);
    if(start>end || start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;}
    res.writeHead(206,{...head,'Accept-Ranges':'bytes','Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${size}`});
    if(req.method==='HEAD')res.end();else createReadStream(path,{start,end}).pipe(res);
    return;
  }
  res.writeHead(200,head);
  if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
}
async function read(req,max) {
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>max) {
      req.resume();
      throw new UserError('This request exceeds the preview size limit.',413);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  let value;
  try {value=JSON.parse(await read(req,payloadLimit));}
  catch(error) {if(error instanceof UserError) throw error;throw new UserError('Send valid JSON.');}
  if(!value || typeof value!=='object'||Array.isArray(value)) throw new UserError('Send a JSON object.');
  return value;
}
const chromeAsset=(path,type)=>path.startsWith('/workspace-ui/') && path.endsWith(type);
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(/;\s*/).filter(x=>x.includes('=')).map(x=>x.split(/=(.*)/s,2)));
const toFormPayload=(fields,keys)=>Object.fromEntries(Object.entries(keys).map(([name,id])=>[name,fields.get('entry.'+id)||'']));

function editForPreview(html,page,draft='') {
  html=html.replace(/<meta name="robots" content="[^"]*">/,'<meta name="robots" content="noindex, nofollow">');
  if(formPages[page]) {
    const kind=formPages[page];
    html=html.replace(/(<form[^>]*\baction=")[^"]+("[^>]*>)/,`$1/preview-intake/${kind}$2`)
      .replace(/ target="_blank" rel="noopener" data-native-form/,' data-native-form')
      .replace(/<a href="https:\/\/docs\.google\.com\/forms\/d\/e\/[^"]+\/viewform"[^>]*>[\s\S]*?<\/a>/g,'')
      .replace(/<p class="fine">[\s\S]*?<\/p>/, '<p class="fine">Preview form. Use sample details. The response stays on this computer.</p>')
      .replace('</head>',`<script defer src="/workspace-ui/intake.js" data-kind="${kind}"></script></head>`);
  }
  if(page==='team.html') html=html.replace(/href="https:\/\/script\.google\.com\/[^"]+"/g,'href="/workspace"')
    .replace('Continue to secure sign in','Open Workspace preview')
    .replace('Use your approved Terranode account to open contacts and project media.','Open the sample Workspace to review enquiries, edit projects and publish to this private preview.');
  const previewMessage=draft? 'Draft preview · ' + draft : 'Private site preview';
  return html.replace('</body>',`<aside class="tn-preview-strip" aria-label="Preview tools"><span>${escape(previewMessage)}</span><a href="/workspace${draft?'#project/'+encodeURIComponent(draft)+'/publishing':''}">${draft?'Back to editor':'Open Workspace'} <span aria-hidden="true">↗</span></a></aside></body>`)
    .replace('</head>','<link rel="stylesheet" href="/workspace-ui/preview-public.css"></head>');
}

function report(state,clock) {
  const now=+clock();
  const estimate=range=>now-range*86400000;
  const slices=dateRange.map(range=>{
    const verified=state.responses.filter(r=>r.input.kind==='enquiry');
    const sum=(values,begin,end)=>values.filter(at=>Date.parse(at)>=begin&&Date.parse(at)<end).length;
    const started=Object.values(state.starts);
    const confirmed=verified.map(r=>r.receivedAt);
    const received=state.register.filter(r=>r.kind==='enquiry').map(r=>r.receivedAt);
    const trend=Array.from({length:7},(_,i)=>{const lo=estimate(range*(7-i)/7),hi=estimate(range*(6-i)/7);return {date:day(new Date(lo)),count:sum(confirmed,lo,hi+1)};});
    return {range,opened:sum(started,estimate(range),now+1),confirmed:sum(confirmed,estimate(range),now+1),
      matched:sum(received,estimate(range),now+1),previous:sum(confirmed,estimate(range*2),estimate(range)),trend};
  });
  return {slices,updatedAt:state.lastSync,sourceStates:[
    {name:'Website enquiries',state:'Preview data',text:'Counts from the local response register. Compare starts, confirmed submissions and synced enquiries.'},
    {name:'Google Search Console',state:'Setup needed',text:'Verify ownership, then authorize the standalone reporting connector. Search clicks and impressions appear after the first successful refresh.'},
    {name:'Google Analytics 4',state:'Setup needed',text:'Authorize the correct property and verify collection before showing visits, engagement or confirmed conversions.'},
    {name:'AI referral traffic',state:'Awaiting GA4',text:'Only identifiable referring visits appear here when Analytics is connected.'},
    {name:'AI search benchmark',state:'Existing schedule',text:'The private Hub records Monday checks. Mentions and citations come from a controlled search sample.'},
    {name:'Competitor search monitoring',state:'Awaiting source',text:'See the evidence in the existing AI checks tab. This preview has no scheduled job.'}
  ]};
}

export function createPreview({port=4326,dataDirectory,accessCode,clock=()=>new Date(),allowTestControl=true,googleQA=null}) {
  const base=resolve(dataDirectory);
  const releasesRoot=join(base,'releases');
  const derivatives=join(base,'derivatives');
  mkdirSync(releasesRoot,{recursive:true,mode:0o700});
  const store=openStore(join(base,'workspace.json'),clock);
  const hash=createHash('sha256');
  // Every public template is copied into the cached preview, including About.
  for(const name of readdirSync(siteRoot).filter(file => /\.(html|css|js)$/.test(file)).sort()) {
    hash.update(readFileSync(join(siteRoot,name)));
  }
  const buildKey=hash.digest('hex').slice(0,10);
  const releaseRoot=id=>join(releasesRoot,id);
  const hasAsset=path=>path.startsWith('assets/published/') ? assetName.test(basename(path)) && existsSync(join(derivatives,basename(path))) : existsSync(join(siteRoot,path));
  function materialize(release) {
    const output=releaseRoot(release.id+'-'+buildKey);
    if(existsSync(output)) return output;
    const candidate=output+'.building';
    try {
      cpSync(siteRoot,candidate,{recursive:true,errorOnExist:true,force:false});
      for (const [name,body] of renderCatalog(release.projects)) writeFileSync(join(candidate,name),body);
      const photos=release.projects.flatMap(project=>project.photos).flatMap(photo=>photo.variants).map(variant=>variant.file);
      for (const path of new Set(photos.filter(photo=>photo.startsWith('assets/published/')))) {
        if (!hasAsset(path)) throw new UserError('A cleared image could not be written. Staging is still on the last release.',422);
        mkdirSync(join(candidate,'assets/published'),{recursive:true});
        cpSync(join(derivatives,basename(path)),join(candidate,path));
      }
      writeFileSync(join(candidate,'robots.txt'),'User-agent: *\nDisallow: /\n');
      // The staging HTTP wrapper blocks form writes to production and adds noindex.
      // The files remain normal static release artifacts.
      renameSync(candidate,output);
      return output;
    } finally {
      if(existsSync(candidate)) rmSync(candidate,{recursive:true,force:true});
    }
  }
  function snapshot() {
    const state=store.view();
    return {today:day(clock()),liveProjects:currentRelease(state).projects,projects:state.projects.map(({history,...project})=>({...project,hasHistory:history.length>0})),
      releases:state.releases.map(({projects,id,at,title})=>({id,at,title,count:projects.length})),
      currentRelease:state.currentRelease,records:state.register.slice().sort((a,b)=>b.receivedAt.localeCompare(a.receivedAt)),contacts:state.contacts,alerts:state.alerts,receipts:state.receipts,
      failedUploads:state.failedUploads,responses:state.responses.map(({key,hash,input,...response})=>({...response,kind:input.kind})),
      lastSync:state.lastSync,reports:report(state,clock),options:{stages,userNames},testControls:allowTestControl,googleQaImport:Boolean(googleQA)};
  }
  const localSessions=new Map();
  const origin=()=>`http://127.0.0.1:${server.address()?.port||port}`;
  const sameCode=(supplied)=>{
    const hash=value=>createHash('sha256').update(String(value)).digest();
    return timingSafeEqual(hash(supplied),hash(accessCode));
  };
  const sessionId=req=>cookies(req).tn_preview;
  const authorized=req=>(localSessions.get(sessionId(req))||0)>Date.now();
  function requireSession(req) {if(!authorized(req)) throw new UserError('Open the private Workspace with your local preview code.',401);}
  function requireOrigin(req) {
    if(req.headers.origin!==origin()&&!((req.headers.origin===undefined||req.headers.origin==='null')&&req.headers['sec-fetch-site']==='same-origin')) throw new UserError('Open the form on the same preview address.',403);
  }
  const failures=new Map();
  let rejectedLogins=0, loginReset=0, processingPhotos=0;
  const server=http.createServer(async (req,res)=>{
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    const expected=new URL(origin()).host;
    if (req.headers.host!==expected) {json(res,403,{message:'Open the review server using its loopback address.'});return;}
    let path='';
    try {
      const url=new URL(req.url,origin());
      path=decodeURIComponent(url.pathname);
      if(path.includes('\0') || path.includes('\\')) throw new UserError('Invalid address.',400);
      const method=req.method;
      const reading=method==='GET'||method==='HEAD';
      if(!reading) requireOrigin(req);
      if(path==='/health'&&reading)return json(res,200,{mode:'local-preview',release:store.view().currentRelease});
      if(path==='/workspace'&&reading) return file(res,req,uiRoot,authorized(req)?'index.html':'sign-in.html');
      if(path==='/workspace/session'&&method==='POST') {
        if(Date.now()>loginReset){rejectedLogins=0;loginReset=Date.now()+5*60*1000;}
        if(rejectedLogins>=12) throw new UserError('Wait five minutes and try the preview code again.',429);
        const fields=new URLSearchParams((await read(req,4096)).toString());
        if(!sameCode(fields.get('code')||'')){
          rejectedLogins++;
          return redirect(res,'/workspace?code=invalid');
        }
        rejectedLogins=0;
        const key=randomBytes(32).toString('base64url');
        localSessions.set(key,Date.now()+12*hours);
        res.setHeader('Set-Cookie','tn_preview='+key+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200');
        return redirect(res,'/workspace');
      }
      if(path==='/workspace/sign-out'&&method==='POST'){
        localSessions.delete(sessionId(req));
        res.setHeader('Set-Cookie','tn_preview=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return redirect(res,'/workspace');
      }
      if(reading && ['css','js'].some(extension=>chromeAsset(path,'.'+extension)) && /^[\w.-]+$/.test(path.slice(14))) return file(res,req,uiRoot,path.slice(14));
      if(path.startsWith('/api/')) {
        requireSession(req);
        if(path==='/api/workspace'&&reading) return json(res,200,snapshot());
        if(path==='/api/projects'&&method==='POST'){
          const input=await readJson(req);
          return json(res,201,store.change((state,now)=>createProject(state,input,now)));
        }
        const projectRoute=/^\/api\/projects\/([a-z0-9-]+)(?:\/(photos|actions))?$/.exec(path);
        if(projectRoute) {
          const [,slug,sub]=projectRoute;
          if(!sub&&method==='PATCH'){
            const input=await readJson(req);
            return json(res,200,store.change((state,now)=>saveProject(projectFor(state,slug),input,now)));
          }
          if(sub==='actions'&&method==='POST'){
            const input=await readJson(req);
            return json(res,200,store.change((state,now)=>actionOnProject(state,projectFor(state,slug),input,now,{hasAsset,materialize})));
          }
          if(sub==='photos'&&method==='POST'){
            projectFor(store.view(),slug);
            const name=basename(decodeURIComponent(String(req.headers['x-upload-name']||'Photo'))).slice(0,140);
            if(processingPhotos>=2) throw new UserError('The image converter is busy. Retry this photo in a moment.',429);
            processingPhotos++;
            try {
              const bytes=await read(req,uploadLimit);
              if(failures.delete('photo'))throw new UserError('The test upload was interrupted. Retry this file.',503);
              const digest=createHash('sha256').update(bytes).digest('hex');
              const existing=projectFor(store.view(),slug).photos.find(photo=>photo.digest===digest);
              if(existing) return json(res,200,{photo:existing,duplicate:true});
              const photo=await processPhoto(bytes,name,base);
              return json(res,201,store.change((state,now)=>saveUploadedPhoto(state,projectFor(state,slug),photo,now)));
            } catch(error) {
              const message=error instanceof PhotoError||error instanceof UserError ? error.message : 'The photo could not be saved.';
              store.change((state,now)=>{state.failedUploads=state.failedUploads.filter(item=>!(item.project===slug&&item.file===name));
                state.failedUploads.unshift({project:slug,file:name,message,at:now.toISOString()});});
              throw error;
            } finally {processingPhotos--;}
          }
        }
        const asset=/^\/api\/media\/(original|thumbnail)\/([a-z0-9.-]+)$/.exec(path);
        if(asset&&reading){
          const mode=asset[1];
          const exists=store.view().projects.some(project=>project.photos.some(photo=>mode==='original'?photo.original===asset[2]:
            photo.variants.some(variant=>variant.file==='assets/published/'+asset[2])));
          if(!exists)throw new UserError('This image could not be found.',404);
          return file(res,req,mode==='original'?join(base,'originals'):derivatives,asset[2],{attachment:mode==='original'});
        }
        const record=/^\/api\/records\/([A-Z0-9-]+)$/.exec(path);
        if(record && method==='PATCH') {
          const input=await readJson(req);
          return json(res,200,store.change((state,now)=>updateRecord(state,record[1],input,now)));
        }
        const reconcile=/^\/api\/responses\/([A-Z0-9-]+)\/route$/.exec(path);
        if(reconcile&&method==='POST') {
          return json(res,200,store.change((state,now)=>{
            const response=state.responses.find(item=>item.id===reconcile[1]);
            if(!response) throw new UserError('The original response was not found.',404);
            return routeResponse(state,response,now);
          }));
        }
        if(path==='/api/releases/restore' && method==='POST') {
          const input=await readJson(req);
          const release=store.change((state,now)=>restoreRelease(state,input.id,now,materialize));
          return json(res,200,{release:release.id});
        }
        if(path==='/api/receipts'&&method==='POST') {
          const name=basename(decodeURIComponent(String(req.headers['x-upload-name']||'Receipt'))).slice(0,120);
          if(!/\.(pdf|jpe?g|png|webp|heic)$/i.test(name)) throw new UserError('Choose a PDF or photo receipt.');
          const bytes=await read(req,8*1024*1024);
          if(!bytes.length) throw new UserError('Choose a nonempty receipt file.');
          const digest=createHash('sha256').update(bytes).digest('hex');
          const root=join(base,'receipts');mkdirSync(root,{recursive:true,mode:0o700});
          writeFileSync(join(root,digest),bytes,{mode:0o600});
          return json(res,201,store.change((state,now)=>{
            const existing=state.receipts.find(receipt=>receipt.digest===digest);
            if(existing)return existing;
            const item={name,digest,at:now.toISOString(),status:'Awaiting review'};
            state.receipts.unshift(item);return item;
          }));
        }
        if(path==='/api/test/google-response'&&method==='POST'&&allowTestControl&&googleQA){
          const row=await readJson(req);
          if(row.sheet!==googleQA.sheet||row.tab!==googleQA.tab||!Number.isSafeInteger(row.row)||row.row<2||
             !/^[^@]+@example\.test$/i.test(row.email)||!/^\d{4}-\d{2}-\d{2}T/.test(row.receivedAt)){
            throw new UserError('Use a sample row from the configured private Google QA sheet.',422);
          }
          const date=new Date(row.receivedAt);
          if(!Number.isFinite(+date))throw new UserError('Use the recorded form timestamp.',422);
          const key=createHash('sha256').update([row.sheet,row.tab,row.row].join(':')).digest('hex');
          const marker='\n\nProject reference — ';
          const idea=String(row.detail||'');
          const boundary=idea.lastIndexOf(marker);
          const input=normaliseSubmission('enquiry',{...row,
            detail:boundary<0?idea:idea.slice(0,boundary),
            reference:boundary<0?'':idea.slice(boundary+marker.length)});
          return json(res,200,store.change((state,now)=>{
            const response=recordResponse(state,key,input,date);
            response.source={type:'Google Forms QA',tab:row.tab,row:row.row};
            return routeResponse(state,response,now);
          }));
        }
        if(path==='/api/test/next'&&method==='POST'&&allowTestControl){
          const input=await readJson(req);
          if(!['photo','timeout','sync'].includes(input.failure)) throw new UserError('Choose a test failure.');
          failures.set(input.failure,true);
          return json(res,200,{armed:input.failure});
        }
        if(path==='/api/test/failures'&& method==='DELETE'&&allowTestControl){
          failures.clear();
          return json(res,200,{armed:null});
        }
        throw new UserError('That Workspace action could not be found.',404);
      }
      if(path==='/preview-intake/start'&&method==='POST') {
        const {key}=await readJson(req);
        if(!isId(key))throw new UserError('Refresh the preview form.');
        store.change((state,now)=>{if(!state.starts[key])state.starts[key]=now.toISOString();});
        return json(res,200,{started:true});
      }
      const intakeRoute=/^\/preview-intake\/(enquiry|change|trade)$/.exec(path);
      if(intakeRoute && method==='POST') {
        const kind=intakeRoute[1];
        const js=(req.headers['content-type']||'').startsWith('application/json');
        let payload;
        if(js) payload=await readJson(req);
        else {
          const fields=new URLSearchParams((await read(req,128*1024)).toString());
          payload=toFormPayload(fields,fieldIds[kind]);
          if(payload.contact){
            if(payload.contact.includes('@'))payload.email=payload.contact;
            else payload.phone=payload.contact;
          }
          payload.consent=Boolean(payload.consent);
        }
        const key=js?req.headers['idempotency-key']:randomUUID();
        if(!isId(key)) throw new UserError('Reload the preview form and try again.',400);
        const input=normaliseSubmission(kind,payload);
        if(input.method==='Phone' && !input.phone) throw new UserError('Enter your phone number.');
        const skip=failures.delete('sync');
        const report=store.change((state,now)=>{
          const response=recordResponse(state,key,input,now);
          if (!skip) routeResponse(state,response,now);
          else if(response.sync!=='Linked') response.sync='Needs recovery';
          return {receipt:response.id,received:response.receivedAt};
        });
        if(failures.delete('timeout'))throw new UserError('Confirmation did not arrive. Try again with the same details.',503);
        if(js)return json(res,200,report);
        return send(res,200,`<main><h1>Your ${formTitle[kind]} was received</h1><p>Preview receipt ${report.receipt}</p><a href="/">Back to Terranode</a></main>`);
      }
      if(path==='/robots.txt'&&reading)return send(res,200,'User-agent: *\nDisallow: /\n','text/plain; charset=utf-8');
      if(reading) {
        const draft=/^\/draft\/([a-z0-9-]+)\/(.*)$/.exec(path);
        if(draft) {
          requireSession(req);
          const project=projectFor(store.view(),draft[1]);
          const name=draft[2] ? validSlug(draft[2]) ? draft[2]+'.html' : draft[2] : projectFile(project);
          if(name.startsWith('assets/published/')&&assetName.test(basename(name)))return file(res,req,derivatives,basename(name));
          const pages=renderCatalog(draftCatalog(store.view(),project));
          if(pages.has(name)||name.endsWith('.html')&&existsSync(join(siteRoot,basename(name)))&&name===basename(name)) {
            return send(res,200,editForPreview(pages.get(name)??readFileSync(join(siteRoot,name),'utf8'),name,project.slug));
          }
          return file(res,req,siteRoot,name);
        }
        const requested=path.slice(1)||'index.html';
        const root=materialize(currentRelease(store.view()));
        const name=validSlug(requested)&&existsSync(join(root,requested+'.html')) ? requested+'.html' : requested;
        if(name.endsWith('.html') && name===basename(name) && existsSync(join(root,name))) {
          return send(res,200,editForPreview(readFileSync(join(root,name),'utf8'),name));
        }
        return file(res,req,root,name);
      }
      throw new UserError('Action not available.',405);
    } catch (error) {
      if(res.headersSent){res.end();return;}
      const known=error instanceof UserError||error instanceof PhotoError;
      const status=known?(error.status||422):500;
      if(!known)console.error('Preview request failed:',error.code||error.name,error.stack?.split('\n')[1]);
      const message=known?error.message:'The preview could not complete this request. Try again.';
      if(path.startsWith('/api/') || path.startsWith('/preview-intake/') && (req.headers['content-type']||'').includes('json')){
        return json(res,status,{message});
      }
      return send(res,status,`<!doctype html><html lang="en-CA"><meta charset="utf-8"><title>Terranode preview</title><link rel="stylesheet" href="/workspace-ui/workspace.css"><main class="message-page"><h1>Terranode preview</h1><p>${escape(message)}</p><a href="/workspace">Open Workspace</a></main></html>`);
    }
  });
  return {server,store,materialize};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const dataDirectory=resolve(process.env.TN_PREVIEW_DATA||join(previewRoot,'.local'));
  mkdirSync(dataDirectory,{recursive:true,mode:0o700});
  const keyFile=join(dataDirectory,'review-code.txt');
  if(!existsSync(keyFile))writeFileSync(keyFile,randomBytes(5).toString('hex').toUpperCase()+'\n',{mode:0o600});
  const accessCode=readFileSync(keyFile,'utf8').trim();
  const port=Number(process.env.TN_PREVIEW_PORT)||4326;
  const qaFile=join(dataDirectory,'google-qa.json');
  const googleQA=existsSync(qaFile)?JSON.parse(readFileSync(qaFile,'utf8')):null;
  const {server}=createPreview({port,dataDirectory,accessCode,googleQA});
  server.listen(port,'127.0.0.1',()=>console.log('Terranode preview http://127.0.0.1:'+port+' · review code file '+keyFile));
}
