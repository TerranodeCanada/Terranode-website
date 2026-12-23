// Only these fixed owner destinations can survive a fresh sign-in.
export function ownerDestination(search){
  const next=new URLSearchParams(search).get('next');
  return ['/admin/mail','/admin/drive'].includes(next)?next:'/admin';
}

export function ownerForward(url,next){
  if(next!=='/admin'&&url==='/login/passkey')return url+'?next='+encodeURIComponent(next);
  if(next!=='/admin'&&url==='/admin')return next;
  return url;
}
