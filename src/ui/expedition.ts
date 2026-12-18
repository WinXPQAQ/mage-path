// 书房以外的非战斗界面：扉页、星图、战后拾遗、奇遇、终局。暗色魔典风格，与战斗 HUD、书房共用牌面与关键词图标。
import type { GameView, Choice, MapNode, TutorialGuideView } from '../game/types'
import { statIcon, studyScreen } from './study'
import { studyBg } from './art/backgrounds'
import { mageBack } from './art/characters'
import { realmPlate } from './art/realmPlate'
import { BITMAP_ACTORS, BITMAP_BACKDROPS, BITMAP_SANCTUARIES, BITMAP_TUTORIAL_BACKDROP } from './art/bitmapManifest'
import { keywordIcon, keywordsIn } from './art/keywords'
import { monsterSketch, sanctuarySketch } from './art/monsterSketches'
import { cardFaceHtml, elVars, esc, markKeywords, svgUrl } from './cardViews'
import { cardFacts } from './cardFacts'
import { paths, type PathId } from '../game/paths'
import { elementBadge, glyphIcon } from './art/glyphs'
import { art, dedupTokens, effects, glyphRow, glyphTip, needsExtraEffectText, rim, stamp, tip } from './spellFace'
import { bookPortrait } from './bookEntrance'
import {
  activeGiftBanner,
  conciseEffect,
  detourOfferPanel,
  examBonusPanel,
  giftScreen,
  realmScreen,
  sanctuaryLendingPanel,
  sealRedeemPanel,
} from './phase2'

const img = (cls: string, src: string, alt = '') =>
  `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" draggable="false" decoding="async">`
const plate = (el: string) => svgUrl(`plate:${el}`, () => realmPlate(el))
/** 本域插画：登记了位图战场背景的域用位图，其余用矢量插画 */
const scenic = (el: string) => BITMAP_BACKDROPS[el as keyof typeof BITMAP_BACKDROPS]?.url ?? plate(el)
const regionBd = (el: string) => img('bd', scenic(el))
const studyBd = () => img('bd', svgUrl('study', studyBg))

/** 教学聚光：本次渲染中被引导高亮的动作 id（渲染是同步的，进入 expeditionScreen 时重置） */
let HL = new Set<string>()
const hot = (c: Choice) => !c.disabled && HL.has(c.id)
const tutorialBd = () => img('bd tg-bd', BITMAP_TUTORIAL_BACKDROP.url)

const why = (c: Choice) => (c.disabled ? `<em class="why" id="why-${esc(c.id)}">${esc(c.disabled)}</em>` : '')
const attrs = (c: Choice, label?: string) =>
  ` type="button" data-action="${esc(c.id)}"${c.element ? ` data-el="${c.element}"` : ''}` +
  (label ? ` aria-label="${esc(label)}"` : '') +
  (c.disabled ? ` aria-disabled="true" aria-describedby="why-${esc(c.id)}" title="${esc(c.disabled)}"` : '')
/** 奇遇选项：可预期的代价（珊瑚红）与回报（琥珀金）分别加重音 */
const STAKE =
  /((?:永久)?遗忘「[^」]*」|支付 \d+ 生命|初始魔盾(?:永久)? [−-]\d+|消耗「[^」]*」)|(获得「[^」]*」(?:与「[^」]*」)?|换「[^」]*」|换取|[+＋]?\d+ 经验(?:（[^）]*）)?|回复 \d+ 生命|[+＋]\d+ 生命|生命 \+\d+|(?:初始)?魔盾 \+\d+|疲劳 [−-]1|炼成「[^」]*」|购入(?:本域法术)?「[^」]*」)/g
const stakes = (label: string) =>
  esc(label).replace(STAKE, (m, cost?: string) => `<em class="${cost ? 'cost' : 'gain'}">${m}</em>`)
const isStake = (c: Choice) => c.id.startsWith('event:') && c.id !== 'event:leave'
const btn = (c: Choice, cls = '') =>
  `<button class="ch ${cls}${isStake(c) ? ' stake' : ''}${c.id === 'skip' ? ' skip' : ''}${hot(c) ? ' tg-spot' : ''}"${attrs(c)}>${
    c.id === 'skip' ? '<i class="xp" aria-hidden="true">+100<small>经验</small></i>' : ''
  }${c.id === 'skip' ? '<span class="sk">' : ''}<b>${isStake(c) ? stakes(c.label) : esc(c.label)}</b>${c.detail ? `<small>${markKeywords(c.detail)}</small>` : ''}${why(c)}${c.id === 'skip' ? '</span>' : ''}</button>`
const choices = (list: Choice[], key: string, cls = '') =>
  list.length
    ? `<nav class="ex-acts ${cls}" data-scroll="${key}" aria-label="可选行动">${list.map((c, i) => btn(c, i === 0 && cls !== 'row' ? 'lead' : '')).join('')}</nav>`
    : ''
const rowCls = (t: string) => (/^(超容|逆风)/.test(t) ? 'warn' : /^可炼成/.test(t) ? 'alch' : '')
const rows = (list: string[]) =>
  list.length ? `<span class="rows">${list.map((t) => `<span class="${rowCls(t)}">${markKeywords(t)}</span>`).join('')}</span>` : ''

/** 研习范本、无牌面的拾遗：文字卡 */
const offer = (c: Choice) => {
  const [text, ...rest] = (c.detail ?? '').split('｜')
  return `<button class="ch offer"${attrs(c)}><b>${esc(c.label)}</b><small>${markKeywords(text)}</small>${rows(rest)}${why(c)}</button>`
}
/** 战后拾遗：手牌同款牌面 + 图标化效果行 + 收藏去向 */
const lootCard = (c: Choice) => {
  const k = c.card
  if (!k) return offer(c)
  const [, ...rest] = (c.detail ?? '').split('｜')
  const f = cardFacts(k, 'study')
  return `<button class="ch loot"${attrs(c, `${k.tier}·${k.name}，${k.cost} 费，${k.pages} 页`)} style="${elVars(k.element)}">
    <span class="sb-face">${cardFaceHtml({ ...k, castCount: 0, disabled: undefined })}</span>
    <span class="info">${f.head}${f.res}${f.main}${rows(rest)}</span>${why(c)}</button>`
}
const offers = (v: GameView) => {
  const picks = v.choices.filter((c) => c.id.startsWith('take:'))
  if (!picks.length) return choices(v.choices, 'scene', 'list')
  return `<nav class="ex-loot" data-n="${picks.length}" aria-label="战后掉落">${picks.map(lootCard).join('')}</nav>${choices(
    v.choices.filter((c) => !c.id.startsWith('take:')),
    'scene',
    'row',
  )}`
}
const pathMenu = (v: GameView) => {
  const picks = v.choices.filter((c) => c.id.startsWith('path:'))
  if (!picks.length) return ''
  return `<details class="ex-paths" open><summary><b>起始研习</b><span>三选一 · 按范本装订，旧页收入藏卷；也可沿用原书直接出发</span></summary><nav class="ex-offers" aria-label="起始研习">${picks.map(offer).join('')}</nav></details>`
}

const HEART =
  '<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 41C11 32 6 25 7 17c1-7 9-10 17-2 8-8 16-5 17 2 1 8-4 15-17 24z" fill="#ff5a6a"/><path d="M15 16c-2 1-3 3-3 5" stroke="#ffd0d6" stroke-width="3" fill="none" stroke-linecap="round"/></svg>'
const WARD =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L20 6.5 V14 L12 22 L4 14 V6.5Z" fill="#4ac8f0" stroke="#120e18" stroke-width="2" stroke-linejoin="round"/><path d="M12 5 L17 8 V13 L12 18Z" fill="#b8f0ff"/></svg>'
const vitals = (v: GameView) => {
  const items: [string, string, string | number][] = [
    ['hp', HEART, `${v.hp}<small>/${v.maxHp}</small>`],
    ['ward', WARD, v.stats.shield],
    ['mana', statIcon('mana'), v.stats.mana],
    ['purity', statIcon('purity'), v.stats.purity],
    ['memory', statIcon('memory'), v.stats.memory],
    ['wins', '<i class="glyph">胜</i>', v.wins],
  ]
  const NAME: Record<string, string> = { hp: '生命', ward: '魔盾', mana: '法力', purity: '纯度', memory: '记忆', wins: '胜场' }
  const pct = v.xpNext ? Math.max(0, Math.min(100, (v.xp / v.xpNext) * 100)) : 0
  return `<dl class="ex-vitals"><div class="lv" title="经验满 ${v.xpNext} 升一级：+1 成长点、初始魔盾 +2"><dt><b class="lvb">Lv.${v.playerLevel}</b><span>经验</span></dt><dd><i class="xpbar"><i style="width:${pct.toFixed(1)}%"></i></i><span>${v.xp}<small>/${v.xpNext}</small></span></dd></div>${items
    .map(([k, ic, val]) => `<div class="${k}"><dt>${ic}<span>${NAME[k]}</span></dt><dd>${val}</dd></div>`)
    .join('')}</dl>`
}
const msg = (v: GameView) => (v.message ? `<p class="ex-msg" role="status">${esc(v.message)}</p>` : '')
const DEFAULT_REALMS = [
  { name: '永霜长廊', element: '冰' },
  { name: '焦炉裂谷', element: '火' },
  { name: '雷穹尖塔', element: '电' },
]
function title(v: GameView): string {
  const realms = v.regions.length ? v.regions : DEFAULT_REALMS
  const aria = v.titleRealmsAreSample ? '本局首层候选位面' : '九域世界示意'
  return `${regionBd(realms[0].element)}<div class="scr ex-title">
    <section class="cover">
      <header class="lockup"><h1>${esc(v.title)}</h1>${v.subtitle ? `<p class="sub">${esc(v.subtitle)}</p>` : ''}</header>
      <ol class="realms" aria-label="${aria}">${realms
        .map((r, i) => `<li data-el="${r.element}" style="--i:${i}">${img('', scenic(r.element), r.name)}<span><small>${esc(r.element)}域</small>${esc(r.name)}</span></li>`)
        .join('')}</ol>
    </section>
    <section class="open">${msg(v)}${choices(v.choices, 'title')}</section></div>`
}

/** 非战斗节点的小图标（48×48 单色墨线，与怪物简笔画同一套画法） */
const SK = (inner: string) =>
  `<svg class="mk-sk" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
const EVENT_SK = SK(
  '<path d="M13 9 H33 C36 9 37 11 37 13 V37 C37 39 35 40 33 40 H15 C12 40 11 38 11 36 V11"/><path d="M11 11 C11 9 12 8 13 8 C15 8 16 9.5 16 11 V13 H11"/><path d="M20.5 19 C20.5 15.5 28.5 15.5 28.5 19.5 C28.5 22.5 24.5 22.5 24.5 26"/><circle cx="24.5" cy="31.5" r="1.6" fill="currentColor"/>',
)
const RIFT_SK = SK(
  '<path d="M24 5 C30 12 19 17 26 24 C33 31 20 36 24 43"/><path d="M24 5 C12 12 10 34 24 43 C38 34 36 12 24 5Z" fill="currentColor" fill-opacity=".14"/><path d="M15 15 L11 12 M33 15 L37 12 M14 32 L10 35 M34 32 L38 35"/><circle cx="24" cy="24" r="2.4" fill="currentColor"/>',
)
const DOOR_SK = SK(
  '<path d="M12 42 V17 C12 9 17 5 24 5 C31 5 36 9 36 17 V42"/><path d="M8 42 H40"/><path d="M17 42 V19 C17 13.5 20 10.5 24 10.5 C28 10.5 31 13.5 31 19 V42" fill="currentColor" fill-opacity=".16"/><circle cx="27.5" cy="28" r="1.6" fill="currentColor"/><path d="M24 15 V23 M20.5 19 H27.5"/>',
)
const GLYPH: Record<MapNode['kind'], string> = { battle: '战', elite: '精', boss: '王', event: '奇', rift: '隙', camp: '营' }
function nodeIcon(n: MapNode, rift: boolean) {
  if (n.monsterName) return monsterSketch(n.monsterName)
  if (n.kind === 'camp') return rift ? DOOR_SK : sanctuarySketch()
  if (n.kind === 'event') return EVENT_SK
  if (n.kind === 'rift') return RIFT_SK
  return `<b class="gl">${GLYPH[n.kind]}</b>`
}
/** 精英外圈的燃烧火舌：12 条沿圆周排布，各自错相摇曳 */
const FIRE = `<b class="fire" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<u style="--a:${i * 30}deg;--d:${((i * 7) % 12) * 0.11}s"></u>`).join('')}</b>`
const STATUS = { open: '可前往', visited: '已踏足', locked: '未开启' }
const PX = (n: number) => 8 + n * 84
/** 自底向上：y=0 起点压在底部（下方留出节点名），y=1 顶端（层主 / 精英大圆）贴近上沿。
 *  12 行长星图（LONG）上下各留约 50px，行距更均匀 */
let LONG = false
const PY = (n: number) => (LONG ? 94.5 - n * 89 : 85 - n * 76)
const f1 = (n: number) => +n.toFixed(2)
/** 星图连线：起止切线都朝上的 S 形三次曲线，中点放一枚沿切线方向的攀登箭头 */
function trailEdge(a: MapNode, b: MapNode, tutorial: boolean) {
  const [x1, y1, x2, y2] = [PX(a.x), PY(a.y), PX(b.x), PY(b.y)]
  const k = (y1 - y2) * 0.42
  const active = a.status === 'visited' && b.status !== 'locked'
  const cls = tutorial
    ? active ? 'walked' : b.status
    : active ? b.status === 'open' ? 'open' : 'walked' : 'locked'
  const d = `M${f1(x1)} ${f1(y1)}C${f1(x1)} ${f1(y1 - k)} ${f1(x2)} ${f1(y2 + k)} ${f1(x2)} ${f1(y2)}`
  // 箭头放在 t=0.42（略靠下方起点，避开上方节点的名字）；切线方向在 CSS 里按真实宽高用 atan2 换算
  const t = 0.42, u = 1 - t
  const P = [[x1, y1], [x1, y1 - k], [x2, y2 + k], [x2, y2]]
  const at = (i: 0 | 1) => u ** 3 * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t ** 3 * P[3][i]
  const tan = (i: 0 | 1) => 3 * u * u * (P[1][i] - P[0][i]) + 6 * u * t * (P[2][i] - P[1][i]) + 3 * t * t * (P[3][i] - P[2][i])
  const arrow = `<i class="climb ${cls}" aria-hidden="true" style="left:${f1(at(0))}%;top:${f1(at(1))}%;--dx:${f1(tan(0))};--dy:${f1(tan(1))}"></i>`
  return { path: `<path class="${cls}" d="${d}"/>${cls === 'open' ? `<path class="flow" d="${d}"/>` : ''}`, arrow }
}
/** 星图左缘的攀登刻度：顶端「登顶」、底端「起点」 */
const GAUGE = '<div class="climb-gauge" aria-hidden="true"><b>▲ 登顶</b><i></i><b>起点</b></div>'

const tgStatus = { done: '已通关', current: '进行中', locked: '未开启' }
/** 序章四站攀登清单：DOM 顺序 1→4，视觉自底向上 */
const tgStations = (g: TutorialGuideView, cls = '') =>
  `<ol class="tg-stations ${cls}" aria-label="序章四站">${g.stations
    .map(
      (s) => `<li class="${s.status}"><i aria-hidden="true">${s.status === 'done' ? '✓' : s.index}</i><span><b>${esc(s.label)}</b><small>${esc(s.topic)}</small></span><em>${tgStatus[s.status]}</em></li>`,
    )
    .join('')}</ol>`

// Formal exploration uses the same node coordinates, scroll anchor and action IDs as the old map.
// The starter builds and the log are optional drawers, so neither can push the book offscreen.
const homeIcon = SK('<path d="M6 23 24 7l18 16M11 19v21h9V28h8v12h9V19"/>')
const compassIcon = SK(
  '<circle cx="24" cy="24" r="17"/><path d="M24 2v6m0 32v6M2 24h6m32 0h6M33 14l-6 13-13 6 6-13Z"/><path fill="currentColor" d="M33 14l-6 13-7-7Z"/>',
)
const cardsIcon = SK(
  '<path d="m7 31-4-18 10-2m28 19 4-17-10-2M15 7h18v31H15z"/><path d="m24 15 5 7-5 7-5-7z"/>',
)
const detailsButton = (type: string, label: string, trigger: string, body: string) =>
  `<details name="ex-pop" class="journey-menu jm-${type}">
    <summary aria-label="${label}"><span class="jm-trigger" ${tip(type === 'notes' ? '旅程手记｜查看生命、魔盾、成长与沿途法则。' : '起始研习｜可选一套范本，换下的法术会收入藏卷。')}>${trigger}</span><span class="jm-shade" aria-hidden="true"></span><span class="jm-x" aria-hidden="true">×</span></summary>
    <section class="jm-sheet"><h2>${label}</h2><div class="jm-scroll" data-scroll="jm-${type}">${body}</div></section>
  </details>`

const builds = (list: Choice[]) => {
  if (!list.length) return ''
  const options = list
    .map((c) => {
      const p = paths[c.id.slice(5) as PathId]
      if (!p) return offer(c)
      const ribbon = p.book
        .map(
          (name, i) =>
            `<span ${tip('书序 ' + (i + 1) + '｜' + name)}>${art(name)}<small>${i + 1}</small></span>`,
        )
        .join('')
      return `<button class="jm-build" ${attrs(c)}><strong>${elementBadge(p.element)}${esc(c.label)}</strong>
      <span class="jm-order">${ribbon}</span><span>${esc(c.detail)}</span><b>选用　→</b>${why(c)}</button>`
    })
    .join('')
  return detailsButton(
    'paths',
    '起始研习',
    cardsIcon + '起始研习',
    `<p>选一套装订，换下的法术收入藏卷。关闭可沿用原书。</p><nav class="jm-options">${options}</nav>`,
  )
}

function travelNotes(v: GameView, open: MapNode[]) {
  const stats = `<div class="jm-stats">${vitals(v)}<p>${statIcon('thought')} 思维力 ${v.stats.thought}　·　基础窗宽与步长</p></div>`
  const stops = v.regions
    .map(
      (r) =>
        `<li data-el="${r.element}" class="${r.level === v.level ? 'here' : ''}">${elementBadge(r.element)}<b>${esc(r.name)}</b><span>${esc(r.law)}</span></li>`,
    )
    .join('')
  const uniqueOpen: MapNode[] = []
  const seenOpen = new Set<string>()
  for (const n of open) {
    const key = `${n.label}|${n.detail ?? ''}`
    if (seenOpen.has(key)) continue
    seenOpen.add(key)
    uniqueOpen.push(n)
  }
  return detailsButton(
    'notes',
    '旅程手记',
    `<b>Lv.${v.playerLevel}</b> ${HEART} ${v.hp}<small>/${v.maxHp}</small> ${WARD} ${v.stats.shield} ${compassIcon}`,
    `${stats}${msg(v)}
      <h3>可前往</h3>${uniqueOpen.map((n) => `<p><strong>${esc(n.label)}</strong> · ${esc((n.detail ?? '').split('。')[0])}</p>`).join('')}
      <h3>三域历练</h3><ol class="jm-realms">${stops}</ol>
      ${
        v.journal.length
          ? '<h3>足迹</h3>' +
            v.journal
              .slice()
              .reverse()
              .map((note) => '<p>' + esc(note) + '</p>')
              .join('')
          : ''
      }`,
  )
}

function journey(v: GameView, edges: { path: string; arrow: string }[]) {
  const open = v.nodes.filter((n) => n.status === 'open')
  const first = !v.nodes.some((n) => n.status === 'visited')
  const starts = v.choices.filter((c) => c.id.startsWith('path:'))
  const study = v.choices.find((c) => c.id === 'study'),
    home = v.choices.find((c) => c.id === 'title')
  const other = v.choices.filter((c) => c !== study && c !== home && !starts.includes(c))
  const region = v.region
  const nodes = v.nodes
    .map((n) => {
      const available = n.status === 'open',
        count = n.monsterCount ?? 1
      const preview = n.monsterName && BITMAP_ACTORS[n.monsterName]
      const icon =
        preview && (available || n.kind === 'boss') ? img('jm-monster', preview.url) : nodeIcon(n, v.inRift)
      const label = n.label.replace(/^位面密契 · /, '')
      const caption = n.label + (count > 1 ? ' ×' + count : '') + ' · ' + STATUS[n.status]
      const tagBadge =
        n.tag === 'exam'
          ? '<em class="p2-node-tag exam">考题</em>'
          : n.tag === 'detour'
            ? '<em class="p2-node-tag detour">借道</em>'
            : ''
      return `<button class="node ${n.kind} ${n.status}${n.monsterName ? ' foe' : ''}${n.tag ? ' tag-' + n.tag : ''}" ${attrs(n, caption)} ${tip(caption + '｜' + (n.detail ?? ''))} ${available ? '' : 'aria-disabled="true"'} style="left:${PX(n.x)}%;top:${PY(n.y)}%">
      ${tagBadge}<i aria-hidden="true">${icon}${count > 1 ? '<em class="cnt">×' + count + '</em>' : ''}</i>
      <span>${esc(label)}</span></button>`
    })
    .join('')
  const level = v.inRift ? '异域裂隙' : '第 ' + v.level + ' 层'
  const heading = v.inRift
    ? '穿过裂隙，返回主路'
    : starts.length
      ? '点金色节点，原书即可出发'
      : first
        ? '选择起点'
        : '选择下一站'
  const nextRow = Math.min(...open.map((n) => n.y))
  const rows = [...new Set(v.nodes.map((n) => n.y))].sort((a, b) => a - b)
  const progress = rows
    .map((y) => `<i class="${y === nextRow ? 'next' : y < nextRow ? 'past' : ''}" aria-hidden="true"></i>`)
    .join('')
  const update = starts.length ? '带回三枚核心，回塔答辩。' : v.message
  const feedback = update
    ? `<p role="status" ${tip('旅程手记｜' + (v.message || update))}>${esc(update)}</p>`
    : ''
  const showChapters = v.inRift || v.regions.length > 1
  const chapter = v.inRift
    ? '裂隙'
    : v.regions
        .map(
          (r) =>
            `<span class="${r.level === v.level ? 'now' : r.level < v.level ? 'done' : ''}" ${tip(r.name + '｜' + r.law)}>${elementBadge(r.element)}${esc(r.name)}</span>`,
        )
        .join('')
  return `${regionBd(region?.element ?? '魔')}<div class="journey">
    <header class="jm-top">${home ? `<button class="jm-home" ${attrs(home, home.label)} ${tip(home.label + '｜' + home.detail)}>${homeIcon}</button>` : ''}${travelNotes(v, open)}</header>
    <section class="jm-banner">
      <div class="jm-ruler">${level}　·　${v.inRift ? '支路' : '星图'}</div>
      <h1>${region ? elementBadge(region.element) : ''}${esc(region?.name ?? v.title)}</h1>
      ${region ? `<p ${tip('本域法则｜' + region.law)}>${esc(region.law.replace('；', '，'))}</p>` : ''}
    </section>
    <div class="jm-below">${feedback}${activeGiftBanner(v.activeGift)}${showChapters ? `<div class="jm-chapters" aria-label="本次历练">${chapter}</div>` : ''}${sealRedeemPanel(v.sealRedeem, true)}</div>
    <footer class="jm-foot">${other.map((c) => `<button class="jm-minor" ${attrs(c)} ${tip(c.label + '｜' + c.detail)}>${esc(c.label)}${why(c)}</button>`).join('')}${builds(starts)}${study ? `<button class="jm-book${(v.points ?? 0) > 0 ? ' has-pts' : ''}" ${attrs(study)} ${tip('整备法术书｜' + study.detail + ((v.points ?? 0) > 0 ? '，有 ' + v.points + ' 点可用成长点。' : '。') + '调整书序、替换法术或分配成长点。')}>${bookPortrait()}<b>${esc(study.label)}</b>${(v.points ?? 0) > 0 ? `<em class="jm-pts" aria-label="可用成长点 ${v.points}">+${v.points}</em>` : ''}${why(study)}</button>` : ''}</footer>
    <section class="jm-atlas" aria-label="星图">
      <header><span ${tip('向上攀登｜金色可前往，打勾表示已走过。悬停或长按地点查看详情。')}>${compassIcon}${heading}</span><small>${rows.indexOf(nextRow) + 1} / ${rows.length}</small></header>
      <div class="jm-meter">${progress}</div>
      <div class="ex-trail-scroll" data-scroll="trail">
        <div class="ex-trail ${LONG ? 'jm-long' : 'jm-pocket'}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges.map((e) => e.path).join('')}</svg>${edges.map((e) => e.arrow).join('')}${nodes}</div>
      </div>
    </section>
  </div>`
}

function rewardPick(c: Choice) {
  const card = c.card
  if (!card) return offer(c)
  const [, source, capacity, ...recipes] = (c.detail ?? '').split('｜')
  const tokens = dedupTokens(effects(card))
  const cost = card.cost < 0 ? '?' : String(card.cost)
  const stat = card.pages + ' 页 · ' + card.element + '系'
  const head = card.name + ' · ' + card.tier + ' · ' + stat
  const shortText = conciseEffect(card, 18)
  const tipNote = [needsExtraEffectText(card, tokens) ? shortText : '', ...recipes].filter(Boolean).join('｜')
  const label = head + '，' + cost + ' 费，' + shortText
  const visible = tokens.filter((t) => (t.value?.length ?? 0) <= 4)
  const limit = visible.slice(0, 3).reduce((n, t) => n + (t.value?.length ?? 0), 0) <= 6 ? 3 : 2
  const token = tokens[0]
  const formula = token?.value && token.value.length <= 8 ? token.value : token?.label
  const icons = visible.length
    ? glyphRow(visible, limit)
    : token
      ? `<span class="sf-values" data-count="1"><span class="sf-value" ${tip(token.label + '｜' + token.tip)}>${glyphIcon(token.icon, 'sf-icon')}${esc(formula)}</span></span>`
      : ''
  const fusion = recipes.some((t) => t.startsWith('可炼成'))
  const over = capacity?.startsWith('超容')
  const meta = `${card.tier} · ${cost} 费 · ${card.pages} 页${over ? '（暂入藏卷）' : ''}`
  const extra = recipes[0] ?? ''
  return `<button type="button" class="jm-pick" data-loot-preview="${esc(c.id)}" data-loot-name="${esc(card.name)}" data-loot-meta="${esc(meta)}" data-loot-effect="${esc(shortText)}" data-loot-extra="${esc(extra)}" aria-pressed="false" aria-label="${esc(label)}"${c.element ? ` data-el="${c.element}"` : ''} ${glyphTip(head, tokens, tipNote)}>
    <span class="ac-card" data-rank="${card.tier}">
      ${art(card.baseName)}${rim(card)}${stamp(card.tier, card.baseName)}
      <span class="jm-price" ${tip('魔力消耗｜' + (card.cost < 0 ? shortText : cost + ' 点'))}>${cost}</span><b>${esc(card.name)}</b>${icons}
    </span>
    <span class="jm-tags">
      <span ${tip('法术属性｜' + (source ?? card.element + '系'))}>${elementBadge(card.element)}<span>${card.element}系</span></span>
      <span class="${over ? 'jm-over' : ''}" ${tip('书页｜' + (capacity ?? stat))}>${glyphIcon('page')}${card.pages} 页${over ? '（暂入藏卷）' : ''}</span>
      ${fusion ? `<span class="jm-fuse" ${tip(recipes.join('｜'))}>${glyphIcon('handle')}<span>可融合</span></span>` : ''}
    </span>
    ${why(c)}
  </button>`
}

function spoils(v: GameView, picks: Choice[]) {
  const alternatives = v.choices
    .filter((c) => !c.id.startsWith('take:'))
    .map((c) =>
      c.id === 'skip'
        ? `<button class="jm-skip" ${attrs(c)} ${tip(c.label + '｜' + c.detail)}>放弃选牌 <b>升一级</b></button>`
        : btn(c),
    )
    .join('')
  const book = v.canStudyHere
    ? `<button class="jm-book${(v.points ?? 0) > 0 ? ' has-pts' : ''}" type="button" data-action="study" ${tip('整备法术书｜先查看书序，返回后仍可选牌。')}>${bookPortrait()}整备法术书${(v.points ?? 0) > 0 ? `<em class="jm-pts" aria-label="可用成长点 ${v.points}">+${v.points}</em>` : ''}</button>`
    : ''
  const bonusPanels = `${examBonusPanel(v.examReward)}${detourOfferPanel(v.detourOffer)}${sealRedeemPanel(v.sealRedeem)}`
  const xpNote = v.message && /经验|核心|守题|借道|退稿/.test(v.message) ? v.message : ''
  return `${regionBd(v.region?.element ?? '魔')}<div class="journey-loot" data-count="${picks.length}" data-scroll="loot">
    <header><h1>挑一张带走</h1>${xpNote ? `<p>${esc(xpNote)}</p>` : ''}</header>
    ${bonusPanels ? `<div class="p2-bonus-stack">${bonusPanels}</div>` : ''}
    <nav class="jm-rewards" aria-label="战后拾遗">${picks.map(rewardPick).join('')}</nav>
    <div class="loot-preview-bar jm-loot-bar" data-loot-bar>
      <div class="lp-info"><strong data-lp-name>点一张牌预览效果</strong><small data-lp-meta></small><p data-lp-effect>选定后再收入藏卷</p></div>
      <button type="button" class="lp-confirm" data-loot-confirm aria-disabled="true">收进藏卷 →</button>
    </div>
    <footer>${book}${alternatives}</footer>
  </div>`
}

function map(v: GameView): string {
  const g = v.tutorialGuide?.active ? v.tutorialGuide : undefined
  LONG = v.nodes.length > 6
  const byId = new Map(v.nodes.map((n) => [n.id, n]))
  const edges = v.nodes.flatMap((a) =>
    a.links
      .map((id) => byId.get(id))
      .filter((b): b is MapNode => !!b)
      .map((b) => trailEdge(a, b, !!g)),
  )
  if (!g) return journey(v, edges)
  const nodes = v.nodes
    .map((n) => {
      const spot = hot(n)
      const count = n.monsterCount ?? 1
      return `<button class="node ${n.kind} ${n.status}${n.monsterName ? ' foe' : ''}${spot ? ' tg-spot' : ''}" title="${esc(n.detail)}" style="left:${PX(n.x)}%;top:${PY(n.y)}%"${attrs(n, `${n.label}${count > 1 ? '（' + count + ' 名敌人）' : ''}，${STATUS[n.status]}${n.disabled ? '，' + n.disabled : ''}`)}>
    ${n.kind === 'elite' ? FIRE : ''}<i aria-hidden="true">${nodeIcon(n, v.inRift)}${count > 1 ? `<em class="cnt">×${count}</em>` : ''}</i><span>${esc(n.label)}</span></button>`
    })
    .join('')
  const open = v.nodes.filter((n) => n.status === 'open')
  const acts = v.choices.filter((c) => !c.id.startsWith('path:'))
  const side = `<figure class="ex-region tg"><img class="plate" src="${esc(BITMAP_TUTORIAL_BACKDROP.url)}" alt="暮光秘林" draggable="false" decoding="async"><figcaption><span class="seal">序</span><span><small>序章教学 · 自底向上攀登</small><h2>${esc(v.region?.name ?? '暮光秘林 · 序章')}</h2></span></figcaption></figure>${tgStations(g)}`
  const sub = '序章教学 · 自底向上完成 4 站试炼'
  return `${tutorialBd()}<div class="scr ex-map tg" data-scroll="page"><aside class="ex-side" data-scroll="realm">
    ${side}${vitals(v)}${v.inRift ? '<p class="ex-rift">身处裂隙 · 走完副本回到主图</p>' : ''}${msg(v)}
    ${choices(acts, 'map', 'list')}
    <details class="ex-notes"><summary>可达地点 · ${open.length}</summary>${open.map((n) => `<p><b>${esc(n.label)}</b>${markKeywords(n.detail ?? '')}</p>`).join('')}</details></aside>
    <section class="ex-atlas" data-scroll="atlas" aria-label="${esc(v.title)}"><header><h1>星图</h1><p class="climb-sub">${sub}</p>
      <ul class="legend" aria-hidden="true"><li class="open">可前往</li><li class="visited">已踏足</li><li class="locked">未开启</li></ul></header>
    ${pathMenu(v)}${LONG ? '<div class="ex-trail-scroll" data-scroll="trail">' : ''}<div class="ex-trail${LONG ? ' long' : ''}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges.map((e) => e.path).join('')}</svg>${GAUGE}${edges.map((e) => e.arrow).join('')}${nodes}</div>${LONG ? '</div>' : ''}</section></div>`
}

/** 魔力之地：左侧圣坛立绘画框，右侧融合额度、三选一修行与离开 */
function sanctuary(v: GameView): string {
  const s = v.sanctuary!
  const g = v.tutorialGuide?.active ? v.tutorialGuide : undefined
  const art = BITMAP_SANCTUARIES[s.key]
  const pick = (id: string) => v.choices.find((c) => c.id === id)
  const study = pick('sanctuary:study'),
    meditate = pick('sanctuary:meditate'),
    explore = pick('sanctuary:explore'),
    leave = pick('sanctuary:leave')
  const big = (c: Choice | undefined, cls: string, title: string, sub: string, icon: string) =>
    c
      ? `<button class="ch sa-btn ${cls}${hot(c) ? ' tg-spot' : ''}"${attrs(c)}><i class="sa-ic" aria-hidden="true">${icon}</i><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${why(c)}</button>`
      : ''
  const tiers = s.tierCounts
    .map((t) => {
      const c = pick(t.actionId) ?? { id: t.actionId, label: t.tier, disabled: t.disabled }
      return `<button class="ch sa-tier${hot(c) ? ' tg-spot' : ''}" data-t="${t.tier}"${attrs({ ...c, disabled: c.disabled ?? t.disabled }, `汲取${s.element}系【${t.tier}】，${t.count} 张候选`)}><b>${t.tier}</b><small>${t.count}</small></button>`
    })
    .join('')
  const seal = s.key === 'tutorial' ? '序' : s.element
  const realm = g ? '暮光秘林' : (v.region?.name ?? s.element + '域')
  const quota = `<span class="sa-quota${s.fusesLeft ? '' : ' none'}">剩 <b>${s.fusesLeft}</b>/${s.fusesMax} 次（离场作废）</span>`
  return `${img('bd sa-bd', art)}<div class="scr ex-sanctuary" data-el="${s.element}" style="${elVars(s.element)}">
    <figure class="sa-art" title="${esc(s.desc)}">${img('sa-pic', art, s.name)}<figcaption><span class="seal">${seal}</span><span><small>${esc(realm)}</small><h1>${esc(s.name)}</h1></span></figcaption></figure>
    <section class="sa-panel" data-scroll="sanctuary">
      ${g ? tgStations(g, 'row') : ''}${msg(v)}
      ${sanctuaryLendingPanel(s.lending)}
      <div class="sa-sec fuse"><header><i>①</i><b>融合</b>${quota}</header>
        ${big(study, 'gold', '进入书房融合', '', '✦')}</div>
      <div class="sa-sec train${s.trained ? ' done' : ''}"><header><i>②</i><b>修行</b><small>${s.trained ? '已完成' : '三选一'}</small></header>
        ${s.trainResult ? `<p class="sa-receipt" role="status">✓ ${esc(s.trainResult)}</p>` : ''}
        <div class="sa-draw"><h4>汲取${esc(s.element)}系</h4><nav class="sa-tiers" aria-label="指定等阶">${tiers}</nav></div>
        <div class="sa-pair">${big(meditate, 'med', '冥想', '+100 经验 · +2 血', '☯')}${big(explore, 'exp', '奇遇', '本域事件', '✧')}</div>
      </div>
      <footer class="sa-foot">${leave ? `<button class="ch sa-leave${hot(leave) ? ' tg-spot' : ''}"${attrs(leave)}><b>离开 ▸</b>${why(leave)}</button>` : ''}</footer>
    </section></div>`
}

function scene(v: GameView): string {
  const g = v.tutorialGuide?.active ? v.tutorialGuide : undefined
  const el = v.region?.element ?? '魔'
  const reward = v.phase === 'reward'
  if (reward && !g) {
    const picks = v.choices.filter((c) => c.id.startsWith('take:'))
    if (picks.length) return spoils(v, picks)
  }
  const end = v.phase === 'win' || v.phase === 'loss'
  const pic = g ? BITMAP_TUTORIAL_BACKDROP.url : scenic(el)
  const illus = reward
    ? ''
    : `<figure class="ex-illus${g ? ' tg' : ''}" data-el="${el}">${img('plate', pic, v.region?.name ?? '')}${
        v.phase === 'event' || v.phase === 'win' ? img('mage', svgUrl('mage', mageBack)) : ''
      }${v.region ? `<figcaption><span class="seal">${g ? '序' : el}</span>${esc(v.region.name)}</figcaption>` : ''}</figure>`
  const journal =
    end && v.journal.length
      ? `<section class="ex-journal"><h3>旅途手记</h3><ol>${v.journal
          .slice(-8)
          .map((j) => `<li>${esc(j)}</li>`)
          .join('')}</ol></section>`
      : ''
  const clear = g?.stepId === 'clear'
  return `${g ? tutorialBd() : regionBd(el)}<div class="scr ex-scene ${v.phase}${g ? ' tg' : ''}${clear ? ' tg-clear' : ''}">${illus}
    <section class="ex-tale" data-scroll="tale"><header>${clear ? '<p class="tg-seal" aria-hidden="true">✦ 序章 · 四站全通 ✦</p>' : ''}<h1>${esc(v.title)}</h1>${v.subtitle ? `<p class="sub">${markKeywords(v.subtitle)}</p>` : ''}</header>${v.firstHint ? `<p class="ex-first-hint" role="note"><i>✦</i> ${esc(v.firstHint.text)}</p>` : ''}${msg(v)}
    ${g ? tgStations(g, 'row') : ''}${end ? vitals(v) : ''}${offers(v)}${v.canStudyHere?'<button class="sb-btn ghost" data-action="study" data-tip="法术书｜调序后可返回继续选择">整备法术书</button>':''}${journal}</section></div>`
}

export function expeditionScreen(v: GameView): string {
  HL = new Set(v.tutorialGuide?.active ? v.tutorialGuide.highlightActions : [])
  const body =
    v.phase === 'title'
      ? title(v)
      : v.phase === 'gift' && v.gift
        ? giftScreen(v)
        : v.phase === 'realm' && v.realmOffers
          ? realmScreen(v)
          : v.phase === 'map'
            ? map(v)
            : v.phase === 'study' && v.study
              ? studyScreen(v, studyBd())
              : v.phase === 'event' && v.sanctuary
                ? sanctuary(v)
                : scene(v)
  return `<main class="expedition-root phase-${v.phase}${v.phase === 'event' && v.sanctuary ? ' phase-sanctuary' : ''}${v.tutorialGuide?.active ? ' tg-on' : ''}" data-el="${v.region?.element ?? '魔'}" style="${elVars(v.region?.element ?? '魔')}" lang="zh-CN">${body}</main>`
}
