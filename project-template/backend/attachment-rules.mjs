export const maxBytes=10*1024*1024;
export const maxFiles=10;
export const fileTypes={
  pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',
  txt:'text/plain',csv:'text/csv',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};
export const fileType=name=>{
  if(typeof name!=='string'||name.length>180||!name.includes('.')||/[\/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name))return;
  const ext=name.split('.').at(-1).toLowerCase();
  if(Object.hasOwn(fileTypes,ext))return fileTypes[ext];
};
export function driveId(value){
  try{
    const url=new URL(value.trim());
    if(url.protocol!=='https:'||!['drive.google.com','docs.google.com'].includes(url.hostname))return;
    const id=url.pathname.match(/\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1]||url.searchParams.get('id');
    if(id&&/^[\w-]{10,150}$/.test(id))return id;
  }catch{}
}
