// Pita Pit, Uxbridge. The aisle, section and inspection are different camera
// poses around one room. No independent clip, clock or separate exit model.
import * as T from './assets/vendor/three-170.js';
import {buildRoom} from './uxbridge-model.js?v=4';
import {ease,mix,shotAt,fit,project} from './counter-camera.js';
import {lighting} from './uxbridge-light.js?v=1';

// time, eye, point of interest, focal length as a fraction of frame height.
// Opening perspective fitted to brock-approach: maple return, step at the till,
// register, pass and back wall. The entrance is at the positive Z end.
const route=[
  [0,     .856,2.003,5.199, 1.373,2.005,0,   .571],
  [.082,  .856,1.986,5.106, 1.368,1.991,0,   .581],
  [.143,  .861,1.912,4.848, 1.382,1.895,0,   .606],
  [.185,  .837,1.711,4.116, 1.605,1.622,0,   .631],
  [.234,  .769,1.526,2.667, 2.029,1.476,-.58,.663],
  [.276,  .705,1.517,1.634, 3.14,1.693,-.24, .691],
  [.311,  .43,1.657,.981,   3.85,1.822,.076,   .677],
  [.348, -.79,2.042,1.035,  3.097,1.738,.046, .642],
  [.396,-4.37,3.467,2.438,  1.663,1.344,.05, .611],
  [.456,-10.68,6.323,7.39,   .26,1.475,.11,  .768],
  [.517,-10.59,7.63,13.98,   .08,1.342,.46,  1.09],
  [.586,-6.408,8.08,17.616,  .05,1.399,.61,  1.246],
  [.65, -4.91,8.883,17.74,  .023,1.589,.404,1.36],
  [.725,-8.389,9.752,15.21,  .06,1.562,.132,1.384],
  [.79,-11.59,10.905,15.05,    0,1.371,0,    1.418],
  [.875,-12.42,12.115,16.91, 0,1.264,0,     1.494]
];

const axis=new T.Vector3(0,1,0);
const corners=[];
for(const x of [-4.47,4.47])for(const z of [-4.32,4.32])for(const y of [0,1])corners.push([x,y,z]);

function optics(camera,u){
  const eye=new T.Vector3(),aim=new T.Vector3(),probe=new T.Vector3(),end=new T.Vector3();
  const subject=new T.Vector2();
  return function lens(state,wide,drop){
    const {stage,ratio,progress:t,cut,zoom,angle}=state;
    const aspect=stage?stage.width/stage.height:ratio;
    const yaw=angle,turn=Math.max(0,Math.sin(yaw),-Math.cos(yaw));
    const tilt=mix(.497+.12*drop+.26*turn,Math.PI/2-.0001,cut);
    const radius=23.65+drop*2.6+cut*94;
    end.set(0,1.263+drop*.263,drop*.415);
    eye.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt));
    camera.position.copy(end).addScaledVector(eye,radius);
    camera.lookAt(end);
    camera.updateMatrixWorld();
    let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
    for(const [x,y,z] of corners){
      probe.set(x,y?3.2+drop*1.97:-.6-1.43*drop,z+(1-y)*drop*1.18);
      probe.applyMatrix4(camera.matrixWorldInverse);
      const a=-probe.x/probe.z,b=-probe.y/probe.z;
      left=Math.min(a,left);right=Math.max(a,right);
      low=Math.min(b,low);high=Math.max(b,high);
    }
    const span=Math.max((high-low)*.545,(right-left)*.53/ratio)/zoom;
    camera.aspect=ratio;
    camera.fov=Math.atan(span)*360/Math.PI;
    camera.updateProjectionMatrix();
    const p=camera.projectionMatrix.elements;
    const boundX=Math.max(0,(right-left)/(2*span*ratio)-.86);
    const boundY=Math.max(0,(high-low)/(2*span)-.86);
    const panX=T.MathUtils.clamp(state.panX||0,-boundX,boundX);
    const panY=T.MathUtils.clamp(state.panY||0,-boundY,boundY);
    p[8]=(left+right)/(2*span*ratio)-panX;
    p[9]=(low+high)/(2*span)+panY;
    u.inspect.value=0;
    if(!stage)return {panX,panY};
    fit(camera,stage,t);
    if(t>=.871)return {panX,panY};
    const [x,y,z,ax,ay,az,f]=shotAt(route,t);
    const dock=ease(.755,.871,t);
    const {photoHeight,anchorX,anchorY}=stage;
    const tall=1-ease(.64,1.46,aspect);
    const h=Math.max(photoHeight,aspect*.75),w=h*4/3;
    const ox=(w/aspect-1)*(.5-anchorX);
    const oy=(h-photoHeight)*(.5-anchorY)+(photoHeight-1)*.5;
    const push=mix(1,.853,ease(.035,.191,t));
    u.crop.value.set(push*aspect/w,push/h,.5-ox*aspect/w*push,.5-oy/h*push);
    u.photoHeight.value=photoHeight;
    const inside=1-ease(.123,.26,t);
    const exit=ease(.378,.491,t);
    const frameWidth=mix(1.388,1.016,tall);
    const scale=mix(1,h,inside)*mix(1,Math.min(1,aspect/frameWidth),wide)*
      (1+tall*.115*exit);
    const target=ease(.167,.287,t)*(1-ease(.336,.404,t));
    const biasX=(ox+.021*w/aspect)*inside+wide*(1-tall)*.094-tall*target*.101;
    const completed=ease(.596,.691,t)*(1-ease(.768,.855,t));
    const biasY=(oy+.114*h)*inside+wide*(.032+.033*tall)-completed*.021;
    u.centre.value.set(.5+biasX,.5+biasY);
    eye.set(x,y,z);
    aim.set(ax,ay,az);
    // Keep the camera on the open sides of the two tall service walls.
    const arc=Math.tanh(stage.orbit*.81)*.669*ease(.36,.48,t)*(1-ease(.649,.789,t));
    if(arc)eye.sub(aim).applyAxisAngle(axis,arc).add(aim);
    camera.position.copy(eye.lerp(camera.position,dock));
    camera.lookAt(aim.lerp(end,dock));
    camera.updateMatrixWorld();
    p[0]=mix(2*f*scale/aspect,p[0],dock);
    p[5]=mix(2*f*scale,p[5],dock);
    p[8]=mix(-2*biasX,p[8],dock);
    p[9]=mix(-2*biasY,p[9],dock);

    let anchors;
    if(t>=.405&&t<=.701){
      const points=[
        new T.Vector3(3.648,2.721+drop*2.04,.158),
        new T.Vector3(.127,1.095+drop*1.272,1.18),
        new T.Vector3(1.94,-.115-drop*1.43,3.49+drop*1.18)
      ];
      u.subject.value.copy(points[stage.inspect]);
      u.inspect.value=stage.strength;
      anchors=project(camera,stage,points,subject);
    }
    return {panX,panY,anchors};
  };
}

function assembly(room){
  const g=room.groups;
  let previous='';
  g.layout.visible=g.bones.visible=false;
  for(const shell of [g.canopy,g.glazingWall])shell.traverse(o=>{o.castShadow=false;});
  const rig=g.ceiling.children.filter(child=>child.isInstancedMesh);
  // A low splayed key brings out the bevels. Keep lighting fixed in the room
  // when the camera orbits, including during a backwards seek.
  room.light.intensity=1.76;
  room.bounce.intensity=.73;
  return function pose(t,angle,cut,drop,live){
    const inside=live&&t<.374;
    g.canopy.visible=g.glazingWall.visible=inside;
    if(inside){
      g.canopy.position.y=5.1*ease(.244,.367,t);
      g.glazingWall.position.x=-6.1*ease(.244,.374,t);
    }
    g.base.position.set(0,-1.43*drop,1.18*drop);
    g.risers.visible=drop>.01;
    g.risers.position.copy(g.base.position);
    g.patch.visible=drop<.982;
    g.patch.position.set(0,-drop*1.93,1.18*drop);
    g.steel.visible=drop>.04;
    g.steel.position.y=-.64*drop;
    g.floor.position.y=-.64*drop;
    g.dining.position.y=drop*.224;
    g.divider.position.y=.692*drop;
    g.cap.position.y=1.272*drop;
    g.cabinets.position.y=.65*drop;
    g.display.position.y=1.221*drop;
    g.rear.position.y=g.serviceWall.position.y=1.44*drop;
    g.rear.visible=live||Math.cos(angle)>-.03;
    g.serviceWall.visible=live||Math.sin(angle)<.03;
    // The left rail clears the rising lens before it crosses the dining area.
    const lift=live?1.56*ease(.302,.384,t)*(1-ease(.4,.53,t)):0;
    for(const rail of rig)rail.position.y=lift;
    g.ceiling.position.y=2.04*drop+cut*5;
    g.ceiling.visible=cut<.27;
    const shadowKey=[drop,g.rear.visible,g.serviceWall.visible,g.ceiling.visible].join('/');
    if(previous!==shadowKey)room.renderer.shadowMap.needsUpdate=true;
    previous=shadowKey;
  };
}

export async function createAisle(canvas,image,onLoss,cinematic,setup){
  canvas.addEventListener('webglcontextlost',onLoss,{once:true});
  const room=await buildRoom(canvas,{cinematic:true,pause:setup.pause});
  const {scene,renderer}=room;
  renderer.setClearColor(0,0);
  const camera=new T.PerspectiveCamera(40,1,.047,200);
  const fx=lighting(room,cinematic?image:null);
  const pose=assembly(room),lens=optics(camera,fx.u);
  if(setup.prime)await setup.prime(renderer,scene,camera);
  function draw(state){
    const {width,height,angle,layers,cut,stage,progress:t}=state;
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    const live=!!stage&&t<.871;
    const wide=ease(.293,.46,t);
    const drop=live?ease(.334,.505,t)*(1-ease(.583,.736,t)):layers;
    pose(t,angle,cut,drop,live);
    const result=lens(state,wide,drop);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    fx.update(camera,stage,t,drop);
    renderer.render(scene,camera);
    return {...result,progress:t};
  }
  draw.dispose=()=>{
    canvas.removeEventListener('webglcontextlost',onLoss);
    const resources=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh)resources.add(o);
      if(o.geometry)resources.add(o.geometry);
      if(o.shadow)resources.add(o.shadow);
      if(o.material){
        resources.add(o.material);
        for(const v of Object.values(o.material))if(v?.isTexture)resources.add(v);
      }
    });
    if(fx.u.photo)resources.add(fx.u.photo.value);
    for(const r of resources){
      if(r.isTexture&&r!==fx.u.photo?.value)r.image?.close?.();
      r.dispose();
    }
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return draw;
}
