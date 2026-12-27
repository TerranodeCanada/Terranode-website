// Optional Playwright smoke test. Run against scripts/serve.mjs or its --production build.
// BROWSER=webkit|firefox|chromium, FEEDBACK_BASE_URL, PLAYWRIGHT_MODULE and CHROME_PATH are optional.
import assert from 'node:assert/strict';
import { routeLegacyFormTest } from './legacy-form-test-route.mjs';

const engine = process.env.BROWSER || 'chromium';
const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.FEEDBACK_BASE_URL || 'http://127.0.0.1:4317/');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname), 'Use the local preview');
const browser = await playwright[engine].launch(engine === 'chromium' ? {
  args: ['--mute-audio','--autoplay-policy=user-gesture-required'],
  executablePath: process.env.CHROME_PATH
} : {});
const errors = [];

async function check(touch) {
  const page = await browser.newPage({
    viewport: {width:touch ? 390 : 1280, height:860}, hasTouch:touch, isMobile:touch
  });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.context().route('**/*', async route => {
    if(await routeLegacyFormTest(route,base))return;
    const req = route.request();
    return req.method() === 'GET' && new URL(req.url()).origin === base.origin
      ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    window.taps = [];
    window.sounds = [];
    window.blockLinks = true;
    Object.defineProperty(navigator,'vibrate',{configurable:true, value:ms => {
      taps.push(ms);
      return true;
    }});
    let phase;
    for (const name of ['pointerdown','pointerup','click','keydown']) {
      window.addEventListener(name,e => {
        phase = name;
        if(name === 'click' && blockLinks && e.target.closest('a')) e.preventDefault();
      },true);
    }
    const proto = AudioBufferSourceNode.prototype;
    const start = proto.start;
    proto.start = function(...args) {
      const values = this.buffer.getChannelData(0);
      const peak = Math.max(...values.map(Math.abs));
      if (peak > .012) sounds.push({phase, length:this.buffer.duration, channels:this.buffer.numberOfChannels, rate:this.playbackRate.value, peak});
      this.disconnect(); // Keep the test silent, including in WebKit.
      return start.apply(this,args);
    };
  });
  const visit = path => page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
  const keys = page.locator('#begin .contact-key');
  const sound = page.locator('.mast .sound-key');
  const result = () => page.evaluate(() => ({sounds,taps}));
  const reset = async () => {
    await page.waitForTimeout(70);
    await page.evaluate(() => { taps.length = sounds.length = 0; });
  };
  const activate = loc => touch ? loc.tap() : loc.click();
  await visit('#begin');
  assert.equal(await keys.count(), 3);
  await sound.waitFor();
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  await activate(keys.first());
  assert.deepEqual(await result(), {sounds:[],taps:touch?[[12,27,5]]:[]}, 'Silent by default, haptics independent');
  await activate(sound);
  assert.equal(await page.locator('.sound-key[aria-pressed=true]').count(),2);
  assert.equal((await result()).sounds.length,1);
  for(let i = 0; i < 3; i++) {
    await reset();
    await activate(keys.nth(i).locator('.key-label'));
    const {sounds,taps} = await result();
    assert.equal(sounds.length,1, 'One contact stroke per activation of key '+i);
    assert.equal(sounds[0].length,.160);
    assert.equal(sounds[0].channels,2);
    assert(Math.abs(sounds[0].peak-.0335)<.0002,'Soft contact click');
    assert.equal(sounds[0].rate,1,'Consistent mix pitch on each contact key');
    assert.equal(sounds[0].phase,touch?'pointerup':'pointerdown');
    assert.deepEqual(taps,touch?[[12,27,5]]:[]);
  }
  await reset();
  await keys.first().evaluate(a => a.click());
  assert.deepEqual(await result(),{sounds:[],taps:[]},'Synthetic click stays silent');
  await keys.first().press('Enter');
  assert.deepEqual((await result()).sounds.map(s=>s.phase),['keydown']);
  assert.deepEqual((await result()).taps,[]);
  if(touch && engine === 'chromium') {
    await reset();
    const cdp = await page.context().newCDPSession(page);
    const box = await keys.first().boundingBox();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    const move = (type,delta) => cdp.send('Input.dispatchTouchEvent',{
      type,touchPoints:type === 'touchEnd' ? [] : [{x,y:y+delta}]
    });
    await move('touchStart',0);
    await move('touchMove',55);
    await move('touchMove',86);
    await move('touchEnd',0);
    await page.waitForTimeout(140);
    assert.deepEqual(await result(),{sounds:[],taps:[]},'Scroll stays silent');
    assert.equal(await page.locator('.contact-key.pressed').count(),0);
    await cdp.detach();
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await reset();
  await activate(keys.last());
  assert.deepEqual((await result()).taps,[],'Reduced motion skips vibration');
  assert.equal((await result()).sounds.length,1);
  const next = page.locator(touch?'[data-home-step="1"]':'[data-slide="1"]');
  await activate(next);
  assert.deepEqual((await result()).taps,[],'Reduced motion also skips button feedback');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await reset();
  await activate(page.locator('footer a[href="projects"]').first());
  assert.deepEqual((await result()).taps,[],'Footer reading links stay quiet');
  await reset();
  const ordinary = page.locator(touch?'.mast .menu-ask':'.mast .ask');
  if(touch){
    await activate(page.locator('.mast .menu'));
    await reset();
  }
  await activate(ordinary);
  assert.deepEqual((await result()).sounds.map(s=>s.phase),[touch?'pointerup':'pointerdown']);
  assert((await result()).sounds[0].rate>.985,'Ordinary link retains its pitch');
  assert.deepEqual((await result()).taps,touch?[[12,27,5]]:[]);
  if (touch) {
    // Fix the clock for the guard only. Both real taps must change slides.
    await reset();
    await page.evaluate(() => {
      const t = performance.now()+200;
      performance.now = () => t;
      window.advances = 0;
      document.querySelector('.hero').addEventListener('roomturn',()=>advances++);
    });
    if(await page.locator('.mast .menu-ask').isVisible())await activate(page.locator('.mast .menu'));
    await reset();
    await page.locator('[data-home-step="2"]').tap();
    await next.tap();
    assert.equal(await page.evaluate(()=>advances),2);
    assert.deepEqual((await result()).taps,[6],'Rapid taps share one light pulse');
    await page.evaluate(()=>{delete performance.now;});
    await page.waitForTimeout(245);
  }
  // Observe native actions after the site's own handlers. Intercept them
  // here so the test never opens an email app or an external website.
  await page.evaluate(() => {
    window.blockLinks = false;
    window.nativeActions = [];
    window.addEventListener('click',e => {
      if (!e.target.closest('a')) return;
      nativeActions.push(!e.defaultPrevented);
      e.preventDefault();
    });
  });
  for(const i of [1,2]) {
    await reset();
    await activate(keys.nth(i));
    assert.equal((await result()).sounds.length,1);
    assert.deepEqual((await result()).taps,touch?[[12,27,5]]:[]);
  }
  if(!touch) {
    await reset();
    await keys.first().click({modifiers:['Shift']});
  }
  assert.deepEqual(await page.evaluate(()=>nativeActions),touch?[true,true]:[true,true,true]);
  if(touch) {
    await visit('/');
    await sound.waitFor();
    await page.evaluate(()=>{window.blockLinks=false;});
    await activate(sound);
    await page.waitForTimeout(200);
    await activate(page.locator('.mast .menu'));
    await activate(ordinary);
    await page.waitForURL('**/start.html?call=1');
    await sound.waitFor();
    await activate(sound);
    assert.equal(await sound.getAttribute('aria-pressed'),'true');
  }
  await visit('atithi');
  await sound.waitFor();
  assert.equal(await sound.getAttribute('aria-pressed'),'true','Sound preference persists');
  await page.evaluate(()=> { blockLinks = false; delete navigator.vibrate; });
  await activate(page.locator('a[data-large]:visible').first());
  await page.locator('dialog[open] .close-viewer').waitFor();
  await page.waitForTimeout(125);
  assert.equal(new URL(page.url()).pathname, '/atithi');
  assert.equal((await result()).sounds.length,1);
  await page.locator('.close-viewer').click();
  await reset();
  await activate(keys.first());
  await page.waitForURL('**/start.html?project=atithi&call=1');
  await sound.waitFor();
  await activate(sound);
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  assert.deepEqual((await result()).sounds,[]);
  await page.close();
  console.log(engine,touch?'touch':'desktop','passed');
}
try {
  await check(false);
  if(engine !== 'firefox') await check(true);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
