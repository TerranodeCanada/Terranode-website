// Uxbridge cinema. Screen-space light is confined to the initial photographic
// cut. In the room all drawing, illumination and inspection use world coordinates.
import * as T from './assets/vendor/three-170.js';
import {plate,vertex,ease} from './counter-camera.js';

const opening=`
  uniform sampler2D photo;
  uniform vec4 crop;
  uniform float t,photoHeight,aspect;
  varying vec2 screenUV;
  void main(){
    vec2 screen=vec2(screenUV.x,1.-screenUV.y);
    vec2 st=(screen-.5)*crop.xy+crop.zw;
    vec3 c=texture2D(photo,clamp(st,0.,1.)).rgb;
    float lower=(1.-step(.999,photoHeight))*smoothstep(photoHeight-.1,photoHeight,screen.y);
    c=mix(c,vec3(.078,.098,.078),lower);
    // The light rolls across the counter from the sign toward the booths.
    float front=smoothstep(.046,.191,t);
    float d=(screen.x+.26*screen.y-.075*sin(3.14159*screen.y)-1.36+1.49*front)*min(1.,aspect);
    float on=smoothstep(.042,.081,t)*(1.-smoothstep(.158,.194,t));
    float w=max(.001,fwidth(d));
    float ray=exp(-abs(d)*34.);
    vec3 shine=vec3(.08,.98,.65)*ray*.64+vec3(.94,1.,.82)*(1.-smoothstep(.0002,w*1.4,abs(d)));
    shine+=vec3(.99,.74,.39)*.61*exp(-abs(d+.014)*268.);
    float matte=1.-smoothstep(-.052,.018,d);
    gl_FragColor=vec4(c+shine*on,clamp(matte+ray*on,0.,1.));
  }`;

// A dark drafting table with a horizon in the same perspective as the room.
// Draw at infinity so it can never cut through an opaque wall or pipe.
const backdrop=`
  varying vec2 screenUV;
  uniform float t,aspect,presence,wide,drop;
  uniform sampler2D stamp;
  uniform vec2 centre;
  uniform mat4 ray;
  float edge(float d,float w) {
    return 1.-smoothstep(0.,max(.00025,fwidth(d))*w,abs(d));
  }
  void main(){
    vec2 uv=(screenUV-centre)*vec2(aspect,1.);
    float radius=length(uv);
    float a=atan(uv.y,uv.x);
    float s=mix(.566,.438,wide)*min(1.,aspect*1.14);
    float d=radius-s;
    vec3 jade=vec3(.117,.95,.677), gold=vec3(1.,.788,.463);
    vec3 col=vec3(.012,.043,.043)+vec3(.033,.103,.094)*exp(-radius*1.83);
    float halo=exp(-abs(d)*8.);
    vec3 tint=mix(vec3(.041,.357,.281),vec3(.193,.658,.442),.5+.5*sin(a*2.+t*5.1));
    col+=halo*tint*.77+vec3(.01,.161,.118)*(1.-smoothstep(-.05,.01,d));
    col+=vec3(.46,1.,.84)*(.78*edge(d,1.5)+.4*exp(-abs(d)*106.));
    col+=gold*(edge(d-.008,1.1)*.73+edge(d-.044,.81)*.32);
    float marks=step(.837,fract((a+1.5*t)*30.558))*smoothstep(.013,.015,d)*(1.-smoothstep(.021,.024,d));
    col+=vec3(.76,.94,.73)*.56*marks;
    vec3 dir=normalize((ray*vec4(2.*screenUV-1.,1.,1.)).xyz);
    float h=(cameraPosition.y+3.05)/max(.0001,-dir.y);
    vec2 floorPos=cameraPosition.xz+h*dir.xz;
    float r=length(floorPos);
    vec2 span=max(vec2(.0001),fwidth(floorPos));
    vec2 line=1.-smoothstep(vec2(0.),span*.95,abs(fract(floorPos+.5)-.5));
    line*=1.-smoothstep(.07,.45,span);
    float grid=max(line.x,line.y);
    float circ=edge(r-6.82,1.22)+.5*edge(r-7.,.68);
    float lit=exp(-abs(r-6.9)*.67);
    vec3 ground=vec3(.013,.052,.049)+(lit*.21+.16*smoothstep(5.,11.,r))*vec3(.11,.78,.574);
    ground+=(grid*jade*.215+gold*(circ*.79+.085*lit))*(1.-smoothstep(7.,24.,r));
    ground*=.17+.83*smoothstep(1.2,6.81,r);
    // Retain the halo as the camera cranes up above the rail.
    float horizon=mix(-dir.y,.68-screenUV.y,wide);
    col=mix(col,ground,smoothstep(-.028,.365,horizon)*(.83+.17*wide));
    col+=vec3(.39,.314,.147)*exp(-abs(dir.y)*17.-abs(uv.x)*3.1)*.57;
    col*=1.-.82*smoothstep(.41,1.29,radius);
    // A light impression of the photographed wall lettering, projected on
    // the drafting backdrop as the room closes. It never changes the model.
    float litUp=smoothstep(.61,.67,t)*(1.-smoothstep(.772,.824,t));
    if(litUp>.0){
      float portrait=1.-smoothstep(.62,1.4,aspect);
      float width=mix(.39,min(.62*aspect,.358),portrait);
      float level=mix(.848,centre.y+min(.193,aspect*.361),portrait);
      vec2 coords=(screenUV-vec2(centre.x,level))*vec2(aspect,1.)/width;
      vec2 type=coords*vec2(1.,2.298)+vec2(.5,.354);
      float cut=smoothstep(.608,.695,t)*1.16-type.x-.073*(type.y-.3);
      vec3 src=texture2D(stamp,clamp(type,.0,1.)).rgb;
      float ink=smoothstep(.025,.143,src.g-src.r*.72-src.b*.28);
      float cap=mix(.604,.734,smoothstep(.507,.58,type.x));
      ink*=1.-smoothstep(cap-.012,cap,type.y);
      ink*=1.-step(.5,max(abs(type.x-.5),abs(type.y-.5)));
      float gleam=exp(-abs(cut)*40.);
      col+=litUp*ink*smoothstep(-.041,.029,cut)*(vec3(1.,.952,.763)+gleam);
      col+=litUp*exp(-12.*dot(coords,coords))*vec3(.24,.248,.119)*(.62+gleam);
    }
    col+=.014*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
    gl_FragColor=vec4(col,presence);
  }`;

const fields=`
  uniform float t,blueprint,presence,drop,slice,warmth,section,inspect;
  uniform vec3 subject;
  uniform vec4 finish;
  varying vec3 world,face;
  varying vec2 localUV;
`;
const colour=`
  vec3 p=world;
  vec3 n=normalize(face);
  vec3 v=normalize(cameraPosition-p);
  vec2 aa=max(fwidth(localUV),vec2(.000005));
  vec2 sides=min(localUV,1.-localUV)/aa;
  float rim=1.-smoothstep(.02,1.03,min(sides.x,sides.y));
  float reach=pow(1.-abs(dot(n,v)),3.);
  vec3 c=gl_FragColor.rgb;
  float glossy=finish.x,steel=finish.y,sign=abs(finish.z),glass=finish.w;
  float mark=smoothstep(.056,.208,c.g-.64*c.r-.36*c.b);
  if(finish.z<-.5&&mark<.08)discard;

  // Custom reflections for the white tile, stainless edges and glass hood.
  // Service wall light is broad. Spots from the three real rail positions
  // repeat down the dining side and continue along the work aisle.
  vec3 reflectDir=reflect(-v,n);
  float lobe=pow(abs(sin(3.84*reflectDir.x+1.46*reflectDir.z+.18*p.z)),16.);
  float strip=pow(abs(sin(5.1*reflectDir.y+1.1*reflectDir.z)),31.);
  float lamps=.35+.65*pow(abs(cos((p.z+.11)*4.292)),2.);
  float soft=exp(-abs(p.x-1.05)*1.73)+exp(-abs(p.x+.834)*1.73)+exp(-abs(p.x+3.10)*1.73);
  float spot=lamps*soft*max(0.,n.y);
  float aisle=1.-smoothstep(.52,.595,abs(p.x-.876));
  float parquet=(1.-smoothstep(.065,.09,abs(p.y-.013+.64*drop)))*step(.8,n.y);
  float side=exp(-abs(p.x-4.28)*2.9-abs(p.z-.13)*.63);
  float mask=1.-smoothstep(1.6,2.7,p.y);
  float form=smoothstep(.04,.91,length(c));
  c*=vec3(.965,.97,.986);
  c*=.83+.17*form;
  float top=abs(n.y);
  float nearRail=exp(-abs(p.y-1.03)*3.36);
  float wallShade=exp(-abs(4.31-p.x)*4.16)+exp(-abs(p.z+4.125)*4.63);
  float uplight=exp(-abs(p.x-4.304)*2.77-abs(p.z-.13)*.91-abs(p.y-1.95)*.93);
  c*=1.-(.16*top+.089)*clamp(wallShade,0.,1.)*mask;
  c+=vec3(1.,.874,.655)*.248*uplight;
  c+=vec3(.84,.81,.64)*.14*nearRail*step(.7,abs(n.x))*glossy*lobe;
  c*=1.-.16*parquet*(1.-aisle);
  c*=1.-.11*parquet;
  // Indirect shade where planes meet and under the long run of cabinetry.
  float under=exp(-abs(p.x-1.93)*4.5)+exp(-abs(p.x-3.89)*4.1)+exp(-abs(p.x-.158)*6.1);
  c*=1.-.31*parquet*under*(1.-drop);
  c*=1.-.15*(1.-top)*exp(-abs(p.y-.056)*3.33);
  c+=vec3(1.,.87,.63)*(.097*spot+.083*side*mask);
  c+=vec3(.87,.95,1.)*mix(.06,.32,steel)*(lobe+.53*strip+reach)*max(steel,glossy);
  c+=vec3(.28,.39,.38)*reach*(1.-smoothstep(.33,.89,length(c)));
  c+=vec3(1.,.90,.71)*parquet*(.045*lobe+.087*aisle);
  if(glass>.5){
    gl_FragColor.a=clamp(.17+.28*lobe+.48*reach+rim*.57,.16,.83);
    c=mix(c,vec3(.85,1.,.99),.27+.49*rim);
  }
  float y=p.y-.071*p.x+.067*p.z;
  float cut=y-section;
  float sectionLine=exp(-abs(cut)*8.)*warmth;
  float drafting=blueprint*smoothstep(-.36,.24,cut);
  float luminance=dot(c,vec3(.22,.67,.11));
  vec3 ink=vec3(.012,.057,.064)+luminance*vec3(.062,.142,.128);
  vec3 edgeTint=mix(vec3(.58,.978,.867),vec3(1.,.81,.49),.57+.4*sin(.67*p.y+.51*p.z));
  ink+=edgeTint*(.75*rim+.088*reach+.099*steel);
  // Small etched highlights on the solid side keep the cutaway legible.
  vec3 real=mix(c,c*(.72+.36*c)+.022,presence);
  real+=vec3(.28,.69,.57)*(.076*rim+.20*reach)*presence;
  vec3 colour=mix(real,ink,drafting*(1.-.69*sign));
  colour+=vec3(.43,1.,.76)*sectionLine*.61+vec3(1.,.93,.66)*exp(-abs(cut)*71.)*warmth;
  // A second light sweeps along the glass, toward the kitchen.
  float chase=exp(-abs(p.z-slice)*6.8);
  colour+=vec3(1.,.77,.34)*chase*presence*(.095+.84*rim+.17*reach);
  if(finish.z<-.5){
    // Only the green lettering from the wall photograph is projected. Its
    // background is the actual tile surface and keeps the tile joints visible.
    float stroke=smoothstep(.223,.281,t)*(1.-smoothstep(.41,.56,t));
    float spark=exp(-abs(localUV.x-smoothstep(.213,.363,t))*31.);
    colour=mix(vec3(.014,.386,.169),vec3(.53,1.,.769)+spark*.57,stroke)*(.65+mark*.35);
  }
  // Local highlight follows the selected model part when orbiting.
  float dist=distance(subject,p);
  colour=mix(colour,colour*.28,inspect*smoothstep(.95,2.34,dist));
  colour+=vec3(.88,.66,.31)*rim*inspect*exp(-dist);
  gl_FragColor.rgb=colour;
`;

function illuminate(scene,finishes,u) {
  const seen=new Set();
  scene.traverse(o=>{
    if(!o.isInstancedMesh||seen.has(o.material))return;
    const m=o.material;
    seen.add(m);
    if(m.transparent&&m.isMeshBasicMaterial)return;
    const tag=new T.Vector4(+(m===finishes.glaze),+(m===finishes.metal),m===finishes.logo?-1:+!!(m.isMeshBasicMaterial&&m.map),+(m===finishes.glazing));
    m.onBeforeCompile=shader=>{
      for(const k of ['t','blueprint','presence','drop','slice','warmth','section','inspect','subject'])shader.uniforms[k]=u[k];
      shader.uniforms.finish={value:tag};
      shader.vertexShader='varying vec3 world,face; varying vec2 localUV;\n'+shader.vertexShader.replace(
       '#include <project_vertex>',`#include <project_vertex>
        mat4 fixture=modelMatrix*instanceMatrix;
        world=(fixture*vec4(transformed,1.)).xyz;
        face=mat3(fixture)*normal;
        localUV=uv;`);
      shader.fragmentShader=fields+shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n'+colour);
    };
  });
}

// Trace the very same bends used to model the drain. Each vertex carries its
// installed distance from the outlet, so the glint follows the pipe both ways.
function traceRun(group,run,u){
  const pos=[],arc=[];
  let len=0;
  for(let i=0;i<run.length;i++){
    const [x,z]=run[i];
    if(i)len+=Math.hypot(x-run[i-1][0],z-run[i-1][1]);
    for(let j=0;j<2;j++){
      const a=run[Math.max(0,i-1)],b=run[Math.min(i+1,run.length-1)];
      const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const half=j ? .205 : -.205;
      pos.push(x+(b[1]-a[1])*half/d,-.108,z-(b[0]-a[0])*half/d);
      arc.push(len,j);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(arc,2));
  const indices=[];
  for(let i=0;i<run.length*2-2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
  geo.setIndex(indices);
  const line=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:u,depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float drop,t;
      void main(){
        float tip=10.*smoothstep(.36,.628,t);
        float edge=abs(v.y-.5);
        float glow=.58*exp(-edge*5.5)+.81*exp(-edge*27.);
        vec3 c=mix(vec3(.12,1.,.71),vec3(1.,.76,.27),smoothstep(.08,.6,abs(v.x-tip)));
        gl_FragColor=vec4(c,glow*drop*(.58+1.18*exp(-abs(tip-v.x)*3.)));
      }`
  }));
  group.add(line);
  return line;
}

export function lighting(room,image){
  const {scene,renderer,run,finishes,groups}=room;
  const u={};
  for(const key of ['t','presence','aspect','wide','drop','slice','warmth','section','inspect','blueprint','photoHeight'])u[key]={value:0};
  u.subject={value:new T.Vector3()};
  u.crop={value:new T.Vector4()};u.centre={value:new T.Vector2()};u.ray={value:new T.Matrix4()};
  illuminate(scene,finishes,u);
  if(!image)return {u,update(){}};
  const photo=new T.Texture(image);
  photo.flipY=false;
  photo.needsUpdate=true;
  renderer.initTexture(photo);
  u.photo={value:photo};
  u.stamp={value:finishes.logo.map};
  const cover=plate(scene,u,opening,12);
  const sky=plate(scene,u,backdrop,-10);
  sky.material.depthTest=true;
  sky.material.vertexShader=vertex.replace('position.xy,0.','position.xy,1.');
  const line=traceRun(groups.base,run,u);
  // The light grazing the service tile grows from the wall mark, then falls
  // away with the handoff to the separated room.
  const spill=new T.Mesh(new T.PlaneGeometry(3.8,2.38),new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q; uniform float t;
    void main(){
      float power=smoothstep(.165,.235,t)*(1.-smoothstep(.425,.54,t));
      float light=exp(-21.*dot(q,q));
      gl_FragColor=vec4(.21,.956,.603,.48*power*light);
    }`
  }));
  spill.position.set(4.269,1.905,.13);
  spill.rotation.y=-Math.PI*.5;
  groups.serviceWall.add(spill);
  const rotation=new T.Matrix4();
  return {u,update(camera,stage,t,drop){
    const live=!!stage&&t<.871;
    u.t.value=t;
    u.drop.value=drop;
    u.presence.value=live?1-ease(.768,.871,t):0;
    u.blueprint.value=live?ease(.108,.314,t):0;
    u.warmth.value=live?ease(.145,.237,t)*(1-ease(.61,.706,t)):0;
    u.section.value=5.76-9.4*ease(.147,.387,t)+11.59*ease(.416,.69,t);
    u.slice.value=live?5.4-11*ease(.16,.297,t)+11*ease(.646,.794,t):10;
    line.visible=drop>.025;
    spill.visible=live&&t>.219&&t<.55;
    cover.visible=live&&t<.194;
    sky.visible=live;
    if(!live)return;
    u.wide.value=ease(.254,.51,t);
    u.aspect.value=stage.width/stage.height;
    u.ray.value.copy(camera.projectionMatrix).invert().premultiply(rotation.extractRotation(camera.matrixWorld));
  }};
}
