import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { card, cardView, defs } from '../src/game/cards'
import { attack, enemy, enqueue, makeIntentAudit, resolve, startBattle } from '../src/game/combat'
import type { BattleView, BookWindowView, GiftId } from '../src/game/types'
import { table } from '../src/battle/fieldBook'
import { arcRingSvg, arcT, hasTrueWrap, neighborPeekIndices } from '../src/ui/curvedHand'
import { conciseEffect, giftScreen, realmScreen } from '../src/ui/phase2'
import { analyzeVitalsTrace, vitalsBarsHtml } from '../src/ui/vitalsBars'

const countHan = (s: string) => (s.match(/[\u4e00-\u9fff]/g) ?? []).length
const countNonSpace = (s: string) => s.replace(/\s+/g, '').length

/** Strip closed <dialog>...</dialog> and HTML tags/attributes to inspect visible default page text. */
function visibleText(html: string): string {
  const noDialogs = html.replace(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/gi, '')
  const noHiddenDetails = noDialogs.replace(
    /<details\b(?![^>]*\bopen\b)[^>]*>([\s\S]*?)<\/details>/gi,
    (_m, inner: string) => {
      const sum = inner.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i)?.[1] ?? ''
      return sum
    },
  )
  const noHidden = noHiddenDetails.replace(/<[a-z0-9-]+\b[^>]*\bhidden\b[^>]*>[\s\S]*?<\/[a-z0-9-]+>/gi, '')
  const noTags = noHidden.replace(/<[^>]+>/g, ' ')
  return noTags.replace(/&[a-z0-9#]+;/gi, ' ').replace(/\s+/g, ' ').trim()
}

const JARGON_RE = /句柄|前置过滤|本作招牌|\buid\b|槽\s*[1-4]/i

// =========================================================================
// 1. Phase A1: All 12 Gifts copy caps, zero internal jargon, pre-select contract
// =========================================================================
{
  const prevSearch = typeof location !== 'undefined' ? location.search : ''
  const seenGifts = new Set<GiftId>()
  let maxGiftHan = 0
  let maxGiftNonSpace = 0
  let maxCardShort = 0
  const pendingTested = new Set<string>()
  let normalRealmChecked = 0
  let maxNormalRealmHan = 0
  let chartRealmChecked = 0
  let maxChartRealmHan = 0

  try {
    for (let s = 1; s <= 120; s++) {
      if (typeof location !== 'undefined') location.search = '?seed=' + s
      if (view().phase !== 'title') act('title')
      act('expedition')
      const v0 = view()
      assert.equal(v0.phase, 'gift')
      const offers = v0.gift!.offers
      assert.equal(offers.length, 4)

      for (const o of offers) {
        seenGifts.add(o.id)
        const nsc = countNonSpace(o.shortCopy)
        if (nsc > maxCardShort) maxCardShort = nsc
        const cap = o.id === 'handle_scroll' || o.id === 'harsh_exam' ? 24 : 18
        assert(nsc <= cap, `种子 ${s} 赠礼 ${o.id} 短句超 ${cap} 字（${nsc}）：${o.shortCopy}`)
        assert(!JARGON_RE.test(o.title + ' ' + o.shortCopy + ' ' + o.summary + ' ' + o.detail), `赠礼 ${o.id} 不得含内部术语`)
      }

      const gHtml = giftScreen(v0)
      assert(!/class="p2-gift-card[^"]*"[^>]*data-action=/i.test(gHtml), '赠礼卡不得直接带 data-action，须先预选再点主按钮')
      const gText = visibleText(gHtml)
      assert(!JARGON_RE.test(gText), `种子 ${s} 赠礼默认页不得含内部术语：${gText}`)
      const gHan = countHan(gText)
      const gNonSpace = countNonSpace(gText)
      if (gHan > maxGiftHan) maxGiftHan = gHan
      if (gNonSpace > maxGiftNonSpace) maxGiftNonSpace = gNonSpace
      assert(gHan <= 120, `种子 ${s} 赠礼默认页汉字超限（${gHan} > 120）：${gText}`)
      assert(gNonSpace <= 140, `种子 ${s} 赠礼默认页非空字符超限（${gNonSpace} > 140）：${gText}`)

      // Test each of the 4 confirmation sub-panels once discovered
      const pendingCaps: Record<string, number> = {
        handle_scroll: 72,
        element_oath: 96,
        borrowed_array: 108,
        flawed_crucible: 88,
      }
      for (const o of offers) {
        if (o.needsPending && !pendingTested.has(o.id)) {
          act(o.actionId)
          const vp = view()
          assert.equal(vp.gift?.pending?.kind, o.id)
          const pHtml = giftScreen(vp)
          const cancelCount = (pHtml.match(/data-action="gift:cancel"/g) ?? []).length
          assert.equal(cancelCount, 1, `子面板 ${o.id} 只能留 1 个返回/关闭按钮（实测 ${cancelCount}）`)
          const pText = visibleText(pHtml)
          assert(!JARGON_RE.test(pText), `子面板 ${o.id} 不得含内部术语：${pText}`)
          const pHan = countHan(pText)
          assert(pHan <= pendingCaps[o.id], `子面板 ${o.id} 汉字超限（${pHan} > ${pendingCaps[o.id]}）：${pText}`)
          if (o.id === 'handle_scroll') {
            assert(pText.includes('暂不融合'), '批注卷轴须提供暂不融合入口')
            assert(pText.includes('新增'), '批注卷轴须写明当前柄真正新增的词条')
          }
          if (o.id === 'element_oath' || o.id === 'borrowed_array') {
            assert(pText.includes('换下入藏'), `${o.id} 须明确写换下入藏`)
            assert(pText.includes('装到书首'), `${o.id} 主按钮须写装到书首`)
          }
          if (o.id === 'flawed_crucible') {
            assert(pText.includes('消耗'), '残次炼金釜子面板须显式标出消耗')
            assert(/成品入书|成品入藏/.test(pText), '残次炼金釜须明确标出成品去向')
          }
          if (o.id === 'borrowed_array') assert(pText.includes('开阵当轮禁式'), '借阵手稿子面板须标出代价')
          act('gift:cancel')
          assert.equal(view().gift?.pending, undefined)
          pendingTested.add(o.id)
        }
      }

      // Check normal realm screen on first 60 seeds and Old Star Chart whenever offered
      const chartOffer = offers.find((o) => o.id === 'old_star_chart')
      if (chartOffer && chartRealmChecked < 20) {
        act(chartOffer.actionId)
        const vr = view()
        assert.equal(vr.phase, 'realm')
        const rHtml = realmScreen(vr)
        assert(!/class="p2-realm-card[^"]*"[^>]*data-action=/i.test(rHtml), '选域卡不得直接带 data-action')
        const rText = visibleText(rHtml)
        const rHan = countHan(rText)
        if (rHan > maxChartRealmHan) maxChartRealmHan = rHan
        assert(rHan <= 120, `种子 ${s} 旧星图选域页汉字超限（${rHan} > 120）：${rText}`)
        assert(rText.includes('本局禁跳路'), '旧星图选域页须常驻显示本局禁跳路')
        assert(rText.includes('换裂隙'), '旧星图选域页须提供换裂隙入口')
        assert(rText.includes('仅进 1 域'), '选域页须保留永久排他提示')
        // Verify outside-dialog markup does not directly trigger chart:swap:
        const outsideDialogs = rHtml.replace(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/gi, '')
        assert(!outsideDialogs.includes('chart:swap:'), '旧星图换裂隙须走确认弹窗，不得在主页面直接触发 chart:swap:')
        chartRealmChecked++
      } else if (normalRealmChecked < 60) {
        const instant = offers.find((o) => !o.needsPending && o.id !== 'old_star_chart')
        if (instant) {
          act(instant.actionId)
          const vr = view()
          assert.equal(vr.phase, 'realm')
          const rHtml = realmScreen(vr)
          assert(!/class="p2-realm-card[^"]*"[^>]*data-action=/i.test(rHtml), '选域卡不得直接带 data-action')
          const rText = visibleText(rHtml)
          const rHan = countHan(rText)
          if (rHan > maxNormalRealmHan) maxNormalRealmHan = rHan
          assert(rHan <= 80, `种子 ${s} 普通选域页汉字超限（${rHan} > 80）：${rText}`)
          assert(rText.includes('仅进 1 域'), '普通选域页须保留永久排他提示')
          for (const cand of vr.realmOffers ?? []) {
            if (cand.element === '风') assert(cand.lawRisk?.includes('风切'), '风域须带敌方风切风险提示')
            if (cand.element === '蚀') assert(cand.lawRisk?.includes('盾'), '蚀域须带护盾损耗风险提示')
          }
          normalRealmChecked++
        }
      }
    }

    assert.equal(seenGifts.size, 12, `120 种子内须覆盖全部 12 项赠礼（实测 ${seenGifts.size}）`)
    assert.equal(pendingTested.size, 4, '须覆盖全部 4 个确认子面板')
    assert(normalRealmChecked >= 40 && chartRealmChecked >= 10, '须覆盖普通与旧星图选域页')

    // Verify P1-2: conciseEffect across all 122 cards never truncates mid-word or ends on dangling separator
    for (const name of Object.keys(defs)) {
      const cv = cardView(card(name, 'ce_' + name), '')
      const out = conciseEffect(cv, 18)
      assert(out.length > 0, `卡牌 ${name} conciseEffect 为空`)
      assert(!/[·，,、：:；;＋+→]$/.test(out), `卡牌 ${name} conciseEffect 尾部残留分隔符：${out}`)
      assert(!/·\s*\d+$/.test(out) && !/每[段次轮]$/.test(out), `卡牌 ${name} conciseEffect 疑似半截词组：${out}`)
      const clauses = (cv.shortEffect || cv.readableEffect || cv.effect || '')
        .split(/\s*[·；。]\s*/)
        .map((x) => x.trim())
        .filter(Boolean)
      for (const seg of out.split(/\s*·\s*/)) {
        const matched = clauses.some((c) => c === seg || c.split(/[，,]/)[0]?.trim() === seg)
        assert(matched, `卡牌 ${name} conciseEffect 片段「${seg}」不是完整词组（输出：${out}）`)
      }
    }

    console.log(
      `通过：V10 A1 极简字数与无术语门禁（12 赠礼全覆盖；赠礼峰值 ${maxGiftHan} 汉字/${maxGiftNonSpace} 非空、单卡峰值 ${maxCardShort}、普通选域峰值 ${maxNormalRealmHan}、旧星图峰值 ${maxChartRealmHan}；122 牌零半截短句）`,
    )
  } finally {
    if (typeof location !== 'undefined') location.search = prevSearch
    if (view().phase !== 'title') act('title')
  }
}

// =========================================================================
// 2. Phase A2: Horizontal Vitals Bars & Per-Beat Trace (0 shield, overflow, net-zero block/shield, L4 fix)
// =========================================================================
{
  // 2a. initialShield = 0 never divides by zero; empty bar when 0, 40% gain when 0 -> 4
  const zeroTr = analyzeVitalsTrace({
    hp: 10,
    maxHp: 10,
    shield: 0,
    initialShield: 0,
    block: 0,
    forecast: { hp: 10, shield: 4, block: 0 },
  })
  assert.equal(zeroTr.scaleMax, 10)
  const zeroHtml = vitalsBarsHtml({
    hp: 10,
    maxHp: 10,
    shield: 0,
    initialShield: 0,
    block: 0,
    forecast: { hp: 10, shield: 4, block: 0 },
  })
  assert(!zeroHtml.includes('NaN'), '0 魔盾不得产生 NaN')
  assert(zeroHtml.includes('width:40.0%'), '0→4 魔盾应按保底刻度显示 40% 增益段')

  // 2b. Shield overflow > initialShield highlights without fake cap
  const overTr = analyzeVitalsTrace({
    hp: 10,
    maxHp: 10,
    shield: 26,
    initialShield: 20,
    block: 0,
    forecast: { hp: 10, shield: 26, block: 0 },
  })
  assert.equal(overTr.shieldOverflow, 6)
  const overHtml = vitalsBarsHtml({
    hp: 10,
    maxHp: 10,
    shield: 26,
    initialShield: 20,
    block: 0,
    forecast: { hp: 10, shield: 26, block: 0 },
  })
  assert(overHtml.includes('vb-over'), '魔盾超初始值须触发溢出态')
  assert(overHtml.includes('+6'), '魔盾超初始值须显示溢出增幅 +6')
  assert(!overHtml.includes('/20'), '魔盾条绝不把初始魔盾写成硬上限 /20')

  // 2c. Net-zero block trace (0 -> 9 -> 0) and net-zero shield wave (10 -> 13 -> 10) + shield gate
  const waveTimeline = [
    {
      side: 'player' as const,
      actor: '法师',
      name: '冰封仪式',
      text: '',
      before: { hp: 10, maxHp: 10, shield: 10, block: 0, temperature: 0, mana: 4, enemies: [] },
      after: { hp: 10, maxHp: 10, shield: 13, block: 9, temperature: -1, mana: 2, enemies: [] },
    },
    {
      side: 'enemy' as const,
      actor: '练习靶',
      name: '练习击',
      actionKind: 'attack' as const,
      text: '',
      before: { hp: 10, maxHp: 10, shield: 13, block: 9, temperature: -1, mana: 2, enemies: [] },
      after: { hp: 10, maxHp: 10, shield: 10, block: 0, temperature: -1, mana: 2, enemies: [] },
    },
  ]
  const waveTr = analyzeVitalsTrace({
    hp: 10,
    maxHp: 10,
    shield: 10,
    initialShield: 10,
    block: 0,
    forecast: { hp: 10, shield: 10, block: 0 },
    timeline: waveTimeline,
  })
  assert.equal(waveTr.showBlockBadge, true)
  assert.equal(waveTr.blockLabel, '0→9→0')
  assert.equal(waveTr.shieldNetZeroWave, true)

  const gateTimeline = [
    {
      side: 'enemy' as const,
      actor: '小鬼',
      name: '火球',
      actionKind: 'attack' as const,
      text: '',
      before: { hp: 10, maxHp: 10, shield: 4, block: 0, temperature: 0, mana: 4, enemies: [] },
      after: { hp: 9, maxHp: 10, shield: 0, block: 0, temperature: 0, mana: 4, enemies: [] },
    },
  ]
  const gateHtml = vitalsBarsHtml({
    hp: 10,
    maxHp: 10,
    shield: 4,
    initialShield: 10,
    block: 0,
    forecast: { hp: 9, shield: 0, block: 0 },
    timeline: gateTimeline,
  })
  assert(gateHtml.includes('盾门'), '破盾单段扣 1 血须在血条标出护盾门标记')

  // 2d. L4 exact-beat full-block check: [火焰箭, 冰封仪式] MUST NOT say 已全挡; [冰封仪式, 火焰箭] MUST say 已全挡!
  const l4Book = ['火焰箭', '冰封仪式', '燃烬仪式'].map((n, i) => card(n, 'l4_' + i))
  const l4Stats = { mana: 4, purity: 0, thought: 3, memory: 10, shield: 10 }
  const l4Foe = () => [enemy('练习靶', 'sprout', 20, [[attack('练习击', 9)]])]

  const bWrongOrder = startBattle(l4Book, l4Stats, 10, l4Foe(), 1, '')
  assert(enqueue(bWrongOrder, 'l4_0')) // 火焰箭 first
  assert(enqueue(bWrongOrder, 'l4_1')) // 冰封仪式 second (after enemy 9-dmg hit!)
  const fWrong = structuredClone(bWrongOrder)
  const tlWrong = resolve(fWrong, makeIntentAudit(fWrong))
  const trWrong = analyzeVitalsTrace({
    hp: 10,
    maxHp: 10,
    shield: bWrongOrder.shield,
    initialShield: bWrongOrder.initialShield,
    block: bWrongOrder.block,
    forecast: { hp: fWrong.hp, shield: fWrong.shield, block: fWrong.block },
    timeline: tlWrong,
    practice: true,
    hasIncomingAttack: true,
  })
  assert.equal(trWrong.fShield, 1, 'L4 先排火焰箭后排冰封仪式时练习盾应掉到 1')
  assert.equal(trWrong.l4AllBlocked, false, 'L4 先挨打后叠格挡绝不得误报已全挡')

  const bRightOrder = startBattle(l4Book, l4Stats, 10, l4Foe(), 1, '')
  assert(enqueue(bRightOrder, 'l4_1')) // 冰封仪式 first
  assert(enqueue(bRightOrder, 'l4_0')) // 火焰箭 second
  const fRight = structuredClone(bRightOrder)
  const tlRight = resolve(fRight, makeIntentAudit(fRight))
  const trRight = analyzeVitalsTrace({
    hp: 10,
    maxHp: 10,
    shield: bRightOrder.shield,
    initialShield: bRightOrder.initialShield,
    block: bRightOrder.block,
    forecast: { hp: fRight.hp, shield: fRight.shield, block: fRight.block },
    timeline: tlRight,
    practice: true,
    hasIncomingAttack: true,
  })
  assert.equal(trRight.fShield, 10)
  assert.equal(trRight.l4AllBlocked, true, 'L4 先排冰封仪式应准确判定已全挡')
  assert.equal(trRight.blockLabel, '0→9→0')
  const l4RightHtml = vitalsBarsHtml({
    hp: 10,
    maxHp: 10,
    shield: bRightOrder.shield,
    initialShield: bRightOrder.initialShield,
    block: bRightOrder.block,
    forecast: { hp: fRight.hp, shield: fRight.shield, block: fRight.block },
    timeline: tlRight,
    practice: true,
    hasIncomingAttack: true,
    playing: false,
  })
  assert(l4RightHtml.includes('可全挡') && !l4RightHtml.includes('已全挡'), 'L4 规划态须显示「可全挡」而非「已全挡」')

  // 2e. P1-6: Multi-hit 羽刃 3×2 against shield=3 must report per-hit shield gate (3->0, 10->9) + follow-up (9->6)
  const mhBook = ['火焰箭', '寒冰锥', '闪电箭'].map((n, i) => card(n, 'mh_' + i))
  const mhFoe = [enemy('疾风隼妖', 'wisp', 30, [[attack('羽刃', 3, undefined, 2)]])]
  const bMh = startBattle(mhBook, { mana: 4, purity: 0, thought: 3, memory: 10, shield: 3 }, 10, mhFoe, 1, '')
  const fMh = structuredClone(bMh)
  const tlMh = resolve(fMh, makeIntentAudit(fMh))
  const trMh = analyzeVitalsTrace({
    hp: 10,
    maxHp: 10,
    shield: 3,
    initialShield: 10,
    block: 0,
    forecast: { hp: fMh.hp, shield: fMh.shield, block: fMh.block },
    timeline: tlMh,
  })
  assert.equal(fMh.hp, 6, '3盾挨羽刃3×2应结算为 10→9(盾门)→6')
  assert.equal(trMh.steps.length, 2, '羽刃 3×2 须逐段拆分出两步明细')
  assert(trMh.steps[0].action.includes('①') && trMh.steps[0].shieldGate && trMh.steps[0].summary.includes('10→9'), `首段须标护盾门 10→9：${JSON.stringify(trMh.steps[0])}`)
  assert(trMh.steps[1].action.includes('②') && !trMh.steps[1].shieldGate && trMh.steps[1].summary.includes('9→6'), `次段须标 9→6：${JSON.stringify(trMh.steps[1])}`)

  console.log('通过：V10 A2 双横条轨迹与护盾门(含羽刃3×2逐段)/0盾/超初始溢盾/L4同拍可全挡精确判定')
}

// =========================================================================
// 3. Phase A2: Shared Curved Book-Ring Hand & Long-Book Neighbor Deduplication
// =========================================================================
{
  assert.deepEqual([arcT(0, 1)], [0])
  assert.deepEqual([arcT(0, 2), arcT(1, 2)], [-0.5, 0.5])
  assert.deepEqual([arcT(0, 5), arcT(2, 5), arcT(4, 5)], [-1, 0, 1])

  const makeWindow = (total: number, currentIndices: number[], dissolvedIndices: number[] = []): BookWindowView => ({
    pointer: currentIndices[0] ?? 0,
    windowWidth: currentIndices.length,
    totalCards: total,
    currentIndices,
    nextPointer: 0,
    nextIndices: [],
    slots: Array.from({ length: total }, (_, index) => ({
      index,
      uid: 'u' + index,
      name: '火焰箭',
      baseName: '火焰箭',
      tier: '咒',
      element: '火',
      inCurrent: currentIndices.includes(index),
      inNext: false,
      anchored: false,
      dissolved: dissolvedIndices.includes(index),
    })),
  })

  // Wrap logic: only true on genuine tail -> head wrap
  assert.equal(hasTrueWrap(makeWindow(5, [3, 4, 0])), true, '5 张书 [3,4,0] 为真实跨尾接首')
  assert.equal(hasTrueWrap(makeWindow(5, [0, 1, 2])), false, '连续 [0,1,2] 不画绕回箭头')
  assert.equal(hasTrueWrap(makeWindow(5, [0, 2, 3])), false, '锚定或跳槽产生的非连续 [0,2,3] 不误画绕回箭头')
  assert.equal(hasTrueWrap(makeWindow(5, [1, 4])), false, '无尾接首的非连续 [1,4] 不误画绕回箭头')
  assert.equal(hasTrueWrap(makeWindow(5, [2, 3, 0], [4])), true, '末槽消解后活尾 3 接活首 0 为真实跨尾接首')

  // Neighbor peek deduplication
  assert.deepEqual(neighborPeekIndices(makeWindow(8, [0, 1, 2])), { prev: 7, next: 3 })
  assert.deepEqual(neighborPeekIndices(makeWindow(8, [6, 7, 0])), { prev: 5, next: 1 })
  assert.deepEqual(neighborPeekIndices(makeWindow(6, [0, 1, 2, 3, 4])), { next: 5 }, '仅 1 张在窗外时绝不在左右两侧重复显示同一张')

  // table(b) routing across short book / long book <=3 / 4..5 / >=6
  const makeBattleViewForWindow = (total: number, winWidth: number): BattleView => {
    const names = Object.keys(defs).filter((k) => defs[k].pool === 'basic').slice(0, total)
    while (names.length < total) names.push('火焰箭')
    const book = names.map((n, i) => card(n, 'b_' + i))
    const b = startBattle(book, { mana: 8, purity: 0, thought: winWidth, memory: 20, shield: 15 }, 10, [enemy('靶', 'sprout', 30, [[attack('打', 5)]])], 1, '')
    const currentIndices = Array.from({ length: Math.min(winWidth, total) }, (_, i) => i)
    const slots = book.map((c, index) => ({
      index,
      uid: c.uid,
      name: c.name,
      baseName: c.name,
      tier: defs[c.name].tier,
      element: '火' as const,
      inCurrent: currentIndices.includes(index),
      inNext: false,
      anchored: false,
    }))
    const pages = book.map((c) => ({
      id: 'cast:' + c.uid,
      uid: c.uid,
      name: c.name,
      baseName: c.name,
      tier: defs[c.name].tier,
      element: '火' as const,
      mix: [],
      cost: c.cost,
      baseCost: c.cost,
      pages: c.pages,
      castCount: 0,
      isQuick: false,
      effectMode: 'icons' as const,
      effectTokens: [],
      effect: '',
      shortEffect: '',
      readableEffect: '',
      composition: '',
      materialEffect: '',
      k: 0,
      handles: [],
    }))
    return {
      id: b.id,
      round: 1,
      mana: 8,
      maxMana: 8,
      shield: 15,
      initialShield: 15,
      block: 0,
      temperature: 0,
      enemies: [],
      hand: pages.filter((_, i) => currentIndices.includes(i)),
      bookPages: pages,
      bookWindow: {
        pointer: 0,
        windowWidth: winWidth,
        totalCards: total,
        currentIndices,
        nextPointer: 0,
        nextIndices: [],
        slots,
      },
      queue: [],
      queueSize: 0,
      timeline: [],
      last: [],
      forecast: '',
      law: '',
      tip: '',
      playerStatuses: [],
      actions: { primary: { id: 'resolve', label: '施放' }, secondary: [], tactical: [] },
      forecastData: { hp: 10, shield: 15, block: 0, temperature: 0, victory: false, defeat: false, enemies: [] },
    }
  }

  const h5 = table(makeBattleViewForWindow(5, 3))
  assert(h5.includes('fd-curved') && h5.includes('cl-card-face') && !h5.includes('fd-neighbor'), '5 张短书走弧形手牌且无左右邻页按钮')

  const h8w3 = table(makeBattleViewForWindow(8, 3))
  assert(h8w3.includes('fd-long-compact') && h8w3.includes('fd-nb-prev') && h8w3.includes('fd-nb-next'), '8 张长书 3 张窗走紧凑弧形并带左右邻页预览')

  const h8w5 = table(makeBattleViewForWindow(8, 5))
  assert(h8w5.includes('fd-long-mid') && !h8w5.includes('fd-neighbor'), '8 张长书 5 张窗省略左右邻页按钮')

  const h8w6 = table(makeBattleViewForWindow(8, 6))
  assert(h8w6.includes('fd-flat-scroll') && !h8w6.includes('fd-curved') && !h8w6.includes('fd-neighbor'), '8 张长书 ≥6 张窗切换平直吸附横滚轨道')

  // P1-4: Segmented gold arc for Borrow Page (①②③换④借) and long-book wrap seam without bogus bottom return arrow
  const borrowArc = arcRingSvg({
    wraps: false,
    drawBottomReturn: true,
    litFlags: [true, true, false, true, false],
    startPos: 0,
  })
  assert(borrowArc.includes('data-runs="2"'), '借一页非连续亮窗须拆为 2 段金弧，跳过被换出的暗槽 ③')
  assert(borrowArc.includes('data-return="0"') && !borrowArc.includes('cr-wrap-arrow'), '借一页不得画底部绕回箭头')

  const longWrapView = makeBattleViewForWindow(8, 3)
  longWrapView.bookWindow.currentIndices = [6, 7, 0]
  longWrapView.bookWindow.pointer = 6
  longWrapView.bookWindow.slots.forEach((s) => {
    s.inCurrent = [6, 7, 0].includes(s.index)
  })
  longWrapView.hand = [6, 7, 0].map((i) => longWrapView.bookPages![i])
  const h8Wrap = table(longWrapView)
  assert(h8Wrap.includes('fd-wrap-seam'), '长书绕尾窗口 ⑦⑧① 须在 ⑧ 与 ① 之间画绕回接合标')
  assert(h8Wrap.includes('data-return="0"') && !h8Wrap.includes('cr-wrap-arrow'), '长书阅读序 ⑦⑧① 不得画错误的 ①→⑦ 底部回绕箭头')

  console.log('通过：V10 A2 弧形书环手牌、借一页分段金弧、长书绕尾接合标与单窗外邻页去重')
}
