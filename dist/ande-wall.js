// A three-table section of Ande ka Funda. All proportions come from the photographs.
// The film and the interactive study share the same camera, joinery and painted wall.
import * as T from './assets/vendor/three-170.js';
import {batch} from './rouge-geometry.js';

const clamp=value=>Math.min(1,Math.max(0,value));
const mix=(a,b,n)=>a+(b-a)*n;
function ease(value,a,b){
  const n=clamp((value-a)/(b-a));
  return n*n*(3-2*n);
}

export async function createBooth(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0x000000,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(42,1,.035,100);
  const loader=new T.TextureLoader();
  const [artwork,outlook]=await Promise.all(['wall-finish','january-sky'].map(async key=>{
    const texture=await loader.loadAsync(new URL('assets/stories/akf-'+key+'.webp',import.meta.url).href);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return texture;
  }));
  const group=()=>{const g=new T.Group();scene.add(g);return g};
  const fixed=group(),storefront=group(),canopy=group(),lights=group(),loose=group(),grille=group();
  const settings=[],glints=[],lateLights=[];
  const cube = new T.BoxGeometry(), cylinder = new T.CylinderGeometry(1,1,1,20);
  const sphere = new T.SphereGeometry(1,12,10);
  const surface = (color,roughness=.78,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const chalk=surface(0xf4ebdc), cut=surface(0xb6a78e), grout=surface(0x998e7c);
  const tile=[0xcbbdac,0xd4c8b5,0xd2c1aa,0xcebfac].map(c=>surface(c));
  const grey=surface(0x888780), band=surface(0x555957);
  const dark=surface(0x313532,.61), upholstery=surface(0x757875), cushion=surface(0x4d5351);
  const timber=[0x875c41,0xa17350,0x926746,0xb17c54].map(c=>surface(c));
  const top=surface(0xdfc9a5),oak=surface(0xa07b52), brass=surface(0xd2ab62,.37,.4);
  const metal=surface(0xb3b3a3,.42,.48);
  let seed=74301;
  function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  function textureCanvas(w,h,paint){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    paint(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  upholstery.map=textureCanvas(224,224,(ctx,w,h)=>{
    ctx.fillStyle='#dededa';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#767f795c';ctx.lineWidth=1.3;
    for(let y=0;y<h;y+=28)for(let x=0;x<w;x+=28){
      ctx.beginPath();ctx.moveTo(x,y+14);ctx.lineTo(x+14,y);ctx.lineTo(x+28,y+14);
      ctx.lineTo(x+14,y+28);ctx.closePath();ctx.stroke();
      ctx.beginPath();ctx.ellipse(x+14,y+14,4,9,-.54,0,Math.PI*2);ctx.stroke();
    }
    for(let i=0;i<4700;i++){
      ctx.fillStyle=i%3?'#8f969570':'#ece8da95';
      ctx.fillRect(random()*w,random()*h,.4+random()*1.1,.6+random()*2.1);
    }
  });
  upholstery.map.repeat.set(3.2,3.2);
  const grain=textureCanvas(384,96,(ctx,w,h)=>{
    ctx.fillStyle='#f3dfc4';ctx.fillRect(0,0,w,h);
    for(let i=0;i<160;i++){
      const x=random()*w-w*.48,y=random()*h;
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+32,y-1.3,x+96,y+1.6,x+54+random()*270,y);
      ctx.lineWidth=.35+random()*.6;ctx.strokeStyle=i%3?'#a9794d55':'#fff9e297';ctx.stroke();
    }
  });
  top.map=grain;timber.forEach(m=>m.map=grain);
  function profile(points,depth,bevel){
    const shape=new T.Shape();shape.moveTo(...points[0]);
    for(const point of points.slice(1))shape.lineTo(...point);
    shape.closePath();
    return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,steps:1});
  }
  const boothBack=profile([[-.15,0],[.15,0],[.143,.16],[.099,.68],[.055,.72],[-.06,.72],[-.105,.68],[-.146,.16]],1.46,.037);
  const seatPad=profile([[-.259,0],[.259,0],[.25,.069],[.21,.084],[-.22,.084],[-.254,.065]],1.45,.027);
  const chairBack=profile([[-.17,0],[.17,0],[.188,.35],[.16,.394],[-.16,.394],[-.187,.35]],.029,.018);
  function mesh(group,geometry,material,x,y,z,sx,sy,sz) {
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);group.add(m);return m;
  }
  const box=(group,m,x,y,z,w,h,d)=>mesh(group,cube,m,x,y,z,w,h,d);
  const post=(group,m,x,y,z,r,h)=>mesh(group,cylinder,m,x,y,z,r,h,r);
  function rod(group,m,a,b,r) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const o=post(group,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,start.distanceTo(end));
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
  }

  // Soft contact shadows keep chairs, tabletops and upholstery visually anchored.
  const penumbra=textureCanvas(96,96,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(w/2,h/2,.3,w/2,h/2,w/2);
    g.addColorStop(0,'#ffffff');g.addColorStop(.4,'#ffffff9c');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  const contact=new T.MeshBasicMaterial({map:penumbra,transparent:true,opacity:.47,depthWrite:false,color:0x2d2014});
  const plane=new T.PlaneGeometry(1,1);
  function shade(g,x,z,w,d,y=.053){
    const o=mesh(g,plane,contact,x,y,z,w,d,1);o.rotation.x=-Math.PI/2;
    return o;
  }
  const copper=surface(0xb38547,.3,.25);
  const pale=surface(0xedebe1);
  const glassy=surface(0x8ba5a6,.35,.18);
  const clear=new T.MeshPhysicalMaterial({color:0xe3f6ee,transparent:true,opacity:.46,roughness:.13,side:T.DoubleSide,depthWrite:false});
  const whiteGlow=new T.MeshBasicMaterial({color:0xfff0b7});
  const bulbGlass=new T.MeshBasicMaterial({color:0xf0ddaf});
  function bulb(parent,x,y,z,r,spark=1){
    mesh(parent,sphere,bulbGlass,x,y,z,r,r,r);
    const halo=new T.Sprite(new T.SpriteMaterial({map:penumbra,color:0xffb851,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    halo.position.set(x,y,z);halo.scale.setScalar(r*6.2);parent.add(halo);glints.push({halo,spark});
  }
  // Pavers, footprint, chair rail and cut edges of the wall.
  box(fixed,cut,.04,-.135,.33,8.32,.27,4.52);
  box(fixed,grout,.04,.009,.33,8.31,.025,4.51);
  for(let x=0;x<11;x++)for(let z=0;z<6;z++){
    box(fixed,tile[(3*x+z*7)%4],-3.73+x*.754,.032,-1.54+z*.749,.746,.031,.741);
  }
  box(fixed,chalk,-.04,1.74,-1.84,8.14,3.48,.18);
  box(fixed,grey,-.04,.59,-1.736,8.11,1.115,.04);
  box(fixed,band,-.04,1.16,-1.703,8.12,.086,.052);
  box(fixed,band,-.04,.112,-1.697,8.10,.108,.058);
  box(fixed,timber[0],-.04,3.475,-1.842,8.17,.03,.185);

  // Side glazing is visible only while the camera looks towards the street.
  const sky=new T.MeshBasicMaterial({map:outlook,side:T.DoubleSide});
  mesh(storefront,plane,sky,4.108,1.765,.26,4.07,3.46,1).rotation.y=-Math.PI/2;
  for(const z of [-1.76,-.52,.84,2.28])box(storefront,metal,4.045,1.78,z,.094,3.55,.061);
  for(const y of [.11,2.03,3.44])box(storefront,metal,4.038,y,.26,.106,.081,4.15);
  box(storefront,glassy,3.13,.51,1.64,1.63,.94,.036);
  box(storefront,metal,3.12,2.45,1.64,1.66,.036,.055);
  box(storefront,metal,2.308,1.24,1.64,.032,2.42,.035);
  box(storefront,clear,3.13,1.72,1.64,1.62,1.45,.022);

  // Animate across the rectified photograph of the mural, course by course.
  const mural=new T.ShaderMaterial({
    uniforms:{face:{value:artwork},coverage:{value:0},strength:{value:0},ink:{value:0}},
    vertexShader:`varying vec2 tex;
      void main(){tex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D face;
      uniform float coverage, strength, ink;
      varying vec2 tex;
      void main(){
        vec3 c=texture2D(face,tex).rgb;
        float y=tex.y*25.0;
        float x=tex.x*29.0+.5*mod(floor(y),2.0);
        float grout=max(1.0-smoothstep(.0,.064,fract(y)),1.0-smoothstep(.0,.016,fract(x)));
        float course=tex.x+.004*mod(floor(y),6.0)+.016*sin(y*.44);
        float finish=smoothstep(course-.055,course+.055,coverage*1.21-.10);
        float drawing=(1.0-smoothstep(.0,.21,c.b))*smoothstep(.09,.52,c.r);
        vec3 plaster=vec3(.78,.735,.637)-grout*.074;
        vec3 pigment=mix(plaster,c,(1.-drawing*(1.-ink))*finish);
        float spots=pow(max(0.0,cos(tex.x*38.0-.9)),3.0)*smoothstep(.16,1.,tex.y);
        pigment*=mix(vec3(.79,.81,.81),vec3(1.10,1.04,.92)+vec3(.34,.26,.11)*spots,strength);
        gl_FragColor=vec4(pigment,1.);
        #include <colorspace_fragment>
      }`
  });
  mesh(fixed,plane,mural,-.045,2.333,-1.736,8.10,2.26,1);

  const cardFace=n=>textureCanvas(144,192,(ctx,w,h)=>{
    ctx.fillStyle='#f6ecd6';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#20241f';ctx.textAlign='center';ctx.font='600 112px Georgia';ctx.fillText(n,w/2,138);
  });
  const oldMarker=group();
  const brassNumeral=textureCanvas(96,96,(ctx,w,h)=>{
    ctx.fillStyle='#ffe3ae';ctx.font='bold 84px Georgia';ctx.textAlign='center';ctx.fillText('3',48,79);
  });
  mesh(oldMarker,plane,new T.MeshBasicMaterial({map:brassNumeral,transparent:true,depthWrite:false}),0,1.16,-1.674,.082,.082,1);
  // Fixed booths occupy the same line during the whole transformation.
  for(const x of [-3.30,-1.10,1.10,3.30]){
    shade(fixed,x,-.8,2.53,2.48);
    mesh(fixed,boothBack,upholstery,x,.39,-1.56,1,1,1);
    for(const sign of [-1,1]){
      if(Math.abs(x+sign*.32)>3.56)continue;
      const centre=x+sign*.338;
      box(fixed,cushion,centre,.349,-.84,.57,.277,1.48);
      mesh(fixed,seatPad,cushion,centre,.455,-1.564,1,1,1);
      for(const z of [-1.4,-.21])post(fixed,metal,centre+sign*.18,.15,z,.032,.195);
    }
  }
  for(const x of [-2.2,0,2.2]) {
    const n=3-Math.round(x/2.2);
    box(fixed,dark,x,.082,-.78,.53,.043,1.02);
    post(fixed,dark,x,.407,-.78,.054,.627);shade(fixed,x,-.78,1.1,1.62);
    box(fixed,oak,x,.714,-.78,.914,.055,1.45);
    box(fixed,top,x,.751,-.78,.928,.031,1.46);
    const setting=group();settings.push(setting);
    shade(setting,x,-1.30,.63,.51,.771);
    const number=new T.MeshBasicMaterial({map:cardFace(n),side:T.DoubleSide});
    mesh(setting,plane,number,x-.032,.948,-1.357,.138,.18,1).rotation.x=-.15;
    box(setting,oak,x-.032,.93,-1.37,.142,.187,.009).rotation.x=-.15;
    box(setting,metal,x-.17,.841,-1.28,.165,.141,.109);
    box(setting,pale,x-.17,.906,-1.29,.126,.035,.085);
    for(const dx of [-.077,.015]){
      post(setting,chalk,x+dx,.821,-1.16,.032,.108);post(setting,metal,x+dx,.885,-1.16,.030,.019);
    }
    post(setting,clear,x+.177,.872,-1.31,.086,.204);
    post(setting,metal,x+.177,.982,-1.31,.078,.017);
    post(setting,pale,x+.177,1.006,-1.31,.061,.039);
    for(const dx of [.146,.251])post(setting,clear,x+dx,.821,-1.14,.039,.112);
  }

  for(const x of [-2.97,-1.81,-.65,.51,1.67,2.83]){
    box(loose,dark,x,.085,1.635,.56,.054,.49);shade(loose,x,1.66,1.08,.93);
    post(loose,dark,x,.412,1.635,.052,.62);
    box(loose,oak,x,.733,1.64,1.132,.068,.82);
    box(loose,top,x,.78,1.64,1.134,.031,.829);
    for(const z of [1.05,2.23]){
      const sign=z>1.6?1:-1;
      for(const dx of [-.17,.17])for(const dz of [-.15,.15]){
        rod(loose,metal,[x+dx,.453,z+dz],[x+dx*1.07,.05,z+dz*1.17],.012);
      }
      const back=mesh(loose,chairBack,timber[0],x,.475,z+sign*.181,1,1,1);
      back.rotation.x=sign*.094;
      box(loose,timber[0],x,.466,z,.434,.052,.396);
      shade(loose,x,z,.86,.69);
    }
  }
  for(let j=0;j<7;j++)box(grille,timber[j%4],-4.012,1.355,-1.55+j*.304,.088,2.61,.091);
  for(const y of [.084,2.677])box(grille,timber[2],-4.01,y,-.64,.122,.071,1.96);

  // The canopy is suspended over the central tables. Every light has a stem,
  // brass socket and a glass bulb. The camera can look under the assembly.
  for(let j=0;j<15;j++){
    box(canopy,timber[j%4],-3.60+j*.469,3.489,1.155,.079,.245,2.494);
  }
  for(const z of [.02,2.18])box(canopy,dark,-.32,3.64,z,6.83,.068,.05);
  for(const x of [-2.01,1.038]){
    post(lights,copper,x,3.047,1.064,.019,.774);post(lights,brass,x,2.656,1.064,.096,.115);
    for(let k=0;k<10;k++) {
      const a=k*Math.PI*.2+.21;
      const y=k%2?.182:-.13;
      const centre=[x,2.669,1.064];
      const end=d=>[x+.744*Math.cos(a)*d,2.669+y*d,1.064+.744*Math.sin(a)*d];
      rod(lights,brass,centre,end(.81),.012);
      rod(lights,copper,end(.81),end(.92),.027);
      bulb(lights,...end(1),.048,k/10);
    }
  }
  const rail=group();
  for(const x of [-2.20,0,2.20]){
    post(rail,dark,x,2.879,-1.2,.008,1.147);
    post(rail,copper,x,2.319,-1.2,.033,.089);
    const reflector=new T.CylinderGeometry(.061,.161,.121,28,1,true);
    mesh(rail,reflector,clear,x,2.245,-1.2,1,1,1);
    bulb(rail,x,2.217,-1.2,.046);
  }
  box(rail,dark,0,3.46,-1.29,7.82,.042,.037);
  for(let j=0;j<7;j++){
    const x=-3.49+1.11*j;
    const spot=post(rail,dark,x,3.38,-1.29,.04,.137);
    spot.rotation.x=.31;
    post(rail,whiteGlow,x,3.31,-1.31,.033,.023);
  }
  // Instances with contrasting materials are joined once. Keep lamps and
  // their sprites together as the roof separates in the exploded view.
  for(const g of [fixed,canopy,loose,grille,storefront,...settings]){
    batch(T,g);
  }
  scene.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.material.isMeshBasicMaterial||o.material===mural)return;
    o.castShadow=true;o.receiveShadow=true;
  });
  const sun=new T.DirectionalLight(0xffedd5,1.88);
  sun.position.set(6,9,4.5);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:30});
  sun.shadow.normalBias=.018;sun.shadow.bias=-.00036;sun.shadow.radius=3;
  const bounce=new T.HemisphereLight(0xfff8ec,0xdbc5aa,1.68);
  const fill=new T.DirectionalLight(0xfff4d9,.73);fill.position.set(-1,4,5);
  scene.add(sun,bounce,fill);
  for(const x of [-2.08,1.37]) {
    const lamp=new T.PointLight(0xffc36b,0,4.5,1.5);
    lamp.position.set(x,2.58,.352);scene.add(lamp);lateLights.push(lamp);
  }
  const ground=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.21}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.278;ground.receiveShadow=true;scene.add(ground);

  let lastW=0,lastH=0;
  const vec=(...v)=>new T.Vector3(...v);
  function frame(eye,look,fov) {
    camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;
    camera.updateProjectionMatrix();
  }
  function configure({paint=1,light=1,lift=0,window=0,tables=1,cards=1,section=0}){
    oldMarker.visible=paint<.18;
    storefront.visible=window>.002;
    storefront.position.x=3*(1-window);
    canopy.position.y=lift*1.78;
    lights.position.y=lift*.6;rail.position.y=lift*.21;
    loose.visible=tables>.01;
    loose.position.z=(1-tables)*4.35;
    grille.position.x=-.46*lift;
    settings.forEach((setting,i)=>{
      const arrive=ease(cards,.115*i,.74+.115*i);
      setting.position.set(0,.66*(1-arrive),0);
      setting.visible=arrive>.009;
      setting.scale.setScalar(Math.max(.06,arrive));
      const anchor=new T.Vector3((i-1)*2.2,.768,-1.25);
      setting.position.addScaledVector(anchor,1-arrive);
    });
    mural.uniforms.coverage.value=paint;
    mural.uniforms.ink.value=ease(paint,.35,1);
    mural.uniforms.strength.value=light;
    bulbGlass.color.setRGB(.51+light*2,.485+light*1.62,.38+light*.73);
    glints.forEach(({halo,spark})=>{halo.material.opacity=.54*ease(light,spark*.29,.60+spark*.36)});
    lateLights.forEach((l,i)=>l.intensity=4.1*ease(light,.14*i,.82+.14*i));
    sun.intensity=mix(1.84,1.05,light);bounce.intensity=mix(1.61,1.32,light);
    canopy.visible=section<.985;lights.visible=section<.985;
    canopy.position.z=-section*2.4;canopy.position.y+=section*3;
    lights.position.z=-section*2.4;lights.position.y+=section*3;
  }
  return function render(state={}){
    const w=state.width||canvas.clientWidth,h=state.height||canvas.clientHeight;
    if(w<2||h<2)return;
    if(w!==lastW||h!==lastH){
      renderer.setPixelRatio(state.width?1:Math.min(devicePixelRatio||1,1.7));
      renderer.setSize(w,h,false);lastW=w;lastH=h;
    }
    camera.aspect=w/h;
    configure(state);
    if(state.eye){
      frame(vec(...state.eye),vec(...state.focus),state.fov);
    }else{
      const {angle=.43,tilt=.36,scale=1,lift=0,section=0}=state;
      const target=vec(0,1.54+lift*.54,0);
      const distance=18/scale;
      const eye=vec(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt)).multiplyScalar(distance).add(target);
      const field=Math.max(3.83+lift*.65,5.42/camera.aspect)*(1-section*.13);
      frame(eye,target,T.MathUtils.radToDeg(2*Math.atan(field/18)));
    }
    renderer.render(scene,camera);
  };
}
