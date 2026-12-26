import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, VIEWPORT } from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { MAX_LIVES, progressStore } from '../core/ProgressStore.js';
import { fitText, t } from '../i18n/index.js';

/**
 * Compact carved-wood & ruby heart pill displaying current hearts (0..5)
 * and a live countdown timer ("FULL" when maxed, "MM:SS" while refilling).
 * Updates every second and cleans up its timer automatically when destroyed.
 */
export function createLivesPill(scene, x, y, options = {}) {
  const w = options.width || 138;
  const h = options.height || 44;
  const depth = options.depth ?? 15;
  const onTap = typeof options.onTap === 'function' ? options.onTap : null;

  const container = scene.add.container(x, y).setDepth(depth);

  const bg = scene.add.graphics();
  bg.fillStyle(0x2d1407, 0.56);
  bg.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, h / 2);
  bg.fillStyle(0x5a2810, 0.96);
  bg.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  bg.fillGradientStyle(0x8f4620, 0x8f4620, 0x622b11, 0x622b11, 1);
  bg.fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, (h - 4) / 2);
  bg.lineStyle(2.2, 0xffdfad, 0.85);
  bg.strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, (h - 4) / 2);
  container.add(bg);

  const heartX = -w / 2 + 24;
  const heartImg = scene.add.image(heartX, 0, ASSET_KEYS.heart).setDisplaySize(38, 38);
  container.add(heartImg);

  const countText = scene.add
    .text(heartX, -1, String(MAX_LIVES), {
      fontFamily: FONTS.ui,
      fontSize: '18px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#4a0612',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  container.add(countText);

  const timerText = scene.add
    .text(18, 0, t('common.full'), {
      fontFamily: FONTS.ui,
      fontSize: '17px',
      fontStyle: '800',
      color: '#fff5d8',
      stroke: '#3a1a08',
      strokeThickness: 3,
    })
    .setOrigin(0.5);
  container.add(timerText);

  const refresh = () => {
    if (!container.scene || !container.active) return;
    const state = progressStore.getLivesState();
    countText.setText(String(state.count));
    if (state.count <= 0) {
      heartImg.setTint(0x9a8c8c);
      timerText.setColor('#ffb3b3');
    } else {
      heartImg.clearTint();
      timerText.setColor(state.isFull ? '#ffe99c' : '#fff5d8');
    }
    timerText.setText(state.isFull ? t('common.full') : state.label);
    fitText(timerText, w - 58, 11);
  };
  refresh();

  const intervalId = window.setInterval(refresh, 1000);

  const hit = scene.add
    .rectangle(0, 0, w + 8, h + 8, 0x000000, 0.001)
    .setInteractive({ useHandCursor: true });
  hit.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scale: 0.92, duration: 65, yoyo: true });
  });
  hit.on('pointerup', () => {
    soundManager.unlock();
    soundManager.playSelect();
    if (onTap) {
      onTap(progressStore.getLivesState());
      return;
    }
    if (!progressStore.hasLives()) {
      openOutOfHeartsModal(scene);
    }
  });
  container.add(hit);

  container.refreshLives = refresh;
  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    window.clearInterval(intervalId);
  });

  return container;
}

/**
 * Handcrafted carved-oak "Out of Hearts" modal showing the live refill countdown timer
 * (calculated from saved timestamps so offline time always counts).
 */
export function openOutOfHeartsModal(scene, options = {}) {
  const onClose = typeof options.onClose === 'function' ? options.onClose : null;
  const returnScene = options.returnScene || null;
  const activeKey = '__outOfHeartsModal';

  if (scene[activeKey] && scene[activeKey].active) {
    return scene[activeKey];
  }

  const container = scene.add.container(0, 0).setDepth(75);
  scene[activeKey] = container;

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0c140e, 0.7)
    .setInteractive();
  container.add(scrim);

  const cw = 516;
  const ch = 496;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
  container.add(card);

  const applyLayout = () => {
    if (!container.scene) return;
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 32) / cw, (VIEWPORT.height - 48) / ch);
    card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    card.setData('targetScale', fit);
    card.setScale(fit);
  };
  applyLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyLayout);

  const frame = scene.add.graphics();
  frame.fillStyle(0x140a03, 0.56);
  frame.fillRoundedRect(-cw / 2 + 5, -ch / 2 + 12, cw, ch, 30);
  frame.fillStyle(0x4b2810, 1);
  frame.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
  frame.fillStyle(0x9a6131, 1);
  frame.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
  frame.lineStyle(4, 0xffdfad, 0.65);
  frame.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
  card.add(frame);

  const pad = 18;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf1dc, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  const heartIcon = scene.add.image(0, -ch / 2 + 110, ASSET_KEYS.heart).setDisplaySize(96, 96);
  card.add(heartIcon);

  const heartCountBadge = scene.add
    .text(0, -ch / 2 + 107, '0', {
      fontFamily: FONTS.ui,
      fontSize: '40px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#4a0612',
      strokeThickness: 6,
    })
    .setOrigin(0.5);
  card.add(heartCountBadge);

  const titleText = scene.add
    .text(0, -ch / 2 + 190, t('lives.outOfHearts'), {
      fontFamily: FONTS.display,
      fontSize: '40px',
      fontStyle: '700',
      color: '#8f2d1e',
    })
    .setOrigin(0.5);
  fitText(titleText, cw - 72, 24);
  card.add(titleText);

  const bodyText = scene.add
    .text(0, -ch / 2 + 244, t('lives.refillNote'), {
      fontFamily: FONTS.ui,
      fontSize: '18px',
      fontStyle: '700',
      color: '#5a3a1e',
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: cw - 76 },
    })
    .setOrigin(0.5);
  card.add(bodyText);

  // Live countdown box
  const timerBoxY = -ch / 2 + 324;
  const tb = scene.add.graphics();
  tb.fillStyle(0x47260e, 1);
  tb.fillRoundedRect(-146, timerBoxY - 38, 292, 76, 18);
  tb.fillStyle(0xf2e0be, 1);
  tb.fillRoundedRect(-142, timerBoxY - 34, 284, 68, 15);
  tb.lineStyle(2, 0xd4b583, 0.9);
  tb.strokeRoundedRect(-140, timerBoxY - 32, 280, 64, 14);
  card.add(tb);

  const timerCaption = scene.add
    .text(0, timerBoxY - 14, t('lives.nextHeartIn'), {
      fontFamily: FONTS.ui,
      fontSize: '13px',
      fontStyle: '800',
      color: '#8a5d36',
    })
    .setOrigin(0.5);
  fitText(timerCaption, 260, 10);
  card.add(timerCaption);

  const timerValue = scene.add
    .text(0, timerBoxY + 13, '30:00', {
      fontFamily: FONTS.ui,
      fontSize: '30px',
      fontStyle: '800',
      color: '#3c210e',
    })
    .setOrigin(0.5);
  card.add(timerValue);

  const closeModal = (goReturnScene = false) => {
    if (!container.scene) return;
    scene[activeKey] = null;
    scene.tweens.add({
      targets: card,
      scale: 0.84 * (card.getData('targetScale') || 1),
      alpha: 0,
      duration: 140,
      ease: 'Back.easeIn',
      onComplete: () => {
        container.destroy(true);
        if (goReturnScene && returnScene) {
          scene.scene.start(returnScene);
        } else if (onClose) {
          onClose();
        }
      },
    });
  };

  const makeBtn = (bx, by, bw, bh, label, isPrimary, handleClick) => {
    const b = scene.add.container(bx, by);
    const g = scene.add.graphics();
    const topCol = isPrimary ? 0x22b859 : 0xa36c38;
    const botCol = isPrimary ? 0x107a39 : 0x70431d;
    const rimCol = isPrimary ? 0x0b4c24 : 0x3b1f0b;
    g.fillStyle(rimCol, 1);
    g.fillRoundedRect(-bw / 2, -bh / 2 + 5, bw, bh, 18);
    g.fillGradientStyle(topCol, topCol, botCol, botCol, 1);
    g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
    g.fillStyle(0xffffff, 0.24);
    g.fillRoundedRect(-bw / 2 + 10, -bh / 2 + 5, bw - 20, 18, 9);
    g.lineStyle(2.5, 0xfff5d1, 0.65);
    g.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 16);
    b.add(g);

    const btnTxt = scene.add
      .text(0, -1, label, {
        fontFamily: FONTS.ui,
        fontSize: '24px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: rimCol,
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    fitText(btnTxt, bw - 26, 14);
    b.add(btnTxt);

    const hit = scene.add.rectangle(0, 0, bw, bh, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => scene.tweens.add({ targets: b, scale: 0.94, duration: 70 }));
    hit.on('pointerout', () => scene.tweens.add({ targets: b, scale: 1, duration: 85 }));
    hit.on('pointerup', () => {
      soundManager.unlock();
      soundManager.playSelect();
      handleClick();
    });
    b.add(hit);
    return b;
  };

  const btnY = ch / 2 - 70;
  if (returnScene) {
    card.add(makeBtn(-98, btnY, 174, 60, t('common.ok'), true, () => closeModal(false)));
    card.add(makeBtn(98, btnY, 174, 60, t('lives.backToMap'), false, () => closeModal(true)));
  } else {
    card.add(makeBtn(0, btnY, 240, 62, t('common.ok'), true, () => closeModal(false)));
  }

  const refresh = () => {
    if (!container.scene || !container.active) return;
    const state = progressStore.getLivesState();
    heartCountBadge.setText(String(state.count));
    if (state.count > 0) {
      heartIcon.clearTint();
      titleText.setText(t('lives.heartReady')).setColor('#246b37');
      timerCaption.setText(state.isFull ? t('lives.heartsStatus') : t('lives.nextHeartIn'));
      timerValue.setText(state.isFull ? t('common.full') : state.label).setColor('#246b37');
    } else {
      heartIcon.setTint(0x9a8c8c);
      titleText.setText(t('lives.outOfHearts')).setColor('#8f2d1e');
      timerCaption.setText(t('lives.nextHeartIn'));
      timerValue.setText(state.label).setColor('#3c210e');
    }
    fitText(titleText, cw - 72, 24);
    fitText(timerCaption, 260, 10);
    fitText(timerValue, 260, 18);
  };
  refresh();

  const intervalId = window.setInterval(refresh, 1000);

  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyLayout);
    window.clearInterval(intervalId);
    if (scene[activeKey] === container) {
      scene[activeKey] = null;
    }
  });

  const targetScale = card.getData('targetScale') || 1;
  card.setScale(0.76 * targetScale).setAlpha(0);
  scene.tweens.add({ targets: card, scale: targetScale, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  scrim.setAlpha(0);
  scene.tweens.add({ targets: scrim, alpha: 1, duration: 160 });

  return container;
}
