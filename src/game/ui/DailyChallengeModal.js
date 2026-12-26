import Phaser from 'phaser';
import { ASSET_KEYS, FONTS, JEWEL_TYPES, VIEWPORT } from '../config/gameConfig.js';
import {
  buildDailyChallengeConfig,
  DAILY_STREAK_LADDER,
  getLocalDateKey,
  getStreakRewardForDay,
} from '../config/dailyConfig.js';
import { progressStore } from '../core/ProgressStore.js';
import { openOutOfHeartsModal } from './LivesUi.js';
import { fitText, isRtl, t } from '../i18n/index.js';

/**
 * Interactive Daily Challenge briefing & 7-day escalating streak ladder modal.
 * Can be opened cleanly from HomeScene, MapScene, or VillageScene.
 */
export function openDailyChallengeModal(scene, onClosed = null) {
  const todayKey = getLocalDateKey();
  const dailyConfig = buildDailyChallengeConfig(todayKey);
  const status = progressStore.getDailyStatus(todayKey);
  const activeTierDay = Math.min(7, status.completedToday ? Math.max(1, status.effectiveStreak) : status.nextClaimStreak);
  const todayReward = getStreakRewardForDay(activeTierDay);
  const twistId = dailyConfig.twist.id;
  const twistTitle = t(`daily.twists.${twistId}.title`);
  const twistShortTag = t(`daily.twists.${twistId}.shortTag`);
  const twistTip = t(`daily.twists.${twistId}.luluTip`);
  const todayRewardLabel = t(`daily.rewards.${todayReward.day}`);
  const rtl = isRtl();

  const container = scene.add.container(0, 0).setDepth(60);

  const scrim = scene.add
    .rectangle(VIEWPORT.centerX, VIEWPORT.centerY, VIEWPORT.width, VIEWPORT.height, 0x0b1610, 0.72)
    .setInteractive();
  container.add(scrim);

  const cw = 620;
  const ch = 840;
  const card = scene.add.container(VIEWPORT.centerX, VIEWPORT.centerY);
  container.add(card);

  const applyModalLayout = () => {
    scrim.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    scrim.setSize(VIEWPORT.width, VIEWPORT.height);
    if (scrim.input && scrim.input.hitArea) {
      scrim.input.hitArea.setSize(VIEWPORT.width, VIEWPORT.height);
    }
    const fit = Math.min(1, (VIEWPORT.width - 24) / cw, (VIEWPORT.height - 32) / ch);
    card.setPosition(VIEWPORT.centerX, VIEWPORT.centerY);
    card.setData('targetScale', fit);
    card.setScale(fit);
  };
  applyModalLayout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyModalLayout);
  container.once('destroy', () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, applyModalLayout);
  });

  // Drop shadow & carved oak frame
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

  // Warm parchment interior
  const pad = 18;
  const plate = scene.add.graphics();
  plate.fillStyle(0x5a3115, 1);
  plate.fillRoundedRect(-cw / 2 + pad - 2, -ch / 2 + pad - 2, cw - pad * 2 + 4, ch - pad * 2 + 4, 20);
  plate.fillStyle(0xfbf3e3, 1);
  plate.fillRoundedRect(-cw / 2 + pad, -ch / 2 + pad, cw - pad * 2, ch - pad * 2, 18);
  card.add(plate);

  const closeModal = () => {
    scene.tweens.add({
      targets: card,
      scale: 0.84,
      alpha: 0,
      duration: 160,
      ease: 'Back.easeIn',
      onComplete: () => {
        container.destroy(true);
        if (onClosed) onClosed();
      },
    });
  };

  // Close X button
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
  cHit.on('pointerup', () => {
    scene.soundMgr?.playSelect();
    closeModal();
  });
  closeBtn.add(cHit);
  card.add(closeBtn);

  // Header
  const headerTxt = scene.add
    .text(0, -ch / 2 + 64, t('daily.title'), {
      fontFamily: FONTS.display,
      fontSize: '42px',
      fontStyle: '700',
      color: '#4e280c',
    })
    .setOrigin(0.5);
  fitText(headerTxt, cw - 140, 26);
  card.add(headerTxt);

  // Clean unboxed date + twist metadata line
  const metaTxt = scene.add
    .text(0, -ch / 2 + 106, `${todayKey}  ·  ${twistTitle}`, {
      fontFamily: FONTS.ui,
      fontSize: '18px',
      fontStyle: '800',
      color: dailyConfig.twist.accentHex,
    })
    .setOrigin(0.5);
  fitText(metaTxt, cw - 90, 13);
  card.add(metaTxt);

  // Streak Banner
  const streakY = -ch / 2 + 166;
  const sBg = scene.add.graphics();
  sBg.fillStyle(0x522a0d, 1);
  sBg.fillRoundedRect(-256, streakY - 32, 512, 64, 16);
  sBg.fillGradientStyle(0x9a5926, 0x9a5926, 0x6f3c14, 0x6f3c14, 1);
  sBg.fillRoundedRect(-253, streakY - 29, 506, 58, 14);
  sBg.lineStyle(2, 0xffd78c, 0.65);
  sBg.strokeRoundedRect(-253, streakY - 29, 506, 58, 14);
  card.add(sBg);

  if (scene.textures.exists('icon_flame')) {
    card.add(scene.add.image(rtl ? 218 : -218, streakY, 'icon_flame').setDisplaySize(40, 40));
  }
  const streakCopy = status.effectiveStreak > 0
    ? t('daily.streakActive', { n: status.effectiveStreak })
    : t('daily.startStreak');
  const streakTitleTxt = scene.add
    .text(rtl ? 188 : -188, streakY - 9, streakCopy, {
      fontFamily: FONTS.ui,
      fontSize: '20px',
      fontStyle: '800',
      color: '#fff8e7',
    })
    .setOrigin(rtl ? 1 : 0, 0.5);
  fitText(streakTitleTxt, 420, 14);
  card.add(streakTitleTxt);

  const streakSubTxt = scene.add
    .text(rtl ? 188 : -188, streakY + 13, t('daily.bestStreakLine', { best: status.bestStreak, reward: todayRewardLabel }), {
      fontFamily: FONTS.ui,
      fontSize: '13.5px',
      fontStyle: '700',
      color: '#ffdfaa',
    })
    .setOrigin(rtl ? 1 : 0, 0.5);
  fitText(streakSubTxt, 420, 11);
  card.add(streakSubTxt);

  // Lulu tip box
  const tipY = -ch / 2 + 270;
  const tBg = scene.add.graphics();
  tBg.fillStyle(0xf0e1c6, 1);
  tBg.fillRoundedRect(-256, tipY - 52, 512, 104, 18);
  tBg.lineStyle(2, 0xd4b583, 0.9);
  tBg.strokeRoundedRect(-256, tipY - 52, 512, 104, 18);
  card.add(tBg);

  if (scene.textures.exists('lulu_curious')) {
    card.add(scene.add.image(rtl ? 200 : -200, tipY + 2, 'lulu_curious').setDisplaySize(86, 94));
  }
  const tipHeadTxt = scene.add
    .text(rtl ? 144 : -144, tipY - 24, t('daily.luluTipHeader', { tag: twistShortTag }), {
      fontFamily: FONTS.ui,
      fontSize: '16px',
      fontStyle: '800',
      color: '#6b3b13',
    })
    .setOrigin(rtl ? 1 : 0, 0.5);
  fitText(tipHeadTxt, 380, 12);
  card.add(tipHeadTxt);

  card.add(
    scene.add
      .text(rtl ? 144 : -144, tipY + 10, twistTip, {
        fontFamily: FONTS.ui,
        fontSize: '15.5px',
        fontStyle: '700',
        color: '#43260c',
        wordWrap: { width: 382 },
        lineSpacing: 3,
      })
      .setOrigin(rtl ? 1 : 0, 0.5)
  );

  // Today's Target Goals + Limit
  const goalsY = -ch / 2 + 394;
  const goalsHeader = scene.add
    .text(0, goalsY - 48, dailyConfig.isTimed ? t('daily.goalsTimed') : t('daily.goalsMoves', { n: dailyConfig.moves }), {
      fontFamily: FONTS.ui,
      fontSize: '14px',
      fontStyle: '800',
      color: '#8b5a2b',
    })
    .setOrigin(0.5);
  fitText(goalsHeader, cw - 90, 11);
  card.add(goalsHeader);

  const goals = dailyConfig.goals || [];
  const gw = 160;
  const gh = 78;
  goals.forEach((g, idx) => {
    const gx = (idx - (goals.length - 1) / 2) * (gw + 12);
    const gb = scene.add.graphics();
    gb.fillStyle(0xf2e4cb, 1);
    gb.fillRoundedRect(gx - gw / 2, goalsY - gh / 2, gw, gh, 14);
    gb.lineStyle(2, 0xd4b788, 0.9);
    gb.strokeRoundedRect(gx - gw / 2, goalsY - gh / 2, gw, gh, 14);
    card.add(gb);

    let iconKey = ASSET_KEYS.star;
    let label = `${g.target}`;
    if (g.type === 'score') {
      iconKey = ASSET_KEYS.star;
      label = `${g.target.toLocaleString()} ${t('common.goalUnits.pts')}`;
    } else if (g.type === 'collect') {
      iconKey = (JEWEL_TYPES[g.jewelType] || JEWEL_TYPES[0]).textureKey;
      label = `${g.target} ${t('common.goalUnits.gems')}`;
    } else if (g.type === 'ice') {
      iconKey = ASSET_KEYS.ice1;
      label = `${g.target} ${t('common.goalUnits.ice')}`;
    } else if (g.type === 'chest') {
      iconKey = ASSET_KEYS.chest2;
      label = `${g.target} ${t('common.goalUnits.chests')}`;
    }
    card.add(scene.add.image(gx - 42, goalsY, iconKey).setDisplaySize(42, 42));
    const goalLbl = scene.add
      .text(gx - 12, goalsY, label, {
        fontFamily: FONTS.ui,
        fontSize: '17px',
        fontStyle: '800',
        color: '#3d2008',
      })
      .setOrigin(0, 0.5);
    fitText(goalLbl, gw - 74, 12);
    card.add(goalLbl);
  });

  // 7-Day Increasing Streak Reward Ladder
  const ladderY = -ch / 2 + 544;
  const ladderHead = scene.add
    .text(0, ladderY - 62, t('daily.ladderHeader'), {
      fontFamily: FONTS.ui,
      fontSize: '14px',
      fontStyle: '800',
      color: '#8b5a2b',
    })
    .setOrigin(0.5);
  fitText(ladderHead, cw - 90, 11);
  card.add(ladderHead);

  const cellW = 70;
  const cellH = 92;
  const gap = 5;
  DAILY_STREAK_LADDER.forEach((tier, i) => {
    const tx = (i - 3) * (cellW + gap);
    const isCompletedTier = status.completedToday ? tier.day <= status.effectiveStreak : tier.day < status.nextClaimStreak;
    const isCurrentTarget = tier.day === activeTierDay;

    const tg = scene.add.graphics();
    if (isCurrentTarget) {
      tg.fillStyle(0xf8b928, 1);
      tg.fillRoundedRect(tx - cellW / 2, ladderY - cellH / 2, cellW, cellH, 12);
      tg.lineStyle(3, 0x703906, 1);
      tg.strokeRoundedRect(tx - cellW / 2, ladderY - cellH / 2, cellW, cellH, 12);
    } else if (isCompletedTier) {
      tg.fillStyle(0xd5f2d6, 1);
      tg.fillRoundedRect(tx - cellW / 2, ladderY - cellH / 2, cellW, cellH, 12);
      tg.lineStyle(2, 0x268a44, 0.85);
      tg.strokeRoundedRect(tx - cellW / 2, ladderY - cellH / 2, cellW, cellH, 12);
    } else {
      tg.fillStyle(0xefe2cc, 1);
      tg.fillRoundedRect(tx - cellW / 2, ladderY - cellH / 2, cellW, cellH, 12);
      tg.lineStyle(2, 0xd4b788, 0.85);
      tg.strokeRoundedRect(tx - cellW / 2, ladderY - cellH / 2, cellW, cellH, 12);
    }
    card.add(tg);

    const dayTxt = scene.add
      .text(tx, ladderY - 30, t('daily.dayN', { n: tier.day }), {
        fontFamily: FONTS.ui,
        fontSize: '12.5px',
        fontStyle: '800',
        color: isCurrentTarget ? '#4e2504' : '#6d4420',
      })
      .setOrigin(0.5);
    fitText(dayTxt, cellW - 8, 9);
    card.add(dayTxt);

    card.add(scene.add.image(tx - 12, ladderY - 2, ASSET_KEYS.star).setDisplaySize(24, 24));
    card.add(
      scene.add
        .text(tx + 12, ladderY - 2, `+${tier.stars}`, {
          fontFamily: FONTS.ui,
          fontSize: '17px',
          fontStyle: '800',
          color: '#3d2008',
        })
        .setOrigin(0.5)
    );

    const bLabel = tier.boosters.length > 1 ? t('daily.boostMany', { n: tier.boosters.length }) : t('daily.boostOne');
    const bTxt = scene.add
      .text(tx, ladderY + 28, isCompletedTier ? t('daily.got') : bLabel, {
        fontFamily: FONTS.ui,
        fontSize: '11.5px',
        fontStyle: '800',
        color: isCompletedTier ? '#1a6e34' : '#73441b',
      })
      .setOrigin(0.5);
    fitText(bTxt, cellW - 6, 9);
    card.add(bTxt);
  });

  // Status line
  const statusLine = status.completedToday
    ? t('daily.claimedToday')
    : t('daily.winToday', { n: todayReward.stars });
  const statusTxt = scene.add
    .text(0, ch / 2 - 148, statusLine, {
      fontFamily: FONTS.ui,
      fontSize: '16px',
      fontStyle: '800',
      color: status.completedToday ? '#1e7a3c' : '#6e3f16',
    })
    .setOrigin(0.5);
  fitText(statusTxt, cw - 76, 12);
  card.add(statusTxt);

  // Big Play Daily Challenge Button
  const btnY = ch / 2 - 74;
  const bw = 370;
  const bh = 74;
  const playBtn = scene.add.container(0, btnY);
  const pb = scene.add.graphics();
  pb.fillStyle(0x0a3f1d, 0.55);
  pb.fillRoundedRect(-bw / 2, -bh / 2 + 6, bw, bh, 22);
  pb.fillStyle(0x0c5427, 1);
  pb.fillRoundedRect(-bw / 2, -bh / 2 + 4, bw, bh, 20);
  pb.fillGradientStyle(0x2cd96b, 0x2cd96b, 0x11853f, 0x11853f, 1);
  pb.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
  pb.fillStyle(0xffffff, 0.28);
  pb.fillRoundedRect(-bw / 2 + 16, -bh / 2 + 6, bw - 32, 22, 10);
  pb.lineStyle(3, 0xfff2c2, 0.85);
  pb.strokeRoundedRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, 18);
  playBtn.add(pb);

  const playDailyTxt = scene.add
    .text(0, -1, status.completedToday ? t('daily.replayDaily') : t('daily.playDaily'), {
      fontFamily: FONTS.ui,
      fontSize: '26px',
      fontStyle: '800',
      color: '#ffffff',
      stroke: '#0a4a22',
      strokeThickness: 5,
    })
    .setOrigin(0.5);
  fitText(playDailyTxt, bw - 36, 15);
  playBtn.add(playDailyTxt);

  const hit = scene.add.rectangle(0, 0, bw, bh, 0x000000, 0.001).setInteractive({ useHandCursor: true });
  hit.on('pointerdown', () => scene.tweens.add({ targets: playBtn, scale: 0.94, duration: 70 }));
  hit.on('pointerout', () => scene.tweens.add({ targets: playBtn, scale: 1, duration: 85 }));
  hit.on('pointerup', () => {
    scene.soundMgr?.unlock();
    scene.soundMgr?.playSelect();
    if (!progressStore.hasLives()) {
      container.destroy(true);
      openOutOfHeartsModal(scene);
      return;
    }
    const originScene = scene.scene.key;
    container.destroy(true);
    scene.scene.start('GameScene', { mode: 'daily', dailyDateKey: todayKey, returnScene: originScene });
  });
  playBtn.add(hit);
  card.add(playBtn);

  const targetScale = card.getData('targetScale') || 1;
  card.setScale(0.78 * targetScale).setAlpha(0);
  scene.tweens.add({
    targets: card,
    scale: targetScale,
    alpha: 1,
    duration: 220,
    ease: 'Back.easeOut',
  });

  return container;
}
