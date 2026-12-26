import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, VIEWPORT } from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { openPrivacyPolicyModal } from '../ui/PrivacyModal.js';

/**
 * First-launch Welcome screen for Jewel Vault:
 * animated logo, "Sign in with Pi" button, smaller "Play as Guest" link,
 * and Privacy Policy link. Returning Pi users skip directly to HomeScene.
 */
export class WelcomeScene extends Phaser.Scene {
  constructor() {
    super('WelcomeScene');
    this.soundMgr = soundManager;
    this.bgImage = null;
    this.scrim = null;
    this.bloom = null;
    this.motes = null;
    this.heroGroup = null;
    this.logoGroup = null;
    this.maskShape = null;
    this.shine = null;
    this.shineTween = null;
    this.piButton = null;
    this.piButtonLabel = null;
    this.errorText = null;
    this.privacyGroup = null;
    this.unsubscribePi = null;
    this.navigated = false;
  }

  create() {
    this.navigated = false;
    piAuth.init();

    // Safety guard: if already signed in, jump straight to HomeScene.
    if (piAuth.isAuthenticated()) {
      this.navigated = true;
      this.scene.start('HomeScene');
      return;
    }

    this._buildBackdrop();
    this._buildLogo();
    this._buildAuthControls();
    this._buildPrivacyLink();
    this._layout();

    this.input.once('pointerdown', () => {
      this.soundMgr.unlock();
    });

    this.unsubscribePi = piAuth.subscribe((state) => {
      if (state.user && state.user.username && !this.navigated) {
        this.navigated = true;
        this.scene.start('HomeScene');
        return;
      }
      this._refreshUi(state);
    });
    this._refreshUi(piAuth.getState());

    this._onResize = () => this._layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this._onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._onResize);
      if (this.unsubscribePi) {
        this.unsubscribePi();
        this.unsubscribePi = null;
      }
    });
  }

  _buildBackdrop() {
    this.bgImage = this.add.image(VIEWPORT.centerX, VIEWPORT.centerY, ASSET_KEYS.natureBg).setDepth(0);
    this.scrim = this.add.graphics().setDepth(0.5);

    this.bloom = this.add
      .image(VIEWPORT.centerX, 390, ASSET_KEYS.glow)
      .setScale(4.8)
      .setTint(0xfff1bf)
      .setAlpha(0.32)
      .setBlendMode('ADD')
      .setDepth(0.8);
    this.tweens.add({
      targets: this.bloom,
      scale: { from: 4.5, to: 5.2 },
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
        speedX: { min: -10, max: 12 },
        speedY: { min: -22, max: -8 },
        scale: { start: 0.22, end: 0.58 },
        alpha: { start: 0, end: 0.52 },
        lifespan: { min: 4200, max: 7200 },
        frequency: 420,
        quantity: 1,
        blendMode: 'ADD',
      })
      .setDepth(1);
  }

  _buildLogo() {
    this.heroGroup = this.add.container(VIEWPORT.centerX, 550).setDepth(5);
    this.logoGroup = this.add.container(0, -154);
    this.heroGroup.add(this.logoGroup);

    const crownGlow = this.add
      .image(0, -142, ASSET_KEYS.glow)
      .setScale(2.15)
      .setTint(0xffe680)
      .setAlpha(0.54)
      .setBlendMode('ADD');
    this.logoGroup.add(crownGlow);

    const crown = this.add.image(0, -148, ASSET_KEYS.crown).setDisplaySize(112, 112);
    this.logoGroup.add(crown);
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
        fontSize: '78px',
        fontStyle: '700',
        color: '#fff6cf',
        stroke: '#3c1d07',
        strokeThickness: 12,
      })
      .setOrigin(0.5);
    titleMain.setShadow(0, 7, 'rgba(32,14,4,0.58)', 8, true, true);
    this.logoGroup.add(titleMain);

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
    this.logoGroup.add(subtitle);

    this.tweens.add({
      targets: this.logoGroup,
      scale: { from: 0.985, to: 1.025 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  _buildAuthControls() {
    const btnY = 158;
    const bw = 376;
    const bh = 86;

    this.piButton = this.add.container(0, btnY);
    this.heroGroup.add(this.piButton);

    const aura = this.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(bw * 1.32, bh * 1.9)
      .setTint(0xc682ff)
      .setAlpha(0.28)
      .setBlendMode('ADD');
    this.piButton.add(aura);

    const bg = this.add.graphics();
    bg.fillStyle(0x220c36, 0.54);
    bg.fillRoundedRect(-bw / 2, -bh / 2 + 10, bw, bh, 26);
    bg.fillStyle(0x3a1859, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2 + 5, bw, bh, 24);
    bg.fillGradientStyle(0x7c3eb5, 0x7c3eb5, 0x4c1e78, 0x4c1e78, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 24);
    bg.fillStyle(0xffffff, 0.2);
    bg.fillRoundedRect(-bw / 2 + 16, -bh / 2 + 7, bw - 32, 24, 11);
    bg.lineStyle(3.5, 0xf2c94c, 0.95);
    bg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 22);
    this.piButton.add(bg);

    const coin = this.add.graphics();
    coin.fillStyle(0xf2c94c, 1);
    coin.fillCircle(-bw / 2 + 46, 0, 23);
    coin.lineStyle(2.5, 0xfff3c2, 0.95);
    coin.strokeCircle(-bw / 2 + 46, 0, 22);
    this.piButton.add(coin);

    this.piButton.add(
      this.add
        .text(-bw / 2 + 46, -1, 'π', {
          fontFamily: 'Georgia, serif',
          fontSize: '30px',
          fontStyle: '700',
          color: '#431a66',
        })
        .setOrigin(0.5)
    );

    this.piButtonLabel = this.add
      .text(20, -1, 'Sign in with Pi', {
        fontFamily: FONTS.ui,
        fontSize: '27px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#2c1045',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.piButton.add(this.piButtonLabel);

    const hit = this.add
      .rectangle(0, 0, bw + 8, bh + 8, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.tweens.add({ targets: this.piButton, scale: 0.94, duration: 75 }));
    hit.on('pointerout', () => this.tweens.add({ targets: this.piButton, scale: 1, duration: 90 }));
    hit.on('pointerup', async () => {
      this.tweens.add({ targets: this.piButton, scale: 1, duration: 90 });
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      const res = await piAuth.authenticate();
      if (res && res.ok && !this.navigated) {
        this.navigated = true;
        this.scene.start('HomeScene');
      }
    });
    this.piButton.add(hit);

    this.errorText = this.add
      .text(0, btnY + 72, '', {
        fontFamily: FONTS.ui,
        fontSize: '15.5px',
        fontStyle: '700',
        color: '#fff1cc',
        stroke: '#221206',
        strokeThickness: 4,
        align: 'center',
        wordWrap: { width: 520 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.heroGroup.add(this.errorText);

    const guestY = btnY + 128;
    const guestLink = this.add
      .text(0, guestY, 'Play as Guest', {
        fontFamily: FONTS.ui,
        fontSize: '23px',
        fontStyle: '800',
        color: '#fff8e2',
        stroke: '#1d1208',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.heroGroup.add(guestLink);

    const underline = this.add.graphics();
    this.heroGroup.add(underline);
    const drawGuestUnderline = (color, alpha) => {
      underline.clear();
      underline.lineStyle(2.5, color, alpha);
      const halfW = guestLink.width / 2;
      underline.lineBetween(-halfW, guestY + 16, halfW, guestY + 16);
    };
    drawGuestUnderline(0xfff8e2, 0.85);

    guestLink.on('pointerover', () => {
      guestLink.setColor('#ffe38a');
      drawGuestUnderline(0xffe38a, 1);
    });
    guestLink.on('pointerout', () => {
      guestLink.setColor('#fff8e2');
      drawGuestUnderline(0xfff8e2, 0.85);
    });
    guestLink.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      if (!this.navigated) {
        this.navigated = true;
        this.scene.start('HomeScene');
      }
    });
  }

  _refreshUi(state) {
    if (this.piButtonLabel) {
      this.piButtonLabel.setText(state.loading ? 'Signing in…' : 'Sign in with Pi');
    }
    if (this.errorText) {
      if (state.lastError) {
        this.errorText.setText(state.lastError).setVisible(true);
      } else {
        this.errorText.setVisible(false);
      }
    }
  }

  _buildPrivacyLink() {
    this.privacyGroup = this.add.container(VIEWPORT.centerX, VIEWPORT.height - 54).setDepth(6);
    const privacyLink = this.add
      .text(0, 0, 'Privacy Policy', {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '700',
        color: '#fff6de',
        stroke: '#1d1208',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.privacyGroup.add(privacyLink);

    const underline = this.add.graphics();
    this.privacyGroup.add(underline);
    const drawUnderline = (alpha) => {
      underline.clear();
      underline.lineStyle(2, 0xfff6de, alpha);
      const halfW = privacyLink.width / 2;
      underline.lineBetween(-halfW, 13, halfW, 13);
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
      this.scrim.fillGradientStyle(0x183f5e, 0x183f5e, 0x102819, 0x102819, 0.24, 0.24, 0.38, 0.38);
      this.scrim.fillRect(0, 0, w, h);
    }

    const heroY = Math.round(Math.max(410, Math.min(h - 380, cy - 34)));
    if (this.heroGroup) {
      this.heroGroup.setPosition(cx, heroY);
    }

    const logoWorldY = heroY - 154;
    if (this.bloom) {
      this.bloom.setPosition(cx, logoWorldY);
    }

    const pw = 560;
    const ph = 186;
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

    if (this.privacyGroup) {
      this.privacyGroup.setPosition(cx, h - 54);
    }

    this._rebuildMotes();
  }
}
