import { planting, strips, finCount, lengths } from '../dist/brampton-plan.js';

export function ceiling(){
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  return `<svg viewBox="0 0 640 336" class="br-plan" role="img" aria-labelledby="br-overhead">
      <title id="br-overhead">Six lights between parallel fins above the counter. Two rows of eight bays with seven planted pockets follow the wall towards the front glass.</title>
      <defs>
        <clipPath id="br-extents"><rect x="-419" y="-259" width="577" height="293"/></clipPath>
        <pattern id="br-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="currentColor" opacity=".3"/></pattern>
        <pattern id="br-leaf" width="16" height="19" patternUnits="userSpaceOnUse"><rect width="16" height="19" fill="#465e39"/><path d="M8 20V1M8 13Q-2 11 2 4Q9 7 8 13M9 16Q8 8 15 8Q16 14 9 16" stroke="#b5cb81" stroke-width=".8"/></pattern>
      </defs>
      <rect x="0" y="0" width="640" height="336" fill="url(#br-dots)"/>
      <g stroke="currentColor" fill="none">
        <path d="M28 110V17H608V312H28V181" stroke-width="4"/><path d="M28 181H97A69 69 0 0 0 28 112M593 17V312m7 0V17M593 148h15m-15 22h15"/>
        <path d="M132 73h49v231h-49zM240 21h349v38H240zM139 80h35v180h-35z" stroke-dasharray="4 4" opacity=".5"/>
      </g>
      <g class="br-fins">
        <rect x="39" y="24" width="170" height="281" fill="#493725"/>
        ${repeat(finCount,i=>`<path d="M39 ${28.3+8.5*i}h170" stroke="#c89463" stroke-width="4"/>`)}
        ${strips.map((slot,i)=>`<path d="M39 ${24+slot*8.5}h${169*lengths[i]}" stroke="#ffedab" stroke-width="3"/>`).join('')}
      </g>
      <g class="br-bays">
        ${planting.map((row,j)=>row.map((v,i)=>`<rect ${v?'class="br-leafy"':''} x="${240+i*43.4}" y="${24+j*43.4}" width="43.5" height="43.5" fill="${v?'url(#br-leaf)':'none'}" stroke="#b27d4e" stroke-width="4"/>`).join('')).join('')}
      </g>
      <g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M127 202h140v49h32M438 83v84h27"/>
        <path d="M244 132h327m-327 9h327" stroke-dasharray="3 4" opacity=".48"/></g>
      ${[[127,202],[438,83]].map(([x,y],i)=>`<circle class="br-dot-${i}" cx="${x}" cy="${y}" r="7" stroke="currentColor"/>`).join('')}
      <g font-family="Text,Arial,sans-serif" font-size="22" fill="currentColor"><text x="310" y="258">01  Counter</text><text x="475" y="174">02  Grid</text></g>
      <g transform="translate(448 277)" class="br-bearing" clip-path="url(#br-extents)" opacity="0" aria-hidden="true">
        <g data-bearing><path d="M0 0L245 -55V55Z" fill="#eba837" opacity=".21"/><path d="M0 0h245" stroke="#c66a28" stroke-dasharray="4 4" stroke-width="2"/></g>
        <circle r="9" fill="#f7bc58" stroke="#14273c" stroke-width="3"/>
      </g>
    </svg>`;
}
