// Run against a throwaway loopback preview. External requests are blocked.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPreview } from '../server.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.TN_PLAYWRIGHT || 'playwright');
const dataDirectory = mkdtempSync(join(tmpdir(), 'terranode-about-'));
const { server, store } = createPreview({port:0, dataDirectory, accessCode:'local-about-check'});
const routes = [
  ['.dipesh', 'preconstruction', 'Design & preconstruction'],
  ['.manjil', 'project-management', 'Project management'],
  ['.topics details:nth-child(1)', 'restaurant-construction', 'Restaurant construction'],
  ['.topics details:nth-child(2)', 'commercial-interiors', 'Commercial & franchise interiors'],
  ['.topics details:nth-child(3)', 'residential-renovations', 'Residential renovations']
];
const failures = [];
let browser;
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const about = base + '/about.html';
  browser = await chromium.launch({executablePath:process.env.TN_CHROME, headless:true, args:['--disable-background-networking']});
  async function createPage(width, height, options={}) {
    const page = await browser.newPage({viewport:{width,height}, colorScheme:width%3 ? 'light' : 'dark',
      reducedMotion:'reduce', isMobile:width<=760, hasTouch:width<=760, ...options});
    page.setDefaultTimeout(4500);
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', r => { if(r.status()>=400) failures.push(r.status()+' '+r.url()); });
    await page.route('**/*', route => {
      const url=route.request().url();
      if (url.startsWith(base+'/')) return route.continue();
      failures.push('External request '+url);
      return route.abort();
    });
    return page;
  }
  const sizes = [[320,568],[375,667],[390,844],[430,932],[568,320],[670,910],[710,900],
    [720,450],[768,1024],[820,1180],[844,390],[850,650],[932,430],[960,670],[1024,768],
    [1024,1366],[1180,820],[1280,720],[1440,900],[1766,980],[2560,1440]];
  for (const [width,height] of sizes) {
    const page = await createPage(width,height);
    await page.goto(about);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll('main img')].map(img=>{img.loading='eager';return img.decode()}));
    });
    const heading=page.locator('h1');
    assert.equal(await heading.textContent(),'Dipesh & Manjil.');
    const top=await heading.evaluate(h=>h.getBoundingClientRect().top+scrollY);
    const framing=await page.evaluate(()=>{
      const [left,right]=[...document.querySelectorAll('.founder img')].map(img=>img.getBoundingClientRect());
      const ledge=document.querySelector('.ledge').getBoundingClientRect();
      const site=document.querySelector('.site-photo img').getBoundingClientRect();
      // Original brim spans, eye levels and sleeve edges in the reference frames.
      return {
        difference:Math.abs(left.width*642-right.width*574)/1440,
        eyes:Math.abs(left.top+left.height*609/2160-right.top-right.height*545/2160),
        gap:(right.left+right.width*205/1440)-(left.left+left.width*1380/1440),
        seated:ledge.top >= left.top + left.height*1900/2160 &&
          ledge.top >= right.top + right.height*1700/2160,
        fullSite:Math.abs(site.height - site.width*2652/1800) < 1
      };
    });
    assert.ok(framing.difference<1 && framing.eyes<1,'Mismatched portrait framing at '+width);
    assert.ok(framing.gap>width*.12,'Crowded portraits at '+width);
    assert.ok(framing.seated,'Seated poses cropped at '+width);
    assert.ok(framing.fullSite,'Jobsite photograph cropped at '+width);
    if (width<=1100 && height>=width) {
      const layout=await page.evaluate(()=>{
        const bounds=el=>el.getBoundingClientRect();
        const titles=[...document.querySelectorAll('h1 > span')].map(bounds);
        const ledge=bounds(document.querySelector('.ledge'));
        const caption=bounds(document.querySelector('.plans-heading'));
        const site=bounds(document.querySelector('.site-photo img'));
        const columns=[...document.querySelectorAll('.founder')].map((founder,i)=>{
          const name=bounds(founder.querySelector('.portrait-name'));
          const role=bounds(founder.querySelector('.discipline'));
          const photo=bounds(founder.querySelector('img'));
          const hat=photo.top+photo.height*(i?280:310)/2160;
          const mid=r=>r.left+r.width/2;
          return Math.abs(mid(titles[i])-mid(name))<1 && Math.abs(mid(name)-mid(role))<1 &&
            name.top>titles[i].bottom && name.bottom<hat && role.top>ledge.top && role.bottom<ledge.bottom;
        });
        return {columns, clear:caption.top>=site.top-1 && caption.bottom<site.top+site.height*.36};
      });
      assert.ok(layout.columns.every(Boolean),'Portrait labels out of place at '+width);
      assert.ok(layout.clear,'Jobsite heading covers the subjects at '+width);
    }
    const bounds=async () => {
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.equal(overflow,0,'Page overflow at '+width);
    };
    await bounds();
    for (const name of ['dipesh','manjil']) {
      const summary=page.locator('.'+name+' summary');
      if(width<=760) await summary.tap();
      else await summary.press('Enter');
      await page.locator('#'+name+'-name').waitFor({state:'visible'});
      assert.equal(await page.locator('.founder[open]').count(),1);
      // Take one measurement so a scroll into view cannot split the readings.
      const layout=await heading.evaluate(h=>{
        const bio=document.querySelector('.founder[open] .biography').getBoundingClientRect();
        const button=document.querySelector('.hello-note a').getBoundingClientRect();
        const line=side=>{
          const style=getComputedStyle(h.querySelector('.amp'),'::'+side);
          return [style.width,style.borderTopWidth,style.opacity,style.transform];
        };
        return {
          clear:bio.top>=button.bottom-1 || button.top>=bio.bottom-1,
          top:h.getBoundingClientRect().top+scrollY, before:line('before'),after:line('after')
        };
      });
      assert.ok(layout.clear,'Obstructed enquiry at '+width);
      assert.ok(Math.abs(layout.top-top)<2,'Heading shifted at '+width);
      assert.deepEqual(layout.before,layout.after,'Unequal ampersand lines at '+width);
      await bounds();
    }
    for (const [selector] of routes.slice(2)){
      const panel=page.locator(selector);
      if(!await panel.evaluate(el=>el.open)) await panel.locator('summary').click();
      assert.equal(await page.locator('.topics [open]').count(),1);
      await bounds();
    }
    await page.context().close();
  }
  console.log('PASS portrait framing, controls, service choices and heading stability at '+sizes.length+' widths.');
  const phone=await createPage(390,844);
  const desktop=await createPage(1440,900);
  const before=store.view().responses.length;
  for (const [index,[selector,slug,service]] of routes.entries()){
    const page=index%2?desktop:phone;
    await page.goto(about);
    const panel=page.locator(selector);
    if(!await panel.evaluate(el=>el.open)) await panel.locator('summary').press('Space');
    await panel.locator('a.text-link').click();
    await page.waitForURL(base+'/start.html?service='+slug);
    assert.equal(await page.locator('.service-context strong').innerText(),service);
    assert.equal(await page.locator('.enquiry').getAttribute('action'),'/preview-intake/enquiry');
    await page.locator('#name').fill('Sample Owner');
    await page.locator('#reply').fill('sample@example.test');
    await page.locator('#idea').fill('Sample enquiry for '+slug+'.');
    await page.locator('#consent').check();
    const payload=await page.locator('form.enquiry').evaluate(form=>new FormData(form).get('entry.442279960'));
    assert.ok(payload.endsWith('Service — '+service));
    await page.getByRole('button',{name:'Send enquiry',exact:true}).click();
    await page.getByText(/Your enquiry was received. Preview receipt/).waitFor();
    assert.equal(store.view().responses.at(-1).input.service,service);
  }
  assert.equal(store.view().responses.length,before+5);
  console.log('PASS all five services reach the editable enquiry and simulated receipt with the correct context.');
  await phone.goto(about);
  await phone.locator('.hello-note a').tap();
  await phone.waitForURL(base+'/start.html');
  assert.ok(await phone.locator('.service-context').isHidden());
  await desktop.goto(about+'#manjil-name');
  await desktop.locator('.manjil[open] .biography').waitFor({state:'visible'});
  await desktop.locator('.node-switch').click();
  assert.equal(await desktop.locator('html').getAttribute('data-theme'),'light');
  await desktop.locator('.wall-switch').click();
  assert.equal(await desktop.locator('html').getAttribute('data-theme'),'dark');
  // The same original must remain available on either side of the GPU handoff.
  const motion=await createPage(390,844,{deviceScaleFactor:3});
  await motion.goto(about);
  const toggle=motion.locator('.motion');
  assert.ok(await toggle.isHidden());
  assert.equal(await motion.locator('.portrait-surface').count(),0);
  const gpu=await motion.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'));
  await motion.emulateMedia({reducedMotion:'no-preference'});
  const live=gpu ? '.rendered .portrait-surface' : '.still-depth img';
  for(const id of ['dipesh','manjil']) {
    const portrait=motion.locator('.'+id+' '+live);
    await portrait.waitFor({state:'visible'});
    if (gpu) assert.ok(await portrait.evaluate(canvas => {
      const rect = canvas.getBoundingClientRect();
      const frame = canvas.parentElement.getBoundingClientRect();
      const img = canvas.previousElementSibling.getBoundingClientRect();
      return Math.abs(canvas.width - rect.width * devicePixelRatio) < 1 &&
        Math.abs(canvas.height - rect.height * devicePixelRatio) < 1 &&
        Math.abs(rect.bottom - frame.bottom) < 1 && Math.abs(rect.width - img.width) < 1 &&
        rect.top < img.top + img.height * 280 / 2160;
    }), 'Full-density portrait from above the hat to the ledge');
    const target=motion.locator('.'+id+' .frame');
    const box=await target.boundingBox();
    await motion.mouse.move(box.x+box.width*.8,box.y+box.height*.35);
    await motion.waitForFunction(name=>parseFloat(document.querySelector('.'+name+' .frame').style.getPropertyValue('--pan'))>2,id);
    assert.ok(await motion.locator('.founder:not(.'+id+') .frame').evaluate(frame=>
      !(parseFloat(frame.style.getPropertyValue('--pan')) || parseFloat(frame.style.getPropertyValue('--rise')))));
    await motion.mouse.move(195,110);
    await motion.waitForFunction(name=>parseFloat(document.querySelector('.'+name+' .frame').style.getPropertyValue('--pan'))===0,id);
  }
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  assert.equal(await motion.locator('.rendered').count(),0);
  assert.ok(await motion.locator('.founder img').evaluateAll(images=>
    images.length===2 && images.every(i=>i.naturalWidth && getComputedStyle(i).opacity==='1')));
  await toggle.tap();
  await motion.locator('.dipesh '+live).waitFor({state:'visible'});
  await motion.emulateMedia({reducedMotion:'reduce'});
  await toggle.waitFor({state:'hidden'});
  assert.equal(await motion.locator('.rendered').count(),0);
  await motion.context().close();
  console.log('PASS independent high-density portraits, manual pause and system motion preferences.');
  const plain=await createPage(390,844,{javaScriptEnabled:false});
  await plain.goto(about);
  await plain.locator('.dipesh summary').tap();
  assert.ok(await plain.locator('#dipesh-name').isVisible());
  await plain.locator('.topics details:last-child summary').tap();
  assert.ok(await plain.locator('.topics details:last-child a.text-link').isVisible());
  assert.deepEqual(failures,[]);
  console.log('PASS direct contact, legacy founder link, light/dark, native disclosures without JS and no external requests.');
} finally {
  if (browser) await browser.close();
  server.close();
  rmSync(dataDirectory, {force:true, recursive:true});
}
