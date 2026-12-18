import type { BookWindowView } from '../game/types'

/**
 * Normalized arc coordinate t in [-1, +1] across the displayed cards in a curved book-ring hand.
 * Single card sits at t = 0; 2 cards at [-0.5, +0.5]; 3..5 cards spread evenly [-1 .. +1].
 */
export function arcT(position: number, count: number): number {
  if (count <= 1) return 0
  if (count === 2) return position === 0 ? -0.5 : 0.5
  return -1 + (2 * position) / (count - 1)
}

/**
 * True ONLY when the active window genuinely crosses from the tail of the live book ring
 * back to the head of the live book ring (book tail -> book head wrap-around).
 * Never returns true merely because an anchored, borrowed, sleeping, or dissolved slot
 * created a non-contiguous index jump.
 */
export function hasTrueWrap(w: BookWindowView, activeIndices: readonly number[] = w.currentIndices): boolean {
  if (activeIndices.length < 2 || w.totalCards < 2) return false
  const live = w.slots.filter((s) => !s.dissolved).map((s) => s.index)
  if (live.length < 2) return false
  const head = live[0]
  const tail = live[live.length - 1]
  for (let k = 1; k < activeIndices.length; k++) {
    if (activeIndices[k - 1] === tail && activeIndices[k] === head) return true
  }
  return false
}

/**
 * For long books (totalCards > 5) showing <= 3 cards, compute the immediately preceding and
 * following live book slots outside the current window for compact left/right neighbor peek.
 * Deduplicates when only 1 live card lies outside the window (never renders the same card on both sides).
 */
export function neighborPeekIndices(w: BookWindowView): { prev?: number; next?: number } {
  const live = w.slots.filter((s) => !s.dissolved).map((s) => s.index)
  const curSet = new Set(w.currentIndices)
  if (live.length <= curSet.size || !w.currentIndices.length) return {}

  const firstIdx = w.currentIndices[0]
  const lastIdx = w.currentIndices[w.currentIndices.length - 1]
  const firstPos = live.indexOf(firstIdx)
  const lastPos = live.indexOf(lastIdx)
  if (firstPos < 0 || lastPos < 0) return {}

  let prev: number | undefined
  for (let step = 1; step < live.length; step++) {
    const candidate = live[(firstPos - step + live.length) % live.length]
    if (!curSet.has(candidate)) {
      prev = candidate
      break
    }
  }

  let next: number | undefined
  for (let step = 1; step < live.length; step++) {
    const candidate = live[(lastPos + step) % live.length]
    if (!curSet.has(candidate)) {
      next = candidate
      break
    }
  }

  if (prev !== undefined && prev === next) {
    return { next }
  }
  return { prev, next }
}

export interface ArcRingOptions {
  /** True only when the active window truly wraps from book tail back to book head. */
  wraps: boolean
  /**
   * True when the displayed row shows fixed book positions with tail on far right and head on far left
   * (e.g. totalCards <= 5) so a bottom dashed return arrow from right -> left is geometrically truthful.
   * Must be false for long books in reading order (⑦ ⑧ ①) so no bogus ① -> ⑦ arrow is drawn.
   */
  drawBottomReturn: boolean
  /** Per-displayed-slot lit flags; active golden arc segments are drawn ONLY under contiguous lit runs. */
  litFlags: readonly boolean[]
  /** Index inside the displayed row (0..litFlags.length-1) of the window's starting card. */
  startPos: number
}

const ARC_P0 = { x: 24, y: 44 }
const ARC_P1 = { x: 320, y: 4 }
const ARC_P2 = { x: 616, y: 44 }

function arcPoint(u: number): { x: number; y: number } {
  const m = 1 - u
  return {
    x: m * m * ARC_P0.x + 2 * m * u * ARC_P1.x + u * u * ARC_P2.x,
    y: m * m * ARC_P0.y + 2 * m * u * ARC_P1.y + u * u * ARC_P2.y,
  }
}

function arcSubBezierD(u0: number, u1: number): string {
  const q0 = arcPoint(u0)
  const q2 = arcPoint(u1)
  const q1x = (1 - u0) * (1 - u1) * ARC_P0.x + ((1 - u0) * u1 + u0 * (1 - u1)) * ARC_P1.x + u0 * u1 * ARC_P2.x
  const q1y = (1 - u0) * (1 - u1) * ARC_P0.y + ((1 - u0) * u1 + u0 * (1 - u1)) * ARC_P1.y + u0 * u1 * ARC_P2.y
  return `M ${q0.x.toFixed(1)} ${q0.y.toFixed(1)} Q ${q1x.toFixed(1)} ${q1y.toFixed(1)} ${q2.x.toFixed(1)} ${q2.y.toFixed(1)}`
}

/**
 * Golden curved book-ring decorative SVG underneath the arc hand (pointer-events: none).
 * - Always draws a subtle dim full base arc.
 * - Draws bright golden lit segments ONLY under contiguous lit slots (so Borrow Page breaks the arc on unlit slots).
 * - Places the start dot directly under `startPos`.
 * - Draws the bottom dashed return arrow ONLY when `wraps && drawBottomReturn`.
 */
export function arcRingSvg(opts: ArcRingOptions): string {
  const n = Math.max(1, opts.litFlags.length)
  const slotU0 = (k: number) => (n === 1 ? 0.34 : 0.03 + (0.94 * k) / n)
  const slotU1 = (k: number) => (n === 1 ? 0.66 : 0.03 + (0.94 * (k + 1)) / n)
  const slotMid = (k: number) => (slotU0(k) + slotU1(k)) / 2

  const runs: Array<[number, number]> = []
  let runStart = -1
  for (let k = 0; k < n; k++) {
    if (opts.litFlags[k]) {
      if (runStart < 0) runStart = k
    } else if (runStart >= 0) {
      runs.push([runStart, k - 1])
      runStart = -1
    }
  }
  if (runStart >= 0) runs.push([runStart, n - 1])

  const litSegments = runs
    .map(([a, b]) => {
      const d = arcSubBezierD(slotU0(a), slotU1(b))
      return `<path class="cr-ring-glow" d="${d}" stroke="#f2b852" stroke-opacity="0.28" stroke-width="6.5" stroke-linecap="round"/><path class="cr-ring-lit" d="${d}" stroke="#ffe194" stroke-opacity="0.92" stroke-width="2.4" stroke-linecap="round"/>`
    })
    .join('')

  const safeStart = Math.max(0, Math.min(n - 1, opts.startPos))
  const dot = arcPoint(slotMid(safeStart))
  const showReturn = opts.wraps && opts.drawBottomReturn

  return `<svg class="cr-ring-svg" viewBox="0 0 640 72" preserveAspectRatio="none" aria-hidden="true" fill="none" data-wraps="${opts.wraps ? '1' : '0'}" data-return="${showReturn ? '1' : '0'}" data-runs="${runs.length}">
    <path class="cr-ring-base" d="M 24 44 Q 320 4 616 44" stroke="#b99c6b" stroke-opacity="0.26" stroke-width="1.6" stroke-linecap="round"/>
    ${litSegments}
    <circle class="cr-start-dot" cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="4.6" fill="#fff4bd" stroke="#b97720" stroke-width="1.4"/>
    ${
      showReturn
        ? `<path class="cr-wrap-arrow" d="M 596 46 Q 624 62 566 64 L 74 64 Q 16 62 44 46" stroke="#ffd982" stroke-width="1.9" stroke-dasharray="7 5" stroke-linecap="round"/>
           <path class="cr-wrap-head" d="M 35 45 L 48 42 L 45 55 Z" fill="#ffe79e"/>`
        : ''
    }
  </svg>`
}
