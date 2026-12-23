import {$,btn,e,icon} from './ui.mjs';
import {portalName,portalViews} from './access-data.mjs';
import {panel} from './forms.mjs';
import {clientView,scheduleList} from './documents.mjs';
import {invoiceView} from './invoices.mjs';
import {proposalView} from './quotes.mjs';
import {vendorView,projectList,scopeDetail,vendorPhotos,vendorBill} from './vendor.mjs';

// Reuse the portal layouts with the selected person's read-only data. A
// project change or document request can only resolve within that selection.
export function previewAccess(projects,user,project,{dialog,show,status,exit}) {
  const vendor=user.kind==='vendor';
  const done=btn('close','Done');
  const close=()=>{dialog.close();exit()};
  const render=id=>{
    const rows=portalViews(projects,user);
    const index=rows.findIndex(r=>r.id===id);
    if(index<0)return close();
    project=id;
    const list=rows.map(r=>r.view);
    dialog.close();
    document.body.classList.add('client');
    document.title=portalName(user.kind)+' · '+user.name+' | Terranode';
    $('#app').innerHTML=vendor?vendorPhotos(list)+vendorView(list,index,'access'):clientView(list[index],false,list.length);
    $('#toast').classList.remove('show');
    $('main h1').focus({preventScroll:true});
    window.scrollTo(0,0);
    status();
  };
  function perform(action,id) {
    if(action==='client'||action==='vendor')return close();
    const rows=portalViews(projects,user);
    const view=rows.find(r=>r.id===project)?.view;
    if(!view)return close();
    const read=(title,html)=>show(panel(title,html,done,true));
    if(action==='clientSchedule'||action==='vendorSchedule')return read('Full schedule',scheduleList(view));
    if(vendor){
      if(action==='vendorProjects')return show(panel('My projects',projectList(rows.map(r=>r.view),rows.findIndex(r=>r.id===project),false),done));
      if(action==='vendorProject'&&rows[+id])return render(rows[+id].id);
      if(action==='vendorScope')return read('Assignment details',scopeDetail(view));
      if(action==='vendorBill'){
        const i=view.invoices?.[+id.split('-')[1]];
        if(i)return read('Invoice',vendorBill(view,i));
      }
      return;
    }
    if(action==='clientProjects')return show(panel('My projects',rows.map(r=>btn('clientProject',
      `<span class="hub-label"><b>${e(r.view.name)}</b><small>${e(r.view.site)}</small></span>${icon(r.id===project?'Check':'ChevronRight')}`,'','hub-jump',r.id)).join(''),done));
    if(action==='clientProject')return render(id);
    const q=view.quotes?.find(q=>q.ref===id);
    const bill=view.invoices?.find(i=>i.ref===id);
    if(action==='revision'&&q)return read('Quote · Read only',proposalView(q));
    if(action==='bill'&&bill)return read('Invoice',invoiceView(bill));
  }
  render(project);
  return perform;
}
