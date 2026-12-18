// Cards and their paths share a projected ellipse. Angle zero is the slot nearest
// the reader. Increasing the angle travels clockwise, back to the first card.
export type Point = { x: number; y: number }
export type Orbit = Point & { rx: number; ry: number; card: number; phase: number; step: number }
export const turn = Math.PI * 2
export const mix = (a: number, b: number, p: number) => a + (b - a) * p
export function ease(time: number, start: number, duration: number) {
  const t = Math.max(0, Math.min((time - start) / duration, 1))
  return t * t * (3 - 2 * t)
}
export function onRing(o: Orbit, angle: number, radius = 1) {
  const t = angle + o.phase
  return { x: o.x - o.rx * Math.sin(t) * radius, y: o.y + o.ry * Math.cos(t) * radius }
}
export function flight(from: Point, to: Point, progress: number, height: number): Point {
  return {
    x: mix(from.x, to.x, progress),
    y: mix(from.y, to.y, progress) - height * 4 * progress * (1 - progress),
  }
}

type Ink = CanvasRenderingContext2D
function line(ctx: Ink, path: Path2D, width: number, ink: string | CanvasGradient) {
  ctx.lineWidth = width
  ctx.strokeStyle = ink
  ctx.stroke(path)
}
function star(ctx: Ink, p: Point, r: number, light: string) {
  ctx.fillStyle = light
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const d = i % 2 ? r * 0.24 : r,
      a = (i * Math.PI) / 4
    ctx.lineTo(p.x + Math.sin(a) * d, p.y + Math.cos(a) * d * 1.25)
  }
  ctx.closePath()
  ctx.fill()
}
export function comet(ctx: Ink, from: Point, to: Point, p: number, h: number, unit: number) {
  if (p <= 0 || p >= 1) return
  const beam = new Path2D()
  const tail = Math.max(0, p - 0.34)
  for (let i = 0; i <= 24; i++) {
    const q = flight(from, to, mix(tail, p, i / 24), h)
    beam.lineTo(q.x, q.y)
    if (i % 3 === 1)
      star(
        ctx,
        { x: q.x + unit * Math.sin(i * 6) * 0.12, y: q.y + unit * Math.cos(i * 2) * 0.12 },
        unit * 0.028,
        '#ffecad',
      )
  }
  const a = flight(from, to, tail, h),
    b = flight(from, to, p, h)
  const glow = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
  glow.addColorStop(0, '#ffc98000')
  glow.addColorStop(1, '#ffe2a5cf')
  line(ctx, beam, unit * 0.028, glow)
  star(ctx, from, unit * 0.13 * Math.sin(Math.PI * p), '#ffedb1')
}
function arc(o: Orbit, a: number, b: number, r = 1) {
  const path = new Path2D()
  path.ellipse(o.x, o.y, o.rx * r, o.ry * r, 0, o.phase + a + Math.PI / 2, o.phase + b + Math.PI / 2)
  return path
}

function arrow(ctx: Ink, o: Orbit, angle: number, lit: boolean) {
  const { x, y } = onRing(o, angle),
    t = angle + o.phase
  const size = o.card * 0.077
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.atan2(-o.ry * Math.sin(t), -o.rx * Math.cos(t)))
  ctx.beginPath()
  ctx.moveTo(size * 1.4, 0)
  ctx.lineTo(-size, -size * 0.77)
  ctx.lineTo(-size * 0.46, 0)
  ctx.lineTo(-size, size * 0.77)
  ctx.closePath()
  ctx.strokeStyle = lit ? '#8a4316' : '#125d60'
  ctx.lineWidth = size * 0.45
  ctx.stroke()
  ctx.fillStyle = lit ? '#fff9c9' : '#cbfff3'
  ctx.fill()
  ctx.restore()
}

// A continuous gold strip grows over consecutive slots. Its endpoints are in
// the gaps between cards, so there is one window, even on the curved edge.
function lightWindow(ctx: Ink, o: Orbit, head: number, end: number) {
  const u = o.card,
    pad = 0.19
  const area = arc(o, head, end, 1 + pad)
  area.ellipse(
    o.x,
    o.y,
    o.rx * (1 - pad),
    o.ry * (1 - pad),
    0,
    o.phase + end + Math.PI / 2,
    o.phase + head + Math.PI / 2,
    true,
  )
  area.closePath()
  ctx.fillStyle = '#ffc04a49'
  ctx.fill(area)
  line(ctx, area, u * 0.054, '#ffc15735')
  line(ctx, area, u * 0.017, '#ffda78')
  const rail = arc(o, head, end)
  line(ctx, rail, u * 0.092, '#ffb52a8c')
  line(ctx, rail, u * 0.034, '#ffde86')
  line(ctx, rail, u * 0.013, '#fffce1')
  for (const angle of [head, end]) {
    const a = onRing(o, angle, 1 - pad),
      b = onRing(o, angle, 1 + pad)
    const cap = new Path2D()
    cap.moveTo(a.x, a.y)
    cap.lineTo(b.x, b.y)
    line(ctx, cap, u * 0.043, '#ffdc73')
    star(ctx, onRing(o, angle), u * 0.115, '#fff6af')
    for (const p of [a, b]) star(ctx, p, u * 0.054, '#fff2ae')
  }
}

export function emanate(ctx: Ink, o: Orbit, time: number, base: number, spread: number, rise: number) {
  // A little light rises from the paper, stopping below the far side of the ring.
  ctx.save()
  ctx.globalAlpha *= rise
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(o.x + side * spread * 0.181, base - spread * 0.055)
    ctx.scale(spread * 0.325, (base - o.y) * 0.86)
    const well = ctx.createRadialGradient(0, 0.045, 0, 0, 0.045, 1)
    well.addColorStop(0, '#fff1b55c')
    well.addColorStop(0.28, '#92fffd20')
    well.addColorStop(1, '#80efec00')
    ctx.fillStyle = well
    ctx.fillRect(-1, -1, 2, 2.1)
    ctx.restore()
  }
  for (let i = 0; i < 48; i++) {
    const t = (time * 0.00039 + i * 0.12457) % 1
    const x = o.x + spread * (Math.sin(32 * i) * 0.31 + Math.sin(5 * t + i) * 0.04)
    const y = base - (base - o.y) * t * 0.93
    star(ctx, { x, y }, o.card * 0.024 * Math.sin(t * Math.PI), '#ffe8acbf')
  }
  ctx.restore()
}

export function lightRing(
  ctx: Ink,
  o: Orbit,
  time: number,
  visible: number,
  slots: number,
  lit: number,
  trace: number,
  capacity: number,
) {
  if (!visible) return
  const u = o.card,
    length = visible * turn
  const path = arc(o, 0, length)
  ctx.lineCap = 'round'
  line(ctx, path, u * 0.21, '#1af9da11')
  line(ctx, path, u * 0.1, '#35efda25')
  line(ctx, path, u * 0.041, '#32d9c9ca')
  line(ctx, path, Math.max(1, u * 0.012), '#d6fff8')
  for (const side of [1, -1]) {
    const wave = new Path2D()
    for (let i = 0; i <= 144; i++) {
      const a = (i * length) / 144
      const p = onRing(o, a, 1 + side * (0.091 + 0.032 * Math.sin(a * 5 - time * 0.003)))
      wave.lineTo(p.x, p.y)
    }
    line(ctx, wave, u * 0.009, '#88f8e6bb')
  }
  // One travelling light reads the complete loop before the gold window opens.
  const head = visible < 1 ? length : trace * o.step
  if (head >= 0 && head <= turn) {
    const tail = arc(o, Math.max(0, head - 0.73), head)
    line(ctx, tail, u * 0.132, '#5effe868')
    line(ctx, tail, u * 0.049, '#edfffe')
    star(ctx, onRing(o, head), u * 0.138, '#ffffff')
  }
  const start = -0.39 * o.step,
    end = start + lit * o.step * (1 - 0.22 / capacity)
  if (lit > 0) lightWindow(ctx, o, start, end)
  for (let i = 0; i < slots; i++) {
    const angle = (i + 0.5) * o.step
    if (angle < length && (!lit || Math.abs(angle - end) > 0.22)) arrow(ctx, o, angle, angle < end)
  }
  for (let i = 0; i < 96; i++) {
    const a = (i * 2.4 + time * 0.00023) % turn
    if (a > length) continue
    const pos = onRing(o, a, 1 + 0.19 * Math.sin(i * 7))
    pos.y += Math.sin(i * 4 + time * 0.001) * u * 0.18
    const bright = (Math.sin(time * 0.004 + i * 17) + 1) * 0.5
    star(ctx, pos, u * (i % 7 ? 0.017 : 0.041) * bright, a < end ? '#ffec9c' : '#abfff6')
  }
}

// L3 Turn 1 -> Turn 2 floating ring push: fixed 5-card ring, only the golden window arc glides.
export function lightRingPush(
  ctx: Ink,
  o: Orbit,
  time: number,
  slots: number,
  headSlot: number,
  windowSize: number,
  wrapGlow: number,
) {
  const u = o.card
  const path = arc(o, 0, turn)
  ctx.lineCap = 'round'
  line(ctx, path, u * 0.18, '#1af9da14')
  line(ctx, path, u * 0.085, '#35efda28')
  line(ctx, path, u * 0.036, '#32d9c9cc')
  line(ctx, path, Math.max(1, u * 0.012), '#d6fff8')
  const start = (headSlot - 0.37) * o.step
  const end = (headSlot + windowSize - 1 + 0.37) * o.step
  lightWindow(ctx, o, start, end)
  for (let i = 0; i < slots; i++) {
    const angle = (i + 0.5) * o.step
    const norm = ((angle - start) % turn + turn) % turn
    const span = end - start
    const inArc = norm <= span
    arrow(ctx, o, angle, inArc)
  }
  if (wrapGlow > 0.01) {
    // Highlight the 5 -> 1 seam along the ring during the 0.54s wrap pause.
    const seamStart = (slots - 1) * o.step
    const seamEnd = slots * o.step
    const seam = arc(o, seamStart, seamEnd)
    ctx.save()
    ctx.globalAlpha *= wrapGlow
    line(ctx, seam, u * 0.2, '#ffb63866')
    line(ctx, seam, u * 0.072, '#ffe89c')
    line(ctx, seam, u * 0.025, '#ffffff')
    const mid = onRing(o, (slots - 0.5) * o.step)
    star(ctx, mid, u * (0.14 + 0.05 * Math.sin(time * 0.012)), '#fff9cc')
    ctx.restore()
  }
}
