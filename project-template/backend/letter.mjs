import {readFileSync} from 'node:fs';
import {ownerEmail} from '../access-data.mjs';
import {contactCards} from './outreach-cards.mjs';
import {contactDownloads} from './outreach-model.mjs';
import {e} from '../escape.mjs';

export const signatureImages=new Map(contactCards);
for(const id of ['website','instagram','logo']){
  signatureImages.set(id,readFileSync(new URL('./outreach-art/'+id+'.png',import.meta.url)));
}

// Brand-owned artwork for read-only Team contact cards.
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
