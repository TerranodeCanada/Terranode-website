// A cutaway of the service corner, proportioned from the Hamilton site photos.
// The main run faces +x. The counter on the platform faces +z. Metres are illustrative.
import * as T from './assets/vendor/three-170.js';

const PI=Math.PI;
const unit=new T.BoxGeometry(), square=new T.PlaneGeometry();
const lit=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
const finish=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.76,...opts});

export async function createServiceArea(canvas){
  const motif=new Image();
  motif.src=new URL('./assets/stories/jh-tile.svg',import.meta.url);
  await motif.decode();
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,70);
  const key=new T.DirectionalLight(0xffefde,2.03);
  key.position.set(3,9,5);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(2048);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:20});
  key.shadow.intensity=.54;
  key.shadow.normalBias=.009;
  key.shadow.bias=-.00023;
  const fill=new T.DirectionalLight(0xffeacc,.52);
  fill.position.set(-3,5,2);
  const ambient=new T.HemisphereLight(0xfff7f6,0xffc795,1.67);
  scene.add(key,ambient,fill);

  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();
    parent.add(g); g.position.set(x,y,z);
    return g;
  };
  const palette=new Map();
  function mat(color){
    if(typeof color!=='string')return color;
    if(!palette.has(color))palette.set(color,finish(color));
    return palette.get(color);
  }
  function piece(g,geo,x,y,z,w,h,d,m,shadow=true){
    const mesh=new T.Mesh(geo,mat(m));
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d);
    mesh.castShadow=shadow; mesh.receiveShadow=true;
    g.add(mesh); return mesh;
  }
  const box=(g,...args)=>piece(g,unit,...args);
  const plane=(g,x,y,z,w,h,m)=>piece(g,square,x,y,z,w,h,1,m,false);
  const cyl=new T.CylinderGeometry(.5,.5,1,32);
  const disc=(g,x,y,z,d,h,m)=>piece(g,cyl,x,y,z,d,h,d,m,false);
  let seed=268;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function surface(w,h,paint){
    const tex=document.createElement('canvas');
    tex.width=w;tex.height=h;
    paint(tex.getContext('2d'),w,h);
    const map=new T.CanvasTexture(tex);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const wood=finish('#fff6ee',{map:surface(768,160,(c,w,h)=>{
    c.fillStyle='#724223'; c.fillRect(0,0,w,h);
    for(let i=0;i<500;i++){
      const y=h*random();
      c.strokeStyle=i%3===0?'#f7bb803b':'#230f071f'; c.lineWidth=random()*2;
      c.beginPath();c.moveTo(0,y);
      c.bezierCurveTo(264,y+random()*14,440,y-random()*17,w,y+random()*4);c.stroke();
    }
    for(let i=0;i<11;i++){
      c.lineWidth=.8;c.strokeStyle='#36150895';
      const x=w*random(),y=h*random();
      for(let j=1;j<5;j++){c.beginPath();c.ellipse(x,y,6*j,j,.02,0,2*PI);c.stroke()}
    }
  })});
  const tile=finish('#fff',{map:surface(256,256,(c,w,h)=>{
    c.fillStyle='#f8f6ef';c.fillRect(0,0,w,h);
    for(let i=0;i<32000;i++){
      c.fillStyle=i%2?'#91796312':'#fffffe33';
      c.fillRect(w*random(),h*random(),random()*6,random()*6);
    }
    c.strokeStyle='#49312a48'; c.lineWidth=2;c.strokeRect(0,0,w,h);
  })});
  const paint='#e3d4c4', white=finish('#fffaf2',{roughness:.36}),metal=finish('#a5a09a',{roughness:.35,metalness:.28});
  const charcoal='#292627',trim='#42352e';
  const black='#191819',glas=finish('#93c4d3',{roughness:.14,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide});
  const lamp=lit('#fff3c4');
  const halos=group(scene);
  const glow=surface(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fffae3');g.addColorStop(.2,'#ffc268a0');g.addColorStop(1,'#e49c4600');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const glowMat=new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  function sparkle(g,x,y,z,r){
    const s=new T.Sprite(glowMat);s.position.set(x,y,z);s.scale.set(r,r,1);g.add(s);
  }
  const shadow=lit('#170d0a',{map:surface(128,128,c=>{
    c.filter='blur(7px)';c.fillStyle='#000b';c.fillRect(14,14,100,100);
  }),transparent:true,depthWrite:false});
  function contact(g,x,y,z,w,d){
    plane(g,x,y+.003,z,w*1.25,d*1.44,shadow).rotation.x=-PI/2;
  }
  const wall=group(scene);
  const rear=group(scene);
  const base=group(scene);
  const main=group(scene,-.98,0,1.305);
  const fittings=group(scene,main.position.x,0,main.position.z);
  main.rotation.y=fittings.rotation.y=PI/2;
  const elevated=group(rear,1.406,.34,-2.32);
  // The exposed edge and top of the slab share a single datum.
  box(base,0,-.144,0,6.2,.17,7.4,'#5c443b');
  box(base,0,-.228,0,6.09,.045,7.29,'#291923');
  box(base,0,-.058,0,6.2,.012,7.4,'#b88350');
  function pave(g,ox,oy,oz,w,d,nx,nz,swatches){
    const step=w/nx,run=d/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const m=swatches[Math.floor(random()*swatches.length)];
      box(g,ox+(i+.5)*step,oy-.026,oz+(j+.5)*run,step-.006,.052,run-.006,m,false);
    }
  }
  const neutral=['#cec4b7','#d6cdbf','#d9cfc3','#ccc3ba'].map(col=>finish(col,{map:tile.map}));
  const slate=['#5b524b','#615952','#6e6259'].map(col=>finish(col,{map:tile.map}));
  pave(base,-3.1,0,-3.7,6.2,7.4,10,12,neutral);
  box(base,-2.125,-.006,1.1,1.75,.008,5.06,trim);
  pave(base,-3.04,.008,-1.58,1.67,5.28,3,9,slate);
  // Kitchen wall in local coordinates, with actual openings for the hatch and door.
  const kitchen=group(wall,-3.02,0,1.06);
  kitchen.rotation.y=PI/2;
  const wallWidth=5.28;
  function backing(left,right,bottom,top){
    box(kitchen,(left+right)/2,(bottom+top)/2,0,right-left,top-bottom,.14,'#dfdfdd');
  }
  backing(-2.64,-2.18,0,2.74);backing(-2.18,-.92,2.15,2.74);
  backing(-.92,-.54,0,2.74);backing(-.54,.28,0,1.22);backing(-.54,.28,1.81,2.74);backing(.28,2.64,0,2.74);
  box(kitchen,0,2.76,0,wallWidth,.045,.152,trim);
  for(const [x,w,b,t] of [[-2.41,.46,0,2.74],[-1.55,1.26,2.15,2.74],[-.73,.38,0,2.74],[-.13,.82,0,1.22],[-.13,.82,1.81,2.74],[1.46,2.36,0,2.74]]){
    for(let a=.46;a<2.74;a+=.46)if(a>b&&a<t)box(kitchen,x,a,.071,w,.006,.003,'#ada8a0',false);
    for(let a=-2.64;a<2.64;a+=.56)if(a>x-w/2&&a<x+w/2)box(kitchen,a,(b+t)/2,.071,.005,t-b,.003,'#c1bbb5',false);
  }
  function frame(x,b,w,h){
    for(const side of [-1,1]){
      box(kitchen,x+side*w*.5,b+h*.5,.078,.047,h+.05,.064,white);
      if(side>0||b>0)box(kitchen,x,b+(side+1)*h*.5,.078,w,.05,.07,white);
    }
    box(kitchen,x,b+h*.5,-.088,w,h,.025,'#25323a');
    for(const k of [.2,.4,.73])if(b>0)box(kitchen,x,b+k*h,-.065,w,.02,.02,metal);
  }
  frame(-1.55,0,1.26,2.15);frame(-.13,1.22,.82,.59);
  box(kitchen,-1.304,.42,-.048,.661,.84,.055,'#737c80');
  box(kitchen,-1.304,.84,-.041,.661,.057,.086,metal);
  box(kitchen,-1.304,1.77,-.048,.661,.717,.055,'#637884');
  box(kitchen,-1.855,1.06,.05,.63,2.12,.058,white);
  box(kitchen,-1.73,1.51,.082,.13,.53,.01,'#405769');
  box(kitchen,-1.59,1,.096,.036,.21,.037,metal);
  box(kitchen,-1.56,2.31,.1,.38,.15,.13,white);
  const exit=surface(160,64,c=>{
    c.fillStyle='#fff2d7';c.fillRect(0,0,160,64);c.fillStyle='#a22225';c.textAlign='center';c.font='bold 57px sans-serif';c.fillText('EXIT',80,54);
  });
  plane(kitchen,-1.56,2.31,.169,.35,.14,lit('#fff',{map:exit}));
  box(kitchen,.21,.449,.318,2.08,.845,.43,trim);
  for(let i=0;i<4;i++){
    box(kitchen,-.57+i*.52,.465,.538,.511,.804,.045,'#f0e7db');
    box(kitchen,-.57+i*.52,.465,.563,.444,.746,.012,white);
  }
  box(kitchen,.21,.897,.33,2.12,.055,.55,white);
  box(kitchen,1.85,1.05,.47,.819,2.1,.69,metal);
  box(kitchen,1.85,1.17,.821,.762,1.74,.04,'#536360');
  for(let i=0;i<5;i++)box(kitchen,1.85,.42+i*.34,.858,.73,.022,.04,white);
  plane(kitchen,1.85,1.156,.891,.744,1.72,glas);
  box(kitchen,2.59,1.35,.755,.1,2.7,1.36,'#dfdfdd');
  for(let a=.46;a<2.7;a+=.46)box(kitchen,2.539,a,.755,.002,.006,1.36,'#b9b5b1',false);
  // Timber bay at the end of the aisle. The posts are behind the second counter.
  box(rear,.74,1.875,-3.63,4.72,3.07,.14,paint);
  box(rear,.74,.39,-3.55,4.6,.099,.02,trim);
  box(rear,.74,3.42,-3.63,4.74,.039,.15,trim);
  box(rear,-1.56,1.684,-2.64,.12,3.362,2.11,paint);
  box(rear,3.04,.797,-2.45,.12,1.59,2.51,'#403832');
  box(rear,3.04,.054,-2.45,.126,.112,2.52,'#251c1c');
  box(rear,3.04,1.61,-2.45,.143,.05,2.51,trim);
  box(rear,.68,.142,-2.678,4.6,.288,2.042,wood);
  pave(rear,-1.62,.34,-3.7,4.6,2.08,8,4,slate);
  box(rear,.68,.077,-1.45,4.6,.15,.34,wood);
  pave(rear,-1.62,.17,-1.64,4.6,.38,8,1,slate);
  for(const [z,y] of [[-1.26,.159],[-1.62,.328]]){
    box(rear,.68,y,z,4.6,.026,.02,'#ad9073');
  }
  for(const x of [-1.235,2.767]){
    const post=box(rear,x,1.704,-3.37,2.73,.15,.16,wood);post.rotation.z=PI/2;
  }
  for(const x of [-1.373,2.922]){
    const post=box(rear,x,1.616,-1.929,2.55,.14,.14,wood);post.rotation.z=PI/2;
  }
  for(const z of [-3.355,-1.925]){
    box(rear,.76,2.979,z,4.455,.209,.164,wood);
    for(let i=0;i<4;i++)for(let k of [-.98,2.55]){
      disc(rear,k+(i%2)*.085,2.935+Math.floor(i/2)*.085,z+.085,.02,.009,charcoal).rotation.x=PI/2;
    }
  }
  for(let i=0;i<13;i++){
    const x=-1.395+i*.358;
    box(rear,x,3.217,-2.496,2.09,.267,.082,wood).rotation.y=PI/2;
    box(rear,x,3.218,-1.45,.083,.267,.006,'#835335',false);
  }
  const lightwash=lit('#fff',{map:glow,depthWrite:false,transparent:true,opacity:.34,blending:T.AdditiveBlending});
  for(let i=0;i<4;i++){
    const x=-.42+i*.79;
    disc(rear,x,2.852,-1.916,.133,.06,black);
    disc(rear,x,2.819,-1.916,.11,.015,lamp);
    sparkle(halos,x,2.797,-1.91,.41);
    plane(halos,x,1.89,-3.546,1.57,2.65,lightwash);
  }
  contact(rear,1.4,.34,-2.34,3.01,.87);
  contact(base,-.98,.01,1.305,.97,4.07);
  contact(base,-2.51,.014,.456,1.012,3.23);


  // The same vector repeat drives the drawing and the textured grouted faces.
  const fronts=[];
  const exploded=[];
  const markers=[];
  const mark=(g,x,y,z)=>markers.push([g,new T.Vector3(x,y,z)]);
  function movable(g,x,y,z){
    const part=group(g);
    if(g===main)exploded.push([part,new T.Vector3(x,y,z)]);
    return part;
  }
  function counter(g,count,pitch){
    const span=(count+.44)*pitch, h=.856;
    const cap=movable(g,0,.78,0);
    box(cap,0,1.058,0,span+.139,.074,.79,white);
    box(cap,0,1.015,0,span,.018,.736,'#ccc3b5');
    for(const side of [-1,1]){
      const end=movable(g,side*.245,.16,0);
      box(end,side*(span/2+.033),.51,0,.066,1.02,.79,white);
    }
    const strip=movable(g,0,.36,.195);
    box(strip,0,1.007,.333,span,.023,.051,metal,false);
    box(strip,0,.991,.339,span-.042,.014,.04,lamp,false);
    box(g,0,.076,-.012,span,.152,.52,black);
    box(g,0,.557,-.029,span,.832,.602,'#827060');
    const front=movable(g,0,.03,.52);
    if(g===main){
      mark(cap,1.66,1.096,-.12);
      mark(strip,-1.57,.996,.36);
      mark(front,.92,.36,.325);
    }
    box(front,0,.57,.298,span,.851,.048,'#746052');
    const width=2048,unit=width*pitch/span;
    const map=surface(width,Math.round(h*width/span),(c,w,height)=>{
      const u=w*.5,v=height*.5;
      for(let i=-4;i<=4;i++)for(let j=-1;j<=1;j++){
        c.drawImage(motif,u+(i-.5)*unit,v+(j-.5)*unit,unit+.6,unit+.6);
      }
      c.fillStyle='#d6c9b6';
      for(let i=-7;i<=7;i++)c.fillRect(u+i*unit/2-1,0,2,height);
      for(let j=-1;j<=1;j++)c.fillRect(0,v+j*unit/2-1,w,2);
      const shade=c.createLinearGradient(0,0,0,height);
      shade.addColorStop(0,'#35210a44');shade.addColorStop(.14,'#ce964000');
      shade.addColorStop(.85,'#4b290a08');shade.addColorStop(1,'#331a1038');
      c.fillStyle=shade;c.fillRect(0,0,w,height);
    });
    const pattern=finish('#f4ecdd',{map,emissiveMap:map,emissive:'#ffbd68',emissiveIntensity:.22});
    fronts.push(pattern);
    plane(front,0,.57,.324,span,h,pattern);
    if(g===main){
      const halo=surface(16,256,(c,w,h)=>{
        const grad=c.createLinearGradient(0,0,0,h);
        grad.addColorStop(0,'#ffdd96');grad.addColorStop(.09,'#ffbb527a');grad.addColorStop(.56,'#ffbb5200');
        c.fillStyle=grad;c.fillRect(0,0,w,h);
      });
      plane(halos,main.position.x+.33,.57,main.position.z,span,h,lit('#fff',{map:halo,depthWrite:false,transparent:true,blending:T.AdditiveBlending})).rotation.y=PI/2;
    }
  }
  counter(main,7,.588);counter(elevated,5,.554);
  for(const x of [-.37,.69]){
    box(fittings,x,1.16,.046,.468,.127,.371,charcoal);
    box(fittings,x,1.16,.234,.451,.102,.007,black);
    disc(fittings,x,1.321,.047,.124,.227,'#bcb8ae');
    const screen=group(fittings,x,1.465,.025);
    screen.rotation.x=.21;
    box(screen,0,0,0,.413,.238,.04,metal);
    box(screen,0,-.003,.026,.374,.197,.016,'#ccc7bf');
    disc(screen,0,0,.04,.063,.016,trim).rotation.x=PI/2;
    contact(fittings,x,1.098,.04,.485,.41);
  }
  // Curved front of the glazed countertop display.
  const cooler=group(fittings,1.59,1.095,0);
  box(cooler,0,.117,0,1.033,.197,.666,charcoal);
  box(cooler,0,.119,.339,1,.153,.02,metal);
  for(let i=0;i<40;i++)box(cooler,(i-19.5)*.021,.112,.352,.009,.064,.008,black,false);
  for(const side of [-1,1]){
    box(cooler,side*.495,.452,-.298,.028,.53,.036,charcoal);
    box(cooler,side*.48,.417,-.015,.017,.39,.54,glas,false);
  }
  for(const h of [.225,.419,.574])box(cooler,0,h,-.04,.979,.018,.53,metal,false);
  box(cooler,0,.721,-.115,1,.031,.378,charcoal);
  for(let j=0;j<=10;j++){
    const a=(PI/2)*j/10;
    const y=.48+.245*Math.cos(a),z=.07+.245*Math.sin(a);
    for(const side of [-1,1]){
      box(cooler,.491*side,y,z,.029,.033,.047,charcoal,false).rotation.x=a;
    }
    box(cooler,0,y,z,.96,.003,.041,glas,false).rotation.x=a;
  }
  box(cooler,0,.345,.315,.977,.28,.005,glas,false);
  for(const z of [-.25,.245])for(const x of [-.39,.39])disc(cooler,x,.015,z,.085,.026,black);
  for(const side of [-1,1])box(cooler,.491*side,.352,.314,.029,.274,.032,charcoal);
  for(const y of [.219,.423,.578])box(cooler,0,y,.227,.958,.023,.02,'#e9ece9',false);
  // Batch repeated pieces in each rigid group. No render loop while idle.
  function batch(g){
    const groups=new Map();
    for(const obj of [...g.children]){
      if(obj.isGroup)batch(obj);
      if(obj.geometry!==unit||obj.material.transparent)continue;
      const key=obj.material.uuid+obj.castShadow;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(obj);
    }
    for(const blocks of groups.values()){
      if(blocks.length<3)continue;
      const mesh=new T.InstancedMesh(unit,blocks[0].material,blocks.length);
      blocks.forEach((item,i)=>{item.updateMatrix();mesh.setMatrixAt(i,item.matrix);g.remove(item)});
      mesh.receiveShadow=true;mesh.castShadow=blocks[0].castShadow;
      g.add(mesh);
    }
  }
  for(const g of [rear,wall,fittings,base,main])batch(g);
  let lastWidth=0,lastHeight=0,prevSpread=-1,prevLight,prevIsolated;
  function draw({az,el,x,y,z,w,h,spread,isolated=false,zoom=1,light=true},density){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const pixel=density||Math.min(2,Math.max(1.5,devicePixelRatio),2100/width,1550/height);
    const pw=Math.round(width*pixel),ph=Math.round(height*pixel);
    if(pw!==lastWidth||ph!==lastHeight){
      renderer.setSize(pw,ph,false);lastWidth=pw;lastHeight=ph;
    }
    if(prevLight!==light){
      ambient.intensity=light?1.67:1.24;
      key.intensity=light?2.03:1.31;
      lamp.color.set(light?'#fff3b8':'#706456');
      fronts.forEach(m=>m.emissiveIntensity=light ? .19 : 0);
      prevLight=light;
    }
    if(prevSpread!==spread||prevIsolated!==isolated){
      for(const [g,offset] of exploded)g.position.copy(offset).multiplyScalar(spread);
      for(const g of [rear,wall,fittings,base])g.visible=!isolated;
      prevIsolated=isolated;
      renderer.shadowMap.needsUpdate=true;
      prevSpread=spread;
    }
    halos.visible=light&&!isolated;
    const aspect=width/height,half=Math.max(h,w/aspect)/(2*zoom);
    camera.left=-half*aspect;camera.right=-camera.left;
    camera.top=half;camera.bottom=-half;
    camera.position.set(x+18*Math.sin(az)*Math.cos(el),y+18*Math.sin(el),z+18*Math.cos(az)*Math.cos(el));
    camera.lookAt(x,y,z);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  function projectMarks(){
    return markers.map(([g,v])=>{
      const point=g.localToWorld(v.clone()).project(camera);
      return [(point.x+1)*50,(1-point.y)*50];
    });
  }
  return {draw,projectMarks};
}
export const scenes={
  room:   {az:.695,el:.433,x:0,y:1.42,z:0,w:10.04,h:7.47,spread:0},
  pass:   {az:1.31,el:.218,x:-1.23,y:1.15,z:1.28,w:6.64,h:3.74,spread:0},
  canopy: {az:.115,el:.168,x:.726,y:1.74,z:-2.3,w:5.59,h:4.07,spread:0},
  layers: {az:1.998,el:.434,x:-.99,y:.92,z:1.305,w:6.15,h:4.15,spread:1}
};
