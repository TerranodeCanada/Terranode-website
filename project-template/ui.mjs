import cover from '../dist/assets/welcome-1600.jpg';
import restaurant from '../dist/assets/raju-albion-daylight-1600.jpg';
import booth from '../dist/assets/atithi-1-1600.jpg';
import { iso } from './model.mjs';

export const covers = [cover,restaurant,booth];
export const $ = (sel,root=document) => root.querySelector(sel);
export const e = (v='') => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money = (n,full=false) => n==null?'—':(n<0?'−':'')+'$'+(Math.abs(n)/100).toLocaleString('en-CA',{minimumFractionDigits:full||n%100?2:0,maximumFractionDigits:2});
export const date = (s,year=false) => s ? new Date(s+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:year?'numeric':undefined}) : '—';
export const icon = (name,size=18) => `<svg width="${size}" height="${size}" aria-hidden="true" class="icon"><use href="#i${name}"></use></svg>`;
export const btn = (action,label,ico='',cls='btn',id='',attr='') =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${e(id)}" ${attr}>${ico?icon(ico):''}${label}</button>`;
export const ib = (action,label,ico,id='',cls='ib') =>
  btn(action,'',ico,cls,id,`title="${e(label)}" aria-label="${e(label)}"`);
export const tag = name => `<span class="tag ${['Complete','Received','Accepted','Paid'].includes(name)?'green':['In progress','Ordered','Pending','Unpaid'].includes(name)?'clay':''}">${e(name)}</span>`;
export const empty = (title,action='')=>`<div class="empty">${e(title)}${action}</div>`;
export const firstStep = (symbol,label,detail,action)=>`<div class="first-step">
  <span class="badge-icon">${icon(symbol,21)}</span>
  <h2>${e(label)}</h2><p>${e(detail)}</p>${action}</div>`;
export const title = (label,subtitle,actions='')=>`<div class="heading"><div><h1 tabindex="-1">${label}</h1><p>${e(subtitle)}</p></div><div class="actions">${actions}</div></div>`;
export const metric = (label,value,hint,ico,action,id) =>
  btn(action,`<span class="metric-name">${icon(ico,17)}${label}</span><strong class="${String(value).startsWith('−')?'negative':''}">${value}</strong><small>${hint}</small>`,'','metric',id);
export const card = (label,body,actions='',cls='')=>`<section class="card ${cls}"><div class="card-head"><h2>${label}</h2>${actions}</div>${body}</section>`;
export function options(choices,value) {
  return choices.map(c=>{
    const [id,label] = Array.isArray(c)?c:[c,c];
    return `<option value="${e(id)}" ${String(id)===String(value)?'selected':''}>${e(label)}</option>`;
  }).join('');
}
export const statuses = ['Planned','In progress','Complete'];
export const orderStatuses = ['To order','Ordered','Received'];
export const dueLabel = day => day===iso()?'Today':date(day);
export const sortTasks = p => [...p.tasks].sort((a,b)=>a.start.localeCompare(b.start));
export const progress = p => p.tasks.length ? Math.round(p.tasks.filter(t=>t.status==='Complete').length/p.tasks.length*100) : 0;
export const go = (label,id)=>btn('go',label+icon('ArrowUpRight',15),'','link',id);
