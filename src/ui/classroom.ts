import type { GameView, Beat } from '../game/types'
import {
  feedback,
  playBattleSfx,
  playBeatWindupSfx,
  playGroupLandSfx,
  runWithSfxSuppressed,
  soundEnabled,
  stopAllSfx,
  toggleSound,
  unlockAudioOnGesture,
} from '../game/sound'
import { act } from '../game/api'
import { esc } from './cardViews'
import { tip } from './spellFace'
import { glyphIcon } from './art/glyphs'
import { sequence } from './clashCards'
import { mountClashFocus } from './clashFocus'
import { floorSigil, mentorTrail } from './lessonMotion'
import {
  type BubbleKind,
  clearBriefingProgress,
  clearMentorHistory,
  dismissTapHint,
  getBriefingEntry,
  getMentorStack,
  isTapHintDismissed,
  MentorNarrator,
  pruneStaleActionBubbles,
  pushMentorBubble,
  renderBubbleItemsHtml,
  saveBriefingProgress,
} from './mentorDialogue'
import { getAutoSlowRead, getBattleFast, isReducedMotion, setAutoSlowRead, setBattleFast } from './prefs'
import { mountQueueDrag } from './queueDrag'
import { createHoleConfirm, mountUndoHold, undoHoldButtonHtml } from './queueControls'
import { L3_OPENING_LINES, openGrimoire } from './bookEntrance'
import { monsterHeadArt, monsterHeadImg, unitBadge, unitBadgeLabel } from './unitBadge'
import { vitalsBarsHtml } from './vitalsBars'
import {
  bookMarkup,
  bookReader,
  installScrimExitGuard,
  l3RingPushLines,
  lightWindow,
  mountQuizModal,
  quizModalMarkup,
  showFirstTurn,
} from './trainingBook'
import { BITMAP_ACTORS, BITMAP_TUTORIAL_BACKDROP, cssArt, academyArt } from './art/bitmapManifest'
import './classroom.css'

export const LESSON_HELP = [
  '',
  '「咒」能反复排，左上角看下一支费用，新回合归零。',
  '每张「术」每回合一次，打勾即已用，下回合解封。',
  '书尾接书头；每回合从上窗末尾的下一张顺环取一窗。',
  '所有「式」每回合共用一次；格挡须先于受击且回合末清空，魔盾每战回满。',
  '「阵」通常一场开一次。源魔永恒阵让同张咒前两次不涨费，每出三张加 3 盾。',
  '蓝红交替；反制只拦排在它后面的法术，物理攻击靠格挡或魔盾扛。',
  '',
  '',
  '先点怪再排牌，切目标不改已排队列；击倒敌人会取消它未出的红卡。',
  '敌人休整时猛攻，物理重击前留足格挡或魔盾。',
] as const

export const OPENING_BRIEFINGS: Record<number, readonly string[]> = {
  1: ['火焰箭的论文，你写了一百二十页？', '今天别写字了——试试这个「咒」。'],
  2: ['看好。这是「术」——每张每回合只准用一次。'],
  4: ['练习靶要打 9 点。伤先落蓝盾，没盾才伤红血。', '这两张「式」每回合共用一次。先排冰封，挡挡看。'],
  5: ['最后一枚法印是「阵」——通常整场只需展开一次。'],
  6: ['实战是你一张、它一张——蓝牌归你，红牌归它。'],
  9: ['两个敌人：①、② 各管各的红卡。点怪切目标。'],
  10: ['这场归你指挥。真拿不准，点右上 ? 找我。'],
}

export const VICTORY_LINES: Record<number, string> = {
  1: '看来论文没白写。',
  2: '火球放得挺利索。该装订成书了。',
  3: '现在，你会翻书了。',
  4: '一个「式」，定一回合的攻守。',
  5: '理论部分，算你过了。',
  6: '它的魔力，还带着火的性质。去挑一件吧。',
}

export const L6_RESCUE_LINES = [
  '停。你一张它一张，火球已经先出手了。',
  '倒回去，让法术反制排在它前面。',
] as const

function queueSignature(b: NonNullable<GameView['battle']>): string {
  return b.queue.map((c) => `${c.uid}@${c.targetIndex ?? 0}`).join(',')
}

let dealtL5Round2 = false
let pendingCompactResolve = false
let shieldGateDismissedKey = ''

const soundGlyph = (on: boolean) =>
  on
    ? '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h3.5L11 4.5v11L6.5 12H3z" fill="currentColor"/><path d="M14 7.2a4.2 4.2 0 0 1 0 5.6"/><path d="M16.4 5a7 7 0 0 1 0 10"/></svg>'
    : '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h3.5L11 4.5v11L6.5 12H3z" fill="currentColor"/><path d="M14 7.5l4 5M18 7.5l-4 5"/></svg>'

const soundButtonHtml = () => {
  const on = soundEnabled()
  return `<button data-cl="sound" aria-label="${on ? '音效：开' : '音效：关'}" aria-pressed="${on}" data-tip="${on ? '音效：开｜点击静音' : '音效：关｜点击开启'}">${soundGlyph(on)}</button>`
}

function classroomVitals(
  v: GameView,
  n: number,
  hp: number,
  shield: number,
  block: number,
  playing: boolean,
  hasIncomingL4 = false,
  compactArmed = false,
) {
  const b = v.battle!
  return vitalsBarsHtml({
    hp,
    maxHp: v.maxHp,
    shield,
    initialShield: b.initialShield ?? b.shield,
    block,
    forecast: playing ? undefined : b.forecastData,
    compactPreview:
      !playing && b.compactForecast ? { ...b.compactForecast, active: compactArmed } : undefined,
    timeline: playing ? undefined : b.timeline,
    practice: n === 4,
    hasIncomingAttack: hasIncomingL4,
    playing,
  })
}

export function classroom(v: GameView) {
  const b = v.battle!,
    a = v.academy!,
    n = a.lesson,
    live = n >= 6,
    field = b.field
  if (n !== 5 || b.round === 1) dealtL5Round2 = false
  if (a.prediction) {
    return (
      '<article class="classroom l' +
      n +
      ' predicting' +
      (a.wrong ? ' wrong' : '') +
      '" style="--mentor:url(' +
      cssArt(academyArt.mentor) +
      ');--actors:url(' +
      cssArt(academyArt.cast) +
      ');--room:url(' +
      cssArt(academyArt.hall) +
      ')">' +
      '<div class="cl-scene"><div class="cl-room"></div></div>' +
      '<div class="cl-quiz-veil" aria-hidden="true"></div>' +
      quizModalMarkup(v, soundButtonHtml()) +
      '</article>'
    )
  }

  const savedBrief = getBriefingEntry(v.seed, n, b.round)
  const willIntroduce =
    !a.seen?.includes(n) && (n <= 6 || n === 9 || n === 10) && b.round === 1 && !b.queueSize
  const canResumeRingPush = Boolean(
    savedBrief?.phase === 'ringPush' &&
      n === 3 &&
      b.round === 1 &&
      b.queueSize > 0 &&
      (!savedBrief.queueSig || savedBrief.queueSig === queueSignature(b)),
  )
  const canResumeRescue = Boolean(
    savedBrief?.phase === 'rescue' &&
      n === 6 &&
      b.round === 1 &&
      !a.rescued &&
      savedBrief.pendingAction === 'rescue' &&
      savedBrief.queueSig === queueSignature(b),
  )
  const inFreePlay = !willIntroduce && !canResumeRingPush && !canResumeRescue
  if (inFreePlay) {
    if (savedBrief && savedBrief.phase !== 'opening') clearBriefingProgress(n)
    pruneStaleActionBubbles(n, b.round)
  }

  const isWarn = v.tutorialGuide?.tone === 'warn'
  const showHelp = Boolean(a.help && !isWarn)
  const dynamicHelp = n === 10 && a.help ? v.tutorialGuide?.instruction || LESSON_HELP[10] : LESSON_HELP[n]
  const rawSpeech = showHelp ? dynamicHelp : (v.tutorialGuide?.instruction ?? '')
  const roundGateKey = `shieldgate:${n}:${b.round}`
  const isGateLine =
    n >= 6 && !a.shieldGateTaught && !showHelp && rawSpeech === '有盾时破盾只扣 1 血——护盾门保你一命。'
  const priorStack = inFreePlay ? getMentorStack(n) : []
  const gateAlreadyInStack = priorStack.some((e) => e.key === roundGateKey)
  if (inFreePlay && gateAlreadyInStack && !isGateLine) {
    shieldGateDismissedKey = roundGateKey
  }
  const suppressRepeatedGate = Boolean(
    isGateLine &&
      gateAlreadyInStack &&
      (shieldGateDismissedKey === roundGateKey || priorStack[priorStack.length - 1]?.key !== roundGateKey),
  )
  const speech = suppressRepeatedGate ? '' : rawSpeech
  const speechKind: BubbleKind = showHelp ? 'help' : isWarn ? 'warn' : isGateLine ? 'rule' : 'coach'
  let pushMode: 'push' | 'replace' | 'noop' = 'noop'
  if (speech && inFreePlay) {
    pushMode = pushMentorBubble(n, b.round, speech, speechKind, isGateLine ? roundGateKey : undefined)
  }

  const hasActive = Boolean(speech && inFreePlay)
  const hideL10Free = n === 10 && inFreePlay && !a.help && !speech
  const stackEntries = hideL10Free ? [] : inFreePlay ? getMentorStack(n) : []
  const stackInner = renderBubbleItemsHtml(stackEntries, {
    lesson: n,
    state: 'idle',
    hasActive,
    flash: pushMode === 'replace',
    animateEnter: pushMode === 'push',
  })
  const renderedBubbleCount = (stackInner.match(/class="cl-bubble/g) ?? []).length

  const hasIncomingL4 = n === 4 && b.enemies.some((e) => !e.defeated && e.intents.some((x) => x.kind === 'attack'))
  const player =
    live || n === 5
      ? `<div class="cl-life">${classroomVitals(v, n, v.hp, b.shield, b.block, false, false)}</div>`
      : n === 4
        ? `<div class="cl-life cl-practice">${classroomVitals(v, n, v.hp, b.shield, b.block, false, hasIncomingL4)}</div>`
        : ''
  const showShieldGate = n === 6 && b.shield > 0 && b.forecastData.shield === 0 && b.forecastData.hp < v.hp
  const l1Refill = n === 1 && b.round >= 2 && b.queueSize === 0
  const l4LateWarn =
    n === 4 && b.round === 1 && b.queue.some((c) => c.baseName === '冰封仪式') && b.forecastData.shield < b.shield
  const wardDotsLit = b.queueSize === 0 ? 0 : b.queueSize % 3 === 0 ? 3 : b.queueSize % 3
  const wardCharged = Boolean(field && b.queueSize > 0 && b.queueSize % 3 === 0)
  const l9Warn = n === 9 && b.round === 1 && v.tutorialGuide?.tone === 'warn'

  const foes = b.enemies
    .map((e, i) => {
      if (e.defeated) return ''
      const src = n === 10 ? BITMAP_ACTORS['铜石守卫'].url : i ? BITMAP_ACTORS['火焰小鬼'].url : ''
      const title = live ? e.label : '嫩芽召唤灵'
      const expected = b.forecastData.enemies[i].hp
      const changing = expected !== e.hp && b.queueSize > 0
      const multi = n === 9 && b.enemies.filter((x) => !x.defeated).length > 1
      const headArt = live ? monsterHeadArt(e.label) : undefined
      const headAttr = headArt
        ? ` data-avatar="${esc(headArt.url)}"${multi ? ` data-avatar-unit="${i}"` : ''}${headArt.ember ? ' data-avatar-ember="1"' : ''}`
        : ''
      const chart = `<div class="cl-health"><span class="cl-health-head">${multi ? unitBadge(i, 'plate', e.selected) : ''}${multi ? monsterHeadImg(e.label, 'u-head u-head-plate') : ''}<span>${esc(title)}</span></span>
        <div><i style="width:${(100 * e.hp) / e.maxHp}%"></i>${changing ? `<span class="cl-delta" style="left:${(100 * expected) / e.maxHp}%;width:${(100 * (e.hp - expected)) / e.maxHp}%"></span>` : ''}
        <b>${changing ? e.hp + ' → ' + expected : e.hp + ' / ' + e.maxHp}</b></div></div>`
      return (
        '<button class="cl-foe ' +
        (e.selected && n === 9 ? 'chosen' : '') +
        '" data-foe="' +
        i +
        '" ' +
        (n === 9 ? 'data-action="target:' + i + '"' : '') +
        headAttr +
        ' ' +
        tip(
          (multi && !headArt ? unitBadgeLabel(i) + ' ' : '') +
            title +
            '｜' +
            (live
              ? '预计剩余 ' +
                b.forecastData.enemies[i].hp +
                ' 生命。' +
                e.intents.map((x) => x.text).join('、')
              : n === 4 && e.intents.length
                ? '练习靶 · 预告 1 次 9 点练习击。练习盾可吸收伤害，不扣永久生命。'
                : changing
                  ? '金色是预计扣除的生命。施放后还剩 ' + expected + ' 点。'
                  : '魔力凝成的练习靶，不会还手。'),
        ) +
        '>' +
        chart +
        (src
          ? '<img class="cl-monster" src="' + src + '">'
          : '<div class="cl-sprite ' + (live ? 'ember' : 'sprout') + '"></div>') +
        '</button>'
      )
    })
    .join('')

  const showRetryL15 = n <= 5 && (b.round >= 2 || isWarn)
  const defeatGlow = live && b.forecastData.defeat
  const restartPopHtml = live
    ? `<div class="cl-restart-wrap">
        <button type="button" class="cl-restart-btn${defeatGlow ? ' glow-warn' : ''}" data-cl="restart-menu" aria-haspopup="menu" aria-expanded="false" aria-label="重来选项" data-tip="重来｜重排本回合，或返回书序重调">↺ 重来</button>
        <div class="cl-restart-pop" role="menu" hidden>
          <button type="button" role="menuitem" data-action="restartRound"${a.canRestartRound ? '' : ' disabled aria-disabled="true"'}><span>↺</span><b>重排本回合</b></button>
          <button type="button" role="menuitem" data-action="prepareAgain"><span>⇄</span><b>重调书序</b></button>
        </div>
      </div>`
    : showRetryL15
      ? '<button type="button" class="cl-restart-btn" data-action="rehearse" aria-label="重练本课" data-tip="重练本课｜从本课第 1 回合重新开始">↻ 重练</button>'
      : ''
  const l10HintBtn =
    n === 10
      ? '<button type="button" class="cl-hint-btn" data-action="mentor" aria-label="查看战术提示" data-tip="战术提示｜查看监考魔像应对建议">?</button>'
      : ''
  const autoOn = getAutoSlowRead()
  const restartAction = n >= 6 ? 'prepareAgain' : 'rehearse'
  const restartLabel = n >= 6 ? '重新整备' : '重练本课'
  const menuHtml = `<div class="cl-menu-wrap">
    <button type="button" data-cl="menu" aria-haspopup="menu" aria-expanded="false" aria-label="课程菜单" data-tip="菜单｜跳过讲解、请教导师、自动慢读或重练">≡</button>
    <div class="cl-menu-pop" role="menu" hidden>
      <button type="button" role="menuitem" data-cl="brief-skip" hidden><span>⏭</span><b>跳过讲解</b></button>
      <button type="button" role="menuitem" data-action="mentor"><span>?</span><b>请教导师</b></button>
      <button type="button" role="menuitem" data-cl="autoread" aria-pressed="${autoOn}"><span>▸</span><b>自动慢读：${autoOn ? '开' : '关'}</b></button>
      <button type="button" role="menuitem" data-action="${restartAction}"><span>↻</span><b>${restartLabel}</b></button>
      <button type="button" role="menuitem" data-action="title"><span>⌂</span><b>返回扉页</b></button>
    </div>
  </div>`

  const bubbleStackHtml = `<div class="cl-bubble-stack${renderedBubbleCount >= 3 ? ' has-fade' : ''}${renderedBubbleCount === 0 ? ' is-empty' : ''}" data-say-state="idle" data-has-active="${hasActive ? '1' : '0'}">${stackInner}</div>
    <div class="tap-hint-once" data-cl="tap-hint" aria-hidden="true">轻触任意处继续</div>
    <div class="cl-advance-scrim" data-cl="advance-scrim" role="button" tabindex="0" aria-label="导师讲解中，按空格或点击任意处继续" hidden></div>
    <span class="sr-only" role="status" aria-live="polite" data-cl="sr-say">${esc(hasActive ? speech : '')}</span>`

  const rootCls = [
    'classroom',
    'l' + n,
    live ? 'wild' : '',
    l1Refill ? 'l1-refill' : '',
    l4LateWarn ? 'l4-late-warn' : '',
    wardCharged ? 'l5-ward-charged' : '',
    showShieldGate ? 'pulse-shield-gate' : '',
    l9Warn ? 'pulse-l9-fireball' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    '<article class="' +
    rootCls +
    '" style="--mentor:url(' +
    cssArt(academyArt.mentor) +
    ');--actors:url(' +
    cssArt(academyArt.cast) +
    ');--room:url(' +
    cssArt(live ? BITMAP_TUTORIAL_BACKDROP.url : academyArt.hall) +
    ')">' +
    '<div class="cl-scene"><div class="cl-room"></div><button class="cl-teacher" aria-label="请教导师" data-action="mentor" data-tip="请教导师"><i></i></button><div class="cl-shadow" aria-hidden="true"></div><div class="cl-player cl-sprite"></div>' +
    foes +
    '</div>' +
    bubbleStackHtml +
    player +
    '<div class="cl-top">' +
    '<b>第 ' +
    b.round +
    ' 回合</b>' +
    (n === 4
      ? '<span ' +
        tip('式｜所有式共享一次机会') +
        '>式 ' +
        (b.queue.some((q) => q.tier === '式') ? '○' : '●') +
        '</span>'
      : '') +
    (field
      ? `<span class="cl-ward${wardCharged ? ' charged' : ''}" ${tip(field + '｜同张咒前两次不涨费，每出三张牌额外获得 3 点魔盾。')}>阵 ${glyphIcon('shield')}${b.shield}<span class="cl-ward-dots" aria-label="阵蓄能 ${wardDotsLit}/3"><i class="cl-wdot${wardDotsLit >= 1 ? ' lit' : ''}"></i><i class="cl-wdot${wardDotsLit >= 2 ? ' lit' : ''}"></i><i class="cl-wdot${wardDotsLit >= 3 ? ' lit' : ''}"></i></span></span>`
      : '') +
    (n >= 9
      ? '<span ' +
        tip('场温｜热冲击清空场温，每点温差追加 2 伤。') +
        '>' +
        glyphIcon('temp') +
        ' ' +
        b.temperature +
        '</span>'
      : '') +
    '</div>' +
    '<div class="cl-nav-cluster"><button class="cl-skip" data-cl="skip">跳过 ›</button><nav>' +
    restartPopHtml +
    l10HintBtn +
    '<button type="button" data-cl="speed" aria-label="结算速度" data-tip="结算速度">1×</button>' +
    soundButtonHtml() +
    menuHtml +
    '</nav></div>' +
    '<div class="cl-line">' +
    sequence(b, n) +
    '</div>' +
    bookMarkup(v) +
    (n >= 3 ? bookReader(b) : '') +
    '<div class="cl-mana" ' +
    tip('魔力｜排入时消耗，撤回时返还。每回合恢复。') +
    '>' +
    b.mana +
    '<small> / ' +
    b.maxMana +
    '</small></div>' +
    '<footer>' +
    undoHoldButtonHtml(Boolean(b.canUndo ?? b.queueSize > 0)) +
    '<button class="cl-go" data-action="resolve" aria-disabled="' +
    !!b.actions.primary.disabled +
    '" ' +
    tip(b.actions.primary.disabled || '施放｜按顺序结算并进入下一回合。') +
    '>' +
    (b.queueSize || n <= 5 ? '施放' : '结束回合') +
    '</button></footer></article>'
  )
}

type MentorCue = 'idle' | 'point' | 'summon' | 'block'
export function attachLesson(host: HTMLElement, v: GameView) {
  const root = host.querySelector<HTMLElement>('.classroom')!,
    a = v.academy!,
    n = a.lesson,
    b = v.battle!
  const get = (s: string) => root.querySelector<HTMLElement>(s)
  const pose = (p: MentorCue) => (root.dataset.pose = p)
  const reduced = isReducedMotion()
  const fast = () => getBattleFast()
  const updateSoundBtn = (btn: HTMLElement) => {
    const on = soundEnabled()
    btn.innerHTML = soundGlyph(on)
    btn.setAttribute('aria-label', on ? '音效：开' : '音效：关')
    btn.setAttribute('aria-pressed', String(on))
    btn.dataset.tip = on ? '音效：开｜点击静音' : '音效：关｜点击开启'
  }
  if (a.prediction) {
    pose('point')
    const disposeQuiz = mountQuizModal(root, v, reduced, (sbtn) => {
      const on = toggleSound()
      updateSoundBtn(sbtn)
      if (on) feedback('page')
    })
    return () => {
      disposeQuiz()
    }
  }
  const stackEl = get('.cl-bubble-stack')!
  const tapHintEl = get('[data-cl="tap-hint"]')
  const scrim = get('[data-cl="advance-scrim"]')!
  const srSayEl = get('[data-cl="sr-say"]')
  const briefSkipBtn = get('[data-cl="brief-skip"]')
  const menuBtn = get('[data-cl="menu"]')
  const menuPop = get('.cl-menu-pop')
  const restartMenuBtn = get('[data-cl="restart-menu"]')
  const restartPop = get('.cl-restart-pop')

  let menuOpen = false
  const setRestartMenu = (open: boolean) => {
    if (!restartPop || !restartMenuBtn) return
    restartPop.hidden = !open
    restartMenuBtn.setAttribute('aria-expanded', String(open))
  }
  let playing = false
  let briefingActive = false
  let ringPushActive = false
  let rescueFreezeActive = false
  let briefingAborted = false
  let victoryShowing = false
  let freeSpeechOverride = false
  let l1FirstLineActive = false
  let skipped = false
  let elapsed = 0
  let mistakes = 0
  let holding = false
  let activeRecordKind: BubbleKind = 'coach'
  let activeRecordKey: string | undefined
  let pendingAnimMode: 'push' | 'replace' | 'noop' = 'noop'
  let lastStackSig = ''
  let tapHintTimer = 0
  let release: (() => void) | undefined

  const isStateA = () => briefingActive || ringPushActive || rescueFreezeActive

  const syncStateA = () => {
    const on = isStateA()
    scrim.hidden = !on
    root.classList.toggle('state-a', on)
    if (briefSkipBtn) briefSkipBtn.hidden = !on
    const mentorMenuBtn = menuPop?.querySelector<HTMLElement>('[data-action="mentor"]')
    if (mentorMenuBtn) mentorMenuBtn.hidden = playing && !briefingActive
  }

  const hideTapHint = () => {
    if (tapHintTimer) {
      clearTimeout(tapHintTimer)
      tapHintTimer = 0
    }
    tapHintEl?.classList.remove('show')
  }

  const scheduleTapHint = (state: 'idle' | 'typing' | 'waiting') => {
    hideTapHint()
    if (state === 'waiting' && l1FirstLineActive && !isTapHintDismissed() && !menuOpen && root.isConnected) {
      tapHintTimer = window.setTimeout(() => {
        tapHintTimer = 0
        if (root.isConnected && l1FirstLineActive && !isTapHintDismissed() && !menuOpen && narrator.status === 'waiting') {
          tapHintEl?.classList.add('show')
        }
      }, 2200)
    }
  }

  const renderStack = (visible: string, full: string, state: 'idle' | 'typing' | 'waiting') => {
    const hasActive = Boolean(full || visible)
    const hideL10 = n === 10 && !isStateA() && !a.help && !victoryShowing && !freeSpeechOverride && !full
    if (hideL10 || (!full && !visible && !getMentorStack(n).length)) {
      stackEl.innerHTML = ''
      stackEl.classList.add('is-empty')
      stackEl.classList.remove('has-fade')
      stackEl.dataset.sayState = 'idle'
      stackEl.dataset.hasActive = '0'
      lastStackSig = ''
      hideTapHint()
      return
    }
    const entries = getMentorStack(n)
    const sig = `${hasActive ? '1' : '0'}|${entries.map((e) => `${e.round}:${e.kind}:${e.key ?? ''}:${e.text}`).join('|')}`
    stackEl.dataset.sayState = state
    stackEl.dataset.hasActive = hasActive ? '1' : '0'

    const activeBubble = hasActive ? stackEl.querySelector<HTMLElement>('.cl-bubble[data-age="0"]') : null
    const activeTextEl = activeBubble?.querySelector<HTMLElement>('.cl-bubble-text')
    if (sig === lastStackSig && activeBubble && activeTextEl) {
      activeBubble.dataset.state = state
      activeTextEl.textContent = visible
    } else {
      const mode = pendingAnimMode
      pendingAnimMode = 'noop'
      const html = renderBubbleItemsHtml(entries, {
        lesson: n,
        state,
        hasActive,
        activeVisibleText: full ? visible : undefined,
        flash: mode === 'replace' && !reduced,
        animateEnter: mode === 'push' && !reduced,
      })
      const count = (html.match(/class="cl-bubble/g) ?? []).length
      stackEl.innerHTML = html
      stackEl.classList.toggle('is-empty', count === 0)
      stackEl.classList.toggle('has-fade', count >= 3)
      lastStackSig = sig
    }
    scheduleTapHint(state)
  }

  // Seed lastStackSig from initial SSR render so we don't re-animate unnecessarily.
  {
    const initEntries = getMentorStack(n)
    const initActive = stackEl.dataset.hasActive === '1'
    if (!stackEl.classList.contains('is-empty') && initEntries.length) {
      lastStackSig = `${initActive ? '1' : '0'}|${initEntries.map((e) => `${e.round}:${e.kind}:${e.key ?? ''}:${e.text}`).join('|')}`
    }
  }

  const narrator = new MentorNarrator({
    onText: (visible, full, state) => {
      renderStack(visible, full, state)
    },
    onAnnounce: (full) => {
      if (srSayEl) srSayEl.textContent = full
    },
    onRecord: (full) => {
      pendingAnimMode = pushMentorBubble(n, b.round, full, activeRecordKind, activeRecordKey)
    },
    isFast: () => fast(),
    isReduced: () => reduced,
    isAutoRead: () => getAutoSlowRead(),
    isSilent: () => menuOpen,
  })

  const say = (s: string, kind: BubbleKind = 'coach', key?: string) => {
    activeRecordKind = kind
    activeRecordKey = key
    freeSpeechOverride = Boolean(s)
    narrator.showImmediate(s, Boolean(s))
  }

  const speakWithKind = (
    text: string,
    kind: BubbleKind,
    opts?: { waitForUser?: boolean; allowAutoAdvance?: boolean; silent?: boolean; record?: boolean; key?: string },
  ) => {
    activeRecordKind = kind
    activeRecordKey = opts?.key
    return narrator.speakLine(text, opts)
  }

  const speed = get('[data-cl=speed]')!
  speed.innerText = fast() ? '2×' : '1×'

  const pause = (ms: number, still = 40) =>
    new Promise<void>((resolve) => {
      if (skipped || !root.isConnected) return resolve()
      const t = window.setTimeout(resolve, reduced ? still : ms / (fast() ? 2 : 1))
      release = () => {
        clearTimeout(t)
        resolve()
      }
    })

  const resetPrepareConfirm = () => {
    if (!root.classList.contains('confirm-restart')) return
    root.classList.remove('confirm-restart')
    const prepBtn = menuPop?.querySelector<HTMLElement>('[data-action="prepareAgain"]')
    const bLabel = prepBtn?.querySelector('b')
    if (bLabel) bLabel.textContent = '重新整备'
    prepBtn?.classList.remove('confirming')
  }

  function setMenu(open: boolean) {
    if (!menuPop || !menuBtn) return
    menuOpen = open
    menuPop.hidden = !open
    menuBtn.setAttribute('aria-expanded', String(open))
    if (open) {
      hideTapHint()
      if (isStateA()) narrator.pause()
    } else {
      resetPrepareConfirm()
      narrator.resume()
      scheduleTapHint(narrator.status)
    }
  }

  function skip(abort = false) {
    skipped = true
    if (abort) briefingAborted = true
    hideTapHint()
    l1FirstLineActive = false
    root.classList.remove(
      'briefing',
      'highlight-life',
      'pulse-l4-incoming',
      'pulse-rituals',
      'pulse-l6-line',
      'pulse-l9-badges',
    )
    menuBtn?.classList.remove('pulse-menu-once')
    narrator.skip()
    stopAllSfx()
    release?.()
  }

  const slotsView = b.queueSlots?.length
    ? b.queueSlots
    : b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
  const rescueQIdx =
    n === 6 && a.rescued && b.round === 1 ? b.queue.findIndex((c) => c.baseName === '法术反制') : -1
  const rescueIndex =
    rescueQIdx >= 0 ? slotsView.findIndex((s) => s.kind === 'card' && s.qIndex === rescueQIdx) : -1

  function lead() {
    pose('point')
    const id =
      v.tutorialGuide?.highlightActions?.[0] ??
      (b.queueSize ? 'resolve' : b.hand.find((c) => !c.disabled)?.id) ??
      'resolve'
    const rmMatch = /^remove:(\d+)$/.exec(id)
    if (rmMatch) {
      const slot = rmMatch[1]
      const btn = root.querySelector<HTMLElement>('[data-q-rm="' + slot + '"]')
      btn?.classList.add('cue')
      btn?.closest('.cl-step')?.classList.add('cue-rm')
      return
    }
    const rmHoleMatch = /^rmhole:(\d+)$/.exec(id)
    if (rmHoleMatch) {
      const slot = rmHoleMatch[1]
      const btn = root.querySelector<HTMLElement>('[data-hole-rm="' + slot + '"]')
      btn?.classList.add('cue')
      btn?.closest('.cl-hole')?.classList.add('cue-rm')
      return
    }
    const qSlotMatch = /^qslot:(\d+)$/.exec(id)
    if (qSlotMatch) {
      root.querySelector<HTMLElement>('.cl-step[data-slot="' + qSlotMatch[1] + '"]')?.classList.add('cue')
      return
    }
    if (rescueIndex > 0 && slotsView[0]?.kind !== 'hole') {
      const select = get('.cl-step.active') ? 0 : rescueIndex
      root.querySelector<HTMLElement>('.cl-step[data-slot="' + select + '"]')?.classList.add('cue')
      return
    }
    root.querySelector('[data-action="' + id + '"]')?.classList.add('cue')
  }

  // L9 wrong-target counter badge flash
  if (n === 9 && b.round === 1) {
    const wrongCounterIdx = b.queue.findIndex((c) => c.baseName === '法术反制' && c.targetIndex !== 1)
    if (wrongCounterIdx >= 0) {
      get(`[data-q="${wrongCounterIdx}"] .cl-uwrap`)?.classList.add('pulse-warn')
    }
  }

  const track = get('.cl-track')!
  if (b.queueSize && !a.rescued) track.scrollLeft = track.scrollWidth

  const clock = window.setInterval(() => {
    if (
      playing ||
      isStateA() ||
      menuOpen ||
      holding ||
      a.help ||
      document.hidden ||
      document.querySelector('.cf-tip.on') ||
      get('.cl-pages:not([hidden])') ||
      n === 10
    )
      return
    elapsed++
    if (elapsed === 5 && (n !== 6 || b.round > 1 || a.rescued)) {
      lead()
      const target = get('.cue')
      if (target && !reduced) mentorTrail(root, target, 830)
    }
    if (elapsed === 16) {
      const cue = get('.cue')
      if (cue && !reduced)
        cue.animate([{ scale: 1 }, { scale: 1.1, filter: 'brightness(1.6)' }, { scale: 1 }], {
          duration: 660,
          iterations: 2,
        })
    }
    if (elapsed === 10 && !v.tutorialGuide?.instruction) say(LESSON_HELP[n], 'help')
  }, 1000)

  const pages = get('.cl-pages')
  const pageNote = pages?.querySelector('p')
  const defaultNote = pageNote?.textContent ?? ''
  let sought: string | undefined
  function pointOut(index?: string) {
    pages?.querySelectorAll<HTMLElement>('[data-ref]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.ref === index))
    })
    if (!pageNote || !pages) return
    const match = b.bookWindow.slots[Number(index)]
    const turns = Array.from(pages.querySelectorAll('.cl-itinerary')).flatMap((row, i) =>
      row.querySelector('[aria-pressed=true]') ? [b.round + i] : [],
    )
    pageNote.textContent =
      match && turns.length ? match.name + ' · 第 ' + turns.join('、') + ' 回合' : defaultNote
  }
  if (pages) {
    const showEntry = (event: Event) => {
      const entry = (event.target as Element).closest<HTMLElement>('[data-ref]')
      if (entry) pointOut(entry.dataset.ref)
    }
    pages.onpointerover = showEntry
    pages.addEventListener('focusin', showEntry)
  }
  function setReader(open: boolean) {
    if (!pages) return
    pages.hidden = !open
    for (const el of root.children) if (el instanceof HTMLElement && el !== pages) el.inert = open
    root.classList.toggle('reading', open)
    get('.cl-book')?.setAttribute('aria-expanded', String(open))
    if (open) {
      pointOut(sought)
      pages.querySelector<HTMLElement>('.folio-close')?.focus({ preventScroll: true })
      feedback('page')
      if (!reduced)
        pages.animate(
          [
            { opacity: 0.25, transform: 'perspective(1100px) rotateX(13deg) scale(.85)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 265, easing: 'ease-out' },
        )
    } else {
      sought = undefined
      get('.cl-book')?.focus({ preventScroll: true })
      get('.cl-book')?.classList.remove('cue')
      const isWarn = v.tutorialGuide?.tone === 'warn'
      const useHelp = Boolean(a.help && !isWarn)
      const restore = useHelp
        ? n === 10
          ? v.tutorialGuide?.instruction || LESSON_HELP[10]
          : LESSON_HELP[n]
        : (v.tutorialGuide?.instruction ?? '')
      if (restore) say(restore, useHelp ? 'help' : isWarn ? 'warn' : 'coach')
    }
  }

  // Global keyboard handler: Escape closes overlays only (never skips briefing); Space/Enter advances State A.
  const dismissReader = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (menuPop && !menuPop.hidden) {
        setMenu(false)
        return
      }
      if (pages && !pages.hidden) {
        setReader(false)
        return
      }
      const pop = root.querySelector<HTMLElement>('.vb-pop')
      const tog = root.querySelector<HTMLElement>('[data-vb-toggle]')
      if (pop && !pop.hidden) {
        pop.hidden = true
        if (tog) tog.setAttribute('aria-expanded', 'false')
      }
      return
    }
    if ((e.key === 'Enter' || e.key === ' ') && isStateA() && !menuOpen && !(pages && !pages.hidden)) {
      const active = document.activeElement
      if (active && active.closest('nav, .cl-skip, .cl-push-replay')) return
      if (narrator.status === 'typing' || narrator.status === 'waiting') {
        e.preventDefault()
        e.stopPropagation()
        dismissTapHint()
        hideTapHint()
        narrator.tap()
      }
    }
  }
  document.addEventListener('keydown', dismissReader)

  const onVisChange = () => {
    if (document.hidden) narrator.silenceCurrent()
  }
  document.addEventListener('visibilitychange', onVisChange)

  // State A full-screen advance scrim: first tap completes, second tap advances;
  // menu open tap-outside only closes menu; drag/long-press ignored; last-line exit installs 280ms pointer guard.
  let scrimDown: { id: number; x: number; y: number; t: number; closedMenu: boolean } | null = null
  let scrimHandledUpAt = -Infinity

  scrim.addEventListener('pointerdown', (e) => {
    unlockAudioOnGesture()
    e.stopPropagation()
    if (menuOpen) {
      e.preventDefault()
      setMenu(false)
      scrimDown = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), closedMenu: true }
      return
    }
    scrimDown = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), closedMenu: false }
  })

  scrim.addEventListener('pointercancel', (e) => {
    if (scrimDown && scrimDown.id === e.pointerId) scrimDown = null
  })

  scrim.addEventListener('pointerup', (e) => {
    e.stopPropagation()
    if (!scrimDown || scrimDown.id !== e.pointerId) return
    const g = scrimDown
    scrimDown = null
    scrimHandledUpAt = performance.now()
    if (g.closedMenu) {
      e.preventDefault()
      return
    }
    const dist = Math.hypot(e.clientX - g.x, e.clientY - g.y)
    const dur = performance.now() - g.t
    if (dist > 10 || dur >= 350) return
    e.preventDefault()
    dismissTapHint()
    hideTapHint()
    if (narrator.status === 'waiting') {
      installScrimExitGuard(e.pointerId, e.clientX, e.clientY, 280)
    }
    narrator.tap()
  })

  scrim.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
    if (performance.now() - scrimHandledUpAt < 400) return
    if (menuOpen) {
      setMenu(false)
      return
    }
    dismissTapHint()
    hideTapHint()
    if (narrator.status === 'waiting' && (e.detail > 0 || e.clientX !== 0 || e.clientY !== 0)) {
      installScrimExitGuard(undefined, e.clientX, e.clientY, 280)
    }
    narrator.tap()
  })

  const scene = get('.cl-scene')!
  const effect = (cls: string, x: number, y: number, label = '') => {
    const el = document.createElement('div')
    el.className = cls
    el.style.left = x + '%'
    el.style.top = y + '%'
    el.textContent = label
    scene.append(el)
    return el
  }
  function glide(from: number, to: number, y: number, ms: number, cls = '') {
    const orb = effect('cl-orb ' + cls, from, y)
    if (!reduced)
      orb.animate(
        [
          { left: from + '%', scale: 0.35 },
          { top: y - 5 + '%', scale: 1 },
          { left: to + '%', top: y + '%' },
        ],
        { duration: ms / (fast() ? 2 : 1), fill: 'forwards' },
      )
    return orb
  }
  function motes(x: number, y: number, color: string, count = 16) {
    if (reduced || skipped) return
    for (let k = 0; k < count; k++) {
      const el = effect('cl-spark', x, y)
      el.style.color = color
      const angle = k * 2.4,
        radius = 3 + (k % 6)
      const anim = el.animate(
        [
          { opacity: 1 },
          {
            left: x + Math.sin(angle) * radius + '%',
            top: y + Math.cos(angle) * radius - 5 + '%',
            opacity: 0,
          },
        ],
        { duration: 480 + k * 15, delay: k * 9, fill: 'both' },
      )
      anim.finished.then(
        () => el.remove(),
        () => el.remove(),
      )
    }
  }

  async function introduce() {
    const savedEntry = getBriefingEntry(v.seed, n, b.round)
    const savedIdx = savedEntry?.phase === 'opening' ? savedEntry.lineIndex : undefined
    const resumed = savedIdx !== undefined

    if (!resumed) {
      if (n === 1 && b.round === 1) clearMentorHistory()
      else if (b.round === 1) clearMentorHistory(n)
    }

    if (n === 3) {
      playing = true
      briefingActive = true
      syncStateA()
      root.classList.add('demo', 'briefing')
      const startIdx = resumed ? Math.max(0, Math.min(savedIdx, L3_OPENING_LINES.length - 1)) : 0
      if (resumed) {
        for (let k = 0; k < startIdx; k++) {
          pushMentorBubble(n, b.round, L3_OPENING_LINES[k][1], 'rule', `opening:${n}:${b.round}:${k}`)
        }
      }
      pose('summon')
      await openGrimoire({
        root,
        pages: a.pages,
        speed: fast() ? 2 : 1,
        reduced,
        pause,
        stopped: () => skipped || !root.isConnected,
        say: (msg) => say(msg, 'demo'),
        speakStep: (msg, idx, silent) =>
          speakWithKind(msg, 'rule', {
            waitForUser: true,
            allowAutoAdvance: true,
            silent,
            key: `opening:${n}:${b.round}:${idx}`,
          }),
        point: () => pose('point'),
        startIndex: startIdx,
        resumed,
        onStep: (idx) => saveBriefingProgress(v.seed, n, b.round, idx, { phase: 'opening' }),
      })
      briefingActive = false
      playing = false
      syncStateA()
      root.classList.remove('demo', 'briefing')
      if (skipped && !briefingAborted) {
        L3_OPENING_LINES.forEach(([, line], k) => {
          pushMentorBubble(n, b.round, line, 'rule', `opening:${n}:${b.round}:${k}`)
        })
      }
      if (!briefingAborted && root.isConnected) {
        clearBriefingProgress(n)
        if (skipped) runWithSfxSuppressed(() => act('seen'))
        else act('seen')
      }
      return
    }

    const lines = OPENING_BRIEFINGS[n]
    if (!lines?.length) {
      if (root.isConnected) act('seen')
      return
    }

    briefingActive = true
    syncStateA()
    root.classList.add('briefing')

    const startIndex = resumed ? Math.max(0, Math.min(savedIdx, lines.length - 1)) : 0
    if (resumed) {
      for (let k = 0; k < startIndex; k++) {
        pushMentorBubble(n, b.round, lines[k], 'rule', `opening:${n}:${b.round}:${k}`)
      }
    } else {
      pose('summon')
      if (n <= 5) motes(77, 41, '#9affe8', 22)
      if (n === 2 && !reduced) {
        const mark = effect('cl-mark', 61, 33, '◎')
        const ball = glide(16, 61, 34, 520, 'large')
        await pause(520)
        ball.remove()
        motes(61, 34, '#ffbb62')
        mark.textContent = '✹'
        await pause(260)
        mark.remove()
      } else if (n <= 5 && !reduced && !skipped) {
        feedback('page')
        const book = get('.cl-teacher i')?.getBoundingClientRect()
        const cards = Array.from(root.querySelectorAll<HTMLElement>('.cl-card'))
        if (book) {
          for (const [i, card] of cards.entries()) {
            const r = card.getBoundingClientRect()
            card.animate(
              [
                {
                  translate: book.x - r.x + 'px ' + (book.y - r.y) + 'px',
                  scale: 0.22,
                  rotate: '-15deg',
                  opacity: 0.5,
                },
                { translate: '0 0', scale: 1, rotate: '0deg', opacity: 1 },
              ],
              { duration: 420 / (fast() ? 2 : 1), delay: (i * 80) / (fast() ? 2 : 1), easing: 'ease-out', fill: 'both' },
            )
          }
        }
      }
    }

    pose('point')
    for (let i = startIndex; i < lines.length; i++) {
      if (!briefingActive || skipped || !root.isConnected) break
      saveBriefingProgress(v.seed, n, b.round, i, { phase: 'opening' })
      l1FirstLineActive = n === 1 && b.round === 1 && i === 0

      // Per-lesson visual-first opening pulses
      if (n === 1 && i === 1 && !reduced) {
        const firstCard = get('.cl-card')
        if (firstCard) mentorTrail(root, firstCard, 700, '咒')
      }
      if (n === 2 && i === 0 && !reduced) {
        const firstCard = get('.cl-card')
        if (firstCard) mentorTrail(root, firstCard, 700, '术')
      }
      if (n === 4) {
        root.classList.toggle('highlight-life', i === 0)
        root.classList.toggle('pulse-l4-incoming', i === 0)
        root.classList.toggle('pulse-rituals', i === 1)
        if (i === 1 && !reduced) {
          for (const card of root.querySelectorAll<HTMLElement>('.cl-card[data-rank="式"]')) {
            mentorTrail(root, card, 700, '式')
          }
        }
      }
      if (n === 5 && i === 0 && !reduced) {
        const firstCard = get('.cl-card')
        if (firstCard) mentorTrail(root, firstCard, 700, '阵')
      }
      if (n === 6) {
        root.classList.toggle('pulse-l6-line', i === 0)
        root.classList.toggle('highlight-life', i === 1)
        if (i === 1) root.classList.add('pulse-shield-gate')
      }
      if (n === 9 && i === 0) {
        root.classList.add('pulse-l9-badges')
      }
      if (n === 10 && i === 0) {
        menuBtn?.classList.add('pulse-menu-once')
      }

      const outcome = await speakWithKind(lines[i], 'rule', {
        waitForUser: true,
        allowAutoAdvance: true,
        silent: resumed && i === startIndex,
        key: `opening:${n}:${b.round}:${i}`,
      })
      l1FirstLineActive = false
      hideTapHint()
      if (outcome !== 'next') break
    }
    l1FirstLineActive = false
    hideTapHint()
    root.classList.remove(
      'briefing',
      'highlight-life',
      'pulse-l4-incoming',
      'pulse-rituals',
      'pulse-l6-line',
      'pulse-l9-badges',
    )
    menuBtn?.classList.remove('pulse-menu-once')
    briefingActive = false
    syncStateA()
    // Record any remaining lines silently & idempotently into stack if player skipped early.
    if (skipped && !briefingAborted) {
      lines.forEach((line, k) => {
        pushMentorBubble(n, b.round, line, 'rule', `opening:${n}:${b.round}:${k}`)
      })
    }
    if (!briefingAborted && root.isConnected) {
      clearBriefingProgress(n)
      if (skipped) runWithSfxSuppressed(() => act('seen'))
      else act('seen')
    }
  }

  async function runRescueFreeze(startIdx: number, resumed: boolean) {
    const qSig = queueSignature(b)
    const clampedStart = Math.max(0, Math.min(startIdx, L6_RESCUE_LINES.length - 1))
    if (skipped || !root.isConnected) {
      L6_RESCUE_LINES.forEach((line, k) => {
        pushMentorBubble(n, b.round, line, 'rescue', `rescue:${n}:${b.round}:${k}`)
      })
      return !briefingAborted && root.isConnected
    }
    pose('block')
    get('[data-e="0-0"]')?.classList.add('active')
    const hall = scene.getBoundingClientRect()
    const mage = get('.cl-player')?.getBoundingClientRect()
    const ground = get('.cl-shadow')?.getBoundingClientRect()
    const hasGeom = Boolean(hall.width > 0 && hall.height > 0 && mage && ground)
    const x = hasGeom ? (100 * (mage!.left + mage!.width * 0.86 - hall.left)) / hall.width : 29
    const y = hasGeom ? (100 * (ground!.top + ground!.height * 0.5 - mage!.height * 0.39 - hall.top)) / hall.height : 41
    const impact = hasGeom ? x + (100 * mage!.height * 0.14) / hall.width : 35

    let orb: HTMLElement | undefined
    if (!resumed) {
      orb = glide(77, impact, y, 780, 'large')
      await pause(700)
      if (skipped || !root.isConnected) {
        orb.remove()
        if (!briefingAborted) {
          L6_RESCUE_LINES.forEach((line, k) => {
            pushMentorBubble(n, b.round, line, 'rescue', `rescue:${n}:${b.round}:${k}`)
          })
        }
        return !briefingAborted && root.isConnected
      }
    } else if (clampedStart === 0) {
      orb = effect('cl-orb large', impact, y)
    }

    root.classList.add('freeze')
    rescueFreezeActive = true
    syncStateA()
    const shield = effect('cl-shield', x, y)
    shield.innerHTML = floorSigil()
    if (!resumed) {
      motes(impact, y, '#ddbbff')
      playBattleSfx('intercept', { fast: fast(), reduced })
    }
    if (resumed) {
      for (let k = 0; k < clampedStart; k++) {
        pushMentorBubble(n, b.round, L6_RESCUE_LINES[k], 'rescue', `rescue:${n}:${b.round}:${k}`)
      }
    }
    try {
      for (let idx = clampedStart; idx < L6_RESCUE_LINES.length; idx++) {
        if (skipped || briefingAborted || !root.isConnected) break
        saveBriefingProgress(v.seed, n, b.round, idx, {
          phase: 'rescue',
          queueSig: qSig,
          pendingAction: 'rescue',
        })
        if (idx === 1 && !resumed && !reduced && orb) {
          orb.animate([{ left: impact + '%' }, { left: '77%', opacity: 0 }], {
            duration: 520 / (fast() ? 2 : 1),
            fill: 'forwards',
          })
        }
        const outcome = await speakWithKind(L6_RESCUE_LINES[idx], 'rescue', {
          waitForUser: true,
          allowAutoAdvance: true,
          silent: resumed && idx === clampedStart,
          key: `rescue:${n}:${b.round}:${idx}`,
        })
        if (outcome !== 'next') break
      }
    } finally {
      rescueFreezeActive = false
      syncStateA()
      root.classList.remove('freeze')
      orb?.remove()
      shield.remove()
    }
    if (skipped && !briefingAborted) {
      L6_RESCUE_LINES.forEach((line, k) => {
        pushMentorBubble(n, b.round, line, 'rescue', `rescue:${n}:${b.round}:${k}`)
      })
    }
    return !briefingAborted && root.isConnected
  }

  async function runRingPush(startIdx: number, resumed: boolean) {
    const qSig = queueSignature(b)
    const lines = l3RingPushLines(b.queueSize)
    const clampedStart = Math.max(0, Math.min(startIdx, lines.length - 1))
    if (resumed) {
      for (let k = 0; k < clampedStart; k++) {
        pushMentorBubble(n, b.round, lines[k], 'demo', `ringPush:${n}:${b.round}:${k}`)
      }
    }
    pose('point')
    ringPushActive = true
    syncStateA()
    try {
      await showFirstTurn(
        root,
        v,
        pause,
        () => skipped || briefingAborted || !root.isConnected,
        reduced,
        fast() ? 2 : 1,
        (msg, idx, silent) =>
          speakWithKind(msg, 'demo', {
            waitForUser: true,
            allowAutoAdvance: true,
            silent,
            key: `ringPush:${n}:${b.round}:${idx}`,
          }),
        () => {
          if (narrator.status === 'typing') narrator.tap()
          narrator.tap()
        },
        {
          startIndex: clampedStart,
          resumed,
          onStep: (idx) =>
            saveBriefingProgress(v.seed, n, b.round, idx, {
              phase: 'ringPush',
              queueSig: qSig,
              pendingAction: 'resolve',
            }),
        },
      )
    } finally {
      ringPushActive = false
      syncStateA()
    }
    if (skipped && !briefingAborted) {
      lines.forEach((line, k) => {
        pushMentorBubble(n, b.round, line, 'demo', `ringPush:${n}:${b.round}:${k}`)
      })
    }
    return !briefingAborted && root.isConnected
  }

  async function resumeRescueFreeze(startIdx: number) {
    if (playing) return
    playing = true
    syncStateA()
    root.classList.add('playing')
    root.querySelectorAll('.cue,.active').forEach((el) => el.classList.remove('cue', 'active'))
    const lifeEl = get('.cl-life')
    if (lifeEl) {
      lifeEl.innerHTML = classroomVitals(v, n, v.hp, b.shield, b.block, true)
    }
    const shouldCommit = await runRescueFreeze(startIdx, true)
    playing = false
    syncStateA()
    if (shouldCommit && root.isConnected) {
      clearBriefingProgress(n)
      if (skipped) {
        stopAllSfx()
        runWithSfxSuppressed(() => act('rescue'))
      } else {
        act('rescue')
      }
    }
  }

  async function resumeRingPush(startIdx: number) {
    if (playing) return
    playing = true
    root.classList.add('playing')
    root.querySelectorAll('.cue,.active').forEach((el) => el.classList.remove('cue', 'active'))
    const shouldCommit = await runRingPush(startIdx, true)
    playing = false
    syncStateA()
    if (shouldCommit && root.isConnected) {
      clearBriefingProgress(n)
      if (skipped) {
        stopAllSfx()
        runWithSfxSuppressed(() => act('resolve'))
      } else {
        act('resolve')
      }
    }
  }

  async function play() {
    if (playing) return
    if (b.actions.primary.disabled) {
      say(b.actions.primary.disabled, 'coach')
      lead()
      return
    }
    playing = true
    syncStateA()
    root.classList.add('playing')
    root.querySelectorAll('.cue,.active').forEach((el) => el.classList.remove('cue', 'active'))
    root.querySelectorAll('.cl-health').forEach((health, i) => {
      const e = b.enemies[Number(health.parentElement?.dataset.foe ?? i)]
      health.querySelector('b')!.textContent = e.hp + ' / ' + e.maxHp
    })
    const lifeEl = get('.cl-life')
    if (lifeEl) {
      lifeEl.innerHTML = classroomVitals(v, n, v.hp, b.shield, b.block, true)
    }
    let rescue = false
    for (let j = 0; j < b.timeline.length; j++) {
      const beat = b.timeline[j]
      if (!root.isConnected || briefingAborted) return
      const hazard = n === 6 && b.round === 1 && !a.rescued && beat.side === 'enemy' && beat.name === '爆裂火球'
      if (hazard) {
        rescue = true
        const shouldCommit = await runRescueFreeze(0, false)
        if (!shouldCommit) return
        break
      }
      if (skipped || beat.turnStart) continue
      const together = [beat]
      if (beat.side === 'enemy') {
        while (b.timeline[j + 1]?.side === 'enemy' && b.timeline[j + 1].group === beat.group)
          together.push(b.timeline[++j])
      }
      let groupLanded = false
      const onGroupLand = () => {
        if (groupLanded || skipped || !root.isConnected) return
        groupLanded = true
        playGroupLandSfx(together, { fast: fast(), reduced })
      }
      await Promise.all(together.map((x, k) => animateBeat(x, k, together.length, onGroupLand)))
    }
    if (!root.isConnected || briefingAborted) return
    if (!rescue && b.forecastData.victory && n <= 5) {
      get('.cl-foe')?.classList.add('dissolve')
      motes(77, 39, '#a5ffe8', 24)
      victoryShowing = true
      root.classList.add('victory-say')
      say(VICTORY_LINES[n] ?? '', 'rule')
      await pause(820)
    }
    if (!skipped && b.forecastData.victory && n === 10) {
      feedback('victory')
      await pause(580)
    }
    if (!skipped && b.forecastData.victory && n === 6) {
      motes(77, 37, '#ffb064', 26)
      pose('summon')
      victoryShowing = true
      root.classList.add('victory-say')
      say(VICTORY_LINES[6], 'rule')
      await pause(880)
    }
    if (
      !rescue &&
      !b.forecastData.victory &&
      n >= 3 &&
      b.bookWindow.nextIndices.length &&
      get('.indexed') &&
      !(n === 3 && b.round === 2)
    ) {
      if (n === 3 && b.round === 1) {
        if (skipped) {
          l3RingPushLines(b.queueSize).forEach((line, k) => {
            pushMentorBubble(n, b.round, line, 'demo', `ringPush:${n}:${b.round}:${k}`)
          })
        } else {
          const shouldCommit = await runRingPush(0, false)
          if (!shouldCommit) return
        }
      } else if (!skipped) {
        const w = b.bookWindow
        for (let step = 1; step <= w.windowWidth; step++) {
          if (skipped || !root.isConnected) break
          const indices =
            step === w.windowWidth ? w.nextIndices : w.currentIndices.map((i) => (i + step) % w.totalCards)
          lightWindow(root, indices)
          await pause(135)
        }
      }
    }
    if (root.isConnected && !briefingAborted) {
      clearBriefingProgress(n)
      if (skipped) {
        stopAllSfx()
        runWithSfxSuppressed(() => act(rescue ? 'rescue' : 'resolve'))
      } else {
        act(rescue ? 'rescue' : 'resolve')
      }
    }
  }

  async function animateBeat(x: Beat, lane: number, count: number, onGroupLand: () => void) {
    const enemy = x.side === 'enemy',
      i = enemy
        ? (x.sourceIndex ?? 0)
        : (x.targetIndices?.[0] ?? b.queue[x.queueIndex ?? 0]?.targetIndex ?? 0)
    const foe = get('[data-foe="' + i + '"]'),
      player = get('.cl-player')!
    const chip = get(enemy ? '[data-e="' + i + '-' + x.intentIndex + '"]' : '[data-q="' + x.queueIndex + '"]')
    if (chip && track.scrollWidth > track.clientWidth) {
      const delta = chip.getBoundingClientRect().left - track.getBoundingClientRect().left
      track.scrollLeft += delta + (chip.offsetWidth - track.clientWidth) / 2
    }
    chip?.classList.add('active')
    if (enemy) focus.setPlayback(i, x.targetSide, x.targetIndices ?? [], fast())
    else focus.setPlayback(undefined)
    if (x.side === 'player') player.classList.add('casting')
    if (!skipped && root.isConnected && lane === 0) playBeatWindupSfx(x, { fast: fast(), reduced })
    const end = n === 9 ? (i ? 86 : 63) : 77
    if (x.actionKind === 'attack') {
      const blow = enemy && x.tier === '物理'
      if (blow && foe && !reduced) {
        const body = foe.querySelector<HTMLElement>('.cl-sprite,.cl-monster')!
        const dx =
          player.getBoundingClientRect().left - foe.getBoundingClientRect().left + player.clientWidth * 0.55
        body.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'translateX(4%) scale(.96, .88)', offset: 0.17 },
            { transform: 'translate(' + dx + 'px,-9%) rotate(-9deg)', offset: 0.49 },
            { transform: 'translate(' + dx + 'px,0) scale(1.08,.9)', offset: 0.54 },
            { transform: 'translate(0,0) scale(1)' },
          ],
          { duration: 600 / (fast() ? 2 : 1), easing: 'ease-in-out' },
        )
      }
      const orb = blow
        ? undefined
        : glide(
            enemy ? end : 31,
            enemy ? 25 : end,
            39,
            310,
            x.element === '冰'
              ? 'ice'
              : x.element === '电'
                ? 'volt'
                : x.name.includes('火球')
                  ? 'large'
                  : x.name.includes('火焰箭')
                    ? 'bolt'
                    : x.element === '魔'
                      ? 'arcane'
                      : '',
          )
      await pause(310)
      orb?.remove()
      motes(enemy ? 25 : end, 39, x.element === '冰' ? '#a1f7ff' : '#ffb961', 10)
      if (!reduced)
        (enemy ? player : foe)?.animate(
          [{ scale: '1.15 .8', filter: 'brightness(2)' }, { scale: '.95 1.1' }, { scale: '1' }],
          300,
        )
    }
    if (x.actionKind === 'seal') {
      pose('point')
      const seal = effect('cl-mark', end, 33, '⊘')
      motes(end, 36, '#dfacff')
      await pause(300)
      seal.remove()
    }
    if (x.actionKind === 'field') {
      const ring = document.createElement('div')
      ring.className = 'cl-ring'
      ring.innerHTML = floorSigil()
      scene.append(ring)
      pose('summon')
    }
    const bubbles: HTMLElement[] = []
    onGroupLand()
    for (const p of x.popups ?? []) {
      if (['temp', 'mana', 'status'].includes(p.kind)) continue
      const k = p.targetIndex ?? i
      const pos =
        p.targetSide === 'player' ? 26 + (lane - (count - 1) / 2) * 11 : n === 9 ? (k ? 86 : 63) : 77
      bubbles.push(
        effect(
          'cl-number',
          pos,
          34 - bubbles.length * 5,
          p.kind === 'damage' ? '−' + Math.abs(p.amount ?? 0) : p.text,
        ),
      )
    }
    x.after?.enemies.forEach((e, k) => {
      const target = get('[data-foe="' + k + '"]')
      if (!target) return
      target.querySelector('b')!.innerText = e.hp + ' / ' + b.enemies[k].maxHp
      target.querySelector('i')!.style.width = (100 * e.hp) / b.enemies[k].maxHp + '%'
      if (!e.hp && n >= 6) target.classList.add('dissolve')
    })
    const lifeEl = get('.cl-life')
    if (x.after && lifeEl) {
      lifeEl.innerHTML = classroomVitals(v, n, x.after.hp, x.after.shield, x.after.block, true)
    }
    await pause(410)
    bubbles.forEach((el) => el.remove())
    player.classList.remove('casting')
    chip?.classList.remove('active')
    focus.setPlayback(undefined)
  }

  const focus = mountClashFocus(root, {
    foeSelector: '.cl-foe[data-foe]',
    locked: () => playing || isStateA() || !!(pages && !pages.hidden),
    foeIndex: (el) => Number(el.dataset.foe ?? -1),
  })
  focus.sync()
  const hasIncomingL4Attach =
    n === 4 && b.enemies.some((e) => !e.defeated && e.intents.some((x) => x.kind === 'attack'))
  const holeConfirm = createHoleConfirm(root, {
    onArmChange: (armed) => {
      const lifeEl = get('.cl-life')
      if (lifeEl && !playing) {
        lifeEl.innerHTML = classroomVitals(v, n, v.hp, b.shield, b.block, false, hasIncomingL4Attach, armed)
      }
    },
  })
  const stopUndoHold = mountUndoHold(root, {
    locked: () => playing || isStateA() || !!(pages && !pages.hidden),
    canUndo: () => Boolean(b.canUndo ?? b.queueSize > 0),
    onUndo: () => act('undo'),
    onClear: () => act('clear'),
    onInteract: () => holeConfirm.reset(),
  })
  const stopDrag = mountQueueDrag(root, {
    locked: () => playing || isStateA() || !!(pages && !pages.hidden),
    move: (from, to) => act('order:' + from + ':' + to),
    swap: (aSlot, bSlot) => act('qswap:' + aSlot + ':' + bSlot),
    insertAtGap: (from, gap) => act('qinsert:' + from + ':' + gap),
    remove: (slot) => act('remove:' + slot),
    removeHole: (slot) => act('rmhole:' + slot),
    selectHole: (slot) => act('selecthole:' + slot),
    castAt: (uid, slot) => act('cast-at:' + uid + ':' + slot),
    onNotice: (text) => say(text, 'warn'),
    onInteract: () => holeConfirm.reset(),
  })
  root.onpointerdown = (e) => {
    if (e.isPrimary) holding = true
  }
  root.onpointerup =
    root.onpointercancel =
    root.onlostpointercapture =
      (e) => {
        if (e.isPrimary) holding = false
      }

  function handle(e: MouseEvent) {
    unlockAudioOnGesture()
    const targetEl = e.target as Element

    const briefSkip = targetEl.closest<HTMLElement>('[data-cl="brief-skip"]')
    if (briefSkip) {
      e.stopPropagation()
      setMenu(false)
      skip()
      return
    }

    const menuTrigger = targetEl.closest<HTMLElement>('[data-cl="menu"]')
    if (menuTrigger) {
      e.stopPropagation()
      setRestartMenu(false)
      setMenu(Boolean(menuPop?.hidden))
      return
    }

    const restartTrigger = targetEl.closest<HTMLElement>('[data-cl="restart-menu"]')
    if (restartTrigger) {
      e.stopPropagation()
      setMenu(false)
      setRestartMenu(Boolean(restartPop?.hidden))
      return
    }

    if (restartPop && !restartPop.hidden && !targetEl.closest('.cl-restart-wrap')) {
      e.preventDefault()
      e.stopPropagation()
      setRestartMenu(false)
      return
    }

    const restartItem = targetEl.closest<HTMLElement>('.cl-restart-pop [data-action]')
    if (restartItem && restartItem.getAttribute('aria-disabled') !== 'true') {
      const actId = restartItem.dataset.action!
      e.stopPropagation()
      setRestartMenu(false)
      if (isStateA() || playing) {
        briefingActive = false
        ringPushActive = false
        rescueFreezeActive = false
        playing = false
        briefingAborted = true
        skipped = true
        syncStateA()
        narrator.skip()
        stopAllSfx()
        release?.()
      }
      if (actId === 'prepareAgain') {
        clearMentorHistory(n)
        clearBriefingProgress(n)
      } else if (actId === 'restartRound') {
        // Explicit round restart clears any pending rescue/ringPush briefing so player immediately returns to free play,
        // without altering normal page reload recovery (V10.1 P1-6).
        clearBriefingProgress(n)
      }
      runWithSfxSuppressed(() => act(actId))
      return
    }

    const autoBtn = targetEl.closest<HTMLElement>('[data-cl="autoread"]')
    if (autoBtn) {
      e.stopPropagation()
      const next = !getAutoSlowRead()
      setAutoSlowRead(next)
      autoBtn.setAttribute('aria-pressed', String(next))
      const bEl = autoBtn.querySelector('b')
      if (bEl) bEl.textContent = `自动慢读：${next ? '开' : '关'}`
      setMenu(false)
      return
    }

    // Clicking anywhere outside an open menu closes it cleanly without triggering underlying clicks.
    if (menuPop && !menuPop.hidden && !targetEl.closest('.cl-menu-wrap')) {
      e.preventDefault()
      e.stopPropagation()
      setMenu(false)
      return
    }

    const btn = targetEl.closest<HTMLElement>('button')

    // System speed & sound buttons always work independently (including in State A) without advancing lines.
    if (btn?.dataset.cl === 'speed') {
      e.stopPropagation()
      setBattleFast(!fast())
      speed.innerText = fast() ? '2×' : '1×'
      narrator.silenceCurrent()
      return
    }
    if (btn?.dataset.cl === 'sound') {
      e.stopPropagation()
      const on = toggleSound()
      updateSoundBtn(btn)
      narrator.silenceCurrent()
      if (on) feedback('page')
      return
    }

    // Menu inline two-step confirmation for `prepareAgain` across ALL states (never calls say() or touches `seen` on 1st click).
    if (btn?.dataset.action === 'prepareAgain' && btn.closest('.cl-menu-pop')) {
      e.stopPropagation()
      if (!root.classList.contains('confirm-restart')) {
        e.preventDefault()
        root.classList.add('confirm-restart')
        btn.classList.add('confirming')
        const bLabel = btn.querySelector('b')
        if (bLabel) bLabel.textContent = '确认重新整备？'
        return
      }
      resetPrepareConfirm()
      setMenu(false)
      if (isStateA() || playing) {
        briefingActive = false
        ringPushActive = false
        rescueFreezeActive = false
        playing = false
        briefingAborted = true
        skipped = true
        syncStateA()
        root.classList.remove(
          'briefing',
          'highlight-life',
          'pulse-l4-incoming',
          'pulse-rituals',
          'pulse-l6-line',
          'pulse-l9-badges',
        )
        narrator.skip()
        stopAllSfx()
        release?.()
      }
      clearMentorHistory(n)
      clearBriefingProgress(n)
      runWithSfxSuppressed(() => act('prepareAgain'))
      return
    }

    // Menu action buttons while in State A or playing (请教导师 / 重练本课 / 返回扉页)
    if ((isStateA() || playing) && btn?.dataset.action && btn.closest('.cl-menu-pop')) {
      const actId = btn.dataset.action
      e.stopPropagation()
      const wasBriefing = briefingActive
      setMenu(false)
      briefingActive = false
      ringPushActive = false
      rescueFreezeActive = false
      playing = false
      briefingAborted = true
      skipped = true
      syncStateA()
      root.classList.remove(
        'briefing',
        'highlight-life',
        'pulse-l4-incoming',
        'pulse-rituals',
        'pulse-l6-line',
        'pulse-l9-badges',
      )
      narrator.skip()
      stopAllSfx()
      release?.()
      const leaving = actId === 'title' || actId === 'rehearse'
      if (!leaving && wasBriefing) {
        const openingLines = n === 3 ? L3_OPENING_LINES.map((x) => x[1]) : (OPENING_BRIEFINGS[n] ?? [])
        openingLines.forEach((line, k) => {
          pushMentorBubble(n, b.round, line, 'rule', `opening:${n}:${b.round}:${k}`)
        })
        clearBriefingProgress(n)
        runWithSfxSuppressed(() => act('seen'))
      }
      if (actId === 'rehearse') {
        clearMentorHistory(n)
        clearBriefingProgress(n)
      }
      act(actId)
      return
    }

    const vbBtn = targetEl.closest<HTMLElement>('[data-vb-toggle]')
    if (vbBtn) {
      e.stopPropagation()
      const pop = vbBtn.closest('[data-vb-root]')?.querySelector<HTMLElement>('.vb-pop')
      if (pop) {
        const nextOpen = pop.hidden
        pop.hidden = !nextOpen
        vbBtn.setAttribute('aria-expanded', String(nextOpen))
      }
      return
    }
    if (!targetEl.closest('[data-vb-root]')) {
      const pop = root.querySelector<HTMLElement>('.vb-pop')
      const tog = root.querySelector<HTMLElement>('[data-vb-toggle]')
      if (pop) pop.hidden = true
      if (tog) tog.setAttribute('aria-expanded', 'false')
    }
    if (holeConfirm.armed && !targetEl.closest('.cl-go[data-action="resolve"], .cl-hole-confirm')) {
      holeConfirm.reset()
    }
    if (pages && !pages.hidden && btn?.dataset.cl !== 'book') {
      e.stopPropagation()
      if (btn?.dataset.ref != null) pointOut(btn.dataset.ref)
      else if (!targetEl.closest('.cl-pages')) setReader(false)
      return
    }
    if (!btn) return
    if (playing) {
      e.stopPropagation()
      if (btn.dataset.cl === 'skip') skip()
      return
    }
    if (isStateA()) {
      e.preventDefault()
      e.stopPropagation()
      return
    }

    elapsed = 0
    if (btn.dataset.action === 'rehearse') {
      clearMentorHistory(n)
      clearBriefingProgress(n)
    }
    if (btn.dataset.cl === 'slot') {
      pose('point')
      say('点下方金框里的牌，就能排上去。', 'coach')
      if (n === 1) lead()
      return
    }
    if (btn.dataset.cl === 'book') {
      setReader(!!pages?.hidden)
      return
    }
    if (btn.classList.contains('outside')) {
      sought = String(Number(btn.closest<HTMLElement>('.cl-leaf')!.dataset.page) - 1)
      say('这张还在窗外，点「后续窗口」看它哪回合来。', 'coach')
      get('.cl-book')?.classList.add('cue')
      return
    }
    if (btn.dataset.action === 'resolve') {
      e.stopPropagation()
      const holes = b.holeCount ?? 0
      if (holes > 0) {
        if (holeConfirm.armed && btn.dataset.holeConfirm === '1') {
          holeConfirm.reset()
          pendingCompactResolve = true
          act('compact')
        } else {
          holeConfirm.arm(holes)
        }
        return
      }
      void play()
      return
    }
    if (btn.dataset.action?.startsWith('cast:') && btn.getAttribute('aria-disabled') !== 'true' && !reduced) {
      const price = b.hand.find((c) => c.id === btn.dataset.action)?.cost ?? 0
      const from = btn.getBoundingClientRect()
      const idx = b.queueSize
      requestAnimationFrame(() => {
        const placed = host.querySelector<HTMLElement>('.cl-step[data-q="' + idx + '"]')
        if (!placed || placed.closest('.playing, .demo')) return
        const to = placed.getBoundingClientRect()
        if (price > 0) {
          const mana = host.querySelector('.cl-mana')!
          const expense = document.createElement('span')
          expense.className = 'cl-spent'
          expense.textContent = '−' + price
          mana.append(expense)
          const change = expense.animate(
            [{ opacity: 0.1 }, { opacity: 1, offset: 0.28 }, { opacity: 0, translate: '0 -90%' }],
            { duration: 710, easing: 'ease-out' },
          )
          change.finished.then(
            () => expense.remove(),
            () => expense.remove(),
          )
        }
        const dx = from.x + from.width / 2 - to.x - to.width / 2
        const dy = from.y + from.height / 2 - to.y - to.height / 2
        const copy = placed.cloneNode(true) as HTMLElement
        copy.classList.add('cl-flight')
        copy.removeAttribute('data-q')
        copy.tabIndex = -1
        copy.setAttribute('aria-hidden', 'true')
        Object.assign(copy.style, {
          left: to.x + 'px',
          top: to.y + 'px',
          width: to.width + 'px',
          height: to.height + 'px',
          fontSize: getComputedStyle(placed).fontSize,
        })
        document.body.append(copy)
        const flight = copy.animate(
          [
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.14)', opacity: 0.86 },
            { transform: 'translate(0,0)', opacity: 1, offset: 0.82 },
            { opacity: 0 },
          ],
          { duration: 340, easing: 'ease-out' },
        )
        flight.finished.then(
          () => copy.remove(),
          () => copy.remove(),
        )
      })
    }
    if (btn.getAttribute('aria-disabled') === 'true') {
      const card = b.hand.find((c) => c.id === btn.dataset.action)
      const isSecondMiss = ++mistakes >= 2
      say(
        isSecondMiss
          ? LESSON_HELP[n]
          : n === 2 && card?.tier === '术' && card.castCount
            ? '这张「术」封住了，下回合再开。'
            : (card?.disabled ?? '先排一张金框里的牌。'),
        isSecondMiss ? 'help' : 'coach',
      )
      if (!reduced) btn.animate([{ translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 210)
      lead()
    }
  }
  root.onclick = handle

  const savedBrief = getBriefingEntry(v.seed, n, b.round)
  const willIntroduce =
    !a.seen?.includes(n) && (n <= 6 || n === 9 || n === 10) && b.round === 1 && !b.queueSize
  const canResumeRingPush = Boolean(
    savedBrief?.phase === 'ringPush' &&
      n === 3 &&
      b.round === 1 &&
      b.queueSize > 0 &&
      (!savedBrief.queueSig || savedBrief.queueSig === queueSignature(b)),
  )
  const canResumeRescue = Boolean(
    savedBrief?.phase === 'rescue' &&
      n === 6 &&
      b.round === 1 &&
      !a.rescued &&
      savedBrief.pendingAction === 'rescue' &&
      savedBrief.queueSig === queueSignature(b),
  )
  const inFreePlay = !willIntroduce && !canResumeRingPush && !canResumeRescue
  // Immediate visual cue in State B for key highlightActions (warn & undo/remove/rmhole/qslot always override help)
  const hl0 = v.tutorialGuide?.highlightActions?.[0]
  if (
    hl0 &&
    (!a.help || v.tutorialGuide?.tone === 'warn') &&
    inFreePlay &&
    (hl0 === 'undo' ||
      hl0.startsWith('remove:') ||
      hl0.startsWith('rmhole:') ||
      hl0.startsWith('qslot:') ||
      (n <= 3 && b.round <= 2) ||
      (n === 4 && b.round === 1) ||
      (n === 5 && b.round <= 2) ||
      (n === 6 && b.round === 1) ||
      (n === 9 && b.round === 1))
  ) {
    lead()
  }
  if (n === 3 && b.round === 1 && !b.queueSize && inFreePlay && !reduced) {
    get('.cl-card.cue')
      ?.closest('.cl-leaf')
      ?.animate(
        [
          { translate: 'none' },
          { translate: '0 -6%', filter: 'brightness(1.35)', offset: 0.4 },
          { translate: 'none' },
        ],
        { duration: 860, delay: 160, easing: 'ease-out' },
      )
  }
  if (inFreePlay && (rescueIndex > 0 || (n === 6 && a.rescued && b.round === 1 && rescueIndex < 0))) {
    lead()
    const target = get('.cue')
    if (target && !reduced) mentorTrail(root, target, 760)
  }
  if (inFreePlay && n === 4 && b.queue.some((q) => q.tier === '式') && !a.help) pose('block')
  if (inFreePlay && n === 5 && b.round === 2 && !b.queueSize && !dealtL5Round2 && !reduced) {
    dealtL5Round2 = true
    pose('summon')
    const book = get('.cl-teacher i')?.getBoundingClientRect()
    if (book) {
      const returned = Array.from(
        root.querySelectorAll<HTMLElement>('.cl-card[data-name="火焰箭"],.cl-card[data-name="闪电箭"]'),
      )
      returned.forEach((card, i) => {
        const r = card.getBoundingClientRect()
        card.animate(
          [
            {
              translate: book.x - r.x + 'px ' + (book.y - r.y) + 'px',
              scale: 0.25,
              rotate: '-14deg',
              opacity: 0.35,
            },
            { translate: '0 0', scale: 1, rotate: '0deg', opacity: 1 },
          ],
          { duration: 480 / (fast() ? 2 : 1), delay: (i * 110) / (fast() ? 2 : 1), easing: 'ease-out', fill: 'both' },
        )
      })
    }
  }
  if (pendingCompactResolve) {
    pendingCompactResolve = false
    void play()
  } else if (willIntroduce) void introduce()
  else if (canResumeRescue) void resumeRescueFreeze(savedBrief!.lineIndex)
  else if (canResumeRingPush) void resumeRingPush(savedBrief!.lineIndex)
  else if (a.help || n === 3 || (n === 6 && a.rescued && b.round === 1)) pose('point')

  return () => {
    hideTapHint()
    narrator.dispose()
    focus.dispose()
    stopUndoHold()
    holeConfirm.dispose()
    stopDrag()
    document.removeEventListener('keydown', dismissReader)
    document.removeEventListener('visibilitychange', onVisChange)
    clearInterval(clock)
    skip(true)
  }
}
