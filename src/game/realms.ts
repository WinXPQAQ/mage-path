import {
  makeFloorSites,
  reachableSites,
  rng,
  shuffle,
  type DetourChallenge,
  type ExamChallenge,
  type Floor,
} from './atlas'
import { biomes, law } from './biomes'
import { card, defs, fusion, mainElement, type Card } from './cards'
import type { Element, RealmCandidateView, RealmChartSwapView, RealmRecipeHint } from './types'

export interface RealmCandidate {
  theme: number
  echo: number
  floorSeed: number
  detour?: DetourChallenge
}

export interface RunPlan {
  /** 3 shuffled groups × 3 biome indices (drawn from the 38 legal partitions). */
  groups: [number, number, number][]
  /** Per-floor (index 0..2) 3 candidates with partner-first bound rifts & 1 optional detour challenge. */
  offers: RealmCandidate[][]
  /** Chosen candidate index per revealed floor (length 0..3). */
  picked: number[]
}

let cachedSymPairs: Set<string> | undefined
let cachedPartitions38: [number, number, number][][] | undefined

function basicCardsByElement(el: Element): string[] {
  return Object.keys(defs).filter((n) => defs[n].pool === 'basic' && mainElement(defs[n]) === el)
}

/** Symmetric creation-recipe partner relation derived directly from real fusion() on basic cards. */
function symRecipePairs(): Set<string> {
  if (cachedSymPairs) return cachedSymPairs
  const basic = Object.keys(defs).filter((n) => defs[n].pool === 'basic')
  const pairs = new Set<string>()
  for (const a of basic) {
    const ca = card(a, 'ra')
    const ea = mainElement(defs[a])
    for (const b of basic) {
      const eb = mainElement(defs[b])
      if (ea === eb) continue
      const res = fusion(ca, card(b, 'rb'))
      if (typeof res !== 'string' && res.name !== a) {
        pairs.add(`${ea}-${eb}`)
        pairs.add(`${eb}-${ea}`)
      }
    }
  }
  cachedSymPairs = pairs
  return pairs
}

export function hasRecipePartner(themeA: number, themeB: number): boolean {
  if (themeA === themeB) return false
  const ea = biomes[themeA]?.element
  const eb = biomes[themeB]?.element
  if (!ea || !eb) return false
  return symRecipePairs().has(`${ea}-${eb}`)
}

/**
 * Enumerate all 280 unordered partitions of the 9 realms into 3 triples and keep the exact 38
 * partitions where EVERY one of the 27 main-realm selection paths has >= 2 floors with a
 * same-group creation-recipe partner.
 */
export function legalRealmPartitions(): readonly [number, number, number][][] {
  if (cachedPartitions38) return cachedPartitions38
  const all: [number, number, number][][] = []
  function build(rem: number[], cur: [number, number, number][]) {
    if (!rem.length) {
      all.push(cur)
      return
    }
    const first = rem[0]
    for (let i = 1; i < rem.length; i++) {
      for (let j = i + 1; j < rem.length; j++) {
        const triple: [number, number, number] = [first, rem[i], rem[j]]
        const rest = rem.filter((_, idx) => idx !== 0 && idx !== i && idx !== j)
        build(rest, [...cur, triple])
      }
    }
  }
  build([0, 1, 2, 3, 4, 5, 6, 7, 8], [])
  cachedPartitions38 = all.filter((partition) => {
    for (const a of partition[0]) {
      for (const b of partition[1]) {
        for (const c of partition[2]) {
          const ok = (g: [number, number, number], main: number) =>
            g.some((x) => x !== main && hasRecipePartner(main, x)) ? 1 : 0
          if (ok(partition[0], a) + ok(partition[1], b) + ok(partition[2], c) < 2) return false
        }
      }
    }
    return true
  })
  return cachedPartitions38
}

/**
 * Partner-first rift binding iron rule (§2.2):
 * Given a 3-realm group and a main-realm candidate `theme`, filter the other 2 realms in the SAME
 * group for creation-recipe partners (either direction). Pick by seed if 1 or 2 match; only fall
 * back to non-partner realms in the same group when 0 match.
 * Guarantees 1026/1026 main-realm paths across all 38 partitions achieve >= 2 recipe-partner floors.
 */
export function bindRiftForTheme(
  group: readonly [number, number, number],
  theme: number,
  roll: () => number,
): number {
  const others = group.filter((x) => x !== theme)
  const partners = others.filter((x) => hasRecipePartner(theme, x))
  const pool = partners.length ? partners : others
  return pool[Math.floor(roll() * pool.length)]
}

/** Pick 2 distinct exotic-domain alchemy materials (independent of player's current book). */
function rollDetourMaterials(theme: number, echo: number, roll: () => number): { element: Element; materials: [string, string] } {
  const themeEl = biomes[theme].element
  // Prefer an exotic partner element (different from main theme) with >= 2 basic cards that can act as materials
  const partnerThemes = biomes
    .map((_, idx) => idx)
    .filter((idx) => idx !== theme && hasRecipePartner(theme, idx))
  // Slightly prefer an exotic partner outside the bound echo so detour adds distinct alchemy options
  const outsideEcho = partnerThemes.filter((idx) => idx !== echo)
  const poolIdx = outsideEcho.length ? outsideEcho : partnerThemes.length ? partnerThemes : biomes.map((_, i) => i).filter((i) => i !== theme)
  const chosenIdx = poolIdx[Math.floor(roll() * poolIdx.length)]
  const el = biomes[chosenIdx].element
  const basics = basicCardsByElement(el).filter((n) => defs[n].tier !== '阵')
  const shuffled = shuffle(basics, roll)
  const m1 = shuffled[0] ?? basicCardsByElement(el)[0]
  const m2 = shuffled[1] ?? shuffled[0]
  return { element: el, materials: [m1, m2] }
}

/** Generate a deterministic 3-floor RunPlan locked to `seed`. */
export function makeRunPlan(seed: number): RunPlan {
  const roll = rng(seed ^ 0x2a1f9c3d)
  const parts = legalRealmPartitions()
  const basePartition = parts[Math.floor(roll() * parts.length)]
  const shuffledGroups = shuffle(basePartition, roll).map((g) => shuffle(g, roll) as [number, number, number])

  const offers: RealmCandidate[][] = shuffledGroups.map((group, floorIdx) => {
    const level = floorIdx + 1
    const candidates: (RealmCandidate & { elites: string[] })[] = group.map((theme) => {
      const echo = bindRiftForTheme(group, theme, roll)
      const floorSeed = Math.floor(roll() * 0x7fffffff)
      const previewSites = makeFloorSites(level, rng(floorSeed), false)
      const elites = reachableSites(previewSites)
        .filter((s) => s.kind === 'elite')
        .map((s) => s.id)
      return { theme, echo, floorSeed, elites }
    })

    // Attach 1 seed-fixed optional "借道" challenge to a candidate with reachable elites
    const detourEligible = candidates.filter((c) => c.elites.length > 0)
    if (detourEligible.length) {
      const picked = detourEligible[Math.floor(roll() * detourEligible.length)]
      const nodeId = picked.elites[Math.floor(roll() * picked.elites.length)]
      const { element, materials } = rollDetourMaterials(picked.theme, picked.echo, roll)
      picked.detour = { nodeId, element, materials }
    }

    return candidates.map(({ theme, echo, floorSeed, detour }) => ({
      theme,
      echo,
      floorSeed,
      detour,
    }))
  })

  return { groups: shuffledGroups, offers, picked: [] }
}

/** Construct the real Floor from a selected RealmCandidate, optionally assigning Floor-1 Exam Elite on a distinct elite node. */
export function buildFloorFromCandidate(
  candidate: RealmCandidate,
  level: number,
  examSpec?: { prize: string; extraIntentName: string; extraIntentDamage: number },
): Floor {
  const floorRoll = rng(candidate.floorSeed)
  const sites = makeFloorSites(level, floorRoll, false)
  const pocket = makeFloorSites(level, floorRoll, true)
  const floor: Floor = {
    theme: candidate.theme,
    echo: candidate.echo,
    sites,
    pocket,
    visited: [],
    at: '',
    portal: '',
    detour: candidate.detour ? { ...candidate.detour, materials: [...candidate.detour.materials] } : undefined,
  }
  if (examSpec) {
    const reachableElites = reachableSites(sites).filter(
      (s) => s.kind === 'elite' && s.id !== floor.detour?.nodeId,
    )
    const examSite = reachableElites[0]
    if (examSite) {
      floor.exam = {
        nodeId: examSite.id,
        prize: examSpec.prize,
        extraIntentName: examSpec.extraIntentName,
        extraIntentDamage: examSpec.extraIntentDamage,
      }
    }
  }
  return floor
}

function projectedOverflowNote(
  bookIds: readonly string[],
  cards: readonly Card[],
  capacity: number,
  base: Card,
  product: Card,
  materialUid?: string,
): string | undefined {
  const used = cards.reduce((sum, c) => sum + (bookIds.includes(c.uid) ? c.pages : 0), 0)
  const inBookBase = bookIds.includes(base.uid)
  const inBookMat = materialUid ? bookIds.includes(materialUid) : false
  const projected = used + (inBookBase ? product.pages - base.pages : product.pages) - (inBookMat ? (cards.find((c) => c.uid === materialUid)?.pages ?? 0) : 0)
  return projected > capacity ? `装书后 ${projected}/${capacity} 页（可先入藏）` : undefined
}

/**
 * Compute Spec v2 §2.2 pre-confirm recipe-partner impact forecast for Slot 4 "旧星图"
 * when swapping a realm candidate's bound rift to the other unpicked realm in the same 3-realm group.
 */
export function analyzeChartSwap(
  candidate: RealmCandidate,
  group: readonly [number, number, number],
  index: number,
): RealmChartSwapView | undefined {
  const altEcho = group.find((t) => t !== candidate.theme && t !== candidate.echo)
  if (altEcho === undefined) return undefined
  const curName = biomes[candidate.echo].name
  const altBiome = biomes[altEcho]
  const beforePartner = hasRecipePartner(candidate.theme, candidate.echo)
  const afterPartner = hasRecipePartner(candidate.theme, altEcho)
  let impact: RealmChartSwapView['impact']
  let warning: string
  if (beforePartner && !afterPartner) {
    impact = 'lose'
    warning = `改换为「${altBiome.name}」后，将失去与本域合新法术的裂隙搭档（原裂隙「${curName}」可与本域合成新法术）`
  } else if (beforePartner && afterPartner) {
    impact = 'change'
    warning = `将更换可合新法术的裂隙（由「${curName}」改为「${altBiome.name}」，仍可合成新法术）`
  } else if (!beforePartner && afterPartner) {
    impact = 'gain'
    warning = `新裂隙「${altBiome.name}」可与本域合成新法术`
  } else {
    impact = 'neutral'
    warning = `原裂隙「${curName}」与新裂隙「${altBiome.name}」均无直接新法术配方`
  }
  return {
    actionId: 'chart:swap:' + index,
    altEcho,
    altEchoName: altBiome.name,
    altEchoElement: altBiome.element,
    beforePartner,
    afterPartner,
    impact,
    warning,
  }
}

/**
 * Scan player's entire card pool (book + collection) with real fusion() against a realm candidate
 * and produce result-first recipe recommendations ("现可合" / "可寻材料" / "已有成品" / "本域产出").
 */
export function analyzeRealmCandidate(
  cards: readonly Card[],
  bookIds: readonly string[],
  capacity: number,
  candidate: RealmCandidate,
  index: number,
  level: number,
  chartGroup?: readonly [number, number, number],
): RealmCandidateView {
  const d = biomes[candidate.theme]
  const echo = biomes[candidate.echo]
  const echoIsPartner = hasRecipePartner(candidate.theme, candidate.echo)
  const ownedNames = new Set(cards.map((c) => c.name))
  const themeBasics = basicCardsByElement(d.element)

  const readyHints: RealmRecipeHint[] = []
  const seekHints: RealmRecipeHint[] = []
  const ownedHints: RealmRecipeHint[] = []
  const seenProducts = new Set<string>()

  // 1. Check already-owned pairs ("现可合") that involve this realm's element (either ingredient or product)
  for (const base of cards) {
    for (const mat of cards) {
      if (base.uid === mat.uid) continue
      const res = fusion(base, mat)
      if (typeof res === 'string' || res.name === base.name) continue
      const involves =
        mainElement(base) === d.element ||
        mainElement(mat) === d.element ||
        mainElement(res) === d.element
      if (!involves) continue
      if (seenProducts.has(res.name)) continue
      seenProducts.add(res.name)
      const overflowNote = projectedOverflowNote(bookIds, cards, capacity, base, res, mat.uid)
      if (ownedNames.has(res.name)) {
        ownedHints.push({
          status: 'owned',
          product: res.name,
          base: base.name,
          material: mat.name,
          text: `已有成品「${res.name}」（${base.name} + ${mat.name}）`,
        })
      } else {
        readyHints.push({
          status: 'ready',
          product: res.name,
          base: base.name,
          material: mat.name,
          overflowNote,
          text: `现可合：${base.name} + ${mat.name} → ${res.name}${overflowNote ? ' · ' + overflowNote : ''}`,
        })
      }
    }
  }

  // 2. Check seeking a basic drop from this realm in BOTH fusion directions ("可寻材料" / "已有成品")
  for (const dropName of themeBasics) {
    const dropCard = card(dropName, 'sim_drop')
    for (const owned of cards) {
      // Direction A: owned (base) + dropCard (material)
      const resA = fusion(owned, dropCard)
      if (typeof resA !== 'string' && resA.name !== owned.name && !seenProducts.has(resA.name)) {
        seenProducts.add(resA.name)
        const overflowNote = projectedOverflowNote(bookIds, cards, capacity, owned, resA)
        if (ownedNames.has(resA.name)) {
          ownedHints.push({
            status: 'owned',
            product: resA.name,
            base: owned.name,
            material: dropName,
            dropName,
            text: `已有成品「${resA.name}」`,
          })
        } else {
          seekHints.push({
            status: 'seek',
            product: resA.name,
            base: owned.name,
            material: dropName,
            dropName,
            overflowNote,
            text: `可寻${dropName} → ${owned.name} + ${dropName} = ${resA.name}${overflowNote ? ' · ' + overflowNote : ''}`,
          })
        }
      }
      // Direction B: dropCard (base) + owned (material) — crucial for Wind/Heavy/etc.
      const resB = fusion(dropCard, owned)
      if (typeof resB !== 'string' && resB.name !== dropName && !seenProducts.has(resB.name)) {
        seenProducts.add(resB.name)
        const overflowNote = projectedOverflowNote(bookIds, cards, capacity, dropCard, resB, owned.uid)
        if (ownedNames.has(resB.name)) {
          ownedHints.push({
            status: 'owned',
            product: resB.name,
            base: dropName,
            material: owned.name,
            dropName,
            text: `已有成品「${resB.name}」`,
          })
        } else {
          seekHints.push({
            status: 'seek',
            product: resB.name,
            base: dropName,
            material: owned.name,
            dropName,
            overflowNote,
            text: `可寻${dropName} → ${dropName} + ${owned.name} = ${resB.name}${overflowNote ? ' · ' + overflowNote : ''}`,
          })
        }
      }
    }
  }

  // 3. Also note owned creations whose primary or major element (>=30%) matches this realm
  for (const c of cards) {
    if (
      defs[c.name]?.pool === 'creation' &&
      (mainElement(c) === d.element || (c.mix[d.element] ?? 0) >= 30) &&
      !seenProducts.has(c.name)
    ) {
      seenProducts.add(c.name)
      ownedHints.push({
        status: 'owned',
        product: c.name,
        text: `已有成品「${c.name}」（本域可寻同系素材精炼）`,
      })
    }
  }

  const ordered = [...readyHints, ...seekHints, ...ownedHints]
  const fallback: RealmRecipeHint = {
    status: 'drop',
    text: `产出 ${d.element}系法术（如 ${themeBasics.slice(0, 2).join('、')}）与${d.element}域残响`,
  }
  const recipes = ordered.length ? ordered.slice(0, 3) : [fallback]
  const lead = recipes[0]
  const shortGain =
    lead.status === 'ready' && lead.product
      ? `可合 ${lead.product}`
      : lead.status === 'seek' && (lead.dropName || lead.material || lead.product)
        ? `寻 ${lead.dropName ?? lead.material ?? lead.product}`
        : lead.status === 'owned' && lead.product
          ? `已有 ${lead.product}`
          : `产 ${d.element}系`
  const lawRiskMap: Partial<Record<Element, string>> = {
    风: `敌加${2 + level}伤风切`,
    蚀: `每轮盾−${1 + level}`,
    电: `奇轮敌伤+${10 + 5 * level}%`,
    光: `敌首攻+${15 + 5 * level}%`,
    重: `敌末攻+${15 + 5 * level}%`,
    魔: `有阶敌攻+${level}`,
    力: '完挡敌+1力',
  }

  return {
    index,
    actionId: 'realm:' + index,
    theme: candidate.theme,
    name: d.name,
    element: d.element,
    sovereign: d.sovereign,
    echo: candidate.echo,
    echoName: echo.name,
    echoElement: echo.element,
    echoIsPartner,
    law: law(d, level),
    lawRisk: lawRiskMap[d.element],
    headlineStatus: lead.status,
    headline: lead.text,
    shortGain,
    recipes,
    detour: candidate.detour
      ? {
          nodeId: candidate.detour.nodeId,
          element: candidate.detour.element,
          materials: [...candidate.detour.materials],
          summary: `可选精英挑战：胜后二选一换取${candidate.detour.element}域材料「${candidate.detour.materials[0]}」或「${candidate.detour.materials[1]}」`,
        }
      : undefined,
    chartSwap: chartGroup ? analyzeChartSwap(candidate, chartGroup, index) : undefined,
  }
}
