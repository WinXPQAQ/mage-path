import { feedback } from '../game/sound'
import { esc } from './cardViews'
import { isReducedMotion } from './prefs'
import { tip } from './spellFace'

const HINT_STORAGE_KEY = 'mage-path.queue.hint.v1'

export function isQueueHintDismissed(): boolean {
  try {
    return localStorage.getItem(HINT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function markQueueFeatureUsed(): void {
  try {
    localStorage.setItem(HINT_STORAGE_KEY, '1')
  } catch {
    // ignore storage failures
  }
}

export function holePromptText(count: number): string {
  return count <= 1
    ? '你有一个空位没有处理。\n要把法术向前自动填充吗？'
    : `你有 ${count} 个空位没有处理。\n要把法术向前自动填充吗？`
}

export function queueDiscoveryHintHtml(queueSize: number): string {
  if (queueSize < 2 || isQueueHintDismissed()) return ''
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const text = coarse
    ? '点卡片右上 × 撤下 · 拖出轨道撤回 · 长按 ↶ 清空'
    : '右键撤下留空位 · 拖动换序 · 长按 ↶ 清空'
  return `<div class="cl-q-hint" role="note">${esc(text)}</div>`
}

let clearFlashUntil = 0
let clearFlashTimer = 0

export function undoHoldButtonHtml(canUndo: boolean, extraClass = ''): string {
  const flash = typeof performance !== 'undefined' && performance.now() < clearFlashUntil ? 'filled' : ''
  const cls = ['cl-undo-btn', extraClass, flash].filter(Boolean).join(' ')
  return `<button type="button" class="${cls}" data-action="undo" data-undo-hold="1" aria-label="轻点撤回末张，长按清空队列" aria-disabled="${!canUndo}" ${tip(
    canUndo ? '撤回 / 清空｜轻点撤回末张 · 长按 0.6 秒清空队列' : '无可撤回法术',
  )}><span class="cl-undo-fill" aria-hidden="true"></span><span class="cl-undo-glyph" aria-hidden="true">↶</span><span class="cl-undo-label" aria-hidden="true">撤回</span></button>`
}

export interface UndoHoldOptions {
  locked: () => boolean
  canUndo: () => boolean
  onUndo: () => void
  onClear: () => void
  onInteract?: () => void
}

export const UNDO_TAP_MAX_MS = 180
export const UNDO_HOLD_FULL_MS = 630
const UNDO_CANCEL_MOVE_PX = 16

/**
 * Unified single-button undo (tap < 180ms) + liquid-fill clear (hold 180ms -> 630ms) + keyboard shortcuts.
 * Shared 100% by Classroom and Formal Battle (FieldHud).
 */
export function mountUndoHold(root: HTMLElement, opts: UndoHoldOptions): () => void {
  const ac = new AbortController()
  const sig = { signal: ac.signal }

  let activeBtn: HTMLButtonElement | null = null
  let pointerId = -1
  let startAt = 0
  let startEventTs = 0
  let raf = 0
  let holdTimer = 0
  let holdStarted = false
  let firedClear = false
  let ignoreNextClick = false

  const setFill = (btn: HTMLButtonElement, pct: number) => {
    btn.style.setProperty('--fill', `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`)
  }
  const setLabel = (btn: HTMLButtonElement, text: string) => {
    const lbl = btn.querySelector<HTMLElement>('.cl-undo-label')
    if (lbl && lbl.textContent !== text) lbl.textContent = text
  }

  const cleanup = (recede: boolean) => {
    cancelAnimationFrame(raf)
    raf = 0
    window.clearTimeout(holdTimer)
    holdTimer = 0
    const btn = activeBtn
    activeBtn = null
    if (btn) {
      if (pointerId >= 0 && btn.hasPointerCapture(pointerId)) {
        try {
          btn.releasePointerCapture(pointerId)
        } catch {
          // ignore
        }
      }
      btn.classList.remove('holding')
      if (recede) {
        btn.classList.add('receding')
        setFill(btn, 0)
        setLabel(btn, '撤回')
        window.setTimeout(() => btn.classList.remove('receding'), 170)
      } else {
        setFill(btn, 0)
        setLabel(btn, '撤回')
      }
    }
    pointerId = -1
    holdStarted = false
  }

  const commitClear = () => {
    if (firedClear || !activeBtn || !activeBtn.isConnected || opts.locked() || !opts.canUndo()) return
    firedClear = true
    ignoreNextClick = true
    clearFlashUntil = performance.now() + 140
    const btn = activeBtn
    setFill(btn, 100)
    btn.classList.add('filled')
    cleanup(false)
    markQueueFeatureUsed()
    opts.onInteract?.()
    opts.onClear()
    const freshBtn = document.querySelector<HTMLElement>('[data-undo-hold="1"]')
    if (freshBtn) freshBtn.classList.add('filled')
    window.clearTimeout(clearFlashTimer)
    clearFlashTimer = window.setTimeout(() => {
      clearFlashUntil = 0
      clearFlashTimer = 0
      btn.classList.remove('filled')
      document.querySelectorAll<HTMLElement>('[data-undo-hold="1"].filled').forEach((el) => {
        el.classList.remove('filled')
      })
    }, 135)
  }

  const tick = () => {
    if (!activeBtn || !activeBtn.isConnected || opts.locked() || !opts.canUndo()) {
      cleanup(true)
      return
    }
    const elapsed = performance.now() - startAt
    if (elapsed >= UNDO_TAP_MAX_MS) {
      if (!holdStarted) {
        holdStarted = true
        activeBtn.classList.remove('receding')
        activeBtn.classList.add('holding')
        setLabel(activeBtn, '清空')
      }
      const progress = Math.min(1, (elapsed - UNDO_TAP_MAX_MS) / (UNDO_HOLD_FULL_MS - UNDO_TAP_MAX_MS))
      setFill(activeBtn, progress * 100)
      if (elapsed >= UNDO_HOLD_FULL_MS) {
        commitClear()
        return
      }
    }
    raf = requestAnimationFrame(tick)
  }

  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return
      const btn = (e.target as Element).closest<HTMLButtonElement>('[data-undo-hold="1"]')
      if (!btn || !root.contains(btn)) return
      if (opts.locked() || !opts.canUndo() || btn.getAttribute('aria-disabled') === 'true') return
      cleanup(false)
      firedClear = false
      ignoreNextClick = false
      activeBtn = btn
      pointerId = e.pointerId
      startAt = performance.now()
      startEventTs = e.timeStamp
      holdStarted = false
      try {
        btn.setPointerCapture(e.pointerId)
      } catch {
        // ignore
      }
      holdTimer = window.setTimeout(() => {
        commitClear()
      }, UNDO_HOLD_FULL_MS)
      raf = requestAnimationFrame(tick)
    },
    sig,
  )

  root.addEventListener(
    'pointermove',
    (e) => {
      if (!activeBtn || e.pointerId !== pointerId) return
      const r = activeBtn.getBoundingClientRect()
      const outside =
        e.clientX < r.left - UNDO_CANCEL_MOVE_PX ||
        e.clientX > r.right + UNDO_CANCEL_MOVE_PX ||
        e.clientY < r.top - UNDO_CANCEL_MOVE_PX ||
        e.clientY > r.bottom + UNDO_CANCEL_MOVE_PX
      if (outside) {
        ignoreNextClick = true
        cleanup(true)
      }
    },
    sig,
  )

  root.addEventListener(
    'pointerup',
    (e) => {
      if (!activeBtn || e.pointerId !== pointerId) return
      const perfElapsed = performance.now() - startAt
      if (perfElapsed >= UNDO_HOLD_FULL_MS) {
        commitClear()
        return
      }
      const evElapsed = startEventTs > 0 && e.timeStamp >= startEventTs ? e.timeStamp - startEventTs : -1
      const useEvClock =
        !holdStarted &&
        evElapsed >= 0 &&
        Math.abs(startAt - startEventTs) < 80 &&
        (perfElapsed < 150 || evElapsed > 30)
      const elapsed = useEvClock ? evElapsed : perfElapsed
      const wasHolding = holdStarted || elapsed >= UNDO_TAP_MAX_MS
      cleanup(wasHolding)
      ignoreNextClick = true
      if (firedClear) return
      if (!wasHolding && !opts.locked() && opts.canUndo()) {
        opts.onInteract?.()
        opts.onUndo()
      }
    },
    sig,
  )

  const abortPointer = (e: PointerEvent) => {
    if (activeBtn && e.pointerId === pointerId) {
      ignoreNextClick = true
      cleanup(true)
    }
  }
  root.addEventListener('pointercancel', abortPointer, sig)
  root.addEventListener('lostpointercapture', abortPointer, sig)
  window.addEventListener('blur', () => cleanup(true), sig)

  // Keyboard activation fallback (Enter/Space on focused button triggers short undo)
  root.addEventListener(
    'click',
    (e) => {
      const btn = (e.target as Element).closest<HTMLButtonElement>('[data-undo-hold="1"]')
      if (!btn || !root.contains(btn)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (ignoreNextClick) {
        ignoreNextClick = false
        return
      }
      if (e.detail === 0 && !opts.locked() && opts.canUndo() && btn.getAttribute('aria-disabled') !== 'true') {
        opts.onInteract?.()
        opts.onUndo()
      }
    },
    { ...sig, capture: true },
  )

  // Global keyboard shortcuts: Ctrl/Cmd+Z or Backspace = undo; Shift+Backspace = clear
  const onKeyDown = (e: KeyboardEvent) => {
    if (opts.locked() || !opts.canUndo()) return
    const target = e.target as HTMLElement | null
    if (target && (target.matches('input,textarea,select') || target.isContentEditable)) return
    if (document.querySelector('dialog[open]')) return
    const key = e.key
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (key === 'z' || key === 'Z')) {
      e.preventDefault()
      opts.onInteract?.()
      opts.onUndo()
      return
    }
    if (key === 'Backspace' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      opts.onInteract?.()
      if (e.shiftKey) {
        markQueueFeatureUsed()
        opts.onClear()
      } else {
        opts.onUndo()
      }
    }
  }
  window.addEventListener('keydown', onKeyDown, sig)

  return () => {
    cleanup(false)
    ac.abort()
  }
}

export interface HoleConfirmController {
  readonly armed: boolean
  arm(count: number): void
  reset(): void
  dispose(): void
}

export interface HoleConfirmOptions {
  onArmChange?: (armed: boolean) => void
}

/**
 * Two-step confirmation for unresolved queue holes when clicking the primary cast button ("施放").
 * - First click with holes >= 1: amber-pulses holes, renders Master's exact prompt popover,
 *   and switches the primary button text to "再次确认" (data-hole-confirm="1").
 * - Second click on "再次确认": caller invokes compact + resolve.
 * - Any queue/target/state mutation, Escape, or outside click resets immediately.
 */
export function createHoleConfirm(root: HTMLElement, opts?: HoleConfirmOptions): HoleConfirmController {
  let armed = false
  let popEl: HTMLElement | null = null
  let savedLabel = ''
  const ac = new AbortController()

  const getPrimary = () => root.querySelector<HTMLButtonElement>('.cl-go[data-action="resolve"]')

  const removePop = () => {
    popEl?.remove()
    popEl = null
  }

  const reset = () => {
    if (!armed && !popEl) return
    const wasArmed = armed
    armed = false
    root.classList.remove('hole-warn')
    removePop()
    const btn = getPrimary()
    if (btn) {
      delete btn.dataset.holeConfirm
      btn.classList.remove('confirm-compact')
      if (savedLabel) {
        btn.innerHTML = savedLabel
        savedLabel = ''
      }
    }
    if (wasArmed) opts?.onArmChange?.(false)
  }

  const arm = (count: number) => {
    const btn = getPrimary()
    if (!btn) return
    if (!armed) savedLabel = btn.innerHTML
    armed = true
    root.classList.add('hole-warn')
    btn.dataset.holeConfirm = '1'
    btn.classList.add('confirm-compact')
    btn.textContent = '再次确认'
    if (!isReducedMotion()) {
      for (const hole of root.querySelectorAll<HTMLElement>('.cl-hole')) {
        hole.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
          { duration: 360, easing: 'ease-out' },
        )
      }
    }
    removePop()
    const pop = document.createElement('div')
    pop.className = 'cl-hole-confirm'
    pop.setAttribute('role', 'alert')
    pop.dataset.holeConfirmPop = '1'
    const lines = holePromptText(count).split('\n')
    pop.innerHTML = `<p>${lines.map((l) => esc(l)).join('<br>')}</p>`
    const footer = btn.closest('footer') ?? root
    footer.append(pop)
    popEl = pop
    opts?.onArmChange?.(true)
    feedback('page')
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (armed && e.key === 'Escape') {
        e.stopPropagation()
        reset()
      }
    },
    { signal: ac.signal, capture: true },
  )

  return {
    get armed() {
      return armed
    },
    arm,
    reset,
    dispose() {
      reset()
      ac.abort()
    },
  }
}
