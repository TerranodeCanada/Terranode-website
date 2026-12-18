// Photo-based interpretation for the Markham story. Dimensions and assembly
// are illustrative. Only the interactive detail loads the site's Three.js.
export function createIsland(T, canvas, gl, source) {
  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-2,2,2,-2,.1,35);
  const cabinet = new T.Group(), slab = new T.Group(), panel = new T.Group();
  scene.add(cabinet,slab,panel);
  const standard = (color,opts) => new T.MeshStandardMaterial({color,roughness:.6,...opts});
  const cube = new T.BoxGeometry();
  function mesh(parent,geometry,material,x,y,z) {
    const item = new T.Mesh(geometry,material);
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }
  function box(parent,m,x,y,z,w,h,d) {
    const item=mesh(parent,cube,m,x,y,z);
    item.scale.set(w,h,d);
    return item;
  }
  function texture(w,h,paint) {
    const tile=document.createElement('canvas');
    tile.width=w; tile.height=h;
    paint(tile.getContext('2d'),w,h);
    const map=new T.CanvasTexture(tile);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const grain=texture(512,512,(ctx,w,h)=>{
    let seed=625;
    const random=()=> (seed=(seed*16807)%2147483647)/2147483647;
    ctx.fillStyle='#4b2c20';ctx.fillRect(0,0,w,h);
    for(let i=0;i<2100;i++) {
      const x=w*random(), y=h*random();
      ctx.lineWidth=random()>.92 ? random()*10 : random()*1.5;
      ctx.strokeStyle=random()>.54?'rgba(166,96,56,.08)':'rgba(27,9,4,.13)';
      ctx.beginPath();ctx.moveTo(x,y-h*.48);ctx.bezierCurveTo(x+3,y,x-3,y,x,y+h*.6);ctx.stroke();
    }
  });
  const wood=standard(0xd9d1cc,{map:grain,roughness:.43});
  const dark=standard(0x231712),trim=standard(0x533424,{roughness:.32});
  const bronze=standard(0xaa7954,{metalness:.35,roughness:.33});
  box(cabinet,wood,0,.444,-.035,2.72,.84,.9);
  // Plinth, base moulding, upper rail and the shadow line below the stone.
  for(const [y,h,w,d,m] of [[.044,.088,2.805,.98,dark],[.09,.036,2.84,1.01,trim],
    [.127,.045,2.78,.954,wood],[.153,.013,2.79,.964,trim],
    [.798,.052,2.768,.945,wood],[.832,.022,2.81,.981,trim],
    [.858,.03,2.84,1,dark]]) box(cabinet,m,0,y,-.035,w,h,d);
  // The faces use stepped rails so the joinery reads at an oblique angle.
  function door(parent, x, w, z) {
    const y=.467;
    for(const [inset,depth,m] of [[0,.009,dark],[.014,.022,wood],[.065,.027,trim],
      [.078,.029,dark],[.095,.036,trim],[.109,.039,wood]]) {
      box(parent,m,x,y,z+depth*.5,w-inset*2,.598-inset*2,depth);
    }
  }
  for(let k=0;k<4;k++) {
    const face=new T.Group();cabinet.add(face);face.rotation.y=k*Math.PI/2;
    if(k%2) {
      face.position.z=-.035;
      for(const x of [-.21,.21])door(face,x,.40,1.36);
    }else{
      for(const x of [-.749,0,.749]) door(face,x,.73,k===0?.415:.485);
    }
  }
  const profile=new T.Shape();
  profile.moveTo(0,0);profile.lineTo(.505,0);profile.lineTo(.505,.212);
  profile.bezierCurveTo(.39,.225,.34,.159,.32,.111);
  profile.bezierCurveTo(.228,.048,.115,.047,.078,.09);
  profile.lineTo(0,.09);profile.closePath();
  // Cross section (vertical, projection, thickness) to (thickness, vertical, projection).
  const scroll=new T.ExtrudeGeometry(profile,{depth:.118,bevelThickness:.007,bevelSize:.007,bevelSegments:3});
  scroll.applyMatrix4(new T.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));
  for(const x of [-1.22,1.22]) {
    box(cabinet,wood,x,.47,.447,.16,.65,.095);
    mesh(cabinet,scroll,trim,x-.059,.327,.471);
    for(const y of [.331,.36,.8,.827])box(cabinet,trim,x,y,.515,.176,.022,.126);
    for(const [r,z,m] of [[.081,.579,dark],[.065,.583,trim],[.043,.586,wood],[.021,.589,bronze]]) {
      const boss=mesh(cabinet,new T.CylinderGeometry(r,r,.144+r*.3,32),m,x,.731,z);
      boss.rotation.z=Math.PI/2;
    }
  }
  const shadowMap=texture(512,256,(ctx,w,h)=>{
    const grad=ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
    grad.addColorStop(0,'#2011049c');grad.addColorStop(.54,'#20110466');grad.addColorStop(1,'#20110400');
    ctx.scale(1,.5);ctx.fillStyle=grad;ctx.fillRect(0,0,w,w);
  });
  const shadow=mesh(scene,new T.PlaneGeometry(4.9,2.24),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}),.04,-.005,.03);
  shadow.rotation.x=-Math.PI/2;
  // Use a swatch of the actual illuminated island for the stone grain.
  const marble=texture(1024,400,ctx=>{
    const w=source.naturalWidth,h=source.naturalHeight;
    ctx.drawImage(source,w*.03,h*.544,w*.722,h*.134,0,0,1024,400);
  });
  const powered={value:1};
  const stone=new T.ShaderMaterial({
    uniforms:{surface:{value:marble},light:powered},
    vertexShader:`
      varying vec3 p;
      varying vec3 n;
      void main(){
        p=position;
        n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec3 n;
      uniform sampler2D surface;
      uniform float light;
      void main(){
        vec2 uv=vec2(.5+p.x*.332, .555-p.z*.70);
        vec3 sampleColour=texture2D(surface,uv).rgb;
        float grey=dot(sampleColour,vec3(.22,.63,.15));
        vec3 amber=sampleColour*vec3(1.11,.96,.76);
        vec3 pale=(.10+grey*1.24)*vec3(1.,.955,.865);
        float facing=dot(normalize(n),normalize(vec3(.2,1.,.38)));
        vec3 color=mix(pale,amber,light)*(.74+.27*facing);
        color+=vec3(.26,.19,.1)*max(0.,n.z)*max(0.,n.y);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  function layer(halfX,back,front,bow,depth,bev,material,parent,y) {
    const s=new T.Shape();
    s.moveTo(-halfX,back);s.lineTo(halfX,back);s.lineTo(halfX,-front);
    s.quadraticCurveTo(0,-front-2*bow,-halfX,-front);s.closePath();
    const hole=new T.Path();
    hole.moveTo(-.395,-.235);hole.lineTo(-.395,.30);hole.lineTo(.395,.30);hole.lineTo(.395,-.235);hole.closePath();
    s.holes.push(hole);
    const geo=new T.ExtrudeGeometry(s,{depth,bevelThickness:bev,bevelSize:bev,bevelSegments:4,curveSegments:36});
    geo.rotateX(-Math.PI/2);
    return mesh(parent,geo,material,0,y,0);
  }
  layer(1.484,.565,.605,.182,.045,.014,stone,slab,.917);
  const grid=texture(768,336,(ctx,w,h)=>{
    ctx.fillStyle='#ccc6aa';ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=12)for(let x=0;x<w;x+=12){
      ctx.fillStyle='#fcfbec';ctx.fillRect(x+1,y+1,10,10);
      ctx.fillStyle='#e3bb63';ctx.fillRect(x+4,y+4,4,4);
    }
  });
  grid.repeat.set(1/2.94,1/1.38);
  const led=standard(0xb2aba0,{map:grid,emissive:0xffde8f,emissiveMap:grid});
  layer(1.463,.549,.59,.168,.019,.004,led,panel,.88);
  box(slab,dark,0,.958,-.033,.787,.037,.535);
  const glass=standard(0x211e1b,{metalness:.12,roughness:.26});
  box(slab,glass,0,.981,-.033,.815,.013,.563);
  const ring=standard(0x857569);
  for(const [x,z,r] of [[-.21,.087,.118],[.164,.082,.139],[-.158,-.168,.117],[.219,-.18,.098]]) {
    mesh(slab,new T.RingGeometry(r-.002,r,64),ring,x,.989,z).rotation.x=-Math.PI/2;
  }
  const sky=new T.HemisphereLight(0xfff5e4,0xddc8ba,1.68);
  const key=new T.DirectionalLight(0xfff2d7,2.2);key.position.set(2,4,2);
  const rim=new T.DirectionalLight(0xfff6ee,1.36);rim.position.set(-3,2,-2);
  const glow=new T.PointLight(0xffb941,.56,2.5);glow.position.set(0,1,.78);
  scene.add(sky,key,rim,glow);

  let width=0,height=0;
  return function draw(angle,tilt,separation,light) {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    if(width!==canvas.clientWidth || height!==canvas.clientHeight){
      width=canvas.clientWidth; height=canvas.clientHeight;
      renderer.setPixelRatio(Math.min(2,devicePixelRatio||1,1600/width));
      renderer.setSize(width,height,false);
    }
    powered.value=light;
    led.emissiveIntensity=light*.32;
    glow.intensity=light*(.17+separation*.38);
    slab.position.y=separation*.77;
    panel.position.y=separation*.37;
    const aspect=width/height;
    const footprint=Math.abs(Math.sin(angle))*3+Math.abs(Math.cos(angle))*1.4;
    const vertical=Math.max(3.93/aspect,(1.0+.77*separation)*Math.cos(tilt)+footprint*Math.sin(tilt)+.69,2.62+.67*separation);
    const offset=vertical*Math.max(.043,24/height);
    camera.left=-vertical*aspect/2; camera.right=-camera.left;
    camera.top=vertical*.5-offset;camera.bottom=-vertical*.5-offset;
    const aim=.49+separation*.38;
    camera.position.set(8*Math.sin(angle)*Math.cos(tilt),aim+8*Math.sin(tilt),8*Math.cos(angle)*Math.cos(tilt));
    camera.lookAt(0,aim,0);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  };
}
