import Phaser from 'phaser';
import { ASSET_KEYS, ASSET_PATHS, FONTS, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import { generateAllProceduralTextures } from '../assets/JewelArt.js';
import { ensureVillageTextures, ensureWorldMapTextures } from '../assets/VillageArt.js';
import { piAuth } from '../core/PiAuth.js';

/**
 * BootScene preloads artwork, builds procedural high-DPI jewel & mechanic textures,
 * waits briefly for display fonts, and routes returning Pi users to HomeScene
 * or new/guest players to WelcomeScene.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const loadingText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Loading Jewel Vault…', {
        fontFamily: FONTS.ui,
        fontSize: '26px',
        fontStyle: '700',
        color: '#fff8e7',
        stroke: '#3a220e',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.load.on('complete', () => {
      loadingText.destroy();
    });

    this.load.image(ASSET_KEYS.natureBg, ASSET_PATHS.natureBg);
    this.load.image(ASSET_KEYS.oakWood, ASSET_PATHS.oakWood);
    this.load.image(ASSET_KEYS.gemsSheet, ASSET_PATHS.gemsSheet);
    this.load.image(ASSET_KEYS.levelMapBg, ASSET_PATHS.levelMapBg);
  }

  create() {
    generateAllProceduralTextures(this);
    ensureVillageTextures(this);
    ensureWorldMapTextures(this);
    piAuth.init();

    const startEntry = () => {
      const target = piAuth.isAuthenticated() ? 'HomeScene' : 'WelcomeScene';
      this.scene.start(target);
    };

    if (document.fonts && document.fonts.ready) {
      let started = false;
      const safeStart = () => {
        if (started) return;
        started = true;
        startEntry();
      };
      const timer = setTimeout(safeStart, 450);
      document.fonts.ready.then(() => {
        clearTimeout(timer);
        safeStart();
      });
    } else {
      startEntry();
    }
  }
}
