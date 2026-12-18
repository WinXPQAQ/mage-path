import { stamp } from './spellFace'
import type { CardView } from '../game/types'

// The circle is projected onto the floor. Its eight points echo the array seal on the card.
export function floorSigil() {
  const diamonds = Array.from(
    { length: 8 },
    (_, i) =>
      `<g transform="rotate(${i * 45} 100 100)"><path d="M100 0 105 11 100 22 95 11Z" fill="currentColor"/><path d="M100 26V32M92 26V29M108 26V29"/></g>`,
  ).join('')
  return `<svg class="cl-sigil" viewBox="0 0 200 200" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><g>
    <circle cx="100" cy="100" r="94"/><circle cx="100" cy="100" r="88" stroke-width="3.6" stroke-dasharray="2 3.4"/>
    <circle cx="100" cy="100" r="79"/><circle cx="100" cy="100" r="58"/>
    <path d="M100 21 179 100 100 179 21 100Z M44 44H156V156H44Z" opacity=".8"/>${diamonds}
    </g></svg>`
}

// Draw in stage coordinates, so the teacher's book and the destination stay aligned in both orientations.
export function mentorTrail(root: HTMLElement, target: HTMLElement, ms: number, mark?: CardView['tier']) {
  const from = root.querySelector('.cl-teacher i')!.getBoundingClientRect()
  const to = target.getBoundingClientRect(),
    stage = root.getBoundingClientRect()
  const x = from.x + from.width * 0.55 - stage.x,
    y = from.y + from.height * 0.55 - stage.y
  const tx = to.x + to.width * 0.5 - stage.x,
    ty = to.y + to.height * 0.5 - stage.y
  if (!from.width || !to.width) return
  const bend = Math.max(y * 0.7, ty * 0.2),
    cx = (x + tx) * 0.5
  const curve = `M${x} ${y} Q${cx} ${bend} ${tx} ${ty}`
  const space = document.createElement('div')
  space.className = 'cl-lesson-light'
  space.setAttribute('aria-hidden', 'true')
  space.innerHTML = `<svg viewBox="0 0 ${stage.width} ${stage.height}" preserveAspectRatio="none"><path d="${curve}" fill="none" stroke="#ffd785" stroke-width="2.5" stroke-linecap="round" pathLength="100" stroke-dasharray="17 100"/></svg>${mark ? stamp(mark) : '<i></i>'}`
  root.append(space)
  const token = space.lastElementChild as HTMLElement
  token.style.offsetPath = 'path("' + curve + '")'
  token.style.offsetRotate = '0deg'
  const path = space.querySelector('path')!
  path.animate(
    [
      { strokeDashoffset: 17, opacity: 0.1 },
      { opacity: 0.94, offset: 0.62 },
      { strokeDashoffset: -100, opacity: 0 },
    ],
    { duration: ms, easing: 'ease-in-out', fill: 'both' },
  )
  const anim = token.animate(
    [
      { offsetDistance: '0%', scale: 0.35, opacity: 0 },
      { opacity: 1, scale: mark ? 1.24 : 1, offset: 0.33 },
      { opacity: 1, scale: 1, offset: 0.75 },
      { offsetDistance: '100%', scale: 0.52, opacity: 0 },
    ],
    { duration: ms, easing: 'ease-in-out', fill: 'both' },
  )
  anim.finished.then(
    () => space.remove(),
    () => space.remove(),
  )
}
