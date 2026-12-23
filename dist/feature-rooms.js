// Coordinates use feet. North is the back of the shop. The drawing, detail
// cameras and immersive walk are three views of these same assemblies.
import * as T from './assets/vendor/three-170.js';
import {piece,mat,half,pi} from './counter-kit.js';
import {each} from './fitout-kit.js';
import {strips,finCount,lengths} from './brampton-plan.js';
const mix=(a,b,t)=>a+(b-a)*t;
const ramp=(a,b,x)=>{const f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f)};
export function fitFeature(k,id,W,D,{articulated,pantry,walls,skin,panel,slats,hot,cold,wheel}){
 const {b,c,m,g,place,windowBay:glass,shadow,table,cabinet,wells,pos,sink,track,print,surface,canvasMat}=k;
 const {iron,black,dark,metal,alum,bone,light,shine,chrome,quartz,glass:clear}=m;
 const br=id==='brampton',brass=mat(0xc59756,{metalness:.36}),walnut=mat(0x73432b),cream=mat(0xf3e7d0);
 const cobalt=mat(0x425589),sage=mat(0x396b39),caramel=mat(0xb56c3a),jade=mat(0x006743,{roughness:.33}),fern=mat(0x185541),cushion=mat(0x54463d),ink=mat(0x211f21,{roughness:.49});
 const work=g.pass,decor=g.signs,trim=g.cap,roof=g.band;
 const glow=new T.MeshBasicMaterial({color:0xffebad}),plaster=mat(0xebe5d9);
 const floor=canvasMat(1024,2048,(ctx,w,h)=>{
  ctx.translate(0,h);ctx.scale(w/W,-h/D);ctx.fillStyle='#867e72';ctx.fillRect(0,0,W,D);
  for(let x=0;x<W;x+=1.95)for(let z=0;z<D;z+=1.95){
    const tone=(br&&z>27.25?67:80)+Math.sin(76*x+61*z)*2;
    ctx.fillStyle='hsl(34 13% '+tone+'%)';ctx.fillRect(x,z,1.934,1.934)
  }
  if(br){
   // Mosaic band turns from the entry past the counter.
   ctx.save();ctx.beginPath();ctx.moveTo(0,60.1);ctx.lineTo(4.7,60.1);ctx.lineTo(4.7,55.1);ctx.lineTo(12.35,55.1);ctx.lineTo(12.35,40.4);ctx.lineTo(19.1,40.4);ctx.lineTo(19.1,37.37);ctx.lineTo(0,37.37);ctx.lineTo(0,40.4);ctx.lineTo(9.35,40.4);ctx.lineTo(9.35,52.1);ctx.lineTo(0,52.1);ctx.closePath();ctx.clip();
   for(let i=0;i<77;i++)for(let j=0;j<96;j++){
    const cell=(i%6===3||j%6===3)?2:((i+j)%2?1:0);
    ctx.fillStyle=['#302e2b','#f6eedf','#dbcfb5'][cell];ctx.fillRect(i/4,37+j/4,.24,.24)
   }
   ctx.restore()
  }else{
   ctx.fillStyle='#635e54';ctx.fillRect(6.1,2,3.3,40);ctx.fillRect(9.32,30.27,12.7,2.6)
  }
 });
 k.floor([[0,0],[W,0],[W,D],[0,D]],floor);
 const deck=place(g.canopy,0,0);
 b(deck,new T.MeshBasicMaterial({color:0x262529}),W/2,br?12.15:10.35,D/2,W,.12,D);
 for(const x of [0,W])b(deck,plaster,x,5.9,D/2,.1,12.1,D);
 b(deck,plaster,W/2,5.9,0,W,12.1,.1);
 skin([0,0,0,D],[0,0,W,0],[W,0,W,D]);
 function pendant(x,z,drop,r,top=10){
   const y=top-drop;
   const lamp=articulated(place(roof,0,0),(o,p)=>{o.visible=p.key!=='order'&&(p.key!=='ceiling'||x>13)});
   c(lamp,brass,x,y+drop*.5,z,.023,drop);c(lamp,brass,x,y+r,z,r*.23,.2);
   piece(lamp,new T.SphereGeometry(r,18,14),light,x,y,z);
   c(lamp,brass,x,y-r*.73,z,r*.73,.04)
 }
 function chair(x,z,a,blue=true){
   const o=place(g.stools,x,z,a);
   for(const i of [-1,1])for(const j of [-1,1]){
     const l=b(o,ink,.52*i,.77,.49*j,.085,1.54,.083);l.rotation.x=-.078*j;l.rotation.z=.062*i;
     c(o,brass,i*.569,.11,j*.547,.063,.22)
   }
   if(blue){
    c(o,cream,0,1.57,0,.742,.26,.764,22);
    const shell=new T.CylinderGeometry(.877,.739,1.067,24,1,true,.53*pi,.94*pi);
    piece(o,shell,cobalt,0,2.307,0);
    piece(o,new T.CylinderGeometry(.846,.706,1.06,24,1,true,1.47*pi,-.94*pi),cream,0,2.304,0);
    const rim=piece(o,new T.TorusGeometry(.865,.032,6,26,.94*pi),brass,0,2.838,0);
    rim.rotation.x=-half;rim.rotation.z=.03*pi
   }else{
    b(o,ink,0,1.55,0,1.42,.21,1.47);b(o,ink,0,2.49,-.71,1.42,1.23,.11).rotation.x=-.09
   }
   shadow(x,z,1.33,1.33,.41,true)
 }
 function plate(x,z,t=0,parent=g.loose){
  const o=place(parent,x,z,t,2.607);
  c(o,bone,0,0,0,.36,.05,.42,20);c(o,cream,0,.045,0,.33,.039);
  b(o,sage,0,.096,0,.46,.061,.7).rotation.z=.026;
  c(o,clear,.42,.21,-.46,.11,.4,.132,12);c(o,chrome,.42,.037,-.46,.121,.032);
  for(const f of [-1,1])b(o,metal,f*.511,.024,.05,.034,.036,.66)
 }
 // A small camera rig with stable eye height and smooth turns. It is kept
 // inside the aisle even with a narrow viewport or a manual look around.
 function dolly(eye,p,keys){
   const n=keys.length-1,u=Math.max(0,Math.min(n,(p.walk??.5)*n));
   const i=Math.min(n-1,Math.floor(u)),f=u-i,from=keys[i],to=keys[i+1];
   // Catmull–Rom tangents remove abrupt changes at the turn.
   const prev=keys[Math.max(0,i-1)],next=keys[Math.min(n,i+2)];
   const [x,z,tx,tz,ty]=from.map((v,j)=>{
     const a=(to[j]-prev[j])*.5,b=(next[j]-v)*.5;
     return mix(v,to[j],f*f*(3-2*f))+f*(1-f)*(a*(1-f)-b*f)
   });
   eye.position.set(x,5.09,z);eye.lookAt(tx,ty,tz);
   eye.rotateY(p.angle);eye.rotateX(p.tilt)
 }
 function setFrame(p,plan){
  const key=p.key,inside=key==='walk',all=key==='room'||plan;
  const isolateDetail=br?['order','kitchen','ceiling','dining'].includes(key):['dining','order','light','line'].includes(key);
  g.base.visible=g.slab.visible=!isolateDetail;
  g.canopy.visible=inside;g.glass.visible=inside||all;
  g.lights.visible=!plan&&(inside||key==='room');
  if(inside){
   g.skin.visible=true;g.skin.scale.y=1;g.pass.visible=g.cap.visible=g.mill.visible=g.signs.visible=g.booths.visible=g.stools.visible=g.loose.visible=true;
   g.walls.visible=g.band.visible=true;g.rig.visible=br;g.glass.scale.y=1;return
  }
  if(plan){g.band.visible=g.rig.visible=false;return}
  if(key==='room'){g.skin.scale.y*=.65;g.glass.scale.y*=.62;return}
  g.skin.visible=false;g.glass.visible=false;
  if(key==='order'){
   g.band.visible=br;g.walls.visible=false;g.signs.visible=true;g.mill.visible=false;
   g.loose.visible=g.booths.visible=g.stools.visible=false
  }
  if(key==='ceiling'){g.band.visible=true;g.walls.visible=false;g.rig.visible=false;g.mill.visible=false;g.stools.visible=g.loose.visible=g.booths.visible=false;g.cold.visible=false}
  if(key==='dining'){g.stools.visible=br;g.pass.visible=false;g.mill.visible=false;g.cold.visible=false;g.band.visible=false;g.walls.visible=false}
  if(key==='line'){g.band.visible=false;g.walls.visible=false;g.mill.visible=true;g.cold.visible=true;g.stools.visible=false}
  if(key==='kitchen'){g.walls.visible=false;g.rig.visible=true;g.pass.visible=g.booths.visible=g.loose.visible=g.stools.visible=false;g.band.visible=g.cap.visible=false;g.signs.visible=true}
  if(key==='light'){g.cold.visible=false;g.pass.visible=false;g.mill.visible=false;g.cap.visible=false;g.loose.visible=true;g.stools.visible=true;g.booths.visible=true}
 }
 k.frame=setFrame;

 // Keep build elements in their own layers for the scroll and inspection views.
 // Only the floor belonging to the detail is visible in a section.
 const sections=br?{kitchen:[0,0,W,27.7],dining:[0,40.77,W,D]}:
   {dining:[0,.33,5.35,31.6],order:[10.99,22.68,21.98,30.68],line:[0,.32,W,30.68],light:[.1,31.85,6.85,41.24]};
 for(const [key,[l,t,r,d]] of Object.entries(sections)){
   const o=articulated(place(g.signs,0,0),(group,p)=>{group.visible=p.key===key;group.position.y=-1.1*p.spread});
   const shape=[[l,t],[r,t],[r,d],[l,d]];
   k.slab(o,shape,-.33,.24,m.trim);
   k.slab(o,shape,-.09,.09,floor,true)
 }
 const isolate=(group,...omit)=>articulated(place(group,0,0),(o,p)=>{o.visible=!omit.includes(p.key)});
 const gallery=(x,z,w,h,picture,a=half,y=4.8,parent=decor)=>{
  const o=panel(x,z,a,w,h,brass,picture,y,parent);
  b(o,glow,0,h/2,-.105,w+.052,h+.052,.02);return o
 };
 if(br){
  // I121. Door, washrooms, kitchen partitions and walk-ins.
  glass(1.1,D,4.32,D,1,true);glass(4.32,D,18.58,D,4);
  walls([[0,D,1.1,D],[18.58,D,W,D],[0,27.67,13.52,27.67],[16.62,27.67,W,27.67],
   [6.34,27.67,6.34,37.65],[6.34,37.65,3.74,37.65],[0,37.65,.42,37.65],
   [4.92,41.42,4.92,47.55],[0,47.55,4.92,47.55],[4.93,41.42,4.55,41.42],[0,41.42,1.4,41.42]]);
  for(const [x,z] of [[4.92,29.5],[1.38,46.1]]){
    b(g.walls,bone,x,.95,z,.69,1.9,1.57);c(g.walls,chrome,x+(x>3?-1:1),.75,z,.84,1.46,.77,20);
    c(g.walls,alum,x+(x>3?-1:1),1.486,z,.51,.018)
  }
  for(const [x,z] of [[5.3,36.4],[.98,44.2]]){
    b(g.walls,bone,x,2.67,z,1.56,.53,1.89);c(g.walls,alum,x,2.947,z,.61,.028)
  }
  for(const z of [3.18,9.22])cold(13.57,z,5.99,10.6,-half);
  cabinet(g.mill,1.42,8.49,11.47,2.36,3,shine,metal,half);
  sink(g.mill,1.49,9.47,3,1.51,3.06,half);
  sink(g.mill,1.4,14.82,1,1.49,3.05,half);
  b(g.mill,metal,1.41,2.98,14.89,2.15,.15,1.79);
  for(const z of [17.96,22.45])pantry(1.38,z,4.36,2.29,half);
  hot(12.01,14.3,0,6.76,3,true);hot(17.46,21.51,-half,6.95,3);
  cabinet(g.mill,17.48,13.94,2.4,2.28,3,metal,chrome,-half);
  sink(g.mill,17.34,13.94,1,1.46,3.06,-half);
  pantry(9.65,20.4,5,2.5);pantry(6.88,26.26,13.25,2.33,pi);pantry(17.72,26.19,2.09,2.09);
  for(const z of [3.3,15.67,21.44])b(g.mill,alum,5.14,.027,z,.58,.026,.58);
  b(g.mill,plaster,4.14,3.52,.06,8.04,7.04,.16);
  b(g.mill,metal,2.93,3.36,.24,3.41,6.72,.12);
  b(g.mill,black,3.97,3.24,.34,.15,.78,.12);
  for(const z of [6.27,12.23])b(g.mill,metal,5.19,.017,z,.9,.028,.9);
  const duct=place(g.lights,10.67,44.1);
  c(duct,black,0,11.06,0,.74,30,.74,24).rotation.x=half;
  each(12,i=>c(duct,iron,0,11.06,13.9-i*2.46,.766,.056,.766,24).rotation.x=half);
  track(11.92,38,11.92,59.1,9,10.4);track(7.87,38,7.87,59.1,8,10.4);
  // Plaid tile and soft blackout strips on the service opening.
  const bar=isolate(work,'ceiling','dining','kitchen');
  // Return at the bottom of the counter study conceals the underside of the millwork.
  const edge=isolate(work,'room','walk','plan','kitchen','ceiling','dining');
  b(edge,walnut,12.64,-.091,36.21,12.84,.18,.35);
  b(edge,plaster,12.64,.016,31.95,12.84,.067,8.66);
  const tilework=canvasMat(1024,768,(ctx,w,h)=>{
   ctx.fillStyle='#dad0c6';ctx.fillRect(0,0,w,h);
   each(18,i=>each(14,j=>{
    ctx.fillStyle=['#48557a','#75819c','#e2ca95','#faf5df','#6281ad','#f8f2db','#c69758'][(i%5+2*(j%4)+i*j%3)%7];
    ctx.fillRect(i*w/18,j*h/14,w/18-1.6,h/14-1.6)
   }))
  });
  for(const [x,w] of [[9.87,7.12],[17.85,2.42]])panel(x,27.87,0,w,9.84,bone,tilework,0,bar);
  b(bar,iron,15.03,8.38,27.89,3.24,2.95,.2);
  each(16,i=>b(bar,i%2?black:iron,13.52+.195*i,3.45,27.99,.171,6.9,.089));
  cabinet(bar,9.97,29.1,6.85,2.14,3,bone,quartz);
  sink(bar,7.75,29,1,1.48);
  b(bar,iron,10.83,.21,34.87,8.95,.42,2.28);
  b(bar,quartz,10.83,1.77,34.87,9.07,2.92,2.49);
  b(bar,cream,10.83,3.25,34.87,9.18,.15,2.57);
  surface(bar,print('finish-slab'),12.42,1.77,36.124,5.83,2.76);
  b(bar,glow,12.42,3.166,36.141,5.83,.06,.057);
  pos(bar,7.8,34.89,3.34,pi);shadow(10.83,34.89,9.48,2.64);
  const menu=isolate(trim,'kitchen','ceiling','dining');
  panel(9.83,28.4,0,6.21,3.49,black,print('finish-bhavani'),5.55,menu);
  cabinet(bar,17.83,29.19,2.18,2.15,6.44,iron,chrome);
  b(bar,black,17.83,3.32,30.34,2.21,6.41,.09);
  b(bar,light,17.83,6.18,30.41,2,.51,.06);
  for(let i=0;i<5;i++){
   b(bar,metal,17.83,.9+i*1.05,30.49,1.89,.083,.255);
   for(let j=0;j<6;j++){
    const x=17.08+j*.3;
    c(bar,[cobalt,sage,cream,caramel,brass,fern][(i*4+j)%6],x,1.31+i*1.05,30.43,.14,.69);
    c(bar,chrome,x,1.66+i*1.05,30.43,.099,.051)
   }
  }
  b(bar,clear,17.83,3.29,30.61,1.96,5.32,.055);
  // I300. Six recessed ribbons in a field of 33 walnut fins.
  const fins=isolate(roof,'ceiling');
  each(finCount,i=>{
    const x=6.46+i*.387;
    b(fins,walnut,x,9.93,32.27,.17,.85,9.22);
    b(fins,caramel,x,9.511,32.27,.17,.055,9.22)
  });
  strips.forEach((n,i)=>{
    const x=6.65+n*.387;
    const o=articulated(place(roof,x,32.24),(part,p)=>{
      part.visible=p.key!=='ceiling';part.scale.z=lengths[i]*(p.key==='order'?Math.max(.001,ramp(.07*i,.59+.07*i,p.detail??1)):1);
      part.position.z=36.73-4.49*part.scale.z
    });
    b(o,light,0,9.48,0,.165,.07,8.98)
  });
  b(deck,plaster,6.34,5.6,32.55,.31,11.26,9.88);
  b(deck,plaster,4.92,5.35,44.45,.31,10.74,6.05);
  b(deck,plaster,2.46,5.28,47.55,4.92,10.56,.31);
  const seating=isolate(decor,'order','kitchen');
  const bay=isolate(decor,'order','ceiling','kitchen');
  for(const z of [47.59,54.49])panel(2.86,z,0,5.74,4.48,plaster,null,0,bay);
  b(deck,plaster,.165,6.72,50.94,.14,11.49,9.58);
  b(deck,plaster,3.14,9.58,32.29,6.39,.24,10.6);
  b(deck,plaster,2.5,9.66,46.5,4.99,.26,14.3);
  const surround=panel(.22,51.04,half,6.91,9.61,walnut,null,0,bay);slats(surround,6.83,9.58,0,caramel);
  gallery(.55,51.04,5.43,4.67,print('finish-crest'),half,4.48,bay);
  // The 24 covers in the furniture plan split into groups of six, four and fourteen.
  function marble(x,z,w,d){
    table(g.loose,x,z,w,d,2.54,quartz);
    for(const v of w>4?[-1,1]:[0]){
      c(g.loose,brass,x+v*w/4,1.23,z,.174,2.42);
      c(g.loose,brass,x+v*w/4,.092,z,.89,.11,.89,22)
    }
    c(g.loose,clear,x,2.75,z,.117,.347,.148);c(g.loose,chrome,x,2.58,z,.153,.044)
  }
  marble(3.24,51.03,5.72,2.32);marble(7.14,44.53,3.69,2.35);
  for(const [xs,z] of [[[1.39,3.25,5.11],51.03],[[6.22,8.06],44.53]]){
    for(const x of xs){chair(x,z-1.96,0);chair(x,z+1.96,pi)}
  }
  pendant(3.41,51.08,3.17,.68,10.77);pendant(7.16,44.45,3.17,.54,10.77);
  b(g.booths,walnut,17.92,.72,50.47,1.97,1.44,17.93);
  b(g.booths,cushion,17.82,1.5,50.47,2.12,.26,17.92);
  b(g.booths,cushion,18.61,2.8,50.47,.39,2.75,17.94);
  shadow(17.85,50.46,2.31,17.95,.4,true);
  for(const [z,n] of [[44.51,3],[50.55,2],[56.53,2]]){
   marble(15.76,z,2.18,n*1.95);each(n,j=>chair(13.88,z+(j-(n-1)/2)*1.96,half))
  }
  const foliage=print('finish-planted');
  for(const z of [44.48,56.45]){
   const o=panel(18.89,z,-half,5.94,5.64,walnut,null,4.2,seating);
   slats(o,5.9,5.6,0,caramel);
   gallery(18.54,z,4.05,4.17,foliage,-half,4.78,seating)
  }
  const words=canvasMat(512,512,(ctx,w,h)=>{
   ctx.fillStyle='#e3daca';ctx.fillRect(0,0,w,h);ctx.fillStyle='#38312a';ctx.font='bold 44px Arial';ctx.textAlign='center';
   ['LOVELY','AUTHENTIC','FOODWORTHY','TASTY','SCRUMPTIOUS','AWESOME','FLAVOURFUL'].forEach((t,i)=>ctx.fillText(t,256,98+i*54))
  });
  panel(18.91,50.46,-half,6.05,5.68,plaster,words,4.19,seating);
  // I301. Two rows by eight bays. Seven of the bays contain hanging foliage.
  const garden=isolate(roof,'order');
  for(const x of [14.5,16.75,19])b(garden,caramel,x,10.09,50.48,.138,.54,18.08);
  each(9,i=>b(garden,caramel,16.75,10.09,41.48+i*2.25,4.55,.54,.14));
  const leaf=[mat(0x689032),mat(0x405d16),mat(0x9fa742),fern];
  for(const [j,list] of [[0,[0,1,4,6]],[1,[2,4,7]]])for(const i of list){
    const x=15.625+j*2.25,z=42.605+2.25*i;
    const p=articulated(place(roof,x,z),(o,pose)=>{
     o.visible=pose.key!=='order';o.position.y=pose.key==='ceiling'?2.19*(1-ramp(.06*i,.48+.06*i,pose.detail??1)):0
    });
    b(p,fern,0,10.18,0,2.05,.2,2.07);
    each(62,n=>{
     const u=n*.239+3.78*i,t=9.97+.21*Math.cos(1.25*u);
     const piece=b(p,leaf[n%4],.92*Math.sin(5.62*u),t,.98*Math.cos(2.75*u),.245,.72+.42*Math.sin(u),.063);
     piece.rotation.z=Math.cos(3.23*u)*.89;piece.rotation.y=u
    })
  }
  const globes=[[.3,1.58],[.6,3.87],[.53,5.68],[.25,7.59],[.78,8.27],[.7,10.37],[.64,12.17],[.39,14.43],[1.4,2.96],[1.75,6.06],[1.35,9.62],[1.28,14.75],[1.2,17.33],[1.76,16.54]];
  for(const [index,[u,v]] of globes.entries())pendant(14.5+2.25*u,41.48+v,2.14+(index%4)*.31,.211,10.08);
  k.walk=(eye,p)=>dolly(eye,p,[[9.35,58.55,3.2,50.24,4.48],[9.45,56.5,8.1,43.2,4.65],[10.22,54.83,16.87,45.1,6.55],[10.75,51.94,17.12,42.61,6.73],[10.87,48.58,13.27,34.35,5.83],[10.97,45.2,11.5,32.9,5.5],[10.82,41.58,11.16,30.18,5.14]]);
 }else{

  glass(0,D,9.84,D,3);glass(9.84,D,13.21,D,1,true);glass(13.21,D,W,D,3);
  for(const x of [4.5,9.19,17.92])track(x,2.4,x,40.2,13,10.06);
  const timber=mat(0xa76135);
  // The doors at the far end give the aisle a fixed destination.
  for(const [x,z] of [[8.17,.23],[15.44,3.42]]){
   if(z>1)b(deck,plaster,16.94,5.02,3.03,10.12,10.06,.22);
   b(deck,black,x,3.54,z,3.32,7.08,.14);
   b(deck,iron,x,3.48,z+.1,3.03,6.95,.116);
   b(deck,chrome,x+1.19,3.11,z+.28,.34,.104,.146);
   b(deck,chrome,x,6.73,z+.2,1.49,.16,.091)
  }
  for(const z of [7.74,17.65,26.39,36.88]){
    b(deck,iron,7.2,10.23,z,1.68,.075,1.71);
    each(10,i=>b(deck,black,6.47+i*.16,10.16,z,.075,.065,1.48));
    c(deck,light,2.31,10.23,z,.23,.071)
  }
  const planks=canvasMat(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#ae652f';ctx.fillRect(0,0,w,h);
    each(950,i=>{
     ctx.fillStyle=i%3?'#39150118':'#fff1c827';
     ctx.fillRect(220*Math.sin(i*154),Math.abs(512*Math.cos(i*107)),300+166*Math.sin(i),.23+Math.abs(Math.sin(i/8)))
    })
  });
  for(const side of [1,-1])for(let j=0;j<4;j++)surface(deck,planks,side===1?.306:21.59,2.13,5.36+j*10.23,10.21,4.14,side*half);
  b(deck,plaster,11.2,6.13,3.38,.27,8.52,6.74);
  for(const x of [14.5,18.9])c(deck,black,x,9.18,28.2,.061,2.28);
  for(const x of [18.12,20.52])for(const z of [24.04,26.78])b(deck,metal,x,4.35,z,.062,2.77,.061);
  for(const y of [4.54,5.74])b(deck,metal,19.32,y,25.41,2.56,.098,2.88);
  const boothRow=isolate(g.booths,'light'),tables=isolate(g.loose,'light');
  const windowSeat=isolate(g.booths,'line','dining'),windowTable=isolate(g.loose,'line','dining');
  for(const [z,d,lining] of [[16,31.8,isolate(decor,'order','line','light')],[36.52,9.23,isolate(decor,'order','line','dining')]]){
   b(lining,timber,.183,2.1,z,.19,4.2,d);
   b(lining,black,.192,.21,z,.205,.42,d);
   b(lining,brass,.204,4.21,z,.217,.038,d)
  }
  const partition=isolate(decor,'order','line','dining');
  const divider=panel(2.48,32.1,0,4.55,9.94,walnut,null,0,partition);
  for(const side of [-1,1])slats(divider,4.49,9.9,0,caramel,side*.141,22);
  b(partition,caramel,4.74,4.96,32.1,.137,9.92,.36);
  // A single back rests against the window bay. The other seats share backs.
  function settee(x,z,a,w){
   const o=place(z>32?windowSeat:boothRow,x,z,a);
   b(o,dark,0,.74,.92,w,1.45,1.99);b(o,ink,0,1.53,.99,w,.26,1.87);
   b(o,ink,0,2.1,.075,w,3.84,.342).rotation.x=-.051;
   b(o,dark,0,.132,1.92,w,.26,.026);
   each(Math.round(w/.72),j=>{
     const u=((j+.5)/Math.round(w/.72)-.5)*w;
     each(3,i=>{
       const y=2.13+i*.683;
       c(o,dark,u,y,.252-i*.035,.109,.033,.072,8).rotation.x=half;
       c(o,cushion,u,y,.275-i*.035,.055,.029,.048,8).rotation.x=half
     })
   });
   shadow(x+Math.sin(a),z+Math.cos(a),a===half?2:w,a===half?w:2,.43,true)
  }
  const windowZ=36.48;
  settee(.64,windowZ,half,7.73);
  table(windowTable,3.61,windowZ,2.54,7.72,2.55,timber);
  each(4,i=>{
   const z=33.66+i*1.88;chair(5.67,z,-half,false);plate(4.24,z,-half,windowTable);plate(2.97,z,half,windowTable)
  });
  function vase(x,z){
   const group=z>32?windowTable:tables;
   c(group,brass,x,2.86,z,.187,.56,.096);
   for(const v of [-.1,0,.1]){
    c(group,sage,x+v*.62,3.29,z,.024,.61).rotation.z=-v*3;
    piece(group,new T.IcosahedronGeometry(v ? .119 : .144,0),v?sage:bone,x+v*1.51,3.59,z)
   }
  }
  vase(3.6,36.46);
  const wallArt=isolate(decor,'order','light','line');
  const logo=print('finish-plate');
  // Map each of the three real prints from the oblique dining-room views.
  // Image corners are in the same 420 x 280 reference frame.
  function mural(z,w,photo,x0,x1,t0,t1,b0,b1){
    const o=panel(.24,z,half,w,3.76,fern,null,5,wallArt);
    const geo=new T.PlaneGeometry(w,3.76,18,2),uv=geo.getAttribute('uv');
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i),s=u*(b0-t0)/(mix(b1-t1,b0-t0,u));
      uv.setXY(i,mix(x0,x1,s)/420,1-mix(mix(b0,b1,s),mix(t0,t1,s),v)/280)
    }
    piece(o,geo,photo,0,1.88,.114)
  }
  const frieze=print('dining-a-art-1720');
  mural(28.03,4.1,print('dining-a-booths-1720'),150,206,70,81,138,137);
  mural(16.38,14.56,frieze,70,313,27,91,164,151);
  mural(4.34,3.89,frieze,349,368,104,111,149,148);
  each(5,i=>{
    const z=3.94+6.1*i;
    settee(2.84,z-2.82,0,4.69);settee(2.84,z+2.82,pi,4.69);
    table(tables,2.85,z,4.27,2.19,2.55,timber);
    for(const x of [1.78,3.89]){plate(x,z-.5,0,tables);plate(x,z+.5,pi,tables)}
    vase(2.83,z);
  });
  // Cabinet, lamps, opal diffuser and print travel perpendicular to the wall.
  const lamp=articulated(place(decor,.32,windowZ,half,6.43),(o,p)=>{
    o.visible=!['dining','order','line'].includes(p.key)
  });
  b(lamp,brass,0,0,0,7.94,4.05,.25);
  b(lamp,chrome,0,0,.137,7.81,3.94,.047);
  each(21,i=>each(10,j=>b(lamp,light,(i-10)*.365,(j-4.5)*.367,.209,.124,.124,.062)));
  const face=print('finish-dancer');
  [glow,face].forEach((material,i)=>{
    const layer=articulated(place(decor,.56+i*.049,windowZ,half,6.43),(o,p)=>{
     const step=p.key==='light'?Math.max(1-(p.detail??1),p.spread):0;
     o.visible=!['dining','order','line'].includes(p.key);
     o.position.x=.56+i*.049+(i+1)*1.92*step;
     o.position.z=windowZ+(i*2.3-.95)*step;
     o.position.y=6.43-i*.32*step
    });
    b(layer,material,0,0,0,7.83,3.93,.04)
  });
  // Two arms meet flush at the white checkout. The long arm faces -X,
  // directly across the path from the back-to-back booth row.
  const green=mat(0x028048,{roughness:.26});
  function tileArm(x,z,a,w,parent=work){
   const o=place(parent,x,z,a);
   b(o,walnut,0,1.53,0,w,3.02,2.51);
   b(o,iron,0,1.57,1.259,w,2.87,.049);
   each(8,j=>{
     const L=1.34,start=-w/2-(j%2)*.67;
     for(let v=start;v<w/2-.05;v+=L){
       const left=Math.max(-w/2,v),right=Math.min(w/2,v+L);
       b(o,(j*5+Math.floor(v))%7?jade:green,(left+right)/2,.321+j*.341,1.296,right-left-.02,.326,.059)
     }
   });
   b(o,shine,0,3.044,0,w,.109,2.746);
   b(o,light,0,2.967,1.349,w,.062,.07);
   b(o,black,0,.074,1.297,w,.134,.123);
   wells(o,0,0,w-.43,Math.round(w/1.57),true);
   k.guard(o,0,.22,w-.1,1.92);
   b(o,metal,0,5.045,.755,w,.124,1.24)
  }
  tileArm(12.46,13.32,-half,18.74,isolate(work,'order'));
  tileArm(12.46,25.11,-half,4.84);
  tileArm(19.03,28.88,0,5.55);
  b(work,black,13.68,.16,28.88,5.12,.32,2.69);
  b(work,quartz,13.68,1.97,28.88,5.12,3.43,2.69);
  b(work,chrome,13.68,3.745,28.88,5.26,.126,2.81);
  each(8,i=>b(work,bone,13.68,.5+.416*i,30.24,5.06,.397,.037));
  pos(work,12.08,28.8,3.81,pi);
  c(work,glow,13.77,2.06,30.29,1.393,.087,1.393,44).rotation.x=half;
  surface(work,logo,13.77,2.06,30.344,2.62,2.65);
  for(const x of [17.48,20.21])wheel(work,x,30.43,1.33,1.23,walnut);
  const front=isolate(decor,'light','dining','line');
  panel(16.51,28.45,0,8.23,2.53,black,print('finish-menu'),7.34,front);
  for(const x of [13.42,19.61])c(front,black,x,10.01,28.45,.055,.32);
  panel(21.75,21.46,-half,17.4,4.72,timber,null,0,isolate(decor,'order','dining','light','line'));
  cabinet(g.mill,20.29,18.02,16.25,2.36,3,quartz,metal,-half);
  sink(g.mill,20.17,21.97,2,1.51,3.09,-half);
  cold(20.17,6.59,4.48,3.14,-half);
  k.shelf(g.mill,20.36,25.17,2.03,1.62,6.26,-half,false);
  shadow(12.44,15.69,3.03,23.57);shadow(16.44,28.92,11,3.02);
  k.walk=(eye,p)=>dolly(eye,p,[[9.7,36.56,.34,36.48,5.14],[9.32,36.7,.94,34.28,4.93],[9.19,36.91,4.58,29.53,4.76],[9.08,37.38,12.55,27.86,3.56],[9,38.15,17.03,29.52,1.69],[8.67,37.65,17.51,29.66,1.85],[8.06,34.54,14.32,27.67,2.52],[7.92,32,11.6,18.66,3.59],[7.82,28.95,8.9,7.58,3.56],[7.72,24.72,8.01,4.32,3.78]]);
 }
}
