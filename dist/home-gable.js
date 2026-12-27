import * as T from './assets/vendor/three-170.js';
import {batch} from './rouge-geometry.js';
import {ease,mix} from './counter-camera.js';

// The opening tilt and roll come from the crane camera. The eyeline follows
// the timber until all four posts are under it, then descends to the porch.
const track=[
  [0,    .263,-.54,152,-.584,9.357,3.999,6.15,9.53,0,0,-.046],
  [.294, .263,-.54,152,-.584,9.357,3.999,6.15,9.53,0,0,-.046],
  [.327, .25,-.51,120,-.568,9.401,3.978,6.81,9.95,.016,.046,-.04],
  [.38, .112,-.285,50,-.486,9.389,3.523,9.02,11.385,.066,.065,-.02],
  [.442,-.309,.021,29,-.257,6.163,2.104,15.489,13.855,.088,.059,0],
  [.526,-.632,.207,23.87,-.029,5.243,1.647,16.648,15.684,.093,.033,0],
  [.59,-.373,.176,22,-.03,4.944,1.135,15.264,15.387,.082,.016,0],
  [.641,-.087,.034,20,0,4.153,.894,13.31,14.022,.082,.022,0],
  [.69,.059,-.102,15.35,0,4.283,1.241,12.88,13.144,.078,.032,0],
  [.744,.227,.029,18.488,0,3.906,.837,13.328,14.62,.078,.017,0],
  [.825,.47,.263,26,0,3.879,.417,13.94,15.64,.044,.018,0],
  [.881,.49,.291,29,0,3.916,.517,12.38,15.422,0,0,0]
];

function buildFinish(r){
  const {box,rod,house,old,entry,roof,finish,supports,finishes:f,mat,renderer}=r;
  const plates=new T.Group(),porch=new T.Group();
  const timber=mat(0x8b572e),flash=mat(0x44494b,.41,.42);
  for(const s of [-1,1]){
    for(const [x,z,d] of [[2.466,2.674,.276],[.749,2.616,.201]]){
      box(plates,flash,s*x,6.562,z,d,.079,d+.053);
      box(plates,flash,s*x,6.397,z+.088,d*.64,.238,.019);
      for(let j=0;j<2;j++)rod(plates,f.gold,s*x,6.34+.117*j,z+.103,.025,.026).rotation.x=Math.PI*.5;
    }
    // Hangers at the beam ends and the porch lights sit on the landing,
    // independently of the roof and the four lines attached to the hook.
    for(let j=0;j<9;j++)box(plates,timber,s*2.674,6.675,.399+j*.382,.084,.164,.063);
    box(porch,f.charcoal,s*2.466,3.756,2.678,.264,5.76,.259);
    box(porch,flash,s*2.466,1.066,2.678,.306,.342,.299);
    for(const h of [1.269,6.262])box(porch,f.slate,s*2.466,h,2.678,.319,.078,.324);
    box(porch,f.charcoal,s*.749,3.75,2.616,.147,5.79,.158);
  }
  batch(T,porch);batch(T,plates);
  r.deck.add(plates,porch);
  const brick=new T.Plane(new T.Vector3(1,0,0),8),paint=new T.Plane(new T.Vector3(-1,0,0),-8);
  renderer.localClippingEnabled=true;
  const clip=(o,plane)=>{
    const m=o.material.clone();
    m.clippingPlanes=[plane];m.clipShadows=true;o.material=m;
  };
  for(const o of [...house.children])if(o.material===f.ashlar){
    const white=o.clone();
    clip(o,brick);clip(white,paint);
    white.material.color.set(0xf3eee4);
    // Retain the courses under the masonry paint.
    white.material.map=null;
    white.material.bumpMap=f.ashlar.map;
    white.material.bumpScale=.006;
    house.add(white);
  }
  for(const g of [old,entry,finish,porch])for(const o of g.children)clip(o,g===old?brick:paint);
  return (clad,show)=>{
    brick.constant=7.358-14.716*clad;paint.constant=-brick.constant;
    old.visible=clad<.999;
    finish.visible=entry.visible=porch.visible=clad>.001;
    plates.visible=supports.visible&&show>.903;
    plates.position.y=-(1-show)*5.64;
  };
}

export function lift(room){
  const {floor,stand,roof,skin,rig,deck,deckShade,supports,sun,fill,hemi,finishes:f}=room;
  floor.visible=stand.visible=false;
  const paint=buildFinish(room);
  // A section through the sheathing briefly exposes the truss. The ridge
  // and slings continue to move together even as the camera crosses it.
  const peel=new T.Plane(new T.Vector3(0,0,-1),5);
  for(const o of skin.children){
    o.material=o.material.clone();
    o.material.clippingPlanes=[peel];
    o.material.clipShadows=true;
  }
  // Faint pools of light beneath the finished soffit.
  const pools=new T.Group();
  const warm=new T.MeshBasicMaterial({color:0xffebca});
  for(const s of [-1,1])for(const x of [.475,1.414,2.362]){
    room.rod(pools,warm,s*x,6.494,3.161,.068,.023);
  }
  batch(T,pools);deck.add(pools);
  const hook=f.cable.color.clone(),shine=new T.Color(0xffc471);
  return {arc:.726,move(state,t){
    const {stage,angle,cut,layers}=state;
    const flying=!!stage&&t<.877;
    const suspended=flying?1-ease(.487,.613,t):layers;
    const cross=flying?1-ease(.331,.516,t):0;
    const free=flying?ease(.611,.67,t):1-layers;
    const clad=flying?ease(.635,.742,t):1-Math.max(cut,layers);
    const lift=2.338*suspended;
    const reveal=ease(.318,.465,t);
    const show=ease(.345,.434,t);
    const x=-.584*cross,z=1.957+.744*cross,y=6.622+lift;
    roof.position.set(x,y,z);
    roof.scale.set(1,1+.291*(1-reveal),1-.264*(1-reveal));
    roof.rotation.y=.067*Math.sin(Math.PI*cross);
    rig.scale.y=1-.228*(1-reveal);
    rig.position.y=8.747*free*free;
    rig.visible=free<.995;
    pools.visible=clad>.998;
    const exposed=ease(.357,.47,t)*(1-ease(.555,.631,t));
    peel.constant=5.68-5.712*exposed;
    f.cable.color.copy(hook).lerp(shine,.67*ease(.291,.377,t)*(1-ease(.53,.652,t)));
    supports.visible=show>.004;
    supports.scale.y=Math.max(.0001,show);
    supports.position.y=.829*(1-show);
    // Expose the timber frame in the open-rafter view. In the lift the
    // sheathing remains on the roof as in the original street footage.
    skin.visible=cut<.997;
    peel.constant-=5.942*cut;
    skin.position.y=0;skin.position.z=0;
    deck.position.y=-2.54*(1-reveal);
    deckShade.position.y=deck.position.y-.36;
    deckShade.scale.set(.801,.741,1);deckShade.material.opacity=.43;
    paint(clad,show);
    sun.position.set(-5.41+10.52*clad,14,9.48);
    sun.intensity=1.963;
    hemi.intensity=1.453+.22*clad;
    fill.intensity=1.087;
    const peak=roof.localToWorld(new T.Vector3(0,1.407,1.731));
    const timber=roof.localToWorld(new T.Vector3(-2.633,.165,1.584));
    const end=[angle,.291-.198*cut+.018*layers,28.5,0,3.91+2.278*layers,.583,
      12.348+4.367*layers,14.627+.663*layers];
    return {track,end,shadow:[suspended,cross,free,clad,reveal,cut,exposed].join('/'),
      exterior:ease(.26,.443,t),ground:[0,-.728,.5,1.336],
      shade:[.731*ease(.31,.437,t)*(1-ease(.604,.757,t)),10.1-18.75*ease(.297,.473,t)+18.8*clad,1-.24*suspended,lift],
      anchors:[peak.toArray(),timber.toArray(),[2.466,5.641+deck.position.y,2.682]]};
  }};
}
