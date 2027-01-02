import {dashboardPath,dashboardViews,hubHash} from './team-routes.mjs';

// Preserve only typed, same-site record paths across authentication.
export const driveDestination=value=>/^\/admin\?open=(?:project|vendor|client)\.[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
export const businessDestination=value=>/^\/admin\/outreach(?:\?(?:lead|review|deal|inquiry|contact|client)=[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})?$/.test(value);
const inbox='/admin/enquiries';
export function enquiryDestination(id,project){
  if(!id&&driveDestination('/admin?open=project.'+project))return inbox+'?project='+project;
  return typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
    ?inbox+'?request='+id:inbox;
}

export function ownerDestination(search){
  const next=new URLSearchParams(search).get('next');
  if(driveDestination(next)||businessDestination(next))return next;
  const job=inbox+'?project=';
  if(next?.startsWith(job)&&next===enquiryDestination(null,next.slice(job.length)))return next;
  const prefix=inbox+'?request=';
  if(next===inbox||next?.startsWith(prefix)&&next===enquiryDestination(next.slice(prefix.length)))return next;
  return ['/admin/mail','/admin/drive'].includes(next)?next:'/admin';
}

// Browsers carry the fragment through the login redirect. Restore only known
// team sections, never an invitation, external address or arbitrary hash.
const sections=new Set([...Object.values(hubHash),'#overview','#estimate','#quotes','#schedule',
  '#sourcing','#invoices','#actual-costs','#project-settings','#new-project']);
export function teamDestination({search,hash},dashboard){
  const target=ownerDestination(search);
  if(businessDestination(target)&&['#Drafts','#Outreach'].includes(hash))return target+'#Interactions';
  if(businessDestination(target)&&dashboardViews.some(view=>hash==='#'+view))return target+hash;
  if(target!=='/admin'&&!driveDestination(target))return target;
  if(new URLSearchParams(search).has('security'))return target;
  if(sections.has(hash))return target+hash;
  return dashboard&&target==='/admin'?dashboardPath:target;
}

export function ownerLoginURL(next,url='/login'){
  const [path,hash]=next.split('#');
  return url+'?next='+encodeURIComponent(path)+(hash?'#'+hash:'');
}

export function ownerForward(url,next){
  if(next!=='/admin'&&url==='/login/passkey')return ownerLoginURL(next,url);
  if(next!=='/admin'&&url==='/admin')return next;
  return url;
}
