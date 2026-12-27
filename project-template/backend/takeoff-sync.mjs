import {isDeepStrictEqual as same} from 'node:util';
import {categories,keepPriceOrder} from '../model.mjs';
import {hash,requireThat,checkEstimate} from './rules.mjs';
import {compact} from './master-layout.mjs';
import {take} from './master-takeoff.mjs';

const invalid='Check the Takeoff rows. Keep the headings in place and move whole rows only.';
const conflict='The same Takeoff changed on both sides. Undo the conflicting move in Sheets or the Hub, then sync again.';
const check=(condition,message=invalid)=>requireThat(condition,412,message);
const byCategory=(a,b)=>a[1]-b[1];
const order=p=>p.lines.map(l=>[l.id,l.cat]).sort(byCategory);

// Ignore only presentation order and category. A pricing-order change,
// addition, deletion, new quote or other edit still requires a new edition.
export function fixedContent({lines,...p},entries){
  const prices=[...lines].sort((a,b)=>(a.priceOrder??Infinity)-(b.priceOrder??Infinity));
  return hash(JSON.stringify([p,prices.map(({cat,priceOrder,...line})=>line),entries]));
}

export function linkRows({p,entries,sourceHash},sheetId){
  return {sheetId,fileHash:sourceHash,content:fixedContent(p,entries),
    original:p.lines.map(l=>[l.id,l.cat]),last:order(p)};
}

// The immutable edition index identifies each row across every tab. After a
// move, proposed rates, receipts and supplier edits must follow that same ID.
export function readMovement(layout,positions,edits){
  const {first,last,headings}=layout.movement;
  const {original}=layout.sync;
  const tokens=Array(last-first+1).fill(null);
  for(const [key,n] of Object.entries(positions))tokens[n-first]=key;
  const visible=[],pending={},moves=new Map();
  let group=-1,cat;
  for(const [i,key] of tokens.entries()){
    if(!key){
      cat=headings[++group]?.cat;
      check(Number.isInteger(cat));
      tokens[i]='heading.'+cat;
    }else if(key.startsWith('row.')){
      const j=+key.slice(4),[id,base]=original[j];
      // A dropdown may have just changed while the local edit trigger is
      // moving its row. Do not commit an intermediate or partial selection.
      const chosen=edits['category.'+j]??categories[base];
      if(chosen!==categories[cat]){
        // Production reads the dropdown directly. Verify the same cell in the
        // grid before moving anything. A dragged row needs no dropdown reset.
        check(layout.sync.nativeMoves&&categories.includes(chosen),
          'Waiting for the Takeoff row to finish moving. If it stays here, choose Use heading and try again.');
        moves.set(key,chosen);
      }
      visible.push([id,categories.indexOf(chosen)]);
    }
  }
  check(group===headings.length-1&&visible.length===original.length);
  for(const [key,value] of Object.entries(edits)){
    if(key!=='sequence'&&!key.startsWith('category.'))pending[key]=value;
  }
  return {tokens,visible:visible.sort(byCategory),pending,moves};
}

export function otherEdits(p,sync,{tokens,pending}){
  const index=new Map(p.lines.map((line,i)=>[line.id,i]));
  const resolve=i=>{
    const k=index.get(sync.original[i]?.[0]);
    check(k!==undefined,conflict);
    return k;
  };
  const out={};
  for(const [key,value] of Object.entries(pending)){
    const k=key.replace(/^(line|dim|display|actual|order|receipt)\.(\d+)/,(_,kind,i)=>kind+'.'+resolve(i));
    out[k]=value;
  }
  if(Object.keys(out).some(k=>/^item\.\d+\.name$/.test(k))){
    out.sequence=tokens.filter(k=>k.startsWith('row.')||k.startsWith('slot.')&&out['item.'+k.slice(5)+'.name'])
      .map(k=>k.startsWith('row.')?'row.'+resolve(k.slice(4)):k);
  }
  return out;
}

export function direction(sync,{visible,pending},p,entries){
  const hub=order(p);
  const local=!same(sync.last,visible),remote=!same(sync.last,hub);
  if(fixedContent(p,entries)!==sync.content){
    check(!local&&!Object.keys(pending).length,'The Hub and this Sheet both changed. Resolve the Sheet edits before refreshing the edition.');
    return 'replace';
  }
  if(same(visible,hub))return local?'matched':'unchanged';
  check(!(local&&remote),conflict);
  return local?'from-sheet':'to-sheet';
}

// Build the change exclusively from locked Hub objects. A cell cannot
// supply a line ID, amount, approval, account or new project here.
export function acceptPositions(p,visible){
  const lines=new Map(p.lines.map(l=>[l.id,l]));
  const target=visible.map(([id,cat])=>{
    const line=lines.get(id);
    check(line&&Number.isInteger(cat)&&categories[cat]);
    lines.delete(id);
    return {...line,cat};
  });
  check(!lines.size);
  const updated={...p,lines:keepPriceOrder(p.lines,target)};
  checkEstimate(updated);
  check(fixedContent(updated,[])===fixedContent(p,[]));
  return updated;
}

// Only move existing item dimensions. Never reconstruct a row from values
// or write to an editable cell. Indexes are relative to the pre-move grid.
export function rowRequests(layout,tokens,p){
  const grid=[...tokens],steps=[];
  const {sheetId,original}=layout.sync;
  const keys=new Map(original.map(([id],i)=>[id,'row.'+i]));
  const start=layout.movement.first-1;
  for(const {cat} of layout.movement.headings){
    let anchor='heading.'+cat;
    for(const line of p.lines){
      if(line.cat!==cat)continue;
      const key=keys.get(line.id);
      const from=grid.indexOf(key),to=grid.indexOf(anchor)+1;
      check(from>0&&to>0);
      if(from!==to){
        steps.push({moveDimension:{source:{sheetId,dimension:'ROWS',startIndex:start+from,endIndex:start+from+1},
          destinationIndex:start+to}});
        grid.splice(from,1);
        grid.splice(to-(from<to?1:0),0,key);
      }
      anchor=key;
    }
  }
  return steps;
}

export async function checkGrid(sheets,id,layout,tokens,p,moves=new Map()){
  const reset=[];
  const {first,last}=layout.movement;
  const range="'"+take+"'!A"+first+':B'+last;
  const book=await sheets(id,'?ranges='+encodeURIComponent(range)+'&fields=sheets(properties(sheetId,title),data(rowData(values(formattedValue))))');
  const tab=book.sheets?.[0],rows=tab?.data?.[0]?.rowData;
  check(tab?.properties?.title===take&&tab.properties.sheetId===layout.sync.sheetId&&rows?.length===tokens.length);
  let cat;
  const byId=new Map(p.lines.map(l=>[l.id,l.name]));
  for(const [i,key] of tokens.entries()){
    const [type,n]=key.split('.');
    const [a,b]=rows[i].values||[];
    if(type==='heading'){cat=+n;check(a?.formattedValue===categories[n])}
    if(type==='row'){
      const name=byId.get(layout.sync.original[n][0]);
      check(name!==undefined&&a?.formattedValue===String(+n+1).padStart(2,'0')+'  ·  '+compact(name));
      const selected=b?.formattedValue;
      if(layout.sync.nativeMoves&&selected&&selected!=='Use heading'){
        check(categories.includes(selected)&&selected===(moves.get(key)||categories[cat]));
        // Exact-value match on this item's B cell only. A simultaneous edit
        // cannot be replaced with a blank or applied to another column.
        const startRowIndex=first-1+i;
        reset.push({findReplace:{range:{sheetId:layout.sync.sheetId,startRowIndex,endRowIndex:startRowIndex+1,
          startColumnIndex:1,endColumnIndex:2},find:selected,replacement:'Use heading',matchCase:true,matchEntireCell:true}});
      }else check(!moves.has(key)&&(!selected||selected==='Use heading'),'Waiting for the Move to dropdown to reset.');
    }
  }
  return reset;
}

// Set the default only when creating a new workbook. User expansion and
// custom widths are retained on all later moves.
export async function prepareTakeoff(sheets,id){
  const book=await sheets(id,'?fields=sheets(properties(sheetId,title,gridProperties(columnGroupControlAfter)),columnGroups)');
  const tab=book.sheets?.find(t=>t.properties.title===take);
  const sheetId=tab?.properties.sheetId;
  check(Number.isInteger(sheetId));
  // Put controls before each group. The columns after the last group
  // contain hidden calculation helpers, which would hide its + button.
  const requests=[];
  if(tab.properties.gridProperties?.columnGroupControlAfter)
    requests.push({updateSheetProperties:{properties:{sheetId,gridProperties:{columnGroupControlAfter:false}},
      fields:'gridProperties.columnGroupControlAfter'}});
  for(const [startIndex,endIndex] of [[8,13],[16,23]]){
    const range={sheetId,dimension:'COLUMNS',startIndex,endIndex};
    const group=tab.columnGroups?.find(g=>g.range.startIndex===startIndex&&g.range.endIndex===endIndex);
    if(!group)requests.push({addDimensionGroup:{range}});
    if(!group?.collapsed)requests.push({updateDimensionGroup:{dimensionGroup:{range,depth:1,collapsed:true},fields:'collapsed'}});
  }
  if(requests.length)await sheets(id,':batchUpdate',requests);
  return sheetId;
}
