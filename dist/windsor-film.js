/* Jimmy John's, Windsor. One time parameter drives the lens, the light
   and the actual assemblies. A backwards scroll retraces the same path. */
import * as T from './assets/vendor/three-170.js';
import { map } from './counter-kit.js';

import { ease, mix, vertex, plate, shotAt, fit, project } from './counter-camera.js';

// The photograph falls away along a moving section. Keep UVs in the
// original photo's pixel space, even for the shorter mobile crop.
const photograph=`
  uniform sampler2D photo;
  uniform vec4 crop;
  uniform float t, photoHeight, aspect;
  varying vec2 screenUV;
  void main(){
    vec2 view=vec2(screenUV.x,1.-screenUV.y);
    vec2 uv=(view-.5)*crop.xy+crop.zw;
    vec3 source=texture2D(photo,clamp(uv,0.,1.)).rgb;
    source=mix(source,vec3(.078,.098,.078),smoothstep(photoHeight-.08,photoHeight,view.y)
      * (1.-step(.999,photoHeight)));
    float sweep=smoothstep(.032,.202,t);
    float d=view.y+.29*(view.x-.5)+.043*sin(view.x*3.14159)-1.32+1.65*sweep;
    float alive=smoothstep(.032,.082,t)*(1.-smoothstep(.161,.202,t));
    vec3 line=vec3(1.,.094,.023)*exp(-abs(d)*20.)*.57;
    line+=vec3(1.,.56,.29)*exp(-abs(d)*146.);
    line+=vec3(1.)*(1.-smoothstep(.0004,.0021,abs(d)));
    float matte=1.-smoothstep(-.09,.018,d);
    float glow=alive*exp(-abs(d)*17.);
    gl_FragColor=vec4(source*matte+line*alive,clamp(matte+glow,0.,1.));
  }`;

// Project a drafting grid onto an infinite floor and shade a distant
// backlight. The model, including its glass, occludes these in depth.
const atelier=`
  uniform float t, aspect, room, focus;
  uniform vec2 centre;
  uniform mat4 ray;
  varying vec2 screenUV;
  float ink(float d,float w){
    float span=max(.00001,fwidth(d));
    return 1.-smoothstep(0.,span*w,abs(d));
  }
  float rand(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711,.005837))));
  }
  void main(){
    vec2 q=(screenUV-centre)*vec2(aspect,1.);
    float radius=length(q);
    float a=atan(q.x,q.y);
    float sun=mix(.54,.422,focus)*min(1.,aspect*1.47);
    float edge=radius-sun;
    float haze=exp(-abs(edge)*5.);
    float disk=1.-smoothstep(-.001,.001,edge);
    vec3 c=vec3(.025,.043,.048)+vec3(.03,.066,.073)*exp(-radius*1.9);
    c+=haze*vec3(.39,.054,.023)+vec3(.47,.079,.022)*exp(-abs(edge)*20.);
    c+=disk*mix(vec3(.29,.034,.007),vec3(.83,.124,.031),smoothstep(-sun,sun,-q.y));
    c+=vec3(1.,.63,.39)*(exp(-abs(edge)*170.)*.88+ink(edge,1.3));
    c+=vec3(1.,.53,.29)*.38*ink(edge-.019,1.05);
    float dashes=step(.82,fract((a+t*.75)*64./3.14159));
    c+=vec3(1.,.6,.35)*.5*dashes*step(.026,edge)*(1.-smoothstep(.028,.032,edge));
    c+=vec3(.64,.39,.25)*ink(edge-.135,.68)*.33;
    // Haze along the horizon behind the counter.
    vec3 dir=normalize((ray*vec4(2.*screenUV-1.,1.,1.)).xyz);
    float ground=(cameraPosition.y+.82)/max(.0001,-dir.y);
    vec2 point=cameraPosition.xz+dir.xz*ground;
    float r=length(point);
    vec2 fw=max(vec2(.0001),fwidth(point));
    vec2 line=1.-smoothstep(vec2(0.),fw*.85,abs(fract(point+.5)-.5));
    line*=1.-smoothstep(.035,.4,fw);
    float grid=max(line.x,line.y);
    float halo=ink(r-5.28,1.4)+.32*ink(r-5.38,.7)+.45*ink(r-7.8,1.);
    float warm=exp(-abs(r-4.9)*1.3);
    float pool=exp(-abs(q.x)*4.)*(.54+.46*exp(-abs(q.y)*2.));
    vec3 floorCol=vec3(.04,.059,.065)+vec3(.26,.07,.027)*warm;
    floorCol+=vec3(.7,.09,.035)*pool*(.2+.8*smoothstep(5.,13.,r));
    floorCol+=vec3(.65,.44,.33)*(.27*grid+halo*.79)*(1.-smoothstep(7.,23.,r));
    float floorMix=smoothstep(.0,.28,-dir.y)*(.72+.28*focus);
    c=mix(c,floorCol,floorMix);
    c+=vec3(.23,.125,.064)*exp(-abs(dir.y)*18.)*exp(-abs(q.x)*2.);
    c*=1.-.77*smoothstep(.37,1.13,radius);
    c+=.028*(rand(gl_FragCoord.xy)-.5);
    gl_FragColor=vec4(c,room);
  }`;

// Screen-sized backdrop is opaque before the paper is revealed. Draw it
// before the opaque objects, then let its alpha lift to show the page.
function backdrop(scene,uniforms){
  const sky=plate(scene,uniforms,atelier,-10);
  // Use depth at infinity to avoid drawing over opaque surfaces, while
  // keeping alpha blending for the final handoff and the glass in front.
  sky.material.depthTest=true;
  sky.material.vertexShader=vertex.replace('position.xy,0.','position.xy,1.');
  return sky;
}

function motes(scene,uniforms){
  let seed=921;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const positions=[];
  for(let i=0;i<1250;i++)positions.push(22*rnd()-11,11*rnd()-1,19*rnd()-8);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const dust=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float t, room, pixels;
      varying float light;
      void main(){
        float key=position.x*83.2+position.z*19.5;
        vec3 p=position+vec3(.23*sin(key+t*9.),t*2.4,.36*cos(key+t*6.));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float k=fract(key);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.025+.077*k)*pixels/max(1.,-mv.z),1.,24.);
        light=room*(.55+.35*sin(key+t*12.))*smoothstep(.5,3.,-mv.z);
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        float d=length(gl_PointCoord-.5);
        float spot=.26*exp(-8.*d)+.64*(1.-smoothstep(.0,.19,d));
        gl_FragColor=vec4(1.,.68,.4,spot*light);
      }`
  }));
  scene.add(dust);
  return dust;
}

const lighting=`
  uniform float t, room, tracing, burn;
  uniform vec2 examine;
  varying vec3 worldPoint;
  float section(vec3 p){
    return p.y-.24*p.x+.14*p.z-burn;
  }
`;

// Keep the material maps, lights and shadows of the working model. Behind
// the moving cut, temporarily replace the finish with dark drafting ink.
function* traceMaterials(parts,uniforms){
  const materials=new Set(), edges=[];
  const lines=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 worldPoint;
      void main(){
        worldPoint=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
        gl_Position.z-=.00013*gl_Position.w;
      }`,
    fragmentShader:lighting+`
      void main(){
        float d=section(worldPoint);
        float line=exp(-abs(d)*4.);
        float draft=tracing*smoothstep(-.32,.06,d);
        float strength=.046+.58*draft+.75*line;
        vec3 ink=mix(vec3(.94,.71,.53),vec3(1.,.27,.08),line);
        gl_FragColor=vec4(ink,room*strength);
      }`
  });
  const geometry=new Map();
  for(const part of Object.values(parts)){
    const solids=[];
    part.traverse(o=>{if(o.isMesh)solids.push(o);});
    for(const mesh of solids){
      const m=mesh.material;
      if(!materials.has(m)&&!(m.transparent && m.isMeshBasicMaterial)){
        materials.add(m);
        m.onBeforeCompile=shader=>{
          for(const key of ['t','room','burn','tracing','examine'])shader.uniforms[key]=uniforms[key];
          shader.vertexShader='varying vec3 worldPoint;\n'+shader.vertexShader.replace(
            '#include <project_vertex>',`#include <project_vertex>
            worldPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
          shader.fragmentShader=lighting+shader.fragmentShader.replace(
            '#include <dithering_fragment>',`
            #include <dithering_fragment>
            if(room>0.){
              float s=section(worldPoint);
              float draft=tracing*smoothstep(-.32,.06,s);
              vec3 col=gl_FragColor.rgb;
              float grey=dot(col,vec3(.245,.64,.115));
              vec3 base=col*(.83+.21*col)+vec3(.012,.004,.001);
              #ifdef STANDARD
                float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
                base+=rim*vec3(.43,.139,.062);
              #endif
              vec3 ink=vec3(.011,.031,.039)+grey*vec3(.13,.125,.119);
              vec3 lit=mix(base,ink,draft);
              lit+=vec3(1.,.116,.025)*exp(-abs(s)*6.)*.83;
              lit+=vec3(1.,.82,.49)*exp(-abs(s)*65.);
              float outside=smoothstep(.63,.93,abs(worldPoint.y-examine.x));
              lit*=1.-.78*examine.y*outside;
              gl_FragColor.rgb=mix(col,lit,room);
            }`);
        };
      }
      if(m.transparent && m.isMeshBasicMaterial)continue;
      if(!geometry.has(mesh.geometry)){
        yield;
        geometry.set(mesh.geometry,new T.EdgesGeometry(mesh.geometry,34));
      }
      const outline=new T.LineSegments(geometry.get(mesh.geometry),lines);
      outline.renderOrder=2;
      mesh.add(outline);
      edges.push(outline);
    }
  }
  return edges;
}


// A temporary projection takes its slab lettering from the sign outside
// the Windsor shop. The completed interior keeps its plain red finish.
function projectSign(skin,uniforms){
  const letters={
    J:[77,'M15 0H77V19H68V73Q68 112 26 112Q12 112 1 106V78Q12 84 20 84Q33 84 33 70V19H15Z'],
    I:[63,'M1 0H62V19H49V69H62V88H1V69H14V19H1Z'],
    M:[141,'M1 0H54L71 40L88 0H140V19H130V69H140V88H88V69H98V31L73 88H62L39 32V69H48V88H1V69H11V19H1Z'],
    Y:[111,'M0 0H54V18H46L59 38L70 18H63V0H110V19H102L72 57V69H84V88H25V69H37V57L8 19H0Z'],
    O:[103,'M51 -2C-15 -2 -15 90 51 90C119 90 119 -2 51 -2ZM51 20C71 20 71 68 51 68C32 68 32 20 51 20Z'],
    H:[115,'M0 0H55V19H44V33H71V19H61V0H115V19H105V69H115V88H61V69H71V54H44V69H55V88H0V69H10V19H0Z'],
    N:[115,'M0 0H46L81 45V19H70V0H115V19H105V88H76L35 35V69H45V88H0V69H10V19H0Z'],
    '’':[37,'M1 0H35V18Q35 44 2 46V32Q17 30 18 20H1Z'],
    S:[90,'M5 88V56H25Q29 70 45 70Q57 70 57 64Q57 59 36 56Q4 51 4 28Q4 -2 41 -2Q59 -2 65 6V0H84V29H64Q59 18 46 18Q37 18 37 23Q37 28 55 31Q87 36 87 60Q87 90 49 90Q34 90 25 83V88Z']
  };
  const stamp=map(1792,512,(ctx,w,h)=>{
    ctx.fillStyle='white';
    ctx.save();
    const name='JIMMY JOHN’S';
    const width=[...name].reduce((n,key)=>n+(letters[key]?.[0]??39)+4,0);
    ctx.translate(w*.5,131);
    ctx.scale(1480/width,1.72);
    ctx.translate(-width*.5,0);
    ctx.shadowColor='white';
    ctx.shadowBlur=11;
    for(const key of name){
      const letter=letters[key];
      if(letter)ctx.fill(new Path2D(letter[1]),'evenodd');
      ctx.translate((letter?.[0]??39)+4,0);
    }
    ctx.restore();
    ctx.textAlign='center';
    ctx.font='bold 54px Arial, sans-serif';
    ctx.shadowColor='white';
    ctx.shadowBlur=7;
    const credit='BUILT BY TERRANODE';
    for(let i=0;i<credit.length;i++)ctx.fillText(credit[i],w*.5+54*(i-(credit.length-1)*.5),391);
    for(const x of [w*.5-546,w*.5+546]){
      ctx.beginPath();
      for(let j=0;j<10;j++){
        const angle=j*Math.PI/5-Math.PI/2,r=j%2?13:29;
        ctx.lineTo(x+Math.cos(angle)*r,370+Math.sin(angle)*r);
      }
      ctx.fill();
    }
  });
  stamp.wrapS=stamp.wrapT=T.ClampToEdgeWrapping;
  const sign=new T.Mesh(new T.PlaneGeometry(5.21,1.36),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{t:uniforms.t,examine:uniforms.examine,stamp:{value:stamp}},
    vertexShader:`
      varying vec2 face;
      void main(){
        face=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 face;
      uniform sampler2D stamp;
      uniform float t;
      uniform vec2 examine;
      void main(){
        float reveal=smoothstep(.613,.683,t)*1.17-.06;
        float d=reveal-face.x+.052*(face.y-.5);
        float glow=exp(-abs(d)*29.)*.38;
        float mask=texture2D(stamp,face).a;
        float light=mask*smoothstep(-.05,.06,d);
        float fade=smoothstep(.593,.623,t)*(1.-smoothstep(.751,.821,t));
        gl_FragColor=vec4(vec3(1.,.92,.82)*(light+glow),fade*(1.-examine.y));
      }`
  }));
  sign.renderOrder=4;
  sign.position.set(.04,3.211,1.714);
  skin.add(sign);
  return sign;
}

// Smoothly interpolate the dolly, focus point and field of view together.
// The first eye and focal length were fitted to the menu, cooler, red
// corner and pickup ledge in the 1280 × 720 reference photograph.
const track=[
  // time      eye                    aim                vertical focal length
  [0,      -5.39,2.045,3.64,     -.54,2.02,.1,             .789],
  [.094,   -5.35,2.035,3.61,     -.54,2.02,.1,             .842],
  [.15,    -5.04,1.987,3.47,     -.71,2.0,.18,             .937],
  [.197,   -4.04,1.824,3.02,     -.51,1.91,.51,            .89],
  [.244,   -2.82,1.685,2.73,      .54,1.81,.77,            .768],
  [.312,   -1.43,1.725,2.97,      .99,1.86,.55,            .722],
  [.383,     .64,2.73,5.11,       .19,2.13,.26,            .735],
  [.46,     3.25,5.98,9.42,        0,2.86,.04,             .881],
  [.533,    2.38,6.44,11.6,        0,3.04,0,               .991],
  [.608,   -2.51,6.15,11.88,       0,3.01,0,              1.04],
  [.69,    -8.16,4.734,10.81,      0,2.49,0,              1.34],
  [.77,   -11.39,3.39,10.97,       0,1.92,.01,            1.99],
  [.87,   -11.41,3.692,10.92,      0,1.899,.01,           2.11]
];
function lens(camera,stage,t,uniforms){
  const {width:w,height:h,photoHeight,anchorX,anchorY,orbit}=stage;
  const aspect=w/h;
  const portrait=1-ease(.62,1.42,aspect);
  const p=fit(camera,stage,t);
  if(t>=.854)return;
  const [x,y,z,ax,ay,az,f]=shotAt(track,t);
  const arrive=ease(.73,.854,t);
  const eye=new T.Vector3(x,y,z);
  const aim=new T.Vector3(ax,ay,az);
  const arc=ease(.17,.397,t)*(1-ease(.692,.817,t))*orbit;
  if(arc)eye.sub(aim).applyAxisAngle(new T.Vector3(0,1,0),arc).add(aim);
  const wide=ease(.31,.479,t);
  const open=1-ease(.141,.292,t);
  const visibleH=Math.max(photoHeight,aspect*9/16);
  const visibleW=visibleH*16/9;
  const ox=(visibleW/aspect-1)*(.5-anchorX);
  const oy=(visibleH-photoHeight)*(.5-anchorY)+(photoHeight-1)*.5;
  const focal=f*mix(1,visibleH,open)*mix(1,Math.min(1,aspect/.995),wide);
  const cx=ox*open+.099*wide*(1-portrait);
  const cy=-oy*open+.046*wide+.025*portrait*wide;
  uniforms.centre.value.set(.5+cx,.5+cy);
  const photoZoom=(.789/f)*mix(1,.891,ease(.09,.194,t));
  uniforms.crop.value.set(photoZoom*aspect/visibleW,photoZoom/visibleH,
    .5-ox*aspect/visibleW*photoZoom,.5-oy/visibleH*photoZoom);
  uniforms.photoHeight.value=photoHeight;
  eye.lerp(camera.position,arrive);
  camera.position.copy(eye);
  camera.lookAt(aim.lerp(new T.Vector3(0,1.899,.01),arrive));
  camera.updateMatrixWorld();
  p[0]=mix(2*focal/aspect,p[0],arrive);
  p[5]=mix(2*focal,p[5],arrive);
  p[8]=mix(-2*cx,p[8],arrive);
  p[9]=mix(-2*cy,p[9],arrive);
}

export function createFilm(scene,parts,image,renderer,setup){
  const photo=new T.Texture(image);
  photo.flipY=false;
  photo.needsUpdate=true;
  // The worker releases its input bitmap as soon as assembly finishes.
  renderer.initTexture(photo);
  const uniforms={
    examine:{value:new T.Vector2()},t:{value:0},room:{value:0},aspect:{value:1},tracing:{value:0},burn:{value:0},
    pixels:{value:0},focus:{value:0},photo:{value:photo},photoHeight:{value:1},
    crop:{value:new T.Vector4()},centre:{value:new T.Vector2()},ray:{value:new T.Matrix4()}
  };
  const cover=plate(scene,uniforms,photograph,10);
  const sky=backdrop(scene,uniforms);
  const lights=motes(scene,uniforms);
  let strokes;
  const {work,soffit,frame,skin,floor,walls}=parts;
  const sign=projectSign(skin,uniforms);
  let lifted=false, outlines;
  function separate(t){
    const bloom=(a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
    skin.position.y=2.79*bloom(.291,.488,.59,.74);
    frame.position.y=.984*bloom(.322,.502,.585,.705);
    soffit.position.y=.427*bloom(.338,.519,.56,.688);
    work.position.y=.349*bloom(.36,.504,.575,.664);
    floor.position.y=-.328*bloom(.384,.502,.552,.647);
    walls.position.z=-.661*bloom(.356,.501,.537,.662);
  }
  return {
    async prepare(){
      // A single set of outlines serves the camera and inspection views.
      const partsToTrace=traceMaterials(parts,uniforms);
      if(setup)strokes=await setup.assemble(partsToTrace);
      else{
        let step=partsToTrace.next();
        while(!step.done)step=partsToTrace.next();
        strokes=step.value;
      }
    },
    // The marker positions are real points on moving parts, projected
    // with the very same matrices used to draw this frame.
    details(camera,stage,t){
      uniforms.examine.value.set(0,0);
      if(!stage || t<.412 || t>.702)return;
      const anchors=[
        new T.Vector3(-.52,3.21+skin.position.y,1.712),
        new T.Vector3(.815,3.206+frame.position.y,1.62),
        new T.Vector3(-.295,1.615+work.position.y,1.67)
      ];
      return project(camera,stage,anchors,uniforms.examine.value);
    },
    pose(camera,stage,t){
      const active=stage && t<.854;
      const u=uniforms;
      u.t.value=t;
      u.room.value=active?1-ease(.771,.854,t):0;
      sign.visible=!!active&&t>.593&&t<.821;
      cover.visible=!!active&&t<.202;
      sky.visible=lights.visible=!!active;
      if(outlines!==!!active){
        outlines=!!active;
        for(const mesh of strokes)mesh.visible=outlines;
      }
      if(stage)lens(camera,stage,t,u);
      if(active){
        u.tracing.value=.96*(1-ease(.57,.723,t));
        u.burn.value=6.28-8.5*ease(.056,.297,t)+10.45*ease(.315,.684,t);
        u.pixels.value=stage.height;
        u.aspect.value=stage.width/stage.height;
        u.focus.value=ease(.337,.52,t);
        // Removing translation gives a world-space ray through each pixel.
        u.ray.value.copy(camera.projectionMatrix).invert().premultiply(
          new T.Matrix4().extractRotation(camera.matrixWorld));
      }
      const split=active&&t>.291&&t<.74;
      if(split||lifted){
        separate(split?t:1);
        lifted=split;
        return true;
      }
      return false;
    }
  };
}
