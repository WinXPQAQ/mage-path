import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { academyScreen } from '../src/ui/academy'
import { L3_OPENING_LINES } from '../src/ui/bookEntrance'
import { classroom, L6_RESCUE_LINES, LESSON_HELP, OPENING_BRIEFINGS, VICTORY_LINES } from '../src/ui/classroom'
import {
  clearBriefingProgress,
  clearMentorHistory,
  getBriefingEntry,
  getMentorStack,
  pruneStaleActionBubbles,
  pushMentorBubble,
  renderBubbleItemsHtml,
  resetBriefingProgressForTest,
  resetMentorHistoryForTest,
  saveBriefingProgress,
} from '../src/ui/mentorDialogue'
import { installScrimExitGuard, l3RingPushLines, testInstallQuizCloseGuard } from '../src/ui/trainingBook'

const countHanAndDigits = (s: string) => (s.match(/[\u4e00-\u9fff0-9①②③④⑤]/g) ?? []).length
const FORBIDDEN_MANUAL_RE =
  /确认左上角血盾预报后|源魔永恒阵生效中|随时点我|整局只有\s*10|前两次.*0 费|同名.*免费|句柄|前置过滤|本作招牌|\buid\b/i

// =========================================================================
// 1. Voice Charter Hard Gates: <=22 Han+digit chars, exact opening counts, 0 forbidden phrases
// =========================================================================
{
  const expectedCounts: Record<number, number> = { 1: 2, 2: 1, 3: 3, 4: 2, 5: 1, 6: 1, 9: 1, 10: 1 }
  let totalOpening = 0
  for (const [lessonStr, count] of Object.entries(expectedCounts)) {
    const lesson = Number(lessonStr)
    const lines = lesson === 3 ? L3_OPENING_LINES.map((x) => x[1]) : OPENING_BRIEFINGS[lesson]
    assert(lines && lines.length === count, `L${lesson} 开场句数须为 ${count}，实测 ${lines?.length}`)
    totalOpening += lines.length
    for (const line of lines) {
      const len = countHanAndDigits(line)
      assert(len <= 22, `L${lesson} 开场句超 22 字红线 (${len}): ${line}`)
      assert(!FORBIDDEN_MANUAL_RE.test(line), `L${lesson} 开场句命中禁用说明书/禁语黑名单: ${line}`)
    }
  }
  assert.equal(totalOpening, 12, 'V10.2 全部开场句总数须锁定为 12 句（L6 移出前置盾门句）')

  for (const [lessonStr, line] of Object.entries(VICTORY_LINES)) {
    const len = countHanAndDigits(line)
    assert(len <= 22, `L${lessonStr} 过关短评超 22 字 (${len}): ${line}`)
    assert(!FORBIDDEN_MANUAL_RE.test(line), `L${lessonStr} 过关短评命中黑名单: ${line}`)
  }

  for (let i = 1; i < LESSON_HELP.length; i++) {
    const line = LESSON_HELP[i]
    if (!line) continue
    assert(countHanAndDigits(line) <= 36, `L${i} 求助文案超 36 字: ${line}`)
    assert(!FORBIDDEN_MANUAL_RE.test(line), `L${i} 求助文案命中黑名单: ${line}`)
  }
}

// =========================================================================
// 2. Two-Track Stacked Bubble Engine (rule/warn/help push vs same-round coach replace)
// =========================================================================
{
  resetMentorHistoryForTest()
  assert.equal(pushMentorBubble(4, 1, '练习靶要打 9 点。伤先落蓝盾，没盾才伤红血。', 'rule'), 'push')
  assert.equal(pushMentorBubble(4, 1, '这两张「式」每回合共用一次。先排冰封，挡挡看。', 'rule'), 'push')
  assert.equal(pushMentorBubble(4, 1, '要挨 9 点。先排冰封仪式，挡下这一下。', 'coach'), 'push')
  // Same-round coach updates in place (no stack spam)
  assert.equal(pushMentorBubble(4, 1, '还有魔力，挑一张「式」试试。', 'coach'), 'replace')
  assert.equal(getMentorStack(4).length, 3)
  // High-priority warn pushes up instead of overwriting
  assert.equal(pushMentorBubble(4, 1, '冰封排晚了，盾会掉 9 点。撤回 2 张，先排它。', 'warn'), 'push')
  assert.equal(getMentorStack(4).length, 4)
  // Consecutive identical deduped
  assert.equal(pushMentorBubble(4, 1, '冰封排晚了，盾会掉 9 点。撤回 2 张，先排它。', 'warn'), 'noop')
  // Help pushes cleanly & max visible is 4 (ages 3, 2, 1, 0)
  assert.equal(pushMentorBubble(4, 1, LESSON_HELP[4], 'help'), 'push')
  const html4 = renderBubbleItemsHtml(getMentorStack(4), { lesson: 4, state: 'idle' })
  assert(
    html4.includes('data-age="3"') &&
      html4.includes('data-age="2"') &&
      html4.includes('data-age="1"') &&
      html4.includes('data-age="0"') &&
      !html4.includes('data-age="4"'),
    '堆叠气泡流可见上限须锁定为 4 条（age 0..3）',
  )
  // L10 adds remote-tag only on active bubble
  resetMentorHistoryForTest()
  pushMentorBubble(10, 1, OPENING_BRIEFINGS[10][0], 'rule')
  const html10 = renderBubbleItemsHtml(getMentorStack(10), { lesson: 10, state: 'waiting' })
  assert(html10.includes('mentor-remote-tag') && html10.includes('✦ 导师'), 'L10 场外传音须前置 ✦ 导师 徽印')
  clearMentorHistory()
}

// =========================================================================
// 3. Full L1–L10 DOM & Copy Audit: zero history drawer / gate card, L5 dots, L6 gate badge, L8 thesis, L10 clean screen
// =========================================================================
{
  const hadDoc = 'document' in globalThis
  const prevDoc = (globalThis as Record<string, unknown>).document
  if (!hadDoc) {
    ;(globalThis as Record<string, unknown>).document = { baseURI: 'http://127.0.0.1:53673/' }
  }
  try {
    resetMentorHistoryForTest()
    if (view().phase === 'study') act('map')
    if (view().phase !== 'title') act('title')
    act('new')
    act('begin')

    const assertCleanDomAndCopy = (label: string) => {
      const v = view()
      const msg = v.tutorialGuide?.instruction ?? ''
      if (msg) {
        const len = countHanAndDigits(msg)
        assert(len <= 22, `[${label}] 动态气泡超 22 字 (${len}): ${msg}`)
        assert(!FORBIDDEN_MANUAL_RE.test(msg), `[${label}] 动态气泡命中禁语: ${msg}`)
      }
      if (v.phase === 'battle' && v.battle && v.academy?.scene === 'fight') {
        const html = classroom(v)
        assert(!html.includes('cl-hist-btn'), `[${label}] 禁止残留 .cl-hist-btn`)
        assert(!html.includes('cl-history-panel'), `[${label}] 禁止残留 .cl-history-panel`)
        assert(!html.includes('menu-history'), `[${label}] 禁止残留 menu-history`)
        assert(!html.includes('对话记录'), `[${label}] 禁止残留「对话记录」字样`)
        assert(!html.includes('cl-gate-card'), `[${label}] 禁止残留挡脸 .cl-gate-card`)
        assert(html.includes('cl-advance-scrim'), `[${label}] 须渲染点屏推进层 .cl-advance-scrim`)
      }
    }

    // Walk L1..L4
    for (let targetLesson = 1; targetLesson <= 4; targetLesson++) {
      assert.equal(view().academy!.lesson, targetLesson)
      act('seen')
      assertCleanDomAndCopy(`L${targetLesson}-open`)
      if (targetLesson === 3) {
        act(view().battle!.hand.find((c) => c.baseName === '寒冰锥')!.id)
        assertCleanDomAndCopy('L3-r1-q1')
        act('resolve')
        act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
        assertCleanDomAndCopy('L3-r2-fireball')
        act('resolve')
        act('guess:1')
        act('guess:2')
        act('guess:3')
        act('guess:done')
      }
      if (targetLesson === 4) {
        // Late ice -> warn tone + drag-to-front guidance
        act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
        act(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.id)
        assertCleanDomAndCopy('L4-late-ice')
        assert.equal(view().tutorialGuide!.tone, 'warn')
        assert(view().tutorialGuide!.instruction.includes('拖到首位'))
        act('clear')
        act(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.id)
        assertCleanDomAndCopy('L4-early-ice')
        act('clear')
      }
      for (let t = 0; t < 8 && view().academy?.lesson === targetLesson; t++) {
        const b = view().battle!
        const burn = b.hand.find((c) => c.baseName === '燃烬仪式' && !c.disabled)
        if (burn) act(burn.id)
        for (let k = 0; k < 5; k++) {
          const c = view().battle!.hand.find((x) => !x.disabled)
          if (c) {
            act(c.id)
            assertCleanDomAndCopy(`L${targetLesson}-t${t}-k${k}`)
          }
        }
        act('resolve')
      }
    }

    // L5: verify 3-dot ward charge indicator (0 -> 1 -> 2 -> 3 charged -> 1 on 4th card)
    assert.equal(view().academy!.lesson, 5)
    act('seen')
    act(view().battle!.hand[0].id)
    act('resolve')
    const checkDots = (expectedLit: number, expectCharged: boolean) => {
      const html = classroom(view())
      const litCount = (html.match(/class="cl-wdot lit"/g) ?? []).length
      assert.equal(litCount, expectedLit, `L5 阵徽三点蓄能应亮 ${expectedLit} 颗，实测 ${litCount}`)
      assert.equal(html.includes('cl-ward charged'), expectCharged, `L5 满3蓄能态 mismatch`)
    }
    checkDots(0, false)
    assertCleanDomAndCopy('L5-r2-q0')
    const arr5 = () => view().battle!.hand.find((c) => c.baseName === '火焰箭')!
    const bolt5 = () => view().battle!.hand.find((c) => c.baseName === '闪电箭')!
    act(arr5().id)
    checkDots(1, false)
    assertCleanDomAndCopy('L5-r2-q1')
    act(arr5().id)
    checkDots(2, false)
    assertCleanDomAndCopy('L5-r2-q2')
    act(arr5().id)
    checkDots(3, true)
    assertCleanDomAndCopy('L5-r2-q3')
    act(bolt5().id)
    checkDots(1, false)
    assertCleanDomAndCopy('L5-r2-q4')
    act('clear')
    while (view().academy?.lesson === 5 && view().academy?.scene === 'fight') {
      for (let k = 0; k < 5; k++) {
        const c = view().battle!.hand.find((x) => !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }

    // Review -> L6 sort -> L6 fight: verify real-computed shieldGate red-card badge
    act('prepare')
    act('slot:3')
    act('slot:1')
    act('fight')
    act('seen')
    // Uncountered R1 (empty queue): 7 + 3 = 10 vs 12 shield -> R1 leaves 2 shield (0% R1 break!);
    // resolving R1 uncountered enters R2 (2 shield vs 3 dmg) where shieldGate badge MUST appear on 撞击!
    const l6UncounteredHtml = classroom(view())
    assert(!l6UncounteredHtml.includes('cl-gate-card'), 'L6 绝不可渲染 .cl-gate-card')
    assert(!l6UncounteredHtml.includes('cl-gate-badge'), 'V10.2 L6 R1 12盾吃7+3不破盾，不应误挂盾门角标')
    assertCleanDomAndCopy('L6-open-safe')
    // Counter first -> fireball cancelled, only 3 dmg slam hits 15 shield -> shield stays >0 -> NO gate badge!
    act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
    const l6CounteredHtml = classroom(view())
    assert(!l6CounteredHtml.includes('cl-gate-badge'), 'L6 反制拦住火球未破盾时红卡不应误挂盾门角标')
    assertCleanDomAndCopy('L6-countered')
    // Also test real R2 shieldGate badge by restarting & taking R1 uncountered, then restartRound back
    act('clear')
    act('resolve')
    assert.equal(view().battle!.shield, 2)
    const l6R2GateHtml = classroom(view())
    assert(l6R2GateHtml.includes('cl-gate-badge') && l6R2GateHtml.includes('盾门→-1♥'), 'L6 R2 实算破盾红卡须挂盾门角标')
    assert(view().tutorialGuide!.instruction.includes('护盾门保你一命'), 'L6 首次实算破盾预报须即场点破护盾门')
    act('prepareAgain')
    act('fight')
    act('seen')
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

    // L7 & L8 thesis joke + zero temp dial
    act('take:2')
    act('place')
    const f0Html = academyScreen(view())
    const f0Text = f0Html.replace(/<[^>]+>/g, '')
    assert(f0Text.includes('威力拔高') && f0Text.includes('伤害4→5') && f0Text.includes('单牌1页→2页') && f0Text.includes('8/10→9/10'))
    act('combine')
    act('next')
    act('place')
    act('combine')
    const r1Html = academyScreen(view())
    assert(
      r1Html.includes('「这个倒是可以写篇论文。」') &&
        r1Html.includes('温差越远伤越高、打完归零 · 魔力之地可自由融合') &&
        !r1Html.includes('ac-temp-dial'),
    )
    act('next')

    // L9: exhaustive copy <=22 chars across wrong-target, reorder, late-kill
    assert.equal(view().academy!.lesson, 9)
    act('fight')
    act('seen')
    assertCleanDomAndCopy('L9-open')
    act('target:0')
    act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
    act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
    assertCleanDomAndCopy('L9-wrong-target')
    assert.equal(view().tutorialGuide!.tone, 'warn')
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

    // L10: sort title + free combat hides bubble stack until mentor help clicked
    assert.equal(view().academy!.lesson, 10)
    const sort10Html = academyScreen(view())
    assert(sort10Html.includes('最后一道题') && sort10Html.includes('这次，我不提示你'))
    act('fight')
    act('seen')
    const l10FreeHtml = classroom(view())
    assert(l10FreeHtml.includes('cl-bubble-stack is-empty'), 'L10 自由态未请教时气泡流须自动隐藏清屏')
    act('mentor')
    const l10HelpHtml = classroom(view())
    assert(
      !l10HelpHtml.includes('cl-bubble-stack is-empty') && l10HelpHtml.includes('✦ 导师'),
      'L10 主动请教时须显示 ✦ 导师 传音气泡',
    )
    assertCleanDomAndCopy('L10-help')
    // Win L10 -> pass thesis callback + 5张 9页 + 选赠礼
    for (let t = 0; t < 14 && view().academy?.scene === 'fight'; t++) {
      const b = view().battle!
      if (b.enemies[0].intents.some((i) => i.tier !== '物理')) {
        const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
        if (cnt) act(cnt.id)
      }
      for (let k = 0; k < 5; k++) {
        const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }
    const passHtml = academyScreen(view())
    assert(
      passHtml.includes('那我的论文') && passHtml.includes('5 张（9 页）') && passHtml.includes('选赠礼 →'),
      'L10 毕业页须保留论文梗、5 张（9 页）与选赠礼按钮',
    )
    act('title')
  } finally {
    clearMentorHistory()
    if (!hadDoc) delete (globalThis as Record<string, unknown>).document
    else (globalThis as Record<string, unknown>).document = prevDoc
  }
}

// =========================================================================
// 4. Scrim Exit Guard (280ms) + Quiz Close Guard Orphan Pointer TTL Self-Cleanup (V10 P2)
// =========================================================================
{
  const hadDoc = 'document' in globalThis
  const prevDoc = (globalThis as Record<string, unknown>).document
  const prevWin = (globalThis as Record<string, unknown>).window
  const prevPerf = globalThis.performance
  const prevClear = globalThis.clearTimeout
  let clock = 0
  let tid = 0
  const timers = new Map<number, [number, () => void]>()
  const listeners = new Map<string, Set<(ev: unknown) => void>>()
  const mockClear = (id: unknown) => {
    timers.delete(id as number)
  }
  const listenerCount = () => Array.from(listeners.values()).reduce((sum, s) => sum + s.size, 0)
  const advanceClock = (toMs: number) => {
    while (true) {
      let nextId: number | undefined
      let nextAt = Infinity
      for (const [id, [due]] of timers) {
        if (due <= toMs && due < nextAt) {
          nextAt = due
          nextId = id
        }
      }
      if (nextId === undefined) break
      const [due, fn] = timers.get(nextId)!
      timers.delete(nextId)
      clock = due
      fn()
    }
    clock = toMs
  }
  const dispatch = (
    atMs: number,
    type: string,
    opts: { x: number; y: number; pid?: number; detail?: number },
  ) => {
    advanceClock(atMs)
    let prevented = false
    for (const fn of Array.from(listeners.get(type) ?? [])) {
      fn({
        type,
        clientX: opts.x,
        clientY: opts.y,
        pointerId: opts.pid,
        timeStamp: atMs,
        detail: opts.detail ?? (type === 'click' ? 1 : 0),
        preventDefault() {
          prevented = true
        },
        stopPropagation() {},
        stopImmediatePropagation() {},
      })
    }
    return prevented
  }

  ;(globalThis as Record<string, unknown>).window = {
    setTimeout: (fn: () => void, ms: number) => {
      timers.set(++tid, [clock + ms, fn])
      return tid
    },
    clearTimeout: mockClear,
  }
  ;(globalThis as Record<string, unknown>).clearTimeout = mockClear
  Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true })
  ;(globalThis as Record<string, unknown>).document = {
    addEventListener(k: string, fn: (ev: unknown) => void) {
      if (!listeners.has(k)) listeners.set(k, new Set())
      listeners.get(k)!.add(fn)
    },
    removeEventListener(k: string, fn: (ev: unknown) => void) {
      listeners.get(k)?.delete(fn)
    },
  }

  try {
    // 4a. Scrim exit guard blocks trailing synthetic click (even with touch hit-adjustment offset), then cleans up to 0 listeners
    clock = 0
    installScrimExitGuard(7, 200, 620, 280)
    assert.equal(listenerCount(), 3)
    assert.equal(dispatch(18, 'click', { x: 205, y: 612, pid: 7 }), true, '末句退场同手势 click 须被拦截')
    assert.equal(listenerCount(), 0, '拦截完同手势 click 后须立即清理监听')
    assert.equal(timers.size, 0, '清理后不得残留定时器')

    // 4b. Brand-new independent pointerdown immediately releases guard so next tap casts smoothly
    clock = 1000
    installScrimExitGuard(7, 200, 620, 280)
    assert.equal(dispatch(1060, 'pointerdown', { x: 200, y: 620, pid: 8 }), false, '新 pointerdown 立即放行')
    assert.equal(listenerCount(), 0)
    assert.equal(dispatch(1080, 'click', { x: 200, y: 620, pid: 8 }), false, '新点击不被误拦')

    // 4c. Keyboard click passes immediately; timeout auto-cleans if no click ever arrives
    clock = 2000
    installScrimExitGuard(9, 200, 620, 280)
    assert.equal(dispatch(2040, 'click', { x: 0, y: 0, detail: 0 }), false, '键盘激活须放行')
    advanceClock(2350)
    assert.equal(listenerCount(), 0, '超时后须自动清理监听')
    assert.equal(timers.size, 0)

    // 4d. Velune V10 P2 closure: orphan pointerdown WITHOUT pointerup/pointercancel auto-cleans within 3s (0 listeners, 0 timers!)
    clock = 5000
    testInstallQuizCloseGuard(268, 654)
    assert.equal(dispatch(5120, 'pointerdown', { x: 268, y: 654, pid: 99 }), true, '480ms 内近距 pointerdown 须被拦')
    // Never fire pointerup or pointercancel — simulate 5 seconds elapsed (vs 60s leak in V10!)
    advanceClock(10000)
    assert.equal(listenerCount(), 0, '孤立 pointerdown 超 TTL 后须自动清零全部 4 个监听（关闭 V10 P2）')
    assert.equal(timers.size, 0, '孤立 pointerdown 超 TTL 后须清零全部定时器')
  } finally {
    if (!hadDoc) delete (globalThis as Record<string, unknown>).document
    else (globalThis as Record<string, unknown>).document = prevDoc
    ;(globalThis as Record<string, unknown>).window = prevWin
    ;(globalThis as Record<string, unknown>).clearTimeout = prevClear
    Object.defineProperty(globalThis, 'performance', { value: prevPerf, configurable: true })
  }
}

// =========================================================================
// 5. V10.1 #1136 Recheck Gates: P1-1 Stale Forecast, P1-2 L9 120-Perm Exhaustive,
//    P1-3 Help vs Warn, P1-6 Phase Persistence & P2-1 Idempotent Stack
// =========================================================================
{
  const hadDoc = 'document' in globalThis
  const prevDoc = (globalThis as Record<string, unknown>).document
  ;(globalThis as Record<string, unknown>).document = { baseURI: 'http://127.0.0.1:53673/' }
  try {
    // 5a. Rescue & Ring-push line copy <=22 Han+digit
    for (const line of [...L6_RESCUE_LINES, ...l3RingPushLines(1), ...l3RingPushLines(3)]) {
      assert(countHanAndDigits(line) <= 22, `演示/救援台词超 22 字红线: ${line}`)
      assert(!FORBIDDEN_MANUAL_RE.test(line), `演示/救援台词命中禁语: ${line}`)
    }

    // 5b. P2-1: Idempotent scripted stack push (reload/skip never grows 2 -> 4 -> 6)
    resetMentorHistoryForTest()
    resetBriefingProgressForTest()
    assert.equal(pushMentorBubble(1, 1, OPENING_BRIEFINGS[1][0], 'rule', 'opening:1:1:0'), 'push')
    assert.equal(pushMentorBubble(1, 1, OPENING_BRIEFINGS[1][1], 'rule', 'opening:1:1:1'), 'push')
    assert.equal(getMentorStack(1).length, 2)
    // Repeated reload/backfill/skip writes must be 100% idempotent
    for (let rep = 0; rep < 3; rep++) {
      assert.equal(pushMentorBubble(1, 1, OPENING_BRIEFINGS[1][0], 'rule', 'opening:1:1:0'), 'noop')
      assert.equal(pushMentorBubble(1, 1, OPENING_BRIEFINGS[1][1], 'rule', 'opening:1:1:1'), 'noop')
    }
    assert.equal(getMentorStack(1).length, 2, '连续刷新/跳过不得重复入栈 (2→4→6)')

    // 5c. P1-6: Briefing progress persists opening / ringPush / rescue phases with queueSig
    saveBriefingProgress(42, 3, 1, 1, { phase: 'ringPush', queueSig: 'c9@0', pendingAction: 'resolve' })
    const rp = getBriefingEntry(42, 3, 1)
    assert(rp && rp.phase === 'ringPush' && rp.lineIndex === 1 && rp.queueSig === 'c9@0' && rp.pendingAction === 'resolve')
    saveBriefingProgress(42, 6, 1, 1, { phase: 'rescue', queueSig: 'c26@0', pendingAction: 'rescue' })
    const rs = getBriefingEntry(42, 6, 1)
    assert(rs && rs.phase === 'rescue' && rs.lineIndex === 1 && rs.queueSig === 'c26@0' && rs.pendingAction === 'rescue')
    clearBriefingProgress()

    // 5d. P1-1: L6 R1 反制 -> R2 箭 -> R3 球 -> R4 箭: R4 must NEVER highlight or contain stale "火球划掉了"
    resetMentorHistoryForTest()
    act('title')
    act('new')
    act('begin')
    // Fast-forward L1-L5 to L6
    for (let step = 0; step < 30 && view().academy?.lesson !== 6; step++) {
      const v = view()
      if (v.academy?.scene === 'review') {
        act('prepare')
        break
      }
      if (v.academy?.scene === 'predict') {
        const exp = v.academy.prediction!.next
        for (const idx of exp) act('guess:' + idx)
        act('guess:done')
        continue
      }
      if (v.academy?.scene === 'fight') {
        if (!v.academy.seen?.includes(v.academy.lesson)) act('seen')
        const b = v.battle!
        if (v.academy.lesson === 3 && b.round === 1) {
          act(b.hand.find((c) => c.baseName === '寒冰锥')!.id)
          act('resolve')
          continue
        }
        const ritual = b.hand.find((c) => c.baseName === '冰封仪式' && !c.disabled)
        if (v.academy.lesson === 4 && b.round === 1 && ritual) act(ritual.id)
        for (let k = 0; k < 4; k++) {
          const c = view().battle!.hand.find((x) => !x.disabled)
          if (c) act(c.id)
        }
        act('resolve')
      }
    }
    assert.equal(view().academy!.lesson, 6)
    // Put [火球, 法术反制, 火焰箭] into first window (swap slot 1 燃烬仪式 and slot 3 法术反制)
    act('slot:3')
    act('slot:1')
    act('fight')
    act('seen')
    OPENING_BRIEFINGS[6].forEach((line, k) => pushMentorBubble(6, 1, line, 'rule', `opening:6:1:${k}`))

    // 5c-2. P1-6 (#1152): L6 empty-queue (queueSize === 0, queueSig === '') rescue resume & anti-repeat guard
    {
      const v6 = view()
      assert.equal(v6.battle!.queueSize, 0)
      assert(!v6.academy!.rescued)
      L6_RESCUE_LINES.forEach((line, k) => pushMentorBubble(6, 1, line, 'rescue', `rescue:6:1:${k}`))
      saveBriefingProgress(v6.seed, 6, 1, 1, { phase: 'rescue', queueSig: '', pendingAction: 'rescue' })
      const emptyResumeHtml = classroom(view())
      assert(
        emptyResumeHtml.includes('data-has-active="0"'),
        'P1-6 空手救援续档 SSR 不得切入自由态覆盖当前气泡',
      )
      const kept = getBriefingEntry(v6.seed, 6, 1)
      assert(
        kept && kept.phase === 'rescue' && kept.lineIndex === 1 && kept.queueSig === '' && kept.pendingAction === 'rescue',
        'P1-6 空手救援续档不得误清空 briefing 进度',
      )
      assert(
        !getMentorStack(6).some((e) => e.kind === 'coach'),
        'P1-6 空手救援续档不得向栈中混入自由态 coach 句',
      )
      // Mismatched queueSig must NOT resume rescue and must clear stale progress
      saveBriefingProgress(v6.seed, 6, 1, 1, { phase: 'rescue', queueSig: 'nonexistent@0', pendingAction: 'rescue' })
      classroom(view())
      assert.equal(getBriefingEntry(v6.seed, 6, 1), undefined, 'P1-6 队列签名不匹配时须清理过期救援进度')
      // After rescue completes, stale progress must clear and never double-settle on reload
      act('rescue')
      assert.equal(view().academy!.rescued, true)
      saveBriefingProgress(v6.seed, 6, 1, 1, { phase: 'rescue', queueSig: '', pendingAction: 'rescue' })
      classroom(view())
      assert.equal(getBriefingEntry(v6.seed, 6, 1), undefined, 'P1-6 已救援后重载须清理残留进度防重复触发')
      assert.equal(view().battle!.round, 1)
      assert.equal(view().battle!.queueSize, 0)
      // Reset back to fresh un-rescued L6 R1 for 5d stale forecast check
      clearMentorHistory(6)
      clearBriefingProgress(6)
      act('prepareAgain')
      act('fight')
      act('seen')
      OPENING_BRIEFINGS[6].forEach((line, k) => pushMentorBubble(6, 1, line, 'rule', `opening:6:1:${k}`))
    }

    // R1: cast 法术反制 -> produces R1 coach "火球划掉了..."
    act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
    const r1Html = classroom(view())
    assert(r1Html.includes('火球划掉了'), 'L6 R1 正确反制后应报火球划掉了')
    act('resolve')
    // R2: cast single 火焰箭
    const r2Arrow = view().battle!.hand.find((c) => c.baseName === '火焰箭') ?? view().battle!.hand.find((c) => !c.disabled)!
    act(r2Arrow.id)
    act('resolve')
    // R3: cast single 火球
    const r3Orb = view().battle!.hand.find((c) => c.baseName === '火球') ?? view().battle!.hand.find((c) => !c.disabled)!
    act(r3Orb.id)
    act('resolve')
    // R4: verify classroom(view()) prunes stale R1 coach, has ZERO data-age="0", ZERO "火球划掉了", empty sr-say
    assert.equal(view().battle!.round, 4)
    const r4Html = classroom(view())
    assert(!r4Html.includes('火球划掉了'), 'P1-1: L6 R4 绝不可继续显示 R1 过期预报「火球划掉了」')
    assert(!r4Html.includes('data-age="0"'), 'P1-1: 无本轮新指引时不得把旧上文当作 data-age="0" 金边当前句')
    assert(r4Html.includes('data-cl="sr-say"></span>'), 'P1-1: 无本轮新指引时 aria-live 播报须为空')
    assert(r4Html.includes('data-age="1"'), 'P1-1: 规则上文须保持静默淡化历史样式')
    assert(!pruneStaleActionBubbles(6, 4), 'P1-1: 渲染后已无残留过期行动气泡')

    // 5e. P1-3: L4 help cleared by cast & warn/undo always overrides help
    act('title')
    act('new')
    act('begin')
    for (let step = 0; step < 20 && view().academy?.lesson !== 4; step++) {
      const v = view()
      if (v.academy?.scene === 'predict') {
        for (const idx of v.academy.prediction!.next) act('guess:' + idx)
        act('guess:done')
        continue
      }
      if (!v.academy?.seen?.includes(v.academy!.lesson)) act('seen')
      if (v.academy!.lesson === 3 && v.battle!.round === 1) {
        act(v.battle!.hand.find((c) => c.baseName === '寒冰锥')!.id)
        act('resolve')
        continue
      }
      for (let k = 0; k < 4; k++) {
        const c = view().battle!.hand.find((x) => !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    }
    assert.equal(view().academy!.lesson, 4)
    act('seen')
    act('mentor')
    assert.equal(view().academy!.help, true)
    assert(classroom(view()).includes(LESSON_HELP[4]))
    // Cast arrow then ice (late ice) -> help must auto-clear and warn must take over immediately
    act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
    assert.equal(view().academy!.help, false, 'P1-3: L4 排牌后须自动清除 help')
    act(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.id)
    assert.equal(view().tutorialGuide!.tone, 'warn')
    const l4AfterHelpHtml = classroom(view())
    assert(l4AfterHelpHtml.includes('冰封排晚了') && l4AfterHelpHtml.includes('data-kind="warn"'), 'P1-3: 排错牌后警告须立刻接管')

    // 5f. P1-2: Exhaustive all 120 permutations of L9 5-card book!
    // Advance to L9 sort screen
    for (let step = 0; step < 40 && view().academy?.lesson !== 9; step++) {
      const v = view()
      const s = v.academy?.scene
      if (s === 'review') act('prepare')
      else if (s === 'sort') {
        if (v.academy!.lesson === 6) {
          act('slot:3')
          act('slot:1')
        }
        act('fight')
      } else if (s === 'loot') act('take:2')
      else if (s === 'forge') {
        act('place')
        act('combine')
      } else if (s === 'result') act('next')
      else if (s === 'fight') {
        if (!v.academy!.seen?.includes(v.academy!.lesson)) act('seen')
        const b = v.battle!
        const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
        if (cnt && b.enemies.some((e) => !e.defeated && e.intents.some((i) => i.tier !== '物理'))) act(cnt.id)
        for (let k = 0; k < 4; k++) {
          const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
          if (c) act(c.id)
        }
        act('resolve')
      }
    }
    assert.equal(view().academy!.lesson, 9)
    assert.equal(view().academy!.scene, 'sort')
    const baseOrder = view().academy!.pages.map((p) => p.uid)
    assert.equal(baseOrder.length, 5)
    // Generate all 120 permutations of [0,1,2,3,4]
    const perms: number[][] = []
    const gen = (arr: number[], l: number) => {
      if (l === arr.length) {
        perms.push([...arr])
        return
      }
      for (let i = l; i < arr.length; i++) {
        ;[arr[l], arr[i]] = [arr[i], arr[l]]
        gen(arr, l + 1)
        ;[arr[l], arr[i]] = [arr[i], arr[l]]
      }
    }
    gen([0, 1, 2, 3, 4], 0)
    assert.equal(perms.length, 120)

    let thermalOutCounterIn = 0
    let counterGuidedCorrectly = 0
    for (const perm of perms) {
      // Arrange sort book to match perm using slot swaps
      const targetUids = perm.map((idx) => baseOrder[idx])
      for (let i = 0; i < 5; i++) {
        const curUids = view().academy!.pages.map((p) => p.uid)
        const j = curUids.indexOf(targetUids[i])
        if (j !== i) {
          act('slot:' + i)
          act('slot:' + j)
        }
      }
      act('fight')
      act('seen')
      const b0 = view().battle!
      const inWin = b0.hand.map((c) => c.baseName)
      const hasThermal = inWin.includes('热冲击')
      const hasCounter = inWin.includes('法术反制')
      if (!hasThermal && hasCounter) {
        thermalOutCounterIn++
        const g0 = view().tutorialGuide!
        assert.equal(g0.highlightActions[0], 'target:1', 'P1-2: 窗外反制首步默认选①时须先高亮 target:1')
        assert(countHanAndDigits(g0.instruction) <= 22, `P1-2 文案超 22 字: ${g0.instruction}`)
        // Follow cue 1: target ②
        act(g0.highlightActions[0])
        const g1 = view().tutorialGuide!
        const counterId = view().battle!.hand.find((c) => c.baseName === '法术反制')!.id
        assert.equal(g1.highlightActions[0], counterId, 'P1-2: 选定②后须高亮法术反制')
        assert(countHanAndDigits(g1.instruction) <= 22, `P1-2 文案超 22 字: ${g1.instruction}`)
        // Follow cue 2: cast counter -> fireball countered, forecast shield === 12
        act(g1.highlightActions[0])
        assert.equal(view().battle!.forecastData.shield, 12, 'P1-2: 按指引操作后须拦住火球并余 12 盾')
        counterGuidedCorrectly++
      }
      act('prepareAgain')
    }
    assert.equal(thermalOutCounterIn, 36, 'L9 120 种书序中应恰好有 36 种热冲击窗外且反制可用')
    assert.equal(counterGuidedCorrectly, 36, 'P1-2: 36/36 条路径按高亮操作须 100% 拦住火球余 10 盾')
    act('title')
  } finally {
    clearMentorHistory()
    clearBriefingProgress()
    if (!hadDoc) delete (globalThis as Record<string, unknown>).document
    else (globalThis as Record<string, unknown>).document = prevDoc
  }
}

console.log('通过：V10.1 语气宪章/22字红线/堆叠气泡流/无历史弹窗与挡脸卡/L5三点蓄能/L6盾门红卡角标/点屏防穿透/孤立指针自清理与#1136六项P1+幂等栈门禁')
