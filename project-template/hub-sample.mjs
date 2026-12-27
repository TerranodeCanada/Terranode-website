// A separate, fictional company for the Operating Hub walkthrough only.
import {blankProject,blankLine,iso,shift,uid,saveRevision,decideRevision,proposal} from './model.mjs';
import {invoiceSample,vendorSample} from './sample.mjs';
import {archiveProject} from './hub-data.mjs';
import {updateAccess} from './access-data.mjs';
import {draftEntry,linkDraft} from './intake-data.mjs';

export function hubSample() {
  const contacts=[];
  function profile(kind,name,contact,trade='') {
    const n=contacts.length+1;
    const person={id:uid(),kind,name,contact,trade,region:trade?'Greater Toronto Area':'',
      email:contact.split(' ')[0].toLowerCase()+n+'@example.com',phone:'416-555-01'+String(n).padStart(2,'0')};
    contacts.push(person);
    return person;
  }
  const day=n=>shift(iso(),n);
  const parker=profile('client','Parker Family','Jamie Parker');
  const harbour=profile('client','Harbour Dining Group','Jordan Bell');
  const chen=profile('client','Chen Family','Maya Chen');
  const lake=profile('client','Lakeview House','Casey Lee');
  const prospect=profile('client','Briar Studio','Morgan Gray');
  Object.assign(prospect,{next:'Book a site visit',followUp:day(0)});
  Object.assign(parker,{next:'Confirm the oak finish',followUp:day(2),notes:'Prefers afternoon calls. Group finish samples into one visit.'});
  const millwork=profile('vendor','Northline Millwork','Sam Foster','Millwork');
  const painter=profile('vendor','Linden Finishes','Alex Hayes','Painting');
  const stone=profile('vendor','Quarry & Field','Robin Lane','Stone fabrication');
  const electric=profile('vendor','Atlas Electric','Hayden Davis','Electrical');
  profile('vendor','Clearwater Mechanical','Taylor Roy','Plumbing');
  const flooring=profile('vendor','Oak & Ash Floors','Quinn Martin','Flooring');
  Object.assign(flooring,{next:'Request lead times for oak flooring',followUp:day(-1)});
  const cedar=invoiceSample();
  const {projects:[first,bistro,cafe]}=vendorSample();
  const job=(p,client,lead)=>{
    Object.assign(p,{clientId:client.id,client:client.name,lead});
    for(const a of p.vendors||[])a.id=millwork.id;
    return p;
  };
  const assign=(p,v,task,scope)=>({id:v.id,name:v.name,active:true,taskIds:[p.tasks[task].id],scope,notes:'',invoices:[]});
  job(cedar,parker,'DP');
  cedar.vendors=[{...first.vendors[0],id:millwork.id,taskIds:[cedar.tasks[4].id]},
    assign(cedar,painter,3,'Prime and finish interior walls and ceilings.')];
  job(bistro,harbour,'MS');
  bistro.lines=[{...blankLine(16),name:'Custom oak bar',rates:[18500,3800,0,0,0]}];
  saveRevision(bistro,proposal(bistro));
  job(cafe,harbour,'MS');
  const house=job({...blankProject(),name:'Westmount House',code:'PRJ-0249',site:'Oakville, ON',phase:'In progress'},chen,'DP');
  house.tasks=['Measure openings','Electrical rough-in','Fit stone counters','Final walkthrough'].map((name,i)=>({
    id:uid(),name,start:day(i*7-13),end:day(i*7-8),status:['Complete','In progress','Planned','Planned'][i]}));
  house.vendors=[assign(house,electric,1,'Wire island outlets and kitchen lighting.'),assign(house,stone,2,'Template and install kitchen counters.')];
  const kitchen=job({...blankProject(),name:'Lakeview Kitchen',code:'PRJ-0251',site:'Burlington, ON',phase:'Planning',cover:1},lake,'MS');
  const old=job({...blankProject(),name:'Maple Lane Cottage',code:'PRJ-0192',site:'Orillia, ON',phase:'Complete'},parker,'DP');
  archiveProject(old,contacts,'Final walkthrough complete. Handover documents delivered.');
  return {projects:[cedar,bistro,house,kitchen,cafe,old],contacts};
}

// A completed job from last year, only for the original Hub walkthrough.
export function portfolioExample(projects,contacts) {
  const [cedar,,,,,old]=projects;
  const person=contacts.find(c=>c.id===cedar?.clientId);
  if(projects.length!==6||cedar.name!=='Cedar Ridge Residence'||person?.name!=='Parker Family'||
    old?.clientId!==person.id||old.name!=='Maple Lane Cottage'||old.code!=='PRJ-0192'||
    !old.archivedOn||old.tasks.length||old.lines.length||old.invoices.length||old.quotes.length||old.activity.length!==1)return;
  const day=n=>shift(iso(),n);
  const at=n=>day(n)+'T12:00:00.000Z';
  person.people??=[{id:uid(),name:'Leslie Parker',role:'Co-owner',phone:'416-555-0188',email:'leslie@example.com'}];
  old.cover=2;
  old.tasks=['Design & material selection','Install oak banquette','Handover'].map((name,i)=>({
    id:uid(),name,start:day(-396+i*10),end:day(-387+i*10),status:'Complete'}));
  old.lines=[{...blankLine(16),name:'Custom oak banquette',rates:[8200,3900,0,0,0]}];
  saveRevision(old,{...proposal(old),date:day(-411)});
  const q=old.quotes[0];
  decideRevision(old,q.ref,'Accepted');
  Object.assign(q,{savedAt:at(-411),decided:day(-406),decidedAt:at(-406)});
  const {name,site,client,sales,total,tax,taxRate}=q;
  old.invoices=[{kind:'invoice',ref:'INV-'+old.code+'-001',label:'Final balance',quote:q.ref,name,site,client,
    sales,total,tax,taxRate,date:day(-373),due:day(-366),status:'Paid',paid:day(-368),
    payments:[{id:uid(),date:day(-368),amount:total}]}];
  old.archivedOn=old.activity[0].date=day(-366);
  const millwork=cedar.vendors?.find(v=>v.name==='Northline Millwork');
  if(millwork&&!old.vendors?.length){
    old.vendors=[{id:millwork.id,name:millwork.name,active:true,scope:'Build and install the custom oak banquette.',
      taskIds:[old.tasks[1].id],notes:'Protect the existing floor.',history:[{date:day(-402),title:'Vendor assigned'}],
      invoices:[{ref:'NM-064',label:'Oak banquette',date:day(-378),due:day(-368),status:'Paid',total:780000,paid:day(-369),
        payments:[{id:uid(),date:day(-370),amount:300000},{id:uid(),date:day(-369),amount:480000}]}]}];
    millwork.history=[{date:day(-10),title:'Assignment updated',detail:'Added hardware and door adjustments.'},
      {date:day(-30),title:'Vendor assigned',detail:'Kitchen cabinetry and island panels.'}];
  }
  if(cedar.quotes.length===1&&cedar.invoices.length===2&&cedar.activity.length===4){
    Object.assign(cedar.quotes[0],{date:day(-38),savedAt:at(-38),decided:day(-31),decidedAt:at(-31)});
    cedar.invoices.forEach((i,n)=>{
      if(i.payments?.length!==1)return;
      const paid=n?-15:-2;
      Object.assign(i,{date:day(n?-21:-9),savedAt:at(n?-21:-9),due:day(n?7:19)});
      Object.assign(i.payments[0],{date:day(paid),recordedAt:at(paid)});
      if(i.paid)i.paid=day(paid);
    });
  }
}

// Only the original fictional walkthrough gets example portal accounts.
export function accessExample(projects,contacts) {
  const [cedar,bistro,house]=projects;
  const addresses=['jamie1','jordan2','maya3','casey4','morgan5','sam6','alex7','robin8','hayden9','taylor10','quinn11'];
  if(projects.length!==6||cedar?.name!=='Cedar Ridge Residence'||bistro?.name!=='Harbour Bistro'||
    house?.name!=='Westmount House'||contacts.length!==addresses.length||
    contacts.some((c,i)=>c.email!==addresses[i]+'@example.com'||c.portalAccount||c.accessHistory)||
    projects.some(p=>p.portalGrants||p.vendors?.some(v=>v.portalGrants)))return;
  const day=n=>shift(iso(),n);
  const apply=(index,action,n,p,options={})=>updateAccess(projects,contacts,contacts[index].id,action,{project:p?.id,...options},day(n));
  apply(0,'grant',-21,cedar,{quotes:true,invoices:true});
  apply(0,'accept',-20);
  apply(1,'grant',-2,bistro,{quotes:true});
  apply(5,'grant',-15,cedar,{invoices:true});
  apply(5,'accept',-14);
  apply(5,'grant',-3,bistro,{end:day(30)});
  apply(6,'grant',-12,cedar);
  apply(6,'accept',-11);
  apply(6,'suspend',-1);
  apply(7,'grant',-9,house);
  apply(8,'grant',-1,house);
}

// Keep sample entries out of the saved Master Project Template. Only attach
// them to the original, unchanged fictional portfolio on the walkthrough port.
export function sampleEntries(projects,contacts) {
  const [cedar,bistro]=projects;
  if(cedar?.name!=='Cedar Ridge Residence'||bistro?.name!=='Harbour Bistro'||projects.length!==6)return [];
  const entry=(type,fields,status='Review',days=0)=>{
    const r=draftEntry(type,fields);
    linkDraft(r,projects,contacts);
    const p=projects.find(x=>x.id===r.projectId);
    r.updated=r.created=shift(iso(),days);
    if(status!=='Draft')r.submitted=r.updated;
    return {...r,status,projectName:p?.name,code:p?.code};
  };
  return [
    entry('enquiry',{company:'Willow House',name:'Emma Patel',email:'emma@example.com',space:'Residential renovation or improvement',
      location:'Oakville, ON',idea:'Open up the kitchen and connect the dining room to the garden.',stage:'Early planning',consent:'on'}),
    entry('purchase',{projectId:bistro.id,author:'MS',item:'White oak veneer panels',supplier:'Northline Millwork',amount:'1640',
      needed:shift(iso(),12),reason:'Finish the curved bar front to match the approved sample.'}),
    entry('site',{projectId:cedar.id,author:'DP',date:iso(),work:'Interior finishes underway',issues:'Confirm paint sample in daylight.',next:'Meet the millworker on site.'},'Logged'),
    entry('change',{projectId:cedar.id,name:'Jamie Parker',contact:'jamie1@example.com',detail:'Extend the kitchen island',timing:'Before cabinet installation.'},'Draft',-1),
    entry('vendor',{company:'Elmwood Glass',name:'Morgan Hall',email:'morgan@example.com',trade:'Architectural glass',region:'Greater Toronto Area',
      credentials:'Coverage information available on request.',consent:'on'},'Review',-1),
    entry('contact',{projectId:cedar.id,author:'DP',name:'Jamie Parker',date:shift(iso(),-2),method:'Meeting',summary:'Reviewed oak finish samples'},'Logged',-2)
  ];
}
