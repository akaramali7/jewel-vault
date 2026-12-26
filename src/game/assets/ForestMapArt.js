/**
 * Procedural low-poly terraced forest island tower artwork for Jewel Vault's 100-level map.
 * Inspired by floating isometric adventure maps: shattered crystal base -> turquoise lagoon ->
 * sunlit jungle & hollow tree-volcano -> mystic mossy domes -> golden highland switchbacks ->
 * sky oasis pool, rainbow bridge & floating sandstone summit crown.
 *
 * All geometry is derived deterministically from getNodeCoords(id) so the winding elevated
 * cream-mint ribbon road aligns perfectly beneath all 100 interactive level nodes.
 */

import { GAME_WIDTH } from '../config/gameConfig.js';

export const MAP_LAYOUT = {
  totalLevels: 100,
  nodeSpacingY: 118,
  bottomPad: 330,
  topPad: 390,
  chunkHeight: 1200,
  get worldHeight() {
    return this.bottomPad + (this.totalLevels - 1) * this.nodeSpacingY + this.topPad;
  },
};

/**
 * Shared exact coordinate function used by both ForestMapArt and MapScene.
 * Produces an organic S-curve weaving comfortably across x = 155..565 inside the 720px tower.
 */
export function getMapNodeCoords(levelId) {
  const idx = levelId - 1;
  // Blend two gentle sine waves so switchbacks feel hand-sculpted instead of robotic
  const primary = Math.sin(idx * 0.54) * 188;
  const secondary = Math.sin(idx * 0.21 + 0.8) * 32;
  const x = GAME_WIDTH / 2 + Math.max(-210, Math.min(210, primary + secondary));
  const y = MAP_LAYOUT.worldHeight - MAP_LAYOUT.bottomPad - idx * MAP_LAYOUT.nodeSpacingY;
  return { x, y };
}

/** Deterministic PRNG so every tree, facet, rock shard, and bush stays consistent per level */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Helper to sample smooth ribbon centerline points between level 1..100 */
function buildSmoothRibbonPoints() {
  const raw = [];
  for (let id = 1; id <= MAP_LAYOUT.totalLevels; id += 1) {
    raw.push(getMapNodeCoords(id));
  }
  const pts = [];
  const subSteps = 6;
  for (let i = 0; i < raw.length - 1; i += 1) {
    const p0 = raw[Math.max(0, i - 1)];
    const p1 = raw[i];
    const p2 = raw[i + 1];
    const p3 = raw[Math.min(raw.length - 1, i + 2)];
    for (let s = 0; s < subSteps; s += 1) {
      const t = s / subSteps;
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
      pts.push({ x, y, progress: (i + t) / (raw.length - 1) });
    }
  }
  const last = raw[raw.length - 1];
  pts.push({ x: last.x, y: last.y, progress: 1 });
  return pts;
}

/** Smoothly interpolate between biome color palettes by progress (0=bottom, 1=top) */
function lerpColor(hexA, hexB, t) {
  const f = Math.max(0, Math.min(1, t));
  const ar = (hexA >> 16) & 255;
  const ag = (hexA >> 8) & 255;
  const ab = hexA & 255;
  const br = (hexB >> 16) & 255;
  const bg = (hexB >> 8) & 255;
  const bb = hexB & 255;
  const r = Math.round(ar + (br - ar) * f);
  const g = Math.round(ag + (bg - ag) * f);
  const b = Math.round(ab + (bb - ab) * f);
  return `rgb(${r},${g},${b})`;
}

const BIOME_STOPS = [
  // 0.00: Crystal Lagoon (Levels 1-20)
  { p: 0.0, topA: 0x9ce354, topB: 0x62b838, cliffL: 0x1e6b54, cliffR: 0x154d48, cliffDark: 0x0e3336, roadTop: 0xdff7e6, roadSide: 0x6db894 },
  // 0.24: Sunlit Jungle & Hollow Tree-Volcano (Levels 21-40)
  { p: 0.24, topA: 0xbde84d, topB: 0x82c433, cliffL: 0x4f782d, cliffR: 0x335224, cliffDark: 0x203824, roadTop: 0xe6f2d8, roadSide: 0x88a86a },
  // 0.50: Mystic Emerald Marsh & Mossy Domes (Levels 41-70)
  { p: 0.50, topA: 0x2cb553, topB: 0x1b804c, cliffL: 0x134a3a, cliffR: 0x103638, cliffDark: 0x0b2229, roadTop: 0xcbe8db, roadSide: 0x5c8f83 },
  // 0.78: Golden Highland Switchbacks (Levels 71-90)
  { p: 0.78, topA: 0xd0db46, topB: 0x7aa82f, cliffL: 0x3b5930, cliffR: 0x25382e, cliffDark: 0x182624, roadTop: 0xecf0d8, roadSide: 0x8b9e6c },
  // 1.00: Sky Oasis & Sandstone Summit (Levels 91-100)
  { p: 1.0, topA: 0x74cc54, topB: 0x459e48, cliffL: 0x4e664b, cliffR: 0x2f423d, cliffDark: 0x1e2c2e, roadTop: 0xf4f0dc, roadSide: 0xa69d7e },
];

function sampleBiome(progress) {
  const p = Math.max(0, Math.min(1, progress));
  let a = BIOME_STOPS[0];
  let b = BIOME_STOPS[BIOME_STOPS.length - 1];
  for (let i = 0; i < BIOME_STOPS.length - 1; i += 1) {
    if (p >= BIOME_STOPS[i].p && p <= BIOME_STOPS[i + 1].p) {
      a = BIOME_STOPS[i];
      b = BIOME_STOPS[i + 1];
      break;
    }
  }
  const t = b.p === a.p ? 0 : (p - a.p) / (b.p - a.p);
  return {
    topA: lerpColor(a.topA, b.topA, t),
    topB: lerpColor(a.topB, b.topB, t),
    cliffL: lerpColor(a.cliffL, b.cliffL, t),
    cliffR: lerpColor(a.cliffR, b.cliffR, t),
    cliffDark: lerpColor(a.cliffDark, b.cliffDark, t),
    roadTop: lerpColor(a.roadTop, b.roadTop, t),
    roadSide: lerpColor(a.roadSide, b.roadSide, t),
  };
}

/** Stroke a ribbon polyline cleanly with optional vertical offset */
function strokeRibbon(ctx, pts, offsetY, width, color) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y + offsetY);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y + offsetY);
  }
  ctx.stroke();
  ctx.restore();
}

/** Draws a crisp faceted low-poly island block with vertical cliff skirts */
function drawTerraceBlock(ctx, cx, cy, rx, ry, depth, colTop, colSideL, colSideR, rng) {
  const verts = [];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count;
    const jitter = 0.86 + rng() * 0.24;
    verts.push({
      x: cx + Math.cos(a) * rx * jitter,
      y: cy + Math.sin(a) * ry * jitter,
    });
  }

  // Faceted vertical cliff skirt below front-facing edges
  for (let i = 0; i < count; i += 1) {
    const p1 = verts[i];
    const p2 = verts[(i + 1) % count];
    if (p1.y >= cy - ry * 0.15 || p2.y >= cy - ry * 0.15) {
      const skew = (rng() - 0.5) * 14;
      ctx.fillStyle = (p1.x + p2.x) * 0.5 < cx ? colSideL : colSideR;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x + skew * 0.6, p2.y + depth);
      ctx.lineTo(p1.x - skew * 0.3, p1.y + depth * (0.9 + rng() * 0.2));
      ctx.closePath();
      ctx.fill();
    }
  }

  // Crisp sunlit top plateau
  ctx.fillStyle = colTop;
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < count; i += 1) ctx.lineTo(verts[i].x, verts[i].y);
  ctx.closePath();
  ctx.fill();

  // Subtle low-poly highlight wedge across upper-left facets
  ctx.fillStyle = 'rgba(255,255,220,0.12)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(verts[4].x, verts[4].y);
  ctx.lineTo(verts[5].x, verts[5].y);
  ctx.lineTo(verts[6].x, verts[6].y);
  ctx.closePath();
  ctx.fill();
}

/** Stylized low-poly rounded forest dome hill with tiny hobbit cave door */
function drawMossyDome(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 30, 22, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.22, r * 1.15, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r * 1.05);
  grad.addColorStop(0, '#5ef05e');
  grad.addColorStop(0.55, '#25a844');
  grad.addColorStop(1, '#105c38');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI, 0, false);
  ctx.quadraticCurveTo(x + r, y + r * 0.28, x, y + r * 0.28);
  ctx.quadraticCurveTo(x - r, y + r * 0.28, x - r, y);
  ctx.closePath();
  ctx.fill();

  // Cute arched doorway
  ctx.fillStyle = '#0d2b20';
  ctx.beginPath();
  ctx.arc(x + r * 0.14, y + r * 0.08, r * 0.22, Math.PI, 0, false);
  ctx.lineTo(x + r * 0.36, y + r * 0.26);
  ctx.lineTo(x - r * 0.08, y + r * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Stylized sunlit round bush / pine tree matching the reference island flora */
function drawForestTree(ctx, x, y, scale, tintLight, tintMid, tintDark, hasTrunk = true) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 28, 18, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 14 * scale, 18 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hasTrunk) {
    ctx.fillStyle = '#6e4223';
    ctx.fillRect(x - 3.5 * scale, y - 2 * scale, 7 * scale, 17 * scale);
  }

  ctx.fillStyle = tintDark;
  ctx.beginPath();
  ctx.ellipse(x + 3 * scale, y - 6 * scale, 17 * scale, 19 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = tintMid;
  ctx.beginPath();
  ctx.ellipse(x, y - 9 * scale, 15 * scale, 17 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = tintLight;
  ctx.beginPath();
  ctx.ellipse(x - 4.5 * scale, y - 14 * scale, 8.5 * scale, 10 * scale, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Cute palm tree for the Crystal Lagoon & lower jungle */
function drawPalmTree(ctx, x, y, scale, lean = 1) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 36, 48, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + lean * 4, y + 10 * scale, 18 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curved trunk
  ctx.strokeStyle = '#8c5a2b';
  ctx.lineWidth = 7 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 8 * scale);
  ctx.quadraticCurveTo(x + lean * 8 * scale, y - 12 * scale, x + lean * 13 * scale, y - 34 * scale);
  ctx.stroke();

  const tx = x + lean * 13 * scale;
  const ty = y - 34 * scale;
  const fronds = [-2.4, -1.55, -0.6, 0.25, 1.25];
  fronds.forEach((ang, i) => {
    ctx.fillStyle = i % 2 === 0 ? '#57c93e' : '#8ef052';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(
      tx + Math.cos(ang) * 18 * scale,
      ty + Math.sin(ang) * 16 * scale - 6 * scale,
      tx + Math.cos(ang) * 32 * scale,
      ty + Math.sin(ang) * 20 * scale + 6 * scale
    );
    ctx.quadraticCurveTo(
      tx + Math.cos(ang) * 16 * scale,
      ty + Math.sin(ang) * 10 * scale + 4 * scale,
      tx,
      ty
    );
    ctx.fill();
  });
  ctx.restore();
}

/** Stylized miniature ancient sandstone ruin / turret shrine */
function drawStoneShrine(ctx, x, y, s = 1) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 32, 34, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base step
  ctx.fillStyle = '#a87038';
  ctx.fillRect(x - 32 * s, y - 6 * s, 64 * s, 22 * s);
  ctx.fillStyle = '#e0a960';
  ctx.beginPath();
  ctx.moveTo(x - 32 * s, y - 6 * s);
  ctx.lineTo(x + 32 * s, y - 6 * s);
  ctx.lineTo(x + 26 * s, y - 16 * s);
  ctx.lineTo(x - 26 * s, y - 16 * s);
  ctx.closePath();
  ctx.fill();

  // Turret drum
  ctx.fillStyle = '#bd8142';
  ctx.fillRect(x - 16 * s, y - 34 * s, 32 * s, 22 * s);
  ctx.fillStyle = '#f2c179';
  ctx.fillRect(x - 16 * s, y - 34 * s, 14 * s, 22 * s);
  // Mossy crown cap
  ctx.fillStyle = '#62bd3c';
  ctx.beginPath();
  ctx.ellipse(x, y - 34 * s, 19 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Door arch
  ctx.fillStyle = '#3d220d';
  ctx.beginPath();
  ctx.arc(x, y + 10 * s, 8 * s, Math.PI, 0, false);
  ctx.lineTo(x + 8 * s, y + 16 * s);
  ctx.lineTo(x - 8 * s, y + 16 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Stylized hollow tree-volcano landmark from the lower-mid forest section */
function drawTreeVolcano(ctx, x, y, s = 1) {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 28, 12, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x, y + 28 * s, 56 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shaded right cone
  ctx.fillStyle = '#6b2714';
  ctx.beginPath();
  ctx.moveTo(x - 42 * s, y + 24 * s);
  ctx.lineTo(x - 20 * s, y - 52 * s);
  ctx.lineTo(x + 22 * s, y - 50 * s);
  ctx.lineTo(x + 48 * s, y + 24 * s);
  ctx.closePath();
  ctx.fill();

  // Sunlit left ridge
  ctx.fillStyle = '#ab4320';
  ctx.beginPath();
  ctx.moveTo(x - 42 * s, y + 24 * s);
  ctx.lineTo(x - 20 * s, y - 52 * s);
  ctx.lineTo(x + 2 * s, y - 48 * s);
  ctx.lineTo(x - 4 * s, y + 24 * s);
  ctx.closePath();
  ctx.fill();

  // Glowing hollow rim
  ctx.fillStyle = '#ff9824';
  ctx.beginPath();
  ctx.ellipse(x + 1 * s, y - 50 * s, 18 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffea70';
  ctx.beginPath();
  ctx.ellipse(x + 1 * s, y - 50 * s, 10 * s, 3.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute glowing carved emblem on the bark
  ctx.fillStyle = '#ffa833';
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y - 10 * s);
  ctx.lineTo(x + 2 * s, y - 22 * s);
  ctx.lineTo(x + 8 * s, y - 8 * s);
  ctx.lineTo(x + 1 * s, y - 12 * s);
  ctx.closePath();
  ctx.fill();

  // Warm orange stream pouring toward the river
  ctx.strokeStyle = '#ff771c';
  ctx.lineWidth = 10 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 22 * s, y - 4 * s);
  ctx.quadraticCurveTo(x + 58 * s, y + 10 * s, x + 78 * s, y + 28 * s);
  ctx.stroke();
  ctx.strokeStyle = '#ffd24d';
  ctx.lineWidth = 4 * s;
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates chunked high-DPI CanvasTextures for the entire 100-level terraced forest island tower.
 * Returns an array of { key, y, height } entries to mount in MapScene.
 */
export function generateForestMapChunks(scene) {
  const worldH = MAP_LAYOUT.worldHeight;
  const chunkH = MAP_LAYOUT.chunkHeight;
  const ribbonPts = buildSmoothRibbonPoints();
  const topNode = getMapNodeCoords(MAP_LAYOUT.totalLevels);
  const botNode = getMapNodeCoords(1);

  const chunks = [];
  const count = Math.ceil(worldH / chunkH);

  for (let i = 0; i < count; i += 1) {
    const startY = i * chunkH;
    const h = Math.min(chunkH, worldH - startY);
    const key = `forest_map_chunk_${i}`;

    if (scene.textures.exists(key)) {
      chunks.push({ key, y: startY, height: h });
      continue;
    }

    const canvasTex = scene.textures.createCanvas(key, GAME_WIDTH, h);
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, GAME_WIDTH, h);
    ctx.save();
    ctx.translate(0, -startY);

    const rng = makeRng(4201 + i * 97);

    // 1. Towering faceted terraced island spine behind every chunk
    const bandStep = 148;
    const bandMin = Math.floor((startY - 220) / bandStep) * bandStep;
    const bandMax = Math.ceil((startY + h + 220) / bandStep) * bandStep;
    for (let by = bandMax; by >= bandMin; by -= bandStep) {
      if (by < topNode.y + 40 || by > botNode.y + 150) continue;
      const progress = Math.max(0, Math.min(1, (botNode.y - by) / (botNode.y - topNode.y)));
      const bio = sampleBiome(progress);
      const bRng = makeRng(Math.round(by * 13) + 777);
      const halfSpan = progress < 0.14 ? 305 : progress > 0.88 ? 275 : 265 + bRng() * 44;
      const jitterX = (bRng() - 0.5) * 44;

      drawTerraceBlock(
        ctx,
        GAME_WIDTH / 2 + jitterX,
        by,
        halfSpan,
        98 + bRng() * 28,
        138,
        bRng() > 0.5 ? bio.topA : bio.topB,
        bio.cliffL,
        bio.cliffR,
        bRng
      );
    }

    // 2. SPECIAL ZONE: Bottom Crystal Lagoon (Levels 1-14) + shattered floating cubes below
    if (startY + h > botNode.y - 520) {
      const lagY = botNode.y + 20;
      // Floating shattered aqua & grass cubes dangling below the base
      const shards = [
        { x: 185, y: lagY + 215, w: 62, h: 48, col: '#28e3d9', side: '#0f7e8f' },
        { x: 265, y: lagY + 245, w: 80, h: 58, col: '#3ef0e8', side: '#0f6d82' },
        { x: 430, y: lagY + 220, w: 72, h: 52, col: '#25d4cc', side: '#0d6878' },
        { x: 520, y: lagY + 195, w: 54, h: 44, col: '#8de052', side: '#2f6e30' },
        { x: 132, y: lagY + 180, w: 52, h: 44, col: '#95e358', side: '#336b2c' },
        { x: 350, y: lagY + 275, w: 54, h: 42, col: '#55f2e6', side: '#148491' },
      ];
      shards.forEach((sh) => {
        ctx.fillStyle = sh.side;
        ctx.beginPath();
        ctx.moveTo(sh.x - sh.w / 2, sh.y);
        ctx.lineTo(sh.x + sh.w / 2, sh.y);
        ctx.lineTo(sh.x + sh.w * 0.35, sh.y + sh.h);
        ctx.lineTo(sh.x - sh.w * 0.35, sh.y + sh.h * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = sh.col;
        ctx.beginPath();
        ctx.moveTo(sh.x - sh.w / 2, sh.y);
        ctx.lineTo(sh.x, sh.y - sh.h * 0.32);
        ctx.lineTo(sh.x + sh.w / 2, sh.y);
        ctx.lineTo(sh.x, sh.y + sh.h * 0.3);
        ctx.closePath();
        ctx.fill();
      });

      // Glowing turquoise lagoon bowl
      const lagGrad = ctx.createRadialGradient(GAME_WIDTH / 2 - 40, lagY - 120, 40, GAME_WIDTH / 2, lagY - 120, 320);
      lagGrad.addColorStop(0, '#4ef2f0');
      lagGrad.addColorStop(0.45, '#19b6e0');
      lagGrad.addColorStop(1, '#0c68ad');
      ctx.fillStyle = lagGrad;
      ctx.beginPath();
      ctx.ellipse(GAME_WIDTH / 2, lagY - 140, 298, 250, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle shoreline foam ripples
      ctx.strokeStyle = 'rgba(215, 255, 255, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(GAME_WIDTH / 2, lagY - 140, 260, 212, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Central sunlit emerald shrine island inside the lagoon
      drawTerraceBlock(ctx, GAME_WIDTH / 2 - 12, lagY - 165, 195, 125, 40, '#99de52', '#357a3d', '#245735', makeRng(101));
      drawStoneShrine(ctx, GAME_WIDTH / 2 - 8, lagY - 185, 1.05);
      drawPalmTree(ctx, 185, lagY - 210, 1.05, -1);
      drawPalmTree(ctx, 535, lagY - 175, 1.0, 1);
      drawPalmTree(ctx, 210, lagY - 50, 0.9, -1);
    }

    // 3. Winding luminous streams/rivers across Jungle (21-40) & Marsh (41-70)
    const riverStartLevel = 16;
    const riverEndLevel = 68;
    const rPts = [];
    for (let lv = riverStartLevel; lv <= riverEndLevel; lv += 2) {
      const p = getMapNodeCoords(lv);
      const offset = Math.sin(lv * 0.43 + 1.4) * 145;
      rPts.push({ x: GAME_WIDTH / 2 + offset, y: p.y });
    }
    if (rPts.length > 1) {
      strokeRibbon(ctx, rPts, 2, 46, 'rgba(18, 122, 138, 0.58)');
      strokeRibbon(ctx, rPts, 0, 32, 'rgba(56, 218, 224, 0.72)');
      strokeRibbon(ctx, rPts, -3, 12, 'rgba(185, 255, 255, 0.45)');
    }

    // 4. SPECIAL ZONE: Hollow Tree-Volcano (around Level 27)
    const volcPos = getMapNodeCoords(27);
    if (volcPos.y > startY - 200 && volcPos.y < startY + h + 200) {
      drawTreeVolcano(ctx, volcPos.x > GAME_WIDTH / 2 ? 195 : 525, volcPos.y + 10, 1.15);
    }

    // 5. SPECIAL ZONE: Sky Oasis Pool, Ancient Ruins, Rainbow Bridge & Summit Crown (Levels 93-100)
    if (startY < topNode.y + 920) {
      const poolY = topNode.y + 390;
      // Oasis terrace & luminous sky-blue circular pool
      drawTerraceBlock(ctx, GAME_WIDTH / 2, poolY, 278, 185, 68, '#7ad156', '#3c6e44', '#274d3d', makeRng(990));
      const poolGrad = ctx.createRadialGradient(GAME_WIDTH / 2 - 25, poolY - 12, 20, GAME_WIDTH / 2, poolY, 215);
      poolGrad.addColorStop(0, '#96f2ff');
      poolGrad.addColorStop(0.55, '#34b8e8');
      poolGrad.addColorStop(1, '#1d82bd');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(GAME_WIDTH / 2, poolY - 6, 212, 128, 0, 0, Math.PI * 2);
      ctx.fill();

      // Central sanctuary stepping ring
      ctx.strokeStyle = 'rgba(240, 255, 255, 0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(GAME_WIDTH / 2, poolY - 6, 130, 74, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Pale sandstone ruined columns flanking the oasis
      [[165, poolY - 68], [555, poolY - 52], [532, poolY - 98], [190, poolY + 46]].forEach(([rx, ry], idx) => {
        ctx.fillStyle = '#d9cfab';
        ctx.fillRect(rx - 12, ry - 26 - (idx % 2) * 14, 24, 34 + (idx % 2) * 14);
        ctx.fillStyle = '#f7f1d7';
        ctx.fillRect(rx - 12, ry - 26 - (idx % 2) * 14, 11, 34 + (idx % 2) * 14);
      });

      // Vivid stylized Rainbow Bridge sweeping from the Oasis Pool up to the Summit Crown!
      const bridgeColors = ['#f53b57', '#ff9f1a', '#ffd32a', '#26de81', '#0fbcf9'];
      const bx0 = GAME_WIDTH / 2 + 48;
      const by0 = poolY - 120;
      const bx1 = topNode.x + 20;
      const by1 = topNode.y + 42;
      bridgeColors.forEach((col, bi) => {
        const off = (bi - 2) * 11;
        ctx.strokeStyle = col;
        ctx.lineWidth = 11.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx0 + off, by0);
        ctx.bezierCurveTo(bx0 + off + 90, by0 - 95, bx1 + off - 75, by1 + 95, bx1 + off, by1);
        ctx.stroke();
      });

      // Floating Sandstone Summit Crown Island above Level 100
      const crownY = topNode.y - 68;
      drawTerraceBlock(ctx, GAME_WIDTH / 2, crownY + 28, 225, 118, 92, '#e0ba82', '#9e7048', '#734d34', makeRng(1000));
      // Dramatic sculpted coral-gold wing crest spires (reminiscent of the top summit shrine)
      ctx.save();
      ctx.translate(GAME_WIDTH / 2, crownY - 18);
      ctx.fillStyle = '#c45b4f';
      ctx.beginPath();
      ctx.moveTo(-140, -108);
      ctx.quadraticCurveTo(-55, -80, -35, 16);
      ctx.lineTo(-105, 8);
      ctx.quadraticCurveTo(-155, -40, -140, -108);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(140, -108);
      ctx.quadraticCurveTo(55, -80, 35, 16);
      ctx.lineTo(105, 8);
      ctx.quadraticCurveTo(155, -40, 140, -108);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ff9d6e';
      ctx.beginPath();
      ctx.moveTo(0, -134);
      ctx.lineTo(44, -18);
      ctx.lineTo(0, 18);
      ctx.lineTo(-44, -18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff0b3';
      ctx.beginPath();
      ctx.moveTo(0, -134);
      ctx.lineTo(14, -18);
      ctx.lineTo(0, 12);
      ctx.lineTo(-14, -18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. Elevated Winding 3D Ribbon Road connecting all 100 levels (shadow -> cliff skirt -> rim -> cream-mint top)
    // Only process segments close to this chunk for razor-fast rendering
    const segPts = ribbonPts.filter((p) => p.y >= startY - 160 && p.y <= startY + h + 160);
    if (segPts.length >= 2) {
      // Soft drop shadow beneath elevated road terrace
      strokeRibbon(ctx, segPts, 28, 86, 'rgba(6, 22, 18, 0.34)');
      // Deep shaded cliff underside skirt
      for (let s = 0; s < segPts.length - 1; s += 1) {
        const p0 = segPts[s];
        const p1 = segPts[s + 1];
        const bio = sampleBiome(p0.progress);
        ctx.strokeStyle = bio.cliffDark;
        ctx.lineWidth = 76;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y + 18);
        ctx.lineTo(p1.x, p1.y + 18);
        ctx.stroke();
      }
      // Mid-tone carved wall bevel
      for (let s = 0; s < segPts.length - 1; s += 1) {
        const p0 = segPts[s];
        const p1 = segPts[s + 1];
        const bio = sampleBiome(p0.progress);
        ctx.strokeStyle = bio.roadSide;
        ctx.lineWidth = 72;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y + 8);
        ctx.lineTo(p1.x, p1.y + 8);
        ctx.stroke();
      }
      // Bright smooth cream-mint ribbon road top
      for (let s = 0; s < segPts.length - 1; s += 1) {
        const p0 = segPts[s];
        const p1 = segPts[s + 1];
        const bio = sampleBiome(p0.progress);
        ctx.strokeStyle = bio.roadTop;
        ctx.lineWidth = 60;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      // Subtle center cobblestone highlight guide
      strokeRibbon(ctx, segPts, -2, 8, 'rgba(255, 255, 240, 0.55)');
    }

    // 7. Zone-specific foliage & mossy domes tucked cleanly off the road centerline
    for (let id = 1; id <= MAP_LAYOUT.totalLevels; id += 1) {
      const p = getMapNodeCoords(id);
      if (p.y < startY - 90 || p.y > startY + h + 90) continue;
      const progress = (id - 1) / (MAP_LAYOUT.totalLevels - 1);
      const side = p.x > GAME_WIDTH / 2 ? -1 : 1;
      const dx = side * (120 + (id % 3) * 42);
      const fx = Math.max(58, Math.min(GAME_WIDTH - 58, p.x + dx));
      const fy = p.y + (id % 2 === 0 ? -16 : 22);

      if (progress >= 0.4 && progress <= 0.72 && id % 5 === 0) {
        drawMossyDome(ctx, fx, fy, 30 + (id % 2) * 8);
      } else if (progress < 0.16 && id % 3 === 0) {
        drawPalmTree(ctx, fx, fy, 0.85, side);
      } else if (id % 2 === 0) {
        const light = progress < 0.38 ? '#8ef052' : progress < 0.7 ? '#3ce068' : '#c6eb4f';
        const mid = progress < 0.38 ? '#4fb533' : progress < 0.7 ? '#1ea347' : '#7eb52f';
        const dark = progress < 0.38 ? '#276b22' : progress < 0.7 ? '#0f5c35' : '#406b1e';
        drawForestTree(ctx, fx, fy, 0.9 + rng() * 0.25, light, mid, dark, id % 4 === 0);
      } else {
        // Tiny flower & bush tufts
        ctx.fillStyle = progress < 0.7 ? '#2c9c3d' : '#94bd35';
        ctx.beginPath();
        ctx.arc(fx, fy + 6, 12, 0, Math.PI * 2);
        ctx.arc(fx + 10, fy + 10, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = id % 3 === 0 ? '#ffe45c' : '#fff5f7';
        ctx.beginPath();
        ctx.arc(fx - 3, fy + 2, 3.5, 0, Math.PI * 2);
        ctx.arc(fx + 11, fy + 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    canvasTex.refresh();
    chunks.push({ key, y: startY, height: h });
  }

  return chunks;
}
