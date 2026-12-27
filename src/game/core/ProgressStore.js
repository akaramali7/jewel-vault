/**
 * Persistent single-player progress store backed by localStorage.
 * Stores unlocked frontier, best stars (1-3), and best score per level.
 */

import { getLocalDateKey, getYesterdayDateKey } from '../config/dailyConfig.js';
import {
  getActiveVillageId,
  getNextVillage,
  getVillageById,
  isVillageComplete,
  VILLAGES,
} from '../config/villageConfig.js';

const STORAGE_KEY = 'jewel_vault_progress_v1';

export const MAX_LIVES = 5;
export const LIFE_REFILL_MS = 30 * 60 * 1000; // 30 minutes per heart
export const MAP_CHEST_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

const MAP_CHEST_REWARDS_BY_LEVEL = {
  10: { hammer: 1, shuffle: 0, freeSwap: 0, hearts: 1 },
  20: { hammer: 0, shuffle: 1, freeSwap: 1, hearts: 1 },
  30: { hammer: 1, shuffle: 1, freeSwap: 0, hearts: 1 },
  40: { hammer: 1, shuffle: 0, freeSwap: 1, hearts: 1 },
  50: { hammer: 1, shuffle: 1, freeSwap: 1, hearts: 1 },
  60: { hammer: 2, shuffle: 1, freeSwap: 0, hearts: 1 },
  70: { hammer: 1, shuffle: 2, freeSwap: 1, hearts: 1 },
  80: { hammer: 2, shuffle: 1, freeSwap: 1, hearts: 1 },
  90: { hammer: 2, shuffle: 2, freeSwap: 1, hearts: 1 },
  100: { hammer: 2, shuffle: 2, freeSwap: 2, hearts: 1 },
};

export function getMapChestRewards(levelId) {
  const base = MAP_CHEST_REWARDS_BY_LEVEL[levelId] || MAP_CHEST_REWARDS_BY_LEVEL[10];
  return { ...base };
}

export const MAX_UNLIMITED_HEARTS_MS = 24 * 60 * 60 * 1000; // sanity cap (24h)

export function formatLifeCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DEFAULT_LIVES = {
  count: MAX_LIVES,
  nextRefillAt: null,
  unlimitedUntil: null,
};

const DEFAULT_BOOSTERS = {
  hammer: 2,
  shuffle: 2,
  freeSwap: 2,
  lineLaser: 0,
  bomb: 0,
  colorOrb: 0,
};

const DEFAULT_VILLAGE = {
  starsSpent: 0,
  buildings: {},
  greetedIntro: false,
  unlockedVillages: ['forest'],
  celebrated: {},
  crowns: {},
  dailyGiftsClaimed: {},
  activeVillageId: 'forest',
};

const DEFAULT_DAILY = {
  streak: 0,
  bestStreak: 0,
  lastCompletedDate: null,
  completedDates: [],
  bonusStars: 0,
};

const DEFAULT_STATE = {
  unlockedMax: 1,
  starsByLevel: {},
  bestScoreByLevel: {},
  boosters: { ...DEFAULT_BOOSTERS },
  tutorialsSeen: {},
  village: {
    ...DEFAULT_VILLAGE,
    buildings: {},
    unlockedVillages: ['forest'],
    celebrated: {},
    crowns: {},
    dailyGiftsClaimed: {},
  },
  daily: { ...DEFAULT_DAILY, completedDates: [] },
  lives: { ...DEFAULT_LIVES },
  claimedChests: {},
};

function sanitizeVillageState(rawVillage = {}) {
  const buildings = {};
  if (rawVillage.buildings && typeof rawVillage.buildings === 'object') {
    Object.entries(rawVillage.buildings).forEach(([k, v]) => {
      buildings[k] = Math.max(0, Math.min(3, Number(v) || 0));
    });
  }

  const unlockedSet = new Set(['forest']);
  if (Array.isArray(rawVillage.unlockedVillages)) {
    rawVillage.unlockedVillages.forEach((id) => {
      if (VILLAGES.some((v) => v.id === id)) unlockedSet.add(id);
    });
  }
  // Automatically ensure sequential unlocks if an earlier village is complete
  for (let i = 0; i < VILLAGES.length - 1; i += 1) {
    if (isVillageComplete(VILLAGES[i].id, buildings)) {
      unlockedSet.add(VILLAGES[i + 1].id);
    }
  }

  const celebrated = {};
  if (rawVillage.celebrated && typeof rawVillage.celebrated === 'object') {
    Object.entries(rawVillage.celebrated).forEach(([k, v]) => {
      if (v) celebrated[k] = true;
    });
  }

  const crowns = {};
  if (rawVillage.crowns && typeof rawVillage.crowns === 'object') {
    Object.entries(rawVillage.crowns).forEach(([k, v]) => {
      if (v) crowns[k] = true;
    });
  }

  const dailyGiftsClaimed = {};
  if (rawVillage.dailyGiftsClaimed && typeof rawVillage.dailyGiftsClaimed === 'object') {
    Object.entries(rawVillage.dailyGiftsClaimed).forEach(([k, v]) => {
      if (typeof v === 'string') dailyGiftsClaimed[k] = v;
    });
  }

  const unlockedVillages = VILLAGES.map((v) => v.id).filter((id) => unlockedSet.has(id));
  const rawActive = typeof rawVillage.activeVillageId === 'string' ? rawVillage.activeVillageId : '';
  const activeVillageId = unlockedSet.has(rawActive)
    ? rawActive
    : getActiveVillageId(buildings, unlockedVillages);

  return {
    starsSpent: Math.max(0, Number(rawVillage.starsSpent) || 0),
    buildings,
    greetedIntro: Boolean(rawVillage.greetedIntro),
    unlockedVillages,
    celebrated,
    crowns,
    dailyGiftsClaimed,
    activeVillageId,
  };
}

export class ProgressStore {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          return {
            ...DEFAULT_STATE,
            starsByLevel: {},
            bestScoreByLevel: {},
            boosters: { ...DEFAULT_BOOSTERS },
            tutorialsSeen: {},
            village: sanitizeVillageState(),
            daily: { ...DEFAULT_DAILY, completedDates: [] },
            lives: { ...DEFAULT_LIVES },
            claimedChests: {},
          };
        }
        const parsed = JSON.parse(raw);
        const rawBoosters = parsed.boosters && typeof parsed.boosters === 'object' ? parsed.boosters : null;
        const boosters = rawBoosters
          ? {
              hammer: Math.max(0, Number(rawBoosters.hammer) || 0),
              shuffle: Math.max(0, Number(rawBoosters.shuffle) || 0),
              freeSwap: Math.max(0, Number(rawBoosters.freeSwap) || 0),
              lineLaser: Math.max(0, Number(rawBoosters.lineLaser) || 0),
              bomb: Math.max(0, Number(rawBoosters.bomb) || 0),
              colorOrb: Math.max(0, Number(rawBoosters.colorOrb) || 0),
            }
          : { ...DEFAULT_BOOSTERS };
        const tutorialsSeen =
          parsed.tutorialsSeen && typeof parsed.tutorialsSeen === 'object'
            ? { ...parsed.tutorialsSeen }
            : {};

        const village = sanitizeVillageState(
          parsed.village && typeof parsed.village === 'object' ? parsed.village : {}
        );

        const rawDaily = parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {};
        const completedDates = Array.isArray(rawDaily.completedDates)
          ? rawDaily.completedDates.filter((d) => typeof d === 'string').slice(-60)
          : [];
        const daily = {
          streak: Math.max(0, Number(rawDaily.streak) || 0),
          bestStreak: Math.max(0, Number(rawDaily.bestStreak) || 0),
          lastCompletedDate: typeof rawDaily.lastCompletedDate === 'string' ? rawDaily.lastCompletedDate : null,
          completedDates,
          bonusStars: Math.max(0, Number(rawDaily.bonusStars) || 0),
        };

        const rawLives = parsed.lives && typeof parsed.lives === 'object' ? parsed.lives : null;
        const rawCount = rawLives && Number.isFinite(Number(rawLives.count))
          ? Math.max(0, Math.min(MAX_LIVES, Math.floor(Number(rawLives.count))))
          : MAX_LIVES;
        const rawNext =
          rawLives && typeof rawLives.nextRefillAt === 'number' && Number.isFinite(rawLives.nextRefillAt)
            ? rawLives.nextRefillAt
            : null;
        const rawUnlimited =
          rawLives && typeof rawLives.unlimitedUntil === 'number' && Number.isFinite(rawLives.unlimitedUntil) && rawLives.unlimitedUntil > 0
            ? rawLives.unlimitedUntil
            : null;
        const lives = {
          count: rawCount,
          nextRefillAt: rawCount >= MAX_LIVES ? null : rawNext,
          unlimitedUntil: rawUnlimited,
        };

        const claimedChests = {};
        if (parsed.claimedChests && typeof parsed.claimedChests === 'object') {
          Object.entries(parsed.claimedChests).forEach(([k, v]) => {
            if (v) claimedChests[k] = true;
          });
        }

        return {
          unlockedMax: Math.max(1, Math.min(100, Number(parsed.unlockedMax) || 1)),
          starsByLevel: parsed.starsByLevel && typeof parsed.starsByLevel === 'object' ? { ...parsed.starsByLevel } : {},
          bestScoreByLevel:
            parsed.bestScoreByLevel && typeof parsed.bestScoreByLevel === 'object' ? { ...parsed.bestScoreByLevel } : {},
          boosters,
          tutorialsSeen,
          village,
          daily,
          lives,
          claimedChests,
        };
      } catch {
        return {
          ...DEFAULT_STATE,
          starsByLevel: {},
          bestScoreByLevel: {},
          boosters: { ...DEFAULT_BOOSTERS },
          tutorialsSeen: {},
          village: sanitizeVillageState(),
          daily: { ...DEFAULT_DAILY, completedDates: [] },
          lives: { ...DEFAULT_LIVES },
          claimedChests: {},
        };
      }
    }

  _save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage errors inside restricted environments
    }
  }

  /* =========================================================
   * Lives (Hearts) System — timestamp-based offline refill
   * ======================================================= */

  _syncLives(now = Date.now()) {
    if (!this.data.lives || typeof this.data.lives !== 'object') {
      this.data.lives = { ...DEFAULT_LIVES };
      this._save();
      return;
    }

    const lives = this.data.lives;
    let changed = false;

    if (!Number.isFinite(Number(lives.count))) {
      lives.count = MAX_LIVES;
      changed = true;
    }
    if (lives.count > MAX_LIVES) {
      lives.count = MAX_LIVES;
      changed = true;
    }
    if (lives.count < 0) {
      lives.count = 0;
      changed = true;
    }

    if (lives.unlimitedUntil !== null && lives.unlimitedUntil !== undefined) {
      if (typeof lives.unlimitedUntil !== 'number' || !Number.isFinite(lives.unlimitedUntil) || lives.unlimitedUntil <= now) {
        lives.unlimitedUntil = null;
        changed = true;
      } else {
        if (lives.unlimitedUntil > now + MAX_UNLIMITED_HEARTS_MS) {
          lives.unlimitedUntil = now + MAX_UNLIMITED_HEARTS_MS;
          changed = true;
        }
        if (lives.count !== MAX_LIVES) {
          lives.count = MAX_LIVES;
          changed = true;
        }
        if (lives.nextRefillAt !== null) {
          lives.nextRefillAt = null;
          changed = true;
        }
      }
    }

    if (lives.count >= MAX_LIVES) {
      if (lives.nextRefillAt !== null) {
        lives.nextRefillAt = null;
        changed = true;
      }
    } else {
      if (typeof lives.nextRefillAt !== 'number' || !Number.isFinite(lives.nextRefillAt) || lives.nextRefillAt <= 0) {
        lives.nextRefillAt = now + LIFE_REFILL_MS;
        changed = true;
      } else if (lives.nextRefillAt > now + MAX_LIVES * LIFE_REFILL_MS) {
        // Guard against clock jumping backwards dramatically
        lives.nextRefillAt = now + LIFE_REFILL_MS;
        changed = true;
      } else if (now >= lives.nextRefillAt) {
        const gained = Math.floor((now - lives.nextRefillAt) / LIFE_REFILL_MS) + 1;
        lives.count = Math.min(MAX_LIVES, lives.count + gained);
        lives.nextRefillAt =
          lives.count >= MAX_LIVES ? null : lives.nextRefillAt + gained * LIFE_REFILL_MS;
        changed = true;
      }
    }

    if (changed) {
      this._save();
    }
  }

  getLivesState(now = Date.now()) {
    this._syncLives(now);
    const { count, nextRefillAt, unlimitedUntil } = this.data.lives;
    const isUnlimited = typeof unlimitedUntil === 'number' && unlimitedUntil > now;
    const unlimitedMsLeft = isUnlimited ? Math.max(0, unlimitedUntil - now) : 0;
    const isFull = isUnlimited || count >= MAX_LIVES;
    const msUntilNext = isFull || !nextRefillAt ? 0 : Math.max(0, nextRefillAt - now);
    const unlimitedLabel = isUnlimited ? formatLifeCountdown(unlimitedMsLeft) : '';
    return {
      count: isUnlimited ? MAX_LIVES : count,
      max: MAX_LIVES,
      isFull,
      isUnlimited,
      unlimitedUntil: isUnlimited ? unlimitedUntil : null,
      unlimitedMsLeft,
      unlimitedLabel,
      nextRefillAt,
      msUntilNext,
      label: isUnlimited ? unlimitedLabel : isFull ? 'FULL' : formatLifeCountdown(msUntilNext),
    };
  }

  getLivesCount(now = Date.now()) {
    return this.getLivesState(now).count;
  }

  hasLives(now = Date.now()) {
    const state = this.getLivesState(now);
    return state.isUnlimited || state.count > 0;
  }

  loseLife(now = Date.now()) {
    this._syncLives(now);
    const lives = this.data.lives;
    if (typeof lives.unlimitedUntil === 'number' && lives.unlimitedUntil > now) {
      return this.getLivesState(now);
    }
    if (lives.count > 0) {
      const wasFull = lives.count >= MAX_LIVES;
      lives.count -= 1;
      if (wasFull || !lives.nextRefillAt) {
        lives.nextRefillAt = now + LIFE_REFILL_MS;
      }
      this._save();
    }
    return this.getLivesState(now);
  }

  refundLife(now = Date.now()) {
    this._syncLives(now);
    const lives = this.data.lives;
    if (lives.count < MAX_LIVES) {
      lives.count += 1;
      if (lives.count >= MAX_LIVES) {
        lives.nextRefillAt = null;
      }
      this._save();
    }
    return this.getLivesState(now);
  }

  grantLives(amount = 1, now = Date.now()) {
    this._syncLives(now);
    const lives = this.data.lives;
    const before = lives.count;
    const add = Math.max(0, Math.floor(Number(amount) || 0));
    if (add > 0 && lives.count < MAX_LIVES) {
      lives.count = Math.min(MAX_LIVES, lives.count + add);
      if (lives.count >= MAX_LIVES) {
        lives.nextRefillAt = null;
      }
      this._save();
    }
    return { added: lives.count - before, state: this.getLivesState(now) };
  }

  refillLivesFull(now = Date.now()) {
    this._syncLives(now);
    const lives = this.data.lives;
    lives.count = MAX_LIVES;
    lives.nextRefillAt = null;
    this._save();
    return this.getLivesState(now);
  }

  grantUnlimitedLives(durationMs = 60 * 60 * 1000, now = Date.now()) {
    this._syncLives(now);
    const lives = this.data.lives;
    const safeDuration = Math.max(60 * 1000, Math.min(MAX_UNLIMITED_HEARTS_MS, Math.floor(Number(durationMs) || 60 * 60 * 1000)));
    const base = typeof lives.unlimitedUntil === 'number' && lives.unlimitedUntil > now ? lives.unlimitedUntil : now;
    lives.unlimitedUntil = Math.min(now + MAX_UNLIMITED_HEARTS_MS, base + safeDuration);
    lives.count = MAX_LIVES;
    lives.nextRefillAt = null;
    this._save();
    return this.getLivesState(now);
  }

  /* =========================================================
   * Map Milestone Chests (Lv 10, 20, ..., 100)
   * ======================================================= */

  isChestClaimed(levelId) {
    return Boolean(this.data.claimedChests && this.data.claimedChests[levelId]);
  }

  isChestUnlocked(levelId) {
    return this.getStars(levelId) > 0 || this.getUnlockedMax() > levelId;
  }

  getChestState(levelId) {
    if (this.isChestClaimed(levelId)) return 'opened';
    if (this.isChestUnlocked(levelId)) return 'ready';
    return 'locked';
  }

  claimMapChest(levelId, now = Date.now()) {
    if (!MAP_CHEST_LEVELS.includes(levelId)) {
      return { ok: false, reason: 'invalid_chest' };
    }
    if (!this.isChestUnlocked(levelId)) {
      return { ok: false, reason: 'locked' };
    }
    if (this.isChestClaimed(levelId)) {
      return { ok: false, reason: 'already_claimed' };
    }

    if (!this.data.claimedChests) this.data.claimedChests = {};
    this.data.claimedChests[levelId] = true;

    const rewards = getMapChestRewards(levelId);
    ['hammer', 'shuffle', 'freeSwap'].forEach((bKey) => {
      const qty = Math.max(0, Number(rewards[bKey]) || 0);
      if (qty > 0 && bKey in this.data.boosters) {
        this.data.boosters[bKey] = Math.max(0, (Number(this.data.boosters[bKey]) || 0) + qty);
      }
    });

    const heartRes = this.grantLives(rewards.hearts || 1, now);
    this._save();

    return {
      ok: true,
      levelId,
      rewards,
      heartAdded: heartRes.added,
      livesState: heartRes.state,
    };
  }

  getUnlockedMax() {
    return this.data.unlockedMax;
  }

  isUnlocked(levelId) {
    return levelId >= 1 && levelId <= this.data.unlockedMax;
  }

  getStars(levelId) {
    return Number(this.data.starsByLevel[levelId]) || 0;
  }

  getBestScore(levelId) {
    return Number(this.data.bestScoreByLevel[levelId]) || 0;
  }

  getTotalStars() {
    return Object.values(this.data.starsByLevel).reduce((sum, s) => sum + (Number(s) || 0), 0);
  }

  getBoosters() {
    return { ...this.data.boosters };
  }

  getBoosterCount(key) {
    return Math.max(0, Number(this.data.boosters[key]) || 0);
  }

  addBooster(key, amount = 1) {
    if (!(key in this.data.boosters)) return;
    this.data.boosters[key] = Math.max(0, this.data.boosters[key] + amount);
    this._save();
  }

  consumeBooster(key) {
    if (this.getBoosterCount(key) <= 0) return false;
    this.data.boosters[key] -= 1;
    this._save();
    return true;
  }

  recordWin(levelId, score, stars, totalLevels = 100) {
    const clampedStars = Math.max(1, Math.min(3, Math.round(stars)));
    const prevStars = this.getStars(levelId);
    const isFirstWin = prevStars === 0;
    const starsImproved = clampedStars > prevStars;
    if (starsImproved) {
      this.data.starsByLevel[levelId] = clampedStars;
    }

    const prevBest = this.getBestScore(levelId);
    if (score > prevBest) {
      this.data.bestScoreByLevel[levelId] = Math.round(score);
    }

    if (levelId >= this.data.unlockedMax && levelId < totalLevels) {
      this.data.unlockedMax = levelId + 1;
    }

    // Free booster rewards on first win, star improvements, 3-star clears, or milestone levels
    const earnedBoosters = [];
    const order = ['hammer', 'shuffle', 'freeSwap'];
    if (isFirstWin || starsImproved || clampedStars >= 3 || levelId % 5 === 0) {
      const rewardKey = order[(levelId - 1) % order.length];
      this.data.boosters[rewardKey] += 1;
      earnedBoosters.push(rewardKey);
    }
    if (isFirstWin && levelId % 10 === 0) {
      const bonusKey = order[levelId % order.length];
      this.data.boosters[bonusKey] += 1;
      earnedBoosters.push(bonusKey);
    }

    this._save();
    return earnedBoosters;
  }

  /* =========================================================
   * Jewel Village Journey Meta-Game Persistence
   * ======================================================= */

  getTotalLifetimeStars() {
    return this.getTotalStars() + (this.data.daily?.bonusStars || 0);
  }

  getStarsSpent() {
    return Math.max(0, Number(this.data.village?.starsSpent) || 0);
  }

  getAvailableVillageStars() {
    return Math.max(0, this.getTotalLifetimeStars() - this.getStarsSpent());
  }

  getBuildingStage(buildingId) {
    return Math.max(0, Math.min(3, Number(this.data.village?.buildings?.[buildingId]) || 0));
  }

  isVillageUnlocked(villageId) {
    return (this.data.village?.unlockedVillages || ['forest']).includes(villageId);
  }

  getActiveVillageId() {
    const id = this.data.village?.activeVillageId;
    if (id && this.isVillageUnlocked(id)) return id;
    return getActiveVillageId(this.data.village?.buildings, this.data.village?.unlockedVillages);
  }

  setActiveVillageId(villageId) {
    if (!this.isVillageUnlocked(villageId)) return;
    if (!this.data.village) this.data.village = sanitizeVillageState();
    this.data.village.activeVillageId = villageId;
    this._save();
  }

  getVillageCrownCount() {
    return VILLAGES.filter((v) => Boolean(this.data.village?.crowns?.[v.id])).length;
  }

  hasVillageCrown(villageId) {
    return Boolean(this.data.village?.crowns?.[villageId]);
  }

  isVillageCelebrated(villageId) {
    return Boolean(this.data.village?.celebrated?.[villageId]);
  }

  canClaimVillageDailyGift(villageId, todayKey = getLocalDateKey()) {
    if (!isVillageComplete(villageId, this.data.village?.buildings)) return false;
    return this.data.village?.dailyGiftsClaimed?.[villageId] !== todayKey;
  }

  getAvailableVillageGiftCount(todayKey = getLocalDateKey()) {
    return VILLAGES.filter((v) => this.canClaimVillageDailyGift(v.id, todayKey)).length;
  }

  claimVillageDailyGift(villageId, todayKey = getLocalDateKey()) {
    if (!this.canClaimVillageDailyGift(villageId, todayKey)) {
      return { ok: false, reason: 'already_claimed' };
    }
    const village = getVillageById(villageId);
    const gift = village.dailyGift || { boosters: ['hammer'], stars: 1 };
    if (!this.data.village) this.data.village = sanitizeVillageState();
    if (!this.data.village.dailyGiftsClaimed) this.data.village.dailyGiftsClaimed = {};
    this.data.village.dailyGiftsClaimed[villageId] = todayKey;

    const starsEarned = Math.max(0, Number(gift.stars) || 0);
    if (starsEarned > 0) {
      if (!this.data.daily) this.data.daily = { ...DEFAULT_DAILY, completedDates: [] };
      this.data.daily.bonusStars = (this.data.daily.bonusStars || 0) + starsEarned;
    }

    const boostersEarned = [];
    if (Array.isArray(gift.boosters)) {
      gift.boosters.forEach((bKey) => {
        if (bKey in this.data.boosters) {
          this.data.boosters[bKey] += 1;
          boostersEarned.push(bKey);
        }
      });
    }

    this._save();
    return {
      ok: true,
      starsEarned,
      boostersEarned,
      availableStars: this.getAvailableVillageStars(),
      label: gift.label,
      luluLine: gift.luluLine,
    };
  }

  claimVillageCompletionReward(villageId) {
    if (!this.data.village) this.data.village = sanitizeVillageState();
    if (!isVillageComplete(villageId, this.data.village.buildings)) {
      return { ok: false, reason: 'not_complete' };
    }
    if (this.data.village.celebrated?.[villageId]) {
      return { ok: false, reason: 'already_celebrated' };
    }

    const village = getVillageById(villageId);
    if (!this.data.village.celebrated) this.data.village.celebrated = {};
    if (!this.data.village.crowns) this.data.village.crowns = {};
    this.data.village.celebrated[villageId] = true;
    this.data.village.crowns[villageId] = true;

    const next = getNextVillage(villageId);
    if (next && !this.data.village.unlockedVillages.includes(next.id)) {
      this.data.village.unlockedVillages.push(next.id);
    }

    const reward = village.completionReward || { boosters: ['hammer', 'shuffle', 'freeSwap'], bonusStars: 0 };
    const boostersEarned = [];
    (reward.boosters || []).forEach((bKey) => {
      if (bKey in this.data.boosters) {
        this.data.boosters[bKey] += 1;
        boostersEarned.push(bKey);
      }
    });

    const bonusStars = Math.max(0, Number(reward.bonusStars) || 0);
    if (bonusStars > 0) {
      if (!this.data.daily) this.data.daily = { ...DEFAULT_DAILY, completedDates: [] };
      this.data.daily.bonusStars = (this.data.daily.bonusStars || 0) + bonusStars;
    }

    // Also record today's gift date only if they hadn't already received a daily gift — leave daily gift claimable tomorrow or today!
    this._save();
    return {
      ok: true,
      village,
      nextVillage: next,
      crownName: village.crownName,
      boostersEarned,
      bonusStars,
      availableStars: this.getAvailableVillageStars(),
    };
  }

  getVillageState() {
    if (!this.data.village) this.data.village = sanitizeVillageState();
    return {
      starsSpent: this.getStarsSpent(),
      availableStars: this.getAvailableVillageStars(),
      buildings: { ...(this.data.village.buildings || {}) },
      greetedIntro: Boolean(this.data.village.greetedIntro),
      unlockedVillages: [...(this.data.village.unlockedVillages || ['forest'])],
      celebrated: { ...(this.data.village.celebrated || {}) },
      crowns: { ...(this.data.village.crowns || {}) },
      dailyGiftsClaimed: { ...(this.data.village.dailyGiftsClaimed || {}) },
      activeVillageId: this.getActiveVillageId(),
      crownCount: this.getVillageCrownCount(),
    };
  }

  markVillageIntroSeen() {
    if (!this.data.village) this.data.village = sanitizeVillageState();
    this.data.village.greetedIntro = true;
    this._save();
  }

  upgradeBuilding(buildingId, starCost, maxStage = 3, completionGift = null, villageId = 'forest') {
    const available = this.getAvailableVillageStars();
    const curStage = this.getBuildingStage(buildingId);
    if (curStage >= maxStage || available < starCost) {
      return { ok: false, reason: curStage >= maxStage ? 'maxed' : 'insufficient_stars' };
    }
    if (!this.data.village) this.data.village = sanitizeVillageState();
    const nextStage = curStage + 1;
    this.data.village.starsSpent += starCost;
    this.data.village.buildings[buildingId] = nextStage;
    this.data.village.activeVillageId = villageId;

    let giftAwarded = null;
    if (nextStage === maxStage && completionGift && completionGift in this.data.boosters) {
      this.data.boosters[completionGift] += 1;
      giftAwarded = completionGift;
    }

    const villageNowComplete = isVillageComplete(villageId, this.data.village.buildings);
    if (villageNowComplete) {
      const next = getNextVillage(villageId);
      if (next && !this.data.village.unlockedVillages.includes(next.id)) {
        this.data.village.unlockedVillages.push(next.id);
      }
    }

    this._save();
    return {
      ok: true,
      stage: nextStage,
      availableStars: this.getAvailableVillageStars(),
      giftBooster: giftAwarded,
      villageCompletedNow: villageNowComplete && !this.isVillageCelebrated(villageId),
    };
  }

  /* =========================================================
   * Daily Challenge & Streak Persistence
   * ======================================================= */

  getDailyStatus(todayKey = getLocalDateKey(), yesterdayKey = getYesterdayDateKey()) {
    const d = this.data.daily || DEFAULT_DAILY;
    const completedToday = d.lastCompletedDate === todayKey || (d.completedDates || []).includes(todayKey);
    const activeChain = completedToday || d.lastCompletedDate === yesterdayKey;
    const effectiveStreak = activeChain ? Math.max(0, d.streak) : 0;
    const nextClaimStreak = completedToday ? effectiveStreak : effectiveStreak + 1;

    return {
      completedToday,
      effectiveStreak,
      nextClaimStreak,
      bestStreak: Math.max(d.bestStreak || 0, effectiveStreak),
      lastCompletedDate: d.lastCompletedDate,
      bonusStars: d.bonusStars || 0,
    };
  }

  recordDailyWin(todayKey = getLocalDateKey(), yesterdayKey = getYesterdayDateKey(), rewardSpec = null) {
    if (!this.data.daily) {
      this.data.daily = { ...DEFAULT_DAILY, completedDates: [] };
    }
    const d = this.data.daily;
    const alreadyClaimed = d.lastCompletedDate === todayKey || (d.completedDates || []).includes(todayKey);

    if (alreadyClaimed) {
      return {
        alreadyClaimed: true,
        streak: d.streak,
        starsEarned: 0,
        boostersEarned: [],
      };
    }

    const nextStreak = d.lastCompletedDate === yesterdayKey ? (d.streak || 0) + 1 : 1;
    d.streak = nextStreak;
    d.bestStreak = Math.max(d.bestStreak || 0, nextStreak);
    d.lastCompletedDate = todayKey;
    if (!Array.isArray(d.completedDates)) d.completedDates = [];
    d.completedDates.push(todayKey);
    if (d.completedDates.length > 60) {
      d.completedDates = d.completedDates.slice(-60);
    }

    const starsEarned = Math.max(0, Number(rewardSpec?.stars) || 2);
    d.bonusStars = (d.bonusStars || 0) + starsEarned;

    const boostersEarned = [];
    if (Array.isArray(rewardSpec?.boosters)) {
      rewardSpec.boosters.forEach((bKey) => {
        if (bKey in this.data.boosters) {
          this.data.boosters[bKey] += 1;
          boostersEarned.push(bKey);
        }
      });
    }

    this._save();
    return {
      alreadyClaimed: false,
      streak: nextStreak,
      starsEarned,
      boostersEarned,
    };
  }

  hasSeenTutorial(key) {
    if (!key) return false;
    return Boolean(this.data.tutorialsSeen && this.data.tutorialsSeen[key]);
  }

  markTutorialSeen(key) {
    if (!key) return;
    if (!this.data.tutorialsSeen) this.data.tutorialsSeen = {};
    this.data.tutorialsSeen[key] = true;
    this._save();
  }

  resetAll() {
    this.data = {
      unlockedMax: 1,
      starsByLevel: {},
      bestScoreByLevel: {},
      boosters: { ...DEFAULT_BOOSTERS },
      tutorialsSeen: {},
      village: { ...DEFAULT_VILLAGE, buildings: {} },
      daily: { ...DEFAULT_DAILY, completedDates: [] },
      lives: { ...DEFAULT_LIVES },
      claimedChests: {},
    };
    this._save();
  }
}

export const progressStore = new ProgressStore();


