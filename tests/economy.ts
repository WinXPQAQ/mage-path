import assert from 'node:assert/strict'
import { newRun } from '../src/game/api'
import { biomes } from '../src/game/biomes'
import { card, defs, fusion, mainElement } from '../src/game/cards'
import {
  encounterChoices,
  grantXp,
  insert,
  newVisit,
  resolveEvent,
  rollEvent,
  sanctuaryView,
  type ActiveEvent,
} from '../src/game/places'
import type { Site } from '../src/game/atlas'

export async function checkEconomy(store: (s: string) => void, read: () => string) {
  const r = newRun(17),
    d = biomes[0]
  r.training = false
  r.hp = 6
  insert(r, '寒冰锥')
  const enhanced = fusion(r.cards[1], card('火焰箭', 'extra'))
  assert(typeof enhanced !== 'string')
  r.cards[1] = enhanced
  const all = new Map<ActiveEvent['kind'], ActiveEvent>()
  for (let seed = 0; all.size < 6 && seed < 200; seed++) {
    const e = rollEvent(r, d, seed)
    assert.deepEqual(rollEvent(r, d, seed), e)
    all.set(e.kind, e)
  }
  assert.equal(all.size, 6)
  for (const [kind, e] of all) {
    const choices = encounterChoices(r, e)
    assert.equal(choices.length, 3)
    for (const choice of choices) {
      const copy = structuredClone(r),
        id = choice.id.slice(6)
      assert(resolveEvent(copy, e, id, 0))
      if (id === 'leave') assert.deepEqual(copy, r)
      if (id === 'forget') {
        assert(choice.label.includes(e.targetName!))
        assert(!copy.cards.some((c) => c.uid === e.target))
        assert(copy.book.length && copy.book.every((uid) => copy.cards.some((c) => c.uid === uid)))
        assert.equal(
          copy.playerLevel,
          r.playerLevel + (kind === 'altar' ? 2 : kind === 'forget_tome' ? 1 : 0),
        )
        if (kind === 'bargain') assert.equal(copy.hp, 8)
      }
      if (id === 'refine') {
        assert.equal(e.target, enhanced.uid)
        const c = copy.cards.find((c) => c.uid === e.target)!
        assert(c.mix.火! > enhanced.mix.火!)
        assert.deepEqual([c.k, c.pages], [enhanced.k, enhanced.pages])
      }
      if (id === 'shield-tome') {
        assert.equal(copy.stats.shield, 17)
        copy.stats.shield = 8
        assert(!resolveEvent(copy, e, id, 0))
      }
      if (id === 'bargain') {
        assert.equal(copy.hp, 4)
        copy.hp = 2
        assert(!resolveEvent(copy, e, id, 0))
      }
      if (id === 'smith') {
        assert.equal(e.product, '热冲击')
        assert.equal(copy.cards.find((c) => c.uid === e.base)?.name, '热冲击')
        assert(!copy.cards.some((c) => c.uid === e.material))
      }
      if (id === 'rune') assert.equal(copy.xp, 50)
      if (id === 'potion') assert.deepEqual([copy.stats.shield, copy.hp], [24, 8])
      if (id === 'harvest') assert.equal(copy.stats.shield, 23)
      if (id === 'rest') assert.equal(copy.hp, 9)
      if (id === 'trace') {
        for (const l of [2, 3]) {
          copy.level = l
          assert(resolveEvent(copy, e, id, 0))
        }
        assert.equal(copy.story, 3)
        assert(copy.cards.some((c) => c.name === '等离子风暴'))
      }
    }
  }
  for (const biome of biomes) {
    const s = sanctuaryView(newVisit(biome.element))
    assert(s.tierCounts.length === 4 && s.tierCounts.every((t) => t.count > 0))
  }
  // Start from a real v1 checkpoint with a short deterministic route for action/restore coverage.
  const fixture = newRun(123)
  fixture.training = false
  fixture.hp = 6
  fixture.stats.purity = 1000
  const kinds: Site['kind'][] = ['camp', 'camp', 'camp', 'battle', 'elite', 'boss']
  fixture.floors[0].sites = kinds.map((kind, i) => ({
    id: 'v' + i,
    variant: i,
    x: 0.5,
    y: i / (kinds.length - 1),
    kind,
    links: i === kinds.length - 1 ? [] : ['v' + (i + 1)],
  }))
  store(JSON.stringify(fixture))
  const game = await import('../src/game/api.ts?places-check')
  const { act, view } = game
  const data = () => JSON.parse(read())
  act('continue')
  const el = view().region!.element
  for (const n of view().nodes.filter((n) => n.monsterName)) assert(n.monsterCount! >= 1)
  act('node:v0')
  assert(view().sanctuary?.fusesLeft === 2)
  act('sanctuary:draw:阵')
  const acquired = data().cards.at(-1)
  assert.equal(defs[acquired.name].tier, '阵')
  assert.equal(mainElement(defs[acquired.name]), el)
  const checkpoint = read()
  act('sanctuary:meditate')
  assert.equal(read(), checkpoint)
  act('sanctuary:leave')
  act('node:v1')
  act('sanctuary:meditate')
  assert.deepEqual([view().xp, view().playerLevel, view().hp, view().stats.shield], [0, 2, 8, 22])
  act('sanctuary:study')
  const pair = () => {
    const s = view().study!
    act(s.book[0].id)
    act('book:material')
    act(s.collection[0]?.id ?? s.book[1].id)
  }
  // Forge two ordinary pairs from the starter cards; keep the bolt for combat below.
  act('select:c1')
  act('book:material')
  act('select:c3')
  act('book:fuse')
  assert.equal(view().study!.fusesLeft, 1)
  act('select:c1')
  act('book:material')
  act('select:c4')
  act('book:fuse')
  assert.equal(view().study!.fusesLeft, 0)
  pair()
  const spent = read()
  act('book:fuse')
  assert.equal(read(), spent)
  act('book:remove:c1')
  act('book:remove:c2')
  assert.equal(view().study!.book.length, 0)
  act('map')
  assert.equal(view().sanctuary!.fusesLeft, 0)
  assert(view().choices.find((c) => c.id === 'sanctuary:leave')!.disabled)
  act('sanctuary:leave')
  assert.equal(view().phase, 'event')
  act('sanctuary:study')
  act('book:add:c2')
  act('map')
  act('sanctuary:leave')
  act('node:v2')
  act('sanctuary:explore')
  assert.equal(data().activeEvent.element, el)
  const eventView = view()
  const loaded = await import('../src/game/api.ts?places-restored')
  loaded.act('continue')
  assert.deepEqual(loaded.view(), eventView)
  loaded.act('event:leave')
  assert(loaded.view().sanctuary!.trained)
  act('event:leave')
  act('sanctuary:leave')
  const settle = (site: string) => {
    act(site)
    for (let i = 0; i < 12 && view().phase === 'battle'; i++) {
      for (const e of view().battle!.enemies)
        if (!e.defeated) {
          act(e.id)
          const bolt = view().battle!.hand.find((c) => c.baseName === '火焰箭')
          if (bolt) act(bolt.id)
        }
      act('resolve')
    }
    assert.equal(view().phase, 'reward')
    assert.deepEqual(
      view().choices.map((c) => c.id),
      ['take:0', 'take:1', 'take:2', ...(view().choices.length===5?['take:3']:[]), 'skip'],
    )
  }
  settle('node:v3')
  const offerIds=view().choices.map(c=>c.label)
  act('study')
  assert.equal(view().phase,'study')
  act('map')
  assert.equal(view().phase,'reward')
  assert.deepEqual(view().choices.map(c=>c.label),offerIds)
  assert.equal(view().xp, 25)
  const reward = read(),
    oldCount = data().cards.length
  act('take:0')
  assert.equal(data().cards.length, oldCount + 1)
  assert.deepEqual([view().playerLevel, view().xp], [2, 25])
  assert(!view().study!.canFuse)
  act('map')
  settle('node:v4')
  assert.deepEqual([view().playerLevel, view().xp, view().stats.shield], [4, 25, 26])
  act('skip')
  assert.equal(view().playerLevel, 5)
  act('map')
  const hp = view().hp
  settle('node:v5')
  assert.equal(view().playerLevel, 7)
  assert(view().hp <= Math.min(10, hp + 2))
  store(reward)
  const skip = await import('../src/game/api.ts?normal-skip')
  skip.act('continue')
  skip.act('skip')
  assert.deepEqual([skip.view().playerLevel, skip.view().xp, data().cards.length], [3, 25, oldCount])
  grantXp(r, 275)
  grantXp(r, 25)
  assert.deepEqual([r.playerLevel, r.points, r.xp, r.stats.shield], [4, 3, 0, 26])
}
