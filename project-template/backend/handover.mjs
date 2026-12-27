import {photoAlbum,saveProject} from '../hub-data.mjs';
import {requireThat,today} from './rules.mjs';
import {portfolio} from './portfolio-catalog.mjs';

// Pure staging conversion. The reviewed import has run and its HTTP write
// path is retired. Preserve the mapping for regression and recovery tests.
const check=(ok,m)=>requireThat(ok,409,m);

export function importedProjects(input,albums,before){
  const after=structuredClone(before);
  const directory={},seen=new Set();
  for(const x of [...portfolio,{...input.pending,path:'garthdale'}].reverse()){
    const historical=x.path!=='garthdale';
    const album=albums?.[x.path];
    const shared=['alai-node-i','bluegrass-node'].includes(x.path)&&/^https:\/\/photos\.google\.com\/share\/[A-Za-z0-9_-]{70}$/.test(album);
    check((shared||album&&photoAlbum(album)===album)&&!seen.has(album),'Check Photos link for '+x.name);
    seen.add(album);
    const client=historical?'Client to confirm · '+x.name:x.client;
    const result=saveProject(after.projects,after.contacts,{name:x.name,code:x.code,site:x.site,client,
      clientEmail:x.clientEmail,folder:x.folder||input.folders[x.path],phase:historical?'Complete':'Planning'});
    check(!result.error,result.error);
    const p=result.item;
    p.id=input.jobs[x.path];
    directory[x.path]=p.id;
    if(shared)p.originalAlbum=album;
    else p.photoAlbum=album;
    if(historical){
      p.portfolioPath=x.path;p.archivedOn=today();p.closeout=x.scope;
      p.activity=[{date:today(),label:'Imported from Terranode.ca · completion date unconfirmed'}];
    }else{
      p.sourceQuote={sheet:x.sheet,ref:x.ref,scope:x.scope};
      p.activity=[{date:today(),label:'Prior proposal · '+x.ref+' · awaiting reply per owner'}];
    }
  }
  return {after,directory};
}
