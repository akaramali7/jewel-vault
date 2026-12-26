import Phaser from 'phaser';
import { FONTS, VIEWPORT } from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { openPrivacyPolicyModal } from './PrivacyModal.js';

/**
 * Handcrafted carved-oak Settings modal accessible from HomeScene:
 * Sound Effects & Music toggles, Pi Account Sign in / Sign out, and Privacy Policy.
 */
export function openSettingsModal(scene, onClose = null) {
  const container = scene.add.container(0, 0).setDepth(65);

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0b1610, 0.72)
    .setInteractive();
  container.add(scrim);

  const cw = 524;
  const ch = 584;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
  container.add(card);

  const applyModalLayout = () => {
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 28) / cw, (VIEWPORT.height - 40) / ch);
    card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    card.setData('targetScale', fit);
    card.setScale(fit);
  };
  applyModalLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyModalLayout);
  container.once('destroy', () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyModalLayout);
  });

  // Carved oak frame
  const frame = scene.add.graphics();
  frame.fillStyle(0x0d0703, 0.58);
  frame.fillRoundedRect(-cw / 2 + 6, -ch / 2 + 14, cw, ch, 32);
  frame.fillStyle(0x4a260c, 1);
  frame.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
  frame.fillStyle(0x9a6131, 1);
  frame.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
  frame.lineStyle(4, 0xffdfad, 0.7);
  frame.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
  card.add(frame);

  // Warm parchment plate
  const pad = 18;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf3e3, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  let unsubPi = null;
  const closeModal = () => {
    if (unsubPi) {
      unsubPi();
      unsubPi = null;
    }
    scene.tweens.add({
      targets: card,
      scale: 0.84,
      alpha: 0,
      duration: 150,
      ease: 'Back.easeIn',
      onComplete: () => {
        container.destroy(true);
        if (onClose) onClose();
      },
    });
  };

  container.once('destroy', () => {
    if (unsubPi) {
      unsubPi();
      unsubPi = null;
    }
  });

  // Title
  card.add(
    scene.add
      .text(0, -ch / 2 + 58, 'Settings', {
        fontFamily: FONTS.display,
        fontSize: '40px',
        fontStyle: '700',
        color: '#4a260c',
      })
      .setOrigin(0.5)
  );

  // Close (X) button
  const closeBtn = scene.add.container(cw / 2 - 44, -ch / 2 + 46);
  const cbg = scene.add.graphics();
  cbg.fillStyle(0x4a260c, 1);
  cbg.fillCircle(0, 0, 19);
  cbg.fillStyle(0xc57f3d, 1);
  cbg.fillCircle(0, 0, 17);
  closeBtn.add(cbg);
  const cx = scene.add.graphics();
  cx.lineStyle(3, 0xfff8e7, 1);
  cx.lineBetween(-6, -6, 6, 6);
  cx.lineBetween(-6, 6, 6, -6);
  closeBtn.add(cx);
  const cHit = scene.add.circle(0, 0, 26, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  cHit.on('pointerdown', () => scene.tweens.add({ targets: closeBtn, scale: 0.9, duration: 60, yoyo: true }));
  cHit.on('pointerup', () => {
    soundManager.playSelect();
    closeModal();
  });
  closeBtn.add(cHit);
  card.add(closeBtn);

  // Helper to build a tactile toggle switch row
  const buildToggleRow = (rowY, labelStr, isOnFn, onToggle) => {
    const row = scene.add.container(0, rowY);
    const rw = cw - 92;
    const rh = 62;

    const rbg = scene.add.graphics();
    rbg.fillStyle(0xf1e1c4, 1);
    rbg.fillRoundedRect(-rw / 2, -rh / 2, rw, rh, 14);
    rbg.lineStyle(2, 0xd4b686, 0.9);
    rbg.strokeRoundedRect(-rw / 2, -rh / 2, rw, rh, 14);
    row.add(rbg);

    row.add(
      scene.add
        .text(-rw / 2 + 22, 0, labelStr, {
          fontFamily: FONTS.ui,
          fontSize: '21px',
          fontStyle: '800',
          color: '#3f220a',
        })
        .setOrigin(0, 0.5)
    );

    const switchContainer = scene.add.container(rw / 2 - 64, 0);
    const track = scene.add.graphics();
    const knob = scene.add.graphics();
    const stateTxt = scene.add
      .text(0, 0, '', {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    switchContainer.add([track, knob, stateTxt]);

    const drawSwitch = () => {
      const on = isOnFn();
      track.clear();
      track.fillStyle(on ? 0x1e8f44 : 0x8b7561, 1);
      track.fillRoundedRect(-44, -18, 88, 36, 18);
      track.lineStyle(2, on ? 0x105427 : 0x5c4a3a, 0.9);
      track.strokeRoundedRect(-44, -18, 88, 36, 18);

      knob.clear();
      const kx = on ? 24 : -24;
      knob.fillStyle(0xfff9ec, 1);
      knob.fillCircle(kx, 0, 14);

      stateTxt.setText(on ? 'ON' : 'OFF');
      stateTxt.setX(on ? -12 : 12);
    };
    drawSwitch();

    const hit = scene.add.rectangle(0, 0, rw, rh, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => scene.tweens.add({ targets: switchContainer, scale: 0.93, duration: 60, yoyo: true }));
    hit.on('pointerup', () => {
      soundManager.unlock();
      onToggle();
      soundManager.playSelect();
      drawSwitch();
    });

    row.add([switchContainer, hit]);
    card.add(row);
  };

  buildToggleRow(-ch / 2 + 144, 'Sound Effects', () => !soundManager.isMuted(), () => {
    soundManager.toggleMute();
  });

  buildToggleRow(-ch / 2 + 220, 'Music', () => !soundManager.isMusicMuted(), () => {
    soundManager.toggleMusic();
  });

  // Subtle divider above Account section
  const divY = -ch / 2 + 278;
  const divider = scene.add.graphics();
  divider.lineStyle(2, 0xd8c19a, 0.9);
  divider.lineBetween(-cw / 2 + 52, divY, cw / 2 - 52, divY);
  card.add(divider);

  card.add(
    scene.add
      .text(0, divY + 28, 'ACCOUNT', {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#8a5d36',
        letterSpacing: 1,
      })
      .setOrigin(0.5)
  );

  const accountStatusText = scene.add
    .text(0, divY + 62, '', {
      fontFamily: FONTS.ui,
      fontSize: '21px',
      fontStyle: '800',
      color: '#3c210e',
    })
    .setOrigin(0.5);
  card.add(accountStatusText);

  // Sign in / Sign out button container inside Settings
  const authBtnY = divY + 126;
  const authBtn = scene.add.container(0, authBtnY);
  const authBg = scene.add.graphics();
  const authLabel = scene.add
    .text(0, -1, '', {
      fontFamily: FONTS.ui,
      fontSize: '22px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#2c1045',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  const authHit = scene.add.rectangle(0, 0, 324, 68, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  authBtn.add([authBg, authLabel, authHit]);
  card.add(authBtn);

  const accountNoteText = scene.add
    .text(0, authBtnY + 54, '', {
      fontFamily: FONTS.ui,
      fontSize: '14.5px',
      fontStyle: '700',
      color: '#7a4b22',
      align: 'center',
      wordWrap: { width: cw - 92 },
    })
    .setOrigin(0.5);
  card.add(accountNoteText);

  const drawAuthButton = (isSignedIn, loading) => {
    const bw = 320;
    const bh = 64;
    authBg.clear();
    if (isSignedIn) {
      authBg.fillStyle(0x6b2218, 1);
      authBg.fillRoundedRect(-bw / 2, -bh / 2 + 5, bw, bh, 18);
      authBg.fillGradientStyle(0xc9543c, 0xc9543c, 0x993220, 0x993220, 1);
      authBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      authBg.fillStyle(0xffffff, 0.22);
      authBg.fillRoundedRect(-bw / 2 + 12, -bh / 2 + 5, bw - 24, 18, 9);
      authBg.lineStyle(2.5, 0xffe4b8, 0.78);
      authBg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 16);
      authLabel.setText('Sign out').setStroke('#5c1910', 4);
    } else {
      authBg.fillStyle(0x3a1859, 1);
      authBg.fillRoundedRect(-bw / 2, -bh / 2 + 5, bw, bh, 18);
      authBg.fillGradientStyle(0x7439a8, 0x7439a8, 0x4c1e78, 0x4c1e78, 1);
      authBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      authBg.fillStyle(0xffffff, 0.2);
      authBg.fillRoundedRect(-bw / 2 + 12, -bh / 2 + 5, bw - 24, 18, 9);
      authBg.lineStyle(2.5, 0xf2c94c, 0.92);
      authBg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 16);
      authLabel.setText(loading ? 'Signing in…' : 'Sign in with Pi').setStroke('#2c1045', 4);
    }
  };

  const refreshAccountUi = (state) => {
    const signedIn = Boolean(state.user && state.user.username);
    accountStatusText.setText(signedIn ? `Signed in as ${state.user.username}` : 'Playing as Guest');
    drawAuthButton(signedIn, state.loading);
    if (signedIn) {
      accountNoteText.setText('Next launch will sign in automatically.');
    } else {
      accountNoteText.setText(state.lastError || 'Sign in anytime with your Pi account.');
    }
  };

  authHit.on('pointerdown', () => scene.tweens.add({ targets: authBtn, scale: 0.94, duration: 70 }));
  authHit.on('pointerout', () => scene.tweens.add({ targets: authBtn, scale: 1, duration: 85 }));
  authHit.on('pointerup', async () => {
    scene.tweens.add({ targets: authBtn, scale: 1, duration: 85 });
    soundManager.unlock();
    soundManager.playSelect();
    if (piAuth.isAuthenticated()) {
      piAuth.signOut();
    } else {
      await piAuth.authenticate();
    }
  });

  unsubPi = piAuth.subscribe(refreshAccountUi);
  refreshAccountUi(piAuth.getState());

  // Privacy Policy link neatly centered at the bottom of the Settings card
  const linkY = ch / 2 - 48;
  const privacyLink = scene.add
    .text(0, linkY, 'Privacy Policy', {
      fontFamily: FONTS.ui,
      fontSize: '18px',
      fontStyle: '800',
      color: '#6d3e14',
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });
  card.add(privacyLink);

  const pUnderline = scene.add.graphics();
  const drawPLine = (col, alpha) => {
    pUnderline.clear();
    pUnderline.lineStyle(2, col, alpha);
    const hw = privacyLink.width / 2;
    pUnderline.lineBetween(-hw, linkY + 13, hw, linkY + 13);
  };
  drawPLine(0x6d3e14, 0.75);
  card.add(pUnderline);

  privacyLink.on('pointerover', () => {
    privacyLink.setColor('#2a6b3e');
    drawPLine(0x2a6b3e, 1);
  });
  privacyLink.on('pointerout', () => {
    privacyLink.setColor('#6d3e14');
    drawPLine(0x6d3e14, 0.75);
  });
  privacyLink.on('pointerup', () => {
    soundManager.unlock();
    soundManager.playSelect();
    openPrivacyPolicyModal();
  });

  const targetScale = card.getData('targetScale') || 1;
  card.setScale(0.78 * targetScale).setAlpha(0);
  scene.tweens.add({
    targets: card,
    scale: targetScale,
    alpha: 1,
    duration: 210,
    ease: 'Back.easeOut',
  });

  return container;
}
