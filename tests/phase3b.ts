import assert from 'node:assert/strict'
import { biomes } from '../src/game/biomes'
import { card } from '../src/game/cards'
import {
  attack,
  battleHand,
  borrowSwapInfo,
  coilBacklashDamage,
  coilShieldAmount,
  costOf,
  cycloneBonusDamage,
  enemy,
  enemyBadges,
  enqueue,
  frostlingCoverBlock,
  guard,
  isFrozenPageLocked,
  isShooterProtected,
  makeIntentAudit,
  nextRound,
  previewIntents,
  queueView,
  reactions,
  reorderQueue,
  resolve,
  startBattle,
  toggleBorrowPage,
  toggleRealmRubbing,
  unavailable,
  undo,
  type Battle,
} from '../src/game/combat'
import { encounter, rng, training, tutorialCounter, tutorialGroup, type Site } from '../src/game/atlas'
import { sequence } from '../src/ui/clashCards'
import { KEYWORDS } from '../src/ui/art/keywords'
import type { BattleView, Element } from '../src/game/types'

const stats = { mana: 6, purity: 0, thought: 3, memory: 10, shield: 22 }
const forceBiome = biomes.find((b) => b.element === '力')!
const windBiome = biomes.find((b) => b.element === '风')!
const elecBiome = biomes.find((b) => b.element === '电')!
const iceBiome = biomes.find((b) => b.element === '冰')!

const eliteSite = (variant: number): Site => ({ id: 'e0', kind: 'elite', x: 0.5, y: 0.5, links: [], variant })
const battleSite = (variant: number, y = 0.2): Site => ({ id: 'b0', kind: 'battle', x: 0.5, y, links: [], variant })

function makeBattleViewStub(b: Battle): BattleView {
  const f = structuredClone(b)
  const audit = makeIntentAudit(f)
  const timeline = resolve(f, audit)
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
    timeline,
    last: b.last,
    field: b.field,
    enemies: b.enemies.map((e, i) => ({
      index: i,
      label: e.name,
      defeated: !e.hp,
      hp: e.hp,
      maxHp: e.maxHp,
      block: e.block,
      power: e.power,
      intents: intents[i],
      statuses: enemyBadges(e, b),
      plaque: e.formal ? e.plaque : undefined,
      elite: e.formal && e.elite ? true : undefined,
      intent: [],
      status: '',
      selected: b.target === i,
      art: e.art,
      id: 'target:' + i,
    })),
  } as unknown as BattleView
}

function assertForecastEqualsSettlement(b: Battle, label: string) {
  const simF = structuredClone(b)
  const audit = makeIntentAudit(simF)
  const fBeats = resolve(simF, audit)
  const faces = previewIntents(b, audit)

  const simR = structuredClone(b)
  const rBeats = resolve(simR)

  assert.equal(simF.hp, simR.hp, `${label}: hp mismatch`)
  assert.equal(simF.shield, simR.shield, `${label}: shield mismatch`)
  assert.equal(simF.block, simR.block, `${label}: block mismatch`)
  assert.equal(simF.temperature, simR.temperature, `${label}: temp mismatch`)
  assert.equal(simF.enemies.length, simR.enemies.length, `${label}: enemy count mismatch`)
  for (let i = 0; i < simF.enemies.length; i++) {
    assert.equal(simF.enemies[i].hp, simR.enemies[i].hp, `${label}: enemy[${i}] hp mismatch`)
    assert.equal(simF.enemies[i].block, simR.enemies[i].block, `${label}: enemy[${i}] block mismatch`)
    assert.equal(simF.enemies[i].power, simR.enemies[i].power, `${label}: enemy[${i}] power mismatch`)
  }
  assert.equal(fBeats.length, rBeats.length, `${label}: beat count mismatch`)
  for (let k = 0; k < fBeats.length; k++) {
    assert.equal(fBeats[k].side, rBeats[k].side, `${label}: beat[${k}] side`)
    assert.equal(fBeats[k].name, rBeats[k].name, `${label}: beat[${k}] name`)
    assert.equal(fBeats[k].group, rBeats[k].group, `${label}: beat[${k}] group`)
    assert.equal(fBeats[k].actualValue, rBeats[k].actualValue, `${label}: beat[${k}] actualValue`)
    assert.equal(fBeats[k].actualHits, rBeats[k].actualHits, `${label}: beat[${k}] actualHits`)
    assert.equal(fBeats[k].actualTempDelta, rBeats[k].actualTempDelta, `${label}: beat[${k}] actualTempDelta`)
  }
  for (const rb of rBeats) {
    if (rb.side === 'enemy' && rb.sourceIndex !== undefined && rb.intentIndex !== undefined) {
      const face = faces[rb.sourceIndex]?.[rb.intentIndex]
      if (face) {
        assert.equal(face.effectiveValue, rb.actualValue ?? face.value, `${label}: preview effectiveValue`)
        assert.equal(face.effectiveHits, rb.actualHits ?? face.hits, `${label}: preview effectiveHits`)
        assert.equal(face.actualTempDelta, rb.actualTempDelta, `${label}: preview actualTempDelta`)
      }
    }
  }
  return { sim: simR, beats: rBeats, faces }
}

// 1. Encounter structure, plaques, tutorial isolation & player-facing copy cleanliness
{
  for (const [biome, expectedName, expectedKind] of [
    [forceBiome, '双斧狂战士', 'berserker'],
    [windBiome, '风暴长姊', 'tempest'],
    [elecBiome, '超频线圈魔像', 'coil'],
    [iceBiome, '冰骸编织者', 'weaver'],
  ] as const) {
    for (const lv of [1, 2, 3]) {
      const foes = encounter(biome, lv, eliteSite(lv * 17))
      assert.equal(foes.length, 1, `${biome.element} L${lv} elite must be solo`)
      assert.equal(foes[0].name, expectedName)
      assert.equal(foes[0].formal, true)
      assert.equal(foes[0].elite, true)
      assert.equal(foes[0].eliteKind, expectedKind)
      assert(foes[0].plaque && foes[0].plaque.length <= 12, `${expectedName} plaque must be <= 12 chars`)
    }
    for (const lv of [1, 2, 3]) {
      for (let v = 1; v <= 30; v++) {
        const reg = encounter(biome, lv, battleSite(v * 31 + lv))
        assert(reg.length >= 1 && reg.length <= 2, `${biome.element} L${lv} regular fight must have 1-2 foes`)
        assert(reg.every((x) => x.formal), 'regular foes must carry formal=true')
        const shooters = reg.filter((x) => x.name === '云翼射手').length
        assert(shooters <= 1, 'forbid double 云翼射手 spawn')
      }
    }
  }
  // Tutorial / sparring isolation
  for (const list of [training(), tutorialGroup(), tutorialCounter()]) {
    for (const x of list) assert(!x.formal && !x.elite && !x.plaque, `${x.name} tutorial foe must not carry formal`)
  }
  // Player-facing tooltips: zero code formulas / internal notes
  for (const [k, text] of Object.entries(reactions)) {
    assert(!/\b(min|max)\(/i.test(text), `reactions[${k}] must not leak code formula: ${text}`)
    assert(!/(不附送易碎|删旧|告别)/.test(text), `reactions[${k}] must not leak internal dev note: ${text}`)
  }
  for (const kw of KEYWORDS) {
    assert(!/\b(min|max)\(/i.test(kw.desc), `keyword[${kw.name}] must not leak code formula: ${kw.desc}`)
  }
}

// 2. Elite 1: 力 · 双斧狂战士 (双斧夹击，挡一破二) + ALL counter-examples
{
  // 2a. Positive light-axe damage fully absorbed by block -> cancels heavy axe in-place & exposes 破势 (+40% direct dmg)
  // Also coexists with Force realm full-block -> momentum +2 (each triggers once!)
  const [berserker] = encounter(forceBiome, 1, eliteSite(1))
  const book = ['斥力壁垒', '火球', '火焰箭', '魔力护盾'].map((n, i) => card(n, 'bk' + i))
  const b = startBattle(book, stats, 10, [berserker], 1, '力')
  assert(enqueue(b, 'bk0')) // 斥力壁垒 (7 block >= 6 左斧轻劈)
  assert(enqueue(b, 'bk1')) // 火球 (base 12 vs solo -> with 破势 *1.4 = 17!)
  const { sim, faces } = assertForecastEqualsSettlement(b, 'berserker-parry-break')
  assert.equal(faces[0][1].cancelKind, 'parry_break', 'heavy axe must be cancelled by parry_break')
  assert.equal(faces[0][1].cancelledGroup, 1, 'heavy axe cancel must stay anchored at Beat 1')
  assert.equal(sim.enemies[0].status['破势'], 1, '破势 must be exposed')
  assert.equal(sim.enemies[0].hp, berserker.maxHp - 17, 'follow-up 火球 must deal +40% (17) under 破势')
  assert.equal(sim.mods.moment, 3, 'Force realm parry (+2) + 斥力壁垒 (+1) must coexist')
  assert.equal(sim.shield, 22, 'heavy axe cancelled -> 0 shield loss')
  const html = sequence(makeBattleViewStub(b))
  assert(html.includes('cl-strike parry-break') && html.includes('>破<'), 'red card must show 破 stamp')

  // 2b. Counter-example: Magic shield absorption (0 block) does NOT cancel heavy axe
  const [bkShield] = encounter(forceBiome, 1, eliteSite(2))
  const bShield = startBattle(['火焰箭', '魔力护盾'].map((n, i) => card(n, 'bs' + i)), stats, 10, [bkShield], 1, '力')
  const { sim: simShield, faces: facesShield } = assertForecastEqualsSettlement(bShield, 'berserker-shield-not-block')
  assert.equal(facesShield[0][1].cancelKind, undefined, 'shield absorption must NOT cancel heavy axe')
  assert.equal(simShield.enemies[0].status['破势'] ?? 0, 0)
  assert.equal(simShield.shield, 22 - 6 - 11, 'both light (6) and heavy (11) axes must hit shield')

  // 2c. Counter-example: Redirect (移花接木) does NOT count as full block
  const [bkRedir] = encounter(forceBiome, 1, eliteSite(3))
  const bRedir = startBattle(['移花接木', '斥力壁垒'].map((n, i) => card(n, 'br' + i)), stats, 10, [bkRedir], 1, '力')
  assert(enqueue(bRedir, 'br0')) // 移花接木 -> redirects light axe to self
  const { faces: facesRedir } = assertForecastEqualsSettlement(bRedir, 'berserker-redirect-no-break')
  assert.equal(facesRedir[0][1].cancelKind, undefined, 'redirect must NOT cancel heavy axe')

  // 2d. Counter-example: Reflect (折射光幕) does NOT count as full block
  const [bkRefl] = encounter(forceBiome, 1, eliteSite(4))
  const bRefl = startBattle(['折射光幕', '斥力壁垒'].map((n, i) => card(n, 'bf' + i)), stats, 10, [bkRefl], 1, '力')
  assert(enqueue(bRefl, 'bf0')) // 折射光幕
  const { faces: facesRefl } = assertForecastEqualsSettlement(bRefl, 'berserker-reflect-no-break')
  assert.equal(facesRefl[0][1].cancelKind, undefined, 'reflect must NOT cancel heavy axe')

  // 2e. Counter-example: 0 damage (value reduced to 0) does NOT count as full block
  const [bkZero] = encounter(forceBiome, 1, eliteSite(5))
  bkZero.intents = [{ ...attack('左斧轻劈', 0), trait: 'axe_light' }, { ...attack('右斧断岳', 11), trait: 'axe_heavy' }]
  const bZero = startBattle(['斥力壁垒', '火焰箭'].map((n, i) => card(n, 'bz' + i)), stats, 10, [bkZero], 1, '力')
  bZero.enemies[0].intents = [{ ...attack('左斧轻劈', 0), trait: 'axe_light' }, { ...attack('右斧断岳', 11), trait: 'axe_heavy' }]
  assert(enqueue(bZero, 'bz0')) // 斥力壁垒
  const { faces: facesZero } = assertForecastEqualsSettlement(bZero, 'berserker-zero-dmg-no-break')
  assert.equal(facesZero[0][1].cancelKind, undefined, '0-damage light axe must NOT cancel heavy axe')

  // 2f. Counter-example: When first axe is missing/cancelled, second axe still executes
  const [bkMiss] = encounter(forceBiome, 1, eliteSite(6))
  const bMiss = startBattle(['斥力壁垒', '火焰箭'].map((n, i) => card(n, 'bm' + i)), stats, 10, [bkMiss], 1, '力')
  bMiss.enemies[0].intents.shift() // light axe removed/cancelled
  const { sim: simMiss, faces: facesMiss } = assertForecastEqualsSettlement(bMiss, 'berserker-first-gone')
  assert.equal(facesMiss[0][0].effectiveValue, 11)
  assert.equal(simMiss.shield, 11, 'heavy axe still swings when light axe was cancelled')
}

// 3. Elite 2: 💨 风 · 风暴长姊 (漏挡，下招抢拍) + ALL counter-examples
{
  // 3a. No fixed initiative: first player card runs BEFORE 疾风试探; leak triggers snatch before 2nd normal blue card!
  const [tempest] = encounter(windBiome, 1, eliteSite(10))
  const book = ['火焰箭', '火球', '光矢', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'tp' + i))
  const b = startBattle(book, { ...stats, thought: 4 }, 10, [tempest], 1, '风')
  assert(enqueue(b, 'tp0')) // Beat 1: 火焰箭 (runs BEFORE 疾风试探!)
  assert(enqueue(b, 'tp1')) // Beat 2: 火球 (ordinary blue card -> 风暴回旋 snatches BEFORE 火球!)
  const { beats, faces } = assertForecastEqualsSettlement(b, 'tempest-snatch-order')
  const order = beats.map((x) => `${x.side}:${x.name}`)
  assert.deepEqual(
    order,
    ['player:火焰箭', 'enemy:疾风试探', 'enemy:风暴回旋', 'player:火球', 'enemy:风障收翼'],
    '风暴回旋 must snatch ahead of 火球 without swallowing 火球 or recursing on 风障收翼',
  )
  assert.equal(faces[0][1].snatched, true, 'snatched intent must carry snatched=true')
  const html = sequence(makeBattleViewStub(b))
  assert(html.includes('cl-speed-tag snatch') && html.includes('抢拍'), 'snatched red card must display 抢拍 tag')

  // 3b. 【快速】 card preserves priority ahead of snatch!
  const [tempestQ] = encounter(windBiome, 1, eliteSite(11))
  const bQ = startBattle(book, { ...stats, thought: 4 }, 10, [tempestQ], 1, '风')
  assert(enqueue(bQ, 'tp0')) // 火焰箭 -> 疾风试探 leaks
  assert(enqueue(bQ, 'tp2')) // 光矢 (quick!) -> keeps priority!
  assert(enqueue(bQ, 'tp1')) // 火球 (normal) -> 风暴回旋 snatches before 火球, AFTER 光矢!
  const { beats: qBeats } = assertForecastEqualsSettlement(bQ, 'tempest-quick-priority')
  assert.deepEqual(
    qBeats.map((x) => `${x.side}:${x.name}`),
    ['player:火焰箭', 'enemy:疾风试探', 'player:光矢', 'enemy:风暴回旋', 'player:火球', 'enemy:风障收翼'],
    '【快速】 card 光矢 must execute before snatched 风暴回旋',
  )

  // 3c. Full-blocking 疾风试探 prevents snatch!
  const [tempestBlk] = encounter(windBiome, 1, eliteSite(12))
  const bBlk = startBattle(book, { ...stats, thought: 4 }, 10, [tempestBlk], 1, '风')
  assert(enqueue(bBlk, 'tp3')) // 斥力壁垒 (7 block >= 5 疾风试探)
  assert(enqueue(bBlk, 'tp1')) // 火球 -> must execute BEFORE 风暴回旋!
  const { beats: blkBeats, faces: blkFaces } = assertForecastEqualsSettlement(bBlk, 'tempest-blocked-no-snatch')
  assert.deepEqual(
    blkBeats.map((x) => `${x.side}:${x.name}`),
    ['player:斥力壁垒', 'enemy:疾风试探', 'player:火球', 'enemy:风暴回旋', 'enemy:风障收翼'],
    'blocking 疾风试探 must prevent snatch',
  )
  assert(!blkFaces[0][1].snatched)

  // 3d. Skips cancelled next intent (法术反制 cancels 风暴回旋 -> 风障收翼 snatches instead)
  const [tempestSkip] = encounter(windBiome, 1, eliteSite(13))
  const bSkip = startBattle(['火焰箭', '法术反制', '光矢', '火球', '源魔弹'].map((n, i) => card(n, 'ts' + i)), { ...stats, thought: 4, mana: 8 }, 10, [tempestSkip], 1, '风')
  // Wait: let's make Beat 1 leak 疾风试探, then quick/counter? Better: give 风暴长姊 [疾风试探(物理), 风暴回旋(术风), 风障收翼(物理)]
  // and queue [法术反制 (cancels 风暴回旋 BEFORE 疾风试探 leaks!), 火球] -> 疾风试探 leaks -> skips cancelled 风暴回旋 -> snatches 风障收翼!
  bSkip.enemies[0].intents = [attack('疾风试探', 5), attack('风暴回旋', 4, '风', 2), guard('风障收翼', 5)]
  assert(enqueue(bSkip, 'ts1')) // 法术反制 cancels 风暴回旋 (1st spell intent) -> then 疾风试探 (physical) leaks!
  assert(enqueue(bSkip, 'ts3')) // 火球 -> 风障收翼 must snatch ahead of 火球!
  const { beats: skipBeats } = assertForecastEqualsSettlement(bSkip, 'tempest-skip-cancelled')
  assert.deepEqual(
    skipBeats.map((x) => `${x.side}:${x.name}`),
    ['player:法术反制', 'enemy:疾风试探', 'enemy:风障收翼', 'player:火球'],
    'snatch must skip already-cancelled intent and snatch next unresolved intent',
  )

  // 3e. Fizzles cleanly when no next intent left + preserves ally order when paired
  const [tempestAlly] = encounter(windBiome, 1, eliteSite(14))
  const helper = enemy('石偶', 'golem', 50, [[attack('轻敲', 3), guard('防', 4)]])
  const bAlly = startBattle(book, { ...stats, thought: 4 }, 10, [tempestAlly, helper], 1, '风')
  assert(enqueue(bAlly, 'tp0')) // 火焰箭
  assert(enqueue(bAlly, 'tp1')) // 火球
  const { beats: allyBeats } = assertForecastEqualsSettlement(bAlly, 'tempest-ally-order')
  const allyNames = allyBeats.map((x) => `${x.actor}:${x.name}`)
  assert.equal(allyNames[0], '法师:火焰箭')
  assert.equal(allyNames[1], '风暴长姊:疾风试探')
  assert.equal(allyNames[2], '石偶:轻敲')
  assert.equal(allyNames[3], '风暴长姊:风暴回旋') // snatched ONLY tempest before 火球!
  assert.equal(allyNames[4], '法师:火球')
  assert.equal(allyNames[5], '风暴长姊:风障收翼')
  assert.equal(allyNames[6], '石偶:防')
}

// 4. Elite 3: ⚡ 电 · 超频线圈魔像 (破甲断电，磁暴反噬) + ALL counter-examples
{
  const makeCoilR2 = (level = 1) => {
    const [coil] = encounter(elecBiome, level, eliteSite(20 + level))
    const book = ['火球', '折射光束', '法术反制', '接地回路', '闪电箭', '电能涌动', '源魔弹'].map((n, i) => card(n, 'cl' + i))
    const b = startBattle(book, { ...stats, thought: 6, mana: 10 }, 10, [coil], level, '电')
    // R1 is odd: no insulation shield, no mag_storm
    assert.equal(b.enemies[0].block, 0, 'R1 odd round must not start with insulation block')
    assert(!b.enemies[0].intents.some((m) => m.trait === 'mag_storm'), 'R1 odd round must have no mag_storm')
    resolve(b)
    nextRound(b)
    assert.equal(b.round, 2)
    assert.equal(b.enemies[0].block, coilShieldAmount(level), `R2 even round must start with insulation shield ${coilShieldAmount(level)}`)
    assert.equal(b.enemies[0].status['绝缘盾'], 1)
    assert(b.enemies[0].intents.some((m) => m.trait === 'mag_storm'), 'R2 must have mag_storm')
    return b
  }

  // 4a. Breaking insulation shield (10 -> 0) with 火球 triggers backlash (-14 self dmg) & cancels mag_storm
  const bBreak = makeCoilR2(1)
  const hp0 = bBreak.enemies[0].hp
  assert(enqueue(bBreak, 'cl0')) // 火球 (12 dmg -> breaks 10 block, 2 HP dmg + 14 backlash = 16 HP lost)
  const { sim: simBreak, faces: facesBreak } = assertForecastEqualsSettlement(bBreak, 'coil-break-shield')
  assert.equal(simBreak.enemies[0].block, 0)
  assert.equal(facesBreak[0][1].cancelKind, 'backlash')
  assert.equal(simBreak.enemies[0].hp, hp0 - 2 - coilBacklashDamage(1), 'coil must take 2 overflow + 14 backlash')
  assert.equal(simBreak.enemies[0].status['本轮已反噬'], 1)

  // 4b. Counter-example: Pierce direct damage (折射光束) leaves insulation block > 0 -> NO backlash!
  const bPierce = makeCoilR2(1)
  const hpP = bPierce.enemies[0].hp
  assert(enqueue(bPierce, 'cl1')) // 折射光束 (pierce 12 dmg -> HP drops, block stays 10!)
  const { sim: simPierce, faces: facesPierce } = assertForecastEqualsSettlement(bPierce, 'coil-pierce-no-backlash')
  assert.equal(simPierce.enemies[0].block, 10, 'pierce leaves insulation block intact')
  assert.equal(simPierce.enemies[0].status['本轮已反噬'] ?? 0, 0, 'pierce without breaking block must NOT backlash')
  assert.equal(facesPierce[0][1].cancelKind, undefined, 'mag_storm still fires when insulation block untouched')
  assert.equal(simPierce.enemies[0].hp, hpP - 13)

  // 4c. Counter-example: Cancelling or delaying non-storm filler (杂散电弧) does NOT trigger backlash!
  const bFiller = makeCoilR2(1)
  assert(enqueue(bFiller, 'cl2')) // 法术反制 on Beat 1 cancels 杂散电弧 (NOT mag_storm!)
  const { sim: simFiller, faces: facesFiller } = assertForecastEqualsSettlement(bFiller, 'coil-cancel-filler-no-backlash')
  assert.equal(facesFiller[0][0].cancelKind, 'counter')
  assert.equal(facesFiller[0][1].cancelKind, undefined, 'cancelling non-storm filler must NOT trigger backlash')
  assert.equal(simFiller.enemies[0].status['本轮已反噬'] ?? 0, 0)

  // 4d. Countering mag_storm itself triggers backlash ONCE; breaking shield afterwards does NOT double-backlash!
  const bCounterStorm = makeCoilR2(1)
  bCounterStorm.enemies[0].intents.shift() // remove filler so mag_storm is intents[0]
  const hpCS = bCounterStorm.enemies[0].hp
  assert(enqueue(bCounterStorm, 'cl2')) // 法术反制 cancels mag_storm -> backlash ONCE (-14)
  assert(enqueue(bCounterStorm, 'cl0')) // 火球 breaks remaining 10 insulation block -> MUST NOT backlash a 2nd time!
  const { sim: simCS, faces: facesCS } = assertForecastEqualsSettlement(bCounterStorm, 'coil-counter-plus-break-once')
  assert.equal(facesCS[0][0].cancelKind, 'backlash')
  assert.equal(simCS.enemies[0].hp, hpCS - coilBacklashDamage(1) - 2, 'backlash must fire strictly ONCE')

  // 4e. Paralyze 99% vs 100% boundary on mag_storm
  const bPara99 = makeCoilR2(1)
  bPara99.enemies[0].intents.shift()
  bPara99.enemies[0].status['麻痹'] = 74
  assert(enqueue(bPara99, 'cl4')) // 闪电箭 (+25% -> 99% paralyze, 6 dmg < 10 block)
  const { sim: simP99, faces: facesP99 } = assertForecastEqualsSettlement(bPara99, 'coil-paralyze-99')
  assert.equal(simP99.enemies[0].status['本轮已反噬'] ?? 0, 0, '99% paralyze must NOT trigger backlash')
  assert.equal(facesP99[0][0].cancelKind, undefined)

  const bPara100 = makeCoilR2(1)
  bPara100.enemies[0].intents.shift()
  bPara100.enemies[0].status['麻痹'] = 75
  assert(enqueue(bPara100, 'cl4')) // 闪电箭 (+25% -> 100% -> delays mag_storm -> BACKLASH!)
  const { sim: simP100, faces: facesP100 } = assertForecastEqualsSettlement(bPara100, 'coil-paralyze-100')
  assert.equal(simP100.enemies[0].status['本轮已反噬'], 1, '100% paralyze on mag_storm must trigger backlash')
  assert.equal(facesP100[0][0].cancelKind, 'backlash')

  // 4f. Deferring mag_storm via 接地回路 triggers backlash AND clears deferred copy!
  const bDefer = makeCoilR2(1)
  bDefer.enemies[0].intents.shift()
  bDefer.enemies[0].status['麻痹'] = 30
  assert(enqueue(bDefer, 'cl3')) // 接地回路 defers mag_storm -> backlash & clears e.deferred!
  const { sim: simDefer, faces: facesDefer } = assertForecastEqualsSettlement(bDefer, 'coil-defer-clears-copy')
  assert.equal(simDefer.enemies[0].status['本轮已反噬'], 1)
  assert.equal(facesDefer[0][0].cancelKind, 'backlash')
  assert.equal(facesDefer[0][0].deferredToNextRound, false)
  assert.equal((simDefer.enemies[0].deferred ?? []).filter((m) => m.trait === 'mag_storm').length, 0, 'deferred mag_storm copy must be purged')
  nextRound(simDefer)
  assert(!simDefer.enemies[0].intents.some((m) => m.trait === 'mag_storm'), 'next round must not inherit purged mag_storm')

  // 4g. Calibrated insulation shield across L1/L2/L3 (10/15/20)
  assert.deepEqual([coilShieldAmount(1), coilShieldAmount(2), coilShieldAmount(3)], [10, 15, 20])
  assert.deepEqual([coilBacklashDamage(1), coilBacklashDamage(2), coilBacklashDamage(3)], [14, 20, 26])
}

// 5. Elite 4: ❄️ 冰 · 冰骸编织者 (冻末页，解冻迟一拍) + ALL counter-examples
{
  // 5a. Natural window wrap ④⑤① freezes ① by uid!
  const [weaver] = encounter(iceBiome, 1, eliteSite(30))
  const book5 = ['魔力护盾', '火焰箭', '寒冰锥', '斥力壁垒', '源魔弹'].map((n, i) => card(n, 'wv' + i))
  const bW = startBattle(book5, { ...stats, thought: 3, mana: 6 }, 10, [weaver], 1, '冰')
  // Round 1 window: ①②③ -> natural last page is ③ (wv2 寒冰锥)
  assert.equal(bW.frozenPageUid, 'wv2', 'R1 natural window ①②③ must freeze ③ (wv2)')
  assert.equal(costOf(bW, bW.book[2]), bW.book[2].cost + 1, 'frozen page costs +1 mana')
  assert.equal(battleHand(bW).find((c) => c.uid === 'wv2')?.frozen, true)
  // Advance to Round 2 -> pointer = 3 -> natural window ④⑤① -> must freeze ① (wv0)!
  resolve(bW)
  nextRound(bW)
  assert.equal(bW.pointer, 3)
  assert.equal(bW.frozenPageUid, 'wv0', 'R2 wrap window ④⑤① must freeze ① (wv0) by uid, NOT rightmost slot')
  // Unthawed check: no permanent power stacking!
  assert.equal(bW.enemies[0].power, 0, 'unthawed frozen page must NEVER permanently stack power')

  // 5b. Unthawed empowers attack (+4 on L1); thawing by playing (+1 cost) or heating delays next move 1 beat & drops empowerment!
  const [wEmp] = encounter(iceBiome, 1, eliteSite(31))
  const bEmp = startBattle(['魔力护盾', '火焰箭', '寒冰锥', '源魔弹'].map((n, i) => card(n, 'we' + i)), stats, 10, [wEmp], 1, '冰')
  assert.equal(bEmp.frozenPageUid, 'we2') // 寒冰锥 (base cost 1 -> frozen cost 2)
  // Without thawing (queue 魔力护盾): 寒骨飞矛 is empowered (6 + 4 = 10)
  assert(enqueue(bEmp, 'we0'))
  const { faces: empFaces } = assertForecastEqualsSettlement(bEmp, 'weaver-unthawed-empowered')
  assert.equal(empFaces[0][0].effectiveValue, 10, 'unthawed 寒骨飞矛 must be empowered (+4 -> 10)')
  undo(bEmp)

  // Thaw by paying +1 on frozen page (寒冰锥 cost 2): delays 寒骨飞矛 1 beat & removes +4 empowerment (back to 6)
  assert(enqueue(bEmp, 'we2')) // pays 2 mana (1 + 1)
  assert.equal(bEmp.mana, 4)
  // Mid-round heating AFTER already paying +1 on frozen page MUST NOT refund already-paid mana!
  assert(enqueue(bEmp, 'we1')) // 火焰箭 (cost 0)
  assert.equal(bEmp.mana, 4, 'mid-round heating after frozen cast must NOT refund already-paid +1 mana')
  const { beats: thawBeats, faces: thawFaces } = assertForecastEqualsSettlement(bEmp, 'weaver-thaw-by-cast')
  assert.equal(thawFaces[0][0].effectiveValue, 6, 'thawed 寒骨飞矛 loses empowerment (back to 6)')
  assert(thawFaces[0][0].delayedFromGroups?.includes(1), 'thaw must delay weaver next intent by 1 beat')
  assert.equal(thawBeats[0].name, '寒冰锥')
  assert.equal(thawBeats[1].name, '火焰箭') // weaver delayed past Beat 1!
  assert.equal(thawBeats[2].name, '寒骨飞矛')

  // 5c. reorderQueue parity: swapping [寒冰锥(2), 火焰箭(0)] -> [火焰箭(0), 寒冰锥(1)] saves 1 mana; swapping back costs +1!
  assert.equal(reorderQueue(bEmp, 1, 0), undefined)
  assert.equal(bEmp.queue[0].uid, 'we1')
  assert.equal(bEmp.queue[0].cost, 0)
  assert.equal(bEmp.queue[1].uid, 'we2')
  assert.equal(bEmp.queue[1].cost, 1, 'after reorder with heating first, frozen page is thawed and costs base 1')
  assert.equal(bEmp.mana, 5, 'reorder refunds the 1 mana surcharge cleanly')
  assertForecastEqualsSettlement(bEmp, 'weaver-reorder-heat-first')
  assert.equal(reorderQueue(bEmp, 1, 0), undefined)
  assert.equal(bEmp.queue[0].cost, 2, 'reordering frozen page back to front re-applies +1 cost')
  assert.equal(bEmp.mana, 4)

  // 5d. Frozen【咒】cast twice: 1st cast pays freeze +1, 2nd cast does NOT pay freeze +1 again (only normal repeat +1)!
  const [wSpell] = encounter(iceBiome, 1, eliteSite(32))
  const bSp = startBattle(['魔力护盾', '寒冰锥', '源魔弹'].map((n, i) => card(n, 'ws' + i)), { ...stats, thought: 3, mana: 6 }, 10, [wSpell], 1, '冰')
  // Wait: 3 cards -> width = 2 (ws0, ws1); make 4 cards with 源魔弹 at index 2 (last in 3-card window!)
  const bSp4 = startBattle(['魔力护盾', '寒冰锥', '源魔弹', '火焰箭'].map((n, i) => card(n, 'ws' + i)), { ...stats, thought: 3, mana: 6 }, 10, [wSpell], 1, '冰')
  assert.equal(bSp4.frozenPageUid, 'ws2') // 源魔弹 (0-cost 咒 -> frozen cost = 1!)
  assert.equal(costOf(bSp4, bSp4.book[2]), 1)
  assert(enqueue(bSp4, 'ws2')) // 1st cast pays 1 (0 base + 1 freeze), thaws page
  assert.equal(isFrozenPageLocked(bSp4), false)
  assert.equal(costOf(bSp4, bSp4.book[2]), 1, '2nd cast pays only repeat +1 (not repeat +1 AND freeze +1)')

  // 5e. Protections: 1-card book, anchored page, sleeping page, no-brick sole legal move, and 借一页 uid integrity
  const [wOne] = encounter(iceBiome, 1, eliteSite(33))
  const bOne = startBattle([card('源魔弹', 'solo0')], stats, 10, [wOne], 1, '冰')
  assert.equal(bOne.frozenPageUid, undefined, '1-card book must never be frozen')

  const [wAnc] = encounter(iceBiome, 1, eliteSite(34))
  const bAnc = startBattle(['魔力护盾', '寒冰锥', '凝滞锚点', '火焰箭'].map((n, i) => card(n, 'wa' + i)), stats, 10, [wAnc], 1, '冰')
  bAnc.nextAnchors = ['wa0'] // R2 window is ④①② -> natural last is wa1, test anchoring wa1!
  bAnc.nextAnchors = ['wa1']
  resolve(bAnc)
  nextRound(bAnc)
  assert.notEqual(bAnc.frozenPageUid, 'wa1', 'anchored page must NOT be frozen')

  const [wBrick] = encounter(iceBiome, 1, eliteSite(35))
  // Hand has [火球(cost 2), 燃烬仪式(cost 4), 寒冰锥(cost 1)], mana = 1 -> 寒冰锥 is ONLY playable card -> must NOT freeze 寒冰锥!
  const bBrick = startBattle(['火球', '燃烬仪式', '寒冰锥', '魔力护盾'].map((n, i) => card(n, 'wb' + i)), { ...stats, mana: 1 }, 10, [wBrick], 1, '冰')
  assert.notEqual(bBrick.frozenPageUid, 'wb2', 'must not freeze sole legal affordable card')
  assert(battleHand(bBrick).some((c) => !c.disabled), 'at least one legal card must remain playable')

  // 借一页 interaction: frozen natural last page blocked from swap; when non-last page is frozen, borrow swap keeps uid exact
  const [wBor] = encounter(iceBiome, 1, eliteSite(36))
  const bBor = startBattle(['魔力护盾', '火焰箭', '寒冰锥', '火球'].map((n, i) => card(n, 'wbo' + i)), stats, 10, [wBor], 1, '冰')
  bBor.borrowLimit = 1
  assert.equal(bBor.frozenPageUid, 'wbo2')
  const infoBlocked = borrowSwapInfo(bBor)!
  assert.equal(infoBlocked.available, false, 'borrow must refuse swapping frozen natural last page')
  assert(infoBlocked.disabled?.includes('已冻结'))
  // When 火域拓本 thaws wbo2, borrowSwapInfo immediately unlocks wbo2; cancelling rubbing revokes tentative borrow cleanly!
  bBor.rubbingElement = '火'
  bBor.rubbingCharges = 2
  assert(toggleRealmRubbing(bBor))
  assert.equal(isFrozenPageLocked(bBor), false, '火域拓本 heating thaws frozen page in planning cost')
  assert.equal(borrowSwapInfo(bBor)?.available, true, 'borrowSwapInfo must unlock after 火域拓本 thaws frozen page')
  assert(toggleBorrowPage(bBor), 'can borrow unlocked last page while 火域拓本 is active')
  assert(bBor.borrowActive, 'borrowActive set')
  assert(toggleRealmRubbing(bBor), 'turning off 火域拓本 re-freezes wbo2 and auto-clears tentative borrow')
  assert.equal(bBor.borrowActive, undefined, 'frozen page cannot be smuggled out by toggling rubbing off')
  assert.equal(borrowSwapInfo(bBor)?.available, false, 'borrowSwapInfo locks again once rubbing is off')
  // Pin freeze to wbo1 instead of last page wbo2 and swap wbo2 <-> wbo3 via borrow -> wbo1 stays frozen, wbo3 is NOT frozen!
  delete bBor.mods['frozenPagewbo2']
  bBor.frozenPageUid = 'wbo1'
  bBor.mods['frozenPagewbo1'] = 1
  assert(toggleBorrowPage(bBor))
  assert.equal(bBor.frozenPageUid, 'wbo1')
  assert.equal(battleHand(bBor).find((c) => c.uid === 'wbo1')?.frozen, true)
  assert.equal(battleHand(bBor).find((c) => c.uid === 'wbo3')?.frozen, undefined, 'borrowed-in card must not inherit freeze')

  // 5f. P2-2: 寒骨飞矛 live frostEmpoweredActive tooltip flips from 未解冻强化 -> 已解冻 cleanly!
  const [wTip] = encounter(iceBiome, 1, eliteSite(37))
  const bTip = startBattle(['魔力护盾', '火焰箭', '寒冰锥', '源魔弹'].map((n, i) => card(n, 'wt' + i)), stats, 10, [wTip], 1, '冰')
  const htmlLocked = sequence(makeBattleViewStub(bTip))
  assert(htmlLocked.includes('未解冻强化'), 'unthawed 寒骨飞矛 must show 未解冻强化')
  assert(enqueue(bTip, 'wt1')) // 火焰箭 thaws frozen page
  const htmlThawed = sequence(makeBattleViewStub(bTip))
  assert(!htmlThawed.includes('未解冻强化'), 'thawed 寒骨飞矛 must NOT show stale 未解冻强化')
  assert(htmlThawed.includes('已解冻'), 'thawed 寒骨飞矛 must show live 已解冻 state')
}

// 6. All 12 Regular Monsters (Force / Wind / Electric / Ice)
{
  // 6.1 铁拳斗奴: +4 while unharmed, full enemy block keeps +4 (plus Force realm +1 power -> 11), HP loss breaks +4 (-> 7)
  const brawler = enemy('铁拳斗奴', 'golem', 40, [[attack('直拳', 6)]])
  brawler.formal = true
  brawler.block = 6
  const bBr = startBattle(['火焰箭', '火球', '源魔弹'].map((n, i) => card(n, 'brw' + i)), stats, 10, [brawler], 1, '力')
  assert(enqueue(bBr, 'brw0')) // 4 dmg absorbed by 6 block -> 0 HP loss -> 6 + 4(未失血) + 1(力域格挡反击) = 11!
  const { faces: fBr1 } = assertForecastEqualsSettlement(bBr, 'brawler-block-keeps-bonus')
  assert.equal(fBr1[0][0].effectiveValue, 11, 'absorbed by block (0 HP loss) keeps +4 bonus')
  undo(bBr)
  assert(enqueue(bBr, 'brw1')) // Beat 1 火球 breaks 6 block & deals HP loss BEFORE 直拳 -> +4 broken -> 6!
  const { faces: fBr2 } = assertForecastEqualsSettlement(bBr, 'brawler-hp-loss-breaks-bonus')
  assert.equal(fBr2[0][0].effectiveValue, 6, 'HP loss breaks +4 bonus')

  // 6.2 破城槌兵: 2x block shred with odd rounding (6 vs 5 -> 0 blk, 3 dmg; 6 vs 4 -> 4 dmg; 6 vs 11 -> 0 dmg; 6 vs 14 -> 2 blk, 0 dmg)
  const testRam = (playerBlock: number, expRemainBlock: number, expShieldLost: number) => {
    const ram = enemy('破城槌兵', 'golem', 40, [[{ ...attack('破城猛撞', 6), trait: 'ram_shred' }]])
    ram.formal = true
    const bR = startBattle([card('源魔弹', 'rm0')], stats, 10, [ram], 1, '力')
    bR.block = playerBlock
    const { sim } = assertForecastEqualsSettlement(bR, `ram-block-${playerBlock}`)
    assert.equal(sim.block, expRemainBlock, `ram block=${playerBlock}: remain block`)
    assert.equal(22 - sim.shield, expShieldLost, `ram block=${playerBlock}: shield lost`)
  }
  testRam(5, 0, 3)  // 6 vs 5 -> 5 block eaten, ceil(5/2)=3 blocked, 3 remaining!
  testRam(4, 0, 4)  // 6 vs 4 -> 4 block eaten, ceil(4/2)=2 blocked, 4 remaining
  testRam(11, 0, 0) // 6 vs 11 -> 11 block eaten, ceil(11/2)=6 blocked, 0 remaining
  testRam(14, 2, 0) // 6 vs 14 -> 12 block eaten, 2 block left, 0 remaining
  testRam(0, 0, 6)  // 6 vs 0 -> 6 original dmg

  // 6.3 战鼓激励者: on death reclaims ONLY power it granted (preserves other power sources!), works for both direct kill and DoT kill
  const drummer = enemy('战鼓激励者', 'wisp', 10, [[{ name: '战吼', kind: 'charge', value: 1, tier: '物理', ally: true, trait: 'drum_rally' }]])
  const mate = enemy('铁拳斗奴', 'golem', 50, [[attack('直拳', 6)]])
  drummer.formal = mate.formal = true
  mate.power = 2 // 2 power from another source
  const bDr = startBattle(['火球', '火焰箭', '源魔弹'].map((n, i) => card(n, 'dr' + i)), stats, 10, [drummer, mate], 1, '力')
  resolve(bDr) // drummer buffs mate +1 -> mate.power = 3 (鼓舞力量 = 1)
  assert.equal(bDr.enemies[1].power, 3)
  assert.equal(bDr.enemies[1].status['鼓舞力量'], 1)
  nextRound(bDr)
  bDr.target = 0
  assert(enqueue(bDr, 'dr0')) // 火球 kills drummer
  const { sim: simDr } = assertForecastEqualsSettlement(bDr, 'drummer-reclaim-own-only')
  assert.equal(simDr.enemies[1].power, 2, 'killing drummer must reclaim ONLY its +1 grant, keeping the other +2 power')
  assert.equal(simDr.enemies[1].status['鼓舞力量'], 0)

  // 6.4 疾风隼妖: R1 Beat 1 preemptive only (quick card keeps priority; R2+ normal order)
  const hawk = enemy('疾风隼妖', 'beast', 30, [[attack('羽刃', 3, undefined, 2), guard('乘风', 4)], [attack('顺风掠击', 7)]])
  hawk.formal = true
  const bHk = startBattle(['火焰箭', '光矢', '源魔弹'].map((n, i) => card(n, 'hk' + i)), stats, 10, [hawk], 1, '风')
  assert(enqueue(bHk, 'hk0')) // normal 火焰箭 -> 羽刃 acts BEFORE 火焰箭!
  const { beats: hkBeats1, faces: hkFaces1 } = assertForecastEqualsSettlement(bHk, 'hawk-r1-preempt')
  assert.deepEqual(hkBeats1.map((x) => `${x.side}:${x.name}`), ['enemy:羽刃', 'player:火焰箭', 'enemy:乘风'])
  assert.equal(hkFaces1[0][0].preemptive, true)
  // Quick card 光矢 acts BEFORE 疾风隼妖!
  undo(bHk)
  assert(enqueue(bHk, 'hk1')) // 光矢 (quick)
  assert(enqueue(bHk, 'hk0')) // 火焰箭 (normal)
  const { beats: hkBeatsQ } = assertForecastEqualsSettlement(bHk, 'hawk-r1-quick-beats-preempt')
  assert.deepEqual(hkBeatsQ.map((x) => `${x.side}:${x.name}`), ['player:光矢', 'enemy:羽刃', 'player:火焰箭', 'enemy:乘风'])
  // R2: NO preemptive!
  resolve(bHk)
  nextRound(bHk)
  assert(enqueue(bHk, 'hk0'))
  const { beats: hkBeats2 } = assertForecastEqualsSettlement(bHk, 'hawk-r2-normal')
  assert.deepEqual(hkBeats2.map((x) => `${x.side}:${x.name}`), ['player:火焰箭', 'enemy:顺风掠击'])

  // 6.5 气旋行者: 4th manual card inserts 追风轻击 right after 4th card; derived/law cards don't count; max 1/round
  const cyc = enemy('气旋行者', 'wisp', 50, [[guard('风幕', 4)]])
  cyc.formal = true
  const cyBook = ['源魔弹', '疾风骤雨', '火焰箭', '火域界页', '魔力护盾'].map((n, i) => card(n, 'cy' + i))
  cyBook[3].charges = 2
  const bCyc = startBattle(
    cyBook,
    { ...stats, thought: 4, mana: 10 },
    10,
    [cyc],
    1,
    '风',
  )
  // 1 law card + 3 manual cards (including 疾风骤雨 spawning derived 微风刃!) -> MUST NOT trigger!
  assert(enqueue(bCyc, 'cy3')) // 火域界页 (law -> doesn't count!)
  assert(enqueue(bCyc, 'cy1')) // 1st manual: 疾风骤雨
  assert(enqueue(bCyc, 'cy0')) // 2nd manual: 源魔弹 (spawns derived 微风刃 -> doesn't count!)
  assert(enqueue(bCyc, 'cy2')) // 3rd manual: 火焰箭 (spawns derived 微风刃 -> doesn't count!)
  const { beats: cyc3Beats } = assertForecastEqualsSettlement(bCyc, 'cyclone-3-manual-no-trigger')
  assert(!cyc3Beats.some((x) => x.bonusStrike), 'law + derived cards must NOT count toward 4th manual card')
  // Add 4th manual card + 5th manual card -> triggers ONCE right after 4th manual card!
  assert(enqueue(bCyc, 'cy0')) // 4th manual: 源魔弹
  assert(enqueue(bCyc, 'cy0')) // 5th manual: 源魔弹
  const { beats: cyc5Beats } = assertForecastEqualsSettlement(bCyc, 'cyclone-4th-manual-trigger')
  const bonusBeats = cyc5Beats.filter((x) => x.bonusStrike)
  assert.equal(bonusBeats.length, 1, '追风轻击 must trigger strictly ONCE on 4th manual card')
  assert.equal(bonusBeats[0].name, '追风轻击')
  assert.equal(bonusBeats[0].actualValue, cycloneBonusDamage(1))
  const cycHtml = sequence(makeBattleViewStub(bCyc))
  assert(cycHtml.includes('追风轻击') && cycHtml.includes('cl-speed-tag bonus'), 'sequence() must show 追风轻击 card')
  assert(cycHtml.includes('受者：你'), 'normal 追风轻击 must state 受者：你')

  // 6.5b. P1-1: 气旋行者 killed by 内伤 before 追风轻击 -> MUST NOT emit bonusStrike or render live 0-dmg bonus red card!
  const cycDead = enemy('气旋行者', 'wisp', 15, [[guard('风幕', 5)]])
  cycDead.formal = true
  cycDead.status['内伤'] = 10
  const bCycDead = startBattle(
    ['光矢', '源魔弹', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'cdx' + i)),
    { ...stats, thought: 4, mana: 8 },
    10,
    [cycDead],
    1,
    '风',
  )
  assert(enqueue(bCycDead, 'cdx0'))
  assert(enqueue(bCycDead, 'cdx1'))
  assert(enqueue(bCycDead, 'cdx2'))
  assert(enqueue(bCycDead, 'cdx3'))
  const { sim: simCycDead, beats: beatsCycDead } = assertForecastEqualsSettlement(bCycDead, 'cyclone-died-before-bonus')
  assert.equal(simCycDead.enemies[0].hp, 0)
  assert(!beatsCycDead.some((x) => x.bonusStrike), 'dead cyclone must NOT record bonusStrike beat')
  assert(!sequence(makeBattleViewStub(bCycDead)).includes('data-e="0-bonus"'), 'dead cyclone must NOT render bonus red card')

  // 6.5c. P1-2: 追风轻击 reflected by 折射光幕 & redirected to ally by 移花接木 + 爆燃飓风 temp delta!
  const cycRefl = enemy('气旋行者', 'wisp', 30, [[guard('风幕', 5)]])
  cycRefl.formal = true
  const bCycRefl = startBattle(
    ['光矢', '折射光幕', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'crf' + i)),
    { ...stats, thought: 4, mana: 9 },
    10,
    [cycRefl],
    1,
    '风',
  )
  assert(enqueue(bCycRefl, 'crf0'))
  assert(enqueue(bCycRefl, 'crf2'))
  assert(enqueue(bCycRefl, 'crf3'))
  assert(enqueue(bCycRefl, 'crf1')) // 4th card: 折射光幕 -> 追风轻击 reflects back to self!
  assertForecastEqualsSettlement(bCycRefl, 'cyclone-bonus-reflected')
  const reflHtml = sequence(makeBattleViewStub(bCycRefl))
  assert(reflHtml.includes('折射反弹至气旋行者自身，预计自伤 4'), 'reflected 追风轻击 must report self-damage')

  const cycRedir = enemy('气旋行者', 'wisp', 35, [[guard('风幕', 5)]])
  const cycAlly = enemy('破城槌兵', 'golem', 35, [[guard('架盾', 5)]])
  cycRedir.formal = cycAlly.formal = true
  const bCycRedir = startBattle(
    ['光矢', '爆燃飓风', '移花接木', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'crd' + i)),
    { ...stats, thought: 4, mana: 10 },
    10,
    [cycRedir, cycAlly],
    1,
    '风',
  )
  bCycRedir.target = 0
  bCycRedir.mods.other = 1
  assert(enqueue(bCycRedir, 'crd0')) // 1st: 光矢
  assert(enqueue(bCycRedir, 'crd1')) // 2nd: 爆燃飓风 (wind attack heats +1!)
  assert(enqueue(bCycRedir, 'crd3')) // 3rd: 魔力护盾
  assert(enqueue(bCycRedir, 'crd2')) // 4th: 移花接木 -> redirects 追风轻击 to ② 破城槌兵!
  assertForecastEqualsSettlement(bCycRedir, 'cyclone-bonus-redirected-storm')
  const redirHtml = sequence(makeBattleViewStub(bCycRedir))
  assert(redirHtml.includes('data-recipient="1"') && redirHtml.includes('cl-upair'), 'redirected multi-enemy 追风轻击 must render ①→② pair badge')
  assert(redirHtml.includes('偏折至② 破城槌兵，预计伤害 4'), 'redirected 追风轻击 must state recipient & damage')
  assert(redirHtml.includes('升温 +1'), '追风轻击 under 爆燃飓风 must report actualTempDelta +1')

  // 6.6 云翼射手: front-row immunity to single-target direct dmg, AoE/DoT hits, immediate same-beat lift on front-row death, no double-shooter mutual protection!
  const front = enemy('疾风隼妖', 'beast', 10, [[guard('乘风', 2)]])
  const shooter = enemy('云翼射手', 'beast', 30, [[attack('穿风箭', 7)]])
  front.formal = shooter.formal = true
  const bSh = startBattle(['火焰箭', '燃烬仪式', '火球', '光矢', '魔力护盾'].map((n, i) => card(n, 'sh' + i)), { ...stats, thought: 4, mana: 8 }, 10, [front, shooter], 1, '风')
  assert.equal(isShooterProtected(bSh, bSh.enemies[1]), true)
  bSh.target = 1
  assert(enqueue(bSh, 'sh0')) // single-target 火焰箭 aimed at 云翼射手 -> IMMUNE (0 dmg)!
  const { sim: simShImm, beats: shImmBeats } = assertForecastEqualsSettlement(bSh, 'shooter-immune-single')
  assert.equal(simShImm.enemies[1].hp, 30, 'single-target direct hit must deal 0 while front-row alive')
  assert.equal(shImmBeats.find((x) => x.side === 'player')?.immuneBlocked, true)
  undo(bSh)
  // AoE (燃烬仪式) hits 云翼射手 even with front-row alive!
  assert(enqueue(bSh, 'sh1'))
  const { sim: simShAoe } = assertForecastEqualsSettlement(bSh, 'shooter-aoe-hits')
  assert(simShAoe.enemies[1].hp < 30, 'AoE must hit 云翼射手 despite front-row')
  undo(bSh)
  // Same-beat lift: quick 光矢 kills front-row (hp 2) and single-target 火焰箭 hits 云翼射手 in the SAME group!
  bSh.target = 0
  bSh.enemies[0].hp = 2
  assert(enqueue(bSh, 'sh3')) // 光矢 (quick) kills front-row (2 hp) BEFORE 疾风隼妖 can even act!
  bSh.target = 1
  assert(enqueue(bSh, 'sh0')) // single-target 火焰箭 aimed at 云翼射手 in the SAME group -> hits for 4!
  const { sim: simShLift } = assertForecastEqualsSettlement(bSh, 'shooter-same-beat-lift')
  assert.equal(simShLift.enemies[0].hp, 0)
  assert.equal(simShLift.enemies[1].hp, 26, 'immunity lifts immediately on front-row death in the same beat')
  // Forbid double 云翼射手 mutual protection!
  const s1 = enemy('云翼射手', 'beast', 30, [[attack('穿风箭', 7)]])
  const s2 = enemy('云翼射手', 'beast', 30, [[attack('穿风箭', 7)]])
  s1.formal = s2.formal = true
  const bDbl = startBattle([card('火焰箭', 'ds0')], stats, 10, [s1, s2], 1, '风')
  assert.equal(isShooterProtected(bDbl, bDbl.enemies[0]), false, 'double shooters must NEVER protect each other')
  assert.equal(isShooterProtected(bDbl, bDbl.enemies[1]), false)

  // 6.7 电弧飞蛾: debt ONLY when attack penetrates block (hits shield/HP)
  const makeMoth = () => {
    const m = enemy('电弧飞蛾', 'wisp', 24, [[{ ...attack('静电蜇击', 4, '电'), trait: 'hit_debt' }]])
    m.formal = true
    return m
  }
  // Penetrates block -> next round -1 mana
  const bMHit = startBattle([card('源魔弹', 'mh0')], stats, 10, [makeMoth()], 1, '电')
  const { sim: simMHit } = assertForecastEqualsSettlement(bMHit, 'moth-hit-debt')
  assert.equal(simMHit.mods.pending, 1)
  nextRound(simMHit)
  assert.equal(simMHit.maxMana, stats.mana - 1, 'hit past block locks 1 mana next round')
  // Full block -> 0 mana debt
  const bMBlk = startBattle([card('斥力壁垒', 'mb0')], stats, 10, [makeMoth()], 1, '电')
  assert(enqueue(bMBlk, 'mb0'))
  const { sim: simMBlk } = assertForecastEqualsSettlement(bMBlk, 'moth-full-block-no-debt')
  assert.equal(simMBlk.mods.pending ?? 0, 0, 'full block prevents moth mana debt')
  // Countered -> 0 mana debt
  const bMCnt = startBattle([card('法术反制', 'mc0')], stats, 10, [makeMoth()], 1, '电')
  assert(enqueue(bMCnt, 'mc0'))
  const { sim: simMCnt } = assertForecastEqualsSettlement(bMCnt, 'moth-counter-no-debt')
  assert.equal(simMCnt.mods.pending ?? 0, 0, 'counter prevents moth mana debt')

  // 6.8 铜缆哨兵: cumulative actual HP damage interrupts 铜拳重击 + live badge progress
  const cable = enemy('铜缆哨兵', 'golem', 50, [[{ name: '缠绕蓄电', kind: 'charge', value: 1, element: '电', tier: '术' }, attack('铜拳重击', 9)]])
  cable.formal = true
  const bCb = startBattle(['火焰箭', '火球', '源魔弹', '魔力护盾'].map((n, i) => card(n, 'cb' + i)), stats, 10, [cable], 1, '电')
  // Beat 1 源魔弹 (before 缠绕蓄电) -> Beat 2 火焰箭 (4 dmg < 8) -> NOT interrupted!
  assert(enqueue(bCb, 'cb2'))
  assert(enqueue(bCb, 'cb0'))
  const { faces: fCbNo } = assertForecastEqualsSettlement(bCb, 'cable-under-threshold')
  assert.equal(fCbNo[0][1].cancelKind, undefined)
  // Beat 2 火球 (12 dmg >= 8 after 缠绕蓄电) -> INTERRUPTED!
  undo(bCb)
  assert(enqueue(bCb, 'cb1'))
  const { faces: fCbYes } = assertForecastEqualsSettlement(bCb, 'cable-interrupted')
  assert.equal(fCbYes[0][1].cancelKind, 'interrupted')
  // Verify live progress badge
  cable.status['蓄电'] = 1
  cable.status['蓄电伤害'] = 4
  assert(enemyBadges(cable, bCb).some((x) => x.label === '蓄电 4/8'), 'cable badge must show live 蓄电 4/8')

  // 6.9 磁暴导体: absorbs ally paralyze into 导电蓄能 (0 paralyze on ally), shuts down at 100%, solo self-charges +50%
  const allyM = enemy('铜缆哨兵', 'golem', 50, [[attack('放电', 6, '电')]])
  const cond = enemy('磁暴导体', 'wisp', 40, [[{ name: '磁场同步', kind: 'charge', value: 1, element: '电', tier: '术', ally: true, trait: 'solo_charge' }, attack('雷球', 6, '电')]])
  allyM.formal = cond.formal = true
  const bCd = startBattle(['闪电箭', '高压雷暴', '源魔弹'].map((n, i) => card(n, 'cd' + i)), { ...stats, mana: 10 }, 10, [allyM, cond], 1, '电')
  bCd.target = 0
  assert(enqueue(bCd, 'cd0')) // 闪电箭 (6 dmg + 25% paralyze) aimed at ally -> ally takes damage, conductor absorbs 25% paralyze!
  const { sim: simCd1 } = assertForecastEqualsSettlement(bCd, 'conductor-absorb-ally-paralyze')
  assert.equal(simCd1.enemies[0].status['麻痹'] ?? 0, 0, 'ally receives 0 paralyze while conductor active')
  assert(simCd1.enemies[0].hp < 50, 'conductor must NOT absorb damage')
  assert.equal(simCd1.enemies[1].status['导电蓄能'], 25)
  // Hit 100% -> shuts down & cancels next intent!
  assert(enqueue(bCd, 'cd1')) // 高压雷暴 (+60% on ally + +60% on conductor -> >=100% -> shutdown!)
  const { sim: simCd2, faces: fCd2 } = assertForecastEqualsSettlement(bCd, 'conductor-100-shutdown')
  assert.equal(simCd2.enemies[1].status['已停机'], 1)
  assert.equal(fCd2[1][1].cancelKind, 'shutdown', 'conductor 100% charge must cancel its next intent with shutdown')
  // Solo self-charge: 50% -> 100% -> shutdown!
  const soloCond = enemy('磁暴导体', 'wisp', 40, [[{ name: '磁场同步', kind: 'charge', value: 1, element: '电', tier: '术', ally: true, trait: 'solo_charge' }, attack('雷球', 6, '电')]])
  soloCond.formal = true
  soloCond.status['导电蓄能'] = 50
  const bSoloCd = startBattle([card('源魔弹', 'sc0')], stats, 10, [soloCond], 1, '电')
  const { sim: simSoloCd, faces: fSoloCd } = assertForecastEqualsSettlement(bSoloCd, 'conductor-solo-self-charge')
  assert.equal(simSoloCd.enemies[0].status['已停机'], 1, 'solo conductor self-charges +50% -> 100% shutdown')
  assert.equal(fSoloCd[0][1].cancelKind, 'shutdown', 'solo shutdown cancels follow-up 雷球')

  // 6.10 霜晶幼灵: at temp <= -2, first move grants extra block to lowest-HP-ratio living ally (or self solo)
  const frostling = enemy('霜晶幼灵', 'wisp', 30, [[attack('寒针', 5, '冰'), guard('霜雾护友', 4)]])
  const lowAlly = enemy('裂冰猎手', 'beast', 40, [[attack('滑冰轻斩', 6, '冰')]])
  lowAlly.hp = 10 // 25% HP ratio -> lowest!
  frostling.formal = lowAlly.formal = true
  const bFr = startBattle([card('源魔弹', 'fr0')], stats, 10, [frostling, lowAlly], 1, '冰')
  bFr.temperature = -1 // NOT <= -2 -> no frost cover!
  const { sim: simFrWarm, faces: fFrWarm } = assertForecastEqualsSettlement(bFr, 'frostling-warm-no-cover')
  assert.equal(simFrWarm.enemies[1].block, 0)
  assert.equal(fFrWarm[0][0].frostCoverBlock, undefined)
  bFr.temperature = -2 // <= -2 -> first move covers lowAlly +4!
  const { sim: simFrCold, faces: fFrCold } = assertForecastEqualsSettlement(bFr, 'frostling-cold-cover')
  assert.equal(simFrCold.enemies[1].block, frostlingCoverBlock(1), 'frostling must grant extra block to lowest-HP-ratio ally')
  assert.equal(fFrCold[0][0].frostCoverIndex, 1)
  assert.equal(fFrCold[0][0].frostCoverBlock, frostlingCoverBlock(1))
  assert.equal(fFrCold[0][1].frostCoverBlock, undefined, 'only first move of round grants frost cover')

  // 6.11 冻土重盾兵: retains half block across rounds; fire melts block BEFORE damage (direct & splash)
  const iceGuard = enemy('冻土重盾兵', 'golem', 50, [[guard('举冰壁', 9)]])
  iceGuard.formal = true
  const bIg = startBattle(['火焰箭', '火球', '源魔弹'].map((n, i) => card(n, 'ig' + i)), stats, 10, [iceGuard], 1, '冰')
  resolve(bIg) // gains 9 block
  assert.equal(bIg.enemies[0].block, 9)
  nextRound(bIg)
  assert.equal(bIg.enemies[0].block, 4, '冻土重盾兵 retains floor(9/2) = 4 block across rounds')
  assert(enqueue(bIg, 'ig0')) // 火焰箭 (4 fire dmg): melts 4 block to 0 FIRST, then deals full 4 HP dmg!
  const { sim: simIg, beats: igBeats } = assertForecastEqualsSettlement(bIg, 'iceguard-fire-melts-first')
  assert.equal(igBeats[0].after!.enemies[0].block, 0, 'fire beat melts 4 block to 0 immediately')
  assert.equal(simIg.enemies[0].hp, 50 - 4, 'fire melts block to 0 BEFORE dealing full 4 damage')

  // 6.12 裂冰猎手: dynamic at-swing block===0 -> +3 per hit; Ice attack shows actualTempDelta === -1
  const hunter = enemy('裂冰猎手', 'beast', 35, [[attack('滑冰轻斩', 6, '冰')]])
  hunter.formal = true
  const bHu = startBattle(['斥力壁垒', '火焰箭', '源魔弹'].map((n, i) => card(n, 'hu' + i)), stats, 10, [hunter], 1, '冰')
  const { faces: fHu0 } = assertForecastEqualsSettlement(bHu, 'hunter-zero-block')
  assert.equal(fHu0[0][0].effectiveValue, 9, '0 block at swing -> 6 + 3 = 9')
  assert.equal(fHu0[0][0].actualTempDelta, -1, 'Ice attack records -1 temp delta')
  assert(enqueue(bHu, 'hu0')) // 斥力壁垒 -> has block -> back to 6!
  const { faces: fHuBlk } = assertForecastEqualsSettlement(bHu, 'hunter-with-block')
  assert.equal(fHuBlk[0][0].effectiveValue, 6, 'having block at swing drops +3 bonus back to 6')
  undo(bHu)
  const { faces: fHuUndo } = assertForecastEqualsSettlement(bHu, 'hunter-undo-block')
  assert.equal(fHuUndo[0][0].effectiveValue, 9, 'undoing block restores +3 bonus immediately')
}

// 7. 300-Seed Force / Wind / Electric / Ice Forecast === Settlement Zero-Deviation Regression
{
  const targetBiomes = [forceBiome, windBiome, elecBiome, iceBiome]
  const poolCards = ['斥力壁垒', '火焰箭', '光矢', '火球', '寒冰锥', '闪电箭', '法术反制', '源魔弹', '接地回路', '折射光束']
  let checkedRounds = 0
  for (let seed = 1; seed <= 300; seed++) {
    const r = rng(seed * 7919)
    const biome = targetBiomes[seed % 4]
    const level = (seed % 3) + 1
    const isElite = seed % 5 === 0
    const site = isElite ? eliteSite(seed * 13) : battleSite(seed * 29, 0.3)
    const foes = encounter(biome, level, site)
    const book = Array.from({ length: 6 }, (_, i) => card(poolCards[(seed + i * 3) % poolCards.length], `s${seed}_${i}`))
    const b = startBattle(book, { mana: 7, purity: 0, thought: 3, memory: 12, shield: 24 }, 10, foes, level, biome.element as Element)
    for (let round = 1; round <= 3; round++) {
      if (b.hp <= 0 || b.enemies.every((e) => e.hp <= 0)) break
      const curHand = battleHand(b)
      const plays = Math.floor(r() * 4) // 0..3 plays per round
      for (let p = 0; p < plays; p++) {
        const aliveIndices = b.enemies.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0)
        if (!aliveIndices.length) break
        b.target = aliveIndices[Math.floor(r() * aliveIndices.length)]
        const playable = curHand.filter((c) => {
          const src = b.book.find((x) => x.uid === c.uid)
          return src && !unavailable(b, src)
        })
        if (!playable.length) break
        const pick = playable[Math.floor(r() * playable.length)]
        enqueue(b, pick.uid)
      }
      assertForecastEqualsSettlement(b, `seed=${seed} ${biome.element} L${level} ${isElite ? 'elite' : 'reg'} R${round}`)
      checkedRounds++
      resolve(b)
      if (b.hp > 0 && b.enemies.some((e) => e.hp > 0)) nextRound(b)
    }
  }
  assert(checkedRounds >= 600, `expected >=600 checked rounds across 300 seeds, got ${checkedRounds}`)
}

console.log('通过：Phase 3B 力/风/电/冰 4 独体精英与 12 差异化普怪全定向反例、冻页/抢拍/反噬/掩护/先制与 300 种子零偏差预报回归')
