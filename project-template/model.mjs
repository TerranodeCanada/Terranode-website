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

// Inputs have at most four decimal places. Normalize scientific notation first.
const scale = 10000n;
function decimal(input) {
  const [whole, fraction=''] = Number(input || 0).toFixed(4).split('.');
  return BigInt(whole) * scale + BigInt(fraction.padEnd(4,'0').slice(0,4));
}
function round(n, d) {
  const result = Number((n + d/2n)/d);
  if (!Number.isSafeInteger(result)) throw new RangeError('Amount exceeds preview limit');
  return result;
}
export function quantityFromDimensions(dimensions) {
  const terms=dimensions.filter(filled);
  if(!terms.length)return '';
  const product=terms.reduce((n,term)=>n*decimal(term),1n);
  return round(product,scale**BigInt(terms.length-1))/Number(scale);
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
  const logged=actual.some(filled);
  return {actual,logged,actualCost:logged?sum(actual,cents):null};
}

export function compareCosts(lines) {
  const recorded=lines.filter(l=>l.logged);
  const actual=sum(recorded,l=>l.actualCost);
  const matched=sum(recorded,l=>l.cost);
  return {recorded,actual,matched,variance:actual-matched};
}

export function price(line, markup) {
  const qty = decimal(line.qty);
  const pack = decimal(line.pack);
  const withWaste = qty*(100n*scale + decimal(line.waste));
  const divisor = 100n*scale;
  const planned = pack ? ((withWaste + divisor*pack - 1n)/(divisor*pack))*pack*divisor : withWaste;
  const costs = buckets.map((_,i) => {
    const rate = decimal(line.rates[i])*100n;
    if (i === 0) return line.supply === 'Client' ? 0 : round(planned*rate,divisor*scale*scale);
    return round(qty*rate,scale*scale);
  });
  const cost = sum(costs, v => v);
  const sell = filled(line.fixed) ? cents(line.fixed) : cost+percent(cost,markup);
  return {...line,costs,cost,sell,planned:Number(planned)/Number(divisor*scale),...actualAmounts(line.actual)};
}
export function totals(project) {
  const lines = project.lines.filter(l => l.scope === 'Both' || l.scope === project.option)
    .map(l => price(l,project.markup));
  const quoted = lines.filter(l => l.quote);
  const cost = sum(lines,l => l.cost);
  const sales = sum(quoted,l => l.sell);
  const tax = percent(sales,project.tax);
  const breakdown = buckets.map((_,i) => sum(lines,l => l.costs[i]));
  return {lines,quoted,cost,sales,tax,total:sales+tax,profit:sales-cost,breakdown,...compareCosts(lines)};
}

export function proposal(p) {
  const {quoted,sales,tax,total} = totals(p);
  const rev = p.quotes.filter(q => q.option===p.option).length + 1;
  const ref = 'TN-'+p.code+'-Q'+(p.option==='Base'?1:2)+'-R'+String(rev).padStart(2,'0');
  const groups = categories.map((name,i) => {
    const rows = quoted.filter(l=>l.cat===i);
    return {name, amount: sum(rows,l=>l.sell), items:rows.filter(l=>l.detail!=='Hide line')
      .map(l=>({name:l.name,qty:l.qty,unit:l.unit,amount:l.detail==='Hide price'?null:l.sell}))};
  }).filter((_,i)=>quoted.some(l=>l.cat===i));
  return {ref, groups, option:p.option, name:p.name, client:p.client, site:p.site,
    taxRate:p.tax, terms:p.terms, validity:p.validity, date:iso(), sales,tax,total};
}
export function blankProject() {
  return {id:uid(), name:'',code:'',client:'',site:'',phase:'Planning',cover:0,markup:10,tax:13,
    option:'Base',validity:7,terms:'',lines:[],tasks:[],quotes:[],invoices:[],activity:[]};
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
  if(!['Base','Extended'].includes(values.option))errors.option='Select a scope.';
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
  if(key==='qty')return {...line,qty:value,dimensions:[]};
  return {...line,[key]:value};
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
  p.quotes.unshift({...structuredClone(draft),status:'Pending',savedAt:new Date().toISOString(),savedBy:'Terranode'});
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
