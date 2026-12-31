// Bluegrass Node. Photo-matched rear elevation, then an illustrative section.
// The model is an account of the two openings, not a measured house plan.
import * as T from './assets/vendor/three-170.js';
import {batch} from './rouge-geometry.js';

const mix=(a,b,t)=>a+(b-a)*t;
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const V=(...v)=>new T.Vector3(...v);
const paper=0xf1ecdf;
// Standalone project pages build synchronously. The homepage can pause
// at the same assembly boundaries when WebGL runs on the UI thread.
export function createHouse(canvas,options){
  const parts=buildHouse(canvas,options);
  let part=parts.next();
  while(!part.done)part=parts.next();
  return part.value;
}
export function* buildHouse(canvas,{studio=false,plate}={}){
  const gl=new T.WebGLRenderer({canvas,alpha:!!plate,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:studio});
  gl.shadowMap.enabled=true;
  gl.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.09,160);
  if(plate)plate.attach(gl,scene);
  else scene.background=new T.Color(paper);
  const sun=new T.DirectionalLight(0xffecd0,2.16);
  sun.position.set(-7,16,9);
  sun.target.position.set(.4,.45,-3);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(studio?2048:1024);
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.1,far:48});
  sun.shadow.normalBias=.02;sun.shadow.bias=-.00022;
  const fill=new T.DirectionalLight(0xfff1de,.85);
  fill.position.set(9,8,-1);
  const sky=new T.HemisphereLight(0xf3f7ff,0xd4bb95,1.52);
  scene.add(sky,sun,sun.target,fill);
  let seed=29;
  function roll(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const cache=new Map(),cuboid=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,14),stone=new T.DodecahedronGeometry(.5,0);
  function mat(color){
    if(typeof color==='object')return color;
    if(!cache.has(color))cache.set(color,new T.MeshStandardMaterial({color,roughness:.87,side:T.DoubleSide}));
    return cache.get(color);
  }
  function group(parent=scene){const g=new T.Group();parent.add(g);return g}
  function mesh(g,geo,c,x,y,z,w,h,d,a=0,b=0,r=0){
    const m=new T.Mesh(geo,mat(c));m.scale.set(w,h,d);m.position.set(x,y,z);
    m.rotation.set(a,b,r);m.castShadow=m.receiveShadow=true;g.add(m);return m;
  }
  const box=(g,c,...args)=>mesh(g,cuboid,c,...args);
  function rod(g,c,p,q,d){
    const a=V(...p),b=V(...q),centre=a.clone().lerp(b,.5),v=b.sub(a);
    const m=mesh(g,cylinder,c,...centre.toArray(),d,v.length(),d);
    m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m;
  }
  function panel(g,c,points,z,depth){
    const shape=new T.Shape(points.map(x=>new T.Vector2(...x)));
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
    return mesh(g,geo,c,0,0,z,1,1,1);
  }
  yield;
  // Material sheets are generated locally. Row alignment is in model space.
  function* material(type){
    const side=768,tex=plate?.surface?.(side,side)||document.createElement('canvas');tex.width=tex.height=side;
    const p=tex.getContext('2d');
    if(type==='brick'){
      p.fillStyle='#ae8870';p.fillRect(0,0,side,side);
      const red=['#8d4839','#914b3b','#a15b46','#894838','#9e533f','#a65944','#934833','#9b4f3c'];
      for(let j=0;j<24;j++)for(let k=-1;k<9;k++){
        const x=(k+(j%2)/2)*96;
        p.fillStyle=red[Math.floor(roll()*red.length)];
        p.fillRect(x,j*32,93,29);p.fillStyle='#67372f86';p.fillRect(x,j*32+27,93,2);
      }
    }else if(type==='roof'){
      for(let j=0;j<18;j++)for(let k=-1;k<10;k++){
        const x=(k+(j%2)*.5)*96,y=j*side/18;
        p.fillStyle=['#504e49','#635d56','#55524f','#595553'][Math.floor(roll()*4)];
        p.fillRect(x,y,97,45);p.fillStyle='#373533';p.fillRect(x,y+41,96,2);
      }
    }else{
      p.fillStyle='#354744';p.fillRect(0,0,side,side);
      const tint=p.createLinearGradient(0,0,0,side);
      ['#a6babc','#b3bfb8','#586b62','#4c5c52','#303b37'].forEach((color,i)=>tint.addColorStop(i/4,color));
      p.fillStyle=tint;p.fillRect(0,0,side,side);
      for(let x=0;x<side;x+=12){p.fillStyle='#344b40a0';p.fillRect(x,.56*side-roll()*60,13,160)}
      p.fillStyle='#f5eddb29';p.beginPath();p.moveTo(0,side);p.lineTo(.66*side,0);p.lineTo(side,0);p.lineTo(.34*side,side);p.fill();
    }
    const pixels=p.getImageData(0,0,side,side);
    for(let i=0;i<pixels.data.length;i+=4){
      if((i&262143)===0)yield;
      const n=(roll()-.5)*(type==='glass'?4:27);
      pixels.data[i]+=n;pixels.data[i+1]+=n;pixels.data[i+2]+=n;
    }
    p.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(tex);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshStandardMaterial({map,roughness:type==='glass'?.24:.84,side:T.DoubleSide});
  }
  const brick=yield* material('brick'),roofMat=yield* material('roof'),glass=yield* material('glass');
  function masonry(g,x,y,z,w,h,d){
    const geo=cuboid.clone(),p=geo.attributes.position,uv=geo.attributes.uv,normal=geo.attributes.normal;
    for(let i=0;i<p.count;i++){
      uv.setXY(i,(Math.abs(normal.getX(i))>.9?z+p.getZ(i)*d:x+p.getX(i)*w)/2.28,(y+p.getY(i)*h)/2.28);
    }
    mesh(g,geo,brick,x,y,z,w,h,d);
  }
  const off=0xf3f0db,trim=0xe0d8c6,black=0x262c30,lead=0x424745,slate=0x333a40,
    pine=0xd59c62,maple=0xe9bd83,ply=0xc79862,oak=0xaa7441,concrete=0xb5afa3,
    sand=0xddceb0,clay=0x99523b,ink=0x172720,brass=0xb78c48,white=0xfaf6e9;
  const main=group(),terrace=group(),garden=group(),terrain=group(),slab=group(),deck=group(),
    frame=group(),roof=group(),ribs=group(),cladding=group(),windows=group(),base=group(),
    inside=group(),stair=group(),forms=group(),shutter=group(),leaf=group(),cut=group();
  const groups=[main,terrace,garden,terrain,slab,deck,frame,roof,ribs,cladding,windows,base,inside,stair,forms,shutter,leaf,cut];
  function frontWindow(g,x,y,z,w,h,style='split'){
    box(g,lead,x,y,z,w+.095,h+.095,.055);
    box(g,glass,x,y,z+.026,w,h,.046);
    for(const sign of [-1,1]){
      box(g,off,x+sign*(w/2-.038),y,z+.077,.075,h,.12);
      box(g,off,x,y+sign*(h/2-.035),z+.077,w,.074,.12);
    }
    if(style==='divided'){
      box(g,off,x,y-h*.127,z+.073,w,.078,.11);
      box(g,off,x,y-h*.31,z+.069,.055,h*.38,.1);
    }else if(style==='slider'){
      for(const t of [-.2,.02,.245])box(g,trim,x+t*w,y,z+.064,.044,h,.085);
      rod(g,black,[x-.144,y-.09,z+.18],[x-.144,y+.17,z+.18],.023);
    }else box(g,off,x,y,z+.075,.049,h,.09);
    if(style!=='slider')box(g,trim,x,y-h/2-.039,z+.059,w+.084,.07,.19);
  }
  yield;
  // High brick gable and the return behind the garden room.
  masonry(main,2.127,2.78,-6.7,4.77,5.47,8.38);
  masonry(main,-2.45,2.71,-8.45,4.42,5.28,4.9);
  const peak=7.04,eave=5.52,run=2.61,pitch=Math.atan((peak-eave)/run);
  for(const [x,z,depth] of [[2.13,-2.51,8.38]]){
    const shape=panel(main,brick,[[x-2.36,5.48],[x+2.36,5.48],[x,peak-.06]],z-depth,depth);
    const uv=shape.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/2.28,uv.getY(i)/2.28);
    for(const s of [-1,1]){
      const y=(peak+eave)/2;
      box(main,roofMat,x+s*run/2,y,z-depth/2,Math.hypot(run,peak-eave)+.04,.17,depth+.61,0,0,-s*pitch);
      box(main,off,x+s*run/2,y-.018,z+.31,Math.hypot(run,peak-eave)+.04,.17,.08,0,0,-s*pitch);
      box(main,trim,x+s*run,eave-.09,z-depth/2,.095,.15,depth+.67);
    }
    box(main,lead,x,peak+.073,z-depth/2,.125,.09,depth+.61);
  }
  box(main,roofMat,-2.495,5.519,-7.075,4.93,.195,2.88,.14);
  box(main,roofMat,-2.495,5.519,-9.82,4.93,.195,2.84,-.14);
  box(main,trim,-2.495,5.326,-5.681,4.93,.145,.097);
  frontWindow(main,2.55,4.87,-2.481,1.31,.9);
  frontWindow(main,2.58,1.54,-2.479,1.3,1.77,'divided');
  frontWindow(main,-2.05,4.78,-5.985,1.28,1.02);
  for(const z of [-4.96,-7.42]){
    box(main,off,4.53,1.51,z,.16,1.68,.89);
    box(main,glass,4.62,1.51,z,.075,1.52,.775);
    box(main,off,4.67,1.29,z,.06,.043,.84);
    box(main,trim,4.62,.62,z,.27,.065,.99);
  }
  box(main,off,4.531,4.55,-8.04,.17,1.02,1.24);
  box(main,glass,4.638,4.55,-8.04,.08,.92,1.14);
  for(const x of [4.47,-4.62])rod(main,trim,[x,.02,-6.1],[x,5.45,-6.1],.081);
  rod(main,0x8a8e8c,[.02,5.32,-3.72],[.02,7.43,-3.72],.145);
  for(const [y,w] of [[7.33,.25],[7.42,.22]])mesh(main,cylinder,lead,.02,y,-3.72,w,.084,w);
  // Detached garden slab. Each plank line is picked up by the shadow camera.
  box(slab,0xab9880,-.01,-.243,-3.385,13.84,.26,17.2);
  box(slab,0xc6b99e,-.01,-.105,-3.385,13.83,.06,17.18);
  for(let j=0;j<12;j++){
    for(let i=0;i<18;i++){
      const w=.76,z=4.94-j*.63,x=(i-8.5)*w;
      if(z<0&&x<-.32)continue;
      box(terrace,[0xd6cfc1,0xc8beae,0xe4ddcf,0xded4c2][Math.floor(roll()*4)],x,-.054,z,w-.013,.075,.619);
    }
  }
  box(terrace,concrete,-2.46,-.035,.178,4.91,.166,.58);
  box(terrace,trim,-2.46,.034,.177,4.9,.056,.575);
  for(let i=0;i<35;i++)box(garden,0xac9474,-6.58,.675,-6.21+i*.262,.11,1.45,.254);
  for(let i=0;i<6;i++)box(garden,oak,-6.56,.701,-6.15+i*1.78,.155,1.57,.15);
  // Patio markers match the pair of chairs and small planter in the last photograph.
  for(const x of [1.27,3.66]){
    box(garden,0x817965,x,.43,-1.62,.66,.067,.69);
    box(garden,0x807c69,x,.79,-1.94,.66,.74,.069,-.13);
    for(const s of [-1,1])for(const t of [-1,1])rod(garden,lead,[x+s*.32,.027,-1.62+t*.34],[x+s*.269,.45,-1.62+t*.26],.03);
    for(const s of [-1,1])box(garden,black,x+s*.344,.644,-1.67,.043,.052,.61);
  }
  mesh(garden,cylinder,lead,2.44,.54,-1.64,.76,.047,.76);
  rod(garden,lead,[2.44,0,-1.64],[2.44,.54,-1.64],.08);
  function tree(x,z,height){
    box(garden,concrete,x,0,z,1.47,.24,1.36);box(garden,0x6b5a45,x,.133,z,1.29,.045,1.18);
    const h=height;
    rod(garden,0x695242,[x,.12,z],[x-.32,h*.42,z-.045],.155);
    for(let i=0;i<12;i++){
      const a=i*2.4,rad=.45+roll()*.71,u=x-.22+Math.cos(a)*rad,v=z+Math.sin(a)*rad,y=h*(.59+roll()*.29);
      rod(garden,0x604735,[x-.32,h*.42,z-.045],[u,y,v],.063);
      for(let k=0;k<7;k++)mesh(garden,stone,[0x546445,0x73805b,0x828961,0x647451][k%4],u+roll()-.5,y+.5*(roll()-.5),v+roll()-.5,.61+roll()*.52,.42+roll()*.44,.81,k,k,i);
    }
  }
  tree(5.52,1.17,3.75);

  yield;
  // Raked addition. The front studs are interrupted by actual openings.
  const x0=-4.63,x1=-.26,centre=(x0+x1)/2;
  const top=x=>2.94+(x-x0)*.254;
  const slope=Math.atan(.254),at=top(centre);
  const rails=[[-4.62,-4.05],[-2.73,-2.27],[-.56,-.27]];
  for(let i=0;i<14;i++)box(deck,pine,x0+.14+i*.313,-.115,-2.96,.069,.225,5.94);
  for(let j=0;j<13;j++)box(deck,[maple,0xe4b77c,0xe1af71][j%3],centre,.013,-j*.45-.27,4.37,.086,.445);
  for(const [a,b] of rails){
    for(let i=a+.038;i<b;i+=.277)box(frame,pine,i,top(i)/2,-.075,.074,top(i),.14);
    box(frame,oak,(a+b)/2,.075,-.07,b-a,.08,.147);
  }
  for(const x of [-4.068,-2.717,-2.3,-.536])box(frame,maple,x,1.137,-.074,.068,2.274,.146);
  box(frame,maple,-3.395,.589,-.06,1.35,.086,.136);
  for(let x=-3.92;x<-2.77;x+=.31)box(frame,pine,x,.31,-.075,.067,.52,.147);
  box(frame,ply,centre,2.518,-.075,4.31,.245,.15);
  for(let i=0;i<14;i++){
    const x=x0+.07+i*.322,h=top(x)-2.64;
    box(frame,maple,x,2.64+h/2,-.078,.07,h,.148);
  }
  box(frame,pine,centre,at-.03,-.08,4.52,.097,.17,0,0,slope);
  for(let s of [-1,1]){
    const x=s===-1?x0+.078:x1-.078;
    const len=s===-1?6:2.48;
    box(frame,oak,x,.068,-len/2,.153,.094,len);
    box(frame,pine,x,top(x)-.051,-len/2,.16,.118,len);
    for(let z=-.13;z>-len;z-=.37){
      if(s===-1&&z<-3.09&&z>-4.6){
        box(frame,maple,x,.65,z,.127,1.3,.064);
        box(frame,maple,x,2.64,z,.127,.54,.064);
      }else box(frame,maple,x,top(x)/2,z,.137,top(x),.068);
    }
  }
  for(const y of [1.34,2.37])box(frame,pine,x0+.08,y,-3.86,.15,.093,1.6);
  for(let i=0;i<36;i++){
    const y=.065+.112*i;
    const a=Math.max(x0,x0+(y-2.94)/.254);
    if(a<x1){
      const strips=y<.566?[[x0,-2.27],[-.56,x1]]:y<2.412?rails:[[a,x1]];
      for(const [u,v] of strips){box(cladding,i%3===0?0x373d43:slate,(u+v)/2,y,.041,v-u,.119,.059,.164);
        box(cladding,black,(u+v)/2,y-.048,.072,v-u,.012,.01);
      }
    }
    if(y<2.951){
      for(const [a,b] of (y>1.31&&y<2.39?[[-6,-4.6],[-3.12,0]]:[[-6,0]]))box(cladding,slate,x0-.038,y,(a+b)/2,.058,.124,b-a,0,0,.066);
    }
    if(y<4.037)box(cladding,slate,x1+.045,y,-1.24,.063,.114,2.47,0,0,-.067);
  }
  for(const x of [x0,x1])box(cladding,black,x,top(x)/2,.018,.106,top(x),.123);
  frontWindow(windows,-3.39,1.509,.033,1.33,1.85,'divided');
  frontWindow(windows,-1.409,1.213,.033,1.756,2.35,'slider');
  box(windows,off,x0-.064,1.84,-3.86,.141,1.108,1.5);
  box(windows,glass,x0-.151,1.84,-3.86,.054,.983,1.365);
  box(windows,off,x0-.19,1.84,-3.86,.096,1.054,.042);
  // Joists run up the mono-pitch. Split them around the skylight curb.
  function slanted(g,color,left,right,z,depth,raise,thick){
    const x=(left+right)/2;
    return box(g,color,x,top(x)+raise,z,(right-left)/Math.cos(slope),thick,depth,0,0,slope);
  }
  const left=x0-.38,right=x1+.27;
  for(let j=0;j<17;j++){
    const z=.35-j*.393;
    for(const [l,r] of (z<-1.84&&z>-3.57?[[left,-2.89],[-1.32,right]]:[[left,right]]))
      slanted(ribs,pine,l,r,z,.087,.036,.19);
  }
  for(const x of [-2.89,-1.32])box(ribs,oak,x,top(x)+.06,-2.7,.1,.21,1.95);
  for(const [a,b,z,d] of [[left,right,-.668,2.235],[left,right,-4.788,2.436],[left,-2.89,-2.68,1.789],[-1.32,right,-2.68,1.789]])
    slanted(roof,black,a,b,z,d,.197,.135);
  slanted(roof,0x66848a,-2.91,-1.3,-2.68,1.89,.316,.049);
  for(const z of [-1.782,-3.576])slanted(roof,lead,-2.955,-1.27,z,.084,.29,.211);
  for(const x of [-2.909,-1.31])box(roof,lead,x,top(x)+.285,-2.68,.096,.21,1.86);
  for(let i=0;i<=12;i++){
    const x=left+i*.407;
    if(x<-2.94||x>-1.29)box(roof,slate,x,top(x)+.286,-2.79,.024,.052,6.29);
  }
  slanted(roof,black,left,right,.45,.12,.13,.321);
  for(const x of [left,right])box(roof,black,x,top(x)+.128,-2.765,.087,.34,6.46);
  for(const x of [-4.18,-2.62,-.86]){
    mesh(roof,cylinder,trim,x,top(x)-.056,.239,.126,.027,.126);
    mesh(roof,cylinder,white,x,top(x)-.08,.239,.105,.021,.105);
  }
  yield;
  // Section at the side door, drawn as a representative slice of the lower level.
  const floor=-2.72;
  box(terrain,0xc5b393,-.02,-1.68,-3.39,13.82,2.575,17.196);
  box(terrain,0x98724b,-.02,-.42,-3.39,13.83,.063,17.196);
  box(base,0x877e6a,.098,floor-.21,-6.81,9.99,.402,8.88);
  box(base,concrete,5.367,floor-.192,-7.49,1.801,.385,5.08);
  box(base,0xdcd0b0,0,floor+.018,-6.738,9.12,.079,8.46);
  box(base,concrete,-4.576,-1.39,-6.738,.201,2.66,8.45);
  box(base,off,0,-1.393,-10.86,9.15,2.68,.202);
  box(base,trim,0,-2.603,-10.756,9.15,.14,.049);
  for(let i=0;i<46;i++){
    const x=-4.405+i*.192;
    box(base,[0xdbc29a,0xe2c8a1,0xe8cda3,0xd7b994][i%4],x,floor+.066,-6.735,.189,.044,8.29);
  }
  for(const [a,b] of [[-10.96,-7.7],[-6.55,-6.083],[-5,-4.565]])box(base,concrete,4.469,-1.354,(a+b)/2,.197,2.66,b-a);
  box(base,concrete,4.469,-.341,-5.555,.197,.561,1.09);
  box(base,concrete,4.469,-1.89,-7.125,.197,1.72,1.158);
  box(base,concrete,4.468,-.312,-7.125,.197,.46,1.18);
  box(base,off,4.5,-.807,-7.125,.154,.587,1.2);
  box(base,glass,4.59,-.807,-7.125,.074,.48,1.04);
  box(base,white,4.63,-.807,-7.125,.057,.527,.036);
  for(const z of [-6.083,-5.018])box(base,off,4.54,-1.6,z,.185,2.185,.086);
  box(base,white,4.54,-.565,-5.551,.176,.1,1.147);
  // Pivot at the jamb instead of translating a door through its opening.
  box(leaf,white,0,0,.482,.065,2.026,.967);
  for(const s of [-1,1]){
    box(leaf,glass,.034*s,.084,.482,.032,1.63,.76);
    for(let j=1;j<=3;j++)box(leaf,off,.065*s,.08,.115+.181*j,.033,1.665,.02);
    for(let j=1;j<9;j++)box(leaf,off,.064*s,-.709+.183*j,.48,.034,.021,.75);
  }
  const metal=0x645d51;
  rod(leaf,metal,[-.083,-.156,.87],[.083,-.156,.87],.055);
  // The photographed kitchen faces the new opening. Fit-out beyond the cut is schematic.
  box(inside,white,.425,-2.188,-10.345,4.76,.87,.729);
  box(inside,0x9a8879,.425,-1.725,-10.343,4.85,.064,.812);
  for(let i=0;i<8;i++){
    const x=-1.64+i*.59;
    box(inside,off,x,-2.133,-9.96,.575,.761,.038);
    box(inside,metal,x+.187,-1.899,-9.929,.16,.023,.028);
    box(inside,white,x,-.826,-10.52,.577,.81,.456);
    box(inside,lead,x+.193,-1.056,-10.276,.026,.172,.019);
  }
  box(inside,black,.54,-2.141,-10.291,.84,.986,.816);
  box(inside,lead,.546,-2.107,-9.87,.77,.552,.04);
  box(inside,trim,.545,-1.903,-9.826,.718,.042,.073);
  box(inside,metal,.546,-1.223,-10.42,.97,.119,.74);
  box(inside,white,1.876,-2.177,-7.739,.805,.91,1.733);
  box(inside,0xb6a68d,1.876,-1.704,-7.739,.892,.074,1.887);
  // Built-in storage with open shelves at both ends.
  box(inside,off,-2.517,-1.518,-10.369,1.41,2.19,.721);
  for(let i=0;i<5;i++)box(inside,trim,-3.844,-2.557+i*.48,-10.36,1.126,.044,.78);
  box(inside,off,-3.319,-1.517,-10.339,.053,2.199,.759);
  for(let j=0;j<4;j++)box(inside,white,-3.043+j*.342,-1.5,-9.985,.321,2.174,.046);
  box(inside,off,-1.963,-1.517,-5.479,.119,2.225,5.67);
  box(inside,off,-3.295,-1.517,-8.29,2.73,2.225,.135);
  box(inside,off,-4.424,-1.517,-5.47,.07,2.225,5.66);
  // Shower quadrant and vanity on the open side of the section.
  box(inside,0xa57852,-4.06,-2.18,-5.27,.67,.875,1.265);
  box(inside,white,-4.06,-1.703,-5.27,.724,.091,1.31);
  box(inside,glass,-4.36,-1.118,-5.27,.082,.877,.842);
  const center=[-4.24,-7.985];
  for(let j=0;j<=14;j++){
    const p=j*Math.PI/28;
    const u=center[0]+Math.cos(p)*1.035,v=center[1]+Math.sin(p)*1.035;
    if(j%7===0)rod(inside,black,[u,-2.601,v],[u,-.624,v],.05);
    if(j){
      const k=(j-1)*Math.PI/28;
      for(const y of [-2.56,-.624])rod(inside,lead,[u,y,v],[center[0]+Math.cos(k)*1.035,y,center[1]+Math.sin(k)*1.035],.064);
    }
  }
  box(inside,white,-3.76,-2.568,-7.544,1.347,.102,1.332);
  box(inside,lead,-3.621,-1.603,-8.146,1.453,2.03,.052);
  box(inside,lead,-4.342,-1.603,-7.527,.052,2.03,1.276);
  yield;
  // Ground, stair and temporary riser forms separate to expose the section.
  box(stair,concrete,5.345,floor+.14,-5.709,1.572,.291,1.56);
  box(stair,concrete,5.331,-1.415,-4.893,1.698,2.77,.175);
  // The two opposite album views both show eight riser forms.
  for(let j=0;j<8;j++){
    const z=-6.673-j*.358,h=.293+(j+1)*.221;
    box(stair,concrete,5.35,floor+h/2,z,1.579,h,.355);
    box(stair,0xd5cfbf,5.35,floor+h,z+.014,1.586,.033,.369);
    box(forms,pine,5.341,floor+h-.111,z+.182,1.635,.18,.04);
    rod(forms,lead,[4.621,floor+.16,z],[6.05,floor+.16,z],.023);
  }
  // Side stringers carry the risers while the outer sheet is lifted away.
  for(const x of [4.609,6.061]){
    box(forms,oak,x,-1.447,-7.928,.083,.171,3.41,Math.atan(.221/.358));
    for(let i=0;i<3;i++){
      const z=-6.69-i*1.249,h=.32+i*.77;
      box(forms,pine,x,floor+h/2,z,.089,h,.081);
    }
  }
  box(cut,concrete,6.18,-1.672,-7.375,.183,2.21,4.978);
  box(cut,trim,6.18,-.561,-7.375,.211,.06,4.983);
  box(forms,ply,5.321,-1.43,-4.996,1.617,2.726,.052);
  for(let j=0;j<5;j++)box(forms,maple,4.622+j*.367,-1.43,-5.044,.076,2.72,.073);
  for(let j=0;j<6;j++)box(forms,pine,5.323,-2.49+j*.443,-5.122,1.575,.095,.064);
  for(let i=0;i<2;i++)box(shutter,ply,6.061,-1.418,-6.18-i*2.343,.06,2.763,2.331);
  for(let i=0;i<10;i++)box(shutter,pine,6.014,-1.432,-5.215-i*.47,.064,2.724,.073);
  for(const part of groups){
    yield;
    batch(T,part);
    for(const m of part.children)m.castShadow=m.receiveShadow=true;
  }
  leaf.position.set(4.514,-1.61,-6.03);
  // Broad, baked contact underneath the model keeps its silhouette legible on paper.
  const shade=plate?.surface?.(384,384)||document.createElement('canvas');shade.width=shade.height=384;
  const ctx=shade.getContext('2d'),grad=ctx.createRadialGradient(192,192,0,192,192,192);
  grad.addColorStop(0,'#3b2c20af');grad.addColorStop(.58,'#43260c52');grad.addColorStop(1,'#37251100');
  ctx.fillStyle=grad;ctx.fillRect(0,0,384,384);
  const ground=new T.Mesh(new T.PlaneGeometry(24,28),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}));
  ground.position.set(.03,-3.061,-3.29);ground.rotation.x=-Math.PI/2;scene.add(ground);

  if(plate?.take)return plate.take({
    renderer:gl,scene,main,terrace,garden,terrain,slab,deck,frame,roof,ribs,cladding,windows,base,inside,stair,
    forms,shutter,leaf,cut,ground,sun,sky,fill,finishes:{glass,brick,roofMat,slate:mat(slate),off:mat(off),trim:mat(trim),
      pine:mat(pine),maple:mat(maple),wood:mat(oak),lead:mat(lead),black:mat(black),concrete:mat(concrete)},
    top,box,rod,slanted,group
  });
  function arrange({open,section,timber,uncover,door}){
    const high=section*17;
    for(const g of [main,cladding,windows,ribs,roof,deck,frame,slab,garden,terrace]){
      g.visible=section<.975;g.position.y=high;
    }
    cladding.position.set(-open*1.08,high,open*1.65);
    windows.position.set(.02,high+.08*open,open*.78);
    roof.position.y=high+open*2.68;
    ribs.position.y=high+open*1.15;
    terrace.position.y=high;
    const drop=.31+.69*ease(section,0,.36);
    terrain.scale.y=drop;
    for(const part of [base,inside,stair,forms,cut]){
      part.visible=section>.015;
      part.scale.y=drop;
    }
    garden.position.y=high;
    terrain.position.y=-.373*(1-drop)-ease(section,.073,.858)*14;
    terrain.visible=section<.94;
    cut.scale.y=drop*(1-uncover);
    cut.position.y=-uncover*2.77;
    cut.visible=section>.02&&uncover<.987;
    stair.scale.y=drop*(1-timber);
    stair.position.y=-timber*2.67;
    stair.visible=section>.02&&timber<.99;
    forms.scale.y=timber;
    forms.position.y=-(1-timber)*2.72;
    forms.visible=timber>.035;
    leaf.visible=section>.35;
    leaf.rotation.y=-door*1.33;
    // Keep the garden side as the consistent datum when the slab is cut.
    ground.position.y=-1.298-1.82*ease(section,0,.36);
  }
  let width,height;
  function render(o={}){
    const w=o.width||canvas.clientWidth,h=o.height||canvas.clientHeight;
    if(!w||!h)return;
    if(w!==width||h!==height){
      width=w;height=h;
      if(!plate){
        gl.setPixelRatio(o.width?1:Math.min(devicePixelRatio,1.7));
        gl.setSize(w,h,false);
      }
      camera.aspect=w/h;
    }
    const t=o.t??.25;
    const reveal=ease(t,.538,.727),strip=ease(t,.74,.861);
    const open=o.open??ease(t,.135,.34)*(1-ease(t,.375,.507));
    const section=o.section??reveal;
    arrange({open,section,timber:o.timber??strip,uncover:o.uncover??ease(t,.585,.732),door:o.door??ease(t,.746,.822)*(1-ease(t,.83,.9))});
    const focus=V(0,1.76,0);
    if(o.angle!=null){
      const {angle,tilt,zoom=1}=o;
      const detail=section*(o.timber??0);
      focus.set(mix(-.35,1.4,section)+detail*3.18,mix(1.58,-1.24,section),mix(-2.49,-6.76,section)-detail*.36);
      const dist=29;
      const u=Math.cos(tilt);
      camera.position.set(Math.sin(angle)*u*dist,Math.sin(tilt)*dist,Math.cos(angle)*u*dist).add(focus);
      const span=mix(8.92,5.34,section)*Math.max(1,1.49/camera.aspect)/zoom;
      camera.fov=2*Math.atan(span/dist)*180/Math.PI;
    }else{
      // First pose is calibrated to the 4:3 frame of the rear garden.
      const out=ease(t,.016,.363),orbit=ease(t,.301,.68),turn=ease(t,.635,.788),close=ease(t,.734,1);
      const a=-.638*out+1.617*orbit-.275*turn+2.418*ease(t,.787,.987);
      const r=mix(12+9*out-3.61*reveal,3.9,close);
      focus.set(-1.318*out+1.46*orbit+.91*reveal,1.76+.78*out-3.695*reveal,-3.276*out-3.57*reveal);
      focus.lerp(V(5.38,-1.19,-6.94),ease(t,.713,.948));
      camera.position.set(Math.sin(a)*r,mix(1.76+10.37*out-3.11*reveal,1.79,close),Math.cos(a)*r);
      camera.position.x+=focus.x;camera.position.z+=focus.z;
      // A second, closer pass looks into the stair opening from its high end.
      camera.fov=68.88-29.05*out-4.85*reveal+20.4*close;
      camera.fov=2*Math.atan(Math.tan(camera.fov*Math.PI/360)*4/3/camera.aspect)*180/Math.PI;
    }
    if(o.eye){camera.position.set(...o.eye);focus.set(...o.look);camera.fov=o.fov}
    // Pull back the near shutter so the exposed boards stay legible from the side.
    const showForms=o.timber??strip;
    const shutterHeight=showForms*ease(camera.position.y,1,4)*.18+showForms*ease(camera.position.x,8.65,5.4)*.82;
    shutter.visible=shutterHeight>.01;
    shutter.scale.y=shutterHeight;
    shutter.position.y=-(1-shutterHeight)*2.77;
    camera.lookAt(focus);camera.updateProjectionMatrix();
    gl.render(scene,camera);
  }
  return render;
}
