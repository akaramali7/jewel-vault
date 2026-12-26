import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, GAME_WIDTH, VIEWPORT } from '../config/gameConfig.js';
import { CHAPTER_INFO, LEVELS, TOTAL_LEVELS } from '../config/levels.js';
import { progressStore, MAP_CHEST_LEVELS } from '../core/ProgressStore.js';
import { getLocalDateKey } from '../config/dailyConfig.js';
import { getNextAffordableBuilding } from '../config/villageConfig.js';
import { openDailyChallengeModal } from '../ui/DailyChallengeModal.js';
import { createLivesPill, openOutOfHeartsModal } from '../ui/LivesUi.js';
import { ensureMapChestTextures, openChestRewardModal } from '../ui/ChestRewardModal.js';
import { soundManager } from '../assets/SoundManager.js';
import { fitText, getChapterTitle, t } from '../i18n/index.js';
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
    const row2Y = VIEWPORT.safeTop + 114;

    const backBtn = this.add.container(VIEWPORT.hudLeft + 58, row1Y).setDepth(22);
    this.backBtn = backBtn;
    const bBg = this.add.graphics();
    bBg.fillStyle(0x47250b, 0.55);
    bBg.fillRoundedRect(-30, -24, 60, 56, 16);
    bBg.fillStyle(0x592e0f, 1);
    bBg.fillRoundedRect(-30, -28, 60, 56, 16);
    bBg.fillGradientStyle(0xc98443, 0xc98443, 0x995d27, 0x995d27, 1);
    bBg.fillRoundedRect(-27, -25, 54, 50, 14);
    bBg.fillStyle(0xffdfaa, 0.25);
    bBg.fillRoundedRect(-22, -21, 44, 14, 8);
    backBtn.add(bBg);

    const arrow = this.add.graphics();
    arrow.fillStyle(0xfffdf2, 1);
    arrow.fillTriangle(-14, 0, -2, -12, -2, 12);
    arrow.fillRoundedRect(-4, -5, 18, 10, 4);
    arrow.lineStyle(2.5, 0x592e0f, 0.9);
    arrow.strokeRect(-2, -5, 16, 10);
    backBtn.add(arrow);

    const bHit = this.add.rectangle(0, 0, 68, 64, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    bHit.on('pointerdown', () => this.tweens.add({ targets: backBtn, scale: 0.9, duration: 70, yoyo: true }));
    bHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('HomeScene');
    });
    backBtn.add(bHit);

    const titleSign = this.add.container(VIEWPORT.centerX, row1Y).setDepth(21);
    this.titleSign = titleSign;
    const sw = 264;
    const sh = 64;
    const sg = this.add.graphics();
    sg.fillStyle(0x3b1e0a, 0.45);
    sg.fillRoundedRect(-sw / 2, -sh / 2 + 6, sw, sh, 16);
    sg.fillStyle(0x522a0d, 1);
    sg.fillRoundedRect(-sw / 2, -sh / 2, sw, sh, 16);
    sg.fillGradientStyle(0xc57f3d, 0xc57f3d, 0x915422, 0x915422, 1);
    sg.fillRoundedRect(-sw / 2 + 4, -sh / 2 + 4, sw - 8, sh - 8, 13);
    sg.lineStyle(2, 0x6e3b14, 0.35);
    sg.lineBetween(-sw / 2 + 12, 10, sw / 2 - 12, 10);
    sg.fillStyle(0xffe5b8, 0.24);
    sg.fillRoundedRect(-sw / 2 + 14, -sh / 2 + 7, sw - 28, 14, 7);
    [-sw / 2 + 22, sw / 2 - 22].forEach((rx) => {
      sg.fillStyle(0x522a0d, 1);
      sg.fillCircle(rx, 0, 5.5);
      sg.fillStyle(0xd9b382, 1);
      sg.fillCircle(rx - 0.6, -0.6, 3.6);
    });
    titleSign.add(sg);

    const levelsTitle = this.add
      .text(0, -1, t('common.levelUpper'), {
        fontFamily: FONTS.ui,
        fontSize: '36px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#522a0d',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    fitText(levelsTitle, sw - 54, 18);
    titleSign.add(levelsTitle);

    const starPill = this.add.container(VIEWPORT.hudRight - 92, row1Y).setDepth(21);
    this.starPill = starPill;
    const pg = this.add.graphics();
    pg.fillStyle(0x286796, 0.72);
    pg.fillRoundedRect(-58, -20, 128, 40, 20);
    pg.lineStyle(2.5, 0xfff2cc, 0.55);
    pg.strokeRoundedRect(-58, -20, 128, 40, 20);
    starPill.add(pg);
    starPill.add(this.add.image(-50, 0, ASSET_KEYS.star).setDisplaySize(44, 44));
    starPill.add(
      this.add
        .text(14, 0, `${progressStore.getTotalStars()}/${TOTAL_LEVELS * 3}`, {
          fontFamily: FONTS.ui,
          fontSize: '21px',
          fontStyle: '800',
          color: '#ffffff',
          stroke: '#1f4e73',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
    );

    this.musicBtn = this._createMiniAudioButton(VIEWPORT.hudRight - 102, row2Y, () => {
      this.soundMgr.toggleMusic();
      this._refreshAudioIcons();
    });
    this.muteBtn = this._createMiniAudioButton(VIEWPORT.hudRight - 48, row2Y, () => {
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

    const makeTopBadge = (x, y, w, h, topCol, botCol, iconKey, labelStr, hasAlert, onTap) => {
      const btn = this.add.container(x, y).setDepth(22);
      const bg = this.add.graphics();
      bg.fillStyle(0x2a1606, 0.52);
      bg.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 14);
      bg.fillStyle(0x47250b, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
      bg.fillGradientStyle(topCol, topCol, botCol, botCol, 1);
      bg.fillRoundedRect(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5, 12);
      bg.lineStyle(2, 0xffe4a8, 0.85);
      bg.strokeRoundedRect(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5, 12);
      btn.add(bg);

      btn.add(this.add.image(-w / 2 + 22, 0, iconKey).setDisplaySize(26, 26));
      const badgeLbl = this.add
        .text(12, 0, labelStr, {
          fontFamily: FONTS.ui,
          fontSize: '16px',
          fontStyle: '800',
          color: '#fff9ea',
          stroke: '#3a1e08',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      fitText(badgeLbl, w - 50, 11);
      btn.add(badgeLbl);

      if (hasAlert) {
        const dot = this.add.circle(w / 2 - 4, -h / 2 + 4, 7, 0xffdf40).setStrokeStyle(2, 0x47250b);
        btn.add(dot);
        this.tweens.add({
          targets: dot,
          scale: { from: 0.9, to: 1.25 },
          duration: 650,
          yoyo: true,
          repeat: -1,
        });
      }

      const hit = this.add.rectangle(0, 0, w + 6, h + 6, 0x000000, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.92, duration: 70, yoyo: true }));
      hit.on('pointerup', onTap);
      btn.add(hit);
      return btn;
    };

    const villageIcon = this.textures.exists('village_fountain_3') ? 'village_fountain_3' : ASSET_KEYS.star;
    this.villageBadge = makeTopBadge(
      VIEWPORT.hudLeft + 92,
      row2Y,
      128,
      42,
      0xc98443,
      0x8f521e,
      villageIcon,
      t('map.village'),
      canBuild,
      () => {
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        this.scene.start('VillageWorldScene', { returnScene: 'MapScene' });
      }
    );

    const flameIcon = this.textures.exists('icon_flame') ? 'icon_flame' : ASSET_KEYS.star;
    this.dailyBadge = makeTopBadge(
      VIEWPORT.hudLeft + 230,
      row2Y,
      130,
      42,
      dailyStatus.completedToday ? 0x2c8c50 : 0x2d84ad,
      dailyStatus.completedToday ? 0x1a5c32 : 0x195270,
      flameIcon,
      dailyStatus.completedToday ? t('map.dailyDone') : t('map.daily'),
      !dailyStatus.completedToday,
      () => {
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        openDailyChallengeModal(this);
      }
    );

    const livesX = Math.round((VIEWPORT.hudLeft + 295 + VIEWPORT.hudRight - 122) / 2);
    this.livesPill = createLivesPill(this, livesX, row2Y, {
      width: 138,
      height: 42,
      depth: 22,
    });
  }

  _buildBottomBanner() {
    const currentLv = progressStore.getUnlockedMax();
    const bannerY = VIEWPORT.height - VIEWPORT.safeBottom - 56;
    const bw = 548;
    const bh = 74;
    const banner = this.add.container(VIEWPORT.centerX, bannerY).setDepth(21);
    this.bottomBanner = banner;

    const bg = this.add.graphics();
    bg.fillStyle(0x3b1e0a, 0.52);
    bg.fillRoundedRect(-bw / 2, -bh / 2 + 7, bw, bh, 18);
    bg.fillStyle(0x522a0d, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
    bg.fillGradientStyle(0xc57f3d, 0xc57f3d, 0x8e5220, 0x8e5220, 1);
    bg.fillRoundedRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8, 15);
    bg.fillStyle(0xffe5b8, 0.2);
    bg.fillRoundedRect(-bw / 2 + 16, -bh / 2 + 7, bw - 32, 16, 8);
    bg.lineStyle(2, 0x6b3a12, 0.35);
    bg.lineBetween(-bw / 2 + 18, 12, bw / 2 - 86, 12);
    banner.add(bg);

    this.chapterLabelText = this.add
      .text(-36, -1, t('common.chapterFull', { n: 1, title: getChapterTitle(1) }), {
        fontFamily: FONTS.ui,
        fontSize: '25px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#4e270b',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(this.chapterLabelText, bw - 130, 14);
    banner.add(this.chapterLabelText);

    const playBox = this.add.container(bw / 2 - 44, -1);
    const pb = this.add.graphics();
    pb.fillStyle(0x0b4c24, 1);
    pb.fillRoundedRect(-28, -24, 56, 54, 12);
    pb.fillGradientStyle(0x4be668, 0x4be668, 0x1ba33e, 0x1ba33e, 1);
    pb.fillRoundedRect(-26, -26, 52, 50, 11);
    pb.fillStyle(0xffffff, 0.34);
    pb.fillRoundedRect(-21, -22, 42, 14, 7);
    pb.lineStyle(2.5, 0x0b4c24, 0.9);
    pb.strokeRoundedRect(-26, -26, 52, 50, 11);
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
    bg.fillStyle(0x3b1e0a, 0.48);
    bg.fillCircle(0, 3, 20);
    bg.fillStyle(0xa86732, 0.94);
    bg.fillCircle(0, 0, 20);
    bg.lineStyle(2, 0xffdfad, 0.72);
    bg.strokeCircle(0, 0, 19);
    c.add(bg);

    const icon = this.add.graphics();
    icon.setScale(0.84);
    c.add(icon);
    c.iconGraphic = icon;

    const hit = this.add.circle(0, 0, 24, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.9, duration: 75, yoyo: true }));
    hit.on('pointerup', onClick);
    c.add(hit);
    return c;
  }

  _refreshAudioIcons() {
    if (this.muteBtn) {
      const icon = this.muteBtn.iconGraphic;
      icon.clear();
      const muted = this.soundMgr.isMuted();
      icon.fillStyle(0xfff6e0, 1);
      icon.fillRect(-10, -4.5, 6, 9);
      icon.fillTriangle(-5, -4.5, 2, -10, 2, 10);
      icon.fillTriangle(-5, 4.5, 2, 10, -5, -4.5);

      if (muted) {
        icon.lineStyle(3.2, 0xff9b9b, 1);
        icon.beginPath();
        icon.moveTo(6, -6);
        icon.lineTo(13, 6);
        icon.moveTo(13, -6);
        icon.lineTo(6, 6);
        icon.strokePath();
      } else {
        icon.lineStyle(2.6, 0xfff6e0, 1);
        icon.beginPath();
        icon.arc(3, 0, 6, -0.75, 0.75);
        icon.strokePath();
        icon.beginPath();
        icon.arc(3, 0, 10.5, -0.7, 0.7);
        icon.strokePath();
      }
    }

    if (this.musicBtn) {
      const icon = this.musicBtn.iconGraphic;
      icon.clear();
      const mMuted = this.soundMgr.isMusicMuted();
      const col = mMuted ? 0xd9c2a8 : 0xfff6e0;
      icon.fillStyle(col, 1);
      icon.fillEllipse(-5, 8, 10, 7.5);
      icon.fillEllipse(7, 5, 10, 7.5);
      icon.fillRect(-1, -10, 3, 18);
      icon.fillRect(10, -12, 3, 17);
      icon.lineStyle(3.5, col, 1);
      icon.lineBetween(0, -9, 12, -11.5);
      if (mMuted) {
        icon.lineStyle(3.2, 0xff9b9b, 1);
        icon.lineBetween(-11, 10, 11, -10);
      }
    }
  }

  _scrollTopInset() {
    return VIEWPORT.safeTop + 144;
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
    const row2Y = VIEWPORT.safeTop + 114;
    if (this.scrollContainer) {
      this.scrollContainer.x = Math.round((VIEWPORT.width - GAME_WIDTH) / 2);
    }
    if (this.backBtn) this.backBtn.setPosition(VIEWPORT.hudLeft + 58, row1Y);
    if (this.titleSign) this.titleSign.setPosition(VIEWPORT.centerX, row1Y);
    if (this.starPill) this.starPill.setPosition(VIEWPORT.hudRight - 92, row1Y);
    if (this.musicBtn) this.musicBtn.setPosition(VIEWPORT.hudRight - 102, row2Y);
    if (this.muteBtn) this.muteBtn.setPosition(VIEWPORT.hudRight - 48, row2Y);
    if (this.villageBadge) this.villageBadge.setPosition(VIEWPORT.hudLeft + 92, row2Y);
    if (this.dailyBadge) this.dailyBadge.setPosition(VIEWPORT.hudLeft + 230, row2Y);
    if (this.livesPill) {
      const livesX = Math.round((VIEWPORT.hudLeft + 295 + VIEWPORT.hudRight - 122) / 2);
      this.livesPill.setPosition(livesX, row2Y);
    }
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
