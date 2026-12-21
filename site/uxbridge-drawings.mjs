// Orthographic details share a projection. All dimensions are illustrative.
const pts = points => points.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join(' ');
const poly = (points,fill) => `<polygon points="${pts(points)}" fill="${fill}"/>`;
const edge = points => `<polyline points="${pts(points)}" fill="none"/>`;
const at = (x,y,z) => [x + .84*y, .36*x - .48*y - z];

function block(x,y,z,w,d,h,[front,end,top]) {
  const a=at(x,y,z), b=at(x+w,y,z), c=at(x+w,y+d,z);
  const A=at(x,y,z+h), B=at(x+w,y,z+h), C=at(x+w,y+d,z+h), D=at(x,y+d,z+h);
  return poly([a,b,B,A],front)+poly([b,c,C,B],end)+poly([A,B,C,D],top);
}
const label=(x,y,to,text,right=false)=>`<g class="ux-leader">
  <path d="M${x} ${y+8} H${to[0]}V${to[1]}"/><circle cx="${to[0]}" cy="${to[1]}" r="3.5"/>
  <text x="${x}" y="${y}" text-anchor="${right?'end':'start'}">${text}</text></g>`;
const metal=['#c6d1cf','#667f7a','#f7faf1'];
const board=['#e0ccac','#988567','#f8eace'];
const ink=['#263a34','#12211c','#465750'];

export function slabSection(){
  const rock=['url(#ux-aggregate)','#897960','#e6decb'];
  const bed=['url(#ux-earth)','#775737','#bf9460'];
  return `<svg class="ux-detail" viewBox="0 0 590 440" role="img" aria-label="A section through an opening in a concrete slab. The green pipe sits below the floor between two saw cuts.">
    <defs>
      <pattern id="ux-aggregate" width="23" height="16" patternUnits="userSpaceOnUse">
        <path fill="#beb6a6" d="M0 0h23v16H0z"/><path fill="#897e70" d="m1 3 4-1-1 3zm11 9 3-3 4 2-2 2zM7 14h1v1H7zM18 3h2v2h-2z"/><path fill="#f8eedc" d="m6 7 3-2 1 4zM0 12h2v2H0zM13 3h2v1h-2z"/>
      </pattern>
      <pattern id="ux-earth" width="14" height="14" patternUnits="userSpaceOnUse">
        <path fill="#987652" d="M0 0h14v14H0z"/><path stroke="#6b4d32" stroke-width=".9" d="m0 6 6-6M2 14 14 2m-6 9 2 2M0 0l2 2"/>
      </pattern>
      <linearGradient id="ux-pipe" x1="0" x2="0.5" y1="0" y2="1"><stop stop-color="#70cdab"/><stop offset=".39" stop-color="#3aa989"/><stop offset=".81" stop-color="#147361"/><stop offset="1" stop-color="#12443b"/></linearGradient>
    </defs>
    <g transform="translate(45 182)" stroke="#353f34" stroke-linejoin="round" stroke-width="1">
      ${block(0,0,-105,340,180,32,bed)}
      ${block(0,0,-73,114,180,73,rock)}
      <g class="ux-conduit" transform="translate(0 80)">
        <path d="M156 -1 307 -87c32-20 61 24 30 45L186 44Z" fill="url(#ux-pipe)"/>
        <ellipse cx="171" cy="22" rx="24" ry="28" transform="rotate(-27 171 22)" fill="#7bd8b3"/>
        <ellipse cx="171" cy="22" rx="19" ry="22.5" transform="rotate(-27 171 22)" fill="#103f35"/>
      </g>
      <g class="ux-patch">${block(114,0,-73,112,180,73,['url(#ux-aggregate)','#938267','#f5efdf'])}</g>
      ${block(226,0,-73,114,180,73,rock)}
      <g stroke="#fcfff1" stroke-width="1.9">${edge([at(114,0,0),at(114,180,0)])}${edge([at(226,0,0),at(226,180,0)])}</g>
    </g>
    ${label(18,60,[119,185],'Existing slab')}
    ${label(570,74,[386,197],'Saw cut',true)}
    ${label(569,400,[358,382],'Base',true)}
    <g class="ux-pipe-note">${label(20,356,[205,304],'Pipe run')}</g>
    <g class="ux-patch-note">${label(21,349,[217,252],'New concrete')}</g>
  </svg>`;
}

export function wallSection(){
  let studs='',tiles='',grain='';
  for(let j=0;j<5;j++){
    const x=j*62;
    studs+=block(x,0,0,8,20,150,metal);
    // Punched holes and folded edges on the exposed steel face.
    for(const h of [40,115]){
      const [cx,cy]=at(x+4,0,h);
      studs+=`<ellipse cx="${cx}" cy="${cy}" rx="1.8" ry="4" fill="#30453c" stroke="none"/>`;
    }
    studs+=edge([at(x+2,0,0),at(x+2,0,150)]);
  }
  for(let j=0;j<7;j++)for(let i=0;i<6+(j%2);i++){
    const x=Math.max(0,(i-j%2*.5)*42.67),end=Math.min(256,(i+1-j%2*.5)*42.67);
    tiles+=block(x+.65,-14,j*22+1,end-x-1.25,4,20.7,ink);
    if((i+2*j)%4===0)tiles+=`<g stroke="#98b3a7" stroke-width=".9">${edge([at(x+3,-14,j*22+18),at(end-3,-14,j*22+18)])}</g>`;
  }
  for(let i=1;i<8;i++)grain+=edge([at(1,i*4-12,165),at(75,i*4-12+Math.sin(i)*2,165),at(163,i*4-12-Math.cos(i)*2,165),at(253,i*4-12,165)]);
  return `<svg class="ux-detail" viewBox="0 0 604 452" role="img" aria-label="Exploded view of the low wall. Steel studs support a backing board, staggered dark tiles and a timber cap.">
    <g transform="translate(187 277)" stroke-linejoin="round" stroke-width=".95" stroke="#213b32">
      <g class="ux-guides" fill="none" stroke-dasharray="4 4" stroke="#779680">
      ${[1,254].map(x=>edge([at(x,-155,0),at(x,0,0)])+edge([at(x,-155,154),at(x,0,154),at(x,0,226)])).join('')}</g>
      ${studs}${block(0,0,0,256,21,7,metal)}${block(0,0,146,256,21,8,metal)}
      <g class="ux-board">${block(0,-9,0,256,8,154,board)}</g>
      <g class="ux-tiles">${tiles}</g>
      <g class="ux-cap">${block(-4,-16,154,264,41,11,['#cc9053','#8e522c','#edb775'])}<g stroke-width=".7" stroke="#a26d3c">${grain}</g></g>
    </g>
    <g class="ux-guides">
      ${label(19,40,[230,65],'Timber cap')}
      ${label(586,157,[437,253],'Steel studs',true)}
      ${label(589,404,[381,328],'Backing',true)}
      ${label(19,415,[142,325],'Glazed tile')}
    </g></svg>`;
}
