// Local browser checks. Never submit a form or contact a live site.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4317/');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const catalog=JSON.parse(readFileSync(new URL('../dist/portfolio-index.json',import.meta.url),'utf8'));
const services=JSON.parse(readFileSync(new URL('../dist/service-menu.json',import.meta.url),'utf8'));
const paths=items=>items.map(row=>row.path);
const homes=catalog.filter(row=>row.category==='residential');
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--enable-unsafe-swiftshader'],
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const errors=[];
const compactWidth=1200; // 75em at the default text size
async function open(width,height,route,fixture,offline=false){
  const mobile=width<=compactWidth;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    colorScheme:fixture||mobile?'dark':'light',reducedMotion:fixture||offline?'reduce':'no-preference'});
  page.setDefaultTimeout(6500);
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if (url.origin!==base.origin || r.request().method()!=='GET') return r.abort();
    if (offline && url.pathname==='/service-menu.json') return r.abort();
    if (fixture && url.pathname==='/portfolio-index.json') return r.fulfill({json:fixture});
    return r.continue();
  });
  page.on('pageerror',e=>errors.push([width,page.url(),e.message]));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base.origin)) errors.push(r.url())});
  await page.goto(new URL(route,base).href);
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
async function check(width,height,route='',fixture=null){
  const mobile=width<=compactWidth, page=await open(width,height,route,fixture);
  const $=s=>page.locator(s);
  const panel=$('#project-menu'),toggle=$('.pm-toggle'),link=$('.project-nav>a'),search=$('#project-menu .pm-search input');
  const items=$('#project-menu .pm-item:visible');
  const results=()=>items.evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
  if (mobile) {
    await $('.menu').tap();
    await $('.project-nav .pm-samples img').first().tap();
  } else {
    await link.hover();
  }
  await items.first().waitFor();
  await panel.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  assert.equal(await link.getAttribute('href'),'projects');
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.deepEqual(await results(),paths(fixture||catalog));
  assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1 && el.scrollWidth<=el.clientWidth));
  assert.ok(await $('#project-menu .pm-index').evaluate(el=>el.scrollWidth<=el.clientWidth));
  if(fixture){
    assert.ok(await $('#project-menu .pm-index').evaluate(el=>el.scrollHeight>el.clientHeight));
    await items.last().scrollIntoViewIfNeeded();
    assert.ok(await items.last().evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    await search.fill('expansion 88');
    assert.equal(await items.count(),1);
    await page.close();return;
  }
  if(mobile){
    await $('#project-menu .pm-filters [data-sector="residential"]').tap();
    assert.deepEqual(await results(),paths(homes));
    assert.deepEqual(await $('#project-menu .pm-item:visible img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),homes.map(h=>h.tile));
    await $('#project-menu .pm-back').tap();
    assert.ok(await panel.isHidden());
    assert.equal(await $('.menu').getAttribute('aria-expanded'),'true');
    await toggle.tap();
    assert.deepEqual(await results(),paths(catalog));
  } else {
    assert.ok(await $('#project-menu .pm-index').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    await $('#project-menu .pm-item[href="royal-rouge-node"]').hover();
    await page.waitForFunction(file=>document.querySelector('#project-menu .pm-art img:last-child')?.getAttribute('src')===file,homes[0].preview);
    assert.equal(await $('#project-menu .pm-view').getAttribute('href'),homes[0].path);
    await page.mouse.move(1,height-5);
    await panel.waitFor({state:'hidden'});
    await $('.svc-toggle').click();
    assert.ok(await $('#svc-links').isVisible());
    await toggle.click();
    assert.ok(await $('#svc-links').isHidden());
    await page.keyboard.press('Escape');
    assert.ok(await panel.isHidden());
    assert.ok(await toggle.evaluate(e=>document.activeElement===e));
    await link.focus();
    await page.keyboard.press('ArrowDown');
    assert.ok(await search.evaluate(e=>document.activeElement===e));
  }
  await panel.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  const start=await search.boundingBox();
  for(const [query,expected] of [
    ['jbv windsor',['jay-bhavani-windsor']],['Jay Bhavani',paths(catalog.filter(d=>d.name==='Jay Bhavani'))],
    ['markham',['boston-pizza','alai-node-i']],['Jimmy Johns',['jimmy-johns']],['northern lights',[]]
  ]){
    await search.fill(query);
    assert.deepEqual(await results(),expected,query);
    const pos=await search.boundingBox();
    assert.ok(Math.abs(start.x-pos.x)<1 && Math.abs(start.y-pos.y)<1,'stable search position '+JSON.stringify({query,start,pos}));
  }
  await $('#project-menu .pm-clear').click();
  assert.deepEqual(await results(),paths(catalog));
  if(mobile) {
    await $('#project-menu .pm-filters [data-sector="residential"]').tap();
    await $('#project-menu .pm-item[href="alai-node-i"]').tap();
    await page.waitForURL(new URL('alai-node-i',base).href);
  } else {
    await search.fill('boston');
    await search.press('ArrowDown');
    assert.ok(await items.first().evaluate(e=>document.activeElement===e));
    await search.press('Enter');
    await page.waitForURL(new URL('boston-pizza',base).href);
    await toggle.click();
    await $('#project-menu .pm-item[aria-current]').waitFor();
    assert.equal(await $('#project-menu .pm-item[aria-current]').getAttribute('href'),'boston-pizza');
    assert.equal(await $('#project-menu .pm-view').getAttribute('href'),'boston-pizza');
    await $('#project-menu .pm-all').click();
    await page.waitForURL(new URL('projects#work',base).href);
  }
  await page.evaluate(()=>document.fonts.ready);
  await page.close();
}
async function checkServices(width,height,offline=false) {
  const mobile=width<=compactWidth;
  const page=await open(width,height,mobile?'services.html':'',null,offline);
  const panel=page.locator('#svc-links'), projects=page.locator('#project-menu');
  const toggle=page.locator('.svc-toggle'), search=panel.locator('input');
  const links=panel.locator('.pm-item:visible');
  const hits=()=>links.evaluateAll(all=>all.map(link=>link.getAttribute('href')));
  if (mobile) {
    await page.locator('.menu').tap();
    await toggle.tap();
  } else {
    await page.locator('.svc>a').hover();
  }
  await links.first().waitFor();
  await panel.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  assert.deepEqual(await hits(),[...services.map(s=>s.slug+'.html'),'field-notes.html']);
  assert.equal(await panel.locator('.pm-all').getAttribute('href'),'services.html');
  assert.ok(await projects.isHidden());
  if (offline){
    await search.fill('residential');
    assert.deepEqual(await hits(),['residential-renovations.html']);
    await page.close();return;
  }
  if(mobile){
    assert.deepEqual(await panel.locator('.svc-page .pm-thumb img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),services.map(s=>s.tile));
    await panel.locator('.pm-back').tap();
    assert.ok(await panel.isHidden());
    await page.locator('.svc .pm-samples').tap();
    await panel.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  }else{
    const box=await panel.boundingBox();
    for (const s of services){
      await panel.locator('[href="'+s.slug+'.html"].pm-item').hover();
      await page.waitForFunction(src=>document.querySelector('#svc-links .pm-art img:last-child')?.getAttribute('src')===src,s.preview);
      assert.equal(await panel.locator('.pm-view').getAttribute('href'),s.slug+'.html');
      assert.equal(await panel.locator('.pm-place').textContent(),s.location);
    }
    await page.locator('.project-nav>a').hover();
    await projects.locator('.pm-item').first().waitFor();
    await projects.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    assert.ok(await panel.isHidden());
    const other=await projects.boundingBox();
    for (const key of ['x','y','width','height']) assert.ok(Math.abs(other[key]-box[key])<2,'consistent '+key);
    await toggle.focus();
    await toggle.press('ArrowDown');
    assert.ok(await projects.isHidden());
    assert.ok(await search.evaluate(el=>document.activeElement===el));
    await search.press('Escape');
    assert.ok(await panel.isHidden());
    assert.ok(await toggle.evaluate(el=>document.activeElement===el));
    await toggle.click();
  }
  for (const [query,id] of [['leasehold','commercial-interiors'],['HVAC','restaurant-construction'],
    ['scheduling','project-management'],['blueprint','preconstruction'],['basement','residential-renovations'],
    ['notes','field-notes']]){
    await search.fill(query);
    assert.deepEqual(await hits(),[id+'.html'],query);
  }
  await search.fill('zzz');
  assert.equal(await links.count(),0);
  await panel.locator('.pm-clear').click();
  assert.equal(await links.count(),services.length+1);
  await search.fill('scheduling');
  if(mobile)await links.first().tap();
  else await search.press('Enter');
  await page.waitForURL(new URL('project-management.html',base).href);
  if(mobile)await page.locator('.menu').tap();
  await toggle.click();
  await panel.locator('.pm-item[aria-current]').waitFor();
  assert.equal(await panel.locator('.pm-item[aria-current]').getAttribute('href'),'project-management.html');
  await page.close();
}
// A visitor can open a directory while the hero is still downloading.
// Hold page images until after the tap, then let the real pageshow fire.
async function earlyTap(){
  const page=await open(390,844,'about.html');
  let release;
  const waiting=new Promise(resolve=>{release=resolve});
  await page.route('**/*',async route=>{
    if(route.request().resourceType()==='image')await waiting;
    await route.fallback();
  });
  try{
    await page.goto(new URL('projects',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('.menu').tap();
    await page.locator('.pm-toggle').tap();
    assert.equal(await page.evaluate(()=>document.readyState),'interactive');
    release();
    await page.waitForLoadState('load');
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    assert.equal(await page.locator('.menu').getAttribute('aria-expanded'),'true','first tap must survive page load');
    assert(await page.locator('#project-menu').isVisible(),'project menu closed on first load');
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    assert(await page.locator('#project-menu').isHidden(),'restoring from history must dismiss the menu');
    assert.equal(await page.locator('.menu').getAttribute('aria-expanded'),'false');
  }finally{release();await page.close()}
}
try {
  await earlyTap();
  await checkServices(1440,900);
  await checkServices(390,844);
  await checkServices(960,540,true);
  await checkServices(compactWidth+1,860);
  await check(1440,900);
  await check(390,844,'projects');
  const sample=Array.from({length:90},(_,i)=>({...catalog[0],name:'Expansion '+i,slug:'extra-'+i,path:'extra-'+i}));
  const expanded=[...catalog.filter(row=>row.category!=='residential'),...sample,...homes];
  await check(960,480,'services',expanded);
  await check(compactWidth+1,540,'services',expanded);
  assert.deepEqual(errors,[]);
  console.log('PASS: Services, trade search, offline fallback, matching panels, Projects menu order, previews, search, mobile filters, direct links, keyboard and expanded catalog.');
} finally {
  await browser.close();
}
