// Run like check-business-gmail.mjs. No real accounts, network or database.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pages} from '../project-template/backend/pages.mjs';
import {materials} from '../project-template/backend/outreach-catalog.mjs';
import {prepareFocus} from '../project-template/backend/outreach-focus.mjs';
import {fixtures} from '../project-template/backend/test-data.mjs';
import {dashboardProject} from '../project-template/backend/outreach.mjs';
import {invoiceSample} from '../project-template/sample.mjs';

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
const workspace=fixtures();
const project=workspace.projects[0];
project.invoices=invoiceSample().invoices;
project.invoices[0].due='2026-12-07';
project.tasks[0].end='2026-12-10';
project.tasks[0].start='2026-12-09';
project.phase='In progress';
const projects=workspace.projects.map(({id,name,code,clientId,phase,invoices,tasks})=>
  dashboardProject({id,name,code,client:clientId,phase,invoices,tasks,pending:id===project.id},day));
const seed={hubCounts:{project:2,client:2,vendor:2,form:0},revision:1,prepared:true,days:7,leads,clients:workspace.contacts.slice(0,2),projects,events:[],library:materials,
  deals:[{id:'d',name:'Queen Street café',relationship:'r0',buyer:'Riverside Coffee',referral:true,role:'Designer',cents:null,
    owner:'Team Terranode',stage:'Estimating',address:'Toronto',scope:'Interior fit-out and custom millwork'}],
  inquiries:[{id:'q',name:'Alder House',person:'Robin Chen',email:'robin@example.com',preference:'Phone',phone:'(416) 555-0100',space:'Restaurant',idea:'New restaurant fit-out',location:'Toronto',created_at:when}],
  inbox:{rows,connected:true,renewed:when,saved:true,email:'test@example.com',configured:true,replies:1}};
try{
  const staging=await pages(false,true,true,true,'Staging');
  assert.match(built.admin,/data-dashboard/);
  assert.match(staging.admin,/data-dashboard/);
  for(const [width,height,colorScheme,preview] of [[1440,920,'light'],[1366,768,'light',true],[1280,800,'dark'],[768,900,'light'],[390,844,'dark'],[320,760,'light',true],[414,870,'light',true]]){
    const site=preview?staging:built;
    const page=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
    page.setDefaultTimeout(4500);
    const errors=[],calls=[],history=new Map();
    page.on('pageerror',error=>errors.push(error.message));
    let quiet=false,scheduled=false,automatic=true;
    const example={id:'auto-one',auto:true,client:seed.clients[0].id,title:seed.clients[0].name,direct:true,at:when,
      reply_at:when,last_event:'Reply received',signal:'in',topic:'Furniture selections & site visit',link:'https://mail.google.com/mail/#all/only1'};
    const checkIn={...example,id:'auto-two',client:seed.clients[1].id,title:seed.clients[1].name,sent_at:'2026-11-27T20:30:00Z',
      last_event:'Awaiting reply',at:'2026-11-27T20:30:00Z',reply_at:null,signal:'out',can_remind:true,topic:'Proposal for review'};
    const days={};
    [0,1,2,3,4,5,6].forEach(i=>{
      const at=Date.parse(when)-i*86400000;
      const date=new Date(at).toISOString().slice(0,10);
      days[date]={in:[2,4,2,0,1,0,0][i],out:[3,2,1,2,0,0,0][i],latest:i<5?[{thread:i===0?example.id:'g'+(i%2),at,sent:i%2===1,readerId:i===2?undefined:'<d'+i+'+ui@mx.test>',subject:'Restaurant renovation & millwork'}]:[]};
    });
    const read=()=>prepareFocus({...structuredClone(seed),revision:1+calls.length,...(automatic?{
      inbox:{...seed.inbox,rows:[...rows,example,checkIn],matching:{state:'ready',profiles:4,days,checked:when}}
    }:scheduled?{
      inbox:{...seed.inbox,rows:[{...rows[1],sent_at:when}]},leads:[structuredClone(leads[1])],inquiries:[],deals:[]
    }:quiet?{
      inbox:{...seed.inbox,rows:[]},leads:[],inquiries:[],deals:[],projects:[projects[0]].map(p=>({...p,ops:{
        due:0,late:0,bills:0,task:{name:'Site walk',end:'2026-12-15'}}}))}:{})},[...history.values()],day);
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url()),path=u.pathname;
      if(u.hostname!=='terranode.test'){errors.push('Unexpected external request');return route.abort()}
      const asset=site.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      if(path==='/admin')return route.fulfill({contentType:'text/html',body:site.admin});
      if(path==='/admin.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.admin});
      if(path==='/draft'&&req.method()==='GET')return route.fulfill({json:{...workspace,revision:2}});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:site.outreach});
      const input=req.postDataJSON();
      if(input.action==='read')return route.fulfill({json:read()});
      calls.push(input.action);
      if(input.action==='log'){
        assert.equal(input.finish,'on');
        assert.equal(input.id,'r0');
        const target=read().focus.items.find(a=>a.id==='reply:r0');
        assert.equal(input.finishTask.id,target.id);
        assert.equal(input.finishTask.version,target.version);
        history.set(target.id,{resource:target.id,details:{choice:'done',version:target.version}});
        return route.fulfill({json:{revision:calls.length+1}});
      }
      if(input.action!=='focus')return route.abort();
      const {id,choice,version}=input;
      assert.equal(read().focus.items.find(x=>x.id===id).version,version);
      const details={version,choice,until:choice==='later'?'2026-12-14':''};
      history.set(id,{resource:id,details});
      return route.fulfill({json:{...details,revision:1+calls.length}});
    });
    const capture=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      if(process.env.BUSINESS_REVIEW_DIR)await page.screenshot({path:join(process.env.BUSINESS_REVIEW_DIR,name+'-'+width+'.png')});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow at '+width);
      assert.deepEqual(errors,[]);
    };
    const press=(action,id)=>page.locator(`[data-do="${action}"]${id?'[data-id="'+id+'"]':''}`).first().click();
    const pick=async id=>{await press('pick',id);await page.locator('.brief:visible').waitFor()};
    await page.goto('https://terranode.test/admin');
    await page.locator('.work-list button').first().waitFor();
    await page.locator('body[data-theme="'+colorScheme+'"]').waitFor();
    await page.locator('.mail-panel').waitFor();
    await capture('matched');
    assert.equal(await page.locator('.mail-days button').count(),7);
    const chart=page.locator('.week-chart');
    const colours=await chart.evaluate(el=>({
      title:getComputedStyle(el.querySelector('h2')).color,
      key:[...el.querySelectorAll('.week-key span')].map(n=>getComputedStyle(n,'::before').backgroundColor),
      bars:[...el.querySelector('.mail-bars').children].map(n=>getComputedStyle(n).backgroundColor)
    }));
    assert.ok(await chart.locator('.mail-days button > span:last-child').evaluateAll(labels=>labels.every(label=>
      label.offsetHeight<=18&&label.offsetWidth<=label.parentElement.clientWidth+1)), 'Day label overflow at '+width);
    assert.deepEqual(colours.key,colours.bars);
    assert.notEqual(colours.key[0],colours.key[1]);
    if(colorScheme==='light'){
      assert.equal(colours.title,colours.key[1]);
      assert.equal(colours.title,'rgb(38, 53, 47)');
    }else assert.equal(colours.title,'rgb(255, 249, 237)');
    await press('mailDay','2026-12-10');
    const selected=chart.locator('button[aria-pressed=true]');
    if(colorScheme==='light')assert.equal(await selected.evaluate(b=>getComputedStyle(b).color),colours.title);
    await capture('email-day');
    assert.equal(await page.locator('.exchange').count(),1);
    const exchange=page.locator('.exchange a').first(),reader=page.getByRole('dialog',{name:'Open email'});
    await exchange.click();
    const apple=reader.locator('[data-app=apple]');
    assert.equal(await apple.getAttribute('href'),'message://%3Cd1%2Bui%40mx.test%3E');
    await page.keyboard.press('Escape');
    await reader.waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Clear day'}).click();
    assert.equal(await page.locator('.exchange').count(),3);
    assert.match(await page.locator('.exchange a').first().getAttribute('href'),/only1/);
    // Exercise actual browser clicks without navigating or launching a mail client.
    await page.evaluate(()=>document.addEventListener('click',ev=>{
      if(ev.target.closest('.reader-dialog a,.reader-fallback a'))ev.preventDefault();
    },true));
    await exchange.click();
    const web=reader.locator('[data-app=gmail]');
    assert.equal(await web.getAttribute('href'),example.link);
    assert.equal(await apple.getAttribute('href'),'message://%3Cd0%2Bui%40mx.test%3E');
    await capture('mail-choice');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.mockCopy=text}}}));
    await reader.getByRole('button',{name:'Copy subject'}).click();
    assert.equal(await page.evaluate(()=>window.mockCopy),'Restaurant renovation & millwork');
    await reader.getByRole('checkbox').check();
    await apple.click();
    await reader.waitFor({state:'hidden'});
    assert.equal(await exchange.getAttribute('href'),'message://%3Cd0%2Bui%40mx.test%3E');
    assert.equal(await exchange.getAttribute('target'),null);
    assert.equal(await page.locator('.reader-fallback a').getAttribute('href'),example.link);
    assert.equal(await page.evaluate(()=>localStorage.getItem('tn-mail-reader')),'apple');
    await capture('mail-fallback');
    await page.locator('.reader-fallback button').first().click();
    assert.equal(await reader.getByRole('checkbox').isChecked(),true);
    await reader.getByRole('button',{name:'Close'}).click();
    await page.locator('.exchange a').nth(2).click();
    assert.equal(await apple.count(),0);
    await reader.getByText(/No Apple Mail link/).waitFor();
    await reader.getByRole('checkbox').check();
    await web.click();
    await reader.waitFor({state:'hidden'});
    assert.equal(await exchange.getAttribute('href'),example.link);
    assert.equal(await exchange.getAttribute('aria-haspopup'),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('tn-mail-reader')),'gmail');
    await pick('thread:auto-one');
    assert.equal(await page.locator('.brief [data-do=interact]').getAttribute('data-id'),'client:'+example.client);
    assert.equal(await page.locator('.brief [data-do=associate]').count(),0);
    await capture('auto-reply');
    if(width<=760)await press('focusBack');
    await page.locator('.work-list:visible').waitFor();
    await pick('follow:auto-two');
    assert.equal(await page.locator('.brief [data-do=interact]').getAttribute('data-id'),'client:'+checkIn.client);
    await capture('auto-due');
    if(width<=760)await press('focusBack');
    await page.locator('.work-list:visible').waitFor();
    automatic=false;await page.reload();
    await page.locator('.work-list button').first().waitFor();
    await capture('today');
    const tabs=page.getByRole('navigation',{name:'Operating Hub',exact:true});
    const checkTabs=async index=>{
      await page.evaluate(()=>document.fonts.ready);
      const children=tabs.locator(':scope > *');
      assert.equal(await children.count(),6);
      assert.equal(await children.evaluateAll(nodes=>nodes.findIndex(el=>el.matches('[aria-current=page],[aria-pressed=true]'))),index);
      assert.ok(await tabs.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.children].every(tab=>{
        const box=tab.getBoundingClientRect();
        return box.left>=0&&box.right<=innerWidth+1&&box.height>=44;
      })),'all six destinations fit '+width);
      assert.deepEqual(await tabs.locator('span').allTextContents(),['2','2','2','0']);
    };
    await checkTabs(0);
    const checkBreakpoints=async index=>{
      const original=page.viewportSize();
      for(const w of [375,621,760,761,901,991,1121,1211,1660]){
        await page.setViewportSize({width:w,height:800});
        await checkTabs(index);
        assert.ok(await tabs.evaluate(el=>[...el.children].every(tab=>tab.scrollWidth<=tab.clientWidth+1)), 'tab text fits at '+w);
      }
      await page.setViewportSize(original);
    };
    if(width===1366)await checkBreakpoints(0);
    assert.equal(new URL(page.url()).pathname,'/admin/outreach');
    assert.equal(await page.locator('[data-do=nav][data-id=Overview]').evaluate(el=>
      new Set([...el.parentNode.querySelectorAll('button')].map(b=>b.offsetTop)).size),1);
    assert.equal(await page.locator('[data-id=invoices] strong').innerText(),'$12,860');
    await press('metric','invoices');
    assert.match(await page.locator('.dash-panel a').first().getAttribute('href'),/open=project\..*#invoices$/);
    await capture('balances');
    await page.keyboard.press('Escape');
    await press('universal');
    await page.locator('#universal').fill('PRJ-0001');
    assert.equal(await page.locator('#matches a').count(),1);
    await page.locator('#universal').fill('hello2@example.com');
    assert.equal(await page.locator('#matches [data-do=open]').count(),1);
    await capture('find');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.brief').isVisible(),width>760);
    const borders=await page.locator('#bd>nav button').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).borderBottomColor));
    assert.notEqual(borders[0],borders[1]);
    await press('group','Reply');
    const list=page.locator('.work-list');
    assert.equal(await list.locator('[data-do=pick]').count(),2);
    assert.equal(await list.getByRole('link',{name:'Open email for Fieldstone Studio'}).getAttribute('href'),rows[0].link);
    assert.equal(await list.getByRole('link',{name:'Open Inquiry for Alder House'}).getAttribute('href'),'/admin/enquiries?request=q');
    await press('group','Follow');
    assert.equal(await list.locator('[data-do=pick]').count(),1);
    assert.match(await list.innerText(),/Linden Architects/);
    assert.match(await list.innerText(),/overdue/);
    await press('group','Recent');
    assert.equal(await list.locator('[data-do=pick]').count(),3);
    assert.doesNotMatch(await list.innerText(),/Draft only/);
    await capture('recent');
    await press('group','Today');
    await pick('reply:r0');
    assert.equal(await page.locator('.work-list').isVisible(),width>760);
    const brief=page.locator('.brief');
    assert.equal(await brief.locator('[data-do=interact]').getAttribute('data-id'),'contact:r0');
    await capture('reply');
    await press('log');
    const finish=page.getByRole('checkbox',{name:'Mark this reply handled'});
    assert.equal(await finish.isChecked(),false);
    await finish.check();
    await capture('log');
    await page.keyboard.press('Escape');
    await press('later');
    await page.locator('[data-do=group][data-id=Later] span').getByText('1',{exact:true}).waitFor();
    await press('group','Later');await pick('reply:r0');await press('reopen');
    await page.locator('.focus-empty').waitFor();
    await press('group','Today');await pick('inquiry:q');
    assert.equal(await page.locator('[data-do=prepare],[data-do=letterNew],[data-id=Drafts]').count(),0);
    await capture('inquiry');
    assert.equal(await brief.locator('a[href^="tel:"]').getAttribute('href'),'tel:4165550100');
    if(width<=760){await press('focusBack');await list.waitFor()}
    await press('group','Reply');
    await pick('reply:r0');
    await press('log');
    await page.locator('dialog [name=note]').fill('Test only, resolved by phone.');
    await finish.check();
    await page.locator('dialog [type=submit]').click();
    await list.waitFor();
    await list.locator('[data-id="reply:r0"]').waitFor({state:'detached'});
    assert.equal(await list.locator('[data-id="inquiry:q"]').count(),1);
    assert.deepEqual(calls,['focus','focus','log']);
    await press('group','Today');
    await press('nav','Relationships');
    await page.locator('.record').first().click();
    await capture('focus-contact');
    await press('nav','Opportunities');
    await capture('pipeline');
    await press('nav','Library');
    assert.equal(await page.locator('.team-contact a[href$=".vcf"]').count(),3);
    await capture('library');
    {
      await press('nav','Overview');
      await pick('schedule:'+project.id);
      assert.equal(await page.locator('.brief [data-do=done],.brief [data-do=later]').count(),0);
      assert.match(await page.locator('.brief a.primary').getAttribute('href'),/#schedule$/);
      await press('nav','Overview');
      await press('metric','invoices');
      await page.locator('.dash-panel a').first().click();
      await page.locator('#work').waitFor();
      await page.getByRole('heading',{name:'Invoices',exact:true}).first().waitFor();
      await page.goBack();
      await page.locator('.dash-figures').waitFor();
      await press('addMenu');
      await page.locator('.dash-panel a[href="/admin#new-project"]').click();
      await page.locator('dialog[open] form').waitFor();
      await page.keyboard.press('Escape');
      quiet=true;
      assert.equal((await page.locator('nav[aria-label="Operating Hub"] > *').first().textContent()).trim(),'Dashboard');
      const dash=page.locator('.hub-business');
      const box=await dash.boundingBox();
      assert.ok(box.width>40&&box.height>=44&&box.x>=0&&box.x+box.width<=width,'first tab visible');
      assert.ok(await page.locator('nav[aria-label="Operating Hub"]').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'all six tabs fit at '+width);
      await capture('hub-first');
      await dash.click();
      await page.locator('.dash-figures').waitFor();
      await page.getByText('Site walk',{exact:true}).waitFor();
      await capture('quiet');
      scheduled=true;
      await page.reload();
      const preview=page.locator('[data-do=upcoming]');
      await preview.waitFor();
      assert.match(await preview.innerText(),/Linden Architects/);
      assert.match(await preview.innerText(),/Next follow-up/);
      assert.equal(await page.locator('[data-id=Follow] span').innerText(),'0');
      await capture('upcoming');
      await preview.click();
      await brief.getByRole('heading',{name:'Upcoming follow-up'}).waitFor();
      assert.doesNotMatch(await brief.innerText(),/after 7 business days|overdue/i);
      await page.goBack();
      await preview.waitFor();
      await press('group','Follow');
      await preview.waitFor();
      await capture('nothing-due');
      scheduled=false;
      await press('group','Today');
      // The primary tabs and dashboard sections have separate history entries.
      const activeTab=id=>tabs.locator('[data-id="'+id+'"][aria-pressed=true]').waitFor();
      const openTab=async(hash,id,index)=>{
        await tabs.locator('a[href="/admin#'+hash+'"]').click();
        await activeTab(id);
        assert.equal(new URL(page.url()).hash,'#'+hash);
        await checkTabs(index);
        if(width<=900&&index<=3)assert.equal(await page.locator('.hub-index').isVisible(),true);
      };
      await press('nav','Library');
      await press('dashboard');
      await press('dashboard');
      await page.goBack();
      await page.locator('#bd>nav [data-id=Library][aria-pressed=true]').waitFor();
      await openTab('projects','project',1);
      if(width===1366)await checkBreakpoints(1);
      await tabs.locator('[data-id=client]').click();
      await activeTab('client');
      await tabs.locator('[data-id=vendor]').click();
      await activeTab('vendor');
      await page.goBack();await activeTab('client');
      await page.goForward();await activeTab('vendor');
      await page.reload();await activeTab('vendor');
      await tabs.locator('.hub-business').click();
      await page.locator('.dash-figures').waitFor();
      for(const args of [['client-portfolio','client',2],['vendor-portfolio','vendor',3],['forms','form',4],['private-administration','admin',5]]){
        await openTab(...args);
        await page.goBack();await page.locator('.dash-figures').waitFor();
        await checkTabs(0);
      }
      await page.goto('https://terranode.test/admin#operating-hub');
      await page.locator('.dash-figures').waitFor();
      await checkTabs(0);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,colorScheme,'dashboard, search, 125 fictional contacts, reminders, inquiry, Back, pipeline',preview?'and staging Team routes':'in production mode');
    await page.close();
  }
}finally{await browser.close()}
