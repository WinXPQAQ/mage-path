// 卡牌详情的图标词典：覆盖 src/game/types.ts 的 48 个 cardGlyphIcons 与 9 个元素徽标。
// 24×24，粗墨线 + 平涂彩色，与 keywords.ts 同一套画法。
import type { CardGlyphIcon, Element } from '../../game/types'
import { keyword, keywordIcon } from './keywords'

const INK = '#120e18'
const S = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`
const INK2 = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`

const SHIELD = 'M12 2.5 L20 5.5 C20 13 17 18 12 21.5 C7 18 4 13 4 5.5Z'
const PAGE = 'M5 3 H15 L19 7 V21 H5Z'
const FLAME = 'M12 2 C16 7 19 10 18 15 C17 19 14.5 21.5 12 21.5 C8 21.5 5.5 18.5 6 14.5 C6.5 11 9 10 9 6.5 C11 8.5 11 10.5 12 11.5 C13 8 12 5 12 2Z'
const DROP = 'M12 2 C15 7 19 11 19 15 A7 7 0 0 1 5 15 C5 11 9 7 12 2Z'
const BOLT = 'M13.5 2 L5 13.5 H11 L9.5 22 L19 9.5 H13Z'
const STAR = 'M12 2 L14.3 8.8 L21 7 L16.6 12 L21 17 L14.3 15.2 L12 22 L9.7 15.2 L3 17 L7.4 12 L3 7 L9.7 8.8Z'

const DMG = '#ff6a4a'
const DEF = '#8fd4ff'
const DEB = '#c9a8ff'
const BUFF = '#ffd27a'
const COST = '#ffb35a'
const SPEC = '#eef2ff'

type Icon = [color: string, shape: string]

const ICONS: Record<CardGlyphIcon, Icon> = {
  dmg: [DMG, `<path d="${STAR}" fill="{C}" ${S}/>`],
  aoe: [DMG, `<path d="M7 2.5 L8.4 6 L12 7.4 L8.4 8.8 L7 12.3 L5.6 8.8 L2 7.4 L5.6 6Z" fill="{C}" ${INK2}/><path d="M17 9 L18.3 12.2 L21.5 13.5 L18.3 14.8 L17 18 L15.7 14.8 L12.5 13.5 L15.7 12.2Z" fill="{C}" ${INK2}/><path d="M9 14 L10.2 16.8 L13 18 L10.2 19.2 L9 22 L7.8 19.2 L5 18 L7.8 16.8Z" fill="{C}" ${INK2}/>`],
  splash: ['#ff9c42', `<path d="M4 19 L9.5 13.5 L6.5 9.5 L12 11 L15.5 4.5 L15 11.5 L21 12.5 L15 15.5 L17 21 L12 16.5 L6 20.5Z" fill="{C}" ${S}/><circle cx="12.5" cy="13.5" r="2.6" fill="#fff4c2"/><path d="M5 5 L8.5 7.5 M20 5.5 L17.5 8.5 M21.5 18 L18.5 17" stroke="#ffd27a" stroke-width="1.8" stroke-linecap="round"/>`],
  pierce: [DMG, `<path d="${SHIELD}" fill="#2a2236" ${S}/><path d="M13 2 L3 14 M15 4 L8 15" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M13 2 L17 4 L15 7Z" fill="#fff" ${INK2}/>`],
  block: [DEF, `<path d="${SHIELD}" fill="{C}" ${S}/><path d="M8 9 H16" fill="none" ${S}/>`],
  shield: [DEF, `<path d="M12 2 L20 6.5 V14 L12 22 L4 14 V6.5Z" fill="{C}" ${S}/><path d="M12 6 L16.5 8.6 V13 L12 17.5Z" fill="#e6fbff"/>`],
  heal: ['#6ad05a', `<path d="M12 21 C5 16 3 12 3.5 8.5 C4 5 8 4 12 8 C16 4 20 5 20.5 8.5 C21 12 19 16 12 21Z" fill="{C}" ${S}/><path d="M10.2 9 H13.8 V11.4 H16.2 V15 H13.8 V17.4 H10.2 V15 H7.8 V11.4 H10.2Z" fill="#f0fff0" stroke="${INK}" stroke-width="1"/>`],
  mana: ['#2b74ff', `<path d="${DROP}" fill="{C}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 14.5 A3.4 3.4 0 0 1 9.4 11" stroke="#bcdcff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`],
  page: ['#4fd17e', `<path d="${PAGE}" fill="{C}" ${S}/><path d="M15 3 V7 H19" fill="none" ${S}/><path d="M8 11 H16 M8 14.5 H16 M8 18 H13" stroke="#0c3a1e" stroke-width="1.6" stroke-linecap="round"/>`],
  fatigue: ['#c9952f', `<path d="${PAGE}" fill="{C}" ${S}/><path d="M15 3 V7 H19" fill="none" ${S}/><path d="M8 16 Q12 13 16 16" stroke="#3a2208" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M7 19 H17" stroke="#3a2208" stroke-width="1.4" stroke-linecap="round"/>`],
  charge: [BUFF, `<circle cx="12" cy="12" r="8.5" fill="none" stroke="{C}" stroke-width="3.4"/><path d="M12 6.5 V12 L15.5 14.5" fill="none" ${S}/><circle cx="12" cy="12" r="2" fill="{C}" ${INK2}/>`],
  temp_up: ['#ff9a50', `<path d="M10 3.5 A2 2 0 0 1 14 3.5 V13.6 A4.6 4.6 0 1 1 10 13.6Z" fill="#fff4e8" ${S}/><circle cx="12" cy="17.4" r="2.6" fill="{C}"/><path d="M12 15 V9 M9.4 11.4 L12 8.8 L14.6 11.4" stroke="#ff6a2a" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`],
  temp_down: ['#6fd8ff', `<path d="M10 3.5 A2 2 0 0 1 14 3.5 V13.6 A4.6 4.6 0 1 1 10 13.6Z" fill="#eaf9ff" ${S}/><circle cx="12" cy="17.4" r="2.6" fill="{C}"/><path d="M12 8.8 V15 M9.4 12.2 L12 14.8 L14.6 12.2" stroke="#2a86b8" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`],
  temp: ['#ffb35a', `<path d="M10 3.5 A2 2 0 0 1 14 3.5 V13.6 A4.6 4.6 0 1 1 10 13.6Z" fill="#fff4e8" ${S}/><circle cx="12" cy="17.4" r="2.6" fill="{C}"/><path d="M8.5 10 L15.5 10 M12 6.5 V10" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`],
  burn: [DMG, `<path d="${FLAME}" fill="{C}" ${S}/><path d="M12 13 C14 15 14 18 12 19.5 C10 18 10 15 12 13Z" fill="#ffd27a"/>`],
  ignite: ['#ffb040', `<path d="${STAR}" fill="{C}" ${S}/><circle cx="12" cy="12" r="3" fill="#fff4c8"/>`],
  oil: ['#d8a44a', `<path d="M7 4 H17 L15 20 H9Z" fill="{C}" ${S}/><path d="M7.6 9 H16.4" stroke="${INK}" stroke-width="1.3"/><path d="M12 2.4 C13.6 4.6 15.4 6.6 15.4 8.6 A3.4 3.4 0 0 1 8.6 8.6 C8.6 6.6 10.4 4.6 12 2.4Z" fill="#ffe08a" stroke="${INK}" stroke-width="1.4"/>`],
  freeze: ['#8fe6ff', `<path d="M12 2.5 V21.5 M4.2 7 L19.8 17 M4.2 17 L19.8 7" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M12 2.5 V21.5 M4.2 7 L19.8 17 M4.2 17 L19.8 7" stroke="{C}" stroke-width="2.2" stroke-linecap="round"/>`],
  ice_seal: ['#d6f6ff', `<rect x="5" y="4" width="14" height="16" rx="3" fill="#dff8ff" stroke="${INK}" stroke-width="2"/><path d="M9 8 V16 M15 8 V16 M9 12 H15" stroke="#3a9cc8" stroke-width="1.8" stroke-linecap="round"/><path d="M4 3 L8 7 M20 3 L16 7 M4 21 L8 17 M20 21 L16 17" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`],
  slow: ['#9fd8ff', `<circle cx="12" cy="12" r="8.5" fill="none" stroke="${INK}" stroke-width="4"/><path d="M12 4 V12 L17.5 15" fill="none" stroke="{C}" stroke-width="2.4" stroke-linecap="round"/>`],
  paralyze: ['#c9bcff', `<path d="M13.5 2 L5 13 H10.6 L9 22 L19 9.5 H13Z" fill="{C}" ${S}/><path d="M4 6 L7 9 M20 15 L17 18 M17 4 L19 7" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`],
  surge: ['#a898ff', `<path d="M2 15 Q6 8 10 15 T18 15 T26 15" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M2 15 Q6 8 10 15 T18 15 T26 15" fill="none" stroke="{C}" stroke-width="2.4" stroke-linecap="round"/><path d="M12 6 L15 2 L18 6Z" fill="{C}" ${INK2}/>`],
  short_circuit: ['#ffe45c', `<path d="M13 2 L7 12 H11 L9.6 19" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M13 2 L7 12 H11 L9.6 19" fill="none" stroke="{C}" stroke-width="2.2" stroke-linejoin="round"/><path d="M15.5 9 L19.5 12.5 L15 15.5" fill="none" stroke="#ff6a4a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 18 L21 21 M21 18 L18 21" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`],
  overload: [COST, `<rect x="5" y="5" width="14" height="14" rx="3" fill="{C}" ${S}/><path d="M8.5 5 V2.5 M15.5 5 V2.5" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M13 8 L10 12.5 H12.4 L10.8 16.5 L15 11.5 H12.6Z" fill="#fff" ${INK2}/>`],
  delay: ['#8fe0ff', `<path d="M3 12 H17 M17 12 L12 7 M17 12 L12 17" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 12 H17 M17 12 L12 7 M17 12 L12 17" fill="none" stroke="{C}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19.5" cy="12" r="3" fill="#fff" stroke="${INK}" stroke-width="1.4"/>`],
  defer: ['#8fe0ff', `<path d="M6 3 V13 Q6 17 10 17 H17 M17 17 L13 13 M17 17 L13 21" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 3 V13 Q6 17 10 17 H17 M17 17 L13 13 M17 17 L13 21" fill="none" stroke="{C}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`],
  corrode: ['#9ee034', `<path d="${DROP}" fill="{C}" ${S}/><circle cx="9" cy="14" r="1.2" fill="${INK}"/><circle cx="14" cy="12.5" r="1.6" fill="${INK}"/><path d="M8 20.5 C8 21.6 9.6 21.6 9.6 20.5" fill="none" ${INK2}/>`],
  perm_corrode: ['#9ee034', `<path d="${DROP}" fill="{C}" ${S}/><path d="M7.2 14.5 A2 2 0 0 1 10.2 14.5 A2 2 0 0 1 14 14.5" fill="none" ${INK2}/><path d="M9.6 10.5 Q12 8 14.4 10.5" fill="none" ${INK2}/>`],
  fire_poison: ['#ff7a3a', `<path d="${FLAME}" transform="translate(-2 1) scale(.78)" fill="{C}" ${S}/><path d="${DROP}" transform="translate(9 6) scale(.55)" fill="#9ee034" ${S}/>`],
  ice_poison: ['#7fd8ff', `<path d="M9 2.5 V14 M3.5 5.5 L14.5 11 M3.5 11 L14.5 5.5" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="M9 2.5 V14 M3.5 5.5 L14.5 11 M3.5 11 L14.5 5.5" stroke="{C}" stroke-width="1.8" stroke-linecap="round"/><path d="${DROP}" transform="translate(10 10) scale(.5)" fill="#9ee034" ${S}/>`],
  momentum: [BUFF, `<path d="M3 5 H8 L14 12 L8 19 H3 L9 12Z" fill="{C}" ${S}/><path d="M11 5 H16 L22 12 L16 19 H11 L17 12Z" fill="{C}" ${S}/>`],
  counter: ['#eeadff', `<circle cx="12" cy="12" r="9" fill="#341944" ${S}/><circle cx="12" cy="12" r="8.3" fill="none" stroke="{C}" stroke-width="2.6"/><path d="M18.5 5.5 5.5 18.5" stroke="#fff2cd" stroke-width="3" stroke-linecap="round"/>`],
  quick: ['#7ff6ff', `<path d="M3 13 L14 4 L12.5 9.5 H21 L10 20 L11.5 14.5Z" fill="{C}" ${S}/>`],
  seal: ['#ff8872', `<path d="M12 21 C6 16 2 12 2.5 7.7 C3 3 8 2.6 12 7 C16 2.6 21 3 21.5 7.7 C22 12 18 16 12 21Z" fill="{C}" ${S}/><path d="M4 20 20 4" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M4 20 20 4" stroke="#fff7de" stroke-width="2.6" stroke-linecap="round"/>`],
  fragile: ['#c4ccd8', `<path d="${SHIELD}" fill="none" ${S}/><path d="M12 3 L9.5 9 L14 12 L10.5 16 L12.5 21" fill="none" stroke="#ff6a4a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`],
  weak: ['#b0a8c0', `<circle cx="12" cy="6.5" r="3.6" fill="{C}" ${S}/><path d="M12 10 V16 M6 21 L12 16 L18 21" fill="none" ${S}/>`],
  heavy: ['#8a8a9a', `<path d="M5 9 H19 L21 15 H3Z" fill="{C}" ${S}/><path d="M9 9 V6 H15 V9" fill="none" ${S}/><path d="M3 15 H21 V18 H3Z" fill="#5a5a68" ${S}/>`],
  dazzle: ['#ffe680', `<circle cx="12" cy="12" r="4.5" fill="{C}" ${S}/><path d="M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22 M4.9 4.9 L7 7 M17 17 L19.1 19.1 M4.9 19.1 L7 17 M17 7 L19.1 4.9" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`],
  bleed: ['#e04a5a', `<path d="${DROP}" fill="{C}" ${S}/><path d="M9.4 14 A2.6 2.6 0 0 1 9.8 11.4" stroke="#ffc8cc" stroke-width="1.8" fill="none" stroke-linecap="round"/>`],
  mirror: ['#b8e6ff', `<path d="M12 2 L19 5 V12 C19 17 15.5 20 12 22 C8.5 20 5 17 5 12 V5Z" fill="#dff4ff" ${S}/><path d="M12 3 V21" stroke="${INK}" stroke-width="1.4"/><path d="M7 9 L10 12 L7 15" fill="none" ${INK2}/><path d="M17 9 L14 12 L17 15" fill="none" ${INK2}/>`],
  deflect: ['#a8f0ff', `<path d="M3 18 Q10 18 12 11 T21 5" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M3 18 Q10 18 12 11 T21 5" fill="none" stroke="{C}" stroke-width="2" stroke-linecap="round"/><path d="M21 5 L15.6 5.4 L19.6 9.4Z" fill="{C}" ${INK2}/>`],
  purity: ['#6fd8ff', `<circle cx="12" cy="12" r="8" fill="{C}" ${S}/><circle cx="12" cy="12" r="4" fill="#dff8ff" stroke="${INK}" stroke-width="1.2"/><circle cx="9.6" cy="9.4" r="1.2" fill="#fff"/>`],
  window: ['#8fe6ff', `<rect x="3" y="4" width="9" height="16" rx="2" fill="{C}" ${S}/><rect x="13" y="4" width="8" height="16" rx="2" fill="#2a2236" ${S}/><path d="M16 9 L19 12 L16 15" fill="none" ${INK2}/>`],
  sleep: ['#b0a8ff', `<path d="M5 5 H11 L5 12 H11" fill="none" ${S}/><path d="M14 12 H19 L14 18 H19" fill="none" ${INK2}/><circle cx="18" cy="5" r="2.4" fill="{C}" ${INK2}/>`],
  potential: [BUFF, `<path d="M3 21 H21" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><rect x="4" y="14" width="4" height="6" fill="{C}" ${S}/><rect x="10" y="10" width="4" height="10" fill="{C}" ${S}/><rect x="16" y="5" width="4" height="15" fill="{C}" ${S}/>`],
  handle: ['#c8b0ff', `<circle cx="9" cy="12" r="5.5" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="15" cy="12" r="5.5" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="9" cy="12" r="5.5" fill="none" stroke="{C}" stroke-width="2"/><circle cx="15" cy="12" r="5.5" fill="none" stroke="{C}" stroke-width="2"/>`],
  law: ['#ffd27a', `<path d="M4 4 H12 V21 H4Z" fill="#3a2a14" ${S}/><path d="M12 4 H20 V21 H12Z" fill="#2a2236" ${S}/><path d="M7 8 H9 M7 11 H9 M15 8 H17 M15 11 H17" stroke="{C}" stroke-width="1.6" stroke-linecap="round"/><path d="M12 2 V22" stroke="${INK}" stroke-width="1.6"/>`],
  special: [SPEC, `<path d="M12 2 L14.6 9 L22 9.6 L16.4 14.2 L18.4 21.4 L12 17.4 L5.6 21.4 L7.6 14.2 L2 9.6 L9.4 9Z" fill="{C}" ${S}/>`],
}

const cache = new Map<string, string>()

/** 24×24 图标 data URI（与关键词图标同尺寸） */
export function glyphIcon(key: CardGlyphIcon, cls = 'cf-ic') {
  let u = cache.get(key)
  if (!u) {
    const [color, shape] = ICONS[key] ?? ICONS.special
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${shape.replaceAll('{C}', color)}</svg>`
    u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    cache.set(key, u)
  }
  return `<img class="${cls}" src="${u}" alt="" draggable="false">`
}

/** 元素徽标：彩色宝石圆片 + 简短纹样 */
const ELEMS: Record<Element, [string, string]> = {
  火: ['#ff8a3a', `<path d="M8 15.5 C8 12.5 10 11 10.6 9 C12.6 10.6 15 12.4 15 15.2 A3.5 3.5 0 0 1 8 15.5Z" fill="#ffe0a8" stroke="${INK}" stroke-width="1.3"/>`],
  冰: ['#8fe8ff', `<path d="M12 6 V18 M7 9 L17 15 M7 15 L17 9" stroke="#eafcff" stroke-width="2" stroke-linecap="round"/>`],
  电: ['#c9bcff', `<path d="M13 6 L8.5 12.5 H11.4 L10.4 18 L15.5 11.2 H12.5Z" fill="#fff3b0" stroke="${INK}" stroke-width="1.2"/>`],
  魔: ['#d490ff', `<path d="M12 5.5 L14 9.6 L18.5 10.4 L15.4 13.6 L16 18 L12 16 L8 18 L8.6 13.6 L5.5 10.4 L10 9.6Z" fill="#f3ddff" stroke="${INK}" stroke-width="1.2"/>`],
  力: ['#ecbc6c', `<path d="M8 13 L12 8 L16 13 L12 18Z" fill="#fff0cc" stroke="${INK}" stroke-width="1.3"/>`],
  光: ['#fff2a8', `<circle cx="12" cy="12" r="3.4" fill="#fffbe6" stroke="${INK}" stroke-width="1.2"/><path d="M12 5 V7 M12 17 V19 M5 12 H7 M17 12 H19 M7 7 L8.4 8.4 M15.6 15.6 L17 17 M7 17 L8.4 15.6 M15.6 8.4 L17 7" stroke="#fffbe6" stroke-width="1.8" stroke-linecap="round"/>`],
  重: ['#9068d8', `<path d="M7 8 H17 L19 15 H5Z" fill="#d8c4ff" stroke="${INK}" stroke-width="1.2"/><path d="M5 15 H19 V18 H5Z" fill="#a07ce0" stroke="${INK}" stroke-width="1.2"/>`],
  风: ['#7af0c8', `<path d="M5 10 H14 A2 2 0 1 0 12 7.5 M5 14 H16 A2 2 0 1 1 14 16.5" fill="none" stroke="#dcfff4" stroke-width="2" stroke-linecap="round"/>`],
  蚀: ['#9ee034', `<path d="M12 6 C14 9 16.5 11.4 16.5 14 A4.5 4.5 0 0 1 7.5 14 C7.5 11.4 10 9 12 6Z" fill="#e4ffb0" stroke="${INK}" stroke-width="1.2"/><circle cx="10.4" cy="13.6" r=".9" fill="${INK}"/><circle cx="13.4" cy="15" r=".8" fill="${INK}"/>`],
}
const elemCache = new Map<Element, string>()
export function elementBadge(el: Element, cls = 'cf-el') {
  let u = elemCache.get(el)
  if (!u) {
    const [c, inner] = ELEMS[el] ?? ELEMS.魔
    u =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${c}" stroke="${INK}" stroke-width="2"/><circle cx="12" cy="12" r="7.6" fill="#120e18" fill-opacity=".28"/>${inner}</svg>`,
      )
    elemCache.set(el, u)
  }
  return `<img class="${cls}" src="${u}" alt="${el}" draggable="false">`
}

/** 【物理】徽标：铁锻重锤 + 交叉短刃，敌方物理意图与关键词释义共用 */
export function physicalIcon(cls = 'cf-ic') {
  return keywordIcon(keyword('物理')!, cls)
}
