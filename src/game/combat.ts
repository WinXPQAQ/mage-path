import { biomes, law, resonance } from './biomes'
import { quickToken } from './cardGlyphs'
import { card, cardView, shortEffect, isQuick as fast, defs, fullName, mainElement, type BattleCardForm, type Card } from './cards'
import type { BattleTransitionEvent, Beat, BeatEnemySnapshot, BeatQueueEffect, BeatActionKind, BeatSnapshot, BookWindowView, CardView, Element, EnemyIntentView, GameView, HitDetail, HitTarget, IntentKind, IntentTier, PlayerHitStep, QueueItemView, QueueSlot, RealmRubbingView, StatusBadgeView, StepPopup } from './types'

type Stats = GameView['stats']
export type EliteKind =
  | 'furnace'
  | 'scribe'
  | 'sentinel'
  | 'berserker'
  | 'tempest'
  | 'coil'
  | 'weaver'
  | 'twins'
  | 'mother'
  | 'mother_child'
export interface Intent {
  name: string
  kind: IntentKind
  value: number
  hits?: number
  element?: Element
  tier?: IntentTier
  ally?: boolean
  scribeSource?: string
  trait?:
    | 'heat'
    | 'cold'
    | 'oil'
    | 'ignite'
    | 'turn'
    | 'debt'
    | 'hit_debt'
    | 'shatter'
    | 'ram_shred'
    | 'bash'
    | 'pierce'
    | 'mirror'
    | 'windup'
    | 'white_hot'
    | 'shed'
    | 'block_tax'
    | 'shell_slam'
    | 'axe_light'
    | 'axe_heavy'
    | 'mag_storm'
    | 'frost_empowered'
    | 'drum_rally'
    | 'solo_charge'
}
export interface Enemy {
  entityId?: string
  name: string
  art: string
  hp: number
  maxHp: number
  block: number
  power: number
  script: Intent[][]
  intents: Intent[]
  deferred?: Intent[]
  status: Record<string, number>
  formal?: boolean
  elite?: boolean
  eliteKind?: EliteKind
  plaque?: string
  wakeThreshold?: number
  scribedCard?: { name: string; tier: CardView['tier'] }
}
export function grimoirePowerCap(level: number) {
  return 4 + 2 * level
}
export function beetleExplosionDamage(level: number) {
  return 8 + 4 * (level - 1)
}
export function blockTaxAmount(level: number) {
  return 3 + level
}
export function scribeInkDamage(tier: CardView['tier'], level: number) {
  const grow = Math.max(0, level - 1)
  if (tier === '咒') return 4 + 2 * grow
  if (tier === '术') return 8 + 3 * grow
  if (tier === '式') return 12 + 4 * grow
  return 16 + 5 * grow
}
export function sentinelAwakePattern(level: number): Intent[][] {
  const grow = Math.max(0, level - 1)
  return [
    [attack('铜石重锤', 12 + grow * 4), guard('震岩护甲', 8 + grow * 3)],
    [{ ...attack('破壳震地', 10 + grow * 3, '重', 1), trait: 'shatter' }, attack('铜石重锤', 13 + grow * 4)],
  ]
}
export function coilShieldAmount(level: number) {
  return 10 + 5 * Math.max(0, level - 1)
}
export function coilBacklashDamage(level: number) {
  return 14 + 6 * Math.max(0, level - 1)
}
export function cycloneBonusDamage(level: number) {
  return 4 + 2 * Math.max(0, level - 1)
}
export function frostlingCoverBlock(level: number) {
  return 4 + 2 * Math.max(0, level - 1)
}
export function acidSlimeEmergencyHeal(level: number) {
  return 6 + 4 * Math.max(0, level - 1)
}
export function nextEntityId(b: Battle): string {
  b.nextEntitySeq = Math.max(b.nextEntitySeq ?? 0, b.enemies.length) + 1
  return 'e' + b.nextEntitySeq
}
export function spawnMotherChildren(b: Battle, mother: Enemy): Enemy[] {
  const grow = Math.max(0, b.level - 1)
  const shieldChild = (hp: number): Enemy => {
    const ch = enemy('蚀盾子泥', 'slime', hp, [
      [
        { ...guard('蚀盾凝壳', 7 + 2 * grow), tier: '术', element: '蚀' },
        { ...attack('酸液蚀盾', 5 + 2 * grow, '蚀'), trait: 'shatter' },
      ],
      [
        { ...attack('钝酸撞击', 6 + 2 * grow, '蚀'), trait: 'shatter' },
        { ...guard('蚀盾凝壳', 6 + 2 * grow), tier: '术', element: '蚀' },
      ],
    ])
    ch.entityId = nextEntityId(b)
    ch.formal = true
    ch.elite = true
    ch.eliteKind = 'mother_child'
    return ch
  }
  const spitChild = (hp: number): Enemy => {
    const ch = enemy('酸吐子泥', 'slime', hp, [
      [attack('酸液连吐', 3 + grow, '蚀', 2), attack('腐液喷射', 5 + 2 * grow, '蚀')],
      [attack('腐蚀飞沫', 4 + grow, '蚀', 2), { ...guard('薄酸膜', 4 + 2 * grow), tier: '术', element: '蚀' }],
    ])
    ch.entityId = nextEntityId(b)
    ch.formal = true
    ch.elite = true
    ch.eliteKind = 'mother_child'
    return ch
  }
  if (mother.hp <= 1) return [shieldChild(1)]
  const hi = Math.ceil(mother.hp / 2)
  const lo = Math.floor(mother.hp / 2)
  return [shieldChild(hi), spitChild(lo)]
}
export function isShooterProtected(b: Battle, foe: Enemy) {
  return Boolean(
    foe.formal && foe.name === '云翼射手' && foe.hp > 0 && living(b).some((x) => x !== foe && x.name !== '云翼射手'),
  )
}
export function enemy(name: string, art: string, hp: number, script: Intent[][]): Enemy {
  return { name, art, hp, maxHp: hp, block: 0, power: 0, script, intents: [], status: {} }
}
export const attack = (name: string, value: number, element?: Element, hits = 1): Intent => ({
  name,
  kind: 'attack',
  value,
  hits,
  element,
  tier: element ? '术' : '物理',
})
export const guard = (name: string, value: number): Intent => ({ name, kind: 'block', value, tier: '物理' })
export interface Entry {
  uid: string
  target: number
  aux: string
  cost: number
  other?: number
  swap?: [number, number]
  spell?: Card
  scale?: number
  derived?: boolean
  holeId?: string
  holeSlotIndex?: number
}
export interface Battle {
  hp: number
  shield: number
  initialShield?: number
  block: number
  mana: number
  maxMana: number
  round: number
  pointer: number
  temperature: number
  stats: Stats
  book: Card[]
  enemies: Enemy[]
  queue: Entry[]
  queueSlots?: QueueSlot[]
  activeHoleId?: string
  holeSeq?: number
  queueNotice?: string
  lastInsertedSlot?: number
  target: number
  aux: string
  lock: number
  windowExtra: number
  academyLoan?: boolean
  borrowLimit?: number
  borrowUsed?: boolean
  borrowActive?: { outUid: string; inUid: string }
  rubbingElement?: Element
  rubbingCharges?: number
  rubbingMaxCharges?: number
  rubbingActive?: boolean
  rubbingUsed?: boolean
  bloodInk?: boolean
  bloodInkUsed?: boolean
  borrowedArrayUid?: string
  sentinelSleepActive?: boolean
  lastManualCard?: { name: string; tier: CardView['tier'] }
  frozenPageUid?: string
  frozenPageThawed?: boolean
  shieldBroken?: boolean
  anchors: string[]
  nextAnchors: string[]
  mods: Record<string, number>
  field: string
  usedField: boolean
  rules: string
  level: number
  growth: number
  tip: string
  echoSpent?: boolean
  echoes: { round: number; card: Card; target: number; scale: number }[]
  lastTransitionEvents?: BattleTransitionEvent[]
  last: Beat[]
  history: Entry[]
  id: string
  nextEntitySeq?: number
  dropMonsterName?: string
}
export function startBattle(
  book: Card[],
  stats: Stats,
  hp: number,
  enemies: Enemy[],
  level: number,
  rules: string,
  growth = 0,
  tip = '',
): Battle {
  const b: Battle = {
    hp,
    shield: stats.shield,
    initialShield: stats.shield,
    block: 0,
    mana: stats.mana,
    maxMana: stats.mana,
    round: 1,
    pointer: 0,
    temperature: 0,
    stats: { ...stats },
    book: structuredClone(book),
    enemies,
    queue: [],
    queueSlots: [],
    holeSeq: 0,
    target: 0,
    aux: '',
    lock: 0,
    windowExtra: 0,
    anchors: [],
    nextAnchors: [],
    mods: {},
    field: '',
    usedField: false,
    rules,
    level,
    growth,
    tip,
    echoes: [],
    last: [],
    history: [],
    id: enemies[0]?.eliteKind === 'twins' ? '双生镜使' : enemies.map((e) => e.name).join('、'),
    nextEntitySeq: enemies.length,
    dropMonsterName: enemies[0]?.eliteKind === 'twins' ? '双生镜使' : enemies[0]?.name,
  }
  enemies.forEach((e, idx) => {
    e.entityId ??= 'e' + (idx + 1)
    e.intents = structuredClone(e.script[0])
    if (e.formal && e.eliteKind === 'sentinel') {
      e.status['沉睡'] = 1
      e.status['累计失血'] = 0
      e.wakeThreshold ??= Math.ceil(e.maxHp * 0.25)
    }
    if (e.formal && e.name === '疾风隼妖') {
      e.status['首动先制'] = 1
    }
    if (e.formal && e.name === '镜面斥候' && e.status['镜面'] === undefined) {
      e.status['镜面'] = 1
    }
    if (e.formal && e.eliteKind === 'twins' && e.status['剩余复生'] === undefined) {
      e.status['剩余复生'] = 2
    }
    if (e.formal && e.eliteKind === 'coil' && e.intents.some((m) => m.trait === 'mag_storm')) {
      e.block = coilShieldAmount(b.level)
      e.status['绝缘盾'] = 1
    }
  })
  b.sentinelSleepActive = enemies.some((e) => e.formal && e.eliteKind === 'sentinel' && stat(e, '沉睡') > 0)
  applyWeaverFreeze(b)
  b.target = pickDefaultTarget(b)
  return b
}
export function pickDefaultTarget(b: Battle): number {
  const unshielded = b.enemies.findIndex((e) => e.hp > 0 && !stat(e, '残镜') && !isShooterProtected(b, e))
  if (unshielded >= 0) return unshielded
  const firstAlive = b.enemies.findIndex((e) => e.hp > 0)
  return firstAlive >= 0 ? firstAlive : 0
}
let checkingFrozenPage = false
export function isFrozenPageLocked(b: Battle): boolean {
  if (!b.frozenPageUid || b.frozenPageThawed) return false
  if (!b.queue.length && !b.rubbingActive) return true
  if (checkingFrozenPage) return true
  checkingFrozenPage = true
  try {
    const sim = structuredClone({ ...b, last: [] })
    runQueue(sim)
    return !sim.frozenPageThawed
  } finally {
    checkingFrozenPage = false
  }
}
export function applyWeaverFreeze(b: Battle) {
  for (const key of Object.keys(b.mods)) {
    if (key.startsWith('frozenPage')) delete b.mods[key]
  }
  delete b.frozenPageUid
  b.frozenPageThawed = false
  if (!living(b).some((e) => e.formal && e.eliteKind === 'weaver')) return
  const undissolved = undissolvedPages(b)
  if (undissolved.length <= 1) return
  const currentHand = hand(b)
  if (currentHand.length <= 1) return
  const len = b.book.length
  const w = Math.min(len, width(b) + b.windowExtra)
  const natural = Array.from({ length: w }, (_, i) => b.book[(len + b.pointer + i) % len])
  for (let i = natural.length - 1; i >= 0; i--) {
    const cand = natural[i]
    if (!cand) continue
    if (b.anchors.includes(cand.uid) || b.mods['sleep' + cand.uid] || b.mods['dissolve' + cand.uid]) continue
    if (!currentHand.some((c) => c.uid === cand.uid)) continue
    b.frozenPageUid = cand.uid
    b.frozenPageThawed = false
    b.mods['frozenPage' + cand.uid] = 1
    const anyPlayable = currentHand.some((c) => !unavailable(b, c))
    if (anyPlayable) return
    delete b.mods['frozenPage' + cand.uid]
    delete b.frozenPageUid
  }
}
export function width(b: { book: readonly unknown[]; stats: Pick<Stats, 'thought'>; sentinelSleepActive?: boolean }) {
  const base = b.book.length < 3 ? 1 : Math.min(b.book.length - 1, b.stats.thought)
  if (b.sentinelSleepActive) return Math.min(base, Math.max(2, base - 1))
  return base
}
function undissolvedPages(b: Battle) {
  return b.book.filter((c) => !b.mods['dissolve' + c.uid])
}
export function hand(b: Battle) {
  const len = b.book.length
  const ids = Array.from(
    { length: Math.min(len, width(b) + b.windowExtra) },
    (_, i) => b.book[(len + b.pointer + i) % len].uid,
  )
  if (b.borrowActive) {
    const swapAt = ids.indexOf(b.borrowActive.outUid)
    if (swapAt >= 0 && !ids.includes(b.borrowActive.inUid)) {
      ids[swapAt] = b.borrowActive.inUid
    }
  }
  // Sleeping pages are outside the window. Dissolved pages have already left the book.
  const pages = undissolvedPages(b)
  const cards = [...new Set([...ids, ...b.anchors])]
    .map((uid) => pages.find((c) => c.uid === uid)!)
    .filter((c) => c && !b.mods['sleep' + c.uid])
  if (pages.length > 1 && cards.length === pages.length && !(b.academyLoan && len === 2)) {
    // Keep anchors in place and trim the last ordinary page. If all are anchored, trim the tail.
    let i = cards.length - 1
    while (i >= 0 && b.anchors.includes(cards[i].uid)) i--
    cards.splice(i, 1)
  }
  return cards
}
export function borrowSwapInfo(b: Battle): {
  available: boolean
  active: boolean
  used: boolean
  outIndex?: number
  inIndex?: number
  outUid?: string
  inUid?: string
  outName?: string
  inName?: string
  disabled?: string
} | undefined {
  if (!b.borrowLimit) return undefined
  if (b.borrowUsed) return { available: false, active: false, used: true, disabled: '本战借一页已使用' }
  if (b.borrowActive) {
    const outIndex = b.book.findIndex((c) => c.uid === b.borrowActive!.outUid)
    const inIndex = b.book.findIndex((c) => c.uid === b.borrowActive!.inUid)
    const outName = b.book[outIndex]?.name
    const inName = b.book[inIndex]?.name
    if (b.queue.length > 0 || b.lock > 0) {
      return {
        available: false,
        active: true,
        used: false,
        outIndex,
        inIndex,
        outUid: b.borrowActive.outUid,
        inUid: b.borrowActive.inUid,
        outName,
        inName,
        disabled: '撤回至空队列后可取消借页；点击施放后消耗本战次数',
      }
    }
    return {
      available: true,
      active: true,
      used: false,
      outIndex,
      inIndex,
      outUid: b.borrowActive.outUid,
      inUid: b.borrowActive.inUid,
      outName,
      inName,
    }
  }
  if (b.queue.length > 0 || b.lock > 0) {
    return { available: false, active: false, used: false, disabled: '仅可在排牌前借一页（请先撤回队列）' }
  }
  const len = b.book.length
  const w = width(b)
  if (len <= w) {
    return { available: false, active: false, used: false, disabled: '当前全书已在窗内，无可借书页' }
  }
  const outIndex = (len + b.pointer + w - 1) % len
  const inIndex = (len + b.pointer + w) % len
  if (outIndex === inIndex) {
    return { available: false, active: false, used: false, disabled: '当前无可借换书页' }
  }
  const outCard = b.book[outIndex]
  const inCard = b.book[inIndex]
  const isPageFrozen = (c: Card) =>
    b.frozenPageUid === c.uid ? isFrozenPageLocked(b) : Boolean(b.mods['frozenPage' + c.uid])
  const blockReason = (c: Card, role: string) =>
    b.anchors.includes(c.uid)
      ? `${role}「${c.name}」已锚定，不可借换`
      : b.mods['sleep' + c.uid]
        ? `${role}「${c.name}」休眠中，不可借换`
        : b.mods['dissolve' + c.uid]
          ? `${role}「${c.name}」已消融，不可借换`
          : isPageFrozen(c)
            ? `${role}「${c.name}」已冻结，不可借换`
            : undefined
  const blocked = blockReason(outCard, '窗末页') ?? blockReason(inCard, '紧邻窗外页')
  if (blocked) {
    return {
      available: false,
      active: false,
      used: false,
      outIndex,
      inIndex,
      outName: outCard.name,
      inName: inCard.name,
      disabled: blocked,
    }
  }
  const cur = hand(b)
  if (!cur.some((c) => c.uid === outCard.uid) || cur.some((c) => c.uid === inCard.uid)) {
    return {
      available: false,
      active: false,
      used: false,
      outIndex,
      inIndex,
      outName: outCard.name,
      inName: inCard.name,
      disabled: '目标页已在当前窗口内',
    }
  }
  return {
    available: true,
    active: false,
    used: false,
    outIndex,
    inIndex,
    outUid: outCard.uid,
    inUid: inCard.uid,
    outName: outCard.name,
    inName: inCard.name,
  }
}
export function toggleBorrowPage(b: Battle): boolean {
  const info = borrowSwapInfo(b)
  if (!info || !info.available) return false
  if (info.active) {
    delete b.borrowActive
    return true
  }
  b.borrowActive = { outUid: info.outUid!, inUid: info.inUid! }
  return true
}
export function rubbingInfo(b: Battle): RealmRubbingView | undefined {
  if (!b.rubbingElement) return undefined
  const el = b.rubbingElement
  const d = biomes.find((x) => x.element === el)!
  const charges = b.rubbingCharges ?? 0
  const maxCharges = b.rubbingMaxCharges ?? 2
  const active = Boolean(b.rubbingActive)
  const usedThisBattle = Boolean(b.rubbingUsed || b.echoSpent)
  let disabled: string | undefined
  if (usedThisBattle && !active) {
    disabled = '本战已触发过外域界页残响'
  } else if (active) {
    if (b.queue.length > 0 || b.lock > 0) {
      disabled = '撤回至空队列后可取消拓本；点击施放后消耗 1 次拓本'
    }
  } else if (charges <= 0) {
    disabled = '整局 2 次拓本已用尽（不自动补满）'
  } else if (b.queue.length > 0 || b.lock > 0) {
    disabled = '仅可在排牌前借用界页拓本（请先撤回队列）'
  }
  return {
    element: el,
    realmName: d.name,
    charges,
    maxCharges,
    active,
    usedThisBattle,
    resonanceText: resonance[el],
    lawText: law(d, b.level),
    disabled,
  }
}
export function toggleRealmRubbing(b: Battle): boolean {
  const info = rubbingInfo(b)
  if (!info || info.disabled) return false
  b.rubbingActive = !info.active
  if (
    !b.rubbingActive &&
    b.borrowActive &&
    b.frozenPageUid &&
    (b.borrowActive.outUid === b.frozenPageUid || b.borrowActive.inUid === b.frozenPageUid) &&
    isFrozenPageLocked(b)
  ) {
    delete b.borrowActive
  }
  return true
}
export function isBloodInkNextQuick(b: Battle): boolean {
  if (!b.bloodInk || b.bloodInkUsed) return false
  return !b.queue.some((q) => {
    if (q.derived) return false
    const c = q.spell ?? source(b, q.uid)
    return Boolean(c && defs[c.name].tier === '咒' && !fast(c))
  })
}
const val = (d: Record<string, number>, k: string) => d[k] ?? 0
const inc = (d: Record<string, number>, k: string, v: number) => {
  d[k] = val(d, k) + v
}
const stat = (e: Enemy, k: string) => val(e.status, k)
const mod = (b: Battle, k: string) => val(b.mods, k)
const clamp = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v))
const temp = (b: Battle, v: number) => {
  b.temperature = clamp(b.temperature + v, -10, 10)
}
const living = (b: Battle) => b.enemies.filter((e) => e.hp > 0)
const source = (b: Battle, uid: string) => b.book.find((c) => c.uid === uid)
export function costOf(b: Battle, c: Card) {
  const count = b.queue.filter((q) => q.uid === c.uid).length
  let cost = c.cost < 0 ? (c.name === '闪回术' ? b.maxMana : b.maxMana + 1) : c.cost
  if (c.name === '超频谐振阵' && b.field === c.name) return 0
  if (defs[c.name].tier === '咒')
    cost += Math.max(
      0,
      Math.floor(count / (1 + Number(c.name === '凝魔咒') + Number(b.field === '源魔永恒阵'))) -
        (c.mods['咒减费'] ?? 0),
    )
  const last = b.queue.at(-1),
    prev = last && source(b, last.uid)
  if (prev) cost -= Number(prev.name === '顺风步') + (prev.mods['减费'] ?? 0)
  if (b.field === '苍穹御风阵') cost--
  const opening = b.queue[0] && source(b, b.queue[0].uid)
  if (opening?.name === '等离子风暴' && ['火', '电', '风'].includes(mainElement(c))) cost--
  if (
    b.queue.some((q) => {
      const last = source(b, q.uid)
      if (!last || (last.mix.风 ?? 0) < 95) return false
      const window = hand(b)
      return window[(window.findIndex((x) => x.uid === q.uid) + 1) % window.length]?.uid === c.uid
    })
  )
    cost--

  if (b.queue.length && !count && (c.mix.风 ?? 0) >= 90) cost--
  const baseCost = Math.max(0, cost - mod(b, 'discount') - mod(b, 'discount' + c.uid))
  return baseCost + (b.frozenPageUid === c.uid && isFrozenPageLocked(b) ? 1 : 0)
}
function unavailableNonMana(b: Battle, c: Card): string | undefined {
  const tier = defs[c.name].tier
  if (
    defs[c.name].pool === 'law' &&
    (!c.charges || b.echoSpent || b.rubbingActive || b.queue.some((q) => defs[source(b, q.uid)!.name].pool === 'law'))
  )
    return b.rubbingActive ? '已预备界页拓本，本战不可同时排入真界页' : '界页已用'
  if (
    tier === '阵' &&
    (b.usedField || b.queue.some((q) => defs[source(b, q.uid)!.name].tier === '阵')) &&
    !(c.name === '超频谐振阵' && b.field === c.name && !b.queue.some((q) => q.uid === c.uid))
  )
    return '本场法阵已用'
  if (b.borrowedArrayUid && tier === '式' && b.queue.some((q) => q.uid === b.borrowedArrayUid))
    return '借阵手稿：开阵当回合不可使用【式】'
  if (
    b.borrowedArrayUid &&
    c.uid === b.borrowedArrayUid &&
    b.queue.some((q) => {
      const s = source(b, q.uid)
      return s && defs[s.name].tier === '式'
    })
  )
    return '借阵手稿：本回合已排入【式】，不可同回合开借阵'
  if (tier === '式' && b.queue.some((q) => defs[source(b, q.uid)!.name].tier === '式'))
    return '本回合仪式已用'
  if (tier === '术' && b.queue.some((q) => q.uid === c.uid)) return '本回合已用'
  if (c.name === '闪回术' && (b.mana < b.maxMana || !b.history.length)) return '需满魔力且有上回合记录'
  if (
    ['吞噬废页', '折光投影', '重力沉锚', '凝滞锚点'].includes(c.name) &&
    !hand(b).some(
      (x) => x.uid !== c.uid && (!['吞噬废页', '折光投影'].includes(c.name) || defs[x.name].tier !== '阵'),
    )
  )
    return '窗口中需要另一张可指定法术'
}
export function unavailable(b: Battle, c: Card): string | undefined {
  const nonMana = unavailableNonMana(b, c)
  if (nonMana) return nonMana
  if (costOf(b, c) > b.mana) return '差 ' + (costOf(b, c) - b.mana) + ' 魔力'
}
const INSTANT_SPELLS = [
  '快进咒',
  '回退咒',
  '瞬悟扩思',
  '燃页急催',
  '吹翻书页',
  '凝滞锚点',
  '吞噬废页',
  '重力沉锚',
  '过载电容',
  '熔断解锁',
]

function nextHoleId(b: Battle): string {
  b.holeSeq = (b.holeSeq ?? 0) + 1
  return 'h' + b.holeSeq
}

export function normalizeQueueSlots(b: Battle): QueueSlot[] {
  const raw = Array.isArray(b.queueSlots) ? b.queueSlots : []
  let maxSeq = b.holeSeq ?? 0
  const validRaw: QueueSlot[] = []
  const seenCardIdx = new Set<number>()
  let validCardCount = 0
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    if (item.kind === 'card') {
      if (
        Number.isInteger(item.qIndex) &&
        item.qIndex >= 0 &&
        item.qIndex < b.queue.length &&
        !seenCardIdx.has(item.qIndex)
      ) {
        seenCardIdx.add(item.qIndex)
        validCardCount++
        validRaw.push({ kind: 'card', qIndex: item.qIndex })
      }
    } else if (item.kind === 'hole') {
      const rawId = typeof item.id === 'string' ? item.id.trim() : ''
      const m = /^h(\d+)$/.exec(rawId)
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]))
      validRaw.push({ kind: 'hole', id: rawId })
    }
  }
  b.holeSeq = maxSeq
  const sourceSlots: QueueSlot[] =
    validCardCount === b.queue.length
      ? validRaw
      : b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
  const cleaned: QueueSlot[] = []
  const seenHoleIds = new Set<string>()
  let nextQ = 0
  for (const s of sourceSlots) {
    if (s.kind === 'card') {
      cleaned.push({ kind: 'card', qIndex: nextQ++ })
    } else if (nextQ >= b.lock) {
      const id = s.id && !seenHoleIds.has(s.id) ? s.id : nextHoleId(b)
      seenHoleIds.add(id)
      cleaned.push({ kind: 'hole', id })
    }
  }
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].kind === 'hole') {
    cleaned.pop()
  }
  b.queueSlots = cleaned
  const holes = cleaned.filter((s): s is { kind: 'hole'; id: string } => s.kind === 'hole')
  if (!holes.length) {
    delete b.activeHoleId
  } else if (!holes.some((h) => h.id === b.activeHoleId)) {
    b.activeHoleId = holes[0].id
  }
  return cleaned
}

export function holeCount(b: Battle): number {
  return normalizeQueueSlots(b).reduce((n, s) => n + (s.kind === 'hole' ? 1 : 0), 0)
}

export function hasHoles(b: Battle): boolean {
  return holeCount(b) > 0
}

export function compactHoles(b: Battle): number {
  const slots = normalizeQueueSlots(b)
  const count = slots.reduce((n, s) => n + (s.kind === 'hole' ? 1 : 0), 0)
  b.queueSlots = b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
  delete b.activeHoleId
  return count
}

type PlanSlot = { kind: 'card'; entry: Entry; isNew?: boolean } | { kind: 'hole'; id: string }

function repriceUnlockedPlan(
  b: Battle,
  unlockedPlan: PlanSlot[],
  cascade: boolean,
): { ok: boolean; error?: string; insertedSlot?: number } {
  const unlockedRefund = b.queue.slice(b.lock).reduce((sum, q) => sum + q.cost, 0)
  const sim = { ...b, queue: b.queue.slice(0, b.lock), mana: b.mana + unlockedRefund }
  const windowCards = hand(sim)
  const nextSlots: QueueSlot[] = Array.from({ length: b.lock }, (_, qIndex) => ({
    kind: 'card' as const,
    qIndex,
  }))
  const droppedNames: string[] = []
  let droppedMana = false
  let insertedSlot: number | undefined
  let localHoleSeq = b.holeSeq ?? 0
  const allocHoleId = () => {
    localHoleSeq += 1
    return 'h' + localHoleSeq
  }
  for (const item of unlockedPlan) {
    if (item.kind === 'hole') {
      nextSlots.push({ kind: 'hole', id: item.id })
      continue
    }
    const spell = windowCards.find((c) => c.uid === item.entry.uid)
    if (!spell) {
      if (!cascade || item.isNew) return { ok: false, error: '法术已不在当前窗口。' }
      droppedNames.push(source(b, item.entry.uid)?.name ?? '法术')
      nextSlots.push({ kind: 'hole', id: allocHoleId() })
      continue
    }
    const reason = unavailable(sim, spell)
    if (reason) {
      if (!cascade || item.isNew) return { ok: false, error: '调序后' + spell.name + ' ' + reason + '。' }
      if (reason.includes('魔力')) droppedMana = true
      droppedNames.push(spell.name)
      nextSlots.push({ kind: 'hole', id: allocHoleId() })
      continue
    }
    const cost = costOf(sim, spell)
    sim.mana -= cost
    const qIndex = sim.queue.length
    sim.queue.push({ ...item.entry, cost })
    const slotIdx = nextSlots.length
    nextSlots.push({ kind: 'card', qIndex })
    if (item.isNew) insertedSlot = slotIdx
  }
  b.holeSeq = localHoleSeq
  b.queue = sim.queue
  b.mana = sim.mana
  b.queueSlots = nextSlots
  normalizeQueueSlots(b)
  if (droppedNames.length) {
    b.queueNotice = (droppedMana ? '魔力不足，已一并退回「' : '条件变化，已一并退回「') + droppedNames.join('、') + '」'
  }
  return { ok: true, insertedSlot }
}

export interface InsertionPreview {
  cost: number
  totalDelta: number
  afterMana: number
  disabled?: string
}

export function previewInsertionAt(
  b: Battle,
  c: Card,
  targetSlotIdx: number,
  replaceHole: boolean,
): InsertionPreview {
  const slots = normalizeQueueSlots(b)
  const nonMana = unavailableNonMana(b, c)
  const safeSlot = Math.max(b.lock, Math.min(slots.length, targetSlotIdx))
  const unlockedSlots = slots.slice(b.lock)
  const relIdx = Math.max(0, Math.min(unlockedSlots.length, safeSlot - b.lock))
  const unlockedRefund = b.queue.slice(b.lock).reduce((sum, q) => sum + q.cost, 0)
  const totalBudget = b.mana + unlockedRefund

  if (!replaceHole && relIdx >= unlockedSlots.length) {
    const cost = costOf(b, c)
    const disabled = nonMana ?? (cost > b.mana ? '差 ' + (cost - b.mana) + ' 魔力' : undefined)
    return { cost, totalDelta: cost, afterMana: b.mana - cost, disabled }
  }

  const sim = { ...b, queue: b.queue.slice(0, b.lock), mana: totalBudget }
  const windowCards = hand(sim)
  const dummyEntry: Entry = {
    uid: c.uid,
    cost: 0,
    target: b.target,
    aux: '',
    other: b.mods.other,
    swap: [b.mods.swapA ?? 0, b.mods.swapB ?? 1],
  }
  const plan: PlanSlot[] = unlockedSlots.map((s) =>
    s.kind === 'hole' ? { kind: 'hole' as const, id: s.id } : { kind: 'card' as const, entry: b.queue[s.qIndex] },
  )
  if (replaceHole && plan[relIdx]?.kind === 'hole') {
    plan[relIdx] = { kind: 'card', entry: dummyEntry, isNew: true }
  } else {
    plan.splice(relIdx, 0, { kind: 'card', entry: dummyEntry, isNew: true })
  }

  // Ordinary hole fill: a later, unaffordable suffix must not veto the new spell.
  if (replaceHole && !INSTANT_SPELLS.includes(c.name) && !nonMana) {
    const probe = { ...b }
    const result = repriceUnlockedPlan(probe, plan, true)
    if (result.ok && result.insertedSlot !== undefined) {
      const s = probe.queueSlots?.[result.insertedSlot]
      if (s?.kind === 'card') {
        return { cost: probe.queue[s.qIndex].cost, totalDelta: b.mana - probe.mana, afterMana: probe.mana }
      }
    }
  }
  const isInstant = INSTANT_SPELLS.includes(c.name)
  const instantManaGain =
    c.name === '过载电容' ? 3 : c.name === '熔断解锁' ? mod(b, 'locked') + mod(b, 'pending') : 0

  let cardCost = costOf(b, c)
  let totalNewCost = 0
  let prefixNewCost = 0
  let structuralError: string | undefined
  let seenNew = false
  for (const item of plan) {
    if (item.kind === 'hole') continue
    const spell = item.isNew ? c : windowCards.find((x) => x.uid === item.entry.uid)
    if (!spell) {
      if (item.isNew) {
        structuralError = '法术已不在当前窗口'
        break
      }
      continue
    }
    if (!item.isNew) {
      const reason = unavailableNonMana(sim, spell)
      if (reason && !structuralError) structuralError = '插入后' + spell.name + ' ' + reason
    }
    const stepCost = costOf(sim, spell)
    if (item.isNew) {
      cardCost = stepCost
      seenNew = true
    }
    totalNewCost += stepCost
    if (!seenNew || item.isNew) prefixNewCost += stepCost
    sim.mana -= stepCost
    sim.queue.push({ ...item.entry, cost: stepCost })
  }

  let disabled = nonMana ?? structuralError
  if (!disabled) {
    if (isInstant) {
      if (prefixNewCost > totalBudget) {
        disabled = '差 ' + (prefixNewCost - totalBudget) + ' 魔力'
      } else if (totalNewCost > totalBudget + instantManaGain) {
        disabled = '差 ' + (totalNewCost - (totalBudget + instantManaGain)) + ' 魔力'
      }
    } else if (totalNewCost > totalBudget) {
      disabled = '差 ' + (totalNewCost - totalBudget) + ' 魔力'
    }
  }
  const effectiveAfter = isInstant ? totalBudget + instantManaGain - totalNewCost : totalBudget - totalNewCost
  const totalDelta = totalNewCost - unlockedRefund
  return {
    cost: cardCost,
    totalDelta,
    afterMana: effectiveAfter,
    disabled,
  }
}

function applyInstantSideEffects(b: Battle, c: Card, current: Card[], aux: string) {
  if (c.name === '快进咒' || c.name === '回退咒')
    b.pointer = (b.book.length * 3 + b.pointer + (c.name === '快进咒' ? 2 : -2)) % b.book.length
  if (c.name === '瞬悟扩思' || c.name === '燃页急催') b.windowExtra += 2
  if (c.name === '燃页急催') b.mods['sleep' + current[0].uid] = 1
  if (c.name === '吹翻书页') {
    b.windowExtra++
    if (b.queue.length >= 3) {
      const revealed = hand(b).find((page) => !current.includes(page))
      if (revealed) b.mods['discount' + revealed.uid] = 1
    }
  }
  if (c.name === '凝滞锚点' && aux) b.nextAnchors.push(aux)
  if (c.name === '重力沉锚' && aux) b.mods['sleep' + aux] = 1
  if (
    c.name === '吞噬废页' &&
    aux &&
    undissolvedPages(b).length > 1 &&
    defs[source(b, aux)!.name].tier !== '阵'
  )
    b.mods['dissolve' + aux] = 1
  if (c.name === '过载电容') b.mana += 3
  if (c.name === '熔断解锁') {
    const n = mod(b, 'locked') + mod(b, 'pending')
    b.mana += n
    b.mods.unlock = n
    b.mods.locked = 0
    b.mods.pending = 0
  }
}

export function enqueue(b: Battle, uid: string): boolean {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  const current = hand(b),
    c = current.find((v) => v.uid === uid)
  if (!c) return false
  const targetHoleIdx = b.activeHoleId
    ? slots.findIndex((s) => s.kind === 'hole' && s.id === b.activeHoleId)
    : slots.findIndex((s) => s.kind === 'hole')

  if (targetHoleIdx >= 0) {
    return enqueueIntoSlot(b, uid, targetHoleIdx, true)
  }

  if (unavailable(b, c)) return false
  const targets = current.filter(
    (x) => x.uid !== uid && (!['吞噬废页', '折光投影'].includes(c.name) || defs[x.name].tier !== '阵'),
  )
  const aux = targets.find((x) => x.uid === b.aux)?.uid ?? targets[0]?.uid ?? ''

  const cost = costOf(b, c)
  b.mana -= cost
  b.queue.push({
    uid,
    cost,
    target: b.target,
    aux,
    other: b.mods.other,
    swap: [b.mods.swapA ?? 0, b.mods.swapB ?? 1],
  })
  b.queueSlots = [...slots, { kind: 'card', qIndex: b.queue.length - 1 }]
  b.lastInsertedSlot = b.queueSlots.length - 1
  if (INSTANT_SPELLS.includes(c.name)) {
    b.lock = b.queue.length
    applyInstantSideEffects(b, c, current, aux)
    normalizeQueueSlots(b)
  }
  return true
}

function enqueueIntoSlot(b: Battle, uid: string, targetSlotIdx: number, replaceHole: boolean): boolean {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  const current = hand(b),
    c = current.find((v) => v.uid === uid)
  if (!c) return false
  const preview = previewInsertionAt(b, c, targetSlotIdx, replaceHole)
  if (preview.disabled) return false
  const targets = current.filter(
    (x) => x.uid !== uid && (!['吞噬废页', '折光投影'].includes(c.name) || defs[x.name].tier !== '阵'),
  )
  const aux = targets.find((x) => x.uid === b.aux)?.uid ?? targets[0]?.uid ?? ''
  const newEntry: Entry = {
    uid,
    cost: 0,
    target: b.target,
    aux,
    other: b.mods.other,
    swap: [b.mods.swapA ?? 0, b.mods.swapB ?? 1],
  }
  const safeSlot = Math.max(b.lock, Math.min(slots.length, targetSlotIdx))
  const unlockedSlots = slots.slice(b.lock)
  const relIdx = Math.max(0, Math.min(unlockedSlots.length, safeSlot - b.lock))

  if (INSTANT_SPELLS.includes(c.name)) {
    // Collapse any holes strictly preceding this instant card and lock up to insertedQIdx + 1.
    const beforeUnlocked: PlanSlot[] = []
    for (let i = 0; i < relIdx; i++) {
      const s = unlockedSlots[i]
      if (s.kind === 'card') beforeUnlocked.push({ kind: 'card', entry: b.queue[s.qIndex] })
    }
    const afterStart = replaceHole && unlockedSlots[relIdx]?.kind === 'hole' ? relIdx + 1 : relIdx
    const afterUnlocked: PlanSlot[] = unlockedSlots
      .slice(afterStart)
      .map((s) =>
        s.kind === 'hole' ? { kind: 'hole' as const, id: s.id } : { kind: 'card' as const, entry: b.queue[s.qIndex] },
      )
    const prefixRes = repriceUnlockedPlan(b, [...beforeUnlocked, { kind: 'card', entry: newEntry, isNew: true }], false)
    if (!prefixRes.ok) return false
    b.lock = b.queue.length
    b.lastInsertedSlot = b.lock - 1
    applyInstantSideEffects(b, c, current, aux)
    if (afterUnlocked.length) {
      repriceUnlockedPlan(b, afterUnlocked, true)
    } else {
      normalizeQueueSlots(b)
    }
    return true
  }

  const plan: PlanSlot[] = unlockedSlots.map((s) =>
    s.kind === 'hole' ? { kind: 'hole' as const, id: s.id } : { kind: 'card' as const, entry: b.queue[s.qIndex] },
  )
  if (replaceHole && plan[relIdx]?.kind === 'hole') {
    plan[relIdx] = { kind: 'card', entry: newEntry, isNew: true }
  } else {
    plan.splice(relIdx, 0, { kind: 'card', entry: newEntry, isNew: true })
  }
  const res = repriceUnlockedPlan(b, plan, replaceHole)
  if (!res.ok) return false
  b.lastInsertedSlot = res.insertedSlot
  return true
}

export function enqueueAtSlot(b: Battle, uid: string, targetSlotIdx: number): boolean {
  const slots = normalizeQueueSlots(b)
  if (targetSlotIdx >= 0 && targetSlotIdx < slots.length && slots[targetSlotIdx].kind === 'hole') {
    return enqueueIntoSlot(b, uid, targetSlotIdx, true)
  }
  return enqueueIntoSlot(b, uid, targetSlotIdx, false)
}

export function selectHoleAtSlot(b: Battle, slotIdx: number): boolean {
  const slots = normalizeQueueSlots(b)
  const slot = slots[slotIdx]
  if (!slot || slot.kind !== 'hole') return false
  b.activeHoleId = slot.id
  return true
}

export function removeHoleAtSlot(b: Battle, slotIdx: number): boolean {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  const slot = slots[slotIdx]
  if (!slot || slot.kind !== 'hole') return false
  slots.splice(slotIdx, 1)
  b.queueSlots = slots
  normalizeQueueSlots(b)
  return true
}

export function removeAtSlot(b: Battle, slotIdx: number): { ok: boolean; reason?: string } {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  const slot = slots[slotIdx]
  if (!slot) return { ok: false, reason: '未找到该队列槽位。' }
  if (slot.kind === 'hole') {
    return { ok: removeHoleAtSlot(b, slotIdx) }
  }
  if (slot.qIndex < b.lock) {
    return { ok: false, reason: '已生效锁定，无法撤回' }
  }
  const hasLaterCard = slots.slice(slotIdx + 1).some((s) => s.kind === 'card')
  const unlockedSlots = slots.slice(b.lock)
  const relIdx = slotIdx - b.lock
  const plan: PlanSlot[] = []
  let createdHoleId: string | undefined
  for (let i = 0; i < unlockedSlots.length; i++) {
    const s = unlockedSlots[i]
    if (i === relIdx) {
      if (hasLaterCard) {
        createdHoleId = nextHoleId(b)
        plan.push({ kind: 'hole', id: createdHoleId })
      }
      continue
    }
    plan.push(s.kind === 'hole' ? { kind: 'hole', id: s.id } : { kind: 'card', entry: b.queue[s.qIndex] })
  }
  const res = repriceUnlockedPlan(b, plan, true)
  if (!res.ok) return { ok: false, reason: res.error }
  if (createdHoleId && b.queueSlots?.some((s) => s.kind === 'hole' && s.id === createdHoleId)) {
    b.activeHoleId = createdHoleId
  }
  return { ok: true }
}

export function undo(b: Battle) {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  if (b.queue.length > b.lock) {
    b.mana += b.queue.pop()!.cost
    for (let i = slots.length - 1; i >= 0; i--) {
      if (slots[i].kind === 'card') {
        slots.splice(i, 1)
        break
      }
    }
    b.queueSlots = slots
  }
  normalizeQueueSlots(b)
}

export function clearUnlocked(b: Battle) {
  delete b.queueNotice
  while (b.queue.length > b.lock) {
    b.mana += b.queue.pop()!.cost
  }
  b.queueSlots = b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
  delete b.activeHoleId
  normalizeQueueSlots(b)
}

// A locked prefix already paid for its immediate effects. Only reprice the
// movable suffix. Each planned cast carries its own targets and intent pair.
export function reorderQueue(b: Battle, from: number, to: number): string | undefined {
  delete b.queueNotice
  if (!Number.isInteger(from) || !Number.isInteger(to) || !b.queue[from] || !b.queue[to])
    return '请选择队列中的两张牌。'
  if (from < b.lock || to < b.lock) return '已锁定的法术不能移动或插队。'
  if (from === to) return
  const order = b.queue.slice(b.lock)
  order.splice(to - b.lock, 0, order.splice(from - b.lock, 1)[0])
  const plan = { ...b, queue: b.queue.slice(0, b.lock), mana: b.mana + order.reduce((sum, q) => sum + q.cost, 0) }
  const window = hand(plan)
  for (const entry of order) {
    const spell = window.find((c) => c.uid === entry.uid)
    if (!spell) return '法术已不在当前窗口。'
    const reason = unavailable(plan, spell)
    if (reason) return '调序后' + spell.name + ' ' + reason + '。'
    const cost = costOf(plan, spell)
    plan.mana -= cost
    plan.queue.push({ ...entry, cost })
  }
  b.queue = plan.queue
  b.mana = plan.mana
  normalizeQueueSlots(b)
}

export function reorderSlot(b: Battle, fromSlot: number, toSlot: number): string | undefined {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  if (!Number.isInteger(fromSlot) || !Number.isInteger(toSlot) || !slots[fromSlot] || !slots[toSlot])
    return '请选择队列中的两张牌。'
  const src = slots[fromSlot]
  const dst = slots[toSlot]
  if (src.kind !== 'card') return '空位无法拖动。'
  if (src.qIndex < b.lock || (dst.kind === 'card' && dst.qIndex < b.lock) || toSlot < b.lock)
    return '已锁定的法术不能移动或插队。'
  if (fromSlot === toSlot) return
  if (!hasHoles(b)) {
    return reorderQueue(b, src.qIndex, dst.kind === 'card' ? dst.qIndex : toSlot)
  }
  const unlockedSlots = slots.slice(b.lock)
  const relFrom = fromSlot - b.lock
  const relTo = toSlot - b.lock
  const plan: PlanSlot[] = unlockedSlots.map((s) =>
    s.kind === 'hole' ? { kind: 'hole' as const, id: s.id } : { kind: 'card' as const, entry: b.queue[s.qIndex] },
  )
  const moved = plan[relFrom]
  if (dst.kind === 'hole') {
    // Moving a queued card into a hole fills the hole and collapses the card's old slot directly.
    plan[relTo] = { ...moved, isNew: true } as PlanSlot
    plan.splice(relFrom, 1)
    const res = repriceUnlockedPlan(b, plan, false)
    return res.ok ? undefined : res.error
  }
  plan.splice(relFrom, 1)
  plan.splice(relTo, 0, moved)
  const res = repriceUnlockedPlan(b, plan, false)
  return res.ok ? undefined : res.error
}

export function swapSlots(b: Battle, slotA: number, slotB: number): string | undefined {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  if (!Number.isInteger(slotA) || !Number.isInteger(slotB) || !slots[slotA] || !slots[slotB])
    return '请选择队列中的两张牌。'
  const a = slots[slotA]
  const z = slots[slotB]
  if (a.kind !== 'card' || z.kind !== 'card') return '请选择队列中的两张牌。'
  if (a.qIndex < b.lock || z.qIndex < b.lock) return '已锁定的法术不能移动或插队。'
  if (slotA === slotB) return
  const unlockedSlots = slots.slice(b.lock)
  const relA = slotA - b.lock
  const relB = slotB - b.lock
  const plan: PlanSlot[] = unlockedSlots.map((s) =>
    s.kind === 'hole' ? { kind: 'hole' as const, id: s.id } : { kind: 'card' as const, entry: b.queue[s.qIndex] },
  )
  const tmp = plan[relA]
  plan[relA] = plan[relB]
  plan[relB] = tmp
  const res = repriceUnlockedPlan(b, plan, false)
  return res.ok ? undefined : res.error
}

export function insertSlotAtGap(b: Battle, fromSlot: number, gap: number): string | undefined {
  delete b.queueNotice
  const slots = normalizeQueueSlots(b)
  if (!Number.isInteger(fromSlot) || !Number.isInteger(gap) || !slots[fromSlot] || gap < 0 || gap > slots.length)
    return '请选择队列中的有效位置。'
  const src = slots[fromSlot]
  if (src.kind !== 'card') return '空位无法拖动。'
  if (src.qIndex < b.lock || gap < b.lock) return '已锁定的法术不能移动或插队。'
  const destIdx = gap > fromSlot ? gap - 1 : gap
  if (destIdx === fromSlot) return
  const unlockedSlots = slots.slice(b.lock)
  const relFrom = fromSlot - b.lock
  const relDest = Math.max(0, Math.min(unlockedSlots.length - 1, destIdx - b.lock))
  const plan: PlanSlot[] = unlockedSlots.map((s) =>
    s.kind === 'hole' ? { kind: 'hole' as const, id: s.id } : { kind: 'card' as const, entry: b.queue[s.qIndex] },
  )
  const [moved] = plan.splice(relFrom, 1)
  plan.splice(relDest, 0, moved)
  const res = repriceUnlockedPlan(b, plan, false)
  return res.ok ? undefined : res.error
}
export function incoming(
  b: Pick<Battle, 'hp' | 'block' | 'shield'> & { shieldBroken?: boolean },
  d: number,
  pierce = false,
  selfCost = false,
  blockShred = 1,
) {
  if (!pierce && b.block > 0 && d > 0) {
    if (blockShred === 2) {
      const usedBlock = Math.min(b.block, d * 2)
      b.block -= usedBlock
      d = Math.max(0, d - Math.ceil(usedBlock / 2))
    } else {
      const n = Math.min(b.block, d)
      b.block -= n
      d -= n
    }
  }
  if (d <= 0) return
  if (b.shield > 0) {
    if (d >= b.shield) {
      b.hp = Math.max(0, b.hp - 1)
      if (!selfCost) b.shieldBroken = true
    }
    b.shield = Math.max(0, b.shield - d)
  } else b.hp = Math.max(0, b.hp - d)
}
function hit(e: Enemy, d: number, pierce = false, popups?: StepPopup[], targetIndex?: number): boolean {
  if (d > 0 && stat(e, '镜面')) {
    e.status['镜面'] = 0
    if (popups && targetIndex !== undefined) {
      popups.push({ targetSide: 'enemy', targetIndex, kind: 'parry', element: '光', text: '光镜吞伤' })
    }
    return false
  }
  const old = e.block
  if (!pierce) {
    const n = Math.min(e.block, d)
    e.block -= n
    d -= n
  }
  if (old > 0 && !e.block && stat(e, '易碎')) d += 4
  e.hp = Math.max(0, e.hp - Math.max(0, d))
  return true
}
const traitText: Record<NonNullable<Intent['trait']>, string> = {
  windup: '蓄势，下一张意图推迟一拍',
  heat: '升温2',
  cold: '降温2',
  oil: '涂油',
  ignite: '遇油+5',
  turn: '翻书1格',
  debt: '下轮−1魔',
  hit_debt: '穿透格挡命中（扣魔盾或生命）时下轮−1魔',
  shatter: '先碎3挡',
  ram_shred: '双倍削挡（每 2 格挡抵 1 伤，奇数格挡向上多抵 1 伤；余伤按原攻扣盾或生命）',
  bash: '附加自身挡≤6',
  pierce: '穿挡',
  mirror: '吞下首段伤害',
  white_hot: '温≥+5 亮白热（+4 伤且穿挡，仍吃魔盾）',
  shed: '卸除自身格挡，露出破绽',
  block_tax: '降低你下轮首张产挡牌格挡',
  shell_slam: '附加自身剩余格挡',
  axe_light: '首斧正伤害若全部被格挡吸收，立即取消第二斧并露出破势',
  axe_heavy: '重斧斩击；若首斧被完全格挡则立刻取消',
  mag_storm: '过载磁暴：本轮破除其绝缘盾或将磁暴取消、推迟、移入下轮，立即触发反噬自损',
  frost_empowered: '若冻页尚未解冻则本次攻击额外强化',
  drum_rally: '鼓舞同伴获得力量，战鼓倒下时收回这部分力量',
  solo_charge: '独自在场时同步为自身充能 50%，蓄满 100% 立即停机',
}
export const reactions: Record<string, string> = {
  火焰小鬼: '温度达 +5，火攻变双段',
  灰烬盾卫: '有同伴时每轮代承同伴首次单体直伤（火炸不代承）；单怪时首击自护',
  炙油甲虫: '火伤击杀时引爆其余存活敌人，不受盾卫代承',
  霜晶幼灵: '场温 ≤ −2 时，每轮首次行动为血比最低的存活同伴（单怪为自身）额外覆挡',
  冻土重盾兵: '回合末保留一半格挡；受到火系直伤时先将格挡融为 0 再结算伤害',
  裂冰猎手: '出手瞬时你无格挡则每段 +3 伤',
  电弧飞蛾: '攻击穿透格挡命中（扣魔盾或生命）时，使你下回合 −1 魔力；完全格挡或反制则不锁魔',
  铜缆哨兵: '缠绕蓄电后至铜拳重击前，累计受到足量实伤即可直接打断铜拳重击',
  磁暴导体: '有同伴时吸收同伴所受麻痹转为自身导电蓄能，蓄满 100% 立即停机取消下一动；独自在场时改为每次辅助自充 50%',
  活体魔典: '全有阶法术（全可反制），每轮存活增幅有上限',
  禁咒司书: '本轮每结算 1 道【咒】使下一击 +2 并消耗（可用【术】绕过）',
  星象仪偶: '当轮未失血则强化下轮首击（格挡全吃伤害不断校准）',
  铁拳斗奴: '本轮未失血时攻击 +4；受到任意生命伤害即破除（格挡全吃不破）',
  破城槌兵: '攻击以 2 倍速度消耗你的格挡（每 2 点格挡抵 1 伤，奇数格挡向上多抵 1 伤），余伤按原攻击力扣魔盾或生命',
  战鼓激励者: '战吼赋予同伴力量；倒下时仅收回自身所加的鼓舞力量，不清除其他来源力量',
  疾风隼妖: '仅开战第 1 回合首个动作先制出手（抢在你的首张普通法术前，快速牌仍保先手）；第 2 回合起恢复常规拍序',
  气旋行者: '你每回合第 4 张手动施放的法术结算后，立刻插拍追加 1 次追风轻击（衍生牌与界页不计，每轮限 1 次）',
  云翼射手: '有非射手前排同伴存活时，免疫单体直接伤害（群攻与间接伤有效）；前排倒下当拍立刻解除',
  陨铁重甲兽: '首次失血后缩壳举甲，下拍按剩余格挡反砸（全挡不缩，致死不补）',
  遗迹石像: '正格挡被击破归零时，推迟其下一动 1 拍',
  浮石术士: '重力压制仅降低你下一轮第一张产挡牌的格挡',
  镜面斥候: '开战自带光镜，且会周期铺设镜面；光镜按段吞下第一段正伤害（多段牌仅吞首段）',
  棱镜卫士: '出手瞬时若带有炫目或虚弱，穿挡攻击失去穿挡效果（可被格挡吸收）',
  圣咏祭司: '治疗血比最低的存活友军（血比持平按阵位序号优先，无友军时治疗自身）',
  酸蚀史莱姆: '生命首次严格低于半血时触发一次应急回血（每战限 1 次，可被禁疗拦截）',
  瘟疫壳虫: '每张单体直伤牌对其生效时仅抽取 1 次魔盾（最多 2 点，最低保留 1 点魔盾，不会抽破魔盾）',
  腐液喷吐者: '击杀时临死喷酸反噬 5 伤（先扣格挡再扣魔盾/生命；若反噬致死则先判负）',
  双生镜使: '左右双体协同作战；任一面归零即化残镜立刻停手，若另一面活至回合末（先结持续伤），残镜将于下轮初以半血向上取整复生（每面最多 2 次，不继承旧意图与异常状态）。',
  辉镜使: '双生镜使攻面：归零即化残镜停手；若棱镜使活至轮末（先结持续伤），下轮初以半血向上取整复生（最多 2 次，清空异常与旧意图）。同轮击碎双镜直接取胜。',
  棱镜使: '双生镜使护面：归零即化残镜停手；若辉镜使活至轮末（先结持续伤），下轮初以半血向上取整复生（最多 2 次，清空异常与旧意图）。同轮击碎双镜直接取胜。',
  剧毒母泥: '首次生命严格低于半血时亮起分裂预警（正好 50% 不裂）；若本轮未击杀（先结轮末持续伤），回合末母体退场并将余血向上/向下平分分裂为两只不可再裂的子泥（余 1 血只生 1 只），下轮初行动。',
  蚀盾子泥: '剧毒母泥分裂出的守盾子泥，不可再分裂。',
  酸吐子泥: '剧毒母泥分裂出的喷吐子泥，不可再分裂。',
  熔核锻造者: '炉温达到 +5 时亮起白热穿挡锤；你主动将场温从 +5 或更高降至 +5 以下时熄火，取消她下一记白热锤（每轮限 1 次，热冲击清零也算主动降温；回合末自然冷却不算）。',
  裂页抄写员: '首轮空白；记录上轮玩家首张手动施放的牌名与阶位，下轮按阶位化为固定可反制墨弹（跳过、界页、拓本与衍生牌不入样，空过整轮清墨）。',
  铜石守卫: '沉睡时法术窗口缩窄 1 张（最少保留 2 张，原本 1 张不反增），每轮留 1 拍卸甲；累计失血达到最大生命的 25% 当拍破壳苏醒，下轮恢复窗口并切换重锤表。',
  双斧狂战士: '轻斧与重斧双拍夹击；首斧的正伤害若全部被格挡吃下，立即取消第二斧并在本轮露出破势（所受直伤提高 40%）。',
  风暴长姊: '本轮首次攻击穿透你的格挡（扣到魔盾或生命）时，她下一未结算动作抢拍到你下一张普通蓝牌前出手（每轮限 1 次；快速牌仍保先手）。',
  超频线圈魔像: '偶数轮亮起绝缘护盾与多段过载磁暴；本轮内将绝缘盾从正击破归零，或将磁暴本身取消、推迟、移入下轮，都会触发磁暴反噬自损并取消磁暴（每轮限 1 次）。',
  冰骸编织者: '每轮初按书页编号冻结自然窗末页；首次施放该页 +1 费或主动升温即可解冻，并推迟她下一动 1 拍（每轮限 1 次）；未解冻则会强化她下一记冰攻。',
}
const isSpellIntent = (i: Intent) => i.tier !== undefined && i.tier !== '物理'
export function intentText(i: Intent, e: Enemy) {
  return (
    i.name +
    ' ' +
    (i.value + (i.kind === 'attack' ? e.power : 0)) +
    (i.hits && i.hits > 1 ? '×' + i.hits : '') +
    (i.ally ? ' · 援护' : '') +
    (i.trait ? ' · ' + traitText[i.trait] : '') +
    (isSpellIntent(i) ? ' · ' + (i.element ? i.element + '·' : '') + i.tier : ' · 物理')
  )
}
type Spell = {
  d?: number
  block?: number
  shield?: number
  hits?: number
  all?: boolean
  burn?: number
  ice?: number
  volt?: number
  temp?: number
  corrode?: number
  moment?: number
  inside?: number
  glare?: number
  over?: number
  potential?: number
  pierce?: boolean
}
const spells: Record<string, Spell> = {
  微风刃: { d: 3 },
  电火花: { d: 4, volt: 15 },
  陨铁压石: { d: 16 },
  炽刃: { d: 6, temp: 1 },
  火焰箭: { d: 4, temp: 1 },
  引火种: { d: 2, burn: 2, temp: 1 },
  炎幕蒸腾: { block: 4 },
  烈焰封锁: { d: 7, temp: 1 },
  火球: { d: 11, temp: 2 },
  天火印记: { d: 4, burn: 3 },
  燃烬仪式: { all: true, d: 7, burn: 3 },
  寒冰锥: { d: 5, ice: 15, temp: -1 },
  霜雾护壁: { all: true, block: 6, ice: 15, temp: -1 },
  凝滞锚点: { block: 5, temp: -1 },
  极寒凝视: { d: 4, ice: 30, temp: -2 },
  暴风雪幕: { all: true, d: 6, ice: 20, temp: -2 },
  冰刃蓄凝: { block: 7, ice: 20 },
  脆化深寒: { d: 5, hits: 2, temp: -1 },
  冰封仪式: { block: 9, ice: 35, temp: -3 },
  闪电箭: { d: 6, volt: 25 },
  偏转磁场: { block: 3 },
  跃迁线圈: { d: 3, volt: 20 },
  过载雷矛: { d: 12, volt: 30, over: 1 },
  链式电弧: { d: 4, volt: 20 },
  过载电容: { volt: 20, over: 2 },
  电能涌动: { volt: 40 },
  高压雷暴: { all: true, d: 13, volt: 60, over: 2 },
  源魔弹: { d: 2, shield: 1 },
  凝魔咒: { d: 3 },
  魔力护盾: { shield: 4 },
  快进咒: { shield: 2 },
  回退咒: { shield: 2 },
  法术反制: { shield: 3 },
  奥能震荡波: { d: 4, all: true },
  冲量拳: { d: 2, moment: 1 },
  斥力壁垒: { block: 7, moment: 1 },
  强行突进: { d: 5, moment: 1 },
  暗劲透体: { d: 5, inside: 4 },
  破盾冲撞: { d: 9, moment: 1 },
  贯通重拳: { d: 11, inside: 2 },
  连环震击: { d: 5, hits: 3, block: 3 },
  崩山一击: { d: 28, inside: 5, block: 10 },
  光矢: { d: 2 },
  炫目闪光: { d: 3, glare: 1 },
  幻光迷惑: { glare: 1 },
  折射光束: { d: 9, pierce: true },
  散射光瀑: { all: true, d: 5, glare: 1, pierce: true },
  棱镜连射: { d: 6, hits: 2, glare: 1, pierce: true },
  引力牵引: { d: 3, potential: 2 },
  重力压制: { d: 3 },
  重力沉锚: { block: 4 },
  厚重壁垒: { block: 6 },
  引力塌陷: { all: true, d: 4, potential: 2 },
  黑洞坠击: { d: 9, potential: 3 },
  星辰碾压: { d: 26, all: true, potential: 5 },
  风刃: { d: 2 },
  顺风步: { block: 5 },
  驱散狂风: { d: 7 },
  龙卷风墙: { all: true, d: 6, block: 5 },
  烈风连斩: { d: 4, hits: 3 },
  风神之怒: { all: true, d: 5, hits: 2 },
  酸液滴: { d: 1, corrode: 2 },
  蚀甲箭: { d: 4, corrode: 2 },
  腐血凝壳: { block: 3, corrode: 1 },
  吞噬废页: { block: 4, corrode: 3 },
  溶甲喷雾: { d: 5 },
  蚀骨蔓延: { d: 4, corrode: 3 },
  瘟疫酸雾: { all: true, d: 4, corrode: 2 },
  剧蚀爆发: { d: 4, hits: 2, corrode: 4 },
  穿魂咒: { d: 8, pierce: true },
  二重唱: { d: 3, hits: 2 },
  蔓延: { d: 3 },
  瞬光引: { d: 4 },
  回响律: { d: 9 },
  扩域环: { all: true, d: 6 },
  聚能核: { d: 18, over: 2 },
  回溯印: { d: 10, shield: 3 },
  热冲击: { d: 11 },
  超导寒流: { d: 7, volt: 25 },
  等离子弧: { d: 11 },
  聚光射线: { d: 9, pierce: true, burn: 2, temp: 1 },
  熔岩陨星: { d: 10, potential: 3 },
  坍缩重锤: { d: 11 },
  折射光幕: { shield: 2 },
  爆燃飓风: { d: 8, temp: 2 },
  酸雾风暴: { d: 3, hits: 4, corrode: 3 },
  炽腐火毒: { d: 6, temp: 1 },
  冻蚀霜毒: { block: 5, temp: -2 },
  电磁脉冲: { all: true, d: 6, volt: 45, glare: 1, pierce: true },
  压蚀坍塌: { d: 4, potential: 2, corrode: 2 },
}
export function printedPower(c: Card, key: '直伤' | '格挡' | '护盾') {
  const field = key === '直伤' ? 'd' : key === '格挡' ? 'block' : 'shield'
  return Math.max(0, (spells[c.name]?.[field] ?? 0) + (c.mods[key] ?? 0))
}
export function spellTraits(name: string) {
  const s = spells[name]
  return {
    damage: s?.d ?? 0,
    block: s?.block ?? 0,
    all: Boolean(s?.all),
    pierce: Boolean(s?.pierce),
    offensiveDebuff: Boolean(
      s && (s.burn || s.ice || s.volt || s.corrode || s.inside || s.glare),
    ),
  }
}
type CastContext = { beat: number; idx: number; tail: boolean; aux: string; echo: boolean }
type QueueEvent = (kind: BeatQueueEffect['kind'], enemy: Enemy, element: Element | undefined, intent?: Intent, other?: Intent) => void
const effectLabels: Record<BeatQueueEffect['kind'], string> = {
  delay: '推迟',
  defer: '移入下轮',
  freeze: '冻结',
  ice_seal: '冰封',
  cancel: '反制',
  quench: '熄火',
  parry_break: '挡一破二',
  backlash: '磁暴反噬',
  shutdown: '满载停机',
  snatch: '漏挡抢拍',
  preempt: '首动先制',
  thaw_delay: '解冻迟拍',
  swap: '换序',
  short_circuit: '短路',
}
function reclaimDrummerPower(b: Battle, deadFoe: Enemy) {
  if (deadFoe.name !== '战鼓激励者') return
  for (const x of living(b)) {
    const granted = stat(x, '鼓舞力量')
    if (granted > 0) {
      x.power = Math.max(0, x.power - granted)
      x.status['鼓舞力量'] = 0
    }
  }
}
function thawFrozenPage(b: Battle, emit?: QueueEvent, popups?: StepPopup[]) {
  if (!b.frozenPageUid || b.frozenPageThawed) return
  b.frozenPageThawed = true
  delete b.mods['frozenPage' + b.frozenPageUid]
  for (const w of living(b)) {
    if (!w.formal || w.eliteKind !== 'weaver' || stat(w, '本轮已解冻推迟')) continue
    w.status['本轮已解冻推迟'] = 1
    if (w.intents.length) {
      emit?.('thaw_delay', w, '火', w.intents[0])
      inc(w.status, '推迟', 1)
      w.status['曾延迟'] = 1
      popups?.push({
        targetSide: 'enemy',
        targetIndex: b.enemies.indexOf(w),
        kind: 'counter',
        element: '火',
        text: '解冻迟拍',
      })
    }
  }
}
function triggerCoilBacklash(
  b: Battle,
  e: Enemy,
  emit?: QueueEvent,
  popups?: StepPopup[],
  disruptedIntent?: Intent,
  reportLoss?: (foe: Enemy, lost: number) => void,
) {
  if (!e.formal || e.eliteKind !== 'coil' || e.hp <= 0 || stat(e, '本轮已反噬')) return false
  const stormIdx = e.intents.findIndex((m) => m.trait === 'mag_storm')
  const hasDeferredStorm = Boolean(e.deferred?.some((m) => m.trait === 'mag_storm'))
  const targetStorm =
    disruptedIntent?.trait === 'mag_storm'
      ? disruptedIntent
      : stormIdx >= 0
        ? e.intents[stormIdx]
        : e.deferred?.find((m) => m.trait === 'mag_storm')
  if (!targetStorm) return false
  e.status['本轮已反噬'] = 1
  e.status['绝缘盾'] = 0
  emit?.('backlash', e, '电', targetStorm)
  if (stormIdx >= 0) e.intents.splice(stormIdx, 1)
  if (hasDeferredStorm && e.deferred) {
    e.deferred = e.deferred.filter((m) => m.trait !== 'mag_storm')
  }
  const selfDmg = coilBacklashDamage(b.level)
  const hpBefore = e.hp
  hit(e, selfDmg, true)
  const lost = hpBefore - e.hp
  if (lost > 0) {
    if (reportLoss) reportLoss(e, lost)
    else onEnemyHpLoss(b, e, lost, popups)
  }
  popups?.push({
    targetSide: 'enemy',
    targetIndex: b.enemies.indexOf(e),
    kind: 'counter',
    element: '电',
    amount: selfDmg,
    text: '磁暴反噬 −' + selfDmg,
  })
  return true
}
function triggerConductorShutdown(b: Battle, c: Enemy, emit?: QueueEvent, popups?: StepPopup[]) {
  if (!c.formal || c.name !== '磁暴导体' || c.hp <= 0 || stat(c, '已停机')) return
  c.status['导电蓄能'] = 0
  c.status['已停机'] = 1
  if (c.intents.length) {
    emit?.('shutdown', c, '电', c.intents[0])
    c.intents.shift()
  } else {
    c.status['短路'] = 1
  }
  popups?.push({
    targetSide: 'enemy',
    targetIndex: b.enemies.indexOf(c),
    kind: 'counter',
    element: '电',
    text: '蓄能满载·停机',
  })
}
function routeParalyze(b: Battle, foe: Enemy, amount: number, emit?: QueueEvent, popups?: StepPopup[]): boolean {
  if (amount <= 0) return false
  const absorber =
    living(b).find((x) => x.formal && x.name === '磁暴导体' && x !== foe && !stat(x, '已停机')) ??
    (foe.formal && foe.name === '磁暴导体' && !stat(foe, '已停机') ? foe : undefined)
  if (!absorber) return false
  inc(absorber.status, '导电蓄能', amount)
  popups?.push({
    targetSide: 'enemy',
    targetIndex: b.enemies.indexOf(absorber),
    kind: 'status',
    element: '电',
    amount,
    text: (absorber === foe ? '导电蓄能 +' : '吸麻蓄能 +') + amount + '%',
  })
  if (stat(absorber, '导电蓄能') >= 100) {
    triggerConductorShutdown(b, absorber, emit, popups)
  }
  return true
}
function onEnemyDeath(b: Battle, deadFoe: Enemy, popups?: StepPopup[]) {
  if (deadFoe.hp > 0 || stat(deadFoe, '已结亡语')) return
  deadFoe.status['已结亡语'] = 1
  reclaimDrummerPower(b, deadFoe)
  if (deadFoe.name === '腐液喷吐者') {
    incoming(b, 5)
    popups?.push({
      targetSide: 'player',
      kind: 'counter',
      element: '蚀',
      amount: 5,
      text: '临死喷酸 5',
    })
  }
  if (deadFoe.formal && deadFoe.eliteKind === 'twins') {
    if (
      stat(deadFoe, '剩余复生') > 0 &&
      b.enemies.some((x) => x !== deadFoe && x.formal && x.eliteKind === 'twins' && x.hp > 0)
    ) {
      deadFoe.status['残镜'] = 1
      popups?.push({
        targetSide: 'enemy',
        targetIndex: b.enemies.indexOf(deadFoe),
        kind: 'status',
        element: '光',
        text: '化为残镜',
      })
    } else {
      for (const x of b.enemies) {
        if (x.formal && x.eliteKind === 'twins') x.status['残镜'] = 0
      }
    }
  }
  if (mod(b, 'plague')) {
    const next = living(b)[0]
    if (next) inc(next.status, '侵蚀', stat(deadFoe, '侵蚀'))
  }
}
function onEnemyHpLoss(b: Battle, foe: Enemy, lost: number, popups?: StepPopup[], wakeRound = b.round) {
  if (lost <= 0) return
  inc(foe.status, '本轮失血', lost)
  if (stat(foe, '蓄电')) inc(foe.status, '蓄电伤害', lost)
  if (foe.formal && foe.name === '酸蚀史莱姆' && !stat(foe, '已应急回血') && foe.hp > 0 && foe.hp < foe.maxHp / 2) {
    foe.status['已应急回血'] = 1
    const healAmt = acidSlimeEmergencyHeal(b.level)
    const fIdx = b.enemies.indexOf(foe)
    if (stat(foe, '禁疗')) {
      popups?.push({
        targetSide: 'enemy',
        targetIndex: fIdx,
        kind: 'blocked_heal',
        element: '蚀',
        amount: Math.min(healAmt, foe.maxHp - foe.hp),
        text: '禁疗·应急回血被封',
      })
    } else {
      const gained = Math.min(healAmt, foe.maxHp - foe.hp)
      foe.hp += gained
      if (gained > 0) {
        popups?.push({
          targetSide: 'enemy',
          targetIndex: fIdx,
          kind: 'heal',
          element: '蚀',
          amount: gained,
          text: '应急回血 +' + gained,
        })
      }
    }
  }
  if (foe.name === '陨铁重甲兽' && !stat(foe, '蜷缩过') && foe.hp > 0) {
    const gain = foe.formal ? 5 + 3 * b.level : 3 + 3 * b.level
    foe.block += gain
    foe.status['蜷缩过'] = 1
    popups?.push({
      targetSide: 'enemy',
      targetIndex: b.enemies.indexOf(foe),
      kind: 'block',
      element: '重',
      amount: gain,
      text: '缩壳举甲 +' + gain,
    })
  }
  if (foe.formal && foe.eliteKind === 'sentinel') {
    inc(foe.status, '累计失血', lost)
    const th = foe.wakeThreshold ?? Math.ceil(foe.maxHp * 0.25)
    if (foe.hp > 0 && stat(foe, '沉睡') > 0 && stat(foe, '累计失血') >= th) {
      foe.status['沉睡'] = 0
      foe.status['苏醒'] = 1
      foe.status['苏醒轮'] = wakeRound
      foe.block = 0
      foe.script = sentinelAwakePattern(b.level)
      popups?.push({
        targetSide: 'enemy',
        targetIndex: b.enemies.indexOf(foe),
        kind: 'status',
        element: '重',
        text: '破壳苏醒！',
      })
    }
  }
}
function checkFurnaceQuench(b: Battle, priorTemp: number, emit?: QueueEvent, popups?: StepPopup[]) {
  if (priorTemp < 5 || b.temperature >= 5) return
  for (const x of living(b)) {
    if (!x.formal || x.eliteKind !== 'furnace' || stat(x, '本轮已熄火')) continue
    const idx = x.intents.findIndex((m) => m.trait === 'white_hot')
    if (idx >= 0) {
      x.status['本轮已熄火'] = 1
      emit?.('quench', x, '冰', x.intents[idx])
      x.intents.splice(idx, 1)
      popups?.push({
        targetSide: 'enemy',
        targetIndex: b.enemies.indexOf(x),
        kind: 'counter',
        element: '冰',
        text: '熄火落空',
      })
    }
  }
}
function pushDelay(b: Battle, e: Enemy, source: '冰' | '电', emit?: QueueEvent, popups?: StepPopup[], reportLoss?: (foe: Enemy, lost: number) => void) {
  const first = e.intents[0]
  if (first?.trait === 'mag_storm' && e.formal && e.eliteKind === 'coil' && !stat(e, '本轮已反噬')) {
    if (source === '冰' && b.field === '永冬凛域阵') b.block += 6
    if (source === '电') {
      if (mod(b, 'magnet')) b.block += 6
      if (mod(b, 'coil')) inc(b.mods, 'sparks', 1)
      if (mod(b, 'surge')) inc(e.status, '电涌', 1)
      if (mod(b, 'plasma')) {
        temp(b, 2)
        const bh = e.hp
        hit(e, stat(e, '焚烧'), true)
        if (bh > e.hp) {
          if (reportLoss) reportLoss(e, bh - e.hp)
          else onEnemyHpLoss(b, e, bh - e.hp, popups)
        }
      }
    }
    triggerCoilBacklash(b, e, emit, popups, first, reportLoss)
    return
  }
  emit?.('delay', e, source, first)
  inc(e.status, '推迟', 1)
  e.status['曾延迟'] = 1
  if (source === '冰' && b.field === '永冬凛域阵') b.block += 6
  if (source === '电') {
    if (mod(b, 'magnet')) b.block += 6
    if (mod(b, 'coil')) inc(b.mods, 'sparks', 1)
    if (mod(b, 'surge')) inc(e.status, '电涌', 1)
    if (mod(b, 'plasma')) {
      temp(b, 2)
      const bh = e.hp
      hit(e, stat(e, '焚烧'), true)
      if (bh > e.hp) {
        if (reportLoss) reportLoss(e, bh - e.hp)
        else onEnemyHpLoss(b, e, bh - e.hp, popups)
      }
    }
  }
  if (stat(e, '电涌') >= 5) {
    inc(e.status, '电涌', -5)
    const doomed = e.intents[0]
    if (doomed?.trait === 'mag_storm' && e.formal && e.eliteKind === 'coil' && !stat(e, '本轮已反噬')) {
      triggerCoilBacklash(b, e, emit, popups, doomed, reportLoss)
    } else {
      emit?.('short_circuit', e, '电', doomed)
      if (e.intents.length) e.intents.shift()
      else e.status['短路'] = 1
    }
  }
}
function lag(b: Battle, e: Enemy, emit?: QueueEvent, popups?: StepPopup[], reportLoss?: (foe: Enemy, lost: number) => void) {
  inc(e.status, '滞缓', stat(e, '冰冻'))
  if (stat(e, '滞缓') >= 100) {
    inc(e.status, '滞缓', -100)
    pushDelay(b, e, '冰', emit, popups, reportLoss)
  }
}
function freeze(b: Battle, e: Enemy, seal: boolean, emit?: QueueEvent, popups?: StepPopup[], reportLoss?: (foe: Enemy, lost: number) => void) {
  if (stat(e, '免疫') || (!seal && stat(e, '抗冻'))) return
  const stormBefore = e.intents.find((m) => m.trait === 'mag_storm')
  emit?.(seal ? 'ice_seal' : 'freeze', e, '冰')
  if (seal) {
    if (!e.intents.length) e.status['休眠'] = 1
    e.intents = []
    e.status['冰封'] = 1
    e.status['冰冻'] = 0
    e.status['滞缓'] = 0
    e.status['免疫'] = 3
  } else {
    e.intents = [e.intents.find((i) => i.kind === 'attack') ?? e.intents[0]].filter(Boolean)
    e.status['冻结'] = 1
    e.status['冰冻'] = Math.floor(stat(e, '冰冻') / 2)
    e.status['抗冻'] = 2
  }
  if (stormBefore && e.formal && e.eliteKind === 'coil' && !stat(e, '本轮已反噬')) {
    triggerCoilBacklash(b, e, emit, popups, stormBefore, reportLoss)
  }
}
interface CastTrace {
  actionKind: BeatActionKind
  targetIndices: Set<number>
  hopTargets: number[]
  all: boolean
  hits: number
  maxSingleHitDamage: number
  popups: StepPopup[]
  branchReason?: Beat['branchReason']
  interceptedBy?: number
  interceptedFrom?: number
  immuneBlocked?: boolean
  explosions: { index: number; name: string; damage: number }[]
  plagueDrainedTargets?: Set<Enemy>
}
function cast(b: Battle, c: Card, target: number, k: CastContext, scale = 1, trace?: CastTrace, emit?: QueueEvent) {
  const e = b.enemies[target]?.hp > 0 ? b.enemies[target] : living(b)[0]
  if (!e) return
  const n = c.name,
    el = mainElement(c),
    pct = c.mix[el] ?? 0,
    refined = el !== '魔' && pct >= 75,
    pure = refined && pct >= 90,
    perfect = pure && pct >= 95
  const m = c.mods,
    s: Spell = { ...spells[n] },
    T = b.temperature,
    active = living(b),
    preCastBlock = new Map(active.map((x) => [x, x.block])),
    pages = b.book.reduce((a, x) => a + x.pages, 0)
  const reportedHpLoss = new Map<Enemy, number>()
  const deathHandled = new Set<Enemy>()
  const reportLoss = (targetFoe: Enemy, lost: number) => {
    if (lost <= 0) return
    reportedHpLoss.set(targetFoe, (reportedHpLoss.get(targetFoe) ?? 0) + lost)
    onEnemyHpLoss(b, targetFoe, lost, trace?.popups)
  }
  const triggerBeetleExplosion = (killedFoe: Enemy) => {
    if (killedFoe.hp > 0 || killedFoe.name !== '炙油甲虫' || el !== '火') return
    const blast = beetleExplosionDamage(b.level)
    const victims = living(b)
    for (const x of victims) {
      const xIdx = b.enemies.indexOf(x)
      const xBefore = x.hp
      if (x.name === '冻土重盾兵' && x.block > 0) {
        x.block = 0
        trace?.popups.push({ targetSide: 'enemy', targetIndex: xIdx, kind: 'status', element: '火', text: '火伤融甲' })
      }
      hit(x, blast)
      if (xBefore > x.hp) reportLoss(x, xBefore - x.hp)
      trace?.targetIndices.add(xIdx)
      trace?.explosions.push({ index: xIdx, name: x.name, damage: blast })
      trace?.popups.push({
        targetSide: 'enemy',
        targetIndex: xIdx,
        kind: 'damage',
        element: '火',
        amount: blast,
        text: '炙油引爆 ' + blast,
      })
      if (xBefore > x.hp && !x.hp) handleEnemyDeath(x)
    }
  }
  const handleEnemyDeath = (deadFoe: Enemy) => {
    if (deadFoe.hp > 0 || deathHandled.has(deadFoe)) return
    deathHandled.add(deadFoe)
    onEnemyDeath(b, deadFoe, trace?.popups)
    if (deadFoe.name === '炙油甲虫' && el === '火') triggerBeetleExplosion(deadFoe)
  }
  const has = (h: string) => c.handles.includes(h)
  if (!k.echo && (has('延长') || n === '蔓延')) {
    if (has('延长')) scale *= 0.5
    for (const times of [1, 2]) b.echoes.push({ round: b.round + times, card: c, target, scale })
  }
  if (has('超载')) {
    scale *= 1.6
    s.over = (s.over ?? 0) + 2
  }
  if (has('共振') && mod(b, 'prev' + el)) scale *= 1.5
  if (has('锚驻')) b.nextAnchors.push(c.uid)
  if (n === '炎幕蒸腾' && T > 0) {
    const spent = Math.max(1, Math.floor(T / 2))
    s.block = 4 + 3 * spent
    temp(b, -spent)
  }
  if (n === '沸点分流') {
    if (Math.abs(T) < 2) {
      s.block = 5
      s.temp = 2
    } else {
      s.d = 11
      s.all = true
      s.temp = -2 * Math.sign(T)
      if (T > 0) s.burn = 2
      else s.block = 6
    }
  }
  if (n === '接地回路') {
    const hasParalyze = stat(e, '麻痹') >= 25
    const nextIsAttack = e.intents[0]?.kind === 'attack'
    if (hasParalyze && nextIsAttack) {
      inc(e.status, '麻痹', -25)
      const deferredMove = e.intents.shift()!
      emit?.('defer', e, '电', deferredMove)
      ;(e.deferred ??= []).push(deferredMove)
      e.status['曾延迟'] = 1
      if (deferredMove.trait === 'mag_storm' && e.formal && e.eliteKind === 'coil' && !stat(e, '本轮已反噬')) {
        triggerCoilBacklash(b, e, emit, trace?.popups, deferredMove, reportLoss)
        if (!e.hp) handleEnemyDeath(e)
      }
      s.d = 14
      if (trace) trace.branchReason = 'defer'
    } else {
      s.volt = 40
      s.block = 7
      if (trace) {
        trace.branchReason = !hasParalyze && !nextIsAttack
          ? 'both_unmet'
          : !hasParalyze
            ? 'low_paralyze'
            : 'not_attack'
      }
    }
  }
  if (n === '架返印') {
    s.block = 6
    b.mods.riposteRound = b.round
    b.mods.riposteTarget = b.enemies.indexOf(e)
  }
  if (n === '火球' && active.length === 1) s.d = 12
  if (n === '天火印记' && mod(b, 'sky' + c.uid)) {
    s.d = 16
    s.all = true
    s.burn = 0
  }
  if (n === '燃页急催') b.mods.nextFire = 4
  if (n === '炎锋献祭') {
    inc(b.mods, 'purity', 2)
    b.echoes.push({ round: b.round + 1, card: card('炽刃', '炽刃'), target, scale: 1 })
  }
  if (n === '瞬悟扩思') inc(b.mods, 'nextShield', 2)
  if (n === '冰刃蓄凝' && mod(b, 'blade' + c.uid)) {
    s.block = 0
    s.ice = 0
    s.d = 10 + Math.floor(stat(e, '冰冻') * 0.25)
    e.status['冰冻'] = Math.floor(stat(e, '冰冻') / 2)
    b.mods['blade' + c.uid] = 0
    c.cost = 1
  } else if (n === '冰刃蓄凝') {
    b.mods['blade' + c.uid] = 1
    c.cost = 2
  }
  if (n === '偏转磁场') {
    s.block = 3 + 2 * (mod(b, 'pending') + mod(b, 'locked'))
    b.mods.magnet = 1
  }
  if (n === '熔断解锁') {
    s.d = 4
    s.volt = 15 * mod(b, 'unlock')
    s.hits = mod(b, 'unlock')
    if (!s.hits) {
      s.d = 0
      s.volt = 0
    }
  }
  if (n === '跃迁线圈') b.mods.coil = 1
  if (n === '过载雷矛' && (mod(b, 'pending') || mod(b, 'locked'))) s.d = 16
  if (n === '电能涌动') b.mods.surge = 3
  if (n === '高压雷暴' && active.length === 1) {
    s.d = 19
    s.volt = 80
  }
  if (n === '奥能震荡波') s.d = 4 + Math.floor(b.shield * 0.25)
  if (n === '法术反制') {
    const i = e.intents.findIndex(isSpellIntent)
    if (i >= 0) {
      emit?.('cancel', e, '魔', e.intents[i])
      const [cancelled] = e.intents.splice(i, 1)
      trace?.popups.push({ targetSide: 'enemy', targetIndex: b.enemies.indexOf(e), kind: 'counter',
        element: el, text: '反制 ' + cancelled.name })
      if (cancelled.trait === 'mag_storm' && e.formal && e.eliteKind === 'coil' && !stat(e, '本轮已反噬')) {
        triggerCoilBacklash(b, e, emit, trace?.popups, cancelled, reportLoss)
        if (!e.hp) handleEnemyDeath(e)
      }
    }
  }
  if (n === '强行突进' && !e.block) {
    const first = e.intents[0]
    if (first?.trait === 'mag_storm' && e.formal && e.eliteKind === 'coil' && !stat(e, '本轮已反噬')) {
      triggerCoilBacklash(b, e, emit, trace?.popups, first, reportLoss)
      if (!e.hp) handleEnemyDeath(e)
    } else {
      emit?.('delay', e, el, first)
      inc(e.status, '推迟', 1)
    }
  }
  if (n === '炫目闪光' && stat(e, '炫目')) {
    s.glare = 2
    inc(b.mods, 'nextMana', 1)
  }
  if (n === '幻光迷惑' && e.intents.length >= 2) {
    const i = clamp(b.mods.castSwapA ?? 0, 0, e.intents.length - 1),
      j = clamp(b.mods.castSwapB ?? 1, 0, e.intents.length - 1)
    if (i !== j) emit?.('swap', e, '光', e.intents[i], e.intents[j])
    ;[e.intents[i], e.intents[j]] = [e.intents[j], e.intents[i]]
  }
  if (n === '移花接木') {
    const chosen = b.enemies[b.mods.castOther ?? -1]
    const redirected = chosen?.hp && chosen !== e ? chosen : (active.find((x) => x !== e) ?? e)
    e.status['偏折'] = 1 + b.enemies.indexOf(redirected)
  }
  if (n === '折射光束' && (e.block || stat(e, '炫目'))) s.d = 12
  if (n === '重力沉锚' && source(b, k.aux))
    b.echoes.push({ round: b.round + 1, card: source(b, k.aux)!, target, scale: 1 })
  if (n === '厚重壁垒') s.block = 6 + Math.floor(pages * 0.7)
  if (n === '引力拓页') {
    const rock = card('陨铁压石', 'rock' + b.round + '-' + b.book.length)
    b.book.push(rock)
  }
  if (n === '风刃' && k.idx >= 2) s.hits = 2
  if (n === '烈风连斩') {
    if (k.idx >= 2) s.hits = 5
    if (T > 0) s.temp = 2
    if (T < 0) s.ice = 20
  }
  if (n === '龙卷风墙') inc(b.mods, 'nextMana', 1)
  if (n === '风神之怒') b.mods.nextDiscount = 1
  if (n === '驱散狂风') s.temp = Math.sign(T)
  if (n === '腐血凝壳') s.block = 3 + Math.floor(stat(e, '侵蚀') * 1.5)
  if (n === '瘟疫酸雾') b.mods.plague = 1
  if (n === '回响律' && mod(b, 'prev' + el)) s.d = 13
  if (n === '热冲击') {
    s.d = 11 + 2 * Math.abs(T)
    b.temperature = 0
    if (T > 0) s.burn = T
    else s.ice = -10 * T
  }
  if (n === '超导寒流') b.mods.conduct = 1
  if (n === '等离子弧') {
    b.mods.plasma = 1
    s.volt = stat(e, '焚烧') * 10
  }
  if (n === '聚光射线' && stat(e, '焚烧')) inc(e.status, '引燃', 1)
  if (n === '坍缩重锤') {
    s.d = 11 + Math.floor(e.block * (1 + 0.2 * k.beat)) + 2 * mod(b, 'moment')
    e.block = 0
  }
  if (n === '折射光幕') b.mods.reflect = 1
  if (n === '爆燃飓风') b.mods.storm = 1
  if (n === '炽腐火毒') inc(e.status, '火毒', 4)
  if (n === '冻蚀霜毒') inc(e.status, '冰毒', 4)
  if (n === '压蚀坍塌') s.d = 4 + 2 * stat(e, '侵蚀')
  if (n === '等离子风暴') {
    const burn = stat(e, '焚烧') + 4,
      surge = stat(e, '电涌') + 2
    e.status['焚烧'] = burn
    e.status['电涌'] = surge
    if (k.tail) {
      inc(e.status, '焚烧', surge)
      inc(e.status, '电涌', Math.min(5, burn))
      s.d = stat(e, '焚烧') * 2 + stat(e, '电涌') * 3
    }
  }
  if (defs[n].tier === '阵') {
    b.usedField = true
    if (n === '超频谐振阵' && b.field === n) {
      s.d = 4 * 2 ** mod(b, 'charge')
      s.volt = 100
      b.field = '已引爆'
    } else {
      b.field = n
      b.mods.fieldStart = b.round
      if (n === '焚天余烬阵') {
        s.temp = 3
        b.mods.fireTotal = 0
      }
      if (n === '永冬凛域阵') s.temp = -5
      if (n === '超频谐振阵') s.volt = 50
      if (n === '源魔永恒阵') s.shield = 8
      if (n === '反震力场阵') s.block = 12
      if (n === '折光棱镜阵') {
        s.all = true
        s.glare = 2
      }
      if (n === '奇点引力阵') for (const x of active) x.status['重压'] = 999
      if (n === '酸雨侵蚀阵')
        for (const x of active) {
          inc(x.status, '侵蚀', x.block)
          x.block = 0
        }
    }
  }
  const momentum = el === '力' ? mod(b, 'moment') * (perfect ? 2 : 1) : 0
  const grant = (v: number) => Math.max(0, Math.floor(v * scale))
  b.shield += grant((s.shield ?? 0) + val(m, '护盾'))
  const block = (s.block ?? 0) + val(m, '格挡')
  if (block > 0) {
    let gained = grant(block + momentum)
    if (gained > 0 && mod(b, 'blockTax') > 0) {
      const cut = Math.min(gained, mod(b, 'blockTax'))
      gained -= cut
      b.mods.blockTax = 0
      trace?.popups.push({ targetSide: 'player', kind: 'status', element: '重', text: '重力减挡 −' + cut })
    }
    b.block += gained
  }
  const spread = s.all || has('扩散')
  const sequential = n === '链式电弧'
  let targets = spread ? active : [e]
  if (sequential) {
    const start = active.indexOf(e)
    targets = Array.from(
      { length: active.length === 1 ? 2 : 3 },
      (_, i) => active[(start + i) % active.length],
    )
  }
  const isSingleDirectHit = Boolean(s.d || val(m, '直伤') > 0) && !spread && targets.length === 1
  if (isSingleDirectHit && targets[0]) {
    const aimed = targets[0]
    const interceptor = active.find(
      (x) => x.formal && x.name === '灰烬盾卫' && x !== aimed && x.hp > 0 && !stat(x, '本轮已代承'),
    )
    if (interceptor) {
      interceptor.status['本轮已代承'] = 1
      const guardIdx = b.enemies.indexOf(interceptor)
      const origIdx = b.enemies.indexOf(aimed)
      targets = [interceptor]
      if (trace) {
        trace.interceptedBy = guardIdx
        trace.interceptedFrom = origIdx
        trace.targetIndices.add(guardIdx)
        trace.popups.push({
          targetSide: 'enemy',
          targetIndex: guardIdx,
          kind: 'parry',
          element: '火',
          text: '替友代承',
        })
      }
    } else if (aimed.formal && aimed.name === '灰烬盾卫' && active.length === 1 && !stat(aimed, '本轮已代承')) {
      aimed.status['本轮已代承'] = 1
      const selfGain = 4 + 2 * b.level
      aimed.block += selfGain
      trace?.popups.push({
        targetSide: 'enemy',
        targetIndex: b.enemies.indexOf(aimed),
        kind: 'block',
        element: '火',
        amount: selfGain,
        text: '首击自护 +' + selfGain,
      })
    }
  }
  if (trace) {
    trace.actionKind = defs[n].tier === '阵' ? 'field'
      : s.d || val(m, '直伤') > 0 ? 'attack'
      : n === '法术反制' ? 'seal'
      : block > 0 ? 'block' : s.shield || val(m, '护盾') > 0 ? 'shield'
      : s.glare || s.volt || s.ice || n === '移花接木' ? 'debuff'
      : n === '炎锋献祭' || n === '疾风骤雨' ? 'buff' : 'special'
    const fieldTargets = ['奇点引力阵', '酸雨侵蚀阵'].includes(n)
    trace.all ||= !!spread || fieldTargets
    if (fieldTargets) for (const target of active) trace.targetIndices.add(b.enemies.indexOf(target))
    if (spread || s.d || val(m, '直伤') > 0 || s.glare || s.volt || s.ice || s.corrode ||
        ['架返印', '法术反制', '移花接木', '等离子风暴', '冻蚀霜毒'].includes(n)) {
      for (const target of targets) trace.targetIndices.add(b.enemies.indexOf(target))
    }
  }
  const nextFire = el === '火' ? mod(b, 'nextFire') : 0
  if (el === '火' && s.d) b.mods.nextFire = 0
  let castMaxHits = 0
  let castSeqHits = 0
  for (const foe of targets) {
    if (sequential && foe.hp <= 0) continue
    const before = foe.hp,
      oldBlock = foe.block,
      preReported = reportedHpLoss.get(foe) ?? 0,
      foeIdx = b.enemies.indexOf(foe)
    const factor = scale * (has('扩散') && !s.all && foe !== e ? 0.75 : 1)
    if (n === '烈焰封锁' || val(m, '禁疗')) foe.status['禁疗'] = 1
    if (n === '溶甲喷雾') {
      const a = Math.min(6, foe.block)
      foe.block -= a
      inc(foe.status, '侵蚀', a)
    }
    if (n === '星辰碾压' || (perfect && el === '重')) foe.block = 0
    if (n === '龙卷风墙' || ['驱散狂风', '酸雾风暴', '电磁脉冲'].includes(n) || val(m, '吹散')) {
      if (foe.power > 0 && n !== '龙卷风墙') foe.power--
      else foe.block = Math.max(0, foe.block - 4)
    }
    const isHit = Boolean(s.d || val(m, '直伤') > 0)
    let d = Math.max(0, (s.d ?? 0) + val(m, '直伤') + nextFire)
    if (isHit) {
      const pos =
        k.beat + (pure && el === '重' ? (perfect ? 2 : 1) : 0) + (n === '熔岩陨星' ? stat(foe, '焚烧') : 0)
      d +=
        momentum * (n === '崩山一击' ? 2 : 1) +
        ((s.potential ?? 0) + val(m, '势能') + (s.potential && refined ? 1 : 0)) * pos
      if (n === '暴风雪幕' && stat(foe, '曾延迟')) d += 4
      if (c.mix.蚀) d += stat(foe, '侵蚀')
      if (el === '火' || el === '蚀') d += stat(foe, '火毒')
      if (el === '冰' || el === '蚀') d += stat(foe, '冰毒')
      if (el === '光' && refined) d += pure && !s.glare ? 2 : 1
      if (el === '风' && refined && k.idx >= 2) d += 2
      if (el === '火' && perfect && !stat(foe, '焚烧')) d *= 1.25
      if (el === '重' && pure && (stat(foe, '易碎') || stat(foe, '重压'))) d *= 1.2
      if (k.tail && b.field === '奇点引力阵') d += mod(b, 'gravity')
      if (n === '黑洞坠击' && stat(foe, '易碎') && foe.block > 0 && d >= foe.block) d *= 1.25
      d = Math.round(d * (1 + 0.15 * (b.stats.purity + mod(b, 'purity'))))
      if (c.mix.火) d *= 1 + (0.05 * T * c.mix.火) / 100
      if (el === '冰' && T > 0) d *= 1 - 0.03 * T
      if (fast(c) && b.field === '折光棱镜阵') d *= 1.35
      if (perfect && el === '光' && defs[c.name].text.startsWith('【快速】')) d *= 1.3
      if ((b.rules === '光' && k.idx === 0) || (b.rules === '重' && k.tail && !fast(c))) d += 2 + b.level
      if (b.rules === '电' && b.round % 2 === 1) d *= 1.1 + 0.05 * b.level
      if (stat(foe, '破势')) d *= 1.4
      const dmg = Math.max(0, Math.round(d * factor))
      const shooterImmune = isSingleDirectHit && isShooterProtected(b, foe)
      if (shooterImmune) {
        if (trace) {
          trace.immuneBlocked = true
          trace.popups.push({
            targetSide: 'enemy',
            targetIndex: b.enemies.indexOf(foe),
            kind: 'parry',
            element: '风',
            text: '前排掩护·免疫',
          })
        }
      } else {
        if (foe.name === '冻土重盾兵' && el === '火' && foe.block > 0) {
          foe.block = 0
          trace?.popups.push({
            targetSide: 'enemy',
            targetIndex: b.enemies.indexOf(foe),
            kind: 'status',
            element: '火',
            text: '火伤融甲',
          })
        }
        const count = (s.hits ?? 1) + (n === '脆化深寒' && (stat(foe, '冻结') || stat(foe, '冰封')) ? 2 : 0)
        if (foe.name === '瘟疫壳虫' && isSingleDirectHit && count > 0) {
          const drainedSet = trace ? (trace.plagueDrainedTargets ??= new Set()) : undefined
          if (!drainedSet?.has(foe)) {
            drainedSet?.add(foe)
            const drained = b.shield > 1 ? Math.min(2, b.shield - 1) : 0
            if (drained > 0) {
              b.shield -= drained
              trace?.popups.push({
                targetSide: 'player',
                kind: 'shield',
                element: '蚀',
                amount: -drained,
                text: '瘟疫抽盾 −' + drained,
              })
            }
          }
        }
        let foeHits = 0
        for (let i = 0; i < count && foe.hp > 0; i++) {
          foeHits++
          if (trace && sequential) trace.hopTargets.push(foeIdx)
          const hpPreHit = foe.hp
          if (pure && el === '蚀') hit(foe, Math.floor(stat(foe, '侵蚀') / 3), true, trace?.popups, foeIdx)
          if (pure && el === '力') foe.block = Math.max(0, foe.block - 3)
          if (n === '破盾冲撞' || val(m, '破格挡'))
            foe.block = Math.max(0, foe.block - Math.min(dmg, Math.floor(foe.block / 2)))
          hit(foe, dmg, Boolean(s.pierce || has('穿魂') || (pure && el === '光')), trace?.popups, foeIdx)
          if ((c.mix.火 ?? 0) >= 40) {
            if (stat(foe, '焚烧')) inc(foe.status, '焚烧', pure ? 2 : 1)
            foe.status['冰冻'] = Math.max(0, stat(foe, '冰冻') - 10)
          }
          if (stat(foe, '火毒') && (el === '火' || el === '蚀')) inc(foe.status, '火毒', 1)
          if (perfect && el === '火') hit(foe, Math.floor(stat(foe, '焚烧') / 2), true, trace?.popups, foeIdx)
          if (trace && hpPreHit > foe.hp) {
            trace.maxSingleHitDamage = Math.max(trace.maxSingleHitDamage, hpPreHit - foe.hp)
          }
        }
        castMaxHits = Math.max(castMaxHits, foeHits)
        if (sequential) castSeqHits += foeHits
      }
      const afterDirect = foe.hp
      if (before > afterDirect) reportLoss(foe, before - afterDirect)
      if (n === '贯通重拳' || n === '崩山一击') {
        const next = b.enemies.slice(b.enemies.indexOf(foe) + 1).find((x) => x.hp > 0)
        if (next) {
          const nb = next.hp
          hit(next, Math.floor(foe.hp ? dmg * 0.6 : Math.max(dmg * 0.6, dmg - before - oldBlock)), false, trace?.popups, b.enemies.indexOf(next))
          if (nb > next.hp) {
            if (trace) trace.maxSingleHitDamage = Math.max(trace.maxSingleHitDamage, nb - next.hp)
            reportLoss(next, nb - next.hp)
          }
          if (nb > next.hp && !next.hp) handleEnemyDeath(next)
        }
      }
      if (n === '火球' && active.length > 1) {
        const ix = b.enemies.indexOf(foe)
        for (const neighbor of [b.enemies[ix - 1], b.enemies[ix + 1]]) {
          if (neighbor?.hp > 0) {
            const nb = neighbor.hp
            const nIdx = b.enemies.indexOf(neighbor)
            if (neighbor.name === '冻土重盾兵' && neighbor.block > 0) {
              neighbor.block = 0
              trace?.popups.push({
                targetSide: 'enemy',
                targetIndex: nIdx,
                kind: 'status',
                element: '火',
                text: '火伤融甲',
              })
            }
            hit(neighbor, Math.round(4 * factor * (1 + 0.15 * b.stats.purity)), false, trace?.popups, nIdx)
            if (nb > neighbor.hp) {
              if (trace) trace.maxSingleHitDamage = Math.max(trace.maxSingleHitDamage, nb - neighbor.hp)
              reportLoss(neighbor, nb - neighbor.hp)
            }
            if (nb > neighbor.hp && !neighbor.hp) handleEnemyDeath(neighbor)
          }
        }
      }
      if (b.rules === '力' && before === afterDirect && oldBlock > foe.block && !mod(b, 'parry')) {
        b.mods.parry = 1
        foe.power++
      }
      if (el === '火') inc(b.mods, 'fireTotal', before - afterDirect)
      if (!shooterImmune && val(m, '追击')) {
        const fb = foe.hp
        hit(foe, val(m, '追击'), false, trace?.popups, foeIdx)
        if (fb > foe.hp) {
          if (trace) trace.maxSingleHitDamage = Math.max(trace.maxSingleHitDamage, fb - foe.hp)
          reportLoss(foe, fb - foe.hp)
        }
      }
    }
    const add = (key: string, v: number) => {
      if (v) inc(foe.status, key, Math.floor(v * factor))
    }
    add('焚烧', (s.burn ?? 0) + val(m, '焚烧'))
    add('内伤', (s.inside ?? 0) + val(m, '内伤'))
    add('炫目', (s.glare ?? 0) + val(m, '炫目') + (s.glare && pure ? 1 : 0))
    const acid = (s.corrode ?? 0) + val(m, '侵蚀')
    if (acid) {
      add('侵蚀', acid + (refined && el === '蚀' ? 1 : 0) + (pure && el === '蚀' ? 1 : 0))
      if (perfect && el === '蚀') {
        foe.status['侵蚀'] = Math.ceil(stat(foe, '侵蚀') * 1.3)
        foe.status['永蚀'] = 1
      }
    }
    const ice = (s.ice ?? 0) + val(m, '冰冻')
    if (ice) {
      add(
        '冰冻',
        (stat(foe, '免疫') && !perfect ? 0.5 : 1) *
          (ice + (refined && el === '冰' ? 5 : 0) + (pure && el === '冰' ? 10 : 0)) *
          (T > 0 ? 1 - 0.03 * T : 1 - 0.04 * T),
      )
      foe.status['冰冻'] = Math.min(100, stat(foe, '冰冻'))
    }
    const threshold = pure && el === '冰' ? 40 : 50
    if (
      (['极寒凝视', '冰封仪式', '热冲击'].includes(n) && stat(foe, '冰冻') >= threshold) ||
      (perfect && el === '冰' && stat(foe, '冰冻') >= 100)
    )
      freeze(
        b,
        foe,
        stat(foe, '冰冻') >= 100 && (n === '热冲击' || (n === '冰封仪式' && T + (s.temp ?? 0) <= -4)),
        emit,
        trace?.popups,
        reportLoss,
      )
    const volt = (s.volt ?? 0) + val(m, '麻痹')
    if (n === '链式电弧' && stat(foe, '曾延迟')) inc(foe.status, '电涌', 1)
    if (volt) {
      const beforeDelay = stat(foe, '推迟')
      const rawVolt =
        volt +
        (refined && el === '电' ? 5 : 0) +
        (pure && el === '电' ? 10 : 0) +
        (mod(b, 'conduct') ? stat(foe, '冰冻') : 0)
      const appliedVolt = Math.floor(rawVolt * factor)
      if (!routeParalyze(b, foe, appliedVolt, emit, trace?.popups)) {
        if (appliedVolt) inc(foe.status, '麻痹', appliedVolt)
        if (mod(b, 'conduct')) lag(b, foe, emit, trace?.popups, reportLoss)
        const icedelay = stat(foe, '推迟') > beforeDelay,
          shock = stat(foe, '麻痹') >= 100
        if (icedelay && shock && foe.intents.length) {
          const deferredMove = foe.intents.shift()!
          emit?.('defer', foe, '电', deferredMove)
          ;(foe.deferred ??= []).push(deferredMove)
          if (deferredMove.trait === 'mag_storm' && foe.formal && foe.eliteKind === 'coil' && !stat(foe, '本轮已反噬')) {
            triggerCoilBacklash(b, foe, emit, trace?.popups, deferredMove, reportLoss)
            if (!foe.hp) handleEnemyDeath(foe)
          }
        }
        if (perfect && el === '电' && shock) foe.status['麻痹'] = 100 + 2 * (stat(foe, '麻痹') - 100)
        while (stat(foe, '麻痹') >= 100) {
          inc(foe.status, '麻痹', -100)
          pushDelay(b, foe, '电', emit, trace?.popups, reportLoss)
          if (perfect && el === '电') hit(foe, 5, true)
        }
      } else if (mod(b, 'conduct')) {
        lag(b, foe, emit, trace?.popups, reportLoss)
      }
    }
    if (n === '烈焰封锁' || val(m, '禁疗')) foe.status['禁疗'] = 1
    if (n === '燃烬仪式' || (n === '天火印记' && mod(b, 'sky' + c.uid))) add('引燃', 2)
    if (val(m, '引燃') && stat(foe, '焚烧') >= 6) add('引燃', val(m, '引燃'))
    if (n === '重力压制' || n === '引力塌陷' || n === '压蚀坍塌' || n === '星辰碾压' || val(m, '易碎'))
      foe.status['易碎'] = Math.max(stat(foe, '易碎'), n === '星辰碾压' ? 3 : 2)
    if (n === '重力压制' || n === '星辰碾压' || n === '陨铁压石' || val(m, '虚弱'))
      foe.status['虚弱'] = Math.max(stat(foe, '虚弱'), n === '星辰碾压' ? 3 : n === '陨铁压石' ? 2 : 1)
    if (n === '引力塌陷' || val(m, '重压')) foe.status['重压'] = Math.max(stat(foe, '重压'), 2)
    if (n === '蚀骨蔓延') foe.status['蔓延'] = 1
    if (n === '剧蚀爆发') {
      const fb = foe.hp
      hit(foe, stat(foe, '侵蚀'), true, trace?.popups, foeIdx)
      if (fb > foe.hp) {
        if (trace) trace.maxSingleHitDamage = Math.max(trace.maxSingleHitDamage, fb - foe.hp)
        reportLoss(foe, fb - foe.hp)
      }
    }
    if (n === '破盾冲撞' && oldBlock && !foe.block) {
      inc(b.mods, 'moment', 2)
      if (living(b).length) inc(b.mods, 'nextMana', 1)
    }
    if (n === '天火印记') foe.status['印' + c.uid] = 1
    if (stat(foe, '焚烧') >= 10)
      for (const x of b.book) if (stat(foe, '印' + x.uid)) b.mods['sky' + x.uid] = 1
    const alreadyReported = (reportedHpLoss.get(foe) ?? 0) - preReported
    const unreported = before - foe.hp - alreadyReported
    if (unreported > 0) reportLoss(foe, unreported)
    if (before > foe.hp && !foe.hp) handleEnemyDeath(foe)
  }
  if (trace) trace.hits += sequential ? castSeqHits : castMaxHits
  for (const x of active) {
    if (x.name === '遗迹石像' && x.hp > 0 && (preCastBlock.get(x) ?? 0) > 0 && x.block === 0 && x.intents.length) {
      emit?.('delay', x, el, x.intents[0])
      inc(x.status, '推迟', 1)
      x.status['曾延迟'] = 1
    }
    if (
      x.formal &&
      x.eliteKind === 'coil' &&
      x.hp > 0 &&
      stat(x, '绝缘盾') > 0 &&
      (preCastBlock.get(x) ?? 0) > 0 &&
      x.block === 0
    ) {
      const triggered = triggerCoilBacklash(b, x, emit, trace?.popups, undefined, reportLoss)
      if (triggered && !x.hp) handleEnemyDeath(x)
    }
  }
  const survivors = living(b).length
  const killed = survivors < active.length
  if (n === '燃烬仪式' && killed) {
    if (survivors) inc(b.mods, 'nextMana', 2)
    temp(b, 3)
  }
  if (n === '棱镜连射' && killed) b.mods.nextQuick = 1
  const gain = (s.moment ?? 0) + val(m, '动量')
  inc(
    b.mods,
    'moment',
    grant(gain + (gain && refined && el === '力' ? 1 : 0) + (gain && pure && el === '力' ? 1 : 0)),
  )
  inc(
    b.mods,
    'pending',
    Math.max(
      0,
      (n === '高压雷暴' && killed ? 0 : (s.over ?? 0)) + val(m, '过载') - (pure && el === '电' ? 1 : 0),
    ),
  )
  temp(
    b,
    Math.trunc(
      ((s.temp ?? 0) + val(m, '场温') + (pure && el === '火' ? 1 : 0) - (pure && el === '冰' ? 1 : 0)) *
        scale,
    ),
  )
  if (mod(b, 'storm')) temp(b, el === '火' ? 2 : 1)
  if (n !== '燃页急催' && val(m, '下张火伤')) b.mods.nextFire = val(m, '下张火伤')
  if (n === '陨铁压石') b.mods['dissolve' + c.uid] = 1
  if (n === '疾风骤雨') b.mods.breeze = 1

  if (b.field === '源魔永恒阵' && (k.idx + 1) % 3 === 0) b.shield += 3
  if (k.tail) b.mods.gravity = 0
}
export function enemyStatus(e: Enemy) {
  return Object.entries(e.status)
    .filter(
      ([key, v]) =>
        v > 0 &&
        [
          '冰冻',
          '滞缓',
          '麻痹',
          '电涌',
          '焚烧',
          '引燃',
          '侵蚀',
          '易碎',
          '虚弱',
          '重压',
          '炫目',
          '内伤',
          '火毒',
          '冰毒',
          '冻结',
          '免疫',
          '禁疗',
          '推迟',
          '镜面',
        ].includes(key),
    )
    .map(([k, v]) => k + v + (['冰冻', '滞缓', '麻痹'].includes(k) ? '%' : ''))
    .join(' · ')
}
function supportTarget(b: Battle, e: Enemy, i: Intent) {
  if (!i.ally) return e
  const allies = living(b).filter((x) => x !== e)
  if (!allies.length) return e
  allies.sort((a, z) => {
    const diff = a.hp * z.maxHp - z.hp * a.maxHp
    return diff !== 0 ? diff : b.enemies.indexOf(a) - b.enemies.indexOf(z)
  })
  return allies[0]
}
function attackHits(e: Enemy, i: Intent, temperature: number) {
  return e.name === '火焰小鬼' && i.element === '火' && temperature >= 5 ? 2 : (i.hits ?? 1)
}

// In resolution the acting intent has already left its queue and shatter/heat/cold have taken effect.
function attackValue(b: Battle, e: Enemy, i: Intent, temperature: number, block: number, first: boolean, last: boolean) {
  const reaction = e.name === '裂冰猎手' && !block ? 3
    : e.name === '铁拳斗奴' && !stat(e, '本轮失血') ? 4
    : e.name === '禁咒司书' ? stat(e, '禁咒')
    : e.name === '星象仪偶' ? stat(e, '校准') : 0
  const weaverBonus =
    e.formal && e.eliteKind === 'weaver' && i.trait === 'frost_empowered' && b.frozenPageUid && !b.frozenPageThawed
      ? (i.hits ?? 1) > 1
        ? 2 + Math.max(0, b.level - 1)
        : 4 + 2 * Math.max(0, b.level - 1)
      : 0
  const extra =
    weaverBonus +
    (i.trait === 'shell_slam'
      ? e.block
      : i.trait === 'bash'
        ? Math.min(6, e.block)
        : i.trait === 'ignite' && mod(b, 'oil')
          ? 5
          : i.trait === 'white_hot' && temperature >= 5
            ? 4
            : 0)
  const lawFactor = b.rules === '电' && b.round % 2 === 1 ? 1.1 + 0.05 * b.level
    : (b.rules === '光' && first) || (b.rules === '重' && last) ? 1.15 + 0.05 * b.level : 1
  const t = i.element === '火' ? 1 + 0.05 * temperature : 1
  return Math.max(0, Math.floor(
    (i.value + e.power + extra + reaction + (b.rules === '魔' && i.element ? b.level : 0)) *
    lawFactor * t * (stat(e, '虚弱') ? 0.75 : 1) * (1 - 0.25 * Math.min(3, stat(e, '炫目'))),
  ))
}

function guardValue(e: Enemy, ally: Enemy, i: Intent) {
  const scale = stat(e, '易碎') ? (stat(e, '重压') ? 0.4 : 0.75) : stat(e, '重压') ? 0.5 : 1
  return Math.max(0, Math.floor(i.value * scale) - Math.ceil(stat(ally, '侵蚀') / 2))
}

const traitTags: Record<NonNullable<Intent['trait']>, string> = {
  windup: '蓄势一拍',
  heat: '升温+2',
  cold: '降温-2',
  oil: '涂油',
  ignite: '遇油+5',
  turn: '翻书+1',
  debt: '下轮-1魔',
  hit_debt: '命中锁1魔',
  shatter: '先碎3挡',
  ram_shred: '双倍削挡',
  bash: '+自身挡≤6',
  pierce: '穿挡',
  mirror: '吞1段',
  white_hot: '温≥+5白热穿挡',
  shed: '卸甲露隙',
  block_tax: '压下轮首挡',
  shell_slam: '+剩余格挡',
  axe_light: '完挡破二斧',
  axe_heavy: '首斧完挡则取消',
  mag_storm: '破盾/打断反噬',
  frost_empowered: '未解冻强化',
  drum_rally: '倒下收回力量',
  solo_charge: '独战自充50%',
}
function formatIntentShortEffect(
  i: Intent,
  effectiveValue: number,
  effectiveHits: number,
  actualTempDelta?: number,
  tempCapped?: boolean,
  healBlocked?: boolean,
  whiteHotActive?: boolean,
  frostEmpoweredActive?: boolean,
  pierceNegated?: boolean,
) {
  const isTempTrait = i.trait === 'heat' || i.trait === 'cold'
  const tag =
    i.trait === 'white_hot'
      ? whiteHotActive
        ? '白热·穿挡'
        : '需温≥+5'
      : i.trait === 'frost_empowered'
        ? frostEmpoweredActive
          ? '未解冻强化'
          : ''
        : i.trait === 'pierce'
          ? pierceNegated
            ? '穿挡已破'
            : '穿挡'
          : i.trait === 'block_tax'
            ? `下轮首挡-${effectiveValue}`
            : !isTempTrait && i.trait
              ? traitTags[i.trait]
              : ''
  const amount = i.kind === 'attack' ? effectiveValue + (effectiveHits > 1 ? '×' + effectiveHits : '') + ' 伤'
    : i.kind === 'heal' ? (healBlocked ? '禁疗 · 原回血 ' + effectiveValue : '回血 ' + effectiveValue)
    : i.kind === 'block' ? effectiveValue + ' 格挡'
    : i.trait === 'block_tax' || i.trait === 'shed' ? ''
    : effectiveValue ? '力量+' + effectiveValue : (tempCapped ? '力量已封顶' : '')
  const tempTag = isTempTrait
    ? actualTempDelta !== undefined
      ? (actualTempDelta >= 0 ? '升温+' + actualTempDelta : '降温' + actualTempDelta) + (tempCapped ? '（上限）' : '')
      : traitTags[i.trait!]
    : actualTempDelta
      ? (actualTempDelta > 0 ? '升温+' + actualTempDelta : '降温' + actualTempDelta) + (tempCapped ? '（上限）' : '')
      : ''
  return [amount, tag, tempTag].filter(Boolean).join(' · ') || i.name
}
function intentSkeleton(e: Enemy, b?: Battle): EnemyIntentView[] {
  const frozen = Boolean(stat(e, '冻结'))
  return e.intents.map((i, index) => {
    const effectiveValue = i.trait === 'block_tax' ? blockTaxAmount(b?.level ?? 1) : i.value
    const effectiveHits = i.hits ?? 1
    const actualTempDelta =
      i.trait === 'heat'
        ? 2
        : i.trait === 'cold'
          ? -2
          : i.kind === 'attack' && i.element === '火'
            ? 1
            : i.kind === 'attack' && i.element === '冰'
              ? -1
              : undefined
    return {
      ...i,
      index,
      shortEffect: formatIntentShortEffect(i, effectiveValue, effectiveHits, actualTempDelta),
      previewState: 'upcoming',
      previewFrozen: frozen || undefined,
      previewDelayed: frozen || (index === 0 && !!stat(e, '推迟')) || undefined,
      tier: i.tier ?? '物理',
      hits: i.hits ?? 1,
      effectiveValue,
      effectiveHits,
      actualTempDelta,
      forecastDelta: 0,
      traitTag: i.trait && traitTags[i.trait],
      scribeSource: i.scribeSource,
      text: intentText(i, e),
    }
  })
}

interface EnemyTrace {
  hits: number
  hitPlayer: boolean
  targets: Set<number>
  hitTargets: HitTarget[]
  hitDetails: HitDetail[]
  playerHitSteps: PlayerHitStep[]
  popups: StepPopup[]
  actualValue?: number
  actualHits?: number
  actualTempDelta?: number
  tempCapped?: boolean
  healBlocked?: boolean
  whiteHotActive?: boolean
  frostEmpoweredActive?: boolean
  pierceActive?: boolean
  pierceNegated?: boolean
  frostCoverIndex?: number
  frostCoverBlock?: number
  interrupted?: boolean
  diedBeforeAct?: boolean
}
function enemyTurn(b: Battle, e: Enemy, i: Intent, trace: EnemyTrace, emit?: QueueEvent) {
  const s = e.status
  const ally = supportTarget(b, e, i)
  const coldAtStart = b.temperature <= -2
  const watched = b.mods.riposteRound === b.round && b.enemies[b.mods.riposteTarget] === e
  let parried = false
  if (watched) b.mods.riposteRound = 0
  if (e.name === '铜缆哨兵' && i.name === '缠绕蓄电') {
    s['蓄电'] = 1
    s['蓄电伤害'] = 0
  }
  if (e.name === '铜缆哨兵' && i.name === '铜拳重击' && stat(e, '蓄电')) {
    s['蓄电'] = 0
    if (stat(e, '蓄电伤害') >= 4 + 4 * b.level) {
      trace.interrupted = true
      trace.actualValue = 0
      trace.actualHits = 0
      return
    }
  }
  if (i.trait === 'windup' && e.intents.length) {
    inc(s, '推迟', 1)
    emit?.('delay', e, i.element, e.intents[0])
  }
  const shiftTemp = (delta: number) => {
    const prevT = b.temperature
    temp(b, delta)
    const gained = b.temperature - prevT
    trace.actualTempDelta = (trace.actualTempDelta ?? 0) + gained
    if ((delta > 0 && gained < delta) || (delta < 0 && gained > delta)) trace.tempCapped = true
  }
  if (i.trait === 'heat') shiftTemp(2)
  if (i.trait === 'cold') shiftTemp(-2)
  if (i.trait === 'oil') b.mods.oil = 1
  if (i.trait === 'turn') b.pointer = (b.pointer + 1) % b.book.length
  if (i.trait === 'debt') inc(b.mods, 'pending', 1)
  if (i.trait === 'mirror') e.status['镜面'] = 1
  if (i.trait === 'shed') {
    e.block = 0
    trace.popups.push({ targetSide: 'enemy', targetIndex: b.enemies.indexOf(e), kind: 'status', element: '重', text: '卸甲露隙' })
  }
  if (i.trait === 'block_tax') {
    const tax = blockTaxAmount(b.level)
    inc(b.mods, 'nextBlockTax', tax)
    trace.actualValue = tax
    trace.popups.push({ targetSide: 'player', kind: 'status', element: '重', text: '下轮首挡 −' + tax })
  }
  const checkCoilBlockDrop = (targetFoe: Enemy, beforeBlk: number) => {
    if (
      targetFoe.formal &&
      targetFoe.eliteKind === 'coil' &&
      targetFoe.hp > 0 &&
      stat(targetFoe, '绝缘盾') > 0 &&
      beforeBlk > 0 &&
      targetFoe.block === 0
    ) {
      triggerCoilBacklash(b, targetFoe, emit, trace.popups)
    }
  }
  if (i.kind === 'attack') {
    if (stat(e, '内伤')) {
      const bh = e.hp
      hit(e, stat(e, '内伤'), true)
      if (bh > e.hp) onEnemyHpLoss(b, e, bh - e.hp, trace.popups)
      if (!e.hp) onEnemyDeath(b, e, trace.popups)
    }
    if (!e.hp) {
      trace.diedBeforeAct = true
      trace.actualValue = 0
      trace.actualHits = 0
      return
    }
    if (i.trait === 'shatter') b.block = Math.max(0, b.block - 3)
    const whiteHot = i.trait === 'white_hot' && b.temperature >= 5
    if (whiteHot) trace.whiteHotActive = true
    const frostEmpowered = Boolean(
      e.formal && e.eliteKind === 'weaver' && i.trait === 'frost_empowered' && b.frozenPageUid && !b.frozenPageThawed,
    )
    if (frostEmpowered) trace.frostEmpoweredActive = true
    const pierceNegated = Boolean(
      e.formal && e.name === '棱镜卫士' && i.trait === 'pierce' && (stat(e, '炫目') > 0 || stat(e, '虚弱') > 0),
    )
    if (i.trait === 'pierce') {
      trace.pierceActive = !pierceNegated
      if (pierceNegated) trace.pierceNegated = true
    }
    const d = attackValue(b, e, i, b.temperature, b.block, !mod(b, 'firstAttack'),
      b.rules === '重' && !living(b).some((x) => x.intents.some((move) => move.kind === 'attack')))
    const plannedHits = attackHits(e, i, b.temperature)
    trace.actualValue = d
    trace.actualHits = plannedHits
    if (e.name === '禁咒司书') s['禁咒'] = 0
    if (e.name === '星象仪偶') s['校准'] = 0
    if (i.trait === 'ignite') b.mods.oil = 0
    b.mods.firstAttack = 1
    const redirect = stat(e, '偏折') ? b.enemies[stat(e, '偏折') - 1] : undefined
    const hpBeforeAtk = b.hp
    const shieldBeforeAtk = b.shield
    for (
      let j = 0;
      j < plannedHits &&
      b.hp > 0 &&
      e.hp > 0;
      j++
    ) {
      trace.hits++
      if (redirect && redirect.hp > 0) {
        const rIdx = b.enemies.indexOf(redirect)
        const dealt = Math.floor(d * (redirect === e ? 0.75 : 1))
        trace.targets.add(rIdx)
        trace.hitTargets.push({ side: 'enemy', index: rIdx })
        trace.hitDetails.push({ side: 'enemy', index: rIdx, via: 'redirect', damage: dealt })
        const rh = redirect.hp
        const rBlk = redirect.block
        hit(redirect, dealt, false, trace.popups, rIdx)
        if (rh > redirect.hp) onEnemyHpLoss(b, redirect, rh - redirect.hp, trace.popups)
        checkCoilBlockDrop(redirect, rBlk)
        if (!redirect.hp) onEnemyDeath(b, redirect, trace.popups)
      } else if (mod(b, 'reflect')) {
        const eIdx = b.enemies.indexOf(e)
        trace.targets.add(eIdx)
        trace.hitTargets.push({ side: 'enemy', index: eIdx })
        trace.hitDetails.push({ side: 'enemy', index: eIdx, via: 'reflect', damage: d })
        trace.popups.push({ kind: 'counter', targetSide: 'enemy', targetIndex: eIdx,
          text: '折射反弹', element: '光' })
        const eh0 = e.hp
        const eBlk = e.block
        hit(e, d, false, trace.popups, eIdx)
        if (eh0 > e.hp) onEnemyHpLoss(b, e, eh0 - e.hp, trace.popups)
        checkCoilBlockDrop(e, eBlk)
        if (!e.hp) onEnemyDeath(b, e, trace.popups)
        b.mods.reflect = 0
      } else {
        trace.hitPlayer = true
        trace.hitTargets.push({ side: 'player' })
        trace.hitDetails.push({ side: 'player', damage: d })
        const blockShred = i.trait === 'ram_shred' ? 2 : 1
        const unblockable = i.name === '审判光矛' || (i.trait === 'pierce' && !pierceNegated) || whiteHot
        const requiredBlock = blockShred === 2 ? Math.max(0, d * 2 - 1) : d
        const fullBlockPositive = !unblockable && d > 0 && b.block >= requiredBlock
        const reflected = !unblockable && b.field === '反震力场阵' && b.block >= requiredBlock
        const parry = !unblockable && b.rules === '力' && b.block >= requiredBlock && !mod(b, 'parry')
        const stance = watched && j === 0 && fullBlockPositive
        const berserkerBreak =
          e.formal &&
          e.eliteKind === 'berserker' &&
          i.trait === 'axe_light' &&
          fullBlockPositive &&
          !stat(e, '本轮已破二')
        const bBlk = b.block,
          bSh = b.shield,
          bHp = b.hp
        incoming(b, d, unblockable, false, blockShred)
        trace.playerHitSteps.push({
          hitIndex: j,
          damage: d,
          beforeBlock: bBlk,
          afterBlock: b.block,
          beforeShield: bSh,
          afterShield: b.shield,
          beforeHp: bHp,
          afterHp: b.hp,
          shieldGate: bSh > 0 && b.shield === 0 && b.hp < bHp,
        })
        if (berserkerBreak) {
          s['本轮已破二'] = 1
          s['破势'] = 1
          const hIdx = e.intents.findIndex((m) => m.trait === 'axe_heavy')
          if (hIdx >= 0) {
            emit?.('parry_break', e, '力', e.intents[hIdx])
            e.intents.splice(hIdx, 1)
          }
          trace.popups.push({
            kind: 'parry',
            targetSide: 'enemy',
            targetIndex: b.enemies.indexOf(e),
            element: '力',
            text: '挡一破二·破势！',
          })
        }
        if (stance) {
          const eh0 = e.hp
          const eBlk = e.block
          const eIdx = b.enemies.indexOf(e)
          hit(e, 12 + Math.min(10, d), false, trace.popups, eIdx)
          if (eh0 > e.hp) onEnemyHpLoss(b, e, eh0 - e.hp, trace.popups)
          checkCoilBlockDrop(e, eBlk)
          if (!e.hp) onEnemyDeath(b, e, trace.popups)
          parried = true
          trace.popups.push({ kind: 'parry', targetSide: 'enemy', targetIndex: eIdx,
            text: '架返命中', element: '力' })
        }
        if (parry) {
          trace.popups.push({ kind: 'parry', targetSide: 'player', text: '完全格挡', element: '力' })
          b.mods.parry = 1
          inc(b.mods, 'moment', 2)
        }
        if (reflected) {
          const eIdx = b.enemies.indexOf(e)
          trace.popups.push({ kind: 'counter', targetSide: 'enemy', targetIndex: eIdx,
            text: '力场反震', element: '力' })
          const eh0 = e.hp
          const eBlk = e.block
          hit(e, Math.floor(0.6 * d), false, trace.popups, eIdx)
          if (eh0 > e.hp) onEnemyHpLoss(b, e, eh0 - e.hp, trace.popups)
          checkCoilBlockDrop(e, eBlk)
          if (!e.hp) onEnemyDeath(b, e, trace.popups)
          inc(s, '内伤', 2)
        }
      }
    }
    const dealtPastBlock = b.hp < hpBeforeAtk || b.shield < shieldBeforeAtk
    if (i.trait === 'hit_debt' && dealtPastBlock) {
      inc(b.mods, 'pending', 1)
      trace.popups.push({ targetSide: 'player', kind: 'mana', element: '电', text: '命中锁魔 −1' })
    }
    if (e.formal && e.eliteKind === 'tempest' && dealtPastBlock && !stat(e, '本轮已抢拍')) {
      s['本轮已抢拍'] = 1
      if (e.intents.length) {
        s['抢拍就绪'] = 1
        trace.popups.push({
          targetSide: 'enemy',
          targetIndex: b.enemies.indexOf(e),
          kind: 'status',
          element: '风',
          text: '漏挡·下招抢拍',
        })
      }
    }
    s['炫目'] = 0
    s['偏折'] = 0
    if (i.element === '火') shiftTemp(1)
    if (i.element === '冰') shiftTemp(-1)
  } else if (i.kind === 'block') {
    const gv = guardValue(e, ally, i)
    trace.actualValue = gv
    trace.actualHits = 1
    ally.block += gv
    if (e.formal && e.name === '磁暴导体' && i.trait === 'solo_charge' && living(b).length === 1 && !stat(e, '已停机')) {
      inc(s, '导电蓄能', 50)
      trace.popups.push({ targetSide: 'enemy', targetIndex: b.enemies.indexOf(e), kind: 'status', element: '电', amount: 50, text: '独自自充 +50%' })
      if (stat(e, '导电蓄能') >= 100) triggerConductorShutdown(b, e, emit, trace.popups)
    }
  } else if (i.kind === 'heal') {
    trace.actualHits = 1
    if (!stat(ally, '禁疗')) {
      const gained = Math.min(i.value, Math.max(0, ally.maxHp - ally.hp))
      ally.hp += gained
      trace.actualValue = gained
    } else {
      trace.actualValue = i.value
      trace.healBlocked = true
      trace.popups.push({ kind: 'blocked_heal', targetSide: 'enemy', targetIndex: b.enemies.indexOf(ally),
        amount: Math.min(i.value, ally.maxHp - ally.hp), text: '禁疗', element: i.element })
    }
  } else {
    trace.actualHits = 1
    if (i.trait === 'block_tax') {
      // actualValue already set above
    } else if (ally.formal && ally.name === '活体魔典') {
      const cap = grimoirePowerCap(b.level)
      const gained = Math.max(0, Math.min(cap, ally.power + i.value) - ally.power)
      ally.power += gained
      trace.actualValue = gained
      if (gained < i.value) trace.tempCapped = true
    } else {
      trace.actualValue = i.value
      ally.power += i.value
      if ((i.trait === 'drum_rally' || (e.name === '战鼓激励者' && i.ally)) && ally !== e && i.value > 0) {
        inc(ally.status, '鼓舞力量', i.value)
      }
    }
    if (e.formal && e.name === '磁暴导体' && i.trait === 'solo_charge' && living(b).length === 1 && !stat(e, '已停机')) {
      inc(s, '导电蓄能', 50)
      trace.popups.push({ targetSide: 'enemy', targetIndex: b.enemies.indexOf(e), kind: 'status', element: '电', amount: 50, text: '独自自充 +50%' })
      if (stat(e, '导电蓄能') >= 100) triggerConductorShutdown(b, e, emit, trace.popups)
    }
  }
  if (e.formal && e.name === '霜晶幼灵' && e.hp > 0 && !stat(e, '本轮已覆霜')) {
    s['本轮已覆霜'] = 1
    if (coldAtStart) {
      const coverTarget =
        living(b)
          .filter((x) => x !== e)
          .sort((a, z) => {
            const diff = a.hp * z.maxHp - z.hp * a.maxHp
            return diff !== 0 ? diff : b.enemies.indexOf(a) - b.enemies.indexOf(z)
          })[0] ?? e
      const coverAmt = frostlingCoverBlock(b.level)
      coverTarget.block += coverAmt
      const coverIdx = b.enemies.indexOf(coverTarget)
      trace.frostCoverIndex = coverIdx
      trace.frostCoverBlock = coverAmt
      if (i.kind !== 'attack') trace.targets.add(coverIdx)
      trace.popups.push({
        targetSide: 'enemy',
        targetIndex: coverIdx,
        kind: 'block',
        element: '冰',
        amount: coverAmt,
        text: '低温覆挡 +' + coverAmt,
      })
    }
  }
  if (i.element && mod(b, 'storm')) shiftTemp(i.element === '火' ? 2 : 1)
  if (stat(e, '引燃')) inc(s, '引燃', -1)
  lag(b, e, emit, trace.popups)
  if (b.field === '酸雨侵蚀阵') {
    const eh0 = e.hp
    hit(e, Math.floor(stat(e, '侵蚀') / 2), true)
    if (eh0 > e.hp) onEnemyHpLoss(b, e, eh0 - e.hp, trace.popups)
    if (!e.hp) onEnemyDeath(b, e, trace.popups)
  }
  if (watched) return parried ? '架返命中' : '架势落空'
}
export function nextRound(b: Battle) {
  b.lastTransitionEvents = undefined
  const aliveBeforeEndDot = new Set(b.enemies.filter((e) => e.hp > 0).map((e) => e.entityId))
  const oldW = width(b)
  b.pointer = (b.pointer + oldW) % b.book.length
  delete b.borrowActive
  b.book = undissolvedPages(b)
  if (!b.book.length) throw new Error('法术书意外为空')
  b.pointer %= b.book.length
  b.round++
  b.block = 0
  b.lock = 0
  b.windowExtra = 0
  b.anchors = b.nextAnchors
  b.nextAnchors = []
  b.mods.locked = mod(b, 'pending') + Number(b.field === '超频谐振阵')
  b.mods.pending = 0
  b.maxMana = Math.max(1, b.stats.mana - mod(b, 'locked'))
  b.mana = b.maxMana + mod(b, 'nextMana')
  b.shield += mod(b, 'nextShield')
  b.mods.discount = mod(b, 'nextDiscount')
  b.mods.blockTax = mod(b, 'nextBlockTax')
  b.mods.moment = b.field === '反震力场阵' ? Math.floor(mod(b, 'moment') / 2) : 0
  for (const key of Object.keys(b.mods))
    if (
      /^(sleep|discount.|prev|dissolve)/.test(key) ||
      [
        'purity',
        'magnet',
        'coil',
        'conduct',
        'plasma',
        'storm',
        'nextQuick',
        'nextFire',
        'nextMana',
        'nextShield',
        'nextDiscount',
        'nextBlockTax',
        'plague',
        'breeze',
        'reflect',
      ].includes(key)
    )
      delete b.mods[key]
  b.mods.surge = Math.max(0, mod(b, 'surge') - 1)
  const resting = b.rules === '火' ? b.level + 1 : b.rules === '冰' ? -b.level - 1 : 0
  const dist = resting - b.temperature
  if (!mod(b, 'noCool'))
    temp(b, Math.sign(dist) * Math.min(Math.abs(dist), Math.abs(b.temperature) >= 6 ? 2 : 1))
  b.mods.noCool = 0
  if (b.field === '超频谐振阵') b.mods.charge = Math.min(6, mod(b, 'charge') + 1)
  if (b.field === '奇点引力阵')
    inc(
      b.mods,
      'gravity',
      b.book.reduce((a, c) => a + c.pages, 0),
    )
  if (b.field === '焚天余烬阵') {
    temp(b, 2)
    if (b.round - mod(b, 'fieldStart') >= 4) {
      for (const x of living(b)) {
        const bh = x.hp
        hit(x, Math.floor(mod(b, 'fireTotal') * 0.8))
        if (bh > x.hp) onEnemyHpLoss(b, x, bh - x.hp, undefined, b.round - 1)
        if (!x.hp) onEnemyDeath(b, x)
      }
      b.field = '余烬已尽'
    }
  }
  const scribedPrev = b.lastManualCard
  b.lastManualCard = undefined
  // Phase A: Settle ALL end-of-round DoTs first before twin revives or mother splits.
  for (const e of living(b)) {
    if (stat(e, '蔓延') && !e.block) {
      inc(e.status, '侵蚀', Math.ceil(stat(e, '侵蚀') / 2))
      const bh = e.hp
      hit(e, stat(e, '侵蚀'), true)
      if (bh > e.hp) onEnemyHpLoss(b, e, bh - e.hp, undefined, b.round - 1)
    }
    const fire = stat(e, '焚烧') + stat(e, '火毒')
    if (fire && e.hp > 0) {
      const bh = e.hp
      hit(e, fire, true)
      if (bh > e.hp) onEnemyHpLoss(b, e, bh - e.hp, undefined, b.round - 1)
      inc(b.mods, 'fireTotal', fire)
      e.status['焚烧'] = Math.max(0, stat(e, '焚烧') - 1)
    }
    for (let k = 0; k < stat(e, '引燃') && e.hp > 0; k++) {
      const bh = e.hp
      hit(e, Math.ceil(e.hp * 0.1), true)
      if (bh > e.hp) onEnemyHpLoss(b, e, bh - e.hp, undefined, b.round - 1)
    }
    if (!e.hp) {
      onEnemyDeath(b, e)
      e.intents = []
    }
  }
  // Phase B: If DoTs (or death spray) ended the battle, stop without reviving twins or splitting mother.
  if (!b.hp || !b.enemies.some((e) => e.hp > 0)) {
    for (const e of b.enemies) {
      if (e.formal && e.eliteKind === 'twins') e.status['残镜'] = 0
      if (!e.hp) e.intents = []
    }
    return
  }
  // Phase C: Twin Mirrors revive (only if at least one twin survived end-of-round DoTs).
  const events: BattleTransitionEvent[] = []
  const revivedTwins = new Set<Enemy>()
  if (b.enemies.some((x) => x.formal && x.eliteKind === 'twins' && x.hp > 0)) {
    for (const e of b.enemies) {
      if (e.formal && e.eliteKind === 'twins' && e.hp <= 0 && stat(e, '剩余复生') > 0) {
        const revivesBefore = stat(e, '剩余复生')
        const nextLeft = revivesBefore - 1
        e.hp = Math.ceil(e.maxHp / 2)
        e.block = 0
        e.power = 0
        e.deferred = []
        e.status = { 剩余复生: nextLeft }
        e.intents = structuredClone(e.script[(b.round - 1) % e.script.length])
        revivedTwins.add(e)
        events.push({
          kind: 'revive',
          entityId: e.entityId ?? '',
          name: e.name,
          hp: e.hp,
          revivesBefore,
          revivesAfter: nextLeft,
          diedInEndDot: aliveBeforeEndDot.has(e.entityId),
        })
      }
    }
  }
  // Phase D: Venom Mother split (strictly < 50% HP after DoTs; mother departs & old deferred/intents discarded).
  const freshSpawned = new Set<Enemy>()
  for (let i = b.enemies.length - 1; i >= 0; i--) {
    const e = b.enemies[i]
    if (e.formal && e.eliteKind === 'mother' && e.hp > 0 && e.hp < e.maxHp / 2) {
      const preSplitHp = e.hp
      const children = spawnMotherChildren(b, e)
      for (const ch of children) {
        ch.intents = structuredClone(ch.script[0])
        freshSpawned.add(ch)
      }
      b.enemies.splice(i, 1, ...children)
      events.push({
        kind: 'split',
        sourceEntityId: e.entityId ?? '',
        sourceName: e.name,
        preSplitHp,
        childEntityIds: children.map((ch) => ch.entityId ?? ''),
        childNames: children.map((ch) => ch.name),
        childHps: children.map((ch) => ch.hp),
      })
    }
  }
  // Phase E: Standard next-round refresh for surviving existing enemies.
  for (const e of living(b)) {
    if (revivedTwins.has(e) || freshSpawned.has(e)) continue
    if (e.formal && e.name === '星象仪偶') {
      e.status['校准'] = stat(e, '本轮失血') === 0 ? 3 + b.level : 0
    }
    e.block = e.name === '冻土重盾兵' ? Math.floor(e.block / 2) : 0
    e.status['本轮失血'] = 0
    e.status['本轮已熄火'] = 0
    e.status['本轮已代承'] = 0
    e.status['本轮已破二'] = 0
    e.status['破势'] = 0
    e.status['抢拍就绪'] = 0
    e.status['本轮已抢拍'] = 0
    e.status['首动先制'] = 0
    e.status['本轮已追风'] = 0
    e.status['本轮已反噬'] = 0
    e.status['绝缘盾'] = 0
    e.status['本轮已解冻推迟'] = 0
    e.status['已停机'] = 0
    e.status['本轮已覆霜'] = 0
    if (e.name === '禁咒司书') e.status['禁咒'] = 0
    if (e.formal && e.name === '活体魔典') {
      e.power = Math.min(grimoirePowerCap(b.level), e.power + b.growth + 1)
    } else {
      e.power += b.growth
    }
    const scriptIdx =
      e.formal && e.eliteKind === 'sentinel' && stat(e, '苏醒') > 0
        ? Math.max(0, b.round - stat(e, '苏醒轮') - 1) % e.script.length
        : (b.round - 1) % e.script.length
    e.intents = structuredClone(e.script[scriptIdx]).concat(e.deferred ?? [])
    e.deferred = []
    if (e.name === '铜缆哨兵' && !e.intents.some((m) => m.name === '铜拳重击')) {
      e.status['蓄电'] = 0
      e.status['蓄电伤害'] = 0
    }
    if (e.formal && e.eliteKind === 'coil' && b.round % 2 === 0 && e.intents.some((m) => m.trait === 'mag_storm')) {
      e.block = coilShieldAmount(b.level)
      e.status['绝缘盾'] = 1
    }
    if (e.formal && e.eliteKind === 'scribe') {
      e.scribedCard = scribedPrev ? { ...scribedPrev } : undefined
      if (e.scribedCard) {
        e.intents.unshift({
          name: '墨弹·' + e.scribedCard.tier,
          kind: 'attack',
          value: scribeInkDamage(e.scribedCard.tier, b.level),
          element: '魔',
          tier: e.scribedCard.tier,
          scribeSource: e.scribedCard.name,
        })
      }
    }
    if (stat(e, '休眠')) e.intents = []
    if (stat(e, '短路')) e.intents.shift()
    for (const key of ['冻结', '冰封', '禁疗', '推迟', '短路', '休眠', '蔓延']) e.status[key] = 0
    for (const key of ['免疫', '抗冻', '虚弱', '重压', '易碎']) e.status[key] = Math.max(0, stat(e, key) - 1)
    e.status['内伤'] = Math.floor(stat(e, '内伤') / 2)
    e.status['麻痹'] = Math.floor(stat(e, '麻痹') * 0.75)
    if (b.field === '酸雨侵蚀阵') inc(e.status, '侵蚀', Math.max(2, Math.ceil(stat(e, '侵蚀') * 0.25)))
    else if (!stat(e, '永蚀')) e.status['侵蚀'] = Math.max(0, stat(e, '侵蚀') - 1)
    const coldDecay = b.field === '永冬凛域阵' ? -15 : stat(e, '冰毒') ? 0 : 10
    e.status['冰冻'] = clamp(stat(e, '冰冻') - coldDecay + stat(e, '冰毒') * 4, 0, 100)
  }
  b.sentinelSleepActive = living(b).some((x) => x.formal && x.eliteKind === 'sentinel' && stat(x, '沉睡') > 0)
  const echoes = b.echoes.filter((x) => x.round === b.round)
  b.echoes = b.echoes.filter((x) => x.round > b.round)
  for (const echo of echoes) {
    if (!b.hp || !living(b).length) break
    cast(b, echo.card, echo.target, { beat: 1, idx: 0, tail: false, aux: '', echo: true }, echo.scale)
  }
  if (events.length) {
    for (const ev of events) {
      if (ev.kind === 'split') {
        ev.childHps = ev.childEntityIds.map((cid) => b.enemies.find((x) => x.entityId === cid)?.hp ?? 0)
      } else if (ev.kind === 'revive') {
        const revived = b.enemies.find((x) => x.entityId === ev.entityId)
        if (revived) ev.hp = revived.hp
      }
    }
    b.lastTransitionEvents = events
  }
  applyWeaverFreeze(b)
  if (!b.enemies[b.target]?.hp || isShooterProtected(b, b.enemies[b.target])) {
    b.target = pickDefaultTarget(b)
  }
  b.queueSlots = []
  delete b.activeHoleId
  delete b.queueNotice
}
const controlStatuses = ['冰冻', '滞缓', '麻痹', '推迟', '偏折']
const sealStatuses = ['冻结', '冰封', '禁疗', '休眠', '短路']
const buffStatuses = ['镜面', '免疫', '抗冻', '禁咒', '校准', '力量']
const debuffStatuses = ['电涌', '焚烧', '引燃', '侵蚀', '易碎', '虚弱', '重压', '炫目', '内伤', '火毒', '冰毒', '永蚀', '蔓延']
const quietBadgeKeys = new Set([
  '炉温',
  '增幅上限',
  '未拓墨',
  '校准中',
  '待缩壳',
  '已缩壳',
  '苏醒进度',
  '先手蓄势',
  '蓄能待发',
  '冻页',
  '冻页已解',
  '追风进度',
  '低温覆霜',
  '鼓舞',
  '前排掩护',
  '绝缘盾',
  '首动先制',
  '已抢拍',
  '已反噬',
  '已追风',
  '导电蓄能',
  '可复生',
  '末镜',
  '分裂阈值',
  '分裂预警',
  '不可再裂',
  '应急回血',
  '已应急回血',
])
function badge(key: string, value: number, tone: StatusBadgeView['tone']): StatusBadgeView {
  const unit = ['冰冻', '滞缓', '麻痹'].includes(key) ? '%' : undefined
  const label = tone === 'seal' && value === 1 ? key
    : key + ' ' + ((key === '力量' || key === '校准') && value > 0 ? '+' : '') + value + (unit ?? '')
  return { key, value, unit, tone, label }
}
export function enemyBadges(e: Enemy, b?: Battle) {
  const badges: StatusBadgeView[] = []
  if (e.formal && e.eliteKind === 'furnace') {
    if (stat(e, '本轮已熄火')) {
      badges.push({ key: '熄火', value: 1, tone: 'control', label: '本轮已熄火' })
    } else if (b && b.temperature >= 5) {
      badges.push({ key: '白热', value: 1, tone: 'buff', label: `白热 +${b.temperature}≥+5` })
    } else {
      badges.push({ key: '炉温', value: 1, tone: 'debuff', label: '白热需≥+5' })
    }
  }
  if (e.formal && e.eliteKind === 'scribe') {
    if (e.scribedCard) {
      badges.push({
        key: '已拓',
        value: 1,
        tone: 'buff',
        label: `已拓：${e.scribedCard.name}（${e.scribedCard.tier}）`,
      })
    } else {
      badges.push({ key: '未拓墨', value: 1, tone: 'control', label: '未拓墨' })
    }
  }
  if (e.formal && e.eliteKind === 'sentinel') {
    const th = e.wakeThreshold ?? Math.ceil(e.maxHp * 0.25)
    const lost = Math.min(th, stat(e, '累计失血'))
    if (stat(e, '沉睡') > 0) {
      badges.push({ key: '沉睡', value: 1, tone: 'control', label: '沉睡·缩窗' })
      badges.push({ key: '苏醒进度', value: lost, tone: 'debuff', label: `苏醒 ${lost}/${th}` })
    } else if (stat(e, '苏醒') > 0) {
      badges.push({ key: '苏醒', value: 1, tone: 'buff', label: '已苏醒' })
    }
  }
  if (e.formal && e.eliteKind === 'berserker') {
    if (stat(e, '破势') > 0) {
      badges.push({ key: '破势', value: 1, tone: 'debuff', label: '破势·受创+40%' })
    }
  }
  if (e.formal && e.eliteKind === 'tempest') {
    if (stat(e, '抢拍就绪') > 0) {
      badges.push({ key: '抢拍', value: 1, tone: 'buff', label: '下招抢拍' })
    } else if (stat(e, '本轮已抢拍') > 0) {
      badges.push({ key: '已抢拍', value: 1, tone: 'control', label: '本轮已抢拍' })
    }
  }
  if (e.formal && e.eliteKind === 'coil') {
    if (stat(e, '本轮已反噬') > 0) {
      badges.push({ key: '已反噬', value: 1, tone: 'control', label: '本轮已反噬' })
    } else if (stat(e, '绝缘盾') > 0 && e.block > 0) {
      badges.push({ key: '绝缘盾', value: e.block, tone: 'buff', label: `绝缘盾 ${e.block}` })
    } else if (b && b.round % 2 === 1) {
      badges.push({ key: '蓄能待发', value: 1, tone: 'control', label: '下轮磁暴' })
    }
  }
  if (e.formal && e.eliteKind === 'weaver' && b?.frozenPageUid) {
    const locked = !b.frozenPageThawed && isFrozenPageLocked(b)
    if (locked) {
      const cardName = b.book.find((c) => c.uid === b.frozenPageUid)?.name ?? '末页'
      badges.push({ key: '冻页', value: 1, tone: 'buff', label: `冻页：${cardName}` })
    } else {
      badges.push({ key: '冻页已解', value: 1, tone: 'control', label: '已解冻' })
    }
  }
  if (e.formal && e.eliteKind === 'twins') {
    const revLeft = stat(e, '剩余复生')
    if (e.hp <= 0 && stat(e, '残镜') > 0 && revLeft > 0) {
      badges.push({ key: '残镜', value: revLeft, tone: 'control', label: `残镜·复生(${revLeft})` })
    } else if (e.hp > 0) {
      if (revLeft > 0) {
        badges.push({ key: '可复生', value: revLeft, tone: 'buff', label: `复生余 ${revLeft}次` })
      } else {
        badges.push({ key: '末镜', value: 1, tone: 'debuff', label: '不可再复生' })
      }
    }
  }
  if (e.formal && e.eliteKind === 'mother' && e.hp > 0) {
    const halfCeil = Math.ceil(e.maxHp / 2)
    if (e.hp < e.maxHp / 2) {
      const splitTxt = e.hp === 1 ? '轮末分裂 →1' : `轮末分裂 ${Math.ceil(e.hp / 2)}+${Math.floor(e.hp / 2)}`
      badges.push({ key: '分裂预警', value: 1, tone: 'debuff', label: splitTxt })
    } else {
      badges.push({ key: '分裂阈值', value: halfCeil, tone: 'control', label: `＜${halfCeil} 轮末分裂` })
    }
  }
  if (e.formal && e.eliteKind === 'mother_child') {
    badges.push({ key: '不可再裂', value: 1, tone: 'control', label: '不可再裂' })
  }
  if (e.formal && e.name === '酸蚀史莱姆') {
    if (stat(e, '已应急回血') > 0) {
      badges.push({ key: '已应急回血', value: 1, tone: 'control', label: '已应急回血' })
    } else {
      const healAmt = acidSlimeEmergencyHeal(b?.level ?? 1)
      badges.push({ key: '应急回血', value: healAmt, tone: 'buff', label: `＜${Math.ceil(e.maxHp / 2)} 回血+${healAmt}` })
    }
  }
  if (e.formal && e.name === '铁拳斗奴' && stat(e, '本轮失血') === 0) {
    badges.push({ key: '先手蓄势', value: 4, tone: 'buff', label: '未失血 +4' })
  }
  if (e.formal && e.name === '疾风隼妖' && stat(e, '首动先制') > 0) {
    badges.push({ key: '首动先制', value: 1, tone: 'buff', label: '首动先制' })
  }
  if (e.formal && e.name === '气旋行者') {
    if (stat(e, '本轮已追风') > 0) {
      badges.push({ key: '已追风', value: 1, tone: 'control', label: '本轮已追风' })
    } else {
      const mc = b
        ? b.queue.filter((q) => {
            if (q.derived) return false
            const c = q.spell ?? source(b, q.uid)
            return Boolean(c && defs[c.name].pool !== 'law')
          }).length
        : 0
      badges.push({
        key: '追风进度',
        value: Math.min(4, mc),
        tone: mc >= 4 ? 'buff' : 'control',
        label: `追风 ${Math.min(4, mc)}/4`,
      })
    }
  }
  if (b && isShooterProtected(b, e)) {
    badges.push({ key: '前排掩护', value: 1, tone: 'buff', label: '前排掩护' })
  }
  if (stat(e, '蓄电') > 0) {
    const th = 4 + 4 * (b?.level ?? 1)
    const dealt = Math.min(th, stat(e, '蓄电伤害'))
    badges.push({
      key: '蓄电',
      value: 1,
      tone: dealt >= th ? 'control' : 'buff',
      label: `蓄电 ${dealt}/${th}`,
    })
  }
  if (e.formal && e.name === '磁暴导体') {
    if (stat(e, '已停机') > 0) {
      badges.push({ key: '已停机', value: 1, tone: 'seal', label: '已停机' })
    } else {
      const pct = stat(e, '导电蓄能')
      badges.push({
        key: '导电蓄能',
        value: pct,
        unit: '%',
        tone: pct >= 75 ? 'debuff' : 'buff',
        label: `导电 ${pct}%`,
      })
    }
  }
  if (e.formal && e.name === '霜晶幼灵' && !stat(e, '本轮已覆霜')) {
    const coverAmt = frostlingCoverBlock(b?.level ?? 1)
    if (b && b.temperature <= -2) {
      badges.push({ key: '低温覆霜', value: coverAmt, tone: 'buff', label: `首动覆挡 +${coverAmt}` })
    } else {
      badges.push({ key: '低温覆霜', value: 0, tone: 'control', label: '温≤-2覆挡' })
    }
  }
  if (stat(e, '鼓舞力量') > 0) {
    badges.push({ key: '鼓舞', value: stat(e, '鼓舞力量'), tone: 'buff', label: `鼓舞 +${stat(e, '鼓舞力量')}` })
  }
  if (e.formal && e.name === '灰烬盾卫' && !stat(e, '本轮已代承')) {
    if (b && living(b).length > 1) {
      badges.push({ key: '代承', value: 1, tone: 'buff', label: '代承就绪' })
    } else {
      badges.push({ key: '自护', value: 1, tone: 'buff', label: '自护就绪' })
    }
  }
  if (e.formal && e.name === '活体魔典') {
    const cap = grimoirePowerCap(b?.level ?? 1)
    badges.push({
      key: '增幅上限',
      value: e.power,
      tone: e.power >= cap ? 'control' : 'buff',
      label: `增幅 ${e.power}/${cap}`,
    })
  }
  if (e.formal && e.name === '星象仪偶' && stat(e, '本轮失血') === 0) {
    badges.push({ key: '校准中', value: 1, tone: 'control', label: '未失血·待校准' })
  }
  if (e.formal && e.name === '陨铁重甲兽') {
    if (!stat(e, '蜷缩过')) {
      badges.push({ key: '待缩壳', value: 1, tone: 'buff', label: '首失血缩壳' })
    } else {
      badges.push({ key: '已缩壳', value: 1, tone: 'control', label: '已缩壳' })
    }
  }
  for (const [key, value] of Object.entries(e.status)) {
    if (value <= 0) continue
    if (controlStatuses.includes(key)) badges.push(badge(key, value, 'control'))
    else if (sealStatuses.includes(key)) badges.push(badge(key, value, 'seal'))
    else if (buffStatuses.includes(key)) badges.push(badge(key, value, 'buff'))
    else if (debuffStatuses.includes(key)) badges.push(badge(key, value, 'debuff'))
  }
  if (e.power) badges.push(badge('力量', e.power, e.power > 0 ? 'buff' : 'debuff'))
  return badges
}
const playerEffects: Record<string, [string, StatusBadgeView['tone']]> = {
  moment: ['动量', 'buff'], purity: ['临时纯度', 'buff'], pending: ['待锁过载', 'debuff'],
  locked: ['过载', 'debuff'], oil: ['涂油', 'debuff'], nextMana: ['下轮额外魔力', 'buff'],
  nextShield: ['下轮护盾', 'buff'], nextFire: ['下张火伤', 'buff'], discount: ['减费', 'buff'],
  nextQuick: ['下张快速', 'buff'], reflect: ['折射', 'buff'], surge: ['电能涌动', 'buff'],
  magnet: ['偏转磁场', 'buff'], coil: ['跃迁线圈', 'buff'], conduct: ['超导', 'buff'],
  plasma: ['等离子弧', 'buff'], storm: ['爆燃飓风', 'buff'], breeze: ['疾风骤雨', 'buff'],
  plague: ['击杀传染', 'buff'], gravity: ['引力势能', 'buff'], charge: ['阵法蓄能', 'buff'],
  nextDiscount: ['下轮减费', 'buff'], blockTax: ['首挡压制', 'debuff'], nextBlockTax: ['下轮首挡压制', 'debuff'],
}
export function playerBadges(b: Battle) {
  const badges = Object.entries(b.mods).flatMap(([key, value]) => {
    const effect = playerEffects[key]
    return value > 0 && effect ? [badge(effect[0], value, effect[1])] : []
  })
  if (b.mods.riposteRound === b.round) badges.push(badge('架返', 1, 'buff'))
  return badges
}

export function snapshot(b: Battle): BeatSnapshot {
  return {
    hp: b.hp, maxHp: 10, shield: b.shield, block: b.block, temperature: b.temperature, mana: b.mana,
    playerStatuses: playerBadges(b),
    enemies: b.enemies.map((e, index) => ({
      index,
      entityId: e.entityId ?? 'e' + (index + 1),
      name: e.name,
      art: e.art,
      plaque: e.formal ? e.plaque : undefined,
      elite: e.formal && e.elite ? true : undefined,
      hp: e.hp,
      maxHp: e.maxHp,
      block: e.block,
      power: e.power,
      status: enemyStatus(e),
      statuses: enemyBadges(e, b),
    })),
  }
}

// Damage/heal amounts are actual HP lost/gained. Protection, mana, temperature and stack
// changes have signed amounts. A blocked heal or parry is recorded at its rule branch.
export function recordBeat(b: Battle, steps: Beat[], before: BeatSnapshot, beat: Beat) {
  const after = snapshot(b)
  const popups = beat.popups ?? []
  function delta(targetSide: StepPopup['targetSide'], targetIndex: number | undefined,
    kind: StepPopup['kind'], label: string, from: number, to: number, unit = '') {
    if (to === from) return
    const change = to - from
    popups.push({ targetSide, targetIndex, element: beat.element, kind,
      amount: kind === 'damage' ? -change : change,
      text: label + (change > 0 ? '+' : '') + change + unit })
  }
  function health(side: 'player' | 'enemy', index: number | undefined, from: number, to: number) {
    delta(side, index, to < from ? 'damage' : 'heal', '生命', from, to)
  }
  function statuses(side: 'player' | 'enemy', index: number | undefined, from: StatusBadgeView[], to: StatusBadgeView[]) {
    for (const status of to) {
      if (quietBadgeKeys.has(status.key)) continue
      const old = from.find((x) => x.key === status.key)
      delta(side, index, 'status', status.key, old?.value ?? 0, status.value, status.unit)
    }
    // Spending the pending bonus is already reflected in the new mana pool.
    for (const old of from) {
      if (quietBadgeKeys.has(old.key)) continue
      if (!(beat.turnStart && old.key === playerEffects.nextMana[0]) && !to.some((x) => x.key === old.key))
        delta(side, index, 'status', old.key, old.value, 0, old.unit)
    }
  }
  health('player', undefined, before.hp, after.hp)
  delta('player', undefined, 'block', '格挡', before.block, after.block)
  delta('player', undefined, 'shield', '护盾', before.shield, after.shield)
  delta('player', undefined, 'mana', '魔力', before.mana, after.mana)
  delta('field', undefined, 'temp', '场温', before.temperature, after.temperature)
  statuses('player', undefined, before.playerStatuses ?? [], after.playerStatuses ?? [])
  const beforeById = new Map<string, BeatEnemySnapshot>()
  for (const prev of before.enemies) {
    if (prev.entityId) beforeById.set(prev.entityId, prev)
  }
  for (const e of after.enemies) {
    const fallbackOld = before.enemies[e.index]
    const matched = e.entityId
      ? beforeById.get(e.entityId) ?? (!fallbackOld?.entityId ? fallbackOld : undefined)
      : fallbackOld
    if (!matched) {
      popups.push({
        targetSide: 'enemy',
        targetIndex: e.index,
        kind: 'status',
        element: '蚀',
        text: '分裂出生',
      })
      continue
    }
    if (matched.hp === 0 && e.hp > 0) {
      popups.push({
        targetSide: 'enemy',
        targetIndex: e.index,
        kind: 'heal',
        element: '光',
        amount: e.hp,
        text: '残镜复生 +' + e.hp,
      })
    } else {
      health('enemy', e.index, matched.hp, e.hp)
    }
    delta('enemy', e.index, 'block', '格挡', matched.block, e.block)
    statuses('enemy', e.index, matched.statuses, e.statuses)
  }
  const terminatesBattle = !after.hp ? 'loss' : after.enemies.every((e) => e.hp <= 0) ? 'win' : undefined
  steps.push({ ...beat, terminatesBattle, stepIndex: steps.length, sourceSide: beat.side, before, after, popups })
}
function releaseResonance(b: Battle, steps: Beat[], group: number, el: Element, c: Card, queueIndex?: number, emit?: QueueEvent, effects?: BeatQueueEffect[]) {
  if (!el || b.echoSpent) return
  const before = snapshot(b)
  const priorTemp = b.temperature
  const resPopups: StepPopup[] = []
  let detail = ''
  if (el === '火') {
    temp(b, 3)
    detail = '升温 3，全敌焚烧 +4'
  }
  if (el === '冰') {
    temp(b, -4)
    detail = '降温 4，全敌冰冻 +40%'
  }
  if (el === '电') detail = '全敌麻痹 +75%'
  if (el === '魔') {
    b.shield += 10
    detail = '护盾 +10'
  }
  if (el === '力') {
    b.block += 12
    detail = '格挡 +12'
  }
  if (el === '光') detail = '全敌炫目 +2'
  if (el === '重') detail = '全敌虚弱 3 回合'
  if (el === '风') {
    b.mods.nextMana = (b.mods.nextMana ?? 0) + 3
    detail = '下一回合魔力 +3'
  }
  if (el === '蚀') detail = '全敌侵蚀 +5'
  checkFurnaceQuench(b, priorTemp, emit, resPopups)
  if (b.frozenPageUid && !b.frozenPageThawed && b.temperature > priorTemp) {
    thawFrozenPage(b, emit, resPopups)
  }
  for (const e of living(b)) {
    if (el === '火') inc(e.status, '焚烧', 4)
    if (el === '冰') e.status['冰冻'] = Math.min(100, stat(e, '冰冻') + 40)
    if (el === '电') {
      if (!routeParalyze(b, e, 75, emit, resPopups)) {
        inc(e.status, '麻痹', 75)
        if (stat(e, '麻痹') >= 100) {
          inc(e.status, '麻痹', -100)
          pushDelay(b, e, '电', emit, resPopups)
        }
      }
    }
    if (el === '光') inc(e.status, '炫目', 2)
    if (el === '重') e.status['虚弱'] = Math.max(3, stat(e, '虚弱'))
    if (el === '蚀') inc(e.status, '侵蚀', 5)
  }
  b.echoSpent = true
  b.rules = el
  const enemies = ['火', '冰', '电', '光', '重', '蚀'].includes(el)
  recordBeat(b, steps, before, {
    queueEffects: effects?.length ? effects : undefined,
    actionKind: 'resonance', queueIndex, sourceCardUid: c.uid, sourceBaseName: c.name,
    targetSide: enemies ? 'all_enemies' : 'player',
    targetIndices: enemies ? living(b).map((x) => b.enemies.indexOf(x)) : [],
    popups: resPopups,
    actor: '外域',
    side: 'world',
    name: el + '域残响',
    group,
    target: '战场',
    detail,
    element: el,
  })
}
export interface IntentAudit {
  executed: boolean
  actualValue?: number
  actualHits?: number
  actualTempDelta?: number
  tempCapped?: boolean
  healBlocked?: boolean
  whiteHotActive?: boolean
  frostEmpoweredActive?: boolean
  pierceActive?: boolean
  pierceNegated?: boolean
  preemptive?: boolean
  snatched?: boolean
  frostCoverIndex?: number
  frostCoverBlock?: number
  actualTargetSide?: 'player' | 'enemy'
  actualTargetIndices?: number[]
  hitTargets?: HitTarget[]
  hitDetails?: HitDetail[]
  actualGroup?: number
  delayedFromGroups: number[]
  cancelledGroup?: number
  cancelKind?: EnemyIntentView['cancelKind']
  cancelledReason?: string
}
export function makeIntentAudit(b: Battle): IntentAudit[][] {
  return b.enemies.map((e) => e.intents.map(() => ({ executed: false, delayedFromGroups: [] })))
}
function mergeIntentPreview(b: Battle, faces: EnemyIntentView[][], audit: IntentAudit[][]) {
  b.enemies.forEach((e, owner) => {
    e.intents.forEach((i, slot) => {
      const face = faces[owner][slot]
      const rec = audit[owner][slot]
      if (!face || !rec) return
      if (rec.delayedFromGroups.length) face.delayedFromGroups = [...rec.delayedFromGroups]
      if (rec.executed) {
        face.effectiveValue = rec.actualValue ?? i.value
        face.effectiveHits = rec.actualHits ?? (i.hits ?? 1)
        face.actualTempDelta = rec.actualTempDelta
        face.tempCapped = rec.tempCapped || undefined
        face.healBlocked = rec.healBlocked || undefined
        face.whiteHotActive = rec.whiteHotActive || undefined
        face.frostEmpoweredActive = rec.frostEmpoweredActive || undefined
        face.pierceActive = rec.pierceActive
        face.pierceNegated = rec.pierceNegated || undefined
        face.preemptive = rec.preemptive || face.preemptive || undefined
        face.snatched = rec.snatched || face.snatched || undefined
        face.frostCoverIndex = rec.frostCoverIndex
        face.frostCoverBlock = rec.frostCoverBlock
        face.actualTargetSide = rec.actualTargetSide
        face.actualTargetIndices = rec.actualTargetIndices
        face.hitTargets = rec.hitTargets
        face.hitDetails = rec.hitDetails
        face.actualGroup = rec.actualGroup
        face.outcome = rec.delayedFromGroups.length ? 'delayed' : 'normal'
        face.previewCancelled = false
        if (face.previewState === 'cancelled') face.previewState = face.previewDelayed ? 'delayed' : 'upcoming'
        if (rec.healBlocked) face.previewNote = '受者被禁疗，无法回血'
        else if (face.snatched) face.previewNote = '漏挡触发抢拍：抢在你下一张普通牌前出手（快速牌仍保先手）'
        else if (face.preemptive) face.previewNote = '开战首动先制：抢在你首张普通牌前出手（快速牌仍保先手）'
        else if (face.outcome === 'delayed' && !face.previewNote) face.previewNote = '推迟至后拍'
      } else if (rec.cancelKind) {
        face.cancelledGroup = rec.cancelledGroup
        face.cancelKind = rec.cancelKind
        face.preemptive = undefined
        face.snatched = undefined
        if (rec.cancelKind === 'defer') {
          face.outcome = 'deferred'
          face.deferredToNextRound = true
          face.previewState = 'delayed'
          face.previewCancelled = false
          face.previewNote = rec.cancelledReason ?? '已移入下回合末'
        } else if (rec.cancelKind === 'dead') {
          face.outcome = 'cancelled_dead'
          face.previewState = 'cancelled'
          face.previewCancelled = true
          face.deferredToNextRound = false
          face.previewNote = rec.cancelledReason ?? '出手前就会倒下'
        } else {
          face.outcome = 'cancelled_counter'
          face.previewState = 'cancelled'
          face.previewCancelled = true
          face.deferredToNextRound = false
          face.previewNote = rec.cancelledReason ?? '已被取消'
        }
        if (rec.actualValue !== undefined) face.effectiveValue = rec.actualValue
        if (rec.actualHits !== undefined) face.effectiveHits = rec.actualHits
      } else {
        face.outcome = 'normal'
      }
      face.forecastDelta = face.effectiveValue - (i.trait === 'block_tax' ? blockTaxAmount(b.level) : i.value)
      face.shortEffect = formatIntentShortEffect(
        i,
        face.effectiveValue,
        face.effectiveHits,
        face.actualTempDelta,
        face.tempCapped,
        face.healBlocked,
        face.whiteHotActive,
        face.frostEmpoweredActive,
        face.pierceNegated,
      )
    })
  })
}
export function previewIntents(b: Battle, audit?: IntentAudit[][], preserveHoles = false): EnemyIntentView[][] {
  const faces = b.enemies.map((e) => intentSkeleton(e, b))
  let realAudit = audit
  if (!realAudit) {
    realAudit = makeIntentAudit(b)
    runQueue(structuredClone({ ...b, last: [] }), undefined, realAudit, preserveHoles)
  }
  runQueue(structuredClone({ ...b, last: [] }), faces, undefined, preserveHoles)
  mergeIntentPreview(b, faces, realAudit)
  return faces
}
export function enemyIntents(b: Battle, e: Enemy): EnemyIntentView[] {
  return previewIntents(b)[b.enemies.indexOf(e)] ?? []
}
export function resolve(b: Battle, audit?: IntentAudit[][], preserveHoles = false): Beat[] {
  return runQueue(b, undefined, audit, preserveHoles)
}
function runQueue(
  b: Battle,
  preview?: EnemyIntentView[][],
  audit?: IntentAudit[][],
  preserveHoles = false,
): Beat[] {
  const steps: Beat[] = []
  const queue: Entry[] = []
  const queueIndices = new Map<Entry, number>()
  if (preserveHoles && hasHoles(b)) {
    const slots = normalizeQueueSlots(b)
    slots.forEach((s, slotIndex) => {
      if (s.kind === 'card') {
        const entry = b.queue[s.qIndex]
        if (entry) {
          queue.push(entry)
          queueIndices.set(entry, s.qIndex)
        }
      } else {
        queue.push({ uid: '__hole__', target: 0, aux: '', cost: 0, holeId: s.id, holeSlotIndex: slotIndex })
      }
    })
  } else {
    b.queue.forEach((entry, slot) => {
      queue.push(entry)
      queueIndices.set(entry, slot)
    })
  }
  const initialIntents = b.enemies.map((e) => new Map(e.intents.map((i, slot) => [i, slot])))
  const aliveBefore = b.enemies.map((e) => e.hp > 0)
  // The marker occupies the next ordinary player slot. Keeping it in the scheduler
  // also preserves queue-length checks for freeze, delay, tail effects and generated cards.
  const marker: Entry = { uid: '', target: 0, aux: '', cost: 0 }
  if (preview) queue.push(marker)
  let clashGroup = Infinity
  const orders = b.enemies.map(() => 0)
  let effects: BeatQueueEffect[] = []
  let firstManualCard: { name: string; tier: CardView['tier'] } | undefined
  let manualCastCount = 0
  let group = 0,
    beat = 0,
    idx = 0
  const markDeadEnemies = () => {
    if (!audit) return
    b.enemies.forEach((foe, enemyIndex) => {
      if (aliveBefore[enemyIndex] && foe.hp <= 0) {
        aliveBefore[enemyIndex] = false
        for (const rem of foe.intents) {
          const slot = initialIntents[enemyIndex].get(rem)
          if (slot === undefined) continue
          const rec = audit[enemyIndex][slot]
          if (!rec.executed && rec.cancelledGroup === undefined) {
            rec.cancelledGroup = group
            rec.cancelKind = 'dead'
            const isRemnant =
              foe.formal &&
              foe.eliteKind === 'twins' &&
              stat(foe, '剩余复生') > 0 &&
              b.enemies.some((x) => x !== foe && x.formal && x.eliteKind === 'twins' && x.hp > 0)
            rec.cancelledReason = isRemnant
              ? '已化残镜（另一面活至轮末则下轮初复生）'
              : '出手前就会倒下'
          }
        }
      }
    })
  }
  const emit: QueueEvent = (kind, enemy, element, intent, other) => {
    const enemyIndex = b.enemies.indexOf(enemy)
    const slots = initialIntents[enemyIndex]
    const intentIndex = intent && slots.get(intent)
    if (!preview) effects.push({ kind, enemyIndex, intentIndex, intentIndexB: other && slots.get(other), element, label: effectLabels[kind] })
    if (audit) {
      if (kind === 'cancel' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= Math.max(1, group)
        rec.cancelKind = 'counter'
        rec.cancelledReason = '已被法术反制取消'
      } else if (kind === 'quench' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= Math.max(1, group)
        rec.cancelKind = 'quench'
        rec.cancelledReason = '降温熄火，白热熔锤落空'
      } else if (kind === 'parry_break' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= Math.max(1, group)
        rec.cancelKind = 'parry_break'
        rec.cancelledReason = '首斧被完全格挡，第二斧取消并露出破势'
      } else if (kind === 'backlash' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= Math.max(1, group)
        rec.cancelKind = 'backlash'
        rec.cancelledReason = '破甲断电或磁暴受阻，反噬自损并取消磁暴'
      } else if (kind === 'shutdown' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= Math.max(1, group)
        rec.cancelKind = 'shutdown'
        rec.cancelledReason = '导电蓄能满载，停机取消'
      } else if (kind === 'short_circuit' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= group
        rec.cancelKind = 'short_circuit'
        rec.cancelledReason = '电涌短路销毁'
      } else if (kind === 'defer' && intentIndex !== undefined) {
        const rec = audit[enemyIndex][intentIndex]
        rec.cancelledGroup ??= group
        rec.cancelKind = 'defer'
        rec.cancelledReason = '已移入下回合末'
      } else if (kind === 'ice_seal') {
        for (const move of enemy.intents) {
          const slot = slots.get(move)
          if (slot === undefined) continue
          const rec = audit[enemyIndex][slot]
          if (!rec.executed && rec.cancelledGroup === undefined) {
            rec.cancelledGroup = group
            rec.cancelKind = 'ice_seal'
            rec.cancelledReason = '已被冰封清空'
          }
        }
      } else if (kind === 'freeze') {
        const kept = enemy.intents.find((x) => x.kind === 'attack') ?? enemy.intents[0]
        for (const move of enemy.intents) {
          if (move === kept) continue
          const slot = slots.get(move)
          if (slot === undefined) continue
          const rec = audit[enemyIndex][slot]
          if (!rec.executed && rec.cancelledGroup === undefined) {
            rec.cancelledGroup = group
            rec.cancelKind = 'freeze'
            rec.cancelledReason = '已被冻结取消'
          }
        }
      }
    }
    if (!preview || clashGroup !== Infinity) return
    const affected = intent ? [intent] : kind === 'freeze' || kind === 'ice_seal' ? enemy.intents : []
    for (const move of affected) {
      const slot = slots.get(move)
      if (slot === undefined) continue
      const face = preview[enemyIndex][slot]
      if (!face || kind === 'swap') continue
      face.previewNote = effectLabels[kind]
      if (kind === 'freeze' || kind === 'ice_seal') face.previewFrozen = true
      if (kind === 'delay' || kind === 'thaw_delay' || kind === 'freeze' || kind === 'defer') face.previewDelayed = true
      if (kind === 'defer') face.deferredToNextRound = true
      if (kind === 'backlash') face.deferredToNextRound = false
    }
  }
  const executeBonusStrike = (cyc: Enemy) => {
    const owner = b.enemies.indexOf(cyc)
    const bonus: Intent = {
      name: '追风轻击',
      kind: 'attack',
      value: cycloneBonusDamage(b.level),
      hits: 1,
      element: '风',
      tier: '术',
    }
    const hp = b.hp,
      ms = b.shield,
      bl = b.block
    const aim = b.enemies[stat(cyc, '偏折') - 1]?.name ?? '法师'
    const before = preview ? undefined : snapshot(b)
    const trace: EnemyTrace = { hits: 0, hitPlayer: false, targets: new Set(), hitTargets: [], hitDetails: [], playerHitSteps: [], popups: [] }
    effects = []
    const counter = enemyTurn(b, cyc, bonus, trace, emit)
    if (trace.diedBeforeAct) {
      if (before) {
        recordBeat(b, steps, before, {
          queueEffects: effects.length ? effects : undefined,
          actionKind: 'special',
          sourceIndex: owner,
          targetSide: 'enemy',
          targetIndices: [owner],
          actualValue: 0,
          actualHits: 0,
          popups: trace.popups,
          side: 'enemy',
          actor: cyc.name,
          name: '内伤发作',
          group,
          target: cyc.name,
          detail: '追风轻击出手前因内伤倒下',
          tier: '物理',
        })
      }
      markDeadEnemies()
      return
    }
    const targetSide = trace.hitPlayer || !trace.targets.size ? 'player' : 'enemy'
    const targetIndices = [...trace.targets]
    const hitTargets = trace.hitTargets.length ? [...trace.hitTargets] : undefined
    const hitDetails = trace.hitDetails.length ? [...trace.hitDetails] : undefined
    const playerHitSteps = trace.playerHitSteps.length ? [...trace.playerHitSteps] : undefined
    const delta = '生命 −' + (hp - b.hp) + ' · 盾 −' + (ms - b.shield) + ' · 挡 −' + (bl - b.block)
    if (before) {
      recordBeat(b, steps, before, {
        queueEffects: effects.length ? effects : undefined,
        actionKind: 'attack',
        sourceIndex: owner,
        bonusStrike: true,
        targetSide,
        targetIndices,
        hits: trace.hits,
        actualValue: trace.actualValue,
        actualHits: trace.actualHits,
        actualTempDelta: trace.actualTempDelta,
        tempCapped: trace.tempCapped,
        hitTargets,
        hitDetails,
        playerHitSteps,
        popups: trace.popups,
        side: 'enemy',
        actor: cyc.name,
        name: bonus.name,
        group,
        target: aim,
        detail: (counter ? delta + ' · ' + counter : delta) + ' · 第 4 牌追风插拍',
        tier: bonus.tier ?? '术',
        element: bonus.element,
      })
    }
    markDeadEnemies()
  }
  const executeEnemyMove = (e: Enemy, mode?: 'preempt' | 'snatch') => {
    if (!b.hp || !e.hp || !e.intents.length) return
    const owner = b.enemies.indexOf(e)
    if (!mode) {
      if (stat(e, '冻结') && queue.length) {
        e.status['抢拍就绪'] = 0
        if (audit) {
          const slot = initialIntents[owner].get(e.intents[0])
          if (slot !== undefined) audit[owner][slot].delayedFromGroups.push(group)
        }
        return
      }
      if (stat(e, '推迟') && queue.length) {
        e.status['抢拍就绪'] = 0
        if (audit) {
          const slot = initialIntents[owner].get(e.intents[0])
          if (slot !== undefined) audit[owner][slot].delayedFromGroups.push(group)
        }
        if (preview && group <= clashGroup) {
          const s = initialIntents[owner].get(e.intents[0])
          if (s !== undefined) preview[owner][s].previewDelayed = true
        }
        inc(e.status, '推迟', -1)
        return
      }
    }
    if (mode === 'preempt' || stat(e, '首动先制') > 0) e.status['首动先制'] = 0
    if (mode === 'snatch' || stat(e, '抢拍就绪') > 0) e.status['抢拍就绪'] = 0
    const i = e.intents.shift()!,
      ally = supportTarget(b, e, i),
      hp = b.hp,
      ms = b.shield,
      bl = b.block,
      eh = ally.hp
    const slotIndex = initialIntents[owner].get(i)
    const aim = i.kind === 'attack' ? (b.enemies[stat(e, '偏折') - 1]?.name ?? '法师') : ally.name
    const before = preview ? undefined : snapshot(b)
    const trace: EnemyTrace = { hits: 0, hitPlayer: false, targets: new Set(), hitTargets: [], hitDetails: [], playerHitSteps: [], popups: [] }
    effects = []
    if (mode === 'preempt') {
      trace.popups.push({ targetSide: 'enemy', targetIndex: owner, kind: 'status', element: '风', text: '首动先制' })
    } else if (mode === 'snatch') {
      trace.popups.push({ targetSide: 'enemy', targetIndex: owner, kind: 'status', element: '风', text: '漏挡抢拍' })
    }
    const counter = enemyTurn(b, e, i, trace, emit)
    if (i.kind !== 'attack') trace.targets.add(b.enemies.indexOf(ally))
    const targetSide = trace.hitPlayer || (i.kind === 'attack' && !trace.targets.size) ? 'player' : 'enemy'
    const targetIndices = [...trace.targets]
    const hitTargets = trace.hitTargets.length ? [...trace.hitTargets] : undefined
    const hitDetails = trace.hitDetails.length ? [...trace.hitDetails] : undefined
    const playerHitSteps = trace.playerHitSteps.length ? [...trace.playerHitSteps] : undefined
    if (audit && slotIndex !== undefined) {
      const rec = audit[owner][slotIndex]
      if (trace.interrupted) {
        rec.executed = false
        rec.cancelledGroup ??= group
        rec.cancelKind = 'interrupted'
        rec.cancelledReason = '蓄电受足量伤害，攻击中断'
        rec.actualValue = 0
        rec.actualHits = 0
      } else if (trace.diedBeforeAct) {
        rec.executed = false
        rec.cancelledGroup ??= group
        rec.cancelKind = 'dead'
        rec.cancelledReason = '出手前就会倒下'
        rec.actualValue = 0
        rec.actualHits = 0
      } else {
        rec.executed = true
        rec.actualValue = trace.actualValue ?? i.value
        rec.actualHits = trace.actualHits ?? (i.hits ?? 1)
        rec.actualTempDelta = trace.actualTempDelta
        rec.tempCapped = trace.tempCapped
        rec.healBlocked = trace.healBlocked
        rec.whiteHotActive = trace.whiteHotActive
        rec.frostEmpoweredActive = trace.frostEmpoweredActive
        rec.pierceActive = trace.pierceActive
        rec.pierceNegated = trace.pierceNegated
        rec.preemptive = mode === 'preempt' || undefined
        rec.snatched = mode === 'snatch' || undefined
        rec.frostCoverIndex = trace.frostCoverIndex
        rec.frostCoverBlock = trace.frostCoverBlock
        rec.actualTargetSide = targetSide
        rec.actualTargetIndices = targetIndices
        rec.hitTargets = hitTargets
        rec.hitDetails = hitDetails
        rec.actualGroup = group
      }
    }
    if (preview && slotIndex !== undefined) {
      const face = preview[owner][slotIndex]
      if (!trace.interrupted && !trace.diedBeforeAct && (i.kind !== 'attack' || trace.hits)) {
        face.previewOrder = ++orders[owner]
        if (mode === 'preempt') face.preemptive = true
        if (mode === 'snatch') face.snatched = true
        face.previewState = group < clashGroup ? 'passed' : group === clashGroup ? 'next'
          : face.previewDelayed ? 'delayed' : 'upcoming'
        if (face.previewState === 'passed') face.previewNote = mode === 'snatch' ? '漏挡抢拍：将抢在你下一张普通牌前出手' : mode === 'preempt' ? '开战首动先制：抢在你首张普通牌前出手' : '已被当前队列越过'
        if (face.previewState === 'next') face.previewNote = '下一张牌将迎战此牌'
      } else face.previewNote = trace.diedBeforeAct ? '出手前就会倒下' : '攻击已中断'
    }
    const delta =
      i.kind === 'attack'
        ? '生命 −' + (hp - b.hp) + ' · 盾 −' + (ms - b.shield) + ' · 挡 −' + (bl - b.block)
        : i.kind === 'heal'
          ? eh === ally.hp
            ? stat(ally, '禁疗')
              ? '禁疗'
              : '已满血'
            : '回复 ' + (ally.hp - eh)
          : i.kind === 'charge'
            ? i.trait === 'shed'
              ? '卸除格挡'
              : i.trait === 'block_tax'
                ? '下轮首挡 −' + (trace.actualValue ?? blockTaxAmount(b.level))
                : '力量 +' + (trace.actualValue ?? i.value)
            : '格挡 ' + ally.block
    if (before) recordBeat(b, steps, before, {
      queueEffects: effects.length ? effects : undefined,
      actionKind: i.kind, sourceIndex: owner, intentIndex: slotIndex,
      preemptive: mode === 'preempt' || undefined,
      snatched: mode === 'snatch' || undefined,
      frostCoverIndex: trace.frostCoverIndex,
      frostCoverBlock: trace.frostCoverBlock,
      targetSide,
      targetIndices,
      hits: i.kind === 'attack' ? trace.hits : undefined,
      actualValue: trace.actualValue,
      actualHits: trace.actualHits,
      actualTempDelta: trace.actualTempDelta,
      tempCapped: trace.tempCapped,
      healBlocked: trace.healBlocked,
      hitTargets,
      hitDetails,
      playerHitSteps,
      popups: trace.popups,
      side: 'enemy',
      actor: e.name,
      name: i.name,
      group,
      target: aim,
      detail: counter ? delta + ' · ' + counter : delta,
      tier: i.tier ?? '物理',
      element: i.element,
    })
    markDeadEnemies()
  }
  b.history = b.history ?? []

  if (b.rubbingActive && b.rubbingElement && !b.echoSpent && (b.rubbingCharges ?? 0) > 0) {
    const rbCard = card(b.rubbingElement + '域界页', 'gift_rubbing')
    releaseResonance(b, steps, 0, b.rubbingElement, rbCard, undefined, emit, effects)
    markDeadEnemies()
    b.rubbingActive = false
    b.rubbingUsed = true
    b.rubbingCharges = Math.max(0, (b.rubbingCharges ?? 0) - 1)
  }

  while ((queue.length || living(b).some((e) => e.intents.length)) && living(b).length && b.hp > 0) {
    group++
    let onlyEnemies: Enemy[] | undefined
    let overrideMode: 'preempt' | 'snatch' | undefined
    while (queue.length && living(b).length && b.hp > 0) {
      const q = queue.shift()!
      const isHole = q.uid === '__hole__'
      if (q !== marker && !isHole) {
        const cPeek = q.spell ?? source(b, q.uid)
        if (!cPeek) continue
        if (defs[cPeek.name].pool === 'law') {
          effects = []
          if (!b.echoSpent && cPeek.charges) {
            cPeek.charges--
            releaseResonance(b, steps, group, mainElement(cPeek), cPeek, queueIndices.get(q), emit, effects)
            markDeadEnemies()
            idx++
          }
          continue
        }
        if (cPeek.name === '强行突进' && queue.length && !mod(b, 'rushed')) {
          queue.splice(1, 0, q)
          b.mods.rushed = 1
          continue
        }
      }
      const c = q === marker || isHole ? undefined : (q.spell ?? source(b, q.uid))
      const isBloodInkQuick = Boolean(
        c && b.bloodInk && !b.bloodInkUsed && !q.derived && defs[c.name].tier === '咒' && !fast(c),
      )
      const quick = Boolean(
        c &&
          (fast(c) ||
            isBloodInkQuick ||
            mod(b, 'nextQuick') ||
            (b.field === '折光棱镜阵' && !mod(b, 'prism') && !fast(c))),
      )
      if (q === marker || isHole || !quick) {
        const preemptReady =
          b.round === 1
            ? living(b).filter(
                (x) =>
                  x.formal &&
                  x.name === '疾风隼妖' &&
                  stat(x, '首动先制') > 0 &&
                  x.intents.length > 0 &&
                  !stat(x, '冻结') &&
                  !stat(x, '推迟'),
              )
            : []
        if (preemptReady.length) {
          queue.unshift(q)
          onlyEnemies = preemptReady
          overrideMode = 'preempt'
          break
        }
        const snatchReady = living(b).filter(
          (x) =>
            x.formal &&
            x.eliteKind === 'tempest' &&
            stat(x, '抢拍就绪') > 0 &&
            x.intents.length > 0 &&
            !stat(x, '冻结') &&
            !stat(x, '推迟'),
        )
        if (snatchReady.length) {
          queue.unshift(q)
          onlyEnemies = snatchReady
          overrideMode = 'snatch'
          break
        }
      }
      if (q === marker) {
        clashGroup = group
        break
      }
      if (isHole) {
        if (!preview) {
          const before = snapshot(b)
          recordBeat(b, steps, before, {
            actionKind: 'special',
            holeId: q.holeId,
            holeSlotIndex: q.holeSlotIndex,
            targetSide: 'field',
            targetIndices: [],
            actor: '法师',
            side: 'player',
            name: '空位',
            group,
            target: '',
            detail: '待补空位（不消耗魔力与拍次）',
            tier: '咒',
          })
        }
        break
      }
      effects = []
      if (!c) continue
      if (c.name === '强行突进') b.mods.rushed = 0
      if (!q.derived && !firstManualCard) {
        firstManualCard = { name: c.name, tier: defs[c.name].tier }
      }
      const foe = b.enemies[q.target]?.hp ? b.enemies[q.target] : living(b)[0]
      const actualTargetIndex = b.enemies.indexOf(foe)
      const plannedTargetIndex = q.target
      if (isBloodInkQuick) b.bloodInkUsed = true
      if (b.field === '折光棱镜阵' && !fast(c) && !mod(b, 'prism')) b.mods.prism = 1
      b.mods.nextQuick = 0
      if (!quick) beat++
      b.mods.castOther = q.other ?? -1
      b.mods.castSwapA = q.swap?.[0] ?? 0
      b.mods.castSwapB = q.swap?.[1] ?? 1
      const due = foe.deferred?.length ?? 0
      const priorTemp = b.temperature,
        spellCount = living(b).reduce((v, x) => v + x.intents.filter((i) => isSpellIntent(i)).length, 0)
      const context = {
        beat: Math.max(1, beat),
        idx,
        tail: !queue.length,
        aux: q.aux,
        echo: Boolean(q.derived),
      }
      const breeze = mod(b, 'breeze'),
        oldHp = foe.hp,
        oldShield = b.shield,
        oldBlock = b.block
      const before = preview ? undefined : snapshot(b)
      const trace: CastTrace = {
        actionKind: 'special',
        targetIndices: new Set(),
        hopTargets: [],
        all: false,
        hits: 0,
        maxSingleHitDamage: 0,
        popups: [],
        explosions: [],
      }
      cast(b, c, actualTargetIndex, context, q.scale ?? 1, trace, emit)
      if (c.handles.includes('二重') && b.hp > 0) cast(b, c, actualTargetIndex, context, q.scale ?? 1, trace, emit)
      checkFurnaceQuench(b, priorTemp, emit, trace.popups)
      if (b.frozenPageUid && !b.frozenPageThawed && (c.uid === b.frozenPageUid || b.temperature > priorTemp)) {
        thawFrozenPage(b, emit, trace.popups)
      }
      const spawn = (spell: Card, where: 'head' | 'tail', scale = 1) => {
        const entry = { ...q, uid: spell.uid, spell, cost: 0, scale, derived: true }
        queueIndices.set(entry, queueIndices.get(q)!)
        if (where === 'head') queue.unshift(entry)
        else queue.push(entry)
      }
      if (breeze && c.name !== '微风刃' && !q.derived) spawn(card('微风刃', 'breeze'), 'head')
      if (c.name === '折光投影' && !q.derived) {
        const other = source(b, q.aux)
        if (other && defs[other.name].tier !== '阵') spawn(other, 'tail', 0.6)
      }
      if (c.name === '闪回术' && !q.derived)
        queue.unshift(
          ...b.history
            .filter((old) => source(b, old.uid)?.name !== '闪回术')
            .map((old) => {
              const entry = { ...old, derived: true, cost: 0 }
              queueIndices.set(entry, queueIndices.get(q)!)
              return entry
            }),
        )
      if (defs[c.name].tier === '咒')
        for (const x of living(b)) if (x.name === '禁咒司书') inc(x.status, '禁咒', 2)
      const sparks = mod(b, 'sparks')
      b.mods.sparks = 0
      for (let i = 0; i < sparks; i++) spawn(card('电火花', 'spark'), 'head')
      for (const key of Object.keys(b.mods)) if (key.startsWith('prev')) delete b.mods[key]
      b.mods['prev' + mainElement(c)] = 1
      if (c.name === '脆化深寒' && (stat(foe, '冻结') || stat(foe, '冰封'))) b.mods.noCool = 1
      if (b.rules === '火' && b.temperature < priorTemp && !mod(b, 'cooled')) {
        inc(b.mods, 'nextMana', 1)
        b.mods.cooled = 1
      }
      if (
        b.rules === '魔' &&
        !mod(b, 'cancelGift') &&
        b.enemies.reduce((v, x) => v + x.intents.filter((i) => isSpellIntent(i)).length, 0) < spellCount
      ) {
        inc(b.mods, 'nextMana', 1)
        b.mods.cancelGift = 1
      }
      const explosionNote = trace.explosions.length
        ? '炙油引爆 → ' +
          trace.explosions
            .map((ex) => `${b.enemies.length > 1 ? ['①', '②', '③'][ex.index] ?? '' : ''}${ex.name}(${ex.damage}伤)`)
            .join('、')
        : undefined
      const interceptNote =
        trace.interceptedBy !== undefined
          ? `${b.enemies[trace.interceptedBy]?.name ?? '灰烬盾卫'}代承直伤`
          : undefined
      const immuneNote = trace.immuneBlocked ? '前排掩护·免疫单体直伤' : undefined
      const diff = [
        c.name === '沸点分流' ? (Math.abs(priorTemp) < 2 ? '积温' : '消耗温差 · 全体命中') : '',
        c.name === '接地回路'
          ? (foe.deferred?.length ?? 0) > due
            ? '攻击移入下回合末'
            : trace.branchReason === 'not_attack'
              ? '下一动非攻击 · 蓄电'
              : trace.branchReason === 'both_unmet'
                ? '麻痹不足且下一动非攻击 · 蓄电'
                : '麻痹不足 · 蓄电'
          : '',
        c.name === '架返印' ? '盯防下一意图' : '',
        immuneNote ?? '',
        interceptNote ?? '',
        explosionNote ?? '',
        oldHp !== foe.hp ? '生命 −' + (oldHp - foe.hp) : '',
        oldBlock !== b.block ? '格挡 +' + (b.block - oldBlock) : '',
        oldShield !== b.shield ? '护盾 +' + (b.shield - oldShield) : '',
      ]
        .filter(Boolean)
        .join(' · ')
      for (const old of before?.enemies ?? []) {
        const enemy = b.enemies[old.index]
        if (old.hp !== enemy.hp || old.block !== enemy.block || old.power !== enemy.power)
          trace.targetIndices.add(old.index)
      }
      const targetSide = trace.all ? 'all_enemies' : trace.targetIndices.size ? 'enemy'
        : trace.actionKind === 'field' ? 'field' : 'player'
      const retargetedFrom = targetSide === 'enemy' && plannedTargetIndex !== actualTargetIndex
        ? plannedTargetIndex
        : undefined
      if (before) recordBeat(b, steps, before, {
        queueEffects: effects.length ? effects : undefined,
        actionKind: trace.actionKind, sourceCardUid: c.uid, sourceBaseName: c.name,
        queueIndex: queueIndices.get(q), hits: trace.hits, maxSingleHitDamage: trace.maxSingleHitDamage || undefined, popups: trace.popups,
        branchReason: trace.branchReason,
        targetSide,
        targetIndices: [...trace.targetIndices],
        hopTargets: trace.hopTargets.length ? trace.hopTargets : undefined,
        plannedTargetIndex,
        retargetedFrom,
        interceptedBy: trace.interceptedBy,
        interceptedFrom: trace.interceptedFrom,
        immuneBlocked: trace.immuneBlocked,
        explosionNote,
        explosions: trace.explosions.length ? trace.explosions : undefined,
        actor: '法师',
        side: 'player',
        name: fullName(c),
        group,
        target: foe.name,
        detail: diff || '法术生效',
        tier: defs[c.name].tier,
        element: mainElement(c),
      })
      markDeadEnemies()
      if (!q.derived && defs[c.name].pool !== 'law') {
        manualCastCount++
        if (manualCastCount === 4) {
          for (const cyc of living(b)) {
            if (
              b.hp > 0 &&
              cyc.formal &&
              cyc.name === '气旋行者' &&
              !stat(cyc, '本轮已追风') &&
              !stat(cyc, '冰封')
            ) {
              cyc.status['本轮已追风'] = 1
              executeBonusStrike(cyc)
            }
          }
        }
      }
      idx++

      if (!quick) break
    }
    if (!onlyEnemies && b.round === 1) {
      const emptyPreempt = living(b).filter(
        (x) =>
          x.formal &&
          x.name === '疾风隼妖' &&
          stat(x, '首动先制') > 0 &&
          x.intents.length > 0 &&
          !stat(x, '冻结') &&
          !stat(x, '推迟'),
      )
      if (emptyPreempt.length) {
        onlyEnemies = emptyPreempt
        overrideMode = 'preempt'
      }
    }
    const actors = onlyEnemies ?? living(b)
    for (const e of actors) {
      executeEnemyMove(e, overrideMode)
    }
  }
  if (preview) {
    for (const faces of preview) for (const face of faces) {
      if (face.previewOrder !== undefined) continue
      face.previewState = face.deferredToNextRound ? 'delayed' : 'cancelled'
      face.previewCancelled = !face.deferredToNextRound
      face.previewNote ??= '本轮不会发动'
    }
    return steps
  }
  for (const echo of b.echoes.filter((x) => x.round === b.round))
    cast(b, echo.card, echo.target, { beat: beat + 1, idx, tail: true, aux: '', echo: true }, echo.scale)
  b.echoes = b.echoes.filter((x) => x.round !== b.round)
  b.lastManualCard = firstManualCard
  b.history = b.queue.filter((q) => source(b, q.uid)?.name !== '闪回术')
  b.queue = []
  b.queueSlots = []
  delete b.activeHoleId
  delete b.queueNotice
  b.last = steps
  if (b.borrowActive) b.borrowUsed = true
  b.mods.prism = 0
  b.mods.wire = 0
  b.mods.parry = 0
  b.mods.firstAttack = 0
  b.mods.cancelGift = 0
  b.mods.cooled = 0

  return steps
}
function battleCardForm(b: Battle, c: Card): BattleCardForm | undefined {
  if (mod(b, 'sky' + c.uid)) return '天火降临'
  if (mod(b, 'blade' + c.uid)) return '碎冰绝杀'
}
function battleFace(c: Card, form: BattleCardForm | undefined, index: number, id = '', cost = c.cost) {
  const v = cardView(c, id, cost, form)
  v.bookIndex = index
  if (form) {
    v.name = v.label = form
    v.effect = form === '碎冰绝杀'
      ? '消耗目标一半冰冻，造成 10 + 原冰冻值 × 0.25 伤'
      : '全体 16 伤，施加 2 层引燃'
  }
  return v
}
// Cache outside the saved battle so forecasts never clone full card faces.
// During battle only form, cost, remaining charges and page position can change.
type PageFace = { card: Card; form?: BattleCardForm; face: ReturnType<typeof battleFace> }
const pageCache = new WeakMap<Battle, PageFace[]>()
export function battlePages(b: Battle) {
  const pages = pageCache.get(b) ?? []
  if (!pages.length) pageCache.set(b, pages)
  pages.length = b.book.length
  return b.book.map((c, index) => {
    const form = battleCardForm(b, c)
    const cached = pages[index]
    if (cached?.card === c && cached.form === form && cached.face.cost === c.cost && cached.face.charges === c.charges)
      return cached.face
    const face = battleFace(c, form, index)
    pages[index] = { card: c, form, face }
    return face
  })
}
function activeBlockTax(b: Battle): number {
  const baseTax = mod(b, 'blockTax')
  if (baseTax <= 0) return 0
  if (!b.queue.length) return baseTax
  const sim = structuredClone({ ...b, last: [] })
  resolve(sim)
  return mod(sim, 'blockTax')
}
export function battleHand(b: Battle) {
  const bloodInkReady = isBloodInkNextQuick(b)
  const blockTax = activeBlockTax(b)
  const frozenUid = isFrozenPageLocked(b) ? b.frozenPageUid : undefined
  const slots = normalizeQueueSlots(b)
  const activeHoleIdx = b.activeHoleId
    ? slots.findIndex((s) => s.kind === 'hole' && s.id === b.activeHoleId)
    : slots.findIndex((s) => s.kind === 'hole')
  return hand(b).map((c) => {
    const preview =
      activeHoleIdx >= 0
        ? previewInsertionAt(b, c, activeHoleIdx, true)
        : { cost: costOf(b, c), totalDelta: costOf(b, c), afterMana: b.mana - costOf(b, c), disabled: unavailable(b, c) }
    let v = battleFace(c, battleCardForm(b, c), b.book.indexOf(c), 'cast:' + c.uid, preview.cost)
    v.disabled = preview.disabled
    if (activeHoleIdx >= 0 && preview.totalDelta !== preview.cost) {
      v.queueManaDelta = preview.totalDelta
    }
    v.castCount = b.queue.filter((q) => q.uid === c.uid).length
    if (frozenUid && c.uid === frozenUid) {
      v.frozen = true
    }
    if (bloodInkReady && defs[c.name].tier === '咒' && !v.isQuick) {
      v = {
        ...v,
        isQuick: true,
        effectTokens: [{ ...quickToken, effectId: 'blood_ink_quick', tip: '血墨契约：本战首张手动【咒】获得【快速】，不触发敌方反击拍位。' }, ...v.effectTokens],
      }
    }
    if (blockTax > 0 && v.effectTokens.some((t) => t.icon === 'block')) {
      const note = `受浮石术士重力压制：本轮首张产挡牌格挡 −${blockTax}（仅压首张）。`
      v = {
        ...v,
        effect: v.effect + `（首挡 −${blockTax}）`,
        effectTokens: v.effectTokens.map((t) => {
          if (t.icon !== 'block') return t
          const numeric = /^\d+$/.test(t.value ?? '')
          const reduced = numeric ? `${Math.max(0, Number(t.value) - blockTax)}↓` : t.value
          return { ...t, value: reduced, tip: t.tip + ' ' + note }
        }),
      }
    }
    return v
  })
}
export function queueView(b: Battle): QueueItemView[] {
  let bloodInkConsumed = Boolean(b.bloodInkUsed)
  return b.queue.map((q, index) => {
    const c = q.spell ?? source(b, q.uid)!
    const aux = ['重力沉锚', '凝滞锚点', '折光投影', '吞噬废页'].includes(c.name) ? source(b, q.aux) : undefined
    const bloodInkQuick = Boolean(
      b.bloodInk && !bloodInkConsumed && !q.derived && defs[c.name].tier === '咒' && !fast(c),
    )
    if (bloodInkQuick) bloodInkConsumed = true
    return { seq: index + 1, uid: c.uid, baseName: c.name, name: fullName(c),
      shortEffect: shortEffect(c, undefined, battleCardForm(b, c)), tier: defs[c.name].tier,
      element: mainElement(c), cost: q.cost, targetIndex: q.target, targetName: b.enemies[q.target].name,
      locked: index < b.lock, quick: fast(c) || bloodInkQuick, auxUid: aux?.uid, auxName: aux && fullName(aux) }
  })
}
export function bookWindow(b: Battle, forecast: Battle): BookWindowView {
  const indices = new Map(b.book.map((c, i) => [c.uid, i]))
  const currentIndices = hand(b).map((c) => indices.get(c.uid)!)
  // Address slots in today's book even when a dissolved page is removed on rotation.
  const advanced = forecast.round > b.round
  const nextIndices = advanced ? hand(forecast).flatMap((c) => indices.get(c.uid) ?? []) : []
  const nextPointer = advanced ? indices.get(forecast.book[forecast.pointer]?.uid) ?? -1 : -1
  const anchoredIndices = b.book.flatMap((c, i) => b.anchors.includes(c.uid) && currentIndices.includes(i) ? [i] : [])
  const frozenUid = isFrozenPageLocked(b) ? b.frozenPageUid : undefined
  return {
    totalCards: b.book.length, usedPages: b.book.reduce((n, c) => n + c.pages, 0),
    capacityPages: b.stats.memory, windowWidth: width(b), activeWidth: currentIndices.length,
    pointer: b.pointer, nextPointer, currentIndices, nextIndices, anchoredIndices,
    nextBookIndices: advanced ? forecast.book.flatMap(c => indices.get(c.uid) ?? []) : undefined,
    slots: b.book.map((c, index) => ({
      index, uid: c.uid, baseName: c.name, name: fullName(c), element: mainElement(c),
      tier: defs[c.name].tier, pages: c.pages, inCurrent: currentIndices.includes(index),
      inNext: nextIndices.includes(index), anchored: anchoredIndices.includes(index),
      sleeping: !!mod(b, 'sleep' + c.uid), dissolved: !!mod(b, 'dissolve' + c.uid),
      frozen: Boolean(frozenUid && c.uid === frozenUid),
    })),
  }
}
