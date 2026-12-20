// Etobicoke cutaway: the blue faceted ceiling, window seating, planted wall,
// mural and ribbed counter follow the relationships visible in the album.
export async function makeRoom(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setClearColor(0x000000,0);
 renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,5,-5,.1,100);
 const group=()=>{const g=new T.Group();scene.add(g);return g};
 const floor=group(),back=group(),roof=group();
 const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.75,...o});
 const white=mat(0xf2f2e9),ivory=mat(0xe7e5d8),dark=mat(0x223138),slat=mat(0x20282a),blue=mat(0x7299b7),deepBlue=mat(0x476d89),gold=mat(0xc7a163,{metalness:.42,roughness:.4}),green=mat(0x244b39),glass=mat(0xc7e1e7,{transparent:true,opacity:.28,roughness:.15,metalness:.1});
 const boxGeo=new T.BoxGeometry(1,1,1),cylGeo=new T.CylinderGeometry(1,1,1,16);
 function box(g,m,x,y,z,w,h,d){const q=new T.Mesh(boxGeo,m);q.position.set(x,y,z);q.scale.set(w,h,d);g.add(q);return q}
 function cyl(g,m,x,y,z,r,h){const q=new T.Mesh(cylGeo,m);q.position.set(x,y,z);q.scale.set(r,h,r);g.add(q);return q}
 function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
 const floorMap=tex(1024,1024,(c,w,h)=>{c.fillStyle='#d5d1c4';c.fillRect(0,0,w,h);c.strokeStyle='#bbb9ad';c.lineWidth=2;c.save();c.translate(512,512);c.rotate(-Math.PI/4);for(let y=-1100;y<1100;y+=54){c.beginPath();c.moveTo(-1200,y);c.lineTo(1200,y);c.stroke();for(let x=-1200+(Math.floor(y/54)%2)*130;x<1200;x+=260){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+54);c.stroke()}}c.restore()});
 const floorMat=mat(0xffffff,{map:floorMap});
 box(floor,ivory,0,-.13,0,9,.23,6.8);box(floor,dark,0,-.255,0,9.04,.04,6.84);
 const flooring=new T.Mesh(new T.PlaneGeometry(8.9,6.7),floorMat);flooring.rotation.x=-Math.PI/2;flooring.position.y=.002;floor.add(flooring);
 // Back wall: planted crest to the left, food mural in the middle, counter right.
 box(back,white,0,1.62,-3.28,9,3.24,.14);box(back,slat,-.78,2.12,-3.18,5.7,2.15,.08);
 for(let x=-3.6;x<2.05;x+=.095)box(back,gold,x,2.12,-3.125,.012,2.13,.018);
 box(back,green,-3.58,2.05,-3.07,1.45,2.1,.18);
 const plants=tex(512,512,(c,w,h)=>{c.fillStyle='#213d2c';c.fillRect(0,0,w,h);let seed=41;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);for(let i=0;i<2200;i++){const x=rnd()*w,y=rnd()*h;c.fillStyle=['#284a2d','#335b38','#4e6b3c','#67804b','#2e5032'][i%5];c.beginPath();c.ellipse(x,y,2+rnd()*7,3+rnd()*13,rnd()*3,0,7);c.fill()}c.fillStyle='#edc354';c.strokeStyle='#a33127';c.lineWidth=7;c.beginPath();c.moveTo(256,142);c.lineTo(324,160);c.lineTo(315,235);c.quadraticCurveTo(300,284,256,310);c.quadraticCurveTo(212,284,197,235);c.lineTo(188,160);c.closePath();c.fill();c.stroke();c.fillStyle='#a33127';c.font='bold 92px Georgia';c.textAlign='center';c.fillText('JB',256,252)});
 const plant=new T.Mesh(new T.PlaneGeometry(1.43,2.08),mat(0xffffff,{map:plants}));plant.position.set(-3.58,2.05,-2.97);back.add(plant);
 // Actual mural crop, projected directly from the project photograph.
 let muralMap;try{muralMap=await new T.TextureLoader().loadAsync('assets/stories/jay-eto-mural-source.webp')}catch(error){renderer.dispose();throw error}muralMap.colorSpace=T.SRGBColorSpace;muralMap.offset.set(.184,.487);muralMap.repeat.set(.296,.126);muralMap.needsUpdate=true;
 const mural=new T.Mesh(new T.PlaneGeometry(4.13,.9),new T.MeshBasicMaterial({map:muralMap}));mural.position.set(-.78,2.43,-3.115);back.add(mural);
 // Service counter is alongside the mural, as in the photographs.
 box(floor,slat,2.95,.51,-2.16,2.86,1.02,.84);box(floor,white,2.95,1.055,-2.16,2.98,.09,.95);
 for(let x=1.56;x<4.34;x+=.09)box(floor,gold,x,.51,-1.73,.014,1,.016);
 box(back,white,2.99,2.19,-3.16,2.77,2.06,.04);
 for(let i=0;i<3;i++){box(back,dark,2.06+i*.89,2.48,-3.11,.83,.52,.04);for(let j=0;j<4;j++)box(back,j%2?ivory:gold,2.06+i*.89,2.64-j*.083,-3.08,.65,.017,.012)}
 box(floor,dark,2.42,1.22,-2.12,.35,.27,.13).rotation.x=-.25;
 // Blue wall banquettes and brass-legged tables.
 function table(x,z){box(floor,white,x,.75,z,1.04,.07,.76);cyl(floor,gold,x,.4,z,.055,.68);box(floor,gold,x,.06,z,.42,.05,.42)}
 const backGeo=new T.CylinderGeometry(.29,.27,.42,18,1,true,-1.4,2.8);
 const inner=mat(0xf7f4e9,{side:T.DoubleSide}),outer=mat(0x6f98b9,{side:T.DoubleSide});
 function chair(x,z,angle){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;floor.add(g);cyl(g,white,0,.42,0,.28,.08);const shell=new T.Mesh(backGeo,outer);shell.position.y=.67;g.add(shell);const inside=new T.Mesh(backGeo,inner);inside.position.y=.67;inside.scale.set(.94,.97,.94);g.add(inside);for(const xx of [-.16,.16])for(const zz of [-.15,.15]){cyl(g,dark,xx,.2,zz,.018,.4);cyl(g,gold,xx,.04,zz,.02,.07)}}
 for(let i=0;i<3;i++){const x=-2.75+i*1.48;box(floor,ivory,x,.25,-2.73,1.32,.49,.7);box(floor,blue,x,.51,-2.72,1.28,.12,.68);box(floor,blue,x,.9,-3.0,1.28,.75,.12);for(let y=.65;y<1.1;y+=.2)box(floor,deepBlue,x,y,-2.92,1.25,.017,.012);table(x,-2.03);chair(x-.28,-1.4,Math.PI);chair(x+.28,-1.4,Math.PI)}
 for(let x of [-2.6,-.9,.8]){table(x,.35);chair(x-.26,-.29,0);chair(x+.26,-.29,0);chair(x-.26,.98,Math.PI);chair(x+.26,.98,Math.PI)}
 // Low window wall and booth seating, cut away for a clear interior view.
 box(floor,dark,0,.1,3.25,9,.2,.1);for(let x=-4.4;x<=4.4;x+=1.75){box(floor,dark,x,.86,3.25,.05,1.72,.08);box(floor,glass,x+.86,.82,3.25,1.65,1.55,.025)}
 for(let x of [-3.1,-1.25,.6]){box(floor,ivory,x,.22,2.82,1.3,.44,.6);box(floor,blue,x,.48,2.81,1.28,.12,.59);box(floor,blue,x,.82,3.05,1.28,.68,.12)}
 // The ceiling is an eight-sided blue border with light trim, lifted for inspection.
 const outline=[[-2.65,-1.15],[-2,-1.8],[1.48,-1.8],[2.18,-1.15],[2.18,1.1],[1.48,1.75],[-2,1.75],[-2.65,1.1]];
 function ring(scale,m,y,height){const shape=new T.Shape();outline.forEach(([x,z],i)=>shape[i?'lineTo':'moveTo'](x*scale,z*scale));shape.closePath();const hole=new T.Path();[...outline].reverse().forEach(([x,z],i)=>hole[i?'lineTo':'moveTo'](x*(scale-.09),z*(scale-.09)));hole.closePath();shape.holes.push(hole);const geo=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});const mesh=new T.Mesh(geo,m);mesh.rotation.x=Math.PI/2;mesh.position.set(-.6,y,.05);roof.add(mesh)}
 ring(1,white,3.35,.12);ring(.97,deepBlue,3.48,.26);ring(.87,white,3.51,.05);
 const inset=new T.Shape();outline.forEach(([x,z],i)=>inset[i?'lineTo':'moveTo'](x*.76,z*.76));inset.closePath();const insetMesh=new T.Mesh(new T.ShapeGeometry(inset),mat(0xf2f2e9,{side:T.DoubleSide}));insetMesh.rotation.x=Math.PI/2;insetMesh.position.set(-.6,3.485,.05);roof.add(insetMesh);
 for(let x=-2;x<=1.5;x+=.55){box(roof,ivory,x-.6,3.49,.05,.018,.025,2.55)}
 for(let z=-1.15;z<=1.2;z+=.55)box(roof,ivory,-.6,3.49,z,3.55,.025,.018);
 scene.add(new T.HemisphereLight(0xeef8ff,0xb4a58b,2.2));const sun=new T.DirectionalLight(0xfff7e9,2.2);sun.position.set(2,9,5);scene.add(sun);const fill=new T.DirectionalLight(0xc9e2ff,1.25);fill.position.set(-6,4,-4);scene.add(fill);
 function render(state){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const dpr=Math.min(devicePixelRatio||1,1.7,2000/Math.max(w,h));renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);roof.position.y=state.lift*2.4;const angle=state.angle,tilt=state.tilt;const cx=state.cx,cy=state.cy,cz=state.cz;camera.position.set(cx+18*Math.sin(angle)*Math.cos(tilt),cy+18*Math.sin(tilt),cz+18*Math.cos(angle)*Math.cos(tilt));camera.lookAt(cx,cy,cz);let span=state.span/state.zoom,aspect=w/h;span*=Math.max(1,1.35/aspect);camera.left=-span*aspect;camera.right=span*aspect;camera.top=span;camera.bottom=-span;camera.updateProjectionMatrix();renderer.render(scene,camera)}
 function dispose(){const geometries=new Set(),materials=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){materials.add(m);if(m.map)textures.add(m.map)}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose()}
 return {render,dispose};
}
