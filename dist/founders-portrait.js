import { greetingFor } from './portrait-greeting.js?v=2';

// The two frames have different poses. Coordinates below refer to the full
// photograph, before it is scaled for the screen. The seam is in empty space
// between the two moving regions. Everything near it stays at rest.
const sittings = {
  together: {
    size: [1280, 1280 * 2/3], seam: 720, mask: 'together-outline',
    people: [
      { neck:[402,254], face:[384,219,40,45,-.36], nose:-2,
        hat:[374,189,59], chest:[427,293,93,83,-.45], anchor:364 },
      { neck:[937,205], face:[958,165,46,54,.27], nose:-1,
        hat:[968,130,79], chest:[919,270,112,130,.33], anchor:384 }
    ]
  },
  welcome: {
    size: [960,1440], seam:504, mask:'welcome-detail', detail:'welcome-boots.svg',
    people: [
      { neck:[330,550], face:[320,503,45,54,-.16], nose:-17,
        hat:[321,470,70], chest:[334,612,119,138,-.05], anchor:722 },
      { neck:[617,343], face:[596,291,48,56,-.34], nose:-6,
        hat:[590,250,79], chest:[647,425,160,205,-.17], anchor:600 }
    ]
  }
};

const dome = (x,y) => Math.sqrt(Math.max(0,1-x*x-y*y));
function ramp(a,b,value) {
  const t = Math.max(0,Math.min(1,(value-a)/(b-a)));
  return t*t*(3-2*t);
}

// Fit each head, brim and ribcage independently, with extra vertices around
// the hat, nose and cheekbones. Projecting the rest pose gives the exact
// coordinates in the photograph, including across the stationary join.
function mesh(shot) {
  const [width,height] = shot.size;
  const points=[], triangles=[], ranges=[];
  for (const [i,person] of shot.people.entries()) {
    const [cx,cy,rx,ry,angle]=person.face;
    const [hx,hy,radius]=person.hat;
    const [tx,ty,ribWidth,ribHeight,lean]=person.chest;
    const left=i?shot.seam:0, right=i?width:shot.seam;
    const start=triangles.length;
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const c=Math.cos(lean), s=Math.sin(lean);
    // Coarse, fixed strips complete the photo outside the moving geometry.
    const x0=Math.max(left+1,Math.min(hx-1.4*radius,tx-1.16*ribWidth));
    const x1=Math.min(right-1,Math.max(hx+1.4*radius,tx+1.16*ribWidth));
    const y0=hy-radius, y1=person.anchor;
    const cols=112, rows=132;
    for (let row=0;row<=rows;row++) {
      const y=row===0?0:row===rows?height:y0+(y1-y0)*(row-1)/(rows-2);
      for (let col=0;col<=cols;col++) {
        const x=col===0?left:col===cols?right:x0+(x1-x0)*(col-1)/(cols-2);
        const u=(x-cx)*cos+(y-cy)*sin, v=(y-cy)*cos-(x-cx)*sin;
        const a=((x-hx)*cos+(y-hy)*sin)/radius;
        const b=((y-hy)*cos-(x-hx)*sin)/ry;
        const h=dome(u/rx,v/ry);
        const nose=dome((u-person.nose)/(.24*rx),(v-ry*.12)/(.34*ry));
        const faceZ=rx*(.88*h+.2*nose);
        const brimZ=rx*(1.28*dome(a,0)-.28-1.35*ramp(.02,1.1,b));
        const felt=1-ramp(.02+a*a*.32,.21+a*a*.42,b);
        const skull=brimZ+(faceZ-brimZ)*(1-felt)*ramp(0,.38,h);
        const head=(1-ramp(.78,1.45,v/ry+Math.max(0,Math.abs(u)/rx-.61)*.44))*
          (1-ramp(1.03,1.33,Math.abs(a)));
        const across=((x-tx)*c+(y-ty)*s)/ribWidth;
        const down=((y-ty)*c-(x-tx)*s)/ribHeight;
        const rib=dome(across,down);
        let pin=ramp(x0,x0+14,x)*ramp(x1,x1-14,x)*ramp(y0,y0+10,y)*ramp(y1,y1-36,y);
        if(shot===sittings.together && i===0) {
          // The reclining pose rests against both arms of the couch.
          pin*=1-ramp(322,366,y)*ramp(408,354,x);
          pin*=1-ramp(481,505,x)*ramp(268,288,y);
        }
        const chest=rib*rib*(1-head)*pin;
        const z=(head*skull+(1-head)*rib*rx*.68)*pin;
        const n=points.length/7;
        points.push(x,y,z,head*pin,chest,across,head*felt*pin);
        if(row && col) triangles.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
      }
    }
    ranges.push({offset:start*2,count:triangles.length-start,person});
  }
  return {points:new Float32Array(points),indices:new Uint16Array(triangles),ranges};
}

const vertex = `#version 300 es
layout(location=0) in vec4 source;
layout(location=1) in vec3 weights;
uniform vec2 extent, neck;
uniform vec4 pose;
uniform float radius;
out vec2 uv;
out float brightness;
mat2 turn(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}
void main() {
  float focal=3.5*extent.x;
  vec2 center=.5*extent;
  vec3 p=vec3((source.xy-center)*(1.-source.z/focal),source.z);
  vec3 joint=vec3(neck-center,0.);
  vec3 local=p-joint;
  local.xz=turn(-pose.x)*local.xz;
  // Pitch about a point slightly behind the visible ear, so the brim,
  // eyes and chin lower together while the collar stays anchored.
  local.yz=turn(-pose.y)*(local.yz+vec2(0.,.24*radius))-vec2(0.,.24*radius);
  local.xy=turn(pose.z)*local.xy;
  float head=source.w, chest=weights.x;
  p=mix(p,joint+local,head);
  float lift=pose.w*radius;
  p.y-=lift*(.009*head+.026*chest);
  p.x+=lift*chest*weights.y*.024;
  p.z+=lift*chest*.044;
  gl_Position=vec4(p.xy*vec2(1.,-1.)/center,0.,1.-p.z/focal);
  uv=source.xy/extent;
  // The window light grazes cloth and felt, leaving the face as photographed.
  brightness=1.+.014*chest*pose.w+.013*weights.z*pose.x*18.;
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D original;
in vec2 uv;
in float brightness;
out vec4 color;
void main() {
  vec4 pixel=texture(original,uv,-.66);
  color=vec4(min(pixel.rgb*brightness,vec3(pixel.a)),pixel.a);
}`;

function setup(gl,geometry) {
  const program=gl.createProgram();
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,geometry.points,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
  for (let i=0;i<2;i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4-i,gl.FLOAT,false,28,i*16);
  }
  return Object.fromEntries(['extent','neck','radius','pose'].map(key=>[key,gl.getUniformLocation(program,key)]));
}

// Use the existing full-size alpha matte before generating mipmaps. There is
// no intermediate JPEG, no artificial background and no replacement pixels.
function texture(gl, photo, outline, detail) {
  const {naturalWidth:w,naturalHeight:h}=outline;
  if (Math.max(w,h)>gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('Photo exceeds texture size');
  const source=document.createElement('canvas');
  source.width=w; source.height=h;
  const ctx=source.getContext('2d');
  ctx.drawImage(outline, 0, 0);
  if (detail) ctx.drawImage(detail, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(photo, 0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  source.width=source.height=0;
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  if(gl.getError()!==gl.NO_ERROR) throw new Error('Photo texture unavailable');
}

export async function createDuo(photo) {
  const shot=sittings[photo.dataset.shot];
  const frame=photo.parentElement;
  const canvas=document.createElement('canvas');
  canvas.className='founder-surface';
  canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,depth:false,
    stencil:false,antialias:false,powerPreference:'low-power'});
  if(!gl) return null;
  async function matte(file) {
    const image = new Image();
    image.src = new URL('assets/people/' + file, import.meta.url).href;
    await image.decode();
    return image;
  }
  const [outline, detail] = await Promise.all([
    matte(shot.mask + '.webp'), shot.detail && matte(shot.detail), photo.decode()
  ]);
  const geometry=mesh(shot);
  const uniforms=setup(gl,geometry);
  const ranges=geometry.ranges;
  texture(gl, photo, outline, detail);
  gl.uniform2fv(uniforms.extent,shot.size);
  let lost=false;
  const greetings=shot.people.map(({face},i)=>greetingFor(face, i===0 ? 1 : -1));
  function still() {
    frame.classList.remove('is-live');
    for (const greeting of greetings) greeting.reset();
  }
  function resize() {
    const rect=photo.getBoundingClientRect();
    if(!rect.width || !rect.height) return;
    // The photo layer sits slightly forward of the wall. Compensate for
    // its perspective so a canvas sample maps to one physical display pixel.
    const d=devicePixelRatio;
    const scale=frame.getBoundingClientRect().width / parseFloat(getComputedStyle(frame).width);
    const dx=(Math.round(rect.left*d)/d-rect.left)/scale;
    const dy=(Math.round(rect.top*d)/d-rect.top)/scale;
    const sx=Math.round(rect.width*d)/(rect.width*d);
    const sy=Math.round(rect.height*d)/(rect.height*d);
    canvas.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+sx+','+sy+')';
    // Limit memory on very large or zoomed screens. Let the compositor
    // interpolate only if the drawing buffer is smaller than the display.
    // Give standard-density desktops extra samples for fractional moves.
    // Avoid nearest-neighbour resampling on tilted or zoomed portraits.
    const density=Math.min(Math.max(d,1.5), photo.naturalWidth/rect.width,
      Math.sqrt(6000000/(rect.width*rect.height)));
    const width=Math.round(rect.width*density), height=Math.round(rect.height*density);
    if(width===canvas.width && height===canvas.height) return;
    canvas.width=width;
    canvas.height=height;
    gl.viewport(0,0,canvas.width,canvas.height);
    still();
  }
  const observer=new ResizeObserver(resize);
  canvas.addEventListener('webglcontextlost',()=>{
    lost=true;
    still();
    observer.disconnect();
    canvas.remove();
  },{once:true});
  frame.append(canvas);
  resize();
  observer.observe(photo);

  function approach(x,y,seconds) {
    for (const greeting of greetings) greeting.approach(x*shot.size[0],y*shot.size[1],seconds);
  }
  function leave(tap) {
    for (const greeting of greetings) greeting.leave(tap);
  }

  function draw(seconds) {
    if(lost) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [i,{person,count,offset}] of ranges.entries()) {
      const {turn,dip}=greetings[i].pose(seconds);
      const cycle=i===0 ? seconds*1.11+.16*Math.sin(.37*seconds)
                        : seconds*1.44+2.73+.22*Math.cos(.51*seconds);
      const breath=Math.sin(cycle-.16*Math.cos(cycle));
      const pitch=.076*dip+.004*Math.sin(cycle-.8);
      const tilt=.003*turn+(i?-1:1)*.0025*Math.cos(cycle*.69+i);
      gl.uniform2fv(uniforms.neck,person.neck);
      gl.uniform1f(uniforms.radius,person.face[2]);
      gl.uniform4f(uniforms.pose,.028*turn,pitch,tilt,breath);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
    }
    if(!frame.classList.contains('is-live')) frame.classList.add('is-live');
  }
  return {resize,approach,leave,draw,still,get available(){return !lost;}};
}
