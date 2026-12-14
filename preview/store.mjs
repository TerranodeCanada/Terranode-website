import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { catalogSeed, validSlug, renderCatalog, cover } from '../site/render.mjs';

export class UserError extends Error {
  constructor(message,status=400) {super(message);this.status=status;}
}
export const clone = value => structuredClone(value);
export const clean = (value,max=240) => typeof value === 'string' ? value.trim().slice(0,max) : '';
export const stages = ['New','In review','Follow-up scheduled','Closed'];
export const userNames = ['Dipesh','Manjil'];
export const types = {
  enquiry: 'Project enquiry', change:'Change request', trade:'Trade partner'
};
const categoryNames = new Set(['restaurants','residential']);
const arrangement = new Set(['hero','selected','residential','archive']);
const requiredCopy = ['title','location','kind','role','scope','headline','narrative'];
const editableFields = ['title','location','kind','role','scope','headline','emphasis','narrative','reference'];
export const day = date => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',dateStyle:'short'}).format(date);
const age = (date,days) => new Date(+date - days*86400000).toISOString();

function newProject(slug,title,category) {
  return {slug,title,reference:title,category,kind:'',location:'',role:'',scope:'',headline:'',emphasis:'',
    narrative:'',franchise:false,coverId:'',placement:'archive',rank:3,seo:{title:'',description:'',share:''},
    photos:[],version:1,stage:'Draft',approvedVersion:null,history:[],savedAt:null};
}
const publicRecord = project => {
  const {photos,...fields} = project;
  return {
    ...Object.fromEntries(['slug','title','reference','category','kind','location','role','scope','headline','emphasis','narrative',
      'franchise','coverId','placement','rank','seo'].map(key=>[key,clone(fields[key])])),
    photos:photos.filter(photo=>photo.state==='cleared').map(photo=>Object.fromEntries(
      ['id','alt','caption','state','desktop','mobile','originalWidth','originalHeight','variants']
        .map(key=>[key,clone(photo[key])])))
  };
};

function initialState(now) {
  const version = {id:'v4-preview',at:age(now,0),title:'Opening preview',projects:catalogSeed.map(publicRecord)};
  const projects = catalogSeed.map(project=>({...newProject(project.slug,project.title,project.category),...clone(project),stage:'Published'}));
  const draft = projects.find(project=>project.slug==='atithi');
  draft.stage='Draft';
  draft.savedAt=age(now,1);
  const state={projects,releases:[version],currentRelease:version.id,responses:[],register:[],contacts:[],alerts:[],receipts:[],
    failedUploads:[],starts:{},next:{},lastSync:null};
  const fixtures = [
    {key:'seed-001',kind:'enquiry',fullName:'Morgan Lee',email:'morgan@example.test',location:'Mississauga, Ontario',
      reference:'Atithi · Scarborough',detail:'I’m planning a tea room with comfortable seating for groups and a counter for takeaway orders.',
      consent:true,projectType:'Restaurant / hospitality buildout',age:0},
    {key:'seed-002',kind:'enquiry',fullName:'Avery Chen',email:'avery@example.test',location:'Hamilton, Ontario',
      reference:'Jay Bhavani · Windsor',detail:'We have the plans for a counter-service location and would like to discuss the next steps.',
      consent:true,projectType:'Restaurant / hospitality buildout',age:2},
    {key:'seed-003',kind:'enquiry',fullName:'Jules Martin',email:'jules@example.test',location:'Oakville, Ontario',
      reference:'Royal Rouge',detail:'A kitchen renovation with storage around the island and seating for four.',
      consent:true,projectType:'Residential renovation or improvement',age:6}
  ];
  for (const {key,age:ago,...input} of fixtures) {
    const when=new Date(age(now,ago));
    const response=recordResponse(state,key,input,when);
    const record=routeResponse(state,response,when);
    if (key==='seed-002') Object.assign(record,{owner:'Dipesh',status:'Follow-up scheduled',due:day(now),nextAction:'Review the existing floor plan.'});
    if (key==='seed-003') Object.assign(record,{owner:'Manjil',status:'In review',nextAction:'Confirm the right time for a first call.'});
  }
  return state;
}

export function openStore(file, clock = () => new Date()) {
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  let state=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):initialState(clock());
  function write(next) {
    const candidate=file+'.next';
    writeFileSync(candidate,JSON.stringify(next),{mode:0o600});
    renameSync(candidate,file);
    state=next;
  }
  if(!existsSync(file)) write(state);
  return {
    view:()=>state,
    change(change) {
      const next=clone(state);
      const result=change(next,clock());
      write(next);
      return result;
    }
  };
}

export function projectFor(state,slug) {
  const project=state.projects.find(entry=>entry.slug===slug);
  if(!project) throw new UserError('This project could not be found.',404);
  return project;
}
export const currentRelease = state => state.releases.find(release=>release.id===state.currentRelease);
export function createProject(state, input, now) {
  const title=clean(input.title,100);
  if (!title) throw new UserError('Give the project a name.');
  const slug=clean(input.slug,64);
  if (!validSlug(slug) || state.projects.some(project=>project.slug===slug) ||
     ['index','start','work','services','about','team','field-notes','change-request','trade-partner',
      'restaurant-construction','commercial-interiors','preconstruction','project-management',
      'residential-renovations','restaurant-layout','comparing-estimates','franchise-site-walk'].includes(slug)) {
    throw new UserError('Choose a unique project address using letters, numbers and dashes.');
  }
  if(!categoryNames.has(input.category)) throw new UserError('Choose a project category.');
  const project=newProject(slug,title,input.category);
  project.savedAt=now.toISOString();
  state.projects.push(project);
  return project;
}

function snapshot(project) {
  project.history.push(Object.fromEntries(Object.entries(project).filter(([key])=>key!=='history').map(([key,value])=>[key,clone(value)])));
  project.history=project.history.slice(-8);
}
function assertVersion(project,version) {
  if(project.version!==version) throw new UserError('A newer edit is saved. Reopen the project before changing it.',409);
}
export function changed(project,now) {
  project.stage='Draft';
  project.version++;
  project.approvedVersion=null;
  project.savedAt=now.toISOString();
}
const boundedPoint = (value,fallback) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite)
  ? value.map(n=>Math.round(Math.min(100,Math.max(0,n)))) : fallback;

export function saveProject(project,input,now) {
  assertVersion(project,input.version);
  snapshot(project);
  for (const field of editableFields) {
    if (Object.hasOwn(input,field)) project[field]=clean(input[field],field==='narrative'?1400:field==='scope'?650:150);
  }
  if (!project.title) throw new UserError('The project name is required.');
  if (input.category !== undefined && categoryNames.has(input.category)) project.category = input.category;
  if (input.franchise !== undefined) project.franchise = project.category==='restaurants' && input.franchise===true;
  if (arrangement.has(input.placement)) project.placement=input.placement;
  if (Number.isInteger(input.rank)) project.rank=Math.min(99,Math.max(1,input.rank));
  if (Array.isArray(input.photos)) {
    const existing=new Map(project.photos.map(photo=>[photo.id,photo]));
    if (input.photos.length!==existing.size || new Set(input.photos.map(photo=>photo.id)).size!==existing.size ||
      input.photos.some(photo=>!existing.has(photo.id))) throw new UserError('Refresh the project photos before sorting.',409);
    project.photos = input.photos.map(edit => {
      const file=existing.get(edit.id);
      const next={...file,alt:clean(edit.alt,240),caption:clean(edit.caption,320),
        credit:clean(edit.credit,160),source:clean(edit.source,160),
        state:edit.state==='cleared'?'cleared':'private',
        desktop:boundedPoint(edit.desktop,file.desktop),mobile:boundedPoint(edit.mobile,file.mobile)};
      if(next.state==='cleared' && (!next.alt||!next.credit||!next.source)) {
        throw new UserError('Add alt text, a source and a credit before clearing '+file.filename+' for public use.');
      }
      return next;
    });
  }
  if(typeof input.coverId==='string' && (!input.coverId || project.photos.some(photo=>photo.id===input.coverId))) project.coverId=input.coverId;
  if (input.seo) project.seo={title:clean(input.seo.title,90),description:clean(input.seo.description,185),
    share:project.photos.some(photo=>photo.id===input.seo.share) ? input.seo.share : ''};
  changed(project,now);
  return project;
}

export function saveUploadedPhoto(state,project,photo,now) {
  const existing=project.photos.find(item=>item.id===photo.id);
  if(existing) return {project,photo:existing,duplicate:true};
  snapshot(project);
  project.photos.push(photo);
  state.failedUploads=state.failedUploads.filter(item=>!(item.project===project.slug && item.file===photo.filename));
  changed(project,now);
  return {project,photo,duplicate:false};
}

export function undoProject(project,version,now) {
  assertVersion(project,version);
  const previous=project.history.at(-1);
  if(!previous) throw new UserError('There is no earlier save to restore.',409);
  const history=project.history.slice(0,-1);
  const current=project.version;
  Object.assign(project,previous,{version:current,history});
  changed(project,now);
  return project;
}

export function validateProject(project,hasAsset) {
  const missing=requiredCopy.filter(field=>!project[field]?.trim());
  if (missing.length) throw new UserError('Complete the project details before review. Missing '+missing.join(', ')+'.',422);
  const picked=cover(project);
  if (!picked) throw new UserError('Choose a cover and confirm its public-use permission.',422);
  for (const photo of project.photos.filter(photo=>photo.state==='cleared')) {
    if (!photo.alt||!photo.source||!photo.credit || !photo.variants?.length || !photo.variants.every(item=>hasAsset(item.file))) {
      throw new UserError('Check the clearance and image files for '+photo.filename+'.',422);
    }
  }
}

function mergeProject(state,project) {
  const catalog=clone(currentRelease(state).projects);
  const i=catalog.findIndex(item=>item.slug===project.slug);
  const published=publicRecord(project);
  if (i<0) catalog.push(published); else catalog[i]=published;
  return catalog;
}
export function draftCatalog(state,project) {
  if(!cover(project)) throw new UserError('Save a cleared cover to open the project page preview.',422);
  return mergeProject(state,project);
}

export function actionOnProject(state,project,input,now,{hasAsset,materialize}) {
  assertVersion(project,input.version);
  if(input.action==='undo') return {project:undoProject(project,input.version,now)};
  if(input.action==='draft') {
    snapshot(project);
    changed(project,now);
    return {project};
  }
  if(!['review','approve','publish'].includes(input.action)) throw new UserError('Unknown publishing action.');
  validateProject(project,hasAsset);
  if (input.action==='review') {
    if(project.stage!=='Draft') throw new UserError('Save a draft before marking it ready for review.',409);
    project.stage='Ready for review';
  }
  if (input.action==='approve') {
    if(project.stage!=='Ready for review') throw new UserError('Mark the draft ready for review first.',409);
    project.stage='Approved';
    project.approvedVersion=project.version;
  }
  if (input.action==='publish') {
    if(project.stage!=='Approved'||project.approvedVersion!==project.version) throw new UserError('Approve this exact version before publishing it.',409);
    const release={id:'review-'+randomUUID().slice(0,12),at:now.toISOString(),title:project.title,projects:mergeProject(state,project)};
    renderCatalog(release.projects);
    // Do not move the current pointer until the complete static tree is usable.
    materialize(release);
    state.releases.unshift(release);
    state.currentRelease=release.id;
    project.stage='Published';
    project.approvedVersion=null;
    return {project,release:release.id};
  }
  return {project};
}

export function restoreRelease(state,id,now,materialize) {
  const release=state.releases.find(version=>version.id===id);
  if(!release) throw new UserError('This release is unavailable.',404);
  materialize(release);
  state.currentRelease=id;
  for (const project of state.projects.filter(project=>project.stage==='Published')) {
    const isCurrent=release.projects.some(item=>item.slug===project.slug && JSON.stringify(item)===JSON.stringify(publicRecord(project)));
    if(!isCurrent) changed(project,now);
  }
  return release;
}

export function normaliseSubmission(kind,input) {
  if(!Object.hasOwn(types,kind)) throw new UserError('Unknown form.',404);
  const fullName=clean(input.fullName,120);
  const email=clean(input.email,254).toLowerCase();
  const phone=clean(input.phone,50);
  if(!fullName || (kind!=='change'||!phone)&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new UserError('Enter your name and a valid reply address.');
  }
  const detail=clean(input.detail,3200);
  if(kind!=='trade' && !detail) throw new UserError('Describe what you’re planning.');
  const project=clean(input.project,180);
  if(kind==='change' && !project) throw new UserError('Enter the project name or reference.');
  const organisation=clean(input.organisation,140);
  const service=clean(input.service,170);
  if(kind==='trade' && (!organisation || !service)) throw new UserError('Enter the business name and your work or services.');
  if(kind==='enquiry' && input.consent!==true) throw new UserError('Confirm that Terranode may contact you about this enquiry.');
  return {kind,fullName,email,phone,detail,project,organisation,service,consent:input.consent===true,
    reference:clean(input.reference,150),location:clean(input.location,160),
    timing:clean(input.timing,110),projectType:clean(input.projectType,120),planning:clean(input.planning,120),budget:clean(input.budget,120),
    method:clean(input.method,40),region:clean(input.region,160),website:clean(input.website,240),
    availability:clean(input.availability,240),insurance:clean(input.insurance,120),notes:clean(input.notes,1500)};
}

export function recordResponse(state,key,input,now) {
  const hash=createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const seen=state.responses.find(response=>response.key===key);
  if(seen) {
    if(seen.hash!==hash) throw new UserError('These details differ from the earlier attempt. Use the original details to check that receipt.',409);
    return seen;
  }
  const id='QA-R'+String(state.responses.length+1).padStart(4,'0');
  const response={id,key,hash,receivedAt:now.toISOString(),input,sync:'Pending'};
  state.responses.push(response);
  return response;
}

export function routeResponse(state,response,now) {
  const existing=state.register.find(record=>record.responseId===response.id);
  if(existing) return existing;
  const input=response.input;
  let contact=null;
  if(input.kind!=='change') {
    contact=state.contacts.find(item=>item.email===input.email);
    if (!contact) {
      contact={id:'QA-C'+String(state.contacts.length+1).padStart(3,'0'),name:input.fullName,
        email:input.email,phone:input.phone||'',type:input.kind==='trade'?'Trade partner':'Client'};
      state.contacts.push(contact);
    }
  }
  const id='QA-'+String(state.register.length+1).padStart(4,'0');
  const record={id,responseId:response.id,contactId:contact?.id||null,receivedAt:response.receivedAt,
    kind:input.kind,owner:'',status:'New',nextAction:'',due:'',notes:[],input,channel:response.source?.type||'Website',
    createdFrom:response.source?.type||'Preview form response'};
  state.register.unshift(record);
  state.alerts.unshift({id:'AL-'+id,recordId:id,responseId:response.id,kind:input.kind,capturedAt:now.toISOString()});
  response.sync='Linked';
  state.lastSync=now.toISOString();
  return record;
}

export function updateRecord(state,id,input,now) {
  const record=state.register.find(item=>item.id===id);
  if(!record) throw new UserError('This enquiry is no longer available.',404);
  if(input.owner===''||userNames.includes(input.owner)) record.owner=input.owner;
  if(stages.includes(input.status)) record.status=input.status;
  record.nextAction=clean(input.nextAction,380);
  if(!input.due || /^\d{4}-\d{2}-\d{2}$/.test(input.due)) record.due=input.due||'';
  const note=clean(input.note,650);
  if(note) record.notes.unshift({text:note,at:now.toISOString(),author:'Preview director'});
  return record;
}
