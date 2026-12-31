import { makeThreshold, makeDoor, hinge } from './threshold.js?v=1';
import * as THREE from './assets/vendor/three-170.js';
import {
  stoneMaterial
} from './walkthrough-material.js?v=3';

// World origin is in the plane of the cut stone. One unit is one pixel
// in the original front elevation. Every other surface has its own depth.
const sat = x => Math.min(1, Math.max(0, x));

function fade(a, b, t) {
  const u = sat((t - a) / (b - a));
  return u * u * (3 - 2 * u)
}
const mix = (a, b, t) => a + (b - a) * t;

function pathThrough(keys) {
  // Monotone Hermite segments. Share slopes across adjacent shots so
  // the camera never stops at a knot or overshoots the landing.
  const slopes = keys.map((v, i) => v.map((x, j) => {
    if (!i || i === keys.length - 1) return 0
    const a = keys[i - 1],
      b = keys[i + 1],
      l = (x - a[j]) / (v[0] - a[0]),
      r = (b[j] - x) / (b[0] - v[0])
    return l * r <= 0 ? 0 : 2 * l * r / (l + r)
  }))
  return p => {
    if (p <= keys[0][0]) return keys[0].slice(1)
    let i = 1;
    while (i < keys.length - 1 && p > keys[i][0]) i++
    const a = keys[i - 1],
      b = keys[i],
      delta = b[0] - a[0],
      u = sat((p - a[0]) / delta)
    return b.map((v, j) => mix(a[j], v, u * u * (3 - 2 * u)) + u * (1 - u) * delta * ((1 - u) * slopes[i -
      1][j] - u * slopes[i][j])).slice(1)
  }
}
// Yield between the expensive GPU preparation steps, especially on the
// main-thread WebGL path in embedded browsers.
const breathe = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve=>setTimeout(resolve,0));

// All seven octaves share the same integer sampling grid. Interpolate the
// horizontal rows once, then reuse them across vertical samples. Float64
// intermediates preserve the original noise field and the seeded pore map.
async function grainMap() {
  const N=512, buf=new Uint8Array(N*N*4);
  let seed=13104;
  const rng=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296);
  function layer(n,weight){
    const data=new Float32Array(n*n), step=N/n;
    for(let i=0;i<data.length;i++)data[i]=rng();
    const blends=Float64Array.from({length:step},(_,k)=>fade(0,1,k/step));
    let top=new Float64Array(N), bottom=new Float64Array(N);
    function row(j,out){
      for(let i=0;i<n;i++){
        const a=data[j*n+i], b=data[j*n+(i+1)%n];
        for(let u=0;u<step;u++)out[i*step+u]=mix(a,b,blends[u]);
      }
    }
    row(0,bottom);
    return (y,sum,blue)=>{
      if(y%step===0){
        const swap=top; top=bottom; bottom=swap;
        row((y/step+1)%n,bottom);
      }
      const v=blends[y%step];
      for(let x=0;x<N;x++){
        const f=mix(top[x],bottom[x],v);
        sum[x]+=f*weight;
        if(n===64)blue[x]=f;
      }
    };
  }
  const fields=[.34,.215,.152,.112,.078,.058,.045].map((w,i)=>layer(4<<i,w));
  const sum=new Float64Array(N), blue=new Float64Array(N);
  for(let y=0;y<N;y++){
    if(y&&y%128===0)await breathe();
    sum.fill(0);
    for(const field of fields)field(y,sum,blue);
    for(let x=0;x<N;x++){
      const j=4*(x+N*y);
      buf[j]=sum[x]*255;
      buf[j+1]=rng()*255;
      buf[j+2]=blue[x]*255;
      buf[j+3]=255;
    }
  }
  const t = new THREE.DataTexture(buf, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t
}

function branches() {
  const b = document.createElement('canvas');
  b.width = b.height = 768
  const c = b.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 768, 768)
  let seed = 2513;
  const rand = () => ((seed = Math.imul(seed, 16807) >>> 0) / 4294967296)

  function leaf(x, y, a, w, h) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(w * .45, h, w, 0);
    c.quadraticCurveTo(w * .58, -h, 0, 0);
    c.fill();
    c.restore()
  }

  function twig(x, y, l, a, s) {
    c.fillStyle = 'rgba(7,10,9,' + (.40 + .56 * rand()) + ')';
    c.strokeStyle = '#232321';
    c.lineCap = 'round';
    c.lineWidth = Math.max(1, l * .048)
    const X = x + l * Math.cos(a),
      Y = y + l * Math.sin(a)
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mix(x, X, .54) + .08 * l, mix(y, Y, .51) - .043 * l, X, Y);
    c.stroke()
    if (s < 3)
      for (let i = 0; i < 5; i++) {
        const u = rand();
        leaf(mix(x, X, u), mix(y, Y, u), a + (i % 2 ? 1 : -1) * (.36 + rand() * .88), 19 + rand() * 30, 8 +
          rand() * 15)
      }
    if (s > 0) {
      twig(X, Y, l * (.53 + rand() * .32), a - .105 - rand() * .66, s - 1)
      twig(X, Y, l * (.56 + rand() * .3), a + .15 + rand() * .72, s - 1)
      if (rand() > .67) twig((X + x) / 2, (y + Y) / 2, l * .44, a - 1.1, s - 1)
    }
  }
  twig(720, 805, 257, -2.13, 5);
  twig(810, 630, 177, -2.36, 5);
  twig(560, 840, 205, -2.1, 4);
  twig(-50, 730, 128, -.23, 4)
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 768, 768);
  ctx.filter = 'blur(4px)';
  ctx.drawImage(b, 0, 0)
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return t
}
export async function buildEntry(canvas, onLoss) {
  const plateURL = new URL('./terranode-a-square-of-sun-bb1f2f22.jpg', import.meta.url)
  const loader = new THREE.TextureLoader();
  const [wordmark, photo, grain] = await Promise.all([
    loader.loadAsync(new URL('./terranode-logo-reverse.svg',import.meta.url).href),
    loader.loadAsync(plateURL.href),
    grainMap()
  ]);
  const ctx = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
    depth: true,
    powerPreference: 'high-performance'
  })
  if (!ctx) return null
  canvas.addEventListener('webglcontextlost', onLoss, {
    once: true
  })
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: ctx,
    alpha: true,
    antialias: true,
    premultipliedAlpha: false
  })
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true
  renderer.debug.onShaderError = () => {
    throw new Error("The entrance shader could not be compiled.")
  }
  await breathe()
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(42, 1, .4, 5000)
  const pos = [],
    surfaces = [],
    marks = []

  function panel(a, b, c, d, kind, num = 0) {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(...v);
      surfaces.push(kind);
      marks.push(num)
    }
  }
  const face = (x1, x2, y1, y2, z, k, a) => panel([x1, y1, z], [x2, y1, z], [x2, y2, z], [x1, y2, z], k, a)
  const side = (x, y1, y2, z1, z2, k, a) => panel([x, y1, z1], [x, y1, z2], [x, y2, z2], [x, y2, z1], k, a)
  const flat = (x1, x2, y, z1, z2, k, a) => panel([x1, y, z1], [x2, y, z1], [x2, y, z2], [x1, y, z2], k, a)
  const base = -194,
    depth = -122,
    top = 237,
    left = -83,
    right = 76,
    back = -370
  // Basalt elevation with a small recessed fired clay insert.
  face(-1900, 1900, top, 1800, 0, 0)
  face(-1900, -271, 140, top, 0, 0);
  face(265, 1900, 140, top, 0, 0)
  face(-1900, left, base, 140, 0, 0);
  face(right, 1900, base, 140, 0, 0)
  face(left, 3, 35, 43, 0, 0);
  face(left, 3, 131, 140, 0, 0)
  face(left, -82, 43, 131, 0, 0);
  face(-6, 3, 43, 131, 0, 0)
  makeThreshold({face,side,flat})
  // The soffits and the jambs have real depth. The floor and each nosing
  // are separate surfaces with contact shadows in their own coordinates.
  flat(-271, 265, top, 0, depth, 3);
  side(-271, 140, top, 0, depth, 3);
  side(265, 140, top, 0, depth, 3)
  flat(-271, 3, 140, 0, depth, 3);
  flat(right, 265, 140, 0, depth, 3)
  side(3, 35, 140, 0, depth, 4);
  flat(left, 3, 35, 0, depth, 5)
  side(left, base, 35, 0, depth, 6);
  side(right, base, 140, 0, depth, 7)
  flat(-3200, 3200, base, 1750, 0, 8);
  flat(left, right, base, 0, depth, 8)
  const riser = 14,
    going = 23,
    n = 8,
    landing = base + n * riser,
    bottom = -126

  const last = bottom - going * n
  flat(left, right, base, depth, bottom, 9)
  for (let i = 0; i < n; i++) {
    const z = bottom - i * going,
      y = base + riser * i
    face(left, right, y, y + riser - .42, z, 10, i)
    panel([left, y + riser - .42, z], [right, y + riser - .42, z], [right, y + riser, z - .42], [left, y +
      riser, z - .42
    ], 11, i)
    flat(left, right, y + riser, z - .42, z - going, 12, i)
  }
  flat(-18, right, landing, last, back, 13)
  panel([left, base, bottom], [-18, base, last], [-18, 140, last], [left, 140, bottom], 14)
  side(left, base, 140, bottom, depth, 14)
  side(-18, landing, 140, last, back, 15)
  side(right, base, 140, depth, back, 16)
  // Well and open square at the top of the stairs.
  side(-285, 140, 430, depth, back, 17);
  side(281, 140, 430, depth, back, 17)
  flat(-285, 281, 430, depth, back, 17)
  const L = -4,
    R = 62,
    B = -79,
    U = 13
  face(-300, 300, U, 460, back, 18)
  face(-300, L, landing, U, back, 18);
  face(R, 300, landing, U, back, 18);
  face(L, R, landing, B, back, 18)
  for (const x of [L, R]) side(x, B, U, back, back - 13, 19, x)
  for (const y of [B, U]) flat(L, R, y, back, back - 13, 19, y)
  face(L, R, B, U, back - 13, 20)
  // Reverse-perspective layout of the London photograph, in the coordinates
  // of the stone threshold. Keep the table, counter, canopy and floor at their
  // own distances, all sampled through one calibrated camera.
  const shopDepth = 1540, f0 = 1432.2, ey = 13
  let shot, px, py, ex, photoHeight

  function unproject(u, v, z) {
    const d = (shopDepth - z) / f0
    return [ex + (u - px) * d, ey - (v - py) * d, z]
  }
  const uvQuad = (u, v, r, b, z, k) => panel(unproject(u, b, z), unproject(r, b, z), unproject(r, v, z),
    unproject(u, v, z), k)

  function shopMesh() {
    // Tangent planes on the radius of the millwork connect to the glass case.
    const edge = [
      [0, 1265],
      [535, 1265],
      [560, 1244],
      [621, 1257],
      [715, 1268],
      [810, 1275],
      [874, 1275],
      [960, 1263],
      [1054, 1235],
      [1154, 1192],
      [1185, 1184],
      [1488, 1069],
      [1548, 1050]
    ]
    const at = (u, v) => unproject(u, v, shopDepth - f0 * (194 + ey) / (v - py))
    for (let i = 1; i < edge.length; i++) {
      const [u, v] = edge[i - 1], [r, b] = edge[i]
      const near = at(u, v),
        far = at(r, b)
      const highA = unproject(u, 610, near[2]),
        highB = unproject(r, 610, far[2])
      panel(near, far, highB, highA, 21)
      panel(highA, highB, unproject(r, -130, far[2]), unproject(u, -130, near[2]), 21)
    }
    // End grain and a slim dark reveal where the stone meets the service wall.
    const end = at(1548, 1050)
    side(end[0], -194, 1220, end[2], 0, 22)
    // Tabletop nearest the camera. A waterfall edge returns to the floor.
    const h = -38

    function tablePoint(u, v) {
      return unproject(u, v, shopDepth - (ey - h) * f0 / (v - py))
    }
    const a = tablePoint(1463, 1036),
      b = tablePoint(1548, 1008),
      c = tablePoint(2535, 1071),
      d = tablePoint(2400, 1111)
    panel(a, d, c, b, 23)

    function drop(pt, depth) {
      return [pt[0], pt[1] - depth, pt[2]]
    }
    panel(a, d, drop(d, 7.4), drop(a, 7.4), 24)
    panel(b, a, drop(a, 152), drop(b, 152), 25);
    panel(a, ptRight(a, 6), drop(ptRight(a, 6), 152), drop(a, 152), 25)

    function ptRight(p, b) {
      return [p[0] + b, p[1], p[2]]
    }
    // Furniture silhouettes in front of the counter.
    // Curved graphite backs and timber seats. Every tube has its own
    // cylindrical highlight and sits in front of the counter's return.
    const len = Math.hypot(d[0] - a[0], d[2] - a[2]),
      ca = (d[0] - a[0]) / len,
      sa = (d[2] - a[2]) / len

    function stool(along) {
      function pt(u, y, w) {
        return [a[0] + (along + u) * ca - (w + 6) * sa, y, a[2] + (along + u) * sa + (w + 6) * ca]
      }

      function foot(u, y, w, X, Y, Z, r) {
        const center = new THREE.Vector3(...pt(u, y, w)),
          to = new THREE.Vector3(...pt(X, Y, Z))
        const up = to.clone().sub(center).normalize()
        const cross = new THREE.Vector3(0, 0, 1)
        if (Math.abs(up.dot(cross)) > .91) cross.set(1, 0, 0)
        const v = up.clone().cross(cross).normalize(),
          other = up.clone().cross(v)
        const norm = k => v.clone().multiplyScalar(Math.sin(k)).addScaledVector(other, Math.cos(k))
        const polar = (origin, t) => origin.clone().addScaledVector(norm(t), r).toArray()
        for (let i = 0; i < 11; i++) {
          const t = i * 2 * Math.PI / 11,
            s = (i + 1) * 2 * Math.PI / 11
          const nn = norm((t + s) / 2)
          const shine = Math.pow(Math.max(0, nn.z * .8 + nn.x * .6), 12)
          panel(polar(center, t), polar(center, s), polar(to, s), polar(to, t), 35, .5 + .32 * nn.z + .25 *
            nn.y + .17 * nn.x + .41 * shine)
        }
      }
      for (const sign of [-1, 1]) {
        const u = sign * 16.5
        foot(u, -194, 17, u, -59, 16, 1.21)
        foot(u, -194, -17, u, -61, -16, 1.16)
        foot(u, -59, 16, u, -32.2, 19.5, 1.16)
        foot(u, -62.8, 16, u, -62.8, -15, 1.1)
        foot(u, -101, 16, u, -101, -16, .91)
        if (sign === 1) foot(u, -101, 16, -u, -101, 16, .92)
      }
      foot(-16.5, -64.2, 16, 16.5, -64.2, 16, 1.18)
      // Rounded seat edge and solid oak top.
      const rim = []
      for (let j = 0; j < 4; j++) {
        for (let k = 0; k <= 5; k++) {
          const beta = (j + k * .2) * Math.PI / 2
          const x = (j === 0 || j === 3 ? 13 : -13) + 3 * Math.cos(beta)
          const z = (j < 2 ? 14 : -14) + 3 * Math.sin(beta)
          rim.push([x, z])
        }
      }
      for (let j = 0; j < rim.length; j++) {
        const [x, z] = rim[j], [X, Z] = rim[(j + 1) % rim.length]
        const point = (x, y, z) => pt(x, y, z)
        panel(point(x, -61.9, z), point(X, -61.9, Z), point(X, -59.7, Z), point(x, -59.7, z), 36, .77 +
          .14 * z / 17.)
        panel(point(x, -59.7, z), point(X, -59.7, Z), point(X * .975, -59.3, Z * .975), point(x * .975, -
          59.3, z * .975), 36, 1.21)
        panel(point(x * .975, -59.3, z * .975), point(X * .975, -59.3, Z * .975), point(0, -59.6, 0), point(
          0, -59.6, 0), 36, 1.)
      }
      const sidePoint = (f, t, back = 0) => {
        const curve = 1 - f * f
        const top = -31.4 - 1.8 * curve,
          bottom = -48.2 - 6.8 * Math.pow(curve, .64)
        return pt(16.3 * f, mix(bottom, top, t), 17.5 + curve * 3.7 + t * 2.44 + back)
      }
      for (let n = 0; n < 21; n++) {
        const f = n / 10.5 - 1,
          g = (n + 1) / 10.5 - 1
        panel(sidePoint(f, 0), sidePoint(g, 0), sidePoint(g, 1), sidePoint(f, 1), 34, 1.06 - .27 * f)
        panel(sidePoint(f, 1), sidePoint(g, 1), sidePoint(g, 1, -1), sidePoint(f, 1, -1), 34, 1.4)
      }
    }
    for (const station of [32, 82, 132, 181]) stool(station)

    uvQuad(831, 1340, 1200, 2040, shopDepth - 162, 27)
    // A narrow return face at the end of the black canopy.
    const u = end[0]
    const distance = end[2]
    face(u - 2, u + 39, -194, 1320, distance + .3, 28)
    side(u + 39, -194, 1320, distance + .3, 0, 29)
    for (let i = 0; i < 5; i++) {
      const s = u + i * 7 + 1.8
      side(s, -194, 1320, distance + 1, distance + 5.1, 30)
      face(s, s + 4.8, -194, 1320, distance + 5.1, 31)
      side(s + 4.8, -194, 1320, distance + 5.1, distance + 1, 32)
    }
    face(u + 36.5, u + 37.9, -192, 1320, distance + 1, 33)
    // Solid return at the end of the communal table.
    panel(c, d, drop(d, 152), drop(c, 152), 25)
  }
  // Trace the toe kick in the reference frame. Its intersection with the
  // floor gives each change of direction a real depth, including the short
  // end return. The camera clears the exposed end before entering the T.
  function serviceLine(windsor) {
    const outline = windsor
      ? [[0,788],[432,897],[940,1116],[1395,768],[1411,766]]
      : [[0,985],[326,979],[482,926],[572,936],[581,1057],[1803,1100],[1820,1100]]
    const edge = outline.map(([u,v]) => unproject(u,v,shopDepth-f0*(194+ey)/(v-py)))
    for (let i=1; i<edge.length; i++) {
      const a=edge[i-1], b=edge[i]
      panel(a,b,[b[0],1280,b[2]],[a[0],1280,a[2]],37)
    }
    const [x,,z] = edge.at(-1)
    side(x,-194,1280,0,z,38)
    // A narrow lighting reveal and a ribbed return finish the cut edge.
    for (let i=0; i<7; i++) {
      const p=x+i*6
      face(p,p+6,-194,1280,z,28)
      face(p,p+4,-194,1280,z+4,39)
      side(p+4,-194,1280,z,z+4,38)
    }
    side(x+42,-194,1280,0,z,38)
    face(x+40,x+42,-194,1280,z+4,33)
  }
  let plateLayout

  function measureProjection() {
    const rect = {
      width: shot.clientWidth,
      height: shot.clientHeight
    }
    const [ox, oy] = getComputedStyle(shot).objectPosition.split(' ').map(v => parseFloat(v) * .01)
    const scale = Math.max(rect.width / 2000, rect.height / photoHeight)
    const centerU = (w * .5 - (rect.width - 2000 * scale) * ox) / scale
    const centerV = (h * .5 - (rect.height - photoHeight * scale) * oy) / scale
    const origV = h / (2 * f0 * scale)
    // Project the landing in the original photograph's framing, including
    // the different photo crops on narrow and wide screens.
    plateLayout = {
      origV,
      startX: ((exitX - ex) / (shopDepth - back) - (centerU - px) / f0) / origV,
      startY: ((exitY - ey) / (shopDepth - back) - (py - centerV) / f0) / origV
    }
  }

  // Look down the lower stair before rising to the pivot in the T.
  const exitX = (L + R) / 2, exitY = (B + U) / 2
  const stairRay = (exitX - (left + right) / 2) / -back
  const tracking = pathThrough([
    // time, depth, lens ratio
    [.041, shopDepth, 1],
    [.104, 1448, 1],
    [.165, 1278, 1],
    [.239, 1090, 1],
    [.31, 953, 1],
    [.376, 796, 1],
    [.431, 575, 1.016],
    [.49, 344, 1.035],
    [.548, 184, 1.06],
    [.60, 86, 1.064],
    [.663, 0, 1.05],
    [.718, -52, 1.036],
    [.794, -106, 1.025],
    [.866, -143, 1.016],
    [.91, -145, 1.01]
  ])
  const schedule = pathThrough([
    [0, .15],
    [.14, .164],
    [.376, .2],
    [.41, .253],
    [.456, .312],
    [.515, .39],
    [.569, .455],
    [.615, .518],
    [.661, .572],
    [.706, .627],
    [.758, .687],
    [.80, .74],
    [.844, .795],
    [.875, .838],
    [.91, .877],
    [.935, .913],
    [1, 1]
  ])
  // Control the pacing along the camera path. Keep time for
  // the sign and the whole T, then rise into the smaller square. Glide
  // through the open door as the counter fills the gallery.
  const sequenceTime = pathThrough([
    [-.14, -.14],
    [0, 0],
    [.068, .063],
    [.138, .102],
    [.204, .14],
    [.297, .224],
    [.399, .343],
    [.498, .462],
    [.587, .57],
    [.665, .661],
    [.743, .753],
    [.790, .80],
    [.893, .90],
    [1, 1],
    [1.14, 1.14]
  ])
  // Coordinate the physical camera, lighting and the final counter animation.
  function timing(value) {
    const t = sequenceTime(value)[0]
    const p = schedule(t)[0]
    return {
      t,
      p
    }
  }

  function cameraAt(t, p) {
    const ratio = w / h
    const [z, lens] = tracking(t)
    const {origV, startX, startY} = plateLayout
    const frame = Math.max(294, Math.min(315,600/ratio),315/ratio)
    const aperture = Math.max(.379,.274/ratio)
    const half = mix(mix(origV,frame/850,fade(.068,.343,t)),aperture,fade(.375,.63,t))*lens
    // A continuous dolly from the counter to the doorway. Use the physical
    // pivot's horizontal centre as the optical axis at the crossing.
    const depthToExit = Math.max(1,z-back)
    const aligned = fade(.324,.607,t)
    const lateral = 27*fade(.322,.48,t)*(1-fade(.48,.628,t))
    const x = mix(mix(ex,exitX-depthToExit*stairRay,fade(.16,.41,t)),-44,aligned)+lateral
    const y = mix(mix(ey,landing,fade(.172,.585,t)),87,aligned)
    const remaining = Math.pow(1-fade(.041,.40,t),1.75)
    const steer = fade(.32,.603,t)
    const shift = mix((exitX-x)/depthToExit,(-44-x)/Math.max(54,z),steer)-half*startX*remaining
    const up = mix((exitY-y)/depthToExit,(87-y)/Math.max(54,z),steer)-half*startY*remaining
    // Swing towards the visitor, clearing the lens before the dolly passes.
    const angle = 1.67*fade(.456,.626,t)
    door.rotation.y = -angle
    uniform.openAngle.value = angle
    camera.position.set(x, y, z)
    camera.fov = 360 / Math.PI * Math.atan(half);
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = shift / (ratio * half)
    camera.projectionMatrix.elements[9] = up / half
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    uniform.P.value = p;
    uniform.timeLine.value = t;
    uniform.vport.value.set(xPixels,yPixels)
  }

  // Project the same jambs as the visible opening so a visitor who stops
  // scrolling can click the door at any size, even on a portrait phone.
  const corner=new THREE.Vector3(), opposite=new THREE.Vector3()
  function placeTarget(button) {
    corner.set(-80,123,0).project(camera)
    opposite.set(-8,51,0).project(camera)
    const px=(opposite.x-corner.x)*w/2
    const py=(corner.y-opposite.y)*h/2
    button.style.width=Math.max(44,px)+'px'
    button.style.height=Math.max(44,py)+'px'
    button.style.left=(1+(corner.x+opposite.x)/2)*w/2+'px'
    button.style.top=(1-(corner.y+opposite.y)/2)*h/2+'px'
  }

  function geometry() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('surface', new THREE.Float32BufferAttribute(surfaces, 1))
    geo.setAttribute('mark', new THREE.Float32BufferAttribute(marks, 1))
    pos.length = surfaces.length = marks.length = 0
    return geo
  }
  const uniform = {
    wordmark: { value: wordmark },
    openAngle: { value: 0 },
    lens: { value: new THREE.Vector4() },
    interior: { value: 0 },
    timeLine: {
      value: 0
    },
    vport: {
      value: new THREE.Vector2()
    },
    shop: {
      value: null
    },
    art: {
      value: photo
    },
    stone: {
      value: grain
    },
    leaves: {
      value: branches()
    },
    P: {
      value: 0
    }
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: uniform,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    vertexShader: `attribute float surface,mark;
 varying vec3 world;
 varying float id,tag;
 void main(){id=surface;tag=mark;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: stoneMaterial
  })
  scene.add(new THREE.Mesh(geometry(), mat))
  makeDoor({face,side,flat})
  const door = new THREE.Mesh(geometry(),mat)
  door.position.set(...hinge)
  scene.add(door)
  let restaurant
  function setRoom(image,source) {
    shot = image
    const key = shot.dataset.counter
    const id = key === 'jimmy-johns' ? 1 : key === 'raju-omlet' ? 2 : 0
    ;[px,py,ex,photoHeight] = [
      [1495,831.49,-535/.93,1500],
      [1280,519,-620,1125],
      [1660,644,-686,1333.333]
    ][id]
    uniform.lens.value.set(px,py,ex,photoHeight)
    uniform.interior.value = id
    const photo = new THREE.Texture(source)
    photo.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy())
    photo.needsUpdate = true
    uniform.shop.value?.dispose()
    uniform.shop.value = photo
    if (restaurant) {
      scene.remove(restaurant)
      restaurant.geometry.dispose()
    }
    if (!id) shopMesh()
    else serviceLine(id === 1)
    restaurant = new THREE.Mesh(geometry(),mat)
    scene.add(restaurant)
    w = h = 0
  }
  let w=0,h=0,xPixels=0,yPixels=0,previous=-1
  const touch=matchMedia('(pointer:coarse)')

  function size(width, height) {
    const density = Math.min(devicePixelRatio, 2, Math.sqrt(2390000 / (width * height)))
    const x = Math.round(width * density), y = Math.round(height * density)
    if(width===w&&height===h&&x===xPixels&&y===yPixels)return
    w=width; h=height; xPixels=x; yPixels=y
    camera.aspect=w/h
    measureProjection()
    // In-app toolbars can change the height every frame. Leave a margin
    // above the viewport and crop it in CSS. Every visible pixel keeps the
    // same density and shader coordinates without clearing the GPU surface.
    const portrait=touch.matches&&height>width
    const spare=portrait?Math.round(Math.min(156,height*.24)*density):0
    const capacity=Math.max(y,Math.min(y+spare,Math.floor(2390000/x)))
    if(canvas.width!==x||canvas.height<y||(!portrait&&canvas.height!==y)){
      renderer.setSize(x,capacity,false)
    }
    renderer.setViewport(0,0,x,y)
    previous=-1
  }

  function draw(t, p) {
    if (t === previous) return
    previous = t;
    cameraAt(t, p);
    renderer.render(scene, camera)

  }
  async function prepare() {
    // Compile the actual entrance material before the first visible frame.
    // On browsers with parallel compilation this does not stall the scroll.
    await renderer.compileAsync(scene,camera);
    for(const texture of [wordmark,photo,grain,uniform.leaves.value,uniform.shop.value]){
      if(texture)renderer.initTexture(texture);
      await breathe();
    }
  }
  return {
    prepare,
    setRoom,
    placeTarget,
    size,
    draw,
    timing
  }
}
