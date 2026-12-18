// 锚定式教学对话气泡：按 TutorialGuideView.anchor 找到目标控件，在其四周选一个不重叠、不越界的方向停靠。
// 挂在 document.body 上，position: fixed，按视口坐标定位；pointer-events: none，不挡任何控件。
import type { TutorialAnchor, TutorialGuideView } from '../game/types'
import { esc } from './cardViews'
import './tutorialPopover.css'

type Side = 'top' | 'right' | 'bottom' | 'left'
interface Box {
  left: number
  top: number
  right: number
  bottom: number
}
export interface PopoverOptions {
  /** anchor 为 center 时的停靠点（视口比例），默认水平居中、偏上 */
  center?: { x: number; y: number }
  /** 尽量不盖住的区域（软约束，按重叠面积计罚） */
  avoid?: string
}

const GAP = 14
const MARGIN = 12
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']

const visible = (e: Element) => {
  const r = e.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
const first = (root: ParentNode, sel: string) => [...root.querySelectorAll(sel)].find(visible)
const box = (r: DOMRect | Box): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
const union = (a: Box, b: Box): Box => ({
  left: Math.min(a.left, b.left),
  top: Math.min(a.top, b.top),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
})
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function findAnchor(root: ParentNode, a: TutorialAnchor): Element | undefined {
  switch (a.kind) {
    case 'action': {
      const id = CSS.escape(a.actionId)
      return first(root, `[data-action="${id}"]`) ?? first(root, `[data-action^="${id}:"].tg-spot`) ?? first(root, `[data-action^="${id}:"]`)
    }
    case 'enemy':
      return first(root, `.bh-hit[data-action="target:${a.index}"]`) ?? root.querySelectorAll('.bh-plate')[a.index]
    case 'study-stats':
      return first(root, '.sb-stats')
    case 'study-ring':
      return first(root, '.sb-ring')
    case 'study-fusion':
      return first(root, '.sb-fuse')
    case 'top-vitals':
      return first(root, '.bh-stats')
  }
}

/** 目标热区：元素本身 + 挂在外侧的聚光标签（点击前进 / 点选目标 / 点此加点） */
function anchorBox(el: Element): Box {
  let b = box(el.getBoundingClientRect())
  for (const t of el.querySelectorAll('.tg-tag, .tg-aim, .tg-droptag')) if (visible(t)) b = union(b, box(t.getBoundingClientRect()))
  return b
}

export class TutorialPopover {
  readonly el: HTMLDivElement
  private guide?: TutorialGuideView
  private root: ParentNode = document
  private opts: PopoverOptions = {}
  private html = ''
  private side?: Side
  private raf = 0
  private last = ''

  constructor() {
    const el = document.createElement('div')
    el.className = 'tgp'
    el.setAttribute('role', 'note')
    el.setAttribute('aria-live', 'polite')
    el.hidden = true
    document.body.append(el)
    this.el = el
    addEventListener('resize', this.kick)
    document.addEventListener('scroll', this.kick, true)
  }

  /** 每次重绘后调用；guide 为空或未激活时隐藏 */
  update(guide: TutorialGuideView | undefined, root: ParentNode, opts: PopoverOptions = {}) {
    this.guide = guide?.active ? guide : undefined
    this.root = root
    this.opts = opts
    if (!this.guide) {
      this.el.hidden = true
      cancelAnimationFrame(this.raf)
      this.raf = 0
      return
    }
    const g = this.guide
    const tag = g.calloutTag ?? g.title
    const sub = g.lesson ? '<span class="tgp-track" aria-label="第 '+g.lesson+' 课">'+Array.from({length:10},(_,i)=>i<g.lesson!?'◆':'◇').join('')+'</span>' : g.subStep && g.subTotal ? `<span class="tgp-sub">${g.subStep}/${g.subTotal}</span>` : ''
    const html = `<i class="tgp-caret" aria-hidden="true"></i><header><span class="tgp-badge">${esc(g.badge)}</span>${sub}<b>${esc(tag)}</b></header>${
      g.calloutBody ? `<p class="tgp-body">${esc(g.calloutBody)}</p>` : ''
    }<p class="tgp-do">▸ ${esc(g.instruction)}</p>`
    if (html !== this.html) {
      this.html = html
      this.el.innerHTML = html
      this.el.dataset.kind = g.anchor.kind
      this.side = undefined
    }
    this.el.hidden = false
    this.place()
    if (!this.raf) this.loop()
  }

  hide() {
    this.update(undefined, this.root)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    removeEventListener('resize', this.kick)
    document.removeEventListener('scroll', this.kick, true)
    this.el.remove()
  }

  private kick = () => {
    if (this.guide) this.place()
  }

  /** 重绘、动画与滚动后持续微调：每帧量一次，位移不足 1px 不写样式 */
  private loop = () => {
    this.raf = requestAnimationFrame(() => {
      if (!this.guide) {
        this.raf = 0
        return
      }
      this.place()
      this.loop()
    })
  }

  private place() {
    const g = this.guide
    if (!g) return
    const vw = innerWidth,
      vh = innerHeight
    const w = this.el.offsetWidth,
      h = this.el.offsetHeight
    const target = g.anchor.kind === 'center' ? undefined : findAnchor(this.root, g.anchor)
    if (!target) {
      const c = this.opts.center ?? { x: 0.5, y: 0.2 }
      this.write(clamp(vw * c.x - w / 2, MARGIN, vw - w - MARGIN), clamp(vh * c.y, MARGIN, vh - h - MARGIN), undefined, 0, 'center')
      return
    }
    const a = anchorBox(target)
    const ax = (a.left + a.right) / 2,
      ay = (a.top + a.bottom) / 2
    const keepOut: Box = { left: a.left - GAP, top: a.top - GAP, right: a.right + GAP, bottom: a.bottom + GAP }
    const avoid = [...this.root.querySelectorAll(this.opts.avoid ? this.opts.avoid + ', .tg-spot' : '.tg-spot')]
      .filter((e) => e !== target && !target.contains(e) && !e.contains(target) && visible(e))
      .map((e) => box(e.getBoundingClientRect()))
    const prefer = ('prefer' in g.anchor && g.anchor.prefer) || undefined
    const order = prefer ? [prefer, ...SIDES.filter((s) => s !== prefer)] : SIDES
    let best: { x: number; y: number; side: Side; cost: number } | undefined
    for (const [rank, side] of order.entries()) {
      const xs =
        side === 'top' || side === 'bottom'
          ? [ax - w / 2, a.left, a.right - w]
          : [side === 'left' ? a.left - GAP - w : a.right + GAP]
      const ys =
        side === 'left' || side === 'right'
          ? [ay - h / 2, a.top, a.bottom - h]
          : [side === 'top' ? a.top - GAP - h : a.bottom + GAP]
      for (const [k, rx] of xs.entries())
        for (const [j, ry] of ys.entries()) {
          const x = clamp(rx, MARGIN, vw - w - MARGIN),
            y = clamp(ry, MARGIN, vh - h - MARGIN)
          const b: Box = { left: x, top: y, right: x + w, bottom: y + h }
          // 硬约束：与目标热区（含 14px 间距）零重叠；软约束：少盖其他聚光与指定区域，贴近首选方向
          const hit = overlap(b, keepOut)
          const soft = avoid.reduce((n, o) => n + overlap(b, o), 0)
          const cost = hit * 1000 + soft * 3 + rank * 900 + (k + j) * 120 + (side === this.side ? -600 : 0)
          if (!best || cost < best.cost) best = { x, y, side, cost }
        }
    }
    const { x, y, side } = best!
    this.side = side
    const caret = side === 'top' || side === 'bottom' ? clamp(ax - x, 18, w - 18) : clamp(ay - y, 16, h - 16)
    this.write(x, y, side, caret, side)
  }

  private write(x: number, y: number, side: Side | undefined, caret: number, tag: string) {
    const key = `${Math.round(x)},${Math.round(y)},${tag},${Math.round(caret)}`
    if (key === this.last) return
    this.last = key
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    this.el.dataset.side = side ?? 'center'
    this.el.style.setProperty('--caret', Math.round(caret) + 'px')
  }
}
