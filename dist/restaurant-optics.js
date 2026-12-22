// A single orbit describes every frame. The first and last lens use the
// same centre crop as the site photographs, including in portrait.
import * as T from './assets/vendor/three-170.js';
import {ease,mix,shotAt} from './counter-camera.js';
export {ease,mix,shotAt};
export const plate=(canvas,camera,v)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight,a=w/h;
  const {x=0,y,z=0,yaw,pitch,range,focus=0,aspect=1.5,zoom=1,inspection=false}=v;
  const narrow=(w<820||a<1.25)&&a<1.63;
  const factor=inspection?Math.max(1,1.215/a):mix(1,narrow?Math.max(1.41,1.115/a):Math.max(1,1.56/a),focus);
  const height=v.height*factor/zoom*mix(Math.min(1,aspect/a),1,focus);
  camera.aspect=a;
  camera.fov=360/Math.PI*Math.atan(height/(2*range));
  camera.updateProjectionMatrix();
  camera.position.set(x+Math.sin(yaw)*Math.cos(pitch)*range,y+Math.sin(pitch)*range,z+Math.cos(yaw)*Math.cos(pitch)*range);
  camera.lookAt(x,y,z);
  const j=camera.projectionMatrix.elements;
  j[8]=inspection||narrow?0:-.276*focus;
  j[9]=inspection?-.024:(narrow?-.285:-.087)*focus+(v.offset||0)*(1-focus);
  camera.updateMatrixWorld();
  return (x,y,z)=>{
    const p=new T.Vector3(x,y,z).project(camera);
    return [w*(p.x+1)/2,h*(1-p.y)/2];
  };
};
export function path(track,t,aspect=1.5){
  const [x,y,z,yaw,pitch,range,height,offset=0]=shotAt(track,t);
  const focus=ease(.132,.267,t)*(1-ease(.77,.926,t));
  return {x,y,z,yaw,pitch,range,height,aspect,offset,focus,t};
}
export function resize(canvas,renderer){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return false;
  const ratio=Math.min(2,devicePixelRatio,2060/w,1410/h);
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  }
  return true;
}
export function shorten(part,n,axis='y'){
  part.visible=n>.004;
  part.scale[axis]=Math.max(.001,n);
}
export function shadow(scene,renderer,y,range){
  const plane=new T.Mesh(new T.PlaneGeometry(72,72),new T.ShadowMaterial({opacity:.213,color:0x3a2a19}));
  plane.position.y=y;plane.receiveShadow=true;plane.rotation.x=-Math.PI/2;
  scene.add(plane);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const sun=new T.DirectionalLight(0xfff0d8,2.13);
  sun.position.set(-4,10,5);
  Object.assign(sun.shadow.camera,{top:range,bottom:-range,left:-range,right:range,near:.1,far:30});
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  sun.shadow.bias=-.00023;sun.shadow.normalBias=.014;
  scene.add(sun);
  const sky=new T.HemisphereLight(0xfff9ef,0xf9ebdf,1.75);
  const edge=new T.DirectionalLight(0xd4e8ff,.74);edge.position.set(3,5,-7);
  scene.add(sky,edge);
  let key;
  return (state,focus)=>{
    sky.intensity=mix(2.42,1.75,focus);sun.intensity=mix(1.1,2.13,focus);
    if(key!==state){renderer.shadowMap.needsUpdate=true;key=state}
  };
}
export async function prints(names){
  const loader=new T.TextureLoader(),out={};
  await Promise.all(names.map(async k=>{
    const tex=await loader.loadAsync(new URL('assets/stories/jv-print-'+k+'.webp',import.meta.url).href);
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=4;
    out[k]=new T.MeshBasicMaterial({map:tex});
  }));
  return out;
}

// Bring the enclosing walls and deck back into the cutaway along one edge.
// Both passes use the live camera. Only the brief changeover draws twice.
export function enclosure(renderer,v,paint){
 if(v.inspection)return paint(false);
 const seal=1-ease(.122,.186,v.t)+ease(.832,.911,v.t);
 const width=renderer.domElement.clientWidth;
 const portion=Math.round(seal*width);
 if(portion===width)return paint(true);
 paint(false);
 if(portion<1)return;
 renderer.setScissor(0,0,portion,renderer.domElement.clientHeight);
 renderer.setScissorTest(true);
 try{paint(true)}finally{renderer.setScissorTest(false)}
}
