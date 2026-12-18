import type { BattleView, CardToken, CardView, Beat } from '../game/types'
import { BITMAP_CARDS } from './art/bitmapManifest'
import { glyphIcon } from './art/glyphs'
import { miniCardFrame } from './art/cardFace'
import { esc, svgImg } from './cardViews'
import { tierTip } from './cardFacts'
import './spellFace.css'

export const tip = (text: string) => ` data-tip="${esc(text)}"`
export const art = (name: string) =>
  `<img class="sf-art" draggable="false" src="${esc(BITMAP_CARDS[name])}" alt="">`
export const rim = (c: Pick<CardView, 'tier' | 'element'>) =>
  svgImg('sf-frame:' + c.tier + c.element, () => miniCardFrame(c.tier, c.element), 'sf-rim')

type Tier = CardView['tier']
const sign: Record<Tier, string> = {
  咒: '<circle cx="24" cy="24" r="19"/><path fill="none" d="M4 23A20 20 0 0 1 24 4M44 25A20 20 0 0 1 24 44"/>',
  术: '<path d="M24 1 47 24 24 47 1 24Z"/><path fill="none" stroke-width="1.1" d="M24 6 42 24 24 42 6 24Z"/>',
  式: '<path d="M24 1 44 12 44 36 24 47 4 36 4 12Z"/><path stroke-width="1.2" fill="none" d="M24 5 40 14 40 34 24 43 8 34 8 14Z"/><path fill="currentColor" d="M24 3 28 8 24 11 20 8ZM24 45 28 40 24 37 20 40Z"/>',
  阵: '<path d="M24 1 30 8 41 7 40 18 47 24 40 30 41 41 30 40 24 47 18 40 7 41 8 30 1 24 8 18 7 7 18 8Z"/><circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="14.5" stroke-width="1" stroke-dasharray="4 1"/>',
}
export function stamp(t: Tier, name = '', field?: string) {
  const text = tierTip({ tier: t, baseName: name })
  if (t === '咒' && field === '源魔永恒阵') text[1] = '阵已展开。同一张咒每排两次，费用才增加 1 点。'
  return `<span class="sf-stamp" data-tier="${t}"${tip(text.join('｜'))}><svg viewBox="0 0 48 48" aria-hidden="true" stroke="currentColor" stroke-width="2.1" fill="var(--ink)" stroke-linejoin="round">${sign[t]}</svg><span>${t}</span></span>`
}

export function dedupTokens(tokens: CardToken[]): CardToken[] {
  const seen = new Set<string>()
  const out: CardToken[] = []
  for (const t of tokens) {
    const key = t.effectId || `${t.icon}:${t.value ?? ''}:${t.label}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(t)
  }
  return out
}

export const RULE_TIP_ICONS = new Set<CardToken['icon']>([
  'special',
  'counter',
  'seal',
  'splash',
  'temp',
  'mana',
  'ice_seal',
  'handle',
])

export function tokenShowsRuleText(t: CardToken): boolean {
  return (t.value?.length ?? 0) > 4 || RULE_TIP_ICONS.has(t.icon)
}

export function needsExtraEffectText(c: CardView, tokens: readonly CardToken[]): boolean {
  if (!tokens.length) return true
  if (c.effectMode !== 'text') return false
  return !tokens.some(tokenShowsRuleText)
}

// A card always owns the full legend. Only short, relevant values go on the small face.
export function glyphTip(title: string, tokens: CardToken[], note = '') {
  const clean = dedupTokens(tokens)
  const values = clean.map((t) => [t.icon, t.value, t.label, t.tip])
  return tip(title + (note ? '｜' + note : '')) + ` data-glyphs="${esc(JSON.stringify(values))}"`
}

export function effects(c: CardView, b?: BattleView, beat?: Beat): CardToken[] {
  const solo = b && b.enemies.filter((e) => !e.defeated).length === 1
  return c.effectTokens.flatMap((t) => {
    if (c.baseName === '火球') {
      if (solo && t.icon === 'splash') return []
      if (t.icon === 'dmg') {
        const [multi, single] = (t.value ?? '').split('(单')
        const singleVal = single?.replace(')', '') ?? multi
        if (!b) {
          return [
            {
              ...t,
              value: single ? `${multi}/单${singleVal}` : multi,
              tip: `多敌主目标 ${multi} 伤（相邻溅射 4），单敌集中造成 ${singleVal} 伤。`,
            },
          ]
        }
        return [{ ...t, value: solo ? singleVal : multi }]
      }
    }
    if (c.baseName === '热冲击' && t.icon === 'dmg' && beat?.before) {
      const extra = 2 * Math.abs(beat.before.temperature)
      return [
        {
          ...t,
          value: String(Number(t.value) + extra),
          tip: '本次消耗 ' + Math.abs(beat.before.temperature) + ' 点温差，追加 ' + extra + ' 点伤害。',
        },
      ]
    }
    if (c.baseName === '接地回路' && beat) {
      const deferred = Boolean(
        beat.queueEffects?.some((e) => e.kind === 'defer') || beat.detail?.includes('攻击移入下回合末'),
      )
      if (deferred) {
        if (t.icon === 'defer')
          return [{ ...t, value: '延攻', tip: '本拍分支：消耗 25% 麻痹，将目标攻击移至下回合末。' }]
        if (t.icon === 'dmg')
          return [{ ...t, tip: '本拍分支：成功延期攻击，造成 ' + t.value + ' 伤。' }]
        return []
      }
      if (t.icon === 'block')
        return [{ ...t, tip: '本拍分支：目标未达 25% 麻痹或下动非攻击，获得 ' + t.value + ' 格挡。' }]
      if (t.icon === 'paralyze')
        return [{ ...t, tip: '本拍分支：未延期攻击，对目标施加 ' + t.value + ' 麻痹。' }]
      return []
    }
    if (t.icon === 'seal' && t.value === '禁疗') return [{ ...t, value: '' }]
    if (t.icon === 'counter') return [{ ...t, value: t.value?.replace('张', '') }]
    return [t]
  })
}

function visualLen(s: string) {
  let n = 0
  for (const ch of s) n += ch.charCodeAt(0) > 0x7f ? 2 : 1
  return n
}

export function glyphRow(tokens: CardToken[], limit = 3) {
  const visible = tokens.filter((t) => visualLen(t.value ?? '') <= 7).slice(0, limit)
  return `<span class="sf-values" data-count="${visible.length}">${visible
    .map(
      (t) =>
        `<span class="sf-value${visualLen(t.value ?? '') > 4 ? ' sf-compact' : ''}" data-icon="${t.icon}"${tip(t.label + '｜' + t.tip)}>${glyphIcon(t.icon, 'sf-icon')}${esc(t.value)}</span>`,
    )
    .join('')}</span>`
}
export function essentials(c: CardView, tokens: CardToken[], n: number) {
  const compact = tokens.filter((t) => visualLen(t.value ?? '') <= 7)
  if (c.baseName === '法术反制') return compact
  if (c.baseName === '热冲击') return compact.slice(0, 1)
  if (c.baseName === '火球') return compact.filter((t) => t.icon !== 'temp_up' || n >= 9)
  if (c.baseName === '接地回路') return compact.slice(0, 2)
  if (c.tier === '式') return compact.slice(0, 2)
  if (n <= 6 || c.tier === '阵') return compact.slice(0, 1)
  return compact.slice(0, 2)
}
