import Phaser from 'phaser';
import {
  ASSET_KEYS,
  FONTS,
  JEWEL_TYPES,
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

/**
 * Redesigned Home screen built for 3-second clarity:
 * 1. Top: Player name + Settings gear (Sound, Music, Pi Sign in/out, Privacy).
 * 2. Middle: Jewel Vault logo + one huge "PLAY - Level X" button.
 * 3. Below: Two large cards ("My Village" & "Daily Challenge") with icon + one short line.
 */
export class HomeScene extends Phaser.Scene {
  constructor() {
    super('HomeScene');
    this.soundMgr = soundManager;
    this.bgImage = null;
    this.scrim = null;
    this.bloom = null;
    this.motes = null;
    this.jewelSpecs = [];
    this.crest = null;
    this.playerNameText = null;
    this.settingsBtn = null;
    this.settingsModal = null;
    this.logoGroup = null;
    this.playGroup = null;
    this.cardsGroup = null;
    this.maskShape = null;
    this.shine = null;
    this.shineTween = null;
    this.unsubscribePi = null;
    this._onResize = null;
  }

  create() {
    piAuth.init();

    this._buildBackdrop();
    this._buildFloatingJewels();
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
    this.scrim = this.add.graphics().setDepth(0.5);

    this.bloom = this.add
      .image(VIEWPORT.centerX, 380, ASSET_KEYS.glow)
      .setScale(5.2)
      .setTint(0xfff1bf)
      .setAlpha(0.34)
      .setBlendMode('ADD')
      .setDepth(0.8);
    this.tweens.add({
      targets: this.bloom,
      scale: { from: 4.8, to: 5.5 },
      alpha: { from: 0.26, to: 0.42 },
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
        x: { min: 16, max: Math.max(40, VIEWPORT.width - 16) },
        y: { min: 40, max: Math.max(80, VIEWPORT.height - 20) },
        speedX: { min: -12, max: 14 },
        speedY: { min: -24, max: -8 },
        scale: { start: 0.22, end: 0.62 },
        alpha: { start: 0, end: 0.56 },
        lifespan: { min: 4200, max: 7200 },
        frequency: 360,
        quantity: 1,
        blendMode: 'ADD',
      })
      .setDepth(1);
  }

  _buildFloatingJewels() {
    const placements = [
      { idx: 0, rx: -274, ry: 0.14, size: 84, angle: -16, bob: 13, dur: 2400, depth: 2 },
      { idx: 3, rx: 274, ry: 0.15, size: 82, angle: 14, bob: 15, dur: 2650, depth: 2 },
      { idx: 1, rx: -308, ry: 0.44, size: 78, angle: 10, bob: 12, dur: 2250, depth: 2 },
      { idx: 4, rx: 308, ry: 0.45, size: 82, angle: -12, bob: 14, dur: 2550, depth: 2 },
      { idx: 2, rx: -288, ry: 0.68, size: 74, angle: -10, bob: 11, dur: 2800, depth: 2 },
      { idx: 5, rx: 288, ry: 0.67, size: 78, angle: 15, bob: 12, dur: 2350, depth: 2 },
    ];

    this.jewelSpecs = [];
    placements.forEach((p, i) => {
      const jewelDef = JEWEL_TYPES[p.idx % JEWEL_TYPES.length];
      const holder = this.add.container(VIEWPORT.centerX + p.rx, VIEWPORT.height * p.ry).setDepth(p.depth);
      const bobInner = this.add.container(0, 0);
      holder.add(bobInner);

      const halo = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(p.size * 1.45, p.size * 1.45)
        .setTint(jewelDef.lightHex)
        .setAlpha(0.3)
        .setBlendMode('ADD');
      bobInner.add(halo);

      const gem = this.add.image(0, 0, jewelDef.textureKey).setDisplaySize(p.size, p.size);
      gem.setAngle(p.angle);
      bobInner.add(gem);

      this.tweens.add({
        targets: bobInner,
        y: -p.bob,
        duration: p.dur,
        delay: i * 190,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: gem,
        angle: p.angle + (i % 2 === 0 ? 7 : -7),
        duration: p.dur * 1.28,
        delay: i * 140,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const glint = this.add
        .image(p.size * 0.24, -p.size * 0.24, ASSET_KEYS.sparkle)
        .setDisplaySize(30, 30)
        .setAlpha(0)
        .setBlendMode('ADD');
      bobInner.add(glint);
      this.tweens.add({
        targets: glint,
        scale: { from: 0.4, to: 1.08 },
        alpha: { from: 0, to: 0.92 },
        angle: 90,
        duration: 620,
        yoyo: true,
        hold: 120,
        repeat: -1,
        repeatDelay: 1700 + i * 380,
        ease: 'Sine.easeInOut',
      });

      this.jewelSpecs.push({ holder, rx: p.rx, ry: p.ry });
    });
  }

  _buildTopHeader() {
    this.crest = this.add.image(42, 54, ASSET_KEYS.crown).setDisplaySize(30, 30).setDepth(10);
    this.crest.setAlpha(0.96);

    this.playerNameText = this.add
      .text(64, 54, 'Guest', {
        fontFamily: FONTS.ui,
        fontSize: '22px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#2b1607',
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5)
      .setDepth(10);

    this.settingsBtn = this._createSettingsButton(662, 54, () => {
      if (this.settingsModal) return;
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.settingsModal = openSettingsModal(this, () => {
        this.settingsModal = null;
      });
    });
  }

  _createSettingsButton(x, y, onClick) {
    const c = this.add.container(x, y).setDepth(10);
    const bg = this.add.graphics();
    bg.fillStyle(0x3b1e0a, 0.55);
    bg.fillCircle(0, 3, 26);
    bg.fillStyle(0xa86732, 1);
    bg.fillCircle(0, 0, 26);
    bg.lineStyle(2.5, 0xffdfad, 0.82);
    bg.strokeCircle(0, 0, 25);
    c.add(bg);

    const gear = this.add.graphics();
    gear.fillStyle(0xfff6e0, 1);
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const gx = Math.cos(a) * 11.2;
      const gy = Math.sin(a) * 11.2;
      gear.fillCircle(gx, gy, 3.2);
    }
    gear.fillCircle(0, 0, 9.8);
    gear.fillStyle(0xa86732, 1);
    gear.fillCircle(0, 0, 4.6);
    c.add(gear);

    const hit = this.add.circle(0, 0, 32, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.9, duration: 75, yoyo: true }));
    hit.on('pointerup', onClick);
    c.add(hit);
    return c;
  }

  _refreshPlayerName() {
    if (!this.playerNameText) return;
    const user = piAuth.getUser();
    const raw = user && user.username ? user.username : 'Guest';
    const label = raw.length > 18 ? `${raw.slice(0, 17)}…` : raw;
    this.playerNameText.setText(label);
  }

  _buildLogo() {
    this.logoGroup = this.add.container(VIEWPORT.centerX, 390).setDepth(5);

    const crownGlow = this.add
      .image(0, -142, ASSET_KEYS.glow)
      .setScale(2.2)
      .setTint(0xffe680)
      .setAlpha(0.56)
      .setBlendMode('ADD');
    this.logoGroup.add(crownGlow);

    const crown = this.add.image(0, -148, ASSET_KEYS.crown).setDisplaySize(116, 116);
    this.logoGroup.add(crown);
    this.tweens.add({
      targets: [crown, crownGlow],
      y: '-=10',
      duration: 1550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const pw = 576;
    const ph = 188;
    const plaque = this.add.graphics();
    plaque.fillStyle(0x1f1005, 0.46);
    plaque.fillRoundedRect(-pw / 2, -ph / 2 + 12, pw, ph, 34);
    plaque.fillStyle(0x4d280c, 1);
    plaque.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 32);
    plaque.fillGradientStyle(0x9a5c2a, 0x9a5c2a, 0x673915, 0x673915, 1);
    plaque.fillRoundedRect(-pw / 2 + 8, -ph / 2 + 8, pw - 16, ph - 16, 26);
    plaque.fillStyle(0xffffff, 0.14);
    plaque.fillRoundedRect(-pw / 2 + 24, -ph / 2 + 14, pw - 48, 38, 16);
    plaque.lineStyle(5, 0xffdc7a, 0.96);
    plaque.strokeRoundedRect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, ph - 12, 28);
    plaque.lineStyle(2, 0xfff5cf, 0.72);
    plaque.strokeRoundedRect(-pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 28, 22);
    this.logoGroup.add(plaque);

    this.maskShape = this.make.graphics({ x: 0, y: 0, add: false });
    const shineMask = this.maskShape.createGeometryMask();

    this.shine = this.add.graphics().setBlendMode('ADD').setDepth(6);
    this.shine.fillStyle(0xfff4c4, 0.24);
    this.shine.fillPoints(
      [
        { x: -70, y: -ph },
        { x: -12, y: -ph },
        { x: 56, y: ph },
        { x: -2, y: ph },
      ],
      true
    );
    this.shine.setMask(shineMask);

    const titleMain = this.add
      .text(0, -14, 'Jewel Vault', {
        fontFamily: FONTS.display,
        fontSize: '82px',
        fontStyle: '700',
        color: '#fff6cf',
        stroke: '#3c1d07',
        strokeThickness: 12,
      })
      .setOrigin(0.5);
    titleMain.setShadow(0, 7, 'rgba(32,14,4,0.58)', 8, true, true);
    this.logoGroup.add(titleMain);

    const subtitle = this.add
      .text(0, 52, 'Match Gems & Restore Kingdoms', {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '800',
        color: '#ffe6a3',
        stroke: '#3c1d07',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.logoGroup.add(subtitle);

    this.tweens.add({
      targets: this.logoGroup,
      scale: { from: 0.985, to: 1.022 },
      duration: 1850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    [
      { x: -pw / 2 + 12, y: -ph / 2 + 18, delay: 200 },
      { x: pw / 2 - 14, y: ph / 2 - 22, delay: 1100 },
    ].forEach((s) => {
      const sp = this.add
        .image(s.x, s.y, ASSET_KEYS.sparkle)
        .setDisplaySize(44, 44)
        .setAlpha(0)
        .setBlendMode('ADD');
      this.logoGroup.add(sp);
      this.tweens.add({
        targets: sp,
        scale: { from: 0.35, to: 1.15 },
        alpha: { from: 0, to: 0.95 },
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
    const btnW = 556;
    const btnH = 128;

    this.playGroup = this.add.container(VIEWPORT.centerX, 660).setDepth(5);

    const glow = this.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(btnW * 1.32, btnH * 2.1)
      .setTint(0x5eff9a)
      .setAlpha(0.32)
      .setBlendMode('ADD');
    this.playGroup.add(glow);

    const g = this.add.graphics();
    g.fillStyle(0x072b15, 0.56);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 12, btnW, btnH, 34);
    g.fillStyle(0x0c5427, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 6, btnW, btnH, 32);
    g.fillGradientStyle(0x2cd96b, 0x2cd96b, 0x11853f, 0x11853f, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 32);
    g.fillStyle(0xffffff, 0.3);
    g.fillRoundedRect(-btnW / 2 + 22, -btnH / 2 + 9, btnW - 44, 36, 16);
    g.lineStyle(4.5, 0xfff3c4, 0.92);
    g.strokeRoundedRect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, btnH - 4, 30);
    this.playGroup.add(g);

    const labelStr = `PLAY - Level ${currentLevel}`;
    const labelFontSize = currentLevel >= 100 ? '38px' : '42px';
    const label = this.add
      .text(20, -1, labelStr, {
        fontFamily: FONTS.ui,
        fontSize: labelFontSize,
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#0a4a22',
        strokeThickness: 7,
      })
      .setOrigin(0.5);

    const triX = Math.max(-btnW / 2 + 52, -label.width / 2 - 22);
    const tri = this.add.graphics();
    tri.fillStyle(0xffffff, 1);
    tri.fillTriangle(triX - 10, -17, triX - 10, 17, triX + 18, 0);
    this.playGroup.add(tri);
    this.playGroup.add(label);

    const pulseTween = this.tweens.add({
      targets: this.playGroup,
      scale: { from: 1, to: 1.035 },
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const hit = this.add
      .rectangle(0, 0, btnW + 8, btnH + 8, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      pulseTween.pause();
      this.tweens.add({ targets: this.playGroup, scale: 0.94, duration: 75 });
    });
    hit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('GameScene', {
        levelIndex: Math.max(0, currentLevel - 1),
        returnScene: 'MapScene',
      });
    });
    hit.on('pointerout', () => {
      this.tweens.add({
        targets: this.playGroup,
        scale: 1,
        duration: 90,
        onComplete: () => pulseTween.resume(),
      });
    });
    this.playGroup.add(hit);
  }

  _buildFeatureCards() {
    this.cardsGroup = this.add.container(VIEWPORT.centerX, 1020).setDepth(5);

    const cw = 304;
    const ch = 210;
    const gap = 28;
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

    let villageLine = 'Restore buildings with ★';
    if (giftCount > 0) {
      villageLine = 'Free daily gift ready!';
    } else if (nextBuild) {
      villageLine = `Build now (${availStars} ★ ready)`;
    } else if (crownCount >= VILLAGES.length) {
      villageLine = `All ${VILLAGES.length} kingdoms rebuilt!`;
    } else if (doneSteps > 0) {
      villageLine = `${availStars} ★ saved to build`;
    }

    const todayKey = getLocalDateKey();
    const dailyStatus = progressStore.getDailyStatus(todayKey);
    let dailyLine = 'Win bonus ★ every day';
    if (dailyStatus.completedToday) {
      dailyLine = `Done today · ${dailyStatus.effectiveStreak}d streak ✓`;
    } else if (dailyStatus.effectiveStreak > 0) {
      dailyLine = `Play today · ${dailyStatus.effectiveStreak}d streak`;
    }

    // 1. Left Card: My Village
    const vIconKey = this.textures.exists('village_fountain_3') ? 'village_fountain_3' : ASSET_KEYS.star;
    const vCard = this._createLargeFeatureCard({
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
      iconSize: 78,
      title: 'My Village',
      titleStroke: '#3a1d08',
      subtitle: villageLine,
      subtitleCol: nextBuild || giftCount > 0 ? '#fff18c' : '#ffe8c2',
      subtitleStroke: '#3a1d08',
      onClick: () => {
        this.scene.start('VillageWorldScene', { returnScene: 'HomeScene' });
      },
    });
    this.cardsGroup.add(vCard);

    // 2. Right Card: Daily Challenge
    const flameKey = this.textures.exists('icon_flame') ? 'icon_flame' : ASSET_KEYS.star;
    const dCard = this._createLargeFeatureCard({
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
      iconSize: 74,
      iconTint: dailyStatus.completedToday ? 0xb5ffc8 : null,
      title: 'Daily Challenge',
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

  _createLargeFeatureCard(cfg) {
    const card = this.add.container(cfg.x, 0);
    const { w, h } = cfg;

    if (cfg.glowTint) {
      const glow = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(w * 1.25, h * 1.45)
        .setTint(cfg.glowTint)
        .setAlpha(0.32)
        .setBlendMode('ADD');
      card.add(glow);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.2, to: 0.48 },
        duration: 1150,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const g = this.add.graphics();
    g.fillStyle(cfg.shadowCol, 0.54);
    g.fillRoundedRect(-w / 2, -h / 2 + 10, w, h, 26);
    g.fillStyle(cfg.rimCol, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 24);
    g.fillGradientStyle(cfg.topCol, cfg.topCol, cfg.botCol, cfg.botCol, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    g.fillStyle(0xffffff, 0.18);
    g.fillRoundedRect(-w / 2 + 16, -h / 2 + 8, w - 32, 30, 13);
    g.lineStyle(3.5, cfg.strokeCol, 0.92);
    g.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 22);
    card.add(g);

    const icon = this.add.image(0, -34, cfg.iconKey).setDisplaySize(cfg.iconSize, cfg.iconSize);
    if (cfg.iconTint) icon.setTint(cfg.iconTint);
    card.add(icon);

    card.add(
      this.add
        .text(0, 28, cfg.title, {
          fontFamily: FONTS.ui,
          fontSize: '27px',
          fontStyle: '800',
          color: '#fff8e7',
          stroke: cfg.titleStroke,
          strokeThickness: 5,
        })
        .setOrigin(0.5)
    );

    card.add(
      this.add
        .text(0, 62, cfg.subtitle, {
          fontFamily: FONTS.ui,
          fontSize: '16.5px',
          fontStyle: '800',
          color: cfg.subtitleCol,
          stroke: cfg.subtitleStroke,
          strokeThickness: 3,
        })
        .setOrigin(0.5)
    );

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
    if (!this.sys || !this.sys.isActive()) return;
    const w = VIEWPORT.width;
    const h = VIEWPORT.height;
    const cx = VIEWPORT.centerX;
    const cy = VIEWPORT.centerY;

    if (this.bgImage) {
      this.bgImage.setPosition(cx, cy);
      this.bgImage.setScale(Math.max(w / this.bgImage.width, h / this.bgImage.height));
    }

    if (this.scrim) {
      this.scrim.clear();
      this.scrim.fillGradientStyle(0x183f5e, 0x183f5e, 0x102819, 0x102819, 0.22, 0.22, 0.36, 0.36);
      this.scrim.fillRect(0, 0, w, h);
    }

    if (this.crest) this.crest.setPosition(VIEWPORT.hudLeft + 42, 54);
    if (this.playerNameText) this.playerNameText.setPosition(VIEWPORT.hudLeft + 64, 54);
    if (this.settingsBtn) this.settingsBtn.setPosition(VIEWPORT.hudRight - 58, 54);

    // Responsive 3-zone vertical distribution filling the whole screen cleanly:
    // Header (top) -> Cards (anchored lower zone) -> Logo & Huge PLAY button centered in middle
    const cardHalfH = 105;
    const bottomMargin = Math.round(Math.max(46, Math.min(108, h * 0.068)));
    const cardsY = h - bottomMargin - cardHalfH;
    const cardsTop = cardsY - cardHalfH;
    if (this.cardsGroup) {
      const cardFit = Math.min(1, (w - 36) / 636);
      this.cardsGroup.setPosition(cx, cardsY);
      this.cardsGroup.setScale(cardFit);
    }

    const midTop = 98;
    const midBottom = cardsTop - 28;
    const midHeight = Math.max(440, midBottom - midTop);
    const logoSpanTop = 204; // floating crown reach above logo center
    const logoSpanBot = 94;  // plaque bottom below logo center
    const playHalfH = 64;
    const gap = Math.round(Phaser.Math.Clamp((midHeight - (logoSpanTop + logoSpanBot + playHalfH * 2)) * 0.36, 40, 116));
    const stackH = logoSpanTop + logoSpanBot + gap + playHalfH * 2;
    const stackTop = midTop + Math.round((midHeight - stackH) / 2);

    const logoWorldY = stackTop + logoSpanTop;
    const playWorldY = logoWorldY + logoSpanBot + gap + playHalfH;

    if (this.logoGroup) {
      this.logoGroup.setPosition(cx, logoWorldY);
    }
    if (this.playGroup) {
      const playFit = Math.min(1, (w - 48) / 556);
      this.playGroup.setPosition(cx, playWorldY);
      this.playGroup.setData('baseScale', playFit);
    }

    if (this.bloom) {
      this.bloom.setPosition(cx, logoWorldY);
    }

    const pw = 576;
    const ph = 188;
    if (this.maskShape) {
      this.maskShape.clear();
      this.maskShape.fillStyle(0xffffff);
      this.maskShape.fillRoundedRect(cx - pw / 2 + 12, logoWorldY - ph / 2 + 12, pw - 24, ph - 24, 24);
    }
    if (this.shine) {
      if (this.shineTween) {
        this.shineTween.stop();
        this.shineTween = null;
      }
      this.shine.setPosition(cx - pw * 0.75, logoWorldY);
      this.shineTween = this.tweens.add({
        targets: this.shine,
        x: cx + pw * 0.78,
        duration: 1150,
        repeat: -1,
        repeatDelay: 2900,
        ease: 'Sine.easeInOut',
      });
    }

    this.jewelSpecs.forEach((js) => {
      const spreadX = w > 900 ? js.rx * 1.48 : js.rx;
      js.holder.setPosition(cx + spreadX, Math.round(h * js.ry));
    });

    this._rebuildMotes();
  }
}
