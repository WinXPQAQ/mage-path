import Phaser from 'phaser';
import { mountScreenUi, type ScreenUi } from '../screenUi';
import { mountBattle } from '../battle';

/** 非战斗页面由 screenUi（DOM）承载；战斗由 Phaser 舞台 + 战斗 HUD 承载。 */
export class PlayScene extends Phaser.Scene {
  screenUi!: ScreenUi;
  battle!: { dispose(): void };

  constructor() {
    super({ key: 'PlayScene' });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#07060b');
    this.screenUi = mountScreenUi();
    this.battle = mountBattle(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.battle.dispose();
      this.screenUi.dispose();
    });
  }
}
