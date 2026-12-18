import type { BattleTransitionEvent, BattleView, BeatQueueEffect, GameView, StatusBadgeView } from '../game/types'
import { act } from '../game/api'
import { soundEnabled } from '../game/sound'
import { getUiStage } from '../display/ui-stage'
import { sequence } from '../ui/clashCards'
import { keyword } from '../ui/art/keywords'
import { glyphIcon } from '../ui/art/glyphs'
import { esc } from '../ui/cardViews'
import { art, tip } from '../ui/spellFace'
import { vitalsBarsHtml } from '../ui/vitalsBars'
import { mountCardTips } from '../ui/tip'
import { mountQueueDrag } from '../ui/queueDrag'
import {
  createHoleConfirm,
  mountUndoHold,
  undoHoldButtonHtml,
  type HoleConfirmController,
} from '../ui/queueControls'
import { mountClashFocus, type ClashFocusController } from '../ui/clashFocus'
import { isReducedMotion } from '../ui/prefs'
import { monsterHeadArt, monsterHeadImg, unitBadge, unitBadgeLabel } from '../ui/unitBadge'
import { battleNotes, type HudState } from './hud'
import { table, bookButton, indexPage, pointTo } from './fieldBook'

const ELITE_SHORT_TIPS: Record<string, string> = {
  熔核锻造者: '升温加攻；温≥+5白热穿挡，主动降温可熄火。',
  裂页抄写员: '记录上轮首张手动牌，下轮拓成可反制墨弹。',
  铜石守卫: '沉睡高挡，累计失血达阈值苏醒并卸甲。',
  双斧狂战士: '完挡首斧则取消第二斧并露出破势。',
  风暴长姊: '有漏挡则下拍抢先出手；快速牌仍保先手。',
  超频线圈魔像: '偶轮覆绝缘盾；破甲或拦磁暴触发反噬自损。',
  冰骸编织者: '冻结一页+1费；施放该页或升温可解冻推迟。',
  双生镜使: '单面击碎化残镜，另面存活则下轮复生（限2次）。',
  辉镜使: '单面击碎化残镜，另面存活则下轮复生（限2次）。',
  棱镜使: '单面击碎化残镜，另面存活则下轮复生（限2次）。',
  剧毒母泥: '严格低于半血时清挡分裂为两只子泥。',
  云翼射手: '有前排存活时免疫单体直伤；群攻或清前排可破。',
}

function compactMonsterTip(label: string, plaque?: string, reaction?: string, status?: string): string {
  const short = ELITE_SHORT_TIPS[label]
  if (short) return short
  const raw = (plaque || reaction || status || '').trim()
  if (!raw) return ''
  return raw.length > 28 ? raw.slice(0, 27) + '…' : raw
}
function statuses(list: StatusBadgeView[]) {
  return list
    .map(
      (x) =>
        `<small class="${x.tone}" ${tip(x.label + '｜' + (keyword(x.key)?.desc ?? x.label))}>${esc(x.label)}</small>`,
    )
    .join('')
}
function change(x: number, y?: number) {
  return y !== undefined && y !== x ? `<b class="${y > x ? 'gain' : 'loss'}">→${y}</b>` : ''
}
function top(v: GameView, st: HudState, compactArmed = false) {
  const b = v.battle!,
    f = st.playing ? undefined : b.forecastData,
    p = st.snap ?? b,
    hp = st.snap?.hp ?? v.hp
  const bloodBadge =
    !st.playing && b.bloodInkReady
      ? `<small class="buff fd-blood-ink" ${tip('血墨契约｜本战首次手动施放的非快速【咒】获得【快速】，不触发敌方反击拍位（撤回重排可恢复）。')}>血墨·首咒快速</small>`
      : ''
  const rb = b.rubbing
  const rubbingBadge =
    !st.playing && rb?.active
      ? `<small class="buff fd-rubbing-pill" ${tip(`界页拓本待发｜将释放「${rb.element}域残响（${rb.resonanceText}）」，并将本战法则替换为「${rb.lawText}」。`)}>拓本待发·${rb.element}域</small>`
      : ''
  return `<div class="fd-vitals">
 ${vitalsBarsHtml({
   hp,
   maxHp: v.maxHp,
   shield: p.shield,
   initialShield: b.initialShield ?? b.shield,
   block: p.block,
   forecast: f,
   compactPreview: b.compactForecast ? { ...b.compactForecast, active: compactArmed && !st.playing } : undefined,
   timeline: b.timeline,
   playing: st.playing,
 })}</div>
 <div class="fd-buffs">${statuses(p.playerStatuses ?? b.playerStatuses)}${bloodBadge}${rubbingBadge}</div>
 <button class="fd-round" data-ui="inspect" ${tip((b.rulesElement || '') + '域法则｜' + b.law + (rb?.active ? `｜拓本待发 → ${rb.element}域法则：${rb.lawText}` : ''))}><strong>第 ${b.round} 回合</strong><span>${b.rulesElement || ''}域${rb?.active ? `<b class="gain">→${rb.element}</b>` : ''}　${glyphIcon('temp')}${p.temperature}${change(p.temperature, f?.temperature)}</span>${b.field ? '<small>' + esc(b.field) + '</small>' : ''}</button>
 ${st.playing ? '<button class="cl-skip" data-ui="skip">跳过 ›</button>' : `<nav><button data-ui="speed" ${tip('切换演出速度')}>${st.fast ? '2' : '1'}×</button><button aria-label="战斗手记" data-ui="inspect" ${tip('战斗手记｜查看法则、施法顺序和上回合结算。')}>?</button><button data-ui="menu" aria-label="战斗菜单" ${tip('战斗菜单')}>≡</button></nav>`}`
}
export function formatTransitionPill(
  splitEv?: Extract<BattleTransitionEvent, { kind: 'split' }>,
  reviveEv?: Extract<BattleTransitionEvent, { kind: 'revive' }>,
) {
  if (splitEv) {
    const liveChildren = splitEv.childHps.filter((hp) => hp > 0)
    const splitSummary = liveChildren.length === 1 ? '→' + liveChildren[0] : liveChildren.join('+')
    return `<small class="debuff" ${tip('分裂预告（分裂清挡）｜本轮结算后剧毒母泥严格低于半血，回合末母体退场并清除原格挡，分裂为不可再裂的子泥并于下轮初行动。')}>将分裂 ${splitSummary}</small>`
  }
  if (reviveEv) {
    if (reviveEv.hp <= 0) {
      return reviveEv.diedInEndDot
        ? `<small class="debuff" ${tip(`轮末残镜复生后再碎｜本轮回合末持续伤害击碎单面镜使后于下轮初复生，随即被下轮回响再次击碎（剩余复生 ${reviveEv.revivesBefore}→${reviveEv.revivesAfter}）。`)}>轮末复生后再碎</small>`
        : `<small class="debuff" ${tip(`残镜复生后再碎｜本轮击碎单面镜使后于下轮初复生，随即被下轮回响再次击碎（剩余复生 ${reviveEv.revivesBefore}→${reviveEv.revivesAfter}）。`)}>复生后再碎</small>`
    }
    return reviveEv.diedInEndDot
      ? `<small class="control" ${tip(`轮末残镜复生预告｜本轮回合末持续伤害击碎单面镜使，另一面存活，该面将于下轮初复生（剩余复生 ${reviveEv.revivesBefore}→${reviveEv.revivesAfter}）。`)}>轮末击碎→复生 ${reviveEv.hp}</small>`
      : `<small class="control" ${tip(`残镜复生预告｜本轮仅击碎单面镜使，另一面活至轮末后该面将于下轮初复生（剩余复生 ${reviveEv.revivesBefore}→${reviveEv.revivesAfter}）。`)}>化残镜→复生 ${reviveEv.hp}</small>`
  }
  return ''
}
function targets(b: BattleView, st: HudState) {
  if (st.playing && st.snap) {
    const list = st.snap.enemies
    const many = list.length > 1
    return list
      .map((p, i) => {
        const box = st.foes[i]
        const isRemnant = p.hp <= 0 && p.statuses.some((s) => s.key === '残镜')
        if (!box || (p.hp <= 0 && !isRemnant)) return ''
        const meta =
          (p.entityId ? b.enemies.find((x) => x.entityId === p.entityId) : undefined) ??
          (b.enemies[i]?.label === p.name ? b.enemies[i] : undefined)
        const label = p.name
        const plaque = meta?.plaque ?? p.plaque
        const elite = meta?.elite ?? p.elite
        const x = (100 * box.x) / st.layout.W
        const titleLabel = (many ? unitBadgeLabel(i) + ' ' : '') + label
        const plaqueHtml = plaque
          ? `<span class="fd-plaque" ${tip(label + '｜' + compactMonsterTip(label, plaque, meta?.reaction))}>${esc(plaque)}</span>`
          : ''
        return `<button class="fd-target ${meta?.selected && !isRemnant ? 'chosen' : ''}${elite ? ' elite' : ''}${isRemnant ? ' remnant' : ''}" data-action="target:${i}" data-foe="${i}" aria-pressed="${Boolean(meta?.selected && !isRemnant)}" ${isRemnant ? 'disabled aria-disabled="true"' : ''} aria-label="${esc(titleLabel + (plaque ? '，' + plaque : ''))}，生命 ${p.hp}" style="left:${x}%;--space:${many ? (list.length === 2 ? 24 : 20) : 38}cqw;--foot:${(box.footY / st.layout.H) * 100}%">
 <span class="fd-plate"><strong>${many ? unitBadge(i, 'plate', Boolean(meta?.selected && !isRemnant)) : ''}${monsterHeadImg(label, 'u-head u-head-plate')}<span class="fd-name">${esc(label)}</span></strong>
 <span class="fd-hp" style="--life:${(100 * p.hp) / Math.max(1, p.maxHp)}%;--end:${(100 * p.hp) / Math.max(1, p.maxHp)}%">${isRemnant ? '残镜' : `${p.hp}<small>/${p.maxHp}</small>`}${p.block ? ' ' + glyphIcon('block') + p.block : ''}</span>${plaqueHtml}</span>
 <span class="fd-marks">${statuses(p.statuses)}</span></button>`
      })
      .join('')
  }
  return b.enemies
    .map((e, i) => {
      const box = st.foes[i]
      const p = e
      const isRemnant = p.hp <= 0 && p.statuses.some((s) => s.key === '残镜')
      if (!box || (p.hp <= 0 && !isRemnant)) return ''
      const fById = e.entityId ? b.forecastData.enemies.find((x) => x.entityId === e.entityId) : undefined
      const f = fById ?? (b.forecastData.enemies[i]?.name === e.label ? b.forecastData.enemies[i] : undefined)
      const transitionEvents = b.forecastData.transitionEvents ?? []
      const splitEv = transitionEvents.find(
        (ev): ev is Extract<typeof ev, { kind: 'split' }> =>
          ev.kind === 'split' && (ev.sourceEntityId === e.entityId || (!e.entityId && ev.sourceName === e.label)),
      )
      const reviveEv = transitionEvents.find(
        (ev): ev is Extract<typeof ev, { kind: 'revive' }> =>
          ev.kind === 'revive' && (ev.entityId === e.entityId || (!e.entityId && ev.name === e.label)),
      )
      const willSplit = Boolean(splitEv && !b.forecastData.victory && !b.forecastData.defeat)
      const willRevive = Boolean(reviveEv && !b.forecastData.victory && !b.forecastData.defeat)
      const preSplitHp = willSplit ? splitEv!.preSplitHp : undefined
      const forecastHp = willSplit ? preSplitHp : willRevive ? (f?.hp ?? reviveEv!.hp) : f?.hp
      const forecastBlock = willSplit ? 0 : f?.block
      const many = b.enemies.length > 1
      const x = (100 * box.x) / st.layout.W
      const desc = compactMonsterTip(e.label, e.plaque, e.reaction, p.status)
      const head = monsterHeadArt(e.label)
      const headAttr = head
        ? ` data-avatar="${esc(head.url)}"${many ? ` data-avatar-unit="${i}"` : ''}${head.ember ? ' data-avatar-ember="1"' : ''}`
        : ''
      const titleLabel = (many ? unitBadgeLabel(i) + ' ' : '') + e.label
      const plaqueHtml = e.plaque
        ? `<span class="fd-plaque" ${tip(e.label + '｜' + compactMonsterTip(e.label, e.plaque, e.reaction))}>${esc(e.plaque)}</span>`
        : ''
      const splitLine = e.splitThreshold
        ? `<i class="fd-split-line${(forecastHp ?? p.hp) > 0 && (forecastHp ?? p.hp) < e.maxHp / 2 ? ' armed' : ''}" aria-hidden="true"></i>`
        : ''
      const extraForecastPill = formatTransitionPill(willSplit ? splitEv : undefined, willRevive ? reviveEv : undefined)
      const visibleStatuses = willSplit
        ? p.statuses.filter((s) => s.key !== '分裂阈值' && s.key !== '分裂预警')
        : p.statuses
      return `<button class="fd-target ${e.selected && !isRemnant ? 'chosen' : ''}${e.elite ? ' elite' : ''}${isRemnant ? ' remnant' : ''}" data-action="${e.id}" data-foe="${i}" aria-pressed="${e.selected && !isRemnant}" ${isRemnant ? 'disabled aria-disabled="true"' : ''} aria-label="${esc(titleLabel + (e.plaque ? '，' + e.plaque : ''))}，生命 ${p.hp}" style="left:${x}%;--space:${many ? (b.enemies.length === 2 ? 24 : 20) : 38}cqw;--foot:${(box.footY / st.layout.H) * 100}%"${headAttr} ${tip((head && many ? e.label : titleLabel) + '｜' + desc)}>
 <span class="fd-plate"><strong>${many ? unitBadge(i, 'plate', e.selected && !isRemnant) : ''}${monsterHeadImg(e.label, 'u-head u-head-plate')}<span class="fd-name">${esc(e.label)}</span>${many && e.selected && !isRemnant ? '<i class="u-diamond" aria-label="当前手动目标">◆</i>' : ''}</strong>
 <span class="fd-hp" style="--life:${(100 * p.hp) / e.maxHp}%;--end:${(100 * (forecastHp ?? p.hp)) / e.maxHp}%">${splitLine}${isRemnant ? '残镜' : `${p.hp}${change(p.hp, forecastHp)}<small>/${e.maxHp}</small>`}${p.block || forecastBlock ? ' ' + glyphIcon('block') + p.block + change(p.block, forecastBlock) : ''}</span>${plaqueHtml}</span>
 <span class="fd-marks">${statuses(visibleStatuses)}${extraForecastPill}</span></button>`
    })
    .join('')
}
function tacticalDialog(b: BattleView) {
  const choices = b.actions.tactical
  const pages = choices.flatMap((c) => {
    if (!c.id.startsWith('aux:')) return []
    const page = b.bookWindow.slots.find((s) => s.uid === c.id.slice(4))
    if (!page) return []
    const current = c.label.startsWith('✓')
    const spell = b.hand.find((s) => s.uid === page.uid)
    const title = '书序 ' + (page.index + 1) + ' · ' + page.name
    return [
      `<button data-action="${esc(c.id)}" aria-pressed="${current}" aria-label="${esc(title)}" ${tip(title + '｜' + (spell?.effect ?? page.tier))}><span>${art(page.baseName)}<b>${page.index + 1}</b></span><strong>${esc(page.name)}</strong>${current ? '✓' : ''}</button>`,
    ]
  })
  const others = choices
    .filter((c) => !c.id.startsWith('aux:'))
    .map((c) => {
      const number = c.id.startsWith('other:') ? Number(c.id.slice(6)) + 1 + ' · ' : ''
      return `<button data-action="${esc(c.id)}">${esc(number + c.label)}</button>`
    })
  return `<section class="fd-dialog">${pages.length ? '<h3>指定书页</h3><div class="fd-choices">' + pages.join('') + '</div>' : ''}${others.length ? '<h3>敌方行动</h3>' + others.join('') : ''}</section>`
}
function controls(b: BattleView, st: HudState) {
  const f = b.forecastData,
    m = st.snap?.mana ?? b.mana
  const bonus = (!st.playing && f.nextManaBonus) || 0
  const text =
    '魔力｜排入时消耗，撤回时返还。' + (f.nextMana != null ? '下回合预计有 ' + f.nextMana + ' 点魔力。' : '')
  const warn = f.victory ? '预计胜利' : f.defeat ? '预计倒下' : ''
  const tactic = b.actions.tactical.some((x) => x.id !== 'rehearse')
  const selected = b.actions.tactical.find((x) => x.id.startsWith('aux:') && x.label.startsWith('✓'))
  const page = selected && b.bookWindow.slots.find((s) => s.uid === selected.id.slice(4))
  const tacticLabel = page
    ? '书页 ' + (page.index + 1)
    : b.actions.tactical.every((c) => c.id.startsWith('aux:'))
      ? '指定书页'
      : '指定目标'
  const br = b.borrow
  const borrowHtml = br
    ? (() => {
        const label = br.used
          ? '借一页(已用)'
          : br.active
            ? br.available
              ? `✓ 借第${(br.inIndex ?? 0) + 1}张(撤)`
              : `✓ 已借第${(br.inIndex ?? 0) + 1}张`
            : `⇄ 借第${(br.inIndex ?? 0) + 1}张`
        const tipBody = br.disabled
          ? br.disabled
          : br.active
            ? `已将第 ${(br.outIndex ?? 0) + 1} 张「${br.outName ?? ''}」暂换为第 ${(br.inIndex ?? 0) + 1} 张「${br.inName ?? ''}」；再次点击可取消反悔，施放后消耗本战次数。`
            : `每战 1 次：将当前窗末张第 ${(br.outIndex ?? 0) + 1} 张「${br.outName ?? ''}」暂换为紧邻窗外第 ${(br.inIndex ?? 0) + 1} 张「${br.inName ?? ''}」，下窗仍按原步长推进。`
        return `<button class="fd-borrow${br.active ? ' on' : ''}" data-action="borrow" aria-pressed="${br.active}" aria-disabled="${!br.available}" ${tip('借一页｜' + tipBody)}>${esc(label)}</button>`
      })()
    : ''
  const rb = b.rubbing
  const rubbingHtml = rb
    ? (() => {
        const label = rb.active
          ? rb.disabled
            ? `✓ ${rb.element}域拓本`
            : `✓ ${rb.element}域拓本(撤)`
          : rb.usedThisBattle
            ? `${rb.element}拓本(已用)`
            : `✦ ${rb.element}域拓本 ${rb.charges}/${rb.maxCharges}`
        const tipBody = rb.disabled
          ? `${rb.disabled}｜${rb.element}域残响：${rb.resonanceText}；替换法则：${rb.lawText}`
          : rb.active
            ? `已准备释放「${rb.element}域残响（${rb.resonanceText}）」并将本战法则替换为「${rb.lawText}」；再次点击可取消，施放后消耗 1 次（剩余 ${rb.charges}/${rb.maxCharges}，不自动补满）。`
            : `整局 ${rb.charges}/${rb.maxCharges} 次（不自动补满）：排牌前触发释放「${rb.element}域残响（${rb.resonanceText}）」，并将本战法则替换为「${rb.lawText}」。`
        return `<button class="fd-rubbing${rb.active ? ' on' : ''}" data-action="rubbing" aria-pressed="${rb.active}" aria-disabled="${Boolean(rb.disabled)}" ${tip('界页拓本｜' + tipBody)}>${esc(label)}</button>`
      })()
    : ''
  return `<div class="fd-tools">${bookButton(b)}<div class="cl-mana" ${tip(text)}>${m}<small>/${b.maxMana}</small>${bonus ? '<b>下轮 ' + (bonus > 0 ? '+' : '') + bonus + '</b>' : ''}</div></div>
 <footer>
 <div class="fd-back">${undoHoldButtonHtml(Boolean(b.canUndo ?? b.queueSize > 0))}</div>
 <div class="fd-primary">${borrowHtml}${rubbingHtml}${tactic ? '<button class="fd-tactic" data-fd="tactics" ' + tip('指定目标｜为法术指定书页、偏折对象或要交换的敌方行动。') + '>' + tacticLabel + '</button>' : ''}<button class="cl-go ${f.defeat ? 'risk' : ''}" data-action="resolve" aria-disabled="${!!b.actions.primary.disabled}" ${tip(b.actions.primary.disabled || (b.queueSize ? '施放｜按上方顺序结算，进入下一回合。' : '结束回合｜你不施法，敌人仍会行动。'))}>${b.queueSize ? '施放' : '结束回合'}${warn ? '<small>' + warn + '</small>' : ''}</button></div></footer>`
}
const arrows = (name: string) =>
  [-1, 1]
    .map(
      (n) =>
        `<button class="fd-pan" data-fd="${name}" data-dir="${n}" aria-label="${n < 0 ? '向前' : '向后'}查看${name === 'hand' ? '窗口' : '队列'}">${n < 0 ? '‹' : '›'}</button>`,
    )
    .join('')
export class FieldHud {
  readonly root = document.createElement('div')
  private last = new Map<string, string>()
  private st?: HudState
  private v?: GameView
  private tips: ReturnType<typeof mountCardTips>
  private disposeDrag: () => void
  private disposeUndoHold: () => void
  private holeConfirm: HoleConfirmController
  private lastStateSig = ''
  private focus: ClashFocusController
  private observer: ResizeObserver
  private modal: HTMLElement
  private base: HTMLElement
  private returnTo?: HTMLElement
  private timer = 0
  menuShown = false
  armed = false
  private get = (selector: string) => this.root.querySelector<HTMLElement>(selector)!
  constructor(host: HTMLElement) {
    const root = this.root
    root.id = 'battle-hud'
    root.style.containerType = 'size'
    root.innerHTML = `<article class="classroom field"><section class="fd-base">
 <div class="fd-top"></div><div class="fd-foes"></div>
 <div class="cl-line"><div class="fd-clash"></div>${arrows('queue')}</div>
 <div class="fd-hand"><div class="fd-scroll"></div><div class="fd-range" aria-hidden="true"><i></i></div>${arrows('hand')}</div>
 <div class="fd-actions"></div><div class="fd-menu"></div>
 <div class="fd-notice" role="status"></div></section>
 <section class="fd-modal" hidden role="dialog" aria-modal="true"></section></article>`
    host.append(root)
    this.base = this.get('.fd-base')
    this.modal = this.get('.fd-modal')
    this.tips = mountCardTips(root)
    this.holeConfirm = createHoleConfirm(root, {
      onArmChange: (armed) => {
        if (this.v && this.st) this.set('.fd-top', top(this.v, this.st, armed))
      },
    })
    this.disposeUndoHold = mountUndoHold(root, {
      locked: () => !!this.st?.playing || !this.modal.hidden,
      canUndo: () => Boolean(this.v?.battle?.canUndo ?? (this.v?.battle?.queueSize ?? 0) > 0),
      onUndo: () => act('undo'),
      onClear: () => act('clear'),
      onInteract: () => this.resetHoleConfirm(),
    })
    this.disposeDrag = mountQueueDrag(root, {
      locked: () => !!this.st?.playing || !this.modal.hidden,
      move: (i, j) => act('order:' + i + ':' + j),
      swap: (i, j) => act('qswap:' + i + ':' + j),
      insertAtGap: (from, gap) => act('qinsert:' + from + ':' + gap),
      remove: (slot) => act('remove:' + slot),
      removeHole: (slot) => act('rmhole:' + slot),
      selectHole: (slot) => act('selecthole:' + slot),
      castAt: (uid, slot) => act('cast-at:' + uid + ':' + slot),
      onNotice: (text) => this.notify(text),
      onInteract: () => this.resetHoleConfirm(),
    })
    this.focus = mountClashFocus(this.base, {
      foeSelector: '.fd-target[data-foe]',
      locked: () => !!this.st?.playing || !this.modal.hidden,
      foeIndex: (el) => Number(el.dataset.foe ?? -1),
    })
    root.addEventListener('click', (e) => this.click(e))
    root.addEventListener(
      'scroll',
      (e) => {
        const el = e.target as HTMLElement
        if (el.matches('.cl-track,.fd-scroll')) this.overflow(el)
      },
      true,
    )
    window.addEventListener('keydown', this.key)
    window.addEventListener('resize', this.fit)
    this.observer = new ResizeObserver(() => {
      this.fit()
      this.check()
    })
    this.observer.observe(host)
    this.observer.observe(this.get('.fd-hand'))
    this.fit()
  }
  private fit = () => {
    const s = getUiStage(),
      k = s.scale
    if (!k) return
    Object.assign(this.root.style, {
      width: s.logical.logicW * k + 'px',
      height: s.logical.logicH * k + 'px',
      transform: 'scale(' + 1 / k + ')',
    })
  }
  private set(selector: string, html: string) {
    if (this.last.get(selector) === html) return false
    this.last.set(selector, html)
    this.get(selector).innerHTML = html
    return true
  }
  get holeConfirmArmed() {
    return this.holeConfirm.armed
  }
  armHoleConfirm(count: number) {
    this.holeConfirm.arm(count)
  }
  resetHoleConfirm() {
    this.holeConfirm.reset()
  }
  render(v: GameView, st: HudState) {
    const b = v.battle!
    const stateSig = [
      b.round,
      b.queueSize,
      b.holeCount ?? 0,
      b.activeHoleId ?? '',
      b.enemies.findIndex((e) => e.selected),
      (b.queueSlots ?? []).map((s) => (s.kind === 'card' ? `c${s.qIndex}` : `h${s.id}`)).join(','),
      b.queue.map((q) => `${q.uid}@${q.targetIndex}`).join(','),
    ].join('|')
    if (stateSig !== this.lastStateSig || st.playing) {
      this.holeConfirm.reset()
      this.lastStateSig = stateSig
    }
    const newRound = b.round !== this.v?.battle?.round
    const old = this.get('.cl-track')?.scrollLeft ?? 0
    this.v = v
    this.st = st
    this.fit()
    const field = this.get('.field')
    field.classList.toggle('playing', st.playing)
    field.classList.toggle('fd-turn', !!st.handOut)
    this.set('.fd-top', top(v, st, this.holeConfirm.armed))
    this.set('.fd-foes', targets(b, st))
    const clashReplaced = this.set('.fd-clash', sequence(b))
    this.set('.fd-scroll', table(b))
    this.set('.fd-actions', controls(b, st))
    this.get('.fd-hand').inert = this.get('.fd-actions').inert = st.playing
    if (newRound) {
      const tr = this.get('.cl-track')
      if (tr) this.focus.runProgrammaticScroll(tr, 0)
      this.get('.fd-scroll').scrollLeft = 0
      this.focus.clear()
    } else if (clashReplaced && !this.focus.isUserScrolling()) {
      const tr = this.get('.cl-track')
      if (tr) this.focus.runProgrammaticScroll(tr, old)
    }
    if (v.message && !st.playing && v.message !== this.last.get('notice')) this.notify(v.message)
    this.last.set('notice', v.message)
    this.check()
    this.focus.sync()
  }
  private notify(text: string) {
    const el = this.get('.fd-notice')
    el.textContent = text
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => (el.textContent = ''), 2300)
  }
  private check() {
    // Compare against the full lane, not the reduced width between its arrows.
    const hand = this.get('.fd-hand'),
      row = this.get('.fd-nb-stage') ?? this.get('.fd-row')
    const scrollPane = this.get('.fd-scroll')
    const flatScroll = Boolean(this.get('.fd-row.fd-flat-scroll'))
    hand.classList.toggle('snap-lane', flatScroll)
    hand.classList.toggle(
      'over',
      !!row &&
        row.offsetWidth + 2 * parseFloat(getComputedStyle(scrollPane).paddingLeft) >
          hand.clientWidth + 1,
    )
    const line = this.get('.cl-line'),
      track = this.get('.cl-track')
    if (!track) return
    const cells = [...track.children] as HTMLElement[]
    const need =
      cells.reduce((n, el) => n + el.getBoundingClientRect().width, 12) +
      Math.max(0, cells.length - 1) * parseFloat(getComputedStyle(track).columnGap)
    line.classList.toggle(
      'over',
      need > line.clientWidth * (line.clientWidth <= this.root.clientHeight ? 0.97 : 0.9) + 1,
    )
    for (const el of this.root.querySelectorAll<HTMLElement>('.cl-track,.fd-scroll')) this.overflow(el)
  }
  private overflow(el: HTMLElement) {
    const parent = el.closest('.fd-hand,.cl-line')!
    parent.classList.toggle('left', parent.classList.contains('over') && el.scrollLeft > 1)
    parent.classList.toggle(
      'right',
      parent.classList.contains('over') && el.scrollWidth - el.clientWidth - el.scrollLeft > 1,
    )
    if (el.matches('.fd-scroll')) {
      const width = Math.max(el.clientWidth, el.scrollWidth, 1)
      const slider = this.get('.fd-range i')
      slider.style.width = (el.clientWidth / width) * 100 + '%'
      slider.style.left = (el.scrollLeft / width) * 100 + '%'
    }
  }
  private closeVitalsPop() {
    const pop = this.root.querySelector<HTMLElement>('.vb-pop')
    const btn = this.root.querySelector<HTMLElement>('[data-vb-toggle]')
    if (pop) pop.hidden = true
    if (btn) btn.setAttribute('aria-expanded', 'false')
  }
  private key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.closeVitalsPop()
    if (this.modal.hidden) return
    if (e.key === 'Escape') this.closeNotes()
    if (e.key === 'Tab') {
      const list = this.modal.querySelectorAll<HTMLElement>('button')
      const start = list[0],
        end = list[list.length - 1]
      if (e.shiftKey && document.activeElement === start) {
        end.focus()
        e.preventDefault()
      } else if (!e.shiftKey && document.activeElement === end) {
        start.focus()
        e.preventDefault()
      }
    }
  }
  private click(e: MouseEvent) {
    const target = e.target as HTMLElement
    const vbBtn = target.closest<HTMLElement>('[data-vb-toggle]')
    if (vbBtn) {
      e.stopPropagation()
      const pop = vbBtn.closest('[data-vb-root]')?.querySelector<HTMLElement>('.vb-pop')
      if (pop) {
        const nextOpen = pop.hidden
        pop.hidden = !nextOpen
        vbBtn.setAttribute('aria-expanded', String(nextOpen))
      }
      return
    }
    if (!target.closest('[data-vb-root]')) this.closeVitalsPop()
    if (this.holeConfirm.armed && !target.closest('.cl-go[data-action="resolve"], .cl-hole-confirm')) {
      this.holeConfirm.reset()
    }
    const el = target.closest<HTMLElement>('[data-fd],[data-ref]')
    if (target === this.modal || target.closest('[data-ui="close-notes"]')) return this.closeNotes()
    if (target.closest('.fd-modal [data-action]')) return this.closeNotes()
    if (!el || this.st?.playing) return
    const id = el.dataset.fd
    if (el.hasAttribute('data-ref')) {
      if (this.modal.hidden) this.open('book')
      const index = Number(el.dataset.ref)
      pointTo(this.modal, this.v!.battle!, index, el)
      // Locate a page without changing the book, target, or queued actions.
      const leaf = this.get(`.lit[data-page="${index + 1}"]`)
      if (leaf) {
        const pane = this.get('.fd-scroll'),
          p = pane.getBoundingClientRect(),
          r = leaf.getBoundingClientRect()
        pane.scrollLeft += r.x - p.x + (r.width - p.width) / 2
      }
    } else if (id === 'book' || id === 'tactics') this.open(id)
    else if (id === 'close') this.closeNotes()
    else if (id === 'hand' || id === 'queue') {
      const pane = this.get(id === 'hand' ? '.fd-scroll' : '.cl-track')
      pane.scrollBy({
        left: Number(el.dataset.dir) * pane.clientWidth * 0.78,
        behavior: isReducedMotion() ? 'auto' : 'smooth',
      })
    }
  }
  private open(which: string) {
    const v = this.v!,
      b = v.battle!
    this.toggleMenu(false)
    this.returnTo = document.activeElement as HTMLElement
    this.base.inert = true
    this.modal.hidden = false
    const title = which === 'book' ? '法术书与后续窗口' : which === 'tactics' ? '指定目标' : '战斗手记'
    this.modal.setAttribute('aria-label', title)
    this.modal.innerHTML =
      `<button class="fd-close" data-fd="close" aria-label="返回战斗">×</button>` +
      (which === 'book'
        ? indexPage(b)
        : which === 'tactics'
          ? tacticalDialog(b)
          : `<section class="fd-dialog">${battleNotes(v, b)}</section>`)
    this.get('.fd-close').focus({ preventScroll: true })
    if (which === 'book' && b.bookWindow.currentIndices.length) {
      const pane = this.get('.fd-scroll').getBoundingClientRect()
      const first = [...this.root.querySelectorAll<HTMLElement>('.fd-row .lit')].find(
        (el) => el.getBoundingClientRect().left >= pane.left - 1,
      )
      pointTo(this.modal, b, first ? Number(first.dataset.page) - 1 : b.bookWindow.currentIndices[0])
    }
  }
  openNotes() {
    if (!this.st?.playing) this.open('notes')
  }
  closeNotes() {
    if (this.modal.hidden) return
    this.modal.hidden = true
    this.modal.innerHTML = ''
    this.base.inert = false
    this.returnTo?.focus({ preventScroll: true })
  }
  toggleMenu(on = !this.menuShown) {
    this.menuShown = on
    if (!on) this.armed = false
    const b = this.v!.battle!,
      d = b.actions.danger
    this.set(
      '.fd-menu',
      on
        ? `<div class="bh-pop"><button data-ui="inspect">战斗手记</button>
 <button data-ui="sound" aria-pressed="${soundEnabled()}">${soundEnabled() ? '音效：开' : '音效：关'}</button>
 ${b.actions.tactical.some((x) => x.id === 'rehearse') ? '<button data-action="rehearse">重新演练</button>' : ''}
 <button class="loss" data-action="retreat">${this.armed ? '再次点击，确认放弃' : esc(d.label)}</button><button data-ui="menu">返回战斗</button></div>`
        : '',
    )
  }
  armRetreat(armed: boolean) {
    if (this.armed !== armed) {
      this.armed = armed
      this.toggleMenu(this.menuShown)
    }
  }
  buildStrip(_b: BattleView, _speed: number, _reduced: boolean) {
    const tr = this.get('.cl-track')
    if (tr && !this.focus.isUserScrolling()) this.focus.runProgrammaticScroll(tr, 0)
    return Promise.resolve()
  }
  clearStrip() {
    for (const el of this.root.querySelectorAll('.fd-now,.fd-done')) el.classList.remove('fd-now', 'fd-done')
    this.focus.setPlayback(undefined)
  }
  setPlayback(actorIndex?: number, recipientSide?: 'player' | 'enemy' | 'all_enemies' | 'field', recipientIndices?: number[], fast = false) {
    this.focus.setPlayback(actorIndex, recipientSide, recipientIndices, fast)
  }
  private reveal(el: HTMLElement) {
    if (this.focus.isUserScrolling()) {
      this.focus.syncOffscreen()
      return
    }
    const track = this.get('.cl-track')
    const r = el.getBoundingClientRect(),
      p = track.getBoundingClientRect()
    if (r.left < p.left || r.right > p.right) {
      this.focus.runProgrammaticScroll(track, track.scrollLeft + r.left - p.left + (r.width - p.width) / 2)
    } else {
      this.focus.syncOffscreen()
    }
  }
  stripMark(key: string | undefined, mode: 'now' | 'done') {
    if (!key) return
    const [side, i, j] = key.split(':')
    const el = this.get(side === 'q' ? `[data-q="${i}"]` : `[data-e="${i}-${j}"]`)
    if (!el) return
    if (mode === 'now') this.reveal(el)
    el.classList.toggle('fd-now', mode === 'now')
    el.classList.toggle('fd-done', mode === 'done')
    this.focus.syncOffscreen()
  }
  stripEffects(fx?: BeatQueueEffect[]) {
    for (const x of fx ?? []) {
      const el = this.get(`[data-e="${x.enemyIndex}-${x.intentIndex}"]`)
      if (el) {
        this.reveal(el)
        el.animate([{ filter: 'brightness(2)' }, { filter: 'brightness(1)' }], { duration: 440 })
      }
    }
    if (fx?.length) this.notify(fx.map((x) => x.label).join(' · '))
    return !!fx?.length
  }
  flyToQueue(uid: string) {
    const b = this.v?.battle
    const steps = [...this.root.querySelectorAll<HTMLElement>('.cl-step[data-q]')]
    const q =
      (b ? steps.find((el) => Number(el.dataset.q) === b.queueSize - 1) : undefined) ??
      steps[steps.length - 1]
    if (!q) return
    this.reveal(q)
    const card = this.get(`[data-action="cast:${CSS.escape(uid)}"]`)
    if (!card || isReducedMotion()) return
    const from = card.getBoundingClientRect(),
      to = q.getBoundingClientRect()
    const ghost = q.cloneNode(true) as HTMLElement
    ghost.removeAttribute('data-q')
    ghost.setAttribute('aria-hidden', 'true')
    ghost.inert = true
    ghost.classList.add('cl-flight')
    const bounds = this.root.getBoundingClientRect()
    Object.assign(ghost.style, {
      position: 'absolute',
      left: to.left - bounds.left + 'px',
      top: to.top - bounds.top + 'px',
      pointerEvents: 'none',
    })
    this.base.append(ghost)
    const anim = ghost.animate(
      [
        {
          transform: `translate(${from.x - to.x + (from.width - to.width) / 2}px,${from.y - to.y + (from.height - to.height) / 2}px) scale(1.15)`,
          opacity: 0.4,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 240, easing: 'ease-out' },
    )
    anim.onfinish = () => ghost.remove()
  }
  dispose() {
    window.clearTimeout(this.timer)
    window.removeEventListener('keydown', this.key)
    window.removeEventListener('resize', this.fit)
    this.observer.disconnect()
    this.focus.dispose()
    this.disposeUndoHold()
    this.holeConfirm.dispose()
    this.disposeDrag()
    this.tips.dispose()
    this.root.remove()
  }
}
