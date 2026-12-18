// 书房交互：画布缩放、法术环慢转、拖拽改顺位 / 装入 / 移出、藏卷翻页、多轮窗口光带。
// 所有改动都走 act()，与按钮点击同一条路径。
import { act } from '../game/api'
import { mountCardDrag } from './cardDrag'

const LAND = { w: 1600, h: 900 }
const PORT_W = 640
/** 自转角速度（度/秒） */
const SPEED = 5.5
/** 光带颜色：第 1 轮暖金，之后青蓝 / 淡紫 / 翠青 */
const WIN_COLORS = ['#ffd27a', '#7fdcff', '#c9a8ff', '#9af0b8']
/** 环的几何（rc-host 的比例）：中心上移，给前排牌下方留出回合光带的带状空间 */
const RING = { cy: 0.39, rx: 0.4, ry: 0.2 }
/** 牌随景深缩放：后排 0.48，正前 0.88 */
const depthScale = (d: number) => 0.48 + 0.4 * d
/** 最多画 4 轮；光带宽度 / 层距（设计像素） */
const MAX_BANDS = 4
const BAND_GAP = 6
const BAND_STEP = 11

export function mountStudyUi(host: HTMLElement) {
  let angle = 0
  let speed = 0
  let hover = false
  let dragging = false
  let minScale = 0.48
  let denseScale = 1
  let reading = false
  let raf = 0
  let last = 0
  let wasStudy = false
  let lastFusePair = ''
  let ribbonAngle = -1
  let lastHoverIdx = -1
  /** 当前点亮：悬停某张牌（idx）或某个轮次图例（round）；光带重绘时沿用 */
  let lit: { idx?: number; round?: number } | null = null
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')

  const canvas = () => host.querySelector<HTMLElement>('[data-study]')
  const ringHost = () => host.querySelector<HTMLElement>('[data-ring] .rc-host')
  /** 教学严格引导：data-tg-strict / data-tg-step / data-tg-drop 由 studyScreen 写在 [data-study] 上 */
  const tg = () => {
    const c = canvas()
    const drop = c?.dataset.tgDrop
    return { strict: c?.dataset.tgStrict === '1', step: c?.dataset.tgStep ?? '', drop: drop ? Number(drop) : undefined }
  }

  /** 设计像素 → 当前缩放 */
  const zoomOf = (el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    return el.offsetWidth ? r.width / el.offsetWidth : 1
  }

  function fit() {
    drag.cancel()
    const c = canvas()
    if (!c) return
    const W = host.clientWidth,
      H = host.clientHeight
    // 竖屏或手机横放：单列书页按宽缩放，整页纵向滚动（双页缩到这么小字会看不清）
    const compact = W < H || H < 560
    c.classList.toggle('portrait', compact)
    c.classList.toggle('tall', compact)
    const k = compact ? Math.min(W / PORT_W, W < H ? 1.1 : H / 500) : Math.min(W / LAND.w, H / LAND.h)
    c.style.zoom = String(k)
    minScale = Math.min(0.88, 40.5 / (116 * k))
    c.style.setProperty('--study-hit', Math.ceil(46 / k) + 'px')
    const n = c.querySelectorAll('.indexed-book .rc').length
    denseScale = n ? Math.min(0.88, Math.sqrt(13 / n)) : 1
    ribbonAngle = -1
  }

  const cardScale = (depth: number) =>
    denseScale < 1 ? depthScale(depth) * denseScale : Math.max(minScale, depthScale(depth))

  /** 第 i 张牌在环上的位置（rc-host 设计像素） */
  function slot(i: number, n: number, w: number, h: number) {
    const th = ((angle + (i * 360) / n) * Math.PI) / 180
    const rx = w * RING.rx,
      ry = h * RING.ry
    const d = (Math.cos(th) + 1) / 2
    return { x: w / 2 + rx * Math.sin(th), y: h * RING.cy + ry * Math.cos(th), d, th }
  }

  function layout() {
    const rh = ringHost()
    if (!rh) return
    const cards = Array.from(rh.querySelectorAll<HTMLElement>('.rc'))
    const n = cards.length
    const w = rh.offsetWidth,
      h = rh.offsetHeight
    for (const el of cards) {
      const i = Number(el.dataset.i)
      const p = slot(i, n, w, h)
      const s = cardScale(p.d)
      el.style.transform = `translate(${(p.x - 58).toFixed(1)}px, ${(p.y - 80).toFixed(1)}px) scale(${s.toFixed(3)})`
      el.style.zIndex = String(Math.round(p.d * 200))
      el.style.setProperty('--dim', (0.5 + 0.5 * p.d).toFixed(3))
    }
    drawRibbons()
  }

  // ---------- 每回合窗口光带：牌下方错层排布的半透明光带型箭头 ----------
  const readWins = () => {
    const cfg = host.querySelector<HTMLElement>('[data-rounds]')
    try {
      return (cfg?.dataset.rounds ? JSON.parse(cfg.dataset.rounds) : []) as number[][]
    } catch {
      return [] as number[][]
    }
  }
  /** 光带中线：紧贴每张牌底边下方，按轮次沿外法线错层（前后排向下、两侧向外） */
  function bandPoint(t: number, n: number, w: number, h: number, k: number) {
    const p = slot(t, n, w, h)
    const nx = Math.sin(p.th) / (w * RING.rx),
      ny = Math.abs(Math.cos(p.th)) / (h * RING.ry)
    const len = Math.hypot(nx, ny) || 1
    const off = k * BAND_STEP
    return { x: p.x + (nx / len) * off, y: p.y + 80 * cardScale(p.d) + BAND_GAP + (ny / len) * off }
  }
  const pt = (p: { x: number; y: number }) => p.x.toFixed(1) + ',' + p.y.toFixed(1)

  function drawRibbons() {
    const rh = ringHost()
    const layer = host.querySelector<SVGGElement>('[data-ribbons]')
    if (!rh || !layer) return
    if (Math.abs(angle - ribbonAngle) < 0.02) return
    ribbonAngle = angle
    const wins = readWins().slice(0, MAX_BANDS)
    const n = rh.querySelectorAll('.rc').length
    const w = rh.offsetWidth,
      h = rh.offsetHeight
    if (!n || !wins.length) {
      layer.innerHTML = ''
      const top = host.querySelector('[data-ribbon-marks]')
      if (top) top.innerHTML = ''
      return
    }
    const defs: string[] = []
    const bands: string[] = []
    const marks: string[] = []
    const pending: { k: number; c: { x: number; y: number }[]; j: number; m: number; color: string; indices: number[] }[] = []
    const numbered = wins.length > 1
    // 后面的轮次先画，第 1 轮压在最上层
    for (let k = wins.length - 1; k >= 0; k--) {
      const indices = wins[k]
      if (!indices.length) continue
      const color = WIN_COLORS[k % WIN_COLORS.length]
      let from = indices[0],
        to = indices[indices.length - 1]
      if (to < from) to += n
      // 尾端略早于首张、箭头略越过末张：约 ±14°，不拖到邻牌
      const over = Math.min(0.2, 0.62 / Math.max(3, n)) + 0.02
      const t0 = from - over,
        t1 = to + over
      const N = Math.max(18, Math.round((t1 - t0) * 16))
      const c = Array.from({ length: N + 1 }, (_, i) => bandPoint(t0 + ((t1 - t0) * i) / N, n, w, h, k))
      const acc = [0]
      for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y))
      const total = acc[N]
      const W = k === 0 ? 13 : 9.5
      const headLen = Math.min(total * 0.32, W * 1.45 + 5)
      let m = N
      while (m > 1 && total - acc[m] < headLen) m--
      const normal = (i: number) => {
        const a = c[Math.max(0, i - 1)],
          b = c[Math.min(N, i + 1)]
        const tx = b.x - a.x,
          ty = b.y - a.y,
          l = Math.hypot(tx, ty) || 1
        return { x: -ty / l, y: tx / l, tx: tx / l, ty: ty / l }
      }
      // 尾端收窄淡入，前段展开成宽光带
      const half = (i: number) => (W * (0.28 + 0.72 * Math.min(1, acc[i] / Math.max(1, acc[m] * 0.38)))) / 2
      const left: string[] = [],
        right: string[] = []
      for (let i = 0; i <= m; i++) {
        const q = normal(i),
          hw = half(i)
        left.push(pt({ x: c[i].x + q.x * hw, y: c[i].y + q.y * hw }))
        right.push(pt({ x: c[i].x - q.x * hw, y: c[i].y - q.y * hw }))
      }
      const B = c[m],
        q = normal(m),
        tip = c[N],
        wing = W * 0.98
      const arrow = [
        pt({ x: B.x + q.x * wing - q.tx * 2, y: B.y + q.y * wing - q.ty * 2 }),
        pt(tip),
        pt({ x: B.x - q.x * wing - q.tx * 2, y: B.y - q.y * wing - q.ty * 2 }),
        pt({ x: B.x + q.tx * 2.5, y: B.y + q.ty * 2.5 }),
      ]
      const strong = k === 0
      // 透明度按弧长渐变：尾端 0.12 在前 35% 弧长内淡入到中段 ~0.5（之后保持），
      // 末 30% 再叠一层渐亮，汇入实心发光箭头。渐变轴取局部弦，弧线较弯时也准确。
      const iRamp = acc.findIndex((v) => v >= acc[m] * 0.35)
      const iHead = Math.max(0, acc.findIndex((v) => v >= acc[m] * 0.7))
      const P = c[Math.max(1, iRamp)]
      defs.push(
        `<linearGradient id="rb-g${k}" gradientUnits="userSpaceOnUse" x1="${c[0].x.toFixed(1)}" y1="${c[0].y.toFixed(1)}" x2="${P.x.toFixed(1)}" y2="${P.y.toFixed(1)}">` +
          `<stop offset="0" stop-color="${color}" stop-opacity=".12"/><stop offset="1" stop-color="${color}" stop-opacity="${strong ? 0.52 : 0.44}"/></linearGradient>` +
          `<linearGradient id="rb-h${k}" gradientUnits="userSpaceOnUse" x1="${c[iHead].x.toFixed(1)}" y1="${c[iHead].y.toFixed(1)}" x2="${B.x.toFixed(1)}" y2="${B.y.toFixed(1)}">` +
          `<stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="${strong ? 0.4 : 0.34}"/></linearGradient>`,
      )
      const headBand = `${left.slice(iHead).join(' ')} ${right.slice(iHead).reverse().join(' ')}`
      const core = c
        .slice(Math.round(m * 0.3), m + 1)
        .map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1))
        .join(' ')
      bands.push(
        `<g class="win${strong ? ' first' : ''}" data-r="${k + 1}" data-idx="${indices.join(',')}" style="--rc:${color}">` +
          `<polygon class="win-band" points="${left.join(' ')} ${[...right].reverse().join(' ')}" fill="url(#rb-g${k})"/>` +
          `<polygon class="win-head" points="${headBand}" fill="url(#rb-h${k})"/>` +
          `<path class="win-core" d="${core}" fill="none" stroke="#fffbe8" stroke-opacity="${strong ? 0.38 : 0.26}" stroke-width="1.1" stroke-linecap="round"/>` +
          `<polygon class="win-arrow" points="${arrow.join(' ')}" fill="${color}" fill-opacity=".96" stroke="#120e18" stroke-width=".9" stroke-linejoin="round"/></g>`,
      )
      if (numbered) {
        // 圆标压在光带进入前半圈的第一个点：尾端在后排时会被前排牌挡住，改标在可见处
        let j = 0
        while (j < m && slot(t0 + ((t1 - t0) * j) / N, n, w, h).d < 0.42) j++
        pending.push({ k, c, j, m, color, indices })
      }
    }
    // 圆标避让：第 1 轮保持原位，后续轮次与已放置的圆标重叠时沿自己的光带向前滑开
    const placed: { x: number; y: number }[] = []
    for (const q of pending.sort((x, y) => x.k - y.k)) {
      let j = q.j
      const at = (i: number) => q.c[Math.min(i, q.m)]
      while (j < q.m && placed.some((p) => Math.hypot(p.x - at(j).x, p.y - at(j).y) < 21)) j++
      const mk = at(j)
      placed.push(mk)
      const strong = q.k === 0
      marks.push(
        `<g class="win-mark" data-r="${q.k + 1}" data-idx="${q.indices.join(',')}"><circle cx="${mk.x.toFixed(1)}" cy="${mk.y.toFixed(1)}" r="${strong ? 9 : 8}" fill="#120e18" fill-opacity=".92" stroke="${q.color}" stroke-width="${strong ? 2 : 1.6}"/><text x="${mk.x.toFixed(1)}" y="${(mk.y + 3.9).toFixed(1)}" text-anchor="middle" font-size="${strong ? 11.5 : 10.5}" font-weight="900" fill="${q.color}">${q.k + 1}</text></g>`,
      )
    }
    // 景深：环后半圈的光带压暗，前侧下半弧最亮
    const cy = h * RING.cy,
      ry = h * RING.ry
    defs.push(
      `<linearGradient id="rb-depth-g" gradientUnits="userSpaceOnUse" x1="0" y1="${(cy - ry * 0.2).toFixed(1)}" x2="0" y2="${(cy + ry * 0.9).toFixed(1)}"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
        `<mask id="rb-depth" maskUnits="userSpaceOnUse" x="-60" y="-60" width="${w + 120}" height="${h + 120}"><rect x="-60" y="-60" width="${w + 120}" height="${h + 120}" fill="url(#rb-depth-g)"/></mask>`,
    )
    layer.innerHTML = `<defs>${defs.join('')}</defs><g mask="url(#rb-depth)">${bands.join('')}</g>`
    const top = host.querySelector<SVGGElement>('[data-ribbon-marks]')
    if (top) top.innerHTML = marks.join('')
    applyLit()
  }

  /** 按当前点亮状态给光带与入窗卡牌加 lit / dim / hl */
  function applyLit() {
    for (const el of host.querySelectorAll<SVGGElement>('[data-ribbons] [data-r], [data-ribbon-marks] [data-r]')) {
      const ids = (el.dataset.idx ?? '').split(',').map(Number)
      const on = !!lit && (lit.round !== undefined ? lit.round === Number(el.dataset.r) : ids.includes(lit.idx!))
      el.classList.toggle('lit', on)
      el.classList.toggle('dim', !!lit && !on)
    }
    const hl = lit?.round !== undefined ? readWins()[lit.round - 1] ?? [] : []
    for (const rc of host.querySelectorAll<HTMLElement>('[data-ring] .rc')) rc.classList.toggle('hl', hl.includes(Number(rc.dataset.i)))
  }

  function litRounds(idx: number | null) {
    lit = idx === null ? null : { idx }
    applyLit()
  }

  function tick(t: number) {
    raf = 0
    const rh = ringHost()
    if (!rh) return
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0
    last = t
    const ring = rh.parentElement!
    // 严格引导：停下自转，把高亮目标牌（没有时取已选主体）平滑转到正前方，绝不留在后排
    const g = tg()
    const focus = g.strict
      ? (rh.querySelector<HTMLElement>('.rc.tg-spot') ?? rh.querySelector<HTMLElement>('.rc.sel'))
      : reading ? rh.querySelector<HTMLElement>('.rc.sel') : null
    if (focus && !dragging) {
      const n = rh.querySelectorAll('.rc').length
      const goal = -(Number(focus.dataset.i) * 360) / Math.max(1, n)
      const diff = ((((goal - angle) % 360) + 540) % 360) - 180
      speed = 0
      angle = Math.abs(diff) < 0.05 ? goal : angle + diff * (reduced?.matches ? 1 : Math.min(1, dt * 4))
    } else {
      const still = hover || dragging || ring.contains(document.activeElement) || reduced?.matches
      const cruise = g.strict ? SPEED * 0.3 : SPEED
      speed += ((still ? 0 : cruise) - speed) * Math.min(1, dt * 3)
      if (still && speed < 0.05) speed = 0
      angle = (angle + speed * dt) % 360
    }
    layout()
    raf = requestAnimationFrame(tick)
  }

  /** 每次重绘后调用 */
  function attach() {
    drag.cancel()
    const c = canvas()
    if (!c) {
      wasStudy = false
      lastFusePair = ''
      reading = false
      return
    }
    const enteredFresh = !wasStudy
    if (enteredFresh) {
      // 进书房时让首张牌正对前方
      angle = 0
      speed = reduced?.matches ? 0 : SPEED
      ribbonAngle = -1
      lastHoverIdx = -1
      lit = null
      lastFusePair = ''
    }
    wasStudy = true
    // 重绘会重建光带层，缓存的角度必须失效，否则 layout() 会跳过重绘
    ribbonAngle = -1
    fit()
    const fuseEl = host.querySelector<HTMLElement>('.sb-fuse[data-fuse-pair]')
    const nextPair = fuseEl?.dataset.fusePair ?? ''
    if (!enteredFresh && nextPair && nextPair !== lastFusePair && c.classList.contains('tall')) {
      fuseEl?.scrollIntoView({ behavior: 'auto', block: 'end' })
    }
    lastFusePair = nextPair
    const ring = host.querySelector<HTMLElement>('[data-ring]')
    const strip = ring?.querySelector<HTMLElement>('.sb-strip')
    if (!strip) reading = false
    if (strip) {
      const selected = strip.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (selected && reading) {
        if (selected.offsetLeft < strip.scrollLeft || selected.offsetLeft + selected.offsetWidth > strip.scrollLeft + strip.clientWidth)
          strip.scrollLeft = selected.offsetLeft + (selected.offsetWidth - strip.clientWidth) / 2
      }
    }
    if (ring) {
      ring.addEventListener('pointerenter', () => (hover = true))
      ring.addEventListener('pointerleave', () => (hover = false))
      hover = ring.matches(':hover')
      // 悬停某张牌：只高亮包含它的轮次光带
      ring.querySelector('.rc-host')?.addEventListener('pointerover', (e) => {
        const rc = (e.target as Element).closest<HTMLElement>('.rc')
        const idx = rc ? Number(rc.dataset.i) : -1
        if (idx !== lastHoverIdx) {
          lastHoverIdx = idx
          litRounds(idx < 0 ? null : idx)
        }
      })
      ring.querySelector('.rc-host')?.addEventListener('pointerleave', () => {
        lastHoverIdx = -1
        litRounds(null)
      })
    }
    // 轮次图例：悬停高亮对应光带
    for (const chip of host.querySelectorAll<HTMLElement>('[data-round-legend]')) {
      const r = Number(chip.dataset.roundLegend)
      const on = () => {
        lit = { round: r }
        applyLit()
      }
      chip.addEventListener('pointerenter', on)
      chip.addEventListener('focus', on)
      chip.addEventListener('pointerleave', () => litRounds(null))
      chip.addEventListener('blur', () => litRounds(null))
    }
    layout()
    last = 0
    if (!raf) raf = requestAnimationFrame(tick)
  }

  /** 优先落在指尖下的牌上，落在空隙时吸附到最近的槽位。 */
  function nearestSlot(rh: HTMLElement, n: number, x: number, y: number) {
    const r = rh.getBoundingClientRect(),
      z = zoomOf(rh)
    const px = (x - r.left) / z,
      py = (y - r.top) / z
    let best = Infinity,
      index = 0
    const w = rh.offsetWidth,
      h = rh.offsetHeight
    for (let i = 0; i < n; i++) {
      const p = slot(i, n, w, h)
      const score = (p.x - px) ** 2 + ((p.y - py) * 1.6) ** 2 - p.d * 900
      if (score < best) {
        best = score
        index = i
      }
    }
    return index
  }

  const drag = mountCardDrag(host, '.rc > .bh-mini, .sc > .bh-mini', {
    accept(btn) {
      if (!canvas() || btn.getAttribute('aria-disabled') === 'true') return false
      const t = tg()
      if (!t.strict) return true
      return t.step === 'study:book' ? !!btn.closest('.rc') :
        t.step === 'study:equip-ritual' && !!btn.closest('.sc.tg-spot')
    },
    start() {
      reading = false
      dragging = true
      speed = 0
      host.classList.add('sb-dragging')
    },
    over(btn, x, y) {
      const rh = ringHost()
      const ring = host.querySelector<HTMLElement>('[data-ring]')
      const shelf = host.querySelector<HTMLElement>('[data-shelf]')
      const hit = document.elementFromPoint(x, y)
      const entry = hit?.closest<HTMLElement>('.sb-locator')
      const atRing = !!(rh && ring && ring.contains(hit) && !hit?.closest('.sb-order'))
      const atShelf = !!(btn.closest('.rc') && !tg().strict && shelf && shelf.contains(hit))
      ring?.classList.toggle('drop', atRing)
      shelf?.classList.toggle('drop', atShelf)
      if (entry && ring?.contains(entry)) return entry
      if (!rh || !atRing) return atShelf ? shelf : null

      const n = rh.querySelectorAll('.rc').length
      const direct = hit?.closest<HTMLElement>('.rc')
      const index = direct ? Number(direct.dataset.i) : nearestSlot(rh, n, x, y)
      const mark = rh.querySelector<HTMLElement>('.drop-mark')
      if (mark) {
        const p = slot(index, n || 1, rh.offsetWidth, rh.offsetHeight)
        mark.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`
        mark.dataset.to = String(index + 1)
        const t = tg()
        mark.classList.toggle('tg', t.strict && t.drop === index)
      }
      return rh.querySelector<HTMLElement>(`.rc[data-i="${index}"]`) ?? rh
    },
    end() {
      dragging = false
      host.classList.remove('sb-dragging')
      host.querySelectorAll('.drop').forEach((el) => el.classList.remove('drop'))
      host.querySelector('[data-ring] .drop-mark')?.classList.remove('tg')
    },
    drop(btn, target) {
      const uid = btn.dataset.uid
      const from = btn.closest<HTMLElement>('.rc')?.dataset.i
      const to = Number(target.dataset.i ?? 0)
      const strict = tg().strict
      if (target.matches('[data-shelf]')) {
        if (from !== undefined && !strict) act('book:remove:' + uid)
      } else if (from !== undefined) {
        if (to !== +from && (!strict || to < +from)) act(`book:move:${from}-${to}`)
      } else {
        const n = host.querySelectorAll('[data-ring] .rc').length
        act('book:add:' + uid)
        if (!strict && to < n) act(`book:move:${n}-${to}`)
      }
    },
  })

  // Handle movement after touch inspection has had a chance to suppress a long press.
  function onClick(e: MouseEvent) {
    const hit = e.target as Element
    const bar = hit.closest('.sb-order')
    const place = bar?.querySelector<HTMLButtonElement>('[data-ui="book-place"]')
    const index = hit.closest<HTMLElement>('.sb-locator')
    if (index || hit.closest('.indexed-book .rc') || hit.closest('[data-action^="book:move:"]'))
      reading = true
    if (bar && place && hit.closest('[data-ui="book-place"]')) {
      const active = place.getAttribute('aria-pressed') !== 'true'
      if (active) reading = true
      place.setAttribute('aria-pressed', String(active))
      place.textContent = active ? '取消' : '移位'
      bar.classList.toggle('placing', active)
      const label = bar.closest('.sb-ring')?.querySelector('.sb-cap > b')
      if (label) label.textContent = active ? '第 ' + (Number(place.dataset.from) + 1) + ' 张 → ?' : '法术书'
      return
    }
    if (index && place?.getAttribute('aria-pressed') === 'true') {
      e.stopImmediatePropagation()
      act(`book:move:${place.dataset.from}-${index.dataset.i}`)
      return
    }
    const flip = hit.closest<HTMLElement>('[data-ui="book-prev"], [data-ui="book-next"]')
    const pages = bar?.querySelector<HTMLElement>('.sb-strip')
    if (flip && pages) {
      pages.scrollBy({
        left: (flip.dataset.ui === 'book-next' ? 1 : -1) * pages.clientWidth * 0.85,
        behavior: reduced?.matches ? 'auto' : 'smooth',
      })
      return
    }
    const ui = hit.closest<HTMLElement>('[data-ui^="shelf-"]')
    if (ui) {
      const strip = host.querySelector<HTMLElement>('.sc-strip')
      strip?.scrollBy({ left: (ui.dataset.ui === 'shelf-next' ? 1 : -1) * strip.clientWidth * 0.85, behavior: 'smooth' })
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const rc = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-ring] .rc')
    if (!rc || !host.contains(rc)) return
    const i = Number(rc.dataset.i),
      n = host.querySelectorAll('[data-ring] .rc').length
    const j = i + (e.key === 'ArrowLeft' ? -1 : 1)
    e.preventDefault()
    if (j >= 0 && j < n) act(`book:move:${i}-${j}`)
  }

  function onWheel(e: WheelEvent) {
    const strip = (e.target as Element).closest<HTMLElement>('.sc-strip, .sb-strip')
    if (!strip || strip.scrollWidth <= strip.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    strip.scrollLeft += e.deltaY
    e.preventDefault()
  }

  host.addEventListener('click', onClick)
  host.addEventListener('keydown', onKey)
  host.addEventListener('wheel', onWheel, { passive: false })
  // 拖动时不触发文本选择与原生拖图
  host.addEventListener('dragstart', (e) => e.preventDefault())

  return {
    attach,
    fit,
    dispose() {
      cancelAnimationFrame(raf)
      drag.dispose()
      host.removeEventListener('click', onClick)
      host.removeEventListener('keydown', onKey)
      host.removeEventListener('wheel', onWheel)
    },
  }
}
