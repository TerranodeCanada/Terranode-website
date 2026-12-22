// Subway, Scarborough. An interpretive model in the same coordinate system
// as the landing-page studies. +Z faces the customer. +X is the order end.
// Dimensions are image-derived proportions, not fabrication measurements.
import * as T from './assets/vendor/three-170.js';
import {half,pi,group,mat,block as b,tube,piece,map,surface,join,cabinet} from './counter-kit.js';
import {finish,seed,gradient,terminal,place,print,basic} from './counter-fittings.js';
import {ease,mix,shotAt} from './counter-camera.js';

const vec=(...v)=>new T.Vector3(...v);

async function finishes(renderer) {
 const m=finish(), noise=seed(401),loader=new T.TextureLoader();
 const panels=['boards','order','pickup','arrow','drinks','soda','tea','paper','art','art2','art3'];
 await Promise.all(panels.map(async name=>{
   const texture=await loader.loadAsync(new URL('assets/stories/sq-map-'+name+'.webp',import.meta.url).href);
   texture.colorSpace=T.SRGBColorSpace;
   texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
   m[name]=print(texture);
 }));
 m.wood=mat(0xfff7ea,{map:map(1024,368,(c,w,h)=>{
   c.fillStyle=gradient(c,w,h,['#ccb18b','#e0c9a5','#d7be97','#e4d2b6']);c.fillRect(0,0,w,h);
   for(let k=0;k<4600;k++){
     c.fillStyle=k%2?'#62341411':'#fffcee21';const y=noise()*h;
     c.fillRect(noise()*w*1.4-w*.3,y,noise()*w*.44,.8*noise()+.36);
   }
 })});
 m.tiles=mat(0xfdf7ee,{map:map(1536,1024,(c,w,h)=>{
   c.fillStyle='#655d50';c.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=128)for(let x=0;x<w;x+=256){
    const r=Math.round(noise()*14);
    c.fillStyle='rgb('+(185+r)+','+(179+r)+','+(165+r)+')';c.fillRect(x+1,y+1,255,127);
    for(let j=0;j<330;j++){
     c.fillStyle=j%2?'#55423111':'#fffff920';
     c.fillRect(x+noise()*157,y+1+noise()*126,noise()*98,.9);
    }
   }
 })});
 m.paperWall=mat(0xfcfbf1,{map:map(1200,400,(c,w,h)=>{
   c.fillStyle='#d5d2ca';c.fillRect(0,0,w,h);c.lineWidth=.83;c.strokeStyle='#fffdf7';
   for(let y=0;y<=h;y+=16)for(let x=-30;x<w;x+=60){
     c.beginPath();c.moveTo(x,y);c.lineTo(x+60,y);c.lineTo(x+60+(y%32===0?12:-12),y+16);c.stroke();
   }
 })});
 m.pine=mat(0x005c35);m.line=mat(0x008949);m.pear=mat(0x9bc640);
 m.end=mat(0xf1eee7);m.toe=mat(0x1c2220);m.lime=basic(0xf9fada);
 m.slice=mat(0xc1ae8b);m.bun=mat(0xcc8b3f);m.orange=mat(0xf18535);
 m.cold=mat(0x8ebdb9,{roughness:.26,metalness:.24});
 m.glass.opacity=.32;
 m.rub=mat(0x443f37,{roughness:.71});
 m.mats=[0x506622,0xacbd3e,0xc9461c,0x995e76,0xc5cc68,0xdd9553,0x8eaa37,0xeda944,0xb23329,0x872941,0x356334,0xf9dcad].map((color,i)=>mat(color,{map:map(128,96,(c,w,h)=>{
  c.fillStyle='#a69876';c.fillRect(0,0,w,h);
  for(let j=0;j<540;j++){
    c.fillStyle=['#fffbea','#e1e9df','#b2aa9a','#f3eade','#7b725b'][Math.floor(noise()*5)];
    c.beginPath();c.ellipse(noise()*w,noise()*h,4+noise()*8,2+noise()*(i%2?5:2),noise()*pi,0,2*pi);c.fill();
  }
 })}));
 return m;
}
function line(g,m,a,d,r){
 const v=vec(...a),w=vec(...d),u=w.clone().sub(v);
 const obj=tube(g,m,...v.clone().lerp(w,.5).toArray(),r,u.length(),r,8);
 obj.quaternion.setFromUnitVectors(vec(0,1,0),u.normalize());
}
function tile(g,m,x,z,w,d){
 b(g,m.slice,x,-.101,z,w,.19,d);
 const tile=b(g,m.tiles,x,-.011,z,w,.02,d);
 const uv=tile.geometry.clone();
 tile.geometry=uv;
 const v=uv.attributes.uv;
 for(let i=0;i<v.count;i++)v.setXY(i,v.getX(i)*w/4.5,v.getY(i)*d/3);
}
function shadow(g,m,x,z,w,d,opacity=.6,y=.0064){
 const sm=m.shadow.clone();sm.opacity=opacity;
 surface(g,sm,x,y,z,w,d).rotation.x=-half;
}
function table(g,m,x,z,along=false,count=2){
 const stand=place(g,x,0,z,along?half:0);
 b(stand,m.steel,0,.038,0,.43,.04,.39);
 tube(stand,m.steel,0,.38,0,.049,.705);
 b(stand,m.pale,0,.73,0,.58,.035,.78);
 b(stand,m.porcelain,0,.75,0,.584,.018,.783);
 shadow(stand,m,0,0,1.48,1.16,.5);
 for(const sign of count<2?[1]:[-1,1]){
   const s=place(stand,.492*sign,0,.025,sign===1?half:-half);
   b(s,m.rub,0,.44,0,.41,.082,.393);
   b(s,m.graphite,0,.39,0,.392,.033,.356);
   for(const side of [-1,1]){
     const a=side*.203;
     for(const k of [-1,1])tube(s,m.steel,a,k>0?.40:.202,k*.179,.013,k>0?.796:.407,.013,9);
     line(s,m.chrome,[a,.145,-.179],[a,.145,.179],.013);
   }
   line(s,m.steel,[-.20,.19,.18],[.2,.19,.18],.012);
   b(s,m.porcelain,0,.747,.188,.432,.199,.035).rotation.x=.11;
   shadow(s,m,0,0,.81,.79,.55);
 }
 return stand;
}
function guard(g,m){
 const ends=[-1.41,.29,1.99,2.709];
 const point=t=>[1.052+.562*Math.sin(t*1.309),-.046-.427*(1-Math.cos(t*1.355))];
 const seg=19;
 for(let i=0;i<ends.length-1;i++){
  const a=ends[i],d=ends[i+1],pos=[],uv=[],idx=[];
  for(let j=0;j<=seg;j++){
    const t=j/seg,[y,z]=point(t);
    pos.push(a+.011,y,z,d-.011,y,z);uv.push(0,t,1,t);
    if(j){const k=j*2;idx.push(k-2,k-1,k,k,k-1,k+1)}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  piece(g,geo,m.glass);
  for(const x of (i===0?[a,d]:[d])){
    for(let j=0;j<seg;j++)line(g,m.chrome,[x,...point(j/seg)],[x,...point((j+1)/seg)],.012);
    line(g,m.steel,[x,1.067,-.093],[x,1.497,-.282],.016);
    line(g,m.trim,[x,1.08,-.19],[x,1.405,-.22],.011);
    for(const u of [.06,.54,.93])tube(g,m.edge,x,...point(u),.022,.039).rotation.z=half;
  }
  b(g,m.steel,(a+d)/2,1.6,-.392,d-a,.046,.122);
  b(g,m.white,(a+d)/2,1.577,-.353,d-a-.02,.01,.037);
 }
 for(const x of [ends[0],ends.at(-1)]){
   const curve=[new T.Vector2(-.045,1.05)];
   for(let i=1;i<=seg;i++){const [y,z]=point(i/seg);curve.push(new T.Vector2(z,y))}
   curve.push(new T.Vector2(-.519,1.59),new T.Vector2(-.519,1.052));
   const p=piece(g,new T.ShapeGeometry(new T.Shape(curve)),m.glass,x,0,0);p.rotation.y=-half;
   line(g,m.edge,[x,1.061,-.515],[x,1.592,-.515],.007);
 }
 b(g,m.chrome,.65,1.052,-.06,4.15,.048,.064);
}
function bin(g,m,x,z,w,d,i){
 const y=1.031;
 b(g,m.steel,x,.963,z,w-.017,.13,d-.016);
 b(g,m.chrome,x,y,z,w,.02,d);
 b(g,m.graphite,x,y+.011,z,w-.015,.01,d-.015);
 b(g,m.mats[i%m.mats.length],x,y+.016,z,w-.033,.015,d-.03);
 if(i%8===2){
   line(g,m.steel,[x-.065,y+.023,z+.032],[x+.084,y+.12,z-.054],.013);
   line(g,m.charcoal,[x+.058,y+.10,z-.04],[x+.12,y+.16,z-.089],.014);
 }
}
function counter(m,base,clad,stone,pans,glass){
 // Recessed base, open stainless storage and the front timber panels.
 b(base,m.toe,0,.074,-.472,5.648,.148,.846);
 b(base,m.steel,0,.18,-.464,5.672,.072,.874);
 b(base,m.graphite,0,.553,-.088,5.66,.74,.102);
 b(base,m.steel,0,.566,-.453,5.64,.033,.817);
 b(base,m.steel,0,.901,-.456,5.642,.04,.838);
 for(let i=0;i<=8;i++){
  const x=-2.804+.701*i;
  b(base,m.steel,x,.545,-.461,.044,.797,.86);
  b(base,m.steel,x,.561,-.059,.089,.789,.079);
  if(i===8)continue;
  const cx=x+.353;
  if(i<2||i===7){b(base,m.steel,cx,.55,-.892,.639,.693,.049);b(base,m.toe,cx,.835,-.923,.484,.034,.032)}
  else for(let j=0;j<2;j++)for(const k of [0,1]){
    const a=cx-.158+.314*j,y=.298+.366*k;
    b(base,(i+j)%3?m.pale:m.steel,a,y,-.61,.266,.155,.459);
    b(base,m.porcelain,a,y+.087,-.612,.282,.018,.473);
    b(base,m.cold,a,y,-.844,.084,.034,.009);
  }
 }
 shadow(base,m,0,-.481,8.1,2.61,.96);
 b(base,m.wood,2.81,.553,-.959,.076,.831,1.92);
 b(base,m.steel,2.81,.983,-.964,.081,.033,1.952);
 b(base,m.trim,2.806,.079,-.922,.077,.158,1.855);
 const edges=[-2.844,-1.405,-.104,1.247,2.704,2.842];
 for(let i=0;i<edges.length-1;i++){
  const a=edges[i],d=edges[i+1],x=(a+d)/2;
  b(clad,m.wood,x,.404,-.016,d-a-.008,.546,.05);
  b(clad,m.end,x,.83,-.016,d-a-.008,.257,.05);
 }
 b(clad,m.pine,0,.69,-.012,5.68,.025,.022);
 b(clad,m.line,0,.69,.001,5.659,.012,.009);
 b(stone,m.steel,0,.972,-.452,5.705,.049,.96);
 b(stone,m.stone,0,1.005,-.451,5.71,.032,.964);
 b(stone,m.porcelain,.665,1.047,-.828,4.253,.045,.264);
 b(stone,m.chrome,.647,1.023,-.077,4.164,.038,.102);
 for(let i=0;i<13;i++)for(let j=0;j<3;j++)bin(pans,m,-1.212+.308*i,-.219-.182*j,.302,.177,i*2+j);
 guard(glass,m);
 terminal(stone,m,-2.54,1.025,-.54,pi-.24);
 const pin=place(stone,-2.26,1.025,-.127,.26);
 b(pin,m.trim,0,.067,0,.086,.144,.057);
 b(pin,m.graphite,0,.165,0,.14,.19,.044).rotation.x=-.58;
 b(pin,m.screen,0,.193,.009,.118,.089,.046).rotation.x=-.58;
 b(stone,m.steel,-1.66,1.227,-.436,.403,.418,.52);
 for(let i=0;i<4;i++){
  b(stone,m.toe,-1.66,1.082+.09*i,-.167,.382,.071,.036);
  b(stone,m.chrome,-1.66,1.044+.09*i,-.138,.39,.015,.107);
 }
}

function kitchen(g,m){
 cabinet(g,m,-.83,0,-2.421,3.846,.732);
 b(g,m.trim,1.954,.112,-2.483,1.608,.215,.801);
 for(let k=0;k<2;k++){
  const x=1.485+.812*k,h=k===1?1.996:1.817;
  b(g,m.steel,x,h/2,-2.415,.793,h,.818);
  for(let i=0;i<2;i++){
    const y=h*(.292+.425*i);
    b(g,m.graphite,x,y,-1.993,.731,h*.354,.036);
    b(g,m.cold,x,y,-1.968,.676,h*.315,.026);
    b(g,m.charcoal,x,y,-1.952,.64,h*.28,.018);
    b(g,m.chrome,x,y+h*.153,-1.91,.67,.032,.062);
    for(let j=-1;j<=1;j++){
     b(g,m.steel,x,y+.143*j-.03,-1.925,.632,.012,.023);
     if(k===0||i===1)for(let n=-1;n<=1;n++)tube(g,m.bun,x+n*.18,y+.143*j+.004,-1.933,.032,.136,.029,9).rotation.z=half;
    }
  }
  b(g,m.trim,x,h-.069,-1.991,.76,.124,.022);
  for(let j=0;j<3;j++)tube(g,j?m.cold:m.line,x-.28+.052*j,h-.069,-1.969,.015,.023).rotation.x=half;
 }
 for(const x of [-.465,.38]){
  b(g,m.steel,x,1.137,-2.42,.744,.491,.706);
  b(g,m.trim,x,1.15,-2.046,.669,.373,.048);
  b(g,m.graphite,x,1.155,-2.019,.534,.278,.021);
  b(g,m.chrome,x,1.317,-1.985,.664,.027,.069);
  b(g,m.charcoal,x,1.39,-2.42,.726,.028,.69);
  b(g,m.ice,x+.27,1.28,-1.99,.066,.027,.005);
 }
 const slicer=place(g,-1.345,.89,-2.46,-.27);
 b(slicer,m.steel,0,.05,0,.563,.076,.517);
 b(slicer,m.chrome,0,.196,.037,.341,.277,.255).rotation.x=-.35;
 tube(slicer,m.steel,.077,.42,0,.241,.082).rotation.x=1.22;
 tube(slicer,m.chrome,.077,.447,.056,.194,.011).rotation.x=1.22;
 b(slicer,m.trim,0,.39,.207,.091,.067,.194);
 b(g,m.steel,-2.201,1.27,-2.653,.752,.051,.31);
 for(let j=0;j<2;j++)for(let i=0;i<4;i++)b(g,[m.orange,m.gold,m.line,m.pine][(i+j)%4],-2.455+i*.165,1.039+.34*j,-2.56,.138,.239,.094).rotation.x=-.12;
}
function rails(g,m){
 g=place(g,.114,-.039,-.041);
 b(g,m.end,-.04,2.783,-2.15,5.83,.709,1.53);
 b(g,m.graphite,-.04,2.185,-2.15,5.83,.132,1.475);
 b(g,m.paperWall,-.04,2.623,-1.401,5.814,.763,.065);
 b(g,m.trim,.116,2.461,-1.413,4.64,.685,.119);
  // The emissive map faces the lobby and is deliberately split by bezels.
 surface(g,m.boards,.116,2.461,-1.351,4.6,.662);
 for(let i=0;i<5;i++)b(g,m.trim,-2.205+i*1.16,2.461,-1.344,.019,.685,.034);

}
function lighting(g,m){
 for(const [y,mat] of [[2.621,m.line],[2.608,m.white]]){
   b(g,mat,.055,y,-.075,5.86,.019,.098);
   b(g,mat,2.94,y,-.759,.092,.019,1.445);
 }
 for(const x of [-2.703,-1.357,.39,1.933,2.906])tube(g,m.steel,x,2.866,-.076,.004,.51,.004,6);
 for(const [x,tex,y,h,w] of [[2.54,m.order,2.496,.31,.466],[-2.404,m.pickup,2.515,.31,.491]]){
   const a=place(g,x,y,.096);
   for(const s of [-1,1]){
    tube(a,m.steel,.19*s,.387,0,.005,.429,.005,6);
    surface(a,tex,0,0,s*.016,w,h,s>0?0:pi);
   }
   b(a,m.gold,0,0,0,w+.009,h+.008,.028);
 }
}
function surroundings(m,wall,corner,soda,ceiling){
 b(wall,m.end,.002,1.585,-2.962,5.9,3.17,.143);
 b(wall,m.paperWall,-2.98,1.583,-.623,.117,3.17,4.64);
 b(wall,m.trim,-2.91,2.253,-.78,.023,.099,3.567);
 b(wall,m.end,-2.887,1.063,-1.306,.047,2.109,2.469);
 b(wall,m.steel,-2.864,1.013,-1.679,.055,2.026,.992);
 b(wall,m.toe,-2.91,.069,.023,.05,.139,3.11);
 tube(wall,m.trim,-2.886,2.571,.067,.176,.056).rotation.z=half;
 tube(wall,m.porcelain,-2.851,2.571,.067,.151,.009).rotation.z=half;
 line(wall,m.graphite,[-2.84,2.571,.067],[-2.84,2.673,.065],.008);
 line(wall,m.graphite,[-2.84,2.571,.067],[-2.84,2.603,-.019],.008);
 b(corner,m.pear,3.941,1.569,-2.605,2.017,3.139,.122);
 surface(corner,m.arrow,4.053,1.624,-2.541,1.785,2.121);
 b(corner,m.trim,3.94,.06,-2.536,1.999,.12,.057);
 b(corner,m.pine,3.173,.824,-2.04,.36,1.593,.394);
 for(let i=0;i<5;i++)b(corner,m.pear,3.176,1.56-i*.132,-1.833,.331,.018,.045);
 for(let k=0;k<3;k++)table(corner,m,4.42,-1.835+k*1.56,true);
 b(soda,m.paperWall,.96,1.59,3.138,8.07,3.18,.132);
 b(soda,m.toe,.96,.071,3.062,8.07,.141,.08);
 b(soda,m.trim,-1.78,1.005,2.676,1.173,2.01,.842);
 surface(soda,m.drinks,-1.78,1.02,2.25,1.13,1.88,pi);
 b(soda,m.toe,-.643,.456,2.655,1.092,.92,.736);
 b(soda,m.wood,-.643,.472,2.267,1.023,.778,.049);
 b(soda,m.graphite,-.648,.935,2.652,1.11,.072,.837);
 b(soda,m.steel,-.66,1.564,2.739,.953,1.18,.636);
 surface(soda,m.soda,-.66,1.438,2.411,.921,.902,pi);
 for(const [x,art] of [[1.21,m.art3],[2.052,m.art2]])surface(soda,art,x,1.679,3.054,.626,1.206,pi);
 for(let i=0;i<8;i++)for(let j=0;j<6;j++){
  const lit=(j===2||j===3)&&(i%2===1);
  b(ceiling,lit?m.white:m.pale,-2.48+i,3.214,-2.458+j,.996,.097,.997);
 }
}
function booth(){
 return {eye:vec(3.896,1.55,2.11),look:vec(3.896-Math.sin(.564)*4,1.55,2.11-Math.cos(.564)*4),focal:470,cy:293};
}
function inside(){
 return {eye:vec(2.16,1.57,-1.38),look:vec(-2.82,1.57,2.27),focal:446,cy:293};
}

// A single continuous path. Each shot is calculated directly from the film
// time so rapid reversals need neither physics nor a chain of transitions.
const track=[
 [0,.564,0,5.1,1.4,-.78,42],
 [.12,.564,0,5.1,1.4,-.78,42],
 [.235,.68,.309,10.65,1.365,-.81,39],
 [.295,.58,.406,11.5,1.475,-.747,38],
 [.42,.26,.35,11.9,1.805,-.58,38],
 [.501,-.148,.46,11.44,1.67,-.52,38],
 [.576,-.487,.436,10.576,1.422,-.6,37],
 [.66,-.377,.675,10.5,1.11,-.6,37],
 [.754,.02,1.287,10.884,.62,-.8,37],
 [.825,.958,1.147,10.757,.734,-.696,38],
 [.89,1.793,.586,8.667,1.05,-.569,41],
 [.961,1.966,.123,6.15,1.17,-.416,46],
 [1,1.968,0,5.2,1.42,-.4,50]
];
export function sequence(t){
 const [angle,tilt,radius,height,z,fov]=shotAt(track,t);
 const opening=ease(.114,.27,t),ending=ease(.868,.985,t);
 const peel=ease(.276,.403,t)*(1-ease(.493,.632,t));
 const roof=ease(.199,.321,t)*(1-ease(.848,.951,t));
 const plan=ease(.563,.715,t)*(1-ease(.885,.961,t));
 return {angle,tilt,radius,height,z,fov,opening,ending,peel,roof,plan,fit:1,
  focus:ease(.157,.275,t)*(1-ease(.822,.932,t)),time:t};
}


function dining(scene,m){
 const room=group(scene),floor=group(room),wall=group(room),side=group(room);
 const seats=[];
 const extension=group(room);
 b(extension,m.paperWall,5.963,1.53,1.476,2.15,3.06,.114);
 b(extension,m.toe,5.963,.063,1.405,2.15,.126,.045);
 b(extension,m.end,5.963,3.09,0,2.15,.07,2.946);
 tile(floor,m,0,0,9.8,2.964);
 b(wall,m.paperWall,0,1.53,1.476,9.8,3.06,.114);
 b(wall,m.toe,0,.063,1.405,9.8,.126,.045);
 const prints=[m.tea,m.paper,m.art,m.art2,m.art3];
 for(const [i,x] of [3.693,2.948,2.204,-2.554,-3.31].entries()){
   b(wall,m.pale,x,1.857,1.382,.613,1.224,.055);
   surface(wall,prints[i],x,1.857,1.352,.609,1.22,pi);
 }
 b(side,m.paperWall,0,1.53,-1.472,9.8,3.06,.116);
 b(side,m.toe,0,.063,-1.393,9.8,.126,.043);
 b(wall,m.paperWall,-4.867,1.53,.547,.117,3.06,1.846);
 b(wall,m.paperWall,-4.867,2.635,-.933,.117,.85,1.11);
 b(wall,m.line,-4.839,1.115,-.702,.139,2.23,.665);
 b(wall,m.lime,-5.112,1.115,-1.229,.107,2.23,.604);
 b(wall,m.toe,-4.782,.063,.523,.045,.126,1.806);
 b(wall,m.steel,-4.788,1.455,.604,.051,.734,.414);
 const lid=group(room);
 for(let i=0;i<10;i++){
   b(lid,m.pale,-4.41+i*.98,3.091,0,.977,.075,2.948);
   tube(lid,m.white,-4.38+i*.98,3.046,.407,.091,.02);
 }
 for(let i=0;i<6;i++){
   const g=group(room);
   table(g,m,3.905-i*1.549,.934);
   seats.push(g);join(g);
 }
 [floor,wall,side,lid].forEach(join);
 function arrange(t,aspect){
  const enter=ease(.45,.878,t),finish=ease(.693,.842,t),a=mix(2.926,2.19,ease(0,.62,t));
  const radius=mix(17.8*Math.max(1,1.13/aspect),9.65,ease(.25,.82,t));
  const tilt=mix(.477,.219,t);
  const eye=vec(radius*Math.sin(a)*Math.cos(tilt),radius*Math.sin(tilt)+1.265,radius*Math.cos(a)*Math.cos(tilt));
  const aim=vec(0,1.2,.14);
  extension.visible=finish>.015;
  extension.scale.y=Math.max(.001,finish);
  side.visible=lid.visible=finish>.015;
  side.position.z=-3.6*(1-finish);
  lid.position.y=2.97*(1-finish);
  for(const [i,g] of seats.entries()){
    const k=ease(.065+i*.072,.246+i*.072,t);
    g.position.y=-.88*(1-k);
    g.visible=k>.003;
  }
  eye.lerp(vec(5.546,1.51,-.44),enter);
  aim.lerp(vec(1.446,1.51,2.209),enter);
  return {eye,aim,enter};
 }
 return {room,arrange};
}

export async function makeSubway(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 const m=await finishes(renderer);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.035,85);
 const sun=new T.DirectionalLight(0xfff1db,2.36);
 sun.position.set(3.1,8,4.7);
 sun.castShadow=true;
 sun.shadow.mapSize.set(1536,1536);
 Object.assign(sun.shadow.camera,{top:6,bottom:-6,left:-7,right:7,near:.1,far:23});
 sun.shadow.bias=-.00031;
 sun.shadow.normalBias=.018;
 const bounce=new T.DirectionalLight(0xcceaff,.63);
 bounce.position.set(-6,4,-3);
 const light=new T.HemisphereLight(0xfffcf4,0xffefe3,1.81);
 scene.add(sun,light,bounce);
 const floorShadow=new T.Mesh(new T.PlaneGeometry(56,56),new T.ShadowMaterial({opacity:.165,color:0x453c2f}));
 floorShadow.position.y=-.208;
 floorShadow.rotation.x=-half;
 floorShadow.receiveShadow=true;
 scene.add(floorShadow);
 const shop=group(scene),hall=dining(scene,m);
 const parts=Array.from({length:13},()=>group(shop));
 const [base,clad,stone,pans,glass,back,wall,corner,soda,ceiling,menu,lamps,slab]=parts;
 counter(m,base,clad,stone,pans,glass);
 kitchen(back,m);
 surroundings(m,wall,corner,soda,ceiling);
 rails(menu,m);
 lighting(lamps,m);
 tile(slab,m,.978,.05,8.072,6.25);
 shadow(slab,m,0,-2.381,7.16,2.132,.69);
 for(const part of parts)join(part);
 const from=booth(),to=inside();
 const collapse=(part,t)=>{
   part.visible=t<.999;
   part.scale.y=Math.max(1-t,.001);
 };
 function draw(state){
   const {angle,tilt,radius,height,z,fov,opening=1,ending=0,peel=0,roof=1,plan=0,fit=1,
    focus=1,time=.41,study=false}=state;
   const w=state.w||canvas.clientWidth,h=state.h||canvas.clientHeight;
   if(!(w&&h))return;
   const a=w/h, dpr=state.dpr||Math.min(2,devicePixelRatio,1950/w,1440/h);
   const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
   if(canvas.width!==cw||canvas.height!==ch)renderer.setSize(cw,ch,false);
   const seating=state.seating;
   shop.visible=seating==null;
   hall.room.visible=!shop.visible;
   if(!shop.visible){
     const {eye,aim,enter}=hall.arrange(seating,a);
     sun.intensity=mix(2.41,.91,enter);
     light.intensity=mix(1.95,2.68,enter);
     camera.position.copy(eye);
     camera.lookAt(aim);
     camera.aspect=a;
     camera.fov=mix(33.5,2*Math.atan(Math.min(600,900/a)/1040)*180/pi,enter);
     camera.updateProjectionMatrix();
     camera.projectionMatrix.elements[9]=mix(-.047,.017,enter);
     renderer.render(scene,camera);
     return;
   }
   const wide=!study&&!state.plate&&((w>=820&&a>=1.19)||a>=1.58), progress=opening*(1-ending);
   const room=study?1:ease(.126,.217,time)*(1-ease(.906,.956,time));
   ceiling.position.y=4*room;
   ceiling.visible=room<.08;
   collapse(corner,room);
   collapse(soda,room);
   collapse(wall,roof);
   slab.scale.x=1-.24*room;
   slab.position.x=-.761*room;
   slab.scale.z=1-.26*room;
   slab.position.z=-.656*room;
   slab.visible=back.visible=!study;
   clad.position.z=.743*peel;
   stone.position.y=.298*peel;
   pans.position.y=.672*peel;
   glass.position.y=1.248*peel;
   back.position.z=-.418*peel;
   const off=ease(.03,.87,plan);
   menu.visible=lamps.visible=!study&&off<.998;
   menu.position.y=.92*peel+off*.48;
   menu.position.z=-.45*peel;
   lamps.position.y=1.07*peel+off*.48;
   menu.scale.y=lamps.scale.y=1-off;
   menu.position.y+=2.5*off;
   lamps.position.y+=2.5*off;
   sun.intensity=mix(1.14,2.29,room);
   light.intensity=mix(2.63,1.81,room);
   const margin=wide?1.625:study?1.312:state.plate?1:Math.max(1.03,a*1.40);
   const framing=study?1:1+focus*(.068+.084*Math.abs(Math.sin(angle*2))+.037*plan+.032*ease(.47,.52,time));
   const distance=radius*fit*framing*mix(1,Math.max(1,margin/a),progress);
   const target=vec(0,height,z);
   const eye=vec(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt)).multiplyScalar(distance).add(target);
   camera.position.copy(from.eye).lerp(eye,opening).lerp(to.eye,ending);
   camera.lookAt(from.look.clone().lerp(target,opening).lerp(to.look,ending));
   const cut=Math.min(600,900/a);
   const view=ref=>2*Math.atan(cut/(2*ref.focal))*180/pi;
   camera.aspect=a;camera.fov=mix(mix(view(from),fov,opening),view(to),ending);
   camera.updateProjectionMatrix();
   camera.projectionMatrix.elements[8]=wide?-.276*focus:0;
   const offset=study||state.plate?-.038:wide?-.089:-.292;
   camera.projectionMatrix.elements[9]=mix(mix(2*(from.cy-300)/cut,offset,opening),2*(to.cy-300)/cut,ending);
   camera.updateMatrixWorld();
   renderer.render(scene,camera);
   const project=(x,y,z)=>{
    const p=vec(x,y,z).project(camera);
    return [(1+p.x)*.5*w,(1-p.y)*.5*h];
   };
   return {
    pins:[project(-.63,.69,.017+clad.position.z),project(-.85,1.562+glass.position.y,-.332),project(1.65,1.465+glass.position.y,-.234),
       project(1.368,1.067+pans.position.y,-.387),project(-1.12,1.046+stone.position.y,-.813),project(1.88,1.68,-1.938)],
    routes:[[ [2.52,.73],[1.84,.998],[-1.94,1.01],[-2.46,.58] ],
      [ [2.26,-1.65],[1.96,-1.335],[-1.83,-1.331],[-2.48,-1.581] ]].map(points=>points.map(([x,z])=>project(x,.125,z)))
   };
 }
 return draw;
}
