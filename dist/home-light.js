// Light studies for three different materials. Positions and normals come
// from the original meshes, including moving parts and camera inspections.
import * as T from './assets/vendor/three-170.js';
import {plate,vertex,ease} from './counter-camera.js';

const palette={
  royal:[[.084,.046,.042],[.448,.229,.107],[1.,.784,.484],[.907,.461,.24]],
  alai:[[.029,.055,.103],[.176,.322,.487],[1.,.799,.541],[.427,.818,1.]],
  bluegrass:[[.023,.087,.085],[.118,.396,.33],[1.,.854,.564],[.638,.967,.837]]
};
const common=`
 uniform float timeAt,amount,aspect;
 uniform vec3 deep,haze,brass,edgeColor;
 varying vec2 screenUV;
 float hair(float x,float n){return 1.-smoothstep(0.,max(.00015,fwidth(x))*n,abs(x));}
 float dither(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))))-.5;}
`;
const exposure=common+`
 uniform sampler2D photo;
 uniform vec4 crop;
 uniform vec2 photoSize;
 void main(){
   vec2 xy=vec2(screenUV.x,1.-screenUV.y);
   vec2 uv=(xy-.5)*crop.xy+crop.zw;
   vec3 c=texture2D(photo,clamp(uv,0.,1.)).rgb;
   float maskY=(1.-step(.999,photoSize.y))*smoothstep(photoSize.y-.159,photoSize.y,xy.y);
   float maskX=(1.-step(.999,photoSize.x))*smoothstep(photoSize.x*.65,photoSize.x,xy.x);
   c=mix(c,vec3(.066,.091,.083),max(maskX,maskY));
     // Follow the slope of the eave or the white vein through the slab.
     float r=smoothstep(.058,.192,timeAt);
     #ifdef GARDEN
       float d=xy.y+.212*(xy.x-.5)-mix(-.154,1.173,r);
     #else
       float d=xy.x+xy.y*.297-.082*sin(xy.y*4.3)-mix(-.153,1.559,r);
     #endif
     d*=min(1.,aspect*1.26);
     float pulse=smoothstep(.057,.091,timeAt)*(1.-smoothstep(.153,.193,timeAt));
     c+=pulse*(vec3(1.,.964,.847)*hair(d,2.5)+brass*(.45*exp(-abs(d)*30.)+.83*hair(d+.012,1.2)));
     gl_FragColor=vec4(c,smoothstep(-.072,.052,d));
 }`;

// A distant floor and drafting marks, kept in the perspective of the moving
// camera. The arcs measure the lift. Each floor line recedes in world units.
const setting=common+`
 uniform vec2 centre;
 uniform mat4 ray;
 uniform vec4 ground;
 uniform float exterior;
 void main(){
   vec2 q=(screenUV-centre)*vec2(aspect,1.);
   float radius=length(q);
   float ring=min(.427,.543*aspect);
   float a=atan(q.y,q.x);
   float dawn=smoothstep(.25,.78,timeAt);
   vec3 sky=deep*.72+mix(deep,haze,.81)*exp(-length(q-vec2(.088,.268))*2.08);
   sky+=haze*(.63+.31*sin(a-.13))*exp(-abs(radius-ring)*6.);
   vec3 dir=normalize((ray*vec4(screenUV*2.-1.,1.,1.)).xyz);
   float height=(cameraPosition.y-ground.y)/max(-dir.y,.0001);
   vec2 st=(cameraPosition.xz+height*dir.xz-ground.xz)/ground.w;
   vec2 pixel=max(fwidth(st),vec2(.0001));
   vec2 grid=1.-smoothstep(vec2(0.),pixel*.94,abs(fract(st+.5)-.5));
   grid*=1.-smoothstep(.05,.32,pixel);
   float lengthOnFloor=length(st);
   float shadow=smoothstep(1.6,6.06,lengthOnFloor);
   float hoop=hair(lengthOnFloor-6.65,1.12)+.37*hair(lengthOnFloor-6.95,.88);
   float floorLight=exp(-abs(lengthOnFloor-6.66)*.61);
   vec3 paper=deep*(.55+.77*shadow)+haze*floorLight*.37;
   paper+=brass*(hoop*.68+.049*floorLight);
   paper+=edgeColor*max(grid.x,grid.y)*.107*shadow*(1.-smoothstep(7.,19.,lengthOnFloor));
   float h=mix(-dir.y,.552-screenUV.y,exterior);
   float altitude=exp(-abs(dir.y)*5.);
   // Reflected daylight at the glazing and a fine horizon in the cutaway.
   vec3 morning=mix(vec3(.237,.574,.948),vec3(.91,.887,.793),.147+.747*altitude);
   morning+=vec3(.254,.226,.172)*exp(-length(q-vec2(-.34,.258))*4.);
   sky=mix(morning,sky,exterior);
   vec3 col=mix(sky,paper,smoothstep(-.187,.183,h)*(.13+.86*exterior));
   col+=brass*.124*exp(-abs(h)*14.);
   float d=radius-ring;
   float top=smoothstep(-.259,.144,q.y);
   float graduations=abs(fract((a-.34*dawn)*27.375)-.5);
   float ticks=(1.-smoothstep(.042,.127,graduations))*smoothstep(.011,.015,d)*(1.-smoothstep(.023,.026,d));
   float lead=a-.625+.82*dawn;
   float halo=hair(d,1.26)+.55*hair(d-.009,.95)+.44*hair(d-.057,.89);
   float path=exp(-abs(d)*87.)*(.32+.71*pow(.5+.5*cos(lead*2.),8.));
   float progress=smoothstep(-.115,.022,(timeAt-.38)*7.3-abs(a-1.57));
   col+=exterior*top*((halo*.55+ticks*.57)*brass*(.36+.64*progress)+edgeColor*path*.59);
   #ifdef LIFT
     // Twin plumb lines and a low sun behind the rising timber.
     float seam=abs(q.x)-ring*.805;
     col+=brass*exterior*(hair(seam,.86)*.41+.25*exp(-29.*abs(seam)))*top;
     float sun=length(q-vec2(-.06,.184));
     col+=brass*exp(-4.95*sun)*.42;
   #endif
   #ifdef GARDEN
     // Broad daylight through the sloped roof.
     float stripe=sin((q.x+q.y*.36+.23*dawn)*38.);
     col+=exterior*top*brass*exp(-abs(q.x+q.y*.42+.06)*4.)*(.134+.037*stripe);
   #endif
   col*=1.-.78*smoothstep(.336,1.25,radius);
   col+=.012*dither(gl_FragCoord.xy);
   gl_FragColor=vec4(col,amount);
 }`;

const inputs=`
  uniform vec3 subject,edgeColor,brass,deep;
  uniform float timeAt,focus,amount;
  #ifdef MATERIAL_STUDY
    uniform sampler2D cutting;
    vec3 sampleRoom(vec2 st){return texture2D(cutting,st/vec2(860.,573.)).rgb;}
  #endif
  uniform vec4 shade,finish;
  varying vec3 vWorld,vFace;
  varying vec2 vUvBox;
`;
const finish=`
  vec3 p=vWorld;
  vec3 n=normalize(vFace);
  vec3 look=normalize(cameraPosition-p);
  vec2 delta=max(fwidth(vUvBox),vec2(.00001));
  vec2 edge=min(fract(vUvBox),1.-fract(vUvBox))/delta;
  float rim=1.-smoothstep(.031,1.19,min(edge.x,edge.y));
  float reach=pow(max(0.,1.-abs(dot(n,look))),3.);
  vec3 c=gl_FragColor.rgb;
  vec3 refl=reflect(-look,n);
  float metal=finish.x,glass=finish.y;
  float shine=pow(abs(sin(refl.x*4.+refl.z*3.34+.14*p.z)),12.);
  float ribbon=exp(-abs(refl.y-.18+.17*refl.x)*12.);
  float top=abs(n.y);
  vec3 warm=vec3(1.,.786,.524);
  vec3 cold=vec3(.61,.823,.945);
  c*=.94+.056*smoothstep(.37,1.38,length(c));
  c+=metal*(cold*.178*shine+warm*.099*ribbon+.174*reach);
  float lit=shade.z;
  float cutPosition;
  #ifdef STONE
    cutPosition=p.y+.185*p.x-.126*p.z;
    float floorMask=step(.7,n.y)*(1.-smoothstep(.022,.055,abs(p.y)));
    float bank=exp(-abs(p.z+2.14)*3.)+exp(-abs(p.x-1.695)*3.);
    float pool=exp(-abs(p.x+.23)*1.58)*exp(-abs(p.z-.26)*.379);
    float nearness=exp(-abs(p.y-.969-shade.w)*2.1);
    float sideGlow=exp(-abs(p.y-1.386)*3.6);
    float windows=pow(abs(sin(refl.z*2.61+refl.x*4.1)),6.);
    c*=1.-.118*(1.-top)*exp(-abs(p.y-.15)*3.);
    c*=1.-.21*floorMask*min(1.,bank);
    c+=floorMask*((.113*shine+.087*windows)*cold+warm*lit*.184*pool);
    c+=warm*(.14*lit*nearness*pool+.155*lit*sideGlow*bank);
    c+=finish.w*warm*(.17*lit+.036*windows);
    float wallLED=exp(-abs(p.y-1.497)*1.85)*(1.-smoothstep(1.511,1.57,p.y));
    if(abs(n.z)>.89&&p.z<-2.782)c+=warm*wallLED*vec3(.613,.49,.358);
    if(abs(n.x)>.89&&p.x>2.451)c+=warm*wallLED*.411;
    if(glass>.5)c+=cold*(.18*ribbon+.074*windows)+warm*pool*lit*.102;
    // Brushed steel alternating with cold window reflections.
    if(metal>.5){
      float band=sin(8.61*refl.x+refl.z*4.367+p.x*.37+p.z*3.19);
      float fine=fract(sin(dot(floor(p.yy*452.),vec2(1.24,8.51)))*2369.612);
      c=c*(.811+.152*band)+.151*vec3(.599,.633,.747)*smoothstep(-.41,.28,band)+.018*fine;
    }
    #ifdef MATERIAL_STUDY
      if(finish.w>2.5){
        vec2 windowUV=vec2(85.+103.*fract(1.9*vUvBox.x),74.+104.*(1.-vUvBox.y));
        c=sampleRoom(windowUV)*.84+.108;
      }else if(finish.w>1.5){
        c=sampleRoom(vec2(183.+vUvBox.x*466.,350.+(1.-vUvBox.y)*15.))*(.719+.17*lit)+warm*lit*.088;
      }
      // Window light at the polished end of the marble floor.
      if(floorMask>.0){
        float light=exp(-abs(p.x+2.19)*1.81)*pow(abs(sin(p.z*1.341+.13)),4.);
        c+=cold*light*.221;
      }
    #endif
    #ifdef USE_MAP
    if(finish.z>.5){
      // The crystal is backlit. Dark mineral deposits absorb light while
      // the pale pockets glow, with a highlight that travels with the slab.
      #ifdef MATERIAL_STUDY
        // Project the photographed trapezoid into this plane in local UV.
        // The near arris measured 474 px across and the far one 138 px.
        float u=vUvBox.x;
        float v=vUvBox.y;
        float q=v/(.29114+.70886*v);
        vec2 front=mix(vec2(181.,345.),vec2(651.,347.),u);
        vec2 back=mix(vec2(351.,203.),vec2(487.,204.),u);
        vec2 st=mix(front,back,q);
        if(top<.65)st=vec2(445.,165.)+vec2(48.,32.)*vec2(sin(u*4.7+.168*v),cos(5.62*v));
        vec3 rock=sampleRoom(st);
        float mineral=smoothstep(.41,.949,rock.r*.61+rock.g*.39);
        float pocket=smoothstep(.002,.163,rock.r-rock.b+.047);
        float pass=smoothstep(-.19,.17,mix(-.55,1.23,lit)-v+.23*(u-.5));
        float reflection=pow(max(0.,sin(refl.z*9.+refl.x*2.24)),16.);
        c=rock*mix(.672,1.068,pass)+mineral*pocket*pass*warm*.171;
        c+=vec3(.122,.113,.099)*mineral*(reflection+.66*reach);
        c+=warm*(.154*exp(-abs(lit-v)*13.)*mineral);
      #else
      float v=texture2D(map,vUvBox).r;
      float crystal=smoothstep(.141,.51,v);
      float glow=exp(-abs(p.z-mix(-1.39,2.4,smoothstep(.16,.317,timeAt)))*5.);
      c=mix(vec3(.205,.158,.124)+v*.75,vec3(.936,.815,.62)+.21*v,crystal*lit);
      c+=cold*(.068*windows+.055*reach)+warm*(.183*glow+.122*shine);
      c+=crystal*lit*vec3(.22,.221,.173)*(.61+.39*sin(v*22.));
      #endif
    }
    #endif
  #else
    #ifdef LIFT
      cutPosition=p.x+.148*p.y+.084*p.z;
      float shadeY=exp(-abs(p.y-6.05)*1.66)*(1.-smoothstep(1.9,3.2,abs(p.x)));
      c*=1.-.252*shadeY;
      float sconce=exp(-4.7*abs(abs(p.x)-2.279)-1.65*abs(p.y-2.8)-3.47*abs(p.z-.27));
      float along=exp(-5.3*abs(p.z-.244))*exp(-abs(p.y-.863));
      c+=warm*(.566*sconce+.118*along)*smoothstep(.637,.736,timeAt);
      c+=warm*finish.z*lit*(.134+.145*reach);
      c+=finish.w*lit*warm*.074;
    #else
      cutPosition=p.y-.254*p.x+.089*p.z;
      float spill=exp(-abs(p.x+2.13)*1.03-abs(p.z+2.66)*.832);
      // Ambient occlusion at the basement landing and where the stair
      // meets the wall. A narrow wash picks up the door and window reveals.
      float lower=(1.-smoothstep(-.29,-.02,p.y))*smoothstep(4.38,4.56,p.x);
      float cornice=exp(-7.*abs(p.x-4.607));
      float earth=exp(-abs(p.y+2.429)*3.12);
      float stepHeight=-1.944-.614*(p.z+6.665);
      float seam=exp(-abs(p.y-stepHeight)*6.23)*smoothstep(6.4,6.68,-p.z);
      c*=1.-.34*lower*(.67*cornice*top+(.36*earth+seam)*(1.-top));
      c+=lower*warm*(.086*cornice+.083*earth)*exp(-abs(p.z+5.521)*2.43);
      float tread=exp(-abs(p.z+6.44+shade.w*3.66)*3.45);
      c+=warm*top*(.392*lit*spill+.257*tread*smoothstep(4.51,5.,p.x)*amount);
      c*=1.-.148*(1.-top)*exp(-abs(p.y-.11)*3.);
      c+=warm*finish.z*(.083+.122*shine);
    #endif
    if(glass>.5){
      float horizon=smoothstep(-.12,.484,refl.y+.054*sin(6.*refl.x));
      vec3 tree=mix(vec3(.093,.17,.159),vec3(.524,.742,.875),horizon);
      tree+=warm*(.214*ribbon+.217*lit*(1.-horizon));
      c=mix(c,tree,.5)+.13*reach+cold*.058*shine;
    }
  #endif
  float scale=1.;
  #ifndef STONE
    scale=.38;
  #endif
  float section=(cutPosition-shade.y)*scale;
  float strength=shade.x;
  float line=strength*exp(-abs(section)*17.);
  float wire=strength*smoothstep(-.22,.199,section);
  float value=dot(c,vec3(.25,.68,.07));
  vec3 drawing=deep*.431+edgeColor*value*.179+mix(edgeColor,brass,.43+.38*sin(p.z*.49+p.y*.981))*(rim*.86+.094*reach);
  c=mix(c,drawing,wire*(1.-.56*finish.z));
  c+=amount*(vec3(.065,.059,.045)*rim+.106*reach*edgeColor);
  c+=brass*line*.634+vec3(.963,.953,.856)*strength*exp(-abs(section)*91.);
  float dist=distance(subject,p)*scale;
  c*=1.-.669*focus*smoothstep(.471,1.594,dist);
  c+=brass*rim*focus*(.42+.59*reach)*exp(-dist);
  gl_FragColor.rgb=c;
`;

function decorate(room,kind,u,define){
  const f=room.finishes,seen=new Set();
  room.scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||seen.has(m))return;
    seen.add(m);
    const tag=new T.Vector4(
      +[f.brass,f.steel,f.inox,f.tin,f.lead,f.gold].includes(m),
      +[f.glass,f.sky,f.bright].includes(m),
      +[f.crystal,f.wood,f.raw,f.maple,f.pine].includes(m),
      m===f.vista?3:m===f.slabEdge?2:+[f.pane,f.lit,f.snow].includes(m));
    m.onBeforeCompile=s=>{
      for(const key of ['edgeColor','brass','deep','subject','amount','focus','timeAt','shade'])s.uniforms[key]=u[key];
      s.uniforms.finish={value:tag};
      if(room.source)s.uniforms.cutting={value:room.source};
      s.vertexShader='varying vec3 vWorld,vFace; varying vec2 vUvBox;\n'+s.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
          vWorld=(modelMatrix*vec4(transformed,1.)).xyz;
          vFace=mat3(modelMatrix)*normal;
          vUvBox=uv;`);
      s.fragmentShader=define+(room.source?'#define MATERIAL_STUDY\n':'')+inputs+s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n'+finish);
    };
  });
}

export function daylight(room,kind,image){
  const {scene,renderer}=room;
  const define='#define '+({royal:'STONE',alai:'LIFT',bluegrass:'GARDEN'})[kind]+'\n';
  const u={};
  ['deep','haze','brass','edgeColor'].forEach((k,i)=>u[k]={value:new T.Vector3(...palette[kind][i])});
  for(const key of ['timeAt','amount','exterior','focus','aspect'])u[key]={value:0};
  for(const key of ['centre','photoSize'])u[key]={value:new T.Vector2()};
  for(const key of ['shade','ground','crop'])u[key]={value:new T.Vector4()};
  u.subject={value:new T.Vector3()};
  u.ray={value:new T.Matrix4()};
  decorate(room,kind,u,define);
  let photo,sky;
  // The Alai opening is already on the page at native resolution. Keep
  // its photograph out of GPU texture memory during video playback.
  if(image&&kind!=='alai'){
    const map=new T.Texture(image);
    map.flipY=false;map.needsUpdate=true;renderer.initTexture(map);
    u.photo={value:map};
    photo=plate(scene,u,define+exposure,30);
  }
  if(image){
    sky=plate(scene,u,define+setting,-14);
    sky.material.depthTest=true;
    sky.material.vertexShader=vertex.replace('position.xy,0.','position.xy,1.');
  }
  const rotation=new T.Matrix4();
  return {u,update(camera,stage,t,pose){
    u.timeAt.value=t;
    u.shade.value.set(...pose.shade);
    if(!image)return;
    const live=stage&&t<.877;
    u.amount.value=live?1-ease(.767,.877,t):0;
    sky.visible=!!live;
    if(photo)photo.visible=!!live&&t<.195;
    if(!live)return;
    u.exterior.value=pose.exterior;
    u.ground.value.set(...pose.ground);
    u.aspect.value=stage.width/stage.height;
    u.ray.value.copy(camera.projectionMatrixInverse).premultiply(rotation.extractRotation(camera.matrixWorld));
  }};
}
