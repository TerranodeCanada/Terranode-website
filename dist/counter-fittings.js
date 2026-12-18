/* Fittings shared by Windsor and Etobicoke. Local Z faces the guest.
   Units are approximate metres, based on the finished photographs. */
import * as T from './assets/vendor/three-170.js';
import { half, group, mat, piece, block, tube, map, surface, spot } from './counter-kit.js';

export const basic = color => new T.MeshBasicMaterial({color});
export const print = map => new T.MeshBasicMaterial({map});
export function place(parent,x,y,z,turn=0){
  const g=group(parent);
  g.position.set(x,y,z);
  g.rotation.y=turn;
  return g;
}
export function seed(n){
  return ()=>((n=n*16807%2147483647)/2147483647);
}
export function gradient(c,x,y,colors){
  const ramp=c.createLinearGradient(0,0,x,y);
  colors.forEach((color,i)=>ramp.addColorStop(i/(colors.length-1),color));
  return ramp;
}
export function finish(){
  const rand=seed(51);
  const brushed=map(256,256,(c,w,h)=>{
    c.fillStyle=gradient(c,w,36,['#929494','#c7cccb','#a1a9ad','#e7e4db','#bec0c1','#939799']);
    c.fillRect(0,0,w,h);
    for(let i=0;i<1200;i++){
      c.fillStyle=i%2?'#2224240b':'#f8fcfc17';
      c.fillRect(rand()*w-64,rand()*h,rand()*200,.8);
    }
  });
  const quartz=map(512,256,(c,w,h)=>{
    c.fillStyle='#e9e3d7';c.fillRect(0,0,w,h);
    for(let i=0;i<7600;i++){
      c.fillStyle=i%4?'#8a726629':'#fffefa9b';
      c.fillRect(rand()*w,rand()*h,rand()*1.4,rand()*1.1);
    }
  });
  const glass=map(256,256,(c,w,h)=>{
    c.fillStyle=gradient(c,210,75,['#6496a5','#d5f3ff','#96c2c8','#ffffff','#94b8bc','#ccedfa']);
    c.fillRect(0,0,w,h);
  });
  const ao=map(128,128,c=>{
    const a=c.createRadialGradient(64,64,0,64,64,64);
    for(const [stop,color] of [[0,'#221104be'],[.52,'#21160780'],[1,'#2a190700']])a.addColorStop(stop,color);
    c.fillStyle=a;c.fillRect(0,0,128,128);
  });
  return {
    steel:mat(0xf6f9fb,{map:brushed,metalness:.26,roughness:.31}),
    chrome:mat(0xffffff,{map:brushed,metalness:.18,roughness:.22}),
    trim:mat(0x141417), graphite:mat(0x343538), charcoal:mat(0x222022),
    stone:mat(0xfffdfa,{map:quartz,roughness:.31}), pale:mat(0xd6d1c9),
    porcelain:mat(0xf7f4ea), white:basic(0xfffcf3), led:basic(0xffedbc), ice:basic(0xd8f6ff),
    brass:mat(0xc7934a,{map:brushed,roughness:.23,metalness:.3}),
    glass:mat(0xbadfe9,{map:glass,side:T.DoubleSide,transparent:true,opacity:.23,depthWrite:false,roughness:.15}),
    edge:mat(0x699192,{metalness:.17,roughness:.22}),
    shadow:new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false}),
    red:mat(0xc21c23),green:mat(0x688749),blue:mat(0x497fa8),gold:mat(0xe8a732),
    coffee:mat(0x4d2517),clear:mat(0xb5cfd3), screen:basic(0x568aa7)
  };
}
export function plinth(g,m,wood=false){
  const rand=seed(112);
  const floor=map(1024,768,(c,w,h)=>{
    const a=wood?334:147,b=wood?38:147;
    c.fillStyle=wood?'#b28b66':'#867e70';
    c.fillRect(0,0,w,h);
    for(let j=0;j<21;j++)for(let i=-1;i<8;i++){
      const x=i*a+(wood?j%3*a/3:0),y=j*b,r=rand()*13;
      c.fillStyle=wood?'rgb('+(193+r)+','+(143+r)+','+(98+r)+')':'rgb('+(172+r)+','+(163+r)+','+(149+r)+')';
      c.fillRect(x,y,a-.95,b-1);
      if(wood)for(let k=0;k<100;k++){
        c.fillStyle=k%2?'#fef2c823':'#5a331414';
        c.fillRect(x+rand()*a*.4,y+rand()*b,rand()*a*.6,rand());
      }
    }
    for(let n=0;n<30000;n++){
      c.fillStyle=n%2?'#443c2c0f':'#fffefa24';
      c.fillRect(rand()*w,rand()*h,rand()*2.4,rand()*1.8);
    }
    c.fillStyle=gradient(c,w,h,['#271b1255','#442b1908','#ffe9d220','#30160b36']);
    c.fillRect(0,0,w,h);
  });
  block(g,m.trim,0,-.111,.04,7.3,.092,5.27);
  block(g,wood?m.brass:m.steel,0,-.064,.04,7.35,.022,5.31);
  block(g,wood?m.pale:m.graphite,0,-.027,.04,7.375,.054,5.34);
  surface(g,mat(0xffffff,{map:floor,roughness:.48}),0,.002,.04,7.375,5.34).rotation.x=-half;
}
// Perspective-correct the menu quadrilaterals by interpolating along
// their photographed edges. No additional image request per display.
export function menus(g,m,image,photoHeight,points,w,h,tilt,spacing=.018){
  const atlas=map(1280,Math.round(photoHeight),c=>c.drawImage(image,0,0,1280,photoHeight));
  const tv=print(atlas);
  points.forEach((corners,i)=>{
    const display=place(g,(i-(points.length-1)*.5)*(w+spacing),0,0);
    display.rotation.x=tilt;
    block(display,m.trim,0,0,0,w,h,.068);
    const plane=new T.PlaneGeometry(w-.028,h-.028,8,6);
    const uv=plane.attributes.uv;
    for(let n=0;n<uv.count;n++){
      const u=uv.getX(n),v=uv.getY(n);
      const value=k=>(corners[k]*(1-u)+corners[2+k]*u)*v+
        (corners[4+k]*(1-u)+corners[6+k]*u)*(1-v);
      uv.setXY(n,value(0)/1280,1-value(1)/photoHeight);
    }
    piece(display,plane,tv,0,0,.036);
    block(display,m.graphite,0,0,-.043,w*.45,h*.49,.02);
  });
}
export function terminal(g,m,x,y,z,turn=0){
  const t=place(g,x,y,z,turn);
  block(t,m.charcoal,0,.036,0,.356,.072,.266);
  block(t,m.trim,0,.151,0,.077,.21,.065);
  const screen=place(t,0,.296,0);
  screen.rotation.x=-.24;
  block(screen,m.trim,0,0,0,.37,.247,.044);
  block(screen,m.screen,0,0,.023,.331,.213,.005);
  for(let i=0;i<4;i++)block(screen,m.ice,-.052,.067-.038*i,.026,.15,.013,.002);
  block(screen,m.ice,.078,-.013,.026,.079,.147,.002);
  block(screen,m.graphite,0,0,-.031,.187,.123,.031);
  block(t,m.trim,.27,.052,0,.137,.104,.159);
  block(t,m.pale,.27,.1,0,.093,.078,.014).rotation.x=.49;
}
export function cups(g,m,x,y,z,n){
  for(let i=0;i<n;i++){
    const a=x+i*.115;
    tube(g,m.porcelain,a,y+.102,z,.036,.204,.051);
    for(let j=0;j<8;j++)tube(g,m.pale,a,y+.141+j*.011,z,.053,.006);
  }
}
export function cooler(g,m,x,z,width,height,doors,base=.12){
  const tall=height>1.5,depth=tall?.76:.56;
  const box=place(g,x,base,z);
  const shelves=tall?5:3;
  const y0=.081,top=height-(tall?.23:.061);
  block(box,m.trim,0,height/2,-depth+.04,width,height,.08);
  block(box,m.graphite,0,.04,-depth/2,width,.08,depth);
  for(const s of [-1,1]){
    block(box,m.charcoal,s*(width/2-.022),height/2,-depth/2,.044,height,depth);
    block(box,m.ice,s*(width/2-.048),top/2,-.075,.012,top-.05,.018);
  }
  block(box,m.trim,0,(height+top)*.5,-depth/2,width,height-top,depth);
  if(tall){
    block(box,m.ice,0,height-.111,.004,width-.089,.144,.006);
    for(let i=-2;i<3;i++)block(box,i%2?m.blue:m.red,i*.102,height-.112,.009,.048,.086,.004).rotation.z=-.17;
  }
  const bottleHeight=Math.min(.223,(top-y0)/shelves-.023);
  const count=Math.floor((width-.105)/.089);
  for(let j=0;j<shelves;j++){
    const y=y0+(top-y0)*j/shelves;
    block(box,m.steel,0,y,-.21,width-.076,.016,.298);
    for(let i=0;i<count;i++){
      const tint=[m.red,m.blue,m.green,m.gold,m.red,m.white][(Math.floor(i/3)+j)%6];
      const a=(i-(count-1)/2)*.089;
      tube(box,j%2?m.clear:m.coffee,a,y+bottleHeight*.42,-.123,.035,bottleHeight*.78,.033,10);
      tube(box,j%2?m.clear:m.coffee,a,y+bottleHeight*.884,-.123,.033,bottleHeight*.17,.016,10);
      tube(box,tint,a,y+bottleHeight*.45,-.123,.036,bottleHeight*.34,.036,10);
      tube(box,tint,a,y+bottleHeight*.984,-.123,.016,.016,.016,10);
    }
  }
  const frame=tall?m.charcoal:m.steel;
  for(let i=0;i<doors;i++){
    const span=(width-.019)/doors, a=(i-(doors-1)*.5)*span;
    for(const s of [-1,1]){
      block(box,frame,a+s*(span/2-.021),(top+y0)/2,0,.036,top-y0,.044);
      block(box,frame,a,s>0?top-.018:y0+.012,0,span-.006,.036,.044);
    }
    const handle=a+(i?-1:1)*(span/2-.061);
    block(box,m.chrome,handle,top*.665,.042,.019,.261,.028);
    for(const y of [-.12,.12])block(box,m.chrome,handle,top*.665+y,.022,.021,.02,.044);
    surface(box,m.glass,a,(top+y0)/2,.021,span-.066,top-y0-.06);
  }
}
export function faucet(g,m,x,y,z){
  const path=new T.CatmullRomCurve3([[0,0,0],[0,.28,0],[0,.37,.055],[0,.37,.205],[0,.285,.224]].map(p=>new T.Vector3(...p)));
  piece(g,new T.TubeGeometry(path,18,.016,8),m.chrome,x,y,z);
  tube(g,m.steel,x,y+.062,z,.033,.124);
  block(g,m.steel,x+.052,y+.121,z,.124,.012,.03);
}
export function pan(g,m,x,y,z,w,d,contents=m.graphite){
  block(g,m.chrome,x,y+.013,z,w,.026,d);
  block(g,m.graphite,x,y+.028,z,w-.023,.011,d-.023);
  block(g,contents,x,y+.035,z,w-.041,.006,d-.041);
}
