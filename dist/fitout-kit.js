// All plan coordinates are feet. +X runs across the sheet, +Z down the sheet.
// The same construction groups drive the scrolled film, the viewer and the stills.
import * as T from './assets/vendor/three-170.js';
import {group,mat,piece,block as b,tube as c,map,surface,join,pi,half} from './counter-kit.js';
export const each=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
export function kit(scene,jj,extent){
 const layers={};
 for(const name of ['base','pipes','slab','skin','walls','steel','cold','pass','mill','cap','loose','booths','stools','rig','band','lights','glass','canopy','signs']){
   layers[name]=group(scene);
 }
 let seed=673;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const black=mat(0x242326),iron=mat(0x39393a,{metalness:.42}),dark=mat(0x121417);
 const metal=mat(0xcad0cf,{metalness:.56,roughness:.33}),alum=mat(0x949d9e,{metalness:.48,roughness:.48});
 const red=mat(jj?0xc71123:0xb63828,{roughness:.34}),sage=mat(0x778d3c),leather=mat(0x403b37);
 const wall=mat(0xd7d4ca),bone=mat(0xf8f5ed),trim=mat(0x504a43),concrete=mat(0xa29c91),cool=mat(0x788d92);
 const light=new T.MeshBasicMaterial({color:0xfff4cb}),chrome=mat(0xf5f5ed,{roughness:.3,metalness:.24});
 const glass=mat(0xa7dce1,{roughness:.15,opacity:.22,transparent:true,depthWrite:false,side:T.DoubleSide});
 const sky=mat(0xbad3d8,{transparent:true,opacity:.13,depthWrite:false});
 const canvasMat=(w,h,draw)=>mat(0xffffff,{map:map(w,h,draw)});
 function grain(ctx,w,h){
   ctx.fillStyle='#dbb37c';ctx.fillRect(0,0,w,h);
   each(390,i=>{const y=random()*h;ctx.strokeStyle=i%2?'#ffefc744':'#78481c26';ctx.beginPath();
    for(let x=0;x<w;x+=5)ctx.lineTo(x,y+Math.sin(x/62+y*.1)*random()*1.6);ctx.stroke()})
 }
 const maple=canvasMat(512,160,grain),oak=maple.clone();oak.color.set(0xb77551);
 function brick(bg,fg,rows,nx){
   return canvasMat(Math.max(512,32*nx),Math.max(256,16*rows),(ctx,w,h)=>{
     ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
     const u=w/nx,v=h/rows;
     each(rows,r=>each(nx+1,k=>{ctx.fillStyle=fg;ctx.fillRect(u*(k-r%2*.5),r*v,u-1.8,v-1.8);
       ctx.fillStyle='rgba(200,184,158,'+random()*.066+')';ctx.fillRect(u*(k-r%2*.5),r*v,u-1.8,v-1.8)}))
   });
 }
 const tile=brick('#928e85','#131416',jj?40:9,jj?54:9),ivory=brick('#bab7b0','#f6f4ec',jj?30:18,jj?26:17);
 tile.roughness=.24;
 const masonry=brick('#797169','#433a36',30,9);
 const brickBand=brick('#746a61','#392f2e',24,56);
 const quartz=canvasMat(384,160,(ctx,w,h)=>{
  ctx.fillStyle='#cac2b2';ctx.fillRect(0,0,w,h);
  each(3000,i=>{ctx.fillStyle=i%2?'#fafafa47':'#81563831';ctx.fillRect(random()*w,random()*h,1.2,1.2)})
 });
 const shine=canvasMat(128,128,(g,w,h)=>{const grad=g.createLinearGradient(0,0,w,h*.3);
   ['#858e90','#ced1cf','#eff0eb','#999e9e','#c0c3bc','#848b8d'].forEach((s,i)=>grad.addColorStop(i/5,s));
   g.fillStyle=grad;g.fillRect(0,0,w,h);each(120,j=>{g.fillStyle='#ffffff19';g.fillRect(0,random()*h,w,.75)})});
 shine.roughness=.37;shine.metalness=.29;
 const ink=mat(0x225b43),amber=mat(0xc78e47),pipe=mat(0x428d77);
 let deck=canvasMat(1536,1024,(ctx,w,h)=>{
  // A103: polished concrete at the front and in WCs. Six-inch quarry
  // field behind the line, with separate insulated floors in the cold rooms.
  if(jj){
   ctx.save();ctx.scale(w/64,h/42);
   ctx.fillStyle='#c5bcae';ctx.fillRect(0,0,64,42);
   each(220,i=>{
    const x=random()*64,z=random()*42,r=.28+random()*1.59;
    const halo=ctx.createRadialGradient(x,z,0,x,z,r);
    halo.addColorStop(0,i%2?'#fcf5ed1e':'#947b5a19');halo.addColorStop(1,'#cec4af00');
    ctx.fillStyle=halo;ctx.fillRect(x-r,z-r,2*r,2*r)
   });
   ctx.save();ctx.beginPath();
   ctx.moveTo(0,18.58);ctx.lineTo(8.79,18.58);ctx.lineTo(8.79,9.54);ctx.lineTo(41.17,9.54);
   ctx.lineTo(41.17,37);ctx.lineTo(0,37);ctx.closePath();ctx.clip();
   ctx.fillStyle='#8b837c';ctx.fillRect(0,9.54,41.17,28);
   each(83,c=>each(57,r=>{
    const s=69+random()*6;
    ctx.fillStyle='hsl(35 10% '+s+'%)';ctx.fillRect(c*.5,9.51+r*.5,.469,.469)
   }));
   ctx.fillStyle='#a9abaa';ctx.fillRect(27.53,21.7,12.9,7.16);ctx.restore();
   each(54000,i=>{ctx.fillStyle=i%2?'#503f2c33':'#ffffff38';ctx.fillRect(random()*64,random()*42,.066,.057)});
   ctx.restore();return
  }
  const a=154,d=17;
  ctx.fillStyle='#977259';ctx.fillRect(0,0,w,h);
  for(let z=0;z<h;z+=d){
    for(let x=jj?0:-random()*a;x<w;x+=a){
     const tone=random();
     ctx.fillStyle='hsl(29,29%,'+(53+tone*20)+'%)';
     ctx.fillRect(x,z,a-1,d-1);
     each(17,i=>{ctx.fillStyle=i%2?'#29120214':'#ffe6b025';ctx.fillRect(x,z+random()*d,a*random(),.75)});
    }
  }
  each(42000,i=>{ctx.fillStyle=i%2?'#ffe0bc47':'#33200b1c';ctx.fillRect(random()*w,random()*h,1.2,1.3)});
 });
 const place=(parent,x,z,angle=0,y=0)=>{const g=group(parent);g.position.set(x,y,z);g.rotation.y=angle;return g};
 const slab=(g,points,y,h,m,tex=false)=>{
   const path=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
   const geo=new T.ExtrudeGeometry(path,{depth:h,bevelEnabled:false});
   if(tex){
    const {position:v,uv}=geo.attributes;
    for(let i=0;i<v.count;i++)uv.setXY(i,v.getX(i)/(extent?.[0]??(jj?64:41)),-v.getY(i)/(extent?.[1]??(jj?42:36)));
   }
   const o=piece(g,geo,m,0,y,0);o.rotation.x=-half;return o;
 };
 // Diffuse contact shadows are projected onto the deck in plan space.
 const feet=[],furniture=[];
 function shadow(x,z,w,d,depth=.45,moving=false){(moving?furniture:feet).push([x,z,w,d,depth])}
 function finish(){
   const width=extent?extent[0]+14:jj?68:48,depth=extent?extent[1]+10:jj?44:56;
   function contactLayer(patches,quality,y){
     const occlusion=map(quality,quality,(g,w,h)=>{
       g.scale(w/width,h/depth);g.translate(7,5);
       for(const [x,z,a,d,weight] of patches){
         for(let i=1;i<12;i++){const p=i*i*.0052;
           g.fillStyle='rgba(38,24,14,'+(weight*(12-i)*.017)+')';
           g.fillRect(x-a/2-p,z-d/2-p,a+p*2,d+p*2)}
       }
     });
     const contact=new T.MeshBasicMaterial({map:occlusion,transparent:true,depthWrite:false});
     const plane=surface(layers.slab,contact,width/2-7,y,depth/2-5,width,depth);
     plane.rotation.x=-half;return plane;
   }
   contactLayer(feet,1536,.019);
   layers.slab.userData.seats=contactLayer(furniture,900,.021);
   for(const g of Object.values(layers))join(g);
 }
 const perimeter=[];
 const floor=(pts,finish)=>{
   if(finish)deck=finish;
   perimeter.push(...pts);
   slab(layers.slab,pts,-.78,.69,concrete);
   slab(layers.slab,pts,-.09,.09,deck,true);
   slab(layers.slab,pts,-.94,.16,trim);
   slab(layers.base,pts,-1.94,.16,iron);
 };
 const run=(g,m,x,z,u,v,t,h,y=0)=>{
   const piece=b(g,m,(x+u)/2,y+h/2,(z+v)/2,Math.hypot(x-u,z-v),h,t);
   piece.rotation.y=-Math.atan2(v-z,u-x);return piece
 };
 function partition(x,z,u,v,h=5.6,m=wall,t=.34,g=layers.walls){
   run(g,m,x,z,u,v,t,h);
   run(g,trim,x,z,u,v,t+.034,.1,h);
   run(g,iron,x,z,u,v,t+.04,.29);
   shadow((x+u)/2,(z+v)/2,Math.abs(u-x)+t,Math.abs(v-z)+t,.43);
 }
 function railing(g,x,z,u,v,h){
   const n=Math.ceil(Math.hypot(u-x,v-z)/1.33);
   for(const y of [.07,h-.07])run(g,alum,x,z,u,v,.33,.14,y-.07);
   each(n+1,i=>{
     const t=i/n; b(g,metal,x+(u-x)*t,h*.5,z+(v-z)*t,x===u?.29:.085,h,x===u?.085:.29);
   })
 }
 function windowBay(x,z,u,v,n,door=false){
   const h=jj?10:8.4,g=layers.glass;
   run(g,sky,x,z,u,v,.035,h);
   for(const y of jj?[0,7,h]:[0,h*.78,h])run(g,iron,x,z,u,v,.2,.13,y);
   each(n+1,i=>{
     const k=i/n;
     b(g,iron,x+(u-x)*k,h/2,z+(v-z)*k,.125,h,.125);
   });
   if(door)for(const s of [-1,1]){
     const a=x+(u-x)*(.5+s*.072),d=z+(v-z)*(.5+s*.072);
     c(g,chrome,a,3.4,d,.052,1.7);
     run(g,metal,a,d,x+(u-x)*(.5+s*.43),z+(v-z)*(.5+s*.43),.18,.12,3.2);
   }
 }
 function label(txt,bg,fg,w=768,h=192){
   return new T.MeshBasicMaterial({map:map(w,h,(g,w,h)=>{
     g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
     g.font='900 '+Math.floor(h*.68)+'px Arial';g.fillText(txt,w*.5,h*.55,w*.94)
   })})
 }
 const photos=[];
 function print(file){
   const m=new T.MeshBasicMaterial({color:0xded8ce});
   photos.push(new T.TextureLoader().loadAsync('assets/stories/'+file+'.webp').then(t=>{
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;m.map=t;m.color.set(0xffffff);m.needsUpdate=true;
   }).catch(()=>{}));return m;
 }
 function cabinet(g,x,z,w,d,h=3,front=shine,top=metal,a=0){
   const o=place(g,x,z,a);
   b(o,dark,0,.18,0,w-.15,.36,d-.15);
   b(o,iron,0,h/2+.095,0,w,h-.21,d);
   const n=Math.ceil(w/2.2);
   each(n,i=>{
     const xx=-w/2+(i+.5)*w/n;
     b(o,front,xx,h*.52+.07,d*.5+.04,w/n-.044,h-.46,.075);
     b(o,front===black?metal:iron,xx,h-.43,d*.5+.11,w/n*.62,.077,.12);
     b(o,metal,xx,h-.395,d*.5+.15,w/n*.61,.032,.11);
   });
   b(o,top,0,h,0,w+.07,.134,d+.11);
   b(o,chrome,0,h+.05,d*.5+.064,w+.06,.03,.018);
   return o
 }
 function shelf(g,x,z,w,d,h=6.2,a=0,stock=true){
   const o=place(g,x,z,a);
   for(const i of [-1,1])for(const j of [-1,1])c(o,metal,i*(w/2-.05),h*.5,j*(d/2-.05),.052,h+.19);
   each(5,i=>{
    b(o,alum,0,.44+i*(h-.44)/4,0,w,.128,d);
    if(i>2||!stock)return;
    each(3,k=>{
      b(o,i===1?bone:cool,(k-1)*w/3,.915+i*(h-.44)/4,0,w*.29,.79,d*.82);
      b(o,chrome,(k-1)*w/3,1.25+i*(h-.44)/4,0,w*.31,.09,d*.87)
    })
   });
 }
 function wells(g,x,z,w,n,filled=false,y=3.1){
   const mats=[sage,amber,red,wall,ink,oak,bone];
   each(2,j=>each(n,i=>{
     const a=x+(i-(n-1)/2)*w/n,d=z+(j-.5)*.877;
     b(g,chrome,a,y,d,w/n-.036,.115,.85);
     b(g,iron,a,y+.054,d,w/n-.113,.055,.765);
     if(filled)b(g,mats[(j*n+i)%mats.length],a,y+.083,d,w/n-.193,.032,.68);
   }))
 }
 function guard(g,x,z,w,h=1.57){
   const n=Math.ceil(w/4);
   each(n+1,i=>b(g,iron,x+w*(i/n-.5),3.06+h/2,z,.058,h,.066));
   b(g,glass,x,3.07+h/2,z,w,h,.04);
   b(g,glass,x,3.07+h,z+.52,w,.038,1.06);
   for(const k of [0,1])b(g,black,x,3.07+h,z+k*1.04,w,.077,.065)
 }
 function pos(g,x,z,y=3.12,a=0){
   const o=place(g,x,z,a,y);
   b(o,iron,0,.05,0,.76,.1,.57);b(o,iron,0,.51,0,.14,1,.13);
   const frame=place(o,0,0,0,1.03);frame.rotation.x=-.26;
   b(frame,black,0,0,0,1.3,.91,.12);b(frame,cool,0,0,.072,1.18,.8,.027);
   for(let j=0;j<4;j++)b(frame,bone,0,j*.14-.24,.09,.86,.05,.02)
 }
 function sink(g,x,z,n=1,w=1.65,y=3.06,a=0){
   const o=place(g,x,z,a,y);
   each(n,i=>{const u=(i-(n-1)/2)*w;
     b(o,chrome,u,.06,0,w,.105,1.62);b(o,trim,u,.12,0,w-.16,.07,1.46);b(o,alum,u,.16,0,w-.3,.016,1.27);
   });
   c(o,metal,0,.66,-.86,.068,1.33);c(o,metal,0,1.29,-.51,.056,.77).rotation.x=half;c(o,chrome,0,1.2,-.13,.067,.27);
 }
 function conduit(coords,r=.14,m=pipe,g=layers.pipes){
   for(let i=1;i<coords.length;i++){
    const a=new T.Vector3(...coords[i-1]),v=new T.Vector3(...coords[i]).sub(a),length=v.length();
    const o=c(g,m,...a.clone().addScaledVector(v,.5).toArray(),r,length,r,12);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    for(const d of [.1,Math.max(.11,length-.1)]){
     c(g,wall,...a.clone().addScaledVector(v,d/length).toArray(),r*1.21,.18,r*1.21,12).quaternion.copy(o.quaternion);
    }
   }
 }
 function table(g,x,z,w,d,h=2.52,m=maple){
   const n=Math.max(1,Math.round(Math.max(w,d)/3.8));
   each(n,i=>{
     const a=x+(w>d?(i-(n-1)/2)*w/n:0),u=z+(d>w?(i-(n-1)/2)*d/n:0);
     b(g,iron,a,.065,u,1.36,.13,1.36); c(g,black,a,h*.5,u,.13,h-.1);
   });
   b(g,iron,x,h-.184,z,w-.095,.096,d-.095);
   b(g,m,x,h-.052,z,w,.135,d);if(!extent||g.parent===scene)shadow(x,z,w,d,.25,true);
 }
 function chair(g,x,z,a=0,high=false){
   const o=place(g,x,z,a),h=high?2.32:1.49,m=high?red:jj?black:maple;
   const base=high?red:iron;
   for(const u of [-.56,.56])for(const v of [-.56,.56]){
    const leg=b(o,base,u,h*.5,v,.077,h,.078);leg.rotation.z=u*.142;leg.rotation.x=-v*.143
   }
   b(o,m,0,h,0,1.327,.136,1.26);
   for(const u of [-.56,.56])b(o,base,u,h+.68,.54,.088,1.53,.091).rotation.x=.13;
   each(jj?3:2,i=>b(o,m,0,h+.79+i*(jj?.27:.36),.645+.04*i,1.32,jj?.18:.28,.111).rotation.x=.13);
   if(high)b(o,base,0,.82,-.555,1.15,.058,.066);
   shadow(x,z,1.3,1.35,.29,true)
 }
 function booth(g,x,z,w,d){
   const m=jj?leather:sage;
   b(g,iron,x,.41,z,w-.16,.82,d-.2);b(g,jj?oak:bone,x,1,z,w,1.05,d);
   for(const s of [-1,1]){
    b(g,m,x+s*(w/4+.09),1.57,z,w*.5-.21,.27,d-.035);
    b(g,m,x+s*.21,2.55,z,.31,2.31,d-.045).rotation.z=s*.095;
    b(g,jj?oak:bone,x+s*.16,3.78,z,.33,.064,d)
   }
   shadow(x,z,w,d,.49,true);
 }
 function track(x,z,u,v,n,y=9.58){
   const g=layers.lights;
   run(g,iron,x,z,u,v,.075,.12,y);
   each(n,i=>{
     const k=(i+.25)/(n-.5),a=x+(u-x)*k,d=z+(v-z)*k;
     c(g,black,a,y-.225,d,.14,.47);c(g,light,a,y-.47,d,.126,.026)
   })
 }
 return {g:layers,perimeter,b,c,place,partition,windowBay,slab,run,floor,shadow,railing,table,chair,booth,cabinet,shelf,wells,guard,pos,sink,track,conduit,label,print,surface,photos,finish,canvasMat,
  m:{black,iron,dark,metal,alum,red,sage,leather,wall,bone,trim,concrete,cool,light,chrome,glass,sky,maple,oak,tile,ivory,shine,ink,amber,pipe,quartz,masonry,brickBand}};
}
