import './cardDrag.css'

export const dragDistance = 9

type Options = {
  accept?: (source: HTMLElement) => boolean
  start?: (source: HTMLElement) => void
  over?: (source: HTMLElement, x: number, y: number) => HTMLElement | null
  drop: (source: HTMLElement, target: HTMLElement) => void
  end?: () => void
}
type Gesture = {
  source: HTMLElement
  pointer: number
  x: number
  y: number
  currentX: number
  currentY: number
  lift: number
  ghost?: HTMLElement
  target?: HTMLElement | null
  scroll?: HTMLElement | null
}

// The original stays put for hit testing. A viewport-space copy can leave the
// scroller without clipping, even inside the scaled stage or zoomed study.
function floatingCard(source: HTMLElement) {
  const r = source.getBoundingClientRect()
  const ghost = source.cloneNode(true) as HTMLElement
  ghost.classList.remove('active', 'cue', 'picked')
  for (const key of ['data-action', 'data-uid', 'data-q', 'id']) ghost.removeAttribute(key)
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  ghost.classList.add('card-drag-copy')
  const style = getComputedStyle(source)
  for (const v of ['--el', '--el-glow', '--el-gem', '--el-base', '--el-dark', '--el-banner', '--seal-size']) {
    const value = style.getPropertyValue(v)
    if (value) ghost.style.setProperty(v, value)
  }
  Object.assign(ghost.style, {
    left: r.left + 'px',
    top: r.top + 'px',
    width: source.offsetWidth + 'px',
    height: source.offsetHeight + 'px',
    scale: String(r.width / source.offsetWidth),
    font: style.font,
    color: style.color,
    textAlign: style.textAlign,
  })
  document.body.append(ghost)
  return ghost
}

export function mountCardDrag(root: HTMLElement, selector: string, options: Options) {
  const controller = new AbortController()
  const opts = { signal: controller.signal }
  let drag: Gesture | undefined
  let ignoreClick = false
  let frame = 0

  function update(d: Gesture) {
    const x = d.currentX,
      y = d.currentY
    const target = options.over
      ? options.over(d.source, x, y)
      : document.elementFromPoint(x, y)?.closest<HTMLElement>(selector)
    const valid =
      target &&
      target !== d.source &&
      root.contains(target) &&
      (options.over || !options.accept || options.accept(target))
        ? target
        : null
    if (d.target !== valid) {
      d.target?.classList.remove('drop-target')
      d.target = valid
      valid?.classList.add('drop-target')
    }
  }

  // Scroll only at the edges of this specific track/page, not the game window.
  function scrollEdge() {
    const d = drag,
      el = d?.scroll
    if (!d || !el || !d.ghost) return
    if (!d.source.isConnected || !root.contains(d.source)) return cancel()
    const r = el.getBoundingClientRect()
    const vertical = el.matches('.scr.study')
    const begin = vertical ? (el.querySelector('.sb-top')?.getBoundingClientRect().bottom ?? r.top) : r.left
    const end = vertical ? r.bottom : r.right
    const at = vertical ? d.currentY : d.currentX
    const zone = vertical ? 45 : 22
    const move = Math.max(
      -1,
      Math.min(1, (Math.max(0, at - end + zone) - Math.max(0, begin + zone - at)) / zone),
    )
    const prop = vertical ? 'scrollTop' : 'scrollLeft'
    const previous = el[prop]
    if (move) el[prop] += move * (vertical ? 12 : 7)
    if (el[prop] !== previous) update(d)
    frame = requestAnimationFrame(scrollEdge)
  }

  function finish(commit: boolean) {
    const d = drag
    if (!d) return
    drag = undefined
    cancelAnimationFrame(frame)
    if (d.source.hasPointerCapture(d.pointer)) d.source.releasePointerCapture(d.pointer)
    if (!d.ghost) return
    d.ghost.remove()
    d.source.classList.remove('drag-source')
    d.target?.classList.remove('drop-target')
    options.end?.()
    if (commit && d.target && root.contains(d.source) && root.contains(d.target))
      options.drop(d.source, d.target)
  }
  function cancel() {
    if (drag) ignoreClick = true
    finish(false)
  }
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      cancel()
      ignoreClick = false
      const source = (e.target as Element).closest<HTMLElement>(selector)
      if (!source || e.button !== 0 || !root.contains(source) || (options.accept && !options.accept(source)))
        return
      drag = {
        source,
        pointer: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        lift: e.pointerType === 'touch' ? source.getBoundingClientRect().bottom - e.clientY + 12 : 0,
      }
      source.setPointerCapture(e.pointerId)
    },
    opts,
  )

  root.addEventListener(
    'pointermove',
    (e) => {
      const d = drag
      if (!d || d.pointer !== e.pointerId) return
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      if (!d.ghost) {
        if (Math.hypot(dx, dy) <= dragDistance) return
        if (options.accept && !options.accept(d.source)) return cancel()
        // A horizontal swipe through the collection belongs to its native strip.
        if (
          e.pointerType === 'touch' &&
          d.source.closest('.sb-canvas.tall .sc-strip') &&
          Math.abs(dx) > Math.abs(dy)
        )
          return cancel()
        ignoreClick = true
        options.start?.(d.source)
        d.ghost = floatingCard(d.source)
        d.source.classList.add('drag-source')
        d.scroll =
          d.source.closest<HTMLElement>('[data-queue-scroll]') ??
          d.source.closest<HTMLElement>('.cl-track, .scr.study')
        if (d.scroll) frame = requestAnimationFrame(scrollEdge)
      }
      d.currentX = e.clientX
      d.currentY = e.clientY
      d.ghost.style.translate = `${dx}px ${dy - d.lift}px`
      update(d)
    },
    opts,
  )
  root.addEventListener(
    'pointerup',
    (e) => {
      const d = drag
      if (!d || e.pointerId !== d.pointer) return
      if (d.ghost) {
        d.currentX = e.clientX
        d.currentY = e.clientY
        update(d)
      }
      finish(!options.accept || options.accept(d.source))
    },
    opts,
  )
  const abortPointer = (e: PointerEvent) => {
    if (e.pointerId === drag?.pointer) cancel()
  }
  root.addEventListener('lostpointercapture', abortPointer, opts)
  root.addEventListener('pointercancel', abortPointer, opts)
  root.addEventListener('card-inspected', cancel, opts)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (drag && e.pointerId !== drag.pointer) cancel()
    },
    { ...opts, capture: true },
  )
  root.addEventListener(
    'click',
    (e) => {
      if (!ignoreClick || !e.detail) return
      ignoreClick = false
      e.preventDefault()
      e.stopImmediatePropagation()
    },
    { ...opts, capture: true },
  )
  window.addEventListener('blur', cancel, opts)
  window.addEventListener('resize', cancel, opts)
  document.addEventListener('visibilitychange', cancel, opts)
  return {
    cancel,
    dispose() {
      controller.abort()
      cancel()
    },
  }
}
