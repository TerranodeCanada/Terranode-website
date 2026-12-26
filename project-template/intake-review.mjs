import {btn,e,icon,options,money,date} from './ui.mjs';
import {buckets,totals,planningOption} from './model.mjs';
import {readAmount,signed,billing} from './billing.mjs';
import {templates,allFields,possibleMatches,needsReview} from './intake-data.mjs';
import {editor} from './forms.mjs';

const command=(label,id,primary=false)=>btn('intakeDecide',label,'',primary?'btn primary':'link',id);
const jump=(label,id)=>btn('intakeJump',e(label)+icon('ArrowUpRight',15),'','link',id);
const pair=(key,value,wide=false)=>value?`<div class="${wide?'full':''}"><dt>${e(key)}</dt><dd>${e(value)}</dd></div>`:'';
export const stateBadge=record=>`<span class="hub-badge ${needsReview(record)?'hold':record.status==='Draft'?'planning':record.status==='Declined'?'':'running'}">${e(record.expense?'Posted':record.status==='Review'?'To review':record.status)}</span>`;

export function responseDetail(r,p,person,readOnly=false) {
  const closed=p?.archivedOn;
  const d=r.decision;
  const fields=allFields(r.type).map(({key,type,label,wide})=>{
    const value=r.fields[key];
    if(!value||type==='project')return '';
    if(type==='checkbox')return pair('Permission to contact','Confirmed',true);
    const answer=type==='money'?money(readAmount(value),true):type==='date'?date(value,true):value;
    return pair(label,answer,wide);
  }).join('');
  const linkedLine=p?.lines.find(x=>x.id===r.lineId);
  const projectLinks=`<div class="intake-links">${p?jump(p.name,'project'):''}${person?jump(person.name,'person'):''}</div>`;
  const note=r.shared?pair('Client summary in preview',r.shared,true):'';
  const expense=r.expense?pair('Actual cost · '+r.expense.bucket,money(readAmount(r.expense.amount),true))+pair('Receipt',r.expense.receipt):'';
  const decision=d?`<h3>${e(r.status)} · ${date(d.date,true)}</h3><dl>
    ${pair('Reason',d.reason,true)}${pair('Approval reference',d.evidence,true)}
    ${pair('Estimate item',d.label,true)}${r.baseline?pair('Original subtotal',money(r.baseline.sales,true))+pair('Price change',money(Math.round(Number(d.amount)*100),true))+pair('Accepted quote',d.quote)+
      (d.cost?pair('Original cost',money(r.baseline.cost,true))+pair('Estimated cost · '+d.bucket,money(readAmount(d.cost),true)):'')+
      pair('Schedule',r.finish?r.baseline.task+' · '+date(r.baseline.finish,true)+' → '+date(r.finish,true):'No date change',true):''}
    ${expense}</dl>`:'';
  const actions=[];
  if(closed)actions.push(jump('Open archived project','project'));
  else if(needsReview(r)){
    const label={enquiry:'Review enquiry',vendor:'Review vendor',purchase:'Review purchase',change:'Review change'};
    actions.push(command('Decline','decline'),command(label[r.type],'approve',true));
  }else if(r.status==='Logged'&&r.type==='site'){
    if(r.shared)actions.push(command('Remove summary','withdraw'));
    actions.push(command(r.shared?'Edit summary':'Write client summary','summary',true));
  }else if(r.status==='Logged'&&r.type==='contact'&&r.fields.next&&!r.completed){
    actions.push(command('Complete follow-up','complete',true));
  }else if(r.status==='Approved'&&linkedLine){
    if(r.type==='purchase'){
      actions.push(jump('Sourcing','Sourcing'),r.expense||linkedLine.receipt?jump('Actual costs','Actual costs'):command('Log expense','expense',true));
    }else actions.push(jump('Estimate','Estimate'),jump('Schedule','Schedule'));
  }else if(person&&r.type==='vendor')actions.push(jump('Open vendor','person'));
  else if(p)actions.push(jump('Open project','project'));
  if(!actions.length)actions.push(btn('intakeActivity','Back to activity','ArrowLeft','link'));
  return `<div class="intake-scroll intake-reading">
    <div class="split">${stateBadge(r)}<small>Received ${date(r.submitted,true)}</small></div>
    ${!readOnly&&(p||person)?projectLinks:''}${closed&&!readOnly?'<p>Reopen the archived project to make changes.</p>':''}
    <dl>${fields}${note}${r.completed?pair('Follow-up completed',date(r.completed,true),true):''}</dl>
    ${decision}
    ${r.lineId&&!linkedLine?'<p>The linked line was removed from the project. This record is retained for reference.</p>':''}
  </div>`+(readOnly?'':`<div class="intake-footer">${actions.join('')}</div>`);
}

const input=(label,name,value='',attrs='',cls='')=>`<label class="${cls}">${label}<input name="${name}" value="${e(value)}" ${attrs}></label>`;
const area=(label,name,value='',limit=800)=>`<label class="full">${label}<textarea name="${name}" rows="4" maxlength="${limit}" required>${e(value)}</textarea></label>`;
const hint=message=>`<p class="full hint">${e(message)}</p>`;
const evidence=input('Approval reference','evidence','','required maxlength="200" placeholder="Email, meeting date or document reference"','full');
const dollars='required type="number" min="0" step="0.01" max="1000000" inputmode="decimal"';
const bucket=`<label>Cost type<select name="bucket">${options(buckets,'Material')}</select></label>`;

function profileDecision(r,contacts){
  const client=r.type==='enquiry',kind=templates[r.type].person;
  const f=r.fields,known=possibleMatches(r,contacts);
  const people=contacts.filter(c=>c.kind===kind).sort((a,b)=>Number(known.includes(b))-Number(known.includes(a))||a.name.localeCompare(b.name));
  const selected=r.clientId||r.vendorId||(known.length?'':'new');
  const choices=[['','Choose a profile…'],['new','Create new '+kind+' · '+(f.company||f.name)],
    ...people.map(c=>[c.id,(known.includes(c)?'Possible match · ':'')+c.name+(c.email?' · '+c.email:'')])];
  const note=known.length?'Check the possible match before creating a profile. Linking keeps existing contact details.':
    'Link an existing profile or create a new one.';
  const select=`<label class="full">${client?'Client':'Vendor'} profile<select name="person" required>${options(choices,selected)}</select></label>`;
  if(client){
    const proposed=((f.company||f.name)+' · '+f.space.split(' / ')[0]).slice(0,70);
    return editor('Review enquiry',hint(note)+select+
      input('Project name','name',proposed,'required maxlength="70"','full')+
      input('Project lead (optional)','lead','','maxlength="70"','full')+
      hint('A blank project will be created at '+f.location+' and linked to the chosen client.'),'Create project');
  }
  return editor('Review vendor',hint(note)+select+
    `<div class="full"><b>${e(f.trade)}</b><p>${e(f.credentials||'No credentials provided.')}</p></div>
    <label class="full check"><input type="checkbox" name="reviewed" required> I reviewed the registration and qualifications.</label>`+
    hint('This saves a directory record. Assign projects separately from the vendor profile.'),'Save vendor');
}

export function decisionForm(r,action,p,contacts) {
  const f=r.fields;
  switch(action){
    case 'decline':return editor('Decline request',area('Internal reason','reason')+hint('This closes the request without sending a message.'),'Decline');
    case 'discard':return editor('Discard draft?',hint('This will remove this unfinished entry from Drafts.'),'Discard draft');
    case 'complete':return editor('Complete follow-up?',hint(f.next),'Mark complete');
    case 'summary':return editor('Client summary',hint('Only this text will appear in the client preview for '+p.name+'. Your site notes remain internal.')+
      area('Message for the client','summary',r.shared)+
      '<label class="full check"><input required type="checkbox" name="reviewed"> I reviewed this summary for the client.</label>','Show in client view');
    case 'withdraw':return editor('Remove client summary?',hint('The internal site log will stay on file.'),'Remove summary');
    case 'expense':return editor('Record actual cost',hint(f.item+' · '+p.name)+
      input('Cost before HST (CAD)','amount','','required type="number" min="0.01" max="1000000" step="0.01" inputmode="decimal"')+bucket+
      input('Receipt or invoice reference','receipt','','required maxlength="160"','full')+
      hint('This records one expense against the approved sourcing item. No payment is sent.'),'Record expense');
    case 'approve':{
      if(templates[r.type].person)return profileDecision(r,contacts);
      if(r.type==='purchase')return editor('Review purchase',
        hint(f.item+' · '+money(readAmount(f.amount),true)+' · '+p.name)+evidence+
        hint('Adds a sourcing item in '+planningOption(p)+' scope. Client pricing stays unchanged. Record actual costs separately with a receipt.'),'Approve purchase');
      const quote=signed(p);
      const jobs=p.tasks.filter(t=>t.status!=='Complete').map(t=>[t.id,t.name+' · ends '+date(t.end,true)]);
      return editor('Review project change',
        (quote?hint(quote.ref+' · '+quote.option+' · Contract '+money(billing(p).contract,true)+' before HST')+
          '<input type="hidden" name="quote" value="'+e(quote.ref)+'">':hint(p.name+' · '+p.option+' scope · Current subtotal '+money(totals(p).sales,true)))+
        input('Description for the estimate','label','','required maxlength="85"','full')+
        input('Estimated cost (optional)','cost','','type="number" min="0" step="0.01" max="1000000" inputmode="decimal"')+bucket+
        input(quote?'Change before HST · negative for credit':'Added price before HST (CAD)','amount','',quote?dollars.replace('min="0"','min="-1000000"'):dollars)+
        input('Shift finish by days (+ or –)','days','0','required type="number" min="-365" max="365" step="1"')+
        `<label class="full">Schedule task<select name="task">${options([['','No schedule change'],...jobs],'')}</select></label>`+
        evidence+hint(quote?'Use a unique approval reference. This updates the billable balance and keeps the signed quote intact.':'Adds a line to the working estimate. Only the selected task finish will move. Saved quotes and invoices stay intact.'),'Approve & apply');
    }
  }
}
