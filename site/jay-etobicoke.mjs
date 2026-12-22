// JBV Etobicoke album originals: _Z7A8707, 8718, 8701, 8716 and 8778.
// The existing approved gallery angles remain the source of the project cover.
const album = {
  room:[5989,3993,'Blue banquettes and white tables line the mural wall, looking towards the front windows.'],
  wall:[3737,2491,'Blue banquettes sit beneath the long food mural and dark vertical ribs.'],
  counter:[6000,4000,'A white counter with a dark ribbed front sits beneath the menu screens.'],
  windows:[3674,2449,'Blue booths and white tables sit along the front windows.'],
  cookline:[5715,3810,'The commercial kitchen has a stainless cooking line under an extraction hood.']
};
const sequence=[
 ['blue','The room','A blue ceiling detail, a planted wall and a room full of light.'],
 ['room-976c1f3323a3','Arrival','The glazed storefront wraps the corner in Etobicoke.'],
 ['windows','Arrival','Window-side booths look out to the street.'],
 ['ceiling','The ceiling','A faceted blue border frames the ceiling over the tables.'],
 ['room','The dining room','The mural, banquettes and storefront define the edges of the room.'],
 ['wall','The dining room','Blue seating continues beneath the food mural.'],
 ['room-adcf155d8ad9','The service counter','The ribbed counter stands beside the dining area.'],
 ['counter','The service counter','A white top turns down over the dark, vertically ribbed counter face.'],
 ['cookline','Behind the counter','The cooking line runs beneath the stainless extraction hood.'],
 ['kitchen','Behind the counter','Stainless work surfaces and the extraction hood in the kitchen.']
];
export function jayEtobicokeEdition(project){
 const existing=new Map(project.photos.map(p=>[p.id,p]));
 const photos=sequence.map(([key,chapter,caption])=>{
   let p=existing.get(key);
   if(!p && album[key]){
     const [originalWidth,originalHeight,alt]=album[key];
     const id='jay-eto-'+key;
     const asset=['room','wall','windows'].includes(key) ? id+'-finished' : id;
     const variants=[480,860,1440].map(width=>({
       file:`assets/stories/${asset}-${width}.webp`,width,height:Math.round(width*originalHeight/originalWidth)
     }));
     p={id,state:'cleared',originalWidth,originalHeight,alt,desktop:[50,50],mobile:[50,50],variants};
   }
   if(!p||p.state!=='cleared'||!p.variants?.length)return null;
   return {...p,chapter,caption,...(key==='blue'?{alt:'Blue and white chairs face the planted crest wall and windows beneath a faceted ceiling.'}:{})};
 });
 if(photos.some(p=>!p))return project;
 return {...project,storyLayout:'jayEtobicoke',photos:[...photos,...project.photos.filter(p=>p.homeOnly&&!photos.some(q=>q.id===p.id))],serviceEntry:project,headline:'A room within',emphasis:'the room.',narrative:'A faceted ceiling gathers the tables below. Blue seating, a planted crest wall and a long service counter give the dining room its own rhythm.',seo:{...project.seo,description:'Explore the Jay Bhavani Etobicoke restaurant fit-out, from its faceted ceiling and blue seating to the service counter and commercial kitchen.'}};
}
