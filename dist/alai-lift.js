// Alai Node I, a study of the atrium and its projecting roof.
// Relative proportions from photographs, not construction or rigging data.
import * as T from './assets/vendor/three-170.js';
import {batch} from './rouge-geometry.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
const mix=(a,b,n)=>a+(b-a)*n;
const ramp=(n,a,b)=>ease((n-a)/(b-a));
const precedingStop=(arr,t)=>arr.map((b,i)=>i===0||t<b[0]?null:b).filter(Boolean).at(-1)||arr[0];

// Standalone project pages build synchronously. The homepage can pause
// at the same assembly boundaries when WebGL runs on the UI thread.
export function makeLift(canvas,flight,plate){
  const parts=buildLift(canvas,flight,plate);
  let part=parts.next();
  while(!part.done)part=parts.next();
  return part.value;
}
export function* buildLift(canvas,flight=false,plate){
  const R=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:!plate,powerPreference:plate?'high-performance':'default'});
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-10,10,10,-10,.1,120);
  plate?.attach(R,scene);
  yield;
  const group=()=>new T.Group();
  const house=group(),old=group(),entry=group(),porch=group(),roof=group(),rig=group(),stand=group(),supports=group(),finish=group(),rafters=group(),skin=group(),deck=group();
  const mat=(color,roughness=.76,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const brick=mat(0x994d38),limestone=mat(0xc4b29a),cut=mat(0x897a69),base=mat(0x61594f),snow=mat(0xfff4dc),charcoal=mat(0x263036),black=mat(0x1c2427),mica=mat(0xb8b4aa),slate=mat(0x495960),tin=mat(0x6b7273,.46,.45),cable=mat(0x36393b,.42,.3),gold=mat(0xf4b033,.35,.4);
  const cedar=mat(0xcd884a), spruce=mat(0xffcc85),raw=mat(0xe9a864),pine=mat(0xb47137), amber=mat(0x9c562b),sky=mat(0x809da2,.25,.23),glass=mat(0x385560,.24,.26),bright=mat(0x547785,.24,.28);
  let seed=1927;
  function paint(w,h,fn){
    const c=plate?.surface?.(w,h)||document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d');fn(ctx,w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(R.capabilities.getMaxAnisotropy(),8);return map;
  }
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const masonry=paint(1536,960,(c,w,h)=>{
    c.fillStyle='#c2ae93';c.fillRect(0,0,w,h);
    for(let j=0;j<60;j++)for(let i=-1;i<31;i++){
      const x=i*51.2+(j%2)*25.6,y=j*16;
      c.fillStyle=['#984c3a','#98493d','#a45a41','#874236','#924638','#9f4f39','#b06448'][Math.floor(random()*7)];
      c.fillRect(x,y,50,14.65);c.fillStyle='#4a231655';c.fillRect(x,y+14,49,1.2);
    }
  });
  const timber=paint(1024,128,(c,w,h)=>{
    c.fillStyle='#f2be80';c.fillRect(0,0,w,h);
    for(let j=0;j<190;j++){
      let x=random()*w,y=random()*h;c.beginPath();c.strokeStyle=j%2?'#a764292d':'#ffe4b435';
      c.moveTo(x,y);c.bezierCurveTo(x+60,y+1,x+110,y-3,x+random()*650,y);c.stroke();
    }
  });
  const wood=mat(0xffefdd);wood.map=timber;
  const ashlar=mat(0xffffff);ashlar.map=masonry;
  const cube=new T.BoxGeometry(),unit=new T.CylinderGeometry(1,1,1,14);
  function mesh(g,m,geo,x,y,z){
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o;
  }
  function box(g,m,x,y,z,w,h,d,roll=0){
    const o=mesh(g,m,cube,x,y,z);o.scale.set(w,h,d);o.rotation.z=roll;return o;
  }
  function rod(g,m,x,y,z,r,h){
    const o=mesh(g,m,unit,x,y,z);o.scale.set(r,h,r);return o;
  }
  function bar(g,m,a,b,w,d=w){
    const mid=a.clone().lerp(b,.5),o=box(g,m,mid.x,mid.y,mid.z,w,a.distanceTo(b),d);
    o.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());return o;
  }
  function tri(g,m,x,y,z,width,h,depth){
    const s=new T.Shape();s.moveTo(-width/2,0);s.lineTo(0,h);s.lineTo(width/2,0);s.closePath();
    return mesh(g,m,new T.ExtrudeGeometry(s,{depth,bevelEnabled:false}),x,y,z);
  }
  // The fragment ends on either side of the original three-light bay.
  box(house,base,0,-.18,-.1,11.38,.29,6.25);
  box(house,limestone,0,.005,-.1,11.35,.12,6.24);
  box(house,cut,0,.405,-1.51,10.92,.69,2.76);
  box(house,ashlar,0,3.57,-1.48,10.88,5.67,2.8);
  box(house,ashlar,0,3.55,-.08,4.64,5.66,.43);
  for(const d of [-1,1]){
    box(house,slate,d*3.84,6.456,-1.44,3.49,.18,3.58);
    box(house,snow,d*3.84,6.334,-1.39,3.49,.09,3.66);
    box(house,limestone,d*3.84,6.222,-1.26,3.4,.12,3.18);
    for(let j=0;j<=8;j++)box(house,tin,d*(2.27+.38*j),6.566,-1.44,.023,.04,3.56);
  }
  function pane(g,x,y,z,w,h,door=false,fr=snow,tint=glass){
    box(g,black,x,y,z,w+.11,h+.145,.075);
    box(g,fr,x,y,z+.031,w+.055,h+.102,.098);
    box(g,tint,x,y,z+.092,w-.116,h-.077,.032);
    for(const d of [-1,1]){
      box(g,fr,x+d*(w/2-.034),y,z+.107,.043,h,.039);
      box(g,fr,x,y+d*(h/2-.02),z+.11,w,.049,.04);
    }
    box(g,limestone,x,y-h*.5-.075,z+.06,w+.21,.087,.21);
    if(h>2.6||w>1.49)box(g,fr,x,y,z+.119,w,.05,.045);
    if(w>1.49)box(g,fr,x,y,z+.121,.05,h,.045);
    if(door){
      box(g,fr,x,y-h*.42,z+.11,w,.34,.078);
      rod(g,gold,x+w*.365,y-.06,z+.179,.026,.32);
    }
    for(let j=0;j<2;j++)box(g,sky,x-w*.18+j*.119,y+h*.26,z+.114,.013,w*(.34-j*.11),.009,-.78);
  }
  for(const [x,w] of [[-1.486,.91],[0,1.29],[1.486,.91]]){
    pane(house,x,4.60,.139,w,3.04,false,snow,x?glass:bright);
    pane(old,x,x?1.893:2.125,.14,w,x?2.114:1.65,Boolean(x));
    if(x)pane(entry,x,2.125,.14,w,1.65,false,charcoal,bright);
    else{
      pane(entry,-.49,1.893,.14,.328,2.114,false,charcoal,sky);
      pane(entry,.227,1.893,.14,.973,2.114,true,charcoal);
    }
  }
  yield;
  // Bay at the left and paired openings on the right, as seen from the garden.
  for(const y of [2.22,4.98])pane(house,3.699,y,-.073,1.66,1.35,false,snow,bright);
  box(house,snow,-3.945,3.51,.052,2.03,5.56,.326);
  for(const x of [-4.578,-3.958,-3.338])for(const y of [2.31,4.99])pane(house,x,y,.206,.539,2.36,false,snow,sky);
  for(const d of [-1,1]){
    box(house,cut,d*2.23,1.91,.157,.045,2.23,.04);
    box(house,black,d*2.279,2.78,.284,.088,.278,.099);
    rod(house,gold,d*2.279,2.8,.37,.047,.203);
  }
  tri(house,glass,0,6.369,.04,4.57,.933,.107);
  for(let i=-3;i<=3;i++){
    let h=.9-.224*Math.abs(i);box(house,tin,i*.553,6.372+h/2,.157,.038,h,.042);
  }
  const ga=Math.atan2(.935,2.325);
  for(const d of [-1,1]){
    box(house,bright,d*1.162,6.872,-1.457,2.505,.069,3.243,-d*ga);
    for(let i=0;i<6;i++)box(house,tin,d*1.162,6.913,.155-i*.629,2.54,.055,.055,-d*ga);
    box(house,charcoal,d*2.325,6.4,-1.46,.097,.11,3.29);
  }
  box(house,tin,0,7.376,-1.457,.081,.076,3.28);
  box(porch,cut,0,.402,1.603,5.58,.72,2.741);
  box(porch,limestone,0,.751,1.603,5.68,.154,2.898);
  for(let j=0;j<4;j++){
    const h=.761-j*.189;
    box(porch,cut,0,h/2,3.124+j*.285,5.61,h,.311);
    box(porch,snow,0,h-.013,3.124+j*.285,5.653,.063,.339);
  }
  for(let j=-3;j<=3;j++)box(porch,cut,j*.762,.829,1.548,.009,.009,2.78);
  yield;
  // Roof fits around the existing ridge. The air gap is visible below the new gable.
  const span=3.023,rise=1.225,angle=Math.atan2(rise,span),slope=Math.hypot(span,rise);
  for(const d of [-1,1]){
    box(rafters,pine,d*2.61,.05,0,.18,.22,3.24);
    box(rafters,cedar,d*2.714,.113,0,.068,.21,3.24);
    for(let i=0;i<=8;i++){
      const z=-1.55+i*.39;
      box(rafters,i%2?raw:spruce,d*span/2,.25+rise/2,z,slope,.158,.087,-d*angle);
      if(i%2===0)bar(rafters,cedar,v(0,.15,z),v(d*1.45,.86,z),.072,.072);
    }
    box(skin,wood,d*span/2,.362+rise/2,.019,slope+.14,.066,3.43,-d*angle);
    box(rafters,wood,d*3.052,.205,.023,.094,.266,3.45);
    box(rafters,raw,d*span/2,.286+rise/2,1.729,slope+.18,.22,.115,-d*angle);
    box(finish,charcoal,d*span/2,.44+rise/2,.03,slope+.33,.119,3.56,-d*angle);
    box(finish,black,d*3.119,.215,.03,.139,.36,3.58);
    box(finish,slate,d*span/2,.342+rise/2,1.824,slope+.36,.245,.105,-d*angle);
    for(let i=0;i<=8;i++)box(finish,slate,d*span/2,.515+rise/2,-1.7+i*.428,slope+.275,.034,.023,-d*angle);
    box(supports,charcoal,d*2.466,3.706,2.674,.181,5.755,.181);
    box(supports,cut,d*2.466,.927,2.674,.252,.198,.252);
    box(supports,raw,d*.749,3.706,2.616,.106,5.755,.108);
    box(stand,cut,d*1.835,-.107,0,.206,.19,3.02);
  }
  box(rafters,wood,0,1.432,0,.139,.264,3.4);
  for(let i=0;i<9;i++)box(rafters,i%2?spruce:raw,0,.124,-1.534+.384*i,5.626,.13,.09);
  for(let j=-4;j<=4;j++){
    const h=1.274-Math.abs(j)*.234;
    box(rafters,pine,.557*j,h*.5+.184,1.622,.085,h,.1);
  }
  for(const d of [-1,1])box(rafters,wood,0,.047,d*1.584,5.64,.24,.12);
  tri(skin,cedar,0,.161,1.679,5.952,1.248,.034);
  tri(finish,snow,0,.174,1.731,6.067,1.335,.047);
  for(let i=0;i<12;i++)box(finish,mica,0,.202+i*.1,1.785,5.94-i*.458,.011,.012);
  box(finish,charcoal,0,.073,1.79,6.38,.299,.14);
  box(finish,charcoal,0,-.061,.01,6.17,.095,3.42);
  for(let i=0;i<6;i++)rod(finish,snow, -2.4+i*.96,-.112,1.227,.069,.016);
  // Four lines, a hook and a short block move with the single timber frame.
  for(const d of [-1,1])for(const k of [-1,1]){
    bar(rig,cable,v(2.679*d,.49,1.285*k),v(d*.037,3.615,k*.036),.025,.025);
    box(rig,gold,d*2.679,.486,k*1.285,.12,.14,.127);
  }
  mesh(rig,gold,new T.TorusGeometry(.142,.041,9,28,5.30),0,3.746,0).rotation.z=2.15;
  rod(rig,cable,0,4.008,0,.059,.361);
  box(rig,gold,0,4.229,0,.319,.422,.222);
  for(const y of [4.141,4.3])box(rig,black,0,y,.118,.308,.053,.016,-.26);
  for(const d of [-1,1])rod(rig,cable,d*.068,9.415,0,.016,9.991);
  for(const g of [house,old,entry,porch,stand,supports,rafters,skin,finish,rig]){
    yield;
    batch(T,g);g.children.forEach(o=>{o.castShadow=true;o.receiveShadow=true});
  }
  deck.add(house,old,entry,porch,supports);roof.add(rafters,skin,rig,finish);
  scene.add(deck,stand,roof);
  const bg=paint(384,384,(c,w,h)=>{
    const q=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    q.addColorStop(0,'#071518b5');q.addColorStop(.6,'#07151880');q.addColorStop(1,'#07151800');c.fillStyle=q;c.fillRect(0,0,w,h);
  });
  const shadow=(w,h)=>{const o=mesh(scene,new T.MeshBasicMaterial({map:bg,transparent:true,depthWrite:false}),new T.PlaneGeometry(w,h),0,-.36,.3);o.rotation.x=-Math.PI*.5;return o};
  const deckShade=shadow(18,12);const floor=shadow(10,6.8);
  const hemi=new T.HemisphereLight(0xfff9ef,0xe8e0d0,1.62);
  const key=new T.DirectionalLight(0xffe7c9,2.04);key.position.set(-6,15,9);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{near:1,far:43,left:-11,right:11,top:14,bottom:-9});
  key.shadow.bias=-.00055;key.shadow.normalBias=.025;
  const rim=new T.DirectionalLight(0xe4f2ff,1.38);rim.position.set(6,9,-7);
  scene.add(key,hemi,rim);
  if(plate?.take)return plate.take({
    scene,renderer:R,house,old,entry,porch,stand,supports,rafters,skin,finish,rig,roof,deck,floor,
    deckShade,hemi,sun:key,fill:rim,finishes:{sky,glass,bright,slate,charcoal,ashlar,wood,raw,gold,cable,tin,snow},
    box,bar,rod,mat,tri
  });
  // Match the front bargeboard to the hold frame in the street camera, then
  // pull back to an axonometric view. The manual study keeps its own camera.
  if(flight){
    stand.visible=false;
    floor.visible=false;
    // Reveal the new openings, white masonry and fascia with one travelling cut.
    R.localClippingEnabled=true;
    const fixed=new T.Plane(v(1,0,0),8), newWork=new T.Plane(v(-1,0,0),-8);
    function clip(part,plane){
      const m=part.material.clone();
      m.clippingPlanes=[plane];m.clipShadows=true;part.material=m;
    }
    for(const item of [...house.children]){
      if(item.material!==ashlar)continue;
      const pale=item.clone();
      clip(item,fixed);clip(pale,newWork);
      pale.material.map=null;pale.material.color.set(0xf2eadc);
      house.add(pale);
    }
    for(const g of [old,entry,finish])for(const item of g.children)clip(item,g===old?fixed:newWork);
    // Camera fit from the three points of the fascia, the four feet and
    // the upper window corners in the November photograph (510 x 680).
    const lens=new T.PerspectiveCamera(45,1,.05,1100);
    const building=group();scene.add(building);building.add(deck);
    building.scale.set(1,1.3,.735);
    building.position.y=.83*(1-1.3);
    roof.scale.z=.735;
    const topOfPosts=6.622*1.3+building.position.y;
    const steel=new T.Color(0xd1b38a),dark=new T.Color(0x36393b);
    const hint=group();scene.add(hint);
    const rule=mat(0xf1c18f);
    rule.emissive.set(0xa15c32);
    // A narrow drafting line marks the travelling finish plane on the façade.
    rod(hint,rule,0,4.18,.265,.017,6.67);
    const materials=new Set();
    for(const group of [house,old,entry,porch,supports]){
      for(const piece of group.children){
        const source=piece.material;
        piece.material=source.clone();
        piece.material.clippingPlanes=source.clippingPlanes;
        piece.material.transparent=true;
        materials.add(piece.material);
      }
    }
    const inner=v(0,0,0);

    let oldW=0,oldH=0;
    return (t,w,h,pixels,px,py)=>{
      if(!w||!h)return;
      if(w!==oldW||h!==oldH){
        oldW=w;oldH=h;
        R.setPixelRatio(Math.min(devicePixelRatio||1,1.65,1360/w,1360/h));
        R.setSize(w,h,false);
      }
      const pull=ramp(t,.367,.528), across=ramp(t,.389,.537),lower=ramp(t,.525,.633),
        unhook=ramp(t,.632,.684),clad=ramp(t,.661,.754),turn=ramp(t,.54,.781),
        detail=ramp(t,.711,.792);
      const yaw=mix(.263+.47*pull-.88*turn,-.1207,detail);
      const pitch=mix(-.54+.805*pull-.113*turn,-.4499,detail);
      const roll=mix(.046*(1-pull),-.0226,detail);
      const x=-.54*(1-across),y=topOfPosts+2.61*(1-lower),z=(1.957+.56*(1-across))*.735;
      roof.position.set(x,y,z);
      roof.scale.y=1+.38*(1-pull);
      // The hook clears the ridge before the cable leaves the frame.
      rig.scale.y=mix(.735,1,pull);
      cable.color.copy(dark).lerp(steel,ramp(t,.336,.412));
      rig.position.y=unhook*6.4;
      rig.visible=unhook<.999;
      hint.visible=clad>.08&&clad<.92;
      hint.position.x=14*clad-7;
      supports.visible=t>.546;
      supports.position.y=.831*(1-ramp(t,.548,.62));
      supports.scale.y=Math.max(.0001,ramp(t,.548,.62));
      fixed.constant=7-14*clad;newWork.constant=-fixed.constant;
      old.visible=clad<1;finish.visible=entry.visible=clad>0;
      deck.visible=deckShade.visible=t>.355;
      for(const m of materials)m.opacity=ramp(t,.355,.415);

      const extent=Math.max(18.64,14.63*h/w);
      const end=Math.max(12.9,14*h/w);
      const frame=mix(extent,end,ramp(t,.575,.711));
      const fit=Math.max(w/510,h/680), push=1+.13*(1-ramp(t,.76,.892));
      const photoY=.5+(.5-.14)*(680*fit/h-1)*push;
      const span=mix(mix(h/(28.66*pixels),frame,pull),h*5.4263/(264.441*fit*push),detail);
      const ox=mix(px/w,.5,pull),oy=mix(mix(py/h,.5,pull),photoY,detail)+.295*detail*(1-detail);
      inner.set(x,y+.35*roof.scale.y,z+1.76*roof.scale.z);
      const focus=v(-.17*(1-lower),7.32-2.34*ramp(t,.562,.713),.53);
      inner.lerp(focus,pull).lerp(v(.2728,3.2597,1.45),detail);
      // Move from an almost parallel projection to the low garden viewpoint.
      const distance=1/mix(1/450,1/5.4263,detail);
      lens.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(inner);
      lens.lookAt(inner);lens.rotateZ(-roll);
      lens.aspect=w/h;lens.near=Math.max(.3,distance-18);lens.far=distance+23;
      lens.fov=360/Math.PI*Math.atan(span/(2*distance));
      lens.updateProjectionMatrix();
      lens.projectionMatrix.elements[8]=1-2*ox;
      lens.projectionMatrix.elements[9]=2*oy-1;
      lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
      key.position.set(-6+11*clad,15,9);
      key.intensity=1.68+.38*pull;
      hemi.intensity=1.44+.14*pull;
      R.render(scene,lens);
    };
  }
  let w=0,h=0;
  const table=[
    [0,0,3.6,0,11.4],[.19,-1.72,3.31,1.65,13.56],[.42,-1.5,4.85,1.41,14.39],
    [.56,-.57,5.76,.98,15.66],[.695,0,5.88,.74,15.8],[.83,0,4.69,.61,12.58],[1,0,3.94,.52,11.9]
  ];
  // Drawing is demand-driven. A stationary model never spins or consumes a frame loop.
  return function draw(t=.57,yaw=.52,pitch=.275,zoom=1,open=false){
    const width=plate?.width||canvas.clientWidth,height=plate?.height||canvas.clientHeight;if(!width||!height)return;
    if(!plate && (width!==w||height!==h)){w=width;h=height;R.setPixelRatio(Math.min(2,1800/w,devicePixelRatio||1));R.setSize(w,h,false)}
    const a=precedingStop(table,t),b=table[Math.min(table.length-1,table.indexOf(a)+1)],u=a===b?0:ease((t-a[0])/(b[0]-a[0]));
    const p=i=>mix(a[i],b[i],u),aspect=width/height;
    const isNarrow=aspect<1.19;
    const scale=Math.max(p(4)*(isNarrow?1.265:1.034), (15.32+4.17*ramp(t,.04,.18)*(1-ramp(t,.38,.61)))/aspect)/zoom;
    camera.left=-scale*aspect/2;camera.right=-camera.left;camera.bottom=-scale/2;camera.top=scale/2;
    const target=v(p(1)+.48,p(2)+.18,p(3));
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(40).add(target);
    camera.lookAt(target);camera.updateProjectionMatrix();
    const up=ramp(t,.22,.49),cross=ramp(t,.31,.67),down=ramp(t,.67,.83);
    const x=-4.26*(1-cross),z=1.957+4.11*(1-cross),y=.238+up*8.722-down*2.338;
    stand.position.set(-4.26,.215,6.067);stand.visible=t>=.1&&t<.39;
    roof.visible=t>=.1;roof.position.set(x,y,z);
    floor.position.set(x,-.342,z);floor.visible=roof.visible&&t<.69;floor.material.opacity=1-.67*up;
    rig.visible=t>=.15&&t<.85;
    rig.position.y=t>.826?ramp(t,.826,.85)*1.2:0;
    porch.visible=t>=.066;supports.visible=t>=.822;
    old.visible=t<.909;entry.visible=!old.visible;
    finish.visible=t>=.931&&!open;skin.visible=!open;rafters.visible=true;
    ashlar.map=t>=.9?null:masonry;ashlar.needsUpdate=ashlar.userData.white!==(t>=.9);ashlar.userData.white=t>=.9;
    R.render(scene,camera);
  };
}
