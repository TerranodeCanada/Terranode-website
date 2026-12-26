// Only the assigned project pages and their documents reach the browser.
import {vendorSample} from './sample.mjs';
import {vendorProjects} from './vendor-data.mjs';
import {vendorPhotos,vendorView,vendorBill,scopeDetail,projectList} from './vendor.mjs';
import {scheduleList} from './documents.mjs';
import {page,walkthrough} from './client-sample.mjs';
import {e} from './ui.mjs';

export function vendorWalkthrough() {
  const {projects,vendorId}=vendorSample();
  const list=vendorProjects(projects,vendorId);
  const pages=list.map((p,i)=>{
    const sheet=(key,label,content)=>page(key,label,content,'vendorProject-'+i);
    return sheet('vendorProjects-'+i,'My projects','<h2>My projects</h2>'+projectList(list,i,true))+
      sheet('vendorScope-'+i,'Scope of work',scopeDetail(p))+
      sheet('vendorSchedule-'+i,'Schedule','<h2>'+e(p.name)+' · Schedule</h2>'+scheduleList(p))+
      p.invoices.map((bill,j)=>sheet('vendorBill-'+i+'-'+j,'Vendor invoice',vendorBill(p,bill))).join('');
  }).join('');
  // The first project is the default when no fragment is selected.
  return walkthrough(vendorPhotos(list)+pages+list.map((_,i)=>vendorView(list,i,'sample')).reverse().join(''));
}
