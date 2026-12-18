type Pal = [string, string, string, string, string] // sky top, sky base, ink, accent, glow
const PAL: Record<string, Pal> = {
  火: ['#3a1410', '#e8a060', '#2a0f0a', '#ff5a1f', '#ffd27a'],
  冰: ['#1d3550', '#d8eef5', '#14283a', '#7cc8e8', '#f4fbff'],
  电: ['#1a1638', '#8a86c8', '#100c26', '#ffe94a', '#cfd8ff'],
  魔: ['#140a2a', '#5a3a7a', '#0c0618', '#b07aff', '#f0d8ff'],
  力: ['#4a2a18', '#e0b880', '#2e1a0e', '#c0542a', '#ffe0a8'],
  光: ['#e8d49a', '#fff8e4', '#4a3618', '#e8b440', '#ffffff'],
  重: ['#22242e', '#8a8e9a', '#14151c', '#6a5acd', '#d4d8e8'],
  风: ['#5c88a0', '#e6f0e8', '#2a3e44', '#7fb89a', '#ffffff'],
  蚀: ['#1e2a16', '#7a8a4a', '#121a0c', '#9acd32', '#d8f088'],
}
function rng(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const f = (n: number) => n.toFixed(1)

export function realmPlate(element: string): string {
  const key = PAL[element] ? element : '魔'
  const [top, bot, ink, acc, glow] = PAL[key]
  const code = key.codePointAt(0) ?? 39764,
    seed = Math.imul(code, 2654435761) >>> 0
  const R = rng(seed),
    r = (a: number, b: number) => a + (b - a) * R()
  const k = 'rp' + code.toString(36),
    u = (s: string) => `url(#${k}${s})`,
    X = u('x')
  const ridge = (y: number, amp: number, step: number) => {
    let d = `M0 300L0 ${f(y)}`
    for (let x = step; x <= 900 + step; x += step) d += `L${x} ${f(y + r(-amp, amp))}`
    return d + 'L900 300Z'
  }
  const shade = (d: string, fill = ink, o = 1) =>
    `<path d="${d}" fill="${fill}" opacity="${o}"/><path d="${d}" fill="${u('h')}" opacity=".45"/>`
  const M: Record<string, () => string> = {
    火: () => {
      let s = ''
      for (let i = 0; i < 5; i++) {
        const x = 110 + i * 170 + r(-25, 25),
          h = r(120, 185),
          w = r(26, 40),
          b = 262,
          t = b - h - 34
        s += shade(
          `M${f(x - w)} ${b}L${f(x - w * 0.6)} ${f(b - h * 0.5)}L${f(x - w * 0.3)} ${f(b - h)}L${f(x)} ${f(t)}L${f(x + w * 0.3)} ${f(b - h)}L${f(x + w * 0.6)} ${f(b - h * 0.5)}L${f(x + w)} ${b}Z`,
          ink,
          0.85,
        )
        for (let j = 1; j < 4; j++)
          s += `<rect x="${f(x - 4)}" y="${f(b - (h * j) / 4)}" width="8" height="12" rx="4" fill="${acc}"/>`
        s += `<path d="M${f(x)} ${f(t)}c-14 -14 -4 -30 0 -44c6 14 16 28 0 44z" fill="${acc}"/><path d="M${f(x)} ${f(t - 4)}c-6 -8 -2 -16 0 -24c4 8 8 16 0 24z" fill="${glow}"/>`
        s += `<path d="M${f(x)} ${f(t - 50)}c30 -20 -10 -40 30 -70s40 -10 60 -30" fill="none" stroke="${ink}" stroke-width="7" opacity=".22" stroke-linecap="round"/>`
      }
      return s
    },
    冰: () => {
      let s = ''
      for (let i = 0; i < 16; i++) {
        const x = r(20, 880),
          h = r(60, 170),
          w = r(14, 34),
          t = x + r(-8, 8)
        s += `<path d="M${f(x - w)} 262L${f(t)} ${f(262 - h)}L${f(x + w)} 262Z" fill="${acc}" opacity=".55" stroke="${ink}" stroke-width="1.2"/><path d="M${f(t)} ${f(262 - h)}L${f(x + w * 0.3)} 262" stroke="${glow}" stroke-width="2" opacity=".8"/>`
      }
      s += shade('M140 262V170L450 140L760 170V262Z', ink, 0.7)
      for (let i = 0; i < 8; i++) {
        const x = 175 + i * 75
        s += `<path d="M${x} 262V215a22 26 0 0 1 44 0V262Z" fill="${glow}" opacity=".85"/><path d="M${x + 22} 189v73" stroke="${acc}"/>`
      }
      return s
    },
    电: () => {
      let s = ''
      const tops: number[][] = []
      for (const x of [170, 450, 730]) {
        const y = 262 - r(150, 190),
          d = `M${x - 45} 262L${x - 12} ${f(y + 20)}H${x + 12}L${x + 45} 262Z`
        tops.push([x, y])
        s += shade(d, ink, 0.6) + `<path d="${d}" fill="${X}" opacity=".6"/>`
        for (let j = 0; j < 4; j++)
          s += `<ellipse cx="${x}" cy="${f(y + 12 - j * 9)}" rx="${26 - j * 4}" ry="6" fill="none" stroke="${acc}" stroke-width="3"/>`
        s += `<circle cx="${x}" cy="${f(y - 28)}" r="9" fill="${glow}"/>`
      }
      const bolt = (a: number[], b: number[]) => {
        let d = `M${a[0]} ${f(a[1] - 28)}`
        for (let t = 1; t < 8; t++)
          d += `L${f(a[0] + ((b[0] - a[0]) * t) / 8)} ${f(a[1] - 28 + ((b[1] - a[1]) * t) / 8 + r(-22, 22))}`
        d += `L${b[0]} ${f(b[1] - 28)}`
        return `<path d="${d}" fill="none" stroke="${acc}" stroke-width="8" opacity=".3"/><path d="${d}" fill="none" stroke="${glow}" stroke-width="2.5"/>`
      }
      return s + bolt(tops[0], tops[1]) + bolt(tops[1], tops[2]) + bolt(tops[2], [890, 80])
    },
    魔: () => {
      let s = ''
      for (let i = 0; i < 60; i++)
        s += `<circle cx="${f(r(0, 900))}" cy="${f(r(10, 150))}" r="${f(r(0.5, 2))}" fill="${glow}" opacity="${f(r(0.3, 1))}"/>`
      s +=
        shade('M300 262V160H600V262ZM320 160A130 110 0 0 1 580 160Z', ink, 0.8) +
        `<path d="M450 50V18" stroke="${acc}" stroke-width="3"/><circle cx="450" cy="16" r="5" fill="${glow}"/>`
      for (let x = 315; x < 590; x += 30)
        s += `<rect x="${x}" y="175" width="20" height="80" fill="${acc}" opacity=".35"/><path d="M${x + 2} 190h16M${x + 2} 210h16M${x + 2} 230h16" stroke="${glow}" opacity=".5"/>`
      s += `<ellipse cx="450" cy="120" rx="250" ry="40" fill="none" stroke="${acc}" stroke-width="1.5" transform="rotate(-8 450 120)"/><ellipse cx="450" cy="110" rx="190" ry="60" fill="none" stroke="${glow}" stroke-dasharray="4 6" transform="rotate(12 450 110)"/>`
      for (let i = 0; i < 9; i++)
        s += `<rect x="-9" y="-6" width="18" height="12" fill="${acc}" stroke="${glow}" stroke-width=".8" transform="translate(${f(r(80, 820))} ${f(r(40, 200))}) rotate(${f(r(-40, 40))})"/>`
      return s
    },
    力: () => {
      const th: number[] = []
      let d = 'M100 262'
      for (let x = 100; x <= 800; x += 20) {
        const t =
          262 -
          140 * (0.35 + 0.65 * Math.sin((Math.PI * (x - 100)) / 700)) * (R() < 0.3 ? r(0.4, 0.7) : r(0.9, 1))
        th.push(t)
        d += `L${x} ${f(t)}`
      }
      let s = shade(d + 'L800 262Z', ink, 0.75)
      for (let row = 0; row < 3; row++)
        for (let x = 112; x < 780; x += 42) {
          const y = 258 - row * 44
          if (y - 40 > th[Math.round((x + 14 - 100) / 20)])
            s += `<path d="M${x} ${y}v-22a14 14 0 0 1 28 0v22z" fill="${bot}" opacity=".85"/>`
        }
      for (const x of [60, 210, 690, 850])
        s +=
          shade(`M${x - 9} 266V${f(266 - r(50, 110))}l5 -8l6 6l7 -10V266Z`, ink, 0.9) +
          `<ellipse cx="${x + 30}" cy="262" rx="12" ry="7" fill="${ink}"/>`
      return s
    },
    光: () => {
      const glass = [acc, '#b8406a', '#3f6fb8', '#4fa070']
      let s = shade(
        'M240 262V200H660V262ZM260 262V140L300 50L340 140V262ZM560 262V140L600 50L640 140V262ZM340 262V120L450 40L560 120V262Z',
        ink,
        0.8,
      )
      s += `<circle cx="450" cy="135" r="40" fill="${ink}"/>`
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          b = a + Math.PI / 6
        s += `<path d="M450 135L${f(450 + 36 * Math.cos(a))} ${f(135 + 36 * Math.sin(a))}A36 36 0 0 1 ${f(450 + 36 * Math.cos(b))} ${f(135 + 36 * Math.sin(b))}Z" fill="${glass[i % 4]}" stroke="${ink}" stroke-width="1.5"/>`
      }
      s += `<circle cx="450" cy="135" r="10" fill="${glow}" stroke="${ink}" stroke-width="1.5"/>`
      ;[292, 592, 372, 412, 472, 512].forEach((x, i) => {
        s += `<path d="M${x} 250v-50a8 12 0 0 1 16 0v50z" fill="${glass[i % 4]}" stroke="${ink}"/>`
      })
      for (let i = 0; i < 7; i++) {
        const a = ((-60 + i * 20) * Math.PI) / 180,
          b = a + 0.14
        s += `<path d="M450 135L${f(450 + Math.sin(a) * 520)} 300L${f(450 + Math.sin(b) * 520)} 300Z" fill="${glow}" opacity=".22"/>`
      }
      return s
    },
    重: () => {
      let s = ''
      for (let i = 0; i < 6; i++) {
        const x = 90 + i * 145 + r(-20, 20),
          y = r(50, 150),
          w = r(40, 70),
          h = r(70, 110),
          a = r(-12, 12)
        s += `<ellipse cx="${f(x)}" cy="262" rx="${f(w * 0.9)}" ry="6" fill="${ink}" opacity=".3"/><path d="M${f(x)} ${f(y + h)}V265" stroke="${ink}" stroke-width="2" stroke-dasharray="6 3" opacity=".6"/>`
        s +=
          `<g transform="rotate(${f(a)} ${f(x)} ${f(y)})">` +
          shade(
            `M${f(x - w / 2)} ${f(y)}h${f(w)}v${f(h * 0.6)}L${f(x + w * 0.2)} ${f(y + h)}L${f(x - w * 0.3)} ${f(y + h * 0.7)}Z`,
            ink,
            0.8,
          ) +
          `<path d="M${f(x - w / 2 + 6)} ${f(y + 10)}h${f(w - 12)}" stroke="${acc}" stroke-width="3"/><circle cx="${f(x)}" cy="${f(y + h * 0.35)}" r="6" fill="${acc}"/></g>`
      }
      return s
    },
    风: () => {
      let s = shade(
        'M0 262V120Q60 100 120 130L180 150L230 262ZM900 262V90Q830 80 770 110L700 160L640 262Z',
        ink,
        0.75,
      )
      for (const [x, y] of [
        [60, 112],
        [150, 142],
        [830, 88],
        [760, 118],
      ]) {
        const a = r(0, 90)
        s +=
          shade(`M${x - 12} ${y}L${x - 7} ${y - 42}H${x + 7}L${x + 12} ${y}Z`, bot, 0.95) +
          `<g transform="translate(${x} ${y - 42})">`
        for (let j = 0; j < 4; j++)
          s += `<g transform="rotate(${f(a + j * 90)})"><path d="M0 0L-5 -50H5Z" fill="${glow}" stroke="${ink}"/><path d="M-3 -14V-48M3 -14V-48" stroke="${ink}" stroke-width=".5"/></g>`
        s += `<circle r="4" fill="${acc}" stroke="${ink}"/></g>`
      }
      for (let i = 0; i < 5; i++) {
        const x = r(200, 600),
          y = r(40, 200)
        s += `<path d="M${f(x)} ${f(y)}c40 -20 80 20 120 0s60 -30 40 -50s-30 10 -10 20" fill="none" stroke="${glow}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`
      }
      return s
    },
    蚀: () => {
      let s = ''
      for (let i = 0; i < 5; i++)
        s += `<ellipse cx="${f(r(80, 820))}" cy="${f(r(250, 262))}" rx="${f(r(60, 130))}" ry="${f(r(5, 9))}" fill="${acc}" opacity=".45"/>`
      for (let i = 0; i < 7; i++) {
        const x = 60 + i * 130 + r(-20, 20),
          h = r(90, 170)
        let d = `M${f(x)} 265Q${f(x + r(-10, 10))} ${f(265 - h / 2)} ${f(x + r(-6, 6))} ${f(265 - h)}`
        for (let j = 0; j < 4; j++) {
          const y = 265 - h * r(0.45, 0.9),
            g = j % 2 ? 1 : -1
          d += `M${f(x)} ${f(y)}q${g * 15} -10 ${f(g * r(25, 45))} ${f(-r(15, 40))}`
        }
        s += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${f(r(3, 6))}" stroke-linecap="round"/>`
      }
      for (let i = 0; i < 25; i++)
        s += `<circle cx="${f(r(40, 860))}" cy="${f(r(200, 262))}" r="${f(r(2, 7))}" fill="none" stroke="${acc}" stroke-width="1.2"/>`
      for (let i = 0; i < 4; i++)
        s += `<ellipse cx="${f(r(100, 800))}" cy="${150 + i * 30}" rx="${f(r(200, 380))}" ry="${f(r(10, 18))}" fill="${glow}" opacity=".18"/>`
      return s
    },
  }
  let sky = '',
    gh = ''
  for (let y = 14; y < 150; y += 6) {
    sky += `M8 ${y}`
    for (let x = 60; x <= 900; x += 60) sky += `L${x} ${f(y + r(-0.8, 0.8))}`
  }
  for (let i = 0; i < 140; i++) {
    const x = r(10, 890),
      y = r(272, 294),
      l = r(4, 12)
    gh += `M${f(x)} ${f(y)}l${f(l)} ${f(-l * 0.6)}`
  }
  const corner = `<path d="M6 46V6H46M16 38Q16 16 38 16M24 24l8 8" fill="none" stroke="${ink}" stroke-width="2"/><circle cx="24" cy="24" r="4" fill="${acc}" stroke="${ink}"/>`
  const corners = [
    '',
    'translate(900 0) scale(-1 1)',
    'translate(0 300) scale(1 -1)',
    'translate(900 300) scale(-1 -1)',
  ]
    .map((t) => `<g transform="${t}">${corner}</g>`)
    .join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300" preserveAspectRatio="xMidYMid meet"><defs>` +
    `<linearGradient id="${k}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient>` +
    `<radialGradient id="${k}g"><stop offset="0" stop-color="${glow}" stop-opacity=".9"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${k}v" r=".75"><stop offset=".6" stop-color="${ink}" stop-opacity="0"/><stop offset="1" stop-color="${ink}" stop-opacity=".45"/></radialGradient>` +
    `<pattern id="${k}h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V5" stroke="${ink}" stroke-width=".9"/></pattern>` +
    `<pattern id="${k}x" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7M0 0H7" stroke="${ink}" stroke-width="1"/></pattern>` +
    `<filter id="${k}w" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="${seed % 89}"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>` +
    `<filter id="${k}p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed % 97}"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 .15 0 0 0 0 .1 .6 0 0 0 -.2"/></filter>` +
    `<clipPath id="${k}c"><rect x="6" y="6" width="888" height="288"/></clipPath></defs><g clip-path="${u('c')}">` +
    `<rect width="900" height="300" fill="${u('s')}"/><circle cx="${f(r(150, 750))}" cy="${f(r(60, 110))}" r="130" fill="${u('g')}"/>` +
    `<path d="${sky}" fill="none" stroke="${ink}" stroke-width=".6" opacity=".08"/><g filter="${u('w')}">` +
    `<path d="${ridge(r(150, 175), 25, 45)}" fill="${ink}" opacity=".18"/><rect y="180" width="900" height="70" fill="${bot}" opacity=".25"/>` +
    shade(ridge(208, 16, 30), ink, 0.3) +
    M[key]() +
    shade(ridge(268, 4, 30), ink, 0.92) +
    `</g>` +
    `<path d="${gh}" stroke="${bot}" stroke-width=".8" opacity=".35"/><rect width="900" height="300" fill="${u('v')}"/><rect width="900" height="300" filter="${u('p')}"/></g>` +
    `<rect x="6" y="6" width="888" height="288" fill="none" stroke="${ink}" stroke-width="3"/><rect x="12" y="12" width="876" height="276" fill="none" stroke="${acc}"/>` +
    corners +
    `<path d="M440 6L450 0L460 6L450 12Z" fill="${acc}" stroke="${ink}"/></svg>`
  )
}
