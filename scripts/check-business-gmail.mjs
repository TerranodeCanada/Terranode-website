// Run like check-hub-appearance.mjs. All browser requests are intercepted locally.
import assert from 'node:assert/strict';
import {pages} from '../project-template/backend/pages.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const built=await pages(false,true,true,true,'Production',false,{business:true,mail:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
try{
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:860},serviceWorkers:'block'});
    page.setDefaultTimeout(5000);
    const inbox={configured:true,email:'owner@example.com',saved:true,connected:true,fresh:true,
      renewed:'2026-01-01T13:00:00Z',problem:'',rows:[],replies:0};
    const leads=['Draft for review','Hold'].map((stage,i)=>({
      id:'r'+i,name:'Studio '+i,role:'Designer',location:'Toronto',stage,email:'studio'+i+'@example.org',people:[],
      gmail:{link:'g'+i,sheet:'fake_tracker_123',row:6+i,pdf:i?'pdf2':'pdf6',subject:'Design & build '+i,opening:'<Review> the brief.'}
    }));
    inbox.rows=leads.map((r,i)=>({id:r.gmail.link,title:r.name,link:'https://mail.google.com/mail/#all/fake'+i,last_event:'Draft only'}));
    const calls=[],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let result;
    await page.route('**/*',async route=>{
      const req=route.request(),path=new URL(req.url()).pathname;
      const asset=built.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:built.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:built.outreach});
      const {action}=req.postDataJSON();
      if(action==='read')return route.fulfill({json:{prepared:true,leads,deals:[],inquiries:[],inbox,activity:[],library:[{key:'pdf2',name:'Design.pdf',size:100},{key:'pdf6',name:'Agents.pdf',size:100}]}});
      calls.push(action);
      if(action!=='mail.check')return route.abort();
      return route.fulfill(await result);
    });
    await page.goto('https://terranode.test/admin/outreach#Gmail');
    const reader=page.getByLabel('Open email links in');
    assert.equal(await reader.inputValue(),'');
    await reader.selectOption('apple');
    await page.reload();
    assert.equal(await reader.inputValue(),'apple');
    await reader.selectOption('');
    assert.equal(await page.evaluate(()=>localStorage.getItem('tn-mail-reader')),null);
    const button=page.locator('[data-do="mail.check"]'),status=page.locator('#gmail-check');
    let resolve;
    result=new Promise(done=>{resolve=done});
    await button.click();
    assert.ok(await button.isDisabled());
    assert.match(await status.textContent(),/Verifying/);
    resolve({json:{...inbox,renewed:'2026-02-20T17:35:44Z'}});
    await page.getByText('Gmail connection verified.',{exact:true}).waitFor();
    assert.match(await status.textContent(),/Last verified .*35:44.* ET/);
    assert.equal(await page.locator('[data-do="mail.link"]').count(),1);
    result={json:{...inbox,problem:'Try checking again shortly.'}};
    await button.click();
    await status.filter({hasText:'Try checking again'}).waitFor();
    assert.equal(await page.locator('[data-do="mail.link"]').count(),0);
    assert.doesNotMatch(await page.locator('#sync').textContent(),/sync on/);
    result={status:428,json:{error:'Sign in again to confirm this change.'}};
    await button.click();
    await page.getByText('Confirm sign-in',{exact:false}).first().waitFor();
    assert.match(await status.textContent(),/Sign in again/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.equal(await page.locator('[data-do=letterNew],[data-id=Drafts],[data-do=compose]').count(),0);
    assert.doesNotMatch(await page.locator('#bd').innerText(),/Design & build|the brief|Draft only/);
    assert.deepEqual(calls,['mail.check','mail.check','mail.check']);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS',width,'Gmail progress, verified time, retry and sign-in required');
  }
}finally{await browser.close()}
