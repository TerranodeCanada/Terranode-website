import writeWorkbook from 'write-excel-file/node';
import {optionNumber,optionLabel,quoteOptions,signed,defaultPlan,shift} from '../model.mjs';
import {balance,paidAmount,billing} from '../billing.mjs';
import {templates,allFields} from '../intake-data.mjs';
import {clientProject} from '../client-data.mjs';
import {stageOrigin,returnPath} from './drive-workspace.mjs';
import {liveOrigin} from './release.mjs';
import {itemKey,productionItemKey} from './drive-plan.mjs';
import {hash} from './rules.mjs';
import {taskStates,formTypes} from './master-fields.mjs';
import {estimateTabs} from './master-estimate.mjs';
import {overview,page,row,table,empty,band,group,cash,compact,heading,link,input,metric,money,number,ref,choice,dropdowns} from './master-layout.mjs';

const description=(q)=>optionNumber(q.option)+' · '+optionLabel(q);

export function masterData(data,id){
  const source=data.projects.find(p=>p.id===id);
  const {portalGrants,activity,...p}=source;
  if(p.vendors)p.vendors=p.vendors.map(({portalGrants,...vendor})=>vendor);
  const entries=data.entries.filter(r=>r.projectId===id).sort((a,b)=>a.id.localeCompare(b.id));
  return {p,entries,sourceHash:hash(JSON.stringify([p,entries]))};
}

export function workbookTabs({p,entries},edition,saved,{production=false,projectChat=false}={}){
  const origin=production?liveOrigin:stageOrigin;
  const hub=(kind,id)=>new URL(returnPath(kind,id),origin);
  const key=production?productionItemKey:itemKey;
  const review=new URL('/admin/drive',origin);
  const buyer=['client',p.clientId,p.id],contract=signed(p),account=billing(p);
  const folder=(...parts)=>new URL('https://drive.google.com/drive/folders/'+saved.get(key(...parts)).file_id);
  const project=folder('project',p.id),open=hub('project',p.id),accounts=production?folder(...buyer):folder('layout','accounts');
  const tabs=[],sections=[];
  function make(name,widths,note,freeze){
    const t=page(name,widths,note,p,edition,freeze,production);
    tabs.push(t);
    return t;
  }
  function watch(tab,names){
    const records=[];
    sections.push({tab,names,records});
    return (record,fields,slot)=>records.push({record,fields,slot});
  }
  const settings=make('Project Settings',[36,40,54],'Blue cells change draft prices only. Accepted terms stay with the signed quote.');
  table(settings,['Project','Value','How it works']);
  const change=watch(settings,['New value']);
  const rate=(key,name,n,note)=>{
    const r=row(settings,[name,input(key,n,number),note]);
    change(r,[1]);
    return ref(settings.sheet,'B'+r);
  };
  const markup=rate('markup','Markup on cost',p.markup,'Enter 15 for 15%. Fixed amounts take priority.');
  const tax=rate('tax','HST rate for drafts',p.tax,'Enter 13 for 13%.');
  const detail=(name,value,note='')=>row(settings,[name,value,note],String(value).length>75&&typeof value==='string'?70:30);
  detail('Project',p.name,p.code);
  detail('Client',p.client,p.site);
  detail('Working estimate',optionNumber(p.option)+' · '+(p.optionTitles?.[p.option]||p.option),'See Option pricing for all four amounts.');
  detail('Accepted option',contract?description(contract):'Awaiting acceptance','Only an accepted quote unlocks billing.');
  detail('Signed quote',contract?.ref||'Awaiting acceptance');
  detail('HST rate',(contract?.taxRate??p.tax)+'%',contract?'At acceptance':'Draft rate');
  detail('Valid for',(contract?.validity??p.validity)+' days');
  detail('Terms',contract?.terms??p.terms);
  row(settings,heading(['Payment schedule','Share before HST','Amount before HST']));
  for(const r of contract?.schedule||p.paymentPlan||defaultPlan)detail(r.label,r.share+'%',r.amount!=null?metric(cash(r.amount)):'');
  row(settings,band('  Project, people & accounting    /    Private links',3));
  for(const [name,url] of [
    ['Open in Operating Hub',open],['Review Sheet changes',review],['Project files',project],[production?'Client billing files':'03  /  Accounting',accounts],
    ['Quotes & changes',folder(...buyer,'quotes')],['Receivables',folder(...buyer,'invoices')],['Receipts',folder(...buyer,'payments')],
    ['Client profile',hub('client',p.clientId)],['Client files',folder('client',p.clientId)],
    ...(p.vendors||[]).flatMap(v=>[[v.name,hub('vendor',v.id)],
      ...(saved.get(key('vendor',v.id))?[[v.name+' · files',folder('vendor',v.id)]]:[])])
  ])detail(name,link(url,url.origin===origin?'Open in Hub ↗':'Open in Drive ↗'));

  estimateTabs(p,make,watch,{markup,tax});
  const plan=make('Project Schedule',[39,17,17,20,29],'Dates use YYYY-MM-DD. Status can be Planned, In progress or Complete.',1);
  table(plan,['Activity','Start','Finish','Status','Responsible']);
  const task=watch(plan,['Start','Finish','Status']);
  p.tasks.forEach((t,i)=>{
    const k='task.'+i+'.';
    task(row(plan,[String(i+1).padStart(2,'0')+'  ·  '+compact(t.name),input(k+'start',t.start),input(k+'end',t.end),
      choice(k+'status',t.status,taskStates),t.owner],34),[1,2,3]);
  });
  row(plan,[...band('  Add tasks',1),...band('  Enter a name and start date. Finish defaults to the same day.',4)]);
  const addTask=watch(plan,['New task','Start','Finish','Status']);
  for(let i=0;i<3;i++){
    const k='activity.'+i+'.';
    addTask(row(plan,[input(k+'name'),input(k+'start'),input(k+'end'),choice(k+'status','',taskStates),''],33),
      [0,1,2,3],'New task '+(i+1));
  }

  const quote=make('Client Quote',[39,32,18,13,20,21],
    contract?'Accepted scope    /    Prices are preserved at acceptance.':'Issued proposals    /    Use Option pricing to compare drafts.');
  table(quote,['Proposal / scope','Option / description','Quantity','Unit','Status','CAD']);
  if(!contract){
    const publish=watch(quote,['Option','Note']);
    publish(row(quote,['New revision',choice('publish','',['ALL','1','2','3','4']),{...input('note'),columnSpan:4},null,null,null],38),[1,2]);
    row(quote,band('  Enter 1–4 or ALL in column B. Add a private note in C. Review in the Hub to publish.',6));
  }
  const current=clientProject(p).quotes.filter(q=>contract?q.ref===contract.ref:q.status==='Pending');
  if(!current.length)empty(quote,'Issued quotes appear here after review.');
  for(const q of current){
    row(quote,heading([q.ref,description(q),'','',q.status,'CAD']),36);
    row(quote,band('  '+q.name+'    /    '+q.client+'    /    Issued '+q.date,6));
    for(const g of q.groups){
      row(quote,[...band('  '+g.name,5),metric(cash(g.amount))]);
      for(const l of g.items)row(quote,[...group(l.name,2),l.qty,l.unit,'',l.amount==null?'Included':metric(cash(l.amount))]);
    }
    for(const [name,n] of [['Subtotal before HST',q.sales],['HST '+q.taxRate+'%',q.tax],['Total including HST',q.total]])
      row(quote,[...band(name,5),metric(cash(n))]);
    row(quote,group(q.terms,6),Math.min(200,Math.max(48,18*Math.ceil((q.terms||'').length/106))));
    for(const r of q.schedule||[])row(quote,['Payment before HST',r.label,r.share,'%','',metric(cash(r.amount))]);
  }

  const invoices=make('Invoice',[39,32,16,15,16,17,18],
    'New invoices use the signed price and HST. Amounts shown below are issued records.');
  table(invoices,['Invoice','Work billed','Before HST','HST','Total CAD','Received','Balance']);
  if(contract&&account.left>0){
    const bill=watch(invoices,['Amount','Milestone','Due date']);
    row(invoices,band('  New invoice    /    Enter the amount before HST in C. Milestone and due date (YYYY-MM-DD) are optional.',7));
    bill(row(invoices,['New invoice',input('label'),input('bill','',money),...group('Due date →',2),input('due'),''],30),[2,1,5]);
    row(invoices,['Available before HST',metric(cash(account.left)),...group('Review in the Hub to issue the invoice.',5)]);
  }
  const payments=make('Payments',[39,37,21,22,24],'Enter each new payment once. Approve in the Hub to update the invoice balance.');
  table(payments,['Invoice','Milestone','Balance CAD','New payment','Date · YYYY-MM-DD']);
  const pay=watch(payments,['Received','Date']);
  for(const b of p.invoices){
    row(invoices,[b.ref,b.label,...[b.sales,b.tax,b.total,paidAmount(b),balance(b)].map(v=>metric(cash(v)))],39);
    row(invoices,band('  '+b.status+'    /    Issued '+b.date+'    /    Due '+b.due+'    /    '+b.quote+'    /    HST '+b.taxRate+'%',7));
    row(invoices,group('  '+(b.issuer?.name||account.issuer.name)+'    ·    GST/HST '+(b.issuer?.hst||account.issuer.hst||''),7));
    if(balance(b)>0)pay(row(payments,[b.ref,b.label,metric(cash(balance(b))),input('pay.'+b.ref,'',money),input('date.'+b.ref)],37),[3,4]);
  }
  if(!p.invoices.length)empty(invoices,contract?'No invoices have been issued.':'Accept a quote in the client view before billing.');
  if(payments.data.length===3)empty(payments,'Every issued invoice is settled or no invoices have been issued.');
  row(payments,heading(['Recorded payments','Signed quote','Date','Received CAD','Reference']));
  for(const b of p.invoices)for(const r of b.payments?.length?b.payments:b.paid?[{date:b.paid,amount:b.total}]:[])
    row(payments,[b.ref,b.quote,r.date,metric(cash(r.amount)),r.id],45);

  const register=make('Quote Register',[29,18,13,13,14,11,14,14,9,12,18],'All issued revisions in CAD. Previous versions are retained for reference.',1);
  table(register,['Quote ref.','Option','Status','Issued','Before HST','HST','Total CAD','Change pre-tax','HST %','Valid through','Internal note']);
  p.quotes.forEach((q,i)=>{
    const prev=p.quotes.slice(i+1).find(r=>r.option===q.option);
    row(register,[q.ref,description(q),q.status,q.date,metric(cash(q.sales)),metric(cash(q.tax)),metric(cash(q.total)),
      prev?metric(cash(q.sales-prev.sales)):'',q.taxRate,shift(q.date,q.validity),q.revisionNote],38);
  });
  if(!p.quotes.length)empty(register,'Publish from Client Quote to start the register.');
  const ledger=make('Contract balance',[40,47,21,21],'Approved milestones and changes before HST. Outstanding invoices include HST.');
  table(ledger,['Contract','Milestone or change','Before HST','Unbilled']);
  if(contract){
    for(const m of account.milestones)row(ledger,[contract.ref,m.label,metric(cash(m.amount)),metric(cash(m.due))]);
    for(const c of account.changes)row(ledger,[c.ref,c.label,metric(cash(c.amount)),'']);
    row(ledger,[contract.ref,'Contract with approved changes',metric(cash(account.contract)),metric(cash(account.left))]);
    row(ledger,[...band('  Invoiced balance including HST',3),metric(cash(account.outstanding))]);
  }else empty(ledger,'The schedule will appear once a proposal is accepted.');

  const forms=make('Intake forms',[35,47,47],'Start one request in blue. Existing submissions are preserved below.');
  table(forms,['New entry','Input','Guidance']);
  const form=watch(forms,['New value']);
  for(const [key,name,note] of [
    ['form','Type','inquiry / vendor / contact / site / purchase / change'],['author','Contact or author','Required'],
    ['message','Description','Work, change, idea or credentials'],['contact','Email or phone','For requests or registrations'],
    ['company','Company or supplier','For registration or purchase'],['trade','Trade','For vendors'],
    ['amount','Purchase amount','Before HST in CAD'],['needed','Needed by','YYYY-MM-DD for a purchase'],['reason','Reason','For a purchase']
  ])form(row(forms,[name,key==='form'?choice(key,'',formTypes):input(key,'',key==='amount'?money:'@'),note],key==='message'?58:31),[1]);
  row(forms,heading(['History','Field','Response']));
  for(const entry of entries){
    row(forms,band('  '+templates[entry.type].title+'    /    '+entry.status+'    /    '+(entry.submitted||entry.created),3));
    for(const f of allFields(entry.type))if(f.key!=='projectId'&&entry.fields[f.key])
      row(forms,['',f.label,entry.fields[f.key]],Math.min(200,Math.max(30,18*Math.ceil(String(entry.fields[f.key]).length/38))));
  }
  if(!entries.length)empty(forms,'Linked requests appear here once recorded.');
  const info={production,
    figures:[contract?.total,account.paid+account.outstanding,account.paid,account.outstanding],
    links:[link(open,'Open project ↗'),link(project,'Project files ↗'),link(review,'Review in Hub ↗'),link(accounts,production?'Billing files ↗':'Accounting ↗')],
    people:[production&&!projectChat?link(folder(...buyer,'payments'),'Payments ↗'):link(new URL('/admin/enquiries?project='+p.id,origin),'Project chat ↗'),link(hub('client',p.clientId),'Client profile ↗'),
      link(folder(...buyer,'quotes'),'Filed quotes ↗'),link(folder(...buyer,'invoices'),'Filed invoices ↗')],
    optionNames:quoteOptions.map((key,i)=>(i+1)+'   ·   '+compact(p.optionTitles?.[key]||key)),
    status:[p.phase,!p.tasks.length?'Schedule to follow':p.tasks.filter(t=>t.status==='Complete').length+' of '+p.tasks.length+' tasks complete',
      contract?'Accepted    /    '+description(contract):'Awaiting approval','Figures include HST'].map(compact).join('     ·     ')
  };
  const {tab,schema}=overview(p,edition,info,sections);
  return {tabs:[tab,...tabs],schema};
}
export const xlsx=tabs=>writeWorkbook(tabs,{features:[dropdowns(tabs)]}).toBuffer();
