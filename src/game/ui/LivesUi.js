import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, PAYMENTS_ENABLED, VIEWPORT } from '../config/gameConfig.js';
import { HEART_SHOP_ITEMS } from '../config/shopConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { MAX_LIVES, progressStore } from '../core/ProgressStore.js';
import { fitText, isRtl, t } from '../i18n/index.js';
import { BUTTON_PALETTES, drawBevelButton } from './ButtonArt.js';
import { purchaseHeartProduct } from './ShopModal.js';

/**
 * Compact carved-wood & ruby heart pill displaying current hearts (0..5)
 * or golden ∞ with a live countdown timer while unlimited hearts are active.
 * Updates every second and cleans up its timer automatically when destroyed.
 */
export function createLivesPill(scene, x, y, options = {}) {
  const w = options.width || 138;
  const h = options.height || 44;
  const depth = options.depth ?? 15;
  const onTap = typeof options.onTap === 'function' ? options.onTap : null;

  const container = scene.add.container(x, y).setDepth(depth);

  const bg = scene.add.graphics();
  drawBevelButton(bg, w, h, h / 2, BUTTON_PALETTES.wood, { shadowY: 3.5, lip: 3, strokeW: 2.8 });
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
    if (state.isUnlimited) {
      heartImg.setTint(0xffd24c);
      countText.setText('∞').setFontSize('21px').setStroke('#5e3400', 4);
      timerText.setText(state.unlimitedLabel).setColor('#ffe169');
    } else {
      countText.setText(String(state.count)).setFontSize('18px').setStroke('#4a0612', 4);
      if (state.count <= 0) {
        heartImg.setTint(0x9a8c8c);
        timerText.setColor('#ffb3b3');
      } else {
        heartImg.clearTint();
        timerText.setColor(state.isFull ? '#ffe99c' : '#fff5d8');
      }
      timerText.setText(state.isFull ? t('common.full') : state.label);
    }
    fitText(timerText, w - 58, 10);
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

function drawOutOfHeartsBtnBg(g, btnW, btnH, enabledStyle) {
  g.clear();
  if (enabledStyle) {
    g.fillStyle(0x3a1859, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 3, btnW, btnH, 12);
    g.fillGradientStyle(0x7d3fb5, 0x7d3fb5, 0x4d1e7a, 0x4d1e7a, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 12);
    g.fillStyle(0xffffff, 0.18);
    g.fillRoundedRect(-btnW / 2 + 8, -btnH / 2 + 3, btnW - 16, 11, 5);
    g.lineStyle(2, 0xf2c94c, 0.92);
    g.strokeRoundedRect(-btnW / 2 + 1, -btnH / 2 + 1, btnW - 2, btnH - 2, 11);
  } else {
    g.fillStyle(0x2e2a26, 0.85);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 3, btnW, btnH, 12);
    g.fillGradientStyle(0x6e6963, 0x6e6963, 0x4c4844, 0x4c4844, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 12);
    g.fillStyle(0xffffff, 0.1);
    g.fillRoundedRect(-btnW / 2 + 8, -btnH / 2 + 3, btnW - 16, 9, 4);
    g.lineStyle(2, 0x8f8982, 0.7);
    g.strokeRoundedRect(-btnW / 2 + 1, -btnH / 2 + 1, btnW - 2, btnH - 2, 11);
  }
}

/**
 * Handcrafted carved-oak "Out of Hearts" modal showing the live refill countdown timer
 * alongside Full hearts (5) and Unlimited hearts (1h) Pi Shop options.
 */
export function openOutOfHeartsModal(scene, options = {}) {
  const onClose = typeof options.onClose === 'function' ? options.onClose : null;
  const returnScene = options.returnScene || null;
  const activeKey = '__outOfHeartsModal';

  if (scene[activeKey] && scene[activeKey].active) {
    return scene[activeKey];
  }

  const rtl = isRtl();
  const container = scene.add.container(0, 0).setDepth(75);
  scene[activeKey] = container;

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0c140e, 0.7)
    .setInteractive();
  container.add(scrim);

  const cw = 556;
  const ch = 648;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
  container.add(card);

  const applyLayout = () => {
    if (!container.scene) return;
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 28) / cw, (VIEWPORT.height - 32) / ch);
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

  const heartIcon = scene.add.image(0, -ch / 2 + 88, ASSET_KEYS.heart).setDisplaySize(86, 86);
  card.add(heartIcon);

  const heartCountBadge = scene.add
    .text(0, -ch / 2 + 85, '0', {
      fontFamily: FONTS.ui,
      fontSize: '36px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#4a0612',
      strokeThickness: 6,
    })
    .setOrigin(0.5);
  card.add(heartCountBadge);

  const titleText = scene.add
    .text(0, -ch / 2 + 162, t('lives.outOfHearts'), {
      fontFamily: FONTS.display,
      fontSize: '38px',
      fontStyle: '700',
      color: '#8f2d1e',
    })
    .setOrigin(0.5);
  fitText(titleText, cw - 72, 22);
  card.add(titleText);

  const bodyText = scene.add
    .text(0, -ch / 2 + 214, t('lives.refillNote'), {
      fontFamily: FONTS.ui,
      fontSize: '16.5px',
      fontStyle: '700',
      color: '#5a3a1e',
      align: 'center',
      lineSpacing: 4,
      wordWrap: { width: cw - 76 },
    })
    .setOrigin(0.5);
  card.add(bodyText);

  // Live countdown box
  const timerBoxY = -ch / 2 + 290;
  const tb = scene.add.graphics();
  tb.fillStyle(0x47260e, 1);
  tb.fillRoundedRect(-146, timerBoxY - 36, 292, 72, 18);
  tb.fillStyle(0xf2e0be, 1);
  tb.fillRoundedRect(-142, timerBoxY - 32, 284, 64, 15);
  tb.lineStyle(2, 0xd4b583, 0.9);
  tb.strokeRoundedRect(-140, timerBoxY - 30, 280, 60, 14);
  card.add(tb);

  const timerCaption = scene.add
    .text(0, timerBoxY - 13, t('lives.nextHeartIn'), {
      fontFamily: FONTS.ui,
      fontSize: '12.5px',
      fontStyle: '800',
      color: '#8a5d36',
    })
    .setOrigin(0.5);
  fitText(timerCaption, 260, 10);
  card.add(timerCaption);

  const timerValue = scene.add
    .text(0, timerBoxY + 12, '30:00', {
      fontFamily: FONTS.ui,
      fontSize: '28px',
      fontStyle: '800',
      color: '#3c210e',
    })
    .setOrigin(0.5);
  card.add(timerValue);

  let paymentBusy = false;
  let activeBusyId = null;
  let activeBusyLabel = null;
  const heartWidgets = [];

  const statusText = scene.add
    .text(0, ch / 2 - 114, '', {
      fontFamily: FONTS.ui,
      fontSize: '14.5px',
      fontStyle: '800',
      color: '#5e3814',
      align: 'center',
      wordWrap: { width: cw - 68 },
    })
    .setOrigin(0.5)
    .setVisible(false);
  card.add(statusText);

  const showStatus = (msg, isError = false, isSuccess = false) => {
    if (!container.scene || !container.active) return;
    if (!msg) {
      statusText.setVisible(false);
      return;
    }
    statusText
      .setColor(isError ? '#a61e1e' : isSuccess ? '#1b7a3c' : '#5e3814')
      .setText(msg)
      .setVisible(true);
  };

  const setBusyState = (busy, itemId = null, label = null) => {
    paymentBusy = busy;
    activeBusyId = busy ? itemId : null;
    activeBusyLabel = busy ? label : null;
    refresh();
  };

  // Two compact heart purchase cards next to the countdown
  const offersY = -ch / 2 + 432;
  const offerW = 242;
  const offerH = 152;
  const offerGap = 14;

  HEART_SHOP_ITEMS.forEach((item, idx) => {
    const ox = (idx === 0 ? -1 : 1) * (offerW / 2 + offerGap / 2);
    const tile = scene.add.container(ox, offersY);
    const isUnlimitedItem = item.id === 'unlimitedHearts1h';

    const bg = scene.add.graphics();
    bg.fillStyle(0x4a260c, 0.24);
    bg.fillRoundedRect(-offerW / 2, -offerH / 2 + 4, offerW, offerH, 16);
    bg.fillStyle(isUnlimitedItem ? 0xfff1dc : 0xffeef0, 1);
    bg.fillRoundedRect(-offerW / 2, -offerH / 2, offerW, offerH, 16);
    bg.lineStyle(2.5, isUnlimitedItem ? 0xd99e3f : 0xc95f6a, 0.96);
    bg.strokeRoundedRect(-offerW / 2 + 1, -offerH / 2 + 1, offerW - 2, offerH - 2, 15);
    tile.add(bg);

    const icon = scene.add.image(rtl ? 74 : -74, -22, ASSET_KEYS.heart).setDisplaySize(46, 46);
    if (isUnlimitedItem) icon.setTint(0xffd24c);
    tile.add(icon);

    const badgeTxt = scene.add
      .text(rtl ? 74 : -74, -23, isUnlimitedItem ? '∞' : '5', {
        fontFamily: FONTS.ui,
        fontSize: isUnlimitedItem ? '22px' : '19px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: isUnlimitedItem ? '#5e3400' : '#4a0612',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5);
    tile.add(badgeTxt);

    const nameX = rtl ? -24 : 24;
    const nameTxt = scene.add
      .text(
        nameX,
        -32,
        isUnlimitedItem ? t('shop.unlimitedHeartsTitle') : t('shop.fullHeartsTitle'),
        {
          fontFamily: FONTS.ui,
          fontSize: '15.5px',
          fontStyle: '800',
          color: '#3f220a',
        }
      )
      .setOrigin(0.5);
    fitText(nameTxt, offerW - 96, 10.5);
    tile.add(nameTxt);

    const subText = scene.add
      .text(
        nameX,
        -9,
        isUnlimitedItem ? t('shop.unlimitedHeartsSub') : t('shop.fullHeartsSub'),
        {
          fontFamily: FONTS.ui,
          fontSize: '12.5px',
          fontStyle: '800',
          color: '#7a4b22',
        }
      )
      .setOrigin(0.5);
    fitText(subText, offerW - 96, 9.5);
    tile.add(subText);

    const btnW = offerW - 24;
    const btnH = 40;
    const buyBtn = scene.add.container(0, offerH / 2 - 28);
    const bb = scene.add.graphics();
    buyBtn.add(bb);

    const piX = rtl ? btnW / 2 - 20 : -btnW / 2 + 20;
    const piCoin = scene.add.graphics();
    piCoin.fillStyle(0xf2c94c, 1);
    piCoin.fillCircle(piX, 0, 11);
    piCoin.lineStyle(1.5, 0x4a2500, 0.65);
    piCoin.strokeCircle(piX, 0, 11);
    buyBtn.add(piCoin);

    const piGlyph = scene.add
      .text(piX, -0.5, 'π', {
        fontFamily: 'Georgia, serif',
        fontSize: '14.5px',
        fontStyle: 'bold',
        color: '#43196a',
      })
      .setOrigin(0.5);
    buyBtn.add(piGlyph);

    const btnLabel = scene.add
      .text(0, -0.5, t('shop.pricePi', { price: item.pricePi }), {
        fontFamily: FONTS.ui,
        fontSize: '17px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#2c1045',
        strokeThickness: 2.5,
      })
      .setOrigin(0.5);
    buyBtn.add(btnLabel);

    const hit = scene.add.rectangle(0, 0, btnW + 6, btnH + 8, 0x000000, 0.001);
    hit.on('pointerdown', () => {
      if (paymentBusy || !PAYMENTS_ENABLED) return;
      if (item.id === 'fullHearts' && progressStore.getLivesState().isFull) return;
      scene.tweens.add({ targets: buyBtn, scale: 0.94, duration: 65 });
    });
    hit.on('pointerout', () => {
      scene.tweens.add({ targets: buyBtn, scale: 1, duration: 80 });
    });
    hit.on('pointerup', async () => {
      scene.tweens.add({ targets: buyBtn, scale: 1, duration: 80 });
      if (paymentBusy || !PAYMENTS_ENABLED) return;
      const res = await purchaseHeartProduct(item, { setBusyState, showStatus });
      if (res && res.ok) {
        refresh();
      }
    });
    buyBtn.add(hit);
    tile.add(buyBtn);
    card.add(tile);

    heartWidgets.push({ item, offerW, btnW, btnH, subText, buyBtn, bb, piCoin, piGlyph, btnLabel, hit });
  });

  const closeModal = (goReturnScene = false) => {
    if (paymentBusy || !container.scene) return;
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
    hit.on('pointerdown', () => {
      if (paymentBusy) return;
      scene.tweens.add({ targets: b, scale: 0.94, duration: 70 });
    });
    hit.on('pointerout', () => scene.tweens.add({ targets: b, scale: 1, duration: 85 }));
    hit.on('pointerup', () => {
      if (paymentBusy) return;
      soundManager.unlock();
      soundManager.playSelect();
      handleClick();
    });
    b.add(hit);
    return b;
  };

  const btnY = ch / 2 - 58;
  if (returnScene) {
    card.add(makeBtn(-104, btnY, 186, 56, t('common.ok'), true, () => closeModal(false)));
    card.add(makeBtn(104, btnY, 186, 56, t('lives.backToMap'), false, () => closeModal(true)));
  } else {
    card.add(makeBtn(0, btnY, 240, 58, t('common.ok'), true, () => closeModal(false)));
  }

  function refresh() {
    if (!container.scene || !container.active) return;
    const state = progressStore.getLivesState();
    if (state.isUnlimited) {
      heartIcon.setTint(0xffd24c);
      heartCountBadge.setText('∞').setFontSize('44px').setStroke('#5e3400', 6);
      titleText.setText(t('lives.unlimitedActive')).setColor('#b86c00');
      timerCaption.setText(t('lives.unlimitedLeft'));
      timerValue.setText(state.unlimitedLabel).setColor('#b86c00');
    } else if (state.count > 0) {
      heartIcon.clearTint();
      heartCountBadge.setText(String(state.count)).setFontSize('36px').setStroke('#4a0612', 6);
      titleText.setText(t('lives.heartReady')).setColor('#246b37');
      timerCaption.setText(state.isFull ? t('lives.heartsStatus') : t('lives.nextHeartIn'));
      timerValue.setText(state.isFull ? t('common.full') : state.label).setColor('#246b37');
    } else {
      heartIcon.setTint(0x9a8c8c);
      heartCountBadge.setText('0').setFontSize('36px').setStroke('#4a0612', 6);
      titleText.setText(t('lives.outOfHearts')).setColor('#8f2d1e');
      timerCaption.setText(t('lives.nextHeartIn'));
      timerValue.setText(state.label).setColor('#3c210e');
    }
    fitText(titleText, cw - 72, 22);
    fitText(timerCaption, 260, 10);
    fitText(timerValue, 260, 18);

    heartWidgets.forEach((w) => {
      const isFullHearts = w.item.id === 'fullHearts';
      const isDisabledFull = isFullHearts && state.isFull;
      const canBuy = PAYMENTS_ENABLED && !isDisabledFull;
      const isBusyThis = paymentBusy && activeBusyId === w.item.id;

      if (isFullHearts) {
        w.subText.setText(
          state.isUnlimited
            ? t('lives.unlimitedShort', { time: state.unlimitedLabel })
            : state.isFull
              ? t('lives.maxHearts')
              : t('shop.heartsCountStatus', { n: state.count, max: state.max })
        );
        w.subText.setColor(state.isFull ? '#1b7a3c' : '#7a4b22');
      } else {
        w.subText.setText(
          state.isUnlimited
            ? t('lives.unlimitedShort', { time: state.unlimitedLabel })
            : t('shop.unlimitedHeartsSub')
        );
        w.subText.setColor(state.isUnlimited ? '#b86c00' : '#7a4b22');
      }
      fitText(w.subText, w.offerW - 96, 9.5);

      drawOutOfHeartsBtnBg(w.bb, w.btnW, w.btnH, canBuy);
      w.piCoin.setVisible(canBuy);
      w.piGlyph.setVisible(canBuy);

      if (isBusyThis && activeBusyLabel) {
        w.btnLabel.setText(activeBusyLabel).setX(canBuy ? (rtl ? -9 : 9) : 0).setColor('#ffffff');
      } else if (isDisabledFull) {
        w.btnLabel.setText(t('common.full')).setX(0).setColor('#e8e2da');
      } else if (!PAYMENTS_ENABLED) {
        w.btnLabel.setText('SOON').setX(0).setColor('#dfd8cf');
      } else {
        w.btnLabel
          .setText(t('shop.pricePi', { price: w.item.pricePi }))
          .setX(rtl ? -9 : 9)
          .setColor('#ffffff');
      }
      fitText(w.btnLabel, canBuy ? w.btnW - 40 : w.btnW - 20, 10.5);

      w.buyBtn.setAlpha(
        paymentBusy && !isBusyThis ? 0.55 : isBusyThis ? 0.9 : !canBuy ? 0.72 : 1
      );
      if (canBuy && !paymentBusy) {
        w.hit.setInteractive({ useHandCursor: true });
      } else {
        w.hit.disableInteractive();
      }
    });
  }
  refresh();

  const intervalId = window.setInterval(refresh, 1000);
  const unsubPi = piAuth.subscribe(() => {
    refresh();
  });

  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyLayout);
    window.clearInterval(intervalId);
    unsubPi();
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
