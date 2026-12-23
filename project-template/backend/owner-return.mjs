// Only known owner screens can survive a fresh sign-in. Keep a single
// enquiry UUID so an inbox notification returns to the same conversation.
const inbox='/admin/enquiries';
export function enquiryDestination(id){
  return typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
    ?inbox+'?request='+id:inbox;
}

export function ownerDestination(search){
  const next=new URLSearchParams(search).get('next');
  const prefix=inbox+'?request=';
  if(next===inbox||next?.startsWith(prefix)&&next===enquiryDestination(next.slice(prefix.length)))return next;
  return ['/admin/mail','/admin/drive'].includes(next)?next:'/admin';
}

export function ownerForward(url,next){
  if(next!=='/admin'&&url==='/login/passkey')return url+'?next='+encodeURIComponent(next);
  if(next!=='/admin'&&url==='/admin')return next;
  return url;
}
