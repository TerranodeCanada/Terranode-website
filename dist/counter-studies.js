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
    shot: 'room-5b20d6ec0045', name: 'Jimmy John’s', city: 'Windsor', film: 'windsor',
    poster: 'assets/atelier/counter-windsor.webp', angle: -.809, kitchen: -.19,
    title: ['From order', 'to pickup.'],
    copy: 'The red bulkhead turns the corner above the register. Follow it along the glass and you can watch the crew make your sandwich all the way to pickup.',
    alt: 'A red bulkhead follows the L-shaped counter from the drinks cooler past the glass screen to the pickup shelf.',
    views: ['The sandwich line', 'Behind the glass', 'Inside the bulkhead']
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
