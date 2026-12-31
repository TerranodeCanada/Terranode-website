// Optional browser regression check. Start scripts/serve.mjs first, then run
// with Playwright and a WebGL2-capable Chromium. No production dependency.
import assert from 'node:assert/strict';
import { projectPath } from '../site/project-paths.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4317/';
const browser = await chromium.launch({
  headless: true, args: ['--enable-gpu','--enable-unsafe-swiftshader'],
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
});
const errors = [];
const projects = [
  ['jimmy-johns','Jimmy John’s','Windsor','counter-windsor'],
  ['pita-pit-uxbridge','Pita Pit','Uxbridge','uxbridge',true],
  ['royal-rouge','Royal Rouge','Scarborough','rouge',true],
  ['markham-home-renovation','Alai Circle','Markham','alai',true],
  ['residential-addition-and-basement','Bluegrass','Mississauga','bluegrass',true],
  ['mr-puffs-london','Mr. Puffs','London','counter']
];

async function checkSlide(page,[key,name,city,poster,scene],still=false) {
  assert.equal(await page.locator('.slide.active').getAttribute('data-counter'),key);
  const lower=await page.locator('[data-home-story]:not([hidden])').evaluateAll(nodes=>nodes.map(el=>el.dataset.homeStory));
  assert.deepEqual([key,...lower].sort(),projects.map(([slug])=>slug).sort(),'One spread per project, including the featured model');
  assert.equal(await page.locator('.location a:visible').getAttribute('href'),projectPath(key));
  assert.equal(await page.locator('.project-story').getAttribute('href'),projectPath(key));
  assert.equal(await page.locator('.study-copy .project-call').getAttribute('href'),'https://portal.terranode.ca/connect?call=1&project='+encodeURIComponent(projectPath(key)));
  assert.ok((await page.locator('.study-copy .label').innerText()).toLowerCase().includes(city.toLowerCase()));
  assert.equal(await page.locator('.model-still').getAttribute('src'),'assets/atelier/'+poster+'.webp');
  await page.locator('.model-still').evaluate(image=>image.decode());
  if (still) {
    await page.getByRole('link',{name:'View the '+name+(scene?' model':' counter detail')}).waitFor();
    assert.equal(await page.locator('.model-view canvas').count(),0);
    assert.ok(await page.locator('.model-still').isVisible());
    assert.ok(await page.locator('.model-bar').isHidden());
    return;
  }
  await page.locator('.study canvas').waitFor();
  assert.ok((await page.locator('.study canvas').getAttribute('aria-label')).startsWith(name+' '+city));
  assert.equal(await page.locator('.model-link').getAttribute('aria-label'),scene?'Explore '+name+' in 3D':'Explore the '+name+' counter and kitchen in 3D');
  assert.equal(await page.locator('.expand-room').count(),1);
  assert.equal(await page.locator('.room-inspector').count(),1);
  assert.equal(await page.locator('.unpack').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('.kitchen').getAttribute('aria-pressed'),'false');
}

// The photo must enter on site, change while fully visible, then leave
// finished. Reversing at the same scroll position must reproduce the view.
async function checkComparisons(page){
  for(const story of await page.locator('[data-home-story]:not([hidden])').all()){
    const {start,travel}=await story.evaluate(el=>{
      const frame=el.querySelector('.house-frame'),rect=el.getBoundingClientRect();
      return {start:scrollY+rect.top-parseFloat(getComputedStyle(frame).top),
        travel:rect.height-frame.getBoundingClientRect().height};
    });
    assert.ok(travel>0);
    const range=story.getByRole('slider');
    const samples=[];
    for(const point of [-.52,0,.5,1,1.22,.5,0]){
      await page.evaluate(y=>new Promise(resolve=>{
        scrollTo({top:y,behavior:'instant'});
        requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));
      }),start+point*travel);
      await range.waitFor();
      const value=Number(await range.inputValue());
      if(point<=0)assert.equal(value,0);
      else if(point>=1)assert.equal(value,100);
      else assert.ok(value>40&&value<60);
      if(point>=0&&point<=1){
        const box=await story.locator('.house-pair').boundingBox();
        const mast=await page.locator('.mast').boundingBox();
        assert.ok(box.y>=mast.height-1&&box.y+box.height<=page.viewportSize().height+1);
      }
      samples.push(value);
    }
    assert.equal(samples[2],samples[5]);
  }
}

async function checkCounterTours(viewport) {
  const page=await open(viewport);
  await page.locator('.study canvas').waitFor();
  const next=async project=>{
    const arrow=page.locator('[data-slide="1"]');
    if(await arrow.isVisible())await arrow.click();
    else await page.getByRole('button',{name:'Show '+project[1],exact:true}).click();
  };
  const tours={
    'jimmy-johns':['windsor',12000],
    'pita-pit-uxbridge':['uxbridge',14500,['Menu rail','Maple ledge','Drain run'],'Lift the floor','Floor plan'],
    'royal-rouge':['royal',15800,['Range wall','Stone slab','Light layer'],'Lift the stone','Island view'],
    'markham-home-renovation':['alai',18200,['Roof ridge','Timber frame','Porch posts'],'Lift the gable','See rafters'],
    'residential-addition-and-basement':['bluegrass',17400,['Concrete steps','Side window','Glazed door'],'Open the roof','Walkout']
  };
  for(const project of projects.slice(0,-1)){
    const [film,duration,captions,layers,view]=tours[project[0]];
    await next(project);
    await checkSlide(page,project);
    await page.waitForSelector('.moving .'+film+'-film');
    assert.equal(page.workers().length,1);
    await page.evaluate(()=>{
      document.querySelector('.model-link').addEventListener('click',()=>performance.mark('enter'),{once:true});
      document.querySelector('.study').addEventListener('focus',()=>performance.mark('land'),{once:true});
    });
    await page.locator('.model-link').click();
    if(film==='alai'){
      await page.waitForFunction(()=>document.querySelector('.home-crane video')?.readyState>=2);
      const crane=await page.evaluate(()=>{
        const hd=document.querySelector('.home-crane video');
        return {video:[hd.videoWidth,hd.videoHeight],duration:hd.duration,
          slow:/^(slow-2g|2g|3g)$/.test(navigator.connection?.effectiveType),
          photo:document.querySelector('.slide.active').currentSrc,
          opening:document.querySelector('.crane-opening img').currentSrc};
      });
      assert.deepEqual(crane.video,crane.slow?[864,1536]:[1080,1920]);
      assert.ok(Math.abs(crane.duration-6.5)<.05);
      assert.equal(crane.opening,crane.photo);
      if(viewport.width>=1060)assert.ok(crane.photo.endsWith('alai-boom-2016.avif'));
    }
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
    const slider=page.locator('.film-track input');
    await slider.evaluate(el=>{el.value=643;el.dispatchEvent(new Event('input'));});
    await page.waitForSelector('.film-pins:not([inert])');
    const pins=await page.locator('.film-pins button').all();
    assert.equal(pins.length,3);
    if(captions){
      assert.deepEqual(await page.locator('.film-pins button').evaluateAll(buttons=>buttons.map(b=>b.dataset.caption)),
        captions);
      assert.equal(await page.locator('.study .unpack').innerText(),layers);
      assert.equal(await page.locator('.study .kitchen').innerText(),view);
    }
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
  await checkComparisons(page);
  // The second entry point must keep both the active cover and the reader's
  // position. Its timeline scrolls inside the dialog.
  const story=page.locator('[data-home-story="pita-pit-uxbridge"]');
  await story.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const compare=story.locator('.house-compare'),range=compare.getByRole('slider');
  await compare.getByRole('button',{name:'On site'}).click();
  await story.locator('.house-before').evaluate(img=>img.decode());
  assert.equal(await range.inputValue(),'0');
  await range.press('ArrowRight');
  assert.equal(await range.inputValue(),'1');
  assert.equal(await story.getAttribute('data-phase'),'manual');
  await compare.getByRole('button',{name:'Finished'}).click();
  assert.equal(await range.inputValue(),'100');
  await story.locator('.house-model span').click();
  const dialog=page.locator('.home-inspection[open]');
  const origin=await page.evaluate(()=>scrollY);
  const replay=dialog.locator('.film-replay');
  await replay.click();
  await dialog.locator('.film-play.playing').waitFor();
  await dialog.locator('.film-track input').evaluate(input=>{
    input.value=643;
    input.dispatchEvent(new Event('input'));
  });
  await dialog.locator('.film-pins:not([inert])').waitFor();
  assert.ok(await dialog.locator('.ux-screen').evaluate(screen=>screen.scrollTop>0));
  await dialog.locator('.film-skip').click();
  await replay.waitFor();
  await dialog.locator('.exit-room').click();
  await dialog.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>scrollY),origin);
  assert.equal(await page.locator('.slide.active').getAttribute('data-counter'),projects.at(-2)[0]);
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelector('.hero').style.getPropertyValue('--hero-copy')==='1');
  // Start another selection before the image, worker or shader can be ready.
  await page.evaluate(()=>{
    for (let n=0;n<13;n++) document.querySelector('[data-slide="1"]').click();
  });
  await checkSlide(page,projects.at(-1));
  assert.equal(await page.locator('.project-film').count(),0);
  assert.equal(page.workers().length,1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForSelector('.sequence:not(.moving)');
  assert.equal(await page.locator('.house-story.tracked').count(),0);
  await page.locator('[data-home-step][aria-pressed=true]').press('ArrowLeft');
  await checkSlide(page,projects.at(-2));
  await page.locator('.model-link').click();
  await page.waitForFunction(()=>document.activeElement.id==='detail');
  const href=await page.locator('.model-link').getAttribute('href');
  await page.goto(href);
  await checkSlide(page,projects.at(-2));
  await page.close();
}

async function open(viewport, mode = 'worker') {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, reducedMotion: 'no-preference' });
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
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
      const next = document.querySelector('#selected');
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
    await page.waitForFunction(() => document.querySelector('#selected').getBoundingClientRect().top < innerHeight);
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
