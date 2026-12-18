import * as T from './assets/vendor/three-170.js';

const pi=Math.PI, half=pi/2;
const group = parent => { const g=new T.Group(); parent.add(g); return g; };
const mat=(color,options)=>new T.MeshStandardMaterial({color,roughness:.64,...options});
const unit=new T.BoxGeometry();
function piece(parent,geo,material,x=0,y=0,z=0){
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);
  m.castShadow=m.receiveShadow=!material.transparent && !material.isMeshBasicMaterial;
  parent.add(m);
  return m;
}
function block(g,m,x,y,z,w,h,d){
  const obj=piece(g,unit,m,x,y,z);
  obj.scale.set(w,h,d);
  return obj;
}
function tube(g,m,x,y,z,r,h,top=r,n=18){
  return piece(g,new T.CylinderGeometry(top,r,h,n),m,x,y,z);
}
function map(w,h,draw){
  const canvas=typeof document==='undefined' ? new OffscreenCanvas(w,h) : document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const result=new T.CanvasTexture(canvas);
  result.colorSpace=T.SRGBColorSpace;
  result.wrapS=result.wrapT=T.RepeatWrapping;
  result.anisotropy=4;
  return result;
}
function surface(g,m,x,y,z,w,h,turn=0){
  const obj=piece(g,new T.PlaneGeometry(w,h),m,x,y,z);
  obj.rotation.y=turn;
  obj.castShadow=false;
  return obj;
}

// Merge rigid, opaque pieces in each movable assembly by finish, including
// all individual tins, tile joints, menu housings and steel tracks.
function join(g){
  const groups=new Map();
  g.updateWorldMatrix(true,true);
  const inverse=g.matrixWorld.clone().invert();
  g.traverse(obj=>{
    if(!obj.isMesh || obj.material.transparent || obj.isInstancedMesh) return;
    if(!groups.has(obj.material))groups.set(obj.material,[]);
    groups.get(obj.material).push(obj);
  });
  for(const [m,parts] of groups){
    if(parts.length<2) continue;
    const xyz=[],normals=[],uv=[],indices=[];
    for(const part of parts){
      const geo=part.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld));
      const start=xyz.length/3;
      const count=geo.index?.count ?? geo.attributes.position.count;
      for(let n=0;n<count;n++)indices.push(start+(geo.index?geo.index.array[n]:n));
      for(const [array,field] of [[xyz,'position'],[normals,'normal'],[uv,'uv']]){
        for(const v of geo.attributes[field].array)array.push(v);
      }
      part.removeFromParent();
      geo.dispose();
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    piece(g,geo,m);
  }
}
function spot(g,m,x,z,w,d,y=.006){
  surface(g,m.shadow,x,y,z,w,d).rotation.x=-half;
}
function cabinet(g,m,x,y,z,w,d){
  block(g,m.trim,x,y+.052,z,w-.055,.104,d-.045);
  block(g,m.steel,x,y+.469,z,w,.738,d);
  block(g,m.steel,x,y+.863,z,w+.01,.056,d+.028);
  const count=Math.ceil(w/.71);
  for(let i=0;i<count;i++){
    const a=x-w*.5+(i+.5)*w/count;
    block(g,m.graphite,a,y+.47,z+d/2+.009,w/count-.005,.707,.015);
    block(g,m.steel,a,y+.47,z+d/2+.022,w/count-.023,.68,.017);
    block(g,m.graphite,a,y+.746,z+d/2+.04,w/count*.78,.035,.027);
    block(g,m.steel,a,y+.76,z+d/2+.062,w/count*.79,.017,.062);
  }
}

export { pi, half, group, mat, piece, block, tube, map, surface, join, spot, cabinet };
