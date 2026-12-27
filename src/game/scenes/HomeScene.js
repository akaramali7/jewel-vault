import Phaser from 'phaser';
import {
  ASSET_KEYS,
  fitCoverSprite,
  FONTS,
  VIEWPORT,
} from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { progressStore } from '../core/ProgressStore.js';
import { getLocalDateKey } from '../config/dailyConfig.js';
import {
  getCompletedRestorationSteps,
  getNextAffordableBuilding,
  VILLAGES,
} from '../config/villageConfig.js';
import { openDailyChallengeModal } from '../ui/DailyChallengeModal.js';
import { openSettingsModal } from '../ui/SettingsModal.js';
import { openShopModal } from '../ui/ShopModal.js';
import { createLivesPill } from '../ui/LivesUi.js';
import { fitText, t } from '../i18n/index.js';
import {
  BUTTON_PALETTES,
  createNewBadge,
  drawBevelButton,
  drawCartIcon,
  drawGearIcon,
} from '../ui/ButtonArt.js';

/**
 * Clean, uncluttered Home screen:
 * 1. Top: Player name + Settings gear (Sound, Music, Pi Sign in/out, Privacy), safe-area padded.
 * 2. Middle: Jewel Vault logo + sleek "PLAY - Level X" button (~60% width, ~56px CSS height).
 * 3. Bottom: Two compact cards ("My Village" & "Daily Challenge", ~90px CSS height) with safe-area padding.
 * 4. Full-bleed cover background with zero floating gems near UI and zero WebGL mask artifacts.
 */
export class HomeScene extends Phaser.Scene {
  constructor() {
    super('HomeScene');
    this.soundMgr = soundManager;
    this.bgImage = null;
    this.scrim = null;
    this.bloom = null;
    this.motes = null;
    this.crest = null;
    this.playerNameText = null;
    this.livesPill = null;
    this.shopBtn = null;
    this.settingsBtn = null;
    this.settingsModal = null;
    this.logoGroup = null;
    this.playGroup = null;
    this.cardsGroup = null;
    this.unsubscribePi = null;
    this._onResize = null;
  }

  create() {
    piAuth.init();

    this._buildBackdrop();
    this._buildTopHeader();
    this._buildLogo();
    this._buildPlayButton();
    this._buildFeatureCards();
    this._layout();

    this.input.once('pointerdown', () => {
      this.soundMgr.unlock();
    });

    this.unsubscribePi = piAuth.subscribe(() => {
      this._refreshPlayerName();
    });
    this._refreshPlayerName();

    this._onResize = () => this._layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this._onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._onResize);
      if (this.unsubscribePi) {
        this.unsubscribePi();
        this.unsubscribePi = null;
      }
      this.settingsModal = null;
    });
  }

  _buildBackdrop() {
    this.bgImage = this.add.image(VIEWPORT.centerX, VIEWPORT.centerY, ASSET_KEYS.natureBg).setDepth(0);
    fitCoverSprite(this.bgImage, VIEWPORT.width, VIEWPORT.height, 1.02);
    this.scrim = this.add.graphics().setDepth(0.5);

    this.bloom = this.add
      .image(VIEWPORT.centerX, 380, ASSET_KEYS.glow)
      .setScale(4.4)
      .setTint(0xfff1bf)
      .setAlpha(0.28)
      .setBlendMode('ADD')
      .setDepth(0.8);
    this.tweens.add({
      targets: this.bloom,
      scale: { from: 4.1, to: 4.7 },
      alpha: { from: 0.22, to: 0.34 },
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  _rebuildMotes() {
    if (this.motes) {
      this.motes.destroy();
      this.motes = null;
    }
    this.motes = this.add
      .particles(0, 0, ASSET_KEYS.mote, {
        x: { min: 24, max: Math.max(48, VIEWPORT.width - 24) },
        y: { min: VIEWPORT.safeTop + 60, max: Math.max(120, VIEWPORT.height - VIEWPORT.safeBottom - 40) },
        speedX: { min: -10, max: 12 },
        speedY: { min: -20, max: -7 },
        scale: { start: 0.18, end: 0.46 },
        alpha: { start: 0, end: 0.44 },
        lifespan: { min: 4200, max: 7200 },
        frequency: 440,
        quantity: 1,
        blendMode: 'ADD',
      })
      .setDepth(1);
  }

  _buildTopHeader() {
    const topY = VIEWPORT.safeTop + 46;
    this.crest = this.add.image(VIEWPORT.hudLeft + 38, topY, ASSET_KEYS.crown).setDisplaySize(28, 28).setDepth(10);
    this.crest.setAlpha(0.96);

    this.playerNameText = this.add
      .text(VIEWPORT.hudLeft + 60, topY, t('common.guest'), {
        fontFamily: FONTS.ui,
        fontSize: '22px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#2b1607',
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5)
      .setDepth(10);

    this.livesPill = createLivesPill(this, VIEWPORT.hudRight - 220, topY, {
      width: 138,
      height: 44,
      depth: 10,
    });

    this.shopBtn = this._createShopButton(VIEWPORT.hudRight - 110, topY, () => {
      if (this.settingsModal) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      openShopModal(this);
    });

    this.settingsBtn = this._createSettingsButton(VIEWPORT.hudRight - 50, topY, () => {
      if (this.settingsModal) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.settingsModal = openSettingsModal(this, () => {
        this.settingsModal = null;
      });
    });
  }

  _createShopButton(x, y, onClick) {
    const c = this.add.container(x, y).setDepth(10);
    const bg = this.add.graphics();
    drawBevelButton(bg, 48, 48, 13, BUTTON_PALETTES.gold, { shadowY: 3.5, lip: 3.5, strokeW: 2.8 });
    c.add(bg);

    const cart = this.add.graphics();
    drawCartIcon(cart);
    cart.setPosition(0, -1).setScale(0.92);
    c.add(cart);

    const badge = createNewBadge(this, 18, -22, t('shop.newBadge'));
    badge.setScale(0.76);
    c.add(badge);

    const hit = this.add.rectangle(0, 0, 58, 58, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.9, duration: 75, yoyo: true }));
    hit.on('pointerup', onClick);
    c.add(hit);
    return c;
  }

  _createSettingsButton(x, y, onClick) {
    const c = this.add.container(x, y).setDepth(10);
    const bg = this.add.graphics();
    drawBevelButton(bg, 48, 48, 13, BUTTON_PALETTES.wood, { shadowY: 3.5, lip: 3.5, strokeW: 2.8 });
    c.add(bg);

    const gear = this.add.graphics();
    drawGearIcon(gear, 0xa8642d);
    c.add(gear);

    const hit = this.add.rectangle(0, 0, 58, 58, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.9, duration: 75, yoyo: true }));
    hit.on('pointerup', onClick);
    c.add(hit);
    return c;
  }

  _refreshPlayerName() {
    if (!this.playerNameText) return;
    const user = piAuth.getUser();
    const raw = user && user.username ? user.username : t('common.guest');
    const label = raw.length > 14 ? `${raw.slice(0, 13)}…` : raw;
    this.playerNameText.setText(label);
    fitText(this.playerNameText, 220, 14);
  }

  _buildLogo() {
    this.logoGroup = this.add.container(VIEWPORT.centerX, 380).setDepth(5);

    const crownGlow = this.add
      .image(0, -112, ASSET_KEYS.glow)
      .setScale(1.85)
      .setTint(0xffe680)
      .setAlpha(0.5)
      .setBlendMode('ADD');
    this.logoGroup.add(crownGlow);

    const crown = this.add.image(0, -114, ASSET_KEYS.crown).setDisplaySize(94, 94);
    this.logoGroup.add(crown);
    this.tweens.add({
      targets: [crown, crownGlow],
      y: '-=8',
      duration: 1550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const pw = 500;
    const ph = 154;
    const plaque = this.add.graphics();
    plaque.fillStyle(0x1f1005, 0.44);
    plaque.fillRoundedRect(-pw / 2, -ph / 2 + 10, pw, ph, 30);
    plaque.fillStyle(0x4d280c, 1);
    plaque.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 28);
    plaque.fillGradientStyle(0x9a5c2a, 0x9a5c2a, 0x673915, 0x673915, 1);
    plaque.fillRoundedRect(-pw / 2 + 7, -ph / 2 + 7, pw - 14, ph - 14, 23);
    plaque.fillStyle(0xffffff, 0.14);
    plaque.fillRoundedRect(-pw / 2 + 22, -ph / 2 + 12, pw - 44, 30, 13);
    plaque.lineStyle(4.5, 0xffdc7a, 0.96);
    plaque.strokeRoundedRect(-pw / 2 + 5, -ph / 2 + 5, pw - 10, ph - 10, 25);
    plaque.lineStyle(2, 0xfff5cf, 0.72);
    plaque.strokeRoundedRect(-pw / 2 + 12, -ph / 2 + 12, pw - 24, ph - 24, 19);
    this.logoGroup.add(plaque);

    const titleMain = this.add
      .text(0, -13, 'Jewel Vault', {
        fontFamily: FONTS.display,
        fontSize: '70px',
        fontStyle: '700',
        color: '#fff6cf',
        stroke: '#3c1d07',
        strokeThickness: 11,
      })
      .setOrigin(0.5);
    titleMain.setShadow(0, 6, 'rgba(32,14,4,0.58)', 8, true, true);
    this.logoGroup.add(titleMain);

    const subtitle = this.add
      .text(0, 42, t('home.subtitle'), {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '800',
        color: '#ffe6a3',
        stroke: '#3c1d07',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(subtitle, pw - 42, 12);
    this.logoGroup.add(subtitle);

    [
      { x: -pw / 2 + 14, y: -ph / 2 + 16, delay: 200 },
      { x: pw / 2 - 14, y: ph / 2 - 18, delay: 1100 },
    ].forEach((s) => {
      const sp = this.add
        .image(s.x, s.y, ASSET_KEYS.sparkle)
        .setDisplaySize(36, 36)
        .setAlpha(0)
        .setBlendMode('ADD');
      this.logoGroup.add(sp);
      this.tweens.add({
        targets: sp,
        scale: { from: 0.35, to: 1.05 },
        alpha: { from: 0, to: 0.9 },
        angle: 90,
        duration: 640,
        yoyo: true,
        delay: s.delay,
        repeat: -1,
        repeatDelay: 2200,
        ease: 'Sine.easeInOut',
      });
    });
  }

  _buildPlayButton() {
    const currentLevel = progressStore.getUnlockedMax();
    const btnW = 432; // 60% of 720 logical width
    const btnH = 104; // ~56px CSS height on 375-390px phone screens

    this.playGroup = this.add.container(VIEWPORT.centerX, 660).setDepth(5);

    const glow = this.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(btnW * 1.24, btnH * 1.85)
      .setTint(0x5eff9a)
      .setAlpha(0.26)
      .setBlendMode('ADD');
    this.playGroup.add(glow);

    const g = this.add.graphics();
    g.fillStyle(0x072b15, 0.52);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 10, btnW, btnH, 28);
    g.fillStyle(0x0c5427, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 5, btnW, btnH, 26);
    g.fillGradientStyle(0x2cd96b, 0x2cd96b, 0x11853f, 0x11853f, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 26);
    g.fillStyle(0xffffff, 0.28);
    g.fillRoundedRect(-btnW / 2 + 18, -btnH / 2 + 8, btnW - 36, 28, 13);
    g.lineStyle(4, 0xfff3c4, 0.92);
    g.strokeRoundedRect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, btnH - 4, 24);
    this.playGroup.add(g);

    const labelStr = t('home.playLevel', { n: currentLevel });
    const labelFontSize = currentLevel >= 100 ? '30px' : '33px';
    const label = this.add
      .text(16, -1, labelStr, {
        fontFamily: FONTS.ui,
        fontSize: labelFontSize,
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#0a4a22',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    fitText(label, btnW - 92, 18);

    const triX = Math.max(-btnW / 2 + 34, -label.displayWidth / 2 - 12);
    const tri = this.add.graphics();
    tri.fillStyle(0xffffff, 1);
    tri.fillTriangle(triX - 8, -14, triX - 8, 14, triX + 15, 0);
    this.playGroup.add(tri);
    this.playGroup.add(label);

    const hit = this.add
      .rectangle(0, 0, btnW + 8, btnH + 8, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      const base = this.playGroup.getData('baseScale') || 1;
      this.tweens.add({ targets: this.playGroup, scale: base * 0.94, duration: 75 });
    });
    hit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('MapScene', {
        highlightLevel: currentLevel,
      });
    });
    hit.on('pointerout', () => {
      const base = this.playGroup.getData('baseScale') || 1;
      this.tweens.add({
        targets: this.playGroup,
        scale: base,
        duration: 90,
      });
    });
    this.playGroup.add(hit);
  }

  _buildFeatureCards() {
    this.cardsGroup = this.add.container(VIEWPORT.centerX, 1020).setDepth(5);

    const cw = 312;
    const ch = 168; // ~90px CSS height on mobile portrait
    const gap = 22;
    const offsetX = cw / 2 + gap / 2;

    const villageState = progressStore.getVillageState();
    const availStars = progressStore.getAvailableVillageStars();
    const nextBuild = getNextAffordableBuilding(
      villageState.buildings,
      availStars,
      villageState.unlockedVillages
    );
    const giftCount = progressStore.getAvailableVillageGiftCount();
    const crownCount = villageState.crownCount || 0;
    const doneSteps = getCompletedRestorationSteps(villageState.buildings);

    let villageLine = t('home.villageRestore');
    if (giftCount > 0) {
      villageLine = t('home.villageGiftReady');
    } else if (nextBuild) {
      villageLine = t('home.villageBuildReady', { n: availStars });
    } else if (crownCount >= VILLAGES.length) {
      villageLine = t('home.villageAllRebuilt', { n: VILLAGES.length });
    } else if (doneSteps > 0) {
      villageLine = t('home.villageStarsSaved', { n: availStars });
    }

    const todayKey = getLocalDateKey();
    const dailyStatus = progressStore.getDailyStatus(todayKey);
    let dailyLine = t('home.dailyWinBonus');
    if (dailyStatus.completedToday) {
      dailyLine = t('home.dailyDoneStreak', { n: dailyStatus.effectiveStreak });
    } else if (dailyStatus.effectiveStreak > 0) {
      dailyLine = t('home.dailyPlayStreak', { n: dailyStatus.effectiveStreak });
    }

    const vIconKey = this.textures.exists('village_fountain_3') ? 'village_fountain_3' : ASSET_KEYS.star;
    const vCard = this._createCompactFeatureCard({
      x: -offsetX,
      w: cw,
      h: ch,
      shadowCol: 0x281506,
      rimCol: 0x4a260c,
      topCol: 0xc8823c,
      botCol: 0x874e1e,
      strokeCol: nextBuild || giftCount > 0 ? 0xffe478 : 0xffdfad,
      glowTint: nextBuild || giftCount > 0 ? 0xffdf6b : 0,
      iconKey: vIconKey,
      iconSize: 60,
      title: t('home.myVillage'),
      titleStroke: '#3a1d08',
      subtitle: villageLine,
      subtitleCol: nextBuild || giftCount > 0 ? '#fff18c' : '#ffe8c2',
      subtitleStroke: '#3a1d08',
      onClick: () => {
        this.scene.start('VillageWorldScene', { returnScene: 'HomeScene' });
      },
    });
    this.cardsGroup.add(vCard);

    if (giftCount > 0 && this.textures.exists('icon_gift_chest')) {
      const giftBadge = this.add.container(cw / 2 - 22, -ch / 2 + 12);
      const giftGlow = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(96, 96)
        .setTint(0xffe066)
        .setAlpha(0.65)
        .setBlendMode('ADD');
      giftBadge.add(giftGlow);

      const giftRing = this.add.graphics();
      giftRing.fillStyle(0x4a260c, 1);
      giftRing.fillCircle(0, 2, 26);
      giftRing.fillStyle(0xffdf6b, 1);
      giftRing.fillCircle(0, 0, 25);
      giftRing.lineStyle(3, 0x6b3204, 1);
      giftRing.strokeCircle(0, 0, 25);
      giftBadge.add(giftRing);

      const giftIcon = this.add.image(0, -1, 'icon_gift_chest').setDisplaySize(36, 38);
      giftBadge.add(giftIcon);

      const spark = this.add
        .image(20, -18, ASSET_KEYS.sparkle)
        .setDisplaySize(22, 22)
        .setTint(0xfff6b0)
        .setBlendMode('ADD');
      giftBadge.add(spark);

      vCard.add(giftBadge);

      this.tweens.add({
        targets: giftBadge,
        scale: { from: 0.94, to: 1.1 },
        y: { from: -ch / 2 + 12, to: -ch / 2 + 6 },
        duration: 740,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: giftGlow,
        alpha: { from: 0.35, to: 0.85 },
        duration: 680,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: spark,
        angle: 180,
        alpha: { from: 0.35, to: 1 },
        scale: { from: 0.7, to: 1.15 },
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
    }

    const flameKey = this.textures.exists('icon_flame') ? 'icon_flame' : ASSET_KEYS.star;
    const dCard = this._createCompactFeatureCard({
      x: offsetX,
      w: cw,
      h: ch,
      shadowCol: 0x0c2432,
      rimCol: 0x164259,
      topCol: 0x2c83ad,
      botCol: 0x1a5373,
      strokeCol: dailyStatus.completedToday ? 0x9cf0b4 : 0xffe49e,
      glowTint: dailyStatus.completedToday ? 0 : 0x69d6ff,
      iconKey: flameKey,
      iconSize: 58,
      iconTint: dailyStatus.completedToday ? 0xb5ffc8 : null,
      title: t('home.dailyChallenge'),
      titleStroke: '#11354a',
      subtitle: dailyLine,
      subtitleCol: dailyStatus.completedToday ? '#a8ffc0' : '#ffeaa3',
      subtitleStroke: '#11354a',
      onClick: () => {
        openDailyChallengeModal(this);
      },
    });
    this.cardsGroup.add(dCard);
  }

  _createCompactFeatureCard(cfg) {
    const card = this.add.container(cfg.x, 0);
    const { w, h } = cfg;

    if (cfg.glowTint) {
      const glow = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(w * 1.18, h * 1.35)
        .setTint(cfg.glowTint)
        .setAlpha(0.28)
        .setBlendMode('ADD');
      card.add(glow);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.18, to: 0.42 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const g = this.add.graphics();
    g.fillStyle(cfg.shadowCol, 0.5);
    g.fillRoundedRect(-w / 2, -h / 2 + 8, w, h, 24);
    g.fillStyle(cfg.rimCol, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 22);
    g.fillGradientStyle(cfg.topCol, cfg.topCol, cfg.botCol, cfg.botCol, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.fillStyle(0xffffff, 0.18);
    g.fillRoundedRect(-w / 2 + 14, -h / 2 + 7, w - 28, 22, 10);
    g.lineStyle(3, cfg.strokeCol, 0.92);
    g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 20);
    card.add(g);

    const icon = this.add.image(0, -34, cfg.iconKey).setDisplaySize(cfg.iconSize, cfg.iconSize);
    if (cfg.iconTint) icon.setTint(cfg.iconTint);
    card.add(icon);

    const titleTxt = this.add
      .text(0, 18, cfg.title, {
        fontFamily: FONTS.ui,
        fontSize: '24px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: cfg.titleStroke,
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(titleTxt, w - 28, 16);
    card.add(titleTxt);

    const subTxt = this.add
      .text(0, 49, cfg.subtitle, {
        fontFamily: FONTS.ui,
        fontSize: '15px',
        fontStyle: '800',
        color: cfg.subtitleCol,
        stroke: cfg.subtitleStroke,
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    fitText(subTxt, w - 24, 11);
    card.add(subTxt);

    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: card, scale: 0.95, duration: 75 }));
    hit.on('pointerout', () => this.tweens.add({ targets: card, scale: 1, duration: 90 }));
    hit.on('pointerup', () => {
      this.tweens.add({ targets: card, scale: 1, duration: 90 });
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      cfg.onClick();
    });
    card.add(hit);

    return card;
  }

  _layout() {
    if (!this.sys || !this.sys.settings || this.sys.settings.status >= Phaser.Scenes.SHUTDOWN) return;
    const w = Math.max(VIEWPORT.width, this.scale?.width || 0);
    const h = Math.max(VIEWPORT.height, this.scale?.height || 0);
    const cx = Math.round(w / 2);

    fitCoverSprite(this.bgImage, w, h, 1.02);

    if (this.scrim) {
      this.scrim.clear();
      this.scrim.fillGradientStyle(0x183f5e, 0x183f5e, 0x102819, 0x102819, 0.18, 0.18, 0.34, 0.34);
      this.scrim.fillRect(0, 0, w, h);
    }

    const topY = VIEWPORT.safeTop + 46;
    const headerBottom = topY + 32;
    if (this.crest) this.crest.setPosition(VIEWPORT.hudLeft + 38, topY);
    if (this.playerNameText) this.playerNameText.setPosition(VIEWPORT.hudLeft + 60, topY);
    if (this.livesPill) this.livesPill.setPosition(VIEWPORT.hudRight - 220, topY);
    if (this.shopBtn) this.shopBtn.setPosition(VIEWPORT.hudRight - 110, topY);
    if (this.settingsBtn) this.settingsBtn.setPosition(VIEWPORT.hudRight - 50, topY);

    // Compact cards anchored near bottom with safe-area padding
    const cardRawW = 646;
    const cardHalfH = 84;
    const cardFit = Math.min(1, (w - VIEWPORT.safeLeft - VIEWPORT.safeRight - 36) / cardRawW);
    const bottomPad = VIEWPORT.safeBottom + Math.round(Math.max(36, Math.min(72, h * 0.045)));
    const cardsY = h - bottomPad - Math.round(cardHalfH * cardFit);
    const cardsTop = cardsY - Math.round(cardHalfH * cardFit);
    if (this.cardsGroup) {
      this.cardsGroup.setPosition(cx, cardsY);
      this.cardsGroup.setScale(cardFit);
    }

    // Even vertical spacing from top header -> logo -> Play -> bottom cards
    const logoTopReach = 161;
    const logoBotReach = 77;
    const logoTotalH = logoTopReach + logoBotReach;
    const playH = 104;
    const totalContentH = logoTotalH + playH;
    const availH = Math.max(320, cardsTop - headerBottom);

    const heroFit = Math.min(1, (w - VIEWPORT.safeLeft - VIEWPORT.safeRight - 44) / 500, (availH - 72) / totalContentH);
    const safeHeroFit = Math.max(0.72, heroFit);
    const gap = Math.max(20, Math.round((availH - totalContentH * safeHeroFit) / 3));

    const logoWorldY = headerBottom + gap + Math.round(logoTopReach * safeHeroFit);
    const playWorldY =
      logoWorldY + Math.round(logoBotReach * safeHeroFit) + gap + Math.round((playH / 2) * safeHeroFit);

    if (this.logoGroup) {
      this.logoGroup.setPosition(cx, logoWorldY);
      this.logoGroup.setScale(safeHeroFit);
    }
    if (this.playGroup) {
      const playWScale = Math.min(safeHeroFit, (w * 0.62) / 432);
      this.playGroup.setPosition(cx, playWorldY);
      this.playGroup.setData('baseScale', playWScale);
      this.playGroup.setScale(playWScale);
    }

    if (this.bloom) {
      this.bloom.setPosition(cx, logoWorldY);
    }

    this._rebuildMotes();
  }
}
