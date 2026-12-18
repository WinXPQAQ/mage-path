import type { Run } from './api'
import { rng, shuffle, type Biome } from './atlas'
import { bargains } from './biomes'
import { card, defs, fullName, fusion, mainElement, shortEffect, tierOrder, type Card, type Tier } from './cards'
import type { Choice, Element, SanctuaryView } from './types'

export function grantXp(r: Run, amount: number) {
  r.xp += amount
  const levels = Math.floor(r.xp / r.xpNext)
  r.xp %= r.xpNext
  r.playerLevel += levels
  r.points += levels
  r.stats.shield += levels * 2
}
export function insert(r: Run, name: string) {
  const c = card(name, 'c' + ++r.seq)
  r.cards.push(c)
  return c
}
export function forge(r: Run, base: Card, material: Card) {
  const product = fusion(base, material)
  if (typeof product === 'string') return false
  r.cards = r.cards.filter((c) => c.uid !== material.uid).map((c) => (c.uid === base.uid ? product : c))
  r.book = r.book.filter((id) => id !== material.uid)
  const used = r.cards.reduce((n, c) => n + (r.book.includes(c.uid) ? c.pages : 0), 0)
  r.message = '炼成 ' + fullName(product)
  if (used > r.stats.memory) {
    r.book = r.book.filter((id) => id !== product.uid)
    r.message += '，当前书容不足，已收入藏卷'
  }
  return true
}
const places = {
  火: ['炉心圣坛', '炉心余火照亮刻有火纹的锻台。'],
  冰: ['永霜泉眼', '封冻的泉眼映出冰蓝书纹。'],
  电: ['雷穹聚能台', '铜环收束雷光，书页在电弧间展开。'],
  重: ['星井祭坛', '漂浮的石阶环绕沉重的星核。'],
  风: ['浮云风眼', '风眼托起书页，云流绕坛而行。'],
  蚀: ['绿锈秘泉', '碧色泉水洗去书页的杂质。'],
  魔: ['奥术书室', '星光墨水从悬空书架间流过。'],
  力: ['铁砧武坛', '铁砧上的拳印仍有余温。'],
  光: ['棱镜圣泉', '九色光束落在清泉中央。'],
  tutorial: ['暮光魔泉', '暮光穿过林间泉水，映出两道融合符文。'],
}
export interface Visit {
  key: keyof typeof places
  fusesLeft: number
  trained: boolean
  trainResult?: string
}
export const newVisit = (key: Visit['key']): Visit => ({ key, fusesLeft: 2, trained: false })
export const placeName = (key: Visit['key']) => places[key][0]
function pool(element: Element, tier?: Tier) {
  return Object.keys(defs).filter(
    (n) => defs[n].pool === 'basic' && mainElement(defs[n]) === element && (!tier || defs[n].tier === tier),
  )
}
export function sanctuaryView(visit: Visit): SanctuaryView {
  const { key } = visit,
    element = key === 'tutorial' ? '火' : key
  return {
    ...visit,
    name: placeName(key),
    desc: places[key][1],
    element,
    fusesMax: 2,
    tierCounts: tierOrder.map((tier) => ({
      tier,
      count: pool(element, tier).length,
      actionId: 'sanctuary:draw:' + tier,
      disabled: visit.trained ? '本次修行已完成' : undefined,
    })),
  }
}
export function sanctuaryChoices(s: SanctuaryView, invalidBook?: string): Choice[] {
  const disabled = s.trained ? '本次修行已完成' : undefined
  return [
    { id: 'sanctuary:study', label: '进入法术书融合', detail: '剩余 ' + s.fusesLeft + '/2 次融合' },
    ...s.tierCounts.map((t) => ({
      id: t.actionId,
      label: '汲取本域【' + t.tier + '】',
      detail: t.count + ' 张候选',
      disabled: t.disabled,
    })),
    { id: 'sanctuary:meditate', label: '冥想修行', detail: '+100 经验，回复 2 生命', disabled },
    { id: 'sanctuary:explore', label: '探索本域奇遇', detail: '前往本位面的专属事件', disabled },
    { id: 'sanctuary:leave', label: '离开魔力之地', disabled: invalidBook },
  ]
}
const eventKinds = ['purify', 'forget_tome', 'bargain', 'trace', 'altar', 'alchemist'] as const
export interface ActiveEvent {
  kind: (typeof eventKinds)[number]
  element: Element
  target?: string
  targetName?: string
  prize?: string
  base?: string
  material?: string
  baseName?: string
  materialName?: string
  product?: string
}
const names = {
  purify: '秘法提纯',
  forget_tome: '遗忘换秘典',
  bargain: '位面密契',
  trace: '书记官遗迹',
  altar: '位面共鸣坛',
  alchemist: '游荡炼金师',
}
export const eventName = (e: Pick<ActiveEvent, 'kind' | 'element'>) =>
  e.kind === 'bargain' ? names.bargain + ' · ' + bargains[e.element][0] : names[e.kind]
export const eventKind = (roll: () => number) => eventKinds[Math.floor(roll() * eventKinds.length)]
export function drawSpell(element: Element, tier: Tier, seed: number) {
  const cards = pool(element, tier)
  return cards[Math.floor(rng(seed)() * cards.length)]
}
export function rollEvent(r: Run, d: Biome, seed: number): ActiveEvent {
  const roll = rng(seed)
  const pick = <T>(a: T[]) => a[Math.floor(roll() * a.length)]
  const e: ActiveEvent = { kind: eventKind(roll), element: d.element }
  const ownCards = r.cards.filter((c) => !c.borrowed)
  const eligible = ownCards.filter((c) => !r.book.includes(c.uid) || r.book.length > 1)
  let target = pick(eligible)
  if (e.kind === 'purify') {
    const fused = ownCards.filter((c) => c.k > 0)
    target = pick(
      fused.length
        ? fused
        : ownCards.filter((c) => defs[c.name].pool !== 'law' && defs[c.name].pool !== 'handle'),
    )
  }
  if (e.kind === 'forget_tome') e.prize = pick([...pool(d.element, '式'), ...pool(d.element, '阵')])
  if (e.kind === 'bargain') e.prize = bargains[d.element][3]
  if (e.kind === 'altar' || e.kind === 'trace') e.prize = pick(pool(d.element, '咒'))
  if (e.kind === 'alchemist') {
    const stock = shuffle(ownCards, roll)
    pairs: for (const base of stock) {
      for (const material of stock) {
        if (
          base === material ||
          (!r.book.includes(base.uid) && r.book.length === 1 && r.book.includes(material.uid))
        )
          continue
        const p = fusion(base, material)
        if (typeof p === 'string') continue
        // Do not leave the player with an empty or over-capacity book after an event.
        const pages = r.cards
          .filter((c) => r.book.includes(c.uid) && c !== material)
          .reduce((n, c) => n + (c === base ? p.pages : c.pages), 0)
        if (pages > r.stats.memory) continue
        if (!e.base || p.name !== base.name)
          Object.assign(e, {
            base: base.uid,
            material: material.uid,
            baseName: fullName(base),
            materialName: fullName(material),
            product: fullName(p),
          })
        if (p.name !== base.name) break pairs
      }
    }
    target = pick(stock.filter((c) => c.k > 0))
    e.prize = pick(pool(d.element, '术'))
  }
  if (target) {
    e.target = target.uid
    e.targetName = fullName(target)
  }
  return e
}
function eventCardMini(cOrName: Card | string | undefined, includeName = true): string | undefined {
  if (!cOrName) return undefined
  const c = typeof cOrName === 'string' ? (defs[cOrName] ? card(cOrName, 'ev_preview') : undefined) : cOrName
  if (!c) return undefined
  const d = defs[c.name]
  if (!d) return undefined
  const costTxt = c.cost < 0 ? '特殊费' : `${c.cost}费`
  const clauses = shortEffect(c)
    .split(/\s*[·；。]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
  let brief = clauses[0] ?? ''
  for (let i = 1; i < clauses.length; i++) {
    const next = `${brief} · ${clauses[i]}`
    if (next.length <= 15) brief = next
    else break
  }
  return includeName
    ? `「${fullName(c)}」${d.tier}·${costTxt}·${c.pages}页：${brief}`
    : `${d.tier}·${costTxt}·${c.pages}页：${brief}`
}
export function eventSubtitle(r: Run, e: ActiveEvent, fallback: string): string {
  const targetCard = r.cards.find((x) => x.uid === e.target)
  switch (e.kind) {
    case 'forget_tome':
    case 'bargain':
    case 'trace':
    case 'altar':
      return eventCardMini(e.prize, true) ?? fallback
    case 'alchemist':
      return (e.base ? eventCardMini(e.product, true) : e.target ? eventCardMini(targetCard, true) : eventCardMini(e.prize, true)) ?? fallback
    case 'purify':
      return eventCardMini(targetCard, true) ?? fallback
  }
}
export function encounterChoices(r: Run, e: ActiveEvent): Choice[] {
  const c = (id: string, label: string, disabled?: string, detail?: string): Choice => ({
    id: 'event:' + id,
    label,
    detail,
    disabled,
  })
  const target = '「' + (e.targetName ?? '无可选书页') + '」',
    prize = '「' + e.prize + '」'
  const missing = e.target ? undefined : '需保留至少一张书页'
  let options: Choice[]
  switch (e.kind) {
    case 'purify':
      options = [
        c('refine', '萃纯' + target + '，提升主元素'),
        c('harvest', '收拢灵脉：初始魔盾 +3'),
      ]
      if (missing) options[0].disabled = missing
      break
    case 'forget_tome':
      options = [
        c('forget', '遗忘' + target + '换取，+100 经验', missing),
        c('shield-tome', '初始魔盾 −3 换取', r.stats.shield <= 8 ? '初始魔盾须高于 8' : undefined),
      ]
      break
    case 'bargain':
      options = [
        c('bargain', '支付 2 生命换取', r.hp <= 2 ? '生命须高于 2' : undefined),
        c('forget', '遗忘' + target + '换取，+2 生命', missing),
      ]
      break
    case 'trace':
      options = [
        c(
          'trace',
          r.traceLevel === r.level
            ? '辨认墨迹，获得' + prize
            : [
                '留下拓印，获得' + prize,
                '拼合残页，获得「二重唱」与' + prize,
                '补全署名，获得「等离子风暴」与' + prize,
              ][Math.min(2, r.story ?? 0)],
        ),
        r.hp < 10 ? c('rest', '回复 3 生命') : c('harvest', '初始魔盾 +3'),
      ]
      break
    case 'altar':
      options = [
        c('forget', '遗忘' + target + '，+200 经验', missing),
        c('rune', '拓印魔纹，获得' + prize + '+50 经验'),
      ]
      break
    case 'alchemist':
      options = [
        c(
          'smith',
          e.base
            ? '消耗「' + e.materialName + '」，将「' + e.baseName + '」炼成「' + e.product + '」'
            : e.target
              ? '打磨' + target + '：疲劳 −1'
              : '购入' + prize,
        ),
        c('potion', '饮用秘药：+2 生命，魔盾 +4'),
      ]
      break
  }
  return [...options, c('leave', '离去')]
}
export function resolveEvent(r: Run, e: ActiveEvent, id: string, biomeIndex: number) {
  if (!encounterChoices(r, e).some((c) => c.id === 'event:' + id && !c.disabled)) return false
  const target = r.cards.find((c) => c.uid === e.target)
  const heal = (n: number) => {
    r.hp = Math.min(10, r.hp + n)
  }
  switch (id) {
    case 'refine': {
      const c = target!,
        el = mainElement(c)
      let impurities = 0
      for (const k of Object.keys(c.mix) as Element[])
        if (k !== el) {
          c.mix[k] = Math.floor(c.mix[k]! * 5) / 10
          impurities += c.mix[k]!
        }
      c.mix[el] = Math.round((100 - impurities) * 10) / 10
      break
    }
    case 'forget':
      r.cards = r.cards.filter((c) => c !== target)
      r.book = r.book.filter((uid) => uid !== e.target)
      if (e.prize && e.kind !== 'altar') insert(r, e.prize)
      if (e.kind === 'bargain') heal(2)
      else grantXp(r, e.kind === 'altar' ? 200 : 100)
      break
    case 'shield-tome':
      r.stats.shield -= 3
      insert(r, e.prize!)
      break
    case 'bargain':
      r.hp -= 2
      insert(r, e.prize!)
      break
    case 'harvest':
      r.stats.shield += 3
      break
    case 'rest':
      heal(3)
      break
    case 'rune':
      insert(r, e.prize!)
      grantXp(r, 50)
      break
    case 'trace':
      if (r.traceLevel !== r.level) {
        r.traceLevel = r.level
        r.story = (r.story ?? 0) + 1
        if (r.story === 2) insert(r, '二重唱')
        if (r.story === 3) insert(r, '等离子风暴')
      }
      if (!r.clues.includes(biomeIndex)) r.clues.push(biomeIndex)
      insert(r, e.prize!)
      break
    case 'smith':
      if (e.base) forge(r, r.cards.find((c) => c.uid === e.base)!, r.cards.find((c) => c.uid === e.material)!)
      else if (target) target.k--
      else insert(r, e.prize!)
      break
    case 'potion':
      heal(2)
      r.stats.shield += 4
      break
  }
  return true
}
