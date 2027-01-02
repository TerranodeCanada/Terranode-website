// Isolated UI checks. No real account, Gmail or network access.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pages} from '../project-template/backend/pages.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const site=await pages(false,true,true,true,'Production',false,{business:true,mail:true});
const at='2026-12-12T15:40:00Z';
const data={hubCounts:{project:2,client:4,vendor:2,form:1},revision:1,prepared:true,days:7,
  leads:[{id:'r',name:'Cedar Studio',role:'Designer',email:'alex@example.com',people:[],status:'New',stage:'Researched'}],
  clients:['Riverside Coffee','North House','Lakefront Design & Construction Partners Inc.','Harbour House'].map((name,i)=>({id:'c'+i,name,email:i===3?'':'studio'+i+'@example.com'})),
  projects:[{name:'Queen Street café',code:'TN-047',client:'c0',id:'job'}],events:[],deals:[],library:[],inquiries:[],
  inbox:{connected:true,configured:true,renewed:at,rows:[]}};
const email=(n,title,direction)=>({id:'m'+n,readerId:'<profile-'+n+'@mx.test>',source:'Gmail',direction,title,at:new Date(Date.parse(at)-n*39e5).toISOString(),href:'https://mail.google.com/mail/u/?authuser=info%40terranode.ca#all/abc123456789'});
try{
  for(const [width,height,colorScheme] of [[1366,768,'light'],[390,844,'dark'],[320,690,'light'],[768,900,'dark'],[1440,900,'dark']]){
    const page=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
    page.setDefaultTimeout(4800);
    const errors=[],calls=[];
    const delayed=Promise.withResolvers(),started=Promise.withResolvers();
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url()),path=u.pathname;
      if(u.hostname!=='terranode.test'){errors.push('unexpected network');return route.abort()}
      const asset=site.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:site.outreach});
      const b=req.postDataJSON();
      if(b.action==='read')return route.fulfill({json:data});
      if(b.action==='interactions')return route.fulfill({json:{entries:[{source:'Team',title:'Site call',detail:'Meet at the entrance for the walkthrough.',at:'2026-12-12T14:21:00Z'},
        {source:'Project chat',title:'Queen Street café',direction:'in',at:'2026-12-10T11:12:00Z',href:'/admin/enquiries?request=q'}]}});
      if(b.action!=='mail.interactions'){errors.push(b.action);return route.abort()}
      calls.push(b);
      if(b.id==='r')return route.fulfill({status:502,json:{error:'Unavailable'}});
      if(b.id==='c1'){
        started.resolve();await delayed.promise;
        return route.fulfill({json:{entries:[email(1,'Another client','in')],checked:at}});
      }
      if(b.cursor)return route.fulfill({json:{entries:[email(3,'Earlier discussion','out')],checked:at}});
      return route.fulfill({json:{entries:[email(0,'Re: Cabinet finish samples','in'),email(2,'Cabinet finish samples','out')],more:'next',checked:at}});
    });
    const press=(key,id)=>page.locator('[data-do="'+key+'"]'+(id?'[data-id="'+id+'"]':'')).first().click();
    const fit=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#bd>nav,.feed-shell,.feed-shell article,.feed-line,.feed-stats')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className||n.tagName)),[]);
    await page.goto('https://terranode.test/admin/outreach#Drafts');
    await page.locator('#person-search').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(calls.length,0);
    assert.equal(await page.locator('template[data-signature], [data-id=Drafts], [data-do=letterNew], [data-do=compose]').count(),0);
    await fit();
    await page.locator('#person-search').fill('queen street');
    assert.equal(await page.locator('.feed-people button').count(),1);
    await press('interact','client:c0');
    await page.locator('.feed-stats').waitFor();
    await fit();
    assert.equal(calls.length,1);
    assert.equal(new URL(page.url()).search,'?client=c0');
    assert.equal(await page.locator('.feed-line').count(),4);
    assert.equal(await page.locator('.feed-line').first().getAttribute('target'),'_blank');
    if(process.env.TN_SHOTS)await page.screenshot({path:join(process.env.TN_SHOTS,'interactions-'+width+'.png')});
    await press('feedFilter','Gmail');assert.equal(await page.locator('.feed-line').count(),2);
    await page.locator('.feed-line').first().click();
    const dialog=page.getByRole('dialog',{name:'Open email'});
    assert.match(await dialog.locator('[data-app=apple]').getAttribute('href'),/^message:\/\/%3Cprofile-/);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await press('feedMore');await page.getByText('Earlier discussion').waitFor();
    await press('feedFilter','Hub');assert.equal(await page.locator('.feed-line').count(),2);
    assert.equal(calls.length,2);
    await page.goBack();
    assert.equal(await page.locator('#person-search').inputValue(),'queen street');
    await page.locator('#person-search').fill('');
    await press('interact','contact:r');
    await page.getByText('Email history unavailable.',{exact:false}).waitFor();
    await page.getByText('Site call').waitFor();
    await fit();
    if(width<=760)await press('people');else await page.goBack();
    await press('interact','client:c2');
    await page.locator('.feed-stats').waitFor();
    await fit();
    await page.goBack();
    await press('interact','client:c1');
    await started.promise;
    await page.goBack();
    const before=calls.length;
    await press('interact','client:c3');
    await page.getByText('Add an external email',{exact:false}).waitFor();
    const done=page.waitForResponse(r=>r.request().postDataJSON()?.id==='c1'&&r.request().postDataJSON()?.action==='mail.interactions');
    delayed.resolve();
    await (await done).finished();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.equal(await page.getByText('Another client').count(),0);
    assert.equal(calls.length,before);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,colorScheme,'read only, fit, search, history, paging, disconnected, no email, Back');
    await page.close();
  }
}finally{await browser.close()}
