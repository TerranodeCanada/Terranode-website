import {buckets,quoteOptions,optionLabel,proposal,uid,shift,signed,filled} from '../model.mjs';
import {balance,billing,invoiceDraft,readAmount,recordPayment,validDate} from '../billing.mjs';
import {draftEntry,linkDraft,submitEntry,templates} from '../intake-data.mjs';
import {checkEstimate,requireThat,today} from './rules.mjs';

const cad=n=>n==null?'':(n/100).toFixed(2);
const quantity=v=>filled(v)?String(v):'–';
const compact=s=>String(s??'').replace(/[\u0000-\u001f"\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,110);
const day=n=>n.slice(0,4)+'-'+n.slice(4,6)+'-'+n.slice(6);
const label=(p,key)=>p.optionTitles?.[key]||key;
const requireInput=(v,msg)=>requireThat(v,412,msg);
const fields=['qty','waste','pack','fixed',...buckets];
const kinds=['enquiry','vendor','contact','site','purchase','change'];

// The only inbound surface is the first tab. A row's meaning and target are
// taken from the stored edition, never from a cell containing a database ID.
export function inputRows(p,edition){
  const accepted=signed(p);
  const rows=[['TERRANODE',p.code,'Proposed','Master project  /  v'+edition],
    ['Private workspace','Edit blue cells in C only','','Review changes in the Hub before they take effect.']];
  const keys={};
  const add=(key,area,name,note)=>{
    keys[rows.length]=key;
    rows.push([area,compact(name),'',compact(note)]);
  };
  if(p.tasks[0])add('visit','Schedule',p.tasks[0].name,p.tasks[0].start+'  /  new start as YYYYMMDD');
  add('markup','Estimate','Markup on cost',p.markup+'%  /  enter a percentage');
  add('tax','Estimate','HST rate',p.tax+'%  /  draft prices only');
  quoteOptions.forEach((key,i)=>add('price.'+i,'Option '+(i+1),label(p,key),
    (filled(p.optionPrices?.[key])?'CAD '+p.optionPrices[key]:'Calculated')+'  /  before HST or AUTO'));
  if(!accepted){
    add('publish','Quotes','Publish revisions','Enter ALL or one option number from 1 to 4');
    add('note','Quotes','Revision note','Private to the team');
  }else{
    const account=billing(p);
    if(account.left>0){
      add('bill','Invoice',accepted.ref,'Before HST  /  CAD '+cad(account.left)+' available');
      add('label','Invoice','Milestone','Optional description');
      add('due','Invoice','Due date','YYYYMMDD  /  default 28 days');
    }
    for(const bill of p.invoices)if(balance(bill)>0){
      add('pay.'+bill.ref,'Payment',bill.ref,'Received in CAD  /  '+cad(balance(bill))+' due');
      add('date.'+bill.ref,'Payment date',bill.ref,'YYYYMMDD  /  default today');
    }
  }
  add('form','Intake','New entry','enquiry / vendor / contact / site / purchase / change');
  add('author','Intake','Contact or author','Required for a new entry');
  add('message','Intake','Description','Summary, work, change, idea or credentials');
  add('contact','Intake','Email or phone','For change requests, enquiries or registrations');
  add('company','Intake','Company or supplier','For registration or purchase');
  add('trade','Intake','Trade','For vendor registration');
  add('amount','Intake','Purchase amount','Before HST in CAD');
  add('needed','Intake','Needed by','YYYYMMDD for a purchase');
  add('reason','Intake','Reason','For a purchase');
  p.lines.forEach((line,i)=>{
    const values=[line.qty,line.waste,line.pack,line.fixed,...line.rates];
    fields.forEach((field,j)=>{
      if(!j&&line.dimensions?.some(filled))return;
      add('line.'+i+'.'+j,'Item '+(i+1)+' · '+field,line.name,
        quantity(values[j])+'  /  '+(j===0?line.unit:j===1?'%':j===2?'units per pack':j===3?'fixed CAD or AUTO':'CAD per unit'));
    });
  });
  return {rows,keys};
}

export function readInputs(tsv,schema){
  const lines=tsv.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/);
  const bad='The Inputs tab changed. Restore its layout and edit only the blue cells in column C.';
  requireInput(lines.length===schema.rows.length,bad);
  const edits={};
  for(const [i,row] of schema.rows.entries()){
    const cells=lines[i].split('\t'),key=schema.keys[i];
    requireInput(cells.length===4&&row.every((v,j)=>j===2&&key||cells[j]===v),bad);
    const value=cells[2].trim();
    if(!key||!value)continue;
    requireInput(value.length<=500&&!/^[=+@\-]/.test(value)&&!/[\x00-\x1f]/.test(value),'Use a plain value in C'+(i+1)+'.');
    edits[key]=value;
  }
  return edits;
}

function intake(data,p,e){
  if(!e.form){
    requireInput(!['message','author','contact','company','trade','amount','needed','reason'].some(k=>e[k]),'Choose an intake form.');
    return;
  }
  const type=e.form.toLowerCase();
  requireInput(kinds.includes(type)&&e.author&&e.message,'Provide the intake type, author and description.');
  const common={projectId:p.id,author:e.author,date:today()};
  const form={
    enquiry:{name:e.author,email:e.contact,company:e.company,idea:e.message,location:p.site},
    vendor:{name:e.author,email:e.contact,company:e.company,trade:e.trade,credentials:e.message},
    contact:{...common,name:p.client,method:'Other',summary:e.message},
    site:{...common,work:e.message},
    purchase:{...common,item:e.message,supplier:e.company,amount:e.amount,needed:e.needed&&day(e.needed),reason:e.reason},
    change:{projectId:p.id,name:e.author,contact:e.contact,detail:e.message}
  }[type];
  const row=draftEntry(type,form);
  linkDraft(row,data.projects,data.contacts);
  if(templates[type].person){
    // Contact permission is collected in the intake review, never inferred.
    row.projectId=p.id;
    row.clientId=p.clientId;
  }else{
    const result=submitEntry(row,data.projects,data.contacts);
    requireInput(!result.error,result.error||'Review the intake fields.');
  }
  data.entries.push(row);
  return row;
}

// A dry run and the locked approval both replay the same existing domain rules.
export function propose(data,project,edits){
  const next=structuredClone(data);
  const p=next.projects.find(x=>x.id===project&&!x.archivedOn);
  requireInput(p,'This project is no longer active.');
  const summary=[];
  const num=(value,precision=4)=>{
    requireInput(/^\d+(\.\d+)?$/.test(value)&&(value.split('.')[1]||'').length<=precision,'Check decimal places and use positive numbers.');
    return Number(value);
  };
  if(edits.visit){
    const task=p.tasks[0],start=day(edits.visit);
    requireInput(task&&/^\d{8}$/.test(edits.visit)&&validDate(start),'Use YYYYMMDD for the task start.');
    const delta=(Date.parse(start)-Date.parse(task.start))/86400000;
    task.end=shift(task.end,delta);
    task.start=start;
    summary.push(task.name+' starts '+start);
  }
  for(const key of ['markup','tax'])if(edits[key]){
    const value=num(edits[key],2);
    requireInput(value<=(key==='tax'?100:500),'Check markup and HST percentages.');
    summary.push((key==='tax'?'HST':'Markup')+'  '+p[key]+'% → '+value+'%');
    p[key]=value;
  }
  for(const [key,text] of Object.entries(edits).sort(([a],[b])=>a.localeCompare(b))){
    const [type,i,j]=key.split('.');
    if(type==='price'){
      const option=quoteOptions[i];
      const map=p.optionPrices??={};
      if(text.toUpperCase()==='AUTO')delete map[option];
      else map[option]=num(text,2);
      summary.push('Option '+(+i+1)+' · '+label(p,option)+' price before HST · '+text);
    }
    if(type==='line'){
      const line=p.lines[i],field=fields[j];
      const value=field==='fixed'&&text.toUpperCase()==='AUTO'?'':num(text,field==='fixed'?2:4);
      if(+j>=4)line.rates[j-4]=value;
      else line[field]=value;
      requireInput(line.rates.some(filled)||filled(line.fixed),'Each edited line needs a price or rate.');
      summary.push(line.name+' · '+field+' → '+text);
    }
  }
  checkEstimate(p);
  const publishing=[];
  requireInput(!edits.note||edits.publish,'Choose an option to publish with the revision note.');
  if(edits.publish){
    const which=edits.publish.toUpperCase();
    requireInput(!signed(p)&&(/^[1-4]$/.test(which)||which==='ALL'),'Choose ALL or an option from 1 to 4.');
    for(const option of which==='ALL'?quoteOptions:[quoteOptions[+which-1]]){
      const draft=proposal({...p,option});
      requireInput(draft.total>0&&draft.groups.length,'Check the estimate and fixed price for '+option+'.');
      publishing.push(draft);
      summary.push('Publish '+draft.ref+' · '+optionLabel(draft)+' · CAD '+cad(draft.total)+' incl. HST');
    }
    requireInput((edits.note||'').length<=180,'Keep the revision note under 181 characters.');
    if(edits.note)summary.push('Internal note · '+edits.note);
  }
  requireInput(edits.bill||!edits.label&&!edits.due,'Enter the invoice amount before HST.');
  if(edits.bill){
    const account=billing(p);
    requireInput(signed(p)&&(!edits.due||/^\d{8}$/.test(edits.due)),'Confirm the signed quote and due date.');
    const {bill,error}=invoiceDraft(account,{label:edits.label||account.next?.label||'Progress invoice',
      amount:edits.bill,due:edits.due?day(edits.due):shift(today(),28)});
    requireInput(!error,error);
    p.invoices.unshift({...bill,payments:[],savedAt:new Date().toISOString(),savedBy:'Terranode'});
    summary.push('Issue '+bill.ref+' against '+bill.quote+' · '+bill.label+' · CAD '+cad(bill.total)+' incl. HST · due '+bill.due);
  }
  for(const bill of p.invoices){
    const amount=edits['pay.'+bill.ref],date=edits['date.'+bill.ref];
    requireInput(!date||amount&&/^\d{8}$/.test(date),'Check the payment amount and date.');
    if(!amount)continue;
    const payment={id:uid(),amount:readAmount(amount),date:date?day(date):today()};
    requireInput(recordPayment(bill,payment),'Check the payment date and outstanding amount on '+bill.ref+'.');
    summary.push('Record CAD '+cad(payment.amount)+' on '+bill.ref+' · '+payment.date+' · balance '+cad(balance(bill)));
  }
  const entry=intake(next,p,edits);
  if(entry){
    const f=entry.fields;
    const details=[f.company,f.trade,f.email||f.contact,f.supplier,f.amount&&'CAD '+f.amount,f.needed,f.reason];
    summary.push([templates[entry.type].title,entry.status,edits.author,edits.message,...details].filter(Boolean).join(' · '));
  }
  if(summary.length)p.activity.unshift({label:'Reviewed project Sheet changes',date:today()});
  return {next,p,summary,publishing};
}
