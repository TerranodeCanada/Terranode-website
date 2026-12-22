// Illustrative models. All coordinates belong to the same local system
// as the camera and the four photo anchors on each assembly.
import * as T from './assets/vendor/three-170.js';
import {group,mat,piece,block as b,tube as c,surface as face,join,pi,half,map,cabinet} from './counter-kit.js';
import {shadow,prints,plate,resize,enclosure,shorten,ease} from './restaurant-optics.js';
const textures={
 cv:'city menu',jj:'menu wall',at:'dance plate',mp:'sign menus',sb:'road cart',
 ro:'food order',rk:'sign art menu',bir:'name tv',pp:'list logo',bp:'game cut',ka:'paint'
};
export async function makeRestaurant(id,canvas){
 const keys=textures[id].split(' '),images=await prints(keys.map(k=>id+'-'+k));
 const print=Object.fromEntries(keys.map(k=>[k,images[id+'-'+k]]));
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.037,112);
 const parts=[],moves=[],points=[];
 let fill,tree;
 function part(x=0,y=0,z=0){
   const g=group(scene);parts.push(g);
   if(x||y||z)moves.push([g,x,y,z]);
   return g;
 }
 function node(parent,x,y,z,a=0){
   const g=group(parent);g.position.set(x,y,z);g.rotation.y=a;return g;
 }
 function pin(g,x,y,z){points.push([g,new T.Vector3(x,y,z)])}
 const row=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
 const ink=mat(0x242224),jet=mat(0x121419),ivory=mat(0xeee5d3),white=mat(0xfff9ef),fog=mat(0xbab6aa),
   honey=mat(0xc28858),oak=mat(0xd5aa7b),nut=mat(0x835031),espresso=mat(0x4d3026),
   steel=mat(0xa8b0b0,{metalness:.37,roughness:.41}),gold=mat(0xe4b35a,{metalness:.33}),
   lime=mat(0x9fbe50),red=mat(0xc92220),wine=mat(0x9b2925),scarlet=mat(0xef2729),
   orange=mat(0xff681b),sun=mat(0xf8bc28),green=mat(0x517533),teal=mat(0x29594c),
   shine=new T.MeshBasicMaterial({color:0xfff5c9}),
   glass=mat(0xc4e7e3,{transparent:true,opacity:.27,roughness:.14,depthWrite:false,side:T.DoubleSide});
 const kit={steel,graphite:ink,trim:jet};
 const base=part(),room=part(),back=part(),left=part(),right=part(),front=part(),lid=part();
 const backdrop=id==='jj'?jet:id==='ka'?sun:id==='ro'?ink:ivory;
 const light=id==='pp'||id==='bir',deck=light?ivory:ink;
 // Staggered joints and directional grain on the floor.
 const plank=['ka','pp','sb','mp','ro'].includes(id);
 const tile=map(768,768,(ctx,w,h)=>{
   let seed=11;
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   ctx.fillStyle='#716a61';ctx.fillRect(0,0,w,h);
   row(plank?13:4,i=>row(plank?3:4,j=>{
     const x=plank?(i%2?.5:0)*-384+j*384:j*192,y=i*(plank?60:192);
     ctx.fillStyle=id==='bp'?'#88776e':plank?'#b69a7a':'#c3bdb0';
     ctx.fillRect(x,y,plank?382:190,plank?59:190);
     ctx.fillStyle='rgba(248,239,227,'+random()*.34+')';ctx.fillRect(x,y,plank?382:190,plank?59:190);
     row(435,()=>{ctx.fillStyle=random()<.5?'#f1e3d52e':'#3c281819';ctx.fillRect(x+random()*(plank?336:186),y+random()*(plank?58:189),plank?random()*43:2,1)});
   }));
 });
 tile.repeat.set(2.4,2.75);
 const finish=mat(0xffffff,{map:tile});
 const slab=id==='pp'?part():base;
 b(slab,fog,0,-.128,0,7.15,.242,8.16);
 face(slab,finish,0,0,0,7.15,8.16).rotation.x=-half;
 if(id!=='bir')b(back,id==='ro'?ivory:backdrop,0,1.7,-4,7.14,3.4,.14);
 for(const [wall,side]of [[left,-1],[right,1]]){
   if(id==='pp'&&side===-1)continue;
   b(wall,id==='mp'?ivory:backdrop,side*3.5,1.7,0,.14,3.4,8);
   b(wall,ink,side*3.415,.076,0,.03,.145,8);
 }
 function windows(g,w){
  b(g,glass,0,1.589,0,w,3.11,.046);
  for(let i=-3;i<=3;i++)b(g,jet,i*w/6,1.7,0,.065,3.4,.105);
  for(const y of [.123,2.55,3.26])b(g,ink,0,y,0,w,.097,.1);
  b(g,ivory,0,3.29,0,w,.21,.16)
 }
 windows(node(front,0,0,4),7);
 if(id==='pp')windows(node(left,-3.49,0,0,half),8);
 b(lid,deck,0,3.472,0,7.15,.144,8.15);
 row(light?12:44,i=>b(lid,light?fog:jet,0,3.377,(i+.5)*8/(light?12:44)-4,7,.045,light?.017:.046));
 for(const x of [-2.47,.01,2.47]){
   b(lid,ink,x,3.28,0,.044,.04,7.7);
   row(8,i=>{c(lid,jet,x,3.18,i-3.5,.067,.18);c(lid,shine,x,3.086,i-3.5,.051,.01)});
 }
 function beam(g,m,a,z,r=.025){
   const p=new T.Vector3(...a),q=new T.Vector3(...z),o=p.clone().lerp(q,.5);
   const item=c(g,m,...o.toArray(),r,p.distanceTo(q),r,9);
   item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());return item;
 }
 function ring(g,m,x,y,z,r,w,n=48){
   return piece(g,new T.TorusGeometry(r,w,7,n),m,x,y,z);
 }
 function wheel(g,m,x,y,z,r){
   ring(g,m,x,y,z,r,.039);ring(g,gold,x,y,z+.01,r-.037,.012);
   c(g,m,x,y,z,.089,.133).rotation.x=half;
   row(7,i=>b(g,m,x,y,z,.026,r*1.96,.045).rotation.z=i*pi/7);
   c(g,steel,x,y,z+.073,.025,.02).rotation.x=half;
 }
 function plankWall(g,m,x,y,z,w,h,count=24){
   b(g,espresso,x,y,z,w,h,.062);
   row(count,i=>b(g,i%4===0?honey:m,x+w*((i+.5)/count-.5),y,z+.054,w/count*.81,h,.064));
 }
 function table(g,x,z,w=.85,d=.81,m=oak,h=.764){
   if(!d)c(g,m,x,h,z,w/2,.061,w/2,36);
   else b(g,m,x,h,z,w,.074,d);
   c(g,ink,x,h*.5,z,.046,h-.034);b(g,jet,x,.04,z,.435,.073,.383);
 }
 function chair(g,x,z,a,m=ink,frame=ink,style='square'){
   const f=node(g,x,0,z,a);
   for(const u of [-1,1])for(const v of [-1,1])beam(f,frame,[u*.215,0,v*.203],[u*.176,.442,v*.166],.019);
   if(style==='round'){
     c(f,m,0,.463,0,.226,.072);
     const r=ring(f,frame,0,.746,.193,.193,.021);
     r.rotation.x=-.14;row(3,i=>beam(f,frame,[(i-1)*.071,.47,.181],[(i-1)*.063,.814,.209],.014));
   }else{
     b(f,m,0,.465,0,.44,.066,.439);
     if(style==='stool')return;
     for(const u of [-1,1])beam(f,frame,[u*.185,.452,.172],[u*.205,.904,.218],.023);
     if(style==='rails')row(4,i=>b(f,m,0,.60+.086*i,.199,.41,.041,.03));
     else b(f,m,0,.796,.208,.445,.227,.05).rotation.x=.085;
   }
 }
 function pair(g,x,z,m=ink,w=.87,kind,a=0){
   const f=node(g,x,0,z,a);table(f,0,0,w,.76);
   for(const s of [-1,1])chair(f,.04,.622*s,s<0?pi:0,m,kind==='round'?espresso:ink,kind);
 }
 function bench(g,x,z,n,m,height=1.125){
   b(g,ink,x,.205,z,n,.399,.512);
   b(g,m,x,.442,z,n,.118,.6);
   b(g,m,x,height*.5+.25,z-.24,n,height-.46,.144);
   const count=Math.floor(n/.37);
   row(count,i=>b(g,m,x+(i-(count-1)/2)*n/count,.5+(height-.5)/2,z-.165,n/count-.015,height-.49,.03));
 }
 function register(g,x,z,y=1.05){
   b(g,jet,x,y+.03,z,.36,.055,.23);
   b(g,ink,x,y+.161,z,.054,.245,.046);
   b(g,jet,x,y+.297,z,.391,.257,.042).rotation.x=.18;
   b(g,steel,x-.22,y+.07,z+.052,.13,.07,.21);
 }
 function counter(g,x,z,w,m,top=ivory){
   b(g,ink,x,.102,z,w-.091,.201,.734);
   b(g,m,x,.555,z,w,.877,.81);b(g,top,x,1.013,z,w+.083,.074,.919);
 }
 function line(g,len=5){
   cabinet(g,kit,0,0,-3.4,len,.77);
   b(g,steel,0,2.57,-3.48,len-.32,.44,.82);
   row(6,i=>b(g,ink,-len/2+.62+(len-1.24)*i/5,2.51,-3.065,.32,.14,.018));
 }
 function lights(g,x,y,z,w){
   b(g,ink,x,y,z,w,.11,.115);b(g,shine,x,y-.054,z,w-.02,.025,.08);
   for(const u of [-.37,.37])c(g,ink,x+w*u,y+(3.37-y)/2,z,.012,3.37-y);
 }
 function menu(g,m,x,y,z,w,h,n){
   b(g,ink,x,y,z,w+.08,h+.069,.092);face(g,m,x,y,z+.051,w,h);
   row(n-1,i=>b(g,jet,x+w*((i+1)/n-.5),y,z+.064,.026,h,.01));
 }
 function arch(g,m,x,y,z,w,d,r,h){
   const s=new T.Shape().moveTo(x,y).lineTo(x+w,y).lineTo(x+w,y+d).lineTo(x+r,y+d)
      .absarc(x+r,y+d-r,r,half,pi,false).closePath();
   const p=piece(g,new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:18}),m,0,z+h,0);
   p.rotation.x=half;
 }
 // Windsor. The red spiral duct and its branch run perpendicular to
 // the pass. The light over the orange panel lifts separately.
 if(id==='cv'){
   const air=part(0,1.23),edge=part(0,.71),sign=part(0,.41);
   face(left,print.city,-3.417,1.564,0,7.91,3.06,half);
   face(back,print.city,-2.455,1.56,-3.912,1.92,3.1);
   b(right,oak,3.414,.54,0,.04,1.08,7.84);
   line(room,4.42);
   const frame=node(room,.67,0,-2.897);
   for(const [x,w]of [[-1.89,.56],[1.86,.57]])b(frame,ivory,x,1.62,0,w,3.24,.18);
   b(frame,white,0,.541,0,3.3,1.08,.18);b(frame,white,0,2.743,0,3.4,1.03,.18);
   b(frame,steel,0,1.064,.201,3.44,.06,.5);
   b(frame,steel,0,1.645,-.411,3.38,1.118,.076);
   for(const k of [-1.2,-.398,.398,1.2]){
     b(frame,ink,k,1.421,-.332,.738,.322,.113);
     b(frame,ivory,k,1.96,-.331,.755,.276,.156);
   }
   menu(sign,print.menu,.64,2.656,-2.7,4.07,.669,5);
   counter(room,.42,-1.564,4.47,ivory);
   b(room,orange,.42,.558,-1.147,4.29,.788,.048);
   b(edge,shine,.42,.967,-1.096,4.38,.054,.062);
   b(edge,white,.42,1.035,-1.57,4.63,.071,.997);register(edge,-1.31,-1.59,1.076);
   b(room,ink,2.99,1.087,-2.477,.816,2.174,.757);
   b(room,steel,2.99,1.069,-2.09,.689,1.96,.017);
   row(5,i=>{b(room,ink,2.99,.337+.32*i,-2.054,.704,.28,.04);row(5,j=>c(room,[teal,wine,red,orange,lime][i],2.739+j*.123,.312+.32*i,-2.024,.046,.179))});
   for(const z of [.022,1.96])for(const s of [-1,1])pair(room,2.697*s,z,scarlet,.859,'round');
   table(room,.21,1.59,1.522,.696,nut,1.064);
   for(const x of [-.276,.631])for(const z of [1.04,2.16]){
     c(room,ink,x,.738,z,.177,.037);
     for(const j of [-1,1])for(const k of [-1,1])beam(room,steel,[x+.16*j,0,z+.152*k],[x+.101*j,.73,z+.104*k],.015);
   }
   c(air,red,-.572,2.938,-.44,.244,6.94,.244,48).rotation.x=half;
   c(air,red,.159,2.938,-3.324,.227,1.45).rotation.z=half;
   row(15,i=>ring(air,wine,-.572,2.938,2.994-i*.477,.245,.009));
   for(const z of [-2.384,-.211,1.832]){
     b(air,wine,-.334,2.956,z,.044,.202,.61);
     row(8,i=>b(air,jet,-.307,2.965,z-.246+i*.07,.014,.139,.023));
   }
   pin(left,-3.39,1.814,1.1);pin(air,-.521,3.176,.31);pin(sign,.654,2.641,-2.67);pin(edge,.232,1.025,-1.14);
 }
 if(id==='jj'){
   const fascia=part(0,1.404),casework=part(0,.603),drinks=part(0,.254);
   const tileWall=(g,w)=>{b(g,fog,0,1.574,0,w,3.14,.06);
     row(22,i=>row(12,j=>{const x=(j-5.5+(i%2?.25:-.25))*w/12;b(g,jet,x,.073+i*.142,.047,w/12-.014,.134,.048)}))};
   tileWall(node(left,-3.384,0,-1.257,half),4.934);
   tileWall(node(back,0,0,-3.83),6.6);
   line(room,4.43);
   counter(room,-1.403,-1.1,2.314,ink);
   counter(node(room,.13,0,.001,half),1.229,0,5.098,ink);
   const lineTop=node(casework,.13,0,-1.27,half);
   for(let i=0;i<11;i++){
     b(room,steel,.102,1.065,.661-i*.368,.534,.044,.335);
     b(room,[red,green,lime,ivory,orange][i%5],.086,1.092,.66-i*.368,.45,.029,.27)
   }
   for(let j=0;j<4;j++)b(lineTop,steel,(j-1.5)*1.32,1.306,.282,.046,.518,.047);
   b(lineTop,glass,0,1.327,.294,3.987,.5,.018);b(lineTop,glass,0,1.578,.056,3.987,.027,.464);
   b(lineTop,steel,0,1.583,.299,3.998,.059,.038);
   face(lineTop,print.wall,0,.54,.418,4.014,.666);
   b(drinks,ink,-1.32,.531,-.59,2.386,.831,.2);
   for(let q=0;q<3;q++){
     for(const y of [.34,.591,.832])row(6,i=>c(drinks,[wine,teal,orange][q],-2.368+q*.792+i*.118,y,-.473,.045,.172,.041,8));
     b(drinks,glass,-2.11+q*.795,.53,-.407,.76,.751,.02);
     b(drinks,steel,-2.496+q*.792,.532,-.39,.033,.81,.078)
   }
   register(room,-1.013,-1.04);
   b(fascia,scarlet,-1.056,2.794,-.708,3.41,1.158,1.121);
   b(fascia,red,.088,2.794,-2.579,1.122,1.158,2.631);
   menu(fascia,print.menu,-1.17,2.768,-.109,2.966,.916,4);
   for(const z of [-.65,-1.4,-2.15,-2.96,-3.65])c(fascia,shine,.167,2.207,z,.07,.019);
   row(13,i=>b(room,jet,-2.78,1.185,-.5-i*.225,.024,2.34,.024));
   row(10,i=>b(room,jet,-2.78,.13+i*.232,-1.841,.024,.023,2.741));
   for(const z of [-2.341,.119,2.477])pair(room,2.642,z,ink,.881,'rails');
   lights(room,2.48,2.464,.1,1.51);
   pin(drinks,-1.242,.534,-.38);pin(fascia,-1.37,2.81,-.043);pin(casework,.447,1.575,-2.43);pin(room,-1.07,1.36,-1.022);
 }
 if(id==='at'){
   const board=part(0,.35,.27),led=part(0,.635,.769),image=part(0,.963,1.256);
   const x=.13;
   b(board,ink,x,2.165,-3.834,3.882,1.711,.1);
   b(led,ivory,x,2.162,-3.761,3.827,1.681,.051);
   row(8,i=>row(20,j=>b(led,shine,x-1.804+j*.19,1.448+i*.202,-3.726,.084,.049,.017)));
   b(image,gold,x,2.164,-3.693,3.916,1.739,.076);
   face(image,print.dance,x,2.167,-3.649,3.834,1.647);
   plankWall(node(left,-3.35,0,0,half),oak,0,.613,0,7.943,1.227,54);
   face(left,print.plate,-3.395,2.127,.328,5.839,1.827,half);
   plankWall(back,honey,-2.586,1.692,-3.809,1.38,3.38,17);
   bench(room,x,-3.237,3.68,ink,1.116);
   row(16,i=>row(2,j=>c(room,steel,x-1.656+i*.222,.696+.248*j,-3.358,.024,.052).rotation.x=half));
   table(room,x,-2.455,3.78,.817,honey);
   row(4,i=>{
     const xx=x-1.362+i*.902;chair(room,xx,-1.732,0,ink);
     for(const q of [-1,1]){
       c(room,white,xx,.815,-2.455+q*.184,.158,.026,.177,32);
       b(room,green,xx,.835,-2.455+q*.185,.15,.022,.244)
     }
   });
   for(let j=0;j<2;j++){
     const f=node(room,-2.34,0,.003+j*2.45);
     table(f,0,0,1.518,.87,honey);
     for(const s of [-1,1])bench(node(f,0,0,s*.852,s>0?pi:0),0,0,1.821,ink,1.295);
   }
   counter(node(room,2.834,0,.87,half),0,0,4.189,teal);
   row(8,i=>b(room,steel,2.401,.234+i*.089,.87,.012,.007,4.203));
   pin(room,-.51,1.012,-3.319);pin(led,-.739,2.447,-3.702);pin(image,.9,2.362,-3.641);pin(left,-3.381,2.12,1.03);
 }
 if(id==='mp'){
   const curve=part(0,1.192),stack=[part(0,.101),part(0,.385),part(0,.706)],comb=part(0,1.58);
   line(room);
   arch(curve,ink,-2.474,-3.872,2.161,5.209,4.614,1.24,1.21);
   menu(curve,print.menus,1.416,2.387,.784,3.19,.495,5);
   face(curve,print.sign,-2.478,2.926,-1.216,1.125,.515,-half);
   function hex(g,x,y,z,r,colour){
     for(let j=0;j<6;j++){
       const a=pi*(j+.5)/3;
       b(g,ivory,x+Math.cos(a)*r*.864,y+Math.sin(a)*r*.864,z,r*1.09,.044,.032).rotation.z=a+half;
     }
     if(colour){const o=c(g,colour,x,y,z,r*.934,.023,r*.934,6);o.rotation.x=half;o.rotation.y=half}
   }
   row(7,i=>hex(curve,.02+i*.401,2.989+(i%2?.103:-.106),.752,.251,i===2||i===5?red:null));
   const side=node(curve,-2.488,0,-2.701,-half);
   row(3,i=>hex(side,-.384+i*.377,2.691+(i%2?.096:-.098),0,.245,i===1?red:null));
   counter(room,1.201,.28,2.939,ivory);
   counter(node(room,-2.061,0,-2.216,-half),0,0,2.532,ivory);
   b(room,shine,1.189,.913,.698,2.91,.073,.044);
   row(4,j=>row(17,i=>hex(room,-.143+.168*i,.238+.177*j+(i%2?.07:0),.698,.098,null)));
   for(const [i,g]of stack.entries()){
     arch(g,honey,-2.489,-1.031,.294+.364*i,2.201,1.817,1.419,.091);
     row(6,j=>{const a=half*(.51+j*.124);
       c(g,[wine,ivory,ink][(j+i)%3],-1.07+1.227*Math.cos(a),.476+.364*i,-.624+1.227*Math.sin(a),.077,.178,.096)});
   }
   arch(room,nut,-2.431,-1.039,.064,2.12,1.757,1.37,.23);
   arch(room,espresso,-2.22,-1.05,.283,1.908,1.491,1.148,.795);
   b(room,steel,1.117,1.084,.236,2.655,.075,.804);
   b(room,glass,1.117,1.356,.589,2.655,.512,.02);
   b(room,glass,1.117,1.613,.231,2.655,.024,.739);
   row(12,i=>{row(3,j=>c(room,[honey,oak,nut][j],-.04+i*.21,1.181,.036+.209*j,.091,.093,.073,9))});
   for(const x of [-2.19,-.744,.685]){
     const f=node(comb,x,0,2.16);
     c(f,ivory,0,3.037,0,.551,.124,.551,6);c(f,orange,0,2.961,0,.41,.043,.41,6);
     c(f,ink,0,3.248,0,.014,.346)
   }
   for(const z of [-2.864,-1.707])chair(room,-2.967,z,-half,ivory);
   for(const x of [-1.332,1.58])pair(room,x,2.691,ink,.76,undefined,half);
   pin(room,-1.669,.217,.488);pin(stack[2],-1.847,1.104,.483);pin(curve,-1.963,2.573,.463);pin(room,1.46,.826,.714);
 }
 if(id==='sb'){
   const axle=part(0,.14,.81),glassTop=part(0,.832),sign=part(0,1.405);
   const turf=mat(0x4a661c),x=-1.581;
   face(right,print.road,3.411,1.875,-.426,5.725,1.939,-half);
   b(back,ink,1.68,1.062,-3.89,1.13,2.121,.072);
   b(back,fog,1.68,1.019,-3.833,1.009,2.036,.048);
   counter(room,x,-2.267,2.694,turf);
   for(const vx of [-.671,.671])wheel(axle,nut,x+vx,.548,-1.806,.405);
   const rack=node(glassTop,x,0,-2.273);
   for(const q of [-1,1])for(const r of [-1,1])b(rack,steel,q*1.071,1.459,r*.307,.039,.826,.042);
   b(rack,glass,0,1.445,.3,2.12,.774,.019);
   for(const y of [1.43,1.869])b(rack,steel,0,y,0,2.26,.038,.627);
   for(let i=0;i<7;i++)c(rack,i%2?ivory:oak,-.857+.289*i,1.57,0,.11,.246);
   const cap=new T.Shape().moveTo(-1.36,0).absarc(0,0,1.36,pi,0,true).closePath();
   const rim=piece(sign,new T.ExtrudeGeometry(cap,{depth:.096,bevelEnabled:false}),turf,x,2.124,-2.354);rim.scale.y=.772;
   face(sign,print.cart,x,2.639,-2.251,2.014,.952);
   const shelf=node(left,-3.39,0,1.879,half);
   plankWall(shelf,honey,0,1.642,0,3.943,3.281,54);
   b(shelf,ink,-.833,2.049,.111,1.853,1.993,.077);
   const bottles=await new T.TextureLoader().loadAsync(new URL('assets/stories/spice-shelf-map.webp',import.meta.url).href);
   bottles.colorSpace=T.SRGBColorSpace;
   face(shelf,new T.MeshBasicMaterial({map:bottles}),-.832,2.135,.156,1.818,1.45);
   b(shelf,shine,-.837,1.351,.209,1.862,.028,.16);
   const bar=node(room,-2.342,0,1.795,half);
   counter(bar,0,0,3.772,ink,nut);
   row(15,i=>row(3,j=>{const t=c(bar,(j+i)%3?jet:gold,-1.738+i*.247,.282+.245*j,.418,.133,.02,.133,3);t.rotation.x=half;t.rotation.y=i%2?pi:0}));
   for(const z of [-2.177,.185,2.565])pair(room,2.426,z,ink,1.261);
   pair(room,-.394,2.492,ink,.921);
   pin(right,3.391,1.752,-.919);pin(axle,-.921,.584,-1.802);pin(glassTop,x,1.759,-2.103);pin(room,-1.922,.816,.988);
 }
 if(id==='ro'){
   const lightsOut=part(0,.184,.627),trim=part(0,.343,.351),top=part(0,.947);
   line(room);
   b(room,ivory,-1.26,1.567,-2.961,2.12,3.134,.162);
   b(room,ivory,2.204,1.567,-2.961,1.52,3.134,.162);
   b(room,ivory,.596,2.578,-2.961,1.749,1.048,.162);
   b(room,white,.611,.686,-2.961,1.647,1.369,.162);
   b(room,ink,.61,1.309,-2.811,1.84,.061,.291);
   menu(room,print.order,.46,2.736,-2.683,4.328,.774,5);
   b(room,espresso,.422,.537,-1.722,4.58,.988,.843);
   row(50,i=>{
     const x=-1.801+i*.091;
     b(trim,i%3===0?honey:oak,x,.548,-1.259,.056,.968,.097);
     const h=.26+.575*(i*7%11)/10;
     b(lightsOut,shine,x,.995-h/2,-1.199,.023,h,.044);
   });
   b(top,ivory,.422,1.078,-1.722,4.715,.095,.982);
   face(right,print.food,3.414,2.093,.914,5.08,1.115,-half);
   b(right,oak,3.401,.546,.54,.104,1.091,6.36);
   for(const z of [-.311,1.274,2.855]){
     bench(node(room,3.023,0,z,-half),0,0,1.16,sun,1.157);
     table(room,2.351,z,.833,.852,ivory);
     chair(room,1.709,z,-half,ivory,gold);
     table(room,-2.586,z,.93,0,white);
     for(const s of [-1,1])chair(room,-2.585,z+.54*s,s<0?pi:0,ivory,gold)
   }
   tree=part();
   c(tree,sun,-.412,.282,1.31,.763,.506,.763,44);
   c(tree,sun,-.412,.711,1.31,.382,.514,.382,44);
   c(tree,nut,-.412,1.689,1.31,.078,1.565,.057);
   row(65,i=>{
     const a=i*2.39996,r=.667*Math.sqrt((i+.5)/65);
     const p=piece(tree,new T.IcosahedronGeometry(1,0),i%3?lime:green,-.412+Math.cos(a)*r,2.339+.18*Math.sin(i),1.31+Math.sin(a)*r);
     p.scale.set(.145,.21,.141);
   });
   ring(tree,gold,-.412,2.874,1.31,.71,.024).rotation.x=half;
   row(23,i=>{
     const a=i*2*pi/23;c(tree,i%2?shine:gold,-.412+Math.sin(a)*.707,2.69,1.31+Math.cos(a)*.707,.024,.441-.101*Math.sin(i));
   });
   pin(tree,-.953,.479,1.441);pin(trim,.611,.631,-1.236);pin(lightsOut,1.702,.799,-1.155);pin(room,.57,1.575,-2.911);
 }
 if(id==='rk'){
   const frame=part(-.578,.132),printLayer=part(-1.29,.344),seat=part(-.151,.169);
   const brick=mat(0xd09d71);
   b(right,ivory,3.407,1.662,.218,.042,3.319,7.529);
   for(const [g,side] of [[right,1],[left,-1]]){
     const wall=node(g,side*3.355,0,.044,-side*half);
     row(24,i=>row(23,j=>b(wall,(i*7+j)%3===1?oak:brick,-3.748+j*.334+(i%2?.129:0),.068+i*.141,.018,.323,.13,.047)));
   }
   face(left,print.art,-3.297,1.593,.289,5.876,2.814,half);
   b(frame,nut,3.256,2.017,.207,.12,1.441,5.704);
   b(frame,shine,3.181,2.017,.207,.079,1.371,5.636);
   face(printLayer,print.sign,3.112,2.015,.207,5.561,1.302,-half);
   const benchLine=node(seat,2.916,0,.396,-half);
   bench(benchLine,0,0,5.898,red,1.142);b(benchLine,sun,0,1.082,-.092,5.902,.338,.103);
   for(let i=0;i<4;i++){
     const z=-1.696+i*1.376;table(room,2.129,z,1.126,.786);
     chair(room,1.519,z,-half,wine);
     pair(room,-2.507,z,red,.86,'rails',half);
   }
   for(let i=-1;i<=1;i++)lights(room,.094,3.105,.576+i*2.274,1.798);
   const edge=node(room,.274,0,-2.706);
   counter(edge,0,0,4.596,nut,ink);
   row(5,j=>row(13,i=>b(edge,honey,-2.065+.343*i,.239+.152*j,.425,.162,.143,.046).rotation.z=(i%2?1:-1)*.78));
   menu(room,print.menu,.24,2.439,-3.229,4.521,.772,5);
   register(room,1.001,-2.726);
   pin(left,-3.273,1.83,.392);pin(printLayer,3.108,2.043,.432);pin(seat,2.926,.76,2.456);pin(room,.145,1.055,-2.499);
 }
 if(id==='bir'){
   const skin=part(0,.142,.706),cap=part(0,.871),name=front;
   for(const [x,w]of [[-2.801,1.432],[-.798,.596],[1.959,2.978]]){
     b(back,ink,x,1.698,-3.971,w,3.396,.134);
     plankWall(back,honey,x,2.09,-3.857,w,2.578,Math.round(w*10));
   }
   for(const [x,w]of [[-1.593,.977],[.006,1.034]])plankWall(back,honey,x,2.759,-3.87,w,1.237,10);
   b(back,steel,.011,1.053,-3.974,1.014,2.106,.054);
   c(back,ink,.291,1.002,-3.919,.055,.071).rotation.x=half;
   b(back,ink,1.928,2.46,-3.721,3.071,.62,.124);face(back,print.tv,1.917,2.462,-3.654,2.912,.564);
   b(room,nut,1.775,.517,-2.211,3.252,1.031,.821);
   plankWall(skin,honey,1.774,.555,-1.755,3.252,.938,33);
   b(cap,white,1.775,1.08,-2.212,3.404,.097,.942);
   b(cap,shine,1.775,.997,-1.686,3.213,.038,.037);
   for(const side of [-1,1]){
     const g=side===1?right:left;
     row(10,i=>row(8,j=>b(g,(i+j)%2?ivory:fog,3.391*side,.161+i*.331,-3.49+j,.082,.314,.987)));
     for(const z of [-.082,2.391])pair(room,side*2.423,z,ink,1.181,'rails');
     b(room,ivory,side*2.722,1.675,.936,.298,3.35,.308);b(room,jet,side*2.722,.424,.936,.324,.848,.339);
   }
   bench(room,-2.843,-3.448,1.19,fog,.98);
   table(room,-2.793,-2.692,.844,.644,ink);
   b(name,ink,0,3.036,4.085,5.351,.785,.131);
   face(name,print.name,0,3.032,4.159,5.218,.721);
   pin(back,-1.597,2.427,-3.77);pin(skin,1.396,.643,-1.674);pin(cap,2.371,1.121,-1.822);pin(room,-2.482,.793,-.176);
 }
 if(id==='pp'){
   const pipes=part(),screed=part();fill=part();b(fill,fog,0,.5,0,7.03,1,8.013);
   b(screed,espresso,0,-1.599,0,7.09,.182,8.097);
   b(screed,nut,0,-1.429,0,7.081,.156,8.08);
   const pipe=mat(0xf5f4e9);
   for(const [x,z]of [[-2.9,-3.132],[.93,-3.132],[.93,1.69],[2.816,1.69]]){
     c(pipes,pipe,x,-.636,z,.105,.864);c(pipes,fog,x,-.346,z,.124,.119)
   }
   for(const [a,q]of [[[-2.9,-1,-3.132],[.93,-1,-3.132]],[[.93,-1,-3.132],[.93,-1,3.93]],[[.93,-1,1.69],[2.816,-1,1.69]],[[.93,-1,-1.56],[1.751,-1,-2.37]]]){
     beam(pipes,pipe,a,q,.114);
     for(const p of [a,q])piece(pipes,new T.SphereGeometry(.127,14,10),pipe,...p);
   }
   const divider=node(room,-1.109,0,-.212,half);
   counter(divider,0,0,5.829,jet,oak);
   row(6,i=>row(15,j=>b(divider,ink,-2.714+.385*j+(i%2?.091:0),.202+i*.142,.414,.371,.134,.031)));
   b(room,ink,-2.279,.48,2.609,2.37,.962,.17);b(room,honey,-2.288,1,2.61,2.455,.088,.2);
   for(let i=0;i<3;i++){
     const z=-2.124+i*1.778;pair(room,-2.463,z,i===2?red:lime,1.406,'rails');
     b(room,lime,-1.737,.802,z,.151,.756,1.376);
   }
   const service=node(room,2.154,0,.131,-half);
   counter(service,0,0,5.873,jet,white);
   counter(service,0,-1.001,6.11,ink,ivory);
   b(service,white,-.74,.569,.438,1.516,.887,.061);register(service,2.087,0);
   b(service,glass,-.587,1.298,.361,3.719,.477,.024);
   for(const q of [-2.473,-.65,1.291])b(service,steel,q,1.278,.365,.043,.5,.05);
   b(service,steel,-.587,1.523,.361,3.82,.053,.036);
   menu(service,print.list,-.44,2.565,-.938,5.282,.716,6);
   face(service,print.logo,-.768,1.716,-1.039,2.284,.81);
   face(back,print.logo,-.042,2.121,-3.918,2.146,.729);
   pin(slab,.247,.032,2.706);pin(pipes,.93,-.924,1.68);pin(room,-1.027,.861,.758);pin(room,2.174,1.382,2.174);
 }
 if(id==='bp'){
   const cushions=part(0,.636),tops=part(0,1.09),inlay=part(-.55,.085),tan=mat(0xd39448),charcoal=mat(0x43413f);
   const wall=node(right,3.397,0,0,-half);
   b(wall,nut,0,.583,0,7.98,1.167,.073);
   b(wall,espresso,0,1.194,0,7.98,.093,.16);
   for(const z of [-2.06,2.06]){
     b(wall,espresso,z,2.148,.04,1.613,1.697,.07);
     face(wall,print.cut,z,2.148,.081,1.493,1.591);
   }
   for(const z of [0,-3.406,3.406])menu(wall,print.game,z,2.112,.117,z===0?1.7:1.046,z===0?1.01:.691,1);
   b(wall,wine,0,3.217,.162,7.95,.299,.428);b(wall,red,0,3.045,.396,7.95,.032,.066);
   for(let j=0;j<4;j++){
     const z=-2.89+j*1.907;
     c(room,ink,2.182,.364,z,.066,.719);b(room,jet,2.182,.054,z,.74,.076,.472);
     b(tops,honey,2.182,.77,z,1.581,.076,.752);b(tops,espresso,2.182,.717,z,1.553,.036,.734);
     for(const s of [-1,1]){
       const m=[wine,charcoal,tan,wine][(j+(s===1?1:0))%4];
       b(room,espresso,2.227,.237,z+.657*s,1.697,.463,.548);
       b(room,nut,2.227,.69,z+.892*s,1.72,1.297,.07);
       b(cushions,charcoal,2.227,.473,z+.596*s,1.72,.151,.563);
       for(let k=0;k<3;k++)b(cushions,m,2.227,.682+k*.253,z+.781*s,1.701,.244,.146);
       b(inlay,oak,1.356,.688,z+.887*s,.045,1.356,.09);
     }
     c(room,espresso,1.861,2.863,z,.011,1.078);
     c(room,gold,1.861,2.282,z,.164,.184,.062);c(room,shine,1.861,2.188,z,.135,.023);
   }
   for(let i=0;i<5;i++){
     const z=-2.702+i*1.1;table(room,-1.443,z,1.529,1.071,honey);
     for(const s of [-1,1])chair(room,-1.443+s*1.071,z,half*s,wine,ink,'rails');
   }
   b(room,nut,-1.514,1.108,3.451,3.62,.09,.667);
   for(const x of [-2.63,-1.506,-.383])chair(room,x,2.874,pi,charcoal,ink,'rails');
   pin(room,1.374,.994,-.122);pin(cushions,1.951,1.092,.144);pin(tops,1.934,.789,1.025);pin(right,3.173,2.315,-.173);
 }
 if(id==='ka'){
   const skin=part(0,.043,.612),wheels=part(0,.11,1.352),edge=part(0,.904);
   line(room,5.225);
   const glaze=mat(0xd20922,{roughness:.248}),ochre=mat(0xf8ce45);
   b(left,ochre,-3.403,1.473,0,.06,2.943,7.812);
   face(left,print.paint,-3.363,1.502,.573,6.424,2.618,half);
   b(room,oak,0,.101,-2.055,6.119,.161,.932);
   row(10,i=>b(room,oak,-2.992+i*.664,.582,-2.055,.08,.972,.932));
   b(room,honey,0,.587,-1.58,6.141,.921,.066);
   b(skin,white,0,.589,-1.537,6.143,.914,.065);
   row(8,j=>row(24,i=>{
     const last=i===23||i===0,dx=last?(i===23?-1:1)*.033:0;
     b(skin,(j+i)%9?glaze:red,-2.907+i*.253+(j%2?.052:-.052)+dx,.188+j*.114,-1.488,last?.175:.245,.106,.051);
   }));
   for(const x of [1.027,2.239])wheel(wheels,espresso,x,.568,-1.409,.396);
   b(edge,honey,0,1.089,-2.027,6.318,.092,1.13);
   b(edge,nut,-1.303,1.158,-1.927,3.747,.053,.887);
   b(edge,glass,1.591,1.364,-1.731,2.644,.496,.028);
   for(const x of [.257,1.611,2.923])b(edge,steel,x,1.351,-1.712,.046,.491,.037);
   b(edge,steel,1.589,1.596,-1.773,2.723,.057,.165);
   register(edge,-2.26,-1.984,1.18);
   for(const z of [.249,2.342])pair(room,-2.636,z,espresso,.791,'round');
   b(room,nut,2.996,.49,2.178,.784,.12,2.509);
   for(const z of [1.163,3.192])b(room,ink,2.996,.246,z,.73,.449,.074);
   b(back,jet,-.288,2.319,-3.788,2.432,1.129,.1);
   pin(room,-1.666,.621,-1.567);pin(skin,-.12,.52,-1.481);pin(wheels,1.033,.61,-1.391);pin(left,-3.362,1.747,.714);
 }
 const raise=id==='pp';
 for(const item of parts)join(item);
 const illuminate=shadow(scene,renderer,raise?-1.706:-.261,8.28);
 function draw(v){
   if(!resize(canvas,renderer))return;
   const {lift,yaw,focus}=v;
   const project=plate(canvas,camera,v);
   for(const [g,x,y,z]of moves)g.position.set(lift*x,lift*y,lift*z);
   if(raise){
     slab.position.y=1.726*lift;
     fill.position.y=-1.38;shorten(fill,1.14*(1-ease(.005,.295,lift)));
     for(const g of [room,back,left,right,front,lid])g.position.y=2.416*lift;
   }
   const towards=Math.cos(yaw),side=Math.sin(yaw);
   const scales=[ease(-.48,.183,towards),ease(-.54,.15,side),ease(.57,-.04,side),ease(.61,.94,-towards)];
   const walls=[back,left,right,front];
   // Cut the walls on the lens side before the dolly crosses the shop
   // perimeter. A glass front or an opaque wall should never fill the lens.
   if(tree){
     tree.position.z=2.46*(1-focus);
     shorten(tree,ease(.04,.68,focus));
   }
   const film=!v.inspection,top=film&&camera.position.y>3.245;
   const near=[camera.position.z<0,camera.position.x<0,camera.position.x>0,camera.position.z>0];
   const seal=film?{...v,t:v.t<.5?.122+(v.t-.091)*1.31:.911+(v.t-.926)*1.6}:v;
   enclosure(renderer,seal,closed=>{
     lid.visible=closed&&!top;
     walls.forEach((g,k)=>{
       const facing=[-towards,-side,side,towards][k];
       const cut=film&&near[k]&&facing>.041;
       const limit=cut?ease(.42,.041,facing):1;
       shorten(g,(closed?1:scales[k])*Math.max(limit,ease(.51,1,focus)));
     });
     illuminate([lift,closed,...walls.map(g=>g.scale.y)].join(':'),focus);
     renderer.render(scene,camera);
   });
   return points.map(([g,p])=>project(...g.localToWorld(p.clone()).toArray()));
 }
 return {draw};
}
