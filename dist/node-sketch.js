// Small, diagrammatic axonometrics, projected from material layers in three
// dimensions. Dimensions are illustrative. No textures or WebGL context needed.
const ink='#fff3d3', brass='#ffbf82', moss='#bcdb9d', glass='#bdece1', blue='#92caff';
const tau=Math.PI*2;
const trace=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const circle=(x,y,z,r,n=32,angle=0)=>trace(n,i=>[x+r*Math.cos(i*tau/n+angle),y,z+r*Math.sin(i*tau/n+angle)]);

function layers(model,t){
  const faces=[];
  const face=(points,color=ink,alpha=.12,weight=1.1,closed=true,guide=false)=>{
    faces.push({points,color,alpha,weight,closed,guide});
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
    case 'light':{
      const garden=model==='plant',w=garden?136:180,h=garden?103:86;
      const back=-9-t*94,center=-4,edge=6+t*79;
      guide(w/2,h/2,back,edge);
      box(-w/2,back,-h/2,w,5,h,ink,.11);
      if(garden){
        for(let i=0;i<18;i++)box(-65+i*7.4,back+5,-h/2,4.4,3,h,brass,.25);
      }else{
        for(let i=0;i<11;i++)for(let j=0;j<5;j++)
          face(circle(-78+i*15.5,back+7,j*16-32,1.55,7),brass,.88,.85);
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
        for(let i=0;i<6;i++)line([-45+i*17,edge+2,-20],[-19+i*17,edge+2,20],glass,.86);
      }
      break;
    }
    case 'booth':
    case 'bench':{
      const pair=model==='booth';
      if(pair){
        for(const x of [-122,68])bench(54,x,-25,-57,brass);
        box(-3,-4,-54,6,6,46);box(-50,-27,-6+23*t,100,54,6,brass,.45);
        wire([0,0,-8],[0,0,18]);
        for(const x of [-123,116])box(x,-26,-43,8,45,64,brass);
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
    case 'wheel':
    case 'glass':
    case 'partition':{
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
        const wheel=model==='wheel',c=wheel?brass:glass;
        box(-109,front,-54,218,4,74,c,.1);
        for(let i=0;i<7;i++){
          const z=-54+i*10.5;
          line([-109,front+4,z],[109,front+4,z],c);
          for(let x=-98+(i%2)*13;x<109;x+=26)line([x,front+4,z],[x,front+4,z+10.5],c);
        }
        if(wheel)for(const x of [-64,64]){
          const y=front+8+38*t;
          for(const radius of [31,28,4])face(circle(x,y,-17,radius),ink,.19,1.5);
          for(const p of circle(x,y,-17,28,12))line([x,y,-17],p,ink,1.36);
        }
      }
      break;
    }
    case 'hex':{
      box(-117,-44*t,-52,234,5,112,ink,.09);
      box(-117,8,-61,234,54,22,ink);
      for(let i=-2;i<=2;i++)for(let j=0;j<2;j++){
        const x=i*36,y=9+t*(i%2===0?64:26),z=j*42-19+Math.abs(i%2)*21;
        const c=(i+j)%3===0?brass:ink;
        for(const r of [24,19])face(circle(x,y,z,r,6),c,.12,1.55);
        if(!j)wire([x,-43*t,z],[x,y,z]);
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
    case 'wall':
    case 'paint':{
      box(-112,-8-64*t,-49,224,6,104,ink,.13);
      for(let i=0;i<6;i++){
        const x=-112+i*37.5,y=t*(i%2?25:12);
        box(x,y,-49,36,3,104,model==='wall'?brass:moss,.32);
        line([x,y+4,-16],[x+36,y+4,20],ink,1);
      }
      box(-109,9+45*t,-55,218,23,16,brass);
      box(-95,21+20*t,68,190,3,3);
      for(let i=-2;i<=2;i++){
        box(39*i,18+20*t,59,6,8,9,brass);
        wire([39*i,19+20*t,58],[39*i+22,6,6]);
      }
      guide(112,49,-64*t,24*t);
      break;
    }
    case 'header':
    case 'facade':{
      const front=model==='facade';
      box(-110,-20-46*t,28,220,44,26,ink,.21);
      box(-113,25+44*t,25,226,5,32,brass,.33);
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

export function drawing(canvas,motion){
  const ctx=canvas.getContext('2d');
  let type,frame=0,extent=0,angle=.5;
  function project(){
    const width=560,height=380;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==width*dpr){canvas.width=width*dpr;canvas.height=height*dpr}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.lineJoin='round';ctx.lineCap='round';
    const co=Math.cos(angle),si=Math.sin(angle),tilt=type==='facet'?.52:.38;
    const flat=([x,y,z])=>[x*co+y*si,(-x*si+y*co)*tilt-z*Math.sqrt(1-tilt*tilt),-x*si+y*co+z*tilt];
    const items=layers(type,extent);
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
    for(const f of items.sort((a,b)=>a.depth-b.depth)){
      const [p,...rest]=f.points;
      ctx.beginPath();ctx.moveTo(...pos(p));
      for(const q of rest)ctx.lineTo(...pos(q));
      if(f.closed)ctx.closePath();
      if(f.alpha){
        ctx.globalAlpha=.36;ctx.fillStyle='#142820';ctx.fill();
        ctx.fillStyle=f.color;ctx.globalAlpha=f.alpha;ctx.fill();
      }
      ctx.strokeStyle=f.color;ctx.lineWidth=f.weight*1.16;
      ctx.globalAlpha=f.guide?.66:.91;
      if(f.guide)ctx.setLineDash([5,6]);
      ctx.stroke();
      if(f.guide)ctx.setLineDash([]);
    }
    ctx.globalAlpha=1;
  }
  const stop=()=>cancelAnimationFrame(frame);
  function set(exploded){
    stop();
    const a=angle,b=extent,end=Number(exploded),start=performance.now();
    const run=now=>{
      const p=motion.matches?Math.max(0,Math.min(1,(now-start)/1140)):1;
      const progress=p*p*(3-2*p);
      extent=b+(end-b)*progress;
      angle=a+(.39+.29*end-a)*progress;
      project();
      if(p<1)frame=requestAnimationFrame(run);
    };
    run(start);
  }
  return {stop,set,show(model,open){type=model;angle=.19;extent=0;set(open)}};
}
