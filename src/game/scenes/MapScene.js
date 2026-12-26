import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, GAME_WIDTH, VIEWPORT } from '../config/gameConfig.js';
import { CHAPTER_INFO, LEVELS, TOTAL_LEVELS } from '../config/levels.js';
import { progressStore } from '../core/ProgressStore.js';
import { getLocalDateKey } from '../config/dailyConfig.js';
import { getNextAffordableBuilding } from '../config/villageConfig.js';
import { openDailyChallengeModal } from '../ui/DailyChallengeModal.js';
import { soundManager } from '../assets/SoundManager.js';
import {
  generateMeadowMapChunks,
  getMeadowNodeCoords,
  MEADOW_LAYOUT,
} from '../assets/MeadowMapArt.js';

const WORLD_HEIGHT = MEADOW_LAYOUT.worldHeight;

/**
 * Scrollable illustrated meadow level map for all 100 levels, split into 10 chapters.
 * Original procedural art: sunlit rolling green hills, sandy dashed path, winding rivers &
 * wooden bridges, trees, bushes, daisies, faceted crystal clusters, golden nodes with stars,
 * waving crown flag on the current level, grey stone locked nodes, wooden top & bottom bars.
 */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('MapScene');
    this.soundMgr = soundManager;
    this.backdropG = null;
    this.scrollContainer = null;
    this.chunkSprites = [];
    this.scrollY = 0;
    this.minScrollY = -(WORLD_HEIGHT - VIEWPORT.height);
    this.maxScrollY = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointerY = 0;
    this.velocityY = 0;
    this.nodePositions = [];
    this.chapterLabelText = null;
    this.activeChapterIndex = -1;
    this.backBtn = null;
    this.titleSign = null;
    this.starPill = null;
    this.villageBadge = null;
    this.dailyBadge = null;
    this.bottomBanner = null;
    this.muteBtn = null;
    this.musicBtn = null;
  }

  create() {
    this.minScrollY = Math.min(0, -(WORLD_HEIGHT - VIEWPORT.height));
    this.maxScrollY = 0;
    this.nodePositions = [];
    this.chunkSprites = [];
    this.velocityY = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.activeChapterIndex = -1;

    this._buildFixedBackdrop();
    this._buildWorldPath();
    this._buildTopBar();
    this._buildBottomBanner();
    this._bindScrolling();
    this._layout();

    // Always open centered on the player's current unlocked frontier level.
    const focusLevel = progressStore.getUnlockedMax();
    this._centerOnLevel(focusLevel);

    this.scale.on(Phaser.Scale.Events.RESIZE, this._layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._layout, this);
    });
  }

  update(_time, delta) {
    if (!this.isDragging && Math.abs(this.velocityY) > 0.25) {
      this._setScrollY(this.scrollY + this.velocityY * (delta / 16.66));
      this.velocityY *= Math.pow(0.9, delta / 16.66);
    } else if (!this.isDragging) {
      this.velocityY = 0;
    }
  }

  _buildFixedBackdrop() {
    // Soft sky-to-meadow backdrop so edges never flash dark during overscroll or wide screens
    this.backdropG = this.add.graphics().setDepth(0);
    this._redrawBackdrop();
  }

  _redrawBackdrop() {
    if (!this.backdropG) return;
    this.backdropG.clear();
    this.backdropG.fillGradientStyle(0x52b2f2, 0x52b2f2, 0x7ec44e, 0x7ec44e, 1);
    this.backdropG.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);
  }

  _buildWorldPath() {
    this.scrollContainer = this.add.container(Math.round((VIEWPORT.width - GAME_WIDTH) / 2), 0).setDepth(2);

    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      this.nodePositions.push(getMeadowNodeCoords(id));
    }

    // 1. Mount pre-rendered chunked meadow terrain (culled cleanly in _setScrollY)
    const chunks = generateMeadowMapChunks(this);
    chunks.forEach(({ key, y, height }) => {
      const img = this.add.image(GAME_WIDTH / 2, y + height / 2, key);
      img.setData('topY', y);
      img.setData('botY', y + height);
      this.scrollContainer.add(img);
      this.chunkSprites.push(img);
    });

    // 2. Subtle wooden chapter signpost plaques along the winding path (chapters 2..10)
    CHAPTER_INFO.forEach((chapter) => {
      if (chapter.start === 1) return;
      const node = this.nodePositions[chapter.start - 1];
      const signY = node.y + 62;
      const signX = Phaser.Math.Clamp(node.x, 200, GAME_WIDTH - 200);

      const sign = this.add.container(signX, signY);
      const bg = this.add.graphics();
      bg.fillStyle(0x3b210d, 0.34);
      bg.fillRoundedRect(-146, -13, 292, 30, 10);
      bg.fillStyle(0x9b6232, 1);
      bg.fillRoundedRect(-146, -16, 292, 28, 10);
      bg.lineStyle(2.5, 0x572e11, 1);
      bg.strokeRoundedRect(-146, -16, 292, 28, 10);
      bg.fillStyle(0xffdfad, 0.25);
      bg.fillRoundedRect(-140, -14, 280, 9, 5);
      sign.add(bg);

      const txt = this.add
        .text(0, -2, `Ch. ${Math.floor((chapter.start - 1) / 10) + 1}: ${chapter.title}`, {
          fontFamily: FONTS.ui,
          fontSize: '14px',
          fontStyle: '800',
          color: '#fff8e7',
          stroke: '#4a260b',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      sign.add(txt);
      this.scrollContainer.add(sign);
    });

    // 3. Summit red-gold pennant flag gleaming at the finish pedestal above Level 100
    const topPos = this.nodePositions[TOTAL_LEVELS - 1];
    this._addSummitFlag(topPos.x + 8, topPos.y - 68);

    // 4. All 100 cel-shaded 3D level discs (golden completed, flagged current, grey locked stone)
    const unlockedMax = progressStore.getUnlockedMax();

    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      const pos = this.nodePositions[id - 1];
      const lv = LEVELS[id - 1];
      const isUnlocked = progressStore.isUnlocked(id);
      const isCurrent = id === unlockedMax;
      const stars = progressStore.getStars(id);

      const node = this.add.container(pos.x, pos.y);
      const rx = lv.isMilestone || isCurrent ? 41 : 37;
      const ry = lv.isMilestone || isCurrent ? 28 : 25;

      // Soft pulsing golden aura behind the current unlocked level
      if (isCurrent) {
        const halo = this.add
          .image(0, 2, ASSET_KEYS.glow)
          .setDisplaySize(rx * 3.1, rx * 2.5)
          .setTint(0xfff08a)
          .setAlpha(0.7)
          .setBlendMode('ADD');
        node.add(halo);
        this.tweens.add({
          targets: halo,
          scale: { from: 0.92, to: 1.15 },
          alpha: { from: 0.52, to: 0.85 },
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      const disc = this.add.graphics();
      // Ground shadow on sandy path
      disc.fillStyle(0x785b33, 0.36);
      disc.fillEllipse(0, 14, rx * 2.08, ry * 2.0);

      if (isUnlocked) {
        // Golden coin disc (completed or current unlocked)
        // Outer dark outline
        disc.fillStyle(0x6b3e0d, 1);
        disc.fillEllipse(0, 8, rx * 2 + 6, ry * 2 + 6);
        disc.fillEllipse(0, 0, rx * 2 + 6, ry * 2 + 6);
        // Side bevel cylinder wall
        disc.fillStyle(0xc87f16, 1);
        disc.fillEllipse(0, 8, rx * 2, ry * 2);
        disc.fillRect(-rx, 0, rx * 2, 8);
        // Top warm gold disc
        disc.fillStyle(0xf8b928, 1);
        disc.fillEllipse(0, 0, rx * 2, ry * 2);
        // Inner recessed bright gold face
        disc.fillStyle(0xffdc5e, 1);
        disc.fillEllipse(0, -1, rx * 1.72, ry * 1.66);
        // Crisp glossy crescent highlight
        disc.fillStyle(0xfff6bd, 0.82);
        disc.fillEllipse(-rx * 0.25, -ry * 0.42, rx * 0.86, ry * 0.44);
        // Inner warm bevel ring
        disc.lineStyle(2.2, 0xc87e12, 0.65);
        disc.strokeEllipse(0, -1, rx * 1.72, ry * 1.66);
      } else {
        // Grey carved locked stone disc
        disc.fillStyle(0x3f4348, 1);
        disc.fillEllipse(0, 8, rx * 2 + 6, ry * 2 + 6);
        disc.fillEllipse(0, 0, rx * 2 + 6, ry * 2 + 6);
        // Stone side bevel
        disc.fillStyle(0x7c8187, 1);
        disc.fillEllipse(0, 8, rx * 2, ry * 2);
        disc.fillRect(-rx, 0, rx * 2, 8);
        // Stone top face
        disc.fillStyle(0xb6bcc2, 1);
        disc.fillEllipse(0, 0, rx * 2, ry * 2);
        // Subtle light top rim & stone crack lines
        disc.fillStyle(0xd2d7dc, 0.65);
        disc.fillEllipse(-rx * 0.22, -ry * 0.36, rx * 0.9, ry * 0.45);
        disc.lineStyle(1.8, 0x626870, 0.55);
        disc.lineBetween(-rx * 0.72, -3, -rx * 0.46, 3);
        disc.lineBetween(rx * 0.42, -ry * 0.5, rx * 0.68, -2);
      }
      node.add(disc);

      // Bold crisp level number
      const numColor = isUnlocked ? '#fffdf5' : '#f1f4f7';
      const numStroke = isUnlocked ? '#7a4508' : '#3d4247';
      const num = this.add
        .text(0, isUnlocked ? -2 : -3, String(id), {
          fontFamily: FONTS.ui,
          fontSize: lv.isMilestone || isCurrent ? '29px' : '25px',
          fontStyle: '800',
          color: numColor,
          stroke: numStroke,
          strokeThickness: 6,
        })
        .setOrigin(0.5);
      node.add(num);

      // Earned 1-3 star trio nestled along the bottom curve of completed levels
      if (isUnlocked && stars > 0) {
        for (let s = 0; s < 3; s += 1) {
          const sx = (s - 1) * 23;
          const sy = s === 1 ? 29 : 23;
          const st = this.add.image(sx, sy, ASSET_KEYS.star).setDisplaySize(24, 24);
          if (s >= stars) st.setTint(0x5a3e28).setAlpha(0.82);
          node.add(st);
        }
      }

      // Waving golden crown flag planted on top of the player's current unlocked frontier level
      if (isCurrent) {
        this._attachCurrentFlag(node, rx * 0.28, -ry * 0.35);
      }

      // Padlock badge clinging to the bottom edge of locked stone nodes
      if (!isUnlocked) {
        const lockImg = this.add.image(0, ry - 1, ASSET_KEYS.padlock).setDisplaySize(28, 28);
        node.add(lockImg);
      }

      // Generous touch target (easy thumb tap on mobile)
      const hit = this.add
        .ellipse(0, 4, rx * 2.3, ry * 2.6, 0x000000, 0.001)
        .setInteractive({ useHandCursor: isUnlocked });
      hit.on('pointerup', () => {
        if (this.dragMoved) return;
        if (!isUnlocked) {
          this.soundMgr.unlock();
          this.soundMgr.playInvalid();
          this.tweens.add({ targets: node, x: pos.x + 6, duration: 45, yoyo: true, repeat: 2 });
          return;
        }
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        this.tweens.add({
          targets: node,
          scale: 0.9,
          duration: 70,
          yoyo: true,
          onComplete: () => {
            this.scene.start('GameScene', { levelIndex: id - 1 });
          },
        });
      });
      node.add(hit);

      this.scrollContainer.add(node);
    }
  }

  /** Animated waving golden crown flag anchored on the current unlocked level disc. */
  _attachCurrentFlag(node, x, y) {
    const flag = this.add.container(x, y);
    const pole = this.add.graphics();
    pole.fillStyle(0x525860, 1);
    pole.fillRect(-3, -64, 6, 66);
    pole.fillStyle(0xbac2cc, 1);
    pole.fillRect(-1.5, -62, 2.5, 62);
    // Gold knob atop pole
    pole.fillStyle(0x6b3e0d, 1);
    pole.fillCircle(0, -67, 7);
    pole.fillStyle(0xffd54f, 1);
    pole.fillCircle(0, -67, 4.8);
    flag.add(pole);

    const pennant = this.add.container(2, -52);
    const banner = this.add.graphics();
    banner.fillStyle(0x6b3e0d, 1);
    banner.fillPoints(
      [
        { x: 0, y: -14 },
        { x: 46, y: -4 },
        { x: 35, y: 4 },
        { x: 44, y: 14 },
        { x: 0, y: 16 },
      ],
      true
    );
    banner.fillStyle(0xffd545, 1);
    banner.fillPoints(
      [
        { x: 2, y: -11 },
        { x: 42, y: -3 },
        { x: 31, y: 4 },
        { x: 39, y: 11 },
        { x: 2, y: 13 },
      ],
      true
    );
    pennant.add(banner);

    const miniCrown = this.add.image(17, 1, ASSET_KEYS.crown).setDisplaySize(20, 20);
    pennant.add(miniCrown);
    flag.add(pennant);

    this.tweens.add({
      targets: pennant,
      scaleX: { from: 0.94, to: 1.06 },
      angle: { from: -3, to: 4 },
      duration: 680,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Twinkling sparkles beside the current level
    const sp = this.add
      .image(-30, -24, ASSET_KEYS.sparkle)
      .setDisplaySize(24, 24)
      .setAlpha(0)
      .setBlendMode('ADD');
    flag.add(sp);
    this.tweens.add({
      targets: sp,
      alpha: { from: 0, to: 0.95 },
      scale: { from: 0.5, to: 1.1 },
      duration: 560,
      yoyo: true,
      repeat: -1,
      repeatDelay: 900,
    });

    node.add(flag);
  }

  /** Golden finish-line pedestal with waving red-orange pennant above Level 100. */
  _addSummitFlag(x, y) {
    const summit = this.add.container(x, y);
    const base = this.add.graphics();
    base.fillStyle(0x6b3e0d, 1);
    base.fillEllipse(0, 12, 54, 22);
    base.fillStyle(0xf5ba2c, 1);
    base.fillEllipse(0, 6, 48, 18);
    base.fillStyle(0xffe16c, 1);
    base.fillEllipse(0, 2, 34, 12);
    // Pole
    base.fillStyle(0x5b6169, 1);
    base.fillRect(-3.5, -72, 7, 74);
    base.fillStyle(0xc5cbd2, 1);
    base.fillRect(-1.5, -70, 2.5, 70);
    base.fillStyle(0xffd54f, 1);
    base.fillCircle(0, -75, 6);
    summit.add(base);

    const cloth = this.add.graphics();
    cloth.fillStyle(0x6b1814, 1);
    cloth.fillTriangle(3, -68, 52, -55, 3, -38);
    cloth.fillStyle(0xf24b3a, 1);
    cloth.fillTriangle(5, -65, 47, -54, 5, -42);
    cloth.fillStyle(0xffbe3b, 1);
    cloth.fillTriangle(5, -56, 36, -53, 5, -48);
    summit.add(cloth);
    this.tweens.add({
      targets: cloth,
      scaleX: { from: 0.92, to: 1.07 },
      duration: 740,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.scrollContainer.add(summit);
  }

  _buildTopBar() {
    const row1Y = VIEWPORT.safeTop + 56;
    const row2Y = VIEWPORT.safeTop + 114;
    // 1. Left: rounded carved wooden Back button returning to HomeScene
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

    // 2. Center: nailed carved wooden "LEVELS" sign plaque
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
    // Subtle wood plank seam line
    sg.lineStyle(2, 0x6e3b14, 0.35);
    sg.lineBetween(-sw / 2 + 12, 10, sw / 2 - 12, 10);
    // Highlight rim
    sg.fillStyle(0xffe5b8, 0.24);
    sg.fillRoundedRect(-sw / 2 + 14, -sh / 2 + 7, sw - 28, 14, 7);
    // Two side brass rivets
    [-sw / 2 + 22, sw / 2 - 22].forEach((rx) => {
      sg.fillStyle(0x522a0d, 1);
      sg.fillCircle(rx, 0, 5.5);
      sg.fillStyle(0xd9b382, 1);
      sg.fillCircle(rx - 0.6, -0.6, 3.6);
    });
    titleSign.add(sg);

    const titleText = this.add
      .text(0, -1, 'LEVELS', {
        fontFamily: FONTS.ui,
        fontSize: '36px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#522a0d',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    titleSign.add(titleText);

    // 3. Right: star icon + translucent pill showing total earned stars / 300
    const starPill = this.add.container(VIEWPORT.hudRight - 92, row1Y).setDepth(21);
    this.starPill = starPill;
    const pg = this.add.graphics();
    pg.fillStyle(0x286796, 0.72);
    pg.fillRoundedRect(-58, -20, 128, 40, 20);
    pg.lineStyle(2.5, 0xfff2cc, 0.55);
    pg.strokeRoundedRect(-58, -20, 128, 40, 20);
    starPill.add(pg);

    const starIcon = this.add.image(-50, 0, ASSET_KEYS.star).setDisplaySize(44, 44);
    starPill.add(starIcon);

    const starReadout = this.add
      .text(14, 0, `${progressStore.getTotalStars()}/${TOTAL_LEVELS * 3}`, {
        fontFamily: FONTS.ui,
        fontSize: '21px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#1f4e73',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    starPill.add(starReadout);

    // Subtle compact Music & Sound toggles tucked neatly beneath the star pill
    this.musicBtn = this._createMiniAudioButton(VIEWPORT.hudRight - 102, row2Y, () => {
      this.soundMgr.toggleMusic();
      this._refreshAudioIcons();
    });
    this.muteBtn = this._createMiniAudioButton(VIEWPORT.hudRight - 48, row2Y, () => {
      this.soundMgr.toggleMute();
      this._refreshAudioIcons();
    });
    this._refreshAudioIcons();

    // Quick-access Jewel Village & Daily Challenge badges cleanly tucked top-left under Back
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
      btn.add(
        this.add
          .text(12, 0, labelStr, {
            fontFamily: FONTS.ui,
            fontSize: '16px',
            fontStyle: '800',
            color: '#fff9ea',
            stroke: '#3a1e08',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
      );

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
      'Village',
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
      dailyStatus.completedToday ? 'Daily ✓' : 'Daily',
      !dailyStatus.completedToday,
      () => {
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        openDailyChallengeModal(this);
      }
    );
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
      .text(-36, -1, 'Chapter 1: Sunlit Meadow', {
        fontFamily: FONTS.ui,
        fontSize: '25px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#4e270b',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    banner.add(this.chapterLabelText);

    // Glossy green square Play button on right of the banner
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
    hit.on('pointerdown', () => this.tweens.add({ targets: banner, scale: 0.96, duration: 75 }));
    hit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('GameScene', { levelIndex: currentLv - 1 });
    });
    hit.on('pointerout', () => this.tweens.add({ targets: banner, scale: 1, duration: 85 }));
    banner.add(hit);
  }

  _updateActiveChapterBanner() {
    if (!this.chapterLabelText || this.nodePositions.length === 0) return;
    // Find which level is closest to center of the screen
    const midWorldY = -this.scrollY + VIEWPORT.height * 0.55;
    let closestId = 1;
    let bestDist = Infinity;
    for (let i = 0; i < this.nodePositions.length; i += 1) {
      const d = Math.abs(this.nodePositions[i].y - midWorldY);
      if (d < bestDist) {
        bestDist = d;
        closestId = i + 1;
      }
    }
    const chIdx = Math.floor((closestId - 1) / 10);
    if (chIdx !== this.activeChapterIndex && CHAPTER_INFO[chIdx]) {
      this.activeChapterIndex = chIdx;
      this.chapterLabelText.setText(`Chapter ${chIdx + 1}: ${CHAPTER_INFO[chIdx].title}`);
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

  _bindScrolling() {
    this.input.on('pointerdown', (pointer) => {
      this.soundMgr.unlock();
      if (pointer.y < VIEWPORT.safeTop + 146 || pointer.y > VIEWPORT.height - VIEWPORT.safeBottom - 102) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointerY = pointer.y;
      this.velocityY = 0;
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.isDragging || !pointer.isDown) return;
      const dy = pointer.y - this.lastPointerY;
      if (Math.abs(dy) > 3) this.dragMoved = true;
      this.lastPointerY = pointer.y;
      this._setScrollY(this.scrollY + dy);
      this.velocityY = dy;
    });

    this.input.on('pointerup', () => {
      this.isDragging = false;
    });

    this.input.on('wheel', (_pointer, _gameObjects, _dx, dy) => {
      this._setScrollY(this.scrollY - dy * 0.85);
      this.velocityY = 0;
    });
  }

  _layout() {
    this.minScrollY = Math.min(0, -(WORLD_HEIGHT - VIEWPORT.height));
    this._redrawBackdrop();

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
    if (this.bottomBanner) this.bottomBanner.setPosition(VIEWPORT.centerX, VIEWPORT.height - VIEWPORT.safeBottom - 56);

    this._setScrollY(this.scrollY);
  }

  _setScrollY(y) {
    this.scrollY = Phaser.Math.Clamp(y, this.minScrollY, this.maxScrollY);
    if (this.scrollContainer) {
      this.scrollContainer.y = this.scrollY;
    }
    const viewTop = -this.scrollY - 80;
    const viewBot = -this.scrollY + VIEWPORT.height + 80;
    for (let i = 0; i < this.chunkSprites.length; i += 1) {
      const sp = this.chunkSprites[i];
      const topY = sp.getData('topY');
      const botY = sp.getData('botY');
      sp.setVisible(botY >= viewTop && topY <= viewBot);
    }
    this._updateActiveChapterBanner();
  }

  _centerOnLevel(levelId) {
    const pos = this.nodePositions[Math.max(0, Math.min(levelId - 1, TOTAL_LEVELS - 1))];
    if (!pos) return;
    const targetScroll = VIEWPORT.height * 0.58 - pos.y;
    this._setScrollY(targetScroll);
  }
}
