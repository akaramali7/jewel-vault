import Phaser from 'phaser';
import {
  ASSET_KEYS,
  BOARD_CONFIG,
  BOOSTER_TYPES,
  fitCoverSprite,
  FONTS,
  JEWEL_TYPES,
  PAYMENTS_ENABLED,
  SCORING,
  SPECIAL_TYPES,
  TIMINGS,
  VIEWPORT,
} from '../config/gameConfig.js';
import { getLevelConfig, TOTAL_LEVELS } from '../config/levels.js';
import { MAX_START_BOOSTERS, START_BOOSTER_KEYS } from '../config/shopConfig.js';
import {
  buildDailyChallengeConfig,
  getLocalDateKey,
  getStreakRewardForDay,
  getYesterdayDateKey,
} from '../config/dailyConfig.js';
import { getNextAffordableBuilding, VILLAGES } from '../config/villageConfig.js';
import { CELL_TYPES, MatchEngine } from '../core/MatchEngine.js';
import { progressStore } from '../core/ProgressStore.js';
import { piAuth } from '../core/PiAuth.js';
import { soundManager } from '../assets/SoundManager.js';
import {
  TUTORIAL_DEFINITIONS,
  getLevelTutorialKey,
  showPreLevelModal,
  showNewMechanicModal,
  createHandSwipeGuide,
} from '../ui/TutorialOverlay.js';
import { createLivesPill, openOutOfHeartsModal } from '../ui/LivesUi.js';
import {
  fitText,
  getBombLabel,
  getBoosterLabel,
  getBuildingField,
  getChapterBadge,
  getChapterTitle,
  t,
} from '../i18n/index.js';

const JEWEL_DISPLAY_SIZE = 72;
const JEWEL_BASE_SCALE = JEWEL_DISPLAY_SIZE / 256;
const MECH_DISPLAY_SIZE = 72;

const STATE = {
  PRE_LEVEL: 'PRE_LEVEL',
  IDLE: 'IDLE',
  SHUFFLING: 'SHUFFLING',
  BONUS: 'BONUS',
  WIN: 'WIN',
  LOSE: 'LOSE',
};


function formatNumber(n) {
  return Math.round(n).toLocaleString('en-US');
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.soundMgr = soundManager;
    this.levelIndex = 0;
    this.level = getLevelConfig(0);
    this.engine = null;
    this.sprites = [];
    this.iceSprites = [];
    this.lockSprites = [];
    this.mossSprites = [];
    this.state = STATE.IDLE;
    this.score = 0;
    this.displayScore = 0;
    this.movesLeft = 25;
    this.selected = null;
    this.dragStartCell = null;
    this.dragStartPointer = null;
    this.hasSwappedOnce = false;
    this.idleTimer = null;
    this.hintPair = null;
    this.hintTweens = [];
    this.modalGroup = null;
    this.bgImage = null;
    this.bgFallbackG = null;
    this.motes = null;
    this.topHudGroup = null;
    this._boardOrigin = { x: BOARD_CONFIG.originX, y: BOARD_CONFIG.originY };
    this._pendingBoardRelayout = false;
    this.boardBgGroup = null;
    this.underLayer = null;
    this.boardContainer = null;
    this.portalLayer = null;
    this.overLayer = null;
    this.fxContainer = null;
    this.selectionRing = null;
    this.progressBarFill = null;
    this.starTicks = [];
    this.goalWidgets = [];
    this.scoreText = null;
    this.movesText = null;
    this.movesAlertRing = null;
    this.movesAlertTween = null;
    this.movesPulseTween = null;
    this.levelTitleText = null;
    this.swipeHintText = null;
    this.muteBtn = null;
    this.musicBtn = null;
    this.livesPill = null;
    this.lifeChargedThisRun = false;
    this.toastText = null;
    this.screenFlash = null;
    this.boardDimmer = null;
    // Boosters
    this.activeBooster = null;
    this.boosterWidgets = {};
    this.boosterBar = null;
    // Goal tracking
    this.collectedByType = {};
    this.clearedIce = 0;
    this.openedChests = 0;
    this.droppedCrowns = 0;
    this.brokenLocks = 0;
    this.mossClearedThisTurn = false;
    // Concurrency & run safety tracking (prevents stale timers and freezes on bomb combos/resets)
    this.colBusy = [];
    this.swapLockedCells = new Set();
    this.activeOps = 0;
    this.runId = 0;
    this.lastMoveBonus = 0;
    this.lastUnusedMoves = 0;
    this.twinkleEvent = null;
    this.lastIceShatterMs = 0;
    this.lastChestCrackMs = 0;
    // Object pools for stable 60fps VFX
    this.sparklePool = [];
    this.glowPool = [];
    this.ringPool = [];
    this.shardPool = [];
    this.scoreTextPool = [];
    // Active special-gem ambient FX (sprite -> fx bundle)
    this.specialFxMap = new Map();
    this.preLevelModal = null;
    this.handSwipeGuide = null;
    this._onPreLevelStart = null;
    this.isDaily = false;
    this.dailyDateKey = getLocalDateKey();
    this.returnScene = 'MapScene';
    this.timeLeft = 0;
    this.dailyTimerEvent = null;
    this.movesDialLabel = null;
    this.lastDailyResult = null;
  }

  init(data) {
    this.isDaily = Boolean(data && data.mode === 'daily');
    this.dailyDateKey = (data && data.dailyDateKey) || getLocalDateKey();
    this.returnScene = (data && data.returnScene) || (this.isDaily ? 'VillageScene' : 'MapScene');
    this.levelIndex = data && typeof data.levelIndex === 'number' ? data.levelIndex : 0;
    this.level = this.isDaily
      ? buildDailyChallengeConfig(this.dailyDateKey)
      : getLevelConfig(this.levelIndex);
  }

  create() {
    this._boardOrigin = { x: BOARD_CONFIG.originX, y: BOARD_CONFIG.originY };
    this._pendingBoardRelayout = false;
    this._buildBackground();
    this._buildAmbientMotes();
    this._buildStaticLayers();
    this._buildHud();
    this._buildBoardContainers();
    this._buildBoosterBar();
    this._buildSwipeHint();
    this._layout();
    this._bindInput();
    this._bindKeyboard();

    this.scale.on(Phaser.Scale.Events.RESIZE, this._layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._layout, this);
      this.runId += 1;
      this._clearModal();
      this._clearHandGuide();
      this._stopHint();
      if (this.time) this.time.removeAllEvents();
      this.specialFxMap.clear();
    });

    this.resetLevel();
  }

  update(time, delta) {
    if (this.displayScore !== this.score) {
      const diff = this.score - this.displayScore;
      const step = Math.sign(diff) * Math.max(1, Math.abs(diff) * Math.min(1, delta / 110));
      if (Math.abs(step) >= Math.abs(diff)) {
        this.displayScore = this.score;
      } else {
        this.displayScore += step;
      }
      if (this.scoreText) {
        this.scoreText.setText(formatNumber(this.displayScore));
      }
      this._updateProgressBar();
      this._refreshGoalHud();
    }

    this._updateSpecialAmbientFx(time, delta);
  }

  /* =========================================================
   * Backdrop & Static Frame Layers
   * ======================================================= */

  _buildBackground() {
    if (this.textures.exists(ASSET_KEYS.natureBg)) {
      this.bgImage = this.add.image(VIEWPORT.centerX, VIEWPORT.centerY, ASSET_KEYS.natureBg).setDepth(0);
      fitCoverSprite(this.bgImage, VIEWPORT.width, VIEWPORT.height, 1.02);
      this.bgFallbackG = null;
    } else {
      this.bgImage = null;
      this.bgFallbackG = this.add.graphics().setDepth(0);
      this.bgFallbackG.fillGradientStyle(0x4ea6dc, 0x4ea6dc, 0x7cb854, 0x62993e, 1);
      this.bgFallbackG.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);
    }
  }

  _buildAmbientMotes() {
    if (this.motes) {
      this.motes.destroy();
      this.motes = null;
    }
    this.motes = this.add
      .particles(0, 0, ASSET_KEYS.mote, {
        x: { min: 20, max: Math.max(60, VIEWPORT.width - 20) },
        y: { min: 80, max: Math.max(160, VIEWPORT.height - 80) },
        speedX: { min: -12, max: 18 },
        speedY: { min: -22, max: -6 },
        scale: { start: 0.2, end: 0.65 },
        alpha: { start: 0, end: 0.48 },
        lifespan: { min: 4200, max: 7600 },
        frequency: 460,
        quantity: 1,
        blendMode: 'ADD',
      })
      .setDepth(1);
  }

  _buildStaticLayers() {
    this.boardBgGroup = this.add.container(0, 0).setDepth(4);
    this.underLayer = this.add.container(0, 0).setDepth(7);
  }

  _drawOakPanel(x, y, width, height, radius, depth = 4, addRivets = true, parentContainer = null) {
    const container = this.add.container(0, 0);
    if (!parentContainer) container.setDepth(depth);

    const shadow = this.add.graphics();
    shadow.fillStyle(0x281608, 0.4);
    shadow.fillRoundedRect(x + 2, y + 10, width, height, radius + 2);
    container.add(shadow);

    const outerEdge = this.add.graphics();
    outerEdge.fillStyle(0x472711, 1);
    outerEdge.fillRoundedRect(x - 3, y - 3, width + 6, height + 6, radius + 3);
    container.add(outerEdge);

    const oakKey = this._getRoundedOakTexture(width, height, radius);
    if (oakKey) {
      const wood = this.add.image(x + width / 2, y + height / 2, oakKey);
      wood.setTint(0xdba56e);
      container.add(wood);
    } else {
      const fallback = this.add.graphics();
      fallback.fillGradientStyle(0xab6f3b, 0xab6f3b, 0x6f411e, 0x6f411e, 1);
      fallback.fillRoundedRect(x, y, width, height, radius);
      container.add(fallback);
    }

    const bevel = this.add.graphics();
    bevel.lineStyle(4, 0xffdfad, 0.45);
    bevel.strokeRoundedRect(x + 3, y + 3, width - 6, height - 6, Math.max(4, radius - 3));
    bevel.lineStyle(3, 0x3b1d0a, 0.52);
    bevel.strokeRoundedRect(x + 1, y + 1, width - 2, height - 2, radius);
    container.add(bevel);

    if (addRivets) {
      const inset = 13;
      const rivets = this.add.graphics();
      [
        [x + inset, y + inset],
        [x + width - inset, y + inset],
        [x + inset, y + height - inset],
        [x + width - inset, y + height - inset],
      ].forEach(([rx, ry]) => {
        rivets.fillStyle(0x3a1e0a, 0.65);
        rivets.fillCircle(rx, ry + 1.5, 5.5);
        rivets.fillStyle(0xd99b2e, 1);
        rivets.fillCircle(rx, ry, 4.8);
        rivets.fillStyle(0xffe799, 0.9);
        rivets.fillCircle(rx - 1.2, ry - 1.3, 1.8);
      });
      container.add(rivets);
    }

    if (parentContainer) parentContainer.add(container);
    return container;
  }

  _getRoundedOakTexture(width, height, radius) {
    if (!this.textures.exists(ASSET_KEYS.oakWood)) return null;
    const key = `oak_panel_${width}x${height}x${radius}`;
    if (this.textures.exists(key)) return key;

    const srcImg = this.textures.get(ASSET_KEYS.oakWood).getSourceImage();
    if (!srcImg) return null;

    const tex = this.textures.createCanvas(key, width, height);
    const ctx = tex.getContext();
    const r = Math.min(radius, width / 2, height / 2);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(width - r, 0);
    ctx.quadraticCurveTo(width, 0, width, r);
    ctx.lineTo(width, height - r);
    ctx.quadraticCurveTo(width, height, width - r, height);
    ctx.lineTo(r, height);
    ctx.quadraticCurveTo(0, height, 0, height - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.clip();

    const tileW = Math.max(64, Math.round((srcImg.width || 1024) * 0.45));
    const tileH = Math.max(64, Math.round((srcImg.height || 1024) * 0.45));
    for (let tx = 0; tx < width; tx += tileW) {
      for (let ty = 0; ty < height; ty += tileH) {
        ctx.drawImage(srcImg, tx, ty, tileW, tileH);
      }
    }
    ctx.restore();
    tex.refresh();
    return key;
  }

  /**
   * Builds a custom-fitted warm wooden frame & checkerboard matching the current level's shape mask!
   */
  _rebuildBoardSurface() {
    if (this.boardBgGroup && Array.isArray(this.boardBgGroup.list) && this.boardBgGroup.list.length > 0) {
      this.tweens.killTweensOf(this.boardBgGroup.list);
    }
    this.boardBgGroup.removeAll(true);
    if (this.portalLayer) {
      if (Array.isArray(this.portalLayer.list) && this.portalLayer.list.length > 0) {
        this.tweens.killTweensOf(this.portalLayer.list);
      }
      this.portalLayer.removeAll(true);
    }
    const { originX, originY, cellSize, rows, cols } = BOARD_CONFIG;

    // 1. Soft oak outer tray behind the active silhouette
    const tray = this.add.graphics();
    const pad = 16;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!this.engine.isActive(r, c)) continue;
        const cx = originX + c * cellSize;
        const cy = originY + r * cellSize;
        tray.fillStyle(0x281608, 0.42);
        tray.fillRoundedRect(cx - pad + 2, cy - pad + 10, cellSize + pad * 2 - 4, cellSize + pad * 2 - 4, 20);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!this.engine.isActive(r, c)) continue;
        const cx = originX + c * cellSize;
        const cy = originY + r * cellSize;
        tray.fillStyle(0x522e14, 1);
        tray.fillRoundedRect(cx - pad, cy - pad, cellSize + pad * 2, cellSize + pad * 2, 18);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!this.engine.isActive(r, c)) continue;
        const cx = originX + c * cellSize;
        const cy = originY + r * cellSize;
        tray.fillStyle(0xa86b36, 1);
        tray.fillRoundedRect(cx - 12, cy - 12, cellSize + 24, cellSize + 24, 14);
      }
    }
    // Dark recessed inner groove rim
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!this.engine.isActive(r, c)) continue;
        const cx = originX + c * cellSize;
        const cy = originY + r * cellSize;
        tray.fillStyle(0x321a0b, 1);
        tray.fillRoundedRect(cx - 5, cy - 5, cellSize + 10, cellSize + 10, 11);
      }
    }
    this.boardBgGroup.add(tray);

    // 2. Warm brown checkerboard tiles ONLY on active mask cells
    const cells = this.add.graphics();
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!this.engine.isActive(r, c)) continue;
        const cx = originX + c * cellSize;
        const cy = originY + r * cellSize;
        const isLight = (r + c) % 2 === 0;
        cells.fillStyle(isLight ? 0x704628 : 0x5c371e, 1);
        cells.fillRoundedRect(cx + 1.5, cy + 1.5, cellSize - 3, cellSize - 3, 9);
        cells.fillStyle(0xffdcb0, isLight ? 0.08 : 0.045);
        cells.fillRoundedRect(cx + 3, cy + 3, cellSize - 6, cellSize * 0.24, 6);
        cells.lineStyle(1, 0x2e1709, 0.28);
        cells.strokeRoundedRect(cx + 1.5, cy + 1.5, cellSize - 3, cellSize - 3, 9);
      }
    }
    this.boardBgGroup.add(cells);

    // 3. Golden downward exit arrows under crown columns
    this.engine.crownCols.forEach((col) => {
      const bottom = this.engine.bottomActiveRow(col);
      if (bottom === -1) return;
      const pos = this._cellCenter(bottom, col);
      const arrow = this.add
        .image(pos.x, pos.y + cellSize / 2 + 12, ASSET_KEYS.exitArrow)
        .setDisplaySize(30, 26);
      this.boardBgGroup.add(arrow);
      this.tweens.add({
        targets: arrow,
        y: arrow.y + 5,
        duration: 580,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // 4. Upward drift chevrons when Reversed Gravity is active
    if (this.level && this.level.reverseGravity) {
      const revArrows = this.add.graphics();
      for (let c = 0; c < cols; c += 1) {
        let topRow = -1;
        for (let r = 0; r < rows; r += 1) {
          if (this.engine.isActive(r, c)) {
            topRow = r;
            break;
          }
        }
        if (topRow === -1) continue;
        const pos = this._cellCenter(topRow, c);
        const ay = pos.y - cellSize / 2 - 12;
        revArrows.fillStyle(0x8ae8ff, 0.92);
        revArrows.fillTriangle(pos.x, ay - 7, pos.x - 8, ay + 5, pos.x + 8, ay + 5);
      }
      this.boardBgGroup.add(revArrows);
      this.tweens.add({
        targets: revArrows,
        y: -5,
        alpha: { from: 0.95, to: 0.45 },
        duration: 620,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 5. Glowing split-board portals (blue exit under upper board, red entry above lower board)
    this._drawSplitPortals();
  }

  _getPortalCoords(row, col, isUpperSide) {
    const { originX, originY, cellSize } = BOARD_CONFIG;
    const x = originX + col * cellSize + cellSize / 2;
    const y = isUpperSide
      ? originY + (row + 1) * cellSize + 5
      : originY + row * cellSize - 5;
    return { x, y };
  }

  _drawSplitPortals() {
    if (!this.engine || !this.engine.hasPortals() || !this.portalLayer) return;
    const portals = this.engine.getPortals();
    const isRev = Boolean(this.engine.reverseGravity);
    const pw = 62;
    const ph = 14;

    const connectorG = this.add.graphics();
    this.boardBgGroup.add(connectorG);

    portals.forEach((p, idx) => {
      const upperPos = this._getPortalCoords(p.exitRow, p.col, true);
      const lowerPos = this._getPortalCoords(p.entryRow, p.col, false);
      const span = Math.max(12, lowerPos.y - upperPos.y);

      // Subtle vertical energy conduit bridging the gap from blue (upper) to red (lower)
      const segs = Math.max(4, Math.min(12, Math.round(span / 18)));
      for (let s = 0; s < segs; s += 1) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const y0 = upperPos.y + span * t0;
        const y1 = upperPos.y + span * t1;
        const mid = (t0 + t1) / 2;
        const colHex = Phaser.Display.Color.Interpolate.ColorWithColor(
          Phaser.Display.Color.ValueToColor(0x28b6ff),
          Phaser.Display.Color.ValueToColor(0xff3b63),
          100,
          Math.round(mid * 100)
        );
        const blended = Phaser.Display.Color.GetColor(colHex.r, colHex.g, colHex.b);
        connectorG.fillStyle(blended, 0.14);
        connectorG.fillRect(upperPos.x - 20, y0, 40, y1 - y0 + 0.8);
        connectorG.fillStyle(blended, 0.24);
        connectorG.fillRect(upperPos.x - 3, y0, 6, y1 - y0 + 0.8);
      }

      // Soft pulsing directional chevron drifting through the gap
      const dirSign = isRev ? -1 : 1;
      const chevStart = isRev ? lowerPos.y - 16 : upperPos.y + 16;
      const chevEnd = isRev ? upperPos.y + 16 : lowerPos.y - 16;
      if (span >= 34) {
        const chev = this.add.graphics();
        chev.fillStyle(0xffffff, 0.72);
        chev.fillTriangle(0, 6 * dirSign, -7, -3 * dirSign, 7, -3 * dirSign);
        chev.setPosition(upperPos.x, chevStart);
        this.boardBgGroup.add(chev);
        this.tweens.add({
          targets: chev,
          y: chevEnd,
          alpha: { from: 0.15, to: 0.75 },
          duration: Math.max(760, Math.min(1350, span * 7)),
          delay: (idx % 4) * 140,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      // Helper to render one glowing oval portal slit on the board edge
      const makePortal = (pos, outerCol, midCol, coreCol, phaseOffset) => {
        const c = this.add.container(pos.x, pos.y);

        // Wide ambient aura
        const aura = this.add.graphics();
        aura.fillStyle(outerCol, 0.24);
        aura.fillEllipse(0, 0, pw + 18, ph + 18);
        aura.fillStyle(outerCol, 0.36);
        aura.fillEllipse(0, 0, pw + 8, ph + 9);
        c.add(aura);

        // Solid dark rim + bright glowing bevel ring
        const ring = this.add.graphics();
        ring.fillStyle(0x140d1f, 0.92);
        ring.fillEllipse(0, 0, pw + 2, ph + 2);
        ring.fillStyle(outerCol, 0.85);
        ring.fillEllipse(0, 0, pw - 2, ph - 2);
        ring.fillStyle(midCol, 0.95);
        ring.fillEllipse(0, 0, pw - 12, ph - 6);
        ring.fillStyle(coreCol, 0.98);
        ring.fillEllipse(0, 0, pw - 26, Math.max(3, ph - 10));
        ring.lineStyle(2, coreCol, 0.9);
        ring.strokeEllipse(0, 0, pw, ph);
        c.add(ring);

        this.portalLayer.add(c);

        this.tweens.add({
          targets: aura,
          alpha: { from: 0.65, to: 1.0 },
          scaleX: { from: 0.94, to: 1.08 },
          scaleY: { from: 0.92, to: 1.14 },
          duration: 920,
          delay: phaseOffset,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      };

      // Blue portal under the bottom row of the upper board
      makePortal(upperPos, 0x169eff, 0x72e4ff, 0xf0fcff, (idx % 4) * 110);
      // Red portal above the top row of the lower board
      makePortal(lowerPos, 0xff2855, 0xff849e, 0xfff0f4, (idx % 4) * 110 + 180);
    });
  }

  _spawnPortalFlash(row, col, isUpperSide) {
    const pos = this._getPortalCoords(row, col, isUpperSide);
    const tint = isUpperSide ? 0x5cd8ff : 0xff5478;
    const flash = this.add.ellipse(pos.x, pos.y, 44, 12, tint, 0.9);
    if (this.fxContainer) this.fxContainer.add(flash);
    this.tweens.add({
      targets: flash,
      scaleX: 1.48,
      scaleY: 1.85,
      alpha: 0,
      duration: 185,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (flash.scene) flash.destroy();
      },
    });
  }

  /* =========================================================
   * HUD (Moves, Goals, Score + 3-Star Progress Bar, Map/Restart/Mute)
   * ======================================================= */

  _buildHud() {
    this.topHudGroup = this.add.container(VIEWPORT.centerX - 360, 0).setDepth(10);

    // Top bar: Title + subtitle stacked cleanly left, Lives pill center-right, circular buttons right
    this.levelTitleText = this.add
      .text(28, 46, t('common.level', { n: this.level.id }), {
        fontFamily: FONTS.display,
        fontSize: '32px',
        fontStyle: '700',
        color: '#fff8e7',
        stroke: '#4e2b10',
        strokeThickness: 6,
      })
      .setOrigin(0, 0.5);
    this.levelTitleText.setShadow(0, 4, 'rgba(42,22,8,0.42)', 6, true, true);
    fitText(this.levelTitleText, 240, 18);
    this.topHudGroup.add(this.levelTitleText);

    this.chapterSubtitle = this.add
      .text(28, 78, '', {
        fontFamily: FONTS.ui,
        fontSize: '15px',
        fontStyle: '700',
        color: '#fff4cf',
        stroke: '#4e2b10',
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5);
    this.topHudGroup.add(this.chapterSubtitle);

    this.livesPill = createLivesPill(this, 370, 54, {
      width: 132,
      height: 44,
      depth: 11,
    });
    this.topHudGroup.add(this.livesPill);

    this.topHudGroup.add(
      this._createIconButton(478, 54, 'map', () => {
        if (this.state === STATE.BONUS) return;
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        if (this.state !== STATE.WIN && this.state !== STATE.LOSE && this.hasSwappedOnce) {
          this._consumeLifeIfNeeded();
        }
        this.scene.start(this.returnScene || 'MapScene');
      })
    );

    this.topHudGroup.add(
      this._createIconButton(540, 54, 'restart', () => {
        this._handleRestartRequest();
      })
    );

    this.musicBtn = this._createIconButton(602, 54, 'music', () => {
      this.soundMgr.toggleMusic();
      this._refreshMuteIcon();
    });
    this.topHudGroup.add(this.musicBtn);

    this.muteBtn = this._createIconButton(664, 54, 'mute', () => {
      this.soundMgr.toggleMute();
      this._refreshMuteIcon();
    });
    this.topHudGroup.add(this.muteBtn);
    this._refreshMuteIcon();

    // Carved Oak Score & Goal Plaque
    const px = 28;
    const py = 98;
    const pw = 664;
    const ph = 158;
    this._drawOakPanel(px, py, pw, ph, 22, 10, true, this.topHudGroup);

    // Moves dial (left)
    const dialX = px + 22;
    const dialY = py + 18;
    const dialW = 132;
    const dialH = ph - 36;
    const movesWell = this.add.graphics();
    movesWell.fillStyle(0x47260e, 1);
    movesWell.fillRoundedRect(dialX, dialY, dialW, dialH, 16);
    movesWell.fillStyle(0xf9edd3, 1);
    movesWell.fillRoundedRect(dialX + 4, dialY + 4, dialW - 8, dialH - 8, 13);
    movesWell.lineStyle(2, 0xd8b683, 0.9);
    movesWell.strokeRoundedRect(dialX + 6, dialY + 6, dialW - 12, dialH - 12, 11);
    this.topHudGroup.add(movesWell);

    this.movesAlertRing = this.add.graphics().setAlpha(0);
    this.movesAlertRing.lineStyle(5, 0xff4d3b, 0.95);
    this.movesAlertRing.strokeRoundedRect(dialX - 2, dialY - 2, dialW + 4, dialH + 4, 18);
    this.movesAlertRing.lineStyle(2, 0xffd27a, 0.92);
    this.movesAlertRing.strokeRoundedRect(dialX + 2, dialY + 2, dialW - 4, dialH - 4, 15);
    this.topHudGroup.add(this.movesAlertRing);

    this.movesDialLabel = this.add
      .text(dialX + dialW / 2, dialY + 26, t('common.moves'), {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#7a4b22',
      })
      .setOrigin(0.5);
    fitText(this.movesDialLabel, dialW - 14, 10);
    this.topHudGroup.add(this.movesDialLabel);

    this.movesText = this.add
      .text(dialX + dialW / 2, dialY + 76, String(this.movesLeft), {
        fontFamily: FONTS.ui,
        fontSize: '52px',
        fontStyle: '800',
        color: '#3f220d',
      })
      .setOrigin(0.5);
    this.topHudGroup.add(this.movesText);

    // Goals strip (top-right inside plaque)
    this.goalContainer = this.add.container(dialX + dialW + 22, py + 44);
    this.topHudGroup.add(this.goalContainer);

    // Score & compact 3-star progress bar (bottom-right inside plaque)
    const sx = dialX + dialW + 22;
    const sw = px + pw - 24 - sx;

    const scoreLbl = this.add
      .text(sx, py + 94, t('common.score'), {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#ffdfaa',
        stroke: '#3a1d0a',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);
    fitText(scoreLbl, 66, 10);
    this.topHudGroup.add(scoreLbl);

    this.scoreText = this.add
      .text(sx + 68, py + 94, '0', {
        fontFamily: FONTS.ui,
        fontSize: '30px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#3a1d0a',
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5);
    this.topHudGroup.add(this.scoreText);

    const barX = sx;
    const barY = py + 118;
    const barW = sw - 12;
    const barH = 20;

    const track = this.add.graphics();
    track.fillStyle(0x3a1e0a, 1);
    track.fillRoundedRect(barX, barY, barW, barH, 10);
    track.lineStyle(2, 0x8d592d, 0.7);
    track.strokeRoundedRect(barX, barY, barW, barH, 10);
    this.topHudGroup.add(track);

    this.progressBarMetrics = { x: barX + 3, y: barY + 3, w: barW - 6, h: barH - 6 };
    this.progressBarFill = this.add.graphics();
    this.topHudGroup.add(this.progressBarFill);

    // 3 star markers along the progress bar matching starThresholds[0..2]
    this.starTicks = [];
    for (let i = 0; i < 3; i += 1) {
      const tick = this.add.image(barX + barW, barY + barH / 2, ASSET_KEYS.star).setDisplaySize(28, 28);
      this.topHudGroup.add(tick);
      this.starTicks.push(tick);
    }
  }

  _rebuildGoalHud() {
    this.goalContainer.removeAll(true);
    this.goalWidgets = [];

    const goals = this.level.goals || [];
    const slotW = goals.length === 1 ? 260 : goals.length === 2 ? 215 : 148;

    goals.forEach((goal, idx) => {
      const gx = idx * slotW;
      const box = this.add.container(gx, 0);

      const bg = this.add.graphics();
      bg.fillStyle(0x47260e, 0.65);
      bg.fillRoundedRect(0, -28, slotW - 12, 56, 13);
      bg.lineStyle(2, 0xd8a862, 0.55);
      bg.strokeRoundedRect(0, -28, slotW - 12, 56, 13);
      box.add(bg);

      let iconKey = ASSET_KEYS.star;
      let labelHint = '';
      if (goal.type === 'collect') {
        iconKey = (JEWEL_TYPES[goal.jewelType] || JEWEL_TYPES[0]).textureKey;
      } else if (goal.type === 'ice') {
        iconKey = ASSET_KEYS.ice2;
      } else if (goal.type === 'chest') {
        iconKey = ASSET_KEYS.chest2;
      } else if (goal.type === 'crown') {
        iconKey = ASSET_KEYS.crown;
      } else if (goal.type === 'lock') {
        iconKey = ASSET_KEYS.lock;
      } else if (goal.type === 'moss') {
        iconKey = ASSET_KEYS.moss;
      } else if (goal.type === 'score') {
        iconKey = ASSET_KEYS.star;
        labelHint = t('common.goalPrefix');
      }

      const icon = this.add.image(30, 0, iconKey).setDisplaySize(38, 38);
      box.add(icon);

      const text = this.add
        .text(58, 0, `${labelHint}${goal.target}`, {
          fontFamily: FONTS.ui,
          fontSize: goals.length === 3 ? '21px' : '25px',
          fontStyle: '800',
          color: '#fff9e6',
          stroke: '#3a1d0a',
          strokeThickness: 4,
        })
        .setOrigin(0, 0.5);
      fitText(text, Math.max(48, slotW - 72), 13);
      box.add(text);

      this.goalContainer.add(box);
      this.goalWidgets.push({ goal, text, icon, bg, done: false });
    });

    this._refreshGoalHud();
  }

  _getGoalRemaining(goal) {
    if (goal.type === 'score') return Math.max(0, goal.target - this.score);
    if (goal.type === 'collect') return Math.max(0, goal.target - (this.collectedByType[goal.jewelType] || 0));
    if (goal.type === 'ice') return Math.max(0, goal.target - this.clearedIce);
    if (goal.type === 'chest') return Math.max(0, goal.target - this.openedChests);
    if (goal.type === 'crown') return Math.max(0, goal.target - this.droppedCrowns);
    if (goal.type === 'lock') return Math.max(0, goal.target - this.brokenLocks);
    if (goal.type === 'moss') return this.engine ? this.engine.countRemainingMoss() : goal.target;
    return 0;
  }

  _areAllGoalsMet() {
    return (this.level.goals || []).every((g) => this._getGoalRemaining(g) <= 0);
  }

  _refreshGoalHud() {
    this.goalWidgets.forEach((w) => {
      const rem = this._getGoalRemaining(w.goal);
      if (rem <= 0) {
        w.text.setText('✓').setColor('#7dff9c');
        if (!w.done) {
          w.done = true;
          this.tweens.add({ targets: w.icon, scale: { from: w.icon.scaleX * 1.35, to: w.icon.scaleX }, duration: 240, ease: 'Back.easeOut' });
        }
      } else {
        const prefix = w.goal.type === 'score' ? '' : '';
        w.text.setText(`${prefix}${formatNumber(rem)}`).setColor('#fff9e6');
      }
    });
  }

  _createIconButton(x, y, kind, onClick) {
    const c = this.add.container(x, y).setDepth(14);
    const bg = this.add.graphics();
    bg.fillStyle(0x3b1e0a, 0.55);
    bg.fillCircle(0, 3, 24);
    bg.fillStyle(0x8e5628, 1);
    bg.fillCircle(0, 0, 24);
    bg.lineStyle(2.5, 0xffdfad, 0.7);
    bg.strokeCircle(0, 0, 23);
    c.add(bg);

    const icon = this.add.graphics();
    c.add(icon);
    c.iconGraphic = icon;

    if (kind === 'restart') {
      icon.lineStyle(3.5, 0xfff6e0, 1);
      icon.beginPath();
      icon.arc(0, 0, 10, -Math.PI * 0.85, Math.PI * 0.85, false);
      icon.strokePath();
      icon.fillStyle(0xfff6e0, 1);
      icon.fillTriangle(-9, -6, -15, -1, -4, 0);
    } else if (kind === 'map') {
      icon.lineStyle(3.5, 0xfff6e0, 1);
      icon.lineBetween(-9, 0, 9, 0);
      icon.lineBetween(-9, 0, -2, -7);
      icon.lineBetween(-9, 0, -2, 7);
    }

    const hit = this.add.circle(0, 0, 28, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: 0.9, duration: 75, yoyo: true });
    });
    hit.on('pointerup', onClick);
    c.add(hit);
    return c;
  }

  _refreshMuteIcon() {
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

  _updateProgressBar() {
    if (!this.progressBarFill || !this.progressBarMetrics) return;
    const { x, y, w, h } = this.progressBarMetrics;
    const maxScore = this.level.starThresholds[2] || this.level.targetScore;
    const ratio = Phaser.Math.Clamp(this.displayScore / maxScore, 0, 1);
    const fillW = Math.round(w * ratio);

    this.progressBarFill.clear();
    if (fillW > 2) {
      this.progressBarFill.fillGradientStyle(0xffe778, 0xffe778, 0xe89000, 0xe89000, 1);
      this.progressBarFill.fillRoundedRect(x, y, fillW, h, Math.min(h / 2, fillW / 2));
      this.progressBarFill.fillStyle(0xffffff, 0.42);
      this.progressBarFill.fillRoundedRect(x + 2, y + 2, Math.max(2, fillW - 4), h * 0.36, 4);
    }

    this.starTicks.forEach((tick, i) => {
      const threshold = this.level.starThresholds[i];
      const frac = Phaser.Math.Clamp(threshold / maxScore, 0.12, 1);
      tick.setPosition(x + w * frac, y + h / 2);
      if (this.displayScore >= threshold) {
        tick.clearTint();
      } else {
        tick.setTint(0x9a7d56);
      }
    });
  }

  _buildBoardContainers() {
    this.boardContainer = this.add.container(0, 0).setDepth(8);
    this.portalLayer = this.add.container(0, 0).setDepth(8.5);
    this.overLayer = this.add.container(0, 0).setDepth(9);

    this.selectionRing = this.add.graphics().setDepth(7.5).setVisible(false);
    this.selectionRing.lineStyle(4.5, 0xfff3a1, 0.95);
    this.selectionRing.fillStyle(0xffe066, 0.22);
    this.selectionRing.fillRoundedRect(-36, -36, 72, 72, 16);
    this.selectionRing.strokeRoundedRect(-36, -36, 72, 72, 16);

    this.boardDimmer = this.add
      .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x090b22, 1)
      .setAlpha(0)
      .setDepth(19);
    this.fxContainer = this.add.container(0, 0).setDepth(20);
    this.screenFlash = this.add
      .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0xfff9db, 0)
      .setDepth(22);
  }

  _applyBoardClipToSprite(sprite) {
    if (!sprite || !sprite.scene || !sprite.frame) return;
    const texW = sprite.frame.realWidth || sprite.width || 256;
    const texH = sprite.frame.realHeight || sprite.height || 256;
    const sy = Math.abs(sprite.scaleY) || 1;
    const topWorld = sprite.y - texH * sy * sprite.originY;
    const bottomWorld = sprite.y + texH * sy * (1 - sprite.originY);
    const boardTop = BOARD_CONFIG.originY - 4;
    const boardBottom = BOARD_CONFIG.originY + BOARD_CONFIG.innerSize + 4;

    if (topWorld >= boardTop && bottomWorld <= boardBottom) {
      sprite.setVisible(true);
      sprite.setCrop();
      return;
    }
    if (bottomWorld <= boardTop || topWorld >= boardBottom) {
      sprite.setVisible(false);
      return;
    }

    const cropTop = Math.max(0, (boardTop - topWorld) / sy);
    const cropBottom = Math.max(0, (bottomWorld - boardBottom) / sy);
    const cropH = Math.max(0, texH - cropTop - cropBottom);
    if (cropH <= 0.5) {
      sprite.setVisible(false);
      return;
    }

    sprite.setVisible(true);
    sprite.setCrop(0, cropTop, texW, cropH);
  }

  _buildBoosterBar() {
    const barW = 540;
    const barH = 104;
    this.boosterBar = this.add.container(VIEWPORT.centerX, BOARD_CONFIG.boosterBarY).setDepth(14);

    // Compact wooden tray backing for free earned boosters
    const tray = this.add.graphics();
    tray.fillStyle(0x281608, 0.42);
    tray.fillRoundedRect(-barW / 2, -barH / 2 + 6, barW, barH, 24);
    tray.fillStyle(0x6e3f1c, 0.94);
    tray.fillRoundedRect(-barW / 2, -barH / 2, barW, barH, 24);
    tray.lineStyle(3, 0xffdfad, 0.62);
    tray.strokeRoundedRect(-barW / 2 + 2, -barH / 2 + 2, barW - 4, barH - 4, 22);
    this.boosterBar.add(tray);

    const defs = [
      { key: BOOSTER_TYPES.HAMMER, label: getBoosterLabel('hammer'), iconKey: ASSET_KEYS.boosterHammer, x: -162 },
      { key: BOOSTER_TYPES.SHUFFLE, label: getBoosterLabel('shuffle'), iconKey: ASSET_KEYS.boosterShuffle, x: 0 },
      { key: BOOSTER_TYPES.FREE_SWAP, label: getBoosterLabel('freeSwap'), iconKey: ASSET_KEYS.boosterSwap, x: 162 },
    ];

    this.boosterWidgets = {};
    defs.forEach((def) => {
      const btn = this.add.container(def.x, 0);

      const glow = this.add.graphics();
      glow.fillStyle(0xffe066, 0.34);
      glow.fillRoundedRect(-68, -44, 136, 88, 18);
      glow.lineStyle(4, 0xfff599, 1);
      glow.strokeRoundedRect(-68, -44, 136, 88, 18);
      glow.setVisible(false);
      btn.add(glow);

      const bg = this.add.graphics();
      bg.fillStyle(0x3a1d0a, 0.6);
      bg.fillRoundedRect(-62, -38, 124, 78, 16);
      bg.fillStyle(0xa86b36, 1);
      bg.fillRoundedRect(-62, -40, 124, 76, 16);
      bg.fillStyle(0xffffff, 0.16);
      bg.fillRoundedRect(-54, -36, 108, 22, 9);
      bg.lineStyle(2, 0xffdfad, 0.62);
      bg.strokeRoundedRect(-60, -38, 120, 72, 15);
      btn.add(bg);

      const icon = this.add.image(-20, -4, def.iconKey).setDisplaySize(50, 50);
      btn.add(icon);

      const label = this.add
        .text(0, 27, def.label, {
          fontFamily: FONTS.ui,
          fontSize: '13px',
          fontStyle: '800',
          color: '#fff6de',
          stroke: '#3a1d0a',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      fitText(label, 118, 10);
      btn.add(label);

      const badge = this.add.graphics();
      badge.fillStyle(0x2d6b38, 1);
      badge.fillCircle(30, -14, 18);
      badge.lineStyle(2.5, 0xfff3c4, 0.9);
      badge.strokeCircle(30, -14, 18);
      btn.add(badge);

      const countText = this.add
        .text(30, -14, '0', {
          fontFamily: FONTS.ui,
          fontSize: '19px',
          fontStyle: '800',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      btn.add(countText);

      const hit = this.add.rectangle(0, 0, 130, 84, 0x000000, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.92, duration: 65, yoyo: true }));
      hit.on('pointerup', () => this._onBoosterClicked(def.key));
      btn.add(hit);

      this.boosterBar.add(btn);
      this.boosterWidgets[def.key] = { btn, glow, icon, countText, badge };
    });

    this._refreshBoosterHud();
  }

  _refreshBoosterHud() {
    Object.entries(this.boosterWidgets).forEach(([key, w]) => {
      const count = progressStore.getBoosterCount(key);
      w.countText.setText(String(count));
      const isArmed = this.activeBooster === key;
      w.glow.setVisible(isArmed);
      w.icon.setAlpha(count > 0 || isArmed ? 1 : 0.45);
      w.badge.clear();
      w.badge.fillStyle(count > 0 ? 0x1e8f44 : 0x5c4635, 1);
      w.badge.fillCircle(30, -14, 18);
      w.badge.lineStyle(2.5, isArmed ? 0xfff066 : 0xfff3c4, 0.95);
      w.badge.strokeCircle(30, -14, 18);
    });
  }

  _onBoosterClicked(key) {
    if (!this._canAcceptPlayerInput()) return;
    this.soundMgr.unlock();
    this._clearHandGuide();

    if (!progressStore.hasSeenTutorial(key) && TUTORIAL_DEFINITIONS[key]) {
      this.state = STATE.PRE_LEVEL;
      this.preLevelModal = showNewMechanicModal(this, TUTORIAL_DEFINITIONS[key], () => {
        this.preLevelModal = null;
        this.state = STATE.IDLE;
      });
      return;
    }

    if (key === BOOSTER_TYPES.SHUFFLE) {

      if (this.activeOps > 0) return;
      if (progressStore.getBoosterCount(key) <= 0) {
        this.soundMgr.playInvalid();
        this._shakeBooster(key);
        return;
      }
      this.activeBooster = null;
      this._refreshBoosterHud();
      progressStore.consumeBooster(key);
      this._refreshBoosterHud();
      this._performShuffle();
      return;
    }

    if (this.activeBooster === key) {
      this.activeBooster = null;
      this.soundMgr.playSelect();
      this._refreshBoosterHud();
      if (this.swipeHintText) this.swipeHintText.setVisible(false);
      return;
    }

    if (progressStore.getBoosterCount(key) <= 0) {
      this.soundMgr.playInvalid();
      this._shakeBooster(key);
      return;
    }

    this.activeBooster = key;
    this.soundMgr.playSelect();
    this._clearSelection();
    this._refreshBoosterHud();
    if (this.swipeHintText) {
      const msg =
        key === BOOSTER_TYPES.HAMMER
          ? t('game.hintHammer')
          : t('game.hintFreeSwap');
      this.swipeHintText.setFontSize('20px').setText(msg).setAlpha(1).setVisible(true);
      fitText(this.swipeHintText, VIEWPORT.width - 48, 13);
    }
  }

  _shakeBooster(key) {
    const w = this.boosterWidgets[key];
    if (!w) return;
    this.tweens.add({ targets: w.btn, x: w.btn.x + 6, duration: 42, yoyo: true, repeat: 2 });
  }

  _buildSwipeHint() {
    this.swipeHintText = this.add
      .text(VIEWPORT.centerX, BOARD_CONFIG.swipeHintY, '', {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '700',
        color: '#fff8e7',
        stroke: '#2e4a1c',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Big dramatic combo & bomb callout across center of the board
    const boardMidY = BOARD_CONFIG.originY + BOARD_CONFIG.innerSize / 2 - 20;
    this.toastText = this.add
      .text(VIEWPORT.centerX, boardMidY, '', {
        fontFamily: FONTS.display,
        fontSize: '50px',
        fontStyle: '700',
        color: '#fff7c2',
        stroke: '#3f1e08',
        strokeThickness: 9,
      })
      .setOrigin(0.5)
      .setDepth(26)
      .setAlpha(0);
    this.toastText.setShadow(0, 5, 'rgba(28, 12, 4, 0.55)', 10, true, true);
  }

  _layout() {
    const w = Math.max(VIEWPORT.width, this.scale?.width || 0);
    const h = Math.max(VIEWPORT.height, this.scale?.height || 0);
    const cx = Math.round(w / 2);
    const cy = Math.round(h / 2);

    if (this.bgImage) {
      fitCoverSprite(this.bgImage, w, h, 1.02);
    } else if (this.bgFallbackG) {
      this.bgFallbackG.clear();
      this.bgFallbackG.fillGradientStyle(0x4ea6dc, 0x4ea6dc, 0x7cb854, 0x62993e, 1);
      this.bgFallbackG.fillRect(0, 0, w, h);
    }

    this._buildAmbientMotes();

    if (this.boardDimmer) {
      this.boardDimmer.setPosition(cx, cy);
      this.boardDimmer.setSize(w, h);
    }
    if (this.screenFlash) {
      this.screenFlash.setPosition(cx, cy);
      this.screenFlash.setSize(w, h);
    }

    if (this.topHudGroup) {
      this.topHudGroup.setPosition(cx - 360, VIEWPORT.safeTop);
    }

    if (this.boosterBar) {
      this.boosterBar.setPosition(cx, BOARD_CONFIG.boosterBarY);
    }
    if (this.swipeHintText) {
      this.swipeHintText.setPosition(cx, BOARD_CONFIG.swipeHintY);
    }

    if (
      this._boardOrigin &&
      (BOARD_CONFIG.originX !== this._boardOrigin.x || BOARD_CONFIG.originY !== this._boardOrigin.y)
    ) {
      const busy = this.activeOps > 0 || (this.colBusy && this.colBusy.some((v) => v > 0));
      if (busy) {
        this._pendingBoardRelayout = true;
      } else {
        this._relayoutBoard();
      }
    }
  }

  _relayoutBoard() {
    if (!this._boardOrigin) return;
    const dx = BOARD_CONFIG.originX - this._boardOrigin.x;
    const dy = BOARD_CONFIG.originY - this._boardOrigin.y;
    if (dx === 0 && dy === 0) return;

    this._boardOrigin = { x: BOARD_CONFIG.originX, y: BOARD_CONFIG.originY };
    this._pendingBoardRelayout = false;
    this._stopHint();

    if (this.engine && this.boardBgGroup) {
      this._rebuildBoardSurface();
    }

    [this.underLayer, this.boardContainer, this.overLayer, this.fxContainer].forEach((layer) => {
      if (!layer || !Array.isArray(layer.list)) return;
      for (let i = 0; i < layer.list.length; i += 1) {
        const child = layer.list[i];
        child.x += dx;
        child.y += dy;
      }
    });

    if (this.selectionRing) {
      this.selectionRing.x += dx;
      this.selectionRing.y += dy;
    }
    if (this.toastText) {
      this.toastText.x = VIEWPORT.centerX;
      this.toastText.y += dy;
    }
    if (this.handSwipeGuide) {
      this._showFirstMoveHandGuide();
    }
    if (this.state === STATE.IDLE) {
      this._scheduleHint();
    }
  }

  /* =========================================================
   * Cell <-> Pixel Helpers
   * ======================================================= */

  _cellCenter(row, col) {
    return {
      x: BOARD_CONFIG.originX + col * BOARD_CONFIG.cellSize + BOARD_CONFIG.cellSize / 2,
      y: BOARD_CONFIG.originY + row * BOARD_CONFIG.cellSize + BOARD_CONFIG.cellSize / 2,
    };
  }

  _pointerToCell(px, py) {
    const col = Math.floor((px - BOARD_CONFIG.originX) / BOARD_CONFIG.cellSize);
    const row = Math.floor((py - BOARD_CONFIG.originY) / BOARD_CONFIG.cellSize);
    if (this.engine && this.engine.isActive(row, col)) {
      return { row, col };
    }
    return null;
  }

  /* =========================================================
   * Level Lifecycle & Reset
   * ======================================================= */

  resetLevel() {
    this.runId += 1;
    this._clearModal();
    this._clearHandGuide();
    this._stopHint();
    this.time.removeAllEvents();
    this.specialFxMap.clear();
    [this.underLayer, this.boardContainer, this.overLayer, this.fxContainer].forEach((layer) => {
      if (!layer) return;
      if (Array.isArray(layer.list) && layer.list.length > 0) {
        this.tweens.killTweensOf(layer.list);
      }
      layer.removeAll(true);
    });
    this._initVfxPools();

    this.level = this.isDaily
      ? buildDailyChallengeConfig(this.dailyDateKey)
      : getLevelConfig(this.levelIndex);
    this.engine = new MatchEngine(this.level.rows, this.level.cols, this.level.jewelCount);
    this.engine.generateBoard(this.level);

    this.score = 0;
    this.displayScore = 0;
    this.movesLeft = this.level.moves;
    this.timeLeft = this.level.isTimed ? this.level.timeLimitSec : 0;
    this.dailyTimerEvent = null;
    this.lastDailyResult = null;
    this.selected = null;
    this.dragStartCell = null;
    this.dragStartPointer = null;
    this.hasSwappedOnce = false;
    this.lifeChargedThisRun = false;
    this.state = STATE.PRE_LEVEL;

    this.collectedByType = {};
    this.clearedIce = 0;
    this.openedChests = 0;
    this.droppedCrowns = 0;
    this.brokenLocks = 0;
    this.mossClearedThisTurn = false;
    this.colBusy = Array(this.level.cols).fill(0);
    this.swapLockedCells.clear();
    this.activeOps = 0;
    this.lastMoveBonus = 0;
    this.lastUnusedMoves = 0;
    this.activeBooster = null;
    if (this.boosterBar) this._refreshBoosterHud();
    this._refreshLivesHud();

    const chapterNum = this.level.chapterNum || Math.floor((this.level.id - 1) / 10) + 1;
    const twistId = this.level.twistId || (this.level.twist && this.level.twist.id);

    if (this.levelTitleText) {
      this.levelTitleText.setText(this.isDaily ? t('daily.title') : t('common.level', { n: this.level.id }));
      this.levelTitleText.setFontSize(this.isDaily ? '28px' : '32px');
      fitText(this.levelTitleText, 260, 18);
    }
    if (this.movesDialLabel) {
      this.movesDialLabel.setFontSize('14px');
      this.movesDialLabel.setText(this.level.isTimed ? t('common.time') : t('common.moves'));
      fitText(this.movesDialLabel, 118, 10);
    }
    if (this.chapterSubtitle) {
      const tag = this.isDaily
        ? (twistId ? t(`daily.twists.${twistId}.shortTag`) : this.level.mechanicBadge)
        : this.level.isBreather
          ? t('game.breather')
          : this.level.isMilestone
            ? t('game.milestone')
            : this.level.mechanicBadge
              ? (getChapterBadge(chapterNum) || this.level.mechanicBadge)
              : (getChapterTitle(chapterNum) || this.level.chapterTitle);
      this.chapterSubtitle.setFontSize('15px');
      this.chapterSubtitle.setText(tag);
      fitText(this.chapterSubtitle, 260, 11);
    }

    if (this.scoreText) this.scoreText.setText('0');
    this._refreshMovesHud(false);
    this._rebuildBoardSurface();
    this._rebuildGoalHud();
    this._updateProgressBar();
    if (this.selectionRing) this.selectionRing.setVisible(false);

    if (this.swipeHintText) {
      const hintLine = this.isDaily
        ? (twistId ? t(`daily.twists.${twistId}.luluTip`) : this.level.twist.luluTip)
        : this.level.mechanicBadge
          ? t('game.hintNew', { badge: getChapterBadge(chapterNum) || this.level.mechanicBadge })
          : this.level.isBreather
            ? t('game.hintBreather')
            : t('game.hintDefault');
      this.swipeHintText.setFontSize('20px').setText(hintLine).setAlpha(0.95).setVisible(true);
      fitText(this.swipeHintText, VIEWPORT.width - 48, 13);
    }

    this.sprites = Array.from({ length: this.level.rows }, () => Array(this.level.cols).fill(null));
    this.iceSprites = Array.from({ length: this.level.rows }, () => Array(this.level.cols).fill(null));
    this.lockSprites = Array.from({ length: this.level.rows }, () => Array(this.level.cols).fill(null));
    this.mossSprites = Array.from({ length: this.level.rows }, () => Array(this.level.cols).fill(null));

    // Create under-tile ice, over-tile moss & locks, and active jewel/item sprites
    for (let r = 0; r < this.level.rows; r += 1) {
      for (let c = 0; c < this.level.cols; c += 1) {
        if (!this.engine.isActive(r, c)) continue;
        const target = this._cellCenter(r, c);

        if (this.engine.ice[r][c] > 0) {
          const iceImg = this.add
            .image(target.x, target.y, this.engine.ice[r][c] >= 2 ? ASSET_KEYS.ice2 : ASSET_KEYS.ice1)
            .setDisplaySize(74, 74);
          this.underLayer.add(iceImg);
          this.iceSprites[r][c] = iceImg;
        }

        if (this.engine.moss[r][c] > 0) {
          const mossImg = this.add.image(target.x, target.y, ASSET_KEYS.moss).setDisplaySize(74, 74).setAlpha(0.76);
          this.underLayer.add(mossImg);
          this.mossSprites[r][c] = mossImg;
        }

        const val = this.engine.grid[r][c];
        const sprite = this._createCellSprite(val, r, c, target.x, target.y - 34);
        this.sprites[r][c] = sprite;
        if (sprite) {
          sprite.setAlpha(0);
          const finalScale = sprite.getData('baseScale');
          sprite.setScale(finalScale * 0.78);
          const delay = (this.level.rows - 1 - r) * 12 + c * 10;
          this.tweens.add({
            targets: sprite,
            y: target.y,
            alpha: 1,
            scale: finalScale,
            duration: 200,
            delay,
            ease: 'Back.easeOut',
            onComplete: () => {
              if (sprite && sprite.active) {
                sprite.setAlpha(1);
                sprite.setVisible(true);
                sprite.setCrop();
              }
            },
          });
        }

        if (this.engine.locks[r][c] > 0) {
          const lockImg = this.add.image(target.x, target.y, ASSET_KEYS.lock).setDisplaySize(74, 74);
          this.overLayer.add(lockImg);
          this.lockSprites[r][c] = lockImg;
        }
      }
    }

    this._startAmbientGemTwinkle();
    this._showPreLevelFlow();
  }

  _showPreLevelFlow() {
    this.state = STATE.PRE_LEVEL;
    const tutKey = getLevelTutorialKey(this.level);
    if (tutKey && !progressStore.hasSeenTutorial(tutKey) && TUTORIAL_DEFINITIONS[tutKey]) {
      this.preLevelModal = showNewMechanicModal(this, TUTORIAL_DEFINITIONS[tutKey], () => {
        this.preLevelModal = null;
        this._showPreLevelGoalsPopup();
      });
    } else {
      this._showPreLevelGoalsPopup();
    }
  }

  _showPreLevelGoalsPopup() {
    this.state = STATE.PRE_LEVEL;
    const onStart = (selectedBoosters = []) => {
      this.preLevelModal = null;
      this._onPreLevelStart = null;
      this.state = STATE.IDLE;

      // Deduct chosen start boosters ONLY when the level actually starts.
      const uniquePicked = Array.isArray(selectedBoosters)
        ? Array.from(new Set(selectedBoosters)).filter((k) => START_BOOSTER_KEYS.includes(k)).slice(0, MAX_START_BOOSTERS)
        : [];
      const toPlace = [];
      uniquePicked.forEach((bKey) => {
        if (progressStore.getBoosterCount(bKey) > 0 && progressStore.consumeBooster(bKey)) {
          toPlace.push(bKey);
        }
      });
      if (toPlace.length > 0) {
        this._placeStartBoostersOnBoard(toPlace);
      }

      if (this.level && this.level.isTimed) {
        this._startDailyTimer();
      }
      this._scheduleHint();
      if (!this.isDaily && this.level.id === 1 && !this.hasSwappedOnce) {
        this._showFirstMoveHandGuide();
      }
    };
    this._onPreLevelStart = onStart;
    this.preLevelModal = showPreLevelModal(
      this,
      this.level,
      onStart,
      () => {
        this.preLevelModal = null;
        this._onPreLevelStart = null;
        this.scene.start(this.returnScene || 'MapScene');
      }
    );
  }

  _placeStartBoostersOnBoard(boosterKeys) {
    if (!Array.isArray(boosterKeys) || boosterKeys.length === 0 || !this.engine) return;
    const candidates = [];
    for (let r = 0; r < this.level.rows; r += 1) {
      for (let c = 0; c < this.level.cols; c += 1) {
        if (
          this.engine.isActive(r, c) &&
          this.engine.isMatchable(r, c) &&
          this.engine.locks[r][c] === 0 &&
          this.engine.getSpecial(r, c) === SPECIAL_TYPES.NONE &&
          this.sprites[r][c]
        ) {
          candidates.push({ row: r, col: c });
        }
      }
    }
    if (candidates.length === 0) return;

    // Fisher-Yates shuffle
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    let placed = 0;
    for (let i = 0; i < boosterKeys.length && i < candidates.length; i += 1) {
      const key = boosterKeys[i];
      const { row, col } = candidates[i];
      const oldSprite = this.sprites[row][col];
      if (!oldSprite) continue;

      if (key === BOOSTER_TYPES.LINE_LASER) {
        this.engine.specials[row][col] = Math.random() < 0.5 ? SPECIAL_TYPES.LINE_H : SPECIAL_TYPES.LINE_V;
      } else if (key === BOOSTER_TYPES.BOMB) {
        this.engine.specials[row][col] = SPECIAL_TYPES.AREA;
      } else if (key === BOOSTER_TYPES.COLOR_ORB) {
        this.engine.grid[row][col] = CELL_TYPES.COLOR_BOMB;
        this.engine.specials[row][col] = SPECIAL_TYPES.NONE;
      } else {
        continue;
      }

      const target = this._cellCenter(row, col);
      this._detachSpecialFx(oldSprite);
      this.tweens.killTweensOf(oldSprite);
      oldSprite.destroy();

      const nextVal = this.engine.grid[row][col];
      const nextSprite = this._createCellSprite(nextVal, row, col, target.x, target.y);
      this.sprites[row][col] = nextSprite;
      if (nextSprite) {
        const finalScale = nextSprite.getData('baseScale');
        nextSprite.setScale(finalScale * 0.2).setAlpha(0);
        this.tweens.add({
          targets: nextSprite,
          scale: finalScale,
          alpha: 1,
          duration: 320,
          delay: i * 90,
          ease: 'Back.easeOut',
        });
      }

      this._spawnRing(target.x, target.y, 0xffe46b, 1.55);
      this._spawnColorBurst(target.x, target.y, 0xffe680);
      placed += 1;
    }

    if (placed > 0) {
      this.soundMgr.playBonusTick(4);
      this._showToast(t('shop.startReadyToast'));
    }
  }

  _startDailyTimer() {
    if (!this.level || !this.level.isTimed) return;
    if (this.dailyTimerEvent) {
      this.dailyTimerEvent.remove(false);
      this.dailyTimerEvent = null;
    }
    const runId = this.runId;
    this.dailyTimerEvent = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (runId !== this.runId || !this.sys || !this.sys.isActive()) return;
        if (
          this.state === STATE.WIN ||
          this.state === STATE.LOSE ||
          this.state === STATE.BONUS ||
          this.state === STATE.PRE_LEVEL
        ) {
          return;
        }
        this.timeLeft = Math.max(0, this.timeLeft - 1);
        this._refreshMovesHud(this.timeLeft <= 10);
        if (this.timeLeft > 0 && this.timeLeft <= 10) {
          this.soundMgr.playBonusTick(Math.max(0, 10 - this.timeLeft));
        }
        if (this.timeLeft <= 0) {
          if (this.dailyTimerEvent) {
            this.dailyTimerEvent.remove(false);
            this.dailyTimerEvent = null;
          }
          this._clearSelection();
          this._stopHint();
          if (this.activeOps === 0 && this.colBusy.every((v) => v === 0)) {
            this._checkSettled();
          }
        }
      },
    });
  }

  _showFirstMoveHandGuide() {
    this._clearHandGuide();
    if (!this.engine) return;
    const moves = this.engine.findValidMoves();
    if (moves.length === 0) return;
    const firstMove = moves[0];
    const posA = this._cellCenter(firstMove.a.row, firstMove.a.col);
    const posB = this._cellCenter(firstMove.b.row, firstMove.b.col);
    this.handSwipeGuide = createHandSwipeGuide(this, posA, posB);
  }


  _createCellSprite(val, row, col, x, y) {
    if (val === null || val === undefined) return null;

    let key;
    let displaySize = JEWEL_DISPLAY_SIZE;
    let texSize = 256;

    if (val === CELL_TYPES.CROWN) {
      key = ASSET_KEYS.crown;
      displaySize = MECH_DISPLAY_SIZE;
      texSize = 192;
    } else if (val === CELL_TYPES.STONE) {
      key = ASSET_KEYS.stone;
      displaySize = MECH_DISPLAY_SIZE;
      texSize = 192;
    } else if (val === CELL_TYPES.HEAVY_CHEST) {
      const hp = this.engine.chestHp[row]?.[col] || 3;
      key = hp >= 3 ? ASSET_KEYS.heavyChest3 : hp === 2 ? ASSET_KEYS.heavyChest2 : ASSET_KEYS.heavyChest1;
      displaySize = MECH_DISPLAY_SIZE;
      texSize = 192;
    } else if (val === CELL_TYPES.CHEST) {
      const hp = this.engine.chestHp[row]?.[col] || 2;
      key = hp >= 2 ? ASSET_KEYS.chest2 : ASSET_KEYS.chest1;
      displaySize = MECH_DISPLAY_SIZE;
      texSize = 192;
    } else if (val === CELL_TYPES.COLOR_BOMB) {
      key = ASSET_KEYS.bombColor;
      displaySize = JEWEL_DISPLAY_SIZE + 2;
      texSize = 256;
    } else {
      const spec = JEWEL_TYPES[val] || JEWEL_TYPES[0];
      const sp = this.engine.getSpecial(row, col);
      key = this._textureKeyForJewel(spec, sp);
      displaySize = JEWEL_DISPLAY_SIZE;
      texSize = 256;
    }

    const baseScale = displaySize / texSize;
    const sprite = this.add.image(x, y, key);
    sprite.setScale(baseScale);
    sprite.setData('type', val);
    sprite.setData('baseScale', baseScale);
    this.boardContainer.add(sprite);

    const attachedSpecial = val === CELL_TYPES.COLOR_BOMB
      ? SPECIAL_TYPES.COLOR
      : (val >= 0 ? this.engine.getSpecial(row, col) : SPECIAL_TYPES.NONE);
    if (attachedSpecial !== SPECIAL_TYPES.NONE) {
      const jewelSpec = val >= 0 ? (JEWEL_TYPES[val] || JEWEL_TYPES[0]) : null;
      this._attachSpecialFx(sprite, attachedSpecial, jewelSpec ? jewelSpec.lightHex : 0xffffff);
    }

    return sprite;
  }

  _attachSpecialFx(sprite, special, tintHex = 0xffffff) {
    if (!sprite || !this.underLayer || !this.fxContainer) return;
    this._detachSpecialFx(sprite);

    const phase = Math.random() * Math.PI * 2;
    const bundle = { kind: special, aura: null, sparks: [], phase, tintHex };

    if (special === SPECIAL_TYPES.COLOR) {
      // Soft prismatic breathing aura behind the rotating rainbow orb
      const aura = this.add.image(sprite.x, sprite.y, ASSET_KEYS.glow)
        .setBlendMode('ADD')
        .setTint(0xfff0aa)
        .setAlpha(0.5)
        .setScale(0.92);
      this.underLayer.add(aura);
      bundle.aura = aura;

      // 3 orbiting rainbow-tinted sparkles around the orb rim
      const orbColors = [0xff4d7a, 0x3ce6ff, 0xffe44d];
      for (let i = 0; i < 3; i += 1) {
        const sp = this.add.image(sprite.x, sprite.y, ASSET_KEYS.sparkle)
          .setBlendMode('ADD')
          .setTint(orbColors[i])
          .setScale(0.28)
          .setAlpha(0.95);
        this.fxContainer.add(sp);
        bundle.sparks.push(sp);
      }
    } else if (special === SPECIAL_TYPES.AREA) {
      // Pulsing warm amber-gold aura behind area bomb
      const aura = this.add.image(sprite.x, sprite.y, ASSET_KEYS.glow)
        .setBlendMode('ADD')
        .setTint(0xffaa33)
        .setAlpha(0.52)
        .setScale(0.96);
      this.underLayer.add(aura);
      bundle.aura = aura;

      // Flickering fuse spark aligned directly on the top-center braided fuse tip
      const spark = this.add.image(sprite.x + 8, sprite.y - 29, ASSET_KEYS.sparkle)
        .setBlendMode('ADD')
        .setTint(0xfff49a)
        .setScale(0.32)
        .setAlpha(0.95);
      this.fxContainer.add(spark);
      bundle.sparks.push(spark);
    } else if (special === SPECIAL_TYPES.LINE_H || special === SPECIAL_TYPES.LINE_V) {
      // Subtle directional glow halo behind line bomb
      const aura = this.add.image(sprite.x, sprite.y, ASSET_KEYS.glow)
        .setBlendMode('ADD')
        .setTint(tintHex)
        .setAlpha(0.38);
      this.underLayer.add(aura);
      bundle.aura = aura;
    }

    this.specialFxMap.set(sprite, bundle);
  }

  _detachSpecialFx(sprite) {
    const bundle = this.specialFxMap.get(sprite);
    if (!bundle) return;
    if (bundle.aura && bundle.aura.scene) bundle.aura.destroy();
    bundle.sparks.forEach((sp) => {
      if (sp && sp.scene) sp.destroy();
    });
    this.specialFxMap.delete(sprite);
  }

  _updateSpecialAmbientFx(time, delta) {
    if (this.specialFxMap.size === 0) return;
    const t = time * 0.001;
    const RAINBOW_TINTS = [0xff4d7a, 0xffd93b, 0x3ce688, 0x3cc8ff, 0xd46bff];

    for (const [sprite, bundle] of this.specialFxMap.entries()) {
      if (!sprite || !sprite.active || !sprite.scene) {
        if (bundle.aura && bundle.aura.scene) bundle.aura.destroy();
        bundle.sparks.forEach((sp) => {
          if (sp && sp.scene) sp.destroy();
        });
        this.specialFxMap.delete(sprite);
        continue;
      }

      const visible = sprite.visible && sprite.alpha > 0.06;
      const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
      const rel = sprite.scaleX / baseScale;

      if (bundle.kind === SPECIAL_TYPES.COLOR) {
        sprite.angle = (sprite.angle + delta * 0.055) % 360;
        if (bundle.aura) {
          bundle.aura.setVisible(visible);
          if (visible) {
            const pulse = 0.88 + Math.sin(t * 5.2 + bundle.phase) * 0.14;
            bundle.aura.setPosition(sprite.x, sprite.y);
            bundle.aura.setScale(pulse * rel);
            bundle.aura.setAlpha((0.42 + Math.sin(t * 4.1 + bundle.phase) * 0.14) * sprite.alpha);
            const cIdx = Math.floor(t * 3 + bundle.phase) % RAINBOW_TINTS.length;
            bundle.aura.setTint(RAINBOW_TINTS[Math.abs(cIdx)]);
          }
        }
        const radius = 29 * rel;
        for (let i = 0; i < bundle.sparks.length; i += 1) {
          const sp = bundle.sparks[i];
          sp.setVisible(visible);
          if (visible) {
            const ang = t * 4.2 + bundle.phase + (i * Math.PI * 2) / bundle.sparks.length;
            sp.setPosition(sprite.x + Math.cos(ang) * radius, sprite.y + Math.sin(ang) * radius);
            sp.setScale((0.2 + Math.abs(Math.sin(t * 7 + i * 1.9)) * 0.14) * rel);
            sp.setAngle((t * 140 + i * 60) % 360);
            sp.setAlpha(0.75 + Math.sin(t * 8 + i * 2) * 0.25);
          }
        }
      } else if (bundle.kind === SPECIAL_TYPES.AREA) {
        if (bundle.aura) {
          bundle.aura.setVisible(visible);
          if (visible) {
            const pulse = 0.88 + Math.sin(t * 6.8 + bundle.phase) * 0.18;
            bundle.aura.setPosition(sprite.x, sprite.y);
            bundle.aura.setScale(pulse * rel);
            bundle.aura.setAlpha((0.36 + Math.sin(t * 6.8 + bundle.phase) * 0.2) * sprite.alpha);
          }
        }
        const fuse = bundle.sparks[0];
        if (fuse) {
          fuse.setVisible(visible);
          if (visible) {
            const flicker = 0.55 + Math.random() * 0.55;
            fuse.setPosition(
              sprite.x + 8 * rel + (Math.random() - 0.5) * 2.5,
              sprite.y - 29 * rel + (Math.random() - 0.5) * 2.5
            );
            fuse.setScale(0.26 * flicker * rel);
            fuse.setAngle(Math.random() * 90);
            fuse.setAlpha(Math.min(1, 0.72 * flicker) * sprite.alpha);
            fuse.setTint(Math.random() > 0.35 ? 0xfff5a8 : 0xff9a33);
          }
        }
      } else if (bundle.kind === SPECIAL_TYPES.LINE_H || bundle.kind === SPECIAL_TYPES.LINE_V) {
        if (bundle.aura) {
          bundle.aura.setVisible(visible);
          if (visible) {
            const breath = 0.82 + Math.sin(t * 5.0 + bundle.phase) * 0.12;
            const isH = bundle.kind === SPECIAL_TYPES.LINE_H;
            bundle.aura.setPosition(sprite.x, sprite.y);
            bundle.aura.setScale(
              (isH ? breath * 1.18 : breath * 0.86) * rel,
              (isH ? breath * 0.86 : breath * 1.18) * rel
            );
            bundle.aura.setAlpha((0.3 + Math.sin(t * 5.0 + bundle.phase) * 0.14) * sprite.alpha);
          }
        }
      }
    }
  }

  _textureKeyForJewel(spec, special) {
    if (special === SPECIAL_TYPES.LINE_H) return `${spec.textureKey}_lh`;
    if (special === SPECIAL_TYPES.LINE_V) return `${spec.textureKey}_lv`;
    if (special === SPECIAL_TYPES.AREA) return `${spec.textureKey}_area`;
    return spec.textureKey;
  }

  _canAcceptPlayerInput() {
    const hasBudget = this.level && this.level.isTimed ? this.timeLeft > 0 : this.movesLeft > 0;
    return (
      this.state === STATE.IDLE &&
      this.activeOps === 0 &&
      this.colBusy.every((v) => v === 0) &&
      hasBudget
    );
  }

  _cellKey(row, col) {
    return `${row},${col}`;
  }

  _isCellLocked(row, col) {
    if (!this.engine || !this.engine.isActive(row, col)) return true;
    if (this.colBusy[col] > 0) return true;
    if (this.swapLockedCells.has(this._cellKey(row, col))) return true;
    if (this.engine.grid[row][col] === null) return true;
    if (!this.sprites[row] || !this.sprites[row][col]) return true;
    return false;
  }

  _canSwapCell(row, col) {
    if (this._isCellLocked(row, col)) return false;
    return this.engine.isSwappable(row, col);
  }

  _findReadyMatches() {
    const groups = this.engine.findMatches();
    return groups.filter((group) => group.cells.every(({ row, col }) => !this._isCellLocked(row, col)));
  }

  /* =========================================================
   * Object-Pooled 60fps VFX & Ambient Twinkle
   * ======================================================= */

  _initVfxPools() {
    this.sparklePool = [];
    this.glowPool = [];
    this.ringPool = [];
    this.shardPool = [];
    this.scoreTextPool = [];

    const makePoolItem = (key, pool) => {
      const img = this.add.image(-100, -100, key).setVisible(false).setActive(false);
      this.fxContainer.add(img);
      pool.push(img);
      return img;
    };

    for (let i = 0; i < 96; i += 1) makePoolItem(ASSET_KEYS.sparkle, this.sparklePool);
    for (let i = 0; i < 36; i += 1) makePoolItem(ASSET_KEYS.glow, this.glowPool);
    for (let i = 0; i < 16; i += 1) makePoolItem(ASSET_KEYS.ring, this.ringPool);
    for (let i = 0; i < 72; i += 1) makePoolItem(ASSET_KEYS.shard, this.shardPool);

    for (let i = 0; i < 40; i += 1) {
      const txt = this.add
        .text(-100, -100, '', {
          fontFamily: FONTS.ui,
          fontSize: '26px',
          fontStyle: '800',
          color: '#fffef2',
          stroke: '#3a1d0a',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setVisible(false)
        .setActive(false);
      this.fxContainer.add(txt);
      this.scoreTextPool.push(txt);
    }
  }

  _acquireFromPool(pool, key) {
    for (let i = 0; i < pool.length; i += 1) {
      const item = pool[i];
      if (!item.active && item.scene) {
        item.setActive(true).setVisible(true).setAlpha(1).setAngle(0);
        return item;
      }
    }
    const created = this.add.image(-100, -100, key).setActive(true).setVisible(true);
    this.fxContainer.add(created);
    pool.push(created);
    return created;
  }

  _releaseToPool(item) {
    if (!item || !item.scene) return;
    item.setActive(false).setVisible(false);
  }

  _startAmbientGemTwinkle() {
    this.twinkleEvent = this.time.addEvent({
      delay: 720,
      loop: true,
      callback: () => {
        if (this.state === STATE.WIN || this.state === STATE.LOSE || this.state === STATE.SHUFFLING) return;
        const r = Math.floor(Math.random() * this.level.rows);
        const c = Math.floor(Math.random() * this.level.cols);
        if (this._isCellLocked(r, c) || !this.engine.isMatchable(r, c)) return;
        const center = this._cellCenter(r, c);
        const sp = this._acquireFromPool(this.sparklePool, ASSET_KEYS.sparkle);
        sp.setPosition(
          center.x + Phaser.Math.Between(-20, 20),
          center.y + Phaser.Math.Between(-22, 16)
        )
          .setScale(0.08)
          .setTint(0xffffff)
          .setAlpha(0)
          .setAngle(Phaser.Math.Between(0, 45));

        this.tweens.add({
          targets: sp,
          scale: 0.44,
          alpha: 0.95,
          angle: sp.angle + 45,
          duration: 210,
          ease: 'Sine.easeOut',
          onComplete: () => {
            this.tweens.add({
              targets: sp,
              scale: 0.05,
              alpha: 0,
              angle: sp.angle + 45,
              duration: 260,
              ease: 'Sine.easeIn',
              onComplete: () => this._releaseToPool(sp),
            });
          },
        });
      },
    });
  }

  _refreshMovesHud(animate = true) {
    if (!this.movesText) return;
    if (this.level && this.level.isTimed) {
      this.movesText.setText(formatClock(this.timeLeft));
      this.movesText.setFontSize('40px');
      if (this.timeLeft <= 10) {
        this.movesText.setColor('#c92a2a');
      } else if (this.timeLeft <= 20) {
        this.movesText.setColor('#b85d00');
      } else {
        this.movesText.setColor('#3f220d');
      }
    } else {
      this.movesText.setText(String(this.movesLeft));
      this.movesText.setFontSize('52px');
      if (this.movesLeft <= 5) {
        this.movesText.setColor('#c92a2a');
      } else if (this.movesLeft <= 8) {
        this.movesText.setColor('#b85d00');
      } else {
        this.movesText.setColor('#3f220d');
      }
    }

    const isLowMoves = !(this.level && this.level.isTimed) && this.movesLeft > 0 && this.movesLeft <= 3;

    if (this.movesAlertTween) {
      this.movesAlertTween.stop();
      this.movesAlertTween = null;
    }
    if (this.movesPulseTween) {
      this.movesPulseTween.stop();
      this.movesPulseTween = null;
      this.movesText.setScale(1);
    }

    if (isLowMoves) {
      if (this.movesAlertRing) {
        this.movesAlertRing.setAlpha(0.28);
        this.movesAlertTween = this.tweens.add({
          targets: this.movesAlertRing,
          alpha: { from: 0.25, to: 1 },
          duration: 460,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      this.movesPulseTween = this.tweens.add({
        targets: this.movesText,
        scale: { from: 1, to: 1.15 },
        duration: 460,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      if (this.movesAlertRing) {
        this.movesAlertRing.setAlpha(0);
      }
      if (animate) {
        this.tweens.add({
          targets: this.movesText,
          scale: { from: 1.24, to: 1 },
          duration: 180,
          ease: 'Back.easeOut',
        });
      }
    }
  }

  /* =========================================================
   * Input Handling (120ms Swipe + Tap-to-Swap, Safe Concurrent)
   * ======================================================= */

  _bindInput() {
    this.input.on('pointerdown', (pointer) => {
      this.soundMgr.unlock();
      this._clearHandGuide();
      if (!this._canAcceptPlayerInput()) return;
      const cell = this._pointerToCell(pointer.x, pointer.y);

      // Hammer booster: smash any active cell immediately at 0 move cost!
      if (this.activeBooster === BOOSTER_TYPES.HAMMER) {
        if (cell && !this._isCellLocked(cell.row, cell.col)) {
          this._applyHammerAt(cell.row, cell.col);
        } else {
          this.activeBooster = null;
          this._refreshBoosterHud();
          if (this.swipeHintText) this.swipeHintText.setVisible(false);
        }
        return;
      }

      if (!cell || !this._canSwapCell(cell.row, cell.col)) {
        this._clearSelection();
        return;
      }

      this._stopHint();
      this.dragStartCell = cell;
      this.dragStartPointer = { x: pointer.x, y: pointer.y };

      if (this.selected) {
        if (this.selected.row === cell.row && this.selected.col === cell.col) {
          this._clearSelection();
          this.dragStartCell = null;
          this._scheduleHint();
          return;
        }
        if (this.engine.areAdjacent(this.selected, cell) && this._canSwapCell(this.selected.row, this.selected.col)) {
          const from = this.selected;
          this._clearSelection();
          this.dragStartCell = null;
          this._attemptSwap(from, cell);
          return;
        }
      }

      this._selectCell(cell);
      this.soundMgr.playSelect();
    });

    this.input.on('pointermove', (pointer) => {
      if (!this._canAcceptPlayerInput() || !this.dragStartCell || !this.dragStartPointer) return;
      if (!pointer.isDown) return;

      const dx = pointer.x - this.dragStartPointer.x;
      const dy = pointer.y - this.dragStartPointer.y;
      if (Math.hypot(dx, dy) < TIMINGS.swipeThresholdPx) return;

      let targetRow = this.dragStartCell.row;
      let targetCol = this.dragStartCell.col;
      if (Math.abs(dx) > Math.abs(dy)) {
        targetCol += dx > 0 ? 1 : -1;
      } else {
        targetRow += dy > 0 ? 1 : -1;
      }

      const from = this.dragStartCell;
      this.dragStartCell = null;
      this.dragStartPointer = null;

      if (this._canSwapCell(from.row, from.col) && this._canSwapCell(targetRow, targetCol)) {
        this._clearSelection();
        this._attemptSwap(from, { row: targetRow, col: targetCol });
      } else {
        this._clearSelection();
      }
    });

    this.input.on('pointerup', () => {
      this.dragStartCell = null;
      this.dragStartPointer = null;
      if (this.activeOps === 0 && this.state === STATE.IDLE) {
        this._scheduleHint();
      }
    });
  }

  _bindKeyboard() {
    this.input.keyboard.on('keydown-M', () => {
      this.soundMgr.toggleMute();
      this._refreshMuteIcon();
    });
    this.input.keyboard.on('keydown-R', () => {
      this._handleRestartRequest();
    });
    this.input.keyboard.on('keydown-ENTER', () => {
      if (this.__shopModal && this.__shopModal.active) return;
      if (this.state === STATE.PRE_LEVEL && this._onPreLevelStart) {
        const picked = this.preLevelModal?.getSelectedStartBoosters?.() || [];
        if (this.preLevelModal) this.preLevelModal.destroy();
        this._onPreLevelStart(picked);
        return;
      }
      if (this.state === STATE.WIN) {
        if (this.isDaily) {
          this.scene.start('VillageScene');
        } else if (this.level.id < TOTAL_LEVELS) {
          this._requireLifeOrModal(() => this.scene.start('GameScene', { levelIndex: this.levelIndex + 1 }));
        } else {
          this.scene.start('MapScene');
        }
      } else if (this.state === STATE.LOSE) {
        this._requireLifeOrModal(() => this.resetLevel());
      }
    });
    this.input.keyboard.on('keydown-SPACE', () => {
      if (this.__shopModal && this.__shopModal.active) return;
      if (this.state === STATE.PRE_LEVEL && this._onPreLevelStart) {
        const picked = this.preLevelModal?.getSelectedStartBoosters?.() || [];
        if (this.preLevelModal) this.preLevelModal.destroy();
        this._onPreLevelStart(picked);
        return;
      }
      if (this.state === STATE.WIN || this.state === STATE.LOSE) {
        this._requireLifeOrModal(() => this.resetLevel());
      }
    });
  }

  _refreshLivesHud() {
    if (this.livesPill && typeof this.livesPill.refreshLives === 'function') {
      this.livesPill.refreshLives();
    }
  }

  _consumeLifeIfNeeded() {
    if (this.lifeChargedThisRun) return;
    this.lifeChargedThisRun = true;
    progressStore.loseLife();
    this._refreshLivesHud();
  }

  _requireLifeOrModal(action) {
    if (!progressStore.hasLives()) {
      openOutOfHeartsModal(this, { returnScene: this.returnScene || 'MapScene' });
      return;
    }
    action();
  }

  _handleRestartRequest() {
    if (this.state === STATE.BONUS) return;
    this.soundMgr.unlock();
    this.soundMgr.playSelect();
    if (this.state !== STATE.WIN && this.state !== STATE.LOSE && this.hasSwappedOnce) {
      this._consumeLifeIfNeeded();
    }
    this._requireLifeOrModal(() => this.resetLevel());
  }


  _selectCell(cell) {
    this._clearSelection();
    this.selected = cell;
    const sprite = this.sprites[cell.row][cell.col];
    if (!sprite) return;
    const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;

    const pos = this._cellCenter(cell.row, cell.col);
    this.selectionRing.setPosition(pos.x, pos.y).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.selectionRing);
    this.tweens.add({
      targets: this.selectionRing,
      scale: { from: 0.94, to: 1.04 },
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.boardContainer.bringToTop(sprite);
    this.tweens.add({
      targets: sprite,
      scale: baseScale * 1.12,
      duration: 100,
      ease: 'Back.easeOut',
    });
  }

  _clearSelection() {
    if (this.selected) {
      const sprite = this.sprites[this.selected.row]?.[this.selected.col];
      if (sprite && sprite.active) {
        const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
        this.tweens.add({
          targets: sprite,
          scale: baseScale,
          duration: 95,
          ease: 'Sine.easeOut',
        });
      }
    }
    this.selected = null;
    if (this.selectionRing) {
      this.tweens.killTweensOf(this.selectionRing);
      this.selectionRing.setVisible(false).setScale(1);
    }
  }

  /* =========================================================
   * Swap, Match, Mechanics Resolution, Zero-Pause Cascades
   * ======================================================= */

  _attemptSwap(a, b) {
    if (!this._canAcceptPlayerInput()) return;
    if (!this.engine.areAdjacent(a, b)) return;
    if (!this._canSwapCell(a.row, a.col) || !this._canSwapCell(b.row, b.col)) return;

    const spA = this.sprites[a.row][a.col];
    const spB = this.sprites[b.row][b.col];
    if (!spA || !spB) return;

    const baseA = spA.getData('baseScale') || JEWEL_BASE_SCALE;
    const baseB = spB.getData('baseScale') || JEWEL_BASE_SCALE;

    this._stopHint();
    this.soundMgr.playSwap();

    const posA = this._cellCenter(a.row, a.col);
    const posB = this._cellCenter(b.row, b.col);
    const keyA = this._cellKey(a.row, a.col);
    const keyB = this._cellKey(b.row, b.col);

    const isFreeSwap = this.activeBooster === BOOSTER_TYPES.FREE_SWAP;
    const specialA = this.engine.getSpecial(a.row, a.col);
    const specialB = this.engine.getSpecial(b.row, b.col);
    const isBombCombo =
      (specialA !== SPECIAL_TYPES.NONE && specialB !== SPECIAL_TYPES.NONE) ||
      (specialA === SPECIAL_TYPES.COLOR && this.engine.isMatchable(b.row, b.col)) ||
      (specialB === SPECIAL_TYPES.COLOR && this.engine.isMatchable(a.row, a.col));

    this.tweens.killTweensOf(spA);
    this.tweens.killTweensOf(spB);
    spA.setPosition(posA.x, posA.y).setScale(baseA);
    spB.setPosition(posB.x, posB.y).setScale(baseB);
    this.boardContainer.bringToTop(spA);

    // Commit swap logically to test normal matches
    this.engine.swapCells(a, b);
    const matches = isBombCombo ? [] : this._findReadyMatches();

    if (!isBombCombo && !isFreeSwap && matches.length === 0) {
      this.engine.swapCells(a, b);
      this.swapLockedCells.add(keyA);
      this.swapLockedCells.add(keyB);
      this.activeOps += 1;

      this.tweens.add({
        targets: spA,
        x: posB.x,
        y: posB.y,
        duration: TIMINGS.swapMs,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.soundMgr.playInvalid();
          this.tweens.add({
            targets: spA,
            x: posA.x,
            y: posA.y,
            duration: TIMINGS.bounceBackMs,
            ease: 'Back.easeOut',
          });
        },
      });

      this.tweens.add({
        targets: spB,
        x: posA.x,
        y: posA.y,
        duration: TIMINGS.swapMs,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: spB,
            x: posB.x,
            y: posB.y,
            duration: TIMINGS.bounceBackMs,
            ease: 'Back.easeOut',
            onComplete: () => {
              this.swapLockedCells.delete(keyA);
              this.swapLockedCells.delete(keyB);
              this.activeOps = Math.max(0, this.activeOps - 1);
              this._checkSettled();
            },
          });
        },
      });
      return;
    }

    // Valid move (match, bomb combo, or Free Swap booster)!
    this.sprites[a.row][a.col] = spB;
    this.sprites[b.row][b.col] = spA;

    const lockedKeys = [keyA, keyB];
    matches.forEach((group) => {
      group.cells.forEach(({ row, col }) => {
        const k = this._cellKey(row, col);
        lockedKeys.push(k);
        this.swapLockedCells.add(k);
      });
    });
    this.swapLockedCells.add(keyA);
    this.swapLockedCells.add(keyB);
    this.activeOps += 1;

    this.mossClearedThisTurn = false;
    if (isFreeSwap) {
      this.activeBooster = null;
      progressStore.consumeBooster(BOOSTER_TYPES.FREE_SWAP);
      this._refreshBoosterHud();
      if (this.swipeHintText) this.swipeHintText.setVisible(false);
    } else if (!this.level.isTimed) {
      this.movesLeft = Math.max(0, this.movesLeft - 1);
      this._refreshMovesHud(true);
    }

    if (!this.hasSwappedOnce) {
      this.hasSwappedOnce = true;
      if (this.swipeHintText && !this.activeBooster) {
        this.tweens.add({
          targets: this.swipeHintText,
          alpha: 0,
          duration: 200,
          onComplete: () => this.swipeHintText.setVisible(false),
        });
      }
    }

    let finished = 0;
    const done = () => {
      finished += 1;
      if (finished === 2) {
        lockedKeys.forEach((k) => this.swapLockedCells.delete(k));
        this.activeOps = Math.max(0, this.activeOps - 1);
        if (isBombCombo) {
          this._triggerBombCombo(a, b, specialA, specialB);
        } else if (matches.length > 0) {
          this._resolveMatches(matches, 1, [a, b]);
        } else {
          // Pure repositioning via Free Swap booster!
          this._checkSettled();
        }
      }
    };

    this.tweens.add({
      targets: spA,
      x: posB.x,
      y: posB.y,
      duration: TIMINGS.swapMs,
      ease: 'Cubic.easeOut',
      onComplete: done,
    });
    this.tweens.add({
      targets: spB,
      x: posA.x,
      y: posA.y,
      duration: TIMINGS.swapMs,
      ease: 'Cubic.easeOut',
      onComplete: done,
    });
  }

  /**
   * Resolves matches, creates Line/Area/Color bombs, triggers chain-reaction blasts,
   * and fires beams/explosions/combo messages cleanly.
   */
  _resolveMatches(groups, chainCombo = 1, swapPair = null) {
    if (!groups || groups.length === 0) {
      this._checkSettled();
      return;
    }

    // Decide where each newly earned bomb spawns (preferring player's swapped cell)
    const bombSpawns = new Map(); // cellKey -> { row, col, jewelType, special }
    groups.forEach((group) => {
      if (!group.spawnSpecial || group.spawnSpecial === SPECIAL_TYPES.NONE) return;
      let anchor = null;
      if (swapPair) {
        anchor = group.cells.find(
          (cell) =>
            (cell.row === swapPair[1].row && cell.col === swapPair[1].col) ||
            (cell.row === swapPair[0].row && cell.col === swapPair[0].col)
        );
      }
      if (!anchor) {
        anchor = group.cells[Math.floor(group.cells.length / 2)];
      }
      const key = this._cellKey(anchor.row, anchor.col);
      bombSpawns.set(key, {
        row: anchor.row,
        col: anchor.col,
        jewelType: group.type,
        special: group.spawnSpecial,
      });
    });

    // Map regular matched gems to the anchor cell they should fly into when creating a bomb
    const pullTargets = new Map(); // cellKey -> { x, y }
    groups.forEach((group) => {
      if (!group.spawnSpecial || group.spawnSpecial === SPECIAL_TYPES.NONE) return;
      let anchor = null;
      if (swapPair) {
        anchor = group.cells.find(
          (cell) =>
            (cell.row === swapPair[1].row && cell.col === swapPair[1].col) ||
            (cell.row === swapPair[0].row && cell.col === swapPair[0].col)
        );
      }
      if (!anchor) {
        anchor = group.cells[Math.floor(group.cells.length / 2)];
      }
      const anchorKey = this._cellKey(anchor.row, anchor.col);
      const anchorCenter = this._cellCenter(anchor.row, anchor.col);
      group.cells.forEach(({ row, col }) => {
        const k = this._cellKey(row, col);
        if (k !== anchorKey && !bombSpawns.has(k)) {
          pullTargets.set(k, anchorCenter);
        }
      });
    });

    // Gather all initial cells to clear + seed any existing bombs caught in the match!
    const clearSet = new Map(); // key -> { row, col }
    const bombQueue = [];
    const triggeredBombs = new Set();
    const cellDelays = new Map(); // key -> ms delay for sweeping/staggered pop

    let maxCluster = 3;
    let totalEarned = 0;

    groups.forEach((group) => {
      const jewelSpec = JEWEL_TYPES[group.type] || JEWEL_TYPES[0];
      const gained = this.engine.scoreGroup(group, chainCombo);
      totalEarned += gained;
      maxCluster = Math.max(maxCluster, group.cells.length, group.maxRun);

      let sumX = 0;
      let sumY = 0;
      group.cells.forEach(({ row, col }) => {
        const center = this._cellCenter(row, col);
        sumX += center.x;
        sumY += center.y;
        const key = this._cellKey(row, col);
        clearSet.set(key, { row, col });

        const sp = this.engine.getSpecial(row, col);
        if (sp !== SPECIAL_TYPES.NONE && !triggeredBombs.has(key)) {
          triggeredBombs.add(key);
          bombQueue.push({ row, col, special: sp, color: this.engine.grid[row][col] });
        }
      });

      const cx = sumX / group.cells.length;
      const cy = sumY / group.cells.length;
      if (group.cells.length >= 4 || group.isCross) {
        this._spawnRing(cx, cy, jewelSpec.lightHex, 1.85);
      }
      this._spawnFloatingScore(cx, cy, `+${gained}`, group.cells.length >= 4 || group.isCross);
    });

    // Expand chain reactions for any bombs hit!
    let blastLabel = null;
    if (bombQueue.length > 0) {
      blastLabel = this._expandBombQueue(bombQueue, triggeredBombs, clearSet, cellDelays);
    }

    this._executeClearWave(
      clearSet,
      bombSpawns,
      chainCombo,
      totalEarned,
      maxCluster,
      blastLabel,
      pullTargets,
      cellDelays
    );
  }

  _mostAbundantColor() {
    const counts = Array(this.level.jewelCount).fill(0);
    for (let r = 0; r < this.level.rows; r += 1) {
      for (let c = 0; c < this.level.cols; c += 1) {
        if (this.engine.isMatchable(r, c)) counts[this.engine.grid[r][c]] += 1;
      }
    }
    let best = 0;
    for (let i = 1; i < counts.length; i += 1) {
      if (counts[i] > counts[best]) best = i;
    }
    return best;
  }

  _setMinDelay(cellDelays, key, delayMs) {
    if (!cellDelays) return;
    const prev = cellDelays.get(key);
    if (prev === undefined || delayMs < prev) {
      cellDelays.set(key, delayMs);
    }
  }

  _triggerBombCombo(a, b, spA, spB) {
    const clearSet = new Map();
    const cellDelays = new Map();
    const triggeredBombs = new Set([this._cellKey(a.row, a.col), this._cellKey(b.row, b.col)]);
    const bombQueue = [];
    const anchor = b;
    const center = this._cellCenter(anchor.row, anchor.col);

    clearSet.set(this._cellKey(a.row, a.col), a);
    clearSet.set(this._cellKey(b.row, b.col), b);

    const isLine = (s) => s === SPECIAL_TYPES.LINE_H || s === SPECIAL_TYPES.LINE_V;
    const addCell = (r, c, delayMs = 0) => {
      if (!this.engine.isActive(r, c) || this.engine.grid[r][c] === CELL_TYPES.STONE || this.engine.isCrown(r, c)) return;
      const k = this._cellKey(r, c);
      clearSet.set(k, { row: r, col: c });
      if (delayMs > 0) this._setMinDelay(cellDelays, k, delayMs);
      const sp = this.engine.getSpecial(r, c);
      if (sp !== SPECIAL_TYPES.NONE && !triggeredBombs.has(k)) {
        triggeredBombs.add(k);
        bombQueue.push({ row: r, col: c, special: sp, color: this.engine.grid[r][c], delayMs });
      }
    };

    let label = 'Blast!';
    let bonusScore = 240;

    if (spA === SPECIAL_TYPES.COLOR && spB === SPECIAL_TYPES.COLOR) {
      // VAULT WIPE: dramatic dim + rotating sunburst rays + expanding rainbow rings + huge shard burst
      label = 'VAULT WIPE!';
      bonusScore = 800;
      this.soundMgr.playVaultWipe();
      this._dimBoardForSpecial(440, 0.66, 0x0a0720);
      this._spawnLightRays(center.x, center.y, 0xffe873, 14, 420, 560);
      this._triggerScreenFlash(0xfff9cc, 0.62, 440);
      this.cameras.main.shake(340, 0.013);

      const rainbow = [0xff4d7a, 0xffd43b, 0x3ce688, 0x3cc8ff, 0xd46bff];
      for (let i = 0; i < 3; i += 1) {
        this.time.delayedCall(i * 65, () => {
          this._spawnRing(center.x, center.y, rainbow[(i * 2) % rainbow.length], 4.8 + i * 1.2);
        });
      }
      this._spawnShardBurst(center.x, center.y, 0xffe45c, 26, 260);

      for (let r = 0; r < this.level.rows; r += 1) {
        for (let c = 0; c < this.level.cols; c += 1) {
          const dist = Math.hypot(r - anchor.row, c - anchor.col);
          addCell(r, c, Math.min(280, Math.round(dist * 36)));
        }
      }
    } else if (spA === SPECIAL_TYPES.COLOR || spB === SPECIAL_TYPES.COLOR) {
      // Note: engine.swapCells(a, b) already ran before _triggerBombCombo, so the OTHER jewel/bomb
      // originally at b (if spA was COLOR) is now at `a`, and vice versa!
      const otherSp = spA === SPECIAL_TYPES.COLOR ? spB : spA;
      const otherCell = spA === SPECIAL_TYPES.COLOR ? a : b;
      const targetColor = this.engine.isMatchable(otherCell.row, otherCell.col)
        ? this.engine.grid[otherCell.row][otherCell.col]
        : this._mostAbundantColor();
      const spec = JEWEL_TYPES[targetColor] || JEWEL_TYPES[0];

      this.soundMgr.playColorZap();
      this._dimBoardForSpecial(420, 0.62, 0x070a24);
      this._spawnLightRays(center.x, center.y, spec.lightHex, 12, 300, 480);
      this._triggerScreenFlash(spec.lightHex, 0.32, 260);
      this.cameras.main.shake(210, 0.0085);

      const matches = [];
      for (let r = 0; r < this.level.rows; r += 1) {
        for (let c = 0; c < this.level.cols; c += 1) {
          if (this.engine.isMatchable(r, c) && this.engine.grid[r][c] === targetColor) {
            matches.push({ row: r, col: c });
          }
        }
      }
      // Sort closest-first for a crisp electric wave outward
      matches.sort((u, v) =>
        Math.hypot(u.row - anchor.row, u.col - anchor.col) -
        Math.hypot(v.row - anchor.row, v.col - anchor.col)
      );

      if (otherSp === SPECIAL_TYPES.AREA) {
        // PRISM BOOM: lightning jumps ignite targets with pulsing charge rings, then staggered 3x3 booms + shards!
        label = 'PRISM BOOM!';
        bonusScore = 520;
        matches.forEach(({ row, col }, i) => {
          const tc = this._cellCenter(row, col);
          const zapDelay = Math.min(180, i * 16);
          const boomDelay = Math.min(270, 95 + i * 22);
          this.time.delayedCall(zapDelay, () => {
            this._spawnLightningBolt(center.x, center.y, tc.x, tc.y, spec.lightHex);
            this._pulseTargetGlow(tc.x, tc.y, 0xffd43b, 110);
          });
          triggeredBombs.add(this._cellKey(row, col));
          bombQueue.push({ row, col, special: SPECIAL_TYPES.AREA, color: targetColor, delayMs: boomDelay, suppressCharge: true });
          if (i < 12) addCell(row, col, boomDelay);
        });
      } else if (isLine(otherSp)) {
        // PRISM STORM: lightning jumps light up targets, then staggered sweeping lasers fire across board!
        label = 'PRISM STORM!';
        bonusScore = 480;
        matches.forEach(({ row, col }, i) => {
          const tc = this._cellCenter(row, col);
          const zapDelay = Math.min(160, i * 15);
          const fireDelay = Math.min(250, 85 + i * 20);
          this.time.delayedCall(zapDelay, () => {
            this._spawnLightningBolt(center.x, center.y, tc.x, tc.y, spec.lightHex);
            this._pulseTargetGlow(tc.x, tc.y, spec.lightHex, 100);
          });
          triggeredBombs.add(this._cellKey(row, col));
          bombQueue.push({
            row,
            col,
            special: i % 2 === 0 ? SPECIAL_TYPES.LINE_H : SPECIAL_TYPES.LINE_V,
            color: targetColor,
            delayMs: fireDelay,
          });
          addCell(row, col, fireDelay);
        });
      } else {
        // COLOR ZAP: jagged lightning jumps -> glow -> rapid staggered explosion pops
        label = 'COLOR ZAP!';
        bonusScore = 300;
        matches.forEach(({ row, col }, i) => {
          const tc = this._cellCenter(row, col);
          const targetSp = this.sprites[row]?.[col] || null;
          const zapDelay = Math.min(140, i * 14);
          const popDelay = Math.min(270, 95 + i * 20);
          this.time.delayedCall(zapDelay, () => {
            this._spawnLightningBolt(center.x, center.y, tc.x, tc.y, spec.lightHex);
            this._pulseTargetGlow(tc.x, tc.y, spec.lightHex, Math.max(60, popDelay - zapDelay));
            if (targetSp && targetSp.active && targetSp.scene) {
              const bs = targetSp.getData('baseScale') || JEWEL_BASE_SCALE;
              this.tweens.add({ targets: targetSp, scale: bs * 1.24, duration: 70, ease: 'Quad.easeOut' });
            }
          });
          this.time.delayedCall(popDelay, () => {
            this.soundMgr.playColorPop(i);
          });
          addCell(row, col, popDelay);
        });
      }
    } else if (spA === SPECIAL_TYPES.AREA && spB === SPECIAL_TYPES.AREA) {
      // SUPERNOVA: double-stage charge swell -> double shockwave rings + huge 5x5 shard explosion!
      label = 'SUPERNOVA!';
      bonusScore = 420;
      const chargeMs = 145;
      const spObjA = this.sprites[a.row]?.[a.col] || null;
      const spObjB = this.sprites[b.row]?.[b.col] || null;
      [spObjA, spObjB].forEach((sp) => {
        if (sp && sp.active && sp.scene) {
          const bs = sp.getData('baseScale') || JEWEL_BASE_SCALE;
          this.tweens.add({ targets: sp, scale: bs * 1.38, duration: chargeMs, ease: 'Quad.easeIn' });
        }
      });
      this.soundMgr.playAreaCharge();
      this._spawnChargeHalo(center.x, center.y, 0xffaa33, chargeMs, 1.8);
      this.time.delayedCall(chargeMs, () => {
        this.soundMgr.playAreaBoom(true);
        this._triggerScreenFlash(0xffe885, 0.42, 300);
        this.cameras.main.shake(270, 0.011);
        this._spawnRing(center.x, center.y, 0xffffff, 4.1);
        this._spawnRing(center.x, center.y, 0xffb347, 3.2);
        this._spawnShardBurst(center.x, center.y, 0xffc84d, 16, 190);
      });
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.hypot(dr, dc);
          addCell(anchor.row + dr, anchor.col + dc, chargeMs + Math.round(dist * 18));
        }
      }
    } else if ((isLine(spA) && spB === SPECIAL_TYPES.AREA) || (spA === SPECIAL_TYPES.AREA && isLine(spB))) {
      // MEGA CROSS: brief charge swell -> triple-row + triple-column roaring wide golden sweeps!
      label = 'MEGA CROSS!';
      bonusScore = 450;
      const chargeMs = 110;
      this.soundMgr.playAreaCharge();
      this._spawnChargeHalo(center.x, center.y, 0xffe066, chargeMs, 1.45);
      this.time.delayedCall(chargeMs, () => {
        this.soundMgr.playAreaBoom(true);
        this.soundMgr.playLineBlast();
        this._triggerScreenFlash(0xfff1a8, 0.38, 280);
        this.cameras.main.shake(240, 0.01);
        this._spawnRing(center.x, center.y, 0xffe46b, 2.8);
      });
      for (let d = -1; d <= 1; d += 1) {
        const rr = anchor.row + d;
        const cc = anchor.col + d;
        if (rr >= 0 && rr < this.level.rows) {
          this.time.delayedCall(chargeMs, () => {
            this._spawnSweepingLaser(rr, anchor.col, true, 0xffe46b, 1.38, 22);
          });
          for (let c = 0; c < this.level.cols; c += 1) {
            addCell(rr, c, chargeMs + Math.abs(c - anchor.col) * 22);
          }
        }
        if (cc >= 0 && cc < this.level.cols) {
          this.time.delayedCall(chargeMs, () => {
            this._spawnSweepingLaser(anchor.row, cc, false, 0xffe46b, 1.38, 22);
          });
          for (let r = 0; r < this.level.rows; r += 1) {
            addCell(r, cc, chargeMs + Math.abs(r - anchor.row) * 22);
          }
        }
      }
    } else {
      // CROSS BLAST: twin perpendicular sweeping lasers with bright star flare + cross shockwave!
      label = 'CROSS BLAST!';
      bonusScore = 260;
      this.soundMgr.playLineBlast();
      this.cameras.main.shake(155, 0.0068);
      this._spawnRing(center.x, center.y, 0xfff099, 2.2);
      this._spawnSweepingLaser(anchor.row, anchor.col, true, 0xfff099, 1.2, 24);
      this._spawnSweepingLaser(anchor.row, anchor.col, false, 0xfff099, 1.2, 24);
      for (let c = 0; c < this.level.cols; c += 1) {
        addCell(anchor.row, c, Math.abs(c - anchor.col) * 24);
      }
      for (let r = 0; r < this.level.rows; r += 1) {
        addCell(r, anchor.col, Math.abs(r - anchor.row) * 24);
      }
    }

    if (bombQueue.length > 0) {
      this._expandBombQueue(bombQueue, triggeredBombs, clearSet, cellDelays);
    }

    this._executeClearWave(clearSet, new Map(), 2, bonusScore, 5, label, null, cellDelays);
  }

  _expandBombQueue(queue, triggeredBombs, clearSet, cellDelays = null) {
    let label = null;
    const addCell = (r, c, delayMs = 0) => {
      if (!this.engine.isActive(r, c) || this.engine.grid[r][c] === CELL_TYPES.STONE || this.engine.isCrown(r, c)) return;
      const k = this._cellKey(r, c);
      clearSet.set(k, { row: r, col: c });
      if (delayMs > 0) this._setMinDelay(cellDelays, k, delayMs);
      const sp = this.engine.getSpecial(r, c);
      if (sp !== SPECIAL_TYPES.NONE && !triggeredBombs.has(k)) {
        triggeredBombs.add(k);
        queue.push({ row: r, col: c, special: sp, color: this.engine.grid[r][c], delayMs: Math.min(200, delayMs) });
      }
    };

    const MAX_BOMB_EXPANSIONS = 64;
    let expanded = 0;
    while (queue.length > 0 && expanded < MAX_BOMB_EXPANSIONS) {
      const b = queue.shift();
      if (!b || !this.engine.inBounds(b.row, b.col)) continue;
      expanded += 1;
      const baseDelay = b.delayMs || 0;
      const center = this._cellCenter(b.row, b.col);
      const spec = JEWEL_TYPES[b.color] || JEWEL_TYPES[0];

      if (b.special === SPECIAL_TYPES.LINE_H) {
        if (!label) label = 'Line Blast!';
        this.time.delayedCall(baseDelay, () => {
          this.soundMgr.playLineBlast();
          this._spawnSweepingLaser(b.row, b.col, true, spec.lightHex, 1.05, 25);
          this.cameras.main.shake(110, 0.0046);
        });
        for (let c = 0; c < this.level.cols; c += 1) {
          addCell(b.row, c, baseDelay + Math.abs(c - b.col) * 25);
        }
      } else if (b.special === SPECIAL_TYPES.LINE_V) {
        if (!label) label = 'Line Blast!';
        this.time.delayedCall(baseDelay, () => {
          this.soundMgr.playLineBlast();
          this._spawnSweepingLaser(b.row, b.col, false, spec.lightHex, 1.05, 25);
          this.cameras.main.shake(110, 0.0046);
        });
        for (let r = 0; r < this.level.rows; r += 1) {
          addCell(r, b.col, baseDelay + Math.abs(r - b.row) * 25);
        }
      } else if (b.special === SPECIAL_TYPES.AREA) {
        label = 'Boom!';
        const chargeMs = b.suppressCharge ? 0 : 115;
        const boomAt = baseDelay + chargeMs;
        if (chargeMs > 0) {
          const bombSp = this.sprites[b.row]?.[b.col] || null;
          this.time.delayedCall(baseDelay, () => {
            this.soundMgr.playAreaCharge();
            this._spawnChargeHalo(center.x, center.y, 0xffb84d, chargeMs, 1.35);
            if (bombSp && bombSp.active && bombSp.scene) {
              const bs = bombSp.getData('baseScale') || JEWEL_BASE_SCALE;
              this.tweens.add({ targets: bombSp, scale: bs * 1.34, duration: chargeMs, ease: 'Quad.easeIn' });
            }
          });
        }
        this.time.delayedCall(boomAt, () => {
          this.soundMgr.playAreaBoom(false);
          this._spawnRing(center.x, center.y, 0xffd43b, 2.9);
          this._spawnLightRays(center.x, center.y, 0xffc84d, 10, 185, 340);
          this._spawnShardBurst(center.x, center.y, spec.particleHex || 0xffc84d, 16, 175);
          this.cameras.main.shake(165, 0.0074);
        });
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            addCell(b.row + dr, b.col + dc, boomAt);
          }
        }
      } else if (b.special === SPECIAL_TYPES.COLOR) {
        label = 'Color Zap!';
        this.time.delayedCall(baseDelay, () => {
          this.soundMgr.playColorZap();
          this._dimBoardForSpecial(380, 0.6, 0x070a24);
          this._spawnLightRays(center.x, center.y, 0xfff08a, 12, 260, 420);
          this.cameras.main.shake(165, 0.007);
        });
        const targetColor = this._mostAbundantColor();
        const tSpec = JEWEL_TYPES[targetColor] || JEWEL_TYPES[0];
        let hitIdx = 0;
        for (let r = 0; r < this.level.rows; r += 1) {
          for (let c = 0; c < this.level.cols; c += 1) {
            if (this.engine.isMatchable(r, c) && this.engine.grid[r][c] === targetColor) {
              const tc = this._cellCenter(r, c);
              const zapAt = baseDelay + Math.min(130, hitIdx * 16);
              const popAt = baseDelay + Math.min(280, 115 + hitIdx * 18);
              const idxCopy = hitIdx;
              this.time.delayedCall(zapAt, () => {
                this._spawnLightningBolt(center.x, center.y, tc.x, tc.y, tSpec.lightHex);
                this._pulseTargetGlow(tc.x, tc.y, tSpec.lightHex, Math.max(55, popAt - zapAt));
              });
              this.time.delayedCall(popAt, () => this.soundMgr.playColorPop(idxCopy));
              addCell(r, c, popAt);
              hitIdx += 1;
            }
          }
        }
      }
    }

    return label;
  }

  _executeClearWave(
    clearSet,
    bombSpawns,
    chainCombo,
    baseEarned,
    maxCluster,
    blastLabel,
    pullTargets = null,
    cellDelays = null
  ) {
    const runId = this.runId;
    const touchedCols = new Set();
    const hitChests = new Set();
    const hitMoss = new Set();
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    clearSet.forEach(({ col }) => touchedCols.add(col));
    touchedCols.forEach((c) => {
      this.colBusy[c] += 1;
    });
    this.activeOps += 1;

    if (this.selected && touchedCols.has(this.selected.col)) {
      this._clearSelection();
    }

    let extraTiles = 0;
    let maxDelay = 0;
    const hasSpawns = bombSpawns.size > 0;
    if (hasSpawns) maxDelay = Math.max(maxDelay, 130);

    clearSet.forEach(({ row, col }) => {
      const key = this._cellKey(row, col);
      const center = this._cellCenter(row, col);
      const val = this.engine.grid[row][col];
      const delayMs = cellDelays ? (cellDelays.get(key) || 0) : 0;
      if (delayMs > maxDelay) maxDelay = delayMs;

      if (val >= 0) {
        this.collectedByType[val] = (this.collectedByType[val] || 0) + 1;
        extraTiles += 1;
      }

      // Break Ice layer (thin frost or double ice) with shattering crystal shards
      if (this.engine.ice[row][col] > 0) {
        this.engine.ice[row][col] -= 1;
        this.clearedIce += 1;
        const iceImg = this.iceSprites[row][col];
        if (this.engine.ice[row][col] <= 0 && iceImg) {
          this.iceSprites[row][col] = null;
          this.time.delayedCall(delayMs, () => {
            this._spawnColorBurst(center.x, center.y, 0x9ef0ff);
            this._spawnShardBurst(center.x, center.y, 0xa8f4ff, 8, 112);
            const now = performance.now();
            if (now - this.lastIceShatterMs > 65) {
              this.lastIceShatterMs = now;
              this.soundMgr.playIceShatter(true);
            }
            if (iceImg.scene) iceImg.destroy();
          });
        } else if (iceImg) {
          this.time.delayedCall(delayMs, () => {
            if (iceImg.scene) {
              iceImg.setTexture(ASSET_KEYS.ice1);
              this.tweens.add({ targets: iceImg, scale: { from: iceImg.scaleX * 1.12, to: iceImg.scaleX }, duration: 110, ease: 'Quad.easeOut' });
            }
            this._spawnColorBurst(center.x, center.y, 0xbef5ff);
            this._spawnShardBurst(center.x, center.y, 0xd8faff, 5, 86);
            const now = performance.now();
            if (now - this.lastIceShatterMs > 65) {
              this.lastIceShatterMs = now;
              this.soundMgr.playIceShatter(false);
            }
          });
        }
      }

      // Break Iron Chain Lock with metallic shards
      if (this.engine.locks[row][col] > 0) {
        this.engine.locks[row][col] = 0;
        this.brokenLocks += 1;
        const lockImg = this.lockSprites[row][col];
        if (lockImg) {
          this.lockSprites[row][col] = null;
          this.time.delayedCall(delayMs, () => {
            this._spawnColorBurst(center.x, center.y, 0xd8e2f0);
            this._spawnShardBurst(center.x, center.y, 0xcad6e6, 7, 102);
            if (lockImg.scene) lockImg.destroy();
          });
        }
      }

      // Clear Wild Moss directly underneath
      if (this.engine.moss[row][col] > 0 && !hitMoss.has(key)) {
        hitMoss.add(key);
        this._clearMossAt(row, col);
      }

      // If this cell IS a chest caught directly inside a blast wave, damage it once and ALWAYS skip jewel removal!
      if (val === CELL_TYPES.CHEST || val === CELL_TYPES.HEAVY_CHEST) {
        if (!hitChests.has(key)) {
          hitChests.add(key);
          const opened = this._damageChestAt(row, col);
          if (opened && !touchedCols.has(col)) {
            touchedCols.add(col);
            this.colBusy[col] += 1;
          }
        }
        return; // Never destroy chest sprite like a jewel, even if a neighbor already hit it in this wave
      }

      // Skip empty/stone/crown cells (including chests already opened earlier in this wave)
      if (val === CELL_TYPES.STONE || val === CELL_TYPES.CROWN || val === null) {
        return;
      }

      // Orthogonal neighbors for Chests, Wild Moss & reactive Stone dust chips
      dirs.forEach(([dr, dc]) => {
        const nr = row + dr;
        const nc = col + dc;
        if (!this.engine.isActive(nr, nc)) return;
        const nKey = this._cellKey(nr, nc);

        if (
          (this.engine.grid[nr][nc] === CELL_TYPES.CHEST || this.engine.grid[nr][nc] === CELL_TYPES.HEAVY_CHEST) &&
          !hitChests.has(nKey)
        ) {
          hitChests.add(nKey);
          const opened = this._damageChestAt(nr, nc);
          if (opened && !touchedCols.has(nc)) {
            touchedCols.add(nc);
            this.colBusy[nc] += 1;
          }
        }

        if (this.engine.grid[nr][nc] === CELL_TYPES.STONE && blastLabel) {
          const sc = this._cellCenter(nr, nc);
          this._spawnShardBurst(sc.x, sc.y, 0x9aa4b2, 4, 72);
        }

        if (this.engine.moss[nr][nc] > 0 && !hitMoss.has(nKey)) {
          hitMoss.add(nKey);
          this._clearMossAt(nr, nc);
        }
      });

      // If a brand-new bomb spawns at this exact cell, upgrade it in place after gems fly into it!
      if (bombSpawns.has(key)) {
        const info = bombSpawns.get(key);
        const oldSp = this.sprites[row][col];
        if (oldSp) {
          this._detachSpecialFx(oldSp);
          this.tweens.killTweensOf(oldSp);
          oldSp.destroy();
        }
        if (info.special === SPECIAL_TYPES.COLOR) {
          this.engine.grid[row][col] = CELL_TYPES.COLOR_BOMB;
          this.engine.specials[row][col] = SPECIAL_TYPES.NONE;
        } else {
          this.engine.grid[row][col] = info.jewelType;
          this.engine.specials[row][col] = info.special;
        }
        const newSp = this._createCellSprite(this.engine.grid[row][col], row, col, center.x, center.y);
        this.sprites[row][col] = newSp;
        if (newSp) {
          const targetScale = newSp.getData('baseScale') || JEWEL_BASE_SCALE;
          newSp.setScale(targetScale * 0.12).setAlpha(0);
          this.time.delayedCall(120, () => {
            if (runId !== this.runId || !newSp.active || !newSp.scene) return;
            newSp.setAlpha(1);
            this.tweens.add({ targets: newSp, scale: targetScale, duration: 210, ease: 'Back.easeOut' });
            this._spawnRing(center.x, center.y, 0xfff5aa, 2.2);
            const flash = this._acquireFromPool(this.glowPool, ASSET_KEYS.glow);
            flash.setPosition(center.x, center.y).setScale(0.5).setTint(0xffffff).setAlpha(0.95);
            this.tweens.add({
              targets: flash,
              scale: 1.85,
              alpha: 0,
              duration: 210,
              ease: 'Cubic.easeOut',
              onComplete: () => this._releaseToPool(flash),
            });
            this.soundMgr.playBombCreate();
          });
        }
        return;
      }

      // Skip stone/crown/chest safely
      if (
        val === CELL_TYPES.STONE ||
        val === CELL_TYPES.CROWN ||
        val === CELL_TYPES.CHEST ||
        val === CELL_TYPES.HEAVY_CHEST ||
        val === null
      ) {
        return;
      }

      const jewelSpec = JEWEL_TYPES[val] || JEWEL_TYPES[0];
      const sprite = this.sprites[row][col];
      this.sprites[row][col] = null;
      this.engine.grid[row][col] = null;
      this.engine.specials[row][col] = SPECIAL_TYPES.NONE;

      // Creation pull-in: matched gems fly into the newly forged special bomb!
      const pullTo = pullTargets ? pullTargets.get(key) : null;
      if (pullTo && sprite) {
        this._detachSpecialFx(sprite);
        this.tweens.killTweensOf(sprite);
        const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
        this.tweens.add({
          targets: sprite,
          x: pullTo.x,
          y: pullTo.y,
          scale: baseScale * 0.24,
          alpha: 0.35,
          duration: 122,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (sprite.scene) sprite.destroy();
          },
        });
        return;
      }

      const perTileScore = Math.round(
        (maxCluster >= 5 ? 25 : maxCluster === 4 ? 15 : 10) *
          (1 + Math.max(0, chainCombo - 1) * 0.5)
      );
      const doPop = () => {
        this._spawnColorBurst(center.x, center.y, jewelSpec.particleHex);
        if (chainCombo >= 2 || maxCluster >= 4 || blastLabel) {
          this._spawnShardBurst(center.x, center.y, jewelSpec.particleHex, 4, 88);
        }
        this._spawnTileScore(center.x, center.y, perTileScore, chainCombo);
        if (!sprite || !sprite.scene) return;
        this._detachSpecialFx(sprite);
        this.tweens.killTweensOf(sprite);
        const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
        this.tweens.add({
          targets: sprite,
          scale: baseScale * 1.22,
          duration: 34,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (!sprite.scene) return;
            this.tweens.add({
              targets: sprite,
              scale: 0,
              alpha: 0,
              angle: Phaser.Math.Between(-24, 24),
              duration: Math.max(54, TIMINGS.popMs - 34),
              ease: 'Quad.easeIn',
              onComplete: () => {
                if (sprite.scene) sprite.destroy();
              },
            });
          },
        });
      };

      if (delayMs > 0) {
        this.time.delayedCall(delayMs, doPop);
      } else {
        doPop();
      }
    });

    const waveScore = baseEarned + (blastLabel ? extraTiles * 25 : 0);
    this.score += waveScore;
    this._refreshGoalHud();
    this.soundMgr.playMatch(chainCombo, maxCluster);
    if (chainCombo >= 2) {
      this.soundMgr.playComboAccent(chainCombo);
      const flashCol =
        chainCombo >= 5 ? 0xff7ae0 : chainCombo === 4 ? 0xffa83b : chainCombo === 3 ? 0xffcf4d : 0xffe994;
      const flashAlpha = Math.min(0.3, 0.1 + (chainCombo - 1) * 0.05);
      this._triggerScreenFlash(flashCol, flashAlpha, Math.min(320, 180 + chainCombo * 26));
      if (chainCombo >= 3) {
        const boardCx = BOARD_CONFIG.originX + BOARD_CONFIG.innerSize / 2;
        const boardCy = BOARD_CONFIG.originY + BOARD_CONFIG.innerSize / 2;
        this._spawnLightRays(boardCx, boardCy, flashCol, Math.min(14, 8 + chainCombo), 340, 440);
      }
    }

    // Expressive combo & blast messages!
    if (blastLabel) {
      this._showToast(getBombLabel(blastLabel));
      if (chainCombo >= 2) {
        this.cameras.main.shake(125, Math.min(0.007, 0.002 * chainCombo));
      }
    } else if (chainCombo >= 2) {
      const label =
        chainCombo >= 5
          ? t('game.combos.unstoppable', { n: chainCombo })
          : chainCombo === 4
            ? t('game.combos.amazing')
            : chainCombo === 3
              ? t('game.combos.super')
              : t('game.combos.combo2');
      this._showToast(label);
      this.cameras.main.shake(Math.min(200, 100 + chainCombo * 18), Math.min(0.0072, 0.0021 * chainCombo));
    } else if (bombSpawns.size > 0) {
      const firstBomb = Array.from(bombSpawns.values())[0];
      const msg =
        firstBomb.special === SPECIAL_TYPES.COLOR
          ? t('game.bombs.colorBomb')
          : firstBomb.special === SPECIAL_TYPES.AREA
            ? t('game.bombs.areaBomb')
            : t('game.bombs.lineBomb');
      this._showToast(msg);
      this.cameras.main.shake(105, 0.0034);
    } else if (maxCluster >= 5) {
      this._showToast(t('game.combos.brilliant'));
      this.cameras.main.shake(120, 0.004);
      const boardCx = BOARD_CONFIG.originX + BOARD_CONFIG.innerSize / 2;
      const boardCy = BOARD_CONFIG.originY + BOARD_CONFIG.innerSize / 2;
      this._spawnLightRays(boardCx, boardCy, 0xffe46b, 10, 260, 380);
    } else if (maxCluster === 4) {
      this._showToast(t('game.combos.great'));
      this.cameras.main.shake(85, 0.0022);
    }

    this.time.delayedCall(Math.min(420, maxDelay) + TIMINGS.popMs, () => {
      if (runId !== this.runId || !this.sys || !this.sys.isActive()) return;
      this._applyGravityForColumns(touchedCols, chainCombo);
    });
  }

  _applyHammerAt(row, col) {
    this.activeBooster = null;
    progressStore.consumeBooster(BOOSTER_TYPES.HAMMER);
    this._refreshBoosterHud();
    if (this.swipeHintText) this.swipeHintText.setVisible(false);

    const val = this.engine.grid[row][col];
    if (val === CELL_TYPES.STONE || val === CELL_TYPES.CROWN || val === null) {
      progressStore.addBooster(BOOSTER_TYPES.HAMMER, 1); // Refund if tapped unsmashable block
      this._refreshBoosterHud();
      this.soundMgr.playInvalid();
      return;
    }

    this.hasSwappedOnce = true;
    this.soundMgr.playHammerSmash();
    const center = this._cellCenter(row, col);
    this._spawnRing(center.x, center.y, 0xffe066, 1.8);
    this._spawnShardBurst(center.x, center.y, 0xffe066, 8, 120);
    this.cameras.main.shake(105, 0.0045);

    const clearSet = new Map();
    const cellDelays = new Map();
    const key = this._cellKey(row, col);
    clearSet.set(key, { row, col });
    const sp = this.engine.getSpecial(row, col);
    const bombQueue = [];
    const triggered = new Set();
    if (sp !== SPECIAL_TYPES.NONE) {
      triggered.add(key);
      bombQueue.push({ row, col, special: sp, color: val });
    }
    const label = bombQueue.length > 0 ? this._expandBombQueue(bombQueue, triggered, clearSet, cellDelays) : t('game.bombs.smash');
    this._executeClearWave(clearSet, new Map(), 1, 80, 3, label, null, cellDelays);
  }

  /**
   * Bright laser beam + moving laser head sweeping outward in both directions from origin cell.
   */
  _spawnSweepingLaser(row, col, isHorizontal, tintHex, thickness = 1.0, stepMs = 25) {
    const center = this._cellCenter(row, col);
    const beamX = isHorizontal ? BOARD_CONFIG.originX + BOARD_CONFIG.innerSize / 2 : center.x;
    const beamY = isHorizontal ? center.y : BOARD_CONFIG.originY + BOARD_CONFIG.innerSize / 2;

    // Outer radiant colored beam
    const beam = this.add.image(beamX, beamY, ASSET_KEYS.beam);
    beam.setBlendMode('ADD').setTint(tintHex);
    beam.setDisplaySize(BOARD_CONFIG.innerSize + 64, 72 * thickness);
    if (!isHorizontal) beam.setAngle(90);
    const fullScaleY = beam.scaleY;
    beam.setAlpha(0.95);
    this.fxContainer.add(beam);

    // Blazing white inner core beam
    const core = this.add.image(beamX, beamY, ASSET_KEYS.beam);
    core.setBlendMode('ADD').setTint(0xffffff);
    core.setDisplaySize(BOARD_CONFIG.innerSize + 64, 24 * thickness);
    if (!isHorizontal) core.setAngle(90);
    const coreFullScaleY = core.scaleY;
    core.setAlpha(0.98);
    this.fxContainer.add(core);

    // Sweeping comet heads traveling from origin to both ends of the row/column
    const minCoord = isHorizontal ? BOARD_CONFIG.originX - 12 : BOARD_CONFIG.originY - 12;
    const maxCoord = isHorizontal
      ? BOARD_CONFIG.originX + BOARD_CONFIG.innerSize + 12
      : BOARD_CONFIG.originY + BOARD_CONFIG.innerSize + 12;
    const spanCells = isHorizontal
      ? Math.max(col, this.level.cols - 1 - col)
      : Math.max(row, this.level.rows - 1 - row);
    const sweepDur = Math.max(120, spanCells * stepMs + 40);

    [minCoord, maxCoord].forEach((dest) => {
      const head = this._acquireFromPool(this.glowPool, ASSET_KEYS.glow);
      head.setPosition(center.x, center.y).setScale(0.95 * thickness).setTint(0xffffff).setAlpha(1);
      this.tweens.add({
        targets: head,
        x: isHorizontal ? dest : center.x,
        y: isHorizontal ? center.y : dest,
        duration: sweepDur,
        ease: 'Quad.easeOut',
        onComplete: () => this._releaseToPool(head),
      });
    });

    // Pooled sparks sprayed along the beam path
    for (let i = 0; i < 10; i += 1) {
      const frac = i / 9;
      const sx = isHorizontal ? minCoord + (maxCoord - minCoord) * frac : center.x + Phaser.Math.Between(-10, 10);
      const sy = isHorizontal ? center.y + Phaser.Math.Between(-10, 10) : minCoord + (maxCoord - minCoord) * frac;
      const sp = this._acquireFromPool(this.sparklePool, ASSET_KEYS.sparkle);
      sp.setPosition(sx, sy).setScale(Phaser.Math.FloatBetween(0.28, 0.5)).setTint(i % 2 === 0 ? 0xffffff : tintHex).setAlpha(1);
      this.tweens.add({
        targets: sp,
        x: sx + (isHorizontal ? Phaser.Math.Between(-16, 16) : Phaser.Math.Between(-42, 42)),
        y: sy + (isHorizontal ? Phaser.Math.Between(-42, 42) : Phaser.Math.Between(-16, 16)),
        scale: 0,
        alpha: 0,
        duration: Phaser.Math.Between(220, 340),
        ease: 'Cubic.easeOut',
        onComplete: () => this._releaseToPool(sp),
      });
    }

    this.tweens.add({
      targets: beam,
      scaleY: fullScaleY * 0.08,
      alpha: 0,
      duration: sweepDur + 140,
      delay: 35,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (beam.scene) beam.destroy();
      },
    });
    this.tweens.add({
      targets: core,
      scaleY: coreFullScaleY * 0.05,
      alpha: 0,
      duration: sweepDur + 95,
      delay: 25,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (core.scene) core.destroy();
      },
    });
  }

  _spawnChargeHalo(x, y, tintHex, durationMs = 115, scaleMult = 1.25) {
    const glow = this._acquireFromPool(this.glowPool, ASSET_KEYS.glow);
    glow.setPosition(x, y).setScale(0.38).setTint(tintHex).setAlpha(0.85);
    this.tweens.add({
      targets: glow,
      scale: 1.55 * scaleMult,
      alpha: 0.25,
      duration: durationMs,
      ease: 'Quad.easeIn',
      onComplete: () => this._releaseToPool(glow),
    });
  }

  _pulseTargetGlow(x, y, tintHex, durationMs = 100) {
    const glow = this._acquireFromPool(this.glowPool, ASSET_KEYS.glow);
    glow.setPosition(x, y).setScale(0.55).setTint(tintHex).setAlpha(0.95);
    this.tweens.add({
      targets: glow,
      scale: 1.25,
      alpha: 0,
      duration: Math.max(85, durationMs),
      ease: 'Cubic.easeOut',
      onComplete: () => this._releaseToPool(glow),
    });
  }

  /**
   * Branching multi-segment electric lightning bolt with secondary side forks.
   */
  _spawnLightningBolt(x1, y1, x2, y2, tintHex) {
    const g = this.add.graphics();
    g.setBlendMode('ADD');
    this.fxContainer.add(g);

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const segments = Math.max(5, Math.min(9, Math.round(dist / 46)));
    const nx = dist > 0.1 ? -dy / dist : 0;
    const ny = dist > 0.1 ? dx / dist : 1;

    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i += 1) {
      const f = i / segments;
      const jitter = (Math.random() - 0.5) * 32;
      pts.push({ x: x1 + dx * f + nx * jitter, y: y1 + dy * f + ny * jitter });
    }
    pts.push({ x: x2, y: y2 });

    // Generate 1-2 branching side forks off middle joints
    const branches = [];
    for (let i = 1; i < pts.length - 1; i += 1) {
      if (Math.random() < 0.45 && branches.length < 2) {
        const sign = Math.random() < 0.5 ? -1 : 1;
        const p0 = pts[i];
        const bLen = Phaser.Math.Between(24, 52);
        const dirAngle = Math.atan2(dy, dx) + sign * Phaser.Math.FloatBetween(0.45, 0.95);
        const p1 = { x: p0.x + Math.cos(dirAngle) * bLen * 0.52, y: p0.y + Math.sin(dirAngle) * bLen * 0.52 };
        const p2 = {
          x: p0.x + Math.cos(dirAngle + sign * 0.25) * bLen,
          y: p0.y + Math.sin(dirAngle + sign * 0.25) * bLen,
        };
        branches.push([p0, p1, p2]);
      }
    }

    // Outer colored glow stroke
    g.lineStyle(11, tintHex, 0.52);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();

    // Inner bright electric core
    g.lineStyle(3.6, 0xffffff, 0.99);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();

    // Side branches
    branches.forEach(([p0, p1, p2]) => {
      g.lineStyle(5.5, tintHex, 0.46);
      g.beginPath();
      g.moveTo(p0.x, p0.y);
      g.lineTo(p1.x, p1.y);
      g.lineTo(p2.x, p2.y);
      g.strokePath();

      g.lineStyle(1.8, 0xffffff, 0.9);
      g.beginPath();
      g.moveTo(p0.x, p0.y);
      g.lineTo(p1.x, p1.y);
      g.lineTo(p2.x, p2.y);
      g.strokePath();
    });

    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 260,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (g.scene) g.destroy();
      },
    });
  }

  /**
   * Flying faceted debris shards for Area Bomb, Supernova, Vault Wipe, chests, ice, and stones.
   */
  _spawnShardBurst(x, y, tintHex, count = 10, maxRadius = 150) {
    let spawned = 0;
    for (let i = 0; i < count; i += 1) {
      // Cap total shard pool size for rock-solid 60fps on low-end phones during chain reactions
      const hasFree = this.shardPool.some((s) => !s.active && s.scene);
      if (!hasFree && this.shardPool.length >= 96) break;
      const sh = this._acquireFromPool(this.shardPool, ASSET_KEYS.shard);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.25, 0.25);
      const dist = Phaser.Math.Between(Math.round(maxRadius * 0.45), maxRadius);
      const startAngle = Phaser.Math.Between(0, 360);
      sh.setPosition(x, y)
        .setScale(Phaser.Math.FloatBetween(0.32, 0.62))
        .setTint(i % 3 === 0 ? 0xffffff : tintHex)
        .setAngle(startAngle)
        .setAlpha(1);

      this.tweens.add({
        targets: sh,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + Phaser.Math.Between(18, 46),
        angle: startAngle + Phaser.Math.Between(-240, 240),
        scale: 0.08,
        alpha: 0,
        duration: Phaser.Math.Between(300, 460),
        ease: 'Cubic.easeOut',
        onComplete: () => this._releaseToPool(sh),
      });
      spawned += 1;
    }
    return spawned;
  }

  _spawnLineBeam(row, col, isHorizontal, tintHex, thickness = 1.0) {
    this._spawnSweepingLaser(row, col, isHorizontal, tintHex, thickness, 24);
  }

  _spawnZapBeam(x1, y1, x2, y2, tintHex) {
    this._spawnLightningBolt(x1, y1, x2, y2, tintHex);
  }

  _dimBoardForSpecial(durationMs = 400, peakAlpha = 0.62, tintHex = 0x090b22) {
    if (!this.boardDimmer) return;
    this.tweens.killTweensOf(this.boardDimmer);
    this.boardDimmer.setFillStyle(tintHex, 1);
    this.tweens.add({
      targets: this.boardDimmer,
      alpha: peakAlpha,
      duration: 95,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (!this.boardDimmer || !this.boardDimmer.scene) return;
        this.tweens.add({
          targets: this.boardDimmer,
          alpha: 0,
          duration: Math.max(180, durationMs - 95),
          delay: 95,
          ease: 'Cubic.easeOut',
        });
      },
    });
  }

  _spawnLightRays(x, y, tintHex = 0xffe46b, rayCount = 12, radius = 280, durationMs = 460) {
    const rays = this.add.graphics();
    rays.setPosition(x, y).setBlendMode('ADD').setAlpha(0.75).setScale(0.35);
    rays.fillStyle(tintHex, 0.55);
    const step = (Math.PI * 2) / rayCount;
    for (let i = 0; i < rayCount; i += 1) {
      const a = i * step;
      const spread = step * 0.22;
      rays.fillTriangle(
        0,
        0,
        Math.cos(a - spread) * radius,
        Math.sin(a - spread) * radius,
        Math.cos(a + spread) * radius,
        Math.sin(a + spread) * radius
      );
    }
    this.fxContainer.add(rays);
    this.tweens.add({
      targets: rays,
      scale: 1.28,
      angle: Phaser.Math.Between(18, 34),
      alpha: 0,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (rays.scene) rays.destroy();
      },
    });
  }

  _flyCrownToGoal(startX, startY) {
    const crownWidget = (this.goalWidgets || []).find((w) => w.goal.type === 'crown');
    let targetX = VIEWPORT.centerX;
    let targetY = VIEWPORT.safeTop + 70;
    if (crownWidget && crownWidget.icon && crownWidget.icon.active) {
      const m = crownWidget.icon.getWorldTransformMatrix();
      targetX = m.tx;
      targetY = m.ty;
    }

    const flyer = this.add.image(startX, startY, ASSET_KEYS.crown).setDisplaySize(54, 54).setDepth(32);
    const midX = (startX + targetX) * 0.5 + (startX < targetX ? -40 : 40);
    const midY = Math.min(startY, targetY) - 85;
    const state = { t: 0 };

    this.tweens.add({
      targets: state,
      t: 1,
      duration: 520,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        if (!flyer.scene) return;
        const tVal = state.t;
        const inv = 1 - tVal;
        flyer.x = inv * inv * startX + 2 * inv * tVal * midX + tVal * tVal * targetX;
        flyer.y = inv * inv * startY + 2 * inv * tVal * midY + tVal * tVal * targetY;
        flyer.setScale(Phaser.Math.Linear(0.36, 0.24, tVal));
        flyer.setAngle(Math.sin(tVal * Math.PI) * 18);
      },
      onComplete: () => {
        this._spawnRing(targetX, targetY, 0xffe45c, 1.35);
        this._spawnColorBurst(targetX, targetY, 0xffe45c);
        if (crownWidget && crownWidget.icon && crownWidget.icon.active) {
          const baseS = crownWidget.icon.scaleX;
          this.tweens.add({
            targets: crownWidget.icon,
            scale: { from: baseS * 1.4, to: baseS },
            duration: 240,
            ease: 'Back.easeOut',
          });
        }
        if (flyer.scene) flyer.destroy();
      },
    });
  }

  _triggerScreenFlash(tintHex, peakAlpha = 0.35, duration = 240) {
    if (!this.screenFlash) return;
    this.tweens.killTweensOf(this.screenFlash);
    this.screenFlash.setFillStyle(tintHex, 1).setAlpha(peakAlpha);
    this.tweens.add({
      targets: this.screenFlash,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
    });
  }

  _damageChestAt(r, c) {
    if (!this.engine || !this.engine.inBounds(r, c)) return false;
    const cellVal = this.engine.grid[r][c];
    if (cellVal !== CELL_TYPES.CHEST && cellVal !== CELL_TYPES.HEAVY_CHEST) return false;

    const isHeavy = cellVal === CELL_TYPES.HEAVY_CHEST;
    const prevHp = this.engine.chestHp[r][c] > 0 ? this.engine.chestHp[r][c] : (isHeavy ? 3 : 2);
    this.engine.chestHp[r][c] = Math.max(0, prevHp - 1);
    const hp = this.engine.chestHp[r][c];
    const sprite = this.sprites[r][c];
    const center = this._cellCenter(r, c);
    const splinterColor = isHeavy ? 0xbec8d9 : 0xc97b36;
    const now = performance.now();

    if (hp <= 0) {
      this.engine.grid[r][c] = null;
      this.engine.specials[r][c] = SPECIAL_TYPES.NONE;
      this.engine.chestHp[r][c] = 0;
      this.sprites[r][c] = null;
      this.openedChests += 1;
      this.score += 180;
      if (now - this.lastChestCrackMs > 70) {
        this.lastChestCrackMs = now;
        this.soundMgr.playChestCrack(true);
      }
      this._spawnColorBurst(center.x, center.y, 0xffdc4d);
      this._spawnShardBurst(center.x, center.y, splinterColor, 14, 155);
      this._spawnShardBurst(center.x, center.y, 0xffe46b, 6, 120);
      this._spawnRing(center.x, center.y, 0xffe46b, 1.75);
      this._spawnFloatingScore(center.x, center.y, '+180', true);
      this.cameras.main.shake(110, 0.0042);
      if (sprite && sprite.scene) {
        this.tweens.killTweensOf(sprite);
        this.tweens.add({
          targets: sprite,
          scale: sprite.scaleX * 1.18,
          duration: 45,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (!sprite.scene) return;
            this.tweens.add({
              targets: sprite,
              scale: 0,
              alpha: 0,
              angle: Phaser.Math.Between(-18, 18),
              duration: 130,
              ease: 'Back.easeIn',
              onComplete: () => {
                if (sprite.scene) sprite.destroy();
              },
            });
          },
        });
      }
      return true;
    }

    if (now - this.lastChestCrackMs > 70) {
      this.lastChestCrackMs = now;
      this.soundMgr.playChestCrack(false);
    }
    if (sprite && sprite.scene) {
      const nextKey = isHeavy
        ? hp === 2
          ? ASSET_KEYS.heavyChest2
          : ASSET_KEYS.heavyChest1
        : ASSET_KEYS.chest1;
      this.tweens.killTweensOf(sprite);
      sprite.setPosition(center.x, center.y);
      sprite.setTexture(nextKey);
      this.tweens.add({
        targets: sprite,
        x: center.x + 6,
        duration: 42,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
          if (sprite.scene) sprite.setX(center.x);
        },
      });
    }
    this._spawnColorBurst(center.x, center.y, 0xffc64d);
    this._spawnShardBurst(center.x, center.y, splinterColor, 7, 108);
    return false;
  }

  _clearMossAt(r, c) {
    this.engine.moss[r][c] = 0;
    this.mossClearedThisTurn = true;
    const mossImg = this.mossSprites[r][c];
    const center = this._cellCenter(r, c);
    this._spawnColorBurst(center.x, center.y, 0x62ed68);
    if (mossImg) {
      this.mossSprites[r][c] = null;
      this.tweens.add({
        targets: mossImg,
        scale: 0,
        alpha: 0,
        duration: 120,
        onComplete: () => {
          if (mossImg.scene) mossImg.destroy();
        },
      });
    }
  }

  _applyGravityForColumns(touchedCols, chainCombo) {
    const runId = this.runId;
    let pending = 0;
    const busyCols = new Set(touchedCols);

    const finishAllCols = () => {
      if (runId !== this.runId || !this.sys || !this.sys.isActive()) return;
      // Check if any Golden Crowns reached the bottom active row (including after horizontal swaps!)
      const crownExitCols = new Set();
      for (let c = 0; c < this.level.cols; c += 1) {
        if (!busyCols.has(c) && this.colBusy[c] > 0) continue;
        const bottom = this.engine.bottomActiveRow(c);
        if (bottom !== -1 && this.engine.isCrown(bottom, c)) {
          const sp = this.sprites[bottom][c];
          const center = this._cellCenter(bottom, c);
          this.engine.grid[bottom][c] = null;
          this.sprites[bottom][c] = null;
          this.droppedCrowns += 1;
          this.score += 300;
          crownExitCols.add(c);
          this.soundMgr.playCrownCollect();
          this._spawnRing(center.x, center.y, 0xffe45c, 1.85);
          this._spawnColorBurst(center.x, center.y, 0xffe45c);
          this._spawnShardBurst(center.x, center.y, 0xffe45c, 8, 120);
          this._spawnFloatingScore(center.x, center.y, '+300', true);
          this._flyCrownToGoal(center.x, center.y);
          this._refreshGoalHud();

          if (sp && sp.scene) {
            sp.destroy();
          }
        }
      }

      if (crownExitCols.size > 0) {
        // Keep colBusy strictly balanced: release non-exiting busyCols and acquire any newly exiting cols
        busyCols.forEach((c) => {
          if (!crownExitCols.has(c)) this.colBusy[c] = Math.max(0, this.colBusy[c] - 1);
        });
        crownExitCols.forEach((c) => {
          if (!busyCols.has(c)) this.colBusy[c] += 1;
        });
        this._applyGravityForColumns(crownExitCols, chainCombo);
        return;
      }

      busyCols.forEach((c) => {
        this.colBusy[c] = Math.max(0, this.colBusy[c] - 1);
      });
      this.activeOps = Math.max(0, this.activeOps - 1);

      const nextMatches = this._findReadyMatches();
      if (nextMatches.length > 0) {
        this._resolveMatches(nextMatches, chainCombo + 1);
      } else {
        this._checkSettled();
      }
    };

    const scheduleFastFall = (sprite, dist, targetY, colIndex) => {
      pending += 1;
      const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
      const duration = Phaser.Math.Clamp(
        TIMINGS.fallMinMs + dist * TIMINGS.fallPerCellMs,
        TIMINGS.fallMinMs,
        TIMINGS.fallMaxMs
      );

      // Subtle vertical stretch while falling rapidly
      if (dist >= 2 && sprite.active) {
        sprite.setScale(baseScale * 0.9, baseScale * 1.12);
      }

      this.tweens.add({
        targets: sprite,
        y: targetY,
        duration,
        delay: (colIndex % 4) * TIMINGS.fallStaggerMs,
        ease: 'Quad.easeIn',
        onUpdate: () => {
          this._applyBoardClipToSprite(sprite);
        },
        onComplete: () => {
          if (sprite && sprite.active) {
            sprite.setVisible(true);
            sprite.setCrop();
          }
          this.soundMgr.playLand();
          this._smallBounceLand(sprite, targetY, dist);
          pending -= 1;
          if (pending <= 0) finishAllCols();
        },
      });
    };

    const scheduleLeggedFall = (sprite, legs, colIndex) => {
      if (!legs || legs.length === 0) return;
      pending += 1;
      const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
      const isRev = Boolean(this.engine.reverseGravity);
      const startDelay = (colIndex % 4) * TIMINGS.fallStaggerMs;
      let totalDist = 0;

      const finishSprite = (finalY) => {
        if (sprite && sprite.active) {
          sprite.setVisible(true);
          sprite.setAlpha(1);
          sprite.setCrop();
        }
        this.soundMgr.playLand();
        this._smallBounceLand(sprite, finalY, Math.max(1, totalDist));
        pending -= 1;
        if (pending <= 0) finishAllCols();
      };

      const runLeg = (idx, isFirst) => {
        if (runId !== this.runId || !sprite || !sprite.active) {
          pending -= 1;
          if (pending <= 0) finishAllCols();
          return;
        }
        const leg = legs[idx];
        const isLast = idx === legs.length - 1;
        const fromPt = this._cellCenter(leg.fromRow, leg.fromCol);
        let toPt = this._cellCenter(leg.toRow, leg.toCol);
        const legDist = Math.max(
          Math.abs(leg.toRow - leg.fromRow),
          Math.abs(leg.toCol - leg.fromCol)
        );
        totalDist += Math.max(1, legDist);

        // If emerging from a portal, teleport straight to the entry portal slit and pop open!
        if (leg.exitPortal) {
          const entryIsUpper = isRev;
          const entryPos = this._getPortalCoords(leg.exitPortal.row, leg.exitPortal.col, entryIsUpper);
          sprite.setPosition(entryPos.x, entryPos.y);
          sprite.setCrop();
          sprite.setVisible(true);
          sprite.setScale(baseScale * 0.56, baseScale * 0.14);
          sprite.setAlpha(0.32);
          this._spawnPortalFlash(leg.exitPortal.row, leg.exitPortal.col, entryIsUpper);

          const emergeDuration = Phaser.Math.Clamp(
            85 + legDist * TIMINGS.fallPerCellMs,
            95,
            TIMINGS.fallMaxMs
          );
          this.tweens.add({
            targets: sprite,
            x: toPt.x,
            y: toPt.y,
            scaleX: legDist >= 1 ? baseScale * 0.92 : baseScale,
            scaleY: legDist >= 1 ? baseScale * 1.1 : baseScale,
            alpha: 1,
            duration: emergeDuration,
            ease: legDist >= 1 ? 'Quad.easeIn' : 'Back.easeOut',
            onComplete: () => {
              if (isLast) {
                finishSprite(toPt.y);
              } else {
                runLeg(idx + 1, false);
              }
            },
          });
          return;
        }

        // If entering a portal, travel all the way to the exit portal slit and shrink in!
        if (leg.enterPortal) {
          const exitIsUpper = !isRev;
          const exitPos = this._getPortalCoords(leg.enterPortal.row, leg.enterPortal.col, exitIsUpper);
          toPt = exitPos;

          const travelDist = Math.max(
            0.5,
            Math.hypot(toPt.x - fromPt.x, toPt.y - fromPt.y) / BOARD_CONFIG.cellSize
          );
          const preDuration = Phaser.Math.Clamp(
            70 + travelDist * TIMINGS.fallPerCellMs,
            80,
            TIMINGS.fallMaxMs
          );

          if (travelDist >= 1.4 && !leg.isDiag && sprite.active) {
            sprite.setScale(baseScale * 0.92, baseScale * 1.08);
          }

          this.tweens.add({
            targets: sprite,
            x: toPt.x,
            y: toPt.y,
            scaleX: baseScale * 0.56,
            scaleY: baseScale * 0.1,
            alpha: 0.14,
            duration: preDuration,
            delay: isFirst ? startDelay : 0,
            ease: 'Quad.easeIn',
            onUpdate: () => {
              if (leg.fromRow < 0 || leg.fromRow >= this.level.rows) {
                this._applyBoardClipToSprite(sprite);
              }
            },
            onComplete: () => {
              this._spawnPortalFlash(leg.enterPortal.row, leg.enterPortal.col, exitIsUpper);
              if (isLast) {
                finishSprite(toPt.y);
              } else {
                runLeg(idx + 1, false);
              }
            },
          });
          return;
        }

        // Standard vertical or diagonal move leg (no portal crossing on this leg)
        const moveDuration = leg.isDiag
          ? Phaser.Math.Clamp(TIMINGS.fallMinMs + 28, 95, 165)
          : Phaser.Math.Clamp(
              TIMINGS.fallMinMs + legDist * TIMINGS.fallPerCellMs,
              TIMINGS.fallMinMs,
              TIMINGS.fallMaxMs
            );

        if (legDist >= 2 && !leg.isDiag && sprite.active) {
          sprite.setScale(baseScale * 0.9, baseScale * 1.12);
        }

        this.tweens.add({
          targets: sprite,
          x: toPt.x,
          y: toPt.y,
          duration: moveDuration,
          delay: isFirst ? startDelay : 0,
          ease: leg.isDiag ? 'Cubic.easeOut' : 'Quad.easeIn',
          onUpdate: () => {
            if (leg.fromRow < 0 || leg.fromRow >= this.level.rows) {
              this._applyBoardClipToSprite(sprite);
            }
          },
          onComplete: () => {
            if (isLast) {
              finishSprite(toPt.y);
            } else {
              runLeg(idx + 1, false);
            }
          },
        });
      };

      runLeg(0, true);
    };

    if (this.engine.hasPortals()) {
      const { moves, spawns, affectedCols } = this.engine.applyGravityAndRefillWithPortals(chainCombo);

      // Acquire colBusy symmetrically for any neighboring columns pulled via diagonal fill
      affectedCols.forEach((c) => {
        if (!busyCols.has(c)) {
          busyCols.add(c);
          this.colBusy[c] += 1;
        }
      });

      // Snapshot moving sprite references before mutating this.sprites so diagonal/cross-column
      // shifts never overwrite an unmoved sprite reference.
      const spriteMap = new Map();
      moves.forEach(({ fromRow, fromCol }) => {
        spriteMap.set(`${fromRow},${fromCol}`, this.sprites[fromRow][fromCol]);
        this.sprites[fromRow][fromCol] = null;
      });

      moves.forEach(({ fromRow, fromCol, toRow, toCol, legs }) => {
        const sprite = spriteMap.get(`${fromRow},${fromCol}`);
        this.sprites[toRow][toCol] = sprite || null;
        if (!sprite) return;
        scheduleLeggedFall(sprite, legs, toCol);
      });

      spawns.forEach(({ spawnRow, spawnCol, toRow, toCol, type, legs }) => {
        const start = this._cellCenter(spawnRow, spawnCol);
        const sprite = this._createCellSprite(type, toRow, toCol, start.x, start.y);
        this.sprites[toRow][toCol] = sprite;
        if (!sprite) return;
        this._applyBoardClipToSprite(sprite);
        scheduleLeggedFall(sprite, legs, toCol);
      });

      if (pending === 0) finishAllCols();
      return;
    }

    touchedCols.forEach((c) => {
      const { moves, spawns } = this.engine.applyGravityForColumn(c, chainCombo);

      moves.forEach(({ fromRow, col, toRow }) => {
        const sprite = this.sprites[fromRow][col];
        this.sprites[fromRow][col] = null;
        this.sprites[toRow][col] = sprite;
        if (!sprite) return;
        const target = this._cellCenter(toRow, col);
        scheduleFastFall(sprite, Math.abs(toRow - fromRow), target.y, col);
      });

      spawns.forEach(({ col, toRow, spawnRow, type }) => {
        const start = this._cellCenter(spawnRow, col);
        const target = this._cellCenter(toRow, col);
        const sprite = this._createCellSprite(type, toRow, col, start.x, start.y);
        this.sprites[toRow][col] = sprite;
        if (!sprite) return;
        this._applyBoardClipToSprite(sprite);
        scheduleFastFall(sprite, Math.abs(toRow - spawnRow), target.y, col);
      });
    });

    if (pending === 0) finishAllCols();
  }

  _smallBounceLand(sprite, targetY, fallDist = 1) {
    if (!sprite || !sprite.active) return;
    const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;
    const intensity = Math.min(1.5, 0.78 + fallDist * 0.14);
    const squashX = 1 + 0.14 * intensity;
    const squashY = Math.max(0.78, 1 - 0.14 * intensity);
    const bounceDy = (this.level && this.level.reverseGravity ? 1 : -1) * Math.round(5 + intensity * 4);

    this.tweens.add({
      targets: sprite,
      y: targetY + bounceDy,
      scaleX: baseScale * squashX,
      scaleY: baseScale * squashY,
      duration: 50,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (!sprite.active) return;
        this.tweens.add({
          targets: sprite,
          y: targetY,
          scaleX: baseScale * 0.95,
          scaleY: baseScale * 1.05,
          duration: 48,
          ease: 'Quad.easeInOut',
          onComplete: () => {
            if (!sprite.active) return;
            this.tweens.add({
              targets: sprite,
              scaleX: baseScale,
              scaleY: baseScale,
              duration: 52,
              ease: 'Quad.easeOut',
            });
          },
        });
      },
    });
  }

  _checkSettled() {
    if (this.activeOps > 0 || this.colBusy.some((v) => v > 0)) return;
    if (this._pendingBoardRelayout) {
      this._pendingBoardRelayout = false;
      this._relayoutBoard();
    }
    if (
      this.state === STATE.WIN ||
      this.state === STATE.LOSE ||
      this.state === STATE.BONUS ||
      this.state === STATE.SHUFFLING
    ) {
      return;
    }

    // Always resolve ALL remaining cascade matches before checking win or lose!
    const leftoverMatches = this._findReadyMatches();
    if (leftoverMatches.length > 0) {
      this._resolveMatches(leftoverMatches, 1);
      return;
    }

    // 1. Check Win FIRST (all goals completed -> unused moves convert to bonus points!)
    if (this._areAllGoalsMet()) {
      this._triggerWinSequence();
      return;
    }

    // 2. Wild Moss spreads 1 cell gently if the player didn't clear any moss this move
    const hasMossGoal = (this.level.goals || []).some((g) => g.type === 'moss');
    if (hasMossGoal && !this.mossClearedThisTurn && this.hasSwappedOnce) {
      this.mossClearedThisTurn = true;
      const grown = this.engine.spreadMossOneCell(16);
      if (grown) {
        const center = this._cellCenter(grown.row, grown.col);
        const mossImg = this.add.image(center.x, center.y, ASSET_KEYS.moss).setDisplaySize(74, 74).setAlpha(0).setScale(0.2);
        this.underLayer.add(mossImg);
        this.mossSprites[grown.row][grown.col] = mossImg;
        this.tweens.add({ targets: mossImg, scale: 74 / 160, alpha: 0.76, duration: 220, ease: 'Back.easeOut' });
        this._refreshGoalHud();
      }
    }

    // 3. Lose ONLY when moves or timer strictly reach 0 AFTER all cascades and ops have settled!
    const outOfBudget = this.level.isTimed ? this.timeLeft <= 0 : this.movesLeft <= 0;
    if (outOfBudget) {
      if (this.dailyTimerEvent) {
        this.dailyTimerEvent.remove(false);
        this.dailyTimerEvent = null;
      }
      this.state = STATE.LOSE;
      this._consumeLifeIfNeeded();
      this.soundMgr.playLose();
      this._showEndModal(false);
      return;
    }

    // 4. Deadlock check (never lose while moves remain — reshuffle cleanly!)
    if (this.engine.findValidMoves().length === 0) {
      this._performShuffle();
      return;
    }

    this.state = STATE.IDLE;
    this._scheduleHint();
  }

  _performShuffle() {
    const runId = this.runId;
    this.state = STATE.SHUFFLING;
    this._showToast(t('game.shuffling'));
    this.soundMgr.playShuffle();

    this.engine.shuffleBoard();

    for (let r = 0; r < this.level.rows; r += 1) {
      for (let c = 0; c < this.level.cols; c += 1) {
        if (!this.engine.isMatchable(r, c) || this.engine.locks[r][c] > 0 || this.engine.isBomb(r, c)) continue;
        const sprite = this.sprites[r][c];
        const nextType = this.engine.grid[r][c];
        const spec = JEWEL_TYPES[nextType];
        if (!sprite || !sprite.scene || !spec) continue;
        const baseScale = sprite.getData('baseScale') || JEWEL_BASE_SCALE;

        this.tweens.killTweensOf(sprite);
        this.tweens.add({
          targets: sprite,
          scale: 0,
          angle: 20,
          duration: TIMINGS.shuffleMs / 2,
          ease: 'Back.easeIn',
          onComplete: () => {
            if (runId !== this.runId || !sprite.active || !sprite.scene) return;
            sprite.setTexture(spec.textureKey);
            sprite.setData('type', nextType);
            sprite.setAngle(-20);
            this.tweens.add({
              targets: sprite,
              scale: baseScale,
              angle: 0,
              duration: TIMINGS.shuffleMs / 2 + 60,
              ease: 'Back.easeOut',
            });
          },
        });
      }
    }

    this.time.delayedCall(TIMINGS.shuffleMs + 120, () => {
      if (runId !== this.runId || !this.sys || !this.sys.isActive()) return;
      this.state = STATE.IDLE;
      this._scheduleHint();
    });
  }

  _triggerWinSequence() {
    const runId = this.runId;
    this.state = STATE.BONUS;
    if (this.dailyTimerEvent) {
      this.dailyTimerEvent.remove(false);
      this.dailyTimerEvent = null;
    }

    const isTimed = Boolean(this.level && this.level.isTimed);
    const ptsPerUnit = isTimed ? 40 : SCORING.moveBonusPoints;
    this.lastUnusedMoves = isTimed ? Math.max(0, Math.ceil(this.timeLeft)) : Math.max(0, this.movesLeft);
    this.lastMoveBonus = this.lastUnusedMoves * ptsPerUnit;

    const finishWin = () => {
      if (runId !== this.runId || !this.sys || !this.sys.isActive()) return;
      let earned = Math.max(1, this.level.starThresholds.filter((t) => this.score >= t).length);
      if (!isTimed && this.lastUnusedMoves >= 7) {
        earned = 3;
      }
      this.displayScore = this.score;
      if (this.scoreText) {
        this.scoreText.setText(formatNumber(this.displayScore));
      }
      this._updateProgressBar();
      if (earned === 3 && this.starTicks) {
        this.starTicks.forEach((tick) => tick.clearTint());
      }

      let earnedBoosters = [];
      let replayInfo = null;
      if (this.isDaily) {
        const [yy, mm, dd] = String(this.dailyDateKey || getLocalDateKey()).split('-').map(Number);
        const yKey = yy && mm && dd
          ? getYesterdayDateKey(new Date(yy, mm - 1, dd))
          : getYesterdayDateKey();
        const dStatus = progressStore.getDailyStatus(this.dailyDateKey, yKey);
        const rewardSpec = getStreakRewardForDay(dStatus.nextClaimStreak);
        const res = progressStore.recordDailyWin(this.dailyDateKey, yKey, rewardSpec);
        this.lastDailyResult = res;
        earnedBoosters = res.boostersEarned || [];
      } else {
        const prevStars = progressStore.getStars(this.level.id);
        earnedBoosters = progressStore.recordWin(this.level.id, this.score, earned, TOTAL_LEVELS);
        const bestStars = progressStore.getStars(this.level.id);
        const bestScore = progressStore.getBestScore(this.level.id);
        replayInfo = {
          isReplay: prevStars > 0,
          prevStars,
          bestStars,
          bestScore,
          starGain: Math.max(0, bestStars - prevStars),
        };
      }
      this._refreshBoosterHud();
      this.state = STATE.WIN;
      this.soundMgr.playWin();
      this._showEndModal(true, earned, earnedBoosters, replayInfo);
    };

    if (this.lastUnusedMoves <= 0) {
      finishWin();
      return;
    }

    this._showToast(
      isTimed
        ? t('game.timeBonusToast', { n: ptsPerUnit })
        : t('game.moveBonusToast', { n: SCORING.moveBonusPoints })
    );
    let step = 0;
    const chunkPerTick = isTimed ? Math.max(1, Math.ceil(this.timeLeft / 14)) : 1;

    const tick = () => {
      if (runId !== this.runId || !this.sys || !this.sys.isActive()) return;
      const remaining = isTimed ? this.timeLeft : this.movesLeft;
      if (remaining <= 0) {
        this.time.delayedCall(380, finishWin);
        return;
      }

      const consume = Math.min(remaining, chunkPerTick);
      if (isTimed) {
        this.timeLeft = Math.max(0, this.timeLeft - consume);
      } else {
        this.movesLeft = Math.max(0, this.movesLeft - consume);
      }
      this.score += consume * ptsPerUnit;
      this._refreshMovesHud(true);
      this.soundMgr.playBonusTick(step);
      step += 1;

      const hudOffsetX = this.topHudGroup ? this.topHudGroup.x : 0;
      const orb = this._acquireFromPool(this.sparklePool, ASSET_KEYS.sparkle);
      orb.setPosition(hudOffsetX + 116, 178).setScale(0.65).setTint(0xffe066).setAlpha(1);
      this.tweens.add({
        targets: orb,
        x: hudOffsetX + 310,
        y: 192,
        scale: 0.2,
        alpha: 0.2,
        duration: 170,
        ease: 'Quad.easeIn',
        onComplete: () => this._releaseToPool(orb),
      });

      this.time.delayedCall(90, tick);
    };

    this.time.delayedCall(260, tick);
  }

  /* =========================================================
   * Idle Move Hint
   * ======================================================= */

  _scheduleHint() {
    this._stopHint();
    if (this.state !== STATE.IDLE || this.activeOps > 0) return;
    this.idleTimer = this.time.delayedCall(TIMINGS.hintDelayMs, () => {
      if (this.state !== STATE.IDLE || this.activeOps > 0 || !this.engine) return;
      const moves = this.engine.findValidMoves();
      if (moves.length === 0) return;

      const pair = moves[Math.floor(Math.random() * moves.length)];
      this.hintPair = pair;
      const spA = this.sprites[pair.a.row]?.[pair.a.col];
      const spB = this.sprites[pair.b.row]?.[pair.b.col];
      const dx = (pair.b.col - pair.a.col) * 7;
      const dy = (pair.b.row - pair.a.row) * 7;

      if (spA) {
        const baseA = spA.getData('baseScale') || JEWEL_BASE_SCALE;
        this.hintTweens.push(
          this.tweens.add({
            targets: spA,
            x: spA.x + dx,
            y: spA.y + dy,
            scale: baseA * 1.1,
            duration: 340,
            yoyo: true,
            repeat: -1,
            repeatDelay: 460,
            ease: 'Sine.easeInOut',
          })
        );
      }
      if (spB) {
        const baseB = spB.getData('baseScale') || JEWEL_BASE_SCALE;
        this.hintTweens.push(
          this.tweens.add({
            targets: spB,
            x: spB.x - dx,
            y: spB.y - dy,
            scale: baseB * 1.1,
            duration: 340,
            yoyo: true,
            repeat: -1,
            repeatDelay: 460,
            ease: 'Sine.easeInOut',
          })
        );
      }
    });
  }

  _stopHint() {
    if (this.idleTimer) {
      this.idleTimer.remove(false);
      this.idleTimer = null;
    }
    this.hintTweens.forEach((tw) => tw.stop());
    this.hintTweens = [];

    if (this.hintPair) {
      [this.hintPair.a, this.hintPair.b].forEach((cell) => {
        const sp = this.sprites[cell.row]?.[cell.col];
        if (sp && sp.active) {
          const center = this._cellCenter(cell.row, cell.col);
          sp.setPosition(center.x, center.y).setScale(sp.getData('baseScale') || JEWEL_BASE_SCALE);
        }
      });
      this.hintPair = null;
    }
  }

  /* =========================================================
   * Pooled VFX Helpers
   * ======================================================= */

  _spawnColorBurst(x, y, tintHex) {
    const glow = this._acquireFromPool(this.glowPool, ASSET_KEYS.glow);
    glow.setPosition(x, y).setScale(0.32).setTint(tintHex).setAlpha(0.9);
    this.tweens.add({
      targets: glow,
      scale: 1.25,
      alpha: 0,
      duration: 190,
      ease: 'Cubic.easeOut',
      onComplete: () => this._releaseToPool(glow),
    });

    const count = 8;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.22, 0.22);
      const dist = Phaser.Math.Between(34, 72);
      const p = this._acquireFromPool(this.sparklePool, ASSET_KEYS.sparkle);
      const startAngle = Phaser.Math.Between(0, 90);
      p.setPosition(x, y)
        .setScale(Phaser.Math.FloatBetween(0.24, 0.44))
        .setTint(i % 2 === 0 ? tintHex : 0xffffff)
        .setAngle(startAngle)
        .setAlpha(1);

      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + Phaser.Math.Between(6, 18),
        scale: 0,
        alpha: 0,
        angle: startAngle + Phaser.Math.Between(-85, 85),
        duration: Phaser.Math.Between(240, 360),
        ease: 'Cubic.easeOut',
        onComplete: () => this._releaseToPool(p),
      });
    }
  }

  _spawnRing(x, y, tintHex, endScale = 1.45) {
    const ring = this._acquireFromPool(this.ringPool, ASSET_KEYS.ring);
    ring.setPosition(x, y).setScale(0.24).setTint(tintHex).setAlpha(0.9);
    this.tweens.add({
      targets: ring,
      scale: endScale,
      alpha: 0,
      duration: 290,
      ease: 'Cubic.easeOut',
      onComplete: () => this._releaseToPool(ring),
    });
  }

  _acquireScoreText() {
    for (let i = 0; i < this.scoreTextPool.length; i += 1) {
      const t = this.scoreTextPool[i];
      if (!t.active && t.scene) {
        t.setActive(true).setVisible(true).setAlpha(1).setAngle(0);
        return t;
      }
    }
    if (this.scoreTextPool.length >= 64) return null;
    const created = this.add
      .text(-100, -100, '', {
        fontFamily: FONTS.ui,
        fontSize: '26px',
        fontStyle: '800',
        color: '#fffef2',
        stroke: '#3a1d0a',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setActive(true)
      .setVisible(true);
    this.fxContainer.add(created);
    this.scoreTextPool.push(created);
    return created;
  }

  _spawnTileScore(x, y, value, chainCombo = 1) {
    const txt = this._acquireScoreText();
    if (!txt) return;
    const col =
      chainCombo >= 5
        ? '#ff85e6'
        : chainCombo === 4
          ? '#ff9d3b'
          : chainCombo === 3
            ? '#ffe659'
            : chainCombo === 2
              ? '#fff7a8'
              : '#ffffff';
    txt
      .setPosition(x, y)
      .setText(`${value}`)
      .setFontSize(chainCombo >= 3 ? '28px' : '24px')
      .setColor(col)
      .setScale(0.58)
      .setAlpha(1);
    this.tweens.killTweensOf(txt);
    this.tweens.add({
      targets: txt,
      scale: 1.08,
      duration: 90,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!txt.scene) return;
        this.tweens.add({
          targets: txt,
          y: y - 42,
          alpha: 0,
          scale: 0.88,
          duration: 380,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            if (txt.scene) txt.setActive(false).setVisible(false);
          },
        });
      },
    });
  }

  _spawnFloatingScore(x, y, textStr, emphasize = false) {
    const txt = this._acquireScoreText();
    if (!txt) return;
    txt
      .setPosition(x, y)
      .setText(textStr)
      .setFontSize(emphasize ? '36px' : '29px')
      .setColor(emphasize ? '#ffe975' : '#fffef2')
      .setScale(0.65)
      .setAlpha(1);
    this.tweens.killTweensOf(txt);

    this.tweens.add({
      targets: txt,
      scale: 1.12,
      duration: 105,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!txt.scene) return;
        this.tweens.add({
          targets: txt,
          y: y - 58,
          alpha: 0,
          scale: 0.94,
          duration: 460,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            if (txt.scene) txt.setActive(false).setVisible(false);
          },
        });
      },
    });
  }

  _showToast(message) {
    if (!this.toastText) return;
    const baseY = BOARD_CONFIG.originY + BOARD_CONFIG.innerSize / 2 - 20;
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setFontSize('50px').setText(message).setAlpha(0).setY(baseY + 20);
    fitText(this.toastText, VIEWPORT.width - 60, 22);
    const fitScale = this.toastText.scaleX || 1;
    this.toastText.setScale(fitScale * 0.62);
    this.tweens.add({
      targets: this.toastText,
      alpha: 1,
      scale: fitScale * 1.06,
      y: baseY,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.toastText,
          alpha: 0,
          scale: fitScale * 0.94,
          y: baseY - 46,
          delay: 520,
          duration: 300,
          ease: 'Sine.easeIn',
        });
      },
    });
  }

  /* =========================================================
   * Win / Lose Modals with Next Level, Replay, & Map
   * ======================================================= */

  _clearModal() {
    if (this.modalGroup) {
      this.modalGroup.destroy(true);
      this.modalGroup = null;
    }
    if (this.preLevelModal) {
      this.preLevelModal.destroy(true);
      this.preLevelModal = null;
    }
    this._onPreLevelStart = null;
  }

  _clearHandGuide() {
    if (this.handSwipeGuide) {
      this.handSwipeGuide.destroy();
      this.handSwipeGuide = null;
    }
  }


  _makeModalButton(x, y, w, h, label, primary, isWin, onClick) {
    const btn = this.add.container(x, y);
    const g = this.add.graphics();
    const topCol = primary ? (isWin ? 0x22b859 : 0xf0a018) : 0xa36c38;
    const botCol = primary ? (isWin ? 0x107a39 : 0xc26e00) : 0x70431d;
    const rimCol = primary ? (isWin ? 0x0b4c24 : 0x6f3c00) : 0x3b1f0b;

    g.fillStyle(rimCol, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 18);
    g.fillGradientStyle(topCol, topCol, botCol, botCol, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.fillStyle(0xffffff, 0.26);
    g.fillRoundedRect(-w / 2 + 10, -h / 2 + 5, w - 20, 18, 10);
    g.lineStyle(2.5, 0xfff5d1, 0.55);
    g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 16);
    btn.add(g);

    const t = this.add
      .text(0, -1, label, {
        fontFamily: FONTS.ui,
        fontSize: primary ? '26px' : '22px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: rimCol,
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(t, w - 26, 13);
    btn.add(t);

    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.94, duration: 70 }));
    hit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      onClick();
    });
    hit.on('pointerout', () => this.tweens.add({ targets: btn, scale: 1, duration: 85 }));
    btn.add(hit);
    return btn;
  }

  _makePiPaymentButton(x, y, w, h, label, onClick, enabled = true) {
    const btn = this.add.container(x, y);
    const g = this.add.graphics();
    if (enabled) {
      g.fillStyle(0x2a0f44, 1);
      g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 20);
      g.fillGradientStyle(0x7c3eb5, 0x7c3eb5, 0x4b1d78, 0x4b1d78, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
      g.fillStyle(0xffffff, 0.22);
      g.fillRoundedRect(-w / 2 + 12, -h / 2 + 6, w - 24, 18, 9);
      g.lineStyle(3, 0xf2c94c, 0.96);
      g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 18);
    } else {
      g.fillStyle(0x3b3532, 1);
      g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 20);
      g.fillGradientStyle(0x7f7873, 0x7f7873, 0x5d5753, 0x5d5753, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
      g.fillStyle(0xffffff, 0.12);
      g.fillRoundedRect(-w / 2 + 12, -h / 2 + 6, w - 24, 18, 9);
      g.lineStyle(3, 0xb8b0a8, 0.72);
      g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 18);
    }
    btn.add(g);

    const coinX = -w / 2 + 34;
    const coin = this.add.graphics();
    coin.fillStyle(enabled ? 0xf2c94c : 0xa39b92, 1);
    coin.fillCircle(coinX, 0, 18);
    coin.lineStyle(2, enabled ? 0xfff3c2 : 0xd1cac3, enabled ? 0.95 : 0.7);
    coin.strokeCircle(coinX, 0, 17);
    btn.add(coin);

    btn.add(
      this.add
        .text(coinX, -1, 'π', {
          fontFamily: 'Georgia, serif',
          fontSize: '23px',
          fontStyle: '700',
          color: enabled ? '#431a66' : '#4a4541',
        })
        .setOrigin(0.5)
    );

    const labelText = this.add
      .text(18, -1, label, {
        fontFamily: FONTS.ui,
        fontSize: '24px',
        fontStyle: '800',
        color: enabled ? '#fff8e7' : '#e6dfd8',
        stroke: enabled ? '#2c1045' : '#3a3531',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(labelText, w - 92, 14);
    btn.add(labelText);

    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001);
    if (enabled) {
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.95, duration: 70 }));
      hit.on('pointerup', () => {
        this.tweens.add({ targets: btn, scale: 1, duration: 85 });
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        onClick();
      });
      hit.on('pointerout', () => this.tweens.add({ targets: btn, scale: 1, duration: 85 }));
    }
    btn.add(hit);
    if (!enabled) btn.setAlpha(0.88);

    btn.setData('labelText', labelText);
    btn.setData('hit', hit);
    return btn;
  }

  _showEndModal(isWin, earnedStars = 1, earnedBoosters = [], replayInfo = null) {
    this._clearModal();
    this._stopHint();

    const container = this.add.container(0, 0).setDepth(40);
    this.modalGroup = container;
    const modalRunId = this.runId;
    const showPiExtraMoves = !isWin && !(this.level && this.level.isTimed);

    const scrim = this.add
      .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x1e1107, 0.56)
      .setInteractive();
    container.add(scrim);

    const cw = 544;
    const ch = isWin ? 718 : showPiExtraMoves ? 628 : 520;
    const fitScale = () =>
      Math.min(1, (VIEWPORT.width - 36) / cw, (VIEWPORT.height - 60) / ch);
    const card = this.add.container(VIEWPORT.centerX, VIEWPORT.centerY - 14);
    container.add(card);

    const onResize = () => {
      if (!container.scene) return;
      scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
      scrim.setSize(VIEWPORT.width, VIEWPORT.height);
      if (scrim.input && scrim.input.hitArea) {
        scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
      }
      card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY - 14);
      card.setScale(fitScale());
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    container.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    const shadow = this.add.graphics();
    shadow.fillStyle(0x160a03, 0.52);
    shadow.fillRoundedRect(-cw / 2 + 4, -ch / 2 + 14, cw, ch, 30);
    card.add(shadow);

    const border = this.add.graphics();
    border.fillStyle(0x4b2810, 1);
    border.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
    border.fillStyle(0x9a6131, 1);
    border.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
    border.lineStyle(4, 0xffdfad, 0.55);
    border.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
    card.add(border);

    const pad = 20;
    const plate = this.add.graphics();
    plate.fillStyle(0x5a3115, 1);
    plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
    plate.fillStyle(0xfbf1dc, 1);
    plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
    card.add(plate);

    const modalTitle = this.isDaily
      ? isWin
        ? t('game.dailyClear')
        : this.level.isTimed
          ? t('game.timesUp')
          : t('game.outOfMoves')
      : isWin
        ? t('game.levelClear', { n: this.level.id })
        : t('game.outOfMoves');

    const titleTextObj = this.add
      .text(0, -ch / 2 + 72, modalTitle, {
        fontFamily: FONTS.display,
        fontSize: '42px',
        fontStyle: '700',
        color: isWin ? '#246b37' : '#8f2d1e',
      })
      .setOrigin(0.5);
    fitText(titleTextObj, cw - 68, 24);
    card.add(titleTextObj);

    const remainingSummary = () => {
      const labels = {
        score: t('common.goalUnits.pts'),
        collect: t('common.goalUnits.gems'),
        ice: t('common.goalUnits.ice'),
        chest: t('common.goalUnits.chests'),
        crown: t('common.goalUnits.crowns'),
        lock: t('common.goalUnits.locks'),
        moss: t('common.goalUnits.moss'),
      };
      const parts = (this.level.goals || [])
        .map((g) => ({ g, rem: this._getGoalRemaining(g) }))
        .filter((x) => x.rem > 0)
        .map((x) => `${formatNumber(x.rem)} ${labels[x.g.type] || x.g.type}`);
      const budgetPrefix = this.level.isTimed ? t('game.timeLeftZero') : t('game.movesLeftZero');
      return parts.length > 0
        ? t('game.neededSummary', { budget: budgetPrefix, parts: parts.join(', ') })
        : t('game.afterCascades', { budget: budgetPrefix });
    };

    let outcomeSubtitle;
    if (isWin && this.isDaily && this.lastDailyResult) {
      const dRes = this.lastDailyResult;
      outcomeSubtitle = dRes.alreadyClaimed
        ? t('game.dailyWinReplay', { n: dRes.streak })
        : t('game.dailyWinReward', { day: dRes.streak, stars: dRes.starsEarned });
    } else if (isWin && this.level.isTimed) {
      outcomeSubtitle =
        this.lastUnusedMoves > 0
          ? t('game.winTimeBonus', { bonus: formatNumber(this.lastMoveBonus), left: this.lastUnusedMoves })
          : t('game.winTimeJust');
    } else {
      outcomeSubtitle = isWin
        ? this.lastUnusedMoves > 0
          ? t('game.winMoveBonus', { bonus: formatNumber(this.lastMoveBonus), left: this.lastUnusedMoves })
          : t('game.winMoveLast')
        : remainingSummary();
    }

    card.add(
      this.add
        .text(0, -ch / 2 + 116, outcomeSubtitle, {
          fontFamily: FONTS.ui,
          fontSize: '16.5px',
          fontStyle: '800',
          color: isWin ? '#2b6b3e' : '#8f3a2a',
          align: 'center',
          wordWrap: { width: cw - 68 },
        })
        .setOrigin(0.5)
    );

    let statY = -ch / 2 + 194;
    const lastStarDoneDelay = isWin ? 200 + Math.max(0, earnedStars - 1) * 280 + 340 : 0;
    if (isWin) {
      [-92, 0, 92].forEach((sx, i) => {
        const sy = -ch / 2 + 188 + (i === 1 ? -10 : 4);
        const targetSize = i === 1 ? 80 : 66;
        const star = this.add.image(sx, sy, ASSET_KEYS.star).setDisplaySize(targetSize, targetSize);
        if (i >= earnedStars) {
          star.setTint(0xb5a489).setAlpha(0.5);
          card.add(star);
        } else {
          const glow = this.add
            .image(sx, sy, ASSET_KEYS.glow)
            .setDisplaySize(targetSize * 1.9, targetSize * 1.9)
            .setTint(0xffe066)
            .setAlpha(0)
            .setBlendMode('ADD');
          card.add(glow);

          star.setScale(0);
          card.add(star);
          const delay = 180 + i * 280;
          const targetScale = targetSize / 96;
          this.time.delayedCall(delay, () => {
            if (!card.scene || !star.scene) return;
            this.soundMgr.playBonusTick(i * 2 + 1);
            this.tweens.add({
              targets: star,
              scale: targetScale,
              duration: 360,
              ease: 'Back.easeOut',
            });
            this.tweens.add({
              targets: glow,
              alpha: { from: 0.78, to: 0.24 },
              scale: { from: 0.4, to: 1.15 },
              duration: 460,
              ease: 'Cubic.easeOut',
            });
            for (let k = 0; k < 6; k += 1) {
              const ang = (Math.PI * 2 * k) / 6;
              const sp = this.add
                .image(sx, sy, ASSET_KEYS.sparkle)
                .setDisplaySize(22, 22)
                .setTint(k % 2 === 0 ? 0xffe46b : 0xffffff)
                .setBlendMode('ADD');
              card.add(sp);
              this.tweens.add({
                targets: sp,
                x: sx + Math.cos(ang) * 48,
                y: sy + Math.sin(ang) * 48,
                scale: 0.1,
                alpha: 0,
                duration: 420,
                ease: 'Cubic.easeOut',
                onComplete: () => {
                  if (sp.scene) sp.destroy();
                },
              });
            }
          });
        }
      });
      statY = -ch / 2 + 276;
    }

    const divider = this.add.graphics();
    divider.lineStyle(2, 0xd8c39d, 0.9);
    divider.lineBetween(-190, statY - 34, 190, statY - 34);
    divider.lineBetween(-190, statY + 68, 190, statY + 68);
    card.add(divider);

    card.add(
      this.add
        .text(0, statY - 6, t('common.score'), {
          fontFamily: FONTS.ui,
          fontSize: '15px',
          fontStyle: '800',
          color: '#8a5d36',
        })
        .setOrigin(0.5)
    );

    card.add(
      this.add
        .text(0, statY + 32, formatNumber(this.score), {
          fontFamily: FONTS.ui,
          fontSize: '48px',
          fontStyle: '800',
          color: '#3c210e',
        })
        .setOrigin(0.5)
    );

    if (isWin && !this.isDaily && replayInfo?.isReplay) {
      const replayY = earnedBoosters.length > 0 ? statY + 86 : statY + 98;
      let replayMsg = '';
      let replayColor = '#6e4722';
      if (replayInfo.starGain > 0) {
        replayMsg = t('game.newBest', {
          gain: replayInfo.starGain,
          stars: '★'.repeat(replayInfo.bestStars),
        });
        replayColor = '#1d7536';
      } else if (replayInfo.bestStars > earnedStars) {
        replayMsg = t('game.bestKept', {
          stars: '★'.repeat(replayInfo.bestStars),
          score: formatNumber(replayInfo.bestScore),
        });
      } else {
        replayMsg = t('game.bestRecord', {
          stars: '★'.repeat(replayInfo.bestStars),
          score: formatNumber(replayInfo.bestScore),
        });
      }
      const replayTextObj = this.add
        .text(0, replayY, replayMsg, {
          fontFamily: FONTS.ui,
          fontSize: '16px',
          fontStyle: '800',
          color: replayColor,
        })
        .setOrigin(0.5);
      fitText(replayTextObj, cw - 64, 11);
      card.add(replayTextObj);
    }

    if (isWin && Array.isArray(earnedBoosters) && earnedBoosters.length > 0) {
      const iconMap = {
        hammer: ASSET_KEYS.boosterHammer,
        shuffle: ASSET_KEYS.boosterShuffle,
        freeSwap: ASSET_KEYS.boosterSwap,
      };
      const rewardY = !this.isDaily && replayInfo?.isReplay ? statY + 118 : statY + 104;
      const shown = earnedBoosters.slice(0, 3);
      const spacing = shown.length === 1 ? 0 : shown.length === 2 ? 160 : 142;
      shown.forEach((bKey, idx) => {
        const bx = (idx - (shown.length - 1) / 2) * spacing;
        const ic = this.add.image(bx - 38, rewardY, iconMap[bKey] || ASSET_KEYS.star).setDisplaySize(34, 34);
        const lb = this.add
          .text(bx - 16, rewardY, `+1 ${getBoosterLabel(bKey)}`, {
            fontFamily: FONTS.ui,
            fontSize: '16px',
            fontStyle: '800',
            color: '#246b37',
          })
          .setOrigin(0, 0.5);
        fitText(lb, spacing ? Math.max(82, spacing - 42) : 180, 11);
        card.add([ic, lb]);
      });
    }

    const vState = progressStore.getVillageState();
    const availVillageStars = progressStore.getAvailableVillageStars();
    const nextAffordableBuilding = getNextAffordableBuilding(
      vState.buildings,
      availVillageStars,
      vState.unlockedVillages
    );
    const canBuildVillage = Boolean(nextAffordableBuilding);
    const hasNext = !this.isDaily && this.level.id < TOTAL_LEVELS;

    // Reveal Village Unlock preview right after earned stars finish popping!
    if (isWin) {
      let targetVillage = null;
      let targetBuilding = nextAffordableBuilding;
      let isReady = Boolean(nextAffordableBuilding);

      if (targetBuilding) {
        targetVillage =
          VILLAGES.find((v) => v.buildings.some((b) => b.id === targetBuilding.id)) || VILLAGES[0];
      } else {
        for (let vi = 0; vi < VILLAGES.length; vi += 1) {
          const v = VILLAGES[vi];
          if (!vState.unlockedVillages.includes(v.id)) continue;
          const inc = v.buildings.find((b) => (vState.buildings[b.id] || 0) < b.costs.length);
          if (inc) {
            targetVillage = v;
            targetBuilding = inc;
            break;
          }
        }
      }

      const stripY = ch / 2 - 232;
      const stripW = cw - 68;
      const stripH = 62;
      const unlockStrip = this.add.container(0, stripY + 14).setAlpha(0);

      const sBg = this.add.graphics();
      sBg.fillStyle(isReady ? 0xe7f5e1 : 0xf2e4c8, 1);
      sBg.fillRoundedRect(-stripW / 2, -stripH / 2, stripW, stripH, 16);
      sBg.lineStyle(2.5, isReady ? 0x3ea357 : 0xcfa972, 0.95);
      sBg.strokeRoundedRect(-stripW / 2, -stripH / 2, stripW, stripH, 16);
      unlockStrip.add(sBg);

      let stripMsg = t('game.villageUnlockAllDone');
      let stripIconKey = this.textures.exists('icon_gift_chest') ? 'icon_gift_chest' : ASSET_KEYS.star;
      let showProgressBar = false;
      let progressRatio = 1;

      if (targetBuilding && targetVillage) {
        const curStage = vState.buildings[targetBuilding.id] || 0;
        const nextCost = targetBuilding.costs[curStage] || 1;
        const bName = getBuildingField(targetVillage.id, targetBuilding.id, 'name', targetBuilding.name);
        const texKey = `village_${targetBuilding.id}_${Math.min(curStage + 1, 3)}`;
        stripIconKey = this.textures.exists(texKey) ? texKey : ASSET_KEYS.star;
        if (isReady) {
          stripMsg = t('game.villageUnlockReady', { name: bName, cost: nextCost });
        } else {
          stripMsg = t('game.villageUnlockProgress', {
            have: availVillageStars,
            cost: nextCost,
            name: bName,
          });
          showProgressBar = true;
          progressRatio = Math.max(0, Math.min(1, availVillageStars / nextCost));
        }
      }

      const ic = this.add.image(-stripW / 2 + 34, 0, stripIconKey).setDisplaySize(44, 42);
      unlockStrip.add(ic);

      const textX = 16;
      const textY = showProgressBar ? -9 : 0;
      const msgObj = this.add
        .text(textX, textY, stripMsg, {
          fontFamily: FONTS.ui,
          fontSize: '15.5px',
          fontStyle: '800',
          color: isReady ? '#1e6b34' : '#573314',
        })
        .setOrigin(0.5);
      fitText(msgObj, stripW - 96, 11);
      unlockStrip.add(msgObj);

      if (showProgressBar) {
        const pbW = stripW - 126;
        const pbH = 9;
        const pbX = 16;
        const pbY = 13;
        const pb = this.add.graphics();
        pb.fillStyle(0xd9c29b, 1);
        pb.fillRoundedRect(pbX - pbW / 2, pbY - pbH / 2, pbW, pbH, 4.5);
        const fw = Math.round(pbW * progressRatio);
        if (fw > 0) {
          pb.fillStyle(0xf0b22c, 1);
          pb.fillRoundedRect(pbX - pbW / 2, pbY - pbH / 2, Math.max(8, fw), pbH, 4.5);
        }
        unlockStrip.add(pb);
      }

      card.add(unlockStrip);
      this.time.delayedCall(lastStarDoneDelay, () => {
        if (!card.scene || !unlockStrip.scene) return;
        this.tweens.add({
          targets: unlockStrip,
          alpha: 1,
          y: stripY,
          duration: 320,
          ease: 'Back.easeOut',
        });
      });
    }

    if (isWin && this.isDaily) {
      card.add(
        this._makeModalButton(
          0,
          ch / 2 - 142,
          312,
          68,
          t('game.visitVillage'),
          true,
          true,
          () => this.scene.start('VillageScene')
        )
      );
      card.add(
        this._makeModalButton(-90, ch / 2 - 64, 166, 56, t('common.replay'), false, true, () =>
          this._requireLifeOrModal(() => this.resetLevel())
        )
      );
      card.add(
        this._makeModalButton(90, ch / 2 - 64, 166, 56, t('common.levels'), false, true, () => this.scene.start('MapScene'))
      );
    } else if (isWin) {
      card.add(
        this._makeModalButton(
          0,
          ch / 2 - 142,
          312,
          68,
          hasNext ? t('game.nextLevel') : t('game.backToMap'),
          true,
          true,
          () => {
            if (hasNext) {
              this._requireLifeOrModal(() => this.scene.start('GameScene', { levelIndex: this.levelIndex + 1 }));
            } else {
              this.scene.start('MapScene');
            }
          }
        )
      );
      if (canBuildVillage) {
        card.add(
          this._makeModalButton(-158, ch / 2 - 64, 136, 56, t('common.replay'), false, true, () =>
            this._requireLifeOrModal(() => this.resetLevel())
          )
        );
        card.add(
          this._makeModalButton(0, ch / 2 - 64, 152, 56, t('game.villageStar'), false, true, () =>
            this.scene.start('VillageScene')
          )
        );
        card.add(
          this._makeModalButton(158, ch / 2 - 64, 136, 56, t('common.map'), false, true, () => this.scene.start('MapScene'))
        );
      } else {
        card.add(
          this._makeModalButton(-90, ch / 2 - 64, 166, 56, t('common.replay'), false, true, () =>
            this._requireLifeOrModal(() => this.resetLevel())
          )
        );
        card.add(
          this._makeModalButton(90, ch / 2 - 64, 166, 56, t('common.map'), false, true, () => this.scene.start('MapScene'))
        );
      }
    } else if (showPiExtraMoves) {
      let paymentBusy = false;
      let movesGranted = false;
      const statusText = this.add
        .text(0, 14, '', {
          fontFamily: FONTS.ui,
          fontSize: '15.5px',
          fontStyle: '800',
          color: '#a61e1e',
          align: 'center',
          wordWrap: { width: cw - 68 },
        })
        .setOrigin(0.5)
        .setVisible(false);
      card.add(statusText);

      const secondaryButtons = [];
      let piBtn = null;
      const setBusyUi = (busy, labelStr, msgStr = '', isError = false) => {
        if (!container.scene || !container.active) return;
        paymentBusy = busy;
        const lt = piBtn ? piBtn.getData('labelText') : null;
        if (lt) {
          lt.setFontSize('24px').setText(labelStr);
          fitText(lt, 344 - 92, 14);
        }
        if (piBtn) piBtn.setAlpha(busy ? 0.78 : 1);
        secondaryButtons.forEach((b) => b.setAlpha(busy ? 0.5 : 1));
        if (msgStr) {
          statusText.setColor(isError ? '#a61e1e' : '#5e3814').setText(msgStr).setVisible(true);
        } else {
          statusText.setVisible(false);
        }
      };

      const handleBuyExtraMoves = async () => {
        if (!PAYMENTS_ENABLED || paymentBusy || movesGranted) return;
        setBusyUi(true, t('game.connecting'), t('game.checkingSignIn'), false);

        if (!piAuth.isSessionAuthenticated()) {
          const authRes = await piAuth.authenticate();
          if (!authRes || !authRes.ok) {
            setBusyUi(
              false,
              t('game.buyMoves'),
              (authRes && authRes.message) || t('piErrors.signInFailed', { detail: t('piErrors.generic') }),
              true
            );
            return;
          }
        }

        setBusyUi(true, t('game.processing'), t('game.openingPayment'), false);
        const payRes = await piAuth.createPayment(
          {
            amount: 0.1,
            memo: this.isDaily
              ? t('game.payMemoDaily', { date: this.dailyDateKey })
              : t('game.payMemoLevel', { n: this.level.id }),
            metadata: {
              type: 'extra_moves',
              moves: 5,
              levelId: this.isDaily ? `daily-${this.dailyDateKey}` : this.level.id,
            },
          },
          {
            onReadyForServerApproval: () => {
              setBusyUi(true, t('game.confirm'), t('game.approvedConfirm'), false);
            },
            onReadyForServerCompletion: () => {
              setBusyUi(true, t('game.finishing'), t('game.completingPayment'), false);
            },
          }
        );

        if (!payRes || !payRes.ok) {
          const errMsg =
            (payRes && payRes.message) ||
            (payRes && payRes.cancelled ? t('piErrors.paymentCancelled') : t('piErrors.paymentFailed'));
          setBusyUi(false, t('game.buyMoves'), errMsg, !payRes?.cancelled);
          return;
        }

        // Add 5 moves and resume the level ONLY after server completion succeeds, once per payment.
        if (movesGranted || (payRes.paymentId && piAuth.hasGrantedPayment(payRes.paymentId))) {
          setBusyUi(false, t('game.buyMoves'), t('piErrors.paymentFailed'), true);
          return;
        }

        if (this.runId === modalRunId && this.sys && this.sys.isActive()) {
          movesGranted = true;
          if (payRes.paymentId) piAuth.markPaymentGranted(payRes.paymentId);
          if (this.lifeChargedThisRun) {
            this.lifeChargedThisRun = false;
            progressStore.refundLife();
            this._refreshLivesHud();
          }
          this.movesLeft += 5;
          this._refreshMovesHud(false);
          this._clearModal();
          this.state = STATE.IDLE;
          this.soundMgr.playBonusTick(5);
          this._showToast(t('game.plusMovesToast'));
          this._scheduleHint();
        }
      };

      // Always shown directly above "Try Again" on the Out of Moves screen.
      // Disabled and labeled "Coming soon" while PAYMENTS_ENABLED is false.
      piBtn = this._makePiPaymentButton(
        0,
        ch / 2 - 216,
        344,
        68,
        PAYMENTS_ENABLED ? t('game.buyMoves') : t('game.comingSoon'),
        handleBuyExtraMoves,
        PAYMENTS_ENABLED
      );
      card.add(piBtn);

      const tryAgainBtn = this._makeModalButton(0, ch / 2 - 134, 290, 64, t('game.tryAgain'), true, false, () => {
        if (paymentBusy) return;
        this._requireLifeOrModal(() => this.resetLevel());
      });
      secondaryButtons.push(tryAgainBtn);
      card.add(tryAgainBtn);

      if (this.isDaily) {
        const villageBtn = this._makeModalButton(-90, ch / 2 - 60, 166, 54, t('game.village'), false, false, () => {
          if (paymentBusy) return;
          this.scene.start('VillageScene');
        });
        const levelsBtn = this._makeModalButton(90, ch / 2 - 60, 166, 54, t('common.levels'), false, false, () => {
          if (paymentBusy) return;
          this.scene.start('MapScene');
        });
        secondaryButtons.push(villageBtn, levelsBtn);
        card.add([villageBtn, levelsBtn]);
      } else {
        const mapBtn = this._makeModalButton(0, ch / 2 - 60, 210, 54, t('common.map'), false, false, () => {
          if (paymentBusy) return;
          this.scene.start('MapScene');
        });
        secondaryButtons.push(mapBtn);
        card.add(mapBtn);
      }
    } else if (this.isDaily) {
      card.add(
        this._makeModalButton(0, ch / 2 - 134, 290, 68, t('game.tryAgain'), true, false, () =>
          this._requireLifeOrModal(() => this.resetLevel())
        )
      );
      card.add(
        this._makeModalButton(-90, ch / 2 - 60, 166, 54, t('game.village'), false, false, () =>
          this.scene.start('VillageScene')
        )
      );
      card.add(
        this._makeModalButton(90, ch / 2 - 60, 166, 54, t('common.levels'), false, false, () => this.scene.start('MapScene'))
      );
    } else {
      card.add(
        this._makeModalButton(0, ch / 2 - 134, 290, 68, t('game.tryAgain'), true, false, () =>
          this._requireLifeOrModal(() => this.resetLevel())
        )
      );
      card.add(this._makeModalButton(0, ch / 2 - 60, 210, 54, t('common.map'), false, false, () => this.scene.start('MapScene')));
    }

    const targetScale = fitScale();
    card.setScale(0.76 * targetScale).setAlpha(0);
    this.tweens.add({ targets: card, scale: targetScale, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    scrim.setAlpha(0);
    this.tweens.add({ targets: scrim, alpha: 1, duration: 200 });
  }
}
