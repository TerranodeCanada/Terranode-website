import * as T from './assets/vendor/three-170.js';
import {ease,mix} from './counter-camera.js';
import {batch} from './rouge-geometry.js';

// Stay on the garden side until the roof has opened. Travel around the
// exposed right side of the foundation, beside the actual stair and door.
const track=[
  [0,   -.027,.026,10.97,-2.015,2.488,-.111,6.29,5.09,0,0],
  [.104,-.027,.026,10.75,-2.015,2.488,-.144,6.274,5.09,0,0],
  [.16,-.094,.087,10.78,-2.09,2.506,-.379,6.37,5.916,.027,.023],
  [.212,-.298,.402,11.734,-2.249,2.64,-1.806,9.44,8.959,.059,.031],
  [.272,-.444,.741,15.778,-2.217,3.568,-2.804,14.701,12.532,.09,.018],
  [.326,-.17,.723,20.179,-1.318,3.163,-3.366,19.183,17.608,.088,.019],
  [.378,.279,.381,25.536,.357,2.875,-4.112,20.966,22.684,.064,.037],
  [.42,.792,.157,22.811,2.236,1.446,-5.646,16.937,21.756,.086,.037],
  [.459,1.046,.213,16.115,3.512,-.665,-6.536,10.661,13.136,.105,.054],
  [.502,1.226,.349,10.344,4.443,-1.154,-6.937,6.92,8.699,.101,.041],
  [.553,1.574,.446,9.142,4.773,-1.327,-7.109,6.086,7.701,.116,.053],
  [.594,1.762,.535,11.68,4.436,-1.376,-7.072,7.118,9.321,.096,.046],
  [.646,1.272,.292,21.656,1.933,.909,-5.745,16.53,20.108,.074,.027],
  [.699,.619,.329,29.051,-.125,2.388,-3.287,22.27,26.348,.079,.017],
  [.753,.036,.347,29.392,-.46,1.376,-2.758,20.935,24.842,.083,.022],
  [.81,-.31,.323,29.623,-.548,1.003,-2.588,19.793,24.715,.045,.027],
  [.88,-.43,.353,31.2,-.392,1.049,-2.674,17.397,24.742,0,0]
];

function detail(r){
  const {box,top,slanted,roof,stair}=r;
  const curb=new T.Group(),treads=new T.Group(),handles=new T.Group();
  const bronze=0xa68054;
  for(const z of [-3.617,-1.743])slanted(curb,bronze,-2.969,-1.244,z,.044,.411,.025);
  for(const x of [-2.969,-1.244])box(curb,bronze,x,top(x)+.409,-2.678,.036,.026,1.894);
  // A single bevel at each cast nosing catches the travelling line of light.
  for(let j=0;j<8;j++){
    const z=-6.673-j*.358,y=-2.72+.293+(j+1)*.221;
    box(treads,0xedd9b2,5.35,y-.006,z+.196,1.56,.027,.025);
    box(treads,0x645c51,5.35,y-.044,z+.174,1.56,.03,.021);
  }
  for(const z of [-5.95,-5.571,-5.192])box(handles,0xb6ae9b,5.339,-2.411,z,1.536,.007,.016);
  for(const g of [curb,treads,handles])batch(T,g);
  roof.add(curb);
  stair.add(treads,handles);
  // The light well follows the skylight curb while the roof separates.
  const positions=[];
  const corners=[[-2.87,-3.53],[-1.36,-3.53],[-1.36,-1.84],[-2.87,-1.84]];
  for(let i=0;i<4;i++){
    const [x,z]=corners[i],[a,b]=corners[(i+1)%4];
    positions.push(x,top(x),z,a,top(a),b,a+.71,.033,b+.482,x,top(x),z,a+.71,.033,b+.482,x+.71,.033,z+.482);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{power:{value:0},height:{value:0}},
    vertexShader:`varying vec3 q;uniform float height;void main(){
      q=position;q.y+=step(1.,position.y)*height;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`,
    fragmentShader:`varying vec3 q;uniform float power;void main(){
      float ray=.28+.12*pow(abs(sin(8.*q.x+q.y*1.09)),4.);
      gl_FragColor=vec4(1.,.864,.562,ray*power*(.54+.46*smoothstep(.01,5.,q.y)));
    }`});
  const light=new T.Mesh(geo,mat);light.frustumCulled=false;r.scene.add(light);
  // Fine strata follow the cut perimeter. They terminate at the same
  // grade as the walkout, so the paving has a legible edge on the return.
  const plinth=new T.Group();
  for(const [y,d,c] of [[-.588,.099,0x69513c],[-.644,.026,bronze],[-1.335,.018,0x846b50],
    [-2.38,.018,0x98785e],[-2.841,.289,0x504a43],[-3.012,.081,bronze]])
    box(plinth,c,-.02,y,-3.39,13.845,d,17.219);
  batch(T,plinth);
  r.terrain.add(plinth);
  // Plumb lines connect the four corners to the matching upper slab while
  // the camera rounds the house. They end as soon as it clears the section.
  const lines=new T.BufferGeometry(),positions3=new Float32Array(4*6);
  lines.setAttribute('position',new T.BufferAttribute(positions3,3));
  const pins=new T.LineSegments(lines,new T.LineDashedMaterial({color:0xffdaa3,transparent:true,
    depthWrite:false,dashSize:.161,gapSize:.087}));
  pins.frustumCulled=false;r.scene.add(pins);
  return (level,height,section,high,push)=>{
    pins.visible=section>.025&&section<.924;
    if(pins.visible){
      let n=0;
      for(const x of [-4.55,4.51])for(const z of [-2.518,-10.812]){
        positions3.set([x,-.04,z,x,high-.126,z-push],n);
        n+=6;
      }
      lines.attributes.position.needsUpdate=true;
      pins.computeLineDistances();
      pins.material.opacity=.673*ease(.025,.132,section)*(1-ease(.762,.924,section));
    }
    light.visible=level>.001;
    mat.uniforms.power.value=level*.716;
    mat.uniforms.height.value=height;
  };
}

export function garden(room){
  const {main,terrace,garden,terrain,slab,deck,frame,roof,ribs,cladding,windows,base,inside,stair,forms,
    shutter,leaf,cut,ground,sun,sky,fill}=room;
  const light=detail(room);
  shutter.visible=false;
  const upper=[main,terrace,garden,slab,deck,frame,roof,ribs,cladding,windows];
  return {arc:.521,move(state,t){
    const flying=!!state.stage&&t<.877;
    const open=flying?ease(.175,.277,t)*(1-ease(.298,.391,t)):state.layers;
    const section=flying?ease(.316,.482,t)*(1-ease(.585,.722,t)):state.cut;
    const day=ease(.14,.247,t)*(1-ease(.351,.48,t));
    const high=section*section*(flying?10.526:18.668);
    const push=section*section*.731;
    for(const group of upper){
      group.visible=section<.999;
      group.position.y=high;
      group.position.z=-push;
    }
    cladding.position.set(-.883*open,high,open*1.354-push);
    windows.position.set(.02,high+.032*open,open*.636-push);
    roof.position.y=high+open*2.447;
    ribs.position.y=high+open*.94;
    light(Math.max(day*open,state.layers),roof.position.y,section,high,push);
    const remove=ease(.005,.168,section);
    terrain.scale.y=Math.max(.001,1-remove);
    terrain.position.y=-.389*remove;
    terrain.visible=remove<.993;
    for(const g of [base,inside,stair,leaf])g.visible=section>.032;
    // The timber forms cast the stair in place. Draw them away from the
    // treads before the camera reaches the landing.
    const formsLift=ease(.419,.456,t);
    forms.visible=t>.311&&t<.456&&section>.033;
    forms.position.x=4.17*formsLift;
    forms.position.y=-2.71*formsLift;
    forms.scale.set(1-formsLift*.717,Math.max(.018,1-formsLift),1);
    const reveal=ease(.218,.717,section);
    cut.visible=section>.01&&reveal<.994;
    cut.position.y=-2.72*reveal;
    leaf.rotation.y=-1.214*(flying?ease(.501,.576,t)*(1-ease(.606,.655,t)):state.cut);
    ground.position.y=-3.209;
    ground.material.opacity=.158*(1-section);
    ground.scale.set(.895,.885,1);
    sun.intensity=2.09-.36*section;
    sky.intensity=1.324-.143*section;
    fill.intensity=.828+.082*section;
    const tilt=.358+.282*state.cut+.118*state.layers;
    const end=[state.angle,tilt,31.2,-.392+1.281*state.cut,-.021-1.317*state.cut+.211*state.layers,
      -2.674-4.12*state.cut,mix(19.441,12.628,state.cut)+1.984*state.layers,mix(25.175,17.935,state.cut)];
    const pivot=leaf.localToWorld(new T.Vector3(.069,0,.493));
    return {track,end,shadow:[open,section,formsLift,leaf.rotation.y].join('/'),
      shade:[.861*ease(.158,.269,t)*(1-ease(.386,.509,t))+.609*ease(.578,.65,t)*(1-ease(.66,.759,t)),
        9.39-9.76*ease(.148,.274,t)+.178*ease(.315,.425,t)-.54*ease(.561,.631,t)+10.646*ease(.627,.735,t),
        day+.154,1-ease(.437,.598,t)],ground:[.39,-3.392,-4.081,1.542],exterior:ease(.125,.289,t),
      anchors:[[5.431,-.818,-9.113],[4.616,-.806,-7.142],pivot.toArray()]};
  }};
}
