// Preserve only typed, same-site record paths across authentication.
export const driveDestination=value=>/^\/admin\?open=(?:project|vendor|client)\.[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
export const businessDestination=value=>/^\/admin\/outreach(?:\?(?:lead|review|deal|inquiry)=[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})?$/.test(value);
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

export function ownerForward(url,next){
  if(next!=='/admin'&&url==='/login/passkey')return url+'?next='+encodeURIComponent(next);
  if(next!=='/admin'&&url==='/admin')return next;
  return url;
}
