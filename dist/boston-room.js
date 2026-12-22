// Dining room study. The plan and camera stops use the same seating groups.
// Coordinates are illustrative. Only the two photographed elevations are modelled.
import * as T from './assets/vendor/three-170.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>x*x*(3-2*x);
const lerp=(a,b,t)=>a+(b-a)*t;

export function roomStudy(canvas,reduced){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene();
  const cam=new T.PerspectiveCamera(37,1,.055,80);
  const light=new T.DirectionalLight(0xffebca,2.4);
  light.position.set(-3.6,9,5.6);light.castShadow=true;
  const shadowSize=matchMedia('(pointer:coarse)').matches?1024:2048;
  light.shadow.mapSize.set(shadowSize,shadowSize);
  light.shadow.normalBias=.015;light.shadow.bias=-.00009;
  Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:26});
  const sky=new T.HemisphereLight(0xfff4e7,0xe7b089,1.38);
  const fill=new T.DirectionalLight(0xdce8ff,1.12);fill.position.set(6,3,4);
  const glints=[-2.04,-.12,1.8,3.72].map(x=>{
    const spot=new T.PointLight(0xffb269,.89,2.34,2);
    spot.position.set(x,2.02,-2.17);
    return spot;
  });
  scene.add(sky,light,fill,...glints);

  let seed=19;
  const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  const paint=(w,h,draw)=>{
    const panel=document.createElement('canvas');panel.width=w;panel.height=h;
    const ctx=panel.getContext('2d');draw(ctx,w,h);
    const tex=new T.CanvasTexture(panel);tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
    return tex;
  };
  const surface=(color,map=null,roughness=.74,metalness=0)=>new T.MeshStandardMaterial({color,map,roughness,metalness});
  const unlit=color=>new T.MeshBasicMaterial({color});
  const wood=paint(512,256,(c,w,h)=>{
    c.fillStyle='#ffe5bd';c.fillRect(0,0,w,h);
    for(let i=0;i<1400;i++){
      c.strokeStyle=random()>.43?'#6123001c':'#fffee373';
      const x=random()*640-160,y=random()*270-7,s=random()*600;
      c.lineWidth=random()+.3;c.beginPath();c.moveTo(x,y);
      c.bezierCurveTo(x+.28*s,y+random()*6,x+.54*s,y-5,x+s,y);c.stroke();
    }
  });
  const upholstery=kind=>paint(256,384,(c,w,h)=>{
    c.fillStyle='#f5ebda';c.fillRect(0,0,w,h);
    for(let i=0;i<20000;i++){
      c.fillStyle=random()>.55?'#4b251e3c':'#fff7db76';c.fillRect(random()*w,random()*h,2,1);
    }
    if(!kind)return;
    c.lineWidth=1.8;
    c.strokeStyle='#fff7df88';
    for(let x=-12;x<=w+30;x+=34)for(let y=-12;y<=h+40;y+=42){
      c.beginPath();
      if(kind===1){c.moveTo(x,y-21);c.bezierCurveTo(x-15,y-7,x-15,y+10,x,y+21);c.bezierCurveTo(x+15,y+10,x+15,y-7,x,y-21)}
      else c.arc(x,y,14,0,Math.PI*2);
      c.stroke();
    }
  });
  const pattern=paint(512,416,(c,w,h)=>{
    c.fillStyle='#bdafa1';c.fillRect(0,0,w,h);
    c.fillStyle='#ebd9b6';c.fillRect(0,234,w,182);
    c.fillStyle='#8f9c91';c.fillRect(0,253,w,163);
    c.fillStyle='#c7c2b2';c.fillRect(0,274,w,12);
    c.lineWidth=51;c.strokeStyle='#fffaf0eb';
    for(const [x,y,r] of [[28,418,80],[28,418,170],[28,418,282],[492,115,105],[492,115,199]]){
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
    }
    c.beginPath();c.moveTo(80,-12);c.lineTo(341,416);c.stroke();
  });
  const screen=paint(384,215,(c,w,h)=>{
    c.fillStyle='#30373e';c.fillRect(0,0,w,h);
    c.fillStyle='#53534b';c.fillRect(0,23,w,13);
    c.fillStyle='#62594e';c.fillRect(165,30,8,h);
    c.fillStyle='#332f2c';c.fillRect(0,164,w,51);
    c.fillStyle='#b7b2a218';c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(0,h);c.fill();
  });
  const dark=surface(0x392520,wood), trim=surface(0x5b3829,wood);
  const maple=surface(0xd29a62,wood,.5),oak=surface(0x995f38,wood),black=surface(0x221f1b);
  const wall=surface(0xe1d1b8),plaster=surface(0xc8b497),floor=surface(0x6c6257);
  const rim=surface(0xa78452,null,.4,.42),steel=surface(0x443d37,null,.4,.52);
  const brushed=surface(0xc5b7a2,null,.43,.3),glass=surface(0xeae3ce,pattern,.39,.17);
  const backs=[surface(0x625c54,upholstery(0)),surface(0xbc5033,upholstery(1)),surface(0xdf9c4b,upholstery(2))];
  const grey=surface(0x554e47), hide=surface(0x993d29);
  const television=surface(0xffffff,screen,.28);
  const lamp=unlit(0xffefc0), led=unlit(0xff4a2a);
  const day=unlit(0xfbf1da), outdoors=unlit(0xc0cbb0);
  const rust=surface(0x902e22);
  // Batch repeated solids by geometry and finish. The lighting and camera
  // can change without rebuilding the timber, glazing, seating or chairs.
  const boxes=new T.BoxGeometry(), post=new T.CylinderGeometry(1,1,1,22);
  const shade=new T.CylinderGeometry(.34,1,1,30);
  const batches=new Map(), handle=new T.Object3D();
  function part(shape,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const key=shape.id+'/'+mat.id;
    if(!batches.has(key))batches.set(key,{shape,mat,poses:[]});
    handle.position.set(x,y,z);handle.scale.set(w,h,d);handle.rotation.set(rx,ry,rz);
    handle.updateMatrix();batches.get(key).poses.push(handle.matrix.clone());
  }
  const box=(...args)=>part(boxes,...args);
  const pole=(m,x,y,z,r,h)=>part(post,m,x,y,z,r,h,r);
  const glow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,3,64,64,64);
    g.addColorStop(0,'#ffffff');g.addColorStop(.6,'#fffd');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shadow=new T.MeshBasicMaterial({map:glow,color:0x190f09,transparent:true,opacity:.59,depthWrite:false});
  const plane=new T.PlaneGeometry();
  const contact=(x,z,w,d,y=.009)=>part(plane,shadow,x,y,z,w,d,1,-Math.PI/2);
  const ambient=new T.MeshBasicMaterial({map:glow,color:0x381e12,transparent:true,opacity:.29,depthWrite:false});
  part(plane,ambient,0,-.34,0,13.4,8.75,1,-Math.PI/2);
  // Dark edge to the section, banded with a narrow line of brass.
  box(dark,0,-.15,0,10.45,.29,6.6);
  box(rim,0,-.20,0,10.46,.018,6.61);
  box(floor,0,-.01,0,10.4,.022,6.54);
  const stone=[0xafa08c,0xa99b89,0xb3a795,0xafa491,0xb5a592].map(c=>surface(c));
  for(let i=0;i<16;i++)for(let j=0;j<10;j++)box(stone[Math.floor(random()*5)],(i-7.5)*.648,-.006,(j-4.5)*.65,.644,.024,.646);
  box(wall,0,1.65,-3.126,10.36,3.3,.18);
  box(dark,0,3.32,-3.124,10.42,.063,.22);
  box(trim,0,.51,-3,10.3,1,.074);
  box(dark,0,1.18,-2.96,10.3,.056,.135);
  box(trim,0,.092,-2.96,10.29,.18,.052);
  // A ribbed face and a narrow red line above the glass panels.
  box(dark,.88,3.056,-2.94,8.5,.488,.25);
  for(let i=0;i<102;i++)box(oak,-3.30+i*.0825,3.056,-2.81,.039,.466,.043);
  box(led,.88,2.81,-2.78,8.51,.041,.08);
  const bounce=new T.MeshBasicMaterial({map:glow,color:0xff2e11,transparent:true,opacity:.58,depthWrite:false,blending:T.AdditiveBlending});
  for(let i=0;i<12;i++)part(plane,bounce,-3+i*.7,2.82,-2.769,1.58,.38,1);
  for(const x of [-1.64,3.28]){
    box(trim,x,2.006,-2.98,2.19,1.344,.108);
    box(glass,x,2.006,-2.916,2.05,1.208,.032);
    box(oak,x,1.332,-2.93,2.33,.054,.22);
  }
  box(black,.77,2.10,-2.86,1.84,1.046,.146);
  box(television,.77,2.1,-2.78,1.783,.99,.02);
  // Window elevation. The warm band, exterior planting and parasols sit
  // beyond the mullions, so a seat-height view still has foreground depth.
  box(plaster,-5.05,1.65,0,.18,3.3,6.26);box(dark,-5.05,3.32,0,.24,.06,6.43);
  for(const z of [-2.05,0,2.05]){
    box(day,-4.94,1.78,z,.08,2.26,1.88);
    box(outdoors,-4.887,1.08,z,.014,.81,1.84);
    box(trim,-4.85,.63,z,.22,.1,1.94);
    box(trim,-4.85,2.94,z,.15,.085,1.94);
    box(steel,-4.809,2.41,z,.075,.046,1.91);
    for(const d of [-.921,0,.921])box(steel,-4.815,1.8,z+d,.079,2.27,.048);
    if(z){
      box(dark,-4.866,1.277,z+.085,.018,1.28,.023);
      part(new T.CylinderGeometry(.03,1,1,8),rust,-4.868,1.955,z+.085,.023,.32,.79);
    }
  }
  for(const x of [-4.38,-3.75]){
    for(const y of [1.7,2.32]){
      box(dark,x,y,-2.993,.525,.54,.105);
      box(wall,x,y,-2.932,.46,.486,.03);
      box(steel,x,y,-2.91,.305,.334,.025);
      box(brushed,x,y,-2.884,.17,.145,.027);
    }
  }
  // Four pairs of benches, tucked under the timber divider caps.
  for(let i=0;i<=4;i++){
    const x=-3+i*1.92;
    box(dark,x,.653,-2.16,.115,1.30,1.6);
    box(wall,x,1.046,-2.161,.125,.501,1.47);
    box(trim,x,1.323,-2.161,.168,.059,1.64);
    box(oak,x,.65,-1.37,.128,1.32,.083);
  }
  function table(x,z,w,d,y){
    pole(steel,x,y*.47,z,.048,y*.94);pole(black,x,.035,z,.199,.058);
    pole(rim,x,.08,z,.079,.03);
    box(dark,x,y-.039,z,w,.051,d);box(maple,x,y-.006,z,w-.014,.024,d-.014);
    contact(x,z,.74,.74);
  }
  function pendant(x,z,top){
    box(steel,x,3.00,z-.33,.04,.04,.88);
    pole(steel,x,(3+top)*.5,z,.011,3-top);
    pole(brushed,x,top+.01,z,.05,.114);
    part(shade,brushed,x,top-.122,z,.17,.17,.17);
    pole(lamp,x,top-.214,z,.165,.016);
  }
  for(let i=0;i<4;i++){
    const x=-2.04+i*1.92,z=-2.158;
    for(const side of [-1,1]){
      const back=x+.744*side, bx=x+.620*side;
      box(black,bx,.143,z,.505,.248,1.358);
      box(grey,bx,.299,z,.57,.145,1.41);
      box(grey,bx,.425,z,.586,.141,1.411);
      box(backs[i%3],back,.745,z,.16,.58,1.386,0,0,-side*.075);
      part(post,backs[i%3],back+.01*side,1.074,z,.098,1.373,.091,Math.PI/2);
      contact(bx,z,1.12,2.02);
    }
    table(x,z,.697,1.22,.774);
    pendant(x,z,2.368);
  }
  function chair(x,z,direction,high=false){
    const y=high?.66:.422;
    for(const dx of [-.188,.188])for(const dz of [-.18,.18]){
      box(dark,x+dx,y*.5,z+dz,.036,y,.038);
    }
    if(high)for(const dx of [-.187,.187])box(steel,x+dx,.259,z,.024,.024,.38);
    box(dark,x,y,z,.454,.067,.44);
    box(high?grey:hide,x,y+.056,z,.448,.072,.44);
    box(trim,x,y+.302,z+.206*direction,.437,.405,.051,-.135*direction);
    for(const dx of [-.192,.192])box(trim,x+dx,y+.494,z+.237*direction,.042,.124,.051,-.135*direction);
    box(dark,x,y+.537,z+.241*direction,.455,.082,.059);
    box(black,x,y+.51,z+.268*direction,.141,.042,.021);
    contact(x,z,.91,.75);
  }
  for(let i=0;i<4;i++){
    const x=-1.506+i*1.347;
    table(x,1.12,1.343,.94,.772);
    for(const d of [-1,1])for(const dx of [-.321,.321])chair(x+dx,1.12+d*.668,d);
  }
  for(const z of [-1.988,0,1.988]){
    table(-4.091,z,1.144,.735,1.003);
    for(const dx of [-.283,.283])for(const d of [-1,1])chair(-4.091+dx,z+.596*d,d,true);
  }
  for(const {shape,mat,poses} of batches.values()){
    const obj=new T.InstancedMesh(shape,mat,poses.length);
    poses.forEach((matrix,i)=>obj.setMatrixAt(i,matrix));
    obj.castShadow=!mat.transparent&&!mat.isMeshBasicMaterial;
    obj.receiveShadow=!mat.isMeshBasicMaterial;
    scene.add(obj);
  }


  // Ease the lens, its focus, then the eye position together between stops.
  // The overview fits all eight corners of the cutaway, even in portrait.
  const keyframes=[
    {x:0,y:1.24,z:-.22,yaw:.46,elev:.57,r:19,fov:34,overview:1},
    {x:.3,y:1.24,z:-2.25,yaw:1.048,elev:.102,r:5.47,fov:48,overview:0},
    {x:-.895,y:.87,z:.34,yaw:1.33,elev:.196,r:5.33,fov:49,overview:0},
    {x:-4.22,y:1.24,z:.125,yaw:1.036,elev:.105,r:4.89,fov:51,overview:0}
  ];
  let pose={...keyframes[0],zoom:1},mode=0,raf,dead=false,drag;
  function render(){
    if(dead||!canvas.clientWidth||!canvas.clientHeight)return;
    const {x,y,z,yaw,elev,r,fov,overview,zoom}=pose;
    cam.aspect=canvas.clientWidth/canvas.clientHeight;
    const span=Math.hypot(5.2,3.3),view=Math.sin(elev)*span+Math.cos(elev)*1.85;
    const scale=cam.aspect<1.3?1.29:1.24;
    const fit=Math.max(view*scale,span*1.096/cam.aspect)/Math.tan(fov*Math.PI/360);
    const radius=lerp(r,fit,overview);
    cam.position.set(x+radius*Math.sin(yaw)*Math.cos(elev),y+radius*Math.sin(elev),z+radius*Math.cos(yaw)*Math.cos(elev));
    cam.zoom=zoom;cam.fov=fov;
    cam.lookAt(x,y,z);cam.updateProjectionMatrix();
    renderer.render(scene,cam);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||dead)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(1650000/(w*h))));
    renderer.setSize(w,h,false);render();
  }
  function tween(destination,immediate=false,duration=1120){
    cancelAnimationFrame(raf);
    if(reduced.matches||immediate){pose=destination;render();return}
    const from={...pose},start=performance.now();
    function step(now){
      if(dead)return;
      const t=clamp((now-start)/duration,0,1);
      for(const k in from)pose[k]=lerp(from[k],destination[k],smooth(t));
      render();
      if(t<1)raf=requestAnimationFrame(step);
    }
    raf=requestAnimationFrame(step);
  }
  function fly(n,immediate=false){
    mode=n;
    tween({...keyframes[n],zoom:1},immediate);
  }
  function zoom(factor){
    cancelAnimationFrame(raf);pose.zoom=clamp(pose.zoom*factor,.75,2.15);render();
  }
  function orbit(dx,dy){
    cancelAnimationFrame(raf);
    pose.yaw=clamp(pose.yaw+dx,mode?.28:-1.37,mode?1.56:1.42);
    pose.elev=clamp(pose.elev+dy,.053,1.48);
    render();
  }
  const listen=new AbortController();
  const bind=(name,fn)=>canvas.addEventListener(name,fn,{signal:listen.signal});
  bind('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  });
  bind('pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    orbit((drag.x-e.clientX)*.007,(e.clientY-drag.y)*.007);drag.x=e.clientX;drag.y=e.clientY;
  });
  bind('lostpointercapture',()=>drag=null);
  bind('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const act={ArrowLeft:()=>orbit(-.14,0),ArrowRight:()=>orbit(.14,0),ArrowUp:()=>orbit(0,.1),ArrowDown:()=>orbit(0,-.1),
      '+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),Home:()=>fly(mode)}[e.key];
    if(act){e.preventDefault();act()}
  });
  const watch=new ResizeObserver(resize);watch.observe(canvas);
  resize();
  return {fly,zoom,resize,light(night){
    light.intensity=night?.33:2.4;sky.intensity=night?.48:1.38;fill.intensity=night?.46:1.12;
    light.color.set(night?0xbbceff:0xffebca);
    day.color.set(night?0x243e56:0xfbf1da);
    outdoors.color.set(night?0x1b3029:0xc0cbb0);
    television.emissive.set(night?0x526696:0x000000);
    glints.forEach(p=>p.intensity=night?2.69:.89);
    render();
  },destroy(){
    dead=true;
    listen.abort();cancelAnimationFrame(raf);watch.disconnect();
    for(const {shape,mat} of batches.values()){shape.dispose();mat.map?.dispose();mat.dispose()}
    scene.traverse(obj=>{if(obj.isInstancedMesh)obj.dispose()});
    light.shadow.dispose();renderer.dispose();
  }};
}
