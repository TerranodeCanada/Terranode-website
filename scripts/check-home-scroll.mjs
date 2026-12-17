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
    const sample = await page.evaluate(async () => {
      const hero = document.querySelector('.hero');
      const study = document.querySelector('.study');
      const height = hero.getBoundingClientRect().height;
      const frame = () => new Promise(requestAnimationFrame);
      const times = [];
      let misalignment = 0;
      // Cover both directions and a reversal while the model is clipped.
      for (const [from, to, count] of [[0, .95, 80], [.95, .22, 36], [.22, 1, 32]]) {
        for (let i = 1; i <= count; i++) {
          times.push(await frame());
          if (scrollY < height * .55) {
            misalignment = Math.max(misalignment, Math.abs(
              hero.getBoundingClientRect().top - study.getBoundingClientRect().top
            ));
          }
          scrollTo(0, height * (from + (to - from) * i / count));
        }
      }
      await frame();
      await frame();
      return {
        misalignment,
        finalTop: study.getBoundingClientRect().top,
        intervals: times.slice(1).map((time, i) => time - times[i]).sort((a,b) => a-b)
      };
    });
    assert(sample.misalignment < 1, 'The opening and counter moved apart');
    assert(Math.abs(sample.finalTop) < 1, 'The detail did not settle at the top');
    const p95 = sample.intervals[Math.floor(sample.intervals.length * .95)];
    console.log(viewport.width + 'px, p95 frame interval ' + p95.toFixed(1) + ' ms');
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
      await page.locator('.model-link').click();
      await page.waitForFunction(() => Math.abs(document.querySelector('.study').getBoundingClientRect().top) < 1);
      await page.locator('.expand-room').click();
      await page.locator('canvas').evaluate(canvas => {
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
