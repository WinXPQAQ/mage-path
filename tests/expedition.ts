// 仅在测试进程内控制随机种子，所有操作经过与界面相同的公开入口。
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { act as dispatch, view } from '../src/game/api'
import { enqueue, resolve, hand, type Battle } from '../src/game/combat'
import { rng } from '../src/game/atlas'
const path = process.env.MAGE_REPLAY_OUT
let record: string[] = []
const act = (id: string) => {
  record.push(id)
  dispatch(id)
}
let stored = '',
  seed = 1
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: () => stored,
    setItem: (_: string, s: string) => {
      stored = s
    },
  },
})
Object.defineProperty(globalThis, 'crypto', {
  value: {
    getRandomValues: (a: Uint32Array) => {
      a[0] = seed
      return a
    },
  },
})
function evaluate(b: Battle, origin: Battle) {
  const before = origin.enemies.reduce((s, e) => s + e.hp, 0),
    after = b.enemies.reduce((s, e) => s + e.hp, 0)
  return (
    (before - after) * 1.1 +
    Math.min(16, b.shield) * 0.5 +
    (b.hp - origin.hp) * 9 +
    30 * (b.enemies.filter((e) => e.hp <= 0).length - origin.enemies.filter((e) => e.hp <= 0).length) +
    b.enemies.reduce((s, e) => s + (e.status['焚烧'] ?? 0) * 1.3 + (e.status['火毒'] ?? 0) * 2, 0) +
    (after === 0 ? 100 : 0)
  )
}
function plan(b: Battle) {
  const frontier = [{ b, ids: [] as string[], score: -Infinity }]
  let best = { ids: [] as string[], score: -Infinity }
  for (let depth = 0; depth < 12 && frontier.length; depth++) {
    const next: typeof frontier = []
    for (const node of frontier)
      for (const c of hand(node.b))
        for (const [i, e] of node.b.enemies.entries()) {
          if (!e.hp) continue
          const test = structuredClone(node.b)
          test.target = i
          if (!enqueue(test, c.uid)) continue
          const pred = structuredClone(test)
          resolve(pred)
          const score = evaluate(pred, b),
            ids = [...node.ids, 'target:' + i, 'cast:' + c.uid]
          if (score > best.score) best = { ids, score }
          next.push({ b: test, ids, score })
        }
    next.sort((a, b) => b.score - a.score)
    frontier.splice(0, frontier.length, ...next.slice(0, 3))
  }
  return best.ids
}
let won = 0,
  echoes = 0, levels = 0, taken = 0, skipped = 0
const end: string[] = []
const count = Number(process.argv[2]) || 5
for (let i = 0; i < count; i++) {
  record = []
  seed = i + Number(process.env.MAGE_FIRST_SEED ?? 1)
  const random = rng(seed)
  let prepared = false
  const forges = new Set<string>()
  act('expedition')
  for (let turn = 0; turn < 750; turn++) {
    const v = view(),
      r = JSON.parse(stored)
    if (v.phase === 'win' || v.phase === 'loss') {
      levels += v.playerLevel
      won += Number(v.phase === 'win')
      end.push(v.phase + ' L' + v.level + ' ' + v.wins + '战')
      break
    }
    if (v.phase === 'gift') {
      act(v.gift!.offers.find((o) => o.slot === 2)!.actionId)
      continue
    }
    if (v.phase === 'realm') {
      act('realm:' + Math.floor(random() * (v.realmOffers?.length || 1)))
      continue
    }
    if (v.phase === 'map') {
      if (!prepared) {
        prepared = true
        act('study')
        continue
      }
      const open = v.nodes.filter((x) => x.status === 'open')
      assert(open.length, JSON.stringify({seed, level:v.level, inRift:r.inRift, node:r.node}))
      act((open.find((x) => x.kind === 'rift') ?? open[Math.floor(random() * open.length)]).id)
    } else if (v.phase === 'battle') {
      for (const id of plan(r.battle)) act(id)
      act('resolve')
    } else if (v.phase === 'reward') {
      const picks = v.choices.filter((x) => x.id.startsWith('take'))
      const wanted = picks.find(c => ['二重唱','聚能核','引火种','黑洞坠击','等离子弧'].includes(c.label))
      if (wanted || random() < .50) { taken++; act((wanted ?? picks[0]).id) }
      else { skipped++; act('skip') }
    } else if (v.phase === 'study') {
      while (JSON.parse(stored).points > 0) {
        const st = JSON.parse(stored).stats
        act(
          'grow:' + (st.purity < 3 ? 'purity' : st.mana < 8 ? 'mana' : st.memory < 12 ? 'memory' : 'purity'),
        )
      }
      const s = v.study!,
        base = s.book.find((c) => c.name === '火球'),
        ice = s.collection.find((c) => c.name === '寒冰锥')
      if (s.canFuse && base && ice) {
        act(base.id)
        act('book:material')
        act(ice.id)
        act('book:fuse')
      }
      const boost = s.collection.find((c) => c.name === '二重唱'),
        spell = s.book.find((c) => c.name === '热冲击')
      if (view().study!.canFuse && boost && spell) {
        act(spell.id)
        act('book:material')
        act(boost.id)
        act('book:fuse')
      }
      act('map')
    } else if (v.phase === 'event') {
      if (v.sanctuary) {
        const key = v.level + ':' + r.node
        if (!v.sanctuary.trained) act('sanctuary:meditate')
        else if (!forges.has(key)) { forges.add(key); act('sanctuary:study') }
        else act('sanctuary:leave')
        continue
      }
      const options = v.choices.filter(c => !c.disabled)
      const pick =
        options.find((x) => x.id === 'event:enter') ??
        options.find((x) => x.id.startsWith('event:return')) ??
        options.find((x) => x.id === 'event:trace') ??
        options.find(x => ['event:harvest','event:potion','event:rune','event:rest'].includes(x.id)) ?? options.find(x=>x.id==='event:leave') ?? options[0]
      if (pick.id === 'event:enter') echoes++
      act(pick.id)
    } else assert.fail(v.phase)
  }
  assert(['win', 'loss'].includes(view().phase))
  if (path && view().phase === 'win') {
    writeFileSync(path, JSON.stringify({ seed, actions: record }))
    break
  }
}
console.log(
  JSON.stringify({
    seeds: end.length,
    won,
    averageLevel: +(levels / end.length).toFixed(2), taken, skipped, takeRate: +(taken/(taken+skipped)).toFixed(4),
    echoes,
    lossesByFloor: [1, 2, 3].map((l) => end.filter((s) => s.startsWith('loss L' + l)).length),
  }),
)

if (!path && count === 100 && Number(process.env.MAGE_FIRST_SEED ?? 1) === 1) {
  assert(won >= 35 && won <= 55, '种子 1–100 的通关率超出 35%–55%：' + won + '%')
}
