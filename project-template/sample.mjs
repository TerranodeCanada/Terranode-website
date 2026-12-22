import { blankLine,blankProject,shift,iso,uid,proposal,saveRevision,decideRevision } from './model.mjs';
import { billing,initialDraft,invoiceDraft,saveInvoice,recordPayment } from './billing.mjs';

// Fictional records only. Offsets keep the active phase visible on first open.
export function sample() {
  const day = n => shift(iso(),n);
  const p = {...blankProject(),name:'Cedar Ridge Residence',code:'PRJ-0248',site:'Muskoka, ON',
    phase:'In progress',client:'Parker Family',markup:20,terms:'White oak millwork, interior finishes and lighting. Furniture and appliances supplied by the client.'};
  p.lines = [
    [0,'Site protection & mobilization','General contractor',1,'LS',[1250,3700,1500,0,950],[1270,3600,1490,0,960]],
    [0,'Selective demolition','Demolition',5,'day',[0,1520,460,0,210],[0,7610,2280,0,1040]],
    [2,'Interior stud partitions','Carpentry',320,'lf',[25,18,2,0,0],[8220,5700,600,0,0],5],
    [2,'Acoustic insulation','Insulation',1600,'sf',[3,2,0,0,0],[5050,3150,0,0,0],5],
    [3,'Water & waste lines','Plumbing',1,'LS',[4800,0,0,11900,650],[4760,0,0,11900,640]],
    [4,'Service panel & branch circuits','Electrical',1,'LS',[6300,0,0,15800,0],[6220,0,0,15800,0]],
    [5,'Drywall installation & taping','Drywall',4100,'sf',[2.5,3,0,0,0],null,8],
    [6,'Travertine wall tile','Tile setter',340,'sf',[18,15,1,0,0],null,10],
    [12,'Interior walls & ceilings','Painting',4800,'sf',[0.75,2.25,0,0,0]],
    [13,'Wide plank oak flooring','Flooring',1650,'sf',[14,6,1,0,0],null,10],
    [16,'Custom white oak cabinetry','Millwork',1,'LS',[24500,9800,0,3600,800]],
    [16,'Honed stone countertops','Stone fabricator',82,'sf',[110,45,0,0,0]],
    [17,'Architectural lighting','Lighting',18,'ea',[360,85,0,0,0]],
    [19,'Final clean & walkthrough','Cleaning',1,'LS',[0,0,0,2100,0]],
    [20,'Built-in window seating','Millwork',2,'ea',[2450,1150,0,0,0]]
  ].map(([cat,name,trade,qty,unit,rates,actual,waste],i)=>({
    ...blankLine(cat),cat,name,trade,qty,unit,rates,actual:actual??Array(5).fill(''),waste:waste||0,
    scope:cat===20?'Extended':'Both',order:actual?'Received':i<9?'Ordered':'To order',
    supplier:rates[0]?['Northshore Supply','Timber & Co.','Fieldstone Materials'][i%3]:'',
    need:rates[0]?day(i*4-30):''
  }));
  p.tasks = [
    ['Site preparation',-24,-19,'Site team'],['Framing & insulation',-20,-11,'Carpentry'],
    ['Rough-ins',-13,-3,'Mechanical & electrical'],['Interior finishes',-4,10,'Finishes team'],
    ['Millwork & fixtures',8,21,'Millwork'],['Final walkthrough',22,26,'Terranode']
  ].map(([name,a,b,owner])=>({id:uid(), name, owner,start:day(a),end:day(b),status:b<0?'Complete':a<=0?'In progress':'Planned'}));
  // Sample orders demonstrate optional lead times and schedule links.
  for(const [item,task,lead] of [[6,3,4],[7,3,8],[8,3,2],[9,4,10],[10,4,14],[11,4,7],[12,5,10]]){
    Object.assign(p.lines[item],{taskId:p.tasks[task].id,lead});
  }
  p.activity = [
    ['Interior finishes started',-1],['Rough-ins completed',-3],['Electrical costs recorded',-5],
    ['Travertine tile ordered',-6]
  ].map(([label,n])=>({label,date:day(n)}));
  return p;
}

// Standalone invoice walkthrough only. Never change a saved project's decisions.
export function invoiceSample() {
  const p=sample();
  saveRevision(p,proposal(p));
  decideRevision(p,p.quotes[0].ref,'Accepted');
  for(const [label,amount,paid] of [['Site preparation','18500',null],['Framing & insulation','22000',1200000]]){
    const account=billing(p);
    const fields={...initialDraft(p,account),label,amount};
    p.invoiceDrafts={Base:fields};
    saveInvoice(p,invoiceDraft(account,fields).bill);
    const bill=p.invoices[0];
    recordPayment(bill,{id:uid(),amount:paid??bill.total,date:iso()});
  }
  return p;
}
