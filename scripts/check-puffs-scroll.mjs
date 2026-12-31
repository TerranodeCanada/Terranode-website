// Run against a local scripts/serve.mjs preview with the same Playwright
// settings as check-home-scroll.mjs. Uses touch events and real size changes.
import assert from 'node:assert/strict';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SCROLL_BASE_URL||'http://127.0.0.1:4317/');
base.searchParams.set('utm_source','ig');
base.searchParams.set('utm_medium','social');
const browser=await chromium.launch({
  headless:true, args:['--enable-gpu','--enable-unsafe-swiftshader'],
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})
});
const errors=[];
const viewport={width:390,height:736};

async function phone(mode) {
  const page=await browser.newPage({
    viewport, deviceScaleFactor:3, hasTouch:true, isMobile:true,
    reducedMotion:mode==='reduce'?'reduce':'no-preference'
  });
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  if(mode==='save')await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
  if(mode==='local'||mode==='still')await page.addInitScript(()=>{window.Worker=undefined;});
  if(mode==='still')await page.addInitScript(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:getContext.call(this,type,...args);
    };
  });
  return page;
}
async function swipe(page) {
  const client=await page.context().newCDPSession(page);
  await client.send('Input.synthesizeScrollGesture',{
    x:248,y:512,yDistance:-307,speed:840,gestureSourceType:'touch',preventFling:true
  });
  await client.detach();
  await page.waitForFunction(()=>scrollY>150);
}

async function checkEntrance(mode) {
  const page=await phone(mode);
  // Deliberately hold the 3D module until a complete gesture has landed.
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/walkthrough.js*',async route=>{await gate;await route.fallback();});
  const load=page.waitForRequest('**/walkthrough.js*');
  await page.goto(base.href,{waitUntil:'domcontentloaded'});
  await load;
  assert.equal(page.workers().length,0,'Counter started before input');
  try {
    await swipe(page);
    const initial=await page.locator('.primed .hero').evaluate(hero=>({
      top:hero.getBoundingClientRect().top,
      copy:+hero.style.getPropertyValue('--hero-copy'),
      photo:hero.querySelector('.slide.active').style.transform
    }));
    assert(Math.abs(initial.top)<1 && initial.copy>0 && initial.copy<1 && initial.photo,'First swipe must move the photo while the renderer loads');
  } finally { release(); }
  await page.waitForSelector('.moving .entrance');
  await page.waitForSelector('.study canvas');
  await page.waitForFunction(()=>document.querySelector('.entrance').style.transform==='');
  assert.match(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bedding')),
    /sediment-touch\.webp/,'Avoid generating the sediment filters during the first swipe');
  const travel=await page.evaluate(()=>{
    window.resets=0;
    const observer=new MutationObserver(changes=>window.resets+=changes.length);
    observer.observe(document.querySelector('.entrance'),{attributeFilter:['width','height']});
    return parseFloat(document.querySelector('.sequence').style.getPropertyValue('--travel'));
  });
  const move=async y=>page.evaluate(async y=>{
    scrollTo({top:y,behavior:'instant'});
    for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
    const canvas=document.querySelector('.entrance');
    return {
      travel:parseFloat(document.querySelector('.sequence').style.getPropertyValue('--travel')),
      door:document.querySelector('.door-target').getBoundingClientRect().width,
      pixels:canvas.width>=2*innerWidth && canvas.height>=2*innerHeight,
      arrived:!!document.querySelector('.walk-stage.arrived'),resets:window.resets
    };
  },y);
  const start=Math.round(.536*travel);
  let prev=await move(start);
  assert(prev.door>0);
  for(let i=1;i<=11;i++){
    await page.setViewportSize({width:390,height:736+8*i});
    const next=await move(start+4*i);
    assert.equal(next.travel,travel,'Changing browser chrome stretched the scroll path');
    assert.equal(next.resets,0,'Changing browser chrome cleared the graphics buffer');
    assert(next.pixels,'Lost visible detail during resize');
    assert(next.door>=prev.door,'The door receded during forward motion');
    prev=next;
  }
  const before=await move(start);
  assert(before.door<prev.door,'Swiping back should reverse the camera');
  assert((await move(travel)).arrived,'Failed to reach the interactive counter');
  assert.equal((await move(start)).door,before.door,'The return path drifted');
  await move(0);
  await page.setViewportSize({width:844,height:390});
  await page.waitForSelector('.sequence:not(.moving):not(.primed)');
  await page.setViewportSize(viewport);
  await page.waitForSelector('.moving .entrance');
  await page.close();
  console.log('PASS touch, delayed entry, toolbar, reversal, counter and rotation ('+mode+').');
}
try {
  for (const mode of ['worker','local']) await checkEntrance(mode);
  for (const mode of ['save','reduce']){
    const page=await phone(mode);
    const entries=[];
    page.on('request',request=>{if(request.url().includes('/walkthrough.js'))entries.push(request.url());});
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    await swipe(page);
    assert.deepEqual(entries,[],'Unexpected entrance load in '+mode+' mode');
    assert.equal(await page.locator('.sequence:is(.moving,.primed)').count(),0);
    await page.close();
  }
  // A swipe after a renderer failure must not pin the photo again.
  const page=await phone('still');
  await page.goto(base.href,{waitUntil:'domcontentloaded'});
  await page.locator('.model-link').focus();
  await page.getByRole('link',{name:'View the Mr. Puffs counter detail'}).waitFor();
  await swipe(page);
  assert.equal(await page.locator('.sequence:is(.moving,.primed)').count(),0);
  assert(await page.locator('.model-still').isVisible());
  await page.close();
  assert.deepEqual(errors,[]);
  console.log('PASS data saver, reduced motion and unavailable WebGL.');
} finally {await browser.close();}
