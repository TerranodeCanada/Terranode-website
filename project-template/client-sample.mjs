// Render this fictional walkthrough at build time. Send only the visible pages,
// with ordinary fragment links that work without the admin JavaScript or a server.
import {invoiceSample} from './sample.mjs';
import {clientProject} from './client-data.mjs';
import {clientView,scheduleList} from './documents.mjs';
import {proposalView} from './quotes.mjs';
import {invoiceView} from './invoices.mjs';
import {e,icon} from './ui.mjs';

export function page(key,label,html,back='app') {
  return `<section id="${e(key)}" class="sample-sheet" tabindex="-1" aria-label="${label}">
    <div class="sample-bar"><a href="#${back}">${icon('ArrowLeft')}Back to project</a>
      <button type="button" hidden>${icon('Printer')}Print / PDF</button></div>
    <div class="card">${html}</div>
  </section>`;
}

export function walkthrough(content) {
  return `<div id="app" tabindex="-1">${content}</div>
    <script>for(const button of document.querySelectorAll('.sample-bar button')){
      button.hidden=false;
      button.onclick=()=>window.print();
    }</script>`;
}

export function clientSample() {
  const p=clientProject(invoiceSample());
  return walkthrough(
    page('clientSchedule-all','Schedule','<h2>Project schedule</h2>'+scheduleList(p))+
    p.quotes.map(q=>page('revision-'+q.ref,'Quote',proposalView(q))).join('')+
    p.invoices.map(i=>page('bill-'+i.ref,'Invoice',invoiceView(i))).join('')+
    clientView(p,true));
}
