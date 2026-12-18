type Pal = { d: string; m: string; l: string; g: string; eye: string; totem: string }

const INK = '#1b1222'

const ALIAS: Record<string, string> = {
  火: 'fire',
  冰: 'ice',
  电: 'lightning',
  魔: 'arcane',
  力: 'force',
  光: 'light',
  重: 'gravity',
  风: 'wind',
  蚀: 'corrosion',
}

const PAL: Record<string, Pal> = {
  fire: {
    d: '#7a1e12',
    m: '#e2522a',
    l: '#ffb347',
    g: '#ffd27a',
    eye: 'slit',
    totem: `<path d="M0-15C9-6 11 3 0 13C-11 3-9-6 0-15ZM0-2C4 2 4 6 0 9C-4 6-4 2 0-2Z"/>`,
  },
  ice: {
    d: '#1d4a6b',
    m: '#5fb4d9',
    l: '#d8f3ff',
    g: '#effbff',
    eye: 'round',
    totem: `<path d="M0-15L3-4L13-7L5 0L13 7L3 4L0 15L-3 4L-13 7L-5 0L-13-7L-3-4Z"/>`,
  },
  lightning: {
    d: '#4a3b0b',
    m: '#e8c531',
    l: '#fff6a8',
    g: '#fffde0',
    eye: 'star',
    totem: `<path d="M4-15L-9 2H-1L-4 15L9-3H1Z"/>`,
  },
  arcane: {
    d: '#3a1a5c',
    m: '#8e4fd6',
    l: '#d7b3ff',
    g: '#f3e6ff',
    eye: 'ring',
    totem: `<path d="M0-14L12 7H-12Z"/><circle r="4" fill="${INK}"/>`,
  },
  force: {
    d: '#4b1f2e',
    m: '#b83a5e',
    l: '#f08aa8',
    g: '#ffd0dc',
    eye: 'visor',
    totem: `<path d="M0-14L12-7V7L0 14L-12 7V-7ZM0-6L5 0L0 6L-5 0Z"/>`,
  },
  light: {
    d: '#6b5a2a',
    m: '#f2e4a6',
    l: '#fffbe6',
    g: '#ffffff',
    eye: 'glow',
    totem: `<circle r="6"/><path d="M0-15V-9M0 15V9M-15 0H-9M15 0H9M-10-10L-6-6M10 10L6 6M10-10L6-6M-10 10L-6 6" stroke-width="3"/>`,
  },
  gravity: {
    d: '#1a1838',
    m: '#3d3a7a',
    l: '#8a86c9',
    g: '#c9c5ff',
    eye: 'void',
    totem: `<circle r="7"/><ellipse rx="15" ry="5" fill="none" stroke-width="2.5" transform="rotate(-20)"/>`,
  },
  wind: {
    d: '#1d5a45',
    m: '#4fc59a',
    l: '#c8f7e2',
    g: '#eafff6',
    eye: 'swirl',
    totem: `<path d="M-2 0A4 4 0 1 1 5 3A10 10 0 1 1-12-6" fill="none" stroke-width="3.5"/>`,
  },
  corrosion: {
    d: '#2e3a12',
    m: '#7fa22a',
    l: '#d4ef6a',
    g: '#eaff9a',
    eye: 'hollow',
    totem: `<path d="M0-14C7-4 11 3 6 10C3 14-3 14-6 10C-11 3-7-4 0-14Z"/><circle cx="-3" cy="5" r="2" fill="${INK}"/><circle cx="3" cy="3" r="1.5" fill="${INK}"/>`,
  },
}

// [points, shade 0=dark 1=mid 2=light]
type Poly = [string, 0 | 1 | 2]
type Rig = {
  polys: Poly[]
  eyes: [number, number][]
  er: number
  totem: [number, number, number]
  extra?: [number, number, number]
}

const RIGS: Record<string, Rig> = {
  golem: {
    polys: [
      ['65,150 100,150 98,196 60,196', 0],
      ['120,150 155,150 160,196 122,196', 0],
      ['60,80 160,80 170,152 50,152', 1],
      ['60,80 110,80 102,152 50,152', 2],
      ['40,86 64,82 60,132 34,128', 0],
      ['156,82 180,86 186,128 160,132', 0],
      ['18,124 62,120 68,166 22,172', 1],
      ['18,124 44,122 40,170 22,172', 2],
      ['158,120 202,124 198,172 152,166', 1],
      ['176,122 202,124 198,172 180,170', 0],
      ['84,38 136,38 142,82 78,82', 1],
      ['84,38 110,38 106,82 78,82', 2],
    ],
    eyes: [
      [99, 60],
      [121, 60],
    ],
    er: 6,
    totem: [110, 116, 1.3],
  },
  wisp: {
    polys: [
      ['104,96 18,36 40,108 12,142 94,126', 1],
      ['104,96 18,36 40,108', 2],
      ['116,96 202,36 180,108 208,142 126,126', 1],
      ['116,96 202,36 180,108', 0],
      ['110,44 142,90 130,142 110,192 90,142 78,90', 1],
      ['110,44 78,90 90,142 110,122', 2],
      ['110,122 130,142 110,192', 0],
    ],
    eyes: [
      [99, 84],
      [121, 84],
    ],
    er: 7,
    totem: [110, 136, 1],
  },
  beast: {
    polys: [
      ['44,112 8,76 18,104 38,128', 0],
      ['58,144 76,144 72,192 54,192', 0],
      ['130,146 146,146 152,192 134,192', 0],
      ['50,100 150,88 170,120 150,152 60,152 38,126', 1],
      ['50,100 150,88 120,118 40,124', 2],
      ['84,148 100,148 104,194 86,194', 1],
      ['150,138 166,132 178,190 158,192', 1],
      ['154,74 160,42 174,80', 0],
      ['148,70 196,84 208,106 182,122 150,116 138,90', 1],
      ['148,70 196,84 170,96 138,90', 2],
      ['182,122 208,106 200,124', 0],
    ],
    eyes: [
      [170, 96],
      [189, 98],
    ],
    er: 5,
    totem: [98, 124, 1.1],
  },
  boss: {
    polys: [
      ['18,112 202,112 192,206 28,206', 1],
      ['18,112 110,112 100,206 28,206', 2],
      ['150,112 202,112 192,206', 0],
      ['58,60 162,60 172,132 110,154 48,132', 1],
      ['58,60 110,60 110,154 48,132', 2],
      ['78,128 142,128 110,154', 0],
      ['54,64 58,18 80,44 95,8 110,38 125,8 140,44 162,18 166,64', 1],
      ['54,64 58,18 80,44 95,8 110,38 110,64', 2],
    ],
    eyes: [
      [86, 96],
      [134, 96],
    ],
    er: 10,
    totem: [110, 178, 1.6],
    extra: [110, 48, 0.6],
  },
}

function eye(x: number, y: number, r: number, s: string, g: string): string {
  const o = `stroke="${INK}" stroke-width="2"`
  switch (s) {
    case 'slit':
      return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="${g}" ${o}/><rect x="${x - 1.2}" y="${y - r * 0.7}" width="2.4" height="${r * 1.4}" fill="${INK}"/>`
    case 'round':
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${g}" ${o}/><circle cx="${x + 1}" cy="${y + 1}" r="${r * 0.4}" fill="${INK}"/>`
    case 'star':
      return `<path d="M${x} ${y - r * 1.4}L${x + r * 0.35} ${y - r * 0.35}L${x + r * 1.4} ${y}L${x + r * 0.35} ${y + r * 0.35}L${x} ${y + r * 1.4}L${x - r * 0.35} ${y + r * 0.35}L${x - r * 1.4} ${y}L${x - r * 0.35} ${y - r * 0.35}Z" fill="${g}" ${o}/>`
    case 'ring':
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${r * 0.65}" fill="none" stroke="${g}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r * 0.25}" fill="${g}"/>`
    case 'visor':
      return `<rect x="${x - r * 1.2}" y="${y - r * 0.4}" width="${r * 2.4}" height="${r * 0.8}" fill="${g}" ${o}/>`
    case 'glow':
      return `<circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="${g}" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r * 0.8}" fill="${g}" ${o}/>`
    case 'void':
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="${g}" stroke-width="2"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.2}" fill="${g}"/>`
    case 'swirl':
      return `<path d="M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r * 0.4} ${y + r * 0.8}A${r * 0.5} ${r * 0.5} 0 1 1 ${x} ${y}" fill="none" stroke="${g}" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="${r * 1.1}" fill="none" ${o}/>`
    default:
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="${g}" stroke-width="1.6"/><path d="M${x - 1} ${y + r}Q${x} ${y + r * 2.2} ${x + 1} ${y + r}" fill="${g}"/>`
  }
}

export function creaturePortrait(element: string, role: string): string {
  const key = ALIAS[element] ?? element.toLowerCase()
  const p = PAL[key] ?? PAL.arcane
  const rig = RIGS[role] ?? RIGS.golem
  const shades = [p.d, p.m, p.l]

  const body = rig.polys
    .map(
      ([pts, s]) =>
        `<polygon points="${pts}" fill="${shades[s]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
    )
    .join('')

  const totem = ([x, y, k]: [number, number, number]) =>
    `<g transform="translate(${x} ${y}) scale(${k})" fill="${p.g}" stroke="${INK}" stroke-width="2" stroke-linejoin="round">${p.totem}</g>`

  let eyes = rig.eyes.map(([x, y]) => eye(x, y, rig.er, p.eye, p.g)).join('')
  if (key === 'arcane') {
    const [a, b] = rig.eyes
    eyes += eye((a[0] + b[0]) / 2, a[1] - rig.er * 2, rig.er * 0.7, 'ring', p.g)
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">` +
    `<ellipse cx="110" cy="204" rx="78" ry="10" fill="${INK}" opacity=".35"/>` +
    `<ellipse cx="110" cy="112" rx="96" ry="92" fill="${p.m}" opacity=".12"/>` +
    `<g>${body}</g>` +
    totem(rig.totem) +
    (rig.extra ? totem(rig.extra) : '') +
    eyes +
    `</svg>`
  )
}
