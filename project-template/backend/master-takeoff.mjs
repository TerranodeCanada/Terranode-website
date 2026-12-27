import {blankLine,buckets,categories,filled,optionNumber,units} from '../model.mjs';
import {quoteDisplay} from '../quote-display.mjs';
import {quoteChoices,scopeOptions} from './master-fields.mjs';
import {band,calc,choice,compact,group,input,label,money,number,ref,row,table} from './master-layout.mjs';

export const take='Takeoff, Rates & Costing';
const numeric=(key,n,fmt=number)=>input(key,filled(n)?Number(n):'',fmt);
const text=(formula,style={})=>({...label('',style),formula});
const sage={backgroundColor:'#DCE7DD',fontWeight:'bold'};
const hint={textColor:'#53655B',fontSize:9};
const auto='Use heading',individual='Per item';
const exclude=quoteChoices.get('Exclude'),priced=quoteChoices.get('Show price');
const blank=20; // Additional work is the default for a new item.
const address=(col,first,last)=>'$'+col+'$'+first+':$'+col+'$'+last;

// One identity per line for the whole edition. Google Sheets retargets
// single-cell references on a native row drag. The Overview tracks those
// references while the nearest heading is always evaluated by physical row.
export function takeoff(p,make,watch){
  const tab=make(take,[35,24,24,22,8,9,10,10,10,10,12,10,9,14,14,14,11,11,11,11,11,10,11,30,25,16,9,15],
    'Drag an item by its row number below a green heading, or choose Move to. Select Use heading to follow the row again.',1);
  const lines=watch(tab,['Qty','Waste %','Pack','Fixed',...buckets]);
  const dims=watch(tab,['Factor 1','Factor 2','Factor 3','Factor 4']);
  const display=watch(tab,['Category','Client quote','Row']);
  const newDetails=watch(tab,['New item','Scope','Unit','Category','Client quote','Row']);
  const newRates=watch(tab,['Qty','Waste %','Pack','Fixed',...buckets]);
  const modes=[...quoteChoices.values()].filter(v=>!p.summaryOnly||v!==priced);
  const indexed=p.lines.map((l,i)=>({l,i,name:String(i+1).padStart(2,'0')+'  ·  '+compact(l.name)}));
  const slots=Array.from({length:indexed.length?3:6},(_,i)=>({fresh:true,i,l:blankLine(blank),name:'New item '+(i+1)}));
  const all=[...indexed,...slots],used=new Set(indexed.map(({l})=>l.cat));
  const ids=categories.map((_,i)=>i);
  const groups=[...ids.filter(i=>used.has(i)&&i!==blank),blank,...ids.filter(i=>!used.has(i)&&i!==blank)];
  const preview=col=>'INDEX('+ref('Option pricing',col+'4:'+col+'7')+',VALUE($B$3))';
  const summary=col=>calc('IF(ISNUMBER('+preview(col)+'),'+preview(col)+',"Check fixed")');
  row(tab,[label('  Draft option   →',sage),{...choice(null,String(optionNumber(p.option)),scopeOptions.slice(1)),fontWeight:'bold'},
    text(preview('A'),sage),summary('D'),...band('  HST',2),summary('E'),...band('  Total incl. HST',2),
    {...summary('F'),columnSpan:2},null,...group('  Preview only. Set a group in C or leave Per item for individual choices.',17,hint)],33);
  table(tab,['Item / main category','Move to','Client quote','Before HST','Scope','Qty','Unit','Waste %',...buckets,'Est. cost',
    'Fixed price','Sell price','Pack size','Factor 1','Factor 2','Factor 3','Factor 4','Packs','Buy qty','Main category','Client sees','In quote','Row','In cost']);
  const first=tab.data.length+1,last=first+groups.length+all.length-1;
  const start=last+3,finish=start+groups.length-1;
  const names=address('A',start,finish),anchors=address('B',start,finish);
  const moveList=address('A',start-1,finish);
  const positions={};
  tab.movement={first,last,positions,headings:[]};
  tab.helperStart=24;
  const headingRows=[];
  for(const [index,cat] of groups.entries()){
    const entry=start+index;
    const members=all.filter(t=>t.l.cat===cat);
    const h=row(tab,[label(categories[cat],sage),text('IF(C'+entry+'=0,"Drop an item below",C'+entry+'&IF(C'+entry+'=1," item"," items"))',sage),
      {...choice(null,individual,[individual,...modes]),...sage}, {...calc('D'+entry),...sage},
      ...band(cat===blank?'  Add items below. Enter a name, quantity and rate or fixed price. Blank scope means all options.':'',9),
      {...calc('E'+entry),...sage},...band('',14)],30);
    headingRows.push(h);
    tab.movement.headings.push({row:h,cat});
    for(const item of members){
      const {l,i,name,fresh}=item,measured=l.dimensions?.some(filled);
      const key='item.'+i+'.',r=tab.data.length+1;
      const field=(j,v,f)=>numeric(fresh?key+j:'line.'+i+'.'+j,fresh?'':v,f);
      const onItem=formula=>fresh?'IF(A'+r+'="","",'+formula+')':formula;
      const result=(formula,format)=>calc(onItem(formula),format);
      const basis='F'+r+'*(1+H'+r+'/100)';
      const costs=buckets.map((_,j)=>!j&&l.supply==='Client'?'0':'ROUND('+(j?'F':'W')+r+'*'+'IJKLM'[j]+r+',2)');
      const scope=l.scope==='Both'?'All':String(optionNumber(l.scope));
      const selected=quoteChoices.get(quoteDisplay(l,p.summaryOnly).visible);
      const category='IF(OR(B'+r+'="",B'+r+'="'+auto+'"),LOOKUP(ROW(),'+anchors+','+names+'),B'+r+')';
      const override='INDEX('+address('G',start,finish)+',MATCH(X'+r+','+names+',0))';
      const setting='IF('+override+'="'+individual+'",C'+r+','+override+')';
      const amount='IF(Y'+r+'<>C'+r+',Y'+r+'&CHAR(10),"")&IF(P'+r+'="","Option "&E'+r+'&" only",IF(NOT(ISNUMBER(P'+r+')),"Check fixed price",'+
        'TEXT(Z'+r+',"$#,##0.00")&IF(Y'+r+'="'+priced+'"," shown"," in total")))';
      const pos=(fresh?'slot.':'row.')+i;
      positions[pos]=r;
      const tracked=(key,base,formula)=>({...text(onItem(formula),hint),key,value:base});
      const line=row(tab,[fresh?input(key+'name'):label(name,{fontWeight:'bold'}),
        {...input(null,auto),choiceRange:moveList},choice(null,selected,modes),
        text(onItem(amount),{fontWeight:'bold',align:'center',textColor:'#285440'}),
        fresh?choice(key+'scope','',scopeOptions):label(scope,{align:'center'}),
        measured?calc('PRODUCT(R'+r+':U'+r+')',number):field(0,l.qty),fresh?choice(key+'unit','',units):l.unit,
        field(1,l.waste),...l.rates.map((n,j)=>field(j+4,n,'#,##0.00##;[Red](#,##0.00##);"—"')),
        result('ROUND('+costs.join('+')+',2)'),field(3,l.fixed,money),result('0'),field(2,l.pack),
        ...Array.from({length:4},(_,j)=>measured?numeric('dim.'+i+'.'+j,l.dimensions[j]):''),
        result('IF(Q'+r+'>0,ROUNDUP(ROUND('+basis+'/Q'+r+',9),0),"")',number),
        result('IF(Q'+r+'>0,V'+r+'*Q'+r+','+basis+')',number),
        tracked(fresh?key+'category':'category.'+i,fresh?'':categories[cat],category),
        tracked(fresh?key+'display':'display.'+i,fresh?'':selected,setting),
        result('IF(OR(Y'+r+'="'+exclude+'",NOT(ISNUMBER(P'+r+'))),0,P'+r+')'),
        {...calc('ROW()',number),key:pos,value:r}],35);
      const amounts=[measured?null:5,7,16,14,8,9,10,11,12];
      if(fresh){
        newDetails(line,[0,4,6,23,24,26],name);
        newRates(line,amounts,name);
      }else{
        lines(line,amounts);
        display(line,[23,24,26]);
        if(measured)dims(line,[17,18,19,20]);
      }
      item.r=line;
      item.prices=[];
    }
  }
  // A same-sheet source range preserves punctuation and all 23 full names
  // through Drive conversion, without the 255-character inline list limit.
  row(tab,[...band('  Category reference',1),...band('  Drag only item rows. Keep this list and the green headings in place.',27)]);
  row(tab,[auto,'Heading row','Items','Before HST',...group('Est. cost',2,hint),...group('Group setting',3,hint),...group('  Move to takes priority over the heading. Clear it to follow the row.',19,hint)],33);
  const span=col=>address(col,first-1,last+1);
  for(const [i,cat] of groups.entries()){
    const j=start+i,h=headingRows[i];
    row(tab,[categories[cat],calc('ROW(A'+h+')',number),calc('COUNTIF('+span('X')+',A'+j+')',number),
      calc('SUMIF('+span('X')+',A'+j+','+span('Z')+')'),
      {...calc('SUMIF('+span('X')+',A'+j+','+span('AB')+')'),columnSpan:2},null,
      {...text('IF(C'+h+'="","'+individual+'",C'+h+')'),columnSpan:3},null,null],36);
  }
  return {tab,indexed,slots};
}

// Option pricing allocates fixed amounts in their original sequence. Display
// the allocation for this preview only, never a misleading standard markup.
export function finishTakeoff(tab,items){
  for(const {r,prices,fresh} of items){
    const row=tab.data[r-1];
    const value=Array.from({length:4},(_,i)=>prices[i]).map(j=>j?'IF(ISNUMBER('+ref('Option pricing','F'+j)+'),'+ref('Option pricing','F'+j)+',"Check fixed")':'""');
    const selected='OR(E'+r+'="",E'+r+'="All",E'+r+'&""=$B$3&"")';
    const choose='IF('+selected+',CHOOSE(VALUE($B$3),'+value.join(',')+'),"")';
    row[15]=calc(fresh?'IF(A'+r+'="","",'+choose+')':choose);
    row[27]=calc('IF(AND(A'+r+'<>"",'+selected+'),N'+r+',0)');
  }
}
