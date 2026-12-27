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
import { applyDocumentLang } from './game/i18n/index.js';

const rootEl = document.getElementById('game-stage') || document.getElementById('game-root');
const applyViewportMetrics = (next) => {
  VIEWPORT.width = next.width;
  VIEWPORT.height = next.height;
  VIEWPORT.safeTop = next.safeTop;
  VIEWPORT.safeBottom = next.safeBottom;
  VIEWPORT.safeLeft = next.safeLeft;
  VIEWPORT.safeRight = next.safeRight;
};
applyViewportMetrics(computeViewportSize(rootEl));

const config = {
  type: Phaser.AUTO,
  parent: 'game-stage',
  width: VIEWPORT.width,
  height: VIEWPORT.height,
  transparent: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  render: {
    antialias: true,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    powerPreference: 'high-performance',
  },
  input: {
    activePointers: 1,
  },
  scene: [BootScene, WelcomeScene, HomeScene, MapScene, VillageWorldScene, VillageScene, GameScene],
};

const game = new Phaser.Game(config);
applyDocumentLang();

let resizeRaf = 0;
const syncGameViewport = () => {
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0;
    const next = computeViewportSize(rootEl);
    const changed =
      next.width !== VIEWPORT.width ||
      next.height !== VIEWPORT.height ||
      next.safeTop !== VIEWPORT.safeTop ||
      next.safeBottom !== VIEWPORT.safeBottom;
    applyViewportMetrics(next);
    const cw = Math.max(1, Math.round(next.cssWidth));
    const ch = Math.max(1, Math.round(next.cssHeight));
    if (game.scale.parentSize.width !== cw || game.scale.parentSize.height !== ch) {
      game.scale.setParentSize(cw, ch);
    }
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
requestAnimationFrame(syncGameViewport);

window.addEventListener('beforeunload', () => {
  game.destroy(true);
});
