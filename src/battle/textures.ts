// SVG 字符串 → Phaser 贴图。按需栅格化，同 key 只做一次。
import type Phaser from 'phaser'

const pending = new Map<string, Promise<void>>()

/** 把 SVG 的 width/height 放大 scale 倍后栅格化成贴图。返回的 Promise 在贴图可用后完成。 */
export function svgTexture(scene: Phaser.Scene, key: string, svg: string, scale = 1): Promise<void> {
  if (scene.textures.exists(key)) return Promise.resolve()
  const known = pending.get(key)
  if (known) return known
  const sized = svg.replace(
    /<svg([^>]*?)width="([\d.]+)"([^>]*?)height="([\d.]+)"/,
    (_m, a, w, b, h) => `<svg${a}width="${Math.round(+w * scale)}"${b}height="${Math.round(+h * scale)}"`,
  )
  const job = new Promise<void>((resolve) => {
    const img = new Image()
    img.onload = () => {
      if (!scene.textures.exists(key)) scene.textures.addImage(key, img)
      pending.delete(key)
      resolve()
    }
    img.onerror = () => {
      pending.delete(key)
      console.warn('贴图解析失败：' + key)
      resolve()
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized)
  })
  pending.set(key, job)
  return job
}

/** 生成柔光圆点贴图（粒子、杖晶辉光、弹道拖尾） */
export function glowTexture(scene: Phaser.Scene, key: string, color: string, size = 64): Promise<void> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.25" stop-color="${color}" stop-opacity="0.95"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#g)"/></svg>`
  return svgTexture(scene, key, svg)
}

/**
 * 位图贴图：经 Phaser 加载器入队。返回是否成功；失败时不建贴图，由调用方回退矢量。
 * 加载器正忙时等它完成再入队，避免两次 build 的批次互相吞掉 complete 事件。
 */
export async function bitmapTexture(scene: Phaser.Scene, key: string, url: string): Promise<boolean> {
  if (scene.textures.exists(key)) return true
  const known = bitmapPending.get(key)
  if (known) return known
  const job = (async () => {
    while (scene.load.isLoading()) await new Promise((r) => scene.load.once('complete', r))
    if (scene.textures.exists(key)) return true
    return new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => {
        scene.load.off('filecomplete-image-' + key, onOk)
        scene.load.off('loaderror', onErr)
        bitmapPending.delete(key)
        resolve(ok && scene.textures.exists(key))
      }
      const onOk = () => done(true)
      const onErr = (file: { key: string }) => file.key === key && done(false)
      scene.load.once('filecomplete-image-' + key, onOk)
      scene.load.on('loaderror', onErr)
      scene.load.image(key, url)
      scene.load.start()
    })
  })()
  bitmapPending.set(key, job)
  return job
}
const bitmapPending = new Map<string, Promise<boolean>>()
