import { startAcademy, upgradeAcademySave, academyView, academyAction, allowLessonTurn, afterLessonTurn, type Academy } from './academy'
import { monsterDrops } from './drops'
import { grantXp, insert, forge, newVisit, placeName, sanctuaryView, sanctuaryChoices, drawSpell, rollEvent, encounterChoices, eventSubtitle, resolveEvent, eventKind, eventName, type Visit, type ActiveEvent } from './places'
import { applyTutorialView, tutorialRegion, tutorialPolicy, type TutorialBattle, type TutorialIds, type TutorialStep } from './tutorial'
import { paths, type PathId } from './paths'
import { feedback, toggleSound, soundEnabled } from './sound'
import { card, cardView, defs, fullName, fusion, mainElement, type Card } from './cards'
import {
  startBattle,
  enqueue,
  enqueueAtSlot,
  reorderQueue,
  reorderSlot,
  swapSlots,
  insertSlotAtGap,
  removeAtSlot,
  removeHoleAtSlot,
  selectHoleAtSlot,
  normalizeQueueSlots,
  hasHoles,
  holeCount,
  compactHoles,
  clearUnlocked,
  undo,
  resolve,
  nextRound,
  battleHand,
  battlePages,
  bookWindow,
  borrowSwapInfo,
  toggleBorrowPage,
  rubbingInfo,
  toggleRealmRubbing,
  isBloodInkNextQuick,
  isShooterProtected,
  queueView,
  enemyBadges,
  makeIntentAudit,
  previewIntents,
  printedPower,
  width,
  playerBadges,
  recordBeat,
  snapshot,
  enemyStatus,
  reactions,
  intentText,
  enemy,
  guard,
  attack,
  type Battle,
  type IntentAudit,
} from './combat'
import {
  makeAtlas,
  makeTutorialFloor, tutorialGroup, tutorialCounter,
  accessible,
  regionView,
  training,
  encounter,

  rng,
  bossTells,
  type Floor,
  type Site,
} from './atlas'
import { analyzeChartSwap, analyzeRealmCandidate, buildFloorFromCandidate, makeRunPlan, type RunPlan } from './realms'
import {
  activeGiftBadge,
  buildArrayPendingView,
  buildCruciblePendingView,
  buildOathPendingView,
  buildSanctuaryLendingView,
  buildSealRedeemView,
  checkCrucibleBranchSafety,
  giftOfferViews,
  planCrucibleOutcome,
  rollGiftState,
  suggestReplaceUids,
  validHandleHosts,
  type GiftState,
} from './gifts'
import { biomes, law, resonance, bargains } from './biomes'
import type { Beat, CardView, Element, FusionBadgeTone, FusionPreviewView, FusionTokenItem, GiftId, StudyRoundWindow, StudyStatItem, Choice, GameView, Phase, MapNode, RegionView } from './types'

const slot = 'mage-path.expedition.v1'
const stats0 = () => ({ mana: 6, purity: 0, memory: 10, thought: 3, shield: 20 })
export interface Run {
  tutorialFloor?: Floor
  tutorialStep?: TutorialStep
  tutorialIds?: TutorialIds
  version: 1
  seed: number
  phase: Phase
  level: number
  hp: number
  wins: number
  stats: GameView['stats']
  floors: Floor[]
  inRift: boolean
  training: boolean
  cards: Card[]
  book: string[]
  seq: number
  battle?: Battle
  node: string
  path?: PathId
  origin?: 'academy' | 'expedition' | 'legacy'
  graduated?: boolean
  plan?: RunPlan
  gift?: GiftState
  examReward?: { prize: string; claimed: boolean }
  detourOffer?: { element: Element; materials: [string, string] }
  seenHints?: { sanctuary?: boolean; rift?: boolean }
  activeHint?: 'sanctuary' | 'rift'
  academy?: Academy
  studyReturn?: 'event' | 'reward' | 'realm'
  playerLevel: number
  xp: number
  xpNext: number
  sanctuary?: Visit
  activeEvent?: ActiveEvent
  rewardSources?: string[]
  rewards: string[]
  points: number
  journal: string[]
  clues: number[]
  message: string
  selected: string
  material: string
  pickMaterial: boolean
  entered: number
  story?: number
  traceLevel?: number
  lesson?: boolean
  sparring?: boolean
}
let run: Run | undefined,
  saved: Run | undefined,
  title = true,
  notice = ''
function readSave() {
  try {
    const raw = localStorage.getItem(slot)
    if (!raw) return
    const v: Run = JSON.parse(raw, (key, value) => key === 'tier' && value === '无' ? '物理' : value)
    if (
      v?.version !== 1 ||
      !Number.isInteger(v.seed) ||
      !Number.isInteger(v.level) ||
      v.level < 1 ||
      v.level > 3
    )
      return
    if (
      !['battle', 'map', 'study', 'reward', 'event', 'loss', 'win', 'gift', 'realm'].includes(v.phase) ||
      !v.stats ||
      !Number.isFinite(v.hp)
    )
      return
    if (
      !Array.isArray(v.cards) ||
      !Array.isArray(v.book) ||
      !v.cards.every((c) => defs[c.name] && c.uid && c.mix && c.mods && Array.isArray(c.handles))
    )
      return
    if (
      !v.book.every((uid) => v.cards.some((c) => c.uid === uid)) ||
      !Array.isArray(v.floors) ||
      (v.plan ? v.floors.length > 3 : v.floors.length !== 3)
    )
      return
    if (
      v.plan &&
      (!Array.isArray(v.plan.groups) ||
        v.plan.groups.length !== 3 ||
        !Array.isArray(v.plan.offers) ||
        v.plan.offers.length !== 3 ||
        !Array.isArray(v.plan.picked))
    )
      return
    if (
      !v.floors.every(
        (f) =>
          biomes[f.theme] &&
          biomes[f.echo] &&
          Array.isArray(f.sites) &&
          Array.isArray(f.pocket) &&
          Array.isArray(f.visited),
      )
    )
      return
    if (
      v.phase === 'battle' &&
      (!v.battle?.book.length || !v.battle.enemies.length || !Array.isArray(v.battle.queue))
    )
      return
    if (!Array.isArray(v.rewards) || !Array.isArray(v.journal) || !Array.isArray(v.clues)) return
    if (v.playerLevel === undefined && v.tutorialStep) upgradeTutorialSave(v)
    v.playerLevel ??= 1
    v.xp ??= 0
    v.xpNext = 100
    if (v.phase === 'event' && !v.tutorialStep && !v.academy && !v.activeEvent && !v.sanctuary) {
      const site = activeSite(v)
      if (site?.kind === 'event') v.activeEvent = rollEvent(v, biome(v), v.seed ^ site.variant)
      if (site?.kind === 'camp' && !v.inRift) v.sanctuary = newVisit(biome(v).element)
    }
    upgradeAcademySave(v)
    if (v.battle) normalizeQueueSlots(v.battle)
    saved = v
  } catch {
    /* An unreadable save leaves the title and new expedition available. */
  }
}
const listeners = new Set<() => void>()
// A replay in memory carries presentation metadata. Version 1 persists only its original
// fields, so a long combat log cannot inflate a save or change what older clients read.
function savedBeat({ actor, side, name, detail, target, group, element, tier, after }: Beat) {
  return { actor, side, name, detail, target, group, element, tier,
    after: after && { hp: after.hp, shield: after.shield, block: after.block,
      temperature: after.temperature,
      enemies: after.enemies.map(({ name, hp, block, status }) => ({ name, hp, block, status })),
    },
  }
}
const commit = () => {
  if (run && !title) {
    saved = run
    try {
      const battle = run.battle
      const data = battle ? { ...run, battle: { ...battle, last: battle.last.map(savedBeat) } } : run
      localStorage.setItem(slot, JSON.stringify(data))
    } catch {
      /* memory session stays playable */
    }
  }
  notify()
}
function notify() {
  for (const fn of listeners) fn()
}
export function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
const ch = (id: string, label: string, detail?: string, disabled?: string): Choice => ({
  id,
  label,
  detail,
  disabled,
})
function get(r: Run, id: string) {
  return r.cards.find((c) => c.uid === id)
}
const book = (r: Run) => r.book.map((id) => get(r, id)!).filter(Boolean)
const pages = (r: Run) => book(r).reduce((s, c) => s + c.pages, 0)
const f = (r: Run) => r.floors[r.level - 1]
const biome = (r: Run) => {
  const cur = f(r)
  if (cur) return biomes[r.inRift ? cur.echo : cur.theme]
  const firstOffer = r.plan?.offers[r.level - 1]?.[0]
  return firstOffer ? biomes[firstOffer.theme] : biomes[0]
}
const activeSite = (r: Run) => {
  const cur = f(r)
  return cur ? (r.inRift ? cur.pocket : cur.sites).find((s) => s.id === r.node) : undefined
}
function log(r: Run, line: string) {
  r.journal.push(line)
  if (r.journal.length > 50) r.journal.shift()
}
function validBook(r: Run) {
  return !r.book.length
    ? '请先装入至少一张牌'
    : pages(r) > r.stats.memory
      ? '法术书超出 ' + (pages(r) - r.stats.memory) + ' 页'
      : undefined
}
export function newRun(seed: number): Run {
  const r: Run = {
    version: 1, playerLevel: 1, xp: 0, xpNext: 100,
    seed,
    phase: 'map',
    level: 1,
    hp: 10,
    wins: 0,
    stats: stats0(),
    floors: makeAtlas(seed, biomes),
    inRift: false,
    training: true,
    cards: [],
    book: [],
    seq: 0,
    node: '',
    rewards: [],
    points: 0,
    journal: [],
    clues: [],
    message: '',
    selected: '',
    material: '',
    pickMaterial: false,
    entered: 0,
  }
  for (const n of ['斥力壁垒', '火焰箭', '烈焰封锁', '火球']) r.book.push(insert(r, n).uid)
  return r
}
const createSeed = () => {
  const seed = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('seed')
  return seed && /^\d{1,10}$/.test(seed) && Number(seed) <= 0xffffffff
    ? Number(seed)
    : crypto.getRandomValues(new Uint32Array(1))[0]
}
function restartLegacyTutorial(r: Run) {
  r.phase = 'battle'
  r.battle = startBattle(
    book(r),
    r.stats,
    r.hp,
    training(),
    1,
    '',
    0,
    '先排「斥力壁垒 → 火焰箭 → 烈焰封锁 → 火焰箭 → 火焰箭」。观察史莱姆回血的位置。',
  )
}
function clearStudySelection(r: Run) {
  r.selected = r.material = ''
  r.pickMaterial = false
}
function startTutorialBattle(r: Run, site: TutorialBattle) {
  r.phase = 'battle'
  r.message = ''
  r.tutorialStep = `battle:${site}`
  const enemies = site === 't0' ? training() : site === 't2' ? tutorialGroup() : tutorialCounter()
  r.battle = startBattle(book(r), r.stats, r.hp, enemies, 1, '')
  if (site === 't3') {
    // The counter lesson grants its opening cast a one-mana discount. nextRound clears it.
    r.battle.mods['discount' + r.tutorialIds!.counter] = 1
  }
}
// Earlier four-station v1 saves lack ritual and sanctuary state. Resume at the matching
// station boundary with its earned cards; an in-progress slime fight can resume exactly.
function upgradeTutorialSave(r: Run) {
  const old = r.tutorialStep!, ids = r.tutorialIds!
  r.floors = makeAtlas(r.seed,biomes)
  r.tutorialFloor!.sites = makeTutorialFloor().sites
  r.playerLevel = 1
  r.xp = 0
  r.xpNext = 100
  if (old === 'map:t0' || old === 'battle:t0') return
  ids.ritual = insert(r,'燃烬仪式').uid
  r.xp = 25
  if (old === 'map:t1' || old === 'study:grow') {
    r.points = 0
    r.stats.shield = 20
    if (old === 'study:grow') enterTutorialSite(r,'t1')
    return
  }
  r.playerLevel = 2
  const ball = r.book.indexOf(ids.fireball)
  if (ball >= 0 && old !== 'study:book') r.book.unshift(...r.book.splice(ball,1))
  if (old.startsWith('study:')) {
    r.sanctuary = {...newVisit('tutorial'), trained:true,
      fusesLeft:old === 'study:return' ? 0 : old === 'study:fuse-variant' ? 1 : 2}
    if (old === 'study:return') {clearStudySelection(r);r.tutorialStep = 'study:equip-ritual'}
    return
  }
  r.book.push(ids.ritual)
  if (old.endsWith('t2')) {
    if (old !== 'map:t2') {r.hp = 10; startTutorialBattle(r,'t2')}
    return
  }
  ids.field = insert(r,'源魔永恒阵').uid
  ids.counter ??= insert(r,'法术反制').uid
  r.playerLevel = 4
  r.stats.memory = 14
  r.stats.shield = 26
  r.book = [ids.counter,ids.field,ids.barrier,ids.fireball,ids.bookFirebolt,ids.ritual]
  if (old === 'battle:t3' || old === 'retry:t3') {r.hp=10;startTutorialBattle(r,'t3')}
}
function enterTutorialSite(r: Run, id: string) {
  // Dispatch already checked the exact open node against tutorialPolicy.
  r.node = r.tutorialFloor!.at = id
  r.message = ''
  if (id === 't1') {
    clearStudySelection(r)
    r.phase = 'event'
    r.sanctuary = newVisit('tutorial')
    r.tutorialStep = 'sanctuary:meditate'
  } else startTutorialBattle(r, id as TutorialBattle)
}
function offerTutorialRetry(r: Run) {
  r.battle = undefined
  r.hp = 10
  r.tutorialStep = r.node === 't2' ? 'retry:t2' : 'retry:t3'
  r.phase = 'event'
  r.message = '本次演练结束，生命已恢复，可以重新挑战本站。'
}
function finishTutorialBattle(r: Run) {
  const b = r.battle!
  if (!b.hp) return offerTutorialRetry(r)
  r.battle = undefined
  r.hp = b.hp
  r.wins++
  log(r, '击败' + b.id + ' · ' + b.round + ' 回合 · 生命 ' + b.hp + ' / 魔盾 ' + b.shield)
  if (r.node === 't3') {
    r.tutorialFloor!.visited.push('t3')
    r.tutorialStep = 'clear'
    r.phase = 'event'
    r.message = ''
    return
  }
  const elite = r.node === 't2'
  grantXp(r, elite ? 200 : 25)
  r.rewards = elite ? ['源魔永恒阵','二重唱','炎幕蒸腾'] : ['燃烬仪式','炎幕蒸腾','引火种']
  r.rewardSources = r.rewards.map(() => elite ? '精英掉落' : '教学拾遗')
  r.tutorialStep = elite ? 'reward:t2' : 'reward:t0'
  r.phase = 'reward'
  r.message = elite ? '精英固定 +200 经验，连升两级，获得 2 点成长。' : '首胜获得 25 经验，选择战利品。'
}
function takeTutorialReward(r: Run) {
  const ids = r.tutorialIds!
  const chosen = insert(r,r.rewards[0])
  if (r.tutorialStep === 'reward:t0') {
    ids.ritual = chosen.uid
    ids.colFirebolt = insert(r,'火焰箭').uid
    ids.ice = insert(r,'寒冰锥').uid
    r.tutorialStep = 'map:t1'
    r.message = '获得燃烬仪式与两张融合材料。前往暮光魔泉。'
  } else {
    ids.field = chosen.uid
    ids.counter = insert(r,'法术反制').uid
    r.points -= 2
    r.stats.memory += 4
    r.book = [ids.counter,ids.field,ids.barrier,ids.fireball,ids.bookFirebolt,ids.ritual!]
    r.hp = 10
    r.tutorialStep = 'map:t3'
    r.message = '精英的 2 点成长已用于扩展记忆力至 14 页，装入源魔永恒阵与法术反制。休整后生命回满。'
  }
  r.tutorialFloor!.visited.push(r.node)
  r.rewards = []
  r.rewardSources = undefined
  r.phase = 'map'
}
function advanceTutorialStudy(r: Run, action: string) {
  const ids = r.tutorialIds!
  switch (r.tutorialStep) {
    case 'study:grow':
      r.tutorialStep = 'study:book'
      break
    case 'study:book':
      if (r.book[0] !== ids.fireball) return
      r.tutorialStep = 'study:fuse-normal'
      break
    case 'study:fuse-normal':
    case 'study:fuse-variant': {
      const normal = r.tutorialStep === 'study:fuse-normal'
      if (action !== 'book:fuse' || get(r, (normal ? ids.colFirebolt : ids.ice)!)) return
      r.tutorialStep = normal ? 'study:fuse-variant' : 'study:equip-ritual'
      break
    }
    case 'study:equip-ritual':
      if (!r.book.includes(ids.ritual!)) return
      r.tutorialStep = 'study:return'
      break
    case 'study:return':
      r.tutorialStep = 'sanctuary:leave'
      break
    default: return
  }
  clearStudySelection(r)
}
const DIRECT_STARTER_ROSTER = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球', '寒冰锥', '魔力护盾'].sort()

function isOriginalDirectRoster(r: Run): boolean {
  if (r.cards.length !== DIRECT_STARTER_ROSTER.length) return false
  if (r.cards.some((c) => c.k !== 0 || c.handles.length > 0 || Object.values(c.mods).some(Boolean))) return false
  const names = r.cards.map((c) => c.name).sort()
  return DIRECT_STARTER_ROSTER.every((n, i) => names[i] === n)
}

function planPathBinding(r: Run, pathId: PathId): { grantNames: string[]; targetBookNames: string[] } | null {
  const p = paths[pathId]
  const simCards: Card[] = r.cards.map((c) => structuredClone(c))
  let simSeq = r.seq
  for (const name of p.grant) {
    simCards.push(card(name, 'c' + ++simSeq))
  }
  const used = new Set<string>()
  const matched: Card[] = []
  for (const name of p.book) {
    const found = simCards.find((c) => c.name === name && !used.has(c.uid))
    if (!found) return null
    used.add(found.uid)
    matched.push(found)
  }
  const totalPages = matched.reduce((sum, c) => sum + c.pages, 0)
  if (totalPages > r.stats.memory) return null
  return { grantNames: p.grant, targetBookNames: p.book }
}

function allowsLegacyStudy(r: Run): boolean {
  if (r.entered || r.path || r.graduated || r.tutorialStep || r.academy || r.training) return false
  if (r.plan || r.gift || r.origin === 'academy' || r.origin === 'legacy' || r.origin === 'expedition') return false
  // 旧 V8 存档（无 origin / graduated / plan）仅对能从原始牌库结构确认的直攀局开放（兼容书房调序/装卸）
  return isOriginalDirectRoster(r)
}

export function beginPhase2Ascent(r: Run) {
  r.training = false
  r.floors = []
  r.plan = makeRunPlan(r.seed)
  r.gift = rollGiftState(r, {
    floor1Elements: r.plan.offers[0].map((c) => biomes[c.theme].element),
    allowStarChart: true,
  })
  r.phase = 'gift'
  r.node = ''
  r.inRift = false
  delete r.examReward
  delete r.detourOffer
  r.message = '启程前，从导师的四份赠礼中选择一份，可同步预览首层三域与当前法术书。'
}

function canTakePath(r: Run, pathId: PathId): boolean {
  return allowsLegacyStudy(r) && Boolean(planPathBinding(r, pathId))
}

function completeTutorial(r: Run) {
  delete r.tutorialFloor
  delete r.tutorialStep
  delete r.tutorialIds
  r.origin = 'legacy'
  r.lesson = r.training = r.inRift = false
  r.level = 1
  r.hp = 10
  r.wins = r.entered = 0
  r.node = ''
  r.phase = 'map'
  r.message = '正式三层攀登开启！从底部亮起的节点自下而上进发，也可先整备法术书。'
}
function nodeLabel(r: Run, n: Site, enemies?: ReturnType<typeof encounter>) {
  const d = biome(r)
  if (n.kind === 'battle' || n.kind === 'elite') {
    const lead = (enemies ?? encounter(d, r.level, n))[0]
    return (n.kind === 'elite' ? '精英 · ' : '') + (lead.eliteKind === 'twins' ? '双生镜使' : lead.name)
  }
  return {
    boss: d.sovereign,
    camp: r.inRift ? '回归门扉' : placeName(d.element),
    event: eventName({kind:eventKind(rng(r.seed ^ n.variant)), element:d.element}),
    rift: '裂隙 · ' + biomes[f(r).echo].name,
  }[n.kind]
}
function riftHint(r: Run) {
  const world = biomes[f(r).echo]
  const chartNote = r.gift?.chosen === 'old_star_chart' ? '（禁跳路）' : ''
  const materials = Object.entries(defs).filter(
    ([, d]) => d.pool === 'basic' && mainElement(d) === world.element,
  )
  for (const base of book(r))
    for (const [name] of materials) {
      const result = fusion(base, card(name, 'outside'))
      if (typeof result !== 'string' && result.name !== base.name)
        return `${world.element}系掉落，可合「${result.name}」${chartNote}`
    }
  return `${world.element}系掉落 · ${resonance[world.element]}${chartNote}`
}
function siteInfo(r: Run, n: Site, foes?: ReturnType<typeof encounter>) {
  const d = biome(r)
  const floor = f(r)
  if (n.kind === 'rift') return riftHint(r)
  if (n.kind === 'battle' || n.kind === 'elite' || n.kind === 'boss') {
    const enemies = foes ?? encounter(d, r.level, n)
    const exam = !r.inRift && floor?.exam?.nodeId === n.id ? floor.exam : undefined
    const detour = !r.inRift && floor?.detour?.nodeId === n.id ? floor.detour : undefined
    const prefix = exam
      ? `【严苛考题 · 守题精英】首轮追加额外意图「${exam.extraIntentName}（${exam.extraIntentDamage} 伤〔术魔〕）」；胜后独立必得「${exam.prize}」。`
      : detour
        ? `【借道精英 · 可选挑战】胜后可将常规掉落二选一置换为${detour.element}域材料「${detour.materials[0]}」或「${detour.materials[1]}」（绕行无惩罚）。`
        : ''
    const intro =
      n.kind === 'elite'
        ? '精英 · 胜后 +200 经验，固定升两级，并可选精英手法'
        : n.kind === 'boss'
          ? bossTells[d.element] + ' 胜后 +200 经验，并回复 2 生命。'
          : '普通遭遇 · 胜后 +25 经验，可选牌或升一级'
    const plaqueHint = enemies[0]?.plaque ? `〔${enemies[0].plaque}〕` : ''
    return (
      prefix +
      intro +
      '。敌阵：' +
      enemies.map((e) => e.name).join('、') +
      plaqueHint +
      '。首组：' +
      enemies.map((e) => intentText(e.script[0][0], e)).join('；')
    )
  }
  return {
    camp: r.inRift ? '回到进入裂隙时的地图位置' : '可融合两次，并选择一项修行',
    event: d.name + '的专属奇遇。进入后可查看具体代价和回报。',
  }[n.kind]
}
function enterNode(r: Run, id: string) {
  const floor = f(r)
  if (!floor) return
  const allowed = accessible(floor, r.inRift)
  if (!allowed.includes(id) || validBook(r)) return
  const n = (r.inRift ? floor.pocket : floor.sites).find((x) => x.id === id)!
  r.node = id
  floor.at = id
  floor.visited.push(id)
  r.entered++
  r.message = ''
  if (['battle', 'elite', 'boss'].includes(n.kind)) {
    const d = biome(r)
    const foes = encounter(d, r.level, n)
    const exam = !r.inRift && floor.exam?.nodeId === n.id ? floor.exam : undefined
    r.phase = 'battle'
    r.battle = startBattle(
      book(r),
      r.stats,
      r.hp,
      foes,
      r.level,
      d.element,
      n.kind === 'boss' ? r.level : n.kind === 'elite' && foes.length === 1 ? r.level : n.kind === 'elite' ? 1 : 0,
      law(d, r.level) +
        (n.kind === 'boss' ? ' ' + bossTells[d.element] : '') +
        (exam ? ` 【严苛考题】首轮追加「${exam.extraIntentName} ${exam.extraIntentDamage}伤」` : ''),
    )
    if (exam && r.battle.enemies[0]) {
      r.battle.enemies[0].intents.push({
        name: exam.extraIntentName,
        kind: 'attack',
        value: exam.extraIntentDamage,
        element: '魔',
        tier: '术',
      })
    }
    if (r.gift?.chosen === 'borrow_page') r.battle.borrowLimit = 1
    if (r.gift?.chosen === 'realm_rubbing' && r.gift.rubbing) {
      r.battle.rubbingElement = r.gift.rubbing.element
      r.battle.rubbingCharges = r.gift.rubbing.charges
      r.battle.rubbingMaxCharges = r.gift.rubbing.maxCharges
    }
    if (r.gift?.chosen === 'blood_ink') r.battle.bloodInk = true
    if (r.gift?.chosen === 'borrowed_array' && r.gift.borrowedArrayUid) {
      r.battle.borrowedArrayUid = r.gift.borrowedArrayUid
    }
    environment(r.battle)
  } else {
    r.phase = 'event'
    delete r.activeHint
    if (n.kind === 'camp' && !r.inRift) {
      r.sanctuary = newVisit(biome(r).element)
      if (r.gift?.chosen === 'lending_folder' && r.gift.folder) {
        r.gift.folder.visitSeq = (r.gift.folder.visitSeq ?? 0) + 1
      }
      if (!r.seenHints?.sanctuary) {
        ;(r.seenHints ??= {}).sanctuary = true
        r.activeHint = 'sanctuary'
      }
    }
    if (n.kind === 'rift' && !r.seenHints?.rift) {
      ;(r.seenHints ??= {}).rift = true
      r.activeHint = 'rift'
    }
    if (n.kind === 'event') r.activeEvent = rollEvent(r, biome(r), r.seed ^ n.variant)
  }
}
function environment(b: Battle) {
  if (b.round === 1 && ['火', '冰'].includes(b.rules))
    b.temperature = (b.level + 1) * (b.rules === '火' ? 1 : -1)
  if (b.rules === '蚀') {
    for (const e of b.enemies) if (e.hp) e.status['侵蚀'] = (e.status['侵蚀'] ?? 0) + b.level + 1
    if (b.shield > 0) b.shield = Math.max(1, b.shield - b.level - 1)
  }
  if (b.rules === '风') {
    b.mana++
    b.enemies.find((e) => e.hp > 0)?.intents.push(attack('顺风风切', 2 + b.level, '风'))
  }
}
function settleTurn(b: Battle, audit?: IntentAudit[][], preserveHoles = false) {
  const beats = resolve(b, audit, preserveHoles)
  if (b.hp && b.enemies.some((e) => e.hp > 0)) {
    const before = snapshot(b)
    nextRound(b)
    if (b.hp && b.enemies.some((e) => e.hp > 0)) environment(b)
    b.tip = ''
    recordBeat(b, beats, before, {
      turnStart: true, actionKind: 'round', targetSide: 'field',
      transitionEvents: b.lastTransitionEvents ? structuredClone(b.lastTransitionEvents) : undefined,
      actor: '法术书',
      side: 'world',
      name: '书页轮转',
      target: '战场',
      group: (beats.at(-1)?.group ?? 0) + 1,
      detail: '第 ' + b.round + ' 回合 · 场温 ' + b.temperature + ' · 魔力 ' + b.mana,
    })
  }
  return beats
}
function options(r:Run) {
  const d=biome(r), site=activeSite(r)!
  const roll=rng(r.seed ^ Math.imul(r.entered+1,31337) ^ (site.variant??0))
  const name=r.battle!.dropMonsterName ?? (r.battle!.enemies[0]?.eliteKind === 'twins' ? '双生镜使' : r.battle!.enemies[0].name)
  const picks=monsterDrops(name,d.element,site.kind==='elite'||site.kind==='boss'?site.kind:'battle',roll)
  r.rewardSources=picks.map((n,i)=>i===3?'稀有掉落':name+' · '+mainElement(defs[n]))
  return picks
}
function rewardDetail(r: Run, name: string, i: number) {
  const d = defs[name],
    next = card(name, 'offer')
  const used = pages(r) + next.pages,
    length = r.book.length + 1,
    window = length < 3 ? 1 : Math.min(length - 1, r.stats.thought)
  const lines = [
    d.tier + ' · ' + (d.cost < 0 ? '特殊费用' : d.cost + ' 费') + ' · ' + d.pages + ' 页 · ' + d.text,
    r.rewardSources?.[i] ?? (r.training ? '教学拾遗' : '旅途拾遗'),
    used > r.stats.memory
      ? '超容 ' + (used - r.stats.memory) + ' 页，仍可收藏'
      : '装入书末 ' +
        used +
        '/' +
        r.stats.memory +
        ' 页 · 第 ' +
        (Math.floor(r.book.length / window) + 1) +
        ' 回合入窗',
  ]
  for (const base of book(r)) {
    const result = fusion(base, next)
    if (typeof result !== 'string' && result.name !== base.name) {
      lines.push('可炼成 · ' + base.name + '＋' + name + ' → ' + result.name)
      break
    }
  }
  return lines.join('｜')
}
function finishBattle(r: Run) {
  if (r.tutorialStep) return finishTutorialBattle(r)
  const b = r.battle!
  if (r.sparring) {
    r.sparring = false
    r.phase = 'map'
    r.battle = undefined
    r.message = b.hp
      ? '双敌演练完成，铜石守卫与小鬼的协同已破解。'
      : '演练结束。试试先反制小鬼，或把单体伤害集中在它身上。'
    if (b.hp) r.lesson = false
    return
  }
  r.hp = b.hp
  if (!b.hp) {
    r.phase = 'loss'
    log(r, '止步于' + b.id + '，坚持了 ' + b.round + ' 回合。')
    return
  }
  r.cards = r.cards.filter((c) => c.charges !== 0)
  r.book = r.book.filter((uid) => get(r, uid))
  r.wins++
  r.phase = 'reward'
  if (r.training) {
    r.rewards = ['火焰箭', '魔力护盾', '二重唱']
    insert(r, '寒冰锥')
    insert(r, '法术反制')
    r.points++
    r.stats.shield += 2
    r.message = '拾得寒冰锥。到魔力之地用火球作主体、寒冰锥作材料，可炼成热冲击。'
  } else {
    const site = activeSite(r)!
    const floor = f(r)
    r.rewards = options(r)
    const amount = site.kind === 'battle' ? 25 : 200
    grantXp(r, amount)
    if (site.kind === 'boss') r.hp = Math.min(10, r.hp + 2)
    let extraNote = ''
    if (!r.inRift && floor?.exam?.nodeId === site.id && !r.gift?.examDone) {
      r.examReward = { prize: floor.exam.prize, claimed: false }
      extraNote += ` 守题精英通过！可于独立奖励位领取「${floor.exam.prize}」。`
    }
    if (!r.inRift && floor?.detour?.nodeId === site.id) {
      r.detourOffer = { element: floor.detour.element, materials: [...floor.detour.materials] }
      extraNote += ` 借道挑战达成！可二选一置换${floor.detour.element}域材料。`
    }
    if (r.gift?.chosen === 'rejection_seal') {
      r.gift.seal ??= { streak: 0, ready: false, redeemed: false }
      if (!r.gift.seal.redeemed && !r.gift.seal.ready) {
        if (b.shieldBroken) {
          r.gift.seal.streak = 0
          log(r, '退稿红章：本战曾破盾，连胜计数重置为 0/3。')
          extraNote += ' 退稿红章：本战曾破盾，连胜归零（0/3）。'
        } else {
          r.gift.seal.streak++
          if (r.gift.seal.streak >= 3) {
            r.gift.seal.ready = true
            log(r, '退稿红章达成（3/3）！可免费精炼 1 张【咒】或获其同名材料入藏。')
            extraNote += ' 退稿红章（3/3）已达成！可免费精炼 1 张【咒】。'
          } else {
            log(r, `退稿红章：无破盾连胜 ${r.gift.seal.streak}/3。`)
          }
        }
      }
    }
    r.message =
      (site.kind === 'boss' ? '获得' + biome(r).element + '域核心（' + r.level + '/3），恢复 2 生命。' : '') +
      '胜利获得 ' +
      amount +
      ' 经验。' +
      extraNote
  }
  log(r, '击败' + b.id + ' · ' + b.round + ' 回合 · 剩余生命 ' + r.hp)
  r.battle = undefined
}
function afterReward(r: Run) {
  if (r.examReward && !r.examReward.claimed) {
    insert(r, r.examReward.prize)
    r.examReward.claimed = true
    if (r.gift) r.gift.examDone = true
    log(r, '已自动领取守题精英奖励「' + r.examReward.prize + '」入藏卷。')
  }
  delete r.examReward
  delete r.detourOffer
  r.rewards = []
  r.phase = 'study'
  r.message = ''
  r.selected = r.book[0] ?? ''
  r.material = ''
  r.pickMaterial = false
  if (r.training) {
    r.training = false
    r.lesson = true
    r.node = ''
    return
  }
  const site = activeSite(r)
  if (site?.kind === 'boss') {
    if (r.level === 3) {
      r.phase = 'win'
      log(r, r.story === 3 ? '把散落的页码还给了绘图师。' : '三枚核心集齐，回到法师塔。导师在你的毕业申请上盖下了印章。')
    } else {
      r.level++
      r.node = ''
      r.inRift = false
      if (r.plan) {
        r.phase = 'realm'
        r.message = `第 ${r.level - 1} 层核心已入手！请选择第 ${r.level} 层启程位面，也可先整备法术书。`
      } else {
        r.message = '已进入 ' + biome(r).name + '。下一次开战前可重编法术书。'
      }
    }
  }
}
function jumpSites(r: Run) {
  const floor = f(r),
    portal = floor.sites.find((x) => x.id === floor.portal)
  if (!portal) return []
  const later = [...new Set(floor.sites.filter((x) => x.y > portal.y).map((x) => x.y))].sort((a, b) => a - b)
  const dest = later[1] ?? later[0]
  return floor.sites.filter((x) => x.y === dest)
}
function eventChoices(r: Run): Choice[] {
  const n = activeSite(r),
    d = biome(r)
  if (r.activeEvent) return encounterChoices(r,r.activeEvent)
  if (!n) return []
    if (n.kind === 'rift') {
      const world = biomes[f(r).echo]
      return [
        ch('event:enter', '穿过裂隙', riftHint(r)),
        ch('event:leave', '绕行', '沿主路继续'),
      ]
    }
    if (n.kind === 'camp' && r.inRift) {
      const noJump = r.gift?.chosen === 'old_star_chart'
      return [
        ch(
          'event:return',
          '带回' + d.element + '域法则页',
          resonance[d.element] +
            '，0费1页（' +
            (r.level === 3 ? 3 : 2) +
            '次）。' +
            (pages(r) < r.stats.memory ? '装在书末。' : '书满入藏。') +
            (noJump ? '（旧星图禁跳路）' : ''),
        ),
        ...(noJump
          ? []
          : jumpSites(r).map((x) =>
              ch(
                'event:jump-' + x.id,
                '跨行 · ' + nodeLabel({ ...r, inRift: false }, x),
                '放弃法则页，跳至主图前方两列。',
              ),
            )),
      ]
    }
  return []
}
function eventAction(r: Run, id: string) {
  if (r.activeEvent) {
    const choice = encounterChoices(r,r.activeEvent).find(c => c.id === 'event:'+id)
    if (!resolveEvent(r,r.activeEvent,id,biomes.indexOf(biome(r)))) return false
    delete r.activeEvent
    r.message = choice!.label
    r.phase = r.sanctuary ? 'event' : 'map'
    if (r.sanctuary) r.sanctuary.trainResult = r.message
    log(r, r.message)
    return true
  }
  if (!eventChoices(r).some((x) => x.id === 'event:' + id && !x.disabled)) return false
  const floor = f(r),
    d = biome(r)
  if (id === 'enter') {
    floor.visited = floor.visited.filter(id => !floor.pocket.some(n => n.id === id))
    floor.portal = floor.at
    r.inRift = true
    floor.at = ''
    r.node = ''
    log(r, '进入 ' + biome(r).name + ' 的裂隙副本')
  }
  if (id.startsWith('jump-')) {
    if (r.gift?.chosen === 'old_star_chart') return false
    const dest = jumpSites(r).find((x) => 'jump-' + x.id === id)
    if (!dest) return false
    r.inRift = false
    floor.at = floor.sites.find((x) => x.links.includes(dest.id))!.id
    r.phase = 'map'
    log(r, '放弃界页，跃迁至' + nodeLabel(r, dest))
    enterNode(r, dest.id)
    return true
  }
  if (id === 'return') {
    {
      const page = insert(r, d.element + '域界页')
      page.charges = r.level === 3 ? 3 : 2
      if (pages(r) < r.stats.memory) r.book.push(page.uid)
    }
    r.inRift = false
    floor.at = floor.portal
    r.node = floor.at
    log(r, '回到 ' + biome(r).name + (' · 装订' + d.element + '域界页'))
  }
  r.message = ''
  delete r.activeHint
  r.phase = 'map'
  return true
}
function sanctuaryAction(r: Run, action: string) {
  const visit = r.sanctuary!
  const lending = buildSanctuaryLendingView(r, r.gift)
  if (action.startsWith('folder:') && r.gift?.chosen === 'lending_folder' && r.gift.folder) {
    const fd = r.gift.folder
    if (action === 'folder:return') {
      if (!lending?.overdue || lending.returnDisabled || !fd.borrowedUid) return false
      if (r.book.includes(fd.borrowedUid) && r.book.length <= 1) return false
      const name = fd.borrowedName ?? ''
      r.book = r.book.filter((uid) => uid !== fd.borrowedUid)
      r.cards = r.cards.filter((c) => c.uid !== fd.borrowedUid)
      delete fd.borrowedUid
      delete fd.borrowedName
      delete fd.borrowedAtVisit
      r.message = `已归还借阅试读牌「${name}」，现可在本座魔力之地另借 1 张【术】。`
      log(r, r.message)
      return true
    }
    if (action === 'folder:renew') {
      if (!lending?.overdue || !fd.borrowedUid) return false
      fd.borrowedAtVisit = fd.visitSeq
      fd.actedVisit = fd.visitSeq
      r.message = `已续借「${fd.borrowedName}」（计入本座魔力之地借阅名额）。`
      log(r, r.message)
      return true
    }
    if (/^folder:borrow:[0-2]$/.test(action)) {
      if (fd.borrowedUid || fd.actedVisit === fd.visitSeq) return false
      const idx = Number(action.slice(-1))
      const name = fd.cards[idx]
      if (!name || !defs[name]) return false
      if (pages(r) + defs[name].pages > r.stats.memory) return false
      const c = insert(r, name)
      c.borrowed = true
      r.book.push(c.uid)
      fd.borrowedUid = c.uid
      fd.borrowedName = name
      fd.borrowedAtVisit = fd.visitSeq
      fd.actedVisit = fd.visitSeq
      r.message = `已从借阅夹借入「${name}」至法术书（占 ${c.pages} 页，锁定不可作为融合主体或材料）。`
      log(r, r.message)
      return true
    }
    return false
  }
  const s = sanctuaryView(visit)
  const leaveBlock = validBook(r) ?? (lending?.overdue ? '请先在借阅夹归还或续借到期试读牌' : undefined)
  if (!sanctuaryChoices(s, leaveBlock).some(c=>c.id===action && !c.disabled)) return false
  if (action === 'sanctuary:leave') {
    delete r.sanctuary
    delete r.activeHint
    r.message = ''
    r.phase = 'map'
    if (r.tutorialStep) { r.tutorialFloor!.visited.push('t1'); r.tutorialStep = 'map:t2' }
  } else if (action === 'sanctuary:study') {
    clearStudySelection(r)
    r.message = ''
    r.phase = 'study'
    if (r.tutorialStep) r.tutorialStep = 'study:grow'
  } else {
    visit.trained = true
    const seed = r.seed ^ (activeSite(r)?.variant ?? 0) ^ 0x51ab
    if (action === 'sanctuary:meditate') {
      grantXp(r,100)
      r.hp = Math.min(10,r.hp+2)
      visit.trainResult = '冥想：+100 经验，+2 生命'
      if (r.tutorialStep) r.tutorialStep = 'sanctuary:study'
      r.message = ''
    } else if (action === 'sanctuary:explore') {
      r.activeEvent = rollEvent(r,biome(r),seed)
      visit.trainResult = '已探索本域奇遇'
      r.message = ''
    } else {
      const c = insert(r,drawSpell(s.element,action.slice(-1) as CardView['tier'],seed))
      visit.trainResult = '获得「' + c.name + '」入藏'
      r.message = ''
    }
  }
  return true
}
function fuseLock(r: Run) {
  return !r.sanctuary ? '仅可在地图「魔力之地」进行融合' : r.sanctuary.fusesLeft <= 0 ? '本次融合额度已用完' : undefined
}
const statNames = { mana: '魔力量', purity: '魔力纯度', memory: '记忆力', thought: '思维力' }
const statDescriptions = {
  mana: '每回合多 1 魔力', purity: '基础直伤 +15%', memory: '书容增加 2 页', thought: '轮转窗口与步长 +1',
}
// Study shows the unmodified opening rotation, through the last distinct start slot.
function roundWindows(length: number, width: number): StudyRoundWindow[] {
  const windows: StudyRoundWindow[] = []
  if (!length || !Number.isInteger(width) || width <= 0) return windows
  let start = 0
  do {
    windows.push({
      round: windows.length + 1,
      indices: Array.from({length: Math.min(width, length)}, (_, i) => (start + i) % length),
      wraps: start + width > length,
    })
    start = (start + width) % length
  } while (start !== 0)
  return windows
}
function studyStats(r: Run): StudyStatItem[] {
  const curW = width(r)
  const nextW = width({ book: r.book, stats: { thought: r.stats.thought + 1 } })
  const needCards = r.stats.thought + 2
  return (Object.keys(statNames) as StudyStatItem['key'][]).map(key => {
    const delta = key === 'memory' ? 2 : 1
    if (key === 'thought') {
      const capped = nextW === curW
      const windowNote = capped ? `实效窗 ${curW}→${nextW}（当前书长上限）` : `实效窗 ${curW}→${nextW}`
      const desc = capped
        ? `实效窗口 ${curW}→${nextW} 张（受当前书长上限，装满 ${needCards} 张后生效）`
        : `实效窗口 ${curW}→${nextW} 张（轮转步长同步 +1）`
      return {
        key,
        label: statNames[key],
        value: r.stats[key],
        nextValue: r.stats[key] + delta,
        deltaText: '+' + delta,
        desc,
        windowNote,
        actionId: 'grow:' + key,
        canUpgrade: r.points > 0,
      }
    }
    return { key, label: statNames[key], value: r.stats[key], nextValue: r.stats[key] + delta,
      deltaText: '+' + delta, desc: statDescriptions[key], actionId: 'grow:' + key, canUpgrade: r.points > 0 }
  })
}
const deltaText = (n: number) => (n > 0 ? '+' : '') + n
function changeTone(delta: number, lowerIsBetter = false): FusionBadgeTone {
  if (!delta) return 'unchanged'
  return (lowerIsBetter ? delta < 0 : delta > 0) ? 'buff' : 'nerf'
}
function compareTokens(before: CardView, after: CardView, base: Card, product: Card): FusionTokenItem[] {
  const identity = (t: CardView['effectTokens'][number]) => t.effectId ?? t.icon + ':' + t.label
  const originals = new Map(before.effectTokens.map(t => [identity(t), t]))
  return after.effectTokens.map(t => {
    if (base.name !== product.name) return { ...t, status: 'new_good', deltaBadge: '新' }
    const old = originals.get(identity(t))
    if (!old) {
      const numeric = t.value?.match(/^[+-]\d+%?$/)
      return { ...t, status: t.tone === 'cost' ? 'new_bad' : 'new_good', deltaBadge: numeric?.[0] ?? '新' }
    }
    if (old.value === t.value || !t.statKey) return { ...t, status: 'unchanged' }
    const key = t.statKey
    const scalar = /^[+-]?\d+%?$/
    const delta = scalar.test(t.value ?? '') && scalar.test(old.value ?? '')
      ? parseFloat(t.value!) - parseFloat(old.value!)
      : (product.mods[key] ?? 0) - (base.mods[key] ?? 0)
    const lowerIsBetter = key === '过载' || (key === '场温' && old.icon === 'temp_down')
    const pct = key === '冰冻' || key === '麻痹' ? '%' : ''
    return { ...t, status: changeTone(delta, lowerIsBetter), beforeValue: old.value, deltaBadge: deltaText(delta) + pct }
  })
}
function fusionProjection(r: Run, base: Card, material: Card, result: Card | string): FusionPreviewView {
  const used = pages(r), capacity = r.stats.memory
  const before = cardView(base, 'select:' + base.uid)
  const baseBookIdx = r.book.indexOf(base.uid)
  if (baseBookIdx >= 0) before.bookIndex = baseBookIdx
  const matView = cardView(material, 'select:' + material.uid)
  const matBookIdx = r.book.indexOf(material.uid)
  if (matBookIdx >= 0) matView.bookIndex = matBookIdx
  const preview: FusionPreviewView = { valid: typeof result !== 'string', base: before,
    material: matView, capacity, projectedPages: used,
    willOverflow: used > capacity, isCreation: false, diffs: [] }
  if (typeof result === 'string') return { ...preview, reason: result }
  const after = cardView(result, '')
  preview.product = after
  preview.isCreation = base.name !== result.name
  const resourceKeys = ['cost', 'pages', 'fatigue'] as const
  preview.finalResources = resourceKeys.filter(k => k !== 'fatigue' || after.fatigue > 0).map(key => {
    const value = after[key], delta = value - before[key]
    return { key, value, delta, badge: delta ? deltaText(delta) : undefined, tone: changeTone(delta, true) }
  })
  preview.finalTokens = compareTokens(before, after, base, result)
  preview.finalMix = after.mixParts.map(({ element, pct }) => {
    const prior = base.mix[element] ?? 0
    const delta = Math.round((pct - prior) * 10) / 10
    const added = !prior && pct > 0
    return { element, pct, delta, status: added ? 'new_good' : changeTone(delta),
      deltaBadge: added ? '新' : delta ? deltaText(delta) + '%' : undefined }
  })
  preview.projectedPages += (r.book.includes(base.uid) ? result.pages - base.pages : 0)
    - (r.book.includes(material.uid) ? material.pages : 0)
  preview.willOverflow = preview.projectedPages > capacity
  const postBook = r.book.filter((id) => id !== material.uid)
  preview.resultBookIndex = preview.willOverflow ? -1 : postBook.indexOf(base.uid)
  const numeric = (label: string, a: number, b: number, lower = false) => {
    preview.diffs.push({ label, before: String(a), after: String(b),
      tone: a === b ? 'neutral' : (lower ? b < a : b > a) ? 'gain' : 'cost' })
  }
  numeric('费用', before.cost, after.cost, true)
  numeric('页数', before.pages, after.pages, true)
  numeric('疲劳', before.fatigue, after.fatigue, true)
  for (const key of ['直伤', '格挡'] as const) numeric(key, printedPower(base, key), printedPower(result, key))
  for (const key of new Set([...Object.keys(base.mods), ...Object.keys(result.mods)])) {
    if (key !== '直伤' && key !== '格挡') numeric(key, base.mods[key] ?? 0, result.mods[key] ?? 0)
  }
  if (before.baseName !== after.baseName) preview.diffs.push({ label: '形态', before: before.baseName,
    after: after.baseName, tone: 'creation' })
  if (before.handles.join() !== after.handles.join()) preview.diffs.push({ label: '批注',
    before: before.handles.join('、') || '无', after: after.handles.join('、') || '无', tone: 'new' })
  if (before.composition !== after.composition) preview.diffs.push({ label: '构成',
    before: before.composition, after: after.composition, tone: 'neutral' })
  return preview
}
function studyChoices(r: Run): Choice[] {
  const c = get(r, r.selected),
    material = get(r, r.material),
    i = r.book.indexOf(r.selected)
  const product = c && material ? fusion(c, material) : undefined
  return [
    ...studyStats(r).map(s => ch(s.actionId, s.label + ' ' + s.deltaText, s.desc,
      s.canUpgrade ? undefined : '暂无成长点')),
    ...(c
      ? [
          i < 0
            ? ch('book:add', '装入法术书')
            : ch(
                'book:remove',
                '移入收藏',
                undefined,
                c.borrowed ? '借阅夹试读牌须留在书内占书容，抵达下座魔力之地可归还' : undefined,
              ),
          ch('book:up', '向前一位', undefined, i <= 0 ? '已在最前或未装入' : undefined),
          ch(
            'book:down',
            '向后一位',
            undefined,
            i < 0 || i === r.book.length - 1 ? '已在最后或未装入' : undefined,
          ),
          ch('book:material', r.pickMaterial ? '取消选择材料' : '选择融合材料', '再点一张法术作为材料'),
          ...(product
            ? [
                ch(
                  'book:fuse',
                  '确认融合',
                  '消耗材料产生预览中的法术',
                  fuseLock(r) ?? (typeof product === 'string' ? product : undefined),
                ),
              ]
            : []),
        ]
      : []),
    ch('map',r.studyReturn ? '返回' : r.sanctuary ? '返回魔力之地' : '返回地图', r.points ? '还有 ' + r.points + ' 点成长可用' : undefined, r.sanctuary ? undefined : validBook(r)),
  ]
}
function studyAction(r: Run, id: string, arg: string, target?: string) {
  if (id === 'study') {
    if (arg === 'swap-fusion' && target === undefined && get(r, r.selected) && get(r, r.material)) {
      ;[r.selected, r.material] = [r.material, r.selected]
      r.pickMaterial = false
    }
    if ((arg === 'pick-book' || arg === 'pick-col') && target && get(r, target)) {
      const fromBook = arg === 'pick-book'
      if (r.book.includes(target) !== fromBook) return
      const opposite = [r.selected, r.material].find(uid => get(r, uid) && r.book.includes(uid) !== fromBook)
      r.selected = fromBook || !opposite ? target : opposite
      r.material = fromBook ? opposite ?? '' : opposite ? target : ''
      r.pickMaterial = false
    }
    return
  }
  if (id === 'book' && target !== undefined) {
    if (arg === 'move') {
      const match = /^(\d+)-(\d+)$/.exec(target)
      if (!match) return
      const [, from, to] = match.map(Number)
      if (from < r.book.length && to < r.book.length) r.book.splice(to, 0, ...r.book.splice(from, 1))
    } else if (get(r, target)) {
      const cardTarget = get(r, target)!
      const index = r.book.indexOf(target)
      if (arg === 'add' && index < 0) r.book.push(target)
      if (arg === 'remove' && index >= 0 && !cardTarget.borrowed) r.book.splice(index, 1)
    }
    return
  }
  if (id === 'select') {
    if (!get(r, arg)) return
    if (r.pickMaterial && arg !== r.selected) {
      r.material = arg
      r.pickMaterial = false
    } else {
      r.selected = arg
      r.material = ''
      r.pickMaterial = false
    }
    return
  }
  if (id === 'grow' && Object.hasOwn(statNames, arg) && r.points) {
    r.stats[arg as keyof typeof statNames] += arg === 'memory' ? 2 : 1
    r.points--
    return
  }
  const c = get(r, r.selected)
  if (!c) return
  const idx = r.book.indexOf(c.uid)
  if (id === 'book') {
    if (arg === 'add' && idx < 0) r.book.push(c.uid)
    if (arg === 'remove' && idx >= 0 && !c.borrowed) r.book.splice(idx, 1)
    const j = idx + (arg === 'up' ? -1 : 1)
    if (['up', 'down'].includes(arg) && idx >= 0 && j >= 0 && j < r.book.length)
      [r.book[j], r.book[idx]] = [r.book[idx], r.book[j]]
    if (arg === 'material') {
      r.pickMaterial = !r.pickMaterial
      r.material = ''
    }
    if (arg === 'fuse') {
      const m = get(r, r.material)
      if (!m || fuseLock(r) || !forge(r,c,m)) return
      r.sanctuary!.fusesLeft--
      r.material = ''
      r.pickMaterial = false
      log(r, r.message)
    }
  }
}
export function view(): GameView {
  const r = run
  const v: GameView = {
    phase: 'title', playerLevel: 1, xp: 0, xpNext: 100,
    title: '法师之路',
    subtitle: '交错法术书',
    message: notice,
    choices: [],
    seed: 0,
    level: 1,
    hp: 10,
    maxHp: 10,
    wins: 0,
    regions: [],
    nodes: [],
    journal: [],
    stats: stats0(),
    inRift: false,
  }
  if (title || !r) {
    if (saved && !['loss', 'win'].includes(saved.phase)) {
      const continueSub = saved.academy
        ? '序章 · 第 ' + saved.academy.lesson + ' 课'
        : saved.phase === 'gift'
          ? '导师的赠礼 · 待选择'
          : saved.phase === 'realm'
            ? '第 ' + saved.level + ' 层 · 待选启程位面'
            : '第 ' + saved.level + ' 层 · ' + saved.wins + ' 场胜利'
      v.choices.push(ch('continue', '继续旅程', continueSub))
      if (saved.plan) {
        v.regions = saved.plan.offers[0].map((c) => ({
          ...regionView(biomes[c.theme], 0),
          law: law(biomes[c.theme], 1),
        }))
        v.titleRealmsAreSample = true
      }
    }
    v.choices.push(
      ch('new', '启程', '序章 · 毕业危机'),
      ch('expedition', '直接攀登', '跳过教学，直接进塔'),
    )
    v.choices.push(ch('sound', soundEnabled() ? '音效 · 开' : '音效 · 关'))
    return v
  }
  const d = biome(r),
    floor = f(r),
    site = activeSite(r)
  Object.assign(v, {
    phase: r.phase, playerLevel:r.playerLevel, xp:r.xp, xpNext:r.xpNext, points: r.points,
    seed: r.seed,
    level: r.level,
    hp: r.battle?.hp ?? r.hp,
    wins: r.wins,
    stats: { ...r.stats },
    region: { ...regionView(d, r.level), law: law(d, r.level) },
    regions: r.floors.map((z, i) => ({
      ...regionView(biomes[z.theme], i + 1),
      law: law(biomes[z.theme], i + 1),
    })),
    activeGift: activeGiftBadge(r.gift),
    sealRedeem: ['map', 'reward', 'realm'].includes(r.phase)
      ? buildSealRedeemView(r.cards, r.book, r.stats.memory, r.gift)
      : undefined,
    inRift: r.inRift,
    journal: [...r.journal],
    message: notice || r.message,
  })
  if (r.phase === 'gift' && r.gift && r.plan) {
    v.title = '导师的赠礼'
    v.subtitle = '四选一 · 开启流派或改写书环规则；可先预览首层三域与当前法术书'
    const offers = giftOfferViews(r, r.gift)
    const floor1Preview = r.plan.offers[0].map((cand, idx) =>
      analyzeRealmCandidate(r.cards, r.book, r.stats.memory, cand, idx, 1),
    )
    let pending: NonNullable<GameView['gift']>['pending'] = undefined
    if (r.gift.pending?.kind === 'handle_scroll') {
      const handleCardRaw = card(r.gift.handleCardName, 'gift_handle_preview')
      const hostsRaw = validHandleHosts(r.cards, r.gift.handleCardName, r.stats.mana)
      const selectedBase = hostsRaw.find((c) => c.uid === r.gift!.pending!.baseUid) ?? hostsRaw[0]
      const simRes = selectedBase ? fusion(selectedBase, handleCardRaw) : undefined
      const preview = selectedBase && simRes ? fusionProjection(r, selectedBase, handleCardRaw, simRes) : undefined
      const soleCardOverflow =
        Boolean(preview?.willOverflow) && r.book.length === 1 && selectedBase && r.book[0] === selectedBase.uid
      pending = {
        kind: 'handle_scroll',
        handleCard: cardView(handleCardRaw, ''),
        hosts: hostsRaw.map((c) => {
          const cv = cardView(c, 'gift:handle-base:' + c.uid)
          const bi = r.book.indexOf(c.uid)
          if (bi >= 0) cv.bookIndex = bi
          return cv
        }),
        selectedBaseUid: selectedBase?.uid,
        preview,
        canConfirm: Boolean(selectedBase && preview?.valid && !soleCardOverflow),
        confirmWarning: soleCardOverflow
          ? '单牌书融合超容会导致空书，请改选「仅收入藏卷」'
          : preview?.willOverflow
            ? `融合后将占 ${preview.projectedPages}/${preview.capacity} 页，超出书容，成品将收入藏卷`
            : undefined,
      }
      v.choices = [
        ch(
          'gift:handle-confirm',
          '确认融合并启程',
          selectedBase ? `将「${r.gift.handleCardName}」融于「${fullName(selectedBase)}」` : '请先选择主体',
          pending.canConfirm ? undefined : pending.confirmWarning ?? '无可用主体',
        ),
        ch('gift:handle-keep', '仅收卷入藏并启程', `保留「${r.gift.handleCardName}」在藏卷中，不改动原书`),
        ch('gift:cancel', '返回重选赠礼', '取消预览，回到四选一'),
      ]
    } else if (r.gift.pending?.kind === 'element_oath') {
      const pOath = buildOathPendingView(r, r.gift, r.gift.pending.replaceUids ?? [])
      pending = pOath
      v.choices = [
        ch(
          'gift:oath-confirm',
          '确认换装首窗并启程',
          pOath ? `将「${pOath.ritual.name}」「${pOath.cantrip.name}」装入首窗` : '',
          pOath?.canConfirm ? undefined : pOath?.confirmWarning,
        ),
        ch('gift:oath-keep', '默认收入藏卷并启程', '保留原书序不变，两张牌收入藏卷'),
        ch('gift:cancel', '返回重选赠礼', '取消预览，回到四选一'),
      ]
    } else if (r.gift.pending?.kind === 'borrowed_array') {
      const pArr = buildArrayPendingView(
        r,
        r.gift,
        r.gift.pending.chosenArray ?? r.gift.arrayOptions?.[0] ?? '',
        r.gift.pending.replaceUids ?? [],
      )
      pending = pArr
      v.choices = [
        ch(
          'gift:array-confirm',
          '确认装入首窗并启程',
          pArr ? `将「${pArr.selectedName}」装入首窗（开阵当轮禁【式】）` : '',
          pArr?.canConfirm ? undefined : pArr?.confirmWarning,
        ),
        ch('gift:array-keep', '仅收入藏卷并启程', '保留原书序不变，该【阵】收入藏卷'),
        ch('gift:cancel', '返回重选赠礼', '取消预览，回到四选一'),
      ]
    } else if (r.gift.pending?.kind === 'flawed_crucible') {
      const pCru = buildCruciblePendingView(r, r.gift, r.gift.pending.branchIndex ?? 0)
      pending = pCru
      v.choices = [
        ch(
          'gift:crucible-confirm',
          '确认炼成并启程',
          pCru ? `消耗两牌炼成「${pCru.branches[pCru.selectedBranch].name}」` : '',
          pCru?.canConfirm ? undefined : pCru?.confirmWarning,
        ),
        ch('gift:cancel', '返回重选赠礼', '取消预览，回到四选一'),
      ]
    } else {
      v.choices = [
        ...offers.map((o) => ch(o.actionId, o.title, o.summary)),
        ch('title', '回到扉页', '当前赠礼与首层三域已按种子锁定，继续时不重抽'),
      ]
    }
    const w = width(r)
    v.gift = {
      offers,
      pending,
      floor1Preview,
      bookPreview: {
        book: book(r).map((c, i) => {
          const cv = cardView(c, '')
          cv.bookIndex = i
          return cv
        }),
        collection: r.cards.filter((c) => !r.book.includes(c.uid)).map((c) => cardView(c, '')),
        used: pages(r),
        capacity: r.stats.memory,
        windowWidth: w,
        shield: r.stats.shield,
        mana: r.stats.mana,
        points: r.points,
      },
    }
  }
  if (r.phase === 'realm' && r.plan) {
    const floorOffers = r.plan.offers[r.level - 1] ?? []
    const chartGroup =
      r.gift?.chosen === 'old_star_chart' && !r.gift.chart?.used
        ? r.plan.groups[r.level - 1]
        : undefined
    v.title = `第 ${r.level} 层 · 选择启程位面`
    v.subtitle = chartGroup
      ? '三选一 · 旧星图可用（全局 1 次，改配前会预告配方搭档变化，选定锁死）'
      : '三选一 · 落选两域退出本局主域池，其中一域绑定为本层异域裂隙'
    v.realmOffers = floorOffers.map((cand, idx) =>
      analyzeRealmCandidate(r.cards, r.book, r.stats.memory, cand, idx, r.level, chartGroup),
    )
    v.choices = [
      ...v.realmOffers.map((o) => ({
        ...ch(o.actionId, o.name, o.headline),
        element: o.element,
      })),
      ...v.realmOffers
        .filter((o) => o.chartSwap)
        .map((o) => ch(o.chartSwap!.actionId, `旧星图改配「${o.name}」裂隙为「${o.chartSwap!.altEchoName}」`, o.chartSwap!.warning)),
      ch('study', '整备法术书', pages(r) + ' / ' + r.stats.memory + ' 页'),
      ch('title', '回到扉页', '当前候选已锁定，继续时不重抽'),
    ]
  }
  if (r.phase === 'map' && !r.tutorialStep && floor) {
    v.title = d.name
    v.subtitle = (r.inRift ? '异域副本' : '第 ' + r.level + ' 层') + ' · ' + law(d, r.level)
    const open = accessible(floor, r.inRift)
    v.nodes = (r.inRift ? floor.pocket : floor.sites).map((n) => {
      const enemies = ['battle','elite','boss'].includes(n.kind) ? encounter(d,r.level,n) : undefined
      return {
      id: 'node:' + n.id,
      label: nodeLabel(r, n, enemies),
      monsterName: enemies?.[0]?.eliteKind === 'twins' ? '双生镜使' : enemies?.[0]?.name, monsterCount: enemies?.length,
      tag: !r.inRift && floor.exam?.nodeId === n.id ? 'exam' : !r.inRift && floor.detour?.nodeId === n.id ? 'detour' : undefined,
      detail: siteInfo(r, n, enemies),
      kind: n.kind,
      x: n.x,
      y: n.y,
      links: n.links.map((x) => 'node:' + x),
      status: floor.visited.includes(n.id) ? 'visited' : open.includes(n.id) ? 'open' : 'locked',
      element: n.kind === 'rift' ? biomes[floor.echo].element : d.element,
      }
    })
    v.choices = [
      ch('study', '整备法术书', pages(r) + ' / ' + r.stats.memory + ' 页'),
      ch('title', '回到扉页', '旅程已自动记录'),
    ]
    if (allowsLegacyStudy(r))
      for (const [id, p] of Object.entries(paths))
        if (canTakePath(r, id as PathId))
          v.choices.push({
            ...ch('path:' + id, p.label, p.note),
            element: p.element,
          })
    if (r.lesson)
      v.choices.push(ch('spar', '双敌演练', '试打铜石守卫与火焰小鬼。演练保留出发前的生命和地图位置。'))
  }
  if (r.phase === 'event' && !r.academy) {
    if (r.activeEvent) {
      v.title = eventName(r.activeEvent)
      v.subtitle = eventSubtitle(r, r.activeEvent, r.activeEvent.kind === 'bargain' ? bargains[d.element][1] : d.fork)
      v.choices = eventChoices(r)
    } else if (r.sanctuary) {
      v.sanctuary = sanctuaryView(r.sanctuary)
      v.sanctuary.lending = buildSanctuaryLendingView(r, r.gift)
      v.title = v.sanctuary.name
      v.subtitle = v.sanctuary.desc
      const leaveBlock =
        validBook(r) ?? (v.sanctuary.lending?.overdue ? '请先归还或续借到期牌' : undefined)
      v.choices = sanctuaryChoices(v.sanctuary, leaveBlock)
    } else if (r.tutorialStep === 'clear') {
      v.title = '序章通关 · 研习有成'
      v.subtitle = '你已完成 4 站固定试炼，掌握交错施法、加点调序、普通与变体融合、破盾、仪式、法阵及法术反制。'
      v.choices = [ch('tutorial:complete', '踏入正式三层星图', '携带已锻造的「热冲击」「火焰箭✦」与「法术反制」（魔力 7 / 护盾 26），自底向上开启正式攀登')]
    } else if (r.tutorialStep?.startsWith('retry:')) {
      v.title = '教学试炼 · 再试一次'
      v.choices = [ch('rehearse', '重新挑战本站', '恢复满血，从本场的第一回合重新开始。')]
    } else {
      v.title = site ? nodeLabel(r, site) : '旅途手记'
      v.subtitle =
        site?.kind === 'rift'
          ? '3 步支线：打通得法则页，或跳两列。'
          : site
            ? siteInfo(r, site)
            : ''
      v.choices = eventChoices(r)
    }
  }
  if (r.phase === 'battle' && r.battle) {
    const b = r.battle,
      slots = normalizeQueueSlots(b),
      holes = slots.reduce((n, s) => n + (s.kind === 'hole' ? 1 : 0), 0),
      canUndo = b.queue.length > b.lock || holes > 0,
      forecast = structuredClone(b),
      audit = makeIntentAudit(forecast),
      timeline = settleTurn(forecast, audit, true)
    let compactForecast: { hp: number; shield: number; block: number } | undefined
    if (holes > 0) {
      const cSim = structuredClone(b)
      compactHoles(cSim)
      settleTurn(cSim, undefined, false)
      compactForecast = { hp: cSim.hp, shield: cSim.shield, block: cSim.block }
    }
    const hasNextRound = forecast.round > b.round && forecast.hp > 0 && forecast.enemies.some((e) => e.hp > 0)
    v.title = b.id
    v.subtitle = r.training
      ? '序章 · 交错施法'
      : d.name + ' · ' + (site?.kind === 'boss' ? '层主' : site?.kind === 'elite' ? '精英' : '遭遇')
    const intents = previewIntents(b, audit, true)
    const next = intents.flatMap((moves, i) => moves.filter(m => m.previewState === 'next')
      .map(m => b.enemies[i].name + '「' + m.name + '」'))
    const hand = battleHand(b)
    v.choices = [
      ch(
        'resolve',
        '结算回合',
        b.queue.length ? '交错执行 ' + b.queue.length + ' 张法术' : '空队列 · 敌方仍将行动',
      ),
      ch('undo', '撤回末张', undefined, !canUndo ? '无可撤回法术' : undefined),
      ch('clear', '清空队列', undefined, !canUndo ? '无可撤回法术' : undefined),
    ]
    if (hand.some((c) => ['凝滞锚点', '重力沉锚', '吞噬废页', '折光投影'].includes(c.name)))
      for (const c of hand)
        v.choices.push(ch('aux:' + c.uid, (b.aux === c.uid ? '✓ ' : '') + '指定书页 · ' + c.name))
    if (hand.some((c) => c.name === '幻光迷惑')) {
      const intent = b.enemies[b.target]?.intents ?? []
      for (let i = 0; i < intent.length; i++)
        for (let j = i + 1; j < intent.length; j++)
          v.choices.push(
            ch(
              'swap:' + i + '-' + j,
              ((b.mods.swapA ?? 0) === i && (b.mods.swapB ?? 1) === j ? '✓ ' : '') +
                '交换 ' +
                (i + 1) +
                ' ↔ ' +
                (j + 1),
            ),
          )
    }
    if (hand.some((c) => c.name === '移花接木'))
      b.enemies.forEach((e, i) => {
        if (e.hp > 0 && i !== b.target)
          v.choices.push(ch('other:' + i, (b.mods.other === i ? '✓ ' : '') + '偏折至 ' + e.name))
      })
    if (r.tutorialStep && r.node !== 't0') v.choices.push(ch('rehearse', '重新挑战本站', '恢复满血，从本场的第一回合重新开始。'))
    else if (!r.tutorialStep && r.training && b.round > 1) v.choices.push(ch('rehearse', '重新演练', '从史莱姆第一回合重新开始'))
    v.choices.push(ch('retreat', r.sparring ? '离开演练' : b.mods.confirm ? '确认放弃' : '放弃本局'))
    v.battle = {
      borrow: borrowSwapInfo(b),
      rubbing: rubbingInfo(b),
      bloodInkReady: isBloodInkNextQuick(b),
      round: b.round,
      mana: b.mana,
      maxMana: b.maxMana,
      shield: b.shield,
      initialShield: b.initialShield ?? b.stats?.shield ?? b.shield,
      block: b.block,
      temperature: b.temperature,
      nextClashGuide: next.length ? '下一张牌将迎战 · ' + next.join('、')
        : intents.flat().some(m => m.deferredToNextRound) ? '剩余意图已移入下轮'
        : intents.flat().some(m => m.previewState === 'upcoming' || m.previewState === 'delayed') ? '下一拍无敌方意图'
        : '已越过敌方本轮全部意图',
      interleaveOrder: timeline.map(({group, side, queueIndex, sourceIndex, intentIndex, name}) =>
        ({group, side, queueIndex, sourceIndex, intentIndex, name})),
      queueSize: b.queue.length,
      hand,
      spentMana: b.queue.reduce((total, q) => total + q.cost, 0),
      queue: queueView(b),
      queueSlots: slots.map((s) => ({ ...s })),
      activeHoleId: b.activeHoleId,
      holeCount: holes,
      queueNotice: b.queueNotice,
      canUndo,
      bookWindow: bookWindow(b, forecast),
      bookPages: r.training ? undefined : battlePages(b),
      actions: {
        primary: v.choices[0],
        secondary: v.choices.slice(1, 3),
        tactical: v.choices.slice(3, -1),
        danger: { ...v.choices.at(-1)!, confirming: !!b.mods.confirm, isSparring: !!r.sparring },
        system: { canInspect: true, canSpeed: true, canSkip: timeline.length > 0 },
      },
      forecastData: {
        hp: forecast.hp, maxHp: v.maxHp, shield: forecast.shield, block: forecast.block,
        nextMana: hasNextRound ? forecast.mana : undefined,
        nextManaBonus: hasNextRound ? forecast.mana - forecast.maxMana : undefined,
        temperature: forecast.temperature, victory: forecast.hp > 0 && forecast.enemies.every((e) => !e.hp),
        defeat: !forecast.hp,
        transitionEvents: hasNextRound && forecast.lastTransitionEvents ? structuredClone(forecast.lastTransitionEvents) : undefined,
        enemies: forecast.enemies.map((e, index) => ({
          index,
          entityId: e.entityId ?? 'e' + (index + 1),
          name: e.name,
          hp: e.hp,
          maxHp: e.maxHp,
          block: e.block,
          defeated: !e.hp,
        })),
      },
      compactForecast,
      encounterKind: r.sparring ? 'sparring' : r.training ? 'tutorial'
        : site?.kind === 'boss' || site?.kind === 'elite' ? site.kind : 'battle',
      rulesElement: biomes.find((d) => d.element === b.rules)?.element,
      field: b.field,
      playerStatuses: playerBadges(b),
      enemies: b.enemies.map((e, i) => {
        const reactionText =
          !e.formal &&
          [
            '熔核锻造者',
            '裂页抄写员',
            '铜石守卫',
            '灰烬盾卫',
            '双斧狂战士',
            '风暴长姊',
            '超频线圈魔像',
            '冰骸编织者',
            '双生镜使',
            '辉镜使',
            '棱镜使',
            '剧毒母泥',
            '蚀盾子泥',
            '酸吐子泥',
            '疾风隼妖',
            '气旋行者',
            '云翼射手',
            '磁暴导体',
            '霜晶幼灵',
            '镜面斥候',
            '棱镜卫士',
            '圣咏祭司',
            '酸蚀史莱姆',
          ].includes(e.name)
            ? undefined
            : reactions[e.name]
        return {
          index: i,
          entityId: e.entityId ?? 'e' + (i + 1),
          intents: intents[i],
          statuses: enemyBadges(e, b),
          reaction: reactionText,
          plaque: e.formal ? e.plaque : undefined,
          elite: e.formal && e.elite ? true : undefined,
          splitThreshold: e.formal && e.eliteKind === 'mother' ? Math.ceil(e.maxHp / 2) : undefined,
          defeated: !e.hp,
          power: e.power,
          id: 'target:' + i,
          label: e.name,
          hp: e.hp,
          maxHp: e.maxHp,
          block: e.block,
          intent: e.intents.map((x) => intentText(x, e)),
          status:
            [reactionText, enemyStatus(e)].filter(Boolean).join(' · ') +
            (e.power ? ' 力量 +' + e.power : ''),
          selected: b.target === i,
          art: e.art,
          element: r.academy ? (r.academy.lesson===10?'力':'火') : r.tutorialStep ? (e.name === '铜石守卫' ? '力' : tutorialRegion.element) : d.element,
          disabled: e.hp <= 0 ? (e.status['残镜'] ? '已化残镜' : '已击败') : undefined,
        }
      }),
      timeline,
      last: structuredClone(b.last),
      law: r.training ? '先后手教学' : law(biomes.find((x) => x.element === b.rules) ?? d, r.level),
      tip: b.tip,
      forecast:
        '本轮预计 · 生命 ' +
        forecast.hp +
        ' / 10 · 护盾 ' +
        forecast.shield +
        ' · 格挡 ' +
        forecast.block +
        (!forecast.hp ? ' · 倒下' : forecast.enemies.every((e) => !e.hp) ? ' · 胜利' : ''),
    }
  }
  if (r.phase === 'reward') {
    v.title = '战后拾遗'
    v.subtitle = '选一张收入收藏，再到书房编排下一战。'
    v.choices = r.rewards.map((n, i) => ({
      ...ch('take:' + i, n, rewardDetail(r, n, i)),
      element: mainElement(defs[n]),
      card: cardView(card(n, 'offer'), 'take:' + i),
    }))
    v.choices.push(ch('skip', '放弃选牌 · 升一级', '吸收残余魔力获得 +100 经验，立即升 1 级（+1 成长点、初始魔盾 +2）'))
    if (r.examReward && !r.examReward.claimed) {
      v.examReward = {
        actionId: 'claim:exam',
        title: '严苛考题 · 独立奖励',
        desc: `守题精英必掉「${r.examReward.prize}」（独立领取，不占下方常规掉落）。`,
        card: cardView(card(r.examReward.prize, 'exam_prize'), 'claim:exam'),
      }
    }
    if (r.detourOffer) {
      v.detourOffer = {
        element: r.detourOffer.element,
        title: `借道挑战 · ${r.detourOffer.element}域炼金材料（二选一置换常规掉落）`,
        desc: '择一材料入藏将替代本次常规掉落；也可忽略此栏改领下方常规奖励。',
        choices: r.detourOffer.materials.map((name, i) => ({
          ...ch('detour:' + i, name, rewardDetail(r, name, i)),
          element: mainElement(defs[name]),
          card: cardView(card(name, 'detour_' + i), 'detour:' + i),
        })),
      }
    }
  }
  if (r.phase === 'study') {
    v.title = '法师书房'
    v.subtitle = '可用成长点 ' + r.points + ' · 调整顺序决定首回合手牌。'
    const s = get(r, r.selected),
      m = get(r, r.material),
      p = s && m ? fusion(s, m) : undefined
    if (s && !m && !r.pickMaterial) {
      const recipe = r.cards
        .filter((x) => x.uid !== s.uid)
        .map((x) => ({ x, p: fusion(s, x) }))
        .find((q) => typeof q.p !== 'string' && q.p.name !== s.name)
      if (recipe && typeof recipe.p !== 'string')
        v.message =
          '已知配方 · ' + s.name + ' + ' + recipe.x.name + ' → ' + recipe.p.name + '。选择材料可预览。'
    }
    const studyCard = (c: Card) => {
      const cv = cardView(c, 'select:' + c.uid)
      const index = r.book.indexOf(c.uid)
      if (index >= 0) cv.bookIndex = index
      return cv
    }
    const pair = [s, m].filter((c): c is Card => !!c)
    const left = pair.find(c => r.book.includes(c.uid)), right = pair.find(c => !r.book.includes(c.uid))
    const w = width(r)
    v.study = {
      canFuse: !fuseLock(r), inSanctuary: !!r.sanctuary, fusesLeft:r.sanctuary?.fusesLeft, fusesMax:r.sanctuary ? 2 : undefined,
      points: r.points, stats: studyStats(r), windowWidth: w,
      roundWindows: roundWindows(r.book.length, w),
      startingWindowIndices: r.book.slice(0, w).map((_, i) => i),
      bookSelected: left && studyCard(left), collectionSelected: right && studyCard(right),
      fusionBaseSide: s && !r.book.includes(s.uid) ? 'collection' : 'book',
      fusionPreview: s && m && p ? fusionProjection(r, s, m, p) : undefined,
      book: book(r).map((c, i) => {
        const cv = cardView(c, 'select:' + c.uid)
        cv.bookIndex = i
        cv.composition += ' · 第 ' + (Math.floor(i / w) + 1) + ' 回合入窗'
        return cv
      }),
      collection: r.cards.filter((c) => !r.book.includes(c.uid)).map((c) => cardView(c, 'select:' + c.uid)),
      used: pages(r),
      capacity: r.stats.memory,
      selected: s ? studyCard(s) : undefined,
      material: m ? studyCard(m) : undefined,
      preview:
        typeof p === 'string'
          ? p
          : p
            ? fullName(p) +
              ' · ' +
              p.cost +
              ' 费 / ' +
              p.pages +
              ' 页 · ' +
              cardView(p, '').composition +
              ' · k=' +
              p.k +
              ' · ' +
              cardView(p, '').effect +
              (r.book.includes(p.uid) &&
              pages(r) - s!.pages - (r.book.includes(m!.uid) ? m!.pages : 0) + p.pages > r.stats.memory
                ? '｜超容：确认后成品收入收藏'
                : '')
            : r.pickMaterial
              ? '请点选另一张牌作为材料'
              : undefined,
    }
    v.choices = studyChoices(r)
  }
  if (r.phase === 'win' || r.phase === 'loss') {
    const won = r.phase === 'win'
    v.title = won ? '地图尽头' : '旅程落幕'
    v.subtitle = won
      ? r.story === 3
        ? '碎页重逢 · 你拼回了绘图师的署名。'
        : '三层位面重新归入法术书。'
      : '走过的路与施过的法术，已写进手记。'
    v.choices = [ch('expedition', '重新攀登', '生成全新的三层地图'), ch('title', '返回扉页')]
    v.message = r.journal.at(-1) ?? ''
  }
  v.canStudyHere=!r.training&&!r.tutorialStep&&!r.sanctuary&&(r.phase==='reward'||r.phase==='event'||r.phase==='realm')
  if (r.tutorialStep) applyTutorialView(r, v)
  if (r.academy) academyView(r,v)
  return v
}
export function act(action: string) {
  const [id, arg = '', ...suffix] = action.split(':')
  if (!title && run?.tutorialStep && !tutorialPolicy(run)!.permits(action)) return
  notice = ''
  if (id === 'sound') {
    toggleSound()
    feedback('page')
    commit()
    return
  }
  if (id === 'title') {
    if (run && !run.academy && !['map', 'gift', 'realm', 'loss', 'win'].includes(run.phase)) return
    title = true
    commit()
    return
  }
  if ((id === 'new' || id === 'legacy' || id === 'expedition') && (title || ['loss', 'win'].includes(run?.phase ?? ''))) {
    run = newRun(createSeed())
    title = false
    if (id === 'new') {
      run.origin = 'academy'
      startAcademy(run)
    } else if (id==='legacy') {
      run.origin = 'legacy'
      run.tutorialFloor = makeTutorialFloor()
      run.tutorialStep = 'map:t0'
      const [barrier, bookFirebolt, seal, fireball] = run.book
      run.tutorialIds = { barrier, bookFirebolt, seal, fireball }
    } else {
      run.origin = 'expedition'
      run.points = 1
      run.stats.shield += 2
      insert(run, '寒冰锥')
      insert(run, '魔力护盾')
      beginPhase2Ascent(run)
    }
    commit()
    return
  }
  if (id === 'continue' && title && saved) {
    run = saved
    title = false
    commit()
    return
  }
  const r = run
  if (!r || title) return
  if (r.academy) {
    if (academyAction(r,action)) {
      feedback(action==='combine'?'victory':'page')
      commit()
      return
    }
    if (r.phase !== 'battle' || r.academy.scene !== 'fight' || (id === 'resolve' && !allowLessonTurn(r))) return
  }
  if (!r.training&&!r.tutorialStep&&!r.sanctuary&&(r.phase==='reward'||r.phase==='event'||r.phase==='realm')&&action==='study') {
    r.studyReturn=r.phase
    r.phase='study'
    r.message=''
    clearStudySelection(r)
    r.selected=r.book[0]??''
    commit()
    return
  }
  if (id === 'seal' && ['map', 'reward', 'realm'].includes(r.phase)) {
    const uid = suffix[0] ?? ''
    const c = get(r, uid)
    if (
      r.gift?.chosen !== 'rejection_seal' ||
      !r.gift.seal?.ready ||
      r.gift.seal.redeemed ||
      !c ||
      defs[c.name]?.tier !== '咒'
    )
      return
    if (arg === 'refine') {
      const product = fusion(c, card(c.name, 'seal_virtual'))
      if (typeof product === 'string') return
      const inBook = r.book.includes(c.uid)
      const projected = pages(r) + (inBook ? product.pages - c.pages : 0)
      if (inBook && projected > r.stats.memory && r.book.length <= 1) return
      r.cards = r.cards.map((x) => (x.uid === c.uid ? product : x))
      if (inBook && pages(r) > r.stats.memory) {
        r.book = r.book.filter((x) => x !== c.uid)
        r.message = `退稿红章兑现：已免费精炼为「${fullName(product)}」（超出书容，已移入藏卷）。`
      } else {
        r.message = `退稿红章兑现：已免费精炼为「${fullName(product)}」！`
      }
      r.gift.seal.redeemed = true
      r.gift.seal.ready = false
      log(r, r.message)
    } else if (arg === 'copy') {
      insert(r, c.name)
      r.gift.seal.redeemed = true
      r.gift.seal.ready = false
      r.message = `退稿红章兑现：已将「${c.name}」同名材料收入藏卷。`
      log(r, r.message)
    } else return
    feedback('victory')
    commit()
    return
  }
  if (r.phase === 'gift' && r.gift && r.plan) {
    if (id !== 'gift' || r.gift.chosen) return
    if (arg === 'pick') {
      const pickId = suffix[0] as GiftId
      if (!r.gift.offers.includes(pickId)) return
      if (pickId === 'handle_scroll') {
        const hosts = validHandleHosts(r.cards, r.gift.handleCardName, r.stats.mana)
        r.gift.pending = { kind: 'handle_scroll', baseUid: hosts[0]?.uid }
        r.message = `预览批注融合：为「${r.gift.handleCardName}」挑选主牌，或选择直接收入藏卷。`
      } else if (pickId === 'dual_manuscript' && r.gift.dualPair) {
        const { base, material, product } = r.gift.dualPair
        insert(r, base)
        insert(r, material)
        r.gift.chosen = 'dual_manuscript'
        delete r.gift.pending
        r.phase = 'realm'
        r.message = `已收下「双系实验手稿」：「${base}」与「${material}」已入藏卷（可合「${product}」）。请选择第 1 层启程位面。`
        log(r, `导师赠礼：双系实验手稿（${base} + ${material} → ${product}）`)
      } else if (pickId === 'element_oath' && r.gift.oathSpec) {
        const addPages = defs[r.gift.oathSpec.ritual].pages + defs[r.gift.oathSpec.cantrip].pages
        r.gift.pending = {
          kind: 'element_oath',
          replaceUids: suggestReplaceUids(r, addPages),
        }
        r.message = `预览元素专精契：可选择默认收入藏卷，或预览换装「${r.gift.oathSpec.ritual}」「${r.gift.oathSpec.cantrip}」入首窗。`
      } else if (pickId === 'borrow_page') {
        r.gift.chosen = 'borrow_page'
        delete r.gift.pending
        r.phase = 'realm'
        r.message = '已收下「借一页」：每战限 1 次在排牌前借换窗外页。请选择第 1 层启程位面。'
        log(r, '导师赠礼：借一页')
      } else if (pickId === 'realm_rubbing' && r.gift.rubbing) {
        r.gift.chosen = 'realm_rubbing'
        delete r.gift.pending
        r.phase = 'realm'
        r.message = `已收下「界页拓本」：整局 2 次外域「${r.gift.rubbing.element}域」界页借用（不自动补满）。请选择第 1 层启程位面。`
        log(r, `导师赠礼：界页拓本（${r.gift.rubbing.element}域 · 2 次）`)
      } else if (pickId === 'lending_folder' && r.gift.folder) {
        r.gift.chosen = 'lending_folder'
        delete r.gift.pending
        r.phase = 'realm'
        r.message = `已收下「借阅夹」：每座魔力之地可借 1 张异系【术】入书（锁定不可融合）。请选择第 1 层启程位面。`
        log(r, `导师赠礼：借阅夹（${r.gift.folder.cards.join(' / ')}）`)
      } else if (pickId === 'harsh_exam') {
        r.gift.chosen = 'harsh_exam'
        delete r.gift.pending
        r.phase = 'realm'
        r.message = `已签下「严苛考题」：第 1 层将标出守题精英（必掉「${r.gift.examPrize}」）。请选择第 1 层启程位面。`
        log(r, `导师赠礼：严苛考题（必掉 ${r.gift.examPrize}）`)
      } else if (pickId === 'blood_ink') {
        r.stats.shield = Math.max(1, r.stats.shield - 6)
        r.gift.chosen = 'blood_ink'
        delete r.gift.pending
        r.phase = 'realm'
        r.message = `已签下「血墨契约」：每战首张手动【咒】获得【快速】，基础魔盾降至 ${r.stats.shield}。请选择第 1 层启程位面。`
        log(r, `导师赠礼：血墨契约（首咒快速，基础魔盾 −6 → ${r.stats.shield}）`)
      } else if (pickId === 'borrowed_array' && r.gift.arrayOptions?.length) {
        const firstArr = r.gift.arrayOptions[0]
        r.gift.pending = {
          kind: 'borrowed_array',
          chosenArray: firstArr,
          replaceUids: suggestReplaceUids(r, defs[firstArr].pages),
        }
        r.message = `预览借阵手稿：明选 1 张【阵】装入首窗或收入藏卷（开阵当回合不可用【式】）。`
      } else if (pickId === 'rejection_seal') {
        r.gift.chosen = 'rejection_seal'
        r.gift.seal = { streak: 0, ready: false, redeemed: false }
        delete r.gift.pending
        r.phase = 'realm'
        r.message = '已盖下「退稿红章」：连续 3 战无破盾后可免费精炼 1 张【咒】。请选择第 1 层启程位面。'
        log(r, '导师赠礼：退稿红章')
      } else if (pickId === 'flawed_crucible' && r.gift.crucible) {
        r.gift.pending = { kind: 'flawed_crucible', branchIndex: 0 }
        r.message = '预览残次炼金釜：在两个成品分支中择一，确认前不改原书。'
      } else if (pickId === 'old_star_chart') {
        r.gift.chosen = 'old_star_chart'
        r.gift.chart = { used: false }
        delete r.gift.pending
        r.phase = 'realm'
        r.message = '已收下「旧星图」：可在选域页换 1 次裂隙，本局禁跳路。'
        log(r, '导师赠礼：旧星图（全局 1 次改配裂隙，本局禁跃迁）')
      } else return
    } else if (arg === 'handle-base' && r.gift.pending?.kind === 'handle_scroll') {
      const uid = suffix[0] ?? ''
      const hosts = validHandleHosts(r.cards, r.gift.handleCardName, r.stats.mana)
      if (!hosts.some((c) => c.uid === uid)) return
      r.gift.pending.baseUid = uid
    } else if (arg === 'handle-confirm' && r.gift.pending?.kind === 'handle_scroll') {
      const hosts = validHandleHosts(r.cards, r.gift.handleCardName, r.stats.mana)
      const base = hosts.find((c) => c.uid === r.gift!.pending!.baseUid)
      if (!base) return
      const sim = fusion(base, card(r.gift.handleCardName, 'sim_confirm'))
      if (typeof sim === 'string') return
      const inBook = r.book.includes(base.uid)
      const projected = pages(r) + (inBook ? sim.pages - base.pages : 0)
      if (inBook && projected > r.stats.memory && r.book.length <= 1) return
      const mat = insert(r, r.gift.handleCardName)
      if (!forge(r, base, mat)) {
        r.cards = r.cards.filter((x) => x.uid !== mat.uid)
        return
      }
      r.gift.chosen = 'handle_scroll'
      delete r.gift.pending
      r.phase = 'realm'
      log(r, `导师赠礼：批注卷轴（${r.message}）`)
      r.message += '。请选择第 1 层启程位面。'
    } else if (arg === 'handle-keep' && r.gift.pending?.kind === 'handle_scroll') {
      insert(r, r.gift.handleCardName)
      r.gift.chosen = 'handle_scroll'
      delete r.gift.pending
      r.phase = 'realm'
      r.message = `已将「${r.gift.handleCardName}」收入藏卷。请选择第 1 层启程位面。`
      log(r, `导师赠礼：批注卷轴（保留「${r.gift.handleCardName}」入藏）`)
    } else if (arg === 'oath-toggle' && r.gift.pending?.kind === 'element_oath') {
      const uid = suffix[0] ?? ''
      if (!r.book.includes(uid)) return
      const cur = new Set(r.gift.pending.replaceUids ?? [])
      if (cur.has(uid)) cur.delete(uid)
      else cur.add(uid)
      r.gift.pending.replaceUids = [...cur]
    } else if (arg === 'oath-confirm' && r.gift.pending?.kind === 'element_oath' && r.gift.oathSpec) {
      const pOath = buildOathPendingView(r, r.gift, r.gift.pending.replaceUids ?? [])
      if (!pOath?.canConfirm) return
      const kept = r.book.filter((uid) => !pOath.replaceUids.includes(uid))
      const ritualC = insert(r, r.gift.oathSpec.ritual)
      const cantripC = insert(r, r.gift.oathSpec.cantrip)
      r.book = [ritualC.uid, cantripC.uid, ...kept]
      r.gift.chosen = 'element_oath'
      delete r.gift.pending
      r.phase = 'realm'
      r.message = `元素专精契已装到书首：「${ritualC.name}」「${cantripC.name}」（换下书页已完好保留在藏卷）。请选择第 1 层启程位面。`
      log(r, `导师赠礼：元素专精契（换装 ${ritualC.name} + ${cantripC.name}）`)
    } else if (arg === 'oath-keep' && r.gift.pending?.kind === 'element_oath' && r.gift.oathSpec) {
      const ritualC = insert(r, r.gift.oathSpec.ritual)
      const cantripC = insert(r, r.gift.oathSpec.cantrip)
      r.gift.chosen = 'element_oath'
      delete r.gift.pending
      r.phase = 'realm'
      r.message = `元素专精契已收入藏卷：「${ritualC.name}」「${cantripC.name}」（原书序未改动）。请选择第 1 层启程位面。`
      log(r, `导师赠礼：元素专精契（入藏 ${ritualC.name} + ${cantripC.name}）`)
    } else if (arg === 'array-pick' && r.gift.pending?.kind === 'borrowed_array') {
      const name = suffix[0] ?? ''
      if (!r.gift.arrayOptions?.includes(name)) return
      r.gift.pending.chosenArray = name
      r.gift.pending.replaceUids = suggestReplaceUids(r, defs[name].pages)
    } else if (arg === 'array-toggle' && r.gift.pending?.kind === 'borrowed_array') {
      const uid = suffix[0] ?? ''
      if (!r.book.includes(uid)) return
      const cur = new Set(r.gift.pending.replaceUids ?? [])
      if (cur.has(uid)) cur.delete(uid)
      else cur.add(uid)
      r.gift.pending.replaceUids = [...cur]
    } else if (arg === 'array-confirm' && r.gift.pending?.kind === 'borrowed_array') {
      const name = r.gift.pending.chosenArray ?? r.gift.arrayOptions?.[0] ?? ''
      const pArr = buildArrayPendingView(r, r.gift, name, r.gift.pending.replaceUids ?? [])
      if (!pArr?.canConfirm) return
      const kept = r.book.filter((uid) => !pArr.replaceUids.includes(uid))
      const arrC = insert(r, pArr.selectedName)
      r.book = [arrC.uid, ...kept]
      r.gift.borrowedArrayUid = arrC.uid
      r.gift.borrowedArrayName = arrC.name
      r.gift.chosen = 'borrowed_array'
      delete r.gift.pending
      r.phase = 'realm'
      r.message = `借阵手稿「${arrC.name}」已装到书首（开阵当回合不可使用【式】）。请选择第 1 层启程位面。`
      log(r, `导师赠礼：借阵手稿（装入 ${arrC.name}）`)
    } else if (arg === 'array-keep' && r.gift.pending?.kind === 'borrowed_array') {
      const name = r.gift.pending.chosenArray ?? r.gift.arrayOptions?.[0] ?? ''
      if (!r.gift.arrayOptions?.includes(name)) return
      const arrC = insert(r, name)
      r.gift.borrowedArrayUid = arrC.uid
      r.gift.borrowedArrayName = arrC.name
      r.gift.chosen = 'borrowed_array'
      delete r.gift.pending
      r.phase = 'realm'
      r.message = `借阵手稿「${arrC.name}」已收入藏卷（开阵当回合不可使用【式】）。请选择第 1 层启程位面。`
      log(r, `导师赠礼：借阵手稿（入藏 ${arrC.name}）`)
    } else if (arg === 'crucible-branch' && r.gift.pending?.kind === 'flawed_crucible') {
      const bIdx = Number(suffix[0])
      if (bIdx !== 0 && bIdx !== 1) return
      r.gift.pending.branchIndex = bIdx
    } else if (arg === 'crucible-confirm' && r.gift.pending?.kind === 'flawed_crucible' && r.gift.crucible) {
      const bIdx = r.gift.pending.branchIndex ?? 0
      const template = r.gift.crucible.branches[bIdx]
      const consumedUids = r.gift.crucible.consumedUids
      if (!consumedUids.every((uid) => r.cards.some((c) => c.uid === uid))) return
      const probeProd: Card = { ...structuredClone(template), uid: 'crucible_check' }
      const probePlan = planCrucibleOutcome(r, consumedUids, probeProd)
      const safety = checkCrucibleBranchSafety(r, consumedUids, probeProd, probePlan)
      if (!probePlan.nextBookUids.length || probePlan.projectedPages > r.stats.memory || !safety.hasLibraryDefense) {
        notice = !safety.hasLibraryDefense
          ? '此分支会耗尽最后的防御牌，请改选其他分支或取消返回。'
          : '书容不足或法术书为空，无法确认此分支。'
        notify()
        return
      }
      const prod: Card = { ...structuredClone(template), uid: 'c' + ++r.seq }
      const plan = planCrucibleOutcome(r, consumedUids, prod)
      const consumedSet = new Set<string>(consumedUids)
      r.cards = r.cards.filter((c) => !consumedSet.has(c.uid))
      r.cards.push(prod)
      r.book = plan.nextBookUids
      r.gift.chosen = 'flawed_crucible'
      delete r.gift.pending
      r.phase = 'realm'
      const bfNote = plan.backfillCards.length
        ? `；已从藏卷自动补入「${plan.backfillCards.map((c) => c.name).join('、')}」保窗宽 ${plan.windowAfter} 张`
        : ''
      r.message = `残次炼金釜炼成「${fullName(prod)}」${bfNote}。请选择第 1 层启程位面。`
      log(r, `导师赠礼：残次炼金釜（炼成 ${fullName(prod)}）`)
    } else if (arg === 'cancel' && r.gift.pending) {
      delete r.gift.pending
      r.message = '已取消预览，请从四份赠礼中重新选择。'
    } else return
    feedback('page')
    commit()
    return
  }
  if (r.phase === 'realm' && r.plan) {
    if (id === 'chart' && arg === 'swap' && /^[0-2]$/.test(suffix[0] ?? '')) {
      if (r.gift?.chosen !== 'old_star_chart' || r.gift.chart?.used) return
      const idx = Number(suffix[0])
      const cand = r.plan.offers[r.level - 1]?.[idx]
      const grp = r.plan.groups[r.level - 1]
      if (!cand || !grp) return
      const swap = analyzeChartSwap(cand, grp, idx)
      if (!swap) return
      const prevName = biomes[cand.echo].name
      const prevEcho = cand.echo
      cand.echo = swap.altEcho
      r.gift.chart = {
        used: true,
        floor: r.level,
        theme: cand.theme,
        fromEcho: prevEcho,
        toEcho: swap.altEcho,
      }
      r.message = `旧星图已锁死：将「${biomes[cand.theme].name}」裂隙由「${prevName}」改配为「${swap.altEchoName}」（全局次数已耗尽）。`
      log(r, r.message)
      feedback('page')
      commit()
      return
    }
    if (id !== 'realm' || !/^[0-2]$/.test(arg)) return
    const idx = Number(arg)
    const cand = r.plan.offers[r.level - 1]?.[idx]
    if (!cand || r.floors[r.level - 1]) return
    const examSpec =
      r.level === 1 && r.gift?.chosen === 'harsh_exam'
        ? {
            prize: r.gift.examPrize,
            extraIntentName: r.gift.examExtraName,
            extraIntentDamage: r.gift.examExtraDamage,
          }
        : undefined
    r.floors[r.level - 1] = buildFloorFromCandidate(cand, r.level, examSpec)
    r.plan.picked[r.level - 1] = idx
    r.node = ''
    r.inRift = false
    r.phase = 'map'
    const chosenBiome = biomes[cand.theme]
    r.message = ''
    log(r, `第 ${r.level} 层选择位面：${chosenBiome.name}（裂隙：${biomes[cand.echo].name}）`)
    feedback('page')
    commit()
    return
  }
  if (r.phase === 'map') {
    if (r.tutorialStep && id === 'node') enterTutorialSite(r, arg)
    else if (id === 'path' && Object.hasOwn(paths, arg)) {
      const pathId = arg as PathId
      const plan = canTakePath(r, pathId) ? planPathBinding(r, pathId) : null
      if (!plan) return
      const p = paths[pathId]
      r.path = pathId
      for (const n of plan.grantNames) insert(r, n)
      const used = new Set<string>()
      const nextBook: string[] = []
      for (const n of plan.targetBookNames) {
        const found = r.cards.find((c) => c.name === n && !used.has(c.uid))!
        used.add(found.uid)
        nextBook.push(found.uid)
      }
      r.book = nextBook
      r.message = '已装订「' + p.label + '」。换下的书页保存在藏卷。'
      log(r, r.message)
    } else if (id === 'spar' && r.lesson && !validBook(r)) {
      const guardian = enemy('铜石守卫', 'golem', 75, [[guard('石臂合防', 6), attack('重锤', 9)]])
      const imp = enemy('火焰小鬼', 'wisp', 28, [
        [
          attack('火花弹', 5, '火'),
          { kind: 'charge', name: '蓄温', value: 0, element: '火', tier: '咒', trait: 'heat' },
        ],
      ])
      r.sparring = true
      r.phase = 'battle'
      r.battle = startBattle(
        book(r),
        r.stats,
        r.hp,
        [guardian, imp],
        1,
        '',
        0,
        '先点选小鬼，再排法术反制。【物理】重锤无法反制。',
      )
    } else if (id === 'study') {
      r.phase = 'study'
      r.message = ''
      r.selected = r.book[0] ?? r.cards[0]?.uid ?? ''
      r.material = ''
      r.pickMaterial = false
    } else if (id === 'node') enterNode(r, arg)
    else return
  } else if (r.phase === 'event' && r.sanctuary && !r.activeEvent) {
    if (!sanctuaryAction(r,action)) return
  } else if (r.phase === 'event' && r.tutorialStep) {
    if (action === 'tutorial:complete') completeTutorial(r)
    else if (action === 'rehearse') startTutorialBattle(r, r.node as TutorialBattle)
    else return
  } else if (r.phase === 'event' && id === 'event') {
    if (!eventAction(r, arg)) return
  } else if (r.phase === 'study') {
    if (id === 'map') {
      if (!r.sanctuary && validBook(r)) return
      r.phase = r.studyReturn??(r.sanctuary ? 'event' : 'map')
      delete r.studyReturn
      r.message = ''
    } else if (r.tutorialStep && id === 'select') {
      studyAction(r, 'study', r.book.includes(arg) ? 'pick-book' : 'pick-col', arg)
    } else studyAction(r, id, arg, suffix.length ? suffix.join(':') : undefined)
    if (r.tutorialStep) advanceTutorialStudy(r, action)
  } else if (r.phase === 'reward' && r.tutorialStep) {
    if (action !== 'take:0') return
    takeTutorialReward(r)
  } else if (r.phase === 'reward') {
    if (action === 'claim:exam' && r.examReward && !r.examReward.claimed) {
      insert(r, r.examReward.prize)
      r.examReward.claimed = true
      if (r.gift) r.gift.examDone = true
      r.message = `已领取守题精英独立奖励「${r.examReward.prize}」入藏卷！请继续领取常规掉落。`
      log(r, `严苛考题兑现：获得「${r.examReward.prize}」`)
      feedback('victory')
      commit()
      return
    }
    if (/^detour:[01]$/.test(action) && r.detourOffer) {
      const picked = r.detourOffer.materials[Number(arg)]
      if (!picked) return
      insert(r, picked)
      log(r, `借道挑战兑现：换取${r.detourOffer.element}域材料「${picked}」`)
      afterReward(r)
    } else if (/^take:[0-3]$/.test(action) && r.rewards[Number(arg)]) {
      insert(r, r.rewards[Number(arg)])
      afterReward(r)
    } else if (action === 'skip') {
      grantXp(r, 100)
      afterReward(r)
    } else return
  } else if (r.phase === 'battle' && r.battle) {
    const b = r.battle
    if (id === 'borrow') {
      if (!toggleBorrowPage(b)) return
      feedback('page')
    } else if (id === 'rubbing') {
      if (!toggleRealmRubbing(b)) return
      feedback('page')
    } else if (id === 'cast') {
      if (!enqueue(b, arg)) return
      if (b.queueNotice) notice = b.queueNotice
      else if (b.enemies[b.target] && isShooterProtected(b, b.enemies[b.target])) {
        const sim = structuredClone(b)
        const beats = resolve(sim, undefined, true)
        const insSlot = b.lastInsertedSlot
        const slotEntry = insSlot !== undefined ? b.queueSlots?.[insSlot] : undefined
        const insQ = slotEntry?.kind === 'card' ? slotEntry.qIndex : b.queue.length - 1
        if (beats.some((bt) => bt.side === 'player' && bt.queueIndex === insQ && bt.immuneBlocked)) {
          notice = '目标有前排掩护，单体直伤免疫（0 伤）'
        }
      }
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('spell')
    } else if (id === 'cast-at') {
      const slotIdx = Number(suffix[0])
      if (!Number.isInteger(slotIdx) || !enqueueAtSlot(b, arg, slotIdx)) return
      if (b.queueNotice) notice = b.queueNotice
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('spell')
    } else if (id === 'remove') {
      const slotIdx = Number(arg)
      const res = Number.isInteger(slotIdx) ? removeAtSlot(b, slotIdx) : { ok: false, reason: '无效槽位' }
      if (!res.ok) {
        notice = res.reason ?? '已生效锁定，无法撤回'
        notify()
        return
      }
      if (b.queueNotice) notice = b.queueNotice
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'rmhole') {
      const slotIdx = Number(arg)
      if (!Number.isInteger(slotIdx) || !removeHoleAtSlot(b, slotIdx)) return
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'selecthole') {
      const slotIdx = Number(arg)
      if (!Number.isInteger(slotIdx) || !selectHoleAtSlot(b, slotIdx)) return
      feedback('page')
    } else if (id === 'order') {
      notice = /^order:\d+:\d+$/.test(action)
        ? reorderSlot(b, Number(arg), Number(suffix[0])) ?? b.queueNotice ?? ''
        : '请选择队列中的两张牌。'
      if (notice && !b.queueNotice) {
        notify()
        return
      }
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'qswap') {
      notice = /^qswap:\d+:\d+$/.test(action)
        ? swapSlots(b, Number(arg), Number(suffix[0])) ?? b.queueNotice ?? ''
        : '请选择队列中的两张牌。'
      if (notice && !b.queueNotice) {
        notify()
        return
      }
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'qinsert') {
      notice = /^qinsert:\d+:\d+$/.test(action)
        ? insertSlotAtGap(b, Number(arg), Number(suffix[0])) ?? b.queueNotice ?? ''
        : '请选择队列中的有效位置。'
      if (notice && !b.queueNotice) {
        notify()
        return
      }
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'target' && b.enemies[Number(arg)]?.hp > 0) {
      b.target = Number(arg)
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
    } else if (id === 'aux') b.aux = arg
    else if (id === 'other' && b.enemies[Number(arg)]?.hp) b.mods.other = Number(arg)
    else if (id === 'swap' && /^\d+-\d+$/.test(arg)) {
      const [a, z] = arg.split('-').map(Number)
      b.mods.swapA = a
      b.mods.swapB = z
    } else if (id === 'undo') {
      undo(b)
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'clear') {
      clearUnlocked(b)
      if (r.academy && r.academy.lesson < 10) r.academy.help = false
      feedback('page')
    } else if (id === 'compact') {
      if (!compactHoles(b)) return
      feedback('page')
    } else if (id === 'rehearse' && r.training) {
      r.hp = 10
      if (r.tutorialStep) startTutorialBattle(r, r.node as TutorialBattle)
      else restartLegacyTutorial(r)
    } else if (id === 'retreat' && r.sparring) {
      r.sparring = false
      r.battle = undefined
      r.phase = 'map'
      r.message = '已离开演练。'
    } else if (id === 'retreat') {
      r.message = '确定放弃这次旅程？'
      if (b.mods.confirm && r.tutorialStep) offerTutorialRetry(r)
      else if (b.mods.confirm) {
        delete r.academy
        r.phase = 'loss'
        log(r, '主动结束了本次攀登。')
        r.hp = b.hp
        r.battle = undefined
      } else b.mods.confirm = 1
    } else if (id === 'resolve') {
      if (arg === 'compact') {
        compactHoles(b)
      } else if (hasHoles(b)) {
        const k = holeCount(b)
        notice =
          k === 1
            ? '你有一个空位没有处理。\n要把法术向前自动填充吗？'
            : `你有 ${k} 个空位没有处理。\n要把法术向前自动填充吗？`
        notify()
        return
      }
      settleTurn(b)
      if (!r.sparring) {
        for (const page of b.book.filter((c) => c.charges !== undefined)) {
          const stored = get(r, page.uid)
          if (stored) stored.charges = page.charges
        }
        if (r.gift?.chosen === 'realm_rubbing' && r.gift.rubbing && b.rubbingCharges !== undefined) {
          r.gift.rubbing.charges = b.rubbingCharges
        }
      }
      if (r.academy) afterLessonTurn(r)
      else if (!b.hp || b.enemies.every((e) => !e.hp)) finishBattle(r)
      else if (!r.sparring) r.hp = b.hp
    } else return
    if (id === 'resolve')
      feedback((r.phase as Phase) === 'reward' ? 'reward' : r.phase === 'loss' ? 'defeat' : 'turn')
    if (id !== 'retreat') {
      b.mods.confirm = 0
      if (r.message.startsWith('确定放弃')) r.message = ''
    }
  } else return
  if (['node', 'grow', 'take', 'event', 'new', 'expedition'].includes(id))
    feedback((r.phase as Phase) === 'win' ? 'victory' : 'page')
  commit()
}

readSave()
