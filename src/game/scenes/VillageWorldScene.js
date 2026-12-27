import Phaser from 'phaser';
import { ASSET_KEYS, fitCoverSprite, FONTS, VIEWPORT } from '../config/gameConfig.js';
import {
  getCompletedWorldSteps,
  getNextAffordableBuildingInVillage,
  getTotalWorldSteps,
  getVillageCompletedSteps,
  getVillageTotalSteps,
  isVillageComplete,
  LULU_LINES,
  VILLAGES,
} from '../config/villageConfig.js';
import { getLocalDateKey } from '../config/dailyConfig.js';
import { progressStore } from '../core/ProgressStore.js';
import { soundManager } from '../assets/SoundManager.js';
import { ensureWorldMapTextures } from '../assets/VillageArt.js';
import { fitText, getVillageField, isRtl, t, tList } from '../i18n/index.js';

/**
 * Village World Map Scene:
 * Displays all 4 kingdoms along the Starlight Trail:
 * Forest Village -> Frost Town -> Desert Oasis -> Sky Kingdom.
 * - Locked kingdoms appear as intriguing dark silhouettes.
 * - Active kingdoms show build readiness and step progress.
 * - Completed kingdoms show their earned Crown and a daily free gift chest when ready.
 */
export class VillageWorldScene extends Phaser.Scene {
  constructor() {
    super('VillageWorldScene');
    this.soundMgr = soundManager;
    this.returnScene = 'HomeScene';
    this.newlyUnlockedId = null;
    this.bgImage = null;
    this.motes = null;
    this.backBtn = null;
    this.titleSign = null;
    this.starBadge = null;
    this.worldGroup = null;
    this.luluGroup = null;
    this.luluSprite = null;
    this.luluSpeechText = null;
    this.chatterIndex = 0;
  }

  init(data) {
    this.returnScene = data && data.returnScene ? data.returnScene : 'HomeScene';
    this.newlyUnlockedId = data && data.newlyUnlockedId ? data.newlyUnlockedId : null;
  }

  create() {
    ensureWorldMapTextures(this);

    this._buildBackdrop();
    this._buildTopBar();
    this._buildRealmNodes();
    this._buildLuluStrip();
    this._layout();
    this._setInitialSpeech();

    this.scale.on(Phaser.Scale.Events.RESIZE, this._layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this._layout, this);
    });
  }

  _buildBackdrop() {
    this.bgImage = this.add.image(VIEWPORT.centerX, VIEWPORT.centerY, 'village_world_bg').setDepth(0);
    fitCoverSprite(this.bgImage, VIEWPORT.width, VIEWPORT.height, 1.02);
    this._rebuildMotes();
  }

  _rebuildMotes() {
    if (this.motes) {
      this.motes.destroy();
      this.motes = null;
    }
    this.motes = this.add
      .particles(0, 0, ASSET_KEYS.mote, {
        x: { min: 20, max: Math.max(60, VIEWPORT.width - 20) },
        y: { min: 120, max: Math.max(200, VIEWPORT.height - 160) },
        speedX: { min: -10, max: 10 },
        speedY: { min: -18, max: -6 },
        scale: { start: 0.2, end: 0.52 },
        alpha: { start: 0, end: 0.48 },
        lifespan: { min: 4000, max: 6800 },
        frequency: 420,
        quantity: 1,
        blendMode: 'ADD',
      })
      .setDepth(1.5);
  }

  _buildTopBar() {
    // Back button
    const backBtn = this.add.container(VIEWPORT.hudLeft + 58, 58).setDepth(20);
    this.backBtn = backBtn;
    const bBg = this.add.graphics();
    bBg.fillStyle(0x47250b, 0.55);
    bBg.fillRoundedRect(-30, -24, 60, 56, 16);
    bBg.fillStyle(0x592e0f, 1);
    bBg.fillRoundedRect(-30, -28, 60, 56, 16);
    bBg.fillGradientStyle(0xc98443, 0xc98443, 0x995d27, 0x995d27, 1);
    bBg.fillRoundedRect(-27, -25, 54, 50, 14);
    bBg.fillStyle(0xffdfaa, 0.25);
    bBg.fillRoundedRect(-22, -21, 44, 14, 8);
    backBtn.add(bBg);

    const arrow = this.add.graphics();
    arrow.fillStyle(0xfffdf2, 1);
    arrow.fillTriangle(-14, 0, -2, -12, -2, 12);
    arrow.fillRoundedRect(-4, -5, 18, 10, 4);
    backBtn.add(arrow);

    const bHit = this.add.rectangle(0, 0, 68, 64, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    bHit.on('pointerdown', () => this.tweens.add({ targets: backBtn, scale: 0.9, duration: 70, yoyo: true }));
    bHit.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      this.scene.start(this.returnScene);
    });
    backBtn.add(bHit);

    // Center Title Plaque
    const titleSign = this.add.container(VIEWPORT.centerX - 14, 58).setDepth(20);
    this.titleSign = titleSign;
    const sw = 324;
    const sh = 68;
    const sg = this.add.graphics();
    sg.fillStyle(0x3b1e0a, 0.45);
    sg.fillRoundedRect(-sw / 2, -sh / 2 + 6, sw, sh, 16);
    sg.fillStyle(0x522a0d, 1);
    sg.fillRoundedRect(-sw / 2, -sh / 2, sw, sh, 16);
    sg.fillGradientStyle(0xc57f3d, 0xc57f3d, 0x915422, 0x915422, 1);
    sg.fillRoundedRect(-sw / 2 + 4, -sh / 2 + 4, sw - 8, sh - 8, 13);
    sg.fillStyle(0xffe5b8, 0.24);
    sg.fillRoundedRect(-sw / 2 + 14, -sh / 2 + 7, sw - 28, 14, 7);
    titleSign.add(sg);

    const worldTitle = this.add
      .text(0, -10, t('villageWorld.title'), {
        fontFamily: FONTS.ui,
        fontSize: '25px',
        fontStyle: '800',
        color: '#fff8e7',
        stroke: '#522a0d',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    fitText(worldTitle, sw - 28, 15);
    titleSign.add(worldTitle);

    const state = progressStore.getVillageState();
    const crowns = progressStore.getVillageCrownCount();
    const doneSteps = getCompletedWorldSteps(state.buildings);
    const totalSteps = getTotalWorldSteps();

    const worldSub = this.add
      .text(0, 15, t('villageWorld.subtitle', { crowns, total: VILLAGES.length, done: doneSteps, steps: totalSteps }), {
        fontFamily: FONTS.ui,
        fontSize: '13.5px',
        fontStyle: '800',
        color: '#ffebb8',
      })
      .setOrigin(0.5);
    fitText(worldSub, sw - 28, 10);
    titleSign.add(worldSub);

    // Available Stars Badge (Top Right) - carved oak & gold style
    const starBadge = this.add.container(VIEWPORT.hudRight - 90, 58).setDepth(20);
    this.starBadge = starBadge;
    const pg = this.add.graphics();
    pg.fillStyle(0x2d1407, 0.56);
    pg.fillRoundedRect(-60, -21, 130, 44, 22);
    pg.fillStyle(0x5a2810, 0.96);
    pg.fillRoundedRect(-60, -23, 130, 44, 22);
    pg.fillGradientStyle(0x8f4620, 0x8f4620, 0x622b11, 0x622b11, 1);
    pg.fillRoundedRect(-58, -21, 126, 40, 20);
    pg.lineStyle(2.5, 0xffdfad, 0.9);
    pg.strokeRoundedRect(-58, -21, 126, 40, 20);
    starBadge.add(pg);

    starBadge.add(this.add.image(-38, 0, ASSET_KEYS.star).setDisplaySize(38, 38));
    starBadge.add(
      this.add
        .text(18, 0, String(state.availableStars), {
          fontFamily: FONTS.ui,
          fontSize: '23px',
          fontStyle: '800',
          color: '#fff9e6',
          stroke: '#3a1a08',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
    );
  }

  _buildRealmNodes() {
    const state = progressStore.getVillageState();
    const todayKey = getLocalDateKey();
    this.worldGroup = this.add.container(VIEWPORT.centerX - 360, 0).setDepth(6);

    VILLAGES.forEach((v, idx) => {
      const unlocked = progressStore.isVillageUnlocked(v.id);
      const complete = isVillageComplete(v.id, state.buildings);
      const hasCrown = progressStore.hasVillageCrown(v.id);
      const doneSteps = getVillageCompletedSteps(v.id, state.buildings);
      const totalSteps = getVillageTotalSteps(v.id);
      const canBuild = unlocked && !complete && Boolean(getNextAffordableBuildingInVillage(v.id, state.buildings, state.availableStars));
      const giftReady = complete && progressStore.canClaimVillageDailyGift(v.id, todayKey);

      const node = this.add.container(v.mapPos.x, v.mapPos.y);
      this.worldGroup.add(node);

      if (unlocked) {
        const aura = this.add
          .image(0, -10, ASSET_KEYS.glow)
          .setDisplaySize(280, 210)
          .setTint(giftReady ? 0xffdf6b : canBuild ? 0x80ffaa : 0xfff2cc)
          .setAlpha(canBuild || giftReady ? 0.42 : 0.22)
          .setBlendMode('ADD');
        node.add(aura);

        if (canBuild || giftReady) {
          this.tweens.add({
            targets: aura,
            alpha: { from: 0.25, to: 0.58 },
            scale: { from: 0.96, to: 1.07 },
            duration: 950,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      }

      // Artwork: vivid island medallion if unlocked, mysterious silhouette if locked
      const texKey = unlocked ? `village_medallion_${v.id}` : `village_silhouette_${v.id}`;
      const art = this.add.image(0, -10, texKey).setDisplaySize(232, 174);
      node.add(art);

      if (unlocked) {
        this.tweens.add({
          targets: art,
          y: -15,
          duration: 1900 + idx * 180,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      // Newly unlocked celebration burst if arriving right after unlocking
      if (this.newlyUnlockedId === v.id && unlocked) {
        for (let k = 0; k < 10; k += 1) {
          const ang = (Math.PI * 2 * k) / 10;
          const sp = this.add
            .image(v.mapPos.x, v.mapPos.y - 14, ASSET_KEYS.sparkle)
            .setDisplaySize(34, 34)
            .setTint(0xffe670)
            .setBlendMode('ADD')
            .setDepth(24);
          this.worldGroup.add(sp);
          this.tweens.add({
            targets: sp,
            x: v.mapPos.x + Math.cos(ang) * 115,
            y: v.mapPos.y - 14 + Math.sin(ang) * 95,
            alpha: 0,
            scale: 0.2,
            duration: 720,
            ease: 'Cubic.easeOut',
            onComplete: () => sp.destroy(),
          });
        }
      }

      // Crown floating above completed villages
      if (complete || hasCrown) {
        const crown = this.add.image(0, -100, `village_crown_${v.id}`).setDisplaySize(54, 54);
        node.add(crown);
        this.tweens.add({
          targets: crown,
          y: -106,
          duration: 1200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      } else if (!unlocked) {
        // Subtle padlock resting gently on the misty island silhouette
        const lock = this.add.image(0, -24, ASSET_KEYS.padlock).setDisplaySize(40, 40).setAlpha(0.84);
        node.add(lock);
      }

      // Compute unlock progress for locked kingdoms from previous village
      const prevVillage = idx > 0 ? VILLAGES[idx - 1] : null;
      const prevDone = prevVillage ? getVillageCompletedSteps(prevVillage.id, state.buildings) : 0;
      const prevTotal = prevVillage ? getVillageTotalSteps(prevVillage.id) : 1;
      const barRatio = unlocked ? (totalSteps > 0 ? doneSteps / totalSteps : 0) : prevTotal > 0 ? prevDone / prevTotal : 0;

      // Carved oak & gold Nameplate Banner below medallion
      const pw = 238;
      const ph = 70;
      const plaque = this.add.graphics();
      plaque.fillStyle(0x1a0e05, 0.56);
      plaque.fillRoundedRect(-pw / 2, 58, pw, ph, 16);
      plaque.fillStyle(unlocked ? 0x522a0d : 0x3f2a19, 1);
      plaque.fillRoundedRect(-pw / 2, 53, pw, ph, 15);
      plaque.fillGradientStyle(
        unlocked ? 0x9c6231 : 0x624d3b,
        unlocked ? 0x9c6231 : 0x624d3b,
        unlocked ? 0x70421c : 0x453427,
        unlocked ? 0x70421c : 0x453427,
        1
      );
      plaque.fillRoundedRect(-pw / 2 + 3, 56, pw - 6, ph - 6, 13);
      plaque.fillStyle(unlocked ? 0xfbf1de : 0xe9e1d5, unlocked ? 1 : 0.94);
      plaque.fillRoundedRect(-pw / 2 + 7, 60, pw - 14, ph - 14, 10);
      plaque.lineStyle(2, unlocked ? 0xffdfad : 0xd3c1a2, 0.9);
      plaque.strokeRoundedRect(-pw / 2 + 3, 56, pw - 6, ph - 6, 13);
      node.add(plaque);

      const vName = getVillageField(v.id, 'name', v.name);
      const nodeTitle = this.add
        .text(0, 74, vName, {
          fontFamily: FONTS.display,
          fontSize: '19px',
          fontStyle: '700',
          color: unlocked ? '#44220a' : '#4a3d33',
        })
        .setOrigin(0.5);
      fitText(nodeTitle, pw - 26, 13);
      node.add(nodeTitle);

      let subText = t('villageWorld.completePrev');
      let subColor = '#6e5844';
      if (!unlocked && prevVillage) {
        const prevName = getVillageField(prevVillage.id, 'name', prevVillage.name);
        subText = t('villageWorld.prevProgress', { name: prevName, done: prevDone, total: prevTotal });
      } else if (unlocked) {
        if (giftReady) {
          subText = t('villageWorld.giftReady');
          subColor = '#b85a00';
        } else if (complete) {
          subText = t('villageWorld.completeVisit');
          subColor = '#1d7d3f';
        } else if (canBuild) {
          subText = t('villageWorld.readyToBuild', { done: doneSteps, total: totalSteps });
          subColor = '#1d7d3f';
        } else {
          subText = t('villageWorld.restoredProgress', { done: doneSteps, total: totalSteps });
          subColor = '#7d522a';
        }
      }

      const nodeSub = this.add
        .text(0, 95, subText, {
          fontFamily: FONTS.ui,
          fontSize: '12.5px',
          fontStyle: '800',
          color: subColor,
        })
        .setOrigin(0.5);
      fitText(nodeSub, pw - 24, 10);
      node.add(nodeSub);

      // Compact wood-rimmed progress bar along bottom of plaque
      const barW = pw - 42;
      const barH = 8;
      const barY = 109;
      const pb = this.add.graphics();
      pb.fillStyle(unlocked ? 0xd9c29c : 0xcabfaf, 1);
      pb.fillRoundedRect(-barW / 2, barY - barH / 2, barW, barH, 4);
      const fillW = Math.max(0, Math.min(barW, Math.round(barW * barRatio)));
      if (fillW > 0) {
        pb.fillStyle(complete ? 0x26b557 : unlocked ? 0xf2b42c : 0x7c97b3, 1);
        pb.fillRoundedRect(-barW / 2, barY - barH / 2, Math.max(8, fillW), barH, 4);
      }
      pb.lineStyle(1.5, 0x6b4522, 0.5);
      pb.strokeRoundedRect(-barW / 2, barY - barH / 2, barW, barH, 4);
      node.add(pb);

      // Bouncing Daily Free Gift Chest badge cleanly offset so it never overlaps crown or plaque
      if (giftReady) {
        const chestBadge = this.add.container(98, -62);
        const cGlow = this.add
          .image(0, 0, ASSET_KEYS.glow)
          .setDisplaySize(86, 86)
          .setTint(0xffe066)
          .setAlpha(0.55)
          .setBlendMode('ADD');
        chestBadge.add(cGlow);

        const cg = this.add.graphics();
        cg.fillStyle(0x4a260c, 1);
        cg.fillCircle(0, 2, 27);
        cg.fillStyle(0xffdf6b, 1);
        cg.fillCircle(0, 0, 26);
        cg.lineStyle(3, 0x6b3204, 1);
        cg.strokeCircle(0, 0, 26);
        chestBadge.add(cg);
        chestBadge.add(this.add.image(0, -1, 'icon_gift_chest').setDisplaySize(36, 38));
        node.add(chestBadge);

        this.tweens.add({
          targets: chestBadge,
          scale: { from: 0.94, to: 1.09 },
          duration: 680,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      // Interactive hitbox
      const hit = this.add
        .rectangle(0, 12, 238, 224, 0x000000, 0.001)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        this.tweens.add({ targets: node, scale: 0.94, duration: 70 });
      });
      hit.on('pointerout', () => {
        this.tweens.add({ targets: node, scale: 1, duration: 90 });
      });
      hit.on('pointerup', () => {
        this.tweens.add({ targets: node, scale: 1, duration: 90 });
        this.soundMgr.unlock();
        if (!unlocked) {
          this.soundMgr.playInvalid();
          this.tweens.add({
            targets: node,
            x: v.mapPos.x + 8,
            duration: 55,
            yoyo: true,
            repeat: 2,
          });
          const sil = getVillageField(v.id, 'silhouetteHint', v.silhouetteHint);
          const lockH = getVillageField(v.id, 'lockedHint', v.lockedHint);
          this._luluSay(`${sil} ${lockH}`, 'curious', true);
          return;
        }
        this.soundMgr.playSelect();
        progressStore.setActiveVillageId(v.id);
        this.scene.start('VillageScene', {
          villageId: v.id,
          returnScene: 'VillageWorldScene',
        });
      });
      node.add(hit);
    });
  }

  _buildLuluStrip() {
    const luluY = 1172;
    const container = this.add.container(VIEWPORT.centerX - 360, VIEWPORT.height - 1280).setDepth(22);
    this.luluGroup = container;

    const bx = 194;
    const by = luluY - 64;
    const bw = 500;
    const bh = 128;

    const bubble = this.add.graphics();
    bubble.fillStyle(0x3b1f0b, 0.48);
    bubble.fillRoundedRect(bx, by + 8, bw, bh, 22);
    bubble.fillStyle(0x522a0d, 1);
    bubble.fillRoundedRect(bx, by, bw, bh, 22);
    bubble.fillStyle(0xfdf5e6, 1);
    bubble.fillRoundedRect(bx + 5, by + 5, bw - 10, bh - 10, 18);
    bubble.lineStyle(2, 0xd8b884, 0.9);
    bubble.strokeRoundedRect(bx + 9, by + 9, bw - 18, bh - 18, 15);
    bubble.fillStyle(0xfdf5e6, 1);
    bubble.fillTriangle(bx + 6, by + 54, bx - 16, by + 68, bx + 6, by + 82);
    container.add(bubble);

    const rtl = isRtl();
    const luluNameTxt = this.add
      .text(rtl ? bx + bw - 22 : bx + 22, by + 23, t('villageWorld.luluGuide'), {
        fontFamily: FONTS.ui,
        fontSize: '14px',
        fontStyle: '800',
        color: '#207a42',
      })
      .setOrigin(rtl ? 1 : 0, 0.5);
    fitText(luluNameTxt, bw - 44, 11);
    container.add(luluNameTxt);

    this.luluSpeechText = this.add
      .text(rtl ? bx + bw - 22 : bx + 22, by + 72, '', {
        fontFamily: FONTS.ui,
        fontSize: '17px',
        fontStyle: '700',
        color: '#3f220a',
        wordWrap: { width: bw - 42 },
        lineSpacing: 4,
      })
      .setOrigin(rtl ? 1 : 0, 0.5);
    container.add(this.luluSpeechText);

    this.luluSprite = this.add
      .image(98, luluY, 'lulu_happy')
      .setDisplaySize(156, 172)
      .setInteractive({ useHandCursor: true });
    container.add(this.luluSprite);

    this.tweens.add({
      targets: this.luluSprite,
      y: luluY - 6,
      duration: 1450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.luluSprite.on('pointerup', () => {
      this.soundMgr.unlock();
      this.soundMgr.playSelect();
      const lines = tList('village.luluLines.tapChatter');
      const source = lines.length > 0 ? lines : LULU_LINES.tapChatter;
      const line = source[this.chatterIndex % source.length];
      this.chatterIndex += 1;
      this._luluSay(line, 'curious', true);
    });
  }

  _luluSay(text, expression = 'happy', hop = false) {
    if (this.luluSprite) {
      this.luluSprite.setTexture(`lulu_${expression}`);
      if (hop) {
        this.tweens.add({
          targets: this.luluSprite,
          scaleX: (156 / 200) * 1.09,
          scaleY: (172 / 220) * 1.09,
          duration: 120,
          yoyo: true,
          ease: 'Back.easeOut',
        });
      }
    }
    if (this.luluSpeechText) {
      this.luluSpeechText.setText(text).setAlpha(0);
      this.tweens.add({
        targets: this.luluSpeechText,
        alpha: 1,
        duration: 180,
      });
    }
  }

  _layout() {
    const w = VIEWPORT.width;
    const h = VIEWPORT.height;
    const cx = VIEWPORT.centerX;

    fitCoverSprite(this.bgImage, w, h, 1.02);
    this._rebuildMotes();

    const topY = VIEWPORT.safeTop + 56;
    if (this.backBtn) this.backBtn.setPosition(VIEWPORT.hudLeft + 58, topY);
    if (this.titleSign) this.titleSign.setPosition(cx - 14, topY);
    if (this.starBadge) this.starBadge.setPosition(VIEWPORT.hudRight - 90, topY);

    if (this.worldGroup) {
      const availTop = topY + 46;
      const availBot = h - VIEWPORT.safeBottom - 196;
      const availH = Math.max(680, availBot - availTop);
      const fit = Math.min(1, availH / 890);
      const worldCenterOffset = Math.round(availTop + availH / 2 - 665 * fit);
      this.worldGroup.setScale(fit);
      this.worldGroup.setPosition(cx - Math.round(360 * fit), worldCenterOffset);
    }
    if (this.luluGroup) {
      this.luluGroup.setPosition(cx - 360, h - VIEWPORT.safeBottom - 1280);
    }
  }

  _setInitialSpeech() {
    const giftCount = progressStore.getAvailableVillageGiftCount();
    if (this.newlyUnlockedId) {
      const unlockedV = VILLAGES.find((v) => v.id === this.newlyUnlockedId);
      if (unlockedV) {
        this._luluSay(
          t('villageWorld.unlockedSpeech', { name: getVillageField(unlockedV.id, 'name', unlockedV.name) }),
          'excited',
          true
        );
        return;
      }
    }
    if (giftCount > 0) {
      this._luluSay(
        t('villageWorld.giftsWaitingSpeech', { n: giftCount }),
        'excited',
        true
      );
      return;
    }
    this._luluSay(t('village.luluLines.worldIntro'), 'happy', false);
  }
}
