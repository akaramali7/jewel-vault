/**
 * Persistent single-player progress store backed by localStorage.
 * Stores unlocked frontier, best stars (1-3), and best score per level.
 */

const STORAGE_KEY = 'jewel_vault_progress_v1';

const DEFAULT_BOOSTERS = {
  hammer: 2,
  shuffle: 2,
  freeSwap: 2,
};

const DEFAULT_STATE = {
  unlockedMax: 1,
  starsByLevel: {},
  bestScoreByLevel: {},
  boosters: { ...DEFAULT_BOOSTERS },
};

export class ProgressStore {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE, starsByLevel: {}, bestScoreByLevel: {}, boosters: { ...DEFAULT_BOOSTERS } };
      const parsed = JSON.parse(raw);
      const rawBoosters = parsed.boosters && typeof parsed.boosters === 'object' ? parsed.boosters : null;
      const boosters = rawBoosters
        ? {
            hammer: Math.max(0, Number(rawBoosters.hammer) || 0),
            shuffle: Math.max(0, Number(rawBoosters.shuffle) || 0),
            freeSwap: Math.max(0, Number(rawBoosters.freeSwap) || 0),
          }
        : { ...DEFAULT_BOOSTERS };
      return {
        unlockedMax: Math.max(1, Math.min(100, Number(parsed.unlockedMax) || 1)),
        starsByLevel: parsed.starsByLevel && typeof parsed.starsByLevel === 'object' ? { ...parsed.starsByLevel } : {},
        bestScoreByLevel:
          parsed.bestScoreByLevel && typeof parsed.bestScoreByLevel === 'object' ? { ...parsed.bestScoreByLevel } : {},
        boosters,
      };
    } catch {
      return { ...DEFAULT_STATE, starsByLevel: {}, bestScoreByLevel: {}, boosters: { ...DEFAULT_BOOSTERS } };
    }
  }

  _save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage errors inside restricted environments
    }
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
    if (clampedStars > prevStars) {
      this.data.starsByLevel[levelId] = clampedStars;
    }

    const prevBest = this.getBestScore(levelId);
    if (score > prevBest) {
      this.data.bestScoreByLevel[levelId] = Math.round(score);
    }

    if (levelId >= this.data.unlockedMax && levelId < totalLevels) {
      this.data.unlockedMax = levelId + 1;
    }

    // Free booster rewards on winning levels (always 1 on first clear or 3-star, plus extra on milestones!)
    const earnedBoosters = [];
    const order = ['hammer', 'shuffle', 'freeSwap'];
    if (isFirstWin || clampedStars >= 3 || levelId % 5 === 0) {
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

  resetAll() {
    this.data = { unlockedMax: 1, starsByLevel: {}, bestScoreByLevel: {}, boosters: { ...DEFAULT_BOOSTERS } };
    this._save();
  }
}

export const progressStore = new ProgressStore();
