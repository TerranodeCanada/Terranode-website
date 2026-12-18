/* Raju Omlet, Etobicoke. The counter's nineteen unequal drops become
   a passage of lamps, then settle back between the individual slats. */
import * as T from './assets/vendor/three-170.js';
import { map } from './counter-kit.js';
import { seed } from './counter-fittings.js';
import { ease, mix, plate, vertex, fit, project, shotAt } from './counter-camera.js';

const tau=Math.PI*2;
const span=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
const positions=[390,425,460,495,531,568,605,643,681,721,761,801,843,885,927,971,1015,1062,1108,1147];
// Pixel positions include the bright line at the far stone return.
const bottoms=[615,570,535,617,570,535,622,574,536,626,580,537,629,581,540,627,575,539,563,632];
const referenceZ=22;
const photoH=1280*2/3;
const spots=[[65,61],[199,40],[497,69],[672,52],[814,38],[990,19],
  [615,140],[714,133],[837,124],[960,111]];

// A ray through the gap at (701,556) in the photograph is the axis of
// the first move. The projection offsets compensate for object-fit:cover.
const path=[
  // t      camera xyz             look xyz             focal / height
  [0,       0,1.72,31,             0,1.72,21,             9/8.53333],
  [.07,     0,1.72,30.78,          0,1.72,20.78,          9/8.53333],
  [.139,    0,1.72,29.10,          0,1.72,19.10,          9/8.53333],
  [.206,    0,1.72,23.62,          0,1.72,13.62,          .91],
  [.266,   -.47,1.58,14.52,       -.26,1.59,6.65,         .793],
  [.309,  -1.47,1.215,7.64,       -.47,1.32,2.19,         .792],
  [.353,  -1.635,.937,3.79,        .45,1.027,1.65,        .89],
  [.387,   -.786,1.023,3.115,     1.08,1.11,1.24,         .916],
  [.434,   1.85,1.895,5.12,        .88,1.57,.64,          .823],
  [.49,    5.36,4.715,9.66,        .24,2.365,.19,         .939],
  [.551,   5.32,5.215,11.995,      .13,2.41,.09,         1.107],
  [.61,    1.98,4.29,13.41,        .1,2.25,.1,           1.246],
  [.682,  -3.132,3.05,14.08,       .02,1.976,.01,        1.451],
  [.752,  -5.58,3.716,14.20,       0,1.912,.01,          1.68],
  [.856,  -6.395,4.511,14.33,      0,1.899,.01,          1.85]
];

function fly(camera,stage,t,u){
  const p=fit(camera,stage,t);
  if(t>=.854)return;
  const {width,height,anchorX,anchorY,photoHeight,orbit}=stage;
  const aspect=width/height;
  const phone=1-ease(.69,1.42,aspect);
  const [x,y,z,ax,ay,az,f]=shotAt(path,t);
  const home=ease(.749,.854,t);
  const eye=new T.Vector3(x,y,z),aim=new T.Vector3(ax,ay,az);
  const arc=span(.38,.481,.703,.824,t)*orbit;
  if(arc)eye.sub(aim).applyAxisAngle(new T.Vector3(0,1,0),arc).add(aim);
  camera.position.copy(eye.lerp(camera.position,home));
  camera.lookAt(aim.lerp(new T.Vector3(0,1.899,.01),home));
  camera.rotateZ(.066*Math.sin((t-.182)*25)*span(.16,.231,.342,.455,t));
  camera.updateMatrixWorld();

  const ph=Math.max(photoHeight,aspect/1.5),pw=ph*1.5/aspect;
  const zoom=9/Math.max(.1,z-referenceZ);
  const originalX=(1-pw)*anchorX+pw*701/1280;
  const originalY=(photoHeight-ph)*anchorY+ph*556/photoH;
  const open=1-ease(.027,.209,t);
  const level=1-ease(.148,.242,t);
  const wide=ease(.366,.495,t), settle=ease(.595,.704,t);
  const fx=.5+(originalX-.5)*open+.104*wide*(1-phone);
  const fy=.5+(originalY-.5)*open+wide*mix(-.042-.024*phone,.036-.039*phone,settle);
  u.crop.value.set(1/(pw*zoom),1/(ph*zoom),701/1280-fx/(pw*zoom),556/photoH-fy/(ph*zoom));
  u.edge.value=(photoHeight-originalY)*zoom+fy;
  const focal=f*mix(1,ph,level)*mix(1,Math.min(1,aspect/1.026),wide);
  p[0]=mix(2*focal/aspect,p[0],home);
  p[5]=mix(2*focal,p[5],home);
  p[8]=mix(1-2*fx,p[8],home);
  p[9]=mix(2*fy-1,p[9],home);
  u.centre.value.set(fx,1-fy);
  u.aspect.value=aspect;
}

const opening=`
  uniform sampler2D photo;
  uniform vec4 crop;
  uniform vec2 bulbs[10];
  uniform float t,edge;
  varying vec2 screenUV;
  void main(){
    vec2 view=vec2(screenUV.x,1.-screenUV.y);
    vec2 uv=view*crop.xy+crop.zw;
    vec3 original=texture2D(photo,clamp(uv,0.,1.)).rgb;
    original=mix(original,vec3(.078,.098,.078),smoothstep(edge-.068,edge,view.y)
      *(1.-step(.999,edge)));
    vec2 px=uv*vec2(1280.,853.333);
    float warmth=0.;
    for(int i=0;i<10;i++){
      vec2 d=px-bulbs[i];
      float pulse=smoothstep(.014,.061,t-.025*abs(bulbs[i].x/640.-1.));
      warmth+=pulse*(exp(-length(d)/29.)*1.12+exp(-length(d)/7.));
      float fall=d.x+.046*d.y;
      warmth+=pulse*.18*exp(-abs(fall)/(5.+abs(d.y)*.19))*smoothstep(0.,42.,d.y)
        *(1.-smoothstep(43.,355.,d.y));
    }
    float night=smoothstep(.041,.142,t);
    vec3 col=mix(original,original*vec3(.084,.123,.148),night);
    col+=vec3(1.,.64,.21)*warmth;
    gl_FragColor=vec4(col,1.-smoothstep(.103,.169,t));
  }`;

// A batched set of cylindrical sources, each with a falloff, ferrule
// and optical halo. Their centre lines live in world space. Only the
// cross section faces the eye. The rods obey the model's depth buffer.
function pendants(scene,u,order){
  const quad=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry().copy(quad);
  const data=new T.InstancedBufferAttribute(new Float32Array(430*4),4).setUsage(T.DynamicDrawUsage);
  const tint=new T.InstancedBufferAttribute(new Float32Array(430*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('source',data);
  geo.setAttribute('lamp',tint);
  const mat=new T.ShaderMaterial({
    uniforms:u,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 source;
      attribute vec3 lamp;
      uniform float beam;
      uniform vec2 pulse;
      varying vec2 local;
      varying vec4 optical;
      void main(){
        vec3 dir=cameraPosition-source.xyz;
        vec3 right=normalize(vec3(dir.z,0.,-dir.x));
        float r=lamp.x, h=source.w;
        vec2 offset=position.xy*vec2(42.*r,h+42.*r);
        vec3 world=source.xyz+offset.x*right+vec3(0.,offset.y-.5*h,0.);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        vec4 centre=projectionMatrix*viewMatrix*vec4(source.xyz,1.);
        float x=.5+.5*centre.x/max(.01,centre.w);
        float distanceX=abs(beam-x);
        float spot=beam<0.?0.:exp(-12.*distanceX);
        float glint=exp(-29.*abs(abs(x-pulse.x)-pulse.y*.82));
        spot+=glint*(1.-smoothstep(.2,1.,pulse.y));
        float visible=smoothstep(.13,1.15,centre.w);
        optical=vec4(h/r,lamp.y*visible,lamp.z,spot);
        local=vec2(offset.x,offset.y-.5*h)/r;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying vec4 optical;
      void main(){
        float h=optical.x;
        vec2 off=vec2(local.x,local.y-clamp(local.y,-h,0.));
        float d=length(off);
        float aa=max(.16,fwidth(d));
        float core=1.-smoothstep(1.-aa,1.+aa,d);
        float end=length(local+vec2(0.,h));
        float crown=length(local);
        float halo=exp(-d*.312)*.33+exp(-d*.109)*.09;
        float spec=exp(-end*.23)+exp(-crown*.28);
        float cap=step(0.,local.y)*step(local.y,2.1)*(1.-smoothstep(.9,1.28,abs(local.x)));
        vec3 gold=mix(vec3(1.,.326,.045),vec3(1.,.792,.38),optical.z);
        vec3 glow=gold*(halo+spec*.48)*(1.+optical.w*2.);
        vec3 base=mix(gold,vec3(1.,.97,.78),.51+.49*optical.z);
        glow+=base*core*(1.55+optical.w)+gold*cap*.38;
        glow+=vec3(.28,.97,1.)*optical.w*(core+1.6*halo+.84*spec);
        float energy=optical.y*(1.-smoothstep(13.,21.,d));
        gl_FragColor=vec4(glow*energy,min(1.,(core*1.9+.53*halo+.29*spec)*energy));
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=order;
  scene.add(mesh);
  let count=0;
  return {
    mesh,
    add(x,y,z,length,radius,intensity,hue=.57){
      if(intensity<.003 || length<=0)return;
      data.setXYZW(count,x,y,z,length);
      tint.setXYZ(count++,radius,intensity,hue);
    },
    flush(){
      geo.instanceCount=count;
      mesh.visible=count>0;
      count=0;
      data.needsUpdate=tint.needsUpdate=true;
    }
  };
}

// Draw individual suspension cables and a flight of luminous drops in
// two calls. The front row starts at the exact pixels in the photograph.
function installation(scene,u){
  const front=pendants(scene,u,8);
  const lamps=pendants(scene,u,1);
  const lineGeo=new T.BufferGeometry();
  const wire=new T.BufferAttribute(new Float32Array(6*430),3).setUsage(T.DynamicDrawUsage);
  lineGeo.setAttribute('position',wire);
  const lines=new T.LineSegments(lineGeo,new T.LineBasicMaterial({
    color:0xf6c774,transparent:true,depthWrite:false,opacity:.18
  }));
  scene.add(lines);
  lines.frustumCulled=false;
  const rand=seed(526);
  const backdrop=Array.from({length:147},(_,i)=>({
    a:tau*i/147, r:6.76+2.14*rand(), k:rand(), color:rand()
  }));
  function arrange(t,parts,lash){
    let count=0;
    function hang(x,y,z,h,r,light,hue){
      if(light<.01)return;
      lamps.add(x,y,z,h,r,light,hue);
      wire.setXYZ(count++,x,y,z);
      wire.setXYZ(count++,x,Math.max(13,y+4),z);
    }
    const rise=ease(.074,.206,t);
    for(let i=0;i<positions.length;i++){
      const px=positions[i],offset=(px-701)/100;
      const x=offset*(1+rise*.62)+Math.sign(offset)*.43*rise;
      const local=t-.023*Math.abs(offset)*.22;
      const length=(bottoms[i]-480)/100;
      const wake=ease(.036,.11,local);
      const lift=ease(.083,.2,local);
      const top=2.48+lift*(2+Math.cos(i*1.52)*.55);
      const h=wake*(length+lift*(2.2+.83*Math.cos(i*1.12)));
      front.add(x,top,referenceZ-.3*lift*Math.abs(offset),h,.019+.01*lift,
        wake*(1-ease(.189,.243,t)),.69);
    }
    const rush=span(.109,.215,.322,.418,t);
    if(rush>0){
      for(let j=0;j<37;j++){
        const k=j/36;
        const z=21.15-17.95*k;
        const centre=-1.58*k*k;
        const wave=Math.sin(k*10.-t*24.);
        const fall=1-ease(.265,.378,t-.053*k);
        for(const side of [-1,1]){
          const angle=k*15.-t*22.+side*1.85;
          const x=centre+side*(1.05+.55*Math.cos(angle)+.49*k+.36*wave*wave+(1-fall)*5.4);
          const y=3.48+1.13*Math.sin(angle)+.54*wave;
          const h=1.78+.91*Math.sin(angle+.85)+.365*Math.sin(j*.68);
          hang(x,y,z,h,.016+.006*Math.cos(k*11),rush*fall*(.54+.17*Math.cos(angle)),.48+.42*wave);
          if(j%2===0)hang(x*1.5+side*1.7,y+.95,z+.1,h*1.42,.025,rush*fall*.32,.17);
        }
      }
    }
    // A second curtain surrounds the room in deep perspective. Keep a
    // broad opening in the arc in front of the travelling camera.
    const reveal=span(.218,.384,.745,.853,t);
    if(reveal>0){
      const a=Math.atan2(lash.x,lash.z);
      for(const {a:theta,r,k,color} of backdrop){
        const phase=theta-a;
        const side=1-Math.cos(phase);
        const drape=.5+.5*Math.cos(4*theta+t*7.);
        const down=.5+.5*Math.sin(theta*2-t*5.3);
        const x=Math.sin(theta)*r,z=Math.cos(theta)*r;
        const open=ease(.7,1.43,side);
        const stageCentre=ease(1.45,1.963,side);
        const h=.25+1.19*k+.98*drape;
        const y=2.21+down*3.15+2.25*drape+1.32*k+stageCentre*2.76;
        const strength=(.24+.47*color)*reveal*open*(1-stageCentre*.63);
        hang(x,y,z,h,.012+.018*color,strength,.25+.69*color);
        if(k>.48)hang(x*1.45,y-.9,z*1.45,.16+.67*down,.02,strength*.37,.14);
      }
    }
    // Warm pools follow the real track, then climb back down the front.
    const active=span(.227,.303,.735,.85,t);
    const {rail,drops,strips}=parts;
    if(active){
      for(let i=0;i<7;i++){
        const x=-3.319+i*1.107;
        const y=3.224+rail.position.y;
        lamps.add(x,y,.467,.027,.048,active*(.45+.136*Math.sin(t*43-i*.62)),.79);
      }
      drops.forEach(({channel,h,x},i)=>{
        const pulse=.5+.5*Math.cos(31*t-i*.65);
        lamps.add(x,channel.position.y+1.121,1.253+strips.position.z,h,.012,
          active*mix(.75,.31,ease(.354,.507,t))*(.73+.39*pulse),.67);
      });
    }
    lineGeo.setDrawRange(0,count);
    lines.visible=!!count;
    lines.material.opacity=.21*Math.max(rush,reveal);
    wire.needsUpdate=true;
    lamps.flush();
    front.flush();
  }
  return {arrange};
}

function flecks(scene,u){
  const rand=seed(612);
  const geo=new T.BufferGeometry();
  const values=[];
  for(let i=0;i<2250;i++)values.push((rand()-.5)*27,rand()*10-.3,rand()*37-12);
  geo.setAttribute('position',new T.Float32BufferAttribute(values,3));
  const mesh=new T.Points(geo,new T.ShaderMaterial({
    uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float t, ambience, pixels;
      varying float intensity, hue;
      void main(){
        float seed=dot(position,vec3(958.2,14.6,135.4));
        vec3 pos=position+vec3(sin(seed+t*7.)*.26,t*1.56,cos(seed+t*6.)*.41);
        vec4 eye=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*eye;
        hue=fract(seed);
        gl_PointSize=clamp(pixels*(.017+.088*pow(hue,4.))/max(.01,-eye.z),1.5,45.);
        intensity=ambience*(.36+.28*sin(seed+t*19.))*smoothstep(.25,2.5,-eye.z);
      }`,
    fragmentShader:`
      varying float intensity,hue;
      void main(){
        float r=length(gl_PointCoord-.5);
        float core=(1.-smoothstep(.04,.22,r));
        float rim=exp(-abs(r-.28)*15.);
        vec3 color=mix(vec3(.25,.78,.71),vec3(1.,.75,.33),hue);
        gl_FragColor=vec4(color,intensity*(core+.21*rim+.43*exp(-r*6.)));
      }`
  }));
  scene.add(mesh);
  return mesh;
}

// A low, brushed reflecting surface. The second camera sees the same
// suspended assemblies and lights from below, so reflections turn with them.
function pool(scene,renderer,u){
  const target=new T.WebGLRenderTarget(2,2);
  const mirror=new T.PerspectiveCamera();
  mirror.matrixAutoUpdate=false;
  u.reflection={value:target.texture};
  u.rays={value:new T.Matrix4()};
  u.mirrorMix={value:0};
  const sky=plate(scene,u,`
    uniform float t,ambience,aspect,mirrorMix;
    uniform vec2 centre;
    uniform mat4 rays;
    uniform sampler2D reflection;
    varying vec2 screenUV;
    float grain(vec2 p){
      return fract(52.982*fract(dot(p,vec2(.06711,.005837))));
    }
    void main(){
      vec2 q=(screenUV-centre)*vec2(aspect,1.);
      vec3 ray=normalize((rays*vec4(screenUV*2.-1.,1.,1.)).xyz);
      float distance=length(q);
      float haze=exp(-length((q-vec2(.06,.081))*vec2(1.2,1.94))*2.61);
      float horizon=exp(-4.2*abs(ray.y));
      float line=sin(ray.x*34.+t*4.+ray.y*4.)*.5+.5;
      float glow=exp(-abs(q.x)*2.1);
      vec3 air=vec3(.018,.048,.062)+vec3(.013,.234,.229)*haze;
      air+=vec3(.32,.161,.057)*glow*horizon;
      air+=vec3(.012,.045,.049)*line*line*horizon;
      float plane=smoothstep(.005,.31,-ray.y);
      vec2 xy=vec2(1.-screenUV.x,screenUV.y);
      float noise=grain(vec2(gl_FragCoord.y,t*.005));
      float rough=.0003+smoothstep(.05,.48,-q.y)*.009;
      xy.x+=rough*(noise-.5);
      vec3 sheen=vec3(0.);
      for(int i=-2;i<=2;i++){
        float d=float(i)/2.;
        sheen+=texture2D(reflection,xy+vec2(d*rough*.4,d*rough*2.3)).rgb*.2;
      }
      vec3 water=vec3(.014,.068,.076)+vec3(.046,.13,.115)*glow*horizon;
      water+=sheen*mix(.73,.12,smoothstep(.07,.61,-q.y))*mirrorMix;
      float depth=abs(ray.y);
      water+=vec3(.17,.096,.031)*horizon*line*glow;
      vec3 col=mix(air,water,plane);
      col*=1.-.76*smoothstep(.32,1.32,distance);
      col+=.022*(grain(gl_FragCoord.xy)-.5);
      gl_FragColor=vec4(col,ambience);
    }`,-10);
  sky.material.depthTest=true;
  sky.material.vertexShader=vertex.replace('position.xy,0.','position.xy,1.');
  // The same atmosphere veils the room until the camera reaches it.
  // Drawing it in front of the solids but behind the pendants lets the
  // light channels appear without a hard cut to a dark silhouette.
  const veilU={...u,ambience:{value:0}};
  const veil=plate(scene,veilU,sky.material.fragmentShader,-8);
  return {
    sky,veil,
    prepare(camera){
      // Rendering into a texture needs a different set of material programs
      // on some GPUs. Build both variants before the first trip through.
      renderer.setRenderTarget(target);
      renderer.compile(scene,camera);
      renderer.setRenderTarget(null);
      return renderer.compileAsync(scene,camera);
    },
    reflect(camera,stage,t){
      veil.visible=!!stage && t<.318;
      if(!stage||!sky.visible)return;
      veilU.ambience.value=1-ease(.187,.318,t);
      u.rays.value.copy(camera.projectionMatrixInverse).premultiply(new T.Matrix4().extractRotation(camera.matrixWorld));
      const amount=span(.21,.297,.781,.85,t);
      u.mirrorMix.value=amount;
      if(!amount)return;
      const scale=Math.min(1,510/Math.max(stage.width,stage.height));
      target.setSize(Math.round(stage.width*scale),Math.round(stage.height*scale));
      mirror.matrix.copy(camera.matrixWorld);
      const basis=mirror.matrix.elements;
      // Reflect Y and reverse the local X axis to keep the camera right-handed.
      for(const i of [0,2,5,9])basis[i]*=-1;
      basis[13]=-1.1-basis[13];
      mirror.matrixWorldNeedsUpdate=true;
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrix.elements[8]*=-1;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      const mist=veil.visible;
      sky.visible=veil.visible=false;
      renderer.setRenderTarget(target);
      renderer.render(scene,mirror);
      renderer.setRenderTarget(null);
      sky.visible=true;
      veil.visible=mist;
    },
    dispose(){target.dispose();}
  };
}

function finishLight(groups,u){
  const materials=new Set();
  for(const part of groups)part.traverse(node=>{
    if(!node.isMesh || materials.has(node.material))return;
    const m=node.material;
    materials.add(m);
    m.onBeforeCompile=shader=>{
      for(const key of ['t','ambience','examine'])shader.uniforms[key]=u[key];
      shader.vertexShader='varying vec3 roomPosition;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        vec4 point=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          point=instanceMatrix*point;
        #endif
        roomPosition=(modelMatrix*point).xyz;`);
      shader.fragmentShader=`
        varying vec3 roomPosition;
        uniform float t, ambience;
        uniform vec2 examine;
      `+shader.fragmentShader.replace('#include <dithering_fragment>',`
        #include <dithering_fragment>
        if(ambience>0.){
          vec3 p=roomPosition;
          float stepIn=smoothstep(.241,.366,t-.019*p.y-.003*p.x);
          float warmth=smoothstep(.31,.652,t);
          float spot=exp(-abs(p.x-3.*sin((t-.444)*11.))*.83);
          vec3 col=gl_FragColor.rgb;
          vec3 key=mix(vec3(.34,.392,.418),vec3(1.02,.962,.875),warmth);
          vec3 lit=col*(key+vec3(.395,.261,.125)*spot);
          float arc=abs(fract((p.x+1.6843)/.2717+.5)-.5);
          lit+=vec3(.32,.153,.037)*exp(-arc*6.)*step(1.16,p.z)*step(abs(p.x-.76),2.49)
            *smoothstep(.06,1.21,p.y)*(1.-smoothstep(1.03,1.13,p.y));
          #ifdef STANDARD
            float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.46);
            lit+=rim*vec3(.21,.195,.097);
          #endif
          float inside=1.-smoothstep(.33,.787,abs(examine.x-p.y));
          lit*=1.-.72*examine.y*(1.-inside);
          lit=mix(vec3(.026,.108,.121),lit,stepIn);
          #ifndef STANDARD
            #ifndef USE_MAP
              lit=mix(vec3(1.,.884,.611),lit,smoothstep(.32,.506,t));
            #endif
          #endif
          gl_FragColor.rgb=mix(col,lit,ambience);
          #ifdef OPAQUE
          #else
            gl_FragColor.a*=mix(1.,stepIn,ambience);
          #endif
        }
      `);
    };
  });
}

// The fascia opens towards the guest. The timber and its light
// channels move independently, clear of the seating and stone returns.
function unfold(parts,t){
  const {floor,seating,divider,walls,staff,base,slats,strips,stone,rail,signs,fold,drops}=parts;
  const open=1-ease(.568,.714,t);
  const spacing=1-ease(.541,.672,t);
  const lower=1-ease(.348,.489,t);
  const placement=1-ease(.374,.486,t);
  floor.scale.z=1+spacing*.72/5.34;
  floor.position.z=2.63*(floor.scale.z-1);
  seating.position.z=.72*spacing;
  floor.position.y=-.22*spacing;
  seating.position.y=-.22*spacing;
  divider.position.z=-.52*spacing;
  walls.position.z=staff.position.z=-.71*spacing;
  stone.position.y=.526*open+lower*.96;
  slats.position.z=.359*open;
  strips.position.z=.881*open;
  signs.position.y=.749*open+placement;
  rail.position.y=1.44*open+placement*2.28;
  base.position.y=-.11*lower;
  fold(ease(.274,.466,t));
  drops.forEach(({channel,halo},i)=>{
    const fall=ease(.241+.0022*i,.394+.0022*i,t);
    const wave=.5+.5*Math.cos(27*t-i*.48);
    channel.position.y=(1-fall)*(1.39+.57*Math.cos(i*.68))+.113*wave*open;
    channel.position.z=(1-fall)*(.42+.36*Math.sin(i*.86));
    halo.scale.x=1+open*(.26+.52*wave);
  });
}

// The final credit is another curtain. Each column of tiny bulbs drops
// on a different clock, locks into the name, then lifts out of sight.
function marquee(scene,u){
  const mask=map(1728,432,(c,w)=>{
    c.fillStyle='white';
    c.textAlign='center';
    c.font='900 228px Arial, sans-serif';
    const name='RAJU OMLET';
    for(let i=0;i<name.length;i++){
      c.fillText(name[i],w*.5+167*(i-4.5),241,155);
    }
    c.font='bold 55px Arial, sans-serif';
    const credit='BUILT BY TERRANODE';
    for(let i=0;i<credit.length;i++)c.fillText(credit[i],w*.5+54*(i-8.5),371);
    for(const sign of [-1,1]){
      c.fillRect(w*.5+sign*640-94,349,188,3);
      c.beginPath();c.arc(w*.5+sign*541,350,8,0,tau);c.fill();
    }
  });
  mask.wrapS=mask.wrapT=T.ClampToEdgeWrapping;
  u.sign={value:mask};
  const glow=plate(scene,u,`
    varying vec2 screenUV;
    uniform float aspect,t;
    uniform vec2 centre;
    uniform sampler2D sign;
    void main(){
      float size=min(.788,aspect*.785);
      float y= mix(.721,.804,smoothstep(.62,1.24,aspect));
      vec2 pos=(screenUV-vec2(centre.x,y))*vec2(aspect,1.)/size;
      float index=floor((pos.x+.5)*152.);
      float pulse=.5+.5*sin(index*.258);
      float phase=abs(pos.x)*.02+.007*pulse;
      float enter=smoothstep(.593+phase,.646+phase,t);
      float exitTime=smoothstep(.761+phase,.819+phase,t);
      float fade=enter*(1.-exitTime);
      pos.y-=(1.-fade)*(1.-fade)*.43;
      vec2 uv=pos*vec2(1.,4.)+.5;
      vec2 cell=uv*vec2(152.,38.);
      float head=step(.323,uv.y);
      vec2 centreUV=(floor(cell)+.5)/vec2(152.,38.);
      float isBulb=texture2D(sign,centreUV).a;
      float roll=length(fract(cell)-.5);
      float dotLight=(1.-smoothstep(.21,.485,roll))*isBulb;
      float type=texture2D(sign,uv).a;
      float halation=textureLod(sign,uv,4.92).a;
      float mist=textureLod(sign,uv,6.65).a;
      float wire=1.-smoothstep(.0,.076,abs(fract(cell.x)-.5));
      float lead=wire*smoothstep(.57,.99,uv.y)*(.1+.16*pulse)*step(abs(pos.x),.486);
      float brightness=mix(type,.43*type+.69*dotLight,head);
      vec3 color=brightness*mix(vec3(1.,.94,.71),vec3(1.,.89,.546),head);
      color+=vec3(1.,.53,.115)*(.49*halation+.35*mist+lead);
      color+=vec3(1.,.63,.28)*exp(-abs(pos.y-.083)*59.)*wire*(1.-fade);
      gl_FragColor=vec4(color,fade);
    }`,-6);
  glow.material.blending=T.AdditiveBlending;
  glow.material.depthTest=true;
  glow.material.vertexShader=vertex.replace('position.xy,0.','position.xy,1.');
  return glow;
}

export function createFilm(scene,parts,image,renderer){
  const photo=new T.Texture(image);
  photo.flipY=false;
  photo.needsUpdate=true;
  renderer.initTexture(photo);
  const u={
    t:{value:0},ambience:{value:0},photo:{value:photo},
    crop:{value:new T.Vector4()},centre:{value:new T.Vector2()},edge:{value:1},
    bulbs:{value:spots.map(([x,y])=>new T.Vector2(x,y))},
    aspect:{value:1},pixels:{value:1},beam:{value:-1},pulse:{value:new T.Vector2(-1,1)},examine:{value:new T.Vector2()}
  };
  const groups=Object.values(parts).filter(g=>g.isGroup);
  finishLight(groups,u);
  const poolView=pool(scene,renderer,u);
  const curtain=installation(scene,u);
  const dust=flecks(scene,u);
  const credit=marquee(scene,u);
  const photoPlate=plate(scene,u,opening,6);
  let split=false,screen,progress;
  return {
    pose(camera,stage,t){
      screen=stage;
      progress=t;
      const active=!!stage&&t<.854;
      u.t.value=t;
      u.ambience.value=active?1-ease(.768,.854,t):0;
      u.pixels.value=stage?.height||1;
      u.beam.value=stage?.beam??-1;
      u.pulse.value.set(stage?.ripple??-1,stage?.pulse??1);
      credit.visible=active&&t>.593&&t<.845;
      photoPlate.visible=active&&t<.169;
      poolView.sky.visible=dust.visible=active;
      if(stage)fly(camera,stage,t,u);
      const separate=active&&t<.714;
      if(separate||split)unfold(parts,separate?t:1);
      const changed=separate||split;
      split=separate;
      curtain.arrange(active?t:1,parts,camera.position);
      return changed;
    },
    details(camera,stage,t){
      u.examine.value.set(0,0);
      if(!stage||t<.444||t>.692)return;
      const anchors=[
        new T.Vector3(.002,3.28+parts.rail.position.y,.49),
        new T.Vector3(-1.133,1.151+parts.stone.position.y,1.274),
        new T.Vector3(1.788,.806+parts.drops[13].channel.position.y,1.265+parts.strips.position.z)
      ];
      return project(camera,stage,anchors,u.examine.value);
    },
    reflect(camera){
      const visible=credit.visible;
      credit.visible=false;
      poolView.reflect(camera,screen,progress);
      credit.visible=visible;
    },
    prepare:poolView.prepare,
    dispose:poolView.dispose
  };
}
