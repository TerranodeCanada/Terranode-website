// A photographic study of the dining room. Units express proportions, not surveyed dimensions.
// Repeated pieces share one draw call per geometry, material and moving assembly.
export function createStudy(T, canvas) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'low-power'});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.1,85);
  const group = (parent=scene) => { const node = new T.Group(); parent.add(node); return node };
  const shell = group(), lining = group(), furniture = group(), overhead = group(), counter = group();
  const slats = group(counter), strips = group(counter), cap = group(counter), end = group(counter);
  const windows = [group(shell), group(shell)], lights = group(overhead);
  const cx=2.79, cz=-1.09, pi=Math.PI;
  counter.position.set(cx,0,cz);
  const makeMap = (paint,size=256) => {
    const c=document.createElement('canvas');
    c.width=c.height=size;
    paint(c.getContext('2d'),size);
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return map;
  };
  const grain = makeMap((ctx,n)=>{
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,n,n);
    for(let i=0;i<110;i++) {
      ctx.strokeStyle='rgba(66,32,13,'+(.03+.12*Math.sin(17*i)**2)+')';
      ctx.beginPath(); ctx.moveTo(i*2.4,0);
      ctx.bezierCurveTo(i*2.4+9,105,i*2.4-6,125,i*2.4,n); ctx.stroke();
    }
  });
  const maze = makeMap((ctx,n)=>{
    ctx.fillStyle='#fff8ed';ctx.fillRect(0,0,n,n);
    ctx.strokeStyle='#bdb09e';ctx.lineWidth=14;
    for(let y=-128;y<384;y+=128)for(let x=-128;x<384;x+=128){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+64,y);ctx.lineTo(x+64,y+64);
      ctx.lineTo(x+128,y+64);ctx.lineTo(x+128,y);ctx.stroke();
    }
  });
  const tablet = makeMap((ctx,n)=>{
    ctx.fillStyle='#272321';ctx.fillRect(0,0,n,n);
    for(const [x,y,u,v,color] of [[0,80,n,110,'#e5d7c9'],[30,0,192,n,'#dec182'],[0,215,n,180,'#fff2db'],[112,0,137,n,'#fbedd8']]){
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo((x+u)/2+4,(y+v)/2);ctx.lineTo(u,v);ctx.stroke();
    }
  });
  const mat = options=>new T.MeshStandardMaterial({roughness:.78,...options});
  const base=mat(),wood=mat({map:grain}),pattern=mat({map:maze}),marble=mat({map:tablet,roughness:.46});
  const wallMap=maze.clone();
  wallMap.repeat.set(6,6);
  const wallpaper=mat({map:wallMap});
  const brass=mat({metalness:.38,roughness:.32}), bulb=new T.MeshBasicMaterial();
  const shadow=makeMap((ctx,n)=>{
    const fade=ctx.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    fade.addColorStop(0,'white');fade.addColorStop(.45,'#ffffffaa');fade.addColorStop(1,'#ffffff00');
    ctx.fillStyle=fade;ctx.fillRect(0,0,n,n);
  },128);
  const ao=new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.42,depthWrite:false});
  const glass=mat({transparent:true,opacity:.14,depthWrite:false,roughness:.26});
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(.5,.5,1,16);
  const ball=new T.SphereGeometry(.5,16,12),plane=new T.PlaneGeometry();
  const batches = new Map(), part = new T.Object3D();
  function piece(parent,geometry,material,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const key=[parent.id,geometry.id,material.id].join('.');
    if(!batches.has(key)) batches.set(key,{parent,geometry,material,items:[]});
    part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(rx,ry,rz);part.updateMatrix();
    batches.get(key).items.push([part.matrix.clone(),new T.Color(color)]);
  }
  const box=(g,c,x,y,z,w,h,d,m=base,rx,ry,rz)=>piece(g,cube,m,c,x,y,z,w,h,d,rx,ry,rz);
  const post=(g,c,x,y,z,r,h,m=base,rx,rz)=>piece(g,rod,m,c,x,y,z,r,h,r,rx,0,rz);
  const oval=(g,c,x,y,z,w,h,d,m=base,rx,rz)=>piece(g,ball,m,c,x,y,z,w,h,d,rx,0,rz);
  const shade=(g,x,z,w,d,y=.012)=>piece(g,plane,ao,0x271608,x,y,z,w,d,1,-pi/2);
  const black=0x242529, iron=0x363536, white=0xfcf6e6, gold=0xe1b263, plaster=0xd9cfc0;
  const oak=i=>[0xb06b3e,0xc48450,0xb97843,0xa86030,0xd0905d,0xb97544,0xc6844a][i%7];
  // A cut through the storefront leaves the centre aisle open to the camera.
  box(shell,iron,0,-.18,0,10.13,.18,7.05);
  box(shell,0x967e63,0,-.09,0,10.11,.04,7.04);
  box(shell,0xbab2a5,0,-.05,0,10.08,.08,7.02);
  for(let i=0;i<14;i++)for(let k=0;k<10;k++) {
    box(shell,[0x8c8680,0x968e84,0x938d87,0x96918c][(i*5+k*3+i*k)%4],k-4.5,-.01,i*.5-3.25,.989,.02,.488);
  }
  for(const side of [-1,1]){
    const win=windows[side===-1?0:1];
    const start=side===-1?-2.3:-.32, length=3.49-start, centre=start+length/2;
    box(shell,iron,side*4.975,.075,centre,.09,.15,length);
    box(win,black,side*4.975,2.68,centre,.08,.1,length);
    box(win,0x83abbb,side*4.975,1.4,centre,.025,2.47,length,glass);
    const divisions=side===-1?5:3;
    for(let i=0;i<=divisions;i++) box(win,black,side*4.975,1.4,start+i*length/divisions,.07,2.52,.045);
  }
  // Washroom passage through the partition, beside the return and black kitchen door.
  for(const [x,y,w,h] of [[-3.12,1.51,3.76,3.02],[-.12,1.51,.24,3.02],[-.72,2.61,.96,.82]]) {
    box(shell,plaster,x,y,-2.43,w,h,.18);
  }
  box(shell,0xe9dfd0,-.07,1.51,-2.955,.14,3.02,1.09,pattern);
  box(shell,plaster,2.5,1.51,-3.42,5,3.02,.16);
  box(shell,0xe7dace,4.95,1.51,-1.89,.14,3.02,3.14,wallpaper);
  for(const x of [-1.24,-.21])box(shell,black,x,1.12,-2.33,.065,2.24,.16);
  box(shell,black,-.72,2.22,-2.33,1.09,.07,.16);
  box(shell,black,.59,1.1,-3.295,1.02,2.2,.12);
  box(shell,iron,.59,1.055,-3.222,.915,2.11,.032);
  box(shell,0x64838b,.61,1.62,-3.195,.24,.28,.025);
  box(shell,gold,.94,.97,-3.17,.16,.041,.068,brass);
  box(shell,iron,-2.19,.54,.43,.45,1.08,.44);
  for(let i=0;i<4;i++)box(shell,white,-2.19,1.32+i*.488,.43,.42,.49,.42,pattern);
  shade(shell,-2.19,.43,1.1,1);
  for(const x of [-3.95,-2.06,-.14,1.9,3.8])shade(shell,x,x<0?-2.27:-3.25,3.6,.65);
  // Ribbed wall lining in two planes and the rear work surface.
  function wall(x,y,z,w,h) {
    box(lining,0x653b28,x,y,z,w,h,.036);
    const n=Math.round(w/.068);
    for(let i=0;i<n;i++)box(lining,oak(i),x-w/2+(i+.5)*w/n,y,z+.036,.046,h,.045,wood);
  }
  wall(-3.12,2.07,-2.308,3.76,1.9);
  wall(-.12,2.07,-2.308,.24,1.9);
  wall(-.72,2.64,-2.308,.98,.76);
  wall(3,1.505,-3.313,3.82,3.01);
  wall(.55,2.62,-3.313,1.1,.8);
  box(lining,iron,-3.12,.56,-2.286,3.76,1.12,.103);
  box(lining,iron,-.112,.56,-2.286,.23,1.12,.103);
  box(lining,white,3,.925,-2.951,3.71,.077,.56);
  for(const x of [1.2,3.7,4.76])box(lining,0xded5c6,x,.445,-2.95,.075,.89,.55);
  box(lining,iron,4.24,.969,-2.936,.6,.016,.34);
  post(lining,0xc0b89e,4.24,1.098,-3.137,.034,.28,brass);
  post(lining,0xc0b89e,4.24,1.22,-3.055,.032,.2,brass,pi/2);
  for(let i=0;i<3;i++) {
    box(lining,0x171921,1.865+i*1.2,2.39,-3.163,1.186,.675,.08);
    box(lining,i===0?0x115480:0x2d3741,1.865+i*1.2,2.39,-3.116,1.142,.625,.016);
  }
  for(let i=0;i<5;i++)box(lining,0xcde4e8,1.65,2.59-i*.088,-3.103,.5-(i%3)*.045,.019,.006);
  oval(lining,gold,2.14,2.345,-3.1,.405,.283,.024);
  // White waterfall edge, dark backing, individual battens and short pale inserts.
  box(counter,0x513227,0,.535,0,4.16,1.07,.51,wood);
  box(counter,0x875035,0,.535,-.272,4.155,1.068,.036,wood);
  for(let i=0;i<68;i++){
    const x=(i-33.5)*.061;
    box(slats,oak(i),x,.537,.285,.04,1.073,.069,wood);
    if(i%4===1){
      const length=[.85,.55,.36,.67,.45][(i-1)/4%5];
      box(strips,white,x+.0305,1.07-length/2,.316,.019,length,.016);
    }
  }
  box(cap,white,-.03,1.108,.015,4.31,.079,.719);
  box(end,white,-2.12,.537,.015,.079,1.074,.719);
  shade(lining,cx,cz,6.68,1.55);
  for(const x of [1.52,2.83,4.13])shade(lining,x,cz,2.53,1.11);
  // Orchid and till at the end of the counter, as seen on opening night.
  post(furniture,white,4.54,1.226,-1.03,.16,.165);
  post(furniture,0x506041,4.54,1.488,-1.03,.015,.46);
  for(let i=0;i<5;i++){
    oval(furniture,0xa8417e,4.53+.08*Math.sin(i*2),1.72-i*.032,-1.03+.045*Math.cos(i*3),.095,.08,.073);
    oval(furniture,0x35563c,4.54+.048*Math.cos(i),1.362,-1.03+.04*Math.sin(i),.06,.18,.068,base,.48*Math.sin(i),.74*Math.cos(i));
  }
  box(furniture,black,4.004,1.255,-1.13,.285,.205,.074,base,.18);

  // Channel-backed banquettes, stone-patterned tables and ladder-back chairs.
  function bench(x,z,length,side) {
    const depth=side ? .57 : length, width=side ? length : .57;
    box(furniture,iron,x,.18,z,depth,.36,width);
    box(furniture,0xd0bdaa,x,.399,z,depth,.117,width);
    const n=Math.round(length/.166);
    for(let i=0;i<n;i++){
      const t=(i+.5)*length/n-length/2;
      box(furniture,0xe2d2bb,x+(side?.218*side:t),.735,z+(side?t:-.218),side?.134:length/n-.006,.618,side?length/n-.006:.134);
    }
    shade(furniture,x,z,depth*1.85,width*1.85);
  }
  function chair(x,z,side){
    shade(furniture,x,z,.82,.74);
    box(furniture,black,x,.446,z,.421,.062,.42);
    for(const sign of [-1,1]) {
      box(furniture,black,x+side*.184,.48,z+sign*.19,.033,.946,.033);
      box(furniture,black,x-side*.18,.212,z+sign*.19,.034,.418,.034);
    }
    for(let i=0;i<4;i++)box(furniture,black,x+side*.184,.665+i*.085,z,.035,.044,.38);
  }
  function table(x,z,w,d){
    shade(furniture,x,z,w*1.8,d*2);
    box(furniture,0xffffff,x,.771,z,w,.053,d,marble);
    box(furniture,black,x,.728,z,w-.041,.036,d-.041);
    for(const j of (w>1.2?[-.34,.34]:[0])){
      post(furniture,black,x+j,.369,z,.089,.731);
      box(furniture,black,x+j,.026,z,.45,.042,.439);
      shade(furniture,x+j,z,.88,.88);
    }
  }
  bench(-4.61,.611,5.38,-1);
  bench(-3.01,-1.855,2.606,0);
  bench(4.61,1.586,3.43,1);
  for(const z of [-.98,.683,2.426]){
    table(-3.78,z,.794,1.239);
    for(const s of [-1,1])chair(-3.075,z+.298*s,1);
  }
  for(const z of [.585,2.48]){
    table(3.675,z,1.197,.8);
    for(const s of [-1,1]){
      for(const i of [-1,1])box(furniture,black,3.44+.18*i,.233,z+.462*s,.033,.429,.033);
      box(furniture,black,3.44,.446,z+.641*s,.412,.06,.409);
      for(const i of [-1,1])box(furniture,black,3.44+.18*i,.48,z+.819*s,.033,.946,.033);
      for(let i=0;i<4;i++)box(furniture,black,3.44,.665+i*.085,z+.819*s,.38,.044,.035);
    }
    chair(2.757,z,-1);
  }
  table(-2.168,-.967,.82,.845);chair(-1.46,-.967,1);
  table(-1.98,1.922,.754,1.53);
  for(const s of [-1,1]){
    chair(-1.323,1.95+s*.365,1);
    chair(-2.605,1.95+s*.365,-1);
  }
  // The ceiling is cut away to leave the track lighting and brass chandelier visible.
  for(const x of [-3.82,3.7]){
    box(lights,black,x,3.054,.43,.059,.049,5.36);
    for(let i=0;i<5;i++){
      const z=-1.882+i*1.155;
      post(lights,iron,x,2.96,z,.05,.164);
      post(lights,black,x,2.854,z,.122,.19,base,0,.24);
      post(lights,0xffe6a3,x-.026,2.758,z,.107,.017,bulb,0,.24);
    }
  }
  const lx=1.52,lz=.15;
  post(lights,gold,lx,2.804,lz,.025,.469,brass);
  post(lights,gold,lx,3.037,lz,.205,.046,brass);
  oval(lights,gold,lx,2.565,lz,.143,.237,.143,brass);
  for(let i=0;i<12;i++){
    const a=pi*2*i/12, u=Math.sin(a),v=Math.cos(a);
    oval(lights,i%2?0xffefc9:0xfff7e0,lx+.27*u,2.584,lz+.27*v,.098,.425,.109,base,v*.987,-u*.987);
    oval(lights,0xffeab9,lx+.351*u,2.69,lz+.351*v,.085,.085,.085,bulb);
  }
  for(const {parent,geometry,material,items} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,material,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.castShadow=!material.transparent && parent!==lights;
    mesh.receiveShadow=!material.transparent;
    parent.add(mesh);
  }
  batches.clear();
  const sky=new T.HemisphereLight(0xfff9ee,0xdbc3a9,1.65);
  const sun=new T.DirectionalLight(0xffecd2,2.5);
  sun.position.set(-3,9,5);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:28});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.011;sun.shadow.bias=-.00015;
  const rim=new T.DirectionalLight(0xe4f8ff,.83);
  rim.position.set(5,4,-3);
  scene.add(sky,sun,rim);
  const lamps=[[-3.64,-.88],[-2.94,1.88],[1.52,.15],[3.89,1.84],[3.61,-1.9]].map(([x,z])=>{
    const lamp=new T.PointLight(0xffc572,0,4.5,1.7);
    lamp.position.set(x,2.523,z);
    scene.add(lamp);return lamp;
  });
  // Maintain a physical pixel budget even on a large external Retina display.
  let width=1,height=1;
  const aim=new T.Vector3(), direction=new T.Vector3();
  function resize() {
    width=canvas.clientWidth||1; height=canvas.clientHeight||1;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2.5,Math.sqrt(4700000/(width*height))));
    renderer.setSize(width,height,false);
  }
  function draw({angle,tilt,zoom,stage,detail,spread,plan}) {
    const room=1-detail;
    const lift=(node,t)=>{
      node.visible=t>.001;
      node.scale.y=Math.max(.001,t);
    };
    lift(shell,room);
    lift(lining,room*T.MathUtils.clamp(stage,0,1));
    lift(furniture,room*T.MathUtils.clamp(stage-1,0,1));
    const on=T.MathUtils.clamp(stage-2,0,1)*room;
    lamps.forEach(l=>l.intensity=on*3.3);
    overhead.visible=on>.01 && plan<.9;
    overhead.position.y=(1-on)*.46;
    lights.scale.y=.85+.15*on;
    windows[0].scale.y=T.MathUtils.smoothstep(Math.sin(angle),-.3,.2);
    windows[1].scale.y=T.MathUtils.smoothstep(-Math.sin(angle),-.3,.2);
    for(const w of windows)w.visible=w.scale.y>.01;
    lift(counter,Math.max(detail,T.MathUtils.clamp(stage,0,1)));
    slats.position.z=spread*.68; strips.position.z=spread*1.295;
    cap.position.y=spread*.65;end.position.x=-spread*.512;
    counter.position.z=cz-spread*.565;
    aim.set(cx*detail-.14*spread,1.28*room+.55*detail+.279*spread,cz*detail);
    direction.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt));
    camera.position.copy(aim).addScaledVector(direction,28);
    camera.lookAt(aim);
    const vwidth=(12.59-plan*1.15)*room+detail*5.56+(width<580?2.6:1.12)*spread;
    const vheight=(8.47-plan*.72)*room+detail*3.52+spread*.93;
    const margin=Math.min(height*.31,height<550?107:123);
    const scale=Math.min(width/vwidth,(height-margin)/vheight)*zoom;
    camera.left=-width/(2*scale);camera.right=-camera.left;
    camera.top=height/(2*scale);camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  // Project leaders from the actual moving parts onto the vector overlay.
  function project(x,y,z) {
    const v=new T.Vector3(x,y,z).project(camera);
    return [(v.x+1)*width/2,(1-v.y)*height/2];
  }
  function counterPoints(){
    const z=counter.position.z;
    return [
      project(cx+1.58,cap.position.y+1.148,z),
      project(cx-1.99,.835,z+.235),
      project(cx-2.12+end.position.x,.34,z+.36),
      project(cx-.9,.09,z+.32+slats.position.z),
      project(cx+1.46,.85,z+.32+strips.position.z)
    ];
  }
  return {resize,draw,project,counterPoints};
}
