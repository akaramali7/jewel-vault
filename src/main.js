import Phaser from 'phaser';
import './index.css';
import { computeViewportSize, VIEWPORT } from './game/config/gameConfig.js';
import { BootScene } from './game/scenes/BootScene.js';
import { WelcomeScene } from './game/scenes/WelcomeScene.js';
import { HomeScene } from './game/scenes/HomeScene.js';
import { MapScene } from './game/scenes/MapScene.js';
import { VillageWorldScene } from './game/scenes/VillageWorldScene.js';
import { VillageScene } from './game/scenes/VillageScene.js';
import { GameScene } from './game/scenes/GameScene.js';

const rootEl = document.getElementById('game-stage') || document.getElementById('game-root');
const initialSize = computeViewportSize(rootEl);
VIEWPORT.width = initialSize.width;
VIEWPORT.height = initialSize.height;

const config = {
  type: Phaser.AUTO,
  parent: 'game-stage',
  width: VIEWPORT.width,
  height: VIEWPORT.height,
  backgroundColor: '#5fa9dc',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance',
  },
  input: {
    activePointers: 1,
  },
  scene: [BootScene, WelcomeScene, HomeScene, MapScene, VillageWorldScene, VillageScene, GameScene],
};

const game = new Phaser.Game(config);

let resizeRaf = 0;
const syncGameViewport = () => {
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0;
    const next = computeViewportSize(rootEl);
    const changed = next.width !== VIEWPORT.width || next.height !== VIEWPORT.height;
    VIEWPORT.width = next.width;
    VIEWPORT.height = next.height;
    if (changed) {
      game.scale.setGameSize(next.width, next.height);
    } else {
      game.scale.refresh();
    }
  });
};

window.addEventListener('resize', syncGameViewport);
window.addEventListener('orientationchange', syncGameViewport);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncGameViewport);
}
if (typeof ResizeObserver !== 'undefined' && rootEl) {
  const observer = new ResizeObserver(syncGameViewport);
  observer.observe(rootEl);
}

window.addEventListener('beforeunload', () => {
  game.destroy(true);
});
