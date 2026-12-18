import { rng, shuffle } from './atlas'
import { biomes, law, resonance } from './biomes'
import { card, cardView, defs, elements, fullName, fusion, handle, isQuick, mainElement, type Card } from './cards'
import { printedPower, spellTraits, width } from './combat'
import type {
  ActiveGiftBadgeView,
  CardView,
  Element,
  GiftArrayPendingView,
  GiftCruciblePendingView,
  GiftId,
  GiftOathPendingView,
  GiftOfferView,
  LendingFolderSanctuaryView,
  SealRedeemItemView,
  SealRedeemView,
} from './types'

export const HANDLE_CARD_NAMES = Object.keys(handle)

export const GIFT_SLOTS: Record<1 | 2 | 3 | 4, readonly GiftId[]> = {
  1: ['handle_scroll', 'dual_manuscript', 'element_oath'],
  2: ['borrow_page', 'realm_rubbing', 'lending_folder'],
  3: ['harsh_exam', 'blood_ink', 'borrowed_array'],
  4: ['rejection_seal', 'flawed_crucible', 'old_star_chart'],
}

export interface GiftPendingState {
  kind: 'handle_scroll' | 'element_oath' | 'borrowed_array' | 'flawed_crucible'
  baseUid?: string
  replaceUids?: string[]
  chosenArray?: string
  branchIndex?: 0 | 1
}

export interface GiftState {
  offers: GiftId[]
  handleCardName: string
  dualPair?: { base: string; material: string; product: string }
  oathSpec?: { element: Element; ritual: string; cantrip: string }
  rubbing?: { element: Element; charges: number; maxCharges: number }
  folder?: {
    cards: string[]
    borrowedUid?: string
    borrowedName?: string
    borrowedAtVisit?: number
    visitSeq: number
    actedVisit?: number
  }
  examPrize: string
  examExtraName: string
  examExtraDamage: number
  arrayOptions?: string[]
  borrowedArrayUid?: string
  borrowedArrayName?: string
  crucible?: {
    consumedUids: [string, string]
    branches: [Card, Card]
  }
  chart?: {
    used: boolean
    floor?: number
    theme?: number
    fromEcho?: number
    toEcho?: number
  }
  chosen?: GiftId
  pending?: GiftPendingState
  seal?: { streak: number; ready: boolean; redeemed: boolean }
  examDone?: boolean
}

export interface GiftRunContext {
  seed: number
  cards: Card[]
  book: string[]
  stats: { mana: number; memory: number; thought: number; shield: number }
}

export function isReliableDamage(c: Card, maxMana: number): boolean {
  const d = defs[c.name]
  if (!d || d.tier === '阵' || d.pool === 'law') return false
  if (c.cost < 0 || c.cost > maxMana) return false
  return printedPower(c, '直伤') > 0
}

export function isDirectDefense(c: Card, maxMana: number): boolean {
  const d = defs[c.name]
  if (!d || d.tier === '阵' || d.pool === 'law') return false
  if (c.cost < 0 || c.cost > maxMana) return false
  return printedPower(c, '格挡') > 0 || printedPower(c, '护盾') > 0
}

/**
 * Filter legal + genuinely beneficial hosts for a native handle card (§2.1 Slot 1):
 * - Excludes fusion-invalid pairs (tier higher than host, 阵, duplicate handle)
 * - Excludes unpayable spells (result cost > starting mana)
 * - Excludes zero-benefit pairs: 穿魂 on non-damage / already-pierce; 瞬发 on already-quick;
 *   扩散 on already-AoE or pure self-defense cards.
 */
export function validHandleHosts(cards: readonly Card[], handleName: string, maxMana: number): Card[] {
  const h = handle[handleName]
  if (!h) return []
  const mat = card(handleName, 'sim_handle')
  return cards.filter((base) => {
    const res = fusion(base, mat)
    if (typeof res === 'string') return false
    if (res.cost > maxMana) return false
    const traits = spellTraits(base.name)
    if (h === '穿魂') {
      return printedPower(base, '直伤') > 0 && !traits.pierce
    }
    if (h === '瞬发') {
      return !isQuick(base)
    }
    if (h === '扩散') {
      return !traits.all && (printedPower(base, '直伤') > 0 || traits.offensiveDebuff)
    }
    return true
  })
}

function rollDualPair(
  cards: readonly Card[],
  roll: () => number,
): { base: string; material: string; product: string } | undefined {
  const owned = new Set(cards.map((c) => c.name))
  const basics = Object.keys(defs).filter((n) => defs[n].pool === 'basic')
  const byProduct = new Map<string, { base: string; material: string; product: string }[]>()
  for (const bName of basics) {
    const cb = card(bName, 'dual_b')
    for (const mName of basics) {
      if (bName === mName) continue
      const res = fusion(cb, card(mName, 'dual_m'))
      if (typeof res === 'string' || res.name === bName) continue
      if (defs[res.name]?.pool !== 'creation') continue
      if (owned.has(res.name)) continue
      const list = byProduct.get(res.name) ?? []
      list.push({ base: bName, material: mName, product: res.name })
      byProduct.set(res.name, list)
    }
  }
  const products = shuffle([...byProduct.keys()], roll)
  for (const prod of products) {
    const pairs = byProduct.get(prod)!
    // Prefer pairs where player does not already hold both ingredients, and lower combined page cost
    const fresh = pairs.filter((p) => !(owned.has(p.base) && owned.has(p.material)))
    const pool = fresh.length ? fresh : pairs
    pool.sort(
      (a, b) =>
        defs[a.base].pages + defs[a.material].pages - (defs[b.base].pages + defs[b.material].pages) ||
        defs[a.base].cost + defs[a.material].cost - (defs[b.base].cost + defs[b.material].cost),
    )
    const top = pool.slice(0, Math.min(3, pool.length))
    return top[Math.floor(roll() * top.length)]
  }
  return undefined
}

function rollOathSpec(
  r: GiftRunContext,
  roll: () => number,
): { element: Element; ritual: string; cantrip: string } | undefined {
  const owned = new Set(r.cards.map((c) => c.name))
  const candidates: { element: Element; ritual: string; cantrip: string }[] = []
  for (const el of elements) {
    const rituals = Object.keys(defs).filter(
      (n) =>
        defs[n].pool === 'basic' &&
        defs[n].tier === '式' &&
        mainElement(defs[n]) === el &&
        defs[n].cost >= 0 &&
        defs[n].cost <= r.stats.mana &&
        defs[n].pages <= Math.min(3, Math.max(1, r.stats.memory - 1)) &&
        !owned.has(n),
    )
    const cantrips = Object.keys(defs).filter(
      (n) =>
        defs[n].pool === 'basic' &&
        defs[n].tier === '咒' &&
        mainElement(defs[n]) === el &&
        defs[n].cost >= 0 &&
        defs[n].cost <= r.stats.mana,
    )
    if (rituals.length && cantrips.length) {
      const ritual = rituals[Math.floor(roll() * rituals.length)]
      const freshCantrips = cantrips.filter((n) => !owned.has(n))
      const cPool = freshCantrips.length ? freshCantrips : cantrips
      const cantrip = cPool[Math.floor(roll() * cPool.length)]
      candidates.push({ element: el, ritual, cantrip })
    }
  }
  if (!candidates.length) return undefined
  return candidates[Math.floor(roll() * candidates.length)]
}

function rollFolderCards(r: GiftRunContext, roll: () => number): string[] {
  const owned = new Set(r.cards.map((c) => c.name))
  const els = shuffle(elements, roll)
  const picked: string[] = []
  for (const el of els) {
    if (picked.length >= 3) break
    const skills = Object.keys(defs).filter(
      (n) =>
        defs[n].pool === 'basic' &&
        defs[n].tier === '术' &&
        mainElement(defs[n]) === el &&
        defs[n].cost >= 0 &&
        defs[n].cost <= r.stats.mana &&
        defs[n].pages <= r.stats.memory,
    )
    if (!skills.length) continue
    const fresh = skills.filter((n) => !owned.has(n))
    const pool = fresh.length ? fresh : skills
    picked.push(pool[Math.floor(roll() * pool.length)])
  }
  return picked
}

function rollArrayOptions(r: GiftRunContext, roll: () => number): string[] {
  const owned = new Set(r.cards.map((c) => c.name))
  const eligible = Object.keys(defs).filter(
    (n) =>
      defs[n].pool === 'basic' &&
      defs[n].tier === '阵' &&
      defs[n].cost >= 0 &&
      defs[n].cost <= r.stats.mana &&
      defs[n].pages <= r.stats.memory &&
      !owned.has(n),
  )
  return shuffle(eligible, roll).slice(0, 3)
}

function pickCrucibleProduct(
  el: Element,
  owned: ReadonlySet<string>,
  exclude: ReadonlySet<string>,
  maxMana: number,
  maxPages: number,
  roll: () => number,
  preferCreation: boolean,
): Card | undefined {
  const creations = Object.keys(defs).filter(
    (n) =>
      defs[n].pool === 'creation' &&
      (mainElement(defs[n]) === el || (defs[n].mix[el] ?? 0) >= 30) &&
      defs[n].cost >= 0 &&
      defs[n].cost <= maxMana &&
      defs[n].pages <= maxPages &&
      !owned.has(n) &&
      !exclude.has(n),
  )
  const basics = Object.keys(defs).filter(
    (n) =>
      defs[n].pool === 'basic' &&
      (defs[n].tier === '术' || defs[n].tier === '式') &&
      mainElement(defs[n]) === el &&
      defs[n].cost >= 0 &&
      defs[n].cost <= maxMana &&
      defs[n].pages <= maxPages &&
      !owned.has(n) &&
      !exclude.has(n),
  )
  const ordered = preferCreation ? [creations, basics] : [basics, creations]
  for (const pool of ordered) {
    if (pool.length) {
      const name = pool[Math.floor(roll() * pool.length)]
      return card(name, 'crucible_branch')
    }
  }
  // Fallback across any element unowned creation/术
  const anyCreation = Object.keys(defs).filter(
    (n) =>
      defs[n].pool === 'creation' &&
      defs[n].cost >= 0 &&
      defs[n].cost <= maxMana &&
      defs[n].pages <= maxPages &&
      !owned.has(n) &&
      !exclude.has(n),
  )
  if (anyCreation.length) return card(anyCreation[Math.floor(roll() * anyCreation.length)], 'crucible_branch')
  return undefined
}

function rollCrucibleSpec(
  r: GiftRunContext,
  roll: () => number,
): { consumedUids: [string, string]; branches: [Card, Card] } | undefined {
  const usable = r.cards.filter((c) => defs[c.name]?.pool !== 'law' && !c.borrowed)
  if (usable.length < 3) return undefined
  const owned = new Set(r.cards.map((c) => c.name))
  const hadDefense = r.cards.some((c) => isDirectDefense(c, r.stats.mana))
  const validPairs: [Card, Card][] = []
  for (let i = 0; i < usable.length; i++) {
    for (let j = i + 1; j < usable.length; j++) {
      const a = usable[i],
        b = usable[j]
      const remaining = r.cards.filter((x) => x.uid !== a.uid && x.uid !== b.uid)
      // Hard rule: NEVER consume player's sole reliable direct-damage spell!
      if (!remaining.some((x) => isReliableDamage(x, r.stats.mana))) continue
      validPairs.push([a, b])
    }
  }
  if (!validPairs.length) return undefined

  const evaluateBranch = (consumedUids: [string, string], remaining: Card[], br: Card) => {
    const plan = planCrucibleOutcome(r, consumedUids, br)
    const fullLib = [...remaining, br]
    const hasLibDef = !hadDefense || fullLib.some((x) => isDirectDefense(x, r.stats.mana))
    const openCards = plan.nextBookUids
      .slice(0, plan.windowAfter)
      .map((uid) => (uid === br.uid ? br : remaining.find((x) => x.uid === uid)))
      .filter((x): x is Card => Boolean(x))
    const hasWinDef = !hadDefense || openCards.some((x) => isDirectDefense(x, r.stats.mana))
    return { hasLibDef, hasWinDef }
  }

  // Keep validPairs ordering identical to V8 before shuffling so PRNG stream for valid seeds (e.g. seed 229) is preserved.
  const shuffled = shuffle(validPairs, roll)
  let fallbackSpec: { consumedUids: [string, string]; branches: [Card, Card] } | undefined
  for (const [a, b] of shuffled) {
    const consumedUids: [string, string] = [a.uid, b.uid]
    const remaining = r.cards.filter((x) => x.uid !== a.uid && x.uid !== b.uid)
    // Hard rule: when original library has a payable direct defense card, every branch must retain at least 1 payable direct defense card.
    const remainingHasDef = remaining.some((x) => isDirectDefense(x, r.stats.mana))
    const exclude = new Set<string>([a.name, b.name])
    let branchA: Card | undefined
    const f1 = fusion(a, b)
    const f2 = fusion(b, a)
    for (const f of [f1, f2]) {
      if (
        typeof f !== 'string' &&
        f.cost >= 0 &&
        f.cost <= r.stats.mana &&
        f.pages <= r.stats.memory &&
        !(owned.has(f.name) && f.name !== a.name && f.name !== b.name)
      ) {
        branchA = { ...f, uid: 'crucible_0' }
        break
      }
    }
    if (!branchA) {
      const pickedA = pickCrucibleProduct(mainElement(a), owned, exclude, r.stats.mana, r.stats.memory, roll, true)
      if (pickedA) branchA = { ...pickedA, uid: 'crucible_0' }
    }
    if (!branchA) continue
    exclude.add(branchA.name)
    const pickedB = pickCrucibleProduct(
      mainElement(b),
      owned,
      exclude,
      r.stats.mana,
      r.stats.memory,
      roll,
      defs[branchA.name]?.pool !== 'creation',
    )
    if (!pickedB || fullName(branchA) === fullName(pickedB)) continue
    const branchB: Card = { ...pickedB, uid: 'crucible_1' }
    if (hadDefense && !remainingHasDef && (!isDirectDefense(branchA, r.stats.mana) || !isDirectDefense(branchB, r.stats.mana))) {
      continue
    }
    const evalA = evaluateBranch(consumedUids, remaining, branchA)
    const evalB = evaluateBranch(consumedUids, remaining, branchB)
    if (!evalA.hasLibDef || !evalB.hasLibDef) continue
    const candidate = { consumedUids, branches: [branchA, branchB] as [Card, Card] }
    if (evalA.hasWinDef || evalB.hasWinDef) return candidate
    if (!fallbackSpec) fallbackSpec = candidate
  }
  return fallbackSpec
}

/**
 * Deterministic Phase 2B 4-slot × 3-choose-1 roll filtered against the run's real starter/graduated book.
 * Every gift's parameters are locked at roll time so title-return/reload never rerolls.
 */
export function rollGiftState(
  r: GiftRunContext,
  opts?: { floor1Elements?: readonly Element[]; allowStarChart?: boolean },
): GiftState {
  const roll = rng(r.seed ^ 0x7e41b305)

  // Prepare deterministic parameters for all 12 gifts (filtered against current book/pool)
  const eligibleHandles = HANDLE_CARD_NAMES.filter(
    (name) => validHandleHosts(r.cards, name, r.stats.mana).length > 0,
  )
  const shuffledHandles = shuffle(eligibleHandles, roll)
  const handleCardName = shuffledHandles[0] ?? ''

  const dualPair = rollDualPair(r.cards, roll)
  const oathSpec = rollOathSpec(r, roll)

  const bookW = width({ book: r.book, stats: r.stats })
  const canBorrowPage = r.book.length > bookW

  const f1Set = new Set(opts?.floor1Elements ?? [])
  const outerEls = elements.filter((el) => !f1Set.has(el))
  const rubbingPool = outerEls.length ? outerEls : elements
  const rubbingElement = rubbingPool[Math.floor(roll() * rubbingPool.length)]

  const folderCards = rollFolderCards(r, roll)

  const examPool =
    shuffledHandles.length > 1
      ? shuffledHandles.slice(1)
      : eligibleHandles.length
        ? eligibleHandles
        : shuffle(HANDLE_CARD_NAMES, roll)
  const examPrize = examPool[Math.floor(roll() * examPool.length)] ?? HANDLE_CARD_NAMES[0]

  const canBloodInk = r.cards.some((c) => defs[c.name]?.tier === '咒') && r.stats.shield > 6
  const arrayOptions = rollArrayOptions(r, roll)

  const canSeal = r.cards.some((c) => defs[c.name]?.tier === '咒')
  const crucible = rollCrucibleSpec(r, roll)
  const canStarChart = opts?.allowStarChart !== false

  const eligible: Record<1 | 2 | 3 | 4, GiftId[]> = {
    1: [
      ...(handleCardName ? (['handle_scroll'] as GiftId[]) : []),
      ...(dualPair ? (['dual_manuscript'] as GiftId[]) : []),
      ...(oathSpec ? (['element_oath'] as GiftId[]) : []),
    ],
    2: [
      ...(canBorrowPage ? (['borrow_page'] as GiftId[]) : []),
      'realm_rubbing',
      ...(folderCards.length === 3 ? (['lending_folder'] as GiftId[]) : []),
    ],
    3: [
      'harsh_exam',
      ...(canBloodInk ? (['blood_ink'] as GiftId[]) : []),
      ...(arrayOptions.length ? (['borrowed_array'] as GiftId[]) : []),
    ],
    4: [
      ...(canSeal ? (['rejection_seal'] as GiftId[]) : []),
      ...(crucible ? (['flawed_crucible'] as GiftId[]) : []),
      ...(canStarChart ? (['old_star_chart'] as GiftId[]) : []),
    ],
  }

  const offers: GiftId[] = []
  for (const slot of [1, 2, 3, 4] as const) {
    const pool = eligible[slot]
    if (pool.length) {
      offers.push(pool[Math.floor(roll() * pool.length)])
    }
  }

  return {
    offers,
    handleCardName,
    dualPair,
    oathSpec,
    rubbing: { element: rubbingElement, charges: 2, maxCharges: 2 },
    folder: { cards: folderCards, visitSeq: 0 },
    examPrize,
    examExtraName: '考官追问',
    examExtraDamage: 7,
    arrayOptions,
    crucible,
    chart: { used: false },
  }
}

export function previewTwoWindows(bookNames: readonly string[], thought: number): string[][] {
  const len = bookNames.length
  if (!len) return [[], []]
  const w = width({ book: bookNames, stats: { thought } })
  const win = (ptr: number) => Array.from({ length: Math.min(len, w) }, (_, i) => bookNames[(ptr + i) % len])
  return [win(0), win(w % len)]
}

export function suggestReplaceUids(
  r: GiftRunContext,
  addedPages: number,
  extraSafeCheck = true,
): string[] {
  const bookCards = r.book.map((uid) => r.cards.find((c) => c.uid === uid)!).filter(Boolean)
  let used = bookCards.reduce((s, c) => s + c.pages, 0)
  if (used + addedPages <= r.stats.memory) return []
  const picked: string[] = []
  const candidates = [...bookCards].reverse()
  // Prefer moving non-damage or high-page cards first, keeping at least 1 damage spell when possible
  const dmgCount = bookCards.filter((c) => isReliableDamage(c, r.stats.mana)).length
  let removedDmg = 0
  for (const pass of [0, 1]) {
    for (const c of candidates) {
      if (used + addedPages <= r.stats.memory) break
      if (picked.includes(c.uid)) continue
      const isDmg = isReliableDamage(c, r.stats.mana)
      if (pass === 0 && extraSafeCheck && isDmg && dmgCount - removedDmg <= 1) continue
      picked.push(c.uid)
      used -= c.pages
      if (isDmg) removedDmg++
    }
  }
  return picked
}

export function buildOathPendingView(
  r: GiftRunContext,
  g: GiftState,
  replaceUids: readonly string[],
): GiftOathPendingView | undefined {
  const spec = g.oathSpec
  if (!spec) return undefined
  const ritualCard = card(spec.ritual, 'oath_ritual_preview')
  const cantripCard = card(spec.cantrip, 'oath_cantrip_preview')
  const bookCards = r.book.map((uid) => r.cards.find((c) => c.uid === uid)!).filter(Boolean)
  const validReplace = replaceUids.filter((uid) => r.book.includes(uid))
  const kept = bookCards.filter((c) => !validReplace.includes(c.uid))
  const usedPages = bookCards.reduce((s, c) => s + c.pages, 0)
  const projectedPages =
    kept.reduce((s, c) => s + c.pages, 0) + ritualCard.pages + cantripCard.pages
  const willOverflow = projectedPages > r.stats.memory
  const beforeNames = bookCards.map((c) => fullName(c))
  const afterNames = [ritualCard.name, cantripCard.name, ...kept.map((c) => fullName(c))]
  return {
    kind: 'element_oath',
    element: spec.element,
    ritual: cardView(ritualCard, ''),
    cantrip: cardView(cantripCard, ''),
    bookCards: bookCards.map((c, i) => ({
      ...cardView(c, 'gift:oath-toggle:' + c.uid),
      bookIndex: i,
    })),
    replaceUids: validReplace,
    usedPages,
    projectedPages,
    capacity: r.stats.memory,
    willOverflow,
    beforeWindows: previewTwoWindows(beforeNames, r.stats.thought),
    afterWindows: previewTwoWindows(afterNames, r.stats.thought),
    canConfirm: !willOverflow,
    confirmWarning: willOverflow
      ? `换装后 ${projectedPages}/${r.stats.memory} 页超出书容，请再勾选移入藏卷的书页，或改选「默认收入藏卷」。`
      : undefined,
  }
}

export function buildArrayPendingView(
  r: GiftRunContext,
  g: GiftState,
  selectedName: string,
  replaceUids: readonly string[],
): GiftArrayPendingView | undefined {
  const names = g.arrayOptions ?? []
  if (!names.length) return undefined
  const pickedName = names.includes(selectedName) ? selectedName : names[0]
  const arrCard = card(pickedName, 'array_preview')
  const bookCards = r.book.map((uid) => r.cards.find((c) => c.uid === uid)!).filter(Boolean)
  const validReplace = replaceUids.filter((uid) => r.book.includes(uid))
  const kept = bookCards.filter((c) => !validReplace.includes(c.uid))
  const usedPages = bookCards.reduce((s, c) => s + c.pages, 0)
  const projectedPages = kept.reduce((s, c) => s + c.pages, 0) + arrCard.pages
  const willOverflow = projectedPages > r.stats.memory
  const beforeNames = bookCards.map((c) => fullName(c))
  const afterNames = [arrCard.name, ...kept.map((c) => fullName(c))]
  return {
    kind: 'borrowed_array',
    options: names.map((n) => cardView(card(n, 'arr_opt_' + n), 'gift:array-pick:' + n)),
    selectedName: pickedName,
    selectedCard: cardView(arrCard, ''),
    bookCards: bookCards.map((c, i) => ({
      ...cardView(c, 'gift:array-toggle:' + c.uid),
      bookIndex: i,
    })),
    replaceUids: validReplace,
    usedPages,
    projectedPages,
    capacity: r.stats.memory,
    willOverflow,
    beforeWindows: previewTwoWindows(beforeNames, r.stats.thought),
    afterWindows: previewTwoWindows(afterNames, r.stats.thought),
    canConfirm: !willOverflow,
    confirmWarning: willOverflow
      ? `装入首窗后 ${projectedPages}/${r.stats.memory} 页超出书容，请勾选移入藏卷的书页，或改选「仅收入藏卷」。`
      : undefined,
  }
}

export interface CruciblePlan {
  nextBookUids: string[]
  productInBook: boolean
  collectionReason?: 'materials_in_collection' | 'capacity'
  backfillCards: Card[]
  projectedPages: number
  windowBefore: number
  windowAfter: number
}

export function planCrucibleOutcome(
  r: GiftRunContext,
  consumedUids: readonly [string, string],
  product: Card,
): CruciblePlan {
  const consumedSet = new Set<string>(consumedUids)
  const oldW = width({ book: r.book, stats: r.stats })
  const firstBookIdx = r.book.findIndex((uid) => consumedSet.has(uid))
  const nextBookUids = r.book.filter((uid) => !consumedSet.has(uid))
  const pageOf = (uid: string) =>
    uid === product.uid ? product.pages : (r.cards.find((c) => c.uid === uid)?.pages ?? 0)
  let used = nextBookUids.reduce((s, uid) => s + pageOf(uid), 0)
  let productInBook = false
  let collectionReason: 'materials_in_collection' | 'capacity' | undefined

  if ((firstBookIdx >= 0 || nextBookUids.length < 3) && used + product.pages <= r.stats.memory) {
    const insertAt = firstBookIdx >= 0 ? Math.min(firstBookIdx, nextBookUids.length) : nextBookUids.length
    nextBookUids.splice(insertAt, 0, product.uid)
    used += product.pages
    productInBook = true
  } else {
    collectionReason =
      firstBookIdx < 0 && nextBookUids.length >= 3 && used + product.pages <= r.stats.memory
        ? 'materials_in_collection'
        : 'capacity'
  }

  // Window-width preservation: if consuming cards caused window width to shrink (e.g. Direct 4 -> 3 cards shrinks width 3 -> 2),
  // automatically backfill from remaining collection cards (preferring reliable damage, then smallest page cost)!
  const backfillCards: Card[] = []
  const remainingCol = r.cards
    .filter((c) => !consumedSet.has(c.uid) && !nextBookUids.includes(c.uid))
    .sort((a, b) => {
      const da = isReliableDamage(a, r.stats.mana) ? 0 : 1
      const db = isReliableDamage(b, r.stats.mana) ? 0 : 1
      return da - db || a.pages - b.pages
    })

  while (width({ book: nextBookUids, stats: r.stats }) < oldW && remainingCol.length) {
    const fitIdx = remainingCol.findIndex((c) => used + c.pages <= r.stats.memory)
    if (fitIdx < 0) break
    const picked = remainingCol.splice(fitIdx, 1)[0]
    nextBookUids.push(picked.uid)
    used += picked.pages
    backfillCards.push(picked)
  }

  // Anti-empty-book guard
  if (!nextBookUids.length) {
    if (product.pages <= r.stats.memory) {
      nextBookUids.push(product.uid)
      used = product.pages
      productInBook = true
      collectionReason = undefined
    } else {
      const fit = remainingCol.find((c) => c.pages <= r.stats.memory)
      if (fit) {
        nextBookUids.push(fit.uid)
        used = fit.pages
        backfillCards.push(fit)
      }
    }
  }

  return {
    nextBookUids,
    productInBook,
    collectionReason,
    backfillCards,
    projectedPages: used,
    windowBefore: oldW,
    windowAfter: width({ book: nextBookUids, stats: r.stats }),
  }
}

export function checkCrucibleBranchSafety(
  r: GiftRunContext,
  consumedUids: readonly [string, string],
  product: Card,
  plan: CruciblePlan = planCrucibleOutcome(r, consumedUids, product),
): {
  hadDefense: boolean
  hasLibraryDefense: boolean
  hasOpeningDefense: boolean
} {
  const hadDefense = r.cards.some((c) => isDirectDefense(c, r.stats.mana))
  const consumedSet = new Set<string>(consumedUids)
  const remaining = r.cards.filter((c) => !consumedSet.has(c.uid))
  const fullLib = [...remaining, product]
  const hasLibraryDefense = !hadDefense || fullLib.some((c) => isDirectDefense(c, r.stats.mana))
  const openCards = plan.nextBookUids
    .slice(0, plan.windowAfter)
    .map((uid) => (uid === product.uid ? product : remaining.find((c) => c.uid === uid)))
    .filter((c): c is Card => Boolean(c))
  const hasOpeningDefense = !hadDefense || openCards.some((c) => isDirectDefense(c, r.stats.mana))
  return { hadDefense, hasLibraryDefense, hasOpeningDefense }
}

export function buildCruciblePendingView(
  r: GiftRunContext,
  g: GiftState,
  selectedBranch: 0 | 1,
): GiftCruciblePendingView | undefined {
  const spec = g.crucible
  if (!spec) return undefined
  const c0 = r.cards.find((c) => c.uid === spec.consumedUids[0])
  const c1 = r.cards.find((c) => c.uid === spec.consumedUids[1])
  if (!c0 || !c1) return undefined
  const chosen = spec.branches[selectedBranch]
  const plan = planCrucibleOutcome(r, spec.consumedUids, chosen)
  const usedPages = r.book.reduce((s, uid) => s + (r.cards.find((c) => c.uid === uid)?.pages ?? 0), 0)
  const safety = checkCrucibleBranchSafety(r, spec.consumedUids, chosen, plan)
  const otherIdx: 0 | 1 = selectedBranch === 0 ? 1 : 0
  const otherBranch = spec.branches[otherIdx]
  const otherPlan = planCrucibleOutcome(r, spec.consumedUids, otherBranch)
  const otherSafe = checkCrucibleBranchSafety(r, spec.consumedUids, otherBranch, otherPlan).hasLibraryDefense
  const defenseHint = !safety.hasLibraryDefense
    ? otherSafe
      ? `此分支会耗尽最后的防御牌，请改选 ${otherIdx === 0 ? 'A' : 'B'} 或返回。`
      : '此分支会耗尽最后的防御牌，请取消返回改选其他赠礼。'
    : !safety.hasOpeningDefense
      ? '此分支首窗暂无直接防御牌（牌库仍保留防御牌，确认后可先在书房调序或装书）。'
      : undefined
  const bi0 = r.book.indexOf(c0.uid)
  const bi1 = r.book.indexOf(c1.uid)
  const consumed0 = cardView(c0, '')
  if (bi0 >= 0) consumed0.bookIndex = bi0
  const consumed1 = cardView(c1, '')
  if (bi1 >= 0) consumed1.bookIndex = bi1
  const prodSlot = plan.productInBook ? plan.nextBookUids.indexOf(chosen.uid) : -1
  return {
    kind: 'flawed_crucible',
    consumed: [consumed0, consumed1],
    branches: [
      cardView(spec.branches[0], 'gift:crucible-branch:0'),
      cardView(spec.branches[1], 'gift:crucible-branch:1'),
    ],
    selectedBranch,
    backfillCards: plan.backfillCards.map((c) => cardView(c, '')),
    usedPages,
    projectedPages: plan.projectedPages,
    capacity: r.stats.memory,
    windowBefore: plan.windowBefore,
    windowAfter: plan.windowAfter,
    productDestination: { inBook: plan.productInBook, bookSlot: prodSlot >= 0 ? prodSlot : undefined },
    canConfirm: plan.nextBookUids.length > 0 && plan.projectedPages <= r.stats.memory && safety.hasLibraryDefense,
    collectionReason: plan.collectionReason,
    confirmWarning: !plan.productInBook
      ? plan.collectionReason === 'materials_in_collection'
        ? `两张原料与成品「${fullName(chosen)}」都在藏卷，原书不变（战前可随时在书房装入）。`
        : `成品「${fullName(chosen)}」因书容限制将收入藏卷，保留当前书容 ${plan.projectedPages}/${r.stats.memory} 页。`
      : undefined,
    defenseHint,
  }
}

const CN_NUM = ['零', '一', '二', '三', '四', '五']

const HANDLE_PLAIN_GLOSS: Record<string, string> = {
  穿魂咒: '无视格挡',
  二重唱: '减半连放2次',
  蔓延: '减半连放3轮',
  瞬光引: '抢先快速施放',
  回响律: '连放+50%',
  扩域环: '改为群体',
  聚能核: '翻倍伤·下轮过载',
  回溯印: '连驻两轮窗口',
}

export function cleanPlayerText(text: string): string {
  return text.replace(/句柄「([^」]+)」/g, '附注「$1」').replace(/句柄/g, '附注')
}

export function giftOfferViews(r: GiftRunContext, g: GiftState): GiftOfferView[] {
  const out: GiftOfferView[] = []
  const bookCards = r.book.map((uid) => r.cards.find((c) => c.uid === uid)!).filter(Boolean)
  const w = width({ book: r.book, stats: r.stats })

  for (const id of g.offers) {
    if (id === 'handle_scroll') {
      const hosts = validHandleHosts(r.cards, g.handleCardName, r.stats.mana)
      const hc = cardView(card(g.handleCardName, 'gift_handle'), '')
      const gloss = HANDLE_PLAIN_GLOSS[g.handleCardName] ?? handle[g.handleCardName] ?? ''
      out.push({
        id,
        slot: 1,
        tag: '流派融合',
        title: '批注卷轴',
        shortCopy: gloss
          ? `赠「${g.handleCardName}」（${gloss}）·免费融1次`
          : `得${g.handleCardName}，可免费融合一次`,
        summary: `获「${g.handleCardName}」（${handle[g.handleCardName]}）与出塔前 1 次免费融合`,
        detail: `可从书内或藏卷的 ${hosts.length} 张可用法术中挑选主牌预览成品与页容，确认前可随时取消返回；也可仅将「${g.handleCardName}」收入藏卷。${cleanPlayerText(hc.materialEffect)}`,
        actionId: 'gift:pick:handle_scroll',
        cta: '挑选主牌',
        artBaseName: g.handleCardName,
        tone: 'gold',
        needsPending: true,
        pills: [
          { label: '卷轴', value: g.handleCardName },
          { label: '可用主牌', value: `${hosts.length} 张` },
        ],
        handleCard: hc,
        validHostCount: hosts.length,
      })
    } else if (id === 'dual_manuscript' && g.dualPair) {
      const { base, material, product } = g.dualPair
      out.push({
        id,
        slot: 1,
        tag: '流派融合',
        title: '双系实验手稿',
        shortCopy: `得两张材料，可合${product}`,
        summary: `直接获「${base}」与「${material}」入藏（可合「${product}」）`,
        detail: `直接将「${base}」与「${material}」收入藏卷，不改动原法术书；后续抵达魔力之地即可合成为「${product}」。`,
        actionId: 'gift:pick:dual_manuscript',
        cta: '收下赠礼',
        artBaseName: product,
        tone: 'gold',
        pills: [
          { label: '入藏材料', value: `${base} + ${material}` },
          { label: '可合成品', value: product },
        ],
      })
    } else if (id === 'element_oath' && g.oathSpec) {
      const { element, ritual, cantrip } = g.oathSpec
      out.push({
        id,
        slot: 1,
        tag: '流派融合',
        title: '元素专精契',
        shortCopy: `得一张${element}系式和一张${element}系咒`,
        summary: `获 ${element}系【式】「${ritual}」与【咒】「${cantrip}」，可入藏或换装首窗`,
        detail: `获得 ${element}系【式】「${ritual}」与【咒】「${cantrip}」。点开可预览直接入藏或换装进首窗后的页容与首两窗变化，换下旧页完好留在藏卷，确认前不改原书。`,
        actionId: 'gift:pick:element_oath',
        cta: '预览换装',
        artBaseName: ritual,
        tone: 'gold',
        needsPending: true,
        pills: [
          { label: `${element}系【式】`, value: ritual },
          { label: `${element}系【咒】`, value: cantrip },
        ],
      })
    } else if (id === 'borrow_page') {
      const outCard = bookCards[w - 1]
      const inCard = bookCards[w]
      const example =
        outCard && inCard
          ? `以当前法术书为例：首轮可将第 ${w} 张「${outCard.name}」暂换为第 ${w + 1} 张「${inCard.name}」，下回合仍按原步长翻进。`
          : '每战限 1 次，排牌前将当前窗末张与下一张临时互换，下回合仍按原步长翻进。'
      out.push({
        id,
        slot: 2,
        tag: '书环改写',
        title: '借一页',
        shortCopy: '每战一次，末张暂换成下一张',
        summary: '每战限 1 次，排牌前将窗末张与紧邻下一张临时互换',
        detail: `${example}锚定、休眠、消融或冻结中的牌不可借换；撤回至空队列可取消反悔，点击施放才消耗本战次数。`,
        actionId: 'gift:pick:borrow_page',
        cta: '收下赠礼',
        artBaseName: '吹翻书页',
        tone: 'rule',
      })
    } else if (id === 'realm_rubbing' && g.rubbing) {
      const el = g.rubbing.element
      const d = biomes.find((b) => b.element === el)!
      const maxCharges = g.rubbing.maxCharges
      out.push({
        id,
        slot: 2,
        tag: '法则改写',
        title: '外域拓本',
        shortCopy: `本局${maxCharges}次，改用${el}域法则`,
        summary: `整局 ${maxCharges} 次将本战法则改为「${d.name}（${el}域）」（每战限 1 次，排牌前启用）`,
        detail: `触发时发动「${resonance[el]}」并将本战法则替换为「${law(d, 1)}」；整局限 ${maxCharges} 次且不补满。`,
        actionId: 'gift:pick:realm_rubbing',
        cta: '收下赠礼',
        artBackdrop: el,
        tone: 'rule',
        pills: [
          { label: '外域效果', value: `${el}域 · ${resonance[el]}` },
          { label: '整局次数', value: `${maxCharges} 次（不补满）` },
        ],
      })
    } else if (id === 'lending_folder' && g.folder?.cards.length) {
      out.push({
        id,
        slot: 2,
        tag: '魔力之地借阅',
        title: '借阅夹',
        shortCopy: '每到魔力之地可借一张术',
        summary: '内藏 3 张异系【术】，每座魔力之地可借 1 张入书试读',
        detail: `夹内备有 ${g.folder.cards.join('、')}。借入牌占书容且锁定不可作为融合主体或材料；抵达下座魔力之地可选择归还（书内仅剩此牌禁归还）或续借。`,
        actionId: 'gift:pick:lending_folder',
        cta: '收下赠礼',
        artBaseName: g.folder.cards[0],
        tone: 'rule',
        pills: [{ label: '可借【术】', value: g.folder.cards.join(' / ') }],
      })
    } else if (id === 'harsh_exam') {
      const costPart = `+${g.examExtraDamage}伤`
      const prizeGloss = HANDLE_PLAIN_GLOSS[g.examPrize] ?? handle[g.examPrize] ?? ''
      out.push({
        id,
        slot: 3,
        tag: '可选精英挑战',
        title: '严苛考题',
        shortCopy: prizeGloss
          ? `精英首轮${costPart}，胜得「${g.examPrize}」（${prizeGloss}）`
          : `精英首轮${costPart}，胜得${g.examPrize}`,
        costHighlight: costPart,
        summary: `第 1 层标出 1 场可选「守题精英」，胜后必得「${g.examPrize}」`,
        detail: `守题精英首轮追加【术魔】「${g.examExtraName}」（${g.examExtraDamage} 伤）；奖励走独立领取位，不占常规掉落，且不与地图「借道」精英重叠。`,
        actionId: 'gift:pick:harsh_exam',
        cta: '收下赠礼',
        artBaseName: g.examPrize,
        tone: 'risk',
        pills: [
          { label: '额外意图', value: `${g.examExtraName}（${g.examExtraDamage} 伤〔术魔〕）` },
          { label: '必掉', value: g.examPrize },
        ],
        examPrize: g.examPrize,
        examExtra: `${g.examExtraName}（${g.examExtraDamage} 伤〔术魔〕）`,
      })
    } else if (id === 'blood_ink') {
      const cur = r.stats.shield
      const next = Math.max(1, cur - 6)
      const costPart = `魔盾${cur}→${next}`
      out.push({
        id,
        slot: 3,
        tag: '节奏契约',
        title: '血墨契约',
        shortCopy: `每战首咒快速，${costPart}`,
        costHighlight: costPart,
        summary: '每战首次手动施放的【咒】获得【快速】，代价开局基础魔盾 −6',
        detail: `每战首张非快速手动【咒】不触发敌方反击拍位（撤回重排可恢复本次机会）；代价是开局基础魔盾永久减少 6（${cur} → ${next}）。`,
        actionId: 'gift:pick:blood_ink',
        cta: `签约 · ${costPart}`,
        artBaseName: '腐血凝壳',
        tone: 'risk',
        pills: [
          { label: '收益', value: '每战首【咒】快速' },
          { label: '代价', value: `基础魔盾 ${cur} → ${next}` },
        ],
      })
    } else if (id === 'borrowed_array' && g.arrayOptions?.length) {
      const cnCount = CN_NUM[g.arrayOptions.length] ?? String(g.arrayOptions.length)
      const costPart = '开阵当轮禁式'
      out.push({
        id,
        slot: 3,
        tag: '阵法契约',
        title: '借阵手稿',
        shortCopy: `${cnCount}阵选一，${costPart}`,
        costHighlight: costPart,
        summary: `从 ${g.arrayOptions.length} 张可负担【阵】中明选 1 张（可预览装入首窗或入藏）`,
        detail: `可选【阵】：${g.arrayOptions.join('、')}。代价：开启该借阵的当回合不可使用【式】（战内排阵后【式】实时置灰，撤回即恢复）；确认前不改原书。`,
        actionId: 'gift:pick:borrowed_array',
        cta: '挑选阵法',
        artBaseName: g.arrayOptions[0],
        tone: 'risk',
        needsPending: true,
        pills: [
          { label: '可选【阵】', value: g.arrayOptions.join(' / ') },
          { label: '代价', value: '开阵当回合禁【式】' },
        ],
      })
    } else if (id === 'rejection_seal') {
      out.push({
        id,
        slot: 4,
        tag: '无伤赌注',
        title: '退稿红章',
        shortCopy: '连胜三战不破盾，免费精炼一咒',
        summary: '连续 3 场战斗不发生魔盾归零破盾，一次性免费精炼 1 张【咒】',
        detail: '兑现时可任选 1 张【咒】免费精炼，或改获其同名材料入藏；战中任一段受击致正盾归零会重置计数（回盾不洗记录，主动自耗盾不算破盾）。',
        actionId: 'gift:pick:rejection_seal',
        cta: '收下赠礼',
        artBaseName: '魔力护盾',
        tone: 'alchemy',
      })
    } else if (id === 'flawed_crucible' && g.crucible) {
      const c0 = r.cards.find((c) => c.uid === g.crucible!.consumedUids[0])
      const c1 = r.cards.find((c) => c.uid === g.crucible!.consumedUids[1])
      const b0 = g.crucible.branches[0]
      const b1 = g.crucible.branches[1]
      const costPart = '消耗两张旧牌'
      out.push({
        id,
        slot: 4,
        tag: '炼金博弈',
        title: '残次炼金釜',
        shortCopy: `${costPart}，选一张成品`,
        costHighlight: costPart,
        summary: `消耗「${c0?.name ?? ''}」与「${c1?.name ?? ''}」，二选一炼成「${fullName(b0)}」或「${fullName(b1)}」`,
        detail: `消耗「${c0?.name ?? ''}」与「${c1?.name ?? ''}」，从「${fullName(b0)}」与「${fullName(b1)}」中择一炼成。若消耗导致缩窗会自动从藏卷补页保窗宽，确认前可随时取消返回。`,
        actionId: 'gift:pick:flawed_crucible',
        cta: '预览炼成',
        artBaseName: b0.name,
        tone: 'alchemy',
        needsPending: true,
        pills: [
          { label: '消耗两牌', value: `${c0?.name ?? ''} + ${c1?.name ?? ''}` },
          { label: '可选成品', value: `${fullName(b0)} / ${fullName(b1)}` },
        ],
      })
    } else if (id === 'old_star_chart') {
      const costPart = '本局禁跳路'
      out.push({
        id,
        slot: 4,
        tag: '星图博弈',
        title: '旧星图',
        shortCopy: `可换一次裂隙，${costPart}`,
        costHighlight: costPart,
        summary: '整局 1 次，在选域页把另一落选域换作本层裂隙（代价：裂隙不能跳路）',
        detail: '更换前会预告能否与本域合出新法术；换后锁死，且穿过裂隙后只带回法则页，不能跳过前方两列。',
        actionId: 'gift:pick:old_star_chart',
        cta: '签约 · 禁跳路',
        artBaseName: '星辰碾压',
        tone: 'risk',
        pills: [
          { label: '能力', value: '整局 1 次更换裂隙' },
          { label: '代价', value: '裂隙不可跳路' },
        ],
      })
    }
  }
  return out
}

export function activeGiftBadge(g?: GiftState): ActiveGiftBadgeView | undefined {
  if (!g?.chosen) return undefined
  switch (g.chosen) {
    case 'handle_scroll':
      return { id: 'handle_scroll', title: '批注卷轴', status: `已获「${g.handleCardName}」` }
    case 'dual_manuscript':
      return {
        id: 'dual_manuscript',
        title: '双系实验手稿',
        status: g.dualPair ? `胚子已入藏 → ${g.dualPair.product}` : '双系胚子已入藏',
      }
    case 'element_oath':
      return {
        id: 'element_oath',
        title: '元素专精契',
        status: g.oathSpec ? `${g.oathSpec.element}系 · ${g.oathSpec.ritual}+${g.oathSpec.cantrip}` : '已缔约',
      }
    case 'borrow_page':
      return { id: 'borrow_page', title: '借一页', status: '每战 1 次排牌前借换窗外页' }
    case 'realm_rubbing': {
      const rb = g.rubbing
      return {
        id: 'realm_rubbing',
        title: '界页拓本',
        status: rb ? `${rb.element}域残响 · 剩余 ${rb.charges}/${rb.maxCharges} 次` : '已用尽',
        ready: Boolean(rb && rb.charges > 0),
      }
    }
    case 'lending_folder': {
      const fd = g.folder
      return {
        id: 'lending_folder',
        title: '借阅夹',
        status: fd?.borrowedName ? `在借「${fd.borrowedName}」（不可融）` : '魔力之地可借 1 张【术】',
      }
    }
    case 'harsh_exam':
      return {
        id: 'harsh_exam',
        title: '严苛考题',
        status: g.examDone ? `已通过 · 获「${g.examPrize}」` : `第 1 层守题精英 · 必掉「${g.examPrize}」`,
      }
    case 'blood_ink':
      return { id: 'blood_ink', title: '血墨契约', status: '每战首手动【咒】快速（护盾 −6）' }
    case 'borrowed_array':
      return {
        id: 'borrowed_array',
        title: '借阵手稿',
        status: `「${g.borrowedArrayName ?? '借阵'}」· 开阵当轮禁【式】`,
      }
    case 'rejection_seal': {
      const seal = g.seal ?? { streak: 0, ready: false, redeemed: false }
      if (seal.redeemed) return { id: 'rejection_seal', title: '退稿红章', status: '已兑现' }
      if (seal.ready) return { id: 'rejection_seal', title: '退稿红章', status: '3/3 已达成 · 可免费精炼【咒】', ready: true }
      return { id: 'rejection_seal', title: '退稿红章', status: `无破盾连胜 ${seal.streak} / 3` }
    }
    case 'flawed_crucible':
      return { id: 'flawed_crucible', title: '残次炼金釜', status: '已完成开局炼成' }
    case 'old_star_chart': {
      const ch = g.chart
      return {
        id: 'old_star_chart',
        title: '旧星图',
        status: ch?.used ? '已锁死裂隙 · 禁跳路' : '可选域改配 1 次裂隙 · 禁跳路',
        ready: !ch?.used,
      }
    }
  }
}

export function buildSanctuaryLendingView(
  r: GiftRunContext,
  g?: GiftState,
): LendingFolderSanctuaryView | undefined {
  if (g?.chosen !== 'lending_folder' || !g.folder) return undefined
  const fd = g.folder
  const used = r.book.reduce((s, uid) => s + (r.cards.find((c) => c.uid === uid)?.pages ?? 0), 0)
  const borrowedCardRaw = fd.borrowedUid ? r.cards.find((c) => c.uid === fd.borrowedUid) : undefined
  const overdue = Boolean(borrowedCardRaw && (fd.borrowedAtVisit ?? 0) < fd.visitSeq)
  const actedThisVisit = fd.actedVisit === fd.visitSeq
  const wouldEmptyBook = Boolean(
    borrowedCardRaw && r.book.includes(borrowedCardRaw.uid) && r.book.length <= 1,
  )
  const returnDisabled = wouldEmptyBook
    ? '书内仅剩此借阅牌，请先在法术书装入其他牌或选择续借，禁止归还至空书'
    : undefined

  const options =
    !borrowedCardRaw && !actedThisVisit
      ? fd.cards.map((name, index) => {
          const c = card(name, 'folder_opt_' + index)
          c.borrowed = true
          const projectedPages = used + c.pages
          const disabled =
            projectedPages > r.stats.memory
              ? `书容不足（借入后 ${projectedPages}/${r.stats.memory} 页），请先在法术书腾出页数`
              : undefined
          return {
            index,
            actionId: 'folder:borrow:' + index,
            card: cardView(c, 'folder:borrow:' + index),
            projectedPages,
            capacity: r.stats.memory,
            disabled,
          }
        })
      : []

  const note = overdue
    ? `上次借阅的「${borrowedCardRaw!.name}」已到期：可归还后改借他牌，或续借（计入本座魔力之地借阅次数）。`
    : borrowedCardRaw
      ? `本座魔力之地已借阅「${borrowedCardRaw.name}」（占 ${borrowedCardRaw.pages} 页，锁定不可融合；抵达下座魔力之地可归还或续借）。`
      : actedThisVisit
        ? '本座魔力之地借阅额度已用完。'
        : '从夹中任选 1 张异系【术】借入法术书（占书容，锁定不可作为融合主体或材料）。'

  return {
    borrowedCard: borrowedCardRaw ? cardView(borrowedCardRaw, '') : undefined,
    overdue,
    actedThisVisit,
    returnActionId: overdue ? 'folder:return' : undefined,
    returnDisabled,
    renewActionId: overdue ? 'folder:renew' : undefined,
    options,
    note,
  }
}

export function buildSealRedeemView(
  cards: readonly Card[],
  bookIds: readonly string[],
  memory: number,
  g?: GiftState,
): SealRedeemView | undefined {
  if (g?.chosen !== 'rejection_seal' || !g.seal?.ready || g.seal.redeemed) return undefined
  const used = cards.reduce((sum, c) => sum + (bookIds.includes(c.uid) ? c.pages : 0), 0)
  const spells = cards.filter((c) => defs[c.name]?.tier === '咒' && !c.borrowed)
  if (!spells.length) return undefined
  const items: SealRedeemItemView[] = spells.map((c) => {
    const sim = fusion(c, card(c.name, 'seal_sim'))
    let refineDisabled = typeof sim === 'string' ? sim : undefined
    let refineSummary = ''
    if (typeof sim !== 'string') {
      const inBook = bookIds.includes(c.uid)
      const projected = used + (inBook ? sim.pages - c.pages : 0)
      if (inBook && projected > memory && bookIds.length <= 1) {
        refineDisabled = `精炼后 ${projected}/${memory} 页超容，且书内仅剩此 1 张牌无法退回藏卷（可改选获同名材料）`
        refineSummary = refineDisabled
      } else {
        const overflow = projected > memory ? `（超容 ${projected}/${memory} 页将移入藏卷）` : `（书容 ${projected}/${memory} 页）`
        refineSummary = `免费精炼为 ${fullName(sim)} · ${sim.cost}费/${sim.pages}页${overflow}`
      }
    } else {
      refineSummary = sim
    }
    return {
      uid: c.uid,
      card: cardView(c, 'seal:refine:' + c.uid),
      refineActionId: 'seal:refine:' + c.uid,
      refineDisabled,
      refineSummary,
      copyActionId: 'seal:copy:' + c.uid,
      copySummary: `另获 1 张「${c.name}」同名材料入藏`,
    }
  })
  return {
    title: '退稿红章 · 3 战无破盾达成',
    desc: '一次性兑现：任选 1 张【咒】免费精炼，或获其同名材料入藏。',
    items,
  }
}
