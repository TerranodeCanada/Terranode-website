// The mural runs along +x. Its right-hand end meets the front wall at +z.
// Local +z is the guest-facing side of each counter.
export const spiceLayout = {
  cart: {x:-1.29,z:-2.63,yaw:0},
  bar: {x:1.33,z:2.75,yaw:Math.PI},
  mural: {z:-.84,width:4.84}
};

export const spiceViews = [
  {
    id: 'room', name: 'Dining room', title: 'The room in section.',
    text: 'The two counters face each other across the aisle. Turn the room to see the view from the tables, or choose a counter for a closer look.',
    alt: 'Open dining room with the pani puri cart at one end, tables beneath the mural, and the tiled bar on the opposite end wall.'
  },
  {
    id: 'cart', name: 'Pani puri cart', title: 'A counter on wheels.',
    text: 'The wheels sit against a green front. Separate the serving pans, glass shelves and curved sign to see how the station takes the shape of a street cart.',
    alt: 'The pani puri station with spoked timber wheels, green cladding, steel trays and an arched sign.'
  },
  {
    id: 'bar', name: 'Tiled bar', title: 'Around the return.',
    text: 'Lift the stone top and tiled face to see the timber inside. The shelving slides to one side so you can follow the turn in the frame.',
    alt: 'The dark stone counter, geometric tile, pedestal stools and illuminated shelving to the right of the mural.'
  },
  {
    id: 'frame', name: 'Timber frame', title: 'Before the facing.',
    text: 'With the stone and tile lifted out of view, the top rails trace the turn around the equipment opening. Switch back to the tiled bar to see the same corner finished.',
    alt: 'Timber rails and studs wrap an equipment opening at the angled return of the bar.'
  }
];
