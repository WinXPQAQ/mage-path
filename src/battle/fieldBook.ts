import type { BattleView, BookWindowView } from '../game/types'
import { esc, svgImg } from '../ui/cardViews'
import { face } from '../ui/trainingBook'
import { bookPortrait } from '../ui/bookEntrance'
import { grimoire } from '../ui/art/grimoire'
import { art, tip } from '../ui/spellFace'
import { arcRingSvg, arcT, hasTrueWrap, neighborPeekIndices } from '../ui/curvedHand'

function neighborButton(w: BookWindowView, index: number, side: 'prev' | 'next'): string {
  const s = w.slots[index]
  if (!s) return ''
  const arrow = side === 'prev' ? '‹' : '›'
  const label = `第 ${index + 1} 张 ${s.name}，点击查看完整法术环`
  return `<button type="button" class="fd-neighbor fd-nb-${side}" data-ref="${index}" aria-label="${esc(label)}" ${tip(`第 ${index + 1} 张 · ${s.name}｜点击打开法术环查看后续窗口`)}>
    <span class="fd-nb-art">${art(s.baseName)}</span>
    <span class="fd-nb-tag">${side === 'prev' ? `${arrow} ${index + 1}` : `${index + 1} ${arrow}`}</span>
  </button>`
}

// Keep the five numbered teaching slots until the book grows. Longer books
// keep only the current hand on the table, in real reading order, even at a wrap.
export function table(b: BattleView) {
  const w = b.bookWindow
  const fixed = w.totalCards <= 5 && !!b.bookPages
  const indices = fixed ? w.slots.map((s) => s.index) : w.currentIndices
  const wraps = hasTrueWrap(w)
  const longBook = !fixed
  const flatScroll = longBook && indices.length >= 6
  const curved = !flatScroll
  const showNeighbors = longBook && indices.length > 0 && indices.length <= 3
  const neighbors = showNeighbors ? neighborPeekIndices(w) : {}

  const litFlags: boolean[] = []
  const cells = indices
    .map((i, j) => {
      const s = w.slots[i],
        card = b.hand.find((c) => c.uid === s.uid) ?? b.bookPages?.[i]
      if (!card) return ''
      litFlags.push(Boolean(s.inCurrent))
      const start = i === w.currentIndices[0]
      const wrap = j > 0 && i === 0 && wraps
      const borrowedIn = Boolean(b.borrow?.active && b.borrow.inIndex === i)
      const borrowedOut = Boolean(b.borrow?.active && b.borrow.outIndex === i)
      const hint = s.dissolved
        ? '已消解'
        : s.sleeping
          ? '休眠'
          : s.frozen
            ? '冰骸冻结（首用 +1 费或升温解冻）'
            : s.anchored
              ? '已锚定'
              : borrowedIn
                ? '借一页临时换入本轮'
                : borrowedOut
                  ? '借一页本轮暂换出'
                  : s.inCurrent
                    ? '本回合'
                    : s.inNext
                      ? '下一窗'
                      : '窗外'
      const t = curved ? arcT(j, indices.length) : 0
      const wrapBridge =
        longBook && wrap
          ? `<span class="fd-wrap-seam" aria-label="书尾接书头" ${tip(`书尾接书头｜从第 ${indices[j - 1] + 1} 张绕回第 1 张`)}>↻</span>`
          : ''
      return `${wrapBridge}<div class="cl-leaf ${s.inCurrent ? 'lit' : ''} ${start ? 'start' : ''}${borrowedIn ? ' borrowed-in' : ''}${borrowedOut ? ' borrowed-out' : ''}${s.frozen ? ' frozen-leaf' : ''}" data-page="${i + 1}" style="--t:${t.toFixed(3)};--t2:${(t * t).toFixed(3)}" ${!s.inCurrent ? 'data-ref="' + i + '"' : ''}>
     <span class="cl-page-no" ${tip('第 ' + (i + 1) + ' 张｜' + hint)}>${wrap ? '↻ ' : ''}${i + 1}${s.anchored ? ' ⚓' : ''}${s.frozen ? ' ❄' : ''}${borrowedIn ? ' 借' : borrowedOut ? ' 换' : ''}</span>
     ${face(card, b, 10, s.inCurrent ? card.id : '', !s.inCurrent, false)}
    </div>`
    })
    .join('')

  if (!cells) return '<button data-fd="book">窗口暂无可用法术 · 查看后续窗口</button>'

  const startPos = Math.max(0, indices.indexOf(w.currentIndices[0]))
  const modeClass = [
    'fd-row',
    curved ? 'fd-curved' : 'fd-flat-scroll',
    longBook && indices.length <= 3 ? 'fd-long-compact' : '',
    longBook && (indices.length === 4 || indices.length === 5) ? 'fd-long-mid' : '',
    wraps ? 'fd-loop wraps' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const rowInner = `${cells}${
    curved
      ? arcRingSvg({
          wraps,
          drawBottomReturn: fixed,
          litFlags,
          startPos,
        })
      : ''
  }${
    !curved && fixed && wraps
      ? '<span class="fd-continue" ' + tip('书尾接书头｜金框两端属于同一窗。') + '>↻</span>'
      : ''
  }`

  if (showNeighbors && (neighbors.prev !== undefined || neighbors.next !== undefined)) {
    return `<div class="fd-nb-stage">
      ${neighbors.prev !== undefined ? neighborButton(w, neighbors.prev, 'prev') : '<span class="fd-nb-spacer" aria-hidden="true"></span>'}
      <div class="${modeClass}" data-total="${indices.length}">${rowInner}</div>
      ${neighbors.next !== undefined ? neighborButton(w, neighbors.next, 'next') : '<span class="fd-nb-spacer" aria-hidden="true"></span>'}
    </div>`
  }

  return `<div class="${modeClass}" data-total="${indices.length}">${rowInner}</div>`
}

export function bookButton(b: BattleView) {
  const w = b.bookWindow
  const hint = `法术书 · ${w.totalCards} 张｜每回合翻 ${w.windowWidth} 张，书尾接书头。战斗外可调序。`
  const preview = w.nextIndices
    .slice(0, 3)
    .map((i) => art(w.slots[i].baseName))
    .join('')
  return `<button class="fd-book" data-fd="book" aria-label="查看后续窗口" ${tip(hint)}>${bookPortrait()}<span>后续窗口</span><small>${preview}${w.nextIndices.length > 3 ? '+ ' + (w.nextIndices.length - 3) : ''}</small></button>`
}

// Round +1 comes exclusively from the committed plan. Beyond that, show one
// book traversal at the base step, ignoring any future spell/monster effects.
export function windows(w: BookWindowView): number[][] {
  const rows = [w.currentIndices]
  if (w.nextPointer < 0) return rows
  rows.push(w.nextIndices)
  const live = w.nextBookIndices ?? w.slots.filter((s) => !s.dissolved).map((s) => s.index)
  const head = live.indexOf(w.nextPointer)
  if (head < 0) return rows
  const step = Math.max(1, Math.min(w.windowWidth, live.length - 1))
  for (let k = 1; k * step < live.length; k++)
    rows.push(Array.from({ length: step }, (_, j) => live[(head + k * step + j) % live.length]))
  return rows
}
export function indexPage(b: BattleView) {
  const w = b.bookWindow
  const slot = (i: number, full = false) => {
    const s = w.slots[i]
    const page = b.bookPages?.[i]
    const state = s.dissolved
      ? '已消解'
      : s.sleeping
        ? '休眠'
        : s.frozen
          ? '已冻结'
          : s.anchored
            ? '锚定'
          : s.inCurrent
            ? '本回合'
            : s.inNext
              ? '下一窗'
              : ''
    return `<button data-ref="${i}" aria-pressed="false" aria-label="书序 ${i + 1}，${esc(s.name)} ${state}" class="${s.dissolved ? 'removed' : s.inCurrent ? 'current' : s.inNext ? 'next' : ''}" ${tip(i + 1 + ' · ' + s.name + '｜' + [s.tier, page ? page.baseCost + ' 费' : '', page?.effect, state].filter(Boolean).join(' · '))}><span>${art(s.baseName)}<small>${i + 1}</small></span>${full ? '<b>' + esc(s.name) + '</b>' : ''}</button>`
  }
  const rows = windows(w)
    .map(
      (row, k) =>
        `<div class="fd-window"><b>${k === 0 ? '本回合' : k === 1 ? '下一窗' : '第 ' + (b.round + k) + ' 回合 · 推算'}</b><div>${row.map((i, j) => (j && i === 0 ? '<i>↻</i>' : '') + slot(i)).join('') || '—'}</div></div>`,
    )
    .join('')
  return `<section class="fd-spread ${w.totalCards <= 6 ? 'slim' : ''}"><div class="folio-board">${svgImg('apprentice-index', () => grimoire(true), 'folio-paper')}</div>
 <div class="fd-index"><h3>法术书 <small>${w.totalCards} 张</small></h3><div class="fd-list">${w.slots.map((s) => slot(s.index, true)).join('')}</div></div>
 <div class="fd-plan"><h3>法术窗口 <small>每回合翻 ${w.windowWidth} 张</small></h3><div class="fd-list">${rows}</div></div>
 <output aria-live="polite">${w.nextPointer >= 0 ? '点选法术，查看它在哪一窗出现。' : '按当前排法，本战预计结束。'}</output></section>`
}
export function pointTo(root: HTMLElement, b: BattleView, i: number, from?: HTMLElement) {
  const w = b.bookWindow,
    s = w.slots[i]
  if (!s) return
  const rows = windows(w)
  const step = rows.findIndex((row) => row.includes(i))
  const when = s.dissolved
    ? '已消解'
    : step === 0
      ? '本回合'
      : step === 1
        ? '下一窗'
        : step > 1
          ? '预计第 ' + (b.round + step) + ' 回合'
          : w.nextPointer < 0
            ? '本战预计结束'
            : '暂不在窗口内'
  root
    .querySelectorAll<HTMLElement>('[data-ref]')
    .forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.ref) === i)))
  // Never scroll the pane the reader just touched.
  for (const pane of root.querySelectorAll<HTMLElement>('.fd-list')) {
    if (from && pane.contains(from)) continue
    const hit = pane.querySelector<HTMLElement>('[aria-pressed=true]')
    if (hit) {
      const r = hit.getBoundingClientRect(),
        p = pane.getBoundingClientRect()
      if (r.top < p.top || r.bottom > p.bottom) pane.scrollTop += r.top - p.top + (r.height - p.height) / 2
    }
  }
  root.querySelector('output')!.textContent =
    i + 1 + ' · ' + s.name + '　' + (w.nextPointer < 0 ? '本战预计结束' : when)
}
