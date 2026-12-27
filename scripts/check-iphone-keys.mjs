// Optional WebKit interaction test. A browser can verify a trusted switch
// change, but only an iPhone can confirm physical feedback. No form submits.
import assert from 'node:assert/strict';
import { routeLegacyFormTest } from './legacy-form-test-route.mjs';
const {webkit,devices}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.FEEDBACK_BASE_URL || 'http://127.0.0.1:4317/');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname) || base.href==='https://terranode.ca/');
const browser=await webkit.launch();
try {
  const page=await browser.newPage({...devices['iPhone 15']});
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.context().route('**/*',async route=>{
    if(await routeLegacyFormTest(route,base))return;
    const req=route.request();
    if(req.method()==='GET' && new URL(req.url()).origin===base.origin)return route.continue();
    return route.abort();
  });
  await page.addInitScript(()=>{
    window.testKeys={toggles:[],actions:[],notes:0};
    addEventListener('click',e=>{
      const a=e.target;
      if(!a.matches?.('a.contact-key'))return;
      testKeys.actions.push(a.getAttribute('href'));
      if(a.protocol==='mailto:' || a.target==='_blank' || window.stay)e.preventDefault();
    },true);
    const proto=AudioBufferSourceNode.prototype,start=proto.start;
    proto.start=function(...args) {
      testKeys.notes++;
      this.disconnect();
      return start.apply(this,args);
    };
  });
  const keys=page.locator('.key-bed a.contact-key');
  const current=()=>page.evaluate(()=>testKeys);
  const tap=async (i,selector='.keycap')=>{
    const cap=keys.nth(i).locator(selector);
    await cap.scrollIntoViewIfNeeded();
    const {x,y,width,height}=await cap.boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  async function visit(path='') {
    await page.goto(new URL(path+'#begin',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('.mast .sound-key').waitFor();
    assert.equal(await keys.count(),3);
    assert.equal(await page.locator('.key-bed').getByRole('link').count(),3);
    assert.equal(await page.locator('.key-bed').getByRole('switch').count(),0);
    await observeKeys();
  }
  async function observeKeys(){
    await keys.evaluateAll(links=>{
      window.stay=true;
      links.forEach((a,i)=>{
        const input=a.querySelector('tn-press')?.shadowRoot?.querySelector('input');
        if(!input?.switch)throw Error('Missing native iPhone switch');
        input.addEventListener('change',e=>testKeys.toggles.push([i,e.isTrusted]));
      });
    });
  }
  await visit();
  const hrefs=await keys.evaluateAll(links=>links.map(a=>a.getAttribute('href')));
  for(let i=0;i<3;i++)await tap(i);
  assert.deepEqual(await current(),{toggles:hrefs.map((_,i)=>[i,true]),actions:hrefs,notes:0});
  await page.evaluate(()=>{testKeys.actions=[];testKeys.toggles=[];});
  for(let i=0;i<3;i++)await tap(i,'.key-label');
  assert.deepEqual(await current(),{toggles:hrefs.map((_,i)=>[i,true]),actions:hrefs,notes:0});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('.contact-key tn-press'));
  await tap(1);
  assert.equal((await current()).toggles.length,3);
  assert.deepEqual((await current()).actions,[...hrefs,hrefs[1]]);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>document.querySelector('.contact-key tn-press'));
  await observeKeys();
  await keys.first().press('Enter');
  assert.equal((await current()).toggles.length,3);
  await page.locator('.mast .sound-key').tap();
  await page.waitForTimeout(180);
  await page.evaluate(()=>{testKeys.notes=0;testKeys.actions=[];testKeys.toggles=[];});
  await tap(0);
  await page.waitForTimeout(250);
  assert.deepEqual(await current(),{toggles:[[0,true]],actions:[hrefs[0]],notes:1});
  await visit('atithi');
  await page.evaluate(()=>{window.stay=false;});
  await tap(0);
  await page.waitForURL(new URL('start.html?project=atithi&call=1',base).href);
  await visit();
  await page.locator('.mast .sound-key').tap();
  await page.evaluate(()=>{window.stay=false;});
  await page.locator('.contact-explore').tap();
  await page.waitForURL(new URL('projects',base).href);
  await page.locator('.mast .sound-key').waitFor();
  // Watch a real control and the native switch independently. A press on
  // the artwork must reach the page once even when haptics are suppressed.
  async function checkPress(selector) {
    const key=page.locator(selector).first();
    await key.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await key.evaluate(control=>{
      const input=control.querySelector('tn-press')?.shadowRoot?.querySelector('input');
      if(!input?.switch)throw Error('Missing press face for '+control.outerHTML.slice(0,90));
      window.observed={actions:0,switches:0};
      input.addEventListener('change',e=>{if(e.isTrusted)observed.switches++;},{once:true});
      control.addEventListener('click',()=>observed.actions++);
    });
    await key.tap();
    assert.deepEqual(await page.evaluate(()=>observed),{actions:1,switches:1},selector);
  }
  if(!await page.locator('[data-filter=residential]').isVisible())await checkPress('[data-refine]');
  await checkPress('[data-filter=residential]');
  assert.equal(await page.locator('[data-filter=residential]').getAttribute('aria-pressed'),'true');
  await checkPress('[data-view=list]');
  await checkPress('[data-view=immersive]');
  await checkPress('[data-move="1"]');
  async function open(path) {
    await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
    await page.locator('.mast .sound-key').waitFor();
    assert.equal(await page.getByRole('switch').count(),0);
  }
  await open('/');
  assert.equal(await page.locator('footer a tn-press,.skip tn-press').count(),0);
  assert.equal(await page.locator('.hero .model-link > tn-press').count(),1);
  await checkPress('[data-home-step="1"]');
  assert.equal(await page.locator('.counter span').first().textContent(),'02');
  await checkPress('.menu');
  await page.getByRole('link',{name:'Projects',exact:true}).first().waitFor();
  await page.locator('#main-nav a[href="projects"]').tap();
  await page.waitForURL(new URL('projects',base).href);
  await open('atithi');
  await checkPress('[data-pair="0"]');
  await checkPress('[data-room-view="1"]');
  await checkPress('a[data-large]:visible');
  await checkPress('dialog[open] [data-step="1"]');
  await checkPress('dialog[open] .close-viewer');
  assert.equal(await page.locator('dialog[open]').count(),0);
  await open('raju-omlet-etobicoke');
  await checkPress('[data-step-photo="2"]');
  await checkPress('[data-enter-light]:visible');
  await checkPress('dialog[open] .ro-close');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('tn-press'));
  await page.locator('[data-step-photo="0"]').tap();
  assert.equal(await page.locator('[data-step-photo="0"]').getAttribute('aria-pressed'),'true');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>document.querySelector('tn-press'));
  assert.equal(await page.locator('tn-press tn-press').count(),0);
  await open('start.html');
  assert.equal(await page.locator('form tn-press, #measurement-choice tn-press').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: contact keys, navigation, sound, keyboard, reduced motion, filters, carousel, photos and walkthrough.');
} finally { await browser.close(); }
