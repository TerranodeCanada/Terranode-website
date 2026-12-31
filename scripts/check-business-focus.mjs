// Run like check-business-gmail.mjs. No real accounts, network or database.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pages} from '../project-template/backend/pages.mjs';
import {materials} from '../project-template/backend/outreach-catalog.mjs';
import {prepareFocus} from '../project-template/backend/outreach-focus.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const built=await pages(false,true,true,true,'Production',false,{business:true,mail:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const when='2026-12-11T15:40:00Z',day='2026-12-11';
const lead=(name,i)=>({id:'r'+i,name,stage:'Draft for review',status:'New',role:'Designer',owner:'Team Terranode',people:[],
  person:'Alex Morgan',email:'hello'+i+'@example.com',location:'Toronto',sector:'Commercial',
  gmail:{link:'g'+i,sheet:'example_sheet',row:6+i,pdf:i===2?'pdf6':'pdf2',
    subject:'Working together on hospitality projects',opening:'The oak screen you designed keeps the kitchen in view without letting it take over the room.'}});
const studios=['Fieldstone Studio','Linden Architects','Eastwood Design','Lakefront Atelier','Mill Street Studio','Harbour & Pine'];
const leads=Array.from({length:125},(_,i)=>lead(studios[i]||'Practice Studio '+i,i));
const rows=leads.map((r,i)=>({id:r.gmail.link,title:r.name,link:'https://mail.google.com/mail/#all/example'+i,signal:'s'+i,
  ...(!i?{last_event:'Reply received',reply_at:when,sent_at:'2026-12-01'}:
    i===1?{last_event:'Awaiting reply',can_remind:true,sent_at:'2026-11-28'}:{last_event:'Draft only'})}));
const seed={revision:1,prepared:true,days:7,leads,clients:[],projects:[],events:[],library:materials,
  deals:[{id:'d',name:'Queen Street café',relationship:'r0',buyer:'Riverside Coffee',referral:true,role:'Designer',cents:null,
    owner:'Team Terranode',stage:'Estimating',address:'Toronto',scope:'Interior fit-out and custom millwork'}],
  inquiries:[{id:'q',name:'Alder House',person:'Robin Chen',email:'robin@example.com',space:'Restaurant',idea:'New restaurant fit-out',location:'Toronto',created_at:when}],
  inbox:{rows,connected:true,renewed:when,saved:true,email:'test@example.com',configured:true,replies:1}};
try{
  const staging=await pages(false,true,true,true,'Staging');
  for(const [width,height,colorScheme,preview] of [[1440,920,'light'],[1280,800,'dark'],[768,900,'light'],[390,844,'dark'],[320,760,'light'],[414,870,'light',true]]){
    const site=preview?staging:built;
    const page=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
    page.setDefaultTimeout(4500);
    const errors=[],calls=[],history=new Map();
    page.on('pageerror',error=>errors.push(error.message));
    const read=()=>prepareFocus(structuredClone(seed),[...history.values()],day);
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url()),path=u.pathname;
      if(u.hostname!=='terranode.test'){errors.push('Unexpected external request');return route.abort()}
      const asset=site.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:site.outreach});
      const input=req.postDataJSON();
      if(input.action==='read')return route.fulfill({json:read()});
      calls.push(input.action);
      if(input.action!=='focus')return route.abort();
      const {id,choice,version}=input;
      assert.equal(read().focus.items.find(x=>x.id===id).version,version);
      const details={version,choice,until:choice==='later'?'2026-12-14':''};
      history.set(id,{resource:id,details});
      return route.fulfill({json:details});
    });
    const capture=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      if(process.env.BUSINESS_REVIEW_DIR)await page.screenshot({path:join(process.env.BUSINESS_REVIEW_DIR,name+'-'+width+'.png')});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow at '+width);
      assert.deepEqual(errors,[]);
    };
    const press=(action,id)=>page.locator(`[data-do="${action}"]${id?'[data-id="'+id+'"]':''}`).first().click();
    const pick=async id=>{await press('pick',id);await page.locator('.brief:visible').waitFor()};
    await page.goto('https://terranode.test/admin/outreach');
    await page.locator('.work-list button').first().waitFor();
    await page.locator('body[data-theme="'+colorScheme+'"]').waitFor();
    await capture('today');
    assert.equal(await page.locator('.brief').isVisible(),width>760);
    const borders=await page.locator('#bd>nav button').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).borderBottomColor));
    assert.notEqual(borders[0],borders[1]);
    await pick('reply:r0');
    assert.equal(await page.locator('.work-list').isVisible(),width>760);
    const brief=page.locator('.brief');
    assert.equal(await brief.getByText('Open in Gmail').getAttribute('href'),rows[0].link);
    await capture('reply');
    await press('later');
    await page.locator('[data-do=group][data-id=Later] span').getByText('1',{exact:true}).waitFor();
    await press('group','Later');await pick('reply:r0');await press('reopen');
    await page.locator('.focus-empty').waitFor();
    await press('group','Today');await pick('inquiry:q');
    await press('prepare');
    if(preview){
      assert.equal(await page.locator('dialog form').count(),0);
      assert.match(await page.locator('dialog').textContent(),/Private staging[\s\S]*Hi Robin,/);
    }else{
      assert.equal(await page.locator('dialog [name=to]').inputValue(),'robin@example.com');
      assert.match(await page.locator('dialog textarea').inputValue(),/Hi Robin,[\s\S]*when you hope to start/);
    }
    await capture('prepare');
    await page.keyboard.press('Escape');
    await press('group','Review');
    await page.locator('#task-search').fill('eastwood');
    assert.equal(await page.locator('.work-list button').count(),1);
    await pick('draft:r2');
    await capture('review');
    await press('review','r2');
    await page.locator('#results article .subject').waitFor();
    await page.locator('#results article [data-do=done]').waitFor();
    await press('back');
    await page.locator('.brief:visible').waitFor();
    assert.equal(await page.locator('#task-search').inputValue(),'eastwood');
    await press('done');await page.locator('.focus-empty').waitFor();
    await press('group','Done');await pick('draft:r2');
    assert.match(await brief.textContent(),/Eastwood/);
    await press('group','Today');await pick('deal:d');
    assert.match(await brief.textContent(),/Confirm timing and budget/);
    assert.match(await brief.textContent(),/Referred by Fieldstone Studio/);
    await capture('deal');
    assert.deepEqual(calls,['focus','focus','focus']);
    console.log('PASS',width,colorScheme,'125 linked drafts, reply, later, return, inquiry, review, Back, handoff');
    await page.close();
  }
}finally{await browser.close()}
