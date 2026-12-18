import assert from 'node:assert/strict'
import { card, cardView } from '../src/game/cards'
import {
  battleHand, battlePages, enemy, enqueue, nextRound, queueView, recordBeat, reorderQueue,
  resolve, snapshot, startBattle, undo,
} from '../src/game/combat'

function fight(names: string[], hp = [40, 60], mana = 6) {
  const book = [...names, '火焰箭'].map((name, i) => card(name, 'c' + i))
  const foes = hp.map((life, i) => enemy('靶' + i, 'slime', life, [[]]))
  return startBattle(book, { mana, thought: names.length, shield: 20, memory: 50, purity: 0 }, 10, foes, 1, '')
}

for (const [spell, bonus] of [['燃烬仪式', 2], ['破盾冲撞', 1]] as const) {
  const face = cardView(card(spell, 'a'), '')
  const mana = face.effectTokens.find(t => t.icon === 'mana')!
  assert.equal(mana.value, '下轮+' + bonus)
  assert(face.readableEffect.includes('下回合') && mana.tip.includes('下回合') && face.shortEffect.includes('下轮'))
}
{
  const b = fight(['燃烬仪式'], [4, 5, 50])
  assert(enqueue(b, 'c0'))
  const beats = resolve(b)
  assert.deepEqual(b.enemies.map(e => e.hp), [0, 0, 43])
  assert.equal(b.temperature, 3)
  assert.equal(b.mana, 4)
  assert.equal(b.mods.nextMana, 2)
  assert(beats[0].popups!.some(p => p.text === '下轮额外魔力+2'))
  assert(!beats[0].popups!.some(p => p.kind === 'mana'))
  const before = snapshot(b)
  nextRound(b)
  assert.equal(b.mana, 8)
  assert.equal(b.mods.nextMana, undefined)
  recordBeat(b, beats, before, {
    turnStart: true, actor: '法术书', side: 'world', name: '书页轮转', target: '战场', group: 2, detail: '',
  })
  assert(!beats.at(-1)!.popups!.some(p => p.text.includes('下轮额外魔力-')))
  resolve(b)
  nextRound(b)
  assert.equal(b.mana, 6)
}
{
  const b = fight(['燃烬仪式'], [8, 50])
  assert(enqueue(b, 'c0'))
  resolve(b)
  assert.equal(b.enemies[0].hp, 1)
  assert.equal(b.temperature, 0)
  nextRound(b)
  assert.equal(b.enemies[0].hp, 0)
  assert.equal(b.mana, 6, '后续焚烧击杀不触发直接击杀奖励')
  const last = fight(['燃烬仪式'], [5])
  assert(enqueue(last, 'c0'))
  const [beat] = resolve(last)
  assert.equal(last.temperature, 3)
  assert.equal(last.mods.nextMana, undefined)
  assert(!beat.popups!.some(p => p.text.includes('魔力')))
}
{
  const b = fight(['燃烬仪式', '龙卷风墙'], [4, 100])
  assert(enqueue(b, 'c0') && enqueue(b, 'c1'))
  resolve(b)
  assert.equal(b.mods.nextMana, 3)
  nextRound(b)
  assert.equal(b.mana, 9)
}
for (const block of [0, 3, 100]) {
  const b = fight(['破盾冲撞'])
  b.enemies[0].block = block
  assert(enqueue(b, 'c0'))
  resolve(b)
  assert.equal(b.mana, 4)
  assert.equal(b.mods.nextMana ?? 0, block === 3 ? 1 : 0)
  nextRound(b)
  assert.equal(b.mana, block === 3 ? 7 : 6)
}
{
  const b = fight(['顺风步', '火球'], [50], 2)
  assert(enqueue(b, 'c0') && enqueue(b, 'c1'))
  const before = structuredClone(b)
  assert.match(reorderQueue(b, 1, 0)!, /差 1 魔力/)
  assert.deepEqual(b, before)
  const valid = fight(['顺风步', '火球'], [50], 3)
  assert(enqueue(valid, 'c1') && enqueue(valid, 'c0'))
  assert.equal(reorderQueue(valid, 0, 1), undefined)
  assert.deepEqual(valid.queue.map(q => [q.uid, q.cost]), [['c0', 1], ['c1', 1]])
  assert.equal(valid.mana, 1)
  assert(!enqueue(valid, 'c1'))
  undo(valid)
  assert.equal(valid.mana, 2)
}
{
  const b = fight(['过载电容', '火焰箭', '火球'])
  assert(enqueue(b, 'c0') && enqueue(b, 'c1'))
  b.target = 1
  assert(enqueue(b, 'c2') && enqueue(b, 'c1') && enqueue(b, 'c1'))
  const before = structuredClone(b)
  for (const [from, to] of [[0, 1], [3, 0], [2, 10], [-1, 2], [2.5, 3]]) {
    assert(reorderQueue(b, from, to))
    assert.deepEqual(b, before)
  }
  assert.equal(reorderQueue(b, 1, 4), undefined)
  assert.deepEqual(queueView(b).map(q => [q.uid, q.targetIndex, q.cost, q.locked]), [
    ['c0', 0, 1, true], ['c2', 1, 2, false], ['c1', 1, 0, false], ['c1', 1, 1, false], ['c1', 0, 2, false],
  ])
  assert.equal(b.mana, before.mana)
  assert.equal(b.target, 1)
  assert.deepEqual(b.mods, before.mods)
}
{
  const b = fight(['折光投影', '移花接木', '幻光迷惑', '火球'], [40, 50, 60])
  b.aux = 'c3'
  assert(enqueue(b, 'c0'))
  b.target = 1
  b.mods.other = 2
  assert(enqueue(b, 'c1'))
  b.mods.swapA = 2
  b.mods.swapB = 0
  assert(enqueue(b, 'c2'))
  b.target = 2
  b.aux = 'c1'
  b.mods.other = 0
  b.mods.swapA = 0
  b.mods.swapB = 1
  const before = structuredClone(b)
  assert.equal(reorderQueue(b, 2, 0), undefined)
  assert.deepEqual(b.queue, [before.queue[2], before.queue[0], before.queue[1]])
  assert.equal(queueView(b)[1].auxName, '火球')
  assert.equal(b.target, before.target)
  assert.equal(b.aux, before.aux)
  assert.deepEqual(b.mods, before.mods)
}
{
  const b = fight(['火焰箭', '冰刃蓄凝', '天火印记'])
  b.book[3].handles = ['瞬发']
  const pages = battlePages(b)
  assert.deepEqual(pages.map(c => c.uid), b.book.map(c => c.uid))
  assert.equal(pages[3].handleTokens[0].value, '瞬发')
  assert.equal(pages[3].id, '')
  assert(!enqueue(b, 'c3'))
  assert(enqueue(b, 'c0'))
  assert.equal(battleHand(b)[0].cost, 1)
  assert.equal(battlePages(b)[0].cost, 0)
  b.mods.bladec1 = b.mods.skyc2 = 1
  const changed = battlePages(b)
  assert.equal(changed[0], pages[0])
  assert.deepEqual(changed.slice(1, 3).map(c => c.name), ['碎冰绝杀', '天火降临'])
  assert.deepEqual(changed.slice(1, 3).map(c => c.effect), battleHand(b).slice(1).map(c => c.effect))
  b.mods.dissolvec0 = 1
  resolve(b)
  nextRound(b)
  assert.deepEqual(battlePages(b).map(c => [c.uid, c.bookIndex]), [['c1', 0], ['c2', 1], ['c3', 2]])
}
console.log('通过：击杀与破挡下轮回蓝、群杀与清场边界、队列调序与锁位、只读整本卡面')
