// The front elevation shares the winter photograph's viewBox for a registered wipe.
const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
export function elevation() {
  const chair = '<path d="M0 0v68m0-28h38v28M0 5h4v29h34v6M0 63h6m27 0h6"/>';
  const table = '<path d="M0 0h112v7H0zm52 7v52h-21v4h50v-4H60V7"/>';
  return `<svg class="j-blueprint" viewBox="0 0 1663 945" role="img" aria-label="Street elevation showing the black canopy, illuminated sign, central double doors and glazed dining bays.">
    <defs>
      <pattern id="j-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40V0H40" stroke="#83c6cb" stroke-opacity=".15" stroke-width="1.4" fill="none"/></pattern>
      <pattern id="j-battens" width="10" height="60" patternUnits="userSpaceOnUse"><path d="M2 0v60" stroke="#f4c685" stroke-opacity=".56" stroke-width="3"/></pattern>
      <pattern id="j-brick" width="60" height="24" patternUnits="userSpaceOnUse"><path d="M0 0H60M0 12H60M0 0v12m30 0v12" stroke="#a4c7ca" stroke-width="1" fill="none"/></pattern>
      <linearGradient id="j-glass" x2="0" y2="1"><stop stop-color="#4e4f3c"/><stop offset="1" stop-color="#112e35"/></linearGradient>
    </defs>
    <path fill="#0f303a" d="M0 0h1663v945H0z"/><path fill="url(#j-grid)" d="M0 0h1663v945H0z"/>
    <g fill="none" stroke="#67959a" stroke-width="1.5">
      <path d="M150 82V833M1456 82V833M300 120V408m1038-288v288M110 104h1386M99 808h1469M57 152v621M28 182h300M32 415h1595M688 685v153M984 685v153"/>
      <path d="M834 40v845" stroke-dasharray="19 7 4 7"/>
      <path stroke="#8ae3df" stroke-width="4" d="M139 115l22-22m1284 22 22-22M139 819l22-22m516 22 22-22m274 22 22-22m450 22 22-22M46 193l22-22M46 426l22-22M46 749l22-22"/>
    </g>
    <g fill="none" stroke="#d6e8de" stroke-width="3">
      <path d="M8 387l150-183h139v-22h1042v22h130l141 183-5 23H15zM8 387h287m1044 0h271M297 204v206h1042V204M14 410l122 14h1340l129-14"/>
      <path d="M309 194h1018v203H309zM150 424h1306v314H150zM150 701h538m296 0h472M694 738V438h284v300" />
      <path fill="url(#j-brick)" d="M151 703h529v34H151zM992 703h463v34H992z"/>
      <path fill="url(#j-glass)" d="M171 433h509v259H171zM992 433h445v259H992zM714 464h243v257H714z"/>
      <path fill="url(#j-battens)" stroke="none" d="M255 434h421v145H255zM994 434h148v145H994z"/>
      <g stroke="#efcc99" stroke-width="2.6">
        <path d="M181 684v-94q0-9 10-9h454v103m360 0v-105h408q12 0 12 12v93M193 645h440m382 0h396M994 561h145v11H994z"/>
        ${[203,425,1014,1240].map(x=>`<g transform="translate(${x} 620)">${table}<g transform="translate(-10 -5)">${chair}</g><g transform="translate(123 -5) scale(-1 1)">${chair}</g></g>`).join('')}
        ${[229,432,621,1041,1228,1366].map(x=>`<path d="M${x} 437v18h-16l-14 44m30-44h16l14 44"/>`).join('')}
      </g>
      ${[188,351,539,680,980,1138,1284,1422].map(x=>`<path fill="#102832" d="M${x} 426h11v275h-11z"/>`).join('')}
      <path d="M714 463h244v258H714zM827 463v257m13-257v257M714 581h244M715 592h243m-157-24v42m65-42v42M31 738h1593M110 746h1401"/>
      <path d="M193 205 65 386m168-181-85 181m1160-181 92 181m-25-181 107 181m-75-181 132 181" stroke-opacity=".5"/>
      <g stroke="#82e2df" stroke-width="4" fill="none">
        <circle cx="402" cy="269" r="28"/><path d="M363 323q-4-31 26-34m26 0q29 3 26 34m-75 0h72v29h-72z"/>
        <path d="M1012 370h296"/>
      </g>
    </g>
    <g fill="#9aefeb" font-family="Text, sans-serif" font-size="91" font-weight="700"><text x="465" y="322" textLength="520" lengthAdjust="spacingAndGlyphs">JABBAR BHAI</text><text x="1008" y="322" fill="#f9f4e7" textLength="296" lengthAdjust="spacingAndGlyphs">BIRIYANI</text></g>
    <g fill="#b7e2df" font-family="Text,sans-serif" font-size="24" text-anchor="middle" letter-spacing="4"><text x="417" y="866">DINING</text><text x="836" y="866">ENTRY</text><text x="1220" y="866">DINING</text><text x="815" y="80">SIGN BAND</text></g>
  </svg>`;
}

export function counterSection() {
  return `<svg viewBox="0 0 424 136" role="img" aria-label="Plan detail of the counter face. Each timber slat projects from the backing with a narrow reveal between adjacent slats.">
    <defs><pattern id="j-hatch" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M0 5 5 0" stroke="currentColor" stroke-opacity=".5"/></pattern></defs>
    <g stroke="currentColor" fill="none">
      <path fill="url(#j-hatch)" d="M2 39h420v14H2z"/>
      ${repeat(14,i=>`<path fill="#bd8051" d="M${i*30+7} 53h20v32H${i*30+7}z" /><path d="M${i*30+11} 56q9 10 0 24m10-24q-4 12 0 24" opacity=".5"/>`)}
      <path d="M17 70v43h26m109-45v45h23m117-67V15h27"/><circle cx="17" cy="70" r="2" fill="currentColor"/><circle cx="152" cy="68" r="2" fill="currentColor"/><circle cx="292" cy="46" r="2" fill="currentColor"/>
    </g>
    <g fill="currentColor" font-family="Text,sans-serif" font-size="13"><text x="50" y="118">Timber</text><text x="182" y="118">Shadow gap</text><text x="325" y="20">Backing</text></g>
  </svg>`;
}

export function plan() {
  return `<svg viewBox="0 0 720 490" role="img" aria-label="Schematic plan looking in from the entrance. The washroom passage is left of centre. The kitchen door is behind the service counter on the right. Dining tables flank the central aisle.">
    <g stroke="#274445" fill="none" stroke-width="2">
      <path d="M91 397V47h538v350H422m-124 0H91" stroke-width="6"/>
      <path d="M91 64h176m48 0h31V47m50 0v40h233M98 56v335h200m124 0h200V87m-269 32V52m-38 12a48 48 0 0 1-48 48V64M298 396a62 62 0 0 1 62 62v-62m62 0a62 62 0 0 0-62 62" stroke-width="1.4"/>
      <path fill="#c89963" d="M406 127h220v34H406zM98 72h148v31H132v245H98zM591 199h31v150h-31z"/>
      <path d="M383 49h33v16h-33z" fill="#52605a"/>
      <path stroke-dasharray="5 6" d="M360 385V206l41-34m-41 34-69-86V77"/>
      <path stroke="#93551d" stroke-dasharray="3 4" d="M379 146V109l20-32"/>
      ${[[147,122],[147,209],[147,296],[484,209],[484,296]].map(([x,y])=>`<g transform="translate(${x} ${y})"><rect width="86" height="45" fill="#b7cbc4"/><rect x="5" y="49" width="30" height="18"/><rect x="51" y="49" width="30" height="18"/></g>`).join('')}
    </g>
    <g font-size="17" font-family="Text,sans-serif" fill="#213e42" text-anchor="middle"><text x="285" y="33">Washrooms</text><text x="414" y="33">Kitchen</text><text x="517" y="150">Service counter</text><text x="360" y="480">Entrance</text><text x="275" y="273">Dining</text></g>
  </svg>`;
}
