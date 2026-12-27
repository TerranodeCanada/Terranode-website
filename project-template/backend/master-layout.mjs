// Keep the visual language of the original job template. Blue = the only
// editable cells. Formulas are made here, never inferred from a string value.
const ink='#26352F',paper='#F5F2E9',sage='#DCE7DD',rust='#904B32';
const white='#FFFFFF',quiet='#53655B',pale='#F4F7F3';
const bold={fontWeight:'bold'};
export const money='"$"#,##0.00;[Red]("$"#,##0.00);"$"0.00';
export const number='General';
export const cash=n=>n==null?'':n/100;
export const compact=s=>String(s??'').replace(/[\u0000-\u001f"\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,110);
export const column=i=>(i>=26?column(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);
export const ref=(tab,address)=>"'"+tab.replaceAll("'","''")+"'!"+address;
export const label=(value,style={})=>({type:typeof value==='number'?Number:String,value:value??'',
  fontFamily:'Arial',fontSize:10,textColor:ink,alignVertical:'center',wrap:true,...style});
export const metric=(value,format=money)=>label(value,{type:format==='@'?String:Number,format,backgroundColor:pale,...bold,align:'right'});
export const calc=(formula,format=money)=>({...metric('',format),type:Number,formula,value:undefined});
export const input=(key,value='',format='@')=>({key,...label(value,{type:format==='@'?String:Number,format,backgroundColor:'#D9EBF6',
  textColor:'#164E73',bottomBorderColor:'#B9D7E9',bottomBorderStyle:'thin',align:format==='@'?'left':'right'})});
export const templateVersion=6;
export const choice=(key,value,choices)=>({...input(key,value),choices});

// Supply the writer's worksheet transform with fixed application lists only.
// No project names or editable text are interpolated into these rules.
export function dropdowns(tabs){
  function transform(xml,_,{sheetIndex}){
    const {helperStart}=tabs[sheetIndex];
    if(helperStart)xml=xml.replace(/<col min="(\d+)"/g,(tag,n)=>+n>=helperStart?tag+' hidden="1"':tag);
    const rules=[];
    tabs[sheetIndex].data.forEach((cells,r)=>cells.forEach((c,j)=>{
      if(!c?.choices&&!c?.choiceRange)return;
      const values=c.choices?.join(',');
      if(c.choiceRange?!/^\$A\$\d+:\$A\$\d+$/.test(c.choiceRange):
        values.length>255||!c.choices.every(s=>/^[a-zA-Z0-9+ -]+$/.test(s)))throw Error('Check dropdown choices.');
      const list=c.choiceRange||'"'+values+'"';
      rules.push('<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="'+column(j)+(r+1)+'"><formula1>'+list+'</formula1></dataValidation>');
    }));
    if(!rules.length)return xml;
    return xml.replace(/<pageMargins\b|<pageSetup\b|<\/worksheet>/,tag=>'<dataValidations count="'+rules.length+'">'+rules.join('')+'</dataValidations>'+tag);
  }
  return {files:{transform:{'xl/worksheets/sheet{id}.xml':{transform}}}};
}
export const link=(url,text)=>({...label(text,{...bold,backgroundColor:sage,textColor:'#285440',align:'center'}),
  formula:'HYPERLINK("'+url.href.replaceAll('"','""')+'","'+text+'")'});
const asCell=x=>x&&typeof x==='object'?x:label(x);
const span=(cell,n)=>[{...cell,...(n>1?{columnSpan:n}:{})},...Array(n-1).fill(null)];
export const group=(text,n,style)=>span(label(text,style),n);
const strip=(text,n,style)=>group(text,n,{backgroundColor:paper,...style});
export const band=(text,n)=>strip(text,n,{backgroundColor:sage,...bold});
export const heading=names=>names.map(x=>label(x,{backgroundColor:ink,textColor:white,fontSize:10,...bold}));
export function row(tab,values,height=29){
  const bg=tab.data.length%2?pale:white;
  const cells=values.map(v=>v===null?null:({backgroundColor:bg,...asCell(v)}));
  cells[0].height=height;
  tab.data.push(cells);
  return tab.data.length;
}
export function page(name,widths,subtitle,project,edition,freeze=0,production=false){
  const tab={sheet:name,showGridLines:false,stickyColumnsCount:freeze,stickyRowsCount:3,
    columns:widths.map(width=>({width})),data:[]};
  const left=freeze||1,n=widths.length-left;
  row(tab,[...strip('  TERRANODE',left,{...bold,fontSize:14}),
    ...strip('  '+compact(project.name)+'    /    '+project.code+(production?'    /    PRIVATE':'    /    STAGING')+'   ·   v'+edition,n,{...bold,textColor:quiet})],28);
  row(tab,[...strip('  '+name,left,{...bold,fontSize:13}),...strip('  '+subtitle,n,{textColor:rust})],35);
  return tab;
}
export function table(tab,columns){
  row(tab,heading(columns),28);
  tab.stickyRowsCount=tab.data.length;
}
export function empty(tab,text){
  const count=tab.columns.length;
  row(tab,[label('  No records yet',{textColor:quiet}),...group(text,count-1,{textColor:quiet})],34);
}

// Drive exports the first tab only. Use it as a human-readable review sheet
// with one line per record and a linked cell for each proposed change.
// A dot is an unchanged input. A deleted formula or moved row must fail closed.
const dot='·';
const literal=x=>typeof x==='number'?String(x):'"'+String(x).replaceAll('"','""')+'"';
function watch(address,base){
  const missing=base===''?dot:'Clear';
  const live=address+'&""';
  const match=base===''?address+'&""=""':typeof base==='number'?address+'='+literal(base):'EXACT('+address+','+literal(base)+')';
  return 'IF(ISBLANK('+address+'),"'+missing+'",IF('+match+',"'+dot+'",'+live+'))';
}

export function overview(p,edition,info,sections){
  const width=10,tab=page('Overview',[36,...Array(9).fill(12)],'Private project workbook    /    '+compact(p.client),p,edition,0,info.production);
  const tiles=(items,style)=>items.flatMap((v,i)=>span({...asCell(v),align:'center',...style},i===0?1:3));
  row(tab,tiles(['APPROVED QUOTE','INVOICED','PAID','UNPAID INVOICES'],{...bold,fontSize:9,backgroundColor:ink,textColor:white}),22);
  row(tab,tiles(info.figures.map(v=>v==null?'Awaiting approval':cash(v).toLocaleString('en-CA',{style:'currency',currency:'CAD'})),{...bold,fontSize:15,backgroundColor:pale}),35);
  row(tab,tiles(info.links,{...bold,backgroundColor:sage}),30);
  row(tab,tiles(info.people,{...bold,backgroundColor:paper}),28);
  row(tab,strip('  '+info.status,width,{...bold}),27);
  row(tab,band('  Edit blue cells    /    Existing item moves sync both ways. In Takeoff, use + for rates and measurements.',width),25);
  for(const [name,note] of [
    ['  1    Make an estimate','In Takeoff, add items under Additional work. Pick a draft option and check Client quote before approving.'],
    ['  2    Plan the work','Add tasks in Project Schedule. Update orders in Sourcing and enter receipts in Actual Costs.'],
    ['  3    Quote and bill','Prepare a revision in Client Quote. After acceptance, use Invoice and Payments. See Contract balance for what’s left.'],
    ['  4    Review other edits','Moves sync automatically. For other edits choose Review in Hub, approve your changes and reopen the latest Sheet.']
  ])row(tab,[label(name,bold),...group(note,9,{textColor:quiet})],30);

  // A live preview is informational only. Neither the quote nor an invoice
  // is ever read from these totals. The server reprices reviewed inputs.
  row(tab,tiles(['DRAFT OPTIONS','BEFORE HST','HST','TOTAL INCLUDING HST'],{...bold,fontSize:9,backgroundColor:ink,textColor:white}),22);
  const preview=[];
  for(let i=0;i<4;i++){
    const r=4+i;
    const amounts=['D','E','F'].map(col=>{
      const address=ref('Option pricing',col+r);
      return calc('IF(ISNUMBER('+address+'),'+address+',"Check fixed price")');
    });
    const idx=row(tab,tiles([info.optionNames[i],...amounts],{backgroundColor:i%2?white:pale}),27);
    preview.push(idx-1);
  }
  row(tab,strip('  Draft prices change as you type. The approved quote and issued invoices at the top stay unchanged.',width,{textColor:quiet}),25);
  row(tab,band('  Changes since this edition opened    /    Moves sync automatically. A dot means unchanged.',width),29);
  tab.stickyRowsCount=2;
  const keys={},locations={};
  const movable=sections.find(s=>s.tab.movement)?.tab;
  const movement=movable?.movement;
  for(const {tab:source,names,records} of sections){
    const sheet=source.sheet;
    if(!records.length)continue;
    row(tab,heading([sheet,...names,...Array(9-names.length).fill('')]),26);
    const start=tab.data.length;
    for(const {record,fields,slot} of records){
      const actual=source.data[record-1];
      const name=slot||actual[0].value;
      const anchor=ref(sheet,'A'+record);
      // A complete drag retargets the name, inputs and row marker together.
      // Other tabs remain fixed. Reject partial moves instead of reassigning money.
      const check=source===movable?'AND('+[...new Set([1,2,26,...fields.filter(i=>i!=null)])]
        .map(i=>'ROW('+ref(sheet,column(i)+record)+')=ROW('+anchor+')').join(',')+')':'ROW('+anchor+')='+record;
      const cells=[{...label(name,{fontSize:9}),formula:'IF('+check+','+(slot?literal(slot):anchor)+',"Check row")'}];
      for(const i of fields){
        if(i==null){cells.push(label(''));continue}
        const {key,value}=actual[i],address=column(i)+record;
        if(!key||locations[key])throw Error('Invalid project field '+key);
        const coord=tab.data.length+':'+cells.length;
        keys[coord]=key;
        locations[key]=sheet+'!'+address;
        cells.push({...label(dot,{textColor:rust,align:'center',...bold}),formula:watch(ref(sheet,address),value)});
      }
      while(cells.length<width)cells.push(label(''));
      row(tab,cells,27);
    }
    (tab.conditionalFormatting??=[]).push({
      cellRange:{from:{row:start+1,column:2},to:{row:tab.data.length,column:1+names.length}},
      condition:{operator:'=',value:dot},style:{textColor:'#A4B1A8'}
    });
  }
  row(tab,band('  End of review    /    '+p.code+'    ·    v'+edition,width),25);
  if(movement){
    const {first,last,headings}=movement;
    const at=row=>'ROW('+ref(movable.sheet,'A'+row)+')';
    const guard=[at(first)+'='+first,at(last+1)+'='+(last+1),
      ...headings.slice(1).map((h,i)=>at(h.row)+'>'+at(headings[i].row))];
    const end=tab.data.at(-1)[0];
    end.formula='IF(AND('+guard.join(',')+'),'+literal(end.value)+',"Check headings")';
  }
  const rows=tab.data.map(r=>r.map(c=>String(c?.value??'')));
  return {tab,schema:{version:templateVersion,rows,keys,locations,preview,movement}};
}
