import {threadKey} from './outreach-model.mjs';

// The directory and Today use the same last *exchange*. Never match on
// display names, infer a reply from a note, or attach a referrer's email to a buyer.
export function lastContacts(data,chats,logs){
  const last=new Map();
  const people=new Map((data.clients||[]).map(c=>[c.id,c]));
  const clients=new Map((data.projects||[]).map(p=>[p.id,p.client]));
  const leads=new Map(data.leads.map(r=>[r.id,r]));
  const sources=new Map(data.leads.filter(r=>r.inquiry).map(r=>[r.inquiry,r]));
  const linked=new Map(data.leads.filter(threadKey).map(r=>[threadKey(r),r]));
  const primary=new Map();
  for(const r of data.leads){
    const c=people.get(r.client);
    if(c&&r.email&&r.email.trim().toLowerCase()===c.email?.trim().toLowerCase()&&!primary.has(c.id))primary.set(c.id,r);
  }
  function add(at,channel,ref,r,client){
    if(!at||!Number.isFinite(Date.parse(at)))return;
    if(!r&&client)r=primary.get(client);
    if(r)client=primary.get(r.client)===r?r.client:undefined;
    const key=client?'client:'+client:r?'contact:'+r.id:ref.thread?'thread:'+ref.thread:'inquiry:'+ref.inquiry;
    if(last.has(key)&&Date.parse(last.get(key).at)>=Date.parse(at))return;
    last.set(key,{id:'recent:'+key,kind:'recent',at,channel,lead:r?.id,client,...ref});
  }
  for(const t of data.inbox?.rows||[]){
    if(t.issue||t.held||t.blocked||!['Awaiting reply','Reply received'].includes(t.last_event))continue;
    const r=linked.get(t.id)||leads.get(t.lead);
    add(t.sent_at,'Email sent',{thread:t.id},r,t.client);
    add(t.reply_at,'Email received',{thread:t.id},r,t.client);
  }
  for(const q of data.inquiries){
    const channel=q.author==='owner'?'Inquiry answered':q.latest?'Inquiry message':'Inquiry received';
    add(q.updated||q.created_at,channel,{inquiry:q.id},sources.get(q.id),q.profile);
  }
  for(const chat of chats){
    const client=clients.get(chat.project);
    if(client)add(chat.updated,chat.author==='owner'?'Chat sent':'Chat received',{project:chat.project,chat:chat.id},null,client);
  }
  for(const log of logs){
    const r=leads.get(log.resource);
    if(r&&['Call','Email','Meeting'].includes(log.channel))add(log.at,log.channel,{},r);
  }
  // Imported dates have day precision only. Don't invent a time of day.
  for(const r of data.leads){
    if(threadKey(r))continue;
    for(const [at,channel] of [[r.reply,'Reply received'],[r.sent,'Email sent'],[r.last,'Contact']]){
      if(/^\d{4}-\d{2}-\d{2}$/.test(at))add(at+'T05:00:00Z',channel,{dayOnly:true},r);
    }
  }
  return [...last.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.id.localeCompare(b.id));
}
