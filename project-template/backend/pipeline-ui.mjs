import {e} from '../escape.mjs';
import {jump,link,openSheet,fmt} from './outreach-elements.mjs';
import {pipeline,day,openDeal,missingDetails,matchClients,totals} from './outreach-model.mjs';
import {approved,stageAge,jobId,nextDay,needsReview,matchesForJob,weekSummary,waiting} from './pipeline-model.mjs';
import {shortDate} from './focus-ui.mjs';

const join=parts=>parts.filter(Boolean).join(' · ');
const projectURL=(id,page='')=>'/admin?open=project.'+encodeURIComponent(id)+(page?'#'+page:'');
const money=cents=>cents==null?'Unpriced':fmt(cents);
const line=(title,body)=>`<div><small>${e(title)}</small><strong>${e(body)}</strong></div>`;
const dateLabel=(date,today)=>!date?'':date===today?'Today':(date<today?'Overdue · ':'')+shortDate(date);
const site=d=>join([d.address,d.unit]);
const projectName=j=>join([j.code,j.name]);
const status=q=>q.status==='Pending'?'Awaiting decision':q.status;
const openQuotes=p=>p.offers?.length||p.prior;
const fileLinks=job=>[
  job.folder&&link('Project files','https://drive.google.com/drive/folders/'+encodeURIComponent(job.folder),true),
  job.book&&link('Master Sheet',openSheet(job.book),true)
].filter(Boolean).join('');
function stageLabel(d,today){
  const age=stageAge(d,today);
  return age==null?'':age===0?'Entered today':age===1?'1 day in stage':age+' days in stage';
}
export function pipelineTools(data,search,filter,mode,options){
  const count=data.projects.filter(openQuotes).length;
  const types=['Active','Needs review','Awaiting decision','Referrals','Estimating','Awarded',['Ready','Ready for handoff'],['Converted','Linked projects'],'Paused','Lost'];
  return `<div class="tools pipeline-tools">
    <input type="search" maxlength="120" placeholder="Search pipeline" aria-label="Search opportunities" value="${e(search)}">
    <select aria-label="Filter opportunities" id="filter"><option value="">All opportunities</option>${options(types,filter)}</select>
    <div class="pipe-switch" role="group" aria-label="Pipeline layout">${['List','By stage'].map((name,i)=>
      `<button type="button" data-do="mode" data-id="${i?'Pipeline':'List'}" aria-pressed="${mode===(i?'Pipeline':'List')}">${name}</button>`).join('')}</div>
    ${jump('Quotes'+(count?' · '+count:''),'quoteDesk')}${jump('This week','week','0')}
  </div>`;
}
function card(d,current,today,source,board=false){
  const signed=approved(d);
  const note=d.project?'Project linked':d.stage==='Awarded'?'Ready for handoff':!openDeal(d)?d.stage:
    signed?'Quote accepted':nextDay(d)?dateLabel(nextDay(d),today):waiting(d)?'Awaiting decision':d.next||'Set next step';
  const who=join([d.buyer,d.referral&&source&&'via '+source.name]);
  return `<button type="button" class="record opportunity" data-do="deal" data-id="${e(d.id)}" aria-current="${d.id===current}">
    <strong>${e(d.name)}</strong><small>${e(who)}</small>
    <span class="meta">${board?'':`<span class="tag">${e(d.stage)}</span>`}<b>${signed?'Approved ':d.cents!=null?'Budget ':''}${money(signed?signed.total:d.cents)}</b></span>
    <small class="${needsReview(d,today)?'review-date':''}">${e(note)}</small></button>`;
}
export function pipelineArea(data,items,selected,mode,navigation){
  const today=data.focus?.today||day();
  const contacts=new Map(data.leads.map(r=>[r.id,r]));
  if(!items.length&&!selected){
    const clear=data.deals.length;
    const quotes=!clear&&data.projects.some(openQuotes);
    return `<div class="pipe-start"><div class="pipe-empty"><h2>${clear?'No matching opportunities':'Start with a conversation'}</h2>
      <p>${clear?'Choose another filter or see the full list.':'Choose a contact and add the job you’re discussing. For a referral, you can name the paying client separately.'}</p>
      ${clear?jump('Show all opportunities','nav','Opportunities'):jump('New opportunity','choose','','primary')}
      </div>${quotes?'<section class="paper"><h2>Project quotes</h2>'+quoteDesk(data)+'</section>':''}</div>`;
  }
  if(mode==='Pipeline'&&!selected)return `<div class="pipe-board">${pipeline.map(stage=>{
    const jobs=items.filter(d=>d.stage===stage);
    if(!jobs.length)return '';
    const won=stage==='Awarded';
    const {value,unknown}=totals(won?jobs.map(d=>({cents:approved(d)?.total})):jobs);
    const amount=unknown===jobs.length?'Unpriced':join([fmt(value)+(won?' approved incl. HST':' budget'),unknown&&unknown+' unpriced']);
    return `<section><header><strong>${e(stage)} · ${jobs.length}</strong><small>${amount}</small></header>
      ${jobs.map(d=>card(d,'',today,contacts.get(d.relationship),true)).join('')}</section>`;
  }).join('')}</div>`;
  const d=selected||items[0];
  const back=navigation.fromDesk?'Today':mode==='Pipeline'?'By stage':'Pipeline';
  const name=items.length===1?'opportunity':'opportunities';
  return `<div class="desk pipeline-desk ${selected?'detail':''}">
    <div class="queue"><small>${items.length} ${name}</small>
    ${items.map(item=>card(item,d.id,today,contacts.get(item.relationship))).join('')||jump('Show all opportunities','nav','Opportunities')}</div>
    <article aria-label="Opportunity">
      ${selected?jump('← '+back,'back','',navigation.fromDesk||mode==='Pipeline'?'desk-link':'return'):''}
      ${opportunity(data,d,contacts.get(d.relationship),navigation)}
    </article></div>`;
}
function quoteRows(job){
  const rows=job.offers||[];
  if(!rows.length)return job.prior?`<div class="price-line"><span>Prior quote · ${e(job.prior)}<small>Verify the original before reissuing</small></span>
    ${job.workbook?link('Original Sheet',openSheet(job.workbook),true):''}</div>`:'';
  return rows.map(q=>{
    const date=q.decided?'Decided '+shortDate(q.decided):q.expires?
      (q.status==='Expired'?'Expired ':'Valid to ')+shortDate(q.expires):'';
    return `<div class="price-line"><span>${e(join([q.option,status(q)]))}<small>${e(join([q.ref,date]))}</small></span>
      <strong>${money(q.total)}</strong></div>`;
  }).join('');
}
function opportunity(data,d,r,{timeline}){
  const job=data.projects.find(j=>j.id===jobId(d)&&j.client===d.client);
  const signed=approved(d),today=data.focus?.today||day();
  const current=openDeal(d),won=d.stage==='Awarded',review=needsReview(d,today);
  const candidates=matchesForJob(data,d);
  const client=data.clients.find(c=>c.id===d.client);
  const matching=!client&&matchClients(data.clients,d.buyer,d.email);
  const gaps=missingDetails(d);
  const when=dateLabel(nextDay(d),today);
  const step=()=>{
    if(d.project)return job?['Project linked',projectName(job),link('Open project',projectURL(job.id,'overview'))]:
      ['Past project','Review it in the client portfolio.',link('Open client','/admin?open=client.'+encodeURIComponent(d.client))];
    if(won&&client&&!d.address&&!candidates.length&&!d.proposalJob)return ['Add the site address','Needed to start a new project.',jump('Add address','editDeal',d.id,'primary')];
    if(won&&client)return ['Ready for handoff',job?'Reuse the project that holds this quote.':
      candidates.length?'Check existing projects first.':'Check the details before project setup.',jump('Review handoff','handoff',d.id,'primary')];
    if(won)return ['Confirm the paying client',d.buyer,jump(matching.length?'Review matches':'Choose client','payer',d.id,'primary')];
    if(!current)return [d.stage==='Paused'?'On pause':'Closed',d.next||'No next step scheduled',jump('Change stage','moveStage',d.id)];
    if(signed)return ['Confirm the award',join([signed.ref,'Accepted',signed.decided&&shortDate(signed.decided)]),jump('Review award','award',d.id,'primary')];
    return [d.next||'Plan a follow-up',when||'No date set',jump(d.next?'Update step':'Set next step','moveStage',d.id,'primary')];
  };
  const [title,detail,action]=step();
  const clientLink=client?link('Client profile','/admin?open=client.'+encodeURIComponent(client.id)):jump(matching.length?'Review client matches':'Choose client','payer',d.id);
  return `<div class="opportunity-info">
    <div class="between"><div class="stage-line">${won?'<b>Awarded</b>':jump(d.stage+' ▾','moveStage',d.id)}
      <small>${e(stageLabel(d,today))}</small></div>${jump('Edit details','editDeal',d.id)}</div>
    <h2 class="hero">${e(d.name)}</h2>
    <p>${e(join([d.buyer,site(d)]))}</p>
    <div class="next-step"><div><small>${review&&current?'Needs review':!current?'Status':'Next step'}</small><strong>${e(title)}</strong><span>${e(detail)}</span></div>
      <div class="pills">${action}</div></div>
    <div class="deal-facts">${line('Budget · CAD',money(d.cents))}${signed?line('Approved incl. HST',money(signed.total)):''}
      ${line(d.referral?'Referred by':'Source',r?.name||'Unassigned')}${line('Owner',d.owner||'Unassigned')}</div>
    ${job?`<section class="deal-quote"><div class="between"><div><h3>${e(job.name)}</h3><small>${openQuotes(job)?'Quotes · incl. HST':'Project pricing'}</small></div>
      ${link('Open quotes',projectURL(job.id,'quotes'))}</div>
      ${quoteRows(job)||'<p>No quotes issued yet.</p>'}
      <div class="pills">${link('Estimate',projectURL(job.id,'estimate'))}${link('Invoices',projectURL(job.id,'invoices'))}
      ${fileLinks(job)}
      ${!d.book&&data.sheets?link(d.enrolled?'Sheet progress':'Set up Master Sheet',d.enrolled?'/admin/drive':'/admin/drive#setup-'+encodeURIComponent(job.id)):''}
      ${!d.project?jump('Unlink quote','detachQuote',d.id):''}</div>
      ${d.issue?'<p class="review-date">'+e(d.issue)+'</p>':''}</section>`:''}
    ${d.proposalJob&&!job?`<div class="between notice">Check the linked project and payer. ${jump('Unlink quote','detachQuote',d.id)}</div>`:''}
    ${current&&gaps.length?`<p class="deal-gaps">Still needed · ${e(new Intl.ListFormat('en-CA').format(gaps))}</p>`:''}
    <div class="pills">${current&&!signed?jump('Confirm award','award',d.id):''}
      ${!won||client?clientLink:''}
      ${current&&client&&!job&&candidates.length?jump('Track project quote','trackQuote',d.id):''}
      ${r?jump('Open contact','open',r.id):''}${d.client||r?jump('Interactions','interact',d.client?'client:'+d.client:'contact:'+r.id):''}</div>
    <details><summary>Scope &amp; details</summary>
      <p class="prose">${e(d.scope||'Scope to confirm')}</p>
      <p>${e(join([d.timeline,d.discovery&&'Discovery '+shortDate(d.discovery),d.role,d.source]))}</p>
      ${d.notes?'<h3>Internal notes</h3><p class="prose">'+e(d.notes)+'</p>':''}</details>
    ${timeline(d.id)}</div>`;
}

export function quoteDesk(data){
  const jobs=data.projects.filter(openQuotes).sort((a,b)=>Number(waiting(b))-Number(waiting(a)));
  return `<div class="quote-register"><p>Current projects · CAD incl. HST</p>${jobs.map(job=>{
    const d=data.deals.find(item=>jobId(item)===job.id&&item.client===job.client);
    return `<section><h3>${e(job.name)}</h3>${quoteRows(job)}
      <div class="pills">${link('Open quotes',projectURL(job.id,'quotes'))}
      ${d?jump('View opportunity','opportunity',d.id):''}</div></section>`;
  }).join('')||'<p>No current projects have quotes yet.</p>'}</div>`;
}

export function weeklyView(data,offset){
  const {monday,end,rows}=weekSummary(data,data.focus?.today||day(),offset);
  const columns=['inquiries','visits','proposals','awards'];
  const labels=['Inquiries','Site visits','Proposals','Awards'];
  const counts=key=>rows.reduce((n,r)=>n+r[key].length,0);
  const singular=['inquiry','site visit','proposal','award'];
  const summary=row=>columns.map((k,i)=>{
    const n=row[k].length;
    return n&&n+' '+(n===1?singular[i]:labels[i].toLowerCase());
  }).filter(Boolean).join(' · ');
  const tabs=[['This week',0],['Last week',-1]].map(([title,i])=>
    `<button type="button" data-do="week" data-id="${i}" aria-pressed="${offset===i}">${title}</button>`).join('');
  return `<div class="sales-week"><div class="between"><div class="pipe-switch">${tabs}</div>
    <b>${shortDate(monday)} – ${shortDate(end)}</b></div>
    <div class="week-figures">${columns.map((key,i)=>line(labels[i],String(counts(key)))).join('')}</div>
    ${rows.map(row=>`<details><summary>${e(row.source)}<small>${summary(row)}</small></summary>
      ${columns.map((k,i)=>!row[k].length?'':`<h3>${labels[i]}</h3>${row[k].map(r=>{
        const origin=data.leads.find(c=>c.id===r.relationship);
        if(r.inquiry)return link(r.name,'/admin/enquiries?request='+encodeURIComponent(r.id));
        if(r.projectOnly)return link(r.name,projectURL(r.id,'quotes'));
        const signed=approved(r);
        return jump(join([r.name,r.referral&&origin?.name,k==='awards'&&signed&&money(signed.total)+' incl. HST']),'opportunity',r.id);
      }).join('')}`).join('')}</details>`).join('')||'<p>No activity recorded this week.</p>'}
    <details class="definitions"><summary>What counts?</summary><p>Toronto time, Monday to Sunday. Inquiries include website requests and new opportunities from other sources. Visits count jobs that entered Site visit. Proposals count each quoted project once per week, across all options and revisions. Awards require team confirmation.</p>
    <p>Project only means no linked opportunity. Earlier stage changes without a recorded date are excluded.</p></details></div>`;
}

export function payerFields(data,d,menu){
  const matches=matchClients(data.clients,d.buyer,d.email);
  const list=[...matches,...data.clients.filter(c=>!matches.includes(c))];
  const choices=list.map(c=>[c.id,join([matches.includes(c)&&'Possible match',c.name,c.email||c.id.slice(0,8)])]);
  if(!matches.length)choices.unshift(['new','Create profile for '+d.buyer]);
  return `<div class="wide"><strong>${e(d.buyer)}</strong><p>${matches.length?'Check the possible matches. Choose the correct client.':'Create a client profile or select an existing one.'} No invitation will be sent.</p></div>`+
    '<div class="wide">'+menu('payer','Paying client',[['','Select a client'],...choices])+'<div class="selected-record" aria-live="polite"></div></div>';
}
export function projectFields(data,d,menu,track){
  const jobs=matchesForJob(data,d);
  const options=jobs.map(j=>[j.id,join([projectName(j),j.site])]);
  const current=jobs.find(j=>j.id===d.proposalJob);
  const create=!track&&!d.proposalJob&&!!d.address;
  if(create)options.push(['new','Create a new project']);
  const title=track?'Track quotes for this project':'Project in the Operating Hub';
  const help=track?'This will only connect the existing project’s quotes. Its status and access stay the same.':
    'Existing files are kept. Scope and correspondence stay private. No invitation is sent.';
  return `<div class="wide handoff">
    <div class="deal-facts">${line('Paying client',d.buyer)}${line('Project',d.name)}${line('Site',site(d)||'To confirm')}</div>
    ${!track?`<h3>Scope for review</h3><p class="prose">${e(d.scope||'Scope to confirm')}</p>`:''}
    ${!options.length?'<p>Check the site address or linked project before continuing.</p>':''}
    ${menu('target',title,[['','Choose a project'],...options],current?.id||(!jobs.length&&create?'new':''))}
    <div class="selected-record" aria-live="polite"></div><p>${e(help)}</p></div>`;
}

export function selectionPreview(data,field,id){
  if(!id)return '';
  if(field==='payer'){
    const c=data.clients.find(c=>c.id===id);
    return c?line('Existing client',join([c.name,c.email||c.id.slice(0,8)])):'';
  }
  if(id==='new')return line('New project',data.sheets?'Create a private project and Master Sheet.':'Create a private project.');
  const job=data.projects.find(j=>j.id===id);
  if(!job)return '';
  const files=fileLinks(job);
  return line('Existing project',join([projectName(job),job.site]))+quoteRows(job)+
    (files?`<div class="pills">${files}</div>`:'');
}
