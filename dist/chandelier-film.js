/* The Etobicoke project entrance keeps the chandelier and the counter in one
   render pass. Album source _Z7A8806.jpg supplies the room and a native-resolution
   detail at (2520,400), 1440 × 1440. Its projection stays registered to the glass. */
import * as T from './assets/vendor/three-170.js';
import { createFilm as createCounterFilm } from './etobicoke-film.js?v=1';
import { ease, mix, plate, shotAt } from './counter-camera.js';

const lamp = { x:.535, y:.276, height:.14, worldHeight:1.1, z:12, yWorld:4.25 };
const path = [
  [0,    0,4.25,25,       0,4.25,12],
  [.08,  0,4.25,24.5,     0,4.25,12],
  [.22,  0,4.25,21.4,     0,4.25,12],
  [.34,  0,4.25,19.05,    0,4.25,12],
  [.43, .6,3.66,16.8,     0,3.95,10.2],
  [.54, 2.6,2.95,13.9,   .12,2.8,3.2],
  [.66, 4.1,4.1,13.6,    .12,2.2,.1],
  [.81, .9,4.3,15.1,     0,2.03,0],
  [1, -6.4,3.84,14.3,    0,1.899,.01]
];
const assembly = [[0,.18],[.28,.225],[.43,.32],[.58,.44],[.76,.63],[.9,.81],[1,1]];

// The glass stays in its original photograph while the camera begins to
// travel. Project its full-resolution detail onto the fixture's plane, so the
// handoff preserves every bead and brass edge at the same screen coordinates.
const crystalMask=`
  float glassMask(vec2 uv, vec3 color) {
    float radius=.07;
    radius=mix(radius,.115,smoothstep(.31,.395,uv.y));
    radius=mix(radius,.16,smoothstep(.395,.47,uv.y));
    radius=mix(radius,.205,smoothstep(.47,.575,uv.y));
    radius=mix(radius,.177,smoothstep(.575,.62,uv.y));
    radius=mix(radius,.105,smoothstep(.62,.667,uv.y));
    radius=mix(radius,.015,smoothstep(.667,.69,uv.y));
    float body=(1.-smoothstep(radius-.004,radius+.008,abs(uv.x-.479167)))
      *smoothstep(.25,.275,uv.y)*(1.-smoothstep(.68,.696,uv.y));
    float chain=(1.-smoothstep(.003,.008,abs(uv.x-.479167)))
      *smoothstep(.045,.075,uv.y)*(1.-smoothstep(.26,.29,uv.y));
    float brightness=max(color.r,max(color.g,color.b));
    float warmth=smoothstep(.02,.12,color.r-color.b);
    float alpha=smoothstep(.05,.24,brightness)*mix(warmth,1.,smoothstep(.24,.53,brightness));
    return max(body,chain)*alpha;
  }
`;
function chandelier(scene,uniforms) {
  const span=lamp.worldHeight/lamp.height;
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 photographUV;
      void main(){photographUV=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D detail;varying vec2 photographUV;
      ${crystalMask}
      void main(){vec3 color=texture2D(detail,photographUV).rgb;gl_FragColor=vec4(color,glassMask(photographUV,color));}`
  });
  const fixture=new T.Mesh(new T.PlaneGeometry(span*.36,span*.36),material);
  fixture.position.set((.54-lamp.x)*1.5*span,lamp.yWorld+(lamp.y-.28)*span,lamp.z);
  fixture.renderOrder=3;
  scene.add(fixture);
  return fixture;
}

const photographShader=`
  uniform sampler2D room, detail;
  uniform vec4 crop;
  uniform float position;
  varying vec2 screenUV;
  ${crystalMask}
  void main() {
    vec2 uv=vec2(screenUV.x,1.-screenUV.y)*crop.xy+crop.zw;
    vec2 detailUV=(uv-vec2(.42,.1))/vec2(.24,.36);
    vec2 margin=min(detailUV,1.-detailUV);
    float sharp=smoothstep(0.,.035,min(margin.x,margin.y));
    vec3 color=mix(texture2D(room,clamp(uv,0.,1.)).rgb,
                   texture2D(detail,clamp(detailUV,0.,1.)).rgb,sharp);
    // The room darkens around the fixture before its glass becomes spatial.
    // Both copies of the chandelier share the same centre and angular size.
    float fixture=glassMask(detailUV,color);
    float roomFade=1.-smoothstep(.17,.325,position);
    float glassFade=1.-smoothstep(.29,.382,position);
    float alpha=mix(roomFade,glassFade,fixture);
    color*=mix(.68,1.,fixture+(1.-fixture)*roomFade);
    gl_FragColor=vec4(color,alpha);
  }`;

export function createFilm(scene,parts,image,renderer) {
  const counter=createCounterFilm(scene,parts,image,renderer);
  const uniforms={room:{value:null},detail:{value:null},crop:{value:new T.Vector4(1,1,0,0)},position:{value:0}};
  const fixture=chandelier(scene,uniforms);
  const photograph=plate(scene,uniforms,photographShader,12);
  const eye=new T.Vector3(),aim=new T.Vector3();
  const finalEye=new T.Vector3(),finalRotation=new T.Quaternion(),finalProjection=new T.Matrix4();
  const bitmaps=[];
  async function texture(file,uniform) {
    const response=await fetch(new URL('assets/stories/'+file,import.meta.url));
    if(!response.ok)throw new Error('Walkthrough photograph could not load');
    const bitmap=await createImageBitmap(await response.blob());
    bitmaps.push(bitmap);
    const texture=new T.Texture(bitmap);
    texture.flipY=false;texture.needsUpdate=true;
    texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    renderer.initTexture(texture);
    uniform.value=texture;
  }
  return {
    async prepare(camera) {
      const results=await Promise.allSettled([
        texture('raju-chandelier-flight.webp',uniforms.room),
        texture('raju-chandelier-detail.webp',uniforms.detail)
      ]);
      const failure=results.find(result=>result.status==='rejected');
      if(failure)throw failure.reason;
      await counter.prepare(camera);
    },
    pose(camera,stage,t) {
      finalEye.copy(camera.position);finalRotation.copy(camera.quaternion);
      finalProjection.copy(camera.projectionMatrix);
      const nativeTime=shotAt(assembly,t)[0];
      const moved=counter.pose(camera,stage,nativeTime);
      photograph.visible=!!stage && t<.383;
      fixture.visible=!!stage && t<.64;
      if(!stage)return moved;
      const {width,height}=stage,aspect=width/height;
      const ph=Math.max(1,aspect/1.5),pw=ph*1.5/aspect;
      const [x,y,z,ax,ay,az]=shotAt(path,t);
      const settle=ease(.75,1,t);
      eye.set(x,y,z);aim.set(ax,ay,az);
      camera.position.copy(eye);
      camera.lookAt(aim);
      camera.position.lerp(finalEye,settle);
      camera.quaternion.slerp(finalRotation,settle);
      camera.updateMatrixWorld();
      const centre=ease(0,.31,t);
      const fx=mix((1-pw)*.5+pw*lamp.x,.5,centre);
      const fy=mix((1-ph)*.5+ph*lamp.y,mix(.43,.5,ease(.34,.55,t)),centre);
      const nearFocal=2*13*lamp.height/lamp.worldHeight*ph;
      const focal=mix(nearFocal,2.7*Math.min(1,aspect/1.15),ease(.33,.62,t));
      camera.fov=Math.atan(1/focal)*360/Math.PI;
      camera.aspect=aspect;camera.updateProjectionMatrix();
      const projection=camera.projectionMatrix.elements;
      projection[8]=1-2*fx;projection[9]=2*fy-1;
      for(let i=0;i<16;i++)projection[i]=mix(projection[i],finalProjection.elements[i],settle);
      const zoom=13/(z-lamp.z);
      uniforms.crop.value.set(1/(pw*zoom),1/(ph*zoom),lamp.x-fx/(pw*zoom),lamp.y-fy/(ph*zoom));
      uniforms.position.value=t;
      return moved;
    },
    details(camera,stage,t) {
      return counter.details(camera,stage,shotAt(assembly,t)[0]);
    },
    reflect(camera) {
      // The screen-aligned photograph cannot appear in the floor reflection.
      const visible=photograph.visible;photograph.visible=false;
      counter.reflect(camera);photograph.visible=visible;
    },
    dispose() {
      for(const bitmap of bitmaps)bitmap.close();
      counter.dispose();
    }
  };
}
