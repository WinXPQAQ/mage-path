// 环状书房：左页法术书（展示框 / 慢转法术环 / 四属性），右页藏卷（展示框 / 滑动藏卷 / 融合预览）。
// 只渲染 StudyView；转动与拖拽由 studyRing.ts 在挂载后接管。
import type { CardView, Choice, FusionBadgeTone, FusionMixItem, FusionPreviewView, FusionResourceItem, FusionTokenItem, GameView, StudyStatItem } from '../game/types'
import { elVars, esc } from './cardViews'
import { art, dedupTokens, effects, essentials, glyphRow, glyphTip, needsExtraEffectText, rim, stamp, tip } from './spellFace'
import { cardFacts, richText, tipAttr } from './cardFacts'
import { elementBadge, glyphIcon } from './art/glyphs'

/** 教学引导：本次渲染的高亮动作与严格锁（渲染同步进行，studyScreen 入口重置） */
const G = { on: false, strict: false, step: '', hl: new Set<string>() }
const LOCK = '请按上方教学引导操作'
const spot = (id: string, alt?: string) => G.on && (G.hl.has(id) || (!!alt && G.hl.has(alt)))
/** 界面自建的按钮（不在 v.choices 里）：严格引导下只放行高亮动作 */
const gate = (id: string, disabled?: string, alt?: string) => disabled ?? (G.strict && !spot(id, alt) ? LOCK : undefined)
const tgCls = (id: string, disabled?: string, alt?: string) =>
  !disabled && spot(id, alt) ? ' tg-spot' : disabled && G.strict ? ' tg-locked' : ''

const actAttrs = (id: string, disabled?: string, label?: string) =>
  ` type="button" data-action="${esc(id)}"` +
  (label ? ` aria-label="${esc(label)}"` : '') +
  (disabled ? ` aria-disabled="true" title="${esc(disabled)}"` : '')
const actBtn = (id: string, text: string, cls = '', disabled?: string, label?: string, alt?: string) =>
  `<button class="sb-btn ${cls}${tgCls(id, disabled, alt)}"${actAttrs(id, disabled, label)}>${text}</button>`
/** 迷你牌是否为引导目标：书内 / 藏卷两种点选写法都算 */
const miniSpot = (c: CardView, action: string) =>
  !c.disabled && G.on && (G.hl.has(action) || G.hl.has('study:pick-book:' + c.uid) || G.hl.has('study:pick-col:' + c.uid))

/** 书房与战斗使用相同的法印、效果图标和卡框，详细数值仍在左右展示框里。 */
function studyCard(c: CardView, action?: string, seq?: number) {
  const tag = action ? 'button' : 'div'
  const hot = !!action && miniSpot(c, action)
  const locked = action && c.disabled
  const tokens = dedupTokens(effects(c))
  const label = `${c.name} · ${c.tier}，${c.cost} 费，${c.pages} 页`
  const tipNote = [locked || '', needsExtraEffectText(c, tokens) ? (c.readableEffect || c.effect).slice(0, 38) : ''].filter(Boolean).join(' ')
  const attrs = action
    ? actAttrs(action, c.disabled, (seq ? '第 ' + seq + ' 张，' : '') + label + '。' + (locked || c.effect)) +
      ` data-uid="${esc(c.uid)}"`
    : ` tabindex="0" aria-label="${esc(label + '。' + c.effect)}"`
  const guide = G.step === 'study:equip-ritual' ? '拖入书环' : !seq ? '点选材料' : G.step === 'study:book' ? '拖入首窗' : '点选主体'
  return `<${tag} class="sb-spell cl-card${action ? ' bh-mini' : ''}${locked ? ' tg-locked' : ''}${hot ? ' tg-spot' : ''}"
    data-rank="${c.tier}" data-el="${c.element}" style="${elVars(c.element)}" ${attrs} ${glyphTip(label, tokens, tipNote)}>
    ${art(c.baseName)}${rim(c)}${stamp(c.tier, c.baseName)}
    <strong${c.name.length > 6 ? ' class="long"' : ''}>${esc(c.name)}</strong>${glyphRow(essentials(c, tokens, 10))}
    <span class="cl-price" ${tip('魔力｜排入消耗 ' + c.cost + ' 点魔力。')}>${c.cost}</span>
    ${seq ? `<i class="sb-no" aria-hidden="true">${seq}</i>` : ''}
    ${hot ? `<span class="pill tg" aria-hidden="true">${guide}</span>` : ''}
  </${tag}>`
}

/**
 * 左右展示框共用。左栏：牌面 + 正下方的元素构成；右栏三段：
 * 顶（牌名 / 阶徽 / 书位 / 操作 + 资源）、中（放大的主效果）、右下（作为材料）。
 */
function showcase(
  side: 'book' | 'collection',
  c: CardView | undefined,
  actions: string,
  empty: string,
  inSanctuary = false,
) {
  if (!c)
    return `<section class="sb-show empty compact ${side}" aria-label="${side === 'book' ? '法术书选中' : '藏卷选中'}">
      <p class="sb-empty">${empty}</p></section>`
  const f = cardFacts(c, 'study', false)
  const pos =
    c.bookIndex !== undefined
      ? `<span class="cf-pos" tabindex="0" data-tip="书内第 ${c.bookIndex + 1} 位｜顺位决定入窗顺序。拖动环上的牌或按 ← → 调整。">△ ${c.bookIndex + 1}</span>`
      : ''
  const extraFold =
    !inSanctuary && (f.mix || f.mat)
      ? `<details class="cf-more"><summary>构成与材料 ▾</summary>${f.mix}${f.mat}</details>`
      : ''
  return `<section class="sb-show ${side}" style="${elVars(c.element)}" aria-label="${esc(c.name)}">
    <div class="sb-left"><div class="sb-face">${studyCard(c)}</div>${inSanctuary ? f.mix : ''}</div>
    <div class="sb-info">
      <header class="cf-head"><b class="cf-nm ${c.name.length > 6 ? 'long' : ''}" tabindex="0" data-tip="${esc(c.name + '｜' + (c.readableEffect || c.effect))}">${esc(c.name)}</b>${stamp(c.tier, c.baseName)}${pos}${c.borrowed ? '<span class="p2-borrow-lock" data-tip="借阅夹试读牌｜占用书容，锁定不可作为融合主体或材料，下座魔力之地可归还或续借。">借阅·不可融</span>' : ''}${actions ? `<nav class="sb-acts">${actions}</nav>` : ''}</header>
      ${f.res}${f.main}${inSanctuary ? f.mat : extraFold}
    </div>
  </section>`
}

const STAT_ICON: Record<StudyStatItem['key'], string> = {
  // 魔力：深蓝宝石水滴（与卡牌详情的魔力图标同色系）
  mana: '<path d="M24 4C16 17 11 24 11 31a13 13 0 0 0 26 0c0-7-5-14-13-27z" fill="#2b74ff" stroke="#0b1a4a" stroke-width="2.6" stroke-linejoin="round"/><path d="M24 10C19 19 16 24 16 30a8 8 0 0 0 3 6.4" fill="none" stroke="#9fd0ff" stroke-width="2.6" stroke-linecap="round"/><path d="M17 32a7 7 0 0 0 7 7" stroke="#bcdcff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/>',
  purity: '<circle cx="24" cy="24" r="15" fill="#0b2338" stroke="#120e18" stroke-width="2.6"/><circle cx="24" cy="24" r="11" fill="none" stroke="#6fd8ff" stroke-width="4.5"/><circle cx="24" cy="24" r="5" fill="#bff0ff"/>',
  memory: '<rect x="10" y="9" width="28" height="30" rx="4" fill="#4fd17e" stroke="#0c3a1e" stroke-width="2.4"/><path d="M16 17h16M16 24h16M16 31h10" stroke="#0c3a1e" stroke-width="3" stroke-linecap="round"/>',
  thought: '<path d="M30 6 14 27h10l-6 15 18-22H26z" fill="#ff7ad9" stroke="#3a0a2a" stroke-width="2.4" stroke-linejoin="round"/>',
}
export const statIcon = (k: StudyStatItem['key']) =>
  `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${STAT_ICON[k]}</svg>`

function stats(s: GameView['study'] & {}) {
  return `<section class="sb-stats" aria-label="四属性">${s.stats
    .map((t) => {
      const why = t.disabled ?? (!t.canUpgrade ? '暂无成长点' : undefined)
      const up = t.canUpgrade && !why
      return `<button class="sb-stat ${t.key} ${up ? 'up' : ''}${tgCls(t.actionId, why)}"${actAttrs(t.actionId, why, `${t.label} ${t.value}，${t.windowNote ? t.windowNote + '，' : ''}${up ? '点击加点 ' + t.deltaText : why}`)} data-tip="${esc(t.label + '｜' + t.desc + (up ? '（点击 ' + t.deltaText + '）' : '（' + why + '）'))}">
      <span class="orb">${statIcon(t.key)}</span>
      <b class="lbl">${esc(t.label)}</b>
      <span class="val">${t.value}${up ? `<small>→ ${t.nextValue}</small>` : ''}</span>
      <small class="desc">${esc(t.windowNote ?? t.desc)}</small>${up && spot(t.actionId) ? '<i class="tg-tag" aria-hidden="true">点此加点</i>' : ''}</button>`
    })
    .join('')}</section>`
}

/** 暗金星盘 / 秘法仪式环轨：双层铜金椭圆、刻度、星象菱点、四符文锚标、内环星雾 */
function astrolabe() {
  const dots = Array.from({ length: 36 }, (_, i) => {
    const th = (i * Math.PI * 2) / 36
    const x = 50 + 44 * Math.sin(th),
      y = 50 + 26 * Math.cos(th)
    const major = i % 9 === 0
    const star = i % 6 === 3
    if (star) return `<path d="M${x.toFixed(2)} ${(y - 1.4).toFixed(2)} L${(x + 1).toFixed(2)} ${y.toFixed(2)} L${x.toFixed(2)} ${(y + 1.4).toFixed(2)} L${(x - 1).toFixed(2)} ${y.toFixed(2)}Z" fill="#ffe6aa" opacity=".75"/>`
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${major ? 0.75 : 0.4}" fill="#ffd27a" opacity="${major ? 0.85 : 0.45}"/>`
  }).join('')
  const runes = [
    [50, 48.4],
    [7.4, 50],
    [92.6, 50],
    [50, 76.6],
  ]
    .map(
      ([x, y], i) =>
        `<g transform="translate(${x} ${y})" opacity=".8"><path d="M0 -3.6 L3.6 0 L0 3.6 L-3.6 0Z" fill="none" stroke="#ffe0a0" stroke-width="0.9"/><circle r="1.1" fill="#ffd27a"/>${
          i === 0 ? '<path d="M0 -6.4 L1.3 -4.6 L0 -2.8 L-1.3 -4.6Z" fill="#ffd27a"/>' : ''
        }</g>`,
    )
    .join('')
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const th = (i * Math.PI * 2) / 72
    const r0 = i % 6 === 0 ? 0.93 : 0.965
    const x0 = 50 + 44.6 * r0 * Math.sin(th),
      y0 = 50 + 26.3 * r0 * Math.cos(th)
    const x1 = 50 + 44.6 * 0.99 * Math.sin(th),
      y1 = 50 + 26.3 * 0.99 * Math.cos(th)
    return `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" stroke="#ffd27a" stroke-width="${i % 6 === 0 ? 0.42 : 0.24}" opacity="${i % 6 === 0 ? 0.7 : 0.35}"/>`
  }).join('')
  return `<svg class="astro" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id="astro-fog" cx="50%" cy="58%" r="55%"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".16"/><stop offset=".55" stop-color="#b07ae0" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="astro-copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0a0"/><stop offset=".5" stop-color="#c9952f"/><stop offset="1" stop-color="#8a5a18"/></linearGradient>
      <linearGradient id="astro-flow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd27a" stop-opacity="0"/><stop offset=".5" stop-color="#fff3c8" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="50" rx="48" ry="29" fill="url(#astro-fog)"/>
    <ellipse cx="50" cy="50" rx="47" ry="28.4" fill="none" stroke="#c9952f" stroke-opacity=".35" stroke-width="1.1" vector-effect="non-scaling-stroke"/>
    <ellipse cx="50" cy="50" rx="44.6" ry="26.3" fill="none" stroke="url(#astro-copper)" stroke-opacity=".8" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
    <ellipse cx="50" cy="50" rx="43.4" ry="25.4" fill="none" stroke="#ffd27a" stroke-opacity=".22" stroke-width=".6" vector-effect="non-scaling-stroke"/>
    <ellipse cx="50" cy="50" rx="40.4" ry="23" fill="none" stroke="#c9952f" stroke-opacity=".28" stroke-width=".7" stroke-dasharray="1.6 3.2" vector-effect="non-scaling-stroke"/>
    ${ticks}${dots}${runes}
    <ellipse class="flow" cx="50" cy="50" rx="44.6" ry="26.3" fill="none" stroke="url(#astro-flow)" stroke-width="2.2" stroke-dasharray="14 118" vector-effect="non-scaling-stroke"/>
  </svg>`
}

function legend(windows: { round: number; indices: number[] }[], book: CardView[]) {
  if (!windows?.length || windows.length < 2) return ''
  const shown = windows.slice(0, 4)
  const more = windows.length - shown.length
  const names = (w: { round: number; indices: number[] }) => w.indices.map((i) => book[i]?.name ?? '').filter(Boolean).join('、')
  return `<span class="sb-rounds" role="list" aria-label="每回合入窗">${shown
    .map(
      (w) =>
        `<span class="r${w.round === 1 ? ' first' : ''}" role="listitem" tabindex="0" data-round-legend="${w.round}" data-tip="第 ${w.round} 回合入窗｜${esc(
          names(w) + (w.round === 1 ? '。首窗：开局就能打出的牌。' : '。轮转后窗口向前滑动。'),
        )}"><i>${w.round}</i></span>`,
    )
    .join('')}${more > 0 ? `<span class="r more" data-tip="另有 ${more} 轮｜法术书较长时，轮转窗口会继续向后推进。">+${more}</span>` : ''}</span>`
}

/** 长书仍展示完整的环，横向索引为后排、重叠位置保留独立触点。 */
function orderIndex(s: NonNullable<GameView['study']>, picking: boolean) {
  if (s.book.length <= 8 || G.strict) return ''
  const selected = s.bookSelected?.bookIndex
  const buttons = s.book.map((c, i) => {
    const action = picking ? 'select:' + c.uid : 'study:pick-book:' + c.uid
    const name = '第 ' + (i + 1) + ' 张 · ' + c.name
    return `<button data-i="${i}" class="sb-locator" aria-pressed="${i === selected}"
      ${actAttrs(action, c.disabled, name)} ${glyphTip(name, effects(c), c.effect)}>
      ${art(c.baseName)}<b>${i + 1}</b></button>`
  }).join('')
  const move = !picking && selected != null
    ? `<button data-ui="book-place" data-from="${selected}" aria-pressed="false"
         ${tip('移动第 ' + (selected + 1) + ' 张｜点移位，再点目标编号。')}>移位</button>` : ''
  return `<nav class="sb-order" aria-label="按书序选牌">
    <button data-ui="book-prev" aria-label="向前翻页">‹</button>
    <div class="sb-strip" data-scroll="book-index">${buttons}</div>
    <button data-ui="book-next" aria-label="向后翻页">›</button>${move}</nav>`
}

function ring(s: GameView['study'] & {}, picking: boolean, drop?: number) {
  const win = new Set(s.startingWindowIndices)
  const pct = Math.min(100, (s.used / Math.max(1, s.capacity)) * 100)
  const cards = s.book
    .map((c, i) => {
      const sel = s.bookSelected?.uid === c.uid || (s.fusionPreview && s.fusionPreview.material.uid === c.uid)
      const action = picking ? 'select:' + c.uid : 'study:pick-book:' + c.uid
      const rounds = s.roundWindows.filter((r) => r.indices.includes(i)).map((r) => r.round + ':' + r.indices.join(','))
      const hot = miniSpot(c, action)
      return `<div class="rc ${win.has(i) ? 'win' : ''} ${sel ? 'sel' : ''}${hot ? ' tg-spot' : ''}${drop === i ? ' tg-drop' : ''}" data-i="${i}" data-rounds="${esc(rounds.join('|'))}" style="${elVars(c.element)}">${studyCard(c, action, i + 1)}${drop === i ? '<i class="tg-droptag" aria-hidden="true">▼ 拖到这里</i>' : ''}</div>`
    })
    .join('')
  const index = orderIndex(s, picking)
  return `<section class="sb-ring${index ? ' indexed-book' : ''}" data-ring data-n="${s.book.length}" aria-label="法术书顺位环，可拖动改顺位">
    <header class="sb-cap"><b aria-live="polite">法术书</b><span class="pages ${s.used > s.capacity ? 'over' : ''}"><i style="width:${pct}%"></i></span><em>${s.used} / ${s.capacity} 页</em><small>首窗 ${s.windowWidth} 张 · 拖动改顺位</small>${legend(s.roundWindows, s.book)}</header>
    ${astrolabe()}
    <div class="rc-host" data-rounds="${esc(JSON.stringify(s.roundWindows.map((r) => r.indices)))}">
      <svg class="ribbons" aria-hidden="true"><g data-ribbons></g></svg>
      ${cards || '<p class="sb-empty">法术书尚空：把藏卷拖进来或点「装入法术书」</p>'}
      <svg class="ribbons marks" aria-hidden="true"><g data-ribbon-marks></g></svg>
      <i class="drop-mark" aria-hidden="true"></i>
    </div>${index}
  </section>`
}

/** 融合角标的色调：加强 / 新增增益为翠绿，削弱 / 新增代价为珊瑚红 */
const isGood = (s: FusionBadgeTone) => s === 'buff' || s === 'new_good'
const isBad = (s: FusionBadgeTone) => s === 'nerf' || s === 'new_bad'
const stCls = (s: FusionBadgeTone) => (isGood(s) ? 'st-good' : isBad(s) ? 'st-bad' : '') + (s.startsWith('new') ? ' st-new' : '')
const fzBadge = (text: string | undefined, s: FusionBadgeTone) =>
  text ? `<sup class="fz-badge ${isGood(s) ? 'good' : isBad(s) ? 'bad' : ''}">${esc(text)}</sup>` : ''
const RES_META: Record<FusionResourceItem['key'], [Parameters<typeof glyphIcon>[0], string, string]> = {
  cost: ['mana', '魔力', '排入法术时扣除的魔力，下回合重置。'],
  pages: ['page', '页数', '占据法术书的页数，越多越难装下。'],
  fatigue: ['fatigue', '疲劳', '反复融合使正收益衰减；每层还会多占一页。'],
}
function fusionResources(f: FusionPreviewView, p: CardView) {
  const list: FusionResourceItem[] = f.finalResources ?? [
    { key: 'cost', value: p.cost, delta: 0, tone: 'unchanged' },
    { key: 'pages', value: p.pages, delta: 0, tone: 'unchanged' },
    ...(p.fatigue ? [{ key: 'fatigue' as const, value: p.fatigue, delta: 0, tone: 'unchanged' as const }] : []),
  ]
  return list
    .map((r) => {
      const [icon, name, rule] = RES_META[r.key]
      const change = r.delta ? `融合前 ${r.value - r.delta} → 融合后 ${r.value}（${isGood(r.tone) ? '加强' : isBad(r.tone) ? '代价' : '变化'}）。` : '融合前后不变。'
      return `<span class="fz-r ${r.key} ${stCls(r.tone)}" tabindex="0"${tipAttr(name + ' ' + r.value, change + rule)}>${glyphIcon(icon)}<b>${r.value}</b>${fzBadge(r.badge, r.tone)}</span>`
    })
    .join('')
}
function fusionTokens(f: FusionPreviewView, p: CardView, onlyChanged = false) {
  const list = (f.finalTokens ?? p.effectTokens.map((t): FusionTokenItem => ({ ...t, status: 'unchanged' }))).filter((t) => !onlyChanged || t.status !== 'unchanged')
  if (!list.length) return ''
  return `<span class="cf-tokens fx ${onlyChanged ? 'chg' : 'big'}">${list
    .map((t) => {
      const change = t.beforeValue
        ? `融合前 ${t.beforeValue} → 融合后 ${t.value}。`
        : t.status === 'new_good'
          ? '融合新增的效果。'
          : t.status === 'new_bad'
            ? '融合新增的代价。'
            : ''
      return `<span class="cf-tok ${t.tone ?? ''} ${stCls(t.status)}" tabindex="0"${tipAttr(t.label, change + t.tip)}>${glyphIcon(t.icon)}<b>${esc(t.value || t.label)}</b>${fzBadge(t.deltaBadge, t.status)}</span>`
    })
    .join('')}</span>`
}
function fusionMix(f: FusionPreviewView, p: CardView) {
  const list = f.finalMix ?? p.mixParts.map((m): FusionMixItem => ({ ...m, delta: 0, status: 'unchanged' }))
  return `<p class="cf-mix fz-mix">${list
    .map((m) => {
      const before = +(m.pct - m.delta).toFixed(1)
      const head = m.delta ? `${m.element} ${before ? before + '%' : '无'} → ${m.pct}%` : `${m.element} ${m.pct}%`
      const body = m.status === 'new_good' ? '融合新增的元素。' : m.delta > 0 ? '占比升高。' : m.delta < 0 ? '占比降低。' : '占比不变。'
      return `<span class="part ${stCls(m.status)}" tabindex="0"${tipAttr(head, body + '主导元素决定本牌的系别与主要属性。')}>${elementBadge(m.element)}<b>${m.pct}%</b>${fzBadge(m.deltaBadge, m.status)}</span>`
    })
    .join('')}</p>`
}

const CIRCLED_SLOTS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫']
const slotMark = (idx: number) => CIRCLED_SLOTS[idx] ?? String(idx + 1)

/** 融合锁定提示：魔力之地顶栏已显示剩余额度，面板内仅在常规整备时提示锁定 */
function fuseNote(s: NonNullable<GameView['study']>) {
  if (s.inSanctuary) return ''
  return `<span class="sb-flock" title="常规整备可以自由调序与加点；融合只能在地图上的「魔力之地」进行">仅限魔力之地融合 · 当前可预览</span>`
}

function studyFuseActionHint(f: FusionPreviewView, s: NonNullable<GameView['study']>, disabled?: string): string {
  const matName = f.material.name
  const matSrc =
    f.material.bookIndex !== undefined ? `书${slotMark(f.material.bookIndex)}·${matName}` : `藏·${matName}`
  const destIdx = f.resultBookIndex !== undefined ? f.resultBookIndex : f.willOverflow ? -1 : (f.base.bookIndex ?? -1)
  const dest = f.willOverflow
    ? '超容，成品将收入藏卷'
    : destIdx >= 0
      ? `成品入书${slotMark(destIdx)}`
      : '成品留在藏卷'
  const baseLine = `消耗 ${matSrc}，${dest}`
  if (!disabled) return `<span class="sb-fdest">${esc(baseLine)}</span>`
  let fix = disabled
  if (!s.inSanctuary) fix = '需前往地图上的「魔力之地」才能确认融合'
  else if (disabled.includes('借阅')) fix = '借阅试读牌不可融合，请改选其他牌'
  else if (disabled.includes('次') || disabled.includes('用完')) fix = '本站融合次数已用完，离开后到下座魔力之地继续'
  else if (disabled.includes('超容') || disabled.includes('容量')) fix = '请先将旧页移入藏卷腾出书容，或直接融合入藏'
  return `<span class="sb-fdest">${esc(baseLine)}</span><span class="sb-ffix">${esc(fix)}</span>`
}

function fusionPanel(f: FusionPreviewView | undefined, v: GameView, picking: boolean) {
  const fuse = v.choices.find((c) => c.id === 'book:fuse')
  const mat = v.choices.find((c) => c.id === 'book:material')
  const note = fuseNote(v.study!)
  const lockCls = v.study!.inSanctuary ? ' in-sanctuary' : ' locked'
  const tools = `<div class="sb-ftools">${f ? actBtn('study:swap-fusion', '⇄ 互换主材', 'ghost sm', gate('study:swap-fusion'), '互换主材与材料') : ''}${
    mat ? actBtn('book:material', picking ? '取消书内融合' : '书内双牌融合', 'ghost sm', gate('book:material', mat.disabled)) : ''
  }</div>`
  if (!f) {
    const inner = `<header><div class="sb-fhead-row"><h3>融合</h3>${note}</div>${tools}</header>
      <p class="sb-empty">${picking ? '在左环上再点一张牌作为材料' : '点选左环主牌与右侧藏卷材料，可预览融合'}</p>`
    if (!v.study!.inSanctuary && !picking) {
      return `<details class="sb-fuse-fold"><summary>预览融合 ▾</summary><section class="sb-fuse empty${lockCls}" aria-label="融合预览">${inner}</section></details>`
    }
    return `<section class="sb-fuse empty${lockCls}" aria-label="融合预览">${inner}</section>`
  }
  const pairKey = `${f.base.uid}:${f.material.uid}`
  const head = `${esc(f.base.name)} <i>＋</i> ${esc(f.material.name)}${f.product ? ` <i>→</i> <b>${esc(f.product.name)}</b>` : ''}`
  if (!f.valid || !f.product)
    return `<section class="sb-fuse bad${lockCls}" data-fuse-pair="${esc(pairKey)}" aria-label="融合预览"><header><div class="sb-fhead-row"><h3>融合</h3>${note}</div>${tools}</header>
      <p class="sb-pair">${head}</p><p class="sb-reason">无法融合：${esc(f.reason ?? '配方不成立')}</p></section>`
  // 直接展示最终成品：左栏牌面 + 正下方构成，右栏资源角标、放大的最终效果与确认栏
  const p = f.product
  const main =
    p.effectMode === 'icons'
      ? `<div class="fz-main icons">${fusionTokens(f, p)}</div>`
      : `<div class="fz-main text ${p.readableEffect.length > 72 ? 'xl' : p.readableEffect.length > 52 ? 'lg' : ''}">${
          f.isCreation ? '' : fusionTokens(f, p, true)
        }${p.handleTokens?.length ? `<span class="cf-badges">${p.handleTokens.map((t) => `<span class="cf-tok sm handle" tabindex="0"${tipAttr(t.label, t.tip)}>${glyphIcon(t.icon)}<b>${esc(t.value || t.label)}</b></span>`).join('')}</span>` : ''}<p class="cf-read">${richText(p.readableEffect)}</p></div>`
  return `<section class="sb-fuse ${f.isCreation ? 'creation' : ''}${lockCls}" data-fuse-pair="${esc(pairKey)}" style="${elVars(p.element)}" aria-label="融合预览">
    <header><div class="sb-fhead-row"><h3>${f.isCreation ? '<span class="alch">✦ 炼金创造</span>' : '融合'}</h3><p class="sb-pair">${head}</p></div>${tools}</header>
    <div class="sb-fbody">
      <div class="sb-fleft"><div class="sb-face">${studyCard(p)}</div>${fusionMix(f, p)}</div>
      <div class="sb-fright">
        <p class="fz-res">${stamp(p.tier, p.baseName)}${fusionResources(f, p)}</p>
        ${main}
        <footer>${note}${studyFuseActionHint(f, v.study!, fuse?.disabled)}<span class="proj ${f.willOverflow ? 'over' : ''}">融合后 ${f.projectedPages} / ${f.capacity} 页${f.willOverflow ? ' · 超容' : ''}</span>
          ${fuse ? actBtn('book:fuse', f.isCreation ? '确认炼成' : '确认融合', 'gold', fuse.disabled) : ''}</footer>
      </div>
    </div>
  </section>`
}

function shelf(s: GameView['study'] & {}, picking: boolean) {
  const cards = s.collection
    .map((c) => {
      const sel = s.collectionSelected?.uid === c.uid
      const action = picking ? 'select:' + c.uid : 'study:pick-col:' + c.uid
      return `<div class="sc ${sel ? 'sel' : ''}${miniSpot(c, action) ? ' tg-spot' : ''}">${studyCard(c, action)}</div>`
    })
    .join('')
  return `<section class="sb-shelf" data-shelf aria-label="藏卷，可拖入法术环装进法术书">
    <header><b>藏卷</b><em>${s.collection.length} 张</em><small>点选细看 · 拖入法术环</small>
      <button class="sb-btn ghost sm" type="button" data-ui="shelf-prev" aria-label="上一页">◀</button><button class="sb-btn ghost sm" type="button" data-ui="shelf-next" aria-label="下一页">▶</button></header>
    <div class="sc-strip" data-scroll="shelf">${cards || '<p class="sb-empty">尚无藏卷：战后拾遗的牌会收在这里</p>'}</div>
  </section>`
}

const GUIDE_STEPS = ['冥想', '进书房', '加点', '调序', '普通融合', '变体融合', '装入仪式', '返回魔泉']
/** 书房顶栏的极简进度：当前站标 + 进度点；完整讲解与指令在锚定气泡里 */
function guideStrip(g: NonNullable<GameView['tutorialGuide']>) {
  const at = g.subStep ?? 1
  const total = g.subTotal ?? GUIDE_STEPS.length
  return `<div class="sb-guide" role="note" aria-label="${esc(g.badge)} 第 ${at} / ${total} 步：${esc(GUIDE_STEPS[at - 1] ?? '')}">
    <b class="sb-gbadge">${esc(g.badge)} · ${esc(g.title.split(' · ')[0])}</b>
    <ol class="sb-gsteps">${GUIDE_STEPS.slice(0, total).map(
      (t, i) => `<li class="${i + 1 < at ? 'done' : i + 1 === at ? 'cur' : 'todo'}"${i + 1 === at ? ' aria-current="step"' : ''} title="${t}"><i>${i + 1 < at ? '✓' : i + 1}</i>${i + 1 === at ? `<span>${t}</span>` : ''}</li>`,
    ).join('')}</ol>
  </div>`
}

export function studyScreen(v: GameView, backdrop: string) {
  const s = v.study!
  const g = v.tutorialGuide?.active ? v.tutorialGuide : undefined
  G.on = !!g
  G.strict = !!g?.strict
  G.hl = new Set(g?.highlightActions ?? [])
  G.step = g?.stepId ?? ''
  const drop = g?.stepId === 'study:book' ? g.highlightDropIndex : undefined
  const mat = v.choices.find((c) => c.id === 'book:material')
  const picking = !!mat && mat.label.startsWith('取消')
  const map = v.choices.find((c) => c.id === 'map') as Choice | undefined
  const b = s.bookSelected
  const bi = b?.bookIndex ?? -1
  const leftActs = b
    ? actBtn('book:move:' + bi + '-' + (bi - 1), '←', 'ghost sq', gate('book:move:' + bi + '-' + (bi - 1), bi <= 0 ? '已在最前' : undefined, 'book:up'), '向前一位', 'book:up') +
      actBtn('book:move:' + bi + '-' + (bi + 1), '→', 'ghost sq', gate('book:move:' + bi + '-' + (bi + 1), bi >= s.book.length - 1 ? '已在最后' : undefined, 'book:down'), '向后一位', 'book:down') +
      actBtn('book:remove:' + b.uid, '移入藏卷', 'ghost', gate('book:remove:' + b.uid))
    : ''
  const c = s.collectionSelected
  const rightActs = c ? actBtn('book:add:' + c.uid, '装入法术书', 'gold', gate('book:add:' + c.uid, undefined, 'book:add'), undefined, 'book:add') : ''
  const msg = `<p class="sb-msg" role="status">${esc(v.message || '顺位决定每回合入窗的手牌：前 ' + s.windowWidth + ' 张为首回合')}</p>`
  return `${backdrop}<div class="scr study" data-scroll="study"><div class="sb-canvas${g ? ' tg' : ''}" data-study data-tg-strict="${g?.strict ? '1' : ''}" data-tg-step="${esc(g?.stepId ?? '')}" data-tg-drop="${drop ?? ''}">
    <header class="sb-top${g ? ' tg' : ''}">
      <h1 tabindex="0" data-tip="四枚法印｜咒可重复施放，通常逐次涨费。术每张每回合一次。式每回合共用一次。阵通常整场只能展开一个。">法师书房 ⓘ</h1>
      <span class="sb-points ${s.points ? 'on' : ''}">成长点 <b>${s.points}</b></span>
      ${s.inSanctuary ? `<span class="sb-sanct${s.fusesLeft ? '' : ' none'}">魔力之地 · 剩余融合 <b>${s.fusesLeft ?? 0}</b>/${s.fusesMax ?? 2} 次（离开不结转）</span>` : ''}
      ${g ? guideStrip(g) : msg}
      ${map ? `<span class="sb-exit">${map.disabled && !g ? `<em class="why">${esc(map.disabled)}</em>` : ''}${actBtn('map', esc(map.label) + ' ▸', 'gold big', map.disabled)}</span>` : ''}
    </header>
    <div class="sb-book">
      <section class="sb-page left">
        ${showcase('book', b, leftActs, '点法术环上的牌查看详情', s.inSanctuary)}
        ${ring(s, picking, drop)}
        ${stats(s)}
      </section>
      <section class="sb-page right">
        ${!s.inSanctuary && !c ? shelf(s, picking) + showcase('collection', c, rightActs, '点藏卷牌查看详情或拖入书环', s.inSanctuary) : showcase('collection', c, rightActs, '点藏卷牌查看详情', s.inSanctuary) + shelf(s, picking)}
        ${fusionPanel(s.fusionPreview, v, picking)}
      </section>
    </div>
  </div></div>`
}
