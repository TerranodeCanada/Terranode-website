// Internal preview controls. The read-only export never loads this module.
import {e,btn,ib,icon,money,options,sortTasks} from './ui.mjs';
import {uid,iso,shift} from './model.mjs';
import {balance} from './billing.mjs';
import {editor,panel,paymentForm} from './forms.mjs';
import {vendorSample} from './sample.mjs';
import {endGrants} from './access-data.mjs';
import {scheduleList,range} from './documents.mjs';
import {activeVendors,assignedTasks,vendorDirectory,vendorProjects} from './vendor-data.mjs';
import {recordVendorEntry} from './vendor-portfolio-data.mjs';
import {vendorView,noVendors,vendorPhotos,vendorBill,vendorBillTo,projectList,scopeDetail} from './vendor.mjs';

const primary=(action,label,ico)=>btn(action,label,ico,'btn primary');
const done=btn('close','Done');
const print=ib('print','Print or save as PDF','Printer');
const jobTitle=p=>`<small class="full">${e(p.code)} · ${e(p.name)}</small>`;
const staging=typeof document!=='undefined'&&document.body.hasAttribute('data-staging-portals');
const assignmentHint=staging?'Grant portal access separately. Saving this assignment sends no invitation.':
  'For this preview only. No invitation will be sent.';

function manage(p,v) {
  const list=activeVendors(p);
  const choose=list.length>1?`<label class="vendor-select">Preview as
    <select id="preview-vendor">${options(list.map(x=>[x.id,x.name]),v.id)}</select></label>`:
    `<h3>${e(v.name)}</h3>`;
  return panel('Manage vendors',`<div class="vendor-tool">${jobTitle(p)}${choose}
    <div class="split">${btn('editVendor','Edit assignment','Pencil')}
      ${btn('assignVendor','Assign vendor','Plus','link')}</div>
    <div class="split"><h3>Vendor invoices</h3>${btn('addVendorBill','Record invoice','Plus','link')}</div>
    ${v.invoices.map((bill,i)=>`<div class="vendor-entry"><span><b>${e(bill.ref)} · ${e(bill.label)}</b>
      <small>${money(bill.total,true)} · ${balance(bill)?money(balance(bill),true)+' outstanding':'Paid'}</small></span>
      ${balance(bill)?btn('payVendor','Record payment','','btn',i):icon('CircleCheck')}</div>`).join('')||
      '<p>No invoices recorded for this vendor.</p>'}
    <small>${staging?(document.body.hasAttribute('data-production')?'Changes are saved in your workspace.':'Changes are saved in staging.'):'Local preview only.'} No invitations or payments are sent.</small></div>`,done);
}

function assignmentForm(directory,p,v,fixed) {
  directory=directory.filter(x=>!activeVendors(p).some(a=>a.id===x.id));
  const tasks=sortTasks(p).map(t=>`<label class="check"><input type="checkbox" name="tasks"
    value="${e(t.id)}" ${v?.taskIds.includes(t.id)?'checked':''}><span>${e(t.name)}
    <small>${range(t.start,t.end,true)}</small></span></label>`).join('');
  const choose=directory.length?`<label class="full">Vendor<select name="existing">
    <option value="">New vendor</option>${options(directory.map(x=>[x.id,x.name]))}</select></label>`:'';
  const company=fixed?`<h3 class="full">${e(fixed.name)}</h3><input type="hidden" name="existing" value="${e(fixed.id)}">`:
    v?`<h3 class="full">${e(v.name)}</h3>`:choose+
    `<label class="full">Company name<input required maxlength="80" name="company" autocomplete="off"></label>`;
  return editor(v?'Edit assignment':'Assign vendor',jobTitle(p)+company+
    `<label class="full">Scope of work<textarea name="scope" rows="3" required maxlength="2000" placeholder="One item per line">${e(v?.scope)}</textarea></label>
    <label class="full">Site instructions (optional)<textarea name="notes" rows="2" maxlength="1000" placeholder="Access, parking or delivery instructions">${e(v?.notes)}</textarea></label>
    <fieldset class="full vendor-tasks"><legend>Schedule tasks visible to this vendor</legend>
      ${tasks||'<p>Add tasks on the Schedule page to share dates.</p>'}</fieldset>
    <p class="full hint">${staging&&v?'Vendors with access will see the updated scope, instructions and selected tasks.':assignmentHint}</p>
    ${v?btn('unassignVendor','Remove assignment','Trash2','link danger full'):''}`,v?'Save assignment':'Assign vendor');
}

export function invoiceForm(p,v,choices) {
  const job=choices?`<label class="full">Project<select name="projectId" required>${options(choices,p?.id)}</select></label>`:jobTitle(p);
  return editor('Record vendor invoice',job+`<h3 class="full">${e(v.name)}</h3>
    <label>Invoice number<input name="ref" maxlength="40" required></label>
    <label>Total incl. tax (CAD)<input name="amount" type="number" min=".01" max="1000000000" step=".01" inputmode="decimal" required></label>
    <label class="full">Description<input name="label" maxlength="85" required></label>
    <label>Invoice date<input name="date" type="date" max="${iso()}" value="${iso()}" required></label>
    <label>Due date<input name="due" type="date" value="${shift(iso(),30)}" required></label>
    <p class="full hint">Bill to <b>${e(vendorBillTo)}</b>. ${staging?'Only contacts with invoice access for this vendor can see it in their portal.':'Only this vendor’s preview will show the invoice.'} Client billing and actual costs stay unchanged.</p>`,'Record invoice');
}

// Stay on the administrator's original project when leaving a multi-project preview.
export function vendorPreview(projects,origin,{dialog,show,refresh,commit,contacts},saved={}) {
  let job=projects.find(p=>p.id===saved.job&&!p.archivedOn)||origin;
  let vendorId=activeVendors(job).find(v=>v.id===saved.id)?.id||activeVendors(job)[0]?.id;
  let v=activeVendors(job).find(x=>x.id===vendorId);
  let example,list,index,action,bill;
  const redraw=()=>{dialog.close();refresh()};
  function render() {
    v=activeVendors(job).find(x=>x.id===vendorId);
    if(!v&&!example)return noVendors(job);
    list=example?example.list:vendorProjects(projects,vendorId);
    index=example?example.index:list.findIndex(x=>x.code===job.code);
    return vendorPhotos(list)+vendorView(list,index,example?'example':'preview');
  }
  function changeVendor(id) {
    if(!activeVendors(job).some(x=>x.id===id))return;
    vendorId=id;
    redraw();
  }
  function perform(key,id) {
    action=key;
    if(key==='vendorExample'){
      const sample=vendorSample();
      example={list:vendorProjects(sample.projects,sample.vendorId),index:0};
      return redraw();
    }
    if(key==='vendorProject'&&list[+id]){
      if(example)example.index=+id;
      else job=projects.find(p=>p.code===list[+id].code);
      return redraw();
    }
    if(key==='vendorProjects')return show(panel('My projects',projectList(list,index,false),done));
    if(key==='vendorScope')return show(panel('Assignment details',scopeDetail(list[index]),print+done,true));
    if(key==='vendorSchedule')return show(panel('Full schedule',jobTitle(list[index])+scheduleList(list[index]),print+done,true));
    if(key==='vendorBill'){
      const i=list[index].invoices[+id.split('-')[1]];
      return show(panel('Invoice',vendorBill(list[index],i),print+done,true));
    }
    if(example)return;
    if(key==='assignVendor'||key==='editVendor'){
      const directory=vendorDirectory(projects,contacts);
      const fixed=saved.lockVendor&&key==='assignVendor'?directory.find(c=>c.id===id):null;
      show(assignmentForm(directory,job,key==='editVendor'?v:null,fixed));
      if(fixed){
        dialog.querySelector('.hint').textContent=job.vendors?.some(x=>x.id===id)?
          'Reassigning restores prior invoices in the archive. Grant portal access separately.':
          'Assigning work does not grant portal access. Choose what to share next.';
        return dialog.querySelector('[name=scope]').focus();
      }
      const select=dialog.querySelector('select[name=existing]');
      if(select)select.onchange=()=>{
        const name=dialog.querySelector('[name=company]');
        name.disabled=name.closest('label').hidden=!!select.value;
        const previous=job.vendors?.find(x=>x.id===select.value);
        dialog.querySelector('.hint').textContent=previous?
          'Reassigning restores this vendor’s previous invoices for this project. No invitation will be sent.':
          assignmentHint;
      };
      if(select&&id){select.value=id;select.onchange();dialog.querySelector('[name=scope]').focus()}
      return;
    }
    if(!v)return;
    if(key==='manageVendors'){
      show(manage(job,v));
      const select=dialog.querySelector('#preview-vendor');
      if(select)select.onchange=()=>changeVendor(select.value);
    }
    if(key==='unassignVendor')show(panel('Remove assignment?',
      `<p>${e(v.name)} will lose this project and its portal grants. Invoices stay on file. Other projects stay unchanged.</p>`,
      btn('close','Cancel')+primary('removeVendor','Remove assignment','Trash2')));
    if(key==='removeVendor'){
      v.closedTasks=assignedTasks(job,v);
      (v.history??=[]).unshift({date:iso(),title:'Assignment ended',detail:v.scope});
      endGrants(v,contacts,'Assignment ended',job.name);
      v.active=false;
      vendorId=activeVendors(job)[0]?.id;
      commit(job,'Removed assignment for '+v.name);
    }
    if(key==='addVendorBill')show(invoiceForm(job,v));
    if(key==='payVendor'){
      bill=v.invoices[+id];
      show(paymentForm(bill));
    }
  }
  function submit(form,f,warn) {
    if(example||!dialog.open)return;
    if(action==='assignVendor'||action==='editVendor'){
      const directory=vendorDirectory(projects,contacts);
      const known=directory.find(x=>x.id===f.existing);
      if(!known&&action==='assignVendor'&&directory.some(x=>x.name.toLowerCase()===f.company.toLowerCase()))
        return warn('This vendor already exists. Choose the existing company or edit its assignment.');
      const contact=action==='editVendor'?v:known||{id:uid(),name:f.company};
      const ids=new Set(new FormData(form).getAll('tasks'));
      const taskIds=job.tasks.filter(t=>ids.has(t.id)).map(t=>t.id);
      const assignments=job.vendors??=[];
      const current=assignments.find(x=>x.id===contact.id);
      const next=current||{id:contact.id,name:contact.name,invoices:[]};
      const title=action==='editVendor'?'Assignment updated':current?'Vendor reassigned':'Vendor assigned';
      (next.history??=[]).unshift({date:iso(),title,detail:f.scope});
      delete next.closedTasks;
      Object.assign(next,{active:true,scope:f.scope,notes:f.notes,taskIds});
      if(!current)assignments.push(next);
      vendorId=next.id;
      commit(job,(action==='editVendor'?'Updated assignment for ':'Assigned ')+next.name);
    }else if(action==='addVendorBill'||action==='payVendor'){
      const {label,error}=recordVendorEntry(job,v.id,f,action==='payVendor'?bill.ref:undefined);
      if(error)return warn(error);
      commit(job,label);
    }
  }
  return {render,perform,submit,get state(){return {id:vendorId,job:job.id}}};
}
