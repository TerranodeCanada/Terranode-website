const light=document.querySelector('.wall-switch');
function setTheme(dark){
  document.body.dataset.theme=dark?'dark':'light';
  light.setAttribute('aria-checked',String(dark));
}
if(light?.hidden){
  try{setTheme(localStorage.getItem('tn-light')!=='day')}catch{}
  light.hidden=false;
  addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
  light.onclick=()=>{
    const dark=document.body.dataset.theme!=='dark';
    setTheme(dark);
    try{localStorage.setItem('tn-light',dark?'night':'day')}catch{}
  };
}
