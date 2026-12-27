import {itemKey} from './drive-plan.mjs';
import {one,rows} from './database.mjs';
import {hash,requireThat} from './rules.mjs';
import {sheetFields,checkSheet,stageOrigin} from './drive-workspace.mjs';
import {headers} from './outreach-model.mjs';
import {logEvent,writeRecord} from './outreach.mjs';
import {bindings,materials} from './outreach-catalog.mjs';

const bookKey=itemKey('outreach','practice',1),root=stageOrigin+'/admin/outreach';
const ensure=(ok,message='Review the practice tracker. Check the original headings and record links.')=>requireThat(ok,412,message);
const forest={red:.14,green:.23,blue:.19},paper={red:1,green:.996,blue:.975},pale={red:.92,green:.95,blue:.92};
const cell=(v='',url,bg=paper,fg=forest,bold=false)=>({userEnteredValue:{stringValue:String(v)},
  userEnteredFormat:{backgroundColor:bg,wrapStrategy:'WRAP',verticalAlignment:'MIDDLE',padding:{left:8,right:6,top:5,bottom:5},
    textFormat:{bold:!!url||bold,fontSize:10,foregroundColor:fg,...(url?{link:{uri:url},underline:true}:{})}}});
const head=labels=>({values:labels.map(v=>cell(v,null,forest,paper,true))});
const grid=(sheetId,startRowIndex,endRowIndex,startColumnIndex,endColumnIndex)=>({sheetId,startRowIndex,endRowIndex,startColumnIndex,endColumnIndex});
const dataRange=(sheetId,data)=>({updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:data,fields:'userEnteredValue,userEnteredFormat'}});
const size=(sheetId,startIndex,endIndex,pixelSize,dimension='COLUMNS')=>({updateDimensionProperties:{
  range:{sheetId,dimension,startIndex,endIndex},properties:{pixelSize},fields:'pixelSize'}});
const setup=(sheetId,title,columns,frozenRowCount)=>({sheetId,title,gridProperties:{rowCount:Math.max(60,frozenRowCount+12),columnCount:columns,frozenRowCount,
  frozenColumnCount:1,hideGridlines:true}});
const history=5102,catalog=5103;
const titles=['Outreach practice','Hub updates','Resources'];
const lookup=col=>({userEnteredValue:{formulaValue:'=XLOOKUP(INDEX($AC:$AC,ROW()),\'Hub updates\'!$J$2:$J,\'Hub updates\'!'+col+'$2:'+col+',"",0,-1)'},userEnteredFormat:cell('',null,pale).userEnteredFormat});
const practiceHeaders=[...headers];
practiceHeaders[0]='Relationship ↗ Hub';
practiceHeaders[3]='Message ↗ Review';
practiceHeaders[4]='Next action';
const hidden=(sheetId,dimension,startIndex,endIndex)=>({updateDimensionProperties:{
  range:{sheetId,dimension,startIndex,endIndex},properties:{hiddenByUser:true},fields:'hiddenByUser'}});
const activityHeaders=['Relationship','Outreach','Follow-up','Relationship notes','Opportunity','Client','Project','Drive','Master Sheet','Record ID','Snapshot','PDF','Subject','Next action'];
function logRows(records,changes){
  return records.flatMap(({id,body:r,deals})=>deals.map(d=>{
    const link=root+(d?'?deal='+d.id:'?lead='+id);
    return {values:[cell(r.name,root+'?lead='+id),cell(r.stage),cell(r.due),cell(r.notes),cell(d?d.name+' · '+d.stage:'Open relationship',link),
      cell(d?.client?'Client ↗':'',d?.client?stageOrigin+'/admin?open=client.'+d.client:null),
      cell(d?.project?'Project ↗':'',d?.project?stageOrigin+'/admin?open=project.'+d.project:null),
      cell(d?.folder?'Files ↗':'',d?.folder?'https://drive.google.com/drive/folders/'+d.folder:null),
      cell(d?.book?'Sheet ↗':'',d?.book?'https://docs.google.com/spreadsheets/d/'+d.book+'/edit':null),
      cell(id),cell(changes),cell(materials.find(m=>m.key===r.draft?.pdf)?.kind||'—'),
      cell(r.draft?.subject||'Open relationship'),cell(r.action)]};
  }));
}
function trackerRow({id,body:r}){
    const values=Array.from({length:29},()=>cell());
    const link=root+'?lead='+id;
    values[0]=cell(r.name,link);values[1]=lookup('B');
    const reference=(col,url)=>{
      const value=lookup(col).userEnteredValue;
      // Sheets drops textFormat.link on formula cells. The URL must be in HYPERLINK itself.
      if(url){
        ensure(/^[a-f0-9-]{36}$/.test(id));
        value.formulaValue='=HYPERLINK("'+url+'",'+value.formulaValue.slice(1)+')';
      }
      return {userEnteredValue:value,userEnteredFormat:cell('',null,paper,forest,!!url).userEnteredFormat};
    };
    values[2]=reference('L');
    values[3]=reference('M',r.draft?root+'?review='+id:link);
    values[4]=reference('N');values[5]=cell(r.person);values[6]=cell(r.email);
    values[7]=cell(materials.find(m=>m.key===r.recommended)?.audience);
    values[8]=cell(r.sector);values[9]=cell(r.priority);values[11]=cell(r.location);
    values[12]=cell(r.observation);values[21]=lookup('C');values[22]=lookup('D');
    values[27]=cell('Open in Hub',link);values[28]=cell(id);
    return {values};
}
export function layout(sheetId,records,changes){
  const first=setup(sheetId,titles[0],29,5);
  const body=records.map(trackerRow);
  const guides=['TERRANODE     /     Business development     ·     Practice only',
    'Open a relationship to record a referral or link a project. Nothing here sends email.',
    'Edit Follow-up due (YYYY-MM-DD) or Relationship notes. Enter Hold under Stage to stop contact.',
    'Hub updates shows current project links. Expand hidden rows there to see older updates.'];
  const table=[...guides.map((v,i)=>({values:[cell(v,i===0?root:null,pale,forest,i===0)]})),head([...practiceHeaders,'Record ID']),...body];
  const reg=[head(['Resource','Drive or conversation ID','Verified revision','SHA-256'])];
  return [
    {updateSheetProperties:{properties:first,fields:'title,gridProperties'}},
    {addSheet:{properties:setup(history,titles[1],14,1)}},{addSheet:{properties:setup(catalog,titles[2],4,1)}},
    dataRange(sheetId,table),dataRange(history,[head(activityHeaders),...logRows(records,changes)]),dataRange(catalog,reg),
    ...guides.map((_,i)=>({mergeCells:{range:grid(sheetId,i,i+1,1,5),mergeType:'MERGE_ALL'}})),
    ...guides.map((v,i)=>({updateCells:{start:{sheetId,rowIndex:i,columnIndex:0},rows:[{values:[
      cell(['TN  /  PRACTICE','Open in Hub ↗','Quick edits','Project links'][i],i===1?root:null,forest,paper,true),cell(v,null,pale,forest,i===0)]}],fields:'userEnteredValue,userEnteredFormat'}})),
    ...[180,140,92,199,170,152,180].map((w,i)=>size(sheetId,i,i+1,w)),
    size(sheetId,7,29,155),size(sheetId,21,22,130),size(sheetId,22,23,230),size(sheetId,0,5,38,'ROWS'),size(sheetId,5,5+records.length,80,'ROWS'),
    ...[[5,21],[23,29]].map(([startIndex,endIndex])=>({updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex,endIndex},properties:{hiddenByUser:true},fields:'hiddenByUser'}})),
    {setBasicFilter:{filter:{range:grid(sheetId,4,60,0,29)}}},
    {repeatCell:{range:grid(sheetId,5,5+records.length,21,23),cell:{userEnteredFormat:{numberFormat:{type:'TEXT'}}},fields:'userEnteredFormat.numberFormat'}},
    hidden(history,'COLUMNS',9,14),hidden(catalog,'COLUMNS',1,4),
    ...[168,138,116,158,210,84,86,77,92,246,225].map((w,i)=>size(history,i,i+1,w)),
    size(history,0,60,74,'ROWS'),size(history,0,1,38,'ROWS'),
    ...[365,310,292,277].map((w,i)=>size(catalog,i,i+1,w)),size(catalog,0,27,54,'ROWS')];
}
const sheetApi=(authorized,id)=>async (suffix,requests)=>{
  ensure(/^[-\w]{10,160}$/.test(id));
  const url='https://sheets.googleapis.com/v4/spreadsheets/'+id;
  return authorized(url+suffix,requests?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests})}:{});
};
async function findFile(request,parent,id){
  if(id){
    const f=await request('files/'+id+'?fields='+sheetFields);
    checkSheet(f,bookKey,parent,id);return f;
  }
  const q="trashed=false and appProperties has { key='tn' and value='"+bookKey+"' }";
  const result=await request('files?spaces=drive&pageSize=2&q='+encodeURIComponent(q)+'&fields=nextPageToken,incompleteSearch,files('+sheetFields+')');
  ensure(!result.incompleteSearch&&!result.nextPageToken&&result.files?.length<=1);
  const file=result.files[0]||await request('files?fields='+sheetFields,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'TN - Business Development · Practice',description:root,parents:[parent],appProperties:{tn:bookKey},mimeType:'application/vnd.google-apps.spreadsheet'})});
  checkSheet(file,bookKey,parent);return file;
}
const recordsSQL="SELECT id,body,source_key LIKE 'practice:custom:%' AS enrol FROM bd_relationships WHERE source_key LIKE 'practice:%' ORDER BY source_key";
async function snapshot(tx){
  const records=await rows(tx,recordsSQL);
  for(const r of records){
    const deals=await rows(tx,`SELECT o.id,o.client,o.project,o.body->>'stage' AS stage,o.body->>'name' AS name,m.file_id AS book
      FROM bd_opportunities o LEFT JOIN drive_masters m ON m.project=o.project WHERE o.relationship=$1 ORDER BY o.created_at`,[r.id]);
    for(const d of deals)if(d.project)d.folder=(await one(tx,'SELECT file_id FROM drive_items WHERE item_key=$1 AND fingerprint IS NOT NULL',[itemKey('project',d.project)]))?.file_id;
    r.deals=deals.length?deals:[null];
  }
  return records;
}
const fingerprint=records=>hash(JSON.stringify(records.map(({id,body:r,deals})=>[id,r.stage,r.due,r.notes,r.action,r.draft?.pdf,r.draft?.subject,deals])));
export function publishRows(records,version,feedSize,width){
  const commands=[];
  if(width===11){
    // Only the staging app's original activity log needs the extra columns.
    commands.push({appendDimension:{sheetId:history,dimension:'COLUMNS',length:3}},
      {updateCells:{start:{sheetId:history,rowIndex:0,columnIndex:11},rows:[head(activityHeaders.slice(11))],fields:'userEnteredValue,userEnteredFormat'}},
      hidden(history,'COLUMNS',9,14));
  }else ensure(width>=14,'Hub updates is missing the PDF, subject or next action columns.');
  const latest=logRows(records,version);
  commands.push({appendCells:{sheetId:history,rows:latest,fields:'userEnteredValue,userEnteredFormat'}});
  // Retain historical snapshots for audit, but only the latest links are visible by default.
  if(feedSize>1)commands.push(hidden(history,'ROWS',1,feedSize));
  commands.push(size(history,feedSize,feedSize+latest.length,82,'ROWS'));
  return commands;
}
const field=(v,i)=>v[i]?.formattedValue||'';
function readResources(book){
  const data=book[2].data?.[0]?.rowData||[];
  const resources=[],versions=[];
  for(const {values:v=[]} of data.slice(1)){
    if(!field(v,1))continue;
    const i=bindings.indexOf(hash(field(v,1)));
    ensure(i>=0&&!resources[i],'Unknown or repeated item in Resources. Check the private resource list.');
    if(i<materials.length)ensure(field(v,3)===materials[i].digest,'A PDF version changed. Recheck the approved catalogue.');
    resources[i]=field(v,1);versions[i]=field(v,2).slice(0,100);
  }
  ensure(resources.filter(Boolean).length===0||resources.filter(Boolean).length===bindings.length,'Complete the Resources register before activating links.');
  return {resources,versions};
}
// Never write into an editable cell after setup. The Hub publishes an append-only
// feed. Manual overrides remain visible, and conflicting versions stop reconciliation.
export function additions(records,table,old={}){
  // Never recreate a removed row. Only an explicit new opt-in can add an ID.
  const ids=new Set(table.slice(5).map(row=>field(row.values||[],28)));
  const fresh=records.filter(r=>r.enrol&&!old[r.id]&&!ids.has(r.id));
  ensure(table.length+fresh.length<=60,'Practice tracker is full. Review the private tracker.');
  return fresh;
}
export function mergePractice(records,table,old={}){
  const remote=new Map(),edits=[],base={};
  const labels=table[4]?.values||[];
  for(const [i,name] of headers.entries()){
    const display=field(labels,i).trim();
    ensure(display===name||display===practiceHeaders[i],'Check heading '+practiceHeaders[i]+' in row 5 of Outreach practice.');
  }
  for(const {values:v=[]} of table.slice(5)){
    if(!v.some(c=>c?.formattedValue||c?.userEnteredValue))continue;
    const id=field(v,28);
    ensure(id&&!remote.has(id),'A record ID in column AC is missing or duplicated. Check the practice rows.');
    ensure(v[0].hyperlink===root+'?lead='+id,'A relationship link in column A does not match its record ID.');
    remote.set(id,v);
  }
  ensure(remote.size===records.length,'A practice row is missing or duplicated. Restore it before continuing.');
  for(const {id,body:r} of records){
    const v=remote.get(id);ensure(v&&field(v,0)===r.name,'A relationship name in column A differs from the original. Check its record ID.');
    const previous=old[id]||{},next={};base[id]=next;
    for(const [col,prop] of [[1,'stage'],[21,'due'],[22,'notes']]){
      const cell=v[col],raw=cell?.userEnteredValue;
      const manual=raw?.formulaValue||!raw?null:field(v,col).trim();
      const hub=r[prop]||'';
      const prev=previous[prop]||{hub,manual:null};
      if(manual!==null&&manual!==hub){
        ensure(manual!==prev.manual&&prev.hub===hub,'Both sides changed. Compare the latest Hub updates with the tracker and clear the conflicting manual override.');
        if(prop==='stage')ensure(manual==='Hold','Only a hold can be applied in Sheets. Review approvals and delivery in the Hub.');
        if(prop==='due')ensure(!r.reply&&!r.suppression&&r.stage!=='Hold'&&/^\d{4}-\d\d-\d\d$/.test(manual)&&Number.isFinite(Date.parse(manual))&&new Date(manual).toISOString().slice(0,10)===manual,'Use YYYY-MM-DD for an eligible follow-up.');
        ensure(manual.length<=1500,'Shorten the relationship note.');
        r[prop]=manual;
        if(prop==='stage'){r.approval=null;r.due='';r.verified=false}
        if(!edits.includes(id))edits.push(id);
      }
      next[prop]={hub:r[prop]||'',manual};
    }
  }
  return {base,edits};
}
export async function syncPractice(db,request,authorized){
  const state=await db.transaction(async tx=>{
    if(!await one(tx,"SELECT 1 FROM bd_relationships WHERE source_key='practice:0'"))return;
    const state=await one(tx,'SELECT * FROM bd_state WHERE id=1');
    if(Date.now()<(state.sync?.retryAt||0))return;
    state.parent=(await one(tx,'SELECT file_id FROM drive_items WHERE item_key=$1 AND fingerprint IS NOT NULL',[itemKey('layout','operations')]))?.file_id;
    state.records=await snapshot(tx);
    return state;
  });
  if(!state)return;
  try{
    ensure(state.parent,'Check the staging Operations System folder.');
    const file=await findFile(request,state.parent,state.sheet);
    const call=sheetApi(authorized,file.id);
    const mark=fingerprint(state.records);
    if(!state.sheet){
      const b=await call('?fields=sheets(properties(sheetId,title),data(rowData(values(userEnteredValue))))&ranges=A1:B6');
      if(b.sheets.length===1&&b.sheets[0].properties.title!==titles[0]){
        ensure(!b.sheets[0].data?.[0]?.rowData?.some(r=>r.values?.some(c=>c?.userEnteredValue)));
        await call(':batchUpdate',layout(b.sheets[0].properties.sheetId,state.records,mark));
      }
    }
    const ranges=[titles[0]+'!A1:AC60',titles[1]+'!J1:K',titles[2]+'!A1:D26'];
    const book=await call('?'+ranges.map(r=>'ranges='+encodeURIComponent(r)).join('&')+'&fields=sheets(properties(title,sheetId,gridProperties(columnCount)),data(rowData(values(formattedValue,userEnteredValue,hyperlink))))');
    ensure(book.sheets?.length===3&&book.sheets.every((t,i)=>t.properties.title===titles[i])&&
      book.sheets[1].properties.sheetId===history&&book.sheets[2].properties.sheetId===catalog,
      'Check the order and identity of Outreach practice, Hub updates and Resources.');
    const reg=readResources(book.sheets);
    const table=book.sheets[0].data[0].rowData;
    const fresh=additions(state.records,table,state.sync?.base);
    const {base,edits}=mergePractice(state.records.filter(r=>!fresh.includes(r)),table,state.sync?.base);
    for(const {id,body} of fresh){
      base[id]=Object.fromEntries(['stage','due','notes'].map(p=>[p,{hub:body[p]||'',manual:null}]));
    }
    const feed=book.sheets[1].data[0].rowData;
    ensure(feed.length<2000&&field(feed[0].values,1)==='Snapshot','Check the snapshot heading and history length in Hub updates.');
    const version=fingerprint(state.records);
    const commands=field(feed.at(-1).values,1)===version?[]:publishRows(state.records,version,feed.length,book.sheets[1].properties.gridProperties.columnCount);
    if(fresh.length){
      const sheetId=book.sheets[0].properties.sheetId;
      commands.push({appendCells:{sheetId,rows:fresh.map(trackerRow),fields:'userEnteredValue,userEnteredFormat'}},
        size(sheetId,table.length,table.length+fresh.length,80,'ROWS'));
    }
    if(commands.length){
      await findFile(request,state.parent,file.id);
      await call(':batchUpdate',commands);
    }
    await db.transaction(async tx=>{
      const current=await one(tx,'SELECT revision FROM bd_state WHERE id=1 FOR UPDATE');
      requireThat(current.revision===state.revision,409);
      let published=state.revision;
      for(const id of edits){
        await writeRecord(tx,id,state.records.find(r=>r.id===id).body);
        published=await logEvent(tx,'staging:drive','sheet',id);
      }
      await tx.query('UPDATE bd_state SET sheet=$1,sync=$2,last_sync=now(),problem=NULL WHERE id=1',
        [file.id,JSON.stringify({...reg,published,base})]);
    });
  }catch(err){
    const n=Math.min(5,(state.sync?.failures||0)+1);
    const reason=err.status===412?err.message:err.status===400?'Review practice tracker setup in Google Sheets. Check the sheet names, grid and ranges.':err.status===409?'An edit arrived during sync. Checking again.':
      'Tracker unavailable. Check the private staging connection and file. Retrying automatically.';
    await db.transaction(tx=>tx.query('UPDATE bd_state SET problem=$1,sync=$2 WHERE id=1 AND revision=$3',
      [reason,JSON.stringify({...state.sync,failures:n,retryAt:Date.now()+Math.min(300000,8000*2**n)}),state.revision]));
  }
}
