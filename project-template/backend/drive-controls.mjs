import {e,icon,ib,btn} from '../ui.mjs';
import {photoAlbum} from '../hub-data.mjs';

const enabled=()=>document.body.hasAttribute('data-staging-portals')&&document.body.hasAttribute('data-google-owner');
export const driveControl=()=>enabled()?`<a id="drive-control" href="/admin/drive" target="_blank" rel="noopener" title="Google Drive">
  ${icon('FolderKanban',17)}<span>Drive</span></a>`:'';
export const projectFolder=(project,person)=>enabled()?`<a class="hub-folder" target="_blank" rel="noopener"
  href="/admin/drive/folder?project=${e(project)}${person?'&amp;person='+e(person):''}">${icon('FolderKanban',16)}Project files${icon('ArrowUpRight',14)}</a>`:'';

export const masterSheet=p=>enabled()&&(!document.body.hasAttribute('data-production')||document.body.hasAttribute('data-masters'))?
  `<a data-job-sheet="${e(p.id)}" class="hub-folder" target="_blank" rel="noopener noreferrer" hidden>Open Master Sheet ↗</a>`:'';

export function projectStorage(p){
  if(!enabled())return '';
  const album=photoAlbum(p.photoAlbum)||(/^https:\/\/photos\.google\.com\/share\/[\w-]{70}$/.test(p.originalAlbum)?p.originalAlbum:'');
  const manage=p.archivedOn?'':album?ib('hubAlbum','Edit album link','Pencil'):btn('hubAlbum','Link photo album','Image','link');
  return `<div class="project-storage">${projectFolder(p.id)}
    ${p.archivedOn?masterSheet(p):''}
    ${/^[a-z0-9-]+$/.test(p.portfolioPath||'')?`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="https://terranode.ca/${p.portfolioPath}">View project story ↗</a>`:''}
    ${p.sourceQuote?.sheet?`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="https://docs.google.com/spreadsheets/d/${encodeURIComponent(p.sourceQuote.sheet)}/edit">Original quote · ${e(p.sourceQuote.ref)} ↗</a>`:''}
    <div>${album?`<a class="hub-folder" target="_blank" rel="noopener noreferrer" href="${e(album)}">${icon('Image',16)}Google Photos${icon('ArrowUpRight',14)}</a>`:''}${manage}</div>
  </div>`;
}

let timer,version=0;
export function refreshDrive(){
  clearTimeout(timer);
  const link=document.getElementById('drive-control');
  const anchor=link||document.querySelector('[data-job-sheet]');
  if(!anchor)return;
  const request=++version;
  timer=setTimeout(async()=>{
    const data=await fetch('/admin/drive/status',{signal:AbortSignal.timeout(5000)})
      .then(r=>r.ok?r.json():null).catch(()=>null);
    if(request!==version||!anchor.isConnected)return;
    if(link){
      const label=!data||!data.configured?'Check Drive':!data.connected?'Connect Drive':data.problem?'Check Drive':data.master?.projects.some(j=>j.problem||j.review)?'Review Sheets':
        data.busy?'Filing…':data.roots.some(f=>f.state!=='ready')?'Set up Drive':data.pending||!data.renewed?'Drive pending':'Drive synced';
      link.title=label;
      link.setAttribute('aria-label',label);
      link.querySelector('span').textContent=label;
      link.dataset.ready=String(label==='Drive synced');
    }
    for(const a of document.querySelectorAll('[data-job-sheet]')){
      const job=data?.master?.projects.find(j=>j.id===a.dataset.jobSheet);
      const id=data?.connected&&(job?.sheet||(data.trial?.project===a.dataset.jobSheet&&data.trial.sheet));
      const setup=data?.connected&&job&&job.edition===null&&!job.archived&&
        data.trial?.project!==job.id&&data.roots.every(f=>f.state==='ready');
      const preparing=data?.connected&&job?.edition===0&&!id;
      a.hidden=!id&&!setup&&!preparing;
      if(preparing){
        a.textContent=job.problem||data.problem?'Check Master Sheet ↗':'Preparing Master Sheet…';
        a.href='/admin/drive';
      }else if(setup){
        a.textContent='Set up Master Sheet ↗';
        a.href='/admin/drive#setup-'+encodeURIComponent(job.id);
      }else if(id){
        a.textContent=job?.sheet?'Open Master Sheet ↗':'Open Sheet ↗';
        a.href='https://docs.google.com/spreadsheets/d/'+id+'/edit';
      }else a.removeAttribute('href');
    }
    if(data)timer=setTimeout(refreshDrive,data.busy?1800:30000);
  },250);
}
