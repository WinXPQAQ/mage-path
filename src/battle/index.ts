// 战斗控制器：订阅玩法状态，驱动 Phaser 舞台、DOM HUD 与逐拍演出。
// 演出无论正常、加速、跳过还是减少动态，最终只调用一次 act('resolve')，终值与预报一致。
import type Phaser from 'phaser'
import { act, subscribe, view } from '../game/api'
import { feedback, playBattleSfx, playBeatLandSfx, playBeatWindupSfx, runWithSfxSuppressed, stopAllSfx, toggleSound } from '../game/sound'
import type { Beat, GameView, StepPopup } from '../game/types'
import { getUiStage } from '../display/ui-stage'
import { getBattleFast, isReducedMotion, setBattleFast } from '../ui/prefs'
import { BattleHud, type HudState, type Progress } from './hud'
import { BattleStage } from './stage'
import { FieldHud } from './fieldHud'
import './battle.css'
import './field.css'

let current: { ready(): boolean; playing(): boolean } | null = null
/** 探针用：不在战斗中，或战斗舞台贴图与 HUD 已就绪 */
export function battleReady(): boolean {
  return current ? current.ready() : true
}
export function battlePlaying(): boolean {
  return current ? current.playing() : false
}

export function mountBattle(scene: Phaser.Scene): { dispose(): void } {
  const stage = new BattleStage(scene)
  const reduced = isReducedMotion()
  let hud: BattleHud | FieldHud | undefined
  let fast = getBattleFast()
  let playing = false
  let snap: HudState['snap']
  let progress: Progress | undefined
  let handOut = false
  let token = 0
  let skip: (() => void) | undefined
  let dead = false
  let v: GameView = view()
  let shown = false

  const state = (): HudState => {
    const foeCount = playing && snap ? snap.enemies.length : (v.battle?.enemies.length ?? 0)
    return {
      playing,
      fast,
      snap,
      progress,
      handOut,
      layout: stage.layout,
      foes: Array.from({ length: foeCount }, (_, i) => stage.foeBox(i)),
    }
  }
  const draw = () => {
    if (hud && stage.ready && v.battle) {
      hud.render(v, state())
      shown = true
    }
  }

  const teardown = () => {
    token++
    playing = false
    snap = undefined
    progress = undefined
    handOut = false
    stopAllSfx()
    skip?.()
    stage.destroy()
    hud?.dispose()
    hud = undefined
    shown = false
  }

  const refresh = () => {
    if (dead) return
    v = view()
    if (v.academy || v.phase !== 'battle' || !v.battle) {
      if (hud || stage.key) teardown()
      return
    }
    if (!hud) {
      fast = getBattleFast()
      const Hud = v.battle.encounterKind === 'tutorial' ? BattleHud : FieldHud
      hud = new Hud(getUiStage().layer('hud'))
      hud.root.addEventListener('click', onClick)
    }
    const key = stage.key
    stage.build(v).then(() => {
      if (dead || !hud) return
      v = view()
      if (key !== stage.key || !shown) stage.sync(v)
      draw()
    })
    if (stage.ready) {
      stage.sync(v)
      draw()
    }
  }

  // ---------- 演出 ----------
  const speed = () => (reduced ? 3 : fast ? 2 : 1)

  async function play() {
    const start = view()
    const b = start.battle
    if (!b || playing) return
    if (!b.timeline.length) {
      act('resolve')
      return
    }
    v = start
    hud?.toggleMenu(false)
    hud?.closeNotes()
    // 先在规划态的 DOM 上量好双方小卡位置，再切到演出态把它们飞进结算轨
    const merged = hud?.buildStrip(b, speed(), reduced) ?? Promise.resolve()
    playing = true
    const my = ++token
    progress = { doneQueue: new Set(), doneIntent: new Set() }
    snap = b.timeline[0]?.before
    stage.setSpeed(speed())
    draw()
    const skipped = new Promise<void>((res) => (skip = res))
    await Promise.race([merged, skipped])
    for (const beat of b.timeline) {
      if (my !== token) return
      let cut = false
      await Promise.race([perform(beat, my), skipped.then(() => (cut = true))])
      if (cut || my !== token) break
      if (beat.terminatesBattle) {
        await Promise.race([stage.wait(650), skipped])
        break
      }
    }
    if (my === token) finish()
  }

  function finish(wasSkipped = false) {
    if (!playing) return
    token++
    playing = false
    skip = undefined
    snap = undefined
    progress = undefined
    handOut = false
    if (wasSkipped) stopAllSfx()
    hud?.clearStrip()
    stage.resetFx()
    stage.setSpeed(1)
    if (wasSkipped) runWithSfxSuppressed(() => act('resolve'))
    else act('resolve')
  }

  async function perform(beat: Beat, my: number) {
    const p = progress!
    if (beat.side === 'player' && beat.queueIndex !== undefined) p.nowQueue = beat.queueIndex
    else if (beat.side === 'enemy' && beat.sourceIndex !== undefined && beat.intentIndex !== undefined)
      p.nowIntent = beat.sourceIndex + ':' + beat.intentIndex
    else if (beat.side === 'enemy' && beat.bonusStrike && beat.sourceIndex !== undefined)
      p.nowIntent = beat.sourceIndex + ':bonus'
    const stripKey =
      beat.side === 'player' && beat.queueIndex !== undefined
        ? 'q:' + beat.queueIndex
        : beat.side === 'enemy' && p.nowIntent
          ? 'e:' + p.nowIntent
          : undefined
    hud?.stripMark(stripKey, 'now')
    if (hud instanceof FieldHud) {
      if (beat.side === 'enemy' && beat.sourceIndex !== undefined) {
        hud.setPlayback(beat.sourceIndex, beat.targetSide, beat.targetIndices ?? [], fast)
      } else {
        hud.setPlayback(undefined)
      }
    }
    draw()
    await stage.wait(140)
    let landed = false
    const land = () => {
      // 跳过 / 结束后仍在途的演出回调不得再写快照，否则下一场战斗会沿用上一场的残血显示
      if (landed || my !== token) return
      landed = true
      snap = beat.after ?? snap
      if (beat.after) stage.syncSnapshot(beat.after.enemies)
      playBeatLandSfx(beat, { fast, reduced })
      popups(beat)
      draw()
    }
    const targets = (beat.targetIndices ?? []).filter((i) => i >= 0)
    const kind = beat.actionKind ?? 'special'
    const before = beat.before
    const after = beat.after
    if (beat.turnStart) {
      handOut = true
      draw()
      await stage.banner('第 ' + ((v.battle?.round ?? 0) + 1) + ' 回合')
      land()
    } else if (beat.side === 'player') {
      if (my === token) playBeatWindupSfx(beat, { fast, reduced })
      await stage.windup(beat.element)
      const hops = (beat.hopTargets ?? []).filter((i) => i >= 0)
      if ((beat.targetSide === 'enemy' || beat.targetSide === 'all_enemies') && (hops.length || targets.length)) {
        const arrow = beat.sourceBaseName === '火焰箭'
        const strongImpact = (beat.popups ?? []).some((x) => x.kind === 'damage' && (x.amount ?? 0) >= 8)
        if (hops.length) {
          const steps = hops.slice(0, 6)
          for (let h = 0; h < steps.length; h++) {
            if (my !== token) break
            const t = steps[h]
            const prev = h > 0 ? steps[h - 1] : undefined
            await stage.projectile(beat.element, t, { arrow, index: h, count: steps.length, from: prev })
            if (my !== token) break
            const dmg =
              (before?.enemies[t]?.hp ?? 0) > (after?.enemies[t]?.hp ?? 0) ||
              (before?.enemies[t]?.block ?? 0) > (after?.enemies[t]?.block ?? 0)
            if (kind === 'attack' || dmg) stage.impact(t, beat.element, strongImpact)
            if (h === steps.length - 1) land()
            else if (my === token) playBattleSfx('pulse', { element: beat.element, fast, reduced })
            await stage.wait(steps.length > 1 ? 120 : 60)
          }
        } else {
          const hits = Math.max(1, Math.min(4, beat.hits ?? 1))
          for (let h = 0; h < hits; h++) {
            if (my !== token) break
            await Promise.all(targets.map((t) => stage.projectile(beat.element, t, { arrow, index: h, count: hits })))
            if (my !== token) break
            const dmg = targets.some(
              (t) =>
                (before?.enemies[t]?.hp ?? 0) > (after?.enemies[t]?.hp ?? 0) ||
                (before?.enemies[t]?.block ?? 0) > (after?.enemies[t]?.block ?? 0),
            )
            if (kind === 'attack' || dmg) for (const t of targets) stage.impact(t, beat.element, strongImpact)
            if (h === hits - 1) land()
            else if (my === token) playBattleSfx('pulse', { element: beat.element, fast, reduced })
            await stage.wait(hits > 1 ? 120 : 60)
          }
        }
      } else if (kind === 'shield' || kind === 'block') {
        const shieldUp = stage.shieldUp(kind === 'block' ? 0xffd27a : 0x9fe6ff)
        await stage.wait(160)
        land()
        await shieldUp
      } else if (kind === 'heal') {
        land()
        await stage.healMotes(stage.layout.ward)
      } else {
        await stage.aura(beat.targetSide === 'player' ? stage.layout.ward : { x: stage.layout.W * 0.5, y: stage.layout.H * 0.45 }, beat.element)
        land()
      }
    } else if (beat.side === 'enemy') {
      const s = beat.sourceIndex ?? 0
      if (my === token) playBeatWindupSfx(beat, { fast, reduced })
      if (kind === 'attack') {
        const dmg = (before?.hp ?? 0) - (after?.hp ?? 0)
        const absorbed = (before?.shield ?? 0) > (after?.shield ?? 0) || (before?.block ?? 0) > (after?.block ?? 0)
        await stage.lunge(s, () => {
          if (beat.targetSide === 'enemy') for (const t of targets) stage.impact(t)
          else stage.heroHit(dmg, absorbed)
          land()
        })
      } else if (kind === 'block') {
        const t = targets[0] ?? s
        const g = stage.guard(t)
        await stage.wait(160)
        land()
        await g
      } else if (kind === 'heal') {
        const t = targets[0] ?? s
        const blocked = (beat.popups ?? []).some((x) => x.kind === 'blocked_heal')
        await stage.healMotes(stage.center(t), blocked)
        if (blocked) stage.sealFlare(t)
        land()
      } else {
        await stage.charge(s)
        land()
      }
    } else {
      land()
    }
    land()
    if (hud?.stripEffects(beat.queueEffects)) await stage.wait(520)
    hud?.stripMark(stripKey, 'done')
    if (hud instanceof FieldHud) hud.setPlayback(undefined)
    if (p.nowQueue !== undefined && beat.side === 'player') p.doneQueue.add(p.nowQueue)
    if (p.nowIntent && beat.side === 'enemy') p.doneIntent.add(p.nowIntent)
    p.nowQueue = undefined
    p.nowIntent = undefined
    draw()
    await stage.wait(beat.turnStart ? 120 : 300)
  }

  function popups(beat: Beat) {
    const list = beat.popups ?? []
    const L = stage.layout
    // 本拍已有「禁疗 · 回血被封」时，不再另弹一条通用的「禁疗！」
    const blockedHeal = new Set(list.filter((x) => x.kind === 'blocked_heal').map((x) => x.targetSide + ':' + (x.targetIndex ?? '')))
    for (const pp of list) {
      const key = pp.targetSide + ':' + (pp.targetIndex ?? '')
      if (pp.kind === 'status' && blockedHeal.has(key) && /^禁疗/.test(pp.text)) continue
      const look = popupLook(pp)
      if (!look) continue
      let x: number
      let y: number
      if (pp.targetSide === 'enemy' && pp.targetIndex !== undefined) {
        const box = stage.foeBox(pp.targetIndex)
        x = box?.x ?? L.W * 0.78
        y = box ? box.top + 30 * L.k : L.H * 0.4
      } else if (pp.targetSide === 'player') {
        x = L.ward.x - 20 * L.k
        y = L.ward.y - 170 * L.k
      } else {
        // 全局跳字（场温等）放在交错结算轨下方，留出呼吸空隙
        x = L.W * 0.5
        y = L.H * 0.24 + 36 * L.k
      }
      stage.popup(x, y, look.text, look.color, look.size, 0, key)
    }
  }

  // ---------- 输入 ----------
  function onClick(e: MouseEvent) {
    const t = (e.target as Element).closest<HTMLElement>('[data-action],[data-ui]')
    if (!t || !hud) return
    const ui = t.dataset.ui
    if (ui) {
      if (ui !== 'menu') hud.armRetreat(false)
      if (ui === 'inspect') hud.openNotes()
      else if (ui === 'close-notes') hud.closeNotes()
      else if (ui === 'menu') hud.toggleMenu()
      else if (ui === 'sound') {
        const on = toggleSound()
        if (on) feedback('page')
        if (hud.menuShown) hud.toggleMenu(true)
        else draw()
      } else if (ui === 'skip') {
        if (playing) {
          stopAllSfx()
          skip?.()
          finish(true)
        }
      } else if (ui === 'speed') {
        fast = !fast
        setBattleFast(fast)
        if (playing) stage.setSpeed(speed())
        draw()
      }
      return
    }
    if (t.getAttribute('aria-disabled') === 'true' || playing) return
    const id = t.dataset.action!
    if (id === 'resolve') {
      const holes = v.battle?.holeCount ?? 0
      if (hud instanceof FieldHud && holes > 0) {
        if (hud.holeConfirmArmed && t.dataset.holeConfirm === '1') {
          hud.resetHoleConfirm()
          act('compact')
          void play()
        } else {
          hud.armHoleConfirm(holes)
        }
        return
      }
      void play()
      return
    }
    if (id === 'retreat') {
      if (hud instanceof FieldHud) hud.resetHoleConfirm()
      retreat()
      return
    }
    if (hud instanceof FieldHud) hud.resetHoleConfirm()
    hud.armRetreat(false)
    // 规则层会拦下教学锁、魔力不足等动作；只有真正入队才播放飞牌，不给误导反馈
    const queued = v.battle?.queueSize ?? 0
    act(id)
    if (id.startsWith('cast:') && (view().battle?.queueSize ?? 0) > queued) hud?.flyToQueue(id.slice(5))
    if ((id === 'rehearse' || id.startsWith('aux') || id.startsWith('swap'))) hud?.toggleMenu(false)
  }

  /** 放弃本局：界面先确认一次，第二次才交给规则层（规则层自身也要两次 act 才结束） */
  function retreat() {
    if (!hud) return
    if (v.battle?.actions.danger.isSparring) {
      act('retreat')
      return
    }
    if (!hud.armed) {
      hud.armRetreat(true)
      return
    }
    hud.armRetreat(false)
    act('retreat')
    if (view().phase === 'battle') act('retreat')
  }
  // 菜单打开时：Esc 或点到菜单与 ≡ 之外即收起，并解除确认
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && hud?.menuShown) hud.toggleMenu(false)
  }
  function onPointer(e: PointerEvent) {
    if (!hud?.menuShown) return
    const t = e.target as Element | null
    if (t?.closest?.('#battle-hud .bh-pop, #battle-hud [data-ui="menu"]')) return
    hud.toggleMenu(false)
  }
  window.addEventListener('keydown', onKey)
  window.addEventListener('pointerdown', onPointer, true)

  const onResize = () => {
    if (!stage.ready) return
    stage.relayout()
    draw()
  }
  scene.scale.on('resize', onResize)
  const off = subscribe(refresh)
  current = { ready: () => !!v.academy || !v.battle || v.phase !== 'battle' || (stage.ready && shown), playing: () => playing || !!document.querySelector('.classroom.playing,.classroom.demo') }
  refresh()

  return {
    dispose() {
      dead = true
      off()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer, true)
      scene.scale.off('resize', onResize)
      teardown()
      current = null
    },
  }
}

function popupLook(p: StepPopup): { text: string; color: string; size: number } | undefined {
  const n = p.amount ?? 0
  switch (p.kind) {
    case 'damage':
      return { text: '-' + Math.abs(n), color: p.targetSide === 'player' ? '#ff5a4a' : '#ffe27a', size: 72 }
    case 'heal':
      return { text: '+' + Math.abs(n), color: '#8af07a', size: 60 }
    case 'blocked_heal':
      return { text: '禁疗 · 回血被封', color: '#ffae6a', size: 46 }
    case 'block':
      return { text: n < 0 ? '破挡 ' + n : '格挡 +' + n, color: '#a9d8ff', size: 40 }
    case 'shield':
      return { text: n < 0 ? '魔盾 ' + n : '魔盾 +' + n, color: '#7fe8ff', size: 42 }
    case 'status': {
      const m = /^(禁疗|冻结|冰封|休眠|短路)\+1$/.exec(p.text)
      if (m) return { text: m[1] + '！', color: '#ffae6a', size: 44 }
      return { text: p.text, color: n < 0 ? '#b8b0c8' : '#e7b6ff', size: 34 }
    }
    case 'temp':
      return { text: p.text.replace('场温', '场温 '), color: n > 0 ? '#ffb070' : '#9fe0ff', size: 36 }
    case 'counter':
    case 'parry':
      return { text: p.text, color: '#ffd27a', size: 42 }
    default:
      return undefined
  }
}
