// Relief meshes fitted to the two original seated portraits. All measurements
// are in the 1440 × 2160 image plane. The visible square ends at the ledge.
const poses = {
  dipesh: {
    face: [739, 635, 205, 246], brim: [744, 393, 322, 790], neck: [744, 844],
    chest: 804, lean: 76, period: 5.65, phase: .14, side: 1
  },
  manjil: {
    face: [716, 576, 193, 222], brim: [720, 361, 287, 669], neck: [716, 766],
    chest: 716, lean: -8, period: 4.35, phase: 2.73, side: -1
  }
};
const dome = (x, y) => Math.sqrt(Math.max(0, 1 - x*x - y*y));
function ramp(start, end, value) {
  const t = Math.min(1, Math.max(0, (value-start) / (end-start)));
  return t*t*(3-2*t);
}

function surface(pose, top) {
  const [cx, cy, rx, ry] = pose.face;
  const [bx, by, radius, back] = pose.brim;
  const vertices = [], triangles = [];
  const steps = 144, stride = steps + 1;
  for (let j = 0; j <= steps; ++j) {
    const y = top + 1440*j/steps;
    for (let i = 0; i <= steps; ++i) {
      const x = 1440*i/steps;
      const dx = x-cx, dy = y-cy;
      const u = (x-bx)/radius;
      const arc = dome(u, 0);
      // The near edge of the brim projects beyond the forehead. Its sides
      // turn away, behind the ears. Estimate the nose and cheeks separately.
      const brim = 305*arc - 355*ramp(by+25, back, y) - 52;
      const skull = dome(dx/rx, dy/ry);
      const nose = dome((dx+6)/47, (dy-34)/72);
      const face = 184*skull + 47*nose;
      const hat = 1-ramp(by + 59 + 80*u*u, by + 84 + 88*u*u, y);
      const neckZ = Math.max(-36,78-dx*dx*.002);
      const belowEar = ramp(cy+8,cy+126,y);
      const rear = brim + (neckZ-brim)*belowEar;
      const headZ = rear + (Math.max(face,neckZ*belowEar)-rear)*(1-hat)*ramp(0,.32,skull);
      const head = 1-ramp(cy+ry-8,cy+ry+92,y+Math.max(0,Math.abs(dx)-99)*.32);
      const torsoX = pose.chest + pose.lean * (y-1080)/600;
      const side = Math.abs(x-torsoX);
      const chest = dome(side/445, (y-1210)/590);
      const sleeve = dome((side-389)/155, (y-1420)/605);
      const fabricZ = Math.max(156*chest, 131*sleeve)-42;
      const z = fabricZ + (headZ-fabricZ)*head;
      const free = 1-ramp(1160,top+1410,y);
      vertices.push(x,y,z,head, chest*(1-head),free,hat);
      if (i && j) {
        const n = j*stride+i;
        triangles.push(n-stride-1,n-stride,n, n-stride-1,n,n-1);
      }
    }
  }
  return {vertices:new Float32Array(vertices), indices:new Uint16Array(triangles)};
}

const vertex = `#version 300 es
layout(location=0) in vec4 photo;
layout(location=1) in vec3 weights;
uniform vec2 neck;
uniform vec4 pose;    // yaw, pitch, roll, breath
uniform float cropTop;
out vec2 uv;
out float light;
mat2 rotation(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
void main(){
  const float focal = 4600.;
  vec2 center = vec2(720.,cropTop+720.);
  float head = photo.w, chest = weights.x, free = weights.y;
  // Inverse projection makes the resting pose match the source exactly.
  vec3 p = vec3((photo.xy-center)*(1.-photo.z/focal),photo.z);
  vec3 pivot = vec3(neck-center,0.);
  vec3 h = p-pivot;
  h.xz = rotation(-pose.x)*h.xz;
  h.yz = rotation(-pose.y)*h.yz;
  h.xy = rotation(pose.z)*h.xy;
  p = mix(p,h+pivot,head);

  // Rigid head, mobile collar and ribcage, arms anchored at the ledge.
  p.y -= pose.w*free*(1.1 + 4.2*chest);
  p.x += pose.w*free*chest*p.x*.005;
  p.z += pose.w*free*chest*10.;
  float w = 1.-p.z/focal;
  gl_Position = vec4(p.xy*vec2(1.,-1.)/720.,0.,w);
  uv = (photo.xy-vec2(0.,cropTop))/1440.;
  // Grazing light affects fabric and felt only.
  light = 1. + (chest*.026 + weights.z*.016) *
      (pose.w + pose.x*15. * (uv.x-.5));
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D portrait;
uniform float reflection;
uniform bool glasses;
uniform float cropTop;
in vec2 uv;
in float light;
out vec4 color;
void main(){
  vec4 sampleColor = texture(portrait,uv,-.68);
  vec2 p = uv*1440. + vec2(0.,cropTop);
  float metal = 0.;
  if(glasses && p.y>548. && p.y<675.){
    // Restrict reflections to the existing bright portions of the wire rims.
    vec2 c = p.x<738. ? vec2(651.,607.) : vec2(827.,611.);
    vec2 lens = (p-c)/vec2(64.,51.);
    float rim = 1.-smoothstep(.035,.13,abs(length(lens)-1.));
    metal = rim*max(-lens.y,0.)*exp(-9.*pow(abs(lens.x-reflection),2.));
  } else if(!glasses && p.y>511. && p.y<550.){
    vec2 pin = p - (p.x<720. ? vec2(480.,527.) : vec2(966.,530.));
    metal = (1.-smoothstep(11.,18.,length(pin)))*(.55+.45*reflection);
  }
  float glint = metal*smoothstep(.38,.85,sampleColor.r);
  color = vec4(sampleColor.rgb*(light+.115*glint),sampleColor.a);
}`;

function programFor(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

// Rasterize the same outside contour as the CSS still at the selected
// source resolution. Premultiplication before mipmapping prevents a white
// fringe from the studio background when the portrait recedes.
function upload(gl, photo, outline, top) {
  const size = Number(photo.currentSrc.match(/-(\d+)\.webp/)?.[1]) || photo.naturalWidth;
  if (!size || size > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('Unsupported texture size');
  const source = document.createElement('canvas');
  source.width = source.height = size;
  const ctx = source.getContext('2d');
  const offset = -size*top/1440;
  ctx.drawImage(photo,0,offset,size,size*1.5);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(outline,0,offset,size,size*1.5);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  gl.generateMipmap(gl.TEXTURE_2D);
  source.width = source.height = 0;
  if (gl.getError() !== gl.NO_ERROR) throw new Error('Portrait texture unavailable');
  return size;
}

export async function createPortrait(photo) {
  const id = photo.dataset.shot;
  const fit = poses[id];
  const frame = photo.parentElement;
  const top = Number(getComputedStyle(frame).getPropertyValue('--cut')) - 1440;
  const outline = new Image();
  outline.src = new URL('assets/people/'+id+'-profile.svg',import.meta.url).href;
  await Promise.all([photo.decode(),outline.decode()]);
  const canvas = document.createElement('canvas');
  canvas.className = 'portrait-surface';
  canvas.setAttribute('aria-hidden','true');
  const gl = canvas.getContext('webgl2',{
    alpha:true, premultipliedAlpha:true, depth:false, stencil:false,
    antialias:false, powerPreference:'low-power'
  });
  if (!gl) return null;

  const program = programFor(gl);
  const {vertices,indices} = surface(fit,top);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0);
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,16);
  const uniform = name => gl.getUniformLocation(program,name);
  const pose = uniform('pose'), reflection = uniform('reflection');
  gl.uniform1f(uniform('cropTop'),top);
  gl.uniform2f(uniform('neck'),...fit.neck);
  gl.uniform1i(uniform('glasses'),id==='dipesh');
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  let size = upload(gl,photo,outline,top);
  let lost = false;
  function still() { frame.classList.remove('rendered'); }
  function resize() {
    // Snap to physical pixels so CSS compositing does not filter an already
    // sampled lens edge a second time at fractional responsive widths.
    const box = photo.getBoundingClientRect();
    const clip = frame.getBoundingClientRect();
    const scale = devicePixelRatio;
    const edge = Math.round(box.width);
    canvas.style.width = canvas.style.height = edge+'px';
    canvas.style.left = (Math.round(box.left)-clip.left)+'px';
    canvas.style.top = (Math.round(clip.bottom)-clip.top-edge)+'px';
    const width = Math.min(size, Math.round(edge*scale));
    if (width && (width !== canvas.width || width !== canvas.height)) {
      canvas.width = canvas.height = width;
      gl.viewport(0,0,width,width);
    }
  }
  function reload() {
    try {
      size = upload(gl,photo,outline,top);
      resize();
    } catch { fallback(); }
  }
  function fallback() {
    lost = true;
    still();
    frame.classList.add('still-depth');
    observer.disconnect();
    photo.removeEventListener('load',reload);
    canvas.remove();
  }
  const observer = new ResizeObserver(resize);
  frame.append(canvas);
  resize();
  observer.observe(photo);
  observer.observe(frame);
  photo.addEventListener('load',reload);
  canvas.addEventListener('webglcontextlost',fallback,{once:true});

  function draw(time, x, y) {
    if (lost) return;
    const {period,phase,side} = fit;
    const cycle = time * Math.PI*2 / period + phase + .23*Math.sin(.54*time + phase);
    // Only this portrait's pointer can steer its head. Breathing and small
    // changes of posture have independent rhythms and a fixed camera.
    const breath = Math.sin(cycle-.16*Math.cos(cycle));
    const settle = Math.sin(cycle*.54+phase) * (.6+.4*Math.cos(.41*time + phase));
    const yaw = .036*x + .009*settle;
    const pitch = .018*y + .004*Math.sin(cycle-.75);
    const roll = .006*x + .004*settle*side;
    gl.uniform4f(pose,yaw,pitch,roll,breath);
    gl.uniform1f(reflection,-.24 + .67*x + .17*settle);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    if (!frame.classList.contains('rendered')) frame.classList.add('rendered');
  }
  return {draw,still, get available() { return !lost; }};
}
