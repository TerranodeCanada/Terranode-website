// London, Ontario. The warm underside, vermilion inner return and white
// rolled lip are separate extrusions. Three wires carry the upper casing.
// A single frame parameter drives camera, separation and the light circuit.
import * as T from './assets/vendor/three-170.js';
const tau=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(n,1));
const smooth=(a,b,t)=>{const n=clamp((t-a)/(b-a));return n*n*(3-2*n)};
const vec=(r,i,y)=>new T.Vector3(r*Math.cos(i*tau/6),y,r*Math.sin(i*tau/6));
export function pendants(host){
  const canvas=document.createElement('canvas');canvas.className='nd-lamp';canvas.setAttribute('aria-hidden','true');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(31,1,.05,40);
  renderer.setClearColor(0,0);
  const part=(group,geo,mat)=>{
    const mesh=new T.Mesh(geo,mat);group.add(mesh);return mesh;
  };
  const material=(color,props={})=>new T.MeshStandardMaterial({color,roughness:.42,metalness:.16,side:T.DoubleSide,...props});
  // Build six mitred sides from a closed radial profile. Faceted normals
  // keep the stepped edges visible even when the plates meet.
  function hex(parent,profile,mat){
    const positions=[],uv=[];
    for(let i=0;i<6;i++){
      for(let j=0;j<profile.length;j++){
        const [r,y]=profile[j],[s,h]=profile[(j+1)%profile.length];
        const a=vec(r,i,y),b=vec(r,i+1,y),c=vec(s,i+1,h),d=vec(s,i,h);
        for(const p of [a,b,c,a,c,d])positions.push(p.x,p.y,p.z);
        uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    return part(parent,g,mat);
  }
  const group=parent=>{const o=new T.Group();parent.add(o);return o};
  const ivory=material(0xf5f1e8,{roughness:.33});
  const red=material(0xc82709,{roughness:.27,emissive:0x7a1805});
  const top=material(0x5e645e,{metalness:.58});
  const alu=material(0xc9bca5,{metalness:.76,roughness:.26});
  const inset=material(0x47362a);
  const lens=material(0xffeacf,{emissive:0xffda9c,roughness:.2,metalness:0});
  const bronze=material(0xe19e4d,{roughness:.39,metalness:.53});
  const cylinder=new T.CylinderGeometry(1,1,1,12);
  const rod=(group,r,i,y,radius,h,mat)=>{
    const o=part(group,cylinder,mat);o.position.copy(vec(r,i,y));o.scale.set(radius,h,radius);return o;
  };
  // Soft glare along a narrow opal diffuser. The texture contains only
  // a radial light falloff, with no photographic content.
  const tex=document.createElement('canvas');tex.width=tex.height=96;
  const cx=tex.getContext('2d'),grad=cx.createRadialGradient(48,48,0,48,48,48);
  for(const [p,a] of [[0,.9],[.16,.47],[.39,.14],[.74,.03],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')');
  cx.fillStyle=grad;cx.fillRect(0,0,96,96);
  const shine=new T.SpriteMaterial({map:new T.CanvasTexture(tex),color:0xffbf73,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const rigs=[];
  function fixture(x,y,z,size,hero){
    const root=group(scene),cap=group(root),paint=group(root),ring=group(root);
    root.position.set(x,y,z);root.scale.setScalar(size);
    // folded metal housing, inner return, retaining lip, carrier and lens
    hex(cap,[[.88,.124],[.982,.124],[1,.109],[1,-.097],[.99,-.107],[.974,-.107],[.974,.092],[.88,.092]],ivory);
    hex(cap,[[.896,.119],[.982,.119],[.973,.128],[.896,.128]],top);
    hex(cap,[[.867,.108],[.892,.108],[.892,.084],[.867,.084]],alu);
    hex(paint,[[.842,.092],[.87,.092],[.87,-.106],[.859,-.116],[.843,-.116],[.834,-.107],[.834,.082]],red);
    hex(paint,[[.837,.091],[.858,.091],[.859,.097],[.839,.097]],bronze);
    hex(ring,[[.843,-.088],[.98,-.088],[.98,-.106],[.843,-.106]],inset);
    hex(ring,[[.844,-.1],[.993,-.1],[.993,-.132],[.982,-.14],[.844,-.14]],ivory);
    hex(ring,[[.862,-.137],[.97,-.137],[.97,-.151],[.964,-.157],[.865,-.157],[.862,-.147]],lens);
    if(hero){
      for(const i of [0,1,2,3,4,5]){
        rod(cap,.942,i,.136,.015,.021,alu);
        rod(paint,.85,i,.093,.009,.039,bronze);
        rod(ring,.918,i,-.065,.015,.047,alu);
        rod(ring,.918,i,-.041,.011,.007,bronze);
        for(let j=0;j<8;j++){
          const sprite=new T.Sprite(shine);
          sprite.position.copy(vec(.92,i,-.164).lerp(vec(.92,i+1,-.164),j/8));sprite.scale.setScalar(.59);
          ring.add(sprite);
        }
      }
    }
    const guides=[];
    for(const i of [1,3,5]){
      rod(cap,.922,i,.158,.023,.069,top);
      rod(cap,.922,i,.192,.013,.022,alu);
      rod(cap,.922,i,.983,.004,1.65,alu);
      if(hero){
        const guide=new T.Line(new T.BufferGeometry().setFromPoints([vec(.91,i,-.083),vec(.91,i,-.97)]),
          new T.LineDashedMaterial({color:0xffd49b,transparent:true,dashSize:.029,gapSize:.024}));
        guide.computeLineDistances();guides.push(guide);root.add(guide);
      }
    }
    rigs.push({root,cap,paint,ring,guides});
  }
  fixture(0,0,0,1,true);
  fixture(-2.35,.06,-1.5,.66,false);
  fixture(.87,.37,-2.25,.57,false);
  const sun=new T.DirectionalLight(0xfff3d7,2.37);sun.position.set(-2,4,3);
  const cool=new T.DirectionalLight(0xd8eaff,1.39);cool.position.set(3,.54,-2);
  const fill=new T.HemisphereLight(0xfffbf2,0xc5cbd2,1.15);
  const bounce=new T.PointLight(0xffc18c,1.1,4.5,2);
  scene.add(sun,cool,fill,bounce);
  let lost=false,prev='',key='';
  canvas.addEventListener('webglcontextlost',()=>{lost=true;host.classList.remove('nd-lit')});
  host.prepend(canvas);
  // Compile while the cover photograph is still on screen. Reuse the
  // measured size through each turn rather than forcing a layout per draw.
  renderer.compileAsync(scene,camera).catch(()=>{});
  let width=0,height=0;
  new ResizeObserver(([{contentRect:r}])=>{
    width=Math.round(r.width);height=Math.round(r.height);
  }).observe(canvas);
  function draw(p,t){
    if(lost)return false;
    const w=width||canvas.clientWidth,h=height||canvas.clientHeight;
    if(!w||!h)return false;
    const mark=w+'x'+h;
    if(prev!==mark){
      const ratio=Math.min(devicePixelRatio*1.14,2,1580/w,1230/h);
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
      camera.aspect=w/h;camera.updateProjectionMatrix();prev=mark;
    }
    const next=mark+' '+p.toFixed(4)+' '+t.toFixed(4);
    if(next===key)return true;
    key=next;
    const end=smooth(.42,.98,p),on=.16+.84*smooth(.28,.89,p);
    const yaw=-.51+.97*p;
    const pitch=.49+.28*smooth(.02,.91,p)-.22*t;
    const radius=(3.52+t*.88+end*.46)*Math.max(1,1.39/camera.aspect);
    const r=radius*Math.cos(pitch);
    camera.position.set(r*Math.sin(yaw),-radius*Math.sin(pitch),r*Math.cos(yaw));
    camera.lookAt(0,t*-.032+.055,0);
    const main=rigs[0];main.root.rotation.y=.16+.19*p;
    main.cap.position.y=t*.39;
    main.paint.position.y=-t*.057;
    main.ring.position.y=-.54*(t*(1.12-.12*t));
    for(const guide of main.guides){guide.scale.y=t;guide.position.y=t*.32;guide.material.opacity=t*.6}
    for(const [j,a] of rigs.slice(1).entries()){
      a.root.position.y=(j?.36:.23)+t*2.4;
      a.root.scale.setScalar((j?.57:.66)*(1-smooth(0,.7,t)*.995));
      a.root.visible=t<.7;
      a.root.rotation.y=-.21+.32*j;
    }
    red.emissiveIntensity=.04+.54*on*(1-t*.72);
    lens.emissiveIntensity=.18+2.82*on;
    shine.opacity=(.07+.15*on)*(1-t*.46);
    bounce.intensity=.43+1.22*on;
    bounce.position.set(.22,main.ring.position.y-.41,.15);
    renderer.render(scene,camera);
    return true;
  }
  return {draw};
}

// On the full case page the camera has already risen past the bulkhead.
// Cut to the pendant from below, then return to the matching hexagons
// on the service line. The existing chapter still controls transport.
export function london(film,beat){
  const stage=document.createElement('div'),room=document.createElement('div');
  stage.className='mp-ceiling';stage.setAttribute('aria-hidden','true');
  stage.append(room);
  const rig=pendants(room);
  const [tag,head,body]=[beat.querySelector('.jv-tag span:last-child'),beat.querySelector('h2'),beat.querySelector('p')];
  const original=[tag.textContent,head.innerHTML,body.textContent];
  film.querySelector('.jv-desk').append(stage);
  let visible=false;
  return u=>{
    const phase=clamp((u-.636)/.255);
    const strength=smooth(0,.24,phase)*(1-smooth(.78,1,phase));
    const distance=smooth(.135,.51,phase)*(1-smooth(.56,.896,phase));
    const active=!!strength&&rig.draw(phase,distance);
    stage.style.opacity=active?strength:0;
    if(active===visible)return;
    visible=active;
    film.classList.toggle('mp-inside',visible);
    tag.textContent=visible?'Overhead':original[0];
    head.innerHTML=visible?'A rim of <em>red.</em>':original[1];
    body.textContent=visible?'Look up through the centre. A fine line of light catches the red inside each pendant.':original[2];
  };
}
