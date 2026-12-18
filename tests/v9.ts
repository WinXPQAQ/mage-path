import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { biomes } from '../src/game/biomes'
import { card, fullName } from '../src/game/cards'
import {
  attack,
  battleHand,
  enemy,
  enemyBadges,
  enqueue,
  guard,
  makeIntentAudit,
  nextRound,
  previewIntents,
  queueView,
  recordBeat,
  resolve,
  snapshot,
  startBattle,
  undo,
  type Battle,
} from '../src/game/combat'
import { encounter, type Site } from '../src/game/atlas'
import {
  buildCruciblePendingView,
  checkCrucibleBranchSafety,
  isDirectDefense,
  isReliableDamage,
  planCrucibleOutcome,
  rollGiftState,
  type GiftRunContext,
} from '../src/game/gifts'
import {
  activeVoiceCount,
  classifyBeatLandSfx,
  classifyBeatWindupSfx,
  feedback,
  pendingTimerCount,
  playBattleSfx,
  playBeatLandSfx,
  playBeatWindupSfx,
  playGroupLandSfx,
  resetSoundForTest,
  runWithSfxSuppressed,
  setAudioBackendForTest,
  setBattleSfxObserver,
  setSoundEnabled,
  stopAllSfx,
  toggleSound,
  type BattleSfxEvent,
  type SoundContextLike,
} from '../src/game/sound'
import type { BattleView, Beat, Element } from '../src/game/types'
import { formatTransitionPill } from '../src/battle/fieldHud'
import { sequence } from '../src/ui/clashCards'
import { giftScreen } from '../src/ui/phase2'

const stats = { mana: 6, purity: 0, thought: 3, memory: 10, shield: 22 }
const eliteSite = (v = 1): Site => ({ id: 'e0', kind: 'elite', x: 0.5, y: 0.5, links: [], variant: v })
const lightBiome = biomes.find((b) => b.element === '光')!
const poisonBiome = biomes.find((b) => b.element === '蚀')!
const magicBiome = biomes.find((b) => b.element === '魔')!
const windBiome = biomes.find((b) => b.element === '风')!
const forceBiome = biomes.find((b) => b.element === '力')!

function makeBattleViewFrom(b: Battle, withNextRound = true): BattleView {
  const sim = structuredClone(b)
  const audit = makeIntentAudit(sim)
  const timeline = resolve(sim, audit)
  let hasNextRound = false
  if (withNextRound && sim.hp > 0 && sim.enemies.some((e) => e.hp > 0)) {
    const before = snapshot(sim)
    nextRound(sim)
    hasNextRound = true
    recordBeat(sim, timeline, before, {
      turnStart: true,
      actionKind: 'round',
      targetSide: 'field',
      transitionEvents: sim.lastTransitionEvents ? structuredClone(sim.lastTransitionEvents) : undefined,
      actor: '法术书',
      side: 'world',
      name: '书页轮转',
      target: '战场',
      group: (timeline.at(-1)?.group ?? 0) + 1,
      detail: 'round',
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
    timeline,
    last: b.last,
    field: b.field,
    forecastData: {
      hp: sim.hp,
      maxHp: 10,
      shield: sim.shield,
      block: sim.block,
      temperature: sim.temperature,
      victory: sim.hp > 0 && sim.enemies.every((e) => !e.hp),
      defeat: !sim.hp,
      transitionEvents:
        hasNextRound && sim.lastTransitionEvents ? structuredClone(sim.lastTransitionEvents) : undefined,
      enemies: sim.enemies.map((e, index) => ({
        index,
        entityId: e.entityId ?? 'e' + (index + 1),
        name: e.name,
        hp: e.hp,
        maxHp: e.maxHp,
        block: e.block,
        defeated: !e.hp,
      })),
    },
    enemies: b.enemies.map((e, i) => ({
      index: i,
      entityId: e.entityId ?? 'e' + (i + 1),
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
      splitThreshold: e.formal && e.eliteKind === 'mother' ? Math.ceil(e.maxHp / 2) : undefined,
      intent: [],
      status: '',
      selected: b.target === i,
      art: e.art,
      id: 'target:' + i,
    })),
  } as unknown as BattleView
}

// =========================================================================
// 1. Track A2: Mirror Scout single badge & single tag; Forbidden Turn single tag
// =========================================================================
{
  const scout = enemy('镜面斥候', 'wisp', 32, [
    [{ name: '铺设镜面', kind: 'charge', value: 0, element: '光', tier: '咒', trait: 'mirror' }],
  ])
  scout.formal = true
  const b = startBattle([card('法术反制', 'a0'), card('魔力护盾', 'a1')], stats, 10, [scout], 1, '光')
  const html = sequence(makeBattleViewFrom(b))
  const mirrorIcons = html.match(/data-icon="mirror"/g) ?? []
  assert.equal(mirrorIcons.length, 1, '铺设镜面卡面只允许 1 个镜面图标: ' + html)
  assert(!html.includes('1击'), '铺设镜面不得残留旧的「1击」角标')
  const aria = /aria-label="([^"]+)"/.exec(html)?.[1] ?? ''
  assert.equal((aria.match(/吞1段/g) ?? []).length, 1, '铺设镜面 aria-label 须恰好报一次「吞1段」: ' + aria)
  const cardOpen = /<span tabindex="0"[^>]*data-e="0-0"[^>]*>/.exec(html)?.[0] ?? ''
  const cardTip = /data-tip="([^"]+)"/.exec(cardOpen)?.[1] ?? ''
  const cardGlyphs = /data-glyphs="([^"]+)"/.exec(cardOpen)?.[1] ?? ''
  assert.equal((cardTip.match(/吞1段/g) ?? []).length, 0, '铺设镜面整卡正文不得重复「吞1段」（图例已显）: ' + cardTip)
  assert.equal((cardGlyphs.match(/吞1段/g) ?? []).length, 2, '铺设镜面图例与子说明应各自保持单次「吞1段」')

  // Countered state: mirror whole-card tooltip STILL dedupes 吞1段, preserves cancel reason & aria-label; undo restores
  assert(enqueue(b, 'a0'))
  const counteredHtml = sequence(makeBattleViewFrom(b))
  const cOpen = /<span tabindex="0"[^>]*data-e="0-0"[^>]*>/.exec(counteredHtml)?.[0] ?? ''
  assert(cOpen.includes('countered'), '铺设镜面被反制后须带 countered 类: ' + cOpen)
  const cTip = /data-tip="([^"]+)"/.exec(cOpen)?.[1] ?? ''
  const cAria = /aria-label="([^"]+)"/.exec(cOpen)?.[1] ?? ''
  const cGlyphs = /data-glyphs="([^"]+)"/.exec(cOpen)?.[1] ?? ''
  assert.equal((cTip.match(/吞1段/g) ?? []).length, 0, '铺设镜面反制态整卡正文不得重复「吞1段」: ' + cTip)
  assert(cTip.includes('已被法术反制取消'), '铺设镜面反制态正文须保留取消原因: ' + cTip)
  assert.equal((cAria.match(/吞1段/g) ?? []).length, 1, '铺设镜面反制态读屏须保留单次「吞1段」: ' + cAria)
  assert(cAria.includes('已被法术反制取消'), '铺设镜面反制态读屏须保留取消原因: ' + cAria)
  assert.equal((cGlyphs.match(/吞1段/g) ?? []).length, 2, '铺设镜面反制态图例保持单次「吞1段」')
  undo(b)
  const restoredOpen = /<span tabindex="0"[^>]*data-e="0-0"[^>]*>/.exec(sequence(makeBattleViewFrom(b)))?.[0] ?? ''
  assert(!restoredOpen.includes('countered'), '撤回反制后应恢复常态')
  assert.equal(((/data-tip="([^"]+)"/.exec(restoredOpen)?.[1] ?? '').match(/吞1段/g) ?? []).length, 0)

  const librarian = enemy('禁咒司书', 'wisp', 32, [
    [{ name: '禁忌翻页', kind: 'charge', value: 0, element: '魔', tier: '咒', trait: 'turn' }],
  ])
  librarian.formal = true
  const b2 = startBattle([card('火焰箭', 'b0'), card('魔力护盾', 'b1')], stats, 10, [librarian], 1, '魔')
  const html2 = sequence(makeBattleViewFrom(b2))
  assert.equal((html2.match(/data-icon="window"/g) ?? []).length, 1, '禁忌翻页须有且仅有 1 个翻书图标')
  const aria2 = /aria-label="([^"]+)"/.exec(html2)?.[1] ?? ''
  assert.equal((aria2.match(/翻书\+1/g) ?? []).length, 1, '禁忌翻页 aria-label 须恰好报一次「翻书+1」: ' + aria2)
  const libOpen = /<span tabindex="0"[^>]*data-e="0-0"[^>]*>/.exec(html2)?.[0] ?? ''
  const libTip = /data-tip="([^"]+)"/.exec(libOpen)?.[1] ?? ''
  assert.equal((libTip.match(/翻书\+1/g) ?? []).length, 1, '禁忌翻页整卡正文须保留单次「翻书+1」: ' + libTip)
}

// =========================================================================
// 2. Track A3: Structured transitionEvents (Venom Mother split + Twin Mirrors revive)
// =========================================================================
{
  // Mother 38 HP (exactly 50% of 76): NO split event
  const m38 = encounter(poisonBiome, 1, eliteSite(1))
  m38[0].hp = 38
  m38[0].script = [[guard('粘液厚膜', 6, '蚀')]]
  const b38 = startBattle([card('魔力护盾', 'm0')], stats, 10, m38, 1, '')
  const v38 = makeBattleViewFrom(b38)
  assert.equal(v38.forecastData.transitionEvents, undefined, '母泥 38 血（恰好半血）绝不触发分裂事件')

  // Mother 37 HP (<50%, gains block during turn): 1 split event [19, 18], preSplitHp 37
  const m37 = encounter(poisonBiome, 1, eliteSite(1))
  m37[0].hp = 37
  m37[0].script = [[guard('粘液厚膜', 6, '蚀')]]
  const b37 = startBattle([card('魔力护盾', 'm1')], stats, 10, m37, 1, '')
  const v37 = makeBattleViewFrom(b37)
  const ev37 = v37.forecastData.transitionEvents
  assert(ev37 && ev37.length === 1 && ev37[0].kind === 'split', '母泥 37 血须产出 1 条 split 结构化事件')
  assert.equal(ev37[0].preSplitHp, 37)
  assert.deepEqual(ev37[0].childHps, [19, 18])

  // Mother 1 HP: 1 split event with single child [1]
  const m1 = encounter(poisonBiome, 1, eliteSite(1))
  m1[0].hp = 1
  m1[0].script = [[guard('粘液厚膜', 6, '蚀')]]
  const b1 = startBattle([card('魔力护盾', 'm2')], stats, 10, m1, 1, '')
  const v1 = makeBattleViewFrom(b1)
  const ev1 = v1.forecastData.transitionEvents
  assert(ev1 && ev1.length === 1 && ev1[0].kind === 'split')
  assert.deepEqual(ev1[0].childHps, [1], '母泥 1 血单子分裂 childHps=[1]')

  // Mother 37 HP + next-round echo damaging ONLY child 0: real per-child HP [14, 18] (NOT 16+16)
  const mEcho = encounter(poisonBiome, 1, eliteSite(1))
  mEcho[0].hp = 37
  mEcho[0].script = [[guard('粘液厚膜', 6, '蚀')]]
  const bEcho = startBattle([card('魔力护盾', 'm3')], stats, 10, mEcho, 1, '')
  bEcho.echoes.push({ round: 2, card: card('寒冰锥', 'echo0'), target: 0, scale: 1 })
  const vEcho = makeBattleViewFrom(bEcho)
  const evEcho = vEcho.forecastData.transitionEvents?.[0]
  assert(evEcho && evEcho.kind === 'split')
  assert.deepEqual(evEcho.childHps, [14, 18], '裂后回声单打首子须记录真实分血 [14, 18]: ' + JSON.stringify(evEcho.childHps))

  // Twin Mirrors: direct kill (2->1 and 1->0)
  for (const revBefore of [2, 1]) {
    const twins = encounter(lightBiome, 1, eliteSite(1))
    twins[0].hp = 4
    twins[0].status['剩余复生'] = revBefore
    twins[1].hp = 40
    const bt = startBattle([card('火焰箭', 't0'), card('魔力护盾', 't1')], stats, 10, twins, 1, '光')
    assert(enqueue(bt, 't0'))
    const vt = makeBattleViewFrom(bt)
    const rev = vt.forecastData.transitionEvents?.find((x) => x.kind === 'revive')
    assert(rev && rev.kind === 'revive', `双镜直击复生(${revBefore}->${revBefore - 1})须产出 revive 事件`)
    assert.equal(rev.revivesBefore, revBefore)
    assert.equal(rev.revivesAfter, revBefore - 1)
    assert.equal(rev.diedInEndDot, false)
    assert.equal(rev.hp, 19)
  }

  // Twin Mirrors: pure end-of-round DoT kill (侵蚀 + 蔓延 and 引燃, 2->19 without direct hit!)
  for (const dotMode of ['erode', 'ignite'] as const) {
    const twins = encounter(lightBiome, 1, eliteSite(1))
    twins[0].hp = 2
    if (dotMode === 'erode') {
      twins[0].status['侵蚀'] = 3
      twins[0].status['蔓延'] = 1
      twins[1].script = [[attack('折光微刺', 4, '光')]]
    } else {
      twins[0].status['引燃'] = 4
    }
    twins[1].hp = 40
    const bt = startBattle([card('魔力护盾', 'td0')], stats, 10, twins, 1, '')
    const vt = makeBattleViewFrom(bt)
    const rev = vt.forecastData.transitionEvents?.find((x) => x.kind === 'revive')
    assert(rev && rev.kind === 'revive', `双镜纯 DoT(${dotMode}) 轮末击碎须产出 revive 事件`)
    assert.equal(rev.diedInEndDot, true, `纯 DoT(${dotMode}) 致死须标记 diedInEndDot=true`)
    assert.equal(rev.hp, 19)
  }

  // Twin Mirrors: simultaneous double-kill => ZERO revive events
  {
    const twins = encounter(lightBiome, 1, eliteSite(1))
    twins[0].hp = 4
    twins[1].hp = 4
    const bt = startBattle([card('奥能震荡波', 'dk0'), card('魔力护盾', 'dk1')], stats, 10, twins, 1, '')
    assert(enqueue(bt, 'dk0'))
    const vt = makeBattleViewFrom(bt)
    assert.equal(vt.forecastData.victory, true)
    assert.equal(vt.forecastData.transitionEvents, undefined, '双杀同灭零复生事件')
  }

  // Twin Mirrors: revived at round end then immediately shattered again by next-round echo => pill shows 复生后再碎 (NOT 复生 0)
  {
    const twins = encounter(lightBiome, 1, eliteSite(1))
    twins[0].hp = 4
    twins[1].hp = 40
    const bt = startBattle([card('火焰箭', 'es0'), card('魔力护盾', 'es1')], stats, 10, twins, 1, '光')
    assert(enqueue(bt, 'es0'))
    bt.echoes.push({ round: 2, card: card('热冲击', 'echo_kill'), target: 0, scale: 3 })
    const vt = makeBattleViewFrom(bt)
    const rev = vt.forecastData.transitionEvents?.find((x) => x.kind === 'revive')
    assert(rev && rev.kind === 'revive', '双镜复生后遭回响再碎仍须产出 revive 事件')
    assert.equal(rev.hp, 0, '复生后被回响击碎时 revive.hp 应更新为 0')
    const pill = formatTransitionPill(undefined, rev)
    assert(pill.includes('复生后再碎'), '胶囊须改显「复生后再碎」: ' + pill)
    assert(!pill.includes('复生 0'), '胶囊绝不可显示「复生 0」: ' + pill)
    assert(pill.includes('剩余复生 2→1'), '浮层须保留剩余复生计数: ' + pill)

    const dotPill = formatTransitionPill(undefined, { ...rev, diedInEndDot: true })
    assert(dotPill.includes('轮末复生后再碎'), '轮末 DoT 复生再碎须显「轮末复生后再碎」: ' + dotPill)
    assert(!dotPill.includes('复生 0'), '轮末 DoT 胶囊绝不可显示「复生 0」: ' + dotPill)
  }
}

// =========================================================================
// 3. Track A4: Flawed Crucible collectionReason (materials_in_collection vs capacity)
// =========================================================================
{
  const bookCards = [
    card('斥力壁垒', 'u0'),
    card('火焰箭', 'u1'),
    card('烈焰封锁', 'u2'),
    card('火球', 'u3'),
  ]
  const colCards = [card('寒冰锥', 'u4'), card('魔力护盾', 'u5')]
  const ctx: GiftRunContext = {
    seed: 229,
    cards: [...bookCards, ...colCards],
    book: bookCards.map((c) => c.uid),
    stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
  }
  const prod = card('霜雾护壁', 'crucible_0') // 1 page, total book pages = 5 <= 10!
  const planCol = planCrucibleOutcome(ctx, ['u4', 'u5'], prod)
  assert.equal(planCol.productInBook, false)
  assert.equal(planCol.collectionReason, 'materials_in_collection', '两料在藏卷且书容充裕须标 materials_in_collection')

  // True capacity overflow (book already 10/10, product 2 pages after consuming 1-page book card)
  const heavyBook = [
    { ...card('火球', 'h0'), pages: 3 },
    { ...card('烈焰封锁', 'h1'), pages: 3 },
    { ...card('斥力壁垒', 'h2'), pages: 3 },
    { ...card('火焰箭', 'h3'), pages: 1 },
  ]
  const ctxOver: GiftRunContext = {
    seed: 7,
    cards: [...heavyBook, card('魔力护盾', 'h4')],
    book: heavyBook.map((c) => c.uid),
    stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
  }
  const bigProd = { ...card('暴风雪幕', 'crucible_big'), pages: 3 }
  const planOver = planCrucibleOutcome(ctxOver, ['h3', 'h4'], bigProd)
  assert.equal(planOver.productInBook, false)
  assert.equal(planOver.collectionReason, 'capacity', '真实超容须标 capacity')

  // Real seed 229 direct expedition Crucible check via buildCruciblePendingView
  const directCards = [
    card('斥力壁垒', 'd0'),
    card('火焰箭', 'd1'),
    card('烈焰封锁', 'd2'),
    card('火球', 'd3'),
    card('寒冰锥', 'd4'),
    card('魔力护盾', 'd5'),
  ]
  const r229: GiftRunContext = {
    seed: 229,
    cards: directCards,
    book: directCards.slice(0, 4).map((c) => c.uid),
    stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
  }
  const g229 = rollGiftState(r229)
  for (const br of [0, 1] as const) {
    const pv = buildCruciblePendingView(r229, g229, br)
    assert(pv, 'seed 229 Crucible pending view must exist')
    if (pv.collectionReason === 'materials_in_collection') {
      assert(pv.confirmWarning?.includes('都在藏卷，原书不变'), 'materials_in_collection 文案须说明原书不变: ' + pv.confirmWarning)
      assert(!pv.confirmWarning?.includes('书容限制'), 'materials_in_collection 绝不可误报书容限制: ' + pv.confirmWarning)
    } else if (pv.collectionReason === 'capacity') {
      assert(pv.confirmWarning?.includes('书容限制'), 'capacity 文案须说明书容限制')
    }
  }
}

// =========================================================================
// 4. Track A5: Unreached enemy intents after defeat forecast dimmed as .unused + —
// =========================================================================
{
  const foes = [
    enemy('巨锤怪', 'golem', 50, [[attack('致死重锤', 20), attack('尾随补刀', 9, '火')]]),
    enemy('旁观怪', 'wisp', 30, [[attack('后续火花', 7, '火')]]),
  ]
  const book = [card('火焰箭', 'd0'), card('斥力壁垒', 'd1'), card('法术反制', 'd2')]
  const b = startBattle(book, { ...stats, shield: 0 }, 10, foes, 1, '火')
  // Empty queue -> enemy 0-0 kills player (20 >= 10), so 0-1 and 1-0 are unreached!
  const bv = makeBattleViewFrom(b)
  assert.equal(bv.forecastData.defeat, true, '空队列必为战败预告')
  const html = sequence(bv)
  // Lethal card 0-0 must remain bright (not unused, not cancelled)
  const card00 = /<span[^>]*data-e="0-0"[^>]*>/.exec(html)?.[0] ?? ''
  assert(!card00.includes('unused') && !card00.includes('cancelled'), '致死牌 0-0 须保持亮态: ' + card00)
  // Unreached cards 0-1 and 1-0 must be .unused (NOT .cancelled) with — and cleared stale damage
  for (const id of ['0-1', '1-0']) {
    const cardRe = new RegExp(`<span[^>]*data-e="${id}"[^>]*>[\\s\\S]*?<\\/span>(?=<\\/div>|<span tabindex)`)
    const seg = cardRe.exec(html)?.[0] ?? ''
    assert(seg.includes('unused'), `未执行尾牌 ${id} 须带 .unused: ` + seg)
    assert(!seg.includes('cancelled'), `未执行尾牌 ${id} 不得标 .cancelled: ` + seg)
    assert(seg.includes('—'), `未执行尾牌 ${id} 须标 —: ` + seg)
    assert(seg.includes('战斗已结束，这招不会发动'), `未执行尾牌 ${id} 须说明不会发动: ` + seg)
    assert(!seg.includes('本拍 '), `未执行尾牌 ${id} 须清空过期本拍伤害: ` + seg)
    assert(!seg.includes('已被当前队列越过'), `未执行尾牌 ${id} 不得报已被越过: ` + seg)
    assert(seg.includes('data-glyphs="[]"'), `未执行尾牌 ${id} 浮层不应携带过期伤害图标: ` + seg)
  }
  // Undo / adding block restores non-defeat forecast cleanly
  const bSafe = startBattle(book, { ...stats, shield: 25 }, 10, structuredClone(foes), 1, '火')
  const htmlSafe = sequence(makeBattleViewFrom(bSafe))
  assert(!htmlSafe.includes('战斗已结束，这招不会发动'), '安全态下所有敌牌应正常显示预报')
}

// =========================================================================
// 5. Track A6: Element Oath UI copy has zero "uid" internal jargon
// =========================================================================
{
  const prevSearch = typeof location !== 'undefined' ? location.search : ''
  try {
    let checked = false
    for (let s = 1; s <= 50; s++) {
      if (typeof location !== 'undefined') location.search = '?seed=' + s
      if (view().phase !== 'title') act('title')
      act('expedition')
      const v0 = view()
      const offerHtml = giftScreen(v0)
      assert(!/\buid\b/i.test(offerHtml), `种子 ${s} 四选一赠礼首屏不得露出 uid 字样`)
      const oath = v0.gift?.offers.find((o) => o.id === 'element_oath')
      if (!oath) continue
      assert(!/\buid\b/i.test(oath.detail), `种子 ${s} 元素专精契四选一详情不得露出 uid 字样`)
      act(oath.actionId)
      const v1 = view()
      const html = giftScreen(v1)
      assert(!/\buid\b/i.test(html), `种子 ${s} 元素专精契预览 UI 不得露出 uid 字样`)
      assert(html.includes('<h2>元素专精契</h2>'), '须保留极简清爽标题')
      assert(!html.includes('槽 1'), '不得露出内部槽位编号')
      checked = true
      break
    }
    assert(checked, '应在 1..50 种子内验到 element_oath')
  } finally {
    if (typeof location !== 'undefined') location.search = prevSearch
  }
}

// =========================================================================
// 6. Track B: Fake-Clock WebAudio SFX Gate Suite (Full Spec §3.3 Table)
// =========================================================================
{
  let fakeNow = 1000
  let createdContexts = 0
  let createdSources = 0
  let stoppedSources = 0
  let nextTid = 1
  const timers = new Map<number, { at: number; fn: () => void }>()
  let rejectResume = false
  let disableCtx = false

  function advance(ms: number) {
    fakeNow += ms
    for (const [id, t] of [...timers.entries()]) {
      if (t.at <= fakeNow) {
        timers.delete(id)
        t.fn()
      }
    }
  }

  const makeMockParam = () => ({
    value: 1,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
  })

  function makeMockCtx(): SoundContextLike {
    createdContexts++
    return {
      get currentTime() {
        return fakeNow / 1000
      },
      sampleRate: 44100,
      state: rejectResume ? 'suspended' : 'running',
      destination: { connect() {} },
      resume() {
        return rejectResume ? Promise.reject(new Error('autoplay blocked')) : Promise.resolve()
      },
      createOscillator() {
        createdSources++
        return {
          type: 'sine',
          frequency: makeMockParam(),
          connect() {},
          start() {},
          stop() {
            stoppedSources++
          },
        }
      },
      createGain() {
        return { gain: makeMockParam(), connect() {} }
      },
      createBuffer(_ch, len) {
        const data = new Float32Array(len)
        return { getChannelData: () => data } as unknown as AudioBuffer
      },
      createBufferSource() {
        createdSources++
        return {
          buffer: null,
          connect() {},
          start() {},
          stop() {
            stoppedSources++
          },
        }
      },
      createBiquadFilter() {
        return { type: 'lowpass', frequency: makeMockParam(), Q: makeMockParam(), connect() {} }
      },
      createDynamicsCompressor() {
        return {
          threshold: makeMockParam(),
          knee: makeMockParam(),
          ratio: makeMockParam(),
          attack: makeMockParam(),
          release: makeMockParam(),
          connect() {},
        }
      },
      createWaveShaper() {
        return { curve: null, oversample: '2x', connect() {} }
      },
    }
  }

  const log: BattleSfxEvent[] = []
  setAudioBackendForTest({
    nowMs: () => fakeNow,
    createContext: () => (disableCtx ? null : makeMockCtx()),
    setTimeout: (fn, ms) => {
      const id = nextTid++
      timers.set(id, { at: fakeNow + ms, fn })
      return id
    },
    clearTimeout: (id) => {
      timers.delete(id as number)
    },
  })
  setBattleSfxObserver((ev) => log.push(ev))
  resetSoundForTest(true)

  // 6a. Berserker parry_break + 2 parry popups => strictly 1 counter SFX
  {
    const zerk = encounter(forceBiome, 1, eliteSite(1))
    const b = startBattle([card('斥力壁垒', 'z0'), card('火焰箭', 'z1')], stats, 10, zerk, 1, '力')
    assert(enqueue(b, 'z0'))
    const beats = resolve(b)
    const enemyBeat = beats.find((x) => x.side === 'enemy' && x.name === '左斧轻劈')!
    assert(enemyBeat, '应有左斧轻劈拍')
    assert(enemyBeat.queueEffects?.some((fx) => fx.kind === 'parry_break'))
    assert((enemyBeat.popups?.filter((p) => p.kind === 'parry').length ?? 0) >= 2, '力域双斧须产 >=2 条 parry 浮字')
    const cues = classifyBeatLandSfx(enemyBeat)
    assert.deepEqual(
      cues.map((c) => c.kind),
      ['counter'],
      '双斧破势 + 双 parry 浮字须合并为严格 1 次 counter',
    )
  }

  // 6b. Spell Counter (cancel + counter popup) => strictly 1 counter SFX
  {
    const f = enemy('火怪', 'wisp', 30, [[attack('爆裂火球', 10, '火')]])
    const b = startBattle([card('法术反制', 'c0'), card('火焰箭', 'c1')], stats, 10, [f], 1, '火')
    assert(enqueue(b, 'c0'))
    const beats = resolve(b)
    const cb = beats.find((x) => x.side === 'player' && x.sourceBaseName === '法术反制')!
    assert.deepEqual(
      classifyBeatLandSfx(cb).map((c) => c.kind),
      ['counter'],
      '法术反制 cancel + counter 须合并为严格 1 次 counter',
    )
  }

  // 6c. Mirror Scout swallow (光镜吞伤) => mirror_absorb, ZERO player counter
  {
    const scout = enemy('镜面斥候', 'wisp', 30, [[guard('镜面闪身', 4, '光')]])
    scout.formal = true
    const b = startBattle([card('火焰箭', 'ms0'), card('魔力护盾', 'ms1')], stats, 10, [scout], 1, '光')
    assert(enqueue(b, 'ms0'))
    const beats = resolve(b)
    const pb = beats.find((x) => x.side === 'player')!
    const cues = classifyBeatLandSfx(pb)
    assert.deepEqual(
      cues.map((c) => c.kind),
      ['mirror_absorb'],
      '镜面吞伤不得误播我方 counter，应给独立 mirror_absorb',
    )
  }

  // 6d. 5x2 multi-hit (10 total) is NOT heavy_hit; single-hit 8 IS heavy_hit
  {
    const target = enemy('靶', 'golem', 50, [[guard('防', 0)]])
    const multiBeat: Beat = {
      side: 'player',
      actionKind: 'attack',
      actor: '法师',
      name: '二连击',
      target: '靶',
      detail: '',
      group: 1,
      hits: 2,
      element: '力',
      before: { hp: 10, shield: 20, block: 0, mana: 6, temperature: 0, playerStatuses: [], enemies: [{ index: 0, entityId: 'e1', name: '靶', art: 'golem', hp: 50, maxHp: 50, block: 0, power: 0, status: '', statuses: [] }] },
      after: { hp: 10, shield: 20, block: 0, mana: 6, temperature: 0, playerStatuses: [], enemies: [{ index: 0, entityId: 'e1', name: '靶', art: 'golem', hp: 40, maxHp: 50, block: 0, power: 0, status: '', statuses: [] }] },
    }
    assert.deepEqual(classifyBeatLandSfx(multiBeat).map((c) => c.kind), ['hit'], '5×2 合计 10 不得触发 heavy_hit')
    const single8Beat: Beat = {
      ...multiBeat,
      hits: 1,
      after: { ...multiBeat.after!, enemies: [{ ...multiBeat.after!.enemies[0], hp: 42 }] },
    }
    assert.deepEqual(classifyBeatLandSfx(single8Beat).map((c) => c.kind), ['heavy_hit'], '单段 8 伤须触发 heavy_hit')
    void target
  }

  // 6e. 1 shield absorbing double-hit => strictly 1 shield_break
  {
    const foe = enemy('双段怪', 'wisp', 30, [[attack('双连风刃', 5, '风', 2)]])
    const b = startBattle([card('魔力护盾', 'sb0')], { ...stats, shield: 1 }, 10, [foe], 1, '')
    const beats = resolve(b)
    const eb = beats.find((x) => x.side === 'enemy')!
    assert.deepEqual(
      classifyBeatLandSfx(eb).map((c) => c.kind),
      ['shield_break'],
      '1 盾吃双段攻击须严格只碎盾 1 次',
    )
  }

  // 6f. Full block => block_absorb (no HP-loss); Heal-blocked => heal_blocked (no heal)
  {
    const foe = enemy('攻怪', 'golem', 30, [[attack('重击', 6)]])
    const b = startBattle([card('斥力壁垒', 'fb0')], stats, 10, [foe], 1, '力')
    assert(enqueue(b, 'fb0'))
    const beats = resolve(b)
    const eb = beats.find((x) => x.side === 'enemy')!
    assert.deepEqual(
      classifyBeatLandSfx(eb).map((c) => c.kind),
      ['block_absorb'],
      '普通满挡（含力域完全格挡）须播 block_absorb，无掉血音也无误破招音',
    )

    const priest = enemy('圣咏祭司', 'wisp', 30, [[{ name: '圣光愈合', kind: 'heal', value: 8, element: '光', tier: '术' }]])
    priest.hp = 15
    const bHeal = startBattle([card('烈焰封锁', 'hb0'), card('魔力护盾', 'hb1')], stats, 10, [priest], 1, '光')
    assert(enqueue(bHeal, 'hb0'))
    const hBeats = resolve(bHeal)
    const hEnemy = hBeats.find((x) => x.side === 'enemy')!
    assert.deepEqual(
      classifyBeatLandSfx(hEnemy).map((c) => c.kind),
      ['heal_blocked'],
      '禁疗封住回血须播 heal_blocked，绝无 heal 音',
    )
  }

  // 6g. Mother split 37/1/38 => 1/1/0 split_revive; Twins direct/DoT/double-kill => 1/1/0 split_revive
  {
    const runTurnStartCues = (b: Battle) => {
      const bv = makeBattleViewFrom(b)
      const ts = bv.timeline.find((x) => x.turnStart)
      return ts ? classifyBeatLandSfx(ts) : []
    }
    const m37 = encounter(poisonBiome, 1, eliteSite(1))
    m37[0].hp = 37
    assert.equal(runTurnStartCues(startBattle([card('魔力护盾', 'sm0')], stats, 10, m37, 1, '')).filter((c) => c.kind === 'split_revive').length, 1)
    const m1 = encounter(poisonBiome, 1, eliteSite(1))
    m1[0].hp = 1
    assert.equal(runTurnStartCues(startBattle([card('魔力护盾', 'sm1')], stats, 10, m1, 1, '')).filter((c) => c.kind === 'split_revive').length, 1)
    const m38 = encounter(poisonBiome, 1, eliteSite(1))
    m38[0].hp = 38
    assert.equal(runTurnStartCues(startBattle([card('魔力护盾', 'sm2')], stats, 10, m38, 1, '')).filter((c) => c.kind === 'split_revive').length, 0)

    const twDirect = encounter(lightBiome, 1, eliteSite(1))
    twDirect[0].hp = 4
    const bTwD = startBattle([card('火焰箭', 'st0'), card('魔力护盾', 'st1')], stats, 10, twDirect, 1, '')
    assert(enqueue(bTwD, 'st0'))
    assert.equal(runTurnStartCues(bTwD).filter((c) => c.kind === 'split_revive').length, 1)

    const twDot = encounter(lightBiome, 1, eliteSite(1))
    twDot[0].hp = 2
    twDot[0].status['侵蚀'] = 3
    twDot[0].status['蔓延'] = 1
    twDot[1].script = [[attack('折光微刺', 4, '光')]]
    assert.equal(runTurnStartCues(startBattle([card('魔力护盾', 'st2')], stats, 10, twDot, 1, '')).filter((c) => c.kind === 'split_revive').length, 1)

    const twBoth = encounter(lightBiome, 1, eliteSite(1))
    twBoth[0].hp = 4
    twBoth[1].hp = 4
    const bTwB = startBattle([card('奥能震荡波', 'st3')], stats, 10, twBoth, 1, '')
    assert(enqueue(bTwB, 'st3'))
    assert.equal(runTurnStartCues(bTwB).filter((c) => c.kind === 'split_revive').length, 0)
  }

  // 6h. Enemy physical cast vs magic cast; concurrent group merge
  {
    const physBeat: Beat = {
      side: 'enemy',
      actionKind: 'attack',
      tier: '物理',
      actor: '巨像',
      name: '重锤',
      target: '法师',
      detail: '',
      group: 1,
    }
    assert.equal(classifyBeatWindupSfx(physBeat)?.kind, 'physical_cast', '敌方物理起手不得复用魔法音色')
    const fireBeat: Beat = { ...physBeat, tier: '术', element: '火' }
    assert.equal(classifyBeatWindupSfx(fireBeat)?.kind, 'cast')
    assert.equal(classifyBeatWindupSfx(fireBeat)?.opts.element, '火')

    // playGroupLandSfx merges 2 concurrent beats into 1 highest-priority sound
    log.length = 0
    advance(200)
    playGroupLandSfx([
      {
        side: 'enemy',
        actionKind: 'attack',
        actor: 'A',
        name: '轻击',
        target: '法师',
        detail: '',
        group: 1,
        before: { hp: 10, shield: 10, block: 0, mana: 6, temperature: 0, playerStatuses: [], enemies: [] },
        after: { hp: 10, shield: 5, block: 0, mana: 6, temperature: 0, playerStatuses: [], enemies: [] },
      },
      {
        side: 'enemy',
        actionKind: 'attack',
        actor: 'B',
        name: '破盾击',
        target: '法师',
        detail: '',
        group: 1,
        before: { hp: 10, shield: 5, block: 0, mana: 6, temperature: 0, playerStatuses: [], enemies: [] },
        after: { hp: 9, shield: 0, block: 0, mana: 6, temperature: 0, playerStatuses: [], enemies: [] },
      },
    ])
    assert.deepEqual(log.map((e) => e.kind), ['shield_break'], '同组并发敌人落点须合并为最高优先级的单声')
  }

  // 6i. Preview / rules / undo emit ZERO combat SFX
  {
    log.length = 0
    const b = startBattle([card('火焰箭', 'p0'), card('火球', 'p1')], stats, 10, [enemy('靶', 'golem', 30, [[attack('攻', 5)]])], 1, '火')
    enqueue(b, 'p0')
    makeBattleViewFrom(b)
    undo(b)
    makeBattleViewFrom(b)
    assert.equal(log.length, 0, '规则层预报/撤回不得触发任何战斗音')
  }

  // 6j. 40ms same-class merge window + <=8 voice cap + high-priority preemption + 2x/reduced pulse
  {
    stopAllSfx()
    advance(500)
    log.length = 0
    assert.equal(playBattleSfx('hit'), true)
    advance(20)
    assert.equal(playBattleSfx('hit'), false, '<40ms 同类普击应被合并')
    advance(25) // total 45ms >= 40ms
    assert.equal(playBattleSfx('hit'), true, '>=40ms 同类普击允许再次发声')

    // Reduced motion suppresses pulse while preserving shield_break/counter/split_revive
    assert.equal(playBattleSfx('pulse', { reduced: true }), false, '减弱动态下精简连击 pulse 辅音')
    assert.equal(playBattleSfx('counter', { reduced: true }), true, '减弱动态仍保留破招辨识音')

    // Voice cap <= 8 across mixed feedback + combat SFX & high-priority preemption
    stopAllSfx()
    advance(500)
    const els: Element[] = ['火', '冰', '电', '魔', '力', '光', '重', '风', '蚀']
    for (let i = 0; i < els.length; i++) {
      advance(45)
      playBattleSfx('cast', { element: els[i] })
      assert(activeVoiceCount() <= 8, '活跃声源总数绝不可超过 8: ' + activeVoiceCount())
    }
    feedback('victory')
    assert(activeVoiceCount() <= 8, '新旧音效共享 <=8 上限')
    // Fill to 8 sources with low-priority voices, then fire high-priority shield_break -> must preempt and succeed!
    stopAllSfx()
    advance(500)
    for (let i = 0; i < 4; i++) {
      playBattleSfx('cast', { element: '火' }) // 2 sources each
      advance(45)
    }
    assert(activeVoiceCount() <= 8)
    assert.equal(playBattleSfx('shield_break'), true, '高优 shield_break 须可抢占低优活跃声源')
    assert(activeVoiceCount() <= 8, '抢占后仍 <=8')
  }

  // 6k. stopAllSfx / mute toggle / dispose leaves 0 active voices and 0 pending timers; mute creates 0 contexts/sources
  {
    playBattleSfx('counter')
    assert(activeVoiceCount() > 0 && pendingTimerCount() > 0)
    const stoppedBefore = stoppedSources
    stopAllSfx()
    assert.equal(activeVoiceCount(), 0, 'skip/dispose 调用 stopAllSfx 后活跃声源须归零')
    assert.equal(pendingTimerCount(), 0, 'stopAllSfx 后挂起定时器须归零')
    assert(stoppedSources > stoppedBefore, 'stopAllSfx 须立即停掉在途节点')

    // Mute toggle turns off & cancels immediately; reload while muted creates 0 contexts/sources
    advance(100)
    playBattleSfx('heavy_hit')
    assert.equal(toggleSound(), false)
    assert.equal(activeVoiceCount(), 0)
    assert.equal(pendingTimerCount(), 0)

    resetSoundForTest(false)
    const ctxBefore = createdContexts
    const srcBefore = createdSources
    playBattleSfx('shield_break')
    feedback('victory')
    assert.equal(createdContexts, ctxBefore, '静音重载状态下不得创建 AudioContext')
    assert.equal(createdSources, srcBefore, '静音状态下零创建新声源')
  }

  // 6l. Missing AudioContext & rejected resume() degrade silently without throwing
  {
    resetSoundForTest(true)
    disableCtx = true
    advance(100)
    assert.equal(playBattleSfx('hit'), false)
    feedback('page')
    disableCtx = false

    resetSoundForTest(true)
    rejectResume = true
    advance(100)
    assert.equal(playBattleSfx('counter'), true, 'resume() 拒绝时不得抛错或阻断')
    rejectResume = false
    stopAllSfx()
  }

  // 6m. V9 follow-up: suspended/interrupted clock mute + non-overlapping preemption + runWithSfxSuppressed
  {
    let paused = true
    let audioClock = 0
    const tracked: { start: number; stop: number; disconnected: boolean }[] = []
    const gainHistory: { connectedToDest: boolean; values: number[]; cancels: number[]; rawValue: number }[] = []
    const destMarker = { connect() {} }
    const makeTrackedSrc = () => {
      const rec = { start: -1, stop: -1, disconnected: false }
      tracked.push(rec)
      return {
        type: 'sine' as OscillatorType,
        buffer: null,
        frequency: makeMockParam(),
        connect() {},
        disconnect() {
          rec.disconnected = true
        },
        start(t = 0) {
          rec.start = t
        },
        stop(t = 0) {
          rec.stop = t
        },
      }
    }
    const pausedCtx: SoundContextLike = {
      get currentTime() {
        return audioClock
      },
      sampleRate: 48000,
      get state() {
        return paused ? 'suspended' : 'running'
      },
      destination: destMarker,
      resume() {
        return Promise.reject(new Error('suspended'))
      },
      createOscillator: makeTrackedSrc,
      createBufferSource: makeTrackedSrc,
      createGain: () => {
        const rec = { connectedToDest: false, values: [] as number[], cancels: [] as number[], rawValue: 1 }
        gainHistory.push(rec)
        return {
          gain: {
            ...makeMockParam(),
            get value() {
              return rec.rawValue
            },
            set value(v: number) {
              rec.rawValue = v
            },
            setValueAtTime(v: number) {
              rec.values.push(v)
            },
            cancelScheduledValues(at: number) {
              rec.cancels.push(at)
            },
          },
          connect(dest: unknown) {
            if (dest === destMarker) rec.connectedToDest = true
          },
          disconnect() {},
        }
      },
      createWaveShaper: () => ({ curve: null, oversample: '2x', connect() {} }),
      createBuffer: (_ch, len) => ({ getChannelData: () => new Float32Array(len) }) as unknown as AudioBuffer,
    }
    setAudioBackendForTest({
      nowMs: () => fakeNow,
      createContext: () => pausedCtx,
      setTimeout: (fn, ms) => {
        const id = nextTid++
        timers.set(id, { at: fakeNow + ms, fn })
        return id
      },
      clearTimeout: (id) => {
        timers.delete(id as number)
      },
    })
    resetSoundForTest(true)
    advance(500)
    playBattleSfx('shield_break')
    feedback('victory')
    assert.equal(activeVoiceCount(), 4)
    const outGain = gainHistory.find((g) => g.connectedToDest)
    assert(outGain, '波形整形器之后须接末端静音增益节点至 destination')
    assert.equal(outGain.values.at(-1), 1, '开音态末端增益须为 1')
    // Wall clock advances 1000ms while AudioContext stays suspended at currentTime=0 -> voices MUST NOT drop!
    advance(1000)
    assert.equal(activeVoiceCount(), 4, 'AudioContext 暂停期间不得按墙钟提前移出活跃声源')
    const cancelsBeforeMute = outGain.cancels.length
    setSoundEnabled(false)
    assert.equal(activeVoiceCount(), 0, '静音后活跃声源须立即归零')
    assert.equal(pendingTimerCount(), 0, '静音后挂起定时器须归零')
    assert.equal(outGain.values.at(-1), 0, '暂停态关音须将末端增益立即置 0，切断压缩器/整形器残余缓冲')
    assert.equal(outGain.rawValue, 0, '暂停态关音须直接将末端增益基准值置 0，消除恢复首采样非零')
    assert(
      outGain.cancels.slice(cancelsBeforeMute).filter((c) => c === 0).length >= 2,
      '暂停态关音须前后两次 cancelScheduledValues(0) 清空末端自动化排程',
    )
    assert(tracked.every((x) => x.disconnected && x.stop === 0), '暂停态所有旧声源须在静音时立即停机并断连')
    setSoundEnabled(true)
    assert.equal(outGain.values.at(-1), 1, '明确重新开音后末端增益须恢复为 1')

    // Preemption strictly stops evicted sources BEFORE incoming sources start (physical concurrency <= 8)
    paused = false
    tracked.length = 0
    resetSoundForTest(true)
    advance(500)
    audioClock = 0
    feedback('page')
    feedback('spell')
    playBattleSfx('cast', { element: '火' })
    playBattleSfx('hit')
    playBattleSfx('heavy_hit')
    assert.equal(activeVoiceCount(), 8)
    const beforePreempt = tracked.length
    audioClock = 0.025
    advance(25)
    assert.equal(playBattleSfx('shield_break'), true)
    assert.equal(activeVoiceCount(), 8)
    const incoming = tracked.slice(beforePreempt)
    const evicted = tracked.slice(0, 2) // page + spell (priority 1, earliest endAudioTime)
    assert(evicted.every((v) => v.stop > 0.025 && incoming.every((inc) => inc.start > v.stop)), '抢占新声源起播时间须严格晚于被逐旧源停止时间')

    // runWithSfxSuppressed suppresses BOTH combat and UI feedback cues
    const countBeforeSuppress = tracked.length
    advance(500)
    runWithSfxSuppressed(() => {
      feedback('turn')
      feedback('victory')
      playBattleSfx('shield_break')
    })
    assert.equal(tracked.length, countBeforeSuppress, 'skip 抑制区间内不得创建任何战斗或界面声源')
  }

  // 6n. V9 follow-up: Multi-target AoE single-hit records hits=1 & maxSingleHitDamage>=8 => heavy_hit; 5x2 => hits=2 & hit
  {
    const twoFoes = () => [
      enemy('灰烬斥候', 'wisp', 35, [[guard('守', 2, '火')]]),
      enemy('炽焰杂兵', 'wisp', 35, [[guard('守', 2, '火')]]),
    ]
    for (const [spellName, el] of [
      ['奥能震荡波', '火'],
      ['高压雷暴', '电'],
      ['火球', '火'],
    ] as const) {
      const b = startBattle(
        [card(spellName, 'g1'), card('魔力护盾', 'g2'), card('火焰箭', 'g3')],
        stats,
        10,
        twoFoes(),
        1,
        el,
      )
      assert(enqueue(b, 'g1'))
      const beat = resolve(b).find((t) => t.side === 'player')!
      assert.equal(beat.hits, 1, `${spellName} 双敌单段群攻 hits 须为 1，实得 ${beat.hits}`)
      assert.equal(beat.hopTargets, undefined, `${spellName} 非弹射牌不应携带 hopTargets`)
      assert((beat.maxSingleHitDamage ?? 0) >= 8, `${spellName} maxSingleHitDamage 须 >=8，实得 ${beat.maxSingleHitDamage}`)
      assert.deepEqual(
        classifyBeatLandSfx(beat).map((c) => c.kind),
        ['heavy_hit'],
        `${spellName} 单段 >=8 群体打击须判为 heavy_hit`,
      )
    }
    // Wind Fury 5x2 AoE stays hits=2 & hit
    const bWind = startBattle(
      [card('风神之怒', 'w1'), card('魔力护盾', 'w2')],
      stats,
      10,
      twoFoes(),
      1,
      '火',
    )
    assert(enqueue(bWind, 'w1'))
    const wBeat = resolve(bWind).find((t) => t.side === 'player')!
    assert.equal(wBeat.hits, 2, '风神之怒双敌 5×2 hits 须为 2')
    assert.equal(wBeat.hopTargets, undefined)
    assert.equal(wBeat.maxSingleHitDamage, 5, '风神之怒单段伤须为 5')
    assert.deepEqual(classifyBeatLandSfx(wBeat).map((c) => c.kind), ['hit'], '风神之怒 5×2 仍判为 hit')

    // Chain Arc (链式电弧): preserves per-hop targets ([0,0] solo, [0,1,0] dual, [1,0,1] aiming 1, [0,1] mid-chain kill) & hit
    const bChain1 = startBattle([card('链式电弧', 'ch1'), card('魔力护盾', 'ch2')], stats, 10, [twoFoes()[0]], 1, '火')
    assert(enqueue(bChain1, 'ch1'))
    const ch1Beat = resolve(bChain1).find((t) => t.side === 'player')!
    assert.deepEqual(ch1Beat.hopTargets, [0, 0], '链式电弧单敌须保留两跳受者 [0, 0]')
    assert.equal(ch1Beat.hits, 2, '链式电弧单敌须为 2 跳')
    assert.equal(ch1Beat.maxSingleHitDamage, 4, '链式电弧单跳伤须为 4')
    assert.equal(ch1Beat.before!.enemies[0].hp - ch1Beat.after!.enemies[0].hp, 8)
    assert.deepEqual(classifyBeatLandSfx(ch1Beat).map((c) => c.kind), ['hit'], '链式电弧单跳 4 伤仍判轻击 hit')

    const bChain2 = startBattle([card('链式电弧', 'ch3'), card('魔力护盾', 'ch4')], stats, 10, twoFoes(), 1, '火')
    assert(enqueue(bChain2, 'ch3'))
    const ch2Beat = resolve(bChain2).find((t) => t.side === 'player')!
    assert.deepEqual(ch2Beat.hopTargets, [0, 1, 0], '链式电弧双敌选①须保留三跳受者 [0, 1, 0]')
    assert.equal(ch2Beat.hits, 3, '链式电弧双敌须为 3 跳')
    assert.equal(ch2Beat.maxSingleHitDamage, 4)
    assert.deepEqual(
      ch2Beat.before!.enemies.map((e, idx) => e.hp - ch2Beat.after!.enemies[idx].hp),
      [8, 4],
    )
    assert.deepEqual(classifyBeatLandSfx(ch2Beat).map((c) => c.kind), ['hit'], '链式电弧双敌 8/4 仍判轻击 hit')

    const bChain2Alt = startBattle([card('链式电弧', 'ch5'), card('魔力护盾', 'ch6')], stats, 10, twoFoes(), 1, '火')
    bChain2Alt.target = 1
    assert(enqueue(bChain2Alt, 'ch5'))
    const ch2AltBeat = resolve(bChain2Alt).find((t) => t.side === 'player')!
    assert.deepEqual(ch2AltBeat.hopTargets, [1, 0, 1], '链式电弧双敌选②须保留三跳受者 [1, 0, 1]')

    const lowFoes = twoFoes()
    lowFoes[0].hp = 3
    const bChainKill = startBattle([card('链式电弧', 'ch7'), card('魔力护盾', 'ch8')], stats, 10, lowFoes, 1, '火')
    assert(enqueue(bChainKill, 'ch7'))
    const chKillBeat = resolve(bChainKill).find((t) => t.side === 'player')!
    assert.deepEqual(chKillBeat.hopTargets, [0, 1], '首跳击杀目标后第三跳不得打尸体，实跳 [0, 1]')
    assert.equal(chKillBeat.hits, 2)
    assert.deepEqual(
      (chKillBeat.popups ?? []).filter((p) => p.text.includes('麻痹')).map((p) => p.amount),
      [20, 20],
      '首跳击杀后折返死跳不得多叠麻痹（保留致死跳 20% 与次跳 20%）',
    )

    // Seed 68 Electric domain scenario: Fireball -> Chain Arc kills sentinel on hop 1, skips dead bounce 3 ->
    // conductor reaches 40% (NOT 60%), R2 Chain Arc brings conductor to 80% so 极性脉冲 executes (9 HP, 0 shield)
    {
      const elecBiome = biomes.find((x) => x.element === '电')!
      const s68Foes = encounter(elecBiome, 1, { id: 's1-2', kind: 'battle', x: 0.5, y: 0.5, links: [], variant: 2 })
      s68Foes[0].hp = 16
      s68Foes[1].hp = 21
      const s68Book = [card('链式电弧', 's68_arc'), card('火球', 's68_fb'), card('火焰箭', 's68_ar')]
      const b68 = startBattle(s68Book, stats, 10, s68Foes, 1, '电')
      assert(enqueue(b68, 's68_fb'))
      assert(enqueue(b68, 's68_arc'))
      const r1Beats = resolve(b68)
      const r1Arc = r1Beats.find((t) => t.sourceBaseName === '链式电弧')!
      assert.deepEqual(r1Arc.hopTargets, [0, 1], '种子 68 首轮电弧击杀哨兵后实跳须为 [0, 1]')
      assert.deepEqual(
        (r1Arc.popups ?? []).filter((p) => /蓄能 \+/.test(p.text)).map((p) => p.amount),
        [20, 20],
        '种子 68 首轮电弧仅贡献两次 +20% 蓄能',
      )
      assert.equal(b68.enemies[1].status['导电蓄能'], 40, '种子 68 首轮末磁暴导体蓄能须为 40%（不得误达 60%）')
      nextRound(b68)
      assert(enqueue(b68, 's68_arc'))
      const r2Beats = resolve(b68)
      const r2Arc = r2Beats.find((t) => t.sourceBaseName === '链式电弧')!
      assert.deepEqual(
        (r2Arc.popups ?? []).filter((p) => /蓄能 \+/.test(p.text)).map((p) => p.amount),
        [20, 20],
        '次轮电弧单敌两跳贡献 +20/+20 至 80%（未满 100% 不提前停机）',
      )
      assert(
        r2Beats.some((t) => t.side === 'enemy' && t.name === '极性脉冲'),
        '次轮极性脉冲须正常生效',
      )
      assert.equal(b68.hp, 9, '种子 68 次轮修正后实结须为 9 生命')
      assert.equal(b68.shield, 0, '种子 68 次轮修正后实结须为 0 护盾')
    }

    // Double-cast (二重) still accumulates hits=2 across the 2 casts
    const dbl = card('火焰箭', 'd1')
    dbl.handles.push('二重')
    const bDbl = startBattle([dbl, card('魔力护盾', 'd2')], stats, 10, [twoFoes()[0]], 1, '火')
    assert(enqueue(bDbl, 'd1'))
    const dBeat = resolve(bDbl).find((t) => t.side === 'player')!
    assert.equal(dBeat.hits, 2, '二重句柄连发仍须累计 hits=2')
  }

  // Clean up test audio backend
  setBattleSfxObserver(null)
  setAudioBackendForTest(null)
  setSoundEnabled(true)
  void playBeatWindupSfx
  void playBeatLandSfx
}

// =========================================================================
// 7. Track C: L1 Storm Sister opening, Solo Elite Scaling & Crucible Defense Guard
// =========================================================================
{
  // L1 Storm Sister opening [4, 3x2, 5]
  const storm1 = encounter(windBiome, 1, eliteSite(1))[0]
  assert.equal(storm1.name, '风暴长姊')
  assert.equal(storm1.maxHp, 68)
  assert.equal(storm1.script[0][0].name, '疾风试探')
  assert.equal(storm1.script[0][0].value, 4)
  assert.equal(storm1.script[0][1].name, '风暴回旋')
  assert.equal(storm1.script[0][1].value, 3)
  assert.equal(storm1.script[0][1].hits, 2)
  assert.equal(storm1.script[0][2].name, '风障收翼')
  assert.equal(storm1.script[0][2].value, 5)
  // L2 keeps un-nerfed base 5 + 3g = 8, 4 + 2g = 6x2
  const storm2 = encounter(windBiome, 2, eliteSite(1))[0]
  assert.equal(storm2.maxHp, Math.round(148 * 1.25))
  assert.equal(storm2.script[0][0].value, 8)
  assert.equal(storm2.script[0][1].value, 6)

  // Copper sentinel wakeThreshold scales with tuned maxHp
  const heavyBiome = biomes.find((b) => b.element === '重')!
  for (const [l, hp] of [
    [1, 84],
    [2, 220],
    [3, 410],
  ] as const) {
    const sent = encounter(heavyBiome, l, eliteSite(1))[0]
    assert.equal(sent.maxHp, hp)
    assert.equal(sent.wakeThreshold, Math.ceil(hp * 0.25))
  }

  // Flawed Crucible defense guard across 1..500 direct & graduate seeds (including graduate seed 186!)
  const makeGradContext = (seed: number, lootName: string): GiftRunContext => {
    const gradCards = [
      card('火焰箭', 'g0'),
      card('热冲击', 'g1'),
      card('法术反制', 'g2'),
      card('源魔永恒阵', 'g3'),
      card('寒冰锥', 'g4'),
      card(lootName, 'g5'),
    ]
    return {
      seed,
      cards: gradCards,
      book: gradCards.slice(0, 5).map((c) => c.uid),
      stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
    }
  }
  const makeDirectContext = (seed: number): GiftRunContext => {
    const dCards = [
      card('斥力壁垒', 'd0'),
      card('火焰箭', 'd1'),
      card('烈焰封锁', 'd2'),
      card('火球', 'd3'),
      card('寒冰锥', 'd4'),
      card('魔力护盾', 'd5'),
    ]
    return {
      seed,
      cards: dCards,
      book: dCards.slice(0, 4).map((c) => c.uid),
      stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
    }
  }

  let crucibleChecked = 0
  for (const seed of [186, ...Array.from({ length: 400 }, (_, i) => i + 1)]) {
    const contexts =
      seed === 186
        ? [makeGradContext(186, '火球'), makeGradContext(186, '引火种'), makeGradContext(186, '烈焰封锁'), makeDirectContext(186)]
        : [makeDirectContext(seed), makeGradContext(seed, '引火种')]
    for (const ctx of contexts) {
      const g = rollGiftState(ctx)
      if (!g.crucible) continue
      crucibleChecked++
      const { consumedUids, branches } = g.crucible
      const remaining = ctx.cards.filter((c) => !consumedUids.includes(c.uid))
      assert(remaining.some((c) => isReliableDamage(c, ctx.stats.mana)), `seed ${seed} 须保留可靠直伤`)
      let anyBranchWinDef = false
      for (const br of branches) {
        const plan = planCrucibleOutcome(ctx, consumedUids, br)
        const fullLib = [...remaining, br]
        assert(
          fullLib.some((c) => isDirectDefense(c, ctx.stats.mana)),
          `seed ${seed} 分支 ${fullName(br)} 全牌库失去直接防御牌！`,
        )
        const openCards = plan.nextBookUids
          .slice(0, plan.windowAfter)
          .map((uid) => (uid === br.uid ? br : remaining.find((c) => c.uid === uid)))
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
        if (openCards.some((c) => isDirectDefense(c, ctx.stats.mana))) anyBranchWinDef = true
      }
      assert(anyBranchWinDef, `seed ${seed} 残次炼金釜两条分支至少 1 条首窗可防`)
    }
  }
  assert(crucibleChecked >= 400, '应校验至少 400 组残次炼金釜样本')

  // Legacy graduate save unsafe Crucible branch guard (preview + submit shared, zero mutation on refuse)
  {
    const legacyCards = [
      card('火球', 'c1'),
      card('法术反制', 'c2'),
      card('霜雾护壁', 'c3'),
      card('寒冰锥', 'c4'),
      card('源魔永恒阵', 'c5'),
      card('引火种', 'c6'),
    ]
    const safeProd = card('冰封仪式', 'crucible_safe')
    const unsafeProd = card('超导寒流', 'crucible_unsafe')
    const legacyCtx: GiftRunContext = {
      seed: 186,
      cards: legacyCards,
      book: legacyCards.slice(0, 5).map((c) => c.uid),
      stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
    }
    const legacyGift = {
      offers: ['handle_scroll', 'borrow_page', 'strict_exam', 'flawed_crucible'] as ('handle_scroll' | 'borrow_page' | 'strict_exam' | 'flawed_crucible')[],
      crucible: {
        consumedUids: ['c2', 'c3'] as [string, string],
        branches: [safeProd, unsafeProd] as [typeof safeProd, typeof unsafeProd],
      },
    }
    const safeCheck = checkCrucibleBranchSafety(legacyCtx, legacyGift.crucible.consumedUids, safeProd)
    const unsafeCheck = checkCrucibleBranchSafety(legacyCtx, legacyGift.crucible.consumedUids, unsafeProd)
    assert.equal(safeCheck.hasLibraryDefense, true, '安全分支 A 保留防御牌')
    assert.equal(unsafeCheck.hasLibraryDefense, false, '不安全旧分支 B 耗尽全部防御牌须判为 false')

    const pvA = buildCruciblePendingView(legacyCtx, legacyGift, 0)!
    const pvB = buildCruciblePendingView(legacyCtx, legacyGift, 1)!
    assert.equal(pvA.canConfirm, true, '安全旧分支 A 允许确认')
    assert.equal(pvB.canConfirm, false, '不安全旧分支 B 预览须禁用确认')
    assert(pvB.defenseHint?.includes('耗尽最后的防御牌'), '不安全旧分支 B 须给出明确防御提示: ' + pvB.defenseHint)

    // Full api.ts submission guard test with simulated persisted legacy save
    const slot = 'mage-path.expedition.v1'
    const store = new Map<string, string>()
    const prevLS = (globalThis as { localStorage?: Storage }).localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v)
        },
        removeItem: (k: string) => {
          store.delete(k)
        },
      },
    })
    try {
      act('title')
      act('expedition')
      const baseRun = JSON.parse(store.get(slot)!)
      baseRun.seed = 186
      baseRun.phase = 'gift'
      baseRun.origin = 'academy'
      baseRun.cards = structuredClone(legacyCards)
      baseRun.book = legacyCards.slice(0, 5).map((c) => c.uid)
      baseRun.seq = 12
      baseRun.gift = {
        ...baseRun.gift,
        offers: legacyGift.offers,
        picked: undefined,
        pending: { kind: 'flawed_crucible', branchIndex: 1 },
        crucible: structuredClone(legacyGift.crucible),
      }
      store.set(slot, JSON.stringify(baseRun))
      const freshApi = await import('../src/game/api.ts?v9-legacy-crucible')
      freshApi.act('continue')
      assert.equal(freshApi.view().phase, 'gift')
      const pvLoaded = freshApi.view().gift?.pending
      assert(pvLoaded?.kind === 'flawed_crucible' && pvLoaded.canConfirm === false)
      // Attempt direct submit on unsafe branch B -> MUST refuse with zero mutation!
      freshApi.act('gift:crucible-confirm')
      const afterRefuse = JSON.parse(store.get(slot)!)
      assert.equal(afterRefuse.phase, 'gift', '拒绝不安全旧分支后须停留在 gift 阶段')
      assert.equal(afterRefuse.seq, 12, '拒绝不安全旧分支不得自增 seq')
      assert.deepEqual(afterRefuse.book, baseRun.book, '拒绝不安全旧分支不得修改 book')
      assert.deepEqual(
        afterRefuse.cards.map((c: { uid: string }) => c.uid),
        baseRun.cards.map((c: { uid: string }) => c.uid),
        '拒绝不安全旧分支不得修改 cards',
      )
      // Cancel works cleanly, then re-enter & pick safe branch A -> succeeds with defense intact
      freshApi.act('gift:cancel')
      assert.equal(freshApi.view().gift?.pending, undefined, '拒绝后可正常返回四选一改选其他赠礼')
      freshApi.act('gift:pick:flawed_crucible')
      freshApi.act('gift:crucible-branch:0')
      const pvSafe = freshApi.view().gift?.pending
      assert(pvSafe?.kind === 'flawed_crucible' && pvSafe.canConfirm === true)
      freshApi.act('gift:crucible-confirm')
      const afterSafe = JSON.parse(store.get(slot)!)
      assert.equal(afterSafe.phase, 'realm', '安全分支 A 确认后正常进入选域')
      assert(
        afterSafe.cards.some((c: typeof safeProd) => isDirectDefense(c, afterSafe.stats.mana)),
        '安全分支 A 确认后全牌库保留直接防御牌',
      )
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prevLS })
    }
  }
}

console.log(
  '通过：V9 精磨全门禁(A2镜面/翻页去重、A3分裂/复生结构化事件与清挡、A4残次釜藏卷原因、A5战败尾牌置灰、A6去uid、B完整WebAudio假时钟17类断言、C风暴长姊L1与残次釜防御牌保护)',
)
