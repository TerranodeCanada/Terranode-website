import {address,header} from './inquiry-drafts.mjs';
import {requireThat,Problem} from './rules.mjs';
import {identities} from './letter.mjs';

const metadata='?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&fields=id,message(id,threadId,labelIds,internalDate,payload(headers))';
const valid=id=>typeof id==='string'&&/^(?:s:)?[\w-]{4,160}$/.test(id)&&id!=='send';
const path=id=>{
  requireThat(valid(id),400,'Choose a Gmail draft.');
  return 'drafts/'+encodeURIComponent(id);
};
function summary(d){
  const m=d.message;
  requireThat(m?.labelIds?.includes('DRAFT')&&!m.labelIds.some(l=>['SPAM','TRASH'].includes(l)),409,'This Gmail draft is no longer available.');
  return {id:d.id,subject:header(m,'subject'),to:address(header(m,'to')),from:address(header(m,'from')).toLowerCase(),
    updated:Number(m.internalDate),version:m.id,thread:m.threadId};
}
// No background scans. Only an explicit Gmail search lists draft headers.
export function gmailDrafts(request,read){
  async function list({query='',cursor=''}){
    requireThat(typeof query==='string'&&query.length<=128&&typeof cursor==='string'&&cursor.length<1024,400);
    const params=new URLSearchParams({maxResults:'12',fields:'drafts(id),nextPageToken'});
    if(query.trim())params.set('q',query.trim());
    if(cursor)params.set('pageToken',cursor);
    const result=await request('drafts?'+params);
    const drafts=result.drafts||[],rows=[];
    let skipped=0;
    for(let i=0;i<drafts.length;i+=4){
      const batch=await Promise.all(drafts.slice(i,i+4).map(async({id})=>{
        try{return summary(await request(path(id)+metadata))}
        catch(err){if(err.status!==409&&err.status!==502)throw err;skipped++;return null}
      }));
      rows.push(...batch.filter(Boolean));
    }
    requireThat(!skipped||rows.length,502,'Gmail could not load these drafts. Check the connection.');
    return {rows,cursor:result.nextPageToken||'',skipped};
  }
  async function source(ref,full=false){
    const d=await request(path(ref?.id)+(full?'?format=full':metadata));
    const m=d.message,info=summary(d);
    requireThat(info.id===ref.id&&info.version===ref.version&&info.thread===ref.thread,409,'The original changed in Gmail. Reopen it before continuing.');
    if(!full)return info;
    const heads=m.payload.headers||[];
    requireThat(!heads.some(h=>/^(cc|bcc|resent-|in-reply-to|references)/i.test(h.name)&&h.value?.trim())&&
      heads.filter(h=>/^to$/i.test(h.name)).length<=1&&(!header(m,'to')||info.to),409,
      'Open this draft in Gmail to preserve its recipients and replies.');
    const {form,existing}=await read({original:d.id,thread:info.thread},d);
    let text=form.text.replace(/\r\n/g,'\n').trimEnd(),footer='',signature='none';
    // Keep the existing address and opt-out together. Only split the known
    // company footer, never redact part of the writer's message.
    const tail=text.match(/\n+Team Terranode\nBespoke Construction\n([^\n]+)\n([^\n]+)\n([^\n]+)\n([^\n]+\n+To opt out[^\n]*)$/i);
    if(tail&&identities.length===3&&tail[1].startsWith(identities[0].email)&&
      identities.slice(1).every((person,i)=>tail[i+2].startsWith(person.name))){
      text=text.slice(0,tail.index).trimEnd();footer=tail[4];signature='info';
    }
    return {existing,letter:{subject:info.subject,from:identities.find(x=>x.email===info.from)?.email||identities[0].email,
      to:info.to,text,footer,signature,files:form.files,source:{id:d.id,thread:info.thread,version:m.id}}};
  }
  async function senders(){
    const result=await request('settings/sendAs?fields=sendAs(sendAsEmail,isPrimary,verificationStatus)');
    return identities.filter(i=>result.sendAs?.some(s=>s.sendAsEmail===i.email&&(s.isPrimary||s.verificationStatus==='accepted'))).map(i=>i.email);
  }
  const find=async id=>summary(await request(path(id)+metadata));
  return {list,source,senders,find};
}

// The delivery adapter is constructed only for an explicitly enabled production
// deployment. It has no retry path, including on timeouts or expired credentials.
export async function deliverLetter(grant,account,fetcher,raw){
  const entry=await grant.access(account.version);
  let result;
  try{
    const response=await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{Authorization:'Bearer '+entry.token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
    if(response.ok)result=await response.json();
  }catch{}
  if(!result?.id||!/^[0-9a-f]{12,32}$/.test(result.threadId))throw new Problem(502,'Delivery is uncertain. Check Gmail Sent before taking further action.');
  return result;
}
