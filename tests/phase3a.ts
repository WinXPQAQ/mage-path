import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { biomes } from '../src/game/biomes'
import { card } from '../src/game/cards'
import {
  attack,
  battleHand,
  beetleExplosionDamage,
  blockTaxAmount,
  enemy,
  enemyBadges,
  enqueue,
  grimoirePowerCap,
  guard,
  makeIntentAudit,
  nextRound,
  previewIntents,
  queueView,
  reactions,
  resolve,
  scribeInkDamage,
  startBattle,
  toggleRealmRubbing,
  unavailable,
  undo,
  width,
  type Battle,
  type Enemy,
} from '../src/game/combat'
import { encounter, rng, tutorialCounter, tutorialGroup, training, type Site } from '../src/game/atlas'
import { sequence } from '../src/ui/clashCards'
import type { BattleView, Element } from '../src/game/types'

const stats = { mana: 6, purity: 0, thought: 3, memory: 10, shield: 22 }
const fireBiome = biomes.find((b) => b.element === '火')!
const magicBiome = biomes.find((b) => b.element === '魔')!
const heavyBiome = biomes.find((b) => b.element === '重')!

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
    assert.equal(fBeats[k].actualValue, rBeats[k].actualValue, `${label}: beat[${k}] actualValue`)
    assert.equal(fBeats[k].actualHits, rBeats[k].actualHits, `${label}: beat[${k}] actualHits`)
  }
  // Verify executed enemy beats match previewed effectiveValue & effectiveHits
  for (const rb of rBeats) {
    if (rb.side === 'enemy' && rb.sourceIndex !== undefined && rb.intentIndex !== undefined) {
      const face = faces[rb.sourceIndex]?.[rb.intentIndex]
      if (face) {
        assert.equal(face.effectiveValue, rb.actualValue ?? face.value, `${label}: preview effectiveValue`)
        assert.equal(face.effectiveHits, rb.actualHits ?? face.hits, `${label}: preview effectiveHits`)
      }
    }
  }
  return { sim: simR, beats: rBeats, faces }
}

const eliteSite = (variant: number): Site => ({ id: 'e0', kind: 'elite', x: 0.5, y: 0.5, links: [], variant })
const battleSite = (variant: number, y = 0.2): Site => ({ id: 'b0', kind: 'battle', x: 0.5, y, links: [], variant })

// 1. Phase 2B P2: rubbingActive disables hand real law card (pool === 'law')
{
  const lawCard = card('冰域界页', 'law0')
  lawCard.charges = 1
  const book = [lawCard, card('火焰箭', 'a0'), card('寒冰锥', 'a1'), card('魔力护盾', 'a2')]
  const b = startBattle(book, stats, 10, [enemy('测试怪', 'golem', 40, [[attack('轻击', 4)]])], 1, '火')
  b.rubbingElement = '冰'
  b.rubbingCharges = 2
  b.rubbingMaxCharges = 2
  assert.equal(unavailable(b, lawCard), undefined, '未激活拓本时真界页可用')
  assert(toggleRealmRubbing(b), '排牌前可激活界页拓本')
  const reason = unavailable(b, lawCard)
  assert(reason && reason.includes('界页拓本'), '激活界页拓本后手牌真界页必须被禁用: ' + reason)
  assert.equal(enqueue(b, lawCard.uid), false, '激活界页拓本时不可排入真界页')
  assert(toggleRealmRubbing(b), '取消界页拓本')
  assert.equal(unavailable(b, lawCard), undefined, '取消界页拓本后真界页恢复可用')
}

// 2. §3.1 Absolute tutorial isolation + solo elite & ≤2 regular structure
{
  // Tutorial monsters must never carry formal/elite/plaque flags or trigger formal elite mechanics
  for (const list of [training(), tutorialGroup(), tutorialCounter()]) {
    for (const e of list) {
      assert.equal(e.formal, undefined, `教学怪 ${e.name} 不得带 formal 标记`)
      assert.equal(e.elite, undefined, `教学怪 ${e.name} 不得带 elite 标记`)
      assert.equal(e.plaque, undefined, `教学怪 ${e.name} 不得带精英铭牌`)
    }
  }
  // TutorialCounter 铜石守卫 must NOT compress window or wake
  const tcBook = ['火焰箭', '火球', '烈焰封锁', '魔力护盾'].map((n, i) => card(n, 'tc' + i))
  const tcBattle = startBattle(tcBook, stats, 10, tutorialCounter(), 1, '火')
  assert.equal(tcBattle.sentinelSleepActive, false, '教学铜石守卫绝不触发沉睡缩窗')
  assert.equal(width(tcBattle), 3, '教学铜石守卫窗口保持 3')

  // Formal Fire/Magic/Heavy structure: solo elites with ≤12-char plaques, regular fights strictly 1-2 enemies
  const expectedHp: Record<'火' | '魔' | '重', number[]> = {
    火: [76, 203, 385],
    魔: [70, 190, 358],
    重: [84, 220, 410],
  }
  for (const d of [fireBiome, magicBiome, heavyBiome]) {
    for (const l of [1, 2, 3]) {
      for (let v = 1; v <= 50; v++) {
        const elFoes = encounter(d, l, eliteSite(v))
        assert.equal(elFoes.length, 1, `${d.element} L${l} 精英须为独体`)
        assert.equal(elFoes[0].formal, true)
        assert.equal(elFoes[0].elite, true)
        assert.equal(elFoes[0].maxHp, expectedHp[d.element as '火' | '魔' | '重'][l - 1])
        assert(elFoes[0].plaque && elFoes[0].plaque.length <= 12, `精英铭牌须 ≤12 字: ${elFoes[0].plaque}`)
        const regFoes = encounter(d, l, battleSite(v))
        assert(regFoes.length >= 1 && regFoes.length <= 2, `${d.element} L${l} 普通战须 1-2 怪, got ${regFoes.length}`)
        assert(regFoes.every((f) => f.formal === true))
      }
    }
  }
}

// 3. Elite 1: 🔥 熔核锻造者 (白热降温，锤落空)
{
  const makeFurnace = (level = 1) => encounter(fireBiome, level, eliteSite(7))
  // 3a. +6 -> +5 stays white-hot (NO quench), pierces block, still eats shield
  {
    const book = ['寒冰锥', '斥力壁垒', '火焰箭', '魔力护盾'].map((n, i) => card(n, 'fn' + i))
    const foes = makeFurnace(1)
    // Put white_hot hammer right after 寒冰锥 at temp +6 -> drops to +5 (still >= 5!)
    foes[0].script[0] = [foes[0].script[0][2]] // only 白热熔锤
    const b = startBattle(book, { ...stats, shield: 25 }, 10, foes, 1, '火')
    b.temperature = 6
    assert(enqueue(b, 'fn0')) // 寒冰锥 -1 -> temp 5 (still white-hot!)
    assert(enqueue(b, 'fn1')) // 斥力壁垒 +7 block (should be bypassed by pierce!)
    const { sim, faces } = assertForecastEqualsSettlement(b, 'furnace-+6-to-+5')
    assert.equal(faces[0][0].cancelKind, undefined, '+6→+5 仍达白热，绝不可熄火')
    assert.equal(faces[0][0].whiteHotActive, true, '+6→+5 白热熔锤仍亮白热穿挡')
    assert.equal(sim.block, 7, '白热穿挡须无视玩家格挡（7 挡保持未扣）')
    assert(sim.shield < 25, '白热穿挡仍吃魔盾')
    assert.equal(sim.hp, 10, '魔盾未破时不扣血')
  }
  // 3b. +5 -> +4 active cooling quenches next white-hot hammer, NO fragile applied, anchored in-place
  {
    const book = ['寒冰锥', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'fq' + i))
    const foes = makeFurnace(1)
    foes[0].script[0] = [foes[0].script[0][2]]
    const b = startBattle(book, stats, 10, foes, 1, '火')
    b.temperature = 5
    assert(enqueue(b, 'fq0')) // 寒冰锥 -1 -> temp 4 (<5) -> QUENCH!
    const { sim, faces } = assertForecastEqualsSettlement(b, 'furnace-+5-to-+4')
    assert.equal(faces[0][0].cancelKind, 'quench', '+5→+4 须熄火取消白热熔锤')
    assert.equal(faces[0][0].cancelledGroup, 1, '熄火红卡须锚定在原拍')
    assert.equal(sim.shield, 22, '熄火后白热熔锤不造成伤害')
    assert.equal(sim.enemies[0].status['易碎'] ?? 0, 0, '熄火绝不附送易碎')
    const html = sequence(makeBattleViewStub(b))
    assert(html.includes('cl-strike quench') && html.includes('熄'), '熄火红卡须渲染 Frost-Quench 标记')
  }
  // 3c. 热冲击 clearing +5 -> 0 counts as active cooling and quenches
  {
    const book = ['热冲击', '火焰箭', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'ft' + i))
    const foes = makeFurnace(1)
    foes[0].script[0] = [foes[0].script[0][2]]
    const b = startBattle(book, stats, 10, foes, 1, '火')
    b.temperature = 5
    assert(enqueue(b, 'ft0'))
    const { sim, faces } = assertForecastEqualsSettlement(b, 'furnace-thermal-shock')
    assert.equal(faces[0][0].cancelKind, 'quench', '热冲击清零 +5→0 须算主动降温熄火')
    assert.equal(sim.enemies[0].status['易碎'] ?? 0, 0)
  }
  // 3d. Max 1 quench per round + round-end natural cooling does NOT quench
  {
    const book = ['寒冰锥', '火球', '极寒凝视', '魔力护盾'].map((n, i) => card(n, 'fm' + i))
    const foes = makeFurnace(1)
    const hammer = structuredClone(foes[0].script[0][2])
    foes[0].script[0] = [structuredClone(hammer), structuredClone(hammer)]
    const b = startBattle(book, stats, 10, foes, 1, '火')
    b.temperature = 5
    assert(enqueue(b, 'fm0')) // 5 -> 4 quenches #1
    assert(enqueue(b, 'fm1')) // 火球 +2 -> 6
    assert(enqueue(b, 'fm2')) // 极寒凝视 -2 -> 4 (second crossing in same round must NOT quench #2!)
    const { faces } = assertForecastEqualsSettlement(b, 'furnace-once-per-round')
    assert.equal(faces[0][0].cancelKind, 'quench', '第一锤被熄火')
    assert.equal(faces[0][1].cancelKind, undefined, '每轮限熄火 1 次，第二锤不可被再次熄火')
  }
  {
    const book = ['魔力护盾', '斥力壁垒', '火焰箭', '火球'].map((n, i) => card(n, 'fnat' + i))
    const foes = makeFurnace(1)
    const b = startBattle(book, stats, 10, foes, 1, '火')
    b.temperature = 6
    resolve(b)
    b.temperature = 6 // force >= 6 before natural cooling so nextRound cools 6 -> 4 across 5!
    nextRound(b)
    assert.equal(b.temperature, 4, '自然冷却 6→4 跨过 +5')
    assert.equal(b.enemies[0].status['本轮已熄火'] ?? 0, 0, '回合末自然冷却绝不算主动降温熄火')
    assert(b.enemies[0].intents.some((m) => m.trait === 'white_hot'), '自然冷却绝不取消下轮白热熔锤')
  }
  // 3e. Counterable when player has no cooling cards
  {
    const book = ['法术反制', '魔力护盾', '火焰箭', '火球'].map((n, i) => card(n, 'fc' + i))
    const foes = makeFurnace(1)
    foes[0].script[0] = [foes[0].script[0][2]]
    const b = startBattle(book, stats, 10, foes, 1, '火')
    b.temperature = 6
    assert(enqueue(b, 'fc0'))
    const { faces } = assertForecastEqualsSettlement(b, 'furnace-counter')
    assert.equal(faces[0][0].cancelKind, 'counter', '无降温牌时法术反制可截断白热熔锤')
  }
}

// 4. Elite 2: ✨ 裂页抄写员 (上轮首牌，今轮墨弹)
{
  const makeScribe = (level = 1) => encounter(magicBiome, level, eliteSite(9))
  // 4a. R1 blank, R1 manual cantrip -> R2 weak counterable Ink Bolt, R2 empty pass -> R3 clears ink
  {
    const book = ['火焰箭', '火球', '法术反制', '魔力护盾'].map((n, i) => card(n, 'sc' + i))
    const b = startBattle(book, stats, 10, makeScribe(1), 1, '魔')
    assert.equal(b.enemies[0].scribedCard, undefined, '首轮空白')
    assert(enemyBadges(b.enemies[0], b).some((x) => x.label === '未拓墨'))
    assert(enqueue(b, 'sc0')) // 火焰箭 (咒) first
    assert(enqueue(b, 'sc1')) // 火球 (术) second -> must record FIRST manual card (火焰箭)!
    assertForecastEqualsSettlement(b, 'scribe-r1')
    resolve(b)
    nextRound(b)
    assert.deepEqual(b.enemies[0].scribedCard, { name: '火焰箭', tier: '咒' }, '须记录上轮首张手动牌')
    assert(enemyBadges(b.enemies[0], b).some((x) => x.label === '已拓：火焰箭（咒）'))
    assert.equal(b.enemies[0].intents[0].name, '墨弹·咒')
    assert.equal(b.enemies[0].intents[0].value, scribeInkDamage('咒', 1))
    assert.equal(b.enemies[0].intents[0].tier, '咒')
    assert.equal(b.enemies[0].intents[0].scribeSource, '火焰箭')
    // Empty round 2 -> R3 clears ink
    resolve(b)
    nextRound(b)
    assert.equal(b.enemies[0].scribedCard, undefined, '空过整轮须清墨')
    assert(!b.enemies[0].intents.some((m) => m.name.startsWith('墨弹')), '清墨后下轮无墨弹')
  }
  // 4b. High-tier manual card (术/阵/闪回/反制) -> counterable fixed Ink Bolt, zero recursion
  {
    const book = ['焚天余烬阵', '法术反制', '闪回术', '魔力护盾'].map((n, i) => card(n, 'sa' + i))
    const b = startBattle(book, { ...stats, mana: 8 }, 10, makeScribe(1), 1, '魔')
    assert(enqueue(b, 'sa0')) // 焚天余烬阵 (阵)
    resolve(b)
    nextRound(b)
    assert.deepEqual(b.enemies[0].scribedCard, { name: '焚天余烬阵', tier: '阵' })
    assert.equal(b.enemies[0].intents[0].value, scribeInkDamage('阵', 1))
    assert.equal(b.enemies[0].intents[0].tier, '阵')
    // Counterable by 法术反制!
    const counterCard = b.book.find((c) => c.name === '法术反制')!
    b.pointer = b.book.indexOf(counterCard)
    assert(enqueue(b, counterCard.uid))
    const { faces } = assertForecastEqualsSettlement(b, 'scribe-counter-ink')
    assert.equal(faces[0][0].cancelKind, 'counter', '墨弹必须可被法术反制取消')
    // Playing 法术反制 (术) on R2 -> R3 records 法术反制 (术) as fixed Ink Bolt, does NOT counter player
    resolve(b)
    nextRound(b)
    assert.deepEqual(b.enemies[0].scribedCard, { name: '法术反制', tier: '术' })
    assert.equal(b.enemies[0].intents[0].kind, 'attack', '绝不执行玩家法术反制脚本，固定化为攻击墨弹')
    // Playing 闪回术 (式) on R3 -> R4 records 闪回术 (式) as fixed Ink Bolt, ZERO recursion
    const fbCard = b.book.find((c) => c.name === '闪回术')!
    b.pointer = b.book.indexOf(fbCard)
    assert(enqueue(b, fbCard.uid))
    resolve(b)
    nextRound(b)
    assert.deepEqual(b.enemies[0].scribedCard, { name: '闪回术', tier: '式' })
    assert.equal(b.enemies[0].intents[0].name, '墨弹·式', '闪回术仅化为固定墨弹，绝不递归重放')
  }
  // 4c. Law card / rubbing / derived cards NEVER register
  {
    const lawC = card('火域界页', 'slaw')
    lawC.charges = 1
    const book = [lawC, card('火焰箭', 's1'), card('魔力护盾', 's2'), card('寒冰锥', 's3')]
    const b = startBattle(book, stats, 10, makeScribe(1), 1, '魔')
    assert(enqueue(b, 'slaw')) // only law card played
    resolve(b)
    nextRound(b)
    assert.equal(b.enemies[0].scribedCard, undefined, '仅用界页绝不入样')
  }
  {
    const book = ['火焰箭', '魔力护盾', '寒冰锥', '斥力壁垒'].map((n, i) => card(n, 'srb' + i))
    const b = startBattle(book, stats, 10, makeScribe(1), 1, '魔')
    b.rubbingElement = '火'
    b.rubbingCharges = 2
    b.rubbingMaxCharges = 2
    assert(toggleRealmRubbing(b))
    resolve(b)
    nextRound(b)
    assert.equal(b.enemies[0].scribedCard, undefined, '仅用界页拓本绝不入样')
  }
  {
    // Derived cards (微风刃 from 疾风骤雨 / echo from 延长) must not overwrite or register
    const book = ['疾风骤雨', '火焰箭', '魔力护盾', '寒冰锥'].map((n, i) => card(n, 'sder' + i))
    const b = startBattle(book, stats, 10, makeScribe(1), 1, '魔')
    assert(enqueue(b, 'sder0')) // 疾风骤雨 (式)
    assert(enqueue(b, 'sder1')) // triggers derived 微风刃 at head
    resolve(b)
    nextRound(b)
    assert.deepEqual(b.enemies[0].scribedCard, { name: '疾风骤雨', tier: '术' }, '衍生微风刃绝不覆盖首张手动牌')
  }
}

// 5. Elite 3: 🪨 铜石守卫 (失血四分之一苏醒)
{
  const makeSentinel = (level = 1) => encounter(heavyBiome, level, eliteSite(11))
  // 5a. Window compression boundary: base 1 -> 1 (NEVER rises to 2!), base 2 -> 2, base 3 -> 2, base 4 -> 3
  {
    const oneCard = [card('火焰箭', 'o0')]
    const b1 = startBattle(oneCard, stats, 10, makeSentinel(1), 1, '重')
    assert.equal(b1.sentinelSleepActive, true)
    assert.equal(width(b1), 1, '原窗 1 绝不反增为 2')

    const twoCard = ['火焰箭', '火球'].map((n, i) => card(n, 't' + i))
    const b2 = startBattle(twoCard, stats, 10, makeSentinel(1), 1, '重')
    assert.equal(width(b2), 1, '2 牌书原窗 1 绝不反增为 2')

    const threeCard = ['火焰箭', '火球', '魔力护盾'].map((n, i) => card(n, 'th' + i))
    const b3 = startBattle(threeCard, { ...stats, thought: 2 }, 10, makeSentinel(1), 1, '重')
    assert.equal(width(b3), 2, '原窗 2 保持 2')

    const fourCard = ['火焰箭', '火球', '魔力护盾', '斥力壁垒'].map((n, i) => card(n, 'f' + i))
    const b4 = startBattle(fourCard, { ...stats, thought: 3 }, 10, makeSentinel(1), 1, '重')
    assert.equal(width(b4), 2, '原窗 3 压缩至 2')

    const fiveCard = ['火焰箭', '火球', '魔力护盾', '斥力壁垒', '寒冰锥'].map((n, i) => card(n, 'fv' + i))
    const b5 = startBattle(fiveCard, { ...stats, thought: 4 }, 10, makeSentinel(1), 1, '重')
    assert.equal(width(b5), 3, '原窗 4 压缩至 3')
  }
  // 5b. Shed armor beat lets zero-pierce deck push damage; multi-hit crosses 25% ONCE; fixed step on wake round; restores window & heavy hammer NEXT round
  {
    const book = ['连环震击', '火球', '火焰箭', '魔力护盾'].map((n, i) => card(n, 'sn' + i))
    const foes = makeSentinel(1)
    assert.equal(foes[0].maxHp, 84)
    assert.equal(foes[0].wakeThreshold, 21)
    assert(foes[0].script[0].some((m) => m.trait === 'shed'), '沉睡态每轮须留 1 拍卸甲')
    const b = startBattle(book, { ...stats, mana: 8, thought: 3 }, 10, foes, 1, '重')
    assert.equal(width(b), 2, '首轮沉睡缩窗至 2')
    assert.equal(b.pointer, 0)
    // Queue 连环震击 (5×3 = 15, multi-hit!) + 火球 (12 solo) -> crosses 21 mid-round!
    assert(enqueue(b, 'sn0'))
    assert(enqueue(b, 'sn1'))
    const { sim } = assertForecastEqualsSettlement(b, 'sentinel-wake-multihit')
    assert.equal(sim.enemies[0].status['沉睡'], 0, '跨 25% 线当拍破壳')
    assert.equal(sim.enemies[0].status['苏醒'], 1, '多段跨线仅醒 1 次')
    assert.equal(sim.sentinelSleepActive, true, '当轮步长与窗口锁死不跳变')
    resolve(b)
    nextRound(b)
    assert.equal(b.pointer, 2, '醒来当轮结束仍按原步长 2 推进（0→2，不乱跳）')
    assert.equal(b.sentinelSleepActive, false, '下轮解除沉睡压制')
    assert.equal(width(b), 3, '下轮恢复原窗口 3')
    assert.equal(b.enemies[0].intents[0].name, '铜石重锤', '下轮切换重锤表')
  }
  // 5c. Overkill directly wins without waking or swinging
  {
    const book = ['崩山一击', '火焰箭', '火球', '魔力护盾'].map((n, i) => card(n, 'ok' + i))
    const foes = makeSentinel(1)
    foes[0].hp = 18 // below 28 single hit
    const b = startBattle(book, stats, 10, foes, 1, '重')
    assert(enqueue(b, 'ok0'))
    const { sim, beats } = assertForecastEqualsSettlement(b, 'sentinel-overkill')
    assert.equal(sim.enemies[0].hp, 0)
    assert.equal(sim.enemies[0].status['苏醒'] ?? 0, 0, '过杀直接胜不苏醒')
    assert.equal(beats.filter((x) => x.side === 'enemy').length, 0, '过杀不出锤')
  }
}

// 6. 9 Regular Monsters Targeted Counter-Examples
// 6a. 🔥 火焰小鬼 (temp >= +5 double-hit; empty queue stays < +5)
{
  const book = ['火焰箭', '魔力护盾', '寒冰锥', '斥力壁垒'].map((n, i) => card(n, 'imp' + i))
  const imp = enemy('火焰小鬼', 'wisp', 24, [[{ name: '鼓风升温', kind: 'charge', value: 0, element: '火', tier: '咒', trait: 'heat' }, attack('火花弹', 5, '火')]])
  imp.formal = true
  const b = startBattle(book, stats, 10, [imp], 1, '火')
  b.temperature = 2
  const { faces: fEmpty } = assertForecastEqualsSettlement(b, 'imp-empty')
  assert.equal(fEmpty[0][1].effectiveHits, 1, '首战空排鼓风至 +4 不触发双段')
  assert(enqueue(b, 'imp0')) // +1 -> 3, then 鼓风 +2 -> 5!
  const { faces: fHot } = assertForecastEqualsSettlement(b, 'imp-hot')
  assert.equal(fHot[0][1].effectiveHits, 2, '场温达 +5 触发双段')
}

// 6b. 🔥 灰烬盾卫 (ally intercept 1/round, AoE bypass, solo self-guard, no bash)
{
  const book = ['火焰箭', '烈焰封锁', '燃烬仪式', '魔力护盾'].map((n, i) => card(n, 'wd' + i))
  const w = enemy('灰烬盾卫', 'golem', 30, [[guard('焦炭举盾', 7), attack('熔岩挥击', 7)]])
  w.formal = true
  const imp = enemy('火焰小鬼', 'wisp', 20, [[attack('火花弹', 5, '火')]])
  imp.formal = true
  const b = startBattle(book, stats, 10, [w, imp], 1, '火')
  b.target = 1 // aim at ② 火焰小鬼
  assert(enqueue(b, 'wd0')) // 火焰箭 -> intercepted by ① 灰烬盾卫!
  assert(enqueue(b, 'wd1')) // 烈焰封锁 -> 2nd hit goes straight to ② 火焰小鬼!
  const { sim, beats } = assertForecastEqualsSettlement(b, 'warden-duo-intercept')
  assert.equal(beats[0].interceptedBy, 0, '首张单体直伤须由灰烬盾卫代承')
  assert.equal(sim.enemies[0].hp, 26, '灰烬盾卫代承 4 伤 (30→26)')
  assert.equal(sim.enemies[1].hp, 13, '次张烈焰封锁直击火焰小鬼 7 伤 (20→13)')
  assert.equal(beats[1].interceptedBy, undefined, '每轮仅代承首次单体直伤')

  // AoE must NOT trigger ally interception
  const bAoe = startBattle(book, stats, 10, [structuredClone(w), structuredClone(imp)], 1, '火')
  bAoe.target = 1
  assert(enqueue(bAoe, 'wd2')) // 燃烬仪式 (AoE)
  const { sim: simAoe, beats: beatsAoe } = assertForecastEqualsSettlement(bAoe, 'warden-aoe-no-intercept')
  assert.equal(beatsAoe[0].interceptedBy, undefined, '群攻不触发盾卫代承')
  assert.equal(simAoe.enemies[0].status['本轮已代承'] ?? 0, 0)

  // Solo 灰烬盾卫 self-guards on first hit
  const bSolo = startBattle(book, stats, 10, [structuredClone(w)], 1, '火')
  assert(enqueue(bSolo, 'wd0')) // 火焰箭 4 dmg vs 6 self-guard block -> 0 HP lost, 2 block left (+7 from 焦炭举盾 = 9)
  const { sim: simSolo, beats: beatsSolo } = assertForecastEqualsSettlement(bSolo, 'warden-solo-selfguard')
  assert.equal(simSolo.enemies[0].hp, 30, '单怪盾卫首击自护 6 挡完全吃下 4 伤')
  assert.equal(beatsSolo[0].after?.enemies[0].block, 2, '首击自护 6 挡抵消 4 伤后即时余 2 挡')
  assert.equal(simSolo.enemies[0].block, 9, '叠加焦炭举盾 +7 后轮末共 9 挡')
}

// 6c. 🔥 炙油甲虫 (fire-kill explodes remaining enemies, NOT intercepted by 灰烬盾卫, explicit forecast list; non-fire kill no explosion)
{
  const book = ['燃烬仪式', '寒冰锥', '火球', '魔力护盾'].map((n, i) => card(n, 'bt' + i))
  const w = enemy('灰烬盾卫', 'golem', 30, [[attack('熔岩挥击', 7)]])
  w.formal = true
  const beetle = enemy('炙油甲虫', 'beast', 6, [[attack('啃咬', 5)]])
  beetle.formal = true
  const b = startBattle(book, stats, 10, [w, beetle], 1, '火')
  assert(enqueue(b, 'bt0')) // AoE 燃烬仪式 7 fire dmg -> kills beetle (6 hp), explodes 8 onto 灰烬盾卫 WITHOUT interception!
  const { sim, beats } = assertForecastEqualsSettlement(b, 'beetle-fire-explode')
  const blast = beetleExplosionDamage(1)
  assert.equal(blast, 8)
  assert.equal(sim.enemies[1].hp, 0)
  assert.equal(sim.enemies[0].hp, 30 - 7 - blast, '甲虫火炸须直伤灰烬盾卫且不二次代承')
  assert(beats[0].explosionNote?.includes('灰烬盾卫') && beats[0].explosionNote.includes('8伤'), 'Beat 须明示爆炸受者与伤害: ' + beats[0].explosionNote)
  const html = sequence(makeBattleViewStub(b))
  assert(html.includes('炙油引爆') && html.includes('灰烬盾卫(8伤)'), '蓝卡浮卡须显式列出甲虫爆炸受者与伤害')

  // Non-fire kill (寒冰锥) must NOT explode
  const bCold = startBattle(book, stats, 10, [structuredClone(w), enemy('炙油甲虫', 'beast', 4, [[attack('啃咬', 5)]])], 1, '')
  bCold.enemies[1].formal = true
  bCold.target = 1
  bCold.enemies[0].status['本轮已代承'] = 1 // bypass warden so 寒冰锥 kills beetle directly
  assert(enqueue(bCold, 'bt1')) // 寒冰锥 5 ice dmg kills 4-hp beetle
  const { sim: simCold, beats: beatsCold } = assertForecastEqualsSettlement(bCold, 'beetle-ice-no-explode')
  assert.equal(simCold.enemies[1].hp, 0)
  assert.equal(simCold.enemies[0].hp, 30, '非火伤击杀炙油甲虫绝不引爆')
  assert.equal(beatsCold[0].explosionNote, undefined)
}

// 6d. ✨ 活体魔典 (all spell intents counterable + explicit survival amp cap)
{
  const cap1 = grimoirePowerCap(1)
  assert.equal(cap1, 6)
  const book = ['法术反制', '魔力护盾', '火焰箭', '火球'].map((n, i) => card(n, 'gr' + i))
  const foes = Array.from({ length: 40 }, (_, i) => encounter(magicBiome, 1, battleSite(i + 1)))
    .flat()
    .filter((x) => x.name === '活体魔典')
  assert(foes.length > 0, '魔域须能生成活体魔典')
  const g = structuredClone(foes[0])
  for (const roundScript of g.script) {
    for (const move of roundScript) {
      assert(move.tier && move.tier !== '物理', `活体魔典意图 ${move.name} 必须是有阶法术`)
    }
  }
  const b = startBattle(book, { ...stats, shield: 99 }, 10, [g], 1, '魔')
  for (let r = 0; r < 10; r++) {
    resolve(b)
    nextRound(b)
  }
  assert.equal(b.enemies[0].power, cap1, '活体魔典存活增幅与重写章节不得超过上限 ' + cap1)
}

// 6e. ✨ 禁咒司书 (buffs on settled 咒, bypassed by 术, clears between rounds)
{
  const book = ['火焰箭', '烈焰封锁', '魔力护盾', '火球'].map((n, i) => card(n, 'lb' + i))
  const lib = enemy('禁咒司书', 'wisp', 40, [[attack('魔力汲取', 5, '魔'), guard('封套', 4)]])
  lib.formal = true
  // 术 bypasses 禁咒
  const bSkill = startBattle(book, stats, 10, [structuredClone(lib)], 1, '魔')
  assert(enqueue(bSkill, 'lb1')) // 烈焰封锁 (术) -> does NOT feed 禁咒!
  const { faces: fSkill } = assertForecastEqualsSettlement(bSkill, 'librarian-skill-bypass')
  assert.equal(fSkill[0][0].effectiveValue, 6, '【术】绕过禁咒司书（5+1魔域=6）')
  // 咒 feeds +2 and consumes on attack
  const bCantrip = startBattle(book, stats, 10, [structuredClone(lib)], 1, '魔')
  assert(enqueue(bCantrip, 'lb0')) // 火焰箭 (咒)
  const { sim: simC, faces: fCantrip } = assertForecastEqualsSettlement(bCantrip, 'librarian-cantrip-feed')
  assert.equal(fCantrip[0][0].effectiveValue, 8, '已结算【咒】使禁咒司书下一击 +2（5+1+2=8）')
  assert.equal(simC.enemies[0].status['禁咒'] ?? 0, 0, '出手后消耗禁咒计数')
  // Unspent 禁咒 cast after attack does NOT carry into Round 2
  const bCarry = startBattle(book, stats, 10, [structuredClone(lib)], 1, '魔')
  assert(enqueue(bCarry, 'lb1')) // beat 1: 烈焰封锁 -> enemy attacks (no stack)
  assert(enqueue(bCarry, 'lb0')) // beat 2: 火焰箭 -> adds 禁咒 +2 after attack
  resolve(bCarry)
  assert.equal(bCarry.enemies[0].status['禁咒'], 2)
  nextRound(bCarry)
  assert.equal(bCarry.enemies[0].status['禁咒'], 0, '上轮未消耗禁咒不跨轮残留')
}

// 6f. ✨ 星象仪偶 (zero HP loss calibrates next round first attack; full-block hit does NOT break calibration; HP loss breaks)
{
  const book = ['火焰箭', '烈焰封锁', '魔力护盾', '火球'].map((n, i) => card(n, 'as' + i))
  const makeAstro = () => {
    const a = enemy('星象仪偶', 'golem', 35, [
      [{ ...guard('星盘护仪', 5), tier: '术', element: '魔' }, attack('摆锤撞击', 8)],
      [attack('星轨扫击', 7, '魔'), attack('副摆锤', 5)],
    ])
    a.formal = true
    return a
  }
  // Full block absorbs 4 dmg -> 0 HP loss -> calibration NOT broken!
  const bBlocked = startBattle(book, stats, 10, [makeAstro()], 1, '魔')
  bBlocked.enemies[0].block = 5
  assert(enqueue(bBlocked, 'as0')) // 4 dmg vs 5 block -> 0 HP loss!
  resolve(bBlocked)
  nextRound(bBlocked)
  assert.equal(bBlocked.enemies[0].status['校准'], 4, '格挡全吃伤害不断校准')
  const { faces: fCal } = assertForecastEqualsSettlement(bBlocked, 'astro-calibrated-r2')
  assert.equal(fCal[0][0].effectiveValue, 7 + 1 + 4, '校准强化下轮首击 (+4)')
  assert.equal(fCal[0][1].effectiveValue, 5, '校准仅强化首击，次击不吃加成')

  // Dealing actual HP damage breaks calibration!
  const bBroken = startBattle(book, stats, 10, [makeAstro()], 1, '魔')
  assert(enqueue(bBroken, 'as0')) // 4 dmg vs 0 block -> 4 HP lost!
  resolve(bBroken)
  nextRound(bBroken)
  assert.equal(bBroken.enemies[0].status['校准'], 0, '本轮失血须打断校准')
  const { faces: fNoCal } = assertForecastEqualsSettlement(bBroken, 'astro-broken-r2')
  assert.equal(fNoCal[0][0].effectiveValue, 7 + 1, '断校准后下轮首击无加成')
}

// 6g. 🪨 遗迹石像 (positive block -> 0 delays next intent 1 beat; partial/zero/pierce does NOT delay)
{
  const book = ['烈焰封锁', '火焰箭', '折射光束', '魔力护盾', '寒冰锥'].map((n, i) => card(n, 'ru' + i))
  const makeGolem = (blk: number) => {
    const g = enemy('遗迹石像', 'golem', 40, [[attack('沉重砸击', 9)]])
    g.formal = true
    g.block = blk
    return g
  }
  // Break 6 block -> 0 with 烈焰封锁 (7 dmg) while queuing 2nd card -> delays 沉重砸击 from group 1 to group 2!
  const bBreak = startBattle(book, { ...stats, thought: 4 }, 10, [makeGolem(6)], 1, '重')
  assert(enqueue(bBreak, 'ru0')) // breaks 6 -> 0
  assert(enqueue(bBreak, 'ru1')) // occupies beat 2
  const { sim: simB, beats: beatsB, faces: facesB } = assertForecastEqualsSettlement(bBreak, 'ruin-break-delay')
  assert.equal(facesB[0][0].outcome, 'delayed', '正格挡归零须推迟下一动')
  assert.deepEqual(facesB[0][0].delayedFromGroups, [1])
  assert.equal(facesB[0][0].actualGroup, 2)
  assert.equal(beatsB.filter((x) => x.side === 'enemy').length, 1, '同轮推迟仅结算一次')
  assert.equal(simB.enemies[0].block, 0)

  // Partial chip (6 -> 2), zero block (0 -> 0), pierce (6 -> 6) must NOT delay
  for (const [tag, blk, uid] of [
    ['partial', 6, 'ru1'], // 火焰箭 4 dmg -> 2 block left
    ['zero', 0, 'ru0'],
    ['pierce', 6, 'ru2'], // 折射光束 pierce -> 6 block untouched
  ] as const) {
    const bt = startBattle(book, { ...stats, thought: 4 }, 10, [makeGolem(blk)], 1, '')
    assert(enqueue(bt, uid))
    assert(enqueue(bt, 'ru3'))
    const { faces } = assertForecastEqualsSettlement(bt, 'ruin-no-delay-' + tag)
    assert.equal(faces[0][0].outcome, 'normal', `遗迹石像 ${tag} 不得触发推迟`)
  }
}

// 6h. 🪨 浮石术士 (gravity suppresses ONLY next round's FIRST block-producing card; visible in hand & forecast)
{
  const book = ['火焰箭', '魔力护盾', '斥力壁垒', '顺风步', '寒冰锥'].map((n, i) => card(n, 'fl' + i))
  const mage = enemy('浮石术士', 'wisp', 35, [
    [{ name: '重力压制', kind: 'charge', value: 0, element: '重', tier: '咒', trait: 'block_tax' }],
    [attack('落石', 7, '重')],
  ])
  mage.formal = true
  const b = startBattle(book, { ...stats, thought: 4 }, 10, [mage], 1, '重')
  const { faces: fR1 } = assertForecastEqualsSettlement(b, 'float-r1-tax')
  assert.equal(fR1[0][0].effectiveValue, blockTaxAmount(1))
  resolve(b)
  nextRound(b)
  b.pointer = 0 // ensure fl0..fl3 all sit in window 4 for clean multi-card verification
  assert.equal(b.mods.blockTax, 4, '下轮生效首挡压制 -4')
  // Hand card shows reduced block
  const handBefore = battleHand(b)
  const wallFace = handBefore.find((c) => c.baseName === '斥力壁垒')!
  assert(wallFace.effect.includes('首挡 −4'), '手牌须提示首挡压制: ' + wallFace.effect)
  assert.equal(wallFace.effectTokens.find((t) => t.icon === 'block')?.value, '3↓', '手牌产挡数值须显示减挡提示')

  // Non-block card (火焰箭) + shield card (魔力护盾) do NOT consume blockTax
  assert(enqueue(b, 'fl0')) // 火焰箭 (non-block)
  assert(enqueue(b, 'fl1')) // 魔力护盾 (shield, not block!)
  assert.equal(battleHand(b).find((c) => c.baseName === '斥力壁垒')!.effectTokens.find((t) => t.icon === 'block')?.value, '3↓', '非产挡牌绝不消耗首挡压制')
  // 1st block card (斥力壁垒 7) gets reduced to 3; 2nd block card (顺风步 5) gets full 5!
  assert(enqueue(b, 'fl2')) // 斥力壁垒 -> 7 - 4 = 3 block
  assert.equal(battleHand(b).find((c) => c.baseName === '顺风步')!.effectTokens.find((t) => t.icon === 'block')?.value, '5', '首张产挡牌已消耗压制，第二张产挡牌显示原值')
  assert(enqueue(b, 'fl3')) // 顺风步 -> full 5 block (after Beat 1 落石, player ends with 3 + 5 = 8 block!)
  const { sim: simTax } = assertForecastEqualsSettlement(b, 'float-r2-only-first-block')
  assert.equal(simTax.block, 8, '仅首张产挡牌 -4（斥力壁垒 7-4=3 + 顺风步全额 5 = 8 格挡）')
  // Undo restores suppression preview
  undo(b)
  undo(b)
  assert.equal(battleHand(b).find((c) => c.baseName === '斥力壁垒')!.effectTokens.find((t) => t.icon === 'block')?.value, '3↓', '撤回首张产挡牌后手牌恢复减挡提示')
}

// 6i. 🪨 陨铁重甲兽 (first HP loss curls & slams with remaining block; full block doesn't curl; lethal first hit neither curls nor slams)
{
  const book = ['火焰箭', '火球', '崩山一击', '魔力护盾'].map((n, i) => card(n, 'ar' + i))
  const makeBeast = (hp = 35, blk = 0) => {
    const a = enemy('陨铁重甲兽', 'beast', hp, [[attack('铁甲冲撞', 6), { ...attack('甲壳反砸', 5), trait: 'shell_slam' }]])
    a.formal = true
    a.block = blk
    return a
  }
  // Full block (4 dmg vs 6 block -> 0 HP loss) does NOT curl!
  const bFull = startBattle(book, stats, 10, [makeBeast(35, 6)], 1, '')
  assert(enqueue(bFull, 'ar0'))
  const { sim: simFull, faces: fFull } = assertForecastEqualsSettlement(bFull, 'armored-fullblock-nocurl')
  assert.equal(simFull.enemies[0].status['蜷缩过'] ?? 0, 0, '全挡无失血绝不缩壳')
  assert.equal(fFull[0][1].effectiveValue, 5 + 2, '余挡 2 反砸 = 5+2')

  // First HP loss curls (+8 block on F1), next beat slams with remaining block (5 + 8 = 13)!
  const bCurl = startBattle(book, stats, 10, [makeBeast(35, 0)], 1, '')
  assert(enqueue(bCurl, 'ar0')) // 4 dmg -> loses 4 HP -> curls +8 block!
  const { sim: simCurl, faces: fCurl } = assertForecastEqualsSettlement(bCurl, 'armored-curl-slam')
  assert.equal(simCurl.enemies[0].status['蜷缩过'], 1)
  assert.equal(simCurl.enemies[0].block, 8)
  assert.equal(fCurl[0][1].effectiveValue, 5 + 8, '缩壳后下拍按余挡反砸 (5+8=13)')

  // Chipping block after curl reduces slam damage accordingly
  const bChip = startBattle(book, stats, 10, [makeBeast(35, 0)], 1, '')
  assert(enqueue(bChip, 'ar0')) // curls +8 block
  assert(enqueue(bChip, 'ar1')) // 火球 12 dmg breaks 8 block -> 0 block left!
  const { faces: fChip } = assertForecastEqualsSettlement(bChip, 'armored-chip-reduces-slam')
  assert.equal(fChip[0][1].effectiveValue, 5, '削空余挡后甲壳反砸回归基础 5 伤')

  // Lethal first hit neither gains block nor counter-slams
  const bLethal = startBattle(book, stats, 10, [makeBeast(20, 0)], 1, '')
  assert(enqueue(bLethal, 'ar2')) // 崩山一击 28 dmg one-shots 20 HP
  const { sim: simLethal, beats: beatsLethal } = assertForecastEqualsSettlement(bLethal, 'armored-lethal-nocurl')
  assert.equal(simLethal.enemies[0].hp, 0)
  assert.equal(simLethal.enemies[0].block, 0, '首击致死不补甲')
  assert.equal(beatsLethal.filter((x) => x.side === 'enemy').length, 0, '首击致死不反砸')
}

// 7. 200-Seed Fire / Magic / Heavy Forecast === Settlement Zero-Deviation Regression
{
  const pool = ['火焰箭', '寒冰锥', '法术反制', '斥力壁垒', '火球', '烈焰封锁', '热冲击', '魔力护盾', '燃烬仪式', '连环震击']
  const testBiomes = [fireBiome, magicBiome, heavyBiome]
  let checkedBattles = 0
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed * 7919)
    const d = testBiomes[seed % 3]
    const level = (seed % 3) + 1
    const kind = seed % 4 === 0 ? 'elite' : 'battle'
    const foes = encounter(d, level, kind === 'elite' ? eliteSite(seed * 31) : battleSite(seed * 31))
    const book = Array.from({ length: 5 }, (_, i) => card(pool[(seed + i * 3) % pool.length], `s${seed}_${i}`))
    const b = startBattle(book, { ...stats, mana: 7, shield: 30 }, 10, foes, level, d.element, kind === 'elite' ? 1 : 0)
    if (d.element === '火') b.temperature = level + 1
    // Round 1 & Round 2 with random valid queues
    for (let round = 1; round <= 2; round++) {
      b.target = Math.min(b.enemies.length - 1, Math.floor(r() * b.enemies.length))
      const plays = Math.floor(r() * 4)
      for (let p = 0; p < plays; p++) {
        const h = battleHand(b).filter((c) => !c.disabled)
        if (!h.length) break
        const pick = h[Math.floor(r() * h.length)]
        enqueue(b, pick.uid)
      }
      assertForecastEqualsSettlement(b, `seed${seed}-${d.element}-L${level}-${kind}-R${round}`)
      checkedBattles++
      resolve(b)
      if (!b.hp || !b.enemies.some((e) => e.hp > 0)) break
      nextRound(b)
    }
  }
  assert(checkedBattles >= 300, '至少校验 300 轮火/魔/重预报一致性')
}

// 8. #347 Regression gates: P1-1 fire/ice attack temp delta, P1-2 beetle splash single HP-loss accounting, P2-1 DoT wake round alignment, P2-2 player-facing copy
{
  // 8a. P1-1: Fire/Ice enemy attacks report actualTempDelta (+1/-1/+storm, capped at ±10) in face, shortEffect, card icons & tooltip
  const bk = ['火焰箭', '寒冰锥', '法术反制', '魔力护盾'].map((n, i) => card(n, 'p1a' + i))
  const furnace = encounter(fireBiome, 1, eliteSite(7))
  const bF = startBattle(bk, { ...stats, shield: 24, mana: 7 }, 10, furnace, 1, '火', 1)
  bF.temperature = 2
  const { faces: fF } = assertForecastEqualsSettlement(bF, 'p1-1-furnace-r1-temp')
  const sparkFace = fF[0][1]
  const hammerFace = fF[0][2]
  assert.equal(sparkFace.actualTempDelta, 1, '炉心火花须记录实际升温 +1')
  assert(sparkFace.shortEffect.includes('升温+1'), '炉心火花 shortEffect 须含升温+1: ' + sparkFace.shortEffect)
  assert.equal(hammerFace.actualTempDelta, 1, '白热熔锤须记录实际升温 +1')
  assert(hammerFace.shortEffect.includes('白热·穿挡') && hammerFace.shortEffect.includes('升温+1'), '白热熔锤 shortEffect 须同时保留白热·穿挡与升温+1')
  const htmlF = sequence(makeBattleViewStub(bF))
  const sparkSeg = htmlF.split('data-e="0-1"')[1].split('data-e="')[0]
  assert(sparkSeg.includes('data-icon="temp_up"') && sparkSeg.includes('+1') && sparkSeg.includes('升温 +1'), '炉心火花红卡与浮卡须显示升温 +1')
  const hammerSeg = htmlF.split('data-e="0-2"')[1]
  assert(hammerSeg.includes('data-icon="pierce"') && hammerSeg.includes('穿挡') && hammerSeg.includes('升温 +1'), '白热熔锤保穿挡图标且浮卡报升温 +1')

  // Ice enemy attack -1 + storm (+2 fire) + temp cap at +10
  const iceFoe = enemy('霜晶幼灵', 'wisp', 24, [[attack('落冰', 8, '冰')]])
  const bIce = startBattle(bk, stats, 10, [iceFoe], 1, '冰')
  const fIce = previewIntents(bIce)[0][0]
  assert.equal(fIce.actualTempDelta, -1, '冰系敌攻须记录降温 -1')
  assert(fIce.shortEffect.includes('降温-1'))
  const htmlIce = sequence(makeBattleViewStub(bIce))
  assert(htmlIce.includes('data-icon="temp_down"') && htmlIce.includes('降温 -1'))

  const bStorm = startBattle(bk, stats, 10, encounter(fireBiome, 1, eliteSite(7)), 1, '火', 1)
  bStorm.temperature = 2
  bStorm.mods.storm = 1
  const fStorm = previewIntents(bStorm)[0]
  assert.equal(fStorm[1].actualTempDelta, 3, '爆燃飓风下火攻升温须累加为 +3 (+1 基础 +2 飓风)')

  const bCap = startBattle(bk, stats, 10, [enemy('火焰小鬼', 'wisp', 24, [[attack('火花弹', 5, '火')]])], 1, '火')
  bCap.temperature = 10
  const fCap = previewIntents(bCap)[0][0]
  assert.equal(fCap.actualTempDelta, 0, '场温 +10 上限时火攻实际升温为 0')
  assert.equal(fCap.tempCapped, true)

  // 8b. P1-2 + P2-3: Fireball splash killing 炙油甲虫 exploding back onto primary target must record EXACT single HP loss
  const bkFb = ['火球', '火焰箭', '魔力护盾', '寒冰锥'].map((n, i) => card(n, 'p1b' + i))
  const star = enemy('星象仪偶', 'golem', 40, [[attack('摆锤撞击', 8)]])
  star.formal = true
  const beetle = enemy('炙油甲虫', 'beast', 3, [[attack('啃咬', 5)]])
  beetle.formal = true
  const bFb = startBattle(bkFb, stats, 10, [star, beetle], 1, '火')
  bFb.target = 0
  assert(enqueue(bFb, 'p1b0'))
  const { sim: simFb } = assertForecastEqualsSettlement(bFb, 'p1-2-fireball-splash-beetle')
  const actualLost = 40 - simFb.enemies[0].hp
  assert.equal(actualLost, 19, '火球直伤 11 + 甲虫引爆 8 = 19')
  assert.equal(simFb.enemies[0].status['本轮失血'], actualLost, 'onEnemyHpLoss 不得重复累计主目标失血')

  // 8c. P2-1: Sentinel woken by round-end burn DoT in nextRound aligns 苏醒轮 = b.round - 1 and alternates R2 -> R3
  const bkDot = ['引火种', '魔力护盾', '斥力壁垒', '火焰箭'].map((n, i) => card(n, 'p2dot' + i))
  const sent = encounter(heavyBiome, 1, eliteSite(11))
  const bDot = startBattle(bkDot, { ...stats, shield: 60 }, 10, sent, 1, '重', 1)
  bDot.enemies[0].hp = 84 - 19
  bDot.enemies[0].status['累计失血'] = 19
  bDot.enemies[0].status['焚烧'] = 3
  resolve(bDot)
  nextRound(bDot)
  assert.equal(bDot.enemies[0].status['苏醒轮'], 1, 'R1→R2 轮末焚烧苏醒须对齐苏醒轮=1')
  assert.equal(bDot.enemies[0].intents[0].name, '铜石重锤', 'R2 首动为铜石重锤')
  resolve(bDot)
  nextRound(bDot)
  assert.equal(bDot.enemies[0].intents[0].name, '破壳震地', 'R3 正常轮转至破壳震地，不重复首行')

  // 8d. P2-2: Player-facing elite tooltip copy contains no code formula or internal revision note
  assert(!reactions['铜石守卫'].includes('min(') && !reactions['铜石守卫'].includes('max('), '铜石守卫浮卡文案不含代码公式')
  assert(!reactions['熔核锻造者'].includes('不附易碎'), '熔核锻造者浮卡文案不含内部修订注记')
}

// 9. End-to-end API smoke: ensure title/expedition clean after tests
if (view().phase !== 'title') {
  if (view().phase === 'battle') {
    act('retreat')
    if (view().phase === 'battle') act('retreat')
  }
  if (view().phase !== 'title') act('title')
}

console.log('通过：Phase 3A 拓本禁真界页、教学绝对隔离、火/魔/重3独体精英与9差异化普怪定向反例、200种子零偏差预报回归')
