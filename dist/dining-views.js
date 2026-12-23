// The film, drawing and free viewer share the same anchors.
// Cameras contain focus [x,y,z], bearing, elevation, field width and height.
const top=Math.PI/2;
export const rooms={
 brampton:{
  size:[19.0625,60.08333],route:[[2.65,.04,60],[2.65,.04,57],[10.45,.04,56.1],[10.45,.04,38.2],[7.7,.04,37.7]],
  accent:'#294e83',line:'M6.34 27.73V36.12H15.4M14.5 41.48V59.48',guides:'M-1 27.67H21M-1 41.48H21M6.34 25V45M14.5 38V62',
  views:{room:[9.53,3.2,30,-.95,.94,34,45],plan:[9.53,0,30,0,top,23,65],
   walk:[10,4.9,45,0,0,22,16],order:[12.4,5.6,31.89,.05,-.203,17.8,14.1],kitchen:[9.5,2.4,14,-.84,1.01,36.4,34.6],
   ceiling:[16.8,8.7,50.46,-1.29,.54,22.5,13.8],dining:[9.56,2.95,49.57,-.06,1.03,23,23.9]},
  marks:{plan:[null,['Rear aisle',5,6],['Counter',11,31],['24 seats',8,48]],
   room:[null,['Kitchen',9,11,5],['Servery',9,29,6],['Dining',10,50,3,'loose']],
   kitchen:[null,['Cold rooms',13,6,5],['Range',17,21,3,'mill'],['Prep',10,20,3,'mill']],
   ceiling:[[[14.41,10.6,41.48],[14.41,10.6,59.48]],['18 ft',14.41,50,10.6]],dining:[null,['Table for six',3,51,3.1,'loose'],['Bench',17,45,3,'booths']],
   order:[null],walk:[null]}
 },
 atithi:{
  size:[22,42],route:[[11.55,.04,42],[11.55,.04,39],[6.9,.04,37.5],[7.6,.04,30.35],[7.6,.04,11],[10.6,.04,11]],
  accent:'#156644',line:'M11.12 3.95V30.2H21.94',guides:'M11.12 -1V35M-1 30.2H24M-1 32.1H9',
  views:{room:[11,3,21,.35,.94,30,46],plan:[11,0,21,0,top,26,46],
   walk:[9,5.2,37,0,0,20,16],light:[1.63,4.66,36.48,1.34,.21,15.8,12.4],
   order:[15.7,4.83,28.13,-.48,.27,17.9,13.4],line:[11.4,2.4,15.33,-1.86,.84,40.4,27.3],
   dining:[2.3,4.39,16.22,1.31,.38,33.94,17.5]},
  marks:{plan:[null,['Window booth',4,37],['Counter',16,28],['Booths',3,9]],
   room:[null,['Lightbox',.9,36,6],['Two wheels',18.8,30.25,2.9,'pass'],['Long return',12.28,13,3.23,'pass']],
   order:[null],line:[[[11.12,3.6,4],[11.12,3.6,30.2],[21.8,3.6,30.2]],['The turn',11.12,30.2,3.6]],
   light:[null],walk:[null],dining:[null]}
 },
 etobicoke:{
  size:[47.5,41.75],
  route:[[47.5,0,38.1],[42.04,0,37.4],[40.55,0,19.1],[35.12,0,19.1]],
  accent:'#245381',line:'M20.83 28.75L32 17.54H44.28',
  guides:'M20.83 21V43M32 9V28M11 17.54H49M13 33.5H49',
  views:{room:[23.75,2.5,20.87,.21,.93,58,50],plan:[23.75,0,20.87,0,top,53,46],
   order:[33.75,4.1,17.8,.53,.47,27,19],kitchen:[22.84,3.42,21.32,2.48,1.11,28,19],
   ceiling:[34.72,6.05,29.3,.37,.61,29,23.5],dining:[33.3,3.12,28.63,.56,.51,28,19]},
  marks:{plan:[null,['Prep',19,18],['Order',39,14],['Dining',33,31]],room:[null,['Kitchen',18,23,5],['Counter',39,16,3,'pass'],['Booths',33,39,3,'booths']],
   order:[null,['Menu',38,9.2,7],['Checkout',35,16,4,'pass']],kitchen:[null,['Cookline',18,21.3,3.55,'mill'],['Oven',25.3,22.84,5,'mill']],
   ceiling:[null,['Eight sides',34.9,30.18,9.6,'band']],dining:[null,['Window booths',45,27,3,'booths']]}
 },
 windsor:{
  size:[74.64,18.58],route:[[0,0,16.67],[6.15,0,13.24],[9.6,0,10.36],[18.98,0,10.36],[26.97,0,10.36],[28.28,0,12.23]],
  accent:'#194779',line:'M17.5 8H29.11V12.36',guides:'M32 -2V20M46.31 -2V20M61 -2V20M-2 13.1H76',
  views:{room:[37.32,2.9,9.29,-.41,.89,80,39],plan:[37.32,0,9.29,0,top,81,25],order:[22.69,3.8,6.59,-.6,.46,24,16],
   kitchen:[51.75,3.51,5.01,.19,.73,31,19],ceiling:[16,7,9,-1,.5,33,24],dining:[10.46,3.71,7.53,.3,.38,23,15]},
  marks:{plan:[null,['Dining',9,9],['Pickup',28,11],['Kitchen',51,6]],room:[null,['Dining',13,9,9,'band'],['Hot line',49,1.6,6,'mill'],['Cold rooms',66,10,6,'cold']],
   kitchen:[null,['Griddles',43.72,2,3.28,'mill'],['Woks',57,2,3.3,'mill']],ceiling:[null,['Front wave',9.38,9,10,'band'],['Second wave',24,7,10,'band']],
   order:[null,['Order',19,7,3.6,'pass'],['Pickup',29.8,11,3.6,'pass']],dining:[null,['Window bar',1.32,5,3.78,'stools']]}
 },
 cv:{
  size:[28.583,60.2],route:[[7.65,0,0],[7.65,0,17.33],[13.82,0,19.23],[23.54,0,19.23]],
  accent:'#a73221',line:'M10.8 21.19H28.58',guides:'M10.8 -2V59M-2 28.66H30M-2 16.24H30',
  views:{room:[14.29,2.8,30.1,-2.5,.93,62,57],plan:[14.29,0,30.1,0,top,35,65.2],order:[16.28,4.21,23.93,-2.98,.31,27,16],
   kitchen:[19,3.58,40,-1.91,.94,34,24],ceiling:[16.4,6.4,13,-2.2,.44,32,23],dining:[17,3.56,11.4,-1.98,.45,31,19]},
  marks:{plan:[null,['Window bar',15,2],['Pass',20,26],['Cold rooms',22,54]],room:[null,['Tables',14,10,3,'stools'],['Fryers',26,39,4,'mill'],['Walk-ins',21,55,6,'cold']],
   order:[null,['Handoff',19,22,3.66,'pass']],kitchen:[null,['Service rack',19,39,3,'mill'],['Fryers',27,36,3,'mill']],
   ceiling:[null,['Red duct',18,14,10,'band']],dining:[null,['Shared table',13.52,12,3.59,'stools'],['Nashville',28,15,6]]}
 },
 sb:{
  size:[20.5,46],route:[[3.9,0,46],[6.74,0,37],[9.2,0,27],[5.53,0,22.42]],accent:'#386136',
  line:'M1.92 20.77H9.15M18.65 39.87H10.73L9.42 41.38V44.65',guides:'M-1 16H22M10.28 16V47',
  views:{room:[10.25,3,23,-.57,1.05,49,42],plan:[10.25,0,23,0,top,27,50],order:[5.65,4.88,19.7,.19,.235,13.8,12.52],
   bar:[13.51,3.65,41.85,-2.56,.43,17,12.6],kitchen:[10.32,3,8,.57,.99,26,20],dining:[11.13,3.46,28.63,-1.14,.48,25,18]},
  marks:{plan:[null,['Cart',5.48,19.74],['Mural',17,30],['Bar',14.73,40.59]],room:[null,['Galley',11,8,4,'mill'],['Cart',5.53,19.68,6],['Bar',14.02,41.68,4,'cap']],
   order:[null,['Pani puri',5.4,19.59,4,'pass']],bar:[null,['Stone return',9.61,41.7,3.52,'cap']],kitchen:[null,['Prep',10,7,3.44,'mill'],['Cookline',19,9,3.4,'mill']],dining:[null,['Mural',20,29,5]]}
 },
 ka:{
  size:[21,39],route:[[6,0,39],[8.91,0,33.04],[12.4,0,29]],line:'M4.15 27.18H19.28',guides:'M-1 21H22M4.15 20V40',accent:'#a92c27',
  views:{room:[10.5,2.8,19.5,.75,.92,44,39],plan:[10.5,0,19.5,0,top,27,43.5],
   order:[12.13,3.01,25.3,-.31,.26,21,12],cart:[16.45,2.32,26.36,.51,.24,10.45,7.4],
   kitchen:[10.5,3,10.32,-.58,.87,29,22],dining:[6,3.92,31.04,1.06,.29,20,13]},
  marks:{plan:[null,['Kitchen',10,9],['Cart',15.2,25.8],['Tables',3,32]],room:[null,['Prep bench',10,11,3,'mill'],['Red tile',13,27,3,'pass']],cart:[null,['Glass case',16.26,25.86,4.8,'cap']],
   kitchen:[null,['Prep',10,11,3,'mill'],['Hot line',19,11,4,'mill']],dining:[null,['Tea wall',.42,30.4,5.74]]}
 },
 bir:{
  size:[25,43],route:[[6.1,0,43],[6.77,0,39.85],[14.97,0,37.88],[16.08,0,26.36]],line:'M13.97 24.93H24.35',guides:'M-1 18H26M14 18V44',accent:'#8d4f23',
  views:{room:[12.5,3,21.5,.72,.82,50,46],plan:[12.5,0,21.5,0,top,31,48],order:[18.51,4.26,22.13,-.39,.3,18,13],
   light:[19.08,2.33,24.62,-.51,.16,13.46,8.31],kitchen:[12.37,3.3,9,.32,.99,31,23],dining:[12.4,2.72,34.18,2.67,.57,28,19.8]},
  marks:{plan:[null,['Kitchen',10.1,9],['Counter',18.6,23.61],['Tables',9,34.3]],room:[null,['Hot line',23,9,4.1,'mill'],['Service',19,23.51,3.77,'pass'],['Window seats',9,41,2.74,'booths']],
   kitchen:[null,['Range',23,10,3,'mill'],['Wash',1.82,9,3,'mill']],light:[null,['Light strips',19.2,25,2.72,'pass']],dining:[null,['Banquette',2.18,33.61,3,'booths']]}
 }
};
