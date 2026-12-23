import * as T from './assets/vendor/three-170.js';
import {rooms} from './dining-views.js';
import {kit} from './fitout-kit.js';
import {trace} from './fitout-draft.js';
const half=Math.PI/2;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// Focal point, orbit, elevation, field width and height. Unit = 1 foot.
// Plan and isometric views frame the full lease, detail cameras cut into it.
const windsor={
 room:[31.25,2.9,18.5,2.14,.82,74,52],
 plan:[31.25,0,18.5,0,half,68,42],
 order:[38.9,4.85,15.01,1.98,.32,24,15.3],
 prep:[29.1,3.99,14.72,3.45,.62,24.4,17.8],
 pickup:[19.78,3.57,6.19,2.26,.62,17.7,14.25],
 kitchen:[25,2.44,24.87,.4,1.08,41,24],
 dining:[47.1,2,4.8,.2,.58,29,18.5],
 front:[62.5,13.7,17,1.62,.085,43,32.5],
 line:[31.3,4.96,13.99,2.55,.52,31.5,20.8],
 slab:[31.25,1.6,18.5,2.03,.77,73,51]
};
const brock={
 room:[18.1,2.24,23.3,-2.56,.84,60,53],
 plan:[18.1,0,23.3,0,half,42,52.3],
 order:[20.1,4.1,21.21,-2.73,.41,31,16],
 prep:[30,4.45,25.34,-2.82,.44,16,13.3],
 kitchen:[20.45,3.23,34.35,-2.89,.99,39,25.5],
 dining:[19.3,2.19,8.2,-1.92,.61,28,18.9],
 ledge:[18.72,2.52,14.63,-1.99,.56,26.5,17],
 line:[19.3,3.18,15.36,-2.35,.69,42,28.6],
 slab:[16.6,-.45,26.1,-2.16,.83,43,32]
};
export function shot(id,key='room',t=.5){
 const jj=id==='jj';
 const portrait=id==='windsor'&&innerHeight>innerWidth;
 const [x,y,z,a,h,w,d]=portrait&&key==='plan'?[37.32,0,9.29,-half,half,24,80]:
   portrait&&key==='room'?[37.32,2.9,9.29,-1.05,1.01,55,64]:(rooms[id]?.views??(jj?windsor:brock))[key];
 if(key==='walk')return {key,x,y,z,angle:0,tilt:0,w,d,whole:false,zoom:1,spread:0,stage:3,walk:t};
 const s=t-.5,plan=key==='plan',whole=plan||key==='room';
 return {key,x,y,z,angle:a+(plan?0:s*(key==='front'?-.22:.37)),tilt:h+(plan?0:s*(key==='front'?-.12:.09)),w,d,whole,zoom:1+(plan?0:s*.108),spread:0,stage:3};
}
export function tween(from,to,p){
 let result={...to};
 result.field=mix(from.field??Number(from.whole),Number(to.whole),p);
 if(p<.5)result.key=from.key;
 if(from.furnished!=null||to.furnished!=null)result.furnished=mix(from.furnished??1,to.furnished??1,p);
 for(const key of ['x','y','z','angle','tilt','w','d','zoom','stage','spread']){
   const a=from[key],b=to[key];
   result[key]=key==='angle'?a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*p:mix(a,b,p)
 }
 return result
}
export async function build(canvas,id,bake=false){
 const jj=id==='jj',scene=new T.Scene();
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:bake,powerPreference:'low-power'});
 renderer.setClearColor(0,0);
 const camera=new T.OrthographicCamera(-1,1,1,-1,.2,270),eye=new T.PerspectiveCamera(61,1,.09,90);
 let active=camera;
 const sun=new T.DirectionalLight(0xffebcd,2.11);
 sun.position.set(jj?56:1,46,-11);sun.target.position.set(jj?32:18,0,jj?17:21);
 sun.castShadow=true;
 const sm=sun.shadow;
 sm.mapSize.setScalar(bake?3072:innerWidth<620?1024:2048);
 Object.assign(sm.camera,{left:-39,right:39,top:37,bottom:-37,near:1,far:120});
 sm.camera.updateProjectionMatrix();sm.bias=-.00022;sm.normalBias=.038;sm.radius=2.4;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const fill=new T.DirectionalLight(0xc0e0ff,.64);
 fill.position.set(-.5,.5,1);
 scene.add(new T.HemisphereLight(0xfff7e9,0xd5c2af,1.66),sun,sun.target,fill);
 const ground=new T.Mesh(new T.PlaneGeometry(180,180),new T.ShadowMaterial({opacity:.23,color:0x402611}));
 ground.rotation.x=-half;ground.position.set(22,-2.04,19);ground.receiveShadow=true;if(!rooms[id])scene.add(ground);
 const room=rooms[id],k=kit(scene,jj,room?.size);
 if(room){
  const [w,d]=room.size;
  sun.target.position.set(w*.5,0,d*.5);sun.position.set(w*.5-22,49,d*.5+23);
  Object.assign(sm.camera,{left:-48,right:48,top:46,bottom:-46});sm.camera.updateProjectionMatrix();
  const feature=id==='brampton'||id==='atithi'?(await import('./feature-rooms.js')).fitFeature:null;
  (await import('./dining-rooms.js')).fitDining(k,id,w,d,feature)
 }
 else if(jj)(await import('./fitout-windsor.js')).windsor(k);
 else (await import('./fitout-brock.js')).brock(k);
 const drawing=bake?'':trace(k.g,k.perimeter,jj,room);
 k.finish();await Promise.all(k.photos);
 const g=k.g;
 // Track heads and transparent panes should not cast bars across the plan.
 for(const group of [g.lights,g.glass])group.traverse(o=>{o.castShadow=false});
 const steps={slab:[.14,.54,0],skin:[.54,.96,0],walls:[.64,1.31,0],steel:[.57,.98,0],cold:[1,1.69,2.6],pass:[1.18,1.83,1.15],mill:[1.51,2.12,3.37],cap:[1.65,2.16,3.37],rig:[1.29,1.98,4],loose:[2.23,2.78,2.4],booths:[2.13,2.64,2.4],stools:[2.41,2.87,2.4],signs:[1.8,2.4,1.1],band:[2.25,2.96,8.65],lights:[2.67,3,7.1],glass:[.84,1.36,.03],canopy:[2.3,3,4]};
 let prev='',lastW=0,lastH=0;
 function draw(p,width=canvas.clientWidth,height=canvas.clientHeight){
   if(!width||!height)return;
   const {key,stage,spread,angle:a,tilt:h}=p,ratio=width/height;
   k.animate?.(p);
   const isPlan=(key==='plan'||key==='room')&&h>1.39;
   const dpr=bake?1:Math.min(devicePixelRatio,2,Math.sqrt(1890000/(width*height)));
   const iw=Math.round(width*dpr),ih=Math.round(height*dpr);
   if(iw!==lastW||ih!==lastH){renderer.setSize(iw,ih,false);lastW=iw;lastH=ih}
   const seats=!jj&&key==='dining',solo=p.part||(key==='line'&&jj?'band':key==='ledge'?'cap':seats?'tables':'');
   const elevated=key==='prep'||key==='kitchen'||isPlan;
   for(const [name,[s,e,lift]] of Object.entries(steps)){
    const o=g[name],f=ease(s,e,stage);o.visible=f>.002;
    o.scale.y=Math.max(.001,f);o.position.y=solo&&name!==solo?0:lift*spread;
   }
   g.pipes.visible=stage<.54||!solo&&spread>.03;
   g.pipes.position.y=spread*.07;
   g.base.position.y=solo?0:-spread*3.7;
   g.steel.visible=g.steel.visible&&(stage<1.77||!solo&&spread>.15);
   g.rig.visible=g.rig.visible&&!elevated&&(key!=='pickup'||p.part==='band');
   g.band.visible=g.band.visible&&!elevated&&(key!=='pickup'||p.part==='band');
   g.lights.visible=g.lights.visible&&(key==='room'||key==='front')&&!isPlan;
   g.canopy.visible=g.canopy.visible&&key==='front';
   g.glass.visible=g.glass.visible&&(!p.whole?key==='front':true);
   if(!isPlan&&key!=='front'){
    g.glass.scale.y*=jj?.42:.53;
    g.skin.scale.y*=.6
   }
   if(key==='kitchen')g.pass.scale.y*=.22;
   if(room){
     if(key==='order'||key==='cart'||key==='light'||key==='bar'){g.booths.visible=false;g.cold.visible=key==='bar';g.skin.visible=false;g.mill.visible=id==='cv'||id==='etobicoke'||key==='bar';g.walls.visible=id==='sb'||id==='ka'}
     if(key==='dining'||key==='ceiling'){g.skin.visible=false}
     if(key==='kitchen'){g.walls.scale.y*=.39;g.skin.scale.y*=.32;g.signs.visible=false;g.band.visible=false}
     if(!p.whole&&key!=='kitchen')g.rig.visible=false;
     if(key==='dining'&&id!=='cv')g.band.visible=false;
     if(key==='order'&&id!=='sb'&&id!=='bir')g.band.visible=false;
     if(id==='sb'&&key==='order')g.cap.visible=false;
     if(id==='sb'&&key==='bar'){g.pass.visible=false;g.cold.position.y=0;g.cap.position.y=spread*4.1}
     if(id==='sb'&&key==='kitchen')g.cap.visible=false;
     if(id==='bir'&&key==='light')g.walls.visible=false;
     if(id==='cv'&&key==='order')g.cold.visible=false;
     if(key==='bar'||key==='light'||key==='cart'){g.band.visible=false;g.skin.visible=false;g.stools.visible=key==='bar'}
     if(key==='ceiling')g.lights.visible=false;
     if(key==='bar'||key==='light'||key==='cart')g.loose.visible=false;
   }
   if(key==='dining'&&jj){g.signs.visible=false;g.pass.visible=false;g.band.visible=false;g.rig.visible=false;g.mill.visible=false}
   if(key==='dining'&&!jj)g.skin.scale.y*=.31;
   if((key==='prep'||key==='kitchen')&&jj)g.signs.visible=false;
   if(!jj&&(key==='order'||key==='prep'))
     for(const assembly of [g.booths,g.loose,g.stools])assembly.visible=false;
   // A103. Lower each complete furniture group in sequence. A manual
   // layer change reverses the move without disassembling the fixed counter.
   const amount=p.furnished??1-spread;
   if(seats)for(const [i,assembly] of [g.booths,g.loose,g.stools].entries()){
     assembly.position.y=(1-ease(i*.235,i*.235+.52,amount))*(3.1+i*.48)
   }
   k.frame?.(p,isPlan);
   const ao=g.slab.userData.seats;
   ao.visible=g.loose.visible;
   ao.material.opacity=seats?ease(.6,.93,amount):ease(2.32,2.85,stage)*(1-ease(.01,.65,spread));
   const token=[key,isPlan,p.detail?.toFixed(2),stage.toFixed(3),spread.toFixed(3),seats?amount.toFixed(3):''].join('/');
   if(token!==prev){renderer.shadowMap.needsUpdate=true;prev=token}
   if(key==='walk'&&k.walk){
     active=eye;eye.aspect=ratio;eye.fov=Math.min(88,Math.max(56,75/Math.sqrt(ratio)))/Math.max(.81,p.zoom);
     eye.updateProjectionMatrix();k.walk(eye,p);renderer.render(scene,eye);return
   }
   active=camera;
   // Keep the high table inside the frame through its full descent.
   const high=seats?g.stools.position.y:0;
   const aim=new T.Vector3(p.x,p.y+high*.46+spread*(seats?0:solo==='cap'?1.35:p.whole?3.15:3.61),p.z);
   camera.position.set(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h)).multiplyScalar(121).add(aim);
   camera.up.set(0,1,0);
   if(h>half-.0001)camera.up.set(-Math.sin(a),0,-Math.cos(a));
   camera.lookAt(aim);
   const [wide,deep]=room?.size??(jj?[63,37.6]:[36.5,47.8]);
   const xspan=wide*Math.abs(Math.cos(a))+deep*Math.abs(Math.sin(a));
   const yspan=(wide*Math.abs(Math.sin(a))+deep*Math.abs(Math.cos(a)))*Math.sin(h)+(14+spread*10)*Math.cos(h);
   const field=p.field??Number(p.whole);
   const fw=mix(p.w,Math.max(p.w,xspan*1.066),field);
   const fh=mix(p.d+high*.71+spread*(seats?1.75:solo==='cap'?3.2:9),Math.max(p.d,yspan*1.047),field);
   const size=Math.max(fw/ratio,fh)*.5/p.zoom;
   Object.assign(camera,{left:-size*ratio,right:size*ratio,top:size,bottom:-size});
   camera.updateProjectionMatrix();
   renderer.render(scene,camera);
 }
 function project(x,y,z){
   const u=new T.Vector3(x,y,z).project(active);return [(u.x+1)*50,(1-u.y)*50]
 }
 return {draw,project,drawing,offset:name=>g[name]?.position.y||0,stats:()=>renderer.info.render};
}
