import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, VIEWPORT } from '../config/gameConfig.js';
import { soundManager } from '../assets/SoundManager.js';
import { fitText, getBoosterLabel, t } from '../i18n/index.js';

const BOOSTER_DISPLAY = {
  hammer: { key: ASSET_KEYS.boosterHammer },
  shuffle: { key: ASSET_KEYS.boosterShuffle },
  freeSwap: { key: ASSET_KEYS.boosterSwap },
};

const CONFETTI_COLORS = [0xff4b6e, 0xffcf33, 0x3ad3ff, 0x45e874, 0xc36eff, 0xff8c2b, 0xffffff];

/**
 * Bakes crisp cached textures derived from public/chest.png for all 3 map chest states
 * (locked greyscale, opened muted) plus a ground shadow, emerald checkmark badge, and light rays.
 */
export function ensureMapChestTextures(scene) {
  const hasBase = scene.textures.exists(ASSET_KEYS.mapChest);

  if (hasBase && !scene.textures.exists('map_chest_locked')) {
    const srcImg = scene.textures.get(ASSET_KEYS.mapChest).getSourceImage();
    const w = srcImg.width || 348;
    const h = srcImg.height || 306;
    const tex = scene.textures.createCanvas('map_chest_locked', w, h);
    const ctx = tex.getContext();
    ctx.drawImage(srcImg, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
      // Cool desaturated slate-grey tone so locked chests are unmistakably greyed out
      const g = Math.round(lum * 0.78 + 18);
      d[i] = Math.max(0, Math.min(255, g - 8));
      d[i + 1] = Math.max(0, Math.min(255, g - 3));
      d[i + 2] = Math.max(0, Math.min(255, g + 8));
    }
    ctx.putImageData(imgData, 0, 0);
    tex.refresh();
  }

  if (hasBase && !scene.textures.exists('map_chest_opened')) {
    const srcImg = scene.textures.get(ASSET_KEYS.mapChest).getSourceImage();
    const w = srcImg.width || 348;
    const h = srcImg.height || 306;
    const tex = scene.textures.createCanvas('map_chest_opened', w, h);
    const ctx = tex.getContext();
    ctx.drawImage(srcImg, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
      // Softly muted warm tint to distinguish claimed/opened chests from ready ones
      d[i] = Math.round(d[i] * 0.42 + lum * 0.58 * 0.92);
      d[i + 1] = Math.round(d[i + 1] * 0.42 + lum * 0.58 * 0.88);
      d[i + 2] = Math.round(d[i + 2] * 0.42 + lum * 0.58 * 0.82);
      d[i + 3] = Math.round(d[i + 3] * 0.86);
    }
    ctx.putImageData(imgData, 0, 0);
    tex.refresh();
  }

  if (!scene.textures.exists('map_chest_shadow')) {
    const tex = scene.textures.createCanvas('map_chest_shadow', 96, 32);
    const ctx = tex.getContext();
    ctx.fillStyle = 'rgba(38, 66, 22, 0.36)';
    ctx.beginPath();
    ctx.ellipse(48, 16, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    tex.refresh();
  }

  if (!scene.textures.exists('map_chest_check')) {
    const tex = scene.textures.createCanvas('map_chest_check', 36, 36);
    const ctx = tex.getContext();
    ctx.fillStyle = '#0c4723';
    ctx.beginPath();
    ctx.arc(18, 18, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2ecc66';
    ctx.beginPath();
    ctx.arc(18, 18, 13.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(11, 18.5);
    ctx.lineTo(16, 23.5);
    ctx.lineTo(25, 13);
    ctx.stroke();
    tex.refresh();
  }

  if (!scene.textures.exists('map_chest_rays')) {
    const size = 420;
    const cx = size / 2;
    const cy = size / 2;
    const tex = scene.textures.createCanvas('map_chest_rays', size, size);
    const ctx = tex.getContext();
    const rayCount = 12;
    for (let i = 0; i < rayCount; i += 1) {
      const a0 = (i / rayCount) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / (rayCount * 2.15);
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, cx - 6);
      grad.addColorStop(0, 'rgba(255, 248, 184, 0.92)');
      grad.addColorStop(0.45, 'rgba(255, 218, 88, 0.46)');
      grad.addColorStop(1, 'rgba(255, 218, 88, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, cx - 6, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    tex.refresh();
  }
}

/**
 * Celebratory chapter chest opening sequence:
 * 1. Hero chest shakes vigorously while golden glow builds.
 * 2. Light burst + rotating starburst rays + expanding shockwave ring + confetti explosion!
 * 3. Warm carved-oak reward card displays boosters and +1 Heart earned.
 */
export function openChestRewardModal(scene, claimResult, options = {}) {
  const onOpened = typeof options.onOpened === 'function' ? options.onOpened : null;
  const onClosed = typeof options.onClosed === 'function' ? options.onClosed : null;
  const activeKey = '__chestRewardModal';

  if (scene[activeKey] && scene[activeKey].active) {
    return scene[activeKey];
  }

  const levelId = claimResult.levelId || 10;
  const chapterNum = Math.floor((levelId - 1) / 10) + 1;
  const rewards = claimResult.rewards || {};
  const heartAdded = Number(claimResult.heartAdded) || 0;

  const container = scene.add.container(0, 0).setDepth(80);
  scene[activeKey] = container;

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0c140e, 0.72)
    .setInteractive()
    .setAlpha(0);
  container.add(scrim);
  scene.tweens.add({ targets: scrim, alpha: 1, duration: 200 });

  const stage = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
  container.add(stage);

  const fxLayer = scene.add.container(0, -110);
  stage.add(fxLayer);

  const chestW = 196;
  const chestH = Math.round((chestW * 306) / 348);

  const rayImg = scene.add
    .image(0, -110, 'map_chest_rays')
    .setDisplaySize(460, 460)
    .setBlendMode('ADD')
    .setAlpha(0);
  const rayBaseScale = rayImg.scaleX;
  rayImg.setScale(rayBaseScale * 0.25);
  stage.add(rayImg);

  const glowImg = scene.add
    .image(0, -110, ASSET_KEYS.glow)
    .setDisplaySize(290, 290)
    .setTint(0xffe670)
    .setBlendMode('ADD')
    .setAlpha(0);
  const glowBaseScale = glowImg.scaleX;
  glowImg.setScale(glowBaseScale * 0.5);
  stage.add(glowImg);

  const heroChest = scene.add
    .image(0, -110, ASSET_KEYS.mapChest)
    .setDisplaySize(chestW, chestH);
  const heroBaseScaleX = heroChest.scaleX;
  const heroBaseScaleY = heroChest.scaleY;
  heroChest.setScale(heroBaseScaleX * 0.2, heroBaseScaleY * 0.2);
  stage.add(heroChest);

  // Reward card (built hidden, popped in after burst)
  const giftItems = [];
  ['hammer', 'shuffle', 'freeSwap'].forEach((bKey) => {
    const qty = Math.max(0, Number(rewards[bKey]) || 0);
    if (qty > 0) {
      giftItems.push({
        iconKey: BOOSTER_DISPLAY[bKey].key,
        name: getBoosterLabel(bKey),
        qtyLabel: `+${qty}`,
        subLabel: qty > 1 ? t('map.manyBoosters', { n: qty }) : t('map.oneBooster'),
      });
    }
  });
  giftItems.push({
    iconKey: ASSET_KEYS.heart,
    name: heartAdded > 0 ? t('lives.heart') : t('lives.heartFull'),
    qtyLabel: '+1',
    subLabel: heartAdded > 0 ? t('lives.refilled') : t('lives.maxHearts'),
  });

  const cols = Math.min(giftItems.length, 2);
  const rows = Math.ceil(giftItems.length / cols);
  const tileW = 204;
  const tileH = 112;
  const gapX = 16;
  const gapY = 14;
  const cw = Math.max(478, cols * tileW + (cols - 1) * gapX + 74);
  const ch = 264 + rows * tileH + Math.max(0, rows - 1) * gapY;
  const cardCenterY = 116;

  const card = scene.add.container(0, cardCenterY).setAlpha(0).setScale(0.5);
  stage.add(card);

  const frame = scene.add.graphics();
  frame.fillStyle(0x140a03, 0.56);
  frame.fillRoundedRect(-cw / 2 + 5, -ch / 2 + 12, cw, ch, 30);
  frame.fillStyle(0x4b2810, 1);
  frame.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
  frame.fillStyle(0x9a6131, 1);
  frame.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
  frame.lineStyle(4, 0xffdfad, 0.72);
  frame.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
  card.add(frame);

  const pad = 16;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf1dc, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  const chestTitle = scene.add
    .text(0, -ch / 2 + 54, t('map.chapterChest', { n: chapterNum }), {
      fontFamily: FONTS.display,
      fontSize: '36px',
      fontStyle: '700',
      color: '#246b37',
    })
    .setOrigin(0.5);
  fitText(chestTitle, cw - 68, 22);
  card.add(chestTitle);

  const chestSub = scene.add
    .text(0, -ch / 2 + 94, t('map.chestSubtitle', { n: levelId }), {
      fontFamily: FONTS.ui,
      fontSize: '16px',
      fontStyle: '800',
      color: '#7a4b21',
    })
    .setOrigin(0.5);
  fitText(chestSub, cw - 68, 12);
  card.add(chestSub);

  const gridTopY = -ch / 2 + 128 + tileH / 2;
  giftItems.forEach((item, idx) => {
    const r = Math.floor(idx / cols);
    const itemsInRow = r === rows - 1 ? giftItems.length - r * cols : cols;
    const c = idx % cols;
    const tx = (c - (itemsInRow - 1) / 2) * (tileW + gapX);
    const ty = gridTopY + r * (tileH + gapY);

    const tile = scene.add.graphics();
    tile.fillStyle(0xebd6b0, 1);
    tile.fillRoundedRect(tx - tileW / 2, ty - tileH / 2, tileW, tileH, 16);
    tile.lineStyle(2.5, 0xcfa66a, 0.95);
    tile.strokeRoundedRect(tx - tileW / 2, ty - tileH / 2, tileW, tileH, 16);
    card.add(tile);

    const ic = scene.add.image(tx - 54, ty, item.iconKey).setDisplaySize(60, 60);
    card.add(ic);

    card.add(
      scene.add
        .text(tx - 10, ty - 20, item.qtyLabel, {
          fontFamily: FONTS.ui,
          fontSize: '28px',
          fontStyle: '800',
          color: '#2a6f39',
        })
        .setOrigin(0, 0.5)
    );

    const nameTxt = scene.add
      .text(tx - 10, ty + 10, item.name, {
        fontFamily: FONTS.ui,
        fontSize: '17px',
        fontStyle: '800',
        color: '#43250c',
      })
      .setOrigin(0, 0.5);
    fitText(nameTxt, tileW / 2 + 12 - 14, 12);
    card.add(nameTxt);

    const subTxt = scene.add
      .text(tx - 10, ty + 32, item.subLabel, {
        fontFamily: FONTS.ui,
        fontSize: '13px',
        fontStyle: '700',
        color: '#805730',
      })
      .setOrigin(0, 0.5);
    fitText(subTxt, tileW / 2 + 12 - 14, 10);
    card.add(subTxt);
  });

  // Claim / Awesome button
  let closing = false;
  const closeModal = () => {
    if (closing || !container.scene) return;
    closing = true;
    scene[activeKey] = null;
    scene.tweens.add({
      targets: [stage, scrim],
      alpha: 0,
      duration: 170,
      ease: 'Sine.easeIn',
      onComplete: () => {
        container.destroy(true);
        if (onClosed) onClosed();
      },
    });
  };

  const bw = 250;
  const bh = 64;
  const btnY = ch / 2 - 58;
  const claimBtn = scene.add.container(0, btnY);
  const bg = scene.add.graphics();
  bg.fillStyle(0x0b4c24, 1);
  bg.fillRoundedRect(-bw / 2, -bh / 2 + 5, bw, bh, 20);
  bg.fillGradientStyle(0x2cd96b, 0x2cd96b, 0x11853f, 0x11853f, 1);
  bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
  bg.fillStyle(0xffffff, 0.25);
  bg.fillRoundedRect(-bw / 2 + 12, -bh / 2 + 6, bw - 24, 18, 9);
  bg.lineStyle(2.5, 0xfff5d1, 0.72);
  bg.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 18);
  claimBtn.add(bg);
  const awesomeTxt = scene.add
    .text(0, -1, t('common.awesome'), {
      fontFamily: FONTS.ui,
      fontSize: '26px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#0a4a22',
      strokeThickness: 5,
    })
    .setOrigin(0.5);
  fitText(awesomeTxt, bw - 34, 16);
  claimBtn.add(awesomeTxt);
  const bHit = scene.add.rectangle(0, 0, bw, bh, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  bHit.on('pointerdown', () => scene.tweens.add({ targets: claimBtn, scale: 0.94, duration: 65 }));
  bHit.on('pointerout', () => scene.tweens.add({ targets: claimBtn, scale: 1, duration: 80 }));
  bHit.on('pointerup', () => {
    soundManager.unlock();
    soundManager.playSelect();
    closeModal();
  });
  claimBtn.add(bHit);
  card.add(claimBtn);

  const flash = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0xfff6c7, 0)
    .setDepth(82);
  container.add(flash);

  const applyLayout = () => {
    if (!container.scene) return;
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    flash.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    flash.setSize(VIEWPORT.width, VIEWPORT.height);
    const totalNeededH = ch + 260;
    const fit = Math.min(1, (VIEWPORT.width - 28) / cw, (VIEWPORT.height - 44) / totalNeededH);
    stage.setPosition(VIEWPORT.centerX, VIEWPORT.centerY + Math.round(14 * fit));
    stage.setScale(fit);
  };
  applyLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyLayout);

  const spawnConfettiAndBurst = () => {
    if (!container.scene || !container.active) return;

    // Light flash
    flash.setAlpha(0.75);
    scene.tweens.add({ targets: flash, alpha: 0, duration: 380, ease: 'Sine.easeOut' });

    // Expanding shockwave ring
    const ring = scene.add.circle(0, 0, 26, 0xfff5a8, 0).setStrokeStyle(10, 0xffe46b, 0.95);
    fxLayer.add(ring);
    scene.tweens.add({
      targets: ring,
      scale: 5.4,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    // Colorful fluttering confetti pieces
    for (let i = 0; i < 42; i += 1) {
      const col = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const cwP = 8 + Math.random() * 9;
      const chP = 12 + Math.random() * 10;
      const piece = scene.add.rectangle(0, 0, cwP, chP, col);
      piece.setRotation(Math.random() * Math.PI * 2);
      fxLayer.add(piece);

      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.55;
      const dist = 120 + Math.random() * 235;
      const peakX = Math.cos(angle) * dist;
      const peakY = Math.sin(angle) * dist - 45;
      const fallY = peakY + 130 + Math.random() * 180;
      const spin = (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 340);

      scene.tweens.add({
        targets: piece,
        x: peakX,
        y: peakY,
        angle: piece.angle + spin * 0.45,
        duration: 380 + Math.random() * 160,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (!piece.scene) return;
          scene.tweens.add({
            targets: piece,
            x: peakX + (Math.random() - 0.5) * 70,
            y: fallY,
            angle: piece.angle + spin * 0.7,
            alpha: 0,
            duration: 680 + Math.random() * 380,
            ease: 'Sine.easeIn',
            onComplete: () => piece.destroy(),
          });
        },
      });
    }

    // Golden sparkle burst stars
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const r = 105 + Math.random() * 125;
      const sp = scene.add
        .image(0, 0, ASSET_KEYS.sparkle)
        .setDisplaySize(26 + Math.random() * 18, 26 + Math.random() * 18)
        .setBlendMode('ADD')
        .setTint(i % 2 === 0 ? 0xfff59e : 0xffffff);
      const spBase = sp.scaleX;
      fxLayer.add(sp);
      scene.tweens.add({
        targets: sp,
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        scale: { from: spBase * 1.15, to: spBase * 0.15 },
        alpha: { from: 1, to: 0 },
        angle: 120,
        duration: 540 + Math.random() * 200,
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }
  };

  // Phase 1: Pop chest into center + escalating shake & golden buildup
  scene.tweens.add({
    targets: heroChest,
    scaleX: heroBaseScaleX,
    scaleY: heroBaseScaleY,
    duration: 210,
    ease: 'Back.easeOut',
    onComplete: () => {
      if (!container.scene || !container.active) return;
      soundManager.playSelect();

      // Golden charge glow behind shaking chest
      scene.tweens.add({
        targets: glowImg,
        alpha: 0.85,
        scale: glowBaseScale * 1.28,
        duration: 420,
        ease: 'Sine.easeIn',
      });

      scene.tweens.add({
        targets: heroChest,
        x: { from: -9, to: 9 },
        angle: { from: -7, to: 7 },
        scaleX: heroBaseScaleX * 1.07,
        scaleY: heroBaseScaleY * 0.93,
        duration: 62,
        yoyo: true,
        repeat: 5,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (!container.scene || !container.active) return;
          heroChest.setX(0).setAngle(0);

          // Phase 2: BURST! Shake + light rays + confetti + fanfare!
          soundManager.playChestOpen();
          scene.cameras.main.shake(150, 0.005);
          if (onOpened) onOpened();

          spawnConfettiAndBurst();

          // Rotate golden rays behind chest continuously
          rayImg.setAlpha(0.95).setScale(rayBaseScale * 0.35);
          scene.tweens.add({
            targets: rayImg,
            scale: rayBaseScale * 1.12,
            duration: 360,
            ease: 'Back.easeOut',
          });
          scene.tweens.add({
            targets: rayImg,
            angle: 360,
            duration: 9000,
            repeat: -1,
            ease: 'Linear',
          });

          // Move hero chest slightly higher and pop joyfully above the reward card
          const targetChestY = -ch / 2 + 12;
          scene.tweens.add({
            targets: heroChest,
            y: targetChestY,
            scaleX: heroBaseScaleX * 0.88,
            scaleY: heroBaseScaleY * 0.88,
            duration: 340,
            ease: 'Back.easeOut',
          });
          scene.tweens.add({
            targets: [rayImg, glowImg, fxLayer],
            y: targetChestY,
            duration: 340,
            ease: 'Back.easeOut',
          });

          // Phase 3: Pop in the carved-oak reward card!
          card.setY(Math.round(targetChestY + ch / 2 + 56));
          scene.tweens.add({
            targets: card,
            alpha: 1,
            scale: 1,
            duration: 300,
            delay: 90,
            ease: 'Back.easeOut',
          });
        },
      });
    },
  });

  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyLayout);
    if (scene[activeKey] === container) {
      scene[activeKey] = null;
    }
  });

  return container;
}
