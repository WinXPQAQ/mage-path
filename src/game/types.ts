// 所有交互从 Choice.id 进入 act，禁用原因同时用于详情与无障碍提示。
export type Element = '火' | '冰' | '电' | '魔' | '力' | '光' | '重' | '风' | '蚀'
export type Phase = 'title' | 'gift' | 'realm' | 'map' | 'battle' | 'reward' | 'study' | 'event' | 'win' | 'loss'
export interface Choice {
  id: string
  label: string
  detail?: string
  disabled?: string
  element?: Element
  /** 战后拾遗的候选牌：牌面展示用 */
  card?: CardView
}
export const cardGlyphIcons = [
  'dmg', 'aoe', 'splash', 'pierce', 'block', 'shield', 'heal', 'mana', 'page', 'fatigue', 'charge',
  'temp_up', 'temp_down', 'temp', 'burn', 'ignite', 'oil', 'freeze', 'ice_seal', 'slow',
  'paralyze', 'surge', 'short_circuit', 'overload', 'delay', 'defer', 'corrode', 'perm_corrode',
  'fire_poison', 'ice_poison', 'momentum', 'counter', 'quick', 'seal', 'fragile', 'weak', 'heavy',
  'dazzle', 'bleed', 'mirror', 'deflect', 'purity', 'window', 'sleep', 'potential', 'handle', 'law', 'special',
] as const
export type CardGlyphIcon = typeof cardGlyphIcons[number]
export interface CardToken {
  /** Stable identity within a card, including when its element or numeric value changes. */
  effectId?: string
  statKey?: string
  icon: CardGlyphIcon
  value?: string
  label: string
  tip: string
  tone?: 'dmg' | 'def' | 'buff' | 'debuff' | 'cost' | 'special'
}
export interface ElementShare {
  element: Element
  pct: number
}
export interface StudyRoundWindow {
  round: number
  indices: number[]
  wraps?: boolean
}
export interface CardView extends Choice {
  readonly mixParts: ElementShare[]
  readonly effectMode: 'icons' | 'text'
  readonly readableEffect: string
  readonly handleTokens: CardToken[]
  readonly effectTokens: CardToken[]
  readonly materialTokens: CardToken[]
  baseName: string
  shortEffect: string
  handles: string[]
  bookIndex?: number
  baseCost: number
  queueManaDelta?: number
  castCount: number
  isQuick: boolean
  charges?: number
  borrowed?: boolean
  frozen?: boolean
  materialEffect: string
  uid: string
  name: string
  tier: '咒' | '术' | '式' | '阵'
  element: Element
  cost: number
  pages: number
  effect: string
  composition: string
  fatigue: number
}
export interface RegionView {
  name: string
  element: Element
  level: number
  law: string
}
export interface MapNode extends Choice {
  monsterName?: string
  monsterCount?: number
  tag?: 'exam' | 'detour'
  x: number
  y: number
  kind: 'battle' | 'elite' | 'boss' | 'event' | 'rift' | 'camp'
  links: string[]
  status: 'open' | 'visited' | 'locked' // x,y normalized 0..1; links are node action ids
}
export type IntentKind = 'attack' | 'block' | 'heal' | 'charge'
export type IntentTier = CardView['tier'] | '物理'
export type IntentOutcome = 'normal' | 'cancelled_counter' | 'cancelled_dead' | 'delayed' | 'deferred'
export type IntentCancelKind =
  | 'counter'
  | 'quench'
  | 'parry_break'
  | 'backlash'
  | 'shutdown'
  | 'short_circuit'
  | 'freeze'
  | 'ice_seal'
  | 'dead'
  | 'interrupted'
  | 'defer'
export type HitTarget = { side: 'player' } | { side: 'enemy'; index: number }
export type HitDetail =
  | { side: 'player'; damage: number }
  | { side: 'enemy'; index: number; via?: 'redirect' | 'reflect'; damage: number }
export interface EnemyIntentView {
  shortEffect: string
  previewState: 'passed' | 'next' | 'upcoming' | 'cancelled' | 'delayed'
  previewDelayed?: boolean
  previewFrozen?: boolean
  previewCancelled?: boolean
  deferredToNextRound?: boolean
  previewOrder?: number
  previewNote?: string
  outcome?: IntentOutcome
  cancelKind?: IntentCancelKind
  actualTempDelta?: number
  tempCapped?: boolean
  healBlocked?: boolean
  whiteHotActive?: boolean
  frostEmpoweredActive?: boolean
  pierceActive?: boolean
  pierceNegated?: boolean
  scribeSource?: string
  preemptive?: boolean
  snatched?: boolean
  frostCoverIndex?: number
  frostCoverBlock?: number
  actualTargetSide?: 'player' | 'enemy'
  actualTargetIndices?: number[]
  hitTargets?: HitTarget[]
  hitDetails?: HitDetail[]
  playerHitSteps?: PlayerHitStep[]
  actualGroup?: number
  delayedFromGroups?: number[]
  cancelledGroup?: number
  index: number
  name: string
  kind: IntentKind
  value: number
  effectiveValue: number
  hits: number
  effectiveHits: number
  element?: Element
  tier: IntentTier
  ally?: boolean
  trait?: string
  traitTag?: string
  forecastDelta?: number
  text: string
}
export interface StatusBadgeView {
  key: string
  value: number
  unit?: '%'
  tone: 'debuff' | 'buff' | 'control' | 'seal'
  label: string
}
export interface BeatEnemySnapshot {
  index: number
  entityId?: string
  name: string
  art?: string
  plaque?: string
  elite?: boolean
  hp: number
  maxHp: number
  block: number
  power: number
  status: string
  statuses: StatusBadgeView[]
}
export interface BeatSnapshot {
  playerStatuses?: StatusBadgeView[]
  hp: number
  maxHp: number
  shield: number
  block: number
  temperature: number
  mana: number
  enemies: BeatEnemySnapshot[]
}
export type BeatActionKind =
  | 'attack' | 'block' | 'shield' | 'heal' | 'seal' | 'debuff' | 'buff'
  | 'charge' | 'field' | 'resonance' | 'round' | 'special'
export interface StepPopup {
  targetSide: 'player' | 'enemy' | 'field'
  targetIndex?: number
  kind: 'damage' | 'block' | 'shield' | 'heal' | 'blocked_heal' | 'status' | 'temp' | 'counter' | 'parry' | 'mana'
  amount?: number
  text: string
  element?: Element
}
export interface BeatQueueEffect {
  kind:
    | 'delay'
    | 'defer'
    | 'freeze'
    | 'ice_seal'
    | 'cancel'
    | 'quench'
    | 'parry_break'
    | 'backlash'
    | 'shutdown'
    | 'snatch'
    | 'preempt'
    | 'thaw_delay'
    | 'swap'
    | 'short_circuit'
  enemyIndex: number
  intentIndex?: number
  intentIndexB?: number
  element?: Element
  label: string
}
export type BattleTransitionEvent =
  | {
      kind: 'split'
      sourceEntityId: string
      sourceName: string
      preSplitHp: number
      childEntityIds: string[]
      childNames: string[]
      childHps: number[]
    }
  | {
      kind: 'revive'
      entityId: string
      name: string
      hp: number
      revivesBefore: number
      revivesAfter: number
      diedInEndDot: boolean
    }
export interface PlayerHitStep {
  hitIndex: number
  damage: number
  beforeBlock: number
  afterBlock: number
  beforeShield: number
  afterShield: number
  beforeHp: number
  afterHp: number
  shieldGate: boolean
}
export interface Beat {
  queueEffects?: BeatQueueEffect[]
  transitionEvents?: BattleTransitionEvent[]
  turnStart?: boolean
  terminatesBattle?: 'win' | 'loss'
  stepIndex?: number
  actionKind?: BeatActionKind
  sourceSide?: 'player' | 'enemy' | 'world'
  sourceIndex?: number
  queueIndex?: number
  holeId?: string
  holeSlotIndex?: number
  intentIndex?: number
  sourceCardUid?: string
  sourceBaseName?: string
  targetSide?: 'player' | 'enemy' | 'all_enemies' | 'field'
  targetIndices?: number[]
  hopTargets?: number[]
  plannedTargetIndex?: number
  retargetedFrom?: number
  interceptedBy?: number
  interceptedFrom?: number
  immuneBlocked?: boolean
  bonusStrike?: boolean
  preemptive?: boolean
  snatched?: boolean
  frostCoverIndex?: number
  frostCoverBlock?: number
  explosionNote?: string
  explosions?: { index: number; name: string; damage: number }[]
  actualValue?: number
  actualHits?: number
  actualTempDelta?: number
  tempCapped?: boolean
  healBlocked?: boolean
  hitTargets?: HitTarget[]
  hitDetails?: HitDetail[]
  playerHitSteps?: PlayerHitStep[]
  branchReason?: 'defer' | 'low_paralyze' | 'not_attack' | 'both_unmet'
  hits?: number
  maxSingleHitDamage?: number
  before?: BeatSnapshot
  after?: BeatSnapshot
  popups?: StepPopup[]
  actor: string
  side: 'player' | 'enemy' | 'world'
  name: string
  detail: string
  target: string
  group: number
  element?: Element
  tier?: string
}
export interface EnemyView extends Choice {
  index: number
  entityId?: string
  intents: EnemyIntentView[]
  statuses: StatusBadgeView[]
  power: number
  reaction?: string
  plaque?: string
  elite?: boolean
  splitThreshold?: number
  defeated: boolean
  hp: number
  maxHp: number
  block: number
  intent: string[]
  status: string
  selected: boolean
  art: string
}
export type QueueSlot = { kind: 'card'; qIndex: number } | { kind: 'hole'; id: string }
export interface QueueItemView {
  seq: number
  uid: string
  baseName: string
  name: string
  shortEffect: string
  tier: CardView['tier']
  element: Element
  cost: number
  targetIndex: number
  targetName: string
  locked: boolean
  quick: boolean
  auxUid?: string
  auxName?: string
}
export interface BookSlotView {
  index: number
  uid: string
  baseName: string
  name: string
  element: Element
  tier: CardView['tier']
  pages: number
  inCurrent: boolean
  inNext: boolean
  anchored: boolean
  sleeping: boolean
  dissolved: boolean
  frozen?: boolean
}
export interface BookWindowView {
  totalCards: number
  usedPages: number
  capacityPages: number
  windowWidth: number
  activeWidth: number
  pointer: number
  nextPointer: number
  currentIndices: number[]
  nextIndices: number[]
  /** Surviving pages in the forecast book, addressed by their current book numbers. */
  nextBookIndices?: number[]
  anchoredIndices: number[]
  slots: BookSlotView[]
}
export interface BattleActionsView {
  primary: Choice
  secondary: Choice[]
  tactical: Choice[]
  danger: Choice & { confirming: boolean; isSparring: boolean }
  system: { canInspect: boolean; canSpeed: boolean; canSkip: boolean }
}
export interface BorrowPageView {
  available: boolean
  active: boolean
  used: boolean
  outIndex?: number
  inIndex?: number
  outName?: string
  inName?: string
  disabled?: string
}
export interface RealmRubbingView {
  element: Element
  realmName: string
  charges: number
  maxCharges: number
  active: boolean
  usedThisBattle: boolean
  resonanceText: string
  lawText: string
  disabled?: string
}
export interface BattleView {
  borrow?: BorrowPageView
  rubbing?: RealmRubbingView
  bloodInkReady?: boolean
  nextClashGuide?: string
  interleaveOrder: ReadonlyArray<Pick<Beat, 'group' | 'side' | 'queueIndex' | 'sourceIndex' | 'intentIndex' | 'name'>>
  spentMana: number
  queue: QueueItemView[]
  queueSlots?: QueueSlot[]
  activeHoleId?: string
  holeCount?: number
  queueNotice?: string
  canUndo?: boolean
  bookWindow: BookWindowView
  /** Base faces in book order. Only `hand` carries cast actions and live costs. */
  bookPages?: CardView[]
  actions: BattleActionsView
  encounterKind: 'tutorial' | 'sparring' | 'battle' | 'elite' | 'boss'
  rulesElement?: Element
  field: string
  playerStatuses: StatusBadgeView[]
  forecastData: {
    hp: number
    maxHp: number
    shield: number
    block: number
    temperature: number
    /** Actual mana after rotation, including overload, temporary rewards and terrain. */
    nextMana?: number
    /** Temporary mana above the next turn's effective cap. */
    nextManaBonus?: number
    victory: boolean
    defeat: boolean
    transitionEvents?: BattleTransitionEvent[]
    enemies: { index: number; entityId?: string; name?: string; hp: number; maxHp: number; block: number; defeated: boolean }[]
  }
  compactForecast?: { hp: number; shield: number; block: number }
  round: number
  mana: number
  maxMana: number
  shield: number
  initialShield?: number
  block: number
  temperature: number
  enemies: EnemyView[]
  hand: CardView[]
  timeline: Beat[]
  last: Beat[]
  queueSize: number
  forecast: string
  law: string
  tip: string
}
export interface FusionDiffItem {
  label: string
  before: string
  after: string
  tone: 'gain' | 'cost' | 'new' | 'creation' | 'neutral'
}
export type FusionBadgeTone = 'unchanged' | 'buff' | 'nerf' | 'new_good' | 'new_bad'
export interface FusionResourceItem {
  key: 'cost' | 'pages' | 'fatigue'
  value: number
  delta: number
  badge?: string
  tone: FusionBadgeTone
}
export interface FusionTokenItem extends CardToken {
  status: FusionBadgeTone
  deltaBadge?: string
  beforeValue?: string
}
export interface FusionMixItem {
  element: Element
  pct: number
  delta: number
  status: FusionBadgeTone
  deltaBadge?: string
}
export interface FusionPreviewView {
  finalResources?: FusionResourceItem[]
  finalTokens?: FusionTokenItem[]
  finalMix?: FusionMixItem[]
  valid: boolean
  reason?: string
  isCreation: boolean
  base: CardView
  material: CardView
  product?: CardView
  diffs: FusionDiffItem[]
  projectedPages: number
  capacity: number
  willOverflow: boolean
  resultBookIndex?: number
}
export interface StudyStatItem {
  disabled?: string
  key: 'mana' | 'purity' | 'memory' | 'thought'
  label: string
  value: number
  nextValue: number
  deltaText: string
  desc: string
  windowNote?: string
  actionId: string
  canUpgrade: boolean
}
export interface StudyView {
  canFuse: boolean
  inSanctuary: boolean
  fusesLeft?: number
  fusesMax?: number
  readonly roundWindows: StudyRoundWindow[]
  points: number
  windowWidth: number
  startingWindowIndices: number[]
  stats: StudyStatItem[]
  bookSelected?: CardView
  collectionSelected?: CardView
  fusionBaseSide: 'book' | 'collection'
  fusionPreview?: FusionPreviewView
  book: CardView[]
  collection: CardView[]
  selected?: CardView
  material?: CardView
  preview?: string
  used: number
  capacity: number
}
export interface TutorialStationView {
  id: string
  index: number
  label: string
  topic: string
  status: 'done' | 'current' | 'locked'
}
export type TutorialAnchor =
  | { kind: 'action'; actionId: string; prefer?: 'top' | 'bottom' | 'left' | 'right' }
  | { kind: 'enemy'; index: number; prefer?: 'left' | 'top' | 'bottom' }
  | { kind: 'study-stats' }
  | { kind: 'study-ring' }
  | { kind: 'study-fusion' }
  | { kind: 'top-vitals' }
  | { kind: 'center' }
export interface TutorialGuideView {
  lesson?: number
  anchor: TutorialAnchor
  calloutTag?: string
  calloutBody?: string
  active: boolean
  station: 1 | 2 | 3 | 4
  totalStations: 3 | 4
  stepId: string
  badge: string
  title: string
  instruction: string
  tone?: 'warn' | 'coach'
  strict: boolean
  highlightActions: string[]
  highlightDropIndex?: number
  subStep?: number
  subTotal?: number
  stations: TutorialStationView[]
}
export interface LendingFolderOptionView {
  index: number
  actionId: string
  card: CardView
  projectedPages: number
  capacity: number
  disabled?: string
}
export interface LendingFolderSanctuaryView {
  borrowedCard?: CardView
  overdue: boolean
  actedThisVisit: boolean
  returnActionId?: string
  returnDisabled?: string
  renewActionId?: string
  options: LendingFolderOptionView[]
  note: string
}
export interface SanctuaryView {
  key: Element | 'tutorial'
  name: string
  element: Element
  desc: string
  fusesLeft: number
  fusesMax: number
  trained: boolean
  trainResult?: string
  lending?: LendingFolderSanctuaryView
  tierCounts: { tier: CardView['tier']; count: number; actionId: string; disabled?: string }[]
}
export interface RealmRecipeHint {
  status: 'ready' | 'seek' | 'owned' | 'drop'
  text: string
  product?: string
  material?: string
  base?: string
  dropName?: string
  overflowNote?: string
}
export interface DetourChallengeView {
  nodeId: string
  element: Element
  materials: [string, string]
  summary: string
}
export interface RealmChartSwapView {
  actionId: string
  altEcho: number
  altEchoName: string
  altEchoElement: Element
  beforePartner: boolean
  afterPartner: boolean
  impact: 'lose' | 'change' | 'gain' | 'neutral'
  warning: string
}
export interface RealmCandidateView {
  index: number
  actionId: string
  theme: number
  name: string
  element: Element
  sovereign: string
  echo: number
  echoName: string
  echoElement: Element
  echoIsPartner: boolean
  law: string
  lawRisk?: string
  headlineStatus: RealmRecipeHint['status']
  headline: string
  shortGain: string
  recipes: RealmRecipeHint[]
  detour?: DetourChallengeView
  chartSwap?: RealmChartSwapView
}
export type GiftId =
  | 'handle_scroll'
  | 'dual_manuscript'
  | 'element_oath'
  | 'borrow_page'
  | 'realm_rubbing'
  | 'lending_folder'
  | 'harsh_exam'
  | 'blood_ink'
  | 'borrowed_array'
  | 'rejection_seal'
  | 'flawed_crucible'
  | 'old_star_chart'
export interface GiftOfferView {
  id: GiftId
  slot: 1 | 2 | 3 | 4
  tag: string
  title: string
  shortCopy: string
  costHighlight?: string
  summary: string
  detail: string
  actionId: string
  cta: string
  artBaseName?: string
  artBackdrop?: Element
  tone?: 'gold' | 'risk' | 'alchemy' | 'rule'
  needsPending?: boolean
  pills?: { label: string; value: string }[]
  handleCard?: CardView
  validHostCount?: number
  examPrize?: string
  examExtra?: string
}
export interface GiftHandlePendingView {
  kind: 'handle_scroll'
  handleCard: CardView
  hosts: CardView[]
  selectedBaseUid?: string
  preview?: FusionPreviewView
  canConfirm: boolean
  collectionReason?: 'materials_in_collection' | 'capacity'
  confirmWarning?: string
  defenseHint?: string
}
export interface GiftOathPendingView {
  kind: 'element_oath'
  element: Element
  ritual: CardView
  cantrip: CardView
  bookCards: CardView[]
  replaceUids: string[]
  usedPages: number
  projectedPages: number
  capacity: number
  willOverflow: boolean
  beforeWindows: string[][]
  afterWindows: string[][]
  canConfirm: boolean
  collectionReason?: 'materials_in_collection' | 'capacity'
  confirmWarning?: string
  defenseHint?: string
}
export interface GiftArrayPendingView {
  kind: 'borrowed_array'
  options: CardView[]
  selectedName: string
  selectedCard: CardView
  bookCards: CardView[]
  replaceUids: string[]
  usedPages: number
  projectedPages: number
  capacity: number
  willOverflow: boolean
  beforeWindows: string[][]
  afterWindows: string[][]
  canConfirm: boolean
  collectionReason?: 'materials_in_collection' | 'capacity'
  confirmWarning?: string
  defenseHint?: string
}
export interface GiftCruciblePendingView {
  kind: 'flawed_crucible'
  consumed: [CardView, CardView]
  branches: [CardView, CardView]
  selectedBranch: 0 | 1
  backfillCards: CardView[]
  usedPages: number
  projectedPages: number
  capacity: number
  windowBefore: number
  windowAfter: number
  productDestination?: { inBook: boolean; bookSlot?: number }
  canConfirm: boolean
  collectionReason?: 'materials_in_collection' | 'capacity'
  confirmWarning?: string
  defenseHint?: string
}
export type GiftPendingView =
  | GiftHandlePendingView
  | GiftOathPendingView
  | GiftArrayPendingView
  | GiftCruciblePendingView
export interface GiftScreenView {
  offers: GiftOfferView[]
  pending?: GiftPendingView
  floor1Preview: RealmCandidateView[]
  bookPreview: {
    book: CardView[]
    collection: CardView[]
    used: number
    capacity: number
    windowWidth: number
    shield: number
    mana: number
    points: number
  }
}
export interface ActiveGiftBadgeView {
  id: GiftId
  title: string
  status: string
  ready?: boolean
}
export interface BonusClaimView {
  actionId: string
  title: string
  desc: string
  card: CardView
}
export interface DetourOfferView {
  element: Element
  title: string
  desc: string
  choices: Choice[]
}
export interface SealRedeemItemView {
  uid: string
  card: CardView
  refineActionId: string
  refineDisabled?: string
  refineSummary: string
  copyActionId: string
  copySummary: string
}
export interface SealRedeemView {
  title: string
  desc: string
  items: SealRedeemItemView[]
}
export interface GameView {
  canStudyHere?: boolean
  points?: number
  firstHint?: { kind: 'sanctuary' | 'rift'; text: string }
  gift?: GiftScreenView
  realmOffers?: RealmCandidateView[]
  activeGift?: ActiveGiftBadgeView
  examReward?: BonusClaimView
  detourOffer?: DetourOfferView
  sealRedeem?: SealRedeemView
  titleRealmsAreSample?: boolean
  academy?: import('./academy').AcademyView
  playerLevel: number
  xp: number
  xpNext: number
  sanctuary?: SanctuaryView
  tutorialGuide?: TutorialGuideView
  phase: Phase
  title: string
  subtitle: string
  message: string
  choices: Choice[] // general controls, rewards/events, study actions, etc
  seed: number
  level: number
  hp: number
  maxHp: number
  wins: number
  region?: RegionView
  regions: RegionView[]
  nodes: MapNode[]
  battle?: BattleView
  study?: StudyView
  journal: string[]
  stats: { mana: number; purity: number; memory: number; thought: number; shield: number }
  inRift: boolean
}
