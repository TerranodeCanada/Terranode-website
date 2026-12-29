// Custom capitals drawn on a 100-unit cap height. The round O and the
// apex of the A extend past the flat letters for optical alignment.
// The T and its inset share the exact geometry of shape-0 and shape-1 in
// terranode-logo-horizontal.svg. They always scale together. Keep them out
// of the travelling light, even when the appearance control is activated.
const initial = '<g class="tn-initial" transform="scale(1.5351551) translate(-22 -23.111)"><path d="M22 23.111 L90 23.111 L90 37.111 L67 37.111 L67 88.251 L45 88.251 L45 52.111 L58 52.111 L58 37.111 L22 37.111 Z"/><path class="tn-inset" fill="#B66A4E" d="M45 39.111 L56 39.111 L56 50.111 L45 50.111 Z"/></g>';
const shapes = {
  E:'M0 0H74V15H17V42H67V57H17V85H75V100H0Z',
  R:'M0 0H44C68 0 81 12 81 32C81 47 72 58 58 62L86 100H65L39 65H17V100H0ZM17 15V50H43C56 50 64 43 64 32C64 21 56 15 43 15Z',
  A:'M0 100L43 -1H59L102 100H84L74 76H27L17 100ZM33 61H68L51 19Z',
  N:'M0 100V0H16L71 71V0H88V100H73L17 27V100Z',
  O:'M52 -2C82 -2 104 21 104 50S82 102 52 102S0 79 0 50S22 -2 52 -2ZM52 14C32 14 18 30 18 50S32 86 52 86S86 70 86 50S72 14 52 14Z',
  D:'M0 0H38C70 0 91 21 91 50S70 100 38 100H0ZM17 15V85H37C59 85 73 71 73 50S59 15 37 15Z'
};
const starts = [121,215,318,410,527,635,759,870];
const letters = [...'ERRANODE'].map((key,i)=>
  `<path transform="translate(${starts[i]})" d="${shapes[key]}"/>`).join('');

// One set of outlines, two passes. Only the narrow band of reflected light
// moves. No artwork or interaction is required to read the name.
export const signature = `<svg class="tn-sign" viewBox="0 -2 945 104" width="945" height="104" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><defs><linearGradient id="tn-light" gradientUnits="userSpaceOnUse" x1="-162" y1="15" x2="134" y2="92"><stop stop-color="#df9254" stop-opacity="0"/><stop offset=".34" stop-color="#de9357"/><stop offset=".5" stop-color="#fff0c6"/><stop offset=".69" stop-color="#eead75"/><stop offset="1" stop-color="#e18d47" stop-opacity="0"/></linearGradient><clipPath id="tn-name">${letters}</clipPath></defs>${initial}<g clip-path="url(#tn-name)"><rect y="-14" width="945" height="122"/><rect y="-14" width="945" height="122" class="tn-beam" fill="url(#tn-light)"/></g></svg><span class="tn-line">Bespoke Construction</span>`;
