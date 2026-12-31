// Only a synthetic origin is used. Every connection, including Google, is intercepted.
import assert from 'node:assert/strict';
import {pages} from '../project-template/backend/pages.mjs';
import {materials} from '../project-template/backend/outreach-catalog.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const built=await pages(false,true,true,true,'Production',false,{business:true,mail:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const link='https://mail.google.com/mail/#all/example';
try{
  for(const [width,colorScheme] of [[390,'dark'],[1440,'light']]){
    const page=await browser.newPage({viewport:{width,height:840},colorScheme,serviceWorkers:'block'});
    page.setDefaultTimeout(4500);
    const errors=[],saved=[],library=materials.map(m=>({...m,file:'sample-id-'+m.key,cached:true}));
    const email='demo@studio.test';
    const inbox={email:'owner@studio.test',configured:true,connected:true,fresh:true,saved:true,replies:0,
      rows:[{id:'test',title:'Studio',link,editable:true,last_event:'Draft only'}]};
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),path=new URL(req.url()).pathname;
      const asset=built.assets.get(path);
      if(asset)return route.fulfill({contentType:asset.type,body:Buffer.from(asset.bytes)});
      if(path==='/admin/outreach.js')return route.fulfill({contentType:'text/javascript',body:built.scripts.outreach});
      if(path!=='/admin/outreach')return route.abort();
      if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:built.outreach});
      const data=req.postDataJSON();
      if(data.action==='read')return route.fulfill({json:{inbox,library,prepared:true,leads:[],deals:[],inquiries:[{id:'i',name:'Test',email}]}});
      if(data.action==='mail.inbox')return route.fulfill({json:{rows:[{id:'inquiry',sender:email,to:email,subject:'Re: A new shop',date:12345678,link}]}});
      if(data.action==='mail.files')return route.fulfill({json:{files:[{id:'sample-file',source:'drive',name:'Layout.pdf',version:'4',size:500}]}});
      if(data.action==='mail.target')return route.fulfill({json:{version:'existing',to:email,subject:'Original',files:[{name:'Original.pdf',size:500}]}});
      if(data.action==='mail.open')return route.fulfill({json:{version:'v1',text:'Hi',files:[{name:'Original.pdf',source:'gmail',index:0,size:500}]}});
      if(['mail.save','mail.compose','mail.attach'].includes(data.action)){
        if(data.files.some(f=>f.source==='device'))assert.equal(req.headers()['x-tn-files'],'1');
        saved.push(data);return route.fulfill({json:{link}});
      }
      errors.push(data.action);return route.abort();
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    const click=name=>button(name).click();
    const fill=(field,text)=>page.locator('dialog [name='+field+']').fill(text);
    const check=async()=>{
      assert.ok(await page.evaluate(()=>[document.documentElement,document.querySelector('dialog')].every(el=>el.scrollWidth<=el.clientWidth+1)));
    };
    const done=async()=>{await page.getByText('Saved in Gmail',{exact:true}).waitFor();await click('Close')};
    await page.goto('https://terranode.test/admin/outreach#Library');
    await page.getByText('Use in draft',{exact:true}).first().waitFor();
    assert.equal(await page.getByRole('link',{name:/Open in Drive/}).count(),materials.length);
    await button('Use in draft').first().click();
    await fill('to',email);await fill('subject','Shop');await fill('text','See attached plans.');
    await click('Google Drive');await page.getByRole('button',{name:/Layout.pdf/}).click();
    await page.locator('dialog [type=file]').setInputFiles({name:'Note.txt',mimeType:'text/plain',buffer:Buffer.from('hello')});
    await page.locator('.draft-drop').evaluate(zone=>{
      const x=new DataTransfer();x.items.add(new File(['%PDF-demo'],'Dropped.pdf',{type:'application/pdf'}));
      zone.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:x}));
    });
    await click('Remove Note.txt');await check();
    await click('Save Gmail draft');await done();
    assert.deepEqual(saved[0].files.map(f=>f.source),['library','drive','device']);
    assert.equal(Buffer.from(saved[0].files[2].data,'base64').toString(),'%PDF-demo');
    await click('More');await page.locator('dialog').getByRole('button',{name:'Gmail'}).click();
    await click('Reply to inquiry');await click('Search inbox');await click('Reply');
    assert.equal(await page.locator('dialog input[name=to]').inputValue(),email);
    assert.ok(!await page.locator('dialog input[name=to]').isEditable());
    await fill('text','Welcome');await page.locator('dialog').getByRole('button',{name:'Library'}).click();
    await page.getByLabel('Find attachment').fill('Design');
    await page.locator('.draft-list button').first().click();
    await check();await click('Save Gmail draft');await done();
    assert.equal(saved[1].reply,'inquiry');
    await click('Private copy');
    await page.locator('dialog [type=file]').setInputFiles({name:'Caption.txt',mimeType:'text/plain',buffer:Buffer.from('Caption')});
    await click('Save private copy');await done();
    assert.equal(saved[2].action,'mail.save');assert.ok(!saved[2].to);
    assert.deepEqual(saved[2].files.map(f=>f.source),['gmail','device']);
    await click('Add files');
    assert.ok(await button('Add to Gmail draft').isDisabled());
    await page.locator('dialog').getByRole('button',{name:'Library'}).click();
    await page.locator('.draft-list button').first().click();
    await check();await click('Add to Gmail draft');await done();
    assert.equal(saved[3].action,'mail.attach');
    assert.equal(saved[3].files.length,1);
    assert.equal(saved[3].version,'existing');assert.equal(saved[3].text,undefined);
    await click('More');await page.locator('dialog').getByRole('button',{name:'Reports'}).click();await click('Draft email');
    assert.equal(await page.locator('dialog input[name=to]').inputValue(),email);
    await check();await click('Close');
    assert.deepEqual(errors,[]);
    await page.close();console.log('PASS',width,colorScheme,'Library, Drive, file picker, drops, replies, private copies and website inquiries');
  }
}finally{await browser.close()}
