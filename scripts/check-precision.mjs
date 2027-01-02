// Optional local browser matrix. Never send synthetic enquiries to the real forms.
// Example usage and executable paths are documented in docs/PRECISION-REVIEW.md.
import assert from 'node:assert/strict';
import { publicEdition } from '../site/render.mjs';
import { routeLegacyFormTest } from './legacy-form-test-route.mjs';

const base = process.env.SCROLL_BASE_URL || 'http://127.0.0.1:4668/';
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const {chromium,firefox,webkit} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engines = {
  chrome:[chromium,process.env.CHROME_PATH], edge:[chromium,process.env.EDGE_PATH],
  firefox:[firefox], webkit:[webkit]
};
const names = process.argv.slice(2);
for (const name of names.length ? names : ['chrome']) {
  const [engine, executablePath] = engines[name];
  const browser = await engine.launch({
    ...(executablePath ? {executablePath} : {channel:{chrome:'chrome',edge:'msedge'}[name]})
  });
  console.log(name,browser.version());
  try {
    for (const width of [1440,820,390]) {
      const ctx=await browser.newContext({
        viewport:{width,height:width===820 ? 1060 : 880},
        hasTouch:width<900, reducedMotion:'reduce'
      });
      const posts=[], errors=[];
      await ctx.route('**/*', async route=>{
        if(await routeLegacyFormTest(route,base))return;
        const request=route.request();
        if (request.url().startsWith(base)) return route.continue();
        if (request.method()==='POST') posts.push({url:request.url(),data:new URLSearchParams(request.postData())});
        await route.abort();
      });
      const page=await ctx.newPage();
      page.setDefaultTimeout(7200);
      page.on('pageerror', e=>errors.push(e.message));
      await page.addInitScript(()=>{
        // Observe the real synthesis without forwarding any form data.
        window.noteCount=0;
        window.peaks=[];
        if(!window.AudioBufferSourceNode) return;
        const source=AudioBufferSourceNode.prototype, start=source.start;
        source.start=function(...args){
          const result=start.apply(this,args);
          window.noteCount++;
          if (this.buffer) {
            const pcm=this.buffer.getChannelData(0);
            let peak=0, position=0;
            for(let i=0;i<pcm.length;i++) {
              if (Math.abs(pcm[i])>peak) { peak=Math.abs(pcm[i]); position=i; }
            }
            const rate=this.buffer.sampleRate;
            const onset=pcm.findIndex(sample=>Math.abs(sample)>=peak*.1)/rate;
            window.peaks.push(peak);
            window.firstStrike??={peak, onset, peakTime:position/rate, duration:this.buffer.duration};
          }
          return result;
        };
      });
      const get=s=>page.locator(s).first();
      const go=async path=>{
        await page.goto(base+path);
        await page.evaluate(()=>document.fonts.ready);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' overflow');
      };
      const click=s=>get(s).click();
      const fill=(s,text)=>get(s).fill(text);
      const press=(s,k)=>get(s).press(k);
      try {
        await go('');
        assert.equal(await get('.sound-key').getAttribute('aria-pressed'),'false');
        assert.equal(await get('.rail-switch').getAttribute('aria-pressed'),'false');
        if(await get('.menu').isVisible()) {
          await click('.menu');
          assert.equal(await get('.menu').getAttribute('aria-expanded'),'true');
          await page.keyboard.press('Escape');
          assert(await get('.menu').evaluate(n=>document.activeElement===n));
        }
        await click('.wall-switch');
        assert.equal(await page.evaluate(()=>window.noteCount),0);
        await press('.sound-key','Space');
        assert.equal(await get('.sound-key').getAttribute('aria-pressed'),'true');
        assert.equal(await get('.rail-switch').getAttribute('aria-pressed'),'true');
        await page.waitForFunction(()=>window.noteCount===1);
        const stroke=await page.evaluate(()=>firstStrike);
        assert(Math.abs(stroke.peak-.047123)<.0001 && stroke.onset>=0 && stroke.onset<.001);
        assert(stroke.peakTime>.005 && stroke.peakTime<.007 && Math.abs(stroke.duration-.064)<.0001);
        await page.waitForTimeout(180);
        await press('.node-switch','Enter');
        await page.waitForFunction(()=>window.noteCount===2);
        await page.reload();
        assert.equal(await get('html').getAttribute('data-theme'),'light');
        assert.equal(await get('.sound-key').getAttribute('aria-pressed'),'true');
        assert.equal(await page.evaluate(()=>window.noteCount),0);
        assert.equal(await get('.rail-switch').getAttribute('aria-pressed'),'true');
        await click('.rail-switch');
        assert.equal(await get('.sound-key').getAttribute('aria-pressed'),'false');
        await page.waitForFunction(()=>!document.querySelector('.rail-switch').classList.contains('pressed'));
        // The mark, the lakeshore and the enamel keys load near the invitation.
        await page.waitForFunction(()=>document.querySelector('.mast.scrolled .tn-sign')?.getBoundingClientRect().width>0 &&
          document.querySelector('.mast.scrolled .tn-line')?.getBoundingClientRect().height>0 &&
          [...document.querySelectorAll('#begin img')].every(img=>img.naturalWidth>0));
        assert.equal(await page.locator('#begin .impression').count(),3);
        assert.equal(await get('.maker .wordmark').textContent(),'TERRANODE');
        assert.equal(await page.locator('.maker .wordmark span').count(),9);
        // Firefox can report 43.999996 for a translated 44px box.
        assert(await get('.stamp').evaluate(node=>{
          const {width,height}=getComputedStyle(node);
          return parseFloat(width)>=44 && parseFloat(height)>=44;
        }),'allow touch around the inset square');
        const isInk=async colour=>page.locator('.maker .wordmark span').evaluateAll(
          (letters,ink)=>letters.every(letter=>getComputedStyle(letter).color===ink),colour);
        const checkLight=async theme=>{
          assert.equal(await get('html').getAttribute('data-theme'),theme);
          for(const target of ['.stamp','.wall-switch','.node-switch'])
            assert.equal(await get(target).getAttribute('aria-checked'),String(theme==='dark'));
        };
        await press('.stamp','Space');
        await checkLight('dark');
        assert(await isInk('rgb(245, 242, 233)'));
        await press('.stamp','Enter');
        await checkLight('light');
        assert(await isInk('rgb(38, 53, 47)'));
        if(width===1440){
          await page.locator('.maker .wordmark span').nth(4).hover();
          assert.deepEqual(await page.locator('.maker .wordmark span').evaluateAll(letters=>
            letters.filter(letter=>getComputedStyle(letter).color==='rgb(182, 106, 78)').map(letter=>letter.textContent)),['A']);
          await page.mouse.move(0,0);
          assert(await isInk('rgb(38, 53, 47)'));
        }
        assert(await get('.shore-switch').isHidden());
        assert.equal(await page.locator('.shoreline canvas').count(),0);
        assert(await page.locator('#begin .key-label').evaluateAll(labels=>labels.every(label=>
          label.innerText.trim() && label.scrollWidth<=label.clientWidth+1 && label.getBoundingClientRect().right<=innerWidth+1)));
        await click('.wall-switch');
        assert.equal(await page.evaluate(()=>window.noteCount),0);
        assert.equal(await page.locator('.contact-key').count(),3);
        assert(await isInk('rgb(245, 242, 233)'));
        const face=get('.contact-key .key-face');
        const clayFace=()=>face.evaluate(node=>{
          const style=getComputedStyle(node);
          return style.width===style.height && style.borderTopLeftRadius==='6%' &&
            style.backgroundColor==='rgb(182, 106, 78)' && !node.querySelector('.bezel');
        });
        assert(await clayFace(),'square terracotta key at rest');
        if (width===1440) {
          const key=get('.contact-key');
          await key.hover();
          assert(await clayFace(),'hover keeps the square key face');
          await page.mouse.move(0,0);
          assert(await clayFace(),'square face remains after hover');
        }
        await get('.contact-key').focus();
        // The macOS WebKit test default uses Option+Tab to include links.
        const modifier=name==='webkit' && process.platform==='darwin'?'Alt+':'';
        await page.keyboard.press(modifier+'Tab');
        assert(await page.locator('.contact-key').nth(1).evaluate(n=>n===document.activeElement));
        await page.keyboard.press(modifier+'Shift+Tab');
        assert(await clayFace(),'keyboard focus has the same square key face');
        assert.equal(await get('.contact-console').evaluate(n=>getComputedStyle(n).transform),'none');
        assert.equal(await get('.slide.active').getAttribute('data-counter'),'mr-puffs-london');
        await click('[data-home-step="1"]');
        assert.equal(await get('.slide.active').getAttribute('data-counter'),'jimmy-johns');
        await press('[data-home-step="1"]','ArrowRight');
        assert.equal(await get('.slide.active').getAttribute('data-counter'),'pita-pit-uxbridge');
        await go('#approach');
        await click('[data-pair="1"]');
        await page.waitForFunction(()=>document.querySelector('#room-detail img').naturalWidth>100);
        await press('.light-scrub input','Home');
        assert.equal(await get('[data-pair="0"]').getAttribute('aria-pressed'),'true');
        await click('[data-pair="0.5"]');
        await page.waitForFunction(()=>document.querySelector('.light-print img').naturalWidth>100);
        await click('.contact-explore[href="projects"]');
        await get('[data-refine]').waitFor();
        if(!await get('[data-filter=residential]').isVisible())await click('[data-refine]');
        await click('[data-filter=residential]');
        assert.equal(await page.locator('.work-grid .card:visible').count(),
          publicEdition.filter(project=>project.category==='residential').length);
        await press('[data-view=gallery]','ArrowRight');
        assert(await get('.work-grid').evaluate(n=>n.classList.contains('list')));
        await go('atithi');
        const opener=get('a[data-large]:visible');
        const nextPhoto=await opener.evaluate(a=>{
          const links=[...document.querySelectorAll('a[data-large]')];
          return (links.indexOf(a)+1)%links.length+1;
        });
        await opener.click();
        await get('dialog.viewer[open]').waitFor();
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(i=>document.querySelector('.viewer-base p').textContent.startsWith(i+' /'),nextPhoto);
        await page.keyboard.press('Escape');
        await get('dialog.viewer').waitFor({state:'hidden'});
        assert(await opener.evaluate(el=>document.activeElement===el));
        await click('.contact-key[href*="call=1"]');
        await get('body.callback').waitFor();
        assert.match(await get('#reference').inputValue(),/Atithi/);
        await click('.enquiry .action');
        assert.equal(await page.evaluate(()=>document.activeElement.id),'name');
        assert.equal(posts.length,0);
        await fill('#name','Local QA');
        await fill('#reply','test@example.invalid');
        await fill('#idea','Example only');
        await fill('#contact-phone','123');
        await click('#consent');
        await click('.enquiry .action');
        assert.equal(await get('#contact-phone').getAttribute('aria-invalid'),'true');
        await fill('#contact-phone','416-555-0100');
        await fill('#call-time','Tuesday');
        assert.equal(posts.length,0);
        async function capture() {
          const expected=await get('.enquiry').evaluate(f=>f.action);
          const count=posts.length;
          await click('.enquiry .action');
          for(let i=0;i<40 && posts.length===count;i++)await page.waitForTimeout(50);
          assert.equal(posts.length,count+1);
          assert.equal(posts.at(-1).url,expected);
          assert.match(await get('#form-status').textContent(),/confirmation/);
          for(const popup of ctx.pages())if(popup!==page)await popup.close();
          return posts.at(-1).data;
        }
        const callback=await capture();
        assert.match(callback.get('entry.442279960'),/Example only[\s\S]+Atithi[\s\S]+Tuesday/);
        assert.equal(callback.get('entry.409306845'),'416-555-0100');
        if(width===1440) {
          await go('start.html?service=preconstruction');
          await fill('#name','Local QA'); await fill('#reply','test@example.invalid');
          await fill('#idea','Example'); await click('#consent');
          const enquiry=await capture();
          assert.match(enquiry.get('entry.442279960'),/Design & preconstruction/);
          assert.equal(enquiry.get('entry.677959212'),'Other / not sure');
          await go('trade-partner.html');
          await fill('#trade-business','Demo'); await fill('#trade-service','Lighting');
          await fill('#trade-name','Local QA'); await fill('#trade-email','test@example.invalid');
          await click('#trade-consent');
          assert.equal((await capture()).get('entry.1179619659'),'Demo');
          await go('change-request.html');
          await fill('#change-project','QA'); await fill('#change-description','Example');
          await fill('#change-name','Local QA'); await fill('#change-company','Demo');
          await click('.enquiry .action');
          assert.equal(await get('#change-contact').getAttribute('aria-invalid'),'true');
          await fill('#change-phone','416-555-0100');
          const change=await capture();
          assert.equal(change.get('entry.298979714'),'Local QA / Demo');
          assert.equal(change.get('entry.439245511'),'416-555-0100');
          await go('team.html');
          assert.equal(await page.locator('main form').count(),0);
          assert.equal(await page.locator('main a[href^="https://script.google.com/"]').count(),1);
        }
        // Start in reduced motion. Turning it off in place must enhance the
        // original plate. The lake and the sound preference are independent.
        await go('atithi#begin');
        await page.emulateMedia({reducedMotion:'no-preference'});
        // Atithi's film expands when motion is enabled, moving the invitation.
        await get('.console-rail').scrollIntoViewIfNeeded();
        await get('.shore-switch').waitFor({state:'visible'});
        await page.waitForFunction(()=>document.querySelectorAll('.shoreline canvas').length===4);
        const snapshots=()=>page.locator('.shoreline canvas').evaluateAll(nodes=>nodes.map(n=>n.toDataURL()));
        const initial=await snapshots();
        await page.waitForTimeout(420);
        const next=await snapshots();
        assert(next.every((frame,i)=>frame!==initial[i]),'branches, heron, lake and eagle move independently');
        await press('.shore-switch','Space');
        assert.equal(await get('.shore-switch').getAttribute('aria-pressed'),'false');
        const frozen=await snapshots();
        const sky=()=>get('.sky img').evaluate(node=>getComputedStyle(node).transform);
        const night=await sky();
        await checkLight('dark');
        const stamp=get('.stamp');
        if(width===1440)await stamp.click();
        else await stamp.tap();
        await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
        await checkLight('light');
        assert.notEqual(await sky(),night);
        assert.deepEqual(await snapshots(),frozen,'changing the sky preserves the paused pose');
        assert.equal(await get('.sound-key').getAttribute('aria-pressed'),'false');
        await page.reload();
        await get('.shore-switch').scrollIntoViewIfNeeded();
        assert.equal(await get('.shore-switch').getAttribute('aria-pressed'),'false');
        await click('.shore-switch');
        await page.waitForFunction(()=>document.querySelectorAll('.shoreline canvas').length===4);
        await page.emulateMedia({reducedMotion:'reduce'});
        await get('.shore-switch').waitFor({state:'hidden'});
        const reduced=await snapshots();
        await page.waitForTimeout(300);
        assert.deepEqual(await snapshots(),reduced,'new system preference halts motion');
        // A deliberate press should sound immediately, never again on
        // release. Touch input gets one sound on a completed tap.
        await click('.sound-key');
        await page.waitForFunction(()=>window.noteCount===1);
        await page.waitForTimeout(135);
        const button=get('.wall-switch');
        if(width===1440) {
          await button.hover();
          await page.mouse.down();
          assert.equal(await page.evaluate(()=>window.noteCount),2,'mouse down');
          await page.waitForTimeout(150);
          await page.mouse.up();
        } else {
          await button.tap();
        }
        assert.equal(await page.evaluate(()=>window.noteCount),2,'one press, one sound');
        await page.waitForTimeout(120);
        await button.focus();
        await page.keyboard.down('Space');
        assert.equal(await page.evaluate(()=>window.noteCount),3,'key down');
        await page.waitForTimeout(155);
        await page.keyboard.up('Space');
        assert.equal(await page.evaluate(()=>window.noteCount),3,'silent release');
        await click('.sound-key');
        assert.equal(await page.evaluate(()=>window.noteCount),3,'mute is silent');
        if(width===1440) {
          await page.emulateMedia({reducedMotion:'no-preference'});
          const key=get('.contact-key');
          await key.hover();
          await page.waitForTimeout(180);
          assert.equal(await page.evaluate(()=>window.noteCount),3,'muted hover');
          await click('.sound-key.rail-switch');
          await page.waitForTimeout(240);
          await key.hover();
          await page.waitForFunction(()=>window.noteCount===5);
          const hover=await page.evaluate(()=>window.peaks.at(-1));
          assert(hover>.005 && hover<.01,'quiet hover on brass keys only');
          await page.mouse.down();
          assert.equal(await page.evaluate(()=>window.noteCount),6,'hover never suppresses the press');
          const pressPeak=await page.evaluate(()=>window.peaks.at(-1));
          assert(pressPeak>.032 && pressPeak<.044 && hover<pressPeak*.25,'soft press stays distinct from hover');
          await page.mouse.move(2,2);
          await page.mouse.up();
          await click('.sound-key.rail-switch');
          assert.equal(await page.evaluate(()=>window.noteCount),6,'silent drag away and mute');
        }
        assert.deepEqual(errors,[]);
        console.log('PASS',width,'themes, sound, keyboard, navigation, layers, gallery, filters, console, shoreline, intercepted POSTs',posts.length);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
