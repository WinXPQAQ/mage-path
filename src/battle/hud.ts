import { cleanFace, annotateFace, pageRibbon, exchange } from './lesson'
// 战斗 HUD：DOM 层，坐标为 1920 宽设计空间（逻辑像素 ÷ k）。
// 区块按字符串比对局部更新；手牌插槽按 uid 保留按钮元素，悬停与焦点不因重绘丢失。
import type { BattleView, BeatQueueEffect, BeatSnapshot, CardView, Choice, EnemyIntentView, GameView, QueueItemView, StatusBadgeView, TutorialGuideView } from '../game/types'
import { soundEnabled } from '../game/sound'
import { statIcon } from '../ui/art/assets'
import { intentArt, IRON_STYLE, manaOrbShell } from '../ui/art/cardFace'
import { keyword, keywordIcon, keywordsIn } from '../ui/art/keywords'
import { artImg, cardFaceHtml, elVars, esc, markKeywords, miniCard, styleVars, svgImg } from '../ui/cardViews'
import { cardFacts } from '../ui/cardFacts'
import { mountCardTips } from '../ui/tip'
import { TutorialPopover } from '../ui/tutorialPopover'
import { CARD_H, CARD_W, handSlots, intentRows, type BattleLayout } from './layout'

const img = svgImg
/** 状态徽标：关键词图标 + 文字，悬停给一句话解释 */
const badge = (x: StatusBadgeView, tag = 'span') => {
  const k = keyword(x.key)
  return `<${tag} class="bh-badge ${x.tone}" title="${esc(k ? k.name + '：' + k.desc : x.label)}">${k ? keywordIcon(k, 'kw-ic', true) : ''}${esc(x.label)}</${tag}>`
}
const ironVars = styleVars(IRON_STYLE)
const intentVars = (it: EnemyIntentView) => (it.element ? elVars(it.element) : ironVars)

export interface FoeBox {
  x: number
  top: number
  footY: number
  w: number
  h: number
}

export interface Progress {
  /** 已结算的我方队列序号 */
  doneQueue: Set<number>
  nowQueue?: number
  /** 已结算的敌方意图：`${敌人}:${意图}` */
  doneIntent: Set<string>
  nowIntent?: string
}

export interface HudState {
  playing: boolean
  fast: boolean
  snap?: BeatSnapshot
  progress?: Progress
  layout: BattleLayout
  foes: (FoeBox | undefined)[]
  handOut?: boolean
}

type Region = HTMLElement & { _html?: string }

export class BattleHud {
  readonly root: HTMLDivElement
  private regions = new Map<string, Region>()
  private slots = new Map<string, HTMLButtonElement>()
  private slotKey = ''
  private tips: ReturnType<typeof mountCardTips>
  private lastCost = new Map<string, number>()
  private menuOpen = false
  /** 「放弃本局」的二次确认只存在于本次打开的菜单里；关菜单、开播或任何其他操作都会解除 */
  private retreatArmed = false
  private detailFor = ''
  private view?: GameView
  private st?: HudState
  /** 教学引导：本帧高亮的动作 id；counter=第 4 站首回合（反制引导与预览期间突出有阶 / 【物理】意图对比） */
  private hl = new Set<string>()
  private counter = false
  private notes: HTMLDialogElement
  private pop = new TutorialPopover()

  constructor(parent: HTMLElement) {
    const root = document.createElement('div')
    root.id = 'battle-hud'
    root.setAttribute('role', 'region')
    root.setAttribute('aria-label', '战斗')
    parent.append(root)
    this.root = root
    this.tips=mountCardTips(root)
    for (const name of ['foes', 'queue', 'strip', 'guide', 'top', 'tip', 'toast', 'orb', 'hand', 'ctrl', 'menu', 'detail']) {
      const el = document.createElement('div') as Region
      el.className = 'bh-' + name
      root.append(el)
      this.regions.set(name, el)
    }
    this.notes = document.createElement('dialog')
    this.notes.className = 'bh-notes'
    root.append(this.notes)
    const hand = this.regions.get('hand')!
    hand.addEventListener('pointerover', (e) => this.hoverSlot(e.target as Element))
    hand.addEventListener('focusin', (e) => this.hoverSlot(e.target as Element))
    // 指针移到详情卡上的图标胶囊时不关闭详情，方便悬停看解释
    hand.addEventListener('pointerleave', (e) => {
      const to = (e as PointerEvent).relatedTarget as Element | null
      if (to && typeof to.closest === 'function' && to.closest('.bh-detailcard')) return
      this.hideDetail()
    })
    const detail = this.regions.get('detail')!
    detail.addEventListener('pointerleave', (e) => {
      const to = (e as PointerEvent).relatedTarget as Element | null
      if (to && typeof to.closest === 'function' && (to.closest('.bh-slot') || to.closest('.bh-detailcard'))) return
      this.hideDetail()
    })
    hand.addEventListener('focusout', (e) => {
      if (!hand.contains((e as FocusEvent).relatedTarget as Node)) this.hideDetail()
    })
  }

  dispose() {
    this.tips.dispose()
    this.pop.dispose()
    this.root.remove()
  }

  get menuShown() {
    return this.menuOpen
  }
  get armed() {
    return this.retreatArmed
  }
  toggleMenu(force?: boolean) {
    this.menuOpen = force ?? !this.menuOpen
    if (!this.menuOpen) this.retreatArmed = false
    if (this.view && this.st) this.render(this.view, this.st)
  }
  /** 第一次点「放弃本局」：只在界面上进入确认态 */
  armRetreat(on = true) {
    if (this.retreatArmed === on) return
    this.retreatArmed = on
    if (this.view && this.st) this.render(this.view, this.st)
  }
  openNotes() {
    if (!this.notes.open) this.notes.showModal()
  }
  closeNotes() {
    if (this.notes.open) this.notes.close()
  }

  private set(name: string, html: string) {
    const r = this.regions.get(name)!
    if (r._html === html) return
    r._html = html
    r.innerHTML = html
  }

  render(v: GameView, st: HudState) {
    this.view = v
    this.st = st
    const b = v.battle
    if (!b) return
    const L = st.layout
    this.root.style.width = L.dw + 'px'
    this.root.style.height = L.dh + 'px'
    this.root.style.transform = `scale(${L.k})`
    this.root.dataset.playing = String(st.playing)
    const lesson=v.academy?.lesson??0
    this.root.dataset.lesson=String(lesson)
    this.root.classList.toggle('field-open',!!b.field)
    this.root.classList.toggle('practice',lesson>0&&lesson<=5)
    this.set('guide',st.playing?'':exchange(b,lesson))
    this.root.classList.toggle('has-exchange',!!this.regions.get('guide')!.innerHTML)
    const g = v.tutorialGuide?.active ? v.tutorialGuide : undefined
    this.hl = new Set(g && !st.playing ? g.highlightActions : [])
    this.counter = !!g && g.stepId === 'battle:t3' && b.round === 1
    this.root.classList.toggle('tg', !!g)
    this.root.classList.toggle('tg-strict', !!g?.strict)
    this.set('top', this.topBar(v, b, st))
    // 浮带只承载教学 / 演练的操作提示；九域战的法则已在顶栏胶囊里
    const guided = b.encounterKind === 'tutorial' || b.encounterKind === 'sparring'
    // 教学讲解改由锚定气泡承载（挂在目标控件旁）；浮带只留给演练提示
    this.set('tip', st.playing || g ? '' : guided && b.tip ? `<p class="bh-ribbon" role="note">${esc(b.tip)}</p>` : '')
    this.set('toast', !st.playing && v.message ? `<p class="bh-msg" role="status">${esc(v.message)}</p>` : '')
    this.set('queue', this.queue(b, st))
    this.set('foes', this.foes(b, st))
    this.set('orb', this.orb(b, st))
    this.set('ctrl', st.playing ? '' : this.controls(b))
    this.set('menu', this.menu(b))
    this.renderHand(b, st)
    const notes = battleNotes(v, b)
    if ((this.notes as Region)._html !== notes) {
      ;(this.notes as Region)._html = notes
      this.notes.innerHTML = notes
    }
    if (st.playing) this.hideDetail()
    else if (this.detailFor) this.showDetail(this.detailFor)
    this.pop.update(st.playing || this.menuOpen ? undefined : g, this.root, {
      center: lesson>=6?{x:0.27,y:innerHeight>innerWidth?0.2:0.31}:{ x: 0.3, y: 0.15 },
      avoid: '.lesson-steps, .bh-intents, .bh-plate, .bh-hit, .bh-msg, .bh-btn1',
    })
  }

  // ---------- 顶栏 ----------
  private topBar(v: GameView, b: BattleView, st: HudState) {
    const s = st.snap
    const hp = s?.hp ?? v.hp
    const shield = s?.shield ?? b.shield
    const block = s?.block ?? b.block
    const temp = s?.temperature ?? b.temperature
    const pct = v.maxHp ? Math.max(0, Math.min(100, (hp / v.maxHp) * 100)) : 0
    const statuses = (s?.playerStatuses ?? b.playerStatuses).slice(0, 4)
    const realm = b.rulesElement
    const law = realm
      ? `<span class="bh-chip law" style="${elVars(realm)}" data-full="${esc(b.law)}" tabindex="0" aria-label="${esc(realm + '域法则：' + b.law)}"><b>${esc(realm)}域</b><i>·</i>${esc(lawName(b.law))}</span>`
      : ''
    const tempChip =
      temp || realm
        ? `<span class="bh-chip temp ${temp > 0 ? 'hot' : temp < 0 ? 'cold' : ''}" title="${esc('场温：' + keyword('场温')!.desc)}">${keywordIcon(keyword('场温')!, 'ic')}场温 <b>${temp > 0 ? '+' : ''}${temp}</b></span>`
        : ''
    return `<div class="bh-stats">
  <span class="bh-hp" title="生命">${img('heart', () => statIcon('heart'), 'ic')}<i class="bar"><i style="width:${pct}%"></i></i><b class="num">${hp}<small>/${v.maxHp}</small></b></span>
  <span class="bh-chip ward ${shield ? '' : 'zero'}" title="魔盾：先于生命吸收伤害">${img('ward', wardIcon, 'ic')}魔盾 <b>${shield}</b></span>
  <span class="bh-chip guard ${block ? '' : 'zero'}" title="格挡：本回合抵挡伤害">${img('armor', () => statIcon('armor'), 'ic')}格挡 <b>${block}</b></span>
  ${statuses.map((x) => badge(x)).join('')}
</div>
<div class="bh-mid">
  <span class="bh-round">第 <b>${b.round}</b> 回合</span>
  ${tempChip}${law}
  ${pageRibbon(b,v.academy?.lesson??0)}
</div>
<div class="bh-sys">
  ${v.academy&&v.academy.lesson<=5?'<button class="bh-sbtn" data-action="rehearse" data-tip="重练本课｜清空队列并回到本课第一回合" aria-label="重练本课">↻</button>':''}
  <button class="bh-sbtn" data-ui="inspect" aria-label="查阅战斗记录与法术详情">查阅</button>
  <button class="bh-sbtn ${st.fast ? 'on' : ''}" data-ui="speed" aria-label="切换演出速度" aria-pressed="${st.fast}">${st.fast ? '2×' : '1×'}</button>
  ${st.playing ? `<button class="bh-sbtn skip" data-ui="skip">跳过 ▸▸</button>` : ''}
  <button class="bh-sbtn menu ${this.menuOpen ? 'on' : ''}" data-ui="menu" aria-label="更多选项" aria-expanded="${this.menuOpen}">☰</button>
</div>`
  }

  // ---------- 我方队列（法师肩上） ----------
  private queue(b: BattleView, st: HudState) {
    const q = b.queue
    // 空队列时舞台保持干净：不放提示槽，操作引导在结算按钮与教学浮带
    if (!q.length) return ''
    const n = q.length
    const step = n <= 5 ? 124 : Math.max(58, 496 / (n - 1))
    const multi = b.enemies.filter((e) => !e.defeated).length > 1
    return q
      .map((it, i) => {
        const p = st.progress
        const state = p?.doneQueue.has(i) ? 'done' : p?.nowQueue === i ? 'now' : ''
        return this.allyChip(it, i, state, multi, `left:${70 + i * step}px;z-index:${state === 'now' ? 50 : 10 + i}`)
      })
      .join('')
  }

  private allyChip(it: QueueItemView, i: number, state: string, multi: boolean, style: string) {
    return miniCard({
      side: 'ally',
      seq: it.seq,
      name: it.baseName,
      tier: it.tier,
      vars: elVars(it.element),
      art: artImg(it.baseName, it.element, it.tier, it.shortEffect, 'pic'),
      text: it.shortEffect,
      cls: [state, it.quick ? 'quick' : ''].join(' '),
      style,
      title: `${it.seq}. ${it.name} · ${it.cost} 魔力 · ${it.shortEffect}${it.quick ? ' · 快速：抢在敌人下一动之前施放' : ''}${multi ? ' → ' + it.targetName : ''}`,
      to: multi ? it.targetName : undefined,
      data: `data-q="${i}"`,
    })
  }

  /** 敌方意图迷你牌；planning=true 时带预演状态（迎战光环、已越过暗沉、取消、推迟/冻结） */
  private foeCard(e: BattleView['enemies'][number], i: number, it: EnemyIntentView, j: number, state: string, planning: boolean, style = '') {
    const sealed = it.kind === 'heal' && e.statuses.some((s) => s.key === '禁疗')
    const delta = it.kind === 'heal' ? 0 : (it.forecastDelta ?? 0)
    const hits = it.effectiveHits > 1 && it.kind !== 'attack' ? `<small>×${it.effectiveHits}</small>` : ''
    const extra = sealed ? '<em class="d seal">封</em>' : delta ? `<em class="d ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</em>` : hits
    const ps = planning ? it.previewState : ''
    const frozen = planning && it.previewFrozen && ps !== 'passed'
    const clashTip =
      ps === 'next'
        ? ` data-tip-above data-tip="下一张牌将迎战此牌｜${esc(e.label)}「${esc(it.name)}」·${esc(it.shortEffect)}"`
        : ''
    const pill =
      ps === 'cancelled'
        ? { text: '✕ 取消', tone: 'cancel' }
        : ps === 'next'
          ? { text: '迎战', tone: 'next' }
          : frozen
            ? { text: '冻结', tone: 'ice' }
            : ps === 'delayed' || (planning && it.previewDelayed && ps === 'upcoming')
              ? { text: it.deferredToNextRound ? '移入下轮' : (it.previewNote ?? '推迟'), tone: 'delay' }
              : undefined
    return miniCard({
      side: 'foe',
      seq: j + 1,
      name: it.name,
      tier: it.tier,
      vars: intentVars(it),
      art: img('intent:' + it.kind + (it.element ?? ''), () => intentArt(it.kind, it.element), 'pic'),
      text: it.shortEffect,
      extra,
      cls: [state, `k-${it.kind}`, sealed ? 'sealed' : '', ps ? 'p-' + ps : '', frozen ? 'p-frozen' : '', planning && this.counter ? (it.tier === '物理' ? 'tg-iron' : 'tg-arcane') : ''].join(' '),
      style,
      title: `${e.label} · ${j + 1}. ${it.text}${sealed ? ' · 已被禁疗封住' : ''}${it.traitTag ? ' · ' + it.traitTag : ''}${it.tier === '物理' ? ' · 物理 · 不可反制' : ' · ' + it.tier + '阶 · 可反制'}${planning && it.previewNote ? ' · ' + it.previewNote : ''}`,
      pill,
      pillTip: clashTip,
      data: `data-e="${i}" data-j="${j}"` + (planning && this.counter && it.tier !== '物理' ? ` data-tg="${esc(it.tier)}阶 · 可反制"` : ''),
    })
  }

  // ---------- 敌人：意图小卡、铭牌、命中区 ----------
  private foes(b: BattleView, st: HudState) {
    const L = st.layout
    const living = b.enemies.filter((e) => !e.defeated).length
    const multi = living > 1
    const isDead = (i: number) => {
      const snap = st.snap?.enemies[i]
      return (snap?.hp ?? b.enemies[i].hp) <= 0 || (!snap && b.enemies[i].defeated)
    }
    const rows = intentRows(
      b.enemies.map((e, i) => {
        const box = st.foes[i]
        return box && !isDead(i) && e.intents.length
          ? { x: box.x / L.k, top: box.top / L.k, w: box.w / L.k, n: e.intents.length, scale: multi ? 0.86 : 1 }
          : undefined
      }),
      L.dw,
    )
    return b.enemies
      .map((e, i) => {
        const box = st.foes[i]
        if (!box) return ''
        const snap = st.snap?.enemies[i]
        const hp = snap?.hp ?? e.hp
        const dead = isDead(i)
        const x = box.x / L.k
        const foot = box.footY / L.k
        const w = box.w / L.k
        const h = box.h / L.k
        const scale = multi ? 0.86 : 1
        const row = rows[i]
        const intents = dead || !row
          ? ''
          : `<div class="bh-intents${row.side ? ' side' : ''}" style="left:${row.x}px;top:${row.bottom}px;--s:${scale}">${e.intents
              .map((it, j) => {
                const key = i + ':' + j
                const p = st.progress
                const state = p?.doneIntent.has(key) ? 'done' : p?.nowIntent === key ? 'now' : ''
                return this.foeCard(e, i, it, j, state, !st.playing)
              })
              .join('')}</div>`
        const block = snap?.block ?? e.block
        const statuses = snap?.statuses ?? e.statuses
        const fc = !st.playing && b.queue.length ? b.forecastData.enemies[i] : undefined
        const pct = Math.max(0, Math.min(100, (hp / e.maxHp) * 100))
        const fpct = fc ? Math.max(0, Math.min(100, (fc.hp / e.maxHp) * 100)) : pct
        const aim = !dead && !e.disabled && this.hl.has(e.id)
        const plate = `<div class="bh-plate ${multi ? 'multi' : ''} ${e.selected && multi ? 'sel' : ''} ${dead ? 'dead' : ''}${aim ? ' tg-spot' : ''}" style="left:${x}px;top:${foot + 8}px">
  <b class="nm">${esc(e.label)}${e.selected && multi ? '<i class="aim">◎ 目标</i>' : ''}</b>
  <span class="hpbar"><i class="fc" style="width:${pct}%"></i><i class="cur" style="width:${fpct}%"></i></span>
  <span class="nums"><span class="hpn"><b>${hp}</b>/${e.maxHp}${fc && fc.hp !== hp ? `<em>→ ${fc.defeated ? '击败' : fc.hp}</em>` : ''}</span>${statuses.length ? `<span class="sts">${statuses.map((s) => badge(s, 'i')).join('')}</span>` : ''}${block ? `<span class="blk">${img('armor', () => statIcon('armor'), 'ic')}${block}</span>` : ''}</span>
</div>`
        const hit = dead
          ? ''
          : `<button data-actor="${esc(e.label)}" class="bh-hit ${e.selected && multi ? 'sel' : ''}${aim ? ' tg-spot' : ''}" data-action="${esc(e.id)}" style="left:${x - w * 0.45}px;top:${foot - h}px;width:${w * 0.9}px;height:${h}px" aria-label="${esc(`选为目标：${e.label} 生命 ${hp}/${e.maxHp}${block ? ' 格挡 ' + block : ''}。意图：${e.intent.join('，')}`)}" aria-pressed="${e.selected}" ${e.disabled ? `aria-disabled="true" title="${esc(e.disabled)}"` : ''}>${aim ? '<i class="tg-aim" aria-hidden="true">◎ 点选目标</i>' : ''}</button>`
        return intents + plate + hit
      })
      .join('')
  }

  // ---------- 魔力球 ----------
  private orb(b: BattleView, st: HudState) {
    const mana = st.playing ? (st.snap?.mana ?? b.mana) : b.mana
    const pct = b.maxMana ? Math.max(0, Math.min(100, (mana / b.maxMana) * 100)) : 0
    return `<div class="bh-orbwrap" title="魔力：排入法术时扣除，下回合重置" role="img" aria-label="魔力 ${mana}/${b.maxMana}">
  <span class="liquid"><i style="height:${pct}%"></i></span>
  ${img('orbshell', manaOrbShell, 'shell')}
  <b class="num">${mana}<small>/${b.maxMana}</small></b>
  <span class="lbl">魔力</span>
</div>`
  }

  // ---------- 右下操作 ----------
  private controls(b: BattleView) {
    const a = b.actions
    const fd = b.forecastData
    const fc = fd.victory ? '预计胜利' : fd.defeat ? '预计倒下' : `预计 ${fd.hp}/${fd.maxHp} 血 · ${fd.shield} 盾`
    const btn = (c: Choice, cls: string, label = c.label) =>
      `<button class="${cls}${!c.disabled && this.hl.has(c.id) ? ' tg-spot' : ''}" data-action="${esc(c.id)}" ${c.disabled ? `aria-disabled="true" title="${esc(c.disabled)}"` : `title="${esc(c.detail ?? '')}"`}>${label}</button>`
    const tactical = a.tactical.filter((c) => c.id !== 'rehearse')
    return `${tactical.length ? `<div class="bh-tac" role="group" aria-label="战术选项">${tactical.map((c) => btn(c, 'bh-tbtn' + (c.label.startsWith('✓') ? ' on' : ''))).join('')}</div>` : ''}
<div class="bh-sec">${a.secondary.map((c) => btn(c, 'bh-btn2', c.id === 'undo' ? '↶ 撤回' : c.id === 'clear' ? '✕ 清空' : esc(c.label))).join('')}</div>
${btn(a.primary, 'bh-btn1', `<b>${esc(a.primary.label)}</b><small>${b.queue.length ? b.queue.length + ' 张 · ' : '空队列 · '}${esc(fc)}</small>`)}`
  }

  private menu(b: BattleView) {
    if (!this.menuOpen) return ''
    const a = b.actions
    const rehearse = a.tactical.find((c) => c.id === 'rehearse')
    const d = a.danger
    const armed = this.retreatArmed && !d.isSparring
    return `<div class="bh-pop" role="menu">
  <button class="bh-mitem" role="menuitem" data-ui="sound" aria-pressed="${soundEnabled()}">音效：${soundEnabled() ? '开' : '关'}<small>${soundEnabled() ? '点击静音并停止当前音效' : '点击开启战斗与界面音效'}</small></button>
  ${rehearse ? `<button class="bh-mitem" role="menuitem" data-action="rehearse"${dis(rehearse)}>↺ 重新演练<small>${esc(rehearse.detail ?? '')}</small></button>` : ''}
  <button class="bh-mitem danger ${armed ? 'confirm' : ''}" role="menuitem" data-action="${esc(d.id)}"${dis(d)}>${d.isSparring ? esc(d.label) : armed ? '确认放弃' : '放弃本局'}<small>${d.isSparring ? '保留出发前的生命与地图位置' : armed ? '再次点击将立即结束本局' : '需要二次确认'}</small></button>
  <button class="bh-mitem" role="menuitem" data-ui="menu">返回战斗</button>
</div>`
  }

  // ---------- 手牌 ----------
  private renderHand(b: BattleView, st: HudState) {
    const host = this.regions.get('hand')!
    host.classList.toggle('out', !!st.handOut)
    host.classList.toggle('locked', st.playing)
    host.classList.toggle('tg-strict', this.root.classList.contains('tg-strict'))
    const L = st.layout
    const key = b.round + '|' + b.hand.map((c) => c.uid).join(',') + '|' + L.dw.toFixed(0) + 'x' + L.dh.toFixed(0)
    const slots = handSlots(b.hand.length, L.dw, L.dh)
    if (key !== this.slotKey) {
      const fresh = this.slotKey.split('|')[0] !== String(b.round)
      this.slotKey = key
      host.innerHTML = ''
      this.slots.clear()
      b.hand.forEach((c, i) => {
        const s = slots[i]
        const el = document.createElement('button')
        el.className = 'bh-slot' + (fresh ? ' enter' : '')
        el.style.left = s.x - CARD_W / 2 + 'px'
        el.style.top = s.y + 'px'
        el.style.setProperty('--rot', s.rot.toFixed(2) + 'deg')
        el.style.setProperty('--i', String(i))
        el.style.zIndex = String(10 + i)
        el.dataset.uid = c.uid
        host.append(el)
        this.slots.set(c.uid, el)
      })
    }
    for (const c of b.hand) {
      const el = this.slots.get(c.uid)!
      el.dataset.action = c.id
      const why = c.disabled ?? ''
      if (why) el.setAttribute('aria-disabled', 'true')
      else el.removeAttribute('aria-disabled')
      el.classList.toggle('tg-spot', !why && this.hl.has(c.id))
      el.setAttribute('aria-label', `${c.name}，${c.tier}·${c.element}，耗 ${c.cost} 魔力：${c.shortEffect}${why ? '。不可用：' + why : ''}`)
      const prev = this.lastCost.get(c.uid)
      const bumped = prev !== undefined && c.cost > prev
      this.lastCost.set(c.uid, c.cost)
      const html = cleanFace(c,this.view?.academy?.lesson??0,b)
      if ((el as Region)._html !== html) {
        ;(el as Region)._html = html
        el.innerHTML = html
      }
      annotateFace(el,c,b)
      if (bumped) {
        const cost = el.querySelector('.cost')
        cost?.classList.remove('bump')
        void (cost as HTMLElement | null)?.offsetWidth
        cost?.classList.add('bump')
      }
    }
  }



  private hoverSlot(t: Element) {
    const slot = t.closest<HTMLButtonElement>('.bh-slot')
    if (!slot || !slot.dataset.uid) return
    if (this.st?.playing || this.view?.academy || !matchMedia('(hover:hover)').matches || t.closest('[data-tip]')!==slot) {this.hideDetail();return}
    this.showDetail(slot.dataset.uid)
  }

  private showDetail(uid: string) {
    const b = this.view?.battle
    const st = this.st
    const slot = this.slots.get(uid)
    const c = b?.hand.find((x) => x.uid === uid)
    const box = this.regions.get('detail')!
    if (!b || !st || !slot || !c) return this.hideDetail()
    const was = this.detailFor
    this.detailFor = uid
    const i = b.hand.indexOf(c)
    const s = handSlots(b.hand.length, st.layout.dw, st.layout.dh)[i]
    // 复杂牌读正文：详情卡放宽，避免折成细长条
    const W = c.effectMode === 'text' ? 480 : 400
    const left = Math.max(20, Math.min(st.layout.dw - W - 20, s.x - W / 2))
    // 战斗中只讲本回合要用的：图标化的费用 / 页数 / 效果胶囊；构成与作为材料严格隐藏
    const f = cardFacts(c, 'battle', true)
    const html = `<div class="bh-detailcard" style="left:${left}px;bottom:${st.layout.dh - s.y + 26}px;width:${W}px;${elVars(c.element)}">
  <header class="cf-headline">${f.head}</header>
  ${f.res}${f.main}
  ${kwLine(c)}
  ${c.castCount ? `<p class="sub">本回合已排 ${c.castCount} 次${c.cost !== c.baseCost ? ` · 基础 ${c.baseCost} 魔力` : ''}</p>` : ''}
  ${c.disabled ? `<p class="why">不可用：${esc(c.disabled)}</p>` : ''}
</div>`
    if ((box as Region)._html !== html) {
      ;(box as Region)._html = html
      box.innerHTML = html
    }
  }

  private hideDetail() {
    this.detailFor = ''
    const box = this.regions.get('detail')!
    ;(box as Region)._html = ''
    box.innerHTML = ''
  }

  // ---------- 交错结算轨 ----------
  private strip: { key: string; el: HTMLElement }[] = []
  private stripActual: string[] = []
  private stripGeom = { x0: 0, step: 0, top: 104, s: 0.86 }

  /**
   * 结算前把双方迷你牌按交错顺位排到画面上方。
   * 会被推迟、冻结后挪位的牌先放在原本的顺位，事件发生时再飞到真实位置；
   * 被取消、冰封的牌留在原位等事件打上标记。返回合列动画结束的 Promise。
   */
  buildStrip(b: BattleView, speed: number, instant: boolean): Promise<void> {
    const host = this.regions.get('strip')!
    host.innerHTML = ''
    this.strip = []
    const E = b.enemies.length
    const qKey = (q: number) => 'q:' + q
    const eKey = (e: number, j: number) => 'e:' + e + ':' + j
    const actual: { key: string; t: number }[] = []
    const seen = new Set<string>()
    b.interleaveOrder.forEach((x, t) => {
      const key =
        x.side === 'player' && x.queueIndex !== undefined
          ? qKey(x.queueIndex)
          : x.side === 'enemy' && x.sourceIndex !== undefined && x.intentIndex !== undefined
            ? eKey(x.sourceIndex, x.intentIndex)
            : ''
      if (key && !seen.has(key)) {
        seen.add(key)
        actual.push({ key, t })
      }
    })
    const candidates = new Set<string>([
      ...b.queue.map((_, i) => qKey(i)),
      ...b.enemies.flatMap((e, i) => (e.defeated ? [] : e.intents.map((_, j) => eKey(i, j)))),
    ])
    const moved = new Set<string>()
    const swaps: [string, string][] = []
    b.timeline.forEach((beat, t) => {
      for (const fx of beat.queueEffects ?? []) {
        if (fx.kind === 'delay' && fx.intentIndex !== undefined) moved.add(eKey(fx.enemyIndex, fx.intentIndex))
        if (fx.kind === 'freeze') for (const a of actual) if (a.t > t && a.key.startsWith('e:' + fx.enemyIndex + ':')) moved.add(a.key)
        if (fx.kind === 'swap' && fx.intentIndex !== undefined && fx.intentIndexB !== undefined)
          swaps.push([eKey(fx.enemyIndex, fx.intentIndex), eKey(fx.enemyIndex, fx.intentIndexB)])
      }
    })
    this.stripActual = actual.map((a) => a.key).filter((k) => candidates.has(k))
    const order = this.stripActual.filter((k) => !moved.has(k))
    // 原本顺位：第 c 列先我方第 c 张，再按敌人顺序各自的第 c 个意图
    const rank = (k: string) => {
      const p = k.split(':').map(Number)
      return k.startsWith('q:') ? p[1] * (E + 1) : p[2] * (E + 1) + 1 + p[1]
    }
    const extras = [...candidates].filter((k) => !order.includes(k)).sort((a, c) => rank(a) - rank(c))
    for (const k of extras) {
      const at = order.findIndex((o) => rank(o) > rank(k))
      if (at < 0) order.push(k)
      else order.splice(at, 0, k)
    }
    for (const [a, c] of swaps) {
      const i = order.indexOf(a)
      const j = order.indexOf(c)
      if (i >= 0 && j >= 0) [order[i], order[j]] = [order[j], order[i]]
    }
    if (!order.length) return Promise.resolve()

    const L = this.st!.layout
    const n = order.length
    const sc = n > 9 ? 0.78 : 0.86
    const w = 116 * sc
    const step = Math.min(w + 22, (L.dw - 200 - w) / Math.max(1, n - 1))
    this.stripGeom = { x0: L.dw / 2 - (step * (n - 1) + w) / 2, step, top: 100, s: sc }
    host.style.setProperty('--dur', Math.round(420 / speed) + 'ms')
    host.style.setProperty('--ss', String(sc))
    const multi = b.enemies.filter((e) => !e.defeated).length > 1
    const sources = new Map<string, DOMRect>()
    for (const k of order) {
      const p = k.split(':')
      const src = k.startsWith('q:')
        ? this.root.querySelector(`.bh-queue .bh-mini[data-q="${p[1]}"]`)
        : this.root.querySelector(`.bh-foes .bh-mini[data-e="${p[1]}"][data-j="${p[2]}"]`)
      if (src) sources.set(k, src.getBoundingClientRect())
      const el = document.createElement('div')
      el.className = 'bh-sslot'
      el.innerHTML = k.startsWith('q:')
        ? this.allyChip(b.queue[+p[1]], +p[1], '', multi, '')
        : this.foeCard(b.enemies[+p[1]], +p[1], b.enemies[+p[1]].intents[+p[2]], +p[2], '', false)
      host.append(el)
      this.strip.push({ key: k, el })
    }
    this.layoutStrip()
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve()
    const scale = this.root.getBoundingClientRect().width / L.dw
    const dur = 440 / speed
    const gap = 40 / speed
    let total = 0
    this.strip.forEach(({ key, el }, i) => {
      const from = sources.get(key)
      const to = el.getBoundingClientRect()
      if (!from || !to.width) return
      const dx = (from.left - to.left) / scale
      const dy = (from.top - to.top) / scale
      const k = from.width / to.width
      el.animate(
        [
          { transform: `translate(${dx}px,${dy}px) scale(${k})`, opacity: 0.9, offset: 0 },
          { transform: 'translate(0,0) scale(0.94)', opacity: 1, offset: 0.82 },
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
        ],
        { duration: dur, delay: i * gap, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' },
      )
      total = Math.max(total, i * gap + dur)
    })
    return new Promise((res) => setTimeout(res, total))
  }

  private layoutStrip() {
    const g = this.stripGeom
    this.strip.forEach(({ el }, i) => {
      el.style.left = g.x0 + i * g.step + 'px'
      el.style.top = g.top + 'px'
      el.style.zIndex = String(10 + i)
      const sq = el.querySelector('.sq')
      if (sq) sq.textContent = String(i + 1)
    })
  }

  private stripCard(key: string) {
    return this.strip.find((x) => x.key === key)?.el.querySelector<HTMLElement>('.bh-mini') ?? undefined
  }

  /** 结算轨上的当前拍与已结拍 */
  stripMark(key: string | undefined, state: 'now' | 'done') {
    if (!key) return
    const m = this.stripCard(key)
    if (!m) return
    if (state === 'now') {
      for (const x of this.strip) x.el.querySelector('.bh-mini')?.classList.remove('now')
      if (m.classList.contains('iced')) {
        m.classList.remove('iced')
        m.classList.add('thaw')
      }
    } else m.classList.remove('now', 'thaw')
    m.classList.add(state)
    const slot = m.parentElement!
    slot.style.zIndex = state === 'now' ? '60' : String(10 + this.strip.findIndex((x) => x.key === key))
  }

  private setPill(m: HTMLElement, text: string, tone: string) {
    let p = m.querySelector<HTMLElement>('.pill')
    if (!p) {
      p = document.createElement('i')
      m.append(p)
    }
    p.className = 'pill ' + tone
    p.textContent = text
  }

  private moveInStrip(key: string, toEnd: boolean) {
    const i = this.strip.findIndex((x) => x.key === key)
    if (i < 0) return
    const [item] = this.strip.splice(i, 1)
    let at = this.strip.length
    if (!toEnd) {
      const pos = this.stripActual.indexOf(key)
      const next = pos < 0 ? undefined : this.stripActual.slice(pos + 1).find((k) => this.strip.some((x) => x.key === k))
      if (next) at = this.strip.findIndex((x) => x.key === next)
    }
    this.strip.splice(at, 0, item)
    this.layoutStrip()
  }

  /** 队列异动：推迟后飞、冻结冰壳、反制击碎、短路熄灭、换序。返回是否有可见变化 */
  stripEffects(effects: BeatQueueEffect[] | undefined): boolean {
    if (!effects?.length || !this.strip.length) return false
    let any = false
    for (const fx of effects) {
      const prefix = 'e:' + fx.enemyIndex + ':'
      const key = fx.intentIndex !== undefined ? prefix + fx.intentIndex : undefined
      const m = key ? this.stripCard(key) : undefined
      const rest = this.strip.map((x) => x.el.querySelector<HTMLElement>('.bh-mini')!).filter((c, i) => this.strip[i].key.startsWith(prefix) && !c.classList.contains('done'))
      if (fx.kind === 'delay' || fx.kind === 'defer') {
        if (!m || !key) continue
        m.classList.add(fx.element === '冰' ? 'jolt-ice' : 'jolt')
        this.setPill(m, fx.kind === 'defer' ? '移入下轮' : '推迟', 'delay')
        if (fx.kind === 'defer') m.classList.add('deferred')
        setTimeout(() => this.moveInStrip(key, fx.kind === 'defer'), 180)
        any = true
      } else if (fx.kind === 'freeze' || fx.kind === 'ice_seal') {
        const targets = m ? [m] : rest
        for (const c of targets) {
          c.classList.add('iced')
          this.setPill(c, fx.kind === 'ice_seal' ? '冰封' : '冻结', 'ice')
        }
        if (fx.kind === 'freeze')
          for (const k of this.stripActual) if (k.startsWith(prefix) && this.stripCard(k) && !this.stripCard(k)!.classList.contains('done')) setTimeout(() => this.moveInStrip(k, false), 260)
        any = targets.length > 0 || any
      } else if (fx.kind === 'cancel' || fx.kind === 'short_circuit') {
        if (!m) continue
        m.classList.add(fx.kind === 'cancel' ? 'broken' : 'shorted')
        this.setPill(m, fx.kind === 'cancel' ? '反制' : '短路', 'cancel')
        any = true
      } else if (fx.kind === 'swap' && fx.intentIndexB !== undefined && key) {
        const k2 = prefix + fx.intentIndexB
        const i = this.strip.findIndex((x) => x.key === key)
        const j = this.strip.findIndex((x) => x.key === k2)
        if (i < 0 || j < 0) continue
        ;[this.strip[i], this.strip[j]] = [this.strip[j], this.strip[i]]
        this.layoutStrip()
        for (const c of [this.stripCard(key), this.stripCard(k2)]) if (c) this.setPill(c, '换序', 'delay')
        any = true
      }
    }
    return any
  }

  clearStrip() {
    const host = this.regions.get('strip')!
    const old = [...host.children] as HTMLElement[]
    this.strip = []
    if (!old.length) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (host.innerHTML = '')
    for (const el of old) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' })
    setTimeout(() => old.forEach((el) => el.remove()), 250)
  }

  // ---------- 演出辅助 ----------
  /** 入队反馈：牌影从插槽飞向新的队列小卡 */
  flyToQueue(uid: string) {
    const slot = this.slots.get(uid)
    const chips = this.regions.get('queue')!.querySelectorAll<HTMLElement>('.bh-mini.ally')
    const chip = chips[chips.length - 1]
    const card = slot?.querySelector<HTMLElement>('.bh-card')
    if (!slot || !chip || !card || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const k = this.st?.layout.k ?? 1
    const rootRect = this.root.getBoundingClientRect()
    const scale = rootRect.width / (this.st?.layout.dw ?? 1920)
    const a = card.getBoundingClientRect()
    const z = chip.getBoundingClientRect()
    const ghost = card.cloneNode(true) as HTMLElement
    ghost.classList.add('bh-ghost')
    ghost.style.left = (a.left - rootRect.left) / scale + 'px'
    ghost.style.top = (a.top - rootRect.top) / scale + 'px'
    this.root.append(ghost)
    const dx = (z.left + z.width / 2 - (a.left + a.width / 2)) / scale
    const dy = (z.top + z.height / 2 - (a.top + a.height / 2)) / scale
    const sc = z.width / a.width
    chip.style.opacity = '0'
    const anim = ghost.animate(
      [
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 80}px) scale(${(1 + sc) / 2}) rotate(-6deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(0deg)`, opacity: 0.2 },
      ],
      { duration: 380, easing: 'cubic-bezier(.3,.7,.3,1)' },
    )
    void k
    anim.onfinish = () => {
      ghost.remove()
      chip.style.opacity = ''
      chip.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' })
    }
  }

}

function shortNoteText(text: string, maxLen = 28): string {
  const clean = text.replace(/句柄「([^」]+)」/g, '批注「$1」').replace(/句柄/g, '批注').trim()
  return clean.length > maxLen ? clean.slice(0, maxLen - 1) + '…' : clean
}

export function battleNotes(v: GameView, b: BattleView) {
  const tl = b.timeline.filter((t) => !t.turnStart && !t.holeId)
  const foesHtml = b.enemies
    .filter((e) => !e.defeated && (e.plaque || e.reaction))
    .map(
      (e) =>
        `<p><b>${esc(e.label)}</b>${e.plaque ? ' · <em>' + esc(e.plaque) + '</em>' : ''}<br>${esc(shortNoteText(e.reaction ?? '', 96))}</p>`,
    )
    .join('')
  const beatLine = (t: BattleView['timeline'][number], i: number) => {
    const dmg =
      t.side === 'enemy' && t.actualValue != null && t.actionKind === 'attack'
        ? ` · 实时 ${t.actualValue}${(t.actualHits ?? 1) > 1 ? '×' + t.actualHits : ''} 伤`
        : ''
    return `<p><b>${i + 1}. ${esc(t.actor)} · ${esc(t.name)}</b>${t.target ? ' → ' + esc(t.target) : ''}${dmg}<br>${esc(shortNoteText(t.detail, 36))}</p>`
  }
  return `<header><h2>战斗手记</h2><button class="bh-sbtn" data-ui="close-notes">返回战斗</button></header>
<section><h3>${esc(b.rulesElement ? b.rulesElement + '域法则' : '本战')}</h3><p>${esc(shortNoteText(b.law, 48))}</p>${b.field ? `<p>当前法阵：${esc(b.field)}</p>` : ''}</section>
${foesHtml ? `<section><h3>敌阵机制</h3>${foesHtml}</section>` : ''}
<details open class="bn-fold"><summary>当前手牌（${b.hand.length}）</summary>${b.hand
    .map(
      (c) =>
        `<p><b>${esc(c.name)}</b> · ${c.cost}费 · ${esc(c.tier)}·${esc(c.element)} · ${c.pages}页<br>${esc(shortNoteText(c.shortEffect || c.readableEffect || c.effect, 28))}${c.disabled ? '<br><em>不可用：' + esc(c.disabled) + '</em>' : ''}</p>`,
    )
    .join('')}</details>
<details class="bn-fold"><summary>本回合预计拍序（${tl.length}）</summary>${tl.length ? tl.map(beatLine).join('') : '<p>尚无行动</p>'}</details>
${b.last.length ? `<details class="bn-fold"><summary>上回合实际结算（${b.last.length}）</summary>${b.last.map(beatLine).join('')}</details>` : ''}
${v.journal.length ? `<details class="bn-fold"><summary>旅途记录</summary>${v.journal.slice(-6).map((j) => `<p>${esc(shortNoteText(j, 38))}</p>`).join('')}</details>` : ''}`
}

const dis = (c: Choice) => (c.disabled ? ` aria-disabled="true" title="${esc(c.disabled)}"` : '')

/** 教学引导浮带：站点徽标 + 子步骤 + 指令；位置在左半场，不压意图、队列、顶栏与手牌 */
/** 战斗详情的补充释义：效果图标未覆盖的关键词，各一句，至多两条 */
function kwLine(c: CardView) {
  const shown = new Set([...c.effectTokens, ...(c.handleTokens ?? [])].map((t) => t.label.replace(/^(?:句柄|批注) · /, '')))
  const ks = keywordsIn(c, 4).filter((k) => !shown.has(k.name)).slice(0, 2)
  if (!ks.length) return ''
  return `<ul class="kws">${ks.map((k) => `<li>${keywordIcon(k)}<b>${esc(k.name)}</b><span>${esc(k.desc)}</span></li>`).join('')}</ul>`
}

function wardIcon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2 L20 6.5 V14 L12 22 L4 14 V6.5Z" fill="#4ac8f0" stroke="#120e18" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 5 L17 8 V13 L12 18Z" fill="#b8f0ff"/></svg>`
}

/** 法则名：取冒号前的短名（如「锈潮」），完整规则放在 title 与战斗手记里 */
function lawName(law: string) {
  const m = /^([^：:，。；]{1,6})[：:]/.exec(law)
  return m ? m[1] : law.split(/[，。；：:]/)[0].slice(0, 6)
}

