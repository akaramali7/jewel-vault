import Phaser from 'phaser';
import {
  ASSET_KEYS,
  FONTS,
  GAME_HEIGHT,
  GAME_WIDTH,
  JEWEL_TYPES,
} from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { progressStore } from '../core/ProgressStore.js';
import { buildDailyChallengeConfig, getLocalDateKey } from '../config/dailyConfig.js';
import {
  getCompletedRestorationSteps,
  getNextAffordableBuilding,
  getTotalRestorationSteps,
  VILLAGES,
} from '../config/villageConfig.js';
import { openDailyChallengeModal } from '../ui/DailyChallengeModal.js';
import { openSettingsModal } from '../ui/SettingsModal.js';

/**
 * Main Home screen shown after Welcome sign-in/guest selection or automatic returning sign-in:
 * top player name + settings gear button, animated Jewel Vault logo,
 * big Play button, and Jewel Village / Daily Challenge cards.
 */
export class HomeScene extends Phaser.Scene {
  constructor() {
    super('HomeScene');
    this.soundMgr = soundManager;
    this.playerNameText = null;
    this.settingsBtn = null;
    this.settingsModal = null;
    this.unsubscribePi = null;
  }

  create() {
    piAuth.init();

    this._buildBackdrop();
    this._buildFloatingJewels();
    this._buildTopHeader();
    this._buildLogo();
    this._buildPlayButton();
    this._buildVillageAndDailyRow();

    this.input.once('pointerdown', () => {
      this.soundMgr.unlock();
    });

    this.unsubscribePi = piAuth.subscribe(() => {
      this._refreshPlayerName();
    });
    this._refreshPlayerName();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.unsubscribePi) {
        this.unsubscribePi();
        this.unsubscribePi = null;
      }
      this.settingsModal = null;
    });
  }

  _buildBackdrop() {
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, ASSET_KEYS.natureBg).setDepth(0);
    const scale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(scale);

    const scrim = this.add.graphics().setDepth(0.5);
    scrim.fillGradientStyle(0x183f5e, 0x183f5e, 0x102819, 0x102819, 0.24, 0.24, 0.38, 0.38);
    scrim.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const bloom = this.add
      .image(GAME_WIDTH / 2, 376, ASSET_KEYS.glow)
      .setScale(4.8)
      .setTint(0xfff1bf)
      .setAlpha(0.32)
      .setBlendMode('ADD')
      .setDepth(0.8);
    this.tweens.add({
      targets: bloom,
      scale: { from: 4.5, to: 5.2 },
      alpha: { from: 0.26, to: 0.42 },
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .particles(0, 0, ASSET_KEYS.mote, {
        x: { min: 16, max: GAME_WIDTH - 16 },
        y: { min: 40, max: GAME_HEIGHT - 20 },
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
      { idx: 0, x: 102, y: 196, size: 92, angle: -16, bob: 14, dur: 2400, depth: 2 },
      { idx: 3, x: 618, y: 215, size: 88, angle: 14, bob: 16, dur: 2650, depth: 2 },
      { idx: 1, x: 74, y: 556, size: 84, angle: 10, bob: 12, dur: 2250, depth: 2 },
      { idx: 4, x: 644, y: 568, size: 90, angle: -12, bob: 15, dur: 2550, depth: 2 },
      { idx: 2, x: 112, y: 1030, size: 78, angle: -10, bob: 12, dur: 2800, depth: 2 },
      { idx: 5, x: 604, y: 1022, size: 82, angle: 15, bob: 13, dur: 2350, depth: 2 },
    ];

    placements.forEach((p, i) => {
      const jewelDef = JEWEL_TYPES[p.idx % JEWEL_TYPES.length];
      const holder = this.add.container(p.x, p.y).setDepth(p.depth);

      const halo = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(p.size * 1.48, p.size * 1.48)
        .setTint(jewelDef.lightHex)
        .setAlpha(0.32)
        .setBlendMode('ADD');
      holder.add(halo);

      const gem = this.add.image(0, 0, jewelDef.textureKey).setDisplaySize(p.size, p.size);
      gem.setAngle(p.angle);
      holder.add(gem);

      this.tweens.add({
        targets: holder,
        y: p.y - p.bob,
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
        .setDisplaySize(32, 32)
        .setAlpha(0)
        .setBlendMode('ADD');
      holder.add(glint);
      this.tweens.add({
        targets: glint,
        scale: { from: 0.4, to: 1.1 },
        alpha: { from: 0, to: 0.95 },
        angle: 90,
        duration: 620,
        yoyo: true,
        hold: 120,
        repeat: -1,
        repeatDelay: 1700 + i * 380,
        ease: 'Sine.easeInOut',
      });
    });
  }

  _buildTopHeader() {
    // Small clean player name top-left (no pill container)
    const crest = this.add.image(42, 54, ASSET_KEYS.crown).setDisplaySize(26, 26).setDepth(10);
    crest.setAlpha(0.95);

    this.playerNameText = this.add
      .text(62, 54, 'Guest', {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#2b1607',
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5)
      .setDepth(10);

    // Settings gear button top-right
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
    bg.fillCircle(0, 3, 24);
    bg.fillStyle(0xa86732, 1);
    bg.fillCircle(0, 0, 24);
    bg.lineStyle(2.5, 0xffdfad, 0.78);
    bg.strokeCircle(0, 0, 23);
    c.add(bg);

    // Crisp vector gear icon
    const gear = this.add.graphics();
    gear.fillStyle(0xfff6e0, 1);
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const gx = Math.cos(a) * 10.5;
      const gy = Math.sin(a) * 10.5;
      gear.fillCircle(gx, gy, 3.1);
    }
    gear.fillCircle(0, 0, 9.2);
    gear.fillStyle(0xa86732, 1);
    gear.fillCircle(0, 0, 4.3);
    c.add(gear);

    const hit = this.add.circle(0, 0, 28, 0x000000, 0.001).setInteractive({ useHandCursor: true });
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
    const logoY = 374;
    const logoGroup = this.add.container(GAME_WIDTH / 2, logoY).setDepth(5);

    const crownGlow = this.add
      .image(0, -142, ASSET_KEYS.glow)
      .setScale(2.15)
      .setTint(0xffe680)
      .setAlpha(0.54)
      .setBlendMode('ADD');
    logoGroup.add(crownGlow);

    const crown = this.add.image(0, -148, ASSET_KEYS.crown).setDisplaySize(112, 112);
    logoGroup.add(crown);
    this.tweens.add({
      targets: [crown, crownGlow],
      y: '-=10',
      duration: 1550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const pw = 560;
    const ph = 186;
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
    logoGroup.add(plaque);

    const maskShape = this.make.graphics({ x: 0, y: 0, add: false });
    maskShape.fillStyle(0xffffff);
    maskShape.fillRoundedRect(
      GAME_WIDTH / 2 - pw / 2 + 12,
      logoY - ph / 2 + 12,
      pw - 24,
      ph - 24,
      24
    );
    const shineMask = maskShape.createGeometryMask();

    const shine = this.add.graphics().setBlendMode('ADD').setDepth(6);
    shine.fillStyle(0xfff4c4, 0.24);
    shine.fillPoints(
      [
        { x: -70, y: -ph },
        { x: -12, y: -ph },
        { x: 56, y: ph },
        { x: -2, y: ph },
      ],
      true
    );
    shine.setPosition(GAME_WIDTH / 2 - pw * 0.75, logoY);
    shine.setMask(shineMask);
    this.tweens.add({
      targets: shine,
      x: GAME_WIDTH / 2 + pw * 0.78,
      duration: 1150,
      repeat: -1,
      repeatDelay: 2900,
      ease: 'Sine.easeInOut',
    });

    const titleMain = this.add
      .text(0, -14, 'Jewel Vault', {
        fontFamily: FONTS.display,
        fontSize: '78px',
        fontStyle: '700',
        color: '#fff6cf',
        stroke: '#3c1d07',
        strokeThickness: 12,
      })
      .setOrigin(0.5);
    titleMain.setShadow(0, 7, 'rgba(32,14,4,0.58)', 8, true, true);
    logoGroup.add(titleMain);

    const subtitle = this.add
      .text(0, 50, '100 Levels · Forest Island Adventure', {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '800',
        color: '#ffe6a3',
        stroke: '#3c1d07',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    logoGroup.add(subtitle);

    this.tweens.add({
      targets: logoGroup,
      scale: { from: 0.985, to: 1.025 },
      duration: 1800,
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
      logoGroup.add(sp);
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
    const btnY = 656;
    const btnW = 376;
    const btnH = 104;
    const btn = this.add.container(GAME_WIDTH / 2, btnY).setDepth(6);

    const glow = this.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(btnW * 1.4, btnH * 2.1)
      .setTint(0x5eff9a)
      .setAlpha(0.28)
      .setBlendMode('ADD');
    btn.add(glow);

    const g = this.add.graphics();
    g.fillStyle(0x072b15, 0.56);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 11, btnW, btnH, 30);
    g.fillStyle(0x0c5427, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 6, btnW, btnH, 28);
    g.fillGradientStyle(0x2cd96b, 0x2cd96b, 0x11853f, 0x11853f, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 28);
    g.fillStyle(0xffffff, 0.3);
    g.fillRoundedRect(-btnW / 2 + 18, -btnH / 2 + 8, btnW - 36, 30, 14);
    g.lineStyle(4, 0xfff3c4, 0.88);
    g.strokeRoundedRect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, btnH - 4, 26);
    btn.add(g);

    const tri = this.add.graphics();
    tri.fillStyle(0xffffff, 1);
    tri.fillTriangle(-64, -14, -64, 14, -40, 0);
    btn.add(tri);

    const label = this.add
      .text(14, -1, 'Play', {
        fontFamily: FONTS.ui,
        fontSize: '42px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#0a4a22',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    btn.add(label);

    const pulseTween = this.tweens.add({
      targets: btn,
      scale: { from: 1, to: 1.04 },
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
      this.tweens.add({ targets: btn, scale: 0.93, duration: 75 });
    });
    hit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('MapScene');
    });
    hit.on('pointerout', () => {
      this.tweens.add({
        targets: btn,
        scale: 1,
        duration: 90,
        onComplete: () => pulseTween.resume(),
      });
    });
    btn.add(hit);
  }

  _buildVillageAndDailyRow() {
    const rowY = 852;
    const bw = 274;
    const bh = 112;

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
    const totalSteps = getTotalRestorationSteps();

    const todayKey = getLocalDateKey();
    const todayCfg = buildDailyChallengeConfig(todayKey);
    const dailyStatus = progressStore.getDailyStatus(todayKey);

    // 1. Jewel Village Card (opens VillageWorldScene journey map)
    const vBtn = this.add.container(212, rowY).setDepth(6);
    if (nextBuild || giftCount > 0) {
      const vGlow = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(bw * 1.25, bh * 1.75)
        .setTint(0xffdf6b)
        .setAlpha(0.35)
        .setBlendMode('ADD');
      vBtn.add(vGlow);
      this.tweens.add({
        targets: vGlow,
        alpha: { from: 0.24, to: 0.52 },
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const vg = this.add.graphics();
    vg.fillStyle(0x281506, 0.52);
    vg.fillRoundedRect(-bw / 2, -bh / 2 + 9, bw, bh, 22);
    vg.fillStyle(0x4a260c, 1);
    vg.fillRoundedRect(-bw / 2, -bh / 2 + 4, bw, bh, 20);
    vg.fillGradientStyle(0xc8823c, 0xc8823c, 0x874e1e, 0x874e1e, 1);
    vg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
    vg.fillStyle(0xffffff, 0.2);
    vg.fillRoundedRect(-bw / 2 + 14, -bh / 2 + 7, bw - 28, 22, 10);
    vg.lineStyle(3, nextBuild || giftCount > 0 ? 0xffe478 : 0xffdfad, 0.9);
    vg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 18);
    vBtn.add(vg);

    const vIconKey = this.textures.exists('village_fountain_3') ? 'village_fountain_3' : ASSET_KEYS.star;
    const vIcon = this.add.image(-bw / 2 + 42, 0, vIconKey).setDisplaySize(54, 54);
    vBtn.add(vIcon);

    vBtn.add(
      this.add
        .text(-bw / 2 + 80, -15, 'Jewel Village', {
          fontFamily: FONTS.ui,
          fontSize: '23px',
          fontStyle: '800',
          color: '#fff8e7',
          stroke: '#3a1d08',
          strokeThickness: 4,
        })
        .setOrigin(0, 0.5)
    );

    const vSub = giftCount > 0
      ? `${giftCount} Free Daily ${giftCount === 1 ? 'Gift' : 'Gifts'}!`
      : nextBuild
        ? `${availStars} ★ Ready to Build!`
        : crownCount > 0
          ? `${crownCount}/${VILLAGES.length} Crowns · ${doneSteps}/${totalSteps}`
          : `${doneSteps}/${totalSteps} Restored`;
    vBtn.add(
      this.add
        .text(-bw / 2 + 80, 17, vSub, {
          fontFamily: FONTS.ui,
          fontSize: '15px',
          fontStyle: '800',
          color: nextBuild || giftCount > 0 ? '#fff18c' : '#ffe0ad',
          stroke: '#3a1d08',
          strokeThickness: 3,
        })
        .setOrigin(0, 0.5)
    );

    const vHit = this.add.rectangle(0, 0, bw, bh, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    vHit.on('pointerdown', () => this.tweens.add({ targets: vBtn, scale: 0.94, duration: 75 }));
    vHit.on('pointerout', () => this.tweens.add({ targets: vBtn, scale: 1, duration: 90 }));
    vHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start('VillageWorldScene', { returnScene: 'HomeScene' });
    });
    vBtn.add(vHit);

    // 2. Daily Challenge Card
    const dBtn = this.add.container(508, rowY).setDepth(6);
    if (!dailyStatus.completedToday) {
      const dGlow = this.add
        .image(0, 0, ASSET_KEYS.glow)
        .setDisplaySize(bw * 1.25, bh * 1.75)
        .setTint(0x69d6ff)
        .setAlpha(0.32)
        .setBlendMode('ADD');
      dBtn.add(dGlow);
      this.tweens.add({
        targets: dGlow,
        alpha: { from: 0.22, to: 0.46 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const dg = this.add.graphics();
    dg.fillStyle(0x0c2432, 0.54);
    dg.fillRoundedRect(-bw / 2, -bh / 2 + 9, bw, bh, 22);
    dg.fillStyle(0x164259, 1);
    dg.fillRoundedRect(-bw / 2, -bh / 2 + 4, bw, bh, 20);
    dg.fillGradientStyle(0x2c83ad, 0x2c83ad, 0x1a5373, 0x1a5373, 1);
    dg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
    dg.fillStyle(0xffffff, 0.2);
    dg.fillRoundedRect(-bw / 2 + 14, -bh / 2 + 7, bw - 28, 22, 10);
    dg.lineStyle(3, dailyStatus.completedToday ? 0x9cf0b4 : 0xffe49e, 0.9);
    dg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 18);
    dBtn.add(dg);

    const flameKey = this.textures.exists('icon_flame') ? 'icon_flame' : ASSET_KEYS.star;
    const dIcon = this.add.image(-bw / 2 + 42, 0, flameKey).setDisplaySize(50, 50);
    if (dailyStatus.completedToday) dIcon.setTint(0xb5ffc8);
    dBtn.add(dIcon);

    dBtn.add(
      this.add
        .text(-bw / 2 + 76, -15, 'Daily Challenge', {
          fontFamily: FONTS.ui,
          fontSize: '22px',
          fontStyle: '800',
          color: '#fff8e7',
          stroke: '#11354a',
          strokeThickness: 4,
        })
        .setOrigin(0, 0.5)
    );

    const dSub = dailyStatus.completedToday
      ? `✓ Cleared · ${dailyStatus.effectiveStreak}d Streak`
      : `${todayCfg.twist.shortTag} · Day ${dailyStatus.nextClaimStreak}`;
    dBtn.add(
      this.add
        .text(-bw / 2 + 76, 17, dSub, {
          fontFamily: FONTS.ui,
          fontSize: '14.5px',
          fontStyle: '800',
          color: dailyStatus.completedToday ? '#a8ffc0' : '#ffeaa3',
          stroke: '#11354a',
          strokeThickness: 3,
        })
        .setOrigin(0, 0.5)
    );

    const dHit = this.add.rectangle(0, 0, bw, bh, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    dHit.on('pointerdown', () => this.tweens.add({ targets: dBtn, scale: 0.94, duration: 75 }));
    dHit.on('pointerout', () => this.tweens.add({ targets: dBtn, scale: 1, duration: 90 }));
    dHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      openDailyChallengeModal(this);
    });
    dBtn.add(dHit);
  }
}
