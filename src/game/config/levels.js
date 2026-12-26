/**
 * Level registry accessor wrapping the 100-level data file.
 */
import { LEVELS_DATA, CHAPTER_INFO, BOARD_SHAPES } from './levelsData.js';

export const LEVELS = LEVELS_DATA;
export const TOTAL_LEVELS = LEVELS_DATA.length;
export { CHAPTER_INFO, BOARD_SHAPES };

export function getLevelConfig(levelIndex = 0) {
  const safeIndex = Math.max(0, Math.min(levelIndex, LEVELS_DATA.length - 1));
  return LEVELS_DATA[safeIndex];
}

export function getLevelById(levelId = 1) {
  return getLevelConfig(levelId - 1);
}
