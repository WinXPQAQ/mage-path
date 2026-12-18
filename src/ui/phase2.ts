import type {
  ActiveGiftBadgeView,
  BonusClaimView,
  CardView,
  DetourOfferView,
  GameView,
  GiftArrayPendingView,
  GiftCruciblePendingView,
  GiftHandlePendingView,
  GiftOathPendingView,
  GiftOfferView,
  LendingFolderSanctuaryView,
  RealmCandidateView,
  SealRedeemView,
} from '../game/types'
import { cleanPlayerText } from '../game/gifts'
import { BITMAP_BACKDROPS, BITMAP_CARDS } from './art/bitmapManifest'
import { elementBadge, glyphIcon } from './art/glyphs'
import { realmPlate } from './art/realmPlate'
import { bookPortrait } from './bookEntrance'
import { cardFaceHtml, elVars, esc, svgUrl } from './cardViews'
import { art, tip } from './spellFace'

const plate = (el: string) => svgUrl(`plate:${el}`, () => realmPlate(el))
const scenic = (el: string) => BITMAP_BACKDROPS[el as keyof typeof BITMAP_BACKDROPS]?.url ?? plate(el)

const HOME_SVG =
  '<svg class="mk-sk" viewBox="0 0 48 48" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 23 24 7l18 16M11 19v21h9V28h8v12h9V19"/></svg>'

const COMPASS_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6" fill="currentColor" opacity=".32"/></svg>'

const BOOK_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5h11a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 0 5 22V4.5Z"/><path d="M5 18.5A2.5 2.5 0 0 1 7.5 16h11"/></svg>'

const CROWN_SVG =
  '<svg class="p2-ico" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 15.5h14l1-9-4.5 3.5L10 4.5 6.5 10 2 6.5l1 9Z"/></svg>'

const RIFT_SVG =
  '<svg class="p2-ico" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5c3.2 2.2 4.8 4.8 4.8 7.5S13.2 15.3 10 17.5C6.8 15.3 5.2 12.7 5.2 10S6.8 4.7 10 2.5Z"/><circle cx="10" cy="10" r="1.9" fill="currentColor" stroke="none"/></svg>'

const PARTNER_SVG =
  '<svg class="p2-partner-ico" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="currentColor"><path d="M8 1.5 9.7 6.3 14.5 8 9.7 9.7 8 14.5 6.3 9.7 1.5 8 6.3 6.3Z"/></svg>'

const MANA_ICO =
  '<svg class="p2-stat-ico" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="currentColor"><path d="M8 1.4 13.4 8 8 14.6 2.6 8Z"/></svg>'

const PAGE_ICO =
  '<svg class="p2-stat-ico" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 2.2h6l2.8 2.8v8.8H4V2.2Z"/><path d="M9.8 2.2v3h3"/></svg>'

const STATUS_BADGE: Record<RealmCandidateView['headlineStatus'], { cls: string; text: string }> = {
  ready: { cls: 'ready', text: '现可合' },
  seek: { cls: 'seek', text: '可寻材料' },
  owned: { cls: 'owned', text: '已有成品' },
  drop: { cls: 'drop', text: '本域产出' },
}

const GIFT_GLYPHS: Record<GiftOfferView['id'], string> = {
  handle_scroll:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h11a2 2 0 0 1 2 2v11a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2V7a3 3 0 0 1 3-3Z"/><path d="M9 9h6M9 13h4"/><path d="M16 14.5 17 17l2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z" fill="currentColor" stroke="none"/></svg>',
  dual_manuscript:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="8.5" cy="12" r="4.5"/><circle cx="15.5" cy="12" r="4.5"/><path d="M12 8.7v6.6"/></svg>',
  element_oath:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 19.5 7.5 19.5 16.5 12 21 4.5 16.5 4.5 7.5"/><circle cx="12" cy="12" r="3" fill="currentColor" opacity=".35"/></svg>',
  borrow_page:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3"/><path d="M20 16H7l3 3"/><rect x="4" y="11" width="5" height="3" rx="1" fill="currentColor" opacity=".35" stroke="none"/><rect x="15" y="10" width="5" height="3" rx="1" fill="currentColor" opacity=".55" stroke="none"/></svg>',
  realm_rubbing:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12a4 4 0 0 1 8 0"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M8 16h8"/></svg>',
  lending_folder:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M8 13h8M8 16h5"/></svg>',
  harsh_exam:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v13"/><path d="M9.5 6.5 12 3l2.5 3.5"/><path d="M7.5 14h9"/><path d="M12 16v5"/><path d="M10 21h4"/></svg>',
  blood_ink:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5C12 3.5 6 10.2 6 14.5a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z" fill="currentColor" opacity=".25"/><path d="M12 3.5C12 3.5 6 10.2 6 14.5a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z"/><path d="M11 11.5 9.5 15h3l-1 3.5"/></svg>',
  borrowed_array:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><polygon points="12 5 18 15.5 6 15.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>',
  rejection_seal:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="m12 6.5 3.8 5.5-3.8 5.5-3.8-5.5L12 6.5Z" fill="currentColor" opacity=".28"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>',
  flawed_crucible:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6M10 4v4.5L5.5 17a2.2 2.2 0 0 0 2 3h9a2.2 2.2 0 0 0 2-3L14 8.5V4"/><path d="M8 15h8"/></svg>',
  old_star_chart:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/><polygon points="12 7.5 14.2 12 12 16.5 9.8 12" fill="currentColor" opacity=".4"/></svg>',
}

function giftArtUrl(o: GiftOfferView): string {
  if (o.artBackdrop) return scenic(o.artBackdrop)
  if (o.artBaseName && BITMAP_CARDS[o.artBaseName]) return BITMAP_CARDS[o.artBaseName]
  return BITMAP_CARDS['奥术飞弹'] ?? ''
}

function formatShortCopy(text: string, highlight?: string): string {
  if (!highlight) return esc(text)
  const idx = text.indexOf(highlight)
  if (idx < 0) return esc(text)
  return `${esc(text.slice(0, idx))}<em class="p2-cost-hl">${esc(highlight)}</em>${esc(text.slice(idx + highlight.length))}`
}

function cardCostPills(c: Pick<CardView, 'cost' | 'pages'>): string {
  return `<span class="p2-cp" aria-label="${c.cost}费 ${c.pages}页"><i class="m">${MANA_ICO}${c.cost}</i><i class="p">${PAGE_ICO}${c.pages}</i></span>`
}

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫']
const circledSlot = (idx?: number) =>
  idx !== undefined ? (CIRCLED_NUMS[idx] ?? String(idx + 1)) : ''

const HANDLE_INCREMENT_NOTES: Record<string, string> = {
  穿魂咒: '直伤无视格挡，+0页',
  二重唱: '同拍连发2次，费翻倍',
  蔓延: '减半，后两轮各重放',
  瞬光引: '获得快速，不占拍位',
  回响律: '同系连放效果+50%',
  扩域环: '改全体，副目标75%',
  聚能核: '全数值×1.6，过载2',
  回溯印: '下回合优先留窗',
}

export function conciseEffect(c: Pick<CardView, 'shortEffect' | 'readableEffect' | 'effect'>, maxLen = 18): string {
  const raw = cleanPlayerText((c.shortEffect || c.readableEffect || c.effect || '').trim())
  if (!raw) return ''
  const clauses = raw
    .split(/\s*[·；。]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!clauses.length) return raw
  let out = clauses[0]
  if (out.length > maxLen && /[，,]/.test(out)) {
    const firstPart = out.split(/[，,]/)[0]?.trim()
    if (firstPart && firstPart.length >= 4) out = firstPart
  }
  for (let i = 1; i < clauses.length; i++) {
    const next = `${out} · ${clauses[i]}`
    if (next.length <= maxLen) out = next
    else break
  }
  return out
}

function miniCardChip(c: CardView, idx?: number, inWindow = false) {
  return `<span class="p2-mini-card${inWindow ? ' in-win' : ''}" data-el="${c.element}" ${tip(`${c.name} · ${c.tier}｜${c.cost}费 ${c.pages}页 · ${cleanPlayerText(c.readableEffect || c.effect)}`)}>${
    idx !== undefined ? `<i class="p2-idx">${idx + 1}</i>` : ''
  }${art(c.baseName)}<b>${esc(c.name)}</b><small>${c.cost}费·${c.pages}页</small></span>`
}

function windowCompareHtml(before: string[][], after: string[][]) {
  const fmt = (wins: string[][]) =>
    wins
      .map(
        (w, idx) =>
          `<span class="p2-win-chip"><em>第${idx + 1}窗</em>${w.length ? w.map((n) => `<b>${esc(n)}</b>`).join('<i>·</i>') : '<b>空</b>'}</span>`,
      )
      .join('')
  return `<div class="p2-win-compare">
    <div><small>原首两窗</small><div class="p2-win-row">${fmt(before)}</div></div>
    <div><small>换装后首两窗</small><div class="p2-win-row after">${fmt(after)}</div></div>
  </div>`
}

function handlePendingPanel(v: GameView, pending: GiftHandlePendingView): string {
  const preview = pending.preview
  const used = v.gift!.bookPreview.used
  const cap = preview?.capacity ?? v.gift!.bookPreview.capacity
  const proj = preview?.projectedPages ?? used
  const hosts = pending.hosts
    .map((h) => {
      const selected = h.uid === pending.selectedBaseUid
      const loc = h.bookIndex !== undefined ? circledSlot(h.bookIndex) : '藏'
      return `<button type="button" class="p2-chip-btn${selected ? ' on' : ''}" data-action="gift:handle-base:${esc(h.uid)}" aria-pressed="${selected}" style="${elVars(h.element)}" ${tip(`${h.name}｜${h.bookIndex !== undefined ? `书内第 ${h.bookIndex + 1} 张` : '藏卷'} · ${h.cost}费 ${h.pages}页 · ${cleanPlayerText(h.readableEffect || h.effect)}`)}>
        <span class="p2-chip-art">${art(h.baseName)}</span>
        <span class="p2-chip-meta"><b>${esc(h.name)}</b>${cardCostPills(h)}</span>
        <em class="p2-loc-dot ${h.bookIndex !== undefined ? 'in' : 'col'}" aria-label="${h.bookIndex !== undefined ? `书内第 ${h.bookIndex + 1} 张` : '藏卷'}">${loc}</em>
      </button>`
    })
    .join('')

  const baseCard = preview?.base
  const prodCard = preview?.product
  const selectedHost = pending.hosts.find((h) => h.uid === pending.selectedBaseUid)
  const baseLocTag =
    selectedHost?.bookIndex !== undefined ? `书${circledSlot(selectedHost.bookIndex)}` : '藏'
  const handleGain = HANDLE_INCREMENT_NOTES[pending.handleCard.baseName] ?? ''
  const formulaHtml =
    preview?.valid && baseCard && prodCard
      ? `<div class="p2-formula-strip">
          <span class="p2-mini-tile" style="${elVars(baseCard.element)}"><em class="p2-tile-loc ${selectedHost?.bookIndex !== undefined ? 'in' : 'col'}">${baseLocTag}</em>${art(baseCard.baseName)}<b>${esc(baseCard.name)}</b></span>
          <i class="p2-op" aria-hidden="true">＋</i>
          <span class="p2-mini-tile scroll" style="${elVars(pending.handleCard.element)}">${art(pending.handleCard.baseName)}<b>${esc(pending.handleCard.name)}</b></span>
          <i class="p2-op" aria-hidden="true">→</i>
          <span class="p2-mini-tile prod" style="${elVars(prodCard.element)}">${art(prodCard.baseName)}<b>${esc(prodCard.name)}</b>${cardCostPills(prodCard)}</span>
        </div>${handleGain ? `<p class="p2-handle-gain"><b>新增</b><span>${esc(handleGain)}</span></p>` : ''}`
      : ''

  const compactWarn = !pending.canConfirm
    ? '单牌超容，请仅入藏'
    : preview?.willOverflow
      ? '超容，成品入藏'
      : ''

  const diffs = (preview?.diffs ?? [])
    .filter((d) => d.before !== d.after)
    .map(
      (d) =>
        `<li class="${d.tone}"><span>${esc(cleanPlayerText(d.label))}</span><b>${esc(d.before)} → ${esc(d.after)}</b></li>`,
    )
    .join('')

  const detailDialog = `<dialog class="p2-dialog p2-detail-dialog" data-p2-dialog="pending-detail" aria-label="批注卷轴融合详情">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>批注卷轴 · 「${esc(pending.handleCard.name)}」</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭详情">×</button>
      </header>
      <p class="p2-dialog-lead">${esc(cleanPlayerText(pending.handleCard.materialEffect))} 若选「暂不融合」，卷轴直接收入藏卷，放弃本次免费融合。</p>
      ${
        preview?.valid && prodCard
          ? `<div class="p2-fuse-cards">
              <div class="p2-fuse-slot"><small>原主牌</small><span class="sb-face">${cardFaceHtml({ ...preview.base, castCount: 0, disabled: undefined })}</span></div>
              <span class="p2-fuse-arrow" aria-hidden="true">＋</span>
              <div class="p2-fuse-slot"><small>批注卷轴</small><span class="sb-face">${cardFaceHtml({ ...pending.handleCard, castCount: 0, disabled: undefined })}</span></div>
              <span class="p2-fuse-arrow" aria-hidden="true">→</span>
              <div class="p2-fuse-slot product"><small>融合预览</small><span class="sb-face">${cardFaceHtml({ ...prodCard, castCount: 0, disabled: undefined })}</span></div>
            </div>`
          : ''
      }
      ${diffs ? `<ul class="p2-diffs">${diffs}</ul>` : ''}
      ${pending.confirmWarning ? `<p class="p2-warn">${esc(pending.confirmWarning)}</p>` : ''}
    </div>
  </dialog>`

  return `<section class="p2-modal-card" aria-label="批注卷轴融合预览">
    <header class="p2-modal-head">
      <div class="p2-modal-title">
        <h2>批注卷轴</h2>
      </div>
      <div class="p2-modal-tools">
        <button type="button" class="p2-ico-btn" data-p2-open="pending-detail" aria-label="查看完整预览">?</button>
        <button type="button" class="p2-x-btn" data-action="gift:cancel" aria-label="取消返回">×</button>
      </div>
    </header>
    ${formulaHtml}
    <div class="p2-sec-bar">
      <span>选主牌</span>
      <span class="p2-cap-inline${preview?.willOverflow ? ' over' : ''}">${PAGE_ICO} <b>${used}→${proj}/${cap}</b></span>
    </div>
    <div class="p2-chip-grid">${hosts}</div>
    ${compactWarn ? `<p class="p2-warn compact">${esc(compactWarn)}</p>` : ''}
    <footer class="p2-modal-foot">
      <button type="button" class="p2-alt-btn" data-action="gift:handle-keep" ${tip('暂不融合｜卷轴直接收入藏卷，放弃本次免费融合。')}>暂不融合</button>
      <button type="button" class="p2-pick-btn" data-action="gift:handle-confirm"${pending.canConfirm ? '' : ' aria-disabled="true"'}>确认融合</button>
    </footer>
    ${detailDialog}
  </section>`
}

function oathPendingPanel(pending: GiftOathPendingView): string {
  const swapSet = new Set(pending.replaceUids)
  const bookToggleList = pending.bookCards
    .map((c) => {
      const out = swapSet.has(c.uid)
      return `<button type="button" class="p2-chip-btn${out ? ' swap-out' : ''}" data-action="${esc(c.id)}" aria-pressed="${out}" style="${elVars(c.element)}" ${tip(`${c.name}｜书内第 ${(c.bookIndex ?? 0) + 1} 张 · ${c.cost}费 ${c.pages}页 · 点击切换留书或换下入藏`)}>
        <span class="p2-chip-art">${art(c.baseName)}</span>
        <span class="p2-chip-meta"><b>${esc(c.name)}</b>${cardCostPills(c)}</span>
        ${out ? '<em class="p2-out-mark">换</em>' : ''}
      </button>`
    })
    .join('')

  const detailDialog = `<dialog class="p2-dialog p2-detail-dialog" data-p2-dialog="pending-detail" aria-label="元素专精契详情">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>元素专精契 · ${esc(pending.element)}系</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭详情">×</button>
      </header>
      <p class="p2-dialog-lead">确认前不改原书；换下旧页完好保留在藏卷，也可直接选择「仅入藏」。</p>
      <div class="p2-fuse-cards">
        <div class="p2-fuse-slot product"><small>新增【式】</small><span class="sb-face">${cardFaceHtml({ ...pending.ritual, castCount: 0, disabled: undefined })}</span></div>
        <span class="p2-fuse-arrow" aria-hidden="true">＋</span>
        <div class="p2-fuse-slot product"><small>新增【咒】</small><span class="sb-face">${cardFaceHtml({ ...pending.cantrip, castCount: 0, disabled: undefined })}</span></div>
      </div>
      ${windowCompareHtml(pending.beforeWindows, pending.afterWindows)}
      ${pending.confirmWarning ? `<p class="p2-warn">${esc(pending.confirmWarning)}</p>` : ''}
    </div>
  </dialog>`

  return `<section class="p2-modal-card" aria-label="元素专精契预览">
    <header class="p2-modal-head">
      <div class="p2-modal-title">
        <h2>元素专精契</h2>
      </div>
      <div class="p2-modal-tools">
        <button type="button" class="p2-ico-btn" data-p2-open="pending-detail" aria-label="查看完整卡面与首两窗">?</button>
        <button type="button" class="p2-x-btn" data-action="gift:cancel" aria-label="取消返回">×</button>
      </div>
    </header>
    <div class="p2-gain-pair">
      <div class="p2-gain-tile" style="${elVars(pending.ritual.element)}" ${tip(`${pending.ritual.name}｜${pending.ritual.cost}费 ${pending.ritual.pages}页 · ${cleanPlayerText(pending.ritual.readableEffect || pending.ritual.effect)}`)}>
        <span class="p2-gain-art">${art(pending.ritual.baseName)}</span>
        <div class="p2-gain-info"><b>${esc(pending.ritual.name)}</b>${cardCostPills(pending.ritual)}</div>
      </div>
      <div class="p2-gain-tile" style="${elVars(pending.cantrip.element)}" ${tip(`${pending.cantrip.name}｜${pending.cantrip.cost}费 ${pending.cantrip.pages}页 · ${cleanPlayerText(pending.cantrip.readableEffect || pending.cantrip.effect)}`)}>
        <span class="p2-gain-art">${art(pending.cantrip.baseName)}</span>
        <div class="p2-gain-info"><b>${esc(pending.cantrip.name)}</b>${cardCostPills(pending.cantrip)}</div>
      </div>
    </div>
    <div class="p2-sec-bar">
      <span>换下入藏</span>
      <span class="p2-cap-inline${pending.willOverflow ? ' over' : ''}">${PAGE_ICO} <b>${pending.usedPages}→${pending.projectedPages}/${pending.capacity}</b></span>
    </div>
    <div class="p2-chip-grid">${bookToggleList}</div>
    ${pending.willOverflow ? '<p class="p2-warn compact">超容，请多换旧页或仅入藏</p>' : ''}
    <footer class="p2-modal-foot">
      <button type="button" class="p2-alt-btn" data-action="gift:oath-keep">仅入藏</button>
      <button type="button" class="p2-pick-btn" data-action="gift:oath-confirm"${pending.canConfirm ? '' : ' aria-disabled="true"'}>装到书首</button>
    </footer>
    ${detailDialog}
  </section>`
}

function arrayPendingPanel(pending: GiftArrayPendingView): string {
  const swapSet = new Set(pending.replaceUids)
  const arrPicker = pending.options
    .map((o) => {
      const on = o.baseName === pending.selectedName
      return `<button type="button" class="p2-arr-card${on ? ' on' : ''}" data-action="${esc(o.id)}" aria-pressed="${on}" style="${elVars(o.element)}" ${tip(`${o.name}｜${o.cost}费 ${o.pages}页 · ${cleanPlayerText(o.readableEffect || o.effect)}`)}>
        <span class="p2-chip-art">${art(o.baseName)}</span>
        <span class="p2-chip-meta"><b>${esc(o.name)}</b>${cardCostPills(o)}</span>
      </button>`
    })
    .join('')

  const bookToggleList = pending.bookCards
    .map((c) => {
      const out = swapSet.has(c.uid)
      return `<button type="button" class="p2-chip-btn${out ? ' swap-out' : ''}" data-action="${esc(c.id)}" aria-pressed="${out}" style="${elVars(c.element)}" ${tip(`${c.name}｜书内第 ${(c.bookIndex ?? 0) + 1} 张 · ${c.cost}费 ${c.pages}页 · 点击切换留书或换下入藏`)}>
        <span class="p2-chip-art">${art(c.baseName)}</span>
        <span class="p2-chip-meta"><b>${esc(c.name)}</b>${cardCostPills(c)}</span>
        ${out ? '<em class="p2-out-mark">换</em>' : ''}
      </button>`
    })
    .join('')

  const detailDialog = `<dialog class="p2-dialog p2-detail-dialog" data-p2-dialog="pending-detail" aria-label="借阵手稿详情">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>借阵手稿 · 「${esc(pending.selectedName)}」</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭详情">×</button>
      </header>
      <p class="p2-warn">代价：开启该借阵的当回合不可使用【式】（排阵后【式】实时置灰，撤回即恢复）。</p>
      <div class="p2-fuse-cards">
        <div class="p2-fuse-slot product"><small>所选借阵</small><span class="sb-face">${cardFaceHtml({ ...pending.selectedCard, castCount: 0, disabled: undefined })}</span></div>
      </div>
      <p class="p2-dialog-lead">${esc(cleanPlayerText(pending.selectedCard.readableEffect || pending.selectedCard.effect))}</p>
      ${windowCompareHtml(pending.beforeWindows, pending.afterWindows)}
      ${pending.confirmWarning ? `<p class="p2-warn">${esc(pending.confirmWarning)}</p>` : ''}
    </div>
  </dialog>`

  return `<section class="p2-modal-card" aria-label="借阵手稿预览">
    <header class="p2-modal-head">
      <div class="p2-modal-title">
        <h2>借阵手稿</h2>
        <span class="p2-risk-pill">开阵当轮禁式</span>
      </div>
      <div class="p2-modal-tools">
        <button type="button" class="p2-ico-btn" data-p2-open="pending-detail" aria-label="查看阵法与首两窗详情">?</button>
        <button type="button" class="p2-x-btn" data-action="gift:cancel" aria-label="取消返回">×</button>
      </div>
    </header>
    <div class="p2-sec-bar"><span>选阵</span><small class="p2-arr-brief">${esc(conciseEffect(pending.selectedCard, 18))}</small></div>
    <div class="p2-arr-grid">${arrPicker}</div>
    <div class="p2-sec-bar">
      <span>换下入藏</span>
      <span class="p2-cap-inline${pending.willOverflow ? ' over' : ''}">${PAGE_ICO} <b>${pending.usedPages}→${pending.projectedPages}/${pending.capacity}</b></span>
    </div>
    <div class="p2-chip-grid">${bookToggleList}</div>
    ${pending.willOverflow ? '<p class="p2-warn compact">超容，请多换旧页或仅入藏</p>' : ''}
    <footer class="p2-modal-foot">
      <button type="button" class="p2-alt-btn" data-action="gift:array-keep">仅入藏</button>
      <button type="button" class="p2-pick-btn" data-action="gift:array-confirm"${pending.canConfirm ? '' : ' aria-disabled="true"'}>装到书首</button>
    </footer>
    ${detailDialog}
  </section>`
}

function cruciblePendingPanel(pending: GiftCruciblePendingView): string {
  const branchButtons = pending.branches
    .map((br, idx) => {
      const on = idx === pending.selectedBranch
      const letter = idx === 0 ? 'A' : 'B'
      return `<button type="button" class="p2-brew-branch${on ? ' on' : ''}" data-action="${esc(br.id)}" aria-pressed="${on}" style="${elVars(br.element)}" ${tip(`${br.name}｜${br.cost}费 ${br.pages}页 · ${cleanPlayerText(br.readableEffect || br.effect)}`)}>
        <div class="p2-brew-art">
          <img src="${esc(BITMAP_CARDS[br.baseName] ?? '')}" alt="" draggable="false" decoding="async">
          <span class="p2-brew-letter">${letter}</span>
          <span class="p2-check-badge" aria-hidden="true">✓</span>
        </div>
        <div class="p2-brew-body">
          <div class="p2-brew-top"><b>${esc(br.name)}</b>${cardCostPills(br)}</div>
          <p>${esc(conciseEffect(br, 18))}</p>
        </div>
      </button>`
    })
    .join('')

  const lossChips = pending.consumed
    .map((c) => {
      const srcTag = c.bookIndex !== undefined ? `书${circledSlot(c.bookIndex)}` : '藏'
      const srcDesc = c.bookIndex !== undefined ? `书内第 ${c.bookIndex + 1} 张` : '藏卷'
      return `<span class="p2-loss-chip" style="${elVars(c.element)}" ${tip(`消耗「${c.name}」（${srcDesc}）｜${c.cost}费 ${c.pages}页`)}>${art(c.baseName)}<em class="p2-loss-loc ${c.bookIndex !== undefined ? 'in' : 'col'}">${srcTag}</em><b>${esc(c.name)}</b></span>`
    })
    .join('')

  const destLabel = pending.productDestination?.inBook
    ? `成品入书${circledSlot(pending.productDestination.bookSlot)}`
    : '成品入藏'
  const destClass = pending.productDestination?.inBook ? 'in' : 'col'

  const compactWarn = pending.confirmWarning
    ? pending.collectionReason === 'materials_in_collection'
      ? '原料与成品都在藏卷，原书不变'
      : '超容，成品收入藏卷'
    : ''

  const compactDef = pending.defenseHint
    ? !pending.canConfirm
      ? pending.defenseHint
      : '首窗暂无防牌，牌库仍保留'
    : ''

  const detailDialog = `<dialog class="p2-dialog p2-detail-dialog" data-p2-dialog="pending-detail" aria-label="残次炼金釜详情">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>残次炼金釜 · 成品详情</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭详情">×</button>
      </header>
      <p class="p2-dialog-lead">消耗「${esc(pending.consumed[0].name)}」与「${esc(pending.consumed[1].name)}」，从两个成品中择一炼成；确认前不改原书。</p>
      <div class="p2-fuse-cards">
        <div class="p2-fuse-slot product"><small>分支 A</small><span class="sb-face">${cardFaceHtml({ ...pending.branches[0], castCount: 0, disabled: undefined })}</span></div>
        <div class="p2-fuse-slot product"><small>分支 B</small><span class="sb-face">${cardFaceHtml({ ...pending.branches[1], castCount: 0, disabled: undefined })}</span></div>
      </div>
      ${pending.confirmWarning ? `<p class="p2-warn">${esc(pending.confirmWarning)}</p>` : ''}
      ${pending.defenseHint ? `<p class="p2-warn">${esc(pending.defenseHint)}</p>` : ''}
    </div>
  </dialog>`

  return `<section class="p2-modal-card p2-brew-card" aria-label="残次炼金釜预览">
    <header class="p2-modal-head">
      <div class="p2-modal-title">
        <h2>残次炼金釜</h2>
      </div>
      <div class="p2-modal-tools">
        <button type="button" class="p2-ico-btn" data-p2-open="pending-detail" aria-label="查看成品完整卡面">?</button>
        <button type="button" class="p2-x-btn" data-action="gift:cancel" aria-label="取消返回">×</button>
      </div>
    </header>
    <div class="p2-loss-bar">
      <span class="p2-loss-tag">消耗</span>
      <div class="p2-loss-list">${lossChips}</div>
    </div>
    <div class="p2-brew-grid">${branchButtons}</div>
    <div class="p2-brew-meta">
      <span class="p2-cap-inline">${PAGE_ICO} <b>${pending.usedPages}→${pending.projectedPages}/${pending.capacity}</b></span>
      <span class="p2-win-stat">窗 ${pending.windowBefore}→${pending.windowAfter}</span>
      <span class="p2-dest-pill ${destClass}">${destLabel}</span>
      ${pending.backfillCards.length ? `<span class="p2-bf-pill">补 ${esc(pending.backfillCards.map((c) => c.name).join('、'))}</span>` : ''}
    </div>
    ${compactWarn ? `<p class="p2-warn compact">${esc(compactWarn)}</p>` : ''}
    ${compactDef ? `<p class="p2-warn compact${pending.canConfirm ? ' soft' : ''}">${esc(compactDef)}</p>` : ''}
    <footer class="p2-modal-foot single">
      <button type="button" class="p2-pick-btn" data-action="gift:crucible-confirm"${pending.canConfirm ? '' : ' aria-disabled="true"'}>确认炼成</button>
    </footer>
    ${detailDialog}
  </section>`
}

function renderPendingPanel(v: GameView): string {
  const p = v.gift?.pending
  if (!p) return ''
  if (p.kind === 'handle_scroll') return handlePendingPanel(v, p)
  if (p.kind === 'element_oath') return oathPendingPanel(p)
  if (p.kind === 'borrowed_array') return arrayPendingPanel(p)
  if (p.kind === 'flawed_crucible') return cruciblePendingPanel(p)
  return ''
}

function giftDetailDialogs(v: GameView): string {
  const g = v.gift!
  const bp = g.bookPreview
  const floor1Rows = g.floor1Preview
    .map((r) => {
      const badge = STATUS_BADGE[r.headlineStatus]
      const more = r.recipes
        .slice(1)
        .map((x) => `<li>${esc(x.text)}</li>`)
        .join('')
      return `<article class="p2-drawer-realm" data-el="${r.element}" style="${elVars(r.element)}">
        <div class="p2-drawer-rhead">
          ${elementBadge(r.element)}<b>${esc(r.name)}</b>
          ${r.detour ? '<em class="p2-detour-mini">借道</em>' : ''}
          <span class="p2-status-tag ${badge.cls}">${badge.text}</span>
        </div>
        <p class="p2-drawer-rline">${esc(r.headline)}</p>
        ${more ? `<ul class="p2-recipe-more">${more}</ul>` : ''}
        <p class="p2-drawer-rmeta">层主 ${esc(r.sovereign)} · 裂隙 ${esc(r.echoName)}${r.echoIsPartner ? '（配方搭档）' : ''}</p>
        <p class="p2-drawer-rlaw">${esc(r.law)}</p>
      </article>`
    })
    .join('')

  const bookRow = bp.book.map((c, i) => miniCardChip(c, i, i < bp.windowWidth)).join('')
  const colRow = bp.collection.length
    ? bp.collection.map((c) => miniCardChip(c)).join('')
    : '<span class="p2-empty">藏卷暂无书页</span>'

  const perOfferDetails = g.offers
    .map((o) => {
      const pills = o.pills?.length
        ? `<div class="p2-gift-pill">${o.pills.map((p) => `<span>${esc(p.label)}：<b>${esc(p.value)}</b></span>`).join('')}</div>`
        : ''
      return `<div class="p2-detail-pane" data-detail-for="${o.id}" hidden>
        <div class="p2-detail-hero">
          <img src="${esc(giftArtUrl(o))}" alt="" draggable="false">
          <div>
            <span class="p2-detail-tag">${esc(o.tag)}</span>
            <h3>${esc(o.title)}</h3>
          </div>
        </div>
        <p class="p2-detail-summary">${esc(o.summary)}</p>
        ${pills}
        <p class="p2-detail-body">${esc(o.detail)}</p>
      </div>`
    })
    .join('')

  return `
  <dialog class="p2-dialog p2-drawer-dialog" data-p2-dialog="realms" aria-label="首层三域预览">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>首层三域预览</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭首层三域">×</button>
      </header>
      <div class="p2-drawer-realms">${floor1Rows}</div>
    </div>
  </dialog>
  <dialog class="p2-dialog p2-drawer-dialog" data-p2-dialog="book" aria-label="当前法术书">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>法术书与藏卷</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭法术书">×</button>
      </header>
      <div class="p2-vitals-pill">
        <span>页容 <b>${bp.used}/${bp.capacity}</b></span>
        <span>首窗 <b>${bp.windowWidth}张</b></span>
        <span>魔盾 <b>${bp.shield}</b></span>
        <span>魔力 <b>${bp.mana}</b></span>
        ${bp.points ? `<span class="p2-pts">成长点 +${bp.points}</span>` : ''}
      </div>
      <div class="p2-book-strip">
        <div class="p2-strip-group"><em>书内</em><div class="p2-mini-row">${bookRow}</div></div>
        <div class="p2-strip-group"><em>藏卷</em><div class="p2-mini-row">${colRow}</div></div>
      </div>
    </div>
  </dialog>
  <dialog class="p2-dialog p2-detail-dialog" data-p2-dialog="gift-detail" aria-label="赠礼详情">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>赠礼说明</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭赠礼说明">×</button>
      </header>
      ${perOfferDetails}
    </div>
  </dialog>`
}

export function giftScreen(v: GameView): string {
  const g = v.gift!
  const home = v.choices.find((c) => c.id === 'title')
  const leadEl = g.floor1Preview[0]?.element ?? '魔'

  if (g.pending) {
    return `<img class="bd" src="${esc(scenic(leadEl))}" alt="" draggable="false" decoding="async">
    <div class="scr p2-screen p2-pending-screen" data-scroll="pending" data-pending-kind="${g.pending.kind}">
      ${renderPendingPanel(v)}
    </div>`
  }

  const giftKey = `${v.seed}|${g.offers.map((o) => o.id).join(',')}`
  const offersHtml = g.offers
    .map((o) => {
      const tone = o.tone ?? 'gold'
      return `<button type="button" class="p2-gift-card tone-${tone}" data-gift-select="${o.id}" data-gift-action="${esc(o.actionId)}" data-gift-cta="${esc(o.cta)}" data-gift-tone="${tone}" data-tip-delay="480" aria-pressed="false" ${tip(`${o.title}｜${o.detail}`)}>
        <div class="p2-gift-art">
          <img src="${esc(giftArtUrl(o))}" alt="" draggable="false" decoding="async">
          <span class="p2-gift-vignette" aria-hidden="true"></span>
          <span class="p2-gift-crest" aria-hidden="true">${GIFT_GLYPHS[o.id]}</span>
          <span class="p2-gift-gem" aria-hidden="true"></span>
          <span class="p2-check-badge" aria-hidden="true">✓</span>
        </div>
        <div class="p2-gift-body">
          <h3>${esc(o.title)}</h3>
          <p class="p2-gift-short">${formatShortCopy(o.shortCopy, o.costHighlight)}</p>
        </div>
      </button>`
    })
    .join('')

  return `<img class="bd" src="${esc(scenic(leadEl))}" alt="" draggable="false" decoding="async">
  <div class="scr p2-screen p2-gift-screen" data-scroll="gift" data-gift-key="${esc(giftKey)}">
    <header class="p2-top p2-top-slim">
      <div class="p2-top-left">
        ${home ? `<button type="button" class="jm-home" data-action="title" aria-label="回到扉页" ${tip('回到扉页｜当前赠礼已锁定，继续时不重抽。')}>${HOME_SVG}</button>` : ''}
        <div class="p2-title-group">
          <h1>导师的赠礼</h1>
          <span class="p2-sub-pill">四选一</span>
        </div>
      </div>
      <div class="p2-top-actions">
        <button type="button" class="p2-drawer-btn" data-p2-open="realms" aria-haspopup="dialog">${COMPASS_SVG}<span>首层三域</span></button>
        <button type="button" class="p2-drawer-btn" data-p2-open="book" aria-haspopup="dialog">${BOOK_SVG}<span>法术书</span></button>
      </div>
    </header>
    <div class="p2-gift-grid" role="group" aria-label="导师赠礼四选一">${offersHtml}</div>
    <footer class="p2-action-bar">
      <button type="button" class="p2-help-btn" data-p2-open="gift-detail" aria-label="查看当前赠礼详情" aria-disabled="true">?</button>
      <button type="button" class="p2-pick-btn p2-primary-cta" data-p2-confirm="gift" aria-disabled="true">请选一份赠礼</button>
    </footer>
    ${giftDetailDialogs(v)}
  </div>`
}

function realmCard(c: RealmCandidateView): string {
  const tipBody = [
    c.headline,
    c.law,
    `层主 ${c.sovereign} · 裂隙 ${c.echoName}${c.echoIsPartner ? '（配方搭档）' : ''}`,
    c.detour ? c.detour.summary : '',
  ]
    .filter(Boolean)
    .join('｜')

  return `<button type="button" class="p2-realm-card${c.detour ? ' has-detour' : ''}" data-realm-select="${c.index}" data-realm-action="${esc(c.actionId)}" data-realm-name="${esc(c.name)}" data-realm-risk="${esc(c.lawRisk ?? '')}" data-realm-can-swap="${c.chartSwap ? '1' : '0'}" data-tip-delay="480" aria-pressed="false" data-el="${c.element}" style="${elVars(c.element)}" ${tip(`${c.name}｜${tipBody}`)}>
    <div class="p2-realm-hero">
      <img src="${esc(scenic(c.element))}" alt="" draggable="false" decoding="async">
      <span class="p2-realm-el">${elementBadge(c.element)}</span>
      <span class="p2-check-badge" aria-hidden="true">✓</span>
    </div>
    <div class="p2-realm-body">
      <div class="p2-realm-headrow">
        <h3>${esc(c.name)}</h3>
        ${c.detour ? '<span class="p2-hero-detour">含异域精英</span>' : ''}
      </div>
      <div class="p2-realm-gain ${c.headlineStatus}">${esc(c.shortGain)}</div>
      <div class="p2-realm-meta">
        <span class="p2-meta-item" aria-label="层主 ${esc(c.sovereign)}">${CROWN_SVG}<b>${esc(c.sovereign)}</b></span>
        <span class="p2-meta-item" aria-label="裂隙：${esc(c.echoName)}${c.echoIsPartner ? ' 可合新法术' : ''}">${RIFT_SVG}${elementBadge(c.echoElement)}<b>裂隙：${esc(c.echoName)}</b>${c.echoIsPartner ? PARTNER_SVG : ''}</span>
      </div>
    </div>
  </button>`
}

function realmDialogs(offers: RealmCandidateView[]): string {
  const detailPanes = offers
    .map((c) => {
      const badge = STATUS_BADGE[c.headlineStatus]
      const extra = c.recipes
        .slice(1)
        .map((r) => `<li>${esc(r.text)}</li>`)
        .join('')
      return `<div class="p2-detail-pane" data-realm-detail="${c.index}" hidden>
        <div class="p2-detail-hero">
          <img src="${esc(scenic(c.element))}" alt="" draggable="false">
          <div>
            <span class="p2-detail-tag">${elementBadge(c.element)} ${esc(c.element)}域</span>
            <h3>${esc(c.name)}</h3>
          </div>
        </div>
        <div class="p2-recipe-box ${badge.cls}">
          <span class="p2-status-tag ${badge.cls}">${badge.text}</span>
          <strong>${esc(c.headline)}</strong>
        </div>
        ${extra ? `<ul class="p2-recipe-more">${extra}</ul>` : ''}
        <p class="p2-dialog-meta">层主：<b>${esc(c.sovereign)}</b> · 裂隙：<b>${esc(c.echoName)}</b>${c.echoIsPartner ? '（可与本域合成新法术）' : ''}</p>
        ${c.detour ? `<div class="p2-detour-row"><span class="p2-detour-pill">含异域精英</span><small>${esc(c.detour.summary)}</small></div>` : ''}
        <div class="p2-dialog-law"><b>本层法则</b><p>${esc(c.law)}</p></div>
      </div>`
    })
    .join('')

  const swapPanes = offers
    .filter((c) => c.chartSwap)
    .map((c) => {
      const sw = c.chartSwap!
      const impactLabel =
        sw.impact === 'lose'
          ? '会失去新法术裂隙搭档'
          : sw.impact === 'change'
            ? '更换新法术裂隙搭档'
            : sw.impact === 'gain'
              ? '新增新法术裂隙搭档'
              : '不影响新法术配方'
      return `<div class="p2-swap-pane impact-${sw.impact}" data-swap-for="${c.index}" data-swap-action="${esc(sw.actionId)}" hidden>
        <p class="p2-swap-target">为「<b>${esc(c.name)}</b>」更换裂隙</p>
        <div class="p2-swap-pair">
          <span class="p2-swap-box">${elementBadge(c.echoElement)}<b>${esc(c.echoName)}</b></span>
          <i class="p2-op" aria-hidden="true">→</i>
          <span class="p2-swap-box next">${elementBadge(sw.altEchoElement)}<b>${esc(sw.altEchoName)}</b></span>
        </div>
        <span class="p2-impact-pill impact-${sw.impact}">${impactLabel}</span>
        <p class="p2-swap-warn">${esc(sw.warning)}</p>
        <p class="p2-swap-once">整局仅此一次，换后锁死；裂隙不可跳路。</p>
      </div>`
    })
    .join('')

  return `
  <dialog class="p2-dialog p2-detail-dialog" data-p2-dialog="realm-detail" aria-label="位面详情">
    <div class="p2-dialog-card">
      <header class="p2-dialog-head">
        <h3>位面说明</h3>
        <button type="button" class="p2-x-btn" data-p2-close aria-label="关闭位面说明">×</button>
      </header>
      ${detailPanes}
    </div>
  </dialog>
  ${
    swapPanes
      ? `<dialog class="p2-dialog p2-swap-dialog" data-p2-dialog="chart-swap" aria-label="旧星图换裂隙确认">
          <div class="p2-dialog-card">
            <header class="p2-dialog-head">
              <h3>旧星图 · 更换裂隙</h3>
              <button type="button" class="p2-x-btn" data-p2-close aria-label="取消更换">×</button>
            </header>
            ${swapPanes}
            <footer class="p2-modal-foot">
              <button type="button" class="p2-alt-btn" data-p2-close>取消</button>
              <button type="button" class="p2-pick-btn" data-p2-confirm-swap>确认更换</button>
            </footer>
          </div>
        </dialog>`
      : ''
  }`
}

export function realmScreen(v: GameView): string {
  const offers = v.realmOffers ?? []
  const leadEl = offers[0]?.element ?? v.region?.element ?? '魔'
  const home = v.choices.find((c) => c.id === 'title')
  const study = v.choices.find((c) => c.id === 'study')
  const isStarChart = v.activeGift?.id === 'old_star_chart'
  const canSwapAny = offers.some((o) => Boolean(o.chartSwap))
  const realmFloorKey = `${v.seed}|${v.level}`

  return `<img class="bd" src="${esc(scenic(leadEl))}" alt="" draggable="false" decoding="async">
  <div class="scr p2-screen p2-realm-screen" data-scroll="realm" data-realm-floor="${esc(realmFloorKey)}">
    <header class="p2-top p2-top-slim">
      <div class="p2-top-left">
        ${home ? `<button type="button" class="jm-home" data-action="title" aria-label="回到扉页" ${tip('回到扉页｜当前候选已锁定，继续时不重抽。')}>${HOME_SVG}</button>` : ''}
        <div class="p2-title-group">
          <h1>第${v.level}层</h1>
          ${
            isStarChart
              ? `<span class="p2-chart-lock">本局禁跳路</span>${
                  canSwapAny
                    ? '<span class="p2-chart-left">可换裂隙</span>'
                    : '<span class="p2-chart-done">已换裂隙</span>'
                }`
              : ''
          }
        </div>
      </div>
      <div class="p2-top-actions">
        ${study ? `<button type="button" class="p2-study-btn${(v.points ?? 0) > 0 ? ' has-pts' : ''}" data-action="study">${bookPortrait()}<span>整备</span>${(v.points ?? 0) > 0 ? `<em class="jm-pts">+${v.points}</em>` : ''}</button>` : ''}
      </div>
    </header>
    ${v.sealRedeem ? sealRedeemPanel(v.sealRedeem, true, false) : ''}
    <div class="p2-realm-grid" role="group" aria-label="第 ${v.level} 层三选一位面">${offers.map((c) => realmCard(c)).join('')}</div>
    <div class="p2-realm-note">
      <span class="p2-excl-note" data-p2-excl>仅进 1 域</span>
      <span class="p2-risk-note" data-p2-risk hidden></span>
    </div>
    <footer class="p2-action-bar">
      <button type="button" class="p2-help-btn" data-p2-open="realm-detail" aria-label="查看当前位面详情" aria-disabled="true">?</button>
      ${canSwapAny ? '<button type="button" class="p2-swap-trigger" data-p2-open="chart-swap" aria-disabled="true">换裂隙</button>' : ''}
      <button type="button" class="p2-pick-btn p2-primary-cta" data-p2-confirm="realm" aria-disabled="true">选一座域</button>
    </footer>
    ${realmDialogs(offers)}
  </div>`
}

export function activeGiftBanner(g?: ActiveGiftBadgeView): string {
  if (!g) return ''
  return `<span class="p2-map-gift${g.ready ? ' ready' : ''}" ${tip(`${g.title}｜${g.status}`)}><b>${esc(g.title)}</b><small>${esc(g.status)}</small></span>`
}

export function sanctuaryLendingPanel(lending?: LendingFolderSanctuaryView): string {
  if (!lending) return ''
  if (lending.overdue && lending.borrowedCard) {
    const bc = lending.borrowedCard
    return `<div class="sa-sec p2-folder-sec overdue">
      <header><i>借</i><b>借阅夹 · 到期结算</b><small>请先归还或续借</small></header>
      <p class="sa-note">${esc(lending.note)}</p>
      <div class="p2-folder-current">
        <span class="p2-claim-art">${art(bc.baseName)}</span>
        <div><b>${esc(bc.name)}</b><small>${bc.element}系 · ${bc.cost}费 ${bc.pages}页 · 锁定不可融合</small></div>
        <div class="p2-folder-acts">
          <button type="button" class="p2-alt-btn sm" data-action="${esc(lending.returnActionId)}"${lending.returnDisabled ? ` aria-disabled="true" title="${esc(lending.returnDisabled)}"` : ''}>归还试读牌</button>
          <button type="button" class="p2-pick-btn sm" data-action="${esc(lending.renewActionId)}">续借（占本次）</button>
        </div>
      </div>
      ${lending.returnDisabled ? `<p class="p2-warn">${esc(lending.returnDisabled)}</p>` : ''}
    </div>`
  }
  if (lending.options.length) {
    const items = lending.options
      .map(
        (opt) => `<button type="button" class="p2-folder-opt" data-action="${esc(opt.actionId)}"${opt.disabled ? ` aria-disabled="true" title="${esc(opt.disabled)}"` : ''} style="${elVars(opt.card.element)}">
        <span class="p2-claim-art">${art(opt.card.baseName)}</span>
        <span class="p2-folder-info"><b>${elementBadge(opt.card.element)}${esc(opt.card.name)}</b><small>${opt.card.cost}费 ${opt.card.pages}页 · 借后 ${opt.projectedPages}/${opt.capacity}页 · ${esc(opt.card.shortEffect)}</small>${opt.disabled ? `<em class="p2-folder-err">${esc(opt.disabled)}</em>` : ''}</span>
      </button>`,
      )
      .join('')
    return `<div class="sa-sec p2-folder-sec">
      <header><i>借</i><b>借阅夹 · 魔力之地借 1 张【术】</b><small>锁定不可融合</small></header>
      <p class="sa-note">${esc(lending.note)}</p>
      <div class="p2-folder-grid">${items}</div>
    </div>`
  }
  return `<div class="sa-sec p2-folder-sec done">
    <header><i>借</i><b>借阅夹</b><small>${lending.borrowedCard ? `在借「${esc(lending.borrowedCard.name)}」` : '本次已用'}</small></header>
    <p class="sa-note">${esc(lending.note)}</p>
  </div>`
}

export function examBonusPanel(bonus?: BonusClaimView): string {
  if (!bonus) return ''
  return `<section class="p2-bonus-bar p2-exam" aria-label="严苛考题独立奖励">
    <div class="p2-bonus-text">
      <span class="p2-slot-tag">独立领取位 · 不占常规掉落</span>
      <h3>${esc(bonus.title)}</h3>
      <p>${esc(bonus.desc)}</p>
    </div>
    <button type="button" class="p2-claim-btn" data-action="${esc(bonus.actionId)}" style="${elVars(bonus.card.element)}">
      <span class="p2-claim-art">${art(bonus.card.baseName)}</span>
      <span><b>领取「${esc(bonus.card.name)}」</b><small>${esc(bonus.card.tier)} · ${bonus.card.cost}费 ${bonus.card.pages}页</small></span>
    </button>
  </section>`
}

export function detourOfferPanel(offer?: DetourOfferView): string {
  if (!offer) return ''
  const picks = offer.choices
    .map((c) => {
      const k = c.card
      return `<button type="button" class="p2-detour-pick" data-action="${esc(c.id)}" ${k ? `style="${elVars(k.element)}"` : ''}>
        ${k ? `<span class="p2-claim-art">${art(k.baseName)}</span>` : ''}
        <span><b>换取「${esc(c.label)}」</b><small>${esc(k ? `${k.tier} · ${k.cost}费 ${k.pages}页 · ${k.readableEffect || k.effect}` : c.detail ?? '')}</small></span>
      </button>`
    })
    .join('')
  return `<section class="p2-bonus-bar p2-detour" aria-label="借道异域材料置换">
    <div class="p2-bonus-text">
      <span class="p2-detour-pill">借道挑战达成 · 二选一置换</span>
      <h3>${esc(offer.title)}</h3>
      <p>${esc(offer.desc)}</p>
    </div>
    <div class="p2-detour-picks">${picks}</div>
  </section>`
}

export function sealRedeemPanel(seal?: SealRedeemView, compact = false, defaultOpen = true): string {
  if (!seal) return ''
  const rows = seal.items
    .map(
      (it) => `<div class="p2-seal-row">
      <span class="p2-seal-card">${art(it.card.baseName)}<b>${esc(it.card.name)}</b><small>${it.card.cost}费 ${it.card.pages}页</small></span>
      <div class="p2-seal-acts">
        <button type="button" class="p2-pick-btn sm" data-action="${esc(it.refineActionId)}"${it.refineDisabled ? ` aria-disabled="true" title="${esc(it.refineDisabled)}"` : ''} ${tip('免费精炼｜' + it.refineSummary)}>免费精炼</button>
        <button type="button" class="p2-alt-btn sm" data-action="${esc(it.copyActionId)}" ${tip('同名入藏｜' + it.copySummary)}>获同名材料</button>
      </div>
    </div>`,
    )
    .join('')
  if (compact) {
    return `<details class="p2-seal-drawer"${defaultOpen ? ' open' : ''}>
      <summary><b>❖ 退稿红章</b><span>兑现</span></summary>
      <p>${esc(seal.desc)}</p>
      <div class="p2-seal-list">${rows}</div>
    </details>`
  }
  return `<section class="p2-bonus-bar p2-seal" aria-label="退稿红章兑现">
    <div class="p2-bonus-text">
      <span class="p2-slot-tag">退稿红章 · 一次性兑现</span>
      <h3>${esc(seal.title)}</h3>
      <p>${esc(seal.desc)}</p>
    </div>
    <div class="p2-seal-list">${rows}</div>
  </section>`
}
