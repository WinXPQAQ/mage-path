import type { CardView } from '../game/types'
import { feedback } from '../game/sound'
import { esc, svgImg } from './cardViews'
import { art, rim } from './spellFace'
import { grimoire, frontBoard } from './art/grimoire'
import { comet, ease, flight, lightRing, emanate, mix, onRing, turn, type Orbit } from './spellOrbit'
import './bookEntrance.css'

export const bookPortrait = () => svgImg('apprentice-grimoire', grimoire, 'folio-cover')
type Stage = {
  root: HTMLElement
  pages: CardView[]
  speed: number
  reduced: boolean
  pause: (ms: number, still?: number) => Promise<void>
  stopped: () => boolean
  say: (msg: string) => void
  speakStep?: (msg: string, idx: number, silent?: boolean) => Promise<'next' | 'skip' | 'cancel'>
  point: () => void
  startIndex?: number
  resumed?: boolean
  onStep?: (idx: number, text: string) => void
}

const launch = 3520,
  interval = 555,
  draw = 10980,
  file = 17400,
  end = file + 1440

function stageMarkup(pages: CardView[]) {
  const paper = svgImg('apprentice-lesson', () => grimoire('lesson'), 'folio-paper')
  const cover = svgImg('apprentice-front', frontBoard, 'folio-front')
  return `<div class="cl-orbit" aria-hidden="true">
    <div class="cl-folio">
      <div class="folio-base">${paper}
      <div class="folio-ledger">${bookPortrait()}
       ${pages.map((c, i) => `<span style="top:${22 + i * 10.8}%">${art(c.baseName)}</span>`).join('')}
      </div>
      </div>
      <div class="folio-hinge">${cover}<div class="folio-verso">${paper}</div></div>
    </div>
    <canvas></canvas>
    ${pages
      .map(
        (c, i) => `<div class="orbit-spell">${art(c.baseName)}${rim(c)}
      <strong>${esc(c.name)}</strong><b>${i + 1}</b></div>`,
      )
      .join('')}
  </div>`
}

// Keep a single set of positions for the book, the drawn light and the card faces.
// Measurements are in stage pixels, even when the host letterboxes the game.
function theatre(root: HTMLElement, pages: CardView[], reduced: boolean) {
  root.classList.add('opening-book')
  root.insertAdjacentHTML('beforeend', stageMarkup(pages))
  const get = (s: string) => root.querySelector<HTMLElement>(s)!
  const all = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s))
  const book = get('.cl-folio'),
    hinge = get('.folio-hinge'),
    ledger = get('.folio-ledger'),
    teacher = get('.cl-teacher')
  const cards = all('.orbit-spell'),
    hand = all('.cl-leaf'),
    slots = hand.filter((c) => c.classList.contains('lit')).length
  const canvas = get('.cl-orbit canvas') as HTMLCanvasElement,
    ctx = canvas.getContext('2d')!

  function measure() {
    const rect = root.getBoundingClientRect(),
      w = root.clientWidth,
      h = root.clientHeight
    const box = (el: HTMLElement, fx = 0.5, fy = 0.5) => {
      const r = el.getBoundingClientRect()
      return {
        x: ((r.left - rect.left + r.width * fx) * w) / rect.width,
        y: ((r.top - rect.top + r.height * fy) * h) / rect.height,
        width: (r.width * w) / rect.width,
      }
    }
    const narrow = w <= h
    const card = Math.min(w * (narrow ? 0.184 : 0.148), h * (narrow ? 0.109 : 0.141))
    const spread = Math.min(w * (narrow ? 0.85 : 0.64), h * 0.79)
    book.style.width = spread + 'px'
    get('.cl-orbit').style.setProperty('--face', card + 'px')
    const density = Math.min(2, devicePixelRatio, 1800 / Math.max(w, h))
    canvas.width = Math.round(w * density)
    canvas.height = Math.round(h * density)
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
    const orbit: Orbit = {
      x: w * (narrow ? 0.5 : 0.535),
      y: h * (narrow ? 0.44 : 0.409),
      rx: Math.min(w * (narrow ? 0.346 : 0.303), h * 0.455),
      ry: Math.min(w * 0.282, h * (narrow ? 0.166 : 0.178)),
      phase: 0,
      step: turn / pages.length,
      card,
    }
    return {
      w,
      h,
      narrow,
      orbit,
      spread,
      palm: box(teacher, 0.85, 0.23),
      finger: box(teacher, 0.88, 0.31),
      shelf: box(get('.cl-book .folio-cover')),
      targets: hand.map((c) => box(c)),
    }
  }
  let scene = measure(),
    still = 0
  const resize = new ResizeObserver(() => {
    scene = measure()
    if (reduced) render(still)
  })
  resize.observe(root)

  function render(t: number) {
    if (reduced) still = t
    const { w, h, narrow, orbit: o, spread, palm, finger, shelf, targets } = scene
    // Let each spell leave its mark on the paper as it finds a slot in the ring.
    const ink = pages.reduce((n, _, i) => n + ease(t, i ? launch + (i - 1) * interval + 830 : 2870, 355), 0)
    ledger.style.clipPath = `inset(15% 8% ${84 - ink * 10.8}% 57%)`
    const arrive = ease(t, 220, 1020),
      open = ease(t, 960, 830),
      rise = ease(t, 2650, 1360)
    const dock = ease(t, file - 120, 780)
    const drift = reduced ? 6200 : Math.max(0, t - 3550)
    o.phase = -0.115 + 0.000016 * drift + 0.049 * Math.sin(drift * 0.00069)
    const bx = o.x - spread * 0.245 * (1 - open),
      by = h * mix(narrow ? 0.47 : 0.466, narrow ? 0.789 : 0.801, rise)
    const pos = flight(palm, { x: bx, y: by }, arrive, h * (narrow ? 0.052 : 0.018))
    const size = mix(Math.min(0.22, (palm.width * 0.7) / spread), 1, arrive) * (1 - 0.13 * rise)
    const x = mix(pos.x, shelf.x, dock),
      y = mix(pos.y, shelf.y, dock) - h * 0.032 * Math.sin(Math.PI * dock)
    const twist = -18 * (1 - arrive) + 13 * Math.sin(Math.PI * arrive) - 11 * Math.sin(Math.PI * dock)
    const pitch = (11 + 48 * rise) * (1 - dock)
    const scale = mix(size, shelf.width / spread, dock)
    book.style.transform = `translate3d(${x}px,${y}px,0) perspective(${spread * 2.7}px) rotateZ(${twist}deg) rotateX(${pitch}deg) scale(${scale})`
    hinge.style.transform = `rotateY(${-180 * open}deg)`
    ctx.clearRect(0, 0, w, h)
    const bright = ease(t, draw, slots * 620) * slots
    ctx.globalAlpha = 1 - ease(t, file, 540)
    if (rise > 0) emanate(ctx, o, t, by, spread * size, rise)
    const trace = reduced ? -1 : (t - 7000) / 535
    lightRing(ctx, o, t, Math.max(0, Math.min(1, (t - 3890) / 3030)), pages.length, bright, trace, slots)
    ctx.globalAlpha = 1

    cards.forEach((el, i) => {
      const time = launch + (i - 1) * interval
      const p = i === 0 ? rise : ease(t, time, 1010)
      const alpha = i === 0 ? ease(t, 1280, 180) : ease(t, time, 200)
      const leave = ease(t, file + 136 * i, 780)
      el.style.opacity = String(alpha * (1 - ease(leave, 0.74, 0.26)))
      if (!alpha || leave === 1) return
      const angle = i * o.step,
        to = onRing(o, angle)
      const depth = Math.cos(o.phase + angle)
      to.y += o.card * 0.029 * Math.sin(t * 0.002 + i * 2.3)
      const origin = i ? finger : { x: o.x + spread * 0.217, y: by - spread * 0.031 }
      const lift = i ? h * (narrow ? 0.045 : i < 3 ? 0.025 : -0.075) : spread * 0.194
      const loc = flight(origin, to, p, lift)
      if (i) comet(ctx, origin, to, p, lift, o.card)
      const seat = targets[i]
      const cx = mix(loc.x, seat.x, leave),
        cy = mix(loc.y, seat.y, leave) - h * (i === 0 ? -0.064 : 0.055) * Math.sin(Math.PI * leave)
      const lit = i < slots ? ease(bright, i, 0.42) : 0
      const pulse = Math.sin(Math.PI * lit)
      const passing = Math.abs(trace - i) < 0.28 || (!i && Math.abs(trace - pages.length) < 0.28)
      el.classList.toggle('passing', passing)
      const roll = i ? (i % 2 ? -1 : 1) * (45 * (1 - p) + 19 * Math.sin(Math.PI * p)) : -3 * (1 - p)
      const yaw = 4 * Math.sin(angle + o.phase) * p + 1.2 * Math.sin(i + t * 0.0018)
      const zoom = mix(i ? 0.24 : (spread * 0.198) / o.card, 0.953 + 0.108 * depth + 0.125 * pulse, p)
      const factor = mix(zoom, seat.width / o.card, leave)
      el.style.transform = `translate3d(${cx}px,${cy}px,0) perspective(${o.card * 6}px) rotate(${(roll + yaw) * (1 - leave)}deg) rotateY(${(1 - leave) * (i ? 62 * (1 - p) : 0)}deg) scale(${factor})`
      el.classList.toggle('in-window', lit > 0.2)
      el.classList.toggle('veiled', i >= slots && bright > 0.3)
    })
    if (t >= file) {
      root.classList.add('presenting', 'filing')
      hand.forEach((c, i) => (c.style.opacity = String(ease(t, file + 136 * i + 505, 245))))
    }
  }
  return { render, dispose: () => resize.disconnect() }
}

export const L3_OPENING_LINES: readonly [number, string, boolean][] = [
  [7400, '只记了一支火焰箭？再添四道，首尾连成环。', true],
  [13460, '脑力有限，金框每回合只圈三张——这叫一窗。', false],
  [15600, '窗外动不了。窗口永远盖不住全书，这是铁律。', false],
]

export async function openGrimoire({
  root,
  pages,
  speed,
  reduced,
  pause,
  stopped,
  say,
  speakStep,
  point,
  startIndex = 0,
  resumed = false,
  onStep,
}: Stage) {
  const stage = theatre(root, pages, reduced)
  let frame = 0
  const waitLine = async (msg: string, idx: number, fallbackMs: number, silent = false) => {
    if (stopped()) return false
    if (speakStep) {
      const outcome = await speakStep(msg, idx, silent)
      return outcome === 'next' && !stopped()
    }
    say(msg)
    await pause(fallbackMs, fallbackMs)
    return !stopped()
  }
  const animateSegment = async (fromT: number, toT: number) => {
    if (stopped()) return
    const start = performance.now()
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (stopped() || !root.isConnected) {
          resolve()
          return
        }
        const elapsed = performance.now() - start
        const t = Math.min(toT, fromT + elapsed * speed)
        stage.render(t)
        if (t < toT) frame = requestAnimationFrame(tick)
        else resolve()
      }
      frame = requestAnimationFrame(tick)
    })
  }
  const lockedLines = L3_OPENING_LINES
  const clampedStart = Math.max(0, Math.min(startIndex, lockedLines.length - 1))
  try {
    if (reduced) {
      for (let idx = clampedStart; idx < lockedLines.length; idx++) {
        const [at, text, doPoint] = lockedLines[idx]
        if (stopped()) return
        onStep?.(idx, text)
        if (doPoint) point()
        stage.render(at)
        const ok = await waitLine(text, idx, 1800, resumed && idx === clampedStart)
        if (!ok) return
      }
      stage.render(end)
      return
    }
    const teacher = root.querySelector<HTMLElement>('.cl-teacher')!
    if (!resumed) {
      teacher.animate(
        [
          { transform: 'none' },
          { transform: 'rotate(-4deg) translateY(1%)', offset: 0.31 },
          { transform: 'rotate(4deg) translateY(-2%)', offset: 0.55 },
          { transform: 'none' },
        ],
        { duration: 840 / speed, easing: 'ease-in-out' },
      )
    }
    let prevT = resumed ? lockedLines[clampedStart][0] : 0
    if (resumed) stage.render(prevT)
    for (let idx = clampedStart; idx < lockedLines.length; idx++) {
      const [at, text, doPoint] = lockedLines[idx]
      if (stopped()) return
      onStep?.(idx, text)
      const isResumeFirst = resumed && idx === clampedStart
      if (!isResumeFirst) {
        if (idx === 0) feedback('page')
        if (doPoint) {
          point()
          feedback('reward')
        }
        if (idx === 1) feedback('spell')
        await animateSegment(prevT, at)
        prevT = at
        if (stopped()) return
      } else if (doPoint) {
        point()
      }
      const ok = await waitLine(text, idx, 1800, isResumeFirst)
      if (!ok) return
    }
    if (!stopped()) {
      say('')
      feedback('page')
      await animateSegment(prevT, end)
    }
  } finally {
    cancelAnimationFrame(frame)
    stage.dispose()
    root.querySelector('.cl-orbit')?.remove()
    root.classList.remove('opening-book', 'presenting', 'filing')
    root.querySelectorAll<HTMLElement>('.cl-leaf').forEach((c) => (c.style.opacity = ''))
  }
}

// Only the page tabs light up, so a pulse cannot be mistaken for selecting a spell.
export function pulsePage(el: Element, speed: number, delay = 0) {
  el.querySelector('.cl-page-no')?.animate(
    [{ scale: 1 }, { scale: 1.36, background: '#fffbd3', boxShadow: '0 0 15px 4px #ffb12c' }, { scale: 1 }],
    { duration: 525 / speed, delay: delay / speed },
  )
}
