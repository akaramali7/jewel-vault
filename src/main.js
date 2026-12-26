import Phaser from 'phaser';
import './index.css';
import { GAME_HEIGHT, GAME_WIDTH } from './game/config/gameConfig.js';
import { BootScene } from './game/scenes/BootScene.js';
import { HomeScene } from './game/scenes/HomeScene.js';
import { MapScene } from './game/scenes/MapScene.js';
import { GameScene } from './game/scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-root',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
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
  scene: [BootScene, HomeScene, MapScene, GameScene],
};

const game = new Phaser.Game(config);

window.addEventListener('beforeunload', () => {
  game.destroy(true);
});
