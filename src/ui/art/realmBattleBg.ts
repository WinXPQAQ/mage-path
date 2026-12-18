// 九域与教学林地的 16:9 战场背景（1280×720）。墨线平涂，分层：天光 → 雾与光束 → 远景地标 → 中景 → 地面 → 右侧石台 → 前景暗角与元素粒子。
// 构图约束：顶栏、底部手牌带、左下法师前景保持暗而简；中央留给弹道；石台顶面椭圆见 BATTLE_BG_STAGE。
import type { Element } from '../../game/types'
import { blobPath, fern, foliage, mulberry, trunk } from './backgrounds'

export const BATTLE_BG_W = 1280
export const BATTLE_BG_H = 720
/** 敌人站立的石台顶面椭圆（背景坐标） */
export const BATTLE_BG_STAGE = { cx: 1000, groundY: 455, rx: 250, ry: 44 }

const INK = '#120e18'
type Rnd = () => number
const f = (n: number) => (Math.round(n * 10) / 10).toString()

interface Realm {
  seed: number
  sky: [string, string, string]
  glow: { x: number; y: number; r: number; c: string; a: number }
  far: string
  mid: string
  ground: [string, string, string]
  plat: { top: string; hi: string; side: string; dark: string; rune: string }
  fog: string
  mote: string
  horizon: number
  sky2?: (r: Rnd) => string
  farArt?: (r: Rnd, c: Realm) => string
  midArt?: (r: Rnd, c: Realm) => string
  groundArt?: (r: Rnd, c: Realm) => string
  fgArt?: (r: Rnd, c: Realm) => string
  motes?: (r: Rnd, c: Realm) => string
}

/** 起伏山脊：从 y 附近起伏，向下填满 */
function ridge(r: Rnd, y: number, amp: number, step: number, fill: string, ink = 0, sharp = false): string {
  let d = `M-20 ${y}`
  for (let x = -20; x <= 1300; x += step) {
    const yy = y - r() * amp
    d += sharp ? ` L${f(x + step / 2)} ${f(yy)} L${f(x + step)} ${f(y - r() * amp * 0.3)}` : ` Q${f(x + step / 2)} ${f(yy)} ${f(x + step)} ${f(y - r() * amp * 0.35)}`
  }
  d += ' L1300 720 L-20 720Z'
  return `<path d="${d}" fill="${fill}"${ink ? ` stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"` : ''}/>`
}

/** 尖塔 / 晶簇 */
function spire(x: number, base: number, h: number, w: number, c: [string, string], ink = 3, lean = 0): string {
  const tip = `${f(x + lean)} ${f(base - h)}`
  return (
    `<path d="M${f(x - w / 2)} ${base} L${tip} L${f(x + w / 2)} ${base}Z" fill="${c[0]}" stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"/>` +
    `<path d="M${f(x + w * 0.05)} ${base} L${tip} L${f(x + w / 2)} ${base}Z" fill="${c[1]}"/>`
  )
}

/** 圆拱 */
function arch(x: number, base: number, w: number, h: number, t: number, c: string, ink = 3): string {
  const ox = x - w / 2
  const ix = x - w / 2 + t
  const iw = w - 2 * t
  return `<path d="M${f(ox)} ${base} V${f(base - h + w / 2)} A${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(ox + w)} ${f(base - h + w / 2)} V${base} H${f(ix + iw)} V${f(base - h + w / 2 + t * 0.4)} A${f(iw / 2)} ${f(iw / 2)} 0 0 0 ${f(ix)} ${f(base - h + w / 2 + t * 0.4)} V${base}Z" fill="${c}" stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"/>`
}

function dots(r: Rnd, n: number, x0: number, x1: number, y0: number, y1: number, c: string, rmin: number, rmax: number, op = 0.8): string {
  let o = `<g fill="${c}" opacity="${op}">`
  for (let i = 0; i < n; i++) o += `<circle cx="${f(x0 + r() * (x1 - x0))}" cy="${f(y0 + r() * (y1 - y0))}" r="${f(rmin + r() * (rmax - rmin))}"/>`
  return o + '</g>'
}

/** 右侧敌方石台：顶面椭圆 + 前沿厚度 + 符文环 + 投影 */
function platform(c: Realm, r: Rnd): string {
  const { cx, groundY: y, rx, ry } = BATTLE_BG_STAGE
  const p = c.plat
  const thick = 40
  let o = `<ellipse cx="${cx}" cy="${y + thick + 18}" rx="${rx + 30}" ry="${ry + 8}" fill="${INK}" opacity="0.45"/>`
  // 侧面
  o += `<path d="M${cx - rx} ${y} L${cx - rx + 8} ${y + thick} A${rx - 8} ${ry} 0 0 0 ${cx + rx - 8} ${y + thick} L${cx + rx} ${y} A${rx} ${ry} 0 0 1 ${cx - rx} ${y}Z" fill="${p.side}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`
  o += `<path d="M${cx + rx * 0.35} ${y + ry * 0.93} L${cx + rx * 0.37} ${y + thick + ry * 0.93} A${rx - 8} ${ry} 0 0 0 ${cx + rx - 8} ${y + thick} L${cx + rx} ${y}Z" fill="${p.dark}"/>`
  // 石缝
  o += `<g stroke="${INK}" stroke-width="2.5" opacity="0.6" stroke-linecap="round">`
  for (let i = 0; i < 7; i++) {
    const a = -0.85 + (i / 6) * 1.7
    const x = cx + Math.sin(a) * rx * 0.96
    const yy = y + Math.cos(a) * ry * 0.96
    o += `<path d="M${f(x)} ${f(yy)} l${f(r() * 4 - 2)} ${f(thick * (0.6 + r() * 0.35))}"/>`
  }
  o += '</g>'
  // 顶面
  o += `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${p.top}" stroke="${INK}" stroke-width="5"/>`
  o += `<ellipse cx="${cx - rx * 0.1}" cy="${y - ry * 0.18}" rx="${rx * 0.82}" ry="${ry * 0.62}" fill="${p.hi}" opacity="0.55"/>`
  // 符文环
  o += `<ellipse cx="${cx}" cy="${y + 2}" rx="${rx * 0.78}" ry="${ry * 0.64}" fill="none" stroke="${p.rune}" stroke-width="3" opacity="0.55"/>`
  o += `<ellipse cx="${cx}" cy="${y + 2}" rx="${rx * 0.62}" ry="${ry * 0.5}" fill="none" stroke="${p.rune}" stroke-width="1.5" stroke-dasharray="14 10" opacity="0.45"/>`
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const x = cx + Math.cos(a) * rx * 0.7
    const yy = y + 2 + Math.sin(a) * ry * 0.57
    o += `<path d="M${f(x - 5)} ${f(yy)} L${f(x)} ${f(yy - 4)} L${f(x + 5)} ${f(yy)} L${f(x)} ${f(yy + 4)}Z" fill="${p.rune}" opacity="0.6"/>`
  }
  // 前沿高光
  o += `<path d="M${cx - rx + 10} ${y + 6} A${rx - 6} ${ry - 4} 0 0 0 ${cx + rx * 0.3} ${y + ry - 2}" fill="none" stroke="${p.hi}" stroke-width="3" opacity="0.7"/>`
  return o
}

function compose(c: Realm): string {
  const r = mulberry(c.seed)
  const H = c.horizon
  const defs = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset="0.55" stop-color="${c.sky[1]}"/><stop offset="1" stop-color="${c.sky[2]}"/></linearGradient>
<radialGradient id="glw" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${c.glow.c}" stop-opacity="${c.glow.a}"/><stop offset="1" stop-color="${c.glow.c}" stop-opacity="0"/></radialGradient>
<linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.ground[0]}"/><stop offset="0.4" stop-color="${c.ground[1]}"/><stop offset="1" stop-color="${c.ground[2]}"/></linearGradient>
<linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.fog}" stop-opacity="0"/><stop offset="0.55" stop-color="${c.fog}" stop-opacity="0.42"/><stop offset="1" stop-color="${c.fog}" stop-opacity="0"/></linearGradient>
<radialGradient id="spot" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${c.glow.c}" stop-opacity="0.22"/><stop offset="1" stop-color="${c.glow.c}" stop-opacity="0"/></radialGradient>
<linearGradient id="topd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040a" stop-opacity="0.7"/><stop offset="1" stop-color="#05040a" stop-opacity="0"/></linearGradient>
<linearGradient id="botd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040a" stop-opacity="0"/><stop offset="1" stop-color="#05040a" stop-opacity="0.78"/></linearGradient>
<radialGradient id="lbd" cx="0" cy="1" r="1"><stop offset="0" stop-color="#05040a" stop-opacity="0.72"/><stop offset="0.6" stop-color="#05040a" stop-opacity="0.25"/><stop offset="1" stop-color="#05040a" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx="0.55" cy="0.45" r="0.78"><stop offset="0.55" stop-color="#05040a" stop-opacity="0"/><stop offset="1" stop-color="#05040a" stop-opacity="0.66"/></radialGradient>
<filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>`
  const groundPath = `M0 ${H + 6} C 200 ${H - 4}, 420 ${H + 8}, 640 ${H + 2} C 860 ${H - 4}, 1080 ${H + 6}, 1280 ${H} L1280 720 L0 720Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${defs}
<rect width="1280" height="720" fill="url(#sky)"/>
<ellipse cx="${c.glow.x}" cy="${c.glow.y}" rx="${c.glow.r}" ry="${c.glow.r * 0.8}" fill="url(#glw)"/>
${c.sky2?.(r) ?? ''}
${ridge(r, H - 40, 90, 160, c.far)}
${c.farArt?.(r, c) ?? ''}
<rect y="${H - 120}" width="1280" height="200" fill="url(#fog)"/>
${ridge(r, H - 4, 46, 120, c.mid, 3)}
${c.midArt?.(r, c) ?? ''}
<path d="${groundPath}" fill="url(#gnd)"/>
<path d="M0 ${H + 6} C 200 ${H - 4}, 420 ${H + 8}, 640 ${H + 2} C 860 ${H - 4}, 1080 ${H + 6}, 1280 ${H}" fill="none" stroke="${INK}" stroke-opacity="0.55" stroke-width="3"/>
<ellipse cx="${BATTLE_BG_STAGE.cx}" cy="${BATTLE_BG_STAGE.groundY - 10}" rx="360" ry="120" fill="url(#spot)"/>
${c.groundArt?.(r, c) ?? ''}
${platform(c, r)}
${c.motes?.(r, c) ?? dots(r, 40, 360, 1280, 80, 560, c.mote, 1.2, 3, 0.7)}
${c.fgArt?.(r, c) ?? ''}
<rect width="1280" height="110" fill="url(#topd)"/>
<rect y="520" width="1280" height="200" fill="url(#botd)"/>
<rect x="0" y="300" width="560" height="420" fill="url(#lbd)"/>
<rect width="1280" height="720" fill="url(#vig)"/>
</svg>`
}

// ---------------- 九域 ----------------

const REALMS: Record<Element, Realm> = {
  火: {
    seed: 101,
    sky: ['#1a0a0c', '#4a1612', '#8a3218'],
    glow: { x: 760, y: 300, r: 420, c: '#ff8a3a', a: 0.45 },
    far: '#2a0e0e',
    mid: '#3a1410',
    ground: ['#4a1c12', '#2e1210', '#140808'],
    plat: { top: '#4a3a3a', hi: '#6e5048', side: '#2a1e20', dark: '#1a1214', rune: '#ff8a3a' },
    fog: '#ff6a2a',
    mote: '#ffb040',
    horizon: 372,
    farArt: (r) => {
      let o = ''
      for (const [x, h, w] of [[140, 230, 70], [300, 170, 54], [620, 140, 46], [1180, 250, 80], [860, 120, 40]] as const) {
        o += spire(x, 360, h, w, ['#1e0a0a', '#2e1010'], 3, r() * 10 - 5)
        o += `<path d="M${x - 2} ${360 - h * 0.7} l3 ${h * 0.25} l-4 ${h * 0.2}" stroke="#ff6a2a" stroke-width="2.5" fill="none" opacity="0.8"/>`
      }
      o += `<path d="M560 250 L620 160 L700 250Z" fill="#2a0e0e"/><path d="M600 190 C 610 140, 640 120, 650 80 C 660 120, 630 150, 640 190Z" fill="#ff7a2a" opacity="0.35" filter="url(#bl)"/>`
      return o
    },
    groundArt: () =>
      `<path d="M0 520 C 140 500, 260 470, 420 440 C 520 420, 600 412, 700 400 L 704 410 C 610 424, 530 436, 430 458 C 280 492, 150 530, 0 560Z" fill="#ff7a2a" stroke="${INK}" stroke-width="3"/>` +
      `<path d="M40 532 C 160 506, 290 474, 440 446 C 540 428, 610 418, 690 406" fill="none" stroke="#ffd36a" stroke-width="3" opacity="0.85"/>` +
      `<ellipse cx="560" cy="440" rx="200" ry="40" fill="#ff7a2a" opacity="0.12"/>` +
      `<g fill="#1e0c0a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M560 470 L590 452 L630 460 L640 480Z"/><path d="M700 520 L740 498 L790 506 L800 530Z"/></g>`,
    fgArt: (r) => spire(1250, 720, 300, 120, ['#140808', '#1e0c0c'], 5, -20) + spire(40, 720, 360, 150, ['#120707', '#1c0a0a'], 5, 20),
    motes: (r) => dots(r, 60, 340, 1280, 60, 640, '#ffb040', 1.2, 3.4, 0.85) + dots(r, 16, 340, 1280, 200, 640, '#ffe08a', 1, 2, 0.9),
  },
  冰: {
    seed: 202,
    sky: ['#081626', '#173a58', '#3c7896'],
    glow: { x: 900, y: 180, r: 380, c: '#bff6ff', a: 0.35 },
    far: '#1c3e58',
    mid: '#2a5874',
    ground: ['#8ab8cc', '#4a7c96', '#16324a'],
    plat: { top: '#b8dcea', hi: '#eafaff', side: '#5a8aa4', dark: '#2e5670', rune: '#7fe8ff' },
    fog: '#cdf4ff',
    mote: '#ffffff',
    horizon: 370,
    sky2: () =>
      `<g filter="url(#bl)" opacity="0.6"><path d="M100 120 C 300 60, 500 160, 700 90 C 880 30, 1060 120, 1280 70 L1280 120 C 1060 170, 880 80, 700 140 C 500 210, 300 110, 100 170Z" fill="#6affc8" opacity="0.5"/><path d="M200 60 C 420 20, 620 100, 860 40 C 1000 10, 1140 60, 1280 30 L1280 60 C 1140 90, 1000 40, 860 70 C 620 130, 420 50, 200 90Z" fill="#7fd8ff" opacity="0.5"/></g>`,
    farArt: (r) => {
      let o = ''
      for (let i = 0; i < 9; i++) {
        const x = 60 + i * 150 + r() * 40
        o += spire(x, 345, 90 + r() * 140, 34 + r() * 30, ['#7fb6d0', '#c8ecf8'], 3, r() * 16 - 8)
      }
      return o
    },
    groundArt: (r) => {
      let o = `<g stroke="#2e5670" stroke-width="2.5" fill="none" opacity="0.6" stroke-linecap="round">`
      for (let i = 0; i < 12; i++) {
        const x = 300 + r() * 600
        const y = 420 + r() * 200
        o += `<path d="M${f(x)} ${f(y)} l${f(30 + r() * 40)} ${f(r() * 10 - 5)} l${f(20 + r() * 20)} ${f(r() * 16 - 8)}"/>`
      }
      return o + `</g><ellipse cx="560" cy="470" rx="220" ry="26" fill="#eafaff" opacity="0.25"/>`
    },
    fgArt: () => spire(1240, 720, 280, 130, ['#4a7c96', '#8ab8cc'], 5, -24) + spire(60, 720, 320, 160, ['#2e5670', '#5a8aa4'], 5, 26),
    motes: (r) => dots(r, 80, 0, 1280, 40, 700, '#ffffff', 1.2, 3.2, 0.75),
  },
  电: {
    seed: 303,
    sky: ['#0c0a22', '#241c52', '#3e2e78'],
    glow: { x: 640, y: 120, r: 420, c: '#a898ff', a: 0.4 },
    far: '#1c1640',
    mid: '#2a2156',
    ground: ['#3a3266', '#221c46', '#0e0c22'],
    plat: { top: '#5a5270', hi: '#8a80a8', side: '#2e2842', dark: '#1c1830', rune: '#ffe066' },
    fog: '#8a7cff',
    mote: '#ffe066',
    horizon: 376,
    sky2: (r) => {
      let o = `<g filter="url(#bl)">${[0, 1, 2, 3].map((i) => `<path d="${blobPath(r, 200 + i * 320, 90 + r() * 40, 240, 70)}" fill="#1a1440" opacity="0.9"/>`).join('')}</g>`
      const bolt = (x: number) => {
        let d = `M${x} 60`
        let y = 60
        let xx = x
        while (y < 300) {
          y += 30 + r() * 30
          xx += r() * 40 - 20
          d += ` L${f(xx)} ${f(y)}`
        }
        return `<path d="${d}" stroke="#fff6b0" stroke-width="3" fill="none" opacity="0.8"/><path d="${d}" stroke="#ffe066" stroke-width="9" fill="none" opacity="0.25" filter="url(#bl)"/>`
      }
      return o + bolt(240) + bolt(1180)
    },
    farArt: () => {
      let o = ''
      for (const [x, h] of [[180, 210], [420, 150], [1150, 240], [760, 130]] as const) {
        o += `<path d="M${x - 10} 360 L${x - 4} ${360 - h} H${x + 4} L${x + 10} 360Z" fill="#3a2a22" stroke="${INK}" stroke-width="3"/>`
        for (let k = 0; k < 4; k++) o += `<ellipse cx="${x}" cy="${360 - h * 0.3 - k * h * 0.15}" rx="${16 - k * 2}" ry="5" fill="none" stroke="#c87a3a" stroke-width="3"/>`
        o += `<circle cx="${x}" cy="${360 - h - 8}" r="9" fill="#ffe066" stroke="${INK}" stroke-width="3"/><circle cx="${x}" cy="${360 - h - 8}" r="26" fill="#ffe066" opacity="0.2"/>`
      }
      return o
    },
    groundArt: (r) => {
      let o = `<g stroke="#ffe066" stroke-width="2" fill="none" opacity="0.5">`
      for (let i = 0; i < 6; i++) {
        const x = 380 + r() * 520
        const y = 430 + r() * 160
        o += `<path d="M${f(x)} ${f(y)} l14 -6 l-6 10 l16 -4"/>`
      }
      return o + `</g>`
    },
    fgArt: () => spire(1250, 720, 240, 110, ['#14102a', '#1e1838'], 5, -10) + spire(50, 720, 300, 150, ['#100c22', '#1a1430'], 5, 20),
    motes: (r) => dots(r, 50, 300, 1280, 80, 620, '#ffe066', 1, 2.6, 0.85),
  },
  魔: {
    seed: 404,
    sky: ['#0e0718', '#2a1240', '#4a2266'],
    glow: { x: 820, y: 150, r: 460, c: '#c070ff', a: 0.42 },
    far: '#1e0e2e',
    mid: '#2c1640',
    ground: ['#3c2654', '#241636', '#0e0818'],
    plat: { top: '#4e4466', hi: '#7a6c98', side: '#2a223c', dark: '#1a1428', rune: '#e0a8ff' },
    fog: '#a060e0',
    mote: '#e7b6ff',
    horizon: 370,
    sky2: (r) => dots(r, 70, 0, 1280, 10, 260, '#f4e6ff', 0.8, 2, 0.8),
    farArt: () =>
      arch(260, 360, 150, 220, 26, '#2a1640') +
      arch(1120, 360, 170, 260, 28, '#2a1640') +
      `<path d="M560 360 V230 H586 V360Z" fill="#2a1640" stroke="${INK}" stroke-width="3"/><path d="M560 230 L600 214 L586 238Z" fill="#2a1640" stroke="${INK}" stroke-width="3"/>` +
      `<g fill="none" stroke="#e0a8ff" opacity="0.55"><circle cx="680" cy="170" r="60" stroke-width="3"/><circle cx="680" cy="170" r="44" stroke-width="1.5" stroke-dasharray="8 6"/><circle cx="400" cy="120" r="30" stroke-width="2"/></g>`,
    midArt: () => arch(470, 400, 90, 120, 18, '#3a2054') + arch(1240, 410, 100, 150, 20, '#3a2054'),
    groundArt: () =>
      `<ellipse cx="560" cy="480" rx="230" ry="34" fill="none" stroke="#c88aff" stroke-width="2" opacity="0.35"/><g fill="#3a2054" stroke="${INK}" stroke-width="3"><path d="M640 520 L700 510 L720 530 L650 536Z"/><path d="M380 470 L420 462 L430 478Z"/></g>`,
    fgArt: () => arch(-10, 720, 220, 420, 50, '#120a1c', 5),
    motes: (r) => dots(r, 50, 300, 1280, 80, 620, '#e7b6ff', 1, 3, 0.8),
  },
  力: {
    seed: 505,
    sky: ['#1e140c', '#4a3018', '#8a5a2a'],
    glow: { x: 700, y: 240, r: 440, c: '#ffc070', a: 0.38 },
    far: '#3a2614',
    mid: '#4a3018',
    ground: ['#8a6434', '#5a3e1e', '#20140a'],
    plat: { top: '#9a8060', hi: '#c8aa80', side: '#5a4428', dark: '#3a2a18', rune: '#ffd27a' },
    fog: '#e0a060',
    mote: '#ffe1a0',
    horizon: 372,
    farArt: () => {
      let o = `<path d="M60 360 V250 H1220 V360Z" fill="#3e2a16" stroke="${INK}" stroke-width="3"/>`
      for (let i = 0; i < 14; i++) o += arch(110 + i * 80, 340, 52, 76, 10, '#2c1c0e', 2)
      o += `<path d="M60 250 H1220 V236 H60Z" fill="#5a3e20" stroke="${INK}" stroke-width="3"/>`
      for (const x of [220, 520, 820, 1100]) o += `<path d="M${x} 236 V170" stroke="${INK}" stroke-width="4"/><path d="M${x} 172 L${x + 40} 182 L${x} 196Z" fill="#a8402a" stroke="${INK}" stroke-width="2.5"/>`
      return o
    },
    midArt: () => {
      let o = ''
      for (const [x, h] of [[150, 140], [430, 110], [1230, 170]] as const) o += `<path d="M${x - 18} 410 V${410 - h} H${x + 18} V410Z" fill="#6a4c2a" stroke="${INK}" stroke-width="3"/><path d="M${x + 4} 410 V${410 - h} H${x + 18} V410Z" fill="#4a3418"/><path d="M${x - 24} ${410 - h} H${x + 24} V${400 - h} H${x - 24}Z" fill="#8a6a3a" stroke="${INK}" stroke-width="3"/>`
      return o
    },
    groundArt: (r) => {
      let o = `<g stroke="#4a3418" stroke-width="2" opacity="0.6">`
      for (let i = 0; i < 9; i++) o += `<path d="M${f(i * 160 - 40)} 720 L${f(500 + i * 40)} 400"/>`
      return o + `</g><ellipse cx="560" cy="490" rx="240" ry="30" fill="#ffe1a0" opacity="0.14"/>`
    },
    fgArt: () => `<path d="M0 420 H90 V720 H0Z" fill="#1e140a" stroke="${INK}" stroke-width="5"/><path d="M1200 440 H1280 V720 H1200Z" fill="#1e140a" stroke="${INK}" stroke-width="5"/>`,
    motes: (r) => dots(r, 40, 300, 1280, 120, 600, '#ffe1a0', 1, 2.6, 0.6),
  },
  光: {
    seed: 606,
    sky: ['#2a2234', '#6a5a5a', '#b09a78'],
    glow: { x: 640, y: 60, r: 520, c: '#fff2c0', a: 0.5 },
    far: '#5a4a50',
    mid: '#6e5c54',
    ground: ['#9a8468', '#6a5844', '#241c18'],
    plat: { top: '#d8ccb0', hi: '#fff6dc', side: '#8a7a5a', dark: '#5a4c36', rune: '#ffe680' },
    fog: '#fff0c8',
    mote: '#fff6d0',
    horizon: 374,
    sky2: () =>
      `<g filter="url(#bl)" fill="#fff4c8" opacity="0.32"><polygon points="600,0 680,0 820,470 700,470"/><polygon points="840,0 890,0 1100,440 1020,440"/><polygon points="360,0 400,0 380,470 300,470"/></g>`,
    farArt: () => {
      let o = ''
      for (const [x, h, w] of [[300, 260, 60], [420, 200, 46], [900, 300, 70], [1040, 220, 50], [180, 170, 40]] as const) {
        o += `<path d="M${x - w / 2} 360 V${360 - h + w} L${x} ${360 - h} L${x + w / 2} ${360 - h + w} V360Z" fill="#6a5a5e" stroke="${INK}" stroke-width="3"/>`
        o += `<path d="M${x - 6} ${360 - h + w + 20} a6 6 0 0 1 12 0 v24 h-12Z" fill="#ffe680" opacity="0.8"/>`
      }
      o += `<circle cx="900" cy="150" r="22" fill="none" stroke="#ffe680" stroke-width="4"/>`
      return o
    },
    groundArt: () => `<ellipse cx="560" cy="470" rx="260" ry="34" fill="#fff4c8" opacity="0.16"/>`,
    fgArt: () => `<path d="M0 360 H70 V720 H0Z" fill="#2a2228" stroke="${INK}" stroke-width="5"/><path d="M-10 360 H90 V330 H-10Z" fill="#3a3036" stroke="${INK}" stroke-width="5"/><path d="M1210 380 H1280 V720 H1210Z" fill="#2a2228" stroke="${INK}" stroke-width="5"/>`,
    motes: (r) => dots(r, 60, 200, 1280, 40, 620, '#fff6d0', 1, 2.8, 0.75),
  },
  重: {
    seed: 707,
    sky: ['#06040e', '#1a1030', '#2e1c48'],
    glow: { x: 700, y: 200, r: 360, c: '#7a48c8', a: 0.4 },
    far: '#160e26',
    mid: '#22163a',
    ground: ['#2e2244', '#1a1230', '#08060e'],
    plat: { top: '#3e3456', hi: '#5c4e7c', side: '#211a32', dark: '#140f20', rune: '#a878ff' },
    fog: '#5a3aa0',
    mote: '#b49aff',
    horizon: 372,
    sky2: () => `<circle cx="700" cy="200" r="70" fill="#0a0612" stroke="#a878ff" stroke-width="3" opacity="0.9"/><ellipse cx="700" cy="200" rx="140" ry="34" fill="none" stroke="#a878ff" stroke-width="3" opacity="0.5" transform="rotate(-18 700 200)"/>`,
    farArt: (r) => {
      let o = ''
      for (let i = 0; i < 7; i++) {
        const x = 80 + i * 180 + r() * 60
        const y = 140 + r() * 140
        const w = 40 + r() * 60
        o += `<path d="M${f(x - w / 2)} ${f(y)} L${f(x + w / 2)} ${f(y)} L${f(x + w * 0.1)} ${f(y + w * 0.9)}Z" fill="#2a1e40" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M${f(x - w / 2)} ${f(y)} L${f(x + w / 2)} ${f(y)} L${f(x + w * 0.3)} ${f(y - 8)} L${f(x - w * 0.4)} ${f(y - 6)}Z" fill="#4a3a6a" stroke="${INK}" stroke-width="2"/>`
      }
      return o
    },
    midArt: () => `<path d="M200 410 C 196 340, 230 300, 280 290" stroke="#3a2c56" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M200 410 C 196 340, 230 300, 280 290" stroke="${INK}" stroke-width="3" fill="none"/>`,
    groundArt: () => `<ellipse cx="560" cy="490" rx="300" ry="60" fill="none" stroke="#a878ff" stroke-width="2" opacity="0.25"/><ellipse cx="560" cy="490" rx="200" ry="38" fill="#0a0612" opacity="0.4"/>`,
    fgArt: () => spire(1240, 720, 220, 120, ['#0c0816', '#160f24'], 5, -10) + spire(40, 720, 300, 160, ['#0a0612', '#130c1e'], 5, 20),
    motes: (r) => dots(r, 50, 300, 1280, 100, 620, '#b49aff', 1, 3, 0.7),
  },
  风: {
    seed: 808,
    sky: ['#0e2a36', '#2a6a78', '#7ab8b0'],
    glow: { x: 980, y: 160, r: 420, c: '#e8fff4', a: 0.38 },
    far: '#2a5a64',
    mid: '#2e6a62',
    ground: ['#5a9a74', '#2e6448', '#0e2a20'],
    plat: { top: '#8aa88e', hi: '#bcd8bc', side: '#4a6a56', dark: '#2a4636', rune: '#7ff0c8' },
    fog: '#e8fff4',
    mote: '#ffffff',
    horizon: 380,
    sky2: (r) => `<g fill="#e8fff4" opacity="0.5">${[0, 1, 2, 3, 4].map((i) => `<path d="${blobPath(r, 120 + i * 260, 150 + r() * 80, 120, 30)}"/>`).join('')}</g>`,
    farArt: () =>
      `<path d="M0 360 L60 200 L140 210 L200 360Z" fill="#244e58" stroke="${INK}" stroke-width="3"/><path d="M1080 360 L1150 180 L1230 190 L1280 360Z" fill="#244e58" stroke="${INK}" stroke-width="3"/>` +
      `<g stroke="#e8fff4" stroke-width="2.5" fill="none" opacity="0.5" stroke-linecap="round"><path d="M300 200 C 380 190, 440 210, 520 196"/><path d="M620 260 C 700 250, 780 270, 860 254"/><path d="M420 300 C 480 292, 520 306, 580 298"/></g>`,
    midArt: () => `<path d="M1180 410 V300" stroke="${INK}" stroke-width="4"/><path d="M1180 302 C 1140 300, 1110 316, 1080 310 L1084 330 C 1112 334, 1140 320, 1180 326Z" fill="#c8402a" stroke="${INK}" stroke-width="2.5"/>`,
    groundArt: (r) => {
      let o = `<g stroke="#2e6448" stroke-width="2.5" fill="none" stroke-linecap="round">`
      for (let i = 0; i < 70; i++) {
        const x = r() * 1280
        const y = 400 + r() * 300
        const h = 8 + (y - 400) * 0.04
        o += `<path d="M${f(x)} ${f(y)} q ${f(h * 0.5)} ${f(-h * 0.6)} ${f(h * 1.2)} ${f(-h)}"/>`
      }
      return o + '</g>'
    },
    fgArt: () => `<path d="M0 470 C 60 440, 120 450, 160 520 L180 720 H0Z" fill="#0e2a20" stroke="${INK}" stroke-width="5"/>`,
    motes: (r) => {
      let o = `<g stroke="#ffffff" stroke-width="2" opacity="0.45" stroke-linecap="round" fill="none">`
      for (let i = 0; i < 14; i++) {
        const x = 300 + r() * 900
        const y = 120 + r() * 420
        o += `<path d="M${f(x)} ${f(y)} c 30 -6 60 6 90 0"/>`
      }
      return o + '</g>' + dots(r, 30, 300, 1280, 80, 600, '#ffffff', 1, 2.2, 0.7)
    },
  },
  蚀: {
    seed: 909,
    sky: ['#0a120a', '#1e2e14', '#3a4a1e'],
    glow: { x: 760, y: 260, r: 400, c: '#a4ff32', a: 0.25 },
    far: '#16220e',
    mid: '#1e2c12',
    ground: ['#2e3e1a', '#1c2810', '#080c06'],
    plat: { top: '#4a5040', hi: '#6a7458', side: '#2a2e22', dark: '#181c14', rune: '#bcff44' },
    fog: '#8adc3a',
    mote: '#c8ff60',
    horizon: 376,
    farArt: (r) => {
      let o = `<g stroke="#121a0a" stroke-width="7" fill="none" stroke-linecap="round">`
      for (const x of [140, 380, 900, 1180]) {
        const h = 160 + r() * 80
        o += `<path d="M${x} 362 C ${x + 6} ${362 - h * 0.5}, ${x - 10} ${362 - h * 0.8}, ${x + 4} ${362 - h}"/>`
        o += `<path d="M${x + 2} ${362 - h * 0.6} C ${x + 30} ${362 - h * 0.7}, ${x + 40} ${362 - h * 0.85}, ${x + 60} ${362 - h * 0.9}" stroke-width="4"/>`
        o += `<path d="M${x} ${362 - h * 0.45} C ${x - 30} ${362 - h * 0.55}, ${x - 40} ${362 - h * 0.7}, ${x - 56} ${362 - h * 0.72}" stroke-width="4"/>`
      }
      return o + '</g>'
    },
    groundArt: (r) => {
      let o = ''
      for (const [x, y, w] of [[460, 470, 140], [700, 560, 180], [300, 600, 120], [820, 470, 90]] as const) {
        o += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.16}" fill="#6aa82a" stroke="${INK}" stroke-width="3" opacity="0.85"/><ellipse cx="${x - w * 0.2}" cy="${y - 3}" rx="${w * 0.5}" ry="${w * 0.06}" fill="#bcff44" opacity="0.5"/>`
      }
      return o + dots(r, 14, 300, 860, 450, 600, '#d8ff8a', 2, 5, 0.6)
    },
    fgArt: () =>
      `<path d="M1280 720 L1280 300 C 1240 320, 1220 380, 1230 460 C 1200 420, 1170 430, 1160 470 C 1190 500, 1200 600, 1180 720Z" fill="#0a0e06" stroke="${INK}" stroke-width="5"/>` +
      `<g fill="#8adc3a" opacity="0.18" filter="url(#bl)"><ellipse cx="400" cy="520" rx="400" ry="60"/></g>`,
    motes: (r) => dots(r, 40, 300, 1280, 160, 620, '#c8ff60', 1.2, 3, 0.7),
  },
}

export function realmBattleBg(element: Element): string {
  return compose(REALMS[element] ?? REALMS.魔)
}

/** 教学林间空地：与九域同一构图，宽石台承载双敌 */
export function tutorialBattleBg(): string {
  return compose({
    seed: 11,
    sky: ['#102226', '#22403a', '#3b5e47'],
    glow: { x: 900, y: 120, r: 420, c: '#f4f6b4', a: 0.32 },
    far: '#17292c',
    mid: '#1e3530',
    ground: ['#4a7544', '#2e5233', '#14261a'],
    plat: { top: '#7a8a76', hi: '#a6b49a', side: '#4a5148', dark: '#363c36', rune: '#c8f08a' },
    fog: '#7fb597',
    mote: '#e8ff9a',
    horizon: 404,
    sky2: (r) => {
      let o = ''
      for (let i = 0; i < 16; i++) o += `<rect x="${f(20 + i * 80 + r() * 40)}" y="0" width="${f(10 + r() * 10)}" height="410" fill="#17292c" opacity="0.8"/>`
      o += foliage(r, 640, 60, 1500, 170, 26, ['#152a2d', '#1a3535', '#21403b'], 0, true)
      o += `<g filter="url(#bl)" fill="#f4f6b4" opacity="0.2"><polygon points="980,0 1060,0 1040,460 920,460"/><polygon points="690,0 740,0 600,560 520,560"/></g>`
      return o
    },
    midArt: () =>
      trunk(560, 0, 420, 26, 40, ['#1d2e27', '#243b2f', '#2d4a38'], 3, 4) +
      trunk(300, 0, 420, 24, 36, ['#1d2e27', '#243b2f', '#2d4a38'], 3, 0) +
      trunk(1200, 0, 420, 36, 56, ['#1b2b25', '#223729', '#2b4533'], 3, 3),
    groundArt: (r) => {
      let g = `<g stroke="#2a4a2d" stroke-width="2" fill="none" stroke-linecap="round">`
      for (let i = 0; i < 60; i++) {
        const x = r() * 1280
        const y = 420 + r() * 290
        const h = 8 + (y - 410) * 0.035
        g += `<path d="M${f(x)} ${f(y)} q -3 ${f(-h * 0.6)} ${f(-5 + r() * 10)} ${f(-h)}"/>`
      }
      return g + '</g>' + foliage(r, 660, 420, 220, 40, 6, ['#1f3a2a', '#2a4c33', '#3a6a40'], 2.5)
    },
    fgArt: (r) =>
      foliage(r, 640, 6, 1500, 110, 22, ['#0f1f1b', '#173126', '#1f4030'], 3, false) +
      foliage(r, 1200, 60, 300, 140, 8, ['#11231c', '#1b3a2a', '#2a5a3a'], 3.5) +
      trunk(24, 0, 740, 78, 118, ['#0f1713', '#17241c', '#233a2b'], 5, 4) +
      fern(r, 1220, 610, 1.1, ['#1d3b26', '#2a5230'], 9, 2.5) +
      fern(r, 700, 660, 0.9, ['#1d3b26', '#2a5230'], 7, 2.5),
  })
}
