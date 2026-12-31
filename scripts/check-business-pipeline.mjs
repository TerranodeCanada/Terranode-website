// As in check-business-focus.mjs, all requests are intercepted. Each viewport
// gets a fresh in-memory database, with no Google, Drive or mail provider.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {migrate} from '../project-template/backend/database.mjs';
import {seed,localAuth} from '../project-template/backend/test-data.mjs';
import {changeCRM,readCRM} from '../project-template/backend/outreach.mjs';
import {day} from '../project-template/backend/outreach-model.mjs';
import {pages} from '../project-template/backend/pages.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const staging=await pages(false,true,true,true,'Staging');
const release=await pages(false,true,true,true,'Production',false,{business:true,mail:true,sheets:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const owner=localAuth.local({audience:'owner'},{});
const url='https://terranode.test/admin/outreach#Opportunities';
async function walkthrough(db,page,width,production){
  const site=production?release:staging;
  await migrate(db);await seed(db);
  const read=()=>db.transaction(tx=>readCRM(tx,owner,production,true));
  const change=body=>db.transaction(tx=>changeCRM(tx,owner,body,{production}));
  async function prepare(action,id,values={}){
    return change({request:randomUUID(),revision:(await read()).revision,confirm:true,action,id,...values});
  }
  const studio=production?(await prepare('new','',{name:'Cedar Line Studio',role:'Designer'})).id:(await prepare('practice')).id;
  for(let i=1;i<=8;i++)await prepare('new','',{name:'Sample Studio '+i,role:'Designer'});
  const project=(await read()).projects[1];
  await db.query(`INSERT INTO accounts(id,person,profile,kind,email,state,until_day,issuer,subject)
    VALUES('client','p',$1,'client','demo@example.com','active','','fixture','client')`,[project.client]);
  await db.query(`INSERT INTO quotes(project,ref,snapshot,issued_by,status,decided_by,decided_day,decided_at)
    VALUES($1,'CAFE-02',$2,'owner','Accepted','client',$3,now())`,
    [project.id,JSON.stringify({ref:'CAFE-02',total:2825050,option:'Oak finishes'}),day()]);
  const errors=[],actions=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(5400);
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),path=u.pathname;
    if(u.hostname!=='terranode.test'){errors.push('Unexpected external request');return route.abort()}
    const asset=site.assets.get(path);
    if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
    if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.outreach});
    if(path!=='/admin/outreach')return route.abort();
    if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:site.outreach});
    const body=req.postDataJSON();
    if(body.action==='read')return route.fulfill({json:await read()});
    if(!['referral','moveStage','linkClient','trackQuote','award','link'].includes(body.action)){
      errors.push('Unexpected command '+body.action);return route.abort();
    }
    actions.push(body.action);
    try{return await route.fulfill({json:await change(body)})}
    catch(error){errors.push(error.message);return route.abort()}
  });
  const snap=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    if(process.env.BUSINESS_REVIEW_DIR)await page.screenshot({path:join(process.env.BUSINESS_REVIEW_DIR,'phase3-'+name+'-'+width+'.png')});
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('html,dialog[open],form .fields,.pipeline-desk article,.pipeline-tools'))
      .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.tagName+' '+e.className).join(',')),'',name+' overflow '+width);
  };
  const visible=selector=>page.locator(selector+':visible').first();
  const press=(action,id)=>visible(`[data-do="${action}"]${id?'[data-id="'+id+'"]':''}`).click();
  const submit=async()=>{
    await page.locator('dialog [type=submit]').click();
    await page.locator('dialog[open]').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  };
  const set=(field,value)=>page.locator('dialog [name="'+field+'"]').fill(value);
  const pick=(field,value)=>page.locator('dialog [name="'+field+'"]').selectOption(value);
  try{
    await page.goto(url);
    await page.locator('.pipe-empty').waitFor();
    await snap('start');
    await press('choose');
    await page.locator('#find-contact').fill('Cedar Line');
    assert.equal(await page.locator('[name=record]').inputValue(),studio);
    await pick('kind','referral');
    await page.locator('dialog [type=submit]').click();
    await set('name','Harbour café renovation');await set('buyer','Harbour Dining');
    await set('owner','Team Terranode');
    await set('next','Review the site with the operator');await set('nextDate',day());
    await snap('form');
    await page.getByText('Site, scope & budget',{exact:true}).click();
    await set('address','Oakville, ON');await set('amount','25000');await set('timeline','Summer opening');
    await set('scope','Dining room finishes and lighting.');
    await submit();
    const id=(await read()).deals[0].id;
    await visible('.opportunity-info').waitFor();
    await press('moveStage');await pick('stage','Site visit');await submit();
    await press('payer');
    assert.equal(await page.locator('[name=payer]').inputValue(),'');
    assert.equal(await page.locator('[name=payer] option[value=new]').count(),0);
    await pick('payer',project.client);await submit();
    await press('trackQuote');await pick('target',project.id);
    assert.match(await page.locator('.selected-record').innerText(),/Harbour Dining Room/);
    await submit();
    await page.getByText('Review award',{exact:true}).waitFor();
    assert.match(await page.locator('.opportunity-info').innerText(),/28,250\.50/);
    await snap('detail');
    await press('nav','Overview');
    await press('pick','deal:'+id);
    assert.match(await visible('.brief').innerText(),/28,250\.50 approved incl\. HST/);
    await press('opportunity',id);
    await press('award');await submit();
    await press('handoff');await snap('handoff');
    assert.equal(await page.locator('[name=target]').inputValue(),project.id);
    assert.equal(await page.locator('[name=target] option[value=new]').count(),0);
    await submit();
    const record=await read();
    assert.equal(record.deals[0].project,project.id);
    assert.equal(record.deals[0].relationship,studio);
    assert.equal(record.projects.length,2);
    assert.match(await page.getByText('Open project',{exact:true}).getAttribute('href'),/open=project\..*#overview/);
    for(const [stage,name] of [['Discovery','Linden House'],['Estimating','Queen Street fit-out'],['Proposal','Garden studio']]){
      await prepare('referral',studio,{stage,name,buyer:'Oak House',role:'Designer',owner:'Team',next:'Schedule walkthrough',nextDate:day()});
    }
    await page.goto(url);
    await page.reload();
    await page.locator('.pipeline-tools').waitFor();
    await snap('list');
    await press('week','0');
    assert.deepEqual(await page.locator('.week-figures strong').allTextContents(),['4','1','1','1']);
    await page.locator('.sales-week summary').first().click();await snap('week');
    await press('week','-1');await press('cancel');
    await press('quoteDesk');await snap('quotes');
    await press('opportunity',id);
    await visible('.opportunity-info').waitFor();await page.goBack();
    await press('mode','Pipeline');await snap('board');
    await press('deal',id);await press('back');
    await page.locator('.pipe-board').waitFor();
    await press('mode','List');
    await page.locator('.pipeline-tools input').fill('CAFE-02');
    assert.equal(await page.locator('.opportunity').count(),1);
    await press('deal',id);
    await press('open',studio);
    await page.locator('.contact-card:visible').waitFor();
    await page.goBack();
    await page.locator('.opportunity-info:visible').waitFor();
    assert.equal(await page.locator('.pipeline-tools input').inputValue(),'CAFE-02');
    assert.deepEqual(actions,['referral','moveStage','linkClient','trackQuote','award','link']);
    assert.deepEqual(errors,[]);
  }catch(error){
    console.error(width,actions,errors,await page.locator('dialog [role=alert]').allTextContents());
    throw error;
  }
}
try{
  for(const [width,height,colorScheme] of [[1366,768,'light'],[390,844,'dark'],[320,690,'light'],[768,930,'light'],[1440,900,'dark'],[414,844,'light']]){
    const db=new PGlite();
    const page=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
    try{
      const production=[1366,390,320].includes(width);
      await walkthrough(db,page,width,production);
      console.log('PASS',width,colorScheme,production?'production mode':'staging mode','referral, stage, payer, quote, handoff, report, search and Back');
    }finally{await page.close();await db.close()}
  }
}finally{await browser.close()}
