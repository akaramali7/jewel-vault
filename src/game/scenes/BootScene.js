import Phaser from 'phaser';
import { ASSET_KEYS, ASSET_PATHS, FONTS, VIEWPORT } from '../config/gameConfig.js';
import { generateAllProceduralTextures } from '../assets/JewelArt.js';
import { ensureVillageTextures, ensureWorldMapTextures } from '../assets/VillageArt.js';
import { piAuth } from '../core/PiAuth.js';
import { applyDocumentLang, ensureLangFontsLoaded, t } from '../i18n/index.js';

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
    const bgG = this.add.graphics().setDepth(0);
    const redrawBg = () => {
      const bw = Math.max(VIEWPORT.width, this.scale?.width || 0);
      const bh = Math.max(VIEWPORT.height, this.scale?.height || 0);
      bgG.clear();
      bgG.fillGradientStyle(0x52b2f2, 0x52b2f2, 0x629e42, 0x629e42, 1);
      bgG.fillRect(0, 0, bw, bh);
    };
    redrawBg();

    const loadingText = this.add
      .text(VIEWPORT.centerX, VIEWPORT.centerY, t('common.loading'), {
        fontFamily: FONTS.ui,
        fontSize: '26px',
        fontStyle: '700',
        color: '#fff8e7',
        stroke: '#3a220e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const onResize = () => {
      redrawBg();
      if (loadingText && loadingText.active) {
        loadingText.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
      }
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);

    this.load.on('complete', () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      bgG.destroy();
      loadingText.destroy();
    });

    this.load.image(ASSET_KEYS.natureBg, ASSET_PATHS.natureBg);
    this.load.image(ASSET_KEYS.oakWood, ASSET_PATHS.oakWood);
    this.load.image(ASSET_KEYS.gemsSheet, ASSET_PATHS.gemsSheet);
    this.load.image(ASSET_KEYS.levelMapBg, ASSET_PATHS.levelMapBg);
    this.load.image(ASSET_KEYS.mapChest, ASSET_PATHS.mapChest);
    this.load.image(ASSET_KEYS.woodenChest, ASSET_PATHS.woodenChest);
  }

  create() {
    generateAllProceduralTextures(this);
    ensureVillageTextures(this);
    ensureWorldMapTextures(this);
    piAuth.init();
    applyDocumentLang();

    const startEntry = () => {
      if (piAuth.isAuthenticated()) {
        piAuth.autoAuthenticateIfReturning();
        this.scene.start('HomeScene');
        return;
      }
      this.scene.start('WelcomeScene');
    };

    let started = false;
    const safeStart = () => {
      if (started) return;
      started = true;
      startEntry();
    };
    const timer = setTimeout(safeStart, 700);
    Promise.allSettled([
      ensureLangFontsLoaded(),
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
    ]).then(() => {
      clearTimeout(timer);
      safeStart();
    });
  }
}
