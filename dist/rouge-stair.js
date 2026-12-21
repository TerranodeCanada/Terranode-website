import { batch } from './rouge-geometry.js';

// Relative study, based on the landing and foyer views. The pads, treads,
// pickets and handrails can separate without altering the arc in plan.
export function staircase(T,canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,3,-3,.1,45);
  const pi=Math.PI,vec=(...v)=>new T.Vector3(...v);
  const count=13,step=pi/count,rise=.181,inner=.57,outer=1.78;
  const layers=Array.from({length:4},()=>new T.Group());
  const [frame,treads,iron,cap]=layers;
  const mat=(color,roughness=.55,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const paint=mat(0xf1e9dc),ivory=mat(0xfff8ee),edge=mat(0x592915,.33),bronze=mat(0xa86c36,.36,.23);
  const steel=mat(0x2a2624,.32,.48),black=mat(0x120f10,.55,.22);
  const point=(r,a,y)=>vec(r*Math.cos(a),y,-r*Math.sin(a));
  const put=(parent,geo,material,pos=vec())=>{
    const obj=new T.Mesh(geo,material);obj.position.copy(pos);parent.add(obj);return obj
  };
  const unit=new T.BoxGeometry();
  function block(parent,m,pos,w,h,d,a=0){
    const obj=put(parent,unit,m,pos);obj.scale.set(w,h,d);obj.rotation.y=a;return obj
  }
  function pipe(parent,m,points,radius,n=24){
    const curve=new T.CatmullRomCurve3(points);
    put(parent,new T.TubeGeometry(curve,n,radius,8,false),m)
  }
  // Quarter-sawn markings on the boards are deterministic and local.
  const timber=mat(0xffffff,.39);
  const grain=new Uint8Array(512*256*4);
  let seed=481;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let y=0;y<256;y++){
    const tone=12*rnd(),wave=1.6*Math.sin(y*.125);
    for(let x=0;x<512;x++){
      const t=y+wave+1.5*Math.sin(x*pi/256+y*.043);
      const v=tone+7*rnd()+9*Math.sin(t*.38)+8*Math.sin(t*1.85)+2*Math.sin(x*.024);
      grain.set([108+v,55+v*.83,29+v*.65,255],(y*512+x)*4)
    }
  }
  const map=new T.DataTexture(grain,512,256);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.minFilter=T.LinearMipMapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
  timber.map=map;
  function slab(parent,shape,m,h,y,angle=0,bevel=.004) {
    const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:16});
    g.rotateX(-pi/2);
    const b=put(parent,g,m,vec(0,y,0));b.rotation.y=angle;return b
  }
  function starter(inset){
    const r=.157-inset,s=new T.Shape(),l=inner-.025,w=outer+.02;
    s.moveTo(l,-r);s.lineTo(w,-r);s.absarc(w,0,r,-pi/2,pi/2,false);
    s.lineTo(l,r);s.absarc(l,0,r,pi/2,3*pi/2,false);return s
  }
  function wedge(min,max,over){
    const s=new T.Shape(),a=-step/2-over,b=step/2;
    s.absarc(0,0,max,a,b,false);s.absarc(0,0,min,b,a,true);s.closePath();return s
  }
  // Swept stringers and the section of curved wall carrying the outer rail.
  function sweep(r,d,start,end,bottom,top,material) {
    const pts=[],segments=80;
    for(let j=0;j<=segments;j++){
      const i=start+(end-start)*j/segments,a=i*step,y=i*rise;
      const lo=Math.max(.005,y+bottom),hi=Math.max(.01,y+top);
      pts.push(point(r-d,a,lo),point(r+d,a,lo),point(r+d,a,hi),point(r-d,a,hi))
    }
    const faces=[];
    for(let j=0;j<pts.length-4;j+=4)for(let i=0;i<4;i++){
      const p=j+i,q=j+(i+1)%4;
      for(const k of [p,q,q+4,p,q+4,p+4])faces.push(...pts[k].toArray())
    }
    for(const i of [0,pts.length-4])for(const k of [0,1,2,0,2,3])faces.push(...pts[i+k].toArray());
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(faces,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(faces.length/3*2),2));
    geo.computeVertexNormals();material.side=T.DoubleSide;
    put(frame,geo,material);
  }
  for(const r of [inner+.04,outer-.04])sweep(r,.036,0,count-.5,-.186,.098,paint);
  const wall=mat(0xe6ded1);
  sweep(outer+.072,.048,3,count-.5,-.22,1.29,wall);
  sweep(outer+.066,.06,3,count-.5,1.282,1.313,ivory);
  for(const stepIndex of [3.65,6.75,9.75,11.9]){
    block(cap,bronze,point(outer-.012,stepIndex*step,(stepIndex+1)*rise+.915),.122,.022,.024,stepIndex*step)
  }
  for(let i=0;i<count;i++){
    const a=i*step,y=(i+1)*rise;
    if(!i){
      slab(frame,starter(.026),ivory,rise-.046,.002);
      slab(treads,starter(0),timber,.042,y-.042);
    }else{
      slab(treads,wedge(inner-.018,outer+.018,.021),timber,.038,y-.038,a);
      const angle=a-.5*step+.005;
      // A narrow shadow at the nosing keeps the fan legible from above.
      block(treads,edge,point((inner+outer)/2,angle-.022,y+.004),outer-inner,.002,.009,angle-.022);
      block(frame,ivory,point((inner+outer)/2,angle,y-rise*.61),outer-inner-.012,rise-.037,.03,angle);
      block(frame,paint,point((inner+outer)/2,angle,y-.052),outer-inner-.01,.015,.046,angle);
    }
  }
  function newel(r,a,y){
    const column=new T.Group();column.position.copy(point(r,a,y));column.rotation.y=a;iron.add(column);
    for(const [lo,hi,w,m] of [[0,.042,.138,edge],[.042,.27,.112,edge],[.27,.31,.119,timber],[.31,.79,.091,timber],[.79,.82,.112,edge],[.82,.95,.116,timber],[.95,.982,.14,edge],[.982,1,.124,timber]]){
      block(column,m,vec(0,(hi+lo)/2,0),w,hi-lo,w)
    }
    for(let j=0;j<4;j++){
      const a=j*pi/2;
      for(const x of [-.025,0,.025])block(column,edge,point(.046,a,.55).add(point(x,a+pi/2,0)),.004,.365,.008,a)
    }
  }
  // The wall-side handrail turns away after the first few treads.
  for(const [r,last] of [[inner+.058,count-1],[outer-.062,3]]){
    newel(r,0,rise);
    if(last===count-1)newel(r,last*step,count*rise);
    const rail=[];
    for(let i=0;i<=last*6;i++)rail.push(point(r,i*step/6,(1+i/6)*rise+.927));
    pipe(cap,edge,rail,.04,12*last);pipe(cap,timber,rail.map(v=>v.clone().add(vec(0,.023,0))),.039,12*last);
    for(let i=0;i<last*2;i++){
      const idx=(i+.6)/2;if(idx<.46||last-idx<.45)continue;
      const at=step*idx,y=(Math.round(idx)+1)*rise,h=(idx+1)*rise+.92-y;
      const branch=new T.Group();branch.position.copy(point(r,at,y));branch.rotation.y=at;iron.add(branch);
      block(branch,steel,vec(0,h/2,0),.014,h,.014);
      for(const z of [.014,h-.016])block(branch,black,vec(0,z,0),.044,.031,.044);
      for(const height of [.29,.7]){
        const pos=h*height;
        const knot=put(branch,new T.OctahedronGeometry(.031),steel,vec(0,pos,0));knot.scale.y=2.05;
        if(i%3===1)block(branch,bronze,vec(0,pos,0),.038,.014,.038,pi/4)
      }
      if(i%5===2)for(const k of [-1,1]){
        const curls=Array.from({length:30},(_,j)=>{
          const a=j/29*2.4*pi,f=1-j/35;
          return vec(0,h*.5+k*(.127-.127*f*Math.cos(a)),k*f*Math.sin(a)*.057)
        });
        pipe(branch,steel,curls,.006,30)
      }
    }
  }
  // The rail on the wall continues up the outside of the fan.
  pipe(cap,edge,Array.from({length:65},(_,i)=>point(outer-.062,step*(3+i*9/64),rise*(4+i*9/64)+.94)),.032,110);
  for(const layer of layers){
    batch(T,layer);scene.add(layer);
    for(const obj of layer.children){obj.castShadow=true;obj.receiveShadow=true}
  }
  const floor=put(scene,new T.PlaneGeometry(14,14),new T.ShadowMaterial({opacity:.24}),vec(0,-.002,0));
  floor.rotation.x=-pi/2;floor.receiveShadow=true;
  const sun=new T.DirectionalLight(0xffefdc,2.4);sun.position.set(3,6,3);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:16});
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00028;sun.shadow.normalBias=.004;
  const rim=new T.DirectionalLight(0xfff0d9,1.6);rim.position.set(-4,3,-2);
  scene.add(new T.HemisphereLight(0xf8f6f1,0xd4b999,1.55),sun,rim);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  let previous=-1;
  return ({angle,tilt,zoom,split})=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    if(previous!==split){
      layers.forEach((g,i)=>g.position.y=[0,.29,.59,1.01][i]*split);
      renderer.shadowMap.needsUpdate=true;previous=split
    }
    const dpr=Math.min(devicePixelRatio,2.5,2000/w,1900/h);
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))renderer.setSize(w*dpr,h*dpr,false);
    const ratio=w/h,plan=Math.sin(tilt)**7;
    const focus=vec(0,1.55+split*.5,-.73),eye=12*Math.cos(tilt);
    camera.position.copy(focus).add(vec(eye*Math.sin(angle),12*Math.sin(tilt),eye*Math.cos(angle)));
    const height=Math.max(4.42+split*1.08-1.45*plan,4.65/ratio)/zoom;
    camera.top=height/2;camera.bottom=-camera.top;camera.right=height*ratio/2;camera.left=-camera.right;
    camera.lookAt(focus);camera.updateProjectionMatrix();renderer.render(scene,camera)
  }
}
