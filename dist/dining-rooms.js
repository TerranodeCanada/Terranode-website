// Dimensions in feet. Drawing-based rooms follow the plan sheet axes.
// The other rooms use relative positions from the portfolio views.
import * as T from './assets/vendor/three-170.js';
import {piece,mat,pi,half,join} from './counter-kit.js';
import {each} from './fitout-kit.js';
const tau=2*pi;
export function fitDining(k,id,W,D,feature){
 const {g,m,b,c,place,partition,windowBay:glass,run,shadow,table,cabinet,shelf,wells,guard,pos,sink,track,label,print,surface,canvasMat}=k;
 const {iron,black,metal,alum,bone,light,ivory,sky,trim,shine,chrome,red,maple,oak,quartz}=m;
 const blue=mat(0x4783b1),navy=mat(0x184092),gold=mat(0xe6aa35,{metalness:.31}),green=mat(0x43742c),yellow=mat(0xffcd2d),tomato=mat(0xdc2b17),orange=mat(0xff6522),cream=mat(0xe1c7a8);
 const warm=mat(0xbd783e),ink=mat(0x201f27),teal=mat(0x148e95);
 // Preserve these moving parts while batching the rest of each fixed layer.
 const parts=[];
 function articulated(o,animate){
   parts.push({o,parent:o.parent,animate});
   return o
 }
 k.animate=pose=>{for(const part of parts)part.animate(part.o,pose)};
 const finish=k.finish;
 k.finish=()=>{
   for(const {o} of parts){o.removeFromParent();join(o)}
   finish();
   for(const {o,parent} of parts)parent.add(o)
 };
 const steel=g.mill,fixed=g.pass,art=g.signs;
 function pantry(x,z,w,d,a=0){
    const o=place(steel,x,z,a);
    b(o,shine,0,3.05,0,w,.15,d);b(o,metal,0,.65,0,w-.14,.1,d-.12);
    for(const i of [-1,1])for(const j of [-1,1])c(o,alum,i*(w/2-.17),1.53,j*(d/2-.17),.07,3.05);
    shadow(x,z,Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*d,Math.abs(Math.cos(a))*d+Math.abs(Math.sin(a))*w,.34)
 }
 const kitchenFloor=canvasMat(512,512,(ctx,w,h)=>{
   ctx.fillStyle='#a49d92';ctx.fillRect(0,0,w,h);
   each(16,i=>each(16,j=>{ctx.fillStyle=['ka','sb'].includes(id)?'#b96745':'#e3ded4';ctx.fillRect(32*i,32*j,30.9,30.9)}))
 });
 function base(pts=[[0,0],[W,0],[W,D],[0,D]]){
   const tile=id==='cv'||id==='bir',herring=id==='windsor',o=id==='sb';
   const paving=canvasMat(1536,1024,(ctx,w,h)=>{
     ctx.scale(w/W,h/D);ctx.fillStyle=tile?'#908980':'#8a6951';ctx.fillRect(0,0,W,D);
     for(let j=0;j<D;j+=tile?1.8:.6)for(let i=tile?0:-6+3*Math.cos(j);i<W;i+=tile?1.8:6){
       const t=Math.sin(i*31+j*75);
       ctx.fillStyle=tile?'hsl(31,11%,'+(id==='bir'?56+2*t:75+2*t)+'%)':'hsl(31,'+(o?32:21)+'%,'+((o?50:76)+t*5)+'%)';
       ctx.fillRect(i,j,tile?1.775:5.97,tile?1.775:.58)
     }
     if(herring){
       ctx.rotate(-pi/4);
       for(let v=-20;v<90;v+=5)for(let u=-80;u<90;u+=.625){
         const t=v+u;
         ctx.fillStyle='hsl(30,33%,'+(67+Math.sin(u*4+t)*9)+'%)';ctx.fillRect(u,t,2.5,.625);
         ctx.fillStyle='hsl(30,28%,'+(74+Math.cos(7*u)*9)+'%)';ctx.fillRect(u+2.5,t,.625,2.5);
       }
     }
   });
   k.floor(pts,paving)
 }
 function quarry(x,z,w,d,a=0){
   const t=surface(g.slab,kitchenFloor,x,.011,z,w,d);t.rotation.order='YXZ';t.rotation.x=-half;t.rotation.y=a
 }
 function walls(lines,h=4.7,layer=g.walls,color=m.wall){
   for(const [x,z,u,v] of lines){
    if(x===u||z===v)partition(x,z,u,v,h,color,.32,layer);
    else {run(layer,color,x,z,u,v,.32,h);run(layer,iron,x,z,u,v,.34,.1,h)}
   }
 }
 function skin(...rows){walls(rows,3.9,g.skin)}
 function panel(x,z,a,w,h,color,face,y=0,parent=art){
   const o=place(parent,x,z,a,y);b(o,color,0,h/2,0,w,h,.2);
   if(face)surface(o,face,0,h*.5,.111,w,h);return o
 }
 function slats(o,w,h,y=0,m=warm,z=.14,n=Math.round(w*4.7)){
   each(n,i=>b(o,m,((i+.5)/n-.5)*w,y+h/2,z,w/n*.71,h,.1))
 }
 function desk(x,z,w,a,face,top=quartz,d=2.5,flutes=false){
   const o=place(fixed,x,z,a);b(o,iron,0,.24,0,w-.13,.48,d-.13);
   b(o,face,0,1.79,0,w,2.84,d);b(o,top,0,3.26,0,w+.18,.15,d+.21);
   b(o,light,0,3.14,d/2+.055,w-.08,.044,.06);
   if(flutes)slats(o,w,2.73,.38,flutes,d/2+.05);
   pos(o,-w*.31,.12,3.34,pi);return o
 }
 function stool(parent,x,z,a,seat,tall=false,back=true){
   const o=place(parent,x,z,a),h=tall?2.4:1.54,frame=seat===tomato?seat:iron;
   for(let i of [-1,1])for(let j of [-1,1]){const leg=b(o,frame,i*.49,h/2,j*.47,.078,h,.075);leg.rotation.x=-j*.09;leg.rotation.z=i*.1}
   if(tall)for(let j of [-1,1])b(o,frame,0,.76,j*.475,1,.067,.077);
   c(o,seat,0,h,0,.705,.174,.69,20);
   if(back){
    if(seat===blue||seat===teal){
     const shell=new T.CylinderGeometry(.8,.717,.99,14,1,true,-1.38,2.76);
     const fabric=seat===teal?teal:blue;fabric.side=T.DoubleSide;
     piece(o,shell,fabric,0,h+.52,0);b(o,seat,0,h+.54,.665,1.02,.91,.06)
    }else{
     for(let i of [-1,1])b(o,frame,i*.52,h+.66,.5,.094,1.29,.091).rotation.x=.11;
     each(3,i=>b(o,seat,0,h+.6+.29*i,.57+i*.026,1.12,.174,.088))
    }
   }
 }
 function dining(x,z,a,w=3.2,d=2.2,color=maple,chair=black,n=2){
   const o=place(g.loose,x,z,a);table(o,0,0,w,d,2.54,color);
   if(id==='etobicoke'||id==='windsor')each(n,i=>{const x=((i+.5)/n-.5)*w;
    b(o,gold,x,.11,0,1.33,.11,1.33);c(o,gold,x,1.26,0,.154,2.25)
   });
   for(let s of [-1,1])each(n,i=>stool(o,((i+.5)/n-.5)*w,s*(d/2+.78),s>0?0:pi,chair));
   shadow(x,z,w,d,.3,true);return o
 }
 function bench(x,z,w,a,color=blue){
   const o=place(g.booths,x,z,a);
   b(o,iron,0,.73,0,w,1.4,2.08);b(o,color,0,1.56,0,w,.35,2.1);b(o,color,0,2.51,-.85,w,2.13,.39);
   const n=Math.round(w/(color===cream?.68:2.02));
   each(n,i=>b(o,color,((i+.5)/n-.5)*w,2.6,-.665,w/n-.03,1.87,.195).rotation.x=-.076);
   return o
 }
 function booth(x,z,w,a,color=blue,top=bone){
   bench(x,z,w,a,color);
   const o=place(g.loose,x,z,a);
   table(o,0,2.21,w*.85,1.91,2.53,top);
   each(2,i=>stool(o,(i-.5)*w*.45,3.98,0,color===blue?blue:black));
   shadow(x,z,Math.abs(Math.cos(a))*w+1,Math.abs(Math.sin(a))*w+1,.3,true)
 }
 function hot(x,z,a,w,n=4,flat=false){
   const o=place(steel,x,z,a);
   cabinet(o,0,0,w,2.75,2.96);b(o,iron,0,3.05,0,w-.06,.11,2.57);
   const count=flat?2:n;
   each(count,i=>{
    const u=((i+.5)/count-.5)*w;
    if(flat){
     c(o,black,u,3.22,0,1.18,.27,1.16,28);c(o,alum,u,3.37,0,1.14,.048,1.15,28)
    }else for(const t of [-.58,.58]){
     c(o,black,u,3.16,t,.42,.12);c(o,alum,u,3.24,t,.24,.035);
     for(let a of [0,pi/3,-pi/3])b(o,black,u,3.29,t,.925,.07,.079).rotation.y=a
    }
    c(o,tomato,u,2.68,1.54,.101,.15).rotation.x=half
   });
   b(o,shine,0,5.04,-1.35,w,4,.09);
   const hood=place(g.rig,x,z,a);
   b(hood,metal,0,7.54,.06,w+.14,1.13,3.59);b(hood,shine,0,7.58,1.89,w+.17,1.2,.12);
   b(hood,iron,0,6.83,-.78,w,.28,1.32);
   each(Math.round(w*4),i=>b(hood,alum,-w/2+.12+i*.25,6.58,-.78,.111,.42,1.14).rotation.x=-.42);
   b(hood,light,0,6.96,1.1,w-.4,.06,.17);b(hood,alum,0,8.91,0,w*.33,1.7,1.33)
 }
 function cold(x,z,w,d,a=0){
   const o=place(g.cold,x,z,a);
   b(o,alum,0,3.09,0,w,6.18,d);
   for(let i of [-1,1])b(o,chrome,0,6.21,i*(d/2-.13),w,.16,.26);
   each(Math.max(1,Math.floor(w/2)),i=>b(o,iron,-w/2+.36+2*i,3.06,d/2+.02,.03,6.07,.032));
   b(o,iron,0,2.92,d/2+.04,3.14,5.84,.14);b(o,shine,0,2.84,d/2+.16,2.93,5.65,.128);
   b(o,black,1,3,d/2+.28,.19,.87,.21);b(o,light,0,5.16,d/2+.25,.37,.17,.02)
 }
 function wheel(o,x,z,y=1.49,r=1.28,finish=gold){
   const p=articulated(place(o,x,z,0,y),(part,pose)=>{
    const lift=pose.spread;
    part.rotation.z=-lift*1.35;
    part.position.z=z+lift*1.19
   });
   for(const rad of [r,r*.91])piece(p,new T.TorusGeometry(rad,.062,7,42),finish);
   each(16,i=>{
     const a=i*tau/16;b(p,finish,Math.cos(a)*r*.47,Math.sin(a)*r*.47,0,r*.917,.058,.056).rotation.z=a
   });
   c(p,finish,0,0,0,.188,.37).rotation.x=half
 }
 function plants(x,z,a,w,h,y){
   const greenery=canvasMat(768,416,(ctx,W,H)=>{
     let seed=10;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
     ctx.fillStyle='#183427';ctx.fillRect(0,0,W,H);
     each(6500,i=>{ctx.fillStyle=['#225938','#5b884b','#203b25','#35532a','#87a54b'][i%5];ctx.beginPath();ctx.ellipse(W*rnd(),H*rnd(),6+9*rnd(),3+3*rnd(),pi*rnd(),0,tau);ctx.fill()})
   });
   const o=panel(x,z,a,w,h,green,greenery,y);
   c(o,gold,0,h*.5,.18,1.04,.18,1.07,38).rotation.x=half;
   surface(o,label('JB','#f8b52c','#7d251c',220,170),0,h*.5,.284,1.4,1.03)
 }
 function kitchen(x,z,w,d){
   quarry(x+w/2,z+d/2,w,d);
   cabinet(steel,x+1.53,z+d*.56,d*.69,2.45,3,shine,metal,half);
   sink(steel,x+1.53,z+d*.62,2,1.82,3.05,half);
   shelf(steel,x+3,z+1.5,4.9,1.65,5.2);
   hot(x+w-1.54,z+d*.53,-half,d*.6,6);
   cabinet(steel,x+w-1.45,z+d*.9,3.24,2.42,3,shine,metal,-half);
   pantry(x+w*.49,z+d*.52,d*.44,2.42,half);
   for(let y of [4.46,5.75]){b(steel,metal,x+.77,y,z+d*.55,1.35,.093,d*.54);each(9,i=>{c(steel,i%3?bone:cream,x+.82,y+.32,z+d*.36+i*d*.041,.26,.58);c(steel,metal,x+.82,y+.65,z+d*.36+i*d*.041,.275,.075)})}
   cold(x+w-4.23,z+2.4,7,4.56);
 }
 function overhead(x,z,u,v,n=6){track(x,z,u,v,n,9.85)}
 function boxRoom(depth,gap){
   base();skin([0,0,W,0],[0,0,0,D],[W,0,W,D]);
   glass(0,D,gap,D,3);glass(gap,D,gap+3.2,D,1,true);glass(gap+3.2,D,W,D,3);
   walls([[0,depth,W-4,depth]],6);
   kitchen(0,0,W,depth);
   overhead(3,depth+2,3,D-2);overhead(W-4,depth+2,W-4,D-2)
 }

 if(feature)return feature(k,id,W,D,{articulated,pantry,quarry,walls,skin,panel,slats,desk,stool,dining,bench,booth,hot,cold,wheel,overhead});
 if(id==='etobicoke'){
   // 1630 Albion. The notch is 11′ × 9′10″. Front bay 32′7″, side 32′9″.
   const d=D-32.75,l=W-32-7/12,f=W-26-4/12;
   base([[0,9.83],[11,9.83],[11,0],[28.25,0],[28.25,d],[W,d],[W,D],[11,D],[2.23,33.08],[2.23,23.16],[0,23.16]]);
   skin([11,0,13,0],[16,0,28.25,0],[28.25,0,28.25,d],[11,0,11,9.83],[0,9.83,11,9.83],[0,9.83,0,23.16],[0,23.16,2.23,23.16],[2.23,23.16,2.23,33.08],[2.23,33.08,11,D],[11,D,l,D]);
   walls([[28.25,d,W,d],[2.23,23.16,7.5,23.16],[7.5,23.16,7.5,31.2],[7.5,27.4,13.86,27.4],[7.5,31.2,9.36,33],[13.86,23.52,13.86,33.44],[13.86,33.44,f,33.44],[f,33.44,f,28.75],[13.86,23.52,24.7,12.68],[26.94,10.19,28.25,d],[f,28.75,32.01,17.54],[32.01,17.54,32.01,14.46]],5.68);
   glass(W,d,W,D-5.25,7);glass(W,D-5.25,W,D-2.16,1,true);glass(W,D-2.16,W,D,1);
   glass(l,D,l+3.2,D,1,true);glass(l+3.2,D,W,D,8);
   quarry(22.96,20.69,16.3,7.64,pi/4);quarry(37.6,12.84,18,7.83);
   hot(17.71,21.74,pi/4,5.9,3);
   cabinet(steel,22.87,16.52,8.42,2.36,3,shine,metal,pi/4);
   cabinet(steel,24.55,23.11,11.9,2.04,3,shine,metal,-3*pi/4);
   const oven=place(steel,24.8,22.81,-3*pi/4);
   each(2,i=>{b(oven,shine,0,3.61+i,0,2.9,.92,2);b(oven,black,0,3.58+i,1.01,2.53,.55,.1);b(oven,metal,0,3.86+i,1.1,2.48,.08,.11)});
   shelf(steel,17.3,31.8,5,1.8);cabinet(steel,34.89,d+1.29,12.8,2.1,3,shine,bone);
   sink(steel,32.5,d+1.29,1);cold(43.46,d+1.56,4,2.7);cold(46.35,d+1.5,1.52,2.8);
   cabinet(g.walls,5.95,24.55,2.4,1.8,2.6,bone,bone);sink(g.walls,5.95,24.55,1,1.6,2.7);
   const o=panel(26.59,23.22,pi/4,15.5,8.08,ink);slats(o,15.5,8.08,0,trim);
   surface(o,print('jv-print-mural'),0,5.72,.36,15.34,4.15);
   plants(f+.16,31.16,half,4.5,7.87,0);
   panel(37.36,d+.21,0,17.5,8.01,ivory);panel(37.63,d+.46,0,11.55,2.28,ink,print('jv-print-screens'),5.1);
   desk(38.09,D-25.29,12.14,0,ink,bone,2.28,trim);
   // Angled banquette, two banks at the windows, a brass-footed centre table.
   for(let t of [-5,0,5])booth(27.56+t*.707,24.1-t*.707,4.97,pi/4);
   for(let x of [23.68,30.11,36.62]){
     const o=place(g.booths,x,D-2.05);
     for(let s of [-1,1]){b(o,blue,s*2.24,1,0,1.62,1.56,3.72);b(o,blue,s*2.95,2.32,0,.4,2.65,3.74)}
     table(g.loose,x,D-2.1,2.34,3.66,2.54,bone)
   }
   for(let z of [21.58,27.89,34.21]){
     for(let s of [-1,1]){b(g.booths,blue,W-2.1,.92,z+s*2.27,3.7,1.64,1.56);b(g.booths,blue,W-2.1,2.25,z+s*2.91,3.72,2.51,.41)}
     table(g.loose,W-2.07,z,3.68,2.26,2.54,bone)
   }
   dining(34.91,30.18,-.37,8.72,2.9,bone,blue,4);
   const ring=place(g.band,34.91,30.18,pi/8);
   each(8,i=>{
     const a=i*pi/4,r=6.15,p=place(ring,r*Math.sin(a),r*Math.cos(a),a);
     b(p,bone,0,9.27,0,5.28,.33,.85);b(p,blue,0,9.75,0,5.17,.74,.51);b(p,light,0,9.074,-.28,5.04,.075,.14);
     c(p,iron,0,10.62,0,.037,1.33);
     articulated(p,(obj,{spread:t})=>{
       obj.position.x=(r+t*2.65)*Math.sin(a);obj.position.z=(r+t*2.65)*Math.cos(a);
       obj.position.y=t*Math.cos(i*pi)*.54
     })
   });
   overhead(22,35,42,35);overhead(42,14,42,31);overhead(24,29,34,19);
 }
 if(id==='windsor'){
   // Unit 101 dining bay ends at 32′. 102 order return, 103 twin hood runs.
   base();skin([0,0,W,0],[0,D,W,D],[W,0,W,2.2],[W,5.62,W,D]);
   glass(0,0,0,15.1,4);glass(0,15.1,0,D,1,true);
   walls([[32,0,32,5.94],[32,9.38,32,13.1],[32,13.1,51.6,13.1],[37.42,6.2,37.42,13.1],[46.3,9.52,61,9.52],[46.3,9.52,46.3,13.1],[51.6,9.52,51.6,D],[61,9.52,61,D],[51.6,13.1,52.6,13.1],[55.68,13.1,61,13.1]]);
   quarry(53.8,4.82,43,9.47);
   cabinet(steel,36.15,1.68,7.46,2.9);cabinet(steel,51.31,1.72,4.17,2.82);
   hot(44.66,1.62,0,9,0,true);hot(57,1.62,0,7.1,3);
   cabinet(steel,67.12,1.53,12,2.53);sink(steel,64.5,1.54,3,2.09);
   cabinet(steel,50.82,8,8.69,2.54,3,shine,metal,pi);wells(steel,50.1,8,5.2,5,true);
   cabinet(steel,41.89,11.58,8.14,2.59,3,shine,metal,pi);cabinet(steel,57.93,8,5.42,2.41);
   cold(65.3,10.25,5.43,8.26,half);cold(65.3,15.71,4.97,8.26,half);
   shelf(steel,73.41,11.13,7.05,2,6,-half);
   cabinet(steel,24.78,1.26,13.39,2.12,3,shine,bone);sink(steel,29.69,1.31,1,1.44);
   const front=desk(23.43,6.83,11.23,0,bone,ink);
   panel(28.02,8.69,0,3.33,3.2,ink,null,0,fixed);
   desk(30.15,9.62,5.75,half,bone,ink,2.07);
   surface(front,print('jv-print-sign'),0,1.84,1.287,3.16,1.41);
   panel(24.45,.29,0,14.81,9.23,ivory);
   panel(24.52,.49,0,12.21,2.47,black,print('jv-print-screens'),6.16);
   plants(10,.43,0,13.56,6.63,3.23);
   for(let x of [5.51,10.03,14.55])booth(x,1.64,4.38,0);
   table(g.stools,1.03,6.14,1.65,10.93,3.59,bone);
   each(4,i=>stool(g.stools,2.63,2.66+i*2.41,half,teal,true));
   for(let x of [11.05,17.4,23.75])dining(x,15.31,half,3.49,2.25,bone,blue);
   panel(17.4,D-.3,pi,11.31,3.6,bone,print('jv-print-park'),4.93,g.rig);
   // Thin folded fins with a continuous sinusoidal edge, suspended in two rafts.
   for(let x of [10.45,24.48])each(9,i=>{
     const u=x+(i-4)*1.16,shape=new T.Shape();
     for(let s of [1,-1])each(33,j=>{
       const z=(s===1?j:32-j)*.5,h=10.13+.65*Math.sin(z*.35+i*.19)+s*.51;
       if(j===0&&s===1)shape.moveTo(z,h);else shape.lineTo(z,h)
     });
     shape.closePath();
     const fin=piece(g.band,new T.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:false}),i%2?yellow:navy,u,0,1.37);
     fin.rotation.y=-half;
     articulated(fin,(obj,{spread:t})=>{obj.position.y=-t*(1.52+1.5*Math.cos(i*pi/4));obj.position.x=u+(i-4)*.24*t})
     for(let z of [3.41,15.2])c(g.band,iron,u,11.08,z,.022,1.92)
   });
   overhead(3.43,1,3.43,17);overhead(17.3,1,17.3,17);overhead(31,1,31,17)
 }
 if(id==='cv'){
   // A-1. 4′7″ + 5′ + 3′ + 3′8″ + 8′4″ + 4′. The rear wall is raked.
   base([[0,0],[W,0],[W,60.2],[0,56.25]]);
   skin([0,0,0,56.25],[0,56.25,W,60.2],[W,60.2,W,0]);
   glass(0,0,6,0,2);glass(6,0,9,0,1,true);glass(9,0,W,0,5);
   walls([[0,17.3,0,26.9],[4.57,26.9,10.2,26.9],[10.2,26.9,10.2,33.5],[4.57,26.9,4.57,29.6],[4.57,32.58,4.57,33.5],[0,33.5,4.58,33.5],[7.49,33.5,10.24,33.5],[8,33.5,8,42.17],[0,42.17,10.24,42.17],[10.24,42.17,10.24,42.74],[10.24,45.73,10.24,50.2],[0,50.2,10.24,50.2],[10.2,28.66,13.57,28.66],[16.33,28.66,W,28.66]],5.29);
   quarry(19.32,39.22,17.95,20.69);
   cold(18.14,54.24,8.03,8,pi-.138);cold(25.13,55.26,5.03,8,pi-.138);
   const wash=cabinet(steel,4.16,55.04,8.1,2.07,3,shine,metal,pi-.138);sink(wash,0,0,3,1.84);
   hot(W-1.61,37.17,-half,9.56,3);cabinet(steel,W-1.53,45.12,6.09,2.51,3,shine,metal,-half);
   cabinet(steel,19.49,39.72,12.32,3.69,3,shine,metal,half);wells(steel,19.47,35.18,3,3,true);
   shelf(steel,11.34,37.71,6.83,1.7,5.8,half);
   sink(steel,27.16,47.14);
   const pass=desk(19.64,22.43,17.68,pi,orange,bone,2.44);
   cabinet(steel,22.4,27.45,12,2,3,shine,bone,pi);sink(steel,25.64,27.4);
   const column=panel(7.39,25.83,pi,6.01,8.72,bone);
   surface(column,label('CHICK’N VILLE','#f9f6ee','#cd3412',520,152),0,5.09,.121,5.57,1.57);
   b(fixed,ivory,21.1,5.67,27.77,14.46,.99,.4);b(fixed,ivory,27.79,3.22,27.6,1.35,6.34,.54);
   b(steel,chrome,19.38,5.06,39.79,2.86,.14,9);
   for(let z of [35.57,44.11])for(let x of [18.12,20.61])c(steel,alum,x,4.1,z,.055,2.12);
   for(let i=0;i<3;i++){b(steel,iron,26.83,3.36,38.92+1.15*i,2,.22,1.07);b(steel,alum,26.7,3.55,38.92+1.15*i,1.63,.24,.89);b(steel,black,25.55,3.75,38.92+1.15*i,1,.11,.137)}
   panel(21.25,26.3,pi,12.41,2.72,ink,print('jv-print-cv-menu'),6.47);
   panel(W-.28,12.41,-half,22.13,9.26,ink,print('jv-print-cv-city'));
   panel(.28,8.77,half,17.43,3.18,maple);
   for(let x of [2.78,W-2.86])for(let z of [4.23,11.77])dining(x,z,0,4.62,2.31,maple,tomato);
   table(g.stools,15.1,1.17,9.57,1.57,3.56,maple);
   each(4,i=>stool(g.stools,11.52+2.39*i,3.04,0,black,true,false));
   table(g.stools,13.52,12.13,3.73,7.45,3.55,maple);
   for(let side of [-1,1])each(3,i=>stool(g.stools,13.52+2.99*side,9.56+2.55*i,side*half,black,true,false));
   const duct=place(g.band,18.09,13.74);
   c(duct,tomato,0,10,0,1.05,24.18,1.05,32).rotation.x=half;
   each(7,i=>c(duct,red,0,10,-11.99+i*3.98,1.077,.09,1.077,32).rotation.x=half);
   for(let z of [-8.45,-2.1,4.29,9.62]){
     b(duct,tomato,-.86,10,z,.71,.96,2.65);
     each(8,i=>b(duct,ink,-1.222,9.65+i*.099,z,.032,.049,2.45))
   }
   for(let x of [3.1,10,22.6,26.3])overhead(x,1,x,21);
 }

 if(id==='sb'){
   // Front bar looks back at the cart. The mural returns onto the east wall.
   boxRoom(16,2.3);
   panel(W-.26,29.22,-half,16.03,8.48,m.wall,print('spice-mural-map'));
   panel(.3,33.73,half,15.64,6.79,oak,null,0,g.skin);
   const cart=place(fixed,5.51,19.37);
   b(cart,green,0,1.61,0,7.2,3.09,2.74);b(cart,shine,0,3.18,0,7.38,.17,2.84);
   for(let x of [-1.82,1.82])wheel(cart,x,1.5);
   wells(cart,0,0,6.68,7,true,3.32);guard(cart,0,-.76,6.99,2.28);
   for(let x of [-3.39,3.39])b(cart,chrome,x,5.38,-.8,.095,4.57,.1);
   const sign=new T.Shape();sign.moveTo(-3.64,0);sign.absarc(0,0,3.64,pi,0,true);sign.closePath();
   piece(g.band,new T.ExtrudeGeometry(sign,{depth:.41,bevelEnabled:false}),green,5.51,6.63,18.48);
   const signMap=print('spice-sign-map'),face=new T.ShapeGeometry(sign,36);
   const {position,uv}=face.attributes;
   for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/7.28+.5,position.getY(i)/3.64);
   piece(g.band,face,signMap,5.51,6.63,18.905);
   const o=place(g.cold,14.15,41.39,pi);
   const veneer=print('spice-tile-map');veneer.side=T.DoubleSide;
   const path=[[-4.32,1.43],[3.35,1.43],[4.61,.13],[4.61,-3.18]];
   // The open frame and tile rise independently of the mitred stone return.
   for(let i=1;i<path.length;i++){
     const [x,z]=path[i-1],[u,v]=path[i],w=Math.hypot(u-x,v-z);
     const f=place(o,(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x));
     b(f,black,0,1.56,0,w+.09,3.1,.21);surface(f,veneer,0,1.69,.13,w,2.89);
     for(let y of [.22,3.01])b(f,maple,0,y,-.25,w,.15,.2);
     each(Math.ceil(w),i=>b(f,maple,i*w/Math.ceil(w)-w/2,1.61,-.26,.17,2.78,.17));
     b(f,light,0,3.06,.17,w,.04,.088)
   }
   const stone=place(g.cap,14.15,41.39,pi);
   k.slab(stone,[[-4.52,1.82],[3.66,1.82],[5.06,.3],[5.06,-3.19],[2.35,-3.19],[2.35,-.97],[-4.52,-.97]],3.16,.29,ink);
   wells(stone,-.88,.31,4.81,6,true,3.52);pos(stone,-3.79,0,3.53);
   panel(14.12,D-.44,pi,10.76,7.52,black,print('spice-shelf-map'),0,g.cold);
   for(let y of [3.38,4.84]){
     b(g.cold,teal,14.1,y,D-1.01,9.54,.127,.83);
     each(12,i=>{const x=9.94+i*.765,v=[green,cream,warm,teal][i%4];c(g.cold,v,x,y+.51,D-1.07,.158,.83,.174);c(g.cold,v,x,y+1.04,D-1.07,.064,.34);c(g.cold,bone,x,y+.5,D-1.07,.178,.35)})
   }
   cabinet(steel,14.21,D-1.45,10,2.06,2.83,iron,ink,pi);
   for(let x of [11.42,14.14,16.86])stool(g.stools,x,38.77,pi,blue,true);
   for(let z of [23.18,28.43,33.81]){
     for(let x of [2.57,17.74])dining(x,z,0,3.28,2,print('spice-table-map'),black);
   }
   const line=place(g.lights,10.42,30.38);b(line,iron,0,9.99,0,2.49,.85,27);
   each(8,i=>b(line,ink,0,9.99,-12+i*3.2,2.51,.9,.12));
 }
 if(id==='ka'){
   boxRoom(21,4.4);
   panel(.32,30.65,half,14.4,8.6,yellow,print('jv-print-ka-paint'));
   const cart=place(fixed,11.72,25.8);
   b(cart,black,0,1.56,0,15.12,3.07,2.7);
   const tile=canvasMat(1024,256,(ctx,w,h)=>{
     ctx.fillStyle='#e8cebf';ctx.fillRect(0,0,w,h);
     each(10,j=>each(26,i=>{ctx.fillStyle=['#ac101c','#d91425','#ce1826'][(i+j)%3];ctx.fillRect(i*42-21*(j%2),j*25.6,40.6,24.3)}))
   });
   b(cart,tile,0,1.71,1.438,15.1,2.98,.16);b(cart,tile,-7.57,1.71,.02,.16,2.98,2.98);
   for(let x of [2.35,5.63])wheel(cart,x,1.67,1.54,1.39,trim);
   const cap=place(g.cap,11.72,25.8);b(cap,maple,-2.55,3.27,0,10.45,.22,3.24);b(cap,light,-2.58,3.12,1.51,10.2,.05,.1);
   b(cap,chrome,4.9,3.16,0,5.55,.13,2.99);guard(cap,4.82,-.35,5.24,1.53);wells(cap,4.82,0,5.14,5,true,3.28);pos(cap,-2.94,0,3.45,pi);
   panel(9,21.3,0,6.03,3.3,black,null,4.4,g.rig);
   for(let z of [28.9,34.21]){
     const o=g.loose;c(o,iron,2.45,1.27,z,.13,2.54);c(o,black,2.45,.08,z,.81,.14);
     c(o,maple,2.45,2.56,z,1.18,.13,1.18,32);
     for(let s of [-1,1])stool(o,2.45,z+1.92*s,s===1?0:pi,black);
     c(o,cream,2.45,2.82,z,.22,.41,.26);
     each(7,i=>{c(o,green,2.45+.18*Math.cos(i),3.17,z+.18*Math.sin(i),.06,.68,.014).rotation.z=.37*Math.cos(i)})
   }
   bench(W-1.3,D-3.17,4.6,-half,cream);
   each(7,i=>b(g.band,ink,1.22+3.06*i,10,29.94,.33,.53,17.57))
 }
 if(id==='bir'){
   boxRoom(18,4.53);
   glass(0,21,0,D,6);
   panel(W-.33,29.12,-half,22.04,7.42,ink,null,0,g.skin);
   const side=panel(.42,22.77,half,8.5,8.36,black);
   slats(side,8.5,5.51,2.79);
   const wall=panel(18.48,18.43,0,10.38,8.66,black);slats(wall,10.38,8.61);
   panel(18.63,18.77,0,8.36,1.74,black,label('BIRIYANI','#172631','#ffe6be'),6.16,g.band);
   const till=desk(19.16,23.5,10.38,0,trim,bone,2.61,warm);
   each(11,i=>{const h=1.18+.85*Math.cos(i*1.71);const strip=b(till,light,-4.78+i*.934,3.15-h*.5,1.47,.067,h,.075);
     articulated(strip,(o,p)=>{
       const amt=p.key!=='light'?1:Math.max(.02,Math.min(1,(p.detail??1)*2-i*.098));
       o.scale.y=h*amt;o.position.y=3.15-h*amt*.5;o.position.z=1.47+p.spread*1.15
     })});
   const top=canvasMat(512,256,(ctx,w,h)=>{ctx.fillStyle='#302825';ctx.fillRect(0,0,w,h);
     each(4,i=>{ctx.strokeStyle='#b28b54';ctx.lineWidth=2.2;ctx.beginPath();each(32,j=>ctx.lineTo(120*i+3*j+6*Math.sin(j*1.52),9*j));ctx.stroke()})
   });
   for(let z of [25.28,31,36.7])booth(1.64,z,5.7,half,cream,top);
   for(let z of [29.42,35.41])booth(W-1.55,z,5.96,-half,cream,top);
   for(let x of [10.61,16.56])booth(x,D-1.41,5.95,pi,cream,top);
   for(let z of [29.58,35.15])dining(10.28,z,0,4.41,2.22,top,black);
   const p=place(g.band,16.29,29.02);c(p,gold,0,8.6,0,.05,2.56);
   each(9,i=>{const a=i*tau/9,q=place(p,0,0,a);b(q,gold,.72,7.39,0,1.52,.084,.088);
     c(q,light,1.52,7.79,0,.19,.97,.36).rotation.z=-.58
   })
 }
}
