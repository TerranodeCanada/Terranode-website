// The Etobicoke room. +Z runs from the service line to the front windows.
// The crest, food mural and menu are rectified crops from this location.
import * as T from './assets/vendor/three-170.js';
import {plate,resize,prints,shorten,shadow,ease,enclosure} from './restaurant-optics.js';
import {group,block as b,tube as tube,surface,join,map,mat,half,pi,piece} from './counter-kit.js';
import {basic,finish,place,seed,terminal} from './counter-fittings.js';

export async function makeRoom(canvas){
 const artwork=await prints(['street','print','trees','mural','screens']);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(41,1,.04,90);
 const [base,mural,back,front,side,lid,bar,seats,centre,till]=Array.from({length:10},()=>group(scene));
 let seating=seats;
 const m=finish(),rand=seed(92);
 const ivory=mat(0xfffcf1),blue=mat(0x6993be),deep=mat(0x395a79),gold=mat(0xb19262,{metalness:.28}),
     cream=mat(0xd5d1bd),dark=mat(0x242427),bronze=mat(0x716047),wood=mat(0xd2b181);
 const floor=mat(0xfffaf1,{map:map(1536,2048,(ctx,w,h)=>{
   ctx.fillStyle='#ada799';ctx.fillRect(0,0,w,h);
   ctx.translate(w*.5,h*.5);ctx.rotate(-pi/4);
   for(let i=-28;i<28;i++)for(let j=-7;j<=7;j++){
     const lum=200+rand()*32,x=j*244+(i%2)*122,y=i*53;
     ctx.fillStyle='rgb('+lum+','+(lum-4)+','+(lum-14)+')';
     ctx.fillRect(x,y,242.9,51.6);
     for(let k=0;k<105;k++){
       ctx.fillStyle=k%2?'#84582212':'#fffaf92d';
       ctx.fillRect(x+rand()*136,y+rand()*52,rand()*107,1);
     }
   }
 })});
 const tile=mat(0xe9e5d9,{map:map(192,192,(ctx,w,h)=>{
   ctx.fillStyle='#f7f5ec';ctx.fillRect(0,0,w,h);ctx.fillStyle='#6d605a39';
   for(let j=0;j<2000;j++)ctx.fillRect(rand()*w,rand()*h,1.1,2);
 })});
 const face=(p,n,x,y,z,w,h,angle=0)=>surface(p,n,x,y,z,w,h,angle);
 b(base,wood,0,-.12,0,6.986,.23,8.52);
 face(base,floor,0,0,0,6.984,8.517).rotation.x=-half;
 b(mural,ivory,-3.486,1.61,0,.128,3.22,8.52);
 b(mural,dark,-3.395,2.094,-.318,.094,2.26,5.49);
 for(let j=0;j<94;j++){
  const z=-3.019+.0582*j;
  b(mural,bronze,-3.328,2.08,z,.048,2.232,.026);
  b(mural,gold,-3.297,2.08,z,.014,2.232,.006);
 }
 face(mural,artwork.mural,-3.284,2.095,-.29,4.82,1.189,half);
 b(mural,dark,-3.38,1.917,3.3,.137,2.42,1.82);
 face(mural,artwork.trees,-3.287,1.97,3.298,1.833,2.319,half);
 const bush=[0x335e2d,0x3b642a,0x213d22,0x24391c].map(c=>mat(c));
 for(let i=0;i<165;i++){
   const y=rand()*2.287+.808,z=rand()*1.83+2.378;
   if(Math.abs(y-1.964)<.54&&Math.abs(z-3.29)<.43)continue;
   const leaf=piece(mural,new T.IcosahedronGeometry(.048,0),bush[i%4],-3.301,y,z);
   leaf.scale.set(1,1.6,.68);leaf.rotation.x=rand()*pi;
 }
 const windowWall=(p,depth)=>{
   const len=depth?8.52:6.94;
   const frame=place(p,depth?3.471:0,0,depth?0:4.245,depth?-half:pi);
   if(!depth)face(frame,artwork.street,0,1.522,-.02,len,3.013);
   else b(frame,basic(0xeaf4ff),0,1.527,0,len,3.056,.021);
   for(const h of [.072,2.91])b(frame,dark,0,h,.054,len,.115,.073);
   for(let i=0;i<7;i++)b(frame,dark,-len*.499+len*i/6,1.474,.069,.041,2.907,.086);
   b(frame,ivory,0,3.053,.064,len,.292,.191);
   const count=depth?2:1;
   for(let i=0;i<count;i++){
    const x=depth?-2.14+i*4.27:-.42;
    b(frame,cream,x,1.518,.129,.609,3.047,.217);
    for(let j=0;j<12;j++)b(frame,ivory,x-.291+j*.053,1.534,.25,.027,3.049,.038);
   }
   if(depth)for(const s of [-1,1])face(frame,artwork.print,1.55*s,1.725,.122,.672,1.044);
 };
 windowWall(side,true);windowWall(front,false);
 b(back,ivory,0,1.608,-4.231,6.945,3.215,.127);
 for(let j=0;j<7;j++)for(let i=0;i<7;i++){
   b(back,j%2?m.stone:tile,-2.709+i*.922, .204+j*.426,-4.159,.919,.423,.041);
 }
 b(back,dark,-.16,2.18,-4.103,3.029,.575,.083);
 face(back,artwork.screens,-.16,2.18,-4.058,3.004,.558);
 b(back,cream,-.22,.48,-3.76,4.31,.925,.669);
 b(back,m.stone,-.22,.961,-3.742,4.348,.049,.745);
 b(back,m.steel,1.699,1.42,-3.785,.603,.903,.512);
 b(back,dark,1.699,1.44,-3.521,.483,.622,.049);
 b(back,m.ice,1.699,1.716,-3.461,.46,.042,.068);
 b(bar,dark,-.48,.538,-2.322,3.911,1.044,.805);
 for(let i=0;i<77;i++){
   const x=-2.4+.05*i;
   b(bar,bronze,x,.541,-1.896,.022,1.043,.053);
   b(bar,gold,x+.004,.541,-1.87,.006,1.043,.008);
 }
 b(bar,m.stone,-.454,1.085,-2.298,4.045,.071,.933);
 b(bar,m.stone,1.533,.545,-2.302,.069,1.088,.921);
 b(bar,dark,-.454,.008,-1.247,3.409,.013,1.171);
 terminal(till,m,-1.481,1.12,-2.21,pi);
 for(let i=0;i<6;i++)tube(till,i%2?m.steel:dark,-.838+i*.14,1.218,-2.19,.041,.196);
 const ao=(x,z,w,d)=>{surface(seating,m.shadow,x,.015,z,w,d).rotation.x=-half};
 function table(x,z,w,d){
   b(seating,m.stone,x,.753,z,w,.054,d);
   for(const s of (w>1.23||d>1.24?[-1,1]:[0])){
     const u=x+(w>d?s*.366:0),v=z+(w>d?0:s*.36);
     tube(seating,gold,u,.381,v,.052,.728);
     b(seating,gold,u,.033,v,.478,.037,.478);
   }
   ao(x,z,w*2.03,d*1.95);
 }
 function booth(x,z,angle,w){
   const g=place(seating,x,0,z,angle);
   b(g,wood,0,.216,0,w,.418,.61);
   b(g,wood,0,.635,-.238,w,1.026,.149);
   b(g,blue,0,.464,.01,w-.035,.089,.614);
   for(let j=0;j<3;j++)b(g,blue,0,.615+.21*j,-.133,w-.031,.203,.104);
   ao(x,z,w*1.48,1.411);
 }
 function chair(x,z,angle){
  const g=place(seating,x,0,z,angle);
  tube(g,ivory,0,.446,0,.261,.093,.281,26);
  for(const [r,n] of [[.296,blue],[.284,ivory]]){
    n.side=T.DoubleSide;
    piece(g,new T.CylinderGeometry(r,r*.95,.391,24,1,true,-1.475,2.95),n,0,.632,0);
  }
  for(const side of [-1,1])for(const s of [-1,1]){
    const leg=tube(g,dark,s*.164,.236,side*.15,.014,.392,.022,7);
    leg.rotation.z=.17*s;leg.rotation.x=-side*.128;
    tube(g,gold,s*.199,.042,side*.175,.017,.083,.016,7);
  }
  ao(x,z,.953,.84);
 }
 for(const z of [-1.039,.482,2.003]){
   booth(-2.963,z,half,1.487);
   table(-2.254,z,.785,1.249);
   for(const s of [-1,1])chair(-1.556,z+s*.309,half);
 }
 for(const x of [-.75,1.22]){
   booth(x-.757,3.492,half,1.184);booth(x+.757,3.492,-half,1.184);
   table(x,3.494,.624,1.113);
 }
 seating=centre;
 for(const z of [.082,1.706]){
   table(.443,z,1.445,.759);
   for(const s of [-1,1])for(const d of [-1,1])chair(.444+.359*s,z+.641*d,d>0?0:pi);
 }
 seating=seats;
 table(2.78,-1.178,1.177,.673);
 for(const x of [2.516,3.06])chair(x,-.562,0);
 for(let i=0;i<12;i++)for(let j=0;j<14;j++){
   const x=(i-5.5)*.586,z=(j-6.5)*.611;
   b(lid,tile,x,3.201,z,.577,.067,.604);
   if(i%3===1&&j%3===0)tube(lid,m.white,x,3.157,z,.093,.022);
 }
 // Cut the octagonal reveal from three concentric extruded outlines.
 const layers=[group(scene),group(scene),group(scene)];
 const outline=[[-2.15,-.786],[-1.198,-1.653],[1.198,-1.653],[2.15,-.786],[2.15,.786],[1.198,1.653],[-1.198,1.653],[-2.15,.786]];
 function ring(g,n,h,base,width,depth){
   const shape=new T.Shape(),hole=new T.Path();
   outline.forEach(([x,z],i)=>shape[i?'lineTo':'moveTo'](x*base,z*base));
   [...outline].reverse().forEach(([x,z],i)=>hole[i?'lineTo':'moveTo'](x*(base-width),z*(base-width)));
   shape.closePath();hole.closePath();shape.holes.push(hole);
   const rail=piece(g,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),n,.427,h,.876);rail.rotation.x=half;
 }
 ring(layers[0],ivory,2.916,1.04,.124,.103);
 ring(layers[0],m.white,2.886,1.05,.028,.025);
 ring(layers[1],deep,3.204,1.015,.074,.287);
 ring(layers[2],ivory,3.252,.965,.96,.049);
 for(let j=-2;j<=2;j++)b(layers[2],cream,.43,3.191,.88+j*.516,3.13-Math.abs(j)*.27,.012,.011);
 for(let j=-2;j<=2;j++)b(layers[2],cream,.43+j*.55,3.191,.88,.011,.012,2.68-Math.abs(j)*.228);
 for(const root of [base,bar,back,side,front,seating,centre,till,lid,mural,...layers])join(root);
 const illuminate=shadow(scene,renderer,-.242,7.4);
 function draw(v){
   if(!resize(canvas,renderer))return;
   const {t=0,focus=1,lift=0,yaw,inspection,detail=false}=v;
   const project=plate(canvas,camera,v);
   const exterior=inspection?0:1-focus;
   const opening=inspection?0:1-ease(.117,.188,t);
   const facing=inspection?ease(1.64,.77,Math.abs(yaw)):ease(2.119,.992,yaw);
   const wall=inspection?ease(-.58,.18,Math.sin(yaw)):1;
   shorten(back,detail?0:facing);
   shorten(side,detail?0:Math.max(exterior,inspection?ease(.025,-.561,Math.sin(yaw)):0));
   shorten(front,detail?0:opening);
   shorten(mural,detail?0:wall);
   base.visible=bar.visible=seating.visible=centre.visible=!detail;
   till.visible=!detail;
   till.position.y=inspection?0:-.55*(1-ease(.124,.171,t));
   centre.position.z=inspection?0:3.21*ease(.786,.923,t);
   layers.forEach((g,i)=>{
      g.visible=!v.service;
      g.position.y=lift*(.658+.44*i);
      g.position.x=lift*.029*i+.075;
      g.scale.x=.834;g.scale.z=.835;g.position.z=.14;
   });
   enclosure(renderer,v,closed=>{
     lid.visible=closed;
     illuminate([opening,exterior,facing,wall,detail,lift,v.service,closed].join('/'),focus);
     renderer.render(scene,camera);
   });
   return [project(-3.201,1.97,3.298),project(-3.266,2.165,-.273),
    project(2.204,2.841+lift*.658,.851),project(-1.211,1.116,-1.863),project(.411,.769,.067)];
 }
 return {draw};
}
