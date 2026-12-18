// 公开规则上的固定策略。只查看当前商选、图上显示的节点、当前窗口与预告。
// 不读取未来地图种子、未揭示的掉落和后续回合的脚本。
import { strict as assert } from 'node:assert'
import { appendFileSync, writeFileSync } from 'node:fs'
import { act as dispatch, view } from '../src/game/api'
import { hand, enqueue, resolve, type Battle } from '../src/game/combat'
import { defs, card, fusion, mainElement, type Card } from '../src/game/cards'
import type { GameView, MapNode } from '../src/game/types'

const schools = {
  thermal: [
    '热冲击',
    '火球',
    '火焰箭',
    '沸点分流',
    '炎幕蒸腾',
    '燃烬仪式',
    '天火印记',
    '烈焰封锁',
    '引火种',
    '斥力壁垒',
  ],
  current: [
    '链式电弧',
    '闪电箭',
    '接地回路',
    '偏转磁场',
    '高压雷暴',
    '跃迁线圈',
    '过载雷矛',
    '暴风雪幕',
    '火球',
    '火焰箭',
    '斥力壁垒',
  ],
  riposte: [
    '冲量拳',
    '架返印',
    '连环震击',
    '斥力壁垒',
    '贯通重拳',
    '暗劲透体',
    '破盾冲撞',
    '崩山一击',
    '火球',
    '火焰箭',
  ],
}
const args = process.argv.slice(2)
const allSchools = args.length === 1 && /^\d+$/.test(args[0])
const [requestedSchool, first, count, output] = allSchools ? ['', args[0], '1'] : args
const selectedSchools = (allSchools ? Object.keys(schools) : [requestedSchool]) as (keyof typeof schools)[]
assert(selectedSchools.every(s => Object.hasOwn(schools, s)) && (allSchools || output) && Number(count) > 0)
let school: keyof typeof schools
let rank: string[]
const naive = process.env.MAGE_MISPLAY === '1'
let seed = 0,
  saved = '',
  actions: string[] = [],
  battles: any[] = [],
  rooms: string[] = [],
  offers: string[][] = [],
  uses: Record<string, number> = {},
  seen = new Set<string>()
const signature: Record<string, string> = { thermal: '沸点分流', current: '接地回路', riposte: '架返印' }
let exclude: string | undefined
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: () => saved,
    setItem: (_: string, v: string) => {
      saved = v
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
function act(s: string) {
  actions.push(s)
  dispatch(s)
}
const read = () => JSON.parse(saved)
function nameRank(n: string) {
  const i = rank.indexOf(n)
  return i < 0 ? 200 : i
}
function evaluate(b: Battle, start: Battle) {
  const foes = b.enemies.filter((e) => e.hp > 0)
  if (b.hp <= 0) return -100000 - foes.length * 100 - b.enemies.reduce((s, e) => s + e.hp, 0)
  if (!foes.length) return 50000 + b.hp * 80
  return (
    (b.hp - start.hp) * 24 +
    Math.min(b.shield, 40) * 0.93 +
    b.enemies.reduce(
      (s, e, i) =>
        s +
        (start.enemies[i].hp - e.hp) * 1.1 +
        (!e.hp ? 29 : 0) +
        (e.hp
          ? Math.min(
              e.hp,
              (e.status['焚烧'] ?? 0) * 1.65 + (e.status['内伤'] ?? 0) * 1.4 + (e.status['侵蚀'] ?? 0) * 1.2,
            ) +
            0.06 * (e.status['冰冻'] ?? 0) +
            0.075 * (e.status['麻痹'] ?? 0)
          : 0),
      0,
    )
  )
}
function plan(b: Battle) {
  if (naive) {
    const copy = structuredClone(b),
      ids: string[] = []
    for (const c of hand(copy)) if (enqueue(copy, c.uid)) ids.push('cast:' + c.uid)
    return ids
  }
  const front = [{ state: b, ids: [] as string[], s: 0 }]
  let empty = structuredClone(b)
  resolve(empty)
  let best = { ids: [] as string[], s: evaluate(empty, b) }
  for (let depth = 0; depth < 10 && front.length; depth++) {
    const next: typeof front = [],
      fingerprints = new Set<string>()
    for (const node of front)
      for (const c of hand(node.state))
        for (const [i, e] of node.state.enemies.entries()) {
          if (!e.hp) continue
          const queued = structuredClone(node.state)
          queued.target = i
          if (!enqueue(queued, c.uid)) continue
          const pred = structuredClone(queued)
          resolve(pred)
          const s = evaluate(pred, b)
          const ids = [...node.ids, 'target:' + i, 'cast:' + c.uid]
          if (s > best.s) best = { ids, s }
          // 同一张牌的相同当前结果只保留一个目标；保留不同尾牌和剩余法力以便继续展开。
          const key = [
            c.uid,
            queued.mana,
            s,
            pred.temperature,
            ...pred.enemies.map((e) => e.hp + '/' + e.block),
          ].join('|')
          if (!fingerprints.has(key)) {
            next.push({ state: queued, ids, s })
            fingerprints.add(key)
          }
        }
    if (best.s >= 50000) break
    next.sort((a, z) => z.s - a.s)
    front.splice(0, front.length, ...next.slice(0, 4))
  }
  return best.ids
}
function quality(c: Card) {
  const m = c.mods,
    val = (k: string) => m[k] ?? 0
  return (
    val('直伤') * 1.5 +
    val('格挡') * 0.85 +
    val('护盾') * 1.4 +
    val('咒减费') * 5 +
    val('麻痹') * 0.095 +
    val('动量') * 2 +
    val('引燃') * 4 +
    val('内伤') * 0.8 +
    val('焚烧') * 0.8 +
    (c.mix[mainElement(c)] ?? 0) * 0.055 +
    c.handles.reduce((s, h) => s + ({ 扩散: 5, 二重: 6, 瞬发: 9, 超载: 4, 穿魂: 4, 锚驻: 4 }[h] ?? 2), 0) -
    c.cost * 3
  )
}
function materialValue(base: Card, material: Card, spare: number) {
  const p = fusion(base, material)
  if (typeof p === 'string' || p.name !== base.name || p.pages - base.pages > spare || base.k >= 3)
    return -100
  return quality(p) - quality(base) - (p.pages - base.pages) * 0.5
}
function arrange() {
  const r = read()
  while (read().points > 0) {
    const s = read().stats
    act(
      'grow:' +
        (s.purity < 2
          ? 'purity'
          : s.mana < 7
            ? 'mana'
            : s.purity < 4
              ? 'purity'
              : s.mana < 8
                ? 'mana'
                : 'purity'),
    )
  }
  let stock = read().cards as Card[]
  if (view().study!.canFuse && school === 'thermal') {
    const base = stock.find((c) => c.name === '火球'),
      ice = stock.find((c) => c.name === '寒冰锥')
    if (base && ice && !stock.some((c) => c.name === '热冲击')) {
      act('select:' + base.uid)
      act('book:material')
      act('select:' + ice.uid)
      act('book:fuse')
    }
  }
  stock = read().cards
  const desired: Card[] = [],
    names = new Set<string>()
  for (const c of stock.slice().sort((a, z) => nameRank(a.name) - nameRank(z.name))) {
    if (
      c.name === exclude ||
      names.has(c.name) ||
      desired.length >= 4 ||
      desired.reduce((s, c) => s + c.pages, 0) + c.pages > r.stats.memory
    )
      continue
    names.add(c.name)
    desired.push(c)
  }
  const barrierIdx = desired.findIndex((c) => c.name === '斥力壁垒')
  if (barrierIdx > 0) desired.unshift(...desired.splice(barrierIdx, 1))
  for (const uid of read().book as string[])
    if (!desired.some((c) => c.uid === uid)) {
      act('select:' + uid)
      act('book:remove')
    }
  for (const [i, c] of desired.entries()) {
    const ids = read().book as string[]
    if (!ids.includes(c.uid)) {
      act('select:' + c.uid)
      act('book:add')
    }
    let at = read().book.indexOf(c.uid)
    if (at > i) {
      act('select:' + c.uid)
      while (at-- > i) act('book:up')
    }
  }
  // 用藏卷而非已装订的战术部件作材料。在书容约束内优先改善廉价咒或多段/群攻。
  for (let slot = 0; slot < 2 && view().study!.canFuse; slot++) {
    const r = read(),
      owned = r.cards as Card[],
      book = owned.filter((c) => r.book.includes(c.uid))
    const spare = r.stats.memory - book.reduce((s, c) => s + c.pages, 0)
    let best: { a: Card; b: Card; q: number } | undefined
    for (const base of book)
      for (const mat of owned.filter((c) => c.name !== exclude && !r.book.includes(c.uid))) {
        const mult =
          defs[base.name].tier === '咒' || ['链式电弧', '连环震击', '沸点分流'].includes(base.name) ? 1.4 : 1
        const q = materialValue(base, mat, spare) * mult
        if (q > 1.4 && (!best || q > best.q)) best = { a: base, b: mat, q }
      }
    if (!best) break
    act('select:' + best.a.uid)
    act('book:material')
    act('select:' + best.b.uid)
    act('book:fuse')
  }
  act('map')
}
function route(v: GameView) {
  const open = v.nodes.filter((n) => n.status === 'open')
  const score = (n: MapNode) => {
    if (n.kind === 'boss') return 10
    if (n.kind === 'camp') return v.hp <= 8 ? 10 : 5
    if (n.kind === 'rift') return v.hp >= 7 && v.level <= 2 ? 8 : 1
    if (n.kind === 'battle') return v.hp >= 6 ? 7 : 2
    if (n.kind === 'event') return 6
    return v.level === 1 && v.hp >= 8 && v.wins >= 1 ? 8.5 : 0
  }
  return open.sort((a, z) => score(z) - score(a))[0]
}
if (output) writeFileSync(output, '')
function runSeed(ix: number) {
  seed = Number(first) + ix
  actions = []
  battles = []
  rooms = []
  offers = []
  uses = {}
  seen = new Set()
  act('expedition')
  for (let t = 0; t < 750; t++) {
    const v = view()
    if (['win', 'loss'].includes(v.phase)) break
    if (v.phase === 'gift') {
      act(v.gift!.offers.find((o) => o.slot === 2)!.actionId)
      continue
    }
    if (v.phase === 'realm') {
      const offers = v.realmOffers ?? []
      const pref = school === 'thermal' ? '火冰' : school === 'current' ? '电冰' : '力重'
      const matched = Array.from(pref)
        .map((el) => offers.findIndex((x) => x.element === el))
        .find((i) => i >= 0)
      const r = read()
      const hasCold = (r.cards as Card[]).some(
        (c) => ['寒冰锥', '热冲击', '霜雾护壁', '冰封仪式'].includes(c.name) && (r.book as string[]).includes(c.uid),
      )
      const safeFallback = !hasCold ? offers.findIndex((x) => x.element !== '火') : 0
      const pick = matched !== undefined ? matched : safeFallback >= 0 ? safeFallback : 0
      act('realm:' + pick)
      continue
    }
    if (v.phase === 'map') {
      const r = read()
      if (!r.entered && !seen.has('starter')) {
        seen.add('starter')
        const starter = v.choices.find((c) => c.id === 'path:' + school)
        if (starter) act(starter.id)
        act('study')
        continue
      }
      const n = route(v)
      rooms.push(v.level + ' · ' + v.region!.name + ' · ' + n.label)
      act(n.id)
    } else if (v.phase === 'battle') {
      const b = read().battle as Battle
      if (b.round === 1)
        battles.push({
          level: v.level,
          enemy: b.id,
          hp: b.hp,
          shield: b.shield,
          book: b.book.map((c) => c.name),
          rounds: [],
        })
      for (const id of plan(b)) {
        if (id.startsWith('cast:')) {
          const c = b.book.find((c) => c.uid === id.slice(5))
          if (c) uses[c.name] = (uses[c.name] ?? 0) + 1
        }
        act(id)
      }
      battles
        .at(-1)
        .rounds.push({
          round: b.round,
          queue: read().battle.queue.map((q: any) => [b.book.find((c) => c.uid === q.uid)?.name, q.target]),
          forecast: view().battle!.forecast,
        })
      act('resolve')
      const actual = view()
      battles.at(-1).rounds.at(-1).after = {
        phase: actual.phase,
        hp: actual.hp,
        shield: actual.battle?.shield,
        enemies: actual.battle?.enemies.map((e) => [e.label, e.hp]),
      }
    } else if (v.phase === 'reward') {
      const picks = v.choices.filter((c) => c.id.startsWith('take:'))
      offers.push(picks.map((c) => c.label))
      const stock: Card[] = read().cards
      const r = read(),
        active = stock.filter((c) => r.book.includes(c.uid)),
        spare = r.stats.memory - active.reduce((s, c) => s + c.pages, 0)
      const score = (n: string) => {
        const rankScore = nameRank(n) + (stock.some((c) => c.name === n) ? 80 : 0)
        const q = Math.max(0, ...active.map((c) => materialValue(c, card(n, 'reward'), spare)))
        return Math.min(rankScore, q > 1.4 ? 12 - q : 200)
      }
      const best = picks.sort((a, z) => score(a.label) - score(z.label))[0]
      act(best && score(best.label) < 70 ? best.id : 'skip')
    } else if (v.phase === 'study') arrange()
    else if (v.phase === 'event') {
      if (v.sanctuary) {
        const key = 'forge:' + v.level + ':' + read().node
        if (!v.sanctuary.trained) act('sanctuary:meditate')
        else if (!seen.has(key)) { seen.add(key); act('sanctuary:study') }
        else act('sanctuary:leave')
        continue
      }
      const order = [
        'event:enter',
        'event:rest',
        'event:return',
        'event:harvest',
        'event:trace',
        'event:leave',
      ]
      const c =
        order.map((id) => v.choices.find((c) => c.id === id && !c.disabled)).find(Boolean) ??
        v.choices.find((c) => !c.disabled)!
      act(c!.id)
    } else throw Error(v.phase)
  }
  const v = view()
  assert(['win', 'loss'].includes(v.phase), seed + ' ' + v.phase)
  if (allSchools) {
    console.log(JSON.stringify({ seed, school, phase: v.phase, level: v.level, hp: v.hp, wins: v.wins }))
    if (seed === 940001) assert.deepEqual([v.phase, v.level, v.hp], ['win', 3, 10])
    return
  }
  appendFileSync(
    output,
    JSON.stringify({
      seed,
      school,
      phase: v.phase,
      level: v.level,
      wins: v.wins,
      hp: v.hp,
      last: battles.at(-1)?.enemy,
      uses,
      roomsByLevel: [1, 2, 3].map((l) => battles.filter((b) => b.level === l).length),
      minHp: Math.min(...battles.flatMap((b) => b.rounds.map((r: any) => r.after.hp))),
      ...(ix === 0 ? { actions, rooms, battles, offers } : {}),
    }) + '\n',
  )
}
for (school of selectedSchools) {
  rank = schools[school]
  exclude = process.env.MAGE_NO_SIGNATURE === '1' ? signature[school] : undefined
  for (let ix = 0; ix < Number(count); ix++) runSeed(ix)
}
