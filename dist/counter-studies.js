// Only pair a model with the photograph its projection and menus use.
// Shared by the static page renderer, Studio preview and the live carousel.
export const studies = {
  'mr-puffs-london': {
    shot: 'room-bfa29d3328ab', name: 'Mr. Puffs', city: 'London',
    poster: 'assets/atelier/counter.webp', angle: -.817, kitchen: -.382,
    title: ['One curve.', 'Two trades.'],
    copy: 'At Mr. Puffs, the coffee bar curves into the serving line. The millworkers shaped three shelves to follow the steel frame overhead, keeping the kitchen in view.',
    alt: 'The curve connects the two-seat coffee bar to the glass service counter, with the kitchen behind.',
    views: ['The curved counter', 'The open kitchen', 'The steel frame']
  },
  'jimmy-johns': {
    shot: 'room-5b20d6ec0045', name: 'Jimmy John’s', city: 'Windsor', film: 'windsor', duration: 12000, travel: 2.42,
    poster: 'assets/atelier/counter-windsor.webp', angle: -.809, kitchen: -.19,
    title: ['From order', 'to pickup.'],
    copy: 'The red bulkhead turns the corner above the register. Follow it along the glass and you can watch the crew make your sandwich all the way to pickup.',
    alt: 'A red bulkhead follows the L-shaped counter from the drinks cooler past the glass screen to the pickup shelf.',
    views: ['The sandwich line', 'Behind the glass', 'Inside the bulkhead']
  },
  'pita-pit-uxbridge': {
    shot:'ux-approach', name:'Pita Pit', city:'Uxbridge', film:'uxbridge',duration:14500,travel:4.1,
    poster:'assets/atelier/uxbridge.webp',angle:-.635,kitchen:0,
    title:['Follow','the line.'],
    copy:'The maple ledge guides you past the booths to the till. Underfoot, another line turns beneath the counter to reach the sink.',
    alt:'The service counter, glass guard and dining tables sit above the drain runs in the slab.',
    views:['Inside Pita Pit','The floor plan','Below the counter'],
    controls:['Floor plan','Lift the floor']
  },
  'royal-rouge': {
    shot:'island',name:'Royal Rouge',city:'Scarborough',film:'royal',house:true,duration:15800,travel:4.4,
    poster:'assets/atelier/rouge.webp',angle:-.8,kitchen:-1.08,
    title:['Light','through stone.'],
    copy:'Four stools line the long edge of the island. At dusk, light passes through the pale stone and stops at the dark veins.',
    alt:'The island has a luminous veined worktop, a row of four seats and storage facing the cooking aisle.',
    views:['The kitchen','The island','The stone and cabinetry'],
    controls:['Island view','Lift the stone']
  },
  'markham-home-renovation': {
    shot:'alai-boom',name:'Alai Circle',city:'Markham',film:'alai',house:true,duration:18200,travel:4.9,
    poster:'assets/atelier/alai.webp',angle:.49,kitchen:.05,
    title:['A roof','takes flight.'],
    copy:'The gable took shape at ground level. A crane lifted it above the garden, then lowered it onto the new supports over the glass atrium.',
    alt:'The projecting gable is placed over the two-storey atrium at the rear of Alai Node I.',
    views:['The garden elevation','The timber frame','The gable lift'],
    controls:['See rafters','Lift the gable']
  },
  'residential-addition-and-basement': {
    shot:'rear-extension',name:'Bluegrass',city:'Mississauga',film:'bluegrass',house:true,duration:17400,travel:4.76,
    poster:'assets/atelier/bluegrass.webp',angle:-.43,kitchen:1.144,
    title:['Two ways','outside.'],
    copy:'Daylight falls through a skylight in the sloping roof. Around the corner, an open stair brings it down to the basement door.',
    alt:'A low charcoal roof extends from a brick house beside the exterior stair down to the basement.',
    views:['The garden addition','The walkout','The roof framing'],
    controls:['Walkout','Open the roof']
  },
  'raju-omlet': {
    shot: 'room-79d829498223', name: 'Raju Omlet', city: 'Etobicoke', film: 'etobicoke',
    poster: 'assets/atelier/counter-etobicoke.webp', angle: -.42, kitchen: -.24,
    title: ['Light', 'between slats.'],
    copy: 'Strips of light drop to different lengths between the wood slats. Behind the counter, a small opening frames the handoff from the kitchen.',
    alt: 'Vertical lights are set into a slatted wood counter below three menu screens. A pass connects the counter to the cookline.',
    views: ['The illuminated counter', 'Through the pass', 'Slats and lighting']
  }
};
