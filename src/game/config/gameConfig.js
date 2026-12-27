/**
 * Shared game configuration, layout metrics, jewel palette, and animation timings.
 * Keeping all tuning values here makes adding new levels and mechanics effortless.
 */

import { getFontFamily } from '../i18n/index.js';

export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;
export const MIN_VIEWPORT_HEIGHT = 1140;

export const VIEWPORT = {
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  safeTop: 0,
  safeBottom: 0,
  safeLeft: 0,
  safeRight: 0,
  get centerX() {
    return Math.round(this.width / 2);
  },
  get centerY() {
    return Math.round(this.height / 2);
  },
  get hudWidth() {
    return Math.min(this.width - this.safeLeft - this.safeRight, 820);
  },
  get hudLeft() {
    return Math.round(this.safeLeft + (this.width - this.safeLeft - this.safeRight - this.hudWidth) / 2);
  },
  get hudRight() {
    return this.hudLeft + this.hudWidth;
  },
};

export function computeViewportSize(containerEl) {
  let cw = typeof window !== 'undefined' ? window.innerWidth : 360;
  let ch = typeof window !== 'undefined' ? window.innerHeight : 800;

  if (containerEl && typeof window !== 'undefined') {
    const rect = containerEl.getBoundingClientRect();
    const innerW = rect.width || containerEl.clientWidth || cw;
    const innerH = rect.height || containerEl.clientHeight || ch;
    if (innerW > 0 && innerH > 0) {
      cw = innerW;
      ch = innerH;
    }
  }

  const ratio = cw / Math.max(1, ch);
  let width = GAME_WIDTH;
  let height = Math.round(width / ratio);
  if (height < MIN_VIEWPORT_HEIGHT) {
    height = MIN_VIEWPORT_HEIGHT;
    width = Math.max(GAME_WIDTH, Math.round(height * ratio));
  }

  let safeTop = 0;
  let safeBottom = 0;
  let safeLeft = 0;
  let safeRight = 0;
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    const probe = document.getElementById('safe-area-probe');
    if (probe) {
      const pcs = window.getComputedStyle(probe);
      const scaleToGame = width / Math.max(1, cw);
      safeTop = Math.round((parseFloat(pcs.paddingTop) || 0) * scaleToGame);
      safeBottom = Math.round((parseFloat(pcs.paddingBottom) || 0) * scaleToGame);
      safeLeft = Math.round((parseFloat(pcs.paddingLeft) || 0) * scaleToGame);
      safeRight = Math.round((parseFloat(pcs.paddingRight) || 0) * scaleToGame);
    }
  }

  return { width, height, safeTop, safeBottom, safeLeft, safeRight, cssWidth: cw, cssHeight: ch };
}

export function fitCoverSprite(sprite, w = VIEWPORT.width, h = VIEWPORT.height, padFactor = 1.02) {
  if (!sprite) return;
  const sc = sprite.scene && sprite.scene.scale;
  const cam = sprite.scene && sprite.scene.cameras && sprite.scene.cameras.main;
  const coverW = Math.max(w || 0, (sc && sc.width) || 0, (cam && cam.width) || 0, VIEWPORT.width || 0, 1);
  const coverH = Math.max(h || 0, (sc && sc.height) || 0, (cam && cam.height) || 0, VIEWPORT.height || 0, 1);
  const src = sprite.texture && typeof sprite.texture.getSourceImage === 'function' ? sprite.texture.getSourceImage() : null;
  const texW = (sprite.frame && sprite.frame.realWidth) || (src && src.width) || sprite.width || 1;
  const texH = (sprite.frame && sprite.frame.realHeight) || (src && src.height) || sprite.height || 1;
  sprite.setOrigin(0.5);
  sprite.setPosition(Math.round(coverW / 2), Math.round(coverH / 2));
  sprite.setScale(Math.max(coverW / texW, coverH / texH) * padFactor);
}

export const BOARD_CONFIG = {
  rows: 8,
  cols: 8,
  cellSize: 76,
  framePadding: 26,
  innerGroove: 8,
  get topHudBottom() {
    return 262 + VIEWPORT.safeTop;
  },
  get bottomReserve() {
    return 174 + VIEWPORT.safeBottom;
  },
  get innerSize() {
    return this.cols * this.cellSize;
  },
  get frameWidth() {
    return this.innerSize + (this.framePadding + this.innerGroove) * 2;
  },
  get frameHeight() {
    return this.rows * this.cellSize + (this.framePadding + this.innerGroove) * 2;
  },
  get frameX() {
    return Math.round((VIEWPORT.width - this.frameWidth) / 2);
  },
  get frameY() {
    const avail = Math.max(this.frameHeight, VIEWPORT.height - this.bottomReserve - this.topHudBottom);
    return Math.round(this.topHudBottom + (avail - this.frameHeight) / 2);
  },
  get originX() {
    return this.frameX + this.framePadding + this.innerGroove;
  },
  get originY() {
    return this.frameY + this.framePadding + this.innerGroove;
  },
  get boosterBarY() {
    return VIEWPORT.height - VIEWPORT.safeBottom - 78;
  },
  get swipeHintY() {
    return VIEWPORT.height - VIEWPORT.safeBottom - 154;
  },
};

export const ASSET_KEYS = {
  natureBg: 'nature_sky_bg',
  oakWood: 'warm_oak_wood',
  sparkle: 'fx_sparkle',
  ring: 'fx_ring',
  glow: 'fx_glow',
  mote: 'fx_mote',
  star: 'fx_star',
  ice1: 'tile_ice_1',
  ice2: 'tile_ice_2',
  chest2: 'obs_chest_2',
  chest1: 'obs_chest_1',
  heavyChest3: 'obs_heavy_chest_3',
  heavyChest2: 'obs_heavy_chest_2',
  heavyChest1: 'obs_heavy_chest_1',
  crown: 'item_crown',
  lock: 'tile_lock',
  stone: 'obs_stone',
  moss: 'tile_moss',
  exitArrow: 'icon_exit_arrow',
  padlock: 'icon_padlock',
  bombColor: 'bomb_color',
  beam: 'fx_beam',
  boosterHammer: 'icon_booster_hammer',
  boosterShuffle: 'icon_booster_shuffle',
  boosterSwap: 'icon_booster_swap',
  boosterLineLaser: 'icon_booster_line_laser',
  boosterBomb: 'icon_booster_bomb',
  boosterColorOrb: 'bomb_color',
  iconShop: 'icon_shop_crate',
  heart: 'icon_heart',
  gemsSheet: 'gems_sheet',
  shard: 'fx_shard',
  levelMapBg: 'level_map_bg',
  mapChest: 'map_chest',
  woodenChest: 'wooden_chest_art',
};

export const SPECIAL_TYPES = {
  NONE: 0,
  LINE_H: 1,
  LINE_V: 2,
  AREA: 3,
  COLOR: 4,
};

export const BOOSTER_TYPES = {
  HAMMER: 'hammer',
  SHUFFLE: 'shuffle',
  FREE_SWAP: 'freeSwap',
  LINE_LASER: 'lineLaser',
  BOMB: 'bomb',
  COLOR_ORB: 'colorOrb',
};

export const ASSET_PATHS = {
  natureBg: '/src/assets/images/nature_sky_bg_1798239541698.jpg',
  oakWood: '/src/assets/images/warm_oak_wood_1798239541083.jpg',
  gemsSheet: '/assets/aistudio/file_00000000672c924688b6c57f5b25e96d_f20632f0.png',
  levelMapBg: '/assets/aistudio/7bebe27d-534f-46d0-b607-f0ec35512b3f_bf8680ed.jpeg',
  mapChest: '/chest.png',
  woodenChest: '/wooden-chest.png',
};

/**
 * Exact 6 faceted gems extracted directly from the user's attached PNG sheet:
 * Red Ruby, Yellow Square, Orange Diamond, Blue Triangle, Green Emerald, Purple Hexagon.
 */
export const JEWEL_TYPES = [
  {
    id: 'ruby',
    name: 'Red Ruby',
    shape: 'circle',
    textureKey: 'jewel_ruby',
    crop: { x: 79, y: 62, w: 401, h: 403 },
    colorHex: 0xf51946,
    lightHex: 0xff85aa,
    midHex: 0xe60e39,
    deepHex: 0x870419,
    rimHex: 0x3b020c,
    fireHex: 0xff3b73,
    particleHex: 0xff4d7e,
  },
  {
    id: 'yellow',
    name: 'Yellow Square',
    shape: 'square',
    textureKey: 'jewel_yellow',
    crop: { x: 569, y: 69, w: 399, h: 395 },
    colorHex: 0xffc800,
    lightHex: 0xfff580,
    midHex: 0xe69e00,
    deepHex: 0x784a00,
    rimHex: 0x382100,
    fireHex: 0xffe626,
    particleHex: 0xffdf33,
  },
  {
    id: 'orange',
    name: 'Orange Diamond',
    shape: 'diamond',
    textureKey: 'jewel_orange',
    crop: { x: 1056, y: 62, w: 448, h: 405 },
    colorHex: 0xff6200,
    lightHex: 0xffc46b,
    midHex: 0xe64500,
    deepHex: 0x7d1900,
    rimHex: 0x380800,
    fireHex: 0xff8c24,
    particleHex: 0xff852b,
  },
  {
    id: 'blue',
    name: 'Blue Triangle',
    shape: 'triangle',
    textureKey: 'jewel_blue',
    crop: { x: 39, y: 549, w: 484, h: 401 },
    colorHex: 0x0d94ff,
    lightHex: 0x8ce8ff,
    midHex: 0x0664d9,
    deepHex: 0x042678,
    rimHex: 0x021442,
    fireHex: 0x26d8ff,
    particleHex: 0x36cfff,
  },
  {
    id: 'green',
    name: 'Green Emerald',
    shape: 'emerald',
    textureKey: 'jewel_green',
    crop: { x: 568, y: 543, w: 431, h: 419 },
    colorHex: 0x16c924,
    lightHex: 0x8eff9e,
    midHex: 0x089412,
    deepHex: 0x033d08,
    rimHex: 0x012104,
    fireHex: 0x36ffa2,
    particleHex: 0x3ef075,
  },
  {
    id: 'purple',
    name: 'Purple Hexagon',
    shape: 'hexagon',
    textureKey: 'jewel_purple',
    crop: { x: 1059, y: 572, w: 467, h: 379 },
    colorHex: 0xcc22ff,
    lightHex: 0xf799ff,
    midHex: 0xa00de0,
    deepHex: 0x4b0375,
    rimHex: 0x25013d,
    fireHex: 0xe64cff,
    particleHex: 0xe05cff,
  },
];

export const TIMINGS = {
  swapMs: 92,
  bounceBackMs: 95,
  popMs: 98,
  fallPerCellMs: 30,
  fallMinMs: 98,
  fallMaxMs: 250,
  fallStaggerMs: 14,
  cascadePauseMs: 0,
  hintDelayMs: 5200,
  shuffleMs: 260,
  swipeThresholdPx: 16,
};

export const SCORING = {
  basePerTile3: 20,
  basePerTile4: 40,
  basePerTile5Plus: 55,
  moveBonusPoints: 300,
  comboMultiplier(comboStep) {
    return 1 + Math.max(0, comboStep - 1) * 0.5;
  },
};

/**
 * Centralized special-gem & color-count tuning.
 * Adjust these values to tune how often 4/5-match opportunities appear,
 * when the 6th gem color unlocks, and how level targets scale to compensate.
 */
export const SPAWN_TUNING = {
  // Use 5 colors on levels 1-10 (easy onboarding), then 6 colors from level 11 onward.
  earlyLevelMax: 10,
  earlyJewelCount: 5,
  standardJewelCount: 6,

  // Gentle refill bias (~5%) toward colors that can form 4/5-match or L/T swaps.
  specialRefillBiasChance: 0.05,
  // Decay bias across cascades so chains stay crisp without running forever.
  cascadeBiasDecay: 0.5,
  maxBiasedCascadeDepth: 2,
  // Above this cascade depth, avoid spawning immediate auto-matches when possible.
  antiEndlessCascadeDepth: 5,

  // Difficulty curve: levels 1-10 easy, then gradually harder with breather every 5th level.
  earlyScoreFactor: 0.88,
  earlyCollectFactor: 0.92,
  earlyMoveTrim: 0,
  earlyScorePerMove: 220,
  lateScoreFactor: 1.04,
  lateCollectFactor: 1.04,
  lateScorePerMove: 215,
  // Balanced 2- and 3-star thresholds (~7% above previous pass, ~8-9% easier than original).
  star2Multiplier: 1.135,
  star3Multiplier: 1.37,
};

export const FONTS = {
  get display() {
    return getFontFamily('display');
  },
  get ui() {
    return getFontFamily('ui');
  },
};

const envSandbox =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_PI_SANDBOX
    : undefined;

export const PAYMENTS_ENABLED = false;

export const PI_CONFIG = {
  version: '2.0',
  sandbox: String(envSandbox ?? 'true').toLowerCase() !== 'false',
  apiEndpoints: {
    approve: '/api/approve',
    complete: '/api/complete',
    incomplete: '/api/incomplete',
    payment: '/api/payment',
    health: '/api/health',
  },
};


