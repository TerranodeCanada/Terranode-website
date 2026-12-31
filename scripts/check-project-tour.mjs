// Run against a local preview server. No public analytics or form requests.
import assert from 'node:assert/strict';
import { publicEdition } from '../site/render.mjs';
import {collectionOrder,storyPairs} from '../site/collection.mjs';
import {projectPath} from '../site/project-paths.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SCROLL_BASE_URL||'http://127.0.0.1:4317/');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const chapters=storyPairs(collectionOrder(publicEdition));
const order=chapters.map(p=>p.slug);
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--enable-unsafe-swiftshader'],
 ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const errors=[];
try{
 for(const [width,height] of [[1440,900],[390,844]]){
  const mobile=width<500;
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
  p.setDefaultTimeout(10000);
  await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin&&r.request().method()==='GET'?r.continue():r.abort());
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base.origin))errors.push([r.status(),r.url()])});
  await p.goto(new URL('projects',base).href);
  const $=s=>p.locator(s);
  await $('.nd-ready').waitFor();
  assert.deepEqual(await $('.pf-story').evaluateAll(nodes=>nodes.map(n=>n.dataset.cover)),order);
  assert.deepEqual(await $('.work-grid .card').evaluateAll(nodes=>nodes.map(n=>n.dataset.key)),order);
  const track=await p.evaluate(()=>JSON.parse(document.querySelector('#nodes').dataset.track));
  const H=await $('.pf-feature').evaluate(el=>el.offsetHeight);
  const go=async (i,t)=>p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),Math.round(H*(track[i]+(track[i+1]-track[i])*t)));
  const active=async(i,face)=>{
    await p.waitForFunction(([key,face])=>{
      const list=document.querySelectorAll('.pf-story.is-current');
      return list.length===1&&list[0].dataset.cover===key&&
        document.querySelector('.pf-feature').dataset.face===face&&
        list[0].querySelector('.nd-show img[data-feature-image]').naturalWidth>0;
    },[order[i],face]);
    assert.equal(await $('.nd-open').getAttribute('href'),projectPath(order[i]));
  };
  for(const [i,chapter] of chapters.entries()){
    await go(i,0);await active(i,'front');
    await go(i,.374);await active(i,'site');
    await $('.nd-sketch:not([inert])').waitFor();
    assert.equal(await $('.nd-sketch').getAttribute('data-model'),chapter.model);
    assert.equal(await $('.pf-story.is-current .nd-show img[data-feature-image]').getAttribute('data-feature-image'),chapter.site.id);
    if(chapter.model==='hex')await $('.nd-lit .nd-lamp').waitFor();
    if(chapter.model==='gable')await p.waitForFunction(()=>document.querySelector('.nd-lift video')?.readyState>=2);
    await go(i,.705);await active(i,'detail');
    if(i+1<order.length){
      await go(i,.874);
      await p.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('.nd-bridge')).opacity)>.94);
      assert.ok((await $('.nd-bridge p').textContent()).trim().length);
      assert.equal(await $('.nd-mix').count(),1);
      // During the intertitle there must be no competing project images,
      // captions or invisible links catching a tap.
      assert.ok(await $('.pf-feature').evaluate(stage=>{
        const hidden=el=>Number(getComputedStyle(el).opacity)===0;
        return [...stage.querySelectorAll('.pf-story:is(.nd-mix,.is-current) :is(.nd-pictures,.nd-copy)')].every(hidden)
          &&getComputedStyle(stage.querySelector('.nd-open')).pointerEvents==='none';
      }));
    }
  }
  console.log('PASS',width,order.length,'projects, all scenes, story links and transitions');
  await go(23,.801);await active(23,'detail');
  await $('[data-turn="1"]').click();
  await p.waitForFunction(()=>document.querySelector('#work').getBoundingClientRect().top<150);
  // A reversal through the same scroll positions must show the same prints.
  // Measure the visible area, so a hidden, clipped or stalled image fails too.
  const pairs=$('#work .card[data-feature]');
  assert.equal(await pairs.count(),6);
  for(const pair of await pairs.all()){
    const el=await pair.elementHandle();
    const key=await pair.getAttribute('data-key');
    for(const t of [0,.5,1,.5,0]){
      await pair.evaluate((card,t)=>{
        const a=card.querySelector('a'), top=parseFloat(getComputedStyle(a).top);
        const start=scrollY+card.getBoundingClientRect().top-top;
        scrollTo({top:start+t*(card.offsetHeight-a.offsetHeight),behavior:'instant'});
      },t);
      await p.waitForFunction(card=>card.classList.contains('pf-pair')&&
        [...card.querySelectorAll('.pf-build,img.photo:not(.pf-album)')].every(img=>img.naturalWidth>0),el);
      const result=await pair.evaluate(async(card,mobile)=>{
        for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
        const rect=s=>card.querySelector(s).getBoundingClientRect();
        const f=rect('.frame'), start=mobile?'top':'left', end=mobile?'bottom':'right';
        const portion=s=>Math.max(0,Math.min(rect(s)[end],f[end])-Math.max(rect(s)[start],f[start]))/(f[end]-f[start]);
        const labels=[...card.querySelectorAll('.pf-legend')].filter(l=>Number(getComputedStyle(l).opacity)>.95);
        return {early:portion('.pf-sitework'),late:portion('.pf-final'),meter:rect('.pf-meter').width/f.width,
          labels:labels.map(l=>l.textContent),top:f.top,bar:document.querySelector('#work .archive-controls').getBoundingClientRect().bottom,
          bottom:rect('.card-line').bottom,caption:rect('.pf-thread').bottom};
      },mobile);
      const debug=JSON.stringify({width,key,t,...result});
      assert.ok(Math.abs(result.early-(1-t))<.03&&Math.abs(result.late-t)<.03,debug);
      assert.ok(Math.abs(result.meter-t)<.01,debug);
      assert.deepEqual(result.labels,t===0?['On site']:t===1?['Finished']:['On site','Finished'],debug);
      assert.ok(result.top>=result.bar-1&&Math.max(result.bottom,result.caption)<=height+1,debug);
    }
    assert.ok(await $('#work .pf-pair').count()<4);
  }
  console.log('PASS',width,'gallery, all six comparisons, caption clearance and reverse scrolling');
  await $('.card[data-key=mr-puffs-london] .study-link').click();
  await active(0,'site');
  await $('.nd-sketch.nd-lit').waitFor();
  await $('.nd-sketch').click();
  await p.waitForTimeout(1060);
  assert.match(await $('.nd-sketch').innerText(),/Assemble/);
  await go(0,.73);await active(0,'detail');
  await go(1,.14);await active(1,'front');
  await go(0,.715);await active(0,'detail');
  await go(0,0);await active(0,'front');
  await $('.nd-play').click();await p.waitForFunction(()=>scrollY>innerHeight*.06);
  await $('.nd-play').click();
  const hold=await p.evaluate(()=>scrollY);
  await p.waitForTimeout(170);
  assert.equal(await p.evaluate(()=>scrollY),hold);
  await $('.nd-open').click();
  await p.waitForURL('**/mr-puffs');
  await p.waitForSelector('#jv.is-live');
  await p.evaluate(()=>{
    const f=document.querySelector('.jv-film');
    scrollTo({top:scrollY+f.getBoundingClientRect().top-document.querySelector('.mast').offsetHeight+.755*(f.offsetHeight-f.firstElementChild.offsetHeight),behavior:'instant'});
  });
  await $('.mp-inside .nd-lamp').waitFor();
  await $('.case-handoff').scrollIntoViewIfNeeded();
  assert.ok(await $('.case-handoff img').isVisible());
  await $('.case-handoff img').evaluate(pic=>pic.decode());
  assert.equal(await $('[data-project-direction=next]').getAttribute('href'),'jimmy-johns');
  await $('.case-tour').click();await active(1,'front');
  await $('.nd-map').click();await $('.nd-tiles .nd-item').last().click();await active(23,'front');
  await go(0,.912);
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.nd-bridge')).opacity)>.94);
  assert.equal(await $('.pf-story.is-current').getAttribute('data-cover'),order[0]);
  await $('[data-turn="1"]').click();
  await active(1,'front');
  await p.waitForFunction(y=>scrollY===y,Math.round(H*track[1]));
  console.log('PASS',width,'reverse scrolling, play/pause, London pendants, map, return and handoff');
  // A return from the end of a long gallery should restore the actual
  // comparison position even beyond the previous 99,999px scroll limit.
  if(!mobile)await p.setViewportSize({width:1920,height:1080});
  await p.goto(new URL('projects#work',base).href);
  await $('#work .pf-scenes').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  const last=$('#work .card[data-key=turnstone-node] > a:first-child');
  const y=await last.evaluate(a=>{
    const card=a.closest('.card'),top=parseFloat(getComputedStyle(a).top);
    return Math.round(scrollY+card.getBoundingClientRect().top-top+(card.offsetHeight-a.offsetHeight)/2);
  });
  await p.evaluate(top=>scrollTo({top,behavior:'instant'}),y);
  const comparison=()=>p.waitForFunction(y=>{
    const card=document.querySelector('#work .card[data-key=turnstone-node].pf-pair');
    if(!card||Math.abs(scrollY-y)>2)return false;
    const width=s=>card.querySelector(s).getBoundingClientRect().width;
    return Math.abs(width('.pf-meter')/width('.frame')-.5)<.01;
  },y);
  await comparison();
  await last.click();
  await $('.return:visible').first().click();
  await comparison();
  console.log('PASS',p.viewportSize().width,'Turnstone comparison restored at',y);
  if(mobile){
    // At 844px the second chapter starts at 3249.4px. Keep its link
    // selected even when the browser lands at 3249px before image decode.
    const cover='**/assets/stories/'+chapters[1].image.id+'-*.webp';
    let release;
    const wait=new Promise(resolve=>{release=resolve});
    const defer=async route=>{await wait;await route.fallback()};
    await p.route(cover,defer);
    try{
      await p.goto(new URL('projects?node='+projectPath(order[1]),base).href,{waitUntil:'domcontentloaded'});
      await $('.nd-ready').waitFor({state:'attached'});
      const links=await p.evaluate(async()=>{
        const links=[];
        for(let i=0;i<6;i++){
          await new Promise(requestAnimationFrame);
          links.push(document.querySelector('.nd-open').getAttribute('href'));
        }
        return links;
      });
      assert.deepEqual(links,Array(6).fill(projectPath(order[1])));
    }finally{
      release();
      await p.unroute(cover,defer);
    }
    await active(1,'front');
    console.log('PASS',width,'Jimmy John’s handoff while waiting for its cover');
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
