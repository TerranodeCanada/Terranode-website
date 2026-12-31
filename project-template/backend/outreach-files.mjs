import {hash,requireThat,Problem,actor} from './rules.mjs';
import {one,audit} from './database.mjs';
import {materials,bindings} from './outreach-catalog.mjs';
import {maxBytes,maxFiles,fileType} from './attachment-rules.mjs';

const native=['document','spreadsheet','presentation'].map(type=>'application/vnd.google-apps.'+type);
const fields='id,name,size,version,trashed,mimeType,capabilities(canDownload)';
const fileID=id=>typeof id==='string'&&/^[\w-]{10,150}$/.test(id);
export const deckIds=value=>{
  const ids=String(value||'').split(',');
  return materials.map((m,i)=>fileID(ids[i])&&hash(ids[i])===bindings[i]?ids[i]:'');
};
const check=(ok,why='Choose a PDF, image, text file or Office document.')=>requireThat(ok,400,why);
export function uploaded(data){
  check(typeof data==='string'&&data.length<=Math.ceil(maxBytes/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(data),'Choose a non-empty file up to 10 MB.');
  return Buffer.from(data,'base64');
}
export async function cacheDeck(tx,p,input){
  const m=materials.find(d=>d.key===input.key);
  const bytes=uploaded(input.data);
  check(m&&bytes.length===m.size&&hash(bytes)===m.digest,'This file differs from the approved edition. The Library was left unchanged.');
  await tx.query('INSERT INTO bd_decks(key,digest,content) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET digest=$2,content=$3 WHERE bd_decks.digest<>$2',
    [m.key,m.digest,bytes]);
  await audit(tx,actor(p),'business.library',m.key,0);
  return {key:m.key};
}
function describe(file){
  const pdf=native.includes(file.mimeType);
  const name=pdf?file.name+'.pdf':file.name;
  if(!fileID(file.id)||file.trashed||!file.capabilities?.canDownload||!fileType(name)||!file.version)return;
  const size=pdf?null:Number(file.size);
  if(!pdf&&(!Number.isSafeInteger(size)||size<1||size>maxBytes))return;
  return {source:'drive',id:file.id,name,size,version:file.version};
}

// Paths are constructed here. A pasted URL supplies a file ID, never a fetch destination.
export function driveFiles(read){
  const details=async id=>{
    check(fileID(id),'Choose an accessible Google Drive file.');
    const file=describe(await read('files/'+id+'?fields='+fields+'&supportsAllDrives=true'));
    check(file?.id===id,'Choose a downloadable PDF, image, text file or document up to 10 MB.');
    return file;
  };
  async function search({id,query}){
    if(id)return [await details(id)];
    check(typeof query==='string'&&query.length<=140);
    const term=query.trim().replace(/[\\']/g,"\\$&");
    const q="trashed=false and mimeType!='application/vnd.google-apps.folder' and mimeType!='application/vnd.google-apps.shortcut'"+
      (term?" and name contains '"+term+"'":'');
    const params=new URLSearchParams({q,fields:'files('+fields+')',pageSize:100,orderBy:'modifiedTime desc',spaces:'drive'});
    const data=await read('files?'+params);
    return (data.files||[]).map(describe).filter(Boolean).slice(0,25);
  }
  async function download(item,remaining){
    const file=await details(item.id);
    const unchanged=other=>requireThat(file.version===other.version&&file.name===other.name,409,'This file changed in Drive. Remove it and choose it again.');
    unchanged(item);
    check(file.size===null||file.size<=remaining,'Attachments exceed 10 MB.');
    const suffix=file.size===null?'/export?mimeType=application%2Fpdf':'?alt=media&supportsAllDrives=true';
    const bytes=await read('files/'+file.id+suffix,remaining);
    unchanged(await details(item.id));
    requireThat(file.size===null||bytes.length===file.size,409,'The Drive download was incomplete.');
    return {name:file.name,bytes};
  }
  return {search,download,details};
}

export async function readDriveResponse(response,limit){
  if(!response.ok){
    await response.body?.cancel();
    throw new Problem(400,'Drive can’t open this file. Choose it from Google Drive for desktop or drop the file here.');
  }
  if(limit===undefined)return response.json();
  const chunks=[];let size=0;
  for await(const chunk of response.body){
    size+=chunk.length;
    requireThat(size<=limit,413,'Attachments exceed 10 MB.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function deckFile(db,drive,ids,{key,id},remaining){
  const index=materials.findIndex(m=>m.key===key),m=materials[index];
  check(m&&m.size<=remaining,'Check the deck and the 10 MB attachment limit.');
  const row=await db.transaction(tx=>one(tx,'SELECT content FROM bd_decks WHERE key=$1 AND digest=$2',[key,m.digest]));
  if(row){
    const bytes=Buffer.from(row.content);
    requireThat(hash(bytes)===m.digest,409,'The Library needs to be synced.');
    return {name:m.name,bytes};
  }
  const approved=ids[index]||(fileID(id)&&hash(id)===bindings[index]&&id);
  requireThat(approved&&drive,412,'Select this PDF from your device or prepare the approved PDFs in Library first.');
  const file=await drive.download(await drive.details(approved),remaining);
  requireThat(hash(file.bytes)===m.digest,409,'The file in Drive differs from the approved deck.');
  return file;
}
export async function attachments(items,{db,drive,ids=[],existing}={}){
  check(Array.isArray(items)&&items.length<=maxFiles,'Choose up to 10 files.');
  let remaining=maxBytes;
  const files=[];
  for(const item of items){
    check(item&&typeof item==='object'&&remaining>0,'Check attachments. The limit is 10 MB.');
    let file;
    if(item.source==='library')file=await deckFile(db,drive,ids,item,remaining);
    else if(item.source==='drive'&&drive)file=await drive.download(item,remaining);
    else if(['gmail','stored'].includes(item.source)&&existing)file=await existing(item,remaining);
    else if(item.source==='device')file={name:item.name,bytes:uploaded(item.data)};
    else throw new Problem(400,'Choose the attachment again.');
    const {name,bytes}=file,type=fileType(name);
    check(type&&bytes.length>0);
    check(!files.some(f=>f.name.toLowerCase()===name.toLowerCase()),'Remove duplicate attachment names.');
    if(type==='application/pdf')check(bytes.subarray(0,5).toString()==='%PDF-','Choose a valid PDF.');
    if(type==='image/jpeg')check(bytes.subarray(0,3).toString('hex')==='ffd8ff');
    if(type==='image/png')check(bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a');
    if(type==='image/webp')check(bytes.subarray(8,12).toString()==='WEBP');
    if(type.startsWith('application/vnd.'))check(bytes.length>=4&&bytes.readUInt16BE(0)===0x504b);
    if(type.startsWith('text/'))check(!bytes.includes(0));
    remaining-=bytes.length;
    requireThat(remaining>=0,413,'Attachments exceed 10 MB.');
    files.push({name,bytes,type});
  }
  return files;
}
