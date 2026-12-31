import {randomUUID} from 'node:crypto';
import {requireThat} from './rules.mjs';

const visible=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value);
const encode=value=>Buffer.from(value).toString('base64');
export const part=value=>encode(value).match(/.{1,76}/g).join('\r\n');
const utf8=s=>'=?UTF-8?B?'+encode(s)+'?=';
export function subjectHeader(value){
  requireThat(visible(value)&&value.trim()&&value.length<=240,400,'Check the subject.');
  const words=[];let word='';
  for(const c of value){
    if(Buffer.byteLength(word+c)>42){words.push(utf8(word));word=''}
    word+=c;
  }
  return [...words,utf8(word)].join('\r\n ');
}
export const mailboxAddress=s=>visible(s)&&s.length<=254&&
  /^[A-Za-z0-9!#$%&'*+/=?^_{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(s);
export const messageRef=s=>visible(s)&&s.length<300&&/^<[^<>\s@]+@[^<>\s@]+>$/.test(s);
export function draftMime({to,subject,text,files=[],marker,id,reply}){
  requireThat(typeof text==='string'&&text.trim()&&Buffer.byteLength(text)<=60000,400,'Enter a message up to 60 KB.');
  requireThat(/^[a-zA-Z0-9-]{1,64}$/.test(id)&&['X-Terranode-Copy','X-Terranode-Practice','X-Terranode-Draft'].includes(marker),400);
  const headers=[];
  if(marker==='X-Terranode-Draft'){
    requireThat(mailboxAddress(to),400,'Enter one recipient email address.');
    headers.push('To: '+to);
    if(reply){
      requireThat(messageRef(reply.messageId)&&reply.to===to&&reply.subject===subject,409,'Review the inquiry again.');
      const refs=(reply.refs||'').split(/\s+/).filter(messageRef);
      headers.push('In-Reply-To: '+reply.messageId,'References: '+[...refs.slice(-2),reply.messageId].join(' '));
    }
  }
  headers.push('Subject: '+subjectHeader(subject),marker+': '+id,'MIME-Version: 1.0');
  const body=['Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',part(text)];
  return message(headers,body,files);
}

export function message(headers,body,files,encoding='utf8'){
  if(files.length){
    const boundary='tn_'+randomUUID();
    headers.push('Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,...body);
    for(const {name,type,bytes} of files){
      const ascii=name.replace(/[^a-zA-Z0-9._ -]/g,'_');
      const filename=encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
      headers.push('--'+boundary,'Content-Type: '+type,
        'Content-Disposition: attachment; filename="'+ascii+'";',
        " filename*=UTF-8''"+filename,'Content-Transfer-Encoding: base64','',part(bytes));
    }
    headers.push('--'+boundary+'--','');
  }else headers.push(...body);
  return Buffer.from(headers.join('\r\n'),encoding).toString('base64url');
}

// Keep the complete MIME entity as the first part, including HTML, inline
// artwork and original attachments. Never reconstruct it from editor text.
export function appendFiles(raw,files){
  const safe=ok=>requireThat(ok,409,'Use Gmail to edit this message format.');
  safe(typeof raw==='string'&&raw.length<=21000000&&files.length);
  const source=Buffer.from(raw,'base64url').toString('latin1');
  const split=source.indexOf('\r\n\r\n');
  safe(split>0&&split<100000);
  const headers=[],entity=[];
  for(const field of source.slice(0,split).split(/\r\n(?![ \t])/)){
    safe(/^[\x21-\x39\x3b-\x7e]+:/.test(field)&&!/(^|[^\r])\n|\r(?!\n)/.test(field));
    safe(!/^(?:dkim-signature|domainkey-signature|content-length|resent-[^:]+):/i.test(field));
    if(/^content-/i.test(field)){
      safe(!/^content-type:\s*(?:multipart\/(?:signed|encrypted)|application\/(?:x-)?pkcs7)/i.test(field));
      entity.push(field);
    }else if(!/^mime-version:/i.test(field))headers.push(field);
  }
  safe(entity.filter(h=>/^content-type:/i.test(h)).length===1);
  headers.push('MIME-Version: 1.0');
  return message(headers,[...entity,'',source.slice(split+4)],files,'latin1');
}
