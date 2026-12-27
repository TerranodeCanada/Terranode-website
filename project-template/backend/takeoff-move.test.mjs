import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {moveTemplate,syncMaster} from './master-sync.mjs';
import {workbookTabs,masterData} from './master-workbook.mjs';
import {blankProject} from '../model.mjs';

const source=readFileSync(new URL('./takeoff-move.gs',import.meta.url),'utf8');
function fire(from,target,options={}){
  const rows=[[],[],[],['','Move to','Client quote'],['Site prep'],['Line A','Use heading'],['Line B','Use heading'],
    ['Concrete'],['Line C','Use heading'],['Additional work'],['','Use heading'],['Custom'],
    ['  Category reference','  Drag only item rows.'],['Use heading'],['Site prep','5'],['Concrete','8'],['Additional work','10'],['Custom','12']];
  const moved=[];
  const sheet={
    getName:()=>options.sheet||'Takeoff, Rates & Costing',
    getLastRow:()=>rows.length,
    getRange:(r,c)=>({
      r,getSheet:()=>sheet,getColumn:()=>c,getRow:()=>r,getNumColumns:()=>1,getNumRows:()=>1,
      getDisplayValues:()=>rows.map(([a='',b='',c=''])=>[a,b,c]),getValue:()=>rows[r-1][c-1],setValue:v=>{rows[r-1][c-1]=v},activate(){}
    }),
    moveRows:({r},at)=>{
      const [row]=rows.splice(r-1,1);
      rows.splice(at-1-(r<at?1:0),0,row);
      moved.push([r,at]);
    }
  };
  rows[from-1][1]=options.changed||target;
  const ctx={SpreadsheetApp:{flush(){}},LockService:{getDocumentLock:()=>({tryLock:()=>true,releaseLock(){}})}};
  runInNewContext(source,ctx);
  ctx.onEdit({range:sheet.getRange(from,options.column||2),value:target});
  return {rows,moved};
}

test('Move to physically follows headings in both directions, inserts before starters and resets the picker',()=>{
  for(const [from,category,index,name] of [[6,'Concrete',8,'Line A'],[9,'Site prep',7,'Line C'],
    [6,'Additional work',9,'Line A'],[6,'Custom',11,'Line A'],[11,'Site prep',7,'']]){
    const {rows,moved}=fire(from,category);
    assert.equal(moved.length,1);
    assert.deepEqual(rows[index],[name,'Use heading']);
  }
  for(const opts of [{column:3},{sheet:'Payments'},{changed:'Other'}])assert.deepEqual(fire(6,'Concrete',opts).moved,[]);
  assert.deepEqual(fire(6,'Missing').moved,[]);
  const same=fire(6,'Site prep');
  assert.deepEqual(same.moved,[]);
  assert.equal(same.rows[5][1],'Use heading');
});

test('private automation is copied before import and never replaces a saved project or a template',async()=>{
  const p={...blankProject(),name:'Pilot',client:'Test',clientId:'buyer',code:'TEMP'};
  const data={projects:[p],entries:[]},saved={get:k=>({file_id:k})};
  const {schema}=workbookTabs(masterData(data,p.id),1,saved);
  const tsv=schema.rows.map(r=>r.join('\t')).join('\n');
  let template,copy,ready=false;
  const writes=[],db={transaction:fn=>fn({query:async(q,v)=>{writes.push(v);return {rows:[{}]}}})};
  const create=(id,info)=>({shared:false,ownedByMe:true,trashed:false,version:'1',id,...info});
  const request=async(path,init={},upload)=>{
    const url=new URL(path,'https://example.invalid/');
    if(!init.method&&url.searchParams.has('q')){
      const q=url.searchParams.get('q');
      return {files:[copy,template].filter(f=>f&&q.includes(f.appProperties.tn))};
    }
    if(url.pathname.endsWith('/export'))return path.includes(template.id)?
      'Heading\nPurpose\nSetup\nAutomatic moves\t'+(ready?'Ready':'Off'):tsv;
    if(!init.method)return copy;
    if(upload){
      const meta=JSON.parse(init.body.toString('latin1').split('\r\n\r\n')[1].split('\r\n')[0]);
      if(init.method==='POST')return template=create('template-001',meta);
      assert.equal(init.method,'PATCH');
      assert.equal(url.pathname,'/files/the-new-copy');
      return copy={...copy,...meta,version:'2'};
    }
    assert.equal(url.pathname,'/files/template-001/copy');
    return copy=create('the-new-copy',{mimeType:template.mimeType,...JSON.parse(init.body)});
  };
  assert.equal(await moveTemplate(request,'private-ops'),null);
  assert.equal(await moveTemplate(request,'private-ops'),null);
  ready=true;
  const active=await moveTemplate(request,'private-ops');
  await syncMaster(db,request,saved,data,{project:p.id,edition:0},active);
  assert.equal(writes[0][2],copy.id);
  assert.equal(JSON.parse(writes[0][3]).instantMoves,true);
  assert.equal(template.version,'1');
  template.shared=true;
  await assert.rejects(moveTemplate(request,'private-ops'),{status:412});
});
