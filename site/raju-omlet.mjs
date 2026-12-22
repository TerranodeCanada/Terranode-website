export const rajuHeroSizes = '(max-width: 760px) 100vw, 63vw';

const shell = 'room-7b58449b06ab';
const floor = 'room-fe4fa5144ab8';
const slats = 'room-44109bbd44dd';
const counter = 'room-79d829498223';
const kitchen = 'room-1bf0a55a458a';

// Etobicoke album originals in story order: _Z7A8806, IMG_0624, IMG_1003,
// IMG_4632, IMG_6884, IMG_7078 and _Z7A8808. Existing approved angles keep their IDs.
const album = {
  chandelier: [1536,1024,'Three marble tables and ivory chairs surround a circular yellow seat beneath a tree and glass chandelier. Long shadows cross the sunlit floor.'],
  before: [1650,2200,'A narrow service room with a fluorescent ceiling, wall shelves and equipment along the left wall.'],
  studs: [2200,1650,'A rectangular duct passes above a new wall framed in galvanized steel studs.'],
  opening: [4284,5712,'Plywood sheets leave a rectangular opening in a metal-stud wall beside a worktable.'],
  channels: [5712,4284,'Green tape holds unlit strips at three different lengths against the slatted counter.'],
  'first-light': [5712,4284,'Warm strips illuminate the counter face in a darkened dining room. A coil of cable lies on the unfinished floor.'],
  'dining-wall': [3744,2496,'A long, illuminated food mural hangs above yellow wall seats, ivory chairs and pedestal tables.']
};

const photographs = [
  ['chandelier','The dining room','Afternoon light reaches past the circular banquette to the centre of the room.'],
  ['before','The build','August 2023. The service room before the fit-out.'],
  ['studs','The build','January 2024. A new partition meets the ductwork overhead.'],
  [shell,'The build','February. With the ceiling open, the red steel beams and silver ducts are visible from the floor.'],
  ['opening','The build','April. Plywood closes around a rectangular opening in the new wall.'],
  [floor,'The build','August. The first floorboards run past the plywood lining beside the front windows.'],
  [slats,'Lighting the counter','August 6. A continuous face of narrow timber slats is in place beneath the pale counter.'],
  ['channels','Lighting the counter','August 13. Green tape marks out the long, medium and short light channels.'],
  ['first-light','Lighting the counter','August 21. The room is dark enough to see the pattern of light across the timber.'],
  [counter,'The counter in 3D','The finished counter. The pale top turns down at each end of the slatted face.'],
  ['round','The dining room','The dining room seen from the end of the aisle, with the tree at its centre.'],
  ['window','The dining room','At the window, ivory chairs draw up to tables on brass-coloured pedestals.'],
  ['dining-wall','The dining room','Across the aisle, the illuminated mural runs the length of the wall seating.'],
  [kitchen,'The dining room','Behind the pass, a stainless preparation table faces the cookline.']
];

export function rajuEdition(project) {
  const existing = new Map(project.photos.map(photo => [photo.id, photo]));
  // If the owner withdraws an angle used by the story, keep their new gallery.
  for (const [key] of photographs) {
    if (Object.hasOwn(album,key)) continue;
    const photo=existing.get(key);
    if (photo?.state!=='cleared' || !photo.variants?.length || photo.homeOnly) return project;
  }
  const photos = photographs.map(([key,chapter,caption]) => {
    let photo = existing.get(key);
    if (!photo) {
      const [originalWidth,originalHeight,alt] = album[key];
      const asset = key === 'chandelier' ? 'chandelier-staged' : key;
      const widths = key === 'chandelier' ? [540,960,1440,1536] : [480,860,1440];
      photo = {
        id: 'raju-' + key, state: 'cleared', originalWidth, originalHeight, alt,
        desktop:[50,50], mobile:[50,50],
        variants: widths.map(width => ({
          file: `assets/stories/raju-${asset}-${width}.webp`, width,
          height: Math.round(width * originalHeight / originalWidth)
        }))
      };
    }
    if (key === 'chandelier') photo = {...photo,rendering:true};
    if (key === 'round') photo = {...photo,desktop:[40,50],mobile:[40,50],alt:'Digitally staged view. Three round tables and ivory chairs follow the circular yellow banquette beneath the tree and chandelier.'};
    if (key === 'window') photo = {...photo,alt:'Digitally staged view. Paired ivory chairs flank brass-coloured pedestal tables beside the front windows.'};
    return {...photo,chapter,caption};
  });
  return {
    ...project, storyLayout:'rajuEtobicoke', photos:[...photos,...project.photos.filter(p=>p.homeOnly && !photos.some(q=>q.id===p.id))],
    serviceEntry:project,
    headline:'Around the tree,', emphasis:'through the pass.',
    narrative:'The centre seat leaves an aisle on each side of the tree. Both lead to the stone counter, where a rectangular opening connects the dining room to the kitchen.',
    seo:{...project.seo,description:'Follow Terranode’s Raju Omlet fit-out in Etobicoke from the open ceiling to the illuminated counter. Enter the 3D walkthrough through the dining-room chandelier.'}
  };
}

export function rajuStory(project, photos, {image,escape,glyph}) {
  const byId = new Map(photos.map(p=>[p.id,p]));
  function photograph(key, sizes='(max-width: 760px) 94vw, 36vw', {hero=false,model=false}={}) {
    const p = byId.get(key) || byId.get('raju-' + key);
    return `<figure id="photo-${p.id}" class="ro-photo">
      <a class="ro-frame" href="${escape(p.variants.at(-1).file)}" data-large data-stage="${escape(p.chapter)}" aria-label="Enlarge photograph. ${escape(p.alt)}">
        ${image(p,{sizes,priority:hero,decoding:hero?'sync':'async',counter:model ? 'raju-omlet' : undefined})}<span class="ro-enlarge" aria-hidden="true">↗</span>
      </a><figcaption${hero?' class="sr"':''}>${escape(p.caption)}</figcaption></figure>`;
  }
  const stages = [[slats,'Timber slats','Aug 6'],['channels','Light channels','Aug 13'],['first-light','Lights on','Aug 21']];
  return `<article class="ro-story" aria-labelledby="project-title">
    <header class="ro-hero">
      <div class="ro-cover">${photograph('chandelier',rajuHeroSizes,{hero:true})}
        <a class="ro-lamp-target" data-enter-light href="#light-studio" aria-label="Enter the 3D walkthrough through the chandelier" title="Follow the chandelier into 3D"><span aria-hidden="true">3D ↗</span></a>
      </div>
      <div class="ro-cover-copy">
        <a class="return" href="projects">${glyph(-1)} All projects</a>
        <div><p class="ro-kicker">Restaurant fit-out · Etobicoke, Ontario</p><h1 id="project-title">${escape(project.title)}</h1>
          <p class="ro-deck">A chandelier over a tree. A ribbon of yellow seating. Across the room, light falls in slender lines through a timber counter.</p>
          <div class="ro-cover-actions"><a class="ro-primary" data-enter-light href="#light-studio">Follow the lights in 3D <span aria-hidden="true">↗</span></a>
            <a class="ro-text-link" href="#chapter-1">Walk through the build <span aria-hidden="true">↓</span></a></div></div>
        <p class="ro-credit">Built by Terranode</p>
      </div>
    </header>
    <nav class="chapters ro-nav" aria-label="Raju Omlet story"><a href="#chapter-1" aria-current="location">The build</a><a href="#chapter-2">Counter lights</a><a href="#light-studio">3D walkthrough</a><a href="#chapter-4">Dining room</a></nav>
    <div id="gallery-title">
      <section id="chapter-1" class="chapter ro-section ro-build" aria-labelledby="ro-shell-title">
        <div class="ro-heading"><div><p class="ro-kicker">August 2023 — August 2024</p><h2 id="ro-shell-title">Opening up <em>the room.</em></h2></div>
          <p>The first photographs look into the service rooms. As the walls go up, an opening appears in the plywood. In the finished restaurant, that little window is where the kitchen hands over a plate.</p></div>
        <div class="ro-early">${photograph('before','(max-width: 760px) 82vw, 28vw')}${photograph('studs','(max-width: 760px) 94vw, 57vw')}</div>
        <div class="ro-build-row">${photograph(shell)}${photograph('opening')}${photograph(floor)}</div>
      </section>
      <section id="chapter-2" class="chapter ro-section ro-counter" aria-labelledby="ro-counter-title">
        <div class="ro-heading"><div><p class="ro-kicker">August 2024</p><h2 id="ro-counter-title">Between <em>the slats.</em></h2></div>
          <p>Three visits to the same counter caught the timber before the lights went in, the channels held with tape, and the first glow across the floor.</p></div>
        <div class="ro-comparison"><div class="ro-choices" role="group" aria-label="Choose a counter photograph" hidden>
          ${stages.map(([,name,date],i)=>`<button type="button" data-step-photo="${i}" aria-pressed="${i===0}"><span>${date}</span><strong>${name}</strong><i aria-hidden="true">↗</i></button>`).join('')}
        </div><div class="ro-frames">${stages.map(([key],i)=>`<div data-step-frame="${i}">${photograph(key,'(max-width: 760px) 94vw, 61vw')}</div>`).join('')}</div></div>
      </section>
      <section id="light-studio" class="chapter ro-section ro-studio" aria-labelledby="ro-studio-title">
        <div class="ro-studio-grid">${photograph(counter,'(max-width: 760px) 94vw, 57vw',{model:true})}
          <div class="ro-studio-copy"><p class="ro-kicker">Interactive 3D walkthrough</p><h2 id="ro-studio-title">Follow <em>the light.</em></h2>
            <p>Start beneath the chandelier. Follow the hanging lights down to the counter, then turn it around, separate the slats, or look through the kitchen pass.</p>
            <a class="ro-primary" data-enter-light href="assets/atelier/counter-etobicoke.webp">Enter the walkthrough <span aria-hidden="true">↗</span></a>
            <a class="ro-text-link" href="assets/atelier/counter-etobicoke.webp">View the still model <span aria-hidden="true">↗</span></a></div>
        </div>
      </section>
      <section id="chapter-4" class="chapter ro-section ro-finish" aria-labelledby="ro-finish-title">
        <div class="ro-heading"><div><p class="ro-kicker">The finished dining room</p><h2 id="ro-finish-title">A seat <em>in the sun.</em></h2></div>
          <p>The front windows light one side of the room. The other side picks up the warmth of the food mural. Between them, the yellow seat wraps around the tree.</p></div>
        <div class="ro-panorama">${photograph('round','96vw')}</div>
        <div class="ro-finish-row">${photograph('window')}${photograph('dining-wall')}${photograph(kitchen)}</div>
      </section>
    </div>
  </article>`;
}
