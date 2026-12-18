import { cardGlyphIcons, type CardGlyphIcon } from '../game/types'
import { dragDistance } from './cardDrag'
import { glyphIcon } from './art/glyphs'
import { unitBadge } from './unitBadge'

// 悬停详解浮卡：任何带 data-tip="标题｜说明" 的元素，悬停或键盘聚焦时显示。
// 浮卡挂在 body 上、position:fixed，按视口坐标定位并夹在可视区内，不会被展示框 overflow 或缩放裁掉。
let el: HTMLElement | undefined
let current: Element | undefined

export function hideCardTip() {
  current = undefined
  el?.classList.remove('on')
}

function box() {
  if (el) return el
  el = document.createElement('div')
  el.className = 'cf-tip'
  el.setAttribute('role', 'tooltip')
  document.body.append(el)
  return el
}

function place(x: number, y: number, above: boolean) {
  const t = box()
  t.style.left = '0px'
  t.style.top = '0px'
  const r = t.getBoundingClientRect()
  const pad = 8
  const left = Math.max(pad, Math.min(window.innerWidth - r.width - pad, x - r.width / 2))
  let top = above ? y - r.height - 10 : y + 16
  if (top + r.height > window.innerHeight - pad) top = y - r.height - 10
  if (top < pad) top = y + 16
  t.style.left = left + 'px'
  t.style.top = Math.max(pad, Math.min(top, window.innerHeight - r.height - pad)) + 'px'
}

function show(target: Element, above: boolean) {
  const raw = target.getAttribute('data-tip') || target.getAttribute('title')
  if (!raw) return
  const [head, ...lines] = raw.split('｜')
  const body = lines.join(' · ')
  const t = box()
  // 文本节点写入，不把属性里的文字当 HTML 解析
  const glyphs = target.getAttribute('data-glyphs') ?? ''
  const avatarOwner = target.hasAttribute('data-avatar') ? target : target.closest('.cl-hit[data-avatar]')
  const avatar = avatarOwner?.getAttribute('data-avatar') ?? ''
  const avatarUnit = avatarOwner?.getAttribute('data-avatar-unit') ?? ''
  const avatarEmber = avatarOwner?.getAttribute('data-avatar-ember') ?? ''
  if (
    t.dataset.raw !== raw ||
    t.dataset.glyphs !== glyphs ||
    t.dataset.avatar !== avatar ||
    t.dataset.avatarUnit !== avatarUnit
  ) {
    t.dataset.raw = raw
    t.dataset.glyphs = glyphs
    t.dataset.avatar = avatar
    t.dataset.avatarUnit = avatarUnit
    const header = document.createElement('div')
    header.className = 'cf-tip-head'
    if (avatar) {
      const pic = document.createElement('span')
      pic.className = 'u-head u-head-tip' + (avatarEmber ? ' u-ember' : '')
      const im = document.createElement('img')
      im.src = avatar
      im.alt = ''
      im.draggable = false
      pic.append(im)
      header.append(pic)
    }
    if (avatarUnit !== '' && Number.isInteger(Number(avatarUnit))) {
      const wrap = document.createElement('span')
      wrap.innerHTML = unitBadge(Number(avatarUnit), 'tip', true)
      if (wrap.firstElementChild) header.append(wrap.firstElementChild)
    }
    const h = document.createElement('b')
    h.textContent = head
    header.append(h)
    t.replaceChildren(header)
    if (glyphs) {
      const tokens: [CardGlyphIcon, string, string, string][] = JSON.parse(glyphs)
      const legend = document.createElement('div')
      legend.className = 'sf-legend'
      for (const [icon, value, label, detail] of tokens) {
        if (!cardGlyphIcons.includes(icon)) continue
        const item = document.createElement('span')
        item.innerHTML = glyphIcon(icon, 'sf-icon')
        const stat = document.createElement('strong')
        stat.textContent = value
        item.append(stat)
        item.setAttribute('aria-label', label + ' ' + (value ?? ''))
        if (
          (value?.length ?? 0) > 4 ||
          ['special', 'counter', 'seal', 'splash', 'temp', 'mana', 'ice_seal', 'handle'].includes(icon)
        ) {
          item.className = 'sf-rule'
          if (label !== value) item.append(document.createTextNode(label))
          const desc = document.createElement('small')
          desc.textContent = detail
          item.append(desc)
        }
        legend.append(item)
      }
      t.append(legend)
    }
    if (body) {
      const p = document.createElement('span')
      p.textContent = body
      t.append(p)
    }
  }
  current = target
  t.classList.add('on')
  // 战斗详情卡里的胶囊：浮卡贴在详情卡上方，不压住卡内其余内容与手牌
  const lessonCard = target.closest('.cl-card, .cl-step, .cl-hit, .ac-card')
  if (lessonCard) {
    const r = lessonCard.getBoundingClientRect()
    const room = lessonCard.closest('.classroom')
    const track = room?.querySelector('.cl-track:has(.cl-mini)')
    const y = lessonCard.matches('.cl-card') && track ? track.getBoundingClientRect().top : r.top
    if (lessonCard.closest('.loot') && r.bottom + t.offsetHeight + 25 < innerHeight) {
      place(r.left + r.width / 2, r.bottom, false)
      return
    }
    let x = r.left + r.width / 2
    if (track && room) {
      const stage = room.getBoundingClientRect()
      const half = t.offsetWidth / 2
      const from = stage.x + stage.width * 0.345 + half
      const to = stage.x + stage.width * (room.classList.contains('l9') ? 0.54 : 0.675) - half
      if (from < to) x = Math.max(from, Math.min(x, to))
    }
    place(x, y - 2, true)
    return
  }
  const card = target.closest('.bh-detailcard')
  const r = target.getBoundingClientRect()
  if (card) {
    const c = card.getBoundingClientRect()
    place(r.left + r.width / 2, c.top, true)
    return
  }
  // P1-9: Enemy / elite tooltips must never cover the interleaved clash track (.cl-line).
  const foeEl = target.closest('.fd-target, .fd-plaque, .cl-foe')
  if (foeEl) {
    const stage = foeEl.closest('.classroom, .field')
    const line = stage?.querySelector('.cl-line')
    const lineRect = line?.getBoundingClientRect()
    if (lineRect && lineRect.height > 0) {
      const tipH = t.getBoundingClientRect().height
      const maxBottom = lineRect.top - 8
      if (r.top - tipH - 10 >= 8) {
        place(r.left + r.width / 2, Math.min(r.top, maxBottom), true)
        return
      }
      // If not enough room above the target, clamp tooltip bottom cleanly above .cl-line.
      const pad = 8
      const tw = t.getBoundingClientRect().width
      const left = Math.max(pad, Math.min(window.innerWidth - tw - pad, r.left + r.width / 2 - tw / 2))
      const clampedTop = Math.max(pad, maxBottom - tipH)
      t.style.left = left + 'px'
      t.style.top = clampedTop + 'px'
      return
    }
  }
  place(r.left + r.width / 2, above ? r.top : r.bottom, above)
}

function hide(target?: Element) {
  if (target && current !== target) return
  current = undefined
  el?.classList.remove('on')
}

export function mountCardTips(host: HTMLElement) {
  const controller = new AbortController()
  const opts = { signal: controller.signal }
  const pick = (e: Event) => (e.target as Element)?.closest?.('[data-tip],[title]')
  let timer = 0,
    swallowTimer = 0,
    held = false,
    touchOpen = false,
    touchTracking = false,
    swallowNextClick = false,
    tx = 0,
    ty = 0
  let clicked: { x: number; y: number } | undefined
  const armSwallow = () => {
    swallowNextClick = true
    clearTimeout(swallowTimer)
    swallowTimer = window.setTimeout(() => {
      swallowNextClick = false
      held = false
    }, 450)
  }
  const reset = (cancelTouch = false) => {
    clearTimeout(timer)
    if (cancelTouch && touchTracking) armSwallow()
    touchTracking = false
    touchOpen = false
    hide()
  }
  const display = (e: Event) => {
    const target = pick(e)
    if (!target || target.closest('.classroom:is(.demo,.playing)')) return
    if (target.hasAttribute('title')) {
      if (!target.hasAttribute('data-tip')) target.setAttribute('data-tip', target.getAttribute('title')!)
      target.removeAttribute('title')
    }
    show(target, target.hasAttribute('data-tip-above') || !!target.closest('.bh-hand,.ac-card,.bh-ctrl'))
  }
  const hover = (e: PointerEvent) => {
    if (e.buttons || e.pointerType !== 'mouse' || !matchMedia('(hover:hover)').matches || clicked) return
    const target = e.target as Element
    if (target.closest('[data-tip-delay="480"],.p2-gift-card,.p2-realm-card')) {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (target.isConnected) display(e)
      }, 480)
    } else if (target.closest('.classroom,.ac-card')) {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (target.isConnected) display(e)
      }, 310)
    } else display(e)
  }
  host.addEventListener('pointerover', hover, opts)
  host.addEventListener(
    'pointerout',
    (e) => {
      if (e.pointerType === 'mouse') {
        clearTimeout(timer)
        hide(pick(e) ?? undefined)
      }
    },
    opts,
  )
  host.addEventListener(
    'focusin',
    (e) => {
      if ((e.target as Element).matches(':focus-visible')) display(e)
    },
    opts,
  )
  host.addEventListener(
    'focusout',
    () => {
      if (touchOpen || touchTracking) return
      reset()
    },
    opts,
  )
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      // 打开触控浮层后，再次点击任何位置只关闭浮层并阻止穿透点击
      if (touchOpen && el?.classList.contains('on')) {
        reset()
        armSwallow()
        return
      }
      reset()
      held = false
      swallowNextClick = false
      if (e.pointerType === 'mouse') {
        // The map's book button opens directly underneath a study stat. Wait
        // for intentional pointer movement before showing its tooltip.
        clicked = (e.target as Element).closest('.classroom,.ac,[data-action="study"],[data-action="map"]')
          ? { x: e.clientX, y: e.clientY }
          : undefined
        return
      }
      if (!pick(e)) return
      if ((e.target as Element).closest('[data-undo-hold="1"], .cl-q-rm, .cl-hole-rm')) return
      touchTracking = true
      tx = e.clientX
      ty = e.clientY
      timer = window.setTimeout(() => {
        const target = pick(e)
        if (!target?.isConnected || !host.contains(target)) return
        held = true
        touchOpen = true
        swallowNextClick = true
        clearTimeout(swallowTimer)
        target.dispatchEvent(new Event('card-inspected', { bubbles: true }))
        display(e)
      }, 410)
    },
    opts,
  )
  host.addEventListener(
    'pointermove',
    (e) => {
      if (!e.isPrimary) return
      if (!e.buttons && clicked && Math.hypot(e.clientX - clicked.x, e.clientY - clicked.y) > 4) {
        clicked = undefined
        hover(e)
      }
      if (e.pointerType !== 'mouse' && touchTracking && Math.hypot(e.clientX - tx, e.clientY - ty) > dragDistance) {
        reset(true)
      }
    },
    opts,
  )
  host.addEventListener(
    'pointerup',
    (e) => {
      if (!e.isPrimary) return
      clearTimeout(timer)
      touchTracking = false
      if (e.pointerType === 'mouse' && clicked) clicked = { x: e.clientX, y: e.clientY }
      if (held) {
        e.preventDefault()
        armSwallow()
        timer = window.setTimeout(() => {
          touchOpen = false
          hide()
        }, 4200)
      }
    },
    opts,
  )
  host.addEventListener('pointercancel', () => reset(true), opts)
  host.addEventListener(
    'click',
    (e) => {
      if (swallowNextClick || (held && e.detail)) {
        swallowNextClick = false
        held = false
        clearTimeout(swallowTimer)
        e.stopImmediatePropagation()
        e.preventDefault()
        return
      }
      if (!held && (e.target as Element).closest('.lesson-book')) {
        display(e)
        return
      }
      reset()
    },
    { ...opts, capture: true },
  )
  host.addEventListener(
    'contextmenu',
    (e) => {
      const target = e.target as Element
      if (target.closest('.cl-step[data-slot], .cl-hole[data-slot], [data-undo-hold="1"]')) {
        reset()
        e.preventDefault()
        return
      }
      if (pick(e)) e.preventDefault()
    },
    opts,
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') reset()
    },
    opts,
  )
  window.addEventListener('scroll', () => reset(true), { ...opts, capture: true })
  window.addEventListener('blur', () => reset(true), opts)
  window.addEventListener('resize', () => reset(), opts)
  document.addEventListener('visibilitychange', () => reset(true), opts)
  return {
    dispose() {
      clearTimeout(swallowTimer)
      controller.abort()
      reset()
    },
  }
}
