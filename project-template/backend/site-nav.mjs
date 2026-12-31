import {teamHome} from './team-routes.mjs';

// Reuse the public site's destinations and order. Only the authenticated
// renderer supplies the workspace link. No personal data in the masthead.
export const home=src=>`<a class="tn-home" href="https://terranode.ca/" aria-label="Terranode home"><img src="${src}" alt="Terranode"></a>`;

export function lightSwitch(){
  const dark=globalThis.document?.body?.dataset?.theme==='dark';
  return `<button class="wall-switch" type="button" role="switch" aria-checked="${dark}" aria-label="Night mode" title="${dark?'Switch to day':'Switch to night'}"><span class="switch-dial" aria-hidden="true">
  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
  <span class="toggle-seat"><span class="lever"></span></span>
  <svg viewBox="0 0 24 24"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg>
</span></button>`;
}

export function siteNav(workspace='',extra='',lighting=true){
  const links=`<a href="https://terranode.ca/">Home</a>
    <a href="https://terranode.ca/projects">Projects</a>
    <a href="https://terranode.ca/services.html">Services</a>
    <a href="https://terranode.ca/about.html">About</a>
    ${workspace}${extra}
    <a class="tn-call" href="/connect?call=1">Request a call</a>`;
  return `<nav class="tn-site" aria-label="Main navigation">
    <div class="tn-desktop">${links}</div>
    ${lighting?lightSwitch():''}
    <button class="tn-toggle" type="button" aria-label="Website menu" popovertarget="tn-menu">
      <svg aria-hidden="true" width="26" height="20" viewBox="0 0 26 20"><path d="M1 6h24M1 14h24" stroke="currentColor" stroke-width="1.6"/></svg>
    </button>
    <div id="tn-menu" popover="auto">
      <button type="button" aria-label="Close website menu" popovertarget="tn-menu" popovertargetaction="hide">×</button>
      ${links}
    </div>
  </nav>`;
}

export function teamNav(active=false,inbox=false,dashboard=globalThis.document?.body?.hasAttribute('data-dashboard')){
  const hub=`<a href="${teamHome(dashboard)}"${active?' aria-current="location"':''}>Operating Hub</a>`;
  return siteNav(hub,`<a href="/admin/enquiries"${inbox?' aria-current="page"':''}>Inquiries</a>`);
}

export function memberNav(vendor){
  return siteNav(`<a href="/${vendor?'vendor':'client'}" aria-current="location">${vendor?'My work':'My projects'}</a>`,
    '<a href="/connect?inbox=1">Inquiries</a>');
}
