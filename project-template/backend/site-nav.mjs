// Reuse the public site's destinations and order. Only the authenticated
// renderer supplies the workspace link. No personal data in the masthead.
export const home=src=>`<a class="tn-home" href="https://terranode.ca/" aria-label="Terranode home"><img src="${src}" alt="Terranode"></a>`;

export function siteNav(workspace='',extra=''){
  const links=`<a href="https://terranode.ca/">Home</a>
    <a href="https://terranode.ca/projects">Projects</a>
    <a href="https://terranode.ca/services.html">Services</a>
    <a href="https://terranode.ca/about.html">About</a>
    ${workspace}${extra}
    <a class="tn-call" href="/connect?call=1">Request a call</a>`;
  return `<nav class="tn-site" aria-label="Main navigation">
    <div class="tn-desktop">${links}</div>
    <button class="tn-toggle" type="button" aria-label="Website menu" popovertarget="tn-menu">
      <svg aria-hidden="true" width="26" height="20" viewBox="0 0 26 20"><path d="M1 6h24M1 14h24" stroke="currentColor" stroke-width="1.6"/></svg>
    </button>
    <div id="tn-menu" popover="auto">
      <button type="button" aria-label="Close website menu" popovertarget="tn-menu" popovertargetaction="hide">×</button>
      ${links}
    </div>
  </nav>`;
}

export function teamNav(active=false,inbox=false){
  const hub=`<a href="/admin#operating-hub"${active?' aria-current="location"':''}>Operating Hub</a>`;
  return siteNav(hub,`<a href="/admin/enquiries"${inbox?' aria-current="page"':''}>Enquiries</a>`);
}

export function memberNav(vendor){
  return siteNav(`<a href="/${vendor?'vendor':'client'}" aria-current="location">${vendor?'My work':'My projects'}</a>`,
    '<a href="/connect?inbox=1">My enquiries</a>');
}
