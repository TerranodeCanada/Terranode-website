import { batch } from './rouge-geometry.js';
// Royal Rouge, a photographic interpretation in relative units. Each zone can be
// cut away independently. The two-tone stone and lighting are illustrative.
export function kitchen(T,canvas,plate){
  const parts=buildKitchen(T,canvas,plate);
  let part=parts.next();
  while(!part.done)part=parts.next();
  return part.value;
}
export function* buildKitchen(T,canvas,plate){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:!plate,powerPreference:plate?'high-performance':'default'});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-5,5,4,-4,.1,65);
  plate?.attach(renderer,scene);
  const pi=Math.PI,vec=(...p)=>new T.Vector3(...p);
  let seed=78431;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  function group(parent=scene,x=0,y=0,z=0,yaw=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.y=yaw;return g
  }
  const section=group(),floor=group(),back=group(),side=group(),west=group(),island=group(),cafe=group();
  const mat=(color,settings={})=>new T.MeshStandardMaterial({color,roughness:.65,...settings});
  const paint=mat(0xfff9ea),trim=mat(0xfffdf6),inside=mat(0xdbd0bc),plaster=mat(0xd6c7b3),stone=mat(0xf5eedf);
  const gap=mat(0x938571),brass=mat(0xc59851,{metalness:.34,roughness:.29}),steel=mat(0x9f9c93,{metalness:.28}),inox=mat(0xc8c7bf,{metalness:.23});
  const leather=mat(0x202d31),seam=mat(0x384344),dark=mat(0x151d20),glass=mat(0x252c2a,{roughness:.17}),red=mat(0x8c3023);
  const lined=mat(0xf6ece0),wood=mat(0xb39868),lit=mat(0xead9b0,{emissive:0xfab34e});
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
    const c=plate?.surface?.(w,h)||document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());return t
  }
  yield;
  // Layered noise bends a band of translucent material around opaque deposits.
  const grain=Float32Array.from({length:65536},()=>random()-.5);
  const blend=(a,b,t)=>a+(b-a)*t;
  function noise(x,y){
    let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    u*=u*(3-2*u);v*=v*(3-2*v);i=(i+257*j)&65535;
    return blend(blend(grain[i],grain[i+1&65535],u),blend(grain[i+257&65535],grain[i+258&65535],u),v)
  }
  const deposits=[[.48,.84,.049],[.918,.48,.052],[.89,.36,.036],[.96,.51,.019],[.23,.23,.012]];
  const veins=texture(512,1024,(ctx,w,h)=>{
    // The homepage caches these exact pixels. Keep the seeded sequence
    // above intact because the following tiles also draw from it.
    if(plate?.veins){ctx.drawImage(plate.veins,0,0);return}
    const data=ctx.createImageData(w,h),d=data.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h;
      let a=0,b=0;
      for(let k=1;k<=64;k*=2){
        a+=noise((u*3+v)*k,8*v*k)/Math.pow(k,.76);
        b+=noise((v*4-u*2)*k,(u+v*7)*k)/Math.pow(k,.8)
      }
      const band=v-.6+.16*Math.sin(5.9*u-.8)+.085*a+.021*b;
      const seam=Math.min(Math.abs(band),Math.abs(u-.46+a*.1-.35*(v-.8)),Math.abs(v-.14-.22*u+.04*b));
      let l=band<0?142+69*a+61*b-24*Math.cos(27*b+8*a):194+20*b+7*a;
      l-=Math.max(0,1-seam*120)*(band>0?85:48);
      if(Math.abs(band)<.035)l-=41*(1-26*Math.abs(band));
      for(const [p,q,r] of deposits)if((u-p)**2+4*(v-q)**2<r*r*(1+.85*a+.57*b+.32*noise(140*u,200*v)))l=38+25*b+28*noise(130*u,100*v);
      let o=4*(x+y*w);
      d[o]=l+7;d[o+1]=l;d[o+2]=l-(band<0?19:5);d[o+3]=255
    }
    ctx.putImageData(data,0,0)
  });
  const crystal=mat(0xffffff,{map:veins,emissiveMap:veins,emissive:0xffecc4,roughness:.26});
  const glow=texture(192,288,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h*.16,2,w/2,h*.16,h*.88);
    g.addColorStop(0,'#fffbe7');g.addColorStop(.44,'#efcb8e');g.addColorStop(1,'#827961');
    c.fillStyle=g;c.fillRect(0,0,w,h)
  });
  const pane=mat(0xffffff,{map:glow,emissiveMap:glow,emissive:0xffcd73});
  function door(p,x,y,z,w,h,style='plain',hand=1){
    box(p,paint,x,y,z,w-.009,h-.009,.036);
    const a=w-.1,b=h-.105;
    if(style==='glass'){
      box(p,dark,x,y,z+.021,a,b,.014);
      plane(p,pane,x,y,z+.029,a-.018,b-.018);
      for(const i of [-1,1])curve(p,dark,[-1,-.7,0,.7,1].map(t=>[x+i*a*(.48-.65*(1-t*t)),y+t*(b-.01)/2,z+.033]),.006);
    }else if(b>.07){
      box(p,inside,x,y,z+.019,a+.01,b+.01,.008);box(p,trim,x,y,z+.024,a,b,.01)
    }
    if(style==='drawer')box(p,brass,x,y,z+.05,Math.min(w*.56,.35),.019,.025);
    else if(hand)box(p,brass,x+hand*(w/2-.043),y+(y>1?-.24:.21)*h,z+.045,.017,Math.min(.21,h*.43),.026)
  }
  function bank(p,x,y,z,w,h,count,kind='plain'){
    box(p,gap,x,y,z-.18,w,h,.35);
    const d=w/count;
    for(let i=0;i<count;i++)door(p,x-w/2+d*(i+.5),y,z,d,h,kind,i%2?-1:1)
  }
  function drawers(p,x,z,w,n=3){
    for(let i=0;i<n;i++)door(p,x,.1+(.5+i)*.78/n,z,w,.78/n,'drawer')
  }
  const tile=texture(1024,1152,(c,w,h)=>{
    c.fillStyle='#e1dace';c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++)for(let j=0;j<9;j++){
      c.save();c.translate(i*128,j*128);
      c.fillStyle=['#f5f0e8','#ebe7df','#f3eee6','#f2ebe1'][Math.floor(random()*4)];c.fillRect(.5,.5,127,127);
      c.beginPath();c.rect(0,0,128,128);c.clip();
      for(let a=0;a<6;a++){
        const k=random()*210;
        c.beginPath();c.moveTo(k,0);
        for(let y=5;y<=132;y+=4)c.lineTo(k-.45*y+noise(y*.05,k)*9+random()*3,y);
        c.strokeStyle=a%2?'#8d817621':'#a3917a19';c.lineWidth=random()*3;c.stroke()
      }
      c.restore()
    }
    function shade(x,y,w,h,b){
      c.fillStyle='#36200577';c.filter='blur('+b+'px)';c.fillRect(x,y,w,h);c.filter='none'
    }
    shade(338,370,246,610,24);shade(0,0,w,154,29);shade(873,0,270,1020,24);
    for(let i=0;i<4;i++)shade(245,392+143*i,94,105,18)
  });
  box(floor,dark,0,-.13,0,5.14,.065,5.78);box(floor,plaster,0,-.048,0,5.13,.098,5.77);
  plane(floor,mat(0xffffff,{map:tile}),0,.003,0,5.12,5.76,true);
  yield;
  // Island. End doors face the coffee station. Storage opens into the working aisle.
  const bench=group(island,-.24,0,.41);
  box(bench,gap,.076,.455,0,1.03,.9,3.16);
  for(const s of [-1,1]){
    const end=group(bench,0,0,s*1.57,s<0?pi:0);
    box(end,paint,0,.46,0,1.24,.89,.092);
    box(end,inside,0,.042,0,1.27,.08,.148);
    box(end,trim,0,.097,0,1.25,.04,.13);
    for(const d of [-1,1]){
      door(end,d*.19,.505,.06,.375,.766,s>0?'glass':'plain',-d);
      door(end,d*.496,.5,.049,.219,.775,'plain',0)
    }
  }
  const storage=group(bench,.591,0,0,pi/2);
  drawers(storage,.97,.006,1.054);drawers(storage,-.08,.006,1.024);
  door(storage,-1.038,.24,.006,.86,.28,'drawer');
  box(storage,steel,-1.038,.638,.013,.85,.502,.06);box(storage,glass,-1.038,.636,.05,.763,.391,.025);
  box(storage,inox,-1.038,.78,.092,.746,.031,.045);
  box(bench,trim,-.468,.492,0,.052,.824,3.11);
  for(let i=0;i<4;i++)door(group(bench,-.51,0,-1.11+i*.74,-pi/2),0,.5,0,.73,.755,'plain',0);
  // Keep the worktop, glass and metal flush while lifting them off the base.
  const worktop=plate?group(scene,-.24,0,.41):bench;
  const slabEdge=plate?stone.clone():stone;
  box(worktop,slabEdge,0,.933,0,1.33,.075,3.39);
  plane(worktop,crystal,0,.972,0,1.332,3.39,true);
  const hobX=plate ? .247 : .146,hobZ=plate ? -.326 : -.53,hobW=plate ? .681 : .57;
  box(worktop,glass,hobX,.982,hobZ,hobW,.018,.81);
  for(const s of [-1,1])box(worktop,steel,hobX,.993,hobZ+s*.404,hobW,.006,.006);
  function rounded(p,m,x,y,z,w,d,h,r){
    const s=new T.Shape();s.moveTo(r,0);s.lineTo(w-r,0);s.quadraticCurveTo(w,0,w,r);s.lineTo(w,d-r);s.quadraticCurveTo(w,d,w-r,d);
    s.lineTo(r,d);s.quadraticCurveTo(0,d,0,d-r);s.lineTo(0,r);s.quadraticCurveTo(0,0,r,0);
    const q=mesh(p,new T.ExtrudeGeometry(s,{depth:h,bevelThickness:.014,bevelSize:.012,bevelSegments:4}),m,x-w/2,y,z+d/2);q.rotation.x=-pi/2
  }
  for(let i=0;i<4;i++){
    const stool=group(bench,-.865,0,-1.08+.72*i);
    for(const a of [-1,1])for(const b of [-1,1]){
      const q=cyl(stool,brass,.19*a,.352,b*.207,.014,.678);q.rotation.z=a*.09;q.rotation.x=-b*.078
    }
    rounded(stool,seam,0,.66,0,.478,.511,.035,.068);
    rounded(stool,leather,0,.698,0,.47,.503,.057,.082);
    rounded(stool,leather,-.213,.714,0,.074,.49,.237,.038);
    box(stool,brass,.201,.24,0,.024,.02,.438);
    for(const a of [-1,1])box(stool,brass,0,.24,a*.217,.41,.019,.017)
  }
  yield;
  // North elevation. Timber-coloured reveals and brass pulls break up the white faces.
  box(back,plaster,0,1.36,-2.913,5.18,2.72,.106);
  box(back,paint,0,2.73,-2.913,5.2,.048,.124);
  const rangeX=-.19;
  for(const [x,w] of [[-1.65,1.79],[1.054,1.36]]){
    box(back,inside,x,.45,-2.518,w,.89,.66);
    box(back,stone,x,.916,-2.51,w,.06,.766);
    box(back,lined,x,1.245,-2.849,w,.62,.053);
    drawers(back,x-w*.25,-2.17,w/2);bank(back,x+w*.25,.49,-2.17,w/2,.78,2);
    bank(back,x,2.061,-2.426,w,1.074,4);
    const edge=x<0?x-w*.125:x+w*.125;
    door(back,edge,2.061,-2.39,w/4,1.074,'glass',-1);
    box(back,trim,x,2.62,-2.622,w+.018,.047,.505);
    box(back,lit,x,1.52,-2.588,w-.04,.02,.224)
  }
  const cooker=group(back,rangeX,0,-2.49);
  box(cooker,steel,0,.498,0,1.081,.912,.721);box(cooker,glass,0,.43,.37,.98,.565,.023);
  box(cooker,inox,0,.69,.414,.944,.054,.053);
  for(let i=0;i<6;i++){
    const x=(i%3-1)*.326,z=i<3?.126:-.165;
    box(cooker,dark,x,.974,z,.315,.026,.268);cyl(cooker,steel,x,.995,z,.086,.025);
    cyl(cooker,red,(i-2.5)*.171,.844,.4,.046,.075).rotation.x=pi/2
  }
  plane(cooker,crystal,0,1.82,-.303,1.13,1.717);
  box(cooker,steel,0,1.82,.048,1.14,.102,.716);
  box(cooker,lit,0,1.76,.007,1.04,.018,.642);
  const hood=mesh(cooker,new T.CylinderGeometry(.32,.765,.67,4),inox,0,2.197,.059);
  hood.rotation.y=pi/4;hood.scale.z=.61;box(cooker,steel,0,2.58,-.118,.46,.185,.456);
  cyl(cooker,brass,-.214,1.474,-.279,.038,.116).rotation.x=pi/2;
  box(cooker,brass,0,1.473,-.206,.42,.022,.022);cyl(cooker,brass,.192,1.425,-.206,.017,.114);
  yield;
  // Sink wall, with a tall refrigerator and the pantry turning the corner.
  box(side,plaster,2.598,1.359,-.341,.102,2.718,5.16);
  box(side,paint,2.598,2.737,-.341,.12,.04,5.19);
  const run=group(side,2.526,0,0,-pi/2);
  box(run,inside,-1.66,.458,.359,2.385,.886,.705);
  box(run,stone,-1.66,.911,.375,2.383,.068,.803);
  bank(run,-1.71,.49,.718,1.095,.779,2);
  box(run,inox,-.889,.48,.732,.727,.811,.05);box(run,steel,-.889,.793,.78,.634,.04,.035);
  plane(run,crystal,-1.664,1.25,.023,1.09,.627);
  bank(run,-1.667,2.068,.436,1.106,1.076,2,'glass');
  bank(run,-.809,2.068,.436,.613,1.076,1);
  box(run,paint,-1.66,2.62,.235,2.37,.046,.52);
  box(run,lit,-1.339,1.52,.334,1.655,.016,.17);
  box(run,steel,-1.664,.952,.447,.876,.01,.489);
  for(const s of [-1,1])box(run,glass,-1.664+s*.209,.96,.447,.4,.009,.436);
  curve(run,brass,[[-1.68,.949,.171],[-1.68,1.295,.17],[-1.68,1.368,.277],[-1.68,1.338,.384],[-1.68,1.239,.411]],.017);
  box(run,inside,.561,1.298,.374,2.088,2.598,.748);
  for(const x of [-.149,1.28]){
    bank(run,x,1.375,.77,.466,2.403,1);box(run,brass,x,1.174,.827,.022,.417,.031)
  }
  box(run,steel,.563,1.064,.772,1.104,2.128,.206);
  for(const s of [-1,1]){
    box(run,inox,.563+.273*s,1.445,.893,.532,1.302,.063);
    box(run,steel,.563+.273*s,.419,.893,.532,.715,.063);
    box(run,s>0?glass:dark,.563+.273*s,s>0?1.52:1.319,.933,s>0?.465:.263,s>0?.923:.422,.029);
    box(run,brass,.563+.059*s,1.221,.965,.023,.596,.046)
  }
  bank(run,.563,2.369,.771,1.096,.47,2);
  box(run,trim,.557,2.616,.431,2.116,.062,.909);
  const nook=group(cafe,1.912,0,1.588);
  box(nook,inside,0,.45,.317,1.276,.886,.637);box(nook,stone,0,.911,.348,1.317,.069,.729);
  bank(nook,0,.379,.646,1.269,.566,2);bank(nook,0,.772,.646,1.269,.198,2,'drawer');
  box(nook,lined,0,1.826,.024,1.275,1.751,.065);
  for(const s of [-1,1])box(nook,paint,s*.624,1.891,.241,.045,1.482,.482);
  for(const h of [1.562,1.862,2.594])box(nook,trim,0,h,.263,1.306,.069,.527);
  bank(nook,0,2.23,.47,1.239,.692,3,'glass');box(nook,lit,0,1.512,.255,1.17,.018,.25);
  for(const x of [-.418,-.176]){
    cyl(nook,red,x,1.089,.386,.091,.269);cyl(nook,wood,x,1.284,.386,.108,.177);cyl(nook,red,x,1.391,.386,.115,.04)
  }
  box(nook,dark,.191,1.12,.259,.257,.349,.247);cyl(nook,steel,.191,1.042,.439,.104,.158);
  box(nook,glass,.19,1.286,.373,.273,.066,.285);
  for(const x of [-.341,.341]){cyl(nook,wood,x,1.682,.26,.108,.169);cyl(nook,steel,x,1.772,.26,.118,.023)}
  // Leave the glazing open on the section cut.
  const windows=group(west,-2.584,0,0,pi/2);
  for(const [z,w] of [[-2.53,.694],[2.78,.21],[.244,.197]])box(windows,plaster,-z,1.354,0,w,2.708,.113);
  box(windows,plaster,0,.178,0,5.76,.356,.116);box(windows,plaster,0,2.551,0,5.76,.318,.116);
  for(const x of [-1.483,1.01]){
    for(const s of [-1,1])box(windows,trim,x+1.163*s,1.372,.042,.073,2.13,.143);
    for(const y of [.36,.865,2.38])box(windows,trim,x,y,.042,2.406,.071,.145)
  }
  box(windows,trim,0,2.728,0,5.78,.047,.13);
  // Cut the plan just above counter height. Cap the walls and tall fridge bank.
  const cut=new T.Plane(vec(0,-1,0),1.433);
  box(section,steel,2.59,1.427,-.341,.13,.008,5.168);
  box(section,steel,0,1.427,-2.915,5.19,.008,.136);
  box(section,steel,-2.58,1.427,0,.138,.008,5.76);
  box(section,inside,2.104,1.421,.561,.854,.012,2.091);
  box(section,steel,2.097,1.43,.561,.973,.005,1.113);
  box(section,dark,1.59,1.43,.561,.043,.004,.027);
  for(const g of [floor,back,side,west,island,cafe]){
    yield;
    batch(T,g);
    g.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=g!==floor&&g!==west}})
  }
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const sky=new T.HemisphereLight(0xfaf8f7,0xd1c2b5,1.45),sun=new T.DirectionalLight(0xfff9ef,1.92);
  sun.position.set(-5.4,7.6,3.54);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-4.45,right:4.45,top:4.55,bottom:-4.55,near:.5,far:23});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00025;sun.shadow.normalBias=.009;
  const fill=new T.DirectionalLight(0xe7f1ff,.74);fill.position.set(2,4,-4);
  scene.add(sky,sun,fill);
  const lamps=[[-.19,1.36,-2.12],[1.72,1.274,-1.6],[1.938,1.359,2.134],[-.23,1.104,1.427]].map(([x,y,z])=>{
    const l=new T.PointLight(0xffb558,.38,1.53,1.5);l.position.set(x,y,z);scene.add(l);return l
  });
  const sizes=new Map([floor,back,side,west,island,cafe].map(g=>[g,new T.Box3().setFromObject(g)]));
  if(plate){
    worktop.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true});
    sizes.set(worktop,new T.Box3().setFromObject(worktop));
  }
  if(plate?.take)return plate.take({
    scene,renderer,section,floor,back,side,west,island,cafe,worktop,sky,sun,fill,lamps,
    finishes:{crystal,paint,trim,pane,brass,glass,steel,inox,stone,lit,leather,lined,dark,slabEdge},
    group,box,cyl,plane,mat,texture
  });
  function frame({angle,tilt,focus,zoom=1,light=1,lift=0}){
    if(plate){
      worktop.position.y=lift;
      sizes.get(worktop).setFromObject(worktop);
    }
    const width=plate?.width||canvas.clientWidth,height=plate?.height||canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(2,devicePixelRatio,2450/Math.max(width,height));
    if(!plate && (canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))){
      renderer.setPixelRatio(ratio);renderer.setSize(width,height,false)
    }
    const full=focus!=='island',plan=focus==='plan';
    floor.visible=full;
    section.visible=plan;
    renderer.clippingPlanes=plan?[cut]:[];
    renderer.shadowMap.enabled=!plan;
    west.visible=full&&(plan||Math.sin(angle)>.08);
    back.visible=full&&(plan||Math.cos(angle)>-.03);
    side.visible=full&&(plan||Math.sin(angle)<.076);
    cafe.visible=full&&(plan||Math.sin(angle)<.28);
    crystal.emissiveIntensity=light*.91;
    sky.intensity=1.19+light*.26;
    crystal.color.setScalar(.76+.16*light);
    pane.color.setScalar(.47+.35*light);
    pane.emissiveIntensity=light*.96;lit.emissiveIntensity=light*1.65;
    lamps.forEach((l,i)=>{l.intensity=(i===3?.116:.34)*light;l.visible=full||i===3});
    cam.position.set(22*Math.sin(angle)*Math.cos(tilt),22*Math.sin(tilt),22*Math.cos(angle)*Math.cos(tilt));
    cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
    const bounds=new T.Box3();
    for(const [g,size] of sizes)if(g.visible){
      const b=size.clone();if(plan)b.max.y=1.435;
      bounds.union(b.applyMatrix4(cam.matrixWorldInverse))
    }
    const sz=bounds.getSize(vec()),center=bounds.getCenter(vec()),aspect=width/height;
    const half=Math.max(sz.x/aspect,sz.y)*.536/zoom;
    cam.left=center.x-half*aspect;cam.right=center.x+half*aspect;
    cam.top=center.y+half;cam.bottom=center.y-half;
    cam.updateProjectionMatrix();renderer.render(scene,cam)
  }
  return frame
}
