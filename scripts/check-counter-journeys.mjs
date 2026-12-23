// Run against the local production build with the same variables as check-project-flow.
import assert from 'node:assert/strict';
import {publicEdition,photoList} from '../site/render.mjs';
import {diningFilms} from '../site/dining-journeys.mjs';
import {projectPath} from '../site/project-paths.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.SCROLL_BASE_URL||'http://127.0.0.1:4317/';
const {origin,hostname}=new URL(base);
assert(['127.0.0.1','localhost'].includes(hostname));
const list=publicEdition.filter(p=>p.folio);
assert.equal(list.length,10);
const counts={jj:15,pp:17,etobicoke:14,windsor:16,cv:15,ka:14,sb:15,bir:15,brampton:18,atithi:17};
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],
 ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const errors=[];
async function verify(width,height,flat=false){
 const mobile=width<700;
 const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:flat?'reduce':'no-preference'});
 p.setDefaultTimeout(9000);
 const el=s=>p.locator(s);
 const press=async s=>mobile?el(s).tap():el(s).click();
 await p.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===origin?r.continue():r.abort());
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 if(flat)await p.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return type.startsWith('webgl')?null:get.call(this,type,...args)
  }
 });
 for(const room of list){
  const jj=room.folio==='jj',story=diningFilms[room.folio],n=counts[room.folio];
  const path=projectPath(room.slug);
  await p.goto(base+path);await el('.fj-live').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await el('.fj-cut').count(),n);
  assert.equal(await el('h1').count(),1);
  assert.equal(await el('.fj-tiles a').count(),photoList(room).length);
  assert.equal(await el('.fj-tabs button').count(),story?story.views.length:jj?9:8);
  assert.equal(await el('.fj-next').getAttribute('href'),projectPath(list.find(q=>q.folio===(story?.next??(jj?'pp':'jj'))).slug));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  if(!flat){
   await press('.fj-go');await p.waitForFunction(()=>scrollY>17);
   await press('.fj-go');assert.equal(await el('.fj-go').getAttribute('aria-pressed'),'false');
  }
  const jump=async i=>{
   await press('.fj-progress [data-jump="'+i+'"]');
   await el('.fj-progress [data-jump="'+i+'"][aria-current]').waitFor()
  };
  if(!flat){
   // Interleave early and late chapters to test jumps without waiting on smooth scroll.
   for(let x=0;x<n;x++){
    const i=x%2?Math.ceil(n/2)+Math.floor(x/2):x/2;
    const link=el('.fj-progress [data-jump="'+i+'"]');
    await link.evaluate(b=>b.click());
    await el('.fj-cut.fj-active[data-index="'+i+'"]').waitFor();
    assert.equal(await link.getAttribute('aria-current'),'step');
    const active=el('.fj-cut[data-index="'+i+'"]');
    await active.evaluate(async f=>{
     const pictures=Array.from(f.querySelectorAll('.fj-img img,.fj-detail img'));
     for(const pic of pictures){
      if(pic.closest('.fj-reverse')&&!pic.getClientRects().length)continue;
      await pic.decode()
     }
    });
    const intersect=await active.evaluate(f=>{
     const box=q=>document.querySelector(q).getBoundingClientRect();
     const words=f.querySelector('.fj-words').getBoundingClientRect();
     return words.top<box('.fj-bar').bottom-1||words.bottom>box('.fj-base').top+1
    });
    assert(!intersect,path+' frame '+i+' overlaps controls at '+width);
   }
  }
  await jump(story?story.frames.findIndex(f=>f[0]==='@plan'):4);
  await press('.fj-bar [data-launch]');
  await el('.fj-explorer[open]').waitFor();
  assert.equal(await el('.fj-tabs button[aria-pressed=true]').getAttribute('data-lens'),'plan');
  if(flat){
   await el('.fj-explorer.fj-flat .fj-mount img').waitFor();
   await el('.fj-mount img').evaluate(x=>x.decode());
   assert.equal(await el('.fj-mount canvas').count(),0)
  }else{
   await el('.fj-mount canvas').waitFor();
   await el('.fj-draft polygon').first().waitFor();
   assert(await el('.fj-draft polygon').count()>80);
   await el('.fj-controls input').fill('80');
   assert.match(await el('.fj-mount canvas').evaluate(c=>c.style.clipPath),/19\.99|20%/);
   await press('.fj-tabs [data-lens="room"]');
   await p.waitForTimeout(710);
   await el('.fj-controls input').fill('72');
   await press('.fj-explorer [data-zoom="1"]');
   await el('.fj-mount').press('ArrowLeft');
   assert.equal(await el('.fj-controls input').inputValue(),'72');
   await press('.fj-explorer [data-reset]');
   assert.equal(await el('.fj-controls input').inputValue(),'0')
  }
  for(const tab of await el('.fj-tabs button').all()){
   await tab.click();
   if(!flat&&await tab.getAttribute('data-lens')==='walk'){
    assert.equal(await el('.fj-controls input').inputValue(),'50');
    await el('.fj-controls input').fill('95');
    await el('.fj-mount').press('ArrowUp');
    await press('.fj-explorer [data-reset]');
    assert.equal(await el('.fj-controls input').inputValue(),'50')
   }
   await press('.fj-ref');
   await el('.fj-reference').evaluate(pic=>pic.decode());
   assert.equal(await el('.fj-ref').getAttribute('aria-pressed'),'true');
   assert(await el('.fj-explorer').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await press('.fj-ref');
   if(flat)await el('.fj-mount img').evaluate(pic=>pic.decode())
  }
  await p.keyboard.press('Escape');
  await el('.fj-explorer').waitFor({state:'hidden'});
  if(flat){
   assert.equal(await el('.fj-img video').count(),0);
   await el('.fj-active .fj-fallback').first().evaluate(pic=>pic.decode());continue
  }
  if(jj){
   await jump(10);
   await p.waitForFunction(()=>document.querySelector('.fj-active video')?.readyState>=2);
   await press('[data-focus]');
   await el('.fj-video[open] video').waitFor();
   await p.keyboard.press('Escape')
  }
  await press('.fj-library');
  await el('.fj-gallery').scrollIntoViewIfNeeded();
  await el('.fj-tiles a').first().click();
  await el('.viewer[open] .full-frame img').evaluate(img=>img.decode());
  await p.keyboard.press('Escape');
  await press('.fj-gallery [data-more]');
  assert.equal(await el('.fj-tiles a:visible').count(),photoList(room).length);
  if(story){
   assert.equal(await el('.fj-tiles figure').count(),photoList(room).length);
   assert.doesNotMatch(await p.content(),/\b(?:rendered|rendering|virtually staged|retouched)\b|photos\.google|drive\.google|googleusercontent|\/Users\//i);
   const clips=photoList(room).filter(photo=>photo.video);
   assert.equal(clips.length,({cv:3,windsor:4,brampton:1})[room.folio]||0);
   if(clips.length){
    await el('.fj-tiles figure:has(video) a').first().click();
    await el('dialog.fj-video[open] video').waitFor();
    assert.equal(await el('.viewer[open]').count(),0);
    await p.keyboard.press('Escape')
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
   continue
  }
  await press('.fj-record summary');
  if(jj){
   await press('.jj-start');
   await el('.jj-stage canvas:not([hidden])').waitFor();
   await press('.jj-options [data-pose="prep"]')
  }else{
   await el('.ux-lab.is-live').waitFor();
   await press('.ux-lab [data-camera="plan"]');
   await el('.ux-plan-notes button:visible').first().click();
   await el('.viewer[open]').waitFor();
   await p.keyboard.press('Escape');
   await press('.ux-lab [data-camera="layers"]')
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 }
 await p.close()
}
try{
 await verify(390,844);await verify(1360,856);await verify(320,568,true);
 assert.deepEqual(errors,[]);
 console.log('PASS: 156 scenes, 67 cameras, drawing and layer controls, clips, galleries, construction archives and reduced-motion WebGL fallback.')
}finally{await browser.close()}
