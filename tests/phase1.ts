import assert from 'node:assert/strict'
import { act, view } from '../src/game/api'
import { card, cardView } from '../src/game/cards'
import { attack, battleHand, enemy, enemyIntents, enqueue, guard, previewIntents, queueView, resolve, startBattle, undo } from '../src/game/combat'
import { makeAtlas } from '../src/game/atlas'
import { biomes } from '../src/game/biomes'
import { sequence } from '../src/ui/clashCards'
import { effects, essentials, glyphRow } from '../src/ui/spellFace'
import { trainingRun } from './academy'

const stats = { mana: 6, purity: 0, thought: 3, memory: 10, shield: 22 }

// 1. §1.1 Velune 7 targeted forecast cases (hard assertion: errors === 0)
{
  const hits = (s: { before?: { block: number; shield: number; hp: number }; after?: { block: number; shield: number; hp: number } }) =>
    (['block', 'shield', 'hp'] as const).map((k) => s.before![k] - s.after![k])
  const SAVE_KEY_P1 = 'mage-path.expedition.v1'
  const p1Loaders = [
    () => import('../src/game/api.ts?p1-7-0'),
    () => import('../src/game/api.ts?p1-7-1'),
    () => import('../src/game/api.ts?p1-7-2'),
    () => import('../src/game/api.ts?p1-7-3'),
    () => import('../src/game/api.ts?p1-7-4'),
    () => import('../src/game/api.ts?p1-7-5'),
    () => import('../src/game/api.ts?p1-7-6'),
  ] as const
  let errors = 0
  let caseIdx = 0
  for (const [seed, lane, castName, expectedAttack] of [
    [14, 0, '', 6],
    [14, 0, '火焰箭', 8],
    [1, 0, '', 10],
    [1, 0, '火焰箭', 6],
    [21, 1, '', 8], // Phase 3A 星象仪偶 R1 护仪+摆锤 8（当轮未失血则在 R2 首击触发校准）
    [24, 2, '斥力壁垒', 6],
    [17, 0, '', 11],
  ] as const) {
    location.search = '?seed=' + seed
    if (view().phase !== 'title') {
      if (view().phase === 'battle') {
        act('retreat')
        if (view().phase === 'battle') act('retreat')
      }
      if (view().phase !== 'title') act('title')
    }
    act('expedition')
    // Emulate exact v1 legacy atlas for those 7 directional seed fixtures
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY_P1)!)
    delete raw.plan
    delete raw.gift
    delete raw.origin
    raw.floors = makeAtlas(seed, biomes)
    raw.phase = 'map'
    localStorage.setItem(SAVE_KEY_P1, JSON.stringify(raw))
    const mod = await p1Loaders[caseIdx++]()
    mod.act('continue')
    mod.act('node:s0-' + lane)
    if (castName) {
      const c = mod.view().battle!.hand.find((x) => x.baseName === castName)!
      mod.act(c.id)
    }
    const b = mod.view().battle!
    const e = b.enemies[0]
    const i = e.intents.find((x) => x.kind === 'attack')!
    const html = sequence(b)
    const seg = html.split(`data-e="0-${i.index}"`)[1].split('data-e="')[0]
    const label = seg
      .replace(/<img[^>]*>/g, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/g, '')
      .match(/data-icon="dmg"[^>]*>([^<]+)<\/span>/)![1]
      .trim()
    assert.equal(label, String(i.effectiveValue))
    const strike = (x: { side: string; sourceIndex?: number; intentIndex?: number }) =>
      x.side === 'enemy' && x.sourceIndex === 0 && x.intentIndex === i.index
    const projected = b.timeline.find(strike)!
    mod.act('resolve')
    const end = mod.view().battle!
    const actual = end.last.find(strike)!
    assert.deepEqual(hits(projected), hits(actual))
    assert.equal(hits(actual).reduce((a, z) => a + z, 0), expectedAttack)
    assert.equal(end.shield, b.forecastData.shield)
    if (Number(label) !== expectedAttack) errors++
    mod.act('retreat')
    if (mod.view().phase === 'battle') mod.act('retreat')
    mod.act('title')
    act('title')
  }
  assert.equal(errors, 0, 'Velune 7 定向预报用例必须全零偏差')
}

// 2. §1.1 Fire Realm dual-enemy case: 灰烬盾卫 + 火焰小鬼 (temp 2), 火焰箭 → 火花弹 6×2 & 22→3, undo → 6 & 22→9
{
  const book = ['斥力壁垒', '火焰箭', '烈焰封锁', '火球'].map((n, i) => card(n, 'f' + i))
  const warden = enemy('灰烬盾卫', 'golem', 20, [[attack('熔岩挥击', 7), guard('焦炭举盾', 7)]])
  const imp = enemy('火焰小鬼', 'wisp', 26, [
    [{ name: '鼓风升温', kind: 'charge', value: 0, element: '火', tier: '咒', trait: 'heat' }, attack('火花弹', 5, '火')],
  ])
  const b = startBattle(book, stats, 10, [warden, imp], 1, '火')
  b.temperature = 2
  b.target = 1
  assert(enqueue(b, 'f1')) // 火焰箭
  const [wIntents, iIntents] = previewIntents(b)
  assert.equal(wIntents[0].effectiveValue, 7)
  assert.equal(wIntents[1].effectiveValue, 7)
  assert.equal(iIntents[0].actualTempDelta, 2)
  assert.equal(iIntents[1].effectiveValue, 6)
  assert.equal(iIntents[1].effectiveHits, 2)
  const simQueued = structuredClone(b)
  const qBeats = resolve(simQueued)
  assert.equal(simQueued.shield, 3)
  // Verify HTML renders 鼓风升温 +2 (not 0) and 火花弹 6×2
  const fakeView = {
    enemies: [
      { index: 0, label: '灰烬盾卫', defeated: false, hp: 20, maxHp: 20, block: 0, power: 0, intents: wIntents, statuses: [], intent: [], status: '', selected: false, art: 'golem', id: 'target:0' },
      { index: 1, label: '火焰小鬼', defeated: false, hp: 26, maxHp: 26, block: 0, power: 0, intents: iIntents, statuses: [], intent: [], status: '', selected: true, art: 'wisp', id: 'target:1' },
    ],
    queue: [{ seq: 1, uid: 'f1', baseName: '火焰箭', name: '火焰箭', shortEffect: '4伤 · 升温+1', tier: '咒' as const, element: '火' as const, cost: 0, targetIndex: 1, targetName: '火焰小鬼', locked: false, quick: false }],
    hand: [],
    timeline: qBeats,
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0]
  const htmlQueued = sequence(fakeView).replace(/<img[^>]*>/g, '')
  assert.match(htmlQueued, /data-icon="temp_up"[^>]*>\+2<\/span>/, '鼓风升温须显示 +2 而非 0')
  assert.match(htmlQueued, /data-icon="dmg"[^>]*>6×2<\/span>/, '火花弹须实时显示 6×2')
  // Undo 火焰箭 -> 火花弹回到单段 6，余盾 9
  undo(b)
  const [, iUndo] = previewIntents(b)
  assert.equal(iUndo[1].effectiveValue, 6)
  assert.equal(iUndo[1].effectiveHits, 1)
  const simUndo = structuredClone(b)
  resolve(simUndo)
  assert.equal(simUndo.shield, 9)
}

// 3. §1.1 Non-reverse-engineering guard: shield-gate, overkill multi-hit, reflect
{
  const book = ['折射光幕', '火焰箭'].map((n, i) => card(n, 'g' + i))
  // Shield-gate (shield 1 absorbs 15 dmg -> raw attack MUST stay 15)
  const sg = startBattle(book, { ...stats, shield: 1 }, 10, [enemy('铁拳斗奴', 'golem', 50, [[attack('猛击', 15)]])], 1, '')
  assert.equal(enemyIntents(sg, sg.enemies[0])[0].effectiveValue, 19) // 15 + 4 未失血
  // Overkill multi-hit (1 HP, 0 shield vs 6×2 -> raw attack MUST stay 6×2, not 1×1)
  const ok = startBattle(book, { ...stats, shield: 0 }, 1, [enemy('测试怪', 'golem', 50, [[attack('二连', 6, undefined, 2)]])], 1, '')
  const [okMove] = enemyIntents(ok, ok.enemies[0])
  assert.equal(okMove.effectiveValue, 6)
  assert.equal(okMove.effectiveHits, 2)
  // Reflect (折射光幕 bounces 12 dmg back -> raw attack MUST stay 12)
  const rf = startBattle(book, stats, 10, [enemy('测试怪', 'golem', 50, [[attack('重斩', 12)]])], 1, '')
  assert(enqueue(rf, 'g0'))
  assert.equal(enemyIntents(rf, rf.enemies[0])[0].effectiveValue, 12)
}

// 4. §1.2 Same-round delay (counted & played once; origin arrow at skipped beat, real card at new beat), defer, counter, same-face 3 enemies
{
  const book = ['闪电箭', '火焰箭', '接地回路', '法术反制'].map((n, i) => card(n, 'd' + i))
  const e0 = enemy('测试怪', 'golem', 60, [[attack('重击', 9)]])
  e0.status['麻痹'] = 95
  const b = startBattle(book, stats, 10, [e0], 1, '')
  assert(enqueue(b, 'd0')) // 闪电箭 -> triggers delay
  assert(enqueue(b, 'd1')) // 火焰箭 -> occupies beat 2
  const [intents] = previewIntents(b)
  assert.equal(intents[0].outcome, 'delayed')
  assert.deepEqual(intents[0].delayedFromGroups, [1])
  assert.equal(intents[0].actualGroup, 2)
  assert.equal(intents[0].effectiveValue, 9)
  const sim = structuredClone(b)
  const beats = resolve(sim)
  const enemyBeats = beats.filter((x) => x.side === 'enemy')
  assert.equal(enemyBeats.length, 1, '同轮推迟整轮严格只结算一次')
  assert.equal(enemyBeats[0].group, 2)
  assert.equal(sim.shield, 22 - 9)
  const trackHtml = sequence({
    enemies: [{ index: 0, label: '测试怪', defeated: false, hp: 60, maxHp: 60, block: 0, power: 0, intents, statuses: [], intent: [], status: '', selected: true, art: 'golem', id: 'target:0' }],
    queue: [
      { seq: 1, uid: 'd0', baseName: '闪电箭', name: '闪电箭', shortEffect: '6伤 · 麻痹25%', tier: '咒', element: '电', cost: 1, targetIndex: 0, targetName: '测试怪', locked: false, quick: false },
      { seq: 2, uid: 'd1', baseName: '火焰箭', name: '火焰箭', shortEffect: '4伤 · 升温+1', tier: '咒', element: '火', cost: 0, targetIndex: 0, targetName: '测试怪', locked: false, quick: false },
    ],
    hand: [],
    timeline: beats,
    round: 1,
    queueSize: 2,
    field: '',
  } as unknown as Parameters<typeof sequence>[0])
  const originPos = trackHtml.indexOf('data-e-origin="0-0"')
  const secondBluePos = trackHtml.indexOf('data-q="1"')
  const realRedPos = trackHtml.indexOf('data-e="0-0"')
  assert(originPos > 0 && originPos < secondBluePos && secondBluePos < realRedPos, '原拍只留去向箭头，新拍在后拍显示真实红卡')
  const originChunk = trackHtml.slice(originPos, secondBluePos)
  assert(!originChunk.includes('data-icon="dmg"'), '推迟原拍占位不重复显示伤害数字')

  // Cross-round defer (接地回路 with 麻痹 >= 25 pushes attack to next round -> outcome 'deferred' & renders 下轮)
  const deferBook = ['接地回路', '火焰箭'].map((n, i) => card(n, 'fr' + i))
  const deferEnemy = enemy('测试怪', 'golem', 60, [[attack('跨轮重击', 8)]])
  deferEnemy.status['麻痹'] = 30
  const fb = startBattle(deferBook, stats, 10, [deferEnemy], 1, '')
  assert(enqueue(fb, 'fr0'))
  const [fIntents] = previewIntents(fb)
  assert.equal(fIntents[0].outcome, 'deferred', '接地回路跨轮推迟 outcome 须为 deferred')
  const fHtml = sequence({
    enemies: [{ index: 0, label: '测试怪', defeated: false, hp: 60, maxHp: 60, block: 0, power: 0, intents: fIntents, statuses: [], intent: [], status: '', selected: true, art: 'golem', id: 'target:0' }],
    queue: [{ seq: 1, uid: 'fr0', baseName: '接地回路', name: '接地回路', shortEffect: '14伤 · 移至下轮', tier: '式', element: '电', cost: 2, targetIndex: 0, targetName: '测试怪', locked: false, quick: false }],
    hand: [],
    timeline: resolve(structuredClone(fb)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0])
  assert(fHtml.includes('deferred') && fHtml.includes('下轮'), '跨轮推迟须标下轮')

  // Same-face 3 enemies + ally support badge (source -> recipient) + no renumbering after #1 dies
  const trio = [
    enemy('火焰小鬼', 'wisp', 5, [[attack('火花弹', 5, '火')]]),
    enemy('火焰小鬼', 'wisp', 30, [[{ name: '替友覆甲', kind: 'block', value: 5, element: '火', tier: '术', ally: true }]]),
    enemy('火焰小鬼', 'wisp', 30, [[attack('火花弹', 5, '火')]]),
  ]
  const tb = startBattle(book, stats, 10, trio, 1, '')
  trio[2].hp = 15 // lowest HP ratio so #2 supports #3 (index 2)
  const trioIntents = previewIntents(tb)
  assert.deepEqual(trioIntents[1][0].actualTargetIndices, [2])
  const trioBeats = resolve(structuredClone(tb))
  const trioHtml = sequence({
    enemies: trio.map((e, idx) => ({
      index: idx, label: e.name, defeated: false, hp: e.hp, maxHp: e.maxHp, block: 0, power: 0,
      intents: trioIntents[idx], statuses: [], intent: [], status: '', selected: idx === 0, art: 'wisp', id: 'target:' + idx,
    })),
    queue: [],
    hand: [],
    timeline: trioBeats,
    round: 1,
    queueSize: 0,
    field: '',
  } as unknown as Parameters<typeof sequence>[0])
  assert(trioHtml.includes('u-circle') && trioHtml.includes('u-square') && trioHtml.includes('u-tri'), '三敌须有圆①方②三角③几何章')
  assert(trioHtml.includes('cl-upair') && trioHtml.includes('data-source="1"') && trioHtml.includes('data-recipient="2"'), '友方援护须双标出手者与受者')
}

// 5. §1.2 + §1.4 L9 pre-death retarget, in-place cancel (no tail drift), L1/L3/L4/L5/L6 checks
{
  if (view().phase !== 'title') act('title')
  act('new')
  act('begin')
  // L1: cast 2 arrows in R1 -> R2 dynamic prompt
  const a1 = view().battle!.hand[0].id
  act(a1)
  act(a1)
  act('resolve')
  assert.match(view().tutorialGuide!.instruction, /魔力满了，第一支又免费了/)
  // Finish L1
  while (view().academy?.lesson === 1) {
    const c = view().battle!.hand[0]
    while (!view().battle!.hand[0].disabled && !view().battle!.forecastData.victory) act(c.id)
    act('resolve')
  }
  // Finish L2
  while (view().academy?.lesson === 2) {
    for (const name of ['火球', '火焰箭', '火焰箭']) {
      const c = view().battle!.hand.find((x) => x.baseName === name && !x.disabled)
      if (c) act(c.id)
    }
    act('resolve')
  }
  // L3: R1 -> R2 keeps ④⑤① first, asks 4-cast after Fireball; R3 wrong answer ②④③ retains ② and never marks ③ wrong
  assert.equal(view().academy!.lesson, 3)
  act(view().battle!.hand.find((c) => c.baseName === '寒冰锥')!.id)
  act('resolve')
  assert.equal(view().battle!.round, 2)
  assert.doesNotMatch(view().tutorialGuide!.instruction, /三张牌也能排四次/, 'L3 R2 开场先稳定看 ④⑤①，点一次火球后再引导连排火焰箭')
  act(view().battle!.hand.find((c) => c.baseName === '火球')!.id)
  assert.match(view().tutorialGuide!.instruction, /再点 ① 火焰箭——三张牌也能排四次/)
  for (let i = 0; i < 3; i++) act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  act('resolve')
  assert.equal(view().academy!.scene, 'predict')
  // Order-independent set-matching: ② then ④ both accepted, ① rejected while retaining [1, 3]
  act('guess:1')
  act('guess:3')
  assert.equal(view().academy!.wrong, false)
  assert.deepEqual(view().academy!.guess, [1, 3], 'L3 乱序选 ②④ 须直接接受')
  act('guess:0')
  assert.equal(view().academy!.wrong, true)
  assert.deepEqual(view().academy!.guess, [1, 3], 'L3 错答 ① 须保留已选项 [1, 3]，仅标错格 ①')
  assert.equal(view().academy!.wrongSlot, 2)
  assert.equal(view().academy!.wrongPick, 0)
  // Complete by tapping ③, then explicitly confirm 进入第 3 回合
  act('guess:2')
  assert.equal(view().academy!.scene, 'predict')
  assert.equal(view().academy!.quizSolved, true)
  act('guess:done')
  assert.equal(view().academy!.scene, 'fight')
  while (view().academy?.lesson === 3 && view().academy?.scene === 'fight') {
    for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
    act('resolve')
  }
  // L4: 9-dmg 练习击, practice shield 10, both Ice Ritual (0 shield loss) and Burn Ritual (0 HP loss) verified
  assert.equal(view().academy!.lesson, 4)
  assert.equal(view().battle!.enemies[0].intents[0].name, '练习击')
  assert.equal(view().battle!.enemies[0].intents[0].effectiveValue, 9)
  assert.equal(view().battle!.shield, 10)
  // Test Ice Ritual path: blocks all 9 dmg -> shield stays 10, hp stays 10
  act(view().battle!.hand.find((c) => c.baseName === '冰封仪式')!.id)
  assert.equal(view().battle!.forecastData.shield, 10)
  assert.equal(view().battle!.forecastData.hp, 10)
  // Undo & test Burn Ritual path: practice shield absorbs 9 -> shield 1, hp stays 10
  act('undo')
  act(view().battle!.hand.find((c) => c.baseName === '燃烬仪式')!.id)
  assert.equal(view().battle!.forecastData.shield, 1)
  assert.equal(view().battle!.forecastData.hp, 10)
  for (let i = 0; i < 3; i++) act(view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  act('resolve')
  assert.equal(view().academy!.lesson, 5)
  // L5: R1 has 1 card; R2 returns arrows; 2nd arrow cost 0, 3rd arrow cost 1
  assert.equal(view().battle!.bookWindow.totalCards, 1)
  act(view().battle!.hand[0].id)
  act('resolve')
  assert.equal(view().battle!.round, 2)
  const l5Arrow = () => view().battle!.hand.find((c) => c.baseName === '火焰箭')!
  assert.equal(l5Arrow().cost, 0)
  act(l5Arrow().id)
  assert.equal(l5Arrow().cost, 0)
  assert.equal(l5Arrow().castCount, 1)
  act(l5Arrow().id)
  assert.equal(l5Arrow().cost, 1)
  // Finish L5 -> L6 -> L7 -> L8 -> L9
  while (view().academy?.lesson === 5 && view().academy?.scene === 'fight') {
    for (const c of view().battle!.hand) if (!c.disabled) act(c.id)
    act('resolve')
  }
  assert.equal(view().academy!.scene, 'review')
  act('prepare')
  act('slot:3')
  act('slot:1')
  act('fight')
  // L6: V10.2 12 shield vs 7+3 -> R1 leaves 2 shield (0% R1 break); countered -> fireball stays at beat 1, slam advances
  assert.equal(view().academy!.lesson, 6)
  assert.equal(view().battle!.forecastData.shield, 2)
  assert.equal(view().battle!.forecastData.hp, 10)
  act(view().battle!.hand.find((c) => c.baseName === '法术反制')!.id)
  assert.equal(view().battle!.enemies[0].intents[0].cancelKind, 'counter')
  assert.equal(view().battle!.enemies[0].intents[0].cancelledGroup, 1)
  assert.match(view().tutorialGuide!.instruction, /火球划掉了。撞击是物理攻击，反制拦不住/)
  while (view().academy?.lesson === 6 && view().academy?.scene === 'fight') {
    for (const name of ['法术反制', '火球', '燃烬仪式', '火焰箭', '火焰箭', '火焰箭']) {
      const c = view().battle!.hand.find((x) => x.baseName === name && !x.disabled)
      if (c) act(c.id)
    }
    act('resolve')
  }
  // L7 + L8
  act('take:0')
  act('place')
  act('combine')
  act('next')
  act('place')
  act('combine')
  act('next')
  act('fight')
  // L9: target ② 火焰小鬼, queue 热冲击 + 火焰箭 + 火焰箭
  assert.equal(view().academy!.lesson, 9)
  act('target:1')
  act(view().battle!.hand.find((c) => c.baseName === '热冲击')!.id)
  const arrow9 = view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id
  act(arrow9)
  act(arrow9)
  const b9 = view().battle!
  assert.equal(b9.enemies[1].selected, true, '手动选中目标保持在 ②')
  assert.equal(b9.enemies[1].intents[0].outcome, 'cancelled_dead')
  assert.equal(b9.enemies[1].intents[0].cancelledGroup, 1)
  const pBeats9 = b9.timeline.filter((x) => x.side === 'player')
  assert.equal(pBeats9[1].retargetedFrom, 1)
  assert.deepEqual(pBeats9[1].targetIndices, [0])
  assert.equal(pBeats9[2].retargetedFrom, 1)
  assert.deepEqual(pBeats9[2].targetIndices, [0])
  const l9Html = sequence(b9, 9)
  assert(
    l9Html.indexOf('data-e="1-0"') < l9Html.indexOf('data-q="1"'),
    'L9 预死取消的火球须留在原拍（第 1 拍），绝不可漂至追加蓝牌之后',
  )
  assert(l9Html.includes('cl-retarget') && l9Html.includes('转向'), '预死顺延蓝卡须明示转向 ①')
  act('title')
}

// 6. §1.3 Graduation legacy-study block: 3 L7 rewards × 3 path:* = 9 cases ALL rejected (live + post-reload), 5 cards uid/order/collection invariant + Direct expedition positive case + Study Thought real window
{
  const pathsToReject = ['path:thermal', 'path:current', 'path:riposte'] as const
  for (const pick of [0, 1, 2]) {
    trainingRun(pick)
    assert.equal(view().phase, 'map')
    assert.equal(view().points, 1)
    assert(
      !view().choices.some((c) => c.id.startsWith('path:')),
      `毕业奖励 ${pick} 进入 1 层星图后绝不可出现旧起始研习入口`,
    )
    act('study')
    const snapBefore = {
      bookUids: view().study!.book.map((c) => c.uid),
      bookNames: view().study!.book.map((c) => c.baseName),
      colUids: view().study!.collection.map((c) => c.uid),
      thoughtNote: view().study!.stats.find((s) => s.key === 'thought')!.windowNote,
    }
    assert.equal(snapBefore.bookUids.length, 5)
    assert.match(snapBefore.thoughtNote!, /实效窗 3→4/, '5 张毕业书升思维力须显示实效窗 3→4')
    act('map')
    // Live rejection of all 3 path:* actions
    for (const pathAction of pathsToReject) {
      act(pathAction)
      assert.equal(view().phase, 'map')
      assert(!view().choices.some((c) => c.id.startsWith('path:')))
    }
    act('study')
    assert.deepEqual(view().study!.book.map((c) => c.uid), snapBefore.bookUids)
    assert.deepEqual(view().study!.collection.map((c) => c.uid), snapBefore.colUids)
    act('map')
    // Reload-proof rejection of all 3 path:* actions
    const reloadLoaders = [
      () => import('../src/game/api.ts?grad-block-reload-0'),
      () => import('../src/game/api.ts?grad-block-reload-1'),
      () => import('../src/game/api.ts?grad-block-reload-2'),
    ] as const
    const reloaded = await reloadLoaders[pick]()
    reloaded.act('continue')
    assert.equal(reloaded.view().phase, 'map')
    assert(!reloaded.view().choices.some((c) => c.id.startsWith('path:')))
    for (const pathAction of pathsToReject) {
      reloaded.act(pathAction)
    }
    reloaded.act('study')
    assert.deepEqual(reloaded.view().study!.book.map((c) => c.uid), snapBefore.bookUids)
    assert.deepEqual(reloaded.view().study!.collection.map((c) => c.uid), snapBefore.colUids)
    reloaded.act('map')
    act('title')
  }

  // Direct expedition now enters Mentor Gift -> 3-Choose-1 Realm -> Map (ZERO legacy path:*) + capped Thought window check
  location.search = '?seed=42'
  act('expedition')
  assert.equal(view().phase, 'gift')
  act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
  assert.equal(view().phase, 'realm')
  act('realm:0')
  assert.equal(view().phase, 'map')
  assert.equal(view().points, 1)
  assert.deepEqual(view().choices.filter((c) => c.id.startsWith('path:')), [], 'Phase 2A 新局彻底下线旧起始研习')
  act('study')
  const directThought = view().study!.stats.find((s) => s.key === 'thought')!
  assert.match(directThought.windowNote!, /实效窗 3→3（当前书长上限）/, '4 张直攀书升思维力须明示受当前书长上限')
  act('map')
  act('title')

  // 7. §1.3 First-encounter single-sentence hint for 魔力之地 (camp) and 异域裂隙 (rift)
  const reachNodeKind = (targetKind: 'camp' | 'rift') => {
    for (let seed = 1; seed <= 30; seed++) {
      location.search = '?seed=' + seed
      act('expedition')
      act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
      act('realm:0')
      let sawFirst = false
      let sawSecondClear = false
      const winFight = () => {
        for (let t = 0; t < 25 && view().phase === 'battle'; t++) {
          const b = view().battle!
          const alive = b.enemies.find((e) => !e.defeated)
          if (alive && !alive.selected) act(alive.id)
          for (const c of view().battle!.hand) {
            if (!c.disabled) act(c.id)
          }
          act('resolve')
        }
        if (view().phase === 'reward') act('skip')
        if (view().phase === 'study') act('map')
      }
      const distTo = (kind: 'camp' | 'rift') => {
        const nodes = view().nodes
        const byId = new Map(nodes.map((n) => [n.id, n]))
        const memo = new Map<string, number>()
        const dfs = (id: string): number => {
          if (memo.has(id)) return memo.get(id)!
          const n = byId.get(id)
          if (!n) return 999
          if (n.kind === kind && n.status !== 'visited') return 0
          let best = 999
          for (const next of n.links) best = Math.min(best, 1 + dfs(next))
          memo.set(id, best)
          return best
        }
        return dfs
      }
      for (let steps = 0; steps < 18 && view().phase === 'map'; steps++) {
        const open = view().nodes.filter((n) => n.status === 'open')
        if (!open.length) break
        const d = distTo(targetKind)
        open.sort((a, b) => d(a.id) - d(b.id))
        const pick = open[0]
        if (d(pick.id) >= 999) break
        act(pick.id)
        if (view().phase === 'battle') {
          winFight()
        } else if (view().phase === 'event') {
          if (view().sanctuary) {
            if (targetKind === 'camp') {
              assert.equal(view().firstHint, undefined, 'V10.2 魔力之地不再挂重复首次横幅提示')
              if (!sawFirst) sawFirst = true
              else sawSecondClear = true
            }
            act('sanctuary:leave')
          } else if (pick.kind === 'rift') {
            assert.equal(view().firstHint, undefined, 'V10.2 异域裂隙不再挂重复首次横幅提示')
            sawFirst = true
            const leave = view().choices.find((c) => c.id === 'event:leave' || c.id.startsWith('event:'))
            if (leave) act(leave.id)
            if (view().phase === 'battle') winFight()
          } else {
            const ev = view().choices.find((c) => c.id.startsWith('event:') && !c.disabled)
            if (ev) act(ev.id)
            if (view().phase === 'battle') winFight()
            if (view().phase === 'reward') act('skip')
            if (view().phase === 'study') act('map')
          }
        }
        if (targetKind === 'rift' && sawFirst) break
        if (targetKind === 'camp' && sawFirst && sawSecondClear) break
      }
      if (view().phase === 'battle') {
        act('retreat')
        if (view().phase === 'battle') act('retreat')
      }
      if (view().phase !== 'title') act('title')
      if (targetKind === 'rift' && sawFirst) return true
      if (targetKind === 'camp' && sawFirst && sawSecondClear) return true
    }
    return false
  }
  assert(reachNodeKind('camp'), '须验证魔力之地首次出现轻提示且二次不重复')
  assert(reachNodeKind('rift'), '须验证异域裂隙首次出现轻提示')
}

// 8. P1-1 Legacy V8 graduation/direct save compatibility + atomic path pre-validation
{
  const SAVE_KEY = 'mage-path.expedition.v1'
  // 8a. Strip origin, graduated, plan, gift from a real graduated save to emulate V8 original graduate save
  trainingRun(0)
  const v8GradRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  delete v8GradRaw.origin
  delete v8GradRaw.graduated
  delete v8GradRaw.plan
  delete v8GradRaw.gift
  v8GradRaw.floors = makeAtlas(v8GradRaw.seed, biomes)
  v8GradRaw.phase = 'map'
  localStorage.setItem(SAVE_KEY, JSON.stringify(v8GradRaw))
  const v8GradMod = await import('../src/game/api.ts?v8-grad-compat')
  v8GradMod.act('continue')
  assert.equal(v8GradMod.view().phase, 'map')
  assert.deepEqual(
    v8GradMod.view().choices.filter((c) => c.id.startsWith('path:')),
    [],
    'V8 原始毕业档不可暴露旧起始研习入口',
  )
  const beforeRaw = localStorage.getItem(SAVE_KEY)
  for (const pid of ['path:thermal', 'path:current', 'path:riposte']) {
    v8GradMod.act(pid)
    assert.equal(localStorage.getItem(SAVE_KEY), beforeRaw, 'V8 原始毕业档拒绝 path:* 且零写入改动')
  }

  // 8b. Strip origin/plan/gift from a direct expedition save (with Study reorder/unequip) -> V8 legacy v1 direct still works
  location.search = '?seed=286'
  act('title')
  act('expedition')
  act(view().gift!.offers.find((o) => o.slot === 2)!.actionId)
  act('realm:0')
  act('study')
  const bookFirst = view().study!.book[0].uid
  act('book:remove:' + bookFirst)
  act('map')
  const v8DirectRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  delete v8DirectRaw.origin
  delete v8DirectRaw.graduated
  delete v8DirectRaw.plan
  delete v8DirectRaw.gift
  v8DirectRaw.floors = makeAtlas(286, biomes)
  v8DirectRaw.phase = 'map'
  localStorage.setItem(SAVE_KEY, JSON.stringify(v8DirectRaw))
  const v8DirectMod = await import('../src/game/api.ts?v8-direct-compat')
  v8DirectMod.act('continue')
  assert.equal(v8DirectMod.view().choices.filter((c) => c.id.startsWith('path:')).length, 3, 'V8 原始直攀档兼容调序并开放三套研习')
  v8DirectMod.act('path:current')
  const bound = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  assert.equal(bound.path, 'current')
  assert.equal(bound.book.length, 4, 'V8 直攀蓄电须完整装齐 4 张牌')

  // 8c. Atomic pre-validation on legacy v1 direct save: insufficient memory rejects without mutating path/cards/book
  location.search = '?seed=286'
  act('title')
  act('expedition')
  const tightRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  delete tightRaw.origin
  delete tightRaw.plan
  delete tightRaw.gift
  tightRaw.floors = makeAtlas(286, biomes)
  tightRaw.phase = 'map'
  tightRaw.stats.memory = 3
  localStorage.setItem(SAVE_KEY, JSON.stringify(tightRaw))
  const tightMod = await import('../src/game/api.ts?atomic-path-reject')
  tightMod.act('continue')
  assert.deepEqual(tightMod.view().choices.filter((c) => c.id.startsWith('path:')), [])
  const tightBefore = localStorage.getItem(SAVE_KEY)
  tightMod.act('path:thermal')
  assert.equal(localStorage.getItem(SAVE_KEY), tightBefore, '书容不足时 path:* 须原子拒绝、零改动')
  act('title')
}

// 9. P1-2 + P2-1 + P2-2 + P2-5 Unified red-card tooltip/number sync, heal-blocked visual, temp cap, multi-hit redirect, Grounding Loop branches
{
  const SAVE_KEY_9 = 'mage-path.expedition.v1'
  // 9a. P1-2: seed 14 火焰箭 -> 魔力汲取 number tooltip & card tooltip both show 本拍 8 伤 (not bare 5)
  location.search = '?seed=14'
  act('expedition')
  const r14 = JSON.parse(localStorage.getItem(SAVE_KEY_9)!)
  delete r14.plan
  delete r14.gift
  delete r14.origin
  r14.floors = makeAtlas(14, biomes)
  r14.phase = 'map'
  localStorage.setItem(SAVE_KEY_9, JSON.stringify(r14))
  const mod14 = await import('../src/game/api.ts?p1-9a-seed14')
  mod14.act('continue')
  mod14.act('node:s0-0')
  mod14.act(mod14.view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  const b14 = mod14.view().battle!
  const html14 = sequence(b14)
  const seg14 = html14.split('data-e="0-0"')[1].split('data-e="')[0]
  const tip14 = seg14.match(/data-icon="dmg" data-tip="([^"]+)"/)![1]
  assert(tip14.includes('本拍 8 伤') && tip14.includes('基础 5'), 'seed 14 魔力汲取底部数字浮卡须显本拍 8 伤（基础 5）: ' + tip14)
  mod14.act('retreat')
  if (mod14.view().phase === 'battle') mod14.act('retreat')
  mod14.act('title')
  act('title')

  // 9b. P1-2: seed 54 火域排箭 -> 火花弹 & 鼓风升温 sub-icon tooltips show real-time 6×2 & +2
  location.search = '?seed=54'
  act('expedition')
  const r54 = JSON.parse(localStorage.getItem(SAVE_KEY_9)!)
  delete r54.plan
  delete r54.gift
  delete r54.origin
  r54.floors = makeAtlas(54, biomes)
  r54.phase = 'map'
  localStorage.setItem(SAVE_KEY_9, JSON.stringify(r54))
  const mod54 = await import('../src/game/api.ts?p1-9b-seed54')
  mod54.act('continue')
  mod54.act('node:s0-0')
  mod54.act('target:1')
  mod54.act(mod54.view().battle!.hand.find((c) => c.baseName === '火焰箭')!.id)
  const b54 = mod54.view().battle!
  const html54 = sequence(b54)
  const heatTip54 = html54.split('data-e="1-0"')[1].split('data-e="')[0].match(/data-icon="temp_up" data-tip="([^"]+)"/)![1]
  const sparkTip54 = html54.split('data-e="1-1"')[1].split('data-e="')[0].match(/data-icon="dmg" data-tip="([^"]+)"/)![1]
  assert(heatTip54.includes('本拍升温 +2') && !heatTip54.includes('鼓风升温 0'), '鼓风升温数字浮卡须显本拍升温 +2: ' + heatTip54)
  assert(sparkTip54.includes('本拍 6×2 伤') && sparkTip54.includes('火焰小鬼'), '火花弹数字浮卡须显本拍 6×2 伤与来源: ' + sparkTip54)
  mod54.act('retreat')
  if (mod54.view().phase === 'battle') mod54.act('retreat')
  mod54.act('title')
  act('title')

  // 9c. P2-1: Heal-blocked visual + screen-reader priority & temp cap real delta (+1 at temp 9)
  const hbBook = ['烈焰封锁', '火焰箭'].map((n, i) => card(n, 'hb' + i))
  const hbFoe = enemy('酸蚀史莱姆', 'slime', 35, [[{ name: '毒囊膨胀', kind: 'heal', value: 5, element: '蚀', tier: '术' }]])
  const hb = startBattle(hbBook, stats, 10, [hbFoe], 1, '')
  assert(enqueue(hb, 'hb0'))
  const hbIntents = previewIntents(hb)
  assert.equal(hbIntents[0][0].healBlocked, true)
  const hbHtml = sequence({
    enemies: [{ index: 0, label: '酸蚀史莱姆', defeated: false, hp: 35, maxHp: 35, block: 0, power: 0, intents: hbIntents[0], statuses: [], intent: [], status: '', selected: true, art: 'slime', id: 'target:0' }],
    queue: queueView(hb),
    hand: battleHand(hb),
    timeline: resolve(structuredClone(hb)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0])
  assert(hbHtml.includes('heal-blocked') && hbHtml.includes('cl-heal-ban') && hbHtml.includes('aria-label="禁疗无效'), '禁疗回血卡面须带封标且读屏先报禁疗无效')

  const capFoe = enemy('火焰小鬼', 'wisp', 30, [[{ name: '鼓风升温', kind: 'charge', value: 0, element: '火', tier: '咒', trait: 'heat' }]])
  const capBattle = startBattle(hbBook, stats, 10, [capFoe], 1, '火')
  capBattle.temperature = 9
  const capIntents = previewIntents(capBattle)
  assert.equal(capIntents[0][0].actualTempDelta, 1, '场温 9 鼓风实际增量须为 +1')
  assert.equal(capIntents[0][0].tempCapped, true, '场温达上限须标记 tempCapped')

  // 9d. P2-2: Multi-hit redirect preserves per-hit recipients (Hit 1 -> ②, Hit 2 -> player)
  const redirBook = ['移花接木', '火焰箭'].map((n, i) => card(n, 'rd' + i))
  const r0 = enemy('试炼甲', 'golem', 60, [[attack('双击', 10, undefined, 2)]])
  const r1 = enemy('试炼乙', 'golem', 3, [[attack('右击', 5)]])
  const rb = startBattle(redirBook, stats, 10, [r0, r1], 1, '')
  assert(enqueue(rb, 'rd0'))
  const rIntents = previewIntents(rb)
  assert.deepEqual(rIntents[0][0].hitTargets, [{ side: 'enemy', index: 1 }, { side: 'player' }])
  const rHtml = sequence({
    enemies: rb.enemies.map((e, idx) => ({ index: idx, label: e.name, defeated: false, hp: e.hp, maxHp: e.maxHp, block: 0, power: 0, intents: rIntents[idx], statuses: [], intent: [], status: '', selected: idx === 0, art: 'golem', id: 'target:' + idx })),
    queue: queueView(rb),
    hand: battleHand(rb),
    timeline: resolve(structuredClone(rb)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0])
  assert(rHtml.includes('data-recipient="1"'), '多段偏折首段命中 ② 时红卡须携带 data-recipient="1"')
  assert(rHtml.includes('第 1 段 → ② 试炼乙，第 2 段 → 你'), '多段偏折详情须逐段列明受者')

  // 9e. P2-5: Grounding Loop hand card never renders 6-char prose; queued blue card shows live branch (7 block + 40% paralyze vs defer + 14 dmg)
  const glCard = cardView(card('接地回路', 'gl0'), 'cast:gl0')
  const handRow = glyphRow(essentials(glCard, effects(glCard), 10))
  assert(!handRow.includes('攻击延至下轮') && handRow.includes('>14<'), '接地回路手牌面不渲染长文案且完整显示 14: ' + handRow)

  const glBook = ['接地回路', '火焰箭'].map((n, i) => card(n, 'gl' + i))
  const glNoVolt = startBattle(glBook, stats, 10, [enemy('试炼敌', 'golem', 50, [[attack('重击', 8)]])], 1, '')
  assert(enqueue(glNoVolt, 'gl0'))
  const glNoVoltHtml = sequence({
    enemies: [{ index: 0, label: '试炼敌', defeated: false, hp: 50, maxHp: 50, block: 0, power: 0, intents: previewIntents(glNoVolt)[0], statuses: [], intent: [], status: '', selected: true, art: 'golem', id: 'target:0' }],
    queue: queueView(glNoVolt),
    hand: battleHand(glNoVolt),
    timeline: resolve(structuredClone(glNoVolt)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0]).replace(/<img[^>]*>/g, '')
  assert(glNoVoltHtml.includes('data-icon="block"') && glNoVoltHtml.includes('>7<') && glNoVoltHtml.includes('40%'), '无麻痹入队接地回路蓝卡须显 7 格挡 + 40% 麻痹')
  assert(glNoVoltHtml.includes('麻痹不足 25%') && !glNoVoltHtml.includes('无足够麻痹'), '麻痹不足且下动为攻击时须标明麻痹不足 25%')
  assert(!glNoVoltHtml.includes('延攻'), '无麻痹入队接地回路蓝卡不可显延期')

  // Grounding Loop: paralyze >= 25% but next intent is NOT attack (block)
  const glNotAtk = startBattle(glBook, stats, 10, [enemy('灰烬盾卫', 'golem', 50, [[{ name: '焦炭举盾', kind: 'block', value: 7, tier: '物理' }]])], 1, '')
  glNotAtk.enemies[0].status['麻痹'] = 25
  assert(enqueue(glNotAtk, 'gl0'))
  const glNotAtkHtml = sequence({
    enemies: [{ index: 0, label: '灰烬盾卫', defeated: false, hp: 50, maxHp: 50, block: 0, power: 0, intents: previewIntents(glNotAtk)[0], statuses: [], intent: [], status: '', selected: true, art: 'golem', id: 'target:0' }],
    queue: queueView(glNotAtk),
    hand: battleHand(glNotAtk),
    timeline: resolve(structuredClone(glNotAtk)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0]).replace(/<img[^>]*>/g, '')
  assert(
    glNotAtkHtml.includes('目标下一动不是攻击') && !glNotAtkHtml.includes('麻痹不足') && !glNotAtkHtml.includes('无足够麻痹'),
    '麻痹达标但下动非攻击时须标明目标下一动不是攻击: ' + glNotAtkHtml,
  )

  // Grounding Loop: both paralyze < 25% and next intent is NOT attack
  const glBothUnmet = startBattle(glBook, stats, 10, [enemy('灰烬盾卫', 'golem', 50, [[{ name: '焦炭举盾', kind: 'block', value: 7, tier: '物理' }]])], 1, '')
  assert(enqueue(glBothUnmet, 'gl0'))
  const glBothHtml = sequence({
    enemies: [{ index: 0, label: '灰烬盾卫', defeated: false, hp: 50, maxHp: 50, block: 0, power: 0, intents: previewIntents(glBothUnmet)[0], statuses: [], intent: [], status: '', selected: true, art: 'golem', id: 'target:0' }],
    queue: queueView(glBothUnmet),
    hand: battleHand(glBothUnmet),
    timeline: resolve(structuredClone(glBothUnmet)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0]).replace(/<img[^>]*>/g, '')
  assert(glBothHtml.includes('麻痹不足 25% 且下一动不是攻击'), '两条件均不满足时须如实说明')

  const glWithVolt = startBattle(glBook, stats, 10, [enemy('试炼敌', 'golem', 50, [[attack('重击', 8)]])], 1, '')
  glWithVolt.enemies[0].status['麻痹'] = 30
  assert(enqueue(glWithVolt, 'gl0'))
  const glWithVoltHtml = sequence({
    enemies: [{ index: 0, label: '试炼敌', defeated: false, hp: 50, maxHp: 50, block: 0, power: 0, intents: previewIntents(glWithVolt)[0], statuses: [], intent: [], status: '', selected: true, art: 'golem', id: 'target:0' }],
    queue: queueView(glWithVolt),
    hand: battleHand(glWithVolt),
    timeline: resolve(structuredClone(glWithVolt)),
    round: 1,
    queueSize: 1,
    field: '',
  } as unknown as Parameters<typeof sequence>[0]).replace(/<img[^>]*>/g, '')
  assert(glWithVoltHtml.includes('延攻') && glWithVoltHtml.includes('>14<'), '满足麻痹条件入队接地回路蓝卡须显延攻 + 14 伤')
}

// 10. Single-hit self-redirect / self-reflect recipient accuracy & multi-hit reflect & legacy origin zero dead buttons
{
  const makeSeq = (b: ReturnType<typeof startBattle>) => {
    const intents = previewIntents(b)
    return sequence({
      enemies: b.enemies.map((e, idx) => ({
        index: idx,
        label: e.name,
        defeated: !e.hp,
        hp: e.hp,
        maxHp: e.maxHp,
        block: e.block,
        power: e.power,
        intents: intents[idx],
        statuses: [],
        intent: [],
        status: '',
        selected: idx === 0,
        art: e.art,
        id: 'target:' + idx,
      })),
      queue: queueView(b),
      hand: battleHand(b),
      timeline: resolve(structuredClone(b)),
      round: b.round,
      queueSize: b.queue.length,
      field: b.field,
    } as unknown as Parameters<typeof sequence>[0]).replace(/<img[^>]*>/g, '')
  }

  // 10a. Single-enemy 移花接木: before (受者：你) -> queued (偏折至圣咏祭司自身，预计自伤 4) -> undo (受者：你)
  const soloBook = ['移花接木', '火焰箭'].map((n, i) => card(n, 'sr' + i))
  const priest = enemy('圣咏祭司', 'golem', 37, [[{ name: '圣言', kind: 'attack', value: 6, element: '光', tier: '术' }]])
  const sb = startBattle(soloBook, stats, 10, [priest], 1, '')
  const beforeHtml = makeSeq(sb)
  assert(beforeHtml.includes('受者：你'), '排牌前圣言受者须为你')
  assert(enqueue(sb, 'sr0'))
  const queuedIntents = previewIntents(sb)
  assert.deepEqual(queuedIntents[0][0].hitTargets, [{ side: 'enemy', index: 0 }])
  assert.deepEqual(queuedIntents[0][0].hitDetails, [{ side: 'enemy', index: 0, via: 'redirect', damage: 4 }])
  const queuedHtml = makeSeq(sb)
  const queuedCard = queuedHtml.split('data-e="0-0"')[1]
  assert(!queuedCard.includes('受者：你'), '单敌移花接木后圣言任何位置不可报受者：你')
  assert(!queuedCard.includes('data-recipient='), '单敌自击不渲染双怪互指 data-recipient')
  const expectedSolo = '偏折至圣咏祭司自身，预计自伤 4'
  assert(queuedCard.split(expectedSolo).length >= 5, 'aria-label / 整卡浮卡 / data-glyphs / 底部数字浮卡四处须全部同步: ' + queuedCard)
  undo(sb)
  assert.equal(sb.queue.length, 0)
  const undoHtml = makeSeq(sb)
  assert(undoHtml.includes('受者：你') && !undoHtml.includes(expectedSolo), '撤回移花接木后圣言须恢复受者：你')

  // 10b. Single-hit 折射光幕 full reflect
  const refBook = ['折射光幕', '火焰箭'].map((n, i) => card(n, 'rf' + i))
  const rb1 = startBattle(refBook, stats, 10, [enemy('试炼敌', 'golem', 60, [[attack('巨击', 12)]])], 1, '')
  assert(enqueue(rb1, 'rf0'))
  const refHtml1 = makeSeq(rb1)
  const refCard1 = refHtml1.split('data-e="0-0"')[1]
  assert(!refCard1.includes('受者：你'), '折射光幕单段全反不可报受者：你')
  assert(refCard1.split('折射反弹至试炼敌自身，预计自伤 12').length >= 5, '折射光幕单段全反四处浮卡与读屏须一致: ' + refCard1)

  // 10c. Multi-hit 折射光幕: hit 1 reflects to self, hit 2 hits player
  const rb2 = startBattle(refBook, stats, 10, [enemy('试炼敌', 'golem', 60, [[attack('巨击', 12, undefined, 2)]])], 1, '')
  assert(enqueue(rb2, 'rf0'))
  const refHtml2 = makeSeq(rb2)
  const refCard2 = refHtml2.split('data-e="0-0"')[1]
  assert(
    refCard2.split('第 1 段 → 试炼敌自身（折射反弹 12），第 2 段 → 你').length >= 5,
    '折射光幕多段首反次打玩家四处须列明分段: ' + refCard2,
  )

  // 10d. Legacy 4-station origin zero dead path:* buttons & reject mutation
  const SAVE_KEY = 'mage-path.expedition.v1'
  location.search = '?seed=286'
  act('title')
  act('expedition')
  const legRaw = JSON.parse(localStorage.getItem(SAVE_KEY)!)
  delete legRaw.plan
  delete legRaw.gift
  legRaw.floors = makeAtlas(286, biomes)
  legRaw.phase = 'map'
  legRaw.origin = 'legacy'
  localStorage.setItem(SAVE_KEY, JSON.stringify(legRaw))
  const legMod = await import('../src/game/api.ts?legacy-zero-dead-paths')
  legMod.act('continue')
  assert.deepEqual(
    legMod.view().choices.filter((c) => c.id.startsWith('path:')),
    [],
    '旧四站 legacy 完结档不可展示任何 path:* 按钮',
  )
  const legBefore = localStorage.getItem(SAVE_KEY)
  for (const pid of ['path:thermal', 'path:current', 'path:riposte']) {
    legMod.act(pid)
    assert.equal(localStorage.getItem(SAVE_KEY), legBefore, '旧四站 legacy 拒绝 path:* 且零写入')
  }
  act('title')
}

console.log('通过：Phase 1 逐拍即时预报(7例零偏差+火域6×2/撤回+非反推+详情统一)、多怪几何章/L9原位取消转向/同轮推迟/禁疗/场温上限/单多段偏折与折射自击/接地四分支、新旧两代毕业与legacy防绕过+直攀正例、十课L1-L9专项门禁')
