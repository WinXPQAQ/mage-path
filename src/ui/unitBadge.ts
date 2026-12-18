// 多怪共享几何序号章（圆① / 方② / 正三角③）与血条/详情用怪物头部裁切头像。
// 正式战 FieldHud 与教学 L9 classroom 共用同一套几何符号、对比色与尺寸。
import { BITMAP_ACTORS } from './art/bitmapManifest'
import { esc } from './cardViews'

export type BadgeSize = 'mini' | 'plate' | 'tip'

const CIRCLED_BADGES = ['①', '②', '③', '④', '⑤'] as const

export function unitBadgeLabel(index: number) {
  return CIRCLED_BADGES[index] ?? `${index + 1}号`
}

/** 固定阵位几何序号章：数字始终正立；死亡不重编号；聚焦高亮切暖金 #ffda78。 */
export function unitBadge(index: number, size: BadgeSize = 'mini', lit = false) {
  const num = index + 1
  const cls = `u-badge u-sz-${size}${lit ? ' u-lit' : ''}`
  const aria = unitBadgeLabel(index)
  if (index === 0) {
    return `<span class="${cls} u-circle" data-unit="${index}" aria-label="${aria}">${num}</span>`
  }
  if (index === 1) {
    return `<span class="${cls} u-square" data-unit="${index}" aria-label="${aria}">${num}</span>`
  }
  if (index === 2) {
    return `<span class="${cls} u-tri" data-unit="${index}" aria-label="${aria}"><svg viewBox="0 0 24 22" aria-hidden="true"><polygon points="12,1.5 22.8,20.5 1.2,20.5"/></svg><b>${num}</b></span>`
  }
  return `<span class="${cls} u-other" data-unit="${index}" aria-label="${aria}">${num}</span>`
}

/** 群体攻击三点扇形标（仅用于我方群体蓝卡右上角，避免标成单敌号章） */
export function aoeFanBadge() {
  return `<span class="u-badge u-sz-mini u-aoe" aria-label="全体敌人"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 14 Q10 6 16 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="5" cy="12" r="2.1" fill="currentColor"/><circle cx="10" cy="7.5" r="2.1" fill="currentColor"/><circle cx="15" cy="12" r="2.1" fill="currentColor"/></svg></span>`
}

const ACTOR_HEAD_ALIAS: Record<string, string> = {
  火焰史莱姆: '凝胶史莱姆',
  监考魔像: '铜石守卫',
  辉镜使: '双生镜使',
  棱镜使: '双生镜使',
  蚀盾子泥: '酸蚀史莱姆',
  酸吐子泥: '酸蚀史莱姆',
}

/** 头部裁切头像信息：仅用于血条铭牌、悬停/长按详情浮卡与放大态，严禁塞入迷你意图卡。 */
export function monsterHeadArt(label: string): { url: string; ember?: boolean } | undefined {
  const mapped = ACTOR_HEAD_ALIAS[label] ?? label
  const bmp = BITMAP_ACTORS[mapped]
  if (!bmp) return undefined
  return { url: bmp.url, ember: label === '火焰史莱姆' }
}

export function monsterHeadImg(label: string, cls = 'u-head') {
  const art = monsterHeadArt(label)
  if (!art) return ''
  return `<span class="${cls}${art.ember ? ' u-ember' : ''}" aria-hidden="true"><img src="${esc(art.url)}" alt="" draggable="false"></span>`
}
