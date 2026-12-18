import assert from 'node:assert/strict'
import { cardGlyphIcons } from '../src/game/types'
import { act, view } from '../src/game/api'
import { card, cardView, fusion, defs, mainElement } from '../src/game/cards'
import {
  startBattle,
  enqueue,
  undo,
  resolve,
  nextRound,
  incoming,
  enemy,
  guard,
  attack,
  enemyIntents,
  battleHand,
  hand,
} from '../src/game/combat'
import { makeAtlas, training, accessible, encounter } from '../src/game/atlas'
import { biomes } from '../src/game/biomes'
const stats = { mana: 6, purity: 0, thought: 3, memory: 10, shield: 20 }
const book = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球'].map((n, i) => card(n, String(i)))
const battle = startBattle(book, stats, 10, training(), 1, '')
for (const uid of ['0', '1', '2', '1', '1']) assert(enqueue(battle, uid))
assert.equal(battle.mana, 0)
undo(battle)
assert.equal(battle.mana, 2)
assert(enqueue(battle, '1'))
assert.equal(resolve(battle).length, 8)
assert.equal(battle.enemies[0].hp, 13)
assert.equal(battle.hp, 10)
assert.equal(battle.shield, 20)
assert.equal(battle.temperature, 4)
nextRound(battle)
assert.equal(battle.temperature, 3)
assert.equal(hand(battle)[0].name, '火球')
assert(enqueue(battle, '3'))
resolve(battle)
assert.equal(battle.enemies[0].hp, 0)
const damage = { hp: 10, shield: 4, block: 0 }
incoming(damage, 8)
incoming(damage, 8)
assert.equal(damage.hp, 1)
function combine(a: ReturnType<typeof card>, b: ReturnType<typeof card>) {
  const p = fusion(a, b)
  if (typeof p === 'string') throw Error(p)
  return p
}
assert.equal(combine(book[3], card('寒冰锥', 'x')).name, '热冲击')
const doubled = combine(book[3], card('二重唱', 'x'))
assert.equal(doubled.pages, 3)
assert.equal(doubled.cost, 4)
assert.equal(combine(doubled, card('蔓延', 'y')).pages, 5)
let arrow = book[1]
for (const expect of [80, 90, 95, 97.6]) {
  arrow = combine(arrow, card('火焰箭', 'x'))
  assert.equal(arrow.mix.火, expect)
}
function timing(names: string[], counts: number[], setup?: (b: ReturnType<typeof startBattle>) => void) {
  const cards = names.map((n, i) => card(n, String(i))),
    foes = counts.map((n, i) =>
      enemy('B' + (i + 1), '', 999, [[...Array.from({ length: n }, () => guard('格挡', 1))]]),
    )
  const b = startBattle(cards, stats, 10, foes, 1, '')
  b.queue = cards.map((c) => ({ uid: c.uid, aux: '', cost: 0, target: 0 }))
  setup?.(b)
  return resolve(b)
    .map((x) => (x.side === 'player' ? 'A' : x.actor))
    .join(',')
}
assert.equal(timing(Array(5).fill('斥力壁垒'), [4, 4, 2]), 'A,B1,B2,B3,A,B1,B2,B3,A,B1,B2,A,B1,B2,A')
assert.equal(timing(['光矢', '斥力壁垒', '斥力壁垒'], [2]), 'A,A,B1,A,B1')
assert.equal(
  timing(Array(5).fill('斥力壁垒'), [4], (b) => {
    b.enemies[0].status['冰冻'] = 34
  }),
  'A,B1,A,B1,A,B1,A,A,B1',
)
assert.equal(
  timing(Array(3).fill('斥力壁垒'), [2, 2, 1], (b) => {
    b.enemies[1].status['推迟'] = 1
  }),
  'A,B1,B3,A,B1,B2,A,B2',
)
assert.equal(Object.values(defs).filter((d) => !['token', 'law'].includes(d.pool)).length, 109)
for (const [name, d] of Object.entries(defs).filter(([, v]) => !['token', 'law'].includes(v.pool))) {
  assert(mainElement(d))
  const c = card(name, 'x')
  const b = startBattle([c], { ...stats, mana: 12 }, 10, training(), 1, '')
  b.queue = [{ uid: 'x', cost: 0, target: 0, aux: '' }]
  resolve(b)
  nextRound(b)
  assert(!JSON.stringify(b).includes(':null'), name)
}
for (let seed = 0; seed < 1000; seed++) {
  const atlas = makeAtlas(seed, biomes)
  assert.equal(new Set(atlas.map((f) => f.theme)).size, 3)
  assert.equal(new Set(atlas.map((f) => f.echo)).size, 3)
  assert(atlas.every((f) => !atlas.some((z) => z.theme === f.echo)))
  for (const f of atlas)
    for (const pocket of [false, true]) {
      const sites = pocket ? f.pocket : f.sites,
        reachable = new Set(accessible(f, pocket))
      if (!pocket) {
        assert.deepEqual([...new Set(sites.map(s=>s.y))], Array.from({length:12},(_,i)=>i/11))
        assert.deepEqual(sites.filter(s=>s.y===10/11).map(s=>s.kind),['camp','camp'])
        const byId = new Map(sites.map(s=>[s.id,s]))
        function checkRoute(id:string, counts:number[]) {
          const site=byId.get(id)!
          if(site.kind==='boss') {
            assert(counts.every((n,i)=>n >= [4,1,2,2][i] && n <= [7,4,4,4][i]), String(counts))
            return
          }
          assert(site.links.length>0)
          const k=site.kind==='battle'?0:site.kind==='elite'?1:site.kind==='camp'?2:3
          counts[k]++
          for(const to of site.links) {
            assert.equal(Math.round(byId.get(to)!.y*11),Math.round(site.y*11)+1)
            checkRoute(to,counts)
          }
          counts[k]--
        }
        for(const start of reachable) checkRoute(start,[0,0,0,0])
      }
      for (const n of sites) {
        assert(reachable.has(n.id))
        for (const id of n.links) reachable.add(id)
      }
      assert.equal(sites.at(-1)?.kind, pocket ? 'camp' : 'boss')
    }
}
console.log('通过：v5 教学八拍、二段斩杀、破盾、多怪调度、融合、109 张卡基础结算、1000 个种子地图连通性')
const routes = [
  ['火球', '寒冰锥', '热冲击'],
  ['偏转磁场', '寒冰锥', '超导寒流'],
  ['天火印记', '闪电箭', '等离子弧'],
  ['折射光束', '引火种', '聚光射线'],
  ['黑洞坠击', '引火种', '熔岩陨星'],
  ['连环震击', '重力压制', '坍缩重锤'],
  ['法术反制', '光矢', '折射光幕'],
  ['火球', '风刃', '爆燃飓风'],
  ['剧蚀爆发', '顺风步', '酸雾风暴'],
  ['天火印记', '酸液滴', '炽腐火毒'],
  ['暴风雪幕', '酸液滴', '冻蚀霜毒'],
  ['过载雷矛', '光矢', '电磁脉冲'],
  ['引力塌陷', '酸液滴', '压蚀坍塌'],
  ['等离子弧', '顺风步', '等离子风暴'],
]
for (const [a, b, result] of routes) assert.equal(combine(card(a, 'a'), card(b, 'b')).name, result)
assert.equal(timing(['法术反制', '斥力壁垒'], [1]), 'A,B1,A')
console.log('通过：14 条推荐创造配方、反制的非快速拍位')
assert.equal(
  timing(['极寒凝视', '斥力壁垒', '斥力壁垒'], [3], (b) => {
    b.enemies[0].status['冰冻'] = 55
  }),
  'A,A,A,B1',
)
assert.equal(
  timing(['冰封仪式', '斥力壁垒'], [3], (b) => {
    b.temperature = -6
    b.enemies[0].status['冰冻'] = 90
  }),
  'A,A',
)
assert.equal(
  timing(['斥力壁垒', '闪电箭', '斥力壁垒'], [2], (b) => {
    b.enemies[0].status['麻痹'] = 90
  }),
  'A,B1,A,A,B1',
)
assert.equal(
  timing(['闪电箭', '斥力壁垒'], [2], (b) => {
    b.mods.surge = 1
    b.enemies[0].status['麻痹'] = 90
    b.enemies[0].status['电涌'] = 4
  }),
  'A,A,B1',
)
const anchor = startBattle(book, stats, 10, training(), 1, '')
const lawPage = card('力域界页', 'law')
lawPage.charges = 2
anchor.book.unshift(lawPage)
assert(enqueue(anchor, lawPage.uid))
assert.equal(resolve(anchor)[0].side, 'world')
assert.equal(anchor.shield, 20)
assert.equal(anchor.echoSpent, true)
assert.equal(anchor.rules, '力')
assert.equal(lawPage.charges, 1)
const blocked = structuredClone(battle)
blocked.hp = 10
blocked.shield = 1
blocked.block = 7
incoming(blocked, 30)
assert.equal(blocked.hp, 9)
console.log('通过：冻结推末、冰封清队、麻痹顺延、短路销牌、残响抢先格挡')

for (const d of biomes)
  for (const level of [1, 2, 3])
    for (const kind of ['battle', 'elite', 'boss'] as const) {
      for (let variant = 0; variant < 12; variant++) {
        const enemies = encounter(d, level, { kind, id: 'sample', x: 0, y: 0, links: [], variant })
        assert(enemies.length >= 1 && enemies.length <= 3)
        const b = startBattle(book, stats, 10, enemies, level, d.element)
        for (let i = 0; i < 4 && b.hp > 0; i++) {
          resolve(b)
          nextRound(b)
        }
        assert(Number.isFinite(b.hp) && enemies.every((e) => Number.isFinite(e.hp)))
      }
    }
console.log('通过：九域三级普通/精英/层主，共 972 个遭遇配置')

// 三张研习牌的得失须在相同敌阵内随时机、目标和是否完全格挡改变。
function duel(name: string, script: ReturnType<typeof enemy>['script'], hits = 0, temp = 0, stun = 0) {
  const actors = [
    enemy('左', 'golem', 60, structuredClone(script)),
    enemy('右', 'wisp', 60, structuredClone(script)),
  ]
  const fight = startBattle([card(name, 'mark')], stats, 10, actors, 2, '')
  fight.temperature = temp
  fight.block = hits
  actors[0].status['麻痹'] = stun
  assert(enqueue(fight, 'mark'))
  resolve(fight)
  return fight
}
const idle = [[guard('静候', 0)]]
const strike = [[{ name: '试探', kind: 'attack' as const, value: 7 }]]
assert(duel('沸点分流', idle, 0, 2).enemies.every((e) => e.hp < 60))
assert(duel('沸点分流', idle, 0, 0).enemies.every((e) => e.hp === 60))
assert.equal(duel('沸点分流', idle, 0, -2).temperature, 0)
assert(duel('接地回路', strike, 0, 0, 25).enemies[0].deferred?.length === 1)
assert.equal(duel('接地回路', strike, 0, 0, 0).enemies[0].hp, 60)
assert.equal(duel('架返印', strike).enemies[0].hp, 60)
assert.equal(duel('架返印', strike, 1).enemies[0].hp, 41)
assert.equal(duel('架返印', strike, 40).enemies[1].hp, 60)
assert.equal(duel('架返印', [[{ ...strike[0][0], trait: 'pierce' }]], 40).enemies[0].hp, 60)
console.log('通过：温差群攻、蓄电与延期、点名招架和穿挡反例')

// Goal 1. Exercise the same read-only projection and commands as the UI.
for (const name of Object.keys(defs)) {
  const c = card(name, 'sample')
  const v = cardView(c, '')
  assert(v.shortEffect.length >= 8 && v.shortEffect.length <= 30, name + '：' + v.shortEffect)
  assert(!/undefined|NaN|\[object/.test(v.shortEffect))
  assert.equal(v.baseName, name)
  assert.equal(v.baseCost, c.cost)
  assert.equal(v.materialEffect, defs[name].material)
  assert.equal(v.castCount, 0)
}
assert.equal(Object.values(defs).filter((d) => d.pool === 'token').length, 4)
assert.equal(Object.values(defs).filter((d) => d.pool === 'law').length, 9)
const fused = combine(combine(card('火球', 'a'), card('火焰箭', 'b')), card('瞬光引', 'c'))
const face = cardView(fused, '')
assert(face.isQuick && face.shortEffect.includes('瞬发') && face.shortEffect.includes('13(单14)伤'))
assert.equal(face.baseName, '火球')
assert.deepEqual(face.handles, ['瞬发'])
const transformations = startBattle(
  [card('冰刃蓄凝', 'ice'), card('火球', 'other'), card('天火印记', 'sky')], stats, 10, training(), 1, '',
)
transformations.anchors = ['sky']
transformations.mods.bladeice = transformations.mods.skysky = 1
const variants = battleHand(transformations)
assert.deepEqual(variants.map((v) => [v.name, v.baseName]), [['碎冰绝杀', '冰刃蓄凝'], ['天火降临', '天火印记']])
assert(variants[0].shortEffect.includes('25%') && variants[1].shortEffect.includes('群16伤'))

let savedGame = ''
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: () => savedGame,
  setItem(key: string, value: string) {
    assert.equal(key, 'mage-path.expedition.v1')
    savedGame = value
  },
} })
Object.defineProperty(globalThis, 'location', { configurable: true, value: { search: '?seed=1' } })
function battleView() {
  const b = view().battle
  assert(b)
  return b
}
function play(baseName: string) {
  const c = battleView().hand.find((x) => x.baseName === baseName)
  assert(c && !c.disabled)
  act(c.id)
}
function rejected(...actions: string[]) {
  const before = savedGame
  for (const a of actions) {
    act(a)
    assert.equal(savedGame, before, '教学应拦截 ' + a)
  }
}
const guide = () => view().tutorialGuide!
function expectGuide(step: string, ...actions: string[]) {
  assert.equal(guide().stepId, step)
  assert(guide().strict)
  assert.deepEqual(guide().highlightActions, actions)
}
function tutorialMap(current: number) {
  assert.equal(view().phase, 'map')
  assert.deepEqual(view().nodes.map(n => n.status), [0,1,2,3].map(i => i < current ? 'visited' : i === current ? 'open' : 'locked'))
  assert.deepEqual(view().nodes.map(n => !n.disabled), [0,1,2,3].map(i => i === current))
  expectGuide('map:t' + current, 'node:t' + current)
}
act('legacy')
tutorialMap(0)
assert.deepEqual(view().nodes.map(n => [n.x, n.y, n.links]), [
  [.46,0,['node:t1']], [.56,1/3,['node:t2']], [.45,2/3,['node:t3']], [.5,1,[]],
])
assert(!view().choices.some(c => c.id.startsWith('path:') || c.id === 'spar'))
assert(view().choices.find(c => c.id === 'study')?.disabled)
rejected('study', 'path:thermal', 'node:t1', 'node:s0-0', 'spar')
act('title')
act('continue')
tutorialMap(0)
act('node:t0')
const initialAtlas = JSON.parse(savedGame).floors
assert.deepEqual(initialAtlas, makeAtlas(1, biomes))
const tutorialIds = JSON.parse(savedGame).tutorialIds
expectGuide('battle:t0', 'cast:' + tutorialIds.barrier)
rejected('cast:' + tutorialIds.bookFirebolt, 'resolve', 'undo', 'clear', 'retreat', 'sound', 'title')
assert(battleView().actions.primary.disabled && battleView().actions.danger.disabled)
assert(battleView().hand.filter(c => !c.disabled).every(c => c.uid === tutorialIds.barrier))
for (const name of ['斥力壁垒', '火焰箭', '烈焰封锁', '火焰箭', '火焰箭']) play(name)
const teaching = battleView(), window = teaching.bookWindow
assert.equal(teaching.encounterKind, 'tutorial')
assert.equal(teaching.rulesElement, undefined)
assert.equal(teaching.spentMana, 6)
assert.deepEqual(teaching.queue.map((q) => q.cost), [1, 0, 2, 1, 2])
assert.deepEqual(teaching.queue.map((q) => q.seq), [1, 2, 3, 4, 5])
assert(teaching.queue.every((q) => q.targetIndex === 0 && q.targetName === '凝胶史莱姆' && !q.locked))
assert.deepEqual(teaching.hand.map((c) => c.castCount), [1, 3, 1])
assert.deepEqual(teaching.hand.map((c) => c.bookIndex), [0, 1, 2])
assert.deepEqual(window.currentIndices, [0, 1, 2])
assert.deepEqual(window.nextIndices, [3, 0, 1])
assert.deepEqual([window.pointer, window.nextPointer, window.windowWidth, window.activeWidth], [0, 3, 3, 3])
assert.equal(window.totalCards, 4)
assert.equal(window.usedPages, window.slots.reduce((n, s) => n + s.pages, 0))
assert.equal(window.capacityPages, stats.memory)
assert.deepEqual(window.slots.map((s) => s.inNext), [true, true, false, true])
const intents = teaching.enemies[0].intents
assert.deepEqual(intents.map((i) => i.text), teaching.enemies[0].intent)
assert.deepEqual(intents.map((i) => [i.index, i.kind, i.effectiveValue, i.effectiveHits]),
  [[0, 'attack', 7, 1], [1, 'block', 4, 1], [2, 'heal', 6, 1]])
assert.deepEqual(view().choices.map((c) => c.id), ['resolve', 'undo', 'clear', 'retreat'])
assert.equal(teaching.actions.primary.id, 'resolve')
assert.deepEqual(teaching.actions.secondary.map((c) => c.id), ['undo', 'clear'])
assert.deepEqual(teaching.actions.tactical, [])
assert.equal(teaching.actions.danger.id, 'retreat')
assert(!teaching.actions.danger.confirming && !teaching.actions.danger.isSparring)
assert.equal(teaching.timeline.length, 9)
const moves = teaching.timeline.slice(0, 8)
assert.deepEqual(moves.map((b) => b.actionKind), ['block', 'attack', 'attack', 'block', 'attack', 'heal', 'attack', 'attack'])
assert.deepEqual(moves.filter((b) => b.side === 'player').map((b) => b.queueIndex), [0, 1, 2, 3, 4])
assert.deepEqual(moves.filter((b) => b.side === 'enemy').map((b) => b.intentIndex), [0, 1, 2])
for (const [i, beat] of teaching.timeline.entries()) {
  assert.equal(beat.stepIndex, i)
  assert.equal(beat.sourceSide, beat.side)
  assert(beat.before && beat.after && Array.isArray(beat.popups))
  if (i) assert.deepEqual(beat.before, teaching.timeline[i - 1].after)
  if (beat.queueIndex !== undefined) assert.equal(beat.sourceCardUid, teaching.queue[beat.queueIndex].uid)
}
assert(moves[5].popups?.some((p) => p.kind === 'blocked_heal' && p.targetIndex === 0 && p.amount === 6))
assert(moves[5].before?.enemies[0].statuses.some((s) => s.key === '禁疗' && s.tone === 'seal'))
const rotate = teaching.timeline[8]
assert.equal(rotate.turnStart, true)
assert.equal(rotate.name, '书页轮转')
assert.equal(rotate.actionKind, 'round')
assert.equal(rotate.after!.temperature, teaching.forecastData.temperature)
assert.equal(teaching.forecastData.enemies[0].hp, 13)
const untouched = savedGame
assert.deepEqual(battleView(), teaching)
assert.equal(savedGame, untouched)
act('resolve')
assert.deepEqual(battleView().last, teaching.timeline)
assert.equal(battleView().temperature, teaching.forecastData.temperature)
assert.equal(JSON.parse(savedGame).version, 1)
assert(!('before' in JSON.parse(savedGame).battle.last[0]))
const oldTutorial = JSON.parse(savedGame)
delete oldTutorial.tutorialFloor
delete oldTutorial.tutorialStep
delete oldTutorial.tutorialIds
oldTutorial.node = ''
delete oldTutorial.playerLevel
delete oldTutorial.xp
delete oldTutorial.xpNext
oldTutorial.battle.enemies[0].intents[0].tier = '无'
rejected('rehearse', 'retreat', 'resolve')
play('火球')
assert.equal(battleView().timeline.at(-1)?.terminatesBattle, 'win')
act('resolve')
expectGuide('reward:t0','take:0')
assert.equal(guide().calloutTag,'战后掉落 · 新等阶【式】')
assert.deepEqual(view().choices.slice(0,3).map(c=>c.label),['燃烬仪式','炎幕蒸腾','引火种'])
rejected('skip','take:1','map')
act('take:0')
tutorialMap(1)
const loot = JSON.parse(savedGame)
assert.equal(loot.points, 0)
assert.deepEqual([view().hp, view().stats.shield], [10,20])
async function verifyTutorialStudyAndBattles() {
  const {fireball, bookFirebolt, colFirebolt, ice, barrier} = loot.tutorialIds
  assert.deepEqual(loot.cards.filter((c: {uid: string}) => !loot.book.includes(c.uid)).map((c: {name: string}) => c.name), ['燃烬仪式','火焰箭','寒冰锥'])
  act('node:t1')
  assert.equal(view().sanctuary!.key,'tutorial')
  expectGuide('sanctuary:meditate','sanctuary:meditate')
  rejected('sanctuary:draw:阵','sanctuary:study','sanctuary:leave')
  act('sanctuary:meditate')
  assert.deepEqual([view().playerLevel,view().xp,view().stats.shield],[2,25,22])
  act('sanctuary:study')
  const study = () => view().study!
  expectGuide('study:grow','grow:mana')
  assert.deepEqual(study().stats.map(s => [s.canUpgrade, !!s.disabled]), [[true,false],[false,true],[false,true],[false,true]])
  rejected('grow:purity','map','book:up','book:fuse','select:' + fireball)
  act('grow:mana')
  assert.deepEqual([view().stats.mana, study().points], [7,0])
  expectGuide('study:book','study:pick-book:' + fireball)
  assert.equal(guide().highlightDropIndex, 0)
  rejected('book:move:0-1','book:move:3-4','map','book:fuse','book:up','select:' + bookFirebolt)

  // A freshly evaluated API module reads the v1 JSON through its normal startup/continue route.
  const studyCheckpoint = savedGame
  const restored = await import('../src/game/api.ts?study-reload')
  restored.act('continue')
  assert.deepEqual(restored.view(), view())
  restored.act('select:' + fireball)
  assert.deepEqual(restored.view().tutorialGuide!.highlightActions, ['study:pick-book:' + fireball,'book:up'])
  restored.act('book:up')
  assert.equal(restored.view().study!.book[2].uid, fireball)
  assert.equal(restored.view().tutorialGuide!.stepId, 'study:book')
  restored.act('book:up')
  restored.act('book:up')
  assert.equal(restored.view().tutorialGuide!.stepId, 'study:fuse-normal')
  savedGame = studyCheckpoint
  act('book:move:3-0')
  assert.equal(study().book[0].uid, fireball)
  async function guidedFusion(step: string, base: string, material: string, creation: boolean) {
    expectGuide(step, 'study:pick-book:' + base)
    assert(!study().selected && !study().material)
    rejected('map', 'book:fuse', 'study:pick-col:' + material, 'study:pick-book:' + (creation ? bookFirebolt : fireball))
    act(creation ? 'select:' + base : 'study:pick-book:' + base)
    expectGuide(step, 'study:pick-col:' + material)
    assert.deepEqual(study().collection.filter(c => !c.disabled).map(c => c.uid), [material])
    rejected('book:material','study:swap-fusion','map','book:fuse')
    act(creation ? 'study:pick-col:' + material : 'select:' + material)
    expectGuide(step, 'book:fuse')
    const preview = study().fusionPreview!
    assert(preview.valid)
    assert.equal(preview.isCreation, creation)
    assert.equal(preview.product!.uid, base)
    assert.deepEqual([preview.product!.name, preview.product!.pages, preview.product!.fatigue],
      creation ? ['热冲击',2,0] : ['火焰箭✦',2,1])
    if (!creation) {
      assert.equal(preview.finalTokens!.find(t => t.icon === 'dmg')?.deltaBadge, '+1')
      assert.equal(preview.finalMix!.find(m => m.element === '火')?.delta, 20)
    }
    rejected('map', 'select:' + material)
    if (creation) {
      const reloaded = await import('../src/game/api.ts?fusion-reload')
      reloaded.act('continue')
      assert.deepEqual(reloaded.view(), view())
      reloaded.act('book:fuse')
      assert.equal(reloaded.view().tutorialGuide!.stepId, 'study:equip-ritual')
    }
    assert.equal(guide().anchor.kind,'study-fusion')
    act('book:fuse')
    assert.equal(study().fusesLeft,creation?0:1)
    assert(!study().collection.some(c => c.uid === material))
  }
  await guidedFusion('study:fuse-normal', bookFirebolt, colFirebolt, false)
  await guidedFusion('study:fuse-variant', fireball, ice, true)
  assert(!study().canFuse)
  act('book:add:' + loot.tutorialIds.ritual)
  assert.equal(study().used,9)
  expectGuide('study:return','map')
  act('map')
  expectGuide('sanctuary:leave','sanctuary:leave')
  act('sanctuary:leave')
  tutorialMap(2)
  assert.deepEqual(view().nodes.map(n=>[n.monsterName,n.monsterCount]),[['凝胶史莱姆',1],[undefined,undefined],['熔核锻造者',2],['铜石守卫',2]])
  act('node:t2')
  const group = battleView()
  assert.deepEqual(group.enemies.map(e => [e.label, e.hp]), [['熔核锻造者',37],['火焰小鬼',19]])
  assert.equal(group.encounterKind,'tutorial')
  assert.equal(group.enemies[0].element,'火')
  assert.equal(group.rulesElement,undefined)
  assert.deepEqual([view().hp,group.shield,group.mana],[10,22,7])
  const step = (id:string) => { expectGuide('battle:t2',id); act(id) }
  rejected('resolve','target:1','retreat')
  for(const id of ['cast:'+barrier,'target:1','cast:'+bookFirebolt,'cast:'+fireball,'target:0','cast:'+bookFirebolt,'cast:'+bookFirebolt]) step(id)
  const hammer = battleView().timeline.find(t=>t.name==='熔铁重锤')!
  assert.deepEqual([hammer.after!.hp,hammer.after!.shield],[10,14])
  const crushing = battleView().timeline.find(t=>t.name==='铁砧压击')!
  assert.deepEqual([crushing.after!.hp,crushing.after!.shield],[9,0])
  step('resolve')
  assert.equal(view().hp,9)
  assert.equal(battleView().shield,0)
  assert.equal(guide().anchor.kind,'top-vitals')
  assert.deepEqual(battleView().hand.map(c=>c.name),['烈焰封锁','燃烬仪式','热冲击'])
  for(const uid of [tutorialIds.seal,loot.tutorialIds.ritual,fireball]) step('cast:'+uid)
  assert.deepEqual(battleView().enemies[0].intents.map(i => i.name), ['铸甲蓄锤', '熔铁重锤'])
  assert(battleView().timeline.some(t => t.name === '铸甲蓄锤' && t.queueEffects?.some(e => e.kind === 'delay' && e.intentIndex === 1)))
  assert(!battleView().timeline.some(t => t.name === '熔铁重锤'))
  const last=battleView().timeline.at(-1)!
  assert.equal(last.name,'热冲击')
  assert.deepEqual([last.terminatesBattle,last.after!.hp,last.after!.shield],['win',9,0])
  step('resolve')
  expectGuide('reward:t2','take:0')
  assert.deepEqual([view().hp,view().playerLevel,view().stats.shield],[9,4,26])
  assert.equal(view().choices[0].label,'源魔永恒阵')
  act('take:0')
  function finishFight() {
    for (let i = 0; view().phase === 'battle' && i < 15; i++) {
      const foes = battleView().enemies.filter(e => !e.defeated)
      act(foes.at(-1)!.id)
      for (const name of ['源魔永恒阵','斥力壁垒','火焰箭','燃烬仪式','热冲击','火焰箭','火焰箭','火焰箭']) {
        const c = battleView().hand.find(c => c.baseName === name && !c.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }
  }
  tutorialMap(3)
  const counterUid = JSON.parse(savedGame).tutorialIds.counter
  assert.equal(JSON.parse(savedGame).book[0], counterUid)
  act('node:t3')
  expectGuide('battle:t3','target:1')
  assert.equal(battleView().bookWindow.usedPages, 13)
  assert.deepEqual(battleView().hand.map(c=>c.name),['法术反制','源魔永恒阵','斥力壁垒'])
  assert.deepEqual(battleView().enemies.map(e => [e.label,e.hp]), [['铜石守卫',42],['火焰小鬼',24]])
  assert(battleView().enemies[0].intents.every(i => i.tier === '物理'))
  assert.equal(battleView().enemies[1].intents[0].tier, '术')
  rejected('cast:' + counterUid, 'resolve', 'target:0')
  act('target:1')
  expectGuide('battle:t3','cast:' + counterUid)
  rejected('resolve','target:0','cast:' + barrier)
  play('法术反制')
  assert(!guide().strict)
  assert.equal(battleView().enemies[1].intents[0].name, '爆裂火球')
  assert.equal(battleView().mana, 6)
  assert.equal(battleView().queue[0].cost, 1)
  assert(battleView().enemies[1].intents[0].previewCancelled)
  assert(!battleView().enemies[0].intents.some(i => i.previewCancelled))
  act('undo')
  expectGuide('battle:t3','cast:' + counterUid)
  play('法术反制')
  act('resolve')
  assert(!guide().strict)
  assert.deepEqual(battleView().hand.map(c=>c.name),['热冲击','火焰箭✦','燃烬仪式'])
  for (let i = 0; view().phase === 'battle' && i < 20; i++) act('resolve')
  expectGuide('retry:t3','rehearse')
  act('rehearse')
  expectGuide('battle:t3','target:1')
  act('target:1')
  play('法术反制')
  finishFight()
  expectGuide('clear','tutorial:complete')
  assert.equal(view().title, '序章通关 · 研习有成')
  assert(guide().stations.every(s => s.status === 'done'))
  rejected('map','node:s0-0','event:leave','expedition')
  act('tutorial:complete')
  assert(!view().tutorialGuide)
  const formal = JSON.parse(savedGame)
  assert.deepEqual(formal.floors, initialAtlas)
  assert.deepEqual([formal.version,formal.training,formal.level,formal.wins,formal.entered,formal.node,formal.hp,formal.inRift],
    [1,false,1,0,0,'',10,false])
  assert(view().nodes.every(n => n.id.startsWith('node:s')))
  assert(!view().choices.some(c => c.id.startsWith('path:')))
  const legacySnap = savedGame
  for (const pid of ['path:thermal', 'path:current', 'path:riposte']) {
    act(pid)
    assert.equal(savedGame, legacySnap)
  }
  assert.equal(formal.cards.find((c: {uid: string}) => c.uid === counterUid).cost, 2)
  assert.deepEqual(formal.book.map((id:string)=>formal.cards.find((c: {uid:string})=>c.uid===id).name), ['法术反制','源魔永恒阵','斥力壁垒','热冲击','火焰箭','燃烬仪式'])
  act('title')
  console.log('通过：4 站固定教学、严格动作白名单、两种调序与双融合、精英破盾至 9 血、阵牌与反制取消、v1 重载及正式星图交接')

  // A pre-route v1 tutorial still offers its original reward, study and sparring.
  savedGame = JSON.stringify(oldTutorial)
  const legacy = await import('../src/game/api.ts?legacy-reload')
  legacy.act('continue')
  assert(!legacy.view().tutorialGuide)
  assert.equal(legacy.view().battle!.enemies[0].intents[0].tier,'物理')
  assert(legacy.view().battle!.actions.tactical.some(c => c.id === 'rehearse'))
  legacy.act('cast:' + fireball)
  legacy.act('resolve')
  assert.equal(legacy.view().phase, 'reward')
  for (const id of ['skip','map','spar','target:1','cast:' + bookFirebolt,'target:0','cast:' + bookFirebolt]) legacy.act(id)
  const spar = legacy.view().battle!
  assert.equal(spar.encounterKind, 'sparring')
  assert(spar.actions.danger.isSparring)
  assert.deepEqual(spar.queue.map((q) => q.targetIndex), [1, 0])
  assert.deepEqual(spar.timeline.filter((b) => b.side === 'player').map((b) => b.targetIndices), [[1], [0]])
  legacy.act('retreat')
}
await verifyTutorialStudyAndBattles()

// Original intent slots survive cancelling the first of two identically named intents.
const foe = enemy('书灵', '', 60, [[attack('同名', 4, '魔'), attack('同名', 7)]])
const cancel = startBattle([card('法术反制', 'c')], stats, 10, [foe], 1, '魔')
assert(enqueue(cancel, 'c'))
const beats = resolve(cancel)
assert(beats[0].popups?.some((p) => p.kind === 'counter'))
assert.equal(beats[1].intentIndex, 1)
assert.equal(beats[1].sourceIndex, 0)
assert(duel('架返印', strike, 1).last.some((b) => b.popups?.some((p) => p.kind === 'parry')))
const imp = enemy('火焰小鬼', '', 50, [[attack('火攻', 12, '火'), guard('盾', 12)]])
const traits = startBattle(book, stats, 10, [imp], 2, '电')
traits.temperature = 5
imp.power = 2
imp.status = { 虚弱: 1, 炫目: 1, 易碎: 1, 重压: 1, 侵蚀: 3 }
const [fire, shield] = enemyIntents(traits, imp)
assert.equal(fire.effectiveValue, Math.floor(14 * 1.2 * 1.25 * .75 * .75))
assert.equal(fire.effectiveHits, 2)
assert.equal(shield.effectiveValue, 2)
traits.rules = '魔'
assert.equal(enemyIntents(traits, imp)[0].effectiveValue, Math.floor(16 * 1.25 * .75 * .75))

// Enter a real first-floor room in each realm, then compare the forecast with dispatch.
const seen = new Set<string>()
for (let seed = 1; seen.size < biomes.length && seed <= 200; seed++) {
  location.search = '?seed=' + seed
  act('expedition')
  const cand = view().gift!.floor1Preview.find((c) => !seen.has(c.element))
  if (!cand) {
    act('title')
    continue
  }
  const realm = cand.element
  seen.add(realm)
  act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
  act(cand.actionId)
  const node = view().nodes.find((n) => n.status === 'open' && n.kind === 'battle')!
  act(node.id)
  const b = battleView()
  assert.equal(b.rulesElement, realm)
  assert.equal(b.encounterKind, 'battle')
  assert.deepEqual(b.bookPages!.map(c => c.uid), b.bookWindow.slots.map(c => c.uid))
  assert(b.bookPages!.every((c, i) => !c.id && c.bookIndex === i))
  if (seen.size === 1) {
    play('斥力壁垒')
    play('火焰箭')
    const before = battleView(), beforeSave = savedGame
    for (const invalid of ['order:-1:0', 'order:0:9', 'order:1:0:1', 'order::0']) {
      act(invalid)
      assert.match(view().message, /队列/)
      assert.equal(savedGame, beforeSave)
      assert.deepEqual(battleView(), before)
    }
    act('order:1:0')
    assert.deepEqual(battleView().queue.map(q => q.baseName), ['火焰箭', '斥力壁垒'])
    assert.doesNotMatch(view().message, /请选择队列/)
    act('clear')
    assert.equal(battleView().mana, b.mana)
  }
  assert(b.enemies.every((e) => e.intents.every((i) => Number.isFinite(i.effectiveValue)
    && i.forecastDelta === i.effectiveValue - i.value)))
  const predicted = b.forecastData
  act('resolve')
  const next = battleView()
  assert.equal(predicted.nextMana, next.mana)
  assert.equal(predicted.nextManaBonus, next.mana - next.maxMana)
  assert.deepEqual([view().hp, next.shield, next.block, next.temperature],
    [predicted.hp, predicted.shield, predicted.block, predicted.temperature])
  assert.deepEqual(next.enemies.map((e) => e.hp), predicted.enemies.map((e) => e.hp))
  act('retreat')
  assert(battleView().actions.danger.confirming)
  act('retreat')
}
assert.equal(seen.size, 9)
console.log('通过：Goal 1 全牌摘要、教学八拍及轮转、实扣魔力、双敌选敌、反制槽位、架返与九域实战预报')

// The preview boundary is the action slot another ordinary card would occupy.
act('legacy')
act('node:t0')
const slimeStates = () => battleView().enemies[0].intents.map(i => i.previewState)
assert.deepEqual(slimeStates(), ['next', 'upcoming', 'upcoming'])
play('斥力壁垒')
assert.deepEqual(slimeStates(), ['passed', 'next', 'upcoming'])
play('火焰箭')
assert.deepEqual(slimeStates(), ['passed', 'passed', 'next'])
assert.match(battleView().nextClashGuide!, /再生术/)
play('烈焰封锁')
play('火焰箭')
play('火焰箭')
act('resolve')
play('火球')
act('resolve')
act('take:0')
act('title')

function previewFight(name: string) {
  const moves = [attack('第一动', 1, '冰'), guard('第二动', 1), attack('第三动', 1)]
  const b = startBattle([card(name, 'spell')], stats, 10,
    [enemy('测试', '', 100, [moves]), enemy('副手', '', 100, [structuredClone(moves)])], 1, '')
  assert(enqueue(b, 'spell'))
  return b
}
const quickFight = previewFight('光矢')
assert(quickFight.enemies.every(e => enemyIntents(quickFight, e)[0].previewState === 'next'))
const delayed = previewFight('闪电箭')
delayed.enemies[0].status['麻痹'] = 95
let projected = enemyIntents(delayed, delayed.enemies[0])
assert.equal(projected[0].previewState, 'next')
assert(projected[0].previewDelayed)
assert.equal(enemyIntents(delayed, delayed.enemies[1])[1].previewState, 'next')
assert(resolve(delayed)[0].queueEffects?.some(e => e.kind === 'delay' && e.element === '电' && e.intentIndex === 0))
const icy = previewFight('斥力壁垒')
icy.enemies[0].status['冰冻'] = 100
assert(resolve(icy).some(b => b.side === 'enemy' && b.queueEffects?.some(e =>
  e.kind === 'delay' && e.element === '冰' && e.enemyIndex === 0 && e.intentIndex === 1)))
for (const [name, kind] of [['冰封仪式', 'ice_seal'], ['极寒凝视', 'freeze']] as const) {
  const b = previewFight(name)
  b.temperature = -6
  b.enemies[0].status['冰冻'] = kind === 'ice_seal' ? 90 : 55
  const intents = enemyIntents(b, b.enemies[0])
  assert(intents.every(i => i.previewFrozen))
  assert(intents.slice(1).every(i => i.previewCancelled))
  assert.equal(intents[0].previewState, kind === 'ice_seal' ? 'cancelled' : 'next')
  assert(resolve(b)[0].queueEffects?.some(e => e.kind === kind && e.enemyIndex === 0))
}
for (const [name, kind] of [['法术反制', 'cancel'], ['接地回路', 'defer'], ['闪电箭', 'short_circuit']] as const) {
  const b = previewFight(name)
  b.enemies[0].status = { 麻痹: 95, 电涌: 4 }
  b.mods.surge = 1
  const face = enemyIntents(b, b.enemies[0])[0]
  assert.equal(face.previewState, kind === 'defer' ? 'delayed' : 'cancelled')
  assert(resolve(b)[0].queueEffects?.some(e => e.kind === kind && e.enemyIndex === 0 && e.intentIndex === 0))
}
const swapped = previewFight('幻光迷惑')
swapped.queue[0].swap = [0, 2]
projected = enemyIntents(swapped, swapped.enemies[0])
assert.deepEqual(projected.map(i => i.previewOrder), [3, 2, 1])
const swappedBeats = resolve(swapped)
assert(swappedBeats[0].queueEffects?.some(e => e.kind === 'swap' && e.intentIndex === 0 && e.intentIndexB === 2))
assert.deepEqual(swappedBeats.filter(b => b.sourceIndex === 0).map(b => b.intentIndex), [2, 1, 0])
const heater = previewFight('光矢')
heater.enemies[0].intents = [{ kind: 'charge', name: '蓄温', value: 0, trait: 'heat' }]
assert.equal(enemyIntents(heater, heater.enemies[0])[0].shortEffect, '升温+2')

act('expedition')
act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
act('realm:0')
act('study')
const library = () => view().study!
const original = library().book.map(c => c.uid)
act('book:move:0-2')
assert.deepEqual(library().book.map(c => c.uid), [original[1], original[2], original[0], ...original.slice(3)])
act('book:move:999-0')
assert.equal(library().book[2].uid, original[0])
const fireball = library().book.find(c => c.baseName === '火球')!
const ice = library().collection.find(c => c.baseName === '寒冰锥')!
act('study:pick-book:' + fireball.uid)
act('study:pick-col:' + ice.uid)
assert(!library().canFuse && !library().inSanctuary)
assert.match(view().choices.find(c=>c.id==='book:fuse')!.disabled!,/魔力之地/)
rejected('book:fuse')
const creation = library().fusionPreview!
assert(creation.valid && creation.isCreation && creation.product?.baseName === '热冲击')
assert(creation.diffs.some(d => d.label === '形态' && d.tone === 'creation'))
act('study:swap-fusion')
assert.equal(library().fusionBaseSide, 'collection')
assert.equal(library().bookSelected?.uid, fireball.uid)
assert.equal(library().collectionSelected?.uid, ice.uid)
act('study:pick-book:' + fireball.uid)
assert.equal(library().fusionPreview?.material.uid, ice.uid)
const bolt = library().book.find(c => c.baseName === '火焰箭')!
act('book:remove:' + bolt.uid)
act('study:pick-col:' + bolt.uid)
const ordinary = library().fusionPreview!
assert(ordinary.valid && !ordinary.isCreation)
for (const label of ['费用', '页数', '直伤']) assert(ordinary.diffs.some(d => d.label === label))
const direct = ordinary.diffs.find(d => d.label === '直伤')!
assert.equal(Number(direct.after) - Number(direct.before), 2)
assert.equal(ordinary.projectedPages, library().used + ordinary.product!.pages - fireball.pages)
act('book:add:' + bolt.uid)
assert.equal(library().selected?.uid, fireball.uid)
assert.deepEqual(library().startingWindowIndices, [0, 1, 2])
console.log('通过：下一张交锋、七类队列动效、意图原槽位、书房拖拽与双侧融合差值')

// Lethal damage and a broken charge prevent the original intent from firing.
const lethal = previewFight('火焰箭')
lethal.enemies[0].hp = 1
assert(enemyIntents(lethal, lethal.enemies[0]).every(i => i.previewState === 'cancelled'))
const charging = previewFight('火球')
charging.enemies[0].name = '铜缆哨兵'
charging.enemies[0].status['蓄电'] = 1
charging.enemies[0].intents[0].name = '铜拳重击'
const unchanged = structuredClone(charging)
assert(enemyIntents(charging, charging.enemies[0])[0].previewCancelled)
assert.deepEqual(charging, unchanged)
act('study:pick-col:' + ice.uid)
act('study:swap-fusion')
const invalid = library().fusionPreview!
assert(!invalid.valid && invalid.reason && !invalid.product)
assert.equal(invalid.projectedPages, library().used)
assert.equal(JSON.parse(savedGame).version, 1)
assert(!('fusionPreview' in JSON.parse(savedGame)))

// Exercise every printed face through the shared public projection.
const glyphNames = new Set(cardGlyphIcons)
assert.equal(Object.keys(defs).length, 122)
for (const name of Object.keys(defs)) {
  const c = card(name, 'glyph')
  const face = cardView(c, 'inspect')
  assert(face.mixParts.length && Math.abs(face.mixParts.reduce((sum, p) => sum + p.pct, 0) - 100) <= 0.1, name)
  assert.deepEqual(Object.fromEntries(face.mixParts.map(p => [p.element, p.pct])), c.mix, name)
  assert(face.mixParts.every((p, i, a) => !i || a[i - 1].pct >= p.pct), name)
  for (const tokens of [face.effectTokens, face.materialTokens]) {
    assert(tokens.length > 0, name)
    for (const t of tokens) {
      assert(glyphNames.has(t.icon) && t.label.trim() && t.tip.trim(), name)
      assert((t.value?.length ?? 0) <= 14, name + ' ' + t.value)
    }
  }
}
const glyphFace = (name: string) => cardView(card(name, 'face'), '')
assert.deepEqual(glyphFace('火焰箭').effectTokens.map(t => [t.icon, t.value]),
  [['dmg', '4'], ['temp_up', '+1']])
assert.deepEqual(glyphFace('火焰箭').materialTokens.map(t => [t.icon, t.value]), [['dmg', '+2'], ['page', '+1']])
assert.deepEqual(glyphFace('寒冰锥').materialTokens.map(t => [t.icon, t.value]), [['freeze', '+20%'], ['page', '+1']])
assert.deepEqual(glyphFace('火球').materialTokens.map(t => [t.icon, t.value]), [['mana', '+1'], ['dmg', '+3']])
const glyphFusion = (a: string, b: string) => combine(card(a, 'base'), card(b, 'material'))
for (const [a, b, icon, value] of [
  ['火球', '火焰箭', 'dmg', '13(单14)'], ['火焰箭', '穿魂咒', 'handle', '穿魂'], ['火球', '寒冰锥', 'temp', '清零×2伤'],
] as const) {
  const product = glyphFusion(a, b), face = cardView(product, '')
  assert(face.effectTokens.some(t => t.icon === icon && t.value === value && t.tip.length > 5))
  assert.deepEqual(Object.fromEntries(face.mixParts.map(p => [p.element, p.pct])), product.mix)
  if (b === '寒冰锥') {
    assert.equal(face.baseName, '热冲击')
    assert.equal(face.materialTokens[0].value, '不可作材料')
  }
}
for (const [name, key, expected, icon] of [
  ['冰刃蓄凝', 'blade', '碎冰绝杀', 'dmg'], ['天火印记', 'sky', '天火降临', 'aoe'],
] as const) {
  const b = startBattle([card(name, 'form')], stats, 10, training(), 1, '')
  b.mods[key + 'form'] = 1
  const face = battleHand(b)[0]
  assert.equal(face.name, expected)
  assert.equal(face.effectTokens[0].icon, icon)
}
function checkStudyRotation() {
  const study = library()
  if (!study.book.length) {
    assert.deepEqual(study.roundWindows, [])
    return
  }
  const cards = study.book.map(c => card(c.baseName, c.uid))
  const b = startBattle(cards, view().stats, 10, training(), 1, '')
  const windows = study.roundWindows
  assert.deepEqual(windows[0].indices, study.startingWindowIndices)
  const starts = new Set<number>()
  for (let i = 0; i < Math.max(3, windows.length); i++) {
    const w = windows[i % windows.length]
    assert.deepEqual(w.indices, hand(b).map(c => cards.findIndex(page => page.uid === c.uid)))
    assert.equal(w.round, i % windows.length + 1)
    assert.equal(Boolean(w.wraps), w.indices.some((slot, j) => j > 0 && slot < w.indices[j - 1]))
    if (i < windows.length) {
      assert(!starts.has(b.pointer))
      starts.add(b.pointer)
    }
    nextRound(b)
    if (i + 1 === windows.length) assert.equal(b.pointer, 0)
  }
}
assert.deepEqual(library().roundWindows.map(w => w.indices), [[0, 1, 2], [3, 0, 1], [2, 3, 0], [1, 2, 3]])
for (const c of library().collection) act('book:add:' + c.uid)
while (library().book.length) {
  checkStudyRotation()
  act('book:remove:' + library().book[0].uid)
}
checkStudyRotation()
for (const tier of ['物理', '咒', '术', '式', '阵'] as const) {
  const b = previewFight('光矢')
  b.enemies[0].intents[0].tier = tier
  assert.equal(enemyIntents(b, b.enemies[0])[0].tier, tier)
}
console.log('通过：122 张牌的图标、材料与构成，融合与变形展示，五阶意图透传，书房光带与真实轮转逐轮一致')

// Select actual study pairs to exercise the preview contract, including the rounding
// of a positive damage modifier when the receiving spell is a 咒.
assert(creation.finalTokens?.length && creation.finalTokens.every(t => t.status === 'new_good'))
assert.equal(ordinary.finalTokens?.find(t => t.icon === 'dmg')?.value, '13(单14)')
assert.equal(invalid.finalTokens, undefined)
for (const uid of original) act('book:add:' + uid)
act('map')
// Exercise studyPair on a legacy v1 direct save (retaining path:current backward compat)
{
  const raw = JSON.parse(savedGame)
  delete raw.plan
  delete raw.gift
  delete raw.origin
  raw.floors = makeAtlas(raw.seed, biomes)
  raw.phase = 'map'
  savedGame = JSON.stringify(raw)
  const leg = await import('../src/game/api.ts?rules-legacy-path')
  leg.act('continue')
  leg.act('path:current')
  leg.act('study')
  const legLib = () => leg.view().study!
  function studyPair(base: string, material: string) {
    const pool = [...legLib().book, ...legLib().collection]
    leg.act('select:' + pool.find(c => c.baseName === base)!.uid)
    leg.act('book:material')
    leg.act('select:' + pool.find(c => c.baseName === material)!.uid)
    return legLib().fusionPreview!
  }
  const lightning = studyPair('闪电箭', '火焰箭')
  assert.deepEqual(lightning.finalTokens?.map(t => [t.icon, t.value, t.status, t.deltaBadge, t.beforeValue]), [
    ['dmg', '7', 'buff', '+1', '6'], ['paralyze', '25%', 'unchanged', undefined, undefined],
  ])
  assert.deepEqual(lightning.finalResources?.map(r => [r.key, r.value, r.tone, r.badge]), [
    ['cost', 1, 'unchanged', undefined], ['pages', 2, 'nerf', '+1'], ['fatigue', 1, 'nerf', '+1'],
  ])
  assert.equal(lightning.product?.shortEffect, '7伤 · 麻痹25%')
  assert.equal(lightning.finalMix?.find(m => m.element === '电')?.deltaBadge, '-21%')
  assert.equal(lightning.finalMix?.find(m => m.element === '火')?.status, 'new_good')
  const frostArrow = studyPair('火焰箭', '寒冰锥')
  assert.deepEqual(frostArrow.finalTokens?.map(t => [t.icon, t.value, t.status, t.deltaBadge]), [
    ['dmg', '4', 'unchanged', undefined], ['temp_up', '+1', 'unchanged', undefined], ['freeze', '+20%', 'new_good', '+20%'],
  ])
}
const ground = cardView(glyphFusion('接地回路', '扩域环'), '')
assert.equal(ground.effectMode, 'text')
assert.match(ground.readableEffect, /25%.*下轮末.*14 伤.*否则.*7 格挡.*40%/)
assert.match(ground.shortEffect, /扩散.*耗25%麻痹延攻.*否则7挡/)
assert.deepEqual(ground.handleTokens.map(t => t.value), ['扩散'])
assert(ground.effectTokens.every(t => !['耗25%', '否则7'].includes(t.value!)))
const modes = { icons: 0, text: 0 }
for (const name of Object.keys(defs)) {
  const face = glyphFace(name)
  modes[face.effectMode]++
  assert(face.readableEffect.trim() && !face.effectTokens.some(t => t.value === '同回合+1费'))
  assert(!/同回合递增\s*\+1\s*费/.test(face.effect))
  for (const h of ['穿魂咒', '二重唱', '扩域环', '瞬光引']) {
    const product = fusion(card(name, 'base'), card(h, 'handle'))
    if (typeof product === 'string') continue
    const face = cardView(product, '')
    const withoutHandles = face.shortEffect.replace(/[·… .]/g, '').replaceAll(product.handles[0], '')
    assert(withoutHandles.length > 1 && face.shortEffect.length <= 30, name + ' ' + face.shortEffect)
  }
}
assert.equal(modes.icons + modes.text, 122)
assert(glyphFace('凝魔咒').effectTokens.some(t => t.value === '每2次+1费'))
console.log('通过：最终融合角标、元素百分点、复杂牌摘要及 122 张牌展示模式', modes)

// Cast modifiers affect each hit, never the number of hits, a neighbouring enemy's
// splash, or next-round shield. Project repeatedly to catch mutations of printed tokens.
for (const [name, mods, expected] of [
  ['连环震击', {直伤: 1, 格挡: 2}, [['dmg', '6×3'], ['block', '5']]],
  ['火球', {直伤: -2, 场温: -1}, [['dmg', '9(单10)'], ['splash', '4'], ['temp_up', '+1']]],
  ['魔力护盾', {护盾: 1}, [['shield', '+5']]],
  ['寒冰锥', {冰冻: 20, 场温: 2}, [['dmg', '5'], ['freeze', '35%'], ['temp_up', '+1']]],
  ['闪电箭', {麻痹: 25}, [['dmg', '6'], ['paralyze', '50%']]],
  ['引火种', {焚烧: 1}, [['dmg', '2'], ['burn', '3'], ['temp_up', '+1']]],
  ['斥力壁垒', {动量: 1}, [['block', '7'], ['momentum', '+2']]],
  ['酸液滴', {侵蚀: 1}, [['dmg', '1'], ['corrode', '3']]],
  ['瞬悟扩思', {护盾: 1}, [['window', '+2'], ['shield', '+2'], ['shield', '+1']]],
] as const) {
  const c = card(name, 'mods')
  const printed = cardView(c, '')
  assert.deepEqual(cardView({...c, mods: {...mods}}, '').effectTokens.map(t => [t.icon, t.value]), expected)
  assert.deepEqual(cardView(c, ''), printed)
}
const penalized = studyPair('火球', '烈焰封锁')
assert(penalized.finalTokens?.some(t => t.icon === 'dmg' && t.value === '9(单10)' && t.status === 'nerf' && t.deltaBadge === '-2'))
assert(penalized.finalTokens?.some(t => t.icon === 'seal' && t.status === 'new_good'))

// 位图资产登记：122 张牌、46 只怪物（九域 + 精英 + 教学 / 演练）、九域 + 教学背景、九域 + 教学魔力之地全部登记，几何合法
{
  const { BITMAP_ACTORS, BITMAP_BACKDROPS, BITMAP_CARDS, BITMAP_SANCTUARIES, BITMAP_TUTORIAL_BACKDROP, allBitmapUrls } = await import('../src/ui/art/bitmapManifest')
  const { existsSync } = await import('node:fs')
  for (const n of Object.keys(defs)) assert(BITMAP_CARDS[n], '缺牌画 ' + n)
  const mons = new Set(['凝胶史莱姆', '铜石守卫', '火焰小鬼', '熔核锻造者', '冰骸编织者', '超频线圈魔像', '裂页抄写员', '双斧狂战士', '双生镜使', '剧毒母泥', '风暴长姊'])
  for (const b of biomes) {
    b.monsters.forEach((m) => mons.add(m))
    mons.add(b.sovereign)
    const bg = BITMAP_BACKDROPS[b.element]
    assert(bg, '缺背景 ' + b.element)
    assert(bg.stage.cx > bg.w / 2 && bg.stage.groundY > bg.h * 0.45 && bg.stage.groundY < bg.h * 0.62, '石台几何越界 ' + b.element)
  }
  for (const m of mons) {
    const a = BITMAP_ACTORS[m]
    assert(a, '缺怪物立绘 ' + m)
    assert(a.footY < a.h && a.footY > a.h * 0.85, '脚底越界 ' + m)
    const [lo, hi] = a.role === 'boss' ? [405, 435] : a.role === 'elite' ? [365, 385] : [310, 340]
    assert(a.displayH >= lo && a.displayH <= hi, '分层尺寸越界 ' + m + ' ' + a.displayH)
  }
  assert.equal(mons.size, 46)
  assert(BITMAP_TUTORIAL_BACKDROP.url.endsWith('assets/bg/tutorial.webp'))
  for (const key of ['tutorial', ...biomes.map((b) => b.element)] as const)
    assert(BITMAP_SANCTUARIES[key]?.endsWith('.webp'), '缺魔力之地立绘 ' + key)
  assert.equal(new Set(Object.values(BITMAP_SANCTUARIES)).size, 10)
  const urls = allBitmapUrls()
  assert.equal(urls.length, 1 + 9 + 10 + 46 + 122)
  assert.equal(new Set(urls).size, urls.length)
  for (const u of urls) assert(existsSync('public/' + u.replace(/^\.\//, '')), '文件缺失 ' + u)
  console.log('通过：188 张位图（10 背景 / 10 魔力之地 / 46 怪物 / 122 牌画）全部登记且文件存在，怪物分层尺寸合规')
}

// 敌方意图行：高个层主改挂左上且不压顶栏；三敌三意图互不重叠、不出画
{
  const { computeLayout, intentRows } = await import('../src/battle/layout')
  const { BITMAP_ACTORS, BITMAP_BACKDROPS } = await import('../src/ui/art/bitmapManifest')
  const rowsFor = (names: string[], n: number) => {
    const bg = BITMAP_BACKDROPS['火']!
    const arts = names.map((m) => BITMAP_ACTORS[m])
    const L = computeLayout(1920, 1080, names.length, arts.map((a) => (a.w * a.displayH) / a.h / 2), bg)
    const scale = names.length > 1 ? 0.86 : 1
    return intentRows(
      L.enemies.map((s, i) => {
        const fit = (s.scale * arts[i].displayH) / arts[i].h
        return { x: s.x, top: s.footY - arts[i].footY * fit, w: arts[i].w * fit, n, scale }
      }),
      L.dw,
    ).map((r) => ({ ...r!, w: (n * 116 + (n - 1) * 12) * scale, h: 160 * scale }))
  }
  for (const boss of biomes.map((b) => b.sovereign)) {
    const [r] = rowsFor([boss], 3)
    assert(r.bottom - r.h >= 96 && r.x - r.w / 2 >= 0, '层主意图压顶栏或出画 ' + boss)
  }
  const tri = rowsFor(['火焰小鬼', '灰烬盾卫', '炙油甲虫'], 3).sort((a, b) => a.x - b.x)
  for (let i = 0; i + 1 < tri.length; i++) assert(tri[i].x + tri[i].w / 2 <= tri[i + 1].x - tri[i + 1].w / 2 + 0.5, '三敌意图重叠')
  assert(tri.every((r) => r.bottom - r.h >= 96 && r.x + r.w / 2 <= 1920))
  console.log('通过：意图行站位（层主左上、三敌推开、不压顶栏不出画）')
}

const { checkEconomy } = await import('./economy')
await checkEconomy(value => {savedGame=value}, () => savedGame)
console.log('通过：十二行三千张主图各分支路线预算、六类预抽事件、魔泉三项修行与两次融合、拿卡/升级及精英与层主经验')

// Check the vocabulary in consumers as well as in the rules that supply it.
{
  const { readFileSync, readdirSync } = await import('node:fs')
  const { join } = await import('node:path')
  const retired = '无' + '阶'
  const outdated: string[] = []
  for (const root of ['src','tests']) {
    for (const entry of readdirSync(root,{recursive:true,withFileTypes:true})) {
      if (!entry.isFile()) continue
      const name = join(entry.parentPath,entry.name)
      if (readFileSync(name,'utf8').includes(retired)) outdated.push(name)
    }
  }
  assert.deepEqual(outdated,[], '以下文件仍使用旧意图名称')
  console.log('通过：src 与 tests 全仓零旧意图名称')
}

await import('./turnPlan')
await import('./window')
await import('./drops')
const {trainingRun}=await import('./academy')
for (const pick of [0,1,2]) trainingRun(pick)
console.log('通过：十课教学、错答与重试、三种战利品、双融合及通关交接')
await import('./phase1')
await import('./phase2')
await import('./phase3a')
await import('./phase3b')
await import('./phase3c')
await import('./v9')
await import('./v10a')
await import('./v10b')
await import('./v10_1')
await import('./v10_2')
