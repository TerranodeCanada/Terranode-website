import {blankLine,units,buckets,categories,filled,optionNumber,planningOption,quoteOptions} from '../model.mjs';
import {quoteDisplay} from '../quote-display.mjs';
import {materialOrder} from '../orders.mjs';
import {jobCategories,orderStates,quoteModes,scopeOptions} from './master-fields.mjs';
import {choice,band,calc,compact,empty,heading,input,label,metric,money,number,ref,row,table} from './master-layout.mjs';

const numeric=(key,n,fmt=number)=>input(key,filled(n)?Number(n):'',fmt);
const title=(i,s)=>String(i+1).padStart(2,'0')+'  ·  '+compact(s);
const take='Takeoff, Rates & Costing';

export function estimateTabs(p,make,watch,settings){
  const tab=make(take,[36,10,11,9,10,10,12,12,13,12,10,15,15,15,23,12,12,12,12,12,12],
    'Enter quantities and CAD rates in blue. For measured quantities use R–U. Clear a fixed price to use markup.',1);
  const lines=watch(tab,['Qty','Waste %','Pack','Fixed',...buckets]);
  const dims=watch(tab,['Factor 1','Factor 2','Factor 3','Factor 4']);
  const display=watch(tab,['Client quote']);
  const modes=[...quoteModes.keys()].filter(v=>!p.summaryOnly||v!=='Item + price');
  const newDetails=watch(tab,['New item','Scope','Unit','Category']);
  const newRates=watch(tab,['Qty','Waste %','Pack','Fixed',...buckets]);
  const options=make('Option pricing',[37,18,19,18,16,19,19,21],
    'Draft amounts in CAD. Clear a blue fixed price for calculated pricing. Issued quotes stay unchanged.');
  table(tab,['Item / category','Scope','Qty','Unit','Waste %','Pack size',...buckets,'Est. cost','Fixed price','Std. sell','Client quote','Packs','Buy qty','Factor 1','Factor 2','Factor 3','Factor 4']);
  const indexed=p.lines.map((l,i)=>({l,i,name:title(i,l.name)}));
  // Reserved rows let teams start in Sheets. The Hub assigns IDs only after
  // review. Each new edition supplies fresh rows and preserves the old copy.
  const slots=Array.from({length:indexed.length?3:6},(_,i)=>({fresh:true,i,l:blankLine(20),name:'New item '+(i+1)}));
  let previous;
  for(const item of [...indexed,...slots]){
    const {l,i,name,fresh}=item,measured=l.dimensions?.some(filled);
    if(fresh&&i===0){
      row(tab,[...band('  Add estimate items',1),...band('  Enter an item, quantity and rate or fixed price. Choose the category in O. Blank scope includes all options.',20)]);
      row(tab,heading(['Description','Scope','Qty','Unit','Waste %','Pack size',...buckets,'Est. cost','Fixed price','Std. sell','Category','Packs','Buy qty','','','','']),30);
    }
    if(!fresh&&previous!==l.cat){
      row(tab,[label(categories[l.cat],{backgroundColor:'#DCE7DD',fontWeight:'bold'}),
        ...band('  Unit rates in CAD    /    Standard sell excludes option overrides.',20)],32);
      previous=l.cat;
    }
    const key='item.'+i+'.';
    const r=tab.data.length+1,field=(j,v,f)=>numeric(fresh?key+j:'line.'+i+'.'+j,fresh?'':v,f);
    const result=(formula,format)=>calc(fresh?'IF(A'+r+'="","",'+formula+')':formula,format);
    const basis='C'+r+'*(1+E'+r+'/100)';
    const costs=buckets.map((_,j)=>!j&&l.supply==='Client'?'0':'ROUND('+(j?'C':'Q')+r+'*'+'GHIJK'[j]+r+',2)');
    const scope=l.scope==='Both'?'All':optionNumber(l.scope);
    const index=row(tab,[fresh?input(key+'name'):name,fresh?choice(key+'scope','',scopeOptions):scope,
      measured?calc('PRODUCT(R'+r+':U'+r+')',number):field(0,l.qty),fresh?choice(key+'unit','',units):l.unit,
      field(1,l.waste),field(2,l.pack),...l.rates.map((n,j)=>field(j+4,n)),
      result('ROUND('+costs.join('+')+',2)'),field(3,l.fixed,money),
      result('IF(ISNUMBER(M'+r+'),M'+r+',ROUND(L'+r+'*(1+'+settings.markup+'/100),2))'),
      fresh?choice(key+'category','',jobCategories):choice('display.'+i,quoteDisplay(l,p.summaryOnly).label,modes),
      calc('IF(F'+r+'>0,ROUNDUP(ROUND('+basis+'/F'+r+',9),0),"")',number),
      result('IF(F'+r+'>0,P'+r+'*F'+r+','+basis+')',number),
      ...Array.from({length:4},(_,j)=>measured?numeric('dim.'+i+'.'+j,l.dimensions[j]):'')],35);
    const amounts=[measured?null:2,4,5,12,6,7,8,9,10];
    if(fresh){
      newDetails(index,[0,1,3,14],name);
      newRates(index,amounts,name);
    }else{
      lines(index,amounts);
      display(index,[14]);
      if(measured)dims(index,[17,18,19,20]);
    }
    item.r=index;
  }
  table(options,['Option','Est. cost','Fixed pre-tax','Before HST','HST','Total CAD','Est. profit','Price check']);
  const priceWatch=watch(options,['Fixed pre-tax']);
  const ordered=[...indexed].sort((a,b)=>(a.l.priceOrder??Infinity)-(b.l.priceOrder??Infinity));
  // Each option gets a small allocation table. Reserve fixed lines first,
  // then distribute the remainder by rounded cumulative weights, as in totals().
  for(const [i,key] of quoteOptions.entries()){
    const r=row(options,[title(i,p.optionTitles?.[key]||key),'',numeric('price.'+i,p.optionPrices?.[key],money),'','','','',''],34);
    priceWatch(r,[2]);
  }
  for(const [i,key] of quoteOptions.entries()){
    const selected=ordered.filter(({l})=>l.scope==='Both'||l.scope===key).concat(slots);
    const r=4+i,fixed='C'+r,summary=options.data[r-1];
    const top=row(options,band('  '+title(i,p.optionTitles?.[key]||key)+'    /    Before HST',8),26);
    row(options,heading(['Item','Cost','Fixed line','Flexible cost','Standard','Allocated','On quote','Included']),25);
    const start=top+2,end=start+selected.length-1;
    const sum=col=>'ROUND(SUM('+col+start+':'+col+end+'),2)';
    const reserve=sum('C'),weight=sum('D');
    summary[1]=calc(sum('B'));
    summary[3]=calc('IF(H'+r+'="Check fixed","",'+sum('G')+')');
    summary[4]=calc('IF(ISNUMBER(D'+r+'),ROUND(D'+r+'*'+settings.tax+'/100,2),"")');
    summary[5]=calc('IF(ISNUMBER(D'+r+'),D'+r+'+E'+r+',"")');
    summary[6]=calc('IF(ISNUMBER(D'+r+'),D'+r+'-B'+r+',"")');
    summary[7]={...label(''),formula:'IF(NOT(ISNUMBER('+fixed+')),"Calculated",IF(OR('+fixed+'<'+reserve+',AND('+weight+'=0,'+fixed+'<>'+reserve+')),"Check fixed","Fixed"))'};
    const running=j=>'ROUND(('+fixed+'-'+reserve+')*SUM(D'+start+':D'+j+')/'+weight+',2)';
    for(const {fresh,name,r:idx} of selected){
      const j=options.data.length+1,lock=ref(take,'M'+idx);
      const delta=running(j)+(j===start?'':'-'+running(j-1));
      const item=ref(take,'A'+idx),scope=ref(take,'B'+idx);
      const included='AND('+item+'<>"",OR('+scope+'="",""&'+scope+'="All",""&'+scope+'="'+(i+1)+'"))';
      const desc=fresh?{...label(''),formula:'IF('+included+','+item+',"")'}:name;
      const result=formula=>calc(fresh?'IF(A'+j+'="","",'+formula+')':formula);
      const shown=fresh?'IF(A'+j+'="","","Yes")':'IF('+ref(take,'O'+idx)+'="Excluded","No","Yes")';
      row(options,[desc,result(ref(take,'L'+idx)),result('IF(ISNUMBER('+lock+'),'+lock+',"")'),
        result('IF(ISNUMBER(C'+j+'),0,B'+j+')'),result(ref(take,'N'+idx)),
        result('IF(H'+r+'="Check fixed","",IF(NOT(ISNUMBER('+fixed+')),E'+j+',IF(ISNUMBER(C'+j+'),C'+j+',IF('+weight+'=0,0,ROUND('+delta+',2)))))'),
        result('IF(H'+j+'="Yes",F'+j+',0)'),{...label(''),formula:shown}],fresh?23:32);
    }
  }
  const plan=planningOption(p);
  const selected=indexed.filter(({l})=>l.scope==='Both'||l.scope===plan);
  const scope='Option '+optionNumber(plan)+'   /   ';
  const supplier=make('Sourcing',[36,13,10,27,16,16,16,22,24],scope+'Order status can be To order, Ordered or Received. Task dates come from the schedule.',1);
  table(supplier,['Product','Buy qty','Unit','Supplier','Lead days','Needed by','Order by','Order status','Reference']);
  const order=watch(supplier,['Supplier','Lead days','Order status','Reference']);
  // Named spreadsheet colours override the workbook ink with neon colours.
  const variance='"+ $"#,##0.00;"− $"#,##0.00;"$0.00"';
  const actual=make('Actual Costs',[36,16,14,14,14,14,14,16,16,24],scope+'Enter cumulative costs before HST. Positive variance is over budget. Blank means unreported.',1);
  table(actual,['Item','Estimate',...buckets,'Recorded','Over / under','Receipt / note']);
  const record=watch(actual,[...buckets,'Receipt']);
  for(const {l,i,r,name} of selected){
    if(+l.rates[0]||l.supplier||l.supply==='Client'||l.taskId||l.need||l.reference){
      const s=materialOrder(l,p.tasks),k='order.'+i+'.',d=supplier.data.length+1;
      const needed=s.task?{...label(s.need),formula:ref('Project Schedule','B'+(4+p.tasks.indexOf(s.task)))}:s.need;
      const orderBy={...label(s.orderBy),formula:'IF(OR(F'+d+'="",E'+d+'=""),"",TEXT(DATE(LEFT(F'+d+',4),MID(F'+d+',6,2),RIGHT(F'+d+',2))-E'+d+',"yyyy-mm-dd"))'};
      const n=row(supplier,[name,calc(ref(take,'Q'+r),number),l.unit,input(k+'supplier',l.supplier),
        numeric(k+'lead',l.lead),needed,orderBy,choice(k+'order',l.order,orderStates),input(k+'reference',l.reference)],35);
      order(n,[3,4,7,8]);
    }
    const j=actual.data.length+1;
    const a=row(actual,[name,calc(ref(take,'L'+r)),...l.actual.map((v,k)=>numeric('actual.'+i+'.'+k,v,money)),
      calc('IF(COUNT(C'+j+':G'+j+'),ROUND(SUM(C'+j+':G'+j+'),2),"")'),
      calc('IF(ISNUMBER(H'+j+'),H'+j+'-B'+j+',"")',variance),input('receipt.'+i,l.receipt)],35);
    record(a,[2,3,4,5,6,9]);
  }
  if(supplier.data.length===3)empty(supplier,'Assign a supplier or a material rate in the estimate.');
  if(selected.length){
    const end=actual.data.length;
    row(actual,[label('Total   /   logged lines',{fontWeight:'bold'}),calc('SUM(H4:H'+end+')-SUM(I4:I'+end+')'),
      ...buckets.map((_,i)=>calc('SUM('+'CDEFG'[i]+'4:'+'CDEFG'[i]+end+')')),calc('SUM(H4:H'+end+')'),calc('SUM(I4:I'+end+')',variance),'']);
  }else empty(actual,'Add items on Takeoff and approve them in the Hub.');
}
