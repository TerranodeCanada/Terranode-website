// Small, diagrammatic axonometrics, projected from material layers in three
// dimensions. Dimensions are illustrative. No textures or WebGL context needed.
const ink='#fff3d3', brass='#ffbf82', moss='#bcdb9d', glass='#bdece1', blue='#92caff';
const tau=Math.PI*2;
const trace=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const circle=(x,y,z,r,n=32,angle=0)=>trace(n,i=>[x+r*Math.cos(i*tau/n+angle),y,z+r*Math.sin(i*tau/n+angle)]);

function layers(model,t){
  const faces=[];
  let surface=0;
  const face=(points,color=ink,alpha=.12,weight=1.1,closed=true,guide=false)=>{
    faces.push({points,color,alpha,weight,closed,guide,surface});
  };
  const line=(p,q,c=ink,w=.8)=>face([p,q],c,0,w,false);
  const wire=(p,q)=>face([p,q],ink,0,1,false,true);
  const box=(x,y,z,w,d,h,c=ink,a=.18)=>{
    const A=[x,y,z],B=[x+w,y,z],C=[x+w,y+d,z],D=[x,y+d,z];
    const rise=([x,y])=>[x,y,z+h];
    face([A,D,rise(D),rise(A)],c,a*.67);
    face([D,C,rise(C),rise(D)],c,a);
    face([rise(A),rise(B),rise(C),rise(D)],c,a*1.38);
  };
  const frame=(x,y,z,w,h,r,c=ink)=>{
    for(const u of [x,x+w-r])box(u,y,z,r,4,h,c);
    for(const v of [z,z+h-r])box(x+r,y,v,w-r*2,4,r,c);
  };
  const guide=(w,h,y1,y2)=>{
    for(const x of [-w,w])for(const z of [-h,h])wire([x,y1,z],[x,y2,z]);
  };
  const bench=(w,x,y,z,color)=>{
    box(x,y,z,w,41,20,ink);
    box(x,y+6,z+20+t*13,w,38,8,color,.46);
    box(x,y,z+21+t*25,w,8,40,color,.3);
    for(const u of [x+7,x+w-7])wire([u,y+33,z],[u,y+33,z+31+t*13]);
  };
  switch(model){
    case 'plant':
    case 'ribbon':
    case 'light':{
      const garden=model==='plant',strip=model==='ribbon',w=garden?136:strip?246:180,h=garden?103:strip?63:72;
      const back=-9-t*94,center=-4,edge=6+t*79;
      guide(w/2,h/2,back,edge);
      box(-w/2,back,-h/2,w,5,h,ink,.11);
      if(garden){
        for(let i=0;i<18;i++)box(-65+i*7.4,back+5,-h/2,4.4,3,h,brass,.25);
      }else{
        const cols=strip?14:10,rows=strip?3:5;
        for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
          face(circle((i+.5)*w/cols-w/2,back+7,(j+.5)*h/rows-h/2,1.55,7),brass,.88,.85);
      }
      frame(-w/2,center,-h/2,w,h,7,brass);
      frame(5-w/2,center+4,5-h/2,w-10,h-10,1.5);
      box(7-w/2,edge,7-h/2,w-14,2,h-14,garden?moss:glass,.2);
      if(garden){
        // Alternating pairs of leaves on the planted cassette.
        for(let i=0;i<7;i++)for(let j=0;j<4;j++){
          const x=-48+i*16+(j%2)*3,z=j*19-36;
          for(const dir of [-1,1]){
            const bend=dir*(5+2*Math.sin(i+j));
            face([[x,edge+4,z],[x+bend,edge+8,z+3],[x+bend*1.43,edge+5,z+14],[x,edge+9,z+9]],moss,.37,1);
          }
        }
      }else{
        if(strip){
          for(const x of [-89,-55,55,89])face(circle(x,edge+3,0,13),brass,.17);
          face(circle(0,edge+3,0,19).map(([x,y,z])=>[x*1.6,y,z*.67]),brass,.44,1.4);
        }else for(let i=0;i<6;i++)line([-45+i*17,edge+2,-20],[-19+i*17,edge+2,20],glass,.86);
      }
      break;
    }
    case 'booth':
    case 'bench':{
      const pair=model==='booth';
      if(pair){
        // Opposing seats on the two sides of a single pedestal table.
        for(const s of [-1,1]){
          const edge=s<0?-113:63, back=s<0?-116:104;
          box(edge,-48,-55,50,96,24,ink);
          box(edge,-47,-31+17*t,50,94,9,ink,.35);
          box(back-s*7,-48,-24+16*t,12,96,46,brass,.43);
          box(back+s*23*t,-50,-55,12,100,92,brass,.27);
          for(const y of [-41,42]){
            wire([back,y,26],[back+s*23*t,y,26]);
            wire([edge+25,y,-33],[edge+25,y,-31+t*17]);
          }
        }
        box(-22,-22,-55,44,44,4);box(-4,-4,-51,8,8,50);
        box(-40,-44,32*t,80,88,6,brass,.44);wire([0,0,-1],[0,0,32*t]);
      }else{
        for(let i=0;i<3;i++)bench(71,i*73-109,5,-65,brass);
        box(-111,-5-67*t,-65,221,10,123,ink,.1);
        frame(-100,-2-66*t,16,200,38,4,brass);
        for(const x of [-93,93])wire([x,-60*t,0],[x,44,0]);
      }
      break;
    }
    case 'circle':{
      const disc=(x,y,z,r,d,c)=>{
        const outline=trace(43,i=>[x+r*Math.cos(tau*i/42),y+r*Math.sin(tau*i/42),z]);
        const cap=outline.map(([x,y,z])=>[x,y,z+d]);
        const front=outline.slice(0,22);
        face([...front,...cap.slice(0,22).reverse()],c,.41);
        face(cap,c,.24,1.3);
      };
      disc(0,0,-61,66,21,ink);
      disc(0,0,-40+16*t,68,8,brass);
      disc(0,0,-32+40*t,32,43,brass);
      for(let i=0;i<3;i++){
        const angle=i*tau/3+.66;
        const x=Math.cos(angle)*(82+29*t),y=Math.sin(angle)*(82+29*t);
        disc(x,y,-63,15,3,brass);
        disc(x,y,-60,3,42,brass);
        disc(x,y,-18+19*t,26,4,ink);
        wire([x,y,-18],[x,y,4]);
        wire([x*.27,y*.27,-46],[x*.27,y*.27,18]);
      }
      for(let i=0;i<16;i++){
        const x=32*Math.cos(i*tau/16),y=32*Math.sin(i*tau/16);
        face([[0,0,40*t+4],[x*.42-y*.22,y*.42+x*.22,40*t+35],[x,y,40*t+28]],moss,.53);
      }
      break;
    }
    case 'tile':
    case 'glass':{
      const origin=-28-42*t,front=origin+56+65*t;
      box(-110,origin,-54,220,56,76,ink,.09);
      for(let i=0;i<9;i++)box(-108+26*i,origin+50,-54,3,4,74);
      box(-116,origin-3,23+28*t,232,66,6,brass,.26);
      for(const x of [-104,104]){
        wire([x,origin,15],[x,origin,56]);
        wire([x,origin+54,-43],[x,front+5,-43]);
      }
      if(model==='glass'){
        const h=31+28*t,b=origin+19;
        for(let i=0;i<6;i++)box(-101+i*35,origin+9,h-6,29,28,7,ink,.19);
        for(const x of [-104,0,104]){
          const section=trace(13,i=>[x,b+25*Math.sin(i*.13),h+43*Math.cos(i*.13)]);
          face(section,glass,0,1.9,false);
        }
        for(let i=0;i<3;i++){
          const a=i*.52;
          face([[-104,a],[104,a],[104,a+.52],[-104,a+.52]].map(([x,v])=>[x,b+25*Math.sin(v),h+43*Math.cos(v)]),glass,.15,.82);
        }
      }else{
        const c='#ff8070';
        box(-109,front,-54,218,4,74,c,.1);
        for(let i=0;i<7;i++){
          const z=-54+i*10.5;
          line([-109,front+4,z],[109,front+4,z],c);
          for(let x=-98+(i%2)*13;x<109;x+=26)line([x,front+4,z],[x,front+4,z+10.5],c);
        }
        for(const x of [-55,53]){
          const y=front+8+38*t;
          for(const radius of [31,28,4])face(circle(x,y,-17,radius),ink,.19,1.5);
          for(const p of circle(x,y,-17,28,12))line([x,y,-17],p,ink,1.36);
        }
      }
      break;
    }
    case 'hex':{
      // Suspended open-centred pendants. The diffuser drops away from the
      // lower lip and the scarlet inner liner slides out of the white cage.
      const ring=(x,y,z,r,h,c)=>{
        const edge=(i,d,u)=>[x+Math.cos(i*tau/6)*d,y+Math.sin(i*tau/6)*d,z+u];
        for(let i=0;i<6;i++){
          face([edge(i,r,0),edge(i+1,r,0),edge(i+1,r,h),edge(i,r,h)],c,.54);
          face([edge(i,r,0),edge(i+1,r,0),edge(i+1,r-4,0),edge(i,r-4,0)],c,.7);
        }
      };
      for(const [x,y,h,r] of [[69,-42,29,46],[-47,18,-9,67]]){
        for(const i of [0,2,4]){
          const a=x+(r-3)*Math.cos(i*tau/6),b=y+(r-3)*Math.sin(i*tau/6);
          line([a,b,h+18],[a,b,92]);
          wire([a,b,h],[a,b,h-56*t]);
        }
        ring(x,y,h,r,18,ink);ring(x,y,h+2-30*t,r-3,15,'#fa6237');ring(x,y,h-1-53*t,r-1,2,brass);
      }
      break;
    }
    case 'wave':{
      box(-110,-66,40+t*28,220,132,3,ink,.03);
      for(let i=0;i<7;i++){
        const y=i*19-56,c=i%2?brass:blue;
        const crest=x=>Math.cos(x*.033+i*.27)*12-9-(i%2)*21*t;
        for(const x of [-82,75])line([x,y,40+t*28],[x,y,crest(x)+15],ink,.88);
        const top=trace(39,j=>{const x=j*6-114;return [x,y,crest(x)+17]});
        face([...top,...top.map(([x,y,z])=>[x,y,z-17]).reverse()],c,.53,1.38);
      }
      break;
    }
    case 'service':{
      // Uxbridge: two counter heights, an inset white panel and a glazed case.
      const front=24+42*t,glassY=9+23*t;
      box(-112,-27,-60,224,51,58,ink,.12);
      for(const [x,w,h] of [[-112,48,67],[-64,44,62],[-20,36,90],[16,96,57]]){
        box(x,front,-60,w,4,h,x===-64?ink:'#91ac9f',x===-64?.61:.14);
        if(x!==-64)for(let z=-49;z<h-62;z+=11)line([x,front+4,z],[x+w,front+4,z]);
        const lid=h-60+25*t;
        box(x-1,-27,lid,w+2,56,5,ink,.42);
        wire([x,24,-60],[x,front,-60]);wire([x,front-4,h-60],[x,front-4,lid]);
      }
      const base=11+51*t;
      box(-92,glassY,base,72,2,33,glass,.23);
      for(const x of [-92,-22])box(x,glassY-24,base,2,24,33,glass,.18);
      box(-92,glassY-24,base+33,72,26,2,glass,.23);
      box(52,0,3+25*t,31,13,3,brass,.26);
      box(64,4,6+25*t,5,5,13);box(53,4,17+25*t,27,3,17);
      break;
    }
    case 'orange':{
      const faceY=27+51*t;
      const amber='#ff9954';
      box(-114,-31,-44,228,56,68,ink,.11);
      for(let i=0;i<6;i++)box(-112+38*i,faceY,-43,36,3,62,amber,.48);
      box(-118,-34,25+33*t,236,65,5,ink,.28);
      for(const x of [-114,114]){
        wire([x,25,-44],[x,faceY,-44]);
        wire([x,25,24],[x,25,25+33*t]);
        line([x,faceY+7,-43],[x,faceY+7,21],ink,3);
      }
      line([-114,faceY+7,21],[114,faceY+7,21],ink,3);
      frame(-61,-36-20*t,28,122,42,3,glass);
      break;
    }
    case 'return':{
      // The bar turns back at one end. The tiled faces meet on a chamfer.
      const edge=[[-103,36],[51,36],[91,2],[91,-85]];
      const inside=[[49,-85],[49,-8],[-103,-8]];
      const z=18+50*t;
      face([...edge,...inside].map(([x,y])=>[x,y,z+7]),ink,.33,1.7);
      for(let j=0;j<3;j++){
        const [x,y]=edge[j], [a,b]=edge[j+1],dx=a-x,dy=b-y;
        const length=Math.hypot(dx,dy), n=[10,3,6][j];
        const pt=(u,h,d=0)=>[x+u*dx-dy*d/length,y+u*dy+dx*d/length,h];
        const panel=(lo,hi,d,color,opacity)=>face([pt(0,lo,d),pt(1,lo,d),pt(1,hi,d),pt(0,hi,d)],color,opacity);
        panel(z,z+7,1,ink,.46);panel(-56,18,-3,glass,.08);
        const out=1+t*31;
        surface=1;
        panel(-56,18,out,'#102427',.75);
        surface=2;
        // Staggered triangular grout lines with small, scattered brass tips.
        for(let row=0;row<6;row++){
          const h=-56+row*74/6,top=h+74/6;
          if(row)line(pt(0,h,out),pt(1,h,out),'#cabd99',.54);
          for(let k=0;k<n;k++){
            const l=k/n,r=(k+1)/n,c=(l+r)/2;
            const [base,tip]=row%2?[top,h]:[h,top];
            face([pt(l,base,out),pt(c,tip,out),pt(r,base,out)],'#cabd99',0,.52,false);
            const accent=(3*k+row*row+2*row+j)%7;
            if(accent<2){
              const center=accent?c:l;
              if(center>0)face([pt(center-.31/n,base,out+1),pt(center+.31/n,base,out+1),
                pt(center,base+.61*(tip-base),out+1)],brass,.93,.55);
            }
          }
        }
        line(pt(0,18,out),pt(1,18,out),blue,1.8);
        surface=0;
        wire(pt(0,18,-3),pt(0,z,0));wire(pt(0,-54,-3),pt(0,-54,out));
      }
      break;
    }
    case 'pendant':{
      // Four pairs of brass arms with a small exposed bulb at each tip.
      const rod=(a,b,width)=>line(a,b,brass,width);
      box(-10,-10,78,20,20,5,brass);
      rod([0,0,78],[0,0,6],3);
      for(let i=0;i<4;i++){
        const dir=.2+i*Math.PI/4, lift=(i-1.5)*(5+t*19);
        const point=(r,s)=>[Math.cos(dir)*r*s,Math.sin(dir)*r*s,lift+r*s*(i%2?.15:-.16)];
        for(const s of [-1,1]){
          const len=i%2?82:98;
          rod([0,0,lift],point(len,s),3);
          rod(point(len-13,s),point(len,s),6);
          const [x,y,z]=point(len+8+18*t,s);
          wire(point(len,s),point(len+9+18*t,s));
          for(const radius of [9,6,3])face(circle(x,y,z,radius,18),ink,.32,1.6);
        }
      }
      wire([0,0,-42],[0,0,41]);box(-6,-6,-10,12,12,20,brass,.4);
      break;
    }
    case 'header':
    case 'facade':{
      const front=model==='facade';
      box(-110,-20-46*t,28,220,44,26,front?ink:'#f57458',front?.21:.36);
      box(-113,25+44*t,25,226,5,32,front?brass:'#fa4c34',front?.33:.71);
      guide(105,32,-7-36*t,25+44*t);
      if(front){
        for(let i=-3;i<=3;i++)box(i*36,-3,-74,3,6,100);
        for(let i=-3;i<3;i++)box(i*36+3,0,-71,33,2,91,glass,.17);
        box(-114,8,-77,228,35,3);
      }else{
        box(-111,-26,-74,222,67,38,ink);
        box(-114,-28,-35,228,72,4,brass);
        box(-110,15,-31,220,3,36,glass);
        for(let i=-1;i<=1;i++)box(-106,i*14,17-t*16,212,2,2,ink,.95);
      }
      break;
    }
    case 'panels':{
        const base=-19-t*44, depth=26+t*42;
        guide(96,56,base,depth);
        for(let i=0;i<=6;i++)box(-98+i*32,base,-56,4,13,112,ink,.17);
        for(const z of [-56,50])box(-98,base+13,z,196,5,6,brass,.28);
        for(let i=0;i<3;i++){
          const x=-94+i*64;
          box(x,depth,-55,60,3,110,glass,.28);
          // Circular medallions on the light blue panels.
          for(let j=0;j<12;j++){
            const a=j*tau/12;
            face(circle(x+30+13*Math.cos(a),depth+4,10+13*Math.sin(a),5,9),brass,.23);
          }
          face(circle(x+30,depth+4,10,8),brass,.3);
        }
      break;
    }
    case 'island':{
      const lamp=3+t*36,slab=lamp+6+t*42;
      box(-97,-32,-65,194,64,7,ink);
      for(let i=0;i<4;i++)box(-98+i*49,-34,-58,48,68,61,ink,.14);
      for(const x of [-96,96])for(const y of [-31,31])wire([x,y,3],[x,y,slab]);
      box(-104,-38,lamp,208,76,5,brass,.28);
      for(let i=0;i<11;i++)line([-95+19*i,-33,lamp+5],[-95+19*i,33,lamp+5],brass,1.8);
      box(-106,-40,slab,212,84,7,ink,.35);
      box(0,-28,slab+7,50,49,1,glass,.29);
      for(const x of [-70,-33,60]){
        const vein=trace(13,i=>[x+i*3+5*Math.sin(i*1.9+x),-40+7*i,slab+7]);
        face(vein,brass,0,1.4,false);
      }
      break;
    }
    case 'gable':{
      const lift=t*47;
      for(const x of [-85,85]){
        box(x-4,-34,-77,8,68,78,ink,.18);
        for(const y of [-31,31])wire([x,y,1],[x,y,lift+4]);
      }
      box(-93,-38,-6,186,76,8,ink);
      for(const y of [-32,0,32]){
        const a=[-92,y,lift+3],b=[0,y,lift+55],c=[92,y,lift+3];
        face([a,b,c],brass,.08,2.6);
        for(const x of [-42,0,42]){
          line([x,y,lift+3],[x,y,lift+55-Math.abs(x)*.56],brass,2.2);
        }
      }
      for(const side of [-1,1]){
        const y=lift+58+t*22,x=side*(102+17*t);
        face([[0,-40,y],[0,40,y],[x,40,y-58],[x,-40,y-58]],ink,.27);
        for(let j=1;j<5;j++)line([0,j*16-40,y],[x,j*16-40,y-58],ink);
      }
      break;
    }
    case 'addition':{
      box(-102,-58,-65,204,7,131,ink,.12);
      for(const x of [-94,-43,43,94])box(x-3,44,-65,6,7,80,brass,.32);
      box(-101,43,15,202,9,9,brass);
      const h=26+t*26;
      for(let x=-96;x<98;x+=24){
        face([[x,-51,h+32],[x,58,h-3],[x,58,h+5],[x,-51,h+40]],brass,.4,1.5);
      }
      const z=h+8+31*t;
      face([[-105,-54,z+33],[105,-54,z+33],[105,60,z-3],[-105,60,z-3]],ink,.25);
      for(const x of [-94,94])wire([x,48,24],[x,48,z]);
      break;
    }
    case 'stair':{
      // Maine's railing follows a straight run. Each iron panel has opposing
      // scrolls between a lower diamond and a sloping top rail.
      const rise=16,step=36,rail=27*t, lift=15*t;
      const baluster=(x,z,i)=>{
        const y=34+t*(i%2?4:-4);
        const pt=(u,v)=>[x+u,y,z+v+lift];
        wire([x,34,z],pt(0,0));wire(pt(0,68),[x,34,z+68+rail]);
        for(const dir of [-1,1]){
          const v=34+dir*25;
          line(pt(0,v+dir*6),pt(0,v+dir*10),ink,1.9);
          face([pt(0,v-7),pt(6,v),pt(0,v+7),pt(-6,v)],brass,.21,1.55);
          for(const side of [-1,1]){
            const curl=trace(27,j=>{
              const a=j*.249, r=8-j*.24;
              return pt(side*(6-r*.72*Math.cos(a)),34+dir*(5+r*.84*Math.sin(a)));
            });
            face([pt(0,v-dir*6),pt(side*8,34+dir*13),...curl],ink,0,1.65,false);
            line(pt(side*5,v-dir*4),pt(side*2,v+dir*4),ink,1.3);
          }
        }
        face(trace(16,j=>pt(3.2*Math.cos(j*tau/16),34+3.2*Math.sin(j*tau/16))),brass,.5,1.6);
      };
      for(let i=0;i<5;i++){
        const x=i*step-90,z=-72+i*rise;
        box(x,-38,z-13,step,80,13,ink,.16);
        box(x-2,-39,z,step+3,82,3,brass,.36);
        surface=1;
        baluster(x+15,z+3,i);
        surface=0;
      }
      box(-100,30,-75,9,9,80,ink,.34);
      for(const y of [32,38])line([-101,y,-7+rail],[94,y,79+rail],brass,3.2);
      line([-92,34,-64+lift],[87,34,16+lift],ink,2);
      break;
    }
    case 'kitchen':{
      for(let i=0;i<4;i++){
        const x=-103+52*i;
        box(x,-23,-68,50,49,54,ink,.14);
        box(x,-23,25+t*28,50,31,47,ink,.16);
        for(const [z,y,h] of [[-68,26,54],[25+t*28,8,47]]){
          const front=y+2+t*37;
          box(x,front,z,50,3,h,brass,.23);
          line([x+36,front+3,z+11],[x+36,front+3,z+24],ink,2);
          wire([x,y,z],[x,front,z]);
        }
      }
      const cap=-14+t*19;
      box(-107,-24,cap,214,55,5,glass,.32);
      box(-43,-10,cap+5,44,30,1,ink,.18);
      face(trace(32,i=>[-20,-16+Math.sin(i*.122)*10+(1-Math.cos(i*.10))*7,
        cap+6+Math.min(i*2,24)+Math.sin(i*.157)*7]),ink,0,2.5,false);
      break;
    }
    case 'window':{
      const back=-32-60*t, trim=26+44*t;
      guide(85,54,back,trim);
      frame(-95,back,-64,190,128,10,brass);
      for(const x of [-85,80])box(x,-31,-54,5,58,108,ink);
      box(-85,-31,50,170,58,4,ink);
      box(-93,-31,-57-17*t,186,69,6,ink,.34);
      frame(-80,-18,-50,160,100,6);
      for(const x of [-74,2]){
        box(x,-12,-44,72,3,88,glass,.23);
        line([x+17,-8,6],[x+40,-8,29],glass,1.5);
      }
      box(-3,-12,-44,6,5,88,ink);
      frame(-89,trim,-59,178,118,9,ink);
      break;
    }
    case 'facet':{
      const oct=(w,d,z)=>[[-w,-d+23],[-w+23,-d],[w-23,-d],[w,-d+23],[w,d-23],[w-23,d],[-w+23,d],[-w,d-23]].map(([x,y])=>[x,y,z]);
      let prev;
      for(const [w,d,z,c] of [[126,77,27+32*t,ink],[110,69,12,blue],[93,52,5-36*t,ink],[82,43,-3-53*t,blue]]){
        const rim=oct(w,d,z);
        face(rim,c,.15,1.85);face(oct(w,d,z-6),c,.06,1);
        rim.forEach((p,i)=>{if(prev)wire(prev[i],p);line(p,[p[0],p[1],z-6],c,1.4)});
        prev=oct(w,d,z-6);
      }
      break;
    }
  }
  return faces;
}

export function drawing(canvas){
  const ctx=canvas.getContext('2d');
  let type,extent=0,angle=.5,phase=.5;
  let displayWidth=0;
  new ResizeObserver(([entry])=>{displayWidth=entry.contentRect.width}).observe(canvas);
  // A moving reflection brings the cut faces forward while the construction
  // lines stay fine. Use the same projected geometry for print and touch.
  function material(color){
    const u=74+phase*330;
    const g=ctx.createLinearGradient(u-288,355,u+302,29);
    g.addColorStop(0,color);g.addColorStop(.25,color);
    g.addColorStop(.43,'#fff6dc');g.addColorStop(.54,color);
    g.addColorStop(.78,color);g.addColorStop(1,'#ffd9ae');
    return g;
  }
  function project(){
    const width=560,height=380;
    const dpr=Math.max(1.5,Math.min((devicePixelRatio||1)*(displayWidth||canvas.clientWidth)/width,2.8));
    if(canvas.width!==Math.round(width*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.lineJoin='round';ctx.lineCap='round';
    const co=Math.cos(angle),si=Math.sin(angle),tilt=type==='hex'?-.48:type==='facet'?.52:.38;
    const flat=([x,y,z])=>[x*co+y*si,(-x*si+y*co)*tilt-z*Math.sqrt(1-tilt*tilt),-x*si+y*co+z*tilt];
    const items=layers(type,extent), tints=new Map();
    let w=1,h=1;
    for(const f of items){
      f.points=f.points.map(flat);
      f.depth=f.points.reduce((d,p)=>d+p[2],0)/f.points.length;
      for(const p of f.points){w=Math.max(w,Math.abs(p[0]));h=Math.max(h,Math.abs(p[1]))}
    }
    const scale=Math.min(246/w,163/h,2.15);
    const pos=([x,y])=>[280+x*scale,188+y*scale];
    ctx.save();
    ctx.translate(280,190);ctx.scale(1.47,1);
    const wash=ctx.createRadialGradient(0,0,12,0,0,189);
    wash.addColorStop(0,'#08180dd9');wash.addColorStop(.58,'#101e1787');wash.addColorStop(1,'#102a1200');
    ctx.fillStyle=wash;ctx.fillRect(-190,-190,380,380);ctx.restore();
    // Fine work at the front must stay visible over the larger face
    // behind it, even when its centre falls behind that face's centre.
    for(const f of items.sort((a,b)=>a.surface-b.surface || a.depth-b.depth)){
      const [p,...rest]=f.points;
      ctx.beginPath();ctx.moveTo(...pos(p));
      for(const q of rest)ctx.lineTo(...pos(q));
      if(f.closed)ctx.closePath();
      if(f.alpha){
        ctx.globalAlpha=.57;ctx.fillStyle='#142820';ctx.fill();
        if(!tints.has(f.color))tints.set(f.color,material(f.color));
        ctx.fillStyle=tints.get(f.color);
        ctx.globalAlpha=Math.min(.94,f.alpha*1.29);ctx.fill();
      }
      ctx.strokeStyle=f.color;ctx.lineWidth=f.weight*1.16;
      ctx.globalAlpha=f.guide?.66:.91;
      if(f.guide)ctx.setLineDash([5,6]);
      ctx.stroke();
      if(f.guide)ctx.setLineDash([]);
    }
    ctx.globalAlpha=1;
  }
  return {pose(model,t,amount){
    type=model;extent=amount;phase=t;
    const base=type==='return'?-.51:type==='stair'?.17:.36;
    const direction=['tile','panels','addition','glass','wave','bench'].includes(type)?-1:1;
    angle=base+.23*extent+direction*(type==='stair'?.26:.56)*(t-.46);
    project();
  }};
}
