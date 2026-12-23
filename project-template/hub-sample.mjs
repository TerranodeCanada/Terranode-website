// A separate, fictional company for the Operating Hub walkthrough only.
import {blankProject,blankLine,iso,shift,uid,saveRevision,proposal} from './model.mjs';
import {invoiceSample,vendorSample} from './sample.mjs';
import {archiveProject} from './hub-data.mjs';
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
