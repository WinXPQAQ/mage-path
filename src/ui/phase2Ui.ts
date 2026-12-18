import { act } from '../game/api'
import type { GameView } from '../game/types'

export interface Phase2UiController {
  sync(v: GameView): void
  dispose(): void
}

/**
 * Ephemeral UI controller for V10 Phase A1 minimalist Gift & Realm screens:
 * - Strict separation of pre-select vs confirm (zero accidental card pickup)
 * - Native <dialog> drawers (首层三域 / 法术书 / ? 详情 / 旧星图换裂隙确认) with focus restoration
 * - Double-click & cross-screen release lock
 * - Scroll-to-top when entering pending sub-panels, focus + scroll restore on gift:cancel
 */
export function mountPhase2Ui(host: HTMLElement): Phase2UiController {
  const ac = new AbortController()
  const opts = { signal: ac.signal }

  let giftKey = ''
  let selectedGiftId: string | null = null
  let lastGiftId: string | null = null
  let savedGiftScroll = 0

  let realmFloorKey = ''
  let selectedRealmIdx: string | null = null

  let prevPhase = ''
  let prevPendingKind = ''

  let submitting = false
  let submitResetTimer = 0
  let downTarget: Element | null = null
  let modalTrigger: HTMLElement | null = null

  const clearSubmitLock = () => {
    submitting = false
    clearTimeout(submitResetTimer)
  }

  const armSubmitLock = () => {
    submitting = true
    clearTimeout(submitResetTimer)
    submitResetTimer = window.setTimeout(() => {
      submitting = false
    }, 350)
  }

  const applyGiftSelection = () => {
    const scr = host.querySelector<HTMLElement>('.p2-gift-screen')
    if (!scr) return
    const cards = [...scr.querySelectorAll<HTMLButtonElement>('[data-gift-select]')]
    let active: HTMLButtonElement | null = null
    for (const card of cards) {
      const on = card.dataset.giftSelect === selectedGiftId
      card.classList.toggle('is-selected', on)
      card.setAttribute('aria-pressed', String(on))
      if (on) active = card
    }
    const cta = scr.querySelector<HTMLButtonElement>('[data-p2-confirm="gift"]')
    const help = scr.querySelector<HTMLButtonElement>('[data-p2-open="gift-detail"]')
    if (cta) {
      if (active) {
        cta.textContent = active.dataset.giftCta || '收下赠礼'
        cta.removeAttribute('aria-disabled')
        cta.classList.toggle('tone-risk', active.dataset.giftTone === 'risk')
      } else {
        cta.textContent = '请选一份赠礼'
        cta.setAttribute('aria-disabled', 'true')
        cta.classList.remove('tone-risk')
      }
    }
    if (help) {
      if (active) help.removeAttribute('aria-disabled')
      else help.setAttribute('aria-disabled', 'true')
    }
  }

  const applyRealmSelection = () => {
    const scr = host.querySelector<HTMLElement>('.p2-realm-screen')
    if (!scr) return
    const cards = [...scr.querySelectorAll<HTMLButtonElement>('[data-realm-select]')]
    let active: HTMLButtonElement | null = null
    for (const card of cards) {
      const on = card.dataset.realmSelect === selectedRealmIdx
      card.classList.toggle('is-selected', on)
      card.setAttribute('aria-pressed', String(on))
      if (on) active = card
    }
    const cta = scr.querySelector<HTMLButtonElement>('[data-p2-confirm="realm"]')
    const help = scr.querySelector<HTMLButtonElement>('[data-p2-open="realm-detail"]')
    const swapBtn = scr.querySelector<HTMLButtonElement>('[data-p2-open="chart-swap"]')
    const excl = scr.querySelector<HTMLElement>('[data-p2-excl]')
    const riskEl = scr.querySelector<HTMLElement>('[data-p2-risk]')
    if (cta) {
      if (active) {
        cta.textContent = `踏入 ${active.dataset.realmName ?? ''}`
        cta.removeAttribute('aria-disabled')
      } else {
        cta.textContent = '选一座域'
        cta.setAttribute('aria-disabled', 'true')
      }
    }
    if (help) {
      if (active) help.removeAttribute('aria-disabled')
      else help.setAttribute('aria-disabled', 'true')
    }
    if (swapBtn) {
      if (active && active.dataset.realmCanSwap === '1') swapBtn.removeAttribute('aria-disabled')
      else swapBtn.setAttribute('aria-disabled', 'true')
    }
    if (riskEl && excl) {
      const risk = active?.dataset.realmRisk ?? ''
      if (risk) {
        excl.textContent = '仅进 1 域'
        riskEl.textContent = `⚠ ${risk}`
        riskEl.hidden = false
      } else {
        excl.textContent = '仅进 1 域'
        riskEl.textContent = ''
        riskEl.hidden = true
      }
    }
  }

  const openDialog = (name: string, trigger: HTMLElement | null) => {
    const dlg = host.querySelector<HTMLDialogElement>(`dialog[data-p2-dialog="${CSS.escape(name)}"]`)
    if (!dlg || dlg.open) return
    if (name === 'gift-detail') {
      if (!selectedGiftId) return
      dlg.querySelectorAll<HTMLElement>('[data-detail-for]').forEach((pane) => {
        pane.hidden = pane.dataset.detailFor !== selectedGiftId
      })
    } else if (name === 'realm-detail') {
      if (selectedRealmIdx === null) return
      dlg.querySelectorAll<HTMLElement>('[data-realm-detail]').forEach((pane) => {
        pane.hidden = pane.dataset.realmDetail !== selectedRealmIdx
      })
    } else if (name === 'chart-swap') {
      if (selectedRealmIdx === null) return
      let swapAction = ''
      dlg.querySelectorAll<HTMLElement>('[data-swap-for]').forEach((pane) => {
        const match = pane.dataset.swapFor === selectedRealmIdx
        pane.hidden = !match
        if (match) swapAction = pane.dataset.swapAction ?? ''
      })
      if (!swapAction) return
      const confirmSwap = dlg.querySelector<HTMLButtonElement>('[data-p2-confirm-swap]')
      if (confirmSwap) confirmSwap.dataset.swapAction = swapAction
    }
    modalTrigger = trigger
    dlg.showModal()
    const closeBtn = dlg.querySelector<HTMLElement>('[data-p2-close]')
    closeBtn?.focus({ preventScroll: true })
  }

  const closeDialog = (dlg: HTMLDialogElement) => {
    if (dlg.open) dlg.close()
  }

  host.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      downTarget = e.target as Element
    },
    opts,
  )

  host.addEventListener(
    'close',
    (e) => {
      const dlg = e.target
      if (!(dlg instanceof HTMLDialogElement) || !dlg.classList.contains('p2-dialog')) return
      const back = modalTrigger
      modalTrigger = null
      if (back?.isConnected) back.focus({ preventScroll: true })
    },
    { ...opts, capture: true },
  )

  host.addEventListener(
    'click',
    (e) => {
      const target = e.target as Element
      // Clicking dialog backdrop closes dialog cleanly
      if (target instanceof HTMLDialogElement && target.classList.contains('p2-dialog')) {
        const rect = target.getBoundingClientRect()
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        if (outside || target === e.target) closeDialog(target)
        return
      }

      const closeBtn = target.closest<HTMLElement>('[data-p2-close]')
      if (closeBtn) {
        const dlg = closeBtn.closest<HTMLDialogElement>('dialog.p2-dialog')
        if (dlg) closeDialog(dlg)
        return
      }

      const giftCard = target.closest<HTMLButtonElement>('[data-gift-select]')
      if (giftCard) {
        selectedGiftId = giftCard.dataset.giftSelect ?? null
        lastGiftId = selectedGiftId
        applyGiftSelection()
        return
      }

      const realmCard = target.closest<HTMLButtonElement>('[data-realm-select]')
      if (realmCard) {
        selectedRealmIdx = realmCard.dataset.realmSelect ?? null
        applyRealmSelection()
        return
      }

      const opener = target.closest<HTMLElement>('[data-p2-open]')
      if (opener) {
        if (opener.getAttribute('aria-disabled') === 'true') return
        openDialog(opener.dataset.p2Open!, opener)
        return
      }

      const confirmSwap = target.closest<HTMLButtonElement>('[data-p2-confirm-swap]')
      if (confirmSwap) {
        if (submitting || confirmSwap.getAttribute('aria-disabled') === 'true') return
        if (e.detail > 0 && downTarget && !confirmSwap.contains(downTarget)) return
        const actionId = confirmSwap.dataset.swapAction
        if (!actionId) return
        armSubmitLock()
        const dlg = confirmSwap.closest<HTMLDialogElement>('dialog.p2-dialog')
        if (dlg) closeDialog(dlg)
        act(actionId)
        return
      }

      const confirmBtn = target.closest<HTMLButtonElement>('[data-p2-confirm]')
      if (confirmBtn) {
        if (submitting || confirmBtn.getAttribute('aria-disabled') === 'true') return
        // Cross-screen / misdrag release guard: pointer click must start & end on the confirm button
        if (e.detail > 0 && downTarget && !confirmBtn.contains(downTarget)) return
        const mode = confirmBtn.dataset.p2Confirm
        if (mode === 'gift' && selectedGiftId) {
          const card = host.querySelector<HTMLButtonElement>(
            `[data-gift-select="${CSS.escape(selectedGiftId)}"]`,
          )
          const actionId = card?.dataset.giftAction
          if (!actionId) return
          const scr = host.querySelector<HTMLElement>('.p2-gift-screen')
          savedGiftScroll = scr?.scrollTop ?? 0
          lastGiftId = selectedGiftId
          armSubmitLock()
          act(actionId)
          return
        }
        if (mode === 'realm' && selectedRealmIdx !== null) {
          const card = host.querySelector<HTMLButtonElement>(
            `[data-realm-select="${CSS.escape(selectedRealmIdx)}"]`,
          )
          const actionId = card?.dataset.realmAction
          if (!actionId) return
          armSubmitLock()
          act(actionId)
          return
        }
      }

      // Guard pending submit actions against double-click
      const pendingSubmit = target.closest<HTMLElement>(
        '[data-action="gift:handle-confirm"],[data-action="gift:handle-keep"],[data-action="gift:oath-confirm"],[data-action="gift:oath-keep"],[data-action="gift:array-confirm"],[data-action="gift:array-keep"],[data-action="gift:crucible-confirm"]',
      )
      if (pendingSubmit && pendingSubmit.getAttribute('aria-disabled') !== 'true') {
        if (submitting) {
          e.stopImmediatePropagation()
          e.preventDefault()
          return
        }
        armSubmitLock()
      }
    },
    opts,
  )

  return {
    sync(v: GameView) {
      const curPhase = v.phase
      const curPendingKind = v.gift?.pending?.kind ?? ''
      if (curPhase !== prevPhase || curPendingKind !== prevPendingKind) {
        clearSubmitLock()
        downTarget = null
      }

      if (curPhase === 'gift') {
        if (curPendingKind) {
          // Entering a pending sub-panel: always start cleanly at top
          if (curPendingKind !== prevPendingKind) {
            const pScr = host.querySelector<HTMLElement>('.p2-pending-screen')
            if (pScr) pScr.scrollTop = 0
          }
        } else {
          const scr = host.querySelector<HTMLElement>('.p2-gift-screen')
          const nextKey = scr?.dataset.giftKey ?? ''
          if (nextKey !== giftKey) {
            giftKey = nextKey
            selectedGiftId = null
            lastGiftId = null
            savedGiftScroll = 0
          } else if (prevPhase === 'gift' && prevPendingKind) {
            // Returned from pending via gift:cancel: restore pre-selected card, scroll, and focus
            selectedGiftId = lastGiftId
            applyGiftSelection()
            if (scr) scr.scrollTop = savedGiftScroll
            if (lastGiftId) {
              host
                .querySelector<HTMLElement>(`[data-gift-select="${CSS.escape(lastGiftId)}"]`)
                ?.focus({ preventScroll: true })
            }
            prevPhase = curPhase
            prevPendingKind = curPendingKind
            return
          }
          applyGiftSelection()
        }
      } else if (curPhase === 'realm') {
        const scr = host.querySelector<HTMLElement>('.p2-realm-screen')
        const nextFloorKey = scr?.dataset.realmFloor ?? ''
        if (nextFloorKey !== realmFloorKey) {
          realmFloorKey = nextFloorKey
          selectedRealmIdx = null
        }
        applyRealmSelection()
      }

      prevPhase = curPhase
      prevPendingKind = curPendingKind
    },
    dispose() {
      clearSubmitLock()
      ac.abort()
    },
  }
}
