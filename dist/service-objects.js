// Five small object studies for Services. Units describe relative proportions,
// never field dimensions. Local coordinates run across, up and toward the viewer.
import * as T from './assets/vendor/three-170.js';

const PI=Math.PI;
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const clamp=x=>Math.max(0,Math.min(1,x));

// The same studio, geometry and material samples serve all five objects.
export function makeStudio(lost,first){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context)throw new Error('3D is unavailable on this display');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true});
  canvas.addEventListener('webglcontextlost',lost,{once:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,3,-3,.01,80);
  scene.add(new T.HemisphereLight(0xfff6ec,0xe2cbb6,1.65));
  const key=new T.DirectionalLight(0xfff3d9,2.08);
  key.position.set(-3,9,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.014;
  key.shadow.bias=-.00032;
  Object.assign(key.shadow.camera,{left:-4.6,right:4.6,top:5,bottom:-4,far:24});
  scene.add(key);
  const rim=new T.DirectionalLight(0xdbeaff,1.68);
  rim.position.set(3,4,-5);scene.add(rim);
  const floor=new T.Mesh(new T.PlaneGeometry(24,24),new T.ShadowMaterial({opacity:.115,color:0x281b12}));
  floor.rotation.x=-PI/2;floor.position.y=-.01;floor.receiveShadow=true;scene.add(floor);

  let seed=26352;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function makeMap(n,painter){
    const tile=document.createElement('canvas');tile.width=tile.height=n;
    painter(tile.getContext('2d'),n);
    const map=new T.CanvasTexture(tile);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping;
    return map;
  }
  const grain=makeMap(256,(g,n)=>{
    g.fillStyle='#d3a16c';g.fillRect(0,0,n,n);
    for(let i=0;i<410;i++){
      const y=n*rand(),r=rand()*7;
      g.strokeStyle=i%3?'#5d210f26':'#ffe9c13d';g.beginPath();g.moveTo(0,y);
      g.bezierCurveTo(65,y+r,195,y-r,n,y);g.lineWidth=.25+rand();g.stroke();
    }
  });
  const quartz=makeMap(512,(g,n)=>{
    g.fillStyle='#fff2d9';g.fillRect(0,0,n,n);
    const vein=(x,y,angle,size,alpha,depth)=>{
      for(let i=0;i<110;i++){
        g.beginPath();g.moveTo(x,y);
        const a=angle+2.4*(rand()-.5);x+=6*Math.cos(a);y+=6*Math.sin(a);
        g.lineTo(x,y);g.lineWidth=(.14+rand())*size;g.strokeStyle='rgba(68,43,25,'+alpha+')';g.stroke();
        if(depth && rand()>.946)vein(x,y,a+.18,size*.37,alpha*.55,depth-1);
      }
    };
    for(let i=0;i<15;i++)vein(rand()*n,rand()*n,rand()*7,rand()*4,.4,2);
    for(let i=0;i<7000;i++){g.fillStyle=rand()<.5?'#c89a6266':'#fff9e9a6';g.fillRect(rand()*n,rand()*n,rand()*3,rand()*3)}
  });
  const shadow=makeMap(128,(g,n)=>{
    const grad=g.createRadialGradient(64,64,10,64,64,64);
    grad.addColorStop(0,'rgba(25,18,9,.62)');grad.addColorStop(.6,'rgba(25,18,9,.2)');grad.addColorStop(1,'rgba(25,18,9,0)');
    g.fillStyle=grad;g.fillRect(0,0,n,n);
  });
  const inks=new Map();
  function mat(color,options={}){return new T.MeshStandardMaterial({color,roughness:.53,...options})}
  const wood=mat(0xffffff,{map:grain}),walnut=mat(0x90664c,{map:grain}),oak=mat(0xe8b68a,{map:grain});
  const stone=mat(0xfff6e1,{map:quartz,roughness:.28}),black=0x29292a,milk=0xf3ede0,copper=0xbf8c46;
  const glass=mat(0xadcfcc,{roughness:.16,transparent:true,opacity:.32,side:T.DoubleSide,depthWrite:false});
  const glow=mat(0xffdfa0,{emissive:0xffb34b,emissiveIntensity:.7});
  function mesh(g,geo,x,y,z,c){
    if(!c.isMaterial&&!inks.has(c))inks.set(c,mat(c));
    const m=new T.Mesh(geo,c.isMaterial?c:inks.get(c));m.position.set(x,y,z);g.add(m);
    m.castShadow=!m.material.transparent;
    m.receiveShadow=true;
    return m;
  }
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,32);
  function box(g,x,y,z,w,h,d,c){
    const obj=mesh(g,cube,x,y,z,c);obj.scale.set(w,h,d);return obj;
  }
  function tube(g,x,y,z,dia,h,c){
    const obj=mesh(g,round,x,y,z,c);obj.scale.set(dia,h,dia);return obj;
  }
  function pad(g,x,y,z,w,h,d,c,r=.06){
    const shape=new T.Shape();
    const a=w/2-r,b=h/2-r;
    shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b);shape.lineTo(-a,b);shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:d-r*2,bevelSize:r,bevelThickness:r,bevelSegments:5,steps:1});
    geo.center();return mesh(g,geo,x,y,z,c);
  }
  function base(g,x,z,w,d){
    const shade=mesh(g,new T.PlaneGeometry(w,d),x,.002,z,new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}));
    shade.rotation.x=-PI/2;
  }
  let frames;
  function layer(a,b,x=0,y=0,z=0){
    const g=new T.Group();scene.add(g);
    frames.push({g,pose(t){const k=1-ease(a,b,t);g.position.set(x*k,y*k,z*k)}});
    return g;
  }

  // Registration lines travel in 3D with the component and fade on contact.
  function registration(g,points,top,bottom){
    const lines=[];
    for(const [x,z] of points)lines.push(x,top,z,x,bottom,z);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(lines,3));
    const material=new T.LineDashedMaterial({color:0xb66a4e,dashSize:.063,gapSize:.055,transparent:true});
    const guides=new T.LineSegments(geometry,material);
    guides.computeLineDistances();
    g.add(guides);
    const part=frames.find(p=>p.g===g),move=part.pose;
    part.pose=t=>{move(t);material.opacity=.97*(1-ease(.47,.85,t))};
  }

  // Boston Pizza. Two ribbed benches, the upholstered ends and a pedestal table.
  function booth(){
    const baseLayer=layer(.03,.38,0,-.05),seat=layer(.22,.66,0,.93),table=layer(.42,.92,0,.85,0);
    base(baseLayer,0,0,6.6,4.6);
    for(const i of [-1,1]){
      const x=i*1.48;
      box(baseLayer,x,.16,0,.95,.32,2.66,0x332623);
      box(baseLayer,x,.445,0,1.08,.34,2.73,walnut);
      box(baseLayer,i*1.959,1.04,0,.15,1.68,2.8,oak);
      for(let k=0;k<8;k++)box(baseLayer,i*2.046,1.03,(k-3.5)*.34,.027,1.61,.31,walnut);
      box(baseLayer,i*1.96,1.91,0,.21,.065,2.84,wood);
      box(baseLayer,i*1.961,1.064,1.414,.16,1.72,.05,wood);
      const fabric=i===1?0xad4124:0x595459;
      pad(seat,x,.738,0,1.1,.25,2.72,0x53494b,.069);
      for(let j=0;j<3;j++){
        const back=pad(seat,i*(1.664+j*.05),.994+j*.325,0,.259,.34,2.76,fabric,.083);
        back.rotation.z=-i*.15;
      }
      for(let j=0;j<2;j++)box(seat,i*(1.51+j*.05),1.152+j*.325,0,.02,.018,2.66,0x332526);
      tube(baseLayer,0,.052,i*.64,.67,.085,black);
      tube(baseLayer,0,.58,i*.64,.143,1.12,black);
    }
    registration(table,[[0,.64],[0,-.64]],1.12,.38);
    box(table,0,1.155,0,1.76,.10,2.4,walnut);
    box(table,0,1.21,0,1.78,.045,2.42,wood);
    for(let j=-1;j<=1;j++)box(table,j*.446,1.234,0,.008,.002,2.392,0x967454);
    for(const i of [-1,1]){
      const z=-.84;
      tube(table,i*.084,1.341,z,.104,.213,glass);
      tube(table,i*.084,1.449,z,.105,.028,black);
    }
    return {turn:[-.22,.91],target:1.18,span:6.57};
  }

  // Jimmy John's. The menu is suspended separately from the glazed pickup line.
  function counter(){
    const cabinet=layer(0,.32,-.56,0,0),screen=layer(.14,.65,.55,.42,.32),sign=layer(.48,.94,0,1,0);
    base(cabinet,0,0,7,3.7);
    box(cabinet,0,.58,0,4.7,1.13,1.48,0x26282a);
    box(cabinet,0,.111,0,4.83,.11,1.57,0x171718);
    for(let i=-2;i<=2;i++){
      box(cabinet,i*.943,.63,.77,.913,.936,.054,i<0?0x151a1b:0x2d2d2d);
      if(i<0){
        for(let k=0;k<3;k++){
          box(cabinet,i*.943,.287+k*.24,.822,.85,.024,.092,0xa8adb1);
          for(let z=0;z<5;z++)tube(cabinet,i*.943+(z-2)*.16,.399+k*.24,.817,.103,.183,[0x991d14,0xc0af66,0x31746d][(z+k)%3]);
        }
        box(cabinet,i*.943,.65,.892,.87,.84,.02,glass);
      }
    }
    box(cabinet,0,1.17,0,4.94,.128,1.76,stone);
    for(let i=0;i<=4;i++)box(screen,-1.14+i*.845,1.627,.264,.044,.834,.045,0x565855);
    box(screen,.545,1.64,.259,3.4,.83,.025,glass);
    box(screen,.545,2.052,.11,3.43,.03,.49,glass);
    box(screen,.545,2.064,.308,3.44,.026,.04,0x98938c);
    box(screen,-1.72,1.4,.35,.06,.396,.06,black);
    box(screen,-1.72,1.61,.35,.59,.367,.08,black).rotation.x=.2;
    registration(sign,[[-2.29,.82],[2.29,.82],[-2.29,-.72],[2.29,-.72]],2.29,.24);
    box(sign,0,2.801,0,4.811,1.014,1.768,0xc51618);
    box(sign,0,3.321,0,4.85,.038,1.78,0x301f23);
    for(let i=-2;i<=2;i++){
      tube(sign,i*.925,2.283,.59,.12,.028,glow);
      box(sign,i*.929,2.83,.92,.92,.935,.08,0x1d2022);
      const x=i*.929;
      box(sign,x,2.835,.97,.851,.872,.025,0x252934);
      box(sign,x,3.14,.988,.74,.121,.014,i%2===0?0xcc1a16:milk);
      for(let j=0;j<6;j++){
        const len=.38+rand()*.189;
        box(sign,x-.374+len/2,2.985-j*.084,.99,len,.022,.018,j===1?0xf75748:milk);
        box(sign,x+.31,2.985-j*.084,.99,.1,.023,.018,0xffe6b8);
      }
    }
    return {turn:[1.10,-.14],target:1.89,span:7.3};
  }

  // London. The three timber edges and the soffit have one common centre.
  function curve(){
    const unit=layer(.01,.32,-.5,0),shelves=layer(.17,.655,.71,.42),soffit=layer(.48,.91,0,.925);
    const cx=1.02,cz=-.415,r=1.325;
    function bend(g,y,h,c){
      const path=new T.Shape();
      path.moveTo(cx,-cz);path.lineTo(cx+r,-cz);
      path.absarc(cx,-cz,r,0,-PI/2,true);path.lineTo(cx,-cz);
      const m=mesh(g,new T.ExtrudeGeometry(path,{depth:h,bevelEnabled:false,curveSegments:32}),0,y,0,c);
      m.rotation.x=-PI/2;
      box(g,-.7,y+h/2,.247,3.44,h,r,c);
    }
    base(unit,0,0,6.5,3.4);
    box(unit,-.752,.678,0,3.27,1.245,1.04,0x80553e);
    box(unit,-.731,.724,.721,3.3,1.08,.077,0xefdfc0);
    box(unit,-.73,1.21,.789,3.27,.045,.061,glow);
    box(unit,-.73,1.28,.36,3.37,.104,1.1,stone);
    const cell=new T.RingGeometry(.061,.074,6);
    for(let i=0;i<22;i++)for(let j=0;j<6;j++){
      const x=-2.23+i*.142+j%2*.071,y=.34+j*.124;
      const honey=mesh(unit,cell,x,y,.761,0xbf8754);
      honey.castShadow=false;
    }
    bend(shelves,.084,.075,walnut);
    for(let k=0;k<3;k++){
      const y=.44+k*.402;
      const path=new T.CylinderGeometry(r,r,.069,65,1,false,0,PI/2);
      mesh(shelves,path,cx,y,cz,wood);
      box(shelves,cx,y-.22,.267,.08,.389,1.274,oak);
      box(shelves,1.656,y-.22,cz,1.35,.389,.074,oak);
      for(let j=0;j<3;j++){
        const angle=.15+j*.325;
        const x=cx+Math.cos(angle)*.9,z=cz+Math.sin(angle)*.9;
        if(k===0||j===2)tube(shelves,x,y+.169,z,.172,.26,j%2?milk:0x7a503d);
      }
    }
    for(const x of [-1.65,-.37]){
      tube(unit,x,.068,1.25,.61,.08,black);
      tube(unit,x,.48,1.25,.082,.842,black);
      tube(unit,x,.927,1.25,.597,.11,0x568687);
      pad(unit,x,1.178,1.482,.582,.53,.122,0x568687,.053);
    }
    registration(soffit,[[cx,.91],[cx+r,cz],[-2.4,.91]],2.58,.38);
    bend(soffit,2.58,.818,0x49484a);
    for(let i=0;i<4;i++){
      const x=-1.95+i*.48,y=2.915+(i%2)*.263;
      const shape=new T.RingGeometry(.219,.262,6);
      mesh(soffit,shape,x,y,.917,milk);
      if(i===2)mesh(soffit,new T.CircleGeometry(.212,6),x,y,.916,0xde602a);
    }
    for(const x of [-2,-1,-.1,1])tube(soffit,x,2.56,.59,.098,.045,glow);
    return {turn:[1.01,.12],target:1.965,span:7.32};
  }

  // Markham. The two pitches stay connected as the gable descends.
  function gable(){
    const wall=layer(.03,.42,0,-.55);
    const frame=layer(.33,.925,0,1.57,0);
    const edge=layer(.33,.925,0,1.57,0);
    base(wall,0,0,6.3,4.25);
    const trim=0x39383b;
    registration(frame,[[-2,.83],[2,.83],[-2,-.83],[2,-.83]],2.8,1.335);
    const sling=new T.Group();
    frame.add(sling);
    for(const x of [-1.77,1.77])for(const z of [-1.01,1.01]){
      const a=new T.Vector3(x,3.02,z),b=new T.Vector3(0,6.32,0);
      const wire=tube(sling,x/2,4.67,z/2,.023,a.distanceTo(b),trim);
      wire.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
    }
    const lift=frames.find(f=>f.g===frame),place=lift.pose;
    lift.pose=t=>{place(t);sling.visible=t<.87};
    box(wall,0,.12,.05,4.36,.24,2.29,0xbbb2a8);
    for(const x of [-1.936,1.936]){
      box(wall,x,1.39,0,.41,2.74,1.833,milk);
      box(wall,x,2.71,.01,.41,.098,1.89,trim);
    }
    for(let i=0;i<4;i++){
      const x=-1.696+i*1.13;
      box(wall,x,1.484,.72,.097,2.663,.12,trim);
      box(wall,x,1.48,.82,.038,2.67,.053,0x716157);
      if(i<3){
        box(wall,x+.565,1.48,.724,1.071,2.55,.025,glass);
        box(wall,x+.565,1.84,.752,1.081,.045,.069,trim);
        box(wall,x+.565,1.56,-.86,1.113,2.47,.049,0x8c9e9b);
      }
    }
    box(wall,0,2.768,.72,3.61,.14,.14,trim);
    box(wall,0,.248,.72,3.61,.084,.14,trim);
    box(frame,0,3.53,-.03,.124,.167,2.67,oak);
    const pitch=Math.atan(.327);
    for(const i of [-1,1]){
      for(let j=-3;j<=3;j++){
        box(frame,i*1.137,3.211,j*.398,2.41,.163,.078,wood).rotation.z=-i*pitch;
      }
      box(frame,i*2.223,2.789,-.021,.13,.188,2.598,oak);
      box(frame,i*1.135,3.33,-.041,2.43,.081,2.65,wood).rotation.z=-i*pitch;
      for(let j=0;j<7;j++){
        box(edge,i*1.136,3.395,j*.391,2.422,.049,.377,trim).rotation.z=-i*pitch;
      }
      box(edge,i*1.149,3.233,1.316,2.46,.203,.063,walnut).rotation.z=-i*pitch;
    }
    return {turn:[-1.01,.22],target:2.27,span:7.66};
  }

  // Scarborough. The inset panels and reveals belong to the cabinet.
  // The warm light deck follows the carcass, then the worktop settles.
  function island(){
    const carcass=layer(.02,.38,0,-.24),light=layer(.23,.71,0,1.02),top=layer(.42,.905,0,1.8);
    base(carcass,0,.1,7.8,4.54);
    box(carcass,0,.17,-.176,4.83,.293,1.618,0x786755);
    box(carcass,0,.9,-.18,5.03,1.406,1.75,milk);
    for(const i of [-1,1]){
      for(let j=0;j<2;j++){
        const z=-.58+j*.805;
        box(carcass,i*2.529,.894,z,.04,1.183,.706,0xc9b98f);
        box(carcass,i*2.556,.894,z,.039,1.13,.659,0x786951);
        box(carcass,i*2.584,.894,z,.034,1.064,.601,0xabaca1);
        for(const k of [-1,1]){
          box(carcass,i*2.606,.894,z,.012,1.22,.025,copper).rotation.x=k*.491;
        }
        box(carcass,i*2.625,.895,z,.038,.11,.051,copper);
      }
    }
    for(let j=0;j<5;j++){
      const x=-2+j;
      box(carcass,x,.9,.72,.968,1.304,.06,0xddd4c1);
      box(carcass,x,.9,.77,.84,1.151,.054,milk);
    }
    for(let j=0;j<4;j++){
      const x=-1.912+j*1.237;
      for(const z of [1.03,1.87])for(const k of [-1,1])tube(carcass,x+k*.395,.479,z,.049,.95,copper);
      box(carcass,x,.288,1.868,.82,.039,.041,copper);
      pad(carcass,x,.982,1.45,.983,.122,.949,0x283138,.05);
      pad(carcass,x,1.318,1.908,1.024,.69,.157,0x29363d,.07).rotation.x=.126;
    }
    box(light,0,1.637,.011,5.15,.06,2.081,0x80796b);
    for(let i=0;i<19;i++)box(light,(i-9)*.264,1.694,.012,.159,.052,2.04,glow);
    registration(top,[[-2.57,1],[2.57,1],[-2.57,-1],[2.57,-1]],1.74,-.04);
    box(top,0,1.827,.022,5.391,.19,2.366,stone);
    box(top,-.09,1.93,-.005,1.32,.023,.937,0x272729);
    for(const i of [-1,1])for(const j of [-1,1])mesh(top,new T.RingGeometry(.184,.192,36),-.08+.348*i,1.944,j*.221,0x59646b).rotation.x=-PI/2;
    return {turn:[.14,1.23],target:1.56,span:7.62};
  }

  // Parts sharing a rigid layer keep their original transforms. Submit
  // repeated opaque pieces together, leaving glass and moving slings alone.
  function batch(group){
    const sets=new Map();
    for(const child of group.children){
      if(!child.isMesh||child.material.transparent)continue;
      const key=[child.geometry.id,child.material.id,child.castShadow,child.receiveShadow].join('/');
      if(!sets.has(key))sets.set(key,[]);
      sets.get(key).push(child);
    }
    for(const parts of sets.values()){
      if(parts.length<3)continue;
      const first=parts[0];
      const copies=new T.InstancedMesh(first.geometry,first.material,parts.length);
      copies.castShadow=first.castShadow;
      copies.receiveShadow=first.receiveShadow;
      parts.forEach((part,i)=>{
        part.updateMatrix();
        copies.setMatrixAt(i,part.matrix);
        group.remove(part);
      });
      group.add(copies);
    }
  }
  const objects={booth,counter,curve,gable,island};
  const cache=new Map();
  let current;
  function select(name){
    if(current===name)return;
    if(current)for(const {g} of cache.get(current).frames)g.visible=false;
    if(!cache.has(name)){
      frames=[];
      const view=objects[name]();
      for(const {g} of frames)batch(g);
      cache.set(name,{...view,frames});
    }
    current=name;
  }
  // The first model can compile behind its photograph, before the pinned turn.
  select(first);
  renderer.compileAsync(scene,camera).catch(()=>{});
  return {
    draw(host,name,t,w,h){
      if(canvas.parentNode!==host)host.append(canvas);
      select(name);
      const {turn,span,target,frames:parts}=cache.get(name);
      for(const {g,pose} of parts){g.visible=true;pose(t)}
      if(!w||!h)return;
      const pixel=Math.min(devicePixelRatio,2,1550/w,1200/h);
      if(canvas.width!==Math.round(pixel*w)||canvas.height!==Math.round(pixel*h)){
        renderer.setSize(Math.round(pixel*w),Math.round(pixel*h),false);
      }
      const angle=turn[0]+(turn[1]-turn[0])*(.7*t+.3*ease(0,1,t));
      const width=span*(1.08-.094*t)*Math.max(1,w/h*(name==='booth' ? .847 : .954));
      const height=width*h/w;
      camera.left=-width/2;camera.right=width/2;
      camera.top=height/2;camera.bottom=-height/2;
      const y=target+(.525-t*.67);
      camera.position.set(10*Math.sin(angle),y+6.55-2.86*t,10*Math.cos(angle));
      camera.lookAt(0,y,0);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    }
  };
}
