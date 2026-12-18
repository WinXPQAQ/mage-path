import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { biomes } from '../src/game/biomes'
import { card } from '../src/game/cards'
import {
  attack,
  battleHand,
  battlePages,
  bookWindow,
  enemy,
  enemyBadges,
  enemyStatus,
  enqueue,
  guard,
  makeIntentAudit,
  nextRound,
  playerBadges,
  previewIntents,
  queueView,
  recordBeat,
  reorderQueue,
  resolve,
  snapshot,
  startBattle,
  toggleBorrowPage,
  toggleRealmRubbing,
  undo,
  type Battle,
} from '../src/game/combat'
import { encounter, rng, training, tutorialCounter, tutorialGroup, type Site } from '../src/game/atlas'
import { sequence } from '../src/ui/clashCards'
import type { BattleView, Element } from '../src/game/types'

const stats = { mana: 8, purity: 0, thought: 4, memory: 12, shield: 24 }
const lightBiome = biomes.find((b) => b.element === '光')!
const corrodeBiome = biomes.find((b) => b.element === '蚀')!
const eliteSite = (variant: number): Site => ({ id: 'e0', kind: 'elite', x: 0.5, y: 0.5, links: [], variant })
const battleSite = (variant: number, y = 0.2): Site => ({ id: 'b0', kind: 'battle', x: 0.5, y, links: [], variant })

function assertForecastEqualsSettlement(b: Battle, label: string, includeNextRound = false) {
  const sim = structuredClone({ ...b, last: [] })
  const audit = makeIntentAudit(sim)
  const beats = resolve(sim, audit)
  const faces = previewIntents(b, audit)
  const actual = structuredClone({ ...b, last: [] })
  const actualBeats = resolve(actual)
  assert.deepEqual(
    [sim.hp, sim.shield, sim.block, sim.temperature, sim.mana, sim.enemies.length],
    [actual.hp, actual.shield, actual.block, actual.temperature, actual.mana, actual.enemies.length],
    `${label}: player state mismatch`,
  )
  assert.deepEqual(
    sim.enemies.map((e) => [e.entityId, e.name, e.hp, e.block, e.power, e.intents.length]),
    actual.enemies.map((e) => [e.entityId, e.name, e.hp, e.block, e.power, e.intents.length]),
    `${label}: enemy state mismatch`,
  )
  assert.equal(beats.length, actualBeats.length, `${label}: beat count mismatch`)
  if (includeNextRound && sim.hp > 0 && sim.enemies.some((e) => e.hp > 0)) {
    const beforeSim = snapshot(sim)
    nextRound(sim)
    recordBeat(sim, beats, beforeSim, {
      turnStart: true,
      actionKind: 'round',
      targetSide: 'field',
      actor: '法术书',
      side: 'world',
      name: '书页轮转',
      target: '战场',
      group: (beats.at(-1)?.group ?? 0) + 1,
      detail: 'next',
    })
    const beforeAct = snapshot(actual)
    nextRound(actual)
    recordBeat(actual, actualBeats, beforeAct, {
      turnStart: true,
      actionKind: 'round',
      targetSide: 'field',
      actor: '法术书',
      side: 'world',
      name: '书页轮转',
      target: '战场',
      group: (actualBeats.at(-1)?.group ?? 0) + 1,
      detail: 'next',
    })
    assert.deepEqual(
      [sim.hp, sim.shield, sim.block, sim.temperature, sim.mana, sim.enemies.length],
      [actual.hp, actual.shield, actual.block, actual.temperature, actual.mana, actual.enemies.length],
      `${label}: nextRound player mismatch`,
    )
    assert.deepEqual(
      sim.enemies.map((e) => [e.entityId, e.name, e.hp, e.maxHp, e.block, e.power, e.intents.map((x) => x.name)]),
      actual.enemies.map((e) => [e.entityId, e.name, e.hp, e.maxHp, e.block, e.power, e.intents.map((x) => x.name)]),
      `${label}: nextRound enemy mismatch`,
    )
  }
  return { sim, faces, beats }
}

function makeBattleViewStub(b: Battle): BattleView {
  const f = structuredClone({ ...b, last: [] })
  const audit = makeIntentAudit(f)
  const timeline = resolve(f, audit)
  if (f.hp && f.enemies.some((e) => e.hp > 0)) {
    const before = snapshot(f)
    nextRound(f)
    recordBeat(f, timeline, before, {
      turnStart: true,
      actionKind: 'round',
      targetSide: 'field',
      actor: '法术书',
      side: 'world',
      name: '书页轮转',
      target: '战场',
      group: (timeline.at(-1)?.group ?? 0) + 1,
      detail: 'next',
    })
  }
  const intents = previewIntents(b, audit)
  return {
    round: b.round,
    mana: b.mana,
    maxMana: b.maxMana,
    shield: b.shield,
    block: b.block,
    temperature: b.temperature,
    queueSize: b.queue.length,
    hand: battleHand(b),
    queue: queueView(b),
    bookPages: battlePages(b),
    bookWindow: bookWindow(b, f),
    interleaveOrder: timeline.map(({ group, side, queueIndex, sourceIndex, intentIndex, name }) => ({
      group,
      side,
      queueIndex,
      sourceIndex,
      intentIndex,
      name,
    })),
    spentMana: b.queue.reduce((s, q) => s + q.cost, 0),
    actions: {
      primary: { id: 'resolve', label: '施放' },
      secondary: [],
      tactical: [],
      danger: { id: 'retreat', label: '放弃', confirming: false, isSparring: false },
      system: { canInspect: true, canSpeed: true, canSkip: true },
    },
    encounterKind: b.enemies.some((e) => e.elite) ? 'elite' : 'battle',
    rulesElement: (b.rules || undefined) as Element | undefined,
    field: b.field,
    playerStatuses: playerBadges(b),
    forecastData: {
      hp: f.hp,
      maxHp: 10,
      shield: f.shield,
      block: f.block,
      temperature: f.temperature,
      victory: f.hp > 0 && f.enemies.every((e) => !e.hp),
      defeat: !f.hp,
      enemies: f.enemies.map((e, index) => ({
        index,
        entityId: e.entityId,
        name: e.name,
        hp: e.hp,
        maxHp: e.maxHp,
        block: e.block,
        defeated: !e.hp,
      })),
    },
    enemies: b.enemies.map((e, i) => ({
      index: i,
      entityId: e.entityId,
      intents: intents[i],
      statuses: enemyBadges(e, b),
      power: e.power,
      defeated: !e.hp,
      id: 'target:' + i,
      label: e.name,
      hp: e.hp,
      maxHp: e.maxHp,
      block: e.block,
      intent: [],
      status: enemyStatus(e),
      selected: b.target === i,
      art: e.art,
      plaque: e.plaque,
      elite: e.elite,
    })),
    timeline,
    last: [],
    forecast: '',
    law: '',
    tip: '',
  }
}

// =============================================================================
// 0. Teaching absolute isolation & encounter formation sanity
// =============================================================================
{
  for (const group of [training(), tutorialGroup(), tutorialCounter()]) {
    for (const foe of group) {
      assert(!foe.formal, `tutorial foe ${foe.name} must NOT be formal`)
    }
  }
  const lightElite1 = encounter(lightBiome, 1, eliteSite(11))
  assert.equal(lightElite1.length, 2, 'Light elite must be 2-body 双生镜使')
  assert.deepEqual(
    lightElite1.map((e) => [e.name, e.hp, e.eliteKind, e.plaque]),
    [
      ['辉镜使', 38, 'twins', '同轮碎镜，否则复生'],
      ['棱镜使', 40, 'twins', '同轮碎镜，否则复生'],
    ],
  )
  const corrodeElite1 = encounter(corrodeBiome, 1, eliteSite(12))
  assert.equal(corrodeElite1.length, 1, 'Corrode elite must be solo 剧毒母泥')
  assert.deepEqual(
    [corrodeElite1[0].name, corrodeElite1[0].hp, corrodeElite1[0].eliteKind, corrodeElite1[0].plaque],
    ['剧毒母泥', 76, 'mother', '低于半血，轮末分裂'],
  )
}

// =============================================================================
// 1. Elite 8: 🌟 光 · 双生镜使 (残镜 / 复生 / 同轮双杀 / DoT 先结 / 复生上限 / 奖励仅一次)
// =============================================================================
{
  // 1a. Kill Left Twin only -> remnant in R1 -> revives at R2 start with ceil(maxHp/2), zero old statuses/deferred!
  const twins = encounter(lightBiome, 1, eliteSite(1))
  twins[0].hp = 4
  twins[0].status['焚烧'] = 5
  twins[0].status['侵蚀'] = 4
  twins[0].status['禁疗'] = 1
  twins[0].deferred = [attack('旧延招', 9, '光')]
  const bk = ['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'tw' + i))
  const b = startBattle(bk, stats, 10, twins, 1, '光', 1)
  b.target = 0
  assert(enqueue(b, 'tw0')) // kills 辉镜使 (hp 4 -> 0), 棱镜使 stays alive!
  const { sim, faces, beats } = assertForecastEqualsSettlement(b, 'twins-single-kill-revive', true)
  assert(faces[0].every((f) => f.cancelKind === 'dead' && f.previewNote?.includes('残镜')), 'fallen twin intents cancelled as remnant')
  const killBeat = beats.find((x) => x.side === 'player')!
  assert.equal(killBeat.after!.enemies[0].hp, 0)
  assert(killBeat.after!.enemies[0].statuses.some((s) => s.key === '残镜'), 'fallen twin carries 残镜 status mid-round')
  // Does NOT insert revive into R1 beats; only revives at turnStart!
  const r1EnemyBeats = beats.filter((x) => x.side === 'enemy')
  assert(r1EnemyBeats.every((x) => x.sourceIndex !== 0), 'remnant twin must NOT act in R1')
  const turnBeat = beats.at(-1)!
  assert.equal(turnBeat.turnStart, true)
  assert(turnBeat.popups?.some((p) => p.text.includes('残镜复生')), 'turnStart beat emits revive popup')
  assert.equal(sim.enemies[0].hp, 19, 'ceil(38/2) = 19 HP on revive')
  assert.equal(sim.enemies[0].entityId, 'e1', 'revived twin keeps entityId')
  assert.equal(sim.enemies[0].status['剩余复生'], 1, 'revive count decrements 2 -> 1')
  assert.equal(sim.enemies[0].status['焚烧'] ?? 0, 0, 'revive clears old burn')
  assert.equal(sim.enemies[0].status['侵蚀'] ?? 0, 0, 'revive clears old corrode')
  assert.equal(sim.enemies[0].status['禁疗'] ?? 0, 0, 'revive clears old heal-block')
  assert(!sim.enemies[0].intents.some((x) => x.name === '旧延招'), 'revive drops old deferred intents')
  assert.equal(sim.enemies[0].power, 0, 'revive resets stacked power')

  // 1b. Same-round double kill (AoE) -> immediate win, NO revive!
  const twinsAoe = encounter(lightBiome, 1, eliteSite(2))
  twinsAoe[0].hp = 4
  twinsAoe[1].hp = 4
  const bAoe = startBattle(['散射光瀑', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'ta' + i)), stats, 10, twinsAoe, 1, '光', 1)
  assert(enqueue(bAoe, 'ta0'))
  const { sim: simAoe, beats: beatsAoe } = assertForecastEqualsSettlement(bAoe, 'twins-same-round-aoe-kill', true)
  assert.deepEqual(simAoe.enemies.map((e) => e.hp), [0, 0])
  assert.equal(beatsAoe.at(-1)?.terminatesBattle, 'win')

  // 1c. Same-round sequential single-target kills -> immediate win, NO revive!
  const twinsSeq = encounter(lightBiome, 1, eliteSite(3))
  twinsSeq[0].hp = 4
  twinsSeq[1].hp = 4
  const bSeq = startBattle(['火焰箭', '折射光束', '源魔弹', '魔力护盾'].map((n, i) => card(n, 'tsq' + i)), stats, 10, twinsSeq, 1, '光', 1)
  bSeq.target = 0
  assert(enqueue(bSeq, 'tsq0')) // kills 0
  bSeq.target = 1
  assert(enqueue(bSeq, 'tsq1')) // 折射光束 pierces 镜盾护持 & kills 1 in the same round!
  const { sim: simSeq, beats: beatsSeq } = assertForecastEqualsSettlement(bSeq, 'twins-same-round-seq-kill', true)
  assert.deepEqual(simSeq.enemies.map((e) => e.hp), [0, 0])
  assert.equal(beatsSeq.at(-1)?.terminatesBattle, 'win')

  // 1d. One remnant + other twin dies to end-of-round DoT (焚烧) -> DoT settles FIRST -> NO revive -> WIN!
  const twinsDot = encounter(lightBiome, 1, eliteSite(4))
  twinsDot[0].hp = 4
  twinsDot[1].hp = 3
  twinsDot[1].status['焚烧'] = 5
  const bDot = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'tdt' + i)), stats, 10, twinsDot, 1, '光', 1)
  bDot.target = 0
  assert(enqueue(bDot, 'tdt0')) // kills 0 in R1; 1 dies to 焚烧 5 in nextRound()!
  const { sim: simDot, beats: beatsDot } = assertForecastEqualsSettlement(bDot, 'twins-dot-kills-second', true)
  assert.deepEqual(simDot.enemies.map((e) => e.hp), [0, 0], 'remnant must NOT revive when surviving twin dies to end-of-round DoT')
  assert.equal(beatsDot.at(-1)?.terminatesBattle, 'win')

  // 1e. Exhausting revive limit (剩余复生 = 0) -> permanently shattered even while other twin lives!
  const twinsCap = encounter(lightBiome, 1, eliteSite(5))
  twinsCap[0].hp = 4
  twinsCap[0].status['剩余复生'] = 0
  const bCap = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'tcp' + i)), stats, 10, twinsCap, 1, '光', 1)
  bCap.target = 0
  assert(enqueue(bCap, 'tcp0'))
  const { sim: simCap } = assertForecastEqualsSettlement(bCap, 'twins-revive-cap-exhausted', true)
  assert.equal(simCap.enemies[0].hp, 0, 'twin with 0 revives left must stay shattered')
  assert.equal(simCap.enemies[0].status['残镜'] ?? 0, 0)
  assert.equal(simCap.target, 1, 'target moves to surviving twin')
}

// =============================================================================
// 2. Elite 9: 🧪 蚀 · 剧毒母泥 (正好50%不裂 / <50%轮末分裂1→2 / 0血不裂 / DoT杀不裂 / 1血生1子 / 子泥不可再裂 / recordBeat零崩)
// =============================================================================
{
  // 2a. Exact 50% (38/76) does NOT split!
  const mExact = encounter(corrodeBiome, 1, eliteSite(10))
  mExact[0].hp = 42
  const bEx = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'me' + i)), stats, 10, mExact, 1, '蚀', 1)
  assert(enqueue(bEx, 'me0')) // 42 - 4 = 38 === 76/2 (exact 50%)!
  const { sim: simEx } = assertForecastEqualsSettlement(bEx, 'mother-exact-50-no-split', true)
  assert.equal(simEx.enemies.length, 1, 'exact 50% must NOT split')
  assert.equal(simEx.enemies[0].name, '剧毒母泥')
  assert.equal(simEx.enemies[0].hp, 38)

  // 2b. Strictly < 50% (37/76) splits at round end into 19 + 18 with fresh independent entityIds & discards old deferred!
  const mSplit = encounter(corrodeBiome, 1, eliteSite(11))
  mSplit[0].hp = 41
  mSplit[0].deferred = [attack('旧母泥延招', 12, '蚀')]
  const bSp = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'ms' + i)), stats, 10, mSplit, 1, '蚀', 1)
  assert(enqueue(bSp, 'ms0')) // 41 - 4 = 37 < 38 -> splits into 19 + 18!
  const { sim: simSp, beats: beatsSp } = assertForecastEqualsSettlement(bSp, 'mother-below-50-split', true)
  assert.equal(simSp.enemies.length, 2, 'mother splits 1 -> 2')
  assert.deepEqual(simSp.enemies.map((e) => [e.name, e.hp, e.maxHp, e.eliteKind]), [
    ['蚀盾子泥', 19, 19, 'mother_child'],
    ['酸吐子泥', 18, 18, 'mother_child'],
  ])
  assert.notEqual(simSp.enemies[0].entityId, 'e1')
  assert.notEqual(simSp.enemies[1].entityId, 'e1')
  assert.notEqual(simSp.enemies[0].entityId, simSp.enemies[1].entityId)
  assert(simSp.enemies.every((e) => !e.intents.some((x) => x.name === '旧母泥延招')), 'mother deferred intents must be discarded')
  const splitBeat = beatsSp.at(-1)!
  assert.equal(splitBeat.turnStart, true)
  assert.equal(splitBeat.before!.enemies.length, 1)
  assert.equal(splitBeat.after!.enemies.length, 2)
  assert(splitBeat.popups?.filter((p) => p.text === '分裂出生').length === 2, 'recordBeat emits clean birth popups for both children')
  // Children MUST NOT split again even when dropped below 50%!
  simSp.enemies[0].hp = 5
  simSp.enemies[1].hp = 4
  const { sim: simNoReSplit } = assertForecastEqualsSettlement(simSp, 'mother-children-never-resplit', true)
  assert.equal(simNoReSplit.enemies.length, 2, 'children must NOT split again')
  assert.deepEqual(simNoReSplit.enemies.map((e) => e.name), ['蚀盾子泥', '酸吐子泥'])

  // 2c. Mother killed to 0 HP in same round -> direct WIN, NO split!
  const mKill = encounter(corrodeBiome, 1, eliteSite(12))
  mKill[0].hp = 4
  const bMk = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'mk' + i)), stats, 10, mKill, 1, '蚀', 1)
  assert(enqueue(bMk, 'mk0'))
  const { sim: simMk, beats: beatsMk } = assertForecastEqualsSettlement(bMk, 'mother-killed-no-split', true)
  assert.equal(simMk.enemies.length, 1)
  assert.equal(simMk.enemies[0].hp, 0)
  assert.equal(beatsMk.at(-1)?.terminatesBattle, 'win')

  // 2d. Mother <50% killed by end-of-round DoT -> DoT settles FIRST -> direct WIN, NO split!
  const mDot = encounter(corrodeBiome, 1, eliteSite(13))
  mDot[0].hp = 6
  mDot[0].status['焚烧'] = 8
  const bMd = startBattle(['魔力护盾', '火焰箭', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'md' + i)), stats, 10, mDot, 1, '蚀', 1)
  const { sim: simMd, beats: beatsMd } = assertForecastEqualsSettlement(bMd, 'mother-dot-kill-no-split', true)
  assert.equal(simMd.enemies.length, 1)
  assert.equal(simMd.enemies[0].hp, 0)
  assert.equal(beatsMd.at(-1)?.terminatesBattle, 'win')

  // 2e. Mother with 1 HP -> spawns ONLY 1 child (1/1 HP), ZERO 0-HP dead entities!
  const mOne = encounter(corrodeBiome, 1, eliteSite(14))
  mOne[0].hp = 5
  const bM1 = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'm1' + i)), stats, 10, mOne, 1, '蚀', 1)
  assert(enqueue(bM1, 'm10')) // 5 - 4 = 1 HP!
  const { sim: simM1 } = assertForecastEqualsSettlement(bM1, 'mother-1hp-single-child', true)
  assert.equal(simM1.enemies.length, 1, '1 HP mother must spawn strictly 1 child')
  assert.deepEqual([simM1.enemies[0].name, simM1.enemies[0].hp, simM1.enemies[0].maxHp], ['蚀盾子泥', 1, 1])
  assert.notEqual(simM1.enemies[0].entityId, 'e1')
}

// =============================================================================
// 3. Light & Corrode 6 Differentiated Regular Monsters
// =============================================================================
{
  // 3a. 镜面斥候: opens with 镜面=1, swallows 1st positive hit of multi-hit spell, 0-dmg does not consume!
  const scout = enemy('镜面斥候', 'wisp', 30, [
    [attack('细束光箭', 5, '光'), guard('镜面闪身', 4)],
    [{ name: '铺设镜面', kind: 'charge', value: 0, element: '光', tier: '术', trait: 'mirror' }, attack('碎镜飞刺', 7, '光')],
  ])
  scout.formal = true
  const bSc = startBattle(['连环震击', '魔力护盾', '火焰箭', '斥力壁垒'].map((n, i) => card(n, 'sc' + i)), stats, 10, [scout], 1, '光')
  assert.equal(bSc.enemies[0].status['镜面'], 1, 'formal 镜面斥候 starts with 镜面=1')
  // Zero-damage non-attack card does not consume 镜面
  assert(enqueue(bSc, 'sc1')) // 魔力护盾
  const { sim: simSc0 } = assertForecastEqualsSettlement(bSc, 'scout-zero-dmg-keeps-mirror')
  assert.equal(simSc0.enemies[0].status['镜面'], 1)
  undo(bSc)
  // 3-hit 连环震击 (光域首牌 5+3=8 × 3): hit 1 swallowed by 镜面, hits 2 & 3 deal 16 damage (30 -> 14)!
  assert(enqueue(bSc, 'sc0'))
  const { sim: simSc3, beats: beatsSc3 } = assertForecastEqualsSettlement(bSc, 'scout-multihit-swallows-first')
  assert.equal(simSc3.enemies[0].hp, 14, '连环震击 8×3 vs 镜面 -> swallows 1st hit, deals 16')
  assert.equal(simSc3.enemies[0].status['镜面'], 0)
  assert(beatsSc3[0].popups?.some((p) => p.text === '光镜吞伤'))

  // 3b. 棱镜卫士: 炫目 or 虚弱 at acting moment removes 穿挡; un-debuffed pierces block; live red card toggles!
  const makeGuard = () => {
    const g = enemy('棱镜卫士', 'golem', 36, [[{ ...attack('折射激光', 6, '光'), trait: 'pierce' }]])
    g.formal = true
    return g
  }
  // Un-debuffed: pierces block (block=10 stays 10, shield takes 6!)
  const bG1 = startBattle(['斥力壁垒', '炫目闪光', '重力压制', '魔力护盾'].map((n, i) => card(n, 'pg' + i)), stats, 10, [makeGuard()], 1, '光')
  assert(enqueue(bG1, 'pg0')) // 斥力壁垒 (+7 block)
  const { sim: simG1, faces: fG1 } = assertForecastEqualsSettlement(bG1, 'prism-guard-un-debuffed-pierces')
  assert.equal(fG1[0][0].pierceNegated, undefined)
  assert.equal(simG1.shield, 24 - 7, '光域首攻 6*1.2=7 pierces block and hits shield')
  assert.equal(simG1.block, 7, 'block untouched when pierced')
  const g1Html = sequence(makeBattleViewStub(bG1))
  assert(g1Html.includes('穿挡'), 'un-debuffed 棱镜卫士 red card shows 穿挡')

  // With 炫目 before acting: loses 穿挡 -> block absorbs damage!
  const bG2 = startBattle(['炫目闪光', '斥力壁垒', '重力压制', '魔力护盾'].map((n, i) => card(n, 'pg2' + i)), stats, 10, [makeGuard()], 1, '光')
  assert(enqueue(bG2, 'pg20')) // quick 炫目闪光 (炫目 1)
  assert(enqueue(bG2, 'pg21')) // 斥力壁垒 (+7 block)
  const { sim: simG2, faces: fG2 } = assertForecastEqualsSettlement(bG2, 'prism-guard-dazzle-removes-pierce')
  assert.equal(fG2[0][0].pierceNegated, true, '炫目 removes 穿挡')
  assert.equal(simG2.shield, 24, 'damage absorbed by block instead of shield')
  assert(simG2.block < 7, 'block actually absorbed the non-piercing hit')
  const g2Html = sequence(makeBattleViewStub(bG2))
  assert(g2Html.includes('炫目/虚弱破穿挡'), 'dazzled 棱镜卫士 tooltip announces pierce lost')
  assert(!g2Html.includes('label="穿挡攻击"'), 'dazzled 棱镜卫士 drops pierce token')

  // With 虚弱 before acting: also loses 穿挡!
  const bG3 = startBattle(['重力压制', '斥力壁垒', '魔力护盾', '火焰箭'].map((n, i) => card(n, 'pg3' + i)), stats, 10, [makeGuard()], 1, '重')
  bG3.enemies[0].status['虚弱'] = 1
  assert(enqueue(bG3, 'pg31')) // 斥力壁垒
  const { sim: simG3, faces: fG3 } = assertForecastEqualsSettlement(bG3, 'prism-guard-weak-removes-pierce')
  assert.equal(fG3[0][0].pierceNegated, true, '虚弱 removes 穿挡')
  assert.equal(simG3.shield, 24, 'weakened attack absorbed by block')

  // 3c. 圣咏祭司: heals lowest HP% living ally (tie -> lower slot index!), self if alone, live value & 禁疗!
  const pAlly0 = enemy('镜面斥候', 'wisp', 20, [[guard('静候', 0)]])
  const pAlly1 = enemy('棱镜卫士', 'golem', 30, [[guard('静候', 0)]])
  const priest = enemy('圣咏祭司', 'wisp', 28, [[{ name: '圣光愈合', kind: 'heal', value: 8, element: '光', tier: '术', ally: true }]])
  pAlly0.hp = 10 // 50% (10/20)
  pAlly1.hp = 15 // 50% (15/30) -> EXACT TIE! Slot 0 MUST win!
  priest.formal = pAlly0.formal = pAlly1.formal = true
  const bPr = startBattle(['火焰箭', '烈焰封锁', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'pr' + i)), stats, 10, [pAlly0, pAlly1, priest], 1, '光')
  const { sim: simPrTie, faces: fPrTie } = assertForecastEqualsSettlement(bPr, 'priest-tie-picks-lower-slot')
  assert.deepEqual(fPrTie[2][0].actualTargetIndices, [0], 'exact HP% tie picks slot 0')
  assert.equal(simPrTie.enemies[0].hp, 18, 'slot 0 healed 10 -> 18')
  assert.equal(simPrTie.enemies[1].hp, 15, 'slot 1 untouched')
  const prTieHtml = sequence(makeBattleViewStub(bPr))
  assert(prTieHtml.includes('data-recipient="0"') && prTieHtml.includes('cl-upair'), 'priest heal renders ③→① arrow')

  // Injure slot 1 below 50% -> arrow shifts to slot 1!
  pAlly1.hp = 12 // 40% < 50%
  const { sim: simPrLow, faces: fPrLow } = assertForecastEqualsSettlement(bPr, 'priest-lowest-ratio-target')
  assert.deepEqual(fPrLow[2][0].actualTargetIndices, [1], 'lowest HP% picks slot 1')
  assert.equal(simPrLow.enemies[1].hp, 20)

  // Kill sole ally before heal -> falls back to self & NO stale ①→② arrow!
  const loneAlly = enemy('镜面斥候', 'wisp', 20, [[guard('静候', 0)]])
  loneAlly.hp = 4
  const priest2 = enemy('圣咏祭司', 'wisp', 28, [[{ name: '圣光愈合', kind: 'heal', value: 8, element: '光', tier: '术', ally: true }]])
  priest2.hp = 20
  priest2.formal = true
  const bPrSelf = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'prs' + i)), stats, 10, [priest2, loneAlly], 1, '魔')
  bPrSelf.target = 1
  assert(enqueue(bPrSelf, 'prs0')) // kills loneAlly before priest2 acts!
  const { sim: simPrSelf, faces: fPrSelf } = assertForecastEqualsSettlement(bPrSelf, 'priest-ally-dies-heals-self')
  assert.deepEqual(fPrSelf[0][0].actualTargetIndices, [0], 'priest falls back to self when ally dies')
  assert.equal(simPrSelf.enemies[0].hp, 28)
  const prSelfHtml = sequence(makeBattleViewStub(bPrSelf))
  assert(!prSelfHtml.includes('data-recipient="1"'), 'must NOT show stale ①→② arrow to dead ally')

  // 禁疗 blocks priest heal!
  const prSealAlly = enemy('镜面斥候', 'wisp', 20, [[guard('静候', 0)]])
  prSealAlly.hp = 10
  prSealAlly.status['禁疗'] = 1
  const priest3 = enemy('圣咏祭司', 'wisp', 28, [[{ name: '圣光愈合', kind: 'heal', value: 8, element: '光', tier: '术', ally: true }]])
  priest3.formal = true
  const bPrSeal = startBattle(['魔力护盾', '火焰箭', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'prsl' + i)), stats, 10, [priest3, prSealAlly], 1, '光')
  const { sim: simPrSeal, faces: fPrSeal } = assertForecastEqualsSettlement(bPrSeal, 'priest-heal-blocked')
  assert.equal(fPrSeal[0][0].healBlocked, true)
  assert.equal(simPrSeal.enemies[1].hp, 10)

  // 3d. 酸蚀史莱姆: exact 50% no heal, <50% emergency heal once/battle, overkill no heal, 禁疗 (incl. same-cast 烈焰封锁) intercepts!
  const makeAcid = (hp: number, maxHp = 40) => {
    const s = enemy('酸蚀史莱姆', 'slime', maxHp, [[guard('收缩', 4)]])
    s.hp = hp
    s.formal = true
    return s
  }
  // Exact 50%: 24 - 4 = 20 === 40/2 -> NO emergency heal!
  const bA1 = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'as1' + i)), stats, 10, [makeAcid(24)], 1, '蚀')
  assert(enqueue(bA1, 'as10'))
  const { sim: simA1 } = assertForecastEqualsSettlement(bA1, 'acid-slime-exact-50-no-heal')
  assert.equal(simA1.enemies[0].hp, 20, 'exact 50% does not trigger emergency heal')
  assert.equal(simA1.enemies[0].status['已应急回血'] ?? 0, 0)

  // <50%: 23 - 4 = 19 < 20 -> emergency heal +6 -> 25, ONCE per battle!
  const bA2 = startBattle(['火焰箭', '火球', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'as2' + i)), stats, 10, [makeAcid(23)], 1, '蚀')
  assert(enqueue(bA2, 'as20')) // 23 - 4 = 19 -> heals +6 = 25 (已应急回血 = 1)
  assert(enqueue(bA2, 'as21')) // 火球 (12 dmg, T=+1 -> 12) drops 25 -> 13 < 20 -> MUST NOT heal a 2nd time!
  const { sim: simA2 } = assertForecastEqualsSettlement(bA2, 'acid-slime-emergency-heal-once')
  assert.equal(simA2.enemies[0].status['已应急回血'], 1)
  assert(simA2.enemies[0].hp < 18, `second drop below 50% must not re-heal, got hp=${simA2.enemies[0].hp}`)

  // Overkill to 0 HP: NO heal!
  const bA3 = startBattle(['火球', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'as3' + i)), stats, 10, [makeAcid(8)], 1, '蚀')
  assert(enqueue(bA3, 'as30'))
  const { sim: simA3 } = assertForecastEqualsSettlement(bA3, 'acid-slime-overkill-no-heal')
  assert.equal(simA3.enemies[0].hp, 0)

  // Same-cast 烈焰封锁 knocking <50% intercepts emergency heal!
  const bA4 = startBattle(['烈焰封锁', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'as4' + i)), stats, 10, [makeAcid(21)], 1, '蚀')
  assert(enqueue(bA4, 'as40')) // 烈焰封锁 deals 7 dmg (21 -> 14 < 20) + applies 禁疗!
  const { sim: simA4, beats: beatsA4 } = assertForecastEqualsSettlement(bA4, 'acid-slime-seal-blocks-emergency-heal')
  assert.equal(simA4.enemies[0].hp, 14, '烈焰封锁 must block emergency heal it triggered')
  assert.equal(simA4.enemies[0].status['已应急回血'], 1)
  assert(beatsA4[0].popups?.some((p) => p.kind === 'blocked_heal'))

  // 3e. 腐液喷吐者: death spray 5 eats player block first; last-enemy mutual kill -> LOSS (NOT WIN)!
  const makeSpitter = (hp: number) => {
    const s = enemy('腐液喷吐者', 'wisp', 28, [[guard('酸膜', 4)]])
    s.hp = hp
    s.formal = true
    return s
  }
  // Player has 7 block -> eats full 5 spray, shield & hp untouched!
  const bSp1 = startBattle(['斥力壁垒', '火球', '魔力护盾', '源魔弹'].map((n, i) => card(n, 'sp1' + i)), stats, 10, [makeSpitter(4)], 1, '蚀')
  assert(enqueue(bSp1, 'sp10')) // +7 block (spitter guards +4 block)
  assert(enqueue(bSp1, 'sp11')) // 火球 breaks 4 block and kills 腐液喷吐者 -> 5 death spray absorbed by block (7 -> 2)!
  const { sim: simSp1 } = assertForecastEqualsSettlement(bSp1, 'spitter-spray-eats-block')
  assert.equal(simSp1.enemies[0].hp, 0)
  assert.equal(simSp1.block, 2)
  assert.equal(simSp1.shield, 24)
  assert.equal(simSp1.hp, 10)

  // Last enemy dies and spray kills player -> LOSS (terminatesBattle === 'loss')!
  const bSpLoss = startBattle(['火焰箭', '光矢', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'spl' + i)), { ...stats, shield: 0 }, 3, [makeSpitter(4)], 1, '蚀')
  assert(enqueue(bSpLoss, 'spl0')) // kills last enemy -> 5 spray reduces player 3 -> 0!
  assert(enqueue(bSpLoss, 'spl1')) // queued after death -> must NOT fire!
  const { sim: simSpLoss, beats: beatsSpLoss } = assertForecastEqualsSettlement(bSpLoss, 'spitter-mutual-kill-loss')
  assert.equal(simSpLoss.enemies[0].hp, 0)
  assert.equal(simSpLoss.hp, 0)
  assert.equal(beatsSpLoss.length, 1, 'subsequent queued card must not fire after player dies')
  assert.equal(beatsSpLoss[0].terminatesBattle, 'loss', 'last enemy death spray killing player MUST be loss, not win')
  const spLossStub = makeBattleViewStub(bSpLoss)
  assert.equal(spLossStub.forecastData.defeat, true)
  assert.equal(spLossStub.forecastData.victory, false)

  // 3f. 瘟疫壳虫: 1 drain per single-target direct-hit card (multi-hit & 二重 drain once), AoE 0, floor 1 shield!
  const makeBeetle = () => {
    const k = enemy('瘟疫壳虫', 'golem', 40, [[guard('硬壳', 4)]])
    k.formal = true
    return k
  }
  // Multi-hit 连环震击 (3 hits): drains ONLY 2 shield (not 6)!
  const bPl1 = startBattle(['连环震击', '散射光瀑', '火焰箭', '魔力护盾'].map((n, i) => card(n, 'pl1' + i)), stats, 10, [makeBeetle()], 1, '蚀')
  assert(enqueue(bPl1, 'pl10'))
  const { sim: simPl1 } = assertForecastEqualsSettlement(bPl1, 'plague-beetle-multihit-once')
  assert.equal(simPl1.shield, 22, '3-hit 连环震击 must drain shield ONLY once (-2)')

  // 二重 handle single-target card: drains ONLY once (-2)!
  const doubledBolt = card('火焰箭', 'pld0')
  doubledBolt.handles.push('二重')
  const bPlDup = startBattle([doubledBolt, card('魔力护盾', 'pld1'), card('斥力壁垒', 'pld2'), card('源魔弹', 'pld3')], stats, 10, [makeBeetle()], 1, '蚀')
  assert(enqueue(bPlDup, 'pld0'))
  const { sim: simPlDup } = assertForecastEqualsSettlement(bPlDup, 'plague-beetle-double-handle-once')
  assert.equal(simPlDup.shield, 22, '二重 single-target card must drain shield ONLY once (-2)')

  // AoE card: drains 0 shield!
  const bPlAoe = startBattle(['散射光瀑', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'pla' + i)), stats, 10, [makeBeetle()], 1, '蚀')
  assert(enqueue(bPlAoe, 'pla0'))
  const { sim: simPlAoe } = assertForecastEqualsSettlement(bPlAoe, 'plague-beetle-aoe-no-drain')
  assert.equal(simPlAoe.shield, 24, 'AoE card must drain 0 shield')

  // Floor 1 shield boundary: shield 2 -> 1, shield 1 -> 1, shield 0 -> 0; NEVER breaks shield or sets shieldBroken!
  for (const [startShield, expectShield] of [
    [2, 1],
    [1, 1],
    [0, 0],
  ] as const) {
    const bFl = startBattle(['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'pfl' + startShield + i)), { ...stats, shield: startShield }, 10, [makeBeetle()], 1, '蚀')
    assert(enqueue(bFl, 'pfl' + startShield + '0'))
    const { sim: simFl } = assertForecastEqualsSettlement(bFl, `plague-beetle-floor-${startShield}`)
    assert.equal(simFl.shield, expectShield, `shield ${startShield} -> ${expectShield}`)
    assert.equal(simFl.hp, 10, 'shield drain must never deal HP damage')
    assert(!simFl.shieldBroken, 'shield drain must never trip shieldBroken (protects 退稿红章)')
  }
}

// =============================================================================
// 4. Public API End-to-End Reward Iron Rule & Mutual-Kill Defeat
// =============================================================================
{
  let mem = ''
  const origStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => mem,
      setItem: (_k: string, val: string) => {
        mem = val
      },
    },
  })
  try {
    // 4a. Venom Mother splits 1->2, player defeats both children -> reward & XP granted strictly ONCE!
    act('expedition')
    act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
    act('realm:0')
    const runObj = JSON.parse(mem)
    const mother = encounter(corrodeBiome, 1, eliteSite(77))[0]
    mother.hp = 20 // < 38 -> will split into 10 + 10 on R1 end!
    runObj.phase = 'battle'
    runObj.node = runObj.floors[0].sites.find((s: Site) => s.kind === 'elite')!.id
    runObj.battle = startBattle(
      ['魔力护盾', '燃烬仪式', '火球', '火焰箭'].map((n, i) => card(n, 'rw' + i)),
      { ...stats, mana: 10, thought: 4 },
      10,
      [mother],
      1,
      '蚀',
      1,
    )
    runObj.xp = 0
    runObj.wins = 0
    mem = JSON.stringify(runObj)
    const apiMod = await import('../src/game/api.ts?p3c-mother-reward')
    apiMod.act('continue')
    assert.equal(apiMod.view().phase, 'battle')
    assert.equal(apiMod.view().battle!.enemies.length, 1)
    apiMod.act('resolve') // R1 ends -> mother splits 1 -> 2!
    assert.equal(apiMod.view().phase, 'battle')
    assert.equal(apiMod.view().battle!.enemies.length, 2, 'live API split 1 -> 2')
    const splitRun = JSON.parse(mem)
    splitRun.battle.enemies[0].hp = 2
    splitRun.battle.enemies[1].hp = 2
    mem = JSON.stringify(splitRun)
    const apiMod2 = await import('../src/game/api.ts?p3c-mother-finish')
    apiMod2.act('continue')
    apiMod2.act('cast:rw1') // 燃烬仪式 kills both children!
    apiMod2.act('resolve')
    assert.equal(apiMod2.view().phase, 'reward', 'killing both split children enters reward')
    const afterWin = JSON.parse(mem)
    assert.equal(afterWin.wins, 1, 'wins incremented strictly ONCE')
    assert.equal(afterWin.xp + (afterWin.playerLevel - 1) * 100, 200, 'elite XP granted strictly ONCE (200)')

    // 4b. Public API 腐液喷吐者 mutual kill -> phase === 'loss' (NOT 'reward')!
    const lossRun = JSON.parse(mem)
    lossRun.phase = 'battle'
    lossRun.hp = 3
    const sp = enemy('腐液喷吐者', 'wisp', 28, [[guard('酸膜', 4)]])
    sp.hp = 4
    sp.formal = true
    lossRun.battle = startBattle(
      ['火焰箭', '魔力护盾', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'ls' + i)),
      { ...stats, shield: 0 },
      3,
      [sp],
      1,
      '蚀',
    )
    mem = JSON.stringify(lossRun)
    const apiLoss = await import('../src/game/api.ts?p3c-spitter-loss')
    apiLoss.act('continue')
    apiLoss.act('cast:ls0')
    assert.equal(apiLoss.view().battle!.forecastData.defeat, true)
    assert.equal(apiLoss.view().battle!.forecastData.victory, false)
    apiLoss.act('resolve')
    assert.equal(apiLoss.view().phase, 'loss', 'last 腐液喷吐者 killing player must transition to loss')
  } finally {
    if (origStorage) Object.defineProperty(globalThis, 'localStorage', origStorage)
  }
}

// =============================================================================
// 5. 1,000-Seed Full 9-Realm Regression (L1–L3, Battle + Elite, R1–R3)
// =============================================================================
{
  const pool = [
    '火焰箭',
    '寒冰锥',
    '法术反制',
    '斥力壁垒',
    '火球',
    '烈焰封锁',
    '热冲击',
    '魔力护盾',
    '燃烬仪式',
    '连环震击',
    '光矢',
    '源魔弹',
    '顺风步',
    '接地回路',
    '移花接木',
    '折射光幕',
    '折射光束',
    '闪电箭',
    '架返印',
    '炫目闪光',
    '重力压制',
    '散射光瀑',
    '酸液滴',
    '棱镜连射',
  ]
  let roundsChecked = 0
  let splitsObserved = 0
  let revivesObserved = 0
  for (let seed = 1; seed <= 1000; seed++) {
    const r = rng(seed * 104729)
    const d = biomes[seed % 9]
    const level = (seed % 3) + 1
    const kind = seed % 5 === 0 ? 'elite' : 'battle'
    const foes = encounter(d, level, kind === 'elite' ? eliteSite(seed * 37) : battleSite(seed * 37))
    if (kind === 'battle') {
      assert(foes.length >= 1 && foes.length <= 2, `seed ${seed} ${d.element} battle must have 1-2 foes, got ${foes.length}`)
    } else if (d.element === '光') {
      assert.equal(foes.length, 2, `seed ${seed} 光 elite must have 2 twins`)
    } else {
      assert.equal(foes.length, 1, `seed ${seed} ${d.element} elite must be solo`)
    }
    const book = Array.from({ length: 5 }, (_, i) => card(pool[(seed + i * 5) % pool.length], `s${seed}_${i}`))
    const b = startBattle(book, { ...stats, mana: 8, shield: 36 }, 10, foes, level, d.element, kind === 'elite' ? 1 : 0)
    if (d.element === '火') b.temperature = level + 1
    if (d.element === '冰') b.temperature = -(level + 1)
    // Exercise split & revive actively on Light/Corrode elites so 1000-seed covers dynamic transitions!
    if (kind === 'elite' && d.element === '蚀' && seed % 2 === 0) {
      b.enemies[0].hp = Math.max(1, Math.floor(b.enemies[0].maxHp * 0.45))
    }
    if (kind === 'elite' && d.element === '光' && seed % 2 === 0) {
      b.enemies[0].hp = 0
      b.enemies[0].status['残镜'] = 1
      b.target = 1
    }
    if (seed % 11 === 0) {
      b.rubbingElement = (['火', '冰', '电', '光', '蚀'] as Element[])[seed % 5]
      b.rubbingCharges = 2
      b.rubbingMaxCharges = 2
    }
    if (seed % 7 === 0) b.borrowLimit = 1
    if (seed % 13 === 0) b.bloodInk = true
    for (let round = 1; round <= 3; round++) {
      const aliveIdx = b.enemies.findIndex((e) => e.hp > 0)
      if (aliveIdx < 0) break
      b.target = aliveIdx
      if (round === 1 && b.rubbingElement && seed % 22 === 0) toggleRealmRubbing(b)
      if (round === 1 && b.borrowLimit && seed % 14 === 0) toggleBorrowPage(b)
      const plays = Math.floor(r() * 5)
      for (let p = 0; p < plays; p++) {
        const h = battleHand(b).filter((c) => !c.disabled)
        if (!h.length) break
        const pick = h[Math.floor(r() * h.length)]
        enqueue(b, pick.uid)
      }
      if (b.queue.length >= 2 && b.lock === 0 && seed % 8 === 0) {
        reorderQueue(b, b.queue.length - 1, 0)
      }
      const prevLen = b.enemies.length
      const hadZeroTwin = b.enemies.some((e) => e.eliteKind === 'twins' && e.hp <= 0)
      const { sim } = assertForecastEqualsSettlement(b, `s1000-${seed}-${d.element}-L${level}-${kind}-R${round}`, true)
      if (seed % 20 === 0) {
        const html = sequence(makeBattleViewStub(b))
        assert(html.length > 0 && !html.includes('NaN') && !html.includes('undefined'))
      }
      roundsChecked++
      resolve(b)
      if (!b.hp || !b.enemies.some((e) => e.hp > 0)) break
      const hadZeroTwinPreNext = b.enemies.some((e) => e.eliteKind === 'twins' && e.hp <= 0)
      nextRound(b)
      if (b.enemies.length > prevLen) splitsObserved++
      if ((hadZeroTwin || hadZeroTwinPreNext) && b.enemies.every((e) => e.hp > 0)) revivesObserved++
      assert.equal(b.enemies.length, sim.enemies.length)
      if (!b.hp || !b.enemies.some((e) => e.hp > 0)) break
    }
  }
  assert(roundsChecked >= 2400, `expected >= 2400 rounds checked, got ${roundsChecked}`)
  assert(splitsObserved > 0 && revivesObserved > 0, `expected splits (${splitsObserved}) and revives (${revivesObserved}) exercised`)
  console.log(
    `通过：Phase 3C 动态实体快照(1→2分裂/0→复生)、光/蚀 2 终局精英与 6 差异化普怪全反例、全九域 1000 种子(${roundsChecked} 轮 / ${splitsObserved} 次分裂 / ${revivesObserved} 次复生)零偏差回归`,
  )
}
