import {each} from './fitout-kit.js';
const half=Math.PI/2;
// Windsor • construction A101, equipment A102, RCP A104, elevations A300,
// counter sections A530. Datum = NW inside face. Imperial feet, not pixels.
export function windsor(k){
 const {g,m,b,c,place,partition:wall,windowBay:windows,run,floor,shadow,railing,table,chair,booth,cabinet,shelf,wells,guard,pos,sink,track,conduit,label,print,surface}=k;
 const {black,iron,dark,metal,alum,red,leather,wall:plaster,bone,light,chrome,glass,maple,oak,tile,ivory,shine,quartz}=m;
 const W=62.5,D=37, back=21.22, end=41.17, front=9.72;
 const length=11.5,depth=40.25/12,top=34/12,left=end-depth;
 floor([[0,0],[W,0],[W,D],[0,D]]);
 // The service study is schematic below slab.
 conduit([[0,-1.4,29],[13,-1.4,29],[18,-1.4,24],[32,-1.4,24]]);
 for(const x of [15,21,27,31])conduit([[x,-1.4,24],[x,-1.4,20],[x,.08,20]],.098);
 // West washrooms, central passage and office. Open the south cut face.
 for(const r of [[0,0,0,28],[0,31.65,0,D],[0,0,32,0],[58.5,0,W,0],[0,D,W,D],[W,0,W,3.9],[W,30,W,D]])wall(...r,3.7,plaster,.48,g.skin);
 windows(32,0,58.5,0,6);windows(W,4,W,7.35,1,true);windows(W,7.35,W,20.4,4);windows(W,20.4,W,26.6,2,true);windows(W,26.6,W,30,1);
 for(const x of [15.6,32.1,39.4,58.45])b(g.skin,plaster,x,2.8,.03,.58,5.6,.62);
 for(const r of [[7.55,0,7.55,5.7],[0,5.7,1.5,5.7],[4.2,5.7,8.15,5.7],[11.15,5.7,14.95,5.7],[14.95,0,14.95,5.7],[0,9.54,.7,9.54],[4.25,9.54,14.2,9.54],[8.78,9.54,8.78,23.07],[0,18.58,8.78,18.58],[.1,23.12,3.2,23.12],[6.4,23.12,8.78,23.12],[14.2,9.54,14.2,14.73],[14.2,17.65,14.2,back],[9.05,29.4,37.44,29.4],[40.72,29.4,40.72,D]])wall(...r,5.33,plaster);
 for(const [x,z] of [[2,1.27],[9.4,1.27],[7.42,10.95]]){cabinet(g.walls,x,z,1.85,1.75,2.46,bone,bone);sink(g.walls,x,z,1,1.25,2.51)}
 for(const [x,z] of [[5.68,1.5],[12.6,1.5],[7.15,15.8]]){
   c(g.walls,bone,x,1,z,.72,.94,.78).scale.z=1.29;b(g.walls,bone,x,1.43,z-.81,1.3,2.23,.45)
 }
 table(g.walls,5.42,20.99,5.77,2.33,2.49,oak);chair(g.walls,3.7,20.89,-half);
 // Two adjacent insulated boxes. Doors both face the service corridor.
 for(const r of [[27.53,21.75,40.32,21.75],[27.53,28.85,40.32,28.85],[40.32,21.75,40.32,28.85],[35.82,21.75,35.82,28.85],[27.53,21.75,27.53,28.85]])wall(...r,5.44,shine,.29,g.cold);
 for(const x of [27.53,35.82]){
   b(g.cold,iron,x-.19,2.64,24.37,.08,5.28,3.15);
   b(g.cold,metal,x-.24,2.6,24.37,.07,5.08,2.95);
   b(g.cold,iron,x-.37,2.7,25.34,.12,.85,.11);
 }
 for(const z of [22.7,27.91]){shelf(g.cold,31.7,z,7.42,1.4,4.2);shelf(g.cold,38,z,3.64,1.2,4.2)}
 shelf(g.cold,39.37,25.3,3.4,1.32,4.3,half);
 cabinet(g.cold,14.12,28.16,9.67,1.92,3,shine,metal,Math.PI);sink(g.cold,14.22,28.1,3,1.55,3.08,Math.PI);
 c(g.cold,alum,3.44,3,35.22,1.25,6);c(g.cold,metal,3.44,6.07,35.22,1.27,.17);
 for(const r of [[15,back,40.9,back],[20.98,front,37.65,front],[end,front,end,back]])railing(g.steel,...r,r[1]===back?9.7:2.77);
 // 16′ 8″ low wall. Service side of the line faces the guest aisle to the north.
 wall(14.2,back,end,back,9.95,tile,.36,g.pass);
 wall(21,front,37+8/12,front,2.93,black,.39,g.pass);
 b(g.pass,chrome,29.33,3.01,front,16.71,.105,.56);
 cabinet(g.pass,29.36,11.31,14.27,2.56,3,shine,metal);
 wells(g.pass,29.74,11.26,12.12,13,true);
 guard(g.pass,29.32,9.86,14.31,1.92);
 each(8,i=>b(g.pass,iron,22.4+i*1.93,1.52,front-.214,.04,2.81,.032));
 b(g.pass,red,21.57,1.46,front-.233,1.12,2.85,.055);
 // Shelves, oven/proofer, bread rack, prep sink and worktable against the tile.
 cabinet(g.pass,19.67,19.45,10.1,2.63,3,shine,metal,Math.PI);sink(g.pass,15.72,19.35,1,1.55,3.08,Math.PI);
 cabinet(g.pass,35.16,19.42,3.15,2.65,3,shine,metal,Math.PI);
 for(const h of [4.6,6.2])b(g.pass,metal,19.38,h,20.29,8.95,.115,1.42);
 for(const [x,w,h] of [[27.38,2.21,5.88],[30.18,2.91,5.98]]){
   const o=place(g.pass,x,19.22,Math.PI);
   b(o,shine,0,h/2,0,w,h,3.1);
   for(const u of [1.66,4.25]){
     b(o,black,0,u,1.56,w-.13,2.31,.13);b(o,m.cool,-.06,u,1.64,w-.55,1.79,.05);
     each(4,i=>b(o,metal,-.06,u-.66+i*.4,1.686,w-.62,.028,.044));
     b(o,chrome,w/2-.19,u,1.75,.09,1.67,.15)
   }
 }
 shelf(g.pass,25.37,19.29,1.58,2.72,5.48,0,false);
 shelf(g.pass,32.67,19.28,1.71,2.72,5.55,0,false);
 // A530 • 3505 × 1022 × 864 mm, 1295 mm centre bay. Mirrored three-tier chip racks.
 const mid=front+length/2,ox=end-depth/2;
 const unit=place(g.mill,ox,mid,half);
 b(unit,dark,0,1.42,0,length-.04,2.76,depth-.18);
 b(unit,quartz,0,top-.068,0,length,.14,depth);
 const chilled=4.25,side=(length-chilled)/2;
 const snacks=[red,m.amber,m.sage,bone];
 for(const s of [-1,1]){
   const a=s*(chilled+side)/2;
   b(unit,metal,s*1.03,1.45,depth/2-.051,2.06,2.58,.13);
   b(unit,iron,s*1.03,1.45,depth/2+.024,1.9,2.31,.042);
   b(unit,metal,s*.205,1.79,depth/2+.118,.072,1.26,.121);
   for(const row of [0,1]){
    for(let i=0;i<5;i++){
     const y=.47+row*1.06,x=s*(.35+i*.333);
     c(unit,row?m.sage:red,x,y+.29,depth/2+.062,.113,.51);
     c(unit,chrome,x,y+.583,depth/2+.062,.059,.104);
    }
    b(unit,metal,s*1.03,.43+row*1.06,depth/2+.09,1.9,.072,.1);
   }
   b(unit,glass,s*1.03,1.45,depth/2+.202,1.83,2.31,.03);
   each(3,j=>{
    const y=.35+.797*j;
    b(unit,black,a,y,depth/2-.01,side-.056,.106,.38);
    b(unit,light,a,y+.74,depth/2+.025,side-.2,.04,.036);
    each(6,i=>{
      const x=a+(i-2.5)*.565;
      b(unit,snacks[(i+j)%4],x,y+.345,depth/2+.01,.474,.53,.184).rotation.x=-.14;
      b(unit,chrome,x,y+.415,depth/2+.124,.32,.085,.027)
    });
    b(unit,iron,a,y+.14,depth/2+.19,side-.11,.131,.06)
   });
   pos(unit,s*1.04,-.11,top+.02,Math.PI);
   for(const r of [-1,1])c(unit,iron,s*2.85,top+.02,r*.49,.29,.042);
 }
 shadow(ox,mid,depth,length);
 // Fascia wraps the till and the make line. Keep the light strips when the shell lifts.
 const redY=7.5,wide=20+4/12;
 const rail=(x,z,w,d)=>{
   b(g.band,red,x,redY+1.94,z,w,3.88,d);
   b(g.band,red,x,redY-.01,z,w+.04,.085,d+.04);
   const n=Math.floor(w/1.4);
   each(n+1,i=>b(g.rig,alum,x+(i/n-.5)*(w-.24),redY+1.91,z-d/2+.14,.106,3.65,.098));
   for(const h of [redY+.13,redY+3.72])b(g.rig,metal,x,h,z,w-.12,.095,d-.21);
 };
 rail(end-wide/2,11.11,wide,2.97);rail(39.62,16.918,3.1,8.53);
 each(6,i=>b(g.rig,alum,40.96,9.42,12.92+1.53*i,.084,3.77,.099));
 each(3,i=>{b(g.rig,light,25.62+i*5.55,7.416,10.25+i*.82,7.31,.065,.11);
   b(g.rig,light,38.62+i*.88,7.41,16.52,.088,.062,7.68)});
 b(g.band,black,41.23,9.56,15.47,.19,3.74,10.23);
 surface(g.band,print('jv-print-jj-menu'),41.35,9.57,15.47,10.04,3.55,half);
 // Booth bay, twenty loose chairs and ten freestanding tables from A102.
 for(const x of [30.6,39.02]){
   table(g.loose,x,2.04,2,4);
   for(const s of (x>35?[-1]:[-1,1]))for(const z of [1.09,2.98])chair(g.loose,x+s*1.78,z,half*s)
 }
 for(const x of [41.9,47.22,52.56])booth(g.loose,x,2.02,3.47,3.98);
 for(const x of [44.57,49.9,55.24])table(g.loose,x,2.02,2,4);
 // Single booth at the end of the run.
 b(g.loose,oak,57.11,1.9,2,.24,3.8,4);b(g.loose,leather,56.36,1.48,2,1.49,.27,4);b(g.loose,leather,56.94,2.49,2,.31,2.45,4);
 for(const x of [51.77,57.95]){
   table(g.loose,x,28.59,2,4);
   for(const s of [-1,1])for(const z of [27.64,29.54])chair(g.loose,x+s*1.81,z,half*s)
 }
 for(const x of [45.68,51.79,57.95]){
   table(g.loose,x,35.86,2,2);
   for(const s of [-1,1])chair(g.loose,x+s*1.81,35.86,half*s)
 }
 cabinet(g.mill,23.34,1.77,5,3.3,2.9,black,bone);
 b(g.mill,iron,22.39,4.29,1.6,2.82,2.88,2.14);
 b(g.mill,metal,23.31,4.28,1.58,.12,2.85,2.1);
 b(g.mill,metal,21.49,4.28,1.58,.12,2.85,2.1);
 b(g.mill,iron,22.39,3.12,2.96,2.83,.14,.72);
 b(g.mill,red,22.39,5.24,2.73,2.8,.72,.14);
 each(6,i=>b(g.mill,metal,21.28+i*.436,4.22,2.81,.19,.46,.25));
 cabinet(g.mill,60.4,1.15,3.67,1.92,3,black,bone);
 // A102. The pickup shelves face across the room from the end of the
 // washroom wall. Keep the route between the fountain and the wrap station open.
 wall(15.31,0,15.31,5.76,8.5,plaster,.41,g.signs);
 for(const y of [.2,1.65,3.1,4.55])b(g.signs,metal,16.03,y,2.76,1.16,.102,4.6);
 for(const z of [.49,5.02])b(g.signs,black,15.59,2.77,z,.08,5.33,.095);
 surface(g.signs,label('P I C K U P','#191b19','#ffffff'),16.641,5.22,2.76,4.62,.99,half);
 cabinet(g.pass,19.75,11.33,2.78,3.21,2.95,red,quartz);
 cabinet(g.pass,22.44,11.33,2.54,3.21,3,black,quartz);
 b(g.pass,metal,19.8,3.06,11.11,2.38,.017,1.47);
 // The large red wall graphic sits to the left of the tills on the
 // tiled return in front of the walk-ins, as in A300 and the opening film.
 wall(40.99,21.22,40.99,29.4,11.52,k.canvasMat(512,688,(ctx,w,h)=>{
  ctx.fillStyle='#111215';ctx.fillRect(0,0,w,h);
  const u=w/16,v=h/46;
  ctx.strokeStyle='#84827d';ctx.lineWidth=1;
  each(46,i=>each(17,j=>ctx.strokeRect(j*u-i%2*u/2,i*v,u,v)));
  ctx.fillStyle='#cf0b20';
  for(const x of [30,272]){
   ctx.beginPath();ctx.moveTo(x+36,24);ctx.lineTo(x+205,24);ctx.lineTo(x+205,478);
   ctx.bezierCurveTo(x+205,635,x+125,668,x+5,647);
   ctx.lineTo(x+5,539);ctx.quadraticCurveTo(x+94,545,x+94,478);
   ctx.lineTo(x+94,139);ctx.lineTo(x+36,139);ctx.fill()
  }
 }),.31,g.signs);
 // Low tile wainscot below the high south wall.
 wall(41,36.88,62.5,36.88,4.5,tile,.16,g.signs);
 for(const x of [26.45,34.08]){
   const o=place(g.pass,x,10.5,Math.PI);
   b(o,iron,0,4.96,0,.09,1.06,.089);
   const panel=place(o,0,0,0,5.59);panel.rotation.x=-.15;
   b(panel,black,0,0,0,1.26,.88,.132);
   b(panel,m.cool,0,0,.072,1.15,.76,.035);
   for(let j=0;j<5;j++)b(panel,bone,0,j*.115-.22,.091,.89,.044,.014)
 }
 // Tray runners on the rack beside the oven.
 each(13,i=>b(g.pass,metal,32.67,.74+i*.368,19.28,1.56,.038,2.51));
 for(const x of [30.18,27.38])for(let j=0;j<5;j++)
   b(g.pass,black,x-.27+j*.137,5.6,17.654,.067,.148,.09);
 // A104 linear strips and the downlights at the outer edge.
 each(6,i=>c(g.band,light,22.33+i*3.43,7.415,9.97,.095,.052));
 each(3,i=>c(g.band,light,40.74,7.415,13.83+i*3.04,.095,.052));
 track(22,7.48,58,7.48,15,12.5);track(60,8,60,26,9,12.5);track(42,32.35,61,32.35,8,12.5);
 for(const x of [30.6,39.02,44.57,49.9,55.24]){
   c(g.lights,black,x,10.25,2.02,.032,5);c(g.lights,iron,x,7.62,2.02,.51,.517,.13);
   c(g.lights,light,x,7.35,2.02,.441,.04)
 }
 // A200 / A220 street elevation. The facade lifts off for interior views.
 // The vertical datum is the finished floor. 10' glazing, 12'4" awning,
 // 24'1½" × 4' sign panel, 27'10" parapet. Window disc and blade from site.
 const face=g.canopy,midZ=17,topSign=27+10/12;
 b(face,m.brickBand,W,12.93,midZ,.76,5.86,37);
 b(face,black,W,(topSign+15.86)/2,midZ,.84,topSign-15.86,37);
 for(const [z,w] of [[1.32,5.32],[32.8,5.6]]){
   b(face,m.masonry,W+.04,5,z,.91,10,w);
   b(face,m.masonry,W+.29,12.9,z,.51,5.82,w);
   b(face,m.masonry,W+.18,21.69,z,.68,11.5,w);
   b(face,iron,W+.58,8.38,z,.28,2.96,.63);
   b(face,light,W+.74,8.38,z,.23,2.51,.46)
 }
 for(const y of [15.64,27.25,27.64,topSign])b(face,alum,W+.3,y,17,1.23,.22,37.25);
 for(let i=0;i<79;i++)b(face,iron,W+.42,21.6,4.12+i*.33,.085,11.37,.049);
 // Pitched ribbed red canopy and its shallow return.
 const roof=place(face,W+2.01,midZ,0,10.99);roof.rotation.z=-.646;
 b(roof,red,0,0,0,4.19,.13,26.17);
 each(93,i=>b(roof,red,0,.087,-13.02+i*.283,4.17,.083,.049));
 b(face,red,W+3.68,9.57,midZ,.12,.344,26.17);
 b(face,red,W+.41,12.12,midZ,.36,.45,26.22);
 const sign=k.canvasMat(1536,256,(ctx,w,h)=>{
   ctx.fillStyle='#c4bfb4';ctx.fillRect(0,0,w,h);
   ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='900 240px Georgia';
   ctx.fillStyle='#d50b1d';ctx.fillText('JJ',144,120,260);
   ctx.font='900 145px Georgia';ctx.fillStyle='#ffffff';ctx.fillText('JIMMY JOHN’S',900,92,1184);
   ctx.font='bold 71px Georgia';ctx.fillText('S A N D W I C H E S',900,205,844);
   ctx.fillStyle='#ce1327';for(const x of [403,1397])ctx.fillText('★',x,203)
 });
 sign.emissive.set(0xfff3dd);sign.emissiveMap=sign.map;sign.emissiveIntensity=.47;
 b(face,iron,W+.56,21.16,midZ,.45,4.04,24.16);
 surface(face,sign,W+.806,21.16,midZ,24.125,4,half);
 const badge=k.canvasMat(384,384,(ctx,w,h)=>{
   ctx.translate(w/2,h/2);
   for(const [r,color] of [[190,'#fffaf3'],[180,'#282320'],[132,'#fffef5']]){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()
   }
   ctx.font='900 188px Georgia';ctx.fillStyle='#ce121f';ctx.textAlign='center';
   ctx.fillText('JJ',0,54,168);ctx.fillStyle='#ffffff';ctx.font='bold 29px Georgia';
   for(const [name,s] of [['JIMMY JOHN’S',1],['SANDWICHES',-1]])[...name].forEach((v,i)=>{
    ctx.save();ctx.rotate((i-name.length/2+.5)*.191*s);ctx.fillText(v,0,s>0?-145:166);ctx.restore()
   })
 });
 badge.transparent=true;badge.alphaTest=.4;
 badge.emissive.set(0xffeae0);badge.emissiveMap=badge.map;badge.emissiveIntensity=.38;
 surface(face,badge,W+.14,5.23,12,2.62,2.62,half);
 b(face,iron,W+.08,8.18,12,.09,3.58,.11);
 b(face,iron,W+1.74,10.56,1.47,3.61,.22,.26);
 c(face,black,W+2.79,10.54,1.47,1.54,.45,1.54,40).rotation.x=half;
 for(const s of [-1,1])surface(face,badge,W+2.79,10.54,1.47+s*.235,2.99,2.99,s===1?0:Math.PI);
 b(face,plaster,W+2.42,-.18,17,5.39,.35,37.2);
 for(const z of [5.42,17.96])b(face,iron,W+5.04,1.66,z,.12,3.32,.14);
 each(21,i=>b(face,iron,W+5.04,1.68,5.65+i*.6,.06,2.91,.06));
 for(const y of [.26,2.97,3.28])b(face,black,W+5.04,y,11.69,.1,.097,12.55);
}
