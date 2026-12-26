import writeWorkbook from 'write-excel-file/node';
import {quoteOptions,optionNumber,optionLabel,totals,signed,defaultPlan,price,buckets,categories,shift} from '../model.mjs';
import {balance,paidAmount,billing} from '../billing.mjs';
import {templates,allFields} from '../intake-data.mjs';
import {quoteDisplay} from '../quote-display.mjs';
import {clientProject} from '../client-data.mjs';
import {stageOrigin,returnPath} from './drive-workspace.mjs';
import {itemKey} from './drive-plan.mjs';
import {inputRows} from './master-model.mjs';
import {hash} from './rules.mjs';

const cash=n=>n==null?'':n/100;
const link=(kind,id)=>new URL(returnPath(kind,id),stageOrigin);
const header={fontWeight:'bold',color:'#FFFFFF',backgroundColor:'#253C33'};
const input={color:'#174977',backgroundColor:'#DCEEF9'};
const moneyFormat='"$"#,##0.00;[Red]("$"#,##0.00);"$"0.00';
const tab=(sheet,widths,rows,money=[],keys={})=>({sheet,stickyRowsCount:1,showGridLines:false,
  columns:widths.map(width=>({width})),
  data:rows.map((r,i)=>r.map((v,j)=>{
    // Only the URLs constructed here become links. Names, notes and every
    // other user-supplied string stay literal, even when they start with "=".
    if(v instanceof URL){
      const label=v.origin===stageOrigin?'Open in Hub ↗':'Open in Drive ↗';
      return {type:String,value:label,formula:'HYPERLINK("'+v.href.replaceAll('"','""')+'","'+label+'")',
        color:'#285440',fontWeight:'bold',fontSize:11,backgroundColor:i%2?'#FAF7F0':'#FFFFFF'};
    }
    const number=typeof v==='number';
    return {value:number?v:String(v??''),type:number?Number:String,fontSize:11,
      ...(number&&money.includes(j)?{format:moneyFormat}:{}),
      ...(!i?header:j===2&&keys[i]?input:
        {color:j?'#303D35':'#75472D',backgroundColor:i%2?'#FAF7F0':'#FFFFFF'})};
  }))});

// Only changes to the project or its linked intake advance its edition.
// Sorting by stable IDs avoids creating a new Sheet on every DB read.
export function masterData(data,id){
  const source=data.projects.find(p=>p.id===id);
  const {portalGrants,activity,...p}=source;
  const entries=data.entries.filter(r=>r.projectId===id).sort((a,b)=>a.id.localeCompare(b.id));
  return {p,entries,sourceHash:hash(JSON.stringify([p,entries]))};
}
export function workbookTabs({p,entries},edition,saved){
  const buyer=['client',p.clientId,p.id],contract=signed(p),account=billing(p);
  const folder=(...parts)=>new URL('https://drive.google.com/drive/folders/'+saved.get(itemKey(...parts)).file_id);
  const schema=inputRows(p,edition);
  const client=clientProject(p);
  // Keep the estimator's working option independent of the signed scope.
  const working=optionNumber(p.option)+' · '+(p.optionTitles?.[p.option]||p.option);
  const accepted=contract&&optionNumber(contract.option)+' · '+optionLabel(contract);
  const current=client.quotes.filter(q=>contract?q.ref===contract.ref:q.status==='Pending');
  const tabs=[
    tab('Inputs',[27,40,30,64],schema.rows,[],schema.keys),
    tab('Project Settings',[34,78],[
      ['TERRANODE  /  STAGING','Master project  ·  '+p.code+'  /  v'+edition],
      ['Project',p.name],['Client',p.client],['Site',p.site],['Open in Operating Hub',link('project',p.id)],
      ['Review Sheet changes',new URL('/admin/drive',stageOrigin)],['Project files',folder('project',p.id)],
      ['03  /  Accounting',folder('layout','accounts')],['Quotes & changes',folder(...buyer,'quotes')],
      ['Receivables',folder(...buyer,'invoices')],['Receipts',folder(...buyer,'payments')],
      ['Client profile',link('client',p.clientId)],['Client files',folder('client',p.clientId)],
      ...(p.vendors||[]).flatMap(v=>[[v.name,link('vendor',v.id)],
        ...(saved.get(itemKey('vendor',v.id))?[[v.name+' · files',folder('vendor',v.id)]]:[])]),
      ['Working estimate',working],['Accepted option',accepted||'Awaiting acceptance'],
      ['Signed quote',contract?.ref||'Awaiting acceptance'],
      ['Markup on cost',p.markup+'%'],['HST rate',(contract?.taxRate??p.tax)+'%'],
      ['Valid for',(contract?.validity??p.validity)+' days'],['Terms',contract?.terms??p.terms],
      ['Payment schedule','Before HST'],...(contract?.schedule||p.paymentPlan||defaultPlan).map(r=>[r.label,r.share+'%'])
    ]),
    tab('Takeoff, Rates & Costing',[10,44,36,17,16,14,12,12,12,16,16,16,16,16,16,16,16,16,24,38],[
      ['Item','Category','Description','Option','Qty','Unit','Waste %','Pack','Packs',...buckets,'Cost CAD','Fixed','Standard sell','Actual','Client display','Measurements'],
      ...p.lines.map((l,i)=>{
        const r=price(l,p.markup);
        return [i+1,categories[l.cat],l.name,l.scope==='Both'?'All':l.scope,r.qty,l.unit,l.waste,l.pack,r.packs,
          ...l.rates,cash(r.cost),l.fixed,cash(r.sell),cash(r.actualCost),quoteDisplay(l,p.summaryOnly).label,(l.dimensions||[]).filter(Boolean).join(' × ')];
      })],[14,16,17]),
    tab('Option pricing',[12,31,17,18,17,17,17,19,17,30],[
      ['Option','Scope','Est. cost','Fixed price','Before HST','HST','Total CAD','Est. profit','Markup %','Check'],
      ...quoteOptions.map((key,i)=>{
        const t=totals({...p,option:key});
        return [i+1,p.optionTitles?.[key]||key,cash(t.cost),cash(t.target),cash(t.sales),cash(t.tax),cash(t.total),cash(t.profit),p.markup,t.pricingError];
      })],[2,3,4,5,6,7]),
    tab('Quote Register',[36,29,18,17,16,16,18,18,16,17,44],[
      ['Quote ref.','Option','Status','Issued','Before HST','HST','Total CAD','Change excl. HST','HST %','Valid through','Internal revision note'],
      ...p.quotes.map((q,i)=>{
        const prev=p.quotes.slice(i+1).find(r=>r.option===q.option);
        return [q.ref,optionNumber(q.option)+' · '+optionLabel(q),q.status,q.date,cash(q.sales),cash(q.tax),cash(q.total),
          prev?cash(q.sales-prev.sales):'',q.taxRate,shift(q.date,q.validity),q.revisionNote];
      })],[4,5,6,7]),
    tab('Client Quote',[36,22,52,44,17,14,18],[
      ['Proposal','Option','Scope of work','Description','Qty','Unit','CAD'],
      ...current.flatMap(q=>[
        [q.ref,optionNumber(q.option)+' · '+optionLabel(q),q.name,q.client,q.date,q.status,''],
        ...q.groups.flatMap(g=>g.items.length?g.items.map(l=>['','',g.name,l.name,l.qty,l.unit,cash(l.amount)]):[['','',g.name,'','','',cash(g.amount)]]),
        ['','','Subtotal before HST','','','',cash(q.sales)],['','','HST '+q.taxRate+'%','','','',cash(q.tax)],
        ['','','Total including HST','','','',cash(q.total)],['','','Terms',q.terms,'','',''],
        ...(q.schedule||[]).map(r=>['','','Payment before HST',r.label,r.share,'%',cash(r.amount)])
      ])],[6]),
    tab('Invoice',[36,35,36,20,16,16,17,18,17,18,17,17,34,22],[
      ['Invoice','Signed quote','Work billed','Status','Before HST','HST','Total CAD','Received','Amount due','Issue date','Due date','HST %','Billed by','HST no.'],
      ...p.invoices.map(i=>[i.ref,i.quote,i.label,i.status,cash(i.sales),cash(i.tax),cash(i.total),cash(paidAmount(i)),cash(balance(i)),i.date,i.due,i.taxRate,i.issuer?.name,i.issuer?.hst])
    ],[4,5,6,7,8]),
    tab('Payments',[36,36,19,19,46],[
      ['Invoice','Signed quote','Date','Received CAD','Payment reference'],
      ...p.invoices.flatMap(i=>(i.payments?.length?i.payments:i.paid?[{date:i.paid,amount:i.total}]:[]).map(r=>[i.ref,i.quote,r.date,cash(r.amount),r.id]))
    ],[3]),
    tab('Contract balance',[36,43,17,18],[
      ['Contract','Milestone or change','Before HST','Unbilled'],
      ...(contract?[...account.milestones.map(m=>[contract.ref,m.label,cash(m.amount),cash(m.due)]),
        ...account.changes.map(c=>[c.ref,c.label,cash(c.amount),'']),[contract.ref,'Contract with approved changes',cash(account.contract),cash(account.left)],
        ['','Invoiced balance incl. HST','',cash(account.outstanding)]]:[])
    ],[2,3]),
    tab('Intake forms',[39,26,16,17,34,74],[
      ['Entry ID','Form','Status','Recorded','Field','Response'],
      ...entries.flatMap(r=>allFields(r.type).filter(f=>f.key!=='projectId'&&r.fields[f.key]).map(f=>
        [r.id,templates[r.type].title,r.status,r.submitted||r.created,f.label,r.fields[f.key]]))
    ]),
    tab('Project Schedule',[44,20,20,20],[['Task','Start','End','Status'],...p.tasks.map(t=>[t.name,t.start,t.end,t.status])])
  ];
  return {tabs,schema};
}
export const xlsx=tabs=>writeWorkbook(tabs).toBuffer();
