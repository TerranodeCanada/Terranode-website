import {iso,shift} from './model.mjs';

// Use calendar days, including both endpoints, even over a daylight-saving change.
export const daysBetween=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
export const duration=t=>daysBetween(t.start,t.end)+1;
export function adjustTask(task,part,delta) {
  const days=Math.round(delta);
  const limit=duration(task)-1;
  const start=part==='end'?task.start:shift(task.start,part==='start'?Math.min(days,limit):days);
  const end=part==='start'?task.end:shift(task.end,part==='end'?Math.max(days,-limit):days);
  return {start,end};
}

export function projectRange(tasks) {
  const first=tasks.map(t=>t.start).sort()[0]||iso();
  const last=tasks.map(t=>t.end).sort().at(-1)||first;
  const pad=Math.max(2,Math.ceil(daysBetween(first,last)*.05));
  const left=shift(first,-pad);
  const start=shift(left,-((new Date(left).getUTCDay()+6)%7));
  const days=Math.max(14,Math.ceil((daysBetween(start,last)+1+pad)/7)*7);
  return {start,days};
}

export function centerRange(day,days) {
  return {start:shift(day,-Math.floor(days/2)),days};
}

export function rangeFor(range,action) {
  const {start,days}=range;
  const center=shift(start,Math.floor(days/2));
  if(action==='today')return centerRange(iso(),days);
  if(action==='in')return centerRange(center,Math.max(7,Math.floor(days/14)*7));
  if(action==='out')return centerRange(center,days*2);
  const step=Math.max(7,Math.floor(days/14)*7);
  return {start:shift(start,action==='prev'?-step:step),days};
}
