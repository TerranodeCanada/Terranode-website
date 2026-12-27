// Optional local browser checks. See docs/COUNTER-WALKTHROUGHS.md.
// No contact data leaves the test browser, even on a validation regression.
import assert from 'node:assert/strict';
import { collectionOrder } from '../site/collection.mjs';
import { publicEdition } from '../site/render.mjs';
import { routeLegacyFormTest } from './legacy-form-test-route.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4317/';
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const browser = await chromium.launch({headless:true, args:['--enable-gpu'],
  ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})});
const ordered = collectionOrder(publicEdition);
const homes = ordered.filter(p=>p.category==='residential');
const businesses = ordered.filter(p=>p.category!=='residential');
const errors=[];
async function check(viewport) {
  const context = await browser.newContext({viewport,hasTouch:viewport.width<700,reducedMotion:'reduce'});
  await context.route('**/*', async route => {
    if(await routeLegacyFormTest(route,base))return;
    const req=route.request();
    if(req.method()!=='GET')errors.push('Unexpected submission');
    return req.method()==='GET' && req.url().startsWith(base) ? route.continue() : route.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',err=>errors.push(err.message));
  const $=s=>page.locator(s);
  const go=async path=>{
    await page.goto(base+path);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width,path+' overflow');
  };
  const archive=async()=>{
    await go('projects');
    await page.waitForFunction(()=>document.querySelector('.reel').hidden);
    assert.ok(await $('.work-grid .card > a:first-child, .plate a').evaluateAll(links=>links.every(a=>/^[a-z0-9-]+$/.test(a.getAttribute('href')))));
  };
  const listed=async expected=>assert.deepEqual(
    await $('.work-grid .card:visible').evaluateAll(rows=>rows.map(s=>s.dataset.key)),expected.map(p=>p.slug));
  await archive();
  await listed(businesses.concat(homes));

  const revealFilters=async selector=>{
    if(!await $(selector).isVisible())await $('[data-refine]').click();
    await $(selector).waitFor();
  };
  if(await $('.pf-feature').count()){
    const story=$('.pf-story.is-current');
    const first=await story.getAttribute('data-cover');
    assert.equal(first,ordered[0].slug);
    assert.deepEqual(await $('.pf-story').evaluateAll(a=>a.map(e=>e.dataset.cover)),ordered.map(p=>p.slug));
    for(const start of [businesses.length,0]){
      await $('.nd-sectors [data-start="'+start+'"]').click();
      await page.waitForFunction(key=>document.querySelector('.pf-story.is-current').dataset.cover===key,ordered[start].slug);
    }
    await $('.pf-reveal').click();
    await $('.pf-feature[data-face=site]').waitFor();
    assert.ok(await story.locator('.pf-site img').evaluate(img=>img.naturalWidth>0));
    if(await $('.pf-story').count()>1){
      await $('[data-turn="1"]').click();
      await page.waitForFunction(first=>document.querySelector('.pf-story.is-current').dataset.cover!==first,first);
      assert.equal(await $('.pf-feature').getAttribute('data-face'),'front');
    }
    const nodes=$('.nd-track [data-journey]');
    assert.equal(await nodes.count(),await $('.pf-story').count());
    await $('.nd-map').click();
    await $('.nd-atlas[open]').waitFor();
    assert.equal(await $('.nd-tiles button').count(),await nodes.count());
    await $('.nd-tiles button').last().click();
    await page.waitForFunction(()=>document.querySelector('.nd-track button:last-child').getAttribute('aria-pressed')==='true');
    assert.equal(await story.locator('h2 a').getAttribute('href'),await $('.nd-open').getAttribute('href'));
    await $('.pf-reveal').click();
    assert.match(await $('.nd-sketch').innerText(),/Separate/);
    await $('.nd-sketch').click();
    assert.match(await $('.nd-sketch').innerText(),/Assemble/);
    await $('[data-beat="2"]').click();
    await $('.pf-feature[data-face=detail]').waitFor();
    await $('[data-exit]').click();
    await $('.pf-browse').click();
    await $('#nd-query').fill('Boston');
    await listed(businesses.filter(p=>p.slug.startsWith('boston-')));
    await $('#nd-query').fill('');
    await listed(businesses.concat(homes));
    // A vertical scroll reaches every project, in the same order as the tour.
    assert.ok(await $('.work-grid').evaluate(grid=>grid.scrollWidth<=grid.clientWidth+1));
    const tops=await $('.work-grid .card').evaluateAll(rows=>rows.map(row=>row.getBoundingClientRect().top));
    assert.ok(tops.every((top,i)=>!i || top>=tops[i-1]));
    await $('.work-grid .card').last().scrollIntoViewIfNeeded();
    await $('.work-grid .card').first().scrollIntoViewIfNeeded();
    for(const [path,subject,shot] of [
      ['spice-bar','Bar corner','spice-facing'],
      ['maine-node','Iron balusters','mn-stair']
    ]){
      await go('projects?node='+path+'&study=1');
      await $('.pf-feature[data-face=site] .nd-sketch').waitFor();
      assert.equal(await story.getAttribute('data-subject'),subject);
      assert.equal(await story.locator('.nd-show img').getAttribute('data-feature-image'),shot);
      assert.ok(await story.locator('.nd-registered').evaluate(sheet=>{
        const photo=sheet.querySelector('img').getBoundingClientRect();
        const trace=sheet.querySelector('svg').getBoundingClientRect();
        return photo.width>0 && ['left','top','width','height'].every(k=>Math.abs(photo[k]-trace[k])<1);
      }));
      await $('[data-exit]').click();
      await $('.pf-feature[data-face=front] .pf-reveal').waitFor();
      assert.equal(await story.locator('h2 a').getAttribute('href'),path);
    }
    await archive();
    await $('.pf-browse').click();
  }
  // A project URL is safe to copy regardless of how the collection was filtered.
  await revealFilters('[data-filter=franchise]');
  await $('[data-filter=franchise]').click();
  await $('[data-view=list]').click();
  const boston=$('.card a[href="boston-pizza"]');
  await boston.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
  const y=await page.evaluate(()=>scrollY);
  await boston.click();
  await page.waitForURL(base+'boston-pizza');
  assert.equal(await $('#project-title').innerText(),'Boston Pizza');
  // The original project file may also contain a link inside its closed archive.
  await $('.return[href*="filter=franchise"]:visible').waitFor();
  await page.reload();
  await $('.return[href*="filter=franchise"]:visible').waitFor();
  assert.equal(page.url(),base+'boston-pizza');
  await $('.return:visible').click();
  await page.waitForSelector('.work-grid.list');
  assert.equal(await $('[data-filter=franchise]').getAttribute('aria-pressed'),'true');
  await page.waitForFunction(y=>Math.abs(scrollY-y)<12,y);
  await page.goto(base+'boston-pizza-warden.html?from=all&view=gallery&at=440&slide=boston-pizza-warden#scope-title');
  await page.waitForURL(base+'boston-pizza#scope-title');
  await $('.return:visible').click();
  await page.waitForFunction(()=>Math.abs(scrollY-440)<10);
  assert.equal(page.url(),base+'projects');
  await go('start.html?project=boston-pizza-warden');
  assert.equal(await $('#reference').inputValue(),'Boston Pizza');
  assert.equal(await $('.back-project').getAttribute('href'),'boston-pizza');
  await go('start.html?project=boston-pizza');
  assert.equal(await $('#reference').inputValue(),'Boston Pizza');
  console.log('PASS',viewport.width,'clean project paths, saved list position, old bookmarks, chapters and form references');

  await archive();
  await $('[data-view=list]').click();
  await listed(businesses.concat(homes));
  await revealFilters('[data-filter=residential]');
  await $('[data-filter=residential]').click();
  await listed(homes);
  assert.equal(await $('.sector:visible').getAttribute('data-sector'),'residential');
  await $('[data-view=immersive]').click();
  await $('.reel .plate.current[data-key="'+homes[0].slug+'"]').waitFor();
  await $('.reel').press('End');
  await $('.reel .plate.current[data-key="'+homes.at(-1).slug+'"]').waitFor();
  await $('.archive-toggle').click();
  await revealFilters('[data-filter=all]');
  await $('[data-filter=all]').click();
  await revealFilters('#archive-location');
  await $('#archive-location').selectOption({label:'Windsor, Ontario'});
  await listed(businesses.filter(p=>p.location==='Windsor, Ontario'));
  await $('.archive-fields [data-reset-filters]').click();
  await listed(businesses.concat(homes));
  await $('.card[data-key=atithi] .study-link').click();
  await $('.light-model').waitFor();
  const range=$('.light-scrub input');
  assert.equal(await range.inputValue(),'50');
  await $('[data-pair="0"]').click();
  assert.equal(await range.inputValue(),'0');
  await range.press('End');
  assert.equal(await $('#room-detail').getAttribute('aria-hidden'),'false');
  await $('[data-pair="0.5"]').click();
  assert.equal(await $('.light-model').getAttribute('aria-hidden'),'false');
  const box=await $('.light-stage').boundingBox();
  await page.mouse.move(box.x+box.width*.33,box.y+box.height*.5);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.58,box.y+box.height*.5,{steps:7});
  await page.mouse.up();
  assert(+(await range.inputValue())>70);
  console.log('PASS',viewport.width,'project order, views, filters, Atithi comparison and drag');

  await archive();
  await $('.card[data-key=jimmy-johns] .study-link').click();
  await $('.study canvas').waitFor();
  assert.equal(await $('.slide.active').getAttribute('data-counter'),'jimmy-johns');
  await $('.project-call').click();
  await $('#call-time').waitFor();
  assert.match(await $('#reference').inputValue(),/Jimmy John/);
  assert.equal(await $('#contact-method').inputValue(),'Phone');
  assert.equal(await $('#contact-phone').evaluate(e=>e.required),true);
  await $('#name').fill('Local test');
  await $('#reply').fill('test@example.invalid');
  await $('#idea').fill('Counter layout');
  await $('#consent').check();
  await $('.enquiry .action').click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'contact-phone');
  await $('#contact-phone').fill('416-555-0100');
  await $('#call-time').fill('Wednesday afternoon');
  const data=()=>$('.enquiry').evaluate(form=>Object.fromEntries(new FormData(form)));
  const values=await data();
  assert.equal(values['entry.409306845'],'416-555-0100');
  assert.equal(values['entry.1404432297'],'Phone');
  assert.match(values['entry.442279960'],/Counter layout[\s\S]+Jimmy John[\s\S]+Wednesday afternoon/);
  assert(!page.url().includes('555-0100'));
  await $('#contact-method').selectOption('Email');
  assert(await $('#call-window').isHidden());
  assert.equal(await $('#contact-phone').evaluate(e=>e.required),false);
  assert(!(await data())['entry.442279960'].includes('Wednesday'));
  await go('start.html?service=preconstruction');
  assert.equal(await $('#contact-method').inputValue(),'Email');
  assert((await data())['entry.442279960'].includes('Design & preconstruction'));
  await go('');
  if(await $('.mast .ask').isVisible())await $('.mast .ask').click();
  else {
    await $('.mast .menu').click();
    await $('.mast .menu-ask').click();
  }
  await $('#call-time').waitFor();
  assert.equal(await $('#reference').inputValue(),'');
  console.log('PASS',viewport.width,'call invitation, phone validation, reference, time and email option');
  await context.close();
}
try {
  for(const [width,height] of [[1440,900],[390,844]])await check({width,height});
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
