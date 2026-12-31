// Regression coverage for touch-driven tours. Run against scripts/serve.mjs
// with the same Chromium environment as check-home-scroll.mjs.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SCROLL_BASE_URL||'http://127.0.0.1:4317/');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname));
const browser=await chromium.launch({
  headless:true,args:['--enable-gpu','--enable-unsafe-swiftshader'],
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})
});
const errors=[];
async function phone(){
  const p=await browser.newPage({viewport:{width:390,height:736},deviceScaleFactor:3,
    isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
  await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&r.request().method()==='GET'?r.continue():r.abort());
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  p.setDefaultTimeout(15000);
  return p;
}
async function move(p,y){
  await p.evaluate(async y=>{
    scrollTo({top:y,behavior:'instant'});
    for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
  },y);
}
async function home(key){
  const p=await phone();
  // Hold the renderer through a real first gesture, even in a warm cache.
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await p.route('**/counter-view.js*',async r=>{await gate;await r.fallback()});
  const url=new URL('?utm_source=ig&utm_medium=social',base);
  url.searchParams.set('counter',key);
  await p.goto(url.href,{waitUntil:'domcontentloaded'});
  await p.locator('.hero .slide.active').evaluate(img=>img.decode());
  const client=await p.context().newCDPSession(p);
  try{
    await client.send('Input.synthesizeScrollGesture',{x:245,y:394,yDistance:-322,
      speed:870,gestureSourceType:'touch',preventFling:true});
    const first=await p.locator('.primed .hero').evaluate(hero=>({
      progress:Number(hero.style.getPropertyValue('--hero-copy')),
      moved:!!hero.querySelector('img.active').style.transform
    }));
    assert(first.moved&&first.progress>0&&first.progress<1,key+' held the cover still');
  }finally{release();await client.detach()}
  await p.waitForSelector('.moving .project-film');
  await p.waitForSelector('.study canvas');
  await p.waitForFunction(()=>!document.querySelector('.slide.active').style.transform);
  const pose=()=>p.evaluate(()=>{
    const canvas=document.querySelector('.study canvas');
    return {
      travel:parseFloat(document.querySelector('.sequence').style.getPropertyValue('--travel')),
      position:document.querySelector('.film-track input').valueAsNumber,
      pixels:[canvas.width,canvas.height]
    };
  });
  const {travel}=await pose();
  const y=Math.round(.412*travel);
  await move(p,y);
  await p.waitForTimeout(180);
  const start=await pose();
  let prev=start;
  for(let i=1;i<=9;i++){
    await p.setViewportSize({width:390,height:736+i*10});
    await move(p,y+4*i);
    const next=await pose();
    assert.equal(next.travel,travel,key+' changed travel distance');
    assert(next.position>=prev.position,key+' moved backwards');
    assert.deepEqual(next.pixels,start.pixels,key+' reset the canvas');
    prev=next;
  }
  assert(prev.position>start.position);
  await move(p,travel);
  await p.waitForSelector('.walk-stage.arrived');
  await move(p,y);
  assert.equal((await pose()).position,start.position,key+' drifted after reversing');
  await move(p,0);
  await p.waitForFunction(()=>document.querySelector('.hero').style.getPropertyValue('--hero-copy')==='1');
  await p.close();
  console.log('PASS first swipe, resizing and reversal',key);
}
async function replays(keys){
  const p=await phone();
  await p.goto(base.href);
  // Each lower entry has a separate scroll container with a sticky film.
  // Its own scroll anchoring can move the playhead, even on a stationary page.
  for(const key of keys){
    const card=p.locator('[data-home-story="'+key+'"]');
    await card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await card.locator('.house-model span').click();
    const dialog=p.locator('.home-inspection[open]');
    const original=await p.evaluate(()=>scrollY);
    const replay=dialog.locator('.film-replay');
    await replay.click();
    await dialog.locator('.film-play.playing').waitFor();
    const track=dialog.locator('.film-track input'), screen=dialog.locator('.ux-screen');
    await track.evaluate(input=>{
      input.value=520;
      input.dispatchEvent(new Event('input'));
    });
    await p.waitForTimeout(120);
    const read=()=>screen.evaluate(el=>[el.scrollTop,el.style.getPropertyValue('--travel')]);
    const paused=await read();
    assert(paused[0]>0,key+' could not seek');
    await p.setViewportSize({width:390,height:826});
    await p.waitForTimeout(160);
    assert.deepEqual(await read(),paused,key+' replay jumped');
    await screen.evaluate(el=>{el.scrollTop-=160});
    await p.waitForFunction(()=>+document.querySelector('.ux-screen .film-track input').value<520);
    await p.setViewportSize({width:390,height:736});
    await dialog.locator('.film-skip').click();
    await replay.waitFor();
    await dialog.locator('.exit-room').click();
    await dialog.waitFor({state:'detached'});
    assert.equal(await p.evaluate(()=>scrollY),original,key+' exit moved the page');
  }
  await p.close();
  console.log('PASS five lower replays, seeking and return to page.');
}
async function projects(){
  const p=await phone();
  await p.goto(new URL('projects?utm_source=ig&utm_medium=social',base).href);
  await p.waitForSelector('.nd-ready');
  const {rooms,marks,height}=await p.evaluate(()=>({
    rooms:[...document.querySelectorAll('.pf-story')].map(s=>s.dataset.cover),
    marks:JSON.parse(document.querySelector('#nodes').dataset.track),
    height:document.querySelector('.pf-feature').offsetHeight
  }));
  assert.equal(rooms.length,24);
  // Count only application scroll writes. A viewport resize must not write
  // a competing scroll position while the browser is handling a gesture.
  await p.evaluate(()=>{
    window.moves=0;
    const original=window.scrollTo.bind(window);
    window.scrollTo=(...args)=>{window.moves++;original(...args)};
  });
  for(const [i,room] of rooms.entries()){
    const y=Math.round((marks[i]+.37*(marks[i+1]-marks[i]))*height);
    await move(p,y);
    await p.waitForFunction(key=>document.querySelector('.pf-story.is-current')?.dataset.cover===key&&
      document.querySelector('.pf-feature').dataset.face==='site',room);
    await p.evaluate(()=>{window.moves=0});
    await p.setViewportSize({width:390,height:i%2?736:826});
    await move(p,y+32);
    const result=await p.evaluate(()=>({
      key:document.querySelector('.pf-story.is-current').dataset.cover,
      face:document.querySelector('.pf-feature').dataset.face,
      moves:window.moves,clock:+document.querySelector('.nd-ring').style.getPropertyValue('--clock')
    }));
    assert.equal(result.key,room);
    assert.equal(result.face,'site');
    assert.equal(result.moves,1,'Unexpected scroll correction at '+room);
    assert(result.clock>.39&&result.clock<.41,room+' changed its timeline');
  }
  await p.close();
  console.log('PASS all 24 stories during toolbar changes.');
}
try{
  const keys=['jimmy-johns','pita-pit-uxbridge','royal-rouge','markham-home-renovation','residential-addition-and-basement'];
  for(const key of keys)await home(key);
  await replays(keys);
  await projects();
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
