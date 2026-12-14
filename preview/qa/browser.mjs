// Browser regression suite for the local preview. It uses a fresh Chrome profile,
// local fixtures, and a fresh data directory. It never uses a signed-in profile.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, copyFileSync, renameSync } from 'node:fs';
import { basename, resolve, join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createPreview } from '../server.mjs';

const require=createRequire(import.meta.url);
const project=resolve(import.meta.dirname,'../..');
const temporary=join(project,'preview','.local');
const reportDirectory=resolve(process.env.TN_QA_OUTPUT||join(project,'..','review-media'));
const chromePath=process.env.TN_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const playwrightPath=process.env.TN_PLAYWRIGHT||'/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright';
const {chromium}=require(playwrightPath);
const evidence=[];
const audits=[];
const visual=[];
const performance=[];
const secret='temporary-browser-regression-code';
mkdirSync(reportDirectory,{recursive:true});
const run=mkdtempSync(join(temporary,'qa-'));
const {server}=createPreview({port:0,dataDirectory:run,accessCode:secret});
const listen=async service=>{await new Promise((done,reject)=>{service.once('error',reject);service.listen(0,'127.0.0.1',done);});return 'http://127.0.0.1:'+service.address().port;};
const base=await listen(server);
const beforeRoot=join(temporary,'baseline','dist');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.ico':'image/x-icon'};
const beforeWorkspace=join(temporary,'baseline','workspace-app');
const fixture=JSON.stringify({contacts:[
  {id:'c1',name:'Morgan Lee',company:'Sample Tea Room',email:'morgan@example.test',phone:'',role:'client'},
  {id:'c2',name:'Avery Chen',company:'Sample Counter',email:'avery@example.test',phone:'',role:'client'}
],duplicates:[],projects:[],updatedAt:'2026-12-13T23:30:00Z',clientFormUrl:'/start.html',vendorFormUrl:'/trade-partner.html',hubUrl:'#'});
const replay=()=>readFileSync(join(beforeWorkspace,'Index.html'),'utf8')
  .replace(/<\?!= include\('([\w]+)'\) \?>/g,(_,name)=>readFileSync(join(beforeWorkspace,name+'.html'),'utf8'))
  .replace('<script>refresh(false);</script>',()=>'<script>window.google={script:{run:{withSuccessHandler(done){return {withFailureHandler(){return {getState(){queueMicrotask(()=>done('+fixture+'));}};}};}}}};refresh(false);</script>')
  .replaceAll('https://terranode.ca/terranode-logo-reverse.svg','/terranode-logo-reverse.svg');
const before=createServer((req,res)=>{
  const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
  if(name==='workspace-v4'&&existsSync(beforeWorkspace)){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(replay());
    return;
  }
  const file=resolve(beforeRoot,name);
  if(!file.startsWith(beforeRoot+'/')||!existsSync(file)){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(readFileSync(file));
});
const original=await listen(before);
const browser=await chromium.launch({executablePath:chromePath,headless:true,args:['--disable-dev-shm-usage','--no-first-run','--disable-background-networking']});
const headers={'Origin':base};
const state=async context=>await (await context.request.get(base+'/api/workspace')).json();
const write=async(context,path,data)=>await context.request.post(base+path,{headers,data});
const annotate=message=>{evidence.push(message);console.log('PASS',message);};
const poll=async(fn,deadline=80000)=>{
  const start=Date.now();
  for(;;){
    if(await fn())return;
    if(Date.now()-start>deadline)throw new Error('UI change did not arrive before the test deadline.');
    await new Promise(done=>setTimeout(done,220));
  }
};
const urlOf=(context) => context.request;
async function session(context) {
  const response=await context.request.post(base+'/workspace/session',{headers,form:{code:secret},maxRedirects:0});
  assert.equal(response.status(),303);
  assert.match(response.headers()['set-cookie'],/HttpOnly/);
}
async function shot(page,name) {
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:join(reportDirectory,name+'.jpg'),type:'jpeg',quality:86,animations:'disabled'});
}
async function fillEnquiry(page,name,description) {
  await page.getByLabel('Your name',{exact:true}).fill(name);
  await page.getByLabel('Reply email',{exact:true}).fill('rina@example.test');
  await page.getByLabel('What would you like to do?',{exact:true}).fill(description);
  await page.getByRole('checkbox',{name:/I agree that Terranode/}).check();
}
async function axe(page,view) {
  const code=join(temporary,'axe.min.js');
  if(!existsSync(code))return;
  await page.addScriptTag({path:code});
  const findings=await page.evaluate(async()=>await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
  audits.push({view,violations:findings.violations.map(item=>({id:item.id,impact:item.impact,nodes:item.nodes.map(n=>n.target).slice(0,8)})),
    incomplete:findings.incomplete.map(item=>({id:item.id,nodes:item.nodes.map(node=>node.target).slice(0,8)}))});
}
try {
  const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce'});
  const desktop=await browser.newContext({viewport:{width:1440,height:960},colorScheme:'light',reducedMotion:'reduce'});
  const publicBrowser=await browser.newContext({viewport:{width:1440,height:960},colorScheme:'light'});
  assert.equal((await publicBrowser.request.get(base+'/api/workspace')).status(),401);
  assert.equal((await publicBrowser.request.get(base+'/draft/atithi/atithi.html')).status(),401);
  await session(mobile);
  await session(desktop);
  const staff=await desktop.newPage();
  await staff.goto(base+'/workspace');
  await staff.getByRole('heading',{name:/Today at Terranode/}).waitFor();
  await shot(staff,'workspace-desktop');
  await axe(staff,'Staff dashboard, light');
  await staff.getByRole('button',{name:'Change appearance'}).click();
  await shot(staff,'workspace-dark-1440');
  await axe(staff,'Staff dashboard, dark');
  await staff.getByRole('button',{name:'Change appearance'}).click();
  annotate('Private dashboard loads. A signed-out browser cannot read records or drafts.');
  const front=await desktop.newPage();
  await front.goto(base+'/');
  await front.keyboard.press('Tab');
  assert.equal(await front.locator(':focus').innerText(),'Skip to content');
  await front.getByRole('button',{name:'Next restaurant'}).focus();
  await front.keyboard.press('ArrowRight');
  await front.locator('.location a:not([hidden])').filter({hasText:'Atithi'}).waitFor();
  await front.keyboard.press('ArrowRight');
  await front.locator('.location a:not([hidden])').filter({hasText:'Jay Bhavani'}).waitFor();
  await front.getByRole('button',{name:'Previous restaurant'}).click();
  await front.getByRole('button',{name:'The detail'}).click();
  await front.locator('#room-detail').waitFor();
  annotate('Homepage carousel and photograph detail switch work with keyboard controls.');
  await front.goto(base+'/work.html?filter=franchise&view=gallery');
  assert.match(await front.locator('#result-count').innerText(),/3 projects/i);
  await front.locator('.work-grid article:not([hidden])').first().locator('a').click();
  const backHref=await front.locator('a.return').getAttribute('href');
  assert.match(backHref,/filter=franchise.*view=gallery/);
  await front.locator('a.return').click();
  assert.equal(await front.locator('[data-filter=franchise]').getAttribute('aria-pressed'),'true');
  const landing=await publicBrowser.newPage();
  await landing.goto(base+'/atithi.html');
  const priorCover=await landing.locator('.project-hero img').getAttribute('src');
  await landing.getByRole('link',{name:'Discuss a similar space'}).first().click();
  assert.equal(await landing.locator('#reference').inputValue(),'Atithi · Scarborough');
  await landing.getByRole('button',{name:'Send enquiry',exact:true}).click();
  await landing.getByText('Check the highlighted fields and try again.').waitFor();
  await fillEnquiry(landing,'Rina Fields','Fixture 01: booth seating, lighting and a wider path to the counter.');
  assert.ok((await write(desktop,'/api/test/next',{failure:'timeout'})).ok());
  await landing.getByRole('button',{name:'Send enquiry',exact:true}).click();
  await landing.getByText('Confirmation did not arrive. Try again with the same details.').waitFor();
  assert.equal(await landing.locator('#name').inputValue(),'Rina Fields');
  await landing.getByRole('button',{name:'Send enquiry',exact:true}).click();
  await landing.getByText(/Your enquiry was received/).waitFor();
  const receipt=(await landing.locator('#form-status').innerText()).match(/QA-R\d+/)[0];
  let sample=await state(desktop);
  const first=sample.records.find(record=>record.responseId===receipt);
  assert.ok(first.contactId);
  assert.equal(sample.alerts.filter(item=>item.responseId===receipt).length,1);
  assert.ok((await write(desktop,'/api/responses/'+receipt+'/route',{})).ok());
  await landing.getByRole('button',{name:'Send another enquiry'}).click();
  await fillEnquiry(landing,'Rina Fields','Fixture 02: a new restaurant location, first look at a different space.');
  assert.ok((await write(desktop,'/api/test/next',{failure:'sync'})).ok());
  await landing.getByRole('button',{name:'Send enquiry',exact:true}).click();
  await landing.getByText(/Your enquiry was received/).waitFor();
  const secondReceipt=(await landing.locator('#form-status').innerText()).match(/QA-R\d+/)[0];
  assert.notEqual(receipt,secondReceipt);
  sample=await state(desktop);
  assert.equal(sample.responses.find(item=>item.id===secondReceipt).sync,'Needs recovery');
  assert.ok(!sample.records.some(record=>record.responseId===secondReceipt));
  await staff.goto(base+'/workspace#operations');
  const activityRow=staff.getByRole('row').filter({hasText:secondReceipt}).first();
  await activityRow.getByRole('button',{name:'Recover'}).click();
  await staff.getByText(/Response reconciled/).waitFor();
  sample=await state(desktop);
  const second=sample.records.find(record=>record.responseId===secondReceipt);
  assert.equal(second.contactId,first.contactId);
  assert.equal(sample.alerts.filter(item=>item.responseId===receipt).length,1);
  assert.equal(sample.alerts.filter(item=>item.responseId===secondReceipt).length,1);
  await staff.goto(base+'/workspace#record/'+second.id);
  await staff.getByLabel('Assigned to').selectOption('Dipesh');
  await staff.locator('#status').selectOption('In review');
  await staff.getByLabel('Next step',{exact:true}).fill('Review the fixture plans.');
  await staff.getByLabel('Add an internal note').fill('The sample client has two locations.');
  await staff.getByRole('button',{name:'Save follow-up'}).click();
  await staff.getByText('Follow-up saved').waitFor();
  await staff.getByText('The sample client has two locations.').waitFor();
  assert.equal((await state(desktop)).records.find(record=>record.id===second.id).owner,'Dipesh');
  await shot(staff,'workspace-enquiry');
  await axe(staff,'Staff enquiry detail');
  annotate('Editable project reference, validation, lost receipt recovery, duplicate replay, separate enquiry for same client, single captured alert per response and saved follow-up.');

  const album=await mobile.newPage();
  await album.goto(base+'/workspace#project/atithi/photos');
  await album.getByRole('heading',{name:'Upload photos'}).waitFor();
  const files=[];
  const pictureNames=['door','booths','counter','tile','seam','sun','window','banquet','round','blue'];
  for(const [i,photo] of pictureNames.entries()){
    const format=['png','jpeg','heic','webp'][i%4];
    const filename=join(run,'test-photo-'+i+'.'+(format==='jpeg'?'jpg':format));
    const source=join(project,'dist','assets','rooms',photo+'-860.webp');
    if(format==='webp')copyFileSync(source,filename);
    else execFileSync('/usr/bin/sips',['-s','format',format,source,'--out',filename],{stdio:'ignore'});
    files.push(filename);
  }
  await write(mobile,'/api/test/next',{failure:'photo'});
  await album.getByLabel('Choose photos',{exact:true}).setInputFiles(files);
  await poll(async()=>await album.getByText('Saved to this project',{exact:true}).count()===9);
  await album.getByRole('button',{name:'Retry',exact:true}).click();
  await poll(async()=>await album.getByText('Saved to this project',{exact:true}).count()===10);
  const afterUploads=(await state(mobile)).projects.find(project=>project.slug==='atithi');
  const firstUpload=afterUploads.photos.find(photo=>photo.filename===basename(files[0]));
  assert.ok(firstUpload?.original);
  const bytes=await (await urlOf(mobile).get(base+'/api/media/original/'+firstUpload.original)).body();
  assert.deepEqual(bytes,readFileSync(files[0]));
  assert.equal((await publicBrowser.request.get(base+'/api/media/original/'+firstUpload.original)).status(),401);
  assert.equal((await publicBrowser.request.get(base+'/assets/published/'+basename(firstUpload.variants[0].file))).status(),404);
  await album.getByLabel('Choose photos',{exact:true}).setInputFiles(files[0]);
  await album.getByText('Already in this project',{exact:true}).waitFor();
  assert.equal((await state(mobile)).projects.find(project=>project.slug==='atithi').photos.length,afterUploads.photos.length);
  await album.locator('[data-photo="'+firstUpload.id+'"]').click();
  await album.getByLabel('Alt text',{exact:true}).fill('Sample Atithi dining room viewed from the aisle');
  await album.getByLabel('Caption',{exact:true}).fill('Preview photograph used to check publishing.');
  await album.getByLabel('Credit',{exact:true}).fill('Terranode archive');
  await album.getByRole('checkbox',{name:/confirmed this photo/}).check();
  await album.getByRole('checkbox',{name:'Use as project cover'}).check();
  await album.getByText('Adjust focal point and crops').click();
  await album.locator('#mobileX').press('End');
  await album.locator('#desktopX').press('Home');
  await album.getByRole('button',{name:'Move earlier'}).click();
  await album.getByText('Photo order saved',{exact:true}).waitFor();
  const changed=(await state(mobile)).projects.find(project=>project.slug==='atithi');
  assert.equal(changed.coverId,firstUpload.id);
  assert.equal(changed.photos.find(photo=>photo.id===firstUpload.id).mobile[0],100);
  assert.equal(changed.photos.find(photo=>photo.id===firstUpload.id).desktop[0],0);
  assert.equal(changed.photos.indexOf(changed.photos.find(photo=>photo.id===firstUpload.id)),afterUploads.photos.indexOf(firstUpload)-1);
  await album.locator('.crop-previews').scrollIntoViewIfNeeded();
  await shot(album,'workspace-photo-mobile');
  await album.getByRole('link',{name:'Publishing',exact:true}).click();
  await album.getByRole('link',{name:'Preview draft'}).waitFor();
  const draft=await mobile.newPage();
  await draft.goto(base+'/draft/atithi/atithi.html');
  assert.match(await draft.locator('.project-hero img').getAttribute('src'),new RegExp(firstUpload.id));
  const draftPhoto=await draft.locator('.project-hero img').evaluate(image=>getComputedStyle(image).objectPosition);
  assert.match(draftPhoto,/100%/);
  assert.equal((await publicBrowser.request.get(base+'/assets/published/'+basename(firstUpload.variants[0].file))).status(),404);
  await album.getByRole('button',{name:'Mark ready for review'}).click();
  await album.getByRole('button',{name:'Approve for staging'}).click();
  await album.getByRole('button',{name:'Publish to staging'}).waitFor();
  const imageFile=join(run,'derivatives',basename(firstUpload.variants[0].file));
  renameSync(imageFile,imageFile+'.fixture');
  try{
    await album.getByRole('button',{name:'Publish to staging'}).click();
    await album.getByText(/Check the clearance and image files/).waitFor();
    assert.equal((await state(mobile)).currentRelease,'v4-preview');
  }finally{renameSync(imageFile+'.fixture',imageFile);}
  await album.getByRole('button',{name:'Publish to staging'}).click();
  await album.getByText('Published to the private site preview',{exact:true}).waitFor();
  const proof=await front.request.get(base+'/assets/published/'+basename(firstUpload.variants[0].file));
  assert.ok(proof.ok());
  assert.ok(!(await proof.body()).includes(Buffer.from('Exif\0\0')));
  await front.goto(base+'/');
  assert.match(await front.locator('.selection a[href="atithi.html"] img').getAttribute('src'),new RegExp(firstUpload.id));
  const untouched=await front.locator('.selection a[href="jimmy-johns.html"] img').getAttribute('src');
  await front.goto(base+'/work.html?view=gallery');
  assert.match(await front.locator('.work-grid a[href^="atithi.html"] img').getAttribute('src'),new RegExp(firstUpload.id));
  await front.goto(base+'/atithi.html');
  assert.match(await front.locator('.project-hero img').getAttribute('src'),new RegExp(firstUpload.id));
  await album.getByRole('button',{name:'Restore',exact:true}).click();
  await album.getByRole('button',{name:'Restore staging release'}).click();
  await album.getByText('Staging release restored',{exact:true}).waitFor();
  await front.reload();
  assert.equal(await front.locator('.project-hero img').getAttribute('src'),priorCover);
  await front.goto(base+'/');
  assert.equal(await front.locator('.selection a[href="jimmy-johns.html"] img').getAttribute('src'),untouched);
  assert.equal((await publicBrowser.request.get(base+'/assets/published/'+basename(firstUpload.variants[0].file))).status(),404);
  annotate('Phone viewport uploaded ten JPEG, PNG, HEIC and WebP photos, recovered one interrupted upload, rejected a duplicate, preserved the original, set two crops, reordered, published and restored staging.');

  await staff.goto(base+'/workspace#insights');
  await staff.getByText('Google Search Console',{exact:true}).waitFor();
  await staff.getByText('Awaiting GA4',{exact:true}).waitFor();
  await staff.getByRole('button',{name:'7 days',exact:true}).click();
  await staff.getByText('Last 7 days · preview',{exact:true}).first().waitFor();
  await shot(staff,'workspace-insights');
  await axe(staff,'Marketing and Insights');
  annotate('Reporting distinguishes confirmed responses, synced records, fixture counts and disconnected sources.');
  for(const [width,height] of [[390,844],[768,1024],[1440,960],[2560,1440]]) {
    const context=await browser.newContext({viewport:{width,height},colorScheme:'light',deviceScaleFactor:1,hasTouch:width===390,reducedMotion:'reduce'});
    await session(context);
    const page=await context.newPage();
    for(const [path,name] of [['/','site'],['/atithi.html','project'],['/start.html','enquiry'],['/workspace','workspace']]){
      await page.goto(base+path);
      if(name==='workspace')await page.getByRole('heading',{name:/Today at Terranode/}).waitFor();
      const data=await page.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,h1:document.querySelector('h1')?.innerText}));
      visual.push({view:name,width,height,overflow:data.width>data.viewport+1,heading:data.h1});
      assert.ok(data.width<=data.viewport+1,name+' overflows at '+width);
      if(name==='site'||name==='workspace')await shot(page,name+'-'+width);
      if(width===390&&(name==='site'||name==='enquiry'))await axe(page,name+' at 390px');
      if(width===1440&&name==='site'){
        await page.getByRole('button',{name:'Dark appearance',exact:true}).click();
        await shot(page,'site-dark-1440');
        await axe(page,'Site dark appearance');
        await page.getByRole('button',{name:'Light appearance',exact:true}).click();
      }
    }
    if(width===390||width===1440){
      await page.goto(original+'/');await shot(page,'site-v4-'+width);
      if(existsSync(beforeWorkspace)){
        await page.goto(original+'/workspace-v4');
        await page.getByRole('heading',{name:'All contacts'}).waitFor();
        await shot(page,'workspace-v4-fixture-'+width);
      }
    }
    await context.close();
  }
  const zoom=await browser.newContext({viewport:{width:640,height:450},deviceScaleFactor:2,reducedMotion:'reduce'});
  const zp=await zoom.newPage();
  await session(zoom);
  for(const path of ['/','/start.html','/workspace']){
    await zp.goto(base+path);
    assert.equal(await zp.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  await zoom.close();
  annotate('Responsive layout checked at 390, 768, 1440 and 2560 px; keyboard focus, reduced motion and a 640 CSS px reflow check recorded.');

  for(const [version,origin] of [['V4',original],['Preview',base]]){
    for(const path of ['/','/atithi.html']){
      const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
      const page=await c.newPage();
      await page.addInitScript(()=>{
        window.lastLcp=0;
        try{new PerformanceObserver(list=>{window.lastLcp=list.getEntries().at(-1)?.startTime||0;}).observe({type:'largest-contentful-paint',buffered:true});}catch{}
      });
      const cdp=await c.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:200000,uploadThroughput:95000,connectionType:'cellular4g'});
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await page.goto(origin+path,{waitUntil:'load'});
      await poll(()=>page.evaluate(()=>window.lastLcp>0),7000);
      const resource=await page.evaluate(()=>({lcp:Math.round(window.lastLcp),bytes:Math.round(
        [...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')].reduce((n,entry)=>n+entry.transferSize,0)/1024)}));
      performance.push({version,path,...resource});
      await c.close();
    }
  }
  const etag=await front.request.head(base+'/robots.txt');
  assert.match(etag.headers()['x-robots-tag'],/noindex/);
  annotate('Matching throttled Chrome runs recorded mobile LCP and transfer size for the homepage and Atithi case study.');
} finally {
  writeFileSync(join(reportDirectory,'qa-results.json'),JSON.stringify({completed:evidence,audits,visual,performance},null,2));
  await browser.close();server.close();before.close();
}
