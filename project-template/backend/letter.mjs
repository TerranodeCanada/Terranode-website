import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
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

// Only brand-owned assets. letterMime embeds each referenced image by CID.
const domain=ownerEmail.split('@')[1];
const phone='647 847 6633(NODE)';
const members=[
  {key:'dp',name:'Dipesh Patel',title:'Director of Business Development & Strategy',email:'dp@'+domain,phone},
  {key:'ms',name:'Manjil Sathavara',title:'Director of Operations and Project Coordination',email:'ms@'+domain,phone}
];
const company={key:'info',name:'Terranode Inc.',title:'Bespoke Construction',email:ownerEmail,phone};
const site='https://terranode.ca/',social='https://www.instagram.com/terranodecanada/';
const start=w=>`<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="${w}" style="width:${w}px;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:#26352f"><tbody>`;
const cell=(w,content,style='',align='center')=>`<td width="${w}" valign="middle" align="${align}" style="width:${w}px;padding:0;vertical-align:middle;text-align:${align};${style}">${content}</td>`;
const link=(url,text)=>`<a href="${e(url)}" style="color:#26352f;text-decoration:none"><span style="color:#26352f;text-decoration:none">${e(text)}</span></a>`;
function picture(id,url,alt,w,h=w){
  return `<a href="${url}" style="text-decoration:none;color:transparent;line-height:0;font-size:0"><img src="/admin/outreach/${id}.png" width="${w}" height="${h}" alt="${e(alt)}" style="width:${w}px;height:${h}px;vertical-align:middle;border:0;color:transparent;font-size:0;${id==='logo'?'background-color:#fffffe':''}"></a>`;
}
function cardHTML(user){
  const team=user===company, key=team?'team':user.key;
  const name=team?'Team Terranode':user.name;
  const [first,last]=name.split(' ');
  const heading=`<div style="font:${team?'22px/28px':'21px/25px'} Georgia,serif;white-space:nowrap">${e(first)} <i>${e(last)}</i></div>`;
  const title=team?'':`<div style="font-size:12px;line-height:16px;color:#54655b;padding-top:3px">${e(user.title).replace('Business Development','Business<br>Development').replace('Operations and','Operations<br>and')}</div>`;
  const call=link('tel:+16478476633',phone), mail=link('mailto:'+user.email,user.email);
  const details=`<div style="font-size:13px;line-height:${team?20:18}px;white-space:nowrap;padding-top:${team?8:9}px">${team?mail+'<br>'+call:call+'<br>'+mail}</div>`;
  const zero='font-size:0;line-height:0;';
  const qr=picture(key,contactDownloads[key],'Save '+name+' contact',96);
  const icons=start(team?58:96)+'<tr>'+cell(team?29:48,picture('website',site,'Website',22),zero,team?'left':'center')+
    cell(team?29:48,picture('instagram',social,'Instagram',22),zero,team?'right':'center')+'</tr></tbody></table>';
  const left=heading+title+details+(team?'<div style="padding-top:9px">'+icons+'</div>':'');
  const right=team?qr:start(96)+'<tr>'+cell(96,qr,zero)+'</tr><tr>'+cell(96,icons,zero+'padding-top:6px;')+'</tr></tbody></table>';
  const logo=cell(212,picture('logo',site,'TERRANODE — BESPOKE CONSTRUCTION',206,50),zero,'left');
  const motto=cell(100,'Keep Becoming.','font:italic 13px/18px Georgia,serif;color:#b66a4e;white-space:nowrap;','right');
  const directory=team?'<tr><td colspan="2">'+start(312)+'<tr>'+members.map((member,index)=>
    cell(156,'<b>'+e(member.name)+'</b><br>'+link('mailto:'+member.email,member.email),
      'padding-top:9px;font-size:12px;line-height:16px;white-space:nowrap;',index?'right':'left')
  ).join('')+'</tr></tbody></table></td></tr>':'';
  return start(312)+'<tr>'+cell(216,left,'','left')+cell(96,right,zero)+'</tr>'+directory+
    '<tr><td colspan="2" style="height:7px;font-size:1px;line-height:1px;border-bottom:1px solid #c5aa97">&nbsp;</td></tr>'+
    '<tr><td colspan="2" style="padding-top:4px">'+start(312)+'<tr>'+logo+motto+'</tr></tbody></table></td></tr></tbody></table>';
}
export const identities=[company,...members].map(person=>({...person,html:cardHTML(person)}));

export function ready(letter){
  requireThat(identities.some(i=>i.email===letter.from)&&mailboxAddress(letter.to),400,'Choose a sender and one recipient.');
  subjectHeader(letter.subject);
  requireThat(letter.text?.trim(),400,'Enter a message before review.');
}
function plainCard(card){
  if(!card)return '';
  const team=card.key==='info';
  const head=team?['Team Terranode',card.email,card.phone,...members.map(p=>p.name+'  '+p.email)]:[card.name,card.title,card.phone,card.email];
  return [...head,site,social,'https://wa.me/16478476633',contactDownloads[team?'team':card.key],'Keep Becoming.'].join('\n');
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
