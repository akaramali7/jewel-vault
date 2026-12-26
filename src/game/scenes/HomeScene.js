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
import { openPrivacyPolicyModal } from '../ui/PrivacyModal.js';

/**
 * Animated launch screen for Jewel Vault featuring the sunlit nature backdrop,
 * floating faceted jewels, gleaming logo plaque, Play button, optional Pi sign-in,
 * audio toggles, and an English privacy policy link.
 */
export class HomeScene extends Phaser.Scene {
  constructor() {
    super('HomeScene');
    this.soundMgr = soundManager;
    this.musicBtn = null;
    this.muteBtn = null;
    this.piButton = null;
    this.piButtonLabel = null;
    this.welcomeGroup = null;
    this.welcomeText = null;
    this.authNoticeText = null;
    this.unsubscribePi = null;
  }

  create() {
    piAuth.init();

    this._buildBackdrop();
    this._buildFloatingJewels();
    this._buildLogo();
    this._buildPlayButton();
    this._buildPiAuthSection();
    this._buildAudioToggles();
    this._buildFooter();

    // Unlock audio on first gesture anywhere on the home screen.
    this.input.once('pointerdown', () => {
      this.soundMgr.unlock();
    });

    this.unsubscribePi = piAuth.subscribe(() => {
      this._refreshPiAuthUI();
    });
    this._refreshPiAuthUI();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.unsubscribePi) {
        this.unsubscribePi();
        this.unsubscribePi = null;
      }
    });
  }

  _buildBackdrop() {
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, ASSET_KEYS.natureBg).setDepth(0);
    const scale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(scale);

    // Gentle vertical sunlit scrim so the logo, jewels, and buttons stay ultra legible.
    const scrim = this.add.graphics().setDepth(0.5);
    scrim.fillGradientStyle(0x183f5e, 0x183f5e, 0x102819, 0x102819, 0.24, 0.24, 0.38, 0.38);
    scrim.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Warm radiant sun-bloom behind the title area.
    const bloom = this.add
      .image(GAME_WIDTH / 2, 390, ASSET_KEYS.glow)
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

    // Floating sunlit pollen motes matching the game & map atmosphere.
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
      { idx: 0, x: 108, y: 205, size: 96, angle: -16, bob: 14, dur: 2400, depth: 2 },
      { idx: 3, x: 616, y: 230, size: 90, angle: 14, bob: 16, dur: 2650, depth: 2 },
      { idx: 1, x: 76, y: 565, size: 84, angle: 10, bob: 12, dur: 2250, depth: 2 },
      { idx: 4, x: 640, y: 582, size: 92, angle: -12, bob: 15, dur: 2550, depth: 2 },
      { idx: 2, x: 132, y: 925, size: 78, angle: -10, bob: 13, dur: 2800, depth: 2 },
      { idx: 5, x: 594, y: 910, size: 86, angle: 15, bob: 14, dur: 2350, depth: 2 },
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

      // Gentle vertical bobbing and slight tilt for lively depth at 60fps.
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

      // Intermittent diamond sparkle glint on each floating jewel.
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

  _buildLogo() {
    const logoY = 392;
    const logoGroup = this.add.container(GAME_WIDTH / 2, logoY).setDepth(5);

    // Floating golden crown gleaming above the title plaque.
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

    // Carved oak & gold-trimmed banner plaque behind the title text.
    const pw = 560;
    const ph = 186;
    const plaque = this.add.graphics();
    // Grounded drop shadow
    plaque.fillStyle(0x1f1005, 0.46);
    plaque.fillRoundedRect(-pw / 2, -ph / 2 + 12, pw, ph, 34);
    // Deep bevel border
    plaque.fillStyle(0x4d280c, 1);
    plaque.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 32);
    // Warm carved oak inner body
    plaque.fillGradientStyle(0x9a5c2a, 0x9a5c2a, 0x673915, 0x673915, 1);
    plaque.fillRoundedRect(-pw / 2 + 8, -ph / 2 + 8, pw - 16, ph - 16, 26);
    // Top glossy wood highlight
    plaque.fillStyle(0xffffff, 0.14);
    plaque.fillRoundedRect(-pw / 2 + 24, -ph / 2 + 14, pw - 48, 38, 16);
    // Double gilded gold trim
    plaque.lineStyle(5, 0xffdc7a, 0.96);
    plaque.strokeRoundedRect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, ph - 12, 28);
    plaque.lineStyle(2, 0xfff5cf, 0.72);
    plaque.strokeRoundedRect(-pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 28, 22);
    logoGroup.add(plaque);

    // Subtle animated sheen sweeping across the plaque inside a rounded mask.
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

    // Display title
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

    // Subtle alive breathing animation on the entire logo plaque.
    this.tweens.add({
      targets: logoGroup,
      scale: { from: 0.985, to: 1.025 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Two twinkling stars hugging the plaque corners.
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
    const btnY = 678;
    const btnW = 368;
    const btnH = 100;
    const btn = this.add.container(GAME_WIDTH / 2, btnY).setDepth(6);

    const glow = this.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(btnW * 1.4, btnH * 2.1)
      .setTint(0x5eff9a)
      .setAlpha(0.28)
      .setBlendMode('ADD');
    btn.add(glow);

    const g = this.add.graphics();
    // Grounded shadow + bevel base
    g.fillStyle(0x072b15, 0.56);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 11, btnW, btnH, 30);
    g.fillStyle(0x0c5427, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 6, btnW, btnH, 28);
    // Vivid emerald gradient body
    g.fillGradientStyle(0x2cd96b, 0x2cd96b, 0x11853f, 0x11853f, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 28);
    // Glossy top sheen
    g.fillStyle(0xffffff, 0.3);
    g.fillRoundedRect(-btnW / 2 + 18, -btnH / 2 + 8, btnW - 36, 30, 14);
    // Warm gold-cream rim
    g.lineStyle(4, 0xfff3c4, 0.88);
    g.strokeRoundedRect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, btnH - 4, 26);
    btn.add(g);

    // Small crisp play triangle glyph next to label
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

  _buildPiAuthSection() {
    const sectionY = 824;

    // 1. Secondary "Sign in with Pi" button (royal purple & gold, matching Pi branding).
    const bw = 316;
    const bh = 66;
    this.piButton = this.add.container(GAME_WIDTH / 2, sectionY).setDepth(6);

    const bg = this.add.graphics();
    bg.fillStyle(0x220c36, 0.54);
    bg.fillRoundedRect(-bw / 2, -bh / 2 + 8, bw, bh, 22);
    bg.fillStyle(0x3a1859, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2 + 4, bw, bh, 20);
    bg.fillGradientStyle(0x7439a8, 0x7439a8, 0x4c1e78, 0x4c1e78, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
    bg.fillStyle(0xffffff, 0.18);
    bg.fillRoundedRect(-bw / 2 + 14, -bh / 2 + 6, bw - 28, 18, 9);
    bg.lineStyle(3, 0xf2c94c, 0.9);
    bg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 18);
    this.piButton.add(bg);

    // Gold coin emblem with crisp Pi symbol
    const coin = this.add.graphics();
    coin.fillStyle(0xf2c94c, 1);
    coin.fillCircle(-bw / 2 + 40, 0, 20);
    coin.lineStyle(2, 0xfff3c2, 0.95);
    coin.strokeCircle(-bw / 2 + 40, 0, 19);
    this.piButton.add(coin);

    const piGlyph = this.add
      .text(-bw / 2 + 40, -1, 'π', {
        fontFamily: 'Georgia, serif',
        fontSize: '26px',
        fontStyle: '700',
        color: '#431a66',
      })
      .setOrigin(0.5);
    this.piButton.add(piGlyph);

    this.piButtonLabel = this.add
      .text(18, -1, 'Sign in with Pi', {
        fontFamily: FONTS.ui,
        fontSize: '23px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#2c1045',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.piButton.add(this.piButtonLabel);

    const hit = this.add
      .rectangle(0, 0, bw, bh, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      this.tweens.add({ targets: this.piButton, scale: 0.94, duration: 75 });
    });
    hit.on('pointerup', async () => {
      this.tweens.add({ targets: this.piButton, scale: 1, duration: 90 });
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      await piAuth.authenticate();
    });
    hit.on('pointerout', () => {
      this.tweens.add({ targets: this.piButton, scale: 1, duration: 90 });
    });
    this.piButton.add(hit);

    // 2. Signed-in greeting banner ("Welcome, <username>").
    this.welcomeGroup = this.add.container(GAME_WIDTH / 2, sectionY).setDepth(6).setVisible(false);

    const wbg = this.add.graphics();
    wbg.fillStyle(0x28133d, 0.72);
    wbg.fillRoundedRect(-210, -34, 420, 68, 20);
    wbg.lineStyle(2.5, 0xf2c94c, 0.88);
    wbg.strokeRoundedRect(-208, -32, 416, 64, 18);
    this.welcomeGroup.add(wbg);

    this.welcomeText = this.add
      .text(0, -1, '', {
        fontFamily: FONTS.ui,
        fontSize: '24px',
        fontStyle: '800',
        color: '#fff6cf',
        stroke: '#2d1145',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.welcomeGroup.add(this.welcomeText);

    const signOutText = this.add
      .text(0, 52, 'Sign out', {
        fontFamily: FONTS.ui,
        fontSize: '16px',
        fontStyle: '700',
        color: '#fff0d1',
        stroke: '#2a1808',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    signOutText.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      piAuth.signOut();
    });
    this.welcomeGroup.add(signOutText);

    // 3. Non-blocking inline note (no window.alert!) for Pi Browser hint or errors.
    this.authNoticeText = this.add
      .text(GAME_WIDTH / 2, sectionY + 62, 'Guests can play all 100 levels free', {
        fontFamily: FONTS.ui,
        fontSize: '16px',
        fontStyle: '700',
        color: '#fff4d4',
        stroke: '#23160a',
        strokeThickness: 4,
        align: 'center',
        wordWrap: { width: 540 },
      })
      .setOrigin(0.5)
      .setDepth(6);
  }

  _refreshPiAuthUI() {
    if (!this.piButton || !this.welcomeGroup || !this.authNoticeText) return;
    const state = piAuth.getState();

    if (state.user && state.user.username) {
      this.piButton.setVisible(false);
      this.welcomeGroup.setVisible(true);
      this.welcomeText.setText(`Welcome, ${state.user.username}`);
      this.authNoticeText.setVisible(false);
      return;
    }

    this.piButton.setVisible(true);
    this.welcomeGroup.setVisible(false);
    this.piButtonLabel.setText(state.loading ? 'Signing in…' : 'Sign in with Pi');
    this.authNoticeText.setVisible(true);
    this.authNoticeText.setText(state.lastError || 'Guests can play all 100 levels free');
  }

  _buildAudioToggles() {
    this.musicBtn = this._createAudioButton(602, 54, () => {
      this.soundMgr.toggleMusic();
      this._refreshAudioIcons();
    });
    this.muteBtn = this._createAudioButton(660, 54, () => {
      this.soundMgr.toggleMute();
      this._refreshAudioIcons();
    });
    this._refreshAudioIcons();
  }

  _createAudioButton(x, y, onClick) {
    const c = this.add.container(x, y).setDepth(10);
    const bg = this.add.graphics();
    bg.fillStyle(0x3b1e0a, 0.55);
    bg.fillCircle(0, 3, 24);
    bg.fillStyle(0xa86732, 1);
    bg.fillCircle(0, 0, 24);
    bg.lineStyle(2.5, 0xffdfad, 0.72);
    bg.strokeCircle(0, 0, 23);
    c.add(bg);

    const icon = this.add.graphics();
    c.add(icon);
    c.iconGraphic = icon;

    const hit = this.add.circle(0, 0, 28, 0x000000, 0.001).setInteractive({ useHandCursor: true });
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

  _buildFooter() {
    const linkY = GAME_HEIGHT - 54;
    const privacyLink = this.add
      .text(GAME_WIDTH / 2, linkY, 'Privacy Policy', {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '700',
        color: '#fff6de',
        stroke: '#1d1208',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setInteractive({ useHandCursor: true });

    // Subtle crisp underline so it reads unmistakably as a link.
    const underline = this.add.graphics().setDepth(6);
    const drawUnderline = (alpha) => {
      underline.clear();
      underline.lineStyle(2, 0xfff6de, alpha);
      const halfW = privacyLink.width / 2;
      underline.lineBetween(
        GAME_WIDTH / 2 - halfW,
        linkY + 13,
        GAME_WIDTH / 2 + halfW,
        linkY + 13
      );
    };
    drawUnderline(0.8);

    privacyLink.on('pointerover', () => {
      privacyLink.setColor('#ffe38a');
      drawUnderline(1);
    });
    privacyLink.on('pointerout', () => {
      privacyLink.setColor('#fff6de');
      drawUnderline(0.8);
    });
    privacyLink.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      openPrivacyPolicyModal();
    });
  }
}
