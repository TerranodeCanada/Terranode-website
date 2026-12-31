// Browser + in-memory SQL only. Abort any external request, including Gmail.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {pages} from '../project-template/backend/pages.mjs';
import {migrate} from '../project-template/backend/database.mjs';
import {seed,localAuth} from '../project-template/backend/test-data.mjs';
import {readCRM,changeCRM,contactHistory} from '../project-template/backend/outreach.mjs';
import {day} from '../project-template/backend/outreach-model.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const site=await pages(false,true,true,true,'Staging');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const db=new PGlite();
const owner=localAuth.local({audience:'owner'},{});
const read=()=>db.transaction(tx=>readCRM(tx,owner));
const save=cmd=>db.transaction(tx=>changeCRM(tx,owner,cmd));
try{
  await migrate(db);await seed(db);
  for(let i=0;i<20;i++){
    await save({action:'new',request:randomUUID(),revision:(await read()).revision,
      name:['Oak Studio','Harbour Workshop','Atelier Birch','Junction Design','Waterfront Studio','Terrace Studio','North House','Willow & Stone'][i]||'Designer '+(i+1),
      role:'Designer',location:'Toronto',person:'Robin Lane',phone:'416 555 0101',preference:'Phone',email:'studio'+i+'@example.com'});
  }
  for(const [width,height,colorScheme] of [[1366,768,'light'],[390,844,'dark'],[320,720,'light'],[768,1024,'light'],[1280,800,'dark']]){
    const page=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
    page.setDefaultTimeout(4000);
    const errors=[];
    let repair,checked=false,confirmed=false;
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url()),path=u.pathname;
      if(u.hostname!=='terranode.test'){errors.push('Unexpected external request');return route.abort()}
      const asset=site.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:site.outreach});
      const cmd=req.postDataJSON();
      if(cmd.action==='mail.previewRepair'&&repair){
        checked=cmd.id===repair.id&&cmd.confirm===false;
        return route.fulfill({json:{subject:'Workshop drawings',event:'Draft only',proof:'test-only'}});
      }
      if(cmd.action==='mail.repair'&&repair){
        confirmed=checked&&cmd.confirm===true&&cmd.proof==='test-only';
        return route.fulfill({json:{id:repair.id}});
      }
      if(cmd.action==='read'&&repair){
        const data=await read();
        data.leads.push(repair);
        data.inbox={connected:true,rows:[{id:'mock',last_event:'Draft only',issue:confirmed?'':'Check Gmail link'}]};
        return route.fulfill({json:data});
      }
      if(!['read','history','saveView','removeView','log','plan','clearPlan','focus'].includes(cmd.action)){
        errors.push(cmd.action);return route.abort();
      }
      try{
        const result=cmd.action==='read'?await read():cmd.action==='history'?
          await db.transaction(tx=>contactHistory(tx,owner,cmd.id,cmd.before)):await save(cmd);
        return route.fulfill({json:result});
      }catch(err){errors.push(err.message);return route.fulfill({status:400,json:{error:err.message}})}
    });
    const capture=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      if(process.env.BUSINESS_REVIEW_DIR)await page.screenshot({path:join(process.env.BUSINESS_REVIEW_DIR,name+'-'+width+'.png')});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
        [...document.querySelectorAll('dialog[open],.contact-card,.desk article')].every(a=>a.scrollWidth<=a.clientWidth+1)),name+' overflow at '+width);
      assert.deepEqual(errors,[]);
    };
    const press=action=>page.locator('[data-do="'+action+'"]:visible').first().click();
    const submit=async()=>{
      await page.locator('dialog [type=submit]').click();
      await page.locator('dialog[open]').waitFor({state:'hidden'});
    };
    try{
      await page.goto('https://terranode.test/admin/outreach#Relationships');
      const search=page.getByRole('searchbox',{name:'Search contacts'});
      await search.fill('Toronto designer');
      await page.locator('#filter').selectOption('Call first');
      assert.equal(await page.locator('.queue .record').count(),20);
      await press('views');await press('saveView');
      await page.locator('[name=name]').fill('Toronto designers');
      await submit();
      await search.fill('none');
      await press('views');await page.locator('dialog .view-item [data-do=useView]').click();
      assert.equal(await search.inputValue(),'Toronto designer');
      const record=page.locator('.record').nth(width<=890?14:0);
      await record.scrollIntoViewIfNeeded();
      const y=await page.evaluate(()=>[scrollY,document.querySelector('.queue').scrollTop]);
      await capture('directory');
      await record.click();
      await press('addMenu');
      await page.locator('dialog [data-do=referral]').waitFor();
      await page.keyboard.press('Escape');
      await press('log');
      assert.equal(await page.locator('[name=activity]').inputValue(),'Call');
      assert.equal(await page.locator('[name=activity] option[value=Email]').count(),0);
      await page.locator('[name=note]').fill('Spoke with Robin. Review the drawings before the site visit.');
      await page.locator('dialog summary').click();
      await page.locator('dialog [name=title]').fill('Confirm site access');
      await page.locator('dialog [name=date]').fill(day());
      await page.locator('dialog [name=time]').fill('14:30');
      await capture('call');
      assert.ok(await page.locator('dialog').evaluate(el=>{
        const rect=el.getBoundingClientRect(),save=el.querySelector('[type=submit]').getBoundingClientRect();
        return save.bottom<=rect.bottom+1&&save.top>=rect.top;
      }),'Save is fully visible at '+width);
      await submit();
      await page.locator('.next-step').getByText(/Confirm site access/).waitFor();
      await capture('contacts');
      await press('history');
      await page.locator('dialog').getByText(/Spoke with Robin/).first().waitFor();
      await page.keyboard.press('Escape');
      await press('plan');
      assert.equal(await page.locator('dialog [name=time]').inputValue(),'14:30');
      await page.locator('dialog [name=time]').fill('16:00');
      await submit();
      await page.locator('.next-step').getByText(/16:00 ET/).waitFor();
      await press('done');
      await page.getByText('Follow-up completed',{exact:true}).first().waitFor();
      await page.goBack();
      await page.locator('.queue').waitFor();
      assert.equal(await search.inputValue(),'Toronto designer');
      assert.equal(await page.locator('#filter').inputValue(),'Call first');
      if(width<=890)await page.waitForFunction(y=>Math.abs(scrollY-y[0])<8&&Math.abs(document.querySelector('.queue').scrollTop-y[1])<8,y);
      await press('views');await press('removeView');await submit();
      assert.deepEqual((await read()).views,[]);
      repair={id:'mock-contact',name:'Workshop',status:'New',email:'office@example.com',conversationId:'mock',people:[]};
      await page.goto('https://terranode.test/admin/outreach?lead=mock-contact');
      await press('repair');
      await page.locator('dialog [name=thread]').fill('123456789abc');
      await page.locator('dialog [type=submit]').click();
      await page.locator('dialog').getByText('Workshop drawings').waitFor();
      assert.ok(checked&&!confirmed);
      await submit();
      assert.ok(confirmed);
      assert.deepEqual(errors,[]);
      console.log('PASS',width,colorScheme,'saved filters, phone-only call, plan, history, Complete, Back, two-step link repair');
    }catch(err){console.error(width,errors,await page.locator('dialog[open] [role=alert]').allTextContents());throw err}
    finally{await page.close()}
  }
}finally{await browser.close();await db.close()}
