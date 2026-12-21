// Combine static meshes by material so that rotating the study is inexpensive.
export function batch(T, root) {
  root.updateMatrixWorld(true);
  let parts=new Map();
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    if(!parts.has(obj.material))parts.set(obj.material,{position:[],normal:[],uv:[],index:[]});
    const target=parts.get(obj.material),geo=obj.geometry.clone().applyMatrix4(obj.matrixWorld);
    const offset=target.position.length/3;
    for(const key of ['position','normal','uv'])for(const v of geo.attributes[key].array)target[key].push(v);
    if(geo.index)for(const k of geo.index.array)target.index.push(k+offset);
    else for(let i=0;i<geo.attributes.position.count;i++)target.index.push(offset+i);
    geo.dispose()
  });
  root.clear();
  for(const [mat,info] of parts.entries()){
    const geo=new T.BufferGeometry();geo.setIndex(info.index);
    for(const key of ['position','normal','uv'])geo.setAttribute(key,new T.Float32BufferAttribute(info[key],key==='uv'?2:3));
    root.add(new T.Mesh(geo,mat))
  }
}
