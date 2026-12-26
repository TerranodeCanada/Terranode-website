import {readFileSync} from 'node:fs';
import {pairedStories} from './restaurant-pair.mjs';
const images=JSON.parse(readFileSync(new URL('dining-photos.json',import.meta.url)));
// Each mobile crop is anchored to the subject of its chapter, in percent.
const focus={
 b:{shell:[60,48],threshold:[66,60],empty:[33,50],range:[68,60],wash:[47,50],across:[67,51]},
 a:{frame:[56,51],blank:[49,47],led:[49,41],print:[65,45],wide:[92,55],table:[59,53],wheels:[36,100],booths:[62,55],wells:[60,100]},
 e:{wide:[32,48],street:[44,48],window:[32,47],light:[54,60],pass:[68,56],mural:[69,55],kitchen:[65,58],final:[23,52]},
 w:{wide:[27,48],counter:[73,50],final:[69,50],line:[55,53],green:[61,52]},
 s:{wide:[82,48],front:[39,48],mural:[60,50],paint:[36,55],cart:[24,42],staff:[26,55],galley:[66,56],final:[81,52]},
 c:{wide:[40,48],mural:[35,55],order:[41,55],line:[28,54],final:[71,50]},
 k:{wide:[35,53],kitchen:[71,63],front:[70,50],tile:[74,51],final:[45,47]},
 j:{wide:[73,64],front:[20,57],room:[70,59],night:[41,58],range:[51,60]}
};
const atlas={
 'jay-bhavani-brampton':['brampton','b'],atithi:['atithi','a'],
 'jay-etobicoke':['etobicoke','e'],'jay-windsor':['windsor','w'],'chicknville-windsor':['cv','c'],
 'jabbarbhai-biriyani':['bir','j'],'spice-bar':['sb','s'],karnavati:['ka','k']
};
export function diningEdition(project){
 const entry=atlas[project.slug];
 if(!entry||project.publicationMode==='text-only')return project;
 const [folio,key]=entry,story=diningFilms[folio],first=images[key][folio==='atithi'?1:0].id;
 const photos=[...story.picks.map(view=>images[key].find(p=>p.view===view)),...images[key].filter(p=>!story.picks.includes(p.view))]
  .map(p=>focus[key][p.view]?{...p,mobile:focus[key][p.view]}:p);
 // The approved Brampton dining concept is a separate landscape composition.
 // Keep the on-site photograph and its mobile framing in the project story.
 const collectionCover=folio==='brampton' ? project.photos.find(p=>
   p.id===first && p.rendering && p.state==='cleared' && p.variants?.length) : undefined;
 // Keep the original layout key for cross-links from adjacent project stories.
 return {...project,previousLayout:project.storyLayout,storyLayout:'dining',folio,photos,coverId:first,collectionCover,
  serviceEntry:project.serviceEntry?{...project.serviceEntry,photos,coverId:first}:undefined,
  location:story.city+', Ontario',archivePhoto:undefined,archiveId:first,homeId:first,
  seo:{...project.seo,share:first,description:story.description}};
}
const photoNote='Room relationships follow the project images. Dimensions are approximate.';
const layoutNote='The plan follows the architectural drawings. Furniture and finishes follow the room views.';
export const diningFilms={
 ...pairedStories,
 etobicoke:{
  name:'Jay Bhavani',city:'Etobicoke',location:'Albion Road',next:'windsor',
  groups:['The corner','The plan','The kitchen','The tables'],
  description:'Inside Jay Bhavani Etobicoke on Albion Road, follow the diagonal prep wall from the kitchen to the mural, window booths and eight-sided ceiling.',
  frames:[
   ['wide','Etobicoke, Ontario','Jay <em>Bhavani</em>','Two walls of windows. One long diagonal. And a blue ceiling that brings everyone to the same table.',0],
   ['street','Albion Road','Come around <em>the corner.</em>','The glass wraps around the building. From either side, you can see a place to sit before you find the door.',0],
   ['window','Inside the entrance','Follow <em>the glass.</em>','Booths line both windows. Between them, a gap in the blue marks the way to the counter.',0,'booths'],
   ['@plan','Floor plan · Albion Road','Cut across <em>the square.</em>','The room narrows on a diagonal. Turn that line into a wall and there’s space for a kitchen on one side and a row of tables on the other.',1],
   ['@room','Plan to cutaway','One wall, <em>two jobs.</em>','At one end the wall meets the till. At the other, it turns a corner toward the side entrance.',1,'build'],
   ['@kitchen','Inside the diagonal','A turn <em>at the oven.</em>','The prep bench and burners run along one side of the aisle. The oven and bread rack face them across it.',2],
   ['kitchen','The cookline','Reach <em>across.</em>','The cook can turn from a hot pan to a length of clear steel. The hood follows the line all the way down.',2,'prep'],
   ['pass','Service side','Out of <em>the kitchen.</em>','The steel gives way to white at the till. Daylight reaches all the way behind the counter.',2],
   ['@order','The junction','Where <em>the wall turns.</em>','Dark ribs wrap around the corner. Above them, a band of colour leads from the menu to the mural.',2],
   ['mural','The dining side','A street <em>at your shoulder.</em>','Here’s the other face of the kitchen wall. The dishes on the menu now stretch the length of the banquette.',3,'edge'],
   ['@dining','Furniture plan','Pull up <em>a chair.</em>','Booths hold the edges. Loose chairs face the mural. The long white table takes the open space between them.',3,'furnish'],
   ['@ceiling','Over the shared table','Eight sides <em>in blue.</em>','Look up from the table. Each turn of the ceiling picks up a different edge of the room.',3,'lift'],
   ['light','The view back','A table <em>in the light.</em>','From this seat, the three lines meet. The windows, the mural and the ceiling all frame the same patch of daylight.',3],
   ['final','Jay Bhavani · Etobicoke','Save me <em>a seat.</em>','A booth for two by the glass. For everyone who comes along, there’s room in the middle.',3]
  ],
  views:[['room','Cutaway','Albion Road','The diagonal between the two glazed walls','wide'],['plan','Plan','Floor plan','The route from the corner entrance to the counter','vista'],['kitchen','Kitchen','Prep stations','The oven opposite the hot line','kitchen'],['order','Counter','Service','Where the mural meets the till','till'],['dining','Seats','Furniture','The long table between two banks of booths','table'],['ceiling','Ceiling','Overhead','An eight-sided frame in blue','light']],
  notes:'The Albion Road layout sets the wall lines and the two entrances. The central table and ceiling follow the finished room.',
  gallery:'Around <em>the corner.</em>',picks:['wide','light','mural','till','kitchen','hood','vista','final']
 },
 windsor:{
  name:'Jay Bhavani',city:'Windsor',location:'Jay Bhavani',next:'cv',
  groups:['Bare shell','The line','Overhead','The room'],
  description:'Walk through Jay Bhavani Windsor from a cut in the floor to the griddles, window seats and two waves of blue and yellow ceiling fins.',
  frames:[
   ['wide','Windsor, Ontario','Jay <em>Bhavani</em>','Look down at the floor. Then look up. In Windsor, the room moves in two directions.',0],
   ['shell','First visit','A long way <em>to the back.</em>','Daylight comes in at one end of this narrow shop. At the other, the kitchen has to fit between two long walls.',0,'studs'],
   ['cut','Below the floor','Before <em>the pattern.</em>','The first line in the floor belongs to the plumbers. New pipes rise where the kitchen will stand.',0,'pipes'],
   ['@plan','Floor and equipment plan','Thirty-two feet <em>in.</em>','From the glass to the first kitchen wall, the plan leaves 32 feet for a window bar, booths and an L-shaped counter.',1],
   ['@room','A cut through the shop','Keep one <em>side open.</em>','The counter turns into the room. Behind it, a narrow passage runs past the work stations to the two cold rooms.',1,'build'],
   ['hood','Windsor · Site film','Under <em>the hood.</em>','The steel canopy is already overhead. Below it, the long cooking line is taking shape.',1],
   ['@kitchen','Equipment plan','Two kinds <em>of heat.</em>','A prep station separates the two runs under the hoods. On one side, flat griddles. On the other, deep woks.',1],
   ['line','At the range','Round on <em>flat.</em>','Two wide cooking plates sit side by side. At the far end, the same steel backsplash wraps around the woks.',1,'wok'],
   ['floor','Windsor · Site film','Change <em>direction.</em>','Follow the crew back out. In the dining room, the straight cut in the slab disappears under herringbone.',2],
   ['rig','On the scaffold','A bend <em>in the ceiling.</em>','A first curve goes up. The next one has to follow it closely enough to read as a single wave from the door.',2,'crew'],
   ['@ceiling','Suspended baffles','Two waves <em>of colour.</em>','One bank hangs over the booths. A second picks up the same rhythm above the counter.',2,'lift'],
   ['pan','Windsor · Site film','Stand <em>beneath it.</em>','As the camera turns, the narrow edges widen into stripes of yellow and blue.',2],
   ['@order','The return','Follow <em>the bend.</em>','The white face of the counter turns back on itself. The black top traces the short path from order to pickup.',3],
   ['counter','At the till','Turn <em>toward the glass.</em>','From pickup you can see the whole dining room, right down to the stools in the window.',3,'prep'],
   ['@dining','Window seats','At the <em>front end.</em>','Three booths sit under the green wall. A narrow ledge gives the seats at the very front a view of the street.',3,'furnish'],
   ['final','Jay Bhavani · Windsor','The street <em>comes back.</em>','The floor points to the door. The waves run across it. Where they meet, there’s a seat in the window.',3]
  ],
  views:[['room','Cutaway','Windsor','Dining, service and two cold rooms','wide'],['plan','Plan','Equipment layout','A 32-foot front bay with a counter return','behind'],['kitchen','Hot line','Kitchen','Griddles and woks separated by prep space','hot'],['order','Counter','Pickup','The short turn at the end of the black top','counter'],['ceiling','Waves','Ceiling','Two groups of curved blue and yellow baffles','logo'],['dining','Booths','Window wall','The front stools and the planted wall','green']],
  notes:layoutNote,gallery:'Under <em>the waves.</em>',picks:['wide','crew','pan','counter','prep','line','wok','final']
 },
 cv:{
  name:'Chick’n Ville',city:'Windsor',location:'Chick’n Ville',next:'sb',
  groups:['Strip-out','The plan','The pass','Nashville'],
  description:'See a Windsor boutique become Chick’n Ville. Follow the kitchen pass, red duct and Nashville mural from site films to the furnished room.',
  frames:[
   ['wide','Windsor, Ontario','Chick’n <em>Ville</em>','The street outside is in Windsor. The one inside is in Nashville.',0],
   ['empty','The former boutique','Before <em>the red.</em>','Under a low white ceiling, a single floor ran from the shopfront to the back. The windows are the part to remember.',0,'before'],
   ['strip','Windsor · Site film','Strip it <em>back.</em>','The floor comes up. Above it, the old ceiling gives way to open structure and space for a much larger duct.',0],
   ['layout','On the slab','Draw <em>the line.</em>','Marks on the bare floor locate the new walls. The dining room will stop at a counter that reaches in from one side.',1,'deck'],
   ['@plan','A-1 · Floor plan','A clear <em>way in.</em>','The door sits off centre. A straight path past the shared table brings you to the open end of the counter.',1],
   ['@room','A-1 · Proposed layout','A room <em>behind the room.</em>','Follow the kitchen to the angled rear wall. The cooler and freezer turn with it, leaving the work aisle open.',1,'build'],
   ['@kitchen','Equipment layout','Across <em>one aisle.</em>','The range and fryers form one bank. A long island faces them, with a clear route to the pass.',2],
   ['line','Behind the menu','From <em>the fryer.</em>','A steel rack runs parallel to the fryers. Follow it forward and the dining room comes back into view.',2,'racks'],
   ['pass','Windsor · Site film','Through <em>the opening.</em>','Through the opening you can see the front windows again. In between, a red duct now hangs over the bare floor.',2],
   ['@order','A-2 · Counter elevation','A strip <em>of orange.</em>','The service opening sits above a long, low counter. The menu boards hang just high enough to keep the kitchen in sight.',2],
   ['order','At the counter','The first <em>bright colour.</em>','The counter face lights up. On the far side, a band of red is already making its way across the ceiling.',3,'joinery'],
   ['@ceiling','Mechanical detail','Look <em>up.</em>','A red duct runs out from the pass. Its dark grilles repeat along the side facing the tables.',3,'lift'],
   ['mural','The Nashville wall','The street <em>lights up.</em>','At the end of that red line, neon storefronts and a crowd fill the wall from corner to corner.',3],
   ['@dining','Seating plan','Pick <em>a side.</em>','Sit beside the street scene, at the oak wall opposite, or pull a stool up to the high table in the middle.',3,'furnish'],
   ['final','Chick’n Ville · Windsor','Back <em>in Windsor.</em>','There are the windows again. This time there’s a row of stools facing the real street.',3,'wall']
  ],
  views:[['room','Cutaway','Windsor','The angled back wall and the shared table','wide'],['plan','Plan','A-1','From the entry to the kitchen pass','aisleview'],['kitchen','Kitchen','Equipment plan','The cooking bank, island and cold storage','aisle'],['order','Pass','A-2','An orange face beneath the serving opening','order'],['ceiling','Duct','Overhead','The exposed red supply duct','wide'],['dining','Tables','Seating','The Nashville mural opposite the oak wall','tables']],
  notes:layoutNote,gallery:'Two <em>streets.</em>',picks:['before','strip','racks','line','bench','order','tables','windows']
 },
 sb:{
  name:'Spice Bar',city:'Scarborough',location:'Spice Bar',next:'ka',
  groups:['The frame','The cart','The kitchen','The bar'],
  description:'Explore Spice Bar in Scarborough from its timber counter frame to the hand-painted mural, pani puri cart, stainless galley and tiled bar.',
  frames:[
   ['wide','Scarborough, Ontario','Spice <em>Bar</em>','At one end of the room, pani puri. At the other, a drink. A painted street runs between them.',0],
   ['front','The storefront','Look <em>inside.</em>','Behind the dark glass there’s a small window. From the entrance you get a glimpse of the bar before you see the room.',0,'hatch'],
   ['bones','Setting out','Start <em>with the bend.</em>','The bar begins as a row of timber uprights. At the end, a short angled piece takes the frame around the equipment.',0,'level'],
   ['@plan','Dining plan','Face <em>to face.</em>','Place the bar beside the entrance. Put the cart across the room and leave the middle open. From a stool, you can see both.',1],
   ['@room','Room cutaway','Between <em>the counters.</em>','Tables line the long walls. The route to the kitchen slips past the end of the cart.',1,'build'],
   ['paint','On the wall','Paint <em>a way through.</em>','A Ferris wheel goes up first. A road winds past it, just above the backs of the chairs.',1,'brush'],
   ['mural','The dining wall','Follow <em>the road.</em>','Pull up a chair beneath the trees. Look to the end of the painting and the street food stall steps off the wall.',1],
   ['@order','Cart assembly','A little <em>street theatre.</em>','Two spoked wheels sit against the green base. Above the pans, a glass shelf leaves the cook’s hands in view.',1,'lift'],
   ['cart','Pani puri centre','Under <em>the arch.</em>','The sign rounds off the cart. Just beside it, a doorway takes us into a much brighter room.',1],
   ['@kitchen','Behind the cart','Down <em>the galley.</em>','One wall carries heat and extraction. The opposite wall holds the sinks. A low prep bench leaves room to work from either side.',2],
   ['galley','Back of house','Two lines <em>of steel.</em>','The ceiling lights run the length of the red tile. Their reflection picks out the deep edge of the hood.',2,'range'],
   ['staff','The return trip','Look <em>back out.</em>','From behind the bar the cart is still in sight. Only now there’s a row of steel wells at your fingertips.',3],
   ['@bar','The bar return','Around <em>that bend.</em>','Lift the dark top. The short turn in the timber frame is still there, picked out in small diamonds of gold.',3,'lift'],
   ['bar','At the bar','Three <em>blue seats.</em>','Light catches the tile under the counter and the edges of the bottle shelves behind it.',3,'face'],
   ['final','Spice Bar · Scarborough','A street <em>in one room.</em>','Stay at the bar, turn to the painted park or walk back for another pani puri. You can see the whole evening from here.',3]
  ],
  views:[['room','Cutaway','Spice Bar','Two counters facing each other','sight'],['plan','Plan','Route through the room','Entrance to the cart','wide'],['order','Cart','Pani puri','The wheels, pans and arched sign','cart'],['bar','Bar','Millwork','Stone, patterned tile and the short return','bar'],['kitchen','Galley','Kitchen','Wash line opposite the cooking bank','galley'],['dining','Mural','Dining','Tables beneath the painted park','mural']],
  notes:photoNote,gallery:'Across <em>the aisle.</em>',picks:['sight','paint','cart','mural','wash','range','shelf','bar']
 },
 ka:{
  name:'Karnavati',city:'Scarborough',location:'Karnavati',next:'bir',
  groups:['The shell','The cart','The kitchen','Tea for two'],
  description:'At Karnavati in Scarborough a plywood counter becomes a street cart. See the tile, twin wheels, kitchen and two tables below the mural.',
  frames:[
   ['wide','Scarborough, Ontario','<em>Karnavati</em>','How do you bring a street cart indoors? Start with a sheet of plywood.',0],
   ['shell','First visit','Leave <em>the beams.</em>','The open joists are still bare. A coat of black draws them together and lets the yellow walls take the light.',0,'paint'],
   ['base','At the bench','Leave room <em>underneath.</em>','A timber box takes shape around the equipment. The top projects past the frame to make a ledge on the guest side.',0,'lip'],
   ['@plan','Room plan','A short <em>front room.</em>','Most of the work happens beyond the counter. The narrow strip beside the glass is just deep enough for a pair of tables.',1],
   ['@room','Cutaway','Draw <em>the boundary.</em>','The counter almost spans the shop. A gate at one end lets the crew pass between the two rooms.',1,'build'],
   ['tile','Setting tile','One row <em>at a time.</em>','Glossy red tiles climb the plywood face. Their joints carry a straight line all the way to the glass case.',1,'under'],
   ['@order','Front elevation','Two heights, <em>one counter.</em>','The timber ledge meets a lower stretch of steel. A clear case takes its place at the yellow end wall.',1],
   ['@cart','Cart detail','The last <em>two circles.</em>','A pair of spoked wheels covers the lower courses of tile. Suddenly the counter looks ready to roll.',1,'lift'],
   ['wheel','The glass case','Fixed <em>in place.</em>','The spokes catch the light at the base. On the other side, a narrow gate opens to the kitchen.',1,'gate'],
   ['@kitchen','Kitchen layout','Room <em>on both sides.</em>','Steel counters take the perimeter. A freestanding prep bench doubles the working edge in the middle.',2],
   ['kitchen','Back of house','Red <em>underfoot.</em>','The glossy red at the front becomes a field of quarry tile in the kitchen. A long aisle follows the stainless bench.',2,'line'],
   ['staff','From behind the till','Turn <em>to the window.</em>','From the worktop, a painted pot and a curl of white steam come into view.',3],
   ['@dining','The yellow wall','A table <em>for two.</em>','Round tables repeat the wheels. Their small footprints keep the path from the door to the till clear.',3,'furnish'],
   ['final','Karnavati · Scarborough','Time <em>for tea.</em>','Two wheels, two tables, and a pot that’s always on the boil.',3,'mural']
  ],
  views:[['room','Cutaway','Karnavati','The counter between two rooms','wide'],['plan','Plan','Dining plan','An open path from the glass to the till','front'],['order','Counter','Millwork','The change from timber to glass','front'],['cart','Wheels','Cart detail','Wooden spokes against red tile','wheel'],['kitchen','Prep','Kitchen','The central bench between work aisles','kitchen'],['dining','Tables','Tea wall','Two small round tables and bentwood chairs','mural']],
  notes:photoNote,gallery:'A closer <em>look.</em>',picks:['wide','tile','front','wheel','kitchen','shelves','mural','evening']
 },
 bir:{
  name:'Jabbar Bhai Biriyani',city:'Scarborough',location:'Jabbar Bhai Biriyani',next:'etobicoke',
  groups:['The corner','The kitchen','The counter','After dark'],
  description:'Follow the corner windows of Jabbar Bhai Biriyani in Scarborough through the kitchen fit-out, illuminated oak counter and furnished dining room.',
  frames:[
   ['wide','Scarborough, Ontario','Jabbar Bhai <em>Biriyani</em>','By day, the windows light the dining room. After dark, the dining room lights the street.',0],
   ['front','The original storefront','Behind <em>the curtains.</em>','Start outside. A dark band wraps the corner, and curtains screen the glass on both sides.',0],
   ['old','First visit','An earlier <em>counter.</em>','Inside, greenery hangs above the old till. The first changes happen out of sight, through the door behind it.',0,'door'],
   ['timber','Opening the walls','The work <em>behind lunch.</em>','Timber uprights divide the back rooms. Leave space here for a prep bench, a wash station and the path between them.',1],
   ['@plan','Room plan','Two paths <em>to the till.</em>','One path comes in from the street. The other comes out of the kitchen. They meet at the short end of the dining room.',1],
   ['@room','Corner cutaway','Keep <em>the corner open.</em>','The kitchen takes the back of the shop. That leaves the long stretch of glass for people to sit together.',1,'build'],
   ['@kitchen','Kitchen layout','From prep <em>to heat.</em>','A stainless work surface stands between the sinks and the hot line. Turn from it and the griddle is within reach.',1],
   ['prep','Prep and wash','Clear <em>the aisle.</em>','Shelves lift supplies off the benches. The black mat marks the strip where the crew stands to work.',1,'bench'],
   ['range','Hot line','Beneath <em>the canopy.</em>','The griddle and burners share a hood. A short length of clean worktop waits at the end of the line.',1,'wash'],
   ['joinery','At the counter','Back <em>to timber.</em>','In the dining room, wood takes on a different job. Thin vertical slats wrap around the till and hide its joints.',2],
   ['@order','Counter elevation','A line <em>of white.</em>','One pale worktop cuts across the grain. The menu screens sit in a second horizontal band on the wall behind it.',2],
   ['@light','Joinery detail','Let <em>the light out.</em>','Short bars of light fall different distances between the slats. From a table, they mark the place to order.',2],
   ['@dining','Window seating','Take <em>the long seat.</em>','A low upholstered bench turns the corner with the glass. Dark tables draw up to it in pairs.',3,'furnish'],
   ['room','The dining room','Dinner <em>at the window.</em>','From the banquette, the warm grain of the counter fills the far end of the room. Outside, the light is fading.',3],
   ['night','Jabbar Bhai Biriyani · Scarborough','Now look <em>from outside.</em>','The curtains are gone. Beyond the snow, you can see the glow of the counter through both sides of the corner.',3]
  ],
  views:[['room','Cutaway','Scarborough','A dining room on the corner','room'],['plan','Plan','Room layout','The path from window to counter','wide'],['kitchen','Cookline','Kitchen','Work surfaces beside the range','range'],['order','Counter','Service','A white top and timber face','room'],['light','Lighting','Joinery','Staggered strips between slats','joinery'],['dining','Seats','Dining room','Low seating along the glass','wide']],
  notes:photoNote,gallery:'From day <em>to night.</em>',picks:['wide','timber','store','wash','range','joinery','room','night']
 }
};
