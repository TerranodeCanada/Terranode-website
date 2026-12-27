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
import {iso,proposal} from '../project-template/model.mjs';
import {billing,initialDraft,invoiceDraft,saveInvoice,recordPayment} from '../project-template/billing.mjs';
import {addRecord} from '../project-template/portfolio-data.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:44792';
const db=new PGlite();
let browser,server;
const localOnly=route=>new URL(route.request().url()).origin===origin?route.continue():route.abort();

// Only the local fixture accepts these accounts. Use a separate session for each role.
async function memberChecks(owner,contacts){
  async function api(p,path,data){
    const res=await p.request.fetch(origin+path,{headers:{Origin:origin},data,
      method:!data?'GET':path==='/draft'?'PUT':'POST'});
    assert(res.ok(),path+' returned '+res.status());
    return res.json();
  }
  async function open(who,permissions){
    const {revision,projects}=await api(owner,'/draft');
    const {invite}=await api(owner,'/admin/access',{revision,id:who.id,action:'grant',
      values:{project:projects[0].id,...permissions}});
    const p=await browser.newPage({colorScheme:'dark',serviceWorkers:'block',reducedMotion:'reduce'});
    await p.route('**/*',localOnly);
    p.setDefaultTimeout(15000);
    await api(p,'/auth/start',{next:'/'+who.kind,email:who.email,invite});
    await p.goto(origin+'/'+who.kind);
    await p.locator('.portal').waitFor();
    return p;
  }
  const action=(p,id)=>p.locator('[data-action="'+id+'"]:visible').first().click();
  const vendor=await open(contacts[2],{});
  const billingVendor=await open(contacts[3],{invoices:true});
  const client=await open(contacts[0],{quotes:true,decide:true,invoices:true});
  const {revision,projects:[project]}=await api(owner,'/draft');
  const reviewed=proposal(project);
  await api(owner,'/admin/quotes',{revision,project:project.id,reviewed});
  await client.reload();
  for(const width of [1440,390]){
    for(const p of [client,vendor,billingVendor]){
      await p.setViewportSize({width,height:880});
      await p.locator('.portal').waitFor();
      assert.equal(await p.locator('.vendor-invoices').count(),Number(p===billingVendor));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(p===vendor)assert(await p.locator('.vendor-grid').evaluate(grid=>
        grid.querySelector('.vendor-scope').clientWidth>grid.clientWidth*.95),'no empty invoice column');
      await action(p,p===client?'clientSchedule':'vendorSchedule');
      await p.locator('dialog[open]').waitFor();
      await p.goBack();
      await p.locator('dialog').waitFor({state:'hidden'});
      await p.locator('.portal').waitFor();
    }
    await action(vendor,'vendorScope');
    await vendor.locator('dialog[open]').waitFor();
    await vendor.keyboard.press('Escape');
    await action(client,'revision');
    await client.locator('dialog .offer').waitFor();
    assert(await client.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    if(width===1440){
      await client.keyboard.press('Escape');
      await client.locator('dialog').waitFor({state:'hidden'});
    }
  }
  await action(client,'accept');
  // Force the project refresh to arrive before the confirmation response.
  await client.route(origin+'/api/decision',async route=>{
    const response=await route.fetch();
    await client.locator('.portal-quotes').filter({hasText:'Accepted'}).waitFor();
    await route.fulfill({response});
  });
  await action(client,'Accepted');
  await client.locator('dialog[open]').filter({hasText:'Accepted'}).waitFor();
  await action(client,'close');
  await client.locator('dialog').waitFor({state:'hidden'});
  const draft=await api(owner,'/draft');
  const p=draft.projects[0],account=billing(p);
  assert.equal(p.quotes[0].status,'Accepted');
  const {bill}=invoiceDraft(account,initialDraft(p,account));
  assert(saveInvoice(p,bill));
  assert(recordPayment(p.invoices[0],{id:'local-payment',amount:bill.total,date:iso()}));
  await api(owner,'/draft',draft);
  await client.reload();
  await action(client,'bill');
  const paper=client.locator('dialog .invoice-paper');
  await paper.waitFor();
  assert.match(await paper.innerText(),/Life Build Canada/);
  assert.equal((await api(client,'/api/client')).rows[0].view.invoices[0].status,'Paid');
  for(const width of [390,1440]){
    await client.setViewportSize({width,height:880});
    assert(await paper.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'invoice width');
  }
  await client.emulateMedia({media:'print'});
  assert(await paper.isVisible());
  assert(!(await client.locator('#app').isVisible()));
  for(const p of [client,vendor,billingVendor])await p.close();
  console.log('PASS member access, responsive scope, schedule history, quote acceptance, payment and invoice printing');
}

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
  await page.route('**/*',localOnly);
  const login=await page.request.post(origin+'/auth/start',{headers:{Origin:origin},data:{next:'/admin'}});
  assert(login.ok());
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:880});
    await page.goto(origin+'/admin');
    if(width>900){
      const access=page.locator('.hub-hero .hub-access');
      await access.hover();
      await readable(access,'Access on project photo');
    }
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
  await page.emulateMedia({contrast:'more',reducedMotion:'reduce'});
  assert(await page.locator('.hub-tab').first().evaluate(el=>getComputedStyle(el).transitionDuration==='0s'));
  assert.equal(await page.locator('.hub').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
  console.log('PASS Hub document and history contrast, selection, keyboard focus and stone themes');
  await memberChecks(page,data.contacts);
}finally{
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  await db.close();
}
