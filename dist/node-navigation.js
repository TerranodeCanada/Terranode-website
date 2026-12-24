// The link always uses the normal /login session check, even when the
// browser blocks the optional label update or the session has since ended.
const labels=new Map([['team','Operating Hub'],['client','My projects'],['vendor','My work']]);
const links=document.querySelectorAll('a[href="https://portal.terranode.ca/login"]');
const accountLink=document.querySelector('#main-nav .staff');
const enquiries=document.createElement('a');
enquiries.className='tn-enquiries';
let request;
function label(workspace){
  const signedIn=labels.has(workspace);
  const text=labels.get(workspace)||'Node login';
  if(accountLink&&signedIn){
    const team=workspace==='team';
    enquiries.href=team?'https://portal.terranode.ca/admin/enquiries':'https://portal.terranode.ca/connect?inbox=1';
    if(!enquiries.isConnected)accountLink.after(enquiries);
    const title=team?'Enquiries':'My enquiries';
    if(enquiries.textContent!==title)(enquiries.querySelector('tn-press')||enquiries).textContent=title;
  }else enquiries.remove();
  for(const link of links){
    const face=link.querySelector('tn-press')||link;
    if(face.textContent!==text)face.textContent=text;
  }
}
async function refresh(){
  if(document.hidden||!links.length)return;
  if(request)return;
  const check=request=new AbortController();
  const timeout=setTimeout(()=>check.abort(),4500);
  let workspace;
  try{
    const response=await fetch('https://portal.terranode.ca/api/navigation',{
      credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:check.signal
    });
    if(response.ok)workspace=(await response.json()).workspace;
  }catch{}finally{clearTimeout(timeout)}
  if(request===check){request=null;label(workspace)}
}
window.addEventListener('pagehide',()=>{request?.abort();request=null;label()});
window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
window.addEventListener('focus',refresh);
document.addEventListener('visibilitychange',refresh);
refresh();
