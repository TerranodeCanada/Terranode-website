// A photographic interpretation of the Windsor project, with a cut through
// the storefront and the near wall. Illustrative proportions only.
export function roomModel(T, canvas, gl, muralImage) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});
  const camera=new T.OrthographicCamera(-10,10,7,-7,.1,80);
  const scene=new T.Scene();
  const pi=Math.PI;
  function group(parent=scene){const g=new T.Group();parent.add(g);return g}
  const shell=group(),old=group(),fit=group(),dining=group(),ducts=group(),rear=group(),mural=group();
  const mat=(color,more={})=>new T.MeshStandardMaterial({color,roughness:.77,...more});
  const white=mat(0xfff7e6),oat=mat(0xd7c4aa),pine=mat(0x29322e),black=mat(0x252125);
  const metal=mat(0xb1b6b3,{metalness:.29,roughness:.38}), dark=mat(0x514c47),red=mat(0xce281b,{roughness:.38});
  const vermilion=mat(0xe32818), orange=mat(0xf87513,{roughness:.38}), burnt=mat(0xac410e);
  const glow=new T.MeshBasicMaterial({color:0xfff4b1});
  const cube=new T.BoxGeometry(),pipe=new T.CylinderGeometry(1,1,1,24);
  function mesh(parent,g,m,x,y,z){const item=new T.Mesh(g,m);item.position.set(x,y,z);parent.add(item);return item}
  function box(parent,m,x,y,z,w,h,d){const item=mesh(parent,cube,m,x,y,z);item.scale.set(w,h,d);return item}
  function cylinder(parent,m,x,y,z,r,h){const item=mesh(parent,pipe,m,x,y,z);item.scale.set(r,h,r);return item}
  function tube(p,m,a,b,r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);
    const item=cylinder(p,m,0,0,0,r,dir.length());item.position.copy(start.lerp(end,.5));
    item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return item;
  }
  function texture(w,h,draw){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
  }
  const grain=texture(384,192,(c,w,h)=>{
    c.fillStyle='#bd7e47';c.fillRect(0,0,w,h);
    for(let j=0;j<180;j++){
      c.fillStyle='rgba(80,31,4,'+(.03+.12*(1+Math.sin(j*7.8))/2)+')';
      c.fillRect(0,j*1.14,192+192*Math.sin(j*3.91),1.3);
    }
    for(let j=0;j<5;j++){c.fillStyle='#3b0e0417';c.fillRect(0,j*48,w,2)}
  });
  const wood=mat(0xf9dab1,{map:grain}), ash=mat(0xf1cda0);
  const tiles=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#aca090';c.fillRect(0,0,w,h);
    for(let n=0;n<196;n++){
      const v=Math.floor(215+4*Math.sin(n*14.2));
      c.fillStyle='rgb('+v+','+(v-9)+','+(v-25)+')';c.fillRect(n%14*w/14,Math.floor(n/14)*h/14,w/14-1.1,h/14-1.1)
    }
    for(let k=0;k<4;k++){
      const g=c.createLinearGradient(0,0,0,66);g.addColorStop(0,'#301f0d35');g.addColorStop(1,'#301f0d00');
      c.fillStyle=g;c.fillRect(0,0,w,66);c.translate(w,0);c.rotate(pi/2);
    }
  });
  const floor=mat(0xfff8ef,{map:tiles});
  const fade=texture(256,256,c=>{
    const g=c.createRadialGradient(128,128,1,128,128,128);
    g.addColorStop(0,'#2b1409eb');g.addColorStop(.55,'#2b140957');g.addColorStop(1,'#2b140900');
    c.fillStyle=g;c.fillRect(0,0,256,256);
  });
  const sheet=new T.PlaneGeometry(1,1);
  function shadow(parent,x,z,w,d,strength=.55,y=.022){
    const tex=new T.MeshBasicMaterial({map:fade,opacity:strength,transparent:true,depthWrite:false});
    const f=mesh(parent,sheet,tex,x,y,z);f.scale.set(w,d,1);f.rotation.x=-pi/2;
  }
  // The layered edge is left exposed, like a model on a drawing table.
  shadow(shell,-.1,-.1,18.9,17.2,.56,-.46);
  box(shell,pine,0,-.29,0,10.65,.22,9.75);
  box(shell,oat,0,-.13,0,10.66,.15,9.75);
  box(shell,floor,0,-.026,0,10.46,.08,9.56);
  box(shell,white,-5.18,1.87,0,.15,3.76,9.54);
  box(shell,white,0,1.87,-4.69,10.4,3.76,.17);
  box(shell,pine,-5.18,3.76,0,.17,.055,9.54);
  box(shell,pine,0,3.76,-4.69,10.44,.055,.2);
  box(fit,ash,5.16,.39,0,.18,.8,9.55);
  box(shell,white,5.16,.46,0,.15,.92,9.55);
  for(let z=-4.2;z<=4.75;z+=1.15)box(fit,oat,5.06,.4,z,.018,.76,.018);
  // Cut glazing sill and the opening for the entrance.
  for(const [x,w] of [[-3.23,3.87],[2.65,4.97]]){
    box(shell,black,x,.095,4.7,w,.16,.115);
    for(const t of [-1,0,1])box(shell,black,x+t*(w-.06)/2,.25,4.7,.053,.36,.11);
    box(shell,metal,x,.024,4.56,w,.025,.14);
  }
  for(let i=0;i<4;i++)box(shell,metal,-.56,.026,4.36+i*.105,1.39,.015,.054);
  // One opening in the former back partition, as seen on the first walk.
  box(old,white,-3.07,1.55,-2.7,4.08,3.1,.13);
  box(old,white,2.62,1.55,-2.7,4.97,3.1,.13);
  box(old,white,-.445,2.7,-2.7,1.18,.8,.13);
  for(const x of [-1.03,.14])box(old,oat,x,1.158,-2.62,.07,2.31,.07);
  box(old,oat,-.445,2.3,-2.62,1.22,.08,.07);
  box(old,pine,-3.07,.105,-2.623,4.05,.145,.04);
  box(old,pine,2.62,.105,-2.623,4.91,.145,.04);
  box(old,pine,-5.07,.103,1.01,.046,.14,7.25);
  box(old,oat,0,.02,.01,10.12,.01,9.25);
  for(let i=0;i<22;i++)box(old,ash,0,.03,i*.418-4.38,10.12,.007,.012);
  shadow(old,-2.91,-2.53,6.3,1.08,.33,.042);
  shadow(old,2.5,-2.53,7.5,1.08,.33,.042);
  // Pass, stainless equipment, sloping hood, pass shelf and menu boards.
  box(rear,metal,-1.61,.55,-4.13,5.8,1.07,.81);
  box(rear,metal,-1.68,1.48,-4.575,6.72,1.44,.055);
  box(rear,dark,-1.54,1.09,-4.11,5.75,.052,.75);
  for(let x=-4;x<1;x+=.87){
    box(rear,dark,x,.48,-3.717,.72,.67,.028);
    box(rear,metal,x,.48,-3.69,.685,.64,.03);
    box(rear,white,x,.72,-3.665,.44,.034,.034);
    for(let n=0;n<6;n++)box(rear,black,x+n*.096-.23,1.142,-4.08,.051,.031,.58);
  }
  box(rear,metal,-1.6,2.25,-4.08,6.15,.38,1.05);
  box(rear,white,-1.6,2.12,-3.54,6.15,.042,.04);
  box(rear,metal,-1.6,2.7,-4.24,4.01,.55,.66);
  box(fit,white,-4.57,1.8,-3.07,1.1,3.6,.18);
  box(fit,white,-1.58,.51,-3.07,5.08,1,.18);
  box(fit,white,-1.62,3.02,-3.07,5.08,1.22,.18);
  box(fit,white,2.26,1.82,-3.07,2.82,3.62,.2);
  box(fit,white,4.45,3.1,-3.07,1.47,1.09,.2);
  box(fit,metal,-1.58,1.05,-3.07,4.97,.075,.54);
  box(fit,black,1.54,1.1,-2.58,1.03,2.18,.81);
  box(fit,dark,1.54,1.11,-2.16,.92,1.9,.05);
  for(let n=0;n<5;n++)box(fit,metal,1.54,.28+n*.35,-2.12,.9,.02,.02);
  const menu=texture(640,124,(c,w,h)=>{
    c.fillStyle='#fff9e8';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const x=i*160;c.fillStyle='#ca3723';c.fillRect(x+10,10,55,6);
      for(let j=0;j<5;j++){
       c.fillStyle='#504237';c.fillRect(x+10,30+j*17,j%2===0?67:54,3);
       c.fillStyle='#a54732';c.fillRect(x+85,30+j*17,9,3);
      }
      c.fillStyle='#de7738';c.beginPath();c.arc(x+124,70,23,0,2*pi);c.fill();
      c.fillStyle='#252329';c.fillRect(x,0,4,h);
    }
  });
  box(fit,black,-1.42,2.93,-2.932,5.43,1.08,.12);
  box(fit,mat(0xffffff,{map:menu}),-1.42,2.93,-2.855,5.37,1.02,.05);
  // A continuous illuminated reveal around the inset orange face.
  shadow(fit,-1.77,-1.50,9.8,2.55,.66);
  box(fit,dark,-1.82,.077,-1.45,5.72,.142,.83);
  box(fit,white,-1.82,.58,-1.45,5.98,.93,.86);
  box(fit,burnt,-1.82,.56,-1.006,5.8,.87,.035);
  box(fit,orange,-1.82,.57,-.98,5.73,.81,.02);
  box(fit,white,-1.82,1.077,-1.47,6.11,.096,1.012);
  box(fit,glow,-1.82,.992,-.958,5.82,.037,.055);
  for(const i of [-1,1])box(fit,glow,-1.82+2.89*i,.567,-.963,.036,.85,.035);
  for(const x of [-3.45,-.16]){
    box(fit,black,x,1.15,-1.51,.29,.045,.25);
    box(fit,dark,x,1.24,-1.46,.05,.2,.06);
    box(fit,black,x,1.38,-1.5,.4,.265,.035).rotation.x=-.21;
  }
  // The mural uses a crop of the actual, front-on wall photo.
  const print=texture(1536,672,(c,w,h)=>{
    const {naturalWidth:a,naturalHeight:b}=muralImage;
    c.drawImage(muralImage,a*.015,b*.155,a*.968,b*.61,0,0,w,h);
  });
  const face=mesh(mural,sheet,mat(0xfff9f1,{map:print}),-5.094,1.955,1.06);
  face.rotation.y=pi/2;face.scale.set(7.29,3.49,1);
  box(mural,black,-5.09,.119,1.06,.04,.208,7.34);
  const logo=texture(360,310,(c,w,h)=>{
    c.fillStyle='#fffaf0';c.fillRect(0,0,w,h);c.fillStyle='#a92419';
    c.textAlign='center';c.font='900 64px Arial';c.fillText('CHICK’N',180,145);c.fillText('VILLE',180,212);
    c.font='bold 28px Arial';c.fillText('HOT CHICKEN',180,253);
  });
  const emblem=mesh(fit,sheet,mat(0xfff7f1,{map:logo}),2.854,2.095,-2.958);emblem.scale.set(1.22,1.05,1);
  // Painted supply duct, clamps, grille slots, hangers and lighting tracks.
  cylinder(ducts,vermilion,1.52,3.54,.74,.302,7.32).rotation.x=pi/2;
  box(ducts,red,1.52,3.55,-2.77,.78,.82,.97);
  cylinder(ducts,burnt,1.52,3.54,4.41,.244,.023).rotation.x=pi/2;
  for(let j=-3;j<=3;j++)box(ducts,black,1.52,3.54+j*.051,4.425,.43-.013*j*j,.019,.01);
  for(let z=-2.2;z<4.25;z+=.77)cylinder(ducts,red,1.52,3.54,z,.313,.024).rotation.x=pi/2;
  for(const z of [-1.77,.53,3.22]){
    box(ducts,red,1.8,3.5,z,.175,.324,.695);
    for(let j=0;j<6;j++)box(ducts,burnt,1.89,3.385+j*.044,z,.018,.021,.55);
  }
  for(const x of [-4,-.65,3.87]){
    box(ducts,black,x,3.672,.69,.045,.049,7.3);
    for(let z=-2.24;z<=4.1;z+=1.44){
      cylinder(ducts,black,x,3.59,z,.026,.186);
      cylinder(ducts,black,x,3.46,z,.074,.17);
      cylinder(ducts,glow,x,3.37,z,.064,.012);
    }
  }
  // Thin bent chair rails, splayed legs and pedestal tables.
  function chair(x,z,turn,high){
    const c=group(dining);c.position.set(x,0,z);c.rotation.y=turn;
    const h=high?.765:.475,m=high?dark:red;
    shadow(c,0,0,.88,.89,.48);
    box(c,m,0,h,0,.443,.047,.423);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      tube(c,m,[sx*.221,.02,sz*.207],[sx*.164,h,sz*.152],.023);
      cylinder(c,black,sx*.221,.022,sz*.207,.024,.04);
    }
    for(const dir of [-1,1]) {
      box(c,m,dir*.198,h*.4,0,.026,.028,.4);
      box(c,m,0,h*.4,dir*.193,.399,.028,.026);
    }
    if(high)return;
    for(const side of [-1,1]){
      tube(c,m,[side*.198,h,-.174],[side*.218,h+.37,-.236],.021);
      tube(c,m,[side*.218,h+.37,-.236],[side*.16,h+.452,-.252],.021);
    }
    box(c,m,0,h+.439,-.243,.35,.056,.04);
    box(c,m,0,h+.25,-.228,.143,.35,.018).rotation.x=-.125;
  }
  function table(x,z,w,d,h){
    shadow(dining,x,z,w*1.8,d*1.68,.48);
    box(dining,wood,x,h,z,w,.078,d);
    box(dining,black,x,h-.065,z,w-.1,.05,d-.1);
    for(const dx of w>1.5?[-.86,.86]:[0]){
      box(dining,black,x+dx,.054,z,.5,.055,.5);
      cylinder(dining,black,x+dx,h/2,z,.048,h-.065);
    }
  }
  for(const side of [-1,1]) for(const z of [.18,2.77]){
    const x=side*4.23;
    table(x,z,.94,.84,.772);
    for(const dir of [-1,1])chair(x,z+dir*.679,dir>0?pi:0,false);
  }
  table(-.53,1.84,2.76,.9,1.065);
  for(const dir of [-1,1])for(const x of [-1.46,-.54,.38])chair(x,1.84+dir*.738,dir>0?pi:0,true);
  // Batch repeated components for mobile. Geometry stays fully three-dimensional.
  for(const layer of [dining,ducts,fit,rear,old,shell]){
    const batches=new Map();layer.updateMatrixWorld(true);
    layer.traverse(mesh=>{
      if(!mesh.isMesh||mesh.material.transparent)return;
      const key=mesh.geometry.uuid+mesh.material.uuid;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(mesh);
    });
    for(const items of batches.values())if(items.length>1){
      const batch=new T.InstancedMesh(items[0].geometry,items[0].material,items.length);
      items.forEach((m,i)=>{batch.setMatrixAt(i,m.matrixWorld);m.removeFromParent()});
      layer.add(batch);
    }
  }
  scene.add(new T.HemisphereLight(0xfff6e5,0xf0d6c6,1.68));
  const sun=new T.DirectionalLight(0xfff4de,2.03);sun.position.set(4,9,5);scene.add(sun);
  const rim=new T.DirectionalLight(0xfff6f2,.58);rim.position.set(-4,3,-5);scene.add(rim);
  let lastWidth=0,lastHeight=0;
  return function draw(angle,tilt,step){
    old.visible=step===0;fit.visible=rear.visible=ducts.visible=step>0;
    dining.visible=mural.visible=step===2;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w||!h)return;
    if(w!==lastWidth||h!==lastHeight){
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);
      lastWidth=w;lastHeight=h;
    }
    const ratio=w/h;
    const a=Math.abs(Math.cos(angle)),b=Math.abs(Math.sin(angle)),roomWidth=10.68*a+9.8*b;
    const height=(10.68*b+9.8*a)*Math.sin(tilt)+4.4*Math.cos(tilt);
    const size=Math.max(height*(h<360?1.295:1.105),roomWidth*1.09/ratio);
    const offset=size*(h<360?.067:.028);
    camera.top=size/2-offset;camera.bottom=-size/2-offset;
    camera.left=-size*ratio/2;camera.right=size*ratio/2;
    camera.position.set(25*Math.sin(angle)*Math.cos(tilt),1.65+25*Math.sin(tilt),25*Math.cos(angle)*Math.cos(tilt));
    camera.lookAt(0,1.65,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
  };
}
