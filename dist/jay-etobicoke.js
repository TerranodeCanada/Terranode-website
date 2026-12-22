// Carry the octagonal edge over the final view from behind the till.
const reveal=document.querySelector('.jv-finale');
const rim=document.querySelector('.jv-trace');
if(reveal&&rim){
 const lines=rim.cloneNode(true);
 lines.removeAttribute('style');
 lines.querySelectorAll('path').forEach((path,i)=>{
   if(i>1)path.remove();
   else{path.removeAttribute('style');path.setAttribute('stroke','#fff6c4');path.removeAttribute('stroke-dashoffset')}
 });
 lines.classList.remove('jv-trace');
 lines.classList.add('jv-echo');
 reveal.querySelector('[data-take="3"]').append(lines);
}
