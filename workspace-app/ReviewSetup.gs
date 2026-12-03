function initializeTerranodeReview() {
  const owner = Session.getEffectiveUser().getEmail().toLowerCase();
  if (owner !== 'info@terranode.ca') throw new Error('Use the Terranode owner account.');
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('TERRANODE_REVIEW_READY') === 'true') return;
  if (props.getProperty('TERRANODE_CONFIG')) throw new Error('Initialize only a new review copy without production configuration.');
  const root = DriveApp.createFolder('Terranode Backend QA — '+Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd HHmmss'));
  const projects = root.createFolder('Projects');
  const residential = projects.createFolder('Residential');
  const commercial = projects.createFolder('Commercial');
  const a = residential.createFolder('Test project A — device upload');
  const b = commercial.createFolder('Test project B — Google Photos');
  const intake = projects.createFolder('General Upload Intake');
  const book = SpreadsheetApp.create('Terranode Backend QA — Operations Hub');
  DriveApp.getFileById(book.getId()).moveTo(root);
  const register = book.getSheets()[0];
  register.setName('Project Register');
  register.getRange(1,1,3,6).setValues([
    ['Project ID','Project Name','Status','Project Lead','Drive Folder ID','Open Drive Folder'],
    ['QA-DEVICE',a.getName(),'Test','Owner',a.getId(),a.getUrl()],
    ['QA-PHOTOS',b.getName(),'Test','Owner',b.getId(),b.getUrl()]
  ]);
  props.setProperty('TERRANODE_CONFIG',JSON.stringify({owner,hub:book.getId(),projects:projects.getId(),intake:intake.getId(),sourceParent:root.getId(),contactSheet:'Contacts — Unified',sourceSheet:'Contact Sources',companySheet:'Company Projects',clientResponses:'Responses — Enquiries',vendorResponses:'Responses — Trade Partners',clientForm:'https://terranode.ca/start.html',vendorForm:'https://terranode.ca/trade-partner.html'}));
  props.setProperty('TERRANODE_REVIEW_READY','true');
  configureTerranodeReviewFinance();
  console.log('Review test projects created. Open the QA Operations Hub Project Register to inspect their folder IDs.');
}

function configureTerranodeReviewFinance() {
 const props=PropertiesService.getScriptProperties();
 if(props.getProperty('TERRANODE_REVIEW_READY')!=='true')throw new Error('This helper is only for an initialized review copy.');
 const config=JSON.parse(props.getProperty('TERRANODE_CONFIG'));
 if(Session.getEffectiveUser().getEmail().toLowerCase()!==config.owner)throw new Error('Use the review owner account.');
 const root=DriveApp.getFolderById(config.sourceParent);
 if(!root.getName().startsWith('Terranode Backend QA — '))throw new Error('The review root could not be verified.');
 const child=(parent,name)=>{const folders=parent.getFoldersByName(name);if(folders.hasNext()){const f=folders.next();if(folders.hasNext())throw new Error('Duplicate QA folder: '+name);return f;}return parent.createFolder(name);};
 const finance=child(root,'03 — Money & Legal');
 config.financeParent=finance.getId();config.companyExpenses=child(finance,'Company Expenses').getId();config.receiptReview=child(finance,'Receipts to review').getId();config.reviewMode=true;
 props.setProperty('TERRANODE_CONFIG',JSON.stringify(config));
 const book=SpreadsheetApp.openById(config.hub);
 if(!book.getSheetByName('Activity'))book.insertSheet('Activity').appendRow(['Source key','Received','Type','Record ID','URL','Status','Sent at','Error','Alert details']);
}
