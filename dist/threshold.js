// London. The clay inset is a real pivot door, with a second, much
// smaller gallery fitted in the space above the original stone stair.
export const hinge = [-79.25, 87, .6];

export function makeThreshold({face, side, flat}) {
  // Flush brass reveal. At the front plane, the opening is 72 units square.
  face(-82,-6,43,51,0,40);
  face(-82,-6,123,131,0,40);
  for (const x of [-82,-8]) face(x,x+2,51,123,0,40);
  for (const x of [-80,-8]) side(x,51,123,0,-9,41);
  for (const y of [51,123]) flat(-80,-8,y,0,-9,41);

  // A pair of slatted walls. Real returns occlude the indirect lighting
  // as the viewer crosses the threshold in either direction.
  for (const dir of [-1,1]) {
    const x=-44+dir*36;
    side(x,51,123,-9,-148,42,dir);
    for(let i=0;i<18;i++){
      const z=-10-7.6*i, reveal=x-2.6*dir;
      const lo=Math.min(x,reveal),hi=Math.max(x,reveal);
      face(lo,hi,51,123,z,43,i);
      side(reveal,51,123,z,z-3.7,44,i);
      face(lo,hi,51,123,z-3.7,43,i);
    }
  }
  flat(-80,-8,123,-9,-148,45);
  flat(-80,-8,51,-9,-28,46,0);
  for(let i=0;i<5;i++){
    const z=-28-12*i, y=51+i*1.8;
    face(-80,-8,y,y+1.8,z,47,i);
    flat(-80,-8,y+1.8,z,z-12,46,i+1);
  }
  flat(-80,-8,60,-88,-148,46,6);
  // Lintel and jambs frame the live counter in the layer immediately behind WebGL.
  face(-80,-8,108,123,-135,48);
  for(const x of [-80,-13]) face(x,x+5,60,108,-135,48);
  flat(-75,-13,108,-135,-148,49);
  for(const x of [-75,-13]) side(x,60,108,-135,-148,49);
  face(-75,-13,60,108,-147.98,60);
}

export function makeDoor({face,side,flat}) {
  // Local door coordinates relative to the midpoint of its vertical pivot.
  function slab(l,r,b,t,front,depth,kind){
    face(l,r,b,t,front,kind);
    face(l,r,b,t,front-depth,kind+1);
    for(const x of [l,r]) side(x,b,t,front-depth,front,kind+1);
    for(const y of [b,t]) flat(l,r,y,front-depth,front,kind+1);
  }
  slab(0,70.5,-35.25,35.25,0,3.5,50);
  // Match the proportions of terranode-symbol.svg. Four pieces of metal
  // stand proud of the face and cast a short shadow over the fired finish.
  slab(26.75,43.75,4.643,8.143,.52,.54,54);
  slab(35.75,38, .893,4.643,.52,.54,54);
  slab(32.5,38,-8.143,.893,.52,.54,54);
  slab(32.5,35.25,1.393,4.143,.54,.56,56);
  // The pull stands clear of the clay, held off the face on two small returns.
  slab(64.8,65.7,-10,10,2.1,.8,52);
  for(const y of [-9,8.2])slab(64.88,65.62,y,y+.8,1.36,1.42,52);
}

// Linear lighting accents are evaluated at the actual world-space position
// of each nosing and fin. Scrubbing in reverse retraces the same light path.
export const thresholdMaterial = `

uniform sampler2D wordmark;
uniform float openAngle;
float inscription(vec2 q, float width) {
  vec2 uv=q/vec2(width,width*.24222)+.5;
  return texture2D(wordmark,clamp(uv,.001,.999)).a;
}

vec4 threshold(int k, vec3 p) {
  float x=p.x, y=p.y, z=p.z;
  float t=timeLine;
  float swing=sin(openAngle);
  float lit=smoothstep(.445,.644,t);
  vec3 champagne=vec3(1.,.777,.49);
  vec3 chalk=vec3(1.,.928,.79);
  vec3 pine=vec3(.092,.135,.117);
  vec2 uv=p.xy;
  if(k==42 || k==44)uv=p.zy;
  if(k==45 || k==46)uv=p.xz;
  vec3 n=texture2D(stone,uv/38.).rgb-.5;
  vec3 spec=texture2D(stone,uv/7.4).rgb-.5;
  float grain=.143*n.r+.065*spec.r+.046*spec.g;
  vec3 c=pine;
  float u=x+44., v=y-87.;
  float contour=max(abs(u),abs(v));
  float sweep=ss(-13.,1.,t*350.-150.-u-.36*v);
  float light=.73+.27*shadow(p.xy*.94+vec2(12.*t,3.));
  if(k==40){
    float led=ss(.29,.444,t)*(.52+.48*sweep);
    c=pine*.82+grain*.38;
    c+=champagne*(.14+.44*led)*halo(contour-36.47,.36);
    c+=champagne*(.13+.91*led)*halo(contour-36.,1.22);
  } else if(k==41){
    c=champagne*(.51+.37*light+grain-.13*z/9.);
  } else if(k>=50 && k<60){
    // Local coordinates move with the hinged leaf. Grazing light picks up the
    // grain of the earthen finish, the raised brass mark and the pull.
    vec2 door=p.xy-vec2(35.25,0.);
    float d=35.25-max(abs(door.x),abs(door.y));
    float glint=exp(-sq((door.x+.5*y-115.*(t-.42)-swing*65.)/17.));
    float edge=halo(d,.48);
    float speck=texture2D(stone,p.xy/vec2(8.9,2.9)).g-.5;
    float brush=texture2D(stone,p.xy/vec2(31.,5.3)).r-.5;
    float leaf=shadow(p.xy*.73+vec2(-10.*t,2.1));
    float clay=.93+.21*leaf+.093*y/35.25-.21*swing;
    if(k==50){
      c=vec3(.676,.306,.166)*clay + (grain+.049*speck+.17*brush)*vec3(1.,.77,.66);
      c+=vec3(.18,.13,.064)*glint;
      c*=1.-.24*halo(d,1.53);
      c+=champagne*(.18*edge+.13*halo(d-.7,.09));
      c*=1.-.34*halo(x-63.8+swing*1.8,1.26)*(1.-ss(9.,12.,abs(y+.65)));
      // A small inlaid T. Its dot lights first, then the door breaks the seal.
      vec2 m=door+vec2(.1,0.);
      float bar=max(abs(m.x)-8.5,abs(m.y-6.39)-1.75);
      float stem=max(abs(m.x)-2.75,abs(m.y+1.75)-6.4);
      float cut=max(m.x-.5,abs(m.y-2.77)-1.87);
      float T=max(min(bar,stem),-cut);
      float dot=max(abs(m.x+1.375),abs(m.y-2.77))-1.375;
      float aa=max(.04,fwidth(m.x)*.64);
      c*=1.-.32*halo(T-.25,.45);
      c*=1.-.38*(1.-ss(-aa,aa,T));
      c+=champagne*.21*ss(.36,.475,t)*halo(dot,1.56);
    }
    if(k==51)c=vec3(.325,.142,.086)+grain*.45+champagne*(.5*halo(z+.24,.15)+.12*swing);
    if(k==54)c=champagne*(.85+.13*glint+.083*sin(y*.57+t*6.))+grain;
    if(k==55)c=champagne*.46;
    if(k==56 || k==57)c=vec3(.51,.20,.085)+chalk*ss(.348,.453,t)*(k==56?1.:.32);
    if(k==52||k==53)c=champagne*(.46+.46*halo(x-64.96,.18)+.36*halo(y+5.,10.)+.28*glint);
  } else if(k==60){
    // Let daylight resolve directly to the actual model. Writing zero alpha
    // still occludes the lower stair and the rear wall of the stone shell.
    float daylight=1.-ss(.566,.736,t);
    return vec4(chalk,daylight*.94);
  } else {
    float along=clamp1((-z-8.)/136.);
    float crossLight=ss(-.19,.08,(t-.5)*4.3-along);
    float wash=exp(-sq((z+138.)/46.));
    float edgeLight=halo(abs(u)-33.,4.4);
    float alongWall=ss(48.,56.,y)*(1.-ss(113.,123.,y));
    float floorY=51.+min(9.,max(0.,floor((-z-16.)/12.)*1.8));
    if(k==42){
      c=vec3(.11,.075,.041)+grain*.38+champagne*(.061+.12*crossLight+.13*wash)*alongWall;
    }
    if(k==43 || k==44){
      vec2 w=vec2((k==43?x:z)+tag*11.,y);
      float streak=texture2D(stone,w/vec2(5.,75.)).r-.5;
      float wood=texture2D(stone,w/vec2(1.4,29.)).r-.5;
      float zf=z+10.+7.6*tag;
      float shade=k==44?1.-.52*ss(.7,3.78,-zf):.68;
      float shaft=exp(-sq((y-78.+.65*(z+61.)-19.*t)/27.));
      float shading=.61+.11*crossLight+.19*wash+.078*sin(tag*11.7)+.33*shaft;
      c=vec3(.624,.376,.225)*(shading+.72*streak+.34*wood)*shade+grain*.64;
      c*=.74+.25*shadow(vec2(z*.74,y*1.24+t*3.));
      c+=champagne*(.11+.21*crossLight)*halo(zf,.15)*(k==44?1.:.27);
      c+=champagne*(.19+.34*crossLight)*halo(y-floorY-1.2,4.6);
      c*=1.-.57*halo(y-123.,3.3)-.31*halo(y-floorY,1.5);
    }
    if(k==45) {
      float slot=abs(abs(u)-27.);
      c=pine*.96+grain*.4+champagne*(.66*halo(slot,.53)+.15*halo(slot,3.))*crossLight;
      c+=champagne*.055*halo(mod(z+9.,7.6)-3.8,.2);
    }
    if(k==46 || k==47) {
      float w=halo(abs(u)-31.9,.54);
      float shine=shadow(vec2(x*.51+2.,z*.66+9.*t));
      float ao=1.-.29*edgeLight;
      float tile=mod(u+12.,24.);
      c=(vec3(.69,.544,.402)+grain)*(.61+.15*shine+.27*wash+.16*crossLight)*ao;
      c-=.092*halo(tile,.08);
      c+=champagne*(.13*edgeLight+.22*w)*crossLight;
      c+=champagne*.084*pow(abs(sin(z*.413)),6.)*halo(abs(u)-32.,10.);
      if(k==47){
        float riser=y-51.-1.8*tag;
        c*=.67-.28*halo(riser,.5);
        c+=champagne*(.23+.9*crossLight)*halo(riser-1.56,.29);
      }else if(tag<5.) {
        c*=1.-.32*halo(z+28.+12.*tag,1.85);
        c+=champagne*.19*halo(z+28.+12.*tag,3.)*crossLight;
      }
    }
    if(k==48){
      c=pine+grain*.68+champagne*.12*halo(y-108.,1.3);
      c+=champagne*.26*halo(abs(u)-31.,1.24)*(1.-ss(108.,113.,y));
      // Use the real vector lockup above the gallery. The upper light
      // grazes the lettering as the aperture moves past the camera.
      vec2 name=vec2(u,y-115.65);
      float logo=inscription(name,47.);
      c*=1.-.56*inscription(name+vec2(.12,.29),47.);
      float clay=1.-texture2D(wordmark,clamp(name/vec2(47.,11.385)+.5,.001,.999)).g;
      vec3 letter=mix(champagne,vec3(.84,.317,.105),ss(.21,.55,clay));
      c=mix(c,letter*(.88+.27*halo(u+16.-185.*(t-.595),9.)),logo);
    }
    if(k==49)c=vec3(.51,.33,.205)+grain+champagne*(.31*halo(z+136.,4.)+.2*halo(z+147.,5.));
    c+=champagne*.085*wash;
    c*=.65+.35*lit;
  }
  return vec4(c,1.);
}
`;
