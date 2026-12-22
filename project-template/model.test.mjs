import test from 'node:test';
import assert from 'node:assert/strict';
import { blankLine, blankProject, editItem, price, proposal, quantityFromDimensions, totals } from './model.mjs';

test('single equipment line reproduces the workbook sample including HST',()=>{
  const p=blankProject();
  p.lines=[{...blankLine(), rates:[0,0,500,0,0]}];
  const {cost,profit,sales,tax,total}=totals(p);
  assert.deepEqual({cost,profit,sales,tax,total},{cost:50000,profit:5000,sales:55000,tax:7150,total:62150});
});

test('waste and pack rounding only affect material, including for a measured item',()=>{
  const qty=quantityFromDimensions(['2','1.25','3.4','']);
  assert.equal(qty,8.5);
  const line={...blankLine(),qty,rates:[10,4,2,1,1],waste:10,pack:4};
  const result=price(line,10);
  assert.equal(result.planned,12);
  assert.deepEqual(result.costs,[12000,3400,1700,850,850]);
  assert.equal(result.sell,20680);
  assert.equal(price({...line,supply:'Client'},10).cost,6800);
  assert.equal(price({...line,fixed:'99.95'},10).sell,9995);
});

test('each rate rounds before addition and exact packs do not get an extra pack',()=>{
  const line={...blankLine(),qty:'0.5',rates:[1.01,1.01,0,0,0]};
  assert.equal(price(line,0).cost,102);
  assert.equal(price({...line,qty:'1.2',waste:'25',pack:'0.3'},10).planned,1.5);
});

test('quotes exclude internal fields and preserve their original price and audience',()=>{
  const p=blankProject();
  const item=props=>({...blankLine(),rates:[100,0,0,0,0],receipt:'INTERNAL',...props});
  p.lines=[item({name:'Shown'}),item({name:'Bundled',detail:'Hide line'}),
    item({name:'Unpriced',detail:'Hide price'}),item({name:'Excluded',quote:false}),
    item({name:'Upgrade',scope:'Extended'})];
  const q=proposal(p);
  assert.equal(q.sales,33000);
  assert.equal(q.groups[0].items[1].amount,null);
  assert.doesNotMatch(JSON.stringify(q),/INTERNAL|rates|Bundled|Excluded|Upgrade/);
  p.quotes.push(q);
  p.lines[0].name='Changed';
  p.markup=25;
  assert.equal(q.groups[0].items[0].name,'Shown');
  assert.equal(q.groups[0].items[0].amount,11000);
  assert.match(proposal(p).ref,/Q1-R02$/);
  p.option='Extended';
  assert.match(proposal(p).ref,/Q2-R01$/);
  assert.equal(proposal(p).sales,50000);
});

test('zero is recorded, unreported lines are excluded from matched variance',()=>{
  const p=blankProject();
  p.lines=[200,100,50].map(cost=>({...blankLine(),rates:[cost,0,0,0,0]}));
  p.lines[0].actual[1]=0;
  p.lines[2].actual[1]='60';
  const {actual,variance,recorded}=totals(p);
  assert.equal(recorded.length,2);
  assert.equal(actual,6000);
  assert.equal(variance,-19000);
});

test('inline display choices only remove revenue when the line is excluded',()=>{
  const p=blankProject();
  const line={...blankLine(),name:'Oak panels',qty:5,rates:[20,0,0,0,0]};
  for(const [mode,count,amount] of [['Show price',1,11000],['Hide price',1,null],['Hide line',0],['Exclude',0]]){
    p.lines=[editItem(line,'display',mode)];
    const quote=proposal(p);
    const items=quote.groups.flatMap(g=>g.items);
    assert.equal(items.length,count);
    assert.equal(items[0]?.amount,amount);
    assert.equal(quote.sales,mode==='Exclude'?0:11000);
    assert.equal(totals(p).cost,10000);
  }
});

test('inline takeoff changes recalculate automatically unless a fixed price is set',()=>{
  const p=blankProject();
  const original={...blankLine(),dimensions:[2,3],qty:6,rates:[10,'','','','']};
  const fixed=editItem(original,'fixed','195.75');
  const resized=editItem(fixed,'qty','8');
  const updated=editItem(resized,'rate1','6');
  const priceNow=line=>proposal({...p,lines:[line]}).sales;
  assert.deepEqual(updated.dimensions,[]);
  assert.equal(priceNow(updated),19575);
  assert.equal(priceNow(editItem(updated,'fixed','')),14080);
  assert.equal(priceNow(original),6600);
  assert.throws(()=>editItem(original,'rate0',''),/rate/);
});
