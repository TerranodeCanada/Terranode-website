import {btn,icon} from '../ui.mjs';
import {dashboardPath,hubPath} from './team-routes.mjs';

export const tabs={project:['Projects','FolderKanban'],client:['Clients','UsersRound'],vendor:['Vendors','Building2'],form:['Forms','FileText']};

// Within the editor keep local filters, unsaved forms and history. Between
// workspaces use ordinary links, including the browser's Open in New Tab.
export function hubTabs(active,counts,withDashboard=true){
  const onDashboard=active==='dashboard';
  const dashboard=onDashboard?
    `<button type="button" class="hub-tab hub-business" data-do="dashboard" aria-current="page">${icon('LayoutDashboard')}Dashboard</button>`:
    `<a class="hub-tab hub-business" href="${dashboardPath}">${icon('LayoutDashboard')}Dashboard</a>`;
  function item(key,title,glyph){
    const admin=key==='admin';
    const label=admin?'<b>Private administration</b><b>Admin</b>':title+(Number.isInteger(counts[key])?`<span>${counts[key]}</span>`:'');
    const css='hub-tab'+(admin?' hub-admin':'');
    const attr=admin?'aria-label="Private administration"':'';
    return onDashboard?`<a class="${css}" href="${hubPath(key)}" data-id="${key}" ${attr}>${icon(glyph)}${label}</a>`:
      btn('hubTab',label,glyph,css,key,`${attr} aria-pressed="${active===key}"`);
  }
  return `<nav class="hub-tabs" aria-label="Operating Hub">
    ${withDashboard?dashboard:''}
    ${Object.entries(tabs).map(([key,[title,glyph]])=>item(key,title,glyph)).join('')}
    ${item('admin','Private administration','ShieldCheck')}</nav>`;
}
