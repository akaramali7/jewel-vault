import Phaser from 'phaser';
import { ASSET_KEYS, fitCoverSprite, FONTS, VIEWPORT } from '../config/gameConfig.js';
import {
  getBuildingById,
  getNextAffordableBuildingInVillage,
  getVillageById,
  getVillageCompletedSteps,
  getVillageTotalSteps,
  isVillageComplete,
  LULU_LINES,
} from '../config/villageConfig.js';
import { buildDailyChallengeConfig, getLocalDateKey } from '../config/dailyConfig.js';
import { progressStore } from '../core/ProgressStore.js';
import { soundManager } from '../assets/SoundManager.js';
import { ensureVillageTextures } from '../assets/VillageArt.js';
import { openDailyChallengeModal } from '../ui/DailyChallengeModal.js';
import {
  fitText,
  getBoosterLabel,
  getBuildingField,
  getBuildingStep,
  getVillageField,
  getVillageGiftLabel,
  isRtl,
  t,
  tList,
} from '../i18n/index.js';

/**
 * Jewel Village Scene (supports Forest Village, Frost Town, Desert Oasis, Sky Kingdom):
 * - Spend earned Stars to restore 5 themed landmarks step-by-step.
 * - Full-village completion triggers Fireworks, Lulu's story line, a Crown & Boosters, and unlocks the next realm.
 * - Completed villages can be revisited anytime and grant a daily free gift chest.
 */
export class VillageScene extends Phaser.Scene {
  constructor() {
    super('VillageScene');
    this.soundMgr = soundManager;
    this.villageId = 'forest';
    this.village = getVillageById('forest');
    this.selectedBuildingId = 'fountain';
    this.buildingNodes = new Map();
    this.bgImage = null;
    this.motes = null;
    this.backBtn = null;
    this.worldBtn = null;
    this.titleSign = null;
    this.starBadge = null;
    this.dailyPill = null;
    this.worldGroup = null;
    this.luluGroup = null;
    this.starText = null;
    this.progressText = null;
    this.luluSprite = null;
    this.luluSpeechText = null;
    this.luluSpeakerTag = null;
    this.drawerContainer = null;
    this.giftNode = null;
    this.dailyModal = null;
    this.celebrationModal = null;
    this.isAnimatingBuild = false;
    this.returnScene = 'VillageWorldScene';
    this.chatterIndex = 0;
  }

  init(data) {
    const requested = data && data.villageId ? data.villageId : progressStore.getActiveVillageId();
    this.villageId = progressStore.isVillageUnlocked(requested) ? requested : 'forest';
    this.village = getVillageById(this.villageId);
    progressStore.setActiveVillageId(this.villageId);
    this.returnScene = data && data.returnScene ? data.returnScene : 'VillageWorldScene';
  }

  create() {
    ensureVillageTextures(this, this.village.id);
    this.isAnimatingBuild = false;
    this.buildingNodes.clear();
    this.giftNode = null;
    this.celebrationModal = null;

    const available = progressStore.getAvailableVillageStars();
    const state = progressStore.getVillageState();
    const buildings = this.village.buildings;

    const affordable = getNextAffordableBuildingInVillage(this.village.id, state.buildings, available);
    if (affordable) {
      this.selectedBuildingId = affordable.id;
    } else {
      const nextIncomplete = buildings.find((b) => progressStore.getBuildingStage(b.id) < b.costs.length);
      this.selectedBuildingId = nextIncomplete ? nextIncomplete.id : buildings[0].id;
    }

    this._buildBackdrop();
    this._buildTopBar();
    this._buildBuildings();
    this._buildPlazaDailyGift();
    this._buildLuluGuide();
    this._buildRestorationDrawer();
    this._layout();

    this._selectBuilding(this.selectedBuildingId, false);
    this._setInitialLuluGreeting();

    // If a returning player already completed this village before this expansion, trigger celebration now!
    if (
      isVillageComplete(this.village.id, state.buildings) &&
      !progressStore.isVillageCelebrated(this.village.id)
    ) {
      this.time.delayedCall(380, () => {
        if (this.sys && this.sys.isActive()) {
          this._triggerVillageCelebration();
        }
      });
    }

    this.scale.on(Phaser.Scale.Events.RESIZE, this._layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._layout, this);
      if (this.dailyModal) {
        this.dailyModal.destroy(true);
        this.dailyModal = null;
      }
      if (this.celebrationModal) {
        this.celebrationModal.destroy(true);
        this.celebrationModal = null;
      }
    });
  }

  _buildBackdrop() {
    this.bgImage = this.add.image(VIEWPORT.centerX, VIEWPORT.centerY, this.village.backdropKey).setDepth(0);
    fitCoverSprite(this.bgImage, VIEWPORT.width, VIEWPORT.height, 1.02);
    this._rebuildMotes();
  }

  _rebuildMotes() {
    if (this.motes) {
      this.motes.destroy();
      this.motes = null;
    }
    this.motes = this.add
      .particles(0, 0, ASSET_KEYS.mote, {
        x: { min: 20, max: Math.max(60, VIEWPORT.width - 20) },
        y: { min: 140, max: Math.max(240, VIEWPORT.height - 540) },
        speedX: { min: -10, max: 12 },
        speedY: { min: -20, max: -6 },
        scale: { start: 0.2, end: 0.55 },
        alpha: { start: 0, end: 0.5 },
        tint: this.village.particleTint || 0xffffff,
        lifespan: { min: 3800, max: 6600 },
        frequency: 420,
        quantity: 1,
        blendMode: 'ADD',
      })
      .setDepth(1.5);
  }

  _buildTopBar() {
    // 1. Back button
    const backBtn = this.add.container(VIEWPORT.hudLeft + 48, 56).setDepth(20);
    this.backBtn = backBtn;
    const bBg = this.add.graphics();
    bBg.fillStyle(0x47250b, 0.55);
    bBg.fillRoundedRect(-28, -24, 56, 54, 15);
    bBg.fillStyle(0x592e0f, 1);
    bBg.fillRoundedRect(-28, -28, 56, 54, 15);
    bBg.fillGradientStyle(0xc98443, 0xc98443, 0x995d27, 0x995d27, 1);
    bBg.fillRoundedRect(-25, -25, 50, 48, 13);
    bBg.fillStyle(0xffdfaa, 0.25);
    bBg.fillRoundedRect(-20, -21, 40, 13, 7);
    backBtn.add(bBg);

    const arrow = this.add.graphics();
    arrow.fillStyle(0xfffdf2, 1);
    arrow.fillTriangle(-12, 0, -1, -11, -1, 11);
    arrow.fillRoundedRect(-3, -4.5, 16, 9, 4);
    backBtn.add(arrow);

    const bHit = this.add.rectangle(0, 0, 62, 62, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    bHit.on('pointerdown', () => this.tweens.add({ targets: backBtn, scale: 0.9, duration: 70, yoyo: true }));
    bHit.on('pointerup', () => {
      if (this.isAnimatingBuild) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start(this.returnScene);
    });
    backBtn.add(bHit);

    // 2. World Map shortcut button (carved oak & gold trim)
    const worldBtn = this.add.container(VIEWPORT.hudLeft + 114, 56).setDepth(20);
    this.worldBtn = worldBtn;
    const wBg = this.add.graphics();
    wBg.fillStyle(0x47250b, 0.55);
    wBg.fillRoundedRect(-28, -24, 56, 54, 15);
    wBg.fillStyle(0x592e0f, 1);
    wBg.fillRoundedRect(-28, -28, 56, 54, 15);
    wBg.fillGradientStyle(0xc98443, 0xc98443, 0x995d27, 0x995d27, 1);
    wBg.fillRoundedRect(-25, -25, 50, 48, 13);
    wBg.fillStyle(0xffdfaa, 0.25);
    wBg.fillRoundedRect(-20, -21, 40, 13, 7);
    wBg.lineStyle(2, 0xffdfad, 0.85);
    wBg.strokeRoundedRect(-25, -25, 50, 48, 13);
    worldBtn.add(wBg);

    // Globe vector icon
    const globe = this.add.graphics();
    globe.lineStyle(2.4, 0xfff8e7, 1);
    globe.strokeCircle(0, -1, 13);
    globe.strokeEllipse(0, -1, 13, 26);
    globe.lineBetween(-13, -1, 13, -1);
    worldBtn.add(globe);

    const wHit = this.add.rectangle(0, 0, 62, 62, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    wHit.on('pointerdown', () => this.tweens.add({ targets: worldBtn, scale: 0.9, duration: 70, yoyo: true }));
    wHit.on('pointerup', () => {
      if (this.isAnimatingBuild) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('VillageWorldScene');
    });
    worldBtn.add(wHit);

    // 3. Center Title Plaque
    const titleSign = this.add.container(VIEWPORT.centerX - 6, 56).setDepth(20);
    this.titleSign = titleSign;
    const sw = 328;
    const sh = 66;
    const sg = this.add.graphics();
    sg.fillStyle(0x3b1e0a, 0.45);
    sg.fillRoundedRect(-sw / 2, -sh / 2 + 6, sw, sh, 16);
    sg.fillStyle(0x522a0d, 1);
    sg.fillRoundedRect(-sw / 2, -sh / 2, sw, sh, 16);
    sg.fillGradientStyle(0xc57f3d, 0xc57f3d, 0x915422, 0x915422, 1);
    sg.fillRoundedRect(-sw / 2 + 4, -sh / 2 + 4, sw - 8, sh - 8, 13);
    sg.fillStyle(0xffe5b8, 0.24);
    sg.fillRoundedRect(-sw / 2 + 14, -sh / 2 + 7, sw - 28, 14, 7);
    titleSign.add(sg);

    const vName = getVillageField(this.village.id, 'name', this.village.name);
    const titleLabel = isRtl() ? vName : vName.toUpperCase();
    const vTitleTxt = this.add
      .text(0, -8, titleLabel, {
        fontFamily: FONTS.ui,
        fontSize: '23px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#522a0d',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(vTitleTxt, sw - 28, 14);
    titleSign.add(vTitleTxt);

    const state = progressStore.getVillageState();
    const doneSteps = getVillageCompletedSteps(this.village.id, state.buildings);
    const totalSteps = getVillageTotalSteps(this.village.id);
    this.progressText = this.add
      .text(0, 16, t('village.progress', { done: doneSteps, total: totalSteps }), {
        fontFamily: FONTS.ui,
        fontSize: '13.5px',
        fontStyle: '800',
        color: '#ffebb8',
      })
      .setOrigin(0.5);
    fitText(this.progressText, sw - 28, 10);
    titleSign.add(this.progressText);

    // 4. Available Stars Badge (Top Right) - carved oak & gold style
    const starBadge = this.add.container(VIEWPORT.hudRight - 84, 56).setDepth(20);
    this.starBadge = starBadge;
    const pg = this.add.graphics();
    pg.fillStyle(0x2d1407, 0.56);
    pg.fillRoundedRect(-58, -21, 126, 44, 22);
    pg.fillStyle(0x5a2810, 0.96);
    pg.fillRoundedRect(-58, -23, 126, 44, 22);
    pg.fillGradientStyle(0x8f4620, 0x8f4620, 0x622b11, 0x622b11, 1);
    pg.fillRoundedRect(-56, -21, 122, 40, 20);
    pg.lineStyle(2.5, 0xffdfad, 0.9);
    pg.strokeRoundedRect(-56, -21, 122, 40, 20);
    starBadge.add(pg);

    starBadge.add(this.add.image(-38, 0, ASSET_KEYS.star).setDisplaySize(38, 38));
    this.starText = this.add
      .text(18, 0, String(progressStore.getAvailableVillageStars()), {
        fontFamily: FONTS.ui,
        fontSize: '23px',
        fontStyle: '800',
        color: '#fff9e6',
        stroke: '#3a1a08',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    starBadge.add(this.starText);

    // 5. Daily Challenge Ribbon Button below Stars
    this._buildDailyShortcut();
  }

  _buildDailyShortcut() {
    const todayKey = getLocalDateKey();
    const dailyStatus = progressStore.getDailyStatus(todayKey);
    const dailyCfg = buildDailyChallengeConfig(todayKey);

    const pill = this.add.container(VIEWPORT.hudRight - 108, 118).setDepth(20);
    this.dailyPill = pill;
    const pw = 186;
    const ph = 46;
    const g = this.add.graphics();
    g.fillStyle(0x2c1506, 0.5);
    g.fillRoundedRect(-pw / 2, -ph / 2 + 5, pw, ph, 15);
    g.fillStyle(dailyStatus.completedToday ? 0x1e6f3a : 0xc86316, 1);
    g.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 15);
    g.lineStyle(2.5, 0xffe69a, 0.88);
    g.strokeRoundedRect(-pw / 2 + 2, -ph / 2 + 2, pw - 4, ph - 4, 13);
    pill.add(g);

    pill.add(this.add.image(-pw / 2 + 25, 0, 'icon_flame').setDisplaySize(28, 28));

    const twistShort = t(`daily.twists.${dailyCfg.twist.id}.shortTag`);
    const label = dailyStatus.completedToday
      ? t('daily.badgeDone', { n: dailyStatus.effectiveStreak })
      : t('daily.badgeTag', { tag: twistShort });
    const dailyLbl = this.add
      .text(14, 0, label, {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#fff9e8',
        stroke: '#3c1b04',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    fitText(dailyLbl, pw - 52, 10);
    pill.add(dailyLbl);

    if (!dailyStatus.completedToday) {
      this.tweens.add({
        targets: pill,
        scale: { from: 1, to: 1.05 },
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const hit = this.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      if (this.isAnimatingBuild) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.dailyModal = openDailyChallengeModal(this, () => {
        this.dailyModal = null;
      });
    });
    pill.add(hit);
  }

  _buildBuildings() {
    const avail = progressStore.getAvailableVillageStars();
    this.worldGroup = this.add.container(VIEWPORT.centerX - 360, 0).setDepth(5);

    // Subtle sunlit radial bloom matching game screen warmth & depth
    const sunBloom = this.add
      .image(360, 320, ASSET_KEYS.glow)
      .setDisplaySize(760, 560)
      .setTint(this.village.particleTint || 0xfff1bf)
      .setAlpha(0.18)
      .setBlendMode('ADD');
    this.worldGroup.add(sunBloom);

    this.village.buildings.forEach((b) => {
      const stage = progressStore.getBuildingStage(b.id);
      const container = this.add.container(b.x, b.y);
      this.worldGroup.add(container);

      // Soft grounded contact shadow beneath each building for depth
      const contactShadow = this.add.graphics();
      contactShadow.fillStyle(0x1f1106, 0.34);
      contactShadow.fillEllipse(0, 50, 146, 40);
      contactShadow.fillStyle(0x1f1106, 0.2);
      contactShadow.fillEllipse(0, 52, 166, 48);
      container.add(contactShadow);

      const selectRing = this.add.graphics();
      selectRing.lineStyle(5, 0xffe46b, 0.96);
      selectRing.strokeEllipse(0, 50, 158, 56);
      selectRing.lineStyle(2, 0xffffff, 0.8);
      selectRing.strokeEllipse(0, 50, 152, 52);
      selectRing.setVisible(false);
      container.add(selectRing);

      const aura = this.add
        .image(0, 10, ASSET_KEYS.glow)
        .setDisplaySize(208, 184)
        .setTint(0xffe77a)
        .setAlpha(0)
        .setBlendMode('ADD');
      container.add(aura);

      const sprite = this.add.image(0, 0, `village_${b.id}_${stage}`);
      container.add(sprite);

      // State/progress ribbon cleanly BELOW the building so it never covers roofs/spires
      const statePill = this.add.container(0, 74);
      const statePillBg = this.add.graphics();
      statePill.add(statePillBg);
      const statePillTxt = this.add
        .text(0, 0, '', {
          fontFamily: FONTS.ui,
          fontSize: '12px',
          fontStyle: '800',
          color: '#fff9e6',
        })
        .setOrigin(0.5);
      statePill.add(statePillTxt);
      container.add(statePill);

      // Floating action / checkmark badge offset cleanly at top-right corner
      const badge = this.add.container(58, -58);
      const badgeBg = this.add.graphics();
      badge.add(badgeBg);
      const badgeTxt = this.add
        .text(0, 0, '', {
          fontFamily: FONTS.ui,
          fontSize: '13.5px',
          fontStyle: '800',
          color: '#3f2107',
        })
        .setOrigin(0.5);
      badge.add(badgeTxt);
      container.add(badge);

      this.tweens.add({
        targets: badge,
        y: -64,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const hit = this.add
        .ellipse(0, 8, 168, 152, 0x000000, 0.001)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        if (this.isAnimatingBuild) return;
        this.tweens.add({ targets: sprite, scale: 0.94, duration: 70, yoyo: true });
      });
      hit.on('pointerup', () => {
        if (this.isAnimatingBuild) return;
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        this._selectBuilding(b.id, true);
      });
      container.add(hit);

      this.buildingNodes.set(b.id, {
        building: b,
        container,
        sprite,
        contactShadow,
        selectRing,
        aura,
        statePill,
        statePillBg,
        statePillTxt,
        badge,
        badgeBg,
        badgeTxt,
      });

      this._refreshBuildingNode(b.id, avail);
    });
  }

  _buildPlazaDailyGift() {
    if (this.giftNode) {
      this.giftNode.destroy(true);
      this.giftNode = null;
    }

    const state = progressStore.getVillageState();
    const isComplete = isVillageComplete(this.village.id, state.buildings);
    const giftReady = progressStore.canClaimVillageDailyGift(this.village.id);
    if (!isComplete || !giftReady) return;

    const c = this.add.container(364, 514);
    if (this.worldGroup) {
      this.worldGroup.add(c);
    } else {
      c.setDepth(12);
    }
    const glow = this.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(164, 164)
      .setTint(0xffe066)
      .setAlpha(0.55)
      .setBlendMode('ADD');
    c.add(glow);

    this.tweens.add({
      targets: glow,
      alpha: { from: 0.35, to: 0.72 },
      scale: { from: 0.95, to: 1.15 },
      duration: 850,
      yoyo: true,
      repeat: -1,
    });

    const chest = this.add.image(0, 0, 'icon_gift_chest').setDisplaySize(78, 82);
    c.add(chest);

    this.tweens.add({
      targets: chest,
      y: -8,
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const tagBg = this.add.graphics();
    tagBg.fillStyle(0xffdf66, 1);
    tagBg.fillRoundedRect(-56, 36, 112, 26, 12);
    tagBg.lineStyle(2.5, 0x6b3204, 1);
    tagBg.strokeRoundedRect(-56, 36, 112, 26, 12);
    c.add(tagBg);

    const freeGiftTxt = this.add
      .text(0, 49, t('village.freeGift'), {
        fontFamily: FONTS.ui,
        fontSize: '13.5px',
        fontStyle: '800',
        color: '#4a2204',
      })
      .setOrigin(0.5);
    fitText(freeGiftTxt, 100, 10);
    c.add(freeGiftTxt);

    const hit = this.add.circle(0, 4, 54, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      if (this.isAnimatingBuild) return;
      this.soundMgr.unlock();
      this._claimDailyGift();
    });
    c.add(hit);

    this.giftNode = c;
  }

  _claimDailyGift() {
    const res = progressStore.claimVillageDailyGift(this.village.id);
    if (!res.ok) {
      this.soundMgr.playInvalid();
      return;
    }

    this.soundMgr.playWin();
    if (this.starText) {
      this.starText.setText(String(res.availableStars));
    }

    const wx = this.worldGroup ? this.worldGroup.x : 0;
    const wy = this.worldGroup ? this.worldGroup.y : 0;
    const originX = wx + (this.giftNode ? this.giftNode.x : 364);
    const originY = wy + (this.giftNode ? this.giftNode.y : 514);

    for (let k = 0; k < 14; k += 1) {
      const ang = (Math.PI * 2 * k) / 14;
      const dist = Phaser.Math.Between(60, 130);
      const sp = this.add
        .image(originX, originY, ASSET_KEYS.sparkle)
        .setDisplaySize(32, 32)
        .setTint(k % 2 === 0 ? 0xffe46b : 0x5effa0)
        .setBlendMode('ADD')
        .setDepth(35);
      this.tweens.add({
        targets: sp,
        x: originX + Math.cos(ang) * dist,
        y: originY + Math.sin(ang) * dist,
        scale: 0.1,
        alpha: 0,
        duration: 600,
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }

    const giftLabel = getVillageGiftLabel(this.village.id);
    const toast = this.add
      .text(originX, originY - 36, t('village.dailyGiftToast', { label: giftLabel }), {
        fontFamily: FONTS.ui,
        fontSize: '23px',
        fontStyle: '800',
        color: '#fffef0',
        stroke: '#1b5e2e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(36);
    fitText(toast, VIEWPORT.width - 48, 15);
    this.tweens.add({
      targets: toast,
      y: originY - 110,
      alpha: 0,
      duration: 1850,
      ease: 'Cubic.easeOut',
      onComplete: () => toast.destroy(),
    });

    if (this.giftNode) {
      this.giftNode.destroy(true);
      this.giftNode = null;
    }

    const dailyGiftLine = getVillageField(this.village.id, 'dailyGiftLine', res.luluLine || t('village.enjoyGift'));
    this._luluSay(dailyGiftLine, 'excited', true);
    this._rebuildRestorationDrawer();
  }

  _refreshBuildingNode(buildingId, availableStars = progressStore.getAvailableVillageStars()) {
    const node = this.buildingNodes.get(buildingId);
    if (!node) return;
    const b = node.building;
    const stage = progressStore.getBuildingStage(b.id);
    const maxStage = b.costs.length;
    const isRuined = stage === 0;
    const isMaxed = stage >= maxStage;
    const nextCost = isMaxed ? 0 : b.costs[stage];
    const canAfford = !isMaxed && availableStars >= nextCost;

    node.sprite.setTexture(`village_${b.id}_${stage}`);
    // Clear visual state differentiation: ruined (muted), under repair (warm), complete (vivid bright)
    if (isRuined) {
      node.sprite.setTint(0xd0c4b6).setAlpha(0.92);
      if (node.contactShadow) node.contactShadow.setAlpha(0.7);
    } else if (!isMaxed) {
      node.sprite.setTint(0xfff5e0).setAlpha(1);
      if (node.contactShadow) node.contactShadow.setAlpha(0.9);
    } else {
      node.sprite.clearTint().setAlpha(1);
      if (node.contactShadow) node.contactShadow.setAlpha(1);
    }

    node.selectRing.setVisible(this.selectedBuildingId === b.id);

    this.tweens.killTweensOf(node.aura);
    if (canAfford) {
      node.aura.setTint(0xffe77a).setAlpha(0.32);
      this.tweens.add({
        targets: node.aura,
        alpha: { from: 0.24, to: 0.58 },
        scale: { from: 0.96, to: 1.09 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (isMaxed) {
      node.aura.setTint(0xfff5b8).setAlpha(0.18);
      this.tweens.add({
        targets: node.aura,
        alpha: { from: 0.12, to: 0.28 },
        scale: { from: 0.96, to: 1.04 },
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      node.aura.setAlpha(0);
    }

    // Wooden state + progress indicator cleanly beneath building
    if (node.statePillBg && node.statePillTxt) {
      const pw = 98;
      const ph = 24;
      node.statePillBg.clear();
      const fillTop = isMaxed ? 0x269c50 : isRuined ? 0x6f5a4b : 0xc77d24;
      const fillBot = isMaxed ? 0x166e35 : isRuined ? 0x4d3d32 : 0x945512;
      const strokeCol = isMaxed ? 0xbef5c8 : isRuined ? 0xd3c2b0 : 0xffe49c;
      node.statePillBg.fillStyle(0x281406, 0.55);
      node.statePillBg.fillRoundedRect(-pw / 2, -ph / 2 + 2, pw, ph, 10);
      node.statePillBg.fillGradientStyle(fillTop, fillTop, fillBot, fillBot, 1);
      node.statePillBg.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 10);
      node.statePillBg.lineStyle(1.8, strokeCol, 0.88);
      node.statePillBg.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 10);

      const stateLabel = isMaxed
        ? t('village.stateComplete')
        : isRuined
          ? t('village.stateRuined')
          : `${t('village.stateRepair')} ${stage}/${maxStage}`;
      node.statePillTxt.setText(stateLabel).setColor('#fff9eb');
      fitText(node.statePillTxt, pw - 12, 9);
    }

    // Top-right corner floating action badge (never overlaps building roof or bottom pill)
    node.badgeBg.clear();
    if (canAfford) {
      node.badge.setVisible(true);
      node.badgeBg.fillStyle(0x4a260c, 0.7);
      node.badgeBg.fillRoundedRect(-36, -12, 72, 28, 12);
      node.badgeBg.fillStyle(0xffdf6b, 1);
      node.badgeBg.fillRoundedRect(-36, -14, 72, 28, 12);
      node.badgeBg.lineStyle(2.5, 0x703e09, 1);
      node.badgeBg.strokeRoundedRect(-36, -14, 72, 28, 12);
      node.badgeTxt.setText(`★ ${nextCost}`).setColor('#4a2608');
    } else if (isMaxed) {
      node.badge.setVisible(true);
      node.badgeBg.fillStyle(0x0f4c25, 0.75);
      node.badgeBg.fillCircle(0, 2, 16);
      node.badgeBg.fillStyle(0x28a454, 1);
      node.badgeBg.fillCircle(0, 0, 15);
      node.badgeBg.lineStyle(2.5, 0xeaffea, 0.94);
      node.badgeBg.strokeCircle(0, 0, 15);
      node.badgeTxt.setText('✓').setColor('#ffffff');
    } else {
      node.badge.setVisible(false);
    }
  }

  _buildLuluGuide() {
    const luluY = 788;
    const container = this.add.container(VIEWPORT.centerX - 360, VIEWPORT.height - 1280).setDepth(15);
    this.luluGroup = container;

    const bx = 204;
    const by = luluY - 64;
    const bw = 492;
    const bh = 136;

    const bubble = this.add.graphics();
    bubble.fillStyle(0x3b1f0b, 0.45);
    bubble.fillRoundedRect(bx, by + 8, bw, bh, 22);
    bubble.fillStyle(0x522a0d, 1);
    bubble.fillRoundedRect(bx, by, bw, bh, 22);
    bubble.fillStyle(0xfdf5e6, 1);
    bubble.fillRoundedRect(bx + 5, by + 5, bw - 10, bh - 10, 18);
    bubble.lineStyle(2, 0xd8b884, 0.9);
    bubble.strokeRoundedRect(bx + 9, by + 9, bw - 18, bh - 18, 15);
    bubble.fillStyle(0xfdf5e6, 1);
    bubble.fillTriangle(bx + 6, by + 56, bx - 16, by + 70, bx + 6, by + 84);
    container.add(bubble);

    const rtl = isRtl();
    this.luluSpeakerTag = this.add
      .text(rtl ? bx + bw - 22 : bx + 22, by + 24, t('village.luluName', { village: getVillageField(this.village.id, 'name', this.village.name) }), {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#207a42',
      })
      .setOrigin(rtl ? 1 : 0, 0.5);
    fitText(this.luluSpeakerTag, bw - 44, 11);
    container.add(this.luluSpeakerTag);

    this.luluSpeechText = this.add
      .text(rtl ? bx + bw - 22 : bx + 22, by + 74, '', {
        fontFamily: FONTS.ui,
        fontSize: '17.5px',
        fontStyle: '700',
        color: '#3f220a',
        wordWrap: { width: bw - 42 },
        lineSpacing: 4,
      })
      .setOrigin(rtl ? 1 : 0, 0.5);
    container.add(this.luluSpeechText);

    this.luluSprite = this.add
      .image(102, luluY, 'lulu_happy')
      .setDisplaySize(166, 182)
      .setInteractive({ useHandCursor: true });
    container.add(this.luluSprite);

    this.tweens.add({
      targets: this.luluSprite,
      y: luluY - 6,
      duration: 1450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.luluSprite.on('pointerup', () => {
      if (this.isAnimatingBuild) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      const lines = tList('village.luluLines.tapChatter');
      const source = lines.length > 0 ? lines : LULU_LINES.tapChatter;
      const line = source[this.chatterIndex % source.length];
      this.chatterIndex += 1;
      this._luluSay(line, 'curious', true);
    });
  }

  _luluSay(text, expression = 'happy', hop = false) {
    if (this.luluSprite) {
      this.luluSprite.setTexture(`lulu_${expression}`);
      if (hop) {
        this.tweens.add({
          targets: this.luluSprite,
          scaleX: (166 / 200) * 1.09,
          scaleY: (182 / 220) * 1.09,
          duration: 120,
          yoyo: true,
          ease: 'Back.easeOut',
        });
      }
    }
    if (this.luluSpeechText) {
      this.luluSpeechText.setText(text).setAlpha(0);
      this.tweens.add({
        targets: this.luluSpeechText,
        alpha: 1,
        duration: 180,
      });
    }
  }

  _setInitialLuluGreeting() {
    const state = progressStore.getVillageState();
    const available = state.availableStars;
    const totalSteps = getVillageTotalSteps(this.village.id);
    const doneSteps = getVillageCompletedSteps(this.village.id, state.buildings);
    const dailyStatus = progressStore.getDailyStatus();

    if (!state.greetedIntro && this.village.id === 'forest') {
      progressStore.markVillageIntroSeen();
      this._luluSay(getVillageField(this.village.id, 'introLine', this.village.introLine), 'excited', true);
      return;
    }

    if (doneSteps >= totalSteps) {
      if (progressStore.canClaimVillageDailyGift(this.village.id)) {
        this._luluSay(t('village.luluLines.giftReady'), 'excited', true);
      } else {
        this._luluSay(t('village.luluLines.villageComplete'), 'excited', true);
      }
      return;
    }

    if (doneSteps === 0 && this.village.id !== 'forest') {
      this._luluSay(getVillageField(this.village.id, 'introLine', this.village.introLine), 'excited', true);
      return;
    }

    if (getNextAffordableBuildingInVillage(this.village.id, state.buildings, available)) {
      const list = tList('village.luluLines.readyToBuild');
      const src = list.length > 0 ? list : LULU_LINES.readyToBuild;
      const pick = src[Math.floor(Math.random() * src.length)];
      this._luluSay(pick, 'excited', true);
    } else if (!dailyStatus.completedToday) {
      this._luluSay(t('village.luluLines.dailyWaiting'), 'curious', false);
    } else {
      const list = tList('village.luluLines.needMoreStars');
      const src = list.length > 0 ? list : LULU_LINES.needMoreStars;
      const pick = src[Math.floor(Math.random() * src.length)];
      this._luluSay(pick, 'happy', false);
    }
  }

  _selectBuilding(buildingId, speakPreview = false) {
    this.selectedBuildingId = buildingId;
    this.village.buildings.forEach((b) => this._refreshBuildingNode(b.id));
    this._rebuildRestorationDrawer();

    if (speakPreview) {
      const b = getBuildingById(buildingId, this.village.id);
      const stage = progressStore.getBuildingStage(b.id);
      if (stage >= b.costs.length) {
        this._luluSay(
          t('village.buildingCompleteLulu', { name: getBuildingField(this.village.id, b.id, 'name', b.name) }),
          'excited',
          true
        );
      } else {
        const stepInfo = getBuildingStep(this.village.id, b.id, stage, b.steps[stage]);
        this._luluSay(stepInfo.preview, 'curious', false);
      }
    }
  }

  _buildRestorationDrawer() {
    this.drawerContainer = this.add.container(VIEWPORT.centerX, VIEWPORT.height - 196).setDepth(16);
    this._rebuildRestorationDrawer();
  }

  _layout() {
    const w = VIEWPORT.width;
    const h = VIEWPORT.height;
    const cx = VIEWPORT.centerX;

    fitCoverSprite(this.bgImage, w, h, 1.02);
    this._rebuildMotes();

    const topY = VIEWPORT.safeTop + 56;
    if (this.backBtn) this.backBtn.setPosition(VIEWPORT.hudLeft + 48, topY);
    if (this.worldBtn) this.worldBtn.setPosition(VIEWPORT.hudLeft + 114, topY);
    if (this.titleSign) this.titleSign.setPosition(cx - 6, topY);
    if (this.starBadge) this.starBadge.setPosition(VIEWPORT.hudRight - 84, topY);
    if (this.dailyPill) this.dailyPill.setPosition(VIEWPORT.hudRight - 108, topY + 62);

    if (this.worldGroup) {
      const availTop = topY + 96;
      const availBot = h - VIEWPORT.safeBottom - 540;
      const availH = Math.max(420, availBot - availTop);
      const fit = Math.min(1, availH / 540);
      this.worldGroup.setScale(fit);
      this.worldGroup.setPosition(cx - Math.round(360 * fit), Math.round(availTop + availH / 2 - 440 * fit));
    }
    if (this.luluGroup) {
      this.luluGroup.setPosition(cx - 360, h - VIEWPORT.safeBottom - 1280);
    }
    if (this.drawerContainer) {
      this.drawerContainer.setPosition(cx, h - VIEWPORT.safeBottom - 196);
    }
  }

  _rebuildRestorationDrawer() {
    if (!this.drawerContainer) return;
    this.drawerContainer.removeAll(true);

    const b = getBuildingById(this.selectedBuildingId, this.village.id);
    const stage = progressStore.getBuildingStage(b.id);
    const maxStage = b.costs.length;
    const isMaxed = stage >= maxStage;
    const available = progressStore.getAvailableVillageStars();
    const cost = isMaxed ? 0 : b.costs[stage];
    const canAfford = !isMaxed && available >= cost;
    const villageComplete = isVillageComplete(this.village.id, progressStore.getVillageState().buildings);
    const giftReady = villageComplete && progressStore.canClaimVillageDailyGift(this.village.id);

    const dw = 668;
    const dh = 328;

    const card = this.add.graphics();
    card.fillStyle(0x281406, 0.52);
    card.fillRoundedRect(-dw / 2 + 4, -dh / 2 + 10, dw, dh, 28);
    card.fillStyle(0x4f290e, 1);
    card.fillRoundedRect(-dw / 2, -dh / 2, dw, dh, 26);
    card.fillGradientStyle(0xa86c36, 0xa86c36, 0x7c481f, 0x7c481f, 1);
    card.fillRoundedRect(-dw / 2 + 5, -dh / 2 + 5, dw - 10, dh - 10, 22);
    card.fillStyle(0xfbf2df, 1);
    card.fillRoundedRect(-dw / 2 + 14, -dh / 2 + 14, dw - 28, dh - 28, 16);
    this.drawerContainer.add(card);

    const rtl = isRtl();
    const bName = getBuildingField(this.village.id, b.id, 'name', b.name);
    const bSubtitle = getBuildingField(this.village.id, b.id, 'subtitle', b.subtitle);
    const bTitleTxt = this.add
      .text(rtl ? dw / 2 - 34 : -dw / 2 + 34, -dh / 2 + 46, bName, {
        fontFamily: FONTS.display,
        fontSize: '30px',
        fontStyle: '700',
        color: '#4a260a',
      })
      .setOrigin(rtl ? 1 : 0, 0.5);
    fitText(bTitleTxt, dw - 240, 18);
    this.drawerContainer.add(bTitleTxt);

    const stepBadgeTxt = this.add
      .text(rtl ? -dw / 2 + 34 : dw / 2 - 34, -dh / 2 + 46, isMaxed ? t('common.completeCheck') : t('village.stepOf', { step: stage + 1, max: maxStage }), {
        fontFamily: FONTS.ui,
        fontSize: '16px',
        fontStyle: '800',
        color: isMaxed ? '#1e823f' : '#8a592d',
      })
      .setOrigin(rtl ? 0 : 1, 0.5);
    fitText(stepBadgeTxt, 190, 12);
    this.drawerContainer.add(stepBadgeTxt);

    const pipW = 186;
    const pipH = 14;
    for (let i = 0; i < maxStage; i += 1) {
      const px = (i - 1) * (pipW + 12);
      const py = -dh / 2 + 80;
      const done = i < stage;
      const current = i === stage;
      const pG = this.add.graphics();
      pG.fillStyle(done ? 0x26b557 : current ? 0xf6c343 : 0xdec8a4, 1);
      pG.fillRoundedRect(px - pipW / 2, py - pipH / 2, pipW, pipH, 7);
      pG.lineStyle(2, done ? 0x136b30 : 0x9c754b, 0.7);
      pG.strokeRoundedRect(px - pipW / 2, py - pipH / 2, pipW, pipH, 7);
      this.drawerContainer.add(pG);
    }

    const stepIdx = isMaxed ? maxStage - 1 : stage;
    const stepObj = getBuildingStep(this.village.id, b.id, stepIdx, b.steps[stepIdx]);
    const stepTitleTxt = this.add
      .text(0, -14, isMaxed ? t('village.fullyRestored', { subtitle: bSubtitle }) : stepObj.title, {
        fontFamily: FONTS.ui,
        fontSize: '21px',
        fontStyle: '800',
        color: '#3c2008',
      })
      .setOrigin(0.5);
    fitText(stepTitleTxt, dw - 68, 14);
    this.drawerContainer.add(stepTitleTxt);

    const vName = getVillageField(this.village.id, 'name', this.village.name);
    const giftLabel = getVillageGiftLabel(this.village.id);
    let subCopy;
    if (giftReady) {
      subCopy = t('village.giftReadyDrawer', { village: vName, label: giftLabel });
    } else if (villageComplete) {
      subCopy = t('village.completeDrawer');
    } else if (isMaxed) {
      subCopy = t('village.selectAnother');
    } else if (stage === maxStage - 1) {
      subCopy = t('village.stepBonus', { preview: stepObj.preview, booster: getBoosterLabel(b.completionGift) });
    } else {
      subCopy = stepObj.preview;
    }

    this.drawerContainer.add(
      this.add
        .text(0, 22, subCopy, {
          fontFamily: FONTS.ui,
          fontSize: '15.5px',
          fontStyle: '700',
          color: giftReady ? '#b35400' : '#6e4926',
          align: 'center',
          wordWrap: { width: dw - 72 },
        })
        .setOrigin(0.5)
    );

    const btnY = dh / 2 - 58;
    if (giftReady) {
      this.drawerContainer.add(
        this._makeDrawerButton(-145, btnY, 294, 68, t('village.claimGift', { label: giftLabel }), 'green', () => {
          this._claimDailyGift();
        })
      );
      this.drawerContainer.add(
        this._makeDrawerButton(160, btnY, 260, 68, t('village.worldMap'), 'blue', () => {
          this.scene.start('VillageWorldScene');
        })
      );
    } else if (villageComplete) {
      this.drawerContainer.add(
        this._makeDrawerButton(-145, btnY, 276, 66, t('village.worldMap'), 'blue', () => {
          this.scene.start('VillageWorldScene');
        })
      );
      this.drawerContainer.add(
        this._makeDrawerButton(155, btnY, 276, 66, t('village.playLevels'), 'amber', () => {
          this.scene.start('MapScene');
        })
      );
    } else if (isMaxed) {
      this.drawerContainer.add(
        this._makeDrawerButton(-145, btnY, 276, 66, t('village.playLevels'), 'amber', () => {
          this.scene.start('MapScene');
        })
      );
      this.drawerContainer.add(
        this._makeDrawerButton(155, btnY, 276, 66, t('village.dailyChallenge'), 'green', () => {
          this.dailyModal = openDailyChallengeModal(this, () => {
            this.dailyModal = null;
          });
        })
      );
    } else if (canAfford) {
      this.drawerContainer.add(
        this._makeDrawerButton(0, btnY, 390, 72, t('village.restoreNow', { cost }), 'green', () => {
          this._performBuild(b.id, cost);
        })
      );
    } else {
      const needed = Math.max(1, cost - available);
      this.drawerContainer.add(
        this._makeDrawerButton(-142, btnY, 294, 66, t('village.needStarsPlay', { n: needed }), 'amber', () => {
          this.scene.start('MapScene');
        })
      );
      this.drawerContainer.add(
        this._makeDrawerButton(160, btnY, 260, 66, t('village.dailyBonus'), 'blue', () => {
          this.dailyModal = openDailyChallengeModal(this, () => {
            this.dailyModal = null;
          });
        })
      );
    }
  }

  _makeDrawerButton(x, y, w, h, label, style, onClick) {
    const btn = this.add.container(x, y);
    const palette =
      style === 'green'
        ? { top: 0x2cd96b, bot: 0x11853f, rim: 0x0a4a22 }
        : style === 'blue'
          ? { top: 0x3b96f0, bot: 0x1a5ea8, rim: 0x0d3666 }
          : { top: 0xf4a825, bot: 0xc26e00, rim: 0x6f3c00 };

    const g = this.add.graphics();
    g.fillStyle(palette.rim, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 18);
    g.fillGradientStyle(palette.top, palette.top, palette.bot, palette.bot, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.fillStyle(0xffffff, 0.28);
    g.fillRoundedRect(-w / 2 + 12, -h / 2 + 5, w - 24, 18, 9);
    g.lineStyle(2.5, 0xfff5d1, 0.72);
    g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 16);
    btn.add(g);

    const fontSize = label.length > 22 ? '17px' : '21px';
    const dBtnTxt = this.add
      .text(0, -1, label, {
        fontFamily: FONTS.ui,
        fontSize,
        fontStyle: '800',
        color: '#ffffff',
        stroke: palette.rim,
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(dBtnTxt, w - 28, 12);
    btn.add(dBtnTxt);

    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.94, duration: 65 }));
    hit.on('pointerout', () => this.tweens.add({ targets: btn, scale: 1, duration: 80 }));
    hit.on('pointerup', () => {
      if (this.isAnimatingBuild) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      onClick();
    });
    btn.add(hit);
    return btn;
  }

  _performBuild(buildingId, cost) {
    if (this.isAnimatingBuild) return;
    const b = getBuildingById(buildingId, this.village.id);
    const result = progressStore.upgradeBuilding(
      b.id,
      cost,
      b.costs.length,
      b.completionGift,
      this.village.id
    );
    if (!result.ok) {
      this.soundMgr.playInvalid();
      return;
    }

    this.isAnimatingBuild = true;
    const node = this.buildingNodes.get(buildingId);
    const startX = VIEWPORT.hudRight - 134;
    const startY = VIEWPORT.safeTop + 56;
    const wx = this.worldGroup ? this.worldGroup.x : 0;
    const wy = this.worldGroup ? this.worldGroup.y : 0;
    const targetBx = wx + b.x;
    const targetBy = wy + b.y;

    this.soundMgr.playBombCreate();
    const starCount = Math.min(cost, 6);
    for (let i = 0; i < starCount; i += 1) {
      const starFly = this.add
        .image(startX, startY, ASSET_KEYS.star)
        .setDisplaySize(34, 34)
        .setDepth(35);
      this.tweens.add({
        targets: starFly,
        x: targetBx + Phaser.Math.Between(-24, 24),
        y: targetBy + Phaser.Math.Between(-18, 18),
        scale: { from: 0.35, to: 0.5 },
        angle: 360,
        duration: 420,
        delay: i * 55,
        ease: 'Cubic.easeInOut',
        onComplete: () => {
          this.soundMgr.playBonusTick(i);
          starFly.destroy();
        },
      });
    }

    this.time.delayedCall(420 + starCount * 45, () => {
      if (!this.sys || !this.sys.isActive()) return;

      this.starText.setText(String(result.availableStars));
      const doneSteps = getVillageCompletedSteps(this.village.id, progressStore.getVillageState().buildings);
      const totalSteps = getVillageTotalSteps(this.village.id);
      this.progressText.setText(t('village.progress', { done: doneSteps, total: totalSteps }));
      fitText(this.progressText, 300, 10);

      if (node) {
        this.tweens.add({
          targets: node.sprite,
          scaleX: 1.18,
          scaleY: 0.84,
          duration: 110,
          ease: 'Quad.easeIn',
          onComplete: () => {
            node.sprite.setTexture(`village_${b.id}_${result.stage}`);
            this.tweens.add({
              targets: node.sprite,
              scaleX: 1,
              scaleY: 1,
              duration: 380,
              ease: 'Back.easeOut',
            });
          },
        });
      }

      const curWx = this.worldGroup ? this.worldGroup.x : 0;
      const curWy = this.worldGroup ? this.worldGroup.y : 0;
      const fxX = curWx + b.x;
      const fxY = curWy + b.y;

      const ring = this.add
        .image(fxX, fxY, ASSET_KEYS.ring)
        .setDisplaySize(70, 70)
        .setTint(0xffe164)
        .setBlendMode('ADD')
        .setDepth(30);
      this.tweens.add({
        targets: ring,
        scale: 2.6,
        alpha: 0,
        duration: 480,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });

      for (let k = 0; k < 10; k += 1) {
        const ang = (Math.PI * 2 * k) / 10;
        const dist = Phaser.Math.Between(55, 118);
        const sp = this.add
          .image(fxX, fxY, ASSET_KEYS.sparkle)
          .setDisplaySize(32, 32)
          .setTint(k % 2 === 0 ? 0xffe46b : 0x62ff9e)
          .setBlendMode('ADD')
          .setDepth(31);
        this.tweens.add({
          targets: sp,
          x: fxX + Math.cos(ang) * dist,
          y: fxY + Math.sin(ang) * dist,
          scale: 0.1,
          alpha: 0,
          duration: 520,
          ease: 'Cubic.easeOut',
          onComplete: () => sp.destroy(),
        });
      }

      this.cameras.main.shake(150, 0.004);
      if (result.stage >= b.costs.length) {
        this.soundMgr.playWin();
      } else {
        this.soundMgr.playMatch(4, 5);
      }

      const stepInfo = getBuildingStep(this.village.id, b.id, result.stage - 1, b.steps[result.stage - 1] || {});
      const stepReaction = stepInfo.reaction || t('village.splendid');
      this._luluSay(stepReaction, 'excited', true);

      if (result.giftBooster && !result.villageCompletedNow) {
        const bNameLoc = getBuildingField(this.village.id, b.id, 'name', b.name);
        const toast = this.add
          .text(
            VIEWPORT.centerX,
            fxY - 108,
            t('village.buildingCompleteToast', { name: bNameLoc, booster: getBoosterLabel(result.giftBooster) }),
            {
              fontFamily: FONTS.ui,
              fontSize: '21px',
              fontStyle: '800',
              color: '#fffdf2',
              stroke: '#165e2d',
              strokeThickness: 6,
            }
          )
          .setOrigin(0.5)
          .setDepth(36);
        fitText(toast, VIEWPORT.width - 40, 14);
        this.tweens.add({
          targets: toast,
          y: fxY - 156,
          alpha: 0,
          duration: 1800,
          ease: 'Cubic.easeOut',
          onComplete: () => toast.destroy(),
        });
      }

      this.village.buildings.forEach((vb) => this._refreshBuildingNode(vb.id, result.availableStars));
      this._buildPlazaDailyGift();
      this._rebuildRestorationDrawer();
      this.isAnimatingBuild = false;

      if (result.villageCompletedNow) {
        this.time.delayedCall(450, () => {
          if (this.sys && this.sys.isActive()) {
            this._triggerVillageCelebration();
          }
        });
      }
    });
  }

  /* =========================================================
   * GRAND VILLAGE COMPLETION CELEBRATION (FIREWORKS + STORY + CROWN + BOOSTERS)
   * ======================================================= */

  _launchFireworkBurst(fx, fy, tintColor) {
    // Rocket trail rising to (fx, fy)
    const rocket = this.add
      .image(fx, Math.round(VIEWPORT.height * 0.53), ASSET_KEYS.sparkle)
      .setDisplaySize(22, 22)
      .setTint(tintColor)
      .setBlendMode('ADD')
      .setDepth(75);
    this.tweens.add({
      targets: rocket,
      y: fy,
      duration: 340,
      ease: 'Quad.easeOut',
      onComplete: () => {
        rocket.destroy();
        this.soundMgr.playColorPop(Phaser.Math.Between(2, 9));
        const ring = this.add
          .image(fx, fy, ASSET_KEYS.ring)
          .setDisplaySize(54, 54)
          .setTint(tintColor)
          .setBlendMode('ADD')
          .setDepth(75);
        this.tweens.add({
          targets: ring,
          scale: 2.8,
          alpha: 0,
          duration: 540,
          ease: 'Cubic.easeOut',
          onComplete: () => ring.destroy(),
        });

        const count = 14;
        for (let i = 0; i < count; i += 1) {
          const ang = (Math.PI * 2 * i) / count;
          const dist = Phaser.Math.Between(64, 140);
          const sp = this.add
            .image(fx, fy, i % 2 === 0 ? ASSET_KEYS.star : ASSET_KEYS.sparkle)
            .setDisplaySize(24, 24)
            .setTint(i % 2 === 0 ? tintColor : 0xfff59e)
            .setBlendMode('ADD')
            .setDepth(76);
          this.tweens.add({
            targets: sp,
            x: fx + Math.cos(ang) * dist,
            y: fy + Math.sin(ang) * dist + 28,
            scale: 0.12,
            alpha: 0,
            duration: 780,
            ease: 'Cubic.easeOut',
            onComplete: () => sp.destroy(),
          });
        }
      },
    });
  }

  _triggerVillageCelebration() {
    if (this.celebrationModal) return;
    const rewardRes = progressStore.claimVillageCompletionReward(this.village.id);
    if (!rewardRes.ok) return;

    this.soundMgr.playVaultWipe();
    this.time.delayedCall(260, () => this.soundMgr.playWin());

    // Multi-wave fireworks across sky
    const fwOffsetX = VIEWPORT.centerX - 360;
    const fireworkSpecs = [
      { delay: 0, x: fwOffsetX + 165, y: 210, col: 0xff5ca8 },
      { delay: 180, x: fwOffsetX + 545, y: 190, col: 0x4beeff },
      { delay: 360, x: fwOffsetX + 360, y: 150, col: 0xffe45e },
      { delay: 640, x: fwOffsetX + 215, y: 260, col: 0x5eff9a },
      { delay: 840, x: fwOffsetX + 510, y: 250, col: 0xc278ff },
      { delay: 1120, x: fwOffsetX + 360, y: 205, col: 0xffa43d },
    ];
    fireworkSpecs.forEach((fw) => {
      this.time.delayedCall(fw.delay, () => {
        if (this.sys && this.sys.isActive()) {
          this._launchFireworkBurst(fw.x, fw.y, fw.col);
        }
      });
    });

    // Build Celebration Modal Card
    const container = this.add.container(0, 0).setDepth(70);
    this.celebrationModal = container;

    const scrim = this.add
      .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0b1610, 0.72)
      .setInteractive();
    container.add(scrim);

    const cw = 612;
    const ch = 674;
    const fitScale = () =>
      Math.min(1, (VIEWPORT.width - 36) / cw, (VIEWPORT.height - 60) / ch);
    const card = this.add.container(VIEWPORT.centerX, VIEWPORT.centerY + 24);
    container.add(card);

    const onResize = () => {
      if (!container.scene) return;
      scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
      scrim.setSize(VIEWPORT.width, VIEWPORT.height);
      if (scrim.input && scrim.input.hitArea) {
        scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
      }
      card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY + 24);
      card.setScale(fitScale());
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    container.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    // Carved oak + golden rim celebration plaque
    const frame = this.add.graphics();
    frame.fillStyle(0x0d0703, 0.62);
    frame.fillRoundedRect(-cw / 2 + 6, -ch / 2 + 14, cw, ch, 34);
    frame.fillStyle(0x4a260c, 1);
    frame.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 34);
    frame.fillStyle(0x9a6131, 1);
    frame.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
    frame.lineStyle(4, 0xffe47a, 0.92);
    frame.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 27);
    card.add(frame);

    const pad = 18;
    const plate = this.add.graphics();
    plate.fillStyle(0xfbf3e3, 1);
    plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 20);
    card.add(plate);

    // Radiant Crown Crest at top
    const crownGlow = this.add
      .image(0, -ch / 2 + 64, ASSET_KEYS.glow)
      .setDisplaySize(172, 172)
      .setTint(this.village.crownColor || 0xffe46b)
      .setAlpha(0.55)
      .setBlendMode('ADD');
    card.add(crownGlow);

    const crownImg = this.add
      .image(0, -ch / 2 + 60, `village_crown_${this.village.id}`)
      .setDisplaySize(96, 96);
    card.add(crownImg);
    this.tweens.add({
      targets: crownImg,
      y: '-=8',
      duration: 1050,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const vNameLoc = getVillageField(this.village.id, 'name', this.village.name);
    const vCompleteTitle = this.add
      .text(0, -ch / 2 + 128, t('village.villageCompleteTitle', { name: vNameLoc }), {
        fontFamily: FONTS.display,
        fontSize: '34px',
        fontStyle: '700',
        color: '#4a260a',
      })
      .setOrigin(0.5);
    fitText(vCompleteTitle, cw - 72, 20);
    card.add(vCompleteTitle);

    // Lulu + Story Line box
    const rtlCel = isRtl();
    const storyY = -88;
    const storyBg = this.add.graphics();
    storyBg.fillStyle(0xf2e3c6, 1);
    storyBg.fillRoundedRect(-cw / 2 + 42, storyY - 68, cw - 84, 136, 18);
    storyBg.lineStyle(2, 0xd4b686, 0.9);
    storyBg.strokeRoundedRect(-cw / 2 + 42, storyY - 68, cw - 84, 136, 18);
    card.add(storyBg);

    card.add(this.add.image(rtlCel ? cw / 2 - 102 : -cw / 2 + 102, storyY, 'lulu_excited').setDisplaySize(102, 112));
    card.add(
      this.add
        .text(
          rtlCel ? cw / 2 - 160 : -cw / 2 + 160,
          storyY,
          getVillageField(this.village.id, 'completionStory', this.village.completionStory),
          {
            fontFamily: FONTS.ui,
            fontSize: '16.5px',
            fontStyle: '700',
            color: '#3f220a',
            wordWrap: { width: cw - 222 },
            lineSpacing: 4,
          }
        )
        .setOrigin(rtlCel ? 1 : 0, 0.5)
    );

    // Big Reward Box (Crown + Boosters)
    const rwY = 76;
    const rwBg = this.add.graphics();
    rwBg.fillStyle(0xfff9ee, 1);
    rwBg.fillRoundedRect(-cw / 2 + 42, rwY - 72, cw - 84, 144, 18);
    rwBg.lineStyle(2.5, 0xe8b948, 0.95);
    rwBg.strokeRoundedRect(-cw / 2 + 42, rwY - 72, cw - 84, 144, 18);
    card.add(rwBg);

    const royalRewardHead = this.add
      .text(0, rwY - 46, t('village.royalReward'), {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#9e5d10',
      })
      .setOrigin(0.5);
    fitText(royalRewardHead, cw - 110, 10);
    card.add(royalRewardHead);

    const crownNameLoc = getVillageField(this.village.id, 'crownName', rewardRes.crownName);
    const crownLine = this.add
      .text(0, rwY - 14, t('village.crownUnlocked', { crown: crownNameLoc }), {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '800',
        color: '#3c2008',
      })
      .setOrigin(0.5);
    fitText(crownLine, cw - 110, 13);
    card.add(crownLine);

    // Tally booster rewards cleanly
    const counts = { hammer: 0, shuffle: 0, freeSwap: 0 };
    rewardRes.boostersEarned.forEach((k) => {
      counts[k] = (counts[k] || 0) + 1;
    });
    const parts = [];
    if (counts.hammer) parts.push(`+${counts.hammer} ${getBoosterLabel('hammer')}`);
    if (counts.shuffle) parts.push(`+${counts.shuffle} ${getBoosterLabel('shuffle')}`);
    if (counts.freeSwap) parts.push(`+${counts.freeSwap} ${getBoosterLabel('freeSwap')}`);

    const partsTxt = this.add
      .text(0, rwY + 26, parts.join('   ·   '), {
        fontFamily: FONTS.ui,
        fontSize: '19px',
        fontStyle: '800',
        color: '#1b7a3d',
      })
      .setOrigin(0.5);
    fitText(partsTxt, cw - 110, 12);
    card.add(partsTxt);

    // Next Unlock Note or Grand Finale Note
    const nextV = rewardRes.nextVillage;
    const nextVName = nextV ? getVillageField(nextV.id, 'name', nextV.name) : '';
    const footerNote = nextV
      ? t('village.nextUnlocked', { name: nextVName })
      : t('village.allRestored');
    const footerTxt = this.add
      .text(0, ch / 2 - 148, footerNote, {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '800',
        color: nextV ? '#20679e' : '#7b3fa8',
      })
      .setOrigin(0.5);
    fitText(footerTxt, cw - 72, 12);
    card.add(footerTxt);

    // Action Buttons
    const btnY = ch / 2 - 74;
    if (nextV) {
      card.add(
        this._makeCelebrationBtn(-138, btnY, 248, 70, t('village.worldMap'), 'amber', () => {
          this.scene.start('VillageWorldScene', { newlyUnlockedId: nextV.id });
        })
      );
      card.add(
        this._makeCelebrationBtn(138, btnY, 268, 70, t('village.visitVillage', { name: nextVName }), 'green', () => {
          this.scene.start('VillageScene', {
            villageId: nextV.id,
            returnScene: 'VillageWorldScene',
          });
        })
      );
    } else {
      card.add(
        this._makeCelebrationBtn(-138, btnY, 248, 70, t('village.worldMap'), 'amber', () => {
          this.scene.start('VillageWorldScene');
        })
      );
      card.add(
        this._makeCelebrationBtn(138, btnY, 248, 70, t('village.admireKingdom'), 'green', () => {
          container.destroy(true);
          this.celebrationModal = null;
          this._buildPlazaDailyGift();
          this._rebuildRestorationDrawer();
        })
      );
    }

    const targetScale = fitScale();
    card.setScale(0.76 * targetScale).setAlpha(0);
    this.tweens.add({
      targets: card,
      scale: targetScale,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  _makeCelebrationBtn(x, y, w, h, label, style, onClick) {
    const btn = this.add.container(x, y);
    const palette =
      style === 'green'
        ? { top: 0x2cd96b, bot: 0x11853f, rim: 0x0a4a22 }
        : { top: 0xf4a825, bot: 0xc26e00, rim: 0x6f3c00 };

    const g = this.add.graphics();
    g.fillStyle(palette.rim, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 18);
    g.fillGradientStyle(palette.top, palette.top, palette.bot, palette.bot, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.fillStyle(0xffffff, 0.28);
    g.fillRoundedRect(-w / 2 + 12, -h / 2 + 5, w - 24, 18, 9);
    g.lineStyle(2.5, 0xfff5d1, 0.78);
    g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 16);
    btn.add(g);

    const fontSize = label.length > 16 ? '18px' : '21px';
    const cBtnTxt = this.add
      .text(0, -1, label, {
        fontFamily: FONTS.ui,
        fontSize,
        fontStyle: '800',
        color: '#ffffff',
        stroke: palette.rim,
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(cBtnTxt, w - 28, 12);
    btn.add(cBtnTxt);

    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: btn, scale: 0.94, duration: 65 }));
    hit.on('pointerout', () => this.tweens.add({ targets: btn, scale: 1, duration: 80 }));
    hit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      onClick();
    });
    btn.add(hit);
    return btn;
  }
}
