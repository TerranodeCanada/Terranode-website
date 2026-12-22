// The film uses the same ordered assets as the page. Dates are site visits,
// not a claim about the opening date of the restaurant.
const scenes=[
  ['Oct – Dec 2023','The first cuts in the slab','cut pipes studs',4],
  ['4 March 2024','Under the hood','hood duct',6],
  ['4 March 2024','Turning the corner','floor pattern',6],
  ['March 2024','The counter takes shape','joinery',3],
  ['April – May 2024','Hanging the first wave','first rig crew',4],
  ['6 May 2024','Two directions overhead','pan',8],
  ['6 May 2024','A walk through the room','walk',8],
  ['16 November 2024','Both sides of service','line counter',4],
  ['16 November 2024','A table by the window','window tables',4],
  ['16 November 2024','Jay Bhavani, Windsor','room',4]
];
const svg=(shape,size=22)=>`<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">${shape}</svg>`;
const play=svg('<path fill="currentColor" stroke="none" d="M6 3.5 21 12 6 20.5Z"/>');
const pause=svg('<path stroke-width="4" d="M8 5v14m8-14v14"/>');
const close=svg('<path d="M5 5 19 19M19 5 5 19"/>');
export function reel(glyph,escape){
 return `<dialog class="jb-reel" aria-label="The Windsor build in ten scenes">
  <div class="jb-film">
    <div class="jb-strip"><strong>Jay Bhavani <i>/</i> Windsor</strong><span class="jb-time"></span><button type="button" class="jb-close" aria-label="Close film">${close}</button></div>
    <div class="jb-screen"></div>
    <div class="jb-transport">
      <div aria-live="polite" aria-atomic="true"><small></small><p></p></div>
      <div><button type="button" data-jump="-1" aria-label="Previous scene">${glyph(-1)}</button>
      <button type="button" class="jb-toggle" aria-label="Pause film">${pause}${play}</button>
      <button type="button" data-jump="1" aria-label="Next scene">${glyph(1)}</button></div>
    </div>
    <div class="jb-scrub" role="group" aria-label="Film scenes">${scenes.map(([when,title,keys,t],i)=>`<button type="button" data-clip="${keys}" data-time="${t}" data-when="${when}" data-title="${escape(title)}" aria-label="${i+1}. ${escape(title)}, ${when}"></button>`).join('')}</div>
  </div></dialog>`
}
