import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { makeAtlas, reachableSites } from '../src/game/atlas'
import { biomes, law } from '../src/game/biomes'
import { card, defs, fusion, handle, mainElement } from '../src/game/cards'
import {
  attack,
  borrowSwapInfo,
  enemy,
  enqueue,
  hand,
  incoming,
  isBloodInkNextQuick,
  nextRound,
  resolve,
  rubbingInfo,
  startBattle,
  toggleBorrowPage,
  toggleRealmRubbing,
  unavailable,
  undo,
} from '../src/game/combat'
import {
  buildSealRedeemView,
  GIFT_SLOTS,
  isReliableDamage,
  rollGiftState,
  validHandleHosts,
} from '../src/game/gifts'
import {
  analyzeChartSwap,
  analyzeRealmCandidate,
  bindRiftForTheme,
  buildFloorFromCandidate,
  hasRecipePartner,
  legalRealmPartitions,
  makeRunPlan,
} from '../src/game/realms'
import type { GiftId } from '../src/game/types'
import { expeditionScreen } from '../src/ui/expedition'
import { trainingRun } from './academy'

const SAVE_KEY = 'mage-path.expedition.v1'
const stats = { mana: 6, purity: 0, memory: 10, thought: 3, shield: 22 }

function resetToTitle() {
  if (view().phase === 'battle') {
    act('retreat')
    if (view().phase === 'battle') act('retreat')
  }
  if (view().phase !== 'title') act('title')
}
function startSeedWithGift(giftId: GiftId, fromSeed = 1): number {
  for (let s = fromSeed; s < fromSeed + 400; s++) {
    resetToTitle()
    location.search = '?seed=' + s
    act('expedition')
    if (view().gift?.offers.some((o) => o.id === giftId)) return s
  }
  throw new Error(`No seed found with gift ${giftId} starting from ${fromSeed}`)
}

// 1. §2.2 38-group pool + partner-first rift binding: 1026/1026 paths >= 2 recipe-partner floors + 1000-seed determinism
{
  const parts = legalRealmPartitions()
  assert.equal(parts.length, 38, '合法三组×三域分组必须精确为 38 套')

  const uniqueTriples = new Set<string>()
  let totalPaths = 0
  let passingPaths = 0
  for (const part of parts) {
    for (const t of part) uniqueTriples.add([...t].sort((a, b) => a - b).join(','))
    for (const a of part[0]) {
      for (const b of part[1]) {
        for (const c of part[2]) {
          totalPaths++
          const e0 = bindRiftForTheme(part[0], a, () => 0.1)
          const e1 = bindRiftForTheme(part[1], b, () => 0.5)
          const e2 = bindRiftForTheme(part[2], c, () => 0.9)
          assert(part[0].includes(e0) && e0 !== a)
          assert(part[1].includes(e1) && e1 !== b)
          assert(part[2].includes(e2) && e2 !== c)
          const matched =
            Number(hasRecipePartner(a, e0)) +
            Number(hasRecipePartner(b, e1)) +
            Number(hasRecipePartner(c, e2))
          if (matched >= 2) passingPaths++
        }
      }
    }
  }
  assert.equal(uniqueTriples.size, 47, '38 套分组应包含 47 种首层三联')
  assert.equal(totalPaths, 1026)
  assert.equal(passingPaths, 1026, '按搭档优先绑定裂隙时，38 套全 1026/1026 条主域路径均须至少保 2 层搭档')

  for (let seed = 1; seed <= 1000; seed++) {
    const p1 = makeRunPlan(seed)
    const p2 = makeRunPlan(seed)
    assert.deepEqual(p1, p2, `seed=${seed} 抽池必须确定性一致`)
    const flat = p1.groups.flat().sort((a, b) => a - b)
    assert.deepEqual(flat, [0, 1, 2, 3, 4, 5, 6, 7, 8], '9 域必须无重无漏分入 3 组')
    for (let fl = 0; fl < 3; fl++) {
      const grp = p1.groups[fl]
      const offers = p1.offers[fl]
      assert.equal(offers.length, 3)
      const detours = offers.filter((o) => o.detour)
      assert.equal(detours.length, 1, '每层 3 候选中须有且仅有 1 张带可选借道挑战')
      for (const o of offers) {
        assert(grp.includes(o.theme) && grp.includes(o.echo) && o.theme !== o.echo)
        if (o.detour) {
          assert.notEqual(o.detour.element, biomes[o.theme].element, '借道材料须为异域元素')
          assert.equal(o.detour.materials.length, 2)
          assert.notEqual(o.detour.materials[0], o.detour.materials[1])
          const built = buildFloorFromCandidate(o, fl + 1)
          const reachIds = new Set(reachableSites(built.sites).filter((s) => s.kind === 'elite').map((s) => s.id))
          assert(reachIds.has(o.detour.nodeId), '借道精英节点必须从起点可达')
        }
      }
    }
  }
}

// 2. Real fusion() realm recommendations & real-time law(d, level) (not stale d.law)
{
  const directCards = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球', '寒冰锥', '魔力护盾'].map((n, i) => card(n, 'd' + i))
  const directBook = directCards.slice(0, 4).map((c) => c.uid)
  const iceIdx = biomes.findIndex((b) => b.element === '冰')
  const fireIdx = biomes.findIndex((b) => b.element === '火')
  const iceCand = { theme: iceIdx, echo: fireIdx, floorSeed: 12345 }

  // Direct expedition owns both 火球 & 寒冰锥 (in collection) -> 现可合 热冲击
  const directIce = analyzeRealmCandidate(directCards, directBook, 10, iceCand, 0, 1)
  assert.equal(directIce.headlineStatus, 'ready')
  assert(directIce.headline.includes('热冲击'), '直攀持火球+寒冰锥于冰域须标现可合热冲击: ' + directIce.headline)
  assert.equal(directIce.law, law(biomes[iceIdx], 1), '位面卡法则须读实时 law(d, level)')
  assert.notEqual(directIce.law, biomes[iceIdx].law, '不可误用顶部过期 d.law 字段')

  // Without 寒冰锥, direct expedition (has 火球) sees 可寻寒冰锥 → 火球 + 寒冰锥 = 热冲击
  const noIceCards = directCards.filter((c) => c.name !== '寒冰锥')
  const seekIce = analyzeRealmCandidate(noIceCards, directBook, 10, iceCand, 0, 1)
  assert.equal(seekIce.headlineStatus, 'seek')
  assert(seekIce.headline.includes('可寻寒冰锥') && seekIce.headline.includes('热冲击'), seekIce.headline)

  // Graduated book already owns 热冲击 and has NO 火球 -> must NOT falsely say 火球+寒冰锥, marks 已有成品
  const gradCards = ['火焰箭', '热冲击', '法术反制', '燃烬仪式', '霜雾护壁', '引火种'].map((n, i) => card(n, 'g' + i))
  const gradBook = gradCards.slice(0, 5).map((c) => c.uid)
  const gradIce = analyzeRealmCandidate(gradCards, gradBook, 10, iceCand, 0, 1)
  assert(!gradIce.headline.includes('火球'), '毕业书无火球不可误报火球+寒冰锥: ' + gradIce.headline)
  assert(
    gradIce.recipes.some((r) => r.status === 'owned' && r.product === '热冲击'),
    '毕业书于冰域须识别已有成品热冲击',
  )

  // Trace secondary element (热冲击 has 10% 力) must NOT mis-tag unrelated 力 realm
  const forceIdx = biomes.findIndex((b) => b.element === '力')
  const forceCand = { theme: forceIdx, echo: iceIdx, floorSeed: 12345 }
  const directForce = analyzeRealmCandidate(directCards, directBook, 10, forceCand, 0, 1)
  assert(
    !directForce.recipes.some((r) => r.product === '热冲击'),
    '热冲击仅含 10% 力微量成分，不可在力域误标现可合热冲击: ' + JSON.stringify(directForce.recipes),
  )
  const gradForce = analyzeRealmCandidate(gradCards, gradBook, 10, forceCand, 0, 1)
  assert(
    !gradForce.recipes.some((r) => r.product === '热冲击'),
    '毕业书于力域不可因 10% 微量元素误标已有成品热冲击: ' + JSON.stringify(gradForce.recipes),
  )
}

// 3. Dual entry (Direct + Graduation × 3 L7 picks), no blind-box preview, anti-reroll, idempotency, hidden unrevealed floors, title no misleading floor numbers
{
  // Title screen check
  resetToTitle()
  const titleHtml = expeditionScreen(view())
  assert(!titleHtml.includes('第 1 层') && !titleHtml.includes('第 2 层'), '扉页世界示意不可带误导性第1/2/3层编号')

  // Direct expedition entry (check handle_scroll filter on a seed that rolls handle_scroll)
  startSeedWithGift('handle_scroll', 2026)
  assert.equal(view().phase, 'gift')
  assert.equal(view().regions.length, 0, '选礼阶段不可泄露未揭示层地图')
  assert.equal(view().nodes.length, 0)
  const snapGift = structuredClone(view().gift!)
  assert.equal(snapGift.offers.length, 4, '直攀 4 牌书四槽赠礼应全部合法出现')
  assert.equal(snapGift.floor1Preview.length, 3, '选礼界面须内嵌首层三域预览防盲盒')
  assert.equal(snapGift.bookPreview.book.length, 4)
  assert.equal(snapGift.bookPreview.used, 5)
  assert.equal(snapGift.bookPreview.shield, 22)
  assert(
    !['聚能核', '回溯印'].includes(snapGift.offers.find((o) => o.id === 'handle_scroll')!.handleCard!.baseName),
    '直攀无【式】时槽 1 必须过滤掉聚能核/回溯印',
  )

  // Return to title & continue + cold reload -> anti-reroll
  act('title')
  const titleWithSave = expeditionScreen(view())
  assert(!titleWithSave.includes('第 1 层') && !titleWithSave.includes('第 2 层'), '有存档时扉页同样不可出现误导性层号')
  act('continue')
  assert.equal(view().phase, 'gift')
  assert.deepEqual(view().gift!.offers.map((o) => o.summary), snapGift.offers.map((o) => o.summary))
  assert.deepEqual(view().gift!.floor1Preview.map((r) => r.theme), snapGift.floor1Preview.map((r) => r.theme))
  const reloadedGift = await import('../src/game/api.ts?p2-gift-reload')
  reloadedGift.act('continue')
  assert.equal(reloadedGift.view().phase, 'gift')
  assert.deepEqual(reloadedGift.view().gift!.floor1Preview.map((r) => r.theme), snapGift.floor1Preview.map((r) => r.theme))

  // Graduation × 3 L7 reward branches all land in Gift -> Realm -> Map with zero path:*
  for (const pick of [0, 1, 2]) {
    resetToTitle()
    location.search = '?seed=' + (300 + pick)
    trainingRun(pick)
    assert.equal(view().phase, 'map')
    assert.equal(view().regions.length, 1, '第 1 层星图仅揭示第 1 层，隐藏未揭示的第 2/3 层')
    assert.deepEqual(view().choices.filter((c) => c.id.startsWith('path:')), [])
  }
  resetToTitle()
}

// 4. Slot 1 · 批注句柄卷轴: zero-benefit filter, preview without mutation, cancel uid conservation, confirm & keep
{
  const directPool = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球', '寒冰锥', '魔力护盾'].map((n, i) => card(n, 'h' + i))
  assert.deepEqual(validHandleHosts(directPool, '聚能核', 6), [], '直攀聚能核可用主体必须为 0')
  assert.deepEqual(validHandleHosts(directPool, '回溯印', 6), [], '直攀回溯印可用主体必须为 0')
  const pierceHosts = validHandleHosts(directPool, '穿魂咒', 6).map((c) => c.name)
  assert(!pierceHosts.includes('斥力壁垒') && !pierceHosts.includes('魔力护盾'), '穿魂咒必须过滤纯防牌')
  assert(pierceHosts.includes('火焰箭') && pierceHosts.includes('火球'))
  const aoeHosts = validHandleHosts(directPool, '扩域环', 6).map((c) => c.name)
  assert(!aoeHosts.includes('斥力壁垒') && !aoeHosts.includes('魔力护盾'), '扩域环必须过滤纯防牌')

  // Interactive preview -> cancel -> confirm
  const hSeed1 = startSeedWithGift('handle_scroll', 404)
  const rawBefore = localStorage.getItem(SAVE_KEY)!
  const uidsBefore = JSON.parse(rawBefore).cards.map((c: { uid: string }) => c.uid)
  act('gift:pick:handle_scroll')
  assert.equal(view().phase, 'gift')
  const hPend = view().gift?.pending
  assert(hPend?.kind === 'handle_scroll' && hPend.preview?.valid, '点选槽 1 后须进入预览态而非静默改书')
  assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.map((c: { uid: string }) => c.uid), uidsBefore, '预览未确认前零改原书')
  const hosts = hPend.hosts
  if (hosts.length > 1) {
    act('gift:handle-base:' + hosts[1].uid)
    const p2 = view().gift!.pending!
    assert(p2.kind === 'handle_scroll' && p2.selectedBaseUid === hosts[1].uid)
  }
  act('gift:cancel')
  assert.equal(view().gift?.pending, undefined)
  assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.map((c: { uid: string }) => c.uid), uidsBefore, '取消返回须严格 uid 守恒')

  // Confirm fusion -> advances to realm, base uid conserved, handle applied
  act('gift:pick:handle_scroll')
  const hPend2 = view().gift!.pending!
  assert(hPend2.kind === 'handle_scroll')
  const targetUid = hPend2.selectedBaseUid!
  const handleName = hPend2.handleCard.baseName
  act('gift:handle-confirm')
  assert.equal(view().phase, 'realm')
  // Idempotent duplicate click rejected
  const afterConfirmRaw = localStorage.getItem(SAVE_KEY)
  act('gift:handle-confirm')
  act('gift:pick:borrow_page')
  assert.equal(localStorage.getItem(SAVE_KEY), afterConfirmRaw, '赠礼提交幂等，重复点击无效')
  const savedAfter = JSON.parse(afterConfirmRaw!)
  const fusedCard = savedAfter.cards.find((c: { uid: string }) => c.uid === targetUid)
  assert(fusedCard && fusedCard.handles.includes(handle[handleName]), '确认融合后原主体 uid 守恒且已附着目标句柄')
  assert.equal(savedAfter.cards.length, uidsBefore.length, '句柄牌消耗后总牌数守恒')

  // Keep handle scroll without fusing -> enters collection, existing book untouched
  startSeedWithGift('handle_scroll', hSeed1 + 1)
  const bookBeforeKeep = JSON.parse(localStorage.getItem(SAVE_KEY)!).book
  act('gift:pick:handle_scroll')
  const keepPend = view().gift!.pending!
  assert(keepPend.kind === 'handle_scroll')
  const keptName = keepPend.handleCard.baseName
  act('gift:handle-keep')
  assert.equal(view().phase, 'realm')
  const savedKeep = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.deepEqual(savedKeep.book, bookBeforeKeep, '仅收卷入藏不可改动原书')
  assert(savedKeep.cards.some((c: { name: string; uid: string }) => c.name === keptName && !savedKeep.book.includes(c.uid)))
  resetToTitle()
}

// 5. Slot 2 · 借一页: 1-card filter, ①②③→①②④ swap, forecast==settlement, next-round ④⑤① step, undo cancel, resolve consume, special-page lock
{
  // 1-card book has no outside page -> borrow_page filtered out at roll time
  const oneCard = card('火焰箭', 'solo')
  const filteredGift = rollGiftState({ seed: 99, cards: [oneCard], book: ['solo'], stats })
  assert(!filteredGift.offers.includes('borrow_page'), '全书无可换页时必须过滤掉借一页')

  // 5-card book ①②③④⑤
  const five = ['火焰箭', '斥力壁垒', '烈焰封锁', '火球', '寒冰锥'].map((n, i) => card(n, 'b' + (i + 1)))
  const b = startBattle(five, stats, 10, [enemy('木桩', 'golem', 80, [[attack('轻击', 5)]])], 1, '')
  b.borrowLimit = 1
  assert.deepEqual(hand(b).map((c) => c.uid), ['b1', 'b2', 'b3'])
  assert(toggleBorrowPage(b), '排牌前允许借一页')
  assert.deepEqual(hand(b).map((c) => c.uid), ['b1', 'b2', 'b4'], '①②③ 须临时互换为 ①②④，本轮暂失 ③')
  assert.equal(b.borrowUsed, undefined, '未施放前不可消耗本战次数')

  // Queue b4 -> borrow locked while queue non-empty -> undo to empty -> cancel restores ①②③ without consuming charge
  assert(enqueue(b, 'b4'))
  assert.equal(borrowSwapInfo(b)!.available, false, '排牌后不可直接切换借页')
  assert.equal(toggleBorrowPage(b), false)
  undo(b)
  assert.equal(borrowSwapInfo(b)!.available, true, '撤回至空队列后允许取消反悔')
  assert(toggleBorrowPage(b))
  assert.deepEqual(hand(b).map((c) => c.uid), ['b1', 'b2', 'b3'])
  assert.equal(b.borrowUsed, undefined, '取消反悔后本战次数保持未消耗')

  // Borrow again, verify forecast == settlement, resolve consumes charge, nextRound lands strictly on ④⑤①!
  assert(toggleBorrowPage(b))
  assert(enqueue(b, 'b4'))
  const forecast = structuredClone(b)
  resolve(forecast)
  nextRound(forecast)
  resolve(b)
  nextRound(b)
  assert.equal(b.enemies[0].hp, forecast.enemies[0].hp, '借一页逐拍预报须与实际结算 100% 一致')
  assert.equal(b.shield, forecast.shield)
  assert.equal(b.borrowUsed, true, '点击施放结算后消耗本战借一页次数')
  assert.equal(b.borrowActive, undefined)
  assert.equal(b.pointer, 3, '下窗步长须保持原步长（pointer 0 → 3）')
  assert.deepEqual(hand(b).map((c) => c.uid), ['b4', 'b5', 'b1'], '下一窗必须严格为 ④⑤①')
  assert.equal(toggleBorrowPage(b), false, '本战已消耗后不可二次借页')

  // Special-page locks: anchored / sleeping / dissolved / frozen pages forbidden (both out and in)
  for (const kind of ['anchor', 'sleep', 'dissolve', 'frozen'] as const) {
    for (const target of ['b3', 'b4'] as const) {
      const sb = startBattle(five, stats, 10, [enemy('木桩', 'golem', 80, [[attack('轻击', 5)]])], 1, '')
      sb.borrowLimit = 1
      if (kind === 'anchor') sb.anchors.push(target)
      if (kind === 'sleep') sb.mods['sleep' + target] = 1
      if (kind === 'dissolve') sb.mods['dissolve' + target] = 1
      if (kind === 'frozen') sb.mods['frozenPage' + target] = 1
      assert.equal(borrowSwapInfo(sb)!.available, false, `禁借 ${kind} 页（${target}）`)
      assert.equal(toggleBorrowPage(sb), false)
    }
  }
}

// 6. Slot 3 · 严苛考题: zero conflict with detour across 100 seeds, extra intent injected, independent claim:exam without take:[0-3] overflow
{
  for (let seed = 1; seed <= 100; seed++) {
    const plan = makeRunPlan(seed)
    const detourCand = plan.offers[0].find((o) => o.detour)!
    const fl = buildFloorFromCandidate(detourCand, 1, {
      prize: '穿魂咒',
      extraIntentName: '考官追问',
      extraIntentDamage: 7,
    })
    assert(fl.detour && fl.exam, `seed=${seed} 借道与考题须同时落在第 1 层`)
    assert.notEqual(fl.exam.nodeId, fl.detour.nodeId, `seed=${seed} 严苛考题与借道严禁叠在同一节点`)
  }

  // Real run: pick harsh_exam -> pick detour candidate -> verify both tags distinct -> enter exam elite -> extra intent present -> win -> independent claim:exam + regular take:0
  startSeedWithGift('harsh_exam', 512)
  const examPrize = view().gift!.offers.find((o) => o.id === 'harsh_exam')!.examPrize!
  act('gift:pick:harsh_exam')
  const detourIdx = view().realmOffers!.findIndex((o) => o.detour)
  act('realm:' + detourIdx)
  const examNode = view().nodes.find((n) => n.tag === 'exam')!
  const detourNode = view().nodes.find((n) => n.tag === 'detour')!
  assert(examNode && detourNode && examNode.id !== detourNode.id, '星图须同时清晰标注不重叠的考题精英与借道精英')
  assert(examNode.detail!.includes('考官追问') && examNode.detail!.includes(examPrize), '守题精英节点详情须事前公示额外意图与必掉句柄')

  // Jump directly to exam node via saved state at its predecessor so we test live enterNode + finishBattle + claim:exam
  const examRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const examSiteId = examNode.id.slice(5)
  const pred = examRaw.floors[0].sites.find((s: { links: string[] }) => s.links.includes(examSiteId))!
  examRaw.floors[0].at = pred.id
  examRaw.floors[0].visited.push(pred.id)
  examRaw.node = pred.id
  localStorage.setItem(SAVE_KEY, JSON.stringify(examRaw))
  const examMod = await import('../src/game/api.ts?p2-exam-run')
  examMod.act('continue')
  examMod.act('node:' + examSiteId)
  assert.equal(examMod.view().phase, 'battle')
  assert(
    examMod.view().battle!.enemies[0].intents.some((i) => i.name === '考官追问'),
    '进入守题精英首轮须注入公示的额外意图考官追问',
  )
  // P1-1 regression: verify 考官追问 strictly appears ONLY in Round 1 and NEVER repeats in Rounds 2..5 (incl. seed=54)
  {
    const r54 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    r54.hp = 999
    r54.battle.hp = 999
    r54.battle.shield = 999
    r54.battle.stats.shield = 999
    localStorage.setItem(SAVE_KEY, JSON.stringify(r54))
    const exam5Mod = await import('../src/game/api.ts?p2-exam-5rounds')
    exam5Mod.act('continue')
    assert(
      exam5Mod.view().battle!.enemies[0].intents.some((i) => i.name === '考官追问'),
      '第 1 回合须有考官追问',
    )
    for (let round = 2; round <= 5; round++) {
      exam5Mod.act('resolve')
      assert.equal(exam5Mod.view().phase, 'battle')
      assert.equal(exam5Mod.view().battle!.round, round)
      const names = exam5Mod.view().battle!.enemies[0].intents.map((i) => i.name)
      assert(
        !names.includes('考官追问'),
        `守题精英第 ${round} 回合绝不可重复循环出现考官追问: ${JSON.stringify(names)}`,
      )
    }
    // Also explicitly verify another distinct seed rolling harsh_exam across R1..R5
    startSeedWithGift('harsh_exam', 54)
    act('gift:pick:harsh_exam')
    act('realm:0')
    const ex54Node = view().nodes.find((n) => n.tag === 'exam')!
    const raw54 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    const ex54Id = ex54Node.id.slice(5)
    const pred54 = raw54.floors[0].sites.find((s: { links: string[] }) => s.links.includes(ex54Id))!
    raw54.floors[0].at = pred54.id
    raw54.floors[0].visited.push(pred54.id)
    raw54.node = pred54.id
    raw54.hp = 999
    raw54.stats.shield = 999
    localStorage.setItem(SAVE_KEY, JSON.stringify(raw54))
    const mod54 = await import('../src/game/api.ts?p2-exam-seed54')
    mod54.act('continue')
    mod54.act('node:' + ex54Id)
    assert(mod54.view().battle!.enemies[0].intents.some((i) => i.name === '考官追问'), 'seed=54 R1 须有考官追问')
    for (let round = 2; round <= 5; round++) {
      mod54.act('resolve')
      assert(
        !mod54.view().battle!.enemies[0].intents.some((i) => i.name === '考官追问'),
        `seed=54 R${round} 不可重复出现考官追问`,
      )
    }
    // Restore original seed=512 exam battle save for win/claim checks below
    localStorage.setItem(SAVE_KEY, JSON.stringify(r54))
  }
  // Finish exam battle cleanly (set enemy HP=1, clear intents/mirror/block so bolt finishes all enemies)
  const midRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  for (const e of midRaw.battle.enemies) {
    e.hp = 1
    e.block = 0
    e.status = {}
    e.intents = []
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(midRaw))
  const examWinMod = await import('../src/game/api.ts?p2-exam-win')
  examWinMod.act('continue')
  for (const e of examWinMod.view().battle!.enemies) {
    if (!e.defeated) {
      examWinMod.act('target:' + e.index)
      examWinMod.act(examWinMod.view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
    }
  }
  examWinMod.act('resolve')
  assert.equal(examWinMod.view().phase, 'reward')
  assert(examWinMod.view().examReward?.actionId === 'claim:exam', '胜后须展示独立考题领取位')
  assert(examWinMod.view().choices.filter((c) => c.id.startsWith('take:')).length <= 4, '常规掉落不超过 4 项，绝无 take:4 越界')
  const countBeforeClaim = JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.length
  examWinMod.act('claim:exam')
  assert.equal(examWinMod.view().phase, 'reward', '领取独立考题奖励后仍留在拾遗页领取常规掉落')
  assert.equal(examWinMod.view().examReward, undefined)
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.length, countBeforeClaim + 1)
  // Duplicate claim is no-op
  examWinMod.act('claim:exam')
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.length, countBeforeClaim + 1)
  // Now take regular reward too
  examWinMod.act('take:0')
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.length, countBeforeClaim + 2)
  resetToTitle()
}

// 7. Slot 4 · 退稿红章: positive-shield-break resets streak (mid-battle regain does NOT wash), selfCost excluded, 3-win redemption (refine + copy) idempotent
{
  // Unit-level incoming() shield-break detection
  const b1 = { hp: 10, block: 0, shield: 10, shieldBroken: false }
  incoming(b1, 10, false, true) // selfCost = true -> NOT a shield break!
  assert.equal(b1.shield, 0)
  assert.equal(b1.shieldBroken, false, '主动自耗盾不算破盾')

  const b2 = { hp: 10, block: 0, shield: 10, shieldBroken: false }
  incoming(b2, 10) // positive shield drops to 0 -> broken!
  assert.equal(b2.shieldBroken, true)
  b2.shield += 8 // mid-battle regain does NOT wash shieldBroken!
  assert.equal(b2.shieldBroken, true, '战内回盾不可洗掉破盾记录')

  // Live run with rejection_seal
  startSeedWithGift('rejection_seal', 616)
  act('gift:pick:rejection_seal')
  act('realm:0')
  assert.equal(view().activeGift?.status, '无破盾连胜 0 / 3')

  const sealLoaders = [
    [() => import('../src/game/api.ts?p2-seal-0a'), () => import('../src/game/api.ts?p2-seal-0b')],
    [() => import('../src/game/api.ts?p2-seal-1a'), () => import('../src/game/api.ts?p2-seal-1b')],
    [() => import('../src/game/api.ts?p2-seal-2a'), () => import('../src/game/api.ts?p2-seal-2b')],
    [() => import('../src/game/api.ts?p2-seal-3a'), () => import('../src/game/api.ts?p2-seal-3b')],
    [() => import('../src/game/api.ts?p2-seal-4a'), () => import('../src/game/api.ts?p2-seal-4b')],
  ] as const
  let sealStep = 0
  // Simulate 1 clean win -> 1/3, then 1 shield-broken win (with mid-battle shield regained!) -> reset 0/3, then 3 clean wins -> 3/3 ready -> redeem!
  const runSealBattle = async (broken: boolean) => {
    const [loadEnter, loadWin] = sealLoaders[sealStep++]
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    const floor = raw.floors[0]
    const openSite = floor.sites.find((s: { kind: string; y: number }) => s.kind === 'battle' && s.y === 0)!
    floor.at = ''
    floor.visited = []
    raw.node = ''
    raw.phase = 'map'
    localStorage.setItem(SAVE_KEY, JSON.stringify(raw))
    const m = await loadEnter()
    m.act('continue')
    m.act('node:' + openSite.id)
    const bRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    for (const e of bRaw.battle.enemies) {
      e.hp = 1
      e.block = 0
      e.status = {}
      e.intents = []
    }
    if (broken) {
      bRaw.battle.shieldBroken = true
      bRaw.battle.shield = 12 // regained shield mid-battle must NOT wash shieldBroken
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(bRaw))
    const m2 = await loadWin()
    m2.act('continue')
    for (const e of m2.view().battle!.enemies) {
      if (!e.defeated) {
        m2.act('target:' + e.index)
        m2.act(m2.view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
      }
    }
    m2.act('resolve')
    assert.equal(m2.view().phase, 'reward')
    return m2
  }

  let m = await runSealBattle(false)
  assert.equal(m.view().activeGift?.status, '无破盾连胜 1 / 3')
  m.act('skip')
  m.act('map')

  m = await runSealBattle(true)
  assert.equal(m.view().activeGift?.status, '无破盾连胜 0 / 3', '战内曾正盾归零（即使后续回盾）须重置为 0/3')
  m.act('skip')
  m.act('map')

  for (const idx of [1, 2, 3]) {
    m = await runSealBattle(false)
    if (idx < 3) {
      assert.equal(m.view().activeGift?.status, `无破盾连胜 ${idx} / 3`)
      m.act('skip')
      m.act('map')
    }
  }
  assert.equal(m.view().activeGift?.ready, true, '连续 3 场无破盾胜后须达成兑现')
  const redeem = m.view().sealRedeem!
  assert(redeem && redeem.items.length >= 1)
  const targetBolt = redeem.items.find((it) => it.card.baseName === '火焰箭')!
  const uidBefore = targetBolt.uid
  m.act(targetBolt.refineActionId)
  assert.equal(m.view().sealRedeem, undefined, '退稿红章一次性兑现后不可重复兑现')
  const afterSeal = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const refined = afterSeal.cards.find((c: { uid: string }) => c.uid === uidBefore)
  assert(refined && refined.k === 1, '免费精炼须保留原 uid 且 k+1')
  // Duplicate redeem attempt is no-op
  const rawAfterRedeem = localStorage.getItem(SAVE_KEY)
  m.act(targetBolt.copyActionId)
  assert.equal(localStorage.getItem(SAVE_KEY), rawAfterRedeem)

  // P2-2a: single-card book overflow sets refineDisabled in buildSealRedeemView (no dead button!)
  {
    const soloBolt = card('火焰箭', 'solo_b')
    const readyGift = {
      offers: ['handle_scroll', 'borrow_page', 'harsh_exam', 'rejection_seal'] as const,
      chosen: 'rejection_seal' as const,
      handleCardName: '穿魂咒',
      examPrize: '穿魂咒',
      seal: { streak: 3, ready: true, redeemed: false },
    }
    const soloView = buildSealRedeemView([soloBolt], [soloBolt.uid], 1, {
      ...readyGift,
      offers: [...readyGift.offers],
    })!
    assert(soloView.items[0].refineDisabled, '单牌书精炼超容须设置 refineDisabled 置灰，避免死按钮')
    const okView = buildSealRedeemView([soloBolt], [soloBolt.uid], 2, {
      ...readyGift,
      offers: [...readyGift.offers],
    })!
    assert.equal(okView.items[0].refineDisabled, undefined, '书容足够时精炼按钮应可用')
  }

  // P2-2b: rejection_seal redemption directly in phase === 'realm' (e.g. Floor 1 Boss completed 3/3 -> Floor 2 realm pick)
  {
    const realmSealRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    realmSealRaw.phase = 'realm'
    realmSealRaw.level = 2
    realmSealRaw.gift.seal = { streak: 3, ready: true, redeemed: false }
    localStorage.setItem(SAVE_KEY, JSON.stringify(realmSealRaw))
    const mRealm = await import('../src/game/api.ts?p2-seal-realm')
    mRealm.act('continue')
    assert.equal(mRealm.view().phase, 'realm')
    assert(mRealm.view().sealRedeem && mRealm.view().sealRedeem!.items.length >= 1, 'realm 阶段须展示退稿红章兑现面板')
    const realmHtml = expeditionScreen(mRealm.view())
    assert(realmHtml.includes('seal:refine:'), 'realmScreen UI 须渲染退稿红章免费精炼按钮')
    const item = mRealm.view().sealRedeem!.items[0]
    mRealm.act(item.refineActionId)
    assert.equal(mRealm.view().phase, 'realm', 'realm 阶段兑现红章后仍停留在选域页')
    assert.equal(mRealm.view().sealRedeem, undefined, '兑现完成后红章面板消失')
  }
  resetToTitle()
}

// 8. Map Detour elite replacement + Continuous 3-floor 3-choose-1 progression + Legacy v1 save seamless load
{
  location.search = '?seed=777'
  act('expedition')
  act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
  const dIdx = view().realmOffers!.findIndex((o) => o.detour)
  const dMat0 = view().realmOffers![dIdx].detour!.materials[0]
  act('realm:' + dIdx)
  const dNode = view().nodes.find((n) => n.tag === 'detour')!
  assert(dNode, '选中含借道挑战位面后星图须标出借道精英')

  // Win detour elite -> detour:0 replaces regular drop cleanly
  const rawD = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const dSiteId = dNode.id.slice(5)
  const predD = rawD.floors[0].sites.find((s: { links: string[] }) => s.links.includes(dSiteId))!
  rawD.floors[0].at = predD.id
  rawD.floors[0].visited.push(predD.id)
  rawD.node = predD.id
  localStorage.setItem(SAVE_KEY, JSON.stringify(rawD))
  const dMod = await import('../src/game/api.ts?p2-detour-enter')
  dMod.act('continue')
  dMod.act('node:' + dSiteId)
  const dBattleRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  for (const e of dBattleRaw.battle.enemies) {
    e.hp = 1
    e.block = 0
    e.status = {}
    e.intents = []
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(dBattleRaw))
  const dWinMod = await import('../src/game/api.ts?p2-detour-win')
  dWinMod.act('continue')
  for (const e of dWinMod.view().battle!.enemies) {
    if (!e.defeated) {
      dWinMod.act('target:' + e.index)
      dWinMod.act(dWinMod.view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
    }
  }
  dWinMod.act('resolve')
  assert.equal(dWinMod.view().phase, 'reward')
  assert.equal(dWinMod.view().detourOffer?.choices[0].label, dMat0)
  dWinMod.act('detour:0')
  assert.equal(dWinMod.view().phase, 'study')
  const afterDetour = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert(afterDetour.cards.some((c: { name: string }) => c.name === dMat0), '借道置换须获得事前预告的异域材料')
  dWinMod.act('map')

  // Continuous 3-floor progression: beat Boss L1 -> L2 realm pick (disjoint group!) -> Boss L2 -> L3 realm pick -> Boss L3 -> win!
  const bossLoaders = [
    [() => import('../src/game/api.ts?p2-boss-f1'), () => import('../src/game/api.ts?p2-boss-win-f1')],
    [() => import('../src/game/api.ts?p2-boss-f2'), () => import('../src/game/api.ts?p2-boss-win-f2')],
    [() => import('../src/game/api.ts?p2-boss-f3'), () => import('../src/game/api.ts?p2-boss-win-f3')],
  ] as const
  const chosenThemes: number[] = [JSON.parse(localStorage.getItem(SAVE_KEY)!).floors[0].theme]
  for (const fl of [1, 2, 3]) {
    const [loadBossEnter, loadBossWin] = bossLoaders[fl - 1]
    const rBoss = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    const floor = rBoss.floors[fl - 1]
    const bossSite = floor.sites.find((s: { kind: string }) => s.kind === 'boss')!
    const predB = floor.sites.find((s: { links: string[] }) => s.links.includes(bossSite.id))!
    floor.at = predB.id
    floor.visited.push(predB.id)
    rBoss.node = predB.id
    rBoss.phase = 'map'
    localStorage.setItem(SAVE_KEY, JSON.stringify(rBoss))
    const bm = await loadBossEnter()
    bm.act('continue')
    bm.act('node:' + bossSite.id)
    const bFight = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    for (const e of bFight.battle.enemies) {
      e.hp = 1
      e.block = 0
      e.status = {}
      e.intents = []
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(bFight))
    const bw = await loadBossWin()
    bw.act('continue')
    for (const e of bw.view().battle!.enemies) {
      if (!e.defeated) {
        bw.act('target:' + e.index)
        bw.act(bw.view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
      }
    }
    bw.act('resolve')
    assert.equal(bw.view().phase, 'reward')
    bw.act('skip')
    if (fl < 3) {
      assert.equal(bw.view().phase, 'realm', `通关第 ${fl} 层须进入第 ${fl + 1} 层三选一位面`)
      assert.equal(bw.view().level, fl + 1)
      assert.equal(bw.view().regions.length, fl, '未选下一层前仅展示已揭示层')
      const nextOffers = bw.view().realmOffers!
      assert.equal(nextOffers.length, 3)
      for (const o of nextOffers) {
        assert(!chosenThemes.includes(o.theme), '落选与已走位面不可重复出现于后续层')
      }
      // Can enter Study from Realm screen and return to Realm screen
      bw.act('study')
      assert.equal(bw.view().phase, 'study')
      bw.act('map')
      assert.equal(bw.view().phase, 'realm')
      bw.act('realm:1')
      assert.equal(bw.view().phase, 'map')
      chosenThemes.push(nextOffers[1].theme)
      assert.equal(bw.view().regions.length, fl + 1)
    } else {
      assert.equal(bw.view().phase, 'win', '通关第 3 层层主须胜利')
    }
  }

  // Legacy v1 save (pre-generated 3 floors, no plan/gift) loads directly to map without forcing gift/realm
  location.search = '?seed=888'
  resetToTitle()
  act('expedition')
  const legacyV1 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  delete legacyV1.plan
  delete legacyV1.gift
  delete legacyV1.origin
  legacyV1.floors = makeAtlas(888, biomes)
  legacyV1.phase = 'map'
  localStorage.setItem(SAVE_KEY, JSON.stringify(legacyV1))
  const v1Mod = await import('../src/game/api.ts?p2-legacy-v1-compat')
  v1Mod.act('continue')
  assert.equal(v1Mod.view().phase, 'map', '旧 v1 存档须沿用已生成 3 层图，绝不强塞新选礼或选域')
  assert.equal(v1Mod.view().regions.length, 3)
  assert.equal(v1Mod.view().gift, undefined)
  resetToTitle()
}

// =========================================================================
// Phase 2B: Full 12-item Mentor's Gift pool (4 slots × 3 options) & Old Star Chart
// =========================================================================

// 9. All 12 gifts natural reachability across seeds (Direct + Graduated) & strict 1-per-slot invariant
{
  const directCards = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球', '寒冰锥', '魔力护盾'].map((n, i) => card(n, 'p' + i))
  const directBook = directCards.slice(0, 4).map((c) => c.uid)
  const gradCards = ['火焰箭', '热冲击', '法术反制', '燃烬仪式', '霜雾护壁', '引火种'].map((n, i) => card(n, 'g' + i))
  const gradBook = gradCards.slice(0, 5).map((c) => c.uid)

  const seenDirect = new Set<GiftId>()
  const seenGrad = new Set<GiftId>()
  for (let seed = 1; seed <= 180; seed++) {
    const gd = rollGiftState({ seed, cards: directCards, book: directBook, stats })
    assert.equal(gd.offers.length, 4)
    for (let s = 1; s <= 4; s++) {
      assert(GIFT_SLOTS[s as 1 | 2 | 3 | 4].includes(gd.offers[s - 1]), `seed=${seed} 槽 ${s} 须落在合法池内`)
      seenDirect.add(gd.offers[s - 1])
    }
    const gg = rollGiftState({ seed, cards: gradCards, book: gradBook, stats: { ...stats, shield: 20 } })
    assert.equal(gg.offers.length, 4)
    for (const id of gg.offers) seenGrad.add(id)
    // Graduated book already owns 热冲击 -> dual_manuscript MUST NEVER pick 热冲击!
    if (gg.dualPair) {
      assert.notEqual(gg.dualPair.product, '热冲击', `seed=${seed} 毕业书已持热冲击，双系手稿严禁再抽热冲击胚子`)
      const res = fusion(card(gg.dualPair.base, 'db'), card(gg.dualPair.material, 'dm'))
      assert(typeof res !== 'string' && res.name === gg.dualPair.product, '双系手稿两胚子须经真实 fusion() 可合目标成品')
    }
  }
  const all12 = Object.values(GIFT_SLOTS).flat()
  assert.equal(all12.length, 12)
  for (const id of all12) {
    assert(seenDirect.has(id), `直攀 180 种子内 12 项赠礼均须自然可达，缺失: ${id}`)
    assert(seenGrad.has(id), `毕业 180 种子内 12 项赠礼均须自然可达，缺失: ${id}`)
  }
}

// 10. Slot 1 · ② 双系实验手稿: real fusion() creation ingredients -> collection only, zero book change, zero extra fusion
{
  startSeedWithGift('dual_manuscript', 1)
  const rawBefore = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const pair = rawBefore.gift.dualPair!
  const res = fusion(card(pair.base, 'x1'), card(pair.material, 'x2'))
  assert(typeof res !== 'string' && defs[res.name]?.pool === 'creation' && res.name === pair.product)
  act('gift:pick:dual_manuscript')
  assert.equal(view().phase, 'realm')
  const rawAfter = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.deepEqual(rawAfter.book, rawBefore.book, '双系实验手稿仅入藏卷，不可改动原书')
  assert.equal(rawAfter.cards.length, rawBefore.cards.length + 2)
  assert(rawAfter.cards.slice(-2).some((c: { name: string }) => c.name === pair.base))
  assert(rawAfter.cards.slice(-2).some((c: { name: string }) => c.name === pair.material))
  resetToTitle()
}

// 11. Slot 1 · ③ 元素专精契: preview zero mutation, keep vs equip, uid conservation, overflow guard, first-2-windows preview
{
  const s1 = startSeedWithGift('element_oath', 1)
  const beforeRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const beforeUids = beforeRaw.cards.map((c: { uid: string }) => c.uid)
  act('gift:pick:element_oath')
  const pend = view().gift?.pending
  assert(pend?.kind === 'element_oath', '点击元素专精契须先进入预览面板')
  assert.equal(pend.beforeWindows.length, 2)
  assert.equal(pend.afterWindows.length, 2)
  assert.deepEqual(
    JSON.parse(localStorage.getItem(SAVE_KEY)!).cards.map((c: { uid: string }) => c.uid),
    beforeUids,
    '元素专精契未确认前绝不改原书',
  )
  // Default keep to collection
  act('gift:oath-keep')
  assert.equal(view().phase, 'realm')
  const keepRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.deepEqual(keepRaw.book, beforeRaw.book, '默认入藏不可改动原书')
  assert.equal(keepRaw.cards.length, beforeRaw.cards.length + 2)

  // Replace/equip into first window with uid conservation & overflow guard
  startSeedWithGift('element_oath', s1 + 1)
  const raw2 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const origUids2 = new Set<string>(raw2.cards.map((c: { uid: string }) => c.uid))
  // Tighten memory to 6 so keeping all 4 cards + ritual + cantrip overflows unless toggled!
  raw2.stats.memory = 6
  localStorage.setItem(SAVE_KEY, JSON.stringify(raw2))
  const mOath = await import('../src/game/api.ts?p2b-oath-over')
  mOath.act('continue')
  mOath.act('gift:pick:element_oath')
  const po1 = mOath.view().gift!.pending!
  assert(po1.kind === 'element_oath' && po1.canConfirm, '自动推荐移出旧页后须满足书容限制')
  // Untoggle all replaceUids to force overflow -> confirm MUST be blocked!
  for (const uid of [...po1.replaceUids]) mOath.act('gift:oath-toggle:' + uid)
  const poOver = mOath.view().gift!.pending!
  assert(poOver.kind === 'element_oath' && poOver.willOverflow && !poOver.canConfirm, '超容时必须禁点确认换装')
  mOath.act('gift:oath-confirm')
  assert.equal(mOath.view().phase, 'gift', '超容状态下点击确认必须被拒绝')
  // Re-toggle enough pages to fit -> confirm succeeds with uid conservation!
  for (const uid of po1.replaceUids) mOath.act('gift:oath-toggle:' + uid)
  mOath.act('gift:oath-confirm')
  assert.equal(mOath.view().phase, 'realm')
  const eqRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const eqUids = new Set<string>(eqRaw.cards.map((c: { uid: string }) => c.uid))
  for (const u of origUids2) assert(eqUids.has(u), `元素专精契换装须严格 uid 守恒，缺失 ${u}`)
  assert.equal(eqRaw.cards.find((c: { uid: string }) => c.uid === eqRaw.book[0])?.name, po1.ritual.baseName)
  assert.equal(eqRaw.cards.find((c: { uid: string }) => c.uid === eqRaw.book[1])?.name, po1.cantrip.baseName)
  resetToTitle()
}

// 12. Slot 2 · ② 界页拓本: 2 run charges (never auto-refills!), toggle cancel pre-queue, forecast == settlement, law replaced
{
  // Unit forecast === settlement parity test across battle
  const five = ['火焰箭', '斥力壁垒', '烈焰封锁', '火球', '寒冰锥'].map((n, i) => card(n, 'rb' + i))
  const rbBattle = startBattle(five, stats, 10, [enemy('木桩', 'golem', 80, [[attack('重击', 10)]])], 1, '魔')
  rbBattle.rubbingElement = '力'
  rbBattle.rubbingCharges = 2
  rbBattle.rubbingMaxCharges = 2
  assert.equal(rubbingInfo(rbBattle)?.charges, 2)
  assert(toggleRealmRubbing(rbBattle), '排牌前可开启界页拓本')
  assert.equal(rubbingInfo(rbBattle)?.active, true)
  // Cancel before queueing consumes 0 charges
  assert(toggleRealmRubbing(rbBattle))
  assert.equal(rbBattle.rubbingCharges, 2)
  // Activate, queue card -> locked while queue non-empty -> forecast == settlement -> consumes 1 charge & changes rules!
  assert(toggleRealmRubbing(rbBattle))
  assert(enqueue(rbBattle, 'rb0'))
  assert(rubbingInfo(rbBattle)?.disabled, '排牌后须禁止直接取消拓本')
  const fSim = structuredClone(rbBattle)
  resolve(fSim)
  resolve(rbBattle)
  assert.equal(rbBattle.shield, fSim.shield, '界页拓本预报护盾须与实算 100% 一致')
  assert.equal(rbBattle.block, fSim.block)
  assert.equal(rbBattle.enemies[0].hp, fSim.enemies[0].hp)
  assert.equal(rbBattle.rules, '力', '触发界页拓本后本战法则须替换为外域法则')
  assert.equal(rbBattle.rubbingCharges, 1, '触发一次消耗 1 次拓本')
  assert.equal(rbBattle.rubbingUsed, true)
  assert.equal(toggleRealmRubbing(rbBattle), false, '每战限 1 次')

  // Live run persistence: 2 -> 1 -> 0 across 3 battles, NEVER auto-refills!
  startSeedWithGift('realm_rubbing', 1)
  act('gift:pick:realm_rubbing')
  act('realm:0')
  const rbLoaders = [
    () => import('../src/game/api.ts?p2b-rb-1'),
    () => import('../src/game/api.ts?p2b-rb-2'),
    () => import('../src/game/api.ts?p2b-rb-3'),
  ] as const
  for (let runIdx = 0; runIdx < 3; runIdx++) {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
    const fl = raw.floors[0]
    const openSite = fl.sites.find((s: { kind: string; y: number }) => s.kind === 'battle' && s.y === 0)!
    fl.at = ''
    fl.visited = []
    raw.node = ''
    raw.phase = 'map'
    localStorage.setItem(SAVE_KEY, JSON.stringify(raw))
    const mod = await rbLoaders[runIdx]()
    mod.act('continue')
    mod.act('node:' + openSite.id)
    const info = mod.view().battle!.rubbing!
    if (runIdx < 2) {
      assert.equal(info.charges, 2 - runIdx)
      mod.act('rubbing')
      assert.equal(mod.view().battle!.rubbing!.active, true)
      const fc = mod.view().battle!.forecastData
      mod.act('resolve')
      if (mod.view().phase === 'battle') {
        assert.equal(mod.view().hp, fc.hp, `拓本第 ${runIdx + 1} 次预报血量须一致`)
        assert.equal(mod.view().battle!.shield, fc.shield, `拓本第 ${runIdx + 1} 次预报魔盾须一致`)
        assert.equal(mod.view().battle!.rubbing!.charges, 1 - runIdx)
      }
      assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)!).gift.rubbing.charges, 1 - runIdx)
    } else {
      assert.equal(info.charges, 0, '第 3 场战斗拓本次数须保持 0，绝不可自动补满')
      assert(info.disabled)
      mod.act('rubbing')
      assert.equal(mod.view().battle!.rubbing!.active, false)
    }
  }
  resetToTitle()
}

// 13. Slot 2 · ③ 借阅夹: 3 distinct-element 术, borrow at Sanctuary, locked vs fusion (host+material) & unequip, overdue return/renew & anti-empty-book guard!
{
  startSeedWithGift('lending_folder', 1)
  const fRaw0 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const fCards: string[] = fRaw0.gift.folder.cards
  assert.equal(fCards.length, 3)
  assert.equal(new Set(fCards.map((n) => mainElement(defs[n]))).size, 3, '借阅夹 3 张【术】必须来自 3 个不同元素')
  assert(fCards.every((n) => defs[n].tier === '术'))
  act('gift:pick:lending_folder')
  act('realm:0')

  // Jump into Sanctuary #1
  const rawS1 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const camp1 = rawS1.floors[0].sites.find((s: { kind: string }) => s.kind === 'camp')!
  const pred1 = rawS1.floors[0].sites.find((s: { links: string[] }) => s.links.includes(camp1.id))!
  rawS1.floors[0].at = pred1.id
  rawS1.floors[0].visited.push(pred1.id)
  rawS1.node = pred1.id
  localStorage.setItem(SAVE_KEY, JSON.stringify(rawS1))
  const mS1 = await import('../src/game/api.ts?p2b-folder-s1')
  mS1.act('continue')
  mS1.act('node:' + camp1.id)
  assert.equal(mS1.view().phase, 'event')
  assert.equal(mS1.view().sanctuary?.lending?.options.length, 3, '首座魔力之地须展示 3 张可借【术】')
  mS1.act('folder:borrow:0')
  const borrowedUid = JSON.parse(localStorage.getItem(SAVE_KEY)!).gift.folder.borrowedUid!
  assert(borrowedUid, '借阅成功须记录 borrowedUid')
  assert.equal(mS1.view().sanctuary?.lending?.options.length, 0, '每座魔力之地最多借 1 张')
  // Cannot fuse borrowed card as host OR material!
  const afterB = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const bCard = afterB.cards.find((c: { uid: string }) => c.uid === borrowedUid)
  const firebolt = afterB.cards.find((c: { name: string }) => c.name === '火焰箭')
  assert.equal(bCard.borrowed, true)
  assert.equal(typeof fusion(bCard, firebolt), 'string', '借阅牌作为主体融合必须被拒绝')
  assert.equal(typeof fusion(firebolt, bCard), 'string', '借阅牌作为材料融合必须被拒绝')
  // Cannot unequip borrowed card in Study!
  mS1.act('sanctuary:study')
  mS1.act('book:remove:' + borrowedUid)
  assert(mS1.view().study!.book.some((c) => c.uid === borrowedUid), '借阅牌须留在书内占书容，不可移入收藏')
  mS1.act('map')
  mS1.act('sanctuary:leave')

  // Arrive at Sanctuary #2 -> overdue! Test anti-empty-book guard when sole card in book!
  const rawS2 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  rawS2.book = [borrowedUid] // strip to sole borrowed card in book
  rawS2.floors[0].at = pred1.id
  rawS2.floors[0].visited = [pred1.id]
  rawS2.node = pred1.id
  rawS2.phase = 'map'
  localStorage.setItem(SAVE_KEY, JSON.stringify(rawS2))
  const mS2 = await import('../src/game/api.ts?p2b-folder-s2')
  mS2.act('continue')
  mS2.act('node:' + camp1.id)
  assert.equal(mS2.view().sanctuary?.lending?.overdue, true, '抵达下座魔力之地须提示到期归还或续借')
  assert(mS2.view().sanctuary?.lending?.returnDisabled, '书内仅剩借阅牌时归还按钮须置灰防空书')
  mS2.act('folder:return')
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)!).book.length, 1, '单牌书强行调用 folder:return 必须被拒绝防空书')
  // Leaving while overdue is blocked
  mS2.act('sanctuary:leave')
  assert.equal(mS2.view().phase, 'event', '未处理到期借阅牌时不可直接离开魔力之地')
  // Add back another card in study -> now folder:return succeeds -> can borrow card #1!
  mS2.act('sanctuary:study')
  mS2.act('book:add:' + firebolt.uid)
  mS2.act('map')
  assert.equal(mS2.view().sanctuary?.lending?.returnDisabled, undefined)
  mS2.act('folder:return')
  assert.equal(mS2.view().sanctuary?.lending?.options.length, 3, '归还后可在本座魔力之地借新牌')
  mS2.act('folder:borrow:1')
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)!).gift.folder.borrowedName, fCards[1])
  resetToTitle()
}

// 14. Slot 3 · ② 血墨契约: shield -6, ZERO purity bonus, first manual 【咒】 quick, undo restores ready state, forecast == settlement
{
  startSeedWithGift('blood_ink', 1)
  const biBefore = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.equal(biBefore.stats.shield, 22)
  assert.equal(biBefore.stats.purity, 0)
  act('gift:pick:blood_ink')
  assert.equal(view().phase, 'realm')
  const biAfter = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.equal(biAfter.stats.shield, 16, '血墨契约须扣除 6 点基础魔盾（22 → 16）')
  assert.equal(biAfter.stats.purity, 0, '血墨契约严禁附送纯度')

  // Unit & live combat verification: first manual 【咒】 gets quick (0 enemy clash beat), undo restores, resolve consumes!
  const deck = [card('火焰箭', 'u1'), card('寒冰锥', 'u2'), card('斥力壁垒', 'u3'), card('火球', 'u4')]
  const bb = startBattle(deck, { ...stats, shield: 16 }, 10, [enemy('木桩', 'golem', 50, [[attack('拍击', 6)]])], 1, '')
  bb.bloodInk = true
  assert.equal(isBloodInkNextQuick(bb), true)
  // Queue 火焰箭 (【咒】) -> gets Quick -> bloodInkNextQuick becomes false -> enemy 拍击 still untouched by clash beat
  assert(enqueue(bb, 'u1'))
  assert.equal(isBloodInkNextQuick(bb), false)
  // Undo 火焰箭 -> restores bloodInkNextQuick = true!
  undo(bb)
  assert.equal(isBloodInkNextQuick(bb), true, '撤回首张【咒】必须恢复血墨契约首次快速机会')
  // Now queue 寒冰锥 (【咒】) -> it gets Quick! Verify forecast == settlement!
  assert(enqueue(bb, 'u2'))
  const fc = structuredClone(bb)
  const fcBeats = resolve(fc)
  const realBeats = resolve(bb)
  assert.equal(bb.enemies[0].hp, fc.enemies[0].hp, '血墨契约预报与结算须 100% 一致')
  assert.equal(bb.shield, fc.shield)
  assert.equal(bb.bloodInkUsed, true, '结算后消耗本战血墨首咒快速')
  // First beat (寒冰锥) is quick -> group 1 has ONLY player card before enemy acts? Wait: with 1 quick card and 1 enemy intent, player executes at group 1, enemy executes at group 1 after quick loop ends (quick doesn't break loop, enemy fires at end of group 1). Verify that queuing 寒冰锥 + 火球 puts BOTH before enemy's first beat!
  assert.equal(fcBeats.length, realBeats.length)
  const bb2 = startBattle(deck, { ...stats, shield: 16 }, 10, [enemy('木桩', 'golem', 50, [[attack('重击', 9)]])], 1, '')
  bb2.bloodInk = true
  assert(enqueue(bb2, 'u1')) // 火焰箭 -> Quick! (does NOT break loop!)
  assert(enqueue(bb2, 'u3')) // 斥力壁垒 -> Normal! Executes BEFORE enemy attack in group 1!
  const beats2 = resolve(bb2)
  assert.equal(beats2[0].name, '火焰箭')
  assert.equal(beats2[1].name, '斥力壁垒', '首咒获【快速】不切拍，后续斥力壁垒抢在敌方首击前举盾！')
  assert.equal(beats2[2].name, '重击')
  assert.equal(bb2.shield, 14, '7 格挡吃下 9 伤仅扣 2 盾（16 → 14）')
  // Next round: bloodInkUsed stays true (once per battle!)
  nextRound(bb2)
  assert.equal(isBloodInkNextQuick(bb2), false, '每战仅首次手动【咒】快速，次轮不重置')
  resetToTitle()
}

// 15. Slot 3 · ③ 借阵手稿: affordable 【阵】 only (excludes 苍穹御风阵), preview + keep/confirm uid conservation, battle drawback locks 【式】 & undo restores!
{
  startSeedWithGift('borrowed_array', 1)
  const arrOpts = view().gift!.offers.find((o) => o.id === 'borrowed_array')!
  assert(arrOpts, '须抽到借阵手稿')
  const rawArr0 = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert(!rawArr0.gift.arrayOptions.includes('苍穹御风阵'), '借阵手稿必须过滤当前魔力不可负担的苍穹御风阵')
  act('gift:pick:borrowed_array')
  const pArr = view().gift!.pending!
  assert(pArr.kind === 'borrowed_array' && pArr.options.length >= 1)
  if (pArr.options.length > 1) {
    act('gift:array-pick:' + pArr.options[1].baseName)
    const pArr2 = view().gift!.pending!
    assert(pArr2.kind === 'borrowed_array' && pArr2.selectedName === pArr.options[1].baseName)
  }
  act('gift:array-confirm')
  assert.equal(view().phase, 'realm')
  const savedArr = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const arrUid = savedArr.gift.borrowedArrayUid
  assert(arrUid && savedArr.book[0] === arrUid, '确认装入首窗后借阵位于书首并记录 borrowedArrayUid')

  // Battle drawback: queueing borrowed 【阵】 disables 【式】, undo restores 【式】, reverse order also blocked, next round 【式】 works again!
  const arrCard = card('源魔永恒阵', 'arr_1')
  const ritCard = card('燃烬仪式', 'rit_1')
  const boltCard = card('火焰箭', 'blt_1')
  const fillCard = card('斥力壁垒', 'fil_1')
  const ab = startBattle([arrCard, ritCard, boltCard, fillCard], stats, 10, [enemy('木桩', 'golem', 80, [[attack('拍击', 5)]])], 1, '')
  ab.borrowedArrayUid = 'arr_1'
  assert.equal(unavailable(ab, ritCard), undefined, '开阵前【式】可用')
  assert(enqueue(ab, 'arr_1'))
  assert.match(unavailable(ab, ritCard) ?? '', /开阵当回合不可使用【式】/, '排入借阵后【式】须实时置灰并明示原因')
  assert.equal(enqueue(ab, 'rit_1'), false)
  // Undo borrowed 【阵】 -> 【式】 immediately restored!
  undo(ab)
  assert.equal(unavailable(ab, ritCard), undefined, '撤回借阵后【式】须恢复可用')
  // Reverse anti-cheese: queue 【式】 first -> borrowed 【阵】 disabled!
  assert(enqueue(ab, 'rit_1'))
  assert.match(unavailable(ab, arrCard) ?? '', /不可同回合开借阵/, '先排【式】后不可同回合再开借阵')
  undo(ab)
  // Open borrowed array and resolve -> Round 2 (array already active) allows 【式】!
  assert(enqueue(ab, 'arr_1'))
  const abFc = structuredClone(ab)
  resolve(abFc)
  resolve(ab)
  assert.equal(ab.shield, abFc.shield)
  assert.equal(ab.field, '源魔永恒阵')
  nextRound(ab)
  assert.equal(unavailable(ab, ritCard), undefined, '次轮法阵已展开后【式】恢复正常可用')
  resetToTitle()
}

// 16. Slot 4 · ② 残次炼金釜: NEVER eats sole reliable damage, 2 distinct branches preview/cancel, Direct 4->3 backfill preserves window width 3->3!
{
  // Anti-sole-damage filter check: 1 damage card + 2 defense cards -> MUST ONLY sacrifice the 2 defense cards!
  const oneDmgDeck = [card('火焰箭', 'd1'), card('斥力壁垒', 'def1'), card('魔力护盾', 'def2')]
  for (let s = 1; s <= 30; s++) {
    const g = rollGiftState({ seed: s, cards: oneDmgDeck, book: ['d1', 'def1', 'def2'], stats })
    if (g.crucible) {
      assert(!g.crucible.consumedUids.includes('d1'), '残次炼金釜严禁吃掉玩家唯一可靠直伤')
      const rem = oneDmgDeck.filter((c) => !g.crucible!.consumedUids.includes(c.uid))
      assert(rem.some((c) => isReliableDamage(c, stats.mana)))
    }
  }
  // 1 damage card + 1 defense card (only 2 cards total) -> filtered out completely!
  const tinyDeck = [card('火焰箭', 'd1'), card('斥力壁垒', 'def1')]
  const gTiny = rollGiftState({ seed: 1, cards: tinyDeck, book: ['d1', 'def1'], stats })
  assert(!gTiny.offers.includes('flawed_crucible'), '无安全消耗组合时必须过滤残次炼金釜')

  // Direct starter 4-card book: force both consumed cards to be in book (4 -> 3 cards) -> auto-backfill from collection preserves window width 3 -> 3!
  startSeedWithGift('flawed_crucible', 1)
  const cruRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  // Make sure both consumedUids are in book (e.g. 斥力壁垒 + 烈焰封锁, leaving 火焰箭 + 火球)
  cruRaw.gift.crucible.consumedUids = [cruRaw.book[0], cruRaw.book[2]]
  localStorage.setItem(SAVE_KEY, JSON.stringify(cruRaw))
  const mCru = await import('../src/game/api.ts?p2b-crucible-backfill')
  mCru.act('continue')
  mCru.act('gift:pick:flawed_crucible')
  const pCru = mCru.view().gift!.pending!
  assert(pCru.kind === 'flawed_crucible')
  assert.notEqual(pCru.branches[0].name, pCru.branches[1].name, '残次炼金釜须提供两个不同成品分支')
  assert.equal(pCru.windowBefore, 3)
  assert.equal(pCru.windowAfter, 3, '直攀 4→3 张须自动从藏卷补页保住 3 张窗宽')
  assert(pCru.backfillCards.length >= 1, '预览须明确展示自动补入的藏卷牌')
  mCru.act('gift:crucible-branch:1')
  const pCruB = mCru.view().gift!.pending!
  assert(pCruB.kind === 'flawed_crucible' && pCruB.selectedBranch === 1)
  const chosenName = pCruB.branches[1].name
  mCru.act('gift:crucible-confirm')
  assert.equal(mCru.view().phase, 'realm')
  const afterCru = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.equal(afterCru.book.length, 4, '补页后直攀书长保持 4 张（窗宽 3）')
  assert(afterCru.cards.some((c: { name: string }) => c.name === chosenName || chosenName.includes(c.name)))
  resetToTitle()
}

// 17. Slot 4 · ③ 旧星图: pre-confirm partner impact forecast (lose/change/gain/neutral), 1-time lock across reload, rift jump disabled!
{
  // Unit verify all impact categories via analyzeChartSwap
  const fire = biomes.findIndex((b) => b.element === '火')
  const ice = biomes.findIndex((b) => b.element === '冰')
  const magic = biomes.findIndex((b) => b.element === '魔')
  const loseSwap = analyzeChartSwap({ theme: fire, echo: ice, floorSeed: 1 }, [fire, ice, magic], 0)!
  assert.equal(loseSwap.impact, 'lose', '火+冰(搭档)改配火+魔(非搭档)须预告失去配方搭档')
  assert(loseSwap.warning.includes('失去与本域合新法术的裂隙搭档'))
  const gainSwap = analyzeChartSwap({ theme: fire, echo: magic, floorSeed: 1 }, [fire, ice, magic], 0)!
  assert.equal(gainSwap.impact, 'gain')

  // Live run: pick old_star_chart -> realm screen shows chartSwap -> swap & lock -> reload preserves -> rift exit has ZERO jump-*!
  startSeedWithGift('old_star_chart', 1)
  act('gift:pick:old_star_chart')
  assert.equal(view().phase, 'realm')
  const offer0 = view().realmOffers![0]
  assert(offer0.chartSwap, '旧星图在选域页须展示裂隙改配与搭档预告')
  const altEcho = offer0.chartSwap.altEcho
  act('chart:swap:0')
  assert.equal(view().phase, 'realm')
  assert.equal(view().realmOffers![0].echo, altEcho, '改配后裂隙须立即切换为另一落选域')
  assert.equal(view().realmOffers![0].chartSwap, undefined, '旧星图全局 1 次，改配后立即锁死不可重复使用')
  // Cold reload preserves swapped rift & locked state
  const mChart = await import('../src/game/api.ts?p2b-chart-reload')
  mChart.act('continue')
  assert.equal(mChart.view().realmOffers![0].echo, altEcho)
  assert.equal(mChart.view().realmOffers![0].chartSwap, undefined)
  mChart.act('realm:0')
  assert.equal(mChart.view().phase, 'map')
  // Enter rift exit camp -> verify ZERO event:jump-* choices & jump-* action rejected!
  const rawRift = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  const riftExit = rawRift.floors[0].pocket.find((s: { kind: string }) => s.kind === 'camp')!
  rawRift.inRift = true
  rawRift.floors[0].portal = rawRift.floors[0].sites[0].id
  rawRift.floors[0].at = riftExit.id
  rawRift.node = riftExit.id
  rawRift.phase = 'event'
  localStorage.setItem(SAVE_KEY, JSON.stringify(rawRift))
  const mRift = await import('../src/game/api.ts?p2b-chart-rift')
  mRift.act('continue')
  assert.equal(
    mRift.view().choices.filter((c) => c.id.startsWith('event:jump-')).length,
    0,
    '旧星图本局放弃裂隙跃迁捷径，裂隙终点绝不可提供跃迁按钮',
  )
  assert(mRift.view().choices.some((c) => c.id === 'event:return'), '裂隙终点保留装订界页返回')
  mRift.act('event:jump-' + rawRift.floors[0].sites[1].id)
  assert.equal(mRift.view().inRift, true, '强行提交 event:jump-* 必须被拒绝')
  resetToTitle()
}

console.log('通过：Phase 2A+2B 38组抽池与1026/1026搭档裂隙、12项导师赠礼全池可达与全边界(卷轴/双系手稿/元素专精/借一页/界页拓本/借阅夹/考题/血墨/借阵/红章/残次釜/旧星图)、三层三选一与旧档无缝兼容')
