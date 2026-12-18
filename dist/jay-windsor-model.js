// Windsor dining room, inferred from the site photographs. Units are relative.
// The storefront and the wall closest to the observer are section cuts.
export function windsorRoom(T, canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-8,8,6,-6,.1,110);
  const pi=Math.PI, vec=(...p)=>new T.Vector3(...p);
  let seed=9264;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const group=(parent=scene,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g};
  const base=group(),north=group(),west=group(),east=group(),roof=group(),front=group();
  const material=(color,settings={})=>new T.MeshStandardMaterial({color,roughness:.74,...settings});
  const pale=material(0xfffcf4), white=material(0xfffdfa), plaster=material(0xf0e9dc),edge=material(0xcebc9f);
  const coal=material(0x21222a),dark=material(0x403b3c), black=material(0x11131b,{roughness:.23});
  const chrome=material(0xaaaeb0,{metalness:.4}), gold=material(0xba894b,{metalness:.32});
  const yellow=material(0xffc224),blue=material(0x203b9d),bench=material(0x6687b4),skin=material(0x5378ad),turquoise=material(0x0ca7bb);
  const light=new T.MeshBasicMaterial({color:0xffefbd});
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,16);
  function mesh(p,g,m,x,y,z) {
    const q=new T.Mesh(g,m);q.position.set(x,y,z);p.add(q);return q
  }
  function box(p,m,x,y,z,w,h,d) {const q=mesh(p,cube,m,x,y,z);q.scale.set(w,h,d);return q}
  function cyl(p,m,x,y,z,r,h) {const q=mesh(p,rod,m,x,y,z);q.scale.set(r,h,r);return q}
  function texture(w,h,fn){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    fn(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t
  }
  function panel(p,m,x,y,z,w,h,angle=0) {
    const q=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);q.rotation.y=angle;return q
  }
  const picture=map=>material(0xffffff,{map});
  const floor=texture(1536,2304,(c,w,h)=>{
    c.fillStyle='#886b56';c.fillRect(0,0,w,h);c.translate(w/2,h/2);c.rotate(-pi/4);
    const a=55,n=5;
    function board(x,y,turn) {
      c.save();c.translate(x*a,y*a);if(turn)c.rotate(pi/2);
      const t=rnd();c.fillStyle='hsl('+(27+9*rnd())+',38%,'+(57+22*t)+'%)';
      c.fillRect(.3,.3,n*a-.65,a-.65);
      for(let i=0;i<85;i++) {
        c.fillStyle=rnd()<.5?'#54331614':'#fff8db33';c.fillRect(rnd()*a*n,rnd()*a,7+rnd()*110,.4+rnd()*.8);
      }c.restore()
    }
    for(let i=-31;i<31;i++)for(let j=-7;j<=7;j++){
      const x=i+n*j,y=-i+n*j;board(x,y,false);board(x+n+1,y,true)
    }
    c.resetTransform();
    const shade=(x,z,r,d,alpha)=>{
      c.save();c.translate(w*(.5+x/7.4),h*(.5+z/11));c.scale(r*206,d*206);
      const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(32,17,13,'+alpha+')');g.addColorStop(1,'rgba(32,17,13,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
    };
    for(let i=0;i<4;i++)shade(2.62,-2.96+i*1.95,1.77,1.5,.46);
    for(let i=0;i<3;i++)shade(-2.85,1.45+1.12*i,1.8,1.25,.4);
    shade(-1.48,-2.35,1.2,5,.51);shade(-2.45,-4.85,4,1.26,.47);
    const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#44281377');g.addColorStop(.06,'#44281300');g.addColorStop(.94,'#44281300');g.addColorStop(1,'#44281377');c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  box(base,edge,0,-.13,0,7.42,.24,11.02);box(base,coal,0,-.238,0,7.44,.038,11.04);
  panel(base,picture(floor),0,.002,0,7.4,11).rotation.x=-pi/2;
  // The rear service junction, glass cooler, door and blue greeting panel.
  box(north,plaster,0,1.85,-5.54,7.52,3.7,.16);
  box(north,coal,0,3.71,-5.54,7.54,.06,.17);
  box(north,dark,-1.88,1.215,-5.43,1.17,2.43,.08);box(north,pale,-1.88,1.19,-5.38,1.06,2.36,.05);
  box(north,coal,-1.88,1.51,-5.343,.27,.47,.03);box(north,chrome,-1.48,1.06,-5.333,.16,.04,.06);
  box(north,coal,.78,1.3,-5.428,1.17,2.6,.04);
  box(north,blue,2.46,1.85,-5.31,1.34,3.7,.37);
  const welcome=texture(312,540,c=>{
    c.fillStyle='#163997';c.fillRect(0,0,312,540);c.textAlign='center';c.fillStyle='#ffe293';c.font='bold 92px Georgia';c.fillText('JB',156,219);
    c.font='bold 33px Arial';c.fillText('WELCOME',156,285);c.font='26px Arial';c.fillText('WINDSOR',156,350);
  });
  panel(north,picture(welcome),2.46,2,-5.118,1.19,2.04);
  box(north,dark,2.46,.48,-4.89,1.31,.96,.53);box(north,pale,2.46,.98,-4.89,1.35,.045,.55);
  box(north,chrome,-.65,1.06,-5.05,.86,2.12,.74);
  box(north,coal,-.65,1.06,-4.665,.77,1.81,.05);
  for(let i=0;i<5;i++){
    box(north,chrome,-.65,.32+i*.32,-4.625,.73,.035,.06);
    for(let j=0;j<5;j++)cyl(north,[yellow,bench,turquoise,pale,blue][(i+j)%5],-.922+j*.139,.438+i*.32,-4.603,.045,.19)
  }
  // Left-hand counter and three two-tops along the planted wall.
  box(west,white,-3.765,1.85,0,.13,3.7,11.1);
  box(west,coal,-3.765,3.71,0,.14,.06,11.12);
  box(west,dark,-3.59,.61,2.69,.21,1.22,4.05);
  const foliage=texture(768,576,(c,w,h)=>{
    c.fillStyle='#1e382d';c.fillRect(0,0,w,h);
    for(let i=0;i<14000;i++){
      c.save();c.translate(rnd()*w,rnd()*h);c.rotate(rnd()*6);
      c.fillStyle='hsl('+(74+rnd()*74)+','+(31+rnd()*31)+'%,'+(10+Math.pow(rnd(),2)*44)+'%)';
      c.beginPath();c.ellipse(0,0,2+rnd()*4,4+rnd()*12,0,0,pi*2);c.fill();c.restore()
    }
  });
  panel(west,picture(foliage),-3.536,2.435,2.69,4.05,2.55,pi/2);
  const greens=[0x364d26,0x536d39,0x286043,0x49662b,0x587e3e,0x23543f].map(m=>material(m));
  const sprig=new T.IcosahedronGeometry(1,0);
  for(let i=0;i<230;i++){
    const q=mesh(west,sprig,greens[i%6],-3.55,1.3+rnd()*2.24,.78+rnd()*3.8);
    q.scale.set(.055+rnd()*.085,.03+rnd()*.095,.045+rnd()*.065);q.rotation.x=rnd()*pi;
  }
  const emblem=texture(320,320,(c)=>{
    c.beginPath();c.moveTo(160,307);c.bezierCurveTo(86,249,20,220,20,128);c.bezierCurveTo(20,17,114,14,160,70);c.bezierCurveTo(202,16,300,16,300,128);c.bezierCurveTo(300,221,233,255,160,307);c.fillStyle='#ffcd19';c.fill();c.lineWidth=15;c.strokeStyle='#ac2124';c.stroke();c.fillStyle='#be321d';c.textAlign='center';c.font='bold 124px Georgia';c.fillText('JB',160,194)
  });
  const badge=material(0xffffff,{map:emblem,alphaTest:.4});
  panel(west,badge,-3.31,2.47,2.69,.69,.69,pi/2);
  const screens=texture(960,180,(c,w,h)=>{
    c.fillStyle='#26272d';c.fillRect(0,0,w,h);
    for(let j=0;j<5;j++){
      const a=j*192;c.fillStyle='#0f1418';c.fillRect(a,0,5,h);c.fillStyle='#ffcb30';c.fillRect(a+16,16,126,8);
      for(let i=0;i<10;i++){c.fillStyle='#eaddcd';c.fillRect(a+16,38+i*11,40+rnd()*51,4)}
      for(let i=0;i<2;i++){c.beginPath();c.arc(a+141,60+i*65,28,0,pi*2);c.fillStyle=i?'#c48f61':'#d3ad57';c.fill()}
    }
  });
  panel(west,picture(screens),-3.67,2.63,-2.1,4.5,.84,pi/2);
  box(base,white,-3.38,.48,-2.25,.63,.94,5.21);box(base,black,-3.36,.978,-2.25,.7,.062,5.25);
  for(let i=0;i<8;i++)cyl(base,i%2?chrome:dark,-3.37,1.12,-3+i*.3,.09,.25);
  box(base,coal,-1.32,.54,-1.86,.74,1.08,4.82);box(base,white,-.93,.55,-1.86,.06,.89,4.64);
  box(base,light,-.89,1.015,-1.86,.044,.038,4.67);box(base,black,-1.32,1.086,-1.86,.95,.08,4.92);
  box(base,white,-.73,.53,-4,1.25,1.06,.59);box(base,black,-.73,1.085,-4,1.37,.08,.74);
  panel(base,badge,-.862,.56,-1.76,.57,.57,pi/2);
  box(base,black,-1.31,1.29,-1.35,.09,.32,.15);box(base,coal,-1.31,1.5,-1.35,.055,.36,.54).rotation.z=.24;
  box(base,light,-1.28,1.5,-1.35,.017,.31,.5).rotation.z=.24;
  cyl(base,chrome,-1.22,1.18,-.74,.119,.14);
  // Low cut along the near wall keeps the seating visible in the axonometric.
  box(east,plaster,3.74,1.85,0,.14,3.7,11.1);box(east,dark,3.64,.61,0,.14,1.22,11);
  box(east,coal,3.74,3.72,0,.16,.06,11.14);
  const print=texture(1024,272,(c,w,h)=>{
    c.fillStyle='#fff2d1';c.fillRect(0,0,w,h);c.strokeStyle='#506878';
    for(let i=0;i<65;i++){
      const x=rnd()*w,y=(.22+rnd()*.6)*h;
      c.fillStyle=['#9dcaaa','#e4c459','#dc7450','#e6e2b9','#95cacf'][i%5];
      c.beginPath();c.moveTo(x-30,y);c.lineTo(x,y-40);c.lineTo(x+30,y);c.lineTo(x+30,y+70);c.lineTo(x-30,y+70);c.fill();c.stroke()
    }
  });
  panel(east,picture(print),3.58,2.14,.6,5.2,1.38,-pi/2);
  box(base,dark,3.72,.085,0,.085,.16,11);
  box(front,coal,0,.03,5.48,7.42,.085,.1);
  for(let i=0;i<4;i++)box(front,coal,-3.6+i*1.35,.36,5.46,.052,.72,.072);
  box(base,white,-1.72,1.062,5.16,3.39,.07,.5);
  for(let x of [-3.32,-.15])box(base,coal,x,.51,5.16,.06,1.03,.32);
  for(let i=0;i<3;i++){
    const x=-2.96+i*1.16;
    cyl(base,coal,x,.055,4.61,.22,.06);cyl(base,coal,x,.4,4.61,.032,.71);
    cyl(base,turquoise,x,.78,4.61,.23,.098);box(base,turquoise,x,.99,4.81,.37,.42,.08)
  }
  function table(x,z,w=.9,d=.76){
    box(base,black,x,.034,z,.46,.046,.46);cyl(base,gold,x,.38,z,.051,.71);
    box(base,white,x,.76,z,w,.058,d)
  }
  const seatBack=new T.CylinderGeometry(.32,.283,.42,20,1,true,-1.46,2.92);
  const inner=material(0xfff3dd,{side:T.DoubleSide}),outer=material(0x6488b9,{side:T.DoubleSide});
  function chair(x,z,a){
    let g=group(base,x,0,z);g.rotation.y=a;
    cyl(g,skin,0,.421,0,.294,.112);cyl(g,pale,0,.485,0,.278,.047);
    mesh(g,seatBack,outer,0,.644,0);mesh(g,seatBack,inner,0,.65,0).scale.set(.947,1,.947);
    for(let xx of [-1,1])for(let zz of [-1,1]){
      const leg=cyl(g,coal,.181*xx,.22,zz*.181,.016,.407);leg.rotation.z=xx*.147;leg.rotation.x=-zz*.147;
      cyl(g,gold,xx*.209,.036,zz*.21,.018,.072)
    }
  }
  for(let i=0;i<3;i++){
    const z=1.305+i*1.18;
    box(base,coal,-3.152,.182,z,.592,.35,1.145);box(base,bench,-3.155,.424,z,.665,.133,1.144);box(base,bench,-3.401,.73,z,.152,.62,1.145);
    box(base,skin,-3.313,.685,z,.064,.045,1.145);table(-2.53,z,.891,.85);chair(-1.74,z,pi/2)
  }
  for(let i=0;i<4;i++){
    const z=-2.78+1.949*i;table(2.61,z,1.385,.78);
    for(const x of [2.246,2.983]){chair(x,z-.596,pi);chair(x,z+.596,0)}
  }
  // Each panel has a wave edge, extruded thickness and two suspension points.
  function bank(cx,cz,turn,len,spacing,clrs){
    const g=group(roof,cx,0,cz);g.rotation.y=turn;
    const y=t=>.087*Math.sin((t+.03)*pi*2)+.024*Math.sin(t*pi*4);
    const path=new T.Shape();
    for(let i=0;i<=54;i++)path[i?'lineTo':'moveTo'](len*(i/54-.5),y(i/54));
    for(let i=54;i>=0;i--)path.lineTo(len*(i/54-.5),y(i/54)+.261);
    path.closePath();
    const blade=new T.ExtrudeGeometry(path,{depth:.042,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1});
    for(let i=0;i<clrs.length;i++){
      const z=(i-(clrs.length-1)/2)*spacing;
      mesh(g,blade,clrs[i]==='y'?yellow:blue,0,3.03,z-.021);
      for(let side of [-1,1]){
        const t=.5+side*.337,top=3.29+y(t);
        cyl(g,chrome,side*.337*len,(top+3.94)/2,z,.007,3.94-top)
      }
    }
    for(let s of [-1,1])box(g,coal,s*.337*len,3.956,0,.048,.054,spacing*clrs.length+.26);
    for(let s of [-1,1]){
      const z=s*(spacing*(clrs.length-1)/2+.27);
      box(g,coal,0,3.485,z,len+.43,.054,.049);
      for(let j=-2;j<=2;j++){
        cyl(g,coal,j*len*.229,3.38,z,.061,.21);cyl(g,light,j*len*.229,3.27,z,.05,.018)
      }
    }
  }
  bank(-1.69,3.14,pi/2,3.62,.322,'byyybbyyyb');bank(1.63,-1.71,0,3.63,.36,'bbybbybbyb');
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
  for(const g of [base,west,north,east,roof,front])batch(g);
  scene.add(new T.HemisphereLight(0xfff9ef,0xfff7ed,1.55));
  const lightAt=(x,y,z,intensity,color)=>{const q=new T.DirectionalLight(color,intensity);q.position.set(x,y,z);scene.add(q)};
  lightAt(5,8,5,1.99,0xfff7f0);lightAt(-3,4,-4,1.05,0xe5efff);
  const corners=(xmin,xmax,ymin,ymax,zmin,zmax)=>{
    let list=[];for(const x of [xmin,xmax])for(const y of [ymin,ymax])for(const z of [zmin,zmax])list.push(vec(x,y,z));
    return list
  };
  const frame=corners(-3.81,3.81,-.29,3.76,-5.68,5.6);
  const top=corners(-3.64,3.67,2.86,4.04,-3.83,5.13);
  return function paint({angle,tilt,lift,focus,zoom=1}){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(2,devicePixelRatio,2450/Math.max(width,height));
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
      renderer.setPixelRatio(ratio);renderer.setSize(width,height,false)
    }
    const detail=focus==='roof',plan=focus==='plan';
    // Remove the near walls as the visitor orbits around the model.
    base.visible=front.visible=!detail;
    west.visible=!detail&&(Math.sin(angle)>-.075||plan);
    north.visible=!detail&&(Math.cos(angle)>-.075||plan);
    east.visible=!detail&&(Math.sin(angle)<-.17||plan);
    roof.visible=!plan;roof.position.y=detail?0:lift*2.82;
    cam.position.set(30*Math.sin(angle)*Math.cos(tilt),30*Math.sin(tilt),30*Math.cos(angle)*Math.cos(tilt));
    cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
    const bounds=new T.Box3();
    for(const q of detail?[]:frame)bounds.expandByPoint(q.clone().applyMatrix4(cam.matrixWorldInverse));
    if(!plan)for(const p of top)bounds.expandByPoint(p.clone().add(roof.position).applyMatrix4(cam.matrixWorldInverse));
    const sz=bounds.getSize(vec()),center=bounds.getCenter(vec()),aspect=width/height;
    const half=Math.max(sz.x/aspect,sz.y)*.525/zoom;
    cam.left=center.x-half*aspect;cam.right=center.x+half*aspect;cam.top=center.y+half;cam.bottom=center.y-half;
    cam.updateProjectionMatrix();renderer.render(scene,cam)
  }
}
