import {blankLine,quoteOptions,shift,uid} from '../model.mjs';
import {vendorInvoice} from '../vendor-data.mjs';
import {recordPayment} from '../billing.mjs';
import {checkEstimate,requireThat,today,stale} from './rules.mjs';

// Build a fictional fit-out beside the selected project. The only inherited
// data are its display name and client relationship. No original prices,
// site, documents, grants or client credentials enter this fixture.
export function walkthrough(sample,source,buyer){
  requireThat(source&&!source.archivedOn&&buyer?.id===source.clientId&&buyer.kind==='client',409,stale);
  const p=sample.projects[0],day=n=>shift(today(),n);
  sample.anchor={source:source.id,client:buyer.id};
  sample.viewer=sample.contacts.shift();
  Object.assign(p,{name:source.name.slice(0,55)+' · Practice',clientId:buyer.id,client:buyer.name,
    site:'London, Ontario · Fictional restaurant fit-out',phase:'In progress',lead:'DP',cover:1,validity:14,
    terms:'Staging example only. Approval and payments are simulated. No contract or payment is due. Includes labour, materials, installation and handover.',
    optionTitles:{Base:'Essential finish',Extended:'White oak',Premium:'Oak & quartz',Signature:'Custom stone & brass'},
    activity:[{date:today(),label:'Practice restaurant fit-out started'}],
    updates:[{clientId:buyer.id,date:today(),summary:'Practice only. Rough-ins are complete. The oak counter is in fabrication. No payment is due.'},
      {clientId:buyer.id,date:day(-6),summary:'Layout confirmed and existing finishes removed. The service wall is ready for rough-ins.'}]});
  const tasks=[
    ['Measure and protect the space',-14,-13],['Selective demolition',-12,-9],['Electrical and plumbing rough-ins',-8,-3],
    ['Fabricate the service counter',-2,3],['Paint the dining room',1,4],['Install flooring and millwork',5,9],
    ['Connect lighting and fixtures',10,11],['Final clean and walkthrough',12,13]
  ];
  p.tasks=tasks.map(([name,start,end],i)=>({id:uid(),name,start:day(start),end:day(end),
    status:i<3?'Complete':i===3?'In progress':'Planned'}));
  const vendors=[
    ['Millwork','Fabricate the oak counter and fit the selected top.',[3,5],2100],
    ['Painting','Prepare walls, apply two finish coats and complete touch-ups.',[4,7],780]
  ];
  p.vendors.forEach((v,i)=>{
    const [trade,scope,indices,amount]=vendors[i];
    Object.assign(sample.contacts[i],{trade,region:'London, ON',email:'sample-'+v.id+'@example.invalid'});
    Object.assign(v,{scope,taskIds:indices.map(n=>p.tasks[n].id),notes:'Practice only. Check in with the site lead before delivery.'});
    const {bill}=vendorInvoice(v,{ref:'TEST-'+p.id.slice(0,8)+'-'+(i+1),label:trade+' · simulated deposit',
      amount:String(amount),date:day(-3),due:day(10)});
    requireThat(bill&&recordPayment(bill,{id:uid(),amount:i?30000:bill.total,date:day(-1)}));
    v.invoices.push(bill);
  });
  const line=(cat,name,trade,qty,unit,rates,task,extras={})=>({
    ...blankLine(cat),name,trade,qty,unit,rates,taskId:p.tasks[task].id,need:p.tasks[task].start,
    supplier:trade==='Millwork'?p.vendors[0].name:trade==='Painting'?p.vendors[1].name:'Practice Supply',
    lead:3,order:task<=2?'Received':task<=5?'Ordered':'To order',reference:'TEST-PO-'+(task+1),...extras
  });
  p.lines=[
    line(0,'Floor protection and dust barriers','Site team',3,'day',[95,310,32,0,40],0,{actual:[280,900,96,0,120],receipt:'TEST-001'}),
    line(0,'Remove existing service counter','Demolition',1,'LS',[0,1200,260,390,180],1,{actual:[0,1180,240,390,175],receipt:'TEST-002'}),
    line(2,'Service wall framing','Carpentry',24,'lf',[18,31,0,0,0],2,{waste:8,pack:8,actual:[570,730,0,0,0],receipt:'TEST-003'}),
    line(3,'Sink and dishwasher rough-in','Plumbing',1,'LS',[0,0,0,2480,0],2,{actual:[0,0,0,2400,0],receipt:'TEST-004'}),
    line(4,'Dedicated circuits and outlets','Electrical',8,'ea',[66,110,0,55,0],2,{actual:[520,860,0,440,0],receipt:'TEST-005'}),
    line(12,'Wall preparation and paint','Painting',960,'sf',[0.85,1.9,0,0,0],4,{dimensions:[32,30],waste:10,pack:100,actual:[300,'','','','']}),
    line(13,'Commercial plank flooring','Flooring',720,'sf',[5.65,3.25,0.35,0,0],5,{dimensions:[30,24],waste:8,pack:24}),
    line(17,'Dimmable pendant lights','Electrical',6,'ea',[185,60,0,0,0],6,{fixed:1740}),
    line(19,'Clean, test and hand over','Site team',1,'LS',[65,420,50,0,0],7),
    ...quoteOptions.map((scope,i)=>line(16,['Laminate service counter','White oak counter with solid surface',
      'White oak service counter with quartz','Custom counter with stone and brass trim'][i],
      'Millwork',1,'set',[[3200,550,0,900,0],[5300,840,0,1460,0],[7600,1200,0,2250,0],[11800,1950,0,3600,0]][i],3,
      {scope,actual:i===2?[0,0,0,2100,0]:['','','','','']}))
  ];
  checkEstimate(p);
}
