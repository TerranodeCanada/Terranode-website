import * as T from './assets/vendor/three-170.js';
import { pi, half, group, piece, block, tube, map, surface, join, mat } from './counter-kit.js';
import { spiceLayout } from './spice-views.js?v=2';

const textureRoot = new URL('./assets/stories/', import.meta.url);
const up = new T.Vector3(0,1,0);
const fit = (value,min,max) => Math.max(min,Math.min(max,value));

function rod(parent,finish,from,to,radius) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to);
  const direction = b.clone().sub(a);
  const mesh = piece(parent,new T.CylinderGeometry(radius,radius,direction.length(),8),finish);
  mesh.position.copy(a).lerp(b,.5);
  mesh.quaternion.setFromUnitVectors(up,direction.normalize());
  return mesh;
}

function rounded(w,h,d,r=.035) {
  const x=w/2,y=h/2,s=new T.Shape();
  s.moveTo(r-x,-y); s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,r-y);
  s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y); s.lineTo(r-x,y);
  s.quadraticCurveTo(-x,y,-x,y-r); s.lineTo(-x,r-y); s.quadraticCurveTo(-x,-y,r-x,-y);
  const geometry = new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:2,bevelThickness:.009,bevelSize:.01,curveSegments:5});
  return geometry.translate(0,0,-d/2);
}

function horizontalOutline(parent,finish,points,y,thickness) {
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const geom=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSegments:1,bevelThickness:.007,bevelSize:.008});
  geom.rotateX(-half);
  return piece(parent,geom,finish,0,y,0);
}

function softShadow(parent,material,x,z,w,d,y=.009) {
  const shadow=surface(parent,material,x,y,z,w,d);
  shadow.rotation.x=-half;
  shadow.renderOrder=1;
}

function noiseTexture(size,base,range,seed,stitch=false) {
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  return map(size,size,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let i=0;i<pixels.data.length;i+=4) {
      const variation=(random()-.5)*range + (random()>.985?range*.5:0);
      for(let k=0;k<3;k++)pixels.data[i+k]=base[k]+variation;
      pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    if (stitch) {
      for(const slope of [-1,1]) for(let x=-w;x<=w*2;x+=w/2) {
        ctx.strokeStyle='rgba(8,8,9,.65)'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+slope*w,h); ctx.stroke();
        ctx.strokeStyle='rgba(157,150,136,.55)'; ctx.lineWidth=.75; ctx.setLineDash([2,2]); ctx.stroke(); ctx.setLineDash([]);
      }
    }
  });
}

async function finishes() {
  const loader=new T.TextureLoader();
  const names=['mural','sign','tile','floor','table','shelf'];
  const textures=await Promise.all(names.map(name=>loader.loadAsync(new URL('spice-'+name+'-map.webp',textureRoot).href)));
  const maps=Object.fromEntries(names.map((name,i)=>[name,textures[i]]));
  for(const texture of textures) { texture.colorSpace=T.SRGBColorSpace; texture.anisotropy=4; }
  maps.floor.wrapS=maps.floor.wrapT=T.MirroredRepeatWrapping;
  maps.floor.repeat.set(3.25,5.5);
  maps.tile.wrapS=T.RepeatWrapping;
  maps.shelf.wrapS=maps.shelf.wrapT=T.MirroredRepeatWrapping;
  maps.shelf.repeat.set(3.5,2.8);
  const granite=noiseTexture(256,[51,49,47],28,9272);
  granite.repeat.set(3,2);
  const grass=noiseTexture(256,[43,67,23],55,1938);
  grass.repeat.set(4,2);
  const quilt=noiseTexture(180,[45,44,43],12,6821,true);
  const pine=map(384,96,(ctx,w,h)=>{
    ctx.fillStyle='#d2ac7f';ctx.fillRect(0,0,w,h);
    for(let i=0;i<165;i++){
      const y=i*h/165;
      ctx.strokeStyle=i%5?'rgba(119,78,47,.18)':'rgba(244,214,163,.65)';
      ctx.lineWidth=.35+(i%9)/13;ctx.beginPath();ctx.moveTo(0,y);
      ctx.bezierCurveTo(w*.30,y+Math.sin(i*.31)*8,w*.63,y-Math.cos(i*.24)*6,w,y);ctx.stroke();
    }
  });
  const contact=map(96,96,(c,w,h)=>{
    const shade=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
    shade.addColorStop(0,'rgba(44,28,17,.38)'); shade.addColorStop(.58,'rgba(46,30,19,.22)'); shade.addColorStop(1,'rgba(46,30,19,0)');
    c.fillStyle=shade; c.fillRect(0,0,w,h);
  });
  return {
    wall:mat(0xeee1d3), wood:mat(0xa16f48), darkWood:mat(0x65432c), oak:mat(0xc08c57),
    black:mat(0x292828,{roughness:.44}), iron:mat(0x373638,{metalness:.60,roughness:.36}),
    steel:mat(0xcbc8c3,{metalness:.84,roughness:.26}), rim:mat(0xe2e3e1,{metalness:.81,roughness:.17}),
    brass:mat(0xca9b55,{metalness:.61,roughness:.34}), shadow:new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),
    glass:new T.MeshPhysicalMaterial({color:0xc9e5da,transparent:true,opacity:.18,metalness:.04,roughness:.12,side:T.DoubleSide,depthWrite:false}),
    edge:mat(0x9fbeb3,{metalness:.42,roughness:.22}), white:mat(0xe0d6bd), seat:mat(0x343230,{roughness:.52}),
    leather:mat(0xffffff,{map:quilt,roughness:.57}), grass:mat(0xffffff,{map:grass,bumpMap:grass,bumpScale:.025,roughness:1}),
    stone:mat(0xffffff,{map:granite,roughness:.22,metalness:.16}), table:mat(0xe3d8c7,{map:maps.table,roughness:.29}),
    floor:mat(0xf2e0c8,{map:maps.floor,roughness:.67}), mural:mat(0xffffff,{map:maps.mural,roughness:.92}),
    sign:mat(0xffffff,{map:maps.sign,emissive:0xffffff,emissiveMap:maps.sign,emissiveIntensity:.40,roughness:.8,side:T.DoubleSide}),
    tile:mat(0xfff9ef,{map:maps.tile,roughness:.37,metalness:.10,side:T.DoubleSide}),
    wallpaper:mat(0xf8f0db,{map:maps.shelf,roughness:.90}),
    pine:mat(0xffffff,{map:pine}), grainEnd:mat(0xb88b60),
    door:mat(0xa9a4a1,{metalness:.32}), window:mat(0x485055,{roughness:.22}),
    amber:mat(0x854822,{metalness:.18,roughness:.24}), bottle:mat(0x395947,{roughness:.19,metalness:.22}),
    red:mat(0xa84837), glow:mat(0xffe5ad,{emissive:0xffd29a,emissiveIntensity:.8}),
    strip:mat(0x8cd4af,{emissive:0x49c693,emissiveIntensity:.8})
  };
}

function makeWheel(parent,m,x,z) {
  const wheel=group(parent);
  wheel.position.set(x,.40,z);
  const radius=.39;
  const ring=(r,section,finish,depth)=>piece(wheel,new T.TorusGeometry(r,section,8,64),finish,0,0,depth);
  ring(radius,.028,m.darkWood,0); ring(radius-.008,.018,m.oak,.024);
  for(let i=0;i<12;i++) {
    const a=i*pi/6,co=Math.cos(a),si=Math.sin(a);
    rod(wheel,m.wood,[co*.064,si*.064,.013],[co*(radius-.025),si*(radius-.025),.005],.012);
    if(i%2===0)piece(wheel,new T.SphereGeometry(.008,6,4),m.brass,co*(radius-.009),si*(radius-.009),.041);
  }
  const hub=tube(wheel,m.wood,0,0,.014,.076,.083); hub.rotation.x=half;
  const pin=tube(wheel,m.iron,0,0,.068,.022,.022); pin.rotation.x=half;
}

function archedSign(parent,m) {
  // The perimeter and artwork follow the sign in the wide dining photograph.
  const outline=[[0,.015],[.006,.24],[.046,.45],[.12,.66],[.225,.84],[.34,.955],[.43,.985],[.56,.991],[.68,.941],[.79,.824],[.884,.625],[.948,.423],[.986,.203],[1,0]];
  const points=outline.map(([u,v])=>new T.Vector2((u-.5)*2.18,v*.97));
  const shape=new T.Shape(points);
  piece(parent,new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:false}),m.grass,0,1.99,-.18);
  const geo=new T.ShapeGeometry(shape);
  const xy=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<xy.count;i++)uv.setXY(i,xy.getX(i)/2.18+.5,xy.getY(i)/.97);
  piece(parent,geo,m.sign,0,1.99,-.102);
  for(const x of [-.73,.73])rod(parent,m.iron,[x,2.59,-.16],[x,3.03,-.16],.009);
  block(parent,m.iron,0,3.047,-.16,1.62,.034,.086);
}

function makeCart(parent,m) {
  const root=group(parent);
  const cart=group(root), wheels=group(root), tray=group(root), rack=group(root), sign=group(root);
  block(cart,m.black,0,.070,0,2.06,.14,.91);
  block(cart,m.grass,0,.51,0,2.16,.84,.95);
  for(const x of [-.52,.52]) {
    block(cart,m.iron,x,.50,-.482,.99,.73,.022);
    block(cart,m.steel,x,.50,-.498,.95,.68,.021);
    block(cart,m.iron,x,.78,-.52,.20,.021,.025);
  }
  block(tray,m.darkWood,0,.92,0,2.21,.044,1.0);
  block(tray,m.steel,0,.958,0,2.26,.055,1.03);
  for(const x of [-.64,.62])makeWheel(wheels,m,x,.51);
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.35;
    block(tray,m.rim,x,.993,-.03,.325,.034,.425);
    block(tray,m.iron,x,1.011,-.03,.292,.011,.393);
    block(tray,m.steel,x,1.015,-.03,.237,.008,.323);
  }
  for(const x of [-.87,.87])for(const z of [-.31,.20]) {
    tube(rack,m.steel,x,1.32,z,.016,.68);
    tube(rack,m.rim,x,.99,z,.029,.03);
  }
  for(const y of [1.40,1.68]) {
    block(rack,m.rim,0,y,-.055,1.82,.035,.59);
    block(rack,m.steel,0,y+.024,-.335,1.82,.055,.023);
  }
  block(rack,m.glass,0,1.188,.202,1.70,.365,.011);
  block(rack,m.edge,0,1.37,.203,1.70,.009,.013);
  for(const x of [-.87,.87]) block(rack,m.glass,x,1.19,-.055,.009,.36,.50);
  // Stacked plates and pans sit on the real two-tier service shelf.
  for(const x of [-.64,.55])for(let i=0;i<6;i++)tube(rack,m.white,x,1.438+i*.014,-.07,.115,.009,.12,24);
  for(const x of [-.49,.01,.49]) {
    block(rack,m.steel,x,1.73,-.08,.36,.07,.26);
    block(rack,m.rim,x,1.768,-.08,.37,.014,.27);
  }
  archedSign(sign,m);
  for(const part of [cart,wheels,tray,rack,sign])join(part);
  return {root, separate(t) {
    wheels.position.z=.63*t;
    tray.position.y=.34*t;
    rack.position.y=.76*t;
    sign.position.y=1.09*t;
  }};
}

function createChair(parent,m,x,z,angle) {
  const chair=group(parent);
  chair.position.set(x,0,z); chair.rotation.y=angle;
  for(const sx of [-1,1])for(const sz of [-1,1])
    rod(chair,m.iron,[sx*.185,.014,sz*.205],[sx*.145,.435,sz*.145],.016);
  const seat=piece(chair,rounded(.40,.405,.061,.06),m.seat,0,.435,0); seat.rotation.x=-half;
  const back=piece(chair,rounded(.405,.36,.052,.065),m.leather,0,.643,-.187); back.rotation.x=-.135;
}

function diningSet(parent,m,x,z,angle=0) {
  const set=group(parent); set.position.set(x,0,z); set.rotation.y=angle;
  block(set,m.black,0,.026,0,.44,.035,.37);
  tube(set,m.iron,0,.39,0,.063,.715);
  block(set,m.black,0,.747,0,1.08,.052,.74);
  const top=surface(set,m.table,0,.775,0,1.08,.74); top.rotation.x=-half;
  for(const side of [-1,1])createChair(set,m,0,side*.55,side===1?pi:0);
  for(const [ix,iz] of [[.37,.21],[.43,.18]]) {
    tube(set,m.rim,ix,.818,iz,.023,.085,.02,10);
    tube(set,m.black,ix,.866,iz,.022,.012,.02,10);
  }
  softShadow(set,m.shadow,0,0,1.7,1.85);
}

function tiledFace(parent,m,a,b,height) {
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const geo=new T.PlaneGeometry(length,height);
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*length/.49);
  const mesh=piece(parent,geo,m.tile,(a[0]+b[0])/2-dz/length*.012,.074+height/2,(a[1]+b[1])/2+dx/length*.012);
  mesh.rotation.y=-Math.atan2(dz,dx);
}

function stool(parent,m,x,z) {
  const seat=group(parent); seat.position.set(x,0,z);
  tube(seat,m.iron,0,.025,0,.207,.038,.182,36); tube(seat,m.iron,0,.38,0,.038,.69);
  const hoop=piece(seat,new T.TorusGeometry(.155,.012,7,32),m.rim,0,.255,0); hoop.rotation.x=half;
  rod(seat,m.iron,[0,.26,0],[0,.26,.15],.011);
  const base=piece(seat,rounded(.38,.34,.05,.055),m.seat,0,.72,0); base.rotation.x=-half;
  const back=piece(seat,rounded(.37,.245,.045,.05),m.leather,0,.85,.143); back.rotation.x=.17;
}

function makeFrame(bar,m,edge) {
  const frame=group(bar);
  // Keep the cabinet opening clear, as in the January framing photographs.
  for(let i=0;i<edge.length-1;i++) {
    const [x,z]=edge[i], [bx,bz]=edge[i+1];
    const dx=bx-x,dz=bz-z, length=Math.hypot(dx,dz);
    const angle=-Math.atan2(dz,dx);
    const segment=group(frame);
    segment.position.set(x,0,z); segment.rotation.y=angle;
    for(const y of [.058,.85,.947])block(segment,m.pine,length/2,y,0,length,.081,.094);
    const count=Math.ceil(length/.52);
    for(let j=0;j<count;j++) {
      const at=.035+j*length/count;
      const stud=block(segment,m.pine,at,.461,0,.744,.068,.09);
      stud.rotation.z=half;
      for(const y of [.165,.783]) {
        const nail=tube(segment,m.iron,at,y,.048,.007,.006,.007,8);
        nail.rotation.x=half;
      }
    }
  }
  for(const x of [-1.03,-.54,0,.55,1.03])block(frame,m.pine,x,.948,.342,.078,.083,.333);
  for(const z of [-.57,-.17])block(frame,m.pine,-1.077,.948,z,.37,.083,.075);
  block(frame,m.iron,-.20,.37,-.024,1.28,.72,.51);
  for(const x of [-.516,.112]) {
    block(frame,m.black,x,.368,-.29,.599,.65,.027);
    block(frame,m.steel,x,.616,-.314,.38,.019,.027);
  }
  join(frame);
  return frame;
}

function makeBar(parent,m) {
  const bar=group(parent);
  const finished=group(bar), backdrop=group(bar);
  const shell=group(finished), slab=group(finished), stools=group(finished), equipment=group(finished);
  // Clipped corners, overhanging stone and two returns establish the bar silhouette.
  const face=[[-1.28,-.67],[-1.28,.28],[-1.06,.52],[1.04,.52],[1.27,.29],[1.27,-.38],[.94,-.38],[.94,.17],[-.89,.17],[-.89,-.67]];
  horizontalOutline(shell,m.black,face,.035,.96);
  for(let i=0;i<face.length;i++) tiledFace(shell,m,face[i],face[(i+1)%face.length],.89);
  const lip=face.map(([x,z])=>[x*1.045,z*1.09]);
  horizontalOutline(slab,m.stone,lip,.995,.085);
  for(const x of [-.80,0,.80])stool(stools,m,x,.90);
  block(equipment,m.black,0,.55,-.81,2.66,1.10,.43);
  for(const x of [-.91,-.30,.31]) {
    block(equipment,m.steel,x,.55,-.583,.598,.91,.016);
    block(equipment,m.iron,x,.52,-.566,.57,.814,.019);
    block(equipment,m.rim,x,.87,-.543,.36,.021,.037);
  }
  block(equipment,m.steel,.94,.55,-.574,.58,.88,.035);
  block(equipment,m.iron,.94,.56,-.551,.53,.76,.018);
  block(equipment,m.rim,.94,.45,-.526,.52,.018,.04);
  block(equipment,m.steel,0,1.10,-.80,2.70,.052,.47);
  block(equipment,m.stone,0,1.142,-.80,2.73,.036,.50);
  block(backdrop,m.black,0,1.89,-1.01,2.68,1.59,.065);
  surface(backdrop,m.wallpaper,0,1.89,-.975,2.68,1.59);
  block(backdrop,m.black,.925,1.75,-.953,.66,.61,.046);
  block(backdrop,m.window,.925,1.75,-.92,.606,.55,.017);
  block(backdrop,m.rim,.925,1.446,-.907,.69,.026,.078);
  for(const y of [1.37,1.62]) {
    block(equipment,m.black,-.31,y,-.80,1.78,.058,.32);
    block(equipment,m.strip,-.31,y+.027,-.634,1.77,.017,.009);
    for(let i=0;i<8;i++) {
      const x=-1.08+i*.213, body=i%2?m.bottle:m.red;
      const isBottle=y>1.5 && i%4===1;
      const h=isBottle?.164:.105;
      tube(equipment,isBottle?m.amber:body,x,y+.033+h/2,-.79,.042,h,.041,16);
      if(isBottle) {
        tube(equipment,m.amber,x,y+.035+h,-.79,.038,.048,.017,12);
        tube(equipment,m.amber,x,y+.074+h,-.79,.016,.047,.016,10);
        tube(equipment,m.red,x,y+.105+h,-.79,.017,.022,.017,10);
      } else {
        tube(equipment,m.rim,x,y+.038+h,-.79,.039,.008,.035,16);
      }
      tube(equipment,isBottle?m.white:m.brass,x,y+.088,-.79,.0425,isBottle?.046:.013,.0425,16);
    }
  }
  for(const x of [-.91,-.54,-.17,.20]) {
    tube(equipment,m.white,x,1.18,-.646,.084,.009,.083,20);
    tube(equipment,m.white,x,1.202,-.646,.040,.042,.056,18);
  }
  block(equipment,m.black,.91,1.178,-.775,.38,.036,.26);
  const till=block(equipment,m.window,.91,1.26,-.815,.29,.18,.03);till.rotation.x=-.22;
  block(backdrop,m.iron,-.31,2.25,-.936,1.10,.61,.052);
  block(backdrop,m.window,-.31,2.25,-.902,1.05,.557,.016);
  softShadow(finished,m.shadow,0,0,3.7,2.8);
  for(const part of [shell,slab,stools,equipment,backdrop])join(part);
  const frame=makeFrame(bar,m,face);
  // Show the studs only below the rising tile shell. Keep the room materials intact.
  const cut=new T.Plane(new T.Vector3(0,-1,0),1.1);
  const cutMaterials=new Map();
  frame.traverse(obj=>{
    if(!obj.isMesh)return;
    if(!cutMaterials.has(obj.material)) {
      const material=obj.material.clone();
      material.clippingPlanes=[cut];
      cutMaterials.set(obj.material,material);
    }
    obj.material=cutMaterials.get(obj.material);
  });
  return {root:bar,finished,backdrop,frame, separate(t,frameOnly) {
    frame.visible=frameOnly || t>0;
    shell.position.y=1.24*t;
    slab.position.y=1.92*t;
    stools.position.z=.58*t;
    // Slide the back bar alongside the frame so the lifted stone reads in silhouette.
    equipment.position.x=backdrop.position.x=2.95*t;
    equipment.position.z=backdrop.position.z=-.12*t;
    cut.constant=frameOnly?1.1:shell.position.y+.035;
  }};
}

function makeRoom(parent,m) {
  const room=group(parent);
  const floorSet=group(room), side=group(room), cartEnd=group(room), barEnd=group(room);
  block(floorSet,m.darkWood,0,-.102,0,5.74,.204,7.77);
  const floor=surface(floorSet,m.floor,0,.003,0,5.7,7.73); floor.rotation.x=-half;
  block(side,m.wall,2.82,1.51,0,.12,3.02,7.76);
  block(cartEnd,m.wall,0,1.51,-3.825,5.74,3.02,.12);
  block(side,m.darkWood,2.749,.055,0,.025,.11,7.65);
  block(cartEnd,m.darkWood,0,.055,-3.755,5.53,.11,.022);
  for(let i=0;i<35;i++) {
    const x=.48+i*.065;
    block(cartEnd,i%4===0?m.wood:m.oak,x,1.51,-3.745,.048,3.01,.045);
  }
  block(cartEnd,m.black,.96,1.14,-3.70,.91,2.28,.07);
  block(cartEnd,m.door,.96,1.116,-3.65,.82,2.19,.045);
  piece(cartEnd,rounded(.18,.315,.018,.045),m.black,.78,1.48,-3.611);
  piece(cartEnd,rounded(.137,.26,.017,.039),m.window,.78,1.48,-3.589);
  block(cartEnd,m.iron,1.27,1.03,-3.602,.085,.025,.034);
  const mural=spiceLayout.mural;
  block(side,m.darkWood,2.745,1.99,mural.z,.031,1.73,mural.width+.02);
  surface(side,m.mural,2.723,1.99,mural.z,mural.width,1.71,-half);
  // In the view from the stools, timber slats continue right of the painting
  // to the tiled bar. The shelves sit on the adjoining wall facing the cart.
  block(side,m.darkWood,2.748,1.51,2.78,.027,3.02,1.93);
  for(let i=0;i<36;i++)block(side,i%5?m.oak:m.wood,2.722,1.51,1.835+i*.054,.028,3.02,.043);
  block(barEnd,m.wall,1.38,1.51,3.855,2.98,3.02,.11);
  for(const z of [-2.51,-.94,.66])diningSet(floorSet,m,2.10,z);
  diningSet(floorSet,m,-1.90,-.24);
  // A short section of the black track preserves the cutaway view of the mural.
  block(side,m.iron,2.17,2.99,-.86,.038,.035,4.48);
  for(const z of [-2.56,-1.17,.24,1.10]) {
    rod(side,m.iron,[2.17,2.98,z],[2.14,2.91,z],.018);
    rod(side,m.black,[2.13,2.90,z],[2.23,2.79,z+.01],.049);
    rod(side,m.glow,[2.228,2.788,z+.01],[2.237,2.778,z+.01],.042);
  }
  // Only the walls between the camera and the room cut away during an orbit.
  for(const part of [floorSet,side,cartEnd,barEnd])join(part);
  return {root:room, cutaway(camera) {
    const sideOn=camera.x<2.82, cartOn=camera.z>-3.82, barOn=camera.z<3.85;
    if(sideOn===side.visible && cartOn===cartEnd.visible && barOn===barEnd.visible)return false;
    side.visible=sideOn;cartEnd.visible=cartOn;barEnd.visible=barOn;
    return true;
  }};
}

function studioLight(renderer,scene) {
  const reflections=map(512,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#c3c2c3'); g.addColorStop(.45,'#e4d9cb'); g.addColorStop(.51,'#85776e'); g.addColorStop(.8,'#b4aaa0'); g.addColorStop(1,'#6a6662');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#fffbef';c.fillRect(35,42,92,88);c.fillRect(318,56,38,60);
    c.fillStyle='#514844';c.fillRect(198,85,46,46);
  });
  reflections.mapping=T.EquirectangularReflectionMapping;
  const generator=new T.PMREMGenerator(renderer);
  const environment=generator.fromEquirectangular(reflections);
  scene.environment=environment.texture; scene.environmentIntensity=.49;
  generator.dispose();reflections.dispose();
  scene.add(new T.HemisphereLight(0xfff4df,0xa29988,1.28));
  const sun=new T.DirectionalLight(0xffebd1,2.05);
  sun.position.set(-4.8,9.5,4.7);
  sun.castShadow=true; sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.4,far:27});
  sun.shadow.normalBias=.018; sun.shadow.bias=-.00022;sun.shadow.radius=4;
  scene.add(sun);
  const fill=new T.DirectionalLight(0xe1edff,.55); fill.position.set(3.7,4,-5); scene.add(fill);
  return environment;
}

const poses={
  room:{target:[0,.82,0],yaw:-1.57,pitch:.52,height:8.15},
  cart:{target:[spiceLayout.cart.x,1.46,spiceLayout.cart.z],yaw:spiceLayout.cart.yaw+.48,pitch:.23,height:3.77},
  bar:{target:[spiceLayout.bar.x,1.35,spiceLayout.bar.z-.08],yaw:spiceLayout.bar.yaw+.56,pitch:.36,height:3.93},
  frame:{target:[spiceLayout.bar.x,.62,spiceLayout.bar.z-.28],yaw:spiceLayout.bar.yaw+.56,pitch:.39,height:2.72}
};

export async function createSpiceModel(canvas,options={}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:Boolean(options.preserve)});
  renderer.setPixelRatio(Math.min(options.ratio ?? window.devicePixelRatio,1.7));
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.04;
  const scene=new T.Scene(); scene.background=new T.Color(0xe1d8ca);
  let m;
  try { m=await finishes(); } catch(error) { renderer.dispose(); throw error; }
  const env=studioLight(renderer,scene);
  const world=group(scene),room=makeRoom(world,m),cart=makeCart(world,m),bar=makeBar(world,m);
  cart.root.position.set(spiceLayout.cart.x,0,spiceLayout.cart.z); cart.root.rotation.y=spiceLayout.cart.yaw;
  bar.root.position.set(spiceLayout.bar.x,0,spiceLayout.bar.z); bar.root.rotation.y=spiceLayout.bar.yaw;
  const ground=piece(scene,new T.PlaneGeometry(200,200),mat(0xcfc4b5));
  ground.rotation.x=-half; ground.castShadow=false;
  const detailCamera=new T.OrthographicCamera(-1,1,1,-1,.1,80);
  const roomCamera=new T.PerspectiveCamera(42,1,.1,80);
  const center=new T.Vector3();
  const cartPoint=new T.Vector3(),barPoint=new T.Vector3();
  let key='room',yaw,pitch,zoom,width=1,height=1,tween=null,parts=0;
  function separate(value,repaint=true) {
    parts=key==='cart'||key==='bar'?fit(value,0,1):0;
    cart.separate(key==='cart'?parts:0);
    bar.separate(key==='bar'?parts:0,key==='frame');
    center.fromArray(poses[key].target);
    center.y+=parts*(key==='cart' ? .56 : .14);
    if(key==='bar')center.x-=1.48*parts;
    renderer.shadowMap.needsUpdate=true;
    if(repaint)draw();
  }
  function draw() {
    const aspect=width/height;
    // Leave room for the near corner as the long side of the floor turns towards us.
    const framing=key==='room'
      ? Math.max(1+.18*Math.cos(yaw)**2,1.62/aspect)
      : Math.max(1,1.30/aspect)*(1+parts*.32);
    const h=poses[key].height*framing/zoom;
    const camera=key==='room'?roomCamera:detailCamera;
    const distance=key==='room'?h/(2*Math.tan(T.MathUtils.degToRad(roomCamera.fov/2))):18;
    if(key==='room')roomCamera.aspect=aspect;
    else Object.assign(detailCamera,{left:-h*aspect/2,right:h*aspect/2,top:h/2,bottom:-h/2});
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(center);
    camera.lookAt(center);camera.updateProjectionMatrix();
    if(key==='room' && room.cutaway(camera.position))renderer.shadowMap.needsUpdate=true;
    renderer.render(scene,camera);
    if(key==='room' && options.locate) {
      cartPoint.copy(cart.root.position).addScaledVector(up,1.08).project(camera);
      barPoint.copy(bar.root.position).addScaledVector(up,1.02).project(camera);
      options.locate(cartPoint,barPoint);
    }
  }
  function stopMotion() {
    if(tween)cancelAnimationFrame(tween.frame);
    tween=null;
  }
  function moveTo(goal,duration) {
    stopMotion();
    if(!duration) {
      ({yaw,pitch,zoom}=goal);draw();return;
    }
    const from={yaw,pitch,zoom}, start=performance.now();
    tween={goal,frame:0};
    function step(now) {
      const t=fit((now-start)/duration,0,1);
      const mix=1-(1-t)**3;
      yaw=T.MathUtils.lerp(from.yaw,goal.yaw,mix);
      pitch=T.MathUtils.lerp(from.pitch,goal.pitch,mix);
      zoom=T.MathUtils.lerp(from.zoom,goal.zoom,mix);
      draw();
      if(t<1)tween.frame=requestAnimationFrame(step);
      else tween=null;
    }
    tween.frame=requestAnimationFrame(step);
  }
  function select(id,{keepPose=false,ease=false}={}) {
    if(!poses[id])return;
    stopMotion();
    const previousSpan=poses[key].height/(zoom||1);
    key=id; const pose=poses[id];
    if(keepPose)zoom=pose.height/previousSpan;
    else {center.fromArray(pose.target);yaw=pose.yaw;pitch=pose.pitch;zoom=1;}
    room.root.visible=id==='room'; cart.root.visible=id==='room' || id==='cart';
    bar.root.visible=id!=='cart';separate(0,false);
    bar.finished.visible=id!=='frame';bar.backdrop.visible=id==='bar' || id==='room';
    ground.position.y=id==='room'?-.208:-.002;
    renderer.shadowMap.needsUpdate=true;
    if(ease && !keepPose) {
      const goal={yaw,pitch,zoom};
      yaw-=.15;pitch+=.045;zoom*=.94;
      draw();moveTo(goal,460);
    } else draw();
  }
  function resize(w,h) {
    width=Math.max(1,Math.round(w));height=Math.max(1,Math.round(h));
    renderer.setSize(width,height,false); draw();
  }
  function orbit(dx,dy=0,ease=false) {
    const to=ease && tween ? tween.goal : {yaw,pitch,zoom};
    moveTo({yaw:to.yaw+dx,pitch:fit(to.pitch+dy,.12,1.18),zoom:to.zoom},ease?200:0);
  }
  function magnify(factor,ease=false) {
    const to=ease && tween ? tween.goal : {yaw,pitch,zoom};
    moveTo({...to,zoom:fit(to.zoom*factor,.65,1.85)},ease?200:0);
  }
  function dispose() {
    stopMotion();
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(obj=>{if(obj.geometry)geometries.add(obj.geometry);if(obj.material)materials.add(obj.material);});
    for(const material of materials) {
      for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
      material.dispose();
    }
    for(const geometry of geometries)geometry.dispose();
    for(const texture of textures)texture.dispose();
    env.dispose();renderer.dispose();
  }
  select(key);
  return {select,resize,orbit,magnify,separate,draw,dispose};
}
