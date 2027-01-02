import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {outreachSignature} from './outreach.mjs';
import {ownerEmail} from '../access-data.mjs';
import {contactCards} from './outreach-cards.mjs';
import {contactDownloads} from './outreach-model.mjs';
import {part,subjectHeader,message,mailboxAddress} from './draft-mime.mjs';
import {requireThat} from './rules.mjs';
import {e} from '../escape.mjs';

export const signatureImages=new Map(contactCards);
for(const id of ['website','instagram','logo']){
  signatureImages.set(id,readFileSync(new URL('./outreach-art/'+id+'.png',import.meta.url)));
}

// Resolve the existing server-side directory only. The renderer has no
// mailbox records, client addresses, personal signature files or remote images.
const domain=ownerEmail.split('@')[1];
const directory=outreachSignature.split('\n').map(row=>row.split(/\s+·\s+/));
function teamMember(key,i){
  const row=directory.find(([,email])=>email===key+'@'+domain);
  if(!row||!mailboxAddress(row[1])||!/^\d{3} \d{3} \d{4}$/.test(row[2]))return;
  const [name,email,local]=row;
  const title=['Director of Business Development & Strategy','Director of Operations and Project Coordination'][i];
  return {key,name,email,phone:'+1 '+local,title};
}
const members=[...contactCards.keys()].map(teamMember).filter(Boolean);
const company={key:'info',name:'Terranode Inc.',title:'Bespoke Construction',email:ownerEmail};
const site='https://terranode.ca/',social='https://www.instagram.com/terranodecanada/';
const ink='#26352f',quiet='#54655b';
const img=(id,size,label,height=size)=>`<img src="/admin/outreach/${id}.png" width="${size}" height="${height}" alt="${e(label)}" style="border:0">`;
const link=(href,label)=>`<a href="${e(href)}" style="text-decoration:none;color:${ink}">${label}</a>`;
const qr=user=>link(contactDownloads[user.key],img(user.key,130,'Save '+user.name+' contact'))+
  `<div style="font:13px/18px Arial,sans-serif;color:${quiet};padding-top:4px">Scan or tap to save</div>`;
const details=user=>(user.phone?link('tel:'+user.phone.replaceAll(' ',''),e(user.phone))+'<br>':'')+
  link('mailto:'+user.email,e(user.email));
function cardHTML(user){
  const team=user===company;
  const names=user.name.split(' '),last=names.pop();
  const title=e(user.title).replace('Business Development','Business<br>Development').replace('Operations and','Operations<br>and');
  const main=`<div style="font:normal 28px/34px Georgia,serif;white-space:nowrap">${e(names.join(' '))} <i>${e(last)}</i></div>
    <div style="font:16px/21px Arial,sans-serif;color:${quiet};padding-top:8px">${title}</div>
    <div style="font:16px/24px Arial,sans-serif;padding-top:10px">${details(user)}</div>
    <div style="padding-top:8px">${link(site,img('website',24,'Website'))}&nbsp;&nbsp;${link(social,img('instagram',24,'Instagram'))}</div>`;
  const people=members.map(person=>`<td width="230" style="vertical-align:top;padding:12px 0 0;font:14px/21px Arial,sans-serif">${qr(person)}
    <div style="font:bold 15px/22px Arial,sans-serif;padding-top:5px">${e(person.name)}</div>${details(person)}</td>`).join('');
  const card=team?`<tr><td colspan="2">${main}</td></tr><tr>${people}</tr>`:
    `<tr><td style="width:310px;vertical-align:top;padding-right:20px">${main}</td>
    <td style="width:130px;vertical-align:top;text-align:center;padding-top:8px">${qr(user)}</td></tr>`;
  const table='<table role="presentation" cellpadding="0" cellspacing="0" width="460" style="width:460px;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:'+ink+'">';
  return `${table}${card}</table>${table}
    <tr><td colspan="2" style="height:12px;border-bottom:1px solid #c5aa97;font-size:1px;line-height:1px">&nbsp;</td></tr>
    <tr><td style="padding-top:8px;vertical-align:middle">${link(site,img('logo',320,'Terranode',78))}</td>
    <td style="padding-top:8px;vertical-align:middle;font:italic 19px/25px Georgia,serif;color:#B66A4E;white-space:nowrap">Keep Becoming.</td></tr></table>`;
}
export const identities=[company,...members].map(person=>({...person,html:cardHTML(person)}));

export function ready(letter){
  requireThat(identities.some(i=>i.email===letter.from)&&mailboxAddress(letter.to),400,'Choose a sender and one recipient.');
  subjectHeader(letter.subject);
  requireThat(letter.text?.trim(),400,'Enter a message before review.');
}
function plainCard(card){
  if(!card)return '';
  const people=card.key==='info'?identities.slice(1).map(x=>[x.name,x.phone,x.email].join(' · ')):[];
  return [card.name,card.title,card.phone,card.email,...people,site,social,'Keep Becoming.'].filter(Boolean).join('\n');
}
export function letterMime(letter,files){
  ready(letter);
  const sender=identities.find(x=>x.email===letter.from);
  const card=identities.find(x=>x.key===letter.signature);
  requireThat(card||letter.signature==='none',400);
  const headers=['From: "'+sender.name+'" <'+sender.email+'>','To: '+letter.to,
    'Subject: '+subjectHeader(letter.subject),'MIME-Version: 1.0'];
  const plain=[letter.text,plainCard(card),letter.footer].filter(Boolean).join('\n\n');
  const text=['Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',part(plain)];
  if(!card)return message(headers,text,files);
  // CID images work without a Google login or public Drive sharing.
  const related=randomUUID(),alt=randomUUID(),images=new Map();
  const signature=card.html.replace(/\/admin\/outreach\/(\w+)\.png/g,(_,id)=>{
    requireThat(signatureImages.has(id),409);
    images.set(id,id+'.'+related+'@'+domain);
    return 'cid:'+images.get(id);
  });
  const lines=value=>e(value).replace(/\r?\n/g,'<br>');
  const html='<div style="font:16px/1.5 Arial,sans-serif">'+lines(letter.text)+'</div><br>'+signature+
    (letter.footer?'<p style="font:13px/1.5 Arial,sans-serif">'+lines(letter.footer)+'</p>':'');
  const body=['Content-Type: multipart/alternative; boundary="'+alt+'"','','--'+alt,...text,
    '--'+alt,'Content-Type: multipart/related; boundary="'+related+'"','','--'+related,
    'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',part(html)];
  for(const [id,cid] of images)body.push('--'+related,'Content-Type: image/png','Content-ID: <'+cid+'>',
    'Content-Disposition: inline','Content-Transfer-Encoding: base64','',part(signatureImages.get(id)));
  body.push('--'+related+'--','--'+alt+'--','');
  return message(headers,body,files);
}
