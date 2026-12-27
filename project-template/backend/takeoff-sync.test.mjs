import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankProject,blankLine,categories,quoteOptions,totals,moveLine,keepPriceOrder} from '../model.mjs';
import {masterData,workbookTabs} from './master-workbook.mjs';
import {linkRows,readMovement,direction,rowRequests,otherEdits,acceptPositions,prepareTakeoff} from './takeoff-sync.mjs';

function setup(){
  const lines=[0,0,3,3,8].map((c,i)=>({...blankLine(c),name:'Duplicate label',qty:i+1,rates:[0.33,1.5,0,0,0]}));
  const p={...blankProject(),clientId:'client',client:'Sample',name:'Project',code:'TEST',optionPrices:{Base:75.99},lines};
  const ctx=masterData({projects:[p],entries:[]},p.id);
  const {schema,tabs}=workbookTabs(ctx,1,{get:()=>({file_id:'folder'})});
  schema.sync=linkRows(ctx,42);
  const snapshot=readMovement(schema,schema.movement.positions,{});
  return {p:ctx.p,schema,snapshot,tabs};
}

test('all destinations including empty and final groups preserve line identity, ordering and all four prices',()=>{
  const {p,schema,snapshot}=setup();
  const prices=job=>quoteOptions.map(option=>totals({...job,option}).lines.map(l=>[l.id,l.sell]).sort());
  const offset=schema.movement.first-1;
  for(const item of p.lines)for(const [cat] of categories.entries()){
    const rows=moveLine(p.lines,item.id,{cat});
    const hub={...p,lines:keepPriceOrder(p.lines,rows)};
    const grid=[...snapshot.tokens];
    for(const {moveDimension:{source,destinationIndex}} of rowRequests(schema,grid,hub)){
      const [row]=grid.splice(source.startIndex-offset,1);
      assert.match(row,/^row\./);
      grid.splice(destinationIndex-offset-(source.startIndex<destinationIndex?1:0),0,row);
    }
    const positions={};
    grid.forEach((key,i)=>{if(!key.startsWith('heading.'))positions[key]=i+offset+1});
    const moved=readMovement(schema,positions,{['category.'+p.lines.indexOf(item)]:categories[cat]});
    assert.equal(direction(schema.sync,moved,hub,[]),rows===p.lines?'unchanged':'matched');
    const returned=acceptPositions(p,moved.visible);
    assert.deepEqual(prices(returned),prices(p));
    const edits=otherEdits(returned,schema.sync,{...moved,pending:{'receipt.1':'test','display.1':'Exclude item','dim.1.2':'3','order.1.lead':'7'}});
    const i=returned.lines.findIndex(l=>l.id===p.lines[1].id);
    assert.deepEqual(edits,{['receipt.'+i]:'test',['display.'+i]:'Exclude item',['dim.'+i+'.2']:'3',['order.'+i+'.lead']:'7'});
  }
});

test('rejects partial moves, missing or repeated identities and stale pricing',()=>{
  const {p,schema,snapshot}=setup();
  assert.throws(()=>readMovement(schema,schema.movement.positions,{'category.0':categories[8]}),{status:412});
  assert.throws(()=>acceptPositions(p,snapshot.visible.slice(1)),{status:412});
  assert.throws(()=>acceptPositions(p,[...snapshot.visible,snapshot.visible[0]]),{status:412});
  const hub={...p,markup:p.markup+3};
  assert.equal(direction(schema.sync,snapshot,hub,[]),'replace');
  assert.throws(()=>direction(schema.sync,{...snapshot,pending:{'line.0.4':'100'}},hub,[]),{status:412});
});

test('compact Takeoff keeps essential fields and draft totals visible and groups only the detail columns',async()=>{
  const {tabs}=setup(),tab=tabs[2];
  const groups=[],writes=[];
  const sheets=async(id,path,commands)=>{
    if(!commands)return {sheets:[{properties:{title:tab.sheet,sheetId:44,gridProperties:{columnGroupControlAfter:!writes.length}},columnGroups:groups}]};
    writes.push(commands);
    for(const {updateDimensionGroup:r} of commands)if(r)groups.push(r.dimensionGroup);
  };
  assert.equal(await prepareTakeoff(sheets,'private'),44);
  await prepareTakeoff(sheets,'private');
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0][0].updateSheetProperties,{
    properties:{sheetId:44,gridProperties:{columnGroupControlAfter:false}},fields:'gridProperties.columnGroupControlAfter'
  });
  assert.deepEqual(groups.map(g=>[g.range.startIndex,g.range.endIndex,g.collapsed]),[[8,13,true],[16,23,true]]);
  const visible=tab.columns.filter((c,i)=>i<8||i>=13&&i<=15);
  assert.ok(visible.reduce((n,c)=>n+c.width,0)*7<=1220);
  assert.equal(tab.data[3][1].value,'Move to');
  assert.match(tab.data[2][14].formula,/F4:F7/);
  assert.ok(tabs.every(t=>t.data.every(r=>r.length<=t.columns.length)));
});
