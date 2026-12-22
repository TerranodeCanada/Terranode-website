// Original line drawings. The section separates with the 3D model.
// Sequence geometry is schematic, keyed to four photographed moments.
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const rect=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const line=d=>`<path d="${d}"/>`;
const circle=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}"/>`;
const wheel=(x,y,r)=>circle(x,y,r)+circle(x,y,r-4)+circle(x,y,6)+many(8,i=>`<path d="M${x-r} ${y}h${r*2}" transform="rotate(${i*22.5} ${x} ${y})"/>`);
const stripes=(x,y,h,n,s)=>many(n,i=>line('M'+(x+i*s)+' '+y+'v'+h));
const lamps=(x,y)=>many(9,i=>many(3,j=>rect(x+24*i,y+17*j,6,3)));
const ledges=(x,y)=>line(`M${x} ${y}h200v49H${x+47}q-47 0 -47 -49Z`);
const subway=(x,y)=>many(5,j=>many(9,i=>rect(x+i*24+j%2*8,y+j*11,24,11)));
const bench=(x,y)=>rect(x,y,168,34)+rect(x-2,y+34,172,11)+rect(x+8,y+45,152,12);
const subjects={
 cv:['Red duct','Grille','Counter',rect(83,13,244,32)+circle(83,29,16)+line('M238 13V2H268V13'),rect(111,14,107,24)+stripes(117,14,24,14,7),rect(94,6,205,12)+rect(98,18,197,43)],
 jj:['Fascia','Glass','Worktop',line('M83 3H310V54H258V27H83Z')+stripes(125,3,24,3,44),line('M83 42V11H267V53H303V10H267M170 11V42'),line('M82 3H311V52H250V21H82Z')+many(6,i=>rect(89+i*26,6,21,11))],
 at:['Graphic','LED grid','Backing',rect(82,0,232,61)+line('M84 53Q186 13 209 32T312 4M116 2Q164 51 202 47T277 1'),rect(83,3,231,56)+lamps(96,13),rect(82,1,232,60)+rect(90,8,216,46)],
 mp:['Third shelf','Second shelf','Base shelf',...Array.from({length:3},()=>ledges(101,6)+line('M126 6Q126 42 156 42H301'))],
 sb:['Display','Green face','Wheels',rect(96,7,193,51)+line('M97 31H289M106 7V58M279 7V58'),rect(78,2,232,57)+rect(78,2,232,8),wheel(136,30,28)+wheel(254,30,28)],
 ro:['Ledge','Lighting','Slats',rect(79,18,241,21)+line('M81 25H319'),many(23,i=>rect(88+i*10,2,3,19+(i*13)%39)),stripes(88,1,56,39,6)+rect(84,1,238,56)],
 rk:['Panel','Lightbox','Bench',rect(84,0,223,56)+rect(89,6,213,42),rect(84,0,223,56)+lamps(95,10),bench(111,1)],
 bir:['Ledge','Timber','Carcass',rect(78,16,242,21)+line('M79 24H319'),stripes(92,3,51,36,6)+rect(85,2,224,53),rect(86,1,222,59)+stripes(100,1,59,6,39)],
 pp:['Partition','Slab','Rough-in',line('M87 56H309V47H104V0H87Z')+rect(116,14,182,29),rect(88,13,220,34)+many(19,i=>line('M'+(88+11*i)+' 39l9 -18')),line('M70 6V43H316V8H303V33H201V1H188V33H83V6Z')+rect(109,28,14,18)+rect(226,28,14,18)],
 bp:['Table','Cushions','Base',rect(140,5,117,10)+rect(192,15,13,35)+rect(164,50,69,7),line('M73 2H95V33H159V50H73ZM317 2H295V33H231V50H317Z')+line('M73 33H95M295 33H317'),rect(75,1,81,52)+rect(235,1,81,52)+line('M74 45H156M235 45H316')],
 ka:['Ledge','Tile','Wheels',line('M72 34V16H169V10H322V34Z')+line('M72 27H322'),subway(83,4),wheel(183,30,28)+wheel(261,30,28)]
};
export function detail(s){
 const values=subjects[s.id];
 return `<svg viewBox="0 0 490 296" role="img" aria-label="${s.studyTitle}">
 <g stroke="currentColor" stroke-width="1.35" fill="none" stroke-linejoin="round">
 <path d="M112 22V270M285 22V270" stroke-dasharray="4 5" opacity=".37"/>
 ${[0,1,2].map(i=>`<g transform="translate(0 ${32+i*85})">
 <g style="transform:translateY(calc(${(i-1)*21}px * var(--spread, .5)))">
 <g transform="matrix(1 -.103 .33 .87 -18 26)" stroke="${i===1?'var(--jv-accent)':'currentColor'}">${values[i+3]}</g>
 <path d="M303 20h27l15 -11h26" opacity=".73"/><circle cx="303" cy="20" r="2.5" fill="currentColor"/>
 <text x="378" y="13" fill="currentColor" stroke="none" font-size="16">${values[i]}</text></g></g>`).join('')}
 </g></svg>`;
}
const outline=rect(21,18,572,196);
const booths=many(4,i=>rect(53+i*130,74,99,80)+rect(62+i*130,85,81,57)+rect(86+i*130,74,32,80));
const cards=many(4,i=>rect(18+i*150,48,134,120));
const roomPlan=outline+line('M35 140H588 M35 84H588');
const sequences={
 cv:[outline+rect(41,40,119,152)+rect(210,53,44,132)+line('M95 40V192 M44 93H154M44 151H154')+many(3,i=>rect(320+i*92,34,49,47)+rect(320+i*92,153,49,47))+stripes(561,25,181,3,11),[[75,115],[231,115],[333,115],[560,115]]],
 jj:[outline+line('M73 44H474V117H213V186H73Z M111 185V78H472')+many(8,i=>rect(233+i*29,51,21,19))+rect(197,136,37,39),[[88,166],[162,89],[364,89],[521,153]]],
 at:[cards+many(4,i=>rect(29+i*150,125,112,17)+stripes(38+i*150,125,17,7,15))+rect(182,62,108,51)+many(6,i=>many(3,j=>circle(193+16*i,71+16*j,2)))+rect(332,62,108,51)+line('M335 105Q377 63 381 88T438 66')+rect(482,62,108,51)+line('M482 104Q506 59 528 84T586 63 M493 149H577'),[[84,169],[234,169],[384,169],[534,169]]],
 mp:[line('M41 32H576V188H211Q41 188 41 32ZM89 32Q89 141 211 141H576M118 32Q118 111 211 111H576')+stripes(172,32,76,17,22)+circle(319,208,11)+circle(461,208,11),[[124,47],[170,115],[248,164],[538,164]]],
 sb:[outline+wheel(119,106,74)+line('M177 34Q294 18 211 93T331 190 M348 38H518V90H348Z M346 158H548V198H346Z')+wheel(388,66,18)+wheel(475,66,18)+many(8,i=>line('M'+(354+i*23)+' 188l11 -21 11 21Z')),[[119,105],[245,58],[426,65],[523,176]]],
 ro:[outline+rect(34,45,545,151)+stripes(46,45,151,35,15)+many(17,i=>rect(50+i*31,45,4,24+(i*37)%110)),[[67,69],[186,124],[374,166],[558,75]]],
 rk:[roomPlan+rect(29,27,454,18)+rect(51,158,461,39)+many(5,i=>rect(68+i*88,59,54,20)+rect(68+i*88,148,54,28)),[[102,58],[254,176],[422,176],[547,111]]],
 bir:[outline+stripes(32,19,180,14,9)+stripes(250,19,180,7,9)+stripes(386,19,180,22,9)+line('M160 214V70H242V214 M311 214V70H385V214')+rect(405,123,164,77),[[71,64],[201,135],[298,92],[533,154]]],
 pp:[outline+line('M37 44H275V167H486V96H580M37 63H255V187H507V114H580M265 96H354L427 23 M277 112H362L452 23')+circle(76,54,21)+circle(496,112,19),[[76,54],[265,54],[265,177],[497,177]]],
 bp:[outline+booths+line('M51 44H546 M51 189H546')+stripes(169,57,111,2,9)+stripes(299,57,111,2,9)+stripes(429,57,111,2,9),[[65,127],[231,112],[326,47],[439,112]]],
 ka:[outline+stripes(39,58,135,5,23)+rect(39,38,527,20)+rect(157,64,406,124)+many(7,j=>many(10,i=>rect(165+i*38+12*(j%2),68+j*16,38,16)))+wheel(383,132,43)+wheel(492,132,43),[[82,141],[193,46],[289,133],[492,133]]]
};
export function journey(s){
 const [art,dots]=sequences[s.id],route='M'+dots.map(xy=>xy.join(' ')).join(' L');
 return `<svg class="jv-plan" viewBox="0 0 618 236" aria-label="${s.scheme}" role="img">
   <g stroke="currentColor" fill="none" opacity=".58" stroke-width="1.35">${art}</g>
   <path d="${route}" stroke="currentColor" fill="none" stroke-dasharray="5 5"/>
   <path data-path d="${route}" pathLength="1" fill="none" stroke-dasharray="1" stroke="var(--jv-accent)" stroke-width="4"/>
   ${dots.map(([x,y],i)=>`<g data-waypoint transform="translate(${x} ${y})"><circle r="14" fill="var(--paper)" stroke="currentColor"/><text text-anchor="middle" y="6" fill="currentColor" font-size="17">${i+1}</text></g>`).join('')}
   <circle data-track r="21" fill="none" stroke="var(--jv-accent)" stroke-width="4"/>
 </svg>`;
}
