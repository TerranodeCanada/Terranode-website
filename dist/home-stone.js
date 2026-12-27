import * as T from './assets/vendor/three-170.js';
import {ease,mix} from './counter-camera.js';
import {batch} from './rouge-geometry.js';

// Follow the four seats to the hob. Dip to the leading edge of the slab
// before rising over it, keeping the range aligned with the far end.
const track=[
  [0,   -.363,.051,5.09, .104,1.477,-.16, 4.68,3.2,   0,0],
  [.099,-.373,.033,5.02, .196,1.44,-.18, 5.266,3.1,   0,0],
  [.173,-.322,.062,4.64, .083,1.354,-.264,4.596,2.61,  0,0],
  [.236,-.163,.164,3.54,-.156,1.107,-.267,2.72,1.92, .014,.013],
  [.286,-.055,.245,2.687,-.219,.998,-.181,1.814,1.55,.049,.025],
  [.33, -.16,.296,3.03,-.223,1.039,.412,1.938,1.64, .094,.02],
  [.379,-.635,.154,4.21,-.22,1.249,.64,2.552,3.672,.103,.058],
  [.438,-1.078,.278,6.22,-.163,1.39,.476,6.127,7.361,.114,.047],
  [.503,-.985,.476,8.44,-.188,1.198,.297,7.997,9.275,.105,.029],
  [.59,-.625,.603,10.87,-.104,1.14,.071,8.798,9.749,.101,.038],
  [.657,-.383,.562,12.37,-.077,1.082,.072,8.168,8.846,.093,.026],
  [.738,-.544,.445,13.948,0,1.084,.093,8.284,8.665,.087,.026],
  [.802,-.744,.511,16.98,0,1.183,.068,7.532,8.492,.055,.026],
  [.881,-.8,.532,19.52,0,1.155,.08,6.75,8.1,0,0]
];

function fittings(room){
  const {scene,group,box,cyl,plane,mat,texture,finishes:f}=room;
  const ceiling=group(),view=group(),lamp=group();
  const ceramic=mat(0xf7efdf);
  const bulb=new T.MeshBasicMaterial({color:0xfff7dc});
  const light=new T.MeshBasicMaterial({color:0xffd696});
  box(ceiling,ceramic,0,2.804,.55,5.62,.11,7.16);
  for(const x of [-2.281,2.29])box(ceiling,f.trim,x,2.681,.198,.292,.143,6.25);
  for(const x of [-1.651,1.194]){
    for(let j=0;j<5;j++){
      const z=-1.73+1.15*j;
      cyl(ceiling,f.inox,x,2.738,z,.093,.024);
      cyl(ceiling,bulb,x,2.72,z,.068,.018);
    }
  }
  for(const z of [-.92,.833])cyl(ceiling,ceramic,-.24,2.718,z,.145,.035);
  // A translucent diffuser sits between the cabinet box and the slab.
  box(lamp,f.brass,-.24,.902,.41,1.214,.023,3.253);
  box(lamp,light,-.24,.921,.41,1.19,.019,3.229);
  for(let i=0;i<14;i++)box(lamp,bulb,-.24,.934,-1.054+.224*i,1.131,.009,.008);
  for(const x of [-.841,.364])box(lamp,f.brass,x,.935,.41,.018,.024,3.262);
  // Looking out of the twin sash openings. A soft canopy lets window
  // light play across the tiles while the interior is still enclosed.
  const canopy=texture(960,540,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    ['#b6d3da','#e4eee0','#c1ceac','#69765a','#917f5d'].forEach((s,i)=>grad.addColorStop(i/4,s));
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    let seed=171;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let j=0;j<1550;j++){
      const x=rand()*w,y=rand()*h*.81;
      if(.47+Math.sin(x*.017)*.19<y/h)continue;
      c.fillStyle=['#426e4b51','#365b4877','#93ac4c88','#d5d58077','#ffeab199'][j%5];
      c.beginPath();c.arc(x,y,2+rand()*16,0,Math.PI*2);c.fill();
    }
    c.fillStyle='#e8e3db';c.fillRect(0,305,w,22);
    c.fillStyle='#4a5855';c.fillRect(0,343,w,19);
    for(let x=0;x<w;x+=86)c.fillRect(x,350,8,190);
  });
  const vista=f.vista=mat(0xffffff,{map:canopy});
  const q=plane(view,vista,-2.681,1.367,0,6.67,2.87);
  q.rotation.y=Math.PI/2;
  // The end reflection, hob rim and edge return move with the top.
  const rim=group();
  for(const s of [-1,1]){
    box(rim,f.brass,-.24,.899,.41+1.688*s,1.337,.011,.011);
    box(rim,f.inox,-.24+.664*s,.937,.41,.008,.056,3.391);
  }
  for(const [x,z] of [[-.144,-.111],[.158,-.111],[-.144,.274],[.158,.274]]){
    const q=new T.Mesh(new T.TorusGeometry(.091,.00184,4,48),f.steel);
    q.position.set(x,.993,z);q.rotation.x=-Math.PI/2;rim.add(q);
  }
  for(const g of [lamp,ceiling,rim])batch(T,g);
  // The tiered fruit stand, the bottle pair and the mixer sit on the
  // actual rear counter and stay on it when the room opens.
  const shelf=group(),cherry=mat(0xad3522),apricot=mat(0xeaa039);
  const fruit=new T.SphereGeometry(.048,14,9);
  cyl(shelf,f.brass,-1.548,1.108,-2.443,.008,.361);
  for(const j of [0,1]){
    cyl(shelf,f.brass,-1.548,1.01+.142*j,-2.443,.147-.039*j,.017);
    for(let k=0;k<7-j*2;k++){
      const a=6.28318*k/(7-j*2);
      const sphere=new T.Mesh(fruit,k%3?apricot:cherry);
      sphere.position.set(-1.548+(.094-.03*j)*Math.sin(a),1.061+.142*j,-2.443+(.094-.03*j)*Math.cos(a));
      shelf.add(sphere);
    }
  }
  for(let i=0;i<2;i++){
    const x=.682+i*.092;
    cyl(shelf,i?f.brass:f.glass,x,1.045,-2.501,.04,.202);
    cyl(shelf,f.brass,x,1.188,-2.501,.016,.081);
  }
  cyl(shelf,f.steel,-.987,1.084,-2.527,.112,.149);
  cyl(shelf,f.inox,-.987,1.16,-2.527,.121,.015);
  box(shelf,f.steel,-.987,1.133,-2.618,.103,.354,.105);
  box(shelf,f.inox,-.987,1.297,-2.544,.116,.072,.261);
  for(const [x,w] of [[-1.662,1.702],[1.017,1.32]]){
    box(shelf,f.trim,x,2.607,-2.39,w,.083,.134);
    box(shelf,f.trim,x,2.677,-2.39,w,.051,.18);
    box(shelf,bulb,x,1.517,-2.454,w,.009,.021);
    box(shelf,f.inox,x,1.061,-2.8,w,.001,.025);
  }
  batch(T,shelf);room.back.add(shelf);
  for(const o of shelf.children)o.castShadow=o.receiveShadow=true;
  // Contact glow over the diffuser. Keep the pool attached to the light
  // tray as the worktop lifts away from the cabinets.
  const shine=texture(132,284,(c,w,h)=>{
    const pixels=c.createImageData(w,h);
    for(let i=0;i<pixels.data.length;i+=4){
      const x=Math.abs((i/4%w)/w-.5),y=Math.abs(Math.floor(i/4/w)/h-.5);
      pixels.data.set([255,190,87,228*Math.exp(-3.03*(Math.pow(2*x,5)+Math.pow(2*y,9)))],i);
    }
    c.putImageData(pixels,0,0);
  });
  const glow=new T.MeshBasicMaterial({map:shine,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  plane(lamp,glow,-.24,.946,.41,2.417,4.49,true);
  return {ceiling,view,lamp,light,rim,glow};
}

export function stone(room){
  const {floor,back,side,west,island,cafe,worktop,section,finishes:f,sky,sun,lamps,fill}=room;
  const {ceiling,view,lamp,light,rim,glow}=fittings(room);
  section.visible=false;
  return {arc:.477,move(state,t){
    const {angle,cut,layers,stage}=state;
    const flying=!!stage&&t<.877;
    const raised=flying?ease(.293,.476,t)*(1-ease(.592,.722,t)):layers;
    const open=flying?ease(.274,.401,t)*(1-ease(.563,.715,t)):0;
    const slab=1.109*raised,tray=.411*raised;
    const out=ease(.268,.353,t);
    const lit=flying ? .21+.79*ease(.124,.286,t):1;
    const inside=flying&&t<.345;
    ceiling.visible=view.visible=inside;
    ceiling.position.y=3.05*out;
    view.position.x=-5.44*out;
    worktop.position.y=rim.position.y=slab;
    lamp.visible=raised>.032;
    lamp.position.y=tray;
    glow.opacity=.83*lit*raised;
    light.color.setRGB(1,.722+.16*lit,.38);
    island.visible=true;
    const roomShown=cut<.997;
    floor.visible=roomShown;
    floor.position.y=-.469*open-cut*4.48;
    west.visible=roomShown&&(inside||(!flying&&Math.sin(angle)>.098));
    west.position.x=-4.93*out*(1-ease(.352,.714,t))-cut*4;
    back.visible=roomShown&&(flying||Math.cos(angle)>-.043);
    side.visible=roomShown&&(flying||Math.sin(angle)<.105);
    cafe.visible=roomShown&&(flying||Math.sin(angle)<.282);
    back.position.z=-.653*open-cut*6;
    side.position.x=cafe.position.x=.872*open+cut*6;
    f.pane.emissiveIntensity=.144+.533*lit;
    f.crystal.emissiveIntensity=.77*lit;
    f.lit.emissiveIntensity=1.48*lit;
    sky.intensity=1.215+.134*lit;
    sun.intensity=1.168+.282*lit;
    fill.intensity=.713;
    lamps.forEach((l,i)=>{l.intensity=(i===3 ? .163:.56)*lit;l.position.y=i===3?1.123+tray:1.34;});
    const tilt=.492+.117*cut+.04*layers;
    const end=[angle,tilt,18-.93*cut,-.18*cut,1.007-.407*cut+.041*layers,.12+.26*cut,
      mix(7.348,3.891,cut)+.555*layers,mix(8.674,4.708,cut)+.39*layers];
    return {track,end,shadow:[raised,open,cut,west.visible,side.visible,back.visible,cafe.visible].join('/'),
      shade:[.872*ease(.274,.424,t)*(1-ease(.57,.73,t)),3.45-4.21*ease(.265,.432,t)+4.98*ease(.501,.706,t),lit,slab],
      ground:[0,-.894,0,.694],exterior:ease(.28,.421,t),
      anchors:[[-.197,1.551,-2.762+back.position.z],[-.66,.973+slab,.944],[-.778,.919+tray,-.796]]};
  }};
}
