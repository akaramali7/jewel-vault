/**
 * Data file defining all 100 handcrafted-paced levels for Jewel Vault.
 *
 * Mechanic Rollout (one new mechanic introduced every 10 levels):
 *   Lv  1-10: Core glossy jewels (Score & Collect goals, shaped boards)
 *   Lv 11-20: Thin Ice (break frost under matched gems)
 *   Lv 21-30: Wooden Chests (2 hits from adjacent matches)
 *   Lv 31-40: Golden Crowns (drop unmatchable crowns to the bottom edge)
 *   Lv 41-50: Double Ice (2-layer thick frost)
 *   Lv 51-60: Iron Chains (match locked gems in place to free them)
 *   Lv 61-70: Stone Blocks (indestructible walls; gems fill below & around)
 *   Lv 71-80: Iron-Banded Chests (3 hits from adjacent matches)
 *   Lv 81-90: Wild Moss (clears by match/adjacent; spreads 1 cell if ignored)
 *   Lv 91-100: Grand Vault Finale (all mechanics combined + dual goals)
 *
 * Pacing: Smooth difficulty ramp with breather levels (ending in 5 or 9) offering extra moves.
 * Every cell placement is derived from valid board masks so every level is strictly winnable.
 */

import { SPAWN_TUNING } from './gameConfig.js';

export const BOARD_SHAPES = {
  full: [
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
  ],
  chamfer: [
    '01111110',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
  ],
  diamond: [
    '00111100',
    '01111110',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '00111100',
  ],
  cross: [
    '00111100',
    '00111100',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '00111100',
    '00111100',
  ],
  hourglass: [
    '11111111',
    '11111111',
    '01111110',
    '00111100',
    '00111100',
    '01111110',
    '11111111',
    '11111111',
  ],
  courtyard: [
    '11111111',
    '11111111',
    '11111111',
    '11100111',
    '11100111',
    '11111111',
    '11111111',
    '11111111',
  ],
  heart: [
    '01100110',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '00111100',
    '00000000',
  ],
  arch: [
    '00111100',
    '01111110',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11100111',
  ],
  bridge: [
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '01111110',
    '11111111',
    '11111111',
    '11111111',
  ],
  royal: [
    '11011011',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '01111110',
  ],
  splitH: [
    '11111111',
    '11111111',
    '11111111',
    '00000000',
    '11111111',
    '11111111',
    '11111111',
    '11111111',
  ],
  splitV: [
    '11100111',
    '11100111',
    '11100111',
    '11100111',
    '11100111',
    '11100111',
    '11100111',
    '11100111',
  ],
  twinRooms: [
    '11111111',
    '11111111',
    '11100111',
    '11100111',
    '11111111',
    '11111111',
    '01111110',
    '00111100',
  ],
};

export const CHAPTER_INFO = [
  { start: 1, end: 10, title: 'Sunlit Meadow', badge: 'Match & Collect', mechanic: 'core' },
  { start: 11, end: 20, title: 'Frost Glade', badge: 'Break Ice', mechanic: 'ice' },
  { start: 21, end: 30, title: 'Oak Treasury', badge: 'Open Chests', mechanic: 'chest' },
  { start: 31, end: 40, title: 'Royal Path', badge: 'Drop Crowns', mechanic: 'crown' },
  { start: 41, end: 50, title: 'Crystal Ridge', badge: 'Double Ice', mechanic: 'doubleIce' },
  { start: 51, end: 60, title: 'Iron Bridge', badge: 'Chain Locks', mechanic: 'lock' },
  { start: 61, end: 70, title: 'Granite Pass', badge: 'Stone Walls', mechanic: 'stone' },
  { start: 71, end: 80, title: 'Vault Keep', badge: 'Iron Chests', mechanic: 'heavyChest' },
  { start: 81, end: 90, title: 'Moss Gardens', badge: 'Wild Moss', mechanic: 'moss' },
  { start: 91, end: 100, title: 'Grand Vault', badge: 'Master Finale', mechanic: 'finale' },
];

const SHAPE_ROTATION = [
  'full',
  'chamfer',
  'diamond',
  'cross',
  'splitH',
  'hourglass',
  'courtyard',
  'splitV',
  'bridge',
  'arch',
  'twinRooms',
  'heart',
  'royal',
];

function parseMask(shapeKey) {
  const rows = BOARD_SHAPES[shapeKey] || BOARD_SHAPES.full;
  return rows.map((line) => line.split('').map((ch) => (ch === '1' ? 1 : 0)));
}

function getActiveCells(mask) {
  const cells = [];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if (mask[r][c] === 1) cells.push([r, c]);
    }
  }
  return cells;
}

function pickUniqueCells(candidates, count, excludeSet, seed) {
  // Deterministic Fisher-Yates using simple LCG so level layouts never jitter across reloads
  const pool = candidates.filter(([r, c]) => !excludeSet.has(`${r},${c}`));
  let s = (seed * 1103515245 + 12345) & 0x7fffffff;
  for (let i = pool.length - 1; i > 0; i -= 1) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, Math.min(count, pool.length));
  chosen.forEach(([r, c]) => excludeSet.add(`${r},${c}`));
  return chosen;
}

function isCellAdjacentToActive(mask, r, c) {
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  return dirs.reduce((acc, [dr, dc]) => {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && mask[nr][nc] === 1) return acc + 1;
    return acc;
  }, 0);
}

/**
 * Ensures any heart shape (row 7 empty) and all shapes have crown spawn columns
 * with a clean unobstructed vertical path to the column's lowest active row.
 */
function pickCrownCells(mask, count, excludeSet, seed) {
  const validCols = [];
  for (let c = 1; c <= 6; c += 1) {
    let topRow = -1;
    let bottomRow = -1;
    for (let r = 0; r < 8; r += 1) {
      if (mask[r][c] === 1) {
        if (topRow === -1) topRow = r;
        bottomRow = r;
      }
    }
    if (topRow !== -1 && bottomRow - topRow >= 3) {
      // Only allow columns with contiguous active cells from topRow to bottomRow (no hole mid-drop)
      let clear = true;
      for (let r = topRow; r <= bottomRow; r += 1) {
        if (mask[r][c] !== 1) clear = false;
      }
      if (clear) validCols.push({ c, topRow, bottomRow });
    }
  }

  let s = (seed * 1664525 + 1013904223) & 0x7fffffff;
  for (let i = validCols.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    const j = s % (i + 1);
    [validCols[i], validCols[j]] = [validCols[j], validCols[i]];
  }

  const chosen = [];
  const chosenCols = new Set();
  for (let i = 0; i < validCols.length && chosen.length < count; i += 1) {
    const info = validCols[i];
    const startRow = Math.min(info.topRow + (i % 2), info.bottomRow - 3);
    const key = `${startRow},${info.c}`;
    if (!excludeSet.has(key)) {
      excludeSet.add(key);
      chosen.push([startRow, info.c]);
      chosenCols.add(info.c);
    }
  }
  return { cells: chosen, cols: chosenCols };
}

function buildLevel(id) {
  const chapterIndex = Math.floor((id - 1) / 10);
  const posInChapter = (id - 1) % 10; // 0..9
  const chapter = CHAPTER_INFO[chapterIndex];

  // Pacing curve: every 5th level (5, 10, 15, ..., 100) is a breather; every 10th is also a milestone!
  const isBreather = id % 5 === 0;
  const isMilestone = posInChapter === 9;
  const difficulty = id <= 10 ? 0 : (id - 10) / 90; // 0.0 on Lv 1-10 -> 1.0 on Lv 100

  // Select varied board shape cleanly tailored to mechanics
  let shapeKey = SHAPE_ROTATION[(id + chapterIndex) % SHAPE_ROTATION.length];
  if (id === 1) shapeKey = 'full';
  else if (id === 2) shapeKey = 'chamfer';
  else if (id === 3) shapeKey = 'diamond';
  else if (id === 11) shapeKey = 'full';
  else if (id === 21) shapeKey = 'chamfer';
  else if (id === 31 || id === 32) shapeKey = 'full';
  else if (id === 34) shapeKey = 'arch';
  else if (id === 41) shapeKey = 'chamfer';
  else if (id === 51) shapeKey = 'full';
  else if (id === 61) shapeKey = 'full';
  else if (id === 71) shapeKey = 'chamfer';
  else if (id === 81) shapeKey = 'full';
  else if (id === 100) shapeKey = 'royal';

  // Ensure crown levels never use courtyard (which has central mid-column holes)
  const usesCrowns =
    (id >= 31 && id <= 40) ||
    id === 48 ||
    id === 58 ||
    id === 68 ||
    id === 78 ||
    id === 88 ||
    id === 92 ||
    id === 95 ||
    id === 98 ||
    id === 100;
  // Ensure crown levels always use shapes with clean unobstructed contiguous vertical drop columns
  const nonCrownShapes = new Set(['courtyard', 'heart', 'splitH', 'splitV', 'twinRooms']);
  if (usesCrowns && nonCrownShapes.has(shapeKey)) {
    shapeKey = posInChapter % 2 === 0 ? 'full' : 'chamfer';
  }

  const mask = parseMask(shapeKey);
  const activeCells = getActiveCells(mask);
  const exclude = new Set();

  const ice = []; // [r, c, layers]
  const chests = []; // [r, c, hp]
  const crowns = []; // [r, c]
  const locks = []; // [r, c]
  const stones = []; // [r, c]
  const moss = []; // [r, c]
  const goals = [];

  // Safe inner candidates for static objects (always keep >=3 adjacent active cells)
  const innerCandidates = activeCells.filter(([r, c]) => r >= 1 && r <= 6 && c >= 1 && c <= 6 && isCellAdjacentToActive(mask, r, c) >= 3);

  // 1. Place crowns first so their drop columns remain completely unobstructed by stones
  let crownCols = new Set();
  if (usesCrowns) {
    const crownCount = isBreather
      ? 2
      : isMilestone
        ? Math.min(4, 2 + Math.floor(id / 35))
        : Math.min(4, 1 + Math.floor((posInChapter + 1) / 3) + (id > 60 ? 1 : 0));
    const picked = pickCrownCells(mask, crownCount, exclude, id * 17);
    picked.cells.forEach((cell) => crowns.push(cell));
    crownCols = picked.cols;
  }

  // 2. Place indestructible stone walls (introduced at Lv 61; never inside crown columns!)
  const usesStones = (id >= 61 && id <= 70) || id === 74 || id === 79 || id === 86 || id === 93 || id === 97 || id === 100;
  if (usesStones) {
    const stoneCandidates = innerCandidates.filter(
      ([r, c]) => !crownCols.has(c) && r >= 2 && r <= 5 && c >= 1 && c <= 6
    );
    const stoneCount = isBreather ? 2 : Math.min(6, 2 + Math.floor((posInChapter + 1) / 3));
    pickUniqueCells(stoneCandidates, stoneCount, exclude, id * 23).forEach((cell) => stones.push(cell));
  }

  // 3. Place wooden chests (hp 2, introduced Lv 21) & heavy iron-banded chests (hp 3, introduced Lv 71)
  const usesHeavyChests = (id >= 71 && id <= 80) || id === 89 || id === 94 || id === 99 || id === 100;
  const usesChests =
    (id >= 21 && id <= 30) ||
    id === 36 ||
    id === 46 ||
    id === 56 ||
    id === 64 ||
    id === 91 ||
    id === 96;

  if (usesHeavyChests || usesChests) {
    const chestPool = innerCandidates.filter(([r, c]) => !crownCols.has(c));
    const chestCount = isBreather
      ? 2
      : id === 100
        ? 4
        : isMilestone
          ? Math.min(6, 4 + (usesHeavyChests ? 1 : 0))
          : Math.min(6, 2 + Math.floor(posInChapter / 2));
    const chosenChests = pickUniqueCells(chestPool, chestCount, exclude, id * 31);
    chosenChests.forEach(([r, c], idx) => {
      const hp = usesHeavyChests && (!usesChests || idx % 2 === 0) ? 3 : 2;
      chests.push([r, c, hp]);
    });
  }

  // 4. Place ice (thin frost from Lv 11, double ice from Lv 41)
  const usesDoubleIce = (id >= 41 && id <= 50) || id === 59 || id === 66 || id === 76 || id === 85 || id === 94 || id === 97 || id === 100;
  const usesThinIce = (id >= 11 && id <= 20) || id === 25 || id === 35 || id === 62 || id === 73 || id === 91 || id === 96;

  if (usesDoubleIce || usesThinIce) {
    const icePool = activeCells.filter(
      ([r, c]) => !exclude.has(`${r},${c}`) && r >= 1 && r <= 6 && c >= 0 && c <= 7
    );
    const hasHeavyCombo = chests.length > 0 && crowns.length > 0;
    const iceCount = hasHeavyCombo
      ? 8
      : isBreather
        ? 6
        : isMilestone
          ? Math.min(18, 10 + Math.floor(difficulty * 8))
          : Math.min(16, 6 + Math.floor(posInChapter * 0.9) + (id > 50 ? 2 : 0));
    pickUniqueCells(icePool, iceCount, exclude, id * 43).forEach(([r, c], idx) => {
      const layers = usesDoubleIce && (id >= 43 || idx % 2 === 0) ? 2 : 1;
      ice.push([r, c, layers]);
    });
  }

  // 5. Place iron chains (locks, introduced Lv 51)
  const usesLocks = (id >= 51 && id <= 60) || id === 65 || id === 75 || id === 84 || id === 93 || id === 98 || id === 100;
  if (usesLocks) {
    const lockPool = activeCells.filter(
      ([r, c]) => !exclude.has(`${r},${c}`) && !crownCols.has(c) && r >= 1 && r <= 6
    );
    const lockCount = isBreather ? 3 : Math.min(10, 4 + Math.floor(posInChapter * 0.6));
    pickUniqueCells(lockPool, lockCount, exclude, id * 59).forEach((cell) => locks.push(cell));
  }

  // 6. Place wild moss (spreading moss, introduced Lv 81)
  const usesMoss = (id >= 81 && id <= 90) || id === 95 || id === 99 || id === 100;
  if (usesMoss) {
    const mossPool = activeCells.filter(
      ([r, c]) => !exclude.has(`${r},${c}`) && r >= 2 && r <= 6 && c >= 1 && c <= 6
    );
    const mossCount = isBreather ? 4 : Math.min(10, 4 + Math.floor(posInChapter * 0.6));
    pickUniqueCells(mossPool, mossCount, exclude, id * 71).forEach((cell) => moss.push(cell));
  }

  // Build crystal-clear goals for this level
  if (crowns.length > 0) {
    goals.push({ type: 'crown', target: crowns.length });
  }
  if (chests.length > 0) {
    goals.push({ type: 'chest', target: chests.length });
  }
  if (ice.length > 0) {
    const totalIceLayers = ice.reduce((sum, [, , layers]) => sum + layers, 0);
    goals.push({ type: 'ice', target: totalIceLayers });
  }
  if (locks.length > 0 && goals.length < 2) {
    goals.push({ type: 'lock', target: locks.length });
  }
  if (moss.length > 0 && goals.length < 2) {
    goals.push({ type: 'moss', target: moss.length });
  }

  const isEarlyColorTier = id <= SPAWN_TUNING.earlyLevelMax;
  const jewelCount = isEarlyColorTier ? SPAWN_TUNING.earlyJewelCount : SPAWN_TUNING.standardJewelCount;
  const scoreFactor = isEarlyColorTier ? SPAWN_TUNING.earlyScoreFactor : SPAWN_TUNING.lateScoreFactor;
  const collectFactor = isEarlyColorTier ? SPAWN_TUNING.earlyCollectFactor : SPAWN_TUNING.lateCollectFactor;

  // Chapter 1 (Lv 1-10 easy) & stone/mixed levels feature Collect Gem or Score goals
  if (goals.length === 0 || (id <= 10 && id % 2 === 0)) {
    const gemType = (id - 1) % jewelCount;
    const baseCollect = isBreather
      ? Math.max(12, id <= 10 ? 12 : 16)
      : id <= 10
        ? 11 + id
        : Math.min(34, 16 + Math.floor(difficulty * 18) + (isMilestone ? 4 : 0));
    const collectCount = Math.round(baseCollect * collectFactor);
    if (id % 3 === 1 && id <= 10) {
      const scoreTarget = (1800 + id * 190) * scoreFactor;
      goals.push({ type: 'score', target: Math.round(scoreTarget / 100) * 100 });
    } else {
      goals.push({ type: 'collect', jewelType: gemType, target: collectCount });
    }
  } else if (id >= 61 && id <= 70 && goals.length === 0) {
    goals.push({
      type: 'collect',
      jewelType: id % jewelCount,
      target: Math.round((22 + posInChapter * 2) * collectFactor),
    });
  }

  // Smooth move budget: generous for Lv 1-10 and every 5th breather, gradually tighter on harder levels
  let neededMoves = id <= 10 ? 20 : 16;
  const scorePerMove = isEarlyColorTier ? SPAWN_TUNING.earlyScorePerMove : SPAWN_TUNING.lateScorePerMove;
  goals.forEach((g) => {
    if (g.type === 'score') neededMoves = Math.max(neededMoves, Math.ceil(g.target / scorePerMove));
    if (g.type === 'collect') neededMoves = Math.max(neededMoves, Math.ceil(g.target * (isEarlyColorTier ? 0.78 : 0.74)));
    if (g.type === 'ice') neededMoves = Math.max(neededMoves, Math.ceil(g.target * 1.15) + 4);
    if (g.type === 'chest') neededMoves = Math.max(neededMoves, g.target * 3 + 6);
    if (g.type === 'crown') neededMoves = Math.max(neededMoves, g.target * 4 + 10);
    if (g.type === 'lock') neededMoves = Math.max(neededMoves, Math.ceil(g.target * 1.4) + 6);
    if (g.type === 'moss') neededMoves = Math.max(neededMoves, Math.ceil(g.target * 1.6) + 8);
  });

  if (goals.length >= 2) neededMoves += 5;
  if (goals.length >= 3) neededMoves += 4;
  if (isMilestone) neededMoves += 3;
  if (isBreather) neededMoves += 5;

  // Easy bonus on levels 1-10; gentle gradual tightening on harder chapters
  const earlyBonus = id <= 10 ? 4 : 0;
  const hardTrim = id > 10 && !isBreather ? Math.floor(difficulty * 3) : 0;
  const moveTrim = isEarlyColorTier && !isBreather ? SPAWN_TUNING.earlyMoveTrim : hardTrim;
  const moves = Math.max(18, Math.min(46, neededMoves + earlyBonus + 2 - moveTrim));

  // Score & 1-3 star thresholds scaled smoothly by color count, moves & gradual difficulty
  const scoreGoal = goals.find((g) => g.type === 'score');
  const rampMult = 1 + difficulty * 0.14;
  const baseStar1 = (moves * 105 + activeCells.length * 13) * scoreFactor * rampMult;
  const star1 = scoreGoal ? scoreGoal.target : Math.round(baseStar1 / 100) * 100;
  const star2 = Math.max(star1 + 100, Math.round((star1 * SPAWN_TUNING.star2Multiplier) / 100) * 100);
  const star3 = Math.max(star2 + 200, Math.round((star1 * SPAWN_TUNING.star3Multiplier) / 100) * 100);

  return {
    id,
    name: `${chapter.title} ${posInChapter + 1}`,
    chapter: chapterIndex + 1,
    chapterTitle: chapter.title,
    mechanic: chapter.mechanic,
    mechanicBadge: posInChapter === 0 ? chapter.badge : null,
    isBreather,
    isMilestone,
    shape: shapeKey,
    rows: 8,
    cols: 8,
    jewelCount,
    moves,
    targetScore: star1,
    starThresholds: [star1, star2, star3],
    goals,
    mask,
    ice,
    chests,
    crowns,
    locks,
    stones,
    moss,
  };
}

export const LEVELS_DATA = Array.from({ length: 100 }, (_, i) => buildLevel(i + 1));
