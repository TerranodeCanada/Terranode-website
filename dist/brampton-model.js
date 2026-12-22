import {plate,resize,enclosure} from './restaurant-optics.js';
import * as T from './assets/vendor/three-170.js';
import { planting, strips, finCount, lengths } from './brampton-plan.js';

// x across the kitchen, positive z towards the storefront. All extents are
// proportions for the open cutaway, not site measurements.
export const cameras = {
  room:    { x:0, y:1.26, z:.08, yaw:-.78, pitch:.252, range:29, span:9.52, height:6.24 },
  counter: { aspect:4/3, x:0, y:1.844, z:-2.46, yaw:-.012, pitch:-.044, range:3.94, span:4.88, height:3.66 },
  seat:    { aspect:4/3, x:2.1, y:1.39, z:1.3, yaw:-Math.PI/2, pitch:.008, range:6.48, span:5.49, height:4.118 },
  grid:    { aspect:.75, x:1.505, y:2.52, z:-.117, yaw:-Math.PI, pitch:-.80, range:1.81, span:1.97, height:2.627 },
  layers:  { x:0, y:0, z:.9, yaw:-.96, pitch:.27, range:8, span:3.73, height:2.47 }
};
const white = 0xfff7e5;
const dark = 0x24262a;
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(x,b));
export async function makeRoom(canvas){
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(30,1,.04,90);
  const daylight=new T.HemisphereLight(0xfff7ec,0xd6ccbf,1.57);
  const sun=new T.DirectionalLight(0xffe7c6,2.18);
  sun.position.set(-4,7,5);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{top:5.4,bottom:-5,left:-5,right:5,near:.4,far:20});
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.normalBias=.008;
  sun.shadow.bias=-.00024;
  const side=new T.DirectionalLight(0xd4e8ff,1.05);
  side.position.set(4,4,-2);
  scene.add(daylight,sun,side);
  const group=(parent=scene,x=0,y=0,z=0)=>{
    const g=new T.Group();
    g.position.set(x,y,z); parent.add(g); return g;
  };
  const cut=group(), shell=group(cut), fit=group(cut), bench=group(cut);
  const beams=group(cut), panels=group(cut), plantingBed=group(cut);
  const soffit=group(beams), kitchen=group(beams), finsTop=group(beams), built=group(cut), rough=group(cut), roof=group(cut), shopfront=group(cut);
  const exploded=group(), levels=Array.from({length:4},()=>group(exploded));
  const flat=opts=>new T.MeshBasicMaterial(opts);
  const materials=new Map();
  function material(value){
    if(value.isMaterial) return value;
    if(!materials.has(value)) materials.set(value,new T.MeshStandardMaterial({color:value,roughness:.8}));
    return materials.get(value);
  }
  let seed=1381;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const paint=(width,height,draw)=>{
    const c=document.createElement('canvas');
    c.width=width;c.height=height;
    draw(c.getContext('2d'),width,height);
    const t=new T.CanvasTexture(c);
    t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const timber=paint(512,512,(c,w,h)=>{
    c.fillStyle='#c38c5a';c.fillRect(0,0,w,h);
    for(let j=0;j<2400;j++){
      c.strokeStyle=random()<.52?'#49200d20':'#ffdeb41c';
      c.lineWidth=random()*2;
      const x=random()*w,y=random()*h;
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+4,y+50,x-3,y+106,x,y+244);c.stroke();
    }
  });
  const wood=new T.MeshStandardMaterial({map:timber,color:0xffebdf,roughness:.57});
  const end=new T.MeshStandardMaterial({map:timber,color:0xc5aaa1});
  const nickel=new T.MeshStandardMaterial({color:0xdddeda,roughness:.32,metalness:.4});
  const seating=new T.MeshStandardMaterial({color:0x807977,roughness:.85});
  const rail=new T.MeshStandardMaterial({color:0x444449,metalness:.25,roughness:.43});
  const light=new T.MeshStandardMaterial({color:white,emissive:0xffe6a6});
  const blue=paint(512,256,(c,w,h)=>{
    c.fillStyle='#344978';c.fillRect(0,0,w,h);
    for(let n=0;n<7200;n++){
      const x=random()*w,y=random()*h,r=1+random()**4*26;
      c.fillStyle=['#edc99524','#f6e0ca29','#2123423a','#637bc339'][n%4];
      c.beginPath();c.ellipse(x,y,r*.6,r,.84,0,Math.PI*2);c.fill();
    }
    const b=c.createLinearGradient(0,0,0,h);
    b.addColorStop(0,'#fff1bb'); b.addColorStop(.19,'#ffd6aa52'); b.addColorStop(.57,'#18255432'); b.addColorStop(1,'#efc69066');
    c.fillStyle=b;c.fillRect(0,0,w,h);
  });
  const fascia=new T.MeshStandardMaterial({map:blue,emissiveMap:blue,emissive:0xffddbf,roughness:.34});
  const tiled=paint(1050,740,(c,w,h)=>{
    c.fillStyle='#e5d5b9';c.fillRect(0,0,w,h);
    for(let i=0;i<35;i++) for(let j=0;j<12;j++){
      c.fillStyle=i%5===1?'#efb351':j%2?'#c5b985':'#284f80';
      c.fillRect(i*30,j*62,29,61);
      c.fillStyle=`rgba(255,245,212,${random()*.13})`;
      c.fillRect(i*30,j*62,29,61);
    }
  });
  const tiles=new T.MeshStandardMaterial({map:tiled,roughness:.36});
  const floorMap=paint(688,1184,(c,w,h)=>{
    c.fillStyle='#978777';c.fillRect(0,0,w,h);
    for(let i=0;i<7;i++)for(let j=0;j<12;j++){
      c.fillStyle=['#c7bcab','#d2c4b3','#ccbdab','#c1b5a3'][Math.floor(random()*4)];
      c.fillRect(i*w/7,j*h/12,w/7-1.25,h/12-1.25);
    }
    for(let i=0;i<w*h*.14;i++){
      c.fillStyle=i%2?'#65433314':'#ffffff22';
      c.fillRect(random()*w,random()*h,1.7,1.7);
    }
    // Band of small patterned tile at the change of floor in front of the counter.
    c.fillStyle='#f3e4c7';c.fillRect(0,336,w,210);
    for(let x=0;x<w;x+=14)for(let y=0;y<15;y++)if((x/14+y)%2===0){
      c.fillStyle=(x/14%4===y%4)?'#403631':'#695d4f';c.fillRect(x,336+y*14,13,13);
    }
  });
  const floor=new T.MeshStandardMaterial({map:floorMap,roughness:.57});
  const concrete=material(0xa6a097);
  // Batch repetitive rails and fins. Linework shares the exact vertices.
  const cube=new T.BoxGeometry(), edges=new T.EdgesGeometry(cube).attributes.position;
  const lineInk=new T.LineBasicMaterial({color:0xffedc0,transparent:true,depthWrite:false});
  const index=new Map(), solids=[], drawings=[];
  function box(parent,mat,x,y,z,w,h,d,ink=true){
    if(!index.has(parent)) index.set(parent,{batches:new Map(),lines:[]});
    const {batches,lines}=index.get(parent);
    const m=material(mat);
    if(!batches.has(m)) batches.set(m,[]);
    batches.get(m).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
    if(ink) for(let i=0;i<edges.count;i++) lines.push(x+w*edges.getX(i),y+h*edges.getY(i),z+d*edges.getZ(i));
  }
  function mesh(p,g,m,x,y,z){
    const a=new T.Mesh(g,material(m));a.position.set(x,y,z);p.add(a);solids.push(a);return a;
  }
  const plane=new T.PlaneGeometry();
  function face(p,m,x,y,z,w,h,tilt=0,yaw=0){
    const a=mesh(p,plane,m,x,y,z);a.scale.set(w,h,1);a.rotation.set(tilt,yaw,0);return a;
  }
  function pipe(p,m,x,y,z,r,len,axis){
    const a=mesh(p,new T.CylinderGeometry(r,r,len,32),m,x,y,z);
    if(axis==='x') a.rotation.z=Math.PI/2;
    if(axis==='z') a.rotation.x=Math.PI/2;
    a.castShadow=a.receiveShadow=true;return a;
  }
  const halo=paint(256,256,c=>{
    const grd=c.createRadialGradient(128,128,0,128,128,128);
    grd.addColorStop(0,'#fff');grd.addColorStop(.63,'#ffffff79');grd.addColorStop(1,'#fff0');
    c.fillStyle=grd;c.fillRect(0,0,256,256);
  });
  function wash(color,opacity,map=halo){
    return flat({color,map,opacity,transparent:true,depthWrite:false});
  }
  const shadow=wash(0x29150a,.52), pool=wash(0xffc063,.5), gold=wash(0xffc465,.28);
  const cone=paint(192,256,c=>{
    for(let i=1;i<=256;i++){
      const half=11+i*.36,g=c.createLinearGradient(96-half,0,96+half,0);
      g.addColorStop(0,'#fff0');g.addColorStop(.14,'#ffedc4c9');g.addColorStop(.5,'#fff5d4');g.addColorStop(.86,'#ffecd7c9');g.addColorStop(1,'#fff0');
      c.fillStyle=g;c.globalAlpha=(1-i/256)**1.38;c.fillRect(0,i-1,192,1);
    }
  });
  const beam=wash(0xffebbc,1,cone);
  // Keep a clear cut at the shopfront so the room reads from outside.
  box(shell,0x674432,0,-.164,0,4.423,.165,7.524);
  box(shell,0xe1caa9,0,-.043,0,4.43,.072,7.53);
  const slab=face(shell,floor,0,0,0,4.3,7.4,-Math.PI/2);
  slab.receiveShadow=true;
  box(shell,0xe2d8c9,2.208,1.545,0,.116,3.09,7.4);
  box(shell,0xe2d8c9,-.696,1.545,-3.755,2.908,3.09,.11);
  box(shell,0xe2d8c9,1.97,1.545,-3.755,.36,3.09,.11);
  box(shell,0xe2d8c9,1.274,2.635,-3.755,1.033,.91,.11);
  box(shell,0xd5c7b5,-2.204,1.48,-3.25,.108,2.96,.9);
  const duct=group(shell,1.09,3.034,1.23);
  pipe(duct,rail,0,0,0,.132,4.91,'z');
  for(let i=0;i<20;i++)pipe(duct,0x252327,0,0,i*.247-2.37,.137,.013,'z');
  pipe(shell,rail,-.38,3.026,-1.38,.103,3.19,'x');
  // The single tile texture wraps the three pieces around the actual opening.
  function wallPiece(x,y,w,h){
    const tile=tiled.clone();
    tile.offset.set((x+2.15)/4.3,y/3.09);tile.repeat.set(w/4.3,h/3.09);
    const m=tiles.clone(); m.map=tile;
    face(fit,m,x+w/2,y+h/2,-3.697,w,h).receiveShadow=true;
  }
  wallPiece(-2.15,0,2.91,3.09);wallPiece(1.79,0,.36,3.09);wallPiece(.76,2.18,1.03,.91);
  // A short glimpse through to the stainless cooking line.
  box(fit,0xb3bdbe,1.275,1.1,-4.02,1.12,2.2,.04);
  box(fit,0xb5bcba,1.275,.5,-3.9,1.02,.86,.23);
  box(fit,nickel,1.275,1.98,-3.905,1.02,.32,.26);
  for(const x of [.754,1.794]) box(fit,white,x,1.10,-3.663,.046,2.2,.14);
  box(fit,white,1.274,2.18,-3.663,1.08,.045,.14);
  box(fit,end,-.72,.43,-3.42,2.8,.86,.54);
  for(let i=0;i<6;i++){
    box(fit,wood,-1.888+.466*i,.49,-3.14,.458,.72,.036);
    box(fit,nickel,-1.724+.466*i,.756,-3.112,.014,.122,.02,false);
  }
  box(fit,white,-.72,.896,-3.412,2.81,.072,.563);
  box(fit,nickel,-1.93,.815,-2.84,.397,.2,.48);
  pipe(fit,nickel,-2.09,1.025,-2.84,.018,.25);
  pipe(fit,nickel,-2.015,1.143,-2.84,.018,.18,'x');
  box(fit,white,-1.918,.975,-2.39,.43,.064,.53);
  face(fit,shadow,-.46,.008,-1.85,4.11,1.2,-Math.PI/2);
  box(built,0x675442,-.469,.084,-1.768,3.25,.156,.68);
  box(built,fascia,-.119,.459,-1.768,2.597,.733,.704);
  box(built,white,-1.786,.513,-1.768,.716,1.021,.783);
  box(built,white,-.461,.951,-1.768,3.372,.235,.785);
  box(built,light,-.122,.828,-1.403,2.61,.017,.029,false);
  box(built,light,-1.423,.454,-1.406,.016,.752,.02,false);
  face(built,pool,-.166,.013,-1.34,3.309,.75,-Math.PI/2);
  // Alternating drops between the fins, with the rear pools falling on the tile.
  box(soffit,0x28272b,0,2.926,-2.434,4.31,.208,2.543);
  box(soffit,0x353238,0,3.27,-2.434,4.31,.46,2.543);
  box(kitchen,0xc6baab,-2.201,1.6,-2.1,.10,3.2,2.6);
  box(kitchen,0x302c2b,0,3.33,-.27,4.55,.06,2.08);
  box(kitchen,0x2a2625,0,3.255,-1.98,4.55,.06,1.51);
  box(kitchen,0xb2a79b,2.125,.63,-2.3,.02,1.26,2.8);
  box(kitchen,nickel,2.108,1.26,-2.3,.016,.051,2.8);
  // April test. The counter is an open carcass at this point.
  box(rough,0xc7a179,-.462,.07,-1.73,3.29,.14,.692);
  box(rough,0xeee6d8,-.46,.55,-1.402,3.361,.91,.046);
  box(rough,wood,-.46,.55,-2.101,3.361,.91,.047);
  for(let i=0;i<5;i++)box(rough,wood,-2.1+i*.823,.55,-1.767,.042,.91,.713);
  box(rough,nickel,.16,.424,-.94,2.32,.82,.36);
  box(rough,0xcdcccc,.16,.79,-.74,2.325,.135,.055);
  for(let i=0;i<4;i++)pipe(rough,0x545451,-.97+i*.75,.808,-.709,.012,.016,'z');
  // Deck and front glazing appear only when looking back from below.
  box(roof,0x17191c,0,3.42,.3,4.54,.07,7.13);
  box(roof,0x17191c,2.208,3.26,0,.116,.38,7.4);
  box(roof,0x17191c,0,3.209,3.78,4.54,.565,.09);
  for(let i=0;i<35;i++) box(roof,0x25272b,0,3.37,-2.99+i*.20,4.57,.066,.072,false);
  box(shopfront,0xf6eddb,0,.431,3.742,4.42,.86,.089);
  box(shopfront,0x2d2924,0,2.81,3.744,4.42,.53,.102);
  const glass=flat({color:0xfff5dc});
  box(shopfront,glass,0,1.69,3.78,4.389,1.731,.024);
  for(let i=0;i<8;i++)box(shopfront,rail,2.114-i*.603,1.686,3.741,.026,1.74,.036);
  for(let j=0;j<2;j++)box(shopfront,rail,0,.832+j*1.723,3.699,4.399,.04,.04);
  box(shopfront,0xece2d3,2.093,1.571,3.667,.135,3.16,.12);
  box(fit,0x76797a,1.28,1.899,-3.866,.899,.128,.188);
  box(fit,0x525152,1.27,.921,-3.844,.941,.049,.19);
  for(let i=0;i<5;i++) pipe(fit,dark,.895+i*.189,.834,-3.758,.032,.075,'z');
  for(let i=0;i<7;i++)box(fit,0x747b7a,1.275,1.04+i*.118,-3.98,1.02,.006,.009,false);
  for(let i=0;i<3;i++)box(fit,0xe1e5dc,1.275,1.14+i*.236,-3.968,.005,.226,.011,false);
  const pitch=4.3/finCount;
  const comb=[];
  for(let i=0;i<finCount;i++){
    const fin=group(beams);
    comb.push(fin);
    box(fin,i%3?wood:end,-2.15+pitch*(i+.5),2.69,-2.434,.054,.268,2.531);
  }
  strips.forEach((slot,i)=>{
    const x=slot*pitch-2.15, len=lengths[i]*2.515;
    box(beams,light,x,2.577,-3.69+len*.5,.052,.043,len);
    box(finsTop,light,x,2.802,-3.69+len*.5,.051,.026,len,false);
    face(finsTop,gold,x,2.828,-3.69+len*.5,.205,len+.125,-Math.PI/2);
    if(i===4) face(beams,beam,x,2.386,-3.676,.427,.42);
    else face(beams,beam,x,1.98,-3.676,.63,1.22);
    face(beams,gold,x,2.55,-3.69+len*.5,.24,len+.11,Math.PI/2);
    face(beams,gold,x,.01,-1.24,.74,1.39,-Math.PI/2);
  });

  // Local X runs down the long wall. The front of a panel faces the aisle.
  function rightWall(root){
    const g=group(root,2.147,0,1.3);
    g.rotation.y=-Math.PI/2;
    return g;
  }
  const seat=rightWall(bench), wall=rightWall(panels), garden=rightWall(plantingBed);
  const trellis=rightWall(beams), boxes=rightWall(beams);
  box(seat,end,0,.108,.316,4.78,.216,.57);
  box(seat,wood,0,.652,.042,4.8,1.30,.084);
  box(seat,end,0,1.3,.059,4.807,.033,.118);
  face(seat,shadow,0,.008,.50,5.17,1.17,-Math.PI/2);
  // Round the cushion seams without a post-processing pass.
  function pad(x){
    const shape=new T.Shape(),w=.594,h=.137,r=.043;
    shape.moveTo(-w+r,-h);
    shape.lineTo(w-r,-h);shape.quadraticCurveTo(w,-h,w,-h+r);
    shape.lineTo(w,h-r);shape.quadraticCurveTo(w,h,w-r,h);
    shape.lineTo(-w+r,h);shape.quadraticCurveTo(-w,h,-w,h-r);
    shape.lineTo(-w,-h+r);shape.quadraticCurveTo(-w,-h,-w+r,-h);
    const cushion=mesh(seat,new T.ExtrudeGeometry(shape,{depth:.55,bevelThickness:.018,bevelSize:.004,bevelSegments:3,curveSegments:4}),seating,x,.342,.109);
    cushion.receiveShadow=cushion.castShadow=true;
  }
  for(let i=0;i<4;i++) pad(-1.8+1.2*i);
  for(let i=0;i<3;i++)box(trellis,wood,0,2.604,.03+i*.606,4.8,.163,.058);
  for(let i=0;i<=8;i++){
    box(trellis,wood,-2.367+i*.59175,2.604,.636,.066,.163,1.212);
    if(i%4===0)pipe(trellis,dark,-2.367+i*.59175,2.877,1.14,.009,.4);
  }
  // Two texture regions sampled directly from the seating elevation.
  const mainTexture=await new T.TextureLoader().loadAsync('./assets/stories/br-bench-1280.webp');
  mainTexture.colorSpace=T.SRGBColorSpace;
  mainTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  function leafTexture(x,y,w,h){
    const map=mainTexture.clone();
    map.offset.set(x,1-y-h);map.repeat.set(w,h);
    return new T.MeshStandardMaterial({map,roughness:.84,emissiveMap:map,emissive:0x636b50});
  }
  const flora=[leafTexture(.139,.372,.177,.172),leafTexture(.716,.369,.166,.18)];
  // A handful of true projecting sprigs gives the planted faces depth edge-on.
  const leafGeometry=new T.BufferGeometry();
  leafGeometry.setAttribute('position',new T.Float32BufferAttribute([
    0,-1,0,-.87,-.25,0,-.82,.4,0,0,1,0,.82,.4,0,.87,-.25,0,0,0,.47
  ],3));
  leafGeometry.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]);
  leafGeometry.computeVertexNormals();
  const foliageMap=await new T.TextureLoader().loadAsync('./assets/stories/br-green-860.webp');
  foliageMap.colorSpace=T.SRGBColorSpace;
  foliageMap.anisotropy=4;
  foliageMap.offset.set(.095,.608);foliageMap.repeat.set(.319,.161);
  const fernFace=new T.MeshStandardMaterial({map:foliageMap,emissiveMap:foliageMap,emissive:0x717857});
  const leafMat=new T.MeshLambertMaterial({side:T.DoubleSide});
  function leaves(root,x,y,z,w,h,falling){
    const count=falling?1216:270, leaf=new T.InstancedMesh(leafGeometry,leafMat,count);
    const dummy=new T.Object3D();
    for(let i=0;i<count;i++){
      const a=random(),b=random(),c=random()**2;
      const l=falling?.013+c*.017:.009+c*.043;
      dummy.position.set(x+w*(a-.5),y+(falling?-l*.65:h*(b-.5)),z+(falling?h*(b-.5):.005));
      dummy.scale.set(l*.35,l,l*.21);
      dummy.rotation.set(random()*1.36,random()*3,falling?(random()-.5)*.9:random()*3);
      if(falling){
        // Paired leaves along each hanging spray, with shorter tips.
        const stem=Math.floor(i/16),t=Math.floor((i%16)/2)/8,sign=i%2?1:-1;
        const wave=v=>(Math.sin(v*451.23+8.711)+1)/2;
        const len=.034+.104*wave(stem*3+11.3);
        dummy.position.set(x+w*(wave(stem*1.11)-.5)*.96+sign*l*.59,
          y-t*len-l*.25,z+h*(wave(stem*1.527)-.5)*.97+Math.sin(stem)*t*.021);
        dummy.scale.set(l*.48,l*(1-t*.38),l*.5);
        dummy.rotation.set(a*.8,b*1.57,sign*(.62+.43*a));
      }
      dummy.updateMatrix();leaf.setMatrixAt(i,dummy.matrix);
      const palette=falling?[0x779721,0x37591b,0x77a820,0xbed744,0x49600f,0x568223]:[0x7c9a23,0x28521b,0x829326,0x344f14,0x477124,0xe6d48b,0x384820];
      leaf.setColorAt(i,new T.Color(palette[Math.floor(random()*palette.length)]));
    }
    root.add(leaf);solids.push(leaf);
  }
  for(let i=0;i<8;i++)for(let j=0;j<2;j++){
    const x=(i-3.5)*.59175, z=.333+j*.606;
    if(!((j===1&&i===0)||(j===1&&i===3)||(j===0&&i===7)))
      box(boxes,planting[j][i]?wood:end,x,2.655,z,.541,.046,.56,false);
  }
  const pockets=[];
  planting.forEach((row,j)=>row.forEach((filled,i)=>{
    const x=(i-3.5)*.59175, z=.333+j*.606;
    if(!filled)return;
    const pocket=group(garden);
    pockets.push({pocket,i,j});
    box(pocket,0x385318,x,2.59,z,.534,.134,.55);
    face(pocket,fernFace,x,2.518,z,.534,.55,Math.PI/2);
    leaves(pocket,x,2.515,z,.52,.541,true);
  }));
  function slats(p,x,y){
    box(p,0x402c22,x,y,0,1.62,1.28,.045);
    for(let i=-13;i<=13;i++)box(p,i%5===0?end:wood,x+i*.06,y,.041,.037,1.28,.042);
  }
  function frame(p,x,y,z,braced){
    for(const side of [-1,1]){
      box(p,wood,x+side*.48,y,z,.046,.759,.064);
      box(p,wood,x,y+side*.355,z,.928,.05,.064);
    }
    if(braced){
      box(p,wood,x,y,z,.928,.062,.064);
      box(p,0xe0dbcb,x,y,z-.04,.923,.65,.023);
    }
  }
  function planter(p,x,y,z,i){
    box(p,0x354218,x,y,z,.96,.71,.088);
    face(p,flora[i],x,y,z+.046,.966,.712);
    leaves(p,x,y,z+.048,.967,.713,false);
  }
  const frameTest=rightWall(panels);
  for(const side of [-1,1]){
    slats(wall,side*1.55,1.925);
    box(frameTest,wood,side*1.55,1.922,.10,.935,.06,.057);
    for(const edge of [-1,1]){
      box(frameTest,light,side*1.55+edge*.51,1.922,.124,.018,.791,.017,false);
      box(frameTest,light,side*1.55,1.922+edge*.386,.124,1.031,.018,.017,false);
      face(frameTest,pool,side*1.55+edge*.51,1.922,.114,.335,1.138);
      face(frameTest,pool,side*1.55,1.922+edge*.386,.114,1.453,.259);
    }
    frame(wall,side*1.55,1.922,.094,false);
    planter(garden,side*1.55,1.922,.14,side>0?1:0);
  }
  // Small contact shadows keep thin trims and planted frames legible.
  const contact=paint(64,128,(c,w,h)=>{
    const s=c.createLinearGradient(0,0,0,h);s.addColorStop(0,'#fff');s.addColorStop(.34,'#ffffff60');s.addColorStop(1,'#fff0');c.fillStyle=s;c.fillRect(0,0,w,h);
  });
  const shade=wash(0x160d07,.49,contact);
  face(seat,shade,0,.006,.778,4.76,.335,-Math.PI/2);
  face(seat,shade,0,1.25,.086,4.8,.11);
  face(seat,shade,0,.56,.086,4.795,.20).rotation.z=Math.PI;
  face(seat,shade,0,.158,.605,4.78,.115);
  face(seat,shade,0,2.38,.076,4.8,.35);
  face(fit,shade,-.443,.007,-1.256,3.324,.332,-Math.PI/2);
  face(fit,shade,0,2.424,-3.687,4.3,.393);
  for(const s of [-1,1])face(garden,shade,s*1.55,1.474,.087,1.01,.17);
  // The isolated frame uses identical geometry. The temporary light was
  // photographed before infill, so it stays out of the completed elevation.
  slats(levels[0],0,0);
  frame(levels[1],0,0,.103,true);
  for(const v of [-1,1]){
    box(levels[2],light,v*.509,0,.128,.018,.793,.022);
    box(levels[2],light,0,v*.386,.128,1.023,.018,.022);
    face(levels[2],pool,v*.505,0,.119,.28,1.096);
    face(levels[2],pool,0,v*.386,.119,1.32,.26);
  }
  planter(levels[3],0,0,.175,1);
  const guide=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(0,0,1)]);
  const leaderMat=new T.LineDashedMaterial({color:0xffedbe,dashSize:.044,gapSize:.036,transparent:true,opacity:.58});
  const leaders=[];
  for(const a of [-1,1])for(const b of [-1,1]){
    const line=new T.Line(guide,leaderMat);
    line.position.set(.48*a,.35*b,.062);line.computeLineDistances();exploded.add(line);leaders.push(line);
  }
  for(const [root,{batches,lines}] of index){
    for(const [m,matrices] of batches){
      const o=new T.InstancedMesh(cube,m,matrices.length);
      matrices.forEach((matrix,i)=>o.setMatrixAt(i,matrix));
      o.receiveShadow=o.castShadow=m!==light;
      root.add(o);solids.push(o);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(lines,3));
    const ink=new T.LineSegments(g,lineInk);
    root.add(ink);drawings.push(ink);
  }
  const support=new T.Mesh(new T.PlaneGeometry(48,48),new T.ShadowMaterial({opacity:.19,color:0x37231b}));
  support.rotation.x=-Math.PI/2;support.position.y=-.252;support.receiveShadow=true;scene.add(support);
  let previous='';
  function draw(v){
    if(!resize(canvas,renderer))return;
    const {yaw,pitch,range,phase=3,spread=1,lit=1,detail=false,ink=0,extract=0,lightTest=false}=v;
    const frameWidth=canvas.clientWidth,h=canvas.clientHeight;
    const point=plate(canvas,camera,v);
    support.visible=!detail;
    cut.visible=!detail;exploded.visible=detail;
    const upward=range<3.1&&yaw<-2.23;
    built.position.y=.22*(1-clamp(phase-1))**2;
    slab.material=phase<.4?concrete:floor;
    frameTest.visible=phase<2.3;
    const progress=clamp((phase-1.05)*1.1);
    rough.position.y=.32*(1-clamp(phase))**2;
    fit.visible=phase>.035;fit.position.z=.1*(1-clamp(phase))**2;
    beams.visible=phase>.055;beams.position.y=.68*(1-clamp(phase))**2;
    panels.visible=phase>1.07;panels.position.x=.41*(1-progress);
    bench.visible=phase>2.03;bench.position.y=.29*(1-clamp(phase-2))**2;
    plantingBed.position.x=.39*(1-clamp(phase-2));
    // Lift the timber grid separately from each planted pocket.
    trellis.position.y=extract*.68;
    boxes.position.y=extract*.82;
    for(const {pocket,i,j} of pockets){
      pocket.position.y=extract*(1.28+.09*j+.23*(7-i)/7);
      pocket.position.z=extract*.143;
    }
    comb.forEach((fin,i)=>fin.position.y=extract*(.15+.61*(.5+.5*Math.cos(i*.258))));
    const on=lit*(detail?1:clamp((phase-1)*1.7));
    light.emissiveIntensity=on*2.2;light.color.set(0x817e70).lerp(new T.Color(white),on);
    fascia.emissiveIntensity=on*.63;
    beam.opacity=on;pool.opacity=on*.53;gold.opacity=on*.43;
    daylight.intensity=1.6+on*.32;
    levels.forEach((g,i)=>g.position.z=spread*i*.63+(1-spread)*.9);
    for(const l of leaders){l.visible=spread>.08;l.position.z=.062+(1-spread)*.9;l.scale.z=.075+spread*1.89}
    lineInk.opacity=.78;
    drawings.forEach(o=>o.visible=ink>=.996);
    solids.forEach(o=>o.visible=ink<.996);
    enclosure(renderer,v,closed=>{
      const service=v.inspection?lightTest:closed&&v.t>.5;
      soffit.visible=v.inspection?pitch<.08:closed;
      finsTop.visible=!soffit.visible;
      kitchen.visible=service;
      roof.visible=v.inspection?upward||range<7&&pitch<.094:closed;
      shopfront.visible=v.inspection?upward||range<7&&yaw<=-.68:closed&&!service;
      built.visible=!service&&phase>1;
      rough.visible=service||(phase>.08&&phase<=1);
      trellis.visible=boxes.visible=!service;
      plantingBed.visible=!service&&phase>2.03;
      const key=[detail,extract,spread,phase,ink<.996,kitchen.visible,soffit.visible,shopfront.visible,roof.visible].join('/');
      if(previous!==key){renderer.shadowMap.needsUpdate=true;previous=key}
      renderer.render(scene,camera);
    });
    // Wipe from the same camera, using the same geometry on either side.
    if(ink>.004&&ink<.996){
      const across=Math.round(frameWidth*ink);
      renderer.setScissor(frameWidth-across,0,across,h);
      renderer.setScissorTest(true);
      solids.forEach(o=>o.visible=false);
      drawings.forEach(o=>o.visible=true);
      renderer.render(scene,camera);
      renderer.setScissorTest(false);
    }
    return [point(2.01,1.91,-.23),point(1.245,2.6+extract*1.54,1.63),
      point(.12,2.61,-1.62),point(-.587,.93,-1.38),point(1.09,3.04,.8)];
  }
  return {draw};
}
