// Phaser 战斗舞台：背景、学徒、敌群实体、落地阴影、目标光环与全部实体演出。
// HUD（数值、牌、小卡、按钮）在 DOM 层，见 hud.ts。
import Phaser from 'phaser'
import type { BeatEnemySnapshot, Element, EnemyView, GameView } from '../game/types'
import { fxArrow, fxChain, fxShield, fxSlash, fxSpark } from '../ui/art/assets'
import { creatureActor, mageShoulder, MAGE_SHOULDER } from '../ui/art/battleActors'
import { realmBattleBg, tutorialBattleBg } from '../ui/art/realmBattleBg'
import { academyArt, BITMAP_ACTORS, BITMAP_BACKDROPS, BITMAP_TUTORIAL_BACKDROP, noteFallback, type BitmapBackdrop } from '../ui/art/bitmapManifest'
import { computeLayout, fieldLayout, type BackdropGeom, type BattleLayout } from './layout'
import { isReducedMotion } from '../ui/prefs'
import { bitmapTexture, glowTexture, svgTexture } from './textures'

export const EL_HEX: Record<Element, string> = {
  火: '#ff7a2a',
  冰: '#8ee8ff',
  电: '#ffe066',
  魔: '#c88aff',
  力: '#ffc66a',
  光: '#fff2b0',
  重: '#9a86ff',
  风: '#7ff0c8',
  蚀: '#a6e04a',
}
const hex = (s: string) => parseInt(s.slice(1), 16)

export interface ActorArt {
  key: string
  svg: string
  /** 贴图像素 */
  w: number
  h: number
  footY: number
  /** 设计单位 / 贴图像素：矢量为 1，位图按登记的显示高度换算 */
  fit: number
  url?: string
}
const actorCache = new Map<string, ActorArt>()
const ACTOR_ALIAS: Record<string, string> = {
  火焰史莱姆: '凝胶史莱姆',
  监考魔像: '铜石守卫',
  辉镜使: '双生镜使',
  棱镜使: '双生镜使',
  蚀盾子泥: '酸蚀史莱姆',
  酸吐子泥: '酸蚀史莱姆',
}
/** 敌人 → 立绘。已登记位图的怪物用位图；铜石守卫用力系石像，火焰小鬼用火系小鬼，其余按位面元素。 */
export function actorFor(e: Pick<EnemyView, 'label' | 'art' | 'element'>): ActorArt {
  const mapped = ACTOR_ALIAS[e.label] ?? e.label
  const bmp = BITMAP_ACTORS[mapped]
  if (bmp) return { key: 'bmp:actor:' + mapped, svg: '', w: bmp.w, h: bmp.h, footY: bmp.footY, fit: bmp.displayH / bmp.h, url: bmp.url }
  return vectorActor(e)
}
function vectorActor(e: Pick<EnemyView, 'label' | 'art' | 'element'>): ActorArt {
  const role = e.art === 'slime' ? 'slime' : e.art || 'golem'
  const el = e.label === '铜石守卫' ? '力' : e.label === '火焰小鬼' ? '火' : (e.element ?? '魔')
  const key = 'actor:' + (role === 'slime' ? 'slime' : el + ':' + role)
  let a = actorCache.get(key)
  if (!a) {
    const made = creatureActor(el, role)
    a = { key, svg: made.svg, w: made.w, h: made.h, footY: made.footY, fit: 1 }
    actorCache.set(key, a)
  }
  return a
}

export function battleKey(v: GameView): string {
  const b = v.battle!
  return [
    b.encounterKind,
    b.rulesElement ?? '',
    v.region?.element ?? '',
    ...b.enemies.map((e) => (e.entityId ?? '') + ':' + e.label),
  ].join('|')
}

/** 教学关与双敌演练（不属于任何位面法则）用暮光秘林 */
export const isTrainingGround = (v: GameView) => {
  const b = v.battle!
  return b.encounterKind === 'tutorial' || b.encounterKind === 'sparring'
}
const bitmapOf = (key: string, bmp?: BitmapBackdrop) =>
  bmp && { key, url: bmp.url, geom: { w: bmp.w, h: bmp.h, stage: bmp.stage } }

/** 背景：教学 / 演练用暮光秘林，否则按法则元素 → 所在位面元素；附带位图地址与石台几何，矢量版作回退 */
export function backdropOf(v: GameView): { key: string; svg: () => string; bitmap?: { key: string; url: string; geom: BackdropGeom } } {
  const b = v.battle!
  if (isTrainingGround(v)) return { key: 'bg:tutorial', svg: tutorialBattleBg, bitmap: bitmapOf('bmp:bg:tutorial', BITMAP_TUTORIAL_BACKDROP) }
  const el = (b.rulesElement ?? v.region?.element ?? '魔') as Element
  return { key: 'bg:' + el, svg: () => realmBattleBg(el), bitmap: bitmapOf('bmp:bg:' + el, BITMAP_BACKDROPS[el]) }
}

interface Foe {
  view: EnemyView
  art: ActorArt
  img: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.Ellipse
  /** sx/sy 为贴图缩放；ds 为设计缩放（特效、阴影尺寸按它算） */
  home: { x: number; y: number; sx: number; sy: number; ds: number }
  idle?: Phaser.Tweens.Tween
  seal?: Phaser.GameObjects.Image
  dead: boolean
}

type TweenCfg = Phaser.Types.Tweens.TweenBuilderConfig

export class BattleStage {
  readonly scene: Phaser.Scene
  layout!: BattleLayout
  key = ''
  ready = false
  private bg?: Phaser.GameObjects.Image
  private bgKey = ''
  private geom?: BackdropGeom
  private mage?: Phaser.GameObjects.Image
  private apprentice=false
  private feet?: Phaser.GameObjects.Ellipse
  private footing?: Phaser.GameObjects.Graphics
  private crystal?: Phaser.GameObjects.Image
  private foes: Foe[] = []
  private ring?: Phaser.GameObjects.Graphics
  private ringTween?: Phaser.Tweens.Tween
  private motes?: Phaser.GameObjects.Particles.ParticleEmitter
  private fx = new Set<Phaser.GameObjects.GameObject>()
  private ward?: Phaser.GameObjects.Image
  private building?: Promise<void>
  private target = -1
  private reduced = false
  speed = 1

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.reduced = isReducedMotion()
  }

  /** 构建或重建（换战斗时）。返回在贴图可用后完成。 */
  build(v: GameView): Promise<void> {
    this.reduced = isReducedMotion()
    const key = battleKey(v)
    if (key === this.key && this.building) return this.building
    this.key = key
    this.ready = false
    const job = this.doBuild(v, key)
    this.building = job
    return job
  }

  private async doBuild(v: GameView, key: string) {
    const b = v.battle!
    const s = this.scene
    const W = s.scale.width
    const H = s.scale.height
    const back = backdropOf(v)
    const bgScale = W > 1920 ? 1.875 : 1.5
    const el = (b.rulesElement ?? v.region?.element ?? '魔') as Element
    const moteColor = isTrainingGround(v) ? '#d8ff9a' : EL_HEX[el]
    const needSplitChild = b.enemies.some((e) => e.label === '剧毒母泥')
    const splitChildArt = needSplitChild ? actorFor({ label: '蚀盾子泥', art: 'slime', element: '蚀' }) : undefined
    // 位图先行；任何一张失败就记录并回退到该项的矢量版本
    const [bgOk, apprentice, splitOk, ...actorOk] = await Promise.all([
      back.bitmap ? bitmapTexture(s, back.bitmap.key, back.bitmap.url) : Promise.resolve(false),
      b.encounterKind !== 'tutorial' ? bitmapTexture(s,'academy:pupil',academyArt.cast) : Promise.resolve(false),
      splitChildArt?.url ? bitmapTexture(s, splitChildArt.key, splitChildArt.url) : Promise.resolve(false),
      ...b.enemies.map((e) => {
        const a = actorFor(e)
        return a.url ? bitmapTexture(s, a.key, a.url) : Promise.resolve(false)
      }),
    ])
    if (needSplitChild && !splitOk) {
      const vec = vectorActor({ label: '蚀盾子泥', art: 'slime', element: '蚀' })
      await svgTexture(s, vec.key, vec.svg)
    }
    if (back.bitmap && !bgOk) noteFallback('背景 ' + back.key, back.bitmap.url)
    const arts = b.enemies.map((e, i) => {
      const a = actorFor(e)
      if (a.url && !actorOk[i]) {
        noteFallback('怪物 ' + e.label, a.url)
        return vectorActor(e)
      }
      return a
    })
    const bgTex = bgOk && back.bitmap ? back.bitmap.key : back.key + '@' + bgScale
    this.geom = bgOk && back.bitmap ? back.bitmap.geom : undefined
    this.layout = computeLayout(W, H, b.enemies.length, arts.map((a) => (a.w * a.fit) / 2), this.geom)
    await Promise.all([
      bgOk ? Promise.resolve() : svgTexture(s, bgTex, back.svg(), bgScale),
      apprentice ? Promise.resolve() : svgTexture(s, 'mage:shoulder', mageShoulder()),
      ...arts.filter((a) => !a.url).map((a) => svgTexture(s, a.key, a.svg)),
      svgTexture(s, 'fx:arrow', fxArrow(), 1.6),
      svgTexture(s, 'fx:shield', fxShield(), 2),
      svgTexture(s, 'fx:chain', fxChain(), 1.4),
      svgTexture(s, 'fx:spark', fxSpark(), 1.5),
      svgTexture(s, 'fx:slash', fxSlash(), 2),
      glowTexture(s, 'glow:white', '#ffffff'),
      glowTexture(s, 'glow:mote', moteColor),
      ...Object.entries(EL_HEX).map(([k, c]) => glowTexture(s, 'glow:' + k, c)),
      glowTexture(s, 'glow:crystal', '#7ff6ff', 128),
      glowTexture(s, 'glow:heal', '#8af07a'),
      glowTexture(s, 'glow:red', '#ff5a4a', 128),
    ])
    if (this.key !== key) return
    this.clear()
    this.bgKey = bgTex
    this.bg = s.add.image(0, 0, bgTex).setOrigin(0, 0).setDepth(0)
    this.motes = s.add
      .particles(0, 0, 'glow:mote', {
        x: { min: 0, max: W },
        y: { min: H * 0.15, max: H * 0.85 },
        lifespan: 5200,
        speedY: { min: -18, max: -6 },
        speedX: { min: -8, max: 8 },
        scale: { start: 0.22, end: 0 },
        alpha: { start: 0.55, end: 0 },
        frequency: this.reduced ? -1 : 260,
        blendMode: 'ADD',
      })
      .setDepth(5)
    this.ring = s.add.graphics().setDepth(11)
    this.foes = b.enemies.map((e, i) => {
      const art = arts[i]
      const shadow = s.add.ellipse(0, 0, 10, 10, 0x05040a, 0.42).setDepth(10)
      let texture=art.key
      if(e.label==='火焰史莱姆' && art.url){
        texture='academy:ember'
        if(!s.textures.exists(texture)){
          const amber=s.textures.createCanvas(texture,art.w,art.h)!
          const ctx=amber.getContext()
          ctx.filter='hue-rotate(205deg) saturate(1.8)'
          ctx.drawImage(s.textures.get(art.key).getSourceImage() as HTMLImageElement,0,0)
          amber.refresh()
        }
      }
      const img = s.add.image(0, 0, texture).setOrigin(0.5, art.footY / art.h)
      if (e.label === '棱镜使' || e.label === '酸吐子泥') img.setFlipX(true)
      return { view: e, art, img, shadow, home: { x: 0, y: 0, sx: 1, sy: 1, ds: 1 }, dead: e.defeated }
    })
    this.apprentice=apprentice
    if(apprentice) {
      const tex=s.textures.get('academy:pupil')
      if(!tex.has('stand')){
        tex.add('stand',0,0,0,631,623)
        tex.add('cast',0,631,0,631,623)
      }
      // The player may be standing over open sky in the wind region.
      const platform=this.footing=s.add.graphics().setDepth(8)
      platform.fillStyle(0x0a1226,.78).fillEllipse(0,9,535,78)
      platform.fillStyle(0x193451,.75).fillEllipse(0,0,535,78)
      platform.lineStyle(4,0x8de6ff,.55).strokeEllipse(0,0,535,78)
      platform.lineStyle(2,0xd5b579,.5).strokeEllipse(0,0,486,63)
      for (const x of [-245,245]) {
        platform.fillStyle(0xffdc93,.9).fillTriangle(x-11,0,x,7,x+11,0).fillTriangle(x-11,0,x,-7,x+11,0)
      }
      this.feet=s.add.ellipse(0,0,1,1,0x040718,.65).setDepth(9)
      this.mage=s.add.image(0,0,'academy:pupil','stand').setOrigin(.5,.83).setDepth(60)
    }else this.mage = s.add.image(0, 0, 'mage:shoulder').setOrigin(0, 1).setDepth(60)
    this.crystal = s.add.image(0, 0, 'glow:crystal').setDepth(61).setBlendMode(Phaser.BlendModes.ADD)
    this.relayout()
    this.sync(v)
    this.ready = true
  }

  /** 尺寸变化或敌人数量变化时重排 */
  relayout() {
    if (!this.mage) return
    const s = this.scene
    const W = s.scale.width
    const H = s.scale.height
    this.layout = this.apprentice ? fieldLayout(W,H,this.foes.map(f=>f.art),this.geom) : computeLayout(W, H, this.foes.length, this.foes.map((f) => (f.art.w * f.art.fit) / 2), this.geom)
    const L = this.layout
    const bgImg = this.bg!
    const texW = bgImg.width
    const want = L.bg.w * L.bg.scale
    bgImg.setPosition(L.bg.x, L.bg.y).setScale(want / texW)
    this.footing?.setPosition(L.mage.x-22*L.mage.scale,L.mage.y-6*L.mage.scale).setScale(L.mage.scale)
    this.feet?.setPosition(L.mage.x-25*L.mage.scale,L.mage.y-3*L.mage.scale).setDisplaySize(437*L.mage.scale,61*L.mage.scale)
    this.mage.setPosition(L.mage.x, L.mage.y).setScale(L.mage.scale)
    this.scene.tweens.killTweensOf(this.mage)
    if (!this.reduced)
      this.scene.tweens.add({ targets: this.mage, y: L.mage.y + 5 * L.k, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
    const glowScale = this.apprentice ? L.mage.scale * 1.48 : 1.1 * L.k
    this.crystal!.setPosition(L.staffTip.x, L.staffTip.y).setScale(glowScale).setVisible(true).setAlpha(0.75)
    this.scene.tweens.killTweensOf(this.crystal!)
    if (!this.reduced)
      this.scene.tweens.add({ targets: this.crystal, alpha: 1, scale: glowScale * 1.23, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
    this.foes.forEach((f, i) => {
      const slot = L.enemies[i]
      const sc = slot.scale * f.art.fit
      f.home = { x: slot.x, y: slot.footY, sx: sc, sy: sc, ds: slot.scale }
      f.idle?.remove()
      this.scene.tweens.killTweensOf(f.img)
      f.img.setPosition(slot.x, slot.footY).setScale(sc).setDepth(slot.depth).setAlpha(f.dead ? 0 : 1)
      f.shadow
        .setPosition(slot.x, slot.footY)
        .setSize(f.art.w * 0.78 * sc, 40 * slot.scale)
        .setDisplaySize(f.art.w * 0.78 * sc, 40 * slot.scale)
        .setAlpha(f.dead ? 0 : 0.42)
      if (f.seal) f.seal.setPosition(slot.x, this.center(i).y + 20 * slot.scale).setScale(1.1 * slot.scale)
      this.startIdle(f)
    })
    this.drawRing()
  }

  private startIdle(f: Foe) {
    if (this.reduced || f.dead) return
    f.idle = this.scene.tweens.add({
      targets: f.img,
      scaleY: f.home.sy * 1.035,
      scaleX: f.home.sx * 0.985,
      duration: 1100 + Math.random() * 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    })
  }

  /** 静态同步：死亡、禁疗封印、目标光环 */
  sync(v: GameView) {
    const b = v.battle
    if (!b || !this.mage) return
    b.enemies.forEach((e, i) => {
      const f = this.foes[i]
      if (!f) return
      f.view = e
      const remnant = e.defeated && e.statuses.some((s) => s.key === '残镜')
      if (e.defeated && !f.dead) {
        f.dead = true
        f.idle?.remove()
        if (remnant) {
          f.img.setTint(0x9ad4ff).setAlpha(0.28)
          f.shadow.setAlpha(0.18)
        } else {
          f.img.setAlpha(0)
          f.shadow.setAlpha(0)
        }
        f.seal?.destroy()
        f.seal = undefined
      } else if (e.defeated && f.dead) {
        if (remnant) {
          f.img.setTint(0x9ad4ff).setAlpha(0.28)
          f.shadow.setAlpha(0.18)
        } else {
          f.img.clearTint().setAlpha(0)
          f.shadow.setAlpha(0)
        }
      }
      if (!e.defeated && f.dead) {
        f.dead = false
        f.img.clearTint().setPosition(f.home.x, f.home.y).setScale(f.home.sx, f.home.sy).setAlpha(1)
        f.shadow.setAlpha(0.42)
        this.startIdle(f)
      }
      this.setSeal(i, e.statuses.some((s) => s.key === '禁疗'), false)
    })
    const living = b.enemies.filter((e) => !e.defeated).length
    this.target = living > 1 ? b.enemies.findIndex((e) => e.selected) : -1
    this.drawRing()
  }

  /** 按某一拍的快照同步实体（演出中用，兼容 1→2 分裂与 0→复生） */
  syncSnapshot(enemies: BeatEnemySnapshot[]) {
    const structureChanged =
      enemies.length !== this.foes.length ||
      enemies.some((e, i) => {
        const f = this.foes[i]
        if (!f) return true
        if (e.entityId && f.view.entityId && e.entityId !== f.view.entityId) return true
        return f.view.label !== e.name
      })
    if (structureChanged && this.mage) {
      for (const f of this.foes) {
        f.idle?.remove()
        this.scene.tweens.killTweensOf(f.img)
        f.img.destroy()
        f.shadow.destroy()
        f.seal?.destroy()
      }
      const s = this.scene
      this.foes = enemies.map((e, i) => {
        const stub = {
          index: i,
          entityId: e.entityId,
          label: e.name,
          art: e.art ?? 'slime',
          element: '蚀' as Element,
          defeated: e.hp <= 0,
        } as EnemyView
        let art = actorFor(stub)
        if (!s.textures.exists(art.key)) {
          art = vectorActor(stub)
        }
        const shadow = s.add.ellipse(0, 0, 10, 10, 0x05040a, 0.42).setDepth(10)
        const img = s.add.image(0, 0, art.key).setOrigin(0.5, art.footY / art.h)
        if (e.name === '棱镜使' || e.name === '酸吐子泥') img.setFlipX(true)
        return { view: stub, art, img, shadow, home: { x: 0, y: 0, sx: 1, sy: 1, ds: 1 }, dead: e.hp <= 0 }
      })
      this.relayout()
      if (!this.reduced) {
        for (const f of this.foes) {
          if (f.dead) continue
          f.img.setScale(f.home.sx * 0.45, f.home.sy * 0.45).setAlpha(0.2)
          this.scene.tweens.add({
            targets: f.img,
            scaleX: f.home.sx,
            scaleY: f.home.sy,
            alpha: 1,
            duration: 280,
            ease: 'Back.Out',
          })
        }
      }
      return
    }
    for (const e of enemies) {
      this.setSeal(e.index, e.statuses.some((s) => s.key === '禁疗'), true)
      const f = this.foes[e.index]
      if (!f) continue
      const remnant = e.hp <= 0 && e.statuses.some((s) => s.key === '残镜')
      if (e.hp <= 0 && !f.dead) this.die(e.index, remnant)
      else if (e.hp > 0 && f.dead) this.revive(e.index)
    }
  }

  private drawRing() {
    const g = this.ring
    if (!g) return
    g.clear()
    this.ringTween?.remove()
    const f = this.foes[this.target]
    if (!f || f.dead) return
    const w = f.art.w * 0.92 * f.home.sx
    const h = 58 * f.home.ds
    g.setPosition(f.home.x, f.home.y)
    g.lineStyle(10 * this.layout.k, 0xffc247, 0.25)
    g.strokeEllipse(0, 0, w + 18, h + 10)
    g.lineStyle(4 * this.layout.k, 0xffd76a, 0.95)
    g.strokeEllipse(0, 0, w, h)
    g.fillStyle(0xffc247, 0.12)
    g.fillEllipse(0, 0, w, h)
    g.setAlpha(1)
    if (!this.reduced)
      this.ringTween = this.scene.tweens.add({ targets: g, alpha: 0.55, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
  }

  // ---------- 坐标 ----------
  center(i: number) {
    const f = this.foes[i]
    if (!f) return { x: this.layout.W * 0.78, y: this.layout.H * 0.45 }
    return { x: f.home.x, y: f.home.y - f.art.footY * f.home.sy * 0.5 }
  }
  /** 敌人立绘的屏幕外框（逻辑坐标） */
  foeBox(i: number) {
    const f = this.foes[i]
    if (!f) return undefined
    const s = f.home.sx
    return { x: f.home.x, footY: f.home.y, top: f.home.y - f.art.footY * s, w: f.art.w * s, h: f.art.footY * s }
  }

  // ---------- 演出原语 ----------
  setSpeed(x: number) {
    this.speed = x
    this.scene.tweens.timeScale = x
    this.scene.time.timeScale = x
  }
  wait(ms: number) {
    return new Promise<void>((res) => this.scene.time.delayedCall(ms, () => res()))
  }
  private tw(cfg: TweenCfg) {
    return new Promise<void>((res) => {
      const done = cfg.onComplete as (() => void) | undefined
      this.scene.tweens.add({ ...cfg, onComplete: () => (done?.(), res()) } as TweenCfg)
    })
  }
  private track<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.fx.add(o)
    o.once(Phaser.GameObjects.Events.DESTROY, () => this.fx.delete(o))
    return o
  }
  private hitstop(ms = 60) {
    if (this.reduced) return
    const m = this.scene.tweens
    m.timeScale = 0
    window.setTimeout(() => (m.timeScale = this.speed), ms / Math.max(1, this.speed))
  }
  private shake(ms: number, amt: number) {
    if (!this.reduced) this.scene.cameras.main.shake(ms, amt)
  }

  private castPoint() {
    const L=this.layout
    return this.apprentice && !this.reduced
      ? { x: L.mage.x+210*L.mage.scale, y: L.mage.y-265*L.mage.scale }
      : { ...L.staffTip }
  }
  /** 法师起手：杖晶聚光 */
  async windup(el?: Element) {
    const L = this.layout
    const tip = this.castPoint()
    const g = this.track(
      this.scene.add.image(tip.x, tip.y, 'glow:' + (el ?? '魔')).setDepth(81).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4 * L.k).setAlpha(0),
    )
    if(this.apprentice && !this.reduced && this.mage){
      const mage=this.mage
      mage.setFrame('cast').setOrigin(.5,.765)
      this.crystal?.setVisible(false)
      this.scene.time.delayedCall(490,()=>{
        if(this.mage===mage){
          mage.setFrame('stand').setOrigin(.5,.83)
          this.crystal?.setVisible(true)
        }
      })
    }
    this.scene.tweens.add({ targets: this.mage, x: L.mage.x + 8 * L.k, duration: 140, yoyo: true, ease: 'Quad.Out' })
    await this.tw({ targets: g, alpha: 1, scale: 2.6 * L.k, duration: 200, ease: 'Quad.Out' })
    this.scene.tweens.add({ targets: g, alpha: 0, scale: 3.4 * L.k, duration: 220, onComplete: () => g.destroy() })
  }

  /** 弹道：杖尖 → 目标（支持逐跳弹射起点）。火焰箭用箭矢，电系用闪电链，其余元素光球加拖尾 */
  async projectile(
    el: Element | undefined,
    to: number,
    opts: { arrow?: boolean; index?: number; count?: number; from?: number } = {},
  ) {
    const L = this.layout
    const s = this.scene
    const from = opts.from !== undefined && opts.from !== to ? this.center(opts.from) : this.castPoint()
    const c = this.center(to)
    const n = opts.count ?? 1
    const j = opts.index ?? 0
    const dest = { x: c.x + (n > 1 ? (j % 2 ? 22 : -22) * L.k : 0), y: c.y + (n > 1 ? (j % 2 ? -18 : 14) * L.k : 0) }
    const color = hex(EL_HEX[el ?? '魔'])
    if (el === '电') {
      const g = this.track(s.add.graphics().setDepth(82))
      const pts: Phaser.Math.Vector2[] = []
      for (let k = 0; k <= 10; k++) {
        const t = k / 10
        const jit = k % 10 ? 26 * L.k : 0
        pts.push(new Phaser.Math.Vector2(from.x + (dest.x - from.x) * t + Phaser.Math.Between(-jit, jit) * 0.6, from.y + (dest.y - from.y) * t + Phaser.Math.Between(-jit, jit)))
      }
      g.lineStyle(14 * L.k, 0x120e18, 1).strokePoints(pts)
      g.lineStyle(8 * L.k, color, 1).strokePoints(pts)
      g.lineStyle(3 * L.k, 0xffffff, 1).strokePoints(pts)
      if (!this.reduced) s.cameras.main.flash(90, 255, 240, 180, false)
      s.tweens.add({ targets: g, alpha: 0, duration: 260, delay: 90, onComplete: () => g.destroy() })
      await this.wait(90)
      return
    }
    const key = opts.arrow ? 'fx:arrow' : 'glow:' + (el ?? '魔')
    const p = this.track(s.add.image(from.x, from.y, key).setDepth(82))
    if (opts.arrow) p.setScale(1.0 * L.k)
    else p.setScale(1.5 * L.k).setBlendMode(Phaser.BlendModes.ADD)
    const core = opts.arrow ? undefined : this.track(s.add.image(from.x, from.y, 'glow:white').setDepth(83).setScale(0.55 * L.k).setBlendMode(Phaser.BlendModes.ADD))
    const ctrl = { x: (from.x + dest.x) / 2, y: Math.min(from.y, dest.y) - 150 * L.k }
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(from.x, from.y),
      new Phaser.Math.Vector2(ctrl.x, ctrl.y),
      new Phaser.Math.Vector2(dest.x, dest.y),
    )
    const trailKey = 'glow:' + (el ?? '魔')
    const trail = s.time.addEvent({
      delay: 18,
      loop: true,
      callback: () => {
        const e = this.track(s.add.image(p.x, p.y, trailKey).setBlendMode(Phaser.BlendModes.ADD).setDepth(81).setScale(0.9 * L.k).setAlpha(0.8))
        s.tweens.add({ targets: e, alpha: 0, scale: 0.1, duration: 300, onComplete: () => e.destroy() })
      },
    })
    const o = { t: 0 }
    await this.tw({
      targets: o,
      t: 1,
      duration: 300,
      ease: 'Quad.In',
      onUpdate: () => {
        const pt = curve.getPoint(o.t)
        const tg = curve.getTangent(o.t)
        p.setPosition(pt.x, pt.y).setRotation(Math.atan2(tg.y, tg.x))
        core?.setPosition(pt.x, pt.y)
      },
    })
    trail.remove()
    p.destroy()
    core?.destroy()
  }

  /** 敌人受击：闪白、退震、火花、顿帧、镜头微震 */
  impact(i: number, el?: Element, strong = false) {
    const f = this.foes[i]
    if (!f || f.dead) return
    const L = this.layout
    const c = this.center(i)
    const s = this.scene
    const spark = this.track(s.add.image(c.x, c.y, 'fx:spark').setDepth(84).setScale(0.5 * L.k))
    s.tweens.add({ targets: spark, scale: 2.2 * L.k, alpha: 0, angle: 45, duration: 280, onComplete: () => spark.destroy() })
    const burst = this.track(s.add.image(c.x, c.y, 'glow:' + (el ?? '魔')).setDepth(83).setBlendMode(Phaser.BlendModes.ADD).setScale(1 * L.k))
    s.tweens.add({ targets: burst, scale: 4.5 * L.k, alpha: 0, duration: 360, onComplete: () => burst.destroy() })
    f.img.setTintFill(0xffffff)
    s.time.delayedCall(80, () => f.img.clearTint())
    s.tweens.add({ targets: f.img, x: f.home.x + 22 * L.k, duration: 70, yoyo: true, ease: 'Quad.Out' })
    this.hitstop(strong ? 90 : 60)
    this.shake(140, strong ? 0.007 : 0.004)
  }

  /** 护盾（魔盾）在法师身前成形 */
  async shieldUp(tint = 0x9fe6ff) {
    const L = this.layout
    const s = this.scene
    const w = this.track(s.add.image(L.ward.x, L.ward.y, 'fx:shield').setDepth(79).setAlpha(0).setScale(0.4 * L.k).setTint(tint))
    const ring = this.track(s.add.image(L.ward.x, L.ward.y, 'glow:冰').setDepth(78).setBlendMode(Phaser.BlendModes.ADD).setScale(1 * L.k).setAlpha(0.9))
    s.tweens.add({ targets: ring, scale: 7 * L.k, alpha: 0, duration: 520, onComplete: () => ring.destroy() })
    await this.tw({ targets: w, alpha: 0.95, scale: 1.25 * L.k, duration: 280, ease: 'Back.Out' })
    s.tweens.add({ targets: w, alpha: 0, duration: 420, delay: 420, onComplete: () => w.destroy() })
  }

  /** 禁疗封印：锁链收拢扣在怪物身上并常驻 */
  setSeal(i: number, on: boolean, animate: boolean) {
    const f = this.foes[i]
    if (!f) return
    if (!on || f.dead) {
      if (f.seal) {
        const old = f.seal
        f.seal = undefined
        this.scene.tweens.killTweensOf(old)
        if (animate) this.scene.tweens.add({ targets: old, alpha: 0, duration: 260, onComplete: () => old.destroy() })
        else old.destroy()
      }
      return
    }
    if (f.seal) return
    const c = this.center(i)
    const sc = f.home.ds
    const ch = this.scene.add.image(c.x, c.y + 20 * sc, 'fx:chain').setDepth(f.img.depth + 1)
    f.seal = ch
    if (animate && !this.reduced) {
      ch.setScale(2.4 * sc).setAlpha(0)
      this.scene.tweens.add({ targets: ch, scale: 1.1 * sc, alpha: 1, duration: 340, ease: 'Back.Out' })
      this.scene.tweens.add({ targets: ch, alpha: 0.6, duration: 900, delay: 400, yoyo: true, repeat: -1 })
    } else ch.setScale(1.1 * sc).setAlpha(0.75)
  }

  /** 封印亮起拦住回血 */
  sealFlare(i: number) {
    const f = this.foes[i]
    if (!f) return
    const c = this.center(i)
    const s = this.scene
    if (f.seal) {
      s.tweens.add({ targets: f.seal, scale: f.seal.scale * 1.18, alpha: 1, duration: 140, yoyo: true })
    }
    const g = this.track(s.add.image(c.x, c.y, 'glow:火').setBlendMode(Phaser.BlendModes.ADD).setDepth(84).setScale(1.2 * this.layout.k))
    s.tweens.add({ targets: g, scale: 5 * this.layout.k, alpha: 0, duration: 420, onComplete: () => g.destroy() })
    if (!this.reduced) s.cameras.main.flash(90, 255, 150, 70, false)
  }

  /** 绿色光点上升：回血（被禁疗时光点在半空熄灭） */
  async healMotes(target: { x: number; y: number }, blocked = false) {
    const s = this.scene
    const L = this.layout
    for (let k = 0; k < 9; k++) {
      const o = this.track(
        s.add.image(target.x + Phaser.Math.Between(-70, 70) * L.k, target.y + 60 * L.k, 'glow:heal').setBlendMode(Phaser.BlendModes.ADD).setDepth(84).setScale(0.6 * L.k),
      )
      s.tweens.add({
        targets: o,
        y: o.y - Phaser.Math.Between(blocked ? 40 : 90, blocked ? 70 : 160) * L.k,
        alpha: 0,
        duration: blocked ? 380 : 650,
        delay: k * 35,
        onComplete: () => o.destroy(),
      })
    }
    await this.wait(blocked ? 220 : 320)
  }

  /** 敌人攻击：压低蓄力 → 扑向法师。onHit 在命中时刻回调 */
  async lunge(i: number, onHit: () => void) {
    const f = this.foes[i]
    const L = this.layout
    if (!f || f.dead) return onHit()
    f.idle?.pause()
    const h = f.home
    const slimey = f.art.key === 'actor:slime' || f.view.label.includes('史莱姆')
    await this.tw({ targets: f.img, scaleY: h.sy * (slimey ? 0.78 : 0.94), scaleX: h.sx * (slimey ? 1.16 : 1.02), x: h.x + 16 * L.k, angle: slimey ? 0 : 5, duration: 190, ease: 'Quad.Out' })
    await this.tw({ targets: f.img, x: h.x - 190 * L.k, y: h.y + 34 * L.k, scaleY: h.sy * 1.06, scaleX: h.sx * 0.96, angle: -7, duration: 150, ease: 'Quad.In' })
    onHit()
    await this.tw({ targets: f.img, x: h.x, y: h.y, scaleX: h.sx, scaleY: h.sy, angle: 0, duration: 240, ease: 'Quad.Out' })
    f.idle?.resume()
  }

  /** 法师受击：斩痕、红闪或护盾挡下 */
  heroHit(damage: number, absorbed: boolean) {
    const L = this.layout
    const s = this.scene
    const sl = this.track(s.add.image(L.heroHit.x + 120 * L.k, L.heroHit.y - 40 * L.k, 'fx:slash').setDepth(85).setScale(1.2 * L.k).setAlpha(0.95))
    s.tweens.add({ targets: sl, alpha: 0, scale: 1.5 * L.k, duration: 340, onComplete: () => sl.destroy() })
    if (absorbed) {
      const w = this.track(s.add.image(L.ward.x, L.ward.y, 'fx:shield').setDepth(79).setScale(1.2 * L.k).setAlpha(0.9).setTint(0x9fe6ff))
      s.tweens.add({ targets: w, alpha: 0, scale: 1.4 * L.k, duration: 380, onComplete: () => w.destroy() })
    }
    if (damage > 0) {
      this.mage?.setTintFill(0xff8a80)
      s.time.delayedCall(90, () => this.mage?.clearTint())
      if (!this.reduced) s.cameras.main.flash(120, 150, 20, 20, false)
    }
    this.hitstop(damage > 0 ? 80 : 50)
    this.shake(damage > 0 ? 220 : 150, damage > 0 ? 0.01 : 0.005)
  }

  /** 敌人格挡：蓝色石甲光 */
  async guard(i: number) {
    const f = this.foes[i]
    if (!f || f.dead) return
    const s = this.scene
    const c = this.center(i)
    f.img.setTint(0xa9c8ff)
    const sh = this.track(s.add.image(c.x, c.y, 'fx:shield').setDepth(f.img.depth + 2).setAlpha(0).setScale(0.6 * f.home.ds))
    s.tweens.add({ targets: f.img, scaleX: f.home.sx * 0.95, duration: 160, yoyo: true })
    await this.tw({ targets: sh, alpha: 0.85, scale: 1.5 * f.home.ds, duration: 260, ease: 'Back.Out' })
    s.tweens.add({ targets: sh, alpha: 0, duration: 300, delay: 280, onComplete: () => sh.destroy() })
    s.time.delayedCall(360, () => f.img.clearTint())
  }

  /** 蓄力/增益：红色气焰 */
  async charge(i: number) {
    const f = this.foes[i]
    if (!f || f.dead) return
    const s = this.scene
    const c = this.center(i)
    const a = this.track(s.add.image(c.x, c.y, 'glow:red').setDepth(f.img.depth - 1).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2 * f.home.ds).setAlpha(0))
    s.tweens.add({ targets: f.img, scaleY: f.home.sy * 1.08, duration: 200, yoyo: true })
    await this.tw({ targets: a, alpha: 0.9, scale: 3.2 * f.home.ds, duration: 300 })
    s.tweens.add({ targets: a, alpha: 0, duration: 300, onComplete: () => a.destroy() })
  }

  /** 光环爆发：法阵、共鸣、增益 */
  async aura(at: { x: number; y: number }, el?: Element) {
    const s = this.scene
    const L = this.layout
    const a = this.track(s.add.image(at.x, at.y, 'glow:' + (el ?? '魔')).setDepth(80).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5 * L.k))
    const r = this.track(s.add.graphics().setDepth(80))
    r.lineStyle(6 * L.k, hex(EL_HEX[el ?? '魔']), 0.9).strokeEllipse(0, 0, 260 * L.k, 80 * L.k)
    r.setPosition(at.x, at.y + 60 * L.k).setScale(0.3)
    s.tweens.add({ targets: r, scale: 1.6, alpha: 0, duration: 520, onComplete: () => r.destroy() })
    await this.tw({ targets: a, scale: 5 * L.k, alpha: 0, duration: 480 })
    a.destroy()
  }

  die(i: number, remnant = false) {
    const f = this.foes[i]
    if (!f || f.dead) return
    f.dead = true
    f.idle?.remove()
    this.setSeal(i, false, true)
    if (remnant) {
      f.img.setTint(0x9ad4ff)
      this.scene.tweens.add({ targets: f.img, alpha: 0.28, duration: 360, ease: 'Quad.Out' })
      this.scene.tweens.add({ targets: f.shadow, alpha: 0.18, duration: 360 })
    } else {
      f.img.setTint(0x403040)
      this.scene.tweens.add({ targets: f.img, alpha: 0, y: f.home.y + 30 * this.layout.k, scaleY: f.home.sy * 0.6, duration: 520, ease: 'Quad.In' })
      this.scene.tweens.add({ targets: f.shadow, alpha: 0, duration: 520 })
    }
    if (this.target === i) {
      this.target = -1
      this.drawRing()
    }
  }

  revive(i: number) {
    const f = this.foes[i]
    if (!f || !f.dead) return
    f.dead = false
    this.scene.tweens.killTweensOf(f.img)
    this.scene.tweens.killTweensOf(f.shadow)
    f.img.clearTint().setPosition(f.home.x, f.home.y).setScale(f.home.sx, f.home.sy).setAlpha(this.reduced ? 1 : 0.35)
    f.shadow.setAlpha(0.42)
    if (!this.reduced) {
      this.scene.tweens.add({ targets: f.img, alpha: 1, duration: 320, ease: 'Quad.Out' })
      const c = this.center(i)
      const glow = this.track(
        this.scene.add
          .image(c.x, c.y, 'glow:光')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(f.img.depth + 2)
          .setScale(1.1 * f.home.ds),
      )
      this.scene.tweens.add({ targets: glow, scale: 3.6 * f.home.ds, alpha: 0, duration: 420, onComplete: () => glow.destroy() })
    }
    this.startIdle(f)
  }

  /** 每个目标上仍在显示的跳字槽位：同一目标连续多拍的跳字依次错开，不叠在同一点 */
  private lanes = new Map<string, Set<number>>()
  /** resetFx / clear 时递增，作废仍在排队等槽位的跳字 */
  private popupGen = 0

  /**
   * 跳字。传 lane 键时按目标占槽：第 n 槽延后 n×130ms、下移一行并左右交错；
   * 每个目标最多 3 槽，满了就等最早的跳字消失再出，绝不叠字。
   */
  popup(x: number, y: number, text: string, color: string, size: number, delay = 0, lane?: string) {
    const L = this.layout
    const s = this.scene
    let slot = 0
    let used: Set<number> | undefined
    if (lane) {
      used = this.lanes.get(lane)
      if (!used) this.lanes.set(lane, (used = new Set()))
      while (used.has(slot)) slot++
      if (slot >= 3) {
        const gen = this.popupGen
        s.time.delayedCall(140, () => gen === this.popupGen && this.popup(x, y, text, color, size, delay, lane))
        return
      }
      used.add(slot)
      // 槽高 66 大于最大跳字（72 号伤害数字）的字身，消失时只上浮 18，不会飘进上一槽
      x += (slot === 0 ? 0 : slot % 2 ? 40 : -40) * L.k
      y += slot * 66 * L.k
      delay += slot * 130
    }
    const t = this.track(
      s.add
        .text(x, y, text, {
          fontFamily: '"PingFang SC","Hiragino Sans GB","Noto Sans SC",system-ui,sans-serif',
          fontSize: Math.round(size * L.k) + 'px',
          fontStyle: '900',
          color,
          stroke: '#120e18',
          strokeThickness: Math.max(5, Math.round(size * L.k * 0.16)),
        })
        .setOrigin(0.5)
        .setDepth(90 + slot)
        .setAlpha(0)
        .setScale(0.5),
    )
    if (used) {
      const held = used
      t.once(Phaser.GameObjects.Events.DESTROY, () => held.delete(slot))
    }
    t.setShadow(0, 4 * L.k, 'rgba(0,0,0,0.55)', 6 * L.k, true, true)
    s.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 170, delay, ease: 'Back.Out' })
    s.tweens.add({ targets: t, y: y - (lane ? 18 : 60) * L.k, alpha: 0, duration: 650, delay: delay + 620, ease: 'Quad.In', onComplete: () => t.destroy() })
  }

  /** 回合横幅 */
  async banner(text: string) {
    const L = this.layout
    const s = this.scene
    const t = this.track(
      s.add
        .text(L.W / 2, L.H * 0.36, text, {
          fontFamily: '"PingFang SC","Hiragino Sans GB","Noto Sans SC",system-ui,sans-serif',
          fontSize: Math.round(64 * L.k) + 'px',
          fontStyle: '900',
          color: '#ffe7a8',
          stroke: '#120e18',
          strokeThickness: Math.round(10 * L.k),
        })
        .setOrigin(0.5)
        .setDepth(95)
        .setAlpha(0),
    )
    await this.tw({ targets: t, alpha: 1, y: L.H * 0.34, duration: 220 })
    s.tweens.add({ targets: t, alpha: 0, duration: 300, delay: 420, onComplete: () => t.destroy() })
    await this.wait(320)
  }

  /** 跳过或结束演出：清除瞬时特效，实体回到原位 */
  resetFx() {
    this.popupGen++
    for (const o of [...this.fx]) {
      this.scene.tweens.killTweensOf(o)
      o.destroy()
    }
    this.fx.clear()
    this.scene.tweens.timeScale = this.speed
    this.mage?.clearTint()
    if(this.apprentice)this.mage?.setFrame('stand').setOrigin(.5,.83)
    for (const f of this.foes) {
      this.scene.tweens.killTweensOf(f.img)
      f.img.clearTint()
      if (!f.dead) f.img.setPosition(f.home.x, f.home.y).setScale(f.home.sx, f.home.sy).setAngle(0).setAlpha(1)
    }
    this.relayout()
  }

  /** 与 Phaser 相机/背景同步：DOM 外的实体全部销毁 */
  clear() {
    this.popupGen++
    for (const o of [...this.fx]) o.destroy()
    this.fx.clear()
    for (const f of this.foes) {
      f.idle?.remove()
      f.img.destroy()
      f.shadow.destroy()
      f.seal?.destroy()
    }
    this.foes = []
    this.ringTween?.remove()
    this.ring?.destroy()
    this.ring = undefined
    this.bg?.destroy()
    this.bg = undefined
    this.motes?.destroy()
    this.motes = undefined
    this.feet?.destroy()
    this.feet=undefined
    this.footing?.destroy()
    this.footing=undefined
    this.mage?.destroy()
    this.mage = undefined
    this.crystal?.destroy()
    this.crystal = undefined
    this.ward?.destroy()
    this.ward = undefined
    this.bgKey = ''
  }

  destroy() {
    this.key = ''
    this.ready = false
    this.building = undefined
    this.clear()
  }

  get mageSize() {
    return MAGE_SHOULDER
  }
}
