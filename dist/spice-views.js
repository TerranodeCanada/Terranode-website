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
    text: 'The pani puri cart and the tiled bar face each other across the dining room. Follow the mural to the right, past the last table, to find the bar against the far wall.',
    alt: 'Open dining room with the pani puri cart at one end, tables beneath the mural, and the tiled bar on the opposite end wall.'
  },
  {
    id: 'cart', name: 'Pani puri cart', title: 'A counter on wheels.',
    text: 'Two spoked timber wheels sit against a green front. Above them, the serving pans, glass and curved sign stack into the outline of a street cart.',
    alt: 'The pani puri station with spoked timber wheels, green cladding, steel trays and an arched sign.'
  },
  {
    id: 'bar', name: 'Tiled bar', title: 'Around the return.',
    text: 'Follow the dark stone top around the corner. Small brass-coloured triangles break up the black facing, and a line of stools marks the guest side.',
    alt: 'The dark stone counter, geometric tile, pedestal stools and illuminated shelving to the right of the mural.'
  },
  {
    id: 'frame', name: 'Timber frame', title: 'Before the facing.',
    text: 'With the stone and tile lifted out of view, the top rails trace the turn around the equipment opening. Switch back to the tiled bar to see the same corner finished.',
    alt: 'Timber rails and studs wrap an equipment opening at the angled return of the bar.'
  }
];
