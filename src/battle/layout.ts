// 战斗舞台的唯一几何来源。Phaser 舞台与 DOM HUD 都从这里取坐标。
// 坐标单位为 Phaser 逻辑像素（与 #ui-stage 设计像素相同）。HUD 另按 k 缩放成 1920 宽的设计空间。

import { BATTLE_BG_H, BATTLE_BG_STAGE, BATTLE_BG_W } from '../ui/art/realmBattleBg'
import { MAGE_SHOULDER } from '../ui/art/battleActors'

export interface EnemySlot {
  x: number
  footY: number
  scale: number
  depth: number
}

export interface BattleLayout {
  W: number
  H: number
  /** HUD 设计空间缩放：设计像素 × k = 逻辑像素 */
  k: number
  /** HUD 设计空间尺寸 */
  dw: number
  dh: number
  /** w/h 为背景源尺寸，scale 为源像素 → 逻辑像素 */
  bg: { x: number; y: number; scale: number; w: number; h: number }
  mage: { x: number; y: number; scale: number }
  staffTip: { x: number; y: number }
  /** 法师身前护盾中心 */
  ward: { x: number; y: number }
  /** 法师受击点 */
  heroHit: { x: number; y: number }
  stage: { cx: number; groundY: number; rx: number; ry: number }
  enemies: EnemySlot[]
}

/** 不同敌人数量在石台椭圆上的相对站位：dx 为 rx 的倍数，dy 为 ry 的倍数（负值靠后） */
const FORMATIONS: Record<number, { dx: number; dy: number; s: number }[]> = {
  1: [{ dx: 0, dy: 0.04, s: 1 }],
  // 右侧敌人的铭牌落在右下操作区上方，纵向不得低于 dy≈0.06，否则会压到「撤回 / 清空」
  2: [
    { dx: -0.52, dy: -0.42, s: 0.88 },
    { dx: 0.42, dy: 0.02, s: 0.94 },
  ],
  3: [
    { dx: -0.66, dy: -0.28, s: 0.84 },
    { dx: 0.02, dy: -0.66, s: 0.8 },
    { dx: 0.66, dy: 0.02, s: 0.9 },
  ],
}

/** 背景源尺寸与石台椭圆；位图背景按各自登记的几何，矢量背景用 BATTLE_BG_STAGE */
export interface BackdropGeom {
  w: number
  h: number
  stage: { cx: number; groundY: number; rx: number; ry: number }
}
const VECTOR_GEOM: BackdropGeom = { w: BATTLE_BG_W, h: BATTLE_BG_H, stage: BATTLE_BG_STAGE }

export function computeLayout(W: number, H: number, enemyCount: number, enemyHalfWidths: number[] = [], geom: BackdropGeom = VECTOR_GEOM): BattleLayout {
  // 1920×1080 为基准。更窄的横屏整体缩小 HUD，竖屏按宽度缩。
  const k = Math.min(1, W / 1920, H / 1080)
  const bgScale = Math.max(W / geom.w, H / geom.h)
  const bg = { x: (W - geom.w * bgScale) / 2, y: (H - geom.h * bgScale) / 2, scale: bgScale, w: geom.w, h: geom.h }
  const stage = {
    cx: bg.x + geom.stage.cx * bgScale,
    groundY: bg.y + geom.stage.groundY * bgScale,
    rx: geom.stage.rx * bgScale,
    ry: geom.stage.ry * bgScale,
  }
  const mageScale = k
  const mage = { x: 0, y: H, scale: mageScale }
  const staffTip = {
    x: MAGE_SHOULDER.staffTip.x * mageScale,
    y: H - (MAGE_SHOULDER.h - MAGE_SHOULDER.staffTip.y) * mageScale,
  }
  const n = Math.max(1, Math.min(3, enemyCount))
  const form = FORMATIONS[n]
  const enemies: EnemySlot[] = []
  for (let i = 0; i < enemyCount; i++) {
    const f = form[Math.min(i, form.length - 1)]
    enemies.push({
      x: stage.cx + f.dx * stage.rx,
      footY: stage.groundY + f.dy * stage.ry,
      scale: f.s * k,
      depth: 20 + Math.round(f.dy * 10) + 10,
    })
  }
  // 窄屏：最右侧敌人不得出画
  const margin = 48 * k
  let overflow = 0
  enemies.forEach((e, i) => {
    const half = (enemyHalfWidths[i] ?? 160) * e.scale
    overflow = Math.max(overflow, e.x + half - (W - margin))
  })
  if (overflow > 0) for (const e of enemies) e.x -= overflow
  return {
    W,
    H,
    k,
    dw: W / k,
    dh: H / k,
    bg,
    mage,
    staffTip,
    ward: { x: staffTip.x - 40 * k, y: staffTip.y + 150 * k },
    heroHit: { x: 330 * k, y: H - 300 * k },
    stage,
    enemies,
  }
}

/** 扇面手牌的固定插槽（HUD 设计坐标） */
export interface HandSlot {
  x: number
  y: number
  rot: number
}
export const CARD_W = 216
export const CARD_H = 302
export function handSlots(n: number, dw: number, dh: number): HandSlot[] {
  if (!n) return []
  const R = 2100
  // ≤4 张互不遮挡；5 张在 1920 设计宽下压 20px，更宽的屏幕逐步放开到 210
  const spacing =
    n <= 3 ? 228 : n === 4 ? 216 : n === 5 ? Math.min(210, 196 + Math.max(0, dw - 1920) / 8) : Math.max(96, 760 / (n - 1))
  const step = Math.asin(Math.min(0.9, spacing / R))
  const cx = dw / 2
  const top = dh - 296
  const out: HandSlot[] = []
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) * step
    out.push({ x: cx + R * Math.sin(t), y: top + R * (1 - Math.cos(t)), rot: (t * 180) / Math.PI })
  }
  return out
}

/** 敌方意图小卡（HUD 设计坐标）：116×160，行内间距 12，顶栏 84 高，「迎战」签凸出卡顶 27 */
const MINI_W = 116
const MINI_H = 160
const MINI_GAP = 12
const INTENT_TOP = 96
const ROW_GAP = 16
export interface IntentRowIn {
  /** 立绘中心 x、贴图顶 y、贴图宽（设计坐标） */
  x: number
  top: number
  w: number
  /** 意图张数与行缩放 */
  n: number
  scale: number
}
export interface IntentRow {
  /** 行中心 x 与行底 y：配合 translate(-50%, -100%) scale(s)、transform-origin 50% 100% */
  x: number
  bottom: number
  /** 头顶放不下，改挂在立绘左上方 */
  side: boolean
}
/** 意图行站位：默认压在头顶；高个层主头顶到顶栏放不下时挂到立绘左上；相邻行左右推开并夹在画内 */
export function intentRows(rows: (IntentRowIn | undefined)[], dw: number): (IntentRow | undefined)[] {
  const out = rows.map((r) => {
    if (!r) return undefined
    const w = (r.n * MINI_W + (r.n - 1) * MINI_GAP) * r.scale
    const h = MINI_H * r.scale
    const above = r.top - 14
    if (above - h >= INTENT_TOP) return { x: r.x, bottom: above, side: false, w, h }
    return { x: r.x - r.w * 0.4 - w / 2, bottom: INTENT_TOP + h, side: true, w, h }
  })
  const live = out.filter((r): r is NonNullable<typeof r> => !!r).sort((a, b) => a.x - b.x)
  const overlap = (a: (typeof live)[number], b: (typeof live)[number]) =>
    Math.min(a.bottom, b.bottom) - Math.max(a.bottom - a.h, b.bottom - b.h) > 0 ? a.x + a.w / 2 + ROW_GAP - (b.x - b.w / 2) : 0
  for (let pass = 0; pass < 6; pass++) {
    let moved = false
    for (let i = 0; i + 1 < live.length; i++) {
      const d = overlap(live[i], live[i + 1])
      if (d > 0.5) {
        live[i].x -= d / 2
        live[i + 1].x += d / 2
        moved = true
      }
    }
    if (!moved) break
  }
  // 夹在画内：最右一行顶到右缘就往左收，挤到的左邻依次让位
  const last = live.at(-1)
  if (last) last.x -= Math.max(0, last.x + last.w / 2 - (dw - ROW_GAP))
  for (let i = live.length - 2; i >= 0; i--) live[i].x -= Math.max(0, overlap(live[i], live[i + 1]))
  return out.map((r) => r && { x: r.x, bottom: r.bottom, side: r.side })
}

// The battlefield is the upper half of the screen. Pin the painted platform
// to the actors' feet even when a tall screen crops most of the landscape.
export function fieldLayout(W:number,H:number, actors:{w:number;h:number;fit:number}[],geom:BackdropGeom=VECTOR_GEOM):BattleLayout{
  const portrait=H>W
  const count=actors.length
  const k=Math.min(W/1580,H/1080)
  const floor=H*(portrait?.425:.466)
  const centre=W*(count>2?.674:portrait?.723:.744)
  const bgScale=Math.max(centre/geom.stage.cx,(W-centre)/(geom.w-geom.stage.cx),floor/geom.stage.groundY,H*(portrait?.72:.92)/geom.h)
  const bg={x:centre-geom.stage.cx*bgScale,y:floor-geom.stage.groundY*bgScale,scale:bgScale,w:geom.w,h:geom.h}
  const stage={cx:centre,groundY:floor,rx:geom.stage.rx*bgScale,ry:geom.stage.ry*bgScale}
  const spacing=W*(count>2?.212:portrait?.254:.216)
  const enemies=actors.map((actor,i)=>{
    const span=spacing*(i-(count-1)*.5)
    const y=floor-Math.abs(span)/W*H*.044
    const height=Math.min(H*(portrait?.213:.262),W*(count===1?.328:count===2?.247:.193))
    const scale=Math.min(height/(actor.h*actor.fit), W*(count===1?.35:count===2?.244:.19)/(actor.w*actor.fit))
    return {x:centre+span,footY:y,scale,depth:24+i}
  })
  const size=Math.min(H*(portrait?.255:.342),W*(count>2?.296:.356))
  const mage={x:W*(count>2?.173:.217),y:floor+H*.014,scale:size/623}
  const staffTip={x:mage.x+size*.21,y:mage.y-size*.64}
  const heroHit={x:mage.x-size*.035,y:mage.y-size*.294}
  return {W,H,k,dw:W/k,dh:H/k,bg,stage,mage,staffTip,heroHit,ward:{x:mage.x+size*.21,y:heroHit.y},enemies}
}

