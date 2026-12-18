// 卡牌详情的图标化排版：头部（名称 / 等阶 / 书位）、资源行、主效果、构成、作为材料。
// 书房展示框、战斗悬停详情、战后拾遗与融合预览共用，保证同一张牌在各处读法一致。
// 主效果按 CardView.effectMode 分两种：直白牌用大号图标胶囊，复杂 / 条件牌用一段清晰正文。
import type { CardToken, CardView } from '../game/types'
import { esc } from './cardViews'
import { elementBadge, glyphIcon } from './art/glyphs'
import { KEYWORDS } from './art/keywords'
import './cardFacts.css'

export const tipAttr = (head: string, body: string) => ` data-tip="${esc(head + '｜' + body)}"`

/** 图标 + 数值胶囊；悬停显示完整说明 */
export function tokenChips(tokens: CardToken[], cls = '') {
  if (!tokens?.length) return ''
  return `<span class="cf-tokens ${cls}">${tokens
    .map(
      (t) =>
        `<span class="cf-tok ${t.tone ?? ''}" tabindex="0"${tipAttr(t.label, t.tip)}>${glyphIcon(t.icon)}<b>${esc(t.value || t.label)}</b></span>`,
    )
    .join('')}</span>`
}

/** 等阶徽的悬停释义：通用施放规则写在这里，不再占用每张牌的效果行 */
export const TIER_TIP: Record<CardView['tier'], [string, string]> = {
  咒: ['一阶', '同回合可多次施放，每次递增 +1 魔力。'],
  术: ['二阶', '每张术每回合限施放一次。'],
  式: ['三阶', '每回合只能施放一张「式」。'],
  阵: ['四阶', '通常一场只能展开一个阵，持续生效。'],
}
export function tierTip(c: Pick<CardView, 'tier' | 'baseName'>): [string, string] {
  const [rank, rule] = TIER_TIP[c.tier]
  const body = c.baseName === '凝魔咒' ? '同回合可多次施放，每连续施放 2 次才递增 +1 魔力。' : rule
  return [`${c.tier} · ${rank}`, body]
}
export const tierChip = (c: Pick<CardView, 'tier' | 'baseName'>) => {
  const [head, body] = tierTip(c)
  return `<i class="cf-tier" data-t="${c.tier}" tabindex="0"${tipAttr(head, body)}>${c.tier}</i>`
}

/** 正文着色：机制关键词悬停可看解释，数值加粗 */
const KW = KEYWORDS.filter((k) => !k.plain).flatMap((k) => [k.name, ...(k.alias ?? [])].map((n) => [n, k] as const))
const KW_DESC = new Map(KW.map(([n, k]) => [n, k]))
const RICH_RE = new RegExp(
  `(${KW.map(([n]) => n)
    .sort((a, b) => b.length - a.length)
    .join('|')})|([+＋−-]?\\d+(?:\\.\\d+)?(?:\\s?%)?)`,
  'g',
)
export function richText(text: string) {
  let out = ''
  let at = 0
  for (const m of text.matchAll(RICH_RE)) {
    out += esc(text.slice(at, m.index))
    at = m.index! + m[0].length
    if (m[1]) {
      const k = KW_DESC.get(m[1])!
      out += `<em class="kw" tabindex="0"${tipAttr(k.name, k.desc)}>${esc(m[1])}</em>`
    } else out += `<b class="num">${esc(m[0])}</b>`
  }
  return out + esc(text.slice(at))
}

/** 复杂牌正文旁的小徽标：句柄与普通融合追加的词条 */
export function extraBadges(c: CardView) {
  const extra = c.effectTokens.filter((t) => t.label.startsWith('融合'))
  const list = [...(c.handleTokens ?? []), ...extra]
  if (!list.length) return ''
  return `<span class="cf-badges">${list
    .map(
      (t) =>
        `<span class="cf-tok sm ${t.icon === 'handle' ? 'handle' : t.tone ?? ''}" tabindex="0"${tipAttr(t.label, t.tip)}>${glyphIcon(t.icon)}<b>${esc(t.value || t.label)}</b></span>`,
    )
    .join('')}</span>`
}

/** 主效果：直白牌 → 大号图标胶囊；复杂牌 → 正文（关键词可悬停）+ 句柄 / 融合小徽标 */
export function effectMain(c: CardView) {
  if (c.effectMode !== 'text')
    return `<div class="cf-main icons">${tokenChips(c.effectTokens, 'fx big')}</div>`
  const len = c.readableEffect.length
  return `<div class="cf-main text ${len > 72 ? 'xl' : len > 52 ? 'lg' : ''}">${extraBadges(c)}<p class="cf-read">${richText(c.readableEffect)}</p></div>`
}

/** 元素构成徽标行（书房展示框放在牌面正下方） */
export function mixRow(c: CardView) {
  if (!c.mixParts?.length) return ''
  return `<p class="cf-mix"${tipAttr('元素构成', '决定法术的系别与融合配比：' + c.mixParts.map((p) => p.element + ' ' + p.pct + '%').join(' · ') + '。')}>${c.mixParts
    .map((p) => `<span class="part"${tipAttr(p.element + ' ' + p.pct + '%', p.element + '系占比 ' + p.pct + '%，主导元素决定本牌的主要属性。')}>${elementBadge(p.element)}<b>${p.pct}%</b></span>`)
    .join('')}</p>`
}

export interface CardFacts {
  head: string
  res: string
  /** 图标胶囊行（旧接口，等同 icons 模式） */
  tokens: string
  /** 按 effectMode 输出的主效果 */
  main: string
  mix: string
  mat: string
}

/**
 * mode='study' 显示构成与作为材料；'battle' 严格隐藏这两项（战斗中只需要本回合要用的信息）。
 * withHead=false 时只出资源 / 效果 / 构成 / 材料，供已有自定义头部的场景复用。
 */
export function cardFacts(c: CardView, mode: 'study' | 'battle', withHead = true): CardFacts {
  const study = mode === 'study'
  const pos =
    study && c.bookIndex !== undefined
      ? `<span class="cf-pos" tabindex="0"${tipAttr(`书内第 ${c.bookIndex + 1} 位`, '顺位决定入窗顺序。拖动环上的牌或按 ← → 调整。')}>△ ${c.bookIndex + 1}</span>`
      : ''
  const head = withHead
    ? `<header class="cf-head"><b class="cf-nm ${c.name.length > 6 ? 'long' : ''}">${esc(c.name)}</b>${tierChip(c)}${pos}</header>`
    : ''
  const up = c.cost > c.baseCost
  const down = c.cost < c.baseCost
  const res = `<p class="cf-res">
    <span class="r mana ${up ? 'up' : down ? 'down' : ''}"${tipAttr('魔力 ' + c.cost, up || down ? '基础 ' + c.baseCost + ' 魔力，本轮已变化。排入法术时扣除，下回合重置。' : '排入法术时扣除，下回合重置。')}>${glyphIcon('mana')}<b>${c.cost}</b></span>
    <span class="r page"${tipAttr(c.pages + ' 页', '占据法术书的页数。书容满后仍可收藏，但入窗会超容。')}>${glyphIcon('page')}<b>${c.pages}</b></span>
    ${c.fatigue ? `<span class="r tired"${tipAttr(c.fatigue + ' 疲劳', '反复融合使正收益衰减；每层还会多占一页。')}>${glyphIcon('fatigue')}<b>${c.fatigue}</b></span>` : ''}
    ${c.charges !== undefined ? `<span class="r charge"${tipAttr('剩余 ' + c.charges + ' 次', '界页每场战斗只能释放一次。')}>${glyphIcon('charge')}<b>${c.charges}</b></span>` : ''}
  </p>`
  const tokens = tokenChips(c.effectTokens, 'fx')
  const mix = study ? mixRow(c) : ''
  const mat = study
    ? `<p class="cf-mat"><i class="tag">作为材料</i>${c.materialTokens?.length ? tokenChips(c.materialTokens) : '<span class="none">—</span>'}</p>`
    : ''
  return { head, res, tokens, main: effectMain(c), mix, mat }
}
