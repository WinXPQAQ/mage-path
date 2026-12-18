import assert from 'node:assert/strict'
import { upgradeAcademySave } from '../src/game/academy'
import { newRun } from '../src/game/api'
import { training } from '../src/game/atlas'
import { card } from '../src/game/cards'
import { bookWindow, costOf, enqueue, hand, nextRound, resolve, startBattle, type Battle } from '../src/game/combat'

function fight(names: string[], thought = 3) {
  const book = names.map((name, i) => card(name, 'c' + i))
  return startBattle(book, { thought, mana: 10, purity: 0, memory: 20, shield: 10 }, 10, training(), 1, '')
}
const visible = (b: Battle) => hand(b).map((c) => c.uid)
function advance(b: Battle) {
  resolve(b)
  nextRound(b)
}

// An ordinary two-card book still alternates, even with high thought or extra slots.
const pair = fight(['火球', '火焰箭'], 99)
pair.windowExtra = 2
assert.deepEqual(visible(pair), ['c0'])
assert(!enqueue(pair, 'c1'))
advance(pair)
assert.deepEqual(visible(pair), ['c1'])
pair.anchors = ['c0']
assert.deepEqual(visible(pair), ['c0'])

// A pre-flag save from the second lesson must still restore the mentor's loan.
const save = newRun(42)
save.academy = { version: 5, lesson: 2, scene: 'fight' }
save.battle = fight(['火球', '火焰箭'])
save.battle.round = 2
save.battle.windowExtra = 1
upgradeAcademySave(save)
assert.deepEqual(visible(save.battle), ['c0', 'c1'])

// Expansion changes available pages, never the rotation step or the preview's page indices.
const extra = fight(['瞬悟扩思', '火球', '火焰箭', '闪电箭', '寒冰锥'])
assert(enqueue(extra, 'c0'))
assert.deepEqual(visible(extra), ['c0', 'c1', 'c2', 'c3'])
assert(!enqueue(extra, 'c4'))
const forecast = structuredClone(extra)
advance(forecast)
const w = bookWindow(extra, forecast)
assert.deepEqual([w.windowWidth, w.activeWidth, w.nextPointer], [3, 4, 3])
assert.deepEqual(w.nextIndices, [3, 4, 0])
advance(forecast)
assert.deepEqual(visible(forecast), ['c1', 'c2', 'c3'])

const anchored = fight(['凝滞锚点', '火球', '火焰箭', '闪电箭'])
anchored.aux = 'c2'
assert(enqueue(anchored, 'c0'))
advance(anchored)
assert.deepEqual(visible(anchored), ['c3', 'c0', 'c2'])
anchored.anchors.push('c2', 'c0', 'missing')
assert.deepEqual(visible(anchored), ['c3', 'c0', 'c2'])
anchored.anchors.push('c1', 'c3')
assert.deepEqual(visible(anchored), ['c3', 'c0', 'c1'])
assert.deepEqual(bookWindow(anchored, anchored).anchoredIndices, [0, 1, 3])

// A sleeping page still belongs to the book. A dissolved page no longer does.
const sleep = fight(['火焰箭', '燃页急催', '火球', '寒冰锥', '闪电箭'])
assert(enqueue(sleep, 'c1'))
sleep.anchors = ['c0']
assert.deepEqual(visible(sleep), ['c1', 'c2', 'c3', 'c4'])
advance(sleep)
assert.deepEqual(visible(sleep), ['c3', 'c4', 'c0'])
const dissolve = fight(['吞噬废页', '火球', '瞬悟扩思', '闪电箭'])
dissolve.aux = 'c1'
assert(enqueue(dissolve, 'c0'))
assert(enqueue(dissolve, 'c2'))
dissolve.anchors = ['c1']
assert.deepEqual(visible(dissolve), ['c0', 'c2'])
assert.deepEqual(bookWindow(dissolve, dissolve).anchoredIndices, [])
advance(dissolve)
assert.deepEqual(visible(dissolve), ['c0', 'c2'])

// The third cast can discount only a newly exposed page, even when an anchor sits at the end.
for (const size of [5, 6]) {
  const wind = fight(['火焰箭', '吹翻书页', '火球', '火球', '火球', '火球'].slice(0, size))
  wind.book[3].uid = 'revealed'
  wind.anchors = ['c4']
  for (const uid of ['c0', 'c0', 'c1']) assert(enqueue(wind, uid))
  assert.equal(visible(wind).includes('revealed'), size === 6)
  assert.equal(costOf(wind, wind.book[3]), wind.book[3].cost - Number(size === 6))
  assert.equal(costOf(wind, wind.book[4]), wind.book[4].cost)
  advance(wind)
  assert.equal(costOf(wind, wind.book[3]), wind.book[3].cost)
}
console.log('通过：窗口留页、导师借牌旧存档、扩窗轮转、锚定优先、休眠与溶解、吹入减费')
