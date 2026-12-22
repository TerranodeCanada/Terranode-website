// Photo-led studies in relative units. Each assembly has its own local origin.
// Keep the model independent of the page so the same camera can supply stills.
import * as T from './assets/vendor/three-170.js';
import {batch} from './rouge-geometry.js';

const pi=Math.PI, v=(...a)=>new T.Vector3(...a);
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);

export function studio(canvas,roof,proof=false) {
  const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:proof});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,90);
  const sun=new T.DirectionalLight(0xffeed5,2.45);
  sun.position.set(-5,11,7);
  gl.shadowMap.enabled=true;
  gl.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(proof?2048:1024);
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:32});
  sun.shadow.bias=-.00035;
  sun.shadow.normalBias=.018;
  const rim=new T.DirectionalLight(0xeef6ff,1.32);
  rim.position.set(4,6,-7);
  scene.add(sun,new T.HemisphereLight(0xfffdf4,0xd1c9b6,1.82),rim);
  const cube=new T.BoxGeometry(), palette=new Map(), moves=[];
  const mat=color=>{
    if(!palette.has(color))palette.set(color,new T.MeshStandardMaterial({color,roughness:.82,side:T.DoubleSide}));
    return palette.get(color);
  };
  const group=()=>{const g=new T.Group();scene.add(g);return g};
  const fixed=group();
  function mesh(g,geo,c,x,y,z) {
    const obj=new T.Mesh(geo,mat(c));obj.position.set(x,y,z);g.add(obj);return obj;
  }
  function box(g,x,y,z,w,h,d,c) {
    const obj=mesh(g,cube,c,x,y,z);
    obj.scale.set(w,h,d);return obj;
  }
  function beam(g,a,b,w,d,c) {
    const start=v(...a),delta=v(...b).sub(start);
    const obj=box(g,...start.addScaledVector(delta,.5).toArray(),w,d,delta.length(),c);
    obj.quaternion.setFromUnitVectors(v(0,0,1),delta.normalize());return obj;
  }
  function round(g,x,y,z,r,h,c,n=24) {
    return mesh(g,new T.CylinderGeometry(r,r,h,n),c,x,y,z);
  }
  function face(g,points,c) {
    const geom=new T.BufferGeometry().setFromPoints(points.map(a=>v(...a)));
    geom.setIndex(points.length===3?[0,2,1]:[0,2,1,0,3,2]);geom.computeVertexNormals();
    const uv=[]; for(let i=0;i<points.length;i++)uv.push(0,0);
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    mesh(g,geom,c,0,0,0);
  }
  function part(start,end,from=[0,0,0],axis='') {
    const g=group();
    moves.push(p=>{
      const k=smooth(p,start,end);
      g.visible=k>.001;
      if(!g.visible)return;
      g.position.set(...from).multiplyScalar(1-k);
      if(axis)g.scale[axis]=k;
    });return g;
  }
  const cream=0xf1e8d8, bone=0xfff6df, trim=0x3d403e, glass=0x789994, pine=0xc38a53, cedar=0x935138;
  function windowFrame(g,x,y,z,w,h,ink=trim,bars=1) {
    box(g,x,y,z,w,h,.1,ink);
    box(g,x,y,z+.055,w-.14,h-.14,.023,glass);
    for(let k=1;k<=bars;k++)box(g,x-w/2+k*w/(bars+1),y,z+.086,.048,h,.055,ink);
    box(g,x,y-h/2,z+.055,w+.14,.068,.16,ink);
    box(g,x-w*.22,y+h*.19,z+.071,w*.31,h*.37,.006,0x96b2ad);
  }
  function maine() {
    const h=1.94, x=4.82, z=3.46, width=x-z;
    box(fixed,0,-2.54,0,9.2,.24,6.42,0x79756a);
    box(fixed,0,-1.2,0,9,2.39,6.24,cream);
    for(let i=-4.23;i<4.5;i+=.24)box(fixed,i,-1.2,3.121,.011,2.38,.006,0xcec6ae);
    for(const a of [-3.54,-1.67,2.96])windowFrame(fixed,a,-1.12,3.16,a>2?2.1:1.24,1.19);
    windowFrame(fixed,.56,-1.3,3.16,1.83,2.13);
    for(const sign of [-1,1]){
      for(const a of [-1.76,.86]){
        box(fixed,sign*4.51,-1.08,a,.14,1.26,1.56,trim);
        box(fixed,sign*4.59,-1.08,a,.05,1.1,1.38,glass);
        box(fixed,sign*4.63,-1.08,a,.05,1.16,.05,trim);
      }
    }
    for(let i=0;i<13;i++)box(fixed,-1.22+i*.292,-2.44,3.75,.28,.15,1.56,cedar);
    for(const i of [-1.26,2.25])box(fixed,i,-1.36,4.42,.135,2.15,.135,cedar);
    for(let i=0;i<10;i++)box(fixed,-1.47+i*.441,-.27,3.9,.088,.14,1.8,cedar);
    box(fixed,.5,-.28,4.53,4.12,.22,.13,cedar);
    box(fixed,0,-.09,0,x*2,.23,z*2,trim);
    box(fixed,0,.008,0,x*2,.074,z*2,pine);
    // The four faces share vertices along the hips. Courses taper independently.
    const stone=[0x636463,0x585956,0x494d50,0x66696b,0x555859,0x6d6f71,0x575d60];
    const roofPoint=(side,t,u,offset=0)=>{
      const along=(side%2?z:x)-z*t;
      const a=(2*u-1)*along, b=(side%2?x:z)-z*t;
      const [X,Z]=[[a,b],[b,-a],[-a,-b],[-b,a]][side];
      return [X,.05+h*t+offset,Z];
    };
    for(let j=0;j<4;j++){
      const q=(t,u,s=0)=>roofPoint(j,t,u,s);
      face(fixed,[q(0,0),q(0,1),q(1,1),q(1,0)],0x343c3b);
      for(let a=0;a<8;a++){
        beam(fixed,q(a/8,0,.005),q(a/8,1,.005),.025,.02,0x797e76);
        beam(fixed,q(0,a/8,.007),q(1,a/8,.007),.012,.012,0x666b66);
      }
    }
    for(let i=0;i<17;i++){
      const g=part(.025+i*.035,.17+i*.035,[0,.38,0]);
      for(let j=0;j<4;j++){
        const lo=i/17,hi=(i+1)/17;
        const N=Math.round(((j%2?z:x)-z*lo)*4.6);
        const pos=k=>Math.min(1,Math.max(0,(k-(i%2)*.5)/N));
        for(let k=0;k<N+i%2;k++){
          const a=pos(k),b=pos(k+1);
          const q=(t,u)=>roofPoint(j,t,u,t===lo?.038:.02);
          face(g,[q(lo,a),q(lo,b),q(hi,b),q(hi,a)],stone[(i*i+k*13+j+i*k)%7]);
          face(g,[q(lo,a),q(lo,b),roofPoint(j,lo,b,.015),roofPoint(j,lo,a,.015)],trim);
        }
      }
    }
    const vent=part(.51,.73,[0,1.18,0]);
    for(const a of [-2.36,1.72]){
      box(vent,a,1.41,1.16,.6,.38,.44,trim);
      box(vent,a,1.62,1.16,.69,.075,.55,0x292e2b);
    }
    round(vent,.1,.95,2.66,.084,1,trim);round(vent,.1,1.43,2.66,.106,.087,trim);
    box(fixed,-3.52,1.04,.51,.72,2.11,.73,0xc9c3af);
    for(let i=0;i<21;i++)box(fixed,-3.52,.23+i*.103,.51,.74,.097,.75,cream);
    box(fixed,-3.52,2.37,.51,.84,.13,.84,bone);
    for(let j=0;j<4;j++){
      const g=part(.67,.89,[0,.78,0]);beam(g,roofPoint(j,0,0,.051),roofPoint(j,1,0,.051),.145,.1,0x4a4c49);
    }
    for(let i=0;i<16;i++)box(part(.74+i*.009,.84+i*.009,[0,.48,0]),-width+.085+2*width*i/16,h+.101,0,.195,.12,.29,stone[(i*5)%7]);
  }
  function stone(){
    const oak=[0xd9b990,0xcca87b,0xdaba94,0xd3b189,0xe1c19a],wood=0xb6845a;
    const cabinet=0xbebcaf,steel=0x7d8180,cushion=0x637376;
    // The cut edge faces the viewer. The bench and door remain in place
    // throughout, so the viewer can follow the same wall as the field photos.
    box(fixed,0,-.137,0,6.14,.275,6.14,0x908d83);
    box(fixed,0,-.016,0,6.2,.056,6.2,0xa19d91);
    const frame=part(.015,.335,[0,0,0],'y');
    const wall=part(.395,.635,[0,0,0],'y');
    for(const [start,end] of [[-3,-1.96],[-.3,.88],[1.99,3]]){
      const mid=(start+end)/2,len=end-start;
      box(fixed,mid,1.42,-3.05,len,2.84,.14,0xab967a);
      box(wall,mid,1.44,-2.78,len,2.88,.08,cream);
      for(let i=0;i<=Math.ceil(len/.44);i++){
        box(frame,start+.035+i*(len-.07)/Math.ceil(len/.44),1.42,-2.91,.062,2.84,.14,pine);
      }
      box(wall,mid,.127,-2.73,len,.145,.06,bone);
    }
    box(fixed,-1.13,.51,-3.05,1.67,1.02,.14,0xab967a);
    box(fixed,-1.13,2.55,-3.05,1.67,.58,.14,0xab967a);
    box(wall,-1.13,.51,-2.78,1.67,1.02,.08,cream);
    box(wall,-1.13,2.55,-2.78,1.67,.58,.08,cream);
    for(const y of [1,2.28])box(frame,-1.13,y,-2.91,1.67,.1,.14,wood);
    for(let a=0;a<3;a++)box(frame,-1.56+a*.44,.48,-2.91,.056,.96,.138,pine);
    box(fixed,1.435,2.55,-3.05,1.11,.58,.14,0xab967a);
    box(wall,1.435,2.55,-2.78,1.11,.58,.08,cream);
    windowFrame(fixed,-1.13,1.64,-2.85,1.67,1.28,bone);
    windowFrame(fixed,1.435,1.16,-2.85,1.11,2.3,bone,0);
    box(fixed,1.435,.178,-2.76,1.08,.28,.046,bone);
    round(fixed,1.81,1.14,-2.7,.046,.12,trim);
    for(const [x,d] of [[-2.99,2.62],[2.99,5.33]]){
      const a=Math.sign(x);
      for(let i=0;i<=Math.floor(d/.42);i++)box(frame,x,1.46,-2.94+i*.42,.145,2.92,.058,pine);
      for(const y of [.061,2.9])box(frame,x,y,-3+d*.5,.15,.092,d,wood);
      box(wall,x-a*.11,1.46,-3+d*.5,.082,2.92,d,cream);
      box(wall,x-a*.17,.125,-3+d*.5,.055,.15,d,bone);
    }
    box(fixed,0,2.83,-.86,6.15,.235,.18,0x804330);
    for(const y of [2.71,2.94])box(fixed,0,y,-.86,6.15,.038,.23,0x9a5940);
    for(let i=0;i<14;i++)box(fixed,-2.94+i*.45,3.06,-1.99,.083,.218,2.16,oak[i%4]);
    for(const z of [-2.41,-1.77])round(fixed,0,2.75,z,.123,5.82,steel).rotation.z=pi/2;
    const soffit=part(.45,.635,[0,.72,0]);
    box(soffit,0,2.548,-1.87,5.89,.15,2.35,cream);
    box(soffit,0,2.8,-.68,5.89,.43,.1,cream);
    for(let i=0;i<4;i++)round(soffit,-2.11+i*1.395,2.46,-1.39,.114,.04,0xfffae7);
    for(let i=0;i<28;i++){
      const boards=part(.48+i*.006,.61+i*.006,[0,.17,0]);
      let z=-2.715;
      for(let j=0;j<3;j++){
        const end=j===2?3.05:z+1.25+((i*17+j*11)%14)*.105;
        box(boards,-2.816+i*.209,.033,(z+end)/2,.206,.063,end-z-.012,oak[(i*3+j)%5]);z=end;
      }
    }
    const bench=part(.68,.835,[0,.054,0],'y');
    box(bench,-1.13,.286,-2.36,2.06,.432,.71,cabinet);
    box(bench,-1.13,.545,-2.36,2.09,.105,.74,cushion);
    for(const x of [-1.62,-.64]){
      box(bench,x,.293,-2,.95,.32,.032,cream);
      box(bench,x,.345,-1.965,.175,.035,.039,trim);
      box(bench,x,.823,-2.47,.48,.46,.138,cushion).rotation.x=-.24;
    }
    // Build out into the room from the wall face. A whole cabinet travelling
    // sideways through the studs would break the continuity of the section.
    const kitchen=part(.665,.837,[2.84,0,0],'x');
    const uppers=part(.765,.914,[2.84,0,0],'x');
    box(kitchen,2.49,.47,.5,.7,.83,3.64,0x62645f);
    for(let i=0;i<5;i++){
      const z=-.944+i*.716;
      if(i===2){
        box(kitchen,2.105,.491,z,.08,.86,.7,trim);
        box(kitchen,2.06,.811,z,.036,.114,.69,steel);
        box(kitchen,2.56,1.012,z,.49,.02,.58,trim);
        continue;
      }
      box(kitchen,2.12,.51,z,.046,.768,.695,cabinet);
      box(kitchen,2.092,.51,z,.016,.623,.56,0xafa99e);
      box(kitchen,2.056,.794,z,.054,.03,.21,trim);
      box(uppers,2.66,2.15,z,.39,.765,.7,bone);
      box(uppers,2.458,1.87,z,.036,.16,.03,trim);
    }
    box(kitchen,2.45,.92,.5,.84,.075,3.68,bone);
    box(uppers,2.5,1.725,.488,.68,.08,.738,steel);
    box(kitchen,2.23,.968,-.769,.39,.024,.557,steel);
    round(kitchen,2.61,1.14,-.74,.025,.35,trim);
    box(kitchen,2.5,1.306,-.74,.24,.036,.048,trim);
    const room=part(.807,.984,[0,.13,1.17]);
    round(wall,-2.814,1.762,-.861,.428,.06,0x896e4c,48).rotation.z=pi/2;
    round(wall,-2.778,1.762,-.861,.396,.025,0xa79372,48).rotation.z=pi/2;
    box(room,-1.045,.08,.36,2.42,.034,2.67,cream);
    for(let i=0;i<12;i++)box(room,-1.047,.099,-.86+i*.213,2.34,.008,.037,0xcbb69e);
    box(room,-2.129,.242,.381,.95,.312,2.478,0x424e50);
    box(room,-2.503,.661,.381,.23,.92,2.51,cushion);
    for(const z of [-.834,1.584])box(room,-2.125,.549,z,1.002,.64,.182,cushion);
    for(let i=0;i<3;i++){
      const z=-.354+i*.732;
      box(room,-2.026,.492,z,.777,.204,.718,0x89918d);
      box(room,-2.307,.843,z,.232,.59,.718,0x758285).rotation.z=.134;
      if(i!==1)box(room,-2.101,.802,z,.185,.436,.432,i?bone:trim).rotation.z=.29;
    }
  }

  roof?maine():stone();
  for(const g of scene.children.filter(o=>o.isGroup)){
    batch(T,g);
    for(const o of g.children)o.castShadow=o.receiveShadow=true;
  }
  // Photo pins follow world coordinates through each camera turn.
  const pins=roof
    ? [v(-.35,.91,1.94),v(1.9,.58,2.68),v(-3.52,1.87,.51),v(0,2.11,0)]
    : [v(-.48,.12,.61),v(-1.13,1.62,-2.76),v(.21,2.64,-.63),v(2.23,1,.35)];
  let w=1,h=1;
  return function draw(progress,orbit=0) {
    const density=proof?1:Math.min(devicePixelRatio,1.65,1720/canvas.clientWidth);
    const W=Math.max(1,Math.round(canvas.clientWidth*density)),H=Math.max(1,Math.round(canvas.clientHeight*density));
    if(w!==W||h!==H){w=W;h=H;gl.setSize(w,h,false)}
    for(const f of moves)f(progress);
    const p=smooth(progress,0,1);
    const angle=(roof?-.66+1.37*p:.48-.83*p)+orbit;
    const elevation=roof?.57+.34*Math.sin(p*pi)-.115*p:.43+.104*Math.sin(p*pi)-.016*p;
    const cos=Math.cos(elevation),focus=v(0,roof?-.1:1.31,roof?.36:-.05);
    camera.position.set(Math.sin(angle)*cos,Math.sin(elevation),Math.cos(angle)*cos).multiplyScalar(26).add(focus);
    camera.lookAt(focus);
    const half=Math.max(roof?5.62:4, (roof?6.84:4.85)*h/w);
    Object.assign(camera,{top:half,bottom:-half,left:-half*w/h,right:half*w/h});
    camera.updateProjectionMatrix();
    gl.render(scene,camera);
    const pin=pins[Math.round(progress*3)].clone().project(camera);
    return [(1+pin.x)*.5,(1-pin.y)*.5];
  };
}
