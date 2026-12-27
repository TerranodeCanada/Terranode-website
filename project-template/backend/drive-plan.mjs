import {clientProject} from '../client-data.mjs';
import {optionLabel,optionNumber} from '../model.mjs';
import {assignmentView,assignmentState,vendorBillTo} from '../vendor-data.mjs';
import {balance} from '../billing.mjs';
import {templates} from '../intake-data.mjs';
import {driveFile} from '../portfolio-data.mjs';
import {hash} from './rules.mjs';

// Identity follows the assignment, never its display name, project code or
// an editable folder link. Only opaque keys are sent as Drive app properties.
export const itemKey=(...parts)=>hash(JSON.stringify(['tn-staging-v1',...parts]));
export const productionItemKey=(...parts)=>hash(JSON.stringify(['tn-production-v1',...parts]));
const title=s=>String(s).replace(/[\x00-\x1f\\/:*?"<>|\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,140);
const money=n=>'CAD '+(n/100).toFixed(2);
const line=(...parts)=>parts.filter(v=>v!==null&&v!==undefined&&v!=='').join('  ·  ');
const totals=d=>['Subtotal   '+money(d.sales),'HST ('+d.taxRate+'%)   '+money(d.tax),'Total   '+money(d.total)];

// Plain UTF-8 records preview in Drive and remain readable without the Hub.
// Use the same positive lists as the portals, excluding notes and drafts.
export function filingPlan({contacts,projects,entries,masters},production=false){
  const keyFor=production?productionItemKey:itemKey;
  const heading=production?'TERRANODE  /  OPERATIONS':'TERRANODE  /  STAGING';
  const people=new Map(contacts.map(c=>[c.id,c]));
  const files=new Map();
  function add(parent,parts,name,text,target){
    const key=keyFor(...parts);
    const content=text===undefined?undefined:text.join('\n').replace(/\r\n?/g,'\n').trim()+'\n';
    files.set(key,{key,parent,name:title(name)+(content?'.txt':''),content,target,
      fingerprint:hash(JSON.stringify([name,content,target])),checksum:content?hash(content):null});
    return key;
  }
  function indexLinks(parent,parts,person,project){
    const links=(person.documents||[]).filter(d=>(d.projectId||'')===project&&driveFile(d.url));
    if(links.length)add(parent,[...parts,'links'],'Linked documents',[
      heading+'     •     Document index',person.name,'',
      ...links.flatMap(d=>[line(d.date,d.type,d.title),driveFile(d.url),''])
    ]);
  }
  function fileProject(p,assignment){
    const role=assignment?'vendor':'client',id=assignment?.id||p.clientId;
    const person=people.get(id);
    if(person?.kind!==role)throw Error('Missing project profile');
    const parts=[role,id,p.id];
    const profile=add(keyFor(role),[role,id],person.name+' · '+keyFor(role,id).slice(0,6).toUpperCase());
    if(!assignment)indexLinks(profile,[role,id],person,'');
    // File each document once in 02 — Projects. TN - PEOPLE contains a
    // folder per profile with shortcuts to that party's own assignment.
    const label=p.code+' - '+p.name+(p.archivedOn?' (archived)':'');
    const master=add(keyFor('project'),['project',p.id],label);
    const parent=assignment?add(master,['project',p.id,'vendors'],'02 - Vendors'):master;
    const project=add(parent,parts,(assignment?'':'01 - Client - ')+person.name+' · '+keyFor(role,id).slice(0,6).toUpperCase());
    const links=add(profile,['project-list',role,id],'02 - Projects');
    add(links,[...parts,'shortcut'],label,undefined,project);
    const view=assignment?assignmentView(p,assignment):clientProject(p);
    const state=assignment?assignmentState(p,assignment).status:p.archivedOn?'Archived':p.phase;
    const tasks=assignment&&!assignment.active&&assignment.closedTasks||view.tasks;
    const folder=(kind,name)=>add(project,[...parts,kind],name);
    function record(parent,kind,ref,name,lines){
      add(parent,[...parts,kind,ref],name,[heading+'     •     Private record',name,
        line(p.code,p.name),person.name,'',...lines]);
    }
    const work=folder('work',assignment?'01 - Scope & schedule':'01 - Project & documents');
    record(work,'summary','',assignment?'Scope and schedule':'Project overview',[
      line(state,p.site),'',...(assignment?['SCOPE',view.scope,'']:[]),'SCHEDULE',
      ...tasks.map(t=>line(t.start+' – '+t.end,t.name,t.status)),
      ...(!assignment&&view.updates.length?['','PROGRESS',...view.updates.map(u=>line(u.date,u.summary))]:[])
    ]);
    if(!assignment){
      indexLinks(work,parts,person,p.id);
      const forms=entries.filter(r=>r.projectId===p.id&&r.clientId===id&&r.status!=='Draft'&&
        r.type!=='vendor'&&Object.hasOwn(templates,r.type));
      if(forms.length)record(work,'forms','','Form register',
        forms.map(r=>line(r.submitted,templates[r.type].title,r.status,r.completed)));
      const quotes=folder('quotes','02 - Quotes');
      for(const change of p.changes||[]){
        const approved=entries.find(r=>r.id===change.id&&r.projectId===p.id&&r.status==='Approved');
        if(approved)record(quotes,'change',change.id,'Change - '+change.ref,[
          line(approved.decision.date,change.quote),change.label,'Before HST   '+money(change.amount)
        ]);
      }
      for(const q of view.quotes)record(quotes,'quote',q.ref,q.ref,[
        line(q.date,production?q.option:optionNumber(q.option)+' · '+optionLabel(q),q.status,q.decided),
        'Prepared for   '+q.client,q.site,
        p.quotes.find(saved=>saved.ref===q.ref)?.decidedAt||'','',
        ...q.groups.flatMap(g=>[line(g.name,q.summaryOnly?'':money(g.amount)),
          ...g.items.map(i=>'  '+line(i.name,q.summaryOnly?'':i.qty+' '+i.unit,i.amount==null?'':money(i.amount))),'']),
        ...totals(q),'',q.terms,...(q.schedule?['','PAYMENT SCHEDULE BEFORE HST',...q.schedule.map(r=>line(r.label,r.share+'%',money(r.amount)))]:[])
      ]);
    }
    const invoices=folder('invoices',assignment?'02 - Invoices':'03 - Invoices');
    const payments=folder('payments',assignment?'03 - Payments':'04 - Payments');
    for(const bill of view.invoices){
      const to='Bill to   '+(assignment?vendorBillTo:bill.client);
      const issued=line(bill.date,'Due '+bill.due,bill.status);
      record(invoices,'invoice',bill.ref,bill.ref,[
        ...(!assignment&&bill.issuer?['Legal payee   '+bill.issuer.name,
          ...(bill.issuer.hst?['GST/HST number   '+bill.issuer.hst]:[]),
          ...(bill.issuer.address?[bill.issuer.address]:[]),'']:[]),
        to,issued,bill.label,...(bill.work||[]).filter(name=>name!==bill.label),'',...(assignment?['Submitted total   '+money(bill.total)]:['Quote   '+bill.quote,...totals(bill)]),
        'Balance   '+money(balance(bill)),
        ...(!assignment&&bill.issuer?.instructions?['','PAYMENT INSTRUCTIONS',bill.issuer.instructions,'Payment reference   '+bill.ref]:[])
      ]);
      const paid=bill.payments.length?bill.payments:bill.paid?[{date:bill.paid,amount:bill.total}]:[];
      if(paid.length)record(payments,'payments',bill.ref,bill.ref+' - Payments',[
        to,assignment?'PAYMENTS TO VENDOR':'PAYMENTS RECEIVED',
        ...paid.map(r=>line(r.date,money(r.amount))),'','Balance   '+money(balance(bill))
      ]);
    }
  }
  for(const p of projects){
    // Historical records and unawarded proposals start with one folder.
    // Expand the same folder on reopening or promotion to a working master.
    if(!production&&Array.isArray(masters)&&(p.portfolioPath&&p.archivedOn||p.sourceQuote)&&
       !masters.some(m=>m.project===p.id)){
      const parent=itemKey('layout',p.archivedOn?'archive':'active');
      const key=add(parent,['project',p.id],p.code+' - '+p.name);
      const folder=files.get(key);
      folder.from=[itemKey('layout',p.archivedOn?'active':'archive')];
      folder.fingerprint=hash(JSON.stringify([folder.fingerprint,parent]));
      const original=p.photoAlbum||p.originalAlbum;
      folder.description=[
        p.closeout||p.sourceQuote?.scope,
        'Operating Hub · https://terranode-admin-staging-rgsi.onrender.com/admin?open=project.'+p.id,
        original&&/^https:\/\/photos\.google\.com\/(album|share)\/[\w-]+$/.test(original)&&'Google Photos · '+original,
        p.folder&&/^[\w-]+$/.test(p.folder)&&'Original files · https://drive.google.com/drive/folders/'+p.folder,
        p.sourceQuote&&'Prior quote · https://docs.google.com/spreadsheets/d/'+encodeURIComponent(p.sourceQuote.sheet)+'/edit'
      ].filter(Boolean).join('\n\n');
      continue;
    }
    fileProject(p);
    for(const v of p.vendors||[])if(v.active||v.invoices?.length||v.closedTasks)fileProject(p,v);
  }
  return files;
}
