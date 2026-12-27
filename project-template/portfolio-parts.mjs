import {btn,icon,money,date,e} from './ui.mjs';
import {iso} from './model.mjs';

export const link=(action,label,ico='',id='')=>btn(action,label,ico,'link',id);
export const arrow=icon('ChevronRight',16);
export const cash=n=>money(n,true);
export const join=(...parts)=>parts.filter(Boolean).join(' · ');
export const day=value=>value===iso()?'Today':date(value,true);
export const label=(title,hint)=>`<span class="hub-label"><b>${e(title)}</b><small>${e(hint)}</small></span>`;
export const circle=(ico,tone='')=>`<span class="pf-icon ${tone}">${icon(ico,17)}</span>`;
export const address=p=>join(p.code,p.site);
export const noRows=message=>`<p class="pf-empty">${e(message)}</p>`;
export const heading=(title,action='')=>`<div class="hub-sub"><h3>${e(title)}</h3>${action}</div>`;
