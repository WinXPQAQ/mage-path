// A spread seen from above. The two page blocks meet at x=400. Turning
// leaves use the same contour so the fore-edge stays on the binding.
const sheet = 'M400 76 Q543 -4 750 53 L775 400 Q584 345 400 421Z'
const mirror = 'translate(800 0) scale(-1 1)'
const swatch = (id: string, stops: string[], vertical = false) =>
  `<linearGradient id="${id}" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map((s, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${s}"/>`).join('')}</linearGradient>`
const paper = swatch('paper', ['#ac7246', '#efc584', '#ffe5ad', '#fff1c9', '#ffe8b4', '#f8d597', '#e9bd7a'])
const trim = swatch('brass', ['#884921', '#ffcb72', '#fff2ac', '#e49d4c', '#713527'], true)
const pair = (shape: string) => shape + `<g transform="${mirror}">${shape}</g>`

function inscription(y: number, n: number) {
  // A curved baseline with short, separated pen strokes. Keep the ink inside the gold ruling.
  const script = Array.from({ length: 14 - (n % 3) }, (_, j) => {
    const h = 4 + ((j * 7 + n * 3) % 8)
    const x = j * 11 + Math.floor(j / 4) * 6
    const y = Math.round((x - 84) ** 2 / 980 - 7)
    return `M${x} ${y}q5 -${h} 5 -2l4 -${h * 0.7}q-2 ${h * 0.6} 2 1`
  }).join('')
  return `<g transform="translate(538 ${y}) rotate(${n * 0.7 - 1}) skewX(-10)">
    <path d="M0 4 q84 -15 167 -1" fill="none" stroke="#b08956" opacity=".65"/>
    <path d="${script}" stroke="#73412d" fill="none" stroke-width="2.3" stroke-linecap="round"/>
    <path d="${script}" transform="translate(0 14) scale(.65 .7)" fill="none" stroke="#97653d" stroke-width="2"/>
    </g>`
}

function astrolabe() {
  const rays = Array.from(
    { length: 24 },
    (_, i) => `<g transform="rotate(${i * 15})">
    <path d="M0 -132V-${i % 3 === 0 ? 110 : 122}" stroke="#774532" stroke-width="2"/>
    ${i % 3 ? '' : '<path d="M0 -111 Q-6 -60 -74 -73 Q-45 -32 0 -111" fill="#78452f" opacity=".66"/><circle cy="-112" r="5" fill="#00556d" stroke="#f2c063" stroke-width="2"/>'}
  </g>`,
  ).join('')
  return `<g transform="translate(220 216) rotate(-5)" stroke="#81512b" fill="none">
    <circle r="133" stroke-width="2.2"/><circle r="121"/><circle r="95" stroke-width="2"/><circle r="90"/>
    <path d="M0 -155 32 -32 154 0 32 32 0 155 -32 32 -154 0 -32 -32Z" fill="#9f4535" fill-opacity=".4"/>
    ${rays}
    <path d="M0 -98 86 50H-86ZM0 98 86 -50H-86Z" stroke-width="3" stroke="#a06c3a"/>
    <circle r="68" fill="#914531"/><circle r="64" fill="#164060" stroke="#f3bd67" stroke-width="4"/>
    <circle r="55" stroke="#ffcd79" stroke-width="3" stroke-dasharray="2 5"/>
    <path d="M0 -60 12 -16 43 -39 18 -9 61 0 18 10 42 39 10 18 0 62 -10 18 -43 39 -18 9 -61 0 -18 -10 -42 -39 -12 -16Z" fill="url(#brass)" stroke="#fff5ba" stroke-width="2"/>
    <path d="M0 -30 17 0 0 30 -17 0Z" fill="#4fdbf4" stroke="#0c4050" stroke-width="4"/>
    <path d="M0 -25 0 0 -13 0Z" fill="#fffddc" stroke="none"/>
  </g>`
}
const border = `<g fill="none" stroke="#a26136" stroke-width="2">
  <path d="M425 86Q574 21 730 70L750 373Q570 332 425 389ZM431 90Q566 31 724 75L744 366Q570 326 431 381Z"/>
  <path d="M429 145 Q438 94 492 68M427 322 Q437 369 489 365M660 62 Q718 72 730 128M677 358 Q733 352 741 306"/>
  <path fill="#ad4a34" d="M444 92l12 -10 -2 14 -12 8ZM710 76l9 10 -2 14 -10 -13ZM724 338l10 12 -11 7 -7 -9ZM447 354l10 9 -13 7 -4 -10Z"/>
  </g>`

export function grimoire(index: boolean | 'lesson' = false) {
  const leaves = Array.from(
    { length: 8 },
    (_, i) =>
      `<path d="${sheet}" transform="translate(0 ${26 - i * 3.3})" fill="${i % 2 ? '#cd8f4a' : '#ffe4a1'}" stroke="#713221" stroke-width="2"/>`,
  ).join('')
  const board = `<path d="M399 86Q541 9 761 49L796 426 Q793 449 767 444 Q569 399 414 461H396Z" fill="#30233f" stroke="#231326" stroke-width="7"/>
      <path d="M754 63L787 425Q787 437 769 435Q555 392 409 452" fill="none" stroke="url(#brass)" stroke-width="6"/>
      <path d="M707 427 Q781 431 776 355 L793 420 Q798 449 766 444Z" fill="url(#brass)" stroke="#672b21" stroke-width="3"/>
      <path d="M735 424l19 -6 -11 10Zm36 -14 7 -13 4 11Z" fill="#6e381c"/>
      <circle cx="773" cy="426" r="8" fill="#58bde6" stroke="#61301c" stroke-width="3"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
    <defs>${paper}${trim}
    ${swatch('sash', ['#722238', '#d5373d', '#ff6062', '#b31f38', '#651e25'])}
    <radialGradient id="glaze"><stop stop-color="#fffac9" stop-opacity=".46"/><stop offset="1" stop-color="#cd7623" stop-opacity=".15"/></radialGradient>
    </defs>
    <path d="M351 380H449L435 461Q400 480 365 461Z" fill="url(#brass)" stroke="#321d24" stroke-width="6"/>
    ${pair(board + leaves + `<path d="${sheet}" fill="url(#paper)" stroke="#754322" stroke-width="3"/><path d="${sheet}" fill="url(#glaze)" stroke="#fff0bb" stroke-width="1.5"/>` + border)}
    <path d="M400 77V421" stroke="#62290f" stroke-width="4"/>
    <g opacity="${index === true ? 0.085 : 1}">${astrolabe()}</g>
    ${index ? '' : [112, 166, 220, 274, 328].map((y, i) => inscription(y, i)).join('')}
    <path d="M615 396Q621 447 644 496L667 470L695 483Q674 443 667 397Z" fill="url(#sash)" stroke="#6d3231" stroke-width="3"/>
    <path d="M626 400Q634 448 646 474L663 455L681 466Q666 433 660 400" fill="none" stroke="#ffc273" stroke-width="2"/>
    <g transform="${index ? 'translate(0 10) scale(1 .72)' : ''}"><path d="M79 39Q77 90 81 132L103 110L125 124Q119 72 130 30Z" fill="url(#sash)" stroke="#762033" stroke-width="3"/>
    <path d="M102 54l6 17 13 5 -13 6 -5 18 -6 -18 -14 -5 14 -6Z" fill="#ffe3a1" /></g>
    </svg>`
}

// The front board hinges at x=0, aligned with the centre of the unfolded spread.
export function frontBoard() {
  const corner =
    '<path d="M16 16H104L86 22Q34 29 22 91L16 112ZM28 28l22 1 -20 23Z" fill="url(#brass)" fill-rule="evenodd" stroke="#ffc877" stroke-width="2"/><path d="M35 43Q59 45 60 69Q77 57 98 64Q63 66 56 98Q49 65 35 43" fill="#cca66a"/>'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">
    <defs>${trim}
      ${swatch('binding', ['#17132b', '#593368', '#c18b73', '#3e1f49', '#19142b'])}
      <radialGradient id="leather"><stop stop-color="#704474"/><stop offset=".7" stop-color="#41254f"/><stop offset="1" stop-color="#231533"/></radialGradient>
    </defs>
    <rect x="4" y="14" width="389" height="474" rx="19" fill="#a15d39" stroke="#231224" stroke-width="6"/>
    <rect x="5" y="7" width="384" height="466" rx="17" fill="url(#leather)" stroke="url(#brass)" stroke-width="6"/>
    <rect x="24" y="24" width="346" height="432" rx="9" stroke="#cc9559" stroke-width="2" fill="none"/>
    <path d="M212 39 349 240 212 441 75 240Z" fill="none" stroke="#b57851" stroke-width="4"/>
    <path d="M0 19Q23 -2 50 6V471Q20 468 0 483Z" fill="url(#binding)"/>
    ${[39, 90, 377, 428].map((y) => `<path d="M2 ${y}q23 -10 48 -4v15q-23 -6 -48 5Z" fill="url(#brass)"/>`).join('')}
    <g transform="translate(389 0) scale(-1 1)">${corner}</g><g transform="translate(389 479) scale(-1 -1)">${corner}</g>
    <g transform="translate(27 61) scale(.84)">${astrolabe().replaceAll('#81512b', '#ffc475').replaceAll('#774532', '#ffda93')}</g>
  </svg>`
}
