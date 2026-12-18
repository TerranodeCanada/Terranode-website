/* Raju Omlet, Etobicoke. A shallow dining-room section cuts through
   the fluted front, pass and cookline. Ceiling and pass lift independently. */
import * as T from './assets/vendor/three-170.js';
import { pi, half, group, mat, piece, block, tube, map, surface, join, spot, cabinet } from './counter-kit.js';
import { basic, print, gradient, place, plinth, terminal, menus, cooler, pan, faucet, finish, seed, cups } from './counter-fittings.js';

function finishes(){
  const m=finish(),rand=seed(146);
  const ash=map(128,512,(c,w,h)=>{
    c.fillStyle=gradient(c,w,0,['#b4835c','#ebc59a','#dab58e','#c79975','#efc9a1','#c49069']);
    c.fillRect(0,0,w,h);
    for(let n=0;n<640;n++){
      const x=rand()*w;
      c.strokeStyle=n%2?'#fff5bf18':'#44210711';c.lineWidth=rand()*1.4;
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-6,h*.39,x+9,h*.57,x+rand()*6,h);c.stroke();
    }
    c.fillStyle=gradient(c,0,h,['#4318065c','#6b360710','#ffffff04','#71360314','#32130638']);
    c.fillRect(0,0,w,h);
  });
  const limestone=map(512,512,(c,w,h)=>{
    c.fillStyle='#f3eee5';c.fillRect(0,0,w,h);
    for(let j=0;j<11;j++){
      let x=rand()*w*1.5;
      for(let y=0;y<h;y+=5){
        x+=rand()*12-9;
        for(let n=0;n<26;n++){
          c.fillStyle=n<5?'#99633345':'#947e5412';
          c.fillRect(x+rand()*n-6,y+12*rand(),rand()*3,rand()*2);
        }
      }
    }
  });
  const plaster=map(512,512,(c,w,h)=>{
    c.fillStyle=gradient(c,0,h,['#c8b59d','#e5d2b6','#e5d6bf','#cebea7','#ae9374']);
    c.fillRect(0,0,w,h);
    for(let n=0;n<9000;n++){
      c.fillStyle=n%2?'#fdf8dc18':'#613e3012';
      c.fillRect(rand()*w,rand()*h,rand()*2.1,rand()*1.6);
    }
  });
  const light=map(128,128,(c,w,h)=>{
    c.fillStyle=gradient(c,w,0,['#ffb56400','#ffbd5a25','#ffde7777','#fffbe8f8','#ffde7777','#ffbd5a25','#ffb56400']);
    c.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-in';
    c.fillStyle=gradient(c,0,h,['#fff','#fff','#fff','#fff','#fff','#fffffff5','#ffffff00']);
    c.fillRect(0,0,w,h);
  });
  const foam=map(256,256,(c,w,h)=>{
    c.fillStyle='#f1e6d4';c.fillRect(0,0,w,h);
    for(let i=-1;i<6;i++)for(let j=-1;j<6;j++){
      const x=i*55,y=j*61;
      c.strokeStyle='#d6c4b3';c.lineWidth=3;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+22,y+29,x,y+61);
      c.quadraticCurveTo(x-23,y+29,x,y);c.stroke();
      c.strokeStyle='#fff7e9';c.lineWidth=1;c.stroke();
    }
  });
  return {...m,ash:mat(0xffffff,{map:ash}),honey:mat(0xe9c59f,{map:ash}),backing:mat(0x65452e),
    marble:mat(0xffffff,{map:limestone,roughness:.26}), plaster:mat(0xffffff,{map:plaster}),
    halo:new T.MeshBasicMaterial({map:light,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.57}),
    saffron:mat(0xf6ab15,{roughness:.47}),seat:mat(0xe9bc87),quilt:mat(0xffffff,{map:foam}), exit:basic(0x447a54)};
}

function fillet(w,h,r){
  const a=w/2,b=h/2;
  const shape=new T.Shape();
  shape.moveTo(-a+r,-b);
  shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
  shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
  shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);
  shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
  return shape;
}
function rounded(g,m,x,y,z,w,h,d,r){
  const geo=new T.ExtrudeGeometry(fillet(w,h,r),{
    depth:d-.018,bevelEnabled:true,bevelSegments:3,bevelSize:.009,bevelThickness:.009,curveSegments:5
  });
  return piece(g,geo,m,x,y,z-d/2+.009);
}
function chair(parent,m,x,z,turn){
  const g=place(parent,x,0,z,turn);
  spot(g,m,0,0,.813,.752);
  for(const a of [-1,1])for(const b of [-1,1]){
    tube(g,m.trim,.177*a,.24,.172*b,.013,.435,.022).rotation.set(-b*.09,0,a*.096);
    tube(g,m.brass,.195*a,.043,.19*b,.015,.083).rotation.set(-b*.09,0,a*.096);
  }
  rounded(g,m.seat,0,.467,0,.484,.452,.087,.101).rotation.x=-half;
  // A curved stitched shell wraps the seat, with the upholstery on the inside.
  const back=new T.PlaneGeometry(.534,.469,24,6);
  const p=back.attributes.position,uv=back.attributes.uv;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i)*2-1,v=uv.getY(i);
    p.setXYZ(i,.255*u*(1-.088*v),.455+.436*v-.047*Math.pow(u,8)*v,.236+.059*v-.146*u*u);
  }
  back.computeVertexNormals();
  piece(g,back,m.quilt);
  const lining=back.clone();
  const inner=m.seat.clone();inner.side=T.BackSide;
  piece(g,lining,inner,0,0,-.02);
  const rim=[];
  for(let i=0;i<25;i++)rim.push(new T.Vector3().fromBufferAttribute(p,i));
  piece(g,new T.TubeGeometry(new T.CatmullRomCurve3(rim),26,.012,6),m.quilt,0,0,-.009);
}
function table(g,m,x,z){
  spot(g,m,x,z,.75,.702);
  tube(g,m.brass,x,.026,z,.238,.042,.208,40);
  tube(g,m.brass,x,.392,z,.037,.733,.037,28);
  tube(g,m.brass,x,.726,z,.177,.031,.177,30);
  tube(g,m.marble,x,.765,z,.351,.044,.35,48);
}
function dining(g,m){
  // Keep a clear view of the slats from the centre of the room.
  chair(g,m,-3.209,2.014,-1.07);
  table(g,m,-2.566,1.946);
  chair(g,m,1.819,2.233,-1.731);
  table(g,m,2.446,2.044);
  block(g,m.charcoal,3.045,.142,2.038,.61,.273,1.124);
  for(const z of [1.763,2.315]){
    const seat=place(g,3.059,.351,z,-half);
    rounded(seat,m.saffron,0,0,0,.532,.242,.607,.049);
    rounded(seat,m.saffron,0,.375,-.223,.529,.528,.155,.049).rotation.x=-.075;
  }
  for(const z of [1.505,2.572])tube(g,m.brass,3.323,1.025,z,.012,.303);
  tube(g,m.brass,3.323,1.173,2.041,.013,1.095).rotation.x=half;
}

function counter(base,battens,lights,stone,m){
  block(base,m.backing,.761,.575,.801,4.974,1.09,.735);
  block(base,m.trim,.774,.086,.768,4.965,.165,.636);
  const slots=91, pitch=4.945/slots;
  // Two finishes, two instanced draws. The cut lengths stay with their
  // own boards as they unfold during the entrance and cast real shadows.
  const fins=[m.honey,m.ash].map((finish,i)=>{
    const boards=new T.InstancedMesh(new T.BoxGeometry(),finish,i?60:31);
    boards.castShadow=boards.receiveShadow=true;
    boards.frustumCulled=false;
    battens.add(boards);
    return boards;
  });
  const drops=[],runs=[],indices=[0,0],board=new T.Object3D();
  // Every fifth bay accepts an LED channel. Leave the oak on both sides
  // standing proud so that the lamps read as recessed when viewed obliquely.
  const lengths=[.731,.487,.316,.744,.498,.323,.796,.531,.354,.799,.529,.35,.789,.564,.304,.75,.512,.34,.761];
  for(let i=0;i<slots;i++){
    const x=.761+(i-45)*pitch, lit=i%5===0;
    const h=lit?lengths[i/5]:0;
    const kind=i%3?1:0;
    runs.push({x,h:1.111-h,mesh:fins[kind],index:indices[kind]++});
    if(!lit)continue;
    const channel=group(lights);
    channel.position.x=x;
    block(channel,m.brass,0,1.123-h/2,1.181,.036,h,.024);
    block(channel,m.white,0,1.123-h/2,1.235,.029,h,.018);
    const halo=surface(channel,m.halo,0,1.1-h/2,1.251,.181,h+.065);
    drops.push({channel,halo,h,x});
  }
  function fold(progress){
    for(const {x,h,mesh,index} of runs){
      const phase=(x+1.72)/4.95;
      const u=Math.min(1,Math.max(0,(progress-.42*phase)/.58));
      const v=u*u*(3-2*u);
      board.scale.set(.041,h*(.05+.95*v),.075);
      board.rotation.y=(1-v)*1.42;
      board.position.set(x,.0125+board.scale.y*.5,1.208+.22*(1-v));
      board.updateMatrix();
      mesh.setMatrixAt(index,board.matrix);
    }
    for(const mesh of fins)mesh.instanceMatrix.needsUpdate=true;
  }
  fold(1);
  for(const y of [.171,.596,1.022]){
    block(base,m.honey,.768,y,1.177,4.94,.041,.012);
    block(battens,m.ash,.768,y,1.19,4.94,.051,.016);
  }
  // Stone returns go down to the floor. The front assembly draws away
  // from its backing without lifting either end through the worktop.
  for(const x of [-1.757,3.279])block(stone,m.marble,x,.56,.843,.064,1.12,.891);
  block(stone,m.marble,.761,1.151,.843,5.103,.064,.891);
  for(let i=0;i<8;i++){
    const x=-1.404+i*.62;
    block(base,m.ash,x,.57,.433,.612,.935,.025);
    block(base,m.brass,x,.966,.405,.282,.011,.033);
  }
  terminal(stone,m,.997,1.188,.828,pi);
  const order=map(256,280,(c,w,h)=>{
    c.fillStyle='#fcf2db';c.fillRect(0,0,w,h);
    c.textAlign='center';c.font='bold 110px Arial';
    ['ORDER','HERE'].forEach((word,i)=>{
      [...word].forEach((char,j)=>{
        c.fillStyle=['#d65e36','#c6a63f','#4e8190','#944233','#313532'][(i+j)%5];
        c.fillText(char,128+(j-(word.length-1)/2)*46,119+i*122,42);
      });
    });
  });
  const card=place(stone,1.326,1.329,.983,-.138);
  block(card,m.pale,0,0,0,.238,.295,.021);
  surface(card,print(order),0,0,.013,.235,.292);
  block(card,m.chrome,0,-.138,0,.251,.013,.087);
  cups(stone,m,-.776,1.187,.815,3);
  for(const x of [-1.488,-1.264]){
    block(stone,m.coffee,x,1.274,.83,.208,.181,.211);
    block(stone,m.steel,x,1.362,.83,.219,.019,.219);
    tube(stone,m.trim,x,1.391,.83,.029,.045);
  }
  const flags=map(512,128,(c,w,h)=>{
    c.fillStyle='#fff6e4';c.fillRect(0,0,w,h);
    c.textAlign='center';c.fillStyle='#201910';c.font='bold 84px Arial';
    for(let i=0;i<5;i++)c.fillText([2,14,6,8,7][i],(i+.5)*w/5,97);
  });
  block(stone,m.pale,.212,1.24,1.062,.525,.113,.109);
  surface(stone,print(flags),.212,1.243,1.119,.519,.112);
  for(let i=0;i<4;i++)block(stone,m.backing,.054+i*.105,1.241,1.122,.004,.116,.005);
  for(let i=0;i<3;i++){
    const x=2.516+i*.097;
    tube(stone,[m.gold,m.red,m.green][i],x,1.267,.83,.04,.167,.035);
    tube(stone,m.porcelain,x,1.369,.83,.025,.048,.009);
  }
  return {fold,drops};
}

function pass(g,m){
  // The service opening is a real void through the partition.
  const wall=(x0,x1,y0,y1)=>{
    const part=block(g,m.plaster,(x0+x1)/2,(y0+y1)/2,-.494,x1-x0,y1-y0,.124);
    // Match the plaster grain around the four edges of the opening.
    part.geometry=part.geometry.clone();
    const {uv,position}=part.geometry.attributes;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,((position.getX(i)+.5)*(x1-x0)+x0+3.454)/6.891,
        ((position.getY(i)+.5)*(y1-y0)+y0)/3.31);
    }
  };
  wall(-3.454,.134,0,3.31);
  wall(1.603,3.437,0,3.31);
  wall(.134,1.603,0,1.138);
  wall(.134,1.603,1.947,3.31);
  for(const x of [.1,1.634])block(g,m.pale,x,1.536,-.489,.074,.928,.199);
  block(g,m.porcelain,.869,1.961,-.499,1.601,.081,.207);
  block(g,m.steel,.87,1.149,-.417,1.571,.061,.412);
  block(g,m.chrome,.869,1.881,-.49,1.492,.143,.119);
  block(g,m.led,.869,1.803,-.479,1.378,.012,.065);
  for(let i=0;i<6;i++)tube(g,m.porcelain,.336,1.194+i*.024,-.337,.102,.022,.124,22);
  // Swing door with rounded sight glass and kick plate.
  block(g,m.pale,-.901,1.12,-.403,1.158,2.24,.08);
  block(g,m.backing,-.901,1.075,-.355,1.02,2.15,.029);
  block(g,m.porcelain,-.901,1.066,-.334,.998,2.132,.018);
  block(g,m.chrome,-.898,.142,-.316,.966,.251,.021);
  block(g,m.chrome,-1.215,2.024,-.302,.238,.068,.059);
  block(g,m.chrome,-1.247,2.098,-.284,.219,.014,.019).rotation.z=.5;
  rounded(g,m.trim,-.659,1.551,-.309,.274,.424,.033,.074);
  rounded(g,m.clear,-.659,1.551,-.288,.218,.365,.023,.049);
  block(g,m.steel,-.533,.966,-.275,.042,.363,.053);
  block(g,m.porcelain,-.927,2.433,-.363,.402,.208,.131);
  block(g,m.exit,-.927,2.433,-.296,.356,.169,.01);
  const sign=map(128,64,c=>{
    c.fillStyle='#167759';c.fillRect(0,0,128,64);
    c.fillStyle='white';c.textAlign='center';c.font='bold 38px Arial';c.fillText('EXIT',64,46);
  });
  surface(g,print(sign),-.928,2.433,-.289,.321,.146);
  // Wall-mounted split system above the water station.
  rounded(g,m.porcelain,-2.511,2.571,-.297,1.151,.374,.277,.077);
  block(g,m.trim,-2.511,2.477,-.148,.98,.046,.014);
  block(g,m.pale,-2.511,2.461,-.137,.987,.02,.035).rotation.x=.18;
  block(g,m.exit,-2.019,2.566,-.151,.025,.013,.014);
}
function bar(g,m){
  cooler(g,m,-2.144,.463,.739,2.092,1,.017);
  spot(g,m,-2.17,.038,1.16,1.332);
  block(g,m.charcoal,-2.994,.469,.553,.831,.937,.76);
  block(g,m.marble,-2.995,.498,.953,.836,.997,.044);
  block(g,m.marble,-3.394,.493,.555,.059,.986,.776);
  block(g,m.marble,-2.997,1.019,.553,.858,.054,.839);
  block(g,m.graphite,-2.994,1.064,.584,.303,.029,.23);
  faucet(g,m,-2.992,1.078,.506);
  cups(g,m,-3.286,1.055,.647,1);
  spot(g,m,-2.954,.648,1.303,1.367);
}
function overhead(rail,signs,m,image){
  // Black suspension rail, adjustable spotlight cylinders and menu brackets.
  for(const x of [-3.346,-1.17,.987,3.325])block(rail,m.graphite,x,3.434,-.45,.071,.249,.075);
  for(const z of [-.434,.489]){
    block(rail,m.charcoal,-.011,3.587,z,6.928,.064,.067);
    for(const x of [-3.348,3.328])block(rail,m.trim,x,3.54,z,.062,.107,.066);
  }
  for(let i=0;i<7;i++){
    const x=-3.319+i*1.107;
    block(rail,m.trim,x,3.581,.026,.048,.055,.924);
    tube(rail,m.graphite,x,3.458,.49,.016,.241);
    const light=place(rail,x,3.319,.49,.263*Math.cos(i));
    light.rotation.x=.228;
    tube(light,m.trim,0,0,0,.072,.16,.055);
    tube(light,m.brass,0,-.078,0,.068,.014);
    tube(light,m.white,0,-.088,0,.058,.01);
  }
  for(const x of [-.71,.828,2.366]){
    block(signs,m.graphite,x,3.204,-.136,.052,.642,.066);
    block(signs,m.trim,x,3.51,-.265,.061,.075,.386);
  }
  block(signs,m.trim,.828,2.952,-.105,4.221,.06,.062);
  const menu=place(signs,.828,2.904,-.028);
  menus(menu,m,image,853.333,[
    [460,187,632,170,474,280,640,273],
    [638,169,824,156,647,272,827,262],
    [831,155,1033,144,835,262,1033,254]
  ],1.521,.867,.102,.013);
}
function kitchen(g,walls,m){
  // The rear wall drops out from the reverse angle.
  surface(walls,m.steel,0,1.364,-2.466,6.836,2.721);
  block(walls,m.chrome,0,2.74,-2.523,6.913,.039,.128);
  for(const x of [-3.428,3.428])block(walls,m.steel,x,1.372,-2.518,.08,2.746,.125);
  const tile=map(512,128,(c,w,h)=>{
    c.fillStyle='#c7bdb1';c.fillRect(0,0,w,h);
    for(let x=0;x<20;x++)for(let y=0;y<6;y++){
      c.fillStyle=(x+3*y)%5?'#e6e1d8':'#dedad2';
      c.fillRect(x*26,y*24,25,23);
    }
  });
  surface(g,mat(0xffffff,{map:tile}),0,.004,-1.452,6.846,2.032).rotation.x=-half;
  block(g,m.chrome,-.072,2.362,-1.996,5.02,.451,.891);
  block(g,m.steel,-.072,2.576,-1.949,5.062,.056,1.012);
  block(g,m.graphite,-.072,2.14,-1.933,4.921,.038,.738);
  for(let i=0;i<42;i++)block(g,m.chrome,-2.436+i*.115,2.12,-1.976,.04,.019,.62).rotation.y=.13;
  block(g,m.white,-.072,2.111,-1.596,4.869,.014,.042);
  for(const [x,w] of [[-2.62,1.428],[-1.272,1.224],[.147,1.567],[1.821,1.741],[2.99,.563]]){
    cabinet(g,m,x,0,-2.013,w,.817);
    spot(g,m,x,-1.966,w*1.71,1.329);
  }
  pan(g,m,-2.674,.895,-2.024,1.046,.551,m.clear);
  faucet(g,m,-2.679,.912,-2.346);
  // Fry baskets, six burner range, saucepans and flat-top grill.
  for(const x of [-1.56,-1.016]){
    block(g,m.steel,x,1.028,-2.016,.489,.282,.713);
    pan(g,m,x,1.166,-2.023,.43,.569,m.coffee);
    block(g,m.trim,x,1.187,-1.579,.038,.036,.447).rotation.x=-.23;
  }
  block(g,m.charcoal,.145,.92,-2.017,1.508,.058,.775);
  for(const x of [-.364,.137,.64])for(const z of [-1.843,-2.186]){
    tube(g,m.trim,x,.975,z,.156,.042);
    for(let j=0;j<3;j++)block(g,m.steel,x,1.008,z,.352,.018,.016).rotation.y=j*pi/3;
  }
  for(const x of [-.364,.629]){
    tube(g,m.chrome,x,1.106,-1.858,.129,.197,.162,28);
    tube(g,m.graphite,x,1.205,-1.858,.159,.011,.159,28);
    tube(g,m.coffee,x,1.211,-1.858,.145,.006,.145,28);
    block(g,m.trim,x,1.154,-1.592,.034,.035,.282).rotation.x=-.158;
  }
  block(g,m.steel,1.8,.927,-2.003,1.701,.072,.746);
  block(g,m.graphite,1.8,.971,-2.003,1.601,.024,.688);
  block(g,m.steel,1.8,1.077,-2.344,1.65,.241,.04);
  for(const x of [.988,2.61])block(g,m.chrome,x,1.061,-2.01,.03,.199,.664);
  for(let i=0;i<15;i++){
    const x=-1.706+.296*i;
    tube(g,m.trim,x,.81,-1.535,.046,.061).rotation.x=half;
    block(g,i<3?m.red:m.pale,x,.82,-1.499,.009,.039,.006).rotation.z=.37;
  }
  // Ingredient pans on the stainless prep table, below the pass.
  block(g,m.steel,.655,.928,-.829,2.291,.069,.527);
  for(const x of [-.406,1.701])for(const z of [-.627,-1.021])tube(g,m.chrome,x,.451,z,.027,.901);
  block(g,m.steel,.65,.209,-.834,2.137,.024,.444);
  for(let i=0;i<8;i++){
    pan(g,m,-.304+i*.271,.965,-.842,.249,.396,[m.gold,m.green,m.pale,m.red,m.coffee][i%5]);
    tube(g,m.steel,-.256+i*.257,.372,-.844,.074,.297);
    tube(g,i%2?m.gold:m.red,-.256+i*.257,.378,-.844,.075,.109);
  }
}
export function assemble(scene,image){
  const m=finishes();
  const floor=group(scene),staff=group(scene),walls=group(scene),divider=group(scene);
  const base=group(scene),slats=group(scene),strips=group(scene),stone=group(scene);
  const rail=group(scene),signs=group(scene);
  plinth(floor,m,true);
  spot(floor,m,.794,1.213,6.139,.821);
  const seating=group(scene);
  dining(seating,m);
  kitchen(staff,walls,m);
  bar(base,m);
  pass(divider,m);
  const {fold,drops}=counter(base,slats,strips,stone,m);
  overhead(rail,signs,m,image);
  for(const g of [floor,seating,staff,walls,divider,base,slats,stone,rail,signs])join(g);
  return {
    parts:{floor,seating,staff,walls,divider,base,slats,strips,stone,rail,signs,fold,drops},
    lights:[[.756,2.22,-1.32],[.694,2.26,1.259]],prepPower:1.62,
    pitch:.165,swing:.34,floorTravel:.495,bounds:[-3.483,3.484,-2.58,1.26,3.628,1.732],
    update(layers,cut){
      // Draw the seating forward on its own strip of floor so the lamps
      // can move out of the channels without crossing a table or seat.
      seating.position.z=.495*layers;
      floor.scale.z=1+.495*layers/5.34;
      floor.position.z=2.63*(floor.scale.z-1);
      slats.position.z=.26*layers;
      strips.position.z=.504*layers;
      stone.position.y=.421*layers;
      rail.position.y=1.73*layers+8.61*cut;
      signs.position.y=1.073*layers+8.61*cut;
      divider.position.y=8.61*cut;
      rail.visible=signs.visible=divider.visible=cut<.98;
    }
  };
}
