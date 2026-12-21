import { thresholdMaterial } from './threshold.js?v=1';
// World-space materials for the restaurant, basalt facade, stair and light well.
// 0–8 are the entrance, 9–20 the stairs and open aperture, 21–39 the fitted interiors.
export const stoneMaterial = `uniform sampler2D art,stone,leaves;
uniform float P,timeLine;uniform vec2 vport;
uniform sampler2D shop;
uniform vec4 lens;
uniform float interior;
varying vec3 world;
varying float id,tag;
float sq(float a){return a*a;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float halo(float u,float w){return exp(-abs(u)/w);}
float clamp1(float a){return clamp(a,0.,1.);}
float shadow(vec2 p){
  vec2 uv=vec2(.49,.5)+p/143.;
  return texture2D(leaves,uv+vec2(P*.022,-P*.007)).r;
}
vec3 sun(vec3 shade,float light, float ao){
  return (mix(shade,vec3(1.,.786,.535),clamp1(light)) + vec3(.35,.29,.19)*max(0.,light-1.))*ao;
}
// Reproject only the visible material on each hand-built surface.
vec2 projectRoom(vec3 w) {
 return lens.xy+1432.2*vec2(w.x-lens.z,13.-w.y)/max(1.,1540.-w.z);
}
vec3 sourceAt(vec2 u){
  return texture2D(shop,vec2(u.x*.0005,1.-u.y/lens.w)).rgb;
}
// Upholstery obscures the Etobicoke toe kick. Keep the projected
// fabric continuous across the floor contact shadow during the approach.
float seating(vec2 uv) {
  float right=ss(1100.,1160.,uv.x)*(1.-ss(1800.,1822.,uv.x));
  float left=1.-ss(179.,254.,uv.x);
  return max(left,right)*(1.-ss(1250.,1333.,uv.y));
}
vec3 fitting(int k,vec3 p){
  vec2 u=projectRoom(p);
  vec3 cl=sourceAt(clamp(u,vec2(2.),vec2(1999.,lens.w-1.)));
  if(k==37){
    float end=interior<1.5?ss(1394.,1411.,u.x):ss(1804.,1820.,u.x);
    float contact=interior>1.5?1.-seating(u):1.;
    return cl*(1.-.16*end-.28*contact*halo(p.y+194.,2.));
  }
  if(k==38||k==39){
    vec2 st=vec2(p.x+p.z,p.y);
    float textureGrain=texture2D(stone,st/vec2(18.,183.)).r-.5;
    vec3 face=interior<1.5 ? vec3(.105,.099,.095) : vec3(.61,.417,.264);
    if(interior<1.5 && p.y>130.)face=vec3(.69,.047,.038);
    return (face+textureGrain*.29)*(k==38?.55:1.)*(1.-.53*halo(p.y+194.,12.));
  }
  if(k==21){
    if(u.x>1410.&&u.y>965.){
      float threshold=smoothstep(1423.,1460.,u.x)*smoothstep(973.,1001.,u.y+.22*(u.x-1460.));
      float delta=u.x-1425.;
      vec3 returnOak=textureLod(shop,vec2((1418.+.44*delta)*.0005,1.-(u.y+.38*(7.+.56*delta))/1500.),.65).rgb;
      vec3 sideStone=textureLod(shop,vec2(max(1494.,u.x)*.0005,1.-(985.-.24*(u.y-985.))/1500.),.58).rgb;
      sideStone*=1.-.39*smoothstep(1013.,1063.,u.y);
      sideStone*=.47+.53*smoothstep(-189.,-187.8,p.y);
      vec3 panelColor=mix(returnOak,sideStone,smoothstep(1481.,1485.,u.x));
      cl=mix(cl,panelColor,threshold);
    }
    cl*=1.-.42*exp(-abs(p.y+194.)/3.);
    float border=smoothstep(1539.,1549.,u.x);
    cl*=1.-.25*border;
    cl+=vec3(.52,.29,.112)*exp(-abs(u.x-1547.8)/1.8);
  }
  if(k==22){
    vec3 g=texture2D(stone,p.zy/72.).rgb;
    cl=(vec3(.141,.139,.112)+vec3(.156,.088,.037)*exp(-abs(p.z-160.)/23.))+.08*(g.r-.5);
  }
  if(k==23||k==24||k==25){
    if(k==23){
      float v=clamp((u.y-1008.-(u.x-1548.)*.064)/34.,0.,1.);
      cl=sourceAt(vec2(1590.+clamp((u.x-1548.)*.28,0.,310.),1011.+clamp((u.x-1548.)*.28,0.,310.)*.064+v*28.));
      cl*=1.-.13*smoothstep(1480.,2300.,u.x);
      float sheen=exp(-abs(u.x-1835.+(v-.5)*204.)/126.)*smoothstep(.013,.085,timeLine);
      cl+=vec3(.144,.127,.084)*sheen+.016*(texture2D(stone,p.xz/10.).r-.5);
    }else if(k==24){
      cl=vec3(.683,.684,.64)*(.814+.18*exp(-abs(p.y+38.)/.7));
      cl+=.04*(texture2D(stone,p.xy/19.).r-.5);
      cl*=1.-.16*exp(-abs(p.y+45.)/1.6);
    }else{
      cl=vec3(.504,.511,.473)*(.80+.18*exp(-abs(p.y+77.)/50.))+.034*texture2D(stone,p.xy/31.).r;
    }
  }
  if(k==27){
    if(vport.y>vport.x*.855)discard;
    float dy=u.y-1349.;
    float radius=min(144.,52.+sqrt(max(0.,dy)*60.));
    if(dy<0.||abs(u.x-1017.)>radius)discard;
    cl=sourceAt(vec2(clamp(u.x,950.,1080.),clamp(u.y,1361.,1499.)));
    cl*=.91;
  }
  if(k>=34){
     float detail=texture2D(stone,p.xy/vec2(36.,48.)).g-.5;
     float soft=exp(-abs(p.z-1233.)/111.);
     if(k==34)cl=(vec3(.248,.271,.282)+vec3(.138,.115,.079)*soft-.058*smoothstep(32.,52.,-p.y))*tag+.027*detail;
     if(k==35)cl=vec3(.387,.415,.44)*tag+.054*soft+.01*detail;
     if(k==36)cl=vec3(.676,.393,.14)*tag*(.84+.13*soft)+vec3(.102,.068,.021)*(texture2D(stone,p.xz/vec2(54.,11.)).r-.5);
     cl*=1.-.41*exp(-abs(p.y+194.)/17.);
     if(k==34){float seathighlight=exp(-abs(p.y+34.)/4.);cl+=vec3(.088,.065,.03)*seathighlight;cl*=.88+.12*exp(-abs(p.y+33.)/21.);}
     if(k==36){cl*=.61+.46*smoothstep(.79,1.09,tag);cl+=.065*vec3(.82,.45,.16)*sin(p.x*.28);}
     return cl;
  }
  if(k>=28){
    vec3 g=texture2D(stone,p.xy/vec2(22.,221.)).rgb;
    float tall=.66+.37*exp(-abs(p.y+41.)/223.)+.24*exp(-abs(p.y-134.)/71.);
    vec3 walnut=vec3(.384,.235,.125)+vec3(.55,.354,.151)*(g.r-.5)+.029*(g.g-.5);
    if(k==28)cl=vec3(.086,.067,.053);
    if(k==29){
      g=texture2D(stone,p.zy/vec2(51.,183.)).rgb;
      cl=(vec3(.214,.135,.073)+vec3(.26,.17,.08)*(g.r-.5))*(.56+.38*smoothstep(.0,180.,p.z));
      cl+=vec3(1.,.68,.332)*(.16*exp(-abs(p.z-100.)/114.)+.39*exp(-abs(p.z-181.)/5.));
    }
    if(k==30)cl=walnut*.52;
    if(k==31)cl=walnut*(.76+.17*sin(p.x*.74));
    if(k==32)cl=walnut*1.092;
    if(k==33)cl=vec3(1.,.837,.577);
    cl*=tall*(1.-.53*exp(-abs(p.y+194.)/7.));
    cl+=vec3(1.,.71,.44)*.25*exp(-abs(p.x+486.)/5.);
    return cl;
  }
  float castLight=exp(-abs(u.x-1650.)/220.)*smoothstep(.003,.116,timeLine);
  cl=cl*mix(vec3(1.),vec3(1.06,.966,.841),smoothstep(.021,.16,timeLine));
  cl+=vec3(.131,.066,.014)*castLight;
  return cl;
}
vec3 oak(vec3 p){
 vec2 uv=projectRoom(p);
 vec3 floorColor=sourceAt(uv);
 float nearx=smoothstep(1391.,1464.,uv.x);
 float ext=max(nearx,smoothstep(1302.,1344.,uv.y)*smoothstep(669.,855.,uv.x));
 ext=max(ext,smoothstep(1361.,1479.,uv.y));
 vec2 q=uv;
 q.x=1433.-abs(mod(uv.x-1433.+277.,554.)-277.);
 q.y=1328.-abs(mod(uv.y-1328.+117.,234.)-117.);
 vec3 projected=sourceAt(q);
 vec2 plane=mat2(.7071,-.7071,.7071,.7071)*p.xz;
 vec2 detail=plane/vec2(13.2,59.);
 vec2 cell=abs(fract(detail+.5)-.5);
 float seam=1.-smoothstep(.0025,.020,cell.x);
 float variation=texture2D(stone,vec2(floor(detail.x)/65.,detail.y*.061)).r;
 float fine=texture2D(stone,vec2(detail.x*.116,detail.y*.037)).r;
 vec3 finegrain=vec3(.75,.69,.61)*(.112*(variation-.5)+.144*(fine-.5)-.038*seam);
 projected+=finegrain;
 projected=mix(projected,vec3(.604,.444,.279)+finegrain*.86,.41*smoothstep(1475.,1750.,uv.x));
 float joint=exp(-abs(p.x+480.)/65.)*exp(-max(p.z-207.,0.)/19.);
 vec3 color=texture2D(stone,p.xz/vec2(264.,361.)).rgb;
 projected*=.92+.31*(color.r-.5);
 projected-=vec3(.08,.058,.035)*joint;
 float dep=smoothstep(1400.,1660.,uv.y);
 vec3 fib=texture2D(stone,p.xz/vec2(341.,437.)).rgb;
 projected=mix(projected,vec3(.455,.341,.218)+(fib.r-.5)*.3+finegrain,dep*.92);
 vec3 wood=mix(floorColor,projected,ext);
 float da=length(vec2((p.x+296.)*.64,p.z-255.));
 float shade=1.-.51*exp(-max(0.,da-88.)/148.);
 float hx=p.x+.45*p.z;
 float shaft=smoothstep(-144.,-82.,hx)*(1.-smoothstep(13.,88.,hx))*exp(-abs(p.z)/569.);
 float topLight=shadow(p.xz*.29);
 shaft*=.66+.34*topLight;
 wood*=mix(vec3(1.),vec3(.79,.718,.565)*shade,smoothstep(50.,614.,uv.x-1012.));
 wood+=vec3(.492,.387,.244)*shaft;
 wood+=vec3(.17,.129,.078)*exp(-abs(p.x+48.)/42.)*exp(-max(0.,p.z-258.)/464.);
 wood*=1.-.37*smoothstep(440.,1110.,p.z)*exp(-abs(p.x+164.)/393.);
 wood*=1.-.33*exp(-abs(p.x+575.)/110.)*exp(-abs(p.z-1130.)/164.);
 wood*=1.-.51*exp(-abs(p.x+501.)/58.)*exp(-max(p.z-190.,0.)/98.);
 wood+=vec3(1.,.697,.35)*.099*exp(-abs(p.x+449.)/16.)*exp(-abs(p.z-236.)/126.);
 wood*=1.-.54*exp(-max(0.,p.x+512.)/45.)*exp(-abs(p.z-213.)/233.)*smoothstep(-531.,-504.,p.x);
 wood*=1.-.47*exp(-max(0.,-521.-p.x)/72.)*smoothstep(797.,1111.,p.z);
 return wood;
}

vec3 shopFloor(vec3 p) {
 vec2 uv=projectRoom(p);
 vec2 q=p.xz+vec2(560.,0.);
 float grain=texture2D(stone,q/vec2(116.,401.)).r-.5;
 vec3 tone=interior<1.5?vec3(.63,.58,.506):vec3(.713,.521,.367);
 vec2 grid=abs(fract(q/(interior<1.5?157.:208.))-.5);
 float seam=1.-ss(.0001,.005,min(grid.x,grid.y));
 float angle=p.x+p.z*.41-44.;
 float sunlit=exp(-sq(angle/109.))*(.47+.53*shadow(q*.38));
 vec3 floorTone=tone*(.86+grain*.22-.19*seam)+vec3(.42,.329,.199)*sunlit;
 floorTone*=1.-.32*exp(-abs(p.x+472.)/127.);
 float edge=max(interior<1.5?ss(1400.,1540.,uv.x):ss(1780.,1830.,uv.x),ss(lens.w-42.,lens.w,uv.y));
 return mix(sourceAt(uv),floorTone,max(edge,interior<1.5?ss(.058,.216,timeLine):ss(.174,.263,timeLine)));
}
vec3 lensFalloff(vec3 c){
 vec2 screen=gl_FragCoord.xy/vport;
 float enable=(1.-smoothstep(.185,.428,timeLine))*smoothstep(.022,.091,timeLine);
 float radius=length((screen-.5)*vec2(1.74,1.74));
 float shade=1.-.225*smoothstep(.47,1.35,radius);
 if(vport.y>vport.x){
    float windowLight=1.-smoothstep(.099,.246,timeLine);
    shade*=1.-.83*windowLight*(1.-smoothstep(.0,.42,screen.y));
 }
 return c*mix(1.,shade,enable);
}

${thresholdMaterial}
void main(){
 vec3 v=world;float x=v.x,y=v.y,z=v.z;int k=int(floor(id+.1));
 if(k>=40){gl_FragColor=threshold(k,v);return;}
 if(k>=21){gl_FragColor=vec4(lensFalloff(fitting(k,v)),1.);return;}
 vec2 ortho=v.xy/(1.-z/850.);
 vec2 uv=ortho/vec2(1200.,630.)+.5;
 vec2 safe=clamp(uv,vec2(.002),vec2(.998));if(uv.y>.998)safe.y=.998-abs(.998-uv.y)*.51;
 vec3 paint=texture2D(art,safe).rgb;
 vec2 q=v.xy;
 if(k==4||k==6||k==7||k==14||k==15||k==16||k==17)q=v.zy;
 if(k==5||k==8||k==9||k==12||k==13)q=v.xz;
 if(k==10||k==12)q+=vec2(tag*73.,tag*23.);
 vec3 coarse=texture2D(stone,q/142.).rgb;
 vec3 fine=texture2D(stone,q/23.).rgb;
 vec3 pores=texture2D(stone,q/58.).rgb;
 float body=(coarse.r-.5)*.184+(fine.r-.5)*.115+(coarse.b-.5)*.027;
 float grit=(fine.g-.5)*.068+(pores.g-.5)*.051-(1.-ss(.07,.19,pores.b))*.092;
 float patina=body+grit;
 float front=1.-ss(.216,.432,P);
 float a=1.;
 vec3 c=paint;
 vec3 umber=vec3(.42,.293,.186);
 vec3 edge=vec3(1.,.74,.43);
 float glow=ss(.485,.667,P)*(1.-ss(.715,.847,P));
 float px=x-29.,py=y+33.;
 float d=length(vec2(px,py));
 float flam=exp(-d/66.);
 float litEdge=exp(-max(abs(px)-33.,abs(py)-46.)/9.);
 if(k==0||k==2){
   float ext=max(abs(ortho.y)-308.,abs(ortho.x)-578.);
   float dark=ss(-24.,48.,ext);
   vec3 extra=vec3(.109,.139,.130)+body*.54;
   c=mix(paint,extra,dark)+grit*.53+body*.22;
   if(y>292.){
     float diag=ortho.y+.66*ortho.x;
     float beam=exp(-sq((diag-116.)/113.));
     float leafLight=.35+.65*shadow(ortho.xy*.58);
     float louver=pow(.5+.5*sin(.102*diag+2.*coarse.r),1.7);
     c+=vec3(.84,.57,.32)*beam*leafLight*(.27+.6*louver)*ss(292.,372.,y);
   }
   // The reveal travels up the main jambs, then out along the lintel.
   float stem=max(abs(x+3.5)-79.5,abs(y+27.)-167.);
   float head=max(abs(x+3.)-268.,abs(y-188.5)-48.5);
   float cut=max(x-3.,35.-y);
   float path=min(max(stem,-cut),head);
   float h=clamp1((y+194.+max(0.,abs(x)-79.5))/618.);
   float trace=ss(.129,.253,timeLine-.125*h)*(1.-ss(.374,.524,timeLine-.028*h));
   float shine=(.33+.66*shadow(v.xy*.36+vec2(timeLine*44.,6.)))*trace;
   c+=vec3(1.,.717,.393)*shine*(.47*halo(path,2.)+.18*halo(path,16.));
   // Light climbs both jambs, splits along the head and settles at the inset.
   float litPath=ss(-.3,-.02,timeLine*4.52-.65-h)*(1.-ss(.01,.29,timeLine*4.52-.65-h));
   c+=vec3(1.,.755,.44)*litPath*(.68*halo(path,1.8)+.22*halo(path,12.));
   float ring=max(abs(x+44.),abs(y-87.))-36.;
   c+=edge*halo(ring,14.)*ss(.304,.451,timeLine)*.24;
 }else if(k==1){
   c=vec3(.072,.046,.033)+patina*.27;
 }else if(k==3){
   c=paint+patina*.44;
 }else if(k==4||k==5||k==6||k==7){
   float t=-z/122.;
   float u=(y+194.)/229.;
   float rim=ss(.93,1.,t);
   float oc=1.-.235*halo(y+194.,5.)-.26*halo(y-35.,6.);
   if(k==4)c=sun(umber,.5+t*.72,1.)+body;
   if(k==5)c=vec3(.145,.108,.071)+vec3(.18,.14,.105)*t;
   if(k==6){
     float beam=ss(-143.,18.,y+z*.32-75.);
     c=sun(vec3(.193,.137,.091)+.15*t,beam+.135*t+.11*ss(.0,.34,1.-u),oc);
     c+=edge*.195*halo(y+194.,25.)*(.35+t);
   }
   if(k==7)c=sun(vec3(.50,.34,.23),.264+.38*t+.43*halo(z,16.),.77+.17*t);
   c=mix(c,paint,.80*front)+patina*.86+rim*edge*.048;
 }else if(k==8){

   float e=max(max(abs(ortho.y)-287.,abs(ortho.x)-556.),0.);
   float lit=ss(-110.,-35.,x+z*.46)*(1.-ss(0.,55.,x+z*.46))*(1.-ss(25.,464.,z));
   vec3 lower=vec3(.148,.163,.151)+patina*.64+vec3(.11,.074,.049)*exp(-abs(x+z*.33)/204.);
   c=mix(paint,lower,ss(.0,86.,e))+grit*.49;
   c+=ss(295.,419.,abs(ortho.y))*vec3(.29,.194,.107)*exp(-sq((x-19.)/72.))*exp(-max(0.,z-281.)/180.)*texture2D(stone,v.xz/vec2(75.,319.)).r;
   if(z>0.){float wood=ss(135.,347.,z);c=mix(c,interior<.5?oak(v):shopFloor(v),wood);}
   float strip=ss(-80.,-49.,x+z*.26)*(1.-ss(54.,76.,x+z*.155));
   vec3 under=sun(vec3(.36,.245,.147),.36+.806*strip,.82+.18*ss(0.,40.,z+122.));
   under*=1.-.26*exp(-abs(z+126.)/5.);
   c=mix(c,under+patina,ss(-12.,54.,-z));
   c+=vec3(.1,.062,.021)*lit*texture2D(stone,v.xz/vec2(62.,270.)).r;
 }else if(k>=9&&k<=13){
   float start=-126.-23.*tag,dx=x-(-83.+65.*clamp1((-z-126.)/184.)),rx=76.-x;
   float sy=y+194.-tag*14.;
   float shaft=x+.28*z+.54*(y+120.)+67.;
   float beam=ss(-34.,2.,shaft)*(1.-ss(67.,81.,shaft));
   float leaf=shadow(vec2(x*.95+.36*z+.26*y,y*.83-z*.19)+vec2(86.,63.));
   float light=beam*(.65+.35*leaf);
   float oc=(1.-.32*halo(dx,3.2))*(1.-.35*halo(rx,3.2));
   float bounce=.176*halo(rx,19.)+.054*halo(dx,16.);
   float streaks=texture2D(stone,vec2(q.x*.006,q.y*.17)).r-.5;
   if(k==10){
     float ao=(1.-.33*halo(sy,.97)-.105*halo(sy,6.)-.13*halo(sy-13.72,.32))*oc;
     c=sun(vec3(.392,.26,.159),.716*light+bounce,ao);
     c+=edge*(.19*halo(sy-13.64,.48)+.07*halo(sy-12.,4.))+.085*streaks;
   }
   if(k==11){
     c=sun(vec3(.72,.523,.354),.47+.81*light,oc);
   }
   if(k==12||k==9||k==13){
     float endD=k==13?abs(z+370.):k==9?abs(z+126.):abs(z-start+23.);
     float ao=(1.-.31*halo(endD,2.2)-.12*halo(endD,9.))*oc;
     c=sun(vec3(.682,.493,.339),.29+.81*light+bounce,ao)+streaks*.047;
     c+=edge*(.27*halo(z-start,.99)+.16*halo(endD-20.,1.48));
     if(k==13)c+=edge*.64*exp(-abs(x-29.)/42.)*exp(-endD/61.);
   }
   c+=patina*max(.51,oc)+flam*edge*.193;
 }else if(k==14||k==15||k==16||k==17){
   float above=y+194.-min(112.,max(0.,(-z-126.)*.6087));
   float stepD=max(0.,y+194.-14.*min(8.,max(0.,floor((-z-126.)/23.)+1.)));
   float ao=(1.-.31*halo(stepD,3.5)-.17*halo(above,17.))*(1.-.205*halo(z+370.,7.));
   float shaft=y+z*.655+179.;
   float hit=ss(-40.,1.,shaft)*(1.-ss(81.,119.,shaft));
   float leaf=shadow(vec2(-z-251.,y+z*.17+120.));
   float m=.15+.64*hit*(.29+.71*leaf)+.079*ss(-222.,-154.,z);
   if(k==16)m=.34+.55*ss(-130.,-14.,y-.52*z-118.)+.14*leaf;
   if(k==15)m=.36+.12*leaf;
   c=sun(vec3(.513,.363,.226),m,ao)+edge*(.21*halo(above,17.)+.53*flam*halo(z+370.,38.));
   if(k==17)c=vec3(.91,.762,.614);
   c+=patina+.05*vec3(1.,.79,.65)*sin(y*.041+4.*coarse.r);
   if(k==17)c=vec3(.857,.699,.55)+patina*.68;
 }else if(k==18){
   float reach=ss(52.,129.,y+.54*x);
   float lit=.255+.655*reach+.19*ss(20.,185.,y);
   float occ=1.-.22*halo(x+18.,7.)*(1.-ss(112.,161.,y))-.23*halo(x-76.,6.)*(1.-ss(116.,158.,y));
   c=sun(vec3(.644,.469,.323),lit,occ)+patina;
   c+=edge*(.274*flam+.105*litEdge+.049*halo(x-58.,22.));
   c=mix(c,paint+patina*.5,front*.926*ss(211.,276.,y));
   c*=1.-.36*halo(y+82.,4.);
   float bevel=max(abs(px)-33.,abs(py)-46.);
   c+=vec3(.245,.185,.121)*halo(bevel,.54);
 }else if(k==19){
   float depth=clamp1((-z-370.)/13.);
   float shade=tag<0.?.57:.73;
   c=vec3(1.,.731,.448)*(shade+.62*depth)+vec3(.29,.247,.211)*front+patina*.61;
   c+=edge*(.3*halo(z+370.,1.)-.17*halo(z+381.,.5));
 }else{
   float leaf=shadow(vec2((x-29.)*.87+3.,.81*(y+33.)-64.));
   leaf=mix(1.,leaf,ss(-17.,12.,y+px*.39)*(1.-ss(.423,.654,P)));
   c=vec3(1.,.863,.632)+vec3(.09,.069,.091)*leaf-vec3(.264,.247,.19)*(1.-leaf);
   c+=vec3(.12,.158,.28)*ss(.47,.61,P)+patina*.32;
   float rim=exp(-min(33.-abs(px),46.-abs(py))/5.);
   a=1.-ss(.607,.756+.062*rim,P);
 }
 if(k==18&&y>88.){vec2 beamUV=clamp(uv,vec2(.316,.737),vec2(.683,.823));vec3 artWarm=texture2D(art,beamUV).rgb; c=mix(c,artWarm+patina*.61,ss(88.,168.,y));}
 if(k>8&&k<20)c+=vec3(1.,.659,.27)*glow*.154*exp(-length(vec3(px,py,z+370.))/78.);
 if(k>9&&k<=16)c*=.975-.14*halo(x+83.,55.)-.05*halo(x-76.,10.);
 if(k==0&&y<-192.)c*=1.-.12*halo(y+194.,1.5);
 if(k==0||k==8){float pocket=exp(-abs(x+482.)/69.)*exp(-max(z-190.,0.)/49.);c*=1.-.693*pocket;if(k==8)c*=1.-.32*exp(-abs(z)/14.)*(1.-exp(-abs(x)/99.));}
 c*=1.-.16*ss(460.,789.,length(ortho.xy));
 if(interior>1.5&&k==8&&z>420.){
   vec2 st=projectRoom(v);
   c=mix(c,sourceAt(st),seating(st)*ss(420.,690.,z)*(1.-ss(.245,.31,timeLine)));
 }
 gl_FragColor=vec4(lensFalloff(c),a);
}
`;
