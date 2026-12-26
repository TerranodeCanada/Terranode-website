// Rates are CAD. All calculated money is integer cents. Round each rate bucket
// independently before applying markup, in the same order as the takeoff.
export const buckets = ['Material','Labour','Equipment','Subtrade','Rental'];
export const units = 'ea LS hr day sf lf sq-m m m2 m3 ft yd3 kg tonne sheet set box roll bag pair week month allowance bin bar group'.split(' ');
export const categories = [
  'Site preparation, demolition & mobilization','Excavation, concrete, masonry & openings',
  'Framing & insulation','Plumbing rough-in','Electrical rough-in','Drywall, taping & fire separation',
  'Tile, glass & waterproofing','Doors, trim & hardware','HVAC rough-in','HVAC finishing',
  'Finish plumbing & gas','Electrical finishing & controls','Painting','Flooring, levelling & stairs',
  'Fire protection','Bathroom fixtures & accessories','Cabinetry & countertops','Lighting fixtures',
  'Equipment, subcontractors & rentals','Cleaning & handover','Additional work','Custom category 1','Custom category 2'
];
export const iso = (date = new Date()) => date.toLocaleDateString('sv-SE');
export function shift(day, delta) {
  const d = new Date(day+'T12:00:00');
  d.setDate(d.getDate() + delta);
  return iso(d);
}
export const uid = () => crypto.randomUUID();
export const filled = value => value !== '' && value != null;
export const sum = (items, fn) => items.reduce((n, item) => n + fn(item),0);

// Individual inputs have four decimal places. A product of four dimensions
// can have sixteen, so keep a numerator and denominator until pricing is done.
const scale = 10000n;
function decimal(input) {
  const [whole, fraction=''] = Number(input || 0).toFixed(4).split('.');
  return BigInt(whole) * scale + BigInt(fraction.padEnd(4,'0').slice(0,4));
}
const rounded = (n,d) => (n+d/2n)/d;
function safe(result) {
  if (!Number.isSafeInteger(result)) throw new RangeError('Amount exceeds preview limit');
  return result;
}
const round = (n,d) => safe(Number(rounded(n,d)));
// All measurement denominators are powers of ten. Convert only once, after
// forming the decimal, so large numerators do not lose their low digits.
function decimalText(units,divisor) {
  const fraction=String(units%divisor).padStart(String(divisor).length-1,'0').replace(/0+$/,'');
  return String(units/divisor)+(fraction?'.'+fraction:'');
}
function measurement(dimensions=[]) {
  const terms=dimensions.filter(filled);
  if(!terms.length)return null;
  const units=terms.reduce((n,v)=>n*decimal(v),1n);
  const divisor=scale**BigInt(terms.length);
  const text=decimalText(units,divisor);
  return {units,divisor,qty:String(Number(text))===text?Number(text):text};
}
export function quantityFromDimensions(dimensions) {
  return measurement(dimensions)?.qty??'';
}
export const cents = n => round(decimal(n)*100n,scale);
export const percent = (n,p) => round(BigInt(n)*decimal(p),100n*scale);

// Actuals are cumulative, pre-tax amounts. Preserve blank vs explicitly zero
// and allow pasting Canadian dollar amounts into the worksheet.
export function editActual(line,index,input) {
  const value=input.trim();
  if(value&&!/^\$?\s*(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,4})?|\.\d{1,4})$/.test(value))
    throw Error('Use a positive amount, zero or a blank field.');
  const amount=value.replace(/[$,\s]/g,'');
  if(+amount>1000000)throw Error('Enter a cost of $1,000,000 or less.');
  const actual=line.actual.slice();
  actual[index]=amount===''?'':String(Number(amount));
  return actualAmounts(actual);
}

function actualAmounts(actual) {
  if(!actual.some(filled))return {actual,logged:false,actualCost:null};
  // Actual Costs I8 rounds SUM(D8:H8) once, unlike estimated rate buckets.
  const units=actual.reduce((n,value)=>n+decimal(value),0n);
  return {actual,logged:true,actualCost:round(units*100n,scale)};
}

export function compareCosts(lines) {
  const recorded=lines.filter(l=>l.logged);
  const actual=sum(recorded,l=>l.actualCost);
  const matched=sum(recorded,l=>l.cost);
  return {recorded,actual,matched,variance:actual-matched};
}

export function price(line, markup) {
  const {units,divisor,qty}=measurement(line.dimensions)??{units:decimal(line.qty),divisor:scale,qty:line.qty};
  const pack=decimal(line.pack);
  let material=units*(100n*scale+decimal(line.waste)),basis=divisor*100n*scale;
  let packs=null;
  if(pack){
    // Takeoff AE: ROUNDUP(ROUND(net * (1 + waste) / pack, 9), 0).
    const precision=1000000000n;
    const ratio=rounded(material*scale*precision,basis*pack);
    const count=(ratio+precision-1n)/precision;
    packs=safe(Number(count));
    material=count*pack;
    basis=scale;
  }
  const costs = buckets.map((_,i) => {
    const rate = decimal(line.rates[i])*100n;
    if (i === 0) return line.supply === 'Client' ? 0 : round(material*rate,basis*scale);
    return round(units*rate,divisor*scale);
  });
  const cost=safe(sum(costs,v=>v));
  const sell=filled(line.fixed)?cents(line.fixed):safe(cost+percent(cost,markup));
  return {...line,qty,costs,cost,sell,packs,planned:Number(decimalText(material,basis)),...actualAmounts(line.actual)};
}

// Settings C42 / F42. Blank uses markup. Zero is an explicit fixed amount.
export function optionPrice(project) {
  const value=project.optionPrices?.[project.option];
  if(!filled(value))return null;
  if(!['number','string'].includes(typeof value)||!/^\d+(?:\.\d{1,2})?$/.test(String(value))||+value>999999999.99)
    throw new RangeError('Enter a price from $0 to $999,999,999.99 with up to two decimal places.');
  return cents(value);
}

// AK and BN use the original line order, even after a visual move. Distribute
// the difference of rounded running totals so cents always reconcile.
function allocate(lines,target) {
  const flexible=lines.filter(l=>!filled(l.fixed));
  const reserve=safe(sum(lines,l=>filled(l.fixed)?l.sell:0));
  const weight=safe(sum(flexible,l=>l.cost));
  if(target<reserve)return 'The option price is below the fixed line total of $'+(reserve/100).toFixed(2)+'. Raise it or clear it.';
  if(!weight&&target!==reserve)return 'Add a cost to an unfixed line or match the fixed line total of $'+(reserve/100).toFixed(2)+'.';
  if(!weight)return '';
  const remaining=BigInt(target-reserve);
  let running=0n,previous=0;
  flexible.sort((a,b)=>(a.priceOrder??Infinity)-(b.priceOrder??Infinity));
  for(const l of flexible){
    running+=BigInt(l.cost);
    const amount=round(remaining*running,BigInt(weight));
    l.sell=amount-previous;
    previous=amount;
  }
  return '';
}

// Stable keys preserve existing Q1/Q2 references even when the display names change.
export const quoteOptions=['Base','Extended','Premium','Signature'];
export const optionNumber=option=>quoteOptions.indexOf(option)+1;
export const optionLabel=q=>q.scopeTitle||q.option;
export const signed = p=>p.quotes?.find(q=>q.status==='Accepted');
export const planningOption = p=>signed(p)?.option??p.option;
const includesLine=(line,option)=>line.scope==='Both'||line.scope===option;

// Takeoff BI6 selects the working quote. BI7 independently selects the
// planning option. Use current line IDs, including internal purchases.
function costPlan(project,lines,cost) {
  const option=planningOption(project);
  const unmatched=[];
  const same=option===project.option;
  const planned=same?lines:[];
  for(const l of project.lines){
    if(includesLine(l,option)){
      if(!same)planned.push(price(l,0));
    }else if(l.actual.some(filled)){
      unmatched.push({id:l.id,name:l.name,scope:l.scope,actualCost:actualAmounts(l.actual).actualCost});
    }
  }
  return {option,lines:planned,cost:same?cost:safe(sum(planned,l=>l.cost)),unmatched};
}

export function totals(project) {
  const target=optionPrice(project);
  const lines = project.lines.filter(l => includesLine(l,project.option))
    .map(l => price(l,target===null?project.markup:0));
  const pricingError=target===null?'':allocate(lines,target);
  if(pricingError)for(const l of lines)l.sell=null;
  const quoted=lines.filter(l=>l.quote);
  const cost=safe(sum(lines,l=>l.cost));
  const estimateSales=pricingError?null:safe(sum(lines,l=>l.sell));
  const sales=pricingError?null:sum(quoted,l=>l.sell);
  const tax=pricingError?null:percent(sales,project.tax);
  const total=pricingError?null:safe(sales+tax);
  const breakdown = buckets.map((_,i) => sum(lines,l => l.costs[i]));
  const plan=costPlan(project,lines,cost);
  return {lines,quoted,cost,sales,tax,total,target,pricingError,estimateSales,
    profit:pricingError?null:estimateSales-cost,quoteProfit:pricingError?null:sales-cost,breakdown,plan,...compareCosts(plan.lines)};
}

// Settings F29:G33. All shares are percentages. The final active
// milestone receives exactly what remains after earlier cent rounding.
export const defaultPlan=[
  ['Agreement signed',20],['Site preparation complete',25],['Midpoint review',25],
  ['Substantial completion',25],['Final walkthrough and handover',5]
].map(([label,share])=>({label,share}));

export function paymentSchedule(sales,plan=defaultPlan) {
  if(!Array.isArray(plan)||plan.length>5||plan.some(row=>typeof row?.label!=='string'||
    !row.label.trim()||row.label.length>85||!Number.isFinite(row.share)||row.share<=0||
    row.share>100||Number(row.share.toFixed(2))!==row.share)||sum(plan,row=>cents(row.share))!==10000)
    throw Error('Name each payment and allocate exactly 100% across up to five milestones.');
  let left=sales;
  return plan.map(({label,share},i)=>{
    const amount=i===plan.length-1?left:Math.min(left,percent(sales,share));
    left-=amount;
    return {label:label.trim(),share,amount};
  });
}

export function proposal(p) {
  const {quoted,sales,tax,total,pricingError} = totals(p);
  const rev = p.quotes.filter(q => q.option===p.option).length + 1;
  const ref = 'TN-'+p.code+'-Q'+optionNumber(p.option)+'-R'+String(rev).padStart(2,'0');
  const groups = pricingError?[]:categories.map((name,i) => {
    const rows = quoted.filter(l=>l.cat===i);
    return {name, amount: sum(rows,l=>l.sell), items:rows.filter(l=>l.detail!=='Hide line')
      .map(l=>({name:l.name,qty:l.qty,unit:l.unit,amount:l.detail==='Hide price'?null:l.sell}))};
  }).filter((_,i)=>quoted.some(l=>l.cat===i));
  const scopeTitle=p.optionTitles?.[p.option]?.trim();
  return {ref, groups, option:p.option,...(scopeTitle?{scopeTitle}:{}), name:p.name, client:p.client, site:p.site,
    taxRate:p.tax, terms:p.terms, validity:p.validity, date:iso(), sales,tax,total,
    summaryOnly:p.summaryOnly===true,schedule:sales==null?[]:paymentSchedule(sales,p.paymentPlan)};
}
export function blankProject() {
  return {id:uid(), name:'',code:'',client:'',site:'',phase:'Planning',cover:0,markup:10,tax:13,
    option:'Base',optionPrices:{},validity:7,terms:'',lines:[],tasks:[],quotes:[],invoices:[],activity:[]};
}
export const phases=['Planning','In progress','On hold','Complete'];

// Project codes are independent of the internal project ID and of the
// references on saved documents. Only pass editable fields to the project.
export function projectEdits(fields,projects,current) {
  const values={},errors={};
  const text=key=>String(fields[key]??'').trim();
  for(const [key,label] of Object.entries({name:'project name',code:'project ID',client:'client name',site:'location'})){
    values[key]=text(key);
    if(!values[key])errors[key]='Enter a '+label+'.';
  }
  if(values.code){
    if(!/^[a-zA-Z0-9_-]{1,26}$/.test(values.code))errors.code='Use letters, numbers, underscores or dashes.';
    values.code=values.code.toUpperCase();
    if(projects.some(p=>p.id!==current?.id&&p.code.toUpperCase()===values.code))
      errors.code='This project ID is already in use.';
  }
  values.terms=text('terms');
  for(const [key,max] of [['markup',500],['tax',100],['validity',365]]){
    const raw=text(key);
    const days=key==='validity';
    values[key]=Number(raw);
    if(!raw||!Number.isFinite(values[key])||values[key]<(days?1:0)||values[key]>max||
       Number(values[key].toFixed(days?0:2))!==values[key])
      errors[key]=days?'Enter 1 to 365 whole days.':'Use 0 to '+max+'% with up to two decimals.';
  }
  values.phase=text('phase');
  values.option=text('option');
  values.cover=Number(fields.cover);
  if(!phases.includes(values.phase))errors.phase='Select a phase.';
  if(!quoteOptions.includes(values.option))errors.option='Select a scope.';
  if(!text('cover')||![0,1,2].includes(values.cover))errors.cover='Select a cover.';
  const changed=Object.keys(values).filter(key=>values[key]!==current?.[key]);
  return {values,errors,changed};
}
export function blankLine(cat=0) {
  return {id:uid(),dimensions:[],cat,name:'',trade:'',qty:1,unit:'LS',rates:['','','','',''],supply:'Contractor',
    waste:0,pack:'',fixed:'',scope:'Both',quote:true,detail:'Show price',actual:['','','','',''],
    receipt:'',supplier:'',order:'To order',reference:'',need:'',taskId:'',lead:''};
}

// The estimate and the item editor share the same inclusion and display flags.
export function editItem(line,key,value) {
  if(key==='display')return {...line,quote:value!=='Exclude',detail:value==='Exclude'?line.detail:value};
  if(key.startsWith('rate')){
    const rates=line.rates.slice();
    rates[+key.slice(-1)]=value;
    if(!rates.some(filled)&&!filled(line.fixed))throw Error('Enter a rate, including zero, or a fixed price.');
    return {...line,rates};
  }
  if(key==='fixed'&&!filled(value)&&!line.rates.some(filled))throw Error('Enter a rate before removing the fixed price.');
  if(key==='qty'){
    if(!(+value>0)||+value>1000000||Number((+value).toFixed(4))!==+value)
      throw Error('Enter a positive quantity with up to four decimal places.');
    return {...line,qty:value,dimensions:[]};
  }
  return {...line,[key]:value};
}

// Assign sequence numbers lazily, just before the first visual reorder.
// New work always follows the numbered rows in the pricing calculation.
export function keepPriceOrder(before,moved){
  let next=before.reduce((n,l)=>Math.max(n,(l.priceOrder??-1)+1),0);
  const order=new Map(before.map(l=>[l.id,l.priceOrder??next++]));
  return moved.map(l=>({...l,priceOrder:order.get(l.id)}));
}

// Anchor to an item ID, never to an index in the filtered worksheet.
// An unanchored drop (e.g. onto a heading) goes to the end of the category.
export function moveLine(lines,id,{cat,anchor,after=false}) {
  const line=lines.find(l=>l.id===id);
  if(!line||!Number.isInteger(cat)||!categories[cat])return lines;
  const group=lines.filter(l=>l.cat===cat);
  const peers=group.filter(l=>l!==line);
  const target=anchor?peers.findIndex(l=>l.id===anchor):peers.length;
  if(target<0)return lines;
  const position=anchor&&after?target+1:target;
  if(position===group.indexOf(line))return lines;

  const result=lines.filter(l=>l!==line);
  const before=peers[position];
  const index=before?result.indexOf(before):peers.length?result.indexOf(peers.at(-1))+1:result.length;
  result.splice(index,0,{...line,cat});
  return result;
}

// Keep the reviewed document intact. Only the decision state changes later.
export function saveRevision(p,draft) {
  if(!draft.groups.length||p.quotes.some(q=>q.ref===draft.ref||q.status==='Accepted'))return false;
  for(const q of p.quotes){
    if(q.option===draft.option&&q.status==='Pending')q.status='Superseded';
  }
  // Owner-only allocation. An invoice uses the accepted selling price even
  // after edits to the takeoff. A hidden line gets only a category caption.
  const claims=totals({...p,option:draft.option}).quoted.filter(l=>l.sell>0).map(l=>({
    id:l.id,name:l.name,caption:l.detail==='Hide line'?categories[l.cat]:l.name,amount:l.sell
  }));
  p.quotes.unshift({...structuredClone(draft),claims,status:'Pending',savedAt:new Date().toISOString(),savedBy:'Terranode'});
  return true;
}

export function decideRevision(p,ref,decision) {
  const q=p.quotes.find(q=>q.ref===ref);
  if(q?.status!=='Pending'||!['Accepted','Declined'].includes(decision))return false;
  q.status=decision;
  q.decided=iso();
  q.decidedAt=new Date().toISOString();
  q.decidedBy=q.client;
  if(decision==='Accepted'){
    for(const other of p.quotes)if(other.status==='Pending')other.status='Superseded';
  }
  return true;
}
