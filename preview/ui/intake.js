(() => {
  const kind=document.currentScript.dataset.kind;
  const form=document.querySelector('form.enquiry');
  const status=document.getElementById('form-status');
  if(!form||!status)return;
  const ids={
    enquiry:{fullName:'295311071',email:'1142741303',detail:'442279960',projectType:'677959212',location:'1343677549',
      timing:'1714427625',planning:'193027526',budget:'1278472679',method:'1404432297',phone:'409306845',organisation:'974166007'},
    change:{project:'1644672299',detail:'896002849',timing:'1836085938',fullName:'298979714',contact:'439245511'},
    trade:{organisation:'1179619659',service:'685585563',fullName:'1685253772',email:'985885968',phone:'1078667874',
      location:'1850467636',region:'1573465596',availability:'1570297288',website:'1606889889',insurance:'383010851',notes:'1894043225'}
  };
  const receiptLabels={enquiry:'Your enquiry was received.',change:'Your change request was received.',trade:'Your introduction was received.'};
  const submit=form.querySelector('button[type=submit]');
  const entry= id => form.elements.namedItem('entry.'+id)?.value||'';
  let key=crypto.randomUUID();
  let pendingPayload=null;
  const trackStart=()=>{if(kind==='enquiry'){
    fetch('/preview-intake/start',{method:'POST',body:JSON.stringify({key}),headers:{'Content-Type':'application/json'}}).catch(()=>{});
  }};
  form.addEventListener('focusin',trackStart,{once:true});
  function announce(text,error=false){
    status.toggleAttribute('data-error',error);
    status.textContent=text;
    status.focus();
  }
  form.addEventListener('submit',async event=>{
    if(event.defaultPrevented)return;
    event.preventDefault();
    if(submit.disabled)return;
    const values=Object.fromEntries(Object.entries(ids[kind]).map(([name,id])=>[name,entry(id)]));
    if(kind==='enquiry'){
      values.reference=document.getElementById('reference')?.value||'';
      values.consent=document.getElementById('consent')?.checked||false;
      values.service=form.closest('.form-wrap')?.querySelector('.service-context:not([hidden]) strong')?.textContent||'';
    }
    if(kind==='change' && values.contact){
      if(values.contact.includes('@'))values.email=values.contact;
      else values.phone=values.contact;
    }
    const serial=JSON.stringify(values);
    if(pendingPayload && pendingPayload!==serial){
      announce('A previous attempt may have been saved. Restore the details used on that attempt and select Send again to check its receipt.',true);
      return;
    }
    submit.disabled=true;
    announce('Sending to the preview form…');
    try{
      const response=await fetch(form.action,{method:'POST',body:serial,signal:AbortSignal.timeout(9000),
        headers:{'Content-Type':'application/json','Idempotency-Key':key}});
      const data=await response.json();
      if(!response.ok){
        pendingPayload=response.status>=500?serial:null;
        announce(data.message||'Your receipt couldn’t be confirmed. Try again.',true);
        return;
      }
      if(!data.receipt)throw new Error('No receipt');
      const copy=receiptLabels[kind]+' Preview receipt '+data.receipt+'.';
      pendingPayload=null;
      announce(copy);
      submit.textContent='Send another enquiry';
      if(kind!=='enquiry')submit.textContent='Send another response';
      // Preserve the submitted details on screen. A separate action makes the next submission explicit.
      submit.type='button';
      submit.addEventListener('click',function again(){
        form.reset();
        key=crypto.randomUUID();
        submit.type='submit';
        submit.textContent=kind==='enquiry'?'Send enquiry':kind==='change'?'Send change request':'Send introduction';
        status.textContent='';
        form.querySelector('input:not([type=hidden])')?.focus();
        trackStart();
      },{once:true});
    }catch{
      pendingPayload=serial;
      announce('We couldn’t confirm receipt. Your details are still here. Select Send again to check.',true);
    }finally{submit.disabled=false;}
  });
})();
