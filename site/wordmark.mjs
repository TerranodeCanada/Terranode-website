import {readFileSync} from 'node:fs';

// Use the same outlines as the Get in Touch signature. Only the name catches
// the light. Both paths of the T share one transform and keep their full precision.
const master=readFileSync(new URL('../dist/terranode-logo-horizontal.svg',import.meta.url),'utf8');
const outlines=[...master.matchAll(/<path id="shape-([0-9])"[^>]* d="([^"]+)"/g)];
if(outlines.map(m=>m[1]).join('')!=='0123456789')throw Error('Missing Terranode wordmark outlines');
const [tee,square,...name]=outlines.map(m=>m[2]);
const initial=`<g class="tn-initial" transform="translate(0 4) scale(3.07031) translate(-22 -23.111)"><path d="${tee}"/><path class="tn-inset" fill="#B66A4E" d="${square}"/></g>`;

// At header size leave a little extra space around the legs of the Rs and A.
// Cumulative offsets for E R R A N O D E on a 200-unit cap height.
const offsets=[5,10,16,26,34,38,42,48];
const scale=200/65.14;
function headerPath(outline,i) {
  // Keep the shared header small. Snap absolute points to a subpixel
  // grid before taking deltas, so rounding never accumulates on curves.
  if (/[^MLQZ\d. ]/.test(outline)) throw Error('Expected absolute Terranode letter outlines');
  let x=0,y=0;
  return outline.replace(/([MLQZ])([ \d.]*)/g,(_,op,data)=>{
    if(op==='Z')return op;
    const coords=data.trim().split(' ').map((s,k)=>Math.round(k%2
      ? (Number(s)-23.111)*scale+4
      : (Number(s)-22)*scale+offsets[i]));
    const [u,v]=coords.slice(-2);
    let d;
    if(op==='M') d='M'+u+' '+v;
    else if(op==='L' && x===u) d='V'+v;
    else if(op==='L' && y===v) d='H'+u;
    else d=op.toLowerCase()+coords.map((n,k)=>n-(k%2?y:x)).join(' ');
    x=u;y=v;
    return d;
  }).replaceAll(' -','-');
}
const letters=name.map((d,i)=>`<path d="${headerPath(d,i)}"/>`).join('');

export const signature=`<svg class="tn-sign" viewBox="0 0 1776 208" width="1776" height="208" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><defs><linearGradient id="tn-light" gradientUnits="userSpaceOnUse" x1="-268" y1="18" x2="224" y2="190"><stop stop-opacity="0"/><stop offset=".34"/><stop offset=".5"/><stop offset=".69"/><stop offset="1" stop-opacity="0"/></linearGradient><clipPath id="tn-name">${letters}</clipPath></defs>${initial}<g clip-path="url(#tn-name)"><rect width="1776" height="208"/><rect width="1776" height="208" class="tn-beam" fill="url(#tn-light)"/></g></svg><span class="tn-line">Bespoke Construction</span>`;
