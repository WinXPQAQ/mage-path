import { feedback, soundEnabled, stopAllSfx, toggleSound } from '../game/sound'
import { cssArt, academyArt } from './art/bitmapManifest'
import { isReducedMotion, setReducedMotion } from './prefs'
import './prologue.css'

function deskScene(host: HTMLElement, stamp = false, hold = false) {
  let d = document.createElement('div')
  d.id = 'desk'
  host.append(d)
  d.innerHTML = '<div class="glint"></div>'
  function add(cl: string, txt: string) {
    let x = document.createElement('div')
    x.className = cl
    x.innerHTML = txt
    d.append(x)
    return x
  }
  let sheet!: HTMLElement
  for (let i = 0; i < 5; i++) {
    sheet = add('sheet', '✧<h2>火焰箭原理研究</h2>第 ' + (33 + i) + ' 稿')
    let turn = [-9, 6, -4, 3, -2][i]
    sheet.style.rotate = turn + 'deg'
    if (!stamp)
      sheet.animate(
        [
          { translate: (i % 2 ? '-' : '') + '800px 500px', rotate: turn * 6 + 'deg' },
          { translate: '0 0', rotate: turn + 'deg' },
        ],
        { duration: 500, delay: 150 * i, easing: 'cubic-bezier(.18,.72,.26,1)', fill: 'both' },
      )
  }
  let lines = ''
  for (let i = 0; i < 8; i++) {
    let path = 'M5 ' + (15 + i * 23)
    for (let j = 0; j < 32; j++) path += ' q3 ' + -Math.random() * 20 + ' 6 -2 t4 1.8'
    lines += '<path d="' + path + '" stroke="#664428" stroke-width="1.6" fill="none"/>'
  }
  sheet.innerHTML +=
    '<svg width="334" height="202">' +
    lines +
    '</svg><svg width="124" height="124" fill="none" stroke="#8b6135" stroke-width="1.5"><circle cx="62" cy="62" r="58"/><circle cx="62" cy="62" r="53"/><path d="M62 8L108 90H16ZM62 116L108 34H16Z"/></svg>'
  if (!stamp) {
    const keys: Keyframe[] = []
    sheet.querySelectorAll('path').forEach((path, i) => {
      if (i >= 8) return
      path.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
        delay: 1100 + i * 240,
        duration: 200,
        fill: 'both',
      })
      for (let j = 0; j < 6; j++)
        keys.push({
          translate: 546 + j * 65 + 'px ' + (21 + i * 23 + (j % 2) * 6) + 'px',
          rotate: (j % 2 ? 3 : -3) + 'deg',
        })
    })
    let pen = add(
      'quill',
      '<svg width="174" height="248" viewBox="0 0 174 248"><path d="M5 241L31 175Q8 54 164 4Q145 85 105 113L121 109Q104 146 45 174L54 175L31 187Z" fill="#ebedeb" stroke="#a48250" stroke-width="2"/><path d="M5 241Q45 104 160 9Q127 125 35 183Z" fill="#a7b8cf"/><path d="M5 241Q45 104 160 9" fill="none" stroke="#c2903e" stroke-width="4"/></svg>',
    )
    pen.animate(keys, { delay: 1100, duration: 1920, fill: 'both' })
    pen.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 940, duration: 180, fill: 'both' })
  } else {
    let seal = add('seal', '实战必修'),
      block = add(
        '',
        '<svg width="300" height="320"><defs><linearGradient id="br"><stop stop-color="#7e4112"/><stop offset=".5" stop-color="#ffe298"/><stop offset="1" stop-color="#783910"/></linearGradient></defs><rect y="203" width="300" height="110" rx="13" fill="#561a22"/><rect y="188" width="300" height="104" rx="13" fill="url(#br)"/><path d="M50 208Q160 184 96 111C-10 -31 310 -31 204 111Q140 184 250 208Z" fill="#552554" stroke="url(#br)" stroke-width="12"/><text x="150" y="98" text-anchor="middle" fill="#ffdf89" font-size="66">✦</text></svg>',
      )
    block.style.cssText =
      'position:absolute;top:198px;left:571px;transform:rotate(-13deg);filter:drop-shadow(0 14px 14px #210e09aa)'
    if (hold) {
      seal.remove()
      block.animate(
        [{ translate: '470px -650px' }, { translate: '250px -230px', offset: 0.6 }, { translate: '230px -245px' }],
        { duration: 2100, fill: 'both' },
      )
      return d
    }
    block.animate(
      [
        { translate: '470px -650px' },
        { translate: '0 -72px', offset: 0.45 },
        { translate: '0 -90px', offset: 0.65 },
        { translate: '0 0', offset: 0.73 },
        { translate: '0 0', offset: 0.81 },
        { translate: '360px -700px' },
      ],
      { delay: 200, duration: 1270, fill: 'both' },
    )
    seal.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 1126, fill: 'both' })
    d.animate([{ translate: '0 9px' }, { translate: '0 -5px' }, { translate: '0 0' }], {
      duration: 160,
      delay: 1126,
    })
  }
  return d
}

const lines = [
  '传说，法师塔里住的都是传奇。',
  '我是个研究生。论文改到第三十七稿。',
  '导师说，今年毕业必须过实战考核。',
  '闯过三层位面，击败守关层主。',
  '「我连咒都没放过……能只交论文吗？」',
  '「我理解。」',
]
export function playPrologue(host: HTMLElement, done: () => void) {
  const root = document.createElement('div')
  root.className = 'prologue-root'
  root.style.setProperty('--desk', 'url(' + cssArt(academyArt.desk) + ')')
  root.innerHTML =
    '<div class="film-space"><div class="film-stage"></div></div><div role="status" class="film-caption"></div><nav><button data-pl="restart">重播</button><button data-pl="motion"></button><button data-pl="sound"></button><button data-pl="skip">跳过 ›</button></nav>'
  host.replaceChildren(root)
  const stage = root.querySelector<HTMLElement>('.film-stage')!,
    cap = root.querySelector<HTMLElement>('.film-caption')!
  const fit = () =>
    (stage.style.transform =
      'translate(-50%,-50%) scale(' + Math.min(host.clientWidth / 1440, host.clientHeight / 810) + ')')
  const observer = new ResizeObserver(fit)
  observer.observe(host)
  fit()
  let quiet = isReducedMotion(),
    dead = false
  let timers: number[] = []
  const later = (fn: () => void, t: number) => timers.push(window.setTimeout(fn, t))
  const clear = () => {
    timers.forEach(clearTimeout)
    timers = []
  }
  const finish = () => {
    if (!dead) {
      dead = true
      clear()
      stopAllSfx()
      done()
    }
  }
  let current = 0
  const scene = (i: number) => {
    current = i
    clear()
    if (i === 6) {
      finish()
      return
    }
    stage.replaceChildren()
    cap.innerText = lines[i]
    if (i === 1 || i === 3) feedback('page')
    const ms = [2600, 3500, 2100, 3600, 2800, 2450][i]
    if (i === 0 || i === 3) {
      const shot = document.createElement('div')
      shot.className = 'film-shot'
      shot.style.backgroundImage = 'url(' + academyArt.intro + ')'
      shot.style.backgroundPosition = i ? '100% 100%' : '0 0'
      stage.append(shot)
      if (!i && !quiet) shot.animate([{ scale: 1 }, { scale: 1.065 }], { duration: 1550, easing: 'ease-out', fill: 'forwards' })
      if (!quiet) {
        for (let j = 0; j < (i ? 3 : 24); j++) {
          const dot = document.createElement('i')
          shot.append(dot)
          dot.style.left = (i ? [17, 51, 87][j] : Math.random() * 96) + '%'
          dot.style.top = (i ? 51 : Math.random() * 54 + 40) + '%'
          dot.animate(
            i
              ? [
                  { scale: 1, opacity: 1 },
                  { scale: 10, opacity: 0 },
                ]
              : [{ opacity: 0 }, { opacity: 0.8 }, { opacity: 0, translate: '25px -180px' }],
            { duration: i ? 850 : 1020, delay: i ? j * 1300 : j * 22, fill: 'both' },
          )
        }
        if (i) {
          const path = document.createElement('i')
          shot.append(path)
          path.animate(
            [
              [17, 53],
              [29, 46],
              [42, 60],
              [51, 53],
              [61, 46],
              [74, 60],
              [87, 53],
            ].map(([x, y]) => ({ left: x + '%', top: y + '%' })),
            { duration: 2600, fill: 'both' },
          )
        }
      }
    } else {
      const desk = deskScene(stage, i === 2 || i === 5, i === 2)
      if (i === 4 || quiet)
        for (const anim of desk.getAnimations({ subtree: true })) {
          if (anim.effect?.getTiming().iterations === Infinity) anim.cancel()
          else anim.finish()
        }
      if (i === 4 && !quiet)
        desk
          .querySelector('.quill')
          ?.animate([{ rotate: '0deg' }, { rotate: '27deg' }, { rotate: '14deg' }], {
            duration: 700,
            fill: 'forwards',
          })
      if (i === 5) {
        later(() => {
          cap.innerText = '「我理解。不行。」'
          feedback('turn')
        }, 1126)
        if (!quiet)
          later(() => {
            const ring = document.createElement('div')
            ring.className = 'film-ring'
            stage.append(ring)
          }, 1850)
      }
    }
    later(() => scene(i + 1), ms)
  }
  const motion = root.querySelector<HTMLButtonElement>('[data-pl=motion]')!
  const label = () => (motion.innerText = quiet ? '恢复动态' : '减弱动态')
  motion.onclick = () => {
    quiet = !quiet
    setReducedMotion(quiet)
    label()
    scene(current)
  }
  const soundBtn = root.querySelector<HTMLButtonElement>('[data-pl=sound]')!
  const soundLabel = () => {
    const on = soundEnabled()
    soundBtn.innerText = on ? '音效：开' : '音效：关'
    soundBtn.setAttribute('aria-pressed', String(on))
  }
  soundBtn.onclick = () => {
    const on = toggleSound()
    soundLabel()
    if (on) feedback('page')
  }
  root.querySelector<HTMLButtonElement>('[data-pl=restart]')!.onclick = () => scene(0)
  root.querySelector<HTMLButtonElement>('[data-pl=skip]')!.onclick = finish
  label()
  soundLabel()
  scene(0)
  return () => {
    dead = true
    clear()
    stopAllSfx()
    observer.disconnect()
    root.remove()
  }
}
