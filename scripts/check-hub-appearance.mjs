// Optional browser regression check. Uses the same PLAYWRIGHT_MODULE and CHROME_PATH
// as check-appearance.mjs, a disposable database and only local fixture sign-in.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {PGlite} from '@electric-sql/pglite';
import {migrate} from '../project-template/backend/database.mjs';
import {service} from '../project-template/backend/http.mjs';
import {ownerChange} from '../project-template/backend/operations.mjs';
import {pages} from '../project-template/backend/pages.mjs';
import {fixtures,localAuth} from '../project-template/backend/test-data.mjs';
import {iso} from '../project-template/model.mjs';
import {addRecord} from '../project-template/portfolio-data.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:44792';
const db=new PGlite();
let browser,server;

// These interactive highlights must be opaque so the stone behind them
// cannot reduce the contrast of the small labels or their amounts.
async function readable(row,state){
  await row.evaluate(async el=>{
    await new Promise(requestAnimationFrame);
    await Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished));
  });
  const {background,colors}=await row.evaluate(el=>({
    background:getComputedStyle(el).backgroundColor,
    colors:[el,...el.querySelectorAll('b,small,.pf-end,.pf-location,.hub-segment span')].map(n=>getComputedStyle(n).color)
  }));
  const luminance=rgb=>{
    assert.match(rgb,/^rgb\(/,state+' requires an opaque colour');
    const [r,g,b]=rgb.match(/\d+/g).map(n=>Number(n)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  };
  const surface=luminance(background);
  for(const color of new Set(colors)){
    const text=luminance(color);
    const ratio=(Math.max(text,surface)+.05)/(Math.min(text,surface)+.05);
    assert(ratio>=4.5,state+' '+color+' on '+background+' measured '+ratio.toFixed(2));
  }
}

try{
  await migrate(db);
  const data=fixtures();
  const link=addRecord(data.contacts[0],data.projects,'link',{date:iso(),projectId:data.projects[0].id,
    title:'Oak millwork drawings',type:'Drawing',url:'https://drive.google.com/file/d/fictional_sample/view'});
  assert.ok(link.id);
  await db.transaction(tx=>ownerChange(tx,localAuth.local({audience:'owner'},{}),'draft',data));
  server=service({db,origin,auth:localAuth,pages:await pages(true)});
  server.listen(Number(new URL(origin).port),'127.0.0.1');
  await once(server,'listening');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  const page=await browser.newPage({colorScheme:'dark',serviceWorkers:'block'});
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const login=await page.request.post(origin+'/auth/start',{headers:{Origin:origin},data:{next:'/admin'}});
  assert(login.ok());
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:880});
    await page.goto(origin+'/admin');
    await page.locator('.hub-tab[data-id=client]').click();
    await page.locator('.hub-row').filter({hasText:data.contacts[0].name}).click();
    for(const mode of ['dark','light']){
      if(await page.getAttribute('body','data-theme')!==mode)await page.locator('.wall-switch').click();
      const stone=await page.locator('.hub').evaluate(el=>getComputedStyle(el).backgroundImage);
      assert(stone.includes(mode==='dark'?'limestone-basalt':'limestone-sandstone'));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width>900)await readable(page.locator('.hub-segment[aria-pressed=true]'),mode+' selected filter');
      for(const action of ['pfDoc','pfEvent']){
        const row=page.locator('.pf-row[data-action='+action+']').first();
        await row.hover();
        await readable(row,mode+' '+action+' hover');
        await page.mouse.move(1,1);
        await row.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        assert(await row.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle!=='none'));
        await readable(row,mode+' '+action+' keyboard');
      }
    }
  }
  await page.emulateMedia({contrast:'more'});
  assert.equal(await page.locator('.hub').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
  console.log('PASS Hub document and history contrast, selection, keyboard focus and stone themes');
}finally{
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  await db.close();
}
