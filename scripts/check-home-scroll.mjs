// Optional browser regression check. Start scripts/serve.mjs first, then run
// with Playwright and a WebGL2-capable Chromium. No production dependency.
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4317/';
const browser = await chromium.launch({
  headless: true, args: ['--enable-gpu'],
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
});
const errors = [];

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
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS homepage scrolling, controls, reduced motion and graphics fallbacks.');
} finally {
  await browser.close();
}
