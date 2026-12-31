// An architectural study of the front of house, proportioned from the site photographs.
import * as T from './assets/vendor/three-170.js';

const pi = Math.PI;
const clamp = T.MathUtils.clamp;
export async function buildRoom(canvas, plate) {
  const cinematic=!!plate?.cinematic;
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:cinematic?'high-performance':'low-power'});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,80);
  plate?.attach?.(renderer,scene);
  const group = (parent = scene) => {
    const child = new T.Group();
    parent.add(child);
    return child;
  };
  const base = group(), patch = group(), risers = group(), floor = group();
  const bones = group(), rear = group(), serviceWall = group(), steel = group(), divider = group(), cap = group();
  const cabinets = group(), display = group(), dining = group(), ceiling = group();
  const canopy = group(), glazingWall = group();
  const light = new T.DirectionalLight(0xffedd4,2.02);
  light.position.set(-6,10,4);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(cinematic?1024:1536);
  Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:25});
  light.shadow.normalBias = .009;
  light.shadow.bias = -.00028;
  const bounce = new T.DirectionalLight(0xd2edff,.76);
  bounce.position.set(3,5,-5);
  scene.add(light, bounce, new T.HemisphereLight(0xfff7ea,0xdab997,1.52));

  // Tile joints, oak grain and aggregate use fixed, repeatable patterns at every scale.
  let seed = 4387;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function texture(size,paint) {
    const source = typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');
    source.width = source.height = size;
    paint(source.getContext('2d'),size);
    const map = new T.CanvasTexture(source);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const finish = (options = {}) => new T.MeshStandardMaterial({roughness:.72,...options});
  const solid = finish(), nickel = finish({metalness:.35,roughness:.31});
  const glaze = finish({roughness:.21,metalness:.13});
  const glazing = finish({transparent:true,opacity:.24,depthWrite:false,roughness:.18,side:T.DoubleSide});
  const lit = new T.MeshBasicMaterial();
  if(plate?.pause)await plate.pause();
  const concrete = finish({map:texture(512,(c,n)=>{
    c.fillStyle='#d6c8b6';
    c.fillRect(0,0,n,n);
    for(let i=0;i<58000;i++) {
      c.fillStyle=i%2?'#6c573333':'#faf7ec66';
      c.fillRect(random()*n,random()*n,random()*2.5,random()*2.5);
    }
  })});
  if(plate?.pause)await plate.pause();
  const wood = finish({map:texture(512,(c,n)=>{
    c.fillStyle='#fff3de';
    c.fillRect(0,0,n,n);
    for(let i=0;i<390;i++) {
      const y=random()*n;
      c.strokeStyle='rgba(110,62,28,'+random()*.24+')';
      c.lineWidth=random()*3;
      c.beginPath();
      c.moveTo(0,y);
      c.bezierCurveTo(n*.45,y+random()*20,n*.7,y-random()*18,n,y);
      c.stroke();
    }
  })});
  const plank = finish({map:texture(1024,(c,n)=>{
    c.fillStyle='#79624f';
    c.fillRect(0,0,n,n);
    const w=n/36,h=n/7;
    for(let i=0;i<36;i++) {
      const offset=random()*h;
      for(let j=-1;j<7;j++) {
        const x=i*w,y=offset+h*j;
        c.fillStyle=['#c8b7a1','#bba890','#ae9980','#cdbb9e','#b4a18b','#d0c0ac'][Math.floor(random()*6)];
        c.fillRect(x+.5,y+.5,w-.83,h-.86);
        for(let l=0;l<36;l++) {
          c.fillStyle=l%2?'#6d52351a':'#fffdea20';
          c.fillRect(x+random()*w,y+random()*.25*h,random()*1.8,h*.64);
        }
      }
    }
  })});
  const fade = texture(128,(c,n)=>{
    const g=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    g.addColorStop(0,'white');g.addColorStop(.54,'#ffffff96');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,n,n);
  });
  const shadow = new T.MeshBasicMaterial({map:fade,transparent:true,depthWrite:false,opacity:.54});
  const halo = new T.MeshBasicMaterial({map:fade,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.45});
  const gleam = new T.MeshBasicMaterial({map:fade,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.25});
  const loader = new T.TextureLoader();
  async function panel(name) {
    const url=new URL('assets/stories/ux-'+name+'.webp',import.meta.url);
    let map;
    if(typeof document==='undefined'){
      const response=await fetch(url);
      if(!response.ok)throw Error('Missing Uxbridge panel '+name);
      const bitmap=await createImageBitmap(await response.blob(),{imageOrientation:'flipY'});
      map=new T.Texture(bitmap);
      map.flipY=false;
      map.needsUpdate=true;
    }else map=await loader.loadAsync(url.href);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return new T.MeshBasicMaterial({map});
  }
  const [logo,menu,poster,special]=await Promise.all(['mark','menu','motto','special'].map(panel));
  const unitBox=new T.BoxGeometry(),circle=new T.CylinderGeometry(.5,.5,1,24),plane=new T.PlaneGeometry();
  // Rails, tiles, studs and furniture share geometry and instance buffers by assembly.
  const parts=new Map(), pose=new T.Object3D();
  function item(parent,shape,mat,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const key=[parent.id,shape.id,mat.id].join('/');
    if(!parts.has(key))parts.set(key,{parent,shape,mat,instances:[]});
    pose.position.set(x,y,z);
    pose.rotation.set(rx,ry,rz);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    parts.get(key).instances.push([pose.matrix.clone(),new T.Color(color)]);
  }
  function box(parent,col,x,y,z,w,h,d,mat=solid,rx,ry,rz) {
    item(parent,unitBox,mat,col,x,y,z,w,h,d,rx,ry,rz);
  }
  function tube(parent,col,x,y,z,r,h,mat=nickel,rx,rz) {
    item(parent,circle,mat,col,x,y,z,r,h,r,rx,0,rz);
  }
  function decal(parent,mat,x,y,z,w,h,ry=0) {
    item(parent,plane,mat,0xffffff,x,y,z,w,h,1,0,ry);
  }
  function shade(parent,x,z,w,d,y=.018) {
    item(parent,plane,shadow,0x2c180f,x,y,z,w,d,1,-pi/2);
  }
  const black=0x27292a, edge=0x111717, enamel=0xfffdf2, oak=0xeab57b, metal=0xc5cdd0;
  // Looking in from the storefront (+Z), the booths are on the left and the
  // kitchen is on the right. The trench photo looks ACROSS this axis toward
  // the electrical panel. The stub-ups sit along the tall service partition.
  // These shared positions are diagrammatic, not surveyed pipe coordinates.
  const service=[3.918,.72,.67,5.26], counter=[1.965,.09,.85,5.72];
  const sink=[3.897,2.26], dividerRuns=[[.17,.06,5.64,false],[-.91,2.79,1.99,true]];
  const lineX=service[0]+.055;
  const sillZ=3.49;
  box(base,0x3c362f,0,-.546,0,8.8,.08,8.4);
  box(base,0x796047,0,-.433,0,8.8,.15,8.4,concrete);
  if(plate?.pause)await plate.pause();
  // One set of openings also defines the concrete repair, including the
  // short return at the service partition that continues beyond the cutaway.
  const trenches=[
    [-.66,4.4,3.08,3.87],
    [3.554,4.4,-1.61,3.08]
  ];
  function fill(parent,x1,x2,z1,z2,y,h,color){
    box(parent,color,(x1+x2)/2,y,(z1+z2)/2,x2-x1,h,z2-z1,concrete);
  }
  const xs=[...new Set([-4.4,4.4,...trenches.flatMap(t=>t.slice(0,2))])].sort((a,b)=>a-b);
  const zs=[...new Set([-4.2,4.2,...trenches.flatMap(t=>t.slice(2))])].sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const x=xs[i-1],z=zs[j-1];
    if(!trenches.some(([l,r,t,b])=>x>=l&&x<r&&z>=t&&z<b))
      fill(base,x,xs[i],z,zs[j],-.183,.352,0xf5f1ea);
  }
  for(const opening of trenches)fill(patch,...opening,-.055,.098,0xffffff);
  const jade=0x048d7d;
  function link([x,z],[u,v],diameter=.197,col=jade,collar=false) {
    const angle=Math.atan2(u-x,v-z),len=Math.hypot(u-x,v-z);
    item(base,circle,solid,col,(u+x)/2,-.231,(v+z)/2,diameter,len+.045,diameter,pi/2,0,-angle);
    if(collar)item(base,circle,solid,enamel,x,-.231,z,diameter+.038,.13,diameter+.038,pi/2,0,-angle);
  }
  const run=[[-.65,sillZ-.16],[-.33,sillZ-.16],[.81,sillZ-.16],[1.21,sillZ],[lineX-.34,sillZ],[lineX,sillZ-.32],[lineX,sink[1]],[lineX,-.95],[lineX,-1.29]];
  for(let i=1;i<run.length;i++)link(run[i-1],run[i],.197,i===1?black:jade,i>1);
  link([lineX-.34,sillZ],[4.4,sillZ]);
  link([lineX,.63],[4.4,.63],.139,black);
  for(const z of [.63,sink[1]])tube(base,enamel,lineX,-.231,z,.227,.21,solid,pi/2);
  link([lineX,-1.29],[4.235,-1.29],.14,black,true);
  for(const [x,z] of [sink,[4.235,-1.29],[4.217,.63]]){
    tube(risers,black,x,.028,z,.142,.52,solid);
    tube(risers,black,x,.196,z,.164,.113,solid);
    tube(risers,0xff7a1b,x,.284,z,.162,.064,solid);
  }
  // Draw the future footprint directly on the slab so a turn of the camera
  // or a stage change cannot move the counter, sink and service route apart.
  const layout=group();
  // The standalone story draws this survey before the floor goes down.
  // The homepage starts inside the fitted room and never uses that texture.
  const stencil = cinematic ? null : new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,
    map:texture(1536,(c,n)=>{
      c.scale(n/8.8,n/8.4);
      c.translate(4.4,4.2);
      c.strokeStyle='#23483e';
      c.lineWidth=.021;
      c.setLineDash([.095,.05]);
      function outline(x,z,w,d,tint='#1d57431a'){
        c.fillStyle=tint;
        c.fillRect(x-w/2,z-d/2,w,d);
        c.strokeRect(x-w/2,z-d/2,w,d);
      }
      outline(...counter);
      outline(...service);
      outline(3.31,-3.59,1.65,.97);
      c.setLineDash([]);
      c.lineWidth=.014;
      for(const [x,z,l,turn] of dividerRuns)outline(x,z,turn?l:.14,turn?.14:l,'#25393332');
      for(const z of [-1.76,-.303,1.155]) {
        outline(-.982,z,.692,.654,'#ffffff24');
        for(const side of [-1,1])outline(-.982+.549*side,z,.37,.37,'#ffffff14');
      }
      for(let i=0;i<4;i++){
        const z=-3.628+1.655*i;
        outline(-3.712,z,1.1,(i===0||i===3) ? .46 : .83);
        if(i<3)outline(-3.715,z+.827,.97,.57,'#ffffff24');
      }
      outline(2,2.35,.45,.52);
      for(let i=0;i<7;i++)outline(1.965,-1.93+i*.278,.63,.23);
      for(let i=0;i<10;i++)outline(2.67+.14*i,-3.59,.058,.73);
      c.lineWidth=.028;
      c.strokeStyle='#fef7de';
      outline(...sink,.49,.64,'#ffffff00');
    })
  });
  if(stencil)item(layout,plane,stencil,0xffffff,0,.013,0,8.8,8.4,1,-pi/2);
  box(floor,0xffffff,0,.003,0,8.8,.019,8.4,plank);
  // The near two elevations are sectioned at the sill to keep the interior legible.
  box(base,0x394341,-4.36,.055,0,.084,.124,8.4);
  for(const z of [-4.14,-2.34,-.53,1.27,3.07,4.14])box(base,metal,-4.36,.21,z,.082,.42,.065,nickel);
  for(const x of [-.48,3.58])box(base,metal,x,.035,4.165,1.52,.062,.068,nickel);
  for (let i=0;i<22;i++) {
    const x=-4.35+8.7*i/21;
    box(bones,metal,x,1.536,-4.2,.045,3.07,.12,nickel);
    box(bones,0x6a747b,x+.016,1.536,-4.139,.008,3.07,.007);
    box(bones,metal,4.38,1.536,x*.95,.12,3.07,.045,nickel);
    if(i%3===1)box(bones,0xc89a70,x,.81,-4.2,.375,.287,.07,wood);
  }
  for (const y of [.019,3.08]) {
    box(bones,metal,0,y,-4.2,8.8,.048,.139,nickel);
    box(bones,metal,4.38,y,0,.139,.048,8.4,nickel);
  }
  box(rear,0x666460,0,1.54,-4.2,8.8,3.08,.15);
  box(rear,0x333733,0,.075,-4.11,8.8,.15,.04);
  box(rear,0x414542,0,3.095,-4.2,8.82,.045,.17);
  box(serviceWall,0xb8b6aa,4.38,1.54,0,.14,3.08,8.4);
  for(let row=0;row<20;row++) {
    for(let i=0;i<28;i++) {
      const z=-4.05+i*.3;
      box(serviceWall,0xf9f7ef,4.299,.077+row*.154,z,.027,.148,.295,glaze);
    }
  }
  box(serviceWall,0x474c48,4.38,3.095,0,.16,.045,8.44);
  decal(serviceWall,logo,4.278,cinematic ? 1.905 : 1.663,cinematic ? .13 : -.85,1.89,.82,-pi/2);
  box(serviceWall,enamel,4.205,2.485,-.85,.19,.245,1.23);
  box(serviceWall,0x5b6260,4.102,2.401,-.85,.02,.027,1.04);
  box(rear,0x383a37,-1.84,1.62,-4.097,2.32,1.1,.07);
  decal(rear,poster,-1.84,1.62,-4.054,2.23,1.015);
  box(rear,enamel,-1.84,2.49,-4.02,1.17,.29,.22);
  box(rear,0x585b58,-1.84,2.39,-3.9,1.04,.022,.015);
  box(rear,0x282b2b,.82,2.21,-4.048,1.08,.637,.094);
  decal(rear,special,.82,2.21,-3.993,1.02,.568);
  // Light-gauge frame, tile courses and the timber return share the same centreline.
  function partition(x,z,length,turn) {
    function part(parent,col,u,y,v,w,h,d,mat) {
      if(turn)box(parent,col,x+u,y,z+v,w,h,d,mat);
      else box(parent,col,x+v,y,z+u,d,h,w,mat);
    }
    for(const y of [.034,1.018])part(steel,metal,0,y,0,length,.048,.094,nickel);
    const count=Math.ceil(length/.405);
    for(let i=0;i<=count;i++) {
      const u=(i/count-.5)*(length-.04);
      part(steel,metal,u,.524,0,.035,.977,.085,nickel);
      part(steel,0x717e81,u+.014,.524,0,.009,.95,.044);
    }
    part(divider,0x898986,0,.535,0,length,1.04,.139);
    const modules=Math.round(length/.327),pitch=length/modules;
    for(const side of [-1,1]) {
      for(let j=0;j<7;j++) {
        for(let i=0;i<modules+j%2;i++) {
          const start=Math.max(0,i-.5*(j%2)),end=Math.min(modules,i+1-.5*(j%2));
          part(divider,0x242729,(start+end-modules)*pitch/2,.141+j*.139,side*.077,(end-start)*pitch-.006,.133,.025,glaze);
        }
      }
    }
    part(cap,oak,0,1.066,0,length+.025,.052,.219,wood);
    shade(divider,x,z,turn?length*1.45:.57,turn?.57:length*1.45);
  }
  for(const run of dividerRuns)partition(...run);

  if(plate?.pause)await plate.pause();
  // Cabinet elevations and the work aisle, looking from the till to the cooking hood.
  function millwork(x,z,width,length,height,front,surface=enamel) {
    box(cabinets,edge,x,.075,z,width-.08,.14,length-.06);
    box(cabinets,black,x,(height+.074)/2,z,width,height-.166,length);
    box(cabinets,surface,x,height-.022,z,width+.046,.048,length+.024);
    const count=Math.ceil(length/.55);
    for(let i=0;i<count;i++) {
      const p=z+(i+.5-count/2)*length/count;
      box(cabinets,0x353636,x+front*(width/2+.008),height*.54,p,.023,height-.23,length/count-.014);
      if(x>3)box(cabinets,metal,x-width/2-.027,height-.18,p+.13,.027,.11,.015,nickel);
    }
    shade(cabinets,x,z,width*1.9,length*1.43);
  }
  millwork(...service,.928,-1);
  millwork(...counter,.94,-1);
  box(cabinets,enamel,1.526,.522,.552,.052,.858,1.012);
  for(let i=0;i<4;i++)tube(cabinets,0x333936,1.77,.94,.23+i*.2,.114,.016);
  for(const z of [-2.46,1.29]) {
    box(cabinets,black,1.97,1.072,z,.86,.31,.43);
    box(cabinets,enamel,1.97,1.242,z,.902,.048,.47);
  }
  for(let i=1;i<=4;i++) {
    box(cabinets,edge,1.512,.118+i*.15,-1.33,.012,.009,2.88);
    box(cabinets,edge,1.512,.118+i*.15,2.01,.012,.009,1.86);
  }
  box(display,0x9ab0af,1.81,1.168,-1.095,.013,.412,1.98,glazing,0,0,-.31);
  box(display,0x94b7b7,2,1.36,-1.095,.523,.018,1.98,glazing);
  for(const z of [-2.085,-1.095,-.105]) {
    box(display,metal,1.81,1.162,z,.031,.423,.032,nickel,0,0,-.31);
    box(display,metal,2,1.36,z,.47,.024,.03,nickel);
  }
  for(const x of [1.872,2.193])for(let i=0;i<7;i++) {
    box(display,metal,x,.962,-1.93+i*.278,.299,.037,.267,nickel);
    box(display,0x697577,x,.983,-1.93+i*.278,.267,.011,.233,nickel);
  }
  box(display,edge,2,.987,2.35,.45,.092,.52);
  tube(display,black,2,1.116,2.35,.068,.2);
  box(display,black,2,1.28,2.35,.07,.306,.43,solid,0,0,.24);
  box(display,0x445258,1.96,1.28,2.35,.02,.269,.396,glaze,0,0,.24);
  box(display,metal,sink[0],.932,sink[1],.46,.026,.616,nickel);
  box(display,0x707878,sink[0],.951,sink[1],.411,.015,.548);
  tube(display,metal,4.14,1.074,2.26,.031,.276);
  tube(display,metal,4.015,1.196,2.26,.032,.28,nickel,0,pi/2);
  box(display,black,4.21,1.686,2.51,.138,.344,.358);
  box(display,metal,3.15,1.43,-4.08,2.25,2.64,.11,nickel);
  box(display,metal,3.15,2.46,-3.52,2.29,.54,1.17,nickel);
  box(display,0x6e7878,3.15,2.17,-3.52,2.21,.06,1.07);
  box(display,0x7c8687,3.15,2.438,-2.924,2.21,.045,.027,nickel);
  box(display,black,3.18,2.29,-2.924,.18,.043,.03);
  for(let i=0;i<21;i++)box(display,0x373b39,2.18+i*.097,2.13,-3.624,.047,.035,.696,nickel);
  box(display,metal,3.31,.445,-3.591,1.65,.881,.966,nickel);
  box(display,black,3.31,.9,-3.56,1.54,.052,.88);
  for(let i=0;i<5;i++)tube(display,black,2.78+i*.258,.7,-3.1,.076,.072,nickel,pi/2);
  for(const z of [-2.963,-2.037])box(display,0xb2bfbb,4.211,1.093,z,.13,2.18,.038,nickel);
  box(display,0xb2bfbb,4.211,2.177,-2.5,.13,.054,.956,nickel);
  box(display,0xdadcd6,4.207,1.077,-2.5,.1,2.15,.89);
  box(display,black,4.143,1.533,-2.5,.04,.436,.295);
  box(display,0xc9d6d3,4.115,1.533,-2.5,.02,.353,.211);
  if(plate?.pause)await plate.pause();
  // The dining side follows the glass. Keep an uninterrupted path beside the booths.
  function pedestal(x,z,w=.69,d=.68) {
    shade(dining,x,z,.9,.93);
    for(const angle of [0,pi/2])box(dining,black,x,.045,z,.59,.05,.066,solid,0,angle);
    tube(dining,black,x,.39,z,.082,.69);
    box(dining,enamel,x,.749,z,w,.045,d);
  }
  function chair(x,z,side,red=false,parent=dining) {
    const col=red?0xc72f2a:0xeabd83,leg=red?0xb2221c:0x656867;
    const h=red?.72:.45;
    shade(parent,x,z,.67,.62);
    for(const a of [-1,1])for(const b of [-1,1])
      tube(parent,leg,x+.156*a,h*.5,z+.159*b,.025,h,nickel,.1*b,-.09*a);
    box(parent,col,x,h,z,.392,.044,.392,red?glaze:wood);
    for(const a of [-1,1]) {
      tube(parent,leg,x+.182*side,h+.161,z+a*.168,.026,.37,nickel,0,-.116*side);
      if(red)tube(parent,leg,x+.166*a,.282,z,.023,.33,nickel,pi/2);
    }
    for(let k=0;k<3;k++)box(parent,col,x+side*(.19+k*.011),h+.176+k*.068,z,.035,.056,.405,red?glaze:wood,0,0,-.12*side);
  }
  for(const z of [-1.76,-.303,1.155]) {
    pedestal(-.982,z,.692,.654);
    for(const side of [-1,1])chair(-.982+.549*side,z,side);
  }
  for(let i=0;i<4;i++) {
    const z=-3.628+1.655*i;
    const one=i===0||i===3;
    box(dining,edge,-3.712,.124,z,1.028,.21,one?.426:.828);
    box(dining,enamel,-3.712,.305,z,1.129,.206,one?.514:.94);
    box(dining,enamel,-3.712,.689,z,1.136,.79,.158);
    shade(dining,-3.712,z,1.76,1.33);
    for(const side of [-1,1]) {
      if((i===0&&side===-1)||(i===3&&side===1))continue;
      box(dining,0x75912e,-3.712,.778,z+.096*side,1.093,.571,.125,solid,-.056*side);
      box(dining,0x849e32,-3.712,.451,z+.278*side,1.087,.116,.416);
    }
    if(i<3)pedestal(-3.715,z+.827,.97,.57);
  }
  box(dining,oak,-1.614,1.031,-3.799,2.22,.07,.535,wood);
  for(const x of [-2.681,-.55])box(dining,oak,x,.524,-3.799,.082,1.01,.529,wood);
  box(dining,oak,-4.057,1.03,2.879,.48,.068,2.208,wood);
  for(const z of [1.869,3.866])tube(dining,black,-4.048,.52,z,.058,1);
  for(let i=0;i<3;i++) {
    chair(-3.562,2.114+i*.737,1,true);
    const stool=group(dining);
    stool.position.set(-2.28+i*.665,0,-3.248);
    stool.rotation.y=-pi/2;
    chair(0,0,1,true,stool);
  }
  // Restrict the pools of light to the top surfaces under each track.
  for(let i=0;i<3;i++){
    item(dining,plane,gleam,0xffebc9,-.98,.774,-1.76+i*1.457,.7,.65,1,-pi/2);
    item(dining,plane,gleam,0xffebc9,-3.715,.774,-2.801+i*1.655,.9,.58,1,-pi/2);
    item(dining,plane,gleam,0xf9ce92,.871,.019,-1.92+i*1.88,1.85,2.68,1,-pi/2);
  }
  for(const x of [-3.1,-.834,1.05]) {
    box(ceiling,edge,x,3.035,-.1,.046,.051,6.823);
    for(let i=0;i<9;i++) {
      const z=-3.02+i*.732;
      tube(ceiling,black,x,2.972,z,.031,.12);
      tube(ceiling,edge,x,2.869,z,.11,.165,solid,0,.166);
      tube(ceiling,0xffe3a9,x+.013,2.787,z,.092,.013,lit,0,.166);
      item(ceiling,plane,halo,0xffd892,x+.02,2.78,z,.35,.35,1,-pi/2,0);
    }
  }
  // Additional near-field details visible from the entrance at eye level.
  // They are instanced with the casework so the register stays on the ledge.
  if(cinematic){
    for(const z of [2.35,2.59]){
      box(display,0x555857,2,1.022,z,.34,.013,.084,nickel);
    }
    box(display,0x111518,2,1.041,2.35,.41,.021,.51);
    box(display,0x1a1c1f,2.065,1.272,2.35,.04,.264,.38,solid,0,0,-.22);
    box(display,metal,1.944,1.28,2.35,.01,.263,.373,nickel,0,0,.24);
    box(display,0x273c3b,1.936,1.28,2.35,.011,.248,.357,glaze,0,0,.24);
    for(let i=0;i<5;i++)box(display,0x8fb4a9,1.939-i*.008,1.2+i*.034,2.34,.009,.005,.17+i*.022,solid,0,0,.24);
    tube(display,black,1.731,.97,2.39,.095,.058);
    tube(display,edge,1.731,1.03,2.39,.049,.111);
    box(display,black,1.715,1.1,2.39,.118,.088,.089,glaze,0,0,-.31);
    box(display,0xff1f0c,1.664,1.108,2.405,.018,.012,.052,lit,0,0,-.31);
    for(let i=0;i<4;i++){
      const z=-1.846+.493*i;
      box(display,metal,1.885,1.163,z,.019,.37,.016,nickel,0,0,-.29);
    }
    // Front edge of the stone and recessed plinth, small-gauge metalwork.
    box(cabinets,0xe5dfd3,1.504,.915,.094,.01,.025,5.717);
    box(cabinets,0x0d1312,1.552,.088,.09,.016,.148,5.68);
    for(let i=0;i<8;i++){
      const z=-1.63+i*.636;
      box(cabinets,metal,3.543,.765,z,.034,.107,.012,nickel);
    }
    tube(serviceWall,0x9f2213,4.162,1.276,1.241,.176,.462,glaze);
    for(const [y,col,diameter,h] of [[1.062,black,.181,.042],[1.246,enamel,.178,.145],[1.496,black,.12,.062],[1.547,metal,.055,.066]])
      tube(serviceWall,col,4.162,y,1.241,diameter,h);
    box(serviceWall,black,4.157,1.585,1.258,.035,.032,.188,nickel,.12);
    tube(serviceWall,edge,4.14,1.383,1.341,.017,.346,solid,-.069);
    box(serviceWall,0xebbb46,4.062,1.449,1.204,.014,.127,.07,solid,.1);
    for(let i=0;i<5;i++){
      const z=-3.36+1.68*i;
      box(glazingWall,0x8f9d9a,-4.38,1.54,z-.82,.1,3.08,.049,nickel);
      box(glazingWall,0xaacde2,-4.4,1.53,z,.024,3.05,1.62,lit);
      box(glazingWall,0xddd8cc,-4.354,2.871,z,.07,.171,1.64);
    }
    for(let i=0;i<8;i++)for(let k=0;k<8;k++){
      box(canopy,0xe1dbd0,-3.85+i*1.1,3.139,-3.675+k*1.05,1.092,.048,1.042);
    }
    for(let i=0;i<3;i++){
      box(canopy,0xa09b91,-2.71+2.2*i,3.097,-1.58,1.016,.04,.42);
      for(let j=0;j<9;j++)box(canopy,metal,-2.71+2.2*i,3.07,-1.76+.046*j,1.01,.015,.019,nickel);
    }
    // Narrow brass reveals in the slab edge and the underside of the finish floor.
    box(base,0xac7845,0,-.497,0,8.82,.024,8.41,nickel);
    box(floor,0x5a412a,0,-.023,0,8.796,.046,8.395);
  }
  const screens=group(ceiling);
  screens.position.set(3.68,2.724,.37);
  screens.rotation.y=-pi/2;
  box(screens,edge,0,0,0,4.32,.669,.085);
  decal(screens,menu,0,0,.048,4.285,.618);
  for(let i=-1.5;i<=1.5;i++)box(screens,edge,i*1.076,0,.055,.022,.648,.019);
  for(const x of [-1.71,1.71])tube(screens,edge,x,.441,0,.047,.24);
  if(plate?.pause)await plate.pause();
  for(const {parent,shape,mat,instances} of parts.values()) {
    const mesh=new T.InstancedMesh(shape,mat,instances.length);
    instances.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color);
    });
    mesh.castShadow=!mat.transparent && !mat.isMeshBasicMaterial && parent!==ceiling;
    mesh.receiveShadow=!mat.isMeshBasicMaterial;
    parent.add(mesh);
  }
  parts.clear();
  if(cinematic){
    return {renderer,scene,light,bounce,run,finishes:{logo,menu,glaze,metal:nickel,glazing,lit,plank,wood},
      groups:{base,patch,risers,layout,floor,bones,rear,serviceWall,steel,divider,cap,cabinets,display,dining,ceiling,canopy,glazingWall}};
  }

  let width,height,previousKey;
  function resize() {
    if(plate){width=plate.width;height=plate.height;return;}
    width=canvas.clientWidth;height=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(Math.max(1.45,devicePixelRatio),2.3,Math.sqrt(3900000/Math.max(1,width*height))));
    renderer.setSize(width,height,false);
  }
  const origin=new T.Vector3(),direction=new T.Vector3();
  function draw({angle,tilt,stage,zoom,spread}) {
    const progress=i=>T.MathUtils.smoothstep(stage,i-1,i);
    const frame=progress(1),finishLevel=progress(2),furnished=progress(3);
    function raise(parent,level,offset=0) {
      parent.visible=level>.001;
      parent.scale.y=Math.max(.001,level);
      parent.position.y=offset;
    }
    stencil.opacity=1-finishLevel;
    layout.visible=stencil.opacity>.001;
    patch.visible=frame>.001;
    patch.position.y=(frame-1)*.305;
    risers.visible=finishLevel<.7;
    steel.visible=frame>.001 && (finishLevel<1||spread>.01);
    steel.scale.y=Math.max(.001,frame);
    const rearVisible=Math.cos(angle)>-.025,sideVisible=Math.sin(angle)<.026;
    const plan=tilt>1.45;
    raise(bones,frame * (1-finishLevel));
    raise(rear,finishLevel*(rearVisible?1:0),spread*1.28);
    raise(serviceWall,finishLevel*(sideVisible?1:0),spread*1.28);
    floor.visible=finishLevel>.001;
    floor.position.y=.9*spread;
    raise(divider,finishLevel,spread*1.28);
    raise(cap,finishLevel,spread*1.82);
    raise(cabinets,finishLevel,spread*1.28);
    raise(display,finishLevel,spread*1.45);
    raise(dining,furnished,spread*1.28);
    const rig=furnished*(1-T.MathUtils.smoothstep(tilt,1.01,1.45));
    ceiling.visible=rig>.005;
    ceiling.position.y=(1-rig)*3.17+spread*2.32;
    ceiling.scale.y=rig;
    ceiling.scale.x=ceiling.scale.z=.68+.32*rig;
    if(spread>.02){patch.visible=false;risers.visible=true;}
    const shadowKey=[stage,spread,rearVisible,sideVisible,plan].join(':');
    renderer.shadowMap.needsUpdate=shadowKey!==previousKey;
    previousKey=shadowKey;
    const a=Math.abs(Math.sin(angle)),b=Math.abs(Math.cos(angle));
    const yMax=.52+frame*2.67+spread*2.32;
    origin.set(0,(yMax-.54)/2,0);
    direction.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt));
    camera.position.copy(origin).addScaledVector(direction,28);
    camera.lookAt(origin);
    const spanX=8.86*b+8.46*a,spanY=(8.86*a+8.46*b)*Math.sin(tilt)+(yMax+.64)*Math.cos(tilt);
    const scale=.954*zoom*Math.min(width/spanX,height/spanY);
    camera.left=-width/(2*scale);camera.right=-camera.left;
    camera.top=height/(2*scale);camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  resize();
  function project(x,y,z) {
    const point=new T.Vector3(x,y,z).project(camera);
    return [(point.x+1)*50,(1-point.y)*50];
  }
  return {draw,resize,project};
}
