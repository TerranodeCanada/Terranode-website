import {buckets,categories,cents,compareCosts,editActual,filled,sum} from './model.mjs';
import {$,btn,e,empty,icon,money,options,firstStep} from './ui.mjs';
import {planningScope} from './estimate.mjs';

const filters={
  All:()=>true,
  Unlogged:l=>!l.logged,
  Logged:l=>l.logged,
  Over:l=>l.logged&&l.actualCost>l.cost,
  'No notes':l=>l.logged&&!l.receipt?.trim()
};
const amountFormat=new Intl.NumberFormat('en-CA',{minimumFractionDigits:2,maximumFractionDigits:4});
const formatted=value=>!filled(value)?'':Number.isInteger(+value)?money(cents(value)).slice(1):amountFormat.format(+value);
const difference=n=>n==null?'—':n===0?'On estimate':money(Math.abs(n))+(n>0?' over':' under');
const direction=n=>n==null?'blank':n===0?'even':n>0?'over':'under';
const guidance='Enter costs to date. Each line rounds once after all five amounts are added.';
function delta(el,n){
  el.dataset.direction=direction(n);
  el.textContent=difference(n);
}

function costRow(l) {
  const name=e(l.name);
  const noteId='note-'+e(l.id);
  const fields=buckets.map((label,i)=>`<label class="cost-cell">
    <span>${label}</span>
    <input type="text" inputmode="decimal" autocomplete="off" data-actual="${i}" value="${formatted(l.actual[i])}" placeholder="—"
      aria-label="${label} actual for ${name}" aria-describedby="est-${e(l.id)}-${i}">
    <small id="est-${e(l.id)}-${i}">Est. ${money(l.costs[i])}</small>
  </label>`).join('');
  return `<div class="cost-item" data-cost-id="${e(l.id)}">
    <div class="cost-grid cost-line">
      <div class="cost-name"><b>${name}</b><small>${e([l.trade,l.supply==='Client'?'Client supply':''].filter(Boolean).join(' · '))}</small></div>
      ${fields}
      <div class="cost-budget"><small>Estimate</small>${money(l.cost)}</div>
      <div class="cost-spent"><small>Actual</small><b></b></div>
      <div class="cost-change"><small>Difference</small><b></b></div>
      ${btn('costNote','','ReceiptText','ib cost-note',l.id,`aria-controls="${noteId}" aria-expanded="false" aria-label="Receipt or notes for ${name}" title="Receipt or notes"`)}
    </div>
    <div class="cost-detail" id="${noteId}" hidden>
      <label>Receipt or notes <small>Internal only</small>
        <textarea rows="2" maxlength="2000" placeholder="Receipt reference, supplier or reason for the difference" aria-label="Receipt or notes for ${name}">${e(l.receipt)}</textarea>
      </label>
      ${btn('costDone','Done','Check','btn')}
    </div>
  </div>`;
}

function costGroup(label,i,lines) {
  return `<section class="cost-group" data-cost-group="${i}">
    ${btn('costToggle',`<span class="cost-caption">${icon('ChevronDown',16)}${e(label)}<small></small></span>
      <span class="cost-subtotal"></span><span class="cost-subtotal"></span><span class="cost-subtotal"></span>`,'','cost-grid cost-toggle',i,'aria-expanded="true"')}
    <div class="cost-rows">${lines.map(costRow).join('')}</div>
  </section>`;
}

function reviewCosts(plan) {
  const {unmatched,option}=plan;
  if(!unmatched.length)return '';
  const outside=sum(unmatched,l=>l.actualCost);
  return `<details class="cost-review">
    <summary>Review ${unmatched.length} cost${unmatched.length===1?'':'s'} outside ${e(option)} · ${money(outside,true)}</summary>
    <p>Total recorded across both options is <b data-all-spent>${money(outside,true)}</b>. Only ${e(option)} and shared items count toward the difference.</p>
    <ul>${unmatched.map(l=>`<li>${e(l.name)} · ${e(l.scope)} <b>${money(l.actualCost,true)}</b></li>`).join('')}</ul>
  </details>`;
}

export function actualCosts(p,{plan:t},f) {
  const heading=`<div class="heading takeoff-heading cost-heading">
    <h1 tabindex="-1">Actual costs</h1>${planningScope(p)}
    <div class="actions">
      ${btn('undo','<span>Undo</span>','Undo2','undo cost-undo','','disabled title="Undo last cost edit" aria-label="Undo last cost edit"')}
      ${t.lines.length?btn('go','<span>Estimate</span>','Calculator','btn','Estimate','aria-label="Open estimate" title="Open estimate"'):''}
    </div></div>`;
  if(!t.lines.length)return heading+`<section class="card">${reviewCosts(t)}${firstStep('Wallet','Track actual costs',
    'Add an item to the '+t.option+' estimate to compare your spending with the budget.',
    btn('line','Add estimate item','Plus','btn primary'))}</section>`;
  const groups=categories.map((name,i)=>({name,i,lines:t.lines.filter(l=>l.cat===i)})).filter(g=>g.lines.length);
  return heading+`<section class="card estimate-summary cost-summary" aria-label="Costs for the whole scope">
    <div><span>${icon('Calculator',16)}Full estimate</span><strong>${money(t.cost)}</strong></div>
    <div><span>${icon('FileCheck2',16)}Est. for logged items</span><strong data-matched></strong></div>
    <div><span>${icon('Wallet',16)}Actual before HST</span><strong data-spent></strong></div>
    <div title="Actual cost compared with the full estimate for logged items in this scope"><span>${icon('TrendingUp',16)}Net difference</span><strong data-difference aria-live="polite"></strong></div>
    ${reviewCosts(t)}
  </section>
  <section class="card estimate takeoff cost-board" aria-label="Actual costs before HST">
    <div class="cost-tools">
      <label class="search">${icon('Search',17)}<input type="search" value="${e(f.search)}" placeholder="Find costs" aria-label="Search items, trades or categories"></label>
      <select aria-label="Category" class="cost-category">${options([['','All categories'],...groups.map(g=>[g.i,g.name])],f.cat)}</select>
      <div class="cost-filters">${Object.keys(filters).map(key=>btn('costFilter',key+'<b></b>','','order-filter',key,key==='Over'?'title="Items over their total estimate"':'')).join('')}</div>
      ${btn('costFold','','','link cost-fold')}
    </div>
    <div class="grid-scroll">
      <div class="cost-grid cost-labels" aria-hidden="true">
        <span>Item</span><span class="cost-band">Actual costs · CAD before HST</span>
        ${[...buckets,'Estimate','Actual','Difference','Notes'].map(s=>`<span>${s}</span>`).join('')}
      </div>
      ${groups.map(g=>costGroup(g.name,g.i,g.lines)).join('')}
      <div class="cost-empty" hidden>${empty('No matching costs.',btn('resetCosts','Clear filters'))}</div>
    </div>
  </section>
  <div class="totalbar cost-footer">
    <div class="cost-progress"><progress max="${t.lines.length}" aria-label="Items logged"></progress><b></b></div>
    <span class="cost-guidance">${guidance}</span>
    <div class="cost-mobile-total"><div>Actual <strong data-spent></strong></div><span data-difference aria-live="polite"></span></div>
    ${btn('nextCost','Next unlogged'+icon('ArrowDown',16),'','btn')}
  </div>`;
}

// Keep input nodes stable while recalculating. The priced lines here are
// temporary copies. Only a committed field is written to the saved project.
export function mountCosts(root,t,f,commit,notify) {
  f.costFilter??='All';
  const scroll=$('.grid-scroll',root);
  const search=$('[type=search]',root);
  const category=$('.cost-category',root);
  const next=$('[data-action=nextCost]',root);
  const undo=$('.cost-undo',root);
  const hint=$('.cost-guidance',root);
  const byId=new Map(t.lines.map(l=>[l.id,l]));
  const groups=[...root.querySelectorAll('.cost-group')].map(el=>({
    el,cat:+el.dataset.costGroup,rows:[...el.querySelectorAll('.cost-item')].map(row=>{
      const l=byId.get(row.dataset.costId);
      return {row,l,query:[l.name,l.trade,categories[l.cat]].join(' ').toLowerCase()};
    })
  }));
  const rows=groups.flatMap(g=>g.rows);
  const filterButtons=[...root.querySelectorAll('.cost-filters button')];
  let active,lastRow,hadUndo;

  function cellTotal(input,l) {
    const i=+input.dataset.actual;
    const actual=l.actual[i];
    const fractional=filled(actual)&&+actual!==cents(actual)/100;
    const diff=filled(actual)&&!fractional?cents(actual)-l.costs[i]:null;
    const summary=buckets[i]+' · Est. '+money(l.costs[i])+' · '+(fractional?'Rounded in line total':diff===null?'Unlogged':difference(diff));
    input.parentElement.dataset.direction=direction(diff);
    input.title=summary;
    if(document.activeElement===input)hint.textContent=summary;
  }

  function rowTotal(row,l) {
    $('.cost-spent b',row).textContent=money(l.actualCost);
    delta($('.cost-change b',row),l.logged?l.actualCost-l.cost:null);
    const note=$('.cost-note',row);
    note.dataset.filled=!!l.receipt?.trim();
    note.title=l.receipt?.trim()||'Add receipt or notes';
  }
  function totals() {
    const {recorded,actual,matched,variance}=compareCosts(t.lines);
    const all=$('[data-all-spent]',root);
    if(all)all.textContent=money(actual+sum(t.unmatched,l=>l.actualCost),true);
    $('[data-matched]',root).textContent=money(recorded.length?matched:null);
    for(const el of root.querySelectorAll('[data-spent]'))el.textContent=money(recorded.length?actual:null);
    for(const el of root.querySelectorAll('[data-difference]'))delta(el,recorded.length?variance:null);
    $('.cost-progress progress',root).value=recorded.length;
    $('.cost-progress b',root).textContent=recorded.length+' of '+t.lines.length+' logged';
  }
  function groupTotal(g) {
    const lines=g.rows.filter(r=>!r.row.hidden).map(r=>r.l);
    g.el.hidden=!lines.length;
    if(!lines.length)return;
    const {recorded,actual,variance}=compareCosts(lines);
    const [budget,spent,difference]=g.el.querySelectorAll('.cost-subtotal');
    $('.cost-caption small',g.el).textContent=recorded.length+'/'+lines.length+' logged';
    budget.textContent=money(sum(lines,l=>l.cost));
    spent.textContent=money(recorded.length?actual:null);
    // A partly logged category still shows its full budget. Don't display
    // a saving against it until all visible items in that group are logged.
    delta(difference,recorded.length===lines.length?variance:null);
    const open=!f.closed.has(g.cat);
    $('.cost-toggle',g.el).setAttribute('aria-expanded',open);
    $('.cost-rows',g.el).hidden=!open;
  }
  function updateFilters(keepRow,typing=false) {
    const query=search.value.trim().toLowerCase();
    const selected=f.costFilter;
    const matches=rows.filter(({l,query:text})=>(f.cat===''||l.cat===+f.cat)&&text.includes(query));
    for(const b of filterButtons){
      const key=b.dataset.id;
      b.setAttribute('aria-pressed',key===selected);
      const count=String(matches.filter(({l})=>filters[key](l)).length);
      if($('b',b).textContent!==count)$('b',b).textContent=count;
    }
    next.disabled=!matches.some(r=>!r.l.logged);
    if(typing)return;
    const visible=new Set(matches.filter(({l,row})=>filters[selected](l)||row===keepRow));
    // A newly logged row stays editable until the user finishes its other cells.
    for(const r of rows)r.row.hidden=!visible.has(r);
    for(const g of groups)groupTotal(g);
    $('.cost-empty',root).hidden=groups.some(g=>!g.el.hidden);
    const collapsed=groups.every(g=>g.el.hidden||f.closed.has(g.cat));
    const fold=$('.cost-fold',root);
    fold.hidden=!visible.size;
    fold.textContent=collapsed?'Expand all':'Collapse all';
  }
  function refresh() {
    f.search=search.value;
    f.cat=category.value;
    lastRow=null;
    scroll.scrollTop=0;
    updateFilters();
  }
  search.addEventListener('input',refresh);
  category.addEventListener('change',refresh);

  function updateField(input,finish=false){
    const row=input.closest('.cost-item');
    const line=byId.get(row.dataset.costId);
    const i=+input.dataset.actual;
    let result;
    try{
      result=editActual(line,i,input.value);
      input.removeAttribute('aria-invalid');
    }catch(error){
      if(!finish){
        input.setAttribute('aria-invalid','true');
        hint.textContent=error.message;
      }else{
        input.removeAttribute('aria-invalid');
        notify(error.message+' Previous value restored.');
      }
      result=editActual(line,i,input.dataset.original);
    }
    Object.assign(line,result);
    if(!input.hasAttribute('aria-invalid'))cellTotal(input,line);
    const changed=filled(line.actual[i])!==filled(input.dataset.original)||+line.actual[i]!==+input.dataset.original;
    undo.disabled=!hadUndo&&!changed;
    rowTotal(row,line);
    totals();
    if(finish){
      input.value=formatted(line.actual[i]);
      hint.textContent=guidance;
      if(changed)commit(line,{actual:line.actual},i);
      updateFilters(row);
    }else{
      groupTotal(groups.find(g=>g.cat===line.cat));
      updateFilters(row,true);
    }
  }

  root.addEventListener('focusin',({target})=>{
    const row=target.closest('.cost-item');
    if(active&&row!==active&&f.costFilter!=='All')updateFilters();
    active=row;
    if(row)lastRow=row;
    if(!target.matches('[data-actual]'))return;
    const l=byId.get(row.dataset.costId);
    hadUndo=!undo.disabled;
    cellTotal(target,l);
    target.dataset.original=l.actual[+target.dataset.actual];
    target.value=target.dataset.original;
    target.select();
  });
  root.addEventListener('input',({target})=>{
    if(target.matches('[data-actual]'))updateField(target);
  });
  root.addEventListener('focusout',({target})=>{
    if(target.matches('[data-actual]'))updateField(target,true);
    if(!target.matches('.cost-detail textarea'))return;
    const row=target.closest('.cost-item');
    const l=byId.get(row.dataset.costId);
    const receipt=target.value.trim();
    target.value=receipt;
    if(receipt===(l.receipt||''))return;
    commit(l,{receipt},'receipt');
    l.receipt=receipt;
    rowTotal(row,l);
    updateFilters(row);
  });
  root.addEventListener('keydown',event=>{
    const input=event.target;
    if(!input.matches('[data-actual]'))return;
    if(event.key==='Escape'){
      input.value=input.dataset.original;
      input.blur();
    }
    if(event.key!=='Enter')return;
    event.preventDefault();
    const cells=rows.filter(({row,l})=>!row.hidden&&!f.closed.has(l.cat))
      .map(({row})=>$(`[data-actual="${input.dataset.actual}"]`,row));
    const target=cells[cells.indexOf(input)+(event.shiftKey?-1:1)];
    if(target)target.focus();
    else input.blur();
  });
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    const {action,id}=b?.dataset||{};
    switch(action){
      case 'costFilter':f.costFilter=id;return refresh();
      case 'resetCosts':
        f.costFilter='All';
        search.value=category.value='';
        f.closed.clear();
        return refresh();
      case 'costToggle':
        if(f.closed.has(+id))f.closed.delete(+id);
        else f.closed.add(+id);
        return updateFilters();
      case 'costFold':{
        const close=groups.some(g=>!g.el.hidden&&!f.closed.has(g.cat));
        for(const g of groups)if(!g.el.hidden)close?f.closed.add(g.cat):f.closed.delete(g.cat);
        return updateFilters();
      }
      case 'costNote':case 'costDone':{
        const row=b.closest('.cost-item');
        const detail=$('.cost-detail',row);
        const note=$('.cost-note',row);
        detail.hidden=!detail.hidden;
        note.setAttribute('aria-expanded',!detail.hidden);
        if(detail.hidden)return note.focus();
        detail.scrollIntoView({block:'nearest'});
        return $('textarea',detail).focus({preventScroll:true});
      }
      case 'nextCost':{
        if(!['All','Unlogged'].includes(f.costFilter))f.costFilter='Unlogged';
        updateFilters();
        const start=rows.findIndex(r=>r.row===lastRow)+1;
        const first=[...rows.slice(start),...rows.slice(0,start)].find(({row,l})=>!row.hidden&&!l.logged);
        if(!first)return;
        f.closed.delete(first.l.cat);
        updateFilters();
        const i=Math.max(0,first.l.costs.findIndex(n=>n>0));
        const field=$(`[data-actual="${i}"]`,first.row);
        first.row.scrollIntoView({block:'center'});
        field.focus({preventScroll:true});
        break;
      }
    }
  });
  for(const {row,l} of rows){
    rowTotal(row,l);
    for(const input of row.querySelectorAll('[data-actual]'))cellTotal(input,l);
  }
  totals();
  const restore=rows.find(r=>r.l.id===f.restoreCost);
  delete f.restoreCost;
  updateFilters(restore?.row);
}
