import qr from 'qrcode-generator';
import {randomUUID} from 'node:crypto';
import {ownerEmail} from '../access-data.mjs';
import {e} from '../escape.mjs';

const encode=text=>Buffer.from(text).toString('base64').match(/.{1,76}/g).join('\r\n');

// Both representations carry the same action. Encode locally and attach a
// real MIME image. No callback to a tracking pixel or third-party renderer.
function inlineCode(link){
  const image=qr(0,'M');
  image.addData(link);
  image.make();
  const id=randomUUID()+'@terranode.ca';
  const data=Buffer.from(image.createDataURL(5,20).split(',')[1],'base64');
  const size=3*(image.getModuleCount()+8);
  return {id,data,html:`<div style="padding:16px 0;text-align:center"><img src="cid:${id}" alt="Scan to open the same private link" width="${size}" height="${size}" style="display:block;margin:0 auto;background:white"><p style="margin:4px 0;color:#53655a;font-size:13px">Scan to open on another device</p></div>`};
}

export function linkedMail({to,subject,plain,html,link}){
  const outer='tn-'+randomUUID(),inner='tn-'+randomUUID();
  const image=link&&inlineCode(link);
  const message=html.replace('<!--code-->',image?.html||'');
  const type=(kind,boundary)=>'Content-Type: multipart/'+kind+'; boundary="'+boundary+'"';
  const data=content=>['Content-Transfer-Encoding: base64','',encode(content)];
  const text=(format,content)=>['Content-Type: text/'+format+'; charset=UTF-8',...data(content)];
  const parts=['From: Terranode <'+ownerEmail+'>','To: '+to,'Reply-To: '+ownerEmail,
    'Subject: Terranode | '+subject,'MIME-Version: 1.0',type('alternative',outer),'',
    '--'+outer,...text('plain',plain),'--'+outer];
  if(image)parts.push(type('related',inner),'','--'+inner);
  parts.push(...text('html',message));
  if(image)parts.push('--'+inner,'Content-Type: image/gif; name="terranode.gif"',
    'Content-ID: <'+image.id+'>','Content-Disposition: inline; filename="terranode.gif"',
    ...data(image.data),'--'+inner+'--');
  return Buffer.from([...parts,'--'+outer+'--',''].join('\r\n')).toString('base64url');
}

export function chatNotice({to,production,body,subject,link}){
  const brand=production?'TERRANODE':'TERRANODE / STAGING';
  const action=link.includes('/admin/')?'Open in Operating Hub':'Open Inquiries';
  const plain=[brand,body,link,'Sign in with your account to read the message.'].join('\r\n\r\n');
  const html=`<!doctype html><html lang="en"><body style="background:#f5f2e9;padding:20px 12px;font:16px/1.55 Arial,sans-serif;color:#26352f">
    <div style="max-width:480px;margin:auto;padding:28px;background:#fffefa;border-radius:14px">
    <strong style="letter-spacing:2px">${brand}</strong>
    <h1 style="font:normal 30px/1.15 Georgia,serif">${e(body)}</h1>
    <p>Sign in to read and reply privately.</p>
    <a href="${e(link)}" style="padding:14px 20px;display:inline-block;background:#26352f;color:#fffefa;text-decoration:none;border-radius:6px">${action}</a>
    <!--code--><p style="font-size:13px;overflow-wrap:anywhere">If the button doesn't open, use <a href="${e(link)}">this direct link</a>.</p>
    </div></body></html>`;
  return linkedMail({to,subject,plain,html,link});
}
