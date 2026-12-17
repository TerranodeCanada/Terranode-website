/* London, Ontario. A conceptual cutaway based on the seating, bar, counter,
   service and register photographs in the Mr. Puffs project story. */
import * as T from './assets/vendor/three-170.js';

const pi=Math.PI, half=pi/2;
const group = parent => { const g=new T.Group(); parent.add(g); return g; };
const mat=(color,options)=>new T.MeshStandardMaterial({color,roughness:.64,...options});
const unit=new T.BoxGeometry();
function piece(parent,geo,material,x=0,y=0,z=0){
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);
  m.castShadow=m.receiveShadow=!material.transparent && !material.isMeshBasicMaterial;
  parent.add(m);
  return m;
}
function block(g,m,x,y,z,w,h,d){
  const obj=piece(g,unit,m,x,y,z);
  obj.scale.set(w,h,d);
  return obj;
}
function tube(g,m,x,y,z,r,h,top=r,n=18){
  return piece(g,new T.CylinderGeometry(top,r,h,n),m,x,y,z);
}
function map(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const result=new T.CanvasTexture(canvas);
  result.colorSpace=T.SRGBColorSpace;
  result.wrapS=result.wrapT=T.RepeatWrapping;
  result.anisotropy=4;
  return result;
}
function surface(g,m,x,y,z,w,h,turn=0){
  const obj=piece(g,new T.PlaneGeometry(w,h),m,x,y,z);
  obj.rotation.y=turn;
  obj.castShadow=false;
  return obj;
}

// Merge rigid, opaque pieces in each movable assembly by finish, including
// all individual tins, tile joints, menu housings and steel tracks.
function join(g){
  const groups=new Map();
  g.updateWorldMatrix(true,true);
  const inverse=g.matrixWorld.clone().invert();
  g.traverse(obj=>{
    if(!obj.isMesh || obj.material.transparent || obj.isInstancedMesh) return;
    if(!groups.has(obj.material))groups.set(obj.material,[]);
    groups.get(obj.material).push(obj);
  });
  for(const [m,parts] of groups){
    if(parts.length<2) continue;
    const xyz=[],normals=[],uv=[],indices=[];
    for(const part of parts){
      const geo=part.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld));
      const start=xyz.length/3;
      const count=geo.index?.count ?? geo.attributes.position.count;
      for(let n=0;n<count;n++)indices.push(start+(geo.index?geo.index.array[n]:n));
      for(const [array,field] of [[xyz,'position'],[normals,'normal'],[uv,'uv']]){
        for(const v of geo.attributes[field].array)array.push(v);
      }
      part.removeFromParent();
      geo.dispose();
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    piece(g,geo,m);
  }
}
function grain(parquet){
  let seed=2387;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  return map(1024,parquet?768:384,(c,w,h)=>{
    function board(x,y,a,b){
      const r=rand()*19;
      c.fillStyle=parquet?'rgb('+(174+r)+','+(136+r)+','+(94+r)+')':'#b77c50';
      c.fillRect(x,y,a,b);
      for(let i=0;i<(parquet?b:1950);i++){
        const v=y+b*rand(),u=x+a*rand()*.6;
        c.lineWidth=rand()*1.6;
        c.strokeStyle=rand()<.47?'#59301c19':'#ffdda520';
        c.beginPath();
        c.moveTo(x,v);
        c.bezierCurveTo(u,v+2,u+a*.21,v-3,x+a,v);
        c.stroke();
      }
      if(parquet){c.lineWidth=.9;c.strokeStyle='#46200c52';c.strokeRect(x,y,a,b);}
    }
    if(!parquet){board(0,0,w,h);return;}
    c.translate(w/2,h/2);
    c.rotate(-pi/4);
    c.fillStyle='#946e4a';
    c.fillRect(-800,-800,1600,1600);
    const s=23;
    for(let i=-28;i<29;i++)for(let j=-7;j<8;j++){
      const x=(-i+j*4)*s,y=(i+j*4)*s;
      c.save();
      c.translate(x,y);
      board(0,0,s*4,s);
      c.translate(s*5,0);
      c.rotate(half);
      board(0,0,s*4,s);
      c.restore();
    }
  });
}
function finish(){
  const brushed=map(256,256,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,w,0);
    ['#8d9193','#cad2d6','#a6a9a8','#e0ded5','#8e949a'].forEach((s,i)=>grad.addColorStop(i/4,s));
    c.fillStyle=grad;
    c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=3){c.fillStyle='#42444a18';c.fillRect(0,y,w,1);}
  });
  const steel=mat(0xffffff,{map:brushed,metalness:.22,roughness:.33});
  const litTile=map(1024,256,(c,w,h)=>{
    const light=c.createLinearGradient(0,0,0,h);
    for(const [y,col] of [[0,'#fff4ac'],[.12,'#ffe2a0'],[.35,'#efd3a2'],[1,'#c4ae8d']])light.addColorStop(y,col);
    c.fillStyle=light;c.fillRect(0,0,w,h);
    const r=7.75;
    for(let n=-1;n<80;n++)for(let j=-1;j<23;j++){
      for(let a=0;a<6;a++){
        const x=n*r*1.5,y=(j+(n%2)*.5)*r*Math.sqrt(3);
        const q=a*pi/3;
        c.strokeStyle=a<3?'#69492c69':'#ffffead6';
        c.lineWidth=1.15;c.beginPath();
        c.moveTo(x+(r-.6)*Math.cos(q),y+(r-.6)*Math.sin(q));
        c.lineTo(x+(r-.6)*Math.cos(q+pi/3),y+(r-.6)*Math.sin(q+pi/3));
        c.stroke();
      }
    }
    const depth=c.createLinearGradient(0,0,w,0);
    depth.addColorStop(0,'#28120045'); depth.addColorStop(.045,'#28120000');
    depth.addColorStop(.955,'#28120000');depth.addColorStop(1,'#28120045');
    c.fillStyle=depth;c.fillRect(0,0,w,h);
  });
  const subway=map(1024,512,(c,w,h)=>{
    c.fillStyle='#beb9ae';c.fillRect(0,0,w,h);
    for(let i=0;i<16;i++)for(let j=0;j<12;j++){
      c.fillStyle=(i+j)%3?'#efebe2':'#e6e4e0';
      c.fillRect(j*94-(i%2)*47,i*32,92,30);
    }
  });
  return {
    wood:mat(0xfff8ef,{map:grain(false)}), darker:mat(0x976543,{map:grain(false)}),
    floor:mat(0xfff7ee,{map:grain(true)}), steel,
    graphite:mat(0x24262a,{roughness:.52}), trim:mat(0x121415),
    stone:mat(0xfff9eb,{roughness:.36}), pale:mat(0xdad7cb), wall:mat(0xffffff,{map:subway}),
    blue:mat(0x546570), orange:mat(0xe76817), scarlet:mat(0xc33614), cobalt:mat(0x1c56ae),
    brass:mat(0x805e45),coffee:mat(0x61341a),jam:mat(0x7d191e),pastry:mat(0xe5a257),
    tile:mat(0xffffff,{map:litTile,emissiveMap:litTile,emissive:0xffffff,emissiveIntensity:.42}),
    glow:new T.MeshBasicMaterial({color:0xffedb5}),
    light:new T.MeshBasicMaterial({color:0xfffbdf}),
    glass:mat(0x9bd7ed,{transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,roughness:.16}),
    edge:mat(0x79a5ab,{roughness:.32,metalness:.16}),
    shadow:new T.MeshBasicMaterial({map:map(128,128,(c,w,h)=>{
      const l=c.createRadialGradient(64,64,0,64,64,62);
      l.addColorStop(0,'#1b100cb8');l.addColorStop(.46,'#1f130f75');l.addColorStop(1,'#1f130f00');
      c.fillStyle=l;c.fillRect(0,0,w,h);
    }),transparent:true,depthWrite:false})
  };
}
const cx=-1.36,cz=.54,R=1.12,end=3.45,back=-2.28;
const front=cz+R,left=cx-R;

// Plan profiles run along the coffee bar, turn round the display and then
// follow the serving line. The reverse edge leaves an open working aisle.
function bend(g,m,y,h,r,xEnd,zBack,inner=null,bevel=.006){
  const s=new T.Shape();
  s.moveTo(cx-r,-zBack);
  s.lineTo(cx-r,-cz);
  s.absarc(cx,-cz,r,pi,pi*1.5,false);
  s.lineTo(xEnd,-cz-r);
  if(inner===null){
    s.lineTo(xEnd,-zBack);
  }else{
    s.lineTo(xEnd,-cz-inner);
    s.lineTo(cx,-cz-inner);
    s.absarc(cx,-cz,inner,pi*1.5,pi,true);
    s.lineTo(cx-inner,-zBack);
  }
  s.closePath();
  const geo=new T.ExtrudeGeometry(s,{depth:h,curveSegments:28,bevelEnabled:!!bevel,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});
  if(m.map){
    const {uv,position:p}=geo.attributes;
    for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)-p.getY(i))*.46,p.getZ(i)*1.9+p.getY(i)*.12);
  }
  const mesh=piece(g,geo,m,0,y,0);
  mesh.rotation.x=-half;
  return mesh;
}
function spot(g,m,x,z,w,d,y=.006){
  surface(g,m.shadow,x,y,z,w,d).rotation.x=-half;
}
function hex(g,m,x,y,z,r,turn,filled=false){
  const outline=new T.Shape(),hole=new T.Path();
  for(let j=0;j<=6;j++){
    const a=j*pi/3,op=j?'lineTo':'moveTo';
    outline[op](r*Math.cos(a),r*Math.sin(a));
    hole[op](.794*r*Math.cos(-a),.794*r*Math.sin(-a));
  }
  if(!filled)outline.holes.push(hole);
  const geo=new T.ExtrudeGeometry(outline,{depth:.012,bevelEnabled:false});
  piece(g,geo,filled?m.scarlet:m.pale,x,y,z).rotation.y=turn;
  if(filled)hex(g,m,x+.002*Math.sin(turn),y,z+.002*Math.cos(turn),r,turn);
}

function tin(g,m,x,y,z,r=.047,h=.135,finish=m.steel){
  tube(g,finish,x,y+h/2,z,r,h);
  tube(g,m.steel,x,y+h,z,r*1.025,.012);
  tube(g,m.jam,x,y+h*.54,z,r*1.013,h*.36);
  tube(g,m.pale,x,y+.008,z,r*1.03,.01);
}
function stool(g,m,x,z){
  spot(g,m,x,z,.83,.86);
  block(g,m.wood,x,.763,z,.41,.055,.424);
  block(g,m.blue,x-.204,.969,z,.039,.245,.425).rotation.z=.119;
  for (const a of [-1,1]){
    for(const b of [-1,1]){
      const leg=block(g,m.blue,x+a*.185,.375,z+b*.182,.028,.755,.028);
      leg.rotation.z=a*.06;
      leg.rotation.x=-b*.048;
      tube(g,m.trim,x+a*.207,.015,z+b*.199,.021,.028);
    }
    block(g,m.blue,x-.192,.88,z+a*.164,.025,.32,.026).rotation.z=.11;
    block(g,m.steel,x,.272,z+a*.19,.385,.022,.026);
    block(g,m.blue,x+a*.192,.272,z,.021,.026,.385);
  }
}
function cabinet(g,m,x,y,z,w,d){
  block(g,m.trim,x,y+.052,z,w-.055,.104,d-.045);
  block(g,m.steel,x,y+.469,z,w,.738,d);
  block(g,m.steel,x,y+.863,z,w+.01,.056,d+.028);
  const count=Math.ceil(w/.71);
  for(let i=0;i<count;i++){
    const a=x-w*.5+(i+.5)*w/count;
    block(g,m.graphite,a,y+.47,z+d/2+.009,w/count-.005,.707,.015);
    block(g,m.steel,a,y+.47,z+d/2+.022,w/count-.023,.68,.017);
    block(g,m.graphite,a,y+.746,z+d/2+.04,w/count*.78,.035,.027);
    block(g,m.steel,a,y+.76,z+d/2+.062,w/count*.79,.017,.062);
  }
}
function espresso(g,m,x,y,z,turn=0){
  const obj=group(g);
  obj.position.set(x,y,z);
  obj.rotation.y=turn;
  block(obj,m.trim,0,.045,0,.68,.09,.455);
  block(obj,m.steel,0,.072,.128,.634,.061,.268);
  block(obj,m.graphite,0,.255,-.105,.68,.352,.235);
  for(const s of [-1,1]){
    block(obj,m.steel,s*.307,.254,.014,.053,.364,.39);
    tube(obj,m.steel,s*.14,.297,.118,.062,.069);
    block(obj,m.trim,s*.14,.272,.211,.026,.032,.143);
    cylinderCup(obj,m,s*.14,.106,.128,m.stone,.058,.095);
  }
  block(obj,m.steel,0,.405,0,.713,.128,.42);
  block(obj,m.trim,0,.416,.22,.628,.086,.022);
  for(let i=0;i<7;i++)block(obj,i===3?m.glow:m.steel,(i-3)*.081,.423,.237,.031,.022,.009);
  for(let i=0;i<5;i++)cylinderCup(obj,m,-.24+i*.12,.474,-.045,m.stone,.052,.094);
}
function cylinderCup(g,m,x,y,z,colour,r=.05,h=.11){
  tube(g,colour,x,y+h*.5,z,r*.69,h,r);
  tube(g,m.stone,x,y+h,z,r*1.06,.01);
}
function coffeeStation(g,m){
  espresso(g,m,-2.001,1.066,-.282,half);
  const x=-2.038;
  tube(g,m.trim,x,1.193,-.791,.128,.25);
  tube(g,m.steel,x,1.463,-.791,.088,.293);
  tube(g,m.jam,x,1.527,-.791,.09,.026);
  tube(g,m.graphite,x,1.62,-.791,.089,.024);
  for(let i=0;i<5;i++){
    const a=-1.868-i*.116;
    tube(g,i%2===0?m.coffee:m.brass,x,1.182,a,.038,.232);
    tube(g,m.steel,x,1.325,a,.018,.068);
    block(g,m.trim,x-.015,1.36,a,.07,.014,.021);
  }
  for(let i=0;i<4;i++)cylinderCup(g,m,x,1.066,-1.23-i*.129,m.stone,.051,.148);
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){
    block(g,m.steel,-1.9,1.094+j*.127,-1.146-i*.15,.34,.05,.124);
  }
}
function counterBase(g,m){
  // The taped-out footprint is open on the staff side. Use matching kick
  // plates at the ends of the two illuminated stone returns.
  bend(g,m.steel,.005,.148,R-.052,end-.04,back,.38);
  bend(g,m.trim,.15,.024,R-.047,end-.04,back,.38);
  bend(g,m.wood,.175,.33,R,-.323,.446,.338);
  bend(g,m.wood,.506,.252,.879,cx+.062,cz-.04,.325);
  bend(g,m.wood,.758,.258,.742,cx+.062,cz-.04,.316);
  // A perforated brass vent beneath the pastry case.
  block(g,m.brass,-.61,.34,front+.008,.414,.252,.014);
  for(let i=0;i<9;i++)for(let j=0;j<4;j++){
    block(g,m.coffee,-.785+i*.044,.272+j*.045,front+.02,.017,.037,.01).rotation.z=(i%2?1:-1)*.65;
  }
  // Shelves and tills behind the public counter.
  const span=end+.32;
  block(g,m.pale,(end-.32)/2,.56,1.525,span,.8,.235);
  block(g,m.stone,(end-.32)/2,.567,1.651,span,.814,.028);
  surface(g,m.tile,(end-.32)/2,.55,1.667,span-.163,.752);
  block(g,m.glow,(end-.32)/2,.931,1.678,span-.151,.025,.015);
  for(const x of [-.29,end-.03])block(g,m.stone,x,.558,1.224,.062,.802,.921);
  block(g,m.trim,(end-.32)/2,.547,1.091,span-.13,.743,.651);
  for(let i=0;i<6;i++){
    const x=.054+i*.602;
    block(g,m.graphite,x,.547,.745,.58,.689,.022);
    block(g,m.steel,x,.771,.725,.47,.021,.028);
  }
  const side=(back+cz)/2;
  block(g,m.pale,-2.088,.594,side,.758,.854,cz-back);
  block(g,m.stone,-2.466,.582,side,.034,.84,cz-back);
  surface(g,m.tile,-2.485,.547,side,cz-back-.16,.747,-half);
  block(g,m.glow,-2.494,.925,side,.014,.026,cz-back-.16);
  for(const z of [back+.045,cz-.047])block(g,m.stone,-2.097,.583,z,.81,.85,.09);
  for(let j=0;j<4;j++){
    block(g,m.steel,-1.702,.558,back+.333+j*.695,.019,.744,.67);
    block(g,m.trim,-1.681,.766,back+.334+j*.695,.04,.026,.47);
  }
}
function woodReturn(g,m){
  for(const [y,r] of [[.501,1.127],[.761,1.008],[1.016,.902]]){
    bend(g,m.wood,y,.04,r,cx+.092,cz-.055,.25);
  }
  // Stagger the merchandise along the arc rather than across the glass.
  for(let level=0;level<2;level++){
    for(let j=0;j<7;j++){
      const a=.099+j*.231,rad=level ? .943:1.043;
      tin(g,m,cx-rad*Math.cos(a),level ? .809:.551,cz+rad*Math.sin(a),.047,level ? .13:.111,level?m.steel:m.jam);
    }
  }
  block(g,m.wood,-.831,.505,1.197,1.01,.071,.926);
  block(g,m.wood,-1.745,1.033,.745,.497,.048,.478);
  block(g,m.steel,-1.752,1.093,.753,.426,.047,.373);
  for (const x of [-1.952,-1.551])for(const z of [.585,.929])block(g,m.steel,x,1.23,z,.014,.281,.014);
  block(g,m.glass,-1.752,1.226,.925,.404,.258,.013);
  block(g,m.glass,-1.953,1.226,.753,.015,.251,.33);
  block(g,m.steel,-1.752,1.366,.753,.426,.02,.373);
}
// The curved refrigerated case has a raised glass nose, dark mullions and
// a second low window over the bottled drinks.
function displayCase(g,m){
  const path=new T.CatmullRomCurve3([
    new T.Vector3(0,.562,1.605),new T.Vector3(0,.738,1.572),
    new T.Vector3(0,.927,1.409),new T.Vector3(0,1.267,1.321),
    new T.Vector3(0,1.425,1.206),new T.Vector3(0,1.473,1.036),
    new T.Vector3(0,1.473,.784)
  ]);
  const points=path.getPoints(40);
  const side=new T.Shape();
  side.moveTo(.784,.562);
  for(const p of points)side.lineTo(p.z,p.y);
  side.closePath();
  for (const x of [-1.297,-.376]){
    piece(g,new T.ShapeGeometry(side),m.glass,x,0,0).rotation.y=-half;
    block(g,m.trim,x,.806,.806,.036,.536,.061);
  }
  for(const x of [-1.304,-.843,-.374]){
    piece(g,new T.TubeGeometry(path,36,.021,8,false),m.trim,x,0,0);
  }
  const strip=new T.PlaneGeometry(.93,1,1,40);
  for(let i=0;i<=40;i++)for(let j=0;j<=1;j++)strip.attributes.position.setXYZ(i*2+j,j?-.374:-1.304,points[i].y,points[i].z);
  strip.computeVertexNormals();
  piece(g,strip,m.glass);
  block(g,m.trim,-.839,.552,1.168,.955,.05,.908);
  block(g,m.graphite,-.839,1.004,.797,.938,.883,.032);
  for(const [y,z,d] of [[.91,1.089,.616],[1.17,1.049,.532],[1.47,.90,.285]]){
    block(g,m.trim,-.839,y,z,.95,.038,d);
    block(g,m.light,-.839,y-.023,z+.5*d-.027,.9,.014,.026);
  }
  for(let i=0;i<10;i++){
    const x=-1.238+i*.089,paint=[m.orange,m.jam,m.cobalt,m.scarlet,m.pale][i%5];
    tube(g,paint,x,.661,1.462,.033,.165);
    tube(g,m.pale,x,.751,1.462,.019,.03);
  }
  const puff=new T.SphereGeometry(.047,10,6);
  for(let i=0;i<7;i++)for(const y of [.959,1.219]){
    for(let z=0;z<3;z++)piece(g,puff,((i+z)%3)?m.pastry:m.coffee,-1.207+i*.122,y,1.218-z*.112).scale.y=.82;
  }
}
function glazing(g,m){
  block(g,m.stone,-2.085,1.024,(back+cz)/2,.895,.085,cz-back+.014);
  block(g,m.stone,1.569,.995,1.207,3.81,.107,.987);
  // Small stainless inset pans, with the point of sale nearest the curve.
  for(let i=0;i<9;i++){
    const x=.789+i*.292;
    block(g,m.steel,x,1.052,1.018,.271,.015,.423);
    block(g,m.graphite,x,1.06,1.018,.236,.009,.364);
    block(g,m.blue,x,1.066,1.018,.218,.005,.35);
    block(g,m.steel,x,1.074,.869,.054,.015,.034);
  }
  for (const x of [.674,2.12,3.401]){
    block(g,m.steel,x,1.31,1.617,.024,.521,.024);
    block(g,m.steel,x,1.567,1.342,.022,.028,.565);
  }
  for (const x of [.674,3.401])block(g,m.glass,x,1.32,1.341,.016,.503,.546);
  block(g,m.glass,2.034,1.32,1.619,2.732,.51,.013);
  block(g,m.glass,2.034,1.565,1.347,2.732,.01,.535);
  block(g,m.steel,2.034,1.575,1.622,2.748,.027,.026);
  block(g,m.edge,2.034,1.574,1.075,2.748,.011,.012);
  for(const x of [-.162,.331]){
    block(g,m.graphite,x,1.074,.998,.233,.048,.224);
    block(g,m.trim,x,1.149,.996,.061,.162,.052);
    block(g,m.trim,x,1.267,.995,.322,.232,.042).rotation.x=-.283;
    block(g,m.blue,x,1.27,.967,.288,.193,.012).rotation.x=-.283;
  }
  block(g,m.trim,.073,1.153,1.482,.573,.216,.218);
  for(let i=0;i<4;i++){
    const cups=group(g);
    cups.position.set(-.098+i*.115,1.151,1.468);
    cups.rotation.z=.44;
    for(let j=0;j<7;j++)cylinderCup(cups,m,0,.041*j,0,i===2?m.cobalt:m.orange,.054,.124);
  }
  cylinderCup(g,m,2.539,1.056,1.435,m.orange);
  cylinderCup(g,m,2.667,1.056,1.417,m.orange);
  displayCase(g,m);
  coffeeStation(g,m);
}

function kitchen(g,walls,m){
  // Tile and brushed steel behind the prep line. Keep the working aisle
  // clear between these units and the customer-facing glass.
  // Only the interior tile faces are solid. Seen from the rear these
  // become an open section with a perimeter cap, leaving the line visible.
  block(walls,m.pale,.415,2.798,-2.394,6.132,.032,.183);
  block(walls,m.pale,3.499,1.394,-2.357,.129,2.801,.19);
  surface(walls,m.wall,.416,1.41,-2.298,6.105,2.79);
  block(walls,m.pale,3.505,2.796,-.327,.129,.032,3.99);
  block(walls,m.pale,3.505,1.396,1.642,.129,2.79,.064);
  surface(walls,m.wall,3.439,1.408,-.324,3.96,2.785,-half);
  block(walls,m.pale,-2.567,1.395,-2.202,.16,2.791,.559);
  block(walls,m.pale,3.48,.073,-.335,.131,.13,3.973);
  for(const [x,w] of [[-1.449,1.952],[.287,1.47],[1.767,1.47]])cabinet(g,m,x,0,-1.874,w,.805);
  block(g,m.steel,.964,1.423,-2.266,2.97,1.534,.041);
  block(g,m.steel,.964,2.156,-1.913,3.033,.336,.767);
  block(g,m.steel,.964,2.292,-1.818,3.087,.071,.98);
  block(g,m.graphite,.964,1.977,-1.887,2.889,.035,.653);
  block(g,m.light,.964,1.955,-1.614,2.737,.018,.042);
  // Visible equipment from the bar and service photographs.
  block(g,m.stone,-1.509,1.801,-2.102,1.882,.073,.376);
  block(g,m.glow,-1.507,1.757,-1.949,1.727,.013,.023);
  for(let i=0;i<7;i++){
    const x=-2.274+i*.25;
    tin(g,m,x,1.846,-2.03,i%3 ? .083:.066,i%3 ? .26:.16);
  }
  block(g,m.steel,-1.891,.903,-1.919,.687,.027,.483);
  block(g,m.blue,-1.891,.919,-1.919,.608,.012,.411);
  const faucet=new T.CatmullRomCurve3([new T.Vector3(-1.866,.925,-2.163),
    new T.Vector3(-1.864,1.243,-2.153),new T.Vector3(-1.864,1.239,-1.924),new T.Vector3(-1.864,1.147,-1.924)]);
  piece(g,new T.TubeGeometry(faucet,20,.021,8),m.steel);
  espresso(g,m,-1.066,.903,-1.928);
  block(g,m.steel,-.236,1.15,-1.958,.527,.482,.451);
  block(g,m.graphite,-.236,1.201,-1.723,.404,.29,.035);
  for (let i=0;i<3;i++){
    block(g,m.steel,-.416+i*.177,1.471,-1.953,.16,.241,.178);
    block(g,i===1?m.coffee:m.orange,-.416+i*.177,1.479,-1.853,.12,.134,.01);
  }
  // Stainless mixer and prep equipment below the exhaust hood.
  block(g,m.steel,.466,1.144,-2.018,.337,.496,.259);
  block(g,m.steel,.468,1.436,-1.886,.354,.17,.483);
  tube(g,m.steel,.469,1.033,-1.769,.099,.238,.19);
  tube(g,m.steel,.469,1.237,-1.769,.022,.28);
  for(const x of [1.179,1.614,2.06]){
    block(g,m.steel,x,.95,-1.881,.422,.111,.632);
    block(g,m.trim,x,1.011,-1.881,.382,.018,.531);
    block(g,m.brass,x,1.019,-1.881,.343,.013,.482);
    block(g,m.graphite,x,1.036,-1.539,.036,.03,.29);
  }
  block(g,m.steel,2.943,1.029,-1.878,.774,2.05,.816);
  block(g,m.trim,2.943,1.08,-1.46,.671,1.682,.029);
  for(let j=0;j<6;j++){
    const y=.349+j*.249;
    block(g,m.steel,2.945,y,-1.387,.62,.028,.124);
    for(let k=0;k<3;k++){
      block(g,m.orange,2.754+k*.188,y+.099,-1.387,.164,.16,.094);
      block(g,m.stone,2.754+k*.188,y+.118,-1.332,.092,.036,.01);
    }
  }
  block(g,m.glass,2.939,1.08,-1.307,.633,1.689,.016);
  block(g,m.steel,3.297,1.086,-1.263,.034,.526,.04);
  // Stainless island, as seen through the topping line.
  cabinet(g,m,1.277,0,-.373,1.972,.568);
  for(let i=0;i<4;i++){
    block(g,m.steel,.63+i*.425,.916,-.372,.386,.044,.451);
    block(g,m.blue,.63+i*.425,.94,-.372,.335,.01,.41);
  }
  spot(g,m,1.27,-.367,3.142,1.195);
  spot(g,m,.2,-1.79,6.5,1.927);
}

// Use the London photograph itself as the source for the curved illuminated
// sign and the six real menu screens. Coordinates are in a 1600 x 1200 frame.
function shopGraphics(fascia,soffit,m,image){
  // A responsive DOM image has a CSS-pixel width, which can differ from
  // the decoded bitmap. Use a small, fixed-size UV atlas for every DPR.
  const photo=map(704,400,c=>c.drawImage(image,-450,-260,1600,1200));
  const glow=new T.ShaderMaterial({
    uniforms:{photo:{value:photo}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D photo;
      varying vec2 st;
      void main(){
        vec2 src=(vec2(56.,201.)+st*vec2(315.,182.))/vec2(704.,400.);
        vec3 c=texture2D(photo,src).rgb;
        float signal=max(c.r,max(c.g,c.b));
        float a=smoothstep(.048,.254,signal);
        float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
        gl_FragColor=vec4(c*1.18,a*smoothstep(.0,.115,edge));
        #include <colorspace_fragment>
      }`
  });
  piece(fascia,new T.CylinderGeometry(R+.04,R+.04,1.015,64,1,true,-1.553,1.535),glow,cx,3.209,cz);
  const corners=[
    [550,521,653,512,568,611,668,610],
    [701,512,807,531,682,607,790,613],
    [810,532,895,544,795,613,881,619],
    [898,545,970,554,885,619,958,624],
    [974,555,1030,565,961,625,1016,628],
    [1033,566,1081,572,1019,628,1069,632]
  ];
  const screens=new T.MeshBasicMaterial({map:photo,color:0xffffff});
  corners.forEach((xy,i)=>{
    const housing=group(soffit);
    const w=i===0?.737:.837;
    housing.position.set(i===0?-1.406:-.592+(i-1)*.846,2.267,i===0?.777:1.047);
    housing.rotation.order='YXZ';
    housing.rotation.y=i===0?-.916:0;
    housing.rotation.x=.184;
    block(housing,m.trim,0,0,0,w,.489,.051);
    block(housing,m.steel,0,.244,-.033,.04,.126,.035);
    const plane=new T.PlaneGeometry(w-.027,.464);
    for(let j=0;j<4;j++)plane.attributes.uv.setXY(j,(xy[2*j]-450)/704,1-(xy[2*j+1]-260)/400);
    piece(housing,plane,screens,0,0,.029);
  });
}

function canopy(soffit,frame,fascia,m,image){
  bend(soffit,m.stone,2.557,.066,R+.019,end,back,.266);
  bend(soffit,m.trim,2.635,.014,R+.015,end,back,.27);
  // Recessed bar lights on both legs and the turn.
  for(const [x,z] of [[-2.21,-1.89],[-2.21,-1.136],[-2.21,-.357],[-2.21,.349],[-2.096,.989],
    [-1.637,1.328],[-.969,1.381],[-.202,1.381],[.563,1.381],[1.328,1.381],[2.092,1.381],[2.871,1.381]]){
    block(soffit,m.steel,x,2.543,z,.089,.017,.089);
    tube(soffit,m.light,x,2.531,z,.032,.012);
  }
  // Tracks, studs and cross members are inside the fascia when it is closed.
  for (const y of [2.708,3.754]){
    for(const r of [.372,1.048])bend(frame,m.steel,y,.044,r,3.403,back+.041,r-.058,.002);
    for(let x=-1.293;x<end;x+=.489)block(frame,m.steel,x,y+.018,1.192,.048,.043,.79);
    for(let z=-2.135;z<cz;z+=.493)block(frame,m.steel,-2.076,y+.018,z,.742,.043,.044);
  }
  for(const r of [.351,1.017]){
    for(let j=0;j<=9;j++){
      const a=j*half/9;
      block(frame,m.steel,cx-r*Math.cos(a),3.252,cz+r*Math.sin(a),.042,1.07,.057).rotation.y=a;
    }
    for(let x=-1.035;x<=3.42;x+=.444)block(frame,m.steel,x,3.252,cz+r,.044,1.069,.06);
    for(let z=-2.193;z<cz;z+=.419)block(frame,m.steel,cx-r,3.252,z,.058,1.07,.044);
  }
  bend(fascia,m.graphite,2.661,1.188,R+.027,end,back,.26);
  bend(fascia,m.trim,3.856,.022,R+.026,end,back,.262);
  bend(fascia,m.graphite,3.883,.035,R+.018,end,back,.268);
  for(let j=0;j<10;j++){
    const x=.947+j*.255;
    hex(fascia,m,x,2.811+j%2*.147,front+.036,.17,0,j===3||j===7);
    if(j>=2)hex(fascia,m,x,3.105+j%2*.147,front+.036,.17,0,j===8);
  }
  for(let j=0;j<3;j++){
    hex(fascia,m,left-.037,3.183-j*.171,back+.387+j*.302,.201,-half,j===1);
  }
  shopGraphics(fascia,soffit,m,image);
}
function elements(scene,image){
  const m=finish();
  const floor=group(scene),staff=group(scene),walls=group(scene),counter=group(scene);
  const worktop=group(scene),soffit=group(scene),frame=group(scene),fascia=group(scene);
  block(floor,m.trim,-.012,-.086,.04,7.349,.146,5.314);
  block(floor,m.brass,-.012,-.045,.04,7.37,.068,5.337);
  block(floor,m.floor,-.012,-.008,.04,7.376,.016,5.34);
  spot(floor,m,.887,1.613,5.79,.672);
  spot(floor,m,-2.443,-.539,.682,4.272);
  spot(floor,m,-1.718,.894,2.68,2.56);
  stool(floor,m,-2.946,-.065);
  stool(floor,m,-2.946,-1.037);
  kitchen(staff,walls,m);
  counterBase(counter,m);
  woodReturn(worktop,m);
  glazing(worktop,m);
  canopy(soffit,frame,fascia,m,image);
  for(const g of [floor,staff,walls,counter,worktop,soffit,frame,fascia])join(g);
  return {walls,update(layers,cut){
    // Keep kitchen runs at floor level. Expose the steel between the ceiling
    // finish and charcoal skin. A plan view removes the ceiling entirely.
    worktop.position.y=.204*layers;
    soffit.position.y=.439*layers+cut*8.6;
    frame.position.y=.738*layers+cut*8.6;
    fascia.position.y=2.227*layers+cut*8.6;
    fascia.visible=frame.visible=soffit.visible=cut<.984;
  }};
}

export function createCounter(study,context,progress,motion,onLoss,image){
  const canvas=context.canvas;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(30,1,.1,76);
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.add(new T.HemisphereLight(0xfffbf8,0xd8d5cf,1.66));
  const key=new T.DirectionalLight(0xffedda,1.956);
  key.position.set(-4.9,8.25,4.45);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-5.5,right:5.5,top:7.5,bottom:-4.9,near:.5,far:25});
  key.shadow.normalBias=.012;
  key.shadow.bias=-.00017;
  scene.add(key);
  const bounce=new T.DirectionalLight(0xd5e5ff,.78);
  bounce.position.set(1,3,-6);
  scene.add(bounce);
  const prep=new T.PointLight(0xfff3d8,5.1,4,1.8);
  prep.position.set(-.415,2.35,-.525);
  scene.add(prep);
  const counter=new T.PointLight(0xffdbb2,1.86,3.7,2);
  counter.position.set(-1.708,2.165,1.371);
  scene.add(counter);
  const shadow=map(256,256,ctx=>{
    const gradient=ctx.createRadialGradient(128,128,0,128,128,127);
    gradient.addColorStop(0,'rgba(27,19,10,.6)');
    gradient.addColorStop(.62,'rgba(42,29,16,.34)');
    gradient.addColorStop(.991,'rgba(52,36,20,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);
  });
  piece(scene,new T.PlaneGeometry(10.12,7.35),new T.MeshBasicMaterial({
    transparent:true,map:shadow,depthWrite:false}),.126,-.198,-.021).rotation.x=-half;
  const model=elements(scene,image);
  const view=study.querySelector('.model-view');
  const controls=study.querySelector('.model-bar');
  const unpack=controls.querySelector('.unpack');
  const kitchenButton=controls.querySelector('.kitchen');
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Mr. Puffs London. A curved oak display between the coffee bar and the glazed serving line, with the open kitchen behind. Drag or use arrow keys to rotate. Home returns to the guest view.');
  const initial=-.817;
  let angle=initial,target=initial,layers=0,open=0,cut=0,overhead=0;
  let ratio=1,frame=0,drag=null,retired=false,last=0;
  let zoom=1,panX=0,panY=0;
  const probe=new T.Vector3(),aim=new T.Vector3(),eye=new T.Vector3();
  const smooth=t=>t*t*(3-2*t);
  // Frame the actual projected floor and fascia, including their perspective
  // at oblique angles. The opening close-up looks down the axis of the photo.
  function render(){
    const intro=screen.open ? 0 : 1-smooth(Math.min(1,Math.sqrt(progress)/.281));
    const yaw=angle-.076*intro+.171*Math.sin(progress*pi)*(1-cut);
    const rear=smooth(Math.max(0,Math.max(Math.sin(yaw),-Math.cos(yaw))));
    const pitch=.122-.116*intro+layers*.056+cut*.582+rear*.46*(1-cut);
    const distance=15.9+layers*.9+cut*1.655;
    aim.set(0,1.899+layers*1.073-.159*cut,.01);
    eye.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    camera.position.copy(aim).addScaledVector(eye,distance);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    function include(x,y,z){
      probe.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
      const u=probe.x/-probe.z,v=probe.y/-probe.z;
      minX=Math.min(minX,u);maxX=Math.max(maxX,u);
      minY=Math.min(minY,v);maxY=Math.max(maxY,v);
    }
    for(const x of [-3.716,3.692])for(const z of [-2.631,2.726])include(x,-.172,z);
    for(const x of [left-.04,end+.11])for(const z of [back-.198,front+.041]){
      include(x,3.917+layers*2.227-cut*1.126,z);
    }
    const v=Math.max((maxY-minY)*.555,(maxX-minX)*.535/ratio);
    const span=v*(1-intro*.38)/zoom;
    const midX=(minX+maxX)*.5, midY=(minY+maxY)*.5;
    probe.set(-2.038,1.849,1.306).applyMatrix4(camera.matrixWorldInverse);
    const px=midX*(1-intro)+intro*probe.x/-probe.z;
    const py=midY*(1-intro)+intro*probe.y/-probe.z;
    // In portrait view the model can fit vertically even at 2x. Restrict
    // the pan on each axis to its occupied area, including after a resize.
    const limitX=Math.max(0,(maxX-minX)/(2*span*ratio)-.84);
    const limitY=Math.max(0,(maxY-minY)/(2*span)-.84);
    panX=Math.max(-limitX,Math.min(limitX,panX));
    panY=Math.max(-limitY,Math.min(limitY,panY));
    camera.aspect=ratio;
    camera.fov=Math.atan(span)*360/pi;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=px/(span*ratio)-panX;
    camera.projectionMatrix.elements[9]=py/span+panY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene,camera);
  }
  function size(){
    const {clientWidth:w,clientHeight:h}=view;
    if(!w||!h||retired)return;
    ratio=w/h;
    const density=Math.min(2.5,Math.max(1.25,devicePixelRatio),2000/w,1750/h);
    if(canvas.width===Math.round(w*density)&&canvas.height===Math.round(h*density))return;
    renderer.setSize(Math.round(w*density),Math.round(h*density),false);
    renderer.shadowMap.needsUpdate=true;
    render();
  }
  function move(time){
    frame=0;
    if(retired)return;
    // Use elapsed time on slow hardware. Capping every step at one fast
    // frame makes the same camera move last several seconds at a low FPS.
    const elapsed=Math.max(0,time-last);
    const speed=motion.matches?1:1-Math.exp(-elapsed/137);
    last=time;
    const tween=(from,to)=>Math.abs(from-to)<.001?to:from+(to-from)*speed;
    angle=tween(angle,target);
    if(layers!==open||cut!==overhead){
      layers=tween(layers,open);
      cut=tween(cut,overhead);
      model.update(layers,cut);
      renderer.shadowMap.needsUpdate=true;
    }
    render();
    if(layers!==open||angle!==target||cut!==overhead)frame=requestAnimationFrame(move);
  }
  function request(){
    if(!frame&&!retired){
      last=performance.now();
      frame=requestAnimationFrame(move);
    }
  }
  const observer=new ResizeObserver(size);
  canvas.addEventListener('webglcontextlost',()=>{
    retired=true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    if(screen.open){screen.close();restore();}
    expand.remove();screen.remove();
    onLoss();
  },{once:true});
  function rotate(dir){target+=dir*pi/4;request();}
  for(const button of controls.querySelectorAll('[data-turn]')){
    button.addEventListener('click',()=>rotate(Number(button.dataset.turn)));
  }
  function mode(split,inside,reset){
    open=split;overhead=inside;
    if(zoom!==1)magnify(1);
    if(reset){
      const view=inside?-.382:initial;
      target=view+2*pi*Math.round((angle-view)/(2*pi));
    }
    unpack.setAttribute('aria-pressed',String(!!open));
    unpack.textContent=open?'Bring together':'Separate layers';
    kitchenButton.setAttribute('aria-pressed',String(!!overhead));
    kitchenButton.textContent=overhead?'Front view':'Kitchen view';
    caption.textContent=overhead?'The open kitchen':open?'The steel frame':'The curved counter';
    request();
  }
  unpack.addEventListener('click',()=>mode(1-open,0,!!overhead));
  kitchenButton.addEventListener('click',()=>mode(0,1-overhead,true));
  canvas.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Home')mode(0,0,true);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotate(e.key==='ArrowLeft'?-1:1);
    else return;
    e.preventDefault();
  });
  // Reuse the live model (including its orientation) in the enlarged view.
  // Zoom the projection itself so lettering and edges stay sharp.
  const panel=view.parentElement;
  const expand=document.createElement('button');
  expand.type='button';
  expand.className='expand-room';
  expand.setAttribute('aria-label','Expand 3D view');
  expand.setAttribute('aria-haspopup','dialog');
  expand.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6"/></svg>';
  panel.append(expand);
  const screen=document.createElement('dialog');
  screen.className='room-inspector';
  screen.setAttribute('aria-label','Mr. Puffs London, 3D walkthrough');
  screen.innerHTML=`<div class="inspector-head">
    <p class="label">Mr. Puffs <span>/</span> London, ON</p>
    <button class="exit-room" type="button" aria-label="Close expanded view" autofocus>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
    <h2 class="room-title" aria-live="polite">The curved counter</h2>
    <div class="lens" role="group" aria-label="Magnification">
      <button type="button" data-zoom="-1" aria-label="Zoom out">−</button>
      <button type="button" data-zoom="0" aria-label="Fit entire model">100%</button>
      <button type="button" data-zoom="1" aria-label="Zoom in">+</button>
    </div>`;
  const caption=screen.querySelector('.room-title');
  const anchor=document.createElement('div');
  anchor.setAttribute('aria-hidden','true');
  const lens=screen.querySelector('.lens');
  const zoomReadout=lens.querySelector('[data-zoom="0"]');
  const hint=controls.querySelector('span');
  document.body.append(screen);
  const touches=new Map();
  let pinch;
  function clampPan(){
    const limit=zoom-1;
    panX=Math.min(limit,Math.max(-limit,panX));
    panY=Math.min(limit,Math.max(-limit,panY));
  }
  function magnify(level,fx=0,fy=0){
    const next=Math.max(1,Math.min(3,level));
    panX=fx+(panX-fx)*next/zoom;
    panY=fy+(panY-fy)*next/zoom;
    zoom=next;
    clampPan();
    zoomReadout.textContent=Math.round(100*zoom)+'%';
    lens.querySelector('[data-zoom="-1"]').disabled=zoom<=1;
    lens.querySelector('[data-zoom="1"]').disabled=zoom>=3;
    hint.textContent=zoom>1?'Drag to pan':'Drag to rotate';
    canvas.style.cursor=zoom>1?'move':'';
    request();
  }
  function restore(){
    if(!anchor.isConnected)return;
    drag=pinch=null;
    touches.clear();
    anchor.replaceWith(panel);
    magnify(1);
    if(!retired){
      expand.focus({preventScroll:true});
      size();
    }
  }
  expand.addEventListener('click',()=>{
    if(screen.open)return;
    anchor.style.height=panel.offsetHeight+'px';
    panel.before(anchor);
    screen.insertBefore(panel,lens);
    screen.showModal();
    magnify(1);
    size();
  });
  screen.querySelector('.exit-room').addEventListener('click',()=>screen.close());
  screen.addEventListener('close',restore);
  function step(dir){
    const fine=dir>0 ? zoom<1.5 : zoom<=1.5;
    magnify(dir ? zoom+dir*(fine ? .25 : .5) : 1);
  }
  lens.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>step(+b.dataset.zoom)));
  screen.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(['=','+','-','0'].includes(e.key)){
      e.preventDefault();
      step(e.key==='0'?0:e.key==='-'?-1:1);
    }
  });
  function distance(){
    const [a,b]=touches.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 || (!screen.open&&!e.isPrimary))return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(screen.open && touches.size===2){
      const [a,b]=touches.values(),r=canvas.getBoundingClientRect();
      pinch={d:distance(),z:zoom,x:(a.x+b.x-2*r.left)/r.width-1,y:(a.y+b.y-2*r.top)/r.height-1};
      drag=null;
    } else if(touches.size===1){
      drag={x:e.clientX,y:e.clientY,px:panX,py:panY,yaw:angle,id:e.pointerId};
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch && touches.size===2){
      magnify(pinch.z*distance()/pinch.d,pinch.x,pinch.y);
    }else if(drag?.id===e.pointerId){
      if(zoom>1){
        panX=drag.px+(e.clientX-drag.x)*2/view.clientWidth;
        panY=drag.py+(e.clientY-drag.y)*2/view.clientHeight;
        clampPan();
      }else target=drag.yaw-(e.clientX-drag.x)/view.clientWidth*5.2;
      request();
    }
  });
  function release(e){
    touches.delete(e.pointerId);
    if(touches.size<2)pinch=null;
    if(drag?.id===e.pointerId)drag=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  size();
  view.append(canvas);
  controls.hidden=false;
  study.querySelector('.model-still').hidden=true;
  observer.observe(view);
  return {setProgress(next){
    if(next!==progress&&!screen.open){
      if(next===0&&!motion.matches){
        angle=target=initial;
        layers=cut=0;mode(0,0,false);
        model.update(0,0);
        renderer.shadowMap.needsUpdate=true;
      }
      progress=next;request();
    }
  }};
}
