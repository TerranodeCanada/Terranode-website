// Different traces for the full elevation and the separately photographed
// portrait. Coordinates follow the source frame, including perspective.
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
export function frontTrace(tall=false){
  const units=tall?'0 0 540 720':'0 0 900 675';
  const body=tall?
    'M0 162L130 161M425 159H540M0 193H535M0 285H540M0 421H540M0 449H540M157 450H394L433 501H120ZM151 458H403M143 469H412M135 482H420M128 494H426M122 502L-12 719M434 502L565 719':
    'M31 172L298 172M586 170H849L823 192L841 424H785M48 194L27 419H110M47 196L829 193M27 417L841 416M105 438H790M302 443H570L582 492H292ZM301 451H572M299 461H575M295 472H578M293 482H580M339 491L140 674M540 492L741 674';
  const columns=tall?[[149,159,169,450],[220,220,169,450],[332,334,169,450],[402,396,169,450]]:[[321,300,184,442],[388,383,184,443],[494,500,182,444],[560,581,183,440]];
  const top=tall?'M110 123L278 50L446 122L426 161L130 162ZM111 123L445 122M132 121L278 58L424 120M151 122L278 70L404 121M117 131H440M122 141H435M127 154H429':'M282 139L442 72L599 138L580 175L302 176ZM282 139H598M298 138L442 79L584 137M316 138L442 89L568 137M288 146H595M294 156H590M299 169H584';
  const glass=tall?[[22,346],[91,346],[186,346],[366,346],[449,346],[517,346]]:[[77,344],[148,344],[218,344],[288,344],[358,344],[520,344],[592,344],[664,344],[734,344],[805,344]];
  const upper=tall?[30,98,181,259,294,373,450,516]:[94,160,226,292,363,421,458,516,582,650,715,781];
  const door=tall?'translate(277 445) scale(1.065)':'translate(442 442)';
  return `<svg viewBox="${units}" class="at-trace ${tall?'at-vertical':'at-horizontal'}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">
    <g opacity=".53"><path d="${body}"/>
     ${glass.map(([x,y])=>`<path transform="translate(${x} ${y})" d="M-21 73V-11H21V73ZM-18 72V-7H18V72ZM-26-11L0-26L26-11ZM-24-8H24"/>`).join('')}
     ${upper.map(x=>`<path transform="translate(${x} 208)" d="M-19 76V2H19V76ZM-16 72V6H16V72Z"/>`).join('')}
    </g><g stroke="#fff3ce" stroke-width="1.45"><path d="${top}"/>
    ${columns.map(([x,b,y,h])=>`<path d="M${x-8} ${y}L${b-10} ${h}h20L${x+8} ${y}ZM${x-12} ${y-6}h24v8h-24ZM${b-15} ${h}v5h30v-5zM${b-12} ${h-6}h24M${x-9} ${y+6}h18"/>`).join('')}
    <path transform="${door}" d="M-45 0V-100H45V0ZM-39-98V-2H39V-98M0 0V-99M-48-100Q-32-101-18-123Q-6-136-6-118Q-9-109-16-116M48-100Q32-101 18-123Q6-136 6-118Q9-109 16-116M0-104V-136M-52-103H52M-46-102V0M46-102V0M-34-90H-7V-15H-34ZM7-90H34V-15H7Z"/>
    </g></svg>`;
}

// Orthographic opening study with a common datum, distinct from the photographic overlay.
export function bayStudy(revised){
  const pane=(x,y,w,h,door=false)=>`<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" fill="currentColor" fill-opacity=".055"/><rect x="3" y="3" width="${w-6}" height="${h-6}"/><path opacity=".49" d="m6 15 9-9m-6 14 9-9"/><path d="M-2 ${h+2}h${w+4}"/>${door?`<path d="M5 5h${w-10}v${h-22}H5Z"/><circle cx="${w-6}" cy="${h*.58}" r="1.5" fill="currentColor"/>`:''}</g>`;
  return `<svg class="at-bay" viewBox="0 0 352 322" role="img" aria-label="${revised?'The door moves to the centre below the new timber gable.':'Two narrow doors flank the central window beneath the glass roof.'}" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round">
   <g opacity=".4" stroke-dasharray="2 4"><path d="M176 3V316M18 57H334M18 192H334M14 281H338M70 14V302M282 14V302"/></g>
   <path d="M16 57H93V281H16M336 57H259V281H336M18 62H93M260 62H334M93 57L176 23L259 57H93ZM111 50V57M132 41V57M154 32V57M176 23V57M198 32V57M220 41V57M242 50V57"/>
   ${[[103,37],[149,54],[212,37]].map(([x,w])=>pane(x,68,w,55)+pane(x,125,w,60)).join('')}
   <g opacity=".44">${[26,281].map(x=>pane(x,78,44,53)+pane(x,196,44,56)).join('')}</g>
   <g class="at-accent">
    ${revised?`<path d="M55 54L176 6L297 54V62H55ZM55 54H297M76 54L176 14L276 54" fill="var(--sheet)" fill-opacity=".92" stroke-width="1.75"/>
    ${times(6,i=>`<path d="M${165-i*13} ${20+i*5}h${22+i*26}" opacity=".5"/>`)}
    <path d="M68 62V281H74V62M278 62V281H284V62M49 281H303V288H49ZM48 290H304M46 295H306M44 300H308"/>
    ${pane(103,198,37,54)+pane(212,198,37,54)+pane(149,198,13,80)+pane(163,198,40,80,true)}`:
    pane(103,198,37,80,true)+pane(149,198,54,54)+pane(212,198,37,80,true)+`<path d="M86 281H266V287H86ZM99 287V301M253 287V301M128 287V301M224 287V301M95 301H257"/>`}
    <path d="M${revised?183:121} 313v-23m-4 5 4-5 4 5${revised?'':'M230 313v-23m-4 5 4-5 4 5'}" stroke-width="2.3"/>
   </g><path d="M16 303H336M12 306H340" opacity=".55"/></svg>`;
}
