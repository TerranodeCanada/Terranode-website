// Optional browser regression check. Start scripts/serve.mjs first, then run
// with Playwright and a WebGL2-capable Chromium. No production dependency.
import assert from 'node:assert/strict';
import { projectPath } from '../site/project-paths.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4317/';
const browser = await chromium.launch({
  headless: true, args: ['--enable-gpu'],
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
});
const errors = [];
const projects = [
  ['jimmy-johns','Jimmy John’s','Windsor','counter-windsor'],
  ['raju-omlet','Raju Omlet','Etobicoke','counter-etobicoke'],
  ['mr-puffs-london','Mr. Puffs','London','counter']
];

async function checkSlide(page,[key,name,city,poster],still=false) {
  assert.equal(await page.locator('.slide.active').getAttribute('data-counter'),key);
  assert.equal(await page.locator('.location a:visible').getAttribute('href'),projectPath(key));
  assert.equal(await page.locator('.project-story').getAttribute('href'),projectPath(key));
  assert.equal(await page.locator('.study-copy .project-call').getAttribute('href'),'https://portal.terranode.ca/connect?call=1&project='+encodeURIComponent(projectPath(key)));
  assert.ok((await page.locator('.study-copy .label').innerText()).toLowerCase().includes(city.toLowerCase()));
  assert.equal(await page.locator('.model-still').getAttribute('src'),'assets/atelier/'+poster+'.webp');
  await page.locator('.model-still').evaluate(image=>image.decode());
  if (still) {
    await page.getByRole('link',{name:'View the '+name+' counter detail'}).waitFor();
    assert.equal(await page.locator('.model-view canvas').count(),0);
    assert.ok(await page.locator('.model-still').isVisible());
    assert.ok(await page.locator('.model-bar').isHidden());
    return;
  }
  await page.locator('.study canvas').waitFor();
  assert.ok((await page.locator('.study canvas').getAttribute('aria-label')).startsWith(name+' '+city));
  assert.equal(await page.locator('.model-link').getAttribute('aria-label'),'Explore the '+name+' counter and kitchen in 3D');
  assert.equal(await page.locator('.expand-room').count(),1);
  assert.equal(await page.locator('.room-inspector').count(),1);
  assert.equal(await page.locator('.unpack').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('.kitchen').getAttribute('aria-pressed'),'false');
}

async function checkCounterTours(viewport) {
  const page=await open(viewport);
  await page.locator('.study canvas').waitFor();
  for(const project of projects.slice(0,2)){
    await page.locator('[data-slide="1"]').click();
    await checkSlide(page,project);
    await page.waitForSelector(project[0]==='jimmy-johns'?'.moving .windsor-film':'.moving .etobicoke-film');
    assert.equal(page.workers().length,1);
    await page.evaluate(()=>{
      document.querySelector('.model-link').addEventListener('click',()=>performance.mark('enter'),{once:true});
      document.querySelector('.study').addEventListener('focus',()=>performance.mark('land'),{once:true});
    });
    await page.locator('.model-link').click();
    const duration=12000;
    await page.waitForFunction(()=>document.activeElement.id==='detail',null,{timeout:duration+3000});
    const elapsed=await page.evaluate(()=>performance.measure('guide','enter','land').duration);
    assert.ok(Math.abs(elapsed-duration)<1000,project[1]+' tour '+elapsed+' ms');
    await page.waitForSelector('.arrived .model-bar');
    assert.ok(await page.locator('canvas.entrance').isHidden(),project[1]+' should bypass the stair');
    await page.locator('.film-replay').click();
    await page.waitForSelector('.film-play.playing:visible');
    await page.waitForFunction(()=>scrollY>420&&scrollY<1000);
    await page.locator('.film-play').click();
    await page.waitForSelector('.film-play:not(.playing)');
    if(project[0]==='raju-omlet'){
      const sweep=page.locator('.etobicoke-film.can-light');
      await sweep.waitFor();
      assert.ok((await sweep.innerText()).includes('Sweep the lights'));
      const before=await page.evaluate(()=>scrollY);
      await page.mouse.move(viewport.width*.21,viewport.height*.44);
      await page.mouse.move(viewport.width*.79,viewport.height*.44,{steps:10});
      assert.equal(await page.evaluate(()=>scrollY),before);
    }
    const slider=page.locator('.film-track input');
    await slider.evaluate(el=>{el.value=643;el.dispatchEvent(new Event('input'));});
    await page.waitForSelector('.film-pins:not([inert])');
    const pins=await page.locator('.film-pins button').all();
    assert.equal(pins.length,3);
    const held=await page.evaluate(()=>scrollY);
    for(const pin of pins){
      // A locator click may first scroll the button into the centre of
      // the screen, which seeks this film. Hit the actual projected point.
      const rect=await pin.boundingBox();
      await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
      assert.equal(await pin.getAttribute('aria-pressed'),'true');
      await page.waitForFunction(()=>document.querySelector('.project-film').style.getPropertyValue('--focus')==='1');
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>document.querySelector('.project-film').style.getPropertyValue('--focus')==='0');
      assert.equal(await pin.getAttribute('aria-pressed'),'false');
      assert.equal(await page.evaluate(()=>scrollY),held);
    }
    await page.locator('.film-play').click();
    await page.waitForSelector('.film-play.playing');
    await page.locator('.film-skip').click();
    await page.waitForSelector('.arrived .model-bar');
    await page.locator('[data-turn="1"]').click();
    await page.locator('.unpack').click();
    assert.equal(await page.locator('.unpack').getAttribute('aria-pressed'),'true');
    await page.locator('.expand-room').click();
    assert.ok((await page.locator('dialog[open]').getAttribute('aria-label')).includes(project[1]));
    await page.locator('.kitchen').click();
    assert.equal(await page.locator('.kitchen').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.unpack').getAttribute('aria-pressed'),'false');
    await page.locator('[data-zoom="1"]').click();
    assert.equal(await page.locator('[data-zoom="0"]').innerText(),'125%');
    await page.keyboard.press('Escape');
    await page.locator('.study canvas').waitFor();
    await page.evaluate(()=>scrollTo(0,0));
    await page.waitForFunction(()=>document.querySelector('.hero').style.getPropertyValue('--hero-copy')==='1');
    console.log(project[1]+', '+viewport.width+'px, guided tour '+(elapsed/1000).toFixed(2)+' s');
  }
  // Start another selection before the image, worker or shader can be ready.
  await page.evaluate(()=>{
    for (let n=0;n<10;n++) document.querySelector('[data-slide="1"]').click();
  });
  await checkSlide(page,projects[2]);
  assert.equal(await page.locator('.project-film').count(),0);
  assert.equal(page.workers().length,1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForSelector('.sequence:not(.moving)');
  await page.locator('[data-slide="1"]').press('ArrowLeft');
  await checkSlide(page,projects[1]);
  await page.locator('.model-link').click();
  await page.waitForFunction(()=>document.activeElement.id==='detail');
  const href=await page.locator('.model-link').getAttribute('href');
  await page.goto(href);
  await checkSlide(page,projects[1]);
  await page.close();
}

async function open(viewport, mode = 'worker') {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, reducedMotion: 'no-preference' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/GL_INVALID_|Shader Error/.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(mode => {
    if (mode !== 'worker') window.Worker = undefined;
    if (mode === 'still') {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : getContext.call(this, type, ...args);
      };
    }
  }, mode);
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  assert.equal(page.workers().length, 0, 'Do not build the counter before intent');
  await page.locator('.model-link').focus(); // Keyboard intent warms the selected model.
  return page;
}

try {
  for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
    const page = await open(viewport);
    await page.locator('.study canvas').waitFor();
    assert.equal(page.workers().length, 1, 'Expected a dedicated model renderer');
    await page.locator('.moving .entrance').waitFor();
    // Measure from the actual click to the handoff to the interactive model.
    await page.evaluate(() => {
      document.querySelector('.model-link').addEventListener('click', () => performance.mark('tour-start'), {once:true});
      document.querySelector('.study').addEventListener('focus', () => performance.mark('tour-end'), {once:true});
    });
    await page.locator('.model-link').click();
    await page.waitForFunction(() => document.activeElement.id === 'detail', null, {timeout:10500});
    const elapsed = await page.evaluate(() => performance.measure('guided tour', 'tour-start', 'tour-end').duration);
    assert(elapsed >= 7000 && elapsed <= 9000, 'Guided tour took ' + elapsed + ' ms');
    assert(await page.locator('.arrived .model-bar').isVisible(), 'Counter should be interactive on arrival');
    console.log(viewport.width + 'px, guided tour ' + (elapsed/1000).toFixed(2) + ' s');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => document.querySelector('.hero').style.getPropertyValue('--hero-copy') === '1');
    // A visitor who manually stops on the terracotta inset can open the door.
    await page.evaluate(() => {
      const travel = parseFloat(document.querySelector('.sequence').style.getPropertyValue('--travel'));
      scrollTo({top: Math.round(travel * .46), behavior:'instant'});
    });
    const door = page.getByRole('button', {name:/Open the Terranode door/});
    await door.waitFor({state:'visible',timeout:3000});
    if (viewport.width === 390) await door.press('Enter');
    else await door.click({timeout:3000});
    await page.waitForFunction(() => document.activeElement.id === 'detail', null, {timeout:6900});
    assert(await door.isHidden(), 'Door should be out of the way when exploring the model');
    console.log(viewport.width + 'px, manual doorway to interactive counter');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => document.querySelector('.hero').style.getPropertyValue('--hero-copy') === '1');
    const sample = await page.evaluate(async () => {
      const hero = document.querySelector('.hero');
      const study = document.querySelector('.study');
      const sequence = document.querySelector('.sequence');
      const height = parseFloat(getComputedStyle(sequence).getPropertyValue('--travel'));
      const entrance = sequence.querySelector('.entrance');
      const frame = () => new Promise(requestAnimationFrame);
      const times = [];
      let misalignment = 0, entered = false, bufferResets = 0;
      // Mobile address bars can dispatch resize repeatedly while the sticky
      // scene keeps the same dimensions. Resetting the buffer erases its frame.
      const observer = new MutationObserver(records => { bufferResets += records.length; });
      observer.observe(entrance, { attributeFilter: ['width','height'] });
      // Cover both directions and a reversal while the restaurant is in view.
      for (const [from, to, count] of [[0, .95, 80], [.95, .22, 36], [.22, 1, 32]]) {
        for (let i = 1; i <= count; i++) {
          times.push(await frame());
          if (!entrance.hidden && getComputedStyle(hero).visibility === 'hidden') entered = true;
          if (scrollY < height * .55) {
            misalignment = Math.max(misalignment, Math.abs(
              hero.getBoundingClientRect().top - study.getBoundingClientRect().top
            ));
          }
          scrollTo(0, height * (from + (to - from) * i / count));
          if (i === Math.floor(count/2)) window.dispatchEvent(new Event('resize'));
        }
      }
      await frame();
      await frame();
      observer.disconnect();
      return {
        entered, height, misalignment, bufferResets,
        finalTop: study.getBoundingClientRect().top,
        intervals: times.slice(1).map((time, i) => time - times[i]).sort((a,b) => a-b)
      };
    });
    assert(sample.entered, 'The walkthrough did not play');
    assert(sample.height > viewport.height*2.3 && sample.height < viewport.height*2.5, 'Unexpected walkthrough length');
    assert.equal(sample.bufferResets, 0, 'Same-size viewport events cleared the entrance canvas');
    await page.waitForSelector('.arrived .entrance[hidden]', {state:'attached'});
    assert(sample.misalignment < 1, 'The opening and counter moved apart');
    assert(Math.abs(sample.finalTop) < 1, 'The detail did not settle at the top');
    const p95 = sample.intervals[Math.floor(sample.intervals.length * .95)];
    console.log(viewport.width + 'px, p95 frame interval ' + p95.toFixed(1) + ' ms');
    // A single coarse wheel notch can cross the end of the sticky scene.
    // The camera and following section must move together, with no snap,
    // overshoot, additional scroll distance or residual translation.
    const handoff = await page.evaluate(async travel => {
      const frame = () => new Promise(requestAnimationFrame);
      const stage = document.querySelector('.walk-stage');
      const next = document.querySelector('#approach');
      scrollTo({top: travel-80, behavior:'instant'});
      await new Promise(resolve => setTimeout(resolve, 250));
      const gap = next.getBoundingClientRect().top - stage.getBoundingClientRect().bottom - (travel-scrollY);
      const positions = [];
      let drift = 0;
      const start = await frame();
      // Register the sample after the scroll handler has requested its paint.
      const scrolled = new Promise(resolve => addEventListener('scroll', resolve, {once:true}));
      scrollTo({top: travel+160, behavior:'instant'});
      await scrolled;
      let now;
      do {
        now = await frame();
        const rect = stage.getBoundingClientRect();
        drift = Math.max(drift, Math.abs(next.getBoundingClientRect().top-rect.bottom-gap));
        positions.push(-rect.top);
      } while (now-start < 250);
      return {positions, drift, y:scrollY, released:!stage.style.translate && !next.style.translate};
    }, sample.height);
    assert(handoff.positions.some(y => y>1 && y<159), 'Coarse step snapped past the model');
    assert(handoff.positions.every((y,i,a) => y >= (a[i-1] ?? 0)-1 && y <= 161), 'Handoff overshot or reversed');
    assert(handoff.drift < 1, 'The model separated from the next section');
    assert(handoff.released && Math.abs(handoff.positions.at(-1)-160) < 1, 'Handoff did not settle');
    assert.equal(handoff.y, sample.height+160, 'Native scroll position changed');
    await page.evaluate(y => scrollTo(0, y + innerHeight), sample.height);
    await page.waitForFunction(() => document.querySelector('#approach').getBoundingClientRect().top < innerHeight);
    await page.evaluate(y => scrollTo(0, y), sample.height);
    await page.locator('.kitchen').click();
    await page.locator('.expand-room').click();
    await page.locator('[data-zoom="1"]').click();
    assert.equal(await page.locator('[data-zoom="0"]').innerText(), '125%');
    await page.keyboard.press('Escape');
    await page.locator('.study canvas').waitFor();
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => document.querySelector('.kitchen').getAttribute('aria-pressed') === 'false');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForSelector('.sequence:not(.moving)');
    await page.locator('.model-link').click();
    await page.waitForFunction(() => Math.abs(document.querySelector('.study').getBoundingClientRect().top) < 1);
    await page.close();
  }

  for (const viewport of [{width:1440,height:900},{width:390,height:844}]) await checkCounterTours(viewport);
  for (const mode of ['local', 'still']) {
    const page = await open({width: 1280, height: 800}, mode);
    if (mode === 'local') {
      await page.locator('.study canvas').waitFor();
      assert.equal(page.workers().length, 0);
      await page.locator('.moving .entrance').waitFor();
      await page.locator('.model-link').click();
      await page.waitForFunction(() => scrollY > 16);
      await page.keyboard.press('Escape');
      const stoppedAt = await page.evaluate(() => scrollY);
      await page.evaluate(async () => {
        for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
      });
      assert.equal(await page.evaluate(() => scrollY), stoppedAt, 'Guided tour kept scrolling after Escape');
      await page.locator('.model-link').focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('.arrived');
      await page.locator('.expand-room').click();
      await page.locator('dialog canvas').evaluate(canvas => {
        canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
      });
      await page.locator('.model-view canvas').waitFor({state: 'detached'});
      assert(await page.locator('.study .model-still').isVisible());
      assert.equal(await page.locator('dialog[open]').count(), 0);
    } else {
      await page.getByRole('link', {name: 'View the Mr. Puffs counter detail'}).waitFor();
      assert(await page.locator('.model-still').isVisible());
      assert(await page.locator('.model-bar').isHidden());
      for (const project of projects) {
        await page.locator('[data-slide="1"]').click();
        await checkSlide(page,project,true);
      }
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS homepage scrolling, controls, reduced motion and graphics fallbacks.');
} finally {
  await browser.close();
}
