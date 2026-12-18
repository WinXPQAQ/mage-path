// 牌面框架、牌画、意图图标、法力球外壳。全部原创矢量（TypeScript 生成 SVG 字符串），无文字、无外链、确定性输出。
import { BITMAP_CARDS } from './bitmapManifest'
import type { Element } from '../../game/types'

export type TierCn = '咒' | '术' | '式' | '阵'
export const FACE_W = 200
export const FACE_H = 280
/** 牌面各区域（FACE 坐标）。DOM 文字叠在这些位置上，框架在此处只留干净底板。 */
export const FACE = {
  cost: { cx: 30, cy: 30, r: 23 },
  name: { x: 50, y: 12, w: 118, h: 34 },
  tier: { cx: 176, cy: 29, r: 17 },
  art: { x: 14, y: 54, w: 172, h: 96 },
  text: { x: 12, y: 156, w: 176, h: 66 },
  foot: { y: 224 },
}

const INK = '#120e18'

export const ELEMENT_STYLE: Record<
  Element,
  { base: string; dark: string; banner: string; gem: string; rim: string; glow: string; text: string }
> = {
  火: { base: '#cc4a28', dark: '#4a1210', banner: '#6e2014', gem: '#ff8a3a', rim: '#ffb04a', glow: '#ff7a2a', text: '#fff1de' },
  冰: { base: '#3c9ec4', dark: '#0e3450', banner: '#1a5878', gem: '#a4f2ff', rim: '#8ee8ff', glow: '#6fe0ff', text: '#effcff' },
  电: { base: '#5a4ec4', dark: '#19154f', banner: '#332a7a', gem: '#ffe45c', rim: '#c9bcff', glow: '#a898ff', text: '#fffbe2' },
  魔: { base: '#8c3fbc', dark: '#2a1040', banner: '#4c1f68', gem: '#eab0ff', rim: '#d490ff', glow: '#c070ff', text: '#f8ecff' },
  力: { base: '#ae7a2c', dark: '#3c260e', banner: '#64431a', gem: '#ffc85a', rim: '#ecbc6c', glow: '#ffb040', text: '#fff3da' },
  光: { base: '#ecd78c', dark: '#8c6a20', banner: '#8a6420', gem: '#fffbe6', rim: '#fff2a8', glow: '#ffe680', text: '#fffcee' },
  重: { base: '#4c2c72', dark: '#120a22', banner: '#28144a', gem: '#a878ff', rim: '#9068d8', glow: '#7a48c8', text: '#f0e6ff' },
  风: { base: '#28ac92', dark: '#0a3c3a', banner: '#126458', gem: '#90ffd6', rim: '#7af0c8', glow: '#50e0b0', text: '#ebfff8' },
  蚀: { base: '#4c7c26', dark: '#0e1e0a', banner: '#1c3212', gem: '#bcff44', rim: '#9ee034', glow: '#a4ff32', text: '#f2ffd8' },
}

const METAL: Record<TierCn, [string, string, string]> = {
  咒: ['#cfd3de', '#7e869a', '#363a4a'],
  术: ['#f6c98a', '#b8742e', '#5e3412'],
  式: ['#ffffff', '#c4ccd8', '#66708a'],
  阵: ['#fff4c0', '#e2ac3c', '#7a5210'],
}

const f1 = (n: number) => String(Math.round(n * 10) / 10)

function star(cx: number, cy: number, n: number, r1: number, r2: number, rot = -90): string {
  let d = ''
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180
    const r = i % 2 ? r2 : r1
    d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * r) + ' ' + f1(cy + Math.sin(a) * r)
  }
  return d + 'Z'
}

/** 元素徽记，单位坐标 -11..11，缩放 s 后放在 (cx,cy) */
export function emblem(el: Element, cx: number, cy: number, s: number, fill: string, hi: string): string {
  const k = `fill="${fill}" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"`
  const ln = (d: string, w = 2.4) =>
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`
  const g: Record<Element, string> = {
    火: `<path d="M0 -11 C 6 -5 9 0 7 5 C 6 9 2 11 0 11 C -5 11 -8 7 -7 2 C -6 -1 -4 -2 -3 -5 C -1 -3 -1 -1 1 0 C 2 -4 0 -7 0 -11 Z" ${k}/><path d="M0 3 C 3 5 3 8 0 9 C -3 8 -2 5 0 3Z" fill="${hi}"/>`,
    冰: ln('M0 -10 V10 M-8.7 -5 L8.7 5 M-8.7 5 L8.7 -5') + `<path d="M0 -4 L3 0 L0 4 L-3 0Z" fill="${hi}"/>`,
    电: `<path d="M3 -11 L -6 1 L -1 1 L -4 11 L 7 -3 L 1 -3 Z" ${k}/>`,
    魔: `<path d="${star(0, 0, 4, 11, 3.2)}" ${k}/><circle r="2.6" fill="${hi}"/>`,
    力: `<path d="M-9 -10 H9 V-2 H-9Z" ${k}/><path d="M-2.4 -2 H2.4 V11 H-2.4Z" ${k}/><path d="M-7 -8.5 H3" stroke="${hi}" stroke-width="1.6"/>`,
    光: `<path d="${star(0, 0, 8, 11, 5)}" ${k}/><circle r="3.6" fill="${hi}" stroke="${INK}" stroke-width="1.2"/>`,
    重: `<ellipse rx="10" ry="4" transform="rotate(-28)" fill="none" stroke="${INK}" stroke-width="4.4"/><ellipse rx="10" ry="4" transform="rotate(-28)" fill="none" stroke="${fill}" stroke-width="2.2"/><circle r="4.6" ${k}/><circle cx="-1.4" cy="-1.4" r="1.4" fill="${hi}"/>`,
    风: ln('M1 1 C 0 -4 6 -4 6 0 C 6 6 -4 8 -8 2 C -11 -4 -4 -10 3 -9', 2.2),
    蚀: `<path d="M0 -11 C 7 -2 9 2 9 5 C 9 9 5 11 0 11 C -5 11 -9 9 -9 5 C -9 2 -7 -2 0 -11Z" ${k}/><circle cx="-2.6" cy="4" r="2" fill="${hi}"/><circle cx="3" cy="6.5" r="1.1" fill="${hi}"/>`,
  }
  return `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${s})">${g[el]}</g>`
}

/** 窗口角饰：局部原点在牌画窗角，向 (-1,-1) 方向外伸 */
function cornerMotif(el: Element, rim: string, hi: string): string {
  const k = `fill="${rim}" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"`
  const m: Record<Element, string> = {
    火: `<path d="M3 3 C -4 3 -8 -2 -6 -8 C -5 -5 -3 -5 -2 -6 C -3 -11 -1 -14 3 -16 C 1 -11 5 -9 6 -5 C 8 -1 6 3 3 3Z" ${k}/><path d="M0 0 C -3 -1 -3 -4 -1 -6 C 0 -4 2 -3 2 -1Z" fill="${hi}"/>`,
    冰: `<path transform="rotate(225)" d="M14 0 L 0 3.6 L -3 0 L 0 -3.6Z" ${k}/><path transform="rotate(188)" d="M10 0 L 0 2.6 L -2 0 L 0 -2.6Z" ${k}/><path transform="rotate(262)" d="M10 0 L 0 2.6 L -2 0 L 0 -2.6Z" ${k}/><path transform="rotate(225)" d="M12 0 L 2 0 L 0 -2Z" fill="#fff"/>`,
    电: `<path d="M1 -16 L -9 -3 L -3 -3 L -7 7 L 6 -7 L -1 -7 Z" ${k}/>`,
    魔: `<circle cx="-3" cy="-3" r="7" ${k}/><circle cx="-3" cy="-3" r="3" fill="${INK}"/><circle cx="-3" cy="-3" r="1.2" fill="${hi}"/>`,
    力: `<path d="M-10 -10 H3 L5 -8 V3 H-8 L-10 1Z" ${k}/><circle cx="-3" cy="-3" r="2.4" fill="${INK}"/><circle cx="-3.6" cy="-3.6" r="0.9" fill="${hi}"/>`,
    光: `<path d="${star(-3, -3, 8, 11, 4.4)}" ${k}/><circle cx="-3" cy="-3" r="2.4" fill="${hi}"/>`,
    重: `<ellipse cx="-3" cy="-3" rx="10" ry="3.8" transform="rotate(-45 -3 -3)" fill="none" stroke="${INK}" stroke-width="4.6"/><ellipse cx="-3" cy="-3" rx="10" ry="3.8" transform="rotate(-45 -3 -3)" fill="none" stroke="${rim}" stroke-width="2.4"/><circle cx="-3" cy="-3" r="3.6" ${k}/>`,
    风: `<path d="M2 2 C -1 -6 -9 -6 -9 0 C -9 6 -2 8 1 4" fill="none" stroke="${INK}" stroke-width="5.2" stroke-linecap="round"/><path d="M2 2 C -1 -6 -9 -6 -9 0 C -9 6 -2 8 1 4" fill="none" stroke="${rim}" stroke-width="2.6" stroke-linecap="round"/>`,
    蚀: `<path d="M3 3 L -2 -14 L -1 -5 L -11 -8 L -4 -1 Z" ${k}/><path d="M-8 3 C -6 6 -6 8 -8 8 C -10 8 -10 6 -8 3Z" ${k}/>`,
  }
  return m[el]
}

function footWatermark(el: Element, c: string): string {
  return `<g opacity="0.16">${emblem(el, 100, 250, 4.2, c, c)}</g>`
}

/** 200×280 牌面框架：元素色牌身 + 等阶金属外框 + 干净底板（无画、无字） */
export function cardFace(tier: TierCn, element: Element): string {
  const s = ELEMENT_STYLE[element]
  const m = METAL[tier]
  const mt = 'url(#mt)'
  const S = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`
  const P: Record<TierCn, string> = {
    咒: 'M17 3 H183 Q197 3 197 17 V263 Q197 277 183 277 H17 Q3 277 3 263 V17 Q3 3 17 3Z',
    术: 'M18 5 H182 L195 18 V262 L182 275 H18 L5 262 V18Z',
    式: 'M5 24 Q5 5 24 5 H176 Q195 5 195 24 V248 L100 277 L5 248Z',
    阵: 'M17 5 H183 Q195 5 195 17 V263 Q195 275 183 275 H17 Q5 275 5 263 V17 Q5 5 17 5Z',
  }
  const out = P[tier]
  const defs = `<defs>
<linearGradient id="bd" x1="0.15" y1="0" x2="0.55" y2="1"><stop offset="0" stop-color="${s.base}"/><stop offset="1" stop-color="${s.dark}"/></linearGradient>
<linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset="0.45" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>
<linearGradient id="pl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1624"/><stop offset="1" stop-color="#07050a"/></linearGradient>
<linearGradient id="bn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.banner}"/><stop offset="1" stop-color="#0e0a14"/></linearGradient>
<radialGradient id="sk" cx="0.4" cy="0.34" r="0.75"><stop offset="0" stop-color="${s.banner}"/><stop offset="0.7" stop-color="#150f1c"/><stop offset="1" stop-color="#0a070e"/></radialGradient>
<radialGradient id="sh" cx="0.2" cy="0.1" r="0.7"><stop offset="0" stop-color="#fff" stop-opacity="0.34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="vg" cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.34"/></radialGradient>
<pattern id="tx" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="9" height="9" fill="none"/><rect width="9" height="1.4" fill="#000" opacity="0.10"/></pattern>
</defs>`
  let o = `<path d="${out}" fill="url(#bd)"/><path d="${out}" fill="url(#tx)"/><path d="${out}" fill="url(#vg)"/><path d="${out}" fill="url(#sh)"/>`
  o += footWatermark(element, s.rim)

  // ---- 外框与等阶装饰
  let deco = ''
  if (tier === '咒') {
    o += `<path d="${out}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>`
    o += `<path d="M18 8.5 H182 Q191.5 8.5 191.5 18 V262 Q191.5 271.5 182 271.5 H18 Q8.5 271.5 8.5 262 V18 Q8.5 8.5 18 8.5Z" fill="none" stroke="#fff" stroke-opacity="0.26" stroke-width="1.1"/>`
    deco = `<g fill="#cfd3de" stroke="${INK}" stroke-width="1.2"><path d="M12 14 L15 11 L18 14 L15 17Z"/><path d="M188 14 L185 11 L182 14 L185 17Z"/></g>`
  } else {
    const w = tier === '术' ? 7 : tier === '式' ? 7.5 : 8
    o += `<path d="${out}" fill="none" stroke="${INK}" stroke-width="${w + 3.2}" stroke-linejoin="round"/><path d="${out}" fill="none" stroke="${mt}" stroke-width="${w}" stroke-linejoin="round"/>`
    o += `<path d="${out}" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1" transform="translate(-1.4 -1.4)" stroke-linejoin="round"/>`
    if (tier === '术') {
      const plate = `<path d="M0 0 L 30 0 L 30 7 L 7 30 L 0 30Z" fill="${mt}" ${S}/><circle cx="9" cy="9" r="3" fill="${m[2]}" stroke="${INK}" stroke-width="1.2"/><circle cx="8.3" cy="8.3" r="1" fill="${m[0]}"/>`
      deco =
        `<g transform="translate(1 1)">${plate}</g><g transform="translate(199 1) scale(-1 1)">${plate}</g>` +
        `<g transform="translate(1 279) scale(1 -1)">${plate}</g><g transform="translate(199 279) scale(-1 -1)">${plate}</g>` +
        [88, 128, 168, 208].map((y) => `<circle cx="5.5" cy="${y}" r="2.6" fill="${m[1]}" stroke="${INK}" stroke-width="1.4"/><circle cx="194.5" cy="${y}" r="2.6" fill="${m[1]}" stroke="${INK}" stroke-width="1.4"/>`).join('')
    } else if (tier === '式') {
      const stud = (x: number, y: number) => `<rect x="${x}" y="${y}" width="9" height="26" rx="3.5" fill="${mt}" ${S}/><circle cx="${x + 4.5}" cy="${y + 13}" r="3" fill="${s.gem}" stroke="${INK}" stroke-width="1.3"/>`
      deco =
        `<path d="M64 14 Q68 3 100 1.5 Q132 3 136 14 L124 14 Q118 8.5 100 8 Q82 8.5 76 14Z" fill="${mt}" ${S}/>` +
        `<path d="M100 0 L107.5 7.5 L100 15 L92.5 7.5Z" fill="${s.gem}" ${S}/><path d="M100 3 L103.5 7.5 L100 9Z" fill="#fff" opacity="0.7"/>` +
        stud(1, 92) + stud(1, 184) + stud(190, 92) + stud(190, 184) +
        `<path d="M86 270 L100 264 L114 270 L100 280Z" fill="${mt}" ${S}/><circle cx="100" cy="271" r="2.6" fill="${s.gem}" stroke="${INK}" stroke-width="1"/>`
    } else {
      const curl = `<path d="M0 0 C 20 0 30 8 30 20 C 24 13 15 13 12 18 C 10 10 6 8 0 10Z" fill="${mt}" ${S}/><circle cx="8" cy="5.5" r="2" fill="${m[2]}"/>`
      const wing = `<path d="M12 86 C 1 90 0.5 102 6 110 C 0.5 118 1 130 12 136 L12 122 Q8 111 12 100Z" fill="${mt}" ${S}/><circle cx="6" cy="111" r="2.4" fill="${s.gem}" stroke="${INK}" stroke-width="1"/>`
      deco =
        `<rect x="10.8" y="10.8" width="178.4" height="258.4" rx="8" fill="none" stroke="${mt}" stroke-width="1.5"/>` +
        `<g transform="translate(1 1)">${curl}</g><g transform="translate(199 1) scale(-1 1)">${curl}</g><g transform="translate(1 279) scale(1 -1)">${curl}</g><g transform="translate(199 279) scale(-1 -1)">${curl}</g>` +
        wing + `<g transform="translate(200 0) scale(-1 1)">${wing}</g>` +
        `<path d="M68 14 L70 3 L84 9 L100 1 L116 9 L130 3 L132 14Z" fill="${mt}" ${S}/>` +
        `<circle cx="100" cy="8" r="4.6" fill="#ff4a5a" stroke="${INK}" stroke-width="1.7"/><circle cx="98.6" cy="6.6" r="1.3" fill="#fff" opacity="0.8"/>` +
        `<circle cx="80" cy="10" r="2.4" fill="${s.gem}" stroke="${INK}" stroke-width="1.1"/><circle cx="120" cy="10" r="2.4" fill="${s.gem}" stroke="${INK}" stroke-width="1.1"/>` +
        `<path d="M72 262 Q100 256 128 262 L100 280Z" fill="${mt}" ${S}/><path d="M100 263 L106 270 L100 277 L94 270Z" fill="${s.gem}" ${S}/>`
    }
  }
  o += deco

  // ---- 牌画窗（深色嵌入 + 元素色边）与角饰
  const A = FACE.art
  o += `<rect x="${A.x}" y="${A.y}" width="${A.w}" height="${A.h}" fill="#0b0810"/>`
  o += `<rect x="${A.x - 1.6}" y="${A.y - 1.6}" width="${A.w + 3.2}" height="${A.h + 3.2}" fill="none" stroke="${INK}" stroke-width="4"/>`
  o += `<rect x="${A.x - 1.6}" y="${A.y - 1.6}" width="${A.w + 3.2}" height="${A.h + 3.2}" fill="none" stroke="${s.rim}" stroke-width="1.7"/>`
  const cm = cornerMotif(element, s.rim, s.gem)
  const X0 = A.x - 1.6, Y0 = A.y - 1.6, X1 = A.x + A.w + 1.6, Y1 = A.y + A.h + 1.6
  if (true) {
    o += `<g transform="translate(${X0} ${Y0})">${cm}</g><g transform="translate(${X1} ${Y0}) scale(-1 1)">${cm}</g>`
    o += `<g transform="translate(${X0} ${Y1}) scale(1 -1)">${cm}</g><g transform="translate(${X1} ${Y1}) scale(-1 -1)">${cm}</g>`
  }

  // ---- 效果牌板：近黑渐变 + 细元素边
  const T = FACE.text
  o += `<rect x="${T.x}" y="${T.y}" width="${T.w}" height="${T.h}" rx="5" fill="url(#pl)" stroke="${INK}" stroke-width="2.6"/>`
  o += `<rect x="${T.x + 1.8}" y="${T.y + 1.8}" width="${T.w - 3.6}" height="${T.h - 3.6}" rx="3.4" fill="none" stroke="${s.rim}" stroke-opacity="0.55" stroke-width="0.9"/>`

  // ---- 名牌条：暗色缎带
  const N = FACE.name
  const nx1 = N.x + N.w, ny1 = N.y + N.h
  o += `<path d="M${N.x} ${N.y} H${nx1} L${nx1 - 5} ${N.y + N.h / 2} L${nx1} ${ny1} H${N.x} L${N.x + 5} ${N.y + N.h / 2}Z" fill="url(#bn)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`
  o += `<path d="M${N.x + 9} ${N.y + 2.6} H${nx1 - 9}" stroke="${s.rim}" stroke-opacity="0.55" stroke-width="1"/><path d="M${N.x + 9} ${ny1 - 2.6} H${nx1 - 9}" stroke="${s.rim}" stroke-opacity="0.3" stroke-width="1"/>`

  // ---- 脚部装饰（y 224–280）
  o += footOrnament(tier, element)

  // ---- 费用宝座（左上）与阶徽（右上）
  const C = FACE.cost
  o += `<circle cx="${C.cx}" cy="${C.cy}" r="${C.r}" fill="${INK}"/><circle cx="${C.cx}" cy="${C.cy}" r="${C.r - 1.4}" fill="${mt}"/>`
  o += `<circle cx="${C.cx}" cy="${C.cy}" r="${C.r - 5}" fill="${INK}"/><circle cx="${C.cx}" cy="${C.cy}" r="${C.r - 6}" fill="url(#sk)"/>`
  o += `<circle cx="${C.cx}" cy="${C.cy}" r="${C.r - 6.2}" fill="none" stroke="${s.rim}" stroke-opacity="0.5" stroke-width="0.9"/>`
  o += `<circle cx="${C.cx - 14.2}" cy="${C.cy - 14.2}" r="2.6" fill="${s.gem}" stroke="${INK}" stroke-width="1.2"/><circle cx="${C.cx + 14.2}" cy="${C.cy + 14.2}" r="1.6" fill="${m[0]}" stroke="${INK}" stroke-width="0.8"/>`
  const R = FACE.tier
  o += `<circle cx="${R.cx}" cy="${R.cy}" r="${R.r}" fill="${INK}"/><circle cx="${R.cx}" cy="${R.cy}" r="${R.r - 1.2}" fill="${mt}"/>`
  o += `<circle cx="${R.cx}" cy="${R.cy}" r="${R.r - 4.2}" fill="${INK}"/><circle cx="${R.cx}" cy="${R.cy}" r="${R.r - 5}" fill="url(#sk)"/>`
  o += `<path d="M${R.cx} ${R.cy - R.r - 1.5} l3.6 3.6 l-3.6 3.6 l-3.6 -3.6Z" fill="${s.gem}" stroke="${INK}" stroke-width="1.2"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FACE_W}" height="${FACE_H}" viewBox="0 0 ${FACE_W} ${FACE_H}">${defs}${o}</svg>`
}

function footOrnament(tier: TierCn, el: Element): string {
  const s = ELEMENT_STYLE[el]
  const m = METAL[tier]
  const cy = 247
  const line = (x1: number, x2: number) =>
    `<path d="M${x1} ${cy} H${x2}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M${x1} ${cy} H${x2}" stroke="${tier === '咒' ? s.rim : 'url(#mt)'}" stroke-width="1.8" stroke-linecap="round"/>`
  const dia = (x: number) => `<path d="M${x - 4} ${cy} L${x} ${cy - 4} L${x + 4} ${cy} L${x} ${cy + 4}Z" fill="${s.gem}" stroke="${INK}" stroke-width="1.3"/>`
  let o = ''
  if (tier === '咒') {
    o += line(40, 82) + line(118, 160) + dia(36) + dia(164)
    o += `<circle cx="100" cy="${cy}" r="13" fill="#0e0a14" stroke="${INK}" stroke-width="2.4"/><circle cx="100" cy="${cy}" r="11.6" fill="none" stroke="${s.rim}" stroke-opacity="0.7" stroke-width="1"/>`
  } else {
    const wide = tier === '阵' ? 30 : 38
    o += line(wide + 8, 80) + line(120, 192 - wide) + dia(wide + 4) + dia(196 - wide)
    if (tier !== '术') o += `<path d="M${wide + 18} ${cy + 6} H78 M122 ${cy + 6} H${182 - wide}" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M${wide + 18} ${cy + 6} H78 M122 ${cy + 6} H${182 - wide}" stroke="url(#mt)" stroke-width="1" stroke-linecap="round"/>`
    if (tier === '阵') {
      o += `<path d="${star(100, cy, 12, 22, 16)}" fill="url(#mt)" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`
    }
    o += `<circle cx="100" cy="${cy}" r="${tier === '阵' ? 15 : 14.5}" fill="${INK}"/><circle cx="100" cy="${cy}" r="13.2" fill="url(#mt)"/><circle cx="100" cy="${cy}" r="10.4" fill="${INK}"/><circle cx="100" cy="${cy}" r="9.6" fill="url(#sk)"/>`
  }
  o += emblem(el, 100, cy, tier === '咒' ? 0.8 : 0.78, s.rim, s.gem)
  void m
  return o
}

// ---------------- 牌画 172×96 ----------------
import { CARD_ART } from './assets'

const ART_W = 172
const ART_H = 96
const NAMED_ART: Record<string, string> = {
  斥力壁垒: 'shield',
  火焰箭: 'firebolt',
  烈焰封锁: 'seal',
  火球: 'fireball',
  寒冰锥: 'icicle',
  二重唱: 'duet',
  潜行火种: 'creep',
  灵魂穿刺: 'soulpierce',
  闪电: 'lightning',
  电火花: 'lightning',
}

function artBg(el: Element, body: string): string {
  const s = ELEMENT_STYLE[el]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_W}" height="${ART_H}" viewBox="0 0 ${ART_W} ${ART_H}">
<defs><linearGradient id="ab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.dark}"/><stop offset="1" stop-color="${s.base}"/></linearGradient>
<radialGradient id="al" cx="0.55" cy="0.45" r="0.6"><stop offset="0" stop-color="${s.glow}" stop-opacity="0.75"/><stop offset="1" stop-color="${s.glow}" stop-opacity="0"/></radialGradient></defs>
<rect width="${ART_W}" height="${ART_H}" fill="url(#ab)"/><rect width="${ART_W}" height="${ART_H}" fill="url(#al)"/>${body}</svg>`
}

/** 攻击：元素弹体齐射 */
function attackGlyph(el: Element): string {
  const s = ELEMENT_STYLE[el]
  const L = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
  let o = ''
  for (const [x, y, k] of [[44, 66, 0.8], [86, 50, 1.1], [62, 34, 0.7]] as const) {
    o += `<path d="M${x - 34 * k} ${y + 16 * k} L${x} ${y}" stroke="${s.glow}" stroke-width="${10 * k}" stroke-linecap="round" opacity="0.55"/>`
    o += emblem(el, x + 6 * k, y - 3 * k, 1.25 * k, s.rim, s.gem)
  }
  o += `<path d="M118 70 L150 30" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M118 70 L150 30" stroke="${s.gem}" stroke-width="2.5" stroke-linecap="round"/>`
  o += `<path d="${star(142, 40, 4, 16, 4, -45)}" fill="#fff8e0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
  return o
}
/** 防御：元素护壁 */
function guardGlyph(el: Element): string {
  const s = ELEMENT_STYLE[el]
  return (
    `<path d="M86 10 L122 22 C 122 54, 108 76, 86 88 C 64 76, 50 54, 50 22 Z" fill="${s.base}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M86 18 L114 28 C 114 54, 102 72, 86 80 Z" fill="${s.rim}" opacity="0.55"/>` +
    emblem(el, 86, 46, 1.4, s.gem, '#fff') +
    `<path d="M30 70 C 40 50, 40 30, 30 14 M142 70 C 132 50, 132 30, 142 14" stroke="${s.glow}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>`
  )
}
/** 辅助：符印 */
function utilGlyph(el: Element): string {
  const s = ELEMENT_STYLE[el]
  return (
    `<circle cx="86" cy="48" r="34" fill="none" stroke="${INK}" stroke-width="6"/><circle cx="86" cy="48" r="34" fill="none" stroke="${s.rim}" stroke-width="3"/>` +
    `<circle cx="86" cy="48" r="24" fill="none" stroke="${s.gem}" stroke-width="1.6" stroke-dasharray="5 4"/>` +
    emblem(el, 86, 48, 1.5, s.gem, '#fff') +
    [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2
      return `<circle cx="${f1(86 + Math.cos(a) * 34)}" cy="${f1(48 + Math.sin(a) * 34)}" r="3.4" fill="${s.gem}" stroke="${INK}" stroke-width="1.4"/>`
    }).join('')
  )
}
/** 阵：地面法阵 */
function circleGlyph(el: Element): string {
  const s = ELEMENT_STYLE[el]
  return (
    `<ellipse cx="86" cy="66" rx="70" ry="22" fill="none" stroke="${INK}" stroke-width="6"/><ellipse cx="86" cy="66" rx="70" ry="22" fill="none" stroke="${s.rim}" stroke-width="3"/>` +
    `<ellipse cx="86" cy="66" rx="50" ry="15" fill="${s.glow}" opacity="0.3" stroke="${s.gem}" stroke-width="1.6"/>` +
    `<path d="M86 66 L86 14" stroke="${s.glow}" stroke-width="16" opacity="0.35" stroke-linecap="round"/>` +
    emblem(el, 86, 34, 1.6, s.gem, '#fff')
  )
}
function realmPage(el: Element): string {
  const s = ELEMENT_STYLE[el]
  return (
    `<path d="M30 20 C 56 14, 76 18, 86 26 C 96 18, 116 14, 142 20 L142 80 C 116 74, 96 78, 86 86 C 76 78, 56 74, 30 80 Z" fill="#efe2c0" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M86 26 V86" stroke="${INK}" stroke-width="2.5"/>` +
    emblem(el, 58, 50, 1.3, s.base, s.gem) +
    emblem(el, 114, 50, 1.3, s.base, s.gem)
  )
}

function embedLegacy(key: string, el: Element): string {
  const inner = CARD_ART[key]?.()
  if (!inner) return ''
  const body = inner.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_W}" height="${ART_H}" viewBox="0 0 ${ART_W} ${ART_H}"><rect width="${ART_W}" height="${ART_H}" fill="${ELEMENT_STYLE[el].dark}"/><svg x="0" y="0" width="${ART_W}" height="${ART_H}" viewBox="0 0 121 82" preserveAspectRatio="xMidYMid slice">${body}</svg></svg>`
}

const artCache = new Map<string, string>()
/** 牌画：常见牌有专属插画，其余按 元素 × 类别（攻击/防御/辅助/法阵）生成 */
export function cardArt(baseName: string, element: Element, tier: TierCn, shortEffect: string): string {
  const cat = baseName.endsWith('界页')
    ? 'page'
    : tier === '阵'
      ? 'circle'
      : /伤/.test(shortEffect)
        ? 'attack'
        : /格挡|护盾|盾/.test(shortEffect)
          ? 'guard'
          : 'util'
  const named = NAMED_ART[baseName]
  const key = named ? 'n:' + named + ':' + element : cat + ':' + element
  let svg = artCache.get(key)
  if (!svg) {
    svg = named ? embedLegacy(named, element) : ''
    if (!svg)
      svg = artBg(
        element,
        cat === 'page' ? realmPage(element) : cat === 'circle' ? circleGlyph(element) : cat === 'attack' ? attackGlyph(element) : cat === 'guard' ? guardGlyph(element) : utilGlyph(element),
      )
    artCache.set(key, svg)
  }
  return svg
}

const artUrlCache = new Map<string, string>()
/** 牌画地址：登记了位图牌画（bitmapManifest）的牌直接用位图，其余为矢量牌画的 data URI */
export function cardArtUrl(baseName: string, element: Element, tier: TierCn, shortEffect: string): string {
  const bmp = BITMAP_CARDS[baseName]
  if (bmp) return bmp
  const key = baseName + '|' + element
  let u = artUrlCache.get(key)
  if (!u) {
    u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cardArt(baseName, element, tier, shortEffect))
    artUrlCache.set(key, u)
  }
  return u
}

/** 敌方意图图标 64×64 */
export function intentGlyph(kind: 'attack' | 'block' | 'heal' | 'charge'): string {
  const L = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`
  const body: Record<string, string> = {
    attack: `<path d="M12 52 L40 14 L50 10 L48 22 L20 58 Z" fill="#ece4d0" ${L}/><path d="M40 14 L50 10 L48 22Z" fill="#fff"/><path d="M8 46 L22 60 M4 54 L12 62" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M30 6 C 44 12, 56 24, 60 40" fill="none" stroke="#ff5a4a" stroke-width="4" stroke-linecap="round"/>`,
    block: `<path d="M32 4 L56 13 C 56 38, 46 52, 32 60 C 18 52, 8 38, 8 13 Z" fill="#6a94c4" ${L}/><path d="M32 11 L49 18 C 49 36, 42 46, 32 52 Z" fill="#b8d8f4"/><path d="M20 22 H44" stroke="${INK}" stroke-width="3"/>`,
    heal: `<path d="M32 58 C 12 44, 6 32, 8 22 C 11 10, 26 8, 32 20 C 38 8, 53 10, 56 22 C 58 32, 52 44, 32 58 Z" fill="#6ad05a" ${L}/><path d="M28 24 H36 V30 H42 V38 H36 V44 H28 V38 H22 V30 H28 Z" fill="#f0fff0" stroke="${INK}" stroke-width="2"/>`,
    charge: `<path d="M32 4 C 44 18, 50 28, 46 42 C 44 52, 38 58, 32 60 C 22 58, 14 50, 16 38 C 17 30, 22 26, 22 18 C 28 24, 28 30, 32 32 C 34 22, 30 14, 32 4 Z" fill="#ff6a3a" ${L}/><path d="M32 34 C 38 40, 38 50, 32 54 C 26 50, 26 42, 32 34Z" fill="#ffd27a"/>`,
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${body[kind] ?? body.attack}</svg>`
}

/** 无元素意图的冷铁石板色 */
export const IRON_STYLE = { base: '#56606e', dark: '#161a22', banner: '#2a313c', gem: '#d8e0ea', rim: '#9aa6b6', glow: '#8a98aa', text: '#eef2f8' }

/** 敌方意图迷你牌画（与牌画窗同为 172×96）：系别底色 + 意图图形 + 动势笔触 */
export function intentArt(kind: 'attack' | 'block' | 'heal' | 'charge', element?: Element): string {
  const s = element ? ELEMENT_STYLE[element] : IRON_STYLE
  const glyph = intentGlyph(kind).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const st = `stroke="${s.gem}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.55"`
  const motion: Record<string, string> = {
    attack: `<path d="M18 80 L58 40 M34 88 L74 48 M120 18 L150 6" ${st}/>`,
    block: `<path d="M40 82 C 40 30, 132 30, 132 82" ${st}/>`,
    heal: `<path d="M34 70 V58 M28 64 H40 M138 34 V22 M132 28 H144 M148 76 V66 M143 71 H153" ${st}/>`,
    charge: `<path d="M30 86 C 34 70, 24 62, 30 48 M142 86 C 146 70, 136 62, 142 48 M50 20 L56 10 M118 20 L112 10" ${st}/>`,
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_W}" height="${ART_H}" viewBox="0 0 ${ART_W} ${ART_H}">
<defs><linearGradient id="ib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.dark}"/><stop offset="1" stop-color="${s.base}"/></linearGradient>
<radialGradient id="il" cx="0.5" cy="0.5" r="0.55"><stop offset="0" stop-color="${s.glow}" stop-opacity="0.85"/><stop offset="1" stop-color="${s.glow}" stop-opacity="0"/></radialGradient></defs>
<rect width="${ART_W}" height="${ART_H}" fill="url(#ib)"/><rect width="${ART_W}" height="${ART_H}" fill="url(#il)"/>${motion[kind] ?? ''}
<svg x="52" y="6" width="68" height="84" viewBox="0 -6 64 76">${glyph}</svg></svg>`
}

/** 魔力球外壳 240×240：中心 r=86 透明，CSS 在下方画液面 */
export function manaOrbShell(): string {
  let ticks = ''
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const r1 = 96
    const r2 = i % 6 === 0 ? 108 : 102
    ticks += `<path d="M${f1(120 + Math.cos(a) * r1)} ${f1(120 + Math.sin(a) * r1)} L${f1(120 + Math.cos(a) * r2)} ${f1(120 + Math.sin(a) * r2)}" stroke="${INK}" stroke-width="2.4"/>`
  }
  const stud = (a: number) => {
    const x = 120 + Math.cos(a) * 104
    const y = 120 + Math.sin(a) * 104
    return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1((a * 180) / Math.PI + 45)})"><path d="M-12 -12 L12 -12 L12 12 L-12 12Z" fill="url(#gm)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle r="4.4" fill="#7ff6ff" stroke="${INK}" stroke-width="1.8"/></g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
<defs>
<linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.45" stop-color="#d8a23c"/><stop offset="1" stop-color="#6a440e"/></linearGradient>
<radialGradient id="gl" cx="0.35" cy="0.3" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<radialGradient id="in" cx="0.5" cy="0.5" r="0.5"><stop offset="0.8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
<mask id="hole"><rect width="240" height="240" fill="#fff"/><circle cx="120" cy="120" r="86" fill="#000"/></mask>
</defs>
<g mask="url(#hole)">
<circle cx="120" cy="120" r="116" fill="${INK}"/>
<circle cx="120" cy="120" r="112" fill="url(#gm)"/>
<circle cx="120" cy="120" r="96" fill="#3a2a10"/>
<circle cx="120" cy="120" r="92" fill="url(#gm)"/>
</g>
${ticks}
<circle cx="120" cy="120" r="86" fill="url(#in)"/>
<circle cx="120" cy="120" r="86" fill="none" stroke="${INK}" stroke-width="5"/>
<path d="M58 96 C 70 62, 104 42, 142 44" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="9" stroke-linecap="round"/>
<ellipse cx="96" cy="86" rx="40" ry="26" fill="url(#gl)"/>
${stud(-Math.PI / 2)}${stud(0)}${stud(Math.PI / 2)}${stud(Math.PI)}
</svg>`
}

/** 116×160 紧凑迷你牌框：与整张牌同一套「咒 / 术 / 式 / 阵」金属等阶语言；【物理】为暗锻铁框 */
export function miniCardFrame(tier: TierCn | '物理', element?: Element | null): string {
  const m = tier === '物理' ? ['#8e96a2', '#4a505c', '#22262e'] : METAL[tier]
  const s = element ? ELEMENT_STYLE[element] : IRON_STYLE
  const W = 116,
    H = 160
  const wrap = 'M'

  // 外框路径：咒圆角、术切角、式上拱下尖、阵厚边
  let d = ''
  if (tier === '术') d = 'M10 2.5 H106 L113.5 10 V150 L106 157.5 H10 L2.5 150 V10Z'
  else if (tier === '式') d = 'M2.5 12 Q2.5 2.5 12 2.5 H104 Q113.5 2.5 113.5 12 V138 L58 157.5 L2.5 138Z'
  else d = 'M9 2.5 H107 Q113.5 2.5 113.5 9 V151 Q113.5 157.5 107 157.5 H9 Q2.5 157.5 2.5 151 V9 Q2.5 2.5 9 2.5Z'

  const mt = 'url(#mf)'
  let o = `<defs><linearGradient id="mf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset="0.45" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient></defs>`
  const bw = tier === '物理' ? 4.6 : tier === '咒' ? 3.8 : 5.2
  o += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${bw + 3}" stroke-linejoin="round"/>`
  o += `<path d="${d}" fill="none" stroke="${mt}" stroke-width="${bw}" stroke-linejoin="round"/>`
  // 内细线：等阶金属内侧再压一道元素色细线，牌身仍以元素主色为主
  o += `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="1.1" transform="translate(0 0)" stroke-linejoin="round"/>`
  const inner = d.replace(/[\d.]+/g, (n) => {
    // 向内收 3px 的近似缩放
    const v = Number(n)
    return String(v)
  })
  void inner
  void wrap
  o += `<path d="${d}" fill="none" stroke="${s.rim}" stroke-opacity=".5" stroke-width=".9" transform="translate(58 80) scale(.93) translate(-58 -80)" stroke-linejoin="round"/>`

  const dia = (x: number, y: number, r: number, fill: string) =>
    `<path d="M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y}Z" fill="${fill}" stroke="${INK}" stroke-width="1.1"/>`

  if (tier === '咒') {
    // 冷铁倒角 + 四角小菱
    o += dia(10, 10, 3.4, m[0]) + dia(106, 10, 3.4, m[0]) + dia(10, 150, 3.4, m[0]) + dia(106, 150, 3.4, m[0])
    o += `<path d="M18 6.5 H98" stroke="#fff" stroke-opacity=".22" stroke-width="1"/>`
  } else if (tier === '术') {
    // 古铜金 + 四铆钉 + 顶梁饰条
    for (const [x, y] of [
      [12, 12],
      [104, 12],
      [12, 148],
      [104, 148],
    ])
      o += `<circle cx="${x}" cy="${y}" r="3" fill="${m[1]}" stroke="${INK}" stroke-width="1.3"/><circle cx="${x - 0.8}" cy="${y - 0.8}" r="1" fill="${m[0]}"/>`
    o += `<path d="M30 2.5 H86 L82 8.5 H34Z" fill="${mt}" stroke="${INK}" stroke-width="1.2"/>` + dia(58, 5.6, 2.2, s.gem)
  } else if (tier === '式') {
    // 鎏金雕花 + 宝石顶冠 + 角饰
    o += `<path d="M40 8 Q48 1.5 58 .8 Q68 1.5 76 8 L71 9.5 Q64 5 58 4.6 Q52 5 45 9.5Z" fill="${mt}" stroke="${INK}" stroke-width="1.2"/>`
    o += dia(58, 4.2, 3.2, s.gem) + dia(58, 4.2, 1.2, '#fff')
    o += `<path d="M2.5 22 C10 22 13 26 13 34 C9 31 5 31 3.5 33Z" fill="${mt}" stroke="${INK}" stroke-width="1.1"/>`
    o += `<path d="M113.5 22 C106 22 103 26 103 34 C107 31 111 31 112.5 33Z" fill="${mt}" stroke="${INK}" stroke-width="1.1"/>`
    o += `<path d="M2.5 122 C10 122 13 118 13 110 C9 113 5 113 3.5 111Z" fill="${mt}" stroke="${INK}" stroke-width="1.1"/>`
    o += `<path d="M113.5 122 C106 122 103 118 103 110 C107 113 111 113 112.5 111Z" fill="${mt}" stroke="${INK}" stroke-width="1.1"/>`
    o += dia(58, 148, 2.8, m[0])
  } else if (tier === '阵') {
    // 黑曜石嵌金 + 四角纹章 + 顶部宝石
    o += `<rect x="7" y="7" width="102" height="146" rx="5" fill="none" stroke="${mt}" stroke-width="1.2"/>`
    const em = (x: number, y: number, k: number) =>
      `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 C7 0 10 3 10 10 C7 7 4 7 3 9 C2 4 0 2 -2 1Z" fill="${mt}" stroke="${INK}" stroke-width="1"/><circle cx="3" cy="2.5" r="1.1" fill="${m[2]}"/></g>`
    o += em(4, 4, 1) + em(112, 4, -1) + em(4, 156, 1) + em(112, 156, -1)
    o += `<path d="M44 3 L58 .5 L72 3 L68 8.5 L58 6 L48 8.5Z" fill="${mt}" stroke="${INK}" stroke-width="1.2"/>`
    o += `<circle cx="58" cy="4.6" r="2.4" fill="#ff4a5a" stroke="${INK}" stroke-width="1"/>`
    o += dia(58, 153, 2.6, s.gem)
  } else {
    // 物理：暗锻铁框，四角铆钉 + 上下锻痕，没有等阶纹饰
    o += `<path d="M12 6.5 H104" stroke="#000" stroke-opacity=".45" stroke-width="1.4"/><path d="M12 153.5 H104" stroke="#000" stroke-opacity=".45" stroke-width="1.4"/>`
    for (const [x, y] of [
      [9, 9],
      [107, 9],
      [9, 151],
      [107, 151],
    ])
      o += `<circle cx="${x}" cy="${y}" r="2.6" fill="${m[1]}" stroke="${INK}" stroke-width="1.2"/><circle cx="${x - 0.7}" cy="${y - 0.7}" r=".9" fill="${m[0]}"/>`
    o += `<path d="M40 2.5 H76 L72 7.5 H44Z" fill="${mt}" stroke="${INK}" stroke-width="1.2"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o}</svg>`
}
