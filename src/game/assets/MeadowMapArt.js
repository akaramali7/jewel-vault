/**
 * Original procedural illustrated meadow level-map artwork for Jewel Vault's 100 levels.
 * Bright rolling green hills, winding sandy path with dashed centerline, winding blue rivers
 * crossed by wooden plank bridges, leafy cartoon trees, bushes, daisies, grass tufts,
 * colorful faceted crystal clusters, milestone gift boxes, and a sunny sky summit above Level 100.
 *
 * Pre-rendered once into chunked CanvasTextures (720 x 1200) for buttery 60fps scrolling on phones.
 */

import { GAME_WIDTH } from '../config/gameConfig.js';
import { CHAPTER_INFO } from '../config/levels.js';

export const MEADOW_LAYOUT = {
  totalLevels: 100,
  nodeSpacingY: 122,
  bottomPad: 340,
  topPad: 500, // Room for sunny blue sky, clouds, summit flag & treasure chest above Lv 100
  chunkHeight: 1200,
  get worldHeight() {
    return this.bottomPad + (this.totalLevels - 1) * this.nodeSpacingY + this.topPad;
  },
};

/** Exact shared coordinate curve used by both MeadowMapArt and MapScene. */
export function getMeadowNodeCoords(levelId) {
  const idx = levelId - 1;
  // Gentle organic S-curve sweeping between x ≈ 155 and x ≈ 565 inside 720px portrait canvas
  const wave1 = Math.sin(idx * 0.62 - 0.35) * 185;
  const wave2 = Math.sin(idx * 0.24 + 0.9) * 32;
  const x = Math.round(GAME_WIDTH / 2 + Math.max(-210, Math.min(210, wave1 + wave2)));
  const y = Math.round(MEADOW_LAYOUT.worldHeight - MEADOW_LAYOUT.bottomPad - idx * MEADOW_LAYOUT.nodeSpacingY);
  return { x, y };
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Catmull-Rom spline sampling along all 100 level nodes for a silky-smooth winding path. */
function buildSplinePath() {
  const raw = [];
  // Add a short entry curve below Level 1 so the path enters cleanly from the bottom-left meadow
  const n1 = getMeadowNodeCoords(1);
  raw.push({ x: Math.max(40, n1.x - 165), y: n1.y + 240 });
  raw.push({ x: Math.max(80, n1.x - 75), y: n1.y + 115 });
  for (let id = 1; id <= MEADOW_LAYOUT.totalLevels; id += 1) {
    raw.push(getMeadowNodeCoords(id));
  }
  const last = getMeadowNodeCoords(MEADOW_LAYOUT.totalLevels);
  raw.push({ x: Math.min(GAME_WIDTH - 120, last.x + 80), y: last.y - 70 });

  const pts = [];
  const steps = 8;
  for (let i = 0; i < raw.length - 1; i += 1) {
    const p0 = raw[Math.max(0, i - 1)];
    const p1 = raw[i];
    const p2 = raw[i + 1];
    const p3 = raw[Math.min(raw.length - 1, i + 2)];
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      pts.push({ x, y });
    }
  }
  pts.push(raw[raw.length - 1]);
  return pts;
}

/** Precompute river crossings placed tastefully every ~12 levels (always centered between two nodes). */
function buildRiverCrossings() {
  const crossings = [];
  for (let id = 6; id <= 96; id += 12) {
    const a = getMeadowNodeCoords(id);
    const b = getMeadowNodeCoords(Math.min(100, id + 1));
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const pathAngle = Math.atan2(dy, dx);
    crossings.push({ x: mx, y: my, pathAngle, seed: id * 97 });
  }
  return crossings;
}

function isNearRoad(x, y, roadPts, minDist) {
  const minDistSq = minDist * minDist;
  for (let i = 0; i < roadPts.length; i += 2) {
    const dx = x - roadPts[i].x;
    const dy = y - roadPts[i].y;
    if (dx * dx + dy * dy < minDistSq) return true;
  }
  return false;
}

function isNearRiver(x, y, rivers, minDist) {
  for (let i = 0; i < rivers.length; i += 1) {
    if (Math.abs(y - rivers[i].y) < minDist) return true;
  }
  return false;
}

/** Crisp cartoon round-canopy tree with shaded trunk & sunlit crown highlight. */
function drawCartoonTree(ctx, x, y, scale, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(42, 86, 30, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 34, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#8b572e';
  ctx.strokeStyle = '#4c2c13';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 20);
  ctx.quadraticCurveTo(-8, 0, -6, -16);
  ctx.lineTo(6, -16);
  ctx.quadraticCurveTo(8, 0, 11, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Branch nub
  ctx.fillStyle = '#734420';
  ctx.fillRect(-3, -10, 6, 26);

  // Canopy puffs (dark shadow base, mid leaf fill, sunny crown)
  const puffs = [
    { px: -22, py: -20, r: 22 },
    { px: 22, py: -22, r: 23 },
    { px: 0, py: -42, r: 28 },
    { px: -14, py: -34, r: 21 },
    { px: 14, py: -36, r: 22 },
    { px: 0, py: -18, r: 22 },
  ];
  const hueShift = rng() > 0.5;
  const outline = '#2d5c24';
  const darkLeaf = hueShift ? '#418c34' : '#3d8232';
  const midLeaf = hueShift ? '#63b543' : '#58a83e';
  const lightLeaf = hueShift ? '#88d656' : '#7ac94f';

  ctx.fillStyle = outline;
  puffs.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.px, p.py, p.r + 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = darkLeaf;
  puffs.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.px, p.py, p.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = midLeaf;
  puffs.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.px - 1, p.py - 4, p.r * 0.86, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = lightLeaf;
  ctx.beginPath();
  ctx.arc(-10, -44, 15, 0, Math.PI * 2);
  ctx.arc(10, -40, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBush(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(42, 86, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 32, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const blobs = [
    { px: -16, py: 0, r: 15 },
    { px: 16, py: 1, r: 14 },
    { px: 0, py: -8, r: 18 },
  ];
  ctx.fillStyle = '#2d5c24';
  blobs.forEach((b) => {
    ctx.beginPath();
    ctx.arc(b.px, b.py, b.r + 2.8, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#4f9e3a';
  blobs.forEach((b) => {
    ctx.beginPath();
    ctx.arc(b.px, b.py, b.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#7ed055';
  ctx.beginPath();
  ctx.arc(-4, -12, 10, 0, Math.PI * 2);
  ctx.arc(10, -4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDaisy(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(72, 104, 48, 0.55)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 4.4, 2.8, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ffcb2b';
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrystalCluster(ctx, x, y, scale, palette) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft boulder base
  ctx.fillStyle = 'rgba(35, 68, 28, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawShard = (ox, oy, w, h, ang, col) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.32);
    ctx.lineTo(w * 0.65, 8);
    ctx.lineTo(-w * 0.65, 8);
    ctx.lineTo(-w, -h * 0.32);
    ctx.closePath();
    ctx.fillStyle = col.mid;
    ctx.fill();

    // Left sunlit facet
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(-w, -h * 0.32);
    ctx.lineTo(-w * 0.65, 8);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fillStyle = col.light;
    ctx.fill();

    // Right shadow facet
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.32);
    ctx.lineTo(w * 0.65, 8);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fillStyle = col.deep;
    ctx.fill();

    // Specular edge
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -h + 4);
    ctx.lineTo(-w * 0.55, -h * 0.36);
    ctx.stroke();

    ctx.strokeStyle = col.rim;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.32);
    ctx.lineTo(w * 0.65, 8);
    ctx.lineTo(-w * 0.65, 8);
    ctx.lineTo(-w, -h * 0.32);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };

  drawShard(-16, 4, 11, 32, -0.34, palette[0]);
  drawShard(16, 6, 10, 28, 0.38, palette[1]);
  drawShard(1, 4, 13, 44, 0.05, palette[2]);

  // Pebble tucked against crystal base
  ctx.fillStyle = '#9aa1a4';
  ctx.strokeStyle = '#4f5557';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-6, 10, 14, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#bcc2c5';
  ctx.beginPath();
  ctx.ellipse(-9, 8, 7, 3.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawRock(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(40, 74, 28, 0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 6, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#98a0a3';
  ctx.strokeStyle = '#535a5c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 10, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#bcc4c7';
  ctx.beginPath();
  ctx.ellipse(-4, -3, 8, 4, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGiftBox(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Soft warm glow
  const g = ctx.createRadialGradient(0, -4, 4, 0, -4, 34);
  g.addColorStop(0, 'rgba(255, 240, 120, 0.72)');
  g.addColorStop(1, 'rgba(255, 240, 120, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -4, 34, 0, Math.PI * 2);
  ctx.fill();

  // Shadow
  ctx.fillStyle = 'rgba(42, 68, 26, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Box base
  ctx.fillStyle = '#f2be2e';
  ctx.strokeStyle = '#75410c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-16, -6, 32, 23, 4);
  ctx.fill();
  ctx.stroke();

  // Red vertical ribbon
  ctx.fillStyle = '#e03a3e';
  ctx.fillRect(-4.5, -6, 9, 23);

  // Lid
  ctx.fillStyle = '#ffcf48';
  ctx.beginPath();
  ctx.roundRect(-19, -14, 38, 11, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e03a3e';
  ctx.fillRect(-4.5, -14, 9, 11);

  // Bow loops
  ctx.fillStyle = '#ef4649';
  ctx.strokeStyle = '#7a191b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-8, -19, 8, 5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(8, -19, 8, 5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -16, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawWindingRiver(ctx, river, yOffset) {
  const cy = river.y - yOffset;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const trace = (shiftY) => {
    ctx.beginPath();
    ctx.moveTo(-40, cy + 44 + shiftY);
    ctx.bezierCurveTo(
      GAME_WIDTH * 0.28,
      cy - 48 + shiftY,
      GAME_WIDTH * 0.72,
      cy + 58 + shiftY,
      GAME_WIDTH + 40,
      cy - 34 + shiftY
    );
  };

  // Sandy bank outline
  trace(0);
  ctx.strokeStyle = '#538632';
  ctx.lineWidth = 84;
  ctx.stroke();
  ctx.strokeStyle = '#d9c48c';
  ctx.lineWidth = 74;
  ctx.stroke();

  // Blue river bed & bright turquoise center
  trace(0);
  ctx.strokeStyle = '#3c8fc4';
  ctx.lineWidth = 60;
  ctx.stroke();
  trace(-2);
  ctx.strokeStyle = '#62bce8';
  ctx.lineWidth = 44;
  ctx.stroke();

  // Subtle white water ripple streaks
  ctx.setLineDash([28, 34, 16, 40]);
  ctx.strokeStyle = 'rgba(235, 250, 255, 0.78)';
  ctx.lineWidth = 4;
  trace(-6);
  ctx.stroke();
  ctx.setLineDash([22, 46]);
  ctx.lineDashOffset = 20;
  trace(8);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawWoodenBridge(ctx, river, yOffset) {
  const cy = river.y - yOffset;
  ctx.save();
  ctx.translate(river.x, cy);
  ctx.rotate(river.pathAngle);

  const w = 104;
  const h = 68;

  // Shadow onto water
  ctx.fillStyle = 'rgba(20, 62, 92, 0.35)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2 + 8, w, h, 8);
  ctx.fill();

  // Deck base border
  ctx.fillStyle = '#5c3314';
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 8);
  ctx.fill();

  // Wood planks
  const plankCount = 7;
  const plankW = w / plankCount;
  for (let i = 0; i < plankCount; i += 1) {
    const px = -w / 2 + i * plankW;
    ctx.fillStyle = i % 2 === 0 ? '#be8246' : '#a96e38';
    ctx.fillRect(px + 1, -h / 2, plankW - 2, h);
    ctx.fillStyle = 'rgba(255, 232, 188, 0.28)';
    ctx.fillRect(px + 2, -h / 2 + 4, plankW - 4, 8);
    ctx.strokeStyle = '#5c3314';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, -h / 2, plankW, h);
  }

  // Side wooden rails & 4 corner posts
  ctx.fillStyle = '#8b5225';
  ctx.strokeStyle = '#4a260c';
  ctx.lineWidth = 2.5;
  ctx.fillRect(-w / 2 - 2, -h / 2 - 6, w + 4, 11);
  ctx.strokeRect(-w / 2 - 2, -h / 2 - 6, w + 4, 11);
  ctx.fillRect(-w / 2 - 2, h / 2 - 5, w + 4, 11);
  ctx.strokeRect(-w / 2 - 2, h / 2 - 5, w + 4, 11);

  [
    [-w / 2, -h / 2 - 2],
    [w / 2, -h / 2 - 2],
    [-w / 2, h / 2 + 2],
    [w / 2, h / 2 + 2],
  ].forEach(([px, py]) => {
    ctx.fillStyle = '#a36431';
    ctx.beginPath();
    ctx.roundRect(px - 7, py - 11, 14, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9884a';
    ctx.fillRect(px - 4, py - 9, 8, 5);
  });

  ctx.restore();
}

function drawSummitSkyAndHills(ctx, summitY) {
  const skyH = Math.max(260, summitY + 60);

  // Sunny blue sky gradient behind the top summit hill
  const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
  skyGrad.addColorStop(0, '#4caef0');
  skyGrad.addColorStop(0.55, '#82cdf6');
  skyGrad.addColorStop(1, '#c9ecff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, GAME_WIDTH, skyH);

  // Puffy stylized white clouds
  const drawCloud = (cx, cy, sc) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.arc(-28, 6, 20, 0, Math.PI * 2);
    ctx.arc(0, -6, 28, 0, Math.PI * 2);
    ctx.arc(30, 6, 22, 0, Math.PI * 2);
    ctx.arc(10, 10, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawCloud(148, Math.max(150, skyH - 250), 1.15);
  drawCloud(560, Math.max(135, skyH - 265), 1.0);
  drawCloud(395, Math.max(205, skyH - 195), 0.72);
  drawCloud(60, Math.max(230, skyH - 155), 0.95);
  drawCloud(665, Math.max(225, skyH - 160), 0.92);

  // Soft distant blue-green mountains along horizon
  ctx.fillStyle = '#99cdab';
  ctx.beginPath();
  ctx.moveTo(0, skyH);
  ctx.quadraticCurveTo(180, skyH - 125, 360, skyH - 65);
  ctx.quadraticCurveTo(540, skyH - 135, GAME_WIDTH, skyH - 72);
  ctx.lineTo(GAME_WIDTH, skyH);
  ctx.closePath();
  ctx.fill();

  // Foreground rolling summit green hill crest
  ctx.fillStyle = '#8ecf56';
  ctx.strokeStyle = '#538a31';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-10, skyH + 30);
  ctx.quadraticCurveTo(210, skyH - 96, 420, skyH - 22);
  ctx.quadraticCurveTo(575, skyH - 86, GAME_WIDTH + 10, skyH - 18);
  ctx.lineTo(GAME_WIDTH + 10, skyH + 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTreasureChestSummit(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Warm aura
  const glow = ctx.createRadialGradient(0, -10, 8, 0, -10, 54);
  glow.addColorStop(0, 'rgba(255, 240, 145, 0.75)');
  glow.addColorStop(1, 'rgba(255, 240, 145, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -10, 54, 0, Math.PI * 2);
  ctx.fill();

  // Shadow
  ctx.fillStyle = 'rgba(38, 66, 22, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Open chest back & overflowing jewels
  ctx.fillStyle = '#8a4c1c';
  ctx.strokeStyle = '#47220a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-28, -22, 56, 22, 8);
  ctx.fill();
  ctx.stroke();

  const gems = [
    { gx: -14, gy: -4, c: '#ff4270' },
    { gx: -2, gy: -8, c: '#3ad3ff' },
    { gx: 11, gy: -5, c: '#3bf06d' },
    { gx: 4, gy: 0, c: '#ffe038' },
    { gx: -9, gy: 2, c: '#d054ff' },
  ];
  gems.forEach((gm) => {
    ctx.fillStyle = gm.c;
    ctx.strokeStyle = '#2d1c10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gm.gx, gm.gy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Chest front box & gold straps
  ctx.fillStyle = '#b97134';
  ctx.strokeStyle = '#47220a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-28, 0, 56, 24, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2be35';
  ctx.fillRect(-28, 0, 56, 6);
  ctx.fillRect(-24, 0, 7, 24);
  ctx.fillRect(17, 0, 7, 24);
  ctx.beginPath();
  ctx.roundRect(-6, 4, 12, 12, 3);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

const CRYSTAL_PALETTES = [
  [
    { light: '#ff8da6', mid: '#f02956', deep: '#a10d30', rim: '#540617' },
    { light: '#dc8aff', mid: '#9c2cf5', deep: '#5f0da6', rim: '#320557' },
    { light: '#8ae8ff', mid: '#20aaf2', deep: '#0c60ab', rim: '#072f59' },
  ],
  [
    { light: '#99ffaf', mid: '#22c752', deep: '#0b782c', rim: '#063d17' },
    { light: '#fff28c', mid: '#ffbf1a', deep: '#b87600', rim: '#5c3800' },
    { light: '#f499ff', mid: '#c432ff', deep: '#7a0da8', rim: '#3c0454' },
  ],
];

/**
 * Generates and caches chunked CanvasTextures (720 x 1200) for the full 100-level meadow map.
 * Returns array of { key, y, height } entries for MapScene chunk culling.
 */
export function generateMeadowMapChunks(scene) {
  const totalH = MEADOW_LAYOUT.worldHeight;
  const chunkH = MEADOW_LAYOUT.chunkHeight;
  const chunks = [];
  const roadPts = buildSplinePath();
  const rivers = buildRiverCrossings();
  const topNode = getMeadowNodeCoords(MEADOW_LAYOUT.totalLevels);
  const summitLineY = topNode.y + 4;

  // Deterministic decorative prop list across the whole meadow
  const rng = makeRng(20261225);
  const props = [];
  for (let y = summitLineY + 70; y < totalH - 60; y += 84) {
    // 2-3 edge props per band
    for (let k = 0; k < 3; k += 1) {
      const side = k === 0 ? 0 : k === 1 ? 1 : rng() > 0.5 ? 0 : 1;
      const x = side === 0 ? 36 + rng() * 145 : GAME_WIDTH - 36 - rng() * 145;
      const py = y + (rng() - 0.5) * 62;
      if (isNearRoad(x, py, roadPts, 96) || isNearRiver(x, py, rivers, 74)) continue;
      const roll = rng();
      if (roll < 0.34) props.push({ kind: 'tree', x, y: py, s: 0.72 + rng() * 0.4, seed: rng() });
      else if (roll < 0.54) props.push({ kind: 'bush', x, y: py, s: 0.7 + rng() * 0.36 });
      else if (roll < 0.72) props.push({ kind: 'crystal', x, y: py, s: 0.75 + rng() * 0.3, pal: rng() > 0.5 ? 0 : 1 });
      else if (roll < 0.84) props.push({ kind: 'rock', x, y: py, s: 0.7 + rng() * 0.45 });
      else props.push({ kind: 'daisy', x, y: py, s: 0.9 + rng() * 0.45 });
    }
    // Scattered daisies & tiny grass tufts between road loops
    for (let d = 0; d < 4; d += 1) {
      const dx = 35 + rng() * (GAME_WIDTH - 70);
      const dy = y + (rng() - 0.5) * 76;
      if (isNearRoad(dx, dy, roadPts, 66) || isNearRiver(dx, dy, rivers, 58)) continue;
      props.push({ kind: rng() < 0.55 ? 'daisy' : 'tuft', x: dx, y: dy, s: 0.8 + rng() * 0.42 });
    }
  }

  let chunkIdx = 0;
  for (let startY = 0; startY < totalH; startY += chunkH) {
    const h = Math.min(chunkH, totalH - startY);
    const key = `meadow_map_chunk_${chunkIdx}`;
    chunkIdx += 1;

    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, GAME_WIDTH, h);
      const ctx = tex.getContext();

      // 1. Bright rolling sunlit green meadow base
      const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
      baseGrad.addColorStop(0, '#9bd65e');
      baseGrad.addColorStop(0.5, '#89c94f');
      baseGrad.addColorStop(1, '#79bd45');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, GAME_WIDTH, h);

      // Gentle rolling green hill contour bands across this chunk
      for (let band = -200; band < h + 220; band += 210) {
        const wy = startY + band;
        if (wy < summitLineY) continue;
        const flip = Math.floor(wy / 210) % 2 === 0;
        ctx.fillStyle = flip ? 'rgba(176, 224, 108, 0.42)' : 'rgba(108, 173, 56, 0.25)';
        ctx.beginPath();
        ctx.moveTo(-20, band + 140);
        ctx.quadraticCurveTo(
          flip ? GAME_WIDTH * 0.34 : GAME_WIDTH * 0.66,
          band - 38,
          GAME_WIDTH + 20,
          band + 85
        );
        ctx.lineTo(GAME_WIDTH + 20, band + 240);
        ctx.lineTo(-20, band + 240);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(72, 130, 42, 0.34)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, band + 140);
        ctx.quadraticCurveTo(
          flip ? GAME_WIDTH * 0.34 : GAME_WIDTH * 0.66,
          band - 38,
          GAME_WIDTH + 20,
          band + 85
        );
        ctx.stroke();
      }

      // 2. Sunny sky & clouds on top chunk above the summit hill
      if (startY < summitLineY + 120) {
        drawSummitSkyAndHills(ctx, summitLineY - startY);
      }

      // 3. Winding blue rivers crossing behind the sandy path
      rivers.forEach((rv) => {
        if (rv.y >= startY - 120 && rv.y <= startY + h + 120) {
          drawWindingRiver(ctx, rv, startY);
        }
      });

      // 4. Winding sandy road with grass rim, warm brown border & dashed centerline
      ctx.save();
      ctx.translate(0, -startY);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const traceRoad = () => {
        ctx.beginPath();
        ctx.moveTo(roadPts[0].x, roadPts[0].y);
        for (let i = 1; i < roadPts.length; i += 1) {
          ctx.lineTo(roadPts[i].x, roadPts[i].y);
        }
      };

      // Grassy shadow verge
      traceRoad();
      ctx.strokeStyle = '#60993a';
      ctx.lineWidth = 104;
      ctx.stroke();

      // Warm brown cartoon road outline
      traceRoad();
      ctx.strokeStyle = '#a3804e';
      ctx.lineWidth = 90;
      ctx.stroke();

      // Sunlit sandy road surface
      traceRoad();
      ctx.strokeStyle = '#f2dba8';
      ctx.lineWidth = 82;
      ctx.stroke();

      // Brighter cream inner crest
      traceRoad();
      ctx.strokeStyle = '#faeac4';
      ctx.lineWidth = 64;
      ctx.stroke();

      // Soft dashed trail centerline
      traceRoad();
      ctx.setLineDash([14, 15]);
      ctx.strokeStyle = 'rgba(155, 118, 66, 0.56)';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 5. Wooden bridges spanning over rivers across the road
      rivers.forEach((rv) => {
        if (rv.y >= startY - 110 && rv.y <= startY + h + 110) {
          drawWoodenBridge(ctx, rv, startY);
        }
      });

      // 6. Scatter trees, bushes, crystal clusters, rocks, daisies, and tufts
      props.forEach((p) => {
        if (p.y < startY - 110 || p.y > startY + h + 110) return;
        const ly = p.y - startY;
        if (p.kind === 'tree') drawCartoonTree(ctx, p.x, ly, p.s, () => p.seed);
        else if (p.kind === 'bush') drawBush(ctx, p.x, ly, p.s);
        else if (p.kind === 'crystal') drawCrystalCluster(ctx, p.x, ly, p.s, CRYSTAL_PALETTES[p.pal]);
        else if (p.kind === 'rock') drawRock(ctx, p.x, ly, p.s);
        else if (p.kind === 'daisy') drawDaisy(ctx, p.x, ly, p.s);
        else if (p.kind === 'tuft') {
          ctx.strokeStyle = '#538a31';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - 5, ly + 4);
          ctx.lineTo(p.x - 8, ly - 5);
          ctx.moveTo(p.x, ly + 5);
          ctx.lineTo(p.x, ly - 7);
          ctx.moveTo(p.x + 5, ly + 4);
          ctx.lineTo(p.x + 8, ly - 4);
          ctx.stroke();
        }
      });

      // 7. Gift box icons tucked beside every chapter milestone (Lv 10, 20, ..., 90)
      CHAPTER_INFO.forEach((ch) => {
        if (ch.end >= 100) return;
        const node = getMeadowNodeCoords(ch.end);
        const gx = node.x > GAME_WIDTH / 2 ? node.x - 94 : node.x + 94;
        const gy = node.y - 6;
        if (gy >= startY - 70 && gy <= startY + h + 70) {
          drawGiftBox(ctx, gx, gy - startY);
        }
      });

      // 8. Summit overflowing treasure chest right beside Level 100!
      if (topNode.y >= startY - 120 && topNode.y <= startY + h + 120) {
        const chestX = topNode.x > GAME_WIDTH / 2 ? topNode.x - 96 : topNode.x + 96;
        drawTreasureChestSummit(ctx, chestX, topNode.y - startY + 2);
      }

      tex.refresh();
    }

    chunks.push({ key, y: startY, height: h });
  }

  return chunks;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawEllipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

function bakeDiscTexture(scene, key, rx, ry, unlocked) {
  if (scene.textures.exists(key)) return;
  const w = 112;
  const h = 92;
  const cx = w / 2;
  const cy = 40;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();

  // Ground shadow on sandy path
  ctx.fillStyle = 'rgba(120, 91, 51, 0.36)';
  drawEllipse(ctx, cx, cy + 14, rx * 1.04, ry);
  ctx.fill();

  if (unlocked) {
    // Outer dark outline
    ctx.fillStyle = '#6b3e0d';
    drawEllipse(ctx, cx, cy + 8, rx + 3, ry + 3);
    ctx.fill();
    drawEllipse(ctx, cx, cy, rx + 3, ry + 3);
    ctx.fill();

    // Side bevel cylinder wall
    ctx.fillStyle = '#c87f16';
    drawEllipse(ctx, cx, cy + 8, rx, ry);
    ctx.fill();
    ctx.fillRect(cx - rx, cy, rx * 2, 8);

    // Top warm gold disc
    ctx.fillStyle = '#f8b928';
    drawEllipse(ctx, cx, cy, rx, ry);
    ctx.fill();

    // Inner recessed bright gold face
    ctx.fillStyle = '#ffdc5e';
    drawEllipse(ctx, cx, cy - 1, rx * 0.86, ry * 0.83);
    ctx.fill();

    // Crisp glossy crescent highlight
    ctx.fillStyle = 'rgba(255, 246, 189, 0.82)';
    drawEllipse(ctx, cx - rx * 0.25, cy - ry * 0.42, rx * 0.43, ry * 0.22);
    ctx.fill();

    // Inner warm bevel ring
    ctx.strokeStyle = 'rgba(200, 126, 18, 0.65)';
    ctx.lineWidth = 2.2;
    drawEllipse(ctx, cx, cy - 1, rx * 0.86, ry * 0.83);
    ctx.stroke();
  } else {
    // Grey carved locked stone disc
    ctx.fillStyle = '#3f4348';
    drawEllipse(ctx, cx, cy + 8, rx + 3, ry + 3);
    ctx.fill();
    drawEllipse(ctx, cx, cy, rx + 3, ry + 3);
    ctx.fill();

    // Stone side bevel
    ctx.fillStyle = '#7c8187';
    drawEllipse(ctx, cx, cy + 8, rx, ry);
    ctx.fill();
    ctx.fillRect(cx - rx, cy, rx * 2, 8);

    // Stone top face
    ctx.fillStyle = '#b6bcc2';
    drawEllipse(ctx, cx, cy, rx, ry);
    ctx.fill();

    // Subtle light top rim & stone crack lines
    ctx.fillStyle = 'rgba(210, 215, 220, 0.65)';
    drawEllipse(ctx, cx - rx * 0.22, cy - ry * 0.36, rx * 0.45, ry * 0.225);
    ctx.fill();

    ctx.strokeStyle = 'rgba(98, 104, 112, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.72, cy - 3);
    ctx.lineTo(cx - rx * 0.46, cy + 3);
    ctx.moveTo(cx + rx * 0.42, cy - ry * 0.5);
    ctx.lineTo(cx + rx * 0.68, cy - 2);
    ctx.stroke();
  }

  tex.refresh();
}

function bakeDigitBitmapFont(scene, texKey, fontKey, fillColor, strokeColor) {
  if (scene.cache.bitmapFont.exists(fontKey)) return;

  const digits = '0123456789';
  const baseSize = 34;
  const lineHeight = 46;
  const padX = 8;
  const cellH = 48;

  // First pass: measure tight proportional advances using Canvas2D
  const tmpCanvas = document.createElement('canvas');
  const tmpCtx = tmpCanvas.getContext('2d');
  tmpCtx.font = `800 ${baseSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;

  const metrics = [];
  let totalW = 2;
  for (let i = 0; i < digits.length; i += 1) {
    const ch = digits[i];
    const adv = Math.ceil(tmpCtx.measureText(ch).width);
    const cellW = adv + padX * 2;
    metrics.push({ ch, x: totalW, cellW, adv });
    totalW += cellW + 2;
  }

  const tex = scene.textures.createCanvas(texKey, totalW, cellH);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, totalW, cellH);
  ctx.font = `800 ${baseSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const centerY = cellH / 2;
  const chars = {};
  for (let i = 0; i < metrics.length; i += 1) {
    const m = metrics[i];
    const drawCx = m.x + m.cellW / 2;

    ctx.lineWidth = 7;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(m.ch, drawCx, centerY);

    ctx.fillStyle = fillColor;
    ctx.fillText(m.ch, drawCx, centerY);

    const charCode = m.ch.charCodeAt(0);
    const u0 = m.x / totalW;
    const v0 = 1 - 0 / cellH;
    const u1 = (m.x + m.cellW) / totalW;
    const v1 = 1 - cellH / cellH;

    chars[charCode] = {
      x: m.x,
      y: 0,
      width: m.cellW,
      height: cellH,
      centerX: Math.floor(m.cellW / 2),
      centerY: Math.floor(cellH / 2),
      xOffset: -padX,
      yOffset: 0,
      xAdvance: m.adv + 1,
      data: {},
      kerning: {},
      u0,
      v0,
      u1,
      v1,
    };

    tex.add(m.ch, 0, m.x, 0, m.cellW, cellH);
  }

  tex.refresh();

  scene.cache.bitmapFont.add(fontKey, {
    data: {
      retroFont: true,
      font: fontKey,
      size: baseSize,
      lineHeight,
      chars,
    },
    frame: null,
    texture: texKey,
  });
}

/**
 * Pre-renders lightweight cached sprite textures and proportional BitmapFonts
 * for MapScene so scrolling draws zero dynamic Graphics geometry.
 */
export function ensureMapSpriteTextures(scene) {
  if (!scene.textures.exists('map_backdrop_grad')) {
    const bgTex = scene.textures.createCanvas('map_backdrop_grad', 4, 256);
    const bgCtx = bgTex.getContext();
    const grad = bgCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#52b2f2');
    grad.addColorStop(1, '#7ec44e');
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, 4, 256);
    bgTex.refresh();
  }

  bakeDiscTexture(scene, 'map_disc_gold_std', 37, 25, true);
  bakeDiscTexture(scene, 'map_disc_gold_lg', 41, 28, true);
  bakeDiscTexture(scene, 'map_disc_stone_std', 37, 25, false);
  bakeDiscTexture(scene, 'map_disc_stone_lg', 41, 28, false);

  if (!scene.textures.exists('map_sign_plaque')) {
    const pw = 304;
    const ph = 42;
    const tex = scene.textures.createCanvas('map_sign_plaque', pw, ph);
    const ctx = tex.getContext();
    const ox = 6;
    const oy = 4;

    ctx.fillStyle = 'rgba(59, 33, 13, 0.34)';
    drawRoundedRectPath(ctx, ox, oy + 5, 292, 30, 10);
    ctx.fill();

    ctx.fillStyle = '#9b6232';
    drawRoundedRectPath(ctx, ox, oy + 2, 292, 28, 10);
    ctx.fill();

    ctx.strokeStyle = '#572e11';
    ctx.lineWidth = 2.5;
    drawRoundedRectPath(ctx, ox, oy + 2, 292, 28, 10);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 223, 173, 0.25)';
    drawRoundedRectPath(ctx, ox + 6, oy + 4, 280, 9, 5);
    ctx.fill();
    tex.refresh();
  }

  if (!scene.textures.exists('map_flag_pole')) {
    const tex = scene.textures.createCanvas('map_flag_pole', 24, 80);
    const ctx = tex.getContext();
    const cx = 12;
    const baseY = 74;
    ctx.fillStyle = '#525860';
    ctx.fillRect(cx - 3, baseY - 64, 6, 66);
    ctx.fillStyle = '#bac2cc';
    ctx.fillRect(cx - 1.5, baseY - 62, 2.5, 62);
    ctx.fillStyle = '#6b3e0d';
    ctx.beginPath();
    ctx.arc(cx, baseY - 67, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(cx, baseY - 67, 4.8, 0, Math.PI * 2);
    ctx.fill();
    tex.refresh();
  }

  if (!scene.textures.exists('map_flag_banner')) {
    const tex = scene.textures.createCanvas('map_flag_banner', 52, 36);
    const ctx = tex.getContext();
    const cy = 17;
    ctx.fillStyle = '#6b3e0d';
    ctx.beginPath();
    ctx.moveTo(0, cy - 14);
    ctx.lineTo(46, cy - 4);
    ctx.lineTo(35, cy + 4);
    ctx.lineTo(44, cy + 14);
    ctx.lineTo(0, cy + 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd545';
    ctx.beginPath();
    ctx.moveTo(2, cy - 11);
    ctx.lineTo(42, cy - 3);
    ctx.lineTo(31, cy + 4);
    ctx.lineTo(39, cy + 11);
    ctx.lineTo(2, cy + 13);
    ctx.closePath();
    ctx.fill();
    tex.refresh();
  }

  if (!scene.textures.exists('map_summit_base')) {
    const tex = scene.textures.createCanvas('map_summit_base', 64, 108);
    const ctx = tex.getContext();
    const cx = 32;
    const cy = 84;
    ctx.fillStyle = '#6b3e0d';
    drawEllipse(ctx, cx, cy + 12, 27, 11);
    ctx.fill();
    ctx.fillStyle = '#f5ba2c';
    drawEllipse(ctx, cx, cy + 6, 24, 9);
    ctx.fill();
    ctx.fillStyle = '#ffe16c';
    drawEllipse(ctx, cx, cy + 2, 17, 6);
    ctx.fill();
    ctx.fillStyle = '#5b6169';
    ctx.fillRect(cx - 3.5, cy - 72, 7, 74);
    ctx.fillStyle = '#c5cbd2';
    ctx.fillRect(cx - 1.5, cy - 70, 2.5, 70);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(cx, cy - 75, 6, 0, Math.PI * 2);
    ctx.fill();
    tex.refresh();
  }

  if (!scene.textures.exists('map_summit_cloth')) {
    const tex = scene.textures.createCanvas('map_summit_cloth', 56, 36);
    const ctx = tex.getContext();
    const ox = 2;
    const cy = 18;
    ctx.fillStyle = '#6b1814';
    ctx.beginPath();
    ctx.moveTo(ox, cy - 15);
    ctx.lineTo(ox + 49, cy - 2);
    ctx.lineTo(ox, cy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f24b3a';
    ctx.beginPath();
    ctx.moveTo(ox + 2, cy - 12);
    ctx.lineTo(ox + 44, cy - 1);
    ctx.lineTo(ox + 2, cy + 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffbe3b';
    ctx.beginPath();
    ctx.moveTo(ox + 2, cy - 3);
    ctx.lineTo(ox + 33, cy);
    ctx.lineTo(ox + 2, cy + 5);
    ctx.closePath();
    ctx.fill();
    tex.refresh();
  }

  bakeDigitBitmapFont(scene, 'map_digits_gold_tex', 'map_num_gold', '#fffdf5', '#7a4508');
  bakeDigitBitmapFont(scene, 'map_digits_stone_tex', 'map_num_stone', '#f1f4f7', '#3d4247');
}

