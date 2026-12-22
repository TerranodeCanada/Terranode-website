import {each} from './fitout-kit.js';
const half=Math.PI/2;
// Uxbridge • A101a plan, A103 equipment, A200 elevations and the April site record.
// Local datum at the intersection of the two inside storefront lines.
export function brock(k){
 const {g,m,b,c,place,partition:wall,windowBay:windows,run,floor,shadow,railing,table,chair,booth,cabinet,shelf,wells,guard,pos,sink,track,conduit,print,surface}=k;
 const {black,iron,dark,metal,alum,red,sage,wall:plaster,bone,light,chrome,glass,maple,oak,tile,ivory,shine}=m;
 const W=36+1/12,dx=9+8/12,dz=14+6.5/12,to=dx+21+11/12;
 const counter=dz+4+2.5/12;
 floor([[5,0],[W,0],[W,47.3],[30.87,47.3],[30.87,46.65],[18,46.65],[18,42.52],[9.04,42.52],[9.04,37.53],[5.19,37.53],[0,32.39],[0,5],[5,5]]);
 // Routing is an interpretation of the site photos, not a surveyed drain run.
 conduit([[.5,-1.26,20],[4,-1.26,20],[8.9,-1.26,24.9],[22,-1.26,24.9],[25,-1.26,27.9],[34.1,-1.26,27.9]]);
 for(const [x,z,zz] of [[9,24.9,29],[13.72,24.9,26.2],[16,24.9,31.18],[20,24.9,20.14],[25,27.9,38.32],[31.2,27.9,26.75]]){
   conduit([[x,-1.26,z],[x,-1.26,zz],[x,.03,zz]],.124)
 }
 for(const [x,z,u,v] of [[0,5,0,8.9],[0,13.7,0,19],[0,30.46,0,32.39],[0,32.39,5.19,37.53],[5.19,37.53,9.04,37.53],[9.04,37.53,9.04,39.4],[9.04,42.52,18,42.52],[18,42.52,18,46.65],[18,46.65,30.87,46.65],[30.87,47.3,W,47.3],[W,47.3,W,43.7],[W,40.45,W,0],[W,0,34.6,0],[30.62,0,29.8,0],[19.54,0,13.88,0],[9.21,0,5,0]])wall(x,z,u,v,4,plaster,.45,g.skin);
 windows(0,5,5,5,1,true);windows(5,5,5,0,1,true);windows(0,8.9,0,13.7,1);windows(0,19,0,30.46,2);
 windows(9.21,0,13.88,0,1);windows(19.54,0,29.8,0,3);windows(30.62,0,34.6,0,1);
 for(const x of [17.19,35.25])b(g.skin,plaster,x,3,.48,1.28,6,.95);
 for(const row of [[4.11,23.24,4.11,26.12],[4.11,26.12,14.58,26.12],[14.58,26.12,14.58,32.18],[6.08,32.28,14.58,32.28],[8.93,32.28,8.93,37.54],[3.81,30.14,6.08,32.28],[30.87,42.54,30.87,47.23],[30.87,42.54,33.58,42.54],[24.86,37.94,18.55,37.94],[20.75,37.94,20.75,42],[20.75,42,18,42]])wall(...row,5.1,plaster);
 // Washrooms, wash-up, back prep and office. Sloping wall follows the existing corner.
 for(const [x,z] of [[12.84,30.71],[7.34,34.31]]){
   b(g.walls,bone,x+.81,1.27,z,.49,2.54,1.3);c(g.walls,bone,x,1.01,z,.69,.97,.76).scale.x=1.34
 }
 for(const [x,z] of [[6.89,31.22],[7.75,36.46]]){cabinet(g.walls,x,z,1.83,1.34,2.61,bone,bone,Math.PI);sink(g.walls,x,z,1,1.41,2.68,Math.PI)}
 for(const r of [[30.44,29.32,35.64,29.32],[30.44,29.32,30.44,36.67],[35.64,29.32,35.64,36.67],[30.44,36.67,31.66,36.67],[34.64,36.67,35.64,36.67],[9.44,32.64,14.97,32.64],[9.44,32.64,9.44,38.03],[9.44,38.03,14.97,38.03],[14.97,37.99,14.97,36.57]])wall(...r,5.18,shine,.36,g.cold);
 for(const x of [31.3,34.89])shelf(g.cold,x,33.21,4.63,1.17,4.07,half);
 for(const z of [33.48,37.15])shelf(g.cold,12.24,z,4.9,1.08,4.12);
 shelf(g.cold,29.52,33.13,6.67,1.18,5.14,half);
 shelf(g.cold,20.48,45.49,4.67,1.77,4.85);
 shelf(g.cold,34.97,40.12,4.03,1.52,4.83,half);
 table(g.cold,32.75,46.16,3.71,1.7,2.59,maple);chair(g.cold,32.89,44.72,Math.PI);
 cabinet(g.cold,25.78,45.38,6.14,2.18,3,shine,metal,Math.PI);sink(g.cold,25.74,45.45,3,1.47,3.12,Math.PI);
 cabinet(g.cold,19.17,30.26,8.99,2.14);sink(g.cold,16.61,30.28,2,1.51);
 cabinet(g.cold,21.63,36.59,5.68,1.94);sink(g.cold,23.35,36.59);
 // WT9. 4½″ partition with a projecting maple cap and a short return.
 const face=dx+.1875;
 for(const [x,z,u,v,h] of [[face,7.29,face,dz-.17,2.78],[dx,dz-.1875,to,dz-.1875,2.78],[4.22,26.12,14.58,26.12,9.38],[14.58,28.87,25.54,28.87,9.38],[28.57,28.87,W,28.87,9.38]])railing(g.steel,x,z,u,v,h);
 for(const [x,z,u,v] of [[face,7.29,face,dz-.18],[dx,dz-.1875,to,dz-.1875]]){
  run(g.pass,tile,x,z,u,v,.384,2.92);
  run(g.pass,iron,x,z,u,v,.416,.19);
  run(g.cap,maple,x-.035,z-.026,u+.035,v+.026,.622,.166,2.92);
  const n=Math.ceil(Math.hypot(x-u,z-v)/1.75);
  for(let j=1;j<9;j++){
    run(g.pass,alum,x,z,u,v,.396,.011,j*.336);
    each(n,i=>{const s=(i+(j%2)*.5)/n;
     b(g.pass,alum,x+(u-x)*s,j*.336-.166,z+(v-z)*s,x===u?.398:.01,.328,x===u?.01:.398)})
  }
  shadow((x+u)/2,(z+v)/2,Math.abs(u-x)+.39,Math.abs(z-v)+.39)
 }
 // Service setback at prep and out-swinging door through to the sinks.
 for(const r of [[4.15,26.02,14.58,26.02],[14.58,26.02,14.58,28.87],[14.58,28.87,25.54,28.87],[28.57,28.87,W,28.87]])wall(...r,9+6/12,ivory,.37,g.pass);
 b(g.pass,plaster,27.055,8.23,28.87,3.04,2.54,.39);
 b(g.pass,plaster,27.055,3.5,28.87,2.95,7,.2);
 b(g.pass,metal,26,3.25,28.64,.18,.77,.13);
 cabinet(g.mill,10.37,25.01,7.89,1.83,3,black,bone,Math.PI);sink(g.mill,10.86,25.04,1,1.54,3.1,Math.PI);
 cabinet(g.mill,20.16,27.35,10.46,2.42,3,black,bone,Math.PI);sink(g.mill,23.1,27.46,1,1.51,3.1,Math.PI);
 cabinet(g.mill,29.99,27.31,2.47,2.54,3,black,bone,Math.PI);
 // Griddle, baffle hood, gas train and stainless splash.
 const hood=place(g.mill,33.6,27.18,Math.PI);
 b(hood,shine,0,4.28,-1.294,4.95,8.56,.18);b(hood,shine,0,1.41,0,4.26,2.82,2.68);
 b(hood,iron,0,2.93,0,4.37,.18,2.86);
 b(hood,chrome,0,3.18,-1.24,4.37,.53,.113);
 for(const x of [-2.13,2.13])b(hood,metal,x,3.12,0,.09,.45,2.67);
 each(5,i=>c(hood,black,-1.6+.8*i,2.38,1.41,.154,.151).rotation.x=half);
 b(hood,iron,0,1.37,1.39,3.89,1.38,.134);b(hood,chrome,0,1.81,1.58,3.35,.104,.16);
 b(hood,shine,0,7.84,.17,5.04,2.49,3.75);b(hood,alum,0,6.52,.17,5.18,.19,3.92);
 each(23,i=>b(hood,iron,i*.204-2.24,6.41,0,.094,.082,2.03));
 for(const a of [-1,1])b(hood,light,a,6.39,1.43,1.24,.035,.181);
 b(g.mill,shine,33.52,9.37,27.6,3.04,1.38,1.99);
 c(g.mill,metal,30.21,3.54,27.1,.61,1.02);c(g.mill,black,30.21,4.08,27.1,.64,.11);
 // Order • wells • wrap. Dimensions follow the A103 counter chain.
 const bays=[3,5.125,4+1/12,4.25,6.25,3+10/12];
 let x=9.5;
 bays.forEach((w,i)=>{
   const h=[2.97,3.34,3.15,3.12,3.27,3.33][i],z=counter+(i?1.385:1.042);
   cabinet(g.mill,x+w/2,z,w-.025,i?2.77:2.08,h,black,bone);
   b(g.mill,i===2?bone:black,x+w/2,h/2,counter-.033,w-.031,h-.118,.12);
   each(5,r=>b(g.mill,i===2?plaster:iron,x+w/2,h*(.13+r*.18),counter-.097,w-.04,.029,.018));
   if(!i)pos(g.mill,x+1.66,z,h+.067);
   if(i===1){for(let j=0;j<6;j++)c(g.mill,metal,x+1.21+(j%3)*1.17,h+.128,z-.42+.93*(j>2),.413,.181)}
   if(i===2||i===4)wells(g.mill,x+w/2,z,w-.23,i===2?4:7,true,h+.106);
   if(i===3){sink(g.mill,x+3.12,z,1,1.71,h+.08);for(const a of [-.48,.48])for(const v of [-.5,.5])c(g.mill,shine,x+1.01+a,h+.11,z+v,.411,.206)}
   shadow(x+w/2,z,w,2.43);
   x+=w;
 });
 guard(g.mill,17.1,counter+.086,8.88,2.15);
 guard(g.mill,28.87,counter+.086,6.36,1.89);
 // Screens, sign and kitchen display use details from this project's photographs.
 b(g.band,black,17.99,7.86,23.18,16.43,2.51,.23);
 surface(g.band,print('ux-menu'),17.99,7.86,23.042,16.31,2.36,Math.PI);
 each(6,i=>b(g.band,iron,9.809+3.274*i,8.45,23.03,.052,3.62,.19));
 surface(g.signs,print('ux-mark'),18.64,5.41,28.66,6.33,2.78,Math.PI);
 b(g.signs,black,35.77,6.12,21.97,.181,2.37,4.24);surface(g.signs,print('ux-special'),35.66,6.12,21.97,4.11,2.21,-half);
 wall(W,0,W,28.97,9.47,m.trim,.23,g.signs);
 surface(g.signs,print('ux-motto'),35.94,5.9,9.41,8.43,4.16,-half);
 // Three window bays, three two-tops, a four-stool rail and the shared high table.
 for(const x of [18.99,24.61,30.24]){
  for(const s of [-1,1]){
    const o=place(g.booths,x+s*1.93,1.91);
    b(o,bone,0,.71,0,1.75,1.42,3.68);
    b(o,sage,0,1.49,0,1.81,.33,3.67);
    b(o,sage,s*.77,2.56,0,.34,2.33,3.69).rotation.z=s*-.06;
    b(o,bone,s*.92,1.94,0,.12,3.89,3.72);
    shadow(x+s*1.93,1.91,1.71,3.68,.45,true)
  }
  table(g.booths,x,1.91,2.05,3.67,2.53,bone)
 }
 for(const x of [13.17,17.92,22.46]){
  table(g.loose,x,10.58,2.04,2.04,2.5,bone);
  for(const s of [-1,1])chair(g.loose,x,10.58+1.82*s,s<0?Math.PI:0)
 }
 table(g.stools,28.48,10.91,2.04,6.46,3.34,maple);
 for(const z of [8.79,10.91,13.03])for(const s of [-1,1])chair(g.stools,28.48+s*1.71,z,s*half,true);
 table(g.booths,11.71,.7,10.04,1.33,3.34,maple);
 for(const x of [7.98,10.47,12.89,15.29])chair(g.booths,x,2.12,0,true);
 cabinet(g.loose,1.16,8.86,3.65,1.94,3.31,black,maple,half);
 for(const z of [2.81,8.91,14.62,21.8])track(6.74,z,34.61,z,10,9.37)
}
