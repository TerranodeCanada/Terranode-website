import {e} from '../escape.mjs';

export const jump=(label,action,id='',extra='')=>`<button type="button" data-do="${action}" data-id="${e(id)}" class="${extra}">${e(label)}</button>`;
export const link=(label,href,away=false)=>`<a href="${e(href)}"${away?' target="_blank" rel="noopener noreferrer"':''}>${e(label)}${away?' ↗':''}</a>`;
export const openDoc=id=>'https://drive.google.com/file/d/'+encodeURIComponent(id)+'/view';
export const openSheet=id=>'https://docs.google.com/spreadsheets/d/'+encodeURIComponent(id)+'/edit';
export const fmt=v=>v==null?'Budget unknown':new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:2,minimumFractionDigits:v%100?2:0}).format(v/100);
export const stamp=t=>new Date(t).toLocaleString('en-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'});
