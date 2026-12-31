/* Jimmy John’s, Windsor. The short face carries the register, snacks and
   refrigerator. The taller return continues along the sandwich line. */
import * as T from './assets/vendor/three-170.js';
import { half, group, mat, piece, block, tube, map, surface, join, spot, cabinet } from './counter-kit.js';
import { finish, seed, gradient, place, plinth, terminal, menus, cooler, pan, faucet, cups } from './counter-fittings.js';

function finishes(){
  const m=finish(), rand=seed(96);
  const tile=map(1024,512,(c,w,h)=>{
    c.fillStyle='#9c978c'; c.fillRect(0,0,w,h);
    for(let i=0;i<23;i++)for(let j=0;j<24;j++){
      const x=48*j-(i%2)*24,y=i*23;
      const n=rand()*9;
      c.fillStyle='rgb('+(17+n)+','+(16+n)+','+(18+n)+')';
      c.fillRect(x,y,46.6,21.75);
      c.fillStyle='#ffffff28';c.fillRect(x,y,46,1);
      c.fillStyle='#ffffff12';c.fillRect(x+1,y,1,21);
    }
    for(const x of [146,530,854]){
      const l=c.createRadialGradient(x,270,4,x,270,186);
      l.addColorStop(0,'#f7e8cf30');l.addColorStop(1,'#f7e8cf00');
      c.fillStyle=l;c.fillRect(x-192,0,384,h);
    }
  });
  const lacquer=map(768,192,(c,w,h)=>{
    c.fillStyle=gradient(c,0,h,['#ad0609','#d4080d','#e0100e','#e21711','#c10709']);
    c.fillRect(0,0,w,h);
    c.fillStyle=gradient(c,46,h,['#fc593600','#fc593600','#fc593608','#ffc0931c','#ffffff07','#ff533818']);
    c.fillRect(0,0,w,h);
    for(const x of [106,380,688]){
      const cone=c.createRadialGradient(x,h,0,x,h,156);
      cone.addColorStop(0,'#fff7e3c2');cone.addColorStop(.042,'#ffa57155');cone.addColorStop(1,'#f42a1d00');
      c.fillStyle=cone;c.fillRect(x-164,0,328,h);
    }
  });
  const red=mat(0xffffff,{map:lacquer,roughness:.23,emissiveMap:lacquer,emissive:0xffffff,emissiveIntensity:.12});
  const panel=map(128,256,(c,w,h)=>{
    c.fillStyle=gradient(c,0,h,['#2d2725','#524b44','#4b4642','#413c39','#292725']);
    c.fillRect(0,0,w,h);
    for(let x=0;x<w;x++){
      c.fillStyle=rand()>.5?'#fffef00c':'#00000016';
      c.fillRect(x,rand()*h,.83,h);
    }
  });
  return {...m,lacquer:red,walnut:mat(0xffffff,{map:panel}),tile:mat(0xffffff,{map:tile,roughness:.26})};
}

// Small gusseted packets bow out from the display and fold back at the seams.
function snacks(g,m,x){
  const packet=new T.PlaneGeometry(.163,.205,8,8);
  const p=packet.attributes.position,uv=packet.attributes.uv;
  for(let n=0;n<p.count;n++){
    const u=uv.getX(n), v=uv.getY(n);
    const belly=Math.sin(u*Math.PI)*Math.sin(v*Math.PI);
    p.setXYZ(n,p.getX(n)*(1-.09*belly),p.getY(n),.046*belly+.003*Math.cos(u*8*Math.PI));
  }
  packet.computeVertexNormals();
  const colors=['#df3025','#438e88','#97ac47'];
  for(let j=0;j<3;j++){
    const face=map(96,128,(c,w,h)=>{
      c.fillStyle=gradient(c,w,0,['#1d1d1e','#49433b','#171616']);c.fillRect(0,0,w,h);
      c.fillStyle=colors[j];c.fillRect(0,0,w,22);c.fillRect(0,116,w,12);
      for(const [r,col] of [[32,'#faf7ed'],[29,'#111313'],[22,'#f6f0df'],[19,'#c63020']]){
        c.fillStyle=col;c.beginPath();c.arc(48,61,r,0,Math.PI*2);c.fill();
      }
      c.textAlign='center';c.font='bold 26px Arial';c.fillStyle='white';c.fillText('JJ',48,69);
      c.fillStyle=colors[j];c.fillRect(21,99,54,7);
    });
    const bag=mat(0xffffff,{map:face,roughness:.36});
    const y=.873-.26*j;
    for(let k=-2;k<=2;k++){
      const pack=piece(g,packet,bag,x+k*.186,y,-.027);
      pack.rotation.x=-.28;pack.rotation.z=Math.sin(j+3*k)*.046;
    }
    block(g,m.trim,x,y-.109,-.098,.989,.025,.22);
    block(g,m.graphite,x,y-.078,.016,.994,.051,.023);
    block(g,m.led,x,y+.129,-.022,.947,.009,.009);
  }
}
function register(base,top,m){
  const shop=place(base,-2.836,0,-.245,-half);
  block(shop,m.steel,0,.085,-.507,3.755,.16,.91);
  block(shop,m.charcoal,0,.596,-.645,3.786,.871,.724);
  for(const a of [-1.865,-.828,.828,1.862])block(shop,m.trim,a,.596,-.155,.057,.869,.302);
  for(const x of [-1.35,1.35])snacks(shop,m,x);
  cooler(shop,m,0,.012,1.574,.882,2,.149);
  block(shop,m.screen,0,1.002,.015,.091,.029,.006);
  for(let j=0;j<2;j++)for(let i=0;i<9;i++){
    block(shop,m.trim,(j?-.41:.41),.37+.04*i,-1.012,.47,.019,.014);
  }
  block(shop,m.graphite,-1.357,.594,-1.016,.943,.84,.027);
  for(let j=0;j<3;j++){
    block(shop,m.charcoal,-1.37,.194+j*.266,-1.073,.889,.031,.18);
    cups(shop,m,-1.68,.21+j*.266,-1.076,6);
  }
  block(top,m.stone,-2.33,1.056,-.244,1.125,.062,3.875);
  terminal(top,m,-2.346,1.092,-.583,1.19);
  for(let i=0;i<2;i++){
    const z=.194+i*.237;
    tube(top,m.trim,-2.433,1.101,z,.071,.022);
    tube(top,m.chrome,-2.433,1.192,z,.011,.164);
    block(top,m.porcelain,-2.433,1.263,z,.012,.117,.086);
    block(top,m.red,-2.441,1.263,z,.01,.029,.08);
  }
}
function service(base,top,m){
  // A recessed joint separates the seven dark panels under the glass.
  block(base,m.steel,.265,.088,1.125,6.09,.176,.924);
  block(base,m.charcoal,.266,.552,1.141,6.144,.78,.95);
  block(base,m.trim,.237,.596,1.629,6.18,.87,.033);
  block(base,m.charcoal,.382,1.034,1.445,4.351,.25,.381);
  block(base,m.walnut,-2.307,.601,1.651,1.012,.849,.031);
  for(let i=0;i<6;i++){
    const x=-1.425+i*.73;
    block(base,m.trim,x,.676,1.648,.721,1.03,.053);
    block(base,m.walnut,x,.687,1.679,.668,.984,.015);
    block(base,m.graphite,x-.338,.675,1.686,.017,1.017,.016);
  }
  block(base,m.lacquer,2.951,.594,1.662,.743,.86,.061);
  block(base,m.lacquer,3.335,.594,1.163,.045,.86,1.059);
  block(top,m.stone,2.978,1.052,1.148,.833,.059,1.09);
  block(top,m.stone,.4,1.186,1.481,4.386,.051,.468);
  block(top,m.stone,-1.78,1.108,1.481,.054,.144,.466);
  block(top,m.stone,2.55,1.108,1.481,.054,.144,.466);
  // Sandwich line, with hinged steel covers, pans and a cutting ledge.
  const inside=place(base,.315,0,.728,Math.PI);
  block(inside,m.chrome,0,.539,0,4.158,.849,.374);
  for(let i=0;i<6;i++){
    const x=-1.72+i*.688;
    block(inside,m.graphite,x,.562,.19,.678,.733,.01);
    block(inside,m.steel,x,.562,.2,.666,.721,.015);
    block(inside,m.trim,x,.812,.217,.547,.035,.028);
    block(inside,m.chrome,x,.834,.244,.56,.014,.069);
  }
  block(top,m.steel,.315,.975,.893,4.242,.067,.781);
  block(top,m.porcelain,.315,1.032,.536,4.245,.048,.295);
  for(let i=0;i<13;i++)pan(top,m,-1.584+i*.316,1.009,.888,.299,.356,[m.green,m.red,m.pale,m.gold,m.porcelain][i%5]);
  for(let i=0;i<3;i++){
    const x=-1.07+i*1.4;
    block(top,m.chrome,x,1.137,1.133,1.382,.046,.347).rotation.x=-.81;
    block(top,m.trim,x,1.15,1.082,.345,.021,.036);
  }
  for(let i=0;i<6;i++){
    const x=-1.716+.841*i;
    block(top,m.trim,x,1.233,1.515,.106,.038,.131);
    block(top,m.graphite,x,1.566,1.514,.04,.697,.04);
    block(top,m.steel,x-.017,1.571,1.538,.011,.684,.008);
    if(i<5)surface(top,m.glass,x+.42,1.563,1.519,.808,.668);
  }
  block(top,m.edge,.387,1.9,1.519,4.243,.014,.016);
  for(const x of [-1.716,.807]){
    block(top,m.graphite,x,1.935,1.507,.046,.461,.045);
    const monitor=place(top,x,2.067,1.422,.35);
    block(monitor,m.trim,0,0,0,.452,.285,.048);
    block(monitor,m.graphite,0,0,.036,.251,.141,.03);
    block(monitor,m.screen,0,0,-.026,.413,.254,.007);
  }
  block(top,m.led,.32,1.159,1.703,4.18,.011,.009);
}

function equipment(g,walls,m){
  surface(walls,m.tile,.19,1.476,-2.277,6.22,2.952);
  block(walls,m.charcoal,.19,2.964,-2.324,6.245,.044,.138);
  for(const x of [-2.971,3.353])block(walls,m.charcoal,x,1.48,-2.32,.108,2.959,.14);
  block(walls,m.steel,.192,.081,-2.272,6.17,.155,.094);
  // Freestanding stainless rack with folded tray runners and four casters.
  const rack=place(g,-.63,0,-1.856);
  for(const x of [-.302,.302])for(const z of [-.358,.358]){
    tube(rack,m.trim,x,.062,z,.057,.032).rotation.z=half;
    block(rack,m.chrome,x,.984,z,.029,1.802,.032);
    block(rack,m.steel,x,.134,z,.06,.115,.045);
  }
  for(const x of [-.302,.302]){
    block(rack,m.chrome,x,1.89,0,.033,.034,.753);
    for(let i=0;i<15;i++)block(rack,m.steel,x*.933,.224+i*.109,0,.069,.019,.722);
  }
  for(const i of [1,3,4,5,10,11])block(rack,m.steel,0,.244+i*.109,0,.575,.018,.717);
  spot(g,m,-.63,-1.849,1.339,1.452);
  // Glazed double oven, controls, recessed handles and ventilation slots.
  block(g,m.trim,.626,.091,-1.761,1.131,.166,.921);
  block(g,m.steel,.626,1.104,-1.809,1.21,1.889,.918);
  for(let j=0;j<2;j++){
    const y=.604+j*.864;
    block(g,m.graphite,.535,y,-1.337,.936,.83,.034);
    block(g,m.trim,.535,y,-1.311,.826,.73,.024);
    for(let i=0;i<6;i++)block(g,m.steel,.535,y-.278+i*.101,-1.295,.737,.015,.015);
    surface(g,m.glass,.535,y,-1.271,.789,.738);
    block(g,m.chrome,.139,y,-1.248,.035,.64,.058);
    block(g,m.charcoal,1.121,y,-1.324,.191,.812,.058);
    block(g,m.screen,1.121,y+.257,-1.288,.122,.137,.017);
    for(let i=0;i<3;i++)tube(g,i?m.steel:m.red,1.121,y+.054-i*.116,-1.266,.039,.054).rotation.x=half;
  }
  block(g,m.chrome,.619,2.023,-1.791,1.219,.143,.998);
  for(let i=0;i<16;i++)block(g,m.trim,.203+.055*i,2.017,-1.287,.028,.074,.009);
  cabinet(g,m,2.278,0,-1.845,1.964,.814);
  // Slicer carriage, guard, blade and pivoting arm.
  block(g,m.steel,1.882,.981,-1.77,.757,.176,.572);
  const blade=place(g,1.93,1.353,-1.796,-.36);
  blade.rotation.z=-.31;
  tube(blade,m.steel,0,0,0,.244,.154,.244,40).rotation.x=half;
  tube(blade,m.graphite,0,0,.084,.218,.025,.218,40).rotation.x=half;
  tube(blade,m.chrome,0,0,.106,.209,.028,.209,40).rotation.x=half;
  tube(blade,m.trim,0,0,.146,.052,.068).rotation.x=half;
  block(g,m.steel,1.925,1.202,-1.808,.467,.369,.285);
  block(g,m.chrome,1.713,1.175,-1.57,.423,.025,.331).rotation.z=-.4;
  block(g,m.trim,1.555,1.321,-1.472,.038,.044,.29).rotation.x=-.72;
  pan(g,m,2.788,.893,-1.828,.664,.502,m.blue);
  faucet(g,m,2.76,.913,-2.123);
  block(g,m.chrome,2.283,1.914,-2.072,1.936,.039,.391);
  for(let i=0;i<11;i++){
    const a=1.443+i*.164;
    tube(g,m.steel,a,2.066,-2.083,.068,.247);
    tube(g,m.red,a,2.052,-2.083,.069,.079);
    tube(g,m.pale,a,2.197,-2.083,.072,.015);
  }
  block(g,m.led,2.28,1.888,-1.893,1.77,.012,.014);
  // The hand sink and dispensers live between the till and the rolling rack.
  block(g,m.steel,-1.434,.791,-2.02,.614,.206,.48);
  block(g,m.chrome,-1.434,1.018,-2.226,.618,.33,.046);
  pan(g,m,-1.434,.897,-2,.592,.414,m.graphite);
  faucet(g,m,-1.395,.91,-2.183);
  tube(g,m.chrome,-1.434,.476,-2.105,.045,.463);
  block(g,m.charcoal,-1.47,1.754,-2.122,.435,.38,.246);
  block(g,m.graphite,-1.47,1.752,-1.998,.381,.268,.036);
  block(g,m.white,-1.47,1.496,-2.028,.272,.158,.008);
  block(g,m.porcelain,-1.072,1.417,-2.173,.187,.318,.15);
  block(g,m.trim,-1.072,1.433,-2.091,.033,.121,.011);
  block(g,m.chrome,-1.021,1.126,-2.197,.091,.226,.075);
  tube(g,m.red,-1.009,1.334,-2.114,.059,.136);
  // The side return ends at a passable gap beside pickup.
  surface(walls,m.tile,3.384,1.48,-1.19,2.164,2.957,-half);
  block(walls,m.charcoal,3.444,2.964,-1.2,.139,.044,2.285);
  block(walls,m.charcoal,3.441,1.49,-.085,.123,2.98,.068);
  block(walls,m.steel,3.448,.075,-1.175,.141,.15,2.178);
  spot(g,m,1.56,-1.812,4.69,1.769);
}
function bulkhead(soffit,frame,skin,m,image){
  // Two perpendicular track assemblies meet at a continuous outside corner.
  for(const [x,z,w,turn] of [[.825,1.125,5.05,0],[-2.294,-.248,3.91,-half]]){
    const beam=place(frame,x,0,z,turn);
    const cover=place(skin,x,0,z,turn);
    const underside=place(soffit,x,0,z,turn);
    const depth=turn?1.188:1.165;
    block(underside,m.lacquer,0,2.475,0,w,.063,depth);
    for(const s of [-1,1]){
      block(underside,m.trim,0,2.439,s*.288,w-.083,.016,.041);
      block(underside,m.white,0,2.428,s*.288,w-.099,.008,.023);
      for(const y of [2.59,3.825])block(beam,m.steel,0,y,s*.484,w-.129,.047,.056);
      for(let i=0,n=Math.ceil(w/.427);i<=n;i++){
        const a=-w/2+.096+(w-.192)*i/n;
        block(beam,m.steel,a,3.204,s*.484,.036,1.225,.048);
        block(beam,m.chrome,a,3.208,s*.458,.051,1.187,.009);
        block(beam,m.steel,a,s===1?3.829:2.584,0,.043,.042,1.015);
      }
    }
    // Hollow lacquered cladding lifts clear of the studs in section.
    for(const s of [-1,1]){
      block(cover,m.lacquer,0,3.211,s*(depth/2-.021),w,1.404,.044);
      block(cover,m.lacquer,s*(w/2-.023),3.211,0,.045,1.404,depth-.044);
    }
    block(cover,m.lacquer,0,3.921,0,w,.032,depth);
    block(cover,m.graphite,0,3.943,0,w-.054,.015,depth-.054);
    block(cover,m.red,0,2.528,depth/2+.001,w,.011,.006);
  }
  const signs=place(skin,-2.949,3.238,-.255,-half);
  menus(signs,m,image,720,[
    [328,161,367,143,343,303,382,297],
    [370,141,418,116,386,297,434,291],
    [422,115,485,81,439,290,504,282],
    [489,78,573,35,509,279,593,265]
  ],.791,1.41,.045,.013);
}
// Standalone project pages build synchronously. The homepage can pause
// at the same assembly boundaries when WebGL runs on the UI thread.
export function assemble(scene,image){
  const parts=buildWindsor(scene,image);
  let part=parts.next();
  while(!part.done)part=parts.next();
  return part.value;
}
export function* buildWindsor(scene,image){
  const m=finishes();
  const floor=group(scene),staff=group(scene),walls=group(scene),base=group(scene);
  const work=group(scene),soffit=group(scene),frame=group(scene),skin=group(scene);
  yield;
  plinth(floor,m);
  spot(floor,m,-2.181,-.25,2.18,5.15);
  spot(floor,m,.241,1.462,7.239,1.437);
  yield;
  register(base,work,m);
  yield;
  service(base,work,m);
  yield;
  equipment(staff,walls,m);
  yield;
  bulkhead(soffit,frame,skin,m,image);
  for(const g of [floor,staff,walls,base,work,soffit,frame,skin]){yield;join(g)}
  return {
    parts:{floor,staff,walls,base,work,soffit,frame,skin},
    lights:[[.33,2.25,-.343],[-2.158,2.086,.714]],
    pitch:.113,swing:.48,bounds:[-3.044,3.464,-2.394,1.749,3.956,2.317],
    update(layers,cut){
      work.position.y=.225*layers;
      soffit.position.y=.433*layers+cut*8.61;
      frame.position.y=.772*layers+cut*8.61;
      skin.position.y=2.317*layers+cut*8.61;
      soffit.visible=skin.visible=frame.visible=cut<.98;
    }
  };
}
