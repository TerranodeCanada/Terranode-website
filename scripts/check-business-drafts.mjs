// Synthetic browser requests only. Exercise real HTML, scripts, storage and
// review in memory. No credentials, remote mailbox or outbound transport.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {pages} from '../project-template/backend/pages.mjs';
import {migrate} from '../project-template/backend/database.mjs';
import {localAuth,seed} from '../project-template/backend/test-data.mjs';
import {readCRM} from '../project-template/backend/outreach.mjs';
import {businessMail} from '../project-template/backend/business-mail.mjs';
import {signatureImages,identities} from '../project-template/backend/letter.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const staging=await pages(false,true,true,true,'Staging');
const production=await pages(false,true,true,true,'Production',false,{business:true,mail:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const db=new PGlite();
const owner=localAuth.local({audience:'owner'},{});
const grant={access:async()=>({token:'mock'}),sender:async()=>({subject:owner.subject,version:'sample'})};
const env={OPERATIONS_MODE:'admin-staging',DRIVE_ENCRYPTION_KEY:'local fixture only'.repeat(3)};
const mockDraft={id:'r-123abc',message:{id:'abc0123456789def',threadId:'abc0123456789def',labelIds:['DRAFT'],
  internalDate:String(Date.now()),payload:{mimeType:'text/plain',headers:[{name:'Subject',value:'Waterfront renovation'},
    {name:'From',value:identities[2].email},{name:'To',value:'studio@example.com'}],body:{data:Buffer.from('Hello studio').toString('base64url')}}}};
const drive={search:async()=>[{source:'drive',name:'Drawings.pdf',id:'demo-unit-file',size:11,version:'1'}],
  download:async item=>({name:item.name,bytes:Buffer.from('%PDF-1.4\nDemo')})};
const mockMail=mode=>businessMail(db,null,'https://terranode.test',{...env,OPERATIONS_MODE:mode},grant,async(url,opts)=>{
  assert.equal(opts.method,'GET');
  return {ok:true,json:async()=>url.includes('/drafts?')?{drafts:[{id:mockDraft.id}]}:mockDraft};
});
try{
  await migrate(db);await seed(db);
  for(const [width,height,colorScheme] of [[1366,768,'light'],[390,844,'dark'],[320,720,'light'],[768,1024,'light'],[1280,800,'dark']]){
    const liveMode=width===390||width===1366;
    const site=liveMode?production:staging;
    const mail=mockMail(liveMode?'admin-production':'admin-staging');
    const emptyView=liveMode?'[data-do=letterGmail].primary':'[data-do=letterSample]';
    const review=async()=>{
      await command('inspect');
      if(liveMode){
        await page.getByText('Live delivery is turned off.',{exact:true}).waitFor();
        assert.equal(await page.locator('[data-cmd=deliver]').count(),0);
      }else{
        await wait('[data-cmd=deliver]');
        assert.equal(await page.locator('[data-cmd=deliver]').innerText(),'Simulate send');
      }
    };
    const page=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
    page.setDefaultTimeout(4600);
    const errors=[];
    page.on('pageerror',err=>{console.error(err);errors.push(err.message)});
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),path=url.pathname;
      if(url.hostname!=='terranode.test'){errors.push('Unexpected external call');return route.abort()}
      const asset=site.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      const image=path.match(/^\/admin\/outreach\/(\w+)\.png$/);
      if(image&&signatureImages.has(image[1]))return route.fulfill({contentType:'image/png',body:signatureImages.get(image[1])});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:site.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:site.outreach});
      const cmd=req.postDataJSON();
      if(cmd.action==='read'){
        const data=await db.transaction(tx=>readCRM(tx,owner));
        data.inbox={letters:true,configured:true,connected:true,email:owner.email,saved:true,renewed:true,rows:[]};
        return route.fulfill({json:data});
      }
      if(!/^mail\.(draft(List|Open|Gmail|Import|Save|Remove|Review|Simulate)|files)$/.test(cmd.action)){
        errors.push(cmd.action);return route.abort()
      }
      try{return route.fulfill({json:await mail.handle(owner,'',cmd,{drive})})}
      catch(err){console.error(err.message);errors.push(err.message);return route.fulfill({status:400,json:{error:err.message}})}
    });
    const check=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      if(process.env.BUSINESS_REVIEW_DIR)await page.screenshot({path:join(process.env.BUSINESS_REVIEW_DIR,name+'-'+width+'.png')});
      const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],.letter-desk,.draft,.letter-card,.letter-tools')]
        .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.tagName+'.'+el.className+' '+el.scrollWidth+'/'+el.clientWidth));
      assert.deepEqual(overflow,[],name+' overflow at '+width+': '+overflow);
      assert.deepEqual(errors,[]);
    };
    const action=name=>page.locator('[data-do="'+name+'"]:visible').first().click();
    const command=name=>page.locator('dialog [data-cmd="'+name+'"]:visible').first().click();
    const field=name=>page.locator('dialog [name="'+name+'"]');
    const wait=selector=>page.locator(selector).first().waitFor();
    await page.goto('https://terranode.test/admin/outreach');
    await page.locator('nav [data-id="Drafts"]').click();
    await wait(emptyView);
    await check('drafts');
    await action('letterNew');
    await wait('dialog [name=from]');
    await command('inspect');
    assert.equal((await db.query('SELECT * FROM bd_letters')).rows.length,0);
    assert.equal(await field('from').inputValue(),identities[0].email);
    for(const sender of identities){
      await field('from').selectOption(sender.email);
      assert.equal(await field('signature').inputValue(),sender.key);
      assert.equal(await page.locator('#letter-people [data-email="'+sender.email+'"]').count(),1);
    }
    await field('from').selectOption(identities[1].email);
    await page.getByRole('button',{name:'Choose recipient'}).click();
    await wait('#letter-people [role=option]');
    await check('recipients');
    await page.locator('#letter-people [data-email="'+identities[2].email+'"]').click();
    assert.equal(await field('to').inputValue(),identities[2].email);
    await field('to').fill(identities[1].name);
    await field('to').press('ArrowDown');await field('to').press('Enter');
    assert.equal(await field('to').inputValue(),identities[1].email);
    await field('to').fill('studio@example.com');
    await field('subject').fill('King Street studio · site visit');
    await field('text').fill('Hi Robin,\n\nWould Tuesday morning work for a walk-through? We can review the drawings together and confirm the next steps.\n\nThanks,');
    await check('letter');
    await field('signature').selectOption('none');
    assert.ok(await page.locator('dialog [data-cmd=signature]').isDisabled());
    await field('signature').selectOption('info');
    await command('signature');
    await page.waitForFunction(()=>[...document.querySelectorAll('.letter-card img')].length>=3&&[...document.querySelectorAll('.letter-card img')].every(i=>i.naturalWidth));
    await check('signature');
    await command('signature');
    await field('signature').selectOption(identities[1].key);
    await command('library');await wait('[data-cmd=deck]');await command('library');
    await command('drive');await command('remote');await command('drive');
    await page.locator('dialog input[type=file]').setInputFiles({name:'Site plan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\nSample')});
    await wait('.draft-files div:nth-child(2)');
    await check('attachments');
    await review();
    await check('review');
    await command('revise');
    assert.equal(await field('signature').inputValue(),identities[1].key);
    await field('subject').fill('King Street studio · updated visit');
    await page.locator('dialog button[type=submit]').click();
    await wait('[data-do=letterOpen]');
    await check('saved');
    await action('letterOpen');
    await wait('dialog [name=subject]');
    assert.match(await field('subject').inputValue(),/updated/);
    assert.equal(await page.locator('.draft-files [data-cmd=remove]').count(),2);
    await review();
    if(!liveMode){
      await command('deliver');
      await page.getByText('Practice complete',{exact:true}).waitFor();
    }
    await command('revise');
    page.once('dialog',d=>d.accept());await command('removeLetter');
    await wait(emptyView);
    await action('letterGmail');await action('letterImport');
    await wait('dialog [name=from]');
    assert.equal(await field('from').inputValue(),identities[2].email);
    assert.equal(await field('text').inputValue(),'Hello studio');
    await command('close');
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width+'px '+colorScheme+(liveMode?' · production review only':' · staging')+' · sender, signature, attachments, draft and Gmail copy passed');
  }
}finally{await browser.close();await db.close()}
