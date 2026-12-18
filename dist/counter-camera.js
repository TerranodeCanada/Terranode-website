/* Shared film optics. Playback, direct scrolling and reverse seeks all
   evaluate the camera from scratch at the requested time. */
import * as T from './assets/vendor/three-170.js';
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
function ease(a,b,t){
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}

const vertex=`
  varying vec2 screenUV;
  void main(){
    screenUV=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

function plate(scene,uniforms,fragmentShader,order){
  const surface=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader,depthWrite:false,depthTest:false,
    transparent:true
  }));
  surface.frustumCulled=false;
  surface.renderOrder=order;
  scene.add(surface);
  return surface;
}


function shotAt(track,t){
  const i=track.findIndex(row=>row[0]>=t);
  if(i<1)return (i===0?track[0]:track.at(-1)).slice(1);
  const a=track[i-1],b=track[i];
  const left=track[i-2]||a,right=track[i+1]||b;
  const gap=b[0]-a[0], u=(t-a[0])/gap;
  return a.slice(1).map((v,k)=>{
    const j=k+1;
    const m0=gap*(b[j]-left[j])/(b[0]-left[0]);
    const m1=gap*(right[j]-v)/(right[0]-a[0]);
    return mix(v,b[j],u*u*(3-2*u))+u*(1-u)*((1-u)*m0-u*m1);
  });
}

function fit(camera,stage,t){
  const {width:w,height:h,viewWidth,viewHeight}=stage;
  const portrait=1-ease(.62,1.42,w/h);
  const p=camera.projectionMatrix.elements;
  // Project the normal inspection view into its place on the full canvas.
  const magnify=1+mix(.43,.092,portrait)*(1-ease(.852,.995,t));
  p[0]*=viewWidth/w*magnify;
  p[5]*=viewHeight/h*magnify;
  p[8]*=viewWidth/w*magnify;
  p[9]*=viewHeight/h*magnify;
  return p;
}

// Zoom around the actual selected point rather than the model origin.
// Project pins after magnification so they stay on the moving assemblies.
function project(camera,stage,anchors,examine){
  const {inspect,strength}=stage;
  if(strength>0){
    const point=anchors[inspect];
    examine.set(point.y,strength);
    const loc=point.clone().project(camera);
    const wide=ease(.78,1.37,stage.width/stage.height);
    const zoom=1+mix(.62,.86,wide)*strength;
    const p=camera.projectionMatrix.elements;
    p[0]*=zoom;p[5]*=zoom;
    p[8]=(loc.x+p[8])*zoom-mix(loc.x,.38*wide,strength);
    p[9]=(loc.y+p[9])*zoom-mix(loc.y,.24-.16*wide,strength);
  }
  return anchors.map(point=>{
    point.project(camera);
    return [(1+point.x)*.5,(1-point.y)*.5];
  });
}

export { ease, mix, vertex, plate, shotAt, fit, project };
