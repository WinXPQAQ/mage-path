// 卡牌的共享 HTML：战斗 HUD 与书房、战后拾遗共用同一套牌面与迷你牌。
import type { CardView, Element as El } from '../game/types'
import { cardArtUrl, cardFace, ELEMENT_STYLE, miniCardFrame } from './art/cardFace'
import { KEYWORDS } from './art/keywords'
import { physicalIcon } from './art/glyphs'

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const urlCache = new Map<string, string>()
export const svgUrl = (key: string, make: () => string) => {
  let u = urlCache.get(key)
  if (!u) {
    u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(make())
    urlCache.set(key, u)
  }
  return u
}
export const svgImg = (key: string, make: () => string, cls: string) => `<img class="${cls}" src="${svgUrl(key, make)}" alt="" draggable="false">`
/** 牌画：位图或矢量，统一 object-fit: cover 填满牌画窗 */
export const artImg = (baseName: string, el: El, tier: CardView['tier'], short: string, cls: string) =>
  `<img class="${cls}" src="${esc(cardArtUrl(baseName, el, tier, short))}" alt="" draggable="false" decoding="async">`
/** 等阶框的内衬元素色：按 styleVars 里的 --el 反查 */
const ELEMENT_OF: Record<string, El> = Object.fromEntries(
  (Object.keys(ELEMENT_STYLE) as El[]).map((e) => [ELEMENT_STYLE[e].rim, e]),
)
export const styleVars = (s: { rim: string; glow: string; gem: string; base: string; dark: string; banner: string }) =>
  `--el:${s.rim};--el-glow:${s.glow};--el-gem:${s.gem};--el-base:${s.base};--el-dark:${s.dark};--el-banner:${s.banner}`
export const elVars = (el: El) => styleVars(ELEMENT_STYLE[el])
/** 效果文本拆成两行：首段为主数值，其余为附注 */
export const fxLines = (text: string) => {
  const parts = text.split(/\s*[·，,]\s*/).filter(Boolean)
  return [parts[0] ?? '', parts.slice(1).join(' · ')]
}

export interface MiniCard {
  side: 'ally' | 'foe'
  seq: number | string
  name: string
  tier?: string
  vars: string
  art: string
  text: string
  /** 追加在主数值后的 HTML（预报增减、封印） */
  extra?: string
  cls?: string
  style?: string
  title: string
  pill?: { text: string; tone: string }
  /** 小签上的悬停提示（如「迎战」） */
  pillTip?: string
  to?: string
  data: string
  /** 外层标签：默认 div；书房里的可点小牌用 button */
  tag?: string
}
/** 敌我共用的迷你牌：系别牌身、牌名横幅、牌阶徽、序号、1.79:1 牌画、效果铭文、等阶金属边框 */
export function miniCard(m: MiniCard) {
  const [l1, l2] = fxLines(m.text)
  const tag = m.tag ?? 'div'
  const tier = (m.tier as '咒' | '术' | '式' | '阵' | '物理' | undefined) ?? '物理'
  const el = /--el-glow:([^;]+)/.exec(m.vars)?.[1]
  return `<${tag} class="bh-mini ${m.side} ${m.cls ?? ''} t-${tier}" ${m.data} style="${m.style ?? ''};${m.vars}" title="${esc(m.title)}">
  ${svgImg('mframe:' + tier + (el ?? ''), () => miniCardFrame(tier, ELEMENT_OF[el ?? ''] ?? null), 'mframe')}
  <b class="nm ${m.name.length > 5 ? 'long' : ''}">${esc(m.name)}</b>
  <i class="sq">${m.seq}</i>
  ${m.tier === '物理' ? `<i class="tier phys" data-t="物理" title="物理 · 不可反制">${physicalIcon('ic')}</i>` : m.tier ? `<i class="tier" data-t="${esc(m.tier)}">${esc(m.tier)}</i>` : ''}
  ${m.art}
  <span class="fx"><b class="l1 ${l1.length > 9 ? 'xs' : l1.length > 6 ? 'sm' : ''}">${esc(l1)}${m.extra ?? ''}</b>${l2 ? `<small class="l2 ${emWidth(l2) > 14 ? 'xs' : ''}">${esc(l2)}</small>` : ''}</span>
  ${m.pill ? `<i class="pill ${m.pill.tone}${m.pillTip ? ' has-tip' : ''}"${m.pillTip ?? ''}>${esc(m.pill.text)}</i>` : ''}
  ${m.to ? `<small class="to">→ ${esc(m.to)}</small>` : ''}
</${tag}>`
}

/** 牌面效果黑框（180×66 设计像素）自适应字号：按字宽估算取能完整放下的最大字号，折 2–4 行，不截断 */
const FX_W = 180,
  FX_H = 66
const FX_STEPS: [number, number][] = [
  [23, 1.22],
  [21, 1.2],
  [19, 1.15],
  [17, 1.15],
  [15.5, 1.12],
  [14, 1.1],
  [12.5, 1.08],
]
const emWidth = (s: string) =>
  [...s].reduce((w, ch) => w + (/[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : ch === ' ' ? 0.28 : ch === '·' ? 0.5 : ch === '%' ? 0.85 : 0.6), 0)
export function fxFit(text: string) {
  const em = emWidth(text)
  for (const [fs, lh] of FX_STEPS) {
    // 留 3px 余量：数字与全角字混排时行框会比字号略高
    const lines = Math.floor((FX_H - 3) / (fs * lh))
    if (em <= lines * (FX_W / fs - 1)) return `font-size:${fs}px;line-height:${lh}`
  }
  const [fs, lh] = FX_STEPS[FX_STEPS.length - 1]
  return `font-size:${fs}px;line-height:${lh}`
}

/** 手牌同款的整张牌面（216×302 设计像素，外层按需缩放） */
export function cardFaceHtml(c: CardView, extra = '', icons = '') {
  const why = c.disabled ?? ''
  const up = c.cost > c.baseCost
  const down = c.cost < c.baseCost
  const lines = c.shortEffect
  return `<span class="bh-card ${why ? 'off' : ''}" style="${elVars(c.element)}">
  ${svgImg('face:' + c.tier + c.element, () => cardFace(c.tier, c.element), 'frame')}
  ${artImg(c.baseName, c.element, c.tier, c.shortEffect, 'art')}
  <b class="cost ${up ? 'up' : down ? 'down' : ''}" ${up || down ? `title="基础 ${c.baseCost}"` : ''}>${c.cost}</b>
  <span class="nm ${c.name.length > 5 ? 'long' : ''}">${esc(c.name)}</span>
  <span class="tier">${esc(c.tier)}</span>
  ${icons || `<span class="fx ${lines.length > 16 ? 'long' : ''}" style="${fxFit(lines)}">${esc(lines)}</span>`}
  ${c.castCount ? `<i class="cnt">已排 ×${c.castCount}</i>` : ''}
  ${c.isQuick ? '<i class="quick">快速</i>' : ''}
  ${why ? `<em class="why">${esc(why)}</em>` : ''}${extra}
</span>`
}

/** 效果正文里的关键词着色（不含伤害、魔力这类不言自明的词） */
const KW_RE = new RegExp(
  KEYWORDS.filter((k) => !k.plain)
    .flatMap((k) => [k.name, ...(k.alias ?? [])])
    .sort((a, b) => b.length - a.length)
    .join('|'),
  'g',
)
export function markKeywords(text: string) {
  return esc(text).replace(KW_RE, (m) => `<em class="kw">${m}</em>`)
}
