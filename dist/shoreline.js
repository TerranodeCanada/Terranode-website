// The etching's 2060 × 763 plate is also our coordinate system. Leave the
// shoreline, rocks, legs and wings in print. Paint four small regions.
const W = 2060, H = 763;
const {sin, cos, PI} = Math;
const tau = 2 * PI;

function surface(w, h, scale, alpha = true) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d', {alpha});
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(canvas.width / w, canvas.height / h);
  return ctx;
}

function region(x, y, w, h, scale, alpha = false) {
  const ctx = surface(w,h,scale,alpha);
  Object.assign(ctx.canvas.style, {
    left:x/W*100+'%', top:y/H*100+'%', width:w/W*100+'%', height:h/H*100+'%'
  });
  ctx.translate(-x,-y);
  return ctx;
}

// Cut each rigid component once along a line of feathers or a branch fork.
// A narrow overlap hides the joint as the two parts turn independently.
function cut(image, x, y, w, h, outline) {
  const ctx = surface(w,h,1);
  ctx.translate(-x,-y);
  ctx.clip(new Path2D(outline));
  ctx.drawImage(image,0,0,W,H);
  return target => target.drawImage(ctx.canvas,x,y);
}

// Orthographic projection of a joint with in-plane rotation and yaw.
// A child pivot travels with its parent. Restore the parent after drawing.
function joint(ctx,x,y,rotation,yaw,draw) {
  const c=cos(rotation), s=sin(rotation), k=cos(yaw);
  ctx.save();
  ctx.translate(x,y);
  ctx.transform(c*k,s*k,-s,c,0,0);
  ctx.translate(-x,-y);
  draw(ctx);
  ctx.restore();
}

function pine(image, scale) {
  const ctx = region(0,0,528,426,scale);
  const top = 'M0 0H528V214H300L189 176L168 199L124 185H0Z';
  const branch = 'M180 382L197 345L210 336L187 331L205 301L240 293L315 292L396 325V421L220 419L176 403Z';
  const crown = cut(image,0,0,528,220,top);
  const bough = cut(image,166,280,236,146,branch);
  const underlay = surface(528,426,scale,false);
  underlay.drawImage(image,0,0,W,H);
  underlay.fill(new Path2D('M0 0H528V214H300L189 176L170 195L124 181H0Z'));
  underlay.fill(new Path2D('M181 380L197 345L210 336L187 331L205 301L240 293L315 292L396 325V421L220 419L178 400Z'));
  // Anchor the tall pine at the fork and let the younger pine follow
  // the same gust, a little later and with a different spring rate.
  function wind(t) {
    return .61*sin(t*.82)+.27*sin(t*1.26)+.12*sin(t*1.94);
  }
  function draw(t) {
    ctx.drawImage(underlay.canvas,0,0,528,426);
    joint(ctx,156,191,.026*wind(t),.047*sin(t*.78),crown);
    joint(ctx,185,390,.032*wind(t-.58)+.006*sin(t*2.11),.065*sin(t*.82-.4),bough);
  }
  return {canvas:ctx.canvas,draw};
}

function ease(value) {
  const u=Math.max(0,Math.min(1,value));
  return u*u*(3-2*u);
}

function heron(image, scale) {
  const ctx=region(1620,64,360,202,scale);
  const crest='M1630 80H1970V226L1924 218L1881 179Q1841 157 1819 172H1630Z';
  const collar='M1745 173H1820L1862 153L1877 185L1852 235L1811 237Q1782 230 1752 244H1745Z';
  const skull=cut(image,1628,78,346,151,crest);
  const neck=cut(image,1740,150,141,100,collar);
  const underlay=surface(360,202,scale,false);
  underlay.translate(-1620,-64);
  underlay.drawImage(image,0,0,W,H);
  // The stationary breast continues under the moving collar by eight units.
  underlay.fill(new Path2D('M1630 80H1970V226L1924 218L1880 181L1852 235L1811 230Q1782 222 1752 236H1745V181H1630Z'));

  // Two glances of different duration, separated by long, watchful rests.
  // The neck moves first. The beak follows, then rises ahead of the neck.
  function glance(t) {
    const s=t%22;
    return ease(s/2.6)-ease((s-4.2)/3.4)
      +.48*(ease((s-12)/2.3)-ease((s-15.5)/2.5));
  }
  function draw(t) {
    const look=glance(t), pitch=.065*glance(t+.24)+.009*sin(1.26*t);
    const blink=Math.max(0,1-Math.abs((t+3.2)%7.7-3.85)/.115);
    ctx.drawImage(underlay.canvas,1620,64,360,202);
    joint(ctx,1783,235,pitch,0,()=>{
      neck(ctx);
      joint(ctx,1846,171,-pitch-.211*look+.018*sin(t*.85),.13*sin(.58*t),()=>{
        skull(ctx);
        if (blink) {
          ctx.beginPath();
          ctx.ellipse(1790,136,5,4.8*blink,0,0,tau);
          ctx.fillStyle='#946f3d';
          ctx.fill();
          ctx.fillStyle='#2a1e11';
          ctx.fillRect(1785,136,10,1.2);
        }
      });
    });
  }
  return {canvas:ctx.canvas,draw};
}

// Wind catches only short sections of a wave. The nearest rings widen
// and the skimming angle of the water compresses the far edge.
function water(scale) {
  const ctx=region(372,635,1196,115,scale,true);
  const fine = scale>.75;
  ctx.canvas.style.mixBlendMode='screen';
  ctx.lineCap='round';
  ctx.strokeStyle='#ffdc8e';
  function ring(x,y,age) {
    if (age<0 || age>=6) return;
    const radius=6+age*20;
    const height=radius*(y-570)/890;
    ctx.globalAlpha=.45*ease(age/.8)*(1-ease((age-1.2)/4.8));
    ctx.lineWidth=fine ? 1.55 : 3.2;
    ctx.beginPath();
    ctx.ellipse(x,y,radius,height,0,.26,2.8);
    ctx.moveTo(x+cos(3.85)*radius,y+sin(3.85)*height);
    ctx.ellipse(x,y,radius,height,0,3.85,5.95);
    ctx.stroke();
  }
  function draw(t) {
    ctx.clearRect(372,635,1196,115);
    for (const delay of [0,1.04,2.2]) {
      ring(700,696,(t+1.3)%11.5-delay);
      ring(1178,712,(t+7)%14-delay);
    }
    // Reflections of trees, and a broken shaft of light beneath the sky disc.
    for (let i=0;i<76;i++) {
      const phase=t*(.8+.34*cos(7*i))+i*1.51;
      const lit=i<25;
      const y=641+i*37%83+2*sin(phase);
      const x=(lit?1424+sin(i*17)*(.6*y-354):425+i*113%1000)+10*sin(phase*.7);
      const length=(lit?28:18)*(1+.72*cos(phase));
      ctx.globalAlpha=(lit ? .39 : .23)*(.5+.5*sin(phase+i));
      ctx.lineWidth=(fine?1.5:2.7)*(lit ? 1.18 : 1);
      ctx.beginPath();
      ctx.moveTo(x-length*.5,y);
      ctx.quadraticCurveTo(x,y+1.6*sin(phase),x+length*.5,y);
      ctx.stroke();
    }
  }
  return {canvas:ctx.canvas,draw};
}

// A bald eagle crosses the near bank once, brakes above the tallest spruce,
// then settles. The body pitches about the feet while the head stays level.
function eagle(scale) {
  const ctx=region(90,310,1020,306,scale,true);
  ctx.canvas.className='flight';
  const ink='#32271f', gilt='#d8b275', quill='#715a3f', white='#fff3d4';
  const {abs, min}=Math;
  ctx.lineJoin='round';
  ctx.lineCap='round';
  function shape(path,paint,edge=ink,width=.85) {
    const p=new Path2D(path);
    if(paint) { ctx.fillStyle=paint; ctx.fill(p); }
    ctx.strokeStyle=edge; ctx.lineWidth=width; ctx.stroke(p);
  }
  function line(a,b,paint,width) {
    ctx.beginPath();
    ctx.moveTo(...a); ctx.lineTo(...b);
    ctx.lineWidth=width; ctx.strokeStyle=paint; ctx.stroke();
  }
  // The shoulder, wrist and outer primaries have different phases. Project
  // the span onto the horizon, foreshorten the far wing, then fold both back.
  function wing(side, bank, beat, lift, brake, fold) {
    const near=side===1;
    const reach=near?1:.84;
    const dihedral=.17+bank*side+lift*(.74*sin(beat)+.12)+brake*.98;
    const wrist=dihedral-.27*lift*cos(beat)+.14;
    const along=near?-.68:.7;
    const joint=(p,length,sweep,angle)=>{
      const span=length*reach;
      return [
        p[0]+span*((along*cos(angle)+sweep)*(1-fold)-fold*.34),
        p[1]+span*((-sin(angle)+.18*side*cos(angle))*(1-fold)+fold*.13)
      ];
    };
    const base=[5,-3], elbow=joint(base,17,-.27,dihedral);
    const knuckle=joint(elbow,20,.27,wrist);
    const end=joint(knuckle,13,-.1,wrist-.12);
    const down=(p,d)=>[p[0]-d*(1-fold),p[1]+d*(.57-.08*side)*(1-fold)+4*fold];
    const outline=[base,elbow,knuckle,end,down(end,11),down(knuckle,20),down(elbow,19),[-11,2]];
    const edge=near?gilt:'#b59361';
    shape('M'+outline.join('L')+'Z',near?'#45362a':ink,edge,.92);
    for(let k=6;k>=0;k--) {
      // Split the outer fan into seven tapering primaries.
      const u=k/6, fan=(u-.43)*(1-fold);
      const a=down(knuckle,18*u);
      const tip=joint(a,29-14*abs(fan),-.26-.68*fan,wrist-.18-.53*fan);
      const b=down(a,4.8);
      shape('M'+a+'Q'+end+' '+tip+'Q'+b+' '+a,near?ink:'#251d17',edge,.58);
    }
    for(let k=1;k<9;k++) {
      const u=k/9;
      const a=elbow.map((v,i)=>v+(knuckle[i]-v)*u);
      line(down(a,5),down(a,19),quill,.8);
    }
    line(elbow,knuckle,gilt,1.04);
  }
  let settled=false;
  function draw(t) {
    if(settled || t<=0)return;
    ctx.clearRect(90,310,1020,306);
    const s=min(1,t/7.45);
    const travel=1-(1-s)**1.29;
    const brake=ease((t-5.94)/1.12);
    const land=ease((t-7.02)/.47);
    const fold=ease((t-7.06)/.98);
    const pitch=-.94*brake+.19*land-.055*sin(t*1.5);
    const beat=t*10.8;
    const lift=.72*(1-ease((t-1.19)/.75))+.28*(ease((t-3.7)/.24)-ease((t-4.26)/.33))
      +.81*(ease((t-5.72)/.52)-ease((t-6.85)/.37));
    const bank=-.22+.49*sin(1.28*t+.1);
    const size=(1.31-.64*travel)*(scale<1 ? 1.3 : 1);
    const x=201+790*travel;
    const y=436+96*ease(travel)-14*brake+9*land+4*sin(t*1.74)*(1-brake)+1.75*lift*sin(beat-.8);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size,size);
    ctx.globalAlpha=ease(t/.7);
    wing(-1,bank,beat,lift,brake,fold);
    for(const foot of [-3,2]) {
      const a=[foot,3], b=[foot-4+7*brake,4+10*brake];
      line(a,b,'#b07429',2.1);
      line(b,[b[0]+4,b[1]+.7],'#ecb053',1.5);
    }
    ctx.save();
    ctx.rotate(pitch);
    const fan=6+4*brake;
    shape(`M-10 -3L-28 ${-fan}Q-32 0 -28 ${fan}L-9 3Z`,white);
    for(const d of [-1,0,1])line([-14,0],[-28,fan*d*.61],quill,.65);
    shape('M-20 -2Q-3 -10 13 -5Q19 0 10 6Q-2 10 -20 3Z',ink,gilt);
    shape('M-15 1Q-4 -8 8 -5Q8 4 -15 4Z','#483428',quill);
    ctx.translate(13,-2);
    ctx.rotate(-pitch*.9+.12*sin(t*2)*(1-brake));
    shape('M-6 -3Q3 -11 9 -4L9 0Q6 3 -2 6L0 3L-5 5L-3 1L-7 1Z',white);
    shape('M7 -4Q15 -4 13 2L11 0L6 0Z','#f5b949');
    line([3.2,-3.5],[5.4,-3.1],ink,1.8);
    ctx.restore();
    if(fold<1) {
      ctx.globalAlpha*=1-ease((fold-.83)/.17);
      wing(1,bank,beat,lift,brake,fold);
    }
    ctx.restore();
    settled=t>=8.08;
  }
  return {canvas:ctx.canvas,draw};
}

export async function mount(shore, still) {
  const plate=shore.querySelector('.etching');
  const image=plate.querySelector('img');
  const toggle=shore.closest('.invite').querySelector('.shore-switch');
  await image.decode();
  let layers=[], frame=0, last=0, time=0, visible=false, enabled=true;
  const preference='terranode.shoreMotion';
  try { enabled=localStorage.getItem(preference)!=='off'; } catch {}
  // Wait until the flight path enters the viewport. A slow scroll past the
  // heading must not spend the entire flight on an unseen part of the sky.
  let arrival=Infinity;
  const draw=()=>{ for(const layer of layers)layer.draw(layer.flight ? time-arrival : time); };
  function prepare() {
    const scale=image.currentSrc.includes('shore-small') ? .55 : 1;
    const next=[pine(image,scale),heron(image,scale),water(scale),eagle(scale)];
    next[3].flight=true;
    for (const layer of layers) layer.canvas.remove();
    layers=next;
    draw();
    plate.append(...layers.slice(0,3).map(layer=>layer.canvas));
    shore.append(layers[3].canvas);
  }
  function tick(now) {
    if (!last) last=now;
    const elapsed=now-last;
    if (elapsed>=1000/30-1) {
      time+=Math.min(.08,elapsed/1000);
      last=now;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function update() {
    toggle.hidden=still.matches;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title=enabled?'Pause the shoreline':'Animate the shoreline';
    const run=enabled && visible && !still.matches && !document.hidden;
    if (run && !frame) {
      if (!layers.length) prepare();
      frame=requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame=last=0;
    }
  }
  toggle.addEventListener('click',()=>{
    enabled=!enabled;
    try { localStorage.setItem(preference,enabled?'on':'off'); } catch {}
    update();
  });
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    const {top,height}=entry.boundingClientRect;
    if(visible && top+height*.7<=(entry.rootBounds?.bottom ?? innerHeight))arrival=Math.min(arrival,time);
    update();
  },{threshold:[0,.68,.75]}).observe(shore);
  still.addEventListener('change',update);
  document.addEventListener('visibilitychange',update);
  image.addEventListener('load',()=>{if(layers.length)prepare();});
  update();
}
