import { beginPhase2Ascent, type Run } from './api'
import type { CardView, GameView, TutorialGuideView } from './types'
import {
  width,
  attack,
  enemy,
  startBattle,
  reorderQueue,
  makeIntentAudit,
  resolve,
  previewIntents,
  type Battle,
} from './combat'
import { cardView, fusion } from './cards'
import { insert, forge } from './places'

type Scene =
  | 'intro'
  | 'fight'
  | 'predict'
  | 'review'
  | 'sort'
  | 'loot'
  | 'forge'
  | 'result'
  | 'retry'
  | 'pass'
export interface LessonCheckpoint {
  seen?: number[]
  rescued?: boolean
  guess?: number[]
  misses?: number
  quizSolved?: boolean
  materialPlaced?: boolean
  pickedLootName?: string
}
export interface Academy extends LessonCheckpoint {
  version: 3 | 4 | 5
  lesson: number
  scene: Scene
  pick?: number
  experiment?: number
  wrong?: boolean
  wrongSlot?: number
  wrongPick?: number
  help?: boolean
  materials?: string[]
  bases?: string[]
  roundSnap?: Battle
  l10Failed?: boolean
  shieldGateTaught?: boolean
}
export interface AcademyView extends Omit<Academy, 'roundSnap'> {
  pages: CardView[]
  canRestartRound?: boolean
  prediction?: { current: number[]; next: number[] }
  subject?: CardView
  ingredient?: CardView
  product?: CardView
}
const lessons = ['', '咒', '术', '法术窗口', '式', '阵', '交错施法', '战利品', '融合', '双敌', '监考魔像']
const decks: Record<number, string[]> = {
  1: ['火焰箭'],
  2: ['火球'],
  3: ['火焰箭', '寒冰锥', '闪电箭', '火球', '霜雾护壁'],
  4: ['冰封仪式', '燃烬仪式', '火焰箭', '火球'],
  5: ['源魔永恒阵'],
  6: ['火球', '燃烬仪式', '火焰箭', '法术反制', '霜雾护壁'],
}
function equip(r: Run, n: number) {
  r.cards = []
  r.book = decks[n].map((name) => insert(r, name).uid)
}
function actors(n: number) {
  const fire = () => attack('爆裂火球', 7, '火')
  const hit = () => attack('撞击', 3)
  if (n === 6)
    return [enemy('火焰史莱姆', 'slime', 32, [[fire(), hit()], [hit()], [attack('火星', 4, '火')]])]
  if (n === 9)
    return [
      enemy('火焰史莱姆', 'slime', 24, [[hit()]]),
      enemy('火焰小鬼', 'wisp', 9, [[fire()], [attack('火星', 3, '火')]]),
    ]
  if (n === 10)
    return [
      enemy('监考魔像', 'golem', 52, [
        [fire(), hit()],
        [attack('石拳', 4)],
        [],
        [attack('魔力脉冲', 7, '魔')],
        [hit()],
        [],
      ]),
    ]
  if (n === 4) {
    return [enemy('凝胶史莱姆', 'slime', 23, [[attack('练习击', 9)], []])]
  }
  return [enemy('凝胶史莱姆', 'slime', [0, 16, 24, 32, 23, 16][n], [[]])]
}
function scene(r: Run, where: Scene, n = r.academy!.lesson) {
  Object.assign(r.academy!, { scene: where, lesson: n, pick: undefined, help: false, wrong: false })
  if (where !== 'fight' && where !== 'retry') delete r.academy!.roundSnap
  r.phase = where === 'fight' || where === 'predict' ? 'battle' : where === 'loot' ? 'reward' : 'event'
  r.message = ''
}
function fight(r: Run, n: number) {
  if (n <= 5) equip(r, n)
  if (n === 3) {
    delete r.academy!.guess
    delete r.academy!.misses
    delete r.academy!.quizSolved
  }
  scene(r, 'fight', n)
  r.hp = 10
  r.battle = startBattle(
    r.book.map((id) => r.cards.find((c) => c.uid === id)!),
    { ...r.stats, mana: n === 1 ? 3 : n === 2 ? 4 : 6, shield: n === 4 ? 10 : n <= 5 ? 0 : 12 },
    10,
    actors(n),
    1,
    '',
  )
  if (n >= 6) {
    r.academy!.roundSnap = structuredClone(r.battle)
  } else {
    delete r.academy!.roundSnap
  }
}
export function startAcademy(r: Run) {
  r.academy = { version: 5, scene: 'intro', lesson: 1 }
  scene(r, 'intro')
}
function lendArrow(r: Run, b: Battle) {
  if (b.book.length === 1) {
    const arrow = insert(r, '火焰箭')
    r.book.push(arrow.uid)
    b.book.push(structuredClone(arrow))
  }
  b.pointer = 0
  b.academyLoan = true
  b.windowExtra = 1
}
function sanitizeQuizGuess(a: Academy, b?: Battle) {
  if (!b || a.lesson !== 3) return
  const expected = new Set(prediction(b).next)
  const raw = Array.isArray(a.guess) ? a.guess : []
  const clean: number[] = []
  for (const item of raw) {
    if (expected.has(item) && !clean.includes(item)) clean.push(item)
  }
  a.guess = clean
  if (a.scene === 'predict') {
    a.quizSolved = clean.length === expected.size && expected.size > 0
  } else {
    delete a.quizSolved
  }
}

export function upgradeAcademySave(r: Run) {
  const a = r.academy,
    b = r.battle
  if (!a) return
  // Older lesson-two saves represented the mentor's loan as ordinary expansion.
  if (a.lesson === 2 && b && b.round >= 2) lendArrow(r, b)
  if (a.version !== 5) {
    if (a.version === 3) {
      a.wrong = false
      a.guess = []
    }
    // Older saves asked about the third window before the player could try the second.
    // Show round two first, then resume any correctly placed pages from the old question.
    if (a.scene === 'predict' && b?.round === 2) {
      scene(r, 'fight')
      if (a.guess?.length === width(b)) a.guess = []
    }
    a.version = 5
  }
  // Always sanitize any L3 quiz prefix on load (never resume with orphan ③ or mismatched slot).
  if (a.scene === 'predict' && b) {
    sanitizeQuizGuess(a, b)
    if (a.wrong && a.wrongSlot !== undefined && a.wrongSlot < (a.guess?.length ?? 0)) {
      a.wrong = false
      delete a.wrongSlot
      delete a.wrongPick
    }
  }
}
export function afterLessonTurn(r: Run) {
  const b = r.battle!,
    n = r.academy!.lesson
  if (n >= 6 && b.last.some((bt) => bt.side === 'enemy' && bt.playerHitSteps?.some((s) => s.shieldGate))) {
    r.academy!.shieldGateTaught = true
  }
  r.hp = b.hp
  r.academy!.help = false
  if (!b.hp) {
    if (n === 10) r.academy!.l10Failed = true
    r.battle = undefined
    scene(r, 'retry')
    return
  }
  if (b.enemies.some((e) => e.hp)) {
    if (n === 2) lendArrow(r, b)
    if (n === 3 && b.round === 3 && (r.academy!.guess?.length ?? 0) < width(b)) {
      r.academy!.guess ??= []
      r.academy!.misses ??= 0
      r.academy!.quizSolved = false
      scene(r, 'predict')
    }
    if (n === 5 && b.round === 2) {
      // Return the familiar bolts only after the field has opened.
      for (const name of ['火焰箭', '闪电箭']) {
        const c = insert(r, name)
        r.book.push(c.uid)
        b.book.push(structuredClone(c))
      }
      b.pointer = 1
    }
    if (n >= 6) {
      r.academy!.roundSnap = structuredClone(b)
    }
    return
  }
  r.battle = undefined
  delete r.academy!.roundSnap
  if (n < 5) fight(r, n + 1)
  else if (n === 5) scene(r, 'review')
  else if (n === 6) {
    r.rewards = ['引火种', '烈焰封锁', '火焰箭']
    r.rewardSources = r.rewards.map(() => '火焰史莱姆 · 火')
    scene(r, 'loot', 7)
  } else if (n === 9) scene(r, 'sort', 10)
  else scene(r, 'pass')
}
function pair(r: Run) {
  const a = r.academy!,
    i = a.experiment!
  return [a.bases![i], a.materials![i]].map((id) => r.cards.find((c) => c.uid === id)!)
}
function prediction(b: Battle) {
  const size = width(b)
  const windowAt = (offset: number) =>
    Array.from({ length: size }, (_, i) => (b.pointer + offset + i + b.book.length) % b.book.length)
  return { current: windowAt(-size), next: windowAt(0) }
}

export function academyAction(r: Run, action: string): boolean {
  const a = r.academy!,
    s = a.scene,
    n = a.lesson
  if (s === 'intro' && action === 'begin') fight(r, 1)
  else if (s === 'review' && action === 'prepare') {
    equip(r, 6)
    scene(r, 'sort', 6)
  } else if (s === 'fight' && action === 'seen') {
    a.seen ??= []
    if (!a.seen.includes(n)) a.seen.push(n)
  } else if (s === 'fight' && action === 'rescue' && n === 6 && r.battle?.round === 1 && !a.rescued) {
    a.rescued = true
  } else if (s === 'predict' && /^guess:[0-4]$/.test(action)) {
    const index = Number(action.slice(-1)),
      expected = prediction(r.battle!).next
    sanitizeQuizGuess(a, r.battle)
    a.guess ??= []
    if (a.wrong) {
      a.wrong = false
      delete a.wrongSlot
      delete a.wrongPick
    }
    const existingPos = a.guess.indexOf(index)
    if (existingPos >= 0) {
      // Order-independent set-matching: clicking an already-picked card toggles only itself off.
      a.guess = a.guess.filter((x) => x !== index)
      a.quizSolved = false
      return true
    }
    if (a.quizSolved || a.guess.length >= expected.length) return true
    if (expected.includes(index)) {
      a.guess.push(index)
      if (a.guess.length === expected.length && expected.every((x) => a.guess!.includes(x))) {
        a.quizSolved = true
        delete a.wrongSlot
        delete a.wrongPick
      }
    } else {
      a.wrong = true
      a.wrongSlot = a.guess.length
      a.wrongPick = index
      a.misses = (a.misses ?? 0) + 1
    }
  } else if (s === 'predict' && action === 'guess:done') {
    const expected = prediction(r.battle!).next
    sanitizeQuizGuess(a, r.battle)
    if (!a.quizSolved || !a.guess || a.guess.length !== expected.length || !expected.every((x) => a.guess!.includes(x))) {
      return false
    }
    delete a.wrongSlot
    delete a.wrongPick
    delete a.quizSolved
    scene(r, 'fight')
  } else if (s === 'predict' && action === 'mentor') a.help = !a.help
  else if (s === 'sort' && /^slot:\d+$/.test(action)) {
    const i = Number(action.split(':')[1])
    if (!r.book[i]) return false
    if (a.pick === undefined) a.pick = i
    else {
      const j = a.pick
      ;[r.book[i], r.book[j]] = [r.book[j], r.book[i]]
      delete a.pick
    }
  } else if (s === 'sort' && action === 'fight') {
    if (n === 6 && !hasCounter(r)) return false
    fight(r, n)
  } else if (s === 'loot' && /^take:[012]$/.test(action)) {
    const picked = insert(r, r.rewards[Number(action.slice(-1))])
    a.pickedLootName = picked.name
    r.rewards = []
    delete r.rewardSources
    const bookCards = r.book.map((id) => r.cards.find((c) => c.uid === id)!).filter(Boolean)
    a.bases = ['火焰箭', '火球'].map(
      (name) => bookCards.find((c) => c.name === name)?.uid ?? r.cards.find((c) => c.name === name)!.uid,
    )
    a.materials = ['火焰箭', '寒冰锥'].map((name) => insert(r, name).uid)
    a.experiment = 0
    scene(r, 'forge', 8)
  } else if (s === 'forge' && action === 'place') {
    a.materialPlaced = true
  } else if (s === 'forge' && action === 'combine' && a.materialPlaced) {
    a.materialPlaced = false
    const [base, material] = pair(r)
    if (!forge(r, base, material)) return false
    scene(r, 'result')
  } else if (s === 'result' && action === 'next') {
    if (a.experiment === 0) {
      a.experiment = 1
      scene(r, 'forge')
    } else scene(r, 'sort', 9)
  } else if ((s === 'fight' || s === 'retry') && n >= 6 && action === 'restartRound' && a.roundSnap) {
    r.battle = structuredClone(a.roundSnap)
    r.hp = r.battle.hp
    scene(r, 'fight', n)
  } else if (s === 'retry' && action === 'retry') {
    delete a.roundSnap
    if (n >= 6) scene(r, 'sort')
    else fight(r, n)
  } else if (s === 'pass' && action === 'graduate') {
    delete r.academy
    r.origin = 'academy'
    r.graduated = true
    r.hp = 10
    r.points = 1
    beginPhase2Ascent(r)
  } else if (s === 'fight' && n >= 6 && action === 'prepareAgain') {
    r.battle = undefined
    delete a.roundSnap
    scene(r, 'sort')
  } else if (s === 'fight' && action === 'rehearse') {
    if (n === 3) a.seen = a.seen?.filter((lesson) => lesson !== n)
    fight(r, n)
  } else if (s === 'fight' && action === 'mentor') a.help = !a.help
  else return false
  return true
}
function hasCounter(r: Run) {
  return r.book.slice(0, 3).some((id) => r.cards.some((c) => c.uid === id && c.name === '法术反制'))
}
function lock(b: Battle, n: number) {
  if (n <= 3 && !b.queue.length) return '先排一张金框里的牌。'
  if (
    n === 3 &&
    b.round === 1 &&
    !(b.queue.length === 1 && b.book.find((c) => c.uid === b.queue[0].uid)?.name === '寒冰锥')
  )
    return '这轮先只排「寒冰锥」，撤下其他牌吧。'
  if (n === 4 && b.round === 1 && !b.queue.some((q) => b.book.slice(0, 2).some((c) => c.uid === q.uid)))
    return '先排一张「式」。'
  if (n === 5 && b.round === 1 && !b.queue.length) return '先展开「源魔永恒阵」。'
}
function canReorderStopWispFireball(r: Run, fromIdx: number): boolean {
  if (!r.battle || fromIdx <= 0 || fromIdx >= r.battle.queue.length) return false
  const sim = structuredClone(r.battle)
  if (reorderQueue(sim, fromIdx, 0)) return false
  const forecastSim = structuredClone(sim)
  const audit = makeIntentAudit(sim)
  resolve(forecastSim, audit)
  const wispIntent = previewIntents(sim, audit)[1]?.[0]
  return Boolean(wispIntent && wispIntent.outcome && wispIntent.outcome !== 'normal')
}
function coach(r: Run, v: GameView): [string, string?, ('warn' | 'coach')?] {
  const b = v.battle!,
    a = r.academy!,
    n = a.lesson,
    turn = b.round,
    q = b.queueSize
  const byName = (name: string) => b.hand.find((c) => c.baseName === name)?.id
  const first = b.hand[0]?.id
  if (n === 1) {
    if (turn === 1)
      return q
        ? [q === 1 ? '点「施放」才会出手。' : '排好了，放出去。', 'resolve']
        : ['点火焰箭，备一支。', first]
    if (b.forecastData.victory) return ['够了，点「施放」收尾。', 'resolve']
    if (turn === 2) {
      if (!q) {
        return [
          r.battle!.history.length >= 2
            ? '魔力满了，第一支又免费了。'
            : '魔力满了。这回合连排两支看看。',
          first,
        ]
      }
      if (q === 1) return ['这支免费，第二支要 1 点魔力。', first]
      return ['两支备齐了，施放。', 'resolve']
    }
    return !q ? [turn === 3 ? '新回合，第一支又归零了。收尾吧。' : ''] : ['']
  }
  if (n === 2) {
    if (turn === 1)
      return q ? ['打勾就封住了，点「施放」。', 'resolve'] : ['排进火球，盯住右上角。', first]
    const orb = byName('火球'),
      arrow = byName('火焰箭')
    if (b.forecastData.victory) return ['够了，放出去。', 'resolve']
    if (!q) return turn === 2 ? ['火球解封了。借你火焰箭，搭着用。', orb] : ['']
    if (!b.queue.some((c) => c.baseName === '火球') && b.hand.find((c) => c.id === orb)?.disabled)
      return ['魔力不够了。撤回一支箭，给火球留 2 点。', 'undo', 'warn']
    return b.queue.some((c) => c.baseName === '火球')
      ? ['火球封住了，箭还能连排。', arrow]
      : ['再添一颗火球。', orb]
  }
  if (n === 3) {
    if (turn === 1) {
      if (!q) return ['本轮窗口 ①②③。只排寒冰锥，看下轮怎么走。', byName('寒冰锥')]
      const onlyIce = q === 1 && b.queue[0]?.baseName === '寒冰锥'
      if (!onlyIce) {
        const slots = b.queueSlots?.length
          ? b.queueSlots
          : b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
        let seenIce = false
        let wrongSlot = -1
        for (let si = 0; si < slots.length; si++) {
          const s = slots[si]
          if (s.kind !== 'card') continue
          const item = b.queue[s.qIndex]
          if (item?.baseName === '寒冰锥' && !seenIce) {
            seenIce = true
            continue
          }
          wrongSlot = si
          break
        }
        return [
          '先别排别的——撤下多排的牌，只留「寒冰锥」。',
          wrongSlot >= 0 ? 'remove:' + wrongSlot : 'undo',
          'warn',
        ]
      }
      return ['另外两张先留着，直接「施放」。', 'resolve']
    }
    if (turn === 2) {
      const hasFireball = b.queue.some((c) => c.baseName === '火球')
      const fireCard = b.hand.find((c) => c.baseName === '火球')
      const arrowCard = b.hand.find((c) => c.baseName === '火焰箭')
      if (!q) return ['新窗 ④⑤①。先排 ④ 火球。', fireCard?.id]
      if (q >= 4) return ['排好了，点「施放」看下次翻窗。', 'resolve']
      if (!hasFireball && fireCard && !fireCard.disabled)
        return ['④ 火球也在窗里，排进它。', fireCard.id]
      if (arrowCard && !arrowCard.disabled)
        return ['再点 ① 火焰箭——三张牌也能排四次。', arrowCard.id]
      return ['排好了，点「施放」看下次翻窗。', 'resolve']
    }
    return turn === 3 && !q ? ['窗口滚到 ②③④ 了，收官吧。'] : ['']
  }
  if (n === 4 && turn === 1) {
    const pickedRitualIdx = b.queue.findIndex((c) => c.tier === '式')
    const pickedRitual = pickedRitualIdx >= 0 ? b.queue[pickedRitualIdx] : undefined
    if (b.forecastData.victory) return ['够打倒它了，施放。', 'resolve']
    if (pickedRitual) {
      if (pickedRitual.baseName === '冰封仪式') {
        if (b.forecastData.shield >= b.shield) {
          return ['9 点全挡住了，格挡回合末清空。撤回换燃烬比比？']
        }
        const loss = Math.max(0, b.shield - b.forecastData.shield)
        return [`冰封排晚了，盾掉 ${loss} 点。把蓝色冰封拖到首位。`, undefined, 'warn']
      }
      const slots = b.queueSlots?.length
        ? b.queueSlots
        : b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
      const ritualSlot = slots.findIndex((s) => s.kind === 'card' && s.qIndex === pickedRitualIdx)
      return [
        '两张「式」每回合共用一次——撤下燃烬，换排冰封试试。',
        ritualSlot >= 0 ? 'remove:' + ritualSlot : 'undo',
        'warn',
      ]
    }
    if (b.hand.filter((c) => c.tier === '式').every((c) => c.disabled))
      return ['魔力不够放「式」。撤回一张，留 2 点。', 'undo', 'warn']
    return [
      q ? '还有魔力，挑一张「式」试试。' : '要挨 9 点。先排冰封仪式，挡下这一下。',
      q ? undefined : byName('冰封仪式'),
    ]
  }
  if (n === 5 && turn === 1)
    return q ? ['阵只开一次，点「施放」展开。', 'resolve'] : ['展开源魔永恒阵，先拿 8 点魔盾。', first]
  if (n === 5 && turn === 2) {
    const arrowCard = b.hand.find((c) => c.baseName === '火焰箭')
    const boltCard = b.hand.find((c) => c.baseName === '闪电箭')
    const arrowCount = b.queue.filter((c) => c.baseName === '火焰箭').length
    const arrowCost = arrowCard?.cost ?? 0
    const boltCost = boltCard?.cost ?? 1
    if (b.forecastData.victory) return ['够了，放出去。', 'resolve']
    if (q === 0)
      return ['阵开了。同张「咒」前两次不涨费——先排火焰箭。', arrowCard?.id]
    if (q === arrowCount) {
      if (q === 1) return ['看左上角——第二支火焰箭，还花魔力吗？', arrowCard?.id]
      if (q === 2) return [`第三支才要 ${arrowCost} 费，且满三出手再加 3 盾。`, arrowCard?.id]
      return ['三出手多赚 3 点盾。点「施放」吧。', 'resolve']
    }
    const nextIsThird = (q + 1) % 3 === 0
    if (q === 1) {
      if (arrowCount === 0) {
        return [
          boltCard && !boltCard.disabled
            ? `各算各的：闪电箭仍 ${boltCost} 费，火焰箭 ${arrowCost} 费。`
            : `火焰箭 ${arrowCost} 费，继续排牌吧。`,
          arrowCard?.id,
        ]
      }
      return [
        arrowCost === 0 ? '第二支火焰箭仍 0 费。' : `下张火焰箭 ${arrowCost} 费。`,
        arrowCard?.id,
      ]
    }
    if (q === 2) {
      if (arrowCount === 0) {
        return [
          `再排一张满三出手加 3 盾：火 ${arrowCost} 费，电 ${boltCost} 费。`,
          arrowCard?.id,
        ]
      }
      return [
        arrowCost === 0
          ? '第二支火焰箭仍 0 费，顺带凑满三出手 +3 盾。'
          : `再排一张满三出手 +3 盾：火焰箭 ${arrowCost} 费。`,
        arrowCard?.id,
      ]
    }
    if (q === 3) {
      if (arrowCard && !arrowCard.disabled) {
        return [`三出手已加 3 盾。下张火焰箭 ${arrowCost} 费。`, arrowCard.id]
      }
      if (boltCard && !boltCard.disabled) {
        return [`三出手已加 3 盾。下张闪电箭 ${boltCost} 费。`, boltCard.id]
      }
      return ['三出手已加 3 盾。点「施放」吧。', 'resolve']
    }
    const shieldGain = Math.max(0, b.forecastData.shield - b.shield)
    return [
      nextIsThird
        ? `已加 ${shieldGain} 盾，再排一张又 +3 盾，或施放。`
        : `已排 ${q} 张，共加 ${shieldGain} 盾。点「施放」。`,
      'resolve',
    ]
  }
  if (n === 6 && turn === 1) {
    const counter = byName('法术反制')
    const counterCard = b.hand.find((c) => c.id === counter)
    const slots = b.queueSlots?.length
      ? b.queueSlots
      : b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
    const counterQIdx = b.queue.findIndex((c) => c.baseName === '法术反制')
    const counterSlotIdx =
      counterQIdx >= 0 ? slots.findIndex((s) => s.kind === 'card' && s.qIndex === counterQIdx) : -1
    const fireballCancelled = b.enemies[0]?.intents[0]?.cancelKind === 'counter'
    const gateTrigger = b.shield > 0 && b.forecastData.shield === 0 && b.forecastData.hp < v.hp
    if (fireballCancelled) {
      return [
        gateTrigger
          ? '火球拦住了。后面若打空盾，护盾门只掉 1 血。'
          : '火球划掉了。撞击是物理攻击，反制拦不住。',
      ]
    }
    if (counterSlotIdx > 0) {
      if (slots[0]?.kind === 'hole') {
        return ['前面空位占了首拍，火球会先砸下来。删去空位，或把反制拖到首位。', 'rmhole:0', 'warn']
      }
      return ['火球会先砸下来。把蓝色反制拖到第一位，或撤回。', 'qslot:' + counterSlotIdx, 'warn']
    }
    if (!a.rescued) {
      if (!q) return ['红卡「爆裂火球」要来了——把法术反制排在它前面。', counter]
      if (gateTrigger) return ['这击会打空盾，盾门只掉 1 血。把反制排到前面。', counter, 'warn']
      return ['']
    }
    if (counterCard?.disabled?.includes('魔力')) return ['魔力不够反制。撤回末张，留 2 点。', 'undo', 'warn']
    if (slots[0]?.kind === 'hole' && counterCard && !counterCard.disabled) {
      return ['现在排入法术反制，补进首位拦住火球。', counter]
    }
    if (q > 0) {
      const firstCard = b.queue[0]?.baseName ?? '已排法术'
      return [`先撤回${firstCard}，再排法术反制。`, q === 1 ? 'undo' : 'remove:0', 'warn']
    }
    return ['现在先排法术反制，拦住火球。', counter]
  }
  if (n === 9 && turn === 1) {
    const thermalCard = b.hand.find((c) => c.baseName === '热冲击')
    const thermalUsable = Boolean(thermalCard && !thermalCard.disabled)
    const counterCard = b.hand.find((c) => c.baseName === '法术反制')
    const counterUsable = Boolean(counterCard && !counterCard.disabled)
    const wispIntent = b.enemies[1]?.intents[0]
    const wispDefeated = Boolean(b.forecastData.enemies[1]?.defeated)
    const fireballCancelledDead =
      wispIntent?.outcome === 'cancelled_dead' || wispIntent?.cancelKind === 'dead'
    const fireballCountered =
      wispIntent?.outcome === 'cancelled_counter' || wispIntent?.cancelKind === 'counter'
    const shifted = b.timeline.some((x) => x.side === 'player' && x.retargetedFrom === 1)
    if (fireballCancelledDead) {
      return [
        shifted
          ? '② 会先倒下，火球泡汤，余招自动转打 ①。'
          : '② 先倒，火球就发不出了；① 的撞击还在。',
      ]
    }
    if (fireballCountered) {
      return [
        wispDefeated && shifted
          ? '火球拦住了，② 倒后余招转打 ①。'
          : '② 的火球拦住了，留心 ① 的撞击。',
      ]
    }
    const thermalQIdx = b.queue.findIndex((c) => c.baseName === '热冲击' && c.targetIndex === 1)
    const counterWispIdx = b.queue.findIndex((c) => c.baseName === '法术反制' && c.targetIndex === 1)
    const wrongCounterIdx = b.queue.findIndex((c) => c.baseName === '法术反制' && c.targetIndex !== 1)
    const thermalCanReorder = thermalQIdx > 0 && canReorderStopWispFireball(r, thermalQIdx)
    const counterCanReorder = counterWispIdx > 0 && canReorderStopWispFireball(r, counterWispIdx)
    if (thermalCanReorder) {
      return ['火球会先砸下来。把热冲击拖到第一位。', undefined, 'warn']
    }
    if (counterCanReorder) {
      return ['火球会先砸下来。把反制拖到第一位。', undefined, 'warn']
    }
    if (wrongCounterIdx >= 0) {
      const slots = b.queueSlots?.length
        ? b.queueSlots
        : b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
      const wrongSlot = slots.findIndex((s) => s.kind === 'card' && s.qIndex === wrongCounterIdx)
      const leavesHole = wrongSlot >= 0 && slots.slice(wrongSlot + 1).some((s) => s.kind === 'card')
      const atFirstBeat = wrongSlot === 0
      const rmAction = wrongSlot >= 0 ? 'remove:' + wrongSlot : undefined
      if (atFirstBeat && leavesHole) {
        return [
          wispDefeated
            ? '火球会先落；反制指错了 ①，撤下它，点 ② 补进空位。'
            : '反制指着 ①，拦不住 ②。撤下它，点 ② 补进空位。',
          rmAction,
          'warn',
        ]
      }
      if (!atFirstBeat && leavesHole) {
        return ['反制指着 ① 且排晚了。先撤下它，点 ② 重排到首位。', rmAction, 'warn']
      }
      return [
        atFirstBeat
          ? '反制指着 ①，拦不住 ②。先撤下，点 ② 再排反制。'
          : '反制指着 ① 且排晚了。撤下后点 ②，把反制排到首位。',
        rmAction,
        'warn',
      ]
    }
    if (wispDefeated) {
      return [
        shifted
          ? '② 虽会倒，但火球先落。撤回重排。'
          : '② 死太晚，火球会先落。撤回，把杀招或反制放前面。',
        'undo',
        'warn',
      ]
    }
    if (!q && !b.enemies[1]?.defeated) {
      if (thermalUsable) {
        if (!b.enemies[1].selected) return ['点 ② 火焰小鬼，定它为目标。', 'target:1']
        return ['排热冲击，赶在火球前干掉它。', thermalCard!.id]
      }
      if (counterUsable) {
        if (!b.enemies[1].selected) return ['热冲击在下窗。先点 ②，再排反制。', 'target:1']
        return ['先排反制，拦住 ② 的火球。', counterCard!.id]
      }
      return ['热冲击在下窗。先选目标，用眼前牌周旋。']
    }
    return ['①、② 各对红卡，看清左上预报再施放。']
  }
  if (n === 10 && b.forecastData.defeat) {
    return [
      a.roundSnap ? '这轮会倒下——改排防御，或重来本回合。' : '这轮会倒下——快改排防御保命。',
      undefined,
      'warn',
    ]
  }
  if (
    n >= 6 &&
    !a.shieldGateTaught &&
    !a.help &&
    b.shield > 0 &&
    b.forecastData.shield === 0 &&
    b.forecastData.hp < v.hp
  ) {
    return ['有盾时破盾只扣 1 血——护盾门保你一命。']
  }
  if (a.help)
    return [
      b.enemies.some((e) => e.intents.some((i) => i.tier !== '物理')) && byName('法术反制')
        ? '它在蓄法术，把反制排到前面。'
        : '敌人休整时猛攻，物理重击前留足格挡或魔盾。',
    ]
  return ['']
}
export function academyView(r: Run, v: GameView) {
  const a = r.academy!,
    n = a.lesson
  const { roundSnap, ...restAcademy } = a
  const av: AcademyView = (v.academy = {
    ...restAcademy,
    canRestartRound: Boolean(roundSnap),
    pickedLootName:
      a.pickedLootName ??
      r.cards.find((c) => !r.book.includes(c.uid) && !(a.materials ?? []).includes(c.uid))?.name,
    pages: r.book.map((uid) => cardView(r.cards.find((c) => c.uid === uid)!, 'slot:' + r.book.indexOf(uid))),
  })
  if (a.scene === 'predict') av.prediction = prediction(r.battle!)
  if (a.scene === 'forge' || a.scene === 'result') {
    const [base, mat] = pair(r)
    if (mat) {
      av.subject = cardView(base, '')
      av.ingredient = cardView(mat, '')
      const p = fusion(base, mat)
      if (typeof p !== 'string') av.product = cardView(p, '')
    } else av.product = cardView(base, '')
  }
  if (a.scene === 'sort' && n === 6 && !hasCounter(r)) av.wrong = true
  v.title = lessons[n]
  if (a.scene === 'loot') v.choices = v.choices.filter((c) => c.id !== 'skip')
  if (!v.battle || a.scene === 'predict') return
  const [line, id, tone] = coach(r, v)
  const g: TutorialGuideView = {
    lesson: n,
    active: !!line,
    station: n <= 5 ? 1 : n <= 8 ? 2 : 3,
    totalStations: 3,
    stations: [],
    badge: '导师',
    title: lessons[n],
    stepId: 'academy:' + n,
    instruction: line,
    tone: tone ?? 'coach',
    strict: false,
    highlightActions: id ? [id] : [],
    anchor: id && id !== 'target:1' ? { kind: 'action', actionId: id } : { kind: 'center' },
  }
  v.tutorialGuide = g
  const primary = v.battle.actions.primary
  primary.disabled = lock(r.battle!, n)
  primary.label = '施放'
}
export const allowLessonTurn = (r: Run) => !lock(r.battle!, r.academy!.lesson)
