import Phaser from 'phaser';
import assets from '../../configs/assets.json';

type LoadProbe = { state: 'loading' | 'idle'; progress: number };

export function slotUrl(name: string): string {
  return String((assets as Record<string, string>)[name] ?? '').trim();
}

export function sheetUrl(name: string): string {
  return slotUrl(name).replace(/\.json(?=[?#]|$)/i, '.png');
}

function probe(): LoadProbe {
  const g = globalThis as typeof globalThis & { __loadState?: LoadProbe };
  if (!g.__loadState) g.__loadState = { state: 'loading', progress: 0 };
  return g.__loadState;
}

function setProgress(ratio: number): void {
  const clamped = Math.min(1, Math.max(0, ratio));
  const shown = clamped < 1 ? Math.min(clamped, 0.99) : 1;
  probe().progress = shown;
  const percent = document.getElementById('loading-percent');
  const fill = document.getElementById('loading-bar-fill');
  if (percent) percent.textContent = `${Math.floor(shown * 100)}%`;
  if (fill) fill.style.width = `${shown * 100}%`;
}

function showLoading(): void {
  const root = document.getElementById('loading');
  if (root) {
    root.style.display = '';
    root.removeAttribute('aria-hidden');
  }
  probe().state = 'loading';
  setProgress(0);
}

function hideLoading(): void {
  const root = document.getElementById('loading');
  if (root) {
    root.style.display = 'none';
    root.setAttribute('aria-hidden', 'true');
  }
  probe().state = 'idle';
  setProgress(1);
}

export class LoadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LoadScene' });
  }

  create(): void {
    showLoading();
    this.events.once(Phaser.Scenes.Events.RENDER, () => {
      const mark = this.game.registry.get('markPreviewReady') as (() => void) | undefined;
      mark?.();
      this.enqueueAndStart();
    });
  }

  private enqueueAndStart(): void {
    let queued = 0;
    // 每个非空 slotUrl / sheetUrl 在这里 this.load.image / spritesheet / audio，每入队一项 queued += 1。
    // 地址只取 configs/assets.json；入队规则见 Lifecycle.md / AigcWiring.md。

    if (queued <= 0) {
      this.enterPlay();
      return;
    }

    this.load.on('progress', (ratio: number) => setProgress(Math.min(ratio, 0.99)));
    this.load.once('complete', () => {
      setProgress(1);
      this.enterPlay();
    });
    this.load.start();
  }

  private enterPlay(): void {
    hideLoading();
    if (!this.scene.get('PlayScene')) {
      throw new Error("Scene 'PlayScene' 未注册");
    }
    this.scene.start('PlayScene');
  }
}
