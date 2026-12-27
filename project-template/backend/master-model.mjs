import {blankLine,buckets,categories,editItem,keepPriceOrder,moveLine,quoteOptions,optionLabel,proposal,uid,units,shift,signed,filled} from '../model.mjs';
import {displaySetting} from '../quote-display.mjs';
import {jobCategories,orderStates,quoteModes,scopeOptions,taskStates} from './master-fields.mjs';
import {balance,billing,invoiceDraft,readAmount,recordPayment,validDate} from '../billing.mjs';
import {draftEntry,linkDraft,submitEntry,templates} from '../intake-data.mjs';
import {checkEstimate,requireThat,today} from './rules.mjs';

const cad=n=>n==null?'':(n/100).toFixed(2);
const day=n=>n.slice(0,4)+'-'+n.slice(4,6)+'-'+n.slice(6);
const label=(p,key)=>p.optionTitles?.[key]||key;
const requireInput=(v,msg)=>requireThat(v,412,msg);
const fields=['qty','waste','pack','fixed',...buckets];
const kinds=['enquiry','vendor','contact','site','purchase','change'];

// Never trust a Sheet to choose a project, recipient or field. The server
// holds the review layout for this edition. Legacy sheets keep their original
// column-C reader until all pending proposals have been resolved.
function readReview(lines,schema,positions){
  const bad='Check the Sheet layout. Move complete Takeoff item rows by the row number. Keep the headings and Overview in place.';
  requireInput(lines.length===schema.rows.length,bad);
  const edits={};
  for(const [i,row] of schema.rows.entries()){
    const cells=lines[i].split('\t');
    requireInput(cells.length<=row.length,bad);
    for(const [j,expected] of row.entries()){
      const key=schema.keys[i+':'+j];
      let value=(cells[j]??'').trim();
      if(!key){
        if(schema.preview?.includes(i)&&[1,4,7].includes(j))continue;
        requireInput(value===expected.trim(),bad);
        continue;
      }
      if(value==='·')continue;
      const where=schema.locations[key];
      requireInput(value&&value.length<=500&&!/^[=+@#\-]/.test(value)&&!/[\x00-\x1f]/.test(value),
        'Check '+where+'. Use a plain value and keep the Overview formulas.');
      if(value==='Clear'){
        if(/^price\.|^line\.\d+\.3$/.test(key))value='AUTO';
        else requireInput(/^(dim|actual|receipt|order)\.|^line\.\d+\.[245678]$/.test(key),'Restore the value in '+where+'.');
      }
      if(['due','needed'].includes(key)||key.startsWith('date.'))value=value.replaceAll('-','');
      edits[key]=value;
    }
  }
  if(schema.movement)readOrder(edits,schema.movement,bad,positions);
  return edits;
}

// Only the positions of known rows are read. The edition binds each key to
// the original record. Never infer identity from the description or row index.
function readOrder(edits,{positions,first,last},bad,observed){
  const used=new Set(),ordered=[];
  let moved=false;
  for(const [key,start] of Object.entries(positions)){
    const n=Number(edits[key]??start);
    requireInput(Number.isInteger(n)&&n>first&&n<=last&&!used.has(n),bad);
    if(observed)observed[key]=n;
    used.add(n);
    delete edits[key];
    const [kind,i]=key.split('.');
    if(kind==='slot'&&!edits['item.'+i+'.name'])continue;
    if(n!==start)moved=true;
    ordered.push({key,n,start});
  }
  if(!moved)return;
  ordered.sort((a,b)=>a.n-b.n);
  // A blank starter can be parked in another section without proposing an edit.
  if(ordered.some(({start},i)=>i&&start<ordered[i-1].start)||
    Object.keys(edits).some(k=>k.startsWith('category.')||/^item\.\d+\.name$/.test(k)))
    edits.sequence=ordered.map(x=>x.key);
}

export function readInputs(tsv,schema,observed){
  const lines=tsv.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/);
  if(schema.version>=2)return readReview(lines,schema,observed);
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
  const type=e.form.toLowerCase()==='inquiry'?'enquiry':e.form.toLowerCase();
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

// Assemble each starter row from server-mapped cells. A partial row never
// creates an unnamed item, and its blank neighbours have no effect.
function additions(edits,kind){
  const slots=[];
  for(const [key,value] of Object.entries(edits)){
    const [type,i,field]=key.split('.');
    if(type===kind)(slots[i]??={})[field]=value;
  }
  return slots.flatMap((v,i)=>({...v,slot:i}));
}

const categoryOf=name=>categories.includes(name)?categories.indexOf(name):jobCategories.indexOf(name);

function setDisplay(line,text,summaryOnly){
  const mode=quoteModes.get(text);
  requireInput(line&&mode&&(!summaryOnly||mode!=='Show price'),'Choose a display option from the Client quote list.');
  return editItem(line,'display',displaySetting(mode,line,summaryOnly));
}

// Apply moves last so that simultaneous rate, dimension and sourcing edits
// always refer to the original line. Reordering must not shift rounding cents.
function arrange(p,edits,byKey,summary){
  const before=p.lines;
  const moves=new Map();
  for(const [key,value] of Object.entries(edits)){
    if(!key.startsWith('category.'))continue;
    const line=byKey.get('row.'+key.split('.')[1]),cat=categoryOf(value);
    requireInput(line&&cat>=0,'Choose a main category from Move to.');
    if(line.cat===cat)continue;
    moves.set(line.id,cat);
    summary.push('Move '+line.name+' · '+categories[line.cat]+' → '+categories[cat]);
  }
  if(!edits.sequence&&!moves.size)return;
  let moved=before;
  if(edits.sequence){
    const ids=edits.sequence.map(key=>byKey.get(key)?.id);
    requireInput(ids.length===before.length&&!ids.includes(undefined)&&new Set(ids).size===before.length,
      'Check the Takeoff rows. Drag the whole item using its row number.');
    const rank=new Map(ids.map((id,i)=>[id,i]));
    moved=before.map(l=>moves.has(l.id)?{...l,cat:moves.get(l.id)}:l)
      .sort((a,b)=>a.cat-b.cat||rank.get(a.id)-rank.get(b.id));
    for(const [cat,title] of categories.entries()){
      const prior=before.filter(l=>l.cat===cat&&!moves.has(l.id));
      const current=moved.filter(l=>l.cat===cat);
      const retained=current.filter(l=>!moves.has(l.id));
      if(retained.some((l,i)=>l.id!==prior[i]?.id))
        summary.push('Reorder '+title+' · '+current.map(l=>l.name).join(' → '));
    }
    if(!moves.size&&summary.length===0)return;
  }else{
    // A dropdown selection, like a drop onto the website heading, appends.
    for(const [id,cat] of moves)moved=moveLine(moved,id,{cat});
  }
  p.lines=keepPriceOrder(before,moved);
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
  const byKey=new Map(p.lines.map((l,i)=>['row.'+i,l]));
  for(const v of additions(edits,'item')){
    const scope=v.scope||'All',unit=v.unit||'LS',cat=categoryOf(v.category||'Additional');
    requireInput(v.name&&v.name.length<=100&&v[0]&&+v[0]>0,'Give each new item a name and a positive quantity.');
    requireInput(cat>=0&&units.includes(unit)&&scopeOptions.includes(scope),'Use the category, unit and scope lists for new items.');
    const line={...blankLine(cat),name:v.name,unit,scope:scope==='All'?'Both':quoteOptions[+scope-1],
      qty:num(v[0]),waste:v[1]?num(v[1]):0,pack:v[2]?num(v[2]):'',fixed:v[3]?num(v[3],2):'',
      rates:buckets.map((_,i)=>v[i+4]?num(v[i+4]):'')};
    requireInput(filled(line.fixed)||line.rates.some(filled),'Enter a rate or a fixed price for '+line.name+'.');
    if(v.display)Object.assign(line,setDisplay(line,v.display,p.summaryOnly));
    byKey.set('slot.'+v.slot,line);
    p.lines.push(line);
    summary.push(['Add '+line.name,categories[cat],scope==='All'?'All options':'Option '+scope,line.qty+' '+unit,
      v.display,line.waste&&line.waste+'% waste',line.pack&&'Pack '+line.pack,filled(line.fixed)&&'Fixed $'+line.fixed,
      ...line.rates.map((rate,i)=>filled(rate)&&buckets[i]+' $'+rate)].filter(Boolean).join(' · '));
  }
  for(const v of additions(edits,'activity')){
    const {name,start,end=start,status='Planned'}=v;
    requireInput(name&&name.length<=100&&start&&validDate(start)&&validDate(end)&&start<=end&&taskStates.includes(status),
      'Give new tasks a name, a start date (YYYY-MM-DD) and a valid finish and status.');
    p.tasks.push({id:uid(),name,start,end,status});
    summary.push(['Add task '+name,start+' to '+end,status].join(' · '));
  }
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
    if(type==='display'){
      p.lines[i]=setDisplay(p.lines[i],text,p.summaryOnly);
      summary.push(p.lines[i].name+' · client quote → '+text);
    }
    if(type==='task'){
      const task=p.tasks[i];
      if(j==='status')requireInput(taskStates.includes(text),'Use Planned, In progress or Complete.');
      else requireInput(validDate(text),'Use YYYY-MM-DD for task dates.');
      summary.push(task.name+' · '+j+' · '+task[j]+' → '+text);
      task[j]=text;
    }
    if(['dim','actual','order','receipt'].includes(type)){
      const line=p.lines[i],clear=text==='Clear';
      let name=j;
      if(type==='dim'||type==='actual'){
        const values=type==='dim'?(line.dimensions??=[]):line.actual;
        values[j]=clear?'':num(text);
        name=type==='dim'?'measurement '+(+j+1):'actual '+buckets[j];
      }else if(type==='order'){
        if(j==='order')requireInput(orderStates.includes(text),'Use To order, Ordered or Received.');
        if(j==='lead'&&!clear)requireInput(/^\d+$/.test(text)&&+text<=3650,'Use 0 to 3650 whole lead days.');
        requireInput(text.length<=100,'Keep order details under 101 characters.');
        line[j]=clear?'':j==='lead'?+text:text;
      }else{
        name='receipt';
        line.receipt=clear?'':text;
      }
      summary.push(line.name+' · '+name+' → '+text);
    }
    if(type==='price'){
      const option=quoteOptions[i];
      const map=p.optionPrices??={};
      if(text.toUpperCase()==='AUTO')delete map[option];
      else map[option]=num(text,2);
      summary.push('Option '+(+i+1)+' · '+label(p,option)+' price before HST · '+text);
    }
    if(type==='line'){
      const line=p.lines[i],field=fields[j];
      const value=text==='Clear'||field==='fixed'&&text.toUpperCase()==='AUTO'?'':num(text,field==='fixed'?2:4);
      if(+j>=4)line.rates[j-4]=value;
      else line[field]=value;
      summary.push(line.name+' · '+field+' → '+text);
    }
  }
  // Validate the final state, so moving a rate or changing both dates is atomic.
  for(const key of Object.keys(edits)){
    const [kind,index]=key.split('.');
    const l=p.lines[index];
    if(kind==='line')requireInput(l.rates.some(filled)||filled(l.fixed),'Each edited line needs a price or rate.');
    if(kind==='dim')requireInput(l.dimensions.some(filled),'Keep at least one measurement on a measured line.');
    if(kind==='task')requireInput(p.tasks[index].start<=p.tasks[index].end,'The task must finish on or after its start.');
  }
  arrange(p,edits,byKey,summary);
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
