// The same pre-merge geometry drives the paper plan and the lit cutaway.
// Project the horizontal faces below the cutting plane. Do not ship the permit PDF.
export function trace(g,perimeter,jj,room){
 const items=[],num=n=>Math.round(n*1000)/1000,pair=(x,y)=>num(x)+','+num(y);
 for(const key of ['skin','walls','pass','cold','glass','loose','mill','signs','cap','booths','stools']){
  g[key].updateMatrixWorld(true);
  g[key].traverse(o=>{
   if(!o.isMesh)return;
   const m=o.matrixWorld.elements,box=o.geometry.type==='BoxGeometry';
   const [x,y,z]=m.slice(12,15),geo=o.geometry.parameters;
   const tall=box?Math.abs(m[5]):geo.height;
   if(!tall||y-tall/2>=4.5||y+tall/2<.54&&key!=='glass')return;
   const level=y+tall/2;
   if(!box){
    if(o.geometry.type!=='CylinderGeometry'||geo.radiusBottom<.15)return;
    const a=geo.radiusBottom;
    items.push([level,`<ellipse cx="${num(x)}" cy="${num(z)}" rx="${num(a*Math.hypot(m[0],m[8]))}" ry="${num(a*Math.hypot(m[2],m[10]))}"/>`]);return
   }
   const w=Math.hypot(m[0],m[2]),d=Math.hypot(m[8],m[10]);
   if(w*d<.099&&key!=='glass'||Math.min(w,d)<.053&&key!=='glass')return;
   const wall=tall>=4.45&&Math.min(w,d)<.75;
   const fill=key==='glass'?'#b5c9c1':wall?'#203e37':['booths','stools','loose'].includes(key)?(tall>1.45?'#aabcd0':'#ebeadc'):
      key==='cap'?'#a28356':key==='cold'?'#d7dfd9':w*d>1?'#fffef6':'#d7dfd9';
   const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>pair(x+(a*m[0]+b*m[8])/2,z+(a*m[2]+b*m[10])/2));
   items.push([level,`<polygon fill="${fill}" points="${points.join(' ')}"/>`])
  })
 }
 const footprint=perimeter.map(([x,z])=>pair(x,z)).join(' ');
 const bits=items.sort(([a],[b])=>a-b).map(([,v])=>v).join('');
 if(room){
  const [w,d]=room.size;
  return `<defs><pattern id="tile-drawing" patternUnits="userSpaceOnUse" width="2" height="2">
   <rect width="2" height="2" fill="#fffaf1"/><path d="M0 2V0H2" stroke="#96948b" stroke-width=".045" fill="none"/>
   </pattern></defs><g stroke="#263f39" stroke-width=".067" fill="#fffaf2" stroke-linejoin="round">
    <polygon points="${footprint}" fill="url(#tile-drawing)" stroke-width=".18"/>${bits}
    <g fill="none" stroke="${room.accent}">
     <path d="M0 -1.05H${w}M-1.05 0V${d} M0 -1.64V-.5M${w} -1.64V-.5M-1.64 0H-.5M-1.64 ${d}H-.5"/>
     <path stroke-dasharray=".94 .24 .1 .24" stroke-width=".055" d="${room.guides}"/>
     <path d="${room.line}" stroke-width=".27"/>
    </g></g>`
 }
 const [a,b,y,dim]=jj?[20.84,41.17,9.58,'20′ 4″']:[9+8/12,31+7/12,14.54,'21′ 11″'];
 const dy=jj?y-1.42:y-1.13,accent=jj?'#a72b38':'#256b4b';
 const seats=jj?'M41.17 21.22V9.72H21':'M9.85 7.29V14.35H31.58';
 const bays=jj?'M0 -1.4H62.5M-1.2 0V37M0 -2.2V-.6M62.5 -2.2V-.6M-2 0H-.5M-2 37H-.5':
 'M5 -1.4H36.08M-1.2 5V32.39M5 -2.2V-.6M36.08 -2.2V-.6M-2 5H-.5M-2 32.39H-.5';
 const lines=jj?'M41.17 -2V38.6M-2 9.72H64.5M-2 21.22H64.5':'M9.67 -2V44M-2 14.54H37.5M-2 28.87H37.5';
 return `<defs><pattern id="deck-${jj?'jj':'pp'}" patternUnits="userSpaceOnUse" width="2" height="2">
    <rect width="2" height="2" fill="#fbf8ef"/><path d="M0 2V0H2" stroke="#8e9488" stroke-width=".049" fill="none"/>
   </pattern></defs>
   <g stroke="#43594c" stroke-width=".072" fill="#faf9ee" stroke-linejoin="round">
    <path d="${bays}" fill="none"/>
    <polygon points="${footprint}" fill="url(#deck-${jj?'jj':'pp'})" stroke-width=".19"/>
    ${bits}
    <g stroke="${accent}" fill="none">
     <path stroke-dasharray="1 .25 .1 .25" stroke-width=".046" d="${lines}"/>
     <path d="${seats}" stroke-width=".29"/>
     <path d="M${a} ${y}V${dy-.48}m-.4 .88 .8 -.8M${b} ${y}V${dy-.48}m-.4 .88 .8 -.8M${a} ${dy}H${b}"/>
    </g>
    <text x="${(a+b)/2}" y="${dy-.17}" fill="${accent}" stroke="#fcf9ee" paint-order="stroke" stroke-width=".24" font-size="1.01" font-family="monospace" text-anchor="middle">${dim}</text>
   </g>`
}
