// A photo-based study of the Pickering kitchen in relative units.
export function kitchen(T,canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-5,5,4,-4,.1,65);
  const pi=Math.PI,vec=(...p)=>new T.Vector3(...p);
  let seed=78431;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  function group(parent=scene,x=0,y=0,z=0,yaw=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.y=yaw;return g
  }

  const mat=(color,settings={})=>new T.MeshStandardMaterial({color,roughness:.65,...settings});

  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,24);
  function mesh(p,g,m,x,y,z) {const q=new T.Mesh(g,m);q.position.set(x,y,z);p.add(q);return q}
  function box(p,m,x,y,z,w,h,d){const q=mesh(p,cube,m,x,y,z);q.scale.set(w,h,d);return q}
  function cyl(p,m,x,y,z,r,h){const q=mesh(p,rod,m,x,y,z);q.scale.set(r,h,r);return q}
  function plane(p,m,x,y,z,w,h,flat=false){const q=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);if(flat)q.rotation.x=-pi/2;return q}
  function curve(p,m,points,r=.01){
    const path=new T.CatmullRomCurve3(points.map(a=>vec(...a)));
    mesh(p,new T.TubeGeometry(path,24,r,8,false),m,0,0,0)
  }
  function texture(w,h,fn){
    const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());return t
  }

  const deck=group(),oak=group(),rough=group(),timber=group(),joists=group(),finish=group(),cases=group();
  const brown=mat(0x856448),rim=mat(0x635749),lumber=mat(0xe0b37e),heart=mat(0xc99361),ply=mat(0xb48251);
  const slate=mat(0x28201e),cement=mat(0x999692),white=mat(0xf9f7ef),shaker=mat(0x605c59),trim=mat(0xfffdf9),plaster=mat(0xe6e8eb);
  const glass=mat(0xcbdbe6,{emissive:0x354242}),iron=mat(0x75362d),chrome=mat(0xc3c1ba,{metalness:.23,roughness:.32});
  const black=mat(0x181a1c),ebony=mat(0x303031),red=mat(0xb83c2d),blue=mat(0x386d8b);
  const copper=mat(0xb07d54,{metalness:.2}),glazed=mat(0x24282b,{roughness:.26,metalness:.14});
  const pipe=(p,m,a,b,r)=>{
    const v=vec(...a),d=vec(...b).sub(v),o=cyl(p,m,...v.addScaledVector(d,.5).toArray(),r,d.length());
    o.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());return o
  };
  const wood=mat(0xffffff,{map:texture(2048,1024,(c,w,h)=>{
    const colors=['#c9ac8f','#c5aa8e','#d5b698','#dfc3a6','#ceb192','#d7bc9d','#debea1'];
    for(let row=0;row<21;row++){
      let x=-random()*462;const y=row*h/21,depth=h/21;
      while(x<w){
        let dx=430+random()*198;
        c.fillStyle=colors[Math.floor(random()*colors.length)];c.fillRect(x,y,dx+.8,depth+1);
        c.save();c.beginPath();c.rect(x,y,dx,depth);c.clip();
        for(let i=0;i<148;i++){
          const top=y+random()*depth,shift=random()*6-3;
          c.strokeStyle=random()<.53?'#69422218':'#fff2ce37';c.lineWidth=random()*1.6;
          c.beginPath();c.moveTo(x,top);c.bezierCurveTo(x+dx*.35,top+shift,x+dx*.78,top-shift,x+dx,top+shift*1.3);c.stroke();
        }
        c.restore();c.strokeStyle='#5b3f2657';c.lineWidth=1;c.strokeRect(x,y,dx,depth);
        x+=dx
      }
    }
    for(const [x,y,d,e] of [[0,0,0,68],[0,0,49,0],[w,0,w-78,0]]){
      const wash=c.createLinearGradient(x,y,d,e);wash.addColorStop(0,'#2b201c5a');wash.addColorStop(1,'#32180d00');c.fillStyle=wash;c.fillRect(0,0,w,h)
    }
  })});
  const stone=mat(0xffffff,{map:texture(1500,450,(c,w,h)=>{
    c.fillStyle='#f7f5ee';c.fillRect(0,0,w,h);for(let i=0;i<16;i++){
      c.strokeStyle='#a9aaa426';c.lineWidth=random()*7+.9;c.beginPath();let x=random()*(w+260);
      for(let j=0;j<=h+20;j+=15){c.lineTo(x,j);x-=random()*36-5}c.stroke()
    }
  })});
  const batting=mat(0xffffff,{map:texture(140,700,(c,w,h)=>{
    c.fillStyle='#856545';c.fillRect(0,0,w,h);
    for(let i=0;i<2700;i++){c.fillStyle=random()>.5?'#41382b1c':'#f8ce9c20';c.fillRect(random()*w,random()*h,random()*17,random()*33)}
    const shade=c.createLinearGradient(0,0,w,0);
    ['#20160eb5','#1b160e08','#fffaeb22','#4d3611a8'].forEach((k,i)=>shade.addColorStop(i/3,k));c.fillStyle=shade;c.fillRect(0,0,w,h)
  })});
  const floor=mat(0xffffff,{map:texture(1024,512,(c,w,h)=>{
    c.fillStyle='#aca79e';c.fillRect(0,0,w,h);
    for(let i=0;i<84000;i++){c.fillStyle=random()<.5?'#fff9ee28':'#1e181020';c.fillRect(random()*w,random()*h,random()*3,random()*3)}
  })});
  box(deck,rim,0,-.22,0,7.94,.055,4.34);
  box(deck,cement,0,-.11,0,7.89,.18,4.27);
  plane(deck,floor,0,-.018,0,7.89,4.27,true);
  box(oak,brown,-.035,-.006,.04,7.81,.032,4.15);
  plane(oak,wood,-.035,.011,.04,7.81,4.15,true);
  // Model the two window walls in their own coordinate systems.
  for(const [width,angle,px,pz,lights] of [[7.6,0,0,-2,[[-1.82,1.1],[2.62,1.14]]],[4,-pi/2,3.8,0,[[.68,1.52]]]]){
    const r=group(rough,px,0,pz,angle),f=group(timber,px,0,pz,angle),a=group(finish,px,0,pz,angle);
    const panels=(x0,x1,y0,y1)=>{
      const w=x1-x0,h=y1-y0,x=x0+w/2,y=y0+h/2;
      if(w<=0||h<=0)return;
      box(r,cement,x,y,-.120,w,h,.115);
      box(a,plaster,x,y,-.025,w,h,.30);
      const bays=Math.max(1,Math.ceil(w/.415));
      for(let i=0;i<bays;i++){
        const pos=x0+w/bays*i;
        box(r,batting,pos+w/bays*.5,y,-.016,w/bays-.004,h,.089);
        box(f,i%3?lumber:heart,pos+.023,y,.094,.046,h,.115)
      }
      box(f,lumber,x1-.023,y,.094,.046,h,.115)
    };
    let left=-width/2;
    for(const [cx,w] of lights){
      const l=cx-w/2,k=cx+w/2;
      panels(left,l,0,2.47);panels(l,k,0,1.78);panels(l,k,2.335,2.47);left=k;
      for(const x of [l-.074,k+.074])box(f,heart,x,1.235,.093,.049,2.47,.115);
      for(const y of [1.752,2.367])box(f,lumber,cx,y,.094,w,.059,.118);
      for(const wall of [r,a]){
        box(wall,glass,cx,2.058,-.118,w,.556,.058);
        for(const y of [1.808,2.307])box(wall,white,cx,y,-.07,w,.054,.081);
        for(const x of [l+.025,cx,k-.025])box(wall,white,x,2.058,-.066,.05,.55,.086)
      }
      for(const y of [1.781,2.337])box(a,trim,cx,y,.03,w+.058,.038,.233);
      for(const x of [l,k])box(a,white,x,2.059,.022,.03,.56,.22);
      for(let j=0;j<8;j++)box(a,trim,cx,1.86+j*.055,-.029,w-.09,.012,.027).rotation.x=.42;
    }
    panels(left,width/2,0,2.47);
    for(const y of [.009,2.445])box(f,lumber,0,y,.089,width,.056,.127);
    box(a,white,0,.081,.147,width,.143,.045);box(a,trim,0,.161,.144,width,.024,.039);
    box(a,trim,0,2.477,-.026,width+.013,.025,.31)
  }
  box(finish,plaster,3.58,1.233,-.569,.30,2.47,.23);
  box(finish,white,3.568,.08,-.569,.335,.151,.27);
  box(finish,plaster,-3.619,1.232,-1.494,.27,2.47,1);
  box(finish,trim,-3.619,2.477,-1.49,.283,.025,1.02);
  box(finish,plaster,-1.25,2.415,-1.831,4.48,.10,.106);
  // Ceiling I-joists lift away as a group to show the construction below.
  for(let i=0;i<15;i++){
    const x=-3.696+i*.526;
    for(const y of [2.53,2.812])box(joists,lumber,x,y,-.517,.087,.042,2.924);
    box(joists,ply,x,2.67,-.517,.027,.258,2.889);
    for(const z of [-1.924,.891])box(joists,heart,x,2.674,z,.071,.248,.06);
  }
  for(const y of [2.25,2.49])box(joists,iron,0,y,.855,7.6,.031,.16);
  box(joists,iron,0,2.37,.855,7.6,.22,.035);
  box(joists,chrome,.03,2.525,1.334,7.54,.31,.58);
  for(let j=0;j<7;j++)box(joists,ebony,-3.52+j*1.13,2.525,1.334,.012,.322,.59);
  for(let j=0;j<3;j++){
    const x=-1.82+(j-1)*.15,m=[red,black,blue][j],rad=j===1?.039:.018;
    pipe(timber,m,[x,.02,-1.792],[x,.635,-1.792],rad);
    pipe(timber,m,[x,.635,-1.792],[x,.635,-1.638],rad);
    cyl(timber,copper,x,.55,-1.792,rad*1.22,.066)
  }
  for(let j=0;j<5;j++)box(timber,lumber,1.72,.02+.044*j,-.62,2.84+j*.076,.044,.112);
  for(let j=0;j<3;j++)box(timber,heart,1.83,.02+.044*j,-.49,2.91-j*.08,.044,.11);


  // Dark recessed panels below the sill, white doors above it.
  function door(p,x0,x1,y0,y1,z,handle,upper=false){
    const w=x1-x0-.009,h=y1-y0-.009,x=(x1+x0)/2,y=(y1+y0)/2;
    const m=upper?white:shaker,bar=.055;
    box(p,m,x,y,z,w,h,.025);
    for(const sx of [-1,1]){
      box(p,m,x+sx*(w-bar)/2,y,z+.02,bar,h,.018);
      box(p,m,x,y+sx*(h-bar)/2,z+.02,w-2*bar,bar,.018)
    }
    const xx=x+handle*(w/2-.045),yy=handle?(upper?y0+.126:y1-.12):y;
    box(p,black,xx,yy,z+.063,handle?.017:.18,handle?.18:.016,.02);
    for(const sign of [-1,1])box(p,black,xx+(handle?0:sign*.077),yy+(handle?sign*.077:0),z+.048,.017,.018,.031)
  }
  for(const [l,r] of [[-3.525,-.485],[.3,.993]]){
    const width=r-l,x=(l+r)/2;
    box(cases,slate,x,.105,-1.632,width,.18,.49);
    box(cases,ebony,x,.52,-1.59,width,.755,.58);
    box(cases,stone,x,.927,-1.554,width+.013,.051,.697);
  }
  for(const [l,r,d] of [[-3.51,-2.88,1],[-2.88,-2.43,1],[-2.43,-1.82,1],[-1.82,-1.21,-1],[.3,.99,-1]])
    door(cases,l,r,.147,.9,-1.286,d);
  for(let i=0;i<3;i++)door(cases,-1.21,-.49,.147+i*.251,.398+i*.251,-1.286,0);
  const ret=group(cases,-3.5,0,-1.235,pi/2);
  box(ret,slate,-.422,.078,.27,.838,.136,.545);
  box(ret,shaker,-.422,.521,.295,.84,.755,.59);
  box(ret,stone,-.426,.927,.322,.86,.051,.66);
  for(let i=0;i<2;i++)door(ret,-.84+i*.42,-.42+i*.42,.15,.90,.602,i?-1:1);
  box(cases,stone,-1.26,1.362,-1.853,4.49,.819,.046);
  for(const [a,b,bottom,n] of [[-3.49,-2.45,1.47,2],[-1.19,-.485,1.47,2],[-.485,.30,1.687,2],[.30,.99,1.47,1]]){
    const h=2.34-bottom,w=b-a;
    box(cases,cement,(a+b)/2,bottom+h/2,-1.70,w-.004,h,.338);
    box(cases,trim,(a+b)/2,2.347,-1.68,w,.076,.409);
    box(cases,white,(a+b)/2,2.393,-1.67,w+.014,.033,.439);
    for(let i=0;i<n;i++)door(cases,a+i*w/n,a+(i+1)*w/n,bottom,2.337,-1.521,i?-1:1,true)
  }
  // Sink, mixer, receptacles and range.
  box(cases,chrome,-1.82,.957,-1.545,.985,.015,.468);
  box(cases,ebony,-1.82,.968,-1.545,.921,.01,.414);
  box(cases,chrome,-1.82,.974,-1.545,.017,.018,.420);
  cyl(cases,black,-1.82,1.076,-1.809,.024,.248);
  curve(cases,black,[[-1.82,1.134,-1.809],[-1.82,1.31,-1.807],[-1.82,1.396,-1.748],[-1.82,1.4,-1.64],[-1.82,1.27,-1.587]],.021);
  pipe(cases,black,[-1.82,1.057,-1.808],[-1.75,1.17,-1.718],.013);
  for(const x of [-3.11,-.91,.78]){
    box(cases,white,x,1.19,-1.818,.097,.147,.018);
    for(let i=0;i<2;i++)box(cases,cement,x,1.16+i*.05,-1.805,.027,.014,.006)
  }
  const oven=group(cases,-.092,0,-1.55);
  box(oven,chrome,0,.511,0,.751,.839,.668);
  box(oven,black,0,.068,.26,.728,.088,.14);
  box(oven,glazed,0,.95,0,.747,.029,.657);
  for(const x of [-.18,.18])for(const z of [-.14,.14]){
    cyl(oven,shaker,x,.965,z,.129,.007);cyl(oven,glazed,x,.97,z,.119,.006)
  }
  box(oven,black,0,.479,.34,.68,.455,.017);
  box(oven,glazed,0,.50,.35,.62,.338,.009);
  for(let i=0;i<3;i++)box(oven,shaker,0,.41+i*.076,.359,.55,.009,.005);
  box(oven,ebony,0,.815,.34,.309,.105,.019);
  for(const x of [-.307,-.209,.209,.307])cyl(oven,chrome,x,.821,.353,.039,.048).rotation.x=pi/2;
  for(const y of [.206,.707])box(oven,chrome,0,y,.385,.682,.033,.05);
  box(oven,chrome,0,1.628,-.066,.767,.111,.503);
  box(oven,ebony,0,1.629,.187,.235,.05,.017);
  box(oven,black,0,1.57,-.055,.673,.012,.35);
  const shine=mat(0xfff7e8,{emissive:0xfff4c4});
  for(const x of [-.27,.27])cyl(oven,shine,x,1.557,.08,.039,.015);
  const lamp=new T.PointLight(0xffd2a0,.065,.92,1.4);
  lamp.position.set(-.1,1.482,-1.382);scene.add(lamp);

  // Combine static meshes by material so that rotating the study is inexpensive.
  function batch(root) {
    root.updateMatrixWorld(true);
    let parts=new Map();
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      if(!parts.has(obj.material))parts.set(obj.material,{position:[],normal:[],uv:[],index:[]});
      const target=parts.get(obj.material),geo=obj.geometry.clone().applyMatrix4(obj.matrixWorld);
      const offset=target.position.length/3;
      for(const key of ['position','normal','uv'])for(const v of geo.attributes[key].array)target[key].push(v);
      if(geo.index)for(const k of geo.index.array)target.index.push(k+offset);
      else for(let i=0;i<geo.attributes.position.count;i++)target.index.push(offset+i);
      geo.dispose()
    });
    root.clear();
    for(const [mat,info] of parts.entries()){
      const geo=new T.BufferGeometry();geo.setIndex(info.index);
      for(const key of ['position','normal','uv'])geo.setAttribute(key,new T.Float32BufferAttribute(info[key],key==='uv'?2:3));
      mesh(root,geo,mat,0,0,0)
    }
  }

  const all=[deck,oak,rough,timber,joists,finish,cases];
  for(const g of all){
    batch(g);
    g.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=g!==oak&&g!==deck}})
  }
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const sky=new T.HemisphereLight(0xfaf8f7,0xd1c2b5,1.61),sun=new T.DirectionalLight(0xfff9ef,2.07);
  sun.position.set(-5.4,7.6,3.54);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-5.24,right:5.24,top:4.55,bottom:-4.55,near:.5,far:23});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00025;sun.shadow.normalBias=.009;
  const fill=new T.DirectionalLight(0xe7f1ff,.74);fill.position.set(2,4,-4);
  scene.add(sky,sun,fill);

  const sizes=new Map(all.map(g=>[g,new T.Box3().setFromObject(g)]));
  function frame({angle,tilt,focus,zoom=1,lift=.82}){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(2,devicePixelRatio,2450/Math.max(width,height));
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
      renderer.setPixelRatio(ratio);renderer.setSize(width,height,false)
    }

    const built=focus==='room';
    rough.visible=joists.visible=!built;
    joists.position.y=1.64*lift;
    timber.visible=focus==='frame';
    finish.visible=oak.visible=cases.visible=lamp.visible=built;
    cam.position.set(22*Math.sin(angle)*Math.cos(tilt),22*Math.sin(tilt),22*Math.cos(angle)*Math.cos(tilt));
    cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
    const bounds=new T.Box3();
    for(const [g,size] of sizes)if(g.visible){
      const b=size.clone();if(g===joists)b.translate(g.position);
      bounds.union(b.applyMatrix4(cam.matrixWorldInverse))
    }
    const sz=bounds.getSize(vec()),center=bounds.getCenter(vec()),aspect=width/height;
    const half=Math.max(sz.x/aspect,sz.y)*.518/zoom;
    cam.left=center.x-half*aspect;cam.right=center.x+half*aspect;
    cam.top=center.y+half;cam.bottom=center.y-half;
    cam.updateProjectionMatrix();renderer.render(scene,cam)
  }
  return frame
}
