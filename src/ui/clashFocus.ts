// 多怪战斗（FieldHud 与教学 L9 classroom）共用的红卡来源聚焦、短虚线连线与长轨屏外几何章提示。
// 硬规则：单点红卡仅查来源与聚焦高亮，绝不修改玩家当前手动选中的攻击目标；绝不抢走用户正在手滑的轨道。
import { isReducedMotion } from './prefs'
import { unitBadge } from './unitBadge'

export interface ClashFocusOptions {
  /** 获取场上怪物节点（含 data-foe 或 data-action="target:i"） */
  foeSelector: string
  /** 是否处于播放中或弹层遮挡中 */
  locked: () => boolean
  /** 从怪物节点提取阵位索引 */
  foeIndex: (el: HTMLElement) => number
}

export interface ClashFocusController {
  /** 每次 DOM 重绘后同步高亮态与屏外提示 */
  sync(): void
  /** 仅刷新屏外边缘几何章提示（不改滚动位置） */
  syncOffscreen(): void
  /** 播放某拍时同步亮起施法怪、当前红卡与受者 */
  setPlayback(actorIndex?: number, recipientSide?: 'player' | 'enemy' | 'all_enemies' | 'field', recipientIndices?: number[], fast?: boolean): void
  /** 清空聚焦（如切换回合） */
  clear(): void
  /** 用户当前是否正在按住、拖动或处于惯性滚动中 */
  isUserScrolling(): boolean
  /** 标记并执行程序自动滚动，避免与用户手势/惯性滚动混淆 */
  runProgrammaticScroll(el: HTMLElement, left: number): void
  dispose(): void
}

export function mountClashFocus(root: HTMLElement, opts: ClashFocusOptions): ClashFocusController {
  let inspectedKey: string | undefined
  let hoveredKey: string | undefined
  let hoveredType: 'foe' | 'ally' | undefined
  let touchHeld = false
  let mouseHeld = false
  let momentumActive = false
  let momentumTimer = 0
  let programmaticTarget = -1
  let programmaticUntil = 0
  let playActor: number | undefined
  let playRecipSide: 'player' | 'enemy' | 'all_enemies' | 'field' | undefined
  let playRecipIndices: number[] = []
  let playFast = false

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'cl-focus-svg')
  svg.setAttribute('aria-hidden', 'true')
  root.append(svg)

  const foes = () => Array.from(root.querySelectorAll<HTMLElement>(opts.foeSelector))
  const track = () => root.querySelector<HTMLElement>('.cl-track')

  function clearLine() {
    if (svg.childNodes.length) svg.replaceChildren()
  }

  function drawConnector(card: HTMLElement, targetEl: HTMLElement, secondary?: HTMLElement) {
    const rb = root.getBoundingClientRect()
    if (!rb.width || !rb.height) return
    svg.setAttribute('viewBox', `0 0 ${rb.width} ${rb.height}`)
    const makePath = (from: HTMLElement, to: HTMLElement, cls: string) => {
      const a = from.getBoundingClientRect()
      const b = to.getBoundingClientRect()
      const x1 = a.left + a.width / 2 - rb.left
      const y1 = a.top - rb.top + 2
      const x2 = b.left + b.width / 2 - rb.left
      const y2 = b.bottom - rb.top - 4
      const midY = (y1 + y2) / 2 - Math.min(28, Math.abs(x2 - x1) * 0.14)
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      p.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${midY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`)
      p.setAttribute('class', cls)
      return p
    }
    svg.replaceChildren(makePath(card, targetEl, 'cl-link-line'))
    if (secondary && secondary !== targetEl) {
      svg.append(makePath(targetEl, secondary, 'cl-link-line recv'))
    }
  }

  function updateOffscreenCues() {
    const t = track()
    const line = t?.closest<HTMLElement>('.cl-line')
    if (!t || !line) return
    const foeEls = foes()
    if (foeEls.length <= 1) {
      for (const el of line.querySelectorAll('.cl-off-cue')) el.remove()
      return
    }
    const chosenEl = foeEls.find((el) => el.classList.contains('chosen'))
    const focusIdx =
      playActor !== undefined
        ? playActor
        : inspectedKey
          ? Number(inspectedKey.split('-')[0])
          : chosenEl
            ? opts.foeIndex(chosenEl)
            : -1
    if (focusIdx < 0 || t.scrollWidth <= t.clientWidth + 2) {
      for (const el of line.querySelectorAll('.cl-off-cue')) el.remove()
      return
    }
    const pr = t.getBoundingClientRect()
    let leftOff = false
    let rightOff = false
    for (const card of t.querySelectorAll<HTMLElement>(`.cl-hit[data-source="${focusIdx}"]:not(.delay-origin)`)) {
      const cr = card.getBoundingClientRect()
      if (cr.right < pr.left + 10) leftOff = true
      if (cr.left > pr.right - 10) rightOff = true
    }
    const ensure = (side: 'left' | 'right', show: boolean) => {
      let badge = line.querySelector<HTMLElement>(`.cl-off-cue.${side}`)
      if (!show) {
        badge?.remove()
        return
      }
      if (!badge) {
        badge = document.createElement('span')
        badge.className = `cl-off-cue ${side}`
        badge.setAttribute('aria-hidden', 'true')
        line.append(badge)
      }
      badge.innerHTML = side === 'left' ? `‹${unitBadge(focusIdx, 'mini', true)}` : `${unitBadge(focusIdx, 'mini', true)}›`
    }
    ensure('left', leftOff)
    ensure('right', rightOff)
  }

  function apply() {
    if (!root.contains(svg)) root.append(svg)
    const foeEls = foes()
    const multi = foeEls.length > 1
    // Playback spotlight takes priority while playing
    if (playActor !== undefined) {
      const reduced = isReducedMotion()
      clearLine()
      foeEls.forEach((el) => {
        const idx = opts.foeIndex(el)
        const acting = idx === playActor
        const recv = playRecipSide === 'enemy' && playRecipIndices.includes(idx) && !acting
        el.classList.toggle('foe-lit', acting)
        el.classList.toggle('foe-recv', recv)
        el.classList.toggle('foe-flash', acting && playFast && !reduced)
        el.querySelectorAll('.u-badge').forEach((b) => b.classList.toggle('u-lit', acting || recv))
      })
      const vitals = root.querySelector<HTMLElement>('.fd-vitals, .cl-life')
      vitals?.classList.toggle('recv-hit', playRecipSide === 'player')
      updateOffscreenCues()
      return
    }
    root.querySelector<HTMLElement>('.fd-vitals, .cl-life')?.classList.remove('recv-hit')

    const activeKey = hoveredKey ?? inspectedKey
    const activeType = hoveredKey ? hoveredType : inspectedKey ? 'foe' : undefined
    let focusedCard: HTMLElement | null = null
    let sourceIdx = -1
    let recipIdx = -1
    let hitAll = false

    root.querySelectorAll<HTMLElement>('.cl-hit, .cl-step').forEach((el) => {
      const isHit = el.classList.contains('cl-hit')
      const key = isHit ? (el.dataset.e ?? el.dataset.eOrigin) : el.dataset.q
      const lit = !!activeKey && ((isHit && activeType === 'foe') || (!isHit && activeType === 'ally')) && key === activeKey
      el.classList.toggle('cl-lit', lit)
      if (lit) {
        focusedCard = el
        if (isHit) {
          sourceIdx = Number(el.dataset.source ?? el.dataset.to ?? -1)
          recipIdx = el.dataset.recipient !== undefined && el.dataset.recipient !== '' ? Number(el.dataset.recipient) : -1
        } else {
          if (el.dataset.to === 'all') hitAll = true
          else if (el.dataset.to !== undefined && el.dataset.to !== '') sourceIdx = Number(el.dataset.to)
        }
      }
      el.querySelectorAll<HTMLElement>('.u-badge').forEach((b) => {
        const u = Number(b.dataset.unit ?? -1)
        b.classList.toggle('u-lit', lit || (activeType === 'foe' && sourceIdx >= 0 && u === sourceIdx))
      })
    })

    // Sync enemy highlights without dimming non-focused enemies
    let srcEl: HTMLElement | undefined
    let recvEl: HTMLElement | undefined
    foeEls.forEach((el) => {
      const idx = opts.foeIndex(el)
      const isSrc = hitAll || idx === sourceIdx
      const isRecv = !hitAll && recipIdx >= 0 && recipIdx !== sourceIdx && idx === recipIdx
      el.classList.toggle('foe-lit', isSrc)
      el.classList.toggle('foe-recv', isRecv)
      el.classList.remove('foe-flash')
      if (idx === sourceIdx) srcEl = el
      if (idx === recipIdx) recvEl = el
      el.querySelectorAll('.u-badge').forEach((b) => {
        b.classList.toggle('u-lit', isSrc || isRecv || el.classList.contains('chosen'))
      })
    })

    // Lightweight dashed connector only when multi-enemy focus has ambiguity
    if (multi && focusedCard && srcEl && !hitAll) {
      drawConnector(focusedCard, srcEl, recvEl)
    } else {
      clearLine()
    }
    updateOffscreenCues()
  }

  function scheduleMomentumEnd(quietMs = 200) {
    window.clearTimeout(momentumTimer)
    momentumTimer = window.setTimeout(() => {
      if (!touchHeld && !mouseHeld) momentumActive = false
    }, quietMs)
  }

  function isProgrammaticScroll(el: HTMLElement) {
    return (
      !touchHeld &&
      !mouseHeld &&
      performance.now() <= programmaticUntil &&
      Math.abs(el.scrollLeft - programmaticTarget) <= 2
    )
  }

  const onClick = (e: MouseEvent) => {
    if (opts.locked()) return
    const target = e.target as Element
    const hit = target.closest<HTMLElement>('.cl-hit[data-e], .cl-hit[data-e-origin]')
    if (hit) {
      // Single-tap red card ONLY inspects source & highlights; NEVER changes manual attack target!
      const key = hit.dataset.e ?? hit.dataset.eOrigin
      inspectedKey = inspectedKey === key ? undefined : key
      hoveredKey = undefined
      hoveredType = undefined
      apply()
      return
    }
    // Clicking an enemy or empty area clears red-card inspection
    if (inspectedKey && !target.closest('.cl-pan, [data-fd="queue"]')) {
      inspectedKey = undefined
      apply()
    }
  }

  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || opts.locked()) return
    const card = (e.target as Element).closest<HTMLElement>('.cl-hit[data-e], .cl-hit[data-e-origin], .cl-step[data-q]')
    if (!card) return
    const isHit = card.classList.contains('cl-hit')
    hoveredKey = isHit ? (card.dataset.e ?? card.dataset.eOrigin) : card.dataset.q
    hoveredType = isHit ? 'foe' : 'ally'
    apply()
  }

  const onPointerOut = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const card = (e.target as Element).closest<HTMLElement>('.cl-hit, .cl-step')
    if (!card) return
    const to = e.relatedTarget as Element | null
    if (to && card.contains(to)) return
    hoveredKey = undefined
    hoveredType = undefined
    apply()
  }

  const onFocusIn = (e: FocusEvent) => {
    if (opts.locked()) return
    const card = (e.target as Element).closest<HTMLElement>('.cl-hit[data-e], .cl-hit[data-e-origin], .cl-step[data-q]')
    if (!card) return
    const isHit = card.classList.contains('cl-hit')
    hoveredKey = isHit ? (card.dataset.e ?? card.dataset.eOrigin) : card.dataset.q
    hoveredType = isHit ? 'foe' : 'ally'
    apply()
  }

  const onFocusOut = (e: FocusEvent) => {
    const card = (e.target as Element).closest<HTMLElement>('.cl-hit, .cl-step')
    if (!card) return
    hoveredKey = undefined
    hoveredType = undefined
    apply()
  }

  const onTrackTouchStart = (e: TouchEvent) => {
    if ((e.target as Element)?.closest?.('.cl-track')) {
      touchHeld = true
      window.clearTimeout(momentumTimer)
    }
  }
  const onWindowTouchEnd = (e: TouchEvent) => {
    if (!touchHeld) return
    if (!e.touches || e.touches.length === 0) {
      touchHeld = false
      if (momentumActive) scheduleMomentumEnd(220)
    }
  }
  const onTrackPointerDown = (e: PointerEvent) => {
    if ((e.target as Element)?.closest?.('.cl-track')) {
      if (e.pointerType === 'touch') {
        touchHeld = true
        window.clearTimeout(momentumTimer)
      } else if (e.pointerType === 'mouse' && e.button === 0) {
        mouseHeld = true
        window.clearTimeout(momentumTimer)
      }
    }
  }
  const onWindowPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && mouseHeld) {
      mouseHeld = false
      if (momentumActive) scheduleMomentumEnd(200)
    }
  }
  const onTrackWheel = (e: WheelEvent) => {
    if ((e.target as Element)?.closest?.('.cl-track')) {
      momentumActive = true
      scheduleMomentumEnd(220)
    }
  }
  const onScroll = (e: Event) => {
    const el = e.target as HTMLElement | null
    if (el?.matches?.('.cl-track')) {
      if (!isProgrammaticScroll(el)) {
        momentumActive = true
        if (!touchHeld && !mouseHeld) scheduleMomentumEnd(200)
      }
      updateOffscreenCues()
      if (inspectedKey || hoveredKey) apply()
    }
  }
  const onScrollEnd = (e: Event) => {
    const el = e.target as HTMLElement | null
    if (el?.matches?.('.cl-track')) {
      if (!touchHeld && !mouseHeld) {
        momentumActive = false
        window.clearTimeout(momentumTimer)
      }
      updateOffscreenCues()
    }
  }

  root.addEventListener('click', onClick)
  root.addEventListener('pointerover', onPointerOver)
  root.addEventListener('pointerout', onPointerOut)
  root.addEventListener('focusin', onFocusIn)
  root.addEventListener('focusout', onFocusOut)
  root.addEventListener('pointerdown', onTrackPointerDown, { passive: true, capture: true })
  root.addEventListener('touchstart', onTrackTouchStart, { passive: true, capture: true })
  root.addEventListener('wheel', onTrackWheel, { passive: true, capture: true })
  root.addEventListener('scroll', onScroll, true)
  root.addEventListener('scrollend', onScrollEnd, true)
  window.addEventListener('touchend', onWindowTouchEnd, { passive: true, capture: true })
  window.addEventListener('touchcancel', onWindowTouchEnd, { passive: true, capture: true })
  window.addEventListener('pointerup', onWindowPointerUp, { passive: true, capture: true })
  window.addEventListener('pointercancel', onWindowPointerUp, { passive: true, capture: true })

  return {
    sync() {
      if (inspectedKey && !root.querySelector(`.cl-hit[data-e="${CSS.escape(inspectedKey)}"], .cl-hit[data-e-origin="${CSS.escape(inspectedKey)}"]`)) {
        inspectedKey = undefined
      }
      apply()
    },
    syncOffscreen() {
      updateOffscreenCues()
    },
    setPlayback(actorIndex, recipientSide, recipientIndices = [], fast = false) {
      playActor = actorIndex
      playRecipSide = recipientSide
      playRecipIndices = recipientIndices
      playFast = fast
      apply()
    },
    clear() {
      inspectedKey = undefined
      hoveredKey = undefined
      hoveredType = undefined
      playActor = undefined
      playRecipSide = undefined
      playRecipIndices = []
      clearLine()
      apply()
    },
    isUserScrolling() {
      return touchHeld || mouseHeld || momentumActive
    },
    runProgrammaticScroll(el: HTMLElement, left: number) {
      const clamped = Math.max(0, Math.min(Math.max(0, el.scrollWidth - el.clientWidth), left))
      programmaticTarget = clamped
      programmaticUntil = performance.now() + 90
      el.scrollLeft = clamped
      updateOffscreenCues()
    },
    dispose() {
      window.clearTimeout(momentumTimer)
      root.removeEventListener('click', onClick)
      root.removeEventListener('pointerover', onPointerOver)
      root.removeEventListener('pointerout', onPointerOut)
      root.removeEventListener('focusin', onFocusIn)
      root.removeEventListener('focusout', onFocusOut)
      root.removeEventListener('pointerdown', onTrackPointerDown, true)
      root.removeEventListener('touchstart', onTrackTouchStart, true)
      root.removeEventListener('wheel', onTrackWheel, true)
      root.removeEventListener('scroll', onScroll, true)
      root.removeEventListener('scrollend', onScrollEnd, true)
      window.removeEventListener('touchend', onWindowTouchEnd, true)
      window.removeEventListener('touchcancel', onWindowTouchEnd, true)
      window.removeEventListener('pointerup', onWindowPointerUp, true)
      window.removeEventListener('pointercancel', onWindowPointerUp, true)
      svg.remove()
    },
  }
}
