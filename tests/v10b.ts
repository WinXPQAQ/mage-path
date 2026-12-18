import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { upgradeAcademySave } from '../src/game/academy'
import {
  activeVoiceCount,
  pendingTimerCount,
  playBattleSfx,
  playMentorChirp,
  resetSoundForTest,
  setAudioBackendForTest,
  setBattleSfxObserver,
  setSoundEnabled,
  stopAllSfx,
  stopMentorVoice,
  type BattleSfxEvent,
  type SoundContextLike,
  type SoundGainLike,
  type SoundOscLike,
} from '../src/game/sound'
import { academyScreen } from '../src/ui/academy'
import { classroom } from '../src/ui/classroom'
import {
  CHAR_DELAY_MS,
  COMMA_PAUSE_MS,
  END_PAUSE_MS,
  MentorNarrator,
  charDelayMs,
  clearBriefingProgress,
  getBriefingProgress,
  getMentorStack,
  pushMentorBubble,
  renderBubbleItemsHtml,
  resetBriefingProgressForTest,
  resetMentorHistoryForTest,
  saveBriefingProgress,
} from '../src/ui/mentorDialogue'
import { studyScreen } from '../src/ui/study'
import { quizMessage, quizModalMarkup, testInstallQuizCloseGuard } from '../src/ui/trainingBook'

// =========================================================================
// 1. Phase B1: Voice A Fake-Clock, Throttle, Priority, Suspended/Mute, Utterance-ID Guards
// =========================================================================
{
  let nowMs = 1000
  let audioTime = 0
  let ctxState: 'running' | 'suspended' | 'closed' = 'running'
  let oscCreated = 0
  let periodicWavesCreated = 0
  let lastFilterHz = 0
  let lastFilterQ = 0
  let lastOutGainValue = 1
  const scheduled = new Map<number, { fn: () => void; at: number }>()
  let timerSeq = 0

  const makeParam = (onSet?: (v: number) => void) => {
    const p = {
      value: 1,
      setValueAtTime(v: number) {
        p.value = v
        onSet?.(v)
      },
      exponentialRampToValueAtTime(v: number) {
        p.value = v
      },
      linearRampToValueAtTime(v: number) {
        p.value = v
      },
      cancelScheduledValues() {},
    }
    return p
  }

  const fakeCtx: SoundContextLike = {
    get currentTime() {
      return audioTime
    },
    sampleRate: 48000,
    get state() {
      return ctxState
    },
    destination: { connect: () => ({}) },
    createOscillator(): SoundOscLike {
      oscCreated++
      const osc: SoundOscLike = {
        type: 'sine',
        frequency: makeParam(),
        setPeriodicWave() {},
        connect: (d) => d,
        disconnect() {},
        start() {},
        stop() {},
        onended: null,
      }
      return osc
    },
    createGain(): SoundGainLike {
      const g: SoundGainLike = {
        gain: makeParam((v) => {
          lastOutGainValue = v
        }),
        connect: (d) => d,
        disconnect() {},
      }
      return g
    },
    createPeriodicWave(real: Float32Array, imag: Float32Array) {
      periodicWavesCreated++
      assert.equal(real.length, 8)
      assert(Math.abs(imag[1] - 1) < 1e-4 && Math.abs(imag[3] - -0.052) < 1e-4, '须使用试听 A 谐波系数')
      return {} as PeriodicWave
    },
    createBiquadFilter() {
      return {
        type: 'bandpass',
        frequency: makeParam((v) => {
          lastFilterHz = v
        }),
        Q: makeParam((v) => {
          lastFilterQ = v
        }),
        connect: (d) => d,
        disconnect() {},
      }
    },
  }

  const fakeTimers = {
    setTimeout(fn: () => void, ms: number) {
      const id = ++timerSeq
      scheduled.set(id, { fn, at: nowMs + ms })
      return id
    },
    clearTimeout(id: unknown) {
      scheduled.delete(Number(id))
    },
  }

  const advanceMs = (ms: number) => {
    const target = nowMs + ms
    while (true) {
      let nextId: number | undefined
      let nextAt = Infinity
      for (const [id, item] of scheduled) {
        if (item.at <= target && item.at < nextAt) {
          nextAt = item.at
          nextId = id
        }
      }
      if (nextId === undefined) break
      const item = scheduled.get(nextId)!
      scheduled.delete(nextId)
      const dt = Math.max(0, item.at - nowMs)
      nowMs = item.at
      if (ctxState === 'running') audioTime += dt / 1000
      item.fn()
    }
    const rem = Math.max(0, target - nowMs)
    nowMs = target
    if (ctxState === 'running') audioTime += rem / 1000
  }

  const events: BattleSfxEvent[] = []
  setAudioBackendForTest({
    nowMs: () => nowMs,
    createContext: () => fakeCtx,
    setTimeout: fakeTimers.setTimeout,
    clearTimeout: fakeTimers.clearTimeout,
  })
  resetSoundForTest(true)
  setBattleSfxObserver((ev) => events.push(ev))

  try {
    // 1a. Pacing delays: 42ms normal, +165ms comma, +365ms period
    assert.equal(charDelayMs('火'), CHAR_DELAY_MS)
    assert.equal(charDelayMs('，'), CHAR_DELAY_MS + COMMA_PAUSE_MS)
    assert.equal(charDelayMs('。'), CHAR_DELAY_MS + END_PAUSE_MS)

    // 1b. Voice A single chirp synthesis + 80ms throttle
    assert.equal(playMentorChirp({ charIndex: 1 }), true)
    assert.equal(periodicWavesCreated, 1)
    assert.equal(lastFilterHz, 440)
    assert(Math.abs(lastFilterQ - 0.58) < 1e-4)
    // Within 80ms -> dropped/merged
    nowMs += 55
    assert.equal(playMentorChirp({ charIndex: 3 }), false)
    // After >=80ms -> plays
    advanceMs(35)
    assert.equal(playMentorChirp({ charIndex: 3, sentenceEnd: true }), true)

    // 1c. Suspended / fast / reduced / muted -> strictly silent
    ctxState = 'suspended'
    nowMs += 120
    assert.equal(playMentorChirp({ charIndex: 5 }), false, '挂起期间导师短音须跳过不发声')
    setSoundEnabled(false)
    assert.equal(lastOutGainValue, 0, '挂起关音须将末端增益置 0')
    ctxState = 'running'
    setSoundEnabled(true)
    nowMs += 120
    assert.equal(playMentorChirp({ fast: true }), false, '2× 模式下导师须静读')
    assert.equal(playMentorChirp({ reduced: true }), false, '减弱动态下导师须静读')

    // 1d. Priority 0 yields to battle SFX, active sources strictly <= 8
    stopAllSfx()
    advanceMs(200)
    assert.equal(playMentorChirp({ charIndex: 1 }), true)
    assert.equal(activeVoiceCount(), 1)
    const kinds = ['hit', 'heavy_hit', 'block_absorb', 'shield_break', 'counter', 'heal', 'intercept'] as const
    for (const k of kinds) {
      playBattleSfx(k, { element: '火' })
      assert(activeVoiceCount() <= 8, `混战时真实声源不得超 8（实测 ${activeVoiceCount()}）`)
    }
    // When full at 8 battle sources, mentor chirp drops gracefully
    nowMs += 100
    if (activeVoiceCount() >= 8) {
      assert.equal(playMentorChirp({ charIndex: 7 }), false, '战斗满 8 源时导师须让位')
    }
    stopAllSfx()
    assert.equal(activeVoiceCount(), 0)

    // 1e. MentorNarrator manual turn-page: 1st tap completes & stops voice/timers, 2nd tap advances, skip adds 0 sources
    resetMentorHistoryForTest()
    let shown = ''
    let st: 'idle' | 'typing' | 'waiting' = 'idle'
    const announced: string[] = []
    const narrator = new MentorNarrator({
      onText: (vis, _full, state) => {
        shown = vis
        st = state
      },
      onAnnounce: (full) => announced.push(full),
      isFast: () => false,
      isReduced: () => false,
      isAutoRead: () => false,
      timers: fakeTimers,
    })

    const beforeOsc = oscCreated
    const line1 = '金框里，这三张能用。'
    const p1 = narrator.speakLine(line1, { waitForUser: true })
    assert.equal(announced.length, 1, '读屏应整句播报一次')
    assert.equal(announced[0], line1)
    assert.equal(st, 'typing')
    assert.equal(shown, '金')
    assert.equal(oscCreated - beforeOsc, 1, '首汉字触发 1 次短音')

    // Advance 2 chars (框, 里) -> 3rd Han char triggers 2nd chirp (>= 80ms)
    advanceMs(84)
    assert.equal(shown, '金框里')
    assert.equal(oscCreated - beforeOsc, 2)

    // First tap while typing completes line immediately, cancels timers, stops voice, stays waiting
    const tap1 = narrator.tap()
    assert.equal(tap1, 'completed')
    assert.equal(shown, line1)
    assert.equal(st, 'waiting')
    const oscAfterTap1 = oscCreated
    advanceMs(500)
    assert.equal(oscCreated, oscAfterTap1, '补齐后不得再产生迟到短音')

    // Second tap advances
    let resolvedOutcome = ''
    p1.then((o) => (resolvedOutcome = o))
    const tap2 = narrator.tap()
    assert.equal(tap2, 'advanced')
    await p1
    assert.equal(resolvedOutcome, 'next')

    // Skip immediately halts with 0 extra sources and 0 timers
    const oscBeforeSkip = oscCreated
    const p2 = narrator.speakLine('第二句待跳过。', { waitForUser: true })
    assert.equal(oscCreated - oscBeforeSkip, 1)
    const oscAtSkip = oscCreated
    narrator.skip()
    const skipRes = await p2
    assert.equal(skipRes, 'skip')
    advanceMs(600)
    assert.equal(oscCreated, oscAtSkip, '跳过后新增声源须为 0')
    narrator.dispose()
    stopMentorVoice()
    stopAllSfx()
    assert.equal(pendingTimerCount(), 0)

    // 1f. V10.1 two-track bubble stack deduplication & upward push
    resetMentorHistoryForTest()
    assert.equal(pushMentorBubble(4, 1, '练习靶要打 9 点。伤先落蓝盾，没盾才伤红血。', 'rule'), 'push')
    assert.equal(pushMentorBubble(4, 1, '练习靶要打 9 点。伤先落蓝盾，没盾才伤红血。', 'rule'), 'noop', '重复渲染不得刷堆叠气泡')
    assert.equal(pushMentorBubble(4, 1, '冰封排晚了，盾会掉 9 点。撤回 2 张，先排它。', 'warn'), 'push')
    assert.equal(getMentorStack(4).length, 2)
    const stackHtml = renderBubbleItemsHtml(getMentorStack(4), { lesson: 4, state: 'idle' })
    assert(stackHtml.includes('data-age="1"') && stackHtml.includes('data-age="0"') && stackHtml.includes('warn'), '气泡流须自下而上堆叠并标注 warn')
    // 1g. P1-8: pause() freezes typing & auto-slow-read; silenceCurrent() blocks old-line resume after sound/2x toggle
    let autoFlag = true
    let stPause: 'idle' | 'typing' | 'waiting' = 'idle'
    let visPause = ''
    let autoResolved = false
    const narrPause = new MentorNarrator({
      onText: (vis, _full, state) => {
        visPause = vis
        stPause = state
      },
      isFast: () => false,
      isReduced: () => false,
      isAutoRead: () => autoFlag,
      timers: fakeTimers,
    })
    const oscBeforePause = oscCreated
    const pPause = narrPause.speakLine('先认识「咒」。火焰箭一回合能用好几次。', {
      waitForUser: true,
      allowAutoAdvance: true,
    })
    pPause.then(() => {
      autoResolved = true
    })
    assert.equal(stPause, 'typing')
    assert.equal(oscCreated - oscBeforePause, 1)
    const oscAtPause = oscCreated
    narrPause.pause()
    assert.equal(stPause, 'waiting')
    assert.equal(visPause, '先认识「咒」。火焰箭一回合能用好几次。')
    advanceMs(10000)
    await Promise.resolve()
    assert.equal(oscCreated, oscAtPause, '打开记录抽屉暂停后不得产生任何新导师声源')
    assert.equal(autoResolved, false, '打开记录抽屉期间自动慢读绝不得翻句或关闭抽屉')
    narrPause.resume()
    assert.equal(oscCreated, oscAtPause, '关闭记录抽屉后不得重播当前句声音')
    advanceMs(1600)
    await pPause
    assert.equal(autoResolved, true, '关闭记录抽屉后自动慢读才恢复计时')

    // silenceCurrent() invalidates typing timer even if sound/speed toggles back on mid-line
    autoFlag = false
    const oscBeforeSil = oscCreated
    const pSil = narrPause.speakLine('点下方的牌排到上面，点「施放」才会出手。', {
      waitForUser: true,
      allowAutoAdvance: false,
    })
    assert.equal(oscCreated - oscBeforeSil, 1)
    const oscAtSil = oscCreated
    narrPause.silenceCurrent()
    assert.equal(stPause, 'waiting')
    advanceMs(3000)
    assert.equal(oscCreated, oscAtSil, '句中切静音/2×再切回后旧句不得补响')
    narrPause.tap()
    await pSil
    narrPause.dispose()

    // 1h. P1-9: Briefing progress persistence keyed by (seed, lesson, round)
    resetBriefingProgressForTest()
    assert.equal(getBriefingProgress(42, 4, 1), undefined)
    saveBriefingProgress(42, 4, 1, 2)
    assert.equal(getBriefingProgress(42, 4, 1), 2)
    assert.equal(getBriefingProgress(99, 4, 1), undefined, '不同种子新局不得命中旧档进度')
    clearBriefingProgress(4)
    assert.equal(getBriefingProgress(42, 4, 1), undefined)
  } finally {
    setBattleSfxObserver(null)
    setAudioBackendForTest(null)
    resetSoundForTest(true)
    resetMentorHistoryForTest()
    resetBriefingProgressForTest()
  }
  console.log('通过：V10 B1 导师试听 A 合成/80ms 节流/挂起关音/低优让位/手动翻句与历史去重门禁')
}

// =========================================================================
// 2. Phase B2–B4: L3 Quiz Modal/Unwind/Legacy Sanitization, L4 Dynamic Undo, L5/L6/L7/L8/L9/L10
// =========================================================================
{
  const hadDoc = 'document' in globalThis
  const prevDoc = (globalThis as Record<string, unknown>).document
  if (!hadDoc) {
    ;(globalThis as Record<string, unknown>).document = { baseURI: 'http://127.0.0.1:53673/' }
  }
  try {
  if (view().phase === 'study') act('map')
  if (view().phase !== 'title') act('title')
  act('new')
  act('begin')

  // Fast-forward L1 & L2
  for (let i = 0; i < 6; i++) {
    const v = view()
    if (v.academy!.lesson >= 3) break
    const b = v.battle!
    if (v.academy!.lesson === 1) {
      for (let k = 0; k < Math.min(3, b.round); k++) {
        const c = view().battle!.hand.find((x) => !x.disabled)
        if (c) act(c.id)
      }
      act('resolve')
    } else if (v.academy!.lesson === 2) {
      const orb = b.hand.find((x) => x.baseName === '火球' && !x.disabled)
      if (orb) act(orb.id)
      const arr = view().battle!.hand.find((x) => x.baseName === '火焰箭' && !x.disabled)
      if (arr) act(arr.id)
      act('resolve')
    }
  }

  // L3: R1 cast 1 -> R2 cast -> R2->R3 standalone quiz modal
  assert.equal(view().academy!.lesson, 3)
  act('seen')
  act(view().battle!.hand.find((c) => c.baseName === '寒冰锥')!.id)
  act('resolve')
  assert.equal(view().battle!.round, 2)
  act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
  act('resolve')

  const qv0 = view()
  assert.equal(qv0.academy!.scene, 'predict')
  assert.equal(qv0.battle!.round, 3)
  const qHtml0 = classroom(qv0)
  assert(qHtml0.includes('cl-quiz-modal') && qHtml0.includes('cl-quiz-veil'), 'L3 小测须渲染独立遮罩弹窗')
  assert(!qHtml0.includes('data-action="resolve"'), 'L3 小测弹窗期间不得暴露施放按钮')
  assert(!qHtml0.includes('data-action="cast:'), 'L3 小测弹窗期间底层手牌不得可点')

  // First-slot miss
  act('guess:0')
  assert.equal(view().academy!.wrong, true)
  assert.equal(view().academy!.wrongSlot, 0)
  assert.equal(quizMessage(view()), '这张不在下一窗。上窗停在 ①，往后数三张。')

  // Pick ② then mid-slot miss on ⑤
  act('guess:1')
  assert.equal(view().academy!.wrong, false)
  assert.deepEqual(view().academy!.guess, [1])
  act('guess:4')
  assert.equal(view().academy!.wrong, true)
  assert.equal(view().academy!.wrongSlot, 1)
  assert.deepEqual(view().academy!.guess, [1], '答错须保留有效已选项 [1]')
  assert.equal(quizMessage(view()), '上窗停在 ①，后面三张是 ②③④，再点。')

  // Pick ③ then miss on ①
  act('guess:2')
  act('guess:0')
  assert.equal(view().academy!.wrong, true)
  assert.equal(view().academy!.wrongSlot, 2)
  assert.deepEqual(view().academy!.guess, [1, 2], '答错须保留有效已选项 [1,2]')
  assert.equal(quizMessage(view()), '上窗停在 ①，后面三张是 ②③④，再点。')

  // Toggle picked ② off -> order-independent set-matching removes only ② (keeps ③)
  act('guess:1')
  assert.deepEqual(view().academy!.guess, [2], '再点已选牌 ② 须仅取消自身，保留 ③')
  act('guess:2')
  assert.deepEqual(view().academy!.guess, [])

  // Legacy save corruption check: out-of-window indices (0, 4) must sanitize cleanly while keeping valid member 2!
  const fakeRun = {
    academy: { version: 5 as const, lesson: 3, scene: 'predict' as const, guess: [0, 2, 4], misses: 1 },
    battle: {
      pointer: 1,
      book: [0, 1, 2, 3, 4],
      stats: { thought: 3 },
      windowExtra: 0,
      hand: [],
    },
  } as unknown as Parameters<typeof upgradeAcademySave>[0]
  upgradeAcademySave(fakeRun)
  assert.deepEqual(fakeRun.academy!.guess, [2], '旧档非法窗外索引须清洗，仅留有效成员')

  // Solve correctly (even out-of-order!): stays in predict with quizSolved=true, then guess:done exits ONCE
  act('guess:3')
  act('guess:1')
  act('guess:2')
  assert.equal(view().academy!.scene, 'predict')
  assert.equal(view().academy!.quizSolved, true)
  const solvedModal = quizModalMarkup(view(), '')
  assert(solvedModal.includes('没错，下一窗就是 ②③④。') && !solvedModal.includes('disabled aria-disabled="true"'))
  act('guess:done')
  assert.equal(view().academy!.scene, 'fight')
  assert.equal(view().battle!.round, 3)
  assert.equal(view().battle!.mana, 6)
  assert.equal(view().battle!.queueSize, 0)
  // Finish L3
  for (let k = 0; k < 6 && view().academy!.lesson === 3; k++) {
    for (const c of view().battle!.hand) {
      if (!c.disabled) act(c.id)
    }
    act('resolve')
  }

  // L4: dynamic late-ice loss + drag-to-front guidance (V10.2 P0-3)
  assert.equal(view().academy!.lesson, 4)
  act('seen')
  act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  act(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.id)
  const l4Late = view()
  assert(
    l4Late.tutorialGuide!.instruction.includes('盾掉 9 点') &&
      l4Late.tutorialGuide!.instruction.includes('拖到首位') &&
      l4Late.tutorialGuide!.tone === 'warn',
    `L4 先箭后冰封须报实际掉盾并指引拖到首位：${l4Late.tutorialGuide!.instruction}`,
  )
  // Dragging ice ritual to slot 0 resolves warning immediately!
  act('order:1:0')
  assert(view().tutorialGuide!.instruction.includes('9 点全挡住了') && view().tutorialGuide!.instruction.includes('回合末清空'))
  act('clear')
  act(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.id)
  assert(view().tutorialGuide!.instruction.includes('9 点全挡住了') && view().tutorialGuide!.instruction.includes('回合末清空'))
  // Finish L4
  for (let k = 0; k < 6 && view().academy!.lesson === 4; k++) {
    const b = view().battle!
    const burn = b.hand.find((c) => c.baseName === '燃烬仪式' && !c.disabled)
    if (burn) act(burn.id)
    for (let j = 0; j < 4; j++) {
      const aCard = view().battle!.hand.find((c) => (c.baseName === '火焰箭' || c.baseName === '火球') && !c.disabled)
      if (aCard) act(aCard.id)
    }
    act('resolve')
  }

  // L5: dual horizontal vitals bar rendered (0->8, R2 8->11)
  assert.equal(view().academy!.lesson, 5)
  act('seen')
  act(view().battle!.hand[0].id)
  assert(classroom(view()).includes('vb-trigger') && classroom(view()).includes('→8'), 'L5 首回合须在左上双横条预报 0→8 魔盾')
  // L5: mixed-card queueing + lightning bolt fee accuracy (P1-4):
  // 1) Initial prompt, ward badge tooltip & mentor help must say「同一张咒前两次不涨费」, NEVER「同名咒前两次免费/0费」
  act('resolve')
  const l5InitMsg = view().tutorialGuide!.instruction
  const l5WardHtml = classroom(view())
  assert(
    l5InitMsg.includes('前两次不涨费') && !/同名.*免费|前两次.*0 费/.test(l5InitMsg),
    `L5 开局提示须准确说明前两次不涨费：${l5InitMsg}`,
  )
  assert(
    l5WardHtml.includes('同张咒前两次不涨费') && !/前两次 0 费/.test(l5WardHtml),
    'L5 阵徽说明须改为前两次不涨费',
  )
  act('mentor')
  const l5HelpHtml = classroom(view())
  assert(
    l5HelpHtml.includes('同张咒前两次不涨费') && !/前两次 0 费/.test(l5HelpHtml),
    'L5 请教导师文案须改为前两次不涨费',
  )
  act('mentor')
  // 2) Queue 闪电箭 twice (1, 1, next 2) -> mana 6->5->4, zero fee contradictions
  const l5Arrow = () => view().battle!.hand.find((c) => c.baseName === '火焰箭')!
  const l5Bolt = () => view().battle!.hand.find((c) => c.baseName === '闪电箭')!
  assert.equal(l5Bolt().cost, 1)
  act(l5Bolt().id)
  assert.equal(view().battle!.mana, 5)
  assert.equal(l5Bolt().cost, 1)
  assert(!/同名.*免费|前两次.*0 费/.test(view().tutorialGuide!.instruction))
  act(l5Bolt().id)
  assert.equal(view().battle!.mana, 4)
  assert.equal(l5Bolt().cost, 2)
  act('clear')
  // 3) Mixed queue: 火焰箭 + 闪电箭 + 火焰箭 -> 3rd card is 0 mana & already +3 shield!
  act(l5Arrow().id)
  act(l5Bolt().id)
  act(l5Arrow().id)
  assert.equal(view().battle!.forecastData.shield, 11, 'L5 混排第3张须预报 8→11 魔盾')
  const l5Mixed3 = view().tutorialGuide!.instruction
  assert(
    !l5Mixed3.includes('排第三张时才花 1 费') && l5Mixed3.includes('三出手已加 3 盾') && l5Mixed3.includes('1 费'),
    `L5 混排3张提示须区分每3次加盾与下一支同名咒实费：${l5Mixed3}`,
  )
  act(l5Arrow().id)
  assert.equal(view().battle!.forecastData.shield, 11, 'L5 混排第4张魔盾保持 11')
  assert.equal(view().battle!.mana, 4, 'L5 混排四张实费为 0+1+0+1=2，余 4 魔力')
  act('clear')
  for (let j = 0; j < 3; j++) {
    act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  }
  assert.equal(view().battle!.forecastData.shield, 11, 'L5 次轮三箭须预报 8→11 魔盾')
  for (let k = 0; k < 6 && view().academy!.lesson === 5 && view().academy!.scene === 'fight'; k++) {
    for (let j = 0; j < 5; j++) {
      const c = view().battle!.hand.find((x) => !x.disabled)
      if (c) act(c.id)
    }
    act('resolve')
  }

  // Review -> L6 sort -> L6 fight (test shield gate + 3 orderings)
  assert.equal(view().academy!.scene, 'review')
  act('prepare')
  assert.equal(view().academy!.scene, 'sort')
  act('slot:3')
  act('slot:1')
  act('fight')
  act('seen')
  // Order 1: Counter first -> shield 10->13->10 (or >=10)
  act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
  assert(view().tutorialGuide!.instruction.includes('火球划掉了'))
  // Order 2: Fireball first, no counter -> V10.2 shield 12->5->2 (R1 0% shield break!), NO blocking .cl-gate-card!
  act('clear')
  act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
  assert.equal(view().battle!.forecastData.shield, 2)
  assert.equal(view().battle!.forecastData.hp, 10)
  const l6GateHtml = classroom(view())
  assert(!l6GateHtml.includes('cl-gate-card'), 'V10.1 须彻底移除挡脸 .cl-gate-card')
  assert(
    !l6GateHtml.includes('cl-hist-btn') && !l6GateHtml.includes('cl-history-panel') && !l6GateHtml.includes('menu-history'),
    'V10.1 须彻底移除记录按钮与历史弹窗',
  )
  // P2-3: L6 rescue gives concrete undo-first guidance while 火球 is still queued
  act('rescue')
  const l6Rescued = view()
  assert(
    l6Rescued.tutorialGuide!.instruction.includes('先撤回火球') &&
      l6Rescued.tutorialGuide!.highlightActions[0] === 'undo',
    `L6 救援后队列留有火球时须先指引撤回：${l6Rescued.tutorialGuide!.instruction}`,
  )
  act('undo')
  assert(
    view().tutorialGuide!.highlightActions[0] === view().battle!.hand.find((c) => c.baseName === '法术反制')!.id,
    'L6 撤回火球后须高亮法术反制',
  )
  act('clear')
  // Win L6
  for (let k = 0; k < 8 && view().academy!.lesson === 6 && view().academy!.scene === 'fight'; k++) {
    const b = view().battle!
    if (b.enemies[0].intents.some((i) => i.tier !== '物理')) {
      const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
      if (cnt) act(cnt.id)
    }
    for (let j = 0; j < 4; j++) {
      const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
      if (c) act(c.id)
    }
    act('resolve')
  }

  // L7: pick 火焰箭 (index 2) to prove strict instance isolation in L8!
  assert.equal(view().academy!.scene, 'loot')
  const lootHtml = academyScreen(view())
  assert(lootHtml.includes('挑一张带走') && lootHtml.includes('藏卷'))
  act('take:2') // 火焰箭

  // L8 Exp 0: refine 火焰箭 -> 4->5, 1->2 pages, 8/10->9/10, 书中/导师提供, no 导师封签
  assert.equal(view().academy!.scene, 'forge')
  const f0Html = academyScreen(view())
  assert(f0Html.includes('火焰箭') && f0Html.includes('书中') && f0Html.includes('导师提供') && !f0Html.includes('导师封签'))
  act('place')
  const f0Placed = academyScreen(view())
  const f0Text = f0Placed.replace(/<[^>]+>/g, '')
  assert(f0Text.includes('伤害4→5') && f0Text.includes('单牌1页→2页') && f0Text.includes('8/10→9/10'))
  act('combine')
  assert.equal(view().academy!.scene, 'result')
  act('next')

  // L8 Exp 1: create 热冲击, no ac-temp-dial
  assert.equal(view().academy!.scene, 'forge')
  act('place')
  const f1Placed = academyScreen(view())
  assert(!f1Placed.includes('ac-temp-dial'), 'L8 不得残留旧三按钮拨温小工具')
  act('combine')
  const r1Html = academyScreen(view())
  assert(!r1Html.includes('ac-temp-dial') && r1Html.includes('写篇论文') && r1Html.includes('温差越远伤越高'))
  act('next')

  // L9: swap 热冲击 OUTSIDE first 3 slots to prove out-of-window guidance NEVER tells player to click grey 热冲击!
  assert.equal(view().academy!.lesson, 9)
  assert.equal(view().academy!.scene, 'sort')
  const thIdx = view().academy!.pages.findIndex((p) => p.baseName === '热冲击')
  if (thIdx >= 0 && thIdx < 3) {
    act('slot:' + thIdx)
    act('slot:4')
  }
  const sort9Html = academyScreen(view())
  assert(sort9Html.includes('建议把「热冲击」换进金色首窗'), 'L9 热冲击在窗外时整备页须提示换入金色首窗')
  assert(!sort9Html.includes('aria-disabled="true"'), 'L9 整备页须保留自由开战')
  act('fight')
  act('seen')
  const l9Out = view()
  assert(
    l9Out.tutorialGuide!.instruction.includes('热冲击在下窗') &&
      !l9Out.tutorialGuide!.instruction.includes('排热冲击'),
    `L9 热冲击在窗外时绝不得诱导点灰牌：${l9Out.tutorialGuide!.instruction}`,
  )

  // P1-1: L9 exhaustive depth<=4 check with 火焰箭 + 热冲击 + 法术反制 in window (0 false fireball-cancelled claims)
  act('prepareAgain')
  const thIdx2 = view().academy!.pages.findIndex((p) => p.baseName === '热冲击')
  if (thIdx2 >= 3) {
    const swapOut = view().academy!.pages.slice(0, 3).findIndex((p) => p.baseName !== '火焰箭' && p.baseName !== '法术反制')
    act('slot:' + thIdx2)
    act('slot:' + (swapOut >= 0 ? swapOut : 1))
  }
  act('fight')
  act('seen')
  // Shortest 2-card late-kill repro: 火焰箭->①, 热冲击->②
  act('target:0')
  act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  act('target:1')
  act(view().battle!.hand.find((c) => c.baseName === '热冲击')!.id)
  const l9Late2 = view()
  assert.equal(l9Late2.battle!.enemies[1].intents[0].outcome, 'normal', '晚杀热冲击时②火球照常出手')
  assert(
    l9Late2.tutorialGuide!.instruction.includes('火球会先砸下来') &&
      l9Late2.tutorialGuide!.instruction.includes('把热冲击拖到第一位') &&
      !l9Late2.tutorialGuide!.instruction.includes('泡汤'),
    `L9 晚杀热冲击不得误报火球取消：${l9Late2.tutorialGuide!.instruction}`,
  )
  // Non-reorderable late kill: 2x 火焰箭->② (kills on beat 2 after fireball, no 热冲击 queued)
  act('clear')
  act('target:1')
  act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  const l9LateArrows = view()
  assert.equal(l9LateArrows.battle!.enemies[1].intents[0].outcome, 'normal')
  assert(
    !l9LateArrows.tutorialGuide!.instruction.includes('泡汤') &&
      !l9LateArrows.tutorialGuide!.instruction.includes('把热冲击拖到第一位'),
    `L9 双箭晚杀不得误报取消或让玩家拖不存在的热冲击：${l9LateArrows.tutorialGuide!.instruction}`,
  )
  // Wrong-target 法术反制 (P1-1 #949): target ① + 火焰箭 + 法术反制 -> must NOT promise drag-to-first blocks ②!
  act('clear')
  act('target:0')
  act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
  const l9WrongCnt = view()
  assert(
    !l9WrongCnt.tutorialGuide!.instruction.includes('拖到第一位') &&
      !l9WrongCnt.tutorialGuide!.instruction.includes('撤回') &&
      l9WrongCnt.tutorialGuide!.instruction.includes('指着 ①') &&
      l9WrongCnt.tutorialGuide!.instruction.includes('撤下') &&
      l9WrongCnt.tutorialGuide!.instruction.includes('点 ②'),
    `L9 反制选错目标①时须改引导撤下并点②重排：${l9WrongCnt.tutorialGuide!.instruction}`,
  )
  // Correct-target 法术反制 (target ② at index 1) -> DOES recommend drag-to-first AND order:1:0 actually cancels ②!
  act('undo')
  act('target:1')
  act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
  assert(
    view().tutorialGuide!.instruction.includes('把反制拖到第一位'),
    `L9 反制对②排后位时须建议拖到第一位：${view().tutorialGuide!.instruction}`,
  )
  act('order:1:0')
  assert.equal(view().battle!.enemies[1].intents[0].outcome, 'cancelled_counter')

  // Full DFS depth<=4 over L9 round 1: ZERO false cancel claims AND 100% of "拖到第一位" advice actually blocks ②
  act('clear')
  let l9Checked = 0
  let l9FalseCancel = 0
  let l9BadReorder = 0
  const walkL9 = (depth: number) => {
    const cur = view()
    const b9 = cur.battle!
    const wIntent = b9.enemies[1]?.intents[0]
    const msg9 = cur.tutorialGuide?.instruction ?? ''
    l9Checked++
    if (wIntent?.outcome === 'normal' && /泡汤|发不出|火球拦住了/.test(msg9)) {
      l9FalseCancel++
    }
    if (msg9.includes('拖到第一位')) {
      const spell = msg9.includes('热冲击') ? '热冲击' : '法术反制'
      const j = b9.queue.findIndex((c) => c.baseName === spell)
      if (j <= 0) {
        l9BadReorder++
      } else {
        act('order:' + j + ':0')
        const blocked = view().battle!.enemies[1]?.intents[0]?.outcome !== 'normal'
        act('order:0:' + j)
        if (!blocked) l9BadReorder++
      }
    }
    if (depth >= 4) return
    const usable = b9.hand.filter((c) => !c.disabled)
    for (const c of usable) {
      for (const tgt of [0, 1]) {
        act('target:' + tgt)
        const beforeQ = view().battle!.queueSize
        act(c.id)
        if (view().battle!.queueSize > beforeQ) {
          walkL9(depth + 1)
          act('undo')
        }
      }
    }
  }
  walkL9(0)
  assert(l9Checked >= 300 && l9FalseCancel === 0, `L9 全量枚举(${l9Checked}态)零误报取消，实际误报 ${l9FalseCancel}`)
  assert.equal(l9BadReorder, 0, `L9 全部「拖到第一位」建议须 100% 实测拦住②火球，实际失效 ${l9BadReorder}`)
  act('clear')

  // Win L9
  for (let k = 0; k < 10 && view().academy!.lesson === 9 && view().academy!.scene === 'fight'; k++) {
    const b = view().battle!
    if (!b.enemies[1].defeated) act('target:1')
    const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
    if (cnt && b.enemies.some((e) => !e.defeated && e.intents.some((i) => i.tier !== '物理'))) act(cnt.id)
    for (let j = 0; j < 5; j++) {
      const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
      if (c) act(c.id)
    }
    act('resolve')
  }

  // L10: silent without mentor click; help appears only on click; graduation shows 5 张（9 页）+ 选赠礼
  assert.equal(view().academy!.lesson, 10)
  act('fight')
  act('seen')
  assert.equal(view().tutorialGuide!.instruction, '', 'L10 未点请教时不主动提示')
  act('mentor')
  assert(view().tutorialGuide!.instruction.length > 0, 'L10 主动点请教时给出动态提示')

  // Win L10 -> Pass -> Graduate (verify L7 loot 火焰箭 still intact in collection!)
  for (let k = 0; k < 14 && view().academy?.scene === 'fight'; k++) {
    const b = view().battle!
    if (b.enemies[0].intents.some((i) => i.tier !== '物理')) {
      const cnt = b.hand.find((c) => c.baseName === '法术反制' && !c.disabled)
      if (cnt) act(cnt.id)
    }
    for (let j = 0; j < 5; j++) {
      const c = view().battle!.hand.find((x) => x.baseName !== '法术反制' && !x.disabled)
      if (c) act(c.id)
    }
    act('resolve')
  }
  assert.equal(view().academy!.scene, 'pass')
  const passHtml = academyScreen(view())
  assert(passHtml.includes('5 张（9 页）') && passHtml.includes('选赠礼 →'), '毕业页须标明 5 张（9 页）与选赠礼按钮')
  act('graduate')
  assert.equal(view().phase, 'gift')
  assert(
    view().gift!.bookPreview.collection.some((c) => c.baseName === '火焰箭'),
    'L7 所选火焰箭战利品须完好留在藏卷，未被 L8 融合消耗',
  )

  act('title')

  // =========================================================================
  // 3. V10 #922 退回项门禁：选域反向dropName(200种子) / 正式书房全量落点 / 小测①方位统一
  // =========================================================================
  const prevSearch = typeof location !== 'undefined' ? location.search : ''
  const setTestSeed = (s: number) => {
    if (typeof location !== 'undefined') location.search = '?seed=' + s
  }
  try {
  let seekTotal = 0
  let seekMismatches = 0
  for (let seed = 1; seed <= 200; seed++) {
    act('title')
    setTestSeed(seed)
    act('expedition')
    const g = view().gift!
    const instant = g.offers.find((o) => !o.needsPending) ?? g.offers[0]
    act(instant.actionId)
    if (view().phase === 'gift') continue
    assert.equal(view().phase, 'realm')
    for (const rc of view().realmOffers ?? []) {
      const lead = rc.recipes[0]
      if (rc.headlineStatus === 'seek') {
        seekTotal++
        const expected = lead.dropName
        if (!expected || rc.shortGain !== `寻 ${expected}` || !rc.headline.startsWith(`可寻${expected}`)) {
          seekMismatches++
        }
      }
    }
  }
  assert(seekTotal >= 250 && seekMismatches === 0, `200种子选域可寻短签须 0 错配（共 ${seekTotal}，错 ${seekMismatches}）`)

  // Formal study fusion preview destination parity across all valid ordered pairs + single quota badge
  act('title')
  setTestSeed(1)
  act('expedition')
  act(view().gift!.offers.find((o) => !o.needsPending)!.actionId)
  act('realm:0')
  act('study')
  assert.equal(view().phase, 'study')
  const st0 = view().study!
  const allCards0 = [...st0.book, ...st0.collection]
  let pairsChecked = 0
  let destMismatches = 0
  for (const base of allCards0) {
    for (const mat of allCards0) {
      if (base.uid === mat.uid) continue
      act('select:' + base.uid)
      act('book:material')
      act('select:' + mat.uid)
      const vNow = view()
      const fp = vNow.study!.fusionPreview
      if (!fp || !fp.valid || !fp.product) continue
      pairsChecked++
      const bookIds = vNow.study!.book.map((c) => c.uid)
      const postBook = bookIds.filter((id) => id !== mat.uid)
      const expectedIdx = fp.willOverflow ? -1 : postBook.indexOf(base.uid)
      if (fp.resultBookIndex !== expectedIdx) destMismatches++
      const html = studyScreen(vNow, '')
      const slotChar = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'][expectedIdx]
      if (expectedIdx >= 0) {
        assert(html.includes(`成品入书${slotChar}`), `书房预览须标明「成品入书${slotChar}」`)
      } else if (fp.willOverflow) {
        assert(html.includes('超容，成品将收入藏卷'), '超容预览须标明超容入藏')
      } else {
        assert(html.includes('成品留在藏卷'), '藏卷主牌须标明留在藏卷')
      }
      assert(!html.includes('sb-fquota'), '魔力之地融合额度只在顶栏显示一次，不得在融合面板重复')
    }
  }
  assert(pairsChecked >= 10 && destMismatches === 0, `书房全量有效配对落点须 0 错配（共 ${pairsChecked}，错 ${destMismatches}）`)

  // P2-1: L3 quiz modal unifies ① at bottom (6 o'clock) clockwise matching opening & push ring
  act('map')
  act('title')
  act('new')
  act('begin')
  for (let s = 1; s <= 2; s++) {
    act('seen')
    for (let k = 0; k < 6 && view().academy!.lesson === s; k++) {
      for (const c of view().battle!.hand) {
        if (!c.disabled) act(c.id)
      }
      act('resolve')
    }
  }
  act('seen')
  act(view().battle!.hand.find((c) => c.baseName === '寒冰锥')!.id)
  act('resolve')
  act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
  act('resolve')
  assert.equal(view().academy!.scene, 'predict')
  const qzHtml = quizModalMarkup(view(), '<button data-cl="sound">S</button>')
  assert(
    qzHtml.includes('data-qz-idx="0"') && qzHtml.includes('--x:50.00%;--y:85.25%'),
    'L3 小测弹窗①须统一在正下方（6点方向），与开场环及推环一致',
  )
  assert(qzHtml.includes('transform="rotate(180 200 200)"'), 'L3 小测弧线与箭头须同步顺时针旋转 180°')
  act('title')

  // P1-5 (#949): Pointer-lifecycle tracking blocks late same-gesture click after 480ms while passing new taps/distant/keyboard
  {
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
    ;(globalThis as Record<string, unknown>).window = {
      setTimeout: (fn: () => void, ms: number) => {
        timers.set(++tid, [clock + ms, fn])
        return tid
      },
      clearTimeout: mockClear,
    }
    ;(globalThis as Record<string, unknown>).clearTimeout = mockClear
    Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true })
    const docObj = (globalThis as Record<string, unknown>).document as Record<string, unknown>
    docObj.addEventListener = (k: string, fn: (ev: unknown) => void) => {
      if (!listeners.has(k)) listeners.set(k, new Set())
      listeners.get(k)!.add(fn)
    }
    docObj.removeEventListener = (k: string, fn: (ev: unknown) => void) => {
      listeners.get(k)?.delete(fn)
    }
    const dispatch = (
      atMs: number,
      type: string,
      opts: { x: number; y: number; pid?: number; raw?: number; detail?: number },
    ) => {
      clock = atMs
      for (const [id, [due, fn]] of Array.from(timers)) {
        if (clock >= due) {
          timers.delete(id)
          fn()
        }
      }
      let prevented = false
      for (const fn of Array.from(listeners.get(type) ?? [])) {
        fn({
          type,
          clientX: opts.x,
          clientY: opts.y,
          pointerId: opts.pid,
          timeStamp: opts.raw ?? atMs,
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
    try {
      // Case 1: Velune late-4 (down 311.9, up 478.7, late click 515.9) -> ALL 3 blocked!
      clock = 0
      testInstallQuizCloseGuard(268, 654)
      assert.equal(dispatch(311.9, 'pointerdown', { x: 268, y: 654, pid: 9 }), true)
      assert.equal(dispatch(478.7, 'pointerup', { x: 268, y: 654, pid: 9, raw: 473.9 }), true)
      assert.equal(dispatch(515.9, 'click', { x: 268, y: 645, pid: 9, raw: 473.9 }), true, '同源迟到 click 须被拦截')
      // Subsequent deliberate tap (pid=10 at 540ms) -> passes!
      assert.equal(dispatch(540, 'pointerdown', { x: 268, y: 645, pid: 10 }), false)
      assert.equal(dispatch(555, 'pointerup', { x: 268, y: 645, pid: 10 }), false)
      assert.equal(dispatch(556, 'click', { x: 268, y: 645, pid: 10 }), false, '后续主动新触必须放行')

      // Case 2: Velune solo-2 (down 326.6, up 455.8, late click 489.3) -> ALL 3 blocked!
      clock = 0
      testInstallQuizCloseGuard(268, 654)
      assert.equal(dispatch(326.6, 'pointerdown', { x: 268, y: 654, pid: 9 }), true)
      assert.equal(dispatch(455.8, 'pointerup', { x: 268, y: 654, pid: 9, raw: 478.1 }), true)
      assert.equal(dispatch(489.3, 'click', { x: 268, y: 645, pid: 9, raw: 478.1 }), true)

      // Case 3: Distant tap & keyboard click during guard -> pass immediately!
      clock = 0
      testInstallQuizCloseGuard(268, 654)
      assert.equal(dispatch(100, 'pointerdown', { x: 100, y: 654, pid: 11 }), false)
      assert.equal(dispatch(110, 'click', { x: 0, y: 0, detail: 0 }), false)
    } finally {
      if (prevWin === undefined) delete (globalThis as Record<string, unknown>).window
      else (globalThis as Record<string, unknown>).window = prevWin
      Object.defineProperty(globalThis, 'performance', { value: prevPerf, configurable: true })
      ;(globalThis as Record<string, unknown>).clearTimeout = prevClear
      delete docObj.addEventListener
      delete docObj.removeEventListener
    }
  }

  console.log(
    `通过：V10 B2–B4 及 #922/#949 终验退回全量门禁（选域 ${seekTotal} 项 0 错、书房 ${pairsChecked} 对落点 0 错、L9 全量 ${l9Checked} 态 0 误报且调序 100% 生效、L5 不涨费口径与 L3 指针全周期防穿透）`,
  )
  } finally {
    if (typeof location !== 'undefined') location.search = prevSearch
  }
  } finally {
    if (!hadDoc) delete (globalThis as Record<string, unknown>).document
    else (globalThis as Record<string, unknown>).document = prevDoc
  }
}
