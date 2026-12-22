import * as T from './assets/vendor/three-170.js';

// A photographic study. X runs along the wall, positive Z faces the aisle.
// Relative extents describe the model only. No site measurements are inferred.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const V=(x,y,z)=>new T.Vector3(x,y,z);
const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
};

// Subdivide by distance from each edge so piping and soft upholstery have a
// continuous rounded corner without tessellating the whole of each flat face.
function rounded(w,h,d,r){
  const geom=new T.BoxGeometry(w,h,d,7,7,7);
  const a=geom.attributes.position, n=geom.attributes.normal;
  const half=V(w/2,h/2,d/2),core=half.clone().subScalar(r),low=core.clone().negate();
  const p=new T.Vector3(), c=new T.Vector3();
  for(let i=0;i<a.count;i++){
    p.fromBufferAttribute(a,i);
    for(const k of ['x','y','z']){
      const t=half[k], u=Math.round(7*(t-Math.abs(p[k]))/(2*t));
      p[k]=Math.sign(p[k])*(t-r*Math.min(1,u/3));
    }
    c.copy(p).clamp(low,core);
    p.sub(c).normalize();
    n.setXYZ(i,p.x,p.y,p.z);
    p.multiplyScalar(r).add(c);a.setXYZ(i,p.x,p.y,p.z);
  }
  return geom;
}

export function makeStudy(canvas,update,motion,onMode){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.setClearColor(0,0);
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-3,3,2,-2,.1,52);
  const key=new T.DirectionalLight(0xffefd4,2.65);
  key.position.set(-3,5,3);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-3.8,right:3.8,top:3.9,bottom:-3.9,near:.15,far:14});
  const quality=matchMedia('(pointer:coarse)').matches?1024:1536;
  key.shadow.mapSize.set(quality,quality);key.shadow.normalBias=.008;key.shadow.bias=-.00015;
  const edge=new T.DirectionalLight(0xffedc7,1.65);edge.position.set(2.2,3,-3);
  const fill=new T.DirectionalLight(0xeaf3ff,.94);fill.position.set(3,2,4);
  scene.add(new T.HemisphereLight(0xfff7e3,0xdeb68d,1.32),key,edge,fill);
  const room=group(scene), wall=group(room), booth=group(scene);
  let seed=128;
  const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  function texture(draw,w=512,h=512){
    const pad=document.createElement('canvas');pad.width=w;pad.height=h;
    const ctx=pad.getContext('2d');draw(ctx,w,h);
    const tex=new T.CanvasTexture(pad);tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return tex;
  }
  const standard=(color,roughness=.66,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const wood=texture((c,w,h)=>{
    c.fillStyle='#f4d3ae';c.fillRect(0,0,w,h);
    for(let i=0;i<920;i++){
      const y=rand()*h, len=rand()*430+55,x=rand()*w-130;
      c.lineWidth=.35+rand()*1.1;
      c.strokeStyle=rand()>.4?'rgba(76,32,5,.16)':'rgba(255,246,195,.45)';
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+.3*len,y+3,x+.58*len,y-5,x+len,y);c.stroke();
    }
  },512,256);
  const textile=(kind)=>texture((c,w,h)=>{
    c.fillStyle='#e8dfd0';c.fillRect(0,0,w,h);
    for(let i=0;i<42000;i++){
      c.fillStyle=rand()>.4?'#482a1133':'#fff6db59';
      c.fillRect(rand()*w,rand()*h,rand()*1.7+.6,1.4);
    }
    c.strokeStyle='#fef8ef65';c.lineWidth=2.8;
    for(let x=-32;x<w+40;x+=64)for(let y=-32;y<h+40;y+=64){
      if(kind===1){
        c.beginPath();c.moveTo(x,y-32);c.quadraticCurveTo(x+40,y,x,y+32);c.quadraticCurveTo(x-40,y,x,y-32);c.stroke();
      }else if(kind===2){
        for(const r of [11,21,30]){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.stroke()}
      }
    }
  });
  const walnut=standard(0x714536,.54,0,wood),oak=standard(0xd89c62,.46,0,wood);
  const birch=standard(0xffd399,.74,0,wood),rim=standard(0x4b2d20,.47),steel=standard(0x343431,.4,.44);
  const brass=standard(0xe8b573,.32,.52),ivory=standard(0xe0cbb0),ash=standard(0x594f49,.6);
  const skin=[standard(0x625f54,.74,0,textile(0)),standard(0xb54c32,.76,0,textile(1)),standard(0xe3a34a,.74,0,textile(2))];
  const seam=standard(0x322822,.6);

  const geometries=new Map();
  const mesh=(parent,geometry,mat,x,y,z,cast=true)=>{
    const o=new T.Mesh(geometry,mat);o.position.set(x,y,z);
    o.receiveShadow=true;o.castShadow=cast;parent.add(o);return o;
  };
  function block(g,m,x,y,z,w,h,d,r=0){
    const key=[w,h,d,r].join(',');
    if(!geometries.has(key))geometries.set(key,r?rounded(w,h,d,Math.min(r,w*.47,h*.47,d*.47)):new T.BoxGeometry(w,h,d));
    return mesh(g,geometries.get(key),m,x,y,z);
  }
  function cyl(g,m,x,y,z,r,h,upper=r){
    return mesh(g,new T.CylinderGeometry(upper,r,h,40),m,x,y,z);
  }
  const ao=texture((c,w,h)=>{
    const shade=c.createRadialGradient(64,64,0,64,64,64);
    shade.addColorStop(0,'rgba(28,18,12,1)');shade.addColorStop(.68,'rgba(28,18,12,.55)');shade.addColorStop(1,'rgba(28,18,12,0)');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
  },128,128);
  function shadow(g,x,y,z,w,d,opacity=.55){
    const mat=new T.MeshBasicMaterial({map:ao,opacity,transparent:true,depthWrite:false});
    const sh=mesh(g,new T.PlaneGeometry(w,d),mat,x,y,z,false);
    sh.rotation.x=-Math.PI/2;
  }

  // The shared unit stays in the same location when its surroundings recede.
  const halves=[];
  function bench(parent,direction,tone){
    const base=group(parent), seat=group(parent), pad=group(parent);
    const d=direction;
    block(base,seam,d*.343,.078,0,.602,.156,1.255,.009);
    for(const z of [-.632,.632]){
      block(base,ash,d*.34,.228,z,.675,.16,.036,.009);
    }
    for(const x of [.036,.654])block(base,ash,d*x,.222,0,.05,.16,1.23,.006);
    for(const z of [-.43,0,.43])block(base,birch,d*.34,.218,z,.57,.153,.032);
    block(base,seam,d*.086,.31,0,.137,.244,1.26,.013);
    block(base,walnut,d*.335,.142,0,.576,.023,1.21);
    block(base,birch,d*.149,.353,0,.053,.101,1.206);
    block(seat,ash,0,0,0,.55,.166,1.292,.046);
    block(seat,seam,0,-.058,0,.546,.007,1.289,.003);

    const upper=group(pad);
    upper.rotation.z=d*.074;
    block(upper,skin[tone],0,.274,0,.138,.601,1.277,.045);
    block(upper,skin[tone],-.021*d,.651,0,.169,.17,1.277,.078);
    block(upper,rim,-.008*d,.564,0,.13,.011,1.245,.0035);
    block(upper,walnut,-.069*d,.275,0,.027,.59,1.285,.008);
    halves.push({base,seat,pad,d,shared:parent===booth});
    shadow(base,.34*d,.008,0,1.12,1.94);
  }
  block(booth,walnut,0,.607,0,.046,1.17,1.296,.01);
  block(booth,rim,0,1.198,0,.051,.026,1.306,.005);
  bench(booth,-1,1);bench(booth,1,2);
  for(const d of [-1,1]){
    const outside=group(room,d*2.065,0,0);
    bench(outside,-d,0);
    block(outside,walnut,d*.04,.62,0,.079,1.24,1.32,.008);
    block(outside,rim,d*.042,1.245,0,.102,.027,1.34,.006);
    block(outside,ivory,d*.085,.85,0,.012,.65,1.24);
    const x=d*1.028;
    cyl(room,steel,x,.371,.04,.042,.72);
    cyl(room,steel,x,.024,.04,.161,.043,.129);
    cyl(room,brass,x,.054,.04,.073,.017,.055);
    block(room,steel,x,.692,.04,.43,.05,.62,.012);
    block(room,rim,x,.726,.04,.754,.044,1.118,.018);
    block(room,oak,x,.752,.04,.746,.022,1.11,.01);
    shadow(room,x,.009,.04,.69,.94);
  }
  // Limestone cut edge, staggered tile joints, timber wainscot and plaster.
  block(room,rim,0,-.095,.105,4.57,.165,2.03,.009);
  block(room,brass,0,-.138,.105,4.577,.007,2.035);
  const tileMats=[0xb9aaa0,0xb9aaa0,0xb0a394,0xbba99a].map(c=>standard(c,.84));
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
    block(room,tileMats[(i+j*3)%4],(i-3.5)*.568,-.01,.105+(j-1.5)*.504,.565,.021,.501);
  }
  shadow(room,.04,-.188,.11,6.4,3.22,.6);
  block(wall,ivory,0,1.17,-.795,4.54,2.34,.149,.01);
  block(wall,walnut,0,.454,-.688,4.5,.91,.068);
  block(wall,ivory,0,1.085,-.685,4.5,.35,.07);
  block(wall,rim,0,1.27,-.682,4.54,.052,.126,.006);
  block(wall,walnut,0,2.35,-.797,4.57,.04,.19);
  for(const x of [-2.242,2.242])block(wall,walnut,x,1.165,-.788,.041,2.34,.184);
  // Glazed accents above the booth backs.
  const etched=texture((c,w,h)=>{
    c.fillStyle='#b6bdb5';c.fillRect(0,0,w,h);
    c.strokeStyle='#fbf0dd';c.lineWidth=29;
    for(const r of [63,135,232,296,430]){
      c.beginPath();c.arc(30,484,r,0,Math.PI*2);c.stroke();
    }
    c.beginPath();c.arc(w+34,153,192,0,Math.PI*2);c.stroke();
  });
  const glass=standard(0xd8e5df,.3,.14,etched);
  const lit=new T.MeshBasicMaterial({color:0xfff3c7});
  for(const d of [-1,1]){
    const x=d*1.03;
    block(wall,walnut,x,1.807,-.71,1.6,.803,.081,.01);
    block(wall,brass,x,1.807,-.665,1.518,.727,.013);
    block(wall,glass,x,1.807,-.656,1.5,.709,.016);
    block(wall,rim,x,1.405,-.674,1.66,.043,.15,.007);
    const fixture=group(wall,x,0,-.19);
    block(fixture,steel,0,2.306,-.257,.032,.03,.518);
    cyl(fixture,steel,0,2.146,0,.009,.316);
    cyl(fixture,brass,0,2.01,0,.04,.086);
    cyl(fixture,brass,0,1.902,0,.159,.164,.047);
    cyl(fixture,lit,0,1.817,0,.151,.012);
    const light=new T.PointLight(0xffbb73,.64,1.75,2);
    light.position.set(0,1.754,0);fixture.add(light);
  }

  const lines=new T.LineSegments(new T.BufferGeometry(),new T.LineDashedMaterial({
    color:0xffdab1,dashSize:.038,gapSize:.026,transparent:true,opacity:.72
  }));
  scene.add(lines);
  const views={
    row:{yaw:-.48,pitch:.35,cut:0,fit:1,zoom:1},
    lifted:{yaw:.22,pitch:.46,cut:1,fit:.69,zoom:.95},
    parts:{yaw:.58,pitch:.365,cut:1,fit:0,zoom:1},
    end:{yaw:0,pitch:.04,cut:1,fit:1,zoom:1}
  };
  // Projection keeps the drawing leaders attached as the parts separate. Hide
  // them when turned away from the aisle or too close to fit the lettering.
  const leaders=canvas.closest('.bp-scene')?.querySelector('.bp-leaders');
  function annotate(width,height,cut,fit,yaw,zoom){
    if(!leaders||!leaders.clientWidth)return;
    const row=cut<.04;
    const visible=(row||cut>.96)&&zoom<=1.1&&Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)))<1.1;
    leaders.style.opacity=visible?'1':'0';
    if(!visible)return;
    const main=halves[0], next=halves[1];
    const marks=row?[
      ['Shared back',V(-.09,1.16,.4),.32],
      ['Timber top',V(-1.21,.767,.25),.69],
      ['Pendant',V(1.03,1.865,-.19),.23],
      ['Seat cushion',V(1.62,.481,.51),.61]
    ]:[
      ['Seat cushion',main.seat.position.clone(),.29],
      ['Base',V(-.45,.22,.659),.69],
      ['Padded back',next.pad.position.clone().add(V(.06,.44,-.025)),.21],
      ['Divider',V(.025,.66,.39),.61]
    ];
    const size=clamp(width*.012,13,17);
    for(const [i,[label,anchor,y]] of marks.entries()){
      const item=leaders.children[i], right=i>=2;
      const [line,dot,words]=item.children;
      const p=anchor.project(camera);
      const x1=(p.x+1)*.5*width,y1=(1-p.y)*.5*height;
      const x2=right?width*.865:width*.135, y2=y*height, edge=right?width*.965:width*.035;
      const dir=right?1:-1;
      item.style.opacity=(x2-x1)*dir>16?'1':'0';
      line.setAttribute('d','M'+x1+' '+y1+' L'+x2+' '+y2+' H'+edge);
      dot.setAttribute('cx',x1);dot.setAttribute('cy',y1);
      words.setAttribute('x',edge);words.setAttribute('y',y2-9);
      words.setAttribute('text-anchor',right?'end':'start');
      words.setAttribute('font-size',size);
      if(words.textContent!==label)words.textContent=label;
    }
  }

  let mode='row', current={...views.row}, tween, frame, dragging, run=false, disposed=false;
  function draw(){
    if(disposed||!canvas.clientWidth)return;
    const {yaw,pitch,fit,cut,zoom}=current;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const aspect=width/height;
    const release=ease((1-fit)*1.65);
    const split=ease((.61-fit)*1.68);
    const guides=[];
    for(const {seat,pad,d,shared} of halves){
      const shift=shared?split:0;
      const tilt=shared?ease((1-fit)*3.3)*(1-shift):0;
      seat.position.set(d*(.434+shift*.72+tilt*.045),.387+shift*.42+tilt*.131,0);
      seat.rotation.z=d*(shift*.27-tilt*.58);
      pad.position.set(d*(.132+shift*.19),.452+shift*.68,0);
      if(shared&&fit<.98)for(const z of [-.525,.525]){
        guides.push(V(.43*d,.3,z),V(seat.position.x,seat.position.y-.08,z));
        guides.push(V(.111*d,.447,z),V(pad.position.x,pad.position.y,z));
      }
    }
    lines.visible=guides.length>0;
    if(lines.visible){
      lines.geometry.dispose();lines.geometry=new T.BufferGeometry().setFromPoints(guides);
      lines.computeLineDistances();
    }

    room.visible=cut<.995;
    room.scale.y=Math.max(.001,1-ease(cut));
    room.position.y=-ease(cut)*.25;
    // Frame the projections of the two seat groups rather than changing FOV.
    const centre=mix(1.045,.589+split*.336,cut);
    const halfWidth=mix(2.65,1.08+split*.70,cut);
    const side=Math.abs(Math.sin(yaw)), rise=Math.sin(pitch);
    const halfHeight=mix(1.42*Math.cos(pitch)+rise*(1.32+side*1.38),.737+Math.max(release*.105,split*.34)+rise*(.59+side*.45),cut);
    const span=Math.max(halfHeight,halfWidth/aspect,cut*(.76+side*.36)/aspect)/zoom;
    camera.left=-aspect*span;camera.right=aspect*span;
    camera.top=span;camera.bottom=-span;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*12,centre+Math.sin(pitch)*12,Math.cos(yaw)*Math.cos(pitch)*12);
    camera.lookAt(0,centre,0);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    annotate(width,height,cut,fit,yaw,zoom);
  }
  function resize(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const density=Math.min(devicePixelRatio,1.9,Math.sqrt(2400000/(canvas.clientWidth*canvas.clientHeight)));
    renderer.setPixelRatio(density);
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    draw();
  }
  const resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(canvas);resize();
  function stop(){
    cancelAnimationFrame(frame);tween=null;run=false;update(current.fit,false);
  }
  function move(next,duration,done){
    const from={...current},target={...current,...next};
    const tick=time=>{
      if(!tween)return;
      const t=motion.matches||!duration?1:Math.min(1,(time-tween.time)/duration);
      const e=ease(t);
      for(const k in target) current[k]=mix(from[k],target[k],e);
      draw();update(current.fit,run);
      if(t<1)frame=requestAnimationFrame(tick);
      else{tween=null;done?.()}
    };
    tween={time:performance.now()};tick(tween.time);
  }
  function select(name,snap=false){
    stop();mode=name;onMode(name);
    const target={...views[name]};
    const diff=Math.abs(current.yaw-target.yaw);
    if(diff>Math.PI)current.yaw-=Math.round((current.yaw-target.yaw)/(2*Math.PI))*Math.PI*2;
    move(target,snap?0:760);
  }
  function scrub(value){
    if(mode==='row'){
      mode='parts';onMode(mode);current={...views.parts};
    }
    stop();current.fit=value;update(value,false);draw();
  }
  function play(){
    if(run){stop();return}
    if(motion.matches){
      if(current.fit>.99)select('parts',true);else scrub(1);
      return;
    }
    stop();run=true;
    const assemble=()=>{
      move({fit:1,yaw:.25,pitch:.28},Math.max(650,(1-current.fit)*3050),()=>{
        run=false;mode='row';onMode(mode);move(views.row,1140);
      });
    };
    if(current.fit>.99||mode==='row'||current.cut<.99){
      mode='parts';onMode(mode);
      move(views.parts,1610,assemble);
    }else assemble();
  }
  function turn(dx,dy){
    stop();
    current.yaw+=dx;
    current.pitch=clamp(current.pitch+dy,.025,1.39);
    draw();
  }
  function zoom(amount){
    stop();current.zoom=clamp(current.zoom*amount,.72,1.95);draw();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    dragging={x:e.clientX,y:e.clientY,id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==dragging?.id)return;
    const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;
    dragging.x=e.clientX;dragging.y=e.clientY;
    turn(-dx*.009,dy*.008);
  });
  canvas.addEventListener('lostpointercapture',()=>dragging=null);
  canvas.addEventListener('keydown',e=>{
    const actions={
      ArrowRight:()=>turn(.18,0),ArrowLeft:()=>turn(-.18,0),ArrowUp:()=>turn(0,.12),ArrowDown:()=>turn(0,-.12),
      '-':()=>zoom(1/1.15),'+':()=>zoom(1.15),'=':()=>zoom(1.15),Home:()=>select(mode)
    };
    if(!actions[e.key]||e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();actions[e.key]();
  });
  return {select,scrub,play,zoom,dispose(){
    disposed=true;stop();resizeObserver.disconnect();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
    key.shadow.dispose();renderer.dispose();
  }};
}
