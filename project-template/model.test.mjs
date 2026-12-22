import test from 'node:test';
import {adjustTask,daysBetween,duration,projectRange,rangeFor} from './calendar.mjs';
import {materialOrder,materials,removeTask} from './orders.mjs';
import assert from 'node:assert/strict';
import { blankLine, blankProject, decideRevision, editItem, moveLine, price, saveRevision, proposal, quantityFromDimensions, totals } from './model.mjs';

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

test('moves change the draft quote grouping and order without changing money or saved quotes',()=>{
  const p=blankProject();
  const item=(name,cat)=>({...blankLine(cat),name,qty:2,rates:[10,5,0,0,0]});
  const a={...item('Oak',0),supplier:'Sawmill',detail:'Hide price',actual:[15,12,'','','']};
  const b=item('Trim',7),c=item('Doors',7);
  p.lines=[a,b,c];
  const original=proposal(p);
  p.quotes.push(original);
  const next=moveLine(p.lines,a.id,{cat:7,anchor:b.id,after:true});
  assert.equal(p.lines[0].cat,0);
  assert.deepEqual(next,[b,{...a,cat:7},c]);
  p.lines=next;
  const draft=proposal(p);
  assert.deepEqual(draft.groups[0].items.map(l=>l.name),['Trim','Oak','Doors']);
  assert.equal(draft.groups[0].items[1].amount,null);
  assert.equal(draft.total,original.total);
  assert.equal(totals(p).actual,2700);
  assert.equal(p.quotes[0].groups[0].items[0].name,'Oak');
  assert.equal(p.quotes[0].groups.length,2);
});

test('move rows up, down, to a heading and to an empty category, retaining hidden items',()=>{
  const [a,b,c]=[blankLine(),blankLine(),blankLine()];
  const hidden={...blankLine(),scope:'Extended',quote:false};
  const other=blankLine(8);
  const rows=[a,other,b,hidden,c];
  assert.deepEqual(moveLine(rows,c.id,{cat:0,anchor:a.id}),[c,a,other,b,hidden]);
  assert.deepEqual(moveLine(rows,a.id,{cat:0,anchor:b.id,after:true}),[other,b,a,hidden,c]);
  assert.deepEqual(moveLine(rows,other.id,{cat:0}),[a,b,hidden,c,{...other,cat:0}]);
  assert.deepEqual(moveLine(rows,a.id,{cat:22}),[other,b,hidden,c,{...a,cat:22}]);
  for(const drop of [{cat:0,anchor:a.id},{cat:0,anchor:b.id},{cat:8,anchor:b.id},{cat:-1},{cat:99}]){
    assert.equal(moveLine(rows,a.id,drop),rows);
  }
  assert.equal(moveLine(rows,c.id,{cat:0}),rows);
  assert.equal(moveLine(rows,'missing',{cat:1}),rows);
});

test('review saves an independent client copy and only supersedes the same scope',()=>{
  const p={...blankProject(),code:'0248',client:'Test client',terms:'Original note'};
  p.lines=[{...blankLine(),name:'Oak',rates:[25,0,0,0,0],supplier:'Private vendor'}];
  const first=proposal(p);
  assert.equal(saveRevision(p,first),true);
  assert.equal(saveRevision(p,first),false);
  first.groups[0].items[0].name='Mutated';
  p.option='Extended';
  saveRevision(p,proposal(p));
  p.option='Base';
  p.validity=30;
  p.terms='Revised scope';
  p.lines[0].qty=3;
  saveRevision(p,proposal(p));
  const [next,other,old]=p.quotes;
  assert.equal(next.ref,'TN-0248-Q1-R02');
  assert.deepEqual(p.quotes.map(q=>q.status),['Pending','Pending','Superseded']);
  assert.equal(old.validity,7);
  assert.equal(old.terms,'Original note');
  assert.equal(old.groups[0].items[0].name,'Oak');
  assert.doesNotMatch(JSON.stringify(old),/Private vendor|rates|markup/);
  assert.equal(next.sales,old.sales*3);
  assert.equal(next.terms,'Revised scope');
  assert.equal(decideRevision(p,old.ref,'Accepted'),false);
  assert.equal(decideRevision(p,next.ref,'Accepted'),true);
  assert.equal(other.status,'Superseded');
  assert.equal(next.decidedBy,'Test client');
  assert.equal(decideRevision(p,next.ref,'Declined'),false);
  assert.equal(saveRevision(p,proposal(p)),false);
});

test('declining one option leaves the other reviewable and empty quotes cannot be saved',()=>{
  const p=blankProject();
  assert.equal(saveRevision(p,proposal(p)),false);
  p.lines=[{...blankLine(),fixed:300}];
  saveRevision(p,proposal(p));
  p.option='Extended';
  saveRevision(p,proposal(p));
  assert.equal(decideRevision(p,'missing','Accepted'),false);
  assert.equal(decideRevision(p,p.quotes[0].ref,'Declined'),true);
  assert.deepEqual(p.quotes.map(q=>q.status),['Declined','Pending']);
  assert.equal(decideRevision(p,p.quotes[1].ref,'Accepted'),true);
});


test('calendar moves keep duration across daylight saving, leap days and years',()=>{
  const task={start:'2026-03-06',end:'2026-03-10',name:'Finish work'};
  assert.equal(duration(task),5);
  assert.deepEqual(adjustTask(task,'move',3),{start:'2026-03-09',end:'2026-03-13'});
  assert.deepEqual(adjustTask(task,'move',-7),{start:'2026-02-27',end:'2026-03-03'});
  assert.equal(duration(adjustTask({start:'2024-02-28',end:'2024-03-01'},'move',1)),3);
  assert.equal(adjustTask({start:'2026-12-30',end:'2026-12-31'},'move',2).start,'2027-01-01');
  assert.equal(task.start,'2026-03-06');
});

test('each handle adjusts only its date and clamps to one day',()=>{
  const task={start:'2026-01-11',end:'2026-01-16'};
  assert.deepEqual(adjustTask(task,'start',-4),{...task,start:'2026-01-07'});
  assert.deepEqual(adjustTask(task,'end',3),{...task,end:'2026-01-19'});
  assert.deepEqual(adjustTask(task,'start',80),{...task,start:task.end});
  assert.deepEqual(adjustTask(task,'end',-9),{...task,end:task.start});
  assert.equal(duration(adjustTask(task,'end',-2)),4);
  assert.equal(duration(adjustTask(task,'start',3)),3);
});

test('fit includes the entire project and zoom has a seven-day minimum',()=>{
  const range=projectRange([{start:'2027-01-03',end:'2027-01-14'},{start:'2026-11-28',end:'2026-12-03'}]);
  assert.ok(range.start<'2026-11-28');
  assert.ok(daysBetween(range.start,'2027-01-14')<range.days);
  assert.equal(range.days%7,0);
  assert.deepEqual(rangeFor(rangeFor(range,'prev'),'next'),range);
  assert.equal(rangeFor({...range,days:7},'in').days,7);
});

test('linking to a task follows its start, retains the last need on removal, and leaves manual dates alone',()=>{
  const p=blankProject();
  const task={id:'finish',start:'2027-01-05',end:'2027-01-12'};
  p.tasks=[task];
  p.lines=[{...blankLine(),taskId:task.id,need:'2026-12-15',lead:'10'},
    {...blankLine(),need:'2026-12-25',lead:'0'}];
  const orders=()=>materials(totals(p).lines,p.tasks);
  assert.equal(orders()[0].orderBy,'2026-12-26');
  Object.assign(task,adjustTask(task,'move',3));
  assert.equal(orders()[0].orderBy,'2026-12-29');
  assert.equal(orders()[1].need,'2026-12-25');
  removeTask(p,task.id);
  assert.equal(p.lines[0].taskId,'');
  assert.equal(p.lines[0].need,'2027-01-08');
  assert.equal(orders()[0].orderBy,'2026-12-29');
});

test('order dates distinguish unknown lead time from same-day supply and use the relevant deadline',()=>{
  const item={...blankLine(),need:'2027-03-16'};
  const status=patch=>materialOrder({...item,...patch},[],'2027-03-12');
  assert.equal(status({}).orderBy,'');
  assert.equal(status({lead:0}).orderBy,item.need);
  assert.equal(status({lead:4}).due,true);
  assert.equal(status({lead:5,order:'Ordered'}).due,false);
  assert.equal(status({lead:5,need:'2027-03-11',order:'Ordered'}).due,true);
  assert.equal(status({lead:5,need:'2027-03-11',order:'Received'}).due,false);
});
