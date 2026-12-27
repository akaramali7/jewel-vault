import Phaser from 'phaser';
import {
  ASSET_KEYS,
  FONTS,
  JEWEL_TYPES,
  VIEWPORT,
} from '../config/gameConfig.js';
import {
  MAX_START_BOOSTERS,
  SHOP_ITEMS_BY_ID,
  START_BOOSTER_KEYS,
} from '../config/shopConfig.js';
import { piAuth } from '../core/PiAuth.js';
import { progressStore } from '../core/ProgressStore.js';
import { openShopModal } from './ShopModal.js';
import { fitText, getBoosterLabel, getChapterTitle, isRtl, t } from '../i18n/index.js';

export const TUTORIAL_DEFINITIONS = {
  match3: {
    key: 'match3',
    title: 'How to Play',
    text: 'Swipe two adjacent jewels to line up 3 of the same color and collect them!',
    kind: 'match3',
  },
  shape_chamfer: {
    key: 'shape_chamfer',
    title: 'Shaped Boards',
    text: 'Boards come in unique shapes—look for smart corner cascades and edge matches!',
    kind: 'shape',
  },
  line_bomb: {
    key: 'line_bomb',
    title: 'Line Bomb',
    text: 'Match 4 jewels in a line to forge an electric laser crystal that clears a whole row or column!',
    kind: 'line_bomb',
  },
  area_bomb: {
    key: 'area_bomb',
    title: 'Area Bomb',
    text: 'Match jewels in an L or T shape to forge a spiked bomb that blasts a 3×3 area!',
    kind: 'area_bomb',
  },
  color_bomb: {
    key: 'color_bomb',
    title: 'Color Bomb',
    text: 'Match 5 jewels in a line to create a rainbow sphere that zaps all jewels of one color!',
    kind: 'color_bomb',
  },
  ice: {
    key: 'ice',
    title: 'Thin Ice & 6th Color',
    text: 'Match jewels over frosted tiles to crack the ice, and watch for a 6th purple gem!',
    kind: 'ice',
  },
  chest: {
    key: 'chest',
    title: 'Treasure Chests',
    text: 'Make adjacent matches next to wooden chests to strike and break them open!',
    kind: 'chest',
  },
  crown: {
    key: 'crown',
    title: 'Golden Crowns',
    text: 'Drop unmatchable crowns all the way to the bottom edge of the board to collect them!',
    kind: 'crown',
  },
  doubleIce: {
    key: 'doubleIce',
    title: 'Double Ice',
    text: 'Thick frost tiles require two matches over the tile to clear completely!',
    kind: 'doubleIce',
  },
  lock: {
    key: 'lock',
    title: 'Iron Chains',
    text: 'Chained jewels cannot be moved—match them in place to shatter their locks!',
    kind: 'lock',
  },
  stone: {
    key: 'stone',
    title: 'Stone Walls',
    text: 'Indestructible granite blocks! Jewels fall around them—plan your cascades carefully.',
    kind: 'stone',
  },
  heavyChest: {
    key: 'heavyChest',
    title: 'Iron-Banded Chests',
    text: 'Heavy reinforced chests require 3 adjacent hits to crack open!',
    kind: 'heavyChest',
  },
  moss: {
    key: 'moss',
    title: 'Wild Moss',
    text: 'Clear moss before it spreads! Match on or next to moss tiles to stop its growth.',
    kind: 'moss',
  },
  hammer: {
    key: 'hammer',
    title: 'Hammer Booster',
    text: 'Tap the Hammer to smash any single jewel, chest, ice, or obstacle without using a move!',
    kind: 'hammer',
  },
  shuffle: {
    key: 'shuffle',
    title: 'Shuffle Booster',
    text: 'Tap Shuffle to scramble the board into new matching positions for free!',
    kind: 'shuffle',
  },
  freeSwap: {
    key: 'freeSwap',
    title: 'Free Swap Booster',
    text: 'Tap Free Swap to switch any two adjacent jewels without needing a match!',
    kind: 'freeSwap',
  },
};

export function getLevelTutorialKey(level) {
  if (!level) return null;
  const id = level.id;
  if (id === 1) return 'match3';
  if (id === 2) return 'shape_chamfer';
  if (id === 4) return 'line_bomb';
  if (id === 5) return 'area_bomb';
  if (id === 7) return 'color_bomb';
  if (id === 11) return 'ice';
  if (id === 21) return 'chest';
  if (id === 31) return 'crown';
  if (id === 41) return 'doubleIce';
  if (id === 51) return 'lock';
  if (id === 61) return 'stone';
  if (id === 71) return 'heavyChest';
  if (id === 81) return 'moss';
  return null;
}

/**
 * Builds the two-step Pre-Level popup shown before every level.
 * Step 1 (boosters): "Choose boosters (0/3)", the 3 start boosters with counts (or "+" at 0 opening Shop), Shop button, and big Next button.
 * Step 2 (goal): level number & name, goal icons, moves, big Start button, and a Back arrow to Step 1.
 * Always shows Step 1 from level 6+ (and Daily Challenges). Levels 1–5 skip Step 1 and open on Step 2 directly.
 */
export function showPreLevelModal(scene, level, onStart, onBack) {
  const rtl = isRtl();
  const container = scene.add.container(0, 0).setDepth(40);
  const selectedStart = new Set();
  const isEarlyLevel = !level.isDaily && Number(level.id) >= 1 && Number(level.id) <= 5;
  const hasBoostersStep = !isEarlyLevel;

  // Scrim
  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0a1612, 0.62)
    .setInteractive();
  container.add(scrim);

  const cw = 580;
  const ch = 480;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY - 4);
  container.add(card);

  const applyModalLayout = () => {
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 24) / cw, (VIEWPORT.height - 28) / ch);
    card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY - 4);
    card.setData('targetScale', fit);
    card.setScale(fit);
  };
  applyModalLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyModalLayout);

  // Drop shadow
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x0c1612, 0.55);
  shadow.fillRoundedRect(-cw / 2 + 6, -ch / 2 + 14, cw, ch, 32);
  card.add(shadow);

  // Carved oak outer frame
  const border = scene.add.graphics();
  border.fillStyle(0x4a260c, 1);
  border.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
  border.fillStyle(0x9a6131, 1);
  border.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
  border.lineStyle(4, 0xffdfad, 0.65);
  border.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
  card.add(border);

  // Warm parchment plate
  const pad = 18;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf3e3, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  // Close button in top corner (stays visible on both steps)
  const closeBtn = scene.add.container(rtl ? -cw / 2 + 44 : cw / 2 - 44, -ch / 2 + 44);
  const cbg = scene.add.graphics();
  cbg.fillStyle(0x4a260c, 1);
  cbg.fillCircle(0, 0, 18);
  cbg.fillStyle(0xc57f3d, 1);
  cbg.fillCircle(0, 0, 16);
  closeBtn.add(cbg);

  const xIcon = scene.add.graphics();
  xIcon.lineStyle(3, 0xfff8e7, 1);
  xIcon.lineBetween(-6, -6, 6, 6);
  xIcon.lineBetween(-6, 6, 6, -6);
  closeBtn.add(xIcon);

  const cHit = scene.add.circle(0, 0, 24, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  cHit.on('pointerdown', () => scene.tweens.add({ targets: closeBtn, scale: 0.9, duration: 60, yoyo: true }));
  cHit.on('pointerup', () => {
    scene.soundMgr.playSelect();
    container.destroy();
    if (onBack) onBack();
  });
  closeBtn.add(cHit);

  // Shared helper to launch the level with selected start boosters
  let isClosing = false;
  const finishAndStart = (picked) => {
    if (isClosing) return;
    isClosing = true;
    scene.soundMgr.playSelect();
    scene.tweens.add({
      targets: card,
      scale: 0.8,
      alpha: 0,
      duration: 180,
      ease: 'Back.easeIn',
      onComplete: () => {
        container.destroy();
        if (onStart) onStart(picked);
      },
    });
  };

  // Shared glossy green primary button builder
  const buildPrimaryGreenBtn = (y, labelStr, showPlayTri, onTap) => {
    const btnW = 310;
    const btnH = 70;
    const btn = scene.add.container(0, y);

    const bgBtn = scene.add.graphics();
    bgBtn.fillStyle(0x0a3f1d, 0.6);
    bgBtn.fillRoundedRect(-btnW / 2, -btnH / 2 + 6, btnW, btnH, 22);
    bgBtn.fillStyle(0x0c5427, 1);
    bgBtn.fillRoundedRect(-btnW / 2, -btnH / 2 + 4, btnW, btnH, 20);
    bgBtn.fillGradientStyle(0x27cf64, 0x27cf64, 0x10843d, 0x10843d, 1);
    bgBtn.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 20);
    bgBtn.fillStyle(0xffffff, 0.28);
    bgBtn.fillRoundedRect(-btnW / 2 + 14, -btnH / 2 + 6, btnW - 28, 22, 10);
    bgBtn.lineStyle(3, 0xfff2c2, 0.85);
    bgBtn.strokeRoundedRect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, btnH - 4, 18);
    btn.add(bgBtn);

    const tri = scene.add.graphics();
    tri.fillStyle(0xffffff, 1);
    tri.fillTriangle(-52, -13, -52, 13, -28, 0);
    tri.lineStyle(2, 0x0c5427, 0.85);
    tri.strokeTriangle(-52, -13, -52, 13, -28, 0);
    tri.setVisible(showPlayTri);
    btn.add(tri);

    const lbl = scene.add
      .text(showPlayTri ? 14 : 0, -1, labelStr, {
        fontFamily: FONTS.ui,
        fontSize: '34px',
        fontStyle: '800',
        color: '#ffffff',
        stroke: '#0c5427',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(lbl, showPlayTri ? btnW - 96 : btnW - 44, 18);
    btn.add(lbl);

    const hit = scene.add.rectangle(0, 0, btnW, btnH, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => scene.tweens.add({ targets: btn, scale: 0.94, duration: 60 }));
    hit.on('pointerout', () => scene.tweens.add({ targets: btn, scale: 1, duration: 80 }));
    hit.on('pointerup', onTap);
    btn.add(hit);

    return { btn, lbl, tri, btnW };
  };

  let activeStep = hasBoostersStep ? 1 : 2;

  /* -------------------------------------------------
   * STEP 1: Choose boosters (0/3), 3 start boosters, small Shop button, Next
   * ------------------------------------------------- */
  const step1 = scene.add.container(0, 0).setVisible(hasBoostersStep).setAlpha(hasBoostersStep ? 1 : 0);
  card.add(step1);

  // Step 1 title: "Choose boosters (0/3)"
  const startHeader = scene.add
    .text(0, -ch / 2 + 54, t('shop.chooseBoosters', { picked: 0, max: MAX_START_BOOSTERS }), {
      fontFamily: FONTS.display,
      fontSize: '30px',
      fontStyle: '700',
      color: '#4e280c',
    })
    .setOrigin(0.5);
  fitText(startHeader, cw - 150, 16);
  step1.add(startHeader);

  // Small "Shop" button below the title
  const shopBtnW = 128;
  const shopBtnH = 36;
  const shopBtn = scene.add.container(0, -ch / 2 + 106);
  const sBg = scene.add.graphics();
  sBg.fillStyle(0x3a1859, 1);
  sBg.fillRoundedRect(-shopBtnW / 2, -shopBtnH / 2 + 2, shopBtnW, shopBtnH, 12);
  sBg.fillGradientStyle(0x7d3fb5, 0x7d3fb5, 0x4d1e7a, 0x4d1e7a, 1);
  sBg.fillRoundedRect(-shopBtnW / 2, -shopBtnH / 2, shopBtnW, shopBtnH, 12);
  sBg.lineStyle(2, 0xf2c94c, 0.92);
  sBg.strokeRoundedRect(-shopBtnW / 2 + 1, -shopBtnH / 2 + 1, shopBtnW - 2, shopBtnH - 2, 11);
  shopBtn.add(sBg);

  const sIconX = rtl ? shopBtnW / 2 - 22 : -shopBtnW / 2 + 22;
  if (scene.textures.exists(ASSET_KEYS.iconShop)) {
    shopBtn.add(scene.add.image(sIconX, -0.5, ASSET_KEYS.iconShop).setDisplaySize(22, 22));
  }
  const shopLbl = scene.add
    .text(rtl ? -10 : 10, -0.5, t('shop.button'), {
      fontFamily: FONTS.ui,
      fontSize: '15px',
      fontStyle: '800',
      color: '#fff9ea',
      stroke: '#2c1045',
      strokeThickness: 2.5,
    })
    .setOrigin(0.5);
  fitText(shopLbl, shopBtnW - 44, 10);
  shopBtn.add(shopLbl);

  const shopHit = scene.add.rectangle(0, 0, shopBtnW + 8, shopBtnH + 10, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  shopHit.on('pointerdown', () => scene.tweens.add({ targets: shopBtn, scale: 0.92, duration: 60, yoyo: true }));
  const openShopFromPreLevel = () => {
    scene.soundMgr?.playSelect();
    openShopModal(scene, {
      onInventoryChanged: () => refreshInventoryUi(),
      onClose: () => refreshInventoryUi(),
    });
  };
  shopHit.on('pointerup', () => {
    if (activeStep !== 1) return;
    openShopFromPreLevel();
  });
  shopBtn.add(shopHit);
  step1.add(shopBtn);

  // 3 selectable Start Booster cards ONLY (Line Laser, Bomb, Color Orb) — always shown even at 0 with "+"
  const pickY = -ch / 2 + 228;
  const pickW = 160;
  const pickH = 142;
  const pickWidgets = {};

  START_BOOSTER_KEYS.forEach((bKey, idx) => {
    const spec = SHOP_ITEMS_BY_ID[bKey];
    const px = (idx - 1) * (pickW + 14);
    const slot = scene.add.container(px, pickY);

    const bg = scene.add.graphics();
    slot.add(bg);

    const iconKey = spec && scene.textures.exists(spec.iconKey) ? spec.iconKey : ASSET_KEYS.star;
    const icon = scene.add.image(0, -16, iconKey).setDisplaySize(60, 60);
    slot.add(icon);

    const label = scene.add
      .text(0, 38, getBoosterLabel(bKey), {
        fontFamily: FONTS.ui,
        fontSize: '15px',
        fontStyle: '800',
        color: '#3f220a',
      })
      .setOrigin(0.5);
    fitText(label, pickW - 18, 10);
    slot.add(label);

    // Top-right badge: owned count OR gold "+" when 0
    const badgeBg = scene.add.graphics();
    slot.add(badgeBg);
    const badgeTxt = scene.add
      .text(pickW / 2 - 20, -pickH / 2 + 20, '0', {
        fontFamily: FONTS.ui,
        fontSize: '15px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    slot.add(badgeTxt);

    // Selected check chip on top-left corner so it never covers icon or count
    const checkBg = scene.add.graphics().setVisible(false);
    checkBg.fillStyle(0x1f9e4b, 1);
    checkBg.fillCircle(-pickW / 2 + 20, -pickH / 2 + 20, 14);
    checkBg.lineStyle(2, 0xffffff, 0.95);
    checkBg.strokeCircle(-pickW / 2 + 20, -pickH / 2 + 20, 14);
    slot.add(checkBg);
    const checkTxt = scene.add
      .text(-pickW / 2 + 20, -pickH / 2 + 19, '✓', {
        fontFamily: FONTS.ui,
        fontSize: '15px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setVisible(false);
    slot.add(checkTxt);

    const hit = scene.add.rectangle(0, 0, pickW, pickH, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => scene.tweens.add({ targets: slot, scale: 0.94, duration: 60 }));
    hit.on('pointerout', () => scene.tweens.add({ targets: slot, scale: 1, duration: 80 }));
    hit.on('pointerup', () => {
      scene.tweens.add({ targets: slot, scale: 1, duration: 80 });
      if (activeStep !== 1) return;
      const owned = progressStore.getBoosterCount(bKey);
      if (owned <= 0) {
        selectedStart.delete(bKey);
        openShopFromPreLevel();
        return;
      }
      scene.soundMgr?.playSelect();
      if (selectedStart.has(bKey)) {
        selectedStart.delete(bKey);
      } else if (selectedStart.size < MAX_START_BOOSTERS) {
        selectedStart.add(bKey);
      }
      refreshInventoryUi();
    });
    slot.add(hit);

    pickWidgets[bKey] = { slot, bg, icon, badgeBg, badgeTxt, checkBg, checkTxt };
    step1.add(slot);
  });

  const hintTxt = scene.add
    .text(0, -ch / 2 + 328, t('shop.startHint'), {
      fontFamily: FONTS.ui,
      fontSize: '12.5px',
      fontStyle: '700',
      color: '#7a4b22',
      align: 'center',
      wordWrap: { width: cw - 68 },
    })
    .setOrigin(0.5);
  step1.add(hintTxt);

  // Big Green "Next" button on Step 1
  const nextBtnCtrl = buildPrimaryGreenBtn(ch / 2 - 68, t('common.next'), false, () => {
    if (activeStep !== 1) return;
    scene.soundMgr.playSelect();
    showStep(2);
  });
  step1.add(nextBtnCtrl.btn);

  /* -------------------------------------------------
   * STEP 2: Goal (level number/name, goals, moves, Back arrow, Start)
   * ------------------------------------------------- */
  const step2 = scene.add.container(0, 0).setVisible(!hasBoostersStep).setAlpha(hasBoostersStep ? 0 : 1);
  card.add(step2);

  // Back arrow button in top corner opposite Close (only when Step 1 exists)
  const backBtn = scene.add
    .container(rtl ? cw / 2 - 44 : -cw / 2 + 44, -ch / 2 + 44)
    .setVisible(hasBoostersStep);
  const bbg = scene.add.graphics();
  bbg.fillStyle(0x4a260c, 1);
  bbg.fillCircle(0, 0, 18);
  bbg.fillStyle(0xc57f3d, 1);
  bbg.fillCircle(0, 0, 16);
  backBtn.add(bbg);

  const backArrow = scene.add.graphics();
  backArrow.lineStyle(3.2, 0xfff8e7, 1);
  const dir = rtl ? 1 : -1;
  backArrow.beginPath();
  backArrow.moveTo(dir * -5, 0);
  backArrow.lineTo(dir * 6, 0);
  backArrow.moveTo(dir * 0, -6);
  backArrow.lineTo(dir * 6, 0);
  backArrow.lineTo(dir * 0, 6);
  backArrow.strokePath();
  backBtn.add(backArrow);

  const bHit = scene.add.circle(0, 0, 24, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  bHit.on('pointerdown', () => scene.tweens.add({ targets: backBtn, scale: 0.9, duration: 60, yoyo: true }));
  bHit.on('pointerup', () => {
    if (activeStep !== 2 || !hasBoostersStep) return;
    scene.soundMgr.playSelect();
    showStep(1);
  });
  backBtn.add(bHit);
  step2.add(backBtn);

  const titleStr = level.isDaily ? t('daily.title') : t('common.level', { n: level.id });
  const title = scene.add
    .text(0, -ch / 2 + 58, titleStr, {
      fontFamily: FONTS.display,
      fontSize: level.isDaily ? '36px' : '42px',
      fontStyle: '700',
      color: '#4e280c',
    })
    .setOrigin(0.5);
  fitText(title, cw - 170, 24);
  step2.add(title);

  const subStr = level.isDaily
    ? (level.dailyTwistId ? t(`daily.twists.${level.dailyTwistId}.title`) : (level.chapterTitle || level.name))
    : (level.chapterNum ? getChapterTitle(level.chapterNum) : (level.chapterTitle || level.name));
  const sub = scene.add
    .text(0, -ch / 2 + 96, subStr, {
      fontFamily: FONTS.ui,
      fontSize: '17px',
      fontStyle: '800',
      color: '#8a5c31',
    })
    .setOrigin(0.5);
  fitText(sub, cw - 90, 12);
  step2.add(sub);

  const prevBestStars = !level.isDaily ? progressStore.getStars(level.id) : 0;
  if (prevBestStars > 0) {
    const bestRow = scene.add.container(0, -ch / 2 + 126);
    const bestLbl = scene.add
      .text(-36, 0, t('common.best'), {
        fontFamily: FONTS.ui,
        fontSize: '13px',
        fontStyle: '800',
        color: '#9c6835',
      })
      .setOrigin(1, 0.5);
    bestRow.add(bestLbl);
    for (let s = 0; s < 3; s += 1) {
      const star = scene.add.image(-18 + s * 22, 0, ASSET_KEYS.star).setDisplaySize(20, 20);
      if (s >= prevBestStars) star.setTint(0xb5a489).setAlpha(0.55);
      bestRow.add(star);
    }
    step2.add(bestRow);
  }

  // GOALS Strip
  const goalHeader = scene.add
    .text(0, -ch / 2 + 160, t('common.targetGoals'), {
      fontFamily: FONTS.ui,
      fontSize: '13.5px',
      fontStyle: '800',
      color: '#8b5a2b',
    })
    .setOrigin(0.5);
  fitText(goalHeader, cw - 80, 11);
  step2.add(goalHeader);

  const goalBoxY = -ch / 2 + 224;
  const goals = level.goals || [];
  const gCount = Math.max(1, goals.length);
  const gw = gCount === 1 ? 260 : gCount === 2 ? 228 : 168;
  const gh = 84;
  const spacing = gw + 12;

  goals.forEach((g, idx) => {
    const gx = (idx - (gCount - 1) / 2) * spacing;
    const gContainer = scene.add.container(gx, goalBoxY);

    const gBg = scene.add.graphics();
    gBg.fillStyle(0x532f14, 0.35);
    gBg.fillRoundedRect(-gw / 2, -gh / 2 + 4, gw, gh, 16);
    gBg.fillStyle(0xf2e4cb, 1);
    gBg.fillRoundedRect(-gw / 2, -gh / 2, gw, gh, 14);
    gBg.lineStyle(2, 0xd4b788, 0.9);
    gBg.strokeRoundedRect(-gw / 2, -gh / 2, gw, gh, 14);
    gContainer.add(gBg);

    let icon;
    let label = '';
    if (g.type === 'score') {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.star).setDisplaySize(44, 44);
      label = `${g.target.toLocaleString()} ${t('common.goalUnits.pts')}`;
    } else if (g.type === 'collect') {
      const spec = JEWEL_TYPES[g.jewelType] || JEWEL_TYPES[0];
      icon = scene.add.image(-gw / 2 + 34, 0, spec.textureKey).setDisplaySize(44, 44);
      label = `${g.target} ${t('common.goalUnits.gems')}`;
    } else if (g.type === 'ice') {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.ice1).setDisplaySize(44, 44);
      label = `${g.target} ${t('common.goalUnits.ice')}`;
    } else if (g.type === 'chest') {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.chest2).setDisplaySize(44, 44);
      label = `${g.target} ${t('common.goalUnits.chests')}`;
    } else if (g.type === 'crown') {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.crown).setDisplaySize(44, 44);
      label = `${g.target} ${t('common.goalUnits.crowns')}`;
    } else if (g.type === 'lock') {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.lock).setDisplaySize(44, 44);
      label = `${g.target} ${t('common.goalUnits.locks')}`;
    } else if (g.type === 'moss') {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.moss).setDisplaySize(44, 44);
      label = t('common.goalUnits.clearMoss');
    } else {
      icon = scene.add.image(-gw / 2 + 34, 0, ASSET_KEYS.star).setDisplaySize(44, 44);
      label = `${g.target}`;
    }
    gContainer.add(icon);

    const txt = scene.add
      .text(-gw / 2 + 66, -1, label, {
        fontFamily: FONTS.ui,
        fontSize: gCount >= 3 ? '16px' : '19px',
        fontStyle: '800',
        color: '#3d2008',
      })
      .setOrigin(0, 0.5);
    fitText(txt, gw - 76, 11);
    gContainer.add(txt);

    step2.add(gContainer);
  });

  // MOVES / TIME Badge
  const movesY = -ch / 2 + 320;
  const mBox = scene.add.container(0, movesY);
  const mw = 224;
  const mh = 58;

  const mBg = scene.add.graphics();
  mBg.fillStyle(0x4a270d, 0.4);
  mBg.fillRoundedRect(-mw / 2, -mh / 2 + 3, mw, mh, 14);
  mBg.fillStyle(0x78441d, 1);
  mBg.fillRoundedRect(-mw / 2, -mh / 2, mw, mh, 14);
  mBg.fillGradientStyle(0xb86c2e, 0xb86c2e, 0x824416, 0x824416, 1);
  mBg.fillRoundedRect(-mw / 2 + 3, -mh / 2 + 3, mw - 6, mh - 6, 12);
  mBg.lineStyle(2, 0xffdca8, 0.65);
  mBg.strokeRoundedRect(-mw / 2 + 3, -mh / 2 + 3, mw - 6, mh - 6, 12);
  mBox.add(mBg);

  const mLabel = scene.add
    .text(0, -13, level.isTimed ? t('common.timeLimit') : t('common.moves'), {
      fontFamily: FONTS.ui,
      fontSize: '12px',
      fontStyle: '800',
      color: '#ffdfad',
    })
    .setOrigin(0.5);
  fitText(mLabel, mw - 24, 9);
  mBox.add(mLabel);

  const mNum = scene.add
    .text(0, 11, level.isTimed ? `${level.timeLimitSec}s` : `${level.moves}`, {
      fontFamily: FONTS.ui,
      fontSize: '27px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#4a260c',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  mBox.add(mNum);
  step2.add(mBox);

  // Big Green "Start" Button on Step 2
  const startBtnCtrl = buildPrimaryGreenBtn(ch / 2 - 68, t('common.start'), true, () => {
    if (activeStep !== 2) return;
    finishAndStart(hasBoostersStep ? Array.from(selectedStart) : []);
  });
  step2.add(startBtnCtrl.btn);

  // Close button on top of step containers
  card.add(closeBtn);

  // Step transition helper (preserves selectedStart across steps)
  const showStep = (nextStep) => {
    if (activeStep === nextStep) return;
    activeStep = nextStep;
    scene.tweens.killTweensOf(step1);
    scene.tweens.killTweensOf(step2);

    const outStep = nextStep === 2 ? step1 : step2;
    const inStep = nextStep === 2 ? step2 : step1;
    const slideDir = (nextStep === 2 ? 1 : -1) * (rtl ? -1 : 1);

    if (nextStep === 1) refreshInventoryUi();

    inStep.setVisible(true).setAlpha(0).setX(slideDir * 24);
    scene.tweens.add({
      targets: outStep,
      alpha: 0,
      x: -slideDir * 24,
      duration: 120,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (activeStep === nextStep) outStep.setVisible(false).setX(0);
      },
    });
    scene.tweens.add({
      targets: inStep,
      alpha: 1,
      x: 0,
      duration: 160,
      delay: 60,
      ease: 'Quad.easeOut',
    });
  };

  const refreshInventoryUi = () => {
    if (!container.scene || !container.active) return;

    START_BOOSTER_KEYS.forEach((bKey) => {
      const owned = progressStore.getBoosterCount(bKey);
      if (owned <= 0) selectedStart.delete(bKey);
      const isSelected = selectedStart.has(bKey);
      const w = pickWidgets[bKey];
      if (!w) return;

      w.bg.clear();
      if (isSelected) {
        w.bg.fillStyle(0xffde69, 0.36);
        w.bg.fillRoundedRect(-pickW / 2 - 4, -pickH / 2 - 4, pickW + 8, pickH + 8, 20);
      }
      w.bg.fillStyle(0x4a260c, 0.28);
      w.bg.fillRoundedRect(-pickW / 2, -pickH / 2 + 4, pickW, pickH, 16);
      w.bg.fillStyle(isSelected ? 0xfff5c9 : owned > 0 ? 0xf7ecd7 : 0xeadfc9, 1);
      w.bg.fillRoundedRect(-pickW / 2, -pickH / 2, pickW, pickH, 16);
      w.bg.lineStyle(isSelected ? 4 : 2.5, isSelected ? 0xf0a800 : owned > 0 ? 0xc9a36b : 0xb8a384, 0.96);
      w.bg.strokeRoundedRect(-pickW / 2 + 1, -pickH / 2 + 1, pickW - 2, pickH - 2, 15);

      w.icon.setAlpha(owned > 0 ? 1 : 0.6);

      w.badgeBg.clear();
      w.badgeBg.fillStyle(owned > 0 ? 0x5c2d8a : 0xc78b18, 1);
      w.badgeBg.fillCircle(pickW / 2 - 20, -pickH / 2 + 20, 14);
      w.badgeBg.lineStyle(2, 0xfff3c4, 0.92);
      w.badgeBg.strokeCircle(pickW / 2 - 20, -pickH / 2 + 20, 14);
      w.badgeTxt.setText(owned > 0 ? String(owned) : '+');

      w.checkBg.setVisible(isSelected);
      w.checkTxt.setVisible(isSelected);
    });

    startHeader.setText(t('shop.chooseBoosters', { picked: selectedStart.size, max: MAX_START_BOOSTERS }));
    startHeader.setFontSize('30px');
    fitText(startHeader, cw - 150, 16);
  };
  refreshInventoryUi();

  const unsubPi = piAuth.subscribe(() => {
    refreshInventoryUi();
  });

  container.once('destroy', () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyModalLayout);
    unsubPi();
  });

  container.getSelectedStartBoosters = () => Array.from(selectedStart);

  // Intro animate
  const preTargetScale = card.getData('targetScale') || 1;
  card.setScale(0.75 * preTargetScale).setAlpha(0);
  scene.tweens.add({
    targets: card,
    scale: preTargetScale,
    alpha: 1,
    duration: 240,
    ease: 'Back.easeOut',
  });

  return container;
}

/**
 * Builds the "NEW!" mechanic card with an animated visual preview and one short explanation sentence.
 */
export function showNewMechanicModal(scene, tutorialDef, onContinue) {
  const container = scene.add.container(0, 0).setDepth(45);

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0a1612, 0.68)
    .setInteractive();
  container.add(scrim);

  const cw = 540;
  const ch = 540;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY - 10);
  container.add(card);

  const applyModalLayout = () => {
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 28) / cw, (VIEWPORT.height - 40) / ch);
    card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY - 10);
    card.setData('targetScale', fit);
    card.setScale(fit);
  };
  applyModalLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyModalLayout);
  container.once('destroy', () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyModalLayout);
  });

  // Shadow
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x0c1612, 0.55);
  shadow.fillRoundedRect(-cw / 2 + 6, -ch / 2 + 14, cw, ch, 32);
  card.add(shadow);

  // Oak frame
  const border = scene.add.graphics();
  border.fillStyle(0x4a260c, 1);
  border.fillRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 32);
  border.fillStyle(0x9a6131, 1);
  border.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
  border.lineStyle(4, 0xffdfad, 0.65);
  border.strokeRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 25);
  card.add(border);

  // Parchment plate
  const pad = 18;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf3e3, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  // "NEW!" Golden Ribbon Badge
  const ribbon = scene.add.container(0, -ch / 2 + 28);
  const rbg = scene.add.graphics();
  rbg.fillStyle(0x8a450c, 1);
  rbg.fillRoundedRect(-76, -18, 152, 36, 12);
  rbg.fillStyle(0xf8b928, 1);
  rbg.fillRoundedRect(-74, -16, 148, 32, 10);
  rbg.fillStyle(0xfff3a8, 0.4);
  rbg.fillRoundedRect(-68, -14, 136, 12, 6);
  rbg.lineStyle(2, 0xfffae0, 0.95);
  rbg.strokeRoundedRect(-74, -16, 148, 32, 10);
  ribbon.add(rbg);

  const rText = scene.add
    .text(0, 0, t('tutorial.newBadge'), {
      fontFamily: FONTS.ui,
      fontSize: '20px',
      fontStyle: '800',
      color: '#5c2d04',
    })
    .setOrigin(0.5);
  fitText(rText, 128, 12);
  ribbon.add(rText);
  card.add(ribbon);

  // Pulsing shine on the NEW ribbon
  scene.tweens.add({
    targets: ribbon,
    scale: { from: 0.96, to: 1.05 },
    duration: 700,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // Feature Title (localized from built-in table)
  const tutKey = tutorialDef && tutorialDef.key;
  const tutTitle = tutKey ? t(`tutorial.${tutKey}.title`) : tutorialDef.title;
  const tutText = tutKey ? t(`tutorial.${tutKey}.text`) : tutorialDef.text;

  const title = scene.add
    .text(0, -ch / 2 + 88, tutTitle, {
      fontFamily: FONTS.display,
      fontSize: '36px',
      fontStyle: '700',
      color: '#4e280c',
    })
    .setOrigin(0.5);
  fitText(title, cw - 72, 22);
  card.add(title);

  // Animated Visual Preview Stage
  const stageY = -ch / 2 + 224;
  const stage = scene.add.container(0, stageY);

  const stageWell = scene.add.graphics();
  stageWell.fillStyle(0xecd8be, 0.65);
  stageWell.fillRoundedRect(-140, -78, 280, 156, 18);
  stageWell.lineStyle(2, 0xd2b78d, 0.85);
  stageWell.strokeRoundedRect(-140, -78, 280, 156, 18);
  stage.add(stageWell);

  _buildTutorialAnimation(scene, stage, tutorialDef.kind);
  card.add(stage);

  // Explanation Sentence (1 short sentence max)
  const desc = scene.add
    .text(0, ch / 2 - 134, tutText, {
      fontFamily: FONTS.ui,
      fontSize: '18px',
      fontStyle: '700',
      color: '#43260c',
      align: 'center',
      wordWrap: { width: cw - 72 },
      lineSpacing: 5,
    })
    .setOrigin(0.5);
  card.add(desc);

  // "Got it!" Continue Button
  const btnY = ch / 2 - 58;
  const btnW = 280;
  const btnH = 68;
  const gotItBtn = scene.add.container(0, btnY);

  const bgBtn = scene.add.graphics();
  bgBtn.fillStyle(0x0a3f1d, 0.6);
  bgBtn.fillRoundedRect(-btnW / 2, -btnH / 2 + 6, btnW, btnH, 20);
  bgBtn.fillStyle(0x0c5427, 1);
  bgBtn.fillRoundedRect(-btnW / 2, -btnH / 2 + 4, btnW, btnH, 18);
  bgBtn.fillGradientStyle(0x27cf64, 0x27cf64, 0x10843d, 0x10843d, 1);
  bgBtn.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 18);
  bgBtn.fillStyle(0xffffff, 0.28);
  bgBtn.fillRoundedRect(-btnW / 2 + 14, -btnH / 2 + 6, btnW - 28, 20, 9);
  bgBtn.lineStyle(3, 0xfff2c2, 0.85);
  bgBtn.strokeRoundedRect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, btnH - 4, 16);
  gotItBtn.add(bgBtn);

  const gLabel = scene.add
    .text(0, -1, t('common.gotIt'), {
      fontFamily: FONTS.ui,
      fontSize: '32px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#0c5427',
      strokeThickness: 5,
    })
    .setOrigin(0.5);
  fitText(gLabel, btnW - 40, 18);
  gotItBtn.add(gLabel);

  const hit = scene.add.rectangle(0, 0, btnW, btnH, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  hit.on('pointerdown', () => scene.tweens.add({ targets: gotItBtn, scale: 0.94, duration: 60 }));
  hit.on('pointerout', () => scene.tweens.add({ targets: gotItBtn, scale: 1, duration: 80 }));
  hit.on('pointerup', () => {
    scene.soundMgr.playSelect();
    progressStore.markTutorialSeen(tutorialDef.key);
    scene.tweens.add({
      targets: card,
      scale: 0.8,
      alpha: 0,
      duration: 180,
      ease: 'Back.easeIn',
      onComplete: () => {
        container.destroy();
        if (onContinue) onContinue();
      },
    });
  });
  gotItBtn.add(hit);
  card.add(gotItBtn);

  // Intro animate
  const mechTargetScale = card.getData('targetScale') || 1;
  card.setScale(0.75 * mechTargetScale).setAlpha(0);
  scene.tweens.add({
    targets: card,
    scale: mechTargetScale,
    alpha: 1,
    duration: 240,
    ease: 'Back.easeOut',
  });

  return container;
}

/**
 * Builds small procedural animated visual previews for each feature.
 */
function _buildTutorialAnimation(scene, stage, kind) {
  if (kind === 'match3') {
    // Two jewels swapping back and forth with a sparkle pop
    const j1 = scene.add.image(-45, 0, 'jewel_ruby').setDisplaySize(64, 64);
    const j2 = scene.add.image(45, 0, 'jewel_blue').setDisplaySize(64, 64);
    stage.add([j1, j2]);

    scene.tweens.add({
      targets: j1,
      x: 45,
      duration: 800,
      yoyo: true,
      repeat: -1,
      delay: 300,
      hold: 400,
      ease: 'Cubic.easeInOut',
    });
    scene.tweens.add({
      targets: j2,
      x: -45,
      duration: 800,
      yoyo: true,
      repeat: -1,
      delay: 300,
      hold: 400,
      ease: 'Cubic.easeInOut',
    });

    const sp = scene.add
      .image(0, 0, ASSET_KEYS.sparkle)
      .setDisplaySize(36, 36)
      .setAlpha(0)
      .setBlendMode('ADD');
    stage.add(sp);
    scene.tweens.add({
      targets: sp,
      alpha: { from: 0, to: 0.95 },
      scale: { from: 0.4, to: 1.2 },
      duration: 400,
      yoyo: true,
      repeat: -1,
      delay: 900,
      repeatDelay: 1200,
    });
  } else if (kind === 'line_bomb') {
    // Crystal with sweeping laser heads
    const beam = scene.add
      .image(0, 0, ASSET_KEYS.beam)
      .setDisplaySize(240, 36)
      .setTint(0xffd54f)
      .setBlendMode('ADD');
    const crystal = scene.add.image(0, 0, 'jewel_ruby_lh').setDisplaySize(78, 78);
    stage.add([beam, crystal]);

    scene.tweens.add({
      targets: crystal,
      scale: { from: 78 / 256, to: 92 / 256 },
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: beam,
      alpha: { from: 0.35, to: 0.95 },
      scaleY: { from: 0.5, to: 1.2 },
      duration: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Quad.easeInOut',
    });
  } else if (kind === 'area_bomb') {
    // Spiked bomb with live sparking fuse and shockwave ring
    const ring = scene.add
      .image(0, 0, ASSET_KEYS.ring)
      .setDisplaySize(80, 80)
      .setTint(0xffa834)
      .setAlpha(0)
      .setBlendMode('ADD');
    const bomb = scene.add.image(0, 6, 'jewel_ruby_area').setDisplaySize(84, 84);
    const spark = scene.add
      .image(10, -28, ASSET_KEYS.sparkle)
      .setDisplaySize(28, 28)
      .setTint(0xffea6c)
      .setBlendMode('ADD');
    stage.add([ring, bomb, spark]);

    scene.tweens.add({
      targets: bomb,
      scale: { from: 84 / 256, to: 96 / 256 },
      duration: 550,
      yoyo: true,
      repeat: -1,
      ease: 'Back.easeInOut',
    });
    scene.tweens.add({
      targets: spark,
      scale: { from: 0.6, to: 1.25 },
      alpha: { from: 0.4, to: 1 },
      duration: 180,
      yoyo: true,
      repeat: -1,
    });
    scene.tweens.add({
      targets: ring,
      scale: { from: 0.6, to: 2.2 },
      alpha: { from: 0.8, to: 0 },
      duration: 900,
      repeat: -1,
      repeatDelay: 400,
      ease: 'Cubic.easeOut',
    });
  } else if (kind === 'color_bomb') {
    // Rainbow geodesic orb rotating with orbiting sparks
    const aura = scene.add
      .image(0, 0, ASSET_KEYS.glow)
      .setDisplaySize(140, 140)
      .setTint(0xffd54f)
      .setAlpha(0.4)
      .setBlendMode('ADD');
    const orb = scene.add.image(0, 0, ASSET_KEYS.bombColor).setDisplaySize(84, 84);
    stage.add([aura, orb]);

    scene.tweens.add({
      targets: orb,
      angle: 360,
      duration: 4800,
      repeat: -1,
      ease: 'Linear',
    });

    const RAINBOW = [0xff4d7a, 0xffd93b, 0x3ce688, 0x3cc8ff, 0xd46bff];
    for (let i = 0; i < 4; i += 1) {
      const sp = scene.add
        .image(0, 0, ASSET_KEYS.sparkle)
        .setDisplaySize(24, 24)
        .setTint(RAINBOW[i % RAINBOW.length])
        .setBlendMode('ADD');
      stage.add(sp);
      scene.tweens.add({
        targets: sp,
        x: {
          from: Math.cos((i * Math.PI) / 2) * 54,
          to: Math.cos((i * Math.PI) / 2 + Math.PI * 2) * 54,
        },
        y: {
          from: Math.sin((i * Math.PI) / 2) * 54,
          to: Math.sin((i * Math.PI) / 2 + Math.PI * 2) * 54,
        },
        duration: 2200,
        repeat: -1,
        ease: 'Linear',
      });
    }
  } else if (kind === 'ice' || kind === 'doubleIce') {
    // Frosted tile with glints cracking open
    const ice = scene.add
      .image(0, 0, kind === 'doubleIce' ? ASSET_KEYS.ice2 : ASSET_KEYS.ice1)
      .setDisplaySize(84, 84);
    const gem = scene.add.image(0, 0, 'jewel_purple').setDisplaySize(60, 60);
    stage.add([gem, ice]);

    scene.tweens.add({
      targets: ice,
      alpha: { from: 1, to: 0.35 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: gem,
      scale: { from: 60 / 256, to: 72 / 256 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  } else if (kind === 'chest' || kind === 'heavyChest') {
    // Bouncing chest opening with gold coins
    const chestKey = kind === 'heavyChest' ? ASSET_KEYS.heavyChest3 : ASSET_KEYS.chest2;
    const chest = scene.add.image(0, 0, chestKey).setDisplaySize(82, 82);
    stage.add(chest);

    scene.tweens.add({
      targets: chest,
      y: -14,
      scaleX: 1.1,
      scaleY: 0.9,
      duration: 400,
      yoyo: true,
      repeat: -1,
      ease: 'Back.easeOut',
    });

    const star = scene.add
      .image(0, -28, ASSET_KEYS.star)
      .setDisplaySize(34, 34)
      .setAlpha(0);
    stage.add(star);
    scene.tweens.add({
      targets: star,
      y: -54,
      alpha: { from: 1, to: 0 },
      scale: { from: 0.5, to: 1.1 },
      duration: 650,
      repeat: -1,
      repeatDelay: 500,
    });
  } else if (kind === 'crown') {
    // Golden crown floating downward with trailing stars
    const crown = scene.add.image(0, -22, ASSET_KEYS.crown).setDisplaySize(82, 82);
    stage.add(crown);

    scene.tweens.add({
      targets: crown,
      y: 22,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const arrow = scene.add.graphics();
    arrow.fillStyle(0xf8b928, 0.85);
    arrow.fillTriangle(-12, -4, 12, -4, 0, 14);
    arrow.fillRect(-5, -18, 10, 14);
    arrow.setPosition(62, 0);
    stage.add(arrow);

    scene.tweens.add({
      targets: arrow,
      y: 10,
      duration: 500,
      yoyo: true,
      repeat: -1,
    });
  } else if (kind === 'lock') {
    // Padlock popping open with chain burst
    const gem = scene.add.image(0, 0, 'jewel_ruby').setDisplaySize(64, 64);
    const lock = scene.add.image(0, 0, ASSET_KEYS.lock).setDisplaySize(82, 82);
    stage.add([gem, lock]);

    scene.tweens.add({
      targets: lock,
      scale: { from: 1, to: 1.2 },
      alpha: { from: 1, to: 0.4 },
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  } else if (kind === 'stone') {
    // Granite stone block with falling arrows curving around it
    const stone = scene.add.image(0, 0, ASSET_KEYS.stone).setDisplaySize(82, 82);
    stage.add(stone);

    const leftDot = scene.add.circle(-62, -30, 8, 0xff4d7a);
    const rightDot = scene.add.circle(62, -30, 8, 0x3cc8ff);
    stage.add([leftDot, rightDot]);

    scene.tweens.add({
      targets: [leftDot, rightDot],
      y: 30,
      duration: 750,
      repeat: -1,
      ease: 'Quad.easeIn',
    });
  } else if (kind === 'moss') {
    // Wild moss tile with leafy green pulse
    const moss = scene.add.image(0, 0, ASSET_KEYS.moss).setDisplaySize(86, 86);
    stage.add(moss);

    scene.tweens.add({
      targets: moss,
      scale: { from: 86 / 160, to: 102 / 160 },
      alpha: { from: 0.7, to: 1 },
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  } else if (kind === 'shape') {
    // Mini shaped board outline pulsing
    const mini = scene.add.graphics();
    mini.lineStyle(4, 0xf8b928, 1);
    mini.strokeRoundedRect(-58, -58, 116, 116, 26);
    mini.fillStyle(0x78441d, 0.45);
    mini.fillRoundedRect(-58, -58, 116, 116, 26);
    stage.add(mini);

    scene.tweens.add({
      targets: mini,
      scale: { from: 0.9, to: 1.1 },
      duration: 750,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  } else if (kind === 'hammer') {
    // Hammer swinging down with star impact
    const hammer = scene.add.image(14, -14, ASSET_KEYS.boosterHammer).setDisplaySize(78, 78);
    stage.add(hammer);

    scene.tweens.add({
      targets: hammer,
      angle: { from: -24, to: 28 },
      duration: 480,
      yoyo: true,
      repeat: -1,
      ease: 'Back.easeIn',
    });
  } else if (kind === 'shuffle') {
    // Shuffle icon rotating 360
    const icon = scene.add.image(0, 0, ASSET_KEYS.boosterShuffle).setDisplaySize(84, 84);
    stage.add(icon);

    scene.tweens.add({
      targets: icon,
      angle: 360,
      duration: 3200,
      repeat: -1,
      ease: 'Linear',
    });
  } else if (kind === 'freeSwap') {
    // Free swap icon with twin swapping dots
    const icon = scene.add.image(0, 0, ASSET_KEYS.boosterSwap).setDisplaySize(84, 84);
    stage.add(icon);

    scene.tweens.add({
      targets: icon,
      scale: { from: 0.9, to: 1.12 },
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

/**
 * Animated cartoon hand swipe guide for Level 1 or idle hints.
 * Slides across two cells on the board, loops gently, and cleans up on interaction.
 */
export function createHandSwipeGuide(scene, fromPos, toPos) {
  const container = scene.add.container(fromPos.x, fromPos.y).setDepth(35);

  // Ripple ring at touch start
  const ripple = scene.add
    .image(0, 0, ASSET_KEYS.ring)
    .setDisplaySize(56, 56)
    .setTint(0xffffff)
    .setAlpha(0)
    .setBlendMode('ADD');
  container.add(ripple);

  // Cartoon pointer hand/finger
  const hand = scene.add.graphics();
  // Shadow
  hand.fillStyle(0x0e1c14, 0.4);
  hand.fillCircle(14, 18, 16);
  hand.fillRoundedRect(4, 16, 20, 24, 8);
  // Glove / Finger body
  hand.fillStyle(0xffffff, 1);
  hand.lineStyle(3, 0x3d2812, 1);
  // Pointer finger pointing up-left
  hand.fillRoundedRect(-10, -28, 20, 44, 10);
  hand.strokeRoundedRect(-10, -28, 20, 44, 10);
  // Palm
  hand.fillCircle(0, 10, 20);
  hand.strokeCircle(0, 10, 20);
  // Cuff
  hand.fillStyle(0xf8b928, 1);
  hand.fillRect(-12, 24, 24, 8);
  hand.strokeRect(-12, 24, 24, 8);
  container.add(hand);

  const dx = toPos.x - fromPos.x;
  const dy = toPos.y - fromPos.y;

  const loopAnim = () => {
    if (!container.active || !container.scene) return;
    container.setPosition(fromPos.x, fromPos.y).setAlpha(0).setScale(1.15);

    // Drop down onto cell A
    scene.tweens.add({
      targets: container,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!container.active) return;
        // Ripple touch effect
        ripple.setScale(0.5).setAlpha(0.9);
        scene.tweens.add({
          targets: ripple,
          scale: 1.6,
          alpha: 0,
          duration: 340,
        });

        // Swipe slide to cell B
        scene.tweens.add({
          targets: container,
          x: toPos.x,
          y: toPos.y,
          duration: 650,
          ease: 'Cubic.easeInOut',
          delay: 140,
          onComplete: () => {
            if (!container.active) return;
            // Lift finger
            scene.tweens.add({
              targets: container,
              alpha: 0,
              scale: 1.15,
              duration: 240,
              delay: 150,
              onComplete: () => {
                if (!container.active) return;
                scene.time.delayedCall(450, loopAnim);
              },
            });
          },
        });
      },
    });
  };

  loopAnim();
  return container;
}
