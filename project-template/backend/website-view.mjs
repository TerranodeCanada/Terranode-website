import {e} from '../escape.mjs';
// Reuse only editable contact details from the visitor's own verified
// submission of this type. Never carry forward project text or consent.
export function contactDefaults(profile,kind){
  const fields=profile?.requests.find(r=>r.kind===kind)?.fields;
  const defaults={email:profile?.email||'',name:fields?.name||profile?.requests[0]?.fields.name||''};
  if(fields&&kind!=='change'){
    defaults.phone=fields.phone;
    defaults.company=fields.company;
    if(kind==='vendor')defaults.trade=fields.trade;
    else defaults.reply=fields.reply;
  }
  return defaults;
}
export const titles={enquiry:'Project inquiry',vendor:'Trade introduction',change:'Change request'};
export const when=value=>new Date(value).toLocaleString('en-CA',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const notices={sent:'Email sent',requested:'Sending email…',limited:'Email limit reached',disconnected:'Email off · Gmail disconnected',
  failed:'Email failed',unknown:'Email unconfirmed',portal:'Portal only'};
export function messageList(messages,owner=false){
  return messages.map(m=>{
    const team=m.author==='owner',mine=team===owner;
    const by=mine?'You':team?'Terranode':'Client';
    const delivery=mine&&notices[m.delivery]?' · '+notices[m.delivery]:'';
    return '<div class="web-message" '+(mine?'data-owner':'')+'><small>'+by+' · <time datetime="'+e(m.created)+'">'+
      e(when(m.created))+'</time>'+delivery+'</small>'+e(m.body)+'</div>';
  }).join('')||'<p>Start a private conversation here.</p>';
}
export function paintThread(el,messages,owner=false){
  const html=messageList(messages,owner);
  if(el.dataset.last===JSON.stringify(messages.map(m=>[m.id,m.delivery])))return;
  const follow=!el.children.length||el.scrollHeight-el.clientHeight-el.scrollTop<48;
  el.innerHTML=html;
  el.dataset.last=JSON.stringify(messages.map(m=>[m.id,m.delivery]));
  if(follow)el.scrollTop=el.scrollHeight;
}

export function summary(r){
  const names={name:'Name',email:'Email',contact:'Email',phone:'Phone',company:'Company',space:'Space',location:'Location',idea:'Your inquiry',trade:'Trade',region:'Region',credentials:'Credentials',reference:'Project reference',detail:'Requested change',timing:'Timing',callTime:'Call preference',service:'Service',reply:'Reply by',website:'Website',stage:'Planning',budget:'Budget'};
  return '<dl class="web-summary">'+Object.entries(r.fields).filter(([k,v])=>names[k]&&v&&v!=='To discuss')
    .map(([k,v])=>'<dt>'+names[k]+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>';
}
export function list(requests,selected,owner=false){
  return requests.map(r=>`<button class="web-select" data-request="${e(r.id)}" aria-current="${r.id===selected}"><b>${e(r.project?r.fields.company:owner?r.fields.company||r.fields.name:titles[r.kind])}</b><small>${e(r.project?(owner?r.fields.name+' · '+r.email:r.fields.reference):owner?titles[r.kind]+' · '+r.email:r.fields.location||r.fields.company||r.fields.reference||'Your inquiry')}</small><small>${e(r.status)} · ${e(when(r.updated||r.messages?.at(-1)?.created||r.created))}${owner&&r.latest==='visitor'?' · Client replied':''}</small></button>`).join('')||'<p>No inquiries yet.</p>';
}
