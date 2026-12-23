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
export const titles={enquiry:'Project enquiry',vendor:'Trade introduction',change:'Change request'};
export const when=value=>new Date(value).toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'});
export const messageList=messages=>messages.map(m=>`<div class="web-message" ${m.author==='owner'?'data-owner':''}><small>${m.author==='owner'?'Terranode':'You'} · ${e(when(m.created))}</small>${e(m.body)}</div>`).join('');
export function summary(r){
  const names={name:'Name',email:'Email',contact:'Email',phone:'Phone',company:'Company',space:'Space',location:'Location',idea:'Your enquiry',trade:'Trade',region:'Region',credentials:'Credentials',reference:'Project reference',detail:'Requested change',timing:'Timing',callTime:'Call preference',service:'Service',reply:'Reply by',website:'Website',stage:'Planning',budget:'Budget'};
  return '<dl class="web-summary">'+Object.entries(r.fields).filter(([k,v])=>names[k]&&v&&v!=='To discuss')
    .map(([k,v])=>'<dt>'+names[k]+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>';
}
export function list(requests,selected,owner=false){
  return requests.map(r=>`<button class="web-select" data-request="${e(r.id)}" aria-current="${r.id===selected}"><b>${e(owner?r.fields.company||r.fields.name:titles[r.kind])}</b><small>${e(owner?titles[r.kind]+' · '+r.email:r.fields.location||r.fields.company||r.fields.reference||'Your enquiry')}</small><small>${e(r.status)} · ${e(when(r.created))}${owner&&r.latest==='visitor'?' · New message':''}</small></button>`).join('')||'<p>No enquiries yet.</p>';
}
