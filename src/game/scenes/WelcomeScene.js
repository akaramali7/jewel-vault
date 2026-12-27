import Phaser from 'phaser';
import { ASSET_KEYS, fitCoverSprite, FONTS, VIEWPORT } from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { openPrivacyPolicyModal } from '../ui/PrivacyModal.js';
import { fitText, t } from '../i18n/index.js';

const PI_APP_DEEP_LINK = 'pi://jewelvault0107.pinet.com';
const PI_APP_WEB_URL = 'https://jewelvault0107.pinet.com';
const PI_LAUNCH_TIMEOUT_MS = 2000;

function isPiBrowser() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.userAgent === 'string' &&
    navigator.userAgent.includes('PiBrowser')
  );
}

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
    this.piButton = null;
    this.piButtonLabel = null;
    this.errorText = null;
    this.privacyGroup = null;
    this.unsubscribePi = null;
    this.navigated = false;
    this.piLaunchCleanup = null;
    this.piBrowserModal = null;
  }

  create() {
    this.navigated = false;
    piAuth.init();

    // Safety guard: if already signed in, jump straight to HomeScene.
    if (piAuth.isAuthenticated()) {
      piAuth.autoAuthenticateIfReturning();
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
      this._cancelPendingPiLaunch();
      this._closePiBrowserModal(true);
      this.scale.off(Phaser.Scale.Events.RESIZE, this._onResize);
      if (this.unsubscribePi) {
        this.unsubscribePi();
        this.unsubscribePi = null;
      }
    });
  }

  _buildBackdrop() {
    this.bgImage = this.add.image(VIEWPORT.centerX, VIEWPORT.centerY, ASSET_KEYS.natureBg).setDepth(0);
    fitCoverSprite(this.bgImage, VIEWPORT.width, VIEWPORT.height, 1.02);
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
      .text(0, 50, t('welcome.subtitle'), {
        fontFamily: FONTS.ui,
        fontSize: '20px',
        fontStyle: '800',
        color: '#ffe6a3',
        stroke: '#3c1d07',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(subtitle, pw - 44, 13);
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
      .text(22, -1, t('welcome.signInPi'), {
        fontFamily: FONTS.ui,
        fontSize: '26px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#2c1045',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(this.piButtonLabel, bw - 96, 16);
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
      if (!isPiBrowser()) {
        this._openInPiBrowserWithFallback();
        return;
      }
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
      .text(0, guestY, t('welcome.playAsGuest'), {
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
      this._cancelPendingPiLaunch();
      if (!this.navigated) {
        this.navigated = true;
        this.scene.start('HomeScene');
      }
    });
  }

  _cancelPendingPiLaunch() {
    if (this.piLaunchCleanup) {
      this.piLaunchCleanup();
      this.piLaunchCleanup = null;
    }
  }

  _openInPiBrowserWithFallback() {
    this._cancelPendingPiLaunch();

    let settled = false;
    let timerId = null;

    const cleanup = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onLeave);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', onLeave);
        window.removeEventListener('blur', onLeave);
      }
      if (this.piLaunchCleanup === cleanup) {
        this.piLaunchCleanup = null;
      }
    };

    const onLeave = (event) => {
      if (event && event.type === 'visibilitychange' && typeof document !== 'undefined' && !document.hidden) {
        return;
      }
      settled = true;
      cleanup();
    };

    this.piLaunchCleanup = cleanup;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onLeave);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', onLeave);
      window.addEventListener('blur', onLeave);
    }

    timerId = window.setTimeout(() => {
      cleanup();
      if (settled || this.navigated) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this.sys || !this.sys.settings || this.sys.settings.status >= Phaser.Scenes.SHUTDOWN) {
        return;
      }
      this._openPiBrowserModal();
    }, PI_LAUNCH_TIMEOUT_MS);

    try {
      window.location.href = PI_APP_DEEP_LINK;
    } catch {
      // If navigation is blocked, the 2-second fallback timer will show the popup.
    }
  }

  async _copyWebLink() {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(PI_APP_WEB_URL);
        return true;
      }
    } catch {
      // Fall through to legacy execCommand copy fallback.
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = PI_APP_WEB_URL;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(copied);
    } catch {
      return false;
    }
  }

  _closePiBrowserModal(immediate = false) {
    if (!this.piBrowserModal) return;
    const { container, card, onResize } = this.piBrowserModal;
    this.piBrowserModal = null;
    if (onResize && this.scale) {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    }
    if (!container || !container.scene) return;
    if (immediate) {
      container.destroy(true);
      return;
    }
    this.tweens.add({
      targets: card,
      scale: 0.84 * (card.getData('targetScale') || 1),
      alpha: 0,
      duration: 140,
      ease: 'Back.easeIn',
      onComplete: () => {
        if (container.scene) container.destroy(true);
      },
    });
  }

  _openPiBrowserModal() {
    if (this.piBrowserModal) return;

    const container = this.add.container(0, 0).setDepth(120);
    const dim = this.add.graphics();
    const dimHit = this.add.rectangle(0, 0, VIEWPORT.width, VIEWPORT.height, 0x000000, 0.001).setInteractive();
    container.add(dim);
    container.add(dimHit);

    const card = this.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
    container.add(card);

    const cw = 540;
    const ch = 430;

    const onResize = () => {
      if (!container.scene) return;
      const w = Math.max(VIEWPORT.width, this.scale?.width || 0);
      const h = Math.max(VIEWPORT.height, this.scale?.height || 0);
      dim.clear();
      dim.fillStyle(0x0b0612, 0.68);
      dim.fillRect(0, 0, w, h);
      dimHit.setPosition(w / 2, h / 2).setSize(w, h);
      card.setPosition(Math.round(w / 2), Math.round(h / 2));
      const fit = Math.min(1, (w - 44) / cw, (h - 80) / ch);
      card.setData('targetScale', fit);
      card.setScale(fit);
    };
    onResize();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);

    // Outer wood frame & inner parchment plate matching existing game modals.
    const frame = this.add.graphics();
    frame.fillStyle(0x140a03, 0.56);
    frame.fillRoundedRect(-cw / 2 + 5, -ch / 2 + 12, cw, ch, 30);
    frame.fillStyle(0x4b2810, 1);
    frame.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
    frame.fillStyle(0x9a6131, 1);
    frame.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
    frame.lineStyle(4, 0xffdfad, 0.68);
    frame.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
    card.add(frame);

    const pad = 18;
    const plate = this.add.graphics();
    plate.fillStyle(0x5a3115, 1);
    plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
    plate.fillStyle(0xfbf1dc, 1);
    plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
    card.add(plate);

    // Pi emblem badge at top
    const badgeY = -ch / 2 + 78;
    const badge = this.add.graphics();
    badge.fillStyle(0x4a1d73, 1);
    badge.fillCircle(0, badgeY + 4, 40);
    badge.fillStyle(0x6d2ea6, 1);
    badge.fillCircle(0, badgeY, 40);
    badge.lineStyle(4, 0xf2c94c, 0.96);
    badge.strokeCircle(0, badgeY, 39);
    card.add(badge);

    card.add(
      this.add
        .text(0, badgeY - 2, 'π', {
          fontFamily: 'Georgia, serif',
          fontSize: '46px',
          fontStyle: '700',
          color: '#fff2b2',
        })
        .setOrigin(0.5)
    );

    const titleText = this.add
      .text(0, -ch / 2 + 148, t('welcome.openInPiTitle'), {
        fontFamily: FONTS.display,
        fontSize: '36px',
        fontStyle: '700',
        color: '#4c1e78',
      })
      .setOrigin(0.5);
    fitText(titleText, cw - 72, 22);
    card.add(titleText);

    const bodyText = this.add
      .text(0, -ch / 2 + 206, t('welcome.openInPiBody'), {
        fontFamily: FONTS.ui,
        fontSize: '19px',
        fontStyle: '700',
        color: '#5a3a1e',
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: cw - 76 },
      })
      .setOrigin(0.5);
    card.add(bodyText);

    // URL display box
    const urlBoxY = -ch / 2 + 276;
    const urlBoxW = cw - 72;
    const urlBoxH = 54;
    const ub = this.add.graphics();
    ub.fillStyle(0x47260e, 1);
    ub.fillRoundedRect(-urlBoxW / 2 - 2, urlBoxY - urlBoxH / 2 - 2, urlBoxW + 4, urlBoxH + 4, 15);
    ub.fillStyle(0xf2e0be, 1);
    ub.fillRoundedRect(-urlBoxW / 2, urlBoxY - urlBoxH / 2, urlBoxW, urlBoxH, 13);
    ub.lineStyle(2, 0xd4b583, 0.9);
    ub.strokeRoundedRect(-urlBoxW / 2 + 1, urlBoxY - urlBoxH / 2 + 1, urlBoxW - 2, urlBoxH - 2, 12);
    card.add(ub);

    const urlText = this.add
      .text(0, urlBoxY, PI_APP_WEB_URL, {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '800',
        color: '#3c210e',
      })
      .setOrigin(0.5);
    fitText(urlText, urlBoxW - 28, 12);
    card.add(urlText);

    const makeBtn = (bx, by, bw, bh, label, isPrimary, handleClick) => {
      const b = this.add.container(bx, by);
      const g = this.add.graphics();
      const topCol = isPrimary ? 0x7c3eb5 : 0xa36c38;
      const botCol = isPrimary ? 0x4c1e78 : 0x70431d;
      const rimCol = isPrimary ? 0x2c1045 : 0x3b1f0b;
      const borderCol = isPrimary ? 0xf2c94c : 0xfbe5b6;
      g.fillStyle(rimCol, 1);
      g.fillRoundedRect(-bw / 2, -bh / 2 + 5, bw, bh, 18);
      g.fillGradientStyle(topCol, topCol, botCol, botCol, 1);
      g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      g.fillStyle(0xffffff, 0.22);
      g.fillRoundedRect(-bw / 2 + 10, -bh / 2 + 6, bw - 20, 16, 8);
      g.lineStyle(2.5, borderCol, 0.9);
      g.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 16);
      b.add(g);

      const txt = this.add
        .text(0, -1, label, {
          fontFamily: FONTS.ui,
          fontSize: '21px',
          fontStyle: '800',
          color: '#fff9eb',
          stroke: isPrimary ? '#2c1045' : '#3b1f0b',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      fitText(txt, bw - 28, 13);
      b.add(txt);

      const btnHit = this.add
        .rectangle(0, 0, bw + 6, bh + 6, 0x000000, 0.001)
        .setInteractive({ useHandCursor: true });
      btnHit.on('pointerdown', () => this.tweens.add({ targets: b, scale: 0.94, duration: 70 }));
      btnHit.on('pointerout', () => this.tweens.add({ targets: b, scale: 1, duration: 85 }));
      btnHit.on('pointerup', () => {
        this.tweens.add({ targets: b, scale: 1, duration: 85 });
        this.soundMgr.unlock();
        this.soundMgr.playSelect();
        handleClick(txt);
      });
      b.add(btnHit);
      card.add(b);
      return { btn: b, txt };
    };

    const btnY = ch / 2 - 66;
    const copyBtn = makeBtn(-110, btnY, 214, 62, t('welcome.copyLink'), true, async (txt) => {
      const ok = await this._copyWebLink();
      if (ok && txt.scene) {
        txt.setText(t('welcome.linkCopied'));
        fitText(txt, 186, 13);
        this.time.delayedCall(1800, () => {
          if (txt.scene) {
            txt.setText(t('welcome.copyLink'));
            fitText(txt, 186, 13);
          }
        });
      }
    });
    makeBtn(116, btnY, 198, 62, t('common.close'), false, () => {
      this._closePiBrowserModal();
    });

    dimHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this._closePiBrowserModal();
    });

    this.piBrowserModal = { container, card, onResize, copyBtn };

    const targetScale = card.getData('targetScale') || 1;
    card.setScale(targetScale * 0.84).setAlpha(0);
    this.tweens.add({
      targets: card,
      scale: targetScale,
      alpha: 1,
      duration: 210,
      ease: 'Back.easeOut',
    });
  }

  _refreshUi(state) {
    if (this.piButtonLabel) {
      this.piButtonLabel.setText(state.loading ? t('welcome.signingIn') : t('welcome.signInPi'));
      fitText(this.piButtonLabel, 280, 16);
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
      .text(0, 0, t('welcome.privacyPolicy'), {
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
    if (!this.sys || !this.sys.settings || this.sys.settings.status >= Phaser.Scenes.SHUTDOWN) return;
    const w = Math.max(VIEWPORT.width, this.scale?.width || 0);
    const h = Math.max(VIEWPORT.height, this.scale?.height || 0);
    const cx = Math.round(w / 2);

    fitCoverSprite(this.bgImage, w, h, 1.02);

    if (this.scrim) {
      this.scrim.clear();
      this.scrim.fillGradientStyle(0x183f5e, 0x183f5e, 0x102819, 0x102819, 0.22, 0.22, 0.36, 0.36);
      this.scrim.fillRect(0, 0, w, h);
    }

    const bottomY = h - VIEWPORT.safeBottom - 50;
    if (this.privacyGroup) {
      this.privacyGroup.setPosition(cx, bottomY);
    }

    const availTop = VIEWPORT.safeTop + 36;
    const availBot = bottomY - 46;
    const availH = Math.max(420, availBot - availTop);
    const heroScale = Math.min(1, (w - 48) / 560, availH / 690);
    const heroY = Math.round(availTop + availH * 0.52);

    if (this.heroGroup) {
      this.heroGroup.setPosition(cx, heroY);
      this.heroGroup.setScale(heroScale);
    }

    const logoWorldY = heroY - Math.round(154 * heroScale);
    if (this.bloom) {
      this.bloom.setPosition(cx, logoWorldY);
    }

    this._rebuildMotes();
  }
}
