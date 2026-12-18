import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'

export function trainingRun(pick: number) {
  const actions: string[] = []
  function play(id: string) {
    actions.push(id)
    act(id)
  }
  if (view().phase === 'study') act('map')
  if (view().phase !== 'title') act('title')
  play('new')
  assert.equal(view().academy?.scene, 'intro')
  play('begin')
  const seen = new Set<number>()
  let repeated = false
  for (let step = 0; step < 80; step++) {
    const { academy: a, battle: b } = view()
    if (!a) break
    const n = a.lesson
    seen.add(n)
    if (a.scene === 'predict') {
      assert.deepEqual(a.prediction, { current: [3, 4, 0], next: [1, 2, 3] })
      assert.equal(b?.round, 3)
      const checkpoint = b!
      play('resolve')
      play(checkpoint.hand[0].id)
      assert.deepEqual(view().battle, checkpoint)
      play('guess:0')
      assert.equal(view().academy!.wrong, true)
      assert.equal(view().academy!.wrongSlot, 0)
      assert.equal(view().academy!.misses, 1)
      play('guess:1')
      play('guess:2')
      if (pick === 2) {
        play('guess:0')
        assert.equal(view().academy!.wrong, true)
        assert.equal(view().academy!.wrongSlot, 2)
        assert.equal(view().academy!.misses, 2)
        assert.deepEqual(view().academy!.guess, [1, 2])
      }
      play('guess:3')
      assert.equal(view().academy!.scene, 'predict')
      assert.equal(view().academy!.quizSolved, true)
      play('guess:done')
      assert.equal(view().academy!.scene, 'fight')
      assert.equal(view().battle!.round, 3)
      // Idempotent guard: repeating guess:done in fight does nothing.
      play('guess:done')
      assert.equal(view().battle!.round, 3)
      assert.deepEqual(
        view().battle!.hand.map((c) => c.name),
        ['寒冰锥', '闪电箭', '火球'],
      )
    } else if (a.scene === 'review') play('prepare')
    else if (a.scene === 'sort') {
      if (n === 6) {
        play('fight')
        assert.equal(view().academy!.scene, 'sort')
        play('slot:3')
        play('slot:1')
      }
      play('fight')
    } else if (a.scene === 'loot') {
      assert.equal(view().choices.length, 3)
      play('take:' + pick)
    } else if (a.scene === 'forge') {
      assert.equal(a.product!.baseName, a.experiment ? '热冲击' : '火焰箭')
      if (!a.experiment) assert.equal(a.product!.mixParts.find((e) => e.element === '火')!.pct, 80)
      play('combine')
      assert.equal(view().academy?.scene, 'forge')
      play('place')
      play('combine')
      assert.equal(view().academy?.scene, 'result')
    } else if (a.scene === 'result') play('next')
    else if (a.scene === 'pass') play('graduate')
    else if (a.scene === 'retry') {
      assert.equal(repeated, true)
      repeated = false
      play('retry')
    } else if (b) {
      if (n === 10 && pick === 1 && !actions.includes('retry')) {
        repeated = true
        play('resolve')
        continue
      }
      if (n === 9 && !b.enemies[1].defeated) play('target:1')
      if (n === 1 && b.round === 1) {
        play(b.hand[0].id)
        play('undo')
        assert.equal(view().battle!.mana, 3)
      }
      const cast = (name: string) => {
        const c = view().battle!.hand.find((c) => c.baseName === name && !c.disabled)
        if (c) play(c.id)
      }
      if (n === 1) {
        if (b.round === 1) {
          play('resolve')
          assert.equal(view().battle!.round, 1)
        }
        for (let j = 0; j < Math.min(3, b.round); j++) {
          assert.equal(view().battle!.hand[0].cost, j)
          cast('火焰箭')
          assert.equal(view().battle!.queueSize, j + 1)
          assert.ok(!view().battle!.actions.primary.disabled)
        }
        if (b.round === 3) {
          const forecast = view().battle!.forecastData
          assert.ok(forecast.victory)
          assert.equal(forecast.nextMana, undefined)
          assert.equal(forecast.nextManaBonus, undefined)
        }
        play('resolve')
        continue
      }
      if (n === 2) {
        assert.deepEqual(
          b.hand.map((c) => c.baseName),
          b.round === 1 ? ['火球'] : ['火球', '火焰箭'],
        )
        if (b.round === 2 && pick === 1) {
          for (let i = 0; i < 3; i++) cast('火焰箭')
          assert.ok(view().battle!.hand[0].disabled)
          assert.ok(view().battle!.forecastData.victory)
          assert.deepEqual(view().tutorialGuide!.highlightActions, ['resolve'])
          play('clear')
        }
        cast('火球')
        assert.ok(view().battle!.hand[0].disabled)
        if (b.round === 2) {
          cast('火焰箭')
          assert.equal(view().battle!.queueSize, 2)
        }
        play('resolve')
        continue
      }
      if (n === 3 && b.round <= 2) {
        if (b.round === 1 && pick === 0 && !actions.includes('rehearse')) {
          play('seen')
          assert.ok(view().academy!.seen?.includes(3))
          play('rehearse')
          assert.ok(!view().academy!.seen?.includes(3))
          assert.deepEqual(view().battle!.bookWindow.currentIndices, [0, 1, 2])
          play('seen')
          continue
        }
        const w = b.bookWindow
        assert.deepEqual(w.currentIndices, b.round === 1 ? [0, 1, 2] : [3, 4, 0])
        if (b.round === 1) {
          const outside = w.slots[3]
          play('cast:' + outside.uid)
          assert.equal(view().battle!.queueSize, 0)
          cast('寒冰锥')
        } else {
          cast('火球')
          for (let i = 0; i < 3; i++) cast('火焰箭')
        }
        assert.equal(view().battle!.queueSize, b.round === 1 ? 1 : 4)
        assert.deepEqual(view().battle!.bookWindow, w)
        assert.deepEqual(
          view().battle!.forecastData.enemies.map((e) => e.hp),
          b.round === 1 ? [27] : [3],
        )
        play('resolve')
        continue
      }
      if (n === 9 && b.round === 1 && pick === 2) {
        cast('火焰箭')
        play('target:0')
        assert.equal(view().battle!.queue[0].targetIndex, 1)
        play('undo')
        play('target:1')
      }
      if (n === 6 && b.round === 1) {
        cast('火球')
        assert.equal(view().battle!.enemies[0].intents[1].previewState, 'next')
        assert.equal(view().battle!.forecastData.shield, 2)
        if (pick === 2) {
          cast('法术反制')
          const unsafe = view().battle!
          play('rescue')
          assert.deepEqual(view().battle, unsafe)
          assert.equal(view().academy?.rescued, true)
          play('order:1:0')
          const safe = view().battle!
          assert.deepEqual(
            safe.timeline
              .filter((x) => !x.turnStart)
              .slice(0, 3)
              .map((x) => x.name),
            ['法术反制', '撞击', '火球'],
          )
          assert.equal(safe.mana, unsafe.mana)
          assert.ok(safe.forecastData.shield > unsafe.forecastData.shield)
          play('clear')
        } else play('undo')
      }
      if (b.enemies.some((e) => e.intents.some((i) => i.tier !== '物理'))) cast('法术反制')
      cast('源魔永恒阵')
      cast('燃烬仪式')
      if (n === 4 && b.round === 1)
        assert.ok(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.disabled)
      cast('火焰箭')
      cast('热冲击')
      cast('火球')
      for (let i = 0; i < 5; i++) {
        if (view().battle!.forecastData.victory) break
        for (const name of ['火焰箭', '寒冰锥', '闪电箭']) cast(name)
      }
      cast('霜雾护壁')
      if (process.env.MAGE_TRACE)
        console.log(
          n,
          b.round,
          b.enemies.map((e) => e.hp),
          view().battle!.queueSize,
        )
      play('resolve')
    } else assert.fail(a.scene)
  }
  assert.equal(view().phase, 'gift')
  assert.equal(seen.size, 10)
  assert.ok(view().gift!.bookPreview.book.find((c) => c.baseName === '热冲击'))
  assert.ok(view().gift!.bookPreview.collection.some((c) => c.baseName === ['引火种', '烈焰封锁', '火焰箭'][pick]))
  play(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
  assert.equal(view().phase, 'realm')
  play('realm:0')
  assert.equal(view().phase, 'map')
  play('study')
  const s = view().study!
  assert.ok(s.used <= s.capacity)
  assert.ok(s.book.find((c) => c.baseName === '热冲击'))
  assert.ok(s.collection.some((c) => c.baseName === ['引火种', '烈焰封锁', '火焰箭'][pick]))
  play('map')
  return actions
}
