import { classroom, attachLesson } from './ui/classroom'
import { academyScreen } from './ui/academy'
import { playPrologue } from './ui/prologue'
import { getUiStage } from './display/ui-stage'
import { view, act, subscribe } from './game/api'
import { expeditionScreen } from './ui/expedition'
import type { GameView } from './game/types'
import './ui/expedition.css'
import './ui/phase2.css'
import './ui/study.css'
import { mountCardDrag } from './ui/cardDrag'
import { mountStudyUi } from './ui/studyRing'
import { mountPhase2Ui } from './ui/phase2Ui'
import { mountCardTips } from './ui/tip'
import { TutorialPopover } from './ui/tutorialPopover'
import { clearBriefingProgress, clearMentorHistory } from './ui/mentorDialogue'
import { isReducedMotion } from './ui/prefs'
export type ScreenUi = { dispose(): void }
export function mountScreenUi(): ScreenUi {
  const host = document.createElement('main')
  host.className = 'expedition-root'
  getUiStage().layer('hud').append(host)
  const fit = () => {
    const stage = getUiStage(),
      scale = stage.scale
    if (!scale) return
    host.style.width = stage.logical.logicW * scale + 'px'
    host.style.height = stage.logical.logicH * scale + 'px'
    host.style.transformOrigin = 'top left'
    host.style.transform = 'scale(' + 1 / scale + ')'
  }
  const observer = new ResizeObserver(() =>
    requestAnimationFrame(() => {
      fit()
      studyUi.fit()
    }),
  )
  observer.observe(getUiStage().stage)
  const studyUi = mountStudyUi(host)
  const phase2Ui = mountPhase2Ui(host)
  const tips = mountCardTips(host)
  fit()
  const pop = new TutorialPopover()
  /** 长星图的定位键：换层、进出裂隙或可前往节点变化时，重新把视野落到当前可前往行 */
  let trailKey = ''
  const focusTrail = (v: GameView) => {
    const box = host.querySelector<HTMLElement>('.ex-trail-scroll')
    if (!box) {
      trailKey = ''
      return
    }
    const key = [
      v.level,
      v.inRift,
      v.nodes
        .filter((n) => n.status === 'open')
        .map((n) => n.id)
        .join(),
    ].join('|')
    if (key === trailKey) return
    trailKey = key
    const open = [...box.querySelectorAll<HTMLElement>('.node.open')]
    if (!open.length) return
    const b = box.getBoundingClientRect()
    const ys = open.map((n) => n.getBoundingClientRect().top + n.offsetHeight / 2 - b.top + box.scrollTop)
    // 当前行落在视口下 62% 处：上方留出接下来要攀登的几行
    box.scrollTop = Math.max(...ys) - box.clientHeight * 0.62
  }
  let dead = false
  let stopIntro: (() => void) | undefined
  let stopLesson: (() => void) | undefined
  const render = (v: GameView) => {
    sortDrag.cancel()
    stopLesson?.()
    stopLesson = undefined
    if (v.academy?.scene !== 'intro') {
      stopIntro?.()
      stopIntro = undefined
    }
    if (v.academy && v.phase === 'battle' && v.battle) {
      host.style.display = ''
      host.dataset.phase = 'academy'
      pop.hide()
      host.innerHTML = classroom(v)
      stopLesson = attachLesson(host, v)
      return
    }
    if (v.academy?.scene === 'intro') {
      host.style.display = ''
      if (!stopIntro) {
        host.replaceChildren()
        stopIntro = playPrologue(host, () => act('begin'))
      }
      return
    }
    if (v.phase === 'battle') {
      pop.hide()
      // 战斗由 Phaser 舞台与 src/battle 的 HUD 接管
      host.dataset.phase = v.phase
      host.style.display = 'none'
      if (host.innerHTML) host.innerHTML = ''
      studyUi.attach()
      return
    }
    host.style.display = ''
    const active = host.contains(document.activeElement)
      ? (document.activeElement as HTMLElement)?.dataset.action
      : null
    const scrolls = Array.from(host.querySelectorAll<HTMLElement>('[data-scroll]')).map(
      (e) => [e.dataset.scroll!, e.scrollTop, e.scrollLeft] as const,
    )
    host.dataset.phase = v.phase
    host.innerHTML = v.academy ? academyScreen(v) : expeditionScreen(v)
    if (active)
      host
        .querySelector<HTMLElement>('[data-action="' + CSS.escape(active) + '"]')
        ?.focus({ preventScroll: true })
    for (const [key, top, left] of scrolls) {
      const e = host.querySelector<HTMLElement>('[data-scroll="' + CSS.escape(key) + '"]')
      if (e) {
        e.scrollTop = top
        e.scrollLeft = left
      }
    }
    studyUi.attach()
    phase2Ui.sync(v)
    if (v.phase === 'map') focusTrail(v)
    else trailKey = ''
    pop.update(v.tutorialGuide, host, {
      center: { x: 0.5, y: 0.14 },
      avoid: '.ex-trail .node, .ex-trail .node span, .sa-sec, .sb-show',
    })
  }
  const redraw = () => {
    if (!dead) render(view())
  }
  let lootFlying = false
  let lastForgePlaceAt = -Infinity
  const FORGE_CONFIRM_GUARD_MS = 550
  const onKeyDown = (evt: KeyboardEvent) => {
    if (!evt.repeat) return
    const target = evt.target as Element | null
    if (target?.closest('[data-action="combine"], [data-action="place"]')) {
      evt.preventDefault()
      evt.stopPropagation()
    }
  }
  const click = (evt: MouseEvent) => {
    const targetEl = evt.target as Element
    // P0-4: 2-step loot preview -> confirm (both L7 .ac.loot and Formal Spoils .journey-loot)
    const previewCard = targetEl.closest<HTMLElement>('[data-loot-preview]')
    if (previewCard && host.contains(previewCard) && previewCard.getAttribute('aria-disabled') !== 'true') {
      const container = previewCard.closest('.ac.loot, .journey-loot')
      if (container) {
        const actionId = previewCard.dataset.lootPreview!
        for (const c of container.querySelectorAll<HTMLElement>('[data-loot-preview]')) {
          const on = c === previewCard
          c.classList.toggle('is-selected', on)
          c.setAttribute('aria-pressed', String(on))
        }
        const bar = container.querySelector<HTMLElement>('[data-loot-bar]')
        if (bar) {
          bar.classList.add('ready')
          const nm = bar.querySelector<HTMLElement>('[data-lp-name]')
          const meta = bar.querySelector<HTMLElement>('[data-lp-meta]')
          const eff = bar.querySelector<HTMLElement>('[data-lp-effect]')
          const confirmBtn = bar.querySelector<HTMLElement>('[data-loot-confirm]')
          if (nm) nm.textContent = previewCard.dataset.lootName ?? ''
          if (meta) meta.textContent = previewCard.dataset.lootMeta ?? ''
          if (eff) {
            const extra = previewCard.dataset.lootExtra
            eff.textContent =
              (previewCard.dataset.lootEffect ?? '') + (extra ? ` · ${extra}` : '')
          }
          if (confirmBtn) {
            confirmBtn.dataset.confirmAction = actionId
            confirmBtn.removeAttribute('aria-disabled')
          }
        }
      }
      return
    }
    const lootConfirm = targetEl.closest<HTMLElement>('[data-loot-confirm]')
    if (lootConfirm && host.contains(lootConfirm)) {
      if (lootConfirm.getAttribute('aria-disabled') === 'true') return
      const actionId = lootConfirm.dataset.confirmAction
      if (!actionId) return
      const container = lootConfirm.closest('.ac.loot, .journey-loot')
      const selectedCard = container?.querySelector<HTMLElement>('[data-loot-preview].is-selected')
      if (container?.classList.contains('ac') && selectedCard) {
        if (lootFlying) return
        const pouch = host.querySelector<HTMLElement>('[data-loot-pouch]')
        if (pouch && !isReducedMotion()) {
          lootFlying = true
          const from = selectedCard.getBoundingClientRect()
          const to = pouch.getBoundingClientRect()
          const ghost = selectedCard.cloneNode(true) as HTMLElement
          ghost.style.position = 'fixed'
          ghost.style.left = from.left + 'px'
          ghost.style.top = from.top + 'px'
          ghost.style.width = from.width + 'px'
          ghost.style.height = from.height + 'px'
          ghost.style.margin = '0'
          ghost.style.zIndex = '9999'
          ghost.style.pointerEvents = 'none'
          document.body.append(ghost)
          const dx = to.left + to.width / 2 - (from.left + from.width / 2)
          const dy = to.top + to.height / 2 - (from.top + from.height / 2)
          const anim = ghost.animate(
            [
              { transform: 'translate(0,0) scale(1)', opacity: 1 },
              { transform: `translate(${dx}px,${dy}px) scale(0.24)`, opacity: 0.2 },
            ],
            { duration: 310, easing: 'ease-in' },
          )
          pouch.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 320, delay: 160 })
          anim.onfinish = () => {
            ghost.remove()
            lootFlying = false
            if (!dead) act(actionId)
          }
          return
        }
      }
      act(actionId)
      return
    }
    const btn = targetEl.closest<HTMLElement>('[data-action],[data-ui]')
    if (!btn || btn.getAttribute('aria-disabled') === 'true' || btn.matches(':disabled')) return
    const cmd = btn.dataset.ui,
      id = btn.dataset.action
    if (cmd === 'inspect' || cmd === 'close-notes') {
      const notes = host.querySelector<HTMLDialogElement>('.field-notes')
      if (cmd === 'inspect') notes?.showModal()
      else notes?.close()
      return
    }
    if (!id) return
    if (id === 'new') {
      clearBriefingProgress()
      clearMentorHistory()
    } else if (id === 'rehearse' || id === 'retry' || id === 'prepareAgain' || id === 'restartRound') {
      const lesson = view().academy?.lesson
      if (id !== 'restartRound') clearBriefingProgress(lesson)
      clearMentorHistory(lesson)
    }
    if (id === 'place' && btn.closest('.ac.forge')) {
      lastForgePlaceAt = performance.now()
    }
    if (id === 'combine' && btn.closest('.ac.forge')) {
      if (performance.now() - lastForgePlaceAt < FORGE_CONFIRM_GUARD_MS) {
        evt.preventDefault()
        evt.stopPropagation()
        return
      }
    }
    if (id.startsWith('take:') && btn.closest('.ac.loot')) {
      if (lootFlying) return
      const pouch = host.querySelector<HTMLElement>('[data-loot-pouch]')
      if (pouch && !isReducedMotion()) {
        lootFlying = true
        const from = btn.getBoundingClientRect()
        const to = pouch.getBoundingClientRect()
        const ghost = btn.cloneNode(true) as HTMLElement
        ghost.style.position = 'fixed'
        ghost.style.left = from.left + 'px'
        ghost.style.top = from.top + 'px'
        ghost.style.width = from.width + 'px'
        ghost.style.height = from.height + 'px'
        ghost.style.margin = '0'
        ghost.style.zIndex = '9999'
        ghost.style.pointerEvents = 'none'
        document.body.append(ghost)
        const dx = to.left + to.width / 2 - (from.left + from.width / 2)
        const dy = to.top + to.height / 2 - (from.top + from.height / 2)
        const anim = ghost.animate(
          [
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px,${dy}px) scale(0.24)`, opacity: 0.2 },
          ],
          { duration: 310, easing: 'ease-in' },
        )
        pouch.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 320, delay: 160 })
        anim.onfinish = () => {
          ghost.remove()
          lootFlying = false
          if (!dead) act(id)
        }
        return
      }
    }
    act(id)
  }
  const sortDrag = mountCardDrag(host, '.sort .ac-card[data-action]', {
    drop(source, target) {
      const pick = view().academy?.pick
      if (pick !== undefined) act('slot:' + pick)
      act(source.dataset.action!)
      act(target.dataset.action!)
    },
  })
  host.addEventListener('click', click)
  host.addEventListener('keydown', onKeyDown, true)
  const off = subscribe(redraw)
  redraw()
  return {
    dispose() {
      dead = true
      stopIntro?.()
      stopLesson?.()
      sortDrag.dispose()
      tips.dispose()
      pop.dispose()
      observer.disconnect()
      studyUi.dispose()
      phase2Ui.dispose()
      off()
      host.removeEventListener('click', click)
      host.removeEventListener('keydown', onKeyDown, true)
      host.remove()
    },
  }
}
