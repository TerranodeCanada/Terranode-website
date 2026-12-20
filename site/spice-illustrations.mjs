// Details adapted from the street scene on Spice Bar's dining wall.
const repeat = (count, draw) => Array.from({length:count}, (_, i)=>draw(i)).join('');

export function fairground() {
  const spokes = count => repeat(count,i=>`<path transform="rotate(${i*360/count})" d="M0 -5V-58l18 3-18 15-18-15 18-3"/>`);
  const cabins = repeat(16,i=>{
    const angle = i*Math.PI/8;
    const x = (58*Math.sin(angle)).toFixed(2), y = (-58*Math.cos(angle)).toFixed(2);
    return `<g transform="translate(${x} ${y})"><g class="sb-cabin"><path d="m-4 5 4-6 4 6" /><path d="M-5 5h10L4 11h-8Z" fill="${i%2?'#eda280':'#ffcf74'}"/><path d="M-6 4h12"/></g></g>`;
  });
  const wheel = x => `<g transform="translate(${x} 157)"><circle r="18" fill="#162c26"/><circle r="15.5"/>${repeat(6,i=>`<path d="M-15 0H15" transform="rotate(${i*30})"/>`)}<circle r="3" fill="currentColor"/></g>`;
  return `<svg class="sb-fair" viewBox="0 0 510 183" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
    <g opacity=".62">
      <path d="M-3 118q26 5 53-7t67 0q62 28 123 0t93-8q98 60 180 0M-2 124q26 5 53-7t67 0q62 28 123 0t93-8q98 60 180 0"/>
      <path d="M0 144c13-7 18-6 26-2 7-21 26-18 32-13 4-24 33-17 34-1 14-12 30-10 35 6 11-13 19-7 23-2m154 8q8-18 24-6 6-22 29-12 9-18 26-6 17-36 46-7 20-12 22 8 17-14 27 6 17-7 35 5"/>
      <path d="M0 154h509M4 162h72m226 0h38m79 0h84M20 173h80m293 0h133M282 176h44"/>
    </g>
    <circle cx="356" cy="66" r="25" fill="#efad82" stroke="none"/>
    <path d="M325 70h39m-31 6h46m-46 6h41m-46 6h54" stroke="#172c25" stroke-width="2"/>
    <path d="m185 155 61-79 51 79m-94 0 43-79 31 79M203 137h74m-62-15h50M175 156h136"/>
    <g transform="translate(246 76)"><g class="sb-wheel">
      <circle r="58"/><circle r="54"/><circle r="38" stroke-dasharray="1 4"/>
      <g opacity=".82" stroke-width=".95">${spokes(20)}</g>${cabins}
      <circle r="9" fill="#173028"/><circle r="4" fill="currentColor"/>
    </g></g>
    <g fill="#172c25">
      <path d="M82 97v39h91V97m-84 1v32h77V98"/><path d="M97 71h62l20 22H75Z"/>
      ${repeat(8,i=>`<path d="M${75+13*i} 93h13v4a6.5 6 0 0 1-13 0Z" fill="${i%2?'#173028':'#eab575'}"/>`)}
      ${repeat(7,i=>`<path d="M${83+i*13} 93  ${96+i*9} 71"/>`)}
      <path d="M100 123h17l-2 7h-13Zm25-3h14v10h-14Zm23 2h11v8h-11ZM72 131h109v5H72Zm7 5h97v22H79Z"/>
      <path d="M105 117q6-3 1-7m28 5q-6-4-1-7m45 32 13-9h9" />
    </g>
    ${wheel(95)}${wheel(159)}
    <path d="M65 176h155M113 147h28M16 76q8-8 15-1 7-17 29-7 8-5 16 0M42 81h19M385 42q6-5 10 0 5-11 19-5 8-7 19 0h16M425 48h-18"/>
    <path d="M45 42q8-3 14 5 4-10 13-10M88 30q6 0 10 5 6-8 12-7M418 74q6-3 11 4 3-8 10-7"/>
    <path d="M311 156c31-8 51 3 86-11s27-29 93-35m-116 72c21-20 50-22 65-36s31-23 71-27"/>
    <path d="M337 166q33-5 66-17t42-25 63-10" stroke-dasharray="7 8"/>
    <path d="M12 99h31m-24 6h16m419 49h51" opacity=".6"/>
  </svg>`;
}

export function plan() {
  const table = (x,y)=>`<g transform="translate(${x} ${y})">
    <rect x="-19" y="-25" width="38" height="50" rx="2" fill="currentColor" fill-opacity=".09"/>
    ${[-1,1].map(s=>`<g transform="scale(${s} 1)">${[-11,11].map(a=>`<rect x="22" y="${a-9}" width="14" height="18" rx="3"/>`).join('')}<path d="M39-18v14m0 8v14"/></g>`).join('')}
    <circle r="3.5" fill="currentColor"/>
  </g>`;
  return `<svg viewBox="0 0 460 287" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" stroke-linejoin="round">
    <path d="M441 190V29H19v231h422v-21" stroke-width="4"/>
    <path d="M441 239a49 49 0 0 1-49-49h49M19 116h47a47 47 0 0 0-47-47" opacity=".45"/>
    <path d="M48 34h260" stroke-width="4" stroke="#9b5621"/>
    <g font-family="Text,Arial,sans-serif" font-size="12" stroke="none" letter-spacing="1.4" fill="currentColor">
      <text x="181" y="18" text-anchor="middle">MURAL</text><text x="414" y="278" text-anchor="middle">ENTRY</text>
    </g>
    ${table(80,70)}${table(167,70)}${table(254,70)}${table(199,223)}
    <path d="M105 144H66v96h39zM72 151h25v82H72zM85 151v82m-13-63h13m-13 22h13m-13 22h13M101 149v86"/>
    <path d="M405 33v122h30V33Zm-8 4h-46l-11 10v101l10 11h33v-20h-19V57h33Z" fill="currentColor" fill-opacity=".08"/>
    <path d="M413 47v95m7 0V47m7 0v95"/>
    ${repeat(3,i=>`<circle cx="322" cy="${64+i*34}" r="10"/><circle cx="322" cy="${64+i*34}" r="7"/>`)}
    <path class="sb-trail" d="M51 138C112 98 104 188 145 188S218 146 249 146 304 192 351 169 371 83 405 74" stroke="#a65e26" stroke-width="1.8" stroke-dasharray="4 5"/>
  </svg>`;
}
