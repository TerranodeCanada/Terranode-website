// The same lens, materials and geometry carry each home from photograph to
// working study. The worker samples the scroll position, never a second clock.
import * as T from './assets/vendor/three-170.js';
import {ease,mix,fit,project,shotAt} from './counter-camera.js';
import {daylight} from './home-light.js?v=2';

const point=()=>new T.Vector3();
const constrain=(n,d)=>Math.max(-d,Math.min(d,n||0));
const surface=(w,h)=>typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');

// Positions are specified in each project’s coordinates. A frame gives the
// target, distance and visible height at the target. Width protects the
// subject on narrow screens, independently of lens perspective.
function dolly(camera,story,light,kind){
  const aim=point(),offset=point(),dock=point(),examine=new T.Vector2();
  return function shoot(state,pose){
    const {progress:t,ratio,stage,zoom}=state;
    const {end,track,anchors}=pose;
    const aspect=stage?stage.width/stage.height:ratio;
    const tall=1-ease(.63,1.44,aspect);
    const entering=!!stage&&t<.877;
    const park=entering?ease(.758,.877,t):1;
    const [yaw,pitch,r,x,y,z,sy,sx]=end;
    const limit=Math.max(0,zoom-1);
    const panX=constrain(state.panX,limit),panY=constrain(state.panY,limit);
    const span=Math.max(sy,sx/ratio)/zoom;
    camera.aspect=ratio;
    camera.fov=360/Math.PI*Math.atan(span*.5/r);
    camera.updateProjectionMatrix();
    const m=camera.projectionMatrix.elements;
    m[8]=-panX;m[9]=-panY;
    if(stage)fit(camera,stage,t);
    aim.set(x,y,z);
    let a=yaw,b=pitch,d=r,roll=0;
    const u=light.u;
    u.focus.value=0;
    if(entering){
      const [turn,tilt,dist,cx,cy,cz,h,w,tx,ty,bank=0]=shotAt(track,t);
      const orbit=Math.tanh(stage.orbit*.74)*story.arc*ease(.35,.465,t)*(1-ease(.62,.739,t));
      a=mix(turn+orbit,yaw,park);
      b=mix(tilt,pitch,park);
      // Use reciprocal distance through a perspective-to-plan transition.
      d=1/mix(1/dist,1/r,park);
      roll=bank*(1-park);
      aim.lerp(dock.set(cx,cy,cz),1-park);
      let centreX=tx*(1-tall),centreY=ty+.036*tall;
      let field=Math.max(h,w/aspect);
      if(kind!=='alai'){
        // Project from the same cover rectangle as the opening photo.
        const start=1-ease(.109,.239,t);
        const ph=mix(1,stage.photoHeight,start);
        const pw=mix(1,stage.photoWidth||1,1-ease(.012,.087,t));
        const ah=Math.max(ph,aspect*pw/1.5);
        const aw=ah*1.5/aspect;
        const push=1+.107*ease(.012,.173,t);
        const ox=(aw-pw)*(.5-stage.anchorX)+(pw-1)*.5;
        const oy=(ah-ph)*(stage.anchorY-.5)+(1-ph)*.5;
        u.crop.value.set(1/(aw*push),1/(ah*push),.5-ox/aw,.5+oy/ah);
        u.photoSize.value.set(pw,ph);
        centreX+=ox*push*start;
        centreY+=(oy*push-.036*tall)*start;
        field=mix(field,h/(ah*push),start);
      }else if(stage.gable){
        const [scale,px,py]=stage.gable;
        const match=1-ease(.306,.438,t);
        field=mix(field,1/(28.66*scale),match);
        centreX=mix(centreX,px-.5,match);
        centreY=mix(centreY,.5-py,match);
      }
      u.centre.value.set(.5+centreX,.5+centreY);
      m[0]=mix(2*dist/(field*aspect),m[0],park);
      m[5]=mix(2*dist/field,m[5],park);
      m[8]=mix(-2*centreX,m[8],park);
      m[9]=mix(-2*centreY,m[9],park);
    }
    offset.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
    camera.position.copy(aim).addScaledVector(offset,d);
    camera.lookAt(aim);
    if(roll)camera.rotateZ(roll);
    camera.updateMatrixWorld();
    let markers;
    if(entering&&t>=.402&&t<=.705&&anchors){
      const pins=anchors.map(p=>new T.Vector3(...p));
      u.subject.value.copy(pins[stage.inspect]);
      u.focus.value=stage.strength;
      markers=project(camera,stage,pins,examine);
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return {panX,panY,anchors:markers,progress:t};
  };
}

export async function createHome(canvas,image,onLoss,kind,cinematic,setup){
  let room,gl,scene,story,fx;
  canvas.addEventListener('webglcontextlost',onLoss,{once:true});
  const plate={surface,take:r=>r,attach(renderer,world){
    gl=renderer;scene=world;gl.setClearColor(0,0);
    gl.shadowMap.autoUpdate=false;
  }};
  function dispose(){
    canvas.removeEventListener('webglcontextlost',onLoss);
    if(!gl)return;
    const resources=new Set();
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.shadow)resources.add(o.shadow);
      if(o.isInstancedMesh)resources.add(o);
      for(const m of [o.material].flat())if(m){
        resources.add(m);
        for(const value of Object.values(m))if(value?.isTexture)resources.add(value);
      }
    });
    if(fx?.u.photo)resources.add(fx.u.photo.value);
    if(room?.source){resources.add(room.source);room.source.image?.close?.()}
    resources.forEach(r=>r.dispose());
    gl.dispose();gl.forceContextLoss();gl=null;
  }
  try{
    if(kind==='royal'){
      // Fetch the slab and the lossless render of its procedural backing
      // in parallel with the geometry. The original generator is the fallback.
      const bitmap=file=>fetch(new URL('assets/rooms/'+file+'.webp',import.meta.url))
        .then(r=>r.ok?r.blob():Promise.reject()).then(b=>createImageBitmap(b)).catch(()=>null);
      const [{buildKitchen},{stone},veins,image]=await Promise.all([
        import('./royal-rouge-model.js?v=4'),import('./home-stone.js?v=1'),
        bitmap('royal-veins'),bitmap('stone-2400')
      ]);
      try{room=await setup.assemble(buildKitchen(T,canvas,{...plate,veins}))}finally{veins?.close()}
      if(setup.pause)await setup.pause();
      if(image){
        room.source=new T.Texture(image);
        room.source.flipY=false;
        room.source.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy());
        room.source.needsUpdate=true;
      }
      story=stone(room);
    }else if(kind==='alai'){
      const [{buildLift},{lift}]=await Promise.all([import('./alai-lift.js?v=4'),import('./home-gable.js?v=1')]);
      room=await setup.assemble(buildLift(canvas,false,plate));
      story=lift(room);
    }else{
      const [{buildHouse},{garden}]=await Promise.all([import('./bluegrass-house.js?v=4'),import('./home-garden.js?v=1')]);
      room=await setup.assemble(buildHouse(canvas,{plate}));
      story=garden(room);
    }
    if(setup.pause)await setup.pause();
    fx=daylight(room,kind,cinematic?image:null);
  }catch(e){dispose();throw e}
  const camera=new T.PerspectiveCamera(45,1,.034,650);
  if(setup.prime)await setup.prime(gl,scene,camera);
  const shoot=dolly(camera,story,fx,kind);
  let previous;
  const draw=state=>{
    const {width,height,progress,stage}=state;
    if(canvas.width!==width||canvas.height!==height)gl.setSize(width,height,false);
    const t=stage?progress:1;
    // Warm the 3D scene once. While fully covered by the Alai footage,
    // leave the GPU free for the video decoder, even on a rapid scrub.
    if(kind==='alai'&&stage?.gable&&t<.235&&previous!==undefined)return {progress:t,panX:0,panY:0};
    const pose=story.move(state,t);
    gl.shadowMap.needsUpdate=previous!==pose.shadow;
    previous=pose.shadow;
    const result=shoot(state,pose);
    fx.update(camera,stage,t,pose);
    gl.render(scene,camera);
    return result;
  };
  draw.dispose=dispose;
  return draw;
}
