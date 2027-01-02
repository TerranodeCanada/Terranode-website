// Local browser checks. See docs/PRECISION-REVIEW.md for the optional axe pass.
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { routeLegacyFormTest } from './legacy-form-test-route.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.APPEARANCE_BASE_URL || process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4317/');
assert(['localhost','127.0.0.1'].includes(base.hostname));
const output=process.env.APPEARANCE_REVIEW_DIR || join(tmpdir(),'terranode-appearance-review');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined});
const key='terranode.appearance';
const errors=[],pages=[];
const useAxe=process.env.AXE_SCRIPT;
async function review(options, test) {
  const ctx=await browser.newContext({reducedMotion:'reduce',...options});
  await ctx.route('**/*',async route=>{
    if(await routeLegacyFormTest(route,base))return;
    const req=route.request();
    if(req.method()!=='GET' || new URL(req.url()).origin!==base.origin){
      errors.push('Unexpected external request or form submission');
      return route.abort();
    }
    return route.continue();
  });
  ctx.on('page',p=>p.on('pageerror',error=>errors.push(error.message)));
  try { await test(await ctx.newPage(),ctx); } finally { await ctx.close(); }
}
async function state(page,theme,choice=theme) {
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme,{timeout:3000});
  for(const selector of ['.node-switch','.wall-switch']) {
    assert.equal(await page.locator(selector).getAttribute('aria-checked'),String(theme==='dark'));
  }
  assert.equal(await page.locator('.system').getAttribute('aria-pressed'),String(choice==='system'));
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),theme);
}
const flip=p=>p.locator('.wall-switch').press('Enter');
const go=(p,path='')=>p.goto(new URL(path,base).href);
const capture=(p,name)=>p.screenshot({path:join(output,name+'.png')});

try {
  for(const width of [390,1440]) await review({colorScheme:'dark',viewport:{width,height:900}},async(page,ctx)=>{
    await go(page);
    await state(page,'dark','system');
    await page.emulateMedia({colorScheme:'light'});
    await state(page,'light','system');
    await flip(page);
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'dark');
    await page.reload();
    await state(page,'dark');
    await go(page,'start.html');
    await state(page,'dark');
    await page.emulateMedia({colorScheme:'dark'});
    await page.locator('.node-switch').click();
    await state(page,'light');
    assert.equal(new URL(page.url()).pathname,'/start.html');
    assert.equal(await page.locator('html').getAttribute('data-light-from'),null);
    await page.locator('.mast .home-link').click();
    await page.locator('body.home').waitFor();
    await state(page,'light');
    const other=await ctx.newPage();
    await go(other,'atithi');
    await state(other,'light');
    await flip(page);
    await state(other,'dark');
    await page.locator('.system').press('Enter');
    await state(page,'dark','system');
    await page.emulateMedia({colorScheme:'light'});
    await state(page,'light','system');
    console.log('PASS',width,'keyboard, device, reload, navigation and cross-tab appearance');
  });

  // Confirm that the head bootstrap sets the right scheme before rooms.js arrives.
  for(const path of ['','atithi','start.html']) for(const choice of ['light','dark']) {
    await review({colorScheme:choice==='light'?'dark':'light'},async(page,ctx)=>{
      await ctx.addInitScript(({key,choice})=>{
        localStorage.setItem(key,choice);
        window.paints=[];
        new PerformanceObserver(list=>{
          for(const event of list.getEntries()) window.paints.push([event.name,document.documentElement.dataset.theme]);
        }).observe({type:'paint',buffered:true});
      },{key,choice});
      await ctx.route('**/rooms.js*',async route=>{
        await new Promise(resolve=>setTimeout(resolve,650));
        return route.continue();
      });
      await go(page,path);
      await page.waitForFunction(()=>window.paints.length);
      for(const [name,mode] of await page.evaluate(()=>window.paints)) assert.equal(mode,choice,path+' '+name);
      await state(page,choice);
    });
  }
  console.log('PASS both first-paint themes with delayed shared script');

  for(const mode of ['blocked','invalid']) await review({colorScheme:'dark'},async(page,ctx)=>{
    await ctx.addInitScript(({key,mode})=>{
      if(mode==='invalid')localStorage.setItem(key,'unexpected');
      else for(const method of ['getItem','setItem','removeItem']){
        Storage.prototype[method]=()=>{throw new DOMException('Disabled','SecurityError');};
      }
    },{key,mode});
    await go(page);
    await state(page,'dark','system');
    await flip(page);
    await state(page,'light');
    await page.locator('.system').press('Enter');
    await state(page,'dark','system');
  });
  console.log('PASS invalid and unavailable preference storage');

  const root=new URL('../dist/',import.meta.url);
  for(const file of await readdir(root)) {
    if(file.endsWith('.html') && (await readFile(new URL(file,root),'utf8')).includes('<header class="mast">')) pages.push(file);
  }
  for(const theme of ['light','dark']) {
    await review({colorScheme:theme,javaScriptEnabled:false},async page=>{
      await go(page);
      assert.equal(await page.locator('.mast .tn-sign:visible').count(),1);
      assert.equal(await page.locator('.mast .tn-line:visible').textContent(),'Bespoke Construction');
      assert.equal(await page.locator('.node-switch:visible,.wall-switch:visible,.stamp:visible,.sound-key:visible').count(),0);
      assert.ok(await page.locator('#selected .house-after:visible').count());
      assert.equal(await page.locator('.counter-poster:visible').count(),1);
    });
    for(const width of [390,1440]) await review({colorScheme:theme,viewport:{width,height:900}},async page=>{
      for(const file of ['index.html','atithi.html','jay-bhavani-etobicoke.html','jay-bhavani-windsor.html',
        'jimmy-johns.html','start.html','change-request.html','trade-partner.html']) {
        await go(page,file);
        await state(page,theme,'system');
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.locator('.mast .tn-sign:visible').count(),1);
        assert.equal(await page.locator('.mast .tn-line:visible').textContent(),'Bespoke Construction');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' overflow');
        if(await page.locator('.footmain .logo img').count()){
          assert.equal(await page.locator('.footmain .logo img:visible').count(),1,file+' shows one footer mark');
        }
        if(file==='index.html'){
          // The full-screen hero defers its underlying stone until first scroll.
          await page.locator('#founders').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
          await page.waitForFunction(()=>document.documentElement.classList.contains('finish-ready'));
          const join=await page.locator('#founders').evaluate(el=>[
            getComputedStyle(el).borderTopWidth,
            getComputedStyle(document.querySelector('#residential')).backgroundImage,
            getComputedStyle(document.body).backgroundImage
          ]);
          assert.equal(join[0],'0px');
          assert.equal(join[1],'none','Residential shares the page surface');
          assert.ok(join[2].includes(theme==='dark'?'limestone-basalt':'limestone-sandstone'));
          await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
        }
        if(await page.locator('form.enquiry').count()){
          await page.locator('.enquiry [type=submit]').click();
          assert(await page.evaluate(()=>document.activeElement.getAttribute('aria-invalid')==='true'));
          assert(await page.locator('.enquiry .error').count());
        }
        if(file==='atithi.html'){
          await page.locator('#gallery a[data-large]:visible').first().click();
          await page.locator('dialog.viewer[open]').waitFor();
          await page.keyboard.press('Escape');
          assert(await page.evaluate(()=>document.activeElement.matches('#gallery a[data-large]')));
        }
        if(['start.html','atithi.html','index.html'].includes(file)) await capture(page,`${file}-${theme}-${width}`);
      }
      await go(page);
      await flip(page);
      assert(await page.locator('.wall-switch').evaluate(el=>el.matches(':focus-visible')));
      await capture(page,`focus-${theme}-${width}`);
      console.log('PASS',width,theme,'logo, forms, focus, gallery and layout');
    });
  }
  await review({viewport:{width:1440,height:900},reducedMotion:'no-preference'},async page=>{
    await go(page);
    const logo=page.locator('.mast .logo'), home=logo.locator('.home-link');
    const sign=await logo.locator('.tn-sign').boundingBox();
    const initial=logo.locator('.tn-initial'), inset=initial.locator('.tn-inset');
    const mark=await initial.boundingBox(), node=await inset.boundingBox();
    const target=await logo.locator('.node-switch').boundingBox();
    for(const [origin,extent] of [['x','width'],['y','height']]){
      const center=box=>box[origin]+box[extent]/2;
      assert(Math.abs(center(node)-center(target))<1,'the theme hit area must be centred on the inset');
      assert(node[origin]>mark[origin] && node[origin]+node[extent]<mark[origin]+mark[extent]);
    }
    const terracotta='rgb(182, 106, 78)';
    assert.equal(await inset.evaluate(el=>getComputedStyle(el).fill),terracotta);
    assert.equal(await page.locator('.opener h1').evaluate(el=>getComputedStyle(el,'::selection').backgroundColor),terracotta);
    const aim=fraction=>page.mouse.move(sign.x+sign.width*fraction,sign.y+sign.height*.5);
    const litAt=fraction=>page.waitForFunction(pos=>{
      const beam=document.querySelector('#tn-light');
      const x=beam.gradientTransform.baseVal.getItem(0)?.matrix.e;
      const width=document.querySelector('.tn-sign').viewBox.baseVal.width;
      return Math.abs(x/width-pos)<.02 && document.querySelector('.mast .logo.is-lit');
    },fraction,{timeout:3000});
    const letters=logo.locator('#tn-name');
    const outlines=await letters.innerHTML();
    await aim(.41);
    await litAt(.41);
    assert.equal(await letters.innerHTML(),outlines,'the letters stay on their baseline under the light');
    await aim(.82);
    await litAt(.82);
    assert.equal(await letters.innerHTML(),outlines,'the light preserves the letter spacing');
    assert.deepEqual(await logo.locator('.tn-sign').boundingBox(),sign,'the light never moves the link');
    assert.deepEqual(await initial.boundingBox(),mark,'the original T stays fixed');
    assert.deepEqual(await inset.boundingBox(),node,'the inset stays fixed inside the T');
    assert.equal(await inset.evaluate(el=>getComputedStyle(el).fill),terracotta);
    await page.mouse.move(1,200);
    await page.waitForSelector('.mast .logo:not(.is-lit)');
    await home.focus();
    await page.keyboard.press('Tab');
    assert(await logo.locator('.node-switch').evaluate(el=>el.matches(':focus-visible')));
    await page.waitForSelector('.mast .logo.is-lit');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForSelector('.mast .logo:not(.is-lit)');
    await aim(.5);
    assert.equal(await logo.evaluate(el=>el.classList.contains('is-lit')),false);
    assert.equal(await logo.locator('.tn-beam').evaluate(el=>getComputedStyle(el).opacity),'0');
    console.log('PASS wordmark pointer, fixed position, keyboard and reduced motion');
  });
  // A page-specific --top used to lift the Projects mast by eight pixels.
  // Compare the real text, including links inside the two disclosure wrappers.
  await review({viewport:{width:1440,height:900},reducedMotion:'no-preference'},async page=>{
    let reference;
    for(const path of ['','projects','about.html','services.html','mr-puffs','restaurant-construction.html']){
      await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('.mast .logo.is-lit',{timeout:3500});
      await page.evaluate(()=>document.fonts.ready);
      const frame=await page.evaluate(()=>{
        const rect=selector=>document.querySelector(selector).getBoundingClientRect();
        const links=document.querySelectorAll('#main-nav>a:not(.menu-ask),#main-nav>:is(.svc,.project-nav)>a');
        const tops=[...links].map(link=>{
          const range=document.createRange();
          range.selectNodeContents(link);
          return range.getBoundingClientRect().top;
        });
        return {height:rect('.mast').height,mark:rect('.mast .tn-sign').top,tops};
      });
      assert.equal(frame.tops.length,5);
      assert(Math.max(...frame.tops)-Math.min(...frame.tops)<.1,path+' navigation alignment');
      reference??=frame;
      assert.deepEqual(frame,reference,path+' masthead moved across pages');
    }
    console.log('PASS shared header geometry and logo entrance');
  });
  for(const width of [320,390,391,760,768,940,941,1024,1161,1200,1201,1280,1440]) await review({viewport:{width,height:820}},async page=>{
    await go(page);
    await page.evaluate(()=>document.fonts.ready);
    assert(await page.locator('.mast .logo').evaluate(logo=>{
      const box=logo.getBoundingClientRect();
      const bar=logo.closest('.bar').getBoundingClientRect();
      const next=document.querySelector(innerWidth>1200?'#main-nav':'.mast .utilities').getBoundingClientRect();
      const tile=logo.querySelector('.node-switch').getBoundingClientRect();
      const caps=logo.querySelector('.tn-sign').getBoundingClientRect();
      const square=document.elementFromPoint(tile.left+tile.width/2,tile.top+tile.height/2);
      const name=document.elementFromPoint(caps.left+caps.width*.16,caps.top+caps.height/2);
      return box.top>=bar.top && box.bottom<=bar.bottom && box.right<next.left &&
        tile.width>=24 && tile.height>=24 &&
        !!square?.closest('.node-switch') && !!name?.closest('.home-link');
    }),width+'px logo fits with independent theme and home targets');
    assert(await page.evaluate(()=>{
      const size=sel=>parseFloat(getComputedStyle(document.querySelector(sel)).fontSize);
      const label=size('.opener .label'),body=size('.opener .purpose'),title=size('.opener h1');
      const spaced=[...document.querySelectorAll('.home-shelf>div')].every(row=>{
        const range=document.createRange();
        let edge=0;
        return [...row.children].every(el=>{
          range.selectNodeContents(el);
          const {left,right}=range.getBoundingClientRect();
          const fits=left>=edge+5 && right<=innerWidth;
          edge=right;
          return fits;
        });
      });
      return label>=12 && label<body && title>body && title/body<7 && spaced;
    }),width+'px reading hierarchy and distinct project names');
    assert.equal(await page.locator('.menu').isVisible(),width<=1200);
    if(width<=1200)await page.locator('.menu').click();
    else {
      // The production portal may add a second link for a signed-in visitor.
      const gap=()=>page.evaluate(()=>document.querySelector('#main-nav').getBoundingClientRect().left -
        document.querySelector('.mast .logo').getBoundingClientRect().right);
      assert(await gap()>=39.9,width+'px logo clearance');
      await page.route('https://portal.terranode.ca/api/navigation',route=>route.fulfill({
        json:{workspace:'team'},headers:{'Access-Control-Allow-Origin':base.origin,'Access-Control-Allow-Credentials':'true'}
      }));
      await page.evaluate(()=>import('/node-navigation.js').then(()=>true));
      await page.waitForSelector('#main-nav .tn-enquiries');
      assert(await gap()>=39.9,width+'px signed-in logo clearance');
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px header');
    await capture(page,`header-${width}`);
  });

  if(useAxe) for(const [width,height,colorScheme] of [[1366,850,'light'],[390,844,'dark']]){
    await review({viewport:{width,height},colorScheme},async(page,ctx)=>{
      // Test initial DOM states with heavy media excluded. Screens above use the real assets.
      await ctx.route('**/*',r=>['image','media'].includes(r.request().resourceType)?r.abort():r.fallback());
      for(const file of pages) {
        await go(page,file);
        await page.addScriptTag({path:useAxe});
        const issues=await page.evaluate(async()=>{
          await document.fonts.ready;
          const results=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations']});
          return results.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
        });
        if(issues.length)errors.push({file,width,issues});
        if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))errors.push({file,width,overflow:true});
      }
      console.log('Scanned',pages.length,'pages at',width,colorScheme);
    });
  }
  assert.deepEqual(errors,[]);
  console.log('PASS appearance review',output);
} finally {
  await browser.close();
  await writeFile(join(output,'results.json'),JSON.stringify({errors,axe:Boolean(useAxe),pages:pages.length},null,2));
}
