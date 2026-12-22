import {strips, lengths} from '../dist/brampton-plan.js';
import {ceiling} from './brampton.mjs';
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function facets(){
 return `<svg viewBox="0 0 520 302" role="img" aria-label="Three layers of the eight-sided ceiling. The white trim sits below a recessed blue band and ceiling inset.">
  <defs><path id="oct" d="M62 26 186 13 264 26 309 52 246 74 119 87 40 73 5 48Z"/><path id="inset" d="M69 32 183 20 256 32 289 51 241 68 119 80 48 67 25 49Z"/></defs>
  <g fill="none" stroke="currentColor" stroke-width="1.4" transform="translate(19 4)">
   <path d="M62 26V203M309 52V234M119 87V274M40 73V248" stroke-dasharray="3 6" opacity=".66"/>
   <g class="jv-lid"><use href="#oct" fill="#b4b0a5"/><path d="M65 31 256 67M32 44 216 78M144 19 293 46M104 82 221 20M52 73 166 16M170 81 268 30" stroke="#584e3f"/></g>
   <g transform="translate(0 78)"><g class="jv-band"><use href="#oct" y="23" fill="#456c89"/><use href="#oct" fill="#7c9ab1"/><use href="#inset" fill="#1f302a"/><path d="M5 48v23l35 25 79 14 127-13 63-22v-23l-63 22-127 13-79-14Z" fill="#3a658b"/><path d="M40 73v23M119 87v23M246 74v23"/></g></g>
   <g transform="translate(0 183)"><use href="#oct" y="7"/><use href="#oct" fill="#d0cbbe"/><use href="#inset" fill="#263731"/><path d="M119 87v7M40 73v7M246 74v7"/></g>
   <path d="M278 36 338 25h137M289 137 347 124h126M249 256 345 236h128" stroke-width="1"/>
   <g font-size="18" stroke="none" fill="currentColor" text-anchor="end"><text x="474" y="16">Ceiling inset</text><text x="474" y="116">Blue return</text><text x="474" y="228">White trim</text></g>
  </g>
 </svg>`
}
function baffle(){
 return `<svg viewBox="0 0 520 300" role="img" aria-label="Suspension detail of a wave-shaped baffle. Two fine hangers run up to the deck and a separate track carries the spotlights.">
  <defs><pattern id="jv-hatch" width="6" height="6" patternTransform="rotate(42)" patternUnits="userSpaceOnUse"><path d="M2 0V6" stroke="currentColor" opacity=".4"/></pattern></defs>
  <g fill="none" stroke="currentColor" stroke-width="1.4">
   <rect x="20" y="33" width="480" height="23" fill="url(#jv-hatch)"/>
   <path d="M107 56V166 M369 56V154 M101 65H113M363 65H375 M102 161H112M364 150H375"/>
   <path d="M422 58V124H490V58M417 125H495M439 125V138M469 125V138"/>
   <g fill="#bebdb2"><rect x="430" y="138" width="17" height="32"/><rect x="461" y="138" width="17" height="32"/></g>
   <g class="jv-wave"><path fill="#364f9e" d="M51 150C203 230 245 91 407 161V200C244 128 204 271 51 189Z"/>
   <path fill="#eaba37" stroke="#ffcd45" d="M31 164C183 244 225 105 387 175V214C224 142 184 285 31 203Z"/></g>
   <path d="M109 108H163M210 194 276 250H400M454 179V250" stroke-width="1"/>
  </g>
  <g font-size="18" fill="currentColor"><text x="20" y="22">Deck</text><text x="170" y="114">Hanger</text><text x="267" y="275">Curved baffle</text><text x="432" y="275">Light</text></g>
 </svg>`;
}
export const detailDrawing=id=>id==='brampton'?ceiling():id==='etobicoke'?facets():baffle();

export function journey(id){
 const br=id==='brampton',et=id==='etobicoke';
 const line=br?'M65 147 213 147 374 147 547 147':et?'M80 64H237Q283 64 283 109V173Q283 222 337 222H540':'M98 121H531';
 const dots=br?[[65,147],[213,147],[374,147],[547,147]]:et?[[80,64],[212,64],[283,150],[397,222],[540,222]]:[[98,121],[315,121],[531,121]];
 const diagram=br?`<g fill="none" stroke="currentColor"><rect x="27" y="32" width="566" height="72"/>${many(33,i=>`<path d="M${36+i*17} 34V102" stroke-width="5" stroke="#917358"/>`)}
  ${strips.map((j,i)=>`<path class="jv-bulb" d="M${27+j*17} 34v${68*lengths[i]}" stroke-width="6" stroke="#f9b744"/>`).join('')}</g>`:et?`<g fill="none" stroke="currentColor" stroke-width="2">
   <path d="M28 124V18H594V264H28V188M330 138H530V78M97 105H228V195H97ZM332 150H530V188H332Z" />
   ${many(4,i=>`<rect x="${63+i*49}" y="21" width="41" height="16"/><rect x="${343+i*45}" y="155" width="41" height="28"/>`)}
   <path d="M251 119H300M251 134H300M251 149H300M251 164H300M251 179H300" opacity=".3"/>
   <g stroke="none" fill="currentColor" font-size="19"><text x="101" y="159">Counter</text><text x="345" y="253">Cooking line</text></g>
   </g>`:`<g fill="none" stroke="currentColor"><path d="M22 189V25H594V189Z" stroke-width="2"/>${many(3,i=>`<g transform="translate(${41+i*188} 38)"><rect width="143" height="128" stroke-dasharray="4 4"/>
   ${i?many(6,j=>`<path d="M15 ${24+j*16}l52 -13 58 13" opacity=".51"/>`):''}${i===2?many(8,j=>`<path d="M${j*7+12} 7V53 M82 ${66+j*7}H133" stroke="${j%2?'#d4992a':'#426087'}" stroke-width="4"/>`):''}</g>`)}</g>`;
 return `<svg class="jv-plan" viewBox="0 0 620 ${et?284:217}" role="img" aria-label="${br?'Position of the six light strips and the test sequence':et?'Route from the mural past the white counter to the kitchen':'The open slab, herringbone floor and two banks of overhead panels'}">
   ${diagram}
   <path d="${line}" fill="none" stroke="currentColor" opacity=".52" stroke-width="1.5" stroke-dasharray="4 4"/>
   <path data-path d="${line}" fill="none" stroke="var(--jv-accent)" stroke-width="3.5" pathLength="1" stroke-dasharray="1"/>
   ${dots.map(([x,y],i)=>`<g data-waypoint transform="translate(${x} ${y})"><circle r="13" fill="var(--paper)" stroke="currentColor"/><text text-anchor="middle" y="6" fill="currentColor" font-size="16">${i+1}</text></g>`).join('')}
   <circle data-track r="20" fill="none" stroke="var(--jv-accent)" stroke-width="3"/>
   ${!et?`<g fill="currentColor" font-size="18" text-anchor="middle">${(br?['6:20 pm','9:36 pm','11:07 pm','23 May']:['Shell','Floor','Canopies']).map((name,i)=>`<text x="${dots[i][0]}" y="205">${name}</text>`).join('')}</g>`:''}
  </svg>`;
}
