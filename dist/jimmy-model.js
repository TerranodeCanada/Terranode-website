
import * as T from './assets/vendor/three-170.js';
import { assemble } from './counter-windsor.js';
// The photographs establish the equipment, finishes and arrangement.
// Relative proportions and the opening assemblies are interpretive.
export function counter(canvas,image){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,5,-5,.1,65);
 const model=assemble(scene,image),p=model.parts;
 const ambient=new T.HemisphereLight(0xfffbf8,0xd8d5cf,1.66);
 const sun=new T.DirectionalLight(0xffedda,1.956);
 sun.position.set(-5.4,8.6,5.2);sun.castShadow=true;
 sun.shadow.mapSize.set(1536,1536);
 Object.assign(sun.shadow.camera,{left:-6,right:6,top:8,bottom:-5,near:.5,far:27});
 sun.shadow.normalBias=.012;sun.shadow.bias=-.00017;
 const fill=new T.DirectionalLight(0xd5e5ff,.78);fill.position.set(4.5,5,-5);
 scene.add(ambient,sun,fill);
 const sizes=new Map(Object.values(p).map(g=>[g,new T.Box3().setFromObject(g)]));
 const vec=()=>new T.Vector3();
 function frame({angle,tilt,focus,zoom=1,lift=0}){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const ratio=Math.min(2,devicePixelRatio,2450/Math.max(w,h));
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)}
  const inside=focus==='prep';
  p.walls.visible=!inside;
  p.soffit.visible=p.frame.visible=p.skin.visible=!inside;
  p.skin.position.y=2.42*lift;
  camera.position.set(23*Math.sin(angle)*Math.cos(tilt),23*Math.sin(tilt),23*Math.cos(angle)*Math.cos(tilt));
  camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
  const bounds=new T.Box3();
  for(const [g,size] of sizes)if(g.visible)bounds.union(size.clone().translate(g.position).applyMatrix4(camera.matrixWorldInverse));
  const size=bounds.getSize(vec()),center=bounds.getCenter(vec()),a=w/h;
  const half=Math.max(size.x/a,size.y)*.536/zoom;
  camera.left=center.x-half*a;camera.right=center.x+half*a;camera.top=center.y+half;camera.bottom=center.y-half;
  camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
 return frame
}
