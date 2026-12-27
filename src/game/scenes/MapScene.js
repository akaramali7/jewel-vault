import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, GAME_WIDTH, VIEWPORT } from '../config/gameConfig.js';
import { CHAPTER_INFO, LEVELS, TOTAL_LEVELS } from '../config/levels.js';
import { progressStore, MAP_CHEST_LEVELS } from '../core/ProgressStore.js';
import { getLocalDateKey } from '../config/dailyConfig.js';
import { getNextAffordableBuilding } from '../config/villageConfig.js';
import { openDailyChallengeModal } from '../ui/DailyChallengeModal.js';
import { openShopModal } from '../ui/ShopModal.js';
import { createLivesPill, openOutOfHeartsModal } from '../ui/LivesUi.js';
import { ensureMapChestTextures, openChestRewardModal } from '../ui/ChestRewardModal.js';
import { soundManager } from '../assets/SoundManager.js';
import { fitText, getChapterTitle, t } from '../i18n/index.js';
import {
  BUTTON_PALETTES,
  createNewBadge,
  createStarMedallion,
  drawBackArrowIcon,
  drawBevelButton,
  drawCartIcon,
  drawCheckIcon,
  drawClockIcon,
  drawFlameIcon,
  drawNoteIcon,
  drawNotchedPlaque,
  drawSpeakerIcon,
} from '../ui/ButtonArt.js';
import {
  ensureMapSpriteTextures,
  generateMeadowMapChunks,
  getMeadowChestCoords,
  getMeadowNodeCoords,
  MEADOW_LAYOUT,
} from '../assets/MeadowMapArt.js';

const WORLD_HEIGHT = MEADOW_LAYOUT.worldHeight;
const NODE_POOL_SIZE = 24;
const NODE_OVERSCAN_PX = 180;
const CHUNK_OVERSCAN_PX = 120;
const DECOR_OVERSCAN_PX = 150;
const MAX_OVERSCROLL_PX = 148;
const TAP_SLOP_PX = 12;

/**
 * Scrollable illustrated meadow level map for all 100 levels, split into 10 chapters.
 * Engineered for locked 60fps on low-end phones:
 * - Pre-rendered cached textures for terrain, discs, signposts, flags, and BitmapFont digits
 * - Object-pooled level nodes & visibility culling for chunks, signposts, and flags
 * - Off-screen tweens paused automatically
 * - Momentum scrolling with exponential inertia and soft rubber-band bounce at both ends
 * - Clean drag-vs-tap separation so scrolling never accidentally launches a level
 * - Opens centered on the player's current frontier level
 */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('MapScene');
    this.soundMgr = soundManager;
    this.backdropImg = null;
    this.scrollContainer = null;
    this.chunksLayer = null;
    this.signsLayer = null;
    this.haloLayer = null;
    this.chestsLayer = null;
    this.nodesLayer = null;
    this.decorLayer = null;
    this.chunkSprites = [];
    this.signEntries = [];
    this.chestEntries = [];
    this.nodePool = [];
    this.freeSlots = [];
    this.activeNodeMap = new Map();
    this.levelMeta = [];
    this.currentDecor = null;
    this.summitDecor = null;
    this.scrollY = 0;
    this.minScrollY = -(WORLD_HEIGHT - VIEWPORT.height);
    this.maxScrollY = 0;
    this.isDragging = false;
    this.activePointerId = null;
    this.dragMoved = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.lastPointerY = 0;
    this.dragSamples = [];
    this.velocityY = 0;
    this.userHasScrolled = false;
    this.nodePositions = [];
    this.chapterLabelText = null;
    this.activeChapterIndex = -1;
    this.backBtn = null;
    this.titleSign = null;
    this.starPill = null;
    this.villageBadge = null;
    this.dailyBadge = null;
    this.shopBadge = null;
    this.bottomBanner = null;
    this.livesPill = null;
    this.muteBtn = null;
    this.musicBtn = null;
    this.focusLevel = 1;
  }

  create(data) {
    this.minScrollY = Math.min(0, -(WORLD_HEIGHT - VIEWPORT.height));
    this.maxScrollY = 0;
    this.nodePositions = [];
    this.levelMeta = [];
    this.chunkSprites = [];
    this.signEntries = [];
    this.chestEntries = [];
    this.nodePool = [];
    this.freeSlots = [];
    this.activeNodeMap.clear();
    this.currentDecor = null;
    this.summitDecor = null;
    this.velocityY = 0;
    this.isDragging = false;
    this.activePointerId = null;
    this.dragMoved = false;
    this.dragSamples = [];
    this.userHasScrolled = false;
    this.activeChapterIndex = -1;

    ensureMapSpriteTextures(this);
    ensureMapChestTextures(this);

    const requested = Number(data?.highlightLevel);
    const unlockedMax = progressStore.getUnlockedMax();
    this.focusLevel = Number.isFinite(requested)
      ? Phaser.Math.Clamp(Math.round(requested), 1, TOTAL_LEVELS)
      : unlockedMax;

    this._buildFixedBackdrop();
    this._buildWorldPath();
    this._buildTopBar();
    this._buildBottomBanner();
    this._bindScrolling();
    this._layout();

    // Always open centered on the requested highlight level or the player's current unlocked frontier level.
    this._centerOnLevel(this.focusLevel);

    this.scale.on(Phaser.Scale.Events.RESIZE, this._layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._layout, this);
      if (this.dailyTimerId) {
        window.clearInterval(this.dailyTimerId);
        this.dailyTimerId = null;
      }
      this.activeNodeMap.clear();
      this.nodePool = [];
      this.freeSlots = [];
      this.dragSamples = [];
    });
  }

  update(_time, delta) {
    if (this.isDragging) return;
    const dt = Math.min(0.05, Math.max(0.001, delta / 1000));

    if (this.scrollY > this.maxScrollY || this.scrollY < this.minScrollY) {
      const bound = this.scrollY > this.maxScrollY ? this.maxScrollY : this.minScrollY;
      const disp = this.scrollY - bound;
      // Critically damped spring back into [minScrollY, maxScrollY]
      const accel = -220 * disp - 28 * this.velocityY;
      this.velocityY += accel * dt;
      let nextY = this.scrollY + this.velocityY * dt;
      if (Math.abs(nextY - bound) < 0.6 && Math.abs(this.velocityY) < 18) {
        nextY = bound;
        this.velocityY = 0;
      }
      this._setScrollY(nextY);
      return;
    }

    if (Math.abs(this.velocityY) > 12) {
      this.velocityY *= Math.exp(-3.4 * dt);
      let nextY = this.scrollY + this.velocityY * dt;

      if (nextY > this.maxScrollY) {
        nextY = this.maxScrollY + (nextY - this.maxScrollY) * 0.36;
        this.velocityY *= 0.38;
      } else if (nextY < this.minScrollY) {
        nextY = this.minScrollY + (nextY - this.minScrollY) * 0.36;
        this.velocityY *= 0.38;
      }

      nextY = Phaser.Math.Clamp(
        nextY,
        this.minScrollY - MAX_OVERSCROLL_PX,
        this.maxScrollY + MAX_OVERSCROLL_PX
      );
      this._setScrollY(nextY);
    } else if (this.velocityY !== 0) {
      this.velocityY = 0;
    }
  }

  _buildFixedBackdrop() {
    const w = Math.max(VIEWPORT.width, this.scale?.width || 0);
    const h = Math.max(VIEWPORT.height, this.scale?.height || 0);
    this.backdropImg = this.add
      .image(Math.round(w / 2), Math.round(h / 2), 'map_backdrop_grad')
      .setDisplaySize(w, h)
      .setDepth(0);
  }

  _buildWorldPath() {
    this.scrollContainer = this.add
      .container(Math.round((VIEWPORT.width - GAME_WIDTH) / 2), 0)
      .setDepth(2);

    this.chunksLayer = this.add.container(0, 0);
    this.signsLayer = this.add.container(0, 0);
    this.haloLayer = this.add.container(0, 0);
    this.chestsLayer = this.add.container(0, 0);
    this.nodesLayer = this.add.container(0, 0);
    this.decorLayer = this.add.container(0, 0);
    this.scrollContainer.add([
      this.chunksLayer,
      this.signsLayer,
      this.haloLayer,
      this.chestsLayer,
      this.nodesLayer,
      this.decorLayer,
    ]);

    const unlockedMax = progressStore.getUnlockedMax();
    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      const pos = getMeadowNodeCoords(id);
      const lv = LEVELS[id - 1];
      const isUnlocked = progressStore.isUnlocked(id);
      const isCurrent = id === unlockedMax;
      const isLarge = Boolean(lv.isMilestone || isCurrent);
      this.nodePositions.push(pos);
      this.levelMeta.push({
        id,
        x: pos.x,
        y: pos.y,
        isUnlocked,
        isCurrent,
        isLarge,
        rx: isLarge ? 41 : 37,
        ry: isLarge ? 28 : 25,
        stars: progressStore.getStars(id),
      });
    }

    // 1. Mount pre-rendered chunked meadow terrain (culled in _setScrollY)
    const chunks = generateMeadowMapChunks(this);
    chunks.forEach(({ key, y, height }) => {
      const img = this.add.image(GAME_WIDTH / 2, y + height / 2, key);
      img.setData('topY', y);
      img.setData('botY', y + height);
      this.chunksLayer.add(img);
      this.chunkSprites.push(img);
    });

    // 2. Cached chapter signpost plaques (chapters 2..10, culled in _setScrollY)
    CHAPTER_INFO.forEach((chapter) => {
      if (chapter.start === 1) return;
      const node = this.nodePositions[chapter.start - 1];
      const signY = node.y + 62;
      const signX = Phaser.Math.Clamp(node.x, 200, GAME_WIDTH - 200);

      const sign = this.add.container(signX, signY).setVisible(false);
      sign.add(this.add.image(0, 0, 'map_sign_plaque'));
      const chapterNum = Math.floor((chapter.start - 1) / 10) + 1;
      const signTxt = this.add
        .text(0, -2, t('common.chapterShort', { n: chapterNum, title: getChapterTitle(chapterNum) }), {
          fontFamily: FONTS.ui,
          fontSize: '14px',
          fontStyle: '800',
          color: '#fff8e7',
          stroke: '#4a260b',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      fitText(signTxt, 210, 10);
      sign.add(signTxt);
      this.signsLayer.add(sign);
      this.signEntries.push({
        container: sign,
        topY: signY - 28,
        botY: signY + 28,
      });
    });

    // 3. Allocate fixed object pool for visible level nodes
    this._initNodePool();

    // 4. Interactive milestone chests beside Levels 10, 20, ..., 100 (culled in _setScrollY)
    this._buildMilestoneChests();

    // 5. Current level halo + waving crown flag (culled & tweens paused off-screen)
    const curMeta = this.levelMeta[Math.max(0, Math.min(unlockedMax - 1, TOTAL_LEVELS - 1))];
    if (curMeta) {
      this._buildCurrentLevelDecor(curMeta);
    }

    // 6. Summit pennant flag above Level 100 (culled & tween paused off-screen)
    const topPos = this.nodePositions[TOTAL_LEVELS - 1];
    this._buildSummitFlagDecor(topPos.x + 8, topPos.y - 68);
  }

  _buildMilestoneChests() {
    MAP_CHEST_LEVELS.forEach((levelId) => {
      const pos = getMeadowChestCoords(levelId);
      const container = this.add.container(pos.x, pos.y).setVisible(false);

      const shadow = this.add.image(0, 22, 'map_chest_shadow').setDisplaySize(84, 24);
      container.add(shadow);

      const glow = this.add
        .image(0, -4, ASSET_KEYS.glow)
        .setDisplaySize(134, 120)
        .setTint(0xffe164)
        .setBlendMode('ADD')
        .setAlpha(0.72)
        .setVisible(false);
      container.add(glow);

      const chestImg = this.add.image(0, 0, ASSET_KEYS.mapChest);
      container.add(chestImg);

      const sparkle = this.add
        .image(20, -24, ASSET_KEYS.sparkle)
        .setDisplaySize(24, 24)
        .setBlendMode('ADD')
        .setVisible(false);
      container.add(sparkle);

      const lockBadge = this.add.image(22, 18, ASSET_KEYS.padlock).setDisplaySize(26, 26).setVisible(false);
      container.add(lockBadge);

      const checkBadge = this.add.image(23, 18, 'map_chest_check').setDisplaySize(28, 28).setVisible(false);
      container.add(checkBadge);

      const hit = this.add.rectangle(0, 0, 92, 86, 0x000000, 0.001).setInteractive({ useHandCursor: true });
      const entry = {
        levelId,
        x: pos.x,
        y: pos.y,
        topY: pos.y - 64,
        botY: pos.y + 52,
        container,
        shadow,
        glow,
        chestImg,
        sparkle,
        lockBadge,
        checkBadge,
        hit,
        tweens: [],
        visible: false,
        pressed: false,
      };

      hit.on('pointerdown', () => {
        entry.pressed = true;
      });
      hit.on('pointerout', () => {
        entry.pressed = false;
      });
      hit.on('pointerup', (pointer) => {
        const wasPressed = entry.pressed;
        entry.pressed = false;
        if (this.dragMoved || !wasPressed) return;
        if (pointer.y < this._scrollTopInset() || pointer.y > this._scrollBottomInset()) return;
        this._handleChestTap(entry);
      });
      container.add(hit);

      this._refreshChestVisual(entry);
      this.chestsLayer.add(container);
      this.chestEntries.push(entry);
    });
  }

  _clearChestTweens(entry) {
    entry.tweens.forEach((tw) => {
      if (tw) tw.stop();
    });
    entry.tweens = [];
    this.tweens.killTweensOf(entry.chestImg);
    this.tweens.killTweensOf(entry.glow);
    this.tweens.killTweensOf(entry.sparkle);
  }

  _refreshChestVisual(entry) {
    this._clearChestTweens(entry);
    const state = progressStore.getChestState(entry.levelId);
    entry.state = state;
    entry.chestImg.setPosition(0, 0).setAngle(0).setAlpha(1).clearTint();

    if (state === 'ready') {
      entry.chestImg.setTexture(ASSET_KEYS.mapChest).setDisplaySize(80, 70);
      entry.shadow.setAlpha(1).setDisplaySize(86, 26);
      entry.glow.setVisible(true).setAlpha(0.62);
      entry.sparkle.setVisible(true).setAlpha(0.25);
      entry.lockBadge.setVisible(false);
      entry.checkBadge.setVisible(false);
      if (entry.hit.input) entry.hit.input.cursor = 'pointer';

      const baseSX = entry.chestImg.scaleX;
      const baseSY = entry.chestImg.scaleY;

      const bounceTw = this.tweens.add({
        targets: entry.chestImg,
        y: { from: 0, to: -9 },
        scaleX: { from: baseSX, to: baseSX * 1.07 },
        scaleY: { from: baseSY, to: baseSY * 1.07 },
        angle: { from: -3.5, to: 3.5 },
        duration: 640,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        paused: !entry.visible,
      });
      const glowTw = this.tweens.add({
        targets: entry.glow,
        alpha: { from: 0.45, to: 0.92 },
        scale: { from: entry.glow.scaleX * 0.9, to: entry.glow.scaleX * 1.14 },
        duration: 780,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        paused: !entry.visible,
      });
      const sparkTw = this.tweens.add({
        targets: entry.sparkle,
        alpha: { from: 0.08, to: 0.96 },
        angle: 110,
        duration: 720,
        yoyo: true,
        repeat: -1,
        repeatDelay: 420,
        ease: 'Sine.easeInOut',
        paused: !entry.visible,
      });
      entry.tweens.push(bounceTw, glowTw, sparkTw);
    } else if (state === 'opened') {
      const openedKey = this.textures.exists('map_chest_opened') ? 'map_chest_opened' : ASSET_KEYS.mapChest;
      entry.chestImg.setTexture(openedKey).setDisplaySize(68, 60);
      entry.shadow.setAlpha(0.68).setDisplaySize(76, 22);
      entry.glow.setVisible(false);
      entry.sparkle.setVisible(false);
      entry.lockBadge.setVisible(false);
      entry.checkBadge.setVisible(true);
      if (entry.hit.input) entry.hit.input.cursor = 'pointer';
    } else {
      const lockedKey = this.textures.exists('map_chest_locked') ? 'map_chest_locked' : ASSET_KEYS.mapChest;
      entry.chestImg.setTexture(lockedKey).setDisplaySize(72, 63);
      if (lockedKey === ASSET_KEYS.mapChest) {
        entry.chestImg.setTint(0x888f96);
      }
      entry.shadow.setAlpha(0.62).setDisplaySize(78, 22);
      entry.glow.setVisible(false);
      entry.sparkle.setVisible(false);
      entry.lockBadge.setVisible(true);
      entry.checkBadge.setVisible(false);
      if (entry.hit.input) entry.hit.input.cursor = 'default';
    }
  }

  _showChestHintBubble(entry, textStr) {
    const bubble = this.add.container(entry.x, entry.y - 54).setDepth(30);
    const padX = 14;
    const t = this.add
      .text(0, 0, textStr, {
        fontFamily: FONTS.ui,
        fontSize: '15px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#3a1e08',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    const bw = t.width + padX * 2;
    const bh = 32;
    const bg = this.add.graphics();
    bg.fillStyle(0x4a260c, 0.94);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    bg.lineStyle(2, 0xffdfad, 0.78);
    bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    bubble.add([bg, t]);
    this.decorLayer.add(bubble);
    this.tweens.add({
      targets: bubble,
      y: entry.y - 78,
      alpha: { from: 1, to: 0 },
      delay: 750,
      duration: 380,
      ease: 'Sine.easeIn',
      onComplete: () => bubble.destroy(true),
    });
  }

  _handleChestTap(entry) {
    const state = progressStore.getChestState(entry.levelId);
    if (state === 'ready') {
      const claimRes = progressStore.claimMapChest(entry.levelId);
      if (!claimRes || !claimRes.ok) {
        this._refreshChestVisual(entry);
        return;
      }
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      openChestRewardModal(this, claimRes, {
        onOpened: () => {
          this._refreshChestVisual(entry);
          this.livesPill?.refreshLives();
        },
        onClosed: () => {
          this.livesPill?.refreshLives();
        },
      });
      return;
    }

    this.soundMgr.unlock();
    if (state === 'opened') {
      this.soundMgr.playSelect();
      this._showChestHintBubble(entry, t('common.claimed'));
      return;
    }

    this.soundMgr.playInvalid();
    this.tweens.killTweensOf(entry.container);
    entry.container.x = entry.x;
    this.tweens.add({ targets: entry.container, x: entry.x + 6, duration: 45, yoyo: true, repeat: 2 });
    this._showChestHintBubble(entry, t('map.clearLevelToOpen', { n: entry.levelId }));
  }

  _initNodePool() {
    for (let i = 0; i < NODE_POOL_SIZE; i += 1) {
      const container = this.add.container(0, 0).setVisible(false);

      const disc = this.add.image(0, 6, 'map_disc_gold_std');
      container.add(disc);

      const numText = this.add.bitmapText(0, -2, 'map_num_gold', '1', 25).setOrigin(0.5);
      container.add(numText);

      const stars = [];
      for (let s = 0; s < 3; s += 1) {
        const sx = (s - 1) * 23;
        const sy = s === 1 ? 29 : 23;
        const st = this.add.image(sx, sy, ASSET_KEYS.star).setDisplaySize(24, 24).setVisible(false);
        container.add(st);
        stars.push(st);
      }

      const lockImg = this.add.image(0, 24, ASSET_KEYS.padlock).setDisplaySize(28, 28).setVisible(false);
      container.add(lockImg);

      const hit = this.add
        .ellipse(0, 4, 88, 68, 0x000000, 0.001)
        .setInteractive({ useHandCursor: true });

      const slot = {
        container,
        disc,
        numText,
        stars,
        lockImg,
        hit,
        levelId: -1,
        pressedLevel: -1,
      };

      hit.on('pointerdown', () => {
        slot.pressedLevel = slot.levelId;
      });

      hit.on('pointerout', () => {
        slot.pressedLevel = -1;
      });

      hit.on('pointerup', (pointer) => {
        const pressed = slot.pressedLevel;
        slot.pressedLevel = -1;
        if (this.dragMoved || slot.levelId < 1 || pressed !== slot.levelId) return;
        if (pointer.y < this._scrollTopInset() || pointer.y > this._scrollBottomInset()) return;
        this._handleNodeTap(slot);
      });

      container.add(hit);
      this.nodesLayer.add(container);
      this.nodePool.push(slot);
      this.freeSlots.push(slot);
    }
  }

  _configureNodeSlot(slot, meta) {
    slot.levelId = meta.id;
    slot.container.setPosition(meta.x, meta.y);
    slot.container.setScale(1);
    this.tweens.killTweensOf(slot.container);

    const discKey = meta.isUnlocked
      ? meta.isLarge
        ? 'map_disc_gold_lg'
        : 'map_disc_gold_std'
      : meta.isLarge
      ? 'map_disc_stone_lg'
      : 'map_disc_stone_std';
    slot.disc.setTexture(discKey);

    slot.numText.setFont(meta.isUnlocked ? 'map_num_gold' : 'map_num_stone');
    slot.numText.setFontSize(meta.isLarge ? 29 : 25);
    slot.numText.setText(String(meta.id));
    slot.numText.setPosition(0, meta.isUnlocked ? -2 : -3);

    const showStars = meta.isUnlocked && meta.stars > 0;
    for (let s = 0; s < 3; s += 1) {
      const st = slot.stars[s];
      if (showStars) {
        st.setVisible(true);
        if (s >= meta.stars) st.setTint(0x5a3e28).setAlpha(0.82);
        else st.clearTint().setAlpha(1);
      } else {
        st.setVisible(false);
      }
    }

    if (!meta.isUnlocked) {
      slot.lockImg.setPosition(0, meta.ry - 1).setVisible(true);
    } else {
      slot.lockImg.setVisible(false);
    }

    if (slot.hit.input) {
      slot.hit.input.cursor = meta.isUnlocked ? 'pointer' : 'default';
    }

    if (meta.isCurrent) {
      this.tweens.add({
        targets: slot.container,
        scale: { from: 1, to: 1.09 },
        duration: 720,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  _handleNodeTap(slot) {
    const id = slot.levelId;
    const meta = this.levelMeta[id - 1];
    if (!meta) return;

    if (!meta.isUnlocked) {
      this.soundMgr.unlock();
      this.soundMgr.playInvalid();
      this.tweens.killTweensOf(slot.container);
      slot.container.x = meta.x;
      this.tweens.add({ targets: slot.container, x: meta.x + 6, duration: 45, yoyo: true, repeat: 2 });
      return;
    }

    if (!progressStore.hasLives()) {
      this.soundMgr.unlock();
      this.soundMgr.playInvalid();
      openOutOfHeartsModal(this);
      return;
    }

    this.soundMgr.unlock();
    this.soundMgr.playSelect();
    this.tweens.killTweensOf(slot.container);
    this.tweens.add({
      targets: slot.container,
      scale: 0.9,
      duration: 70,
      yoyo: true,
      onComplete: () => {
        this.scene.start('GameScene', { levelIndex: id - 1 });
      },
    });
  }

  _buildCurrentLevelDecor(meta) {
    const halo = this.add
      .image(meta.x, meta.y + 2, ASSET_KEYS.glow)
      .setDisplaySize(meta.rx * 3.1, meta.rx * 2.5)
      .setTint(0xfff08a)
      .setAlpha(0.7)
      .setBlendMode('ADD')
      .setVisible(false);
    this.haloLayer.add(halo);

    const haloScaleX = halo.scaleX;
    const haloScaleY = halo.scaleY;
    const haloTween = this.tweens.add({
      targets: halo,
      scaleX: { from: haloScaleX * 0.92, to: haloScaleX * 1.18 },
      scaleY: { from: haloScaleY * 0.92, to: haloScaleY * 1.18 },
      alpha: { from: 0.55, to: 0.9 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      paused: true,
    });

    const pulseRing = this.add.graphics().setPosition(meta.x, meta.y + 4).setVisible(false);
    pulseRing.lineStyle(7, 0xffe45e, 0.92);
    pulseRing.strokeEllipse(0, 0, meta.rx * 2.18, meta.ry * 2.18);
    pulseRing.lineStyle(3, 0xffffff, 0.95);
    pulseRing.strokeEllipse(0, 0, meta.rx * 2.08, meta.ry * 2.08);
    this.haloLayer.add(pulseRing);

    const pulseRingTween = this.tweens.add({
      targets: pulseRing,
      scale: { from: 0.94, to: 1.34 },
      alpha: { from: 0.95, to: 0.08 },
      duration: 1150,
      repeat: -1,
      ease: 'Sine.easeOut',
      paused: true,
    });

    const root = this.add.container(meta.x, meta.y).setVisible(false);
    this.decorLayer.add(root);

    const flag = this.add.container(meta.rx * 0.28, -meta.ry * 0.35);
    const pole = this.add.image(0, -34, 'map_flag_pole');
    flag.add(pole);

    const pennant = this.add.container(2, -52);
    const banner = this.add.image(23, 0, 'map_flag_banner');
    pennant.add(banner);
    const miniCrown = this.add.image(17, 1, ASSET_KEYS.crown).setDisplaySize(20, 20);
    pennant.add(miniCrown);
    flag.add(pennant);

    const pennantTween = this.tweens.add({
      targets: pennant,
      scaleX: { from: 0.94, to: 1.06 },
      angle: { from: -3, to: 4 },
      duration: 680,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      paused: true,
    });

    const sp = this.add
      .image(-30, -24, ASSET_KEYS.sparkle)
      .setDisplaySize(24, 24)
      .setAlpha(0)
      .setBlendMode('ADD');
    flag.add(sp);

    const sparkleTween = this.tweens.add({
      targets: sp,
      alpha: { from: 0, to: 0.95 },
      scale: { from: 0.5, to: 1.1 },
      duration: 560,
      yoyo: true,
      repeat: -1,
      repeatDelay: 900,
      paused: true,
    });

    root.add(flag);

    this.currentDecor = {
      containers: [halo, pulseRing, root],
      topY: meta.y - 110,
      botY: meta.y + 60,
      tweens: [haloTween, pulseRingTween, pennantTween, sparkleTween],
      visible: false,
    };
  }

  _buildSummitFlagDecor(x, y) {
    const summit = this.add.container(x, y).setVisible(false);
    this.decorLayer.add(summit);

    summit.add(this.add.image(0, -30, 'map_summit_base'));

    const cloth = this.add.image(28, -53, 'map_summit_cloth');
    summit.add(cloth);

    const clothTween = this.tweens.add({
      targets: cloth,
      scaleX: { from: 0.92, to: 1.07 },
      duration: 740,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      paused: true,
    });

    this.summitDecor = {
      containers: [summit],
      topY: y - 95,
      botY: y + 30,
      tweens: [clothTween],
      visible: false,
    };
  }

  _buildTopBar() {
    const row1Y = VIEWPORT.safeTop + 56;
    const row2Y = VIEWPORT.safeTop + 118;

    // 1. Back button — chunky beveled wooden rounded square
    const backBtn = this.add.container(VIEWPORT.hudLeft + 54, row1Y).setDepth(22);
    this.backBtn = backBtn;
    const bBg = this.add.graphics();
    drawBevelButton(bBg, 58, 54, 15, BUTTON_PALETTES.wood, { shadowY: 4, lip: 4, strokeW: 3 });
    backBtn.add(bBg);

    const arrow = this.add.graphics();
    drawBackArrowIcon(arrow);
    arrow.setPosition(0, -1);
    backBtn.add(arrow);

    const bHit = this.add.rectangle(0, 0, 68, 64, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    bHit.on('pointerdown', () => this.tweens.add({ targets: backBtn, scale: 0.9, duration: 70, yoyo: true }));
    bHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('HomeScene');
    });
    backBtn.add(bHit);

    // 2. LEVELS plaque — notched wooden signpost matching the reference
    const titleSign = this.add.container(VIEWPORT.centerX, row1Y).setDepth(21);
    this.titleSign = titleSign;
    const sw = 286;
    const sh = 64;
    const sg = this.add.graphics();
    drawNotchedPlaque(sg, sw, sh, BUTTON_PALETTES.wood);
    titleSign.add(sg);

    const levelsTitle = this.add
      .text(0, -2, t('common.levelUpper'), {
        fontFamily: FONTS.ui,
        fontSize: '36px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#3e1e08',
        strokeThickness: 6.5,
      })
      .setOrigin(0.5);
    fitText(levelsTitle, sw - 74, 18);
    titleSign.add(levelsTitle);

    // 3. Stars pill — beveled wood pill with overlapping glossy gold star medallion
    const starPill = this.add.container(VIEWPORT.hudRight - 90, row1Y).setDepth(21);
    this.starPill = starPill;
    const pg = this.add.graphics();
    pg.setPosition(8, 0);
    drawBevelButton(pg, 134, 42, 21, BUTTON_PALETTES.wood, { shadowY: 3.5, lip: 3, strokeW: 2.8 });
    starPill.add(pg);
    starPill.add(createStarMedallion(this, -48, -1, 24));
    const starTxt = this.add
      .text(18, -1, `${progressStore.getTotalStars()}/${TOTAL_LEVELS * 3}`, {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '800',
        color: '#fff9ea',
        stroke: '#3e1e08',
        strokeThickness: 4.5,
      })
      .setOrigin(0.5);
    fitText(starTxt, 92, 13);
    starPill.add(starTxt);

    // 4. Audio square buttons (right side of row 2)
    this.musicBtn = this._createMiniAudioButton(0, row2Y, () => {
      this.soundMgr.toggleMusic();
      this._refreshAudioIcons();
    });
    this.muteBtn = this._createMiniAudioButton(0, row2Y, () => {
      this.soundMgr.toggleMute();
      this._refreshAudioIcons();
    });
    this._refreshAudioIcons();

    const villageState = progressStore.getVillageState();
    const availStars = progressStore.getAvailableVillageStars();
    const canBuild =
      Boolean(
        getNextAffordableBuilding(
          villageState.buildings,
          availStars,
          villageState.unlockedVillages
        )
      ) || progressStore.getAvailableVillageGiftCount() > 0;
    const dailyStatus = progressStore.getDailyStatus(getLocalDateKey());

    // 5. Village button — beveled wooden pill with icon
    const villageW = 132;
    const badgeH = 46;
    const villageBtn = this.add.container(0, row2Y).setDepth(22);
    const vBg = this.add.graphics();
    drawBevelButton(vBg, villageW, badgeH, 16, BUTTON_PALETTES.wood, { shadowY: 3.5, lip: 3, strokeW: 2.8 });
    villageBtn.add(vBg);
    const villageIconKey = this.textures.exists('village_fountain_3') ? 'village_fountain_3' : ASSET_KEYS.star;
    villageBtn.add(this.add.image(-villageW / 2 + 24, -1, villageIconKey).setDisplaySize(28, 28));
    const vLbl = this.add
      .text(13, -1, t('map.village'), {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '800',
        color: '#fff9ea',
        stroke: '#3e1e08',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(vLbl, villageW - 50, 11);
    villageBtn.add(vLbl);
    if (canBuild) {
      const dot = this.add.circle(villageW / 2 - 4, -badgeH / 2 + 4, 7, 0xffdf40).setStrokeStyle(2.2, 0x3e1e08);
      villageBtn.add(dot);
      this.tweens.add({
        targets: dot,
        scale: { from: 0.9, to: 1.24 },
        duration: 650,
        yoyo: true,
        repeat: -1,
      });
    }
    const vHit = this.add.rectangle(0, 0, villageW + 6, badgeH + 6, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    vHit.on('pointerdown', () => this.tweens.add({ targets: villageBtn, scale: 0.92, duration: 70, yoyo: true }));
    vHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('VillageWorldScene', { returnScene: 'MapScene' });
    });
    villageBtn.add(vHit);
    this.villageBadge = villageBtn;

    // 6. Daily button — emerald-green pill with gold trim, flame, check mark & timer pill beneath
    const dailyW = 132;
    const dailyBtn = this.add.container(0, row2Y).setDepth(22);
    const dBg = this.add.graphics();
    drawBevelButton(dBg, dailyW, badgeH, 16, BUTTON_PALETTES.emerald, { shadowY: 3.5, lip: 3, strokeW: 2.6 });
    dailyBtn.add(dBg);

    const flameG = this.add.graphics();
    drawFlameIcon(flameG);
    flameG.setPosition(-dailyW / 2 + 23, -1).setScale(0.9);
    dailyBtn.add(flameG);

    const dLblText = t('map.daily');
    const dLbl = this.add
      .text(dailyStatus.completedToday ? -2 : 12, -1, dLblText, {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '800',
        color: '#fff9ea',
        stroke: '#113a1c',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(dLbl, dailyStatus.completedToday ? dailyW - 72 : dailyW - 50, 11);
    dailyBtn.add(dLbl);

    if (dailyStatus.completedToday) {
      const chkG = this.add.graphics();
      drawCheckIcon(chkG);
      chkG.setPosition(dailyW / 2 - 21, -1).setScale(0.95);
      dailyBtn.add(chkG);
    }

    // Small dark-brown countdown pill tucked beneath Daily (matching reference)
    const timerPill = this.add.container(0, badgeH / 2 + 10);
    const tpBg = this.add.graphics();
    tpBg.fillStyle(0x211004, 0.55);
    tpBg.fillRoundedRect(-41, -10, 82, 22, 11);
    tpBg.fillStyle(0x46230d, 1);
    tpBg.fillRoundedRect(-41, -11, 82, 22, 11);
    tpBg.lineStyle(1.8, 0xd8a86a, 0.72);
    tpBg.strokeRoundedRect(-41, -11, 82, 22, 11);
    timerPill.add(tpBg);
    const clk = this.add.graphics();
    drawClockIcon(clk);
    clk.setPosition(-25, 0);
    timerPill.add(clk);
    const timerLbl = this.add
      .text(8, 0, '', {
        fontFamily: FONTS.ui,
        fontSize: '13px',
        fontStyle: '800',
        color: '#fff7e0',
      })
      .setOrigin(0.5);
    timerPill.add(timerLbl);
    const updateDailyCountdown = () => {
      if (!timerLbl.scene || !timerLbl.active) return;
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
      const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
      const hrs = Math.floor(diffSec / 3600);
      const mins = Math.floor((diffSec % 3600) / 60);
      const secs = diffSec % 60;
      timerLbl.setText(
        hrs > 0
          ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
          : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      );
    };
    updateDailyCountdown();
    this.dailyTimerId = window.setInterval(updateDailyCountdown, 1000);
    dailyBtn.add(timerPill);

    const dHit = this.add.rectangle(0, 0, dailyW + 6, badgeH + 6, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    dHit.on('pointerdown', () => this.tweens.add({ targets: dailyBtn, scale: 0.92, duration: 70, yoyo: true }));
    dHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      openDailyChallengeModal(this);
    });
    dailyBtn.add(dHit);
    this.dailyBadge = dailyBtn;

    // 7. SHOP button — glossy golden pill with cart icon & tilted red NEW badge
    const shopW = 132;
    const shopBtn = this.add.container(0, row2Y).setDepth(23);
    const sBg = this.add.graphics();
    drawBevelButton(sBg, shopW, badgeH, 16, BUTTON_PALETTES.gold, { shadowY: 3.5, lip: 3, strokeW: 2.8 });
    shopBtn.add(sBg);

    const cartG = this.add.graphics();
    drawCartIcon(cartG);
    cartG.setPosition(-shopW / 2 + 27, -1).setScale(0.95);
    shopBtn.add(cartG);

    const shopLbl = this.add
      .text(14, -1, t('shop.button').toUpperCase(), {
        fontFamily: FONTS.ui,
        fontSize: '19px',
        fontStyle: '800',
        color: '#fff9ea',
        stroke: '#5a3008',
        strokeThickness: 4.5,
      })
      .setOrigin(0.5);
    fitText(shopLbl, shopW - 54, 12);
    shopBtn.add(shopLbl);

    const newBadge = createNewBadge(this, shopW / 2 - 12, -badgeH / 2 + 1, t('shop.newBadge'));
    shopBtn.add(newBadge);

    const sHit = this.add.rectangle(0, 0, shopW + 6, badgeH + 6, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    sHit.on('pointerdown', () => this.tweens.add({ targets: shopBtn, scale: 0.92, duration: 70, yoyo: true }));
    sHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      openShopModal(this);
    });
    shopBtn.add(sHit);
    this.shopBadge = shopBtn;

    // 8. Lives pill — matching chunky beveled wood pill
    this.livesPill = createLivesPill(this, 0, row2Y, {
      width: 122,
      height: 44,
      depth: 22,
    });

    this._positionRow2();
  }

  _positionRow2() {
    const row2Y = VIEWPORT.safeTop + 118;
    const villageW = 132;
    const dailyW = 132;
    const shopW = 132;
    const livesW = 122;
    const audioW = 48;
    const gap = 8;
    const totalW = villageW + gap + dailyW + gap + shopW + gap + livesW + gap + audioW + gap + audioW;
    let cursor = Math.round(VIEWPORT.centerX - totalW / 2);

    if (this.villageBadge) {
      this.villageBadge.setPosition(cursor + villageW / 2, row2Y);
    }
    cursor += villageW + gap;
    if (this.dailyBadge) {
      this.dailyBadge.setPosition(cursor + dailyW / 2, row2Y);
    }
    cursor += dailyW + gap;
    if (this.shopBadge) {
      this.shopBadge.setPosition(cursor + shopW / 2, row2Y);
    }
    cursor += shopW + gap;
    if (this.livesPill) {
      this.livesPill.setPosition(cursor + livesW / 2, row2Y);
    }
    cursor += livesW + gap;
    if (this.musicBtn) {
      this.musicBtn.setPosition(cursor + audioW / 2, row2Y);
    }
    cursor += audioW + gap;
    if (this.muteBtn) {
      this.muteBtn.setPosition(cursor + audioW / 2, row2Y);
    }
  }

  _buildBottomBanner() {
    const currentLv = progressStore.getUnlockedMax();
    const bannerY = VIEWPORT.height - VIEWPORT.safeBottom - 56;
    const bw = 548;
    const bh = 74;
    const banner = this.add.container(VIEWPORT.centerX, bannerY).setDepth(21);
    this.bottomBanner = banner;

    const bg = this.add.graphics();
    drawBevelButton(bg, bw, bh, 18, BUTTON_PALETTES.wood, { shadowY: 6, lip: 4.5, strokeW: 3.5 });
    banner.add(bg);

    this.chapterLabelText = this.add
      .text(-36, -2, t('common.chapterFull', { n: 1, title: getChapterTitle(1) }), {
        fontFamily: FONTS.ui,
        fontSize: '25px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#3e1e08',
        strokeThickness: 5.5,
      })
      .setOrigin(0.5);
    fitText(this.chapterLabelText, bw - 130, 14);
    banner.add(this.chapterLabelText);

    const playBox = this.add.container(bw / 2 - 44, -2);
    const pb = this.add.graphics();
    drawBevelButton(pb, 56, 52, 13, BUTTON_PALETTES.greenPlay, { shadowY: 3, lip: 3.5, strokeW: 2.8 });
    playBox.add(pb);

    const tri = this.add.graphics();
    tri.fillStyle(0xffffff, 1);
    tri.fillTriangle(-9, -13, -9, 13, 14, 0);
    tri.lineStyle(2.5, 0x116b2d, 0.85);
    tri.strokeTriangle(-9, -13, -9, 13, 14, 0);
    playBox.add(tri);
    banner.add(playBox);

    const hit = this.add
      .rectangle(0, 0, bw, bh, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });
    let bannerPressed = false;
    hit.on('pointerdown', () => {
      bannerPressed = true;
      this.tweens.add({ targets: banner, scale: 0.96, duration: 75 });
    });
    hit.on('pointerup', () => {
      if (!bannerPressed) return;
      bannerPressed = false;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      if (!progressStore.hasLives()) {
        openOutOfHeartsModal(this);
        return;
      }
      this.scene.start('GameScene', { levelIndex: currentLv - 1 });
    });
    hit.on('pointerout', () => {
      bannerPressed = false;
      this.tweens.add({ targets: banner, scale: 1, duration: 85 });
    });
    banner.add(hit);
  }

  _updateActiveChapterBanner() {
    if (!this.chapterLabelText || this.nodePositions.length === 0) return;
    // O(1) lookup since nodes are uniformly spaced vertically
    const midWorldY = -this.scrollY + (this._scrollTopInset() + this._scrollBottomInset()) * 0.52;
    const rawIdx = Math.round(
      (MEADOW_LAYOUT.worldHeight - MEADOW_LAYOUT.bottomPad - midWorldY) / MEADOW_LAYOUT.nodeSpacingY
    );
    const closestId = Phaser.Math.Clamp(rawIdx + 1, 1, TOTAL_LEVELS);
    const chIdx = Math.floor((closestId - 1) / 10);
    if (chIdx !== this.activeChapterIndex && CHAPTER_INFO[chIdx]) {
      this.activeChapterIndex = chIdx;
      const chNum = chIdx + 1;
      this.chapterLabelText.setText(t('common.chapterFull', { n: chNum, title: getChapterTitle(chNum) }));
      fitText(this.chapterLabelText, 418, 14);
    }
  }

  _createMiniAudioButton(x, y, onClick) {
    const c = this.add.container(x, y).setDepth(22);
    const bg = this.add.graphics();
    drawBevelButton(bg, 48, 46, 13, BUTTON_PALETTES.wood, { shadowY: 3.5, lip: 3, strokeW: 2.8 });
    c.add(bg);

    const icon = this.add.graphics();
    icon.setPosition(0, -1).setScale(0.86);
    c.add(icon);
    c.iconGraphic = icon;

    const hit = this.add.rectangle(0, 0, 52, 52, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.9, duration: 75, yoyo: true }));
    hit.on('pointerup', onClick);
    c.add(hit);
    return c;
  }

  _refreshAudioIcons() {
    if (this.muteBtn) {
      const icon = this.muteBtn.iconGraphic;
      icon.clear();
      drawSpeakerIcon(icon, this.soundMgr.isMuted());
    }

    if (this.musicBtn) {
      const icon = this.musicBtn.iconGraphic;
      icon.clear();
      drawNoteIcon(icon, this.soundMgr.isMusicMuted());
    }
  }

  _scrollTopInset() {
    return VIEWPORT.safeTop + 162;
  }

  _scrollBottomInset() {
    return VIEWPORT.height - VIEWPORT.safeBottom - 100;
  }

  _bindScrolling() {
    this.input.on('pointerdown', (pointer) => {
      this.soundMgr.unlock();
      if (pointer.y < this._scrollTopInset() || pointer.y > this._scrollBottomInset()) return;

      const wasMoving =
        Math.abs(this.velocityY) > 70 ||
        this.scrollY < this.minScrollY - 1.5 ||
        this.scrollY > this.maxScrollY + 1.5;

      this.isDragging = true;
      this.activePointerId = pointer.id;
      this.userHasScrolled = true;
      this.dragStartX = pointer.x;
      this.dragStartY = pointer.y;
      this.lastPointerY = pointer.y;
      this.dragMoved = wasMoving;
      this.velocityY = 0;
      this.dragSamples = [{ y: pointer.y, t: performance.now() }];
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.isDragging || pointer.id !== this.activePointerId || !pointer.isDown) return;

      if (!this.dragMoved) {
        const dist = Math.hypot(pointer.x - this.dragStartX, pointer.y - this.dragStartY);
        if (dist > TAP_SLOP_PX) this.dragMoved = true;
      }

      const rawDy = pointer.y - this.lastPointerY;
      this.lastPointerY = pointer.y;

      let nextY = this.scrollY + rawDy;
      if (this.scrollY > this.maxScrollY && rawDy > 0) {
        const over = this.scrollY - this.maxScrollY;
        const damp = Math.max(0.12, 0.42 * (1 - Math.min(1, over / MAX_OVERSCROLL_PX)));
        nextY = this.scrollY + rawDy * damp;
      } else if (this.scrollY < this.minScrollY && rawDy < 0) {
        const over = this.minScrollY - this.scrollY;
        const damp = Math.max(0.12, 0.42 * (1 - Math.min(1, over / MAX_OVERSCROLL_PX)));
        nextY = this.scrollY + rawDy * damp;
      }

      nextY = Phaser.Math.Clamp(
        nextY,
        this.minScrollY - MAX_OVERSCROLL_PX,
        this.maxScrollY + MAX_OVERSCROLL_PX
      );
      this._setScrollY(nextY);

      const now = performance.now();
      this.dragSamples.push({ y: pointer.y, t: now });
      while (this.dragSamples.length > 2 && now - this.dragSamples[0].t > 110) {
        this.dragSamples.shift();
      }
    });

    const endDrag = (pointer) => {
      if (!this.isDragging || (pointer && pointer.id !== this.activePointerId)) return;
      this.isDragging = false;
      this.activePointerId = null;

      const now = performance.now();
      const samples = this.dragSamples;
      let vel = 0;
      if (samples.length >= 2) {
        const newest = samples[samples.length - 1];
        if (now - newest.t < 80) {
          const oldest = samples[0];
          const dtSec = (newest.t - oldest.t) / 1000;
          if (dtSec > 0.008) {
            vel = Phaser.Math.Clamp((newest.y - oldest.y) / dtSec, -3400, 3400);
          }
        }
      }
      this.dragSamples = [];

      if (this.scrollY > this.maxScrollY && vel > 0) vel *= 0.25;
      else if (this.scrollY < this.minScrollY && vel < 0) vel *= 0.25;

      this.velocityY = vel;
    };

    this.input.on('pointerup', endDrag);
    this.input.on('pointerupoutside', endDrag);
    this.input.on('gameout', () => {
      if (this.isDragging) endDrag(null);
    });

    this.input.on('wheel', (_pointer, _gameObjects, _dx, dy) => {
      this.userHasScrolled = true;
      this.velocityY = Phaser.Math.Clamp(this.velocityY - dy * 4.2, -2400, 2400);
    });
  }

  _layout() {
    this.minScrollY = Math.min(0, -(WORLD_HEIGHT - VIEWPORT.height));

    if (this.backdropImg) {
      const bw = Math.max(VIEWPORT.width, this.scale?.width || 0);
      const bh = Math.max(VIEWPORT.height, this.scale?.height || 0);
      this.backdropImg.setPosition(Math.round(bw / 2), Math.round(bh / 2));
      this.backdropImg.setDisplaySize(bw, bh);
    }

    const row1Y = VIEWPORT.safeTop + 56;
    if (this.scrollContainer) {
      this.scrollContainer.x = Math.round((VIEWPORT.width - GAME_WIDTH) / 2);
    }
    if (this.backBtn) this.backBtn.setPosition(VIEWPORT.hudLeft + 54, row1Y);
    if (this.titleSign) this.titleSign.setPosition(VIEWPORT.centerX, row1Y);
    if (this.starPill) this.starPill.setPosition(VIEWPORT.hudRight - 90, row1Y);
    this._positionRow2();
    if (this.bottomBanner) {
      this.bottomBanner.setPosition(VIEWPORT.centerX, VIEWPORT.height - VIEWPORT.safeBottom - 56);
    }

    if (!this.userHasScrolled && this.nodePositions.length > 0) {
      this._centerOnLevel(this.focusLevel || progressStore.getUnlockedMax());
    } else {
      const clamped = Phaser.Math.Clamp(this.scrollY, this.minScrollY, this.maxScrollY);
      this._setScrollY(clamped);
    }
  }

  _setScrollY(y) {
    this.scrollY = Phaser.Math.Clamp(
      y,
      this.minScrollY - MAX_OVERSCROLL_PX,
      this.maxScrollY + MAX_OVERSCROLL_PX
    );
    if (this.scrollContainer) {
      this.scrollContainer.y = this.scrollY;
    }

    const viewTop = -this.scrollY;
    const viewBot = -this.scrollY + VIEWPORT.height;

    // 1. Cull background/path/river/prop chunks
    const chunkTop = viewTop - CHUNK_OVERSCAN_PX;
    const chunkBot = viewBot + CHUNK_OVERSCAN_PX;
    for (let i = 0; i < this.chunkSprites.length; i += 1) {
      const sp = this.chunkSprites[i];
      const topY = sp.getData('topY');
      const botY = sp.getData('botY');
      sp.setVisible(botY >= chunkTop && topY <= chunkBot);
    }

    // 2. Cull chapter signposts
    const signTop = viewTop - 60;
    const signBot = viewBot + 60;
    for (let i = 0; i < this.signEntries.length; i += 1) {
      const s = this.signEntries[i];
      s.container.setVisible(s.botY >= signTop && s.topY <= signBot);
    }

    // 3. Cull interactive milestone chests & pause off-screen bounce/glow tweens
    const chestTop = viewTop - DECOR_OVERSCAN_PX;
    const chestBot = viewBot + DECOR_OVERSCAN_PX;
    for (let i = 0; i < this.chestEntries.length; i += 1) {
      const ch = this.chestEntries[i];
      const isVis = ch.botY >= chestTop && ch.topY <= chestBot;
      if (isVis !== ch.visible) {
        ch.visible = isVis;
        ch.container.setVisible(isVis);
        for (let t = 0; t < ch.tweens.length; t += 1) {
          const tw = ch.tweens[t];
          if (!tw) continue;
          if (isVis) {
            if (tw.isPaused()) tw.resume();
          } else if (!tw.isPaused()) {
            tw.pause();
          }
        }
      }
    }

    // 4. Recycle pooled level nodes to cover only visible levels
    this._syncVisibleNodes(viewTop - NODE_OVERSCAN_PX, viewBot + NODE_OVERSCAN_PX);

    // 5. Cull animated world decorations & pause off-screen tweens
    this._syncDecorVisibility(this.currentDecor, viewTop - DECOR_OVERSCAN_PX, viewBot + DECOR_OVERSCAN_PX);
    this._syncDecorVisibility(this.summitDecor, viewTop - DECOR_OVERSCAN_PX, viewBot + DECOR_OVERSCAN_PX);

    this._updateActiveChapterBanner();
  }

  _syncVisibleNodes(rangeTop, rangeBot) {
    if (this.levelMeta.length === 0) return;

    const maxId = Phaser.Math.Clamp(
      Math.ceil((MEADOW_LAYOUT.worldHeight - MEADOW_LAYOUT.bottomPad - rangeTop) / MEADOW_LAYOUT.nodeSpacingY) + 1,
      1,
      TOTAL_LEVELS
    );
    const minId = Phaser.Math.Clamp(
      Math.floor((MEADOW_LAYOUT.worldHeight - MEADOW_LAYOUT.bottomPad - rangeBot) / MEADOW_LAYOUT.nodeSpacingY) + 1,
      1,
      TOTAL_LEVELS
    );

    // Return off-screen slots to free list
    for (const [id, slot] of this.activeNodeMap.entries()) {
      if (id < minId || id > maxId) {
        slot.levelId = -1;
        slot.container.setVisible(false);
        this.tweens.killTweensOf(slot.container);
        this.activeNodeMap.delete(id);
        this.freeSlots.push(slot);
      }
    }

    // Assign slots to newly visible levels
    for (let id = minId; id <= maxId; id += 1) {
      if (this.activeNodeMap.has(id)) continue;
      const slot = this.freeSlots.pop();
      if (!slot) break;
      this._configureNodeSlot(slot, this.levelMeta[id - 1]);
      slot.container.setVisible(true);
      this.activeNodeMap.set(id, slot);
    }
  }

  _syncDecorVisibility(decor, rangeTop, rangeBot) {
    if (!decor) return;
    const isVis = decor.botY >= rangeTop && decor.topY <= rangeBot;
    if (isVis === decor.visible) return;
    decor.visible = isVis;
    for (let i = 0; i < decor.containers.length; i += 1) {
      decor.containers[i].setVisible(isVis);
    }
    for (let i = 0; i < decor.tweens.length; i += 1) {
      const tw = decor.tweens[i];
      if (!tw) continue;
      if (isVis) {
        if (tw.isPaused()) tw.resume();
      } else if (!tw.isPaused()) {
        tw.pause();
      }
    }
  }

  _centerOnLevel(levelId) {
    const pos = this.nodePositions[Math.max(0, Math.min(levelId - 1, TOTAL_LEVELS - 1))];
    if (!pos) return;
    const usableCenterY = (this._scrollTopInset() + this._scrollBottomInset()) * 0.52;
    const targetScroll = Phaser.Math.Clamp(
      usableCenterY - pos.y,
      this.minScrollY,
      this.maxScrollY
    );
    this.velocityY = 0;
    this._setScrollY(targetScroll);
  }
}
