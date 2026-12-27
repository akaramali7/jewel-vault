import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, PAYMENTS_ENABLED, VIEWPORT } from '../config/gameConfig.js';
import { HEART_SHOP_ITEMS, SHOP_ITEMS } from '../config/shopConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { piAuth } from '../core/PiAuth.js';
import { progressStore } from '../core/ProgressStore.js';
import { fitText, getBoosterLabel, isRtl, t } from '../i18n/index.js';

/**
 * Shared Pi payment flow for heart items (`fullHearts` and `unlimitedHearts1h`).
 * Uses approve -> complete -> incomplete recovery, granting ONLY after server
 * completion succeeds and never twice per paymentId.
 */
export async function purchaseHeartProduct(item, hooks = {}) {
  const { setBusyState, showStatus } = hooks;
  if (!PAYMENTS_ENABLED || !item) return { ok: false, disabled: true };

  if (item.id === 'fullHearts' && progressStore.getLivesState().isFull) {
    return { ok: false, alreadyFull: true };
  }

  soundManager.unlock();
  soundManager.playSelect();

  if (setBusyState) setBusyState(true, item.id, t('game.connecting'));
  if (showStatus) showStatus(t('game.checkingSignIn'), false, false);

  if (!piAuth.isSessionAuthenticated()) {
    const authRes = await piAuth.authenticate();
    if (!authRes || !authRes.ok) {
      if (setBusyState) setBusyState(false);
      if (showStatus) {
        showStatus(
          (authRes && authRes.message) || t('piErrors.signInFailed', { detail: t('piErrors.generic') }),
          true,
          false
        );
      }
      return { ok: false };
    }
  }

  if (setBusyState) setBusyState(true, item.id, t('game.processing'));
  if (showStatus) showStatus(t('game.openingPayment'), false, false);

  const memo =
    item.id === 'fullHearts'
      ? t('shop.memoFullHearts')
      : t('shop.memoUnlimitedHearts');

  const payRes = await piAuth.createPayment(
    {
      amount: item.pricePi,
      memo,
      metadata: {
        type: 'hearts',
        itemId: item.id,
        ...(item.heartsCount ? { heartsCount: item.heartsCount } : {}),
        ...(item.durationMs ? { durationMs: item.durationMs } : {}),
      },
    },
    {
      onReadyForServerApproval: () => {
        if (setBusyState) setBusyState(true, item.id, t('game.confirm'));
        if (showStatus) showStatus(t('game.approvedConfirm'), false, false);
      },
      onReadyForServerCompletion: () => {
        if (setBusyState) setBusyState(true, item.id, t('game.finishing'));
        if (showStatus) showStatus(t('game.completingPayment'), false, false);
      },
    }
  );

  if (!payRes || !payRes.ok) {
    if (setBusyState) setBusyState(false);
    const errMsg =
      (payRes && payRes.message) ||
      (payRes && payRes.cancelled ? t('piErrors.paymentCancelled') : t('piErrors.paymentFailed'));
    if (showStatus) showStatus(errMsg, !payRes?.cancelled, false);
    return { ok: false, cancelled: Boolean(payRes?.cancelled) };
  }

  // Grant ONLY after server completion succeeds, and NEVER twice for the same paymentId.
  if (payRes.paymentId && piAuth.hasGrantedPayment(payRes.paymentId)) {
    if (setBusyState) setBusyState(false);
    if (showStatus) showStatus(t('shop.alreadyGranted'), false, true);
    return { ok: true, alreadyGranted: true };
  }

  if (item.id === 'fullHearts') {
    progressStore.refillLivesFull();
  } else if (item.id === 'unlimitedHearts1h') {
    progressStore.grantUnlimitedLives(item.durationMs);
  }
  if (payRes.paymentId) {
    piAuth.markPaymentGranted(payRes.paymentId);
  }

  if (setBusyState) setBusyState(false);
  soundManager.playBonusTick(6);
  const okMsg =
    item.id === 'fullHearts'
      ? t('shop.fullHeartsAdded')
      : t('shop.unlimitedHeartsAdded');
  if (showStatus) showStatus(okMsg, false, true);
  return { ok: true, paymentId: payRes.paymentId };
}

/**
 * Handcrafted helper to draw a purple/gold or dimmed charcoal Pi purchase button.
 */
function drawShopButtonBg(g, btnW, btnH, enabledStyle) {
  g.clear();
  if (enabledStyle) {
    g.fillStyle(0x3a1859, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 4, btnW, btnH, 14);
    g.fillGradientStyle(0x7d3fb5, 0x7d3fb5, 0x4d1e7a, 0x4d1e7a, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
    g.fillStyle(0xffffff, 0.2);
    g.fillRoundedRect(-btnW / 2 + 10, -btnH / 2 + 4, btnW - 20, 12, 6);
    g.lineStyle(2, 0xf2c94c, 0.94);
    g.strokeRoundedRect(-btnW / 2 + 1, -btnH / 2 + 1, btnW - 2, btnH - 2, 13);
  } else {
    g.fillStyle(0x2e2a26, 0.85);
    g.fillRoundedRect(-btnW / 2, -btnH / 2 + 3, btnW, btnH, 14);
    g.fillGradientStyle(0x6e6963, 0x6e6963, 0x4c4844, 0x4c4844, 1);
    g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
    g.fillStyle(0xffffff, 0.1);
    g.fillRoundedRect(-btnW / 2 + 10, -btnH / 2 + 4, btnW - 20, 10, 5);
    g.lineStyle(2, 0x8f8982, 0.7);
    g.strokeRoundedRect(-btnW / 2 + 1, -btnH / 2 + 1, btnW - 2, btnH - 2, 13);
  }
}

/**
 * Handcrafted carved-oak Pi Shop modal selling hearts and booster packs of 3.
 * Uses the shared shopConfig catalog and the existing Pi payment flow
 * (approve -> complete -> incomplete recovery), granting items ONLY after
 * server completion succeeds and never twice per paymentId.
 */
export function openShopModal(scene, options = {}) {
  const onClose = typeof options.onClose === 'function' ? options.onClose : null;
  const onInventoryChanged = typeof options.onInventoryChanged === 'function' ? options.onInventoryChanged : null;
  const activeKey = '__shopModal';

  if (scene[activeKey] && scene[activeKey].active) {
    return scene[activeKey];
  }

  const rtl = isRtl();
  const container = scene.add.container(0, 0).setDepth(70);
  scene[activeKey] = container;

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0b1610, 0.74)
    .setInteractive();
  container.add(scrim);

  const cw = 620;
  const ch = 960;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
  container.add(card);

  const applyLayout = () => {
    if (!container.scene) return;
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 24) / cw, (VIEWPORT.height - 28) / ch);
    card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    card.setData('targetScale', fit);
    card.setScale(fit);
  };
  applyLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyLayout);

  // Drop shadow & carved oak outer frame
  const frame = scene.add.graphics();
  frame.fillStyle(0x0d0703, 0.58);
  frame.fillRoundedRect(-cw / 2 + 6, -ch / 2 + 14, cw, ch, 32);
  frame.fillStyle(0x4a260c, 1);
  frame.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
  frame.fillStyle(0x9a6131, 1);
  frame.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
  frame.lineStyle(4, 0xffdfad, 0.72);
  frame.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
  card.add(frame);

  // Warm parchment interior
  const pad = 18;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf3e3, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  // Header icon + title
  if (scene.textures.exists(ASSET_KEYS.iconShop)) {
    const shopIcon = scene.add.image(rtl ? 128 : -128, -ch / 2 + 56, ASSET_KEYS.iconShop).setDisplaySize(50, 50);
    card.add(shopIcon);
  }

  const titleTxt = scene.add
    .text(0, -ch / 2 + 52, t('shop.title'), {
      fontFamily: FONTS.display,
      fontSize: '38px',
      fontStyle: '700',
      color: '#4e280c',
    })
    .setOrigin(0.5);
  fitText(titleTxt, 210, 24);
  card.add(titleTxt);

  const subTxt = scene.add
    .text(0, -ch / 2 + 88, t('shop.subtitle'), {
      fontFamily: FONTS.ui,
      fontSize: '16.5px',
      fontStyle: '800',
      color: '#8a5c31',
    })
    .setOrigin(0.5);
  fitText(subTxt, cw - 140, 12);
  card.add(subTxt);

  let paymentBusy = false;
  let activeBusyId = null;
  let activeBusyLabel = null;
  let unsubPi = null;
  const itemWidgets = [];
  const heartWidgets = [];

  const statusText = scene.add
    .text(0, ch / 2 - 52, '', {
      fontFamily: FONTS.ui,
      fontSize: '16px',
      fontStyle: '800',
      color: '#5e3814',
      align: 'center',
      wordWrap: { width: cw - 72 },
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

  const closeModal = () => {
    if (paymentBusy || !container.scene) return;
    scene[activeKey] = null;
    if (unsubPi) {
      unsubPi();
      unsubPi = null;
    }
    scene.tweens.add({
      targets: card,
      scale: 0.84 * (card.getData('targetScale') || 1),
      alpha: 0,
      duration: 150,
      ease: 'Back.easeIn',
      onComplete: () => {
        container.destroy(true);
        if (onClose) onClose();
      },
    });
  };

  // Close (X) button
  const closeBtn = scene.add.container(cw / 2 - 44, -ch / 2 + 44);
  const cbg = scene.add.graphics();
  cbg.fillStyle(0x4a260c, 1);
  cbg.fillCircle(0, 0, 20);
  cbg.fillStyle(0xc57f3d, 1);
  cbg.fillCircle(0, 0, 17);
  cbg.lineStyle(3, 0xfff8e7, 1);
  cbg.lineBetween(-6, -6, 6, 6);
  cbg.lineBetween(-6, 6, 6, -6);
  closeBtn.add(cbg);
  const cHit = scene.add.circle(0, 0, 26, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  cHit.on('pointerdown', () => {
    if (paymentBusy) return;
    scene.tweens.add({ targets: closeBtn, scale: 0.9, duration: 60, yoyo: true });
  });
  cHit.on('pointerup', () => {
    if (paymentBusy) return;
    soundManager.playSelect();
    closeModal();
  });
  closeBtn.add(cHit);
  card.add(closeBtn);

  const refreshHeartsUi = () => {
    if (!container.scene || !container.active) return;
    const lives = progressStore.getLivesState();
    heartWidgets.forEach((w) => {
      const isFullHearts = w.item.id === 'fullHearts';
      const isDisabledFull = isFullHearts && lives.isFull;
      const canBuy = PAYMENTS_ENABLED && !isDisabledFull;
      const isBusyThis = paymentBusy && activeBusyId === w.item.id;

      if (isFullHearts) {
        w.subText.setText(
          lives.isUnlimited
            ? t('lives.unlimitedShort', { time: lives.unlimitedLabel })
            : lives.isFull
              ? t('lives.maxHearts')
              : t('shop.heartsCountStatus', { n: lives.count, max: lives.max })
        );
        w.subText.setColor(lives.isFull ? '#1b7a3c' : '#7a4b22');
      } else {
        w.subText.setText(
          lives.isUnlimited
            ? t('lives.unlimitedShort', { time: lives.unlimitedLabel })
            : t('shop.unlimitedHeartsSub')
        );
        w.subText.setColor(lives.isUnlimited ? '#b86c00' : '#7a4b22');
      }
      fitText(w.subText, w.tileW - 22, 10);

      drawShopButtonBg(w.bb, w.btnW, w.btnH, canBuy);
      if (w.piCoin) w.piCoin.setVisible(canBuy);
      if (w.piGlyph) w.piGlyph.setVisible(canBuy);

      if (isBusyThis && activeBusyLabel) {
        w.btnLabel.setText(activeBusyLabel).setX(canBuy ? (rtl ? -10 : 10) : 0).setColor('#ffffff');
      } else if (isDisabledFull) {
        w.btnLabel.setText(t('common.full')).setX(0).setColor('#e8e2da');
      } else if (!PAYMENTS_ENABLED) {
        w.btnLabel.setText('SOON').setX(0).setColor('#dfd8cf');
      } else {
        w.btnLabel
          .setText(t('shop.pricePi', { price: w.item.pricePi }))
          .setX(rtl ? -10 : 10)
          .setColor('#ffffff');
      }
      fitText(w.btnLabel, canBuy ? w.btnW - 44 : w.btnW - 24, 11);

      w.buyBtn.setAlpha(
        paymentBusy && !isBusyThis ? 0.55 : isBusyThis ? 0.9 : !canBuy ? 0.72 : 1
      );
      if (w.hit) {
        if (canBuy && !paymentBusy) {
          w.hit.setInteractive({ useHandCursor: true });
        } else {
          w.hit.disableInteractive();
        }
      }
    });
  };

  const refreshCounts = () => {
    itemWidgets.forEach((w) => {
      if (!w.ownedText || !w.ownedText.active) return;
      const owned = progressStore.getBoosterCount(w.item.boosterKey);
      w.ownedText.setText(t('shop.owned', { n: owned }));
      fitText(w.ownedText, w.tileW - 24, 10);
    });
    refreshHeartsUi();
  };

  const setBusy = (busy, activeItemId = null, buttonLabelOverride = null) => {
    paymentBusy = busy;
    activeBusyId = busy ? activeItemId : null;
    activeBusyLabel = busy ? buttonLabelOverride : null;
    closeBtn.setAlpha(busy ? 0.45 : 1);
    refreshHeartsUi();
    if (!PAYMENTS_ENABLED) return;
    itemWidgets.forEach((w) => {
      const isThis = activeItemId && w.item.id === activeItemId;
      w.buyBtn.setAlpha(busy && !isThis ? 0.55 : isThis ? 0.9 : 1);
      if (isThis && buttonLabelOverride) {
        w.btnLabel.setText(buttonLabelOverride);
      } else {
        w.btnLabel.setText(t('shop.pricePi', { price: w.item.pricePi }));
      }
      fitText(w.btnLabel, w.btnW - 44, 12);
    });
  };

  const handleBuyItem = async (widget) => {
    if (!PAYMENTS_ENABLED || paymentBusy) return;
    const { item } = widget;
    const boosterName = getBoosterLabel(item.boosterKey);

    soundManager.unlock();
    soundManager.playSelect();

    setBusy(true, item.id, t('game.connecting'));
    showStatus(t('game.checkingSignIn'), false, false);

    if (!piAuth.isSessionAuthenticated()) {
      const authRes = await piAuth.authenticate();
      if (!authRes || !authRes.ok) {
        setBusy(false);
        showStatus(
          (authRes && authRes.message) || t('piErrors.signInFailed', { detail: t('piErrors.generic') }),
          true,
          false
        );
        return;
      }
    }

    setBusy(true, item.id, t('game.processing'));
    showStatus(t('game.openingPayment'), false, false);

    const payRes = await piAuth.createPayment(
      {
        amount: item.pricePi,
        memo: t('shop.memoPack', { n: item.packSize, name: boosterName }),
        metadata: {
          type: 'shop_pack',
          itemId: item.id,
          boosterKey: item.boosterKey,
          packSize: item.packSize,
        },
      },
      {
        onReadyForServerApproval: () => {
          setBusy(true, item.id, t('game.confirm'));
          showStatus(t('game.approvedConfirm'), false, false);
        },
        onReadyForServerCompletion: () => {
          setBusy(true, item.id, t('game.finishing'));
          showStatus(t('game.completingPayment'), false, false);
        },
      }
    );

    if (!payRes || !payRes.ok) {
      setBusy(false);
      const errMsg =
        (payRes && payRes.message) ||
        (payRes && payRes.cancelled ? t('piErrors.paymentCancelled') : t('piErrors.paymentFailed'));
      showStatus(errMsg, !payRes?.cancelled, false);
      return;
    }

    // Grant items ONLY after completion succeeds, and NEVER twice for the same paymentId.
    if (payRes.paymentId && piAuth.hasGrantedPayment(payRes.paymentId)) {
      setBusy(false);
      showStatus(t('shop.alreadyGranted'), false, true);
      refreshCounts();
      return;
    }

    progressStore.addBooster(item.boosterKey, item.packSize);
    if (payRes.paymentId) {
      piAuth.markPaymentGranted(payRes.paymentId);
    }

    setBusy(false);
    refreshCounts();
    if (onInventoryChanged) onInventoryChanged();

    soundManager.playBonusTick(6);
    showStatus(t('shop.buyAdded', { n: item.packSize, name: boosterName }), false, true);

    scene.tweens.add({
      targets: widget.icon,
      scale: { from: widget.baseIconScale * 1.32, to: widget.baseIconScale },
      duration: 280,
      ease: 'Back.easeOut',
    });
    const sparkle = scene.add
      .image(widget.tile.x, widget.tile.y - 26, ASSET_KEYS.sparkle)
      .setDisplaySize(54, 54)
      .setTint(0xffe67a)
      .setBlendMode('ADD');
    card.add(sparkle);
    scene.tweens.add({
      targets: sparkle,
      scale: 1.5,
      alpha: 0,
      angle: 90,
      duration: 420,
      onComplete: () => sparkle.destroy(),
    });
  };

  const handleBuyHeart = async (widget) => {
    if (!PAYMENTS_ENABLED || paymentBusy) return;
    const res = await purchaseHeartProduct(widget.item, {
      setBusyState: setBusy,
      showStatus,
    });
    if (res && res.ok) {
      refreshHeartsUi();
      if (onInventoryChanged) onInventoryChanged();
      scene.tweens.add({
        targets: widget.icon,
        scale: { from: widget.baseIconScale * 1.32, to: widget.baseIconScale },
        duration: 280,
        ease: 'Back.easeOut',
      });
    }
  };

  // Top row: 2 Heart items (Full hearts (5) & Unlimited hearts for 1 hour)
  const tileW = 266;
  const colGap = 18;
  const hTileH = 156;
  const heartsY = -ch / 2 + 196;

  HEART_SHOP_ITEMS.forEach((item, idx) => {
    const tx = (idx === 0 ? -1 : 1) * (tileW / 2 + colGap / 2);
    const tile = scene.add.container(tx, heartsY);
    const isUnlimitedItem = item.id === 'unlimitedHearts1h';

    const bg = scene.add.graphics();
    bg.fillStyle(0x4a260c, 0.24);
    bg.fillRoundedRect(-tileW / 2, -hTileH / 2 + 4, tileW, hTileH, 18);
    bg.fillStyle(isUnlimitedItem ? 0xfff1dc : 0xffeef0, 1);
    bg.fillRoundedRect(-tileW / 2, -hTileH / 2, tileW, hTileH, 18);
    bg.lineStyle(2.5, isUnlimitedItem ? 0xd99e3f : 0xc95f6a, 0.96);
    bg.strokeRoundedRect(-tileW / 2 + 1, -hTileH / 2 + 1, tileW - 2, hTileH - 2, 17);
    tile.add(bg);

    // Tag pill
    const tagW = 86;
    const tagH = 22;
    const tagX = rtl ? tileW / 2 - tagW / 2 - 12 : -tileW / 2 + tagW / 2 + 12;
    const tagY = -hTileH / 2 + 18;
    const tagBg = scene.add.graphics();
    tagBg.fillStyle(isUnlimitedItem ? 0xc27808 : 0xb3263d, 1);
    tagBg.fillRoundedRect(tagX - tagW / 2, tagY - tagH / 2, tagW, tagH, 10);
    tile.add(tagBg);

    const tagTxt = scene.add
      .text(tagX, tagY, t('shop.heartsTag'), {
        fontFamily: FONTS.ui,
        fontSize: '11.5px',
        fontStyle: '800',
        color: '#fff9ea',
      })
      .setOrigin(0.5);
    fitText(tagTxt, tagW - 10, 9);
    tile.add(tagTxt);

    // Heart icon + badge (5 or ∞)
    const icon = scene.add.image(rtl ? 84 : -84, -14, ASSET_KEYS.heart).setDisplaySize(54, 54);
    const baseIconScale = icon.scaleX;
    if (isUnlimitedItem) icon.setTint(0xffd24c);
    tile.add(icon);

    const badgeTxt = scene.add
      .text(rtl ? 84 : -84, -15, isUnlimitedItem ? '∞' : '5', {
        fontFamily: FONTS.ui,
        fontSize: isUnlimitedItem ? '26px' : '22px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: isUnlimitedItem ? '#5e3400' : '#4a0612',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    tile.add(badgeTxt);

    // Title & status/timer line
    const nameX = rtl ? -24 : 24;
    const nameTxt = scene.add
      .text(
        nameX,
        -24,
        isUnlimitedItem ? t('shop.unlimitedHeartsTitle') : t('shop.fullHeartsTitle'),
        {
          fontFamily: FONTS.ui,
          fontSize: '17px',
          fontStyle: '800',
          color: '#3f220a',
        }
      )
      .setOrigin(0.5);
    fitText(nameTxt, tileW - 108, 11);
    tile.add(nameTxt);

    const subText = scene.add
      .text(
        nameX,
        2,
        isUnlimitedItem ? t('shop.unlimitedHeartsSub') : t('shop.fullHeartsSub'),
        {
          fontFamily: FONTS.ui,
          fontSize: '13.5px',
          fontStyle: '800',
          color: '#7a4b22',
        }
      )
      .setOrigin(0.5);
    fitText(subText, tileW - 108, 10);
    tile.add(subText);

    // Buy button
    const btnW = tileW - 28;
    const btnH = 42;
    const buyBtn = scene.add.container(0, hTileH / 2 - 28);
    const bb = scene.add.graphics();
    buyBtn.add(bb);

    const piX = rtl ? btnW / 2 - 22 : -btnW / 2 + 22;
    const piCoin = scene.add.graphics();
    piCoin.fillStyle(0xf2c94c, 1);
    piCoin.fillCircle(piX, 0, 12);
    piCoin.lineStyle(1.5, 0x4a2500, 0.65);
    piCoin.strokeCircle(piX, 0, 12);
    buyBtn.add(piCoin);

    const piGlyph = scene.add
      .text(piX, -0.5, 'π', {
        fontFamily: 'Georgia, serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#43196a',
      })
      .setOrigin(0.5);
    buyBtn.add(piGlyph);

    const btnLabel = scene.add
      .text(0, -0.5, t('shop.pricePi', { price: item.pricePi }), {
        fontFamily: FONTS.ui,
        fontSize: '18px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#2c1045',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    buyBtn.add(btnLabel);

    const hit = scene.add.rectangle(0, 0, btnW + 6, btnH + 8, 0x000000, 0.001);
    const widget = { item, tile, icon, baseIconScale, subText, buyBtn, bb, piCoin, piGlyph, btnLabel, hit, tileW, btnW, btnH };
    heartWidgets.push(widget);

    hit.on('pointerdown', () => {
      if (paymentBusy || !PAYMENTS_ENABLED) return;
      if (item.id === 'fullHearts' && progressStore.getLivesState().isFull) return;
      scene.tweens.add({ targets: buyBtn, scale: 0.94, duration: 65 });
    });
    hit.on('pointerout', () => {
      scene.tweens.add({ targets: buyBtn, scale: 1, duration: 80 });
    });
    hit.on('pointerup', () => {
      scene.tweens.add({ targets: buyBtn, scale: 1, duration: 80 });
      handleBuyHeart(widget);
    });
    buyBtn.add(hit);
    tile.add(buyBtn);
    card.add(tile);
  });

  // Subtle divider between Hearts and Boosters
  const divY = -ch / 2 + 288;
  const divider = scene.add.graphics();
  divider.lineStyle(2, 0xd8c19a, 0.9);
  divider.lineBetween(-cw / 2 + 46, divY, cw / 2 - 46, divY);
  card.add(divider);

  // 2 x 3 grid of booster packs
  const tileH = 176;
  const rowGap = 12;
  const startY = -ch / 2 + 390;

  SHOP_ITEMS.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = (col === 0 ? -1 : 1) * (tileW / 2 + colGap / 2);
    const ty = startY + row * (tileH + rowGap);

    const tile = scene.add.container(tx, ty);
    const isStart = item.category === 'start';

    const bg = scene.add.graphics();
    bg.fillStyle(0x4a260c, 0.24);
    bg.fillRoundedRect(-tileW / 2, -tileH / 2 + 4, tileW, tileH, 18);
    bg.fillStyle(isStart ? 0xfff4df : 0xf4e8d2, 1);
    bg.fillRoundedRect(-tileW / 2, -tileH / 2, tileW, tileH, 18);
    bg.lineStyle(2.5, isStart ? 0xd99e3f : 0xc9a876, 0.96);
    bg.strokeRoundedRect(-tileW / 2 + 1, -tileH / 2 + 1, tileW - 2, tileH - 2, 17);
    tile.add(bg);

    // Category tag (top-start corner)
    const tagBg = scene.add.graphics();
    const tagCol = isStart ? 0x5c2d8a : 0x1e7a46;
    const tagW = 86;
    const tagH = 22;
    const tagX = rtl ? tileW / 2 - tagW / 2 - 12 : -tileW / 2 + tagW / 2 + 12;
    const tagY = -tileH / 2 + 18;
    tagBg.fillStyle(tagCol, 1);
    tagBg.fillRoundedRect(tagX - tagW / 2, tagY - tagH / 2, tagW, tagH, 10);
    tile.add(tagBg);

    const tagTxt = scene.add
      .text(tagX, tagY, isStart ? t('shop.startTag') : t('shop.inLevelTag'), {
        fontFamily: FONTS.ui,
        fontSize: '11.5px',
        fontStyle: '800',
        color: '#fff9ea',
      })
      .setOrigin(0.5);
    fitText(tagTxt, tagW - 10, 9);
    tile.add(tagTxt);

    // Pack x3 badge (top-end corner)
    const packX = rtl ? -tileW / 2 + 30 : tileW / 2 - 30;
    const packBg = scene.add.graphics();
    packBg.fillStyle(0xd68c14, 1);
    packBg.fillRoundedRect(packX - 22, tagY - 11, 44, 22, 10);
    packBg.lineStyle(1.5, 0xfff3c4, 0.9);
    packBg.strokeRoundedRect(packX - 22, tagY - 11, 44, 22, 10);
    tile.add(packBg);

    const packTxt = scene.add
      .text(packX, tagY, t('shop.packLabel', { n: item.packSize }), {
        fontFamily: FONTS.ui,
        fontSize: '13.5px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#592e04',
        strokeThickness: 2.5,
      })
      .setOrigin(0.5);
    tile.add(packTxt);

    // Crisp booster icon
    const iconKey = scene.textures.exists(item.iconKey) ? item.iconKey : ASSET_KEYS.star;
    const icon = scene.add.image(0, -30, iconKey).setDisplaySize(58, 58);
    const baseIconScale = icon.scaleX;
    tile.add(icon);

    // Booster name
    const nameTxt = scene.add
      .text(0, 12, getBoosterLabel(item.boosterKey), {
        fontFamily: FONTS.ui,
        fontSize: '19px',
        fontStyle: '800',
        color: '#3f220a',
      })
      .setOrigin(0.5);
    fitText(nameTxt, tileW - 22, 12);
    tile.add(nameTxt);

    // Owned count readout
    const ownedText = scene.add
      .text(0, 32, t('shop.owned', { n: progressStore.getBoosterCount(item.boosterKey) }), {
        fontFamily: FONTS.ui,
        fontSize: '13px',
        fontStyle: '700',
        color: '#7a4b22',
      })
      .setOrigin(0.5);
    fitText(ownedText, tileW - 24, 10);
    tile.add(ownedText);

    // Purple & gold Pi Buy button (dimmed & disabled with "SOON" while PAYMENTS_ENABLED is false)
    const btnW = tileW - 28;
    const btnH = 42;
    const buyBtn = scene.add.container(0, tileH / 2 - 28);

    const bb = scene.add.graphics();
    drawShopButtonBg(bb, btnW, btnH, PAYMENTS_ENABLED);
    buyBtn.add(bb);

    if (PAYMENTS_ENABLED) {
      const piX = rtl ? btnW / 2 - 22 : -btnW / 2 + 22;
      const piCoin = scene.add.graphics();
      piCoin.fillStyle(0xf2c94c, 1);
      piCoin.fillCircle(piX, 0, 12);
      piCoin.lineStyle(1.5, 0x4a2500, 0.65);
      piCoin.strokeCircle(piX, 0, 12);
      buyBtn.add(piCoin);

      const piGlyph = scene.add
        .text(piX, -0.5, 'π', {
          fontFamily: 'Georgia, serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#43196a',
        })
        .setOrigin(0.5);
      buyBtn.add(piGlyph);
    }

    const btnLabel = scene.add
      .text(
        PAYMENTS_ENABLED ? (rtl ? -10 : 10) : 0,
        -0.5,
        PAYMENTS_ENABLED ? t('shop.pricePi', { price: item.pricePi }) : 'SOON',
        {
          fontFamily: FONTS.ui,
          fontSize: '18px',
          fontStyle: '800',
          color: PAYMENTS_ENABLED ? '#ffffff' : '#dfd8cf',
          stroke: PAYMENTS_ENABLED ? '#2c1045' : '#2c2926',
          strokeThickness: 3,
        }
      )
      .setOrigin(0.5);
    fitText(btnLabel, PAYMENTS_ENABLED ? btnW - 44 : btnW - 24, 12);
    buyBtn.add(btnLabel);

    if (!PAYMENTS_ENABLED) {
      buyBtn.setAlpha(0.72);
    }

    const widget = { item, tile, icon, baseIconScale, ownedText, buyBtn, btnLabel, tileW, btnW };
    itemWidgets.push(widget);

    if (PAYMENTS_ENABLED) {
      const hit = scene.add.rectangle(0, 0, btnW + 6, btnH + 8, 0x000000, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        if (paymentBusy) return;
        scene.tweens.add({ targets: buyBtn, scale: 0.94, duration: 65 });
      });
      hit.on('pointerout', () => {
        scene.tweens.add({ targets: buyBtn, scale: 1, duration: 80 });
      });
      hit.on('pointerup', () => {
        scene.tweens.add({ targets: buyBtn, scale: 1, duration: 80 });
        handleBuyItem(widget);
      });
      buyBtn.add(hit);
    }
    tile.add(buyBtn);
    card.add(tile);
  });

  refreshHeartsUi();
  const timerId = window.setInterval(refreshHeartsUi, 1000);

  // Live refresh if an incomplete payment finishes recovery while the shop is open
  unsubPi = piAuth.subscribe(() => {
    if (!container.scene || !container.active) return;
    refreshCounts();
    if (onInventoryChanged) onInventoryChanged();
  });

  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    window.clearInterval(timerId);
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyLayout);
    if (unsubPi) {
      unsubPi();
      unsubPi = null;
    }
    if (scene[activeKey] === container) {
      scene[activeKey] = null;
    }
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
  scrim.setAlpha(0);
  scene.tweens.add({ targets: scrim, alpha: 1, duration: 150 });

  return container;
}
