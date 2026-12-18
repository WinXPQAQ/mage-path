import { dragDistance } from './cardDrag'
import { isReducedMotion } from './prefs'
import { markQueueFeatureUsed } from './queueControls'
import { hideCardTip } from './tip'

type Options = {
  locked: () => boolean
  move: (fromSlot: number, toSlot: number) => void
  swap?: (slotA: number, slotB: number) => void
  insertAtGap?: (fromSlot: number, gap: number) => void
  remove?: (slotIdx: number) => void
  removeHole?: (slotIdx: number) => void
  selectHole?: (slotIdx: number) => void
  castAt?: (uid: string, slotIdx: number) => void
  onNotice?: (text: string) => void
  onInteract?: () => void
}

const TOUCH_OUT_MIN_DY = 44
const TOUCH_OUT_RATIO = 1.15

function slotOf(el: HTMLElement | null | undefined): number {
  if (!el) return -1
  const raw = el.dataset.slot ?? el.dataset.q
  if (raw == null || raw === '') return -1
  const n = Number(raw)
  return Number.isInteger(n) ? n : -1
}

function isLockedStep(el: HTMLElement): boolean {
  return el.dataset.locked === '1' || el.dataset.locked === 'true'
}

function shakeElement(el: HTMLElement) {
  if (isReducedMotion()) return
  el.animate([{ translate: '-4px 0' }, { translate: '4px 0' }, { translate: '-2px 0' }, { translate: '0 0' }], {
    duration: 210,
    easing: 'ease-out',
  })
}

function makeGhost(source: HTMLElement): HTMLElement {
  const r = source.getBoundingClientRect()
  const ghost = source.cloneNode(true) as HTMLElement
  ghost.classList.remove('active', 'cue', 'picked')
  for (const key of ['data-action', 'data-uid', 'data-q', 'data-slot', 'id']) ghost.removeAttribute(key)
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  ghost.classList.add('card-drag-copy')
  const style = getComputedStyle(source)
  for (const v of ['--el', '--el-glow', '--el-gem', '--el-base', '--el-dark', '--el-banner', '--seal-size']) {
    const val = style.getPropertyValue(v)
    if (val) ghost.style.setProperty(v, val)
  }
  Object.assign(ghost.style, {
    left: r.left + 'px',
    top: r.top + 'px',
    width: source.offsetWidth + 'px',
    height: source.offsetHeight + 'px',
    scale: String(r.width / Math.max(1, source.offsetWidth)),
    font: style.font,
    color: style.color,
    textAlign: style.textAlign,
  })
  document.body.append(ghost)
  return ghost
}

type DragMode = 'queue' | 'hand'

type ActiveDrag = {
  mode: DragMode
  source: HTMLElement
  fromSlot: number
  castUid: string
  pointerId: number
  pointerType: string
  startX: number
  startY: number
  curX: number
  curY: number
  lift: number
  ghost?: HTMLElement
  removePill?: HTMLElement
  insertBar?: HTMLElement
  dropHole?: HTMLElement | null
  dropKind: 'none' | 'hole' | 'gap'
  dropTargetSlot: number
  dropGap: number
  dropRemove: boolean
  scrollEl?: HTMLElement | null
}

/**
 * Unified queue interaction controller shared 100% by Classroom and Formal Battle (FieldHud):
 * - Right-click on blue card -> remove:<slot> (leaves in-place hole unless at tail)
 * - Right-click on hole -> rmhole:<slot>
 * - Click top-right × on blue card or hole -> remove / rmhole immediately
 * - Click hole -> selecthole:<slot>
 * - Drag blue card within track -> live 3px gold insertion bar or drop into hole
 * - Drag blue card outside track / toward hand -> coral-red "松手撤回" -> remove:<slot>
 * - Drag hand card into track -> cast-at:<uid>:<slot>
 * - Accessible two-click keyboard/click swap fallback
 */
export function mountQueueDrag(root: HTMLElement, options: Options) {
  const ac = new AbortController()
  const sig = { signal: ac.signal }
  let selected: HTMLElement | undefined
  let drag: ActiveDrag | undefined
  let ignoreClick = false
  let scrollFrame = 0

  const clearSelection = () => {
    selected?.classList.remove('active')
    selected = undefined
  }

  const clearVisuals = (d: ActiveDrag) => {
    d.ghost?.remove()
    d.removePill?.remove()
    d.insertBar?.remove()
    d.dropHole?.classList.remove('drop-into')
    d.source.classList.remove('drag-source')
    root.classList.remove('queue-dragging')
  }

  const ensureInsertBar = (d: ActiveDrag): HTMLElement => {
    if (!d.insertBar) {
      const bar = document.createElement('div')
      bar.className = 'cl-insert-bar'
      bar.setAttribute('aria-hidden', 'true')
      document.body.append(bar)
      d.insertBar = bar
    }
    return d.insertBar
  }

  const hideInsertBar = (d: ActiveDrag) => {
    if (d.insertBar) d.insertBar.style.display = 'none'
  }

  const setRemoveVisual = (d: ActiveDrag, on: boolean) => {
    d.dropRemove = on
    if (d.ghost) d.ghost.classList.toggle('drag-remove-out', on)
    if (on) {
      if (!d.removePill) {
        const pill = document.createElement('div')
        pill.className = 'cl-drag-remove-badge'
        pill.textContent = '松手撤回'
        pill.setAttribute('aria-hidden', 'true')
        document.body.append(pill)
        d.removePill = pill
      }
      d.removePill.style.left = d.curX + 'px'
      d.removePill.style.top = Math.max(18, d.curY - 46) + 'px'
      d.removePill.style.display = 'block'
    } else if (d.removePill) {
      d.removePill.style.display = 'none'
    }
  }

  const updateDrag = (d: ActiveDrag) => {
    const track = root.querySelector<HTMLElement>('.cl-track')
    const lineEl = root.querySelector<HTMLElement>('.cl-line')
    const trackRect = track?.getBoundingClientRect()
    const bandRect = trackRect ?? lineEl?.getBoundingClientRect()
    const x = d.curX
    const y = d.curY
    const dx = x - d.startX
    const dy = y - d.startY

    d.dropHole?.classList.remove('drop-into')
    d.dropHole = null
    d.dropKind = 'none'
    d.dropTargetSlot = -1
    d.dropGap = -1
    hideInsertBar(d)

    // Check drag-out-to-remove for queue cards using unified track band:
    // Inside tolerance [top - 42, bottom + 36], neutral buffer (top - 48 .. top - 42], remove strictly beyond > 48px above track or over hand.
    if (d.mode === 'queue') {
      const handZone = root.querySelector<HTMLElement>('.cl-hand, .fd-hand')
      const handRect = handZone?.getBoundingClientRect()
      const overHand = Boolean(
        handRect && x >= handRect.left && x <= handRect.right && y >= handRect.top - 12 && y <= handRect.bottom + 12,
      )
      const outsideTrack = Boolean(
        bandRect &&
          (y > bandRect.bottom + 36 ||
            y < bandRect.top - 48 ||
            x < bandRect.left - 44 ||
            x > bandRect.right + 44),
      )
      const touchVerticalOk =
        d.pointerType !== 'touch' || (Math.abs(dy) > TOUCH_OUT_MIN_DY && Math.abs(dy) > Math.abs(dx) * TOUCH_OUT_RATIO)
      if ((overHand || outsideTrack) && touchVerticalOk) {
        setRemoveVisual(d, true)
        return
      }
      setRemoveVisual(d, false)
    }

    if (!track || !bandRect) return
    const inTrackBand =
      x >= bandRect.left - 34 &&
      x <= bandRect.right + 34 &&
      y >= bandRect.top - 42 &&
      y <= bandRect.bottom + 36
    if (!inTrackBand) return

    // 1. Direct hit on a hole -> highlight .drop-into
    const holes = [...track.querySelectorAll<HTMLElement>('.cl-hole[data-slot]')]
    for (const h of holes) {
      const r = h.getBoundingClientRect()
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 14 && y <= r.bottom + 14) {
        h.classList.add('drop-into')
        d.dropHole = h
        d.dropKind = 'hole'
        d.dropTargetSlot = slotOf(h)
        return
      }
    }

    // 2. Otherwise compute nearest unlocked slot seam (gap 0..slots.length) for 3px gold insertion bar
    const slotEls = [...track.querySelectorAll<HTMLElement>('.cl-step[data-slot], .cl-hole[data-slot]')].filter(
      (el) => el !== d.source && !(el.classList.contains('cl-step') && isLockedStep(el)),
    )
    if (!slotEls.length) {
      if (d.mode === 'hand') {
        const bar = ensureInsertBar(d)
        bar.style.display = 'block'
        bar.style.left = bandRect.left + bandRect.width / 2 + 'px'
        bar.style.top = bandRect.top + 6 + 'px'
        bar.style.height = Math.max(44, bandRect.height - 12) + 'px'
        d.dropKind = 'gap'
        d.dropTargetSlot = 0
        d.dropGap = 0
      }
      return
    }

    let bestEl = slotEls[0]
    let bestDist = Infinity
    let after = false
    for (const el of slotEls) {
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const dist = Math.abs(x - cx)
      if (dist < bestDist) {
        bestDist = dist
        bestEl = el
        after = x > cx
      }
    }
    const br = bestEl.getBoundingClientRect()
    const targetSlot = slotOf(bestEl)
    const gap = after ? targetSlot + 1 : targetSlot
    d.dropKind = 'gap'
    d.dropGap = gap
    d.dropTargetSlot = gap
    const bar = ensureInsertBar(d)
    bar.style.display = 'block'
    bar.style.left = (after ? br.right + 3 : br.left - 3) + 'px'
    bar.style.top = br.top + 'px'
    bar.style.height = br.height + 'px'
  }

  const scrollEdge = () => {
    const d = drag
    const el = d?.scrollEl
    if (!d || !el || !d.ghost) return
    if (!d.source.isConnected || !root.contains(d.source)) return cancel()
    const r = el.getBoundingClientRect()
    const zone = 26
    const move = Math.max(
      -1,
      Math.min(1, (Math.max(0, d.curX - r.right + zone) - Math.max(0, r.left + zone - d.curX)) / zone),
    )
    if (move) {
      const prev = el.scrollLeft
      el.scrollLeft += move * 7
      if (el.scrollLeft !== prev) updateDrag(d)
    }
    scrollFrame = requestAnimationFrame(scrollEdge)
  }

  const finish = (commit: boolean) => {
    const d = drag
    if (!d) return
    drag = undefined
    cancelAnimationFrame(scrollFrame)
    if (d.source.hasPointerCapture(d.pointerId)) {
      try {
        d.source.releasePointerCapture(d.pointerId)
      } catch {
        // ignore
      }
    }
    const hadGhost = Boolean(d.ghost)
    const doRemove = d.dropRemove
    const dropKind = d.dropKind
    const targetSlot = d.dropTargetSlot
    const dropGap = d.dropGap
    const fromSlot = d.fromSlot
    const castUid = d.castUid
    const mode = d.mode
    clearVisuals(d)
    if (!commit || !hadGhost || options.locked()) return

    if (mode === 'queue') {
      if (doRemove && fromSlot >= 0) {
        markQueueFeatureUsed()
        options.onInteract?.()
        options.remove?.(fromSlot)
        return
      }
      if (dropKind === 'hole' && targetSlot >= 0) {
        markQueueFeatureUsed()
        options.onInteract?.()
        options.move(fromSlot, targetSlot)
        return
      }
      if (dropKind === 'gap' && dropGap >= 0 && fromSlot >= 0) {
        const destIdx = dropGap > fromSlot ? dropGap - 1 : dropGap
        if (destIdx !== fromSlot) {
          markQueueFeatureUsed()
          options.onInteract?.()
          if (options.insertAtGap) options.insertAtGap(fromSlot, dropGap)
          else options.move(fromSlot, destIdx)
        }
      }
    } else if (mode === 'hand' && castUid && targetSlot >= 0) {
      options.onInteract?.()
      options.castAt?.(castUid, targetSlot)
    }
  }

  const cancel = () => {
    if (drag?.ghost) ignoreClick = true
    finish(false)
  }

  // 1. Capture-phase right-click (contextmenu) on blue cards & holes: MUST beat tip.ts!
  root.addEventListener(
    'contextmenu',
    (e) => {
      const target = e.target as Element
      const step = target.closest<HTMLElement>('.cl-step[data-slot]')
      const hole = target.closest<HTMLElement>('.cl-hole[data-slot]')
      if (!step && !hole) return
      e.preventDefault()
      e.stopPropagation()
      hideCardTip()
      clearSelection()
      cancel()
      if (options.locked()) return
      if (step) {
        if (isLockedStep(step)) {
          shakeElement(step)
          options.onNotice?.('已生效锁定，无法撤回')
          return
        }
        const sIdx = slotOf(step)
        if (sIdx >= 0) {
          markQueueFeatureUsed()
          options.onInteract?.()
          options.remove?.(sIdx)
        }
        return
      }
      if (hole) {
        const sIdx = slotOf(hole)
        if (sIdx >= 0) {
          markQueueFeatureUsed()
          options.onInteract?.()
          options.removeHole?.(sIdx)
        }
      }
    },
    { ...sig, capture: true },
  )

  // 2. Pointerdown for queue drag & hand-to-track drag
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0 || options.locked()) return
      const target = e.target as Element
      if (target.closest('.cl-q-rm, .cl-hole-rm')) return
      cancel()
      ignoreClick = false

      const step = target.closest<HTMLElement>('.cl-step[data-slot]')
      if (step && root.contains(step)) {
        if (isLockedStep(step)) return
        drag = {
          mode: 'queue',
          source: step,
          fromSlot: slotOf(step),
          castUid: '',
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          startX: e.clientX,
          startY: e.clientY,
          curX: e.clientX,
          curY: e.clientY,
          lift: e.pointerType === 'touch' ? 18 : 0,
          dropKind: 'none',
          dropTargetSlot: -1,
          dropGap: -1,
          dropRemove: false,
        }
        try {
          step.setPointerCapture(e.pointerId)
        } catch {
          // ignore
        }
        return
      }

      if (options.castAt) {
        const handCard = target.closest<HTMLElement>('.cl-card[data-action^="cast:"]')
        if (
          handCard &&
          root.contains(handCard) &&
          handCard.getAttribute('aria-disabled') !== 'true' &&
          !handCard.classList.contains('outside') &&
          !handCard.classList.contains('locked')
        ) {
          drag = {
            mode: 'hand',
            source: handCard,
            fromSlot: -1,
            castUid: handCard.dataset.action!.slice(5),
            pointerId: e.pointerId,
            pointerType: e.pointerType,
            startX: e.clientX,
            startY: e.clientY,
            curX: e.clientX,
            curY: e.clientY,
            lift: e.pointerType === 'touch' ? 24 : 0,
            dropKind: 'none',
            dropTargetSlot: -1,
            dropGap: -1,
            dropRemove: false,
          }
          if (e.pointerType !== 'touch') {
            try {
              handCard.setPointerCapture(e.pointerId)
            } catch {
              // ignore
            }
          }
        }
      }
    },
    sig,
  )

  root.addEventListener(
    'pointermove',
    (e) => {
      const d = drag
      if (!d || e.pointerId !== d.pointerId) return
      const dx = e.clientX - d.startX
      const dy = e.clientY - d.startY
      if (!d.ghost) {
        if (options.locked()) return cancel()
        if (d.mode === 'hand') {
          // Wait for direction to become unambiguous: never abort in a small slow upward move!
          if (Math.hypot(dx, dy) < 12) return
          if (dy > 14 || (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.15)) {
            return cancel()
          }
          if (!(dy <= -12 && Math.abs(dy) >= Math.abs(dx) * 1.05)) {
            return
          }
          try {
            d.source.setPointerCapture(d.pointerId)
          } catch {
            // ignore
          }
        } else if (Math.hypot(dx, dy) <= dragDistance) {
          return
        }
        ignoreClick = true
        clearSelection()
        hideCardTip()
        d.ghost = makeGhost(d.source)
        d.source.classList.add('drag-source')
        root.classList.add('queue-dragging')
        d.scrollEl = root.querySelector<HTMLElement>('.cl-track')
        if (d.scrollEl) scrollFrame = requestAnimationFrame(scrollEdge)
      }
      d.curX = e.clientX
      d.curY = e.clientY
      d.ghost.style.translate = `${dx}px ${dy - d.lift}px`
      updateDrag(d)
    },
    sig,
  )

  root.addEventListener(
    'pointerup',
    (e) => {
      const d = drag
      if (!d || e.pointerId !== d.pointerId) return
      if (d.ghost) {
        d.curX = e.clientX
        d.curY = e.clientY
        updateDrag(d)
      }
      finish(true)
    },
    sig,
  )

  const abortPointer = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.pointerId) cancel()
  }
  root.addEventListener('pointercancel', abortPointer, sig)
  root.addEventListener('lostpointercapture', abortPointer, sig)
  root.addEventListener('card-inspected', cancel, sig)
  window.addEventListener('blur', cancel, sig)
  window.addEventListener('resize', cancel, sig)

  // 3. Click handling: top-right × remove, hole selection, and two-click accessible swap
  root.addEventListener(
    'click',
    (e) => {
      if (ignoreClick && e.detail) {
        ignoreClick = false
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      ignoreClick = false
      const target = e.target as Element

      const rmCardBtn = target.closest<HTMLElement>('[data-q-rm]')
      if (rmCardBtn && root.contains(rmCardBtn)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        hideCardTip()
        clearSelection()
        if (options.locked()) return
        const sIdx = Number(rmCardBtn.dataset.qRm)
        if (Number.isInteger(sIdx)) {
          markQueueFeatureUsed()
          options.onInteract?.()
          options.remove?.(sIdx)
        }
        return
      }

      const rmHoleBtn = target.closest<HTMLElement>('[data-hole-rm]')
      if (rmHoleBtn && root.contains(rmHoleBtn)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        hideCardTip()
        clearSelection()
        if (options.locked()) return
        const sIdx = Number(rmHoleBtn.dataset.holeRm)
        if (Number.isInteger(sIdx)) {
          markQueueFeatureUsed()
          options.onInteract?.()
          options.removeHole?.(sIdx)
        }
        return
      }

      if (options.locked()) return

      const hole = target.closest<HTMLElement>('.cl-hole[data-slot]')
      if (hole && root.contains(hole)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        const hSlot = slotOf(hole)
        if (selected) {
          const fromSlot = slotOf(selected)
          clearSelection()
          if (fromSlot >= 0 && hSlot >= 0) {
            options.onInteract?.()
            options.move(fromSlot, hSlot)
            return
          }
        }
        if (hSlot >= 0) {
          options.onInteract?.()
          options.selectHole?.(hSlot)
        }
        return
      }

      const step = target.closest<HTMLElement>('.cl-step[data-slot]')
      if (!step || !root.contains(step)) {
        clearSelection()
        return
      }
      if (isLockedStep(step)) {
        clearSelection()
        return
      }
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!selected) {
        selected = step
        step.classList.add('active')
        return
      }
      const fromSlot = slotOf(selected)
      const toSlot = slotOf(step)
      clearSelection()
      if (fromSlot >= 0 && toSlot >= 0 && fromSlot !== toSlot) {
        options.onInteract?.()
        if (options.swap) options.swap(fromSlot, toSlot)
        else options.move(fromSlot, toSlot)
      }
    },
    { ...sig, capture: true },
  )

  // Keyboard support for Enter/Space on focused .cl-step or .cl-hole
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      const target = e.target as HTMLElement
      if (target.matches('.cl-step[data-slot], .cl-hole[data-slot]')) {
        e.preventDefault()
        target.click()
      }
    },
    sig,
  )

  return () => {
    clearSelection()
    cancel()
    ac.abort()
  }
}
