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
  for (const [width,height] of [[320,568],[390,844],[720,450],[768,1024],[960,670],[1024,768],[1280,720],[1440,900],[1766,980],[2560,1440]]) {
    const page = await createPage(width,height);
    await page.goto(about);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll('main img')].map(img=>{img.loading='eager';return img.decode()}));
    });
    const heading=page.locator('h1');
    assert.equal(await heading.textContent(),'Dipesh & Manjil.');
    const top=await heading.boundingBox();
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
      const bio=await page.locator('.founder[open] .biography').boundingBox();
      const button=await page.locator('.hello-note a').boundingBox();
      assert.ok(bio.y >= button.y+button.height-1 || button.y >= bio.y+bio.height-1, 'Obstructed enquiry at '+width);
      const position=await heading.boundingBox();
      assert.ok(Math.abs((position.y+await page.evaluate(()=>scrollY))-top.y)<2,'Heading shifted at '+width);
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
  console.log('PASS portrait controls, service choices, layout and heading stability at 10 widths.');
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
  await desktop.locator('[data-theme-set=light]').click();
  assert.equal(await desktop.locator('html').getAttribute('data-theme'),'light');
  await desktop.locator('[data-theme-set=dark]').click();
  assert.equal(await desktop.locator('html').getAttribute('data-theme'),'dark');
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
