import {blankProject,blankLine,uid,iso,shift} from '../model.mjs';
import {ownerEmail} from '../access-data.mjs';
import {loadWorkspace} from './database.mjs';
import {ownerChange} from './operations.mjs';
import {requireThat,now} from './rules.mjs';

export const localAuth={
  local({audience},{email}){
    const owner=audience==='owner';
    if(!owner)requireThat(typeof email==='string'&&/^[a-z0-9._+-]+@example\.com$/i.test(email),400,
      'For local testing, enter a fictional address ending in @example.com.');
    const address=owner?ownerEmail:email.toLowerCase();
    return {issuer:'local-fixture',subject:owner?'local-owner':address,email:address,audience,authTime:now()};
  }
};

export function fixtures(){
  const contact=(kind,name,person,alias)=>({id:uid(),kind,name,contact:person,email:alias+'@example.com'});
  const contacts=[
    contact('client','Parker Family','Jamie Parker','jamie'),
    contact('client','Harbour Dining','Morgan Lee','morgan'),
    contact('vendor','Northline Millwork','Sam Foster','sam'),
    contact('vendor','Linden Finishes','Alex Hayes','alex')
  ];
  function project(n,name,site){
    const c=contacts[n];
    return {...blankProject(),name,site,clientId:c.id,client:c.name,code:'PRJ-000'+(n+1),cover:n};
  }
  const p=project(0,'Cedar House','Toronto, ON');
  const task=(name,offset)=>({id:uid(),name,start:shift(iso(),offset),end:shift(iso(),offset+3),status:'Planned'});
  p.tasks=[task('Install oak cabinetry',5),task('Finish interior walls',10)];
  p.vendors=contacts.slice(2).map(({id,name},i)=>({id,name,active:true,taskIds:[p.tasks[i].id],
    scope:p.tasks[i].name,notes:'Check in with the site lead.',invoices:[]}));
  p.lines=[{...blankLine(16),name:'White oak cabinets',qty:4,unit:'ea',rates:[1100,350,0,0,0]},
    {...blankLine(12),name:'Interior finishes',rates:[800,1200,0,0,0]}];
  return {revision:0,contacts,projects:[p,project(1,'Harbour Dining Room','Oakville, ON')],entries:[]};
}

export async function seed(db){
  await db.transaction(async tx=>{
    if((await loadWorkspace(tx,true)).revision===0)
      await ownerChange(tx,localAuth.local({audience:'owner'},{}),'draft',fixtures());
  });
}
