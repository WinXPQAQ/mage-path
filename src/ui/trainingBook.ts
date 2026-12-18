import type { BattleView, CardView, GameView } from '../game/types'
import { bookPortrait } from './bookEntrance'
import { feedback } from '../game/sound'
import { esc, svgImg } from './cardViews'
import { grimoire } from './art/grimoire'
import './bookReader.css'
import { glyphIcon } from './art/glyphs'
import { art, dedupTokens, effects, essentials, glyphRow, glyphTip, needsExtraEffectText, rim, stamp, tip } from './spellFace'
import { lightRingPush, mix, onRing, turn, type Orbit } from './spellOrbit'
import { arcRingSvg, arcT, hasTrueWrap } from './curvedHand'

const LOCK_SVG =
  '<svg width="1em" height="1em" viewBox="0 0 24 24" stroke="#ffe7bd" stroke-width="2" fill="none"><path d="M7 11V8a5 5 0 0 1 10 0v3m-5 4v3"/><rect x="4" y="11" width="16" height="11" rx="2"/></svg>'

export function face(c: CardView, b: BattleView, n: number, action: string, outside: boolean, predicting: boolean) {
  const all = dedupTokens(effects(c, b))
  const closure = c.disabled && c.castCount > 0 && c.tier !== '咒'
  const disabled = !predicting && (c.disabled || outside)
  const note = predicting
    ? '点出下一窗的三张（顺序不限）。'
    : outside
      ? '窗外法术，轮到时可用。'
      : c.disabled || ''
  const fieldDiscounted = b.field === '源魔永恒阵' && c.tier === '咒' && c.castCount === 1
  const frozenPage = Boolean(c.frozen && !outside && !predicting)
  const costReset = n === 1 && b.round >= 2 && b.queueSize === 0 && c.cost === 0
  const cost = c.castCount && c.tier === '咒' ? '下一次排入消耗 ' : '排入消耗 '
  const costText = frozenPage
    ? `冻结+1费（当前 ${c.cost} 魔），施放或升温可解冻。`
    : fieldDiscounted
      ? `源魔永恒阵减费：${c.cost + 1}→${c.cost} 魔。`
      : cost + c.cost + ' 魔，撤回返还。'
  const label = c.name + ' · ' + c.tier + (frozenPage ? '（已冻结+1费）' : '') + '，' + c.effect + '。' + (note || costText)
  const priceHtml =
    predicting || outside
      ? ''
      : fieldDiscounted
        ? `<span class="cl-price discounted" aria-label="费用由 ${c.cost + 1} 降至 ${c.cost}" ${tip('源魔永恒阵减费｜' + costText)}><s class="was">${c.cost + 1}</s><i>→</i><b>${c.cost}</b></span>`
        : `<span class="cl-price ${c.castCount && c.tier === '咒' ? 'raised' : ''} ${costReset ? 'cost-reset' : ''} ${frozenPage ? 'frozen-cost' : ''}" ${tip((frozenPage ? '已冻结 +1 费｜' : '魔力｜') + costText)}>${c.cost}</span>`
  const closedKind = closure ? 'used' : c.disabled?.includes('魔力') ? 'mana-short' : 'shared-lock'
  const extraEffect = needsExtraEffectText(c, all) ? (c.readableEffect || c.effect).slice(0, 38) : ''
  const deltaNote =
    !outside && !predicting && c.queueManaDelta !== undefined && c.queueManaDelta !== c.cost
      ? `补入空位：本卡 ${c.cost} 费，队列总耗 ${c.queueManaDelta >= 0 ? '+' : ''}${c.queueManaDelta} 魔。`
      : ''
  const tipNote = [frozenPage ? costText : '', deltaNote, note, extraEffect].filter(Boolean).join(' ')
  return `<button class="cl-card ${outside ? 'outside' : ''} ${!predicting && c.disabled ? 'locked' : ''} ${frozenPage ? 'frozen-page' : ''}" data-name="${esc(c.baseName)}" data-rank="${c.tier}" data-el="${c.element}" ${action ? 'data-action="' + action + '"' : ''} aria-label="${esc(label)}" aria-disabled="${!!disabled}" ${glyphTip(c.name + ' · ' + c.tier, all, tipNote)}>
    <span class="cl-card-face">${art(c.baseName)}${rim(c)}${stamp(c.tier, c.baseName, b.field)}
    <strong>${esc(c.name)}</strong>${glyphRow(essentials(c, all, n))}
    ${priceHtml}
    ${frozenPage ? `<span class="cl-frost-tag" aria-label="冰骸冻结 +1费" ${tip('冰骸冻结｜首次施放 +1 费或主动升温即可解冻，并推迟冰骸编织者下一动 1 拍。')}>❄+1</span>` : ''}
    ${!predicting && c.disabled ? `<span class="cl-closed ${closedKind}" ${tip(note)}>${closure ? '✓' : c.disabled.includes('魔力') ? glyphIcon('mana') : LOCK_SVG}</span>` : ''}</span>
  </button>`
}

function l5Placeholders() {
  const items = [
    ['火焰箭', '待导师递回｜展开源魔永恒阵后，导师会把熟悉的火焰箭递还给你。'],
    ['闪电箭', '待导师递回｜展开源魔永恒阵后，导师会把熟悉的闪电箭递还给你。'],
  ] as const
  return items
    .map(
      ([name, desc]) => `<button type="button" class="cl-card placeholder locked" data-placeholder="${name}" aria-disabled="true" aria-label="${name}，尚未解锁，展开法阵后递回" ${tip(desc)}>
        ${art(name)}<strong>${name}</strong><span class="cl-closed shared-lock" aria-hidden="true">${LOCK_SVG}</span><em class="cl-wait-tag">展开阵后递回</em>
      </button>`,
    )
    .join('')
}

export function bookMarkup(v: GameView) {
  const b = v.battle!,
    a = v.academy!,
    n = a.lesson,
    w = b.bookWindow
  if (n === 5 && b.round === 1 && w.totalCards === 1) {
    return `<div class="cl-hand solo l5-waiting">${b.hand.map((c) => face(c, b, n, c.id, false, false)).join('')}${l5Placeholders()}</div>`
  }
  if (n < 3 || w.totalCards === 1)
    return `<div class="cl-hand solo">${b.hand.map((c) => face(c, b, n, c.id, false, false)).join('')}</div>`
  const predicting = !!a.prediction
  const active = a.prediction?.current ?? w.currentIndices
  const guess = a.guess ?? []
  const retry = Math.min(guess.length, (a.prediction?.next.length ?? 1) - 1)
  const cards = a.pages
    .map((page, i) => {
      const card = b.hand.find((c) => c.uid === page.uid)
      const lit = active.includes(i)
      const action = predicting ? 'guess:' + i : card?.id || ''
      const hint = a.prediction && (a.wrong || a.help) ? a.prediction.next.indexOf(i) : -1
      const picked = predicting && guess.includes(i)
      const rejected = predicting && a.wrong && a.wrongPick === i
      const attrs = [
        'cl-leaf',
        lit ? 'lit' : '',
        i === active[0] ? 'start' : '',
        picked ? 'marked' : '',
        rejected ? 'rejected' : '',
        hint >= 0 && hint === retry ? 'guide-start' : '',
        hint >= retry && (a.misses ?? 0) >= 2 ? 'guide-next' : '',
      ].join(' ')
      const t = arcT(i, a.pages.length)
      return `<div class="${attrs}" data-page="${i + 1}" style="--step:${Math.max(0, hint - retry)};--t:${t.toFixed(3)};--t2:${(t * t).toFixed(3)}">
        <span class="cl-page-no" ${tip('书序 ' + (i + 1) + '｜' + (predicting ? (lit ? '上一窗' : '按顺序选择下一窗') : lit ? '金框内，当前可用。' : '尚未轮到这张。'))}>${i + 1}</span>
        ${face(predicting ? page : (card ?? page), b, n, action, !lit && !predicting, predicting)}
        ${picked ? '<span class="cl-pick">✓</span>' : ''}
      </div>`
    })
    .join('')
  const wrap = hasTrueWrap(w, active)
  const litFlags = a.pages.map((_, idx) => active.includes(idx))
  return `<div class="cl-hand indexed cl-curved ${wrap ? 'wraps' : ''}" data-width="${active.length}" data-size="${w.totalCards}">
    <div class="cl-bind" aria-hidden="true"></div>
    <div class="cl-aperture" aria-hidden="true" style="--size-n:${w.totalCards};--window-n:${active.length};--head:${active[0]}"><i></i><i></i></div>
    ${cards}
    ${arcRingSvg({ wraps: wrap, drawBottomReturn: true, litFlags, startPos: active[0] ?? 0 })}
    <div class="cl-link" ${tip('书尾接书头｜从第 ' + (active[0] + 1) + ' 张起，按书序读到末尾，再接第一张。')}><svg viewBox="0 0 640 29" preserveAspectRatio="none" fill="none">
      <path d="M634 27Q634 5 603 5H37Q6 5 6 22" stroke="#f8c777" stroke-width="1.6" opacity=".83"/>
      <path class="cl-glint" d="M634 27Q634 5 603 5H37Q6 5 6 22" stroke="#fff6bd" stroke-width="3" stroke-linecap="round" pathLength="100"/>
      <path d="M0 17 6 27 12 17 6 20Z M634 17 639 23 634 29 629 23Z M330 1 316 5 330 10Z" fill="#ffe092"/>
    </svg></div>
  </div>`
}

const CIRCLED = ['①', '②', '③', '④', '⑤']

export function quizMessage(v: GameView): string {
  const a = v.academy!
  const guess = a.guess ?? []
  if (a.quizSolved) return '没错，下一窗就是 ②③④。'
  if (a.wrong) {
    return (a.misses ?? 0) >= 2
      ? '上窗停在 ①，后面三张是 ②③④，再点。'
      : '这张不在下一窗。上窗停在 ①，往后数三张。'
  }
  if (guess.length > 0) {
    const picked = [...guess]
      .sort((x, y) => x - y)
      .map((i) => CIRCLED[i] ?? String(i + 1))
      .join(' ')
    const left = Math.max(0, 3 - guess.length)
    return `已选 ${picked}，再点 ${left} 张。`
  }
  return '上一窗 ④⑤①，点出下一窗的三张（顺序不限）。'
}

/**
 * L3 R2->R3 standalone quiz modal (<dialog class="cl-quiz-modal">).
 * Completely isolates the player from the underlying R3 hand, cast buttons, and keyboard shortcuts.
 */
export function quizModalMarkup(v: GameView, soundBtnHtml: string): string {
  const a = v.academy!
  const pred = a.prediction!
  const guess = a.guess ?? []
  const solved = Boolean(a.quizSolved)
  const msg = quizMessage(v)
  const prevSet = new Set(pred.current)

  const arrows = Array.from({ length: a.pages.length }, (_, i) => {
    const deg = (i * 360) / a.pages.length
    return `<path d="M263 74 A141 141 0 0 1 304 105" transform="rotate(${deg} 200 200)" stroke="#ffdc8a" stroke-width="3" fill="none" marker-end="url(#qz-arr)"/>`
  }).join('')

  // Unified with L3 opening & R1->R2 push ring: ① at bottom (6 o'clock), advancing clockwise ①→②→③→④→⑤.
  const nodes = a.pages
    .map((p, i) => {
      const theta = (i * 2 * Math.PI) / a.pages.length
      const x = (50 - 35.25 * Math.sin(theta)).toFixed(2)
      const y = (50 + 35.25 * Math.cos(theta)).toFixed(2)
      const isOld = prevSet.has(i)
      const isPicked = guess.includes(i)
      const isBad = Boolean(a.wrong && a.wrongPick === i)
      const cls = ['qz-page', isOld ? 'old' : '', isPicked ? 'picked' : '', isBad ? 'bad' : '']
        .filter(Boolean)
        .join(' ')
      const aria = `第${i + 1}张 ${p.name}${isOld ? '，上一窗可用' : ''}${isPicked ? '，已选，点此撤回' : ''}`
      return `<button type="button" class="${cls}" data-action="guess:${i}" data-qz-idx="${i}" aria-pressed="${isPicked}" aria-label="${esc(aria)}" style="--x:${x}%;--y:${y}%">
        <b>${i + 1}</b>
        ${art(p.baseName)}
        <span>${esc(p.name)}</span>
      </button>`
    })
    .join('')

  const sortedGuess = [...guess].sort((x, y) => x - y)
  const slots = pred.next
    .map((_, i) => {
      const idx = sortedGuess[i]
      const filled = idx !== undefined
      const isCur = !solved && i === sortedGuess.length
      const cls = ['qz-slot', filled ? 'filled' : isCur ? 'cur' : ''].filter(Boolean).join(' ')
      return `<span class="${cls}" data-qz-slot="${i}">${filled ? (CIRCLED[idx] ?? String(idx + 1)) : '?'}</span>`
    })
    .join('')

  return `<dialog class="cl-quiz-modal" data-quiz-modal aria-labelledby="cl-quiz-title" aria-modal="true">
    <div class="qz-card">
      <header class="qz-head">
        <span class="qz-crown">导师小测</span>
        <div class="qz-tools">${soundBtnHtml}<button type="button" class="qz-home" data-action="title" aria-label="保存并返回标题" data-tip="保存并返回标题">⌂</button></div>
      </header>
      <h2 id="cl-quiz-title" tabindex="-1">下一窗是哪三张？</h2>
      <div class="qz-grid">
        <div class="qz-ring">
          <svg viewBox="0 0 400 400" aria-hidden="true">
            <defs>
              <marker id="qz-arr" viewBox="0 0 10 10" markerWidth="6" markerHeight="6" refX="8" refY="5" orient="auto">
                <path d="M0 0L10 5L0 10L2 5Z" fill="#ffd679"/>
              </marker>
            </defs>
            <circle cx="200" cy="200" r="114" fill="#1d2039" stroke="#3f4962"/>
            <circle cx="200" cy="200" r="141" fill="none" stroke="#706c88" stroke-width="1.5"/>
            <g transform="rotate(180 200 200)">
              <path d="M117.12 314.07 A141 141 0 0 1 200 59" fill="none" stroke="#caadff" stroke-width="8" stroke-dasharray="7 7" opacity=".82"/>
              <g>${arrows}</g>
              <path class="qz-win-arc" d="M334.1 156.4 A141 141 0 0 1 117.12 314.07" fill="none" stroke="#ffce70" stroke-width="6.5" opacity="${solved ? '1' : '0'}"/>
            </g>
          </svg>
          <div class="qz-last">上一窗<b>④ ⑤ ①</b></div>
          ${nodes}
        </div>
        <div class="qz-actions">
          <div class="qz-sub">点出下一窗的三张（顺序不限）</div>
          <div class="qz-slots" aria-label="已选槽位">${slots}</div>
          <p class="qz-msg" role="status" aria-live="polite" data-qz-msg>${esc(msg)}</p>
          <div class="qz-foot">
            <button type="button" class="qz-redo" data-quiz="redo">重看换窗</button>
            <button type="button" class="qz-next" data-action="guess:done"${solved ? '' : ' disabled aria-disabled="true"'}>进入第 3 回合</button>
          </div>
        </div>
      </div>
    </div>
  </dialog>`
}

let lastQuizFocusSelector: string | null = null
let activeCloseGuardCleanup: (() => void) | null = null

/**
 * Persistent near-point capture barrier installed when L3 quiz closes via pointer/touch tap on
 * `guess:done`. Decisions are made at `pointerdown` within `durationMs` & `radius`, and any
 * intercepted pointer is tracked by `pointerId` through its matching `pointerup`/`pointercancel`
 * AND synthesized `click` (even if that click lands slightly after `durationMs`), while passing
 * new gestures, distant taps, and keyboard input immediately.
 */
function installQuizCloseGuard(x: number, y: number, durationMs = 480, radius = 36) {
  activeCloseGuardCleanup?.()
  const deadline = performance.now() + durationMs
  const ORPHAN_POINTER_TTL_MS = 2400
  const blockedPointers = new Map<number, number>()
  const pendingClicks: { pid?: number; x: number; y: number; rawTime: number; expiresAt: number }[] = []
  let timer = 0
  const armTimer = (delayMs: number) => {
    if (timer) clearTimeout(timer)
    timer = window.setTimeout(trySweep, delayMs)
  }
  const cleanup = () => {
    if (timer) clearTimeout(timer)
    timer = 0
    blockedPointers.clear()
    pendingClicks.length = 0
    document.removeEventListener('pointerdown', intercept, true)
    document.removeEventListener('pointerup', intercept, true)
    document.removeEventListener('pointercancel', intercept, true)
    document.removeEventListener('click', intercept, true)
    if (activeCloseGuardCleanup === cleanup) activeCloseGuardCleanup = null
  }
  const prunePending = (now: number) => {
    for (const [pid, exp] of blockedPointers) {
      if (exp <= now) blockedPointers.delete(pid)
    }
    for (let i = pendingClicks.length - 1; i >= 0; i--) {
      if (pendingClicks[i].expiresAt <= now) pendingClicks.splice(i, 1)
    }
  }
  const trySweep = () => {
    const now = performance.now()
    prunePending(now)
    if (now >= deadline && blockedPointers.size === 0 && pendingClicks.length === 0) {
      cleanup()
      return
    }
    // Keep a bounded safety sweep until orphan pointers or pending clicks expire.
    if (blockedPointers.size > 0) {
      const nextExp = Math.min(...blockedPointers.values())
      armTimer(Math.max(30, Math.min(1200, nextExp - now + 30)))
    } else if (pendingClicks.length > 0) {
      const nextExp = Math.min(...pendingClicks.map((p) => p.expiresAt))
      armTimer(Math.max(30, Math.min(400, nextExp - now + 30)))
    } else {
      armTimer(Math.max(30, deadline - now + 30))
    }
  }
  const block = (ev: Event) => {
    ev.preventDefault()
    ev.stopPropagation()
    ev.stopImmediatePropagation()
  }
  const intercept = (ev: Event) => {
    const now = performance.now()
    prunePending(now)
    const pe = ev as PointerEvent & MouseEvent
    // Never block keyboard-synthesized clicks (detail === 0 & 0,0).
    if (ev.type === 'click' && pe.detail === 0 && pe.clientX === 0 && pe.clientY === 0) return
    const pid = typeof pe.pointerId === 'number' ? pe.pointerId : undefined
    const near = Math.hypot(pe.clientX - x, pe.clientY - y) <= radius

    if (ev.type === 'pointerdown') {
      if (now <= deadline && near) {
        block(ev)
        if (pid !== undefined) {
          blockedPointers.set(pid, now + ORPHAN_POINTER_TTL_MS)
          armTimer(Math.min(1200, ORPHAN_POINTER_TTL_MS + 30))
        }
        return
      }
      if (now > deadline && blockedPointers.size === 0 && pendingClicks.length === 0) cleanup()
      return
    }

    if (ev.type === 'pointercancel') {
      if (pid !== undefined && blockedPointers.has(pid)) {
        block(ev)
        blockedPointers.delete(pid)
        if (now > deadline && blockedPointers.size === 0 && pendingClicks.length === 0) cleanup()
      }
      return
    }

    if (ev.type === 'pointerup') {
      if (pid !== undefined && blockedPointers.has(pid)) {
        block(ev)
        blockedPointers.delete(pid)
        pendingClicks.push({ pid, x: pe.clientX, y: pe.clientY, rawTime: ev.timeStamp || 0, expiresAt: now + 600 })
        armTimer(650)
        return
      }
      if (now <= deadline && near) {
        block(ev)
        pendingClicks.push({ pid, x: pe.clientX, y: pe.clientY, rawTime: ev.timeStamp || 0, expiresAt: now + 600 })
        armTimer(650)
      }
      return
    }

    if (ev.type === 'click') {
      // Match the synthesized click of any already-intercepted pointer gesture regardless of deadline.
      let matchIdx = -1
      if (pid !== undefined) {
        matchIdx = pendingClicks.findIndex((p) => p.pid === pid)
      }
      if (matchIdx < 0 && pendingClicks.length > 0) {
        matchIdx = pendingClicks.findIndex(
          (p) => (p.rawTime > 0 && ev.timeStamp === p.rawTime) || Math.hypot(pe.clientX - p.x, pe.clientY - p.y) <= radius,
        )
      }
      if (matchIdx >= 0) {
        pendingClicks.splice(matchIdx, 1)
        block(ev)
        if (now > deadline && blockedPointers.size === 0 && pendingClicks.length === 0) cleanup()
        return
      }
      if (pid !== undefined && blockedPointers.has(pid)) {
        blockedPointers.delete(pid)
        block(ev)
        if (now > deadline && blockedPointers.size === 0 && pendingClicks.length === 0) cleanup()
        return
      }
      if (now <= deadline && near) {
        block(ev)
        return
      }
      if (now > deadline && blockedPointers.size === 0 && pendingClicks.length === 0) cleanup()
    }
  }
  document.addEventListener('pointerdown', intercept, true)
  document.addEventListener('pointerup', intercept, true)
  document.addEventListener('pointercancel', intercept, true)
  document.addEventListener('click', intercept, true)
  armTimer(durationMs + 30)
  activeCloseGuardCleanup = cleanup
}

function quizFocusSelectorOf(el: Element | null): string | null {
  if (!(el instanceof HTMLElement)) return null
  if (el.dataset.action) return `[data-action="${CSS.escape(el.dataset.action)}"]`
  if (el.dataset.cl) return `[data-cl="${CSS.escape(el.dataset.cl)}"]`
  if (el.dataset.quiz) return `[data-quiz="${CSS.escape(el.dataset.quiz)}"]`
  return null
}

export const testInstallQuizCloseGuard = installQuizCloseGuard

let activeScrimExitGuardCleanup: (() => void) | null = null

/**
 * Short same-gesture anti-bleed guard installed when State A (briefing / ring-push / rescue)
 * exits on `pointerup`. Swallows the trailing synthesized `click` of that closing gesture within
 * `durationMs` (even across synchronous DOM re-render and touch hit-adjustment), while immediately
 * releasing for any brand-new `pointerdown`, `pointercancel`, keyboard click, or timeout.
 */
export function installScrimExitGuard(
  pid: number | undefined,
  x: number,
  y: number,
  durationMs = 280,
  radius = 44,
): () => void {
  activeScrimExitGuardCleanup?.()
  const deadline = performance.now() + durationMs
  let timer = 0
  const cleanup = () => {
    if (timer) clearTimeout(timer)
    timer = 0
    document.removeEventListener('pointerdown', onEvent, true)
    document.removeEventListener('pointercancel', onEvent, true)
    document.removeEventListener('click', onEvent, true)
    if (activeScrimExitGuardCleanup === cleanup) activeScrimExitGuardCleanup = null
  }
  const onEvent = (ev: Event) => {
    const now = performance.now()
    const pe = ev as PointerEvent & MouseEvent
    if (ev.type === 'pointerdown') {
      // Any brand-new pointer press is an intentional new user action -> release immediately.
      cleanup()
      return
    }
    if (ev.type === 'pointercancel') {
      if (pid === undefined || pe.pointerId === pid) cleanup()
      return
    }
    if (ev.type === 'click') {
      // Never block keyboard-synthesized clicks.
      if (pe.detail === 0 && pe.clientX === 0 && pe.clientY === 0) return
      if (now > deadline) {
        cleanup()
        return
      }
      const samePid = pid !== undefined && typeof pe.pointerId === 'number' && pe.pointerId === pid
      const near = Math.hypot(pe.clientX - x, pe.clientY - y) <= radius
      if (samePid || near) {
        ev.preventDefault()
        ev.stopPropagation()
        ev.stopImmediatePropagation()
        cleanup()
      }
    }
  }
  document.addEventListener('pointerdown', onEvent, true)
  document.addEventListener('pointercancel', onEvent, true)
  document.addEventListener('click', onEvent, true)
  timer = window.setTimeout(cleanup, durationMs + 20)
  activeScrimExitGuardCleanup = cleanup
  return cleanup
}

export function mountQuizModal(
  root: HTMLElement,
  v: GameView,
  reduced: boolean,
  onSoundToggle: (btn: HTMLElement) => void,
): () => void {
  const dlg = root.querySelector<HTMLDialogElement>('[data-quiz-modal]')
  if (!dlg) return () => {}
  // Mark underlying classroom siblings inert while modal is open so nothing leaks clicks or focus.
  for (const child of root.children) {
    if (child instanceof HTMLElement && child !== dlg) child.inert = true
  }
  dlg.oncancel = (e) => e.preventDefault()
  try {
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal()
      else dlg.setAttribute('open', '')
    }
  } catch {
    dlg.setAttribute('open', '')
  }

  const getFocusable = () =>
    Array.from(
      dlg.querySelectorAll<HTMLElement>(
        'button:not([disabled]):not([aria-disabled="true"]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null && !el.hidden)

  // Restore focus to the button the user interacted with across synchronous guess:0..4 redraws.
  if (lastQuizFocusSelector) {
    const target = dlg.querySelector<HTMLElement>(lastQuizFocusSelector)
    if (target && !target.matches(':disabled') && target.getAttribute('aria-disabled') !== 'true') {
      target.focus({ preventScroll: true })
    }
  }

  const a = v.academy!
  const msgEl = dlg.querySelector<HTMLElement>('[data-qz-msg]')
  const buttons = Array.from(dlg.querySelectorAll<HTMLButtonElement>('.qz-page'))
  let serial = 0
  const timers: number[] = []
  let disposed = false

  const clearTimers = () => {
    while (timers.length) clearTimeout(timers.pop()!)
  }

  const clearStepClasses = () => {
    for (const b of buttons) b.classList.remove('step', 'hint', 'step-from')
  }

  const playPath = (list: number[], copy: string, miss = -1) => {
    const id = ++serial
    clearTimers()
    clearStepClasses()
    if (msgEl) msgEl.textContent = copy
    if (miss >= 0) buttons[miss]?.classList.add('bad')
    if (reduced || !list.length) {
      if (list.length >= 2) buttons[list[0]]?.classList.add('step-from')
      if (list.length >= 1) buttons[list[list.length - 1]]?.classList.add('hint')
      return
    }
    let k = 0
    const advance = () => {
      if (disposed || id !== serial) return
      clearStepClasses()
      if (k >= list.length) {
        buttons[list[list.length - 1]]?.classList.add('hint')
        return
      }
      buttons[list[k]]?.classList.add('step')
      k++
      timers.push(window.setTimeout(advance, 380))
    }
    advance()
  }

  // Trigger single-step miss animation immediately when re-rendered with a.wrong === true.
  if (a.wrong && a.wrongSlot !== undefined) {
    const stepPairs: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 3],
    ]
    const pair = stepPairs[Math.min(2, Math.max(0, a.wrongSlot))]
    playPath(pair, quizMessage(v), a.wrongPick ?? -1)
  }

  const onFocusIn = (e: FocusEvent) => {
    const sel = quizFocusSelectorOf(e.target as Element | null)
    if (sel) lastQuizFocusSelector = sel
  }
  dlg.addEventListener('focusin', onFocusIn)

  let lastPointerDown: { x: number; y: number } | null = null
  const onPointerDown = (e: PointerEvent) => {
    lastPointerDown = { x: e.clientX, y: e.clientY }
  }
  dlg.addEventListener('pointerdown', onPointerDown)

  const onClick = (e: MouseEvent) => {
    const sbtn = (e.target as Element).closest<HTMLElement>('button[data-cl="sound"]')
    if (sbtn) {
      e.stopPropagation()
      onSoundToggle(sbtn)
      return
    }
    const redo = (e.target as Element).closest<HTMLElement>('[data-quiz="redo"]')
    if (redo) {
      e.stopPropagation()
      lastQuizFocusSelector = '[data-quiz="redo"]'
      playPath([3, 4, 0, 1, 2, 3], '上一窗 ④⑤①，顺环接着取 ②③④。')
      return
    }
    const pageBtn = (e.target as Element).closest<HTMLElement>('.qz-page')
    if (pageBtn) {
      lastQuizFocusSelector = quizFocusSelectorOf(pageBtn)
      serial++
      clearTimers()
      return
    }
    const nextBtn = (e.target as Element).closest<HTMLButtonElement>('.qz-next')
    if (nextBtn) {
      if (nextBtn.disabled || nextBtn.dataset.committed === '1') {
        e.stopPropagation()
        return
      }
      nextBtn.dataset.committed = '1'
      lastQuizFocusSelector = null
      serial++
      clearTimers()
      // Only guard real pointer/touch taps; keyboard Enter (detail === 0 & 0,0) passes cleanly.
      const pt =
        e.detail > 0 || e.clientX !== 0 || e.clientY !== 0
          ? { x: e.clientX, y: e.clientY }
          : lastPointerDown
      if (pt && (e.detail > 0 || e.clientX !== 0 || e.clientY !== 0)) {
        installQuizCloseGuard(pt.x, pt.y)
      }
      lastPointerDown = null
    }
  }
  dlg.addEventListener('click', onClick)

  // Full circular Tab/Shift+Tab focus trap & out-of-modal focus recovery while modal is open.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    const focusables = getFocusable()
    if (e.key === 'Tab') {
      if (!focusables.length) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      const active = document.activeElement as HTMLElement | null
      const idx = active ? focusables.indexOf(active) : -1
      if (idx < 0) {
        e.preventDefault()
        e.stopPropagation()
        ;(e.shiftKey ? focusables[focusables.length - 1] : focusables[0]).focus({ preventScroll: true })
        return
      }
      if (!e.shiftKey && idx === focusables.length - 1) {
        e.preventDefault()
        e.stopPropagation()
        focusables[0].focus({ preventScroll: true })
        return
      }
      if (e.shiftKey && idx === 0) {
        e.preventDefault()
        e.stopPropagation()
        focusables[focusables.length - 1].focus({ preventScroll: true })
        return
      }
      return
    }
    if (!dlg.contains(e.target as Node)) {
      e.preventDefault()
      e.stopPropagation()
      focusables[0]?.focus({ preventScroll: true })
    }
  }
  document.addEventListener('keydown', onKeyDown, true)

  return () => {
    disposed = true
    serial++
    clearTimers()
    dlg.removeEventListener('focusin', onFocusIn)
    dlg.removeEventListener('pointerdown', onPointerDown)
    dlg.removeEventListener('click', onClick)
    document.removeEventListener('keydown', onKeyDown, true)
    try {
      if (dlg.open) dlg.close()
    } catch {}
    for (const child of root.children) {
      if (child instanceof HTMLElement) child.inert = false
    }
  }
}

export function predictionCue(v: GameView) {
  return { question: quizMessage(v), html: '' }
}

// The mentor's demonstration and the player's answer use the same slots and page numbers.
export function windowStrip(
  pages: CardView[],
  current: number[],
  next: number[],
  chosen: number[],
  wrong = false,
  wrongSlot?: number,
) {
  const blanks = next
    .map((expected, i) => {
      const index = chosen[i]
      if (index === undefined) {
        const isErrSlot = wrong && wrongSlot === i
        return `<span class="cl-answer${isErrSlot ? ' error' : ''}">？</span>`
      }
      return `<span class="cl-answer ${wrong && index !== expected ? 'error' : ''}" data-entry="${index}">${art(pages[index].baseName)}<b>${index + 1}</b></span>`
    })
    .join('')
  return `<div class="cl-question"><span>上一窗　${current.map((i) => i + 1).join(' → ')}</span><span class="cl-arrow">›</span>${blanks}</div>`
}

export function bookReader(b: BattleView) {
  const w = b.bookWindow
  if (w.totalCards <= 2) return ''
  const entry = (index: number, name = false) => {
    const spell = w.slots[index]
    return `<button data-ref="${index}" aria-label="第 ${index + 1} 张，${esc(spell.name)}" aria-pressed="false"><span>${art(spell.baseName)}<small>${index + 1}</small></span>${name ? `<b>${esc(spell.name)}</b>` : ''}</button>`
  }
  const rows = Array.from({ length: w.nextIndices.length ? 4 : 1 }, (_, step) => {
    const order =
      step === 0
        ? w.currentIndices
        : step === 1
          ? w.nextIndices
          : Array.from(
              { length: w.windowWidth },
              (_, i) => (w.nextPointer + (step - 1) * w.windowWidth + i) % w.totalCards,
            )
    return `<div class="cl-itinerary"><b>${step ? '第 ' + (b.round + step) + ' 回合' : '本回合'}</b>${order.map((i) => entry(i)).join('')}</div>`
  })
  return `<button class="cl-book" data-cl="book" aria-label="查看后续窗口" aria-expanded="false" ${tip('法术书｜书尾接书头，形成法术环。思维力决定窗口大小，至少一张留在窗外。战斗外可以调序。')}>${bookPortrait()}<span>后续窗口</span></button>
    <section class="cl-pages" hidden role="dialog" aria-modal="true" aria-label="法术书与法术窗口">
     <button class="folio-close" data-cl="book" aria-label="收起法术书">×</button>
     <div class="folio-board">${svgImg('apprentice-index', () => grimoire(true), 'folio-paper')}</div>
     <div class="folio-index"><strong>法术书</strong><div>${w.slots.map((_, i) => entry(i, true)).join('')}</div></div>
     <div class="folio-windows"><strong>法术窗口</strong>${rows.join('')}<p aria-live="polite">${w.nextIndices.length ? '每回合翻 ' + w.windowWidth + ' 张，书尾接书头。' : '本战预计结束。'}</p></div>
    </section>`
}

// Move only the aperture. The five card elements and their book numbers never swap places.
export function lightWindow(root: HTMLElement, indices: number[]) {
  const hand = root.querySelector('.cl-hand')!
  const frame = hand.querySelector<HTMLElement>('.cl-aperture')!
  const sizeN = Number(frame.style.getPropertyValue('--size-n')) || 5
  const prior = Number(frame.style.getPropertyValue('--head'))
  const head = indices[0] + (indices[0] < prior ? sizeN : 0)
  frame.style.setProperty('--head', String(head))
  const wraps = indices.some((idx, k) => k > 0 && idx === 0 && indices[k - 1] === sizeN - 1)
  hand.classList.toggle('wraps', wraps)
  const oldRing = hand.querySelector('.cr-ring-svg')
  if (oldRing) {
    const litFlags = Array.from({ length: sizeN }, (_, idx) => indices.includes(idx))
    const tpl = document.createElement('template')
    tpl.innerHTML = arcRingSvg({
      wraps,
      drawBottomReturn: true,
      litFlags,
      startPos: indices[0] ?? 0,
    })
    if (tpl.content.firstElementChild) oldRing.replaceWith(tpl.content.firstElementChild)
  }
  hand.querySelectorAll('.cl-leaf').forEach((el, i) => {
    const lit = indices.includes(i)
    el.classList.toggle('lit', lit)
    el.classList.toggle('start', indices[0] === i)
    const card = el.querySelector('.cl-card')!
    card.classList.toggle('outside', !lit)
    card.setAttribute('aria-disabled', String(!lit))
  })
}

// Only the copy crosses the table. The spell stays on its numbered page.
function liftEntry(slot: Element, from: DOMRect, speed: number) {
  const to = slot.getBoundingClientRect()
  const dx = from.x + from.width / 2 - to.x - to.width / 2,
    dy = from.y + from.height / 2 - to.y - to.height / 2
  slot.animate(
    [
      { transform: `translate(${dx}px,${dy}px) scale(1.2)`, opacity: 0.45 },
      { transform: 'translateY(-6%)', opacity: 1, offset: 0.85 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 330 / speed, easing: 'ease-out' },
  )
}

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

/**
 * L3 Turn 1 -> Turn 2 浮环推窗（分步暂停、支持手动翻句、重看换窗与减弱动态静态并排对照）。
 * 五牌按开场法术环原位（①在正下，沿左②③）归环固定，只推金色窗口弧，绝不在中途 ②③④ / ③④⑤ 激活亮框。
 */
export function l3RingPushLines(castCount: number): readonly [string, string, string] {
  return [
    `这回合用了 ${castCount} 次。`,
    '不管用几张，都接着金框末尾往下取。',
    '③ 后是 ④，取 ④⑤ 绕回 ①——新窗 ④⑤①。',
  ]
}

export async function showFirstTurn(
  root: HTMLElement,
  v: GameView,
  pause: (ms: number, still?: number) => Promise<void>,
  stopped: () => boolean,
  reduced: boolean,
  speed: number,
  speakStep?: (msg: string, idx: number, silent?: boolean) => Promise<'next' | 'skip' | 'cancel'>,
  onReplayTrigger?: () => void,
  opts?: {
    startIndex?: number
    resumed?: boolean
    onStep?: (idx: number, text: string) => void
  },
) {
  const a = v.academy!,
    b = v.battle!,
    w = b.bookWindow,
    pages = a.pages,
    next = w.nextIndices
  const hand = root.querySelector<HTMLElement>('.cl-hand')!
  const speech = root.querySelector<HTMLElement>('.cl-bubble[data-age="0"] .cl-bubble-text')
  const leaves = Array.from(hand.querySelectorAll<HTMLElement>('.cl-leaf'))
  const usedIndices = new Set(
    b.queue.map((q) => pages.findIndex((p) => p.uid === q.uid)).filter((i) => i >= 0),
  )
  const castCount = b.queueSize
  const lines = l3RingPushLines(castCount)
  let startIdx = Math.max(0, Math.min(opts?.startIndex ?? 0, lines.length - 1))
  let isResumed = Boolean(opts?.resumed)

  const waitStep = async (idx: number, fallbackMs: number, silent = false) => {
    if (stopped()) return false
    const msg = lines[idx]
    opts?.onStep?.(idx, msg)
    if (speakStep) {
      const res = await speakStep(msg, idx, silent)
      return res === 'next' && !stopped()
    }
    if (speech) speech.innerText = msg
    await pause(fallbackMs, fallbackMs)
    return !stopped()
  }

  root.classList.add('turning', 'ring-push')

  // Reduced-motion mode: clean static side-by-side before/after window comparison with manual step.
  if (reduced) {
    const compare = document.createElement('div')
    compare.className = 'cl-push-compare'
    compare.setAttribute('role', 'region')
    compare.setAttribute('aria-label', '换窗前后对照')
    const renderMiniRow = (indices: number[], title: string, activeCls: string) =>
      `<div class="cl-pc-col ${activeCls}"><b>${title}</b><div class="cl-pc-cards">${indices
        .map(
          (i) =>
            `<span class="cl-pc-tile">${art(pages[i].baseName)}<i>${CIRCLED[i] ?? i + 1}</i><small>${esc(pages[i].name)}</small></span>`,
        )
        .join('<em>→</em>')}</div></div>`
    compare.innerHTML = `${renderMiniRow(w.currentIndices, '上一窗 ①②③', 'before')}<span class="cl-pc-arrow">⇒</span>${renderMiniRow(next, '新窗 ④⑤①', 'after')}`
    root.append(compare)
    try {
      for (let idx = startIdx; idx < lines.length; idx++) {
        if (!(await waitStep(idx, 1100, isResumed && idx === startIdx))) break
      }
      lightWindow(root, next)
    } finally {
      compare.remove()
      root.classList.remove('ring-push')
      lightWindow(root, next)
    }
    return
  }

  const overlay = document.createElement('div')
  overlay.className = 'cl-orbit cl-push-orbit'
  overlay.setAttribute('aria-hidden', 'true')
  overlay.innerHTML =
    '<canvas></canvas>' +
    pages
      .map(
        (c, i) =>
          `<div class="orbit-spell${usedIndices.has(i) ? ' used-glow' : ''}">${art(c.baseName)}${rim(c)}<strong>${esc(c.name)}</strong><b>${i + 1}</b></div>`,
      )
      .join('')
  root.append(overlay)

  const replayBtn = document.createElement('button')
  replayBtn.type = 'button'
  replayBtn.className = 'cl-push-replay'
  replayBtn.dataset.cl = 'push-replay'
  replayBtn.textContent = '重看换窗'
  replayBtn.hidden = true
  root.append(replayBtn)

  const canvas = overlay.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const cards = Array.from(overlay.querySelectorAll<HTMLElement>('.orbit-spell'))

  function measure() {
    const rect = root.getBoundingClientRect(),
      rw = root.clientWidth || 1,
      rh = root.clientHeight || 1
    const narrow = rw <= rh
    const cardSize = Math.min(rw * (narrow ? 0.184 : 0.148), rh * (narrow ? 0.109 : 0.141))
    overlay.style.setProperty('--face', cardSize + 'px')
    const density = Math.min(2, devicePixelRatio || 1, 1800 / Math.max(rw, rh))
    canvas.width = Math.round(rw * density)
    canvas.height = Math.round(rh * density)
    ctx.setTransform(canvas.width / rw, 0, 0, canvas.height / rh, 0, 0)
    const orbit: Orbit = {
      x: rw * (narrow ? 0.5 : 0.535),
      y: rh * (narrow ? 0.44 : 0.415),
      rx: Math.min(rw * (narrow ? 0.346 : 0.303), rh * 0.455),
      ry: Math.min(rw * 0.282, rh * (narrow ? 0.166 : 0.178)),
      phase: -0.06,
      step: turn / pages.length,
      card: cardSize,
    }
    const seats = leaves.map((el) => {
      const r = el.getBoundingClientRect()
      return {
        x: ((r.left - rect.left + r.width / 2) * rw) / (rect.width || 1),
        y: ((r.top - rect.top + r.height / 2) * rh) / (rect.height || 1),
        width: (r.width * rw) / (rect.width || 1),
      }
    })
    return { rw, rh, orbit, seats }
  }

  let geom = measure()
  let lastRender: { p: number; elapsed: number } | null = null
  const resize = new ResizeObserver(() => {
    geom = measure()
    if (lastRender) renderAt(lastRender.p, lastRender.elapsed)
  })
  resize.observe(root)

  let raf = 0

  function renderAt(p: number, elapsedMs: number) {
    lastRender = { p, elapsed: elapsedMs }
    const { rw, rh, orbit: o, seats } = geom
    const lift = smooth(p / 0.16) - smooth((p - 0.76) / 0.24)
    const u = smooth((p - 0.16) / 0.43)
    const done = u >= 1
    const head = w.windowWidth * u
    const pauseProgress = done ? Math.min(1, Math.max(0, (p - 0.59) / 0.17)) : 0
    const wrapGlow = done && p < 0.78 ? Math.sin(pauseProgress * Math.PI) * 0.75 + 0.25 : 0

    const handAlpha = p < 0.16 ? 1 - smooth(p / 0.12) : p > 0.76 ? smooth((p - 0.78) / 0.22) : 0
    hand.style.opacity = String(handAlpha)

    ctx.clearRect(0, 0, rw, rh)
    if (lift > 0.01) {
      ctx.globalAlpha = lift
      lightRingPush(ctx, o, elapsedMs, pages.length, head, w.windowWidth, wrapGlow)
      ctx.globalAlpha = 1
    }

    cards.forEach((el, i) => {
      const seat = seats[i]
      if (!seat) return
      const ringPt = onRing(o, i * o.step)
      const cx = mix(seat.x, ringPt.x, lift)
      const cy = mix(seat.y, ringPt.y, lift)
      const scale = mix(seat.width / o.card, 1, lift)
      const cardOpacity = p > 0.88 ? 1 - smooth((p - 0.88) / 0.12) : 1
      el.style.opacity = String(cardOpacity)
      el.style.transform = `translate3d(${cx}px,${cy}px,0) scale(${scale})`
      // Strictly never light intermediate 3-card frames during travel (0 < u < 1).
      const atStart = u === 0
      const inWin = done ? next.includes(i) : atStart ? w.currentIndices.includes(i) : false
      const veiled = done ? !next.includes(i) : atStart ? !w.currentIndices.includes(i) : false
      el.classList.toggle('in-window', inWin)
      el.classList.toggle('veiled', veiled)
      el.classList.toggle('used-glow', usedIndices.has(i) && p < 0.22)
    })
  }

  const animateRange = async (fromP: number, toP: number, durMs: number) => {
    const scaled = Math.max(120, durMs / speed)
    const startTime = performance.now()
    await new Promise<void>((resolveDone) => {
      const tick = (now: number) => {
        if (stopped() || !root.isConnected) {
          resolveDone()
          return
        }
        const elapsed = now - startTime
        const k = Math.min(1, Math.max(0, elapsed / scaled))
        const p = fromP + (toP - fromP) * k
        renderAt(p, elapsed * speed)
        if (k < 1) raf = requestAnimationFrame(tick)
        else resolveDone()
      }
      raf = requestAnimationFrame(tick)
    })
  }

  let replayRequested = false
  replayBtn.onclick = (e) => {
    e.stopPropagation()
    replayRequested = true
    onReplayTrigger?.()
  }

  try {
    let keepLoop = true
    while (keepLoop && !stopped()) {
      keepLoop = false
      replayRequested = false
      replayBtn.hidden = true

      // Phase 1: Lift to ring, hold on ①②③ with actual cast count.
      if (startIdx === 0) {
        if (isResumed) renderAt(0.16, 460)
        else await animateRange(0, 0.16, 460)
        if (stopped()) return
        if (!(await waitStep(0, 950, isResumed))) return
        isResumed = false
      }

      // Phase 2: Explain moving from tail of frame, then smoothly sweep arc ① -> ④ without lighting intermediates.
      if (startIdx <= 1) {
        if (isResumed && startIdx === 1) renderAt(0.16, 460)
        if (!(await waitStep(1, 1050, isResumed && startIdx === 1))) return
        isResumed = false
        if (stopped()) return
        await animateRange(0.16, 0.62, 1150)
        if (stopped()) return
        feedback('page')
      }

      // Phase 3: Hold on lit ④⑤① wrap, allow replay or advance.
      if (isResumed && startIdx === 2) renderAt(0.62, 1610)
      replayBtn.hidden = false
      const ok = await waitStep(2, 1200, isResumed && startIdx === 2)
      isResumed = false
      if (stopped()) return
      if (replayRequested) {
        startIdx = 0
        isResumed = false
        keepLoop = true
        continue
      }
      if (!ok) return

      replayBtn.hidden = true
      lightWindow(root, next)
      hand.classList.add('tracing')
      await animateRange(0.76, 1, 520)
    }
  } finally {
    cancelAnimationFrame(raf)
    resize.disconnect()
    overlay.remove()
    replayBtn.remove()
    hand.style.opacity = ''
    hand.classList.remove('tracing')
    root.classList.remove('ring-push')
    lightWindow(root, next)
  }
}

// The UI redraws synchronously after a guess. Use the new row to show what was
// accepted, including the last pick, without blocking an immediate cast.
export function animatePick(host: HTMLElement, event: MouseEvent, v: GameView, speed: number) {
  const card = (event.target as Element).closest<HTMLElement>('[data-action^="guess:"]')
  if (!card) return
  const index = Number(card.dataset.action!.split(':')[1])
  const from = card.getBoundingClientRect()
  // Wait for the delegated click on the host to commit the pick before measuring.
  requestAnimationFrame(() => {
    const root = host.querySelector('.classroom.l3')
    if (!root || root.querySelector('.cl-mini') || root.matches('.playing, .demo')) return
    const line = root.querySelector<HTMLElement>('.cl-line')!
    if (!root.classList.contains('predicting')) {
      const a = v.academy!,
        { current, next } = a.prediction!
      line.insertAdjacentHTML('beforeend', windowStrip(a.pages, current, next, next))
      const strip = line.querySelector('.cl-question')!
      const fade = strip.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], {
        duration: 1100 / speed,
      })
      fade.onfinish = () => strip.remove()
    }
    const slot = line.querySelector('[data-entry="' + index + '"]')
    if (slot) liftEntry(slot, from, speed)
  })
}
