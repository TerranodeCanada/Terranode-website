import test from 'node:test';
import {displayChoices,displaySetting,quoteDisplay} from './quote-display.mjs';
import {paymentSchedule} from './model.mjs';

test('workbook milestones reconcile cents and reject partial allocations',()=>{
  assert.deepEqual(paymentSchedule(100003).map(r=>r.amount),[20001,25001,25001,25001,4999]);
  assert.deepEqual(paymentSchedule(100,[{label:'Start',share:33.33},{label:'Finish',share:66.67}]).map(r=>r.amount),[33,67]);
  for(const plan of [[],null,[{label:'',share:100}],[{label:'Deposit',share:99.99}],[{label:'Start',share:100.001}]])
    assert.throws(()=>paymentSchedule(100,plan),/100%/);
});
import {adjustTask,daysBetween,duration,projectRange,rangeFor} from './calendar.mjs';
import {materialOrder,materials,removeTask} from './orders.mjs';
import {billing,initialDraft,invoiceDraft,saveInvoice,balance,recordPayment,readAmount} from './billing.mjs';
import {sample,invoiceSample,vendorSample} from './sample.mjs';
import {vendorDirectory,vendorProjects,vendorInvoice} from './vendor-data.mjs';
import {clientProject,clientProgress} from './client-data.mjs';
import {hubSample,sampleEntries,portfolioExample,accessExample} from './hub-sample.mjs';
import {directory,accessRecord,portalViews,updateAccess,endGrants,changeAddress} from './access-data.mjs';
import {portfolioData,matchesRecord,addRecord,driveFile} from './portfolio-data.mjs';
import {vendorPortfolio,vendorTotals,openInvoices,recordVendorEntry} from './vendor-portfolio-data.mjs';
import {draftEntry,linkDraft,prefill,possibleMatches,submitEntry,reviewEntry,validateEntry,recordExpense,setSiteSummary,inScope} from './intake-data.mjs';
import {reconcileContacts,saveContact,saveProject,archiveProject,linkedJobs,nextCode,projectSummary,contactSummary,hubMatches} from './hub-data.mjs';
import assert from 'node:assert/strict';
import { blankLine, blankProject, compareCosts, decideRevision, editActual, editItem, iso, moveLine, keepPriceOrder, price, projectEdits, saveRevision, shift, proposal, quantityFromDimensions, totals } from './model.mjs';

test('settings trim text and compare project IDs without changing the current project',()=>{
  const p=sample();
  const projects=[p,{...blankProject(),code:'PRJ-0999'}];
  const fields={...p,name:'  '+p.name+' ',code:' prj-0248 ',markup:'20.00',cover:'0'};
  assert.deepEqual(projectEdits(fields,projects,p).changed,[]);
  assert.deepEqual(projectEdits(fields,projects,p).errors,{});
  assert.match(projectEdits(fields,projects).errors.code,/already in use/);
  assert.match(projectEdits({...fields,code:'Prj-0999'},projects,p).errors.code,/already in use/);
  const edit=projectEdits({...fields,id:'another',code:' new_1-a ',cover:'2',phase:'Complete',client:' Jo '},projects,p);
  assert.deepEqual(edit.errors,{});
  assert.equal(edit.values.id,undefined);
  assert.equal(edit.values.code,'NEW_1-A');
  assert.equal(edit.values.client,'Jo');
  assert.equal(edit.values.cover,2);
  assert.equal(p.code,'PRJ-0248');
});

test('settings reject missing, invalid and out of range fields without rejecting zero rates',()=>{
  const p=sample();
  for(const [key,invalid] of Object.entries({
    name:[' '],site:[''],client:['\n'],code:['','a/b','no spaces','a'.repeat(27)],
    markup:['','-1','0.001','500.01'],tax:['','foo',101],validity:['',0,1.5,366],
    phase:['Other'],option:['Custom'],cover:[-1,3,'']
  })){
    for(const value of invalid)assert.ok(projectEdits({...p,[key]:value},[p],p).errors[key],key+' '+value);
  }
  for(const [markup,tax,validity] of [[0,0,1],[500,100,365],[22.25,9.75,28]]){
    assert.deepEqual(projectEdits({...p,markup,tax,validity},[p],p).errors,{});
  }
});

test('working quote follows settings while accepted terms, invoices and payments stay intact',()=>{
  const p=invoiceSample();
  const previous=structuredClone(p);
  const edit=projectEdits({...p,code:'abc',name:'New name',option:'Extended',markup:'25',tax:'0',terms:'New terms',validity:'60'},[p],p);
  const draft={...p,...edit.values};
  const quote=proposal(draft);
  assert.deepEqual(p,previous);
  assert.equal(quote.ref,'TN-ABC-Q2-R01');
  assert.equal(quote.total,totals(draft).sales);
  assert.equal(quote.tax,0);
  assert.equal(quote.validity,60);
  assert.equal(quote.terms,'New terms');
  assert.equal(totals(draft).lines.length,totals(p).lines.length+1);
  Object.assign(p,edit.values);
  assert.deepEqual(proposal(p),quote);
  assert.equal(p.id,previous.id);
  assert.deepEqual(p.quotes,previous.quotes);
  assert.deepEqual(p.invoices,previous.invoices);
  assert.deepEqual(billing(p).quote,previous.quotes[0]);
  assert.equal(billing(p).outstanding,billing(previous).outstanding);
});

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

test('Takeoff AX and AE keep measured precision through material and net rate calculations',()=>{
  const l={...blankLine(),qty:10,dimensions:['','1.78','5.618',''],pack:10,rates:[10,500,0,0,0]};
  assert.equal(quantityFromDimensions(l.dimensions),10.00004);
  const {qty,planned,packs,costs}=price(l,10);
  assert.deepEqual([qty,planned,packs,costs],[10.00004,20,2,[20000,500002,0,0,0]]);
  const p={...blankProject(),lines:[l]};
  assert.equal(proposal(p).groups[0].items[0].qty,10.00004);
  assert.equal(price(editItem(l,'qty','10'),10).packs,1);
  assert.deepEqual(editItem(l,'qty','10').dimensions,[]);
  assert.throws(()=>editItem(l,'qty','10.00004'),/four decimal/);
  assert.equal(price({...l,pack:'',rates:[10,0,0,0,0]},10).planned,10.00004);
  assert.equal(quantityFromDimensions(['','','','']),'');
  assert.equal(quantityFromDimensions(['1.0001','1.0001','1.0001','1.0001']),'1.0004000600040001');
});

test('pack ratio rounds to nine decimal places before rounding up',()=>{
  const l={...blankLine(),qty:'9.7378',waste:'2.6926',pack:10,rates:[10,0,0,0,0]};
  assert.deepEqual([price(l,10).packs,price(l,10).sell],[1,11000]);
  const exact={...l,qty:1,waste:0,dimensions:['1.0001','1.0001'],pack:1};
  assert.equal(price(exact,0).packs,2);
  assert.equal(price({...l,dimensions:['1.78','5.618'],waste:0},10).sell,22000);
  assert.equal(price({...l,supply:'Client'},10).cost,0);
});

test('option prices reserve fixed charges, allocate by cost and exclude the correct share after allocation',()=>{
  const p=blankProject();
  const item=(amount,props)=>({...blankLine(),rates:[amount,0,0,0,0],...props});
  p.lines=[item(100),item(300,{scope:'Base'}),item(115,{fixed:'100'}),item(100,{scope:'Extended'})];
  p.optionPrices={Base:1000,Extended:520.01};
  const all=totals(p);
  assert.deepEqual(all.lines.map(l=>l.sell),[22500,67500,10000]);
  assert.equal(all.total,113000);
  p.lines[1].quote=false;
  const t=totals(p);
  assert.deepEqual([t.estimateSales,t.sales,t.tax,t.profit,t.quoteProfit],[100000,32500,4225,48500,-19000]);
  const draft=proposal(p);
  assert.equal(draft.groups[0].amount,32500);
  assert.ok(saveRevision(p,draft));
  p.option='Extended';
  assert.deepEqual(totals(p).lines.map(l=>l.sell),[21001,10000,21000]);
  assert.equal(proposal(p).sales,52001);
  p.optionPrices.Extended='';
  assert.equal(totals(p).sales,32000);
  assert.equal(p.quotes[0].sales,32500);
  assert.equal(p.lines[0].fixed,'');
});

test('allocation follows original order across reordering, including hidden and zero-value lines',()=>{
  const p={...blankProject(),optionPrices:{Base:'100.00'}};
  const [a,b,c]=p.lines=['Tile','Glass','Trim'].map(name=>({...blankLine(),name,rates:[1,0,0,0,0]}));
  b.quote=false;
  assert.deepEqual(totals(p).lines.map(l=>l.sell),[3333,3334,3333]);
  p.lines=keepPriceOrder(p.lines,moveLine(p.lines,b.id,{cat:6}));
  assert.deepEqual(totals(p).lines.map(l=>l.sell),[3333,3333,3334]);
  assert.equal(proposal(p).sales,6666);
  p.lines.push({...blankLine(),rates:[0,0,0,0,0]});
  p.lines=keepPriceOrder(p.lines,moveLine(p.lines,c.id,{cat:0,anchor:a.id}));
  assert.deepEqual(totals(p).lines.map(l=>l.sell),[3333,3333,3334,0]);
  assert.equal(proposal(p).sales,6666);
});

test('an unallocatable price cannot produce a quote or invoice preview and never falls back to markup',()=>{
  const p={...blankProject(),optionPrices:{Base:100},lines:[{...blankLine(),fixed:125}]};
  for(const target of [100,126]){
    p.optionPrices.Base=target;
    const t=totals(p);
    assert.ok(t.pricingError);
    assert.deepEqual([t.sales,t.total,t.lines[0].sell],[null,null,null]);
    assert.equal(saveRevision(p,proposal(p)),false);
    assert.equal(initialDraft(p,billing(p)).amount,'0.00');
  }
  p.optionPrices.Base=125;
  assert.equal(totals(p).sales,12500);
  p.lines[0].fixed=0;
  p.optionPrices.Base=0;
  assert.equal(totals(p).sales,0);
  for(const bad of [true,-1,'123.456',Infinity,{},'12.3x']) {
    p.optionPrices.Base=bad;
    assert.throws(()=>totals(p),/Enter a price/);
  }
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

test('cumulative actuals replace one cost type and never alter the estimate or client price',()=>{
  const p=sample();
  const original=proposal(p);
  const before=totals(p);
  const l=p.lines[0];
  const patch=editActual(l,0,' $1,350.25 ');
  assert.equal(l.actual[0],1270);
  assert.equal(patch.actualCost,740025);
  l.actual=patch.actual;
  assert.equal(totals(p).variance,before.variance+8025);
  l.actual=editActual(l,0,'1350').actual;
  assert.equal(totals(p).lines[0].actualCost,740000);
  assert.deepEqual(proposal(p),original);
  assert.deepEqual(totals(p).breakdown,before.breakdown);
  assert.equal(totals(p).actual,before.actual+8000);
});

test('matching uses the estimate for logged items in scope and restores the original comparison after clearing',()=>{
  const p=sample();
  const before=totals(p);
  const l=p.lines[6];
  const cost=before.lines[6].cost;
  l.actual=editActual(l,1,'0').actual;
  assert.equal(totals(p).matched,before.matched+cost);
  assert.equal(totals(p).variance,before.variance-cost);
  l.actual=editActual(l,1,'').actual;
  assert.deepEqual(totals(p),before);
  p.lines.at(-1).actual[0]='100';
  assert.equal(totals(p).actual,before.actual);
  p.option='Extended';
  const extended=totals(p);
  assert.equal(extended.actual,before.actual+10000);
  const group=compareCosts(extended.lines.filter(row=>row.cat===0));
  assert.equal(group.actual,1825000);
  assert.equal(group.matched,1835000);
  assert.equal(group.variance,-10000);
});

test('Actual Costs I8 rounds each line once and invalid entries leave the previous cost intact',()=>{
  const l=blankLine();
  l.actual=editActual(l,1,'.005').actual;
  l.actual=editActual(l,2,'0.0050').actual;
  for(const input of ['-5','9,01','5.12345','1e3','ten','1,000,000.01','$']){
    assert.throws(()=>editActual(l,1,input));
  }
  assert.equal(price(l,20).actualCost,1);
  assert.equal(editActual(l,1,'').actualCost,1);
  l.actual=['.001','.001','.001','.001','.0009'];
  assert.deepEqual([price(l,0).logged,price(l,0).actualCost],[true,0]);
  assert.equal(editActual(l,4,'.001').actualCost,1);
  const rows=[l,{...l,id:'second',actual:['.0049','','','','']}];
  assert.equal(totals({...blankProject(),lines:rows}).actual,0);
  for(const row of rows)row.actual=['.005','','','',''];
  assert.equal(totals({...blankProject(),lines:rows}).actual,2);
  l.actual=['1234.5649','0.0001',0,'',''];
  assert.equal(price(l,0).actualCost,123457);
});

test('a decision fixes the planning option while the working quote can still switch either way',()=>{
  for(const [chosen,preview] of [['Base','Extended'],['Extended','Base']]){
    const p=blankProject();
    const row=(scope,rate,amount)=>({...blankLine(),name:scope,scope,rates:[rate,0,0,0,0],actual:[amount,'','','','']});
    const shared={...row('Both',25,0),quote:false};
    const planned={...row(chosen,10,'19.995'),dimensions:[1.78,5.618],pack:10};
    const other=row(preview,80,'75.005');
    p.lines=[shared,planned,other];
    p.option=chosen;
    const q=proposal(p);
    assert.ok(saveRevision(p,q));
    p.option=preview;
    const working=proposal(p);
    const before=totals(p);
    assert.deepEqual([before.plan.option,before.actual],[preview,7501]);
    const declined=structuredClone(p);
    assert.ok(decideRevision(declined,q.ref,'Declined'));
    assert.deepEqual(totals(declined).plan,before.plan);
    assert.ok(decideRevision(p,q.ref,'Accepted'));
    const t=totals(p);
    assert.deepEqual([p.option,t.plan.option,t.cost,t.plan.cost],[preview,chosen,10500,22500]);
    assert.deepEqual(t.plan.lines.map(l=>l.id),[shared.id,planned.id]);
    assert.deepEqual(materials(t.plan.lines,p.tasks).map(l=>l.planned),[1,20]);
    assert.deepEqual([t.actual,t.matched,t.variance,t.recorded.length],[2000,22500,-20500,2]);
    assert.deepEqual(t.plan.unmatched.map(l=>[l.id,l.actualCost]),[[other.id,7501]]);
    assert.deepEqual(proposal(p),working);
    assert.equal(billing(p).quote.sales,q.sales);
    assert.equal(other.actual[0],'75.005');
    p.option=chosen;
    assert.equal(totals(p).actual,2000);
  }
});

test('an empty accepted option never falls through to the preview or loses unmatched spending',()=>{
  const p=invoiceSample();
  p.lines=[{...blankLine(),scope:'Extended',rates:[3,0,0,0,0],actual:[0,'','','','']}];
  p.option='Extended';
  const t=totals(p);
  assert.deepEqual([t.plan.option,t.plan.lines,t.plan.cost,t.recorded,t.actual],['Base',[],0,[],0]);
  assert.equal(t.plan.unmatched[0].actualCost,0);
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

test('the client quote selector separates what is shown from what is charged',()=>{
  const p=blankProject();
  const line={...blankLine(),name:'Demo',qty:1,rates:[0,0,0,600,0]};
  const choices=displayChoices(false,'$660.00');
  assert.equal(choices.length,4);
  assert.equal(displayChoices(false,'$660.00',true)[0][1],'Show each price · $660.00 in total');
  for(const [index,[key,text]] of choices.entries()){
    const l=editItem(line,'display',key);
    p.lines=[l];
    const amount=totals(p).sales;
    const expected=index===3?'$0.00':'$660.00';
    const view=quoteDisplay(l,false,'$660.00');
    assert.equal(view.label,['Item + price','Item only','Category only','Excluded'][index]);
    assert.equal(view.price,expected+(index===0?' shown':' in total'));
    assert.ok(text.includes(expected));
    assert.equal(amount,index===3?0:66000);
    assert.equal(totals(p).total,index===3?0:74580);
    assert.equal(view.visible,key);
  }
  p.summaryOnly=true;
  const short=displayChoices(true,'$660.00');
  assert.deepEqual(short.map(([key])=>key),['Hide price','Hide line','Exclude']);
  const display=quoteDisplay(line,true,'$660.00');
  assert.equal(display.visible,'Hide price');
  assert.equal(display.price,'$660.00 in total');
  assert.equal(displaySetting(display.visible,line,true),'Show price');
  assert.equal(displaySetting(display.visible,line,false),'Hide price');
  assert.equal(quoteDisplay(line,false,'').price,'Check price');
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

function invoiceProject() {
  const p={...blankProject(),code:'0248',client:'Parker',name:'Sample'};
  p.lines=[{...blankLine(),fixed:'1000.04',supplier:'Private vendor'}];
  return p;
}

function approve(p) {
  saveRevision(p,proposal(p));
  decideRevision(p,p.quotes[0].ref,'Accepted');
}

test('draft numbers, amounts and tax follow the quote and can only be saved after acceptance',()=>{
  const p=invoiceProject();
  const account=billing(p);
  const fields=initialDraft(p,account);
  const {bill}=invoiceDraft(account,fields);
  assert.equal(bill.ref,'INV-0248-001');
  assert.equal(bill.sales,20001);
  assert.equal(bill.tax,2600);
  assert.equal(bill.total,22601);
  assert.equal(saveInvoice(p,bill),false);
  saveRevision(p,proposal(p));
  p.tax=3;
  p.lines[0].fixed=10;
  assert.equal(billing(p).quote.sales,100004);
  assert.equal(saveInvoice(p,bill),false);
  decideRevision(p,bill.quote,'Accepted');
  p.option='Extended';
  assert.equal(saveInvoice(p,{...bill,sales:1}),false);
  assert.equal(saveInvoice(p,bill),true);
  assert.equal(saveInvoice(p,bill),false);
  assert.equal(billing(p).left,80003);
  assert.equal(billing(p).outstanding,22601);
  assert.equal(billing(p).ref,'INV-0248-002');
  bill.label='Changed after review';
  assert.equal(p.invoices[0].taxRate,13);
  assert.doesNotMatch(JSON.stringify(p.invoices),/Changed after review|Private vendor|markup|rates/);
});

test('drafts keep their own revision and require a milestone, valid date and cent amount within the unbilled balance',()=>{
  const p=invoiceProject();
  const first=billing(p);
  const fields={...initialDraft(p,first),amount:'105.25',label:'Kitchen'};
  p.invoiceDrafts={Base:fields};
  assert.deepEqual(initialDraft(p,first),fields);
  approve(p);
  const account=billing(p);
  const invoice=patch=>invoiceDraft(account,{...fields,...patch});
  for(const amount of ['','0','-1','0.009','1e2','NaN','1000.05'])assert.equal(invoice({amount}).field,'amount');
  for(const due of ['','incorrect','2030-02-31',shift(iso(),-1)])assert.equal(invoice({due}).field,'due');
  assert.equal(invoice({label:'  '}).field,'label');
  const reviewed=invoice({}).bill;
  fields.label='Changed';
  assert.equal(saveInvoice(p,reviewed),false);
  fields.amount='1000.04';
  assert.equal(saveInvoice(p,invoice({}).bill),true);
  assert.equal(p.invoices[0].total,113005);
  assert.equal(p.invoiceDrafts.Base,undefined);
  assert.equal(billing(p).left,0);
  assert.equal(saveInvoice(p,invoiceDraft(billing(p),{...fields,amount:'0.01'}).bill),false);
  assert.notEqual(initialDraft({invoiceDrafts:{Base:fields}},{...account,quote:{...account.quote,ref:'R02'}}).label,fields.label);
});

test('partial and final payments are counted once, keep their history and cannot exceed the balance',()=>{
  const p=invoiceProject();
  approve(p);
  const a=billing(p);
  saveInvoice(p,invoiceDraft(a,initialDraft(p,a)).bill);
  const i=p.invoices[0];
  const receipt={id:'a',amount:readAmount('10.02'),date:iso()};
  for(const amount of [0,-1,0.5,i.total+1,null])assert.equal(recordPayment(i,{...receipt,amount}),false);
  for(const delta of [-1,1])assert.equal(recordPayment(i,{...receipt,date:shift(iso(),delta)}),false);
  assert.equal(recordPayment(i,receipt),true);
  assert.equal(recordPayment(i,receipt),false);
  assert.equal(i.status,'Part paid');
  assert.equal(balance(i),21599);
  assert.equal(billing(p).paid,1002);
  assert.equal(recordPayment(i,{...receipt,id:'b',amount:balance(i)}),true);
  assert.equal(i.status,'Paid');
  assert.equal(i.paid,iso());
  assert.equal(i.payments.length,2);
  assert.equal(billing(p).outstanding,0);
  assert.equal(billing(p).paid,i.total);
  assert.equal(billing(p).left,80003);
  assert.equal(recordPayment(i,{...receipt,id:'c'}),false);
  delete i.payments;
  assert.equal(balance(i),0,'older paid invoices have no payment array');
});

test('the invoice walkthrough is isolated from the initial editable project',()=>{
  const p=invoiceSample();
  assert.equal(billing(p).outstanding,1286000);
  assert.deepEqual(p.invoices.map(i=>i.status),['Part paid','Paid']);
  assert.equal(sample().quotes.length,0);
  assert.equal(sample().invoices.length,0);
});

test('client data includes saved copies without private project, trade, pricing or payment fields',()=>{
  const p=invoiceSample();
  const note='INTERNAL ONLY';
  p.terms=note;
  p.tasks[0].owner=note;
  p.lines[0].receipt=note;
  p.invoiceDrafts={Base:{label:note}};
  p.quotes[0].groups[0].items[0].rates=[note];
  p.quotes[0].savedBy=note;
  p.invoices[0].payments[0].recordedBy=note;
  p.quotes.push({status:'Draft',terms:note});
  p.invoices.push({status:'Draft',label:note});
  const c=clientProject(p);
  assert.doesNotMatch(JSON.stringify(c),/INTERNAL ONLY|Northshore Supply|markup|activity|actualCost|supplier|recordedBy/);
  assert.equal(c.quotes.length,1);
  assert.equal(c.invoices.length,2);
  assert.equal(c.quotes[0].terms,p.quotes[0].terms);
  assert.equal(c.quotes[0].groups[0].items[0].amount,p.quotes[0].groups[0].items[0].amount);
  assert.deepEqual(Object.keys(c.tasks[0]),['name','start','end','status']);
  c.quotes[0].groups[0].items[0].name='Changed';
  assert.notEqual(p.quotes[0].groups[0].items[0].name,'Changed');
});

test('clients see due invoices first, partial balances and paid totals without double counting',()=>{
  const p=invoiceSample();
  p.invoices.reverse();
  const c=clientProject(p);
  assert.deepEqual(c.invoices.map(i=>i.status),['Part paid','Paid']);
  assert.deepEqual([c.due,c.paid],[1286000,3290500]);
  assert.equal(c.due,billing(p).outstanding);
  assert.equal(c.paid,billing(p).paid);
  assert.equal(p.invoices[0].status,'Paid');
  p.invoices.push({...p.invoices[1],ref:'new',due:shift(iso(),-1),payments:[],status:'Unpaid'});
  assert.equal(clientProject(p).invoices[0].ref,'new');
});

test('only saved quotes are shown, with client decisions ahead of older revisions',()=>{
  const p=sample();
  assert.deepEqual(clientProject(p).quotes,[]);
  p.lines[0].detail='Hide line';
  p.lines[1].detail='Hide price';
  saveRevision(p,proposal(p));
  saveRevision(p,proposal(p));
  p.quotes.reverse();
  const c=clientProject(p);
  assert.deepEqual(c.quotes.map(q=>q.status),['Pending','Superseded']);
  assert.deepEqual(c.quotes[0].groups[0].items.map(i=>i.amount),[null]);
  assert.equal(c.quotes[0].total,p.quotes[1].total);
});

test('client progress counts completed tasks and keeps active and upcoming dates in view',()=>{
  const p=sample();
  p.tasks.reverse();
  const tasks=clientProject(p).tasks;
  const plan=clientProgress(tasks);
  assert.deepEqual([plan.done,plan.count,plan.percent],[3,6,50]);
  assert.deepEqual(plan.focus,[tasks[3],tasks[4]]);
  assert.equal(plan.start,tasks[0].start);
  assert.equal(plan.finish,tasks[5].end);
  assert.equal(clientProgress([]).percent,null);
  assert.equal(clientProgress(tasks.slice(0,3)).percent,100);
  const long=clientProgress([...Array(220).fill(tasks[0]),...tasks.slice(3)]);
  assert.equal(long.percent,99);
  assert.equal(long.shown.length,6);
  assert.ok(long.shown.includes(tasks[3]));
  assert.deepEqual(long.focus,[tasks[3],tasks[4]]);
});

test('vendor projects require an active assignment by ID, independent of company name or task ownership',()=>{
  const {projects,vendorId}=vendorSample();
  const [a,b,c]=projects;
  const hidden=sample();
  hidden.tasks[0].owner=a.vendors[0].name;
  hidden.lines[0].supplier=a.vendors[0].name;
  hidden.vendors=[{...a.vendors[0],id:'other'}];
  projects.push(hidden);
  assert.deepEqual(vendorProjects(projects,vendorId).map(p=>p.code),[a.code,b.code,c.code]);
  assert.equal(vendorDirectory(projects).length,2);
  for(const id of [null,undefined,'','unknown',a.vendors[0].name])assert.deepEqual(vendorProjects(projects,id),[]);
  a.vendors[0].active=false;
  delete c.vendors[0].active;
  assert.deepEqual(vendorProjects(projects,vendorId).map(p=>p.code),[b.code]);
  assert.equal(a.vendors[0].invoices.length,3);
  assert.equal(vendorProjects([sample()],vendorId).length,0);
});

test('each side sees only its own records including nested payment fields',()=>{
  const p=invoiceSample(),{projects,vendorId}=vendorSample();
  const [a]=projects[0].vendors;
  a.taskIds=[p.tasks[2].id];
  p.vendors=[a,{...a,id:'other',name:'SECRET competitor',scope:'SECRET bid'}];
  p.tasks[2].owner='SECRET owner';
  p.tasks[2].note='SECRET staff note';
  a.invoices[1].payments[0].recordedBy='SECRET administrator';
  a.invoices[0].cost='SECRET margin';
  a.invoices.push({status:'Draft',label:'SECRET draft'});
  const [v]=vendorProjects([p],vendorId);
  assert.equal(v.tasks.length,1);
  assert.equal(v.invoices.length,3);
  assert.doesNotMatch(JSON.stringify(v),/SECRET|Parker|client|terms|markup|recorded|activity|supplier|Northshore|INV-PRJ|TN-PRJ|Site preparation/);
  assert.doesNotMatch(JSON.stringify(clientProject(p)),/Northline|SECRET|NM-104|north driveway/);
  v.invoices[0].payments[0].amount=1;
  assert.equal(a.invoices[1].payments[0].amount,500000);
});

test('assigned work follows live dates, is chronological and drops removed tasks',()=>{
  const {projects,vendorId}=vendorSample();
  const [p]=projects;
  const v=p.vendors[0],t=p.tasks[4];
  v.taskIds=[t.id,p.tasks[0].id,'missing'];
  t.start=t.end=shift(iso(),-50);
  t.status='Complete';
  const [job]=vendorProjects([p],vendorId);
  assert.deepEqual(job.tasks[0],{name:t.name,start:t.start,end:t.end,status:t.status});
  assert.equal(job.tasks.length,2);
  removeTask(p,t.id);
  assert.ok(!v.taskIds.includes(t.id));
  assert.equal(vendorProjects([p],vendorId)[0].tasks.length,1);
  v.taskIds=[];
  assert.deepEqual(vendorProjects([p],vendorId)[0].tasks,[]);
});

test('vendor balances are project-specific, use invoice totals and put the next amount due first',()=>{
  const {projects,vendorId}=vendorSample();
  const [a,b,c]=vendorProjects(projects,vendorId);
  assert.deepEqual(a.invoices.map(x=>x.status),['Part paid','Unpaid','Paid']);
  assert.deepEqual([a.due,a.paid,b.due,b.paid,c.due,c.paid],[585000,780000,0,0,0,675000]);
  assert.equal(balance(a.invoices[0]),340000);
  const v=projects[0].vendors[0];
  const bill=v.invoices.find(i=>i.ref==='NM-104');
  const payment={amount:340000,date:iso(),id:'final'};
  assert.ok(recordPayment(bill,payment));
  assert.ok(!recordPayment(bill,payment));
  const [after]=vendorProjects(projects,vendorId);
  assert.deepEqual([after.due,after.paid],[245000,1120000]);
  assert.equal(after.invoices[0].ref,'NM-108');
  assert.deepEqual(projects[0].invoices,[]);
});

test('recording a vendor invoice checks dates, cents and duplicate numbers within the assignment',()=>{
  const v={invoices:[]};
  const fields={ref:'  INV 1 ',label:'  Hardware ',amount:'105.37',date:shift(iso(),-31),due:shift(iso(),-1)};
  const {bill}=vendorInvoice(v,fields);
  assert.deepEqual([bill.ref,bill.label,bill.total,bill.status],['INV 1','Hardware',10537,'Unpaid']);
  for(const patch of [{date:shift(iso(),1)},{date:'2026-02-30'},{due:shift(iso(),-33)},{amount:'-3'},{amount:'0'},{amount:'1.333'},{ref:' '},{label:''}])
    assert.ok(vendorInvoice(v,{...fields,...patch}).error);
  v.invoices.push(bill);
  assert.ok(vendorInvoice(v,{...fields,ref:'inv 1'}).error);
  assert.ok(vendorInvoice({invoices:[]},fields).bill);
});

test('Hub migration preserves separate clients with the same name and explicit vendor identities',()=>{
  const {projects,vendorId}=vendorSample(),contacts=[];
  projects.forEach(p=>p.client='Lee');
  reconcileContacts(projects,contacts);
  const ids=projects.map(p=>p.clientId);
  reconcileContacts(projects,contacts);
  assert.equal(new Set(ids).size,projects.length);
  assert.deepEqual(projects.map(p=>p.clientId),ids);
  assert.equal(contacts.length,projects.length+1);
  assert.deepEqual(linkedJobs(projects,contacts.find(c=>c.id===vendorId)),projects);
  assert.deepEqual(linkedJobs(projects,contacts.find(c=>c.id===ids[1])),[projects[1]]);
});

test('creating a job with an email never overwrites a client or duplicates another contact',()=>{
  const projects=[],contacts=[{id:'a',kind:'client',name:'First',email:'first@example.com',
    people:[{id:'b',name:'Second',email:'second@example.com'}]}];
  const before=structuredClone(contacts);
  const fields={name:'Garden',client:'Reed',site:'Halton',code:'PRJ-0099'};
  for(const clientEmail of ['FIRST@example.com',' second@example.com ','not-an-address']){
    assert.match(saveProject(projects,contacts,{...fields,clientEmail}).error,/email/);
    assert.equal(projects.length,0);
    assert.deepEqual(contacts,before);
  }
  const {item}=saveProject(projects,contacts,fields);
  assert.ok(item);
  assert.equal(contacts.length,2);
  assert.equal(contacts[1].email,undefined);
});

test('Hub search matches document numbers and an overdue task leads to its exact row',()=>{
  const p=blankProject();
  p.quotes=[{ref:'TN-R17-Q1',status:'Declined'}];
  p.invoices=[{ref:'INV-0119',total:10000,paid:0,due:'2027-06-12',payments:[]}];
  p.tasks=[{id:'finish',name:'Install hardware',status:'Planned',end:'2027-06-04'}];
  const row=projectSummary(p,'2027-06-16');
  assert.ok(hubMatches(row,'r17-q1'));
  assert.ok(hubMatches(row,'inv-0119'));
  assert.deepEqual(row.alerts.map(a=>[a.page,a.ref,a.detail]),
    [['Schedule','finish','Install hardware'],['Invoices','INV-0119','INV-0119']]);
});

test('creating a project for a returning client starts with a clean template and its own code',()=>{
  const {projects,contacts}=hubSample();
  const original=projects[0],clientId=original.clientId,count=contacts.length;
  const code=nextCode(projects);
  const fields={name:'Garden room',code,clientId,site:'Ajax',folder:'https://drive.google.com/drive/folders/0123456789a?usp=sharing'};
  assert.match(saveProject(projects,contacts,{...fields,folder:'https://example.com/0123456789a'}).error,/folder/);
  const {item}=saveProject(projects,contacts,fields);
  assert.equal(item.folder,'0123456789a');
  assert.notEqual(item.id,original.id);
  assert.equal(item.clientId,clientId);
  assert.equal(item.client,original.client);
  assert.equal(contacts.length,count);
  assert.deepEqual([item.lines,item.tasks,item.quotes,item.invoices,item.vendors||[]],[[],[],[],[],[]]);
  assert.match(saveProject(projects,contacts,fields).error,/already in use/);
  assert.match(saveProject(projects,contacts,{clientId:projects[2].clientId},original).error,/saved client documents/);
  assert.equal(original.clientId,clientId);
});

test('contact details stay private and renaming a client preserves historical records',()=>{
  const {projects,contacts}=hubSample();
  const original=projects[0],archive=projects.at(-1),client=contacts.find(c=>c.id===original.clientId);
  const name=client.name,quotes=structuredClone(original.quotes),invoices=structuredClone(original.invoices);
  const update={...client,name:'New display name',notes:'Internal only'};
  assert.equal(saveContact(projects,contacts,'client',client.id,update).person,client);
  assert.equal(original.client,update.name);
  assert.equal(archive.client,name);
  assert.deepEqual(original.quotes,quotes);
  assert.deepEqual(original.invoices,invoices);
  original.folder='PrivateFolder123';
  const previews=[clientProject(original),vendorProjects(projects,original.vendors[0].id)];
  assert.doesNotMatch(JSON.stringify(previews),/Internal only|PrivateFolder123|@example.com/);
  assert.match(saveContact(projects,contacts,'client',null,{name:'Other',email:client.email.toUpperCase()}).error,/already exists/);
});

test('archiving hides only that job from vendor previews and keeps the portfolio and invoices',()=>{
  const {projects,contacts}=hubSample();
  const job=projects[0],id=job.vendors[0].id,person=contacts.find(c=>c.id===id);
  const bills=structuredClone(job.vendors[0].invoices);
  const before=vendorProjects(projects,id);
  archiveProject(job,contacts,'  Final walkthrough complete  ');
  assert.equal(job.closeout,'Final walkthrough complete');
  assert.deepEqual(vendorProjects(projects,id),before.slice(1));
  assert.ok(contactSummary(projects,person).jobs.includes(job));
  assert.ok(!contactSummary(projects,person).live.includes(job));
  saveContact(projects,contacts,'vendor',id,{...person,name:'Renamed company'});
  assert.notEqual(job.vendors[0].name,person.name);
  archiveProject(job,contacts);
  assert.equal(vendorProjects(projects,id).length,before.length);
  assert.equal(job.vendors[0].name,person.name);
  assert.deepEqual(job.vendors[0].invoices,bills);
  job.vendors[0].active=false;
  assert.ok(!linkedJobs(projects,person).includes(job));
});

test('project attention uses real task status and separates client and vendor balances',()=>{
  const {projects:[cedar,restaurant,house,empty]}=hubSample();
  const row=projectSummary(cedar);
  assert.equal(row.progress,50);
  assert.equal(row.due,1286000);
  assert.equal(row.owing,585000);
  assert.equal(projectSummary(empty).progress,null);
  assert.equal(projectSummary(house).alerts[0].page,'Schedule');
  assert.equal(projectSummary(restaurant).alerts[0].ref,restaurant.quotes[0].ref);
  cedar.invoices[0].due=shift(iso(),-1);
  cedar.vendors[0].invoices[0].due=shift(iso(),-3);
  assert.deepEqual(projectSummary(cedar).alerts.map(a=>a.page),['Vendor','Invoices']);
  cedar.vendors[0].active=false;
  assert.equal(projectSummary(cedar).owing,0);
  assert.equal(projectSummary(cedar).due,row.due);
});

test('directory search handles accents and multiple words across linked jobs and trades',()=>{
  const {projects,contacts}=hubSample();
  const vendor=contacts.find(c=>c.id===projects[0].vendors[0].id);
  assert.ok(hubMatches(contactSummary(projects,vendor),'CAFE   millwork'));
  assert.ok(hubMatches(projectSummary(projects[0]),'Parker Northline muskoka'));
  assert.ok(!hubMatches(projectSummary(projects[0]),'Parker Juniper'));
  const fields={name:'Lee',next:'Call about materials',followUp:iso()};
  const {person}=saveContact(projects,contacts,'client',null,fields);
  assert.equal(contactSummary(projects,person).alerts[0].title,fields.next);
  assert.equal(contactSummary(projects,person,shift(iso(),-1)).alerts.length,0);
  assert.match(saveContact(projects,contacts,'client',person.id,{...fields,next:''}).error,/follow-up/);
  assert.equal(person.next,fields.next);
});

function formWorkspace() {
  const {projects,contacts}=hubSample();
  const records=sampleEntries(projects,contacts);
  const find=type=>records.find(r=>r.type===type);
  const approve=(type,details)=>reviewEntry(find(type),'approve',details,projects,contacts);
  return {projects,contacts,find,approve};
}

test('form setup requires explicit consent, valid contact details and review before conversion',()=>{
  const {projects,contacts,find}=formWorkspace();
  const r=draftEntry('enquiry',{...find('enquiry').fields,consent:''});
  assert.equal(submitEntry(r,projects,contacts).key,'consent');
  Object.assign(r.fields,{consent:'on',reply:'Phone'});
  assert.equal(validateEntry(r,projects).key,'phone');
  r.fields.phone='416-555-0199';
  assert.equal(submitEntry(r,projects,contacts).entry.status,'Review');
  assert.ok(submitEntry(r,projects,contacts).error);
  assert.equal(projects.length,6);
  assert.equal(contacts.length,11);
  const before={...r.fields};
  const convert=name=>reviewEntry(r,'approve',{person:'new',name},projects,contacts);
  assert.ok(convert('').error);
  assert.equal(contacts.length,11);
  const {project,person}=convert('Willow House');
  assert.equal(project.clientId,person.id);
  assert.equal(project.site,r.fields.location);
  assert.deepEqual(r.fields,before);
  assert.ok(convert('Another job').error);
  assert.equal(projects.length,7);
  assert.equal(contacts.length,12);
});

test('same contact details prompt review and allow explicit reuse without overwriting a profile',()=>{
  const {contacts,find,approve}=formWorkspace();
  const r=find('enquiry'),person=contacts[0];
  const before=structuredClone(person);
  r.fields.email=person.email.toUpperCase();
  assert.deepEqual(possibleMatches(r,contacts),[person]);
  assert.ok(approve('enquiry',{person:'new',name:'Another home'}).error);
  const result=approve('enquiry',{person:person.id,name:'Another home'});
  assert.equal(result.project.clientId,person.id);
  assert.deepEqual(person,before);
  assert.ok(inScope(r,person)&&inScope(r,result.project));
  assert.equal(contacts.length,11);
});

test('registration creates a reviewed vendor profile without an assignment or invitation',()=>{
  const {projects,contacts,find,approve}=formWorkspace();
  assert.ok(approve('vendor',{person:'new'}).error);
  const {person}=approve('vendor',{person:'new',reviewed:'on'});
  assert.equal(person.name,'Elmwood Glass');
  assert.equal(find('vendor').vendorId,person.id);
  assert.deepEqual(vendorProjects(projects,person.id),[]);
  assert.equal(contacts.length,12);
  assert.ok(approve('vendor',{person:'new',reviewed:'on'}).error);
});

test('contact logs retain who spoke, follow-up dates and the original client without replacing previous actions',()=>{
  const {projects,contacts}=hubSample(),p=projects[0],person=contacts[0];
  const old=person.next;
  const r=draftEntry('contact',{...prefill('contact',p,person),method:'Meeting',summary:'Reviewed tile samples',due:iso()});
  linkDraft(r,projects,contacts);
  assert.equal(r.fields.name,person.contact);
  assert.equal(r.fields.author,p.lead);
  assert.equal(validateEntry(r,projects).key,'next');
  r.fields.next='Call tomorrow';
  r.fields.due=shift(iso(),-1);
  assert.equal(validateEntry(r,projects).key,'due');
  r.fields.due=iso();
  assert.equal(submitEntry(r,projects,contacts).entry.status,'Logged');
  assert.ok(inScope(r,p)&&inScope(r,person)&&!inScope(r,projects[1]));
  assert.equal(person.next,old);
  assert.doesNotMatch(JSON.stringify(clientProject(p)),/Reviewed tile|Call tomorrow/);
});

test('site reports are private until a separate summary is shown for that client and can be withdrawn',()=>{
  const {projects,contacts,find}=formWorkspace();
  const p=projects[0],r=find('site');
  assert.equal(clientProject(p).updates.length,0);
  assert.ok(setSiteSummary(r,projects[1],'Progress').error);
  setSiteSummary(r,p,'Progress');
  setSiteSummary(r,p,'Updated progress');
  assert.deepEqual(clientProject(p).updates,[{date:r.fields.date,summary:'Updated progress'}]);
  assert.doesNotMatch(JSON.stringify(clientProject(p)),/in daylight|millworker on site/);
  assert.doesNotMatch(JSON.stringify(vendorProjects(projects,p.vendors[0].id)),/Updated progress/);
  assert.deepEqual(clientProject({...p,clientId:contacts[2].id}).updates,[]);
  setSiteSummary(r,p,'');
  assert.deepEqual(clientProject(p).updates,[]);
  const draft=draftEntry('site',{...r.fields,date:shift(iso(),1)});
  assert.equal(validateEntry(draft,projects).key,'date');
  archiveProject(p,contacts,'');
  assert.equal(validateEntry(draft,projects).key,'projectId');
});

test('purchase approval adds one sourcing record and only an evidenced expense changes actuals',()=>{
  const {projects,find,approve}=formWorkspace(),p=projects[1],r=find('purchase');
  const before=totals(p),n=p.lines.length;
  const expense={amount:'1524.33',receipt:'R-875',bucket:'Subtrade'};
  assert.ok(recordExpense(r,p,expense).error);
  assert.ok(approve('purchase',{}).error);
  assert.equal(p.lines.length,n);
  assert.ok(approve('purchase',{evidence:'Decision reference'}).project);
  assert.ok(approve('purchase',{evidence:'Again'}).error);
  assert.equal(p.lines.length,n+1);
  const order=materials(p.lines,p.tasks).find(l=>l.id===r.lineId);
  assert.equal(order.supplier,r.fields.supplier);
  assert.equal(order.requested,164000);
  assert.equal(totals(p).sales,before.sales);
  assert.equal(totals(p).cost,before.cost);
  assert.equal(totals(p).actual,before.actual);
  assert.ok(recordExpense(r,p,{amount:'11'}).error);
  assert.ok(!recordExpense(r,p,expense).error);
  assert.equal(p.lines.at(-1).actual[3],'1524.33');
  assert.equal(totals(p).actual,before.actual+152433);
  assert.ok(recordExpense(r,p,expense).error);
  assert.equal(totals(p).actual,before.actual+152433);
});

test('approved purchase and its receipt follow the accepted plan when previewing a different estimate',()=>{
  const {projects,find,approve}=formWorkspace(),p=projects[1],r=find('purchase');
  p.option='Extended';
  p.lines.push({...blankLine(),name:'Trim',scope:'Extended',rates:[100,0,0,0,0]});
  const q=proposal(p);
  assert.ok(saveRevision(p,q)&&decideRevision(p,q.ref,'Accepted'));
  p.option='Base';
  const before=totals(p);
  assert.ok(approve('purchase',{evidence:'Client approval'}).project);
  assert.equal(p.lines.at(-1).scope,'Extended');
  assert.ok(!recordExpense(r,p,{amount:'30.02',receipt:'R-1'}).error);
  const after=totals(p);
  assert.equal(after.actual,before.actual+3002);
  assert.ok(materials(after.plan.lines,p.tasks).some(l=>l.id===r.lineId));
  assert.deepEqual(after.lines,before.lines);
  assert.equal(billing(p).quote.total,q.total);
});

test('before acceptance changes adjust just the selected task and active estimate once',()=>{
  const {projects,contacts,find,approve}=formWorkspace(),p=projects[0],r=find('change');
  p.quotes=[];
  p.invoices=[];
  const snapshot=structuredClone(p),before=totals(p);
  const task=p.tasks.find(t=>t.status==='In progress');
  const decision={label:'Island extension',amount:'1600',cost:'1020.10',bucket:'Material',days:'2',task:task.id,evidence:'Revision one'};
  assert.ok(approve('change',decision).error);
  assert.equal(submitEntry(r,projects,contacts).entry.status,'Review');
  assert.ok(approve('change',{...decision,days:'-365'}).error);
  assert.deepEqual(p.tasks,snapshot.tasks);
  assert.deepEqual(p.lines,snapshot.lines);
  assert.ok(approve('change',decision).project);
  assert.equal(r.baseline.sales,before.sales);
  assert.equal(totals(p).sales,before.sales+160000);
  assert.equal(totals(p).cost,before.cost+102010);
  assert.equal(task.end,shift(r.baseline.finish,2));
  assert.deepEqual(p.tasks.filter(t=>t!==task),snapshot.tasks.filter(t=>t.id!==task.id));
  assert.deepEqual(p.quotes,snapshot.quotes);
  assert.deepEqual(p.invoices,snapshot.invoices);
  assert.ok(approve('change',decision).error);
  assert.equal(p.lines.length,snapshot.lines.length+1);
});

test('closed and declined requests cannot create orders',()=>{
  const {projects,contacts,find,approve}=formWorkspace(),p=projects[1],r=find('purchase');
  const before=structuredClone(p.lines);
  archiveProject(p,contacts,'Closed');
  assert.ok(approve('purchase',{evidence:'Decision'}).error);
  archiveProject(p,contacts);
  reviewEntry(r,'decline',{reason:'Already supplied'},projects,contacts);
  assert.equal(r.status,'Declined');
  assert.ok(approve('purchase',{evidence:'Decision'}).error);
  assert.deepEqual(p.lines,before);
});

function sampleArchive() {
  const {projects,contacts}=hubSample();
  portfolioExample(projects,contacts);
  const entries=sampleEntries(projects,contacts);
  const [owner]=contacts,job=projects[0],old=projects.at(-1);
  return {projects,contacts,entries,owner,job,old,index:()=>portfolioData(owner,projects,entries)};
}

test('the archive follows profile IDs across name changes, never a matching label or reference',()=>{
  const {owner,projects,contacts,job,old,entries,index}=sampleArchive();
  const other={id:'another',name:owner.name,kind:'client'};
  const copy={...structuredClone(job),id:'elsewhere',clientId:other.id};
  projects.push(copy);
  entries.push({...entries[2],clientId:other.id},{...entries[2],projectId:copy.id});
  assert.equal(portfolioData(contacts.at(-1),projects,entries).jobs.length,0);
  assert.deepEqual(index().jobs.map(j=>j.p.id),[job.id,old.id]);
  assert.equal(index().history.filter(h=>h.type==='Site log').length,1);
  const original=job.client;
  saveContact(projects,contacts,'client',owner.id,{...owner,name:'Updated'});
  assert.equal(job.client,'Updated');
  assert.equal(old.client,original);
  assert.equal(index().documents.find(d=>d.type==='Quote').record.client,original);
  assert.equal(portfolioData(other,projects,entries).jobs.length,1);
});

test('documents are issued copies, with outstanding balances and payment history across jobs',()=>{
  const {job,old,index}=sampleArchive();
  const saved=structuredClone(job.quotes[0].groups);
  job.lines[0].name='Changed after issue';
  job.quotes.push({status:'Draft'});
  job.invoices.push({status:'Draft',total:9999999});
  const {documents,due,history}=index();
  assert.equal(documents.length,6);
  assert.equal(due,1286000);
  assert.deepEqual(documents.find(d=>d.type==='Quote').record.groups,saved);
  assert.deepEqual(documents.filter(d=>matchesRecord(d,{type:'Outstanding'})).map(d=>d.title),['Framing & insulation']);
  assert.equal(history.filter(h=>h.type==='Payment').length,3);
  assert.equal(history.filter(h=>h.type==='Decision').length,2);
  assert.equal(history.filter(h=>h.title==='Project archived').length,1);
  assert.ok(history.every((r,i)=>!i||history[i-1].date>=r.date));
  assert.equal(documents.find(d=>d.type==='Closeout').record.summary,old.closeout);
  assert.equal(documents.filter(d=>d.p===old).length,3);
});

test('project, document and event filters combine year, address, type and reference',()=>{
  const {projects,owner,old,job,index}=sampleArchive();
  const {jobs,documents,history}=index();
  const year=old.archivedOn.slice(0,4);
  assert.equal(jobs.filter(j=>matchesRecord(j,{query:'Orillia PRJ-0192',type:'Archived',year})).length,1);
  assert.equal(documents.filter(d=>matchesRecord(d,{type:'Invoice',project:old.id,query:'paid '+old.code})).length,1);
  assert.equal(history.filter(h=>matchesRecord(h,{project:job.id,query:old.code})).length,0);
  assert.ok(hubMatches(contactSummary(projects,owner),'Leslie Orillia archived '+year));
  assert.equal(jobs.find(j=>j.p===old).progress.percent,100);
  assert.equal(jobs.find(j=>j.p===job).progress.percent,50);
});

test('only a submitted client record enters history, approved changes also enter documents',()=>{
  const {entries,job,index}=sampleArchive();
  const r=entries.find(r=>r.type==='change');
  assert.ok(!index().history.some(h=>h.title===r.fields.detail));
  r.status='Review';
  r.submitted=iso();
  assert.equal(index().history.filter(h=>h.title===r.fields.detail).length,1);
  assert.equal(index().documents.filter(d=>d.type==='Change').length,0);
  const decision={evidence:'Meeting notes',amount:'360',days:'0',label:'Longer island',quote:billing(job).quote.ref};
  assert.equal(reviewEntry(r,'approve',decision,[job],[]).error,undefined);
  assert.equal(index().documents.find(d=>d.type==='Change').record.form.id,r.id);
  assert.ok(index().history.some(h=>h.type==='Decision'&&h.source.record?.form?.id===r.id));
});

test('notes and documents stay private, owned and read-only at closeout',()=>{
  const {projects,contacts,owner,job,old,index}=sampleArchive();
  const fields={text:'Call co-owner',date:iso()};
  const before=clientProject(job);
  assert.ok(addRecord(owner,projects,'note',{...fields,projectId:old.id}).error);
  assert.ok(addRecord(owner,projects,'note',{...fields,projectId:projects[1].id}).error);
  assert.ok(addRecord(owner,projects,'note',{...fields,date:'2025-02-30'}).error);
  assert.ok(addRecord(owner,projects,'note',fields).id);
  assert.ok(addRecord(owner,projects,'note',{...fields,projectId:job.id}).id);
  assert.equal(index().history.filter(h=>h.type==='Note').length,2);
  assert.equal(index().history.filter(h=>matchesRecord(h,{project:job.id,type:'Note'})).length,1);
  assert.deepEqual(clientProject(job),before);
  assert.ok(saveProject(projects,contacts,{...old,name:'Renamed'},old).error);
  archiveProject(job,contacts,'Delivered manuals');
  assert.ok(addRecord(owner,projects,'note',{...fields,projectId:job.id}).error);
  assert.equal(index().jobs.filter(j=>j.type==='Archived').length,2);
  archiveProject(job,contacts,'');
  assert.ok(index().history.some(h=>h.title==='Project reopened'));
  assert.ok(index().history.some(h=>h.title.includes('Delivered manuals')));
  assert.equal(index().documents.filter(d=>d.type==='Closeout'&&d.p===job).length,0);
});

test('Drive files are canonicalized, scoped and checked again when rendering stored links',()=>{
  const {owner,job,projects,index}=sampleArchive();
  const url='https://drive.google.com/file/d/test_file-12345/view';
  const record={date:iso(),projectId:job.id,title:'Finish plan',url:url+'?usp=sharing',type:'Drawing'};
  assert.equal(driveFile(record.url),url);
  assert.equal(driveFile('https://docs.google.com/spreadsheets/d/Abc123def45/edit#gid=10'),'https://docs.google.com/spreadsheets/d/Abc123def45/edit');
  for(const invalid of ['javascript:alert(1)','https://drive.google.com.example/file/d/test_file-12345',url+'/other','https://photos.google.com/share/test1234567']){
    assert.ok(addRecord(owner,projects,'link',{...record,url:invalid}).error);
  }
  assert.ok(addRecord(owner,projects,'link',record).id);
  assert.ok(addRecord(owner,projects,'link',{...record,url}).error);
  owner.documents.push({...record,url:'invalid'},{...record,projectId:'elsewhere'});
  assert.deepEqual(index().documents.filter(d=>d.type==='Drawing').map(d=>d.record.url),[url]);
  assert.ok(!JSON.stringify(clientProject(job)).includes(url));
});

test('an empty portfolio can start a clean project and file a note without carrying grants',()=>{
  const {contacts,projects}=hubSample();
  const client=contacts[4];
  assert.deepEqual(portfolioData(client,projects,[]),{jobs:[],documents:[],history:[],due:0});
  const fields={name:'Cottage',clientId:client.id,site:'Hamilton',code:nextCode(projects)};
  const {item}=saveProject(projects,contacts,fields);
  assert.equal(item.vendors?.length||0,0);
  assert.ok(addRecord(client,projects,'note',{projectId:item.id,date:iso(),text:'New brief'}).id);
  assert.ok(saveProject(projects,contacts,{...fields,clientId:contacts[0].id},item).error);
  assert.equal(item.clientId,client.id);
});

test('history keeps a searchable source form once and keeps unrelated activity',()=>{
  const {job,entries,index}=sampleArchive();
  const r=entries.find(r=>r.type==='site');
  job.activity.unshift({date:r.submitted,label:'Site log saved'},{date:r.submitted,label:'Flooring installed'});
  const {history}=index();
  assert.equal(history.filter(h=>h.title==='Site log saved').length,0);
  assert.equal(history.filter(h=>matchesRecord(h,{query:'daylight paint'})).length,1);
  assert.ok(history.some(h=>h.title==='Flooring installed'));
});

test('the fictional walkthrough skips populated archives and does not add its records twice',()=>{
  const {projects,contacts}=hubSample();
  const old=projects.at(-1);
  old.tasks.push({name:'Work already recorded'});
  const saved=structuredClone({projects,contacts});
  portfolioExample(projects,contacts);
  assert.deepEqual({projects,contacts},saved);
  const demo=sampleArchive(),archiveDate=demo.old.archivedOn;
  portfolioExample(demo.projects,demo.contacts);
  assert.equal(demo.old.archivedOn,archiveDate);
  assert.equal(demo.old.invoices.length,1);
  assert.equal(demo.owner.people.length,1);
});

function tradeArchive(){
  const sample=sampleArchive();
  const {job,projects,contacts,entries}=sample;
  const trade=job.vendors[0];
  const vendor=contacts.find(c=>c.id===trade.id);
  return {...sample,vendor,trade,ledger:()=>vendorPortfolio(vendor,projects,entries)};
}

test('vendor portfolios reconcile active, completed and archived bills including split payments',()=>{
  const {ledger,job,old}=tradeArchive();
  const {jobs,invoices,payments,history}=ledger();
  assert.deepEqual(jobs.map(j=>j.type),['Current','Current','Past','Past']);
  assert.equal(jobs.find(j=>j.p.id===old.id).locked,true);
  assert.equal(jobs.find(j=>j.p.id===job.id).progress.count,1);
  assert.equal(invoices.length,5);
  assert.equal(payments.length,5);
  assert.deepEqual(vendorTotals(invoices),{invoiced:2820000,paid:2235000,due:585000});
  assert.equal(payments.reduce((s,r)=>s+r.amount,0),vendorTotals(invoices).paid);
  assert.deepEqual(openInvoices(invoices).map(i=>i.record.ref),['NM-104','NM-108']);
  assert.ok(history.every((r,i)=>!i||history[i-1].date>=r.date));
  assert.equal(history.filter(r=>r.title==='Project archived').length,1);
  assert.equal(payments.filter(r=>r.p.id===old.id&&r.source.record.ref==='NM-064').length,2);
});

test('the trade index excludes other vendors, private project data and client billing',()=>{
  const {trade,job,owner,projects,entries,ledger}=tradeArchive();
  const previous=vendorTotals(ledger().invoices);
  job.vendors[1].name=trade.name;
  job.vendors[1].invoices.push({...trade.invoices[0],ref:'PRIVATE-OTHER'});
  job.invoices[0].ref='PRIVATE-CLIENT';
  job.activity.unshift({date:iso(),label:'PRIVATE-PROJECT'});
  trade.invoices.push({status:'Draft',ref:'PRIVATE-DRAFT'});
  entries.push({type:'vendor',vendorId:'different',fields:{company:'PRIVATE-FORM'},status:'Review'});
  const result=ledger();
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE-|Parker Family|Jamie Parker/);
  assert.deepEqual(vendorTotals(result.invoices),previous);
  assert.deepEqual(vendorPortfolio(owner,projects,entries).jobs,[]);
  assert.deepEqual(vendorPortfolio({kind:'vendor'},projects,entries).history,[]);
});

test('removing access retains balances and history only in the administrator archive',()=>{
  const {projects,job,vendor,trade,ledger,owner}=tradeArchive();
  const bill=trade.invoices[0],before=structuredClone(bill);
  trade.active=false;
  const view=ledger();
  assert.ok(contactSummary(projects,vendor).jobs.includes(job));
  assert.ok(!contactSummary(projects,vendor).live.includes(job));
  assert.ok(!vendorProjects(projects,vendor.id).some(p=>p.code===job.code));
  assert.equal(view.jobs.find(j=>j.p.id===job.id).status,'Assignment ended');
  assert.ok(view.invoices.filter(r=>r.p.id===job.id).every(r=>r.locked));
  assert.equal(vendorTotals(view.invoices).due,585000);
  assert.ok(recordVendorEntry(job,vendor.id,{amount:'10',date:iso()},bill.ref).error);
  assert.ok(recordVendorEntry(job,owner.id,{}).error);
  assert.deepEqual(bill,before);
  trade.active=true;
  assert.equal(ledger().invoices.length,view.invoices.length);
});

test('duplicate references on different jobs retain their own payments and never touch client or cost records',()=>{
  const {job,vendor,projects,ledger}=tradeArchive();
  const bistro=projects[1],before=structuredClone([job.invoices,bistro.invoices,bistro.lines,job.vendors[0].invoices]);
  const fields={ref:'NM-104',date:iso(),due:shift(iso(),3),label:'Site visit',amount:'145.95'};
  assert.ok(!recordVendorEntry(bistro,vendor.id,fields).error);
  assert.ok(recordVendorEntry(bistro,vendor.id,{...fields,ref:'nm-104'}).error);
  const pay=amount=>recordVendorEntry(bistro,vendor.id,{amount,date:iso()},fields.ref);
  assert.ok(!pay('40.15').error);
  assert.ok(pay('106').error);
  const [line]=ledger().invoices.filter(r=>matchesRecord(r,{project:bistro.id,type:'Part paid',query:'nm-104'}));
  assert.equal(line.due,10580);
  assert.ok(!pay('105.80').error);
  assert.ok(pay('1').error);
  assert.equal(ledger().payments.filter(r=>r.p.id===bistro.id).length,2);
  assert.equal(vendorProjects(projects,vendor.id).find(p=>p.code===bistro.code).paid,14595);
  assert.deepEqual([job.invoices,bistro.invoices,bistro.lines,job.vendors[0].invoices],before);
});

test('archiving locks a vendor invoice until reopening and retains both dated decisions',()=>{
  const {vendor,job,trade,contacts,ledger}=tradeArchive();
  const bill=trade.invoices[0];
  archiveProject(job,contacts,'Confidential handover notes');
  const result=ledger();
  assert.equal(result.history.filter(h=>h.p?.id===job.id&&h.title==='Project archived').length,1);
  assert.doesNotMatch(JSON.stringify(result),/Confidential handover/);
  assert.ok(recordVendorEntry(job,vendor.id,{}).error);
  assert.ok(recordVendorEntry(job,vendor.id,{date:iso(),amount:'45'},bill.ref).error);
  archiveProject(job,contacts,'');
  assert.ok(ledger().history.some(h=>h.title==='Project reopened'));
  assert.ok(!recordVendorEntry(job,vendor.id,{date:iso(),amount:'45'},bill.ref).error);
  assert.equal(vendorTotals(ledger().invoices).due,580500);
});

test('vendor search supports old invoice numbers, due status, project address and payment year',()=>{
  const {vendor,projects,trade,old,ledger}=tradeArchive();
  trade.invoices[0].due=shift(iso(),-1);
  const result=ledger();
  assert.ok(hubMatches(contactSummary(projects,vendor),'millwork NM-064'));
  assert.equal(result.invoices.filter(i=>matchesRecord(i,{type:'Overdue'})).length,1);
  assert.equal(result.invoices.filter(i=>matchesRecord(i,{type:'Outstanding'})).length,2);
  // Both payments can precede the archive year, or straddle New Year's Day.
  const receipts=old.vendors[0].invoices.find(i=>i.ref==='NM-064').payments;
  assert.equal(receipts.length,2);
  const years=new Set([...receipts.map(p=>p.date.slice(0,4)),old.archivedOn.slice(0,4),'1900']);
  for(const year of years){
    const matched=result.payments.filter(i=>matchesRecord(i,{year,query:'Orillia NM-064'}));
    assert.deepEqual(matched.map(i=>i.date).sort(),receipts.filter(p=>p.date.startsWith(year)).map(p=>p.date).sort());
  }
  assert.equal(result.jobs.filter(j=>matchesRecord(j,{type:'Past',query:'Maple Lane'})).length,1);
});

test('older paid invoices are counted once and vendor notes never reach portal output',()=>{
  const {vendor,projects,old,job,ledger,entries,trade}=tradeArchive();
  const paid=trade.invoices.find(i=>i.status==='Paid');
  delete paid.payments;
  const note={text:'Private sample note',date:iso()};
  assert.ok(addRecord(vendor,projects,'note',note).id);
  assert.ok(addRecord(vendor,projects,'note',{...note,projectId:job.id}).id);
  for(const p of [old,projects[2]])assert.ok(addRecord(vendor,projects,'note',{...note,projectId:p.id}).error);
  const record={type:'vendor',vendorId:vendor.id,submitted:iso(),fields:{company:vendor.name},status:'Reviewed'};
  entries.push(record,{...record,status:'Draft'});
  const result=ledger();
  assert.equal(result.history.filter(h=>h.type==='Note').length,2);
  assert.equal(result.history.filter(h=>h.title==='Vendor registration').length,1);
  assert.equal(result.history.filter(h=>h.title==='Purchase request').length,1);
  assert.equal(result.payments.filter(i=>i.detail===paid.ref).length,1);
  assert.equal(result.payments.find(i=>i.detail===paid.ref).date,paid.paid);
  assert.doesNotMatch(JSON.stringify(vendorProjects(projects,vendor.id)),/Private sample|Assignment updated|Vendor assigned/);
});

function accessFixture() {
  const {projects,contacts}=hubSample();
  portfolioExample(projects,contacts);
  const user=c=>directory(contacts).find(u=>u.id===c.id);
  const day=n=>shift(iso(),n);
  const act=(c,action,p,fields={},n=0)=>updateAccess(projects,contacts,c.id,action,{project:p?.id,...fields},day(n));
  const views=(c,n=0)=>portalViews(projects,user(c),day(n));
  const row=(c,n=0)=>accessRecord(projects,user(c),day(n));
  return {projects,contacts,day,user,act,views,row};
}

test('accounts require a current project assignment and acceptance by the invited person',()=>{
  const {projects:[cedar,bistro,house,,,old],contacts:[client,,,,,vendor],act,views,row}=accessFixture();
  const family=client.people[0];
  assert.deepEqual(views(client),[]);
  assert.ok(act(client,'grant',bistro).error);
  assert.ok(act(family,'grant',old).error);
  assert.ok(act(vendor,'grant',house).error);
  assert.ok(act(client,'accept').error);
  act(client,'grant',cedar,{quotes:true});
  assert.equal(row(client).state,'pending');
  assert.deepEqual(views(client),[]);
  act(client,'accept');
  assert.equal(views(client).length,1);
  assert.deepEqual(views(family),[]);
  assert.deepEqual(views(vendor),[]);
  const [{view}]=views(client);
  assert.ok(view.quotes.length>0);
  for(const key of ['invoices','paid','due','portalGrants','vendors','activity','folder'])assert.ok(!(key in view));
  act(family,'grant',cedar,{invoices:true});
  act(family,'accept');
  assert.ok(views(family)[0].view.invoices.length);
  assert.equal(views(family)[0].view.quotes,undefined);
  act(client,'revoke');
  assert.equal(views(family).length,1);
  assert.deepEqual(views(client),[]);
});

test('vendor preview only includes explicitly shared assignments and permitted billing',()=>{
  const {projects:[cedar,bistro],contacts:[,,,,,vendor],act,views}=accessFixture();
  act(vendor,'grant',cedar,{quotes:true,invoices:true});
  act(vendor,'accept');
  act(vendor,'grant',bistro);
  const jobs=views(vendor);
  assert.deepEqual(jobs.map(r=>r.id),[cedar.id,bistro.id]);
  const view=jobs[0].view;
  assert.equal(view.scope,cedar.vendors[0].scope);
  assert.deepEqual(view.tasks.map(t=>t.name),[cedar.tasks[4].name]);
  assert.ok(view.invoices.length>0);
  for(const key of ['client','quotes','costs','portalGrants','vendors','activity','folder'])assert.ok(!(key in view));
  for(const key of ['invoices','paid','due'])assert.ok(!(key in jobs[1].view));
  act(vendor,'grant',cedar,{invoices:false});
  assert.ok(!('invoices' in views(vendor)[0].view));
  act(vendor,'remove',cedar);
  assert.deepEqual(views(vendor).map(r=>r.id),[bistro.id]);
  assert.ok(cedar.vendors[0].invoices.length);
});

test('suspension blocks every job, restoration respects inclusive end dates, revocation requires a fresh invitation',()=>{
  const {projects:[cedar,bistro],contacts:[,,,,,vendor],act,views,row,day}=accessFixture();
  assert.ok(act(vendor,'grant',cedar,{end:day(-1)}).error);
  assert.ok(act(vendor,'grant',cedar,{end:'2027-02-29'}).error);
  act(vendor,'grant',cedar,{end:day(1)});
  act(vendor,'accept');
  assert.equal(views(vendor,1).length,1);
  assert.equal(row(vendor,2).status,'expired');
  act(vendor,'grant',bistro);
  act(vendor,'suspend');
  assert.deepEqual(views(vendor),[]);
  assert.ok(act(vendor,'grant',cedar).error);
  assert.ok(act(vendor,'accept').error);
  act(vendor,'resume',null,{},2);
  assert.deepEqual(views(vendor,2).map(r=>r.id),[bistro.id]);
  act(vendor,'revoke');
  assert.deepEqual(views(vendor),[]);
  assert.ok(act(vendor,'resume').error);
  act(vendor,'grant',cedar);
  assert.deepEqual(views(vendor),[]);
  act(vendor,'accept');
  assert.deepEqual(views(vendor).map(r=>r.id),[cedar.id]);
  assert.ok(vendor.accessHistory.some(e=>e.label==='All access revoked'&&e.actor==='info@terranode.ca'));
});

test('an expired or cancelled invitation cannot be accepted, including after its last project ends',()=>{
  const {projects:[cedar],contacts:[client],act,views,row}=accessFixture();
  act(client,'grant',cedar);
  assert.equal(row(client,6).state,'pending');
  assert.equal(row(client,7).state,'expired');
  assert.ok(act(client,'accept',null,{},7).error);
  act(client,'resend',null,{},7);
  assert.equal(row(client,8).state,'pending');
  act(client,'cancel');
  assert.ok(act(client,'accept').error);
  act(client,'grant',cedar);
  act(client,'remove',cedar);
  assert.equal(row(client).state,'revoked');
  act(client,'grant',cedar,{end:iso()});
  assert.ok(act(client,'accept',null,{},1).error);
  assert.ok(act(client,'resend',null,{},1).error);
  assert.deepEqual(views(client,1),[]);
});

test('email changes, reused addresses and forwarding aliases never transfer portal rights',()=>{
  const {projects,contacts,act,views,user}=accessFixture();
  const [cedar]=projects,[primary]=contacts;
  const other=primary.people[0];
  const original=primary.email;
  for(const email of ['','not-an-email','INFO@terranode.ca','dp@terranode.ca','Ms@Terranode.ca']){
    primary.email=email;
    assert.ok(act(primary,'grant',cedar).error);
  }
  primary.email=original;
  act(primary,'grant',cedar);
  act(primary,'accept');
  const first=user(primary);
  other.email=original.toUpperCase();
  assert.ok(act(other,'grant',cedar).error);
  assert.ok(!saveContact(projects,contacts,'client',primary.id,{...primary,email:'changed@example.com'}).error);
  assert.deepEqual(portalViews(projects,first),[]);
  assert.ok(!saveContact(projects,contacts,'client',primary.id,{...primary,email:original}).error);
  assert.deepEqual(views(primary),[]);
  other.email='other@example.com';
  act(other,'grant',cedar);
  act(other,'accept');
  changeAddress(other,'fresh@example.com');
  assert.deepEqual(views(other),[]);
});

test('archiving and ending assignments discard grants even if work is later reopened',()=>{
  const {projects,contacts,act,views}=accessFixture();
  const [cedar,bistro]=projects,[client,,,,,vendor]=contacts;
  for(const c of [client,vendor]){act(c,'grant',cedar);act(c,'accept')}
  act(vendor,'grant',bistro);
  const assignment=cedar.vendors[0];
  assignment.active=false;
  assert.deepEqual(views(vendor).map(r=>r.id),[bistro.id]);
  endGrants(assignment,contacts,'Assignment ended',cedar.name);
  assignment.active=true;
  assert.deepEqual(views(vendor).map(r=>r.id),[bistro.id]);
  act(vendor,'grant',cedar);
  archiveProject(cedar,contacts,'Done');
  archiveProject(cedar,contacts,'');
  assert.deepEqual(views(client),[]);
  assert.deepEqual(views(vendor).map(r=>r.id),[bistro.id]);
  assert.equal(cedar.portalGrants,undefined);
  assert.equal(assignment.portalGrants,undefined);
  assert.ok(assignment.invoices.length);
});

test('returning a project to a previous client does not bring back their grants',()=>{
  const {projects,contacts,act,views}=accessFixture();
  const [,,p]=projects,[,,first,second]=contacts;
  act(first,'grant',p);
  act(first,'accept');
  assert.equal(views(first).length,1);
  for(const c of [second,first]){
    const {error}=saveProject(projects,contacts,{...p,clientId:c.id},p);
    assert.ok(!error,error);
    assert.deepEqual(views(c),[]);
  }
});

test('the administration walkthrough is isolated, idempotent and round-trips with the Hub records',()=>{
  const {projects,contacts,views}=accessFixture();
  const [client,,,,,vendor]=contacts;
  const address=client.email;
  client.email='changed@example.com';
  accessExample(projects,contacts);
  assert.equal(views(vendor).length,0);
  client.email=address;
  accessExample(projects,contacts);
  assert.equal(views(vendor).length,2);
  const saved=JSON.stringify({projects,contacts});
  accessExample(projects,contacts);
  assert.equal(JSON.stringify({projects,contacts}),saved);
  const copy=JSON.parse(saved);
  assert.deepEqual(portalViews(copy.projects,directory(copy.contacts).find(u=>u.id===vendor.id)),views(vendor));
});
