/**
 * Daily Challenge generator & escalating 7-day Streak Reward ladder.
 * Deterministic by local YYYY-MM-DD date so every player gets the same fresh twist each day:
 *   - 'limited_colors': 4 jewel colors for explosive special-gem cascades
 *   - 'timed': 75-second Hourglass Blitz with unlimited moves
 *   - 'reverse_gravity': Gems float upward toward the top edge!
 */

import { BOARD_SHAPES } from './levelsData.js';

export const DAILY_TWISTS = {
  LIMITED_COLORS: 'limited_colors',
  TIMED: 'timed',
  REVERSE_GRAVITY: 'reverse_gravity',
};

export const TWIST_META = {
  [DAILY_TWISTS.LIMITED_COLORS]: {
    id: DAILY_TWISTS.LIMITED_COLORS,
    title: 'Prism Rush (4 Colors)',
    shortTag: '4 Colors',
    badgeColor: 0x2f9e52,
    accentHex: '#2f9e52',
    description: 'Only 4 jewel colors appear today — chain massive 4 & 5 matches!',
    luluTip: 'With just 4 colors on the board, aim for Line & Color Bombs to crush the big goal!',
  },
  [DAILY_TWISTS.TIMED]: {
    id: DAILY_TWISTS.TIMED,
    title: 'Hourglass Blitz (75s)',
    shortTag: '75s Timer',
    badgeColor: 0xd96b1f,
    accentHex: '#d96b1f',
    description: 'Unlimited moves against a 75-second clock — swap fast for bonus seconds!',
    luluTip: 'Ignore move counts today — quick swaps and simultaneous matches rack up huge points!',
  },
  [DAILY_TWISTS.REVERSE_GRAVITY]: {
    id: DAILY_TWISTS.REVERSE_GRAVITY,
    title: 'Skyward Drift',
    shortTag: 'Reversed Gravity',
    badgeColor: 0x3b78d8,
    accentHex: '#3b78d8',
    description: 'Gravity is flipped! Cleared spaces pull jewels UPWARD from below.',
    luluTip: 'Watch from the bottom up! Matches near the top draw new gems floating skyward.',
  },
};

/**
 * Escalating 7-day streak rewards (stars for Jewel Village + free non-P2W boosters).
 */
export const DAILY_STREAK_LADDER = [
  { day: 1, stars: 2, boosters: ['hammer'], label: '+2 Stars · Hammer' },
  { day: 2, stars: 3, boosters: ['shuffle'], label: '+3 Stars · Shuffle' },
  { day: 3, stars: 4, boosters: ['freeSwap'], label: '+4 Stars · Free Swap' },
  { day: 4, stars: 4, boosters: ['hammer', 'shuffle'], label: '+4 Stars · 2 Boosters' },
  { day: 5, stars: 5, boosters: ['hammer', 'freeSwap'], label: '+5 Stars · 2 Boosters' },
  { day: 6, stars: 6, boosters: ['hammer', 'shuffle', 'freeSwap'], label: '+6 Stars · All 3 Boosters' },
  { day: 7, stars: 8, boosters: ['hammer', 'shuffle', 'freeSwap', 'hammer'], label: '+8 Stars · Grand Chest' },
];

export function getStreakRewardForDay(streakDay = 1) {
  const clamped = Math.max(1, Math.min(DAILY_STREAK_LADDER.length, Math.round(streakDay)));
  return DAILY_STREAK_LADDER[clamped - 1];
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()) {
  const prev = new Date(date.getTime());
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

function hashDateSeed(dateKey) {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = seed || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function parseMask(shapeKey) {
  const rows = BOARD_SHAPES[shapeKey] || BOARD_SHAPES.full;
  return rows.map((line) => line.split('').map((ch) => (ch === '1' ? 1 : 0)));
}

/**
 * Generates today's handcrafted Daily Challenge level config compatible with MatchEngine & GameScene.
 */
export function buildDailyChallengeConfig(dateKey = getLocalDateKey()) {
  const seed = hashDateSeed(dateKey);
  const rng = makeRng(seed);

  // Rotate cleanly through the 3 core twists every day
  const twistOrder = [
    DAILY_TWISTS.LIMITED_COLORS,
    DAILY_TWISTS.TIMED,
    DAILY_TWISTS.REVERSE_GRAVITY,
  ];
  const dayNumber = Math.floor(new Date(`${dateKey}T12:00:00`).getTime() / 86400000);
  const twistId = twistOrder[((dayNumber % twistOrder.length) + twistOrder.length) % twistOrder.length];
  const twist = TWIST_META[twistId];

  const shapes = ['full', 'chamfer', 'diamond', 'cross', 'arch', 'royal'];
  const shapeKey = shapes[Math.floor(rng() * shapes.length)];
  const mask = parseMask(shapeKey);

  const activeCells = [];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if (mask[r][c] === 1) activeCells.push([r, c]);
    }
  }

  // Shuffle activeCells deterministically
  const pool = activeCells.slice();
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const jewelCount = twistId === DAILY_TWISTS.LIMITED_COLORS ? 4 : 5;
  const isTimed = twistId === DAILY_TWISTS.TIMED;
  const reverseGravity = twistId === DAILY_TWISTS.REVERSE_GRAVITY;

  const ice = [];
  const chests = [];
  const locks = [];
  const stones = [];
  const goals = [];

  if (twistId === DAILY_TWISTS.LIMITED_COLORS) {
    // Rich ice + high score + collect challenge suited to 4-color mega cascades
    const iceCount = 12;
    for (let i = 0; i < iceCount && i < pool.length; i += 1) {
      const [r, c] = pool[i];
      ice.push([r, c, i < 4 ? 2 : 1]);
    }
    const totalIceLayers = ice.reduce((sum, [, , layers]) => sum + layers, 0);
    const collectColor = Math.floor(rng() * jewelCount);
    goals.push({ type: 'ice', target: totalIceLayers });
    goals.push({ type: 'collect', jewelType: collectColor, target: 32 });
    goals.push({ type: 'score', target: 4200 });
  } else if (twistId === DAILY_TWISTS.TIMED) {
    // Crisp high-energy 75s sprint: collect two colors + score
    const c1 = Math.floor(rng() * jewelCount);
    const c2 = (c1 + 1 + Math.floor(rng() * (jewelCount - 1))) % jewelCount;
    goals.push({ type: 'collect', jewelType: c1, target: 22 });
    goals.push({ type: 'collect', jewelType: c2, target: 22 });
    goals.push({ type: 'score', target: 3600 });
  } else {
    // Reversed gravity: chests + locks + ice floating upward
    const inner = pool.filter(([r, c]) => r >= 1 && r <= 6 && c >= 1 && c <= 6);
    const chosenChests = inner.slice(0, 3);
    chosenChests.forEach(([r, c]) => chests.push([r, c, 2]));
    const used = new Set(chosenChests.map(([r, c]) => `${r},${c}`));
    const remaining = pool.filter(([r, c]) => !used.has(`${r},${c}`));
    for (let i = 0; i < 8 && i < remaining.length; i += 1) {
      ice.push([remaining[i][0], remaining[i][1], 1]);
    }
    goals.push({ type: 'chest', target: chosenChests.length });
    goals.push({ type: 'ice', target: Math.min(8, remaining.length) });
    goals.push({ type: 'score', target: 3200 });
  }

  const moves = isTimed ? 99 : twistId === DAILY_TWISTS.LIMITED_COLORS ? 20 : 24;
  const timeLimitSec = isTimed ? 75 : 0;
  const scoreGoal = goals.find((g) => g.type === 'score');
  const star1 = scoreGoal ? scoreGoal.target : 3200;

  return {
    id: 0,
    isDaily: true,
    dateKey,
    twistId,
    twist,
    name: 'Daily Challenge',
    chapterTitle: twist.title,
    mechanic: twistId,
    mechanicBadge: twist.shortTag,
    isBreather: false,
    isMilestone: true,
    isTimed,
    timeLimitSec,
    reverseGravity,
    shape: shapeKey,
    rows: 8,
    cols: 8,
    jewelCount,
    moves,
    targetScore: star1,
    starThresholds: [
      star1,
      Math.max(star1 + 100, Math.round((star1 * 1.135) / 100) * 100),
      Math.max(star1 + 300, Math.round((star1 * 1.37) / 100) * 100),
    ],
    goals,
    mask,
    ice,
    chests,
    crowns: [],
    locks,
    stones,
    moss: [],
  };
}
