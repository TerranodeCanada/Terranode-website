// Build one additive Apps Script module for the existing owner-only project.
// The real deployed Code.gs remains authoritative for authorization and all legacy tools.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=resolve(import.meta.dirname,'..');
const read=file=>readFileSync(join(root,file),'utf8');
function cut(source,from,to) {
  const start=source.indexOf(from),end=source.indexOf(to,start);
  assert.ok(start>=0 && end>start,'Missing shared source section '+from);
  return source.slice(start,end).replace(/^export /gm,'');
}
const render=read('site/render.mjs'),store=read('preview/store.mjs');
const catalog=JSON.parse(read('site/catalog.json'));
const shared=cut(render,'export const validSlug','const canonical')+cut(render,'const projectUrl','function preload');
const library=`
function studioLibrary_() {
  const catalogSeed=${JSON.stringify(catalog)};
  const structuredClone=value=>JSON.parse(JSON.stringify(value));
  const randomUUID=()=>Utilities.getUuid();
  ${shared}
  ${cut(store,'export class UserError','function initialState')}
  ${cut(store,'export function projectFor','export function normaliseSubmission').replace('renderCatalog(release.projects);','if(!release.projects.every(p=>validSlug(p.slug)&&cover(p)))throw Error("Check project addresses and covers.");')}
  function seed(){
    const projects=catalogSeed.map(p=>Object.assign(newProject(p.slug,p.title,p.category),clone(p),{stage:'Published'}));
    return {schema:1,notes:{},projects:projects,failedUploads:[],currentRelease:'baseline',releases:[{id:'baseline',at:new Date().toISOString(),title:'Approved website',projects:catalogSeed.map(publicRecord)}]};
  }
  return {seed,createProject,projectFor,saveUploadedPhoto,actionOnProject,restoreRelease,saveProject};
}
`;
const preview=`
const studioPreviewStyle=document.getElementById('preview-styles').textContent;
function studioPreviewMarkup(project,projects,place){
  ${read('dist/counter-studies.js').replace('export const studies','const studies')}
  ${shared}
  ${cut(render,'function image','function section')}
  ${cut(render,'function homeOpener','function related')}
  if(place==='home'){
    const group=name=>projects.filter(p=>p.placement===name).sort((a,b)=>commercialFirst(a,b)||a.rank-b.rank);
    const picks=group('selected');
    return homeOpener(group('hero').length?group('hero'):[projects[0]])+selection(picks.filter(p=>sector(p)==='commercial'))+selection(group('residential').concat(picks.filter(p=>sector(p)==='residential')),false,true);
  }
  if(place==='portfolio')return '<div class="work-grid inset">'+workGrid(projects,new Map())+'</div>';
  return gallery(project);
}
`;
const css=read('preview/ui/workspace.css').replaceAll('url(/assets/','url(https://terranode.ca/assets/')+`
dialog:has(iframe){width:min(96vw,1450px);max-width:96vw;max-height:96svh}
dialog:has(iframe) .flex{margin:.65rem 0}
dialog iframe{display:block;width:100%;height:65svh;margin:.6rem auto 0;border:1px solid var(--line);background:#f5f2e9}
dialog iframe.phone{max-width:390px}
@media(max-width:540px){dialog:has(iframe){padding:.75rem}dialog iframe{height:56svh}}`;
// Apps Script can parse a MIME wildcard inside a template literal as an open JS comment.
const reportFile='preview/.local/analytics-report';
const reportPath=existsSync(join(root,reportFile))?read(reportFile).trim():'';
if(reportPath&&!/^a[0-9]+p[0-9]+$/.test(reportPath))throw Error('Check the local Analytics property path.');
const report='https://analytics.google.com/analytics/web/'+(reportPath?'#/'+reportPath+'/realtime/overview':'');
const adapter=read('studio/client.js').replace('__ANALYTICS_REPORT__',report)+preview;
const client=read('preview/ui/workspace.js').replace('/* STUDIO_ADAPTER */',()=>adapter)
  .replaceAll('image/*','image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif');
const guard=`<script>
(function(){
const msg=document.querySelector('#workspace [role=status]');
function report(e){ if(msg.isConnected) msg.textContent='Could not open Workspace. Check your connection and reload to retry.'; }
window.addEventListener('error',report);
window.addEventListener('unhandledrejection',e=>report(e.reason||{}));
msg.textContent='Starting the project editor…';

setTimeout(function(){if(msg.isConnected&&msg.textContent.includes('…'))msg.textContent='Taking longer than usual. Reload the Workspace to retry.';},30000);
})();
</script>`;
const page=read('preview/ui/index.html')
  .replace('href="/favicon-inverse.svg"','href="https://terranode.ca/favicon-inverse.svg"')
  .replace('<link rel="stylesheet" href="/workspace-ui/workspace.css">',()=>'<style>'+css+'</style>')
  .replace('<script defer src="/workspace-ui/workspace.js"></script>','')
  .replace('Loading the preview…','Opening your Google Workspace…')
  .replace('</body>',()=>'<style type="text/plain" id="preview-styles">'+read('dist/rooms.css').replaceAll('url(assets/','url(https://terranode.ca/assets/')+'</style>'+guard+
    '<script>document.querySelector("#workspace [role=status]").textContent="Opening your projects and enquiries…";\n'+client+'\n</script></body>');
const toolsUrl=read('dist/team.html').match(/https:\/\/script\.google\.com\/a\/macros\/terranode\.ca\/s\/[\w-]+\/exec/)[0];
const module=read('studio/owner.gs')+'\nfunction studioToolsUrl_(){return '+JSON.stringify(toolsUrl)+';}\n'+'\n'+read('workspace-app/ReviewDesk.gs')+library+'\nfunction studioPage_(){return [\n'+page.split('\n').map(s=>JSON.stringify(s)).join(',\n')+'\n].join("\\n");}\n';
export const source=module;
if (fileURLToPath(import.meta.url)===process.argv[1]) {
  new vm.Script(adapter);new vm.Script(client);
  const context=vm.createContext({Utilities:{getUuid:()=>crypto.randomUUID()},checkWebUser_(){throw Error('owner required');}});
  new vm.Script(module).runInContext(context);
  assert.equal(context.studioPage_(),page);
  assert.equal(page.match(/<\/script>/g).length,2);
  assert.throws(()=>context.studioRpc('/api/workspace','GET'),/owner required/);
  assert.throws(()=>context.studioOpen_({}),/owner required/);
  const service=context.studioLibrary_(),state=service.seed();
  assert.equal(state.projects.length,catalog.length);
  assert.equal(state.notes.constructor.name,'Object');
  assert.ok(!JSON.stringify(state).includes('@example.test'));
  const p=state.projects[0],now=new Date();
  service.saveProject(p,{version:1,title:'A revised name'},now);
  assert.throws(()=>service.saveProject(p,{version:1,title:'Old version'},now),/newer edit/);
  let n=0;
  const stage=action=>service.actionOnProject(state,p,{action,version:p.version},now,{hasAsset:()=>true,materialize:()=>n++});
  assert.throws(()=>stage('publish'),/Approve/);
  stage('review');stage('approve');stage('publish');assert.equal(n,1);
  service.restoreRelease(state,'baseline',now,()=>n++);assert.equal(n,2);
  assert.equal(state.currentRelease,'baseline');
  const target=join(root,'preview/.local/transfer');
  mkdirSync(target,{recursive:true});
  // Chrome can exercise the editor without altering the working library or Hub.
  const trial=process.argv.includes('--trial');
  const output=trial?module.replaceAll('TN_STUDIO_VERSION','TN_STUDIO_TRIAL_VERSION')
    .replace('return studioRecord_(record[1],input);',"throw Error('Follow-up writes are disabled in the test deployment.');")
    .replace('return studioReconcile_(response[1]);',"throw Error('Contact changes are disabled in the test deployment.');")
    .replace('studio-v2','studio-trial-v2')
    .replace('Google Workspace</span>','Private test</span>'):module;
  new vm.Script(output);
  writeFileSync(join(target,'Studio.gs'),output);
  console.log('PASS Studio owner gates, source syntax, private library, stale writes, review, staging and rollback.',module.length);
}
