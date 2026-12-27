// Match the public site's preference contract. Each origin owns its choice.
// No session information or cross-domain cookies are involved.
const key='terranode.appearance';
export function preference(storage){
  const choice=storage.getItem(key)||storage.getItem('tn-theme');
  if(choice==='dark'||choice==='light')return choice;
  if(choice==='system')return null;
  const old=storage.getItem('tn-light');
  return old==='night'?'dark':old==='day'?'light':null;
}

function install(){
  const system=matchMedia('(prefers-color-scheme:dark)');
  const saved=()=>{try{return preference(localStorage)}catch{return null}};
  let choice=saved();
  function paint(){
    const mode=choice||(system.matches?'dark':'light');
    const dark=mode==='dark';
    document.body.dataset.theme=mode;
    for(const button of document.querySelectorAll('.wall-switch')){
      button.setAttribute('aria-checked',String(dark));
      button.title=dark?'Switch to day':'Switch to night';
    }
  }
  paint();
  system.addEventListener('change',()=>{if(!choice)paint()});
  addEventListener('storage',event=>{
    if(event.key===key||!event.key){choice=saved();paint()}
  });
  addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    if(document.body.classList.contains('node-login'))return location.reload();
    choice=saved();paint();
  });
  // The workspace replaces its masthead on navigation. Keep one handler and
  // update the DOM in place, preserving draft fields, selection and history.
  document.addEventListener('click',event=>{
    if(!event.target.closest('.wall-switch'))return;
    choice=document.body.dataset.theme==='dark'?'light':'dark';
    paint();
    try{localStorage.setItem(key,choice)}catch{}
  });
}
if(typeof document!=='undefined'&&typeof matchMedia==='function')install();
