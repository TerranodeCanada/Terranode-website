// Optional WebKit interaction test. A browser can verify a trusted switch
// change, but only an iPhone can confirm physical feedback. No form submits.
import assert from 'node:assert/strict';
const {webkit,devices}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.FEEDBACK_BASE_URL || 'http://127.0.0.1:4317/');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname) || base.href==='https://terranode.ca/');
const browser=await webkit.launch();
try {
  const page=await browser.newPage({...devices['iPhone 15']});
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.context().route('**/*',route=>{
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
  const tap=async i=>{
    const cap=keys.nth(i).locator('.keycap');
    await cap.scrollIntoViewIfNeeded();
    const {x,y,width,height}=await cap.boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  async function visit(path='') {
    await page.goto(new URL(path+'#begin',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('.mast .sound-key').waitFor();
    assert.equal(await keys.count(),5);
    assert.equal(await page.locator('.key-bed').getByRole('link').count(),5);
    assert.equal(await page.locator('.key-bed').getByRole('switch').count(),0);
    await keys.evaluateAll(links=>{
      window.stay=true;
      links.forEach((a,i)=>{
        const input=a.querySelector('.keycap').shadowRoot?.querySelector('input');
        if(!input?.switch)throw Error('Missing native iPhone switch');
        input.addEventListener('change',e=>testKeys.toggles.push([i,e.isTrusted]));
      });
    });
  }
  await visit();
  const hrefs=await keys.evaluateAll(links=>links.map(a=>a.getAttribute('href')));
  for(let i=0;i<5;i++)await tap(i);
  assert.deepEqual(await current(),{toggles:hrefs.map((_,i)=>[i,true]),actions:hrefs,notes:0});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('.keycap').shadowRoot.querySelector('input').disabled);
  await tap(1);
  assert.equal((await current()).toggles.length,5);
  assert.deepEqual((await current()).actions,[...hrefs,hrefs[1]]);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>!document.querySelector('.keycap').shadowRoot.querySelector('input').disabled);
  await keys.first().press('Enter');
  assert.equal((await current()).toggles.length,5);
  await page.locator('.mast .sound-key').tap();
  await page.waitForTimeout(180);
  await page.evaluate(()=>{testKeys.notes=0;testKeys.actions=[];testKeys.toggles=[];});
  await tap(0);
  await page.waitForTimeout(250);
  assert.deepEqual(await current(),{toggles:[[0,true]],actions:[hrefs[0]],notes:1});
  await visit('atithi');
  await page.evaluate(()=>{window.stay=false;});
  await tap(1);
  await page.waitForURL(new URL('start.html?project=atithi&call=1',base).href);
  await visit();
  await page.locator('.mast .sound-key').tap();
  await page.evaluate(()=>{window.stay=false;});
  await tap(4);
  await page.waitForURL(new URL('projects',base).href);
  assert.deepEqual(errors,[]);
  console.log('PASS: five trusted switch changes, link destinations, sound, keyboard, reduced motion, callback and projects.');
} finally { await browser.close(); }
