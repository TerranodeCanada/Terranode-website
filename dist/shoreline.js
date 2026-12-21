// The etching's 2060 × 763 plate is also our coordinate system. Leave the
// shoreline, rocks, legs and wings in print. Paint only three small regions.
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
      ring(641,690,(t+1.3)%11.5-delay);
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

export async function mount(shore, still) {
  const plate=shore.querySelector('.etching');
  const image=plate.querySelector('img');
  const toggle=shore.closest('.invite').querySelector('.shore-switch');
  await image.decode();
  let layers=[], frame=0, last=0, time=0, visible=false, enabled=true;
  const preference='terranode.shoreMotion';
  try { enabled=localStorage.getItem(preference)!=='off'; } catch {}
  function prepare() {
    const scale=image.currentSrc.includes('shore-small') ? .55 : 1;
    const next=[pine(image,scale),heron(image,scale),water(scale)];
    for (const layer of next) layer.draw(time);
    for (const layer of layers) layer.canvas.remove();
    layers=next;
    plate.append(...layers.map(layer=>layer.canvas));
  }
  function tick(now) {
    if (!last) last=now;
    const elapsed=now-last;
    if (elapsed>=1000/30-1) {
      time+=Math.min(.08,elapsed/1000);
      last=now;
      for (const layer of layers) layer.draw(time);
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
    update();
  }).observe(shore);
  still.addEventListener('change',update);
  document.addEventListener('visibilitychange',update);
  image.addEventListener('load',()=>{if(layers.length)prepare();});
  update();
}
