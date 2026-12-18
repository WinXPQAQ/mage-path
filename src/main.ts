import Phaser from 'phaser'
import { connectPreview } from './platform'
import { LoadScene } from './scenes/LoadScene'
import { PlayScene } from './scenes/PlayScene'
import './style.css'
import './ui/portrait.css'
import { view } from './game/api'
import { initUiStage } from './display/ui-stage'
import { computeLogicalSize } from './display/viewport'
import { battlePlaying, battleReady } from './battle'
import type { LogicalSize } from './display/viewport'

const container = document.querySelector<HTMLDivElement>('#game')!
const initial: LogicalSize = computeLogicalSize(container.clientWidth, container.clientHeight)
const ui = initUiStage(container)

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  banner: false,
  // An embedded preview receives focus with the player's first interaction.
  autoFocus: window.self === window.top,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: initial.logicW,
    height: initial.logicH,
  },
  render: {
    preserveDrawingBuffer: true,
  },
  physics: {
    default: 'arcade',
  },
  scene: [LoadScene],
  callbacks: {
    preBoot: (game) => {
      game.scene.add('PlayScene', PlayScene, false)
    },
    postBoot: (booted) => {
      const canvas = booted.canvas
      if (!canvas) throw new Error('Phaser 未创建画布')
      const preview = connectPreview(canvas, { uiRoot: '#ui-root' })
      let marked = false
      booted.registry.set('markPreviewReady', () => {
        if (marked) return
        marked = true
        preview.markReady()
      })
      let frameCount = 0
      const snapshot = () => {
        const state = view()
        return {
          engine: 'js',
          ready:
            marked &&
            frameCount > 0 &&
            booted.scene.isActive('PlayScene') &&
            battleReady() &&
            Boolean(document.querySelector(state.academy?.scene==='intro'
              ? '#game .prologue-root [data-pl="skip"]'
              : '#game [data-action]')) &&
            Array.from(document.querySelectorAll<HTMLImageElement>('#game img')).every(
              (img) => img.complete && img.naturalWidth > 0,
            ),
          frameCount,
          game: {
            phase: state.phase,
            lesson: state.academy?.lesson ?? 0,
            scene: state.academy?.scene ?? '',
            level: state.level,
            hp: state.hp,
            wins: state.wins,
            round: state.battle?.round ?? 0,
            queued: state.battle?.queueSize ?? 0,
            seed: state.seed,
            inRift: state.inRift,
            playing: battlePlaying(),
            enemies: state.battle?.enemies.map((e) => e.hp) ?? [],
            mana: state.battle?.mana ?? 0,
            forecast: state.battle
              ? { hp: state.battle.forecastData.hp, enemies: state.battle.forecastData.enemies.map((e) => e.hp) }
              : null,
          },
        }
      }
      Object.assign(globalThis, { __GAME_PROBE__: { snapshot } })
      booted.events.on(Phaser.Core.Events.POST_RENDER, () => {
        frameCount++
        preview.afterRender()
      })
      ;(globalThis as unknown as { __qaWarp?: (target: string) => boolean }).__qaWarp = (target) => {
        const want = String(target || '').toLowerCase()
        if (want !== 'play' && want !== 'playscene' && want !== 'game') return false
        try {
          booted.scene.stop('LoadScene')
        } catch {
          /* already stopped */
        }
        booted.scene.start('PlayScene')
        const loading = document.getElementById('loading')
        if (loading) {
          loading.style.display = 'none'
          loading.setAttribute('aria-hidden', 'true')
        }
        return true
      }
      if (import.meta.hot) {
        import.meta.hot.dispose(() => {
          preview.dispose()
          ui.dispose()
          booted.destroy(true)
        })
      }
    },
  },
})

function applyViewSize(): void {
  const vw = container.clientWidth
  const vh = container.clientHeight
  if (!(vw > 0) || !(vh > 0)) return
  const next = computeLogicalSize(vw, vh)
  if (Math.abs(game.scale.width - next.logicW) > 0.5 || Math.abs(game.scale.height - next.logicH) > 0.5) {
    game.scale.setGameSize(next.logicW, next.logicH)
  }
  ui.apply(vw, vh)
}

new ResizeObserver(applyViewSize).observe(container)
applyViewSize()
game.scale.on(Phaser.Scale.Events.RESIZE, () => ui.applyFromContainer())
