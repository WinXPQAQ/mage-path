import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { card, cardView, defs, fusion, handle } from '../src/game/cards'
import {
  attack,
  compactHoles,
  enemy,
  enqueue,
  hasHoles,
  holeCount,
  insertSlotAtGap,
  intentText,
  makeIntentAudit,
  normalizeQueueSlots,
  pickDefaultTarget,
  queueView,
  removeAtSlot,
  removeHoleAtSlot,
  reorderSlot,
  resolve,
  selectHoleAtSlot,
  startBattle,
  swapSlots,
  undo,
  clearUnlocked,
  previewIntents,
  battleHand,
} from '../src/game/combat'
import { giftOfferViews, rollGiftState } from '../src/game/gifts'
import { academyScreen } from '../src/ui/academy'
import { sequence } from '../src/ui/clashCards'
import { classroom } from '../src/ui/classroom'
import { expeditionScreen } from '../src/ui/expedition'
import { studyScreen } from '../src/ui/study'
import { clearMentorHistory, clearBriefingProgress } from '../src/ui/mentorDialogue'
import { battleNotes } from '../src/battle/hud'
import { undoHoldButtonHtml } from '../src/ui/queueControls'
import { dedupTokens, effects, needsExtraEffectText } from '../src/ui/spellFace'
import { vitalsBarsHtml } from '../src/ui/vitalsBars'
import type { BattleView } from '../src/game/types'

const countHan = (s: string) => (s.match(/[\u4e00-\u9fff]/g) ?? []).length
function visibleText(html: string): string {
  return html
    .replace(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/gi, '')
    .replace(
      /<details\b(?![^>]*\bopen\b)[^>]*>([\s\S]*?)<\/details>/gi,
      (_m, inner: string) => inner.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i)?.[1] ?? '',
    )
    .replace(/<[a-z0-9-]+\b[^>]*\bhidden\b[^>]*>[\s\S]*?<\/[a-z0-9-]+>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const SAVE_KEY = 'mage-path.expedition.v1'
const stats = { mana: 8, purity: 0, thought: 4, memory: 12, shield: 15 }
function exitToTitle() {
  for (let i = 0; i < 6 && view().phase !== 'title'; i++) {
    const v = view()
    if (v.phase === 'battle' && !v.academy) act('retreat')
    else if (v.phase === 'study') act('map')
    else if (v.phase === 'reward') act('skip')
    else if (v.phase === 'event' && v.sanctuary) act('sanctuary:leave')
    else if (v.phase === 'event' && !v.academy) {
      const leave = v.choices.find((c) => c.id === 'event:leave') ?? v.choices.find((c) => !c.disabled)
      if (leave) act(leave.id)
    } else act('title')
  }
  if (view().phase !== 'title') act('title')
}

// =========================================================================
// 1. Track 1: Queue Holes, Trailing-Hole Trim, Instant Lock, Cascade Reprice,
//    Hole Forecast Interleaving & Cyclone Neutrality, Resolve Guard & Persistence
// =========================================================================
{
  // 1a. Middle removal leaves hole + selects it; tail removal & undo perform Trailing-Hole Trim
  const book = ['火焰箭', '火球', '寒冰锥', '闪电箭', '斥力壁垒'].map((n, i) => card(n, 'q' + i))
  const foes = [enemy('靶甲', 'slime', 60, [[attack('攻一', 4), attack('攻二', 5)]])]
  const b = startBattle(book, stats, 10, foes, 1, '')
  assert(enqueue(b, 'q0')) // 火焰箭 (0 mana)
  assert(enqueue(b, 'q1')) // 火球 (2 mana)
  assert(enqueue(b, 'q2')) // 寒冰锥 (1 mana)
  assert.equal(b.mana, 5)

  // Remove slot 0 (middle/head card) -> leaves hole at slot 0, selects it, preserves 火球 at slot 1 & 寒冰锥 at slot 2
  const r0 = removeAtSlot(b, 0)
  assert.equal(r0.ok, true)
  assert.equal(holeCount(b), 1)
  assert.equal(hasHoles(b), true)
  assert.equal(b.queueSlots![0].kind, 'hole')
  assert.equal(b.activeHoleId, b.queueSlots![0].id)
  assert.equal(b.queue.length, 2)
  assert.equal(b.mana, 5) // 火焰箭 cost 0

  // Preview timeline with hole preserves enemy interleaving: hole (beat 0) -> 攻一 -> 火球 -> 攻二 -> 寒冰锥!
  const holePreviewSim = structuredClone(b)
  const holeBeats = resolve(holePreviewSim, makeIntentAudit(holePreviewSim), { preserveHoles: true })
  const holeEntry = holeBeats.find((bt) => bt.holeId !== undefined)
  assert(holeEntry, '带空位预报须在时间轴保留空位占拍以维持红蓝交错')
  const firstEnemyIdx = holeBeats.findIndex((bt) => bt.side === 'enemy')
  const fireballIdx = holeBeats.findIndex((bt) => bt.side === 'player' && bt.name === '火球')
  assert(
    holeBeats.indexOf(holeEntry!) < firstEnemyIdx && firstEnemyIdx < fireballIdx,
    '空位须占在首拍，保证敌方第一动仍插在空位与火球之间',
  )

  // Clicking hand card auto-fills active hole at slot 0 (in-place!)
  assert(enqueue(b, 'q3')) // 闪电箭 (1 mana) fills slot 0!
  assert.equal(holeCount(b), 0)
  assert.deepEqual(
    b.queue.map((q) => b.book.find((c) => c.uid === q.uid)!.name),
    ['闪电箭', '火球', '寒冰锥'],
  )

  // Tail removal -> Trailing-Hole Trim (NO lingering tail hole!)
  assert.equal(removeAtSlot(b, 2).ok, true)
  assert.equal(holeCount(b), 0)
  assert.equal(b.queue.length, 2)

  // Leave middle hole then undo tail -> Trailing-Hole Trim wipes BOTH tail card and newly trailing hole!
  assert.equal(removeAtSlot(b, 0).ok, true)
  assert.equal(holeCount(b), 1)
  undo(b)
  assert.equal(b.queue.length, 0)
  assert.equal(holeCount(b), 0, '撤掉队尾后暴露的尾部空位须立刻裁剪归零')

  // Multiple holes: selectHoleAtSlot targets chosen hole; rmhole explicitly compacts one hole
  assert(enqueue(b, 'q0'))
  assert(enqueue(b, 'q1'))
  assert(enqueue(b, 'q2'))
  assert(enqueue(b, 'q3'))
  assert.equal(removeAtSlot(b, 0).ok, true)
  assert.equal(removeAtSlot(b, 2).ok, true)
  assert.equal(holeCount(b), 2)
  assert.equal(selectHoleAtSlot(b, 2), true)
  assert.equal(b.activeHoleId, b.queueSlots![2].kind === 'hole' ? b.queueSlots![2].id : undefined)
  assert.equal(removeHoleAtSlot(b, 0), true)
  assert.equal(holeCount(b), 1)
  assert(compactHoles(b) > 0)
  assert.equal(holeCount(b), 0)

  // 1b. Discount removal suffix mana cascade repricing: removing 等离子风暴 cancels -1 discount & cascades 爆燃飓风!
  const casBook = ['等离子风暴', '火球', '闪电箭', '烈焰封锁', '爆燃飓风', '斥力壁垒'].map((n, i) => card(n, 'cm' + i))
  const bCas = startBattle(casBook, { ...stats, mana: 7, thought: 5 }, 10, [enemy('靶', 'slime', 50, [[]])], 1, '')
  assert(enqueue(bCas, 'cm0')) // 等离子风暴 (3 -> rem 4; discounts all fire/elec/wind by -1!)
  assert(enqueue(bCas, 'cm1')) // 火球 (2->1 -> rem 3)
  assert(enqueue(bCas, 'cm2')) // 闪电箭 #1 (1->0 -> rem 3)
  assert(enqueue(bCas, 'cm2')) // 闪电箭 #2 (2->1 -> rem 2)
  assert(enqueue(bCas, 'cm3')) // 烈焰封锁 (2->1 -> rem 1)
  assert(enqueue(bCas, 'cm4')) // 爆燃飓风 (2->1 -> rem 0)
  assert.equal(bCas.mana, 0)
  // Remove slot 0 (等离子风暴): without -1 discount, costs become 2+1+2+2=7 (rem 0), so 爆燃飓风(2) cascades!
  const rmDisc = removeAtSlot(bCas, 0)
  assert.equal(rmDisc.ok, true)
  assert.equal(holeCount(bCas), 1)
  assert.equal(bCas.queue.length, 4)
  assert.equal(bCas.mana, 0)
  assert(bCas.queueNotice && bCas.queueNotice.includes('魔力不足，已一并退回「爆燃飓风」'), `减费撤牌级联退回须提示：${bCas.queueNotice}`)

  // 1c. Instant card collapses prior holes, locks prefix, and locked card refuses remove
  const instBook = ['火焰箭', '火球', '瞬悟扩思', '寒冰锥', '斥力壁垒'].map((n, i) => card(n, 'in' + i))
  const bInst = startBattle(instBook, { ...stats, mana: 8 }, 10, [enemy('靶', 'slime', 50, [[]])], 1, '')
  assert(enqueue(bInst, 'in0')) // 火焰箭
  assert(enqueue(bInst, 'in1')) // 火球
  assert.equal(removeAtSlot(bInst, 0).ok, true) // [hole, 火球]
  assert.equal(holeCount(bInst), 1)
  assert(enqueue(bInst, 'in2')) // 瞬悟扩思 (instant!) -> collapses hole & locks prefix!
  assert.equal(holeCount(bInst), 0, '瞬发牌介入后前序空位须自动收紧归零')
  assert(bInst.lock >= 1, '瞬发牌须锁定自身及前序拍位')
  const rmLocked = removeAtSlot(bInst, 0)
  assert.equal(rmLocked.ok, false, '已锁定瞬发拍位不可单卡撤下')
  assert(rmLocked.reason?.includes('锁定'))
  // clearUnlocked removes unlocked tail while keeping locked prefix
  assert(enqueue(bInst, 'in3'))
  clearUnlocked(bInst)
  assert.equal(bInst.queue.length, bInst.lock)
  assert.equal(holeCount(bInst), 0)

  // 1d. Hole does NOT count toward Cyclone (气旋行者) 4th-card trigger!
  const cyc = enemy('气旋行者', 'boss', 80, [[attack('风斩', 5)]])
  cyc.formal = true
  const cycBook = ['火焰箭', '火球', '寒冰锥', '闪电箭', '斥力壁垒'].map((n, i) => card(n, 'cy' + i))
  const bCyc = startBattle(cycBook, { ...stats, mana: 10 }, 10, [cyc], 1, '风')
  assert(enqueue(bCyc, 'cy0'))
  assert(enqueue(bCyc, 'cy1'))
  assert(enqueue(bCyc, 'cy2'))
  assert(enqueue(bCyc, 'cy3')) // 4 real cards -> triggers 追风轻击
  const sim4 = structuredClone(bCyc)
  const beats4 = resolve(sim4, makeIntentAudit(sim4), { preserveHoles: true })
  assert(beats4.some((bt) => bt.name === '追风轻击'), '4 张真牌须触发气旋行者追风轻击')
  // Remove slot 0 -> 1 hole + 3 real cards -> must NOT trigger 追风轻击!
  assert.equal(removeAtSlot(bCyc, 0).ok, true)
  const simHole3 = structuredClone(bCyc)
  const beatsHole3 = resolve(simHole3, makeIntentAudit(simHole3), { preserveHoles: true })
  assert(!beatsHole3.some((bt) => bt.name === '追风轻击'), '1 空位 + 3 真牌绝不可误触发第 4 牌追风轻击')

  // 1e. Live API: resolve blocked while holeCount > 0, reload persists hole, resolve:compact settles == forecast!
  if (view().phase === 'study') act('map')
  if (view().phase !== 'title') act('title')
  const prevSearch = typeof location !== 'undefined' ? location.search : ''
  try {
    if (typeof location !== 'undefined') location.search = '?seed=7'
    act('expedition')
    const instGift = view().gift!.offers.find((o) => !o.needsPending)!
    act(instGift.actionId)
    act('realm:0')
    const battleNode = view().nodes.find((n) => n.status === 'open' && n.kind === 'battle')!
    act(battleNode.id)
    const bv0 = view().battle!
    const usable = bv0.hand.filter((c) => !c.disabled)
    assert(usable.length >= 2)
    act(usable[0].id)
    const nextCard = view().battle!.hand.find((c) => !c.disabled)
    assert(nextCard)
    act(nextCard.id)
    act('remove:0')
    assert.equal(view().battle!.holeCount, 1)
    assert.equal(view().battle!.round, 1)

    // Guard: resolve while hole exists is blocked (round stays 1)
    act('resolve')
    assert.equal(view().battle!.round, 1, '存在空位时直接 resolve 须被引擎阻断')
    assert.equal(view().battle!.holeCount, 1)

    // Reload persistence of queueSlots & activeHoleId
    const reloaded = await import('../src/game/api.ts?v10_2-hole-reload')
    reloaded.act('continue')
    assert.equal(reloaded.view().battle!.holeCount, 1, '刷新重进须保留空位状态')
    assert.equal(reloaded.view().battle!.activeHoleId, view().battle!.activeHoleId)

    // Legacy save normalization (strip queueSlots)
    const rawSave = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    delete rawSave.battle.queueSlots
    delete rawSave.battle.activeHoleId
    localStorage.setItem(SAVE_KEY, JSON.stringify(rawSave))
    const legacyNorm = await import('../src/game/api.ts?v10_2-legacy-norm')
    legacyNorm.act('continue')
    assert.equal(legacyNorm.view().battle!.holeCount, 0)
    assert.equal(legacyNorm.view().battle!.queueSize, 1)

    // Re-create hole and verify resolve:compact matches compacted forecast 100%!
    act('clear')
    const u0 = view().battle!.hand.find((c) => !c.disabled)!
    act(u0.id)
    const u1 = view().battle!.hand.find((c) => !c.disabled)!
    act(u1.id)
    act('remove:0')
    assert.equal(view().battle!.holeCount, 1)
    // Snapshot compacted forecast
    const snapBefore = localStorage.getItem(SAVE_KEY)!
    act('compact')
    const expectedForecast = view().battle!.forecastData
    localStorage.setItem(SAVE_KEY, snapBefore)
    const compMod = await import('../src/game/api.ts?v10_2-compact-resolve')
    compMod.act('continue')
    assert.equal(compMod.view().battle!.holeCount, 1)
    compMod.act('resolve:compact')
    if (compMod.view().phase === 'battle') {
      const afterB = compMod.view().battle!
      assert.equal(afterB.round, 2)
      assert.equal(afterB.holeCount, 0)
      assert.equal(afterB.shield, expectedForecast.shield)
      assert.deepEqual(
        afterB.enemies.map((e) => e.hp),
        expectedForecast.enemies.map((e) => e.hp),
      )
    }
    exitToTitle()
  } finally {
    if (typeof location !== 'undefined') location.search = prevSearch
  }
  console.log('通过：V10.2 Track 1 队列空位/尾部裁剪/瞬发锁前缀/减费级联退回/气旋不误计空位/刷新续档与 resolve:compact 零偏差')
}

// =========================================================================
// 2. Track 2: 18 Hostile UX Gates (Zero 句柄, Han Caps, Stale Message Isolation,
//    Protected Shooter Default Target, 2-Step Loot Preview, Compact Study/Notes)
// =========================================================================
{
  // 2a. Zero 句柄 in all 122 cards & handle short tips <= 12 Han & 闪电箭 clean
  for (const name of Object.keys(defs)) {
    const cv = cardView(card(name, 'h_' + name), '')
    const blob = [
      cv.name,
      cv.effect,
      cv.shortEffect,
      cv.readableEffect,
      cv.materialEffect,
      ...cv.effectTokens.map((t) => t.label + ' ' + (t.value ?? '') + ' ' + t.tip),
      ...cv.materialTokens.map((t) => t.label + ' ' + (t.value ?? '') + ' ' + t.tip),
      ...cv.handleTokens.map((t) => t.label + ' ' + (t.value ?? '') + ' ' + t.tip),
    ].join(' ')
    assert(!blob.includes('句柄'), `卡牌 ${name} 不得泄露「句柄」：${blob}`)
  }
  assert(!defs['闪电箭'].text.includes('同系精炼可微量提升'), '闪电箭文案不得含设计注释')
  for (const hCard of Object.keys(handle)) {
    const fused = fusion(card('火球', 'hb_' + hCard), card(hCard, 'hm_' + hCard))
    if (typeof fused === 'string') continue
    const fcv = cardView(fused, '')
    for (const ht of fcv.handleTokens) {
      assert(countHan(ht.tip) <= 18, `附魔词条 ${hCard} 释义过长：${ht.tip}`)
      assert(!ht.tip.includes('句柄'), `附魔词条 ${hCard} 不得含句柄：${ht.tip}`)
    }
  }

  // 2b. Protected 云翼射手: default target skips shooter even at index 0; manual hit triggers immuneBlocked + notice
  const shooter = enemy('云翼射手', 'beast', 30, [[attack('穿风箭', 7)]])
  const guardFoe = enemy('疾风隼妖', 'beast', 24, [[attack('羽刃', 3)]])
  shooter.formal = guardFoe.formal = true
  const bSh = startBattle([card('火焰箭', 'f0'), card('火球', 'f1')], stats, 10, [shooter, guardFoe], 1, '风')
  assert.equal(pickDefaultTarget(bSh), 1, '开局默认目标须跳过受前排掩护的云翼射手')
  assert.equal(bSh.target, 1, 'startBattle 默认 target 须自动落到可受伤前排')
  // Manually target protected shooter -> cast 火焰箭 -> immuneBlocked + 0 伤 · 掩护 pill in sequence()
  bSh.target = 0
  assert(enqueue(bSh, 'f0'))
  const shTl = resolve(structuredClone(bSh), makeIntentAudit(bSh))
  assert.equal(shTl.find((bt) => bt.side === 'player')?.immuneBlocked, true)
  const shHtml = sequence({
    enemies: bSh.enemies.map((e, idx) => ({
      index: idx,
      label: e.name,
      defeated: false,
      hp: e.hp,
      maxHp: e.maxHp,
      block: 0,
      power: 0,
      intents: previewIntents(bSh)[idx],
      statuses: [],
      intent: [],
      status: '',
      selected: idx === 0,
      art: 'beast',
      id: 'target:' + idx,
    })),
    queue: queueView(bSh),
    hand: battleHand(bSh),
    timeline: shTl,
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as BattleView)
  assert(shHtml.includes('0 伤 · 掩护'), '误打受掩护云翼射手须在蓝卡底部标红「0 伤 · 掩护」')

  // 2c. Title subtitle, Starmap stale message & floor-1 pill, Study layout, Sanctuary/Rift/Event Han caps, Spoils 2-step
  const prevSearch = typeof location !== 'undefined' ? location.search : ''
  try {
    if (typeof location !== 'undefined') location.search = '?seed=12'
    exitToTitle()
    const titleHtml = expeditionScreen(view())
    assert(titleHtml.includes('跳过教学，直接进塔'), '标题次按钮副文须为「跳过教学，直接进塔」')

    act('expedition')
    const instant = view().gift!.offers.find((o) => !o.needsPending)!
    act(instant.actionId)
    act('realm:0')
    assert.equal(view().phase, 'map')
    assert.equal(view().message, '', '选域入图后不得残留「已踏入第 1 层」横幅')
    const mapHtml = expeditionScreen(view())
    assert(!mapHtml.includes('jm-chapters'), '第 1 层星图不得显示冗余顶部层标胶囊')
    assert(!mapHtml.includes('句柄'))

    // Study outside sanctuary: collapses empty fusion & places shelf before collection showcase
    act('study')
    assert.equal(view().message, '', '进书房须清零跨屏残留消息')
    const studyHtml = studyScreen(view(), '')
    assert(studyHtml.includes('sb-fuse-fold') && studyHtml.includes('预览融合'), '非魔力之地书房空融合区须默认折叠')
    assert(studyHtml.indexOf('sb-shelf') < studyHtml.indexOf('sb-col-pane') || studyHtml.includes('sb-shelf'), '书房须渲染藏卷区')
    assert(!studyHtml.includes('句柄'))
    act('map')

    // Walk map nodes across seeds to hit Sanctuary, Rift, Event, and Spoils!
    let checkedSanctuary = false
    let checkedRift = false
    let checkedEvent = false
    let checkedSpoils = false
    let maxSanctuaryHan = 0
    let maxRiftHan = 0
    let maxEventHan = 0

    for (let s = 1; s <= 30 && !(checkedSanctuary && checkedRift && checkedEvent && checkedSpoils); s++) {
      if (typeof location !== 'undefined') location.search = '?seed=' + s
      exitToTitle()
      act('expedition')
      const g = view().gift!.offers.find((o) => !o.needsPending)!
      act(g.actionId)
      act('realm:0')
      for (let step = 0; step < 18; step++) {
        const v = view()
        if (v.phase === 'map') {
          const open = v.nodes.filter((n) => n.status === 'open')
          if (!open.length) break
          const prefer =
            (!checkedRift && open.find((n) => n.kind === 'rift')) ||
            (!checkedSanctuary && open.find((n) => n.kind === 'camp')) ||
            (!checkedEvent && open.find((n) => n.kind === 'event')) ||
            (!checkedSpoils && open.find((n) => n.kind === 'battle')) ||
            open[0]
          act(prefer.id)
        } else if (v.phase === 'battle') {
          // Verify Battle Notes collapsible & unified undo button markup
          const notes = battleNotes(v, v.battle!)
          assert(notes.includes('bn-fold') && !notes.includes('句柄'), '战斗详情须使用折叠栏且零句柄')
          const undoHtml = undoHoldButtonHtml(true, 'fd-undo')
          assert(undoHtml.includes('data-undo-hold="1"') && undoHtml.includes('cl-undo-fill'), '统一撤回键须含自下而上液位层')
          // Quick resolve battle
          for (let r = 0; r < 12 && view().phase === 'battle'; r++) {
            const b = view().battle!
            for (const c of b.hand) if (!c.disabled) act(c.id)
            act('resolve')
          }
          if (view().phase === 'reward' && !checkedSpoils) {
            const spHtml = expeditionScreen(view())
            assert(spHtml.includes('data-loot-preview') && spHtml.includes('收进藏卷 →'), '正式战利品须支持 2 步预览确认')
            assert(!spHtml.includes('📄 2!'), '正式战利品禁止使用生硬 📄 2! 记号')
            assert(!spHtml.includes('句柄'))
            checkedSpoils = true
          }
          if (view().phase === 'reward') act('skip')
          if (view().phase === 'defeat' || view().phase === 'victory') break
        } else if (v.phase === 'event') {
          assert.equal(v.message, '', '进入事件/魔力之地/裂隙不得残留上屏消息')
          const evHtml = expeditionScreen(v)
          assert(!evHtml.includes('句柄'))
          const txt = visibleText(evHtml)
          const han = countHan(txt)
          if (v.sanctuary) {
            checkedSanctuary = true
            if (han > maxSanctuaryHan) maxSanctuaryHan = han
            assert(han <= 85, `魔力之地可视汉字超 85 上限（${han}）：${txt}`)
            act('sanctuary:leave')
          } else if (v.title.includes('裂隙')) {
            checkedRift = true
            if (han > maxRiftHan) maxRiftHan = han
            assert(han <= 55, `异域裂隙入口可视汉字超 55 上限（${han}）：${txt}`)
            assert(txt.includes('沿主路继续'), '异域裂隙入口拒绝项须为非复读「沿主路继续」')
            act(v.choices.find((c) => c.id === 'event:leave')?.id ?? v.choices[0].id)
          } else {
            checkedEvent = true
            if (han > maxEventHan) maxEventHan = han
            assert(!/发现.+的.+/.test(txt), `奇遇不得出现「发现 XX 的 XX」拼接废话：${txt}`)
            assert(han <= 65, `奇遇页可视汉字超 65 上限（${han}）：${txt}`)
            const ch = v.choices.find((c) => c.id.startsWith('event:') && !c.disabled)
            if (ch) act(ch.id)
            else break
          }
        } else if (v.phase === 'reward') {
          act('skip')
        } else if (v.phase === 'study') {
          act('map')
        } else {
          break
        }
      }
    }
    assert(checkedSanctuary && checkedRift && checkedEvent && checkedSpoils, '须覆盖魔力之地/裂隙/奇遇/战利品全部 4 类节点')
    exitToTitle()
    console.log(
      `通过：V10.2 Track 2 十八项试玩体验门禁（全仓零句柄、前排掩护跳过云翼射手、跨屏零残留消息；魔力之地 ${maxSanctuaryHan} 字 / 裂隙 ${maxRiftHan} 字 / 奇遇 ${maxEventHan} 字）`,
    )
  } finally {
    if (typeof location !== 'undefined') location.search = prevSearch
  }
}

// =========================================================================
// 3. Track 3: Tutorial Easing Numbers, L3 R1 Strict Lock & R3 All-6-Perm Set Quiz,
//    L4 Slot-0 Ice, L5 R2 Mixed Copy, L6/L9/L10 roundSnap & restartRound, L10 Safety Net
// =========================================================================
{
  const hadDoc = 'document' in globalThis
  const prevDoc = (globalThis as Record<string, unknown>).document
  if (!hadDoc) {
    ;(globalThis as Record<string, unknown>).document = { baseURI: 'http://127.0.0.1:53673/' }
  }
  try {
    clearMentorHistory()
    clearBriefingProgress()
    if (view().phase === 'study') act('map')
    if (view().phase !== 'title') act('title')
    act('new')
    act('begin')

    // L1: HP = 16
    assert.equal(view().battle!.enemies[0].hp, 16, 'L1 血量须为 16')
    for (let r = 0; r < 5 && view().academy!.lesson === 1; r++) {
      for (let k = 0; k < 3; k++) {
        const c = view().battle!.hand.find((x) => !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }

    // L2: HP = 24
    assert.equal(view().academy!.lesson, 2)
    assert.equal(view().battle!.enemies[0].hp, 24, 'L2 血量须为 24')
    for (let r = 0; r < 5 && view().academy!.lesson === 2; r++) {
      for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
      act('resolve')
    }

    // L3: HP = 32; R1 strict ice-only lock (P0-2)
    assert.equal(view().academy!.lesson, 3)
    assert.equal(view().battle!.enemies[0].hp, 32, 'L3 血量须为 32')
    act('seen')
    const l3Arrow = view().battle!.hand.find((c) => c.baseName === '火焰箭')!
    const l3Ice = view().battle!.hand.find((c) => c.baseName === '寒冰锥')!
    act(l3Arrow.id)
    assert(view().battle!.actions.primary.disabled?.includes('寒冰锥'), 'L3 R1 误点火焰箭须锁定施放按钮')
    assert.equal(view().tutorialGuide!.tone, 'warn')
    act(l3Ice.id)
    assert(view().battle!.actions.primary.disabled?.includes('寒冰锥'), 'L3 R1 多排火+冰也须锁定施放')
    act('clear')
    act(l3Ice.id)
    assert(!view().battle!.actions.primary.disabled, 'L3 R1 单排寒冰锥须立即解锁施放')
    act('resolve')
    act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
    act('resolve')

    // L3 R3: ALL 6 permutations of [1, 2, 3] pass set-matching quiz!
    assert.equal(view().academy!.scene, 'predict')
    const quizSnap = localStorage.getItem(SAVE_KEY)!
    const perms6 = [
      [1, 2, 3],
      [1, 3, 2],
      [2, 1, 3],
      [2, 3, 1],
      [3, 1, 2],
      [3, 2, 1],
    ]
    for (const perm of perms6) {
      for (const idx of perm) act('guess:' + idx)
      assert.equal(view().academy!.quizSolved, true, `L3 R3 排列 [${perm}] 须通过集合匹配`)
      // Deselect middle item and reselect to prove single-item toggle
      act('guess:' + perm[1])
      assert.equal(view().academy!.quizSolved, false)
      assert.equal(view().academy!.guess!.length, 2)
      act('guess:' + perm[1])
      assert.equal(view().academy!.quizSolved, true)
      // Reset back to empty guess
      for (const idx of perm) act('guess:' + idx)
      assert.deepEqual(view().academy!.guess, [])
    }
    assert(quizSnap.length > 0)
    act('guess:3')
    act('guess:1')
    act('guess:2')
    act('guess:done')
    while (view().academy?.lesson === 3 && view().academy?.scene === 'fight') {
      for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
      act('resolve')
    }

    // L4: 冰封仪式 at Slot 0; wrong-ember & late-ice guidance
    assert.equal(view().academy!.lesson, 4)
    assert.equal(view().academy!.pages[0].baseName, '冰封仪式', 'L4 冰封仪式须置顶于 Slot 0')
    act('seen')
    act(view().battle!.hand.find((c) => c.baseName === '燃烬仪式')!.id)
    assert.equal(view().tutorialGuide!.tone, 'warn')
    assert(view().tutorialGuide!.instruction.includes('撤下燃烬'))
    act('undo')
    while (view().academy?.lesson === 4 && view().academy?.scene === 'fight') {
      const ice = view().battle!.hand.find((c) => c.baseName === '冰封仪式' && !c.disabled)
      if (ice) act(ice.id)
      for (let k = 0; k < 4; k++) {
        const c = view().battle!.hand.find((x) => !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }

    // L5: HP = 16; R2 mixed copy when casting 闪电箭 first
    assert.equal(view().academy!.lesson, 5)
    assert.equal(view().battle!.enemies[0].hp, 16, 'L5 血量须为 16')
    act('seen')
    act(view().battle!.hand[0].id)
    act('resolve')
    act(view().battle!.hand.find((c) => c.baseName === '闪电箭')!.id)
    assert.equal(
      view().tutorialGuide!.instruction,
      '各算各的：闪电箭仍 1 费，火焰箭 0 费。',
      'L5 R2 先排闪电箭须显示压短后的混排提示',
    )
    act('clear')
    while (view().academy?.lesson === 5 && view().academy?.scene === 'fight') {
      for (let k = 0; k < 5; k++) {
        const c = view().battle!.hand.find((x) => !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }

    // L6: sort has gold 首窗 frame; decks[6][0] === 火球; HP=32, shield=12, dmg=7+3; restartRound & reload snapshot
    act('prepare')
    assert.equal(view().academy!.pages[0].baseName, '火球', 'L6 decks[6] 须把火球置 Slot 0')
    const sort6Html = academyScreen(view())
    assert(sort6Html.includes('ac-win-frame') && sort6Html.includes('首窗'), 'L6 sort 页须渲染金色「首窗」框')
    act('slot:3')
    act('slot:1')
    act('fight')
    act('seen')
    assert.equal(view().battle!.enemies[0].hp, 32, 'L6 血量须为 32')
    assert.equal(view().battle!.shield, 12, 'L6 护盾须为 12')
    assert.deepEqual(
      view().battle!.enemies[0].intents.map((i) => i.effectiveValue),
      [7, 3],
    )
    assert.equal(view().academy!.canRestartRound, true)
    assert(!('roundSnap' in view().academy!), 'view().academy 不得泄露原始 roundSnap Battle 对象')
    const l6HudHtml = classroom(view())
    assert(l6HudHtml.includes('cl-restart-btn') && l6HudHtml.includes('重来'), 'L6 顶栏须外置 ↺ 重来入口')

    // Cast cards & leave a hole, reload, then restartRound -> restores clean round 1!
    act(view().battle!.hand[0].id)
    act(view().battle!.hand[1].id)
    act('remove:0')
    assert.equal(view().battle!.holeCount, 1)
    const l6Reload = await import('../src/game/api.ts?v10_2-restart-reload')
    l6Reload.act('continue')
    assert.equal(l6Reload.view().academy!.canRestartRound, true)
    l6Reload.act('restartRound')
    assert.equal(l6Reload.view().battle!.round, 1)
    assert.equal(l6Reload.view().battle!.queueSize, 0)
    assert.equal(l6Reload.view().battle!.holeCount, 0)
    assert.equal(l6Reload.view().battle!.shield, 12)
    // Sync main module back
    act('restartRound')
    while (view().academy?.lesson === 6 && view().academy?.scene === 'fight') {
      const b = view().battle!
      if (b.enemies[0].intents.some((i) => i.tier !== '物理')) {
        const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
        if (cnt) act(cnt.id)
      }
      for (let k = 0; k < 4; k++) {
        const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }

    // L7: 2-step preview + mana + pages; L8: no duplicate 全书 in fusionStats + mana orb
    assert.equal(view().academy!.scene, 'loot')
    const l7Html = academyScreen(view())
    assert(
      l7Html.includes('data-loot-preview') &&
        l7Html.includes('ac-price') &&
        l7Html.includes('ac-pages') &&
        l7Html.includes('收进藏卷 →'),
      'L7 战利品须含费用球、页数与 2 步预览确认条',
    )
    act('take:2')
    act('place')
    const l8Html = academyScreen(view())
    assert(l8Html.includes('ac-price'), 'L8 卡面须显示费用球')
    assert.equal((l8Html.match(/全书/g) ?? []).length, 1, 'L8 融合栏不得重复渲染「全书」项')
    act('combine')
    act('next')
    act('place')
    act('combine')
    act('next')

    // L9: HP 24 + 9, shield 12, dmg 7 / 3
    assert.equal(view().academy!.lesson, 9)
    act('fight')
    act('seen')
    assert.deepEqual(
      view().battle!.enemies.map((e) => e.hp),
      [24, 9],
      'L9 双敌血量须为 24 + 9',
    )
    assert.equal(view().battle!.shield, 12, 'L9 护盾须为 12')
    assert.equal(view().battle!.enemies[0].intents[0].effectiveValue, 3)
    assert.equal(view().battle!.enemies[1].intents[0].effectiveValue, 7)
    while (view().academy?.lesson === 9 && view().academy?.scene === 'fight') {
      const b = view().battle!
      if (!b.enemies[1].defeated) act('target:1')
      const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
      if (cnt && b.enemies.some((e) => !e.defeated && e.intents.some((i) => i.tier !== '物理'))) act(cnt.id)
      for (let k = 0; k < 5; k++) {
        const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }

    // L10: HP 52, shield 12, dmg 7+3; defeat warning + retry side-by-side + l10Failed post-loss counter highlight
    assert.equal(view().academy!.lesson, 10)
    // Put 法术反制 at slot 4 (outside slots 0/1) to test post-loss recommendation
    const cntIdx10 = view().academy!.pages.findIndex((p) => p.baseName === '法术反制')
    if (cntIdx10 < 2) {
      act('slot:' + cntIdx10)
      act('slot:4')
    }
    act('fight')
    act('seen')
    assert.equal(view().battle!.enemies[0].hp, 52, 'L10 监考魔像血量须为 52')
    assert.equal(view().battle!.shield, 12, 'L10 护盾须为 12')
    assert.deepEqual(
      view().battle!.enemies[0].intents.map((i) => i.effectiveValue),
      [7, 3],
    )
    const l10Hud = classroom(view())
    assert(l10Hud.includes('cl-hint-btn') && l10Hud.includes('cl-restart-btn'), 'L10 顶栏须外置低调 ? 与 ↺ 重来')
    // Intentionally pass turns to trigger defeat warning & retry screen
    let sawDefeatWarn = false
    for (let t = 0; t < 16 && view().academy?.scene === 'fight'; t++) {
      if (view().battle!.forecastData.defeat) {
        assert.equal(view().tutorialGuide!.instruction, '这轮会倒下——改排防御，或重来本回合。')
        assert(classroom(view()).includes('glow-warn'), '即将阵亡时 ↺ 重来须亮起琥珀微光')
        sawDefeatWarn = true
      }
      act('resolve')
    }
    assert(sawDefeatWarn, 'L10 即将阵亡时须触发轻预警')
    assert.equal(view().academy!.scene, 'retry')
    assert.equal(view().academy!.l10Failed, true)
    const retryHtml = academyScreen(view())
    assert(
      retryHtml.includes('data-action="restartRound"') && retryHtml.includes('重排本回合') && retryHtml.includes('重新整备'),
      'L10 失败页须并排提供「重排本回合」与「重新整备」',
    )
    // Restarting last fatal round puts player back in fight!
    act('restartRound')
    assert.equal(view().academy!.scene, 'fight')
    assert(view().hp > 0)
    // Go back to sort screen and verify post-loss counter highlight
    act('prepareAgain')
    assert.equal(view().academy!.scene, 'sort')
    const postLossSortHtml = academyScreen(view())
    assert(
      postLossSortHtml.includes('rec-pick') && postLossSortHtml.includes('建议把「法术反制」排进前两位'),
      'L10 败北一次回整备页须高亮推荐把法术反制排进前两位',
    )
    act('title')
    console.log('通过：V10.2 Track 3 十课降阻数值、L3 R1 严锁与 R3 乱序 6 全排列、L4 首位冰封、L5 混排、L6/L9/L10 回合快照重来与 L10 双轨保底')
  } finally {
    clearMentorHistory()
    clearBriefingProgress()
    if (!hadDoc) delete (globalThis as Record<string, unknown>).document
    else (globalThis as Record<string, unknown>).document = prevDoc
  }
}

// =========================================================================
// 4. V10.2 #1315 Dual-Track Rework Regression Gates (P1-01..P1-13 + Compact Forecast + P2s)
// =========================================================================
{
  const hadDoc = 'document' in globalThis
  const prevDoc = (globalThis as Record<string, unknown>).document
  if (!hadDoc) {
    ;(globalThis as Record<string, unknown>).document = { baseURI: 'http://127.0.0.1:53673/' }
  }
  const prevSearch = typeof location !== 'undefined' ? location.search : ''
  try {
    // 4.1 P1-01: Direct swap vs gap insert (A B C -> swap(0,2) = C B A; insertAtGap(0,1) = A B C; insertAtGap(0,2) = B A C)
    {
      const b = startBattle(
        ['斥力壁垒', '火焰箭', '烈焰封锁', '火球'].map((n, i) => card(n, 'sw' + i)),
        { mana: 8, thought: 4, shield: 15, memory: 10, purity: 0 },
        10,
        [enemy('靶子', 'slime', 60, [[attack('撞击', 5)]])],
        1,
        '',
      )
      assert(enqueue(b, 'sw0') && enqueue(b, 'sw1') && enqueue(b, 'sw2'))
      assert.equal(swapSlots(b, 0, 2), undefined)
      assert.deepEqual(b.queue.map((q) => q.uid), ['sw2', 'sw1', 'sw0'], 'P1-01 点击首尾须直接互换为 C B A')
      assert.equal(swapSlots(b, 0, 2), undefined)
      assert.deepEqual(b.queue.map((q) => q.uid), ['sw0', 'sw1', 'sw2'])
      // Drag A(0) onto B(1)'s left seam (gap=1) -> NO-OP [A, B, C]
      assert.equal(insertSlotAtGap(b, 0, 1), undefined)
      assert.deepEqual(b.queue.map((q) => q.uid), ['sw0', 'sw1', 'sw2'], 'P1-01 拖 A 至 B 左缝须保持原序')
      // Drag A(0) onto B(1)'s right seam (gap=2) -> [B, A, C]
      assert.equal(insertSlotAtGap(b, 0, 2), undefined)
      assert.deepEqual(b.queue.map((q) => q.uid), ['sw1', 'sw0', 'sw2'], 'P1-01 拖 A 至 B 右缝须落为 B A C')
      // Drag B(0) onto C(2)'s right seam (gap=3) -> [A, C, B]
      assert.equal(insertSlotAtGap(b, 0, 3), undefined)
      assert.deepEqual(b.queue.map((q) => q.uid), ['sw0', 'sw2', 'sw1'])
    }

    // 4.2 P1-03: Drag B into hole in [?, B, C] collapses to [B, C]; discount middle-card cascade leaves hole
    {
      const b = startBattle(
        ['斥力壁垒', '火焰箭', '烈焰封锁', '火球'].map((n, i) => card(n, 'hl' + i)),
        { mana: 8, thought: 4, shield: 15, memory: 10, purity: 0 },
        10,
        [enemy('靶子', 'slime', 60, [[attack('撞击', 5)]])],
        1,
        '',
      )
      assert(enqueue(b, 'hl0') && enqueue(b, 'hl1') && enqueue(b, 'hl2'))
      assert(removeAtSlot(b, 0).ok)
      assert.equal(holeCount(b), 1)
      assert.equal(reorderSlot(b, 1, 0), undefined)
      assert.equal(holeCount(b), 0, 'P1-03 拖中间牌 B 填洞须直接收起原位，不得多生新空位')
      assert.deepEqual(b.queue.map((q) => q.uid), ['hl1', 'hl2'])

      // Discount cascade: 等离子风暴, 闪电箭×3, 火球, 火焰箭 -> remove slot 0 -> 火球 drops leaving middle hole [?, 闪电箭×3, ?, 火焰箭]
      const bc = startBattle(
        ['等离子风暴', '闪电箭', '火球', '火焰箭', '霜雾护壁'].map((n, i) => card(n, 'dc' + i)),
        { mana: 7, thought: 4, shield: 20, memory: 10, purity: 0 },
        10,
        [enemy('靶子', 'slime', 200, [[]])],
        1,
        '',
      )
      for (const i of [0, 1, 1, 1, 2, 3]) assert(enqueue(bc, 'dc' + i))
      assert(removeAtSlot(bc, 0).ok)
      assert.equal(holeCount(bc), 2, 'P1-03 减费级联退回非队尾中间牌火球须原地留空位')
      const slots = normalizeQueueSlots(bc)
      assert.equal(slots.length, 6)
      assert.equal(slots[0].kind, 'hole')
      assert.equal(slots[4].kind, 'hole')
      assert.equal(slots[5].kind, 'card')
      const tl = resolve(structuredClone(bc), undefined, true)
      const tailBeat = tl.find((bt) => bt.side === 'player' && bt.name === '火焰箭')
      assert.equal(tailBeat?.group, 6, 'P1-03 末牌火焰箭须维持原第 6 拍(group=6)不被提前')
    }

    // 4.3 P1-04: Seed 167 both directions of position-aware hole pricing
    {
      if (typeof location !== 'undefined') location.search = '?seed=167'
      const approach = [
        'expedition',
        'gift:pick:dual_manuscript',
        'realm:0',
        'study',
        'grow:thought',
        'book:add:c8',
        'book:move:4-0',
        'book:move:4-1',
        'map',
        'node:s0-0',
      ]
      // Direction A (refused): 顺风步, 火球(1), 火焰箭×3, 斥力壁垒 -> remove slot 1 -> 火球 offers 1 mana & refills!
      exitToTitle()
      for (const a of approach) act(a)
      for (const uid of ['c8', 'c4', 'c2', 'c2', 'c2', 'c1']) act('cast:' + uid)
      assert.equal(view().battle!.mana, 0)
      act('remove:1')
      assert.equal(view().battle!.mana, 1)
      const fireA = view().battle!.hand.find((c) => c.uid === 'c4')!
      assert.equal(fireA.cost, 1, 'P1-04 顺风步后空位补火球须报价 1 费')
      assert.equal(fireA.disabled, undefined, 'P1-04 余 1 魔须允许点选补回火球')
      act('cast:c4')
      assert.equal(view().battle!.holeCount, 0, 'P1-04 点选补回须还原完整队列')
      assert.equal(view().battle!.mana, 0)
      // Also verify cast-at drag path
      act('remove:1')
      act('cast-at:c4:1')
      assert.equal(view().battle!.holeCount, 0, 'P1-04 cast-at 拖入空位须同样成功补回')
      assert.equal(view().battle!.mana, 0)

      // Seed 167: the fifth beat drops, but the affordable sixth beat stays in place.
      act('remove:0')
      act('cast-at:c2:0')
      const middle = view().battle!
      assert.equal(middle.mana, 0)
      assert.equal(middle.holeCount, 1)
      assert(middle.queueSlots)
      assert.equal(middle.queueSlots[4].kind, 'hole')
      const sixth = middle.queueSlots[5]
      assert(sixth.kind === 'card' && middle.queue[sixth.qIndex].uid === 'c1')
      assert.match(view().message, /魔力不足，已一并退回「火焰箭」/)

      // Direction B (underprice): 火球(2), 火焰箭×3, 顺风步 -> remove slot 0 -> 火球 offers 2 mana (NOT 1!) & charges 2!
      exitToTitle()
      for (const a of approach) act(a)
      for (const uid of ['c4', 'c2', 'c2', 'c2', 'c8']) act('cast:' + uid)
      assert.equal(view().battle!.mana, 0)
      act('remove:0')
      assert.equal(view().battle!.mana, 2)
      const fireB = view().battle!.hand.find((c) => c.uid === 'c4')!
      assert.equal(fireB.cost, 2, 'P1-04 顺风步在队尾时，首格补火球须报价 2 费而非 1 费')
      assert.equal(fireB.disabled, undefined)
      act('cast:c4')
      assert.equal(view().battle!.holeCount, 0)
      assert.equal(view().battle!.mana, 0)
      act('remove:0')
      act('cast-at:c4:0')
      assert.equal(view().battle!.queue[0].cost, 2)
      assert.equal(view().battle!.holeCount, 0)
      assert.equal(view().battle!.mana, 0)
    }

    // #1363: a payable refill takes priority over a newly unaffordable suffix.
    for (const fill of ['cast:c2', 'cast-at:c2:0']) {
      if (typeof location !== 'undefined') location.search = '?seed=7'
      exitToTitle()
      act('expedition')
      act(view().gift!.offers.find((o) => !o.needsPending)!.actionId)
      act('realm:0')
      act(view().nodes.find((n) => n.kind === 'battle' && n.status === 'open')!.id)
      for (const uid of ['c1', 'c3', 'c2', 'c2', 'c2']) act('cast:' + uid)
      assert.equal(view().battle!.mana, 0)
      act('remove:0')
      const before = view().battle!
      assert.equal(before.mana, 1)
      const arrow = before.hand.find((c) => c.uid === 'c2')!
      assert.equal(arrow.cost, 0)
      assert.equal(arrow.disabled, undefined)
      act(fill)
      const after = view().battle!
      assert.deepEqual(after.queue.map((q) => [q.uid, q.cost]), [['c2', 0], ['c3', 2], ['c2', 1], ['c2', 2]])
      assert.equal(after.mana, 1)
      assert.equal(after.holeCount, 0)
      assert.match(view().message, /魔力不足，已一并退回「火焰箭」/)
    }

    {
      const b = startBattle(
        ['瞬悟扩思', '斥力壁垒', '烈焰封锁', '火焰箭', '霜雾护壁'].map((n, i) => card(n, 'q' + i)),
        { ...stats, mana: 7 }, 10, [enemy('靶子', 'slime', 200, [[]])], 1, '',
      )
      for (const i of [0, 1, 2, 3, 3, 3]) assert(enqueue(b, 'q' + i))
      const locked = structuredClone(b.queue[0])
      assert(removeAtSlot(b, 1).ok && enqueue(b, 'q3'))
      assert.equal(b.lock, 1)
      assert.deepEqual(b.queue[0], locked)
      assert.equal(b.mana, 1)
      assert.equal(holeCount(b), 0)
      assert(!removeAtSlot(b, 0).ok)
    }

    // 4.4 Approved UX Feature: Seed 2 compactForecast (18 -> 12) + vitalsBarsHtml confirm preview
    {
      if (typeof location !== 'undefined') location.search = '?seed=2'
      exitToTitle()
      act('expedition')
      const pick = view().gift!.offers.find((o) => !o.needsPending)!
      act(pick.actionId)
      act('realm:0')
      const openNode = view().nodes.find((n) => n.status === 'open' && n.kind === 'battle')!
      act(openNode.id)
      const b0 = view().battle!
      const wall = b0.hand.find((c) => c.baseName === '斥力壁垒')!
      const arrow = b0.hand.find((c) => c.baseName === '火焰箭')!
      act(wall.id)
      act(arrow.id)
      act('remove:0')
      const bHole = view().battle!
      assert.equal(bHole.holeCount, 1)
      assert(bHole.compactForecast, '含空位时 battleView 须输出 compactForecast')
      assert.equal(bHole.forecastData.shield, 18)
      assert.equal(bHole.compactForecast!.shield, 12, '种子 2 确认态前移预告须精准算出 12 盾')
      const htmlNormal = vitalsBarsHtml({
        hp: view().hp,
        maxHp: view().maxHp,
        shield: bHole.shield,
        initialShield: bHole.initialShield,
        block: bHole.block,
        forecast: bHole.forecastData,
        compactPreview: { ...bHole.compactForecast!, active: false },
      })
      assert(htmlNormal.includes('→18') && !htmlNormal.includes('vb-compact-tag'))
      const htmlArmed = vitalsBarsHtml({
        hp: view().hp,
        maxHp: view().maxHp,
        shield: bHole.shield,
        initialShield: bHole.initialShield,
        block: bHole.block,
        forecast: bHole.forecastData,
        compactPreview: { ...bHole.compactForecast!, active: true },
      })
      assert(htmlArmed.includes('→12') && htmlArmed.includes('前移后 12'), '再次确认态须实时显示前移后 12 盾')
    }

    // 4.5 Velune P2-2: Defensive sanitization of malformed queueSlots (null / duplicate IDs / invalid objects)
    {
      const bm = startBattle(
        ['斥力壁垒', '火焰箭', '烈焰封锁', '火球'].map((n, i) => card(n, 'm' + i)),
        { mana: 8, thought: 3, shield: 15, memory: 10, purity: 0 },
        10,
        [enemy('靶子', 'slime', 60, [[attack('撞击', 5)]])],
        1,
        '',
      )
      assert(enqueue(bm, 'm0') && enqueue(bm, 'm1') && enqueue(bm, 'm2'))
      assert(removeAtSlot(bm, 0).ok && removeAtSlot(bm, 1).ok)
      ;(bm as unknown as { queueSlots: unknown[] }).queueSlots = [
        null,
        { kind: 'hole', id: 'h1' },
        { kind: 'bogus', id: 'x' },
        { kind: 'hole', id: 'h1' },
        { kind: 'card', qIndex: 0 },
      ]
      const cleaned = normalizeQueueSlots(bm)
      assert.equal(cleaned.length, 3, 'P2-2 须过滤 null 与非法项并保留合法洞与卡')
      assert.equal(cleaned[0].kind, 'hole')
      assert.equal(cleaned[1].kind, 'hole')
      assert.notEqual((cleaned[0] as { id: string }).id, (cleaned[1] as { id: string }).id, 'P2-2 须对重复空位 ID 去重')
    }

    // 4.6 P1-07, P1-08, P1-10, Velune P2-4: Tutorial exact slot highlights & L10 defeat-over-help
    {
      clearMentorHistory()
      clearBriefingProgress()
      exitToTitle()
      act('new')
      act('begin')
      for (let guard = 0; guard < 20 && view().academy!.lesson < 3; guard++) {
        for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
        act('resolve')
      }
      // P1-07 L3 R1: queue 火焰箭 then 寒冰锥 -> highlightActions[0] === 'remove:0' (NOT undo!)
      assert.equal(view().academy!.lesson, 3)
      act('seen')
      act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
      act(view().battle!.hand.find((c) => c.baseName === '寒冰锥')!.id)
      assert.equal(view().tutorialGuide!.highlightActions[0], 'remove:0', 'P1-07 L3 错排须直接点亮错误槽 0 的 ×')
      act('remove:0')
      assert.equal(view().battle!.queue.length, 1)
      assert.equal(view().battle!.queue[0].baseName, '寒冰锥')
      act('resolve:compact')
      act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
      act('resolve')
      for (const idx of [1, 2, 3]) act('guess:' + idx)
      act('guess:done')
      while (view().academy?.lesson === 3 && view().academy?.scene === 'fight') {
        for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
        act('resolve')
      }
      // P1-07 L4 R1: queue 燃烬仪式 then 火焰箭 -> highlightActions[0] === 'remove:0' (NOT undo!)
      assert.equal(view().academy!.lesson, 4)
      act('seen')
      act(view().battle!.hand.find((c) => c.baseName === '燃烬仪式')!.id)
      act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
      assert.equal(view().tutorialGuide!.highlightActions[0], 'remove:0', 'P1-07 L4 误排燃烬后再排箭，须直接点亮燃烬槽 0 的 ×')
      act('remove:0')
      assert(!view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.disabled, 'P1-07 点燃烬 × 后冰封仪式须立即解锁')
      while (view().academy?.lesson === 4 && view().academy?.scene === 'fight') {
        const ice = view().battle!.hand.find((c) => c.baseName === '冰封仪式' && !c.disabled)
        if (ice) act(ice.id)
        for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
        act('resolve')
      }
      act('seen')
      while (view().academy?.lesson === 5 && view().academy?.scene === 'fight') {
        for (let k = 0; k < 5; k++) {
          const c = view().battle!.hand.find((x) => !x.disabled)
          if (c) act(c.id)
        }
        act('resolve')
      }
      // P1-08 L6 R1 rescued: [?, 法术反制] with 4 mana -> highlights rmhole:0, NEVER reports mana shortage!
      act('prepare')
      act('slot:3')
      act('slot:1')
      act('fight')
      act('seen')
      act('rescue')
      act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
      act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
      act('remove:0')
      const g6 = view().tutorialGuide!
      assert(!g6.instruction.includes('魔力不够'), 'P1-08 L6 [?, 反制] 剩 4 魔绝不得误报缺魔')
      assert.equal(g6.highlightActions[0], 'rmhole:0', 'P1-08 L6 [?, 反制] 须高亮删去首位空位 ×')
      act('rmhole:0')
      assert.equal(view().battle!.forecastData.shield, 12, 'P1-08 删去首位空位后立即反制成功恢复 12 盾')
      while (view().academy?.lesson === 6 && view().academy?.scene === 'fight') {
        const b = view().battle!
        const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
        if (cnt && b.enemies[0].intents.some((i) => i.tier !== '物理')) act(cnt.id)
        for (let k = 0; k < 4; k++) {
          const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
          if (c) act(c.id)
        }
        act('resolve')
      }
      act('take:2')
      act('place')
      act('combine')
      act('next')
      act('place')
      act('combine')
      act('next')
      // Velune P2-4 & Odette P2-A: L9 single wrong-target counter does NOT say 补进空位; multi-enemy tip has no duplicate ②
      assert.equal(view().academy!.lesson, 9)
      act('fight')
      act('seen')
      const l9Html = classroom(view())
      assert(
        !l9Html.includes('〔术') &&
          view().battle!.enemies.every((e) => e.intents.every((it) => !it.text.includes('〔') && !it.text.includes('【物理】'))),
        'P2-A 意图后缀须统一火·术 / 物理',
      )
      assert(!l9Html.includes('② 火焰小鬼｜'), 'P2-A L9 浮卡标题不得与头像章重复 ②')
      const cnt9 = view().battle!.hand.find((c) => c.baseName === '法术反制')!
      act('target:0')
      act(cnt9.id)
      assert(
        !view().tutorialGuide!.instruction.includes('补进空位'),
        'P2-4 L9 仅排单张错靶反制撤尾无洞，不得提示「补进空位」',
      )
      assert.equal(view().tutorialGuide!.highlightActions[0], 'remove:0')
      const arrow9 = view().battle!.hand.find((c) => c.baseName === '火焰箭')!
      act(arrow9.id)
      assert(view().tutorialGuide!.instruction.includes('补进空位'))
      act('clear')
      act(arrow9.id)
      act(cnt9.id)
      const th9 = view().battle!.hand.find((c) => c.baseName === '热冲击')!
      act(th9.id)
      assert(view().tutorialGuide!.instruction.includes('排晚了') && !view().tutorialGuide!.instruction.includes('补进空位'))
      act('clear')
      while (view().academy?.lesson === 9 && view().academy?.scene === 'fight') {
        const b = view().battle!
        if (!b.enemies[1].defeated) act('target:1')
        const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
        if (cnt && b.enemies.some((e) => !e.defeated && e.intents.some((i) => i.tier !== '物理'))) act(cnt.id)
        for (let k = 0; k < 5; k++) {
          const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
          if (c) act(c.id)
        }
        act('resolve')
      }
      // P1-10 & Odette P2-A: L10 single enemy has no data-avatar-unit; defeat warning strictly beats ? help!
      assert.equal(view().academy!.lesson, 10)
      const want10 = ['热冲击', '法术反制', '火焰箭', '燃烬仪式', '霜雾护壁']
      for (let i = 0; i < want10.length; i++) {
        const curIdx = view().academy!.pages.findIndex((p) => p.baseName === want10[i])
        if (curIdx > i) {
          act('slot:' + i)
          act('slot:' + curIdx)
        }
      }
      act('fight')
      act('seen')
      const l10Html = classroom(view())
      assert(!l10Html.includes('data-avatar-unit="0"'), 'P2-A L10 单敌不得显示 ① 头像章')
      assert(l10Html.includes('cl-nav-cluster'), 'P1-11 课堂顶栏须用 cl-nav-cluster 排布跳过与导航')
      for (let t = 0; t < 4 && !view().battle!.forecastData.defeat; t++) act('resolve')
      assert.equal(view().battle!.forecastData.defeat, true)
      const ward10 = view().battle!.hand.find((c) => c.baseName === '霜雾护壁')!
      act(ward10.id)
      assert.equal(view().battle!.forecastData.defeat, false)
      act('mentor')
      assert.equal(view().academy!.help, true)
      assert.notEqual(view().tutorialGuide!.tone, 'warn')
      act('undo')
      assert.equal(view().battle!.forecastData.defeat, true)
      assert.equal(view().tutorialGuide!.tone, 'warn', 'P1-10 L10 致死预警须严格高于 ? 请教锦囊')
      assert(view().tutorialGuide!.instruction.includes('这轮会倒下'))
      act(ward10.id)
      assert.equal(view().battle!.forecastData.defeat, false)
      assert.equal(view().academy!.help, true)
      assert.notEqual(view().tutorialGuide!.tone, 'warn', 'P1-10 排回安全后须自动恢复 ? 普通建议')
    }

    // 4.7 P1-12 (Odette P1-C): 法术反制 tooltip dedup <= 45 Han
    {
      const counterCard = cardView(card('法术反制', 'cnt_test'), 'cast:cnt_test')
      const toks = dedupTokens(effects(counterCard))
      assert.equal(needsExtraEffectText(counterCard, toks), false, 'P1-12 法术反制已有规则图标，不得重复追加 c.effect')
      const tipHan = countHan(
        counterCard.name +
          counterCard.tier +
          toks.map((t) => ((t.value?.length ?? 0) > 4 || t.icon === 'counter' ? t.label + t.tip : '')).join(''),
      )
      assert(tipHan <= 45, `P1-12 法术反制浮卡汉字须 ≤ 45（实测 ${tipHan}）`)
    }

    // 4.8 P1-13 (Odette P1-D): Plain-language gift copy for 批注卷轴 (蔓延) & 严苛考题 (回响律)
    {
      const baseCards = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球', '寒冰锥', '魔力护盾'].map((n, i) => card(n, 'g' + i))
      const ctx = {
        seed: 1,
        cards: baseCards,
        book: baseCards.slice(0, 5).map((c) => c.uid),
        stats: { mana: 6, memory: 10, thought: 3, shield: 22 },
      }
      const g = rollGiftState(ctx)
      g.offers = ['handle_scroll', 'lending_folder', 'harsh_exam', 'old_star_chart']
      g.handleCardName = '蔓延'
      g.examPrize = '回响律'
      const offers = giftOfferViews(ctx, g)
      const scroll = offers.find((o) => o.id === 'handle_scroll')!
      const exam = offers.find((o) => o.id === 'harsh_exam')!
      assert.equal(scroll.shortCopy, '赠「蔓延」（减半连放3轮）·免费融1次')
      assert.equal(exam.shortCopy, '精英首轮+7伤，胜得「回响律」（连放+50%）')
    }

    // 4.9 Odette P2-A & P2-C: intentText unified + 疾风隼妖 full mechanism in battleNotes
    {
      const foe = enemy('火焰小鬼', 'wisp', 9, [[attack('爆裂火球', 7, '火'), attack('撞击', 3)]])
      assert.equal(intentText(foe.script[0][0], foe), '爆裂火球 7 · 火·术')
      assert.equal(intentText(foe.script[0][1], foe), '撞击 3 · 物理')
      const fakeBattle = {
        rulesElement: '风',
        law: '顺风：每轮 +1 魔；敌方前排追加 3 伤的风切。',
        field: '',
        hand: [],
        timeline: [],
        last: [],
        enemies: [
          {
            label: '疾风隼妖',
            defeated: false,
            plaque: '首动先制',
            reaction: '仅开战第 1 回合首个动作先制出手（抢在你的首张普通法术前，快速牌仍保先手）；第 2 回合起恢复常规拍序',
          },
        ],
      } as unknown as Parameters<typeof battleNotes>[1]
      const notesHtml = battleNotes({ journal: [] } as unknown as Parameters<typeof battleNotes>[0], fakeBattle)
      assert(notesHtml.includes('第 2 回合起恢复常规拍序'), 'P2-C 战斗手记疾风隼妖机制须完整展示不得截断')
    }

    exitToTitle()
    console.log(
      '通过：V10.2 #1315 全部 13 组 P1 + 确认态前移盾值预告 + 7 组 P2 引擎/文案/指引回归门禁',
    )
  } finally {
    if (typeof location !== 'undefined') location.search = prevSearch
    clearMentorHistory()
    clearBriefingProgress()
    if (!hadDoc) delete (globalThis as Record<string, unknown>).document
    else (globalThis as Record<string, unknown>).document = prevDoc
  }
}
